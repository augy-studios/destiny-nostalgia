// orbs-trails.js: the trail each orb of Explore draws behind it, one kind for
// each colour: flames, lightning, dark smoke, frost, braided threads, crossing
// strands and a soft ribbon of light. All of it is our own design, made only of
// numbers and shader code.
//
// Every orb has a chain: the places it has been, the newest first, with how
// long ago that was and how fast it flew there. Each frame the chain is read
// off at even steps and sent to the graphics card as one small texture. The
// shaders make everything else from it, in two draw calls for all trails
// together: strips along the path (up to four lanes each, and one that lies on
// the water as light), and the loose bits (embers, sparks, crystals, motes).
//
// The pattern of a trail belongs to the places, not to the orb: flames and
// crystals hang in the air where they began, and the orb flies away from them.
// At high speed the pattern is stretched, or it would be too fine to see.
//
// The trail of Arc is made after Matterspark: see orbs-matterspark.js.

import { ARC, ARC_REACH, MATTERSPARK_TRAIL, STEADY, STEADY_NUMBERS, STEADY_SIZE, writeCharge } from "./orbs-matterspark.js";
import { SHARED, TONE } from "./orbs-shaders.js";

// A trail is never longer than this, in metres.
export const TRAIL_LENGTH_MOST = 60;
// This long after the orb flew by, the last of its trail is gone.
export const TRAIL_SECONDS = 1.9;
// So many trails are drawn at once, the nearest ones: 9 orbs, and some more.
export const TRAILS_MOST = 12;

// Places kept in a chain, and places sent to the graphics card.
const CHAIN_POINTS = 40;
const SAMPLES = 32;
const CHAIN_STEP_LEAST = 0.1;
// Slower than the first speed there is no trail, from the second on a full one.
const SPEED_LEAST = 0.35;
const SPEED_FULL = 4;
// A trail longer than this has its pattern stretched.
const PATTERN_LENGTH = 5;
// Rows of the texture for each trail: places, ages, facts about the whole.
const ROWS = 3;

// Three.js's own numbers for FloatType, the filters and the wrapping, which the
// site's trimmed copy doesn't hand out by name.
const FLOAT_TYPE = 1015;
const NEAREST_FILTER = 1003;
const LINEAR_FILTER = 1006;
const REPEAT_WRAPPING = 1000;

// How finely the trails are drawn, by quality.
const DETAIL = {
  low: { lanes: 3, hasWaterLight: false, steps: 40, bits: 16 },
  medium: { lanes: 4, hasWaterLight: true, steps: 92, bits: 40 },
  high: { lanes: 4, hasWaterLight: true, steps: 120, bits: 52 },
};
// The lane that lies on the water, for the shader.
const WATER_LANE = 9;

/** The numbers for a quality; "ultra" and anything unknown look like "high". */
export function trailDetail(quality) {
  if (quality === "low" || quality === "medium") {
    return DETAIL[quality];
  }
  return DETAIL.high;
}

/* ---- The chain: plain numbers, tested in Node --------------------------- */

/** How long a trail is at a steady speed, in metres. */
export function trailLengthAt(speed) {
  return Math.min(TRAIL_LENGTH_MOST, 0.5 * speed + 0.008 * speed * speed);
}

/** How much longer than that the trail of a colour is. */
export function trailReachOf(colour) {
  if (colour === ARC) {
    return ARC_REACH;
  }
  return 1;
}

/** How strong a trail is that begins at this speed, from 0 to 1. */
export function trailStrengthAt(speed) {
  const share = Math.min(1, Math.max(0, (speed - SPEED_LEAST) / (SPEED_FULL - SPEED_LEAST)));
  return share * (2 - share);
}

/** An empty chain. Everything it will ever need is made here. */
export function createChain() {
  return {
    // Places as x, y, z. The first is always where the orb is right now.
    places: new Float64Array(CHAIN_POINTS * 3),
    // How far along the pattern each place lies, how long ago it was, how strong.
    patterns: new Float64Array(CHAIN_POINTS),
    ages: new Float64Array(CHAIN_POINTS),
    strengths: new Float64Array(CHAIN_POINTS),
    count: 0,
    length: 0,
    // How much longer it is than trailLengthAt() says; set by trailReachOf().
    reach: 1,
    // Whether anything of it can be seen.
    isAlive: false,
  };
}

/** Empties a chain and begins it again at one place. */
export function restartChain(chain, x, y, z) {
  chain.places[0] = x;
  chain.places[1] = y;
  chain.places[2] = z;
  chain.patterns[0] = 0;
  chain.ages[0] = 0;
  chain.strengths[0] = 0;
  chain.count = 1;
  chain.length = 0;
  chain.isAlive = false;
}

/** Keeps the place the orb has just reached as a fixed link of the chain. */
function keepPlace(chain) {
  chain.places.copyWithin(3, 0, (CHAIN_POINTS - 1) * 3);
  chain.patterns.copyWithin(1, 0, CHAIN_POINTS - 1);
  chain.ages.copyWithin(1, 0, CHAIN_POINTS - 1);
  chain.strengths.copyWithin(1, 0, CHAIN_POINTS - 1);
  chain.count = Math.min(CHAIN_POINTS, chain.count + 1);
}

/** Metres from the orb to the place `point` of its chain, straight. */
function gapTo(chain, point) {
  const places = chain.places;
  return Math.hypot(places[0] - places[point * 3], places[1] - places[point * 3 + 1], places[2] - places[point * 3 + 2]);
}

/**
 * Moves a chain on by `delta` seconds to where the orb is now. Somebody who
 * was put somewhere else begins again, or a line would be drawn across the map.
 */
export function moveChain(chain, x, y, z, speed, delta) {
  const places = chain.places;
  const moved = Math.hypot(x - places[0], y - places[1], z - places[2]);
  if (chain.count === 0 || moved > Math.max(3, speed * delta * 4)) {
    restartChain(chain, x, y, z);
    keepPlace(chain);
    return;
  }
  places[0] = x;
  places[1] = y;
  places[2] = z;
  // It grows quickly and shrinks slowly, so it lingers when the orb stops.
  const wanted = Math.min(TRAIL_LENGTH_MOST, trailLengthAt(speed) * chain.reach);
  let easeSeconds = 0.25;
  if (wanted < chain.length) {
    easeSeconds = 1.4;
  }
  chain.length += (wanted - chain.length) * (1 - Math.exp(-delta / easeSeconds));
  const stretch = Math.max(1, chain.length / PATTERN_LENGTH);
  chain.patterns[0] += moved / stretch;
  chain.strengths[0] = trailStrengthAt(speed);
  let strongest = chain.strengths[0];
  for (let point = 1; point < chain.count; point += 1) {
    chain.ages[point] += delta;
    if (chain.ages[point] < TRAIL_SECONDS) {
      strongest = Math.max(strongest, chain.strengths[point]);
    }
  }
  chain.isAlive = strongest > 0.01 && chain.length > 0.05;
  if (!chain.isAlive && chain.patterns[0] > 500) {
    // Nobody sees it now: begin counting again, so the numbers stay exact.
    restartChain(chain, x, y, z);
    keepPlace(chain);
    return;
  }
  if (gapTo(chain, 1) >= Math.max(CHAIN_STEP_LEAST, chain.length / (CHAIN_POINTS - 6))) {
    keepPlace(chain);
  }
}

/**
 * Reads a chain off at even steps, from the orb back to its end, and writes
 * SAMPLES places as seen from the eye into `numbers` from `start` on (four
 * numbers each): first the row x, y, z, pattern, then the row age, strength,
 * metres from the orb, 0. Returns the metres it covers.
 */
export function readChain(chain, eye, numbers, start) {
  const { places, patterns, ages, strengths } = chain;
  let whole = 0;
  for (let point = 1; point < chain.count; point += 1) {
    const here = point * 3;
    whole += Math.hypot(places[here] - places[here - 3], places[here + 1] - places[here - 2], places[here + 2] - places[here - 1]);
  }
  const covered = Math.min(whole, chain.length);
  let point = 0;
  // Metres from the orb to the link before `point + 1`, and that link's length.
  let passed = 0;
  let link = linkLength(places, 0);
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    const metres = covered * sample / (SAMPLES - 1);
    while (passed + link < metres && point < chain.count - 2) {
      passed += link;
      point += 1;
      link = linkLength(places, point);
    }
    let share = 0;
    if (link > 0.000001) {
      share = Math.min(1, (metres - passed) / link);
    }
    const from = point * 3;
    const to = Math.min(chain.count - 1, point + 1);
    const place = start + sample * 4;
    numbers[place] = places[from] + (places[to * 3] - places[from]) * share - eye.x;
    numbers[place + 1] = places[from + 1] + (places[to * 3 + 1] - places[from + 1]) * share - eye.y;
    numbers[place + 2] = places[from + 2] + (places[to * 3 + 2] - places[from + 2]) * share - eye.z;
    numbers[place + 3] = patterns[point] + (patterns[to] - patterns[point]) * share;
    const second = place + SAMPLES * 4;
    numbers[second] = ages[point] + (ages[to] - ages[point]) * share;
    numbers[second + 1] = strengths[point] + (strengths[to] - strengths[point]) * share;
    numbers[second + 2] = metres;
    numbers[second + 3] = 0;
  }
  return covered;
}

/** The length of the link between a place of the chain and the next one. */
function linkLength(places, point) {
  const here = point * 3;
  if (here + 5 >= places.length) {
    return 0;
  }
  return Math.hypot(places[here + 3] - places[here], places[here + 4] - places[here + 1], places[here + 5] - places[here + 2]);
}

/* ---- Shaders ------------------------------------------------------------ */

// What both vertex shaders share: reading the texture.
const CHAIN_READING = `
  uniform sampler2D uChain;
  uniform vec3 uOrigin;
  const int LAST = ${SAMPLES - 1};
  const float LIFE = ${TRAIL_SECONDS.toFixed(1)};

  vec4 placeAt(int trail, int index) {
    return texelFetch(uChain, ivec2(clamp(index, 0, LAST), trail * ${ROWS}), 0);
  }

  vec4 factsAt(int trail, int index) {
    return texelFetch(uChain, ivec2(clamp(index, 0, LAST), trail * ${ROWS} + 1), 0);
  }

  // The way a line points, or 'instead' when it is too short to say.
  vec3 wayOf(vec3 line, float least, vec3 instead) {
    float size = length(line);
    if (size > least) {
      return line / size;
    }
    return instead;
  }

  // How far gone the trail is at a place, 0 to 1: by age, or by the distance.
  float goneAt(vec4 facts, float whole) {
    return clamp(max(facts.x / LIFE, facts.z / max(whole, 0.05)), 0.0, 1.0);
  }

  // Nothing may cover your sight: close to the eye everything turns clear.
  // Your own trail begins right under it, so it gives way sooner.
  float clearNearEye(float away, float isOwn) {
    return smoothstep(0.55 + 0.35 * isOwn, 1.7 + 0.9 * isOwn, away);
  }

  // From some metres on, a trail keeps its size on the screen.
  float grownAt(float away) {
    return clamp(away * 0.055, 1.0, 40.0);
  }
`;

const STRIP_VERTEX = `
  ${SHARED}
  ${CHAIN_READING}
  const float ARC = ${ARC}.0;
  // position: how far along the trail (0 to 1), side (-1 or 1), lane.
  attribute float trail;
  varying vec4 vWeave;   // pattern, side, how far gone, metres from the orb
  varying vec4 vLook;    // colour index, lane, its own random number, how shown
  varying vec4 vShape;   // how much "side" is up (Arc: how wild it is), half width, stretch, growth

  // Where a lane runs beside the path: x sideways, y up from the path, z straight up.
  vec3 besidePath(float kind, float lane, float pattern, float gone, float age, float moment, float seed) {
    float early = smoothstep(0.0, 0.45, gone);
    if (kind < 0.5) {
      // Solar: sheets of flame that curl and are carried up.
      float sideways = (grain(vec2(pattern * 2.3 + lane * 17.0, moment * 1.1 + seed * 9.0)) - 0.5) * 0.42 * early;
      float curl = (grain(vec2(pattern * 2.6 + lane * 9.0, 40.0 + moment * 1.7)) - 0.5) * 0.2 * early;
      return vec3(sideways, curl, 0.04 + 0.3 * age + 0.12 * gone + 0.03 * lane);
    }
    if (kind < 1.5) {
      // Arc: the smoke follows the path and lifts a little; the two nets of
      // lightning wind round it on opposite sides.
      if (lane < 0.5) {
        return vec3(0.0, 0.0, 0.05 * gone);
      }
      float turn = pattern * 1.3 + lane * 1.571;
      return vec3(cos(turn), sin(turn), 0.0) * 0.075 * early;
    }
    if (kind < 2.5) {
      if (lane < 0.5) {
        float sway = (grain(vec2(pattern * 1.7, moment * 0.5 + seed * 5.0)) - 0.5) * 0.16 * early;
        return vec3(sway, -sway * 0.6, 0.0);
      }
      // Void: arms of smoke that wind round the path and are drawn into it.
      float turn = pattern * 3.3 + lane * 2.094 - moment * 1.7 - gone * 2.5 + 1.6 * grain(vec2(pattern * 2.1, lane * 5.0 + moment * 0.4));
      float reach = mix(0.27, 0.03, smoothstep(0.05, 0.95, gone)) * smoothstep(0.0, 0.12, gone + 0.02);
      return vec3(cos(turn), sin(turn), 0.0) * reach;
    }
    if (kind < 3.5) {
      // Stasis: the mist is heavy and sinks, the frost stays where it grew.
      return vec3(0.0, 0.0, -0.2 * gone * step(lane, 0.5));
    }
    if (kind < 4.5) {
      // Strand: a braid of three that comes loose, and one end that waves.
      float slack = 1.0 + 1.5 * gone * gone;
      float sag = -0.2 * gone * gone * gone - 0.12 * max(age - 0.6, 0.0);
      if (lane > 2.5) {
        float wave = pattern * 3.4 + moment * 2.3 + seed * 6.0;
        return vec3(sin(wave) * 0.2, cos(wave * 0.83) * 0.22, 0.0) * early + vec3(0.0, 0.0, sag);
      }
      float turn = pattern * 5.4 + lane * 2.094 + moment * 0.6;
      float loose = (grain(vec2(pattern * 2.0 + lane * 7.0, moment * 0.9)) - 0.5) * 0.3 * gone;
      return vec3(sin(turn) * 0.13 * slack + loose, sin(turn * 2.0) * 0.065 * slack, sag);
    }
    if (kind < 5.5) {
      // Prismatic: two light strands turn one way, two dark ones the other.
      float way = 1.0 - 2.0 * step(1.5, lane);
      float turn = (pattern * 4.0 + moment * 0.7) * way + mod(lane, 2.0) * 3.1416 + seed;
      float reach = 0.15 * smoothstep(0.0, 0.2, gone + 0.04) * (1.0 + 0.5 * gone);
      return vec3(cos(turn), sin(turn), 0.0) * reach;
    }
    // Light: one calm ribbon that rises and sinks like breath.
    float breath = sin(pattern * 1.9 + moment * 0.8 + lane * 1.7) * 0.075 * early;
    return vec3(breath * 0.7, breath, 0.05 * gone);
  }

  // Half the width of a lane, in metres; 0 for a lane this colour doesn't use.
  float widthOf(float kind, float lane, float gone) {
    if (kind < 0.5) { return (0.27 - 0.05 * lane) * (1.0 - 0.15 * gone) * step(lane, 2.5); }
    if (kind < 1.5) {
      if (lane < 0.5) { return 0.33 + 0.13 * gone; }
      return 0.29;
    }
    if (kind < 2.5) {
      if (lane < 0.5) { return 0.19 * (1.0 - 0.45 * gone); }
      return 0.15 * (1.0 - 0.4 * gone);
    }
    if (kind < 3.5) {
      if (lane < 0.5) { return 0.3; }
      return 0.13 * step(lane, 1.5);
    }
    if (kind < 4.5) { return 0.056; }
    if (kind < 5.5) { return 0.055 - 0.005 * step(1.5, lane); }
    if (lane < 0.5) { return 0.16; }
    if (lane < 1.5) { return 0.045; }
    return 0.36 * step(lane, 2.5);
  }

  void main() {
    int row = int(trail + 0.5);
    vec4 look = texelFetch(uChain, ivec2(0, row * ${ROWS} + 2), 0);
    vec4 more = texelFetch(uChain, ivec2(1, row * ${ROWS} + 2), 0);
    float lane = position.z;
    float isWater = step(${WATER_LANE}.0 - 0.5, lane);

    // The place on the path, on a smooth curve through the four next to it.
    float along = position.x * float(LAST);
    int index = int(min(floor(along), float(LAST - 1)));
    float part = along - float(index);
    vec4 before = placeAt(row, index - 1);
    vec4 from = placeAt(row, index);
    vec4 to = placeAt(row, index + 1);
    vec4 after = placeAt(row, index + 2);
    vec3 firstWay = (to.xyz - before.xyz) * 0.5;
    vec3 secondWay = (after.xyz - from.xyz) * 0.5;
    float square = part * part;
    float cube = square * part;
    vec3 place = (2.0 * cube - 3.0 * square + 1.0) * from.xyz + (cube - 2.0 * square + part) * firstWay
      + (3.0 * square - 2.0 * cube) * to.xyz + (cube - square) * secondWay;
    vec3 way = mix(firstWay, secondWay, part);
    way = wayOf(way, 0.00001, vec3(0.0, 0.0, 1.0));
    float pattern = mix(from.w, to.w, part);
    vec4 facts = mix(factsAt(row, index), factsAt(row, index + 1), part);
    float gone = goneAt(facts, look.z);
    float stretch = max(1.0, look.z / ${PATTERN_LENGTH}.0);

    float away = length(place);
    float grown = grownAt(away);
    float moment = uSeconds * uMotion;
    float width;
    vec3 across;
    float upness = 0.0;
    bool isArc = isColour(look.x, ARC);
    float energy = 0.0;
    if (isArc) {
      // How wild it is right now; a burst makes it wilder for a moment.
      vec4 charge = texelFetch(uChain, ivec2(4, row * ${ROWS} + 2), 0);
      energy = clamp(charge.x + 0.6 * charge.y * smoothstep(0.0, 0.3, 1.0 - charge.y), 0.0, 1.0);
    }
    float shown = facts.y * look.w * (1.0 - smoothstep(0.5, 1.0, facts.z / max(look.z, 0.05)))
      * (1.0 - smoothstep(0.35, 1.0, facts.x / LIFE));
    if (isWater > 0.5) {
      // Light on the water: a strip that lies flat under the path.
      float height = place.y - more.y;
      across = cross(way, vec3(0.0, 1.0, 0.0));
      across = wayOf(across, 0.05, vec3(1.0, 0.0, 0.0));
      width = 0.5 + 0.25 * clamp(height, 0.0, 3.0);
      // It lies where a mirror would show it, like the pool under the orb.
      float flatAway = max(length(place.xz), 0.001);
      float over = max(height, 0.0);
      place.xz *= 1.0 - min(flatAway * over / (over + max(0.05, -more.y)), 4.0) / flatAway;
      place.y = more.y + 0.035 + min(away * 0.0015, 0.2);
      shown *= step(1.5, more.z) * (1.0 - smoothstep(0.8, 4.0, height)) * (1.0 - smoothstep(50.0, 90.0, away));
      // The pool lights the first part. Seen flat, a short fade would look cut off.
      shown *= smoothstep(0.0, clamp(look.z * 0.6, 0.3, 3.0), facts.z) * (1.0 - 0.45 * more.w);
    } else if (isArc && abs(lane - 2.0) < 0.5) {
      // Arc: this strip doesn't follow the path. It is the bolt to the ground.
      vec4 goal = texelFetch(uChain, ivec2(2, row * ${ROWS} + 2), 0);
      vec4 start = texelFetch(uChain, ivec2(3, row * ${ROWS} + 2), 0);
      vec3 line = goal.xyz - start.xyz;
      place = start.xyz + line * position.x;
      across = wayOf(cross(line, place), 0.0001, vec3(1.0, 0.0, 0.0));
      width = 0.2;
      away = length(place);
      // How many corners it has. The half keeps it clear of the next number.
      grown = texelFetch(uChain, ivec2(4, row * ${ROWS} + 2), 0).z + 0.5;
      pattern = position.x;
      facts.z = length(line);
      look.y = start.w;
      shown = goal.w * look.w * clearNearEye(away, more.w) * (1.0 - smoothstep(40.0, 70.0, away));
    } else {
      vec3 sideways = normalize(cross(way, normalize(vec3(0.013, 1.0, 0.021))));
      vec3 upwards = cross(sideways, way);
      vec3 beside = besidePath(look.x, lane, pattern, gone, facts.x * uMotion, moment, look.y);
      vec3 further = besidePath(look.x, lane, pattern - 0.05, gone, facts.x * uMotion, moment, look.y);
      float opening = smoothstep(0.0, 0.3, facts.z) * grown;
      vec3 shift = (sideways * beside.x + upwards * beside.y + vec3(0.0, beside.z, 0.0)) * opening;
      vec3 shiftOn = (sideways * further.x + upwards * further.y + vec3(0.0, further.z, 0.0)) * opening;
      place += shift;
      // Wide sheets keep to the path's own way, or they would fold over.
      float follows = 1.0;
      if (look.x < 0.5) {
        follows = 0.25;
      } else if (abs(look.x - 2.0) < 0.5) {
        follows = 0.6;
      } else if (isArc) {
        follows = 0.3;
      }
      way = normalize(way * 0.05 * stretch + (shiftOn - shift) * follows);
      // Across the strip: at right angles to its way and to your look at it.
      // Seen end on there is no such line, so it lies level there.
      vec3 sight = normalize(place);
      across = cross(way, sight);
      float slant = length(across);
      vec3 level = normalize(cross(sight, normalize(vec3(0.017, 1.0, 0.011))));
      if (isArc && lane > 2.5) {
        // Seen from behind, the two nets of Arc stand crosswise.
        level = cross(sight, level);
      }
      if (dot(across, level) < 0.0) {
        level = -level;
      }
      across = normalize(mix(level, across / max(slant, 0.0001), smoothstep(0.02, 0.25, slant)));
      width = widthOf(look.x, lane, gone) * grown;
      // The trail of Arc comes out of a wide veil, the others out of a point.
      float narrow = 0.45;
      if (isArc) {
        narrow = 0.85;
      }
      width *= mix(narrow, 1.0, smoothstep(0.0, 0.35, facts.z));
      // A thread that turns towards the eye grows thin, or it would show a kink.
      if (look.x > 3.5 && look.x < 5.5) {
        width *= mix(0.08, 1.0, smoothstep(0.0, 0.55, slant));
      }
      // Close by and seen end on, a strip would spread over the view like a fan.
      float close = 1.0 - smoothstep(3.0, 9.0, away);
      float turned = smoothstep(0.02, 0.45, length(cross(sight, normalize(mix(firstWay, secondWay, part) + vec3(0.00001)))));
      width *= mix(1.0, 0.35 + 0.65 * turned, close) * (1.0 - 0.45 * more.w);
      shown *= mix(1.0, 0.3 + 0.7 * turned, close);
      upness = across.y;
      if (isArc) {
        width *= 0.85 + 0.3 * energy;
        upness = energy;
        // Where the path points at the eye the strip turns over, and all that
        // is painted on it would show as a prickly tangle.
        shown *= mix(0.05 + 0.95 * turned * turned, turned * turned, step(0.5, lane));
        // Just after the start the path is still short: it must not end in a line.
        float covered = factsAt(row, LAST).z;
        shown *= 1.0 - smoothstep(0.6, 1.0, facts.z / max(covered, 0.01));
      }
      if (width <= 0.0) {
        shown = 0.0;
      }
      shown *= clearNearEye(away, more.w) * (1.0 - 0.3 * more.w) * (1.0 - smoothstep(1400.0, 2200.0, away));
    }
    vWeave = vec4(pattern, position.y, gone, facts.z);
    vLook = vec4(look.x, lane, look.y, shown);
    vShape = vec4(upness, width, stretch, grown);
    if (shown <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 fromEye = place + across * width * position.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(uOrigin + fromEye, 1.0);
    if (isWater > 0.5) {
      // The water heaves: tested as if it lay a little nearer (see the pools).
      float eyeHeight = max(0.05, -more.y);
      float nearer = max(max(1.0 - 0.3 / eyeHeight, 1.0 - 1.5 / max(away, 0.1)), 0.5);
      gl_Position.z += projectionMatrix[3][2] * (1.0 / nearer - 1.0);
    }
  }
`;

const STRIP_FRAGMENT = `
  ${SHARED}
  uniform float uStrength;
  varying vec4 vWeave;
  varying vec4 vLook;
  varying vec4 vShape;

  // A thin bright line where 'away' is 0.
  float thread(float away, float width) {
    return width * width / (away * away + width * width);
  }

  ${MATTERSPARK_TRAIL}

  // One row of ice splinters, each with its own length, lean and lit side.
  // Returns their colour, and how much of the place they cover.
  vec4 splinters(float run, float side, float row) {
    float number = floor(run) + row;
    float part = fract(run);
    float luck = chance(number * 1.31);
    float lean = (chance(number * 2.17 + 4.0) - 0.5) * 0.9;
    // Blunt towards the orb, drawn out to a point behind it.
    float peak = 0.62 + 0.2 * luck;
    float reach = min(part / peak, (1.0 - part) / (1.0 - peak)) * (0.16 + 0.26 * chance(number * 3.7));
    float middle = lean * (1.0 - part) * 0.8;
    float across = side - middle;
    float soft = fwidth(side) * 1.2 + 0.012;
    float ice = smoothstep(0.0, soft, reach - abs(across));
    float ridge = smoothstep(-soft, soft, across - (luck - 0.5) * reach);
    float edge = smoothstep(soft * 2.5 + 0.05, 0.0, reach - abs(across));
    vec3 face = mix(vec3(0.03, 0.09, 0.5), vec3(0.2, 0.5, 1.15), ridge) + vec3(0.45, 0.6, 0.75) * edge * (0.35 + 0.65 * ridge);
    return vec4(face, ice);
  }

  void main() {
    float kind = vLook.x;
    float lane = floor(vLook.y + 0.5);
    float seed = vLook.z;
    float pattern = vWeave.x;
    float side = vWeave.y;
    float gone = vWeave.z;
    float moment = uSeconds * uMotion;
    float body = 1.0 - side * side;
    vec3 colour = vec3(0.0);
    float cover = 0.0;

    if (lane > 8.0) {
      // Light on the water, broken by small waves.
      vec2 spot = vec2(mod(pattern, 512.0) * vShape.z, side * vShape.y);
      spot += (vec2(grain(spot * 2.1 + moment * 0.4), grain(spot * 2.1 + 31.0 - moment * 0.3)) - 0.5) * 0.7;
      float first = grain(mat2(0.8, 0.6, -0.6, 0.8) * spot * 3.1 + moment * 0.5);
      float second = grain(mat2(0.6, -0.8, 0.8, 0.6) * spot * 5.3 - moment * 0.6);
      float shimmer = 0.35 + 1.6 * first * second;
      colour = glowColour(kind, seed, gone * 0.3) * body * body * body * shimmer * 0.13;
    } else if (kind < 0.5) {
      // Solar: tongues of flame, eaten away from their tips and their end.
      float up = side * vShape.x;
      // The tongues lean back: they are higher the longer they burn.
      // Seen from above or end on, they part to both sides like an arrow.
      float level = 1.0 - abs(vShape.x);
      float leaning = pattern * 3.6 + lane * 11.0 - up * 0.9 + abs(side) * level * 0.8;
      float tongues = grain(vec2(leaning * 1.7, up * 0.9 - moment * 2.3));
      #ifdef HAS_DETAIL
      tongues = tongues * 0.6 + 0.4 * grain(vec2(leaning * 4.1 + 7.0, up * 2.1 - moment * 4.2));
      #endif
      float high = max(up, 0.0) * 0.85;
      float low = max(-up, 0.0);
      float heat = 0.62 + tongues * 1.25 - high * 0.95 - low * 2.1 - (1.0 - body) * 0.35 - 0.2 - gone * 0.75 - (1.0 - body) * level * 0.45;
      float flame = smoothstep(0.0, 0.42, heat) * smoothstep(0.0, 0.25, 1.0 - abs(side));
      colour = mix(vec3(0.95, 0.12, 0.01), vec3(1.0, 0.2, 0.015), smoothstep(0.02, 0.45, heat));
      colour = mix(colour, vec3(1.6, 0.8, 0.2), smoothstep(0.34, 0.95, heat - gone * 0.5 - level * 0.35));
      colour = mix(colour, vec3(2.2, 1.7, 0.85), smoothstep(0.62, 1.05, heat - gone * 0.9 - abs(up) * 0.4 - level * 0.35));
      colour *= flame;
      cover = flame * flame * 0.6;
    } else if (kind < 1.5) {
      // Arc: smoke and ribbons, two nets of lightning, one bolt to the ground.
      vec4 painted;
      if (lane < 0.5) {
        painted = smokeAndRibbons(vWeave, vShape.x, vShape.z, seed, moment);
      } else if (lane > 1.5 && lane < 2.5) {
        painted = groundBolt(vWeave, vShape, seed);
      } else {
        painted = lightningNet(vWeave, vShape, lane, seed, moment, vLook.w);
      }
      colour = painted.rgb;
      cover = painted.a;
    } else if (kind < 2.5) {
      float smoke = grain(vec2(pattern * 3.4 - moment * 0.35, side * 1.6 + moment * 0.55 + lane * 13.0));
      #ifdef HAS_DETAIL
      smoke = smoke * 0.65 + 0.35 * grain(vec2(pattern * 8.0 + 3.0, side * 3.4 - moment * 0.8));
      #endif
      if (lane < 0.5) {
        // Void: nearly black inside, with a bright edge that crawls.
        float rimAt = 0.4 + 0.42 * smoke;
        float rim = thread(abs(side) - rimAt, 0.09);
        float dark = 1.0 - smoothstep(rimAt - 0.12, rimAt + 0.04, abs(side));
        rim *= smoothstep(0.0, 0.2, 1.0 - abs(side));
        colour = vec3(0.4, 0.1, 1.0) * rim * 1.1 + vec3(0.9, 0.7, 1.1) * rim * rim * rim * 0.7;
        colour *= 1.0 - 0.8 * dark;
        cover = max(dark * 0.88, rim * 0.6);
      } else {
        // Torn smoke: dark where it is thick, violet where it thins out.
        float wisp = smoothstep(0.36, 0.8, smoke * 0.95 + body * 0.5 - gone * 0.2) * smoothstep(0.0, 0.5, body);
        float edge = wisp * (1.0 - wisp) * 4.0;
        edge *= edge;
        colour = vec3(0.012, 0.002, 0.04) * wisp + vec3(0.33, 0.07, 0.95) * edge * (0.25 + 0.55 * smoothstep(0.3, 0.85, abs(side)));
        // Here and there an edge burns white, as round a hole in space.
        float bright = smoothstep(0.45, 0.8, grain(vec2(pattern * 2.3 + lane * 5.0, side * 0.7 + moment * 0.5)));
        colour += vec3(0.7, 0.45, 1.0) * pow(edge, 6.0) * bright * 0.6 * smoothstep(0.55, 0.9, abs(side));
        cover = wisp * 0.88;
      }
    } else if (kind < 3.5) {
      if (lane < 0.5) {
        // Stasis: cold mist in slow banks.
        float mist = grain(vec2(pattern * 2.2 + seed * 5.0, side * 1.4 + moment * 0.18));
        mist = body * body * smoothstep(0.2, 0.9, mist + body * 0.3);
        colour = vec3(0.13, 0.24, 0.5) * mist * 0.5;
        cover = mist * 0.3;
      } else {
        // Rough frost along the path: two rows of splinters that overlap.
        vec4 under = splinters(pattern * 5.3 + 0.5, side, 40.0);
        vec4 over = splinters(pattern * 4.1, side, 0.0);
        colour = mix(under.rgb * under.a * 0.75, over.rgb, over.a);
        cover = max(under.a, over.a) * 0.9;
      }
    } else if (kind < 4.5) {
      // Strand: a twisted yarn with a bright heart and a green glow.
      float glow = 0.0;
      float hearts = 0.0;
      for (float fibre = 0.0; fibre < 2.5; fibre += 1.0) {
        float at = sin(pattern * 17.0 + fibre * 2.094 + lane) * 0.34;
        float near = 0.75 + 0.25 * cos(pattern * 17.0 + fibre * 2.094 + lane);
        glow = max(glow, thread(side - at, 0.17) * near);
        hearts = max(hearts, thread(side - at, 0.075) * near);
      }
      float yarn = smoothstep(1.0, 0.6, abs(side));
      float pulse = 0.8 + 0.2 * sin(pattern * 3.0 + moment * 2.0 + lane * 2.0);
      colour = vec3(0.01, 0.4, 0.09) * body * body * 0.55;
      colour += (vec3(0.02, 0.75, 0.2) * glow + vec3(0.5, 0.75, 0.5) * hearts * hearts) * yarn * pulse * 1.2;
      cover = glow * yarn * 0.75;
      if (lane > 2.5) {
        colour *= 0.6;
        cover *= 0.6;
      }
    } else if (kind < 5.5) {
      vec3 shade = prismatic(seed + pattern * 0.3 + lane * 0.4 + side * 0.12 + moment * 0.05);
      float shimmer = 0.6 + 0.4 * sin(pattern * 8.0 - moment * 2.1 + side * 2.0);
      float band = 1.0 - smoothstep(0.45, 0.8, abs(side));
      if (lane < 1.5) {
        // Prismatic, a light strand.
        colour = shade * shade * (band * (0.7 + 0.5 * shimmer) + body * body * 0.2) * 1.25;
        colour += vec3(0.9, 0.75, 0.95) * thread(side - 0.15, 0.07) * band * shimmer * shimmer * 0.8;
        cover = band * 0.8;
      } else {
        // And a dark one, with a thin line of colour along both edges.
        float line = thread(abs(side) - 0.62, 0.1) * smoothstep(0.0, 0.25, 1.0 - abs(side));
        colour = vec3(0.022, 0.006, 0.06) * band + prismatic(seed + 0.5 + pattern * 0.17) * line * 0.55;
        cover = max(band * 0.92, line * 0.6);
      }
    } else {
      if (lane < 0.5) {
        // Light: silk with slow folds.
        float fold = 0.62 + 0.38 * sin(side * 2.6 + pattern * 2.7 + moment * 0.6);
        float silk = body * body;
        colour = mix(vec3(1.0, 0.6, 0.2), vec3(1.1, 0.9, 0.62), silk) * silk * fold * 0.85;
        cover = silk * 0.5;
      } else if (lane < 1.5) {
        colour = vec3(1.2, 1.08, 0.86) * body * body * 0.9;
      } else {
        colour = vec3(1.0, 0.62, 0.24) * body * body * body * 0.15;
      }
    }

    float shown = vLook.w;
    // Arc lies over what is behind it: toned first, thinned afterwards.
    float thinned = 1.0;
    if (kind > 0.5 && kind < 1.5 && lane < 8.0) {
      thinned = clamp(cover, 0.02, 1.0);
    }
    gl_FragColor = vec4(colour * uStrength / thinned, 1.0);
    ${TONE}
    gl_FragColor.rgb *= thinned;
    cover = max(cover, coverOf(gl_FragColor.rgb) * 0.9);
    if (lane > 8.0) {
      cover *= 0.7;
    }
    gl_FragColor = vec4(gl_FragColor.rgb * shown, cover * shown);
  }
`;

const BIT_VERTEX = `
  ${SHARED}
  ${CHAIN_READING}
  ${STEADY}
  uniform float uBitGap;
  // position: a corner of the square. bit: which trail, and its number there.
  attribute vec2 bit;
  varying vec2 vSpot;
  varying vec4 vLook;    // colour index, random number, how far gone, how shown
  varying float vTurn;

  void main() {
    int row = int(bit.x + 0.5);
    vec4 look = texelFetch(uChain, ivec2(0, row * ${ROWS} + 2), 0);
    vec4 more = texelFetch(uChain, ivec2(1, row * ${ROWS} + 2), 0);
    float kind = look.x;
    // Each bit belongs to one short piece of the pattern and stays with it.
    float piece = floor(placeAt(row, 0).w / uBitGap) - bit.y;
    float luck = chance(piece * 0.731 + look.y * 11.0);
    float second = chance(piece * 1.379 + 3.0 + look.y * 7.0);
    float third = chance(piece * 2.113 + 8.0);
    if (isColour(kind, ${ARC}.0)) {
      vec4 steady = steadyAt(piece, floor(look.y * 61.0) + floor(piece / 64.0));
      luck = steady.x;
      second = steady.y;
      third = steady.z;
    }
    float wanted = (piece + luck) * uBitGap;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vSpot = position.xy;
    vLook = vec4(0.0);
    vTurn = 0.0;
    if (wanted > placeAt(row, 0).w || wanted < placeAt(row, LAST).w || wanted < 0.0) {
      return;
    }
    // Halving the chain finds where on it that is.
    int low = 0;
    int high = LAST;
    for (int count = 0; count < 5; count += 1) {
      int middle = (low + high) / 2;
      if (placeAt(row, middle).w > wanted) {
        low = middle;
      } else {
        high = middle;
      }
    }
    vec4 from = placeAt(row, low);
    vec4 to = placeAt(row, low + 1);
    float part = clamp((from.w - wanted) / max(from.w - to.w, 0.00001), 0.0, 1.0);
    vec3 place = mix(from.xyz, to.xyz, part);
    vec4 facts = mix(factsAt(row, low), factsAt(row, low + 1), part);
    vec3 way = to.xyz - from.xyz;
    way = wayOf(way, 0.00001, vec3(0.0, 0.0, 1.0));
    vec3 sideways = normalize(cross(way, normalize(vec3(0.013, 1.0, 0.021))));
    vec3 upwards = cross(sideways, way);
    float gone = goneAt(facts, look.z);
    float grown = grownAt(length(place));
    // Standing still, every bit keeps the place it would pass on its way.
    float age = mix(second * 0.5, facts.x, uMotion);
    float moment = uSeconds * uMotion;
    float aim = third * 6.2832;
    vec3 outwards = sideways * cos(aim) + upwards * sin(aim);
    vec3 axis = vec3(0.0);
    vec2 size = vec2(0.03);
    vec3 shift = vec3(0.0);
    float shine = facts.y;
    // The bits of a long trail lie far apart, so they are larger.
    float bitStretch = clamp(sqrt(look.z / ${PATTERN_LENGTH}.0), 1.0, 2.2);

    if (kind < 0.5) {
      // Embers rise, sway and cool.
      float sway = sin(age * 5.0 + luck * 20.0) * 0.09 * min(age * 2.0, 1.0);
      shift = outwards * (0.05 + 0.14 * second) + vec3(sway, 0.45 * age + 0.4 * age * age * (0.5 + second), sway * 0.7);
      size = vec2(0.03 + 0.045 * luck * luck) * (1.0 - 0.4 * gone);
      shine *= smoothstep(0.0, 0.12, gone) * (1.0 - smoothstep(0.65, 1.0, gone));
    } else if (kind < 1.5) {
      // Arc: round white dots that drift out of the smoke and sink. Most hang
      // in the last part, and they stay a little longer than the smoke.
      float wild = texelFetch(uChain, ivec2(4, row * ${ROWS} + 2), 0).x;
      float reach = 1.0 - exp(-age * 2.2);
      shift = outwards * (0.04 + (0.1 + 0.26 * luck) * reach) - vec3(0.0, 0.16 * age * age, 0.0);
      // One square holds a small swarm of them.
      size = min(vec2(0.13 + 0.15 * second), length(place) * 0.045);
      if (third > 0.88) {
        // When it is fast, some are drawn out along the way like wind.
        axis = way;
        size = mix(size, vec2(0.03, 0.16 * bitStretch), smoothstep(0.55, 0.95, wild));
      }
      shine *= step(third, mix(0.3, 1.0, smoothstep(0.1, 0.55, gone)) * (0.6 + 0.4 * wild));
      shine *= smoothstep(0.02, 0.3, gone) * (1.0 - smoothstep(0.8, 1.0, gone));
    } else if (kind < 2.5) {
      // Motes are sucked in, and forward to the orb.
      float pull = smoothstep(0.0, 0.8, gone);
      float turn = aim + age * 3.4;
      shift = (sideways * cos(turn) + upwards * sin(turn)) * (0.4 + 0.12 * luck) * (1.0 - pull);
      shift -= way * 0.7 * pull * pull;
      axis = -way;
      size = vec2(0.016 + 0.01 * luck, 0.04 + 0.08 * pull) * (1.0 - 0.35 * pull);
      shine *= step(second, 0.75) * smoothstep(0.0, 0.2, gone) * (1.0 - smoothstep(0.6, 0.95, gone));
    } else if (kind < 3.5) {
      // Crystals grow out of the path, hang, then crack, drop and turn to dust.
      float growing = smoothstep(0.0, 0.16, gone);
      float falling = smoothstep(0.5, 1.0, gone);
      axis = normalize(outwards + way * (0.5 * luck - 0.1) + vec3(0.0, 0.25, 0.0));
      float tall = (0.085 + 0.17 * second * second + 0.03 * luck) * growing * bitStretch;
      size = vec2(tall * (0.2 + 0.12 * luck), tall);
      shift = axis * tall * 0.8 - vec3(0.0, falling * falling * (0.25 + 0.4 * luck) * uMotion, 0.0);
      axis = normalize(axis + falling * uMotion * (luck - 0.5) * sideways * 2.0);
      size *= 1.0 + 0.5 * falling;
      shine *= 1.0 - smoothstep(0.78, 1.0, gone);
    } else if (kind < 4.5) {
      // Loose ends of thread that stand off the braid and wave.
      axis = normalize(outwards + way * 1.1);
      size = vec2(0.07, 0.11 + 0.1 * luck);
      shift = outwards * 0.07 + axis * size.y - vec3(0.0, 0.25 * gone * gone * uMotion, 0.0);
      shine *= step(second, 0.36) * smoothstep(0.1, 0.35, gone) * (1.0 - smoothstep(0.6, 1.0, gone));
    } else if (kind < 5.5) {
      // Small facets that turn slowly and catch the light.
      shift = outwards * (0.12 + 0.2 * second + 0.12 * gone);
      size = vec2(0.028 + 0.03 * luck);
      shine *= step(second, 0.6) * smoothstep(0.02, 0.2, gone) * (1.0 - smoothstep(0.6, 1.0, gone));
    } else {
      // Motes of light that hang about and drift.
      shift = outwards * (0.06 + 0.22 * second) + vec3(sin(age * 1.3 + aim) * 0.05, 0.1 * age, cos(age * 1.1 + aim) * 0.05);
      size = vec2(0.03 + 0.035 * luck * luck);
      shine *= step(second, 0.8) * smoothstep(0.0, 0.25, gone) * (1.0 - smoothstep(0.55, 1.0, gone));
    }

    place += shift * grown;
    float away = length(place);
    shine *= look.w * clearNearEye(away, more.w) * (1.0 - 0.3 * more.w) * (1.0 - smoothstep(300.0, 500.0, away));
    if (shine <= 0.004) {
      return;
    }
    size = max(size * grown * (1.0 - 0.45 * more.w), vec2(away * 0.0016));
    vec3 sight = normalize(place);
    vec3 right;
    vec3 up;
    if (dot(axis, axis) > 0.5) {
      up = axis;
      right = cross(axis, sight);
      right = wayOf(right, 0.02, normalize(cross(sight, vec3(0.013, 1.0, 0.021))));
    } else {
      right = normalize(cross(sight, normalize(vec3(0.013, 1.0, 0.021))));
      up = cross(right, sight);
    }
    vLook = vec4(kind, luck, gone, min(shine, 1.0));
    vTurn = aim + moment * (0.6 + second);
    gl_Position = projectionMatrix * viewMatrix
      * vec4(uOrigin + place + right * position.x * size.x + up * position.y * size.y, 1.0);
  }
`;

const BIT_FRAGMENT = `
  ${SHARED}
  uniform float uStrength;
  varying vec2 vSpot;
  varying vec4 vLook;
  varying float vTurn;

  void main() {
    float kind = vLook.x;
    float luck = vLook.y;
    float gone = vLook.z;
    float radius = length(vSpot);
    float rounded = clamp(1.0 - radius, 0.0, 1.0);
    vec3 colour = vec3(0.0);
    float cover = 0.0;
    if (kind < 0.5) {
      // An ember: white-gold, then orange, then a dull deep red.
      vec3 warm = mix(vec3(1.8, 1.0, 0.36), vec3(1.2, 0.3, 0.03), smoothstep(0.1, 0.45, gone));
      warm = mix(warm, vec3(0.6, 0.06, 0.01), smoothstep(0.5, 0.95, gone));
      float heart = smoothstep(0.45, 0.95, rounded);
      colour = warm * (heart * 1.4 + rounded * rounded * 0.3);
      cover = heart * 0.8;
    } else if (kind < 1.5) {
      // Arc: round white dots of all sizes, each in a little blue air.
      float heart = 0.0;
      float glow = 0.0;
      // On its way here a number may lose its last digit.
      float own = floor(luck * 255.0 + 0.5) / 255.0 + 0.0007;
      for (float number = 0.0; number < 5.0; number += 1.0) {
        float aim = number * 2.4 + own * 6.2832;
        float large = fract(number * 0.37 + own * 3.0);
        float size = 0.03 + 0.07 * large * large * large;
        float beside = length(vSpot - vec2(cos(aim), sin(aim)) * (0.1 + 0.7 * fract(number * 0.618 + own * 5.0)));
        heart = max(heart, 1.0 - smoothstep(size * 0.6, size, beside));
        glow = max(glow, exp(-beside * beside / (size * size * 3.5)));
      }
      cover = max(heart * 0.95, glow * 0.22) * smoothstep(1.0, 0.85, radius);
      // As it fades it turns blue: half-clear white would look grey.
      colour = mix(vec3(0.12, 0.33, 0.5), mix(vec3(0.15, 0.5, 0.8), vec3(1.5, 1.9, 2.3), smoothstep(0.1, 0.7, vLook.w)), heart) * cover;
    } else if (kind < 2.5) {
      // A spark of violet with a thin tail, sucked towards the orb.
      float run = vSpot.y * 0.5 + 0.5;
      float streak = smoothstep(1.0, 0.0, abs(vSpot.x) / max(run, 0.05)) * run * smoothstep(1.0, 0.7, run);
      colour = vec3(0.45, 0.14, 1.0) * streak * 1.7 + vec3(0.9, 0.75, 1.0) * streak * streak * streak * 1.6;
      cover = streak * 0.6;
    } else if (kind < 3.5) {
      // A long crystal with a pointed tip. As it cracks, it parts along
      // slanting lines into shards that move apart, shrink and turn to dust.
      float falling = smoothstep(0.45, 0.95, gone);
      float larger = 1.0 + 0.5 * falling;
      vec2 spot = vSpot * larger;
      float slant = (luck - 0.5) * 1.6;
      float run = spot.y * 1.35 + spot.x * slant + luck * 5.0;
      float crossRun = spot.x * 0.75 - spot.y * 0.7 * sign(slant) + luck * 3.0;
      float shard = floor(run) + floor(crossRun) * 7.0;
      float share = chance(shard * 3.3 + floor(luck * 60.0));
      spot.x -= (share - 0.5) * falling * 0.35;
      float soft = fwidth(vSpot.x) * larger * 1.2 + 0.02;
      float shoulder = 0.15 + 0.4 * luck;
      float edge = min(clamp((1.0 - spot.y) / (1.0 - shoulder), 0.0, 1.0), mix(0.6, 1.0, spot.y * 0.5 + 0.5));
      float ice = smoothstep(0.0, soft, edge - abs(spot.x)) * step(abs(spot.y), 1.0);
      // The gap between two shards opens until nothing is left of them.
      float gap = falling * (0.15 + 0.4 * share);
      float crack = min(0.5 - abs(fract(run) - 0.5), 0.5 - abs(fract(crossRun) - 0.5));
      ice *= mix(1.0, smoothstep(gap, gap + fwidth(run) + 0.02, crack), step(0.001, falling));
      ice *= 1.0 - smoothstep(0.75, 1.0, falling);
      // Dark blue ice, one flat side in the light, the edges white with frost.
      float flank = spot.x / max(edge, 0.05);
      float ridge = 0.25 * (luck - 0.5);
      vec3 face = mix(vec3(0.03, 0.08, 0.48), vec3(0.14, 0.36, 1.05), smoothstep(-0.4 - soft, -0.4 + soft, flank));
      face = mix(face, vec3(0.5, 0.78, 1.2), smoothstep(ridge + 0.15 - soft, ridge + 0.15 + soft, flank));
      face += vec3(0.6, 0.75, 0.85) * smoothstep(0.22 + soft, 0.0, edge - abs(spot.x)) * 0.8;
      face += vec3(0.4, 0.5, 0.6) * smoothstep(0.2, 1.0, spot.y) * 0.5;
      // Dust: round grains that come out of the cracks and twinkle.
      vec2 field = vSpot * 3.2 + luck * 7.0;
      vec2 cell = floor(field);
      float number = cell.x * 3.1 + cell.y * 17.0 + floor(luck * 60.0);
      vec2 inside = fract(field) - 0.5 - 0.55 * (vec2(chance(number + 0.3), chance(number + 0.7)) - 0.5);
      float large = 0.05 + 0.13 * chance(number + 0.5);
      float dust = smoothstep(large, 0.0, length(inside)) * smoothstep(0.1, 0.5, falling) * smoothstep(0.0, 0.35, rounded);
      dust *= 0.55 + 0.45 * sin(vTurn * 5.0 + number);
      colour = face * ice + vec3(0.75, 0.92, 1.15) * dust;
      cover = max(ice * 0.9, dust * 0.8);
    } else if (kind < 4.5) {
      // A curling end of thread.
      float run = vSpot.y * 0.5 + 0.5;
      float bend = sin(run * 5.0 + vTurn * 2.2) * 0.55 * run;
      float line = 1.0 - smoothstep(0.06, 0.2, abs(vSpot.x - bend));
      line *= 1.0 - smoothstep(0.6, 1.0, run);
      colour = vec3(0.12, 0.95, 0.34) * line * 0.95;
      cover = line * 0.7;
    } else if (kind < 5.5) {
      // A turning four-sided facet, half of it light and half dark.
      vec2 turned = vec2(cos(vTurn) * vSpot.x + sin(vTurn) * vSpot.y, cos(vTurn) * vSpot.y - sin(vTurn) * vSpot.x);
      turned.x /= 0.35 + 0.6 * abs(sin(vTurn * 0.7 + luck * 6.0));
      float shape = 1.0 - smoothstep(0.75, 0.88, abs(turned.x) + abs(turned.y));
      float lightHalf = step(0.0, turned.x);
      colour = mix(vec3(0.03, 0.01, 0.09), prismatic(luck + vTurn * 0.05) * 1.1 + 0.05, lightHalf) * shape;
      cover = shape * 0.85;
    } else {
      colour = vec3(1.1, 0.88, 0.55) * (rounded * rounded * 0.7 + smoothstep(0.6, 0.9, rounded) * 0.7);
    }
    gl_FragColor = vec4(colour * uStrength, 1.0);
    ${TONE}
    cover = max(cover, coverOf(gl_FragColor.rgb) * 0.9);
    gl_FragColor = vec4(gl_FragColor.rgb * vLook.w, cover * vLook.w);
  }
`;

/* ---- The two meshes ----------------------------------------------------- */

/** The strips of every trail for one quality: they never change, only the texture does. */
function stripGeometry(THREE, detail) {
  const lanes = [];
  if (detail.hasWaterLight) {
    lanes.push(WATER_LANE);
  }
  for (let lane = 0; lane < detail.lanes; lane += 1) {
    lanes.push(lane);
  }
  const places = [];
  const owners = [];
  const index = [];
  for (let trail = 0; trail < TRAILS_MOST; trail += 1) {
    for (const lane of lanes) {
      for (let step = 0; step < detail.steps; step += 1) {
        // Finer near the orb, where the trail is brightest.
        const along = Math.pow(step / (detail.steps - 1), 1.1);
        const corner = owners.length;
        places.push(along, -1, lane, along, 1, lane);
        owners.push(trail, trail);
        if (step < detail.steps - 1) {
          index.push(corner, corner + 1, corner + 2, corner + 2, corner + 1, corner + 3);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("trail", new THREE.BufferAttribute(new Float32Array(owners), 1));
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  return { geometry, perTrail: index.length / TRAILS_MOST };
}

/** The loose bits of every trail for one quality: one small square each. */
function bitGeometry(THREE, detail) {
  const bits = new Float32Array(TRAILS_MOST * detail.bits * 2);
  for (let index = 0; index < TRAILS_MOST * detail.bits; index += 1) {
    bits[index * 2] = Math.floor(index / detail.bits);
    bits[index * 2 + 1] = index % detail.bits;
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setAttribute("bit", new THREE.InstancedBufferAttribute(bits, 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  return geometry;
}

/**
 * A texture of plain numbers, four to a point. The site's trimmed Three.js has
 * no DataTexture, so a CanvasTexture is told that it holds numbers.
 */
function numberTexture(THREE, numbers, width, height) {
  const texture = new THREE.CanvasTexture({ data: numbers, width, height });
  texture.isDataTexture = true;
  texture.type = FLOAT_TYPE;
  texture.minFilter = NEAREST_FILTER;
  texture.magFilter = NEAREST_FILTER;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.unpackAlignment = 1;
  return texture;
}

/** The steady random numbers of orbs-matterspark.js as a small texture that repeats. */
export function steadyTexture(THREE) {
  const texture = new THREE.CanvasTexture({ data: STEADY_NUMBERS, width: STEADY_SIZE, height: STEADY_SIZE });
  texture.isDataTexture = true;
  texture.minFilter = LINEAR_FILTER;
  texture.magFilter = LINEAR_FILTER;
  texture.wrapS = REPEAT_WRAPPING;
  texture.wrapT = REPEAT_WRAPPING;
  texture.generateMipmaps = false;
  texture.flipY = false;
  return texture;
}

/**
 * Makes the trails in `scene`. `uniforms` are the orbs' own (the clock, motion,
 * the eye, strength). Each frame: begin(), add() for each orb with a living
 * chain, the farthest first, then finish().
 */
export function createTrails(THREE, { scene, uniforms, quality }) {
  const numbers = new Float32Array(SAMPLES * ROWS * TRAILS_MOST * 4);
  const texture = numberTexture(THREE, numbers, SAMPLES, ROWS * TRAILS_MOST);
  const allUniforms = { ...uniforms, uChain: { value: texture }, uBitGap: { value: 1 } };
  let detail = null;
  let perTrail = 0;
  let count = 0;

  /** A see-through material, like those of the halos. */
  function trailMaterial(vertexShader, fragmentShader) {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: allUniforms,
      defines: {},
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      premultipliedAlpha: true,
      side: THREE.DoubleSide,
    });
  }

  /** One mesh for all trails. Its places come from the shader, so it is never culled. */
  function addMesh(material, order) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.name = "explore-trails";
    scene.add(mesh);
    return mesh;
  }

  const strips = addMesh(trailMaterial(STRIP_VERTEX, STRIP_FRAGMENT), 4.9);
  const bits = addMesh(trailMaterial(BIT_VERTEX, BIT_FRAGMENT), 4.95);

  /** Changes how finely the trails are drawn. The chains stay as they are. */
  function setQuality(newQuality) {
    const wanted = trailDetail(newQuality);
    if (wanted === detail) {
      return;
    }
    detail = wanted;
    const strip = stripGeometry(THREE, detail);
    strips.geometry.dispose();
    bits.geometry.dispose();
    strips.geometry = strip.geometry;
    bits.geometry = bitGeometry(THREE, detail);
    perTrail = strip.perTrail;
    // So wide that the bits cover the longest pattern a trail has.
    allUniforms.uBitGap.value = (PATTERN_LENGTH + 0.6) / detail.bits;
    const defines = {};
    if (detail !== DETAIL.low) {
      defines.HAS_DETAIL = "";
    }
    strips.material.defines = defines;
    strips.material.needsUpdate = true;
    show();
  }

  /** Draws the first `count` trails, or nothing. */
  function show() {
    strips.geometry.setDrawRange(0, count * perTrail);
    bits.geometry.instanceCount = count * detail.bits;
    strips.visible = count > 0;
    bits.visible = count > 0;
  }

  /** Starts a new frame without any trails. */
  function begin() {
    count = 0;
  }

  /**
   * Adds the trail of one orb: `target` has chain, charge, colour, surface
   * and surfaceKind; `share` is how far it has faded in; `isOwn` is 1 for yours.
   */
  function add(target, seed, share, isOwn, eye) {
    if (count >= TRAILS_MOST) {
      return;
    }
    const start = count * ROWS * SAMPLES * 4;
    readChain(target.chain, eye, numbers, start);
    const facts = start + 2 * SAMPLES * 4;
    numbers[facts] = target.colour;
    numbers[facts + 1] = seed;
    numbers[facts + 2] = target.chain.length;
    numbers[facts + 3] = share;
    numbers[facts + 4] = 0;
    numbers[facts + 5] = target.surface - eye.y;
    numbers[facts + 6] = target.surfaceKind;
    numbers[facts + 7] = isOwn;
    writeCharge(target.charge, eye, numbers, facts + 8);
    count += 1;
  }

  /** Sends this frame's trails to the graphics card. */
  function finish() {
    show();
    if (count > 0) {
      texture.needsUpdate = true;
    }
  }

  /** Takes everything out of the scene. */
  function dispose() {
    for (const mesh of [strips, bits]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    texture.dispose();
  }

  setQuality(quality);
  return { begin, add, finish, setQuality, dispose };
}
