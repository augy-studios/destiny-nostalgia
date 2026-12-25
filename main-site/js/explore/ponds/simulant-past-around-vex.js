// Explore: what the Vex have built in the Simulant Past: cylinders that hang in the
// air with rings of light, stepped platforms under them, floating stones with roots,
// ledges with grass on top, terraces, and the channel of white fluid through the dunes.

import { countFor } from "../../fishing/scene-parts.js";
import { CARDS } from "./simulant-past-around-paint.js";
import { CHANNEL, CHANNEL_HALF, CYLINDERS, FAR_TOWERS, FLOATING, FLUID, GREAT, LEDGES, TERRACES, channelCutAt, insideTerrace, noiseAt } from "./simulant-past-around-plan.js";
import { STONE, TURF } from "./simulant-past-around-yard.js";

// The sides of a block that lies close among others: only its top is seen.
const ONLY_TOP = [[0, -1], [0, 1], [2, -1], [2, 1]];
// The side of a wall's stone that is in the land behind it.
const NO_BACK = [[2, -1]];

const FULL_TURN = Math.PI * 2;

// A stone colour, a little different each time.
function stoneTone(random, light = 1) {
  const tone = light * (0.82 + 0.32 * random());
  return [tone, tone * (0.95 + 0.06 * random()), tone * (0.9 + 0.12 * random())];
}

// How far apart the corners of a cliff of earth are, in metres: closer than on stone.
function earthCell(quality) {
  return countFor(quality, 2, 3.2, 5);
}

/* ------------------------------------------------------------------ */
/* Cylinders                                                            */
/* ------------------------------------------------------------------ */

// Adds one cylinder from `bottom` to `top`. `skin` is "great" or "small". The picture runs
// from its top (0) to its lowest ring (1), so that places on it are known by that share.
function addCylinder(yard, random, { x, z, radius, bottom, top, skin, sides, isFine }) {
  yard.moveTo(x, z);
  const tall = top - bottom;
  const spin = random();
  let repeat = 2;
  if (skin === "small") {
    repeat = 1;
  }
  // How far the wall stands out at a share of its height: shallow steps, as at its seams.
  const steps = [[0, 0.955], [0.075, 0.955], [0.0751, 1], [0.15, 1], [0.1501, 0.985], [0.205, 0.985], [0.2051, 1], [0.435, 1], [0.4351, 1.012], [0.67, 1.012], [0.6701, 1], [0.78, 1], [0.7801, 1.015], [0.965, 1.015], [0.9651, 0.99], [1, 0.99]];
  const smallSteps = [[0, 0.9], [0.045, 0.9], [0.0451, 0.96], [0.075, 0.96], [0.0751, 1], [0.6, 1], [0.6001, 0.985], [0.85, 0.985], [0.8501, 1.02], [0.905, 1.02], [0.9051, 0.985], [1, 0.985]];
  let profile = steps;
  if (skin === "small") {
    profile = smallSteps;
  }
  if (!isFine) {
    profile = [[0, 0.97], [0.5, 1], [1, 1]];
  }
  yard.addTurned(skin, [x, bottom, z], profile.map((step) => { return [radius * step[1], tall * (1 - step[0])]; }), sides, {
    colourAt() {
      return [1, 1, 1];
    },
    extraAt(row, across) {
      return [across * repeat + spin, profile[row][0] * 0.996 + 0.002, 0];
    },
  });
  // The lid, and the rings of light one sees from below.
  yard.addTurned(skin, [x, bottom, z], [[0.01, tall * 0.996], [radius * 0.5, tall * 0.997], [radius * profile[0][1], tall]], sides, {
    colourAt() {
      return [0.8, 0.78, 0.8];
    },
    extraAt(row, across) {
      return [across * repeat, 0.03 + row * 0.03, 0];
    },
  });
  const last = profile[profile.length - 1][1];
  let under = [[last, 0, 0.99], [0.965, 0, 0.99], [0.96, 0.012, 0.93], [0.74, 0.014, 0.91], [0.735, 0.03, 0.99], [0.66, 0.03, 0.99], [0.655, 0.036, 0.93], [0.36, 0.04, 0.9], [0.355, 0.05, 0.99], [0.27, 0.05, 0.99], [0.265, 0.02, 0.93], [0.01, 0.018, 0.92]];
  if (!isFine) {
    under = [[1, 0, 0.99], [0.8, 0, 0.99], [0.79, 0.01, 0.92], [0.01, 0.01, 0.92]];
  }
  yard.addTurned(skin, [x, bottom, z], under.map((ring) => { return [radius * ring[0], tall * ring[1] * 0.3]; }), sides, {
    colourAt(row) {
      let shade = 0.5;
      if (under[row][2] > 0.98) {
        shade = 0.9;
      }
      return [shade, shade, shade];
    },
    extraAt(row, across) {
      return [across * repeat, under[row][2], 0];
    },
  });
}

// Adds a round platform of worn blocks: a ring of them, and a floor of slabs inside.
function addPlatform(yard, random, ground, floors, { x, z, radius, bottom, top, blocks, cell, light, colour, hollow = 0 }) {
  yard.moveTo(x, z);
  const deep = radius * 0.24;
  const wide = (FULL_TURN * radius) / blocks;
  for (let block = 0; block < blocks; block += 1) {
    const angle = ((block + 0.5) / blocks) * FULL_TURN;
    const step = random();
    let high = top;
    let out = radius - deep * 0.5;
    if (step < 0.22) {
      high -= (top - bottom) * 0.34;
    } else if (step > 0.84) {
      out += deep * 0.22;
    }
    yard.addBlock({ at: [x + Math.cos(angle) * out, (high + bottom) / 2, z + Math.sin(angle) * out], size: [wide * 1.02, high - bottom, deep], turn: -angle + Math.PI / 2, kind: STONE, colour: stoneTone(random, colour), light, bevel: 0.16, cell, rough: 0.14 });
  }
  // The floor inside: rings of slabs at slightly different heights.
  let inner = radius - deep * 0.9;
  while (inner > Math.max(hollow, radius * 0.16)) {
    const depth = Math.min(inner, radius * 0.3);
    const count = Math.max(5, Math.round((FULL_TURN * inner) / (radius * 0.44)));
    for (let slab = 0; slab < count; slab += 1) {
      const angle = ((slab + 0.5) / count) * FULL_TURN + inner;
      const middle = inner - depth / 2;
      yard.addBlock({ at: [x + Math.cos(angle) * middle, top - 0.7 + 0.12 * random(), z + Math.sin(angle) * middle], size: [(FULL_TURN * inner) / count, 1.1, depth * 1.04], turn: -angle + Math.PI / 2, kind: STONE, colour: stoneTone(random, colour * 0.94), light: 0, bevel: 0.07, cell: cell * 3, rough: 0.05, hidden: ONLY_TOP });
    }
    inner -= depth;
  }
  if (hollow === 0) {
    yard.addBlock({ at: [x, top - 0.62, z], size: [radius * 0.5, 1.1, radius * 0.5], turn: random(), kind: STONE, colour: stoneTone(random, colour * 0.94), light: 0, bevel: 0.09, cell: cell * 3, rough: 0.06 });
  }
  floors.push({ x, z, halfWide: radius * 0.98, halfDeep: radius * 0.98, turn: 0, top: top - 0.05, isRound: true, room: 1.4 });
}

/* ------------------------------------------------------------------ */
/* Stones in the air                                                    */
/* ------------------------------------------------------------------ */

// Hangs roots under a stone: `half` its half width and depth, `turn` how it is turned.
function hangRoots(yard, random, at, bottom, half, turn, many, long) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  for (let root = 0; root < many; root += 1) {
    let across = (random() * 2 - 1) * half[0] * 0.96;
    let along = (random() * 2 - 1) * half[1] * 0.96;
    // Two out of three near an edge.
    if (random() < 0.66) {
      if (random() < 0.5) {
        across = half[0] * 0.95 * Math.sign(random() - 0.5);
      } else {
        along = half[1] * 0.95 * Math.sign(random() - 0.5);
      }
    }
    const wide = 1 + 1.6 * random();
    const tall = long * (0.4 + 0.8 * random());
    const facing = random() * Math.PI;
    const tone = 0.55 + 0.4 * random();
    yard.addCard(CARDS.root, [at[0] + across * cosine + along * sine, bottom - tall + 0.35, at[2] - across * sine + along * cosine], [Math.cos(facing) * wide, 0, Math.sin(facing) * wide], [0, tall, 0], [tone, tone, tone], 0.1, true);
  }
}

// Adds one floating stone: a big worn block, a smaller one stuck to it, and roots.
function addFloating(yard, random, quality, floors, stone, cell) {
  const [wide, tall, deep] = stone.size;
  yard.moveTo(stone.at[0], stone.at[2]);
  const colour = stoneTone(random, 0.82);
  yard.addBlock({ at: stone.at, size: stone.size, turn: stone.turn, tilt: stone.tilt, kind: STONE, colour, light: 0.8, bevel: 0.2, cell, rough: 0.2, hasBottom: true });
  if (wide > 4) {
    const cosine = Math.cos(stone.turn);
    const sine = Math.sin(stone.turn);
    // A step below, a step on top, and a broken corner.
    const parts = [
      { across: -0.14, along: 0.08, up: -0.5 - 0.09, size: [wide * 0.62, tall * 0.3, deep * 0.66] },
      { across: 0.2, along: -0.12, up: 0.5 + 0.03, size: [wide * 0.4, tall * 0.16, deep * 0.52] },
      { across: 0.47, along: 0.2, up: 0.12, size: [wide * 0.12, tall * 0.5, deep * 0.4] },
    ];
    for (const part of parts) {
      const sideX = part.across * wide;
      const sideZ = part.along * deep;
      yard.addBlock({ at: [stone.at[0] + sideX * cosine + sideZ * sine, stone.at[1] + part.up * tall + sideX * stone.tilt, stone.at[2] - sideX * sine + sideZ * cosine], size: part.size, turn: stone.turn, tilt: stone.tilt, kind: STONE, colour: stoneTone(random, 0.76), light: 0.6, bevel: 0.16, cell, rough: 0.2, hasBottom: true });
    }
    hangRoots(yard, random, stone.at, stone.at[1] - tall * 0.5 - 0.1, [wide / 2, deep / 2], stone.turn, Math.round(wide * deep * countFor(quality, 0.24, 0.15, 0.06)) + 3, 1.6 + tall * 0.34);
    floors.push({ x: stone.at[0], z: stone.at[2], halfWide: wide * 0.47, halfDeep: deep * 0.47, turn: stone.turn, top: stone.at[1] + tall / 2 - 0.12, isRound: false });
  }
}

// Adds one ledge over the water: grey stone in courses, with earth and grass on top.
function addLedge(yard, random, quality, floors, ledge, cell) {
  const { x, z, wide, deep, bottom, top, turn } = ledge;
  yard.moveTo(x, z);
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  function placed(across, along) {
    return [x + across * cosine + along * sine, z - across * sine + along * cosine];
  }
  const tall = top - bottom;
  yard.addBlock({ at: [x, bottom + tall * 0.42, z], size: [wide, tall * 0.84, deep], turn, kind: STONE, colour: stoneTone(random, 0.8), light: 1, bevel: 0.24, cell, rough: 0.24, hasBottom: true });
  // Courses that stand out and draw back along its rim.
  const around = [];
  for (let share = 0; share < 1; share += 0.2) {
    around.push([(share + 0.1 - 0.5) * wide, deep / 2, wide * 0.2, 0], [(share + 0.1 - 0.5) * wide, -deep / 2, wide * 0.2, 0]);
  }
  for (let share = 0; share < 1; share += 0.25) {
    around.push([wide / 2, (share + 0.125 - 0.5) * deep, deep * 0.25, 1], [-wide / 2, (share + 0.125 - 0.5) * deep, deep * 0.25, 1]);
  }
  for (const [across, along, long, side] of around) {
    if (random() < 0.24) {
      continue;
    }
    const high = tall * (0.2 + 0.34 * random());
    const thick = 0.7 + 1.2 * random();
    let size = [long * 1.02, high, thick];
    if (side === 1) {
      size = [thick, high, long * 1.02];
    }
    const [pointX, pointZ] = placed(across, along);
    const lift = bottom + tall * (0.2 + 0.52 * random());
    yard.addBlock({ at: [pointX, lift, pointZ], size, turn, kind: STONE, colour: stoneTone(random, 0.8), light: 0.8, bevel: 0.14, cell, rough: 0.14, hasBottom: true });
  }
  // Its top is a field of its own, higher in the middle, with a ragged lip.
  const rows = countFor(quality, 12, 9, 6);
  const columns = countFor(quality, 16, 12, 7);
  // Its outermost lines lie close together, so that it stays level almost to the edge and
  // then hangs down over the stone.
  function lineAt(index, count) {
    if (index === 0 || index === count - 1) {
      return Math.sign(index - 1);
    }
    return (((index - 1) / (count - 3)) * 2 - 1) * 0.95;
  }
  yard.addSheet("solid", rows, columns, {
    isTurned: true,
    placeAt(row, column) {
      const across = lineAt(column, columns);
      const along = lineAt(row, rows);
      const ragged = 1.012 + 0.05 * noiseAt(across * 5 + x, along * 5 + z);
      const [pointX, pointZ] = placed(across * wide * 0.5 * ragged, along * deep * 0.5 * ragged);
      const rim = Math.max(Math.abs(across), Math.abs(along));
      let height = top - 0.12 + 0.5 * (noiseAt(pointX * 0.3, pointZ * 0.3) - 0.5) * (1 - rim * rim);
      if (rim > 0.99) {
        height = bottom + tall * (0.68 + 0.13 * noiseAt(pointX * 0.7, pointZ * 0.7));
      }
      return [pointX, height, pointZ];
    },
    colourAt() {
      return [1.8, 1.62, 1.1];
    },
    extraAt() {
      return [0, 0, TURF];
    },
  });
  floors.push({ x, z, halfWide: wide * 0.5, halfDeep: deep * 0.5, turn, top: top - 0.1, isRound: false });
  hangRoots(yard, random, [x, 0, z], bottom, [wide / 2, deep / 2], turn, Math.round(wide * deep * countFor(quality, 0.14, 0.08, 0.03)), 4);
  // Grass, spikes and stalks on it.
  const many = Math.round(wide * deep * countFor(quality, 0.7, 0.45, 0.12));
  for (let plant = 0; plant < many; plant += 1) {
    const across = (random() * 2 - 1) * wide * 0.47;
    const along = (random() * 2 - 1) * deep * 0.47;
    const [pointX, pointZ] = placed(across, along);
    const facing = random() * Math.PI;
    const share = random();
    let box = CARDS.reed;
    let size = 0.9;
    let tint = [2.3, 3, 1.4];
    if (share < 0.2) {
      box = CARDS.spike;
      tint = [1, 1, 1];
    } else if (share < 0.27) {
      box = CARDS.stalk;
      size = 1.3;
      tint = [1, 1, 1];
    }
    size *= 0.8 + 0.5 * random();
    yard.addCard(box, [pointX, top - 0.3, pointZ], [Math.cos(facing) * size * 1.3, 0, Math.sin(facing) * size * 1.3], [0, size, 0], tint, 0.06);
  }
}

/* ------------------------------------------------------------------ */
/* Terraces, walls and the channel                                      */
/* ------------------------------------------------------------------ */

// The rim of a terrace as places a few metres apart: { x, z, turn }. Its corners are round.
function rimOf(terrace, step) {
  const places = [];
  const across = terrace.wide - terrace.round;
  const along = terrace.deep - terrace.round;
  const cosine = Math.cos(terrace.turn);
  const sine = Math.sin(terrace.turn);
  const corners = [[across, along, 0], [-across, along, 1], [-across, -along, 2], [across, -along, 3]];
  function push(sideX, sideZ, facing) {
    places.push({ x: terrace.x + sideX * cosine + sideZ * sine, z: terrace.z - sideX * sine + sideZ * cosine, facing: facing - terrace.turn });
  }
  for (let index = 0; index < 4; index += 1) {
    const [middleX, middleZ, quarter] = corners[index];
    const next = corners[(index + 1) % 4];
    const bends = Math.max(1, Math.round((terrace.round * Math.PI * 0.5) / step));
    for (let bend = 0; bend < bends; bend += 1) {
      const facing = ((quarter + (bend + 0.5) / bends) * Math.PI) / 2;
      push(middleX + Math.cos(facing) * terrace.round, middleZ + Math.sin(facing) * terrace.round, facing);
    }
    const facing = ((quarter + 1) * Math.PI) / 2;
    const fromX = middleX + Math.cos(facing) * terrace.round;
    const fromZ = middleZ + Math.sin(facing) * terrace.round;
    const toX = next[0] + Math.cos(facing) * terrace.round;
    const toZ = next[1] + Math.sin(facing) * terrace.round;
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const parts = Math.max(1, Math.round(long / step));
    for (let part = 0; part < parts; part += 1) {
      const share = (part + 0.5) / parts;
      push(fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share, facing);
    }
  }
  return places;
}

// Adds the walls of the terraces: courses of stone, a coping that has lost stones, and a
// lip of dark earth with grass hanging over it (pictures 08 and 17).
function addTerraces(yard, random, quality, ground, floors, cell) {
  const soft = earthCell(quality);
  const long = countFor(quality, 4.6, 7, 12);
  for (let level = 0; level < TERRACES.length; level += 1) {
    const terrace = TERRACES[level];
    let foot = -0.6;
    if (level > 0) {
      foot = TERRACES[level - 1].top - 1;
    }
    for (const place of rimOf(terrace, long)) {
      yard.moveTo(place.x, place.z);
      const wayX = Math.cos(place.facing);
      const wayZ = Math.sin(place.facing);
      let low = foot;
      if (level === 0) {
        low = Math.min(ground.heightAt(place.x + wayX * 6, place.z + wayZ * 6), ground.heightAt(place.x + wayX * 9, place.z + wayZ * 9)) - 1.2;
      }
      const tall = terrace.top - low;
      const turn = -place.facing + Math.PI / 2;
      // Holds an orb up on a course: `out` its middle, `deep` how far it goes in.
      const addFloor = (out, deep, top) => {
        floors.push({ x: place.x + wayX * out, z: place.z + wayZ * out, halfWide: long * 0.56, halfDeep: deep / 2, turn, top, isRound: false, room: 1.6 });
      };
      addFloor(-2.6, 8, terrace.top - 0.05);
      // Some of the rim is a cliff of earth with grass on it instead of stone.
      const isEarth = noiseAt(place.x * 0.09 + level * 30, place.z * 0.09 + 12) > 0.62;
      if (isEarth) {
        addMound(yard, random, { x: place.x - wayX * 2, z: place.z - wayZ * 2, base: low, tall, wide: long * 1.75, deep: 13 + random(), turn, kind: TURF, colour: [1.15, 1.05, 0.96], spokes: countFor(quality, 22, 16, 10) });
        continue;
      }
      const courses = [[0, 0.5, 1.7], [0.44, 0.78, 1.2]];
      for (const [from, to, stands] of courses) {
        const out = stands + (random() - 0.5) * 0.5;
        const deep = 5.4;
        yard.addBlock({ at: [place.x + wayX * (out - deep / 2 + 1), low + tall * (from + to) / 2, place.z + wayZ * (out - deep / 2 + 1)], size: [long * 1.06, tall * (to - from), deep], turn, kind: STONE, colour: stoneTone(random, 0.86), light: 1, bevel: 0.14, cell, rough: 0.12, hidden: NO_BACK });
        addFloor(out - deep / 2 + 1, deep, low + tall * to - 0.05);
      }
      if (random() > 0.14) {
        const high = tall * 0.24 + 0.4 * random();
        const out = -2.6 + random() * 0.4;
        yard.addBlock({ at: [place.x + wayX * out, low + tall * 0.76 + high / 2, place.z + wayZ * out], size: [long * 1.03, high, 8.4], turn, kind: STONE, colour: stoneTone(random, 0.94), light: 0.4, bevel: 0.16, cell, rough: 0.12 });
      } else {
        yard.addBlock({ at: [place.x - wayX * 3, low + tall * 0.86, place.z - wayZ * 3], size: [long * 1.1, tall * 0.26, 8], turn, kind: TURF, colour: [0.9, 0.86, 0.88], light: 0, bevel: 0.4, cell: soft, rough: 0.5 });
      }
    }
  }
}

// Adds the round Vex ring that stands on the terraces (picture 08), with a dais.
function addRing(yard, random, quality, x, z, height, radius) {
  yard.moveTo(x, z);
  const blocks = countFor(quality, 22, 18, 12);
  for (let block = 0; block < blocks; block += 1) {
    const angle = (block / blocks) * FULL_TURN;
    const wide = (FULL_TURN * radius) / blocks;
    // Around a lying axis the blocks are leaned by their tilt.
    yard.addBlock({ at: [x + Math.cos(angle) * radius, height + radius * 0.82 + Math.sin(angle) * radius, z], size: [0.9 + 0.16 * (block % 2), wide * 1.08, 1.3 + 0.3 * (block % 3)], turn: 0, tilt: angle, kind: STONE, colour: stoneTone(random, 0.7), light: 1, bevel: 0.09, cell: 1.6, rough: 0.05, hasBottom: true });
  }
  yard.addBlock({ at: [x, height - 0.1, z], size: [radius * 2.7, 0.9, 5], turn: 0, kind: STONE, colour: stoneTone(random), light: 0, bevel: 0.14, cell: 1.8, rough: 0.1 });
  yard.addBlock({ at: [x, height + 0.4, z], size: [radius * 1.9, 0.7, 3.4], turn: 0, kind: STONE, colour: stoneTone(random), light: 0, bevel: 0.12, cell: 1.8, rough: 0.1 });
}

// The places along the channel, every `step` metres: { x, z, wayX, wayZ, long }. Steps grow
// where it is far off.
function alongChannel(step) {
  const places = [];
  for (let part = 0; part < CHANNEL.length - 1; part += 1) {
    const from = CHANNEL[part];
    const to = CHANNEL[part + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const wayX = (to[0] - from[0]) / length;
    const wayZ = (to[1] - from[1]) / length;
    let walked = 0;
    while (walked < length - 0.5) {
      const pointX = from[0] + wayX * walked;
      const pointZ = from[1] + wayZ * walked;
      const away = Math.max(0, Math.hypot(pointX - 60, pointZ) - 240);
      const long = Math.min(length - walked, step * (1 + away / 45));
      places.push({ x: pointX + (wayX * long) / 2, z: pointZ + (wayZ * long) / 2, wayX, wayZ, long, away });
      walked += long;
    }
  }
  return places;
}

// Adds the channel: stepped pale walls at both sides and the white fluid between them.
function addChannel(yard, random, quality, floors, cell) {
  for (const place of alongChannel(countFor(quality, 10, 19, 28))) {
    yard.moveTo(place.x, place.z);
    const cut = channelCutAt(place.x, place.z);
    // Out on the plain it is a wall that stands on it, with the fluid high up.
    let lift = 0;
    let base = FLUID - 1.6;
    if (cut <= 0.5) {
      lift = 7.6;
      base = -1.5;
    }
    let size = cell;
    if (place.away > 20) {
      size = 0;
    }
    const turn = Math.atan2(-place.wayZ, place.wayX);
    const courses = [{ out: CHANNEL_HALF + 1.4, thick: 3.2, top: -2.2 }, { out: CHANNEL_HALF + 4, thick: 3.4, top: 0.2 }, { out: CHANNEL_HALF + 8.4, thick: 6.8, top: 2.3 }];
    if (quality === "low") {
      courses.splice(0, 2, { out: CHANNEL_HALF + 2.6, thick: 5.6, top: -0.9 });
    }
    for (const side of [-1, 1]) {
      for (const course of courses) {
        let hidden = [[2, side]];
        if (cut <= 0.5 && course === courses[courses.length - 1]) {
          hidden = [];
        }
        let top = course.top + lift;
        const change = random();
        if (change < 0.16) {
          top += 0.8;
        } else if (change > 0.9) {
          top -= 0.7;
        }
        const out = (course.out + (random() - 0.5) * 0.4) * side;
        yard.addBlock({ at: [place.x - place.wayZ * out, (base + top) / 2, place.z + place.wayX * out], size: [place.long * 1.03, top - base, course.thick], turn, kind: STONE, colour: stoneTone(random, 0.96), light: 1, bevel: 0.16, cell: size, rough: 0.12, hidden });
        if (place.away < 200) {
          floors.push({ x: place.x - place.wayZ * out, z: place.z + place.wayX * out, halfWide: place.long * 0.51, halfDeep: course.thick * 0.5, turn, top: top - 0.05, isRound: false });
        }
      }
    }
    if (place.away < 200) {
      floors.push({ x: place.x, z: place.z, halfWide: place.long * 0.56, halfDeep: CHANNEL_HALF, turn, top: FLUID + lift, isRound: false });
    }
  }
  // The fluid, as one ribbon in the cut part and one that starts higher outside.
  const places = alongChannel(7.4);
  for (const isCut of [true, false]) {
    const part = places.filter((place) => { return channelCutAt(place.x, place.z) > 0.5 === isCut; });
    // The part outside the cut lies at both ends of it.
    const runs = [[]];
    for (const place of part) {
      const run = runs[runs.length - 1];
      if (run.length > 0 && Math.hypot(run[run.length - 1].x - place.x, run[run.length - 1].z - place.z) > place.long * 2.5 + 20) {
        runs.push([place]);
      } else {
        run.push(place);
      }
    }
    for (const run of runs) {
      if (run.length < 2) {
        continue;
      }
      let level = FLUID;
      if (!isCut) {
        level += 7.6;
      }
      yard.moveTo(run[Math.floor(run.length / 2)].x, run[Math.floor(run.length / 2)].z);
      yard.addSheet("fluid", run.length, 2, {
        isTurned: false,
        placeAt(row, column) {
          const place = run[row];
          let along = 0;
          if (row === 0) {
            along = -place.long * 0.6;
          } else if (row === run.length - 1) {
            along = place.long * 0.6;
          }
          const side = (column * 2 - 1) * (CHANNEL_HALF + 1.2);
          return [place.x + place.wayX * along - place.wayZ * side, level, place.z + place.wayZ * along + place.wayX * side];
        },
        colourAt() {
          return [1, 1, 1];
        },
        extraAt() {
          return [0, 0, 0];
        },
      });
    }
    // Where the high part begins, a wall closes it, down which nothing runs.
    if (!isCut) {
      for (const run of runs) {
        for (const end of [run[0], run[run.length - 1]]) {
          if (end === undefined || end.away > 200) {
            continue;
          }
          yard.moveTo(end.x, end.z);
          yard.addBlock({ at: [end.x, 1, end.z], size: [4, 8, CHANNEL_HALF * 2 + 6], turn: Math.atan2(-end.wayZ, end.wayX), kind: STONE, colour: stoneTone(random), light: 1, bevel: 0.2, cell, rough: 0.16 });
          floors.push({ x: end.x, z: end.z, halfWide: 2, halfDeep: CHANNEL_HALF + 3, turn: Math.atan2(-end.wayZ, end.wayX), top: 4.95, isRound: false });
        }
      }
    }
  }
  // The broken stone block that hangs over it (picture 11).
  const block = { at: [206, 6.6, 118], size: [13, 5.4, 9], turn: 0.5, tilt: 0 };
  addFloating(yard, random, quality, floors, block, cell);
}

// Low stepped walls and old foundations in the grass between the ponds and the great
// cylinder (pictures 01, 10 and 14): [x, z, turn, how many stones long, height].
const WALLS = [[6, -124, 0.14, 7, 2.6], [10, -129, 0.14, 5, 4.2], [34, -118, -0.2, 6, 2.2], [-27, -100, 0.4, 5, 1.8], [-94, -84, -0.3, 6, 2.6], [-100, -92, -0.3, 4, 4.4], [66, -104, 0.5, 5, 2.4], [-24, -172, 0.2, 6, 3.4], [112, -36, 0.9, 5, 2.4], [116, -41, 0.9, 3, 4]];

// Cliffs of earth a man high, with grass on top (picture 14): [x, z, wide, deep, tall, turn].
const STEPS = [[-18, -90, 9, 5, 1.6, 0.2], [14, -108, 12, 6, 1.7, -0.15], [23, -103, 7, 5, 1.2, 0.3], [-8, -118, 8, 5, 1.5, 0.5], [44, -96, 9, 6, 1.5, 0.1], [128, 60, 9, 6, 1.8, 0.4], [120, -14, 11, 7, 1.9, -0.3], [-74, -92, 10, 6, 1.7, 0.6]];

// Adds a mound of earth with steep, crumbled sides and grass on top. `mound`: { x, z, base,
// tall, wide, deep, turn, kind, colour, spokes }.
function addMound(yard, random, mound) {
  const { x, z, base, tall, wide, deep, turn, spokes } = mound;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // From the middle of its top to its foot: [how far out, how high], both as shares.
  const lip = 0.3 / Math.max(1.8, tall);
  const rings = [[0.02, 1 + lip * 0.1], [0.55, 1 + lip * 0.2], [0.9, 1 - lip * 0.2], [1, 1 - lip], [0.95, 0.4], [1.08, -1 / tall]];
  function placeAt(row, column) {
    const angle = ((column % spokes) / spokes) * FULL_TURN;
    const across = Math.cos(angle);
    const along = Math.sin(angle);
    // Between a round plan and one with corners, and bitten into here and there.
    const square = Math.pow(Math.pow(Math.abs(across), 2.6) + Math.pow(Math.abs(along), 2.6), -1 / 2.6);
    const bitten = 0.72 + 0.5 * noiseAt(across * 2.1 + x, along * 2.1 + z) + 0.16 * noiseAt(across * 5.3 + z, along * 5.3 + row * 0.7);
    const out = rings[row][0] * square * bitten;
    const sideX = across * out * wide * 0.5;
    const sideZ = along * out * deep * 0.5;
    const bump = 0.22 * Math.min(2, tall) * (noiseAt(sideX * 0.5 + x, sideZ * 0.5 + z) - 0.5);
    return [x + sideX * cosine + sideZ * sine, base + tall * rings[row][1] + bump, z - sideX * sine + sideZ * cosine];
  }
  yard.addSheet("solid", rings.length, spokes + 1, {
    isRound: true,
    isTurned: false,
    placeAt,
    colourAt(row) {
      const shade = 1 - 0.22 * Math.max(0, row - 2);
      return [mound.colour[0] * shade, mound.colour[1] * shade, mound.colour[2] * shade];
    },
    extraAt() {
      return [0, 0, mound.kind];
    },
  });
  // Dry grass hangs over its rim.
  for (let tuft = 0; tuft < spokes; tuft += 1) {
    const foot = placeAt(2, tuft);
    const facing = random() * Math.PI;
    const size = 0.6 + 0.5 * random();
    yard.addCard(CARDS.reed, [foot[0], foot[1] - 0.12, foot[2]], [Math.cos(facing) * size * 1.6, 0, Math.sin(facing) * size * 1.6], [0, size, 0], [2.3, 3, 1.4], 0.05);
  }
}

// Adds them.
function addRuins(yard, random, quality, ground, floors, cell) {
  const spokes = countFor(quality, 26, 17, 10);
  for (const [x, z, turn, count, tall] of WALLS) {
    yard.moveTo(x, z);
    let along = -count * 1.9;
    for (let stone = 0; stone < count; stone += 1) {
      const long = 3 + random() * 1.8;
      const pointX = x + Math.cos(turn) * (along + long / 2);
      const pointZ = z - Math.sin(turn) * (along + long / 2);
      along += long * (0.98 + 0.1 * random());
      if (random() < 0.12) {
        continue;
      }
      const base = ground.heightAt(pointX, pointZ) - 0.9;
      const high = tall * (0.62 + 0.42 * random()) + 0.9;
      const deep = 2 + random() * 1.4;
      yard.addBlock({ at: [pointX, base + high / 2, pointZ], size: [long, high, deep], turn: turn + (random() - 0.5) * 0.05, tilt: (random() - 0.5) * 0.04, kind: STONE, colour: stoneTone(random, 0.86), light: 0.8, bevel: 0.16, cell, rough: 0.16 });
      floors.push({ x: pointX, z: pointZ, halfWide: long / 2, halfDeep: deep / 2, turn, top: base + high - 0.1, isRound: false });
    }
  }
  for (const [x, z, wide, deep, tall, turn] of STEPS) {
    yard.moveTo(x, z);
    const base = ground.heightAt(x, z);
    addMound(yard, random, { x, z, base, tall, wide: wide * 1.1, deep: deep * 1.1, turn, kind: TURF, colour: [1.2, 1.08, 0.98], spokes });
    addMound(yard, random, { x: x + Math.cos(turn) * wide * 0.4, z: z - Math.sin(turn) * wide * 0.4 + deep * 0.4, base, tall: tall * 0.5, wide: wide * 0.7, deep: deep * 0.75, turn: turn + 0.4, kind: TURF, colour: [1.05, 1.02, 1], spokes: Math.round(spokes * 0.7) });
    floors.push({ x, z, halfWide: wide * 0.46, halfDeep: deep * 0.46, turn, top: base + tall - 0.05, isRound: true, room: 0.9 });
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Adds everything. Puts what holds an orb up on `floors` ({ x, z, halfWide, halfDeep, turn,
// top, isRound, room }), and long shade on `shadows`.
export async function addVex(yard, random, quality, ground, floors, shadows, breathe) {
  const cell = countFor(quality, 3.2, 7, 12);
  // The great cylinder over its stepped platform.
  const base = ground.heightAt(GREAT.x, GREAT.z);
  addCylinder(yard, random, { ...GREAT, skin: "great", sides: countFor(quality, 96, 64, 36), isFine: true });
  const layers = [{ radius: GREAT.radius * 1.34, bottom: base - 1.4, top: base + 2.2, hollow: GREAT.radius * 0.95 }, { radius: GREAT.radius * 1.08, bottom: base + 1, top: base + 4.8, hollow: GREAT.radius * 0.6 }, { radius: GREAT.radius * 0.72, bottom: base + 3.8, top: base + 7.4 }];
  for (const layer of layers) {
    addPlatform(yard, random, ground, floors, { x: GREAT.x, z: GREAT.z, ...layer, blocks: Math.round(layer.radius * countFor(quality, 1, 0.8, 0.55)), cell, light: 1, colour: 0.72 });
    await breathe();
  }
  // Wings of the platform that reach out over the meadow (picture 01).
  for (const [angle, out, wide, deep, tall] of [[0.35, 43, 17, 9, 3.4], [0.62, 46, 11, 8, 2], [1.5, 42, 20, 9, 2.8], [2.5, 44, 15, 8, 3.6], [2.86, 48, 12, 9, 1.9], [-0.7, 43, 14, 8, 3], [3.9, 42, 16, 8, 2.6]]) {
    const pointX = GREAT.x + Math.cos(angle) * out;
    const pointZ = GREAT.z + Math.sin(angle) * out;
    const low = ground.heightAt(pointX, pointZ);
    yard.moveTo(pointX, pointZ);
    const turn = -angle + Math.PI / 2;
    yard.addBlock({ at: [pointX, low + tall / 2 - 0.7, pointZ], size: [wide, tall + 1.4, deep], turn, kind: STONE, colour: stoneTone(random, 0.74), light: 1, bevel: 0.22, cell, rough: 0.2 });
    yard.addBlock({ at: [pointX + Math.cos(turn) * wide * 0.16, low + tall + 0.3, pointZ - Math.sin(turn) * wide * 0.16], size: [wide * 0.56, 1.3, deep * 0.7], turn, kind: STONE, colour: stoneTone(random, 0.78), light: 1, bevel: 0.16, cell, rough: 0.14 });
    yard.addBlock({ at: [pointX - Math.cos(turn) * wide * 0.3, low + tall + 0.1, pointZ + Math.sin(turn) * wide * 0.3], size: [wide * 0.2, 1, deep * 0.4], turn, kind: STONE, colour: stoneTone(random, 0.78), light: 0.5, bevel: 0.14, cell, rough: 0.14 });
    floors.push({ x: pointX, z: pointZ, halfWide: wide * 0.48, halfDeep: deep * 0.48, turn, top: low + tall - 0.1, isRound: false });
  }
  shadows.push([GREAT.x, GREAT.z, GREAT.radius * 1.1, 26]);
  await breathe();

  for (const cylinder of CYLINDERS) {
    const low = ground.heightAt(cylinder.x, cylinder.z);
    let skin = "great";
    let sides = countFor(quality, 40, 28, 18);
    if (cylinder.isNear === true) {
      skin = "small";
      sides = countFor(quality, 56, 40, 24);
      shadows.push([cylinder.x, cylinder.z, cylinder.radius * 1.2, cylinder.bottom + cylinder.tall * 0.4]);
      // A round, pale floor under it (picture 14), and a lower ring of stones.
      addPlatform(yard, random, ground, floors, { x: cylinder.x, z: cylinder.z, radius: cylinder.radius * 1.5, bottom: low - 1, top: low + 0.55, blocks: Math.max(9, Math.round(cylinder.radius * 2)), cell, light: 0.6, colour: 1.05 });
    }
    addCylinder(yard, random, { x: cylinder.x, z: cylinder.z, radius: cylinder.radius, bottom: low + cylinder.bottom, top: low + cylinder.bottom + cylinder.tall, skin, sides, isFine: cylinder.isNear === true });
    await breathe();
  }
  for (const [x, z, radius, tall] of FAR_TOWERS) {
    addCylinder(yard, random, { x, z, radius, bottom: 8, top: tall, skin: "great", sides: 14, isFine: false });
    addCylinder(yard, random, { x: x + radius * 2.6, z, radius: radius * 0.7, bottom: 0, top: tall * 0.7, skin: "great", sides: 12, isFine: false });
  }
  for (const stone of FLOATING) {
    addFloating(yard, random, quality, floors, stone, cell);
  }
  // Crumbs that hang about the great cylinder (picture 09).
  for (let crumb = 0; crumb < countFor(quality, 40, 22, 12); crumb += 1) {
    const angle = random() * FULL_TURN;
    const out = GREAT.radius * (1.2 + 1.1 * random());
    const size = 0.5 + 1.7 * random() * random();
    const at = [GREAT.x + Math.cos(angle) * out, 24 + 84 * random(), GREAT.z + Math.sin(angle) * out];
    yard.moveTo(at[0], at[2]);
    yard.addBlock({ at, size: [size * 1.7, size, size * 1.2], turn: random() * 3, tilt: (random() - 0.5) * 0.6, kind: STONE, colour: stoneTone(random, 0.8), light: 0, bevel: 0.1, cell: 0, rough: 0.1, hasBottom: true });
  }
  await breathe();
  for (const ledge of LEDGES) {
    addLedge(yard, random, quality, floors, ledge, cell);
    await breathe();
  }
  addTerraces(yard, random, quality, ground, floors, cell);
  addRing(yard, random, quality, 182, -2, TERRACES[2].top, 4.4);
  await breathe();
  addChannel(yard, random, quality, floors, cell);
  addRuins(yard, random, quality, ground, floors, cell);
  await breathe();
}

// Whether a place is inside a terrace's walls, where plants stand on stone.
export function isOnWall(pointX, pointZ) {
  return TERRACES.some((terrace) => {
    return Math.abs(insideTerrace(terrace, pointX, pointZ)) < 4;
  });
}

// The pale beam that comes out from under one cylinder, and the soft light under the great
// one. One mesh; `strength` is a uniform.
export function makeBeams(THREE, ground, sceneColour) {
  const positions = [];
  const shares = [];
  const indices = [];
  function addShaft(x, z, bottom, top, low, high, bright) {
    const sides = 28;
    const first = positions.length / 3;
    for (let ring = 0; ring < 2; ring += 1) {
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * FULL_TURN;
        const radius = [low, high][ring];
        positions.push(x + Math.cos(angle) * radius, [bottom, top][ring], z + Math.sin(angle) * radius);
        shares.push([0, 1][ring], bright);
      }
    }
    for (let side = 0; side < sides; side += 1) {
      const here = first + side;
      indices.push(here, here + 1, here + sides + 1, here + 1, here + sides + 2, here + sides + 1);
    }
  }
  const beamed = CYLINDERS.find((cylinder) => { return cylinder.hasBeam === true; });
  const low = ground.heightAt(beamed.x, beamed.z);
  addShaft(beamed.x, beamed.z, low + 0.4, low + beamed.bottom + 0.1, beamed.radius * 0.62, beamed.radius * 0.5, 0.3);
  addShaft(beamed.x, beamed.z, low + 0.4, low + beamed.bottom + 0.1, beamed.radius * 0.3, beamed.radius * 0.24, 0.5);
  addShaft(GREAT.x, GREAT.z, 7.8, GREAT.bottom + 0.4, GREAT.radius * 0.58, GREAT.radius * 0.96, 0.34);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("share", new THREE.BufferAttribute(new Float32Array(shares), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms: { shine: { value: sceneColour(THREE, "#bfe2ff") }, seconds: { value: 0 } },
    vertexShader: `
      attribute vec2 share;
      varying vec2 shareHere;
      varying float edge;
      varying vec3 place;
      void main() {
        shareHere = share;
        place = position;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * seen;
        edge = 1.0;
      }`,
    fragmentShader: `
      uniform vec3 shine;
      uniform float seconds;
      varying vec2 shareHere;
      varying float edge;
      varying vec3 place;
      void main() {
        // Strongest above, never a hard edge from the side, and faint to who flies in it.
        vec3 across = normalize(cross(dFdx(place), dFdy(place)));
        float soft = pow(abs(dot(across, normalize(cameraPosition - place))), 1.5);
        float run = 0.86 + 0.14 * sin(place.y * 1.7 + seconds * 2.4);
        gl_FragColor = vec4(shine * shareHere.y * soft * run * (0.25 + 0.75 * shareHere.x) * edge * smoothstep(2.0, 26.0, length(cameraPosition - place)), 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-beams";
  mesh.renderOrder = 4;
  return mesh;
}
