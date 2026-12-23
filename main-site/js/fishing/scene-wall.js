// Fishing: rough water against a wall, for the ponds with no beach: a dock, a
// quay, a kerb or a raft, where the water stops at a straight drop.
//
// In rain and storms a wave rolls up to the wall, hits it, and part of it goes
// back out. This file has where the wall is and how that wave moves;
// scene-wall-splash.js draws what flies up. Calm water has no such waves.
//
// A pond names its wall in its water look:
//   wall: { line: [[x, z], ...], top, strength }
//     line  the wall's edge from left to right, seen from the player, with the
//           water on its far side (no more than WALL_POINTS corners)
//     top   how high the ground is behind it, in metres
//     strength  how much of the usual waves gets there, 0 to 1 (1 if left out): less
//           in a small sheltered pool
//
// The wave is written twice, once in JS and once in GLSL (WALL_GLSL). Change
// both together. "Out" is metres from the wall into the water.

// The most corners a wall may have.
export const WALL_POINTS = 14;
// Seconds of the wave clock between two waves (that clock runs about twice as
// fast in a storm, so it's about four real seconds there).
export const WALL_PERIOD = 8.6;
// The wave comes in over the last part of that time, from this far out, and
// what bounces back is gone by OUT_ENDS.
const IN_STARTS = 0.45;
const IN_FROM = 6;
const OUT_ENDS = 0.5;
const OUT_TO = 5.5;
// The height of the biggest wave (metres), and the share of it that goes back.
const TALLEST = 0.3;
const BOUNCED = 0.6;
// The share of a period in which it sinks from the one to the other.
const SINK_ENDS = 0.12;
// Past an open end of the wall a wave dies down over this many metres.
const END_REACH = 1.5;
// Half the width of a wave in front of its top and behind it (metres).
const FRONT_WIDTH = 0.5;
const BACK_WIDTH = 1.1;
// No wave is drawn further out than this.
const REACH = IN_FROM + 3;
// Water this calm (the wave scale is 1 on a still day) makes no waves here,
// and the wildest is this much rougher.
const CALM_SCALE = 1.15;
const ROUGHEST = 2.4;

// A number written for GLSL, always with a decimal point.
function glslNumber(value) {
  return Number(value).toFixed(4);
}

// 0 below `edgeLow`, 1 above `edgeHigh`, a smooth S between.
function smoothStep(edgeLow, edgeHigh, value) {
  const blend = Math.min(1, Math.max(0, (value - edgeLow) / (edgeHigh - edgeLow)));
  return blend * blend * (3 - 2 * blend);
}

// How rough the water is at the wall, 0 (no waves) to 1, from its wave scale.
// `strength` is the wall's own, if it has one.
export function wallRoughness(waveScale, strength = 1) {
  return strength * Math.min(1, Math.max(0, (waveScale - CALM_SCALE) / ROUGHEST));
}

// How big wave number `index` is, 0.35 to 1: mostly middling ones, with a big
// one every few.
export function wallWaveSize(index, seed) {
  const swell = 0.5 + 0.5 * Math.sin(index * 2.1 + seed);
  return 0.35 + 0.65 * swell * swell;
}

// Where the waves are at `time` on the wave clock: { index, since }, the last
// wave to hit the wall and the share of a period gone by since it did.
export function wallBeat(time) {
  const beat = time / WALL_PERIOD;
  const index = Math.floor(beat);
  return { index, since: beat - index };
}

// The two waves in front of the wall at that moment, as the shader wants them:
// [how far out the next one is, its height, how far out the last one has gone
// back, its height].
export function wallWaves(beat, roughness, seed) {
  const approach = Math.max(0, (beat.since - IN_STARTS) / (1 - IN_STARTS));
  const inHeight = TALLEST * roughness * wallWaveSize(beat.index + 1, seed) * smoothStep(0, 0.6, approach);
  const leaving = Math.min(1, beat.since / OUT_ENDS);
  const kept = 1 - (1 - BOUNCED) * smoothStep(0, SINK_ENDS, beat.since);
  const outHeight = TALLEST * kept * roughness * wallWaveSize(beat.index, seed) * (1 - leaving);
  return [IN_FROM * (1 - approach), inHeight, OUT_TO * leaving, outHeight];
}

// Where a point is from the wall: { nearest, side, past }. nearest is the distance
// to its edge in metres, side is 1 out in the water and -1 behind the wall, and past
// is how far beyond an open end of the wall it lies (0 anywhere else).
function placeAtWall(pointX, pointZ, line) {
  let nearest = Infinity;
  let side = 1;
  let past = 0;
  for (let index = 0; index + 1 < line.length; index += 1) {
    const alongX = line[index + 1][0] - line[index][0];
    const alongZ = line[index + 1][1] - line[index][1];
    const fromX = pointX - line[index][0];
    const fromZ = pointZ - line[index][1];
    const reached = (fromX * alongX + fromZ * alongZ) / (alongX * alongX + alongZ * alongZ);
    const share = Math.min(1, Math.max(0, reached));
    const offsetX = fromX - alongX * share;
    const offsetZ = fromZ - alongZ * share;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance < nearest) {
      nearest = distance;
      side = 1;
      if (alongZ * offsetX - alongX * offsetZ < 0) {
        side = -1;
      }
      past = 0;
      if (index === 0 && reached < 0) {
        past = -reached * Math.hypot(alongX, alongZ);
      }
      if (index + 2 === line.length && reached > 1) {
        past = (reached - 1) * Math.hypot(alongX, alongZ);
      }
    }
  }
  return { nearest, side, past };
}

// How far out in the water a point is from the wall's edge; negative behind it.
export function wallDistance(pointX, pointZ, line) {
  const place = placeAtWall(pointX, pointZ, line);
  return place.nearest * place.side;
}

// One wave's height at `out`, its top at `crestAt`.
function crestHeight(out, crestAt, height) {
  let width = FRONT_WIDTH;
  if (out > crestAt) {
    width = BACK_WIDTH;
  }
  const across = (out - crestAt) / width;
  return height * Math.exp(-across * across);
}

// How much the wall's waves lift the water at a point. `waves` is wallWaves().
export function wallWaveHeight(pointX, pointZ, line, waves) {
  const place = placeAtWall(pointX, pointZ, line);
  if ((place.side < 0 && place.past <= 0) || place.nearest > REACH) {
    return 0;
  }
  const uneven = (0.82 + 0.18 * Math.sin(pointX * 1.3)) * (1 - smoothStep(0, END_REACH, place.past));
  return (crestHeight(place.nearest, waves[0], waves[1]) + crestHeight(place.nearest, waves[2], waves[3])) * uneven;
}

// The uniforms WALL_GLSL needs, for a pond with no wall.
export function wallUniforms() {
  return {
    uWaterWallLine: { value: new Float32Array(WALL_POINTS * 2) },
    uWaterWallCount: { value: 0 },
    uWaterWallWaves: { value: new Float32Array(4) },
  };
}

// The GLSL twin. The uniforms are uWaterWallLine (the corners), uWaterWallCount
// (how many, 0 for a pond with a beach) and uWaterWallWaves (wallWaves()).
//   waterWallWave(point, height, slope, foam)
//     height  how much the waves lift the water there
//     slope   how that changes per metre, across and along the scene
//     foam    0 to 1, where the water is white
export const WALL_GLSL = `
uniform vec2 uWaterWallLine[${WALL_POINTS}];
uniform float uWaterWallCount;
uniform vec4 uWaterWallWaves;
vec3 waterWallOut(vec2 point, out float past) {
  past = 0.0;
  float nearest = 1000.0;
  vec2 away = vec2(0.0, -1.0);
  float side = 1.0;
  for (int index = 0; index < ${WALL_POINTS - 1}; index++) {
    if (float(index) + 1.5 > uWaterWallCount) {
      break;
    }
    vec2 along = uWaterWallLine[index + 1] - uWaterWallLine[index];
    vec2 from = point - uWaterWallLine[index];
    float reached = dot(from, along) / dot(along, along);
    vec2 offset = from - along * clamp(reached, 0.0, 1.0);
    float metres = length(offset);
    if (metres < nearest) {
      nearest = metres;
      side = 1.0;
      if (along.y * offset.x - along.x * offset.y < 0.0) {
        side = -1.0;
      }
      away = offset / max(metres, 0.0001);
      past = 0.0;
      if (index == 0 && reached < 0.0) {
        past = -reached * length(along);
      }
      if (float(index) + 2.5 > uWaterWallCount && reached > 1.0) {
        past = (reached - 1.0) * length(along);
      }
    }
  }
  // Past an open end there is water on both sides.
  if (past > 0.0) {
    side = 1.0;
  }
  return vec3(nearest * side, away);
}
vec2 waterWallCrest(float outward, float crestAt, float height) {
  float width = ${glslNumber(FRONT_WIDTH)};
  if (outward > crestAt) {
    width = ${glslNumber(BACK_WIDTH)};
  }
  float across = (outward - crestAt) / width;
  float rise = height * exp(-across * across);
  return vec2(rise, -2.0 * across / width * rise);
}
void waterWallWave(vec2 point, out float height, out vec2 slope, out float foam) {
  height = 0.0;
  slope = vec2(0.0);
  foam = 0.0;
  if (uWaterWallCount < 1.5 || uWaterWallWaves.y + uWaterWallWaves.w < 0.0005) {
    return;
  }
  float past;
  vec3 wall = waterWallOut(point, past);
  if (wall.x < 0.0 || wall.x > ${glslNumber(REACH)}) {
    return;
  }
  float ending = 1.0 - smoothstep(0.0, ${glslNumber(END_REACH)}, past);
  float uneven = (0.82 + 0.18 * sin(point.x * 1.3)) * ending;
  vec2 coming = waterWallCrest(wall.x, uWaterWallWaves.x, uWaterWallWaves.y);
  vec2 going = waterWallCrest(wall.x, uWaterWallWaves.z, uWaterWallWaves.w);
  height = (coming.x + going.x) * uneven;
  slope = wall.yz * (coming.y + going.y) * uneven;
  // White water: the top of a tall wave close to the wall, and the froth it
  // leaves there, thinning as it drifts out.
  float tall = smoothstep(0.05, 0.22, uWaterWallWaves.y);
  float breaking = tall * smoothstep(0.55, 1.0, coming.x / max(uWaterWallWaves.y, 0.0001)) * (1.0 - smoothstep(1.2, 3.2, uWaterWallWaves.x));
  float left = smoothstep(0.02, 0.12, uWaterWallWaves.w);
  float froth = left * (1.0 - smoothstep(0.25 + uWaterWallWaves.z * 0.35, 0.9 + uWaterWallWaves.z * 0.75, wall.x));
  foam = clamp(max(breaking * 0.8, froth), 0.0, 1.0) * ending;
}
`;
