// The light of The Vault's room, shared by everything in it. One globe hangs over the machine
// and nearly everything seen is lit by it, straight through the black rings of the cage. Its
// shadows are the look of the room, and there are two pictures of them. One is drawn once, from
// the shapes, as seen from the globe looking down (low and wide directions are squeezed towards
// the edge of that picture). The other is the lace the cage throws on the floor, painted after
// the real floor (the-vault-scene-paint.js), and there the cage's own shapes don't count. The haze glows round the globe too.

import { LACE_REACH } from "./the-vault-scene-paint.js";

// Where the globe hangs, in metres over the middle of the floor.
export const GLOBE_HEIGHT = 12.4;

const SHADOW_SIZES = { high: 4096, medium: 2048, low: 1024 };

// Where a place lies in the globe's picture, and how far it is.
const GLOBE_VIEW_CODE = `
  const float LACE_REACH = ${LACE_REACH.toFixed(1)};
  const vec3 GLOBE = vec3(0.0, ${GLOBE_HEIGHT.toFixed(2)}, 0.0);
  vec2 seenFromGlobe(vec3 place) {
    vec3 ray = place - GLOBE;
    float down = max(-ray.y, 0.05);
    vec2 slope = ray.xz / down;
    return slope / (length(slope) + 0.9);
  }
`;

// The noise, the shadow, the light and the haze, for any shader of the room.
export const LIGHT_CODE = `
  uniform sampler2D uNoise;
  uniform sampler2D uShadow;
  uniform float uShadowTexel;
  uniform sampler2D uLace;
  uniform float uKey;
  uniform float uSeconds;
  uniform vec4 uEnemy[4];
  ${GLOBE_VIEW_CODE}
  // How much of the lamp is shut out by the black growth and broken stone that hang round the
  // edge of the room, from 0 to 1: whole stretches of wall and floor are dark behind them. The
  // machine, the plates and the ground the fights are on stay clear.
  float overgrown(vec3 place) {
    vec2 seen = seenFromGlobe(place);
    float edge = smoothstep(0.52, 0.60, length(seen));
    float clump = texture2D(uNoise, seen * 0.62 + 0.21).r;
    float leaves = texture2D(uNoise, seen * 3.4 + 0.5).g;
    float twigs = texture2D(uNoise, seen * 11.0).b;
    float cover = clump + (leaves - 0.5) * 0.36 + (twigs - 0.5) * 0.16;
    // Thinner over the trees, so that their leaves still catch the light.
    cover -= 0.2 * smoothstep(11.0, 6.0, length(place.xz - vec2(-15.0, -9.0)));
    float grown = edge * smoothstep(0.465, 0.505, cover);
    // Two great shadows lie over the floor, by the rocks and by the trees, right up to the
    // slate ring.
    float ragged = (leaves - 0.5) * 3.4 + (clump - 0.5) * 5.0;
    float byRocks = length((place.xz - vec2(17.0, -2.5)) * vec2(1.0, 0.72)) + ragged;
    float byTrees = length((place.xz - vec2(-17.5, 0.5)) * vec2(1.0, 0.8)) + ragged;
    float great = smoothstep(7.6, 7.1, min(byRocks, byTrees + 0.8)) * smoothstep(3.4, 2.2, place.y);
    return max(grown, great) * 0.97;
  }
  // How much of the globe's light reaches a place, from 0 to 1.
  float lightReaching(vec3 place, vec3 normal) {
    // The lamp is shaded: little of its light goes up past its own height.
    float high = 1.0 - 0.93 * smoothstep(2.5, 10.5, place.y);
    high += 0.30 * smoothstep(12.5, 14.0, place.y) * smoothstep(13.5, 7.0, length(place.xz));
    if (place.y > GLOBE.y - 0.4) {
      return high;
    }
    float slack = 0.05 + distance(place, GLOBE) * 0.004;
    vec3 lifted = place + normal * slack;
    vec2 seen = seenFromGlobe(lifted) * 0.5 + 0.5;
    float far = distance(lifted, GLOBE) - slack * 1.5;
    float middleway = length(place.xz);
    float laced = smoothstep(5.4, 4.8, place.y) * max(step(4.4, middleway), step(place.y, 0.5));
    float light = 0.0;
    float turn = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) * 6.283;
    mat2 turned = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    for (int index = 0; index < SHADOW_TAPS; index++) {
      float share = (float(index) + 0.5) / float(SHADOW_TAPS);
      float angle = float(index) * 2.4;
      vec2 offset = turned * vec2(cos(angle), sin(angle)) * sqrt(share) * uShadowTexel * 2.1;
      float hit = texture2D(uShadow, seen + offset).r;
      // Nothing nearer to the globe than this is anything but the cage and its struts.
      light += max(step(far, hit), step(hit, 9.3) * step(0.5, laced));
    }
    light /= float(SHADOW_TAPS);
    // Where the light that gets here would meet the floor.
    vec2 floorSpot = place.xz * GLOBE.y / max(GLOBE.y - place.y, 1.0);
    laced *= smoothstep(LACE_REACH, LACE_REACH - 0.6, length(floorSpot));
    light *= mix(1.0, texture2D(uLace, vec2(0.5 + floorSpot.x / LACE_REACH * 0.5, 0.5 - floorSpot.y / LACE_REACH * 0.5)).r, laced);
    light *= 1.0 - overgrown(place);
    // The dark spots under those who walk about.
    for (int index = 0; index < 4; index++) {
      vec2 away = place.xz - uEnemy[index].xy;
      light *= 1.0 - uEnemy[index].w * 0.85 * smoothstep(uEnemy[index].z, uEnemy[index].z * 0.35, length(away)) * smoothstep(1.5, 0.0, place.y);
    }
    return light * high;
  }
  // The light a surface sends back to the eye.
  vec3 lit(vec3 colour, vec3 place, vec3 normal, float gloss, float metal, float shade) {
    vec3 toGlobe = GLOBE - place;
    float far = length(toGlobe);
    toGlobe /= far;
    vec3 toEye = normalize(cameraPosition - place);
    float reach = lightReaching(place, normal);
    float key = uKey * reach / (1.0 + far * far * far * far / 260000.0);
    vec3 warm = vec3(1.0, 0.925, 0.77);
    float facing = max(dot(normal, toGlobe), 0.0);
    // Light thrown back up by the bright marble, and what is left in the air.
    float middle = length(place.xz);
    float bounce = (0.5 - 0.5 * normal.y) * exp(-max(place.y, 0.0) / 8.0) * smoothstep(27.0, 7.0, middle);
    vec3 air = mix(vec3(0.036, 0.045, 0.043), vec3(0.050, 0.056, 0.050), 0.5 + 0.5 * normal.y) * (0.24 + 0.85 * exp(-middle / 10.0));
    vec3 soft = (air + bounce * vec3(0.15, 0.146, 0.112)) * shade;
    vec3 result = colour * (soft + warm * key * facing) * (1.0 - metal * 0.55);
    vec3 between = normalize(toGlobe + toEye);
    float sharp = exp2(2.0 + gloss * 8.0);
    float glint = pow(max(dot(normal, between), 0.0), sharp) * (sharp + 8.0) / 34.0;
    float grazing = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 5.0);
    vec3 mirror = mix(vec3(0.045), colour * 1.6, metal);
    mirror += (1.0 - mirror) * grazing * gloss;
    result += mirror * warm * key * glint * facing;
    // A dim room in every polished thing: brighter where the mirror looks up at the lamp.
    vec3 bounced = reflect(-toEye, normal);
    float lamp = pow(max(dot(bounced, toGlobe), 0.0), 6.0);
    result += mirror * gloss * shade * (vec3(0.040, 0.044, 0.038) * (1.2 + bounced.y) + warm * lamp * 0.35);
    return result;
  }
  // The haze between the eye and a place: gold round the globe, grey-green far off. From the
  // floor you look through all of it, so it's thicker and paler there than from high up.
  vec3 hazed(vec3 colour, vec3 place) {
    vec3 ray = place - cameraPosition;
    float far = length(ray);
    ray /= far;
    vec3 fromGlobe = cameraPosition - GLOBE;
    float along = dot(ray, fromGlobe);
    float past = sqrt(max(dot(fromGlobe, fromGlobe) - along * along, 0.2));
    float glow = (atan((far + along) / past) - atan(along / past)) / past;
    float low = smoothstep(5.5, 3.0, cameraPosition.y);
    float thick = 1.0 - exp(-max(far - mix(7.0, 3.5, low), 0.0) * mix(0.022, 0.030, low));
    vec3 result = mix(colour, mix(vec3(0.015, 0.0145, 0.0105), vec3(0.043, 0.048, 0.041), low), thick);
    float near = smoothstep(0.0, 1.1, glow);
    result += mix(mix(vec3(0.046, 0.041, 0.026), vec3(0.047, 0.050, 0.041), low), mix(vec3(0.40, 0.255, 0.095), vec3(0.32, 0.27, 0.16), low), near) * glow;
    return result;
  }
`;

const SURFACE_VERTEX = `
  attribute vec3 aColour;
  attribute float aKind;
  varying vec3 vPlace;
  varying vec3 vFront;
  varying vec3 vColour;
  varying float vKind;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vFront = mat3(modelMatrix) * normal;
    vColour = aColour;
    vKind = aKind;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

// The look of every solid thing: its own colour, worn, stained and scratched by the noise.
const SURFACE_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vFront;
  varying vec3 vColour;
  varying float vKind;
  ${LIGHT_CODE}
  // The noise laid on from three sides.
  vec3 worn(vec3 place, vec3 front) {
    vec3 share = pow(abs(front), vec3(4.0));
    share /= share.x + share.y + share.z;
    return texture2D(uNoise, place.zy).rgb * share.x + texture2D(uNoise, place.xz).rgb * share.y + texture2D(uNoise, place.xy).rgb * share.z;
  }
  void main() {
    vec3 front = normalize(vFront + vec3(0.0, 0.00001, 0.0));
    if (!gl_FrontFacing) {
      front = -front;
    }
    vec3 broad = worn(vPlace * 0.115, front);
    vec3 close = worn(vPlace * 0.62 + 0.3, front);
    vec3 colour = vColour;
    float gloss = 0.3;
    float metal = 0.0;
    float shade = 1.0;
    float height = 0.0;
    float strength = 1.0;
    if (vKind < 0.5) {
      // Dressed stone: clouded, with thin dark veins, and streaks and dirt from the damp.
      float vein = 1.0 - smoothstep(0.0, 0.045, abs(broad.g - 0.5 + (close.r - 0.5) * 0.16));
      float dirt = smoothstep(0.52, 0.86, broad.r * 0.7 + close.g * 0.42);
      colour *= 0.76 + 0.42 * close.r;
      colour *= 1.0 - vein * 0.24;
      colour = mix(colour, colour * vec3(0.40, 0.39, 0.33), dirt * 0.85);
      colour *= mix(0.55, 1.0, smoothstep(-0.1, 0.5, vPlace.y + close.g * 0.3 - 0.05));
      gloss = 0.42 - dirt * 0.25;
      height = close.g * 0.018 + close.b * 0.006 - vein * 0.004;
    } else if (vKind < 1.5) {
      // Old black bronze: dull patches, fine scratches, a worn paler bloom.
      float bloom = smoothstep(0.45, 0.8, close.r);
      float scratch = smoothstep(0.60, 0.74, texture2D(uNoise, vec2(vPlace.y * 0.35 + vPlace.x * 0.2, (vPlace.x + vPlace.z) * 2.6)).b);
      colour = mix(colour, vec3(0.30, 0.29, 0.22), bloom * 0.30 + scratch * 0.18);
      colour *= 0.7 + 0.6 * broad.r;
      metal = 0.75;
      gloss = 0.62 - bloom * 0.3;
      height = close.b * 0.004 + close.g * 0.008;
    } else if (vKind < 2.5) {
      // Rough rock: deep folds, cracks, moss and dust on what faces up.
      vec3 grain = worn(vPlace * vec3(1.5, 0.5, 1.5), front);
      vec3 split = worn(vPlace * vec3(0.34, 0.07, 0.34) + 0.7, front);
      float crack = 1.0 - smoothstep(0.0, 0.10, abs(split.g - 0.5 + (close.g - 0.5) * 0.3));
      colour *= 0.30 + 1.1 * close.r * (0.35 + 0.8 * grain.g);
      colour *= 1.0 - crack * 0.5 - smoothstep(0.5, 0.8, broad.g) * 0.4;
      colour = mix(colour, vec3(0.16, 0.17, 0.09), smoothstep(0.45, 0.75, broad.g) * smoothstep(0.2, 0.8, front.y) * 0.6);
      gloss = 0.16;
      height = broad.r * 0.2 + split.g * 0.35 + close.r * 0.16 + grain.g * 0.05 - crack * 0.05;
      strength = 0.4;
    } else if (vKind < 3.5) {
      // Bark: long ridges up the trunk.
      vec3 ridge = worn(vPlace * vec3(0.9, 0.16, 0.9), front);
      vec3 grain = worn(vPlace * vec3(2.4, 0.5, 2.4), front);
      colour *= 0.35 + 1.1 * ridge.r * grain.g;
      gloss = 0.2;
      height = ridge.r * 0.13 + grain.g * 0.04;
    } else if (vKind < 4.5) {
      // Bronze cloth: it shines where the folds catch the lamp.
      colour *= 0.72 + 0.5 * close.r;
      metal = 0.35;
      gloss = 0.45;
      height = close.b * 0.004;
    } else {
      colour *= 0.4 + 0.9 * close.r * close.b * 1.5;
      gloss = 0.1;
      height = close.g * 0.1;
    }
    // The bumps, from how the height changes across the picture.
    vec3 acrossX = dFdx(vPlace);
    vec3 acrossY = dFdy(vPlace);
    vec3 sideX = cross(acrossY, front);
    vec3 sideY = cross(front, acrossX);
    float area = dot(acrossX, sideX);
    vec3 slope = sign(area) * (dFdx(height) * sideX + dFdy(height) * sideY);
    float calm = 1.0 / (1.0 + length(vPlace - cameraPosition) * 0.035);
    front = normalize(max(abs(area), 0.000000000001) * front - slope * strength * calm);
    vec3 result = lit(colour, vPlace, front, gloss, metal, shade);
    gl_FragColor = vec4(hazed(result, vPlace), 1.0);
  }
`;

// Draws a thing into the globe's picture: only how far away it is.
const SHADOW_VERTEX = `
  varying vec3 vPlace;
  ${GLOBE_VIEW_CODE}
  void main() {
    vec4 place = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      place = instanceMatrix * place;
    #endif
    vPlace = (modelMatrix * place).xyz;
    gl_Position = vec4(seenFromGlobe(vPlace), distance(vPlace, GLOBE) / 40.0 - 1.0, 1.0);
  }
`;
const SHADOW_FRAGMENT = `
  varying vec3 vPlace;
  ${GLOBE_VIEW_CODE}
  void main() {
    if (vPlace.y > GLOBE.y - 0.5) {
      discard;
    }
    gl_FragColor = vec4(distance(vPlace, GLOBE), 0.0, 0.0, 1.0);
  }
`;

// Makes the light. Returns { uniforms, material (for shapes from the shaper), makeMaterial,
// castShadows(renderer, meshes), dispose }.
export function createLight(THREE, { noise, lace, quality }) {
  const size = SHADOW_SIZES[quality];
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
  const uniforms = {
    uNoise: { value: noise },
    uShadow: { value: target.texture },
    uShadowTexel: { value: 1 / size },
    uLace: { value: lace },
    uKey: { value: 2.35 },
    uSeconds: { value: 0 },
    // Four dark spots on the floor, one after another: x, z, radius, how dark.
    uEnemy: { value: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] },
  };
  const materials = [];

  // A material whose shaders use LIGHT_CODE. `settings` are Three.js's own, and may hold
  // more uniforms.
  function makeMaterial(settings) {
    const material = new THREE.ShaderMaterial({
      ...settings,
      uniforms: { ...uniforms, ...settings.uniforms },
      defines: { SHADOW_TAPS: { high: 10, medium: 7, low: 4 }[quality] },
    });
    materials.push(material);
    return material;
  }

  const shadowMaterial = new THREE.ShaderMaterial({ vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, side: THREE.DoubleSide });
  return {
    uniforms,
    makeMaterial,
    material: makeMaterial({ vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT, side: THREE.DoubleSide }),
    // Draws the shadows of these meshes, once. They must stay where they are after that.
    castShadows(renderer, meshes) {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera();
      const before = meshes.map((mesh) => {
        const kept = { parent: mesh.parent, material: mesh.material, isCulled: mesh.frustumCulled };
        mesh.material = shadowMaterial;
        mesh.frustumCulled = false;
        scene.add(mesh);
        return kept;
      });
      scene.background = new THREE.Color(1000, 1000, 1000);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      meshes.forEach((mesh, index) => {
        mesh.material = before[index].material;
        mesh.frustumCulled = before[index].isCulled;
        before[index].parent.add(mesh);
      });
    },
    dispose() {
      target.dispose();
      shadowMaterial.dispose();
      for (const material of materials) {
        material.dispose();
      }
    },
  };
}
