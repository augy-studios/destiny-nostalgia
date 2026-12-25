// What an orb hears of the water where it is: how loud and how dull the pond's
// waves, the rain and every waterfall are, by the distance. Pure sums, so that
// they can be tested without a browser; sounds.js plays what comes out.
import { RAIN_CEILING } from "./limits.js";
import { fallsOf, hallsOf, poolsOf } from "./water-places.js";

// The water sounds whole up to this far from it (metres).
const WATER_WHOLE = 2.5;
// This much further off it has half its loudness left.
const WATER_HALF = 12;
const WATER_FADE = 1.9;
// From the first distance on it fades away, and past the second it is gone.
const WATER_FADES = 60;
const WATER_GONE = 95;
// An ear this high over the water is still right at it.
const EAR_HEIGHT = 1.8;
// Nothing here is duller or clearer than this (Hz).
const CUTOFF_LEAST = 600;
const CUTOFF_MOST = 18000;
// The rain on dry land against the rain on the water.
const LAND_RAIN = 0.5;
const LAND_RAIN_CUTOFF = 3000;
// The rain fades out over this many metres under RAIN_CEILING (pond-world.js),
// and this far outside the map.
const RAIN_FADE = 15;
const RAIN_OUTSIDE = 12;
// Thunder is half as loud this many metres outside the map, and never less than
// the least share.
const THUNDER_HALF = 260;
const THUNDER_LEAST = 0.12;
// Through the walls of a hall: this share of the loudness and of the cutoff is
// left, this many metres outside it.
const WALL_SHARE = 0.16;
const WALL_CUTOFF_SHARE = 0.2;
const WALL_METRES = 5;
// The water running down a fall, against the noise of it landing.
const POUR_SHARE = 0.4;
const PAN_MOST = 0.85;
// The water map: cells this wide at least, and never more than so many a side.
const CELL_LEAST = 4;
const CELLS_MOST = 100;
// It goes this far past the map's reach.
const MAP_MARGIN = 1.2;
// Asked at this height, the ground gives the lake and not what hangs over it.
const ASK_HEIGHT = 3;

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// 0 up to `from`, 1 from `to` on, and soft between them.
function smoothStep(from, to, value) {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

// How far a place is outside a hall's box, 0 inside it.
function outsideBox(box, place) {
  return Math.hypot(
    Math.max(box[0] - place.x, 0, place.x - box[3]),
    Math.max(box[1] - place.y, 0, place.y - box[4]),
    Math.max(box[2] - place.z, 0, place.z - box[5]),
  );
}

// What the walls of the hall `name` leave: { level, cutoff }, both shares.
function throughWalls(halls, name, eye) {
  if (name === undefined || halls[name] === undefined) {
    return { level: 1, cutoff: 1 };
  }
  const wall = smoothStep(0, WALL_METRES, outsideBox(halls[name], eye));
  return { level: 1 + (WALL_SHARE - 1) * wall, cutoff: 1 + (WALL_CUTOFF_SHARE - 1) * wall };
}

// How loud (0 to 1) and how clear (Hz) the waves are this far from the water.
export function hearWaterAt(distance) {
  const beyond = Math.max(0, distance - WATER_WHOLE);
  const level = (1 - smoothStep(WATER_FADES, WATER_GONE, distance)) / (1 + Math.pow(beyond / WATER_HALF, WATER_FADE));
  return { level, cutoff: clamp(CUTOFF_MOST / (1 + Math.pow(beyond / 5, 1.7)), CUTOFF_LEAST, CUTOFF_MOST) };
}

// Everything setHearing() of js/fishing/fishing-sounds.js wants, for an eye at
// { x, y, z }, this far from the water and with this gap to the map (limits.js).
export function hearPond(map, eye, waterDistance, gap) {
  const waves = hearWaterAt(waterDistance);
  const walls = throughWalls(hallsOf(map.id), "hall", eye);
  const sky = (1 - smoothStep(RAIN_CEILING - RAIN_FADE, RAIN_CEILING, eye.y)) * (1 - smoothStep(0, RAIN_OUTSIDE, gap));
  return {
    water: waves.level * walls.level,
    waterCutoff: Math.max(CUTOFF_LEAST, waves.cutoff * walls.cutoff),
    rain: sky * (LAND_RAIN + (1 - LAND_RAIN) * waves.level),
    rainCutoff: LAND_RAIN_CUTOFF * Math.pow(CUTOFF_MOST / LAND_RAIN_CUTOFF, waves.level),
    thunder: Math.max(THUNDER_LEAST, 1 / (1 + gap / THUNDER_HALF)),
  };
}

// The place on a fall's foot that is nearest to the eye, written into `place`.
function nearestFoot(fall, eye, place) {
  const [fromX, fromY, fromZ] = fall.foot;
  place.x = fromX;
  place.y = fromY;
  place.z = fromZ;
  if (fall.to === undefined) {
    return;
  }
  const alongX = fall.to[0] - fromX;
  const alongY = fall.to[1] - fromY;
  const alongZ = fall.to[2] - fromZ;
  const long = alongX * alongX + alongY * alongY + alongZ * alongZ;
  const share = clamp(((eye.x - fromX) * alongX + (eye.y - fromY) * alongY + (eye.z - fromZ) * alongZ) / long, 0, 1);
  place.x = fromX + alongX * share;
  place.y = fromY + alongY * share;
  place.z = fromZ + alongZ * share;
}

// How far a fall of this strength is heard, in metres.
export function fallReach(strength) {
  return 35 + 90 * strength;
}

// How much of a fall is left at a distance, 0 to 1.
function fallShare(strength, distance) {
  const reach = fallReach(strength);
  return (1 - smoothStep(0.65 * reach, reach, distance)) / (1 + Math.pow(distance / (5 + 9 * strength), 1.2));
}

// Adds one fall's part to a layer. Loudness adds up as it does for noise, by its
// square, and the side and the clearness follow whoever is loudest.
function addTo(layer, level, cutoff, pan) {
  const power = level * level;
  layer.power += power;
  layer.cutoff += power * cutoff;
  layer.pan += power * pan;
}

// What is heard of all falls of a map: { rumble, wash, spray }, each { level 0 to
// 1, cutoff in Hz, pan }. `eye` is { x, y, z, yaw }.
//   rumble  the deep thunder of much water landing after a long way
//   wash    the roar of it, heard furthest
//   spray   splashes and hiss, close to the foot; the trickle of a thin one
export function hearFalls(map, eye) {
  const layers = {
    rumble: { power: 0, cutoff: 0, pan: 0 },
    wash: { power: 0, cutoff: 0, pan: 0 },
    spray: { power: 0, cutoff: 0, pan: 0 },
  };
  const halls = hallsOf(map.id);
  const place = { x: 0, y: 0, z: 0 };
  for (const fall of fallsOf(map.id)) {
    const strength = fall.strength;
    nearestFoot(fall, eye, place);
    const across = place.x - eye.x;
    const along = place.z - eye.z;
    const distance = Math.hypot(across, place.y - eye.y, along);
    // The nearest bit of the falling water itself.
    const pourDistance = Math.hypot(across, clamp(eye.y, place.y, fall.top) - eye.y, along);
    if (pourDistance > fallReach(strength)) {
      continue;
    }
    // Close by it is all round you, and to one side only from further off.
    const side = across * Math.cos(eye.yaw) - along * Math.sin(eye.yaw);
    const pan = clamp(side / (distance + 5), -PAN_MOST, PAN_MOST);
    const walls = throughWalls(halls, fall.hall, eye);
    const share = fallShare(strength, distance) * walls.level;
    const pour = POUR_SHARE * fallShare(strength, pourDistance) * walls.level;
    const cutoff = clamp((CUTOFF_MOST * walls.cutoff) / (1 + Math.pow(Math.min(distance, pourDistance * 1.6) / (8 + 10 * strength), 1.6)), CUTOFF_LEAST, CUTOFF_MOST);
    const close = walls.level / (1 + Math.pow(distance / (3.5 + 4 * strength), 2));
    addTo(layers.rumble, smoothStep(0.2, 0.9, strength) * share, cutoff, pan);
    addTo(layers.wash, (0.2 + 0.8 * strength) * Math.hypot(share, pour), cutoff, pan);
    addTo(layers.spray, (0.5 + 0.3 * strength) * (close + 0.12 * share), cutoff, pan);
  }
  const heard = {};
  for (const [name, layer] of Object.entries(layers)) {
    const level = Math.sqrt(layer.power);
    heard[name] = { level: 0, cutoff: CUTOFF_LEAST, pan: 0 };
    if (level > 0.002) {
      heard[name] = { level: Math.min(1, level), cutoff: layer.cutoff / layer.power, pan: layer.pan / layer.power };
    }
  }
  return heard;
}

// Finds out where a map has water by asking its ground, a few places at a time:
// { look(milliseconds), distanceTo(eye), isDone }. groundAt is the engine's
// (world.js). The nearest places to the start are asked first.
export function createWaterMap(map, groundAt) {
  const span = 2 * MAP_MARGIN * map.reach;
  const cell = Math.max(CELL_LEAST, span / CELLS_MOST);
  const count = Math.ceil(span / cell);
  const [startX, , startZ] = map.starts[0].at;
  const waiting = [];
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const x = map.centre[0] - span / 2 + (column + 0.5) * cell;
      const z = map.centre[2] - span / 2 + (row + 0.5) * cell;
      waiting.push({ x, z, away: Math.hypot(x - startX, z - startZ) });
    }
  }
  // The nearest come last, as they are taken from the end.
  waiting.sort((first, second) => { return second.away - first.away; });
  const pools = poolsOf(map.id);
  // The cells with water: x, z and height, one after the other.
  const wet = [];

  // How far the ear is from water at this height, this far off sideways.
  function heardFrom(aside, height, eyeY) {
    return Math.hypot(aside, Math.max(0, Math.abs(eyeY - height) - EAR_HEIGHT));
  }

  return {
    get isDone() {
      return waiting.length === 0;
    },
    // Asks on for about this many milliseconds.
    look(milliseconds) {
      const until = performance.now() + milliseconds;
      while (waiting.length > 0) {
        for (let turn = 0; turn < 20 && waiting.length > 0; turn += 1) {
          const { x, z } = waiting.pop();
          const ground = groundAt(x, z, ASK_HEIGHT);
          if (ground.kind === "water") {
            wet.push(x, z, ground.height);
          }
        }
        if (performance.now() >= until) {
          return;
        }
      }
    },
    // Metres from the eye to the nearest water found so far, or Infinity.
    distanceTo(eye) {
      let nearest = Infinity;
      const below = groundAt(eye.x, eye.z, eye.y);
      if (below.kind === "water") {
        nearest = heardFrom(0, below.height, eye.y);
      }
      for (let index = 0; index < wet.length; index += 3) {
        const across = Math.max(0, Math.abs(wet[index] - eye.x) - cell / 2);
        const along = Math.max(0, Math.abs(wet[index + 1] - eye.z) - cell / 2);
        if (across < nearest && along < nearest) {
          nearest = Math.min(nearest, heardFrom(Math.hypot(across, along), wet[index + 2], eye.y));
        }
      }
      for (const pool of pools) {
        const across = eye.x - pool.x;
        const along = eye.z - pool.z;
        const share = Math.hypot(across / pool.radiusX, along / pool.radiusZ);
        let aside = 0;
        if (share > 1) {
          aside = Math.hypot(across, along) * (1 - 1 / share);
        }
        nearest = Math.min(nearest, heardFrom(aside, pool.height, eye.y));
      }
      return nearest;
    },
  };
}
