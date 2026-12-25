// Explore: how the Galaxy Pools are painted. Only the shader texts; the meshes
// are made in galaxy-pools.js.
//
// All light comes from the pool, the lamps and the sky. The star is the same
// eight times over, so a pixel is first folded into one half of one channel: then
// three lamps on an arm stand for all forty-eight, and two beside the stairs for
// all sixteen.
import { ARM_LAMPS, BEAM, BLADE, CHANNEL_HALF, DAIS_HEIGHT, LAMP_HEIGHT, POOL_MIDDLE, POOL_STEPS, STAIR_LAMPS, WATER_HEIGHT } from "./galaxy-pools-plan.js";

// A number as GLSL wants it, always with a point.
function real(value) {
  return value.toFixed(5);
}

// How far the galaxy's picture reaches from its middle, as tan(half the angle),
// and how the galaxy lies in the sky at the start: straight ahead of the stairs,
// its long side rising to the right.
export const GALAXY = { reachAcross: 0.62, reachUp: 0.31, height: (26 * Math.PI) / 180, roll: (16 * Math.PI) / 180 };

// Numbers that look random but are the same on every graphics card.
export const CHANCE = `
  uint mixUp(uvec3 key) {
    key = key * 1664525u + 1013904223u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    key ^= key >> 16u;
    key.x += key.y * key.z;
    key.y += key.z * key.x;
    key.z += key.x * key.y;
    return key.x ^ key.z;
  }
  float chance(vec3 cell) {
    return float(mixUp(uvec3(ivec3(cell) + 100000)) & 65535u) / 65535.0;
  }
`;

// The sky: the painted galaxy, the coloured veils round it, and nothing else.
// The stars are points of their own (galaxy-pools-sky.js). Everything turns as one
// round the upright line through the pool, by uTurn.
export const SKY = `
  uniform sampler2D uGalaxy;
  uniform sampler2D uVeils;
  uniform vec2 uTurn;
  // From the world into the turning sky.
  vec3 intoSky(vec3 way) {
    return vec3(way.x * uTurn.x - way.z * uTurn.y, way.y, way.x * uTurn.y + way.z * uTurn.x);
  }
  const vec3 GALAXY_MIDDLE = vec3(0.0, ${real(Math.sin(GALAXY.height))}, ${real(-Math.cos(GALAXY.height))});
  const vec3 GALAXY_ACROSS = vec3(${real(Math.cos(GALAXY.roll))}, ${real(Math.sin(GALAXY.roll) * Math.cos(GALAXY.height))}, ${real(Math.sin(GALAXY.roll) * Math.sin(GALAXY.height))});
  const vec3 GALAXY_UP = vec3(${real(-Math.sin(GALAXY.roll))}, ${real(Math.cos(GALAXY.roll) * Math.cos(GALAXY.height))}, ${real(Math.cos(GALAXY.roll) * Math.sin(GALAXY.height))});
  vec3 skyLight(vec3 worldWay) {
    vec3 way = intoSky(worldWay);
    vec2 round = vec2(atan(way.x, -way.z) / 6.2831853 + 0.5, asin(clamp(way.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec3 light = texture2D(uVeils, round).rgb;
    float ahead = dot(way, GALAXY_MIDDLE);
    if (ahead > -0.2) {
      vec2 place = vec2(dot(way, GALAXY_ACROSS), dot(way, GALAXY_UP)) / (1.0 + ahead) / vec2(${real(GALAXY.reachAcross)}, ${real(GALAXY.reachUp)});
      if (abs(place.x) < 1.0 && abs(place.y) < 1.0) {
        light += texture2D(uGalaxy, place * 0.5 + 0.5).rgb;
      }
    }
    return light;
  }
`;

// The red-violet glow that hangs in the dark round the pool: the light a ray
// gathers on its way past a soft ball of haze.
const GLOW = `
  vec3 poolGlow(vec3 eye, vec3 way, float far) {
    vec3 toEye = eye - vec3(0.0, 9.0, 0.0);
    float along = dot(toEye, way);
    float wide = sqrt(max(dot(toEye, toEye) - along * along, 0.0) + 14.0);
    float gathered = (atan((far + along) / wide) - atan(along / wide)) / wide;
    // From beside the pool one looks out of the haze, into a sky that stays black.
    float outside = 0.16 + 0.84 * smoothstep(9.0, 30.0, length(toEye));
    return vec3(0.42, 0.08, 0.19) * gathered * exp(-wide / 15.0) * 0.72 * outside;
  }
`;

const STONE_VERTEX = `
  attribute vec2 look;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vLook;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vFacing = mat3(modelMatrix) * normal;
    vLook = look;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const STONE_FRAGMENT = `
  uniform sampler2D uStone;
  uniform vec2 uTurn;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vLook;
  ${GLOW}

  // Light from a small lamp on stone that faces this way, with a soft edge.
  float lampLight(vec3 place, vec3 facing, vec3 lamp, float soft) {
    vec3 toLamp = lamp - place;
    float distance2 = dot(toLamp, toLamp);
    float slant = max(dot(facing, toLamp) / sqrt(distance2 + 0.001) + 0.12, 0.0);
    return slant / (soft + distance2 + distance2 * distance2 * 0.05);
  }

  void main() {
    vec3 facing = normalize(vFacing);
    vec3 size = abs(facing);
    // The stone's skin is laid on from the side a face looks to.
    vec2 skin = vPlace.xz;
    vec3 across = vec3(1.0, 0.0, 0.0);
    vec3 along = vec3(0.0, 0.0, 1.0);
    if (size.y < 0.6) {
      along = vec3(0.0, 1.0, 0.0);
      skin = vPlace.xy;
      if (size.x > size.z) {
        across = vec3(0.0, 0.0, 1.0);
        skin = vPlace.zy;
      }
    }
    float rough = vLook.y;
    float isBlack = step(2.5, rough);
    vec4 broad = texture2D(uStone, skin / 7.3);
    vec4 fine = texture2D(uStone, skin.yx / 2.3 + 0.37);
    vec2 slope = (broad.xy - 0.5) * 1.5 + (fine.yx - 0.5) * 1.1;
    slope *= 0.5 + min(rough, 2.0) * 0.55;
    facing = normalize(facing - across * slope.x - along * slope.y);
    float joints = mix(1.0, broad.z, 0.62 - 0.25 * step(0.5, rough)) * mix(1.0, fine.z, 0.4);
    // The broken ends are full of small holes.
    float pits = step(1.5, rough) * (1.0 - isBlack) * smoothstep(0.62, 0.72, fine.w);
    float open = vLook.x * joints * (1.0 - 0.75 * pits);

    // Into one half of one channel (see the top of this file).
    vec2 fold = abs(vPlace.xz);
    vec2 foldFacing = facing.xz * (step(vec2(0.0), vPlace.xz) * 2.0 - 1.0);
    if (fold.y > fold.x) {
      fold = fold.yx;
      foldFacing = foldFacing.yx;
    }
    float isStraight = 1.0;
    if (fold.y > fold.x * 0.41421) {
      isStraight = 0.0;
      fold = vec2(fold.x + fold.y, fold.x - fold.y) * 0.70710678;
      foldFacing = vec2(foldFacing.x + foldFacing.y, foldFacing.x - foldFacing.y) * 0.70710678;
    }
    vec3 place = vec3(fold.x, vPlace.y, fold.y);
    vec3 folded = vec3(foldFacing.x, facing.y, foldFacing.y);

    // The pool lights what looks at it, and a glow round it the rest.
    vec3 toPool = vec3(0.0, 9.6, 0.0) - vPlace;
    float away = length(toPool);
    float slant = max(dot(facing, toPool / away) * 0.8 + 0.2, 0.0);
    float reach = 1.0 / (1.0 + pow(away / 11.5, 3.2));
    float isHigh = smoothstep(-0.5, 3.6, vPlace.y);
    vec3 light = vec3(0.93, 0.5, 1.16) * slant * reach * 1.45 * mix(0.2, 1.0, isHigh);
    float glowReach = exp(-max(away - 9.0, 0.0) / 11.0);
    light += vec3(0.37, 0.14, 0.92) * glowReach * (0.38 + 0.42 * max(facing.y, 0.0)) * mix(0.35, 1.0, isHigh);
    // Close to the water its blue shines on the rim.
    light += vec3(0.2, 0.3, 0.9) * exp(-abs(max(abs(vPlace.x), abs(vPlace.z)) - 5.2) * 1.4) * smoothstep(8.0, 7.0, vPlace.y) * step(6.0, vPlace.y) * 0.35;

    // The lamps.
    float lamps = 0.0;
    lamps += lampLight(place, folded, vec3(${real(ARM_LAMPS[0])}, ${real(LAMP_HEIGHT)}, ${real(CHANNEL_HALF - 0.32)}), 0.16);
    lamps += lampLight(place, folded, vec3(${real(ARM_LAMPS[1])}, ${real(LAMP_HEIGHT)}, ${real(CHANNEL_HALF - 0.32)}), 0.16);
    lamps += lampLight(place, folded, vec3(${real(ARM_LAMPS[2])}, ${real(LAMP_HEIGHT)}, ${real(CHANNEL_HALF - 0.32)}), 0.16);
    vec3 lampSum = mix(vec3(0.30, 0.15, 0.88), vec3(0.8, 0.62, 1.0), clamp(lamps * 0.35, 0.0, 1.0)) * lamps * 2.3;
    float stairLamps = lampLight(place, folded, vec3(${real(STAIR_LAMPS[0][0])}, ${real(STAIR_LAMPS[0][1] + 0.2)}, ${real(CHANNEL_HALF + 0.35)}), 0.3);
    stairLamps += lampLight(place, folded, vec3(${real(STAIR_LAMPS[1][0])}, ${real(STAIR_LAMPS[1][1] + 0.2)}, ${real(CHANNEL_HALF + 0.35)}), 0.3);
    lampSum += vec3(1.0, 0.5, 0.82) * stairLamps * isStraight * 0.62;
    light += lampSum;

    // A breath of blue from the galaxy, wherever it stands now, and of violet
    // from everywhere, so that nothing is quite lost in the dark.
    vec3 galaxyWay = normalize(vec3(-uTurn.y * 0.9, 0.44, -uTurn.x * 0.9));
    light += vec3(0.014, 0.018, 0.046) * max(dot(facing, galaxyWay) + 0.25, 0.0);
    light += vec3(0.0085, 0.0038, 0.021) * (0.7 + 0.3 * facing.y);
    // From far below a little of the red haze.
    light += vec3(0.02, 0.005, 0.012) * max(0.2 - facing.y, 0.0) * isBlack;

    vec3 colour = mix(vec3(0.80, 0.75, 0.80) * (0.72 + 0.5 * broad.w * fine.w + 0.12 * fine.w), vec3(0.20, 0.18, 0.20), isBlack);
    colour *= light * open;
    // The black rock goes under in the dark.
    colour *= mix(1.0, 0.35 + 0.65 * smoothstep(-40.0, -4.0, vPlace.y), isBlack);

    vec3 way = vPlace - cameraPosition;
    float far = length(way);
    colour += poolGlow(cameraPosition, way / far, far);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

// The pool: an opaque milky blue that glows a little. The blades and the turning
// sky lie on it, bent by the ripples.
const WATER_VERTEX = `
  varying vec3 vPlace;
  void main() {
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;

export const WATER_REACH = 5.72;

const WATER_FRAGMENT = `
  uniform sampler2D uRipples;
  uniform float uRippleCell;
  uniform float uSeconds;
  varying vec3 vPlace;
  ${SKY}
  ${GLOW}

  // The slope of long, silky waves that hardly rise.
  vec2 silk(vec2 place) {
    vec2 slope = vec2(0.0);
    slope += vec2(0.8, 0.6) * cos(dot(place, vec2(0.8, 0.6)) * 2.1 + uSeconds * 0.7 + sin(place.y * 1.3 + uSeconds * 0.21) * 1.4);
    slope += vec2(-0.5, 0.86) * cos(dot(place, vec2(-0.5, 0.86)) * 3.4 - uSeconds * 0.9 + sin(place.x * 1.9 - uSeconds * 0.17) * 1.7);
    slope += vec2(0.95, -0.3) * cos(dot(place, vec2(0.95, -0.3)) * 5.7 + uSeconds * 1.2 + sin(place.y * 2.7 + uSeconds * 0.4) * 1.2) * 0.7;
    return slope;
  }

  // The bright flat face of a blade, where a ray from the water meets it.
  vec4 bladeLight(vec3 from, vec3 way) {
    vec4 found = vec4(0.0);
    for (int index = 0; index < 4; index++) {
      vec2 out2 = vec2(float(index % 2) * 2.0 - 1.0, float(index / 2) * 2.0 - 1.0) * 0.70710678;
      float speed = dot(way.xz, out2);
      if (speed > 0.001) {
        float far = (${real(BLADE.away)} - dot(from.xz, out2)) / speed;
        float up = (from.y + way.y * far - ${real(DAIS_HEIGHT)}) / ${real(BLADE.height)};
        float aside = abs(dot(from.xz + way.xz * far, vec2(-out2.y, out2.x)));
        float half2 = mix(${real(BLADE.footHalf)}, ${real(BLADE.tipHalf)}, max(0.0, (up - 0.3) / 0.7));
        float cover = smoothstep(half2 + 0.07, half2 - 0.07, aside) * smoothstep(-0.12, -0.1, up) * smoothstep(1.02, 0.99, up);
        found = mix(found, vec4(vec3(0.80, 0.46, 0.92) * mix(0.95, 0.25, clamp(up, 0.0, 1.0)), 1.0), cover * 0.8);
      }
    }
    return found;
  }

  // How far a place is from the pool's stepped edge, from inside.
  float fromEdge(vec2 place) {
    vec2 out2 = abs(place);
    if (out2.y > out2.x) {
      out2 = out2.yx;
    }
    vec2 first = vec2(${real(POOL_STEPS[0][0])}, ${real(POOL_STEPS[0][1])}) - out2;
    vec2 second = vec2(${real(POOL_STEPS[1][0])}, ${real(POOL_STEPS[1][1])}) - out2;
    return max(min(first.x, first.y), min(second.x, second.y));
  }

  void main() {
    vec2 ripplePlace = vPlace.xz / ${real(WATER_REACH * 2)} + 0.5;
    float height = texture2D(uRipples, ripplePlace).r;
    float right = texture2D(uRipples, ripplePlace + vec2(uRippleCell, 0.0)).r;
    float back = texture2D(uRipples, ripplePlace + vec2(0.0, uRippleCell)).r;
    float left = texture2D(uRipples, ripplePlace - vec2(uRippleCell, 0.0)).r;
    float front = texture2D(uRipples, ripplePlace - vec2(0.0, uRippleCell)).r;
    vec2 wave = vec2(right - left, back - front) / (uRippleCell * ${real(WATER_REACH * 4)});
    vec2 calm = silk(vPlace.xz);
    vec3 facing = normalize(vec3(-wave.x * 1.7 - calm.x * 0.012, 1.0, -wave.y * 1.7 - calm.y * 0.012));

    vec3 way = vPlace - cameraPosition;
    float far = length(way);
    way /= far;
    vec3 bounced = reflect(way, facing);
    bounced.y = abs(bounced.y);
    float grazing = 1.0 - max(dot(-way, facing), 0.0);
    float mirror = 0.10 + 0.84 * pow(max(grazing, 0.0), 3.2);

    float edge = max(fromEdge(vPlace.xz), 0.0);
    float shallow = exp(-edge * 1.5);
    float streaks = 0.5 + 0.5 * sin(vPlace.x * 1.7 + calm.x * 0.7 + sin(vPlace.z * 0.9 + uSeconds * 0.13) * 2.0);
    vec3 milk = mix(vec3(0.085, 0.215, 0.66), vec3(0.17, 0.33, 0.80), streaks * 0.6);
    milk = mix(milk, vec3(0.42, 0.40, 0.92), shallow * 0.75);
    milk *= 1.0 + (calm.x + calm.y) * 0.05 + clamp((wave.x + wave.y) * 3.0, -0.35, 0.6);
    // Light wells up in the middle: the way home.
    float middle = length(vPlace.xz);
    float well = exp(-middle * middle / ${real(POOL_MIDDLE * POOL_MIDDLE * 1.3)});
    float rings = 0.75 + 0.25 * sin(middle * 6.0 - uSeconds * 1.5);
    milk += vec3(0.32, 0.46, 0.62) * well * rings;

    vec3 mirrored = skyLight(bounced) * 1.25 + poolGlow(vPlace, bounced, 400.0);
    vec4 blade = bladeLight(vPlace, bounced);
    mirrored = mix(mirrored, blade.rgb, blade.a);
    vec3 colour = mix(milk, mirrored, mirror);
    // The crests of the ripples catch the light.
    colour += vec3(0.5, 0.6, 1.0) * clamp(height * 9.0, 0.0, 0.45);
    colour += poolGlow(cameraPosition, way, far);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    // Always as far away as there is anything.
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = vec4(place.xy, place.w * 0.9999999, place.w);
  }
`;
const SKY_FRAGMENT = `
  varying vec3 vWay;
  ${SKY}
  ${GLOW}
  void main() {
    vec3 way = normalize(vWay);
    gl_FragColor = vec4(skyLight(way) + poolGlow(cameraPosition, way, 5000.0), 1.0);
  }
`;

const STAR_VERTEX = `
  attribute vec4 star;
  attribute vec3 tint;
  uniform vec2 uTurn;
  uniform float uPixels;
  uniform float uSeconds;
  varying vec3 vTint;
  void main() {
    // Back from the turning sky into the world.
    vec3 way = vec3(position.x * uTurn.x + position.z * uTurn.y, position.y, -position.x * uTurn.y + position.z * uTurn.x);
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * way, 1.0);
    gl_Position = vec4(place.xy, place.w * 0.999999, place.w);
    float size = star.x * uPixels;
    gl_PointSize = max(size, 1.6);
    float twinkle = 1.0 + 0.22 * sin(uSeconds * star.z + star.w);
    // A star smaller than a pixel is dimmer, not smaller.
    vTint = tint * star.y * twinkle * min(1.0, size * size / 2.56);
  }
`;
const STAR_FRAGMENT = `
  varying vec3 vTint;
  void main() {
    vec2 aside = gl_PointCoord * 2.0 - 1.0;
    float near = max(1.0 - dot(aside, aside), 0.0);
    gl_FragColor = vec4(vTint * near * near, 1.0);
  }
`;

// Lamps (kind 0), and the star where the beam begins (kind 1), as upright cards.
const FLARE_VERTEX = `
  attribute vec4 flare;
  varying vec2 vCorner;
  varying float vKind;
  varying float vShare;
  void main() {
    vec3 middle = flare.xyz;
    vKind = flare.w;
    float far = distance(cameraPosition, middle);
    float size = max(0.62, far * 0.0105);
    if (vKind > 0.5) {
      size = max(5.0, far * 0.03);
    }
    vShare = clamp(60.0 / max(far, 1.0), 0.25, 1.0);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 toEye = normalize(cameraPosition - middle);
    vec2 corner = position.xy;
    vCorner = corner;
    vec4 place = viewMatrix * vec4(middle + toEye * 0.25 + (right * corner.x + up * corner.y * 1.9) * size, 1.0);
    gl_Position = projectionMatrix * place;
  }
`;
const FLARE_FRAGMENT = `
  varying vec2 vCorner;
  varying float vKind;
  varying float vShare;
  void main() {
    vec2 place = vec2(vCorner.x, vCorner.y * 1.9);
    float far = length(place);
    float edge = max(0.0, 1.0 - length(vCorner));
    vec3 light = vec3(0.0);
    if (vKind < 0.5) {
      light += vec3(9.0, 7.6, 7.4) * exp(-far * far * 190.0);
      light += vec3(1.0, 0.26, 0.24) * exp(-far * 5.2) * 1.0;
      light += vec3(1.0, 0.36, 0.42) * exp(-abs(place.x) * 34.0) * exp(-abs(place.y) * 2.3) * 0.85;
    } else {
      light += vec3(3.0, 3.2, 3.4) * exp(-far * 9.0);
      float rays = 0.0;
      rays += exp(-abs(place.x) * 60.0);
      rays += exp(-abs(place.x * 0.55 + place.y * 0.835) * 90.0) * 0.8;
      rays += exp(-abs(place.x * 0.80 - place.y * 0.60) * 90.0) * 0.7;
      rays += exp(-abs(place.x * 0.17 - place.y * 0.985) * 110.0) * 0.5;
      light += vec3(0.95, 1.0, 1.05) * rays * exp(-far * 2.0) * 1.6;
    }
    gl_FragColor = vec4(light * edge * vShare, 1.0);
  }
`;

// The beam: a thin card that always turns its face to the eye.
const BEAM_VERTEX = `
  varying vec2 vCorner;
  varying float vHeight;
  void main() {
    vCorner = position.xy;
    vHeight = position.y * 0.5 + 0.5;
    vec3 middle = vec3(0.0, mix(${real(BEAM.bottom)}, ${real(BEAM.top)}, vHeight), 0.0);
    vec2 toEye = cameraPosition.xz + vec2(0.001, 0.0);
    float far = length(vec3(toEye.x, cameraPosition.y - clamp(cameraPosition.y, ${real(BEAM.bottom)}, ${real(BEAM.top)}), toEye.y));
    vec2 across = normalize(vec2(-toEye.y, toEye.x));
    middle.xz += across * position.x * max(1.6, far * 0.008);
    gl_Position = projectionMatrix * viewMatrix * vec4(middle, 1.0);
  }
`;
const BEAM_FRAGMENT = `
  varying vec2 vCorner;
  varying float vHeight;
  void main() {
    float aside = abs(vCorner.x);
    float light = exp(-aside * aside * 260.0) * 2.6 + exp(-aside * 7.0) * 0.16 * (1.0 - aside);
    light *= smoothstep(0.0, 0.02, vHeight) * pow(max(1.0 - vHeight, 0.0), 1.6);
    gl_FragColor = vec4(vec3(0.92, 0.97, 1.0) * light, 1.0);
  }
`;

// Makes the materials. `shared` are the uniforms that several of them read; each
// keeps the same objects, so a value set once holds for all.
export function createShades(THREE, shared) {
  const made = [];
  function make(vertexShader, fragmentShader, uniforms, options = {}) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...options });
    made.push(material);
    return material;
  }
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  return {
    stone: make(STONE_VERTEX, STONE_FRAGMENT, { uStone: shared.uStone, uTurn: shared.uTurn }),
    water: make(WATER_VERTEX, WATER_FRAGMENT, shared),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, shared, { side: THREE.BackSide, depthWrite: false }),
    stars: make(STAR_VERTEX, STAR_FRAGMENT, shared, light),
    flares: make(FLARE_VERTEX, FLARE_FRAGMENT, {}, light),
    beam: make(BEAM_VERTEX, BEAM_FRAGMENT, {}, { ...light, side: THREE.DoubleSide }),
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}
