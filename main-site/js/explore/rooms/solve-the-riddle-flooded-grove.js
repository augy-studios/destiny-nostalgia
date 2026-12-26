// Explore: the grove of Flooded Inspection: moss, reeds and a crooked tree
// between two mossy blocks, and in the north two dark terraces with three pairs
// of purple gates. A channel between the terraces leads to the waterfall
// (solve-the-riddle-fall.js), and behind that goes the way on. It is built in
// its own numbers and lifted by GROVE_AT.
import {
  BED, CHANNEL, FALL, GATES, GROVE, GROVE_FLOOR, HIGH_WATER, LANDING, PATH, SIDE, TERRACE, mossAt,
} from "./solve-the-riddle-flooded-plan.js";
import {
  BLACK, DARK, EAST, GREEN_REED, LAMP_WHITE, MOSS, PALE, RUSTY, SOUTH, UP, WHOLE, YELLOW_REED, archPanel, dimmed, layBoulder, layKerb, raiseGate, raisePillar, raiseWall, straight3,
} from "./solve-the-riddle-flooded-parts.js";
import { growReeds, growTree, hangMoss, layDeadwood, raiseStumps } from "./solve-the-riddle-plants.js";

// The hanging block of the grove: how low it comes, and its outline from the
// left at the back round the front to the right, [x, z].
const MASS = { low: 8.9, outline: [[-13.4, 47], [-13.4, 60.4], [-5.4, 68], [10.3, 68], [17.2, 61.4], [17.2, 47]] };
// The hole in it that lets light fall before the middle gates.
const LIGHT_HOLE = { left: -1.6, right: 1.6, from: 54, to: 57.4 };
// How wide the way up from the pillar hall is, to each side of the middle.
const SOUTH_MOUTH = 7.5;
const BLOCK = { ...PALE, tint: [0.72, 0.8, 0.72], grime: 0.16 };
const SLAB = { ...PALE, tint: [0.6, 0.66, 0.58], grime: 0.75 };
const FRONT = { kind: 1, tint: [0.42, 0.62, 0.58], grime: 0.35, metres: 6 };

// The dry stone on the right: slabs in rows along its slanting edge, then a
// path along the wall.
function layLanding({ shapes, random }) {
  const { x: startX, z: startZ, wayX, wayZ, long } = LANDING;
  const turn = Math.atan2(-wayZ, wayX);
  const stone = () => { return { ...PALE, tint: [0.7 + random() * 0.2, 0.78 + random() * 0.2, 0.68], grime: 0.25 }; };
  let along = -5.6;
  while (along < long) {
    const wide = 1.5 + random() * 1.4;
    let across = random() * 0.12;
    while (across < 9) {
      const deep = 1.3 + random() * 1.5;
      const x = startX + wayX * (along + wide / 2) - wayZ * (across + deep / 2);
      const z = startZ + wayZ * (along + wide / 2) + wayX * (across + deep / 2);
      if (x < SIDE - 0.4 && z < GROVE.to + 0.6) {
        shapes.block([x, BED, z], [wide - 0.035, GROVE_FLOOR - BED - random() * 0.04, deep - 0.035], stone(), { cut: 0.05, turn });
      }
      across += deep;
    }
    along += wide;
  }
  let z = PATH.start + 1.4;
  while (z > PATH.end + 0.6) {
    const deep = Math.min(z - PATH.end, 1.8 + random() * 2);
    let x = PATH.from + (random() - 0.5) * 0.25;
    while (x < PATH.to - 0.1) {
      const wide = Math.min(PATH.to - x, 1.4 + random() * 1.4);
      shapes.block([x + wide / 2, BED, z - deep / 2], [wide - 0.04, GROVE_FLOOR - BED - random() * 0.05, deep - 0.04], stone(), { cut: 0.05 });
      x += wide;
    }
    z -= deep;
  }
}

// The great block that hangs over the grove. Seen from above it has slanting
// corners in front; large plates in several depths cover it.
function hangMass(room) {
  const { shapes, random, detail } = room;
  const low = MASS.low;
  const high = GROVE.ceiling;
  const outline = MASS.outline;
  outline.slice(1).forEach(([x, z], index) => {
    const [beforeX, beforeZ] = outline[index];
    const long = Math.hypot(x - beforeX, z - beforeZ);
    const along = [(x - beforeX) / long, 0, (z - beforeZ) / long];
    const out = [-along[2], 0, along[0]];
    const place = (across, rise, off) => { return [beforeX + along[0] * across + out[0] * off, rise, beforeZ + along[2] * across + out[2] * off]; };
    shapes.quad([place(0, low, 0), place(long, low, 0), place(long, high, 0), place(0, high, 0)], dimmed(DARK, 1.3));
    // Plates in two rows, with a deep joint between them, some with a frame.
    for (const [foot, top] of [[low + 0.12, low + 3.5], [low + 3.7, low + 7.4], [low + 7.7, high - 0.1]]) {
      let across = 0.05;
      while (across < long - 0.6) {
        const wide = Math.min(long - across - 0.05, 2.6 + random() * 3.8);
        const off = 0.1 + random() * 0.22;
        const look = { ...PALE, tint: [0.33, 0.37, 0.33].map((part) => { return part * (0.88 + random() * 0.24); }), grime: 0.04, metres: 7 };
        const corners = [[across, foot], [across + wide, foot], [across + wide, top], [across, top]];
        const front = corners.map(([right, rise]) => { return place(right, rise, off); });
        const behind = corners.map(([right, rise]) => { return place(right, rise, 0); });
        shapes.quad(front, look);
        for (let side = 0; side < 4; side += 1) {
          const next = (side + 1) % 4;
          shapes.quad([behind[side], behind[next], front[next], front[side]], dimmed(look, 0.7));
        }
        // Thin seams across a plate, and now and then a slanting one.
        for (let seam = 0; seam < 3; seam += 1) {
          const rise = foot + (0.12 + random() * 0.76) * (top - foot);
          const from = across + random() * wide * 0.5;
          const end = from + (across + wide - from) * (0.4 + random() * 0.6);
          const drop = Math.round(random() * 0.8) * (random() - 0.5) * 1.6;
          const till = Math.min(top - 0.06, Math.max(foot + 0.02, rise + drop));
          shapes.quad([place(from, rise, off + 0.012), place(end, till, off + 0.012), place(end, till + 0.05, off + 0.012), place(from, rise + 0.05, off + 0.012)], dimmed(BLACK, 0.4));
        }
        across += wide + 0.06;
      }
    }
    shapes.studs({ from: place(0, low + 0.2, 0.3), along, up: UP, out }, long, high - low - 0.6, Math.round(long * 1.4 * detail.studs), { ...PALE, tint: [0.33, 0.37, 0.33], grime: 0.04 }, { depth: 0.07, most: 3.4 });
  });
  // Its underside, and rows of small sunk fields a little behind the edge.
  const [first, second, third, fourth, fifth, sixth] = outline;
  const under = dimmed(DARK, 0.6);
  const { left, right, from, to } = LIGHT_HOLE;
  shapes.quad([[first[0], low, first[1]], [second[0], low, second[1]], [left, low, second[1]], [left, low, first[1]]], under);
  shapes.quad([[right, low, first[1]], [right, low, second[1]], [fifth[0], low, second[1]], [fifth[0], low, first[1]]], under);
  shapes.quad([[left, low, first[1]], [left, low, from], [right, low, from], [right, low, first[1]]], under);
  shapes.quad([[left, low, to], [left, low, second[1]], [right, low, second[1]], [right, low, to]], under);
  // The sliver that is left, as its two front corners lie not quite level.
  shapes.quad([[second[0], low, second[1]], [fifth[0], low, fifth[1]], [fifth[0], low, second[1]], [second[0], low, second[1]]], under);
  // The hole goes up into the light.
  for (const [start, end] of [[[left, from], [left, to]], [[left, to], [right, to]], [[right, to], [right, from]], [[right, from], [left, from]]]) {
    shapes.quad([[start[0], low, start[1]], [end[0], low, end[1]], [end[0], high, end[1]], [start[0], high, start[1]]], dimmed(DARK, 1.1));
  }
  shapes.quad([[second[0], low, second[1]], [third[0], low, third[1]], [fourth[0], low, fourth[1]], [fifth[0], low, fifth[1]]], under);
  for (let x = third[0] + 0.4; x < fourth[0] - 1; x += 1.7) {
    shapes.block([x + 0.7, low - 0.7, third[1] - 2.6], [1.45, 0.8, 0.5], dimmed(DARK, 0.7 + random() * 0.4));
    shapes.block([x + 0.7, low - 0.55, third[1] - 2.33], [1, 0.42, 0.06], dimmed(BLACK, 0.8));
  }
}

// Two tall blades of stone that hang before the block, with the light falling
// between them and small trees on their ledges, as seen from the hall.
function hangBlades(room) {
  const { shapes, cards, random, detail } = room;
  const high = GROVE.ceiling;
  const stone = { ...PALE, tint: [0.52, 0.57, 0.5], grime: 0.3, metres: 6 };
  for (const [left, right, low, near] of [[-7.2, -2.9, 11.7, 73.4], [-0.9, 5.4, 11.3, 72.2]]) {
    shapes.block([(left + right) / 2, low, near - 1.7], [right - left, high - low, 3.4], stone, { cut: 0.09, top: [0.96, 0.9] });
    shapes.studs({ from: [left + 0.15, low + 0.2, near - 0.02], along: EAST, up: straight3(0, 1, -0.017), out: SOUTH }, right - left - 0.4, high - low - 0.8, Math.round(36 * detail.studs), dimmed(stone, 0.8), { depth: 0.09, most: 1.8 });
  }
  const leaves = [0.26, 0.27, 0.085];
  for (const [x, y, z, long] of [[-3.4, 16.6, 73.9, 0.95], [-3.1, 14.2, 73.7, 0.7], [-0.4, 16.8, 72.8, 1], [4.6, 14, 72.6, 0.8]]) {
    shapes.block([x, y - 0.35, z - 0.3], [1.5, 0.35, 0.9], stone);
    growTree(room.plants, random, { trunk: [[x, y - 0.2, z, 0.07], [x + 0.1, y + 0.3, z + 0.05, 0.05]], crowns: [{ from: 1, way: [0.5, 1, 0.3], long, thick: 0.04 }, { from: 1, way: [-0.6, 0.8, 0.2], long: long * 0.8, thick: 0.035 }], depth: 2, bunch: detail.bunch, leafLong: 0.27, tint: leaves });
    hangMoss(cards, random, { from: [x - 0.75, y - 0.3, z + 0.17], to: [x + 0.75, y - 0.3, z + 0.17], long: 2.2, share: 0.8, layers: 2, tint: [1, 1.05, 0.6] });
  }
}

// The two terraces: a plain dark front with a few thin seams and a thin edge on
// top, and broad flagstones behind it.
function layTerraces({ shapes, random }) {
  const { from, to, top } = TERRACE;
  for (const [left, right] of [[-SIDE, CHANNEL.left], [CHANNEL.right, SIDE]]) {
    let x = left;
    while (x < right - 0.01) {
      let wide = Math.min(right - x, 4 + random() * 4);
      if (right - x - wide < 1.5) {
        wide = right - x;
      }
      shapes.box([x + wide / 2, BED, (from + to) / 2], [wide - 0.02, top - 0.16 - BED, to - from - 0.1], dimmed(FRONT, 0.85 + random() * 0.3));
      shapes.block([x + wide / 2, top - 0.16, to - 0.45], [wide - 0.03, 0.16, 0.95], dimmed(FRONT, 1.5 + random() * 0.4), { cut: 0.04 });
      let z = to - 0.95;
      while (z > from + 0.05) {
        const deep = Math.min(z - from, 2 + random() * 2.2);
        shapes.box([x + wide / 2, top - 0.2, z - deep / 2], [wide - 0.04, 0.2 - random() * 0.03, deep - 0.04], dimmed(FRONT, 1 + random() * 0.45));
        z -= deep;
      }
      // Seams and a broken corner on the front.
      for (let seam = 0; seam < 2; seam += 1) {
        const rise = 1.3 + random() * 1.2;
        shapes.quad([[x + 0.2, rise, to - 0.04], [x + wide * (0.5 + random() * 0.45), rise, to - 0.04], [x + wide * 0.9, rise + 0.035, to - 0.04], [x + 0.2, rise + 0.035, to - 0.04]], dimmed(BLACK, 0.5));
      }
      x += wide;
    }
  }
  // A kerb along both sides of the channel.
  for (const x of [CHANNEL.left - 0.3, CHANNEL.right + 0.3]) {
    for (let z = from + 1.2; z < to - 1.4; z += 2.6) {
      shapes.block([x, top - 0.02, z + 1.2], [0.6, 0.13, 2.55], dimmed(FRONT, 1.4 + random() * 0.5), { cut: 0.04 });
    }
  }
}

// A low block with arched panels on its sides under a slab that hangs over;
// grass grows on it, and moss hangs from three of its edges.
function raiseMossyBlock({ shapes, cards, plants, random, detail }, { x, z, wide, deep, top, slab }) {
  shapes.block([x, BED, z], [wide, top - BED - 0.5, deep], BLOCK, { cut: 0.1 });
  shapes.block([x, BED, z], [wide + 0.3, 1.45 - BED, deep + 0.3], dimmed(BLOCK, 0.6), { cut: 0.1, top: [0.96, 0.96] });
  shapes.block([x, top - 0.5, z], [slab[0], 0.5, slab[1]], SLAB, { cut: 0.1 });
  shapes.block([x, top - 0.62, z], [slab[0] - 0.35, 0.13, slab[1] - 0.35], dimmed(SLAB, 0.6), { cut: 0.05 });
  const archHigh = top - 0.72 - 1.2;
  for (const [turn, reach, long] of [[0, deep / 2, wide], [Math.PI / 2, wide / 2, deep], [-Math.PI / 2, wide / 2, deep]]) {
    shapes.standAt(x, z, turn);
    for (const off of [-0.235, 0.235]) {
      archPanel(shapes, [long * off, 1.2, reach + 0.005], long * 0.19, archHigh);
    }
    shapes.standFree();
  }
  const halfX = slab[0] / 2 + 0.04;
  const halfZ = slab[1] / 2 + 0.04;
  for (const [from, to, share] of [[[x - halfX, z + halfZ], [x + halfX, z + halfZ], 0.85], [[x + halfX, z + halfZ], [x + halfX, z - halfZ], 0.75], [[x - halfX, z - halfZ], [x - halfX, z + halfZ], 0.75]]) {
    hangMoss(cards, random, { from: [from[0], top - 0.06, from[1]], to: [to[0], top - 0.06, to[1]], long: 1.7, share, layers: detail.moss, tint: [0.78, 0.86, 0.58] });
  }
  const tufts = [];
  for (const [offX, offZ] of [[-0.28, 0.1], [0.26, 0.16], [0, -0.2], [0.05, 0.3]]) {
    tufts.push({ at: [x + slab[0] * offX, top - 0.05, z + slab[1] * offZ], reach: 0.85, count: 110, high: 0.95, wide: 0.04, tint: [0.27, 0.33, 0.12] });
  }
  growReeds(plants, random, tufts, { share: detail.reeds, parts: detail.blades });
}

// The way behind the waterfall: a ragged mouth in the north wall, a sill the
// water falls from, and rust-coloured roots in the channel.
function openFall({ shapes, random }) {
  const { x, z, half, top } = FALL;
  const rock = { kind: 0, tint: [0.36, 0.44, 0.38], grime: 0.8, metres: 3 };
  for (const side of [-1, 1]) {
    shapes.block([x + side * 2.55, BED, GROVE.from + 0.35], [1.5, 6.4, 1.5], dimmed(FRONT, 0.9), { cut: 0.12, lean: [side * -0.12, 0] });
    for (let rise = 0.4; rise < 3.4; rise += 0.62) {
      layBoulder(shapes, random, [x + side * (1.86 + random() * 0.2), rise, GROVE.from + 0.5], [0.95, 0.5, 1.2], dimmed(rock, 0.6 + random() * 0.5), 6);
    }
  }
  shapes.block([x, 3.35, GROVE.from + 0.3], [4.6, 1.5, 1.2], dimmed(FRONT, 0.8), { cut: 0.14 });
  shapes.block([x, top - 0.3, z - 0.55], [half * 2 + 0.8, 0.34, 1.6], dimmed(FRONT, 1.5), { cut: 0.08 });
  for (const side of [-1, 1]) {
    shapes.block([x + side * (half + 0.55), top - 0.3, z - 0.7], [0.5, 1.7, 1.7], dimmed(FRONT, 1.1), { cut: 0.07 });
  }
  shapes.quad([[x - half - 0.4, top, GROVE.from + 0.2], [x + half + 0.4, top, GROVE.from + 0.2], [x + half + 0.4, top + 2, GROVE.from + 0.2], [x - half - 0.4, top + 2, GROVE.from + 0.2]], dimmed(BLACK, 0.3));
  shapes.box([x, top + 1.4, GROVE.from + 0.4], [4.6, 13, 1.1], dimmed(FRONT, 0.7));
  const root = { kind: 2, tint: [1.5, 0.62, 0.2], grime: 0.3, metres: 0.9 };
  for (let number = 0; number < 11; number += 1) {
    const startX = CHANNEL.left + 0.4 + random() * 3.2;
    const startZ = 48.8 + random() * 9;
    const turn = random() * Math.PI * 2;
    const line = [];
    for (let part = 0; part < 6; part += 1) {
      const bend = turn + Math.sin(part * 1.3 + number) * 0.7;
      const beforeX = startX + Math.cos(bend) * part * 0.42;
      line.push([Math.min(Math.max(beforeX, CHANNEL.left + 0.2), CHANNEL.right - 0.2), HIGH_WATER + 0.02 + Math.sin(part * 1.9 + number) * 0.05, startZ + Math.sin(bend) * part * 0.42, 0.06 - part * 0.008]);
    }
    shapes.limb(line, 5, root);
  }
}

// The whole grove: moss, blocks, tree, pillars, terraces, gates and channel.
export function buildGrove(room) {
  const { shapes, cards, lights, random, detail } = room;
  const long = GROVE.to - GROVE.from;
  const columns = Math.round(92 * detail.land);
  const rows = Math.round(88 * detail.land);
  shapes.sheet(columns, rows, (u, v) => {
    const x = (u - 0.5) * SIDE * 2;
    const z = GROVE.to + 0.4 - v * (long + 0.8);
    return [x, mossAt(x, z), z];
  }, MOSS, (u, v, place) => { return 0.45 + 0.65 * Math.min(1, Math.max(0, (place[1] - HIGH_WATER) * 2.2 + 0.2)); });
  // A sill towards the hall, and the stone landing on the right.
  layKerb(room, [-SIDE, GROVE.to + 1], [SIDE, GROVE.to + 1], { y: BED, high: GROVE_FLOOR - BED, deep: 1.6, look: { ...PALE, tint: [0.5, 0.54, 0.5] } });
  layLanding(room);
  hangMass(room);
  // Pillars that carry it, and the beams between them.
  const heights = { foot: BED, shaft: 1.9, neck: 5.2, head: 6.7, top: 7 };
  for (const [x, at, half] of [[10.7, 66.3, 1.25], [-10.4, 60.2, 1.15], [-3.7, 58.9, 1.15], [2.9, 58.9, 1.15], [10.1, 59.2, 1.2]]) {
    raisePillar(room, x, at, heights, half, { archHigh: 0.85, dirt: 0.6 });
    shapes.block([x, 7, at], [half * 2 + 0.5, 0.9, half * 2 + 0.5], dimmed(DARK, 0.8));
  }
  for (const [x, at, wide, deep, turn] of [[2.6, 66, 16.4, 1.8, 0], [-7.4, 62.6, 7, 1.7, 0.785], [13, 63.4, 8, 1.7, -0.785], [-11.6, 58.9, 15, 1.7, 0], [10.8, 59, 16, 1.7, 0]]) {
    shapes.block([x, 7.75 + random() * 0.15, at], [wide, 1.15, deep], dimmed(RUSTY, 0.4), { turn });
  }
  layTerraces(room);
  openFall(room);
  // Two mossy blocks: one alone on the left, one behind the tree on the right.
  raiseMossyBlock(room, { x: -5, z: 72.5, wide: 3.2, deep: 2.6, top: 3.6, slab: [4.1, 3.5] });
  raiseMossyBlock(room, { x: 5.5, z: 65.7, wide: 3.5, deep: 2.6, top: 5.3, slab: [4.7, 3.7] });
  // A pillar on the landing, turned the way its edge goes, and more of them.
  const tall = { foot: BED, shaft: 1.22, neck: 8, head: 9.8, top: 10.3 };
  for (const [x, at, turn] of [[9, 76.6, 0.785], [16.4, 66.6, 0], [-14.6, 76.6, 0.785]]) {
    shapes.standAt(x, at, turn);
    raisePillar(room, 0, 0, tall, 1.4, { dirt: 0 });
    shapes.block([0, 10.3, 0], [3.9, GROVE.ceiling - 10.3, 3.9], dimmed(DARK, 0.8));
    shapes.standFree();
  }
  // Walls, with gates that let in purple light.
  raiseWall(room, [-SIDE, GROVE.to + 0.9], [-SIDE, GROVE.from], { top: GROVE.ceiling, lean: 2.4, look: dimmed(DARK, 1.2), slabs: 7, studs: 110 });
  raiseWall(room, [SIDE, GROVE.from], [SIDE, GROVE.to + 0.9], { top: GROVE.ceiling, lean: 2.4, look: dimmed(DARK, 1.1), slabs: 7, studs: 110 });
  raiseWall(room, [-SIDE, GROVE.from], [FALL.x - 2.2, GROVE.from], { top: GROVE.ceiling, lean: 0.6, look: DARK, slabs: 4, studs: 60 });
  raiseWall(room, [FALL.x + 2.2, GROVE.from], [SIDE, GROVE.from], { top: GROVE.ceiling, lean: 0.6, look: DARK, slabs: 4, studs: 60 });
  // Over the hall's lower roof the wall goes on up to the roof of the grove.
  for (const [start, end] of [[SIDE, 2.4], [-2.4, -SIDE]]) {
    raiseWall(room, [start, GROVE.to + 0.9], [end, GROVE.to + 0.9], { foot: 9.4, top: GROVE.ceiling + 0.3, lean: 0.3, look: dimmed(DARK, 1.1), slabs: 4, studs: 40 });
  }
  // Below it, on both sides of the steps: the hall is narrower than the grove.
  for (const [start, end] of [[SIDE, SOUTH_MOUTH], [-SOUTH_MOUTH, -SIDE]]) {
    raiseWall(room, [start, GROVE.to + 0.9], [end, GROVE.to + 0.9], { foot: BED, top: 9.5, lean: 0, look: dimmed(DARK, 1.15), slabs: 4, studs: 36 });
    layKerb(room, [start, GROVE.to + 0.5], [end, GROVE.to + 0.5], { y: BED, high: 2.75, deep: 0.8, look: dimmed(DARK, 1.4) });
  }
  for (const side of [-1, 1]) {
    shapes.block([side * (SOUTH_MOUTH + 0.2), BED, GROVE.to + 0.95], [0.9, 10.7, 1.5], dimmed(DARK, 1.5), { cut: 0.1 });
    shapes.block([side * 13.4, BED, GROVE.to + 0.7], [1.3, 10.6, 1.2], dimmed(DARK, 1.35), { cut: 0.1 });
  }
  hangBlades(room);
  for (const x of GATES) {
    raiseGate(room, { x, z: 47.6, foot: TERRACE.top, high: 7.4, gap: 0.75, wide: 1.95, lean: 0.75, isLit: true });
    // Nobody ever goes through one: only mist stands behind it.
    lights.add([[x - 0.75, TERRACE.top, 47], [x + 0.75, TERRACE.top, 47], [x + 0.75, 9, 47], [x - 0.75, 9, 47]], WHOLE, [0.2, 0.2, 0.33, 0.6]);
  }
  // A lit recess beside the right pair, with two small lamps in it.
  shapes.box([17.5, TERRACE.top, 47.2], [0.5, 6, 1.6], dimmed(DARK, 1.2));
  lights.add([[17.75, TERRACE.top, 46.9], [18.9, TERRACE.top, 46.9], [18.9, 9, 46.9], [17.75, 9, 46.9]], WHOLE, [0.5, 0.5, 0.78, 0.7]);
  for (const y of [5.3, 6.5]) {
    shapes.box([18.3, y, 47], [0.16, 0.34, 0.1], { ...LAMP_WHITE, glow: 7 });
  }
  // On the left wall a pair of studded slabs glows from behind the pillars.
  shapes.standAt(-17.4, 61.6, Math.PI / 2);
  lights.standAt(-17.4, 61.6, Math.PI / 2);
  raiseGate(room, { x: 0, z: 0, foot: HIGH_WATER, high: 7.8, gap: 0.8, wide: 2.5, lean: 0.9, isLit: true });
  shapes.standFree();
  lights.standFree();
  // The roof, open over the steps and high on the left, where the light is from.
  for (const [left, right, near, end] of [[-10.4, SIDE, 46, 74], [-SIDE, -10.4, 46, 60], [-SIDE, -10.4, 72, 83], [7.6, SIDE, 74, 83], [-10.4, -7.6, 74, 83]]) {
    shapes.block([(left + right) / 2, GROVE.ceiling, (near + end) / 2], [right - left, 1.4, end - near], dimmed(DARK, 0.5));
  }
  lights.add([[-SIDE, 20.4, 72], [-10.4, 20.4, 72], [-10.4, 20.4, 60], [-SIDE, 20.4, 60]], WHOLE, [0.62, 0.72, 0.55, 0.02]);
  lights.add([[-7.6, 23.9, 83.4], [7.6, 23.9, 83.4], [7.6, 20.4, 74], [-7.6, 20.4, 74]], WHOLE, [1.35, 1.46, 1.25, 0.02]);
  lights.add([[LIGHT_HOLE.left, 18.2, LIGHT_HOLE.to], [LIGHT_HOLE.right, 18.2, LIGHT_HOLE.to], [LIGHT_HOLE.right, 18.2, LIGHT_HOLE.from], [LIGHT_HOLE.left, 18.2, LIGHT_HOLE.from]], WHOLE, [1.1, 1.2, 1.15, 0.02]);
  // Small lights, red under the mass and white by the pillars.
  for (const [x, y, at] of [[-1.6, 8.8, 68.3], [-0.7, 8.8, 68.3], [9.7, 11.9, 68.6]]) {
    shapes.block([x, y, at], [0.07, 0.07, 0.07], { kind: 4, tint: [1, 0.16, 0.06], glow: 9, grime: 0 });
  }
  for (const [x, y, at] of [[-6.6, 7.6, 66.2], [12.8, 7, 64.4], [14.6, 5.2, 57.4]]) {
    shapes.block([x, y, at], [0.05, 0.24, 0.05], LAMP_WHITE);
  }

  // The tree on its mound.
  growTree(room.plants, random, {
    trunk: [[3.9, 1.8, 69.3, 0.4], [3.92, 2.3, 69.35, 0.31], [3.45, 2.7, 69.5, 0.27], [2.8, 2.95, 69.6, 0.24], [2.55, 3.4, 69.6, 0.2], [2.72, 3.95, 69.5, 0.16]],
    crowns: [
      { from: 5, way: [-0.8, 0.85, 0.15], long: 1.04, thick: 0.1 }, { from: 5, way: [0.1, 1, -0.3], long: 0.81, thick: 0.085 }, { from: 4, way: [1, 0.6, 0.1], long: 1.22, thick: 0.095 },
      { from: 4, way: [0.6, 0.6, 0.6], long: 0.89, thick: 0.075 }, { from: 3, way: [-0.9, 0.45, -0.2], long: 0.85, thick: 0.06 }, { from: 2, way: [-0.7, 0.45, 0.4], long: 0.52, thick: 0.05 },
    ],
    depth: detail.depth, bunch: detail.bunch, leafLong: 0.29, tint: [0.2, 0.235, 0.085],
  });
  // Thin young trees where the light falls, high on the sill and in the corner.
  growTree(room.plants, random, { trunk: [[-14.6, 1.4, 78, 0.12], [-14.4, 2.3, 77.9, 0.09], [-14.7, 3.2, 77.7, 0.07]], crowns: [{ from: 2, way: [0.4, 1, 0.1], long: 0.9, thick: 0.05 }, { from: 1, way: [-0.7, 0.7, 0.3], long: 0.8, thick: 0.04 }], depth: 3, bunch: detail.bunch, leafLong: 0.26, tint: [0.13, 0.17, 0.05] });

  const tufts = [
    { at: [9.3, 1, 73.4], reach: 0.95, count: 230, high: 2.1, wide: 0.06, tint: GREEN_REED }, { at: [7.4, 1, 74.8], reach: 0.75, count: 120, high: 1.7, wide: 0.055, tint: GREEN_REED }, { at: [11.2, 1, 71], reach: 0.9, count: 130, high: 1.9, wide: 0.055, tint: GREEN_REED },
    { at: [3.4, 0.8, 77.6], reach: 0.8, count: 34, high: 1.35, wide: 0.075, tint: GREEN_REED }, { at: [5.2, 0.8, 76.4], reach: 0.8, count: 34, high: 1.1, wide: 0.06, tint: GREEN_REED },
    { at: [4.6, 1.4, 70.4], reach: 1.3, count: 100, high: 0.8, tint: YELLOW_REED }, { at: [5.4, 1, 71.4], reach: 1.2, count: 70, high: 0.6, tint: GREEN_REED },
    { at: [-3.2, 0.9, 75.2], reach: 1.4, count: 100, high: 0.9, tint: YELLOW_REED }, { at: [-6.6, 0.9, 76.6], reach: 1.6, count: 120, high: 1, tint: YELLOW_REED },
    { at: [13.2, 0.9, 65.6], reach: 1.6, count: 120, high: 1.4, tint: GREEN_REED }, { at: [12.4, 0.9, 58.4], reach: 1.3, count: 130, high: 1.5, tint: GREEN_REED },
    { at: [-14.6, 0.9, 65.4], reach: 1.8, count: 150, high: 1.5, tint: YELLOW_REED }, { at: [-10, 0.9, 67.4], reach: 1.8, count: 130, high: 1.2, tint: YELLOW_REED },
    { at: [-7, 0.9, 58.2], reach: 1.3, count: 130, high: 1.3, tint: GREEN_REED }, { at: [-0.6, 0.9, 58.2], reach: 1.4, count: 110, high: 1.2, tint: GREEN_REED },
    { at: [-13.4, 0.9, 79.4], reach: 2, count: 150, high: 1.2, tint: YELLOW_REED }, { at: [-5.8, 1.2, 82], reach: 1.2, count: 90, high: 1, tint: YELLOW_REED }, { at: [2.2, 1, 80.8], reach: 0.5, count: 26, high: 1, tint: YELLOW_REED },
    { at: [4.4, 1.1, 81.6], reach: 0.6, count: 90, high: 1.2, wide: 0.035, tint: YELLOW_REED }, { at: [8.2, 0.9, 57.6], reach: 0.6, count: 60, high: 1.3, tint: GREEN_REED },
  ];
  growReeds(room.plants, random, tufts, { share: detail.reeds, parts: detail.blades });
  raiseStumps(shapes, random, [[-1.4, 1, 72.8, 0.72], [-0.9, 1, 72.4, 0.45], [0.6, 1.1, 71.9, 0.6], [1.3, 1.1, 71.4, 0.72], [-7.4, 1, 72.4, 0.4], [-7.4, 1, 74.2, 0.6], [-6.8, 1, 74.9, 0.4], [-10.6, 1.2, 65.4, 0.7], [9, 1, 60.6, 0.6]]);
  layDeadwood(shapes, random, [[1.4, 1.3, 72, -0.12, 4.4], [2.5, 1.2, 72.3, 0.2, 2.2], [5.3, 1.6, 68.4, -0.4, 2], [-12, 1.2, 68.6, 0.2, 2.6], [8.6, 1, 63, 1.4, 2.2]]);
  for (const [from, to, length, share] of [
    [[-3.4, 14.4, 68.45], [1.2, 14.4, 68.45], 3.4, 0.6], [[-5, 8.95, 68.4], [0.6, 8.95, 68.4], 2.3, 0.6], [[7, 8.95, 68.4], [10, 8.95, 68.4], 2, 0.7], [[-12, 14, 62.4], [-6.4, 14, 67.6], 2.6, 0.5], [[11, 9, 67.6], [16.6, 9, 62.2], 2, 0.55],
    [[9.2, 6.95, 67.8], [12.2, 6.95, 67.8], 1.9, 0.8], [[-5, 6.95, 60.3], [-2.4, 6.95, 60.3], 1.2, 0.5], [[8.7, 6.95, 60.7], [11.5, 6.95, 60.7], 1.6, 0.7], [[-11.8, 6.95, 61.7], [-9, 6.95, 61.7], 1.5, 0.6],
    [[6.8, 9.9, 76.6], [9, 9.9, 78.9], 2.4, 0.5], [[6.8, 9.9, 76.6], [9, 9.9, 74.4], 2.8, 0.9], [[14.8, 9.9, 68.4], [14.8, 9.9, 65], 2.6, 0.7], [[-14.6, 9.9, 79], [-12.4, 9.9, 76.6], 2.6, 0.7],
    [[-10.4, 18.9, 60], [-10.4, 18.9, 74], 2.4, 0.6], [[-7.6, 18.9, 74], [7.6, 18.9, 74], 2.6, 0.6], [[-17, 15, 63], [-17, 15, 72], 3, 0.6],
  ]) {
    hangMoss(cards, random, { from, to, long: length, share, layers: detail.moss, tint: [0.62, 0.7, 0.47] });
  }
  shapes.block([0, -3, (GROVE.from + GROVE.to) / 2], [SIDE * 2 + 3, 1.6, long + 2], dimmed(DARK, 0.5));
}
