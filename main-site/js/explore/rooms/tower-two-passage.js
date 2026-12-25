// Explore: the rooms between the Courtyard and the Hangar in the Tower of Destiny 2: a
// dark passage round two blocks, with lockers, a rack of Redjacks, and the round table
// of light where the Vanguard meet. The bays along it are in tower-two-lifts.js.
import { HANGAR, LINK, LINK_BLOCKS, NET_PIT, TABLE } from "./tower-two-plan.js";
import { add } from "./spacewalk-welder.js";
import { PAINTS, barrel, ceilingLamp, crate, flatRing, girder, holed, look, lump, patch, pipes, plane, rack, rope, roundWall, sign, signOn, slab, table, wallLamp } from "./tower-two-parts.js";

const WALL = look("concrete", [0.38, 0.4, 0.45], 0.06);
const DARK = look("panel", [0.26, 0.25, 0.28], 0.04);
const LINED = look("steel", [0.3, 0.31, 0.36], 0.05);

// One white Redjack on its hook, seen from the way it looks.
function frame(w, at, way, seed) {
  const white = look("steel", [0.74, 0.75, 0.78], 0.1);
  const red = PAINTS.rail(0.1);
  const side = [-way[2], 0, way[0]];
  w.within(at, side, [0, 1, 0], way, () => {
    w.box([0, 1.94, 0.02], [0.2, 0.24, 0.26], white);
    w.box([0, 1.96, 0.16], [0.12, 0.05, 0.03], look("lamp", [0.5, 0.86, 1], 0.7));
    w.box([0, 1.52, 0], [0.46, 0.42, 0.28], white);
    w.box([0, 1.54, 0.15], [0.2, 0.2, 0.04], red);
    w.box([0, 1.2, 0], [0.22, 0.24, 0.18], PAINTS.black(0.1));
    w.box([0, 1.04, 0], [0.34, 0.16, 0.24], white);
    for (const arm of [-1, 1]) {
      w.box([arm * 0.32, 1.66, 0], [0.18, 0.2, 0.22], white);
      w.bar([arm * 0.34, 1.6, 0], [arm * 0.38, 1.24, 0.04], 0.09, 0.09, PAINTS.black(0.1));
      w.bar([arm * 0.38, 1.24, 0.04], [arm * 0.36, 0.84, 0.1], 0.11, 0.11, white, { hasEnds: true });
      w.bar([arm * 0.12, 0.98, 0], [arm * 0.15, 0.58, 0.06], 0.15, 0.16, white, { hasEnds: true });
      w.bar([arm * 0.15, 0.58, 0.06], [arm * 0.16, 0.12, -0.04], 0.12, 0.14, white, { hasEnds: true });
      w.box([arm * 0.16, 0.06, 0.05], [0.13, 0.1, 0.3], PAINTS.black(0.1));
      if (seed % 3 === arm + 1) {
        w.box([arm * 0.15, 0.6, 0.1], [0.17, 0.12, 0.12], PAINTS.yellow(0.1));
      }
    }
  });
}

// The shell of the rooms: floors, walls, blocks, ceiling and doors.
export function buildPassage(w) {
  const shine = [];
  const { left, right, back, front, top } = LINK;
  const deck = look("deck", [0.34, 0.35, 0.4], 0.06);
  slab(w, left, NET_PIT.left, back, front, 0, deck);
  slab(w, NET_PIT.right, HANGAR.left, back, front, 0, deck);
  slab(w, NET_PIT.left, NET_PIT.right, back, NET_PIT.back, 0, deck);
  slab(w, NET_PIT.left, NET_PIT.right, NET_PIT.front, front, 0, deck);
  slab(w, left, right, back, front, top, look("concrete", [0.2, 0.2, 0.24], 0.02));
  // Blue cloth lies on the floor before the lockers, plates and gratings elsewhere.
  slab(w, 32, 41, -24, -15, 0.03, look("quilt", [0.05, 0.1, 0.4], 0.06));
  const deep = front - back;
  const wide = right - left;
  const north = plane([left, 0, back], [1, 0]);
  const south = plane([right, 0, front], [-1, 0]);
  // It stands at the inner end of the doorway in the wall of the Courtyard.
  const west = plane([left + 0.9, 0, front], [0, -1]);
  const east = plane([right, 0, back], [0, 1]);
  patch(w, north, [0, wide, 0, top], WALL);
  patch(w, south, [0, wide, 0, top], WALL);
  holed(w, west, [0, deep, 0, top], [[0.8, 9.4, 0, 4]], WALL);
  holed(w, east, [0, deep, 0, top], [[27, 32, 0, 4.2]], WALL, { deep: -0.6 });
  for (const [on, long, count] of [[north, wide, 8], [south, wide, 8], [west, deep, 0], [east, deep, 4]]) {
    for (let index = 0; index < count; index += 1) {
      const u = (long * (index + 0.5)) / count;
      // None in the door, and none before the wall of light in the lounge.
      if ((on === east && u > 25) || (on === north && Math.abs(left + u - TABLE.x) < 5)) {
        continue;
      }
      lump(w, on, [u - 0.3, u + 0.3, 0, top], 0, 0.5, LINED);
      w.bar(on(u, top - 1.6, 0.4), on(u, top, 2), 0.3, 0.3, LINED);
    }
  }
  for (const [boxLeft, boxRight, boxBack, boxFront] of LINK_BLOCKS) {
    const sides = [[plane([boxLeft, 0, boxFront], [1, 0]), boxRight - boxLeft], [plane([boxRight, 0, boxBack], [-1, 0]), boxRight - boxLeft], [plane([boxRight, 0, boxFront], [0, -1]), boxFront - boxBack], [plane([boxLeft, 0, boxBack], [0, 1]), boxFront - boxBack]];
    sides.forEach(([on, long], index) => {
      if (index === 0 && boxFront >= front) {
        return;
      }
      patch(w, on, [0, long, 0, top], DARK);
      lump(w, on, [0, long, 0, 0.3], 0, 0.1, PAINTS.black(0.05));
      lump(w, on, [0, long, 3.2, 3.5], 0, 0.16, PAINTS.rail(0.06));
      const posts = Math.round(long / 5);
      for (let post = 0; post <= posts; post += 1) {
        const u = Math.min(Math.max((long * post) / posts, 0.2), long - 0.2);
        lump(w, on, [u - 0.2, u + 0.2, 0, top], 0, 0.3, LINED);
      }
    });
  }
  // The door frames, with stripes and lamps.
  for (const [on, from, to, high] of [[west, 0.8, 9.4, 4], [east, 27, 32, 4.2]]) {
    lump(w, on, [from - 0.4, from, 0, high + 0.4], 0, 0.3, PAINTS.yellow(0.2));
    lump(w, on, [to, to + 0.4, 0, high + 0.4], 0, 0.3, PAINTS.yellow(0.2));
    lump(w, on, [from, to, high, high + 0.4], 0, 0.3, look("hazard", [0.7, 0.56, 0.12], 0.2));
    shine.push(wallLamp(w, on, [(from + to) / 2, high + 0.8], [0.7, 0.84, 1], { long: 1.8 }));
  }
  // Beams, ducts and cables under the ceiling.
  for (let index = 0; index < 9; index += 1) {
    const x = left + 2.4 + index * 5;
    girder(w, [x, top - 0.3, back], [x, top - 0.3, front], 0.46, LINED);
  }
  pipes(w, [[left, top - 0.9, -32.6], [right, top - 0.9, -32.6]], 2, 0.26, PAINTS.steel(0.06), [0, 0, 0.8]);
  pipes(w, [[36, top - 0.9, front], [36, top - 0.9, back]], 3, 0.12, PAINTS.steel(0.06), [0.4, 0, 0]);
  rope(w, [32, top - 0.5, -8], [40, top - 0.5, -20], 0.9, PAINTS.black(0.05), { thick: 0.05 });
  for (const [x, z, colour] of [[35.6, -10, [0.6, 0.76, 1]], [35.6, -20, [0.6, 0.76, 1]], [35.6, -29, [0.6, 0.76, 1]], [70, -30, [1, 0.8, 0.56]], [64, -31, [0.6, 0.76, 1]]]) {
    shine.push(ceilingLamp(w, [x, top - 0.56, z], [2.2, 0.24], colour));
  }
  signOn(w, west, [14, 16.4, 1.2, 3.6], 0.05, "vanguard", [0.12, 0.16, 0.3], 0.1);
  return shine;
}

// What stands in them: lockers, the Redjacks, the lounge with the table.
export function buildPassageThings(w) {
  const shine = [];
  // Lockers with numbers, back to back along the first block.
  for (let index = 0; index < 5; index += 1) {
    const z = -8.6 - index * 1.9;
    w.box([40.9, 1.3, z], [0.9, 2.6, 1.84], look("steel", [0.3, 0.34, 0.42], 0.08), "bottom");
    for (const level of [0.14, 1.36]) {
      w.box([40.42, level + 0.58, z - 0.22], [0.06, 1.12, 1.2], look("steel", [0.38, 0.43, 0.52], 0.08));
      w.box([40.42, level + 0.58, z + 0.62], [0.06, 1.1, 0.34], look("steel", [0.6, 0.64, 0.7], 0.08));
      w.box([40.38, level + 0.8, z + 0.62], [0.04, 0.24, 0.26], [PAINTS.rail(0.1), PAINTS.blue(0.1)][index % 2]);
      w.box([40.38, level + 0.94, z - 0.6], [0.03, 0.14, 0.1], PAINTS.white(0.1));
    }
  }
  // The rack of Redjacks on a yellow board.
  const count = [4, 6, 6][w.detail];
  w.box([38, 0.2, -24.6], [5.6, 0.12, 1.4], PAINTS.yellow(0.08));
  for (const [x, z] of [[35, -25.4], [41, -25.4], [35, -23.8], [41, -23.8]]) {
    w.bar([x, 0, z], [x, 2.6, z], 0.08, 0.08, PAINTS.blue(0.08));
  }
  for (const z of [-25.4, -23.8]) {
    w.bar([35, 2.5, z], [41, 2.5, z], 0.08, 0.08, PAINTS.blue(0.08));
  }
  w.bar([35, 0.1, -25.4], [41, 2.5, -25.4], 0.05, 0.05, PAINTS.blue(0.08));
  w.bar([41, 0.1, -25.4], [35, 2.5, -25.4], 0.05, 0.05, PAINTS.blue(0.08));
  for (let index = 0; index < count; index += 1) {
    const x = 35.7 + (index * 4.8) / (count - 1);
    w.bar([x, 2.5, -25.4], [x, 2.36, -24.4], 0.05, 0.05, PAINTS.black(0.08));
    frame(w, [x, 0.3, -24.4], [0, 0, 1], index);
  }
  shine.push([38, 2.7, -23.4, 4, 0.5, 0.7, 1, 0.3]);
  // Work benches, barrels and a big old engine beside them.
  rack(w, [31, 0, -33], [1, 0], [3, 2.4], 9, 0.1);
  for (const [x, z] of [[39.6, -29.4], [40.6, -30.2], [39.4, -31]]) {
    barrel(w, [x, 0, z], 0.4, 1.1, PAINTS.blue(0.08));
  }
  w.turned([45, 1.5, -35.6], [0, 0, 1], [[0, 1.4], [0.7, 1.4], [0.8, 1.1], [1.2, 1.1], [1.3, 0.5], [1.5, 0.4], [1.52, 0.02]], [12, 18, 28][w.detail], PAINTS.dark(0.08));
  // The lounge: a round dais with the table of light, a bench round it, and seats.
  const { x, z } = TABLE;
  const round = Math.PI * 2;
  const sides = [24, 36, 56][w.detail];
  w.turned([x, 0, z], [0, 1, 0], [[0, 0.5], [0.06, 0.24], [0.7, 0.2], [0.74, 0.6]], 16, PAINTS.white(0.1));
  flatRing(w, [x, 0.82, z], 0.02, 1.78, 0, round, sides, look("lamp", [0.3, 0.62, 0.72], 0.4));
  roundWall(w, [x, z], [[1.78, 0.82], [1.86, 0.82], [1.86, 0.76], [0.6, 0.74]], 0, round, sides, look("steel", [0.66, 0.72, 0.76], 0.1), { sharp: 0.8 });
  sign(w, [[x - 1.24, 0.84, z + 1.24], [x + 1.24, 0.84, z + 1.24], [x + 1.24, 0.84, z - 1.24], [x - 1.24, 0.84, z - 1.24]], "table", [0.32, 0.62, 0.72], 0.3);
  shine.push([x, 1, z, 7, 0.36, 0.86, 1, 0.5]);
  roundWall(w, [x, z], [[3.6, 0], [3.6, 0.44], [4.4, 0.44], [4.5, 1], [4.7, 1], [4.7, 0]], Math.PI * 1.02, Math.PI * 1.98, sides, look("cloth", [0.24, 0.27, 0.33], 0.08), { sharp: 0.7 });
  roundWall(w, [x, z], [[4, 4.8], [4.16, 4.8], [4.16, 4.94], [4, 4.94], [4, 4.8]], 0, round, sides, PAINTS.steel(0.08), { sharp: 0.8 });
  for (const turn of [0.3, 1.2, 2]) {
    // Shell-shaped seats on one leg.
    const way = [Math.cos(turn), 0, Math.sin(turn)];
    const at = add([x, 0, z], way, 3.3);
    w.turned(at, [0, 1, 0], [[0, 0.34], [0.04, 0.06], [0.42, 0.06]], 10, PAINTS.steel(0.1));
    const seat = look("cloth", [0.32, 0.38, 0.42], 0.1);
    w.within(add(at, [0, 0.44, 0]), [-way[2], 0, way[0]], [0, 1, 0], way, () => {
      w.skin([[0.02, 0, 0], [0.3, 0.02, 0], [0.46, 0.2, 0.06], [0.5, 0.62, 0.2]].map(([far, y, lean]) => {
        const row = [];
        for (let step = 0; step <= 8; step += 1) {
          const angle = (step / 8) * Math.PI;
          row.push([Math.cos(angle) * far, y * (0.6 + 0.4 * Math.sin(angle)), Math.sin(angle) * far * 0.9 + lean]);
        }
        return row;
      }), seat, { sharp: 0.3 });
      w.box([0, 0, -0.14], [0.8, 0.08, 0.44], seat);
    });
  }
  crate(w, [x - 3.4, 0, z + 1.4], [0.9, 0.7, 0.7], PAINTS.white(0.1), 0.4);
  // Behind the bench a wall of pink light with a cut stone drawn on it, and by its side
  // a bar with round stools.
  const back = plane([LINK.left, 0, LINK.back], [1, 0]);
  const at = x - LINK.left;
  lump(w, back, [at - 4.4, at + 4.4, 0.8, 4.7], 0, 0.3, PAINTS.dark(0.05));
  patch(w, back, [at - 4.2, at + 4.2, 1, 4.5], look("lamp", [0.9, 0.24, 0.5], 0.34), 0.32);
  const drawn = look("lamp", [1, 0.8, 0.9], 0.6);
  for (const [one, two] of [[[-1, 3.7], [1, 3.7]], [[-1, 3.7], [-1.5, 3]], [[1, 3.7], [1.5, 3]], [[-1.5, 3], [0, 1.4]], [[1.5, 3], [0, 1.4]], [[-1.5, 3], [1.5, 3]], [[-0.6, 3], [0, 1.4]], [[0.6, 3], [0, 1.4]], [[-0.6, 3], [0, 3.7]], [[0.6, 3], [0, 3.7]]]) {
    w.bar(back(at + one[0], one[1], 0.36), back(at + two[0], two[1], 0.36), 0.07, 0.07, drawn);
  }
  lump(w, back, [at - 0.03, at + 0.03, 1, 1.3], 0.32, 0.36, PAINTS.dark(0.05));
  shine.push([...back(at, 2.8, 1), 9, 1, 0.24, 0.55, 0.22]);
  slab(w, 48.4, 58.8, -35.8, -25.2, 0.025, look("studs", [0.2, 0.2, 0.23], 0.05));
  const white = look("steel", [0.76, 0.74, 0.76], 0.08);
  w.box([57.8, 0.52, -28.6], [0.7, 1.04, 4.4], white, "bottom");
  w.box([57.7, 1.08, -28.6], [1, 0.1, 4.7], white);
  w.box([57.42, 0.96, -28.6], [0.04, 0.06, 4.2], look("lamp", [1, 0.3, 0.6], 0.9));
  for (let index = 0; index < 4; index += 1) {
    const place = [56.6, 0, -30.2 + index * 1.06];
    w.turned(place, [0, 1, 0], [[0, 0.24], [0.04, 0.05], [0.66, 0.05], [0.68, 0.24], [0.78, 0.24], [0.79, 0.01]], [8, 12, 16][w.detail], white);
  }
  // The letter of this level on the wall by the lift.
  signOn(w, plane([48.2, 0, -4], [0, -1]), [8.4, 10.8, 1.8, 4.2], 0.05, "letter", [0.42, 0.41, 0.38], 0.05);
  for (let index = 0; index < 7; index += 1) {
    // Sparks of blue light run through the cables over the lounge.
    shine.push([x - 3 + index, 4.2 + 0.24 * (index % 3), z - 2.6, 0.7, 0.5, 0.95, 1, -0.8]);
  }
  rope(w, [x - 3.6, 4.6, z - 2.6], [x + 3.6, 4.6, z - 2.6], 0.7, PAINTS.black(0.06), { thick: 0.05 });
  // Loads on the way to the Hangar.
  for (const [boxX, boxZ, paint, turn] of [[73.2, -26.4, PAINTS.steel(0.1), 0], [72.8, -29, PAINTS.blue(0.1), 0.1], [60.4, -26.2, PAINTS.dark(0.1), 0]]) {
    crate(w, [boxX, 0, boxZ], [1.6, 1.1, 1.3], paint, turn);
  }
  return shine;
}
