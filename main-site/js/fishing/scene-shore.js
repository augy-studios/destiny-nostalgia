// Fishing: the shore, where the ground, the water and the rain all meet.
//
// One description of it for everyone: how far a point is from the water's
// edge, how high the beach is there, and the small waves that roll in, run
// up the bank and drain back. The ground (scene-terrain.js) is built from
// it, the water (scene-water.js) is drawn and heard from it, and the rain
// (scene-weather.js) lands on it, so nothing floats or pokes through.
//
// Each rule is written twice, once in JS and once in GLSL (SHORE_GLSL).
// Change both together. Heights are metres above the still water, and
// "inward" is metres from the still water's edge: positive out in the water,
// negative up on the land.
//
// A wave's life, as a share of its period ("since", 0 at the moment it
// breaks): it breaks at 0, its water runs up the bank until RUN_UP_ENDS and
// drains back until DRAIN_ENDS, while the next one rises a few metres out at
// ROLL_STARTS and rolls in to break at 1.

// The pond's outline is a wobbly oval, cut off in front of the camera by a
// gently winding beach at about this z, this far to each side (metres).
const NEAR_LINE_Z = -3.85;
const NEAR_HALF_WIDTH = 7;
// How softly the beach's line and the oval join (metres).
const JOIN_WIDTH = 0.6;

// The lake's outline: the same wobbly oval the old bank's hole had, and
// the one scene-water.js and scene-weather.js use to tell water from bank
// (centre, half widths in metres, and a wobble set by the pond's seed).
// A pond's settings may give its own half widths, `lake: [x, z]` (an open
// sea is just a very big one); its near side stays at LAKE_NEAR_Z.
const LAKE_NEAR_Z = -2.4;
const LAKE_RADII = [40, 22];

// The lake's outline for a pond's settings, as scene-shore.js wants it.
export function lakeOutline(settings) {
  let radii = LAKE_RADII;
  if (settings.lake !== undefined) {
    radii = settings.lake;
  }
  return { centreX: 0, centreZ: LAKE_NEAR_Z - radii[1], radiusX: radii[0], radiusZ: radii[1], seed: settings.seed };
}

// The beach: it climbs BEACH_RISE metres over BEACH_LENGTH on the land side
// and drops SHELF_DROP over SHELF_LENGTH under the water. BEACH_STRAIGHT is
// the share of the slope that is a plain ramp, so the edge is never level.
export const BEACH_RISE = 0.2;
export const BEACH_LENGTH = 1.5;
export const SHELF_DROP = 0.28;
export const SHELF_LENGTH = 1.2;
const BEACH_STRAIGHT = 0.3;

// The shares of a wave's period (see the file comment).
const RUN_UP_ENDS = 0.17;
const DRAIN_ENDS = 0.82;
const ROLL_STARTS = 0.48;
// The wet edge never drains past this (metres up the land).
const LOWEST_EDGE = 0.04;
// How much taller each step of the weather's wave scale makes a wave: a
// calm day's 4 cm becomes about 25 cm in a storm.
const CREST_GROWTH = 1.9;
// How much wider a taller wave is, and how much further out it turns white.
const CREST_WIDENING = 0.22;
// How thick the sheet of water on the bank is drawn (metres).
const SHEET_THICKNESS = 0.012;

// A number written for GLSL, always with a decimal point.
function glslNumber(value) {
  return Number(value).toFixed(4);
}

// 0 below `edgeLow`, 1 above `edgeHigh`, a smooth S between.
function smoothStep(edgeLow, edgeHigh, value) {
  const blend = Math.min(1, Math.max(0, (value - edgeLow) / (edgeHigh - edgeLow)));
  return blend * blend * (3 - 2 * blend);
}

// The z of the beach's water line at `pointX`, wandering with the pond's seed.
export function nearLineAt(pointX, seed) {
  return NEAR_LINE_Z + 0.24 * Math.sin(pointX * 0.9 + seed) + 0.12 * Math.sin(pointX * 1.7 + seed * 2.3);
}

// How far inside the water a point is, in metres (see "inward" above).
// `outline` is { centreX, centreZ, radiusX, radiusZ, seed }.
export function shoreInward(pointX, pointZ, outline) {
  const scaledX = (pointX - outline.centreX) / outline.radiusX;
  const scaledZ = (pointZ - outline.centreZ) / outline.radiusZ;
  const angle = Math.atan2(-scaledZ, scaledX);
  const wobble = 1 + Math.sin(angle * 3 + outline.seed) * 0.05 + Math.sin(angle * 7 + outline.seed * 2) * 0.025;
  const oval = (1 - Math.hypot(scaledX, scaledZ) / wobble) * Math.min(outline.radiusX, outline.radiusZ) * wobble;
  const near = nearLineAt(pointX, outline.seed) - pointZ + 6 * smoothStep(NEAR_HALF_WIDTH, NEAR_HALF_WIDTH + 3, Math.abs(pointX));
  const join = Math.max(JOIN_WIDTH - Math.abs(oval - near), 0) / JOIN_WIDTH;
  return Math.min(oval, near) - join * join * JOIN_WIDTH * 0.25;
}

// The beach's height over the still water at `inward` metres.
export function beachHeight(inward) {
  let blend = Math.min(1, -inward / BEACH_LENGTH);
  let reach = BEACH_RISE;
  if (inward > 0) {
    blend = Math.min(1, inward / SHELF_LENGTH);
    reach = -SHELF_DROP;
  }
  return reach * (BEACH_STRAIGHT * blend + (1 - BEACH_STRAIGHT) * blend * blend * (3 - 2 * blend));
}

// Which wave is at the shore at a point, and how long since it broke: the
// whole part counts waves, the fraction is its share of the period. Waves
// break a little earlier or later along the shore, so they curl in.
export function shoreBeat(pointX, pointZ, time, period, seed) {
  const shift = 0.1 * Math.sin(pointX * 0.42 + seed) + 0.05 * Math.sin(pointX * 1.1 + seed * 2) + 0.12 * Math.sin(pointZ * 0.3 + seed);
  return time / period + shift;
}

// How big wave number `index` is, 0.6 to 1.
export function shoreWaveSize(index, seed) {
  return 0.8 + 0.2 * Math.sin(index * 2.4 + seed);
}

// How much further up the bank the weather sends the waves, from the water's
// wave scale (1 calm, about 4 in a storm).
export function shoreWeatherScale(waveScale) {
  return 1 + (waveScale - 1) * 0.35;
}

// How much taller the weather makes them: a storm's waves stand well up
// before they crash.
export function shoreCrestScale(waveScale) {
  return 1 + (waveScale - 1) * CREST_GROWTH;
}

// The GLSL twins. It needs uPondCentre, uPondRadii, uPondSeed,
// uWaterWaveScale and uWaterShoreWave (period in seconds, crest height, how
// far a wave runs up the bank, how far out it rises; all metres).
//   waterShoreDistance(point)   shoreInward()
//   waterShoreGround(inward)    beachHeight()
//   waterNearShore(point)       1 at the beach in front of the camera, where
//                               the sheet of water is drawn, 0 elsewhere
//   waterShoreWave(point, inward, time, height, slope, foam, wet)
//     height  the water's height over still
//     slope   how that height changes per metre inward (the wave only)
//     foam    0 to 1, where the water is white
//     wet     metres inside the wet edge (negative is dry land)
export const SHORE_GLSL = `
uniform vec4 uWaterShoreWave;
float waterShoreDistance(vec2 point) {
  vec2 scaled = (point - uPondCentre) / uPondRadii;
  float angle = atan(-scaled.y, scaled.x);
  float wobble = 1.0 + sin(angle * 3.0 + uPondSeed) * 0.05 + sin(angle * 7.0 + uPondSeed * 2.0) * 0.025;
  float oval = (1.0 - length(scaled) / wobble) * min(uPondRadii.x, uPondRadii.y) * wobble;
  float line = ${glslNumber(NEAR_LINE_Z)} + 0.24 * sin(point.x * 0.9 + uPondSeed) + 0.12 * sin(point.x * 1.7 + uPondSeed * 2.3);
  float near = line - point.y + 6.0 * smoothstep(${glslNumber(NEAR_HALF_WIDTH)}, ${glslNumber(NEAR_HALF_WIDTH + 3)}, abs(point.x));
  float join = max(${glslNumber(JOIN_WIDTH)} - abs(oval - near), 0.0) / ${glslNumber(JOIN_WIDTH)};
  return min(oval, near) - join * join * ${glslNumber(JOIN_WIDTH * 0.25)};
}
float waterShoreGround(float inward) {
  float blend = min(1.0, -inward / ${glslNumber(BEACH_LENGTH)});
  float reach = ${glslNumber(BEACH_RISE)};
  if (inward > 0.0) {
    blend = min(1.0, inward / ${glslNumber(SHELF_LENGTH)});
    reach = ${glslNumber(-SHELF_DROP)};
  }
  return reach * (${glslNumber(BEACH_STRAIGHT)} * blend + ${glslNumber(1 - BEACH_STRAIGHT)} * blend * blend * (3.0 - 2.0 * blend));
}
float waterNearShore(vec2 point) {
  return (1.0 - smoothstep(12.0, 15.0, abs(point.x))) * smoothstep(-9.0, -7.5, point.y);
}
float waterShoreSize(float index) {
  return 0.8 + 0.2 * sin(index * 2.4 + uPondSeed);
}
void waterShoreWave(vec2 point, float inward, float time, out float height, out float slope, out float foam, out float wet) {
  float shift = 0.1 * sin(point.x * 0.42 + uPondSeed) + 0.05 * sin(point.x * 1.1 + uPondSeed * 2.0) + 0.12 * sin(point.y * 0.3 + uPondSeed);
  float beat = time / uWaterShoreWave.x + shift;
  float index = floor(beat);
  float since = beat - index;
  float weather = 1.0 + (uWaterWaveScale - 1.0) * 0.35;
  float tall = 1.0 + (uWaterWaveScale - 1.0) * ${glslNumber(CREST_GROWTH)};
  float wide = 1.0 + (tall - 1.0) * ${glslNumber(CREST_WIDENING)};
  // The water already on the bank: up quickly, back slowly.
  float run = sin(min(since / ${glslNumber(RUN_UP_ENDS)}, 1.0) * 1.5707963);
  run *= 1.0 - smoothstep(${glslNumber(RUN_UP_ENDS)}, ${glslNumber(DRAIN_ENDS)}, since);
  float uneven = 0.84 + 0.1 * sin(point.x * 1.6 + index * 2.1) + 0.06 * sin(point.x * 4.3 + index * 1.3);
  float edge = ${glslNumber(LOWEST_EDGE)} + uWaterShoreWave.z * weather * waterShoreSize(index) * uneven * run;
  wet = edge + inward;
  // The wave: the next one rolling in, or this one spending itself at the edge.
  float approach = clamp((since - ${glslNumber(ROLL_STARTS)}) / ${glslNumber(1 - ROLL_STARTS)}, 0.0, 1.0);
  float crestAt = uWaterShoreWave.w * (1.0 - approach);
  float crest = uWaterShoreWave.y * tall * waterShoreSize(index + 1.0) * smoothstep(0.0, 0.55, approach);
  if (since < 0.12) {
    crestAt = 0.0;
    crest = uWaterShoreWave.y * tall * waterShoreSize(index) * (1.0 - since / 0.12);
  }
  // Steep toward the shore, long behind.
  float reach = 0.2;
  if (inward > crestAt) {
    reach = 0.42;
  }
  // A taller wave is a wider one too.
  reach *= wide;
  float across = (inward - crestAt) / reach;
  float rise = crest * exp(-across * across);
  slope = -2.0 * across / reach * rise;
  // On the bank the water is a thin sheet lying on the beach; well past its
  // edge the mesh dips out of sight.
  height = max(waterShoreGround(inward) + ${glslNumber(SHEET_THICKNESS)}, 0.0) + rise;
  height -= 0.1 * smoothstep(0.35, 0.8, -wet);
  // White water: the crest as it nears the edge, the front of the sheet, and
  // the froth left behind it, fading as it drains.
  float breaking = exp(-across * across * 2.2) * (1.0 - smoothstep(0.25 * wide, 1.3 * wide, crestAt)) * smoothstep(0.0, 0.02, crest);
  float front = exp(-wet * wet / 0.014) * smoothstep(0.05, 0.55, run);
  float froth = (1.0 - smoothstep(0.0, 0.75, since)) * (1.0 - smoothstep(0.2 * wide, 0.9 * wide, inward)) * min(0.62 * sqrt(wide), 0.95);
  foam = clamp(max(max(breaking, front), froth), 0.0, 1.0) * step(0.0, wet + 0.1);
}
`;
