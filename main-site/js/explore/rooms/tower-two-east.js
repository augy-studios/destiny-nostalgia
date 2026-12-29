// Explore: the east side of the Courtyard in the Tower of Destiny 2: the sunken bay of
// Rahool and Tess with its curved steps, the walkway above it with the long wall behind
// that, and the walls round the way to the Hangar.
import { COVER, OPEN_WAY, SOUTH_BLOCK } from "./tower-two-climb-plan.js";
import { BAY, BRIDGE, COURT, LEVELS, TIER } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, barrel, crate, fern, holed, ivy, look, lump, pane, patch, pipes, plane, roundWall, signOn, slab, table, wallLamp } from "./tower-two-parts.js";

const LEDGE = 1.05;

// The sunken bay: a round floor, curved steps in the west, and a blue wall round it.
export function buildBay(w) {
  const shine = [];
  const { x, z, radius, right, back, front } = BAY;
  const low = LEVELS.bay;
  const blue = look("concrete", [0.08, 0.12, 0.28], 0.8);
  const steps = [16, 26, 40][w.detail];
  // The floor: half a disc and a square behind it. A blue disc is painted on it.
  const floor = PAINTS.court(0.9);
  const count = steps;
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const angle = Math.PI * (0.5 + step / count);
      return [x + Math.cos(angle) * (radius + 0.02), z + Math.sin(angle) * (radius + 0.02)];
    });
    const places = [[x, low, z], [one[0], low, one[1]], [two[0], low, two[1]], [x, low, z]];
    w.quad(...places, floor, places.map((place) => {
      return [place[0], place[2]];
    }));
  }
  slab(w, x, right, back, front, low, floor);
  roundWall(w, [x - 0.6, z], [[3.9, low], [3.9, low + 0.02], [0.05, low + 0.02]], 0, Math.PI * 2, steps, look("steel", [0.08, 0.12, 0.28], 0.8));
  roundWall(w, [x - 0.6, z], [[4.3, low], [4.3, low + 0.03], [4.12, low + 0.03], [4.12, low]], 0, Math.PI * 2, steps, PAINTS.rail());
  // The steps. Their edge and their two sides are orange.
  const [from, to] = [Math.PI * 0.74, Math.PI * 1.22];
  const treads = 6;
  const profile = [[radius, 0]];
  for (let step = 1; step <= treads; step += 1) {
    const inner = radius - step * 0.5;
    profile.push([inner + 0.5, (low * step) / treads], [inner, (low * step) / treads]);
  }
  // The last tread would lie in the floor of the bay.
  profile.pop();
  roundWall(w, [x, z], profile, from, to, steps, look("stone", [0.36, 0.37, 0.4]), { sharp: 0.9 });
  for (let step = 0; step < treads; step += 1) {
    const at = radius - step * 0.5;
    const y = (low * step) / treads;
    roundWall(w, [x, z], [[at + 0.07, y + 0.012], [at - 0.03, y + 0.012], [at - 0.03, y - 0.05]], from, to, steps, PAINTS.dark());
  }
  for (const angle of [from, to]) {
    const way = [Math.cos(angle), Math.sin(angle)];
    const at = (far, y) => {
      return [x + way[0] * far, y, z + way[1] * far];
    };
    w.bar(at(radius + 0.1, 0.24), at(radius - treads * 0.5 - 0.1, low + 0.3), 0.34, 0.5, PAINTS.cast(), { hasEnds: true });
    w.bar(at(radius + 0.1, 0.52), at(radius - treads * 0.5 - 0.1, low + 0.58), 0.4, 0.08, PAINTS.rail(), { hasEnds: true });
  }
  // The wall on both sides of the steps, with a flat orange kerb.
  for (const [one, two] of [[Math.PI * 0.5, from], [to, Math.PI * 1.5]]) {
    const parts = Math.max(3, Math.round(steps * 0.4));
    roundWall(w, [x, z], [[radius, 0], [radius, low]], one, two, parts, blue);
    roundWall(w, [x, z], [[radius + 0.5, 0], [radius + 0.5, 0.34], [radius - 0.12, 0.34], [radius - 0.12, 0.08], [radius, 0.08]], one, two, parts, PAINTS.cast(), { sharp: 0.9 });
    roundWall(w, [x, z], [[radius + 0.52, 0.36], [radius + 0.3, 0.36]], one, two, parts, PAINTS.rail());
    for (let index = 0; index < 3; index += 1) {
      const angle = one + ((two - one) * (index + 0.5)) / 3;
      const at = [x + Math.cos(angle) * (radius - 0.06), low + 0.3, z + Math.sin(angle) * (radius - 0.06)];
      w.box(at, [0.16, 0.16, 0.16], look("lamp", [0.6, 0.8, 1], 0.7));
      shine.push([...at, 1.6, 0.5, 0.72, 1, 0.4]);
    }
  }
  // Its straight sides and its back: a blue wall under a ledge with yellow barrels.
  for (const [at, way] of [[[x, 0, back], [1, 0]], [[right, 0, front], [-1, 0]]]) {
    const on = plane(at, way);
    patch(w, on, [0, right - x, low, 0], blue);
    lump(w, on, [0, right - x, 0, 0.34], -0.5, 0.12, PAINTS.cast());
    signOn(w, on, [1.8, 3, low + 0.12, low + 1.28], 0.02, "bright", [0.08, 0.12, 0.28], 0.8);
  }
  const on = plane([right, 0, back], [0, 1]);
  const long = front - back;
  patch(w, on, [0, long, low, LEDGE], blue);
  lump(w, on, [0, long, LEDGE, LEDGE + 0.16], -0.1, 0.24, PAINTS.rail());
  for (let index = 0; index <= 8; index += 1) {
    const u = (long * index) / 8;
    lump(w, on, [u - 0.09, u + 0.09, low, LEDGE], 0, 0.12, PAINTS.dark());
  }
  for (const u of [4.8, 12, 16.8]) {
    signOn(w, on, [u - 0.85, u + 0.85, low + 0.42, low + 2.12], 0.05, "bright", [0.08, 0.12, 0.28], 0.8);
    shine.push(wallLamp(w, on, [u, LEDGE - 0.34], [0.65, 0.82, 1], { long: 1.5, open: 0.8 }));
  }
  // Rahool's place: a desk of dark steel with a round lens, cases, and hanging cloth.
  const desk = [27, low, 3];
  w.box([desk[0], low + 0.5, desk[2]], [1.1, 1, 3.4], PAINTS.dark(0.8), "bottom");
  w.box([desk[0], low + 1.05, desk[2]], [1.3, 0.1, 3.6], look("brass", [0.4, 0.3, 0.17], 0.8));
  w.turned([desk[0], low + 1.1, desk[2] - 0.9], [0, 1, 0], [[0, 0.24], [0.1, 0.24], [0.16, 0.1], [0.5, 0.1], [0.62, 0.34], [0.76, 0.34], [0.78, 0.02]], [8, 12, 16][w.detail], look("brass", [0.5, 0.38, 0.2], 0.8));
  w.box([desk[0], low + 2, desk[2] - 0.9], [0.3, 0.3, 0.3], look("lamp", [0.7, 0.4, 1], 0.8));
  shine.push([desk[0], low + 2, desk[2] - 0.9, 2, 0.6, 0.3, 1, 0.5]);
  for (const [cx, cz, tint, turn] of [[28.8, 0.4, PAINTS.blue(0.8), 0], [28.9, 5.6, PAINTS.white(0.8), 0.1], [25, 0, PAINTS.dark(0.8), 0.3]]) {
    crate(w, [cx, low, cz], [1.5, 1.1, 1.6], tint, turn);
  }
  crate(w, [28.8, low + 1.1, 0.5], [1, 0.7, 1], PAINTS.orange(0.8), 0.3);
  // Tess's place: a navy counter under a bar of lamps, before deep blue curtains with
  // a great white sun.
  const shop = [26.2, low, 13];
  const curtain = plane([29.2, low, 9.4], [0, 1]);
  const velvet = look("cloth", [0.03, 0.055, 0.25], 0.8);
  for (const [from, to, d] of [[0, 2.1, 0.5], [1.9, 5.4, 0.2], [5.2, 7.3, 0.5]]) {
    const folds = Math.max(3, Math.round((to - from) * [1.4, 2.4, 4][w.detail]));
    w.skin([0.05, 3.7].map((v) => {
      return Array.from({ length: folds + 1 }, (empty, index) => {
        return curtain(from + ((to - from) * index) / folds, v, d + 0.08 * Math.sin(index * 2.3));
      });
    }), velvet, { sharp: 0.2 });
  }
  signOn(w, curtain, [2.05, 5.25, 0.5, 3.7], 0.36, "burst", [0.03, 0.055, 0.25], 0.9);
  w.bar(curtain(-0.1, 3.75, 0.4), curtain(7.4, 3.75, 0.4), 0.1, 0.1, PAINTS.dark());
  w.bar(curtain(0.2, 3.4, 2.4), curtain(7.1, 3.4, 2.4), 0.09, 0.09, PAINTS.dark());
  for (const u of [0.2, 7.1]) {
    w.bar(curtain(u, 0, 2.4), curtain(u, 3.45, 2.4), 0.09, 0.09, PAINTS.dark());
    w.bar(curtain(u, 3.4, 2.4), curtain(u, 3.72, 0.4), 0.06, 0.06, PAINTS.dark());
  }
  for (const u of [1.2, 2.9, 4.6, 6.2]) {
    const at = curtain(u, 3.2, 2.4);
    w.box(at, [0.2, 0.24, 0.2], PAINTS.dark());
    w.box(add(at, [0, -0.14, 0]), [0.15, 0.05, 0.15], look("lamp", [0.9, 0.95, 1], 0.95));
    shine.push([at[0], at[1] - 0.16, at[2], 1.5, 0.8, 0.9, 1, 0.6]);
  }
  w.box([shop[0], low + 0.52, shop[2]], [0.9, 1.04, 5], look("steel", [0.07, 0.1, 0.24], 0.8), "bottom");
  w.box([shop[0], low + 1.08, shop[2]], [1.2, 0.09, 5.3], PAINTS.steel(0.8));
  for (const side of [-1, 1]) {
    w.box([shop[0] + 0.8, low + 0.52, shop[2] + side * 2.9], [2.2, 1.04, 0.8], look("steel", [0.07, 0.1, 0.24], 0.8), "bottom");
    w.box([shop[0] + 0.8, low + 1.08, shop[2] + side * 2.9], [2.4, 0.09, 1], PAINTS.steel(0.8));
  }
  signOn(w, plane([shop[0] - 0.46, low, shop[2] - 0.5], [0, 1]), [0, 1, 0.06, 1], 0.01, "bright", [0.07, 0.1, 0.24], 0.9);
  for (let index = 0; index < 8; index += 1) {
    const u = -2.4 + (index % 4) * 0.34 + Math.floor(index / 4) * 3.7;
    w.box([shop[0] + 0.1, low + 1.24 + (index % 2) * 0.24, shop[2] + u], [0.3, 0.22, 0.28], [PAINTS.white(0.8), PAINTS.steel(0.8)][index % 2]);
  }
  const monitor = plane([shop[0] + 0.2, low + 2.3, shop[2] - 2.7], [0, 1]);
  lump(w, monitor, [0, 0.8, 0, 0.6], -0.2, 0, PAINTS.dark(0.6));
  signOn(w, monitor, [0.04, 0.76, 0.04, 0.56], 0.02, "screen", [0.4, 0.5, 0.6], 0.9);
  // Tubs with bushes stand on the rim.
  for (const [cx, cz] of [[x - 0.6, back - 1.2], [x + 3.4, back - 1.1], [x - 1, front + 1.2], [x + 3, front + 1.1]]) {
    w.box([cx, 0.36, cz], [2.2, 0.72, 1], PAINTS.cast(), "bottom");
    for (let index = 0; index < 4; index += 1) {
      fern(w, [cx - 0.8 + index * 0.52, 0.7, cz], 0.7, look("leaf", [0.34, 0.46, 0.17]), index + cx);
    }
  }
  return shine;
}

// The low part of the upper level, in the north: an open terrace, from which one looks over
// the gap to the road. Behind it the block over the shaft begins, with slanted plates, a
// band of orange cloth and a small balcony of orange steel.
function buildTerrace(w, cast) {
  const { left, right, back, step, y, top } = TIER;
  const wallAt = left + 6;
  // Its north side over the gap, and the end of the higher part behind it.
  patch(w, plane([right, 0, back], [-1, 0]), [0, right - wallAt, 0, y], cast);
  // Beside the roof over the road that wall goes on up to it.
  patch(w, plane([right, 0, back - 0.02], [-1, 0]), [0, right - COVER.left + 0.3, y, 6.1], cast);
  const end = plane([wallAt, 0, step], [1, 0]);
  const wide = SOUTH_BLOCK.left - wallAt;
  patch(w, plane([right, 0, step], [-1, 0]), [0, right - wallAt, y, top], cast);
  const north = plane([SOUTH_BLOCK.left, 0, step], [-1, 0]);
  patch(w, north, [0.2, wide - 0.2, y + 0.02, y + 1], look("concrete", [0.12, 0.15, 0.25]), 0.03);
  patch(w, north, [0.2, wide - 0.2, top - 1.6, top - 0.2], look("cloth", [0.66, 0.19, 0.08]), 0.12);
  lump(w, north, [0, wide, top - 1.8, top - 1.6], 0, 0.3, PAINTS.shade());
  pane(w, north, [wide - 4.6, wide - 1.6, y + 1.7, y + 3.3]);
  w.railing([[wallAt + 0.4, y, back + 0.12], [COVER.left - 0.4, y, back + 0.12]], PAINTS.rail(), { high: 1.05, step: 1.8 });
  // The side of the block: plates that lean against it, like those over the gap.
  const side = plane([SOUTH_BLOCK.left, 0, back], [0, 1]);
  const long = step - back;
  const white = look("concrete", [0.74, 0.73, 0.71]);
  for (let index = 0; index < 5; index += 1) {
    const from = 0.5 + index * 3.5;
    const to = from + 2.7;
    const head = 5.2 - 0.4 * (index % 2);
    w.quad(side(from, y, 1.9), side(to, y, 1.9), side(to, head, 0.24), side(from, head, 0.24), white, [[from, 0], [to, 0], [to, 3.4], [from, 3.4]]);
    for (const u of [from, to]) {
      w.quad(side(u, y, 0), side(u, y, 1.9), side(u, head, 0.24), side(u, head, 0), PAINTS.cast());
    }
    w.quad(side(from, head, 0), side(to, head, 0), side(to, head, 0.24), side(from, head, 0.24), white);
  }
  lump(w, side, [0, long, 5.5, 5.7], 0, 0.36, PAINTS.shade());
  const panels = 7;
  for (let index = 0; index < panels; index += 1) {
    const [from, to] = [(long * index) / panels + 0.08, (long * (index + 1)) / panels - 0.08];
    const rows = [5.75, 6.5, 7.3].map((v, row) => {
      return [0, 1, 2, 3].map((part) => {
        return side(from + ((to - from) * part) / 3, v, 0.18 + 0.09 * Math.sin(part * 2.1 + index + row));
      });
    });
    w.skin(rows, look("cloth", [0.66, 0.19, 0.08]), { sharp: 0.2 });
  }
  lump(w, side, [0, long, 7.36, 7.56], 0, 0.4, PAINTS.dark());
  // The balcony, on the edge of the roof.
  const roof = SOUTH_BLOCK.top;
  const [near, far] = [4.6, 8.4];
  w.box([SOUTH_BLOCK.left - 0.3, roof + 0.1, (near + far) / 2], [2.4, 0.2, far - near], PAINTS.rail());
  w.railing([[SOUTH_BLOCK.left + 0.8, roof + 0.2, near + 0.1], [SOUTH_BLOCK.left - 1.4, roof + 0.2, near + 0.1], [SOUTH_BLOCK.left - 1.4, roof + 0.2, far - 0.1], [SOUTH_BLOCK.left + 0.8, roof + 0.2, far - 0.1]], PAINTS.rail(), { high: 1.1, step: 1.2 });
  pipes(w, [end(wide - 0.3, y + 0.3, -0.4), end(wide - 0.3, top + 0.4, -0.4)], 2, 0.12, PAINTS.steel(), [-0.3, 0, 0]);
}

// The wall behind the bay and the level above it, with everything on that.
export function buildTier(w) {
  const shine = [];
  const { left, right, back, front } = TIER;
  const y = TIER.y;
  const cast = PAINTS.concrete();
  // The ledge over the bay, and the wall up to the next level.
  slab(w, left, left + 1.9, BAY.back, BAY.front, LEDGE + 0.1, PAINTS.shade());
  patch(w, plane([left + 1.9, 0, back], [0, 1]), [0, BAY.front - back, 0, y], cast);
  const near = plane([left, 0, BAY.front], [0, 1]);
  holed(w, near, [0, front - BAY.front, 0, y], [[11, 13.4, 0, 2.2]], cast, { deep: 0.5, side: PAINTS.shade(0.4) });
  patch(w, plane([left + 1.9, 0, BAY.front], [-1, 0]), [0, 1.9, LEDGE, y], cast);
  patch(w, plane([left, 0, BAY.back], [1, 0]), [0, 1.9, LEDGE, y], cast);
  patch(w, plane([left, 0, back], [0, 1]), [0, BAY.back - back, 0, y], cast);
  slab(w, left, right, BAY.front, front, y, look("deck", [0.42, 0.42, 0.43]));
  slab(w, left + 1.9, right, back, BAY.front, y, look("deck", [0.42, 0.42, 0.43]));
  for (const [from, to, at] of [[BAY.front, front, left + 0.1], [back, BAY.front, left + 2]]) {
    w.box([at, y + 0.04, (from + to) / 2], [0.3, 0.3, to - from], PAINTS.rail());
    w.railing([[at, y + 0.18, from], [at, y + 0.18, to]], PAINTS.rail(), { high: 1, step: 2.2 });
  }
  // Yellow barrels and white boxes on the ledge.
  for (let index = 0; index < 13; index += 1) {
    const z = BAY.back + 0.8 + index * 0.72;
    if (index % 5 !== 3) {
      barrel(w, [left + 1, LEDGE + 0.1, z], 0.29, 0.95, PAINTS.yellow());
    }
  }
  for (const [z, tint] of [[10.4, PAINTS.white()], [12.4, PAINTS.orange()], [15, PAINTS.white()]]) {
    crate(w, [left + 1, LEDGE + 0.1, z], [1.1, 0.9, 1.5], tint, 0);
  }
  // The wall by the tree: blue below, with pipes, boxes and a lamp over the door.
  patch(w, near, [0.2, 10.6, 0.02, 1.3], look("concrete", [0.1, 0.16, 0.4]), 0.03);
  signOn(w, near, [4, 5.1, 0.14, 1.22], 0.05, "bright", [0.08, 0.12, 0.28]);
  pipes(w, [[left - 0.2, 1.7, BAY.front], [left - 0.2, 1.7, BAY.front + 10.4]], 2, 0.09, PAINTS.steel(), [0, 1, 0]);
  airBox(w, near, [8.2, 1.4]);
  shine.push(wallLamp(w, near, [12.2, 2.26], [1, 0.86, 0.6], { long: 0.9, open: 0.9 }));

  // The wall behind it: grey cast stone, navy at its foot, with a great letter, a door,
  // gas bottles and pipes, and a wide band of orange cloth in frames on top.
  const wallAt = left + 6;
  const top = TIER.top;
  const long = front - TIER.step;
  const face = plane([wallAt, 0, TIER.step], [0, 1]);
  const bandAt = top - 2.5;
  holed(w, face, [0, long, y, bandAt], [[2.6, 5, y, y + 2.5]], cast, { deep: 0.7, side: PAINTS.shade(0.4) });
  patch(w, face, [5.2, long, y + 0.02, y + 0.7], look("concrete", [0.12, 0.15, 0.25]), 0.03);
  signOn(w, face, [6.6, 10.2, y + 0.5, y + 4], 0.04, "letter", [0.51, 0.505, 0.5]);
  const panels = 6;
  for (let index = 0; index < panels; index += 1) {
    const [from, to] = [(long * index) / panels + 0.1, (long * (index + 1)) / panels - 0.1];
    const isTorn = index === 2;
    const rows = [bandAt + 0.1, bandAt + 0.7, bandAt + 1.4, top - 0.16].map((v, row) => {
      return Array.from({ length: 6 }, (empty, step) => {
        let push = 0.16 + 0.1 * Math.sin(step * 1.9 + row * 1.3 + index) * (1 - row / 4);
        let lift = 0;
        if (isTorn && row === 0) {
          push = 0.9 - step * 0.1;
          lift = 0.5 - step * 0.06;
        }
        return face(from + ((to - from) * step) / 5, v + lift, push);
      });
    });
    w.skin(rows, look("cloth", [0.66, 0.19, 0.08]), { sharp: 0.2 });
    w.bar(face(from - 0.1, bandAt - 0.1, 0.2), face(from - 0.1, top, 0.2), 0.14, 0.14, PAINTS.dark());
  }
  patch(w, face, [0, long, bandAt, top], PAINTS.shade());
  lump(w, face, [0, long, bandAt - 0.24, bandAt], 0, 0.4, PAINTS.shade());
  lump(w, face, [0, long, top - 0.12, top + 0.1], 0, 0.36, PAINTS.dark());
  for (const [u, count] of [[0.4, 4], [14.6, 3], [17, 4]]) {
    for (let index = 0; index < count; index += 1) {
      barrel(w, face(u + index * 0.44, y, 0.5), 0.2, 1.6, PAINTS.yellow());
    }
  }
  pipes(w, [face(0.2, bandAt - 0.6, 0.2), face(long - 5, bandAt - 0.6, 0.2)], 2, 0.09, PAINTS.steel(), [0, 1, 0]);
  shine.push(wallLamp(w, face, [3.8, y + 2.7], [1, 0.86, 0.6], { long: 1.4, open: 1 }));
  shine.push(wallLamp(w, face, [12.4, y + 3.1], [0.9, 0.95, 1], { long: 1.8, open: 1 }));
  // White ducts hook over it at its end, among ivy.
  for (const u of [16.4, 17.8, 19.2]) {
    w.pipe([face(u, y + 1.4, 0.3), face(u, top + 0.7, 0.3), face(u, top + 1.1, -0.2), face(u, top + 1.1, -2.6)], 0.26, PAINTS.white(), [6, 8, 12][w.detail]);
  }
  ivy(w, face(long - 0.2, top + 0.2, 0.3), face(11, top + 0.2, 0.3), 2.4, [-1, 0, 0], PAINTS.leaf(), 34, 0.8);
  // Its end over the City, and its side beside the way to the Hangar.
  const south = plane([wallAt, 0, front], [1, 0]);
  patch(w, south, [0, right - wallAt, y, top], cast);
  for (const u of [2, 6, 10]) {
    pane(w, south, [u, u + 2.2, y + 2.4, y + 4.2]);
  }
  patch(w, plane([right, 0, front], [0, -1]), [0, long, y, top], PAINTS.shade());
  buildTerrace(w, cast);
  // The deck on top: rails, low boxes with pipes, ducts and a mast.
  slab(w, wallAt, right, TIER.step, front, top, look("deck", [0.42, 0.42, 0.43]));
  w.railing([[right, top, TIER.step + 0.2], [wallAt + 0.3, top, TIER.step + 0.2], [wallAt + 0.3, top, front - 0.2], [right, top, front - 0.2]], PAINTS.steel(), { high: 1.1, step: 2.4, bars: 2 });
  for (let index = 0; index < 5; index += 1) {
    const z = TIER.step + 2 + index * 4.1;
    const high = 0.8 + 1.4 * chanceAt(index, 1, 71);
    w.box([wallAt + 4 + 2 * chanceAt(index, 2, 71), top + high / 2, z], [3.4 + 2 * chanceAt(index, 3, 71), high, 2.8], [PAINTS.dark(), PAINTS.steel(), PAINTS.shade(), PAINTS.black()][index % 4], "bottom");
    if (index % 3 === 1) {
      crate(w, [wallAt + 1.7, top, z + 1], [1.2, 0.9, 1.6], [PAINTS.orange(), PAINTS.white(), PAINTS.blue()][Math.floor(index / 3)], 0.1);
    }
  }
  pipes(w, [[wallAt + 2.4, top + 0.3, TIER.step + 0.6], [wallAt + 2.4, top + 0.3, front - 8]], 3, 0.16, PAINTS.steel(), [1, 0, 0]);
  w.truss([wallAt + 9, top, 19], [wallAt + 9, top + 9, 19], { wide: 0.7, high: 0.7, bay: 1.1, thick: 0.08, strut: 0.045, look: PAINTS.redSteel() });
  shine.push([wallAt + 9, top + 9.4, 19, 2.4, 1, 0.24, 0.14, -0.8]);
  // A cage of orange steel with a work place in it, tables and boxes on the walkway.
  const cage = [left + 4.4, 26.4];
  for (const x of [-1.5, 1.5]) {
    for (const z of [-2.2, 0, 2.2]) {
      w.bar([cage[0] + x, y, cage[1] + z], [cage[0] + x, y + 2.7, cage[1] + z], 0.12, 0.12, PAINTS.rail());
    }
  }
  for (const v of [0.9, 2.7]) {
    for (const x of [-1.5, 1.5]) {
      w.bar([cage[0] + x, y + v, cage[1] - 2.2], [cage[0] + x, y + v, cage[1] + 2.2], 0.1, 0.1, PAINTS.rail());
    }
    for (const z of [-2.2, 2.2]) {
      w.bar([cage[0] - 1.5, y + v, cage[1] + z], [cage[0] + 1.5, y + v, cage[1] + z], 0.1, 0.1, PAINTS.rail());
    }
  }
  patch(w, plane([cage[0] - 1.5, y, cage[1] - 2.2], [0, 1]), [0, 4.4, 0.02, 2.7], look("net", [0.4, 0.4, 0.42]));
  table(w, [cage[0], y, cage[1]], [0.9, 0.95, 2.6], PAINTS.steel(), 0);
  crate(w, [cage[0] + 0.2, y + 0.98, cage[1] + 0.5], [0.5, 0.4, 0.7], PAINTS.dark(), 0.2);
  for (const [z, tint, size] of [[3, PAINTS.dark(), 1.5], [5.2, PAINTS.blue(), 1.1], [9.4, PAINTS.white(), 1], [19.6, PAINTS.redSteel(), 1.2], [31.4, PAINTS.dark(), 1.4]]) {
    crate(w, [left + 3.2, y, z], [1.1, 0.8 * size, 1.3 * size], tint, 0.05 * z);
  }
  // The south wall under this level, over the City.
  holed(w, plane([left, 0, front], [1, 0]), [0, right - left, 0, y], [[3, 5.4, 0.5, 1.9], [7, 9.4, 0.5, 1.9], [11, 13.4, 0.5, 1.9]], cast, { deep: 0.4, side: PAINTS.shade() });
  w.railing([[left, y, front - 0.1], [right, y, front - 0.1]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  return shine;
}

// The walls in the north of the Courtyard: the way to the Hangar in the east, and a
// block of cast stone in the west, which the bridge joins.
export function buildNorthSides(w) {
  const shine = [];
  const { back, right, left } = COURT;
  const cast = PAINTS.concrete();
  // The east wall with the wide way to the Hangar, under the end of the bridge.
  const east = plane([right, 0, back - 6.4], [0, 1]);
  const whole = -4 - back + 6.4;
  const door = [OPEN_WAY.back + 0.1 - back + 6.4, OPEN_WAY.front - 0.1 - back + 6.4];
  const high = BRIDGE.top - 0.8;
  holed(w, east, [0, whole, 0, 8.4], [[...door, 0, high]], cast, { deep: 0.9, side: PAINTS.shade(0.5) });
  for (const [one, two] of [[door[0] - 0.7, door[0]], [door[1], door[1] + 0.7]]) {
    lump(w, east, [one, two, 0, high], 0, 0.36, PAINTS.shade());
    lump(w, east, [one, two, 0.02, 0.9], 0.36, 0.4, look("concrete", [0.12, 0.15, 0.25]));
  }
  shine.push(wallLamp(w, east, [door[0] - 2.4, 5], [1, 0.9, 0.7], { long: 2, open: 1 }));
  // The disc that points the way, and a great letter.
  signOn(w, east, [door[0] - 4.6, door[0] - 1.2, 1, 4.4], 0.05, "way", [0.42, 0.42, 0.43]);
  signOn(w, plane([right, 0, -4.6], [0, 1]), [0.1, 2.9, 0.4, 3.2], 0.06, "letter", [0.4, 0.4, 0.4]);
  pipes(w, [east(1, 5.4, 0.2), east(door[0] - 0.4, 5.4, 0.2)], 3, 0.11, PAINTS.steel(), [0, 1, 0]);
  crate(w, [right - 1.2, 0, -26.8], [1.5, 1.3, 1.8], PAINTS.blue(), 0.04);
  crate(w, [right - 1.1, 0, -24.9], [1.3, 0.9, 1.3], PAINTS.white(), 0.2);
  crate(w, [right - 1.3, 0, -29.4], [1.7, 1.5, 2.4], PAINTS.orange(), 0);
  barrel(w, [right - 0.8, 0, -23.4], 0.34, 1, PAINTS.yellow());
  barrel(w, [right - 1.5, 0, -23.6], 0.34, 1, PAINTS.yellow());
  // The upper deck goes on from the bridge to the roofs on both sides.
  slab(w, BRIDGE.right + 6, right + 0.2, BRIDGE.back, BRIDGE.front, BRIDGE.top, look("deck", [0.36, 0.36, 0.38]));
  for (const z of [BRIDGE.back, BRIDGE.front]) {
    w.box([(BRIDGE.right + 5 + right) / 2, BRIDGE.top - 0.34, z], [right - BRIDGE.right - 5, 0.7, 0.4], PAINTS.shade());
    w.railing([[BRIDGE.right + 5, BRIDGE.top, z], [right, BRIDGE.top, z]], PAINTS.rail(), { high: 1.15, step: 2.4 });
  }
  slab(w, BRIDGE.right + 5, right, BRIDGE.back, BRIDGE.front, BRIDGE.top - 0.7, PAINTS.shade(0.35));
  // The western block: two storeys, a garage door, windows, and a roof with tanks.
  const [one, two, from, to] = [left - 3, BRIDGE.left - 5, -23, -8.6];
  const tall = 9.6;
  w.box([(one + two) / 2, tall / 2, (from + to) / 2], [two - one, tall, to - from], cast, "bottom");
  w.box([(one + two) / 2, tall + 0.2, (from + to) / 2], [two - one + 0.8, 0.4, to - from + 0.8], PAINTS.dark());
  const south = plane([one, 0, to], [1, 0]);
  lump(w, south, [5, 10.4, 0, 3.4], 0, 0.1, PAINTS.orange());
  lump(w, south, [4.7, 10.7, 3.4, 3.7], 0, 0.4, PAINTS.dark());
  signOn(w, south, [7.1, 8.5, 1.1, 2.5], 0.12, "number", [0.5, 0.2, 0.08]);
  shine.push(wallLamp(w, south, [7.7, 3.9], [1, 0.84, 0.6], { long: 1.6, open: 1 }));
  for (const u of [1.6, 5.4, 9.2, 13]) {
    pane(w, south, [u, u + 1.8, 6.5, 8.2]);
  }
  const face = plane([two, 0, to], [0, -1]);
  for (const u of [2, 6.2, 10.4]) {
    pane(w, face, [u, u + 2, 7, 8.6]);
  }
  airBox(w, south, [12.4, 4.6]);
  pipes(w, [south(0.6, 0, 0.16), south(0.6, tall, 0.16)], 2, 0.1, PAINTS.steel(), [1, 0, 0]);
  barrel(w, [one + 4, tall + 0.4, from + 5], 1.6, 3, PAINTS.steel());
  barrel(w, [one + 8.4, tall + 0.4, from + 5], 1.6, 3, PAINTS.white());
  w.truss([two - 2.4, tall + 0.4, to - 2.4], [two - 2.4, tall + 10, to - 2.4], { wide: 0.9, high: 0.9, bay: 1.2, thick: 0.09, strut: 0.05, look: PAINTS.redSteel() });
  shine.push([two - 2.4, tall + 10.4, to - 2.4, 2.4, 1, 0.24, 0.14, -0.8]);
  return shine;
}
