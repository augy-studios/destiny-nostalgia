// Explore: the stone of the halls round the Warpriest's: the pictures of his
// own hall (js/play/warpriest-scene-surfaces.js) under other lamps. Each hall
// has one great light with hard shadows, a few small lamps without, and mist of
// its own colour that glows round the great light.
//
// Nothing in these halls moves, so what the great light sees is drawn once, into
// a picture of distances, and every spot looks its own place up there. How the
// stone has aged is in warpriest-wear.js.
import { WEAR, makeWearPictures } from "./warpriest-wear.js";

const MOST_LAMPS = 8;
// How far the distances reach that fit into a picture. The same as in
// js/play/warpriest-scene-light.js, whose material draws them.
const FAR = 120;
// How strongly each picture's relief shows, how wet it is and how tight its shine.
const SKINS = {
  rock: [0.9, 0.55, 36], slate: [0.8, 0.6, 50], flagstone: [0.95, 0.12, 14], plaster: [1.2, 0.34, 22], trim: [1.3, 0.36, 22], bone: [1.2, 0.08, 10],
};
const SHADOW_SIZES = { high: 1536, medium: 1536, low: 896 };

const VERTEX = `
  varying vec3 vPlace;
  varying vec3 vSide;
  varying vec2 vMap;
  varying vec3 vOwn;
  varying float vKind;
  attribute vec3 color;
  attribute float kind;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vKind = kind;
    vSide = mat3(modelMatrix) * normal;
    vMap = uv;
    vOwn = color;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

// The mist of a hall, also for the things in it that shine by themselves.
export const MIST = `
  uniform vec3 uMist;
  uniform vec3 uMistHigh;
  uniform float uMistDensity;
  uniform float uMistShare;
  uniform vec3 uGlowAt;
  uniform float uFarShare;
  uniform vec3 uGlowLight;
  uniform float uGlowWide;
  uniform vec3 uSoftAt;
  uniform vec3 uSoftLight;
  uniform float uSoftWide;
  uniform vec3 uMistBack;
  uniform vec3 uMistBackWay;
  uniform float uBackDim;
  uniform float uBackThick;
  uniform vec3 uMistFar;
  // How much of what is behind a stretch of mist gets through it.
  float mistClear(vec3 place) {
    vec3 course = place - cameraPosition;
    float far = length(course);
    // One way it may be thicker than the other.
    float thick = 1.0 + uBackThick * (1.0 - uFarShare) * smoothstep(0.1, 0.9, dot(course / max(far, 0.001), uMistBackWay));
    return exp(-far * uMistDensity * uMistShare * thick * (1.0 - 0.45 * uFarShare));
  }
  // How much a glow at a point, wide metres in size, lights up the way to a place.
  float glowOn(vec3 at, float wide, vec3 course, float far) {
    vec3 toGlow = at - cameraPosition;
    float nearest = dot(toGlow, course);
    float aside = sqrt(max(dot(toGlow, toGlow) - nearest * nearest, 0.0) + wide * wide);
    return (atan((far - nearest) / aside) + atan(nearest / aside)) / aside;
  }
  // The mist's own light on the way to a place: its colour, and the glows in it,
  // summed up along the way. One way it may shine more than the other, because
  // smoke is brighter against the light; and whoever stands in the dark of a cave sees
  // the next hall in brighter mist than they do in it.
  vec3 mistLight(vec3 place, float clear) {
    vec3 course = place - cameraPosition;
    float far = length(course);
    course /= max(far, 0.001);
    vec3 glow = uGlowLight * glowOn(uGlowAt, uGlowWide, course, far) + uSoftLight * glowOn(uSoftAt, uSoftWide, course, far);
    vec3 colour = mix(uMist, uMistHigh, smoothstep(2.0, 24.0, place.y));
    float back = dot(course, uMistBackWay);
    colour += uMistBack * smoothstep(0.1, 0.95, back) * smoothstep(20.0, 5.0, place.y);
    // The lamps at your back hardly light the mist before you.
    glow *= 1.0 - uBackDim * smoothstep(-0.4, 0.35, back);
    float away = uFarShare * smoothstep(11.0, 32.0, far);
    colour = mix(colour, uMistFar, away);
    return colour * (1.0 - clear) + glow * uMistShare * (1.0 - 0.8 * away);
  }
  // What shines in another hall takes on the colour of the mist before it.
  vec3 throughMist(vec3 light, vec3 place) {
    float away = uFarShare * smoothstep(11.0, 32.0, length(place - cameraPosition));
    vec3 tone = uMistFar / max(0.001, dot(uMistFar, vec3(0.333)));
    return mix(light, tone * dot(light, vec3(0.333)), away * 0.85);
  }
`;

const FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vSide;
  varying vec2 vMap;
  varying vec3 vOwn;
  varying float vKind;
  uniform sampler2D uColours;
  uniform sampler2D uRelief;
  uniform float uReliefDepth;
  uniform float uWet;
  uniform float uGloss;
  uniform vec3 uFromAbove;
  uniform vec3 uFromBelow;
  uniform vec3 uLampAt[${MOST_LAMPS}];
  uniform vec3 uLampLight[${MOST_LAMPS}];
  uniform float uLampReach[${MOST_LAMPS}];
  uniform vec3 uGreatAt;
  uniform vec3 uGreatLight;
  uniform mat4 uGreatView;
  uniform sampler2D uGreatSight;
  uniform float uGreatSoft;
  uniform float uGreatFade;
  uniform vec4 uWalls;
  uniform float uFromOutside;
  uniform vec2 uBackLight;
  uniform float uGrey;
  uniform vec3 uDarkAbove;
  uniform vec3 uWindow;
  uniform float uMurk;
  ${MIST}
  ${WEAR}
  float farOf(vec4 packed) {
    return dot(packed, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)) * ${FAR.toFixed(1)};
  }
  // How much of the great light gets to a place: 0 to 1.
  float sightAt(vec2 at, float own) {
    vec2 cell = at * vec2(textureSize(uGreatSight, 0)) - 0.5;
    vec2 part = fract(cell);
    ivec2 low = max(ivec2(floor(cell)), ivec2(0));
    float first = step(own, farOf(texelFetch(uGreatSight, low, 0)));
    float second = step(own, farOf(texelFetch(uGreatSight, low + ivec2(1, 0), 0)));
    float third = step(own, farOf(texelFetch(uGreatSight, low + ivec2(0, 1), 0)));
    float fourth = step(own, farOf(texelFetch(uGreatSight, low + ivec2(1, 1), 0)));
    return mix(mix(first, second, part.x), mix(third, fourth, part.x), part.y);
  }
  float greatSight(vec3 side) {
    #ifdef HAS_SHADOWS
    vec4 seen = uGreatView * vec4(vPlace + side * 0.12, 1.0);
    if (seen.w <= 0.0) {
      return 0.0;
    }
    vec2 spot = seen.xy / seen.w;
    float inside = 1.0 - smoothstep(uGreatSoft, 1.0, max(abs(spot.x), abs(spot.y)));
    if (inside <= 0.0) {
      return 0.0;
    }
    float own = length(uGreatAt - vPlace) - 0.2;
    vec2 at = spot * 0.5 + 0.5;
    #ifdef HAS_SOFT_SHADOWS
    vec2 apart = 1.5 / vec2(textureSize(uGreatSight, 0));
    #ifdef HAS_SOFTEST_SHADOWS
    // Twelve looks in a turning spiral, so that slanted edges show no steps.
    float sum = 0.0;
    for (int look = 0; look < 12; look++) {
      float turn = float(look) * 2.4;
      sum += sightAt(at + apart * 1.9 * sqrt((float(look) + 0.5) / 12.0) * vec2(cos(turn), sin(turn)), own);
    }
    return inside * sum / 12.0;
    #endif
    return inside * 0.25 * (sightAt(at + apart * vec2(1.0, 0.4), own) + sightAt(at + apart * vec2(-0.4, 1.0), own) + sightAt(at + apart * vec2(-1.0, -0.4), own) + sightAt(at + apart * vec2(0.4, -1.0), own));
    #else
    // Weak devices look twice.
    vec2 apart = 0.6 / vec2(textureSize(uGreatSight, 0));
    return inside * 0.5 * (sightAt(at + apart * vec2(1.0, 0.5), own) + sightAt(at - apart * vec2(1.0, 0.5), own));
    #endif
    #else
    return 1.0;
    #endif
  }
  void main() {
    vec3 course = vPlace - cameraPosition;
    float clear = mistClear(vPlace);
    vec3 picture = texture2D(uColours, vMap).rgb;
    vec3 own = vOwn * mix(picture, vec3(dot(picture, vec3(0.3, 0.5, 0.2))), uGrey);
    // Large soft blotches, so that the repeats don't show.
    float mottle = texture2D(uColours, vPlace.xz * 0.021 + vPlace.yx * 0.017).g + texture2D(uColours, vPlace.zy * 0.057 + vPlace.xx * 0.023).g;
    own *= 0.72 + 0.25 * mottle;
    vec3 face = normalize(vSide);
    vec3 bump = texture2D(uRelief, vMap).xyz * 2.0 - 1.0;
    float damp;
    vec3 tilt;
    float dull;
    ageStone(vPlace, face, vKind, own, tilt, damp, dull);
    // Wet black stone, and water that stands still but for small ripples.
    float slick = clamp(vKind - 1.0, 0.0, 1.0);
    float pool = step(2.5, vKind);
    if (pool > 0.5) {
      own = vec3(0.004, 0.006, 0.004);
      bump = vec3(0.0, 0.0, 1.0);
      tilt = vec3(texture2D(uAge, vPlace.xz * 1.1).r - 0.5, 0.0, texture2D(uAge, vPlace.zx * 1.1 + 0.4).r - 0.5) * (0.16 + 0.3 * uMurk);
      // Mud lies just under it in soft patches, and there it hardly shines.
      float mud = uMurk * smoothstep(0.4, 0.62, texture2D(uAge, vPlace.xz * 0.075).r * 0.7 + texture2D(uAge, vPlace.zx * 0.31).r * 0.3);
      own = mix(own, vec3(0.014, 0.019, 0.01), mud);
      slick *= 1.0 - 0.8 * mud;
    }
    float wet = (uWet * (1.0 + 1.6 * damp) + slick * 0.4) * (1.0 - 0.9 * dull) * (1.0 - 0.75 * clamp(vKind, 0.0, 1.0) * (1.0 - slick));
    if (pool > 0.5) {
      wet = 0.06;
    }
    float gloss = mix(uGloss, 70.0, slick) + pool * 60.0;
    // The relief, laid along the picture's own two ways over the surface.
    vec3 slopeX = dFdx(vPlace);
    vec3 slopeY = dFdy(vPlace);
    vec2 mapX = dFdx(vMap);
    vec2 mapY = dFdy(vMap);
    vec3 crossY = cross(slopeY, face);
    vec3 crossX = cross(face, slopeX);
    vec3 across = crossY * mapX.x + crossX * mapY.x;
    vec3 upward = crossY * mapX.y + crossX * mapY.y;
    float size = max(dot(across, across), dot(upward, upward));
    vec3 side = face;
    if (size > 0.0) {
      size = inversesqrt(size);
      side = normalize(across * size * bump.x * uReliefDepth + upward * size * bump.y * uReliefDepth + face * bump.z);
    }
    side = normalize(side + tilt);
    vec3 towardsEye = -normalize(course);
    vec3 light = mix(uFromBelow, uFromAbove, side.y * 0.5 + 0.5) * own;
    for (int index = 0; index < LAMPS; index++) {
      vec3 way = uLampAt[index] - vPlace;
      float share = dot(way, way) / (uLampReach[index] * uLampReach[index]);
      if (share < 1.0) {
        vec3 toLamp = normalize(way);
        float strength = (1.0 - share) * (1.0 - share);
        light += own * uLampLight[index] * strength * max(0.0, 0.12 + 0.88 * dot(side, toLamp));
        #ifdef HAS_LAMP_SHINE
        light += uLampLight[index] * strength * pow(max(0.0, dot(side, normalize(toLamp + towardsEye))), gloss) * wet * 0.5;
        #endif
      }
    }
    // High up it gets dark, whatever shines below.
    light *= mix(1.0, uDarkAbove.z, smoothstep(uDarkAbove.x, uDarkAbove.y, vPlace.y));
    vec3 way = normalize(uGreatAt - vPlace);
    float flatFacing = dot(face, way);
    if (flatFacing > -0.05) {
      float sight = greatSight(face) * smoothstep(-0.02, 0.16, flatFacing);
      float shine = pow(max(0.0, dot(side, normalize(way + towardsEye))), gloss) * wet * (0.35 + gloss * 0.022);
      light += uGreatLight * sight / (1.0 + dot(uGreatAt - vPlace, uGreatAt - vPlace) * uGreatFade) * (own * max(0.0, dot(side, way)) + shine * 0.5);
    }
    // The end of the hall that lies in the thick mist gets little of the light.
    float behind = min(1.0, uBackThick) * smoothstep(3.0, 11.0, dot(vPlace.xz - uWalls.xy, uMistBackWay.xz));
    light *= 1.0 - 0.72 * behind;
    float graze = pow(1.0 - clamp(dot(side, towardsEye), 0.0, 1.0), 4.0);
    // Water gives back the air of the hall, and that much more the flatter you look.
    light += uMist * graze * wet * (0.8 - 0.6 * pool);
    // Wet stone and water mirror the glow of the great light.
    if (slick > 0.0) {
      vec3 mirrored = reflect(normalize(course), side);
      vec3 toGlow = normalize(uGlowAt - vPlace);
      float near = max(dot(mirrored, toGlow), 0.0);
      // What stands round the hall shows in the water as light and dark uprights.
      float round = atan(mirrored.z, mirrored.x) * 0.477;
      float uprights = smoothstep(0.38, 0.66, textureLod(uAge, vec2(round, 0.3), 0.0).r);
      vec3 around = mix(uMist, uMist * vec3(0.9, 0.55, 0.3), uMurk) * mix(0.9, mix(0.12, 1.7, uprights), pool);
      vec3 lit = around + uGlowLight * (pow(near, 8.0) * 0.1 + pow(near, 80.0) * mix(1.4, 0.5, pool));
      // The small lamps stand in the water as long bright streaks.
      if (pool > 0.5) {
        for (int index = 0; index < LAMPS; index++) {
          vec3 streak = normalize((uLampAt[index] - vPlace) * vec3(1.0, 0.3, 1.0));
          float straight = max(dot(normalize(mirrored * vec3(1.0, 0.3, 1.0)), streak), 0.0);
          lit += uLampLight[index] * pow(straight, mix(420.0, 90.0, uMurk)) * mix(0.5, 0.09, uMurk);
        }
        if (uWindow.z > 0.0 && mirrored.z < -0.01) {
          vec3 hit = vPlace + mirrored * ((uWindow.y - vPlace.z) / mirrored.z);
          float beside = abs(hit.x - uWindow.x) / uWindow.z;
          float signs = smoothstep(1.02, 1.1, beside) * smoothstep(1.42, 1.34, beside) * smoothstep(0.2, 0.9, sin(hit.y * 2.7 + 1.2));
          lit += (vec3(0.08, 0.24, 0.25) * smoothstep(1.02, 0.9, beside) * (0.3 + uprights) + vec3(0.25, 0.95, 0.78) * signs) * smoothstep(21.0, 14.0, hit.y);
        }
      }
      light += slick * (0.06 + 0.94 * graze) * lit;
    }
    // Black water stays black where you stand by it, whatever shines in the air.
    vec3 air = mistLight(vPlace, clear) * (1.0 - mix(0.94, 0.5, uMurk) * pool * exp(-length(course) * 0.02));
    vec3 result = throughMist(light, vPlace) * clear + air;
    // The backs of the walls are part of the ship when you look from outside.
    vec2 past = abs(vPlace.xz - uWalls.xy) - uWalls.zw;
    float isBack = step(0.6, max(past.x, past.y)) * uFromOutside;
    vec3 back = dot(own, vec3(0.33)) * vec3(0.94, 1.0, 0.93) * (uBackLight.x * (0.75 + 0.25 * side.y) + uBackLight.y * max(0.0, dot(side, vec3(0.52, 0.5, 0.69))));
    gl_FragColor = vec4(mix(result, back, isBack), 1.0);
  }
`;

// Things that shine by themselves: crystals, slits and little lamps, coloured by
// their shape, seen through the mist.
const SHINE_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vOwn;
  ${MIST}
  void main() {
    float clear = mistClear(vPlace);
    gl_FragColor = vec4(throughMist(vOwn, vPlace) * 3.0 * mix(0.35, 1.0, clear) + mistLight(vPlace, clear), 1.0);
  }
`;

// Soft round glows, each a square that turns to the eye. `corner` is which corner
// of its square a point is, and how large the glow is.
const GLOW_VERTEX = `
  attribute vec3 corner;
  attribute vec3 color;
  varying vec2 vCorner;
  varying vec3 vOwn;
  varying vec3 vPlace;
  void main() {
    vCorner = corner.xy;
    vOwn = color;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vec4 seen = viewMatrix * place;
    // A wide glow fades where the eye comes into it, or it would lie on everything as a veil.
    vOwn *= smoothstep(0.3, 1.0 + corner.z * 1.3, length(seen.xyz));
    // A little nearer, so that the lamp it belongs to doesn't cut it in half.
    seen.xyz *= 1.0 - min(0.5, corner.z * 0.35 / max(0.1, length(seen.xyz)));
    seen.xy += corner.xy * corner.z;
    gl_Position = projectionMatrix * seen;
  }
`;
const GLOW_FRAGMENT = `
  varying vec2 vCorner;
  varying vec3 vOwn;
  varying vec3 vPlace;
  ${MIST}
  void main() {
    float away = min(1.0, length(vCorner));
    float light = pow(1.0 - away, 2.6) + pow(max(0.0, 1.0 - away * 5.0), 2.0) * 1.6;
    gl_FragColor = vec4(vOwn * light * mix(0.3, 1.0, mistClear(vPlace)), 1.0);
  }
`;

// Makes the lamps, the mist and the materials of one hall. `look`:
//   great     { at, aim, wide (degrees), light [red, green, blue], soft }
//   lamps     [{ at, light, reach }]
//   above, below   what little light comes from everywhere
//   walls     [x, z, half width, half length] of the hall, on the inside of its walls
//   grey      how much of the stones' own colours is gone, 0 to 1
//   darkAbove [from, to, share]: how high it gets dark, and what light is left there
//   wear      how much moss the stone has, and how much damp, each 0 to 1
//   hasLampShine  whether wet stone also shines under the small lamps
//   moss      the colour of its moss [red, green, blue]
//   groundAt  how high its ground lies
//   isDry     whether its stone hardly shines
//   mist, mistHigh, density, glow { at, light, wide }
//   soft      a second, broader glow like that
//   mistBack  { way, light, dim, thick }: what the mist shines more when you look that way,
//             how much of the glows is gone there, and how much thicker it is
//   murk      how muddy the standing water is, 0 to 1
//   window    [x, z, half width]: a door full of light in the wall behind some water,
//             which stands on its head in it
//   mistFar   its colour when you look into this hall from another one, see setFar()
// Without `great.wide` the great light throws no shadows.
export function createStone(kit, quality, wanted) {
  const look = Object.assign({ grey: 0, darkAbove: [900, 901, 1], wear: [0, 0], moss: [0, 0, 0], groundAt: -900, window: [0, 0, 0], soft: { at: [0, 0, 0], light: [0, 0, 0], wide: 1 }, mistBack: { way: [0, 0, 1], light: [0, 0, 0], dim: 0, thick: 0 }, murk: 0, mistFar: wanted.mist }, wanted);
  const { THREE } = kit;
  const owned = [];
  function own(thing) {
    owned.push(thing);
    return thing;
  }
  const lamps = look.lamps.slice(0, MOST_LAMPS);
  const at = [];
  const light = [];
  const reach = [];
  for (let index = 0; index < MOST_LAMPS; index += 1) {
    const lamp = lamps[Math.min(index, lamps.length - 1)];
    at.push(new THREE.Vector3(...lamp.at));
    light.push(new THREE.Vector3(...lamp.light));
    reach.push(lamp.reach);
  }
  const hasShadows = look.great.wide !== undefined;
  // The sun's light doesn't get weaker on the way; a lamp's does.
  let fade = 0;
  if (hasShadows) {
    fade = 1 / 900;
  }
  const mist = {
    uMist: { value: new THREE.Vector3(...look.mist) },
    uMistHigh: { value: new THREE.Vector3(...look.mistHigh) },
    uMistDensity: { value: look.density },
    uMistShare: { value: 1 },
    uGlowAt: { value: new THREE.Vector3(...look.glow.at) },
    uGlowLight: { value: new THREE.Vector3(...look.glow.light) },
    uGlowWide: { value: look.glow.wide },
    uSoftAt: { value: new THREE.Vector3(...look.soft.at) },
    uSoftLight: { value: new THREE.Vector3(...look.soft.light) },
    uSoftWide: { value: look.soft.wide },
    uMistBack: { value: new THREE.Vector3(...look.mistBack.light) },
    uMistBackWay: { value: new THREE.Vector3(...look.mistBack.way) },
    uMistFar: { value: new THREE.Vector3(...look.mistFar) },
    uBackDim: { value: look.mistBack.dim },
    uBackThick: { value: look.mistBack.thick },
    uFarShare: { value: 0 },
  };
  const wear = makeWearPictures(THREE);
  const shared = Object.assign({
    uFromAbove: { value: new THREE.Vector3(...look.above) },
    uFromBelow: { value: new THREE.Vector3(...look.below) },
    uLampAt: { value: at }, uLampLight: { value: light }, uLampReach: { value: reach },
    uGreatAt: { value: new THREE.Vector3(...look.great.at) },
    uGreatLight: { value: new THREE.Vector3(...look.great.light) },
    uGreatView: { value: new THREE.Matrix4() },
    uGreatSight: { value: null },
    uGreatSoft: { value: 0.8 },
    uGreatFade: { value: fade },
    uWalls: { value: new THREE.Quaternion(...look.walls) },
    uFromOutside: { value: 0 },
    uGrey: { value: look.grey },
    uDarkAbove: { value: new THREE.Vector3(...look.darkAbove) },
    uAge: { value: own(wear.clouds) },
    uPits: { value: own(wear.pits) },
    uWear: { value: new THREE.Vector2(...look.wear) },
    uMoss: { value: new THREE.Vector3(...look.moss) },
    uGroundAt: { value: look.groundAt },
    uWindow: { value: new THREE.Vector3(...look.window) },
    uMurk: { value: look.murk },
    uBackLight: { value: new THREE.Vector2(0.11, 0.42) },
  }, mist);
  const defines = { LAMPS: lamps.length };
  if (look.hasLampShine === true) {
    defines.HAS_LAMP_SHINE = "";
  }
  let sight = null;
  let eye = null;
  if (hasShadows) {
    defines.HAS_SHADOWS = "";
    if (quality !== "low") {
      defines.HAS_SOFT_SHADOWS = "";
    }
    if (quality === "high") {
      defines.HAS_SOFTEST_SHADOWS = "";
    }
    const size = SHADOW_SIZES[quality];
    sight = own(new THREE.WebGLRenderTarget(size, size, { generateMipmaps: false }));
    shared.uGreatSight.value = sight.texture;
    eye = new THREE.PerspectiveCamera(look.great.wide, 1, 0.8, FAR);
    eye.position.set(...look.great.at);
    eye.lookAt(new THREE.Vector3(...look.great.aim));
    eye.updateMatrixWorld();
    shared.uGreatView.value.copy(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
  }

  const stones = {};
  // The stone with one of the kit's pictures, by its name.
  function stone(name) {
    if (stones[name] === undefined) {
      // The kit only gives the relief away with a material of its own.
      const { map, normalMap } = kit.surface(name, true, {}).material;
      const [depth, wet, gloss] = SKINS[name];
      let damp = wet;
      if (look.isDry === true) {
        damp = wet * 0.12;
      }
      stones[name] = own(new THREE.ShaderMaterial({
        defines,
        uniforms: Object.assign({ uColours: { value: map }, uRelief: { value: normalMap }, uReliefDepth: { value: depth }, uWet: { value: damp }, uGloss: { value: gloss } }, shared),
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }));
    }
    return stones[name];
  }
  const shine = own(new THREE.ShaderMaterial({ uniforms: mist, vertexShader: VERTEX, fragmentShader: SHINE_FRAGMENT, side: THREE.DoubleSide }));
  const glow = own(new THREE.ShaderMaterial({ uniforms: mist, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  // Glows as one drawing: [[x, y, z, size, [red, green, blue]]].
  function makeGlows(list) {
    const places = [];
    const corners = [];
    const colours = [];
    const indices = [];
    list.forEach(([x, y, z, size, colour], index) => {
      for (const [right, up] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        places.push(x, y, z);
        corners.push(right, up, size);
        colours.push(...colour);
      }
      const first = index * 4;
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    });
    const shape = own(new THREE.BufferGeometry());
    shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
    shape.setAttribute("corner", new THREE.BufferAttribute(new Float32Array(corners), 3));
    shape.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
    shape.setIndex(indices);
    const mesh = new THREE.Mesh(shape, glow);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    return mesh;
  }

  // Draws once what the great light sees of `group`.
  function drawSight(renderer, group) {
    if (sight === null) {
      return;
    }
    const material = kit.lamps.distanceMaterial({}, "", "vec3 transformed = position;");
    material.uniforms.lampPlace.value.set(...look.great.at);
    const scene = new THREE.Scene();
    group.updateMatrixWorld(true);
    group.traverse((thing) => {
      if (thing.userData.stopsLight === true) {
        const copy = new THREE.Mesh(thing.geometry, material);
        copy.applyMatrix4(thing.matrixWorld);
        copy.frustumCulled = false;
        scene.add(copy);
      }
    });
    const formerColour = renderer.getClearColor(new THREE.Color());
    const formerAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(sight);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.setClearColor(formerColour, formerAlpha);
  }

  return {
    stone,
    shine,
    mist,
    // The soft clouds that the wear of the stone is made of, for smoke.
    clouds: wear.clouds,
    own,
    makeGlows,
    drawSight,
    // How thick the mist is: 1 in the hall, less when you look in from outside, which
    // `openness` tells: 0 in the halls and 1 quite outside of them.
    setMist(share, openness) {
      mist.uMistShare.value = share;
      shared.uFromOutside.value = openness;
    },
    // How far the eye is out of this hall and in another one, 0 to 1.
    setFar(share) {
      mist.uFarShare.value = share;
    },
    dispose() {
      for (const thing of owned.splice(0)) {
        thing.dispose();
      }
    },
  };
}
