// Explore: what people once built along the Forgotten Shore (see
// forgotten-shore-around.js): the wall of leaning concrete slabs, the road over
// it with its rail, lamps and hut, the eight-sided posts in the creek and in the
// sea, the broken pier, and the house on pillars over the cave.

import { KIND, PAINT } from "./forgotten-shore-around-look.js";
import { ROAD } from "./forgotten-shore-around-plan.js";
import { addCable, addCabin } from "./forgotten-shore-around-hull.js";

const SLAB = { kind: KIND.concrete, a: 0.3, b: 0.5, tint: [1.5, 1.4, 1.3] };
const POST = { kind: KIND.concrete, a: 0.7, tint: [0.27, 0.24, 0.23] };
const RODS = { kind: KIND.concrete, a: 0.8, tint: [0.3, 0.24, 0.21] };
const DARK = { kind: KIND.metal, a: 0.8, c: PAINT.brown, tint: [0.42, 0.38, 0.38] };
const RUST = { kind: KIND.metal, a: 0.95, c: PAINT.none, tint: [1.1, 0.95, 0.86] };
const RUBBLE = { kind: KIND.concrete, a: 0.9, b: 0.2, tint: [1.4, 1.2, 1.05] };

// The foot of the slab wall, from the hut round the corner and along the road by
// the sea: [x, z, height of the slabs, how many metres of rock lie under them].
const SLAB_LINE = [[-18.6, 8, 4.4, 4.2], [-19, -3.4, 6.4, 2.4], [-19.2, -11.6, 7.8, 0.8], [-19.8, -19, 8, 0.5], [-21.4, -27.4, 7.4, 0.4], [-26, -32, 5, 1.6]];
const ROAD_LINE = [[-55, -21.4, 7.4, 1], [-66, -20.6, 9.4, 0.4], [-92, -18.6, 11, 0], [-126, -12.6, 11, 0], [-158, -2.6, 10, 0], [-192, 11, 9, 0]];

// The posts: [x, z, height above the foot, lean]. Three on the bank of the creek,
// the others out in the sea (ref 01, 07 and 08, new 03).
const POSTS = [
  [-10.4, -12.2, 6.6, 0.02], [-12.2, -20, 6.4, -0.015], [-15.4, -29.6, 6.2, 0.01], [-66, -60, 8, 0.03], [-78, -144, 9.4, 0.02], [-83, -161, 9, -0.03],
  [-128, -72, 8, 0.05], [-118, -84, 8.4, -0.04], [-104, -112, 8.6, 0.02], [-46, -132, 8.2, -0.03], [-142, -100, 8, 0.04], [30, -236, 9, 0.05],
];
export const PIER = [-88, -76];
// The house on pillars with the cave under it, against the right-hand cliffs.
export const CAVE = [104.5, -45];
export const HUT = [-27, -27.4];

// Whether a place is on one of these things, or within `room` metres of it.
export function isOnWorks(pointX, pointZ, room) {
  const isOnPost = POSTS.some(function covers(post) {
    return Math.hypot(pointX - post[0], pointZ - post[1]) < 1.2 + room;
  });
  return isOnPost || Math.hypot(pointX - HUT[0], pointZ - HUT[1]) < 4.5 + room || Math.hypot(pointX - CAVE[0], pointZ - CAVE[1]) < 9 + room;
}

// A row of tall, separate slabs, each leaning its own way; some have slid down or
// broken off (ref 01, 13, 17). `tone` is how light they are: dark by the creek.
function addSlabs(yard, random, ground, line, wide, tone) {
  for (let index = 0; index < line.length - 1; index += 1) {
    const from = line[index];
    const to = line[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / wide));
    const turn = -Math.atan2(to[1] - from[1], to[0] - from[0]);
    for (let slab = 0; slab < count; slab += 1) {
      const share = (slab + 0.5) / count;
      const pointX = from[0] + (to[0] - from[0]) * share;
      const pointZ = from[1] + (to[1] - from[1]) * share;
      let tall = (from[2] + (to[2] - from[2]) * share) * (0.95 + random() * 0.09);
      const under = from[3] + (to[3] - from[3]) * share;
      let drop = 0;
      const luck = random();
      if (luck < 0.05) {
        drop = 0.8 + random() * 0.8;
      } else if (luck < 0.08) {
        tall *= 0.7;
      }
      // They stand a little before the cliff's foot and lean back against it.
      const footX = pointX + Math.sin(turn) * 2.6;
      const footZ = pointZ + Math.cos(turn) * 2.6;
      const height = ground.heightAt(footX + Math.sin(turn), footZ + Math.cos(turn));
      const light = tone * (0.88 + random() * 0.2);
      const look = Object.assign({}, SLAB, { tint: [2.5 * light, 2.34 * light, 2.16 * light] });
      // Every slab stands a little before or behind its neighbour.
      const step = 0.55 * random();
      yard.within([footX + Math.sin(turn) * step, height + under - drop - 1, footZ + Math.cos(turn) * step], [turn + (random() - 0.5) * 0.1, -0.15 + (random() - 0.5) * 0.07, (random() - 0.5) * 0.024], function one() {
        const half = long / count / 2 - 0.09;
        const thick = 0.24 + random() * 0.1;
        const shift = random() * 9;
        // Straight on top, with a little worn off one corner.
        const top = [tall + 1 - random() * random() * 0.24, tall + 1, tall + 1, tall + 1 - random() * random() * 0.24];
        const columns = [-half, -half * 0.4, half * 0.35, half];
        for (const side of [-1, 1]) {
          for (let part = 0; part < 3; part += 1) {
            yard.face([[columns[part], 0, side * thick], [columns[part + 1], 0, side * thick], [columns[part + 1], top[part + 1], side * thick], [columns[part], top[part], side * thick]], look, [[columns[part] + shift, 0], [columns[part + 1] + shift, 0], [columns[part + 1] + shift, top[part + 1]], [columns[part] + shift, top[part]]]);
          }
          const end = 1.5 * side + 1.5;
          yard.face([[side * half, 0, -thick], [side * half, 0, thick], [side * half, top[end], thick], [side * half, top[end], -thick]], look);
        }
        for (let part = 0; part < 3; part += 1) {
          yard.face([[columns[part], top[part], thick], [columns[part + 1], top[part + 1], thick], [columns[part + 1], top[part + 1], -thick], [columns[part], top[part], -thick]], look);
        }
        // A pilaster on every third.
        if (slab % 3 === 1) {
          yard.box([0.42, tall * 0.94, 0.4], [half - 0.1, 0, thick + 0.16], look);
        }
      });
    }
  }
}

// One post: an eight-sided sleeve with a bundle of round rods standing out of
// its top, and short stakes round its foot (ref 01, new 07).
function addPost(yard, random, quality, ground, post) {
  const [pointX, pointZ, tall, lean] = post;
  const base = ground.heightAt(pointX, pointZ);
  let rods = 7;
  let sides = 8;
  if (quality === "low") {
    rods = 4;
    sides = 6;
  }
  let foot = base;
  if (base < -1.2) {
    foot = -1.2;
  }
  yard.within([pointX, foot, pointZ], [random() * 0.7, lean, lean * 0.6], function draw() {
    const sleeve = tall * 0.6;
    yard.pipe([0, -5, 0], [0, sleeve, 0], 0.66, 0.62, sides, POST, { endCap: true });
    yard.pipe([0, sleeve * 0.94, 0], [0, sleeve + 0.12, 0], 0.7, 0.68, sides, POST, { endCap: true });
    for (let rod = 0; rod < rods; rod += 1) {
      const angle = rod / rods * Math.PI * 2;
      const out = 0.38;
      yard.pipe([Math.cos(angle) * out, sleeve - 0.2, Math.sin(angle) * out], [Math.cos(angle) * out * 0.72, tall - random() * 0.7, Math.sin(angle) * out * 0.72], 0.19, 0.15, 6, RODS, { endCap: true });
    }
    yard.pipe([0, sleeve, 0], [0.04, tall + 0.35, 0], 0.17, 0.11, 6, RODS, { endCap: true });
    yard.pipe([0, tall * 0.84, 0], [0, tall * 0.84 + 0.16, 0], 0.5, 0.48, 8, DARK);
    for (let stake = 0; stake < 5; stake += 1) {
      const angle = 0.6 + stake * 1.3;
      const high = 0.8 + random() * 1.1;
      yard.pipe([Math.cos(angle) * 0.92, -3, Math.sin(angle) * 0.92], [Math.cos(angle) * 0.86, high, Math.sin(angle) * 0.86], 0.24, 0.21, 6, POST, { endCap: true });
    }
  });
}

// The broken pier: a tilted slab of raw concrete with bent steel out of its ends,
// on two square columns that stand on thick round piles (ref 07 to 09).
function addPier(yard, random, quality) {
  let sides = 16;
  if (quality === "low") {
    sides = 8;
  }
  yard.within([PIER[0], -0.2, PIER[1]], [0.5, 0, 0], function pier() {
    for (const [across, high] of [[-4.4, 7.4], [4.4, 6.2]]) {
      yard.pipe([across, -7, 0], [across, 2.8, 0], 1.5, 1.42, sides, SLAB, { endCap: true });
      yard.box([1.5, high - 2.8, 1.3], [across, 2.8, 0], SLAB);
      for (let step = 0; step < 12; step += 1) {
        const angle = step / 12 * Math.PI * 2;
        yard.beam([across + Math.cos(angle) * 1.24, 2.8, Math.sin(angle) * 1.24], [across + Math.cos(angle) * 0.7, 3.7, Math.sin(angle) * 0.62], 0.1, RODS);
      }
    }
    // The slab, broken in three lumps with ragged undersides.
    const rings = [];
    for (let ring = 0; ring <= 12; ring += 1) {
      const along = -7.4 + ring * 1.2;
      const lift = 7.7 - (along + 7) * 0.13 + 0.12 * Math.sin(ring * 1.9);
      const deep = 1 + 0.45 * random();
      const row = [];
      for (const [across, high] of [[-2.2, 0.66], [0, 0.7], [2.2, 0.66], [2.3, 0.1], [1.7, -0.7], [0, -0.95], [-1.7, -0.7], [-2.3, 0.1]]) {
        row.push([along + (random() - 0.5) * 0.5, lift + high * deep * 0.8 + (random() - 0.5) * (0.16 + 0.4 * Math.max(0, -high)), across + (random() - 0.5) * 0.4]);
      }
      rings.push(row);
    }
    yard.loft(rings, RUBBLE, { startCap: true, endCap: true });
    let bars = 20;
    if (quality === "low") {
      bars = 7;
    }
    for (let bar = 0; bar < bars; bar += 1) {
      const end = Math.sign(bar % 2 - 0.5);
      const from = [end * 6.8, 7 - end * 0.8 + (random() - 0.5) * 0.8, (random() - 0.5) * 3.4];
      const middle = [from[0] + end * (1 + random()), from[1] + (random() - 0.3) * 0.9, from[2] + (random() - 0.5) * 0.7];
      yard.pipe(from, middle, 0.045, 0.045, 4, RODS);
      yard.pipe(middle, [middle[0] + end * (0.5 + random()), middle[1] + (random() - 0.4) * 1.1, middle[2] + (random() - 0.5) * 0.9], 0.045, 0.04, 4, RODS);
    }
    for (let bar = 0; bar < 5; bar += 1) {
      yard.pipe([-2.4 + bar, 7.4, 0.2], [-2.4 + bar + (random() - 0.5) * 0.4, 9.2 + random(), 0.2], 0.05, 0.045, 4, RODS);
    }
    yard.pipe([-2.8, 8.9, 0.2], [2.2, 9.1, 0.2], 0.05, 0.05, 4, RODS);
    // A pile whose column has gone.
    yard.pipe([-11.4, -7, 1.6], [-11.4, 2.6, 1.6], 1.5, 1.4, sides, SLAB, { endCap: true });
    yard.box([1.2, 1, 1.1], [-11.4, 2.6, 1.6], RUBBLE);
  });
}

// A tall lamp with a short arm to one side.
function addLamp(yard, pointX, height, pointZ, turn, tall, lean) {
  yard.within([pointX, height - 0.4, pointZ], [turn, lean, lean * 0.7], function lamp() {
    yard.pipe([0, 0, 0], [0, tall, 0], 0.085, 0.055, 6, DARK);
    yard.beam([0, tall, 0], [1.3, tall + 0.16, 0], 0.08, DARK);
    yard.box([0.7, 0.12, 0.26], [1.4, tall + 0.08, 0], DARK);
    yard.box([0.3, 0.7, 0.3], [0, 0.3, 0], DARK);
  });
}

// The road as a strip of cracked plates that follows the land, with a rail on
// the side of the sea and lamps.
function addRoad(yard, random, ground) {
  const middles = [];
  for (let index = 0; index < ROAD.length - 1; index += 1) {
    const from = ROAD[index];
    const to = ROAD[index + 1];
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 2.4));
    for (let step = 0; step < count; step += 1) {
      middles.push([from[0] + (to[0] - from[0]) * step / count, from[1] + (to[1] - from[1]) * step / count]);
    }
  }
  const rings = middles.map(function across(middle, index) {
    const next = middles[Math.min(middles.length - 1, index + 1)];
    const last = middles[Math.max(0, index - 1)];
    const long = Math.hypot(next[0] - last[0], next[1] - last[1]);
    const sideX = -(next[1] - last[1]) / long;
    const sideZ = (next[0] - last[0]) / long;
    return [-2.9, -1.4, 0, 1.4, 2.9].map(function put(off) {
      const pointX = middle[0] + sideX * off;
      const pointZ = middle[1] + sideZ * off;
      return [pointX, ground.heightAt(pointX, pointZ) + 0.1 - 0.02 * Math.abs(off), pointZ];
    });
  });
  yard.loft(rings, { kind: KIND.road, a: 0.5 }, { isOpen: true });
  // The rail: a wide band of steel on short posts, bent and with gaps.
  let last = null;
  middles.forEach(function rail(middle, index) {
    const side = rings[index][4];
    let edge = side;
    if (index > 0) {
      edge = [side[0] * 1.12 - middle[0] * 0.12, side[1], side[2] * 1.12 - middle[1] * 0.12];
    }
    const top = [edge[0], ground.heightAt(edge[0], edge[2]) + 0.85 + (random() - 0.5) * 0.12, edge[2]];
    if (index % 9 === 7) {
      last = null;
      return;
    }
    yard.beam([edge[0], top[1] - 1.3, edge[2]], top, 0.13, DARK);
    if (last !== null) {
      yard.beam(last, top, 0.08, RUST, 0.34);
    }
    last = top;
  });
  for (const lamp of [[-22.4, -11, 2.8, 6.4, 0.02], [-22.8, -23.4, 2.9, 6.6, 0.015], [-29.6, -35.4, 0.2, 9, -0.02], [-45, -37, 1.2, 6.2, 0.04], [-72, -37.6, 1.5, 6.6, -0.03], [-112, -32, 1.4, 6.4, 0.05], [-168, -15.4, 1.2, 6.4, -0.02], [-22.4, 14, 0, 6.4, 0.03]]) {
    addLamp(yard, lamp[0], ground.heightAt(lamp[0], lamp[1]), lamp[1], lamp[2], lamp[3], lamp[4]);
  }
}

// The hut over the wall: a low flat-roofed house with a dark, open front, a rail
// and a stair (ref 01, at the left edge).
function addHut(yard, random, ground) {
  const height = ground.heightAt(HUT[0], HUT[1]);
  yard.within([HUT[0], height - 0.3, HUT[1]], [1.1, 0, 0], function hut() {
    addCabin(yard, [8, 3.4, 5], { kind: KIND.concrete, a: 0.85, b: 0.4, tint: [0.52, 0.46, 0.44] }, [4, 2]);
    yard.box([9.6, 0.35, 6.6], [0.2, 3.5, 0], { kind: KIND.concrete, a: 0.9, b: 0.6, tint: [0.5, 0.45, 0.42] });
    for (const place of [[4.6, 2.9], [0, 2.9], [-4.2, 2.9]]) {
      yard.beam([place[0], 0, place[1]], [place[0], 3.5, place[1]], 0.24, DARK);
    }
    yard.box([1.6, 1.2, 1.4], [-2, 3.85, 0], RUST, 0.2);
    yard.pipe([2.6, 3.8, 0.6], [2.7, 6.6, 0.6], 0.06, 0.04, 4, DARK);
  });
  for (let post = 0; post < 7; post += 1) {
    const pointZ = 11 - post * 1.9;
    const level = ground.heightAt(-20.2, pointZ);
    yard.beam([-20.4, level - 0.3, pointZ], [-20.4, level + 1.05, pointZ], 0.08, DARK);
    yard.beam([-20.4, level + 1, pointZ], [-20.4, level + 1 + (random() - 0.5) * 0.1, pointZ - 1.9], 0.07, DARK);
    yard.beam([-20.4, level + 0.55, pointZ], [-20.4, level + 0.55, pointZ - 1.9], 0.05, DARK);
  }
}

// The house on concrete pillars against the cliff, with pipes, a hanging chain
// and slanted beams, and the mouth of the cave under it (new 05).
function addCaveHouse(yard, random, quality, ground) {
  const height = ground.heightAt(CAVE[0] - 4, CAVE[1]);
  yard.within([CAVE[0], height, CAVE[1]], [-1.62, 0, 0], function house() {
    // x runs along the cliff, z out towards the beach.
    yard.box([17, 0.7, 9], [0, 8.4, -0.6], SLAB);
    yard.box([15.4, 3.6, 6.4], [0.4, 9.1, -1.4], { kind: KIND.metal, a: 0.7, c: PAINT.brown, tint: [0.8, 0.74, 0.74] });
    yard.box([16.4, 0.3, 7.6], [0.4, 12.7, -1.4], DARK);
    let sides = 10;
    if (quality === "low") {
      sides = 6;
    }
    for (const across of [-7.2, -2.6, 7.2]) {
      yard.pipe([across, -1.6, 2.6], [across, 1.3, 2.6], 1.15, 1.08, sides, SLAB, { endCap: true });
      yard.pipe([across, 1.2, 2.6], [across, 8.5, 2.6], 0.82, 0.8, sides, SLAB);
    }
    for (const level of [6.2, 7.2]) {
      yard.pipe([-9.6, level, 3.7], [2.4, level, 3.7], 0.34, 0.34, sides, DARK);
    }
    yard.pipe([2.4, 7.2, 3.7], [2.4, 9.6, 1.6], 0.34, 0.34, sides, DARK);
    // The slanted beams on the right.
    for (let beam = 0; beam < 9; beam += 1) {
      yard.beam([3.4 + beam * 0.62, 2.4 + (beam % 3) * 0.3, 1.9], [3.9 + beam * 0.62, 8.5, 0.6], 0.2, RUST, 0.32);
    }
    addCable(yard, [-5, 8.4, 2], [-5, 3.4, 2], 0, 8, 0.09, RUST);
    // The mouth: a dark hollow behind a ragged arch.
    const rings = [];
    for (const [deep, size] of [[1.6, 1], [0.4, 0.92], [-2.4, 0.7], [-5.5, 0.4]]) {
      const ring = [];
      for (let step = 0; step <= 10; step += 1) {
        const angle = Math.PI * step / 10;
        const rough = 0.86 + 0.28 * random();
        ring.push([0.4 + Math.cos(angle) * 2.5 * size * rough, -0.7 + Math.sin(angle) * 2.7 * size * rough, deep]);
      }
      rings.push(ring);
    }
    yard.setShade(0.5);
    yard.loft(rings, { kind: KIND.rock, a: 0, b: 1 }, { isOpen: true });
    yard.fan(rings[3], { kind: KIND.rock, a: 0, b: 1, tint: [0.2, 0.2, 0.2] });
    yard.setShade(1);
    for (let post = 0; post < 7; post += 1) {
      yard.beam([-8.2 + post * 2.6, 9.1, 3.7], [-8.2 + post * 2.6, 10.2, 3.7], 0.07, DARK);
    }
    yard.beam([-8.2, 10.2, 3.7], [7.4, 10.1, 3.7], 0.07, DARK);
    yard.beam([-8.2, 9.7, 3.7], [7.4, 9.6, 3.7], 0.05, DARK);
  });
}

// Puts all of it down.
export async function addWorks(yard, random, quality, ground, floors, breathe) {
  let wide = 1.5;
  let far = 2.2;
  if (quality === "low") {
    wide = 2.6;
    far = 5;
  }
  addSlabs(yard, random, ground, SLAB_LINE, wide, 0.42);
  addSlabs(yard, random, ground, ROAD_LINE, far, 1);
  await breathe();
  for (const post of POSTS) {
    addPost(yard, random, quality, ground, post);
    floors.push({ x: post[0], z: post[1], turn: 0, halfWide: 0.6, halfDeep: 0.6, top: Math.max(-1.2, ground.heightAt(post[0], post[1])) + post[2] });
  }
  addPier(yard, random, quality);
  floors.push({ x: PIER[0], z: PIER[1], turn: 0.5, halfWide: 7, halfDeep: 1.9, top: 8 });
  await breathe();
  addRoad(yard, random, ground);
  addHut(yard, random, ground);
  floors.push({ x: HUT[0], z: HUT[1], turn: 1.1, halfWide: 4.6, halfDeep: 3.2, top: ground.heightAt(HUT[0], HUT[1]) + 3.5 });
  addCaveHouse(yard, random, quality, ground);
  floors.push({ x: CAVE[0], z: CAVE[1], turn: -1.62, halfWide: 8, halfDeep: 3.8, top: ground.heightAt(CAVE[0] - 4, CAVE[1]) + 13 });
  await breathe();
  // The short white-grey plate that lies tilted by the ships (ref 13), and rubble.
  for (const place of [[56, -106, 0.4], [-10, -52, 1.2], [20, -72, 2.2], [66, -140, 0.2]]) {
    const height = ground.heightAt(place[0], place[1]);
    yard.box([3.4, 0.4, 2.2], [place[0], height - 0.5, place[1]], RUBBLE, place[2], 0.3, 0.42);
    yard.beam([place[0] + 1, height + 0.4, place[1]], [place[0] + 1.9, height + 1.5, place[1] + 0.3], 0.07, RODS);
  }
}
