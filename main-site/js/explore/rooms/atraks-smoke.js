// Explore: what hangs in the air of Clarity Control and the Morning Star: smoke that
// drifts through the rooms, steam from hoses and grates, shafts of light under the
// lamps, and specks of dust. Everything of one half of the place is one mesh of soft
// cards, so it is drawn at once.
//
// A card melts away before the eye flies into it, and each belongs to a box of air
// (its room): towards the floor, the walls and the ceiling of that box it thins out,
// so it never ends in a hard line. The clock of the room moves it, which stands still
// for whoever wants less motion.
//
// The round glow of the haze about each lamp is not in here: that is worked out for
// every surface in atraks-shades.js, from the places in HAZE below.
import { CRYPT, EXO, LEDGE, STAGE, STATION, UPPER } from "./atraks-plan.js";

// How a card is drawn.
const PUFF = 0;
const STEAM = 1;
const SHAFT = 2;
const SPECK = 3;

// Which cards are drawn: those up to this rank.
const RANKS = { low: 0, medium: 1, high: 2 };
const SPECK_SHARES = { low: 0.22, medium: 0.6, high: 1 };
// Slow devices get a little less of each as well.
const STRENGTHS = { low: 0.8, medium: 1, high: 1 };
// How many clouds a column of steam is made of.
const STEAM_COUNTS = { low: 4, medium: 5, high: 7 };

const TEAL = [0.42, 0.92, 0.97];
const WHITE = [0.8, 0.92, 0.94];
const COLD = [0.66, 0.92, 1];
const PINK = [1, 0.8, 0.84];
const RED = [1, 0.2, 0.15];
const ROSE = [1, 0.46, 0.42];
const WARM = [1, 0.62, 0.3];
const VIOLET = [0.62, 0.64, 1];

// The air of each room, from its lowest corner to its highest.
const AIR = {
  hall: [[-12, 0, -14], [12, 9, 7]],
  lab: [[-11.4, 0, 4], [11.4, 7.4, 21]],
  basin: [[-7.2, -2.4, 4.6], [7.2, 7.4, 21]],
  control: [[-9, 0, 21], [9, 5, 32]],
  yellow: [[-35.4, 0, -17], [-12.7, 8.7, 37]],
  yellowPit: [[-30.4, -2.4, -8], [-17.6, 8.7, 20]],
  red: [[12.7, 0, -17], [35.4, 8.7, 37]],
  redPit: [[18, -2.4, -8], [30.4, 8.7, 20]],
  station: [[-17, 0, -27], [17, 23, 38]],
  stage: [[-17, UPPER, -27], [17, 23, 38]],
  under: [[-17, 0, -27], [17, UPPER - 0.6, 24]],
  bayEast: [[12, 0, -11], [21.8, 4.7, 8]],
  bayWest: [[-21.8, 0, -11], [-12, 4.7, 8]],
  wingEast: [[17, UPPER, -27], [30, UPPER + 8.4, 38]],
  wingWest: [[-30, UPPER, -27], [-17, UPPER + 8.4, 38]],
};

function scaled(colour, share) {
  return colour.map((value) => { return value * share; });
}

// A round cloud at a place, `size` metres to its rim. `cover` is how much of what
// lies behind it is hidden.
function puff(air, at, size, colour, share, { cover = 0.1, rank = 0, speed = 1 } = {}) {
  return { kind: PUFF, air, from: at, to: at, wide: size, end: size, light: scaled(colour, share), cover, rank, speed };
}

// Steam that billows up from one place to another: a few clouds that rise one after
// the other, grow from `wide` to `end` metres and come apart. See steamOf below.
function steam(air, from, to, wide, end, colour, share, { cover = 0.1, rank = 0, speed = 1 } = {}) {
  return { kind: STEAM, air, from, to, wide, end, light: scaled(colour, share), cover, rank, speed };
}

// Light that falls through the dusty air, from a lamp to where it lands.
function shaft(air, from, to, wide, end, colour, share, { rank = 0 } = {}) {
  return { kind: SHAFT, air, from, to, wide, end, light: scaled(colour, share), cover: 0, rank, speed: 1 };
}

const CRYPT_CARDS = [
  // The hall: thin smoke before the pods and under the lamps, a leak in the hung machine.
  shaft("hall", [6, 8.6, 6.4], [-1.6, 0, -5.4], 1.1, 4.2, TEAL, 0.05),
  puff("hall", [-4.6, 1.7, -7.6], 3.6, TEAL, 0.099),
  puff("hall", [5.4, 2.2, -9.6], 3.4, TEAL, 0.088, { rank: 1 }),
  puff("hall", [8.4, 3.2, 1.4], 3.6, TEAL, 0.08, { rank: 1 }),
  puff("hall", [-7.6, 4.6, 0.6], 4, TEAL, 0.08),
  puff("hall", [0.6, 6.8, -2], 4.4, TEAL, 0.08, { rank: 2 }),
  steam("hall", [2.3, 0.95, -13.2], [2.9, 3.4, -11.8], 0.35, 1.5, WHITE, 0.09, { rank: 1 }),
  steam("hall", [-6.9, 0.95, -13.2], [-6.2, 3.2, -11.6], 0.35, 1.5, WHITE, 0.08, { rank: 1 }),
  // The laboratory: steam that rolls up from the head of the bell and from behind
  // it, past the globes and clear of the hoses, which would cut it.
  shaft("basin", [-1.5, 7.2, 6.6], [0.8, -2.2, 10.2], 0.8, 3, TEAL, 0.1),
  steam("basin", [1.5, 2.5, 11.4], [2.5, 6.5, 10.2], 1.1, 3, COLD, 0.42, { cover: 0.26 }),
  steam("basin", [-1.5, 2.1, 10.5], [-2, 6, 9.4], 0.8, 2.3, COLD, 0.25, { cover: 0.15 }),
  puff("lab", [8.6, 2.3, 13], 3.4, TEAL, 0.192, { cover: 0.12 }),
  puff("lab", [-8.4, 1.9, 12], 3.4, TEAL, 0.16, { cover: 0.12 }),
  puff("lab", [5.2, 4.4, 18.6], 3, TEAL, 0.144, { rank: 1 }),
  puff("lab", [-5, 5, 8.6], 3.6, TEAL, 0.128, { rank: 2 }),
  puff("basin", [0.4, -1.4, 17.4], 3.4, TEAL, 0.192, { rank: 1 }),
  puff("control", [2.4, 1.4, 26], 3.4, TEAL, 0.08, { rank: 1 }),
  // The yellow room: thick and teal in the north, thin and pale under the lamps.
  shaft("yellow", [-20.1, 4.4, -16.8], [-22.4, 0.2, -1.6], 0.85, 3, TEAL, 0.12),
  shaft("yellow", [-28.4, 8.5, -9.1], [-28.8, 0, -8], 1.9, 3, PINK, 0.05),
  shaft("yellow", [-28.4, 8.5, -1.7], [-28.8, 0, -0.4], 1.9, 3, PINK, 0.05, { rank: 1 }),
  shaft("yellow", [-28.4, 8.5, 5.7], [-28.8, 0, 7], 1.9, 3, PINK, 0.05),
  shaft("yellow", [-28.4, 8.5, 12.3], [-28.8, 0, 13.6], 1.7, 2.8, PINK, 0.05, { rank: 1 }),
  puff("yellow", [-20.6, 2.6, -11.4], 4.6, TEAL, 0.24, { cover: 0.16 }),
  puff("yellow", [-27.6, 3.2, -13], 4.4, TEAL, 0.176, { cover: 0.12 }),
  puff("yellow", [-16.4, 3.4, -5.4], 4, TEAL, 0.144, { rank: 1 }),
  puff("yellow", [-31.6, 2.4, 6], 3.6, PINK, 0.047, { rank: 2 }),
  puff("yellow", [-16.6, 1.8, 20.8], 3.4, TEAL, 0.072, { rank: 1 }),
  puff("yellow", [-30, 3, 22], 4.2, PINK, 0.047, { rank: 1 }),
  // Both keep clear of the bridge and its arm, which would cut them off.
  steam("yellowPit", [-28.5, -2, 7.4], [-28.3, 4.6, 6.8], 0.6, 1.9, ROSE, 0.1, { cover: 0.12 }),
  steam("yellowPit", [-20.9, -2, 0.6], [-20.6, 3.6, 0], 0.6, 2, WHITE, 0.08, { rank: 1 }),
  puff("yellowPit", [-24, -1, 3], 3.6, PINK, 0.068, { rank: 2 }),
  // The red room: red smoke over the sunk floor, warm round the furnace.
  shaft("redPit", [26.4, 8.5, 1], [26, -2, 3.4], 2.6, 5, ROSE, 0.05),
  shaft("red", [21.6, 8.5, 12], [20.4, 0, 14.6], 1, 2.4, ROSE, 0.05, { rank: 1 }),
  puff("redPit", [24.6, 0.8, 8.4], 4.4, RED, 0.176, { cover: 0.14 }),
  puff("red", [28.8, 3.4, -10.4], 4.4, RED, 0.16, { cover: 0.12 }),
  puff("red", [17.6, 2.4, -9], 3.6, ROSE, 0.088, { rank: 1 }),
  puff("red", [31.4, 3, 9], 3.8, RED, 0.128, { rank: 1 }),
  puff("red", [22, 2.6, 23], 4.4, RED, 0.128),
  puff("red", [16.4, 1.8, 14.6], 3, ROSE, 0.072, { rank: 2 }),
  steam("red", [33, 2.4, 0.6], [32, 7.4, -0.4], 0.45, 2, WARM, 0.12, { rank: 0 }),
  // A desk on the sunk floor that has burnt out.
  steam("redPit", [22, -1.2, 6], [22.5, 4.6, 5.4], 0.7, 2.5, ROSE, 0.1, { rank: 1 }),
];

const STATION_CARDS = [
  shaft("station", [-1, 21.6, 16.4], [0.6, UPPER, 1], 1.6, 6.4, VIOLET, 0.035),
  puff("stage", [5, UPPER + 2.2, 5], 5, VIOLET, 0.038),
  puff("stage", [-8, UPPER + 3.4, -8], 6, VIOLET, 0.041, { rank: 1 }),
  puff("stage", [0, 15.6, -18], 7, VIOLET, 0.041, { rank: 1 }),
  puff("under", [-5.4, 2, 10.6], 4.6, VIOLET, 0.049),
  puff("under", [7, 1.7, -4], 4.2, VIOLET, 0.049),
  puff("under", [2, 3.4, 21.6], 4.4, PINK, 0.049, { rank: 1 }),
  puff("under", [-9, 2.4, -16], 5, VIOLET, 0.041, { rank: 2 }),
  puff("stage", [0, LEDGE + 2, 31.4], 4.4, PINK, 0.041, { rank: 1 }),
  steam("under", [3.2, 0.1, 6.4], [4, 5.6, 7.4], 0.4, 1.9, WHITE, 0.05),
  steam("under", [-6.6, 0.1, -4.4], [-7.2, 5.4, -3], 0.4, 1.8, WHITE, 0.045, { rank: 1 }),
  puff("bayEast", [18.4, 1.9, -6], 2.8, PINK, 0.024),
  puff("bayWest", [-18.4, 1.9, -6], 2.8, PINK, 0.024),
  puff("wingEast", [24.6, UPPER + 2.2, -8], 4, PINK, 0.049),
  puff("wingWest", [-24.6, UPPER + 2.2, -8], 4, PINK, 0.049),
  puff("wingEast", [21, UPPER + 3, 18], 4, VIOLET, 0.041, { rank: 1 }),
  puff("wingWest", [-21, UPPER + 3, 18], 4, VIOLET, 0.041, { rank: 1 }),
];

// Where dust floats: a middle, how far round it, the light on it and how many specks.
const CRYPT_DUST = [
  { air: "hall", at: [0, 4, -4], reach: [8, 3.4, 8], light: scaled(TEAL, 0.5), count: 110 },
  { air: "basin", at: [0, 3, 13], reach: [6.6, 4, 7], light: scaled(TEAL, 0.65), count: 130 },
  { air: "yellow", at: [-22, 3.2, -8], reach: [8, 2.8, 8], light: scaled(TEAL, 0.7), count: 120 },
  { air: "yellow", at: [-28.6, 4, 3], reach: [3, 3.6, 12], light: scaled(PINK, 0.5), count: 90 },
  { air: "redPit", at: [25.6, 2.4, 3], reach: [4.6, 4.4, 10], light: scaled(ROSE, 0.6), count: 120 },
];
const STATION_DUST = [
  { air: "stage", at: [0, 11, 3], reach: [10, 4.2, 14], light: scaled(VIOLET, 0.36), count: 130 },
  { air: "station", at: [0, 2.6, 2], reach: [14, 2.3, 14], light: scaled(PINK, 0.3), count: 110 },
];

// The haze about the lamps, for atraks-shades.js: `core` is how soft its middle is
// and `reach` where it ends. Listed by weight; a slow device draws the first ones.
function halo(at, core, reach, colour, share) {
  return { at, core, reach, light: scaled(colour, share) };
}

export const HAZE = [
  [
    halo([-20.1, 4.4, -15.6], 1.3, 17, TEAL, 0.2),
    halo([-0.6, 5.4, 8], 1.8, 13, TEAL, 0.12),
    halo([26.4, 6.8, 2], 2.4, 16, RED, 0.1),
    halo([33, 1.8, 0.6], 0.8, 9, WARM, 0.07),
    halo([-23.6, 3.6, 8.2], 1.6, 9, RED, 0.085),
    halo([4.4, 7.4, 4.6], 1.6, 13, TEAL, 0.085),
    halo([-28.4, 7.8, 2], 2, 14, PINK, 0.05),
    halo([0, 4.4, -12.4], 2, 12, TEAL, 0.055),
    halo([0, 0.6, 15.4], 1, 9, WHITE, 0.06),
  ],
  [
    halo([-1, 19, 13], 3, 26, VIOLET, 0.07),
    halo([21, 2.9, -7], 1, 9, PINK, 0.016),
    halo([-21, 2.9, -7], 1, 9, PINK, 0.016),
    halo([0, 2.8, 1], 2.4, 13, VIOLET, 0.05),
    halo([28.6, UPPER + 3, -12.6], 2, 12, PINK, 0.045),
    halo([-28.6, UPPER + 3, -12.6], 2, 12, PINK, 0.045),
    halo([0, LEDGE + 3.6, 35], 2, 12, PINK, 0.035),
    halo([0, 14, -26], 4, 22, VIOLET, 0.06),
  ],
];

// What stands in the middle of each half, [x, z, radius, top]: the bell in the
// laboratory and the stem of the round stage. Smoke goes round them.
const MIDDLES = [[EXO.x, EXO.z, 2.6, 3], [0, 0, STAGE.stem, UPPER]];

const VERTEX = `
  attribute vec4 cardFrom;
  attribute vec4 cardTo;
  attribute vec4 cardLight;
  attribute vec3 cardLook;
  attribute vec3 airFrom;
  attribute vec3 airTo;
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec2 vCard;
  varying float vWide;
  varying vec4 vLight;
  varying vec4 vLook;
  varying vec3 vAirFrom;
  varying vec3 vAirTo;
  void main() {
    float kind = cardLook.x;
    float seed = cardLook.z;
    vec3 place = mix(cardFrom.xyz, cardTo.xyz, position.y * 0.5 + 0.5);
    float wide = mix(cardFrom.w, cardTo.w, position.y * 0.5 + 0.5);
    float part = 1.0;
    float tall = wide * 2.0;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    if (kind < 1.5 || kind > 2.5) {
      place = cardFrom.xyz;
      if (kind > 2.5) {
        // Dust wanders on its own, and never gets thinner than a point of the picture.
        place += vec3(sin(uSeconds * 0.11 * cardLook.y + seed * 40.0), sin(uSeconds * 0.07 + seed * 90.0) * 0.8, cos(uSeconds * 0.09 * cardLook.y + seed * 70.0)) * 0.8;
        float far = distance(place, cameraPosition);
        float least = far * 0.0016;
        part = min(1.0, wide / max(least, 0.0001));
        part *= part * (1.0 - smoothstep(14.0, 26.0, far)) * (0.6 + 0.4 * sin(uSeconds * 0.5 + seed * 60.0));
        wide = max(wide, least);
      } else if (kind > 0.5) {
        // A cloud of steam: born small, it climbs, swells, sways and is gone at the top.
        float age = fract(uSeconds * 0.04 * cardLook.y + seed);
        place = mix(cardFrom.xyz, cardTo.xyz, age);
        place += vec3(sin(seed * 50.0 + age * 3.0), 0.0, cos(seed * 80.0 + age * 2.4)) * (0.1 + age * 0.45);
        wide = mix(cardFrom.w, cardTo.w, sqrt(age));
        tall = wide * 2.0;
        part = smoothstep(0.0, 0.26, age) * (1.0 - smoothstep(0.45, 1.0, age));
      } else {
        place += vec3(sin(uSeconds * 0.06 + seed * 9.0), sin(uSeconds * 0.045 + seed * 17.0) * 0.25, cos(uSeconds * 0.05 + seed * 23.0)) * wide * 0.1;
      }
      place += (right * position.x + up * position.y) * wide;
    } else {
      // Light turns round their own line to face the eye.
      vec3 line = cardTo.xyz - cardFrom.xyz;
      tall = length(line);
      line /= max(tall, 0.001);
      vec3 toEye = cameraPosition - place;
      float eyeFar = max(length(toEye), 0.001);
      vec3 aside = cross(line, toEye / eyeFar);
      float turned = length(aside);
      part = smoothstep(0.12, 0.5, turned);
      place += aside / max(turned, 0.001) * position.x * wide;
    }
    vPlace = place;
    vCard = position.xy;
    vWide = wide * 2.0;
    vLight = vec4(cardLight.rgb * part, cardLight.a * part);
    vLook = vec4(cardLook, tall);
    vAirFrom = airFrom;
    vAirTo = airTo;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(place, 1.0);
  }
`;

const FRAGMENT = `
  uniform sampler2D uGrain;
  uniform float uSeconds;
  uniform float uBrightness;
  uniform float uAirPart;
  uniform vec4 uMiddle;
  varying vec3 vPlace;
  varying vec2 vCard;
  varying float vWide;
  varying vec4 vLight;
  varying vec4 vLook;
  varying vec3 vAirFrom;
  varying vec3 vAirTo;
  void main() {
    float kind = vLook.x;
    float seed = vLook.z;
    float share = 0.0;
    float eyeFar = distance(vPlace, cameraPosition);
    if (kind > 2.5) {
      share = 1.0 - smoothstep(0.2, 1.0, length(vCard));
      share *= smoothstep(0.4, 1.2, eyeFar);
    } else {
      // Two layers of cloud, the second bent by the first.
      vec2 at = vec2(vCard.x * 0.5 * vWide, vCard.y * 0.5 * vLook.w) * 0.1 + vec2(seed * 7.3, seed * 3.1);
      if (kind > 1.5) {
        // Streaks along the light, which hardly change on their way.
        float streak = texture2D(uGrain, vec2(vCard.x * 0.09 + seed * 5.0 + uSeconds * 0.0011, vCard.y * 0.02 + uSeconds * 0.0008)).g;
        float edge = max(1.0 - vCard.x * vCard.x, 0.0);
        float along = vCard.y * 0.5 + 0.5;
        share = edge * edge * (0.35 + streak * 0.95) * (1.0 - along * 0.72);
      } else {
        // Steam is torn into smaller pieces than smoke, and rolls faster.
        float isSteam = step(0.5, kind);
        at *= 1.0 + isSteam * 0.35;
        vec2 rise = mix(vec2(0.0035, -0.004), vec2(0.002, -0.012), isSteam) * uSeconds * vLook.y;
        float bend = texture2D(uGrain, at * 0.6 + rise * 0.55).g;
        float cloud = texture2D(uGrain, at * 1.15 + rise + (bend - 0.5) * (0.16 - isSteam * 0.08)).g;
        float edge = max(1.0 - dot(vCard, vCard), 0.0);
        float smoke = edge * smoothstep(0.12, 0.95, cloud * 0.75 + bend * 0.3 + edge * 0.28 - 0.1);
        float body = smoothstep(0.2, 0.8, cloud * 0.7 + bend * 0.3);
        share = mix(smoke, smoothstep(0.0, 0.85, edge * 1.1 - (1.0 - body) * 0.7) * (0.6 + 0.4 * body), isSteam);
      }
      share *= smoothstep(0.7, 4.5, eyeFar);
    }
    vec3 inside = min(vPlace - vAirFrom, vAirTo - vPlace);
    vec3 soft = smoothstep(vec3(0.0), vec3(1.2, 0.8, 1.2), inside);
    if (kind > 1.5) {
      soft = smoothstep(vec3(0.0), vec3(0.4), inside);
    }
    share *= soft.x * soft.y * soft.z * uAirPart;
    float beside = smoothstep(uMiddle.z, uMiddle.z + 1.3, distance(vPlace.xz, uMiddle.xy));
    share *= max(beside, smoothstep(uMiddle.w, uMiddle.w + 0.8, vPlace.y));
    gl_FragColor = vec4(vLight.rgb * share * uBrightness, clamp(vLight.a * share, 0.0, 1.0));
  }
`;

// The same numbers from 0 to 1 every time.
function createChance(seed) {
  let state = seed;
  return function chance() {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// The specks of a patch of dust as cards.
function specksOf({ air, at, reach, light, count }, share, chance) {
  return Array.from({ length: Math.round(count * share) }, () => {
    const place = at.map((value, axis) => { return value + (chance() * 2 - 1) * reach[axis]; });
    const size = 0.006 + chance() * 0.011;
    return { kind: SPECK, air, from: place, to: place, wide: size, end: size, light: scaled(light, 0.5 + chance() * 1.6), cover: 0, rank: 0, speed: 0.5 + chance(), seed: chance() };
  });
}

// The clouds of a column of steam as cards. Their seeds lie evenly apart, as those
// say how far up each one is, so that the column never has a gap.
function steamOf(card, count, chance) {
  const start = chance();
  const share = STEAM_COUNTS.medium / count;
  return Array.from({ length: count }, (nothing, index) => {
    return { ...card, light: scaled(card.light, share), cover: card.cover * share, seed: (start + index / count) % 1 };
  });
}

// Makes the smoke of one half, CRYPT or STATION, as { mesh, dispose() }. `shared` has
// uGrain, uSeconds, uBrightness and uAirPart.
export function createSmoke(THREE, { shared, quality, half }) {
  let cards = CRYPT_CARDS;
  let dust = CRYPT_DUST;
  if (half === STATION) {
    cards = STATION_CARDS;
    dust = STATION_DUST;
  }
  const chance = createChance(911 + half - CRYPT);
  const drawn = [];
  for (const card of cards) {
    if (card.rank <= RANKS[quality] && card.kind === STEAM) {
      drawn.push(...steamOf(card, STEAM_COUNTS[quality], chance));
    } else if (card.rank <= RANKS[quality]) {
      drawn.push({ ...card, seed: chance() });
    }
  }
  for (const patch of dust) {
    drawn.push(...specksOf(patch, SPECK_SHARES[quality], chance));
  }
  const strength = STRENGTHS[quality];
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  // One list of numbers per card.
  function add(name, size, read) {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(drawn.flatMap(read)), size));
  }
  add("cardFrom", 4, ({ from, wide }) => { return [...from, wide]; });
  add("cardTo", 4, ({ to, end }) => { return [...to, end]; });
  add("cardLight", 4, ({ light, cover }) => { return [...scaled(light, strength), cover]; });
  add("cardLook", 3, ({ kind, speed, seed }) => { return [kind, speed, seed]; });
  add("airFrom", 3, ({ air }) => { return AIR[air][0]; });
  add("airTo", 3, ({ air }) => { return AIR[air][1]; });
  geometry.instanceCount = drawn.length;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...shared, uMiddle: { value: MIDDLES[half] } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // The light of a card is added as it is, and its cover dims what lies behind it.
    premultipliedAlpha: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  // After glass, marks and the round glows.
  mesh.renderOrder = 4;
  return {
    mesh,
    dispose() {
      material.dispose();
    },
  };
}
