// Explore: the old railway tank wagon in the wood of the Dark Forest (see
// dark-forest-around.js). It lies level, sunk into the ground to a third, with seams round
// it, rust that runs down from them, a square plate, and on top a steel frame with two
// grated walkways, rails and a hatch whose lid stands open. One can stand on it.
//
// It is built along its own axis: `along` from its near end, `up` over the axis, `side` to
// the side that looks at the marsh. The side away from the marsh is below 0.

import { TANK } from "./dark-forest-around-plan.js";
import { addSkin } from "./dark-forest-around-stone.js";
import { addBar } from "./dark-forest-around-things.js";

const IRON = 3;
const PAINTED = 8;
const GRATED = 9;
const SHEET = [0.235, 0.265, 0.205];
const BELLY = [0.085, 0.052, 0.044];
const STEEL = [0.11, 0.135, 0.13];
const RUSTY = [0.15, 0.072, 0.036];

const LONG = Math.hypot(TANK.to[0] - TANK.from[0], TANK.to[1] - TANK.from[1]);
const WAY = [(TANK.to[0] - TANK.from[0]) / LONG, (TANK.to[1] - TANK.from[1]) / LONG];
// Its axis lies so low that a third of it is in the ground.
const AXIS = TANK.ground + 0.52;
// Where the frame on top begins and ends, half its width, and how high its floor lies.
const FRAME = { from: 4.5, to: 10.1, half: 1.1, floor: TANK.radius + 0.1 };

// A place of the wagon in the world.
function inWorld([along, up, side]) {
  return [TANK.from[0] + WAY[0] * along - WAY[1] * side, AXIS + up + along * 0.008, TANK.from[1] + WAY[1] * along + WAY[0] * side];
}

// The outline of its skin: how far along and how far out. Seams stand a little proud.
function outlineOf() {
  const seams = [0.4, 3.7, 7.0, 10.3, 13.6, LONG - 0.4];
  const rows = [[-0.34, 0.02], [-0.31, 0.5], [-0.24, 0.9], [-0.13, 1.24], [0.0, 1.46], [0.12, 1.55]];
  seams.forEach((seam, index) => {
    // The last two seams lie too close together for a ring between them.
    if (index > 0 && seam - seams[index - 1] > 2) {
      rows.push([seam - 1.6, TANK.radius]);
    }
    rows.push([seam - 0.07, TANK.radius], [seam - 0.05, TANK.radius + 0.022], [seam + 0.05, TANK.radius + 0.022], [seam + 0.07, TANK.radius]);
  });
  for (const [along, out] of rows.slice(0, 6).reverse()) {
    rows.push([LONG - along, out]);
  }
  return rows;
}

// Lays the round skin.
function addShell(basket, columns) {
  const rows = outlineOf();
  addSkin(basket, rows.length - 1, columns, (row, column) => {
    const angle = (column / columns) * Math.PI * 2;
    const [along, out] = rows[row];
    // A shallow dent on the side one comes from.
    const dent = 0.09 * Math.exp(-Math.pow((along - 2.1) / 0.9, 2) - Math.pow((angle - 1.88) / 0.5, 2));
    return inWorld([along, Math.cos(angle) * (out - dent), Math.sin(angle) * (out - dent)]);
  }, (row, column) => {
    const angle = (column / columns) * Math.PI * 2;
    const [along, out] = rows[row];
    let paint = SHEET;
    if (Math.cos(angle) < -0.24) {
      paint = BELLY;
    }
    if (out > TANK.radius) {
      paint = paint.map((part) => { return part * 0.42; });
    }
    // uv: metres round it from its underside, and along it.
    return { mark: [PAINTED, 60, 235, 0], paint, uv: [(angle - Math.PI) * TANK.radius, along] };
  });
}

// A flat slab between two corners given as [along, up, side].
function addSlab(basket, low, high, kind, paint) {
  // Round the four long edges, closed at both ends.
  const ring = [[low[1], low[2]], [high[1], low[2]], [high[1], high[2]], [low[1], high[2]], [low[1], low[2]]];
  for (let edge = 0; edge < 4; edge += 1) {
    const one = ring[edge];
    const two = ring[edge + 1];
    addSkin(basket, 1, 1, (row, column) => {
      const along = [low[0], high[0]][row];
      const corner = [one, two][column];
      return inWorld([along, corner[0], corner[1]]);
    }, (row, column) => { return { mark: [kind, 30, 235, 0], paint, uv: [column * Math.hypot(two[0] - one[0], two[1] - one[1]), [low[0], high[0]][row]] }; }, true);
  }
  for (const along of [low[0], high[0]]) {
    addSkin(basket, 1, 1, (row, column) => { return inWorld([along, [low[1], high[1]][row], [low[2], high[2]][column]]); }, (row, column) => { return { mark: [kind, 30, 235, 0], paint, uv: [column, row] }; }, along === high[0]);
  }
}

// A round drum or lid that stands on the wagon: its middle, radius, height, and how it tips.
function addDrum(basket, middle, radius, tall, tip, kind, paint, columns) {
  const profile = [[0, radius * 0.96], [0, radius], [tall * 0.82, radius], [tall * 0.84, radius * 1.07], [tall, radius * 1.07], [tall, radius * 0.9], [tall * 0.97, 0.01]];
  addSkin(basket, profile.length - 1, columns, (row, column) => {
    const angle = (column / columns) * Math.PI * 2;
    const [rise, out] = profile[row];
    const along = Math.cos(angle) * out;
    return inWorld([middle[0] + along * Math.cos(tip) - rise * Math.sin(tip), middle[1] + rise * Math.cos(tip) + along * Math.sin(tip), middle[2] + Math.sin(angle) * out]);
  }, (row, column) => { return { mark: [kind, 20, 235, 0], paint, uv: [3 + (column / columns), profile[row][0] + 1.6] }; }, true);
}

// Adds the frame with its walkways, rails, hatch and brackets.
function addFrame(basket, isFine) {
  const steel = { kind: IRON, moss: 0.05, paint: STEEL };
  const rusty = { kind: IRON, moss: 0.05, paint: RUSTY };
  const { from, to, half, floor } = FRAME;
  for (const side of [-1, 1]) {
    const outer = side * half;
    const inner = side * (half - 0.45);
    addSlab(basket, [from, floor, Math.min(outer, inner)], [to, floor + 0.035, Math.max(outer, inner)], GRATED, STEEL);
    // Angle iron along both edges of the walkway, eaten by rust.
    for (const edge of [outer, inner]) {
      addSlab(basket, [from - 0.03, floor - 0.05, edge - 0.028], [to + 0.03, floor + 0.062, edge + 0.028], IRON, RUSTY);
    }
    // Brackets hold it on the round of the side.
    for (const along of [from + 0.5, (from + to) / 2, to - 0.5]) {
      addBar(basket, inWorld, [along, floor - 0.03, outer - side * 0.06], [along, floor - 0.62, side * 1.33], 0.05, steel);
      addBar(basket, inWorld, [along - 0.11, floor - 0.66, side * 1.35], [along + 0.11, floor - 0.66, side * 1.35], 0.075, rusty);
    }
  }
  for (const along of [from, to]) {
    addSlab(basket, [along - 0.04, floor - 0.06, -half - 0.03], [along + 0.04, floor + 0.07, half + 0.03], IRON, RUSTY);
  }
  // The rails: posts, one pipe on top and one half way, round both sides and the ends.
  const posts = [];
  const steps = 4;
  for (let step = 0; step <= steps; step += 1) {
    for (const side of [-1, 1]) {
      posts.push([from + ((to - from) * step) / steps, side * half]);
    }
  }
  let sides = 4;
  if (isFine) {
    sides = 6;
  }
  for (const [along, side] of posts) {
    addBar(basket, inWorld, [along, floor, side], [along, floor + 1.02, side], 0.021, steel, sides);
  }
  for (const rise of [0.52, 1.02]) {
    for (const side of [-half, half]) {
      for (let step = 0; step < steps; step += 1) {
        const start = from + ((to - from) * step) / steps;
        const sag = 0.05 * Math.sin(step * 2.3 + side);
        addBar(basket, inWorld, [start, floor + rise, side], [start + (to - from) / steps, floor + rise, side], 0.02, { kind: IRON, moss: 0.05, paint: STEEL, steps: 3, bend: sag }, sides);
      }
    }
    addBar(basket, inWorld, [from, floor + rise, -half], [from, floor + rise, half], 0.02, steel, sides);
    addBar(basket, inWorld, [to, floor + rise, -half], [to, floor + rise, half], 0.02, steel, sides);
  }
  // The hatch: a drum with bolts round its collar, and its lid open.
  const middle = (from + to) / 2 + 0.4;
  let columns = 12;
  if (isFine) {
    columns = 22;
  }
  addDrum(basket, [middle, TANK.radius - 0.12, 0], 0.6, 0.62, 0, PAINTED, SHEET, columns);
  addDrum(basket, [middle + 0.86, TANK.radius + 0.62, 0], 0.62, 0.09, 1.02, IRON, RUSTY, columns);
  addBar(basket, inWorld, [middle + 0.55, TANK.radius + 0.5, -0.16], [middle + 0.72, TANK.radius + 0.56, -0.16], 0.045, rusty);
  addBar(basket, inWorld, [middle + 0.55, TANK.radius + 0.5, 0.16], [middle + 0.72, TANK.radius + 0.56, 0.16], 0.045, rusty);
  if (isFine) {
    for (let bolt = 0; bolt < 10; bolt += 1) {
      const angle = (bolt / 10) * Math.PI * 2 + 0.2;
      addBar(basket, inWorld, [middle + Math.cos(angle) * 0.6, TANK.radius + 0.49, Math.sin(angle) * 0.6], [middle + Math.cos(angle) * 0.6, TANK.radius + 0.56, Math.sin(angle) * 0.6], 0.028, rusty, 6);
    }
  }
}

// Adds the whole wagon. Returns solids: rows of [x, z, reach, top].
export function addTank(basket, heightAt, isFine) {
  let columns = 20;
  if (isFine) {
    columns = 40;
  }
  addShell(basket, columns);
  addFrame(basket, isFine);
  // The plate on the side away from the marsh: its upper half black, its lower half yellow.
  const plate = [0.72, 1.32];
  for (const [low, high, paint] of [[0.17, 0.46, [0.012, 0.014, 0.014]], [-0.13, 0.17, [0.36, 0.30, 0.035]]]) {
    addSkin(basket, 2, 1, (row, column) => {
      const up = low + ((high - low) * row) / 2;
      return inWorld([plate[column], up, -Math.sqrt(Math.max(0, TANK.radius * TANK.radius - up * up)) - 0.03]);
    }, (row, column) => { return { mark: [IRON, 0, 245, 0], paint, uv: [column * 0.6, row * 0.15] }; });
  }
  // A flat brown sheet lies on the ground under the near end.
  const sheet = inWorld([-1.0, 0, -0.7]);
  const ground = heightAt(sheet[0], sheet[2]) + 0.12 - AXIS;
  addSlab(basket, [-1.9, ground, -1.5], [-0.1, ground + 0.05, 0.1], IRON, [0.10, 0.062, 0.040]);
  // Places to stand on, close together all along it.
  const solids = [];
  for (let along = 0.8; along < LONG; along += 1.3) {
    const place = inWorld([along, 0, 0]);
    let top = TANK.radius + 0.12;
    if (along > FRAME.from && along < FRAME.to) {
      top = FRAME.floor + 0.2;
    }
    solids.push([place[0], place[2], 1.5, AXIS + top]);
  }
  return solids;
}
