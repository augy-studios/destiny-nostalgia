// Explore, Restricted: how everything outside the lab is coloured. One shader
// for the land, the ice and the building, one for the sky with Jupiter, one for
// the falling snow and one for the gleam of the lamps. The colours were measured
// in the pictures of the raid's own place on Europa (refs 01 to 08).
import { HALL_AT } from "./crypt-security-plan.js";

// What the first number of `trait` means, so that one material does it all.
export const SURFACES = {
  snow: 0, ice: 1, root: 2, wall: 3, roof: 4, metal: 5, panel: 6, deck: 7, mesh: 8, paint: 9, cloth: 10, banner: 11, icicle: 12, lamp: 14, pipe: 15, ribbed: 16, mass: 17, section: 18,
};
// The cold light comes from the valley side, low, for every surface.
export const SUN = [0.812, 0.537, -0.228];
// The one orange lamp under the eave of the porch, and the red one on the tower.
export const LAMP = [1.6, 7.3, -33.6];
export const RED_LAMP = [-24.4, 14.6, -83];
// The building is cut at this height when you look into it from above.
export const CUT_HIGH = 3.87;
// Only the part round the hall opens: from here on to the west.
export const CUT_EAST = HALL_AT.x + 38;
// Jupiter: where it stands in the sky, and how wide it is there.
const JUPITER = [0.708, 0.479, 0.519];
const JUPITER_WIDE = 0.31;

// The pale blue air of a snowstorm, after Bungie's pictures of the storms on Europa.
export const STORM_AIR = [0.078, 0.087, 0.150];

const NOISE = `
  float hashOf(vec3 place) {
    place = fract(place * vec3(0.1031, 0.1030, 0.0973));
    place += dot(place, place.yxz + 33.33);
    return fract((place.x + place.y) * place.z);
  }
  float noiseOf(vec3 place) {
    vec3 cell = floor(place);
    vec3 part = fract(place);
    part = part * part * (3.0 - 2.0 * part);
    vec4 low = vec4(hashOf(cell), hashOf(cell + vec3(1.0, 0.0, 0.0)), hashOf(cell + vec3(0.0, 1.0, 0.0)), hashOf(cell + vec3(1.0, 1.0, 0.0)));
    vec4 high = vec4(hashOf(cell + vec3(0.0, 0.0, 1.0)), hashOf(cell + vec3(1.0, 0.0, 1.0)), hashOf(cell + vec3(0.0, 1.0, 1.0)), hashOf(cell + vec3(1.0, 1.0, 1.0)));
    vec4 both = mix(low, high, part.z);
    vec2 across = mix(both.xz, both.yw, part.x);
    return mix(across.x, across.y, part.y);
  }
`;

// The colour of the air a way off, without stars or Jupiter: far land melts
// into it. Then the haze that the lamps light up along a line of sight.
const AIR = `
  // The snowstorm (crypt-security-storm.js): how thick the air is with snow and how
  // much of it streams along, both 0 on a calm night.
  uniform float uSnowfall;
  uniform float uSnowBlow;
  uniform vec2 uSnowDrift;
  const vec3 LAMP = vec3(${LAMP.join(", ")});
  const vec3 RED_LAMP = vec3(${RED_LAMP.join(", ")});
  vec3 airTowards(vec3 way) {
    float up = way.y;
    vec3 low = vec3(0.036, 0.051, 0.090);
    vec3 high = vec3(0.0095, 0.0118, 0.0190);
    vec3 colour = mix(low, high, pow(clamp(up * 1.25, 0.0, 1.0), 0.6));
    colour = mix(colour, vec3(0.016, 0.021, 0.050), smoothstep(0.0, -0.55, up));
    float valley = max(dot(normalize(vec3(way.x, 0.001, way.z)), vec3(0.96, 0.0, 0.28)), 0.0);
    colour = colour * (0.72 + 0.62 * valley) + vec3(0.007, 0.004, 0.005) * exp(-abs(up) * 3.0);
    // Falling snow takes the dark out of the sky, and it looks the same all round.
    return mix(colour, vec3(${STORM_AIR.join(", ")}) * (0.95 - 0.22 * up), smoothstep(0.0, 0.85, uSnowfall));
  }
  // How much a lamp glows through the air between the eye and \`far\` metres on.
  uniform vec3 uEye;
  float gleamOf(vec3 lamp, vec3 way, float far) {
    vec3 toLamp = lamp - uEye;
    float along = dot(toLamp, way);
    float aside = sqrt(max(dot(toLamp, toLamp) - along * along, 0.0) + 0.9);
    // It dies away to the sides, so that the night keeps its own colour.
    return (atan((far - along) / aside) + atan(along / aside)) / aside * exp(-aside * (0.07 - 0.022 * uSnowfall));
  }
  vec3 lampHaze(vec3 way, float far) {
    float porch = gleamOf(LAMP, way, far);
    return (vec3(1.0, 0.22, 0.07) * porch * 0.17 + vec3(1.0, 0.09, 0.03) * gleamOf(RED_LAMP, way, far) * 0.10) * uGleam * (1.0 + 0.7 * uSnowfall);
  }
`;

// Without a finishing pass (the low level) a shader develops its own colours,
// by the same sums as the lab's.
const FINISH = `
  vec3 finishOf(vec3 colour) {
    #ifdef STRAIGHT
      colour = max(colour - 0.0015, 0.0);
      colour = max(mix(vec3(dot(colour, vec3(0.25, 0.6, 0.15))), colour, 1.14), 0.0);
      colour = (colour * (2.51 * colour + 0.03)) / (colour * (2.43 * colour + 0.59) + 0.14);
      return pow(clamp(colour, 0.0, 1.0), vec3(1.0 / 2.2));
    #else
      return colour;
    #endif
  }
`;

const SURFACE_VERTEX = `
  attribute vec3 tint;
  attribute vec4 trait;
  attribute vec3 light;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec4 vTrait;
  varying vec3 vLight;
  void main() {
    vPlace = position;
    vNormal = normal;
    vTint = tint;
    vTrait = trait;
    vLight = light;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SURFACE_FRAGMENT = `
  uniform float uAir;
  uniform float uGleam;
  uniform float uOpen;
  const float CUT_HIGH = ${CUT_HIGH.toFixed(2)};
  const float CUT_EAST = ${CUT_EAST.toFixed(2)};
  uniform float uIsUnder;
  uniform sampler2D uIce;
  uniform sampler2D uStrands;
  uniform sampler2D uDrifts;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec4 vTrait;
  varying vec3 vLight;
  ${NOISE}
  ${AIR}
  ${FINISH}
  const vec3 SUN = vec3(${SUN.join(", ")});
  const vec3 SNOW = vec3(0.60, 0.66, 0.78);

  // Snow that the wind has combed up from a lower edge like flames, on a sheet
  // [along, metres from the edge]. It reaches about 'reach' metres. Gives the
  // slope of its strands, their height and how much of the ground it covers.
  vec4 flamesAt(vec2 sheet, float reach) {
    vec4 strand = texture2D(uStrands, sheet / vec2(6.2, 6.6));
    vec4 patches = texture2D(uStrands, sheet * vec2(0.021, 0.034) + 0.37);
    float wide = texture2D(uStrands, vec2(sheet.x * 0.0117 + 0.2, 0.31)).a;
    float left = 1.0 - sheet.y / (reach * (0.35 + 1.5 * wide));
    float cover = smoothstep(-0.02, 0.42, left + (strand.b - 0.5) * 0.52 + (strand.a - 0.5) * 0.7 + (patches.a - 0.5) * 1.1);
    return vec4((strand.rg - 0.5) * 2.0, strand.b, cover);
  }

  // Leans a normal by the slope of a sheet that lies on an upright or slanted
  // wall, its first number along the wall and its second up it.
  vec3 leanedBy(vec3 normal, vec2 slope) {
    vec3 along = normalize(vec3(normal.z, 0.0, -normal.x) + vec3(0.0001, 0.0, 0.0));
    return normalize(normal + along * slope.x + cross(normal, along) * slope.y);
  }

  // The worn faces of the great overhang, long the way it leans: which way the
  // one at a place is tilted, and how far it is to the crease beside it.
  vec4 wornFaceAt(vec3 place, vec3 bend) {
    vec3 spot = vec3((place.x * 0.8 + place.y * 0.6) / 8.6, (place.y * 0.8 - place.x * 0.6) / 5.0, place.z / 5.6) + bend;
    vec3 corner = floor(spot - 0.5);
    float nearest = 9.0;
    float second = 9.0;
    vec3 tilt = vec3(0.0);
    for (int index = 0; index < 8; index++) {
      vec3 cell = corner + vec3(float(index % 2), float((index / 2) % 2), float(index / 4));
      vec3 chance = vec3(hashOf(cell + 3.0), hashOf(cell + 71.0), hashOf(cell + 139.0));
      float away = length(cell + 0.16 + 0.68 * chance - spot);
      if (away < nearest) {
        second = nearest;
        nearest = away;
        tilt = chance - 0.5;
      } else {
        second = min(second, away);
      }
    }
    return vec4(tilt, second - nearest);
  }

  // The ice's grain from three sides, for surfaces without flat faces.
  vec4 iceRound(vec3 place, vec3 normal, float size, out vec3 slope) {
    vec3 part = pow(abs(normal), vec3(4.0));
    part /= part.x + part.y + part.z;
    vec4 fromX = texture2D(uIce, place.zy / size);
    vec4 fromY = texture2D(uIce, place.xz / size + 0.31);
    vec4 fromZ = texture2D(uIce, place.xy / size + 0.67);
    vec2 leanX = fromX.rg - 0.5;
    vec2 leanY = fromY.rg - 0.5;
    vec2 leanZ = fromZ.rg - 0.5;
    slope = (vec3(0.0, leanX.y, leanX.x) * part.x + vec3(leanY.x, 0.0, leanY.y) * part.y + vec3(leanZ.x, leanZ.y, 0.0) * part.z) * 2.0;
    return fromX * part.x + fromY * part.y + fromZ * part.z;
  }

  // How far a place lies from the nearest seam between plates of this size.
  float seamAt(vec2 sheet, vec2 size, out float plate) {
    vec2 cell = sheet / size;
    cell.x += 0.37 * floor(cell.y);
    plate = hashOf(vec3(floor(cell), 5.0));
    vec2 edge = min(fract(cell), 1.0 - fract(cell)) * size;
    return min(edge.x, edge.y);
  }

  // The mark on the banner: a mirrored thorn-like sign, painted by hand.
  float markAt(vec2 sheet) {
    vec2 spot = vec2(abs(sheet.x - 0.5) * 4.6, (sheet.y - 0.16) * 8.0);
    float ink = smoothstep(0.17, 0.10, abs(spot.x - 0.26 - 0.16 * sin(spot.y * 2.1))) * step(0.4, spot.y) * step(spot.y, 3.7);
    ink = max(ink, smoothstep(0.17, 0.09, abs(spot.y - 3.0 + abs(spot.x - 0.75) * 1.3)) * step(0.2, spot.x) * step(spot.x, 1.45));
    ink = max(ink, smoothstep(0.15, 0.09, abs(spot.y - 2.0 + abs(spot.x - 0.7) * 1.7)) * step(0.3, spot.x) * step(spot.x, 1.15));
    ink = max(ink, smoothstep(0.13, 0.08, abs(spot.x - 0.95 + (spot.y - 1.2) * 0.16)) * step(0.0, spot.y) * step(spot.y, 1.6));
    return ink;
  }

  void main() {
    // From above, the building opens: all of it goes down to a clean cut.
    #ifdef CAN_OPEN
      if (uOpen > 0.001) {
        float speck = hashOf(vec3(floor(gl_FragCoord.xy), 3.0)) * 0.98 + 0.01;
        if (vTrait.x > 17.5) {
          if (uOpen < speck) { discard; }
        } else if (uOpen > speck && vPlace.y > CUT_HIGH && vPlace.x < CUT_EAST) { discard; }
      }
    #endif
    // Under the land there is only ice: nothing that stands in it shows.
    if (uIsUnder > 0.5 && vTrait.x > 0.5 && (vTrait.x < 1.5 || vTrait.x > 2.5)) { discard; }
    vec3 normal = normalize(vNormal);
    bool isBack = !gl_FrontFacing;
    int kind = int(vTrait.x + 0.5);
    if (isBack) { normal = -normal; }
    vec3 toEye = uEye - vPlace;
    float far = length(toEye);
    vec3 eye = toEye / max(far, 0.001);
    float close = 1.0 - smoothstep(25.0, 110.0, far);
    float near = 1.0 - smoothstep(5.0, 22.0, far);
    float broad = noiseOf(vPlace * 0.21);
    float middling = noiseOf(vPlace * 1.3 + 7.0);
    float fine = 0.5;
    if (close > 0.0) { fine = mix(0.5, noiseOf(vPlace * 7.0), close); }
    float grit = 0.5;
    if (near > 0.0) { grit = mix(0.5, noiseOf(vPlace * 31.0), near); }
    vec2 sheet = vTrait.zw;
    vec3 base = vTint;
    vec3 glow = vec3(0.0);
    float gloss = 0.0;
    float snow = 0.0;
    float through = 0.0;
    float snowTone = 1.0;
    float bareness = -1.0;

    // Where the land is too steep for snow, its ice shows.
    if (kind == 0) {
      float steep = smoothstep(0.80, 0.60, normal.y + (broad - 0.5) * 0.22 + (middling - 0.5) * 0.14 * close);
      if (steep > 0.2) {
        kind = 17;
        bareness = steep;
        base = vec3(0.36, 0.41, 0.52);
      } else {
        // Crests and hollows that the wind has cut; far off only broad ones.
        vec2 wind = vec2(vPlace.x * 0.86 + vPlace.z * 0.5, vPlace.z * 0.86 - vPlace.x * 0.5);
        vec4 small = texture2D(uDrifts, wind / 7.0);
        vec4 large = texture2D(uDrifts, wind.yx / 31.0 + 0.4);
        vec4 huge = texture2D(uDrifts, wind / 173.0 + 0.7);
        float few = 1.0 - smoothstep(30.0, 140.0, far);
        vec2 lean = (small.rg - 0.5) * 0.85 * few + (large.gr - 0.5) * 0.70 * (1.0 - 0.75 * smoothstep(50.0, 220.0, far)) + (huge.rg - 0.5) * 0.7 * smoothstep(60.0, 260.0, far);
        normal = normalize(normal + vec3(lean.x * 0.86 - lean.y * 0.5, 0.0, lean.y * 0.86 + lean.x * 0.5) * 1.25);
        base = SNOW * (0.80 + 0.16 * small.b * few + 0.14 * large.b + 0.10 * (broad - 0.5));
        base *= 1.0 - 0.22 * small.a * few;
        // Far off, wide fields of older and of newer snow.
        base *= 1.0 + smoothstep(90.0, 300.0, far) * (0.55 * (noiseOf(vPlace * 0.011 + 4.0) - 0.5) + 0.30 * (huge.b - 0.5));
        glow = vec3(0.4, 0.5, 0.7) * step(0.994, hashOf(floor(vPlace * 30.0))) * near * 0.35 * vLight.x;
      }
    }
    if (kind == 1) {
      // A block of ice. Every face has a grain of its own, turned its own way;
      // the edges are worn round, and chipped white here and there.
      float code = floor(sheet.y + 0.5);
      float below = step(65536.0, code);
      code -= below * 65536.0;
      vec2 flatWay = vec2(mod(code, 256.0), floor(code / 256.0)) / 255.0 * 2.0 - 1.0;
      vec3 face = normalize(vec3(flatWay, sqrt(max(1.0 - dot(flatWay, flatWay), 0.0)) * (1.0 - 2.0 * below)));
      if (isBack) { face = -face; }
      vec3 along = vec3(face.z, 0.0, -face.x);
      if (abs(face.y) > 0.92) { along = vec3(1.0, 0.0, 0.0); }
      along = normalize(along - face * dot(along, face));
      vec3 upward = cross(face, along);
      float chance = hashOf(vec3(code * 0.137, 3.0, below));
      float turn = (chance - 0.5) * 1.3;
      vec2 turned = vec2(cos(turn), sin(turn));
      vec2 spot = vec2(dot(vPlace, along), dot(vPlace, upward));
      spot = vec2(spot.x * turned.x + spot.y * turned.y, spot.y * turned.x - spot.x * turned.y) + chance * 61.0;
      vec4 grain = texture2D(uIce, spot / 9.0);
      vec4 broadGrain = texture2D(uIce, spot / 37.0 + 0.3);
      vec2 lean = (grain.rg - 0.5) * 0.75 + (broadGrain.rg - 0.5) * 0.65;
      lean = vec2(lean.x * turned.x - lean.y * turned.y, lean.y * turned.x + lean.x * turned.y);
      float edge = sheet.x + (grain.b - 0.5) * 0.7 + (broadGrain.b - 0.5) * 1.1;
      float worn = 1.0 - smoothstep(0.0, 0.85, edge);
      normal = normalize(mix(face, normal, worn) + along * lean.x + upward * lean.y);
      base *= 0.50 + 0.60 * grain.b + 0.85 * broadGrain.b;
      // Bluer, clearer ice in some places, and smears of rime.
      base = mix(base, base * vec3(0.50, 0.70, 1.02), smoothstep(0.50, 0.66, noiseOf(vPlace * 0.10 + 21.0)) * 0.55);
      float chipped = smoothstep(0.20, 0.0, edge) * (0.25 + 0.75 * smoothstep(0.40, 0.62, noiseOf(vPlace * 0.7 + 5.0)));
      float white = max(chipped * 0.55, max(grain.a * (0.25 + 0.6 * broad), broadGrain.a * 0.55 * middling));
      base = mix(base, vec3(0.60, 0.66, 0.78), white * 0.75);
      gloss = 0.22 + 0.25 * grain.b;
      snow = smoothstep(0.66, 0.90, normal.y + (middling - 0.5) * 0.35) * 0.9;
      through = 0.6;
    } else if (kind == 17) {
      // Old ice without flat faces: the land's steep sides and the great
      // overhang, which has large worn faces with creases between them.
      float crease = 1.0;
      if (vTrait.y > 0.5) {
        vec4 worn = wornFaceAt(vPlace, (vec3(broad, middling, noiseOf(vPlace * 0.23 + 50.0)) - 0.5) * vec3(0.7, 0.16, 0.7));
        crease = worn.w;
        normal = normalize(normal + worn.xyz * 0.85);
        base *= 0.95 + 0.34 * worn.x;
      }
      vec3 slope;
      vec3 slope2;
      vec4 grain = iceRound(vPlace, normal, 13.0, slope);
      vec4 broadGrain = iceRound(vPlace.zxy, normal.zxy, 47.0, slope2);
      float calm = 1.0 - 0.7 * smoothstep(120.0, 420.0, far);
      normal = normalize(normal + (slope * 0.30 + slope2.yzx * 0.38) * calm);
      base *= 0.40 + 0.62 * grain.b + 0.66 * broadGrain.b;
      // Dark fissures that run along it, and rime on what looks up or out.
      float strip = texture2D(uStrands, vec2(vPlace.z * 0.05 + vPlace.y * 0.012, (vPlace.x + vPlace.y * 0.8) * 0.012)).b;
      base *= 1.0 - 0.62 * smoothstep(0.42, 0.70, strip) * smoothstep(0.45, 0.62, noiseOf(vPlace * 0.055 + 9.0));
      base *= 0.55 + 0.45 * smoothstep(0.0, 0.10, crease);
      base = mix(base, base * 1.9 + vec3(0.03, 0.035, 0.04), smoothstep(0.50, 0.75, middling * 0.5 + fine * 0.3 + grain.b * 0.3) * smoothstep(0.52, 0.72, noiseOf(vPlace * 0.09 + 30.0)) * 0.6);
      base += vec3(0.20, 0.24, 0.30) * max(grain.a * 0.16, broadGrain.a * 0.30 * middling) * calm;
      // Light that has come through the ice from above.
      glow = base * vec3(0.030, 0.042, 0.075) * (0.4 + 0.6 * vLight.z);
      gloss = 0.30 + 0.2 * grain.b;
      snow = smoothstep(0.52, 0.80, vNormal.y + (middling - 0.5) * 0.4 + (grain.b - 0.5) * 0.5) * 0.92;
      if (bareness > -0.5) {
        // On the land the snow thins out over the ice, without a hard rim.
        snow = 1.0 - smoothstep(0.22, 0.75, bareness + (grain.b - 0.5) * 0.5);
        normal = normalize(mix(normal, normalize(vNormal), snow * 0.7));
      }
      through = 0.5;
    } else if (kind == 2) {
      // The root of the ice: cloudy, with crooked veins of clearer ice.
      float bend = noiseOf(vPlace * 0.03) * 1.6;
      float vein = abs(noiseOf(vPlace * 0.016 + bend) - 0.5);
      float thread = abs(noiseOf(vPlace * 0.06 + bend) - 0.5);
      base *= 0.5 + 0.6 * broad + 0.3 * noiseOf(vPlace * 0.07);
      base = mix(base, vec3(0.16, 0.27, 0.46) * (0.6 + 0.7 * middling), min(smoothstep(0.075, 0.02, vein) + 0.5 * smoothstep(0.03, 0.005, thread), 1.0));
      through = 1.0;
    } else if (kind == 3) {
      // The wall: corrugated plates with rust running down them, flakes of old
      // white paint on the west part, and snow blown on under the eave.
      float plate;
      float edge = seamAt(sheet, vec2(4.3, 3.3), plate);
      float wave = sin(sheet.x * 19.0);
      float isWavy = step(0.38, plate) * close;
      normal = normalize(normal + vec3(-normal.z, 0.0, normal.x) * wave * 0.16 * isWavy);
      float run = noiseOf(vec3(sheet.x * 2.3, sheet.y * 0.20, 2.0));
      float run2 = noiseOf(vec3(sheet.x * 7.0, sheet.y * 0.5, 9.0));
      base *= 0.62 + 0.42 * plate + 0.30 * (broad - 0.5) + 0.18 * (fine - 0.5) + 0.10 * wave * isWavy;
      base = mix(base, base * vec3(0.32, 0.28, 0.28), smoothstep(0.42, 0.72, run * 0.65 + run2 * 0.35) * 0.85);
      base = mix(base, vec3(0.105, 0.062, 0.046), smoothstep(0.60, 0.85, run2 * 0.5 + fine * 0.3 + broad * 0.25) * 0.5);
      float old = smoothstep(0.56, 0.62, noiseOf(vec3(sheet * vec2(1.6, 1.1), 4.0)) * 0.6 + fine * 0.4 + 0.10 * (1.0 - smoothstep(0.0, 0.35, edge)));
      base = mix(base, vec3(0.33, 0.33, 0.36), old * smoothstep(-9.0, -13.0, vPlace.x) * step(vPlace.x, 6.0) * smoothstep(0.35, 0.6, broad + 0.1) * 0.75);
      base *= 1.0 - 0.7 * smoothstep(0.05, 0.015, edge) * close;
      gloss = 0.16;
      // Snow that was blown on under the eave and hangs down in tatters.
      if (sheet.y > 3.0) {
        vec4 tatter = flamesAt(vec2(sheet.x + 40.0, 8.5 - sheet.y), 3.3);
        snow = tatter.a * 0.62 * smoothstep(0.34, 0.60, texture2D(uStrands, vec2(sheet.x * 0.033, 0.77)).a + 0.10);
        normal = leanedBy(normal, vec2(tatter.x, -tatter.y) * 0.8 * snow);
        snowTone = 0.62 + 0.5 * tatter.b;
      }
    } else if (kind == 4) {
      // The roof: long slate-black plates, seams that catch the light, and snow.
      float plate;
      float edge = seamAt(sheet, vec2(5.4, 6.2), plate);
      float board = sin(sheet.x * 13.0);
      base *= 0.66 + 0.5 * plate + 0.35 * (broad - 0.5) + 0.22 * (fine - 0.5) + 0.10 * board * close;
      base = mix(base, vec3(0.085, 0.052, 0.042), smoothstep(0.52, 0.78, noiseOf(vec3(sheet.x * 1.7, sheet.y * 0.16, 6.0))) * 0.6);
      base += vec3(0.11, 0.11, 0.13) * smoothstep(0.075, 0.02, edge) * step(0.55, noiseOf(vec3(sheet * 0.6, 8.0)) + 0.14) * close;
      gloss = 0.30 + 0.2 * plate;
      float up = sheet.y;
      vec4 flame = flamesAt(vec2(sheet.x, up), 5.2);
      vec4 patches = texture2D(uStrands, sheet * vec2(0.027, 0.045) + 0.11);
      snow = flame.a;
      // The end over the valley is white almost all the way up, and patchy.
      float end = smoothstep(9.0, 22.0, vPlace.x) * step(up, 18.4);
      snow = max(snow, end * smoothstep(0.44, 0.52, patches.a + (flame.b - 0.5) * 0.22 + 0.10 * end) * 0.95);
      // Wisps under the upper edge, and drifts on the flat top.
      if (up < 18.4) {
        snow = max(snow, flamesAt(vec2(sheet.x + 90.0, max(18.0 - up, 0.0)), 1.9).a * 0.8);
        normal = leanedBy(normal, flame.xy * 0.52 * snow);
      } else {
        vec4 crust = texture2D(uDrifts, vPlace.xz / 9.0);
        snow = smoothstep(0.40, 0.50, texture2D(uStrands, vPlace.xz * vec2(0.021, 0.034)).a + (crust.b - 0.5) * 0.25) * 0.96;
        normal = normalize(normal + vec3(crust.r - 0.5, 0.0, crust.g - 0.5) * 0.9 * snow);
      }
      snowTone = 0.52 + 0.55 * flame.b;
    } else if (kind == 5 || kind == 15) {
      float ring = 1.0;
      if (kind == 15) { ring = 0.88 + 0.12 * sin(sheet.y * 6.0); }
      base *= (0.68 + 0.45 * middling + 0.3 * (fine - 0.5)) * ring;
      base = mix(base, vec3(0.13, 0.07, 0.045), smoothstep(0.58, 0.8, fine * 0.55 + middling * 0.45) * 0.5);
      gloss = 0.28;
      snow = smoothstep(0.60, 0.90, normal.y + (middling - 0.5) * 0.7) * 0.85;
    } else if (kind == 6 || kind == 9) {
      // Painted plates: seams, scratches, dirt at the foot, chipped edges.
      float plate;
      float edge = seamAt(sheet, vec2(2.3, 1.7), plate);
      float run = noiseOf(vec3(sheet.x * 3.0 + vPlace.z * 1.3, vPlace.y * 0.35, 2.0));
      base *= 0.76 + 0.24 * plate + 0.24 * (broad - 0.5) + 0.12 * (fine - 0.5);
      base = mix(base, base * vec3(0.46, 0.38, 0.33), smoothstep(0.45, 0.8, run) * 0.7);
      base = mix(base, vec3(0.08, 0.06, 0.05), smoothstep(0.63, 0.70, fine * 0.6 + middling * 0.4 + 0.08 * (1.0 - smoothstep(0.0, 0.3, edge))) * 0.75);
      base *= 1.0 - 0.45 * smoothstep(0.03, 0.01, edge) * close;
      gloss = 0.24;
      snow = max(smoothstep(0.62, 0.92, normal.y + (middling - 0.5) * 0.8) * 0.9, smoothstep(0.50, 0.66, noiseOf(vPlace * vec3(0.55, 0.4, 0.7) + 9.0) * 0.7 + fine * 0.3) * smoothstep(0.2, 0.5, normal.y) * 0.8);
      if (vPlace.y > -0.2 && vPlace.z > -32.0 && abs(vPlace.x + 3.0) < 8.0 && vPlace.y < 8.6) { snow = 0.0; }
      // The feet of the porch's people keep the block before it nearly bare.
      if (vPlace.y > -0.2 && vPlace.y < 0.1 && vPlace.z > -38.0 && vPlace.z < -31.9 && abs(vPlace.x + 3.0) < 8.0) { snow *= 0.35; }
    } else if (kind == 7) {
      // Grated decks.
      vec2 hole = abs(fract(vPlace.xz * 5.5) - 0.5);
      base *= 0.8 + 0.4 * middling;
      base *= 1.0 - 0.55 * smoothstep(0.30, 0.22, max(hole.x, hole.y)) * near;
      gloss = 0.2;
      snow = smoothstep(0.50, 0.68, noiseOf(vPlace * 0.55 + 2.0) * 0.7 + fine * 0.3) * step(0.5, normal.y) * 0.9 * vLight.z;
    } else if (kind == 8) {
      // Mesh with darkness behind it.
      vec2 cell = fract(vec2(vPlace.x + vPlace.z, vPlace.y) * 6.5) - 0.5;
      float wire = smoothstep(0.30, 0.38, max(abs(cell.x), abs(cell.y)));
      base = mix(vec3(0.012), base * (0.7 + 0.6 * middling), mix(0.42, wire, close));
    } else if (kind == 10) {
      // Folds that run down, wandering a little, with creases across them.
      float weave = noiseOf(vPlace * vec3(2.4, 0.5, 2.4));
      float hang = noiseOf(vPlace * vec3(4.6, 0.9, 4.6) + weave) - 0.5;
      float crease = noiseOf(vPlace * vec3(1.7, 3.4, 1.7) + 5.0) - 0.5;
      normal = normalize(normal + vec3(normal.z, 0.0, -normal.x) * hang * 1.6 + vec3(0.0, crease * 0.6, 0.0));
      base *= 0.6 + 0.5 * weave + 0.4 * (fine - 0.5);
      base *= 1.0 - 0.25 * smoothstep(0.4, 0.7, broad * 0.6 + middling * 0.4);
      through = 0.35;
    } else if (kind == 11) {
      float hang = noiseOf(vec3(sheet.x * 9.0 + 0.8 * noiseOf(vec3(sheet * 3.0, 2.0)), sheet.y * 1.6, 1.0)) - 0.5;
      float sway = noiseOf(vec3(sheet.x * 21.0, sheet.y * 2.4 + hang, 7.0)) - 0.5;
      normal = normalize(normal + vec3(hang * 1.5 + sway * 0.7, 0.0, 0.0));
      base *= 0.72 + 0.35 * noiseOf(vPlace * vec3(1.7, 0.6, 1.0)) + 0.8 * hang + 0.25 * (fine - 0.5);
      base = mix(base, vec3(0.045, 0.05, 0.075), markAt(sheet) * smoothstep(0.25, 0.42, fine * 0.5 + middling * 0.5) * 0.85);
      // Holes and a frayed foot.
      if (noiseOf(vec3(sheet * vec2(9.0, 16.0), 3.0)) > 0.83 + 0.1 * sheet.y || sheet.y < 0.07 * noiseOf(vec3(sheet.x * 26.0, 1.0, 1.0))) { discard; }
      through = 0.25;
    } else if (kind == 12) {
      gloss = 0.8;
      through = 1.0;
    } else if (kind == 14) {
      glow = vTint * vTrait.y;
      base = vTint * 0.2;
    } else if (kind == 16) {
      float slat = sin(sheet.y * 17.0);
      normal = normalize(normal + vec3(0.0, slat * 0.5 * close, 0.0));
      base *= 0.65 + 0.35 * middling + 0.2 * slat * close;
      snow = smoothstep(0.55, 0.75, broad * 0.5 + fine * 0.5) * 0.28;
    }
    if (kind == 18) {
      // What the building is cut through when it stands open: plain and dark.
      base = vec3(0.105, 0.115, 0.135) * (0.92 + 0.16 * broad);
      snow = 0.0;
    }
    if (isBack) { snow = 0.0; }
    base = mix(base, SNOW * snowTone * (0.86 + 0.18 * fine), snow);
    gloss *= 1.0 - snow;
    glow *= 1.0 - snow * 0.9;

    // The cold light, the blue of the night, and the two lamps.
    float facing = max(dot(normal, SUN), 0.0);
    float open = 0.5 + 0.5 * normal.y;
    float sky = 0.30 + 0.70 * vLight.z;
    vec3 light = vec3(0.245, 0.285, 0.345) * facing * vLight.x * (1.0 - 0.6 * uSnowfall);
    light += mix(vec3(0.014, 0.017, 0.029), vec3(0.042, 0.055, 0.092), open) * sky;
    // The storm's air is pale all round, and lends its light to every side.
    light += vec3(0.060, 0.068, 0.108) * (0.55 + 0.45 * open) * vLight.z * uSnowfall;
    // Jupiter lights the other sides a little, from behind the building.
    light += vec3(0.085, 0.096, 0.120) * max(dot(normal, vec3(0.42, 0.38, 0.82)), 0.0) * vLight.z * vLight.z * (1.0 - 0.7 * uSnowfall);
    vec3 toLamp = LAMP - vPlace;
    float lampAway = length(toLamp);
    float lampSide = dot(normal, toLamp / lampAway);
    float lampFacing = clamp(lampSide * 0.92 + 0.08, 0.0, 1.0) + through * 0.35 * max(-lampSide, 0.0);
    vec3 lampColour = mix(vec3(1.0, 0.29, 0.13), vec3(1.0, 0.19, 0.13), smoothstep(5.0, 26.0, lampAway));
    // The blue ice takes little of it in.
    float lampShare = 1.0 - 0.60 * float(kind == 1) - 0.82 * float(kind == 17);
    // It hangs under the eave, so the roof gets little more than its glow.
    lampShare *= 1.0 - 0.72 * float(kind == 4);
    #ifdef CAN_OPEN
      // The porch's own walls, deck and gate drink it up: deep red, and near black at the
      // back. The snow that has blown in still shines.
      float inPorch = smoothstep(-34.4, -31.5, vPlace.z) * step(vPlace.z, -23.8) * step(-11.5, vPlace.x) * step(vPlace.x, 5.5) * step(vPlace.y, 8.7);
      inPorch *= (1.0 - 0.75 * snow) * float(kind != 0 && kind != 12 && kind != 14);
      lampShare *= 1.0 - (0.84 + 0.08 * smoothstep(-28.0, -24.5, vPlace.z)) * inPorch;
      lampColour = mix(lampColour, vec3(1.0, 0.13, 0.15), inPorch);
    #endif
    // Some of it comes back from the porch's walls into the shade.
    light += lampColour * (vLight.y * lampFacing * lampShare * 3.7 / (1.0 + lampAway * lampAway / 40.0) + 0.10 * (1.0 - 0.8 * float(kind == 17)) * vLight.z / (1.0 + lampAway * lampAway / 60.0));
    vec3 toRed = RED_LAMP - vPlace;
    float redAway = length(toRed);
    light += vec3(1.0, 0.10, 0.04) * clamp(dot(normal, toRed / redAway) * 0.7 + 0.3, 0.0, 1.0) * 1.7 * exp(-redAway * 0.2) * (1.0 - 0.6 * float(kind == 17)) / (1.0 + redAway * redAway / 9.0);
    #ifdef CAN_OPEN
      // Inside the shell it is dim, lit by the lab.
      if (isBack || kind == 18 || (vPlace.y > -3.3 && vPlace.y < -2.95 && vPlace.x < -100.0)) { light = vec3(0.10, 0.125, 0.14) * (0.5 + 0.5 * open); }
    #else
      if (isBack) { light *= 0.5; }
    #endif
    vec3 colour = base * light + glow;
    vec3 middleWay = normalize(SUN + eye);
    colour += gloss * vec3(0.42, 0.48, 0.60) * pow(max(dot(normal, middleWay), 0.0), 26.0) * vLight.x * 0.7;
    colour += gloss * lampColour * pow(max(dot(normal, normalize(toLamp / lampAway + eye)), 0.0), 22.0) * vLight.y * 1.1 / (1.0 + lampAway * lampAway / 50.0);
    colour += gloss * airTowards(reflect(-eye, normal)) * (0.10 + 0.6 * pow(max(1.0 - max(dot(normal, eye), 0.0), 0.0), 4.0)) * vLight.z;

    // Snow that the wind drives over the ground and the roof, in long thin
    // tongues with bare gaps between them.
    if (uSnowBlow > 0.0 && !isBack && kind != 18 && kind != 2 && uIsUnder < 0.5) {
      vec2 swept = vPlace.xz - uSnowDrift;
      float tongues = texture2D(uStrands, vec2(swept.y / 12.0, swept.x / 40.0)).b * 0.6 + texture2D(uStrands, vec2(swept.y / 30.0 + 0.3, swept.x / 96.0)).a * 0.4;
      float flying = smoothstep(0.58 - 0.16 * uSnowBlow, 0.70 - 0.14 * uSnowBlow, tongues) * min(1.0, uSnowBlow * 1.8);
      flying *= smoothstep(0.45, 0.8, vNormal.y) * vLight.z * (1.0 - smoothstep(50.0, 170.0, far));
      colour = mix(colour, SNOW * light * 1.5 + vec3(0.030, 0.036, 0.048), flying * 0.75);
    }

    // Mist: thin up here, thick down in the valley, and it hides the land's rim.
    float low = max(-vPlace.y - 9.0, 0.0);
    float share = 1.0 - exp(-far * (0.0021 + 0.00022 * low) * uAir);
    if (uSnowfall > 0.0) {
      // Driving snow, in curtains that the wind carries past.
      vec2 curtain = (vPlace.xz - uSnowDrift) / 160.0;
      float dense = 0.72 + 0.56 * texture2D(uStrands, curtain.yx * vec2(1.0, 0.6) + vPlace.y * 0.004).a;
      share = 1.0 - (1.0 - share) * exp(-far * 0.022 * uSnowfall * uSnowfall * dense * uAir);
    }
    share = max(share, smoothstep(40.0, 8.0, vPlace.y + 58.0) * 0.40 * step(-60.0, vPlace.y));
    share = max(share, smoothstep(470.0, 850.0, length(vPlace.xz)));
    vec3 air = airTowards(-eye);
    if (uIsUnder > 0.5) {
      // Down in the ice itself.
      share = max(share, 1.0 - exp(-far * 0.035 * uAir));
      air = vec3(0.022, 0.036, 0.082);
    }
    colour = mix(colour, air, clamp(share, 0.0, 1.0)) + lampHaze(-eye, far) * (1.0 - uIsUnder);
    gl_FragColor = vec4(finishOf(colour), 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Few stars, thin veils of cloud, and Jupiter, huge and half drowned in haze.
const SKY_FRAGMENT = `
  uniform float uGleam;
  uniform float uIsUnder;
  uniform sampler2D uStrands;
  varying vec3 vWay;
  ${NOISE}
  ${AIR}
  ${FINISH}
  const vec3 JUPITER = vec3(${JUPITER.join(", ")});
  const float WIDE = ${JUPITER_WIDE};

  void main() {
    vec3 way = normalize(vWay);
    vec3 colour = airTowards(way);
    vec3 cell = floor(way * 190.0);
    float star = hashOf(cell + 400.0);
    float point = smoothstep(0.40, 0.0, length(fract(way * 190.0) - 0.5));
    float stars = smoothstep(0.992, 1.0, star) * point * smoothstep(0.12, 0.5, way.y);
    float veil = noiseOf(way * vec3(2.4, 5.0, 2.4) + 3.0) * 0.6 + noiseOf(way * vec3(6.0, 13.0, 6.0)) * 0.4;
    colour *= 0.86 + 0.30 * veil;
    // In a storm hardly anything of Jupiter and nothing of the stars is left.
    float clear = 1.0 - uSnowfall;
    // Its bands run steeply, from the upper left to the lower right.
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), JUPITER));
    vec3 top = cross(JUPITER, right);
    vec2 flat2 = vec2(dot(way, right), dot(way, top)) / WIDE;
    if (dot(way, JUPITER) > 0.6 && length(flat2) < 1.05) {
      float away = length(flat2);
      float body = smoothstep(1.0, 0.975, away);
      vec3 ball = vec3(flat2, sqrt(max(1.0 - away * away, 0.0)));
      float across = dot(ball, normalize(vec3(-0.56, 0.80, 0.16)));
      float beside = dot(ball, normalize(vec3(0.80, 0.56, 0.0)));
      float swirl = noiseOf(vec3(beside * 5.0, across * 17.0, 2.0)) - 0.5;
      float curl = noiseOf(vec3(beside * 13.0 + swirl * 3.0, across * 38.0, 6.0)) - 0.5;
      float level = across + swirl * 0.045 + curl * 0.014;
      float bands = noiseOf(vec3(level * 7.5, 1.5, 4.0)) * 0.65 + noiseOf(vec3(level * 21.0, 8.5, 1.0)) * 0.35;
      vec3 surface = mix(vec3(0.115, 0.066, 0.042), vec3(0.40, 0.34, 0.25), smoothstep(0.25, 0.72, bands));
      surface = mix(surface, vec3(0.22, 0.135, 0.085), smoothstep(0.10, 0.03, abs(level + 0.13)) * 0.55);
      surface *= 0.86 + 0.42 * curl;
      float storm = length(vec2((beside - 0.30) * 0.62, level + 0.36));
      surface = mix(surface, vec3(0.26, 0.15, 0.095), smoothstep(0.085, 0.030, storm + swirl * 0.03) * 0.6);
      // Lit from the left; its right edge sinks into the night.
      float day = smoothstep(-0.30, 0.75, dot(ball, normalize(vec3(0.55, 0.12, 0.60))));
      float sunk = smoothstep(0.02, 0.62, way.y);
      colour = mix(colour, surface * day * 1.05 + airTowards(way) * 0.42, body * (0.16 + 0.84 * sunk) * (0.10 + 0.90 * clear * clear));
      stars *= 1.0 - body;
    }
    colour += vec3(0.75, 0.80, 0.95) * stars * 0.9 * clear * clear * clear;
    if (uSnowfall > 0.0) {
      // The curtains of snow against the sky.
      vec2 curtain = way.xz / (0.35 + abs(way.y)) * 0.22 - uSnowDrift / 400.0;
      colour *= 1.0 + (texture2D(uStrands, curtain.yx).a - 0.5) * 0.55 * uSnowfall;
    }
    colour += lampHaze(way, 4000.0);
    colour = mix(colour, vec3(0.022, 0.036, 0.082), uIsUnder);
    gl_FragColor = vec4(finishOf(colour), 1.0);
  }
`;

// Flakes in a box that goes along with the eye, blown by the wind. Only the
// first of them fall on a calm night; the storm brings out the others, and
// stretches them into streaks along the way they fly.
const FLAKE_VERTEX = `
  uniform float uSeconds;
  uniform float uPixels;
  uniform float uIsUnder;
  uniform float uSnowBlow;
  uniform float uFlakeShare;
  uniform vec3 uEye;
  uniform vec3 uFlakeDrift;
  uniform vec3 uFlakeWay;
  attribute float speed;
  attribute float turn;
  varying float vShare;
  varying vec3 vColour;
  varying vec2 vStreak;
  varying float vStretch;
  const vec3 LAMP = vec3(${LAMP.join(", ")});
  void main() {
    // The storm's own flakes keep closer to the eye, where they count.
    float isStorm = step(0.0001, turn);
    vec3 box = mix(vec3(48.0, 28.0, 48.0), vec3(24.0, 14.0, 24.0), isStorm);
    // They don't all fly as fast, so no two gusts look the same. In steps, so that
    // each still flies whole boxes before the drift starts again.
    float pace = 1.0 + isStorm * 0.1 * (floor(fract(speed * 7.3) * 5.0) - 2.0);
    vec3 drift = uFlakeDrift * pace - vec3(0.0, speed * 0.7 * uSeconds, 0.0) + vec3(sin(uSeconds * speed + position.x * 9.0), 0.0, cos(uSeconds * speed + position.z * 9.0)) * 0.5;
    vec3 place = mod(position * box + drift - uEye, box) - box * 0.5 + uEye;
    vec4 seen = modelViewMatrix * vec4(place, 1.0);
    float far = length(seen.xyz);
    vShare = smoothstep(0.8, 3.0, far) * smoothstep(24.0 - 12.0 * isStorm, 14.0 - 7.0 * isStorm, far) * (1.0 - uIsUnder) * smoothstep(turn - 0.02, turn, uFlakeShare);
    // None fall inside the building, which is open while you look into it.
    if (place.x < 42.0 && place.x > -184.0 && place.z > -24.0 - 14.0 * step(place.x, -98.0) && place.z < 27.0 + 8.0 * step(place.x, -98.0) && place.y < 21.0) { vShare = 0.0; }
    float lampAway = length(place - LAMP);
    vColour = vec3(0.30, 0.36, 0.48) * (1.0 - 0.25 * uSnowBlow) + vec3(1.0, 0.55, 0.2) * 1.2 / (1.0 + lampAway * lampAway / 40.0);
    // The way it flies as the eye sees it, y down as in the point's own picture.
    vec3 flight = mat3(modelViewMatrix) * uFlakeWay;
    vec2 across = flight.xy - seen.xy * (flight.z / min(seen.z, -0.5));
    vec2 driven = vec2(across.x, -across.y) / max(length(across), 0.05);
    // A streak looks the same the other way round, so the two never cancel out.
    const vec2 CALM = vec2(0.958, 0.287);
    if (dot(driven, CALM) < 0.0) { driven = -driven; }
    vStreak = normalize(mix(CALM, driven, uSnowBlow));
    // What comes straight at the eye stays short.
    vStretch = 3.6 * uSnowBlow * clamp(length(across) / max(length(flight), 0.1), 0.0, 1.0);
    gl_Position = projectionMatrix * seen;
    gl_PointSize = clamp(uPixels * (0.030 + 0.030 * speed) * (1.0 + 1.6 * uSnowBlow) / max(far, 0.5), 1.6, 12.0 + 24.0 * uSnowBlow);
  }
`;
// Each flake is a short streak along the wind.
const FLAKE_FRAGMENT = `
  uniform float uSnowBlow;
  varying float vShare;
  varying vec3 vColour;
  varying vec2 vStreak;
  varying float vStretch;
  ${FINISH}
  void main() {
    if (vShare <= 0.0) { discard; }
    vec2 spot = gl_PointCoord - 0.5;
    vec2 along = vec2(dot(spot, vStreak), dot(spot, vec2(-vStreak.y, vStreak.x)));
    float streak = smoothstep(0.5, 0.1, length(along * vec2(1.04 + 0.9 * uSnowBlow - 0.25 * vStretch, 3.55 + 0.6 * vStretch)));
    gl_FragColor = vec4(finishOf(vColour), streak * vShare * 0.75);
  }
`;

// The thick of a storm: rings round the eye, one inside the other, on which snow
// is driven past in flecks and in torn veils. They are only there in a storm.
const GUST_VERTEX = `
  uniform vec3 uEye;
  attribute float wide;
  varying vec3 vPlace;
  varying vec3 vRing;
  void main() {
    vRing = vec3(position.xz, wide);
    vPlace = uEye + position * wide;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPlace, 1.0);
  }
`;
const GUST_FRAGMENT = `
  uniform float uSnowfall;
  uniform float uSnowBlow;
  uniform vec2 uSnowDrift;
  uniform vec3 uFlakeWay;
  uniform vec3 uEye;
  uniform float uVeilShare;
  uniform sampler2D uStrands;
  varying vec3 vPlace;
  varying vec3 vRing;
  const vec3 LAMP = vec3(${LAMP.join(", ")});
  ${NOISE}
  ${FINISH}
  // The snow on an upright sheet at [metres along, metres up], which is this many
  // metres away: flecks, one to a cell, drawn out along the wind.
  float flecksAt(vec2 sheet, float away) {
    vec2 cell = sheet / (vec2(0.150, 0.032) * away);
    // Every row flies a little apart from the one below it.
    cell.x += 37.0 * hashOf(vec3(floor(cell.y), away, 2.0));
    vec3 corner = vec3(floor(cell), away);
    float chance = hashOf(corner);
    float least = 1.0 - 0.75 * uSnowBlow;
    if (chance < least) { return 0.0; }
    // How far past the least it is makes its size: that is chance enough.
    float size = 0.35 + 0.65 * (chance - least) / max(1.0 - least, 0.01);
    vec2 spot = fract(cell) - vec2(0.5, 0.3 + 0.4 * fract(chance * 57.0));
    return smoothstep(1.0, 0.25, length(spot * vec2(2.1, 5.5) / size)) * size;
  }
  // Torn veils of finer snow, thick here and thin there.
  float veilAt(vec2 sheet, float away) {
    float broad = texture2D(uStrands, vec2(sheet.y * 1.5, sheet.x * 0.5) / 40.0 + away * 0.13).a;
    float torn = texture2D(uStrands, vec2(sheet.y * 2.0, sheet.x * 0.5) / 20.0 + away * 0.07).b;
    return smoothstep(0.42, 0.95, broad * 0.65 + torn * 0.5);
  }
  void main() {
    // None gets inside the building, not even while it stands open.
    if (vPlace.x < 42.0 && vPlace.x > -184.0 && vPlace.z > -24.0 - 14.0 * step(vPlace.x, -98.0) && vPlace.z < 27.0 + 8.0 * step(vPlace.x, -98.0) && vPlace.y < 23.0) { discard; }
    float away = vRing.z;
    // Looking across the wind the snow flies past. Looking along it there is
    // nothing to see on the rings: the flakes come straight at you there.
    vec2 wind = abs(uFlakeWay.xz) / max(length(uFlakeWay.xz), 0.1);
    vec2 facing = abs(normalize(vRing.xy));
    float past = smoothstep(0.30, 0.80, facing.y) * wind.x;
    float past2 = smoothstep(0.30, 0.80, facing.x) * wind.y;
    float down = vPlace.y + dot(vPlace.xz, vec2(0.05, 0.03));
    float flecks = 0.0;
    float veil = 0.0;
    if (past > 0.02) {
      vec2 sheet = vec2(vPlace.x - uSnowDrift.x, down + 0.10 * vPlace.x * sign(uFlakeWay.x));
      flecks += flecksAt(sheet, away) * past;
      veil += veilAt(sheet, away) * past;
    }
    if (past2 > 0.02) {
      vec2 sheet = vec2(vPlace.z - uSnowDrift.y, down + 0.10 * vPlace.z * sign(uFlakeWay.z));
      flecks += flecksAt(sheet, away) * past2;
      veil += veilAt(sheet, away) * past2;
    }
    // The rings end softly above and below.
    float height = abs(vPlace.y - uEye.y) / away;
    float share = (flecks * 0.62 + veil * uVeilShare) * smoothstep(1.15, 0.55, height) * smoothstep(0.35, 0.9, uSnowBlow);
    if (share < 0.004) { discard; }
    vec3 toLamp = LAMP - vPlace;
    vec3 colour = vec3(0.175, 0.200, 0.300) + vec3(1.0, 0.50, 0.18) * 0.9 / (1.0 + dot(toLamp, toLamp) / 30.0);
    gl_FragColor = vec4(finishOf(colour), min(share, 0.85));
  }
`;

// A lamp seen straight on: a small white heart, a soft disc and thin rays.
const GLEAM_VERTEX = `
  attribute vec4 spot;
  attribute vec3 tint;
  uniform float uOpen;
  varying vec2 vSpot;
  varying vec3 vTint;
  void main() {
    vSpot = spot.xy;
    // The lamp on the mast goes with the roof while the building stands open.
    vTint = tint * (1.0 - uOpen * step(25.0, position.y));
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    // A little towards the eye, so that the lamp's own bracket doesn't cut it.
    seen.xyz *= 1.0 - 0.5 / max(length(seen.xyz), 1.0);
    seen.xy += spot.xy * spot.zw;
    gl_Position = projectionMatrix * seen;
  }
`;
const GLEAM_FRAGMENT = `
  uniform float uAir;
  varying vec2 vSpot;
  varying vec3 vTint;
  ${FINISH}
  void main() {
    float away = length(vSpot);
    float angle = atan(vSpot.y, vSpot.x);
    float heart = smoothstep(0.10, 0.02, away) * 3.0;
    float disc = pow(max(1.0 - away, 0.0), 3.0) * 0.35;
    float ray = pow(max(1.0 - away, 0.0), 2.0) * (pow(abs(cos(angle * 2.0 + 0.35)), 60.0) * 0.6 + pow(abs(cos(angle)), 420.0) * 1.1);
    vec3 colour = vTint * (disc + ray) * 0.8 + mix(vTint, vec3(1.0, 0.85, 0.6), 0.6) * heart;
    gl_FragColor = vec4(finishOf(colour), 1.0);
  }
`;

// The materials of the outside and the numbers they share. `grain` holds the
// textures of crypt-security-grain.js. `hasFinish` says
// whether the lab's finishing pass runs after them.
export function createShades(THREE, hasFinish, grain) {
  const defines = {};
  if (!hasFinish) {
    defines.STRAIGHT = "";
  }
  const uniforms = {
    uAir: { value: 1 },
    uGleam: { value: 1 },
    uOpen: { value: 0 },
    // Where the eye is, in the building's own frame (crypt-security-plan.js).
    uEye: { value: new THREE.Vector3() },
    uIsUnder: { value: 0 },
    uSeconds: { value: 0 },
    uSnowfall: { value: 0 },
    uSnowBlow: { value: 0 },
    uSnowDrift: { value: new THREE.Vector2() },
    // The flakes' own: how many of them, how far they have flown, and their way.
    uFlakeShare: { value: 1 },
    uFlakeDrift: { value: new THREE.Vector3() },
    uFlakeWay: { value: new THREE.Vector3() },
    // How thick the veils on each ring of driven snow are.
    uVeilShare: { value: 0.25 },
    uPixels: { value: 600 },
    uIce: { value: grain.ice },
    uStrands: { value: grain.strands },
    uDrifts: { value: grain.drifts },
  };
  const surface = { uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT, side: THREE.DoubleSide };
  return {
    uniforms,
    land: new THREE.ShaderMaterial({ ...surface, defines: { ...defines } }),
    building: new THREE.ShaderMaterial({ ...surface, defines: { ...defines, CAN_OPEN: "" } }),
    sky: new THREE.ShaderMaterial({ uniforms, defines: { ...defines }, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.DoubleSide, depthWrite: false }),
    flakes: new THREE.ShaderMaterial({ uniforms, defines: { ...defines }, vertexShader: FLAKE_VERTEX, fragmentShader: FLAKE_FRAGMENT, transparent: true, depthWrite: false }),
    gusts: new THREE.ShaderMaterial({ uniforms, defines: { ...defines }, vertexShader: GUST_VERTEX, fragmentShader: GUST_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    gleams: new THREE.ShaderMaterial({ uniforms, defines: { ...defines }, vertexShader: GLEAM_VERTEX, fragmentShader: GLEAM_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
}
