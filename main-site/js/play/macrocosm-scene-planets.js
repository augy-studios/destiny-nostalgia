// The fifteen planets of Macrocosm's room and the lights that go with them: the thin
// shining edge, what a planet looks like while Planetary Insight shows it, the beads of
// light that run from a planet to where it's being sent, the plates, the shard and sparks.
//
// A planet shows Light as a white globe with dark blue map patches and a white glow, and
// Dark as black glass with a burning orange ring inside. The shapes differ as well as the
// colours, and the room always puts the word beside them.
//
// createPlanets(THREE, { scene, textures, uniforms, quality, lampSpots }) returns
//   { planets, plates, update(seconds), setTrails(list, seconds), setShard(...), setCrash(...), burst(...),
//   updateSparks(...) }.
// planets[n] is a plain object the room changes: position, size, reveal (0 to 1), kindMix
// (0 Light, 1 Dark), glow, spin, veil (0 to 1: how far the haze has swallowed it).

import { HAZE_CODE, PLATE_CENTRES } from "./macrocosm-scene-room.js";
import { place } from "./macrocosm-scene-shapes.js";
import { PLANET_LOOKS, seededRandom } from "./macrocosm-scene-paint.js";

export const PLANET_COUNT = 15;
// How fast a planet turns, in turns a second: from about 20 seconds a turn to about 12.
const SLOWEST_TURN = 0.05;
const TURN_STEP = 0.011;
const PLATE_RADIUS = 1.75;
const PILLAR_HEIGHT = 8;
// How far the light of a plate reaches over the floor.
const PLATE_GLOW_RADIUS = PLATE_RADIUS * 2.2;
const TRAIL_COUNT = 13;
const BEADS_PER_TRAIL = 20;

// The two signs, drawn from a spot on the side of the planet that faces the viewer
// (`spot`, 1 at the edge). The Light one also needs the map, which turns with the planet.
const SIGN_CODE = `
  vec3 lightSign(vec2 spot, vec2 sheet, float seconds) {
    float land = texture2D(noiseMap, sheet * vec2(1.0, 0.55) + 0.13).r + (texture2D(noiseMap, sheet * vec2(4.0, 2.2)).g - 0.5) * 0.34;
    float patches = smoothstep(0.492, 0.51, land);
    float inner = smoothstep(0.55, 0.62, land) * (0.02 + 0.2 * texture2D(noiseMap, sheet * vec2(9.0, 5.0)).g);
    vec3 colour = mix(vec3(1.0, 1.08, 1.15), vec3(0.035, 0.055, 0.1) + inner, patches);
    return colour + smoothstep(0.86, 1.0, length(spot)) * vec3(0.8, 0.95, 1.1);
  }
  vec3 darkSign(vec2 spot, float seconds) {
    float outward = length(spot);
    float around = atan(spot.y, spot.x);
    float flicker = texture2D(noiseMap, vec2(around * 0.32 + seconds * 0.05, outward * 0.6 - seconds * 0.11)).r;
    float fine = texture2D(noiseMap, spot * 0.55 + vec2(seconds * 0.03, 0.0)).g;
    float reach = 0.5 + (flicker - 0.5) * 0.24;
    float fromRing = (outward - reach) / 0.1;
    float ring = exp(-fromRing * fromRing) * (0.65 + fine * 0.9);
    float fromHeart = (outward - 0.2) / 0.07;
    float heart = exp(-fromHeart * fromHeart) * 0.55;
    float sparks = smoothstep(0.66, 0.76, fine) * smoothstep(0.95, 0.6, outward);
    vec3 colour = vec3(0.035, 0.02, 0.016) + vec3(1.05, 0.33, 0.06) * (ring + heart) + vec3(0.9, 0.42, 0.14) * ring * ring * 0.4 + vec3(1.0, 0.5, 0.2) * sparks * 0.5;
    return colour + smoothstep(0.9, 1.0, outward) * vec3(0.75, 0.6, 0.5);
  }
`;

// The planets themselves: one picture for all, one draw call.
function makePlanetMesh(THREE, textures, uniforms, segments) {
  const geometry = new THREE.SphereGeometry(1, segments, Math.round(segments * 0.66));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, planetMap: { value: textures.planets } },
    vertexShader: `
      attribute vec3 looks;
      attribute vec3 turns;
      attribute vec3 rims;
      varying vec3 look;
      varying vec3 rimTint;
      varying vec2 picture;
      varying vec3 viewNormal;
      varying vec3 worldNormal;
      varying vec3 viewPlace;
      varying float cell;
      varying float veil;
      void main() {
        look = looks;
        rimTint = rims;
        cell = turns.x;
        veil = turns.z;
        picture = vec2(uv.x + turns.y, uv.y);
        vec4 world = instanceMatrix * vec4(position, 1.0);
        worldNormal = normalize(mat3(instanceMatrix) * normal);
        viewNormal = normalize(mat3(viewMatrix) * worldNormal);
        vec4 seen = viewMatrix * world;
        viewPlace = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 look;
      varying vec3 rimTint;
      varying vec2 picture;
      varying vec3 viewNormal;
      varying vec3 worldNormal;
      varying vec3 viewPlace;
      varying float cell;
      varying float veil;
      uniform sampler2D planetMap;
      uniform sampler2D noiseMap;
      uniform float seconds;
      ${HAZE_CODE}
      ${SIGN_CODE}
      void main() {
        float number = floor(cell + 0.5);
        vec2 corner = vec2(mod(number, 4.0), 3.0 - floor(number / 4.0));
        // Fine cloud and rock on top of the picture: it pushes the colours about in thin
        // wisps, and adds grain. Planets with bands get theirs drawn out sideways.
        float isBanded = max(max(step(abs(number), 0.5), step(abs(number - 7.0), 0.5)), step(abs(number - 9.0), 0.5));
        vec2 stretch = mix(vec2(3.0, 2.0), vec2(1.0, 7.0), isBanded);
        // The clouds drift over the ground as the planet turns, the fine ones the other way,
        // so that the picture itself keeps changing.
        vec4 wisps = texture2D(noiseMap, picture * stretch + number * 0.21 + vec2(fract(seconds * 0.03), fract(seconds * 0.007)));
        vec4 grain = texture2D(noiseMap, picture * stretch * 3.1 + wisps.rg * 0.16 - vec2(fract(seconds * 0.04), 0.0));
        vec2 moved = picture + (wisps.rg - 0.5) * mix(vec2(0.07, 0.09), vec2(0.12, 0.05), isBanded) + (grain.rg - 0.5) * 0.035;
        vec2 inside = vec2(clamp(fract(moved.x), 0.004, 0.996), clamp(moved.y, 0.008, 0.992));
        // The size of the picture is taken before it wraps, or a seam would show.
        vec3 paint = textureGrad(planetMap, (corner + inside) / 4.0, dFdx(picture) * 0.16, dFdy(picture) * 0.16).rgb;
        float relief = (grain.g - 0.5) * 1.1 + (wisps.g - 0.5) * 0.5 + (texture2D(noiseMap, picture * stretch * 8.0 + 0.3).g - 0.5) * 0.5;
        paint *= clamp(1.0 + relief * 0.85, 0.35, 1.7);
        vec3 normal = normalize(worldNormal);
        vec3 facingNormal = normalize(viewNormal);
        vec3 toEye = normalize(-viewPlace);
        // Light falls on them from the shaft, high up at the back, and they glow faintly by
        // themselves; the third is half in shade.
        float side = dot(normal, normalize(vec3(0.34, 0.78, 0.34)));
        float lit = 0.3 + 0.95 * smoothstep(-0.75, 0.85, side);
        if (number == 2.0) {
          lit = 0.13 + 1.05 * smoothstep(-0.02, 0.14, dot(normal, normalize(vec3(0.85, 0.1, 0.4))));
        }
        vec3 colour = paint * lit * 1.5;
        float gloss = pow(max(dot(facingNormal, normalize(toEye + vec3(-0.2, 0.9, 0.1))), 0.0), 30.0);
        colour += vec3(0.5, 0.62, 0.66) * gloss * (0.16 + wisps.g * 0.3);
        // Air: a soft veil towards the edge and one thin bright line on it.
        float edge = 1.0 - clamp(dot(facingNormal, toEye), 0.0, 1.0);
        colour = mix(colour, rimTint * 0.62, pow(edge, 2.4) * 0.4);
        colour += rimTint * smoothstep(0.66, 0.8, edge) * (0.5 + 0.35 * lit);
        // Look straight at the planet: this spot is the same wherever it stands on screen.
        vec3 sideways = normalize(cross(vec3(0.0, 1.0, 0.0), toEye));
        vec3 upward = cross(toEye, sideways);
        vec2 spot = vec2(dot(facingNormal, sideways), dot(facingNormal, upward));
        vec3 sign = mix(lightSign(spot, picture, seconds), darkSign(spot, seconds), look.y);
        colour = mix(colour, sign, look.x);
        colour += vec3(0.95, 0.98, 1.0) * look.z * (0.08 + smoothstep(0.55, 1.0, edge) * 0.9);
        // The haze dims the far ones most, and the three in the middle least.
        colour = addHaze(colour, viewPlace, mix(1.5 - step(11.5, number) * 0.5, 0.4, look.x));
        gl_FragColor = vec4(mix(colour, hazeTint(normalize(viewPlace * mat3(viewMatrix))), veil), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(PLANET_COUNT * 3), 3);
  const turns = new THREE.InstancedBufferAttribute(new Float32Array(PLANET_COUNT * 3), 3);
  const rims = new THREE.InstancedBufferAttribute(new Float32Array(PLANET_COUNT * 3), 3);
  PLANET_LOOKS.forEach((look, index) => {
    const tint = new THREE.Color(look.rim);
    rims.setXYZ(index, tint.r, tint.g, tint.b);
  });
  looks.setUsage(THREE.DynamicDrawUsage);
  turns.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("looks", looks);
  geometry.setAttribute("turns", turns);
  geometry.setAttribute("rims", rims);
  const mesh = new THREE.InstancedMesh(geometry, material, PLANET_COUNT);
  mesh.frustumCulled = false;
  return { mesh, looks, turns };
}

// Flat soft lights that always face the viewer. Each has a place, a size and a colour.
function makeGlows(THREE, textures, count, isAdding) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  tints.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("tints", tints);
  let blending = THREE.NormalBlending;
  if (isAdding) {
    blending = THREE.AdditiveBlending;
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { glowMap: { value: textures.glow } },
    transparent: true,
    depthWrite: false,
    blending,
    vertexShader: `
      attribute vec4 tints;
      varying vec4 tint;
      varying vec2 sheet;
      void main() {
        tint = tints;
        sheet = uv;
        vec4 middle = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * (middle + vec4(position.xy * size, 0.0, 0.0));
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec2 sheet;
      uniform sampler2D glowMap;
      void main() {
        gl_FragColor = vec4(tint.rgb, tint.a * texture2D(glowMap, sheet).a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    // Sets one light: position [x, y, z], size, colour (a Color) and strength.
    set(index, position, size, colour, strength) {
      matrix.makeScale(size, size, size);
      matrix.setPosition(position[0], position[1], position[2]);
      mesh.setMatrixAt(index, matrix);
      tints.setXYZW(index, colour.r, colour.g, colour.b, strength);
    },
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
      tints.needsUpdate = true;
    },
  };
}

// The three plates: sunken black dishes with a net of round studs. When one is lit the dish
// glows under the studs and its light spreads over the wet floor round it. For Light there is
// a white sun in it, for Dark it is near black with a burning ring: the same two signs as on
// the planets. A shaft of light rises from each to the planets over it.
function makePlates(THREE, textures, uniforms, layout) {
  const disc = new THREE.CircleGeometry(PLATE_RADIUS, 48);
  disc.rotateX(-Math.PI / 2);
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(9), 3);
  looks.setUsage(THREE.DynamicDrawUsage);
  disc.setAttribute("looks", looks);
  const discMaterial = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, plateMap: { value: textures.plate } },
    vertexShader: `
      attribute vec3 looks;
      varying vec3 look;
      varying vec2 spot;
      varying vec3 seenAt;
      void main() {
        look = looks;
        spot = position.xz / ${PLATE_RADIUS.toFixed(2)};
        vec4 seen = viewMatrix * instanceMatrix * vec4(position, 1.0);
        seenAt = seen.xyz;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec3 look;
      varying vec2 spot;
      varying vec3 seenAt;
      uniform sampler2D plateMap;
      uniform sampler2D foilMap;
      uniform sampler2D noiseMap;
      uniform vec3 beamColour;
      uniform float seconds;
      ${HAZE_CODE}
      void main() {
        // The picture is bright where the dish shows and dark on the studs and the bars.
        float dots = texture2D(plateMap, spot * 0.5 + 0.5).r;
        // The studs stand up from it: their lower edge catches the glow, and they shade the
        // strip of the dish right in front of them.
        float lip = clamp(texture2D(plateMap, spot * 0.5 + 0.5 + vec2(0.0, 0.014)).r - dots, 0.0, 1.0);
        float shade = clamp(dots - texture2D(plateMap, spot * 0.5 + 0.5 - vec2(0.0, 0.014)).r, 0.0, 1.0);
        float outward = length(spot);
        float around = atan(spot.y, spot.x);
        float wear = texture2D(noiseMap, spot * 0.6 + 0.2).r;
        vec3 stone = mix(vec3(0.006, 0.009, 0.011), beamColour * 0.34, dots * smoothstep(0.2, 0.6, wear));
        // Light: a white sun with rays, over a cool white disc.
        float rays = smoothstep(0.25, 0.75, cos(around * 12.0)) * smoothstep(0.42, 0.52, outward) * smoothstep(0.93, 0.7, outward);
        float sun = max(rays, smoothstep(0.36, 0.31, outward));
        vec3 white = (vec3(0.13, 0.22, 0.32) + vec3(0.4, 0.45, 0.5) * sun) * mix(0.16, 1.0, dots);
        white *= 1.0 - shade * 0.5;
        white += vec3(0.4, 0.55, 0.68) * (lip * 0.8 + smoothstep(0.03, 0.005, abs(outward - 0.93)) * 0.5);
        // Dark: near black, with one burning ring.
        float flicker = texture2D(foilMap, vec2(around * 0.32, outward * 0.6 - seconds * 0.04)).b;
        float fromRing = (outward - 0.62 - (flicker - 0.5) * 0.06) / 0.085;
        float ring = exp(-fromRing * fromRing);
        float fromEmber = (outward - 0.62) / 0.24;
        float ember = exp(-fromEmber * fromEmber) * flicker;
        vec3 black = vec3(0.012, 0.007, 0.006) + vec3(0.12, 0.045, 0.014) * dots + (vec3(1.7, 0.58, 0.1) * ring * (0.6 + flicker) + vec3(0.8, 0.18, 0.03) * ember * 0.6) * mix(0.25, 1.0, dots);
        black += vec3(0.9, 0.34, 0.08) * lip * (0.25 + ember);
        vec3 lit = mix(white, black, look.y) * (0.94 + 0.08 * sin(seconds * 2.4 - outward * 5.0));
        vec3 colour = mix(stone, lit, look.x);
        gl_FragColor = vec4(addHaze(colour, seenAt, 1.0 - look.x * 0.5), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const discs = new THREE.InstancedMesh(disc, discMaterial, 3);
  discs.frustumCulled = false;
  const pillar = new THREE.CylinderGeometry(PLATE_RADIUS * 0.92, PLATE_RADIUS * 0.98, PILLAR_HEIGHT, 36, 1, true);
  pillar.translate(0, PILLAR_HEIGHT / 2, 0);
  pillar.setAttribute("looks", looks);
  const pillarMaterial = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 looks;
      varying vec3 look;
      varying vec2 sheet;
      void main() {
        look = looks;
        sheet = uv;
        gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 look;
      varying vec2 sheet;
      uniform float seconds;
      uniform sampler2D noiseMap;
      void main() {
        float streak = texture2D(noiseMap, vec2(sheet.x * 2.0, sheet.y * 0.12 - seconds * 0.05)).g;
        vec3 colour = mix(vec3(0.52, 0.77, 0.9), vec3(1.0, 0.4, 0.08), look.y);
        // The Dark one is only a few sparks and strands of fire, so that it stays dark.
        float body = mix(0.2 + smoothstep(0.42, 0.75, streak) * 0.6, smoothstep(0.52, 0.8, streak) * 0.75, look.y);
        // The Light one is gone before it reaches the planet, so that its map stays clear.
        float strength = pow(max(1.0 - sheet.y, 0.0), 2.0) * body * look.z * mix(smoothstep(0.62, 0.2, sheet.y), 1.0, look.y);
        gl_FragColor = vec4(colour * strength * mix(0.065, 0.24, look.y), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const pillars = new THREE.InstancedMesh(pillar, pillarMaterial, 3);
  pillars.frustumCulled = false;
  pillars.renderOrder = 5;
  const floorGlows = new THREE.InstancedMesh(...makePlateGlow(THREE, uniforms, looks), 3);
  floorGlows.frustumCulled = false;
  floorGlows.renderOrder = 2;
  layout.plates.forEach(([x, y, z], index) => {
    const size = [layout.plateSize, 1, layout.plateSize];
    const matrix = place(THREE, [x, y + 0.02, z], [0, 0, 0], size);
    discs.setMatrixAt(index, matrix);
    pillars.setMatrixAt(index, matrix);
    floorGlows.setMatrixAt(index, place(THREE, [x, y - 0.012, z], [0, 0, 0], size));
  });
  return { discs, pillars, floorGlows, looks };
}

// The light a lit plate throws over the wet floor, as [geometry, material]. It is broken up
// by the ripples and drawn out towards the viewer, as a reflection would be.
function makePlateGlow(THREE, uniforms, looks) {
  const geometry = new THREE.CircleGeometry(PLATE_GLOW_RADIUS, 32);
  geometry.rotateX(-Math.PI / 2);
  geometry.setAttribute("looks", looks);
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 looks;
      varying vec3 look;
      varying vec2 spot;
      varying vec2 world;
      void main() {
        look = looks;
        spot = position.xz / ${PLATE_RADIUS.toFixed(2)};
        vec4 stands = instanceMatrix * vec4(position, 1.0);
        world = stands.xz;
        gl_Position = projectionMatrix * viewMatrix * stands;
      }`,
    fragmentShader: `
      varying vec3 look;
      varying vec2 spot;
      varying vec2 world;
      uniform sampler2D foilMap;
      uniform sampler2D noiseMap;
      void main() {
        float outward = length(spot);
        float fade = smoothstep(2.2, 1.0, outward) * smoothstep(0.9, 1.02, outward);
        float ripples = texture2D(foilMap, world * vec2(0.09, 0.42)).b;
        float wear = texture2D(noiseMap, world * 0.11).r;
        float streak = smoothstep(0.55, 0.05, abs(spot.x)) * smoothstep(0.6, 1.4, spot.y);
        vec3 colour = mix(vec3(0.34, 0.5, 0.64), vec3(0.85, 0.26, 0.05), look.y);
        float strength = fade * fade * (0.25 + ripples * 0.6 + wear * 0.3 + streak * 0.7) * look.x * mix(0.3, 0.5, look.y);
        gl_FragColor = vec4(colour * strength, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return [geometry, material];
}

// The Planetary Shard, which ends the shift early: a cut crystal with splinters round it.
function makeShard(THREE) {
  const group = new THREE.Group();
  const crystal = new THREE.MeshStandardMaterial({ color: "#d9f6ff", emissive: "#5cc3e6", emissiveIntensity: 1.1, roughness: 0.14, metalness: 0.2, flatShading: true });
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), crystal);
  heart.scale.set(0.72, 1.75, 0.72);
  const splinters = new THREE.Group();
  for (let index = 0; index < 7; index += 1) {
    const splinter = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17 + (index % 3) * 0.05, 0), crystal);
    const angle = (index * Math.PI * 2) / 7;
    splinter.position.set(Math.cos(angle) * 1.12, Math.sin(index * 2.1) * 0.6, Math.sin(angle) * 1.12);
    splinter.scale.set(0.6, 1.9, 0.6);
    splinter.rotation.set(index, 0, Math.cos(angle) * 0.5);
    splinters.add(splinter);
  }
  group.add(heart, splinters);
  return {
    group,
    update(seconds) {
      heart.rotation.y = seconds * 0.7;
      splinters.rotation.y = -seconds * 0.9;
    },
  };
}

export function createPlanets(THREE, { scene, textures, uniforms, quality, lampSpots, layout }) {
  let segments = 56;
  if (quality === "medium") {
    segments = 40;
  }
  let beadLevel = 1;
  if (quality !== "high") {
    beadLevel = 0;
  }
  if (quality === "low") {
    segments = 24;
  }
  const { mesh, looks, turns } = makePlanetMesh(THREE, textures, uniforms, segments);
  const lightColour = new THREE.Color("#dff2ff");
  const darkColour = new THREE.Color("#ff8a3a");
  const paleColour = new THREE.Color("#d9f4ff");
  const shardColour = new THREE.Color("#7fdcff");
  const lampColour = new THREE.Color("#d8f6ff");
  const glowColour = new THREE.Color();
  const rimColours = PLANET_LOOKS.map((look) => {
    return new THREE.Color(look.rim);
  });
  // What each planet looks like in the wet floor: its two middle colours, mixed.
  const mirrorColours = PLANET_LOOKS.map((look) => {
    return new THREE.Color(look.colours[1]).lerp(new THREE.Color(look.colours[2]), 0.5);
  });
  // Glows: one a planet, one a lamp and one for the shard.
  const glows = makeGlows(THREE, textures, PLANET_COUNT + lampSpots.length + 1, true);
  const shardGlow = PLANET_COUNT + lampSpots.length;
  lampSpots.forEach((spot, index) => {
    glows.set(PLANET_COUNT + index, spot, 1.7, lampColour, 0.5);
  });
  const beadMaterial = new THREE.MeshBasicMaterial({ color: "#e6f8ff", fog: false });
  const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, beadLevel), beadMaterial, TRAIL_COUNT * BEADS_PER_TRAIL);
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beads.frustumCulled = false;
  const plates = makePlates(THREE, textures, uniforms, layout);
  const shard = makeShard(THREE);
  let sparkCount = 220;
  if (quality === "low") {
    sparkCount = 90;
  }
  const sparkLights = makeGlows(THREE, textures, sparkCount, true);
  // The burst when the planets collide. It lies over everything, so that no edge cuts it off.
  const crash = makeGlows(THREE, textures, 1, true);
  crash.mesh.material.depthTest = false;
  crash.mesh.visible = false;
  const crashColour = new THREE.Color("#ffd2a2");
  const sparks = [];
  const random = seededRandom(1234);
  for (let index = 0; index < sparkCount; index += 1) {
    sparks.push({ life: 0, span: 1, position: [0, -50, 0], speed: [0, 0, 0], size: 0.3, colour: new THREE.Color(), pull: 0 });
  }
  let nextSpark = 0;
  scene.add(mesh, glows.mesh, beads, plates.discs, plates.pillars, plates.floorGlows, shard.group, sparkLights.mesh, crash.mesh);

  const planets = [];
  for (let index = 0; index < PLANET_COUNT; index += 1) {
    planets.push({ position: [0, 0, 0], size: 1, reveal: 0, kindMix: 0, glow: 0, spin: index * 0.37, veil: 0 });
  }
  const plateLooks = [0, 1, 2].map(() => {
    return { lit: 0, kindMix: 0, pillar: 0 };
  });

  // Copies the plain objects above into the draw calls.
  function update(seconds) {
    planets.forEach((planet, index) => {
      const size = Math.max(0.0001, planet.size);
      mesh.setMatrixAt(index, place(THREE, planet.position, [0.16, 0, 0.2 * Math.sin(index * 2.4)], [size, size, size]));
      looks.setXYZ(index, planet.reveal, planet.kindMix, planet.glow);
      turns.setXYZ(index, index, planet.spin + seconds * (SLOWEST_TURN + (index % 4) * TURN_STEP), planet.veil);
      glowColour.copy(lightColour).lerp(darkColour, planet.kindMix);
      let strength = planet.reveal * 0.4;
      if (planet.glow > strength) {
        glowColour.copy(paleColour);
        strength = planet.glow * 0.34;
      } else if (planet.reveal < 0.05) {
        glowColour.copy(rimColours[index]);
        strength = 0.1;
      }
      glows.set(index, planet.position, size * 4.6, glowColour, strength * (1 - planet.veil));
      const [x, y, z] = planet.position;
      uniforms.planetSpots.value.set([x, y, z, size * (1 - planet.veil)], index * 4);
      const mirrored = uniforms.planetTints.value[index];
      mirrored.copy(lightColour).lerp(darkColour, planet.kindMix);
      mirrored.lerpColors(mirrorColours[index], mirrored, planet.reveal);
    });
    mesh.instanceMatrix.needsUpdate = true;
    looks.needsUpdate = true;
    turns.needsUpdate = true;
    plateLooks.forEach((plate, index) => {
      plates.looks.setXYZ(index, plate.lit, plate.kindMix, plate.pillar);
    });
    plates.looks.needsUpdate = true;
    plates.pillars.visible = plateLooks.some((plate) => {
      return plate.pillar > 0.01;
    });
    plates.floorGlows.visible = plateLooks.some((plate) => {
      return plate.lit > 0.01;
    });
    glows.commit();
  }

  // Shows the shard at a position, or hides it when `amount` is 0.
  function setShard(position, amount, seconds) {
    shard.group.visible = amount > 0.01;
    shard.group.position.set(...position);
    shard.group.scale.setScalar(Math.max(0.0001, amount));
    shard.update(seconds);
    glows.set(shardGlow, position, 5 * amount, shardColour, 0.55 * amount);
  }

  // Shows the light of a collision at a position, or hides it when `strength` is 0.
  function setCrash(position, size, strength) {
    crash.mesh.visible = strength > 0.01;
    crash.set(0, position, size, crashColour, strength);
    crash.commit();
  }

  // Strings of beads: each trail is { from, to, lift, isHeld, reach }, and beads run from one to the
  // other over an arch. A held planet has no target yet, so its beads circle it.
  function setTrails(trails, seconds) {
    const hidden = place(THREE, [0, -60, 0], [0, 0, 0], [0.0001, 0.0001, 0.0001]);
    for (let trail = 0; trail < TRAIL_COUNT; trail += 1) {
      const item = trails[trail];
      for (let bead = 0; bead < BEADS_PER_TRAIL; bead += 1) {
        const index = trail * BEADS_PER_TRAIL + bead;
        if (item === undefined) {
          beads.setMatrixAt(index, hidden);
          continue;
        }
        if (item.isHeld) {
          const angle = (bead / BEADS_PER_TRAIL) * Math.PI * 2 + seconds * 1.5;
          const [x, y, z] = item.from;
          beads.setMatrixAt(index, place(THREE, [x + Math.cos(angle) * (item.reach + 0.45), y + Math.sin(angle * 3) * 0.16, z + Math.sin(angle) * (item.reach + 0.45)], [0, 0, 0], [0.9, 0.9, 0.9]));
          continue;
        }
        const amount = (bead / BEADS_PER_TRAIL + seconds * 0.13) % 1;
        const point = archPoint(item.from, item.to, amount, item.lift);
        const size = 0.5 + Math.sin(amount * Math.PI) * 0.75;
        beads.setMatrixAt(index, place(THREE, point, [0, 0, 0], [size, size, size]));
      }
    }
    beads.count = Math.max(1, Math.min(trails.length, TRAIL_COUNT)) * BEADS_PER_TRAIL;
    beads.visible = trails.length > 0;
    beads.instanceMatrix.needsUpdate = true;
  }

  // Throws sparks out from a spot. Options: count, colour, speed, span (seconds), size,
  // pull (how fast they fall, or rise if it is below 0).
  function burst(position, { count, colour, speed, span, size, pull = 3 }) {
    for (let index = 0; index < count; index += 1) {
      const spark = sparks[nextSpark];
      nextSpark = (nextSpark + 1) % sparks.length;
      const angle = random() * Math.PI * 2;
      const height = random() * 2 - 1;
      const ring = Math.sqrt(1 - height * height);
      const push = speed * (0.35 + random() * 0.65);
      spark.life = span * (0.5 + random() * 0.5);
      spark.span = spark.life;
      spark.position = [...position];
      spark.speed = [Math.cos(angle) * ring * push, height * push, Math.sin(angle) * ring * push];
      spark.size = size * (0.5 + random());
      spark.pull = pull;
      spark.colour.set(colour);
    }
  }

  // Moves the sparks. Spare ones drift about as dust in the beam.
  function updateSparks(seconds, delta, isReduced) {
    sparks.forEach((spark, index) => {
      if (spark.life > 0) {
        spark.life -= delta;
        spark.speed[1] -= spark.pull * delta;
        for (let axis = 0; axis < 3; axis += 1) {
          spark.position[axis] += spark.speed[axis] * delta;
        }
        sparkLights.set(index, spark.position, spark.size, spark.colour, Math.max(0, spark.life / spark.span));
        return;
      }
      let drift = seconds;
      if (isReduced) {
        drift = 0;
      }
      const x = Math.sin(index * 12.9) * 15 + Math.sin(drift * 0.1 + index) * 1.4;
      const y = 0.6 + ((index * 0.618 + drift * 0.012) % 1) * 9;
      const z = Math.cos(index * 7.3) * 14 - 3 + Math.cos(drift * 0.08 + index * 2) * 1.2;
      const twinkle = 0.22 + Math.sin(drift * 0.9 + index * 1.7) * 0.16;
      sparkLights.set(index, [x, y, z], 0.16, paleColour, twinkle);
    });
    sparkLights.commit();
  }

  return { planets, plates: plateLooks, update, setShard, setTrails, setCrash, burst, updateSparks };
}

// A point on an arch from one spot to another; `lift` is how high it rises.
export function archPoint(from, to, amount, lift) {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount + Math.sin(amount * Math.PI) * lift,
    from[2] + (to[2] - from[2]) * amount,
  ];
}
