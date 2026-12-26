// Explore: the air, the light and the materials of the Dark Forest (see
// dark-forest-around.js). The place lives by its mist: whatever is near is almost
// black, and the colour comes with the distance. So the air is worked out here, once,
// and the sky, the water, the trees and the ground all ask the same functions.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { pondColourFor } from "../../fishing/scene-post.js";
import { BAR, FRAGMENT, GLADE, SHARD_WAY } from "./dark-forest-around-plan.js";
import { CRYSTALS } from "./dark-forest-around-fragment.js";

// The colour that looks like `hex` once the picture is finished.
export function sceneColour(THREE, hex) {
  const colour = new THREE.Color(hex);
  const wanted = pondColourFor([colour.r, colour.g, colour.b], "aces", 1.05);
  colour.setRGB(wanted[0], wanted[1], wanted[2]);
  return colour;
}

// What the air and the light are made of on a clear day, and in a storm.
const DAY = {
  airFront: "#6f92a3", airSide: "#28607a", airAway: "#255a70",
  skyFront: "#e9eeec", skySide: "#c3cad8", skyAway: "#d2cedb", skyHigh: "#b2bccb",
  waterNear: "#256a96", waterWide: "#3a7da3", waterPale: "#9db8cf",
};
const STORM = {
  airFront: "#5a7a88", airSide: "#1f4759", airAway: "#1a3f54",
  skyFront: "#9fb3bf", skySide: "#76879a", skyAway: "#6c7488", skyHigh: "#5c6c80",
  waterNear: "#174a70", waterWide: "#245a80", waterPale: "#7f9ab2",
};

// The numbers every material here shares.
export function makeShared(THREE) {
  const shared = {
    // Seconds, gust and rain.
    forest: { value: new THREE.Color(0, 0, 0) },
    airThick: { value: 1 },
    flash: { value: 0 },
    flashWay: { value: new THREE.Vector3(0, 0, -1) },
    skyLight: { value: new THREE.Color(1, 1, 1) },
    earthLight: { value: new THREE.Color(1, 1, 1) },
    shardLight: { value: new THREE.Color(1, 1, 1) },
    // Below this nothing is drawn: set while the marsh's mirror picture is made.
    mirrorFloor: { value: -100 },
    // Where the eye was when the near trees were last chosen, and how far they go.
    nearEye: { value: new THREE.Vector3(0, 0, 0) },
    nearReach: { value: 40 },
    cornerNumbers: { value: makeCornerNumbers(THREE) },
    grainMap: { value: null },
    atlasMap: { value: null },
    sprayMap: { value: null },
  };
  const clear = {};
  const storm = {};
  for (const name of Object.keys(DAY)) {
    clear[name] = sceneColour(THREE, DAY[name]);
    storm[name] = sceneColour(THREE, STORM[name]);
    shared[name] = { value: clear[name].clone() };
  }
  // Follows the weather: `cloudy` and `rain` from 0 to 1, `glow` a flash of lightning.
  function follow(cloudy, rain, glow) {
    const share = Math.min(1, 0.45 * cloudy + 0.55 * rain);
    for (const name of Object.keys(DAY)) {
      shared[name].value.copy(clear[name]).lerp(storm[name], share);
    }
    // Wet ground is dark by itself: the light must not go down much as well.
    const dim = 1 + 0.12 * share;
    shared.skyLight.value.setRGB(0.25 * dim + 0.9 * glow, 0.50 * dim + 0.95 * glow, 0.76 * dim + glow);
    shared.earthLight.value.setRGB(0.03 * dim, 0.08 * dim, 0.13 * dim);
    shared.shardLight.value.setRGB(1.15 * dim + 0.6 * glow, 1.45 * dim + 0.65 * glow, 1.62 * dim + 0.7 * glow);
    shared.flash.value = glow;
  }
  follow(0, 0, 0);
  return { uniforms: shared, follow };
}

const UNIFORMS_GLSL = `
  uniform vec3 forest;
  uniform float airThick;
  uniform float flash;
  uniform vec3 flashWay;
  uniform vec3 skyLight;
  uniform vec3 earthLight;
  uniform vec3 shardLight;
  uniform float mirrorFloor;
  uniform vec3 airFront;
  uniform vec3 airSide;
  uniform vec3 airAway;
  uniform vec3 skyFront;
  uniform vec3 skySide;
  uniform vec3 skyAway;
  uniform vec3 skyHigh;
  uniform vec3 waterNear;
  uniform vec3 waterWide;
  uniform vec3 waterPale;
  // The way down the misty valley.
  const vec2 VALLEY_WAY = vec2(-0.292, -0.956);
  const vec3 SHARD_WAY = vec3(${SHARD_WAY.map((value) => { return value.toFixed(3); }).join(", ")});
`;

// The air: `airColour(way)` is the colour of mist one looks into, `airAt(point, eye)` how
// much of it lies between, `throughAir` puts a colour behind it.
const AIR_CORE_GLSL = `
  ${UNIFORMS_GLSL}
  float drift(vec2 spot) {
    return 0.56 * noise(spot) + 0.29 * noise(spot.yx * 2.3 + 17.0) + 0.15 * noise(spot * 5.1 + 5.0);
  }
  // How far one looks toward the Shard, from -1 to 1.
  float towardShard(vec3 way) {
    return dot(normalize(way.xz + vec2(0.0001, 0.0)), normalize(SHARD_WAY.xz));
  }
  vec3 airColour(vec3 way) {
    // Looking straight down there is no way round: all of it fades out.
    float level = smoothstep(0.15, 0.75, length(way.xz) / length(way));
    float front = mix(0.1, towardShard(way), level);
    vec3 colour = mix(airAway, airSide, smoothstep(-0.7, 0.3, front));
    // Only the valley is pale; the woods on both sides of it go into deep blue.
    vec2 round = normalize(way.xz + vec2(0.0001, 0.0));
    colour = mix(colour, airFront, smoothstep(0.84, 0.985, dot(round, VALLEY_WAY)) * level);
    // Paler gaps between the trees every here and there, all the way round.
    colour *= 0.86 + 0.6 * mix(0.2, smoothstep(0.42, 0.8, noise(round * 2.3 + 40.0)), level);
    // It is brightest low down between the trunks, darker right over the ground.
    float rise = way.y / max(0.2, length(way.xz));
    colour *= 0.66 + 0.44 * smoothstep(-0.16, 0.05, rise) + 0.40 * smoothstep(0.10, 0.5, rise);
    // The mountain behind the valley stands in paler, more lilac air.
    colour = mix(colour, skySide * 0.62, 0.8 * smoothstep(0.10, 0.27, rise) * smoothstep(0.80, 0.95, dot(round, VALLEY_WAY)));
    return colour * (1.0 + 1.6 * flash);
  }
  float airAt(vec3 point, vec3 eye) {
    float away = distance(point, eye);
    float low = min(point.y, eye.y);
    float high = max(low + 0.05, max(point.y, eye.y));
    low = max(low, -4.0);
    high = max(high, low + 0.05);
    float wide = 17.0 * (exp(-low / 17.0) - exp(-high / 17.0)) / (high - low);
    float flat2 = 1.5 * (exp(-max(low, -0.2) / 1.5) - exp(-max(high, 0.0) / 1.5)) / (high - low);
    float patches = 0.55 + 0.9 * noise(point.xz / 31.0 + vec2(forest.x * 0.010, 3.0));
    // It begins further off over the open marsh than between the trees behind.
    float open2 = smoothstep(52.0, 26.0, eye.z);
    float deep = max(0.0, away - mix(7.0, 15.0, open2));
    float lying = mix(0.034, 0.024, open2) * wide * deep * deep / (deep + 22.0) + 0.020 * flat2 * patches * max(0.0, away - mix(7.0, 15.0, open2));
    // It lies thickest where the stream comes down.
    vec2 off = (point.xz - vec2(-29.0, 63.0)) / 15.0;
    lying += 1.1 * exp(-dot(off, off)) * smoothstep(6.0, 24.0, away) * wide;
    // From high up one looks through to the trees.
    float over2 = 1.0 - 0.62 * smoothstep(35.0, 170.0, eye.y);
    lying *= over2;
    float haze = 0.00085 * away * over2;
    float air = 1.0 - exp(-(lying * patches + haze) * airThick);
    return min(0.985, air);
  }
  vec3 throughAir(vec3 colour, vec3 point, vec3 eye) {
    return mix(colour, airColour(normalize(point - eye)), airAt(point, eye));
  }
`;

export const AIR_GLSL = CORNER_NOISE_GLSL + "\n" + AIR_CORE_GLSL;

// Gives a sheet of Explore's mist (mist-sea.js) the forest's own air, so that it is one
// with the haze that lies on everything else.
export function tintMist(material, uniforms) {
  if (material.fragmentShader.includes("airColour")) {
    return;
  }
  const own = Object.assign({}, uniforms);
  delete own.cornerNumbers;
  Object.assign(material.uniforms, own);
  material.fragmentShader = material.fragmentShader
    .replace("void main() {", AIR_CORE_GLSL + "\nvoid main() {")
    .replace("gl_FragColor = vec4(colour, alpha);", [
      "gl_FragColor = vec4(airColour(normalize(vPlace - cameraPosition)) * (0.84 + 0.28 * heap + 0.10 * light), 1.0);",
      "    #include <tonemapping_fragment>",
      "    #include <colorspace_fragment>",
      "    gl_FragColor.a = alpha;",
    ].join("\n"));
  material.needsUpdate = true;
}

// The bright torn cloud over it all, by the way one looks.
export const SKY_GLSL = `
  vec3 forestSky(vec3 way) {
    float front = towardShard(way);
    float up = max(way.y, 0.0);
    vec3 low = mix(skyAway, skySide, smoothstep(-0.8, 0.25, front));
    low = mix(low, skyFront, smoothstep(0.25, 0.98, front));
    vec3 colour = mix(low, skyHigh, smoothstep(0.12, 0.85, up));
    // Cloud drawn out into long streaks, seen in perspective, and slow.
    vec2 sheet = way.xz / (up + 0.16);
    vec2 slide = vec2(forest.x * 0.0035, forest.x * 0.0012);
    vec2 turned = mat2(0.82, 0.57, -0.57, 0.82) * sheet;
    float broad = drift(turned * vec2(0.55, 1.15) + slide + 9.0);
    float streaks = drift(turned * vec2(1.1, 3.6) + broad * 1.4 + slide * 2.0 + 30.0);
    #ifdef FINE_SKY
    streaks = streaks * 0.74 + 0.26 * drift(turned * vec2(4.0, 11.0) + streaks * 2.0 + 70.0);
    #endif
    float shape = (broad - 0.5) * 0.9 + (streaks - 0.5) * 0.8;
    colour *= 1.0 + 0.62 * shape;
    // Violet in the thick of it, a breath of green in the thin.
    float grey = dot(colour, vec3(0.3, 0.5, 0.2));
    colour = mix(colour, grey * vec3(1.06, 0.92, 1.24), 0.42 * smoothstep(0.52, 0.34, broad));
    colour = mix(colour, grey * vec3(0.88, 1.12, 0.90), 0.38 * smoothstep(0.56, 0.72, streaks) * smoothstep(0.1, 0.5, up));
    // The glare of the hidden sun behind the Shard.
    float glare = max(0.0, dot(way, normalize(vec3(0.34, 0.20, -0.92))));
    colour += skyFront * (1.7 * pow(glare, 34.0) + 0.42 * pow(glare, 7.0)) * (0.6 + 0.8 * streaks);
    colour += skyFront * flash * (0.35 + 1.5 * pow(max(0.0, dot(normalize(way.xz + 0.0001), normalize(flashWay.xz + 0.0001))), 6.0)) * (0.5 + streaks);
    // It goes down into the mist.
    return mix(airColour(way), colour, smoothstep(-0.02, 0.11, way.y + 0.05 * (broad - 0.5)));
  }
`;

// Bends a normal by how a brightness changes over the screen: small bumps.
const BUMP_GLSL = `
  uniform sampler2D grainMap;
  vec3 bumped(vec3 face, vec3 point, float height, float strength) {
    vec3 across = dFdx(point);
    vec3 down = dFdy(point);
    vec3 first = cross(down, face);
    vec3 second = cross(face, across);
    float side = dot(across, first);
    vec3 slope = sign(side) * (dFdx(height) * first + dFdy(height) * second) * strength;
    return normalize(abs(side) * face - slope + face * 0.0000001);
  }
  vec3 lightOn(vec3 face) {
    float up = 0.5 + 0.5 * face.y;
    return skyLight * up * up * 0.62 + earthLight * (1.0 - up) + shardLight * (0.30 * max(0.0, dot(face, SHARD_WAY)) + 0.05);
  }
`;

const END_GLSL = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

// A place as the shaders write it.
function pointFor(place) {
  return "vec" + place.length + "(" + place.map((value) => { return value.toFixed(3); }).join(", ") + ")";
}

// The vertices of everything solid. mark: kind, moss, how open it is, how far along a
// branch (which sways).
const SOLID_VERTEX = `
  attribute vec4 mark;
  attribute vec3 paint;
  uniform vec3 forest;
  #ifdef IS_NEAR
  uniform vec3 nearEye;
  uniform float nearReach;
  varying float vShown;
  #endif
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec2 vPlace;
  varying vec4 vMark;
  varying vec3 vPaint;
  void main() {
    vec4 world = vec4(position, 1.0);
    vec3 face = normal;
    #ifdef USE_INSTANCING
    world = instanceMatrix * world;
    face = mat3(instanceMatrix) * face;
    #endif
    #ifdef IS_NEAR
    vec2 root = instanceMatrix[3].xz;
    vShown = distance(root, nearEye.xz) / nearReach;
    float swing = mark.w / 255.0;
    float beat = sin(forest.x * 0.9 + root.x * 0.7 + position.y * 0.35) + 0.4 * sin(forest.x * 2.3 + root.y + position.x);
    world.xz += vec2(0.9, 0.5) * beat * swing * swing * (0.035 + 0.24 * forest.y);
    #endif
    vPoint = (modelMatrix * world).xyz;
    vFace = face;
    vPlace = uv;
    vMark = mark;
    vPaint = paint;
    #ifdef IS_NEAR
    // No two of a kind have quite the same tone.
    vPaint *= 0.62 + 0.76 * fract(root.x * 3.17 + root.y * 5.31);
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0);
  }
`;

// A fine pattern for letting things go bit by bit.
const DITHER_GLSL = `
  float dither(vec2 dot2) {
    return fract(52.9829189 * fract(dot(floor(dot2), vec2(0.06711056, 0.00583715))));
  }
`;

// The pictures of cards hold no clear dots: red says how much of a dot is covered, green
// how light it is. So a small copy of a picture still knows what is a tree, and thin
// branches don't turn into nothing far off.
const CARD_CUT_GLSL = `
  float cutAt(sampler2D picture, vec2 place, out float tone) {
    vec2 dots = place * vec2(textureSize(picture, 0));
    float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));
    vec4 seen = texture2D(picture, place);
    tone = seen.g / max(0.04, seen.r);
    return seen.r * (1.0 + 0.75 * min(4.0, shrunk));
  }
`;

// Everything solid: rock (kind 0), wood (1, by its own places), the fragment (2), painted
// iron (3), the floating stones (4), sprays of twigs and needles (5), hollow wood (6),
// crystals (7), the paint of the tank wagon (8) and grated steel (9).
const SOLID_FRAGMENT = `
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec2 vPlace;
  varying vec4 vMark;
  varying vec3 vPaint;
  #ifdef IS_NEAR
  varying float vShown;
  #endif
  ${AIR_GLSL}
  ${BUMP_GLSL}
  ${DITHER_GLSL}
  ${CARD_CUT_GLSL}
  uniform sampler2D sprayMap;
  const vec3 CRYSTALS = ${pointFor(CRYSTALS)};
  // Holes that eat into the shard, 0 to 1 deep: single chips where the share is small, and
  // so many and so wide where it is large that they run into each other.
  float pitsAt(vec2 spot, float share) {
    vec2 bent = spot + 0.34 * (vec2(noise(spot * 2.7), noise(spot * 2.7 + 31.0)) - 0.5);
    float deepest = 0.0;
    vec2 square = floor(bent);
    for (int across = -1; across <= 1; across += 1) {
      for (int up = -1; up <= 1; up += 1) {
        vec2 other = square + vec2(float(across), float(up));
        vec2 middle = other + 0.5 + 0.9 * (vec2(noise(other * 7.31 + 3.0), noise(other * 5.77 + 60.0)) - 0.5);
        float wide = 1.22 * share * (0.42 + 0.8 * noise(other * 9.13 + 21.0)) - 0.24;
        vec2 off = (bent - middle) * vec2(1.0, 0.8);
        deepest = max(deepest, smoothstep(wide, wide * 0.45 - 0.02, length(off)) * step(0.04, wide));
      }
    }
    return deepest;
  }
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    #ifdef IS_NEAR
    if (vShown > 0.9 && (vShown - 0.9) * 10.0 > dither(gl_FragCoord.xy)) { discard; }
    #endif
    float away = distance(vPoint, cameraPosition);
    float nearBy = 1.0 - smoothstep(6.0, 34.0, away);
    vec3 face = normalize(vFace + vec3(0.0, 0.00001, 0.0));
    if (!gl_FrontFacing) { face = -face; }
    float kind = floor(vMark.x + 0.5);
    // Whoever flies through a trunk sees nothing of its inside. A hollow stump (6) has one.
    if (kind == 6.0) {
      kind = 1.0;
    } else if (kind == 1.0 && (!gl_FrontFacing || away < 0.2 + 0.5 * dither(gl_FragCoord.xy))) {
      discard;
    }
    float tone = 0.0;
    if (kind == 5.0 && cutAt(sprayMap, vPlace, tone) < 0.42) { discard; }
    float mossy = vMark.y / 255.0;
    vec3 colour = vPaint;
    float height = 0.0;
    float bumps = 0.0;
    vec3 glow = vec3(0.0);
    if (kind == 5.0) {
      // Needles and sprays of fine twigs: light from the Shard comes through them.
      face = normalize(vFace * vec3(0.5, 1.0, 0.5) + vec3(0.0, 0.5, 0.0));
      colour *= 0.25 + 1.3 * tone;
      glow = colour * shardLight * 0.22 * pow(max(0.0, dot(normalize(vPoint - cameraPosition), SHARD_WAY)), 3.0);
    } else if (kind == 1.0) {
      // Bark: long deep furrows, and finer ones in them close up.
      float broad = texture2D(grainMap, vPlace * vec2(0.42, 0.14)).b;
      float fine = texture2D(grainMap, vPlace * vec2(1.7, 0.52) + 0.3).b;
      height = broad;
      float worn = noise(vPlace * vec2(1.1, 0.5) + vPoint.xz * 0.4);
      colour *= (0.32 + 1.25 * broad) * mix(1.0, 0.45 + 1.15 * fine, 0.7 * nearBy) * (0.72 + 0.6 * worn);
      bumps = 0.04;
      float moss = smoothstep(0.35, 0.75, mossy * 0.8 + face.y * 0.32 + (worn - 0.5) * 0.7 + (broad - 0.5) * 0.4);
      colour = mix(colour, vec3(0.026, 0.050, 0.036) * (0.4 + 1.5 * fine), moss * mossy);
    } else {
      vec3 share = pow(abs(face), vec3(4.0));
      share /= share.x + share.y + share.z;
      float tile = 5.2;
      if (kind == 4.0) { tile = 2.6; }
      vec3 broad3 = vec3(texture2D(grainMap, vPoint.zy / tile).g, texture2D(grainMap, vPoint.xz / tile).g, texture2D(grainMap, vPoint.xy / tile).g);
      float broad = dot(broad3, share);
      vec3 fine3 = vec3(texture2D(grainMap, vPoint.zy / 1.1).g, texture2D(grainMap, vPoint.xz / 1.1).r, texture2D(grainMap, vPoint.xy / 1.1).g);
      float fine = dot(fine3, share);
      float stain = drift(vPoint.xz * 0.22 + vPoint.y * 0.17 + 31.0);
      if (kind == 2.0) {
        // The shard: smooth pale stone, faintly clouded, rough and grey where it broke. Its
        // places are metres to the right and up, as one sees it from the bar.
        float hollow = vMark.y / 255.0;
        float rough = vMark.z / 255.0;
        float pits = vMark.w / 255.0;
        mossy = 0.0;
        float clouds = drift(vPlace * vec2(0.55, 0.32) + vPoint.z * 0.2);
        colour *= 0.82 + 0.30 * clouds;
        colour *= mix(1.0, 0.36 + 1.0 * broad, 0.18 + 0.82 * rough);
        colour *= mix(1.0, 0.55 + 0.8 * fine, (0.12 + 0.8 * rough) * nearBy);
        // Pits, with light on the lower lip of each.
        vec2 spot = vPlace * vec2(1.75, 1.45);
        float inner = pitsAt(spot, pits);
        float small = 0.8 * pitsAt(vPlace * 4.6 + 7.0, pits * 0.82);
        float lip = 0.0;
        #ifdef HAS_BUMPS
        lip = clamp(pitsAt(spot + vec2(0.0, 0.16), pits) - inner, 0.0, 1.0);
        #endif
        inner = max(inner, small);
        colour = mix(colour, vec3(0.020, 0.060, 0.090) * (0.35 + 1.3 * broad), 0.93 * inner);
        colour *= 1.0 + 0.3 * lip;
        // The hollow is teal and dark, and the right foot greenish.
        colour = mix(colour, vec3(0.045, 0.125, 0.150) * (0.55 + 0.8 * broad), 0.86 * hollow);
        colour = mix(colour, colour * vec3(0.52, 0.86, 0.82), 0.8 * smoothstep(0.6, 3.6, vPlace.x) * smoothstep(4.8, 0.6, vPlace.y + 2.0 * (clouds - 0.5)));
        colour = mix(colour, vec3(0.05, 0.09, 0.10), 0.6 * smoothstep(0.9, 0.0, vPoint.y + (broad - 0.5) * 1.2));
        height = mix(clouds * 0.16, broad, 0.14 + 0.86 * rough) - 0.5 * inner;
        bumps = 0.05 + 0.11 * rough;
        // It gives a little light of its own, and catches that of the crystals at its foot.
        glow = colour * vec3(0.265, 0.275, 0.285) * (0.72 + 0.28 * smoothstep(0.0, 11.0, vPoint.y));
        glow += colour * vec3(0.34, 0.42, 1.0) * exp(-0.16 * dot(vPoint - CRYSTALS, vPoint - CRYSTALS)) * (0.8 + 0.4 * noise(vec2(forest.x * 7.0, 2.0)));
      } else if (kind == 7.0) {
        // Crystals: dark blue glass, nearly white along their edges.
        mossy = 0.0;
        float edge = abs(fract(vPlace.x) - 0.5) * 2.0;
        float rim = smoothstep(0.74, 0.98, edge) + 0.7 * smoothstep(1.7, 3.0, vPlace.y);
        float beat = 0.75 + 0.5 * noise(vec2(forest.x * 6.0, floor(vPlace.x) + vPoint.x * 3.0));
        glow = vec3(0.045, 0.085, 0.190) * (0.3 + 1.2 * fine) + vec3(0.62, 0.68, 0.98) * rim * rim * (0.2 + 1.0 * fine) * beat;
      } else if (kind == 8.0) {
        // The tank wagon: old pale paint. Rust breaks out in blotches and runs down from the
        // seams, dirt hangs in streaks, and frost grows along its lower side. Its places are
        // metres round it from the underside, and along it.
        float over = abs(vPlace.x);
        vec2 round = vec2(vPoint.y + 0.6 * vPoint.z, vPlace.y);
        float blotch = drift(round * vec2(0.62, 0.47) + 3.0);
        float seam = abs(fract((vPlace.y - 0.4) / 3.3 + 0.5) - 0.5) * 3.3;
        float runs = noise(vec2(vPlace.y * 4.6, vPoint.y * 0.35)) * 0.6 + noise(vec2(vPlace.y * 13.0, vPoint.y * 0.8 + 9.0)) * 0.4;
        colour *= 0.72 + 0.62 * blotch;
        colour = mix(colour, colour * vec3(0.80, 1.06, 1.12), smoothstep(0.35, 0.65, drift(round * 0.9 + 40.0)));
        colour *= 1.0 - 0.45 * smoothstep(0.48, 0.80, runs) * smoothstep(4.6, 2.6, over);
        float eats = blotch * 0.62 + broad * 0.32 + 0.05 * smoothstep(0.6, 0.0, seam) + 0.05 * smoothstep(3.9, 4.8, over);
        float eaten = smoothstep(0.585, 0.70, eats);
        colour = mix(colour, vec3(0.170, 0.128, 0.075), 0.6 * smoothstep(0.50, 0.62, eats));
        colour = mix(colour, vec3(0.190, 0.082, 0.032) * (0.45 + 1.0 * fine), 0.8 * eaten);
        colour = mix(colour, vec3(0.13, 0.066, 0.036), 0.5 * smoothstep(0.60, 0.78, runs) * smoothstep(0.7, 0.0, seam));
        float frost = smoothstep(2.3, 1.75, over + 0.7 * (broad - 0.5)) * smoothstep(0.8, 1.4, over);
        colour = mix(colour, vec3(0.045, 0.10, 0.23) * (0.3 + 1.5 * smoothstep(0.35, 0.75, fine + 0.3 * blotch)), 0.85 * frost);
        // A thin scratch here and there.
        colour *= 1.0 + 0.5 * smoothstep(0.012, 0.0, abs(noise(round * vec2(2.3, 0.7) + 60.0) - 0.5)) * step(0.55, blotch);
        height = 0.25 * broad - 0.35 * eaten;
        bumps = 0.05;
      } else if (kind == 9.0) {
        // Grated steel: dark slots across it.
        float slot = step(0.42, fract(vPlace.y * 11.0));
        float bar = step(0.10, fract(vPlace.x * 4.4));
        float seenSlots = 1.0 - smoothstep(9.0, 26.0, away);
        colour *= mix(0.55, 1.0 - 0.86 * slot * bar, seenSlots);
        colour = mix(colour, vec3(0.12, 0.052, 0.026), 0.7 * smoothstep(0.52, 0.64, drift(vPoint.xz * 0.9 + 8.0)) * (1.0 - slot * bar * seenSlots));
        height = 0.3 * broad;
        bumps = 0.02;
      } else if (kind == 3.0) {
        // Old iron: rust breaks through the paint, dirt runs down.
        float rust = smoothstep(0.50, 0.70, drift(vPoint.xz * vec2(1.1, 0.8) + vPoint.y * 0.9 + 12.0) * 0.6 + broad * 0.4 + 0.12 * mossy);
        colour = mix(colour, vec3(0.075, 0.034, 0.020) * (0.5 + 1.3 * fine), 0.8 * rust);
        colour *= 0.62 + 0.55 * noise(vec2(dot(vPoint.xz, vec2(2.6, 1.9)), vPoint.y * 0.35) + 5.0) + 0.2 * fine;
        height = broad * 0.4 + rust * 0.2;
        bumps = 0.04;
      } else {
        colour *= (0.34 + 1.15 * broad) * mix(1.0, 0.5 + 1.0 * fine, 0.6 * nearBy) * (0.62 + 0.75 * stain);
        float crack = abs(noise(vPoint.xz * vec2(0.55, 0.8) + vPoint.y * 0.7) - 0.5);
        colour *= 1.0 - 0.55 * smoothstep(0.03, 0.0, crack) * smoothstep(0.4, 0.6, stain);
        height = broad;
        bumps = 0.13;
      }
      float moss = smoothstep(0.30, 0.72, mossy * 0.7 + (face.y - 0.45) * 0.75 + (stain - 0.5) * 0.9 + (broad - 0.4) * 0.4) * mossy;
      colour = mix(colour, vec3(0.030, 0.062, 0.046) * (0.35 + 1.5 * fine), moss);
    }
    if (kind == 4.0 || kind == 0.0) {
      // Broken stone has flat faces.
      vec3 flatFace = normalize(cross(dFdx(vPoint), dFdy(vPoint)) + face * 0.0000001);
      if (dot(flatFace, face) < 0.0) { flatFace = -flatFace; }
      face = normalize(mix(face, flatFace, 0.38 + 0.1 * kind));
    }
    #ifdef HAS_BUMPS
    // Not where one only grazes a surface: there the bumps would break up into beads.
    float facing = abs(dot(normalize(cameraPosition - vPoint), face));
    face = bumped(face, vPoint, height, bumps * smoothstep(0.12, 0.62, facing) * (1.0 - smoothstep(16.0, 60.0, away)));
    #endif
    float open = 1.0;
    if (kind != 2.0) { open = vMark.z / 255.0; }
    // Rain makes it dark, and gives the tops of things a cold shine.
    colour *= 1.0 - 0.2 * forest.z;
    vec3 seen = colour * lightOn(face) * open + glow;
    vec3 toEye = normalize(cameraPosition - vPoint);
    float shine = pow(clamp(1.0 - dot(toEye, face), 0.0, 1.0), 4.0) * max(0.0, face.y + 0.25);
    seen += airColour(reflect(-toEye, face)) * shine * open * (0.05 + 0.22 * forest.z) * (0.3 + height);
    gl_FragColor = vec4(throughAir(seen, vPoint, cameraPosition), 1.0);
    ${END_GLSL}
  }
`;

// Makes the material of solid things; `isNear` for those drawn only round the eye.
export function makeSolidMaterial(THREE, uniforms, quality, isNear) {
  const defines = {};
  if (isNear) {
    defines.IS_NEAR = 1;
  }
  if (quality !== "low") {
    defines.HAS_BUMPS = 1;
  }
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: SOLID_VERTEX, fragmentShader: SOLID_FRAGMENT, side: THREE.DoubleSide });
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

const LAND_VERTEX = `
  attribute vec4 mark;
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec4 vMark;
  void main() {
    vPoint = (modelMatrix * vec4(position, 1.0)).xyz;
    vFace = normal;
    vMark = mark;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0);
  }
`;

// mark: grass, rock, trodden, how open it is to the sky.
const LAND_FRAGMENT = `
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec4 vMark;
  ${AIR_GLSL}
  ${BUMP_GLSL}
  const vec3 CRYSTALS = ${pointFor(CRYSTALS)};
  // How far a place is from a line on the ground.
  float awayFrom(vec2 spot, vec2 from, vec2 to) {
    vec2 way = to - from;
    return length(spot - from - way * clamp(dot(spot - from, way) / dot(way, way), 0.0, 1.0));
  }
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    vec4 share = vMark / 255.0;
    float away = distance(vPoint, cameraPosition);
    float nearBy = 1.0 - smoothstep(5.0, 28.0, away);
    vec3 face = normalize(vFace + vec3(0.0, 0.00001, 0.0));
    vec2 spot = vPoint.xz;
    vec2 wall = vec2(spot.x * 0.75 + spot.y * 0.66, vPoint.y);
    float steep = smoothstep(0.80, 0.58, face.y);
    // Steep ground is seen from the side it faces, or its grain would be drawn out.
    float sideways = smoothstep(0.35, 0.65, abs(face.x) / (abs(face.x) + abs(face.z) + 0.0001));
    float peat = texture2D(grainMap, spot / 3.7).r;
    float fine = texture2D(grainMap, spot.yx / 0.93 + 0.4).r;
    float wide = texture2D(grainMap, spot.yx / 19.0).r;
    float stone = mix(texture2D(grainMap, spot / 5.6).g, mix(texture2D(grainMap, vPoint.xy / 5.6).g, texture2D(grainMap, vPoint.zy / 5.6).g, sideways), steep);
    // Close up the stone has grit and small chips.
    stone = mix(stone, mix(texture2D(grainMap, spot / 1.3).g, mix(texture2D(grainMap, vPoint.xy / 1.3).g, texture2D(grainMap, vPoint.zy / 1.3).g, sideways), steep), 0.42 * nearBy);
    float broad = drift(spot / 13.0 + 4.0);
    float middle = drift(spot / 3.4 + 33.0);
    // Black peat with dead leaves and roots in it.
    vec3 colour = mix(vec3(0.016, 0.030, 0.036), vec3(0.072, 0.098, 0.104), smoothstep(0.15, 0.8, peat * 0.65 + wide * 0.35)) * (0.55 + 0.9 * broad);
    colour *= mix(1.0, 0.35 + 1.4 * fine, 0.75 * nearBy);
    // Dead sedge and moss over it, pale at the tips.
    float grown = smoothstep(0.30, 0.66, share.x * 0.75 + (middle - 0.5) * 0.9 + (peat - 0.5) * 0.5);
    float blades = texture2D(grainMap, spot * vec2(2.6, 0.5) + middle).b;
    vec3 sedge = mix(vec3(0.014, 0.034, 0.034), vec3(0.090, 0.140, 0.120), blades * (0.5 + 0.7 * fine)) * (0.6 + 0.9 * broad);
    colour = mix(colour, sedge, 0.85 * grown * (1.0 - 0.8 * steep));
    // Leaves and needles lie on the trodden path, a little paler.
    colour = mix(colour, vec3(0.090, 0.098, 0.092) * (0.2 + 1.5 * fine) * (0.5 + peat), 0.65 * share.z * smoothstep(0.3, 0.6, middle + 0.15));
    float rocky = smoothstep(0.34, 0.60, share.y + steep * 0.7 + (stone - 0.5) * 0.5);
    float stained = drift(wall * vec2(0.5, 0.14) + 9.0);
    vec3 rock = vec3(0.105, 0.140, 0.152) * (0.34 + 1.05 * stone) * (0.45 + 1.0 * stained);
    float crack = abs(noise(wall * vec2(0.45, 0.8) + 0.5 * middle) - 0.5);
    rock *= 1.0 - 0.6 * smoothstep(0.035, 0.0, crack) * smoothstep(0.35, 0.6, broad);
    colour = mix(colour, rock, rocky);
    // Far hills: old woods and bare rock in great patches, and gullies between.
    float remote = smoothstep(150.0, 420.0, length(spot - vec2(0.0, -39.0)));
    float folds = drift(vec2(spot.x + vPoint.y * 0.6, spot.y) / 47.0 + 21.0);
    float gullies = abs(drift(vec2(spot.x + spot.y * 0.3, vPoint.y * 0.5) / 26.0 + 60.0) - 0.5) * 2.0;
    colour = mix(colour, mix(vec3(0.020, 0.036, 0.042), vec3(0.082, 0.104, 0.114), smoothstep(0.36, 0.74, folds + 0.45 * steep)) * (0.6 + 0.8 * smoothstep(0.02, 0.35, gullies)) * (0.7 + 0.6 * wide), remote);
    float moss = smoothstep(0.5, 0.8, middle + 0.3 * (face.y - 0.6)) * rocky * (1.0 - remote);
    colour = mix(colour, vec3(0.030, 0.066, 0.048) * (0.3 + 1.5 * fine), 0.8 * moss);
    // Old snow lies on the shoulders of the mountain.
    colour = mix(colour, vec3(0.42, 0.48, 0.56), remote * smoothstep(170.0, 330.0, vPoint.y) * smoothstep(0.50, 0.66, folds + 0.3 * wide));
    // The bar: wet blue-black mud with ripples and flat dead leaves in it, dry and straw
    // pale in patches.
    float bar = min(min(awayFrom(spot, ${pointFor(BAR.line[0])}, ${pointFor(BAR.line[1])}), awayFrom(spot, ${pointFor(BAR.line[1])}, ${pointFor(BAR.line[2])})), awayFrom(spot, ${pointFor(BAR.line[2])}, ${pointFor(BAR.line[3])}));
    float muddy = smoothstep(9.0, 5.6, bar + 3.0 * (middle - 0.5));
    if (muddy > 0.0) {
      float ripple = 0.5 + 0.5 * sin(dot(spot, vec2(2.6, 4.2)) + 15.0 * middle + 6.0 * broad);
      float lumps = smoothstep(0.28, 0.72, peat * 0.72 + ripple * 0.09 + 0.45 * (fine - 0.35));
      vec3 mud = mix(vec3(0.018, 0.038, 0.052), vec3(0.125, 0.175, 0.205), lumps) * (0.6 + 0.8 * broad);
      mud = mix(mud, vec3(0.30, 0.33, 0.42) * (0.35 + 1.1 * fine), 0.5 * smoothstep(0.62, 0.80, fine * 0.7 + 0.5 * middle));
      mud = mix(mud, vec3(0.185, 0.165, 0.092) * (0.45 + 1.0 * fine), 0.62 * smoothstep(0.56, 0.68, middle * 0.75 + 0.35 * peat));
      colour = mix(colour, mud, muddy);
    }
    // The glade: light green fern and moss, and a breath of that in the wood round about.
    float glade = smoothstep(15.0, 5.0, length((spot - ${pointFor([GLADE.x, GLADE.z])}) * vec2(0.55, 1.0)) + 5.0 * (middle - 0.5));
    float ferny = max(glade, 0.40 * smoothstep(0.50, 0.68, broad) * smoothstep(6.0, 24.0, spot.y)) * (1.0 - rocky) * (1.0 - remote);
    colour = mix(colour, mix(vec3(0.016, 0.052, 0.040), vec3(0.100, 0.250, 0.150), blades * 0.5 + fine * 0.5), ferny);
    // Dark and wet by the water, whose line is ragged.
    float over = vPoint.y + 0.2 + (peat - 0.5) * 0.22 + (middle - 0.5) * 0.3;
    float wet = smoothstep(0.55, 0.05, over);
    colour *= 1.0 - (0.55 - 0.3 * muddy) * max(wet, 0.3 * forest.z);
    #ifdef HAS_BUMPS
    face = bumped(face, vPoint, mix(peat, stone, rocky), mix(0.06, 0.085, rocky) * (1.0 - smoothstep(14.0, 60.0, away)));
    #endif
    vec3 seen = colour * lightOn(face) * share.w * (0.74 + 0.5 * glade + 0.3 * muddy);
    // Pale light lies on the mud before the shard, and blue light round the crystals.
    float nearShard = distance(spot, ${pointFor([FRAGMENT.x + 1.6, FRAGMENT.z + 4])});
    vec3 toCrystals = vPoint - CRYSTALS;
    seen += colour * muddy * vec3(0.80, 0.86, 1.10) * 0.8 * smoothstep(15.0, 3.0, nearShard);
    seen += (colour + 0.02) * vec3(1.1, 1.4, 3.6) * exp(-0.085 * dot(toCrystals, toCrystals)) * (0.8 + 0.4 * noise(vec2(forest.x * 7.0, 2.0)));
    // Puddles and wet mud give back the pale sky at a low angle.
    vec3 toEye = normalize(cameraPosition - vPoint);
    float puddle = max(wet, (0.35 * share.z + 0.8 * forest.z) * smoothstep(0.52, 0.36, middle)) * (1.0 - rocky * 0.6);
    float low = pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0);
    seen += airColour(reflect(-toEye, vec3(0.0, 1.0, 0.0))) * puddle * low * 0.34 * share.w * (0.4 + peat);
    gl_FragColor = vec4(throughAir(seen, vPoint, cameraPosition), 1.0);
    ${END_GLSL}
  }
`;

// Makes the ground's material.
export function makeLandMaterial(THREE, uniforms, quality) {
  const defines = {};
  if (quality !== "low") {
    defines.HAS_BUMPS = 1;
  }
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, side: THREE.DoubleSide });
}

/* ------------------------------------------------------------------ */
/* Cards: twigs of needles, tufts of sedge, and whole trees far off      */
/* ------------------------------------------------------------------ */

// The needles and the sedge: near things, each a card with its own normal.
const CARD_FRAGMENT = `
  uniform sampler2D sprayMap;
  varying vec3 vPoint;
  varying vec3 vFace;
  varying vec2 vPlace;
  varying vec4 vMark;
  varying vec3 vPaint;
  varying float vShown;
  ${AIR_GLSL}
  ${BUMP_GLSL}
  ${DITHER_GLSL}
  ${CARD_CUT_GLSL}
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    if (vShown > 0.9 && (vShown - 0.9) * 10.0 > dither(gl_FragCoord.xy)) { discard; }
    float tone = 0.0;
    if (cutAt(sprayMap, vPlace, tone) < 0.42) { discard; }
    vec3 face = normalize(vFace + vec3(0.0, 0.00001, 0.0));
    vec3 colour = vPaint * (0.25 + 1.3 * tone) * (1.0 - 0.15 * forest.z);
    vec3 seen = colour * (lightOn(normalize(face * vec3(0.5, 1.0, 0.5) + vec3(0.0, 0.5, 0.0))));
    // Light from the Shard comes through them.
    seen += colour * shardLight * 0.22 * pow(max(0.0, dot(normalize(vPoint - cameraPosition), SHARD_WAY)), 3.0);
    gl_FragColor = vec4(throughAir(seen, vPoint, cameraPosition), 1.0);
    ${END_GLSL}
  }
`;

// Makes the material of cards round the eye.
export function makeCardMaterial(THREE, uniforms) {
  return new THREE.ShaderMaterial({ uniforms, defines: { IS_NEAR: 1 }, vertexShader: SOLID_VERTEX, fragmentShader: CARD_FRAGMENT, side: THREE.DoubleSide });
}

// Trees far off are pictures that turn to the eye. Each kind was drawn from four sides,
// and the one that faces the eye is shown, so that a tree is the same near and far.
// root: x, y, z, height. look: row of the atlas, turn, width share, tone.
const FAR_VERTEX = `
  attribute vec4 root;
  attribute vec4 look;
  uniform vec3 nearEye;
  uniform float nearReach;
  uniform vec3 forest;
  uniform float isMirror;
  uniform vec2 atlasGrid;
  varying vec3 vPoint;
  varying vec2 vPlace;
  varying float vTone;
  varying float vShown;
  varying float vUp;
  void main() {
    vec2 toEye = cameraPosition.xz - root.xz;
    float flat2 = max(0.01, length(toEye));
    toEye /= flat2;
    vec2 right = vec2(toEye.y, -toEye.x);
    float away = distance(root.xz, nearEye.xz) / nearReach;
    // The nearest of eight ways: four pictures, and the same seen in a glass.
    float turn = atan(toEye.x, toEye.y) - look.y;
    float eighth = mod(floor(turn / 0.785398 + 0.5), 8.0);
    float side = 1.0;
    if (eighth > 3.5) { eighth -= 4.0; side = -1.0; }
    float shown = 1.0;
    if (look.x < 90.0 && away < 0.89 && isMirror < 0.5) { shown = 0.0; }
    // Seen from high up a tree leans back, so that it isn't a thin line.
    float climb = clamp((cameraPosition.y - root.y - root.w * 0.5) / distance(cameraPosition, root.xyz), 0.0, 1.0);
    float lean = 0.55 * climb * climb;
    float sway = sin(forest.x * 0.8 + root.x * 0.3 + root.z * 0.2) * (0.004 + 0.022 * forest.y) * position.y * position.y;
    vec3 place = root.xyz;
    place.xz += right * (position.x * root.w * look.z + sway * root.w) * shown;
    place.xz -= toEye * position.y * root.w * lean * shown;
    place.y += position.y * root.w * shown - 0.12;
    float row = mod(look.x, 90.0);
    float column = eighth + 4.0 * mod(row, atlasGrid.x);
    float across = 0.5 + position.x * side * 0.985;
    vPlace = vec2((column + across) / (4.0 * atlasGrid.x), (floor(row / atlasGrid.x) + 1.0 - position.y * 0.985 - 0.006) / atlasGrid.y);
    vPoint = place;
    vTone = look.w;
    vUp = position.y;
    vShown = 9.0;
    if (look.x < 90.0 && isMirror < 0.5) { vShown = away; }
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;

const FAR_FRAGMENT = `
  uniform sampler2D atlasMap;
  varying vec3 vPoint;
  varying vec2 vPlace;
  varying float vTone;
  varying float vShown;
  varying float vUp;
  ${AIR_GLSL}
  ${DITHER_GLSL}
  ${CARD_CUT_GLSL}
  void main() {
    if (vPoint.y < mirrorFloor) { discard; }
    if (vShown < 1.0 && (vShown - 0.9) * 10.0 <= dither(gl_FragCoord.xy)) { discard; }
    float tone = 0.0;
    if (cutAt(atlasMap, vPlace, tone) < 0.40) { discard; }
    vec3 colour = vec3(0.034, 0.056, 0.064) * vTone * (0.35 + 1.1 * tone);
    vec3 seen = colour * (skyLight * (0.26 + 0.2 * vUp) + shardLight * 0.10);
    gl_FragColor = vec4(throughAir(seen, vPoint, cameraPosition), 1.0);
    ${END_GLSL}
  }
`;

// Makes the material of the far trees. `grid` is how many kinds a row of the atlas has,
// and how many rows.
export function makeFarMaterial(THREE, uniforms, grid) {
  const own = { isMirror: { value: 0 }, atlasGrid: { value: new THREE.Vector2(grid[0], grid[1]) } };
  return new THREE.ShaderMaterial({ uniforms: Object.assign(own, uniforms), vertexShader: FAR_VERTEX, fragmentShader: FAR_FRAGMENT, side: THREE.DoubleSide });
}
