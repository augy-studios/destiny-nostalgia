// Explore: what lies about in the Tower of Destiny 2: gas bottles, cables, lockers and
// air ducts in the Courtyard, racks and a shrine in the Hangar, crates in the Annex, and
// machines on the way between them.
import { ANNEX, HANGAR, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, girder, lantern, look, lump, patch, pipes, plane, rope, sail, signOn, slab, table } from "./tower-two-parts.js";

// A row of tall gas bottles, tied to a frame.
function bottles(w, [x, y, z], [wayX, wayZ], count, paints) {
  for (let index = 0; index < count; index += 1) {
    const at = [x + wayX * index * 0.36, y, z + wayZ * index * 0.36];
    w.turned(at, [0, 1, 0], [[0, 0.15], [1.2, 0.15], [1.36, 0.07], [1.46, 0.07], [1.47, 0.01]], [6, 9, 12][w.detail], paints[index % paints.length]);
  }
  const long = (count - 1) * 0.36;
  w.box([x + (wayX * long) / 2 - wayZ * 0.2, y + 0.8, z + (wayZ * long) / 2 + wayX * 0.2], [Math.abs(wayX) * long + 0.1, 0.08, Math.abs(wayZ) * long + 0.1], PAINTS.dark(paints[0].open));
}

// A case of ribbed steel with drawers, and tools on top of it.
function drawers(w, [x, y, z], turn, paint, seed) {
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, 0.55, 0], [1.8, 1, 0.8], paint, "bottom");
    w.box([0, 1.08, 0], [1.9, 0.08, 0.9], PAINTS.dark(paint.open));
    for (let index = 0; index < [2, 4, 5][w.detail]; index += 1) {
      w.box([0, 0.2 + index * 0.19, 0.42], [1.6, 0.05, 0.05], PAINTS.dark(paint.open));
    }
    for (let index = 0; index < 4; index += 1) {
      const colour = [PAINTS.rail(paint.open), PAINTS.steel(paint.open), PAINTS.wood(paint.open), PAINTS.blue(paint.open)][(index + seed) % 4];
      const high = 0.1 + 0.3 * chanceAt(index, seed, 341);
      w.box([-0.7 + index * 0.44, 1.12 + high / 2, 0.24 * (chanceAt(index, seed, 342) - 0.5)], [0.3, high, 0.3], colour, "bottom");
    }
  });
}

// A thick cable that lies on the floor in bends.
function cable(w, places, y, paint, thick = 0.05) {
  w.pipe(places.map(([x, z]) => {
    return [x, y + thick, z];
  }), thick, paint, [4, 5, 7][w.detail]);
}

// The Courtyard: cables, bottles, lockers, a bent white duct, sacks and a sheet.
export function buildCourtClutter(w) {
  const black = PAINTS.black();
  const teal = look("steel", [0.2, 0.32, 0.38]);
  // A cage of orange posts with bottles and barrels in the north.
  for (const [x, z] of [[-9.6, -26.8], [-9.6, -23.4], [-3, -23.4], [-3, -26.8]]) {
    w.bar([x, 0, z], [x, 2.8, z], 0.16, 0.16, PAINTS.orange());
  }
  for (const [from, to] of [[[-9.6, -23.4], [-3, -23.4]], [[-9.6, -26.8], [-9.6, -23.4]], [[-3, -26.8], [-3, -23.4]], [[-9.6, -26.8], [-3, -26.8]]]) {
    w.bar([from[0], 2.72, from[1]], [to[0], 2.72, to[1]], 0.14, 0.14, PAINTS.orange());
  }
  w.quad([-9.6, 0.1, -26.8], [-9.6, 0.1, -23.4], [-9.6, 2.7, -23.4], [-9.6, 2.7, -26.8], look("net", [0.3, 0.3, 0.32]));
  bottles(w, [-8.8, 0, -26.2], [1, 0], 8, [teal, PAINTS.steel(), teal]);
  for (const [x, z] of [[-8.6, -24.6], [-7.7, -24.9], [-6.9, -24.4], [-4.2, -25.8]]) {
    barrel(w, [x, 0, z], 0.4, 1.1, teal);
  }
  cable(w, [[-6, -23.6], [-5.4, -21], [-7.4, -19.6], [-6.6, -17.4], [-2.8, -16.8], [-1.6, -14]], 0, black, 0.07);
  cable(w, [[12.4, -23], [11.6, -20.4], [13.4, -18.8], [12.6, -15.2], [9.4, -14.4]], 0, black, 0.06);
  cable(w, [[21.4, -4.6], [18.4, -5.2], [17.2, -3], [14.4, -3.2], [13.4, -0.8]], 0, black, 0.05);
  // Steel lockers and a bent white duct beside the bridge.
  for (const [index, z] of [-26.6, -25.4, -24.2].entries()) {
    w.box([17.6, 1.05, z], [1, 2.1, 1.1], [PAINTS.steel(), PAINTS.dark(), PAINTS.steel()][index], "bottom");
    w.box([17.08, 1.5, z + 0.3], [0.05, 0.3, 0.06], black);
  }
  w.pipe([[20.4, 3.4, -27.6], [20.4, 1.5, -26.8], [20.4, 0.9, -25.6], [20.4, 0.9, -22.4]], 0.62, PAINTS.white(), [8, 12, 18][w.detail]);
  w.turned([20.4, 0.9, -22.5], [0, 0, 1], [[0, 0.62], [0.02, 0.74], [0.3, 0.74], [0.32, 0.5], [0.1, 0.02]], [8, 12, 18][w.detail], PAINTS.steel());
  drawers(w, [23.6, 0, -26.4], 0, PAINTS.dark(), 1);
  drawers(w, [26.2, 0, -26.2], 0.1, PAINTS.steel(), 2);
  // White sacks and an orange sheet with crates under it.
  for (let index = 0; index < 8; index += 1) {
    w.box([2.6 + (index % 4) * 0.8 + 0.3 * Math.floor(index / 4), 0.14 + Math.floor(index / 4) * 0.26, -26.4], [0.8, 0.26, 0.6], look("cloth", [0.64, 0.62, 0.58]), "bottom");
  }
  crate(w, [7.4, 0, -26], [1.8, 1.2, 1.2], PAINTS.blue(), 0.1);
  crate(w, [9.4, 0, -26.2], [1.3, 0.8, 1], PAINTS.wood(), -0.1);
  sail(w, [[6.2, 1.3, -26.8], [10.2, 1, -26.8], [10.4, 0.05, -25], [6, 0.05, -25]], -0.2, PAINTS.orange());
  // Red cones at the edge of the marks.
  for (const [x, z] of [[-12.4, -4.6], [9.6, -7.4], [20.6, 6.4]]) {
    w.box([x, 0.03, z], [0.42, 0.06, 0.42], black, "bottom");
    w.turned([x, 0.05, z], [0, 1, 0], [[0, 0.17], [0.3, 0.1], [0.62, 0.03]], 9, PAINTS.orange());
  }
  return [];
}

// The Hangar: racks, bottles, a banner, and the shrine with its red cloth and candles.
export function buildHangarClutter(w) {
  const shine = [];
  const open = 0.08;
  const { left, back } = HANGAR;
  bottles(w, [left + 0.7, 0, -20.4], [0, -1], 7, [PAINTS.orange(open), look("steel", [0.7, 0.5, 0.1], open), PAINTS.steel(open)]);
  drawers(w, [left + 1.2, 0, -26.4], -1.57, PAINTS.dark(open), 3);
  drawers(w, [left + 1.2, 0, -29], -1.6, PAINTS.steel(open), 4);
  // Shelves of slats with cases, as tall as two people.
  for (const [x, z, seed] of [[left + 1, -16.6, 1], [131.6, -48.4, 2], [131.6, -24.4, 3]]) {
    for (const side of [-1.5, 1.5]) {
      w.box([x, 1.5, z + side], [1, 3, 0.1], PAINTS.dark(open), "top bottom");
    }
    for (const [row, level] of [0.3, 1.2, 2.1, 3].entries()) {
      w.box([x, level, z], [1, 0.08, 3], PAINTS.steel(open));
      for (let index = 0; index < 3; index += 1) {
        const size = 0.4 + 0.3 * chanceAt(index, row, seed + 350);
        w.box([x, level + 0.04 + size / 2, z - 1 + index], [0.8, size, 0.7], [PAINTS.rail(open), PAINTS.blue(open), PAINTS.wood(open), PAINTS.steel(open), PAINTS.orange(open)][(index + row + seed) % 5], "bottom");
      }
    }
  }
  // The shrine: red cloth over crates and up the wall, with candles and a picture.
  const cloth = look("cloth", [0.3, 0.07, 0.06], 0.03);
  const shrine = -5;
  const place = (out, y, along) => {
    return [HANGAR.right - out, y, shrine + along];
  };
  for (const [size, out] of [[[1.8, 0.9, 5], 0.9], [[1, 1.5, 3.4], 0.5], [[0.8, 2, 1.6], 0.4]]) {
    w.box(place(out, size[1] / 2, 0), size, cloth, "bottom");
  }
  sail(w, [place(0.2, 4.6, -3.4), place(0.2, 5, 3.4), place(0.36, 1.7, 3), place(0.36, 1.7, -3)], 0.16, cloth);
  sail(w, [place(0.3, 3.4, -5), place(0.2, 4.6, -2.6), place(1.9, 0.05, -2.2), place(1.8, 0.05, -5)], 0.4, look("cloth", [0.26, 0.07, 0.14], 0.03));
  signOn(w, plane([HANGAR.right, 0, shrine - 2], [0, 1]), [1.55, 2.45, 2.06, 3], 1.1, "poster", [0.36, 0.34, 0.3], open);
  for (let index = 0; index < 18; index += 1) {
    const [step, side] = [index % 3, chanceAt(index, 1, 361) - 0.5];
    const at = place([1.66, 0.95, 0.75][step], [0.9, 1.5, 2][step], side * [4.6, 3, 1.4][step]);
    const high = 0.14 + 0.3 * chanceAt(index, 2, 361);
    w.box([at[0], at[1] + high / 2, at[2]], [0.07, high, 0.07], look("stone", [0.72, 0.62, 0.4], 0.3), "bottom");
    if (index % 2 === 0) {
      shine.push([at[0] - 0.05, at[1] + high + 0.06, at[2], 0.5, 1, 0.6, 0.24, 0.6]);
    }
  }
  // A dark banner on a beam, red rails, cables, and sheets of steel against the wall.
  signOn(w, plane([92, 0, -24.4], [1, 0]), [0, 1.6, 8.6, 12.4], 0, "orbit", [0.3, 0.27, 0.16], open);
  signOn(w, plane([93.6, 0, -24.5], [-1, 0]), [0, 1.6, 8.6, 12.4], 0, "orbit", [0.3, 0.27, 0.16], open);
  w.bar([92.8, 12.4, -24.45], [92.8, 16, -24.45], 0.06, 0.06, PAINTS.black(open));
  w.railing([[82.4, 0, -21.8], [82.4, 0, -14.4], [86.4, 0, -14.4]], look("steel", [0.6, 0.07, 0.1], open), { high: 1.15, step: 1.8, bars: 2 });
  const black = PAINTS.black(open);
  cable(w, [[left + 1.8, -23], [79.4, -23.8], [80.4, -26.4], [83.6, -26], [85, -29]], 0.02, black, 0.06);
  cable(w, [[130, -45], [127.4, -44], [126.6, -41.4], [123.8, -41]], 0.02, black, 0.06);
  for (const [index, z] of [back + 4, back + 5.6].entries()) {
    w.quad([left + 1.2 + index * 0.1, 0, z], [left + 1.2 + index * 0.1, 0, z + 2.6], [left + 0.5, 2.6, z + 2.6], [left + 0.5, 2.6, z], PAINTS.steel(open));
  }
  shine.push(lantern(w, [left + 1.4, 3.2, -28], [1, 0.62, 0.3], { wide: 0.26, high: 0.36 }));
  // Bronze ducts that bend under the walk in the west.
  pipes(w, [[left + 0.9, 5.6, -9], [left + 0.9, 5.6, -50]], 2, 0.3, look("steel", [0.5, 0.34, 0.16], open), [0, 0.7, 0]);
  return shine;
}

// The Annex: beams under its ceiling, a duct, sheds of ribbed steel, crates and tools.
export function buildAnnexClutter(w) {
  const shine = [];
  const open = 0.1;
  const floor = LEVELS.annex;
  const { left, right, back, front, low } = ANNEX;
  const pale = look("steel", [0.5, 0.47, 0.43], open);
  // Beams in both directions, with plates where they cross.
  const beams = [4, 6, 7][w.detail];
  for (let index = 0; index < beams; index += 1) {
    const x = left + 14 + (24 * index) / (beams - 1);
    girder(w, [x, low - 0.5, back + 8.6], [x, low - 0.5, front], 0.5, pale);
  }
  for (const z of [15.6, 21.4, 26]) {
    girder(w, [left + 12, low - 1, z], [right, low - 1, z], 0.36, pale);
  }
  w.pipe([[left + 12, low - 1.5, 27.6], [-112, low - 1.5, 27.6], [-110.6, low - 2.4, 27.8], [-104.6, low - 2.4, 27.8]], 0.3, PAINTS.steel(open), [7, 10, 14][w.detail]);
  // Crates with blue sheets in a rack, tins, and a shed with a shutter.
  const rackAt = [-129.6, floor, 27.8];
  for (const side of [-2.4, 0, 2.4]) {
    w.box([rackAt[0] + side, floor + 1.4, rackAt[2]], [0.12, 2.8, 1.1], PAINTS.dark(open), "top bottom");
  }
  for (const [row, level] of [0.2, 1.4, 2.6].entries()) {
    w.box([rackAt[0], floor + level, rackAt[2]], [4.9, 0.1, 1.2], PAINTS.dark(open));
    if (row < 2) {
      for (let index = 0; index < 4; index += 1) {
        crate(w, [rackAt[0] - 1.8 + index * 1.2, floor + level + 0.05, rackAt[2]], [1, 0.8, 0.9], [PAINTS.blue(open), PAINTS.steel(open), PAINTS.blue(open), PAINTS.rail(open)][(index + row) % 4], 0);
      }
    }
  }
  w.box([-122.6, floor + 1.3, 27.4], [3.4, 2.6, 2.4], look("container", [0.44, 0.42, 0.38], open), "bottom");
  patch(w, plane([-124, 0, 26.16], [-1, 0]), [-2.8, 0, floor + 0.3, floor + 2.2], look("shutter", [0.6, 0.58, 0.54], open));
  bottles(w, [-119.8, floor, 28.2], [1, 0], 5, [PAINTS.steel(open), PAINTS.orange(open)]);
  drawers(w, [-126.4, floor, 19.4], 0, PAINTS.dark(open), 6);
  crate(w, [-132.6, floor, 24], [1.4, 1, 1.6], PAINTS.steel(open), 0.1);
  crate(w, [-132.6, floor + 1, 24], [1, 0.6, 1.1], PAINTS.wood(open), -0.1);
  cable(w, [[-126, 20.2], [-125, 22.4], [-127.6, 24], [-126.4, 26.6]], floor, PAINTS.black(open), 0.05);
  cable(w, [[-121.6, 3], [-120.4, 5.4], [-122.6, 7.4], [-119.6, 9]], floor, PAINTS.black(open), 0.05);
  // Two tall tanks by the arches, and a steel plate with rivets on the wall.
  for (const x of [-133.6, -131.8]) {
    w.turned([x, floor, 15.4], [0, 1, 0], [[0, 0.8], [3.6, 0.8], [3.9, 0.6], [4, 0.02]], [8, 14, 20][w.detail], look("steel", [0.3, 0.31, 0.3], open));
  }
  lump(w, plane([right, 0, back], [0, 1]), [9, 15, floor + 1.6, floor + 5], 0, 0.14, look("studs", [0.44, 0.4, 0.36], open));
  return shine;
}

// The way to the Hangar: pumps, trolleys, bottles and cables in the dark.
export function buildLinkClutter(w) {
  const shine = [];
  const open = 0.04;
  drawers(w, [33.4, 0, -17.6], 1.57, PAINTS.dark(open), 7);
  drawers(w, [33.4, 0, -14.8], 1.57, look("steel", [0.3, 0.07, 0.06], open), 8);
  bottles(w, [31, 0, -12.6], [0, 1], 6, [PAINTS.dark(open), PAINTS.steel(open)]);
  for (const [x, z, paint] of [[36.8, -19, PAINTS.steel(open)], [37.6, -18.4, PAINTS.dark(open)], [37.2, -19.8, PAINTS.rail(open)]]) {
    barrel(w, [x, 0, z], 0.38, 1.05, paint);
  }
  cable(w, [[33.8, -13.4], [35.6, -12], [37, -13.6], [39.4, -12.6], [40.4, -9.8]], 0, PAINTS.black(open), 0.06);
  // A trolley with an engine part under a loose sheet.
  slab(w, 34.8, 37.4, -17, -15.6, 0.34, PAINTS.steel(open));
  for (const [x, z] of [[35.1, -16.8], [37.1, -16.8], [35.1, -15.8], [37.1, -15.8]]) {
    w.box([x, 0.16, z], [0.26, 0.3, 0.1], PAINTS.black(open));
  }
  w.turned([35, 0.86, -16.3], [1, 0, 0], [[0, 0.2], [0.1, 0.46], [1.4, 0.5], [1.5, 0.3], [2.1, 0.34], [2.2, 0.05]], [8, 12, 18][w.detail], PAINTS.steel(open));
  table(w, [44.6, 0, -9], [2.2, 0.86, 0.9], PAINTS.steel(open), 1.57);
  shine.push([44.6, 1.3, -9, 1.2, 0.5, 0.86, 1, 0.5]);
  for (const [from, to, sag] of [[[33, 4.8, -20], [41, 4.6, -12], 0.9], [[31, 4.6, -16], [40.6, 4.8, -22], 1.1]]) {
    rope(w, from, to, sag, PAINTS.black(open), { thick: 0.06 });
  }
  shine.push(add([33.3, 1.5, -16.2], [0, 0, 0]).concat([1.4, 1, 0.3, 0.16, 0.5]));
  return shine;
}
