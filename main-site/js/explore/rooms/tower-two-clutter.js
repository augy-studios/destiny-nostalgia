// Explore: what lies about in the Tower of Destiny 2: gas bottles, cables, lockers and
// air ducts in the Courtyard.
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, look, sail } from "./tower-two-parts.js";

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
