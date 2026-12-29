// Explore: the east of the Bazaar in the Tower of Destiny 2: the great pale wall with its
// crest and banners, the dark rooms behind its leaning columns, the ivy portal at the
// start of the street, and the covered hall between that and the tunnel.
import { BAZAAR, LANE, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, crate, fern, girder, holed, ivy, lights, look, lump, patch, pipes, plane, sign, signOn, slab, stairs, crossRail } from "./tower-two-parts.js";
import { HUES, longLantern, pans, planter } from "./tower-two-bazaar-parts.js";
import { foldingGate, shutter } from "./tower-two-annex-parts.js";

const STREET = LEVELS.bazaar;
const RIGHT = BAZAAR.right;
const BEAM = 1.5;
const TOP = 21;

// Where the face of the great wall is at a height: it leans a little over the street.
function faceAt(y) {
  return RIGHT + 0.4 - Math.max(y - BEAM, 0) * 0.05;
}

// Something on the great wall from u (metres to the south from the north end) and v up.
function onWall(north) {
  return (u, v, d = 0) => {
    return [faceAt(v) - d, v, north + u];
  };
}

// The great wall over the portal and the tables, in tall pale panels between ribs.
export function buildLeaningWall(w) {
  const shine = [];
  const [north, south] = [-28, BAZAAR.end + 0.4];
  const wide = south - north;
  const on = onWall(north);
  const white = HUES.white();
  const cast = PAINTS.concrete();
  const portal = [LANE.back - north, LANE.front - north];
  // Its face: whole in the north, and from the beam upwards over the portal and the south.
  patch(w, on, [0, portal[0], STREET, TOP], white);
  patch(w, on, [portal[0], wide, BEAM + 1.2, TOP], white);
  w.quad([faceAt(TOP), TOP, north], [faceAt(TOP), TOP, south], [RIGHT + 7, TOP, south], [RIGHT + 7, TOP, north], PAINTS.shade());
  for (const z of [north, south]) {
    w.quad([RIGHT + 7, STREET - 2, z], [RIGHT + 7, TOP, z], [faceAt(TOP), TOP, z], [faceAt(STREET), STREET - 2, z], cast);
  }
  patch(w, plane([RIGHT + 7, 0, south], [0, -1]), [0, wide, BEAM, TOP], cast);
  // Ribs that lean out, thin seams between them, small vents high up.
  const ribs = 9;
  for (let index = 0; index <= ribs; index += 1) {
    const u = 0.5 + ((wide - 1) * index) / ribs;
    let foot = BEAM + 1.2;
    if (u < portal[0]) {
      foot = STREET;
    }
    w.bar(on(u, foot, 0.14), on(u, TOP + 0.8, 0.3), 0.5, 0.7, white, { up: [1, 0, 0], hasEnds: true });
    if (index < ribs) {
      const next = u + (wide - 1) / ribs;
      lump(w, on, [u + 0.35, next - 0.35, 13.4, 13.56], 0, 0.07, PAINTS.shade());
      lump(w, on, [u + 0.8, next - 0.8, 17.6, 18.6], 0, 0.08, PAINTS.dark());
      patch(w, on, [u + 0.6, next - 0.6, 4.2, 12.8], look("container", [0.73, 0.63, 0.57]), 0.03);
    }
  }
  // The crest over the portal, pale on pale.
  signOn(w, on, [portal[0] + 1.6, portal[1] - 1.6, 6.4, 11.6], 0.12, "wreath", [0.6, 0.53, 0.49]);
  // A long beam runs all along, thick with ivy, and dark bushes grow on it.
  const middle = (LANE.back + south) / 2;
  const long = south - LANE.back;
  w.box([RIGHT - 0.4, BEAM + 0.6, middle], [2.2, 1.2, long], HUES.wall());
  w.box([RIGHT - 0.5, BEAM + 1.28, middle], [2.7, 0.16, long + 0.3], HUES.kerb());
  for (const [from, to, high, seed] of [[LANE.back, LANE.front, 2.4, 5], [LANE.front, -6, 2.2, 6], [-6, south, 1.8, 7]]) {
    ivy(w, [RIGHT - 1.56, BEAM + 1.5, to], [RIGHT - 1.56, BEAM + 1.5, from], high, [-1, 0, 0], HUES.ivy(), seed + 60, 1.4);
    ivy(w, [RIGHT - 1.7, BEAM + 1.7, to], [RIGHT - 1.7, BEAM + 1.7, from], high * 0.6, [-1, 0, 0], HUES.ivy(), seed + 80, 1.2);
  }
  const bushes = [10, 18, 30][w.detail];
  for (let index = 0; index < bushes; index += 1) {
    const z = LANE.back + 0.4 + ((long - 0.8) * index) / (bushes - 1);
    fern(w, [RIGHT - 0.7 - 0.4 * chanceAt(index, 3, 21), BEAM + 1.34, z], 1.05, look("leaf", [[0.3, 0.4, 0.18], [0.3, 0.2, 0.26], [0.24, 0.32, 0.16]][index % 3]), 400 + index);
  }
  // Thick columns lean under the beam in the south, with the dark rooms behind them.
  const [from, to] = [LANE.front, south];
  const columns = 5;
  for (let index = 0; index <= columns; index += 1) {
    const z = from + 0.6 + ((to - from - 1.2) * index) / columns;
    w.skin([[STREET, 0.1], [BEAM, -0.9]].map(([y, lean]) => {
      const x = RIGHT - 0.4 + lean;
      return [[x - 0.5, y, z - 0.5], [x - 0.5, y, z + 0.5], [x + 0.5, y, z + 0.5], [x + 0.5, y, z - 0.5]];
    }), HUES.white(), { isRound: true, sharp: 0.9 });
  }
  const inside = plane([RIGHT + 4, 0, south], [0, -1]);
  const deep = south - from;
  const dark = look("lime", [0.34, 0.27, 0.24], 0.35);
  patch(w, inside, [0, deep, STREET, BEAM], dark);
  slab(w, RIGHT + 1.6, RIGHT + 4, from, south, STREET + 0.12, look("wood", [0.3, 0.22, 0.18], 0.4));
  slab(w, RIGHT - 0.4, RIGHT + 4, from, south, BEAM - 0.02, PAINTS.shade(0.2));
  w.quad([RIGHT, STREET, from], [RIGHT + 4, STREET, from], [RIGHT + 4, BEAM, from], [RIGHT, BEAM, from], dark);
  w.quad([RIGHT, STREET - 2, south - 0.16], [RIGHT + 4, STREET - 2, south - 0.16], [RIGHT + 4, BEAM, south - 0.16], [RIGHT, BEAM, south - 0.16], PAINTS.concrete(0.8));
  // Shutters, a counter with goods, and hanging lamps in there.
  shutter(w, inside, [1.4, 5.4, STREET + 0.2, STREET + 3.2], look("container", [0.34, 0.33, 0.35], 0.4));
  shutter(w, inside, [6.8, 10.8, STREET + 1.2, STREET + 3.2], look("container", [0.34, 0.33, 0.35], 0.4));
  shutter(w, inside, [12.4, 17, STREET + 0.2, STREET + 3.2], look("container", [0.34, 0.33, 0.35], 0.4));
  lump(w, inside, [6.6, 11, STREET + 0.12, STREET + 1.1], 0, 0.9, HUES.timber(0.4));
  for (let index = 0; index < 7; index += 1) {
    lump(w, inside, [6.9 + index * 0.56, 7.3 + index * 0.56, STREET + 1.1, STREET + 1.3 + 0.3 * chanceAt(index, 4, 22)], 0.2, 0.6, [PAINTS.wood(0.4), look("brass", [0.5, 0.3, 0.18], 0.5), PAINTS.rail(0.4)][index % 3]);
  }
  // Lanterns of all colours hang along the beam, small and faint by day.
  const colours = [[1, 0.8, 0.4], [0.6, 0.86, 0.9], [1, 0.36, 0.3], [0.9, 0.86, 0.3]];
  for (let index = 0; index < 8; index += 1) {
    const z = from + 2 + index * 2;
    shine.push(longLantern(w, [RIGHT - 1.7, BEAM - 0.5 - 0.5 * chanceAt(index, 6, 23), z], colours[index % 4], [0.34, 0.5], 0.3));
  }
  // Two banners with the star hang from the top.
  for (const u of [wide - 11.4, wide - 3.4]) {
    const [low, high] = [4.4, TOP - 1.4];
    sign(w, [on(u - 0.9, low, 0.9), on(u + 0.9, low, 0.9), on(u + 0.9, high, 0.9), on(u - 0.9, high, 0.9)], "star", [0.62, 0.12, 0.12]);
    for (const level of [low, high]) {
      w.bar(on(u - 1.1, level, 0.9), on(u + 1.1, level, 0.9), 0.1, 0.1, PAINTS.black(), { hasEnds: true });
    }
    w.bar(on(u, high, 0), on(u, high, 0.9), 0.08, 0.08, PAINTS.black());
  }
  // Black cables run slantwise over the panels, as if somebody had just hung them.
  for (const [one, two] of [[[14, 11], [28, 5.4]], [[15, 12.6], [29, 7.6]], [[17, 13], [29.6, 9.4]]]) {
    w.bar(on(one[0], one[1], 0.6), on(two[0], two[1], 0.6), 0.04, 0.04, PAINTS.black());
  }
  return shine;
}

// The portal: two pale walls hung with ivy and long planters before them, open to the sky
// where they stand out into the street.
function buildPortalWalls(w) {
  const { left, hall, back, front } = LANE;
  for (const [z, side] of [[back, 1], [front, -1]]) {
    // `out` is towards the middle of the way.
    const on = (u, v, d = 0) => {
      return [left + u, v, z + side * d];
    };
    const long = hall - left;
    patch(w, on, [0, long, STREET, BEAM], HUES.white(), 0.3);
    lump(w, on, [0, RIGHT - left, BEAM, BEAM + 0.2], -0.3, 0.42, HUES.kerb());
    patch(w, on, [0, RIGHT - left, STREET, BEAM], HUES.white(), -0.3);
    w.turned([left, STREET, z], [0, 1, 0], [[0, 0.36], [BEAM - STREET + 0.2, 0.36], [BEAM - STREET + 0.21, 0.01]], [9, 14, 20][w.detail], HUES.white());
    // A square post stands where the hall begins.
    w.box([hall, (STREET + BEAM) / 2, z + side * 0.4], [0.9, BEAM - STREET, 0.9], HUES.white(0.8), "top bottom");
    // Thick ivy from the top, and bare dark stems that climb between it.
    const [far, near] = [on(long - 1.4, BEAM + 0.3, 0.36), on(0.1, BEAM + 0.3, 0.36)];
    ivy(w, near, far, 3.6, [0, 0, side], HUES.ivy(), 90 + side, 1.5);
    ivy(w, on(0.2, BEAM + 0.1, 0.5), on(4.4, BEAM + 0.1, 0.5), 4.6, [0, 0, side], HUES.ivy(), 96 + side, 1);
    ivy(w, on(long - 3, BEAM + 0.1, 0.5), on(long - 1, BEAM + 0.1, 0.5), 2.2, [0, 0, side], HUES.ivy(), 99 + side, 1);
    const stems = [4, 7, 10][w.detail];
    for (let index = 0; index < stems; index += 1) {
      let at = on(3.4 + 4.4 * chanceAt(index, side, 31), STREET + 0.7, 0.34);
      for (let part = 0; part < 4; part += 1) {
        const next = add(at, [(chanceAt(index, part, 32 + side) - 0.5) * 1.3, 0.5 + 0.4 * chanceAt(index, part, 33), 0]);
        w.bar(at, next, 0.05 - part * 0.009, 0.05 - part * 0.009, look("bark", [0.2, 0.16, 0.14]));
        at = next;
      }
    }
    // The planter goes on past the wall into the street, green there, and is a bench inside.
    planter(w, [left - 2.4, left + 2.6], z + side * 1.1, STREET, [1.5, 0.85], 40 + side);
    w.box([(left + 2.6 + hall) / 2, STREET + 0.4, z + side * 0.9], [hall - left - 2.6, 0.8, 1.1], HUES.kerb(0.9), "bottom");
  }
  // A dark vase of metal and a bowl on the bench in the north.
  const vase = [hall - 2, STREET + 0.8, back + 0.9];
  w.turned(vase, [0, 1, 0], [[0, 0.16], [0.06, 0.18], [0.3, 0.27], [0.44, 0.25], [0.56, 0.12], [0.8, 0.13], [0.96, 0.24], [0.97, 0.02]], [10, 14, 22][w.detail], look("brass", [0.2, 0.25, 0.26]));
  w.turned(add(vase, [0.7, 0, 0.1]), [0, 1, 0], [[0, 0.07], [0.04, 0.09], [0.16, 0.16], [0.17, 0.02]], 10, look("brass", [0.2, 0.25, 0.26]));
}

// The covered hall behind the portal: dark walls with a pale foot, the blue sign that
// shows the way back to the Courtyard, bent ducts, and the few steps from the tunnel.
export function buildHall(w) {
  const shine = [];
  const { left, right, back, front, turn, rise, steps, hall, roof } = LANE;
  const open = 0.3;
  const high = STREET + rise;
  buildPortalWalls(w);
  slab(w, left, hall, back, front, STREET, HUES.road());
  for (const [from, to, share] of [[left, hall, 1], [hall, steps, open]]) {
    for (const z of [back + 1.9, front - 1.9]) {
      for (const aside of [-0.14, 0.14]) {
        w.box([(from + to) / 2, STREET + 0.03, z + aside], [to - from, 0.06, 0.18], HUES.kerb(share), "bottom");
      }
    }
  }
  slab(w, hall, steps, back, front, STREET, HUES.road(open));
  slab(w, turn, right, back, front, high, HUES.flags(0.16));
  // A blue cloth lies at the foot of the steps.
  w.turned([-65.4, STREET, -20], [0, 1, 0], [[0, 2.1], [0.012, 2.08], [0.013, 0.01]], [14, 22, 34][w.detail], look("cloth", [0.1, 0.26, 0.6], 0.5));
  stairs(w, [steps, STREET, -20], [turn, high, -20], front - back, 5, HUES.kerb(0.3), PAINTS.cast(0.2), STREET);
  w.quad([turn, STREET, back], [turn, STREET, front], [turn, high, front], [turn, high, back], PAINTS.cast(0.2));
  crossRail(w, [[turn - 0.1, high, back + 0.8], [steps, STREET, back + 0.8]], PAINTS.steel(0.3), { each: 1.2 });
  crossRail(w, [[turn - 0.1, high, front - 0.8], [steps, STREET, front - 0.8]], PAINTS.steel(0.3), { each: 1.2 });
  // The walls. In the south the tunnel comes in, and a barred gate closes the north.
  const dark = look("lime", [0.34, 0.31, 0.34], open);
  const north = plane([hall, 0, back], [1, 0]);
  const long = right - hall;
  const gate = [turn - hall + 0.7, long - 0.7, high, high + 2.9];
  holed(w, north, [0, long, STREET, roof], [gate], dark, { deep: 0.4, side: HUES.clay(0.2) });
  const south = plane([right, 0, front], [-1, 0]);
  holed(w, south, [0, long, STREET, roof], [[0, right - turn, STREET, roof - 0.35]], dark);
  patch(w, plane([right, 0, back], [0, 1]), [0, front - back, STREET, roof], HUES.wall(0.16));
  for (const on of [north, south]) {
    let [from, to] = [0.4, steps - hall];
    if (on === south) {
      [from, to] = [right - steps, long - 0.4];
    }
    lump(w, on, [from, to, STREET, STREET + 1.1], 0, 0.16, look("lime", [0.52, 0.46, 0.32], open));
    for (const u of [from + 0.4, (from + to) / 2, to - 0.3]) {
      lump(w, on, [u - 0.16, u + 0.16, STREET + 1.1, roof], 0, 0.14, PAINTS.dark(open));
    }
  }
  signOn(w, north, [1.6, 4.4, STREET + 1.2, STREET + 4.6], 0.18, "courtyard", [0.09, 0.13, 0.32], 0.5);
  // The barred gate with a room of teal light behind it, that nobody can get into.
  const behind = (u, v, d = 0) => {
    return north(u, v, d - 2.6);
  };
  const teal = look("lime", [0.2, 0.32, 0.3], 0.1);
  patch(w, behind, [gate[0] - 0.4, gate[1] + 0.4, STREET, roof], teal);
  for (const u of [gate[0] - 0.4, gate[1] + 0.4]) {
    w.quad(north(u, STREET, -0.4), north(u, STREET, -2.6), north(u, roof, -2.6), north(u, roof, -0.4), teal);
  }
  w.quad(north(gate[0] - 0.4, high, -0.4), north(gate[1] + 0.4, high, -0.4), north(gate[1] + 0.4, high, -2.6), north(gate[0] - 0.4, high, -2.6), teal);
  w.quad(north(gate[0] - 0.4, roof, -0.4), north(gate[1] + 0.4, roof, -0.4), north(gate[1] + 0.4, roof, -2.6), north(gate[0] - 0.4, roof, -2.6), teal);
  shine.push([...behind((gate[0] + gate[1]) / 2, high + 1.6, 0.9), 2.2, 0.3, 0.94, 0.8, 0.7]);
  foldingGate(w, north, gate, look("steel", [0.36, 0.2, 0.14], 0.2), 0.02);
  // The ceiling with its beams and two silver ducts that bend.
  slab(w, hall, right, back, front, roof, PAINTS.shade(0.14));
  for (const x of [-72, -68, -64.6, -61]) {
    girder(w, [x, roof - 0.26, back], [x, roof - 0.26, front], 0.5, PAINTS.dark(open));
  }
  const tin = look("steel", [0.5, 0.52, 0.56], 0.4);
  const sides = [7, 11, 16][w.detail];
  w.pipe([[hall + 0.6, roof - 0.9, -18.2], [-68, roof - 0.9, -18.4], [-66, roof - 0.9, -20.6], [-62, roof - 0.9, -21.4], [-59, roof - 0.7, back]], 0.36, tin, sides);
  w.pipe([[hall + 0.6, roof - 1, -21.8], [-70, roof - 1, -21.4], [-68, roof - 1, -19.6]], 0.3, tin, sides);
  pipes(w, [[hall + 0.3, roof - 0.7, front - 0.4], [right, roof - 0.7, front - 0.4]], 2, 0.09, PAINTS.dark(open), [0, 0.6, 0]);
  shine.push(...lights(w, [-70, roof - 0.6, back + 0.6], [right - 0.4, roof - 1, front - 1], 0.6, [1, 0.8, 0.52], { size: 0.42 }));
  shine.push(...lights(w, [turn, roof - 0.5, front], [right - 0.3, roof - 1, back + 0.5], 0.5, [1, 0.8, 0.52], { size: 0.42 }));
  shine.push(longLantern(w, [turn + 0.6, high + 2.8, back + 0.8], [1, 0.8, 0.44], [0.36, 0.5]));
  shine.push(longLantern(w, [turn + 0.3, high + 2.2, back + 0.6], [1, 0.26, 0.16], [0.26, 0.8]));
  // Small white lamps at the foot of the walls, benches, and crates by the gate.
  for (const [x, z] of [[-70, back + 0.6], [-70, front - 0.6], [-66, back + 0.6]]) {
    w.box([x, STREET + 0.12, z], [0.3, 0.2, 0.2], PAINTS.dark(0.4), "bottom");
    shine.push([x, STREET + 0.3, z, 1, 0.9, 1, 0.9, 0.6]);
  }
  crate(w, [-55.8, high, -18], [1, 1.5, 1.6], PAINTS.dark(0.2), 0);
  crate(w, [-55.8, high + 1.5, -18], [0.9, 0.6, 1.2], PAINTS.rail(0.2), 0.1);
  pans(w, [right - 0.12, high + 3, -21.6], [-1, 0], 3, 6, 0.3);
  // The solid block over the hall, as one sees it from above.
  w.box([(RIGHT + 7 + right) / 2, 3.4, (back + front) / 2], [right - RIGHT - 7, 3.4, front - back + 1.2], PAINTS.concrete(), "bottom");
  w.box([-66, roof + 0.16, (back + front) / 2], [24, 0.3, front - back + 1.2], PAINTS.shade());
  return shine;
}
