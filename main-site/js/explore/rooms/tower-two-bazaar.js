// Explore: the open part of the Bazaar in the Tower of Destiny 2: the brown street with its
// kerbs, the tables under the orange sail over the City, the garden with its hedges and
// lawn, and Ikora's round place at the end of it.
import { BAZAAR, GARDEN, GATE, IKORA, LANE, LEVELS, ROAD, SEATS, TERRACE } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, crossRail, fern, flatRing, girder, look, lump, patch, plane, roundWall, sign, slab, table } from "./tower-two-parts.js";
import { GREEN_LEAVES, shrub, tree } from "./tower-two-tree.js";
import { HUES, clothLine, flowers, hedge, longLantern, mast, pans, pot } from "./tower-two-bazaar-parts.js";

const STREET = LEVELS.bazaar;
const LAWN = LEVELS.lawn;
const DECK = STREET + 0.12;
const OLIVE_LEAVES = [[0.42, 0.5, 0.44], [0.5, 0.57, 0.5], [0.34, 0.42, 0.36], [0.46, 0.52, 0.42]];

// Two pale lines side by side along the street, a little higher than what they part.
function doubleKerb(w, [left, right], z) {
  for (const aside of [-0.17, 0.17]) {
    w.box([(left + right) / 2, STREET + 0.03, z + aside], [right - left, 0.06, 0.2], HUES.kerb(), "bottom");
  }
}

// The street from the portal to the gatehouse, with rugs, drains, and the long edge that
// holds all of it up on the side of the City.
export function buildSquare(w) {
  const { left, right, back, front, end } = BAZAAR;
  const pavement = HUES.pavement();
  slab(w, left, right, ROAD.back, ROAD.front, STREET, HUES.road());
  slab(w, left, right, back, ROAD.back, STREET, pavement);
  slab(w, left, right, ROAD.front, front, STREET, pavement);
  doubleKerb(w, [left, right], ROAD.back);
  doubleKerb(w, [left, right], ROAD.front);
  // A pale kerb with a red foot along the garden and the tables, but for the way between.
  for (const [from, to] of [[left, GARDEN.way[0]], [GARDEN.way[1], right]]) {
    w.box([(from + to) / 2, STREET + 0.07, front - 0.1], [to - from, 0.14, 0.4], HUES.kerb(), "bottom");
    w.box([(from + to) / 2, STREET + 0.03, front - 0.36], [to - from, 0.05, 0.14], look("lime", [0.56, 0.2, 0.14]), "bottom");
  }
  // Rugs in red and cream before the ramen shop, long drains, and lids of steel.
  for (const [x, z, wide, long, turn] of [[-89.6, -21.6, 6.4, 3.4, 0.03], [-94.6, -24, 4, 2, -0.05]]) {
    w.within([x, STREET + 0.016, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0, 0], [wide, 0.03, long], look("lime", [0.5, 0.14, 0.11]), "bottom");
      w.box([0, 0.012, 0], [wide - 0.3, 0.03, long - 0.3], look("rug", [0.55, 0.32, 0.28]), "bottom");
    });
  }
  for (const [x, z] of [[-117.4, -23.7], [-104.4, -16.2], [-86, -16.2]]) {
    w.box([x, STREET + 0.01, z], [2.2, 0.02, 0.5], PAINTS.grate(), "bottom");
  }
  for (const x of [-102, -99]) {
    w.turned([x, STREET, -24], [0, 1, 0], [[0, 0.56], [0.03, 0.54], [0.031, 0.44], [0.032, 0.01]], [12, 18, 28][w.detail], PAINTS.dark());
  }
  // Pots with flowers along the houses.
  pot(w, [SEATS.right + 0.7, STREET, SEATS.front + 0.9], 0.62, 3);
  pot(w, [-84.6, STREET, back + 1], 0.5, 4);
  // What holds the tables up: a long edge of cast stone with struts, down to the wall.
  const south = plane([TERRACE.left, 0, end], [1, 0]);
  patch(w, south, [0, TERRACE.right + 1.6 - TERRACE.left, LEVELS.ikora, DECK], PAINTS.concrete());
  lump(w, south, [0, TERRACE.right + 1.6 - TERRACE.left, STREET - 0.7, STREET - 0.1], 0, 0.4, PAINTS.cast());
  for (const x of [-94, -88, -82]) {
    girder(w, [x, STREET - 0.8, end - 0.1], [x, STREET - 7, end - 5], 0.6, PAINTS.dark());
  }
  return [];
}

// One low table with a cloth, cushions round it, and things to eat on it.
function lowTable(w, [x, z], turn, seed) {
  const tints = [[0.62, 0.16, 0.12], [0.18, 0.3, 0.5], [0.66, 0.4, 0.14], [0.36, 0.42, 0.4]];
  w.within([x, DECK, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, 0.02, 0], [3.4, 0.04, 2.4], look("rug", [0.56, 0.14, 0.1]), "bottom");
    table(w, [0, 0.03, 0], [1.9, 0.52, 0.9], PAINTS.wood());
    w.box([0, 0.57, 0], [0.8, 0.02, 0.96], look("cloth", tints[seed % 4]), "bottom");
    for (let thing = 0; thing < [3, 5, 6][w.detail]; thing += 1) {
      const size = 0.07 + 0.07 * chanceAt(thing, seed, 11);
      w.turned([-0.78 + thing * 0.3, 0.58, 0.5 * (chanceAt(thing, seed, 12) - 0.5)], [0, 1, 0], [[0, size * 0.7], [size, size * 1.2], [size * 2 * chanceAt(thing, seed, 13) + size, size * 0.4], [size * 3, 0.01]], 7, look("mosaic", [[0.7, 0.66, 0.58], [0.5, 0.26, 0.16], [0.26, 0.4, 0.44]][thing % 3]));
    }
    for (const [aside, side] of [[-0.6, -1], [0.5, -1], [-0.4, 1], [0.7, 1]]) {
      w.box([aside, 0.14, side * 0.86], [0.62, 0.2, 0.56], look("cloth", tints[(seed + Math.round(aside * 10) + 9) % 4]), "bottom");
    }
  });
}

// The tables between the portal and the garden: a wooden deck over the City with stoves,
// pots and rugs under a great orange sail, and lines of cloth from a mast.
export function buildTables(w) {
  const shine = [];
  const { left, right, back, front } = TERRACE;
  const boards = look("wood", [0.4, 0.29, 0.22]);
  slab(w, left, right + 1.6, back + 0.2, front, DECK, boards);
  w.box([left, DECK - 0.1, (back + front) / 2], [0.3, 0.3, front - back], HUES.kerb(), "bottom");
  w.box([(left + right) / 2, DECK + 0.06, front - 0.2], [right - left, 0.24, 0.5], HUES.kerb(), "bottom");
  crossRail(w, [[left + 0.2, DECK + 0.16, front - 0.2], [right, DECK + 0.16, front - 0.2]], PAINTS.black(), { each: 2 });
  lowTable(w, [-84.2, -8.2], 0.12, 1);
  lowTable(w, [-85.4, -2.6], -0.2, 2);
  lowTable(w, [-92.6, -2.2], 0.3, 3);
  seatRow(w);
  // Stoves of black steel with pots of copper, crates and sacks round them.
  for (const [x, z, turn] of [[-94.4, -10.4, 0.1], [-89.4, -10.8, -0.06], [-95, -5.8, 1.5]]) {
    w.within([x, DECK, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0.46, 0], [2.3, 0.92, 0.9], PAINTS.dark(), "bottom");
      w.box([0, 0.94, 0], [2.4, 0.06, 1], PAINTS.steel());
      for (const shift of [-0.76, 0, 0.76]) {
        w.turned([shift, 0.97, 0], [0, 1, 0], [[0, 0.24], [0.26, 0.3], [0.3, 0.3], [0.34, 0.03]], [8, 11, 16][w.detail], look("brass", [0.52, 0.3, 0.18]));
      }
    });
    shine.push([x, DECK + 0.7, z, 1, 1, 0.42, 0.16, 0.3]);
  }
  for (const [x, z, paint, turn] of [[-81.6, -11.4, PAINTS.wood(), 0.1], [-82, -10, PAINTS.blue(), 0.3], [-81.4, -5.4, PAINTS.rail(), 0], [-96, 0.6, PAINTS.wood(), 0.2]]) {
    crate(w, [x, DECK, z], [1.1, 0.7, 0.9], paint, turn);
    crate(w, [x + 0.1, DECK + 0.7, z], [0.7, 0.4, 0.6], PAINTS.wood(), turn + 0.4);
  }
  barrel(w, [-81.4, DECK, -7.4], 0.4, 1.05, PAINTS.steel());
  for (const [x, z, seed] of [[-95.8, -12, 1], [-82.6, 1, 2], [-90.4, 1.2, 3]]) {
    pot(w, [x, DECK, z], 0.44, seed);
    shrub(w, [x, DECK + 0.3, z], 2, seed + 10);
  }
  // The orange sail reaches from high on the great wall to the poles at the street.
  const [wallNorth, wallSouth] = [[right + 0.7, 7.6, back - 1.6], [right + 0.9, 7, -1.4]];
  const [poleNorth, poleSouth] = [[left + 0.4, 2.1, back + 0.6], [left + 1.6, 1.7, -0.6]];
  const ridge = [-88.2, 4.7, -7.4];
  const orange = HUES.orange();
  // It is one cloth that a pole pushes up in its middle.
  const steps = [6, 9, 14][w.detail];
  w.skin(Array.from({ length: steps + 1 }, (empty, row) => {
    const down = row / steps;
    return Array.from({ length: steps + 1 }, (none, column) => {
      const across = column / steps;
      const lift = Math.max(0, 1 - Math.max(Math.abs(across - 0.5), Math.abs(down - 0.5)) * 2) ** 1.35;
      return [0, 1, 2].map((axis) => {
        const upper = wallNorth[axis] + (poleNorth[axis] - wallNorth[axis]) * across;
        const lower = wallSouth[axis] + (poleSouth[axis] - wallSouth[axis]) * across;
        const place = upper + (lower - upper) * down;
        const middle = (wallNorth[axis] + poleNorth[axis] + poleSouth[axis] + wallSouth[axis]) / 4;
        // Its edges curve inwards between the corners.
        const drawn = 0.09 * ((Math.abs(across - 0.5) * 2) ** 3 * Math.sin(down * Math.PI) + (Math.abs(down - 0.5) * 2) ** 3 * Math.sin(across * Math.PI));
        return place + (middle - place) * drawn + (ridge[axis] - middle) * lift;
      });
    });
  }), orange, { sharp: 0.2 });
  w.bar([ridge[0], DECK, ridge[2]], [ridge[0], ridge[1] + 0.4, ridge[2]], 0.12, 0.12, PAINTS.black());
  for (const [pole, high] of [[poleNorth, 6], [poleSouth, 5.6]]) {
    w.turned([pole[0], DECK, pole[2]], [0, 1, 0], [[0, 0.1], [high, 0.06]], [6, 8, 10][w.detail], PAINTS.black());
  }
  // Cloths along its edges, and a mast with lines to all sides and lanterns on it.
  clothLine(w, wallNorth, poleNorth, 0.3, 4, { long: 0.9, tints: [[0.13, 0.12, 0.13], [0.5, 0.12, 0.1], [0.62, 0.24, 0.1]] });
  clothLine(w, poleNorth, poleSouth, 0.4, 5, { long: 0.8 });
  const foot = [-98.6, STREET, -4.6];
  mast(w, foot, 5.4, [[right + 1, 1.6, 1.6], [-90, 0.4, front - 0.3], [-104.6, -0.8, 0.6], [poleNorth[0], 2, poleNorth[2]]], 7);
  for (const [side, colour, size, high] of [[-0.42, [1, 0.24, 0.24], [0.4, 1.4], 3.6], [0.4, [1, 0.3, 0.26], [0.38, 1.1], 2.8]]) {
    shine.push(longLantern(w, [foot[0] + side, STREET + high, foot[2]], colour, size, 0.3));
    w.bar([foot[0], STREET + high + 0.36, foot[2]], [foot[0] + side, STREET + high + 0.36, foot[2]], 0.04, 0.04, PAINTS.black());
  }
  pans(w, [foot[0], STREET + 4.4, foot[2] + 0.3], [0, 1], 4, 3, 1);
  return shine;
}

// Tables of dark steel with stools near the great wall.
function seatRow(w) {
  for (const [x, z] of [[-91, -7], [-88, -4.8]]) {
    w.box([x, DECK + 0.72, z], [2, 0.07, 0.8], PAINTS.dark());
    w.box([x, DECK + 0.35, z], [0.14, 0.7, 0.14], PAINTS.black(), "top bottom");
    for (const [aside, side] of [[-0.6, -0.9], [0.6, -0.9], [-0.6, 0.9], [0.6, 0.9]]) {
      w.turned([x + aside, DECK, z + side], [0, 1, 0], [[0, 0.18], [0.03, 0.04], [0.42, 0.04], [0.44, 0.2], [0.5, 0.2], [0.51, 0.01]], [6, 8, 12][w.detail], PAINTS.steel());
    }
  }
}

// A slanted way for carts beside the lawn, with silver rails on both sides.
function cartWay(w, [left, right], [back, front]) {
  const paint = look("steel", [0.58, 0.6, 0.64]);
  w.quad([left, LAWN + 0.02, front], [right, LAWN + 0.02, front], [right, STREET, back], [left, STREET, back], PAINTS.cast(), [[left, front], [right, front], [right, back], [left, back]]);
  for (const x of [left, right]) {
    for (const high of [0.55, 1]) {
      w.bar([x, STREET + high, back - 0.8], [x, LAWN + high, front + 0.6], 0.06, 0.06, paint, { hasEnds: true });
    }
    for (let index = 0; index <= 4; index += 1) {
      const share = index / 4;
      const foot = [x, STREET + (LAWN - STREET) * share, back + (front - back) * share];
      w.bar(foot, add(foot, [0, 1, 0]), 0.06, 0.06, paint);
    }
  }
}

// The garden: two high clipped hedges beside a pale way, an old green tree on the left and
// a silver one on the right, and behind them the lawn with its round stepping stones.
export function buildBazaarGarden(w) {
  const { left, right, back, front, way } = GARDEN;
  const pale = look("road", [0.62, 0.62, 0.64]);
  const [middle, bedFront] = [(way[0] + way[1]) / 2, -6.6];
  slab(w, way[0], way[1], back - 0.2, bedFront, STREET + 0.02, pale);
  // The ground beside the way, and the bank down to the lawn.
  const earth = look("lawn", [0.24, 0.24, 0.13]);
  slab(w, left, way[0], back, bedFront, STREET + 0.01, earth);
  slab(w, way[1], right, back, bedFront, STREET + 0.01, earth);
  w.quad([left, LAWN, -4], [right, LAWN, -4], [right, STREET + 0.01, bedFront], [left, STREET + 0.01, bedFront], earth, [[left, -4], [right, -4], [right, bedFront], [left, bedFront]]);
  slab(w, left, right, -4, front, LAWN, look("lawn", [0.22, 0.29, 0.12]));
  w.quad([middle - 1.3, LAWN + 0.03, -3.6], [middle + 1.3, LAWN + 0.03, -3.6], [middle + 1.9, STREET + 0.03, bedFront], [middle - 1.9, STREET + 0.03, bedFront], pale, [[0, 0], [2.6, 0], [3.2, 3], [-0.6, 3]]);
  // Beds with a white and red kerb, cut slantwise where the way begins.
  for (const [from, to, side] of [[left + 0.4, way[0] - 0.4, 1], [way[1] + 0.4, right - 0.8, -1]]) {
    hedge(w, [from + 0.5, to - 0.5], [back + 0.7, back + 3], STREET, 1.15, Math.round(-from), 1);
    let edge = to - 1.5;
    if (side < 0) {
      edge = from + 1.5;
    }
    hedge(w, [edge - 1, edge + 1], [back + 2.6, bedFront - 0.4], STREET, 1.3, Math.round(-to), 1);
    // A low round pot of flowers stands higher, in the middle of the bed.
    const at = [(from + to) / 2 - side * 0.4, STREET, back + 4.4];
    w.turned(at, [0, 1, 0], [[0, 1.5], [0.7, 1.7], [0.86, 1.7], [0.87, 0.02]], [12, 18, 28][w.detail], HUES.hedge(0.4));
    flowers(w, add(at, [0, 0.9, 0]), [2.6, 2.6], 4, [0.86, 0.5, 0.08]);
    flowers(w, add(at, [0, 0.86, 0]), [3, 2.4], 9, [0.78, 0.14, 0.08]);
    fern(w, add(at, [0, 0.86, 0]), 1.3, HUES.ivy(), 21 + side);
    w.box([(from + to) / 2, STREET + 0.09, back + 0.22], [to - from, 0.2, 0.18], HUES.kerb(), "bottom");
    let inner = to + 0.2;
    if (side < 0) {
      inner = from - 0.2;
    }
    w.box([inner, STREET + 0.09, (back + bedFront) / 2], [0.2, 0.2, bedFront - back], HUES.kerb(), "bottom");
    w.box([inner + side * -0.2, STREET + 0.05, (back + bedFront) / 2], [0.14, 0.12, bedFront - back], look("lime", [0.6, 0.2, 0.14]), "bottom");
  }
  tree(w, [way[1] + 3.6, STREET + 0.5, back + 4.2], 5.6, 5, { colours: GREEN_LEAVES, thick: 0.26, wide: 3, share: 1.1, open: 1 });
  tree(w, [way[0] - 4, STREET + 0.5, back + 4.4], 7.4, 8, { colours: OLIVE_LEAVES, thick: 0.24, wide: 2.9, share: 1.1, lean: 0.5 });
  cartWay(w, [left + 1.2, left + 3], [bedFront + 0.6, -0.6]);
  cartWay(w, [right - 2.6, right - 0.8], [bedFront + 0.6, -0.6]);
  // Round stones lead over the grass.
  for (let index = 0; index < 7; index += 1) {
    const z = -2.6 + index * 1.5;
    const x = middle + (IKORA.x - middle) * (index / 7) + 0.34 * Math.sin(index * 2.1);
    w.turned([x, LAWN, z], [0, 1, 0], [[0, 0.56], [0.04, 0.54], [0.041, 0.01]], [9, 14, 20][w.detail], look("paving", [0.6, 0.58, 0.52]));
  }
  // Slim dark shrubs stand on both sides of the round place, and low ones along the edge.
  for (const [x, z, tall, seed] of [[left + 3.4, 6.6, 3.8, 1], [right - 4.4, 6.8, 3.4, 2], [left + 1.4, 3.4, 2.2, 3], [right - 1.4, 3.8, 2.4, 4], [right - 1.2, 7, 1.8, 5], [left + 1, 7.4, 2, 6]]) {
    shrub(w, [x, LAWN, z], tall, seed + 40, { hasTub: seed < 3, colours: [[0.2, 0.32, 0.2], [0.26, 0.38, 0.2], [0.16, 0.26, 0.17]] });
  }
  // The edge over the City, with a rail on both sides of the round place.
  // Its top stays a little under the round floor, or the two would flicker.
  w.box([(left + right) / 2, LAWN - 0.425, front + 0.1], [right - left, 0.9, 0.5], PAINTS.concrete());
  slab(w, left, right, BAZAAR.end, front, LAWN - 0.8, PAINTS.shade());
  for (const [from, to] of [[left + 0.2, IKORA.x - 4], [IKORA.x + 4, right]]) {
    crossRail(w, [[from, LAWN + 0.06, front], [to, LAWN + 0.06, front]], PAINTS.black(), { each: 2 });
  }
  crossRail(w, [[right, LAWN + 0.04, front], [right, LAWN + 0.04, BAZAAR.end]], PAINTS.black(), { each: 2 });
  w.quad([right, LAWN - 0.8, front], [right, LAWN - 0.8, bedFront], [right, STREET + 0.1, bedFront], [right, LAWN + 0.05, front], PAINTS.cast());
  return [];
}

// Ikora's place: a round balcony over the City with a dark red rug, under a low curved
// arbour of dark fretwork on slim posts, with red cloths tied up at both its ends.
export function buildIkora(w) {
  const shine = [];
  const { x, z, radius } = IKORA;
  const steps = [24, 36, 56][w.detail];
  const round = Math.PI * 2;
  const floor = LAWN + 0.05;
  const pale = look("road", [0.66, 0.63, 0.58]);
  flatRing(w, [x, floor, z], 0.02, radius, 0, round, steps, pale);
  roundWall(w, [x, z], [[radius, floor], [radius, floor - 0.6], [radius - 0.8, floor - 1.2], [0.1, floor - 1.3]], 0, round, steps, PAINTS.concrete(), { sharp: 0.9 });
  // Only a round piece under the rug would show through it, so the ring lines stay outside.
  flatRing(w, [x, floor + 0.03, z], 5.1, 5.24, 0, round, steps, PAINTS.shade());
  const half = 4.4;
  sign(w, [[x - half, floor + 0.06, z + half], [x + half, floor + 0.06, z + half], [x + half, floor + 0.06, z - half], [x - half, floor + 0.06, z - half]], "rug", [0.66, 0.63, 0.58]);
  // The arbour stands on the side of the City. Its roof is a flat ring of slim ribs between
  // two friezes.
  const wood = look("wood", [0.3, 0.2, 0.16]);
  const frieze = look("bazaarFretwork", [0.3, 0.2, 0.16]);
  const [from, to] = [0.02, Math.PI - 0.02];
  const top = floor + 3.3;
  const arc = Math.max(12, Math.round(steps * 0.6));
  for (const far of [radius - 0.5, radius - 1.8]) {
    const rows = [top - 0.02, top + 0.5].map((y) => {
      return Array.from({ length: arc + 1 }, (empty, index) => {
        const angle = from + ((to - from) * index) / arc;
        return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
      });
    });
    w.skin(rows, frieze, { sharp: 0.2 });
    for (const level of [top - 0.06, top + 0.52]) {
      roundWall(w, [x, z], [[far - 0.07, level], [far + 0.07, level], [far + 0.07, level + 0.1], [far - 0.07, level + 0.1], [far - 0.07, level]], from, to, arc, wood, { sharp: 0.9 });
    }
  }
  const ribs = [10, 18, 28][w.detail];
  for (let index = 0; index <= ribs; index += 1) {
    const angle = from + ((to - from) * index) / ribs;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    w.bar(add([x, top + 0.68, z], way, radius - 2.2), add([x, top + 0.68, z], way, radius - 0.1), 0.08, 0.1, wood, { hasEnds: true });
  }
  for (let index = 0; index <= 4; index += 1) {
    const angle = from + 0.04 + ((to - from - 0.08) * index) / 4;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const side = [-way[2], 0, way[0]];
    const foot = add([x, floor, z], way, radius - 0.5);
    w.turned(foot, [0, 1, 0], [[0, 0.17], [0.24, 0.16], [0.28, 0.08], [2.5, 0.075], [2.6, 0.13], [2.7, 0.08], [3.3, 0.09]], [7, 9, 12][w.detail], wood);
    // Round brackets on both sides of each post.
    for (const turn of [-1, 1]) {
      if ((index === 0 && turn < 0) || (index === 4 && turn > 0)) {
        continue;
      }
      w.bar(add(foot, [0, 2.55, 0]), add(add(foot, side, turn * 0.42), [0, 3.02, 0]), 0.07, 0.08, wood);
      w.bar(add(add(foot, side, turn * 0.42), [0, 3.02, 0]), add(add(foot, side, turn * 0.86), [0, 3.24, 0]), 0.07, 0.08, wood);
    }
  }
  // A rail over the edge, and low benches with red seats along it.
  const places = [];
  for (let index = 0; index <= 14; index += 1) {
    const angle = -0.35 + ((Math.PI + 0.7) * index) / 14;
    places.push([x + Math.cos(angle) * (radius - 0.16), floor, z + Math.sin(angle) * (radius - 0.16)]);
  }
  w.railing(places, PAINTS.black(), { high: 1.05, step: 1.5, bars: 3 });
  for (let index = 1; index < 9; index += 2) {
    const angle = from + ((to - from) * index) / 9 + 0.17;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const at = add([x, floor + 0.2, z], way, radius - 1.1);
    const side = [-way[2], 0, way[0]];
    w.bar(add(at, side, -0.9), add(at, side, 0.9), 0.56, 0.38, wood, { hasEnds: true });
    w.bar(add(add(at, side, -0.8), [0, 0.24, 0]), add(add(at, side, 0.8), [0, 0.24, 0]), 0.48, 0.1, look("cloth", [0.56, 0.1, 0.12]), { hasEnds: true });
  }
  // The red cloths: wide at the frieze, drawn together at the post, loose below.
  const red = look("cloth", [0.78, 0.17, 0.16]);
  for (const [angle, inwards] of [[from + 0.04, 1], [to - 0.04, -1]]) {
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const side = [-way[2] * inwards, 0, way[0] * inwards];
    const foot = add([x, 0, z], way, radius - 0.5);
    w.skin([[top, 0, 1.5], [top - 0.7, 0, 1], [top - 1.4, 0.02, 0.3], [top - 1.9, -0.05, 0.42], [top - 2.4, -0.1, 0.5]].map(([y, start, end]) => {
      return [0, 1, 2, 3, 4].map((step) => {
        const share = step / 4;
        return add(add(add(foot, [0, y - 0.1 * Math.sin(share * Math.PI), 0]), side, start + (end - start) * share), way, -0.14 - 0.1 * (step % 2));
      });
    }), red, { sharp: 0.2 });
  }
  return shine;
}

// The poles and lamps along the street, whose lamps are off by day.
export function buildStreetThings(w) {
  const [north, south] = [BAZAAR.back + 0.9, BAZAAR.front - 0.8];
  for (const [x, z, high] of [[-96.8, ROAD.back - 0.7, 7.4], [-105.2, north, 7], [-119, south, 6]]) {
    w.turned([x, STREET, z], [0, 1, 0], [[0, 0.24], [1, 0.22], [1.1, 0.1], [high, 0.07]], [6, 8, 12][w.detail], PAINTS.steel());
    w.bar([x, STREET + high - 0.7, z], [x + 1.4, STREET + high - 0.7, z], 0.06, 0.06, PAINTS.steel());
    w.box([x + 1.2, STREET + high - 0.86, z], [0.7, 0.16, 0.24], PAINTS.dark());
    for (const level of [high - 1.6, high - 2.3]) {
      w.turned([x + 0.24, STREET + level, z], [0, 1, 0], [[0, 0.02], [0.02, 0.14], [0.4, 0.14], [0.44, 0.02]], 8, PAINTS.white());
    }
  }
  // Long thin lines over the street, from the houses to the gatehouse and to the poles.
  for (const [from, to, sag] of [[[-105.2, 3.6, north], [GATE.right, 3.8, -16], 0.7], [[-96.8, 4, ROAD.back - 0.7], [LANE.left + 3, 3.2, -17], 0.6]]) {
    w.bar(from, add(from, add(to, from, -1), 0.5).map((value, axis) => {
      return value - sag * [0, 1, 0][axis];
    }), 0.03, 0.03, PAINTS.black());
    w.bar(add(from, add(to, from, -1), 0.5).map((value, axis) => {
      return value - sag * [0, 1, 0][axis];
    }), to, 0.03, 0.03, PAINTS.black());
  }
  return [];
}
