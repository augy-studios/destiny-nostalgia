// Explore: how everything outside the Hall of Two Souls looks: the teal and
// yellow-green sky of the Dreaming City, the haze that lies in its valley,
// one low sun with one picture of its shadows, and the surfaces of shell,
// wall, rock and grass. It also holds the opening through which you look into
// the hall from close by.
//
// The scene ends in a film curve (the-vault-scene-glow.js). Colours here are
// measured in pictures of the real place, so each one is sent through that
// curve backwards and comes out as it was measured.

// The height of the sea of mist, and the direction the sunlight comes from.
export const MIST_HEIGHT = -150;
export const SUN = [-0.865, 0.45, 0.222];
// What is made of what: the `kind` of a look from the shaper.
export const KINDS = { shell: 0, trim: 1, rock: 2, bark: 3, growth: 4, wall: 5, glass: 6, grass: 7, deck: 8, cloth: 9, mountain: 10 };
// Where the black growth sits on the front of the Keep: [across, height, half
// width, half height], in metres.
export const GROWTH_PATCHES = [
  [-32, 76, 6, 22], [-28, 120, 7, 17], [-17, 140, 13, 9], [6, 162, 13, 12], [14, 142, 8, 15], [15, 124, 4, 10], [30, 98, 5, 14],
  [-43, 60, 11, 13], [-45, 22, 16, 9], [-29, 27, 7, 14], [32, 9, 30, 11], [42, 36, 12, 14], [-13, 204, 6, 17],
];
// The Keep is modelled for a tower of 220 metres and then drawn this much larger.
export const KEEP_SCALE = 1.13;
const SHADOW_SIZES = { high: 4096, medium: 2048, low: 1024 };
// The square the sun's picture covers: its middle and half its width, metres.
const SHADOW_MIDDLE = [0, -30, -50];
const SHADOW_HALF = 470;
// The room the opening shows, a little smaller than the hall's own cut, so that
// nothing beside its walls is ever seen.
const HALL = { radius: 23.3, bottom: 0.02, top: 16.1 };

const [SUN_X, SUN_Y, SUN_Z] = SUN;
// Where the sky is brightest, level with the ground.
const BRIGHT = [-0.95, -0.312];

// The sky, the haze and the way back through the film curve, for any shader.
const AIR_CODE = `
  uniform sampler2D uNoise;
  uniform float uSeconds;
  uniform float uAir;
  uniform vec2 uFrame;
  const vec3 SUN = vec3(${SUN_X.toFixed(4)}, ${SUN_Y.toFixed(4)}, ${SUN_Z.toFixed(4)});
  const vec2 BRIGHT = vec2(${BRIGHT.join(", ")});
  vec3 straight(vec3 colour) {
    return pow(colour, vec3(2.2));
  }
  // What the film curve turns into this colour again. The film also darkens the
  // corners of its picture for the dim hall; out here in the open that is undone.
  vec3 beforeFilm(vec3 colour) {
    vec3 wanted = clamp(colour, 0.0, 0.93);
    vec3 first = 2.43 * wanted - 2.51;
    vec3 second = 0.59 * wanted - 0.03;
    vec2 fromMiddle = gl_FragCoord.xy / uFrame - 0.5;
    return (-second - sqrt(max(second * second - first * 0.56 * wanted, 0.0))) / (2.0 * first) / (1.0 - dot(fromMiddle, fromMiddle) * 1.25);
  }
  // How near to the bright side of the sky a way over the ground points, from 0 to 1.
  float sunward(vec3 way) {
    return 0.5 + 0.5 * dot(normalize(way.xz + vec2(0.00001, 0.0)), BRIGHT);
  }
  // The colour of the air at the horizon in a direction.
  vec3 airColour(vec3 way) {
    float warm = pow(sunward(way), 3.6);
    return mix(vec3(0.375, 0.650, 0.645), vec3(0.80, 0.915, 0.69), warm);
  }
  // The sky without its clouds, from the horizon up.
  vec3 skyBands(vec3 way) {
    float high = degrees(asin(clamp(way.y, -1.0, 1.0)));
    float warm = pow(sunward(way), 5.0);
    vec3 lower = mix(vec3(0.355, 0.55, 0.56), vec3(0.75, 0.88, 0.69), warm);
    vec3 middle = mix(vec3(0.235, 0.232, 0.232), vec3(0.62, 0.67, 0.36), warm);
    vec3 upper = mix(vec3(0.066, 0.055, 0.046), vec3(0.46, 0.66, 0.55), warm);
    vec3 top = mix(vec3(0.038, 0.040, 0.030), vec3(0.20, 0.32, 0.27), warm);
    vec3 colour = mix(airColour(way), lower, smoothstep(0.0, 11.0, high));
    colour = mix(colour, middle, smoothstep(8.0, 22.0, high));
    colour = mix(colour, upper, smoothstep(17.0, 34.0, high));
    return mix(colour, top, smoothstep(30.0, 65.0, high));
  }
  // Thin air everywhere and thick air low in the valley, added up along the way.
  float airBetween(vec3 from, vec3 to) {
    float far = distance(from, to) * uAir;
    float low = max(from.y - ${MIST_HEIGHT.toFixed(1)}, 0.0) / 52.0;
    float high = max(to.y - ${MIST_HEIGHT.toFixed(1)}, 0.0) / 52.0;
    float rise = high - low;
    float share = exp(-low);
    if (abs(rise) > 0.001) {
      share = (exp(-low) - exp(-high)) / rise;
    }
    return far * (0.00040 + 0.0142 * share);
  }
  // The veil is how much of a place cloud hides besides the haze, from 0 to 1.
  vec3 throughAir(vec3 colour, vec3 place, float veil) {
    vec3 way = place - cameraPosition;
    float clear = exp(-airBetween(cameraPosition, place)) * (1.0 - veil);
    // Between the walls the air is teal; only right under the light it is yellow.
    vec3 air = mix(vec3(0.360, 0.645, 0.640), vec3(0.80, 0.915, 0.69), pow(sunward(way), 9.0));
    // What is far off melts into the sky behind it.
    air = mix(air, skyBands(normalize(way)), smoothstep(500.0, 1100.0, length(way)));
    // Close over the mist everything is whiter.
    float isVeiled = step(0.01, veil) * smoothstep(-0.12, -0.45, normalize(way).y);
    float low = smoothstep(mix(-108.0, 40.0, isVeiled), mix(${MIST_HEIGHT.toFixed(1)}, -115.0, isVeiled), place.y);
    vec3 mist = mix(vec3(0.58, 0.780, 0.77), vec3(0.72, 0.865, 0.76), pow(sunward(way), 2.0));
    air = mix(air, mix(vec3(0.70, 0.865, 0.835), mist, isVeiled), low * mix(0.6, 1.0, isVeiled));
    // Its edge on what stands in it is soft, and higher here than there.
    float tide = mix(-138.0, -106.0, texture2D(uNoise, place.xz * 0.0067 + vec2(uSeconds * 0.0009, place.y * 0.004)).g);
    clear *= mix(1.0, 1.0 - smoothstep(tide, ${(MIST_HEIGHT + 3).toFixed(1)}, place.y), 0.96);
    vec3 result = mix(straight(air), colour, clear);
    // The brightest spots level off, so that pale stone doesn't glare.
    vec3 over = max(result - 0.34, 0.0);
    vec3 level = min(result, vec3(0.34)) + 0.32 * (1.0 - exp(-over / 0.32));
    // Mist isn't stone: where cloud covers a slope it stays as bright as the sea of it.
    return mix(level, result, step(0.01, veil) * (1.0 - clear));
  }
`;

const SKY_FRAGMENT = `
  varying vec3 vWay;
  ${AIR_CODE}
  void main() {
    vec3 way = normalize(vWay);
    float high = degrees(asin(clamp(way.y, -1.0, 1.0)));
    float warm = pow(sunward(way), 3.6);
    vec3 low = airColour(way);
    vec3 colour = skyBands(way);
    // Laid on a level sheet, so that the streaks draw together far off.
    vec2 sheet = way.xz / (abs(way.y) + 0.22);
    vec2 drift = vec2(uSeconds * 0.0006, uSeconds * 0.0003);
    vec3 broad = texture2D(uNoise, sheet * vec2(0.055, 0.075) + drift).rgb;
    vec3 fine = texture2D(uNoise, sheet * vec2(0.17, 0.26) + broad.rg * 0.22 - drift).rgb;
    float wisp = smoothstep(0.42, 0.80, broad.r * 0.62 + fine.g * 0.42);
    float seen = smoothstep(2.0, 14.0, high);
    colour = mix(colour, colour * 0.62, smoothstep(0.5, 0.75, broad.g) * seen * 0.75);
    colour += mix(vec3(0.075, 0.115, 0.095), vec3(0.16, 0.17, 0.12), warm) * wisp * seen;
    // The green light over the Keep and the rust red beside it.
    float curtain = smoothstep(0.46, 0.76, broad.b * 0.35 + fine.r * 0.45 + broad.g * 0.25) * smoothstep(16.0, 40.0, high);
    colour += vec3(0.085, 0.125, 0.030) * curtain * curtain * (0.35 + 1.1 * fine.g);
    float rust = smoothstep(0.42, 0.7, broad.r) * smoothstep(9.0, 20.0, high) * smoothstep(44.0, 24.0, high) * (1.0 - warm);
    colour += vec3(0.040, 0.004, 0.006) * rust;
    // Below the horizon there is only mist.
    colour = mix(colour, mix(low, vec3(0.70, 0.865, 0.835), 0.5), smoothstep(0.5, -6.0, high));
    gl_FragColor = vec4(beforeFilm(straight(colour)), 1.0);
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

// The opening: whatever stands before the hall, seen from between the walls, is left out.
const OPENING_CODE = `
  uniform float uOpen;
  uniform vec3 uEye;
  bool isInOpening(vec3 place) {
    if (uOpen < 0.004) {
      return false;
    }
    vec3 way = place - uEye;
    float across = dot(way.xz, way.xz);
    float along = dot(uEye.xz, way.xz);
    float square = dot(uEye.xz, uEye.xz);
    // The edge is torn where the ray meets the round, so that surfaces one behind
    // the other all end at the same line.
    float met = (-along - sqrt(max(0.0, along * along - across * (square - ${(HALL.radius ** 2).toFixed(1)})))) / max(across, 0.000001);
    vec3 there = uEye + way * met;
    float ragged = 0.92 + 0.08 * texture2D(uNoise, vec2(atan(there.x, there.z) * 1.1, there.y * 0.03)).g;
    float radius = ${HALL.radius.toFixed(1)} * uOpen * ragged;
    float middle = ${((HALL.top + HALL.bottom) / 2).toFixed(2)};
    float halfHigh = ${((HALL.top - HALL.bottom) / 2).toFixed(2)} * uOpen * ragged;
    // Where the ray through this place meets the round room.
    float inside = along * along - across * (square - radius * radius);
    float start = 0.0;
    float end = 100000.0;
    if (across > 0.000001) {
      if (inside < 0.0) {
        return false;
      }
      start = (-along - sqrt(inside)) / across;
      end = (-along + sqrt(inside)) / across;
    }
    float rise = way.y;
    if (abs(rise) < 0.0001) {
      rise = 0.0001;
    }
    float one = (middle - halfHigh - uEye.y) / rise;
    float other = (middle + halfHigh - uEye.y) / rise;
    start = max(start, min(one, other));
    end = min(end, max(one, other));
    return start < end && end > 0.0 && start > 0.985;
  }
`;

const SURFACE_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vFront;
  varying vec3 vColour;
  varying float vKind;
  uniform sampler2D uSunDepth;
  uniform vec3 uSunRight;
  uniform vec3 uSunUp;
  const float KEEP_SCALE = ${KEEP_SCALE.toFixed(3)};
  uniform vec4 uPatches[${GROWTH_PATCHES.length}];
  ${AIR_CODE}
  ${OPENING_CODE}
  bool isKind(float kind) {
    return abs(vKind - kind) < 0.5;
  }
  // The noise laid on from three sides.
  vec3 worn(vec3 place, vec3 front) {
    vec3 share = pow(abs(front), vec3(3.0));
    share /= share.x + share.y + share.z;
    return texture2D(uNoise, place.zy, 1.0).rgb * share.x + texture2D(uNoise, place.xz, 1.0).rgb * share.y + texture2D(uNoise, place.xy, 1.0).rgb * share.z;
  }
  // The patches of black growth on the front of the Keep: how thick it is there.
  float grownOver(vec3 place, vec3 middle, vec3 close, float ahead) {
    // None at the back, on the nose or on the gatehouse.
    if (place.z < -14.0 || (abs(place.x) < 19.6 && place.z > 41.0 && place.y < 82.0)) {
      return 0.0;
    }
    float nearest = 9.0;
    // It thins out in rags towards the sides of the tower.
    float aside = 1.1 * smoothstep(0.42, 0.08, ahead);
    for (int index = 0; index < ${GROWTH_PATCHES.length}; index++) {
      vec4 patchHere = uPatches[index];
      nearest = min(nearest, length(((place.xy + vec2(0.0, 3.0)) / KEEP_SCALE - vec2(0.0, 3.0) - patchHere.xy) / patchHere.zw));
    }
    return smoothstep(0.02, 0.07, 1.0 - nearest - aside + (middle.r - 0.5) * 0.9 + (close.g - 0.5) * 0.5);
  }
  float line(float value, float wide) {
    float soft = fwidth(value) + 0.001;
    return 1.0 - smoothstep(wide, wide + soft, abs(value));
  }
  // How much of the sun gets here. Where it only grazes a surface the place is
  // lifted further off, or the coarse shadow picture would speckle it.
  float sunReaching(vec3 place, vec3 front, float facing) {
    float slack = 0.9 + 2.2 * (1.0 - min(facing, 1.0));
    vec3 beside = place + front * slack - vec3(${SHADOW_MIDDLE.map((value) => { return value.toFixed(1); }).join(", ")});
    vec2 spot = vec2(dot(beside, uSunRight), dot(beside, uSunUp)) / ${SHADOW_HALF.toFixed(1)};
    if (max(abs(spot.x), abs(spot.y)) > 0.99) {
      return 1.0;
    }
    float height = dot(beside, SUN);
    float light = 0.0;
    float turn = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) * 6.283;
    for (int index = 0; index < SUN_TAPS; index++) {
      float angle = turn + float(index) * 2.4;
      vec2 offset = vec2(cos(angle), sin(angle)) * sqrt((float(index) + 0.5) / float(SUN_TAPS)) * 0.0016;
      light += step(texture2D(uSunDepth, spot * 0.5 + 0.5 + offset).r - 0.4 - slack * 0.6, height);
    }
    return light / float(SUN_TAPS);
  }
  // The bridge: long eight-sided panes and diamonds, set in pale stone.
  vec3 deck(vec3 place, vec3 close) {
    vec2 spot = vec2(place.x, mod(place.z, 17.0) - 8.5);
    float pane = max(abs(spot.x) - 2.15, max(abs(spot.y) - 4.6, (abs(spot.x) + abs(spot.y) - 5.2) * 0.75));
    vec2 other = vec2(place.x, mod(place.z + 8.5, 17.0) - 8.5);
    float diamond = abs(other.x) * 0.62 + abs(other.y) - 2.35;
    vec2 edge = vec2(abs(place.x) - 7.0, mod(place.z + 8.5, 17.0) - 8.5);
    float scallop = 4.4 - length(edge * vec2(1.35, 0.62));
    float dark = min(pane, diamond);
    vec3 pale = vec3(0.60, 0.68, 0.66) * (0.72 + 0.5 * close.r);
    vec3 blue = vec3(0.17, 0.31, 0.33) * (0.5 + close.g);
    vec3 colour = mix(blue, pale, smoothstep(-0.03, 0.05, dark));
    colour = mix(colour, vec3(0.40, 0.52, 0.52) * (0.6 + 0.6 * close.g), smoothstep(-0.05, 0.05, scallop) * smoothstep(0.0, 0.1, dark));
    colour *= 1.0 - 0.45 * max(line(dark - 0.22, 0.05), line(scallop, 0.05));
    return colour;
  }
  void main() {
    // What reaches down through the mist would show as hollow outlines from below.
    if (vPlace.y < ${(MIST_HEIGHT + 0.3).toFixed(1)} || isInOpening(vPlace)) {
      discard;
    }
    vec3 front = normalize(vFront + vec3(0.0, 0.00001, 0.0));
    if (!gl_FrontFacing) {
      front = -front;
    }
    vec3 broad = worn(vPlace * 0.013, front);
    vec3 middle = worn(vPlace * 0.075 + 0.3, front);
    vec3 close = worn(vPlace * 0.52 + 0.6, front);
    vec3 colour = vColour;
    float gloss = 0.0;
    float height = 0.0;
    float strength = 1.0;
    // Big folds: how much more of the sun they catch than a flat face would.
    float relief = 1.0;
    float veil = 0.0;
    // The gatehouse stands in the light wherever its sides face.
    float cream = 0.0;
    float shade = 1.0;
    if (isKind(0.0)) {
      cream = step(1.0, vColour.r);
      shade = 1.0 - 0.5 * smoothstep(0.0, 0.7, front.x) * (1.0 - cream);
      // Shell: smooth pale plates, clouded and streaked where the wet runs down.
      vec3 streak = worn(vPlace * vec3(0.22, 0.012, 0.22), front);
      float vein = 1.0 - smoothstep(0.0, 0.03, abs(middle.g - 0.5 + (close.r - 0.5) * 0.1));
      colour *= (0.80 + 0.26 * middle.r + 0.10 * (close.g - 0.5)) * vec3(0.70, 0.76, 0.77);
      colour *= 1.0 - vein * 0.10 - smoothstep(0.52, 0.85, streak.r) * 0.24;
      colour = mix(colour, colour * vec3(0.55, 0.62, 0.64), smoothstep(0.55, 0.8, broad.r * 0.7 + middle.b * 0.3) * 0.55);
      gloss = 0.55;
      height = close.g * 0.006 - vein * 0.004;
      float grown = grownOver(vPlace, middle, close, front.z);
      vec3 clump = worn(vPlace.yxz * 0.87 + 0.4, front.yxz);
      colour = mix(colour, vec3(0.014, 0.016, 0.018) * (0.2 + 2.6 * clump.g * (0.4 + close.r)) * (0.5 + middle.g), grown);
      gloss *= 1.0 - grown;
      height += grown * close.g * 0.25;
    } else if (isKind(1.0)) {
      colour *= 0.65 + 0.7 * close.r;
      gloss = 0.5;
      height = close.b * 0.004;
    } else if (isKind(2.0)) {
      // Rock split into tall columns, with cracks, ledges, and moss on what faces up.
      vec3 tall = worn(vPlace * vec3(0.060, 0.010, 0.060) + 0.17, front);
      vec3 split = worn(vPlace * vec3(0.23, 0.045, 0.23) + 0.7, front);
      vec3 grain = worn(vPlace * vec3(1.3, 0.5, 1.3), front);
      // From far off the small pattern would repeat for all to see: larger ones take over.
      float remote = smoothstep(90.0, 420.0, distance(vPlace, cameraPosition));
      vec3 large = worn(vPlace * vec3(0.0137, 0.0052, 0.0137) + 0.41, front);
      vec3 huge = worn(vPlace.zyx * vec3(0.0041, 0.0033, 0.0041) + 0.13, front.zyx);
      tall = mix(tall, large, remote * 0.85);
      split = mix(split, large.gbr, remote * 0.7);
      colour *= 0.72 + 0.56 * huge.g;
      shade = 0.74;
      float crack = 1.0 - smoothstep(0.0, 0.05, abs(split.g - 0.5 + (close.g - 0.5) * 0.25));
      float rift = 1.0 - smoothstep(0.0, 0.05, abs(tall.r - 0.5 + (split.b - 0.5) * 0.12));
      colour *= 0.42 + 0.62 * split.r + 0.50 * close.r * grain.g;
      // Close by there is a finer grain in it.
      float beside = smoothstep(26.0, 4.0, distance(vPlace, cameraPosition));
      vec3 grit = worn(vPlace * vec3(3.7, 2.9, 3.7) + 0.2, front);
      colour *= 1.0 + beside * (grit.g - 0.5) * 0.75;
      colour *= 1.0 - crack * 0.42 - rift * 0.45;
      colour = mix(colour, colour * vec3(0.62, 0.74, 0.76), smoothstep(0.45, 0.7, broad.g) * 0.6);
      float moss = smoothstep(0.62, 0.95, front.y + (middle.g - 0.5) * 1.3) * smoothstep(60.0, 20.0, vPlace.y);
      colour = mix(colour, vec3(0.20, 0.215, 0.055) * (0.45 + 0.9 * close.g), moss * 0.88);
      vec3 sunny = vPlace + (SUN - front * dot(SUN, front)) * 1.7;
      float fold = tall.r * 2.0 + split.g - worn(sunny * vec3(0.060, 0.010, 0.060) + 0.17, front).r * 2.0 - worn(sunny * vec3(0.23, 0.045, 0.23) + 0.7, front).g;
      relief = clamp(1.0 + mix(fold, (large.r + huge.r - 1.0) * 1.2, remote) * 2.4, 0.12, 1.9);
      height = split.g * 0.2 + close.r * 0.10 + grit.g * 0.035 * beside;
      strength = 0.35;
    } else if (isKind(10.0)) {
      // The mountains: dark rock with paler, greener slopes.
      vec3 slope = worn(vPlace * vec3(0.0042, 0.0019, 0.0042), front);
      vec3 crag = worn(vPlace * vec3(0.019, 0.007, 0.019) + 0.4, front);
      colour *= 0.35 + 0.75 * slope.r + 0.8 * crag.r * crag.g;
      colour = mix(colour, vec3(0.30, 0.44, 0.42) * (0.5 + 0.7 * crag.g), smoothstep(0.52, 0.72, slope.g * 0.6 + crag.b * 0.2 + front.y * 0.25) * 0.75);
      vec3 sunny = vPlace + (SUN - front * dot(SUN, front)) * 9.0;
      float fold = crag.r - worn(sunny * vec3(0.019, 0.007, 0.019) + 0.4, front).r + (slope.r - worn(sunny * vec3(0.0042, 0.0019, 0.0042), front).r) * 2.0;
      relief = clamp(0.55 + fold * 3.2, 0.03, 1.6);
      colour *= 0.50;
      // Cloud lies against their feet and drags across their slopes.
      veil = 1.0 - smoothstep(-40.0, 330.0, vPlace.y + (slope.g - 0.5) * 420.0);
      veil = max(veil * 0.86, 1.0 - smoothstep(-138.0, -60.0, vPlace.y + (crag.g - 0.5) * 70.0));
    } else if (isKind(3.0)) {
      vec3 ridge = worn(vPlace * vec3(1.4, 0.2, 1.4), front);
      colour *= 0.4 + 1.1 * ridge.r;
      height = ridge.r * 0.08;
    } else if (isKind(4.0)) {
      colour *= 0.4 + 1.2 * close.r * close.g;
      height = close.g * 0.12;
    } else if (isKind(5.0)) {
      // The city's walls: huge plain faces, blotched, with rain stains under every edge.
      vec3 streak = worn(vPlace * vec3(0.11, 0.008, 0.11), front);
      // The larger clouds and stains, which are all that shows from far off.
      vec3 cloud = worn(vPlace.zyx * vec3(0.0047, 0.0061, 0.0047) + 0.27, front.zyx);
      vec3 wide = worn(vPlace * vec3(0.019, 0.0036, 0.019) + 0.55, front);
      float remote = smoothstep(90.0, 420.0, distance(vPlace, cameraPosition));
      streak = mix(streak, wide, remote * 0.8);
      colour *= 0.50 + mix(0.42 * middle.r, 0.21, remote * 0.6) + 0.26 * broad.g + 0.14 * (close.g - 0.5) + 0.42 * (cloud.g - 0.3);
      colour = mix(colour, colour * vec3(0.50, 0.62, 0.62), smoothstep(0.48, 0.75, streak.g) * 0.65);
      float course = line(fract(vPlace.y / 5.2) - 0.5, 0.004) * smoothstep(0.35, 0.6, middle.b);
      float upright = 1.0 - smoothstep(0.5, 0.9, abs(front.y));
      colour *= 1.0 - course * 0.22 * upright;
      colour = mix(colour, vec3(0.16, 0.20, 0.08), smoothstep(0.52, 0.72, close.r * 0.5 + middle.g * 0.6) * smoothstep(0.5, 0.95, front.y) * 0.7);
      gloss = 0.12;
      height = close.g * 0.03 + middle.r * 0.10 - course * 0.05;
    } else if (isKind(6.0)) {
      // Glass: dark, clouded with blue, and it mirrors the bright side of the sky.
      colour = mix(colour, vec3(0.10, 0.24, 0.30), smoothstep(0.45, 0.75, middle.r) * 0.8);
      colour *= 0.6 + 0.8 * close.g;
      gloss = 1.0;
    } else if (isKind(7.0)) {
      // Far off only the large patches count, or the small ones would show as squares.
      float remote = smoothstep(40.0, 190.0, distance(vPlace, cameraPosition));
      vec3 cloud = worn(vPlace.zyx * 0.0053 + 0.21, front.zyx);
      middle = mix(middle, broad * 0.5 + cloud * 0.5, remote);
      close = mix(close, cloud.brg, remote * 0.8);
      colour *= (0.5 + 0.6 * middle.r + 0.5 * close.g) * (0.62 + 0.76 * cloud.r);
      colour = mix(colour, vec3(0.42, 0.39, 0.25) * (0.6 + 0.6 * close.r), smoothstep(0.52, 0.68, middle.g * 0.6 + cloud.b * 0.4) * 0.55);
      // Where it is steep the rock comes through.
      vec3 split = worn(vPlace * vec3(0.0137, 0.0095, 0.0137) + 0.7, front) * 0.6 + worn(vPlace.zyx * vec3(0.083, 0.029, 0.083) + 0.2, front.zyx) * 0.4;
      colour = mix(vec3(0.36, 0.28, 0.19) * (0.35 + 0.9 * split.r), colour, smoothstep(0.62, 0.86, front.y + (middle.b - 0.5) * 0.3));
      height = close.g * 0.2 + middle.r * 0.4;
    } else if (isKind(8.0)) {
      if (front.y > 0.7) {
        colour = deck(vPlace, close) * (0.85 + 0.3 * middle.r);
      }
      gloss = 0.4;
      height = close.g * 0.01;
    }
    // The bumps, from how the height changes across the picture.
    vec3 acrossX = dFdx(vPlace);
    vec3 acrossY = dFdy(vPlace);
    vec3 sideX = cross(acrossY, front);
    vec3 sideY = cross(front, acrossX);
    float area = dot(acrossX, sideX);
    vec3 slope = sign(area) * (dFdx(height) * sideX + dFdy(height) * sideY);
    // Far off they are smaller than a dot of the picture and only flicker.
    float eyeFar = distance(vPlace, cameraPosition);
    slope *= strength / (1.0 + eyeFar * 0.03);
    // No bump is steeper than this, or the edge of a crack would turn to black dots.
    slope *= min(1.0, abs(area) * 0.9 / max(length(slope), 0.0000001));
    front = normalize(max(abs(area), 0.000000000001) * front - slope);
    float sun = 0.0;
    float facing = dot(front, SUN);
    if (facing > 0.0) {
      vec3 smoothFront = normalize(vFront);
      smoothFront *= sign(dot(smoothFront, front) + 0.0001);
      sun = sunReaching(vPlace, smoothFront, max(dot(smoothFront, SUN), 0.0)) * facing * relief;
    }
    vec3 toEye = normalize(cameraPosition - vPlace);
    vec3 fromSky = mix(vec3(0.115, 0.170, 0.175), vec3(0.235, 0.330, 0.345), 0.5 + 0.5 * front.y);
    fromSky += vec3(0.075, 0.095, 0.060) * max(-front.x, 0.0);
    sun = max(sun, cream * (0.62 + 0.2 * front.y));
    vec3 result = colour * (fromSky * 0.92 * shade + vec3(1.42, 1.44, 1.12) * sun);
    if (gloss > 0.0) {
      float grazing = pow(1.0 - clamp(dot(front, toEye), 0.0, 1.0), 4.0);
      vec3 mirrored = reflect(-toEye, front);
      vec3 sky = straight(airColour(mirrored)) * smoothstep(-0.25, 0.35, mirrored.y) * mix(1.0, 0.35, smoothstep(0.3, 0.9, mirrored.y));
      result += sky * gloss * (0.05 + 0.45 * grazing);
      float glint = pow(max(dot(front, normalize(SUN + toEye)), 0.0), 60.0);
      result += vec3(1.0, 0.95, 0.8) * glint * gloss * 0.45 * step(0.001, sun);
    }
    gl_FragColor = vec4(beforeFilm(throughAir(result, vPlace, veil)), 1.0);
  }
`;

// Mist on level sheets. The lowest is solid; the ones over it are only wisps.
const MIST_VERTEX = `
  varying vec3 vPlace;
  void main() {
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;
const MIST_FRAGMENT = `
  varying vec3 vPlace;
  uniform float uShare;
  uniform float uSeed;
  // Its middle on the map and how far it reaches: x, z, metres.
  uniform vec3 uBank;
  ${AIR_CODE}
  void main() {
    vec2 drift = vec2(uSeconds * 0.0011, -uSeconds * 0.0005);
    vec3 broad = texture2D(uNoise, vPlace.xz * vec2(0.00075, 0.00125) + uSeed + drift * 0.4).rgb;
    vec3 fine = texture2D(uNoise, vPlace.xz * vec2(0.0022, 0.0061) + broad.rg * 0.35 + drift).rgb;
    float heap = broad.r * 0.65 + fine.g * 0.45;
    vec3 way = vPlace - cameraPosition;
    float far = length(way);
    // From far over it the same clouds would lie in rows: broader ones take over.
    vec3 vast = texture2D(uNoise, vPlace.zx * vec2(0.000083, 0.000121) + uSeed + 0.37).rgb;
    heap = mix(heap, vast.r * 0.7 + vast.g * 0.35, smoothstep(700.0, 2600.0, far) * 0.88);
    vec3 pale = mix(vec3(0.70, 0.87, 0.85), vec3(0.84, 0.93, 0.80), pow(sunward(way), 2.0));
    vec3 colour = mix(vec3(0.565, 0.765, 0.765), pale, smoothstep(0.28, 0.72, heap));
    colour = mix(colour, airColour(way), 1.0 - exp(-far * uAir / 1500.0));
    float share = 1.0;
    if (uShare < 1.0) {
      share = uShare * smoothstep(0.50 - uShare * uShare * 0.24, 0.74 - uShare * uShare * 0.22, heap);
      // Nothing of a sheet is seen edge on, from very near or at its rim.
      share *= smoothstep(0.015, 0.14, abs(way.y) / far) * smoothstep(5.0, 60.0, far) * smoothstep(uBank.z * 0.96, uBank.z * 0.55, length(vPlace.xz - uBank.xy));
      // Nor does it cut a line across the cliff: there the haze does its work.
      share *= mix(1.0, smoothstep(62.0, 150.0, length((vPlace.xz - vec2(8.0, 96.0)) * vec2(0.6, 1.0))), step(1000.0, uBank.z));
    }
    gl_FragColor = vec4(beforeFilm(straight(colour)), share);
  }
`;

// Leaves on small cards, cut out of a painted sheet: its left half is needles.
const LEAF_VERTEX = `
  attribute vec3 aTint;
  varying vec3 vPlace;
  varying vec3 vTint;
  varying vec2 vUv;
  varying float vUp;
  uniform float uSeconds;
  void main() {
    vec4 place = instanceMatrix * vec4(position, 1.0);
    place.xz += 0.05 * vec2(sin(uSeconds * 0.9 + place.x), cos(uSeconds * 0.7 + place.z)) * uv.y;
    vPlace = place.xyz;
    vUp = abs((mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)).y);
    vTint = aTint;
    vUv = vec2(uv.x * 0.5, uv.y);
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;
const LEAF_FRAGMENT = `
  varying vec3 vPlace;
  varying vec3 vTint;
  varying vec2 vUv;
  varying float vUp;
  uniform sampler2D uPicture;
  ${AIR_CODE}
  ${OPENING_CODE}
  void main() {
    vec4 paint = texture2D(uPicture, vUv);
    if (paint.a < 0.28 || isInOpening(vPlace)) {
      discard;
    }
    float patches = texture2D(uNoise, vPlace.xz * 0.13 + vPlace.y * 0.21).g;
    vec3 result = vTint * (0.45 + 0.75 * paint.r) * (vec3(0.17, 0.225, 0.22) + vec3(1.0, 0.93, 0.74) * smoothstep(0.32, 0.66, patches) * (0.45 + 0.4 * vUp));
    gl_FragColor = vec4(beforeFilm(throughAir(result, vPlace, 0.0)), 1.0);
  }
`;

const SHADOW_FRAGMENT = `
  varying float vHeight;
  void main() {
    gl_FragColor = vec4(vHeight, 0.0, 0.0, 1.0);
  }
`;

// Two directions square to the sunlight and to each other.
function sunFrame(THREE) {
  const toSun = new THREE.Vector3(...SUN).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
  const up = toSun.clone().cross(right).normalize();
  return { toSun, right, up };
}

// Makes the materials of the outside. `noise` is the hall's own noise picture.
// Returns { material, sky, makeLeaves(spots, picture), makeMist(share, seed, [x, z, reach]), uniforms, castShadows(renderer, meshes),
// dispose() }.
export function createLook(THREE, { noise, quality }) {
  const { toSun, right, up } = sunFrame(THREE);
  const size = SHADOW_SIZES[quality];
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
  const uniforms = {
    uNoise: { value: noise },
    uSeconds: { value: 0 },
    // 1 near the map; less from far off, so that it stays as clear as from its edge.
    uAir: { value: 1 },
    // The size of the picture in device pixels.
    uFrame: { value: new THREE.Vector2(1, 1) },
    uOpen: { value: 0 },
    uEye: { value: new THREE.Vector3() },
    uSunDepth: { value: target.texture },
    uSunRight: { value: right },
    uSunUp: { value: up },
    uPatches: { value: GROWTH_PATCHES.flat() },
  };
  const defines = { SUN_TAPS: { high: 8, medium: 5, low: 2 }[quality] };
  const material = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT, side: THREE.DoubleSide });
  const sky = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: SKY_FRAGMENT,
  });
  return {
    uniforms,
    material,
    sky,
    // Many leaf cards in one mesh. Each spot is { at, size, turn, colour }.
    makeLeaves(spots, picture) {
      const geometry = new THREE.PlaneGeometry(1, 1);
      geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((spot) => { return spot.colour; })), 3));
      const leafMaterial = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uPicture: { value: picture } }, vertexShader: LEAF_VERTEX, fragmentShader: LEAF_FRAGMENT, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(geometry, leafMaterial, spots.length);
      const matrix = new THREE.Matrix4();
      const turned = new THREE.Quaternion();
      const euler = new THREE.Euler();
      spots.forEach((spot, index) => {
        turned.setFromEuler(euler.set(...spot.turn, "YXZ"));
        matrix.compose(new THREE.Vector3(...spot.at), turned, new THREE.Vector3(spot.size, spot.size, spot.size));
        mesh.setMatrixAt(index, matrix);
      });
      mesh.frustumCulled = false;
      return mesh;
    },
    makeMist(share, seed, [middleX, middleZ, reach]) {
      const settings = { uniforms: { ...uniforms, uShare: { value: share }, uSeed: { value: seed }, uBank: { value: new THREE.Vector3(middleX, middleZ, reach) } }, vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, side: THREE.DoubleSide };
      if (share < 1) {
        settings.transparent = true;
        settings.depthWrite = false;
      }
      return new THREE.ShaderMaterial(settings);
    },
    // Draws the shadows of these meshes as the sun sees them, once.
    castShadows(renderer, meshes) {
      const row = (vector) => { return `vec3(${vector.x.toFixed(6)}, ${vector.y.toFixed(6)}, ${vector.z.toFixed(6)})`; };
      const shadow = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        vertexShader: `
          varying float vHeight;
          void main() {
            vec3 beside = (modelMatrix * vec4(position, 1.0)).xyz - vec3(${SHADOW_MIDDLE.join(".0, ")}.0);
            vHeight = dot(beside, ${row(toSun)});
            gl_Position = vec4(dot(beside, ${row(right)}) / ${SHADOW_HALF}.0, dot(beside, ${row(up)}) / ${SHADOW_HALF}.0, -vHeight / 900.0, 1.0);
          }
        `,
        fragmentShader: SHADOW_FRAGMENT,
      });
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(-2000, 0, 0);
      for (const mesh of meshes) {
        const copy = new THREE.Mesh(mesh.geometry, shadow);
        copy.frustumCulled = false;
        scene.add(copy);
      }
      renderer.setRenderTarget(target);
      renderer.render(scene, new THREE.PerspectiveCamera());
      renderer.setRenderTarget(null);
      shadow.dispose();
    },
    dispose() {
      target.dispose();
    },
  };
}
