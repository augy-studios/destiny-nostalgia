// Explore: what lies under Traveler's Walk in the Tower of the first Destiny: the room
// with the rugs where Lord Shaxx stood, the stairs after it, and the Hall of Guardians
// with its curved ribs, its long table and the wide window over the mountains.
import { CRUCIBLE, HALL, LEVELS, STAIRWELL, alongLine } from "./tower-one-plan.js";
import { crate, flatRing, look, sign, signAt, signRound, slab, sofa, stairs, table, tube } from "./tower-one-parts.js";
import { signSheet } from "./tower-one-paint.js";
import { edgeLamps } from "./tower-one-spires.js";
import { buildHallClutter } from "./tower-one-clutter.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const PLUM = look("stone", [0.5, 0.4, 0.4], 0.06);
const DARK = look("steel", [0.26, 0.25, 0.29], 0.06);
const FLOOR = look("paving", [0.52, 0.44, 0.42], 0.08);
const WOOD = look("wood", [0.46, 0.3, 0.2], 0.1);

const CLOTH = look("cloth", [0.62, 0.08, 0.075], 0.1);
const PLASTER = look("stone", [0.46, 0.42, 0.41], 0.1);
const BAND = look("stone", [0.36, 0.09, 0.075], 0.1);
const DUSK = look("stone", [0.23, 0.24, 0.31], 0.07);

// A wall between two places, pale above and with old red paint up to `high`.
function paintedWall(w, one, two, low, high, top) {
  w.quad([one[0], high, one[1]], [two[0], high, two[1]], [two[0], top, two[1]], [one[0], top, one[1]], PLASTER);
  w.quad([one[0], low, one[1]], [two[0], low, two[1]], [two[0], high, two[1]], [one[0], high, one[1]], BAND);
}

// An end wall of the room at `z`, with a wide way through whose upper corners are cut.
function wallWithDoor(w, z, [half, high], [low, top], side, paint) {
  const cut = 0.4;
  for (const edge of [-1, 1]) {
    w.quad([edge * half, low, z], [edge * side, low, z], [edge * side, top, z], [edge * half, top, z], paint);
    w.quad([edge * half, low + high - cut, z], [edge * half, low + high, z], [edge * (half - cut), low + high, z], [edge * (half - cut), low + high, z], paint);
    w.bar([edge * half, low, z], [edge * half, low + high - cut, z], 0.18, 0.4, DARK);
    w.bar([edge * half, low + high - cut, z], [edge * (half - cut), low + high, z], 0.18, 0.4, DARK);
  }
  w.quad([-half, low + high, z], [half, low + high, z], [half, top, z], [-half, top, z], paint);
  w.bar([-half + cut, low + high, z], [half - cut, low + high, z], 0.18, 0.4, DARK);
}

// The wide, dark room at the foot of the first stairs, where Lord Shaxx and his
// quartermaster stood behind their desks.
export function buildCrucible(w) {
  const flares = [];
  const { side, front, back } = CRUCIBLE;
  const y = LEVELS.crucible;
  const top = -0.6;
  slab(w, -side, side, back, front, y, look("paving", [0.5, 0.38, 0.36], 0.08));
  w.quad([-side, top, front], [side, top, front], [side, top, back], [-side, top, back], DARK);
  wallWithDoor(w, front, [STAIRWELL.side, 3.9], [y, top], side, PLASTER);
  wallWithDoor(w, back, [3, 3.2], [y, top], side, DUSK);
  // Leaning walls with heavy frames, dark above and with old paint below.
  const bays = [-16.5, -22.6, -28.7, -34.8, -41];
  for (const edge of [-1, 1]) {
    for (let index = 0; index < bays.length - 1; index += 1) {
      const [one, two] = [bays[index], bays[index + 1]];
      paintedWall(w, [edge * side, one], [edge * side, two], y, y + 1.3, top);
      w.bar([edge * (side - 0.1), y, one], [edge * (side - 0.7), top, one], 0.5, 0.6, DARK, { up: [0, 0, 1] });
      w.bar([edge * (side - 0.2), top - 0.9, one], [edge * (side - 0.2), top - 0.9, two], 0.5, 0.16, DARK);
      // Louvres high up between the frames.
      for (let slat = 0; slat < 4; slat += 1) {
        w.bar([edge * (side - 0.34), top - 0.24 - slat * 0.17, one - 0.5], [edge * (side - 0.34), top - 0.24 - slat * 0.17, two + 0.5], 0.2, 0.05, DUSK);
      }
    }
  }
  for (const z of bays) {
    w.bar([-side, top - 0.16, z], [side, top - 0.16, z], 0.5, 0.34, DARK);
  }
  // Broad red cloths swoop from the ceiling out to the walls, each with a mark.
  const swoop = [[2.7, top - 0.08], [3.5, top - 0.5], [4.7, top - 1.5], [5.9, top - 2.3], [7.1, top - 2.75], [8.2, top - 2.9]];
  const parts = [8, 10, 14][w.detail];
  for (const edge of [-1, 1]) {
    for (const z of [-21, -28.7, -36.4]) {
      const at = (step, aside, lift = 0) => {
        const [x, level] = alongLine(swoop, step / parts);
        return [edge * x, level - lift, z + aside];
      };
      const rows = [];
      for (let step = 0; step <= parts; step += 1) {
        rows.push([at(step, 0.85), at(step, -0.85), at(step, -0.85, 0.07), at(step, 0.85, 0.07)]);
      }
      w.skin(rows, CLOTH, { isRound: true, sharp: 0.8 });
      const from = Math.round(parts * 0.42);
      sign(w, [at(from + 3, 0.6, 0.1), at(from + 3, -0.6, 0.1), at(from, -0.6, 0.1), at(from, 0.6, 0.1)], "crucible", [0.62, 0.08, 0.075], 0.1);
    }
    // Dark, bent desks with screens, on a red rug each.
    const middle = -30.2;
    slab(w, Math.min(edge * 2.6, edge * 6.4), Math.max(edge * 2.6, edge * 6.4), middle - 1.9, middle + 1.9, y + 0.02, look("cloth", [0.5, 0.055, 0.05], 0.12));
    const desk = [];
    for (let step = 0; step <= 8; step += 1) {
      const turn = (step / 8 - 0.5) * 2;
      const [far, along] = [5.5 + turn * turn * 0.8, middle + turn * 2.4];
      desk.push([[edge * far, y, along], [edge * (far - 0.12), y + 1, along], [edge * (far + 0.75), y + 1.04, along], [edge * (far + 0.75), y, along]]);
    }
    w.skin(desk, look("wood", [0.2, 0.14, 0.12], 0.1), { sharp: 0.8, isRound: true });
    for (const [aside, name, colour, glow] of [[-1.3, "hologram", [0.3, 0.6, 0.9], [0.3, 0.7, 1]], [1.2, "screen", [1, 0.55, 0.14], [1, 0.55, 0.16]]]) {
      const x = edge * 6.2;
      w.box([x + edge * 0.05, y + 1.5, middle + aside], [0.06, 0.56, 0.74], DARK);
      signAt(w, [x, y + 1.5, middle + aside], [-edge, 0.0001], 0.64, 0.46, name, colour, 0.1);
      flares.push([x - edge * 0.1, y + 1.5, middle + aside, 1.1, ...glow, 0.3]);
    }
    crate(w, [edge * 6.1, y + 1.04, middle], [0.4, 0.16, 0.7], look("brass", [0.6, 0.42, 0.24], 0.1), 0.3);
    // Shelves full of books, weapons and boxes behind them.
    const face = edge * (side - 0.72);
    for (const [from, to] of [[-23.4, -27.9], [-29.5, -34], [-35.6, -40.2]]) {
      w.quad([face, y + 0.3, from], [face, y + 0.3, to], [face, y + 2.3, to], [face, y + 2.3, from], look("books", [0.36, 0.22, 0.15], 0.07));
      w.box([edge * (side - 0.4), y + 1.2, (from + to) / 2], [0.6, 2.4, from - to + 0.2], look("wood", [0.24, 0.16, 0.13], 0.1));
      for (const level of [0.26, 1.28, 2.32]) {
        w.bar([edge * (side - 0.84), y + level, from], [edge * (side - 0.84), y + level, to], 0.36, 0.07, look("wood", [0.24, 0.16, 0.13], 0.1));
      }
    }
    crate(w, [edge * 6.9, y, -21.4], [1.3, 1, 1.5], WOOD, 0.1 * edge);
    crate(w, [edge * 6.9, y + 1, -21.5], [0.9, 0.6, 1], look("steel", [0.3, 0.4, 0.36], 0.1), -0.2);
    crate(w, [edge * 5.4, y, -18.6], [1.1, 0.9, 1.1], DARK, 0.3);
    crate(w, [edge * 5.8, y, -38.8], [1.2, 1.3, 1.2], look("steel", [0.3, 0.36, 0.34], 0.1), 0.2);
    // A warm lamp in its shade over every desk, and cold ones at the ceiling.
    w.turned([edge * 6.6, top - 1.75, middle], [0, 1, 0], [[0, 0.5], [0.3, 0.12]], 14, DARK);
    w.bar([edge * 6.6, top - 1.5, middle], [edge * 6.6, top, middle], 0.03, 0.03, DARK);
    flares.push([edge * 6.6, top - 1.82, middle, 2, 1, 0.68, 0.36, 0.42]);
    for (const z of [-19.4, -25.6, -31.8, -38]) {
      w.box([edge * 2.4, top - 0.06, z], [0.4, 0.06, 0.18], look("lamp", [0.8, 0.86, 1], 0.8));
      flares.push([edge * 2.4, top - 0.12, z, 0.9, 0.7, 0.8, 1, 0.2]);
    }
    flares.push(...edgeLamps(w, [edge * 3.4, y + 0.4, back + 0.3], [edge * 3.4, y + 0.4, back + 0.3], 1));
  }
  // The faded round mark in the floor, and uneven plates round it.
  signRound(w, [0, y + 0.02, -35.6], 2.5, "medal", [0.5, 0.38, 0.36], { open: 0.08 });
  for (const [x, z, half, long] of [[-0.9, -21.6, 1.7, 2.1], [1.2, -26.4, 1.5, 1.8], [-0.6, -31, 1.4, 1.5]]) {
    const corners = [[-half, long], [half * 0.7, long], [half, -long * 0.3], [half * 0.5, -long], [-half, -long * 0.8]].map(([one, two]) => {
      return [x + one, y + 0.016, z + two];
    });
    for (let index = 0; index < corners.length; index += 1) {
      w.bar(corners[index], corners[(index + 1) % corners.length], 0.07, 0.02, DARK);
    }
  }
  flares.push(tube(w, [-1.6, top - 0.36, -28.7], [1.6, top - 0.36, -28.7], [1, 0.74, 0.5], 0.6, 0.08));

  // The second stairs, down to the Hall.
  const roof = y + 3.2;
  stairs(w, [0, y, back], [0, LEVELS.gallery, HALL.front], 6, 15, FLOOR);
  for (const edge of [-1, 1]) {
    const wall = edge * 3;
    w.quad([wall, LEVELS.gallery, HALL.front], [wall, LEVELS.gallery, back], [wall, roof, back], [wall, roof - 0.8, HALL.front], PLASTER);
    w.quad([wall - edge * 0.03, LEVELS.gallery, HALL.front], [wall - edge * 0.03, LEVELS.gallery, back], [wall - edge * 0.03, y + 1.2, back], [wall - edge * 0.03, LEVELS.gallery + 1.4, HALL.front], BAND);
    w.bar([edge * 2.86, y + 0.9, back], [edge * 2.86, LEVELS.gallery + 0.9, HALL.front], 0.07, 0.07, DARK);
  }
  w.quad([-3, roof, back], [3, roof, back], [3, roof - 0.8, HALL.front], [-3, roof - 0.8, HALL.front], DARK);
  flares.push(tube(w, [-0.7, roof - 0.4, back - 3], [0.7, roof - 0.4, back - 3], [1, 0.76, 0.55], 0.5));
  return flares;
}

// The outline of the Hall from the left wall over the ceiling to the right one, and that
// of the ribs before it, which stand on the sunk floor's edge. Both are bent softly.
const VAULT = [[-12, -8], [-12, -6.6], [-11.5, -5], [-9.6, -2.8], [-6, -1.1], [0, -0.5], [6, -1.1], [9.6, -2.8], [11.5, -5], [12, -6.6], [12, -8]];
const RIB_LINE = [[-6.7, -10.15], [-7.5, -8.9], [-8.7, -7.4], [-9.25, -5.6], [-8.7, -3.9], [-7, -2.3], [-4, -1.35], [0, -1.05], [4, -1.35], [7, -2.3], [8.7, -3.9], [9.25, -5.6], [8.7, -7.4], [7.5, -8.9], [6.7, -10.15]];
// Where a set of three ribs stands, and where the wide bands are in front of the window.
const RIB_PLACES = [-52, -61.6, -71.6, -81.6];
const BLUE = look("stone", [0.42, 0.435, 0.48], 0.08);
const NIGHT = look("steel", [0.13, 0.13, 0.16], 0.06);
const TIMBER = look("wood", [0.36, 0.22, 0.17], 0.1);
const TILES = look("paving", [0.62, 0.575, 0.5], 0.1);

// A curved bar across the Hall: `line` bent softly, `deep` along the Hall, `thick` high.
function archOver(w, line, z, deep, thick, paint, options = {}) {
  const parts = [18, 28, 40][w.detail];
  const rows = [];
  for (let step = 0; step <= parts; step += 1) {
    const [x, y] = alongLine(line, step / parts);
    const [beforeX, beforeY] = alongLine(line, Math.max(step - 0.5, 0) / parts);
    const [afterX, afterY] = alongLine(line, Math.min(step + 0.5, parts) / parts);
    const size = Math.max(Math.hypot(afterX - beforeX, afterY - beforeY), 0.0001);
    const [outX, outY] = [(-(afterY - beforeY) / size) * thick * 0.5, ((afterX - beforeX) / size) * thick * 0.5];
    rows.push([[x - outX, y - outY, z - deep / 2], [x - outX, y - outY, z + deep / 2], [x + outX, y + outY, z + deep / 2], [x + outX, y + outY, z - deep / 2]]);
  }
  w.skin(rows, paint, { isRound: true, sharp: 0.8, ...options });
}

// The Hall: floors, walls, ribs, galleries and the window.
export function buildHall(w) {
  const flares = [];
  const { side, sunk, front, back, stepsFront, stepsBack } = HALL;
  const y = LEVELS.gallery;
  const low = LEVELS.hall;
  // The galleries round the sunk floor.
  slab(w, -side, side, stepsFront, front, y, FLOOR);
  slab(w, -side, side, back, stepsBack, y, FLOOR);
  slab(w, -side, -sunk, stepsBack, stepsFront, y, FLOOR);
  slab(w, sunk, side, stepsBack, stepsFront, y, FLOOR);
  slab(w, -sunk, sunk, stepsBack, stepsFront, low, TILES);
  // The wall and ceiling in one bent skin: cold concrete at the sides, dark above.
  const columns = [18, 26, 36][w.detail];
  const bays = [6, 8, 10][w.detail];
  const rows = [];
  for (let index = 0; index <= bays; index += 1) {
    const line = [];
    for (let step = 0; step <= columns; step += 1) {
      const [x, level] = alongLine(VAULT, step / columns);
      line.push([x, level, front + ((back - front) * index) / bays]);
    }
    rows.push(line);
  }
  w.skin(rows, BLUE, {
    sharp: 0.3, lookAt(row, column) {
      if (Math.abs(column + 0.5 - columns / 2) < columns * 0.16) {
        return NIGHT;
      }
      return BLUE;
    },
  });
  // Great slabs lean against the walls between the ribs, with a lit window in each gap.
  for (const edge of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      const z = front - 4.4 - index * 9.8;
      w.skin([[y, 11.8, 0], [-4.6, 10.6, 1.4], [-1.7, 7.6, 3.2]].map(([level, far, lean]) => {
        return [[edge * (far + 0.3), level, z + 2 - lean], [edge * (far - 0.7), level + 0.1, z + 1.6 - lean], [edge * (far - 0.7), level + 0.1, z - 1.4 - lean], [edge * (far + 0.3), level, z - 1.8 - lean]];
      }), BLUE, { isRound: true });
      const pane = [[11.94, y + 0.9, 0], [11.94, y + 0.9, -1.1], [11.7, y + 2.6, -1.1], [11.7, y + 2.6, 0]].map(([far, level, shift]) => {
        return [edge * far, level, z - 3.2 + shift];
      });
      w.quad(...pane, look("lamp", [0.4, 0.66, 1], 0.36));
      flares.push([edge * 11.5, y + 1.8, z - 3.75, 2, 0.35, 0.55, 1, 0.16]);
    }
  }
  // The ribs, three by three. The cloths of the three classes hang on their feet.
  const cloths = [[[0.66, 0.6, 0.5], "ring"], [[0.6, 0.09, 0.08], "vanguard"], [[0.8, 0.43, 0.09], "crucible"]];
  for (const place of RIB_PLACES) {
    for (let index = 0; index < 3; index += 1) {
      const z = place - (index - 1) * 1.05;
      archOver(w, RIB_LINE, z, 0.42, 0.34, NIGHT);
      if (place > stepsFront || place < stepsBack) {
        continue;
      }
      const [colour, name] = cloths[index];
      for (const edge of [-1, 1]) {
        // The cloth follows the bend of the rib.
        const parts = 6;
        const cloth = look("cloth", colour, 0.14);
        const at = (step, aside) => {
          const [x, level] = alongLine(RIB_LINE, 0.012 + (step / parts) * 0.2);
          return [edge * (Math.abs(x) - 0.24), level + 0.06, z + aside];
        };
        for (let step = 0; step < parts; step += 1) {
          w.quad(at(step, -0.4), at(step, 0.4), at(step + 1, 0.4), at(step + 1, -0.4), cloth);
        }
        const inwards = (spot) => {
          return add(spot, [-edge * 0.03, 0.02, 0]);
        };
        sign(w, [at(1, -0.36), at(1, 0.36), at(3, 0.36), at(3, -0.36)].map(inwards), name, colour, 0.14);
      }
    }
    for (const edge of [-1, 1]) {
      // A strut behind each set, and a cold lamp on it.
      w.bar([edge * 9.2, -5, place], [edge * 11.9, -4.6, place], 0.2, 0.2, NIGHT);
      w.box([edge * 7.3, -2.7, place + 1.4], [0.2, 0.16, 0.12], look("lamp", [0.6, 0.8, 1], 0.8));
      flares.push([edge * 7.3, -2.7, place + 1.5, 2.2, 0.45, 0.66, 1, 0.42]);
    }
  }
  // Long beams under the ceiling.
  for (const x of [-4.6, 0, 4.6]) {
    w.bar([x, -1.15, front], [x, -1.15, back + 9], 0.26, 0.3, NIGHT);
  }
  // The front wall round the way in.
  for (const edge of [-1, 1]) {
    w.quad([edge * 3, y, front], [edge * side, y, front], [edge * side, -2.9, front], [edge * 3, -1, front], DUSK);
  }
  w.quad([-3, -3, front], [3, -3, front], [4.6, -0.4, front], [-4.6, -0.4, front], DUSK);

  // Steps down into the middle: in front all across, and one flight at each side.
  stairs(w, [0, y, stepsFront], [0, low, stepsFront - 3.2], sunk * 2, 8, TILES);
  w.bar([-sunk, y + 0.02, stepsFront + 0.1], [sunk, y + 0.02, stepsFront + 0.1], 0.34, 0.12, look("steel", [0.3, 0.26, 0.25], 0.1));
  const flight = -77;
  for (const edge of [-1, 1]) {
    stairs(w, [edge * sunk, y, flight], [edge * (sunk - 2.6), low, flight], 4.4, 8, FLOOR, PLUM, low);
    // Under the galleries: dark boards, and low shelves with books in the middle bays.
    for (const [from, to, hasBooks] of [[stepsFront, -67.4, false], [-67.4, flight + 2.2, true], [flight - 2.2, -83.6, true], [-83.6, stepsBack, false]]) {
      const at = edge * (sunk - 0.02);
      w.quad([at, low, from], [at, low, to], [at, y, to], [at, y, from], TIMBER);
      if (hasBooks) {
        const face = edge * (sunk - 0.14);
        w.quad([face, low + 0.5, from - 0.5], [face, low + 0.5, to + 0.5], [face, low + 1.76, to + 0.5], [face, low + 1.76, from - 0.5], look("books", [0.4, 0.3, 0.2], 0.06));
        for (const level of [0.46, 1.8]) {
          w.bar([edge * (sunk - 0.2), low + level, from - 0.4], [edge * (sunk - 0.2), low + level, to + 0.4], 0.4, 0.08, TIMBER);
        }
      }
      w.bar([edge * (sunk - 0.06), y - 0.05, from], [edge * (sunk - 0.06), y - 0.05, to], 0.34, 0.26, NIGHT);
      w.railing([[edge * (sunk + 1.9), y, from], [edge * (sunk + 1.9), y, to]], NIGHT, { step: 2.1 });
      flares.push(...edgeLamps(w, [edge * (sunk - 0.25), y - 0.02, from - 0.4], [edge * (sunk - 0.25), y - 0.02, to + 0.4], 2));
    }
  }
  // Behind the table broad wooden steps lead up to the window, all across.
  stairs(w, [0, low, stepsBack + 3.4], [0, y, stepsBack], sunk * 2 - 1, 8, TIMBER, TIMBER, low);
  for (const edge of [-1, 1]) {
    w.quad([edge * sunk, low, stepsBack], [edge * (sunk - 0.6), low, stepsBack], [edge * (sunk - 0.6), y, stepsBack], [edge * sunk, y, stepsBack], TIMBER);
    w.railing([[edge * sunk, y, stepsBack - 0.4], [edge * 2.6, y, stepsBack - 0.4]], NIGHT, { step: 1.6 });
    // Slanted reading desks before the window.
    w.within([edge * 5.4, y, back + 3.4], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
      w.box([0, 0.5, 0], [2.2, 1, 0.5], NIGHT, "bottom");
      w.bar([-1, 1, 0.4], [-1, 1.5, -0.5], 0.08, 0.3, look("steel", [0.42, 0.4, 0.4], 0.2), { hasEnds: true });
      w.bar([1, 1, 0.4], [1, 1.5, -0.5], 0.08, 0.3, look("steel", [0.42, 0.4, 0.4], 0.2), { hasEnds: true });
    });
  }

  // The great window at the end: a wide, low arch of bent bars, open to the mountains,
  // with broad bands of warm wood and stone before it.
  const steel = look("steel", [0.3, 0.29, 0.31], 0.3);
  const arch = [[-10.6, y + 0.4], [-10.1, y + 1.7], [-8.6, y + 3.6], [-6.4, y + 5.2], [-3.4, y + 6], [0, y + 6.2], [3.4, y + 6], [6.4, y + 5.2], [8.6, y + 3.6], [10.1, y + 1.7], [10.6, y + 0.4]];
  const grown = (scale, lift) => {
    return arch.map(([x, level]) => {
      return [x * scale, y + 0.4 + (level - y - 0.4) * scale + lift];
    });
  };
  archOver(w, arch, back, 0.5, 0.34, steel);
  archOver(w, grown(1.035, 0.05), back + 2.4, 3.6, 0.3, look("stone", [0.6, 0.5, 0.44], 0.16));
  archOver(w, grown(1.075, 0.16), back + 6.2, 2.2, 0.6, TIMBER);
  const parts = 22;
  const line = [];
  for (let step = 0; step <= parts; step += 1) {
    line.push(alongLine(arch, step / parts));
  }
  for (let step = 0; step < parts; step += 1) {
    // The wall between the arch and the outline of the Hall.
    const out = (x) => {
      return Math.max(-side, Math.min(side, x * 1.4));
    };
    w.quad([line[step][0], line[step][1], back], [line[step + 1][0], line[step + 1][1], back], [out(line[step + 1][0]), 0, back], [out(line[step][0]), 0, back], PLUM);
  }
  for (const edge of [-1, 1]) {
    w.quad([edge * 10.6, y, back], [edge * side, y, back], [edge * side, 0, back], [edge * 10.6, y + 0.4, back], PLUM);
  }
  w.box([0, y + 0.2, back], [21.2, 0.4, 0.5], PLUM);
  // Thin bars fan out from the sill to the arch.
  for (const [from, share] of [[-8.6, 0.22], [-5.6, 0.36], [-2.6, 0.45], [2.6, 0.55], [5.6, 0.64], [8.6, 0.78]]) {
    const [x, level] = alongLine(arch, share);
    w.bar([from, y + 0.4, back], [x, level, back], 0.12, 0.14, steel);
  }
  for (const edge of [-1, 1]) {
    // The yellow lamps at the window's upper corners.
    w.box([edge * 7.2, y + 4.3, back + 4.4], [0.24, 0.2, 0.14], look("lamp", [1, 0.76, 0.3], 0.9));
    flares.push([edge * 7.2, y + 4.3, back + 4.6, 3, 1, 0.76, 0.26, 0.6]);
  }

  // The tall sculpture before it: two blades of black and gold that lean together over
  // a dark ball in a bright ring.
  const gilt = look("brass", [0.98, 0.76, 0.36], 0.6);
  const black = look("steel", [0.1, 0.1, 0.12], 0.3);
  const at = [0, y, back + 3.6];
  w.turned(at, [0, 1, 0], [[0, 1.3], [0.34, 1.2], [0.44, 0.7], [0.7, 0.5], [0.9, 0.02]], [10, 14, 18][w.detail], NIGHT);
  for (const edge of [-1, 1]) {
    const blade = [[0.5, 0.86, 0.95, 0.42], [1.8, 0.8, 0.82, 0.36], [3.6, 0.5, 0.52, 0.24], [5.9, 0.16, 0.14, 0.1]].map(([level, far, half, deep]) => {
      return [[edge * (far - half * 0.72), y + level, at[2] + deep], [edge * (far + half * 0.1), y + level, at[2] + deep * 0.8], [edge * (far + half * 0.6), y + level, at[2]], [edge * (far - half * 0.72), y + level, at[2] - deep]];
    });
    w.skin(blade, black, {
      isRound: true, sharp: 0.9, lookAt(row, column) {
        if (column === 1 || column === 3) {
          return gilt;
        }
        return black;
      },
    });
  }
  const ball = [];
  for (let step = 0; step <= 8; step += 1) {
    const angle = (step / 8) * Math.PI;
    ball.push([0.78 - Math.cos(angle) * 0.78, Math.max(Math.sin(angle) * 0.78, 0.02)]);
  }
  w.turned([0, y + 1.1, at[2] + 0.4], [0, 1, 0], ball, [12, 16, 22][w.detail], black);
  w.turned([0, y + 1.82, at[2] + 0.4], [0, 1, 0], [[0, 0.79], [0, 0.88], [0.12, 0.88], [0.12, 0.79]], [16, 24, 32][w.detail], look("steel", [0.75, 0.74, 0.72], 0.4));
  flares.push([0, y + 0.8, at[2] + 1.2, 2, 1, 0.74, 0.36, 0.24]);
  return flares;
}

// What stands in the Hall: the table with its lamps and charts, the patterned floor,
// cases, screens and seats.
export function buildHallThings(w) {
  const flares = [];
  const low = LEVELS.hall;
  const y = LEVELS.gallery;
  const centre = -75.6;
  const sides = [28, 40, 56][w.detail];
  const middle = [0, low + 0.02, centre];
  flatRing(w, middle, 0.02, 3.7, 0, Math.PI * 2, sides, look("stone", [0.6, 0.44, 0.13], 0.1));
  flatRing(w, middle, 3.7, 3.95, 0, Math.PI * 2, sides, look("steel", [0.24, 0.2, 0.18], 0.1));
  signRound(w, middle, 5.3, "medal", [0.62, 0.575, 0.5], { from: 0.76, to: 0.99, open: 0.1 });
  // Bands of the same rings in squares run along the floor's sides, between dark lines.
  const ring = signSheet("medal");
  const across = ring[2][0] - ring[0][0];
  for (const edge of [-1, 1]) {
    const [near, far] = [edge * 5.75, edge * 6.65];
    const count = 14;
    const from = -66.3;
    const each = (from - HALL.stepsBack - 3.5) / count;
    for (let index = 0; index < count; index += 1) {
      const [one, two] = [from - index * each, from - (index + 1) * each];
      // The top of the round sign, where its band is all but straight.
      const [middleX, topY] = [(ring[0][0] + ring[2][0]) / 2, ring[2][1]];
      const [wide, deep] = [across * 0.0632, across * 0.1];
      w.quad([near, low + 0.02, one], [near, low + 0.02, two], [far, low + 0.02, two], [far, low + 0.02, one], look("mark", [0.62, 0.575, 0.5], 0.1), [
        [middleX - wide, topY - deep], [middleX + wide, topY - deep], [middleX + wide, topY - across * 0.018], [middleX - wide, topY - across * 0.018],
      ]);
    }
    for (const x of [near, far]) {
      w.bar([x, low + 0.015, from], [x, low + 0.015, from - count * each], 0.09, 0.03, look("steel", [0.2, 0.16, 0.15], 0.1));
    }
  }

  // The long table: an uneven slab with a thick edge on dark feet.
  const outline = [[-1.7, 3.9], [1.4, 4.2], [2.3, 1.6], [2, -1.6], [2.4, -3.4], [-0.8, -4.4], [-2.3, -2.4], [-2, 0.6]];
  const top = look("steel", [0.42, 0.42, 0.5], 0.14);
  w.skin([low + 0.8, low + 0.84, low + 0.98, low + 1].map((level, row) => {
    const scale = [0.94, 1, 1, 0.99][row];
    return outline.map(([x, z]) => {
      return [x * scale, level, centre + z * scale];
    });
  }), look("wood", [0.32, 0.22, 0.17], 0.1), { isRound: true });
  for (let index = 1; index < outline.length - 1; index += 1) {
    const [one, two, three] = [outline[0], outline[index], outline[index + 1]].map(([x, z]) => {
      return [x * 0.99, low + 1, centre + z * 0.99];
    });
    w.quad(one, two, three, three, top, [[one[0], one[2]], [two[0], two[2]], [three[0], three[2]], [three[0], three[2]]]);
  }
  for (const z of [2.4, -2.6]) {
    w.box([0, low + 0.4, centre + z], [1.8, 0.8, 0.7], NIGHT, "top bottom");
  }
  // A round metal plate in the table's middle, and what lies round it.
  w.turned([0, low + 1, centre], [0, 1, 0], [[0, 0.62], [0.05, 0.6], [0.09, 0.4], [0.1, 0.02]], 16, look("steel", [0.42, 0.34, 0.3], 0.2));
  const kinds = ["map", "screen", "map"];
  const count = [8, 12, 16][w.detail];
  for (let index = 0; index < count; index += 1) {
    const along = 3.4 - (index / (count - 1)) * 6.8;
    let x = 0.75 + 0.5 * chanceAt(index, 1, 60);
    if (index % 2 === 0) {
      x = -x;
    }
    const z = centre + along;
    const size = 0.2 + 0.14 * chanceAt(index, 2, 60);
    const turn = (chanceAt(index, 3, 60) - 0.5) * 1.2;
    const at = (one, two) => {
      return [x + (one * Math.cos(turn) - two * Math.sin(turn)) * size, low + 1.012 + index * 0.0015, z + (one * Math.sin(turn) + two * Math.cos(turn)) * size];
    };
    if (index % 3 === 1) {
      // Charts of light lie between the papers.
      w.quad(at(-1, 1), at(1, 1), at(1, -1), at(-1, -1), look("lamp", [0.06, 0.32, 0.28], 0.2));
    } else {
      sign(w, [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], kinds[index % 3], [0.4, 0.34, 0.28], 0.2);
    }
    if (index % 4 === 0) {
      const foot = [x * 0.6, low + 1, z + 0.3];
      w.pipe([foot, add(foot, [0.05, 0.5, 0]), add(foot, [-0.3, 0.66, 0])], 0.02, NIGHT, 5);
      flares.push(tube(w, add(foot, [-0.5, 0.62, 0]), add(foot, [-0.18, 0.68, 0]), [1, 0.86, 0.6], 0.8, 0.05));
    }
    // Rolled maps.
    if (index % 2 === 0) {
      const roll = [x * 0.5, low + 1.04, z - 0.2];
      w.pipe([roll, add(roll, [Math.cos(turn) * 0.7, 0, Math.sin(turn) * 0.7])], 0.035, look("wood", [0.6, 0.46, 0.32], 0.2), 5);
    }
  }
  // Two chairs drawn up to it.
  for (const [x, z, turn] of [[-3.1, 1.2, 1.4], [3.2, -1.4, -1.5]]) {
    w.within([x, low, centre + z], [Math.cos(turn), 0, -Math.sin(turn)], [0, 1, 0], [Math.sin(turn), 0, Math.cos(turn)], () => {
      w.box([0, 0.44, 0], [0.6, 0.1, 0.6], TIMBER);
      w.box([0, 0.86, -0.27], [0.56, 0.8, 0.08], TIMBER);
      w.box([0, 0.2, 0], [0.42, 0.4, 0.42], NIGHT, "top bottom");
    });
  }

  // Benches with screens, white cases, crates and seats along the walls.
  const white = look("steel", [0.74, 0.76, 0.8], 0.16);
  for (const edge of [-1, 1]) {
    for (let index = 0; index < 7; index += 1) {
      const z = -51.4 - index * 6;
      if (Math.abs(z + 77) > 2.6) {
        table(w, [edge * 11, y, z], [1.1, 0.95, 2.8], NIGHT);
        w.box([edge * 11, y + 0.4, z - 0.5], [0.9, 0.7, 1.2], NIGHT, "bottom");
      }
      if (index % 2 === 1) {
        w.box([edge * 11, y + 1.3, z], [0.12, 0.5, 0.76], NIGHT);
        signAt(w, [edge * 10.92, y + 1.3, z], [-edge, 0.0001], 0.66, 0.42, ["hologram", "screen"][Math.floor(index / 2) % 2], [0.3, 0.5, 0.6], 0.1);
        flares.push([edge * 10.8, y + 1.3, z, 0.9, 0.5, 0.7, 1, 0.12]);
      } else {
        crate(w, [edge * 10.8, y, z - 2.8], [1, 1 + 0.5 * (index % 3), 1.3], white, 0.1 * (index % 3));
        crate(w, [edge * 10.9, y, z - 4], [0.9, 0.7, 0.9], NIGHT, -0.2);
      }
    }
    sofa(w, [edge * 10.6, y, -94], [-edge, 0.0001], 2.2, look("cloth", [0.4, 0.1, 0.09], 0.14));
  }
  for (const x of [-5.6, 5.6]) {
    crate(w, [x, y, -49.6], [1.6, 1, 1], WOOD, x * 0.05);
  }
  // Seams of metal in the floor before the steps, as wide as the way in.
  for (const edge of [-1, 1]) {
    w.bar([edge * 3, y + 0.01, HALL.front], [edge * 4.6, y + 0.01, HALL.stepsFront + 0.3], 0.12, 0.03, look("steel", [0.2, 0.18, 0.18], 0.1));
  }
  flares.push(...buildHallClutter(w));
  return flares;
}
