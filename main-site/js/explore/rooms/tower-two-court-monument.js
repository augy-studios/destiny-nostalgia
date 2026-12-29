// Explore: the monument in the Courtyard of the Tower of Destiny 2: two tall pale blades
// with a slot between them that splay into legs, on two heavy blocks, in a round hollow
// with steps.
import { GARDEN, MONUMENT } from "./tower-two-court-plan.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, archBand, flatRing, look, lump, plane, roundWall } from "./tower-two-parts.js";
import { CARVED, FLAGS, GILT, TREADS, VINE, WHITE, blossoms, sprig, trail } from "./tower-two-court-parts.js";

const ROUND = Math.PI * 2;
const STONE = look("engraved", [0.76, 0.725, 0.73]);
const GOLD = look("brass", [0.62, 0.47, 0.16]);
// The middle of the dial that is cut into the blades, over the foot of the monument.
const DIAL = 7;
// One blade from its tip round to the slot: [aside, height, half its depth].
const BLADE = {
  tip: [0.3, 14.3, 0.2], shoulder: [1.08, 13, 0.26], bend: [1.95, 6.7, 0.52], footOut: [4.35, 2.7, 1.9], footIn: [2.75, 3.1, 2.3], fork: [0.3, 5, 0.75], slot: [0.26, 5.9, 0.6], slotTop: [0.22, 13, 0.24],
};

// One half of the monument. `side` is -1 for the west and 1 for the east.
function blade(w, side) {
  const at = ([aside, y, half], front) => {
    return [side * aside, y, front * half];
  };
  const { tip, shoulder, bend, footOut, footIn, fork, slot, slotTop } = BLADE;
  for (const front of [-1, 1]) {
    for (const corners of [[slotTop, shoulder, tip, tip], [slot, bend, shoulder, slotTop], [fork, bend, slot, slot], [footIn, footOut, bend, fork]]) {
      const places = corners.map((corner) => {
        return at(corner, front);
      });
      w.quad(...places, STONE, places.map(([x, y]) => {
        return [x, y - DIAL];
      }));
    }
    // A thin gilt edge along the slot, and a dark clasp at its middle.
    w.bar(at([slot[0] + 0.03, slot[1], slot[2] + 0.02], front), at([slotTop[0] + 0.03, 12.4, slotTop[2] + 0.03], front), 0.09, 0.05, GILT, { up: [0, 0, 1] });
    w.bar(at([slot[0] + 0.03, slot[1], slot[2] + 0.02], front), at([fork[0] + 0.06, fork[1] + 0.06, fork[2] + 0.02], front), 0.16, 0.06, GILT, { up: [0, 0, 1], hasEnds: true });
    w.bar(at([0.33, 6.4, 0.6], front), at([0.31, 8.1, 0.52], front), 0.1, 0.1, PAINTS.dark(), { up: [0, 0, 1], hasEnds: true });
  }
  // Round its edge: white outside, gold in the slot.
  for (const [one, two, paint] of [[tip, shoulder, WHITE], [shoulder, bend, WHITE], [bend, footOut, WHITE], [slot, slotTop, GOLD], [slotTop, tip, GOLD], [fork, slot, GOLD]]) {
    w.quad(at(one, 1), at(one, -1), at(two, -1), at(two, 1), paint);
  }
  // Below the leg: dark ribbed gold that widens to the foot.
  const under = look("goldpane", [0.62, 0.48, 0.17]);
  const deepOf = (corner) => {
    return corner[2] * 2;
  };
  w.quad(at(fork, 1), at(fork, -1), at(footIn, -1), at(footIn, 1), under, [[-deepOf(fork) / 2, 0], [deepOf(fork) / 2, 0], [deepOf(footIn) / 2, 3.1], [-deepOf(footIn) / 2, 3.1]]);
  const ribs = [5, 6, 7][w.detail];
  for (let index = 0; index <= ribs; index += 1) {
    const share = (index / ribs) * 2 - 1;
    w.bar(at([fork[0] + 0.02, fork[1] - 0.05, fork[2] * share * 0.96], 1), at([footIn[0] - 0.02, footIn[1] - 0.05, footIn[2] * share * 0.96], 1), 0.13, 0.16, GILT, { up: [0, 0, 1] });
  }
  // A tall gilt opening in the outer side of the leg.
  const outside = (share, z) => {
    const place = [0, 1, 2].map((axis) => {
      return footOut[axis] + (bend[axis] - footOut[axis]) * share;
    });
    return [side * (place[0] + 0.03), place[1] + 0.02, z * place[2]];
  };
  w.quad(outside(0.05, -0.72), outside(0.05, 0.72), outside(0.62, 0.02), outside(0.62, -0.02), GOLD);
  for (const share of [0.12, 0.24, 0.36]) {
    w.bar(outside(share, -0.6 + share), outside(share, 0.6 - share), 0.06, 0.1, GILT);
  }
}

// The heavy block under one leg, with the round window in its inner side.
function block(w, side) {
  const half = 2.6;
  const [inner, outer] = [2.6, 5];
  // Its outline from above at some heights: eight corners.
  const outline = (y, grow, cut) => {
    const [near, far, deep] = [inner - grow * 0.4, outer + grow, half + grow];
    return [[near, -deep + cut], [near + cut, -deep], [far - cut, -deep], [far, -deep + cut], [far, deep - cut], [far - cut, deep], [near + cut, deep], [near, deep - cut]].map(([x, z]) => {
      return [side * x, y, z];
    });
  };
  const levels = [[0, 0.5, 0.5], [0.34, 0.5, 0.5], [0.34, 0.42, 0.48], [0.62, 0.42, 0.48], [0.62, 0.3, 0.46], [0.86, 0.3, 0.46]];
  w.skin(levels.map(([y, grow, cut]) => {
    return outline(y, grow, cut);
  }), WHITE, { isRound: true, sharp: 0.9 });
  // The trough on this foot is full of ivy.
  const rim = outline(0.8, 0.26, 0.44);
  const earth = look("lawn", [0.24, 0.32, 0.12]);
  w.quad(rim[0], rim[1], rim[2], rim[3], earth);
  w.quad(rim[0], rim[3], rim[4], rim[7], earth);
  w.quad(rim[7], rim[4], rim[5], rim[6], earth);
  w.skin([outline(0.7, -0.05, 0.55), outline(1.9, -0.05, 0.55), outline(2.3, -0.24, 0.6), outline(2.75, -0.3, 0.6), outline(3.12, -0.34, 0.3)], WHITE, { isRound: true, sharp: 0.9 });
  const top = outline(3.12, -0.34, 0.3);
  w.quad(top[0], top[1], top[2], top[3], WHITE);
  w.quad(top[0], top[3], top[4], top[7], WHITE);
  w.quad(top[7], top[4], top[5], top[6], WHITE);
  // Rough carved shoulders on its two short sides.
  for (const front of [-1, 1]) {
    const on = (u, y, out) => {
      return [side * u, y, front * (half - 0.05 + out)];
    };
    w.quad(on(3.2, 1.72, 0.06), on(4.4, 1.72, 0.06), on(4.5, 2.2, 0.02), on(3.1, 2.2, 0.02), CARVED);
    w.bar(on(3.14, 1.69, 0.05), on(4.46, 1.69, 0.05), 0.12, 0.06, WHITE, { hasEnds: true });
    for (let index = 0; index < 16; index += 1) {
      sprig(w, on(2.8 + 2 * chanceAt(index, side, 71), 0.78, 0.12 + 0.16 * chanceAt(index, side, 72)), 0.2, index + 300, VINE);
    }
  }
  // Inside: a carved field with an arch, and a round gilt lattice in a ring of beads.
  const face = plane([side * inner, 0, side * -2.05], [0, side]);
  const middle = 2.05;
  lump(w, face, [0.1, 4, 2.62, 2.96], -0.25, 0.12, CARVED);
  for (const [from, to] of [[0.1, 0.34], [3.76, 4]]) {
    lump(w, face, [from, to, 0.8, 2.62], -0.25, 0.1, WHITE);
  }
  const shape = { at: middle, spring: 1.66 };
  archBand(w, face, shape, 1.16, 1.4, 0.12, CARVED, 0.2);
  const hub = face(middle, 1.66, 0);
  const out = [-side, 0, 0];
  const sides = [12, 20, 32][w.detail];
  const place = (radius, far) => {
    return Array.from({ length: sides }, (empty, index) => {
      const turn = (index / sides) * ROUND;
      return [hub[0] + out[0] * far, hub[1] + Math.sin(turn) * radius, hub[2] + Math.cos(turn) * radius];
    });
  };
  w.skin([place(0.92, 0), place(0.92, 0.18), place(0.78, 0.24), place(0.7, 0.18), place(0.7, 0.06)], WHITE, { isRound: true, sharp: 0.7 });
  const beads = [0, 14, 24][w.detail];
  for (let index = 0; index < beads; index += 1) {
    const turn = (index / beads) * ROUND;
    w.box([hub[0] + out[0] * 0.24, hub[1] + Math.sin(turn) * 0.8, hub[2] + Math.cos(turn) * 0.8], [0.06, 0.1, 0.1], CARVED);
  }
  const disc = place(0.72, 0.07);
  for (let index = 0; index < disc.length; index += 1) {
    const next = (index + 1) % disc.length;
    const centre = [hub[0] + out[0] * 0.07, hub[1], hub[2]];
    w.quad(centre, disc[index], disc[next], disc[next], look("fretwork", [0.66, 0.66, 0.62]), [centre, disc[index], disc[next], disc[next]].map((spot) => {
      return [spot[2], spot[1]];
    }));
  }
  // The shield of four gilt fields before the lattice.
  const field = (u, v) => {
    return face(middle + u, 1.66 + v, 0.12);
  };
  const shield = look("brass", [0.95, 0.58, 0.14]);
  for (const [corners, more] of [[[[-0.42, 0.02], [-0.02, 0.02], [-0.02, 0.5], [-0.42, 0.5]], 0], [[[0.02, 0.02], [0.42, 0.02], [0.42, 0.5], [0.02, 0.5]], 0.6], [[[-0.4, -0.02], [-0.3, -0.36], [-0.02, -0.54], [-0.02, -0.02]], 1.2], [[[0.02, -0.02], [0.02, -0.54], [0.3, -0.36], [0.4, -0.02]], 1.8]]) {
    w.quad(...corners.map(([u, v]) => {
      return field(u, v);
    }), shield, corners.map(([u, v]) => {
      return [(u + v * Math.cos(more)) * 0.8, (v - u) * 0.8 + more];
    }));
  }
  // Ivy climbs at the corner towards the garden, and a tub of red flowers stands there.
  trail(w, face(0.02, 2.2, 0.16), face(0.9, 1.2, 0.16), 1.6, out, 73 + side);
  return hub;
}

// The monument, the hollow it stands in, and the plants at the ends of its steps.
export function buildMonument(w) {
  const shine = [];
  const { x, z, outer, steps, tread } = MONUMENT;
  const low = GARDEN.landing;
  w.within([x, low, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    for (const side of [-1, 1]) {
      blade(w, side);
      const hub = block(w, side);
      shine.push([x + hub[0] - side * 0.5, low + 2.75, z + hub[2], 1, 1, 0.8, 0.5, 0.35]);
    }
  });
  // The round steps down from the plaza, which end where the garden begins.
  const end = Math.asin((GARDEN.back - z) / outer);
  const profile = [[outer + 0.36, 0], [outer + 0.36, 0.06], [outer, 0.06], [outer, low / steps]];
  for (let step = 1; step < steps; step += 1) {
    profile.push([outer - step * tread, (low * step) / steps], [outer - step * tread, (low * (step + 1)) / steps]);
  }
  roundWall(w, [x, z], profile, end, -Math.PI - end, [24, 40, 64][w.detail], TREADS, { sharp: 0.9 });
  // The floor of the hollow lies under its steps too.
  flatRing(w, [x, low, z], 0.01, outer - (steps - 2) * tread, 0, ROUND, [18, 28, 40][w.detail], FLAGS);
  // A thick cheek closes the steps on both sides, with a round tub on it.
  for (const side of [-1, 1]) {
    const way = [side * Math.cos(end), Math.sin(end)];
    const spot = (far, y) => {
      return [x + way[0] * far, y, z + way[1] * far];
    };
    w.bar(spot(outer + 0.36, low / 2 + 0.02), spot(outer - steps * tread + 0.2, low / 2 + 0.02), 0.42, -low + 0.16, WHITE, { hasEnds: true });
    const pot = spot(outer - 1.1, 0.12);
    w.turned(pot, [0, 1, 0], [[0, 0.36], [0.1, 0.34], [0.34, 0.54], [0.4, 0.6], [0.46, 0.6], [0.44, 0.4]], [8, 12, 18][w.detail], WHITE);
    blossoms(w, [pot[0], pot[1] + 0.4, pot[2]], 0.46, [0.86, 0.2, 0.05], 77 + side, { high: 0.42 });
  }
  return shine;
}
