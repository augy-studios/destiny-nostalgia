// Explore: what the ground, the stone, the trees and the grass of the Simulant Past
// are made of. The pictures are in simulant-past-around-paint.js, the air in
// simulant-past-around-sky.js.
//
// The materials are three.js's own, lit by the pond's sun and sky, so that rain and
// lightning reach them by themselves.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { MAP_HALF, MAP_MIDDLE } from "./simulant-past-around-plan.js";
import { addAir } from "./simulant-past-around-sky.js";

// Heights on the painted map of the ground are kept in two bytes, between these.
export const MAP_LOW = -10;
export const MAP_TALL = 74;

// Bends a normal by how the brightness of a picture changes over the screen: small bumps.
const BUMP_GLSL = `
  vec3 bumped(vec3 facing, vec3 toEye, float height, float strength) {
    vec3 across = dFdx(toEye);
    vec3 down = dFdy(toEye);
    vec3 first = cross(down, facing);
    vec3 second = cross(facing, across);
    float side = dot(across, first);
    vec3 slope = sign(side) * (dFdx(height) * first + dFdy(height) * second) * strength;
    return normalize(abs(side) * facing - slope);
  }
`;

// The painted map of the ground, and the ways to read it.
const MAP_GLSL = `
  uniform sampler2D mapOfKinds;
  vec2 onMap(vec2 place) {
    return (place - vec2(${MAP_MIDDLE[0].toFixed(1)}, ${MAP_MIDDLE[1].toFixed(1)})) / ${(MAP_HALF * 2).toFixed(1)} + 0.5;
  }
`;

// Makes the ground's material. `options`: { pictures, maps, air, wetness, quality }.
function makeGroundMaterial(THREE, { pictures, maps, air, wetness, quality, numbers }) {
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  material.onBeforeCompile = function dressGround(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, {
      grassMap: { value: pictures.grass }, sandMap: { value: pictures.sand }, earthMap: { value: pictures.earth }, blossomMap: { value: pictures.blossom },
      mapOfKinds: { value: maps.kinds }, mapOfHeights: { value: maps.heights }, cornerNumbers: { value: numbers }, groundWetness: wetness,
    });
    shader.vertexShader = "attribute vec2 bare;\nvarying vec2 bareness;\nvarying vec3 upward;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nbareness = bare;\nupward = normal;");
    shader.fragmentShader = [
      "uniform sampler2D grassMap; uniform sampler2D sandMap; uniform sampler2D earthMap; uniform sampler2D blossomMap; uniform sampler2D mapOfHeights;",
      "uniform float groundWetness;",
      "varying vec2 bareness;",
      "varying vec3 upward;",
      MAP_GLSL,
      CORNER_NOISE_GLSL,
      BUMP_GLSL,
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec2 flatSpot = spot.xz;
        vec2 edge = abs(flatSpot - vec2(${MAP_MIDDLE[0].toFixed(1)}, ${MAP_MIDDLE[1].toFixed(1)}));
        float known = smoothstep(${MAP_HALF.toFixed(1)}, ${(MAP_HALF - 40).toFixed(1)}, max(edge.x, edge.y));
        // The edges of the map are frayed by a fine noise.
        vec2 frayed = flatSpot + (vec2(noise(flatSpot * 0.31), noise(flatSpot.yx * 0.31 + 60.0)) - 0.5) * 5.0 + (vec2(noise(flatSpot * 1.3), noise(flatSpot.yx * 1.3 + 30.0)) - 0.5) * 1.6;
        vec4 here = texture2D(mapOfKinds, onMap(frayed));
        float away = length(cameraPosition - spot);
        float broad = noise(flatSpot * 0.021 + 7.0);
        float patches = noise(flatSpot * 0.0105 + 40.0) * 0.62 + noise(flatSpot * 0.034 + 80.0) * 0.38;
        float specks = noise(flatSpot * 0.13 + 20.0) * 0.6 + noise(flatSpot * 0.37) * 0.4;
        float lightHere = mix(1.0, here.r, known);
        float earthHere = max(bareness.x, mix(smoothstep(0.52, 0.86, patches * 0.7 + specks * 0.3) * 0.6, here.g, known));
        float bloomHere = mix(smoothstep(0.44, 0.78, noise(flatSpot * 0.016 + 120.0) * 0.6 + specks * 0.4), here.b, known);
        float sandHere = mix(0.2 + 0.6 * smoothstep(0.35, 0.7, broad), here.a, known);
        // Walls of earth are looked at from the side.
        vec2 sided = vec2(flatSpot.x * 0.8 + flatSpot.y * 0.6, spot.y);
        float upright = smoothstep(0.72, 0.5, upward.y);
        vec3 grass = texture2D(grassMap, flatSpot / 3.4).rgb;
        vec3 grassWide = texture2D(grassMap, flatSpot.yx / 13.7 + 0.3).rgb;
        grass *= (0.72 + 1.1 * grassWide.r) * vec3(2.0, 2.15, 0.9);
        vec3 sand = texture2D(sandMap, flatSpot / 7.0).rgb * (0.62 + 0.62 * texture2D(sandMap, flatSpot.yx / 31.0).r);
        vec3 earth = mix(texture2D(earthMap, flatSpot / 5.0).rgb, texture2D(earthMap, sided / 5.0).rgb, upright);
        vec3 earthWide = texture2D(earthMap, flatSpot.yx / 23.0 + 0.4).rgb;
        earth *= (0.7 + 1.8 * earthWide.g) * vec3(1.45, 1.4, 1.42);
        // Hillsides show beds of darker and paler soil, and broad stains.
        earth *= 0.74 + 0.3 * noise(vec2(spot.y * 0.55 + broad * 5.0, flatSpot.x * 0.02)) + 0.28 * noise(flatSpot * 0.055 + 9.0);
        vec3 bloom = texture2D(blossomMap, flatSpot / 4.0).rgb * (1.0 + 0.6 * grassWide.r);
        // Far off the fine pictures turn to one flat colour, so broad strokes take over.
        float farShare = smoothstep(40.0, 260.0, away);
        grass = mix(grass, vec3(1.05, 0.64, 0.04) * (0.62 + 0.6 * specks + 0.36 * broad), farShare * 0.8);
        sand = mix(sand, vec3(0.82, 0.42, 0.13) * (0.72 + 0.4 * specks + 0.24 * broad), farShare * 0.7);
        // Grass thins out over the sand in tufts.
        float grain = grass.r * 0.9 + specks * 0.6;
        float sandShare = smoothstep(0.34, 0.66, sandHere + (0.62 - grain) * 0.6);
        vec3 ground = mix(grass, sand, sandShare);
        float bloomShare = smoothstep(0.35 - 0.3 * farShare, 0.72 + 0.6 * farShare, bloomHere + (specks - 0.5) * 0.7 + (bloom.r - 0.4) * 0.4);
        bloomShare *= 1.0 - 0.8 * sandShare;
        ground = mix(ground, bloom * vec3(1.15, 1.25, 1.75), bloomShare * 0.74);
        float earthShare = smoothstep(0.36 - 0.24 * farShare, 0.64 + 0.45 * farShare, earthHere + (0.34 - earth.r) * 0.9 + (specks - 0.5) * 0.3);
        earthShare *= 1.0 - 0.5 * farShare;
        ground = mix(ground, earth, earthShare);
        // Fallen petals lie on the trodden earth where one starts (picture 02).
        float drift = smoothstep(11.0, 3.0, length((flatSpot - vec2(-2.0, -2.5)) * vec2(0.8, 1.0)) + (specks - 0.5) * 9.0);
        vec3 fallen = texture2D(blossomMap, flatSpot / 5.5 + 0.2).rgb;
        ground = mix(ground, vec3(0.92, 0.5, 0.52) * (0.5 + 0.8 * fallen.g), 0.9 * drift * smoothstep(0.36, 0.5, fallen.r) * smoothstep(0.1, 0.2, fallen.g));
        // Wet and dark at the water's edge, pale sand under it (seen through the shallows).
        float shoreAway = texture2D(mapOfHeights, onMap(flatSpot)).b * 16.0 - 8.0;
        float shore = smoothstep(1.5, 0.1, shoreAway + (specks - 0.5) * 1.6) * known;
        ground *= 1.0 - 0.45 * shore;
        // Under the water it is pale sand.
        ground = mix(ground, texture2D(sandMap, flatSpot / 7.0).rgb * vec3(0.8, 1.0, 1.0), smoothstep(-0.4, -2.2, shoreAway) * known);
        // Backlit grass is deeper in colour; with the sun behind you it is bright gold.
        float facing = dot(normalize(spot.xz - cameraPosition.xz + 0.001), airWay);
        float gold = (1.0 - earthShare) * (1.0 - bloomShare);
        ground *= mix(vec3(1.0), mix(vec3(1.16, 1.16, 1.0), vec3(1.04, 0.92, 0.84), smoothstep(-0.5, 0.9, facing)), gold);
        ground *= mix(vec3(0.40, 0.36, 0.56), vec3(1.0), lightHere);
        ground *= 1.0 - 0.32 * groundWetness;
        diffuseColor.rgb *= ground;
        float bumpHeight = dot(mix(ground, earth, earthShare), vec3(0.5, 0.3, 0.2));
      `)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumped(normal, -vViewPosition, bumpHeight, " + bumpFor(quality) + " * (0.25 + 0.75 * earthShare) * smoothstep(60.0, 8.0, away));");
  };
  material.customProgramCacheKey = function groundKey() {
    return "simulant-past-ground-" + quality;
  };
  return material;
}

// How strong the bumps are by quality, as text for the shader.
function bumpFor(quality) {
  if (quality === "low") {
    return "0.0";
  }
  return "0.32";
}

// Everything solid: Vex stone (kind 0), black rock (1), earth with grass on top (2), bark
// (3, by its own uv), and earth alone (4). Kinds 0 to 2 and 4 take their picture from
// where they stand.
function makeSolidMaterial(THREE, { pictures, maps, air, wetness, glow, quality, numbers }) {
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  material.onBeforeCompile = function dressSolid(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, {
      stoneMap: { value: pictures.stone }, rockMap: { value: pictures.rock }, earthMap: { value: pictures.earth }, barkMap: { value: pictures.bark }, grassMap: { value: pictures.grass },
      mapOfKinds: { value: maps.kinds }, cornerNumbers: { value: numbers }, solidWetness: wetness, solidLight: glow,
    });
    shader.vertexShader = "attribute vec3 surface;\nvarying vec3 surfaceHere;\nvarying vec3 upward;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsurfaceHere = surface;\nupward = normal;");
    shader.fragmentShader = [
      "uniform sampler2D stoneMap; uniform sampler2D rockMap; uniform sampler2D earthMap; uniform sampler2D barkMap; uniform sampler2D grassMap;",
      "uniform float solidWetness;",
      "uniform vec3 solidLight;",
      "varying vec3 surfaceHere;",
      "varying vec3 upward;",
      MAP_GLSL,
      CORNER_NOISE_GLSL,
      BUMP_GLSL,
      `vec4 sideways(sampler2D picture, vec3 place, vec3 share, float size) {
        return texture2D(picture, vec2(place.z, -place.y) / size) * share.x + texture2D(picture, place.xz / size) * share.y + texture2D(picture, vec2(place.x, -place.y) / size) * share.z;
      }`,
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec3 facingShare = pow(abs(normalize(upward)), vec3(6.0));
        facingShare /= facingShare.x + facingShare.y + facingShare.z;
        float away = length(cameraPosition - spot);
        float kind = surfaceHere.z;
        vec3 solid = vec3(0.5);
        float shine = 0.0;
        float bumpShare = 1.0;
        float broad = noise(spot.xz * 0.09 + spot.y * 0.21);
        if (kind < 0.5) {
          vec4 stone = sideways(stoneMap, spot + surfaceHere.x, facingShare, 9.0);
          solid = stone.rgb * (0.78 + 0.44 * broad) * vec3(1.3, 1.32, 1.42);
          shine = stone.a * step(upward.y, 0.7) * step(-0.7, upward.y) * surfaceHere.y;
          // Blown sand and dry grass lie on its tops, dirt climbs its foot.
          float litter = smoothstep(0.55, 0.95, upward.y) * smoothstep(0.4, 0.7, noise(spot.xz * 0.42) * 0.7 + noise(spot.xz * 1.9) * 0.3);
          solid = mix(solid, texture2D(grassMap, spot.xz / 3.4).rgb * vec3(0.9, 0.8, 0.85), litter * 0.5);
        } else if (kind < 1.5) {
          vec4 rock = sideways(rockMap, spot, facingShare, 6.0);
          solid = rock.rgb * vec3(1.6, 1.55, 1.55) * (0.7 + 0.6 * sideways(rockMap, spot.zxy, facingShare.zxy, 23.0).g * 5.0);
          float moss = smoothstep(0.62, 0.92, upward.y) * smoothstep(0.45, 0.62, broad + 0.25 * noise(spot.xz * 2.3) - 0.1) * surfaceHere.y;
          solid = mix(solid, texture2D(grassMap, spot.xz / 3.4).rgb * 0.8, moss);
        } else if (kind < 2.5 || kind > 3.5) {
          solid = sideways(earthMap, spot, facingShare, 5.0).rgb * vec3(1.4, 1.36, 1.38) * (0.62 + 0.8 * broad);
          // Beds of darker and paler soil.
          solid *= 0.78 + 0.44 * noise(vec2(spot.y * 2.6 + broad * 2.0, 3.0));
          if (kind < 2.5) {
            float top = smoothstep(0.5, 0.78, upward.y + 0.22 * (noise(spot.xz * 1.7) - 0.5));
            vec3 grass = texture2D(grassMap, spot.xz / 3.4).rgb * (0.5 + 1.05 * texture2D(grassMap, spot.zx / 13.7 + 0.3).r);
            grass = mix(grass * vec3(1.5, 1.5, 1.0), vec3(0.62, 0.36, 0.05) * (0.7 + 0.6 * noise(spot.xz * 0.8)), 0.6);
            solid = mix(solid, grass, top);
            // Bumps would only make a flicker of so fine a picture.
            bumpShare = 1.0 - top;
          }
        } else {
          solid = texture2D(barkMap, surfaceHere.xy).rgb * (0.72 + 0.56 * broad);
        }
        solid *= 1.0 - 0.3 * solidWetness;
        diffuseColor.rgb *= solid;
        float bumpHeight = dot(solid, vec3(0.5, 0.3, 0.2));
      `)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = bumped(normal, -vViewPosition, bumpHeight, " + bumpFor(quality) + " * bumpShare * smoothstep(50.0, 6.0, away));")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += solidLight * shine * shine;");
  };
  material.customProgramCacheKey = function solidKey() {
    return "simulant-past-solid-" + quality;
  };
  return material;
}

// The skin of the cylinders: a picture by its own uv, whose alpha is light.
function makeTowerMaterial(THREE, { map, air, wetness, glow, name }) {
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", map, vertexColors: true });
  material.onBeforeCompile = function dressTower(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, { solidWetness: wetness, solidLight: glow });
    shader.fragmentShader = "uniform float solidWetness;\nuniform vec3 solidLight;\n" + shader.fragmentShader
      .replace("#include <map_fragment>", "vec4 skin = texture2D(map, vMapUv);\ndiffuseColor.rgb *= skin.rgb * vec3(1.72, 1.74, 1.86) * (1.0 - 0.25 * solidWetness);\n")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += solidLight * skin.a * skin.a * vColor.r;");
  };
  material.customProgramCacheKey = function towerKey() {
    return "simulant-past-tower-" + name;
  };
  return material;
}

// The movement of leaves and grass in the wind.
const SWAY_GLSL = `
  uniform float swayTime;
  uniform float swayGust;
  vec2 swayAt(vec2 place) {
    float slow = sin(swayTime * 0.9 + place.x * 0.21 + place.y * 0.16) + 0.5 * sin(swayTime * 1.7 + place.x * 0.5 - place.y * 0.37);
    float quick = sin(swayTime * 3.1 + place.x * 1.7 + place.y * 2.3);
    return vec2(slow * 0.6 + quick * 0.22, slow * 0.34 - quick * 0.18) * (0.5 + 1.3 * swayGust);
  }
`;

// Cut-outs keep their thickness far away: the smaller copies of a picture lose their thin
// parts, so the further off, the less of a pixel has to be there. size is the
// picture's own, in pixels.
const COVER_GLSL = `
  float coverAt(float cover, vec2 place, vec2 size) {
    vec2 across = dFdx(place * size);
    vec2 down = dFdy(place * size);
    float level = max(0.0, 0.5 * log2(max(dot(across, across), dot(down, down))));
    return cover * (1.0 + 0.32 * level);
  }
`;

// Crowns, vines, flowers, reeds and roots. The attribute `sway` is how many metres the
// wind moves a corner.
function makeCardMaterial(THREE, { pictures, air, wetness, sway, quality }) {
  const map = pictures.cards;
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", map, vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = function dressCards(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, sway, { solidWetness: wetness });
    shader.vertexShader = "attribute float sway;\n" + SWAY_GLSL + shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      transformed.xz += swayAt(position.xz) * sway;`);
    shader.fragmentShader = "uniform float solidWetness;\n" + COVER_GLSL + shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 leaf = texture2D(map, vMapUv);
        if (coverAt(leaf.a, vMapUv, vec2(${map.image.width.toFixed(1)})) < 0.5) {
          discard;
        }
        diffuseColor.rgb *= leaf.rgb * (1.0 - 0.2 * solidWetness);`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      // The low sun shines through them from behind.
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float facing = dot(normalize(spot.xz - cameraPosition.xz + 0.001), airWay);
        totalEmissiveRadiance += diffuseColor.rgb * leaf.rgb * 0.5 * smoothstep(0.3, 1.0, facing);`);
  };
  material.customProgramCacheKey = function cardKey() {
    return "simulant-past-cards-" + quality;
  };
  return material;
}

// The grass and flowers that stand round the eye wherever it goes. Every tuft has its own
// place in a square of reach metres that repeats over the whole land, so it stays where it
// is while one passes, and new ones come up beyond where one can tell. The ground's
// painted map says how high it stands and whether anything grows there.
// `options`: { map, maps, air, wetness, sway, reach, tall, kind ("grass" or "flowers") }.
function makeRoundMaterial(THREE, { map, maps, air, wetness, sway, reach, kind }) {
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", map, side: THREE.DoubleSide });
  let share = "(1.0 - smoothstep(0.3, 0.55, kinds.g + noiseHere * 0.3 - 0.1)) * (1.0 - smoothstep(0.3, 0.62, kinds.a + noiseHere * 0.45))";
  let look = "";
  let size = "(0.62 + 0.6 * tuft.z) * (1.0 - 0.55 * smoothstep(0.4, 0.8, kinds.b))";
  if (kind === "flowers") {
    share = "smoothstep(0.42 + 0.5 * tuft.w, 0.5 + 0.5 * tuft.w, kinds.b) * (1.0 - smoothstep(0.3, 0.5, kinds.g)) * (1.0 - smoothstep(0.5, 0.7, kinds.a))";
    size = "(0.55 + 0.6 * tuft.z)";
    look = "towards = vec3(1.0, 0.94, 1.02);";
  }
  material.onBeforeCompile = function dressRound(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, sway, { solidWetness: wetness, mapOfKinds: { value: maps.kinds }, mapOfHeights: { value: maps.heights } });
    shader.vertexShader = `
      attribute vec4 tuft;
      varying float tuftLight;
      varying float upTuft;
      uniform sampler2D mapOfHeights;
    ` + MAP_GLSL + SWAY_GLSL + `
      float heightAt(ivec2 cell) {
        vec4 kept = texelFetch(mapOfHeights, clamp(cell, ivec2(0), ivec2(${maps.size - 1})), 0);
        return ${MAP_LOW.toFixed(1)} + (kept.r * 255.0 * 256.0 + kept.g * 255.0) / 65535.0 * ${MAP_TALL.toFixed(1)};
      }
      float groundHeight(vec2 place) {
        vec2 cell = onMap(place) * ${maps.size.toFixed(1)} - 0.5;
        ivec2 first = ivec2(floor(cell));
        vec2 share = cell - floor(cell);
        float near = mix(heightAt(first), heightAt(first + ivec2(1, 0)), share.x);
        float far = mix(heightAt(first + ivec2(0, 1)), heightAt(first + ivec2(1, 1)), share.x);
        return mix(near, far, share.y);
      }
    ` + shader.vertexShader
      .replace("#include <begin_vertex>", `
        // The square lies mostly ahead of the eye.
        vec2 ahead = -vec2(viewMatrix[0][2], viewMatrix[2][2]);
        ahead *= smoothstep(0.1, 0.5, length(ahead)) / max(length(ahead), 0.001);
        vec2 middle = cameraPosition.xz + ahead * ${(reach * 0.34).toFixed(2)};
        vec2 root = middle + mod(tuft.xy * ${reach.toFixed(1)} - middle + ${(reach / 2).toFixed(1)}, ${reach.toFixed(1)}) - ${(reach / 2).toFixed(1)};
        vec4 kinds = textureLod(mapOfKinds, onMap(root), 0.0);
        float noiseHere = tuft.w - 0.5;
        float foot = groundHeight(root);
        vec2 fromEdge = ${(reach / 2).toFixed(1)} - abs(root - middle);
        float grown = ${share};
        grown *= smoothstep(0.0, ${(reach * 0.16).toFixed(1)}, min(fromEdge.x, fromEdge.y));
        grown *= step(0.12, foot) * smoothstep(${(MAP_HALF - 4).toFixed(1)}, ${(MAP_HALF - 24).toFixed(1)}, max(abs(root.x - ${MAP_MIDDLE[0].toFixed(1)}), abs(root.y - ${MAP_MIDDLE[1].toFixed(1)})));
        float tall = ${size} * grown;
        float turn = tuft.w * 37.0;
        vec3 transformed = position * tall;
        transformed.xz = vec2(transformed.x * cos(turn) - transformed.z * sin(turn), transformed.x * sin(turn) + transformed.z * cos(turn));
        transformed.xz += swayAt(root) * position.y * position.y * 0.17 * grown;
        // They stoop out of the way of who is right among them.
        float close = smoothstep(1.7, 0.3, length(vec3(root.x, foot + 0.4, root.y) - cameraPosition));
        transformed.y *= 1.0 - 0.75 * close;
        transformed += vec3(root.x, foot - 0.05, root.y);
        if (grown < 0.06) {
          transformed = vec3(root.x, -60.0, root.y);
        }
        tuftLight = mix(0.42, 1.0, kinds.r) * (0.92 + 0.13 * tuft.z);
        upTuft = position.y;
      `)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);");
    shader.fragmentShader = "uniform float solidWetness;\nvarying float tuftLight;\nvarying float upTuft;\n" + COVER_GLSL + shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 leaf = texture2D(map, vMapUv);
        if (coverAt(leaf.a, vMapUv, vec2(${map.image.width.toFixed(1)}, ${map.image.height.toFixed(1)})) < 0.42) {
          discard;
        }
        float facing = dot(normalize(spot.xz - cameraPosition.xz + 0.001), airWay);
        vec3 towards = mix(vec3(1.25, 1.42, 0.8), vec3(1.2, 1.2, 0.7), smoothstep(-0.5, 0.9, facing));
        ${look}
        diffuseColor.rgb *= leaf.rgb * towards * tuftLight * (1.0 - 0.25 * solidWetness) * (0.8 + 0.32 * upTuft);`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.55 * smoothstep(0.2, 1.0, facing) * upTuft * tuftLight;`);
  };
  material.customProgramCacheKey = function roundKey() {
    return "simulant-past-round-" + kind + "-" + reach;
  };
  return material;
}

// The white fluid in the Vex channel: it shines, and thin veins of light run through it.
function makeFluidMaterial(THREE, { air, sway, numbers }) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  material.onBeforeCompile = function dressFluid(shader) {
    addAir(shader, air);
    Object.assign(shader.uniforms, { swayTime: sway.swayTime, cornerNumbers: { value: numbers } });
    shader.fragmentShader = "uniform float swayTime;\n" + CORNER_NOISE_GLSL + shader.fragmentShader.replace("#include <map_fragment>", `
      vec2 flow = spot.xz * 0.16 + vec2(swayTime * 0.02, -swayTime * 0.035);
      vec2 bend = vec2(noise(flow), noise(flow + 9.0)) * 1.7;
      float first = 1.0 - abs(noise(flow * 1.6 + bend) * 2.0 - 1.0);
      float second = 1.0 - abs(noise(flow * 4.1 - bend + 5.0) * 2.0 - 1.0);
      float veins = smoothstep(0.86, 1.0, first) + 0.6 * smoothstep(0.88, 1.0, second);
      float broad = noise(flow * 0.7 + 30.0);
      diffuseColor.rgb = mix(vec3(0.62, 0.72, 0.86), vec3(1.05, 1.08, 1.12), 0.35 + 0.65 * broad) + vec3(1.5, 1.7, 1.9) * veins;`);
  };
  material.customProgramCacheKey = function fluidKey() {
    return "simulant-past-fluid";
  };
  return material;
}

// Makes all materials. `options`: { pictures, maps, air, wetness, sway, glow, quality,
// grassReach, flowerReach }. Returns them by name, and dispose() for the noise.
export function makeMaterials(THREE, options) {
  const numbers = makeCornerNumbers(THREE);
  const all = { ...options, numbers };
  return {
    ground: makeGroundMaterial(THREE, all),
    solid: makeSolidMaterial(THREE, all),
    great: makeTowerMaterial(THREE, { ...all, map: options.pictures.great, name: "great" }),
    small: makeTowerMaterial(THREE, { ...all, map: options.pictures.small, name: "small" }),
    cards: makeCardMaterial(THREE, all),
    grass: makeRoundMaterial(THREE, { ...all, map: options.pictures.blades, reach: options.grassReach, kind: "grass" }),
    flowers: makeRoundMaterial(THREE, { ...all, map: options.pictures.cards, reach: options.flowerReach, kind: "flowers" }),
    fluid: makeFluidMaterial(THREE, all),
    dispose() {
      numbers.dispose();
    },
  };
}
