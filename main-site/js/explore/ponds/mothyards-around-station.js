// Explore: the radar station of the Mothyards on its hill, the paved yard before
// it and the hut on stilts beside the road (see mothyards-around.js).
//
// The station's own frame (STATION in mothyards-around-plan.js): its front looks to
// -z, over the field. Seen from there +x lies on the LEFT: the great dish stands at
// that end, tipped far over, and the dome and the turrets to the right of it.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";
import { HILL_HUT, HILL_TOP, STATION, YARD } from "./mothyards-around-plan.js";
import { RUST_TINT, WHITE_SHEETS, addContainer, addCrate, addRubble, addTruck } from "./mothyards-around-props.js";
import { addBlock, addLampPost } from "./mothyards-around-road.js";

const CONCRETE = { kind: KIND.concrete, a: 0.7, b: 0.3, tint: [0.74, 0.74, 0.76] };
const PALE = { kind: KIND.concrete, a: 0.5, b: 0.2, tint: [1, 0.97, 0.94] };
const SHADED = { kind: KIND.concrete, a: 0.9, tint: [0.42, 0.42, 0.44] };
const BLUE = { kind: KIND.corrugated, a: 0.24, tint: [0.5, 0.66, 0.86] };
const OLD_BLUE = { kind: KIND.corrugated, a: 0.5, tint: [0.46, 0.56, 0.7] };
const RUST = { kind: KIND.metal, a: 0.8, tint: [0.7, 0.58, 0.54] };
const RED = { kind: KIND.corrugated, a: 0.95, tint: [1, 0.86, 0.84] };
const DARK = { kind: KIND.metal, a: 0.7, tint: [0.22, 0.22, 0.24] };
const HOLLOW = { kind: KIND.metal, a: 0.9, tint: [0.09, 0.09, 0.1] };
const STEEL = { kind: KIND.metal, a: 0.4, tint: [0.52, 0.54, 0.6] };
const PIPE = { kind: KIND.metal, a: 0.45, tint: [0.76, 0.72, 0.7] };
const PANES = { kind: KIND.glass, a: 0.25, b: 0.6 };
const LAMP = { kind: KIND.lamp, tint: [1.5, 1.05, 0.55] };
const SLABS = { kind: KIND.slabs, a: 0.5, tint: [1, 1, 1] };

// How fine it is, by quality.
function detailFor(quality) {
  if (quality === "low") {
    return { sides: 9, rows: 2, bay: 16, isPoor: true };
  }
  if (quality === "medium") {
    return { sides: 12, rows: 4, bay: 8, isPoor: false };
  }
  return { sides: 22, rows: 6, bay: 8, isPoor: false };
}

// A railing of posts and two bars between two places on a roof.
function addRailing(yard, from, to, detail) {
  if (detail.isPoor) {
    return;
  }
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.round(long / 2.6));
  for (const level of [0.55, 1.05]) {
    yard.beam([from[0], from[1] + level, from[2]], [to[0], to[1] + level, to[2]], 0.06, DARK);
  }
  for (let step = 0; step <= count; step += 1) {
    const share = step / count;
    const across = from[0] + (to[0] - from[0]) * share;
    const deep = from[2] + (to[2] - from[2]) * share;
    yard.beam([across, from[1], deep], [across, from[1] + 1.05, deep], 0.07, DARK);
  }
}

// A radar dish: a bowl of plates (some gone) on ribs, its feed on long struts. It
// opens along +y of its frame.
export function addDish(yard, detail, radius, holes) {
  const rings = [];
  const rows = Math.max(2, detail.rows);
  for (let row = 0; row <= rows; row += 1) {
    const share = 0.08 + 0.92 * row / rows;
    const ring = [];
    for (let side = 0; side < detail.sides; side += 1) {
      const angle = side / detail.sides * Math.PI * 2;
      ring.push([Math.cos(angle) * radius * share, radius * 0.34 * share * share, Math.sin(angle) * radius * share]);
    }
    rings.push(ring);
  }
  yard.loft(rings, { kind: KIND.metal, a: 0.5, b: holes, tint: [0.44, 0.46, 0.5] });
  const rim = rings[rows];
  for (let side = 0; side < detail.sides; side += 1) {
    yard.beam(rim[side], rim[(side + 1) % detail.sides], radius * 0.025, DARK);
  }
  let ribs = 12;
  if (detail.isPoor) {
    ribs = 5;
  }
  for (let rib = 0; rib < ribs; rib += 1) {
    const angle = rib / ribs * Math.PI * 2;
    const outX = Math.cos(angle);
    const outZ = Math.sin(angle);
    yard.beam([outX * radius * 0.16, -radius * 0.16, outZ * radius * 0.16], [outX * radius * 0.62, radius * 0.06, outZ * radius * 0.62], radius * 0.028, DARK);
    yard.beam([outX * radius * 0.62, radius * 0.06, outZ * radius * 0.62], [outX * radius * 0.98, radius * 0.31, outZ * radius * 0.98], radius * 0.022, DARK);
  }
  yard.pipe([0, -radius * 0.26, 0], [0, radius * 0.02, 0], radius * 0.13, radius * 0.2, 10, DARK, { startCap: true });
  for (let leg = 0; leg < 3; leg += 1) {
    const angle = leg / 3 * Math.PI * 2 + 0.4;
    yard.beam([Math.cos(angle) * radius * 0.72, radius * 0.18, Math.sin(angle) * radius * 0.72], [0, radius * 0.86, 0], radius * 0.016, DARK);
  }
  yard.pipe([0, radius * 0.78, 0], [0, radius * 0.94, 0], radius * 0.05, radius * 0.035, 7, DARK, { endCap: true, startCap: true });
  yard.beam([0, radius * 0.9, 0], [0, radius * 1.22, 0], radius * 0.01, DARK);
}

// The long front wall behind the yard: concrete fins with ribbed sheets, dark
// openings and roller doors between them, girders and pipes over that, and an
// upper storey that stands out, with a band of broken panes.
function addFront(yard, random, detail) {
  const left = -38;
  const right = 46;
  const front = -14;
  // The core stands back, so that nothing lies in the plane of the sheets.
  yard.box([right - left - 0.6, 12, 40], [(left + right) / 2, -0.4, front + 20.9], SHADED);
  const bays = Math.round((right - left) / detail.bay);
  const wide = (right - left) / bays;
  for (let bay = 0; bay <= bays; bay += 1) {
    const across = left + bay * wide;
    // A broad fin that leans out to carry the upper storey.
    yard.within([across, 0, front], [0, 0, 0], function fin() {
      const outline = [[-0.3, 1.2], [12, 1.2], [12, -4.2], [10.4, -4.2], [7.4, -1.5], [-0.3, -1.1]];
      const sides = [-0.75, 0.75].map(function put(side) {
        return outline.map(function corner(place) {
          return [side, place[0], place[1]];
        });
      });
      yard.loft(sides, CONCRETE);
      for (const side of sides) {
        yard.face([side[0], side[1], side[4], side[5]], CONCRETE);
        yard.face([side[1], side[2], side[3], side[4]], CONCRETE);
      }
    });
    if (bay === bays) {
      continue;
    }
    const middle = across + wide / 2;
    const span = wide - 1.5;
    const pick = (bay * 5 + 2) % 7;
    if (pick === 1 || pick === 4) {
      // A roller door, half up over the dark.
      yard.box([span * 0.8, 5.2, 0.3], [middle, 0, front + 0.35], HOLLOW);
      yard.box([span * 0.78, 3.4, 0.16], [middle, 1.9, front + 0.12], { kind: KIND.corrugated, a: 0.3, tint: [1.3, 1.3, 1.28] });
      yard.box([span, 0.5, 0.8], [middle, 5.2, front], RUST);
      yard.box([span, 5.2, 0.2], [middle, 5.7, front + 0.3], OLD_BLUE);
    } else {
      yard.box([span, 4.6, 0.24], [middle, 0.6, front + 0.3], [CONCRETE, RED, CONCRETE, OLD_BLUE, RED, CONCRETE, OLD_BLUE][pick]);
      yard.box([span, 0.7, 0.55], [middle, -0.1, front + 0.1], PALE);
      yard.box([span, 0.34, 0.6], [middle, 5.2, front - 0.05], RUST);
      yard.box([span, 4.6, 0.2], [middle, 6.2, front + 0.35], BLUE);
      if (!detail.isPoor) {
        for (let post = 1; post < 4; post += 1) {
          yard.box([0.16, 5, 0.3], [middle - span / 2 + span * post / 4, 5.6, front + 0.12], RUST);
        }
      }
    }
  }
  const middle = (left + right) / 2;
  const long = right - left;
  // Girder and pipes under the upper storey.
  yard.box([long + 1, 0.9, 0.8], [middle, 11, front - 1.1], STEEL);
  for (const pipe of [[10.2, -2.1, 0.4, PIPE], [9.4, -1.5, 0.22, RUST], [10.6, -3.1, 0.18, STEEL]]) {
    yard.pipe([left, pipe[0], front + pipe[1]], [right, pipe[0], front + pipe[1]], pipe[2], pipe[2], 7, pipe[3]);
  }
  // The upper storey.
  yard.box([long + 1.6, 1, 44], [middle, 12, front + 17.6], CONCRETE);
  yard.box([long + 0.4, 6, 40], [middle, 13, front + 17], { kind: KIND.metal, a: 0.9, tint: [0.12, 0.12, 0.14] });
  yard.face([[left, 14.1, front - 3.7], [right, 14.1, front - 3.7], [right, 17.2, front - 3.35], [left, 17.2, front - 3.35]], PANES);
  yard.box([long + 0.8, 1.1, 0.5], [middle, 13, front - 3.7], OLD_BLUE);
  yard.box([long + 0.8, 1.9, 0.5], [middle, 17.2, front - 3.4], BLUE);
  yard.box([long + 3, 0.8, 46], [middle, 19, front + 17.4], SHADED);
  for (let post = 0; post <= bays * 2; post += 1) {
    const across = left + post * wide / 2;
    yard.beam([across, 13, front - 4.05], [across, 19, front - 3.65], 0.4, CONCRETE);
  }
  addRailing(yard, [left - 1, 19.8, front - 5.2], [right + 1, 19.8, front - 5.2], detail);
  // The end walls, of which one sees the left one from the road.
  for (const side of [left - 0.3, right + 0.3]) {
    yard.box([0.4, 5.6, 34], [side, 5.6, front + 20], BLUE);
    yard.box([0.6, 0.5, 36], [side, 11.4, front + 20], RUST);
    yard.box([0.5, 5.2, 34], [side, 0, front + 20], CONCRETE);
  }
  // Two fat upright pipes with their boxes, at the road's end of the wall.
  for (const across of [35.6, 38.4]) {
    yard.pipe([across, 1.4, front - 2.6], [across, 11.4, front - 2.6], 0.75, 0.75, detail.sides, PIPE);
    for (const level of [3.4, 6.6, 9.6]) {
      yard.pipe([across, level, front - 2.6], [across, level + 0.3, front - 2.6], 0.86, 0.86, detail.sides, RUST);
    }
    yard.pipe([across, 1.1, front - 3.6], [across, 1.1, front - 1.6], 1.15, 1.15, detail.sides, STEEL, { startCap: true, endCap: true });
  }
  // Lamps along the wall: some still burn.
  for (let lamp = 0; lamp < 7; lamp += 1) {
    const across = left + 8 + lamp * 11.6;
    yard.box([1.6, 0.18, 0.7], [across, 9.2, front - 3.4], STEEL);
    if (lamp % 3 !== 1) {
      yard.box([1.3, 0.05, 0.5], [across, 9.13, front - 3.4], LAMP);
    }
  }
}

// The wing at the right end that stands forward on pillars, with rust containers
// in the dark under it, and the doorway into the building.
function addWing(yard, random, detail) {
  const middle = -46;
  yard.box([17, 0.9, 27], [middle, 5.6, -27], CONCRETE);
  yard.box([16, 11.6, 25.4], [middle, 6.5, -26.6], { kind: KIND.metal, a: 0.9, tint: [0.1, 0.1, 0.12] });
  // Blue sheets in tall ribs, stained, on the two sides one sees.
  yard.box([16.4, 9, 0.3], [middle, 8, -39.5], BLUE);
  yard.box([0.3, 9, 25.6], [middle + 8.2, 8, -26.6], BLUE);
  yard.box([0.3, 9, 25.6], [middle - 8.2, 8, -26.6], OLD_BLUE);
  yard.box([17, 0.5, 0.7], [middle, 7.2, -39.6], RUST);
  yard.box([0.7, 0.5, 26], [middle + 8.3, 7.2, -26.6], RUST);
  yard.box([18, 0.9, 28], [middle, 18.1, -27], SHADED);
  addRailing(yard, [middle - 8.6, 19, -40.6], [middle + 8.6, 19, -40.6], detail);
  addRailing(yard, [middle + 8.8, 19, -40.6], [middle + 8.8, 19, -19.4], detail);
  // Boxes and a small dish on its roof.
  yard.box([5, 2.6, 3.6], [middle + 3, 19, -34], BLUE, 0.05);
  yard.box([4, 2.2, 3], [middle - 3, 19, -35.4], OLD_BLUE, -0.04);
  yard.box([3.4, 3.4, 3], [middle + 1.4, 19, -27], RED, 0.03);
  yard.pipe([middle - 3, 19, -28], [middle - 3, 22, -28], 0.5, 0.4, 7, DARK);
  yard.within([middle - 3, 23.6, -28.4], [0, -0.9, 0.5], function dish() {
    addDish(yard, detail, 4.2, 0);
  });
  // Broad pillars that lean out.
  for (const across of [-7.4, 7.4]) {
    for (const deep of [-38.4, -27, -16.4]) {
      yard.loft([[[middle + across - 1, -0.4, deep - 0.8], [middle + across + 1, -0.4, deep - 0.8], [middle + across + 1, -0.4, deep + 0.8], [middle + across - 1, -0.4, deep + 0.8]], [[middle + across - 1.3, 5.7, deep - 1.2], [middle + across + 1.3, 5.7, deep - 1.2], [middle + across + 1.3, 5.7, deep + 1.2], [middle + across - 1.3, 5.7, deep + 1.2]]], CONCRETE);
    }
  }
  // Under it: girders, the back wall with the doorway, a dim room behind.
  for (const deep of [-34, -30, -23, -19]) {
    yard.box([15.4, 0.5, 0.4], [middle, 5.1, deep], RUST);
  }
  yard.box([5, 5.6, 0.5], [middle - 5.4, 0, -13.6], RED);
  yard.box([5, 5.6, 0.5], [middle + 5.4, 0, -13.6], RED);
  yard.box([6, 1.4, 0.5], [middle, 4.2, -13.6], RED);
  for (const across of [-3, 3]) {
    yard.box([0.5, 4.4, 0.9], [middle + across, 0, -13.7], DARK);
  }
  yard.box([6.4, 0.5, 0.9], [middle, 4.2, -13.8], DARK);
  const room = { kind: KIND.cave, a: 0.2, b: 0.3, tint: [0.34, 0.36, 0.42] };
  yard.face([[middle - 5, 0, -13.3], [middle - 5, 0, -5], [middle - 5, 4.6, -5], [middle - 5, 4.6, -13.3]], room);
  yard.face([[middle + 5, 0, -13.3], [middle + 5, 0, -5], [middle + 5, 4.6, -5], [middle + 5, 4.6, -13.3]], room);
  yard.face([[middle - 5, 0, -5], [middle + 5, 0, -5], [middle + 5, 4.6, -5], [middle - 5, 4.6, -5]], room);
  yard.face([[middle - 5, 4.6, -13.3], [middle + 5, 4.6, -13.3], [middle + 5, 4.6, -5], [middle - 5, 4.6, -5]], room);
  yard.box([3.2, 0.16, 0.1], [middle + 0.4, 3.9, -5.2], { kind: KIND.lamp, tint: [0.6, 0.75, 1] });
  yard.box([2.4, 1.3, 1], [middle - 2.6, 0, -6.6], DARK, 0.3);
  addContainer(yard, [middle - 2.8, 0, -27], [1.42, 0, 0], RUST_TINT, 0.9);
  addContainer(yard, [middle + 2.4, 0, -20], [0.3, 0, 0], RUST_TINT, 0.85);
  addCrate(yard, [middle + 4.4, 0, -30.4], 0.5, 1.3, { kind: KIND.metal, a: 0.7, tint: [0.6, 0.5, 0.4] });
  addRubble(yard, random, [middle - 3, 0, -16.4], 0.2, [4.4, 1.1, 2], detail.isPoor);
}

// The lower parts of the station that go down the rock towards the field: a stained
// retaining wall along the hill's edge, and two blocks, each standing further out and
// lower than the last, with their pipes, rails and broken windows.
function addLowerBlocks(yard, random, detail, floors) {
  const wall = { kind: KIND.concrete, a: 0.6, c: 0.3, tint: [0.98, 0.96, 0.95] };
  const panel = 6.5;
  for (let index = 0; index < 9; index += 1) {
    const across = -22 + index * panel;
    const push = (fractalNoise(index * 1.9, 6, 77, 1) - 0.5) * 0.5;
    yard.box([panel - 0.12, 15, 1.4], [across, -15.4, -68 + push], wall, 0, -0.03);
    if (!detail.isPoor) {
      yard.box([0.9, 15.4, 1.2], [across + panel / 2, -15.5, -68.6], SHADED, 0, -0.03);
    }
  }
  yard.box([panel * 9 + 0.6, 0.6, 5.4], [4, -0.5, -66.8], { kind: KIND.concrete, a: 0.7, b: 1, tint: [0.74, 0.74, 0.76] });
  // Its two ends go back into the rock.
  for (const across of [-24.8, 32.8]) {
    yard.box([0.9, 15, 7.6], [across, -15.45, -64.2], wall);
  }
  addRailing(yard, [-25, 0.1, -69.2], [33, 0.1, -69.2], detail);
  // [middle, width, height of its roof, height of its foot, back, front, sheets]
  const blocks = [[12, 30, -3.6, -22, -68, -82, BLUE], [26, 21, -11.4, -28, -79, -92, OLD_BLUE], [-13, 14, -7.4, -23, -68, -80, RED]];
  for (const block of blocks) {
    const [middle, wide, top, foot, back, front, sheets] = block;
    const deep = back - front;
    const centre = (back + front) / 2;
    const left = middle - wide / 2;
    const right = middle + wide / 2;
    const sill = top - 6.4;
    // A dark core, concrete below, ribbed sheets above, and a band of panes between.
    yard.box([wide - 0.5, top - foot - 0.4, deep - 0.5], [middle, foot, centre], { kind: KIND.metal, a: 0.9, tint: [0.12, 0.12, 0.14] });
    yard.box([wide, sill - foot, deep], [middle, foot, centre], { kind: KIND.concrete, a: 0.8, c: 0.2, tint: [0.86, 0.84, 0.84] });
    yard.box([wide + 0.5, 0.5, deep + 0.5], [middle, sill, centre], RUST);
    yard.face([[left + 0.2, sill + 0.5, front + 0.12], [right - 0.2, sill + 0.5, front + 0.12], [right - 0.2, sill + 2.6, front + 0.12], [left + 0.2, sill + 2.6, front + 0.12]], PANES);
    yard.box([wide + 0.1, 3.4, 0.3], [middle, sill + 2.6, front + 0.05], sheets);
    for (const side of [left, right]) {
      yard.box([0.3, 5.5, deep], [side, sill + 0.5, centre], sheets);
    }
    yard.box([wide + 1.3, 0.55, deep + 1.3], [middle, top - 0.45, centre], { kind: KIND.concrete, a: 0.8, b: 1, tint: [0.52, 0.51, 0.52] });
    yard.box([wide + 1.4, 0.3, 0.3], [middle, top - 0.7, front - 0.6], RUST);
    const bays = Math.max(2, Math.round(wide / 5.4));
    for (let bay = 0; bay <= bays; bay += 1) {
      const across = left + wide * bay / bays;
      yard.box([0.6, top - foot - 0.8, 0.7], [across, foot, front - 0.1], CONCRETE);
      if (detail.isPoor || bay === bays) {
        continue;
      }
      // Under the rail some bays have a shutter, some a dark hole, some a vent.
      const pick = (bay * 3 + Math.round(wide)) % 4;
      const own = across + wide / bays / 2;
      if (pick === 0) {
        yard.box([wide / bays * 0.62, 3.2, 0.2], [own, sill - 5, front - 0.06], RED);
      } else if (pick === 1) {
        yard.box([wide / bays * 0.5, 2.2, 0.2], [own, sill - 4, front - 0.06], HOLLOW);
        yard.box([wide / bays * 0.56, 0.3, 0.4], [own, sill - 1.8, front - 0.1], RUST);
      } else if (pick === 2) {
        yard.pipe([own, foot, front - 0.5], [own, top - 0.4, front - 0.5], 0.3, 0.3, 7, PIPE);
      }
    }
    for (const pipe of [[sill - 0.7, 0.34, PIPE], [sill - 1.5, 0.2, RUST]]) {
      yard.pipe([left, pipe[0], front - 0.7], [right, pipe[0], front - 0.7], pipe[1], pipe[1], 7, pipe[2]);
    }
    addRailing(yard, [left, top + 0.1, front - 0.3], [right, top + 0.1, front - 0.3], detail);
    let vents = 5;
    if (detail.isPoor) {
      vents = 2;
    }
    for (let vent = 0; vent < vents; vent += 1) {
      yard.box([1.4 + random() * 2, 0.8 + random() * 1.4, 1.2 + random() * 1.2], [left + 2 + (wide - 4) * (vent + random() * 0.6) / vents, top + 0.08, centre + (random() - 0.5) * deep * 0.5], [RUST, STEEL, OLD_BLUE][vent % 3], random() * 0.3);
    }
    const roof = yard.worldOf([middle, top, centre]);
    floors.push({ x: roof[0], z: roof[2], turn: STATION.turn, halfWide: wide / 2 + 0.6, halfDeep: deep / 2 + 0.6, top: roof[1] + 0.1, isRound: false });
  }
}

// What stands on the roofs: two set-back storeys, the great dish, the dome with its
// glass slot, a turret with a gallery, masts, vents and pipes.
function addRoofs(yard, random, detail) {
  // The second block, blue, with rust rails and long pipes.
  yard.box([80, 7.4, 32], [3, 19.8, 11], { kind: KIND.corrugated, a: 0.3, tint: [0.42, 0.56, 0.76] });
  for (const level of [21.4, 24.2]) {
    yard.box([80.8, 0.4, 32.8], [3, level, 11], RUST);
  }
  yard.face([[-34, 22, -5.4], [20, 22, -5.4], [20, 24, -5.4], [-34, 24, -5.4]], PANES);
  yard.box([83, 0.8, 35], [3, 27.2, 11], SHADED);
  addRailing(yard, [-38, 28, -6.2], [44, 28, -6.2], detail);
  // The third, of concrete with dark windows, and rust sheets at one end.
  yard.box([42, 6.4, 24], [-8, 28, 11], CONCRETE);
  yard.face([[-27, 30, -1.3], [11, 30, -1.3], [11, 32.4, -1.3], [-27, 32.4, -1.3]], PANES);
  yard.box([9, 5, 20], [-33.6, 28, 11], RED);
  yard.box([44, 0.7, 26], [-8, 34.4, 11], SHADED);
  addRailing(yard, [-29.6, 35.1, -1.8], [13.6, 35.1, -1.8], detail);
  // The great dish at the left end, on a heavy post, tipped over to the lake.
  yard.pipe([29, 28, 6], [29, 32, 6], 5, 4.4, detail.sides, CONCRETE, { endCap: true });
  yard.pipe([29, 32, 6], [29, 38, 6], 2.4, 1.9, detail.sides, DARK, { endCap: true });
  yard.beam([29, 32.6, 9.4], [30.6, 40, 6.6], 0.7, DARK);
  yard.beam([29, 32.6, 2.6], [30.6, 40, 5.4], 0.7, DARK);
  yard.within([31.6, 41.6, 6], [0.24, 0, -0.98], function great() {
    addDish(yard, detail, 13.5, 0);
  });
  // The dome on its drum: ribs of steel, and a slot with old glass.
  const domeX = -11;
  const domeZ = 7;
  yard.pipe([domeX, 35, domeZ], [domeX, 39, domeZ], 8.8, 8.8, detail.sides, OLD_BLUE);
  yard.pipe([domeX, 38.8, domeZ], [domeX, 39.5, domeZ], 9.3, 9.3, detail.sides, DARK, { startCap: true });
  const rings = [];
  const rows = Math.max(3, detail.rows);
  for (let row = 0; row <= rows; row += 1) {
    const angle = row / rows * Math.PI / 2;
    const ring = [];
    for (let side = 0; side < detail.sides; side += 1) {
      const round = side / detail.sides * Math.PI * 2;
      ring.push([domeX + Math.cos(round) * Math.max(0.03, Math.cos(angle)) * 8.8, 39.5 + Math.sin(angle) * 7.4, domeZ + Math.sin(round) * Math.max(0.03, Math.cos(angle)) * 8.8]);
    }
    rings.push(ring);
  }
  yard.loft(rings, { kind: KIND.metal, a: 0.42, tint: [0.62, 0.68, 0.84] });
  const slot = [];
  for (let row = 0; row <= 6; row += 1) {
    const angle = 0.18 + row / 6 * 1.2;
    const out = Math.cos(angle) * 9.05;
    slot.push([[domeX - 1.7, 39.5 + Math.sin(angle) * 7.65, domeZ - out], [domeX + 1.7, 39.5 + Math.sin(angle) * 7.65, domeZ - out]]);
  }
  yard.loft(slot, { kind: KIND.glass, a: 0.7, b: 0.4 }, { isOpen: true });
  for (const side of [0, 1]) {
    yard.pipe(slot[0][side], slot[3][side], 0.28, 0.28, 5, DARK);
    yard.pipe(slot[3][side], slot[6][side], 0.28, 0.28, 5, DARK);
  }
  // The turret with its gallery, and a drum beside it.
  yard.pipe([7, 35, 9], [7, 41, 9], 4.6, 4.6, detail.sides, CONCRETE);
  yard.pipe([7, 40.4, 9], [7, 41, 9], 6, 6, detail.sides, RUST, { startCap: true, endCap: true });
  yard.pipe([7, 41, 9], [7, 44, 9], 3.6, 3.4, detail.sides, { kind: KIND.glass, a: 0.3, b: 0.4 });
  yard.pipe([7, 44, 9], [7, 45, 9], 4.4, 1, detail.sides, DARK, { startCap: true });
  yard.pipe([-26, 35, 12], [-26, 38.6, 12], 3.6, 3.6, detail.sides, OLD_BLUE, { endCap: true });
  yard.within([-27, 40.6, 11], [0.9, -0.75, 0], function second() {
    addDish(yard, detail, 5.6, 0);
  });
  // The dish at the right end, lower down.
  yard.pipe([-33, 28, -1], [-33, 30, -1], 1.4, 1, 8, DARK);
  yard.within([-33, 32.4, -1.4], [0, -0.5, 0.75], function third() {
    addDish(yard, detail, 6, 0);
  });
  // Masts, vents, boxes, lamps under the eaves.
  for (const mast of [[18, 28, 2, 13], [40, 28, 14, 9], [0, 35, 18, 13], [-36, 28, 16, 10], [43, 19.8, -10, 7]]) {
    yard.beam([mast[0], mast[1], mast[2]], [mast[0], mast[1] + mast[3], mast[2]], 0.22, DARK);
    yard.beam([mast[0], mast[1] + mast[3] * 0.7, mast[2]], [mast[0] + 1.4, mast[1] + mast[3] * 0.94, mast[2]], 0.08, DARK);
  }
  let vents = 14;
  if (detail.isPoor) {
    vents = 4;
  }
  for (let vent = 0; vent < vents; vent += 1) {
    let level = 19.8;
    let deep = -13 + random() * 5;
    if (vent % 2 === 1) {
      level = 28;
      deep = -4 + random() * 2;
    }
    yard.box([1.6 + random() * 3.4, 1 + random() * 1.8, 1.4 + random() * 1.6], [-34 + random() * 74, level, deep], [RUST, OLD_BLUE, STEEL][vent % 3], random() * 0.2);
  }
  yard.pipe([-36, 20.6, -8], [41, 20.6, -8], 0.5, 0.5, 7, RUST);
  yard.pipe([12, 28.7, -3], [42, 28.7, -3], 0.42, 0.42, 7, PIPE);
  for (const lamp of [[-30, 26.8, -6.7], [-6, 26.8, -6.7], [14, 26.8, -6.7], [38, 26.8, -6.7], [-24, 34.1, -2.2], [4, 34.1, -2.2]]) {
    yard.box([1, 0.3, 0.4], lamp, LAMP);
  }
}

// The paved yard: big slabs, wrecked lorries, rubble along the wall, a low wall of
// long blocks on the open side with lamps and a rail.
function addYard(yard, random, detail, floors) {
  const wide = YARD.right - YARD.left;
  const deep = YARD.back - YARD.front;
  for (let column = 0; column < 6; column += 1) {
    for (let row = 0; row < 3; row += 1) {
      const left = YARD.left + column * wide / 6;
      const near = YARD.front + row * deep / 3;
      yard.face([[left, 0.02, near], [left, 0.02, near + deep / 3], [left + wide / 6, 0.02, near + deep / 3], [left + wide / 6, 0.02, near]], SLABS, [[left, near], [left, near + deep / 3], [left + wide / 6, near + deep / 3], [left + wide / 6, near]]);
    }
  }
  // A step down into the soil round it.
  yard.box([wide, 0.8, 0.4], [(YARD.left + YARD.right) / 2, -0.8, YARD.front - 0.2], SHADED);
  yard.box([0.4, 0.8, deep], [YARD.right + 0.2, -0.8, (YARD.front + YARD.back) / 2], SHADED);
  // Long blocks, two high in places, some pushed out of line.
  for (let block = 0; block < 21; block += 1) {
    const across = YARD.left + 2 + block * 3.9;
    if (block === 9 || block === 10 || block > 19) {
      continue;
    }
    const push = (fractalNoise(block * 1.3, 4, 71, 1) - 0.5) * 1.3;
    yard.box([3.8, 1.05, 1.3], [across, -0.1, YARD.front + 0.9 + push], PALE, push * 0.12);
    if (block % 5 < 2) {
      yard.box([3.8, 0.9, 1.15], [across + 0.5, 0.95, YARD.front + 0.8 + push], PALE, push * 0.16);
    }
  }
  for (const lamp of [[-34, -50.4, 0.4], [-4, -50.6, -0.1], [26, -50.4, 0.1], [38, -20, 1.4]]) {
    addLampPost(yard, 5, [lamp[0], 0, lamp[1]], Math.PI + lamp[2], 0.03);
  }
  // Rubble against the wall.
  for (const heap of [[-26, -16.8, 6, 1.9, 2.6], [-6, -17.4, 7.6, 1.5, 3], [16, -16.6, 5.4, 1.7, 2.4], [31, -18, 5, 1.2, 2.6]]) {
    addRubble(yard, random, [heap[0], 0, heap[1]], (random() - 0.5) * 0.3, [heap[2], heap[3], heap[4]], detail.isPoor);
  }
  const white = { tint: WHITE_SHEETS, rusty: 0.12 };
  addTruck(yard, [-14, 0, -25], 1.9, white, detail.isPoor);
  addTruck(yard, [12, 0, -22.6], 1.35, null, detail.isPoor, 0.03);
  addTruck(yard, [27, 0, -36], -2.4, white, detail.isPoor, -0.03);
  addContainer(yard, [-24, 0, -43], [0.9, 0, 0], WHITE_SHEETS, 0.14);
  addContainer(yard, [2, 0, -44.6], [1.75, 0, 0], [0.72, 0.66, 0.62], 0.5);
  for (const crate of [[-31, -30, 0.3, 1.2], [-29.4, -31, 1.1, 0.9], [19, -28, 0.7, 1.1]]) {
    addCrate(yard, [crate[0], 0, crate[1]], crate[2], crate[3], { kind: KIND.metal, a: 0.6, tint: [0.62, 0.52, 0.4] });
  }
  addBlock(yard, [-36, 0, -40], 0.2, 0.05, 3);
  addBlock(yard, [-36.8, 0, -36.4], 0.05, -0.04, 3);
  for (const roof of [[4, 19.8, 10, 43, 24], [3, 28, 11, 41, 17], [-8, 35.1, 11, 22, 13], [-46, 19, -27, 9, 14]]) {
    const middle = yard.worldOf([roof[0], roof[1], roof[2]]);
    floors.push({ x: middle[0], z: middle[2], turn: STATION.turn, halfWide: roof[3], halfDeep: roof[4], top: middle[1], isRound: false });
  }
}

// The hut on stilts: a rust steel deck on crossed legs with a stair, a hut of
// blue-grey ribbed sheets under a flat roof that hangs over, and a mast with a round
// rust dish. A high wall of plain concrete panels hides it from the road.
function addHut(yard, detail, floors) {
  const deck = 3.3;
  const steel = { kind: KIND.metal, a: 0.75, tint: [0.62, 0.42, 0.38] };
  yard.box([15, 0.36, 9.4], [0, deck - 0.36, 0], RED);
  yard.box([15.3, 0.4, 0.22], [0, deck - 0.4, -4.7], steel);
  yard.box([15.3, 0.4, 0.22], [0, deck - 0.4, 4.7], steel);
  for (const across of [-7, -2.4, 2.4, 7]) {
    for (const deep of [-4.3, 4.3]) {
      yard.beam([across, -1.4, deep], [across, deck - 0.3, deep], 0.26, steel);
    }
    yard.beam([across, 0.2, -4.3], [across, deck - 0.5, 4.3], 0.12, steel);
  }
  for (const deep of [-4.3, 4.3]) {
    for (const span of [[-7, -2.4], [2.4, 7], [-2.4, 2.4]]) {
      yard.beam([span[0], 0, deep], [span[1], deck - 0.5, deep], 0.12, steel);
      yard.beam([span[1], 0, deep], [span[0], deck - 0.5, deep], 0.12, steel);
    }
  }
  // Walls of upright ribbed sheets over a rusty sill, a door and a window.
  const wall = { kind: KIND.corrugated, a: 0.3, tint: [0.86, 1.04, 1.3] };
  const top = 4.1;
  yard.box([8, top, 0.14], [2.6, deck, -3], wall);
  yard.box([8, top, 0.14], [2.6, deck, 3.4], wall);
  yard.box([0.14, top, 6.4], [6.6, deck, 0.2], wall);
  yard.box([0.14, top, 3.6], [-1.4, deck, 1.6], wall);
  yard.box([0.14, 1.6, 2.8], [-1.4, deck + 2.5, -1.6], wall);
  yard.box([8.2, 0.24, 6.8], [2.6, deck, 0.2], steel);
  yard.box([0.1, 2.4, 1.2], [-1.5, deck + 0.1, -1.7], HOLLOW);
  yard.box([2.6, 1.2, 0.1], [3.4, deck + 1.7, -3.12], { kind: KIND.glass, a: 0.4, b: 0 });
  // The flat roof hangs over on brackets, with a rust rim.
  yard.box([10.6, 0.3, 9], [2.6, deck + top + 0.2, 0.2], DARK, 0, 0.02);
  for (const deep of [-4.4, 4.8]) {
    yard.box([10.8, 0.46, 0.2], [2.6, deck + top + 0.1, deep], RUST, 0, 0.02);
  }
  for (const across of [-2.7, 7.9]) {
    yard.box([0.2, 0.46, 9.2], [across, deck + top + 0.1, 0.2], RUST);
  }
  if (!detail.isPoor) {
    for (let bracket = 0; bracket < 5; bracket += 1) {
      const across = -0.8 + bracket * 1.7;
      yard.beam([across, deck + top - 0.7, -3.1], [across, deck + top + 0.1, -4.3], 0.12, RUST);
    }
    yard.pipe([1, deck + top + 0.5, -3.6], [6.4, deck + top + 0.2, -3.4], 0.08, 0.08, 5, DARK);
  }
  // The mast: a square lattice post with the round dish on it.
  yard.beam([3.6, deck + top + 0.4, 1], [3.6, deck + top + 8.6, 1], 0.42, steel);
  yard.beam([3.6, deck + top + 8.6, 1], [3.6, deck + top + 11, 1], 0.1, DARK);
  yard.within([3.6, deck + top + 4, 0.6], [-0.42, 0.12, 0], function dish() {
    let previous = null;
    for (const share of [0.22, 0.42, 0.62, 0.82, 1]) {
      const ring = [];
      for (let side = 0; side < Math.max(10, detail.sides); side += 1) {
        const angle = side / Math.max(10, detail.sides) * Math.PI * 2;
        ring.push([Math.cos(angle) * 2 * share, Math.sin(angle) * 2 * share, -0.55 * share * share]);
      }
      if (previous !== null) {
        const inner = previous.map(function inset(place) {
          return [place[0] * 1.09, place[1] * 1.09, place[2] - 0.02];
        });
        yard.loft([inner, ring], { kind: KIND.metal, a: 0.6, tint: [1.05, 0.6, 0.46] });
      } else {
        yard.fan(ring, { kind: KIND.metal, a: 0.6, tint: [1.05, 0.6, 0.46] });
      }
      previous = ring;
    }
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = spoke / 8 * Math.PI * 2;
      yard.beam([0, 0, 0.05], [Math.cos(angle) * 2, Math.sin(angle) * 2, -0.5], 0.05, DARK);
    }
    yard.beam([0, 0, 0], [0, 0, -1.7], 0.07, DARK);
  });
  // Rails round the deck, a tank, and the stair down to the left.
  const railings = [[[-7.4, deck, -4.6], [7.4, deck, -4.6]], [[7.4, deck, -4.6], [7.4, deck, 4.6]], [[-7.4, deck, 4.6], [7.4, deck, 4.6]], [[-7.4, deck, -1.4], [-7.4, deck, 4.6]]];
  for (const railing of railings) {
    addRailing(yard, railing[0], railing[1], detail);
  }
  yard.pipe([-5.4, deck + 0.85, 1.4], [-3, deck + 0.85, 1.4], 0.72, 0.72, detail.sides, { kind: KIND.metal, a: 0.7, tint: [0.72, 0.58, 0.46] }, { startCap: true, endCap: true });
  yard.box([2.2, 0.3, 1.2], [-4.2, deck, 1.4], DARK);
  let steps = 12;
  if (detail.isPoor) {
    steps = 5;
  }
  for (let step = 0; step < steps; step += 1) {
    const share = (step + 0.5) / steps;
    yard.box([5 / steps, 0.08, 2.2], [-7.5 - share * 5, deck - 0.1 - share * 3.2, -3.2], steel);
  }
  for (const deep of [-4.35, -2.05]) {
    yard.beam([-7.5, deck - 0.2, deep], [-12.6, -0.2, deep], 0.2, steel);
    yard.beam([-7.5, deck + 0.95, deep], [-12.6, 0.95, deep], 0.06, DARK);
  }
  // The concrete wall towards the road: tall panels with joints, one leaning.
  for (let panel = 0; panel < 7; panel += 1) {
    const across = -10.6 + panel * 3.9;
    const high = 5.6 + (fractalNoise(panel * 1.7, 2, 61, 1) - 0.5) * 0.5;
    yard.box([3.82, high + 1.4, 0.5], [across, -1.4, 9.2 + 0.05 * (panel % 2)], PALE, 0, 0.02 * (panel % 3 - 1));
    yard.box([0.5, high + 1.7, 0.7], [across + 1.95, -1.4, 9.3], CONCRETE);
  }
  for (const pipe of [0.5, 1]) {
    yard.pipe([-13, pipe, 10.4 + pipe * 0.3], [12, pipe + 0.1, 10.5 + pipe * 0.3], 0.16, 0.16, 6, RUST);
  }
  for (const floor of [[0, deck, 0, 7.5, 4.7], [2.6, deck + top + 0.5, 0.2, 5.3, 4.5]]) {
    const middle = yard.worldOf([floor[0], floor[1], floor[2]]);
    floors.push({ x: middle[0], z: middle[2], turn: HILL_HUT.turn, halfWide: floor[3], halfDeep: floor[4], top: middle[1], isRound: false });
  }
}

// Puts down the station, its yard and the hut on the hill.
export async function addStation(yard, random, quality, ground, floors, breathe) {
  const detail = detailFor(quality);
  yard.within([STATION.x, HILL_TOP, STATION.z], [STATION.turn, 0, 0], function station() {
    addFront(yard, random, detail);
    addWing(yard, random, detail);
  });
  await breathe();
  yard.within([STATION.x, HILL_TOP, STATION.z], [STATION.turn, 0, 0], function station() {
    addRoofs(yard, random, detail);
    addYard(yard, random, detail, floors);
    addLowerBlocks(yard, random, detail, floors);
  });
  await breathe();
  yard.within([HILL_HUT.x, HILL_TOP - 0.3, HILL_HUT.z], [HILL_HUT.turn, 0, 0], function hut() {
    addHut(yard, detail, floors);
  });
  await breathe();
}
