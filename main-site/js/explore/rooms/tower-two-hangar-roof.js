// Explore: what hangs under the roof of the Hangar in the Tower of Destiny 2: thick yellow
// ribs from side to side, pipes that bend down in the north-west, a lattice crane with its
// hook, wrapped ducts along the pillars, two long red cloths, loads, and a few small lamps.
import { HANGAR } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, look, pipes, rope, sail } from "./tower-two-parts.js";
import { DARK, GREY, IN, YELLOW, bentBeam, onHangarLevel, wrappedDuct } from "./tower-two-hangar-parts.js";

const { left, right, back, front, top } = HANGAR;

// A thick rib from the west wall to the east wall, flat in its middle and low at its ends.
function rib(w, z, thick) {
  const steps = [8, 12, 20][w.detail];
  const rows = [];
  for (let index = 0; index <= steps; index += 1) {
    const share = index / steps;
    const x = left + 0.3 + (right - left - 0.6) * share;
    const y = 13.6 + 4.6 * Math.max(Math.sin(share * Math.PI), 0) ** 0.62;
    rows.push([[x, y - thick, z - 0.42], [x, y - thick, z + 0.42], [x, y + thick, z + 0.42], [x, y + thick, z - 0.42]]);
  }
  w.skin(rows, look("steel", [0.42, 0.36, 0.19], IN), { isRound: true, sharp: 0.8 });
}

// A yellow hook on its chain, below a place.
function hook(w, [x, y, z], long) {
  w.bar([x, y, z], [x, y - long, z], 0.07, 0.07, PAINTS.black(IN));
  w.box([x, y - long - 0.3, z], [0.5, 0.7, 0.34], YELLOW);
  w.bar([x, y - long - 0.6, z], [x, y - long - 1, z], 0.12, 0.12, DARK);
  w.bar([x, y - long - 1, z], [x + 0.34, y - long - 1.1, z], 0.12, 0.12, DARK);
  w.bar([x + 0.34, y - long - 1.1, z], [x + 0.36, y - long - 0.8, z], 0.12, 0.12, DARK);
}

// Everything under the roof.
export const buildHangarFrame = onHangarLevel((w) => {
  const shine = [];
  for (const z of [-28.4, -23, -17.6, -12, -6.4, 1, 8.4]) {
    rib(w, z, 0.42);
  }
  // Pipes come from the middle of the roof, bend down in an S and run on along the west.
  for (let index = 0; index < 4; index += 1) {
    const z = -54 + index * 4.6;
    const y = 14.6 + index * 0.5;
    bentBeam(w, [[107 - index * 1.4, 19.6, z + 2.4], [96.6 - index, 19.3, z + 1], [92 - index * 1.2, y, z], [80.6 + index * 0.9, y, z], [79 + index * 0.9, y, z + 5], [79 + index * 0.9, y, -31]], 0.36, YELLOW);
  }
  // Long dark trusses, and a yellow lattice crane that spans the hall in the north.
  const bay = [8, 4.4, 3.2][w.detail];
  const sides = ["left right", "left right bottom", "left right bottom"][w.detail];
  for (const x of [84, 98, 112, 126]) {
    w.truss([x, top - 1.8, -28], [x, top - 1.8, front - 4], { wide: 0.8, high: 1.4, bay, sides, thick: 0.15, strut: 0.09, look: DARK });
  }
  for (const [from, to] of [[[92, 17.7, -33.6], [right - 1, 17.7, -33.6]], [[97, 17.4, 11.6], [right - 1, 17.4, 11.6]]]) {
    w.truss(from, to, { wide: 1.8, high: 1, bay: [4, 2, 1.6][w.detail], thick: 0.2, strut: 0.11, look: YELLOW });
    w.box([from[0] + 9, 16.8, from[2]], [2.6, 0.8, 2.4], YELLOW);
    hook(w, [from[0] + 9, 16.4, from[2]], 2.4);
    // A walk of grating beside it, with rails.
    w.box([(from[0] + to[0]) / 2, 17.2, from[2] + 1.7], [to[0] - from[0], 0.1, 1.4], PAINTS.grate(IN));
    w.railing([[from[0], 17.2, from[2] + 2.4], [to[0], 17.2, from[2] + 2.4]], YELLOW, { high: 1, step: 3, bars: 2 });
  }
  // Wrapped ducts round the two pillars and along the west side.
  wrappedDuct(w, [[84.6, 9.6, -34.8], [86.2, 9.4, -31], [83.6, 9.6, -27.4], [83, 11.4, -20], [83.6, 11.4, -9.6]], 0.86);
  wrappedDuct(w, [[77.2, 8.2, -5.8], [84.4, 8.2, -7], [86.4, 8, -3.4], [84.2, 7.8, 0.6], [79, 7.8, 1.4]], 0.92);
  wrappedDuct(w, [[86.6, 11.2, -10], [86.6, 11.6, 0], [82.4, 11.8, 5], [82.4, 11.8, front - 4]], 0.7, look("steel", [0.6, 0.57, 0.54], IN));
  // Bronze and grey pipes run beside them.
  const bronze = look("brass", [0.42, 0.29, 0.13], IN);
  pipes(w, [[80.4, 13, -30], [80.4, 13, -8], [84.8, 13, -3], [84.8, 13, front - 2]], 3, 0.22, bronze, [1, 0, 0]);
  pipes(w, [[right - 1.4, 13, back + 6], [right - 1.4, 13, front - 6]], 3, 0.24, GREY, [0, 1, 0]);
  for (const x of [89.4, 118]) {
    w.pipe([[x, 18.2, front - 5], [x, 18.2, -29]], 0.26, bronze, [5, 7, 10][w.detail]);
  }
  // Two long red cloths, and thin cables with small things on them.
  const red = look("cloth", [0.76, 0.1, 0.1], 0.3);
  sail(w, [[84.6, 14.4, -56], [85.6, 14.2, -55.4], [92.6, 19.2, -47.6], [91.6, 19.4, -48.2]], 1.6, red);
  sail(w, [[87.4, 13.6, -53.6], [88.8, 13.4, -53], [96.6, 19, -45.4], [95.2, 19.2, -46]], 1.8, red);
  const black = PAINTS.black(IN);
  for (const [from, to, sag] of [[[80, 14.6, -28], [131, 14.8, -20], 2.6], [[82, 14, -16], [132, 14.6, -9], 2.4], [[84, 15, -6], [116, 17, 2], 1.8], [[83, 14, 12], [106, 17, 4], 2]]) {
    rope(w, from, to, sag, black, { thick: 0.06, things: [5, 9, 13][w.detail], work(place, index) {
      const size = 0.7 + 0.5 * chanceAt(index, sag, 401);
      w.box([place[0], place[1] - size / 2 - 0.1, place[2]], [0.2, size, 0.2], [DARK, look("cloth", [0.34, 0.06, 0.08], IN)][index % 2], "top");
    } });
  }
  // A white crate with a red stripe by the south door, and a yellow one in the north-west.
  for (const [at, size, paint] of [[[90.8, 11.4, 10.6], [3.6, 1.7, 1.8], look("steel", [0.74, 0.74, 0.76], 0.3)], [[86.6, 10.8, -50.4], [4.4, 0.9, 1.5], look("wood", [0.5, 0.34, 0.18], 0.2)]]) {
    w.box(at, size, paint);
    w.box([at[0], at[1] + size[1] / 2 + 0.12, at[2]], [size[0] + 0.1, 0.24, size[2] + 0.1], look("hazard", [0.7, 0.56, 0.12], 0.2));
    for (const side of [-1, 1]) {
      w.quad([at[0] - 1.2, at[1] - 0.1, at[2] + side * (size[2] / 2 + 0.03)], [at[0] + 0.9, at[1] - 0.1, at[2] + side * (size[2] / 2 + 0.03)], [at[0] + 1.2, at[1] + 0.3, at[2] + side * (size[2] / 2 + 0.03)], [at[0] - 0.9, at[1] + 0.3, at[2] + side * (size[2] / 2 + 0.03)], look("barrier", [0.66, 0.12, 0.1], 0.2));
      w.bar([at[0] + side * size[0] * 0.44, at[1] + size[1] / 2, at[2]], [at[0], 17.6, at[2]], 0.06, 0.06, black);
    }
  }
  // Small lamps, most of them white and in rows, a few blue.
  const cold = [0.82, 0.88, 1];
  for (let index = 0; index < [14, 20, 28][w.detail]; index += 1) {
    const x = [101, 105, 116, 129][index % 4] + chanceAt(index, 3, 211);
    const z = 14 - 5.2 * Math.floor(index / 2) + chanceAt(index, 4, 211);
    let colour = cold;
    if (index % 5 === 2) {
      colour = [0.34, 0.42, 1];
    }
    w.box([x, 19, z], [0.34, 0.14, 0.7], look("lamp", colour, 0.95));
    shine.push([x, 18.8, z, 1.7, ...colour, 0.7]);
  }
  for (let index = 0; index < 12; index += 1) {
    // Warm points along the pipes in the west.
    const place = add([81, 12.6, -29], [0, 0, 1], index * 4);
    w.box(place, [0.16, 0.2, 0.16], look("lamp", [1, 0.6, 0.26], 0.9));
    shine.push([place[0], place[1] - 0.2, place[2], 1, 1, 0.6, 0.26, 0.7]);
  }
  return shine;
});
