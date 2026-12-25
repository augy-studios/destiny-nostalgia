// Explore: the Hangar of the Tower of the first Destiny and the way down to it: the
// padded passage, the wide hall with its pit and slanted frames, the corner of Dead
// Orbit, the glass room of the Future War Cult, and the ships.
import { CULT, HANGAR, LEVELS, LOUNGE_BAR, PASSAGE, PIT, RIGHT_DOOR } from "./tower-one-plan.js";
import { PAINTS, crate, floorOf, look, rack, roundWall, sign, signAt, slab, sofa, stairs, table, tube } from "./tower-one-parts.js";
import { buildHangarClutter } from "./tower-one-clutter.js";
import { add, chanceAt } from "./spacewalk-welder.js";

const IN = 0.18;
const DARK = look("steel", [0.21, 0.21, 0.26], IN);
const FRAME = look("steel", [0.31, 0.32, 0.4], IN);
const PALE = look("steel", [0.66, 0.68, 0.74], IN);
const DECK = look("deck", [0.4, 0.4, 0.46], IN);
const PLATES = look("panel", [0.24, 0.25, 0.31], IN);
const YELLOW = look("steel", [0.7, 0.5, 0.05], IN);
const RED = look("cloth", [0.62, 0.1, 0.09], IN);
const WHITE = [0.86, 0.92, 1];
const Y = LEVELS.hangar;

// The two sides of the passage at each of its corners.
function passageSides(half) {
  return PASSAGE.map(([x, z], index) => {
    const before = PASSAGE[Math.max(index - 1, 0)];
    const after = PASSAGE[Math.min(index + 1, PASSAGE.length - 1)];
    const one = Math.atan2(x - before[0], z - before[1]);
    const two = Math.atan2(after[0] - x, after[1] - z);
    let from = one;
    let to = two;
    if (index === 0) {
      from = two;
    }
    if (index === PASSAGE.length - 1) {
      to = one;
    }
    let turn = to - from;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const way = from + turn / 2;
    const size = half / Math.max(Math.cos(turn / 2), 0.4);
    const side = [Math.cos(way) * size, -Math.sin(way) * size];
    return [[x - side[0], z - side[1]], [x + side[0], z + side[1]]];
  });
}

// The way from the plaza's right door down to the Hangar.
export function buildPassage(w) {
  const flares = [];
  const levels = [LEVELS.door, LEVELS.door, LEVELS.door, Y, Y, Y];
  const sides = passageSides(2.5);
  const quilt = look("quilt", [0.5, 0.36, 0.28], IN);
  const plum = look("stone", [0.5, 0.42, 0.42], IN);
  // The first door comes straight through the wall of the plaza.
  sides[0] = [[37.6, 3.6], [37.6, 10.4]];
  const first = Math.atan2(1, 0);
  if (first > 0) {
    const [left, right] = sides[1];
    if (left[1] > right[1]) {
      sides[0].reverse();
    }
  }
  for (let index = 0; index < PASSAGE.length - 1; index += 1) {
    const [low, next] = [levels[index], levels[index + 1]];
    const [[leftX, leftZ], [rightX, rightZ]] = sides[index];
    const [[toLeftX, toLeftZ], [toRightX, toRightZ]] = sides[index + 1];
    const high = 4;
    for (const [fromX, fromZ, toX, toZ, side] of [[leftX, leftZ, toLeftX, toLeftZ, 0], [rightX, rightZ, toRightX, toRightZ, 1]]) {
      let upper = quilt;
      if (index === 3 || (index === 4 && side === 0)) {
        upper = PALE;
      }
      const at = (share, level) => {
        return [fromX + (toX - fromX) * share, low + (next - low) * share + level, fromZ + (toZ - fromZ) * share];
      };
      // Dark padding above a skirting, or white lockers on the lower corridor.
      w.quad(at(0, 0), at(1, 0), at(1, 0.5), at(0, 0.5), plum);
      w.quad(at(0, 0.5), at(1, 0.5), at(1, high), at(0, high), upper);
      const length = Math.hypot(toX - fromX, toZ - fromZ);
      const count = Math.max(1, Math.round(length / 3.2));
      for (let post = 0; post <= count; post += 1) {
        w.bar(at(post / count, 0), at(post / count, high), 0.24, 0.24, DARK, { up: [1, 0, 0.01] });
      }
      if (index === 2) {
        // The handrail beside the stairs.
        const into = [(side * -2 + 1) * -0.16, 0, 0];
        w.bar(add(at(0.02, 0.95), into), add(at(0.98, 0.95), into), 0.07, 0.07, PALE);
      }
      if (upper === PALE) {
        for (let locker = 0; locker < count * 2; locker += 1) {
          const spot = at((locker + 0.5) / (count * 2), 2.9);
          w.box(spot, [0.3, 0.12, 0.3], look("lamp", WHITE, 0.4));
        }
      }
    }
    const top = (share) => {
      return low + (next - low) * share + high;
    };
    w.quad([leftX, top(0), leftZ], [rightX, top(0), rightZ], [toRightX, top(1), toRightZ], [toLeftX, top(1), toLeftZ], DARK);
    if (index !== 2) {
      // Not over the edge of the Hangar's own floor.
      w.quad([leftX, low, leftZ], [rightX, low, rightZ], [Math.min(toRightX, HANGAR.left), next, toRightZ], [Math.min(toLeftX, HANGAR.left), next, toLeftZ], look("deck", [0.5, 0.48, 0.5], IN));
    }
    const middle = [(leftX + rightX + toLeftX + toRightX) / 4, (top(0) + top(1)) / 2 - 0.12, (leftZ + rightZ + toLeftZ + toRightZ) / 4];
    flares.push(tube(w, add(middle, [-0.6, 0, 0]), add(middle, [0.6, 0, 0]), [1, 0.86, 0.68], 0.72, 0.12));
  }
  const [from, to] = [PASSAGE[2], PASSAGE[3]];
  stairs(w, [from[0], LEVELS.door, from[1]], [to[0], Y, to[1]], 4.9, 36, look("deck", [0.5, 0.48, 0.5], IN));
  // Crates and a dark mat on the last stretch.
  crate(w, [43, Y, -26.3], [1.1, 0.8, 0.8], PALE, 0.1);
  crate(w, [45.2, Y, -26.3], [0.9, 1.2, 0.8], DARK, -0.1);
  crate(w, [52, Y, -23.7], [1.6, 0.7, 0.8], PALE, 0);
  slab(w, 48, 57, -25.9, -24.1, Y + 0.02, look("steel", [0.16, 0.16, 0.18], IN));
  signAt(w, [39.4, Y + 2, -21], [1, 0.0001], 1.6, 1.6, "arrow", [0.66, 0.68, 0.74], IN);
  return flares;
}

// The bent outline of the Hangar from the left wall over the roof to the open side.
const OUTLINE = [[61, -5], [61, 1.5], [66, 8.5], [72, 12.4], [92, 13], [108, 12.4], [114.4, 7.6], [118, -5]];

// The frames stand every 9.4 m. The open side has two wide gaps without them.
const FRAMES = 11;
const OPEN = { front: -12.4, back: -50 };
// The middle of the pit, where the lift is.
const LIFT = [(PIT.left + PIT.right) / 2, (PIT.front + PIT.back) / 2];

function frameZ(index) {
  return HANGAR.front + ((HANGAR.back - HANGAR.front) * index) / (FRAMES - 1);
}

// A jack before the leaning wall: a block, two upright rails with a slide between them,
// and the thick arm on top that pushes against the roof, with hoses.
function buildJack(w, z, flares) {
  // A red lamp blinks on each.
  w.box([110.7, 3.1, z], [0.3, 0.3, 0.5], look("lamp", [1, 0.1, 0.16], 0.8));
  flares.push([110.4, 3.1, z, 1.7, 1, 0.12, 0.18, -0.6]);
  w.box([111.6, Y + 0.5, z], [2, 1, 1.8], DARK, "bottom");
  w.box([111.6, Y + 1.1, z], [1.5, 0.3, 1.4], FRAME);
  for (const side of [-1, 1]) {
    w.bar([111.6, Y + 1, z + side * 0.42], [111, 4.4, z + side * 0.42], 0.26, 0.4, PALE, { up: [1, 0, 0] });
  }
  w.bar([111.5, Y + 1, z], [110.9, 4, z], 0.5, 0.3, DARK, { up: [1, 0, 0] });
  for (const level of [-2.4, 0.2, 2.8]) {
    w.box([111.4 - (level + 5) * 0.06, level, z], [0.7, 0.36, 1.3], FRAME);
  }
  w.turned([111, 3.8, z], [-0.34, 1, 0], [[0, 0.02], [0, 0.6], [0.5, 0.72], [2, 0.72], [2.2, 0.56], [2.6, 0.56], [2.8, 0.74], [3.4, 0.74], [3.5, 0.3], [5, 0.3]], [8, 12, 16][w.detail], PALE);
  w.turned([111, 3.8, z], [-0.34, 1, 0], [[0.9, 0.78], [1.5, 0.78]], [8, 12, 16][w.detail], DARK);
  for (const side of [-1, 1]) {
    w.pipe([[110.6, 6, z + side * 0.5], [110, 4.6, z + side * 1], [110.6, 2.4, z + side * 0.9], [111.4, 0.4, z + side * 0.6]], 0.07, DARK, 5);
  }
}

// The hall itself: floor, pit, frames, roof, the open side and the end walls.
export function buildHangar(w) {
  const flares = [];
  const { left, back, front, nook, nookFront, nookBack } = HANGAR;
  const edge = 118;
  // The floor round the pit, and the sill that runs out into the air.
  slab(w, left, PIT.left, back, front, Y, DECK);
  slab(w, PIT.right, edge, back, front, Y, DECK);
  slab(w, PIT.left, PIT.right, PIT.front, front, Y, DECK);
  slab(w, PIT.left, PIT.right, back, PIT.back, Y, DECK);
  slab(w, nook, left, nookBack, nookFront, Y, DECK);
  floorOf(w, [[edge, OPEN.back + 1, OPEN.front - 1], [edge + 7, OPEN.back + 5, OPEN.front - 5]], Y, DECK);
  w.skin([[Y, 0], [Y - 1.4, -0.6]].map(([level, out]) => {
    return [[edge, OPEN.back + 1], [edge + 7 + out, OPEN.back + 5], [edge + 7 + out, OPEN.front - 5], [edge, OPEN.front - 1]].map(([x, z]) => {
      return [x, level, z];
    });
  }), PLATES);

  // The pit: plates, a lit edge, girders and a round lift at its floor.
  const deep = Y - PIT.depth;
  // Rain and oil stand in it.
  slab(w, PIT.left, PIT.right, PIT.back, PIT.front, deep, look("water", [0.1, 0.11, 0.17], 0.12));
  const corners = [[PIT.left, PIT.front], [PIT.right, PIT.front], [PIT.right, PIT.back], [PIT.left, PIT.back]];
  corners.forEach(([x, z], index) => {
    const [toX, toZ] = corners[(index + 1) % 4];
    w.quad([x, deep, z], [toX, deep, toZ], [toX, Y, toZ], [x, Y, z], PLATES);
    w.bar([x, Y + 0.05, z], [toX, Y + 0.05, toZ], 0.5, 0.3, FRAME, { hasEnds: true });
    const count = 9;
    for (let step = 0; step < count; step += 1) {
      const one = (step + 0.2) / count;
      const two = (step + 0.8) / count;
      const into = [Math.sign(LIFT[0] - (x + toX) / 2) * 0.3, 0, Math.sign(LIFT[1] - (z + toZ) / 2) * 0.3];
      if (x === toX) {
        into[2] = 0;
      } else {
        into[0] = 0;
      }
      const at = (share, level) => {
        return add([x + (toX - x) * share, level, z + (toZ - z) * share], into);
      };
      if (index === 1) {
        flares.push(tube(w, at(one, Y - 0.12), at(two, Y - 0.12), WHITE, 0.95, 0.14));
      }
      w.bar(at(one, deep), at(one, Y - 0.3), 0.3, 0.3, DARK, { up: [1, 0, 0.01] });
      // Dark hatches with small red and violet lights in the wall.
      if (step % 2 === 0) {
        w.bar(at(one + 0.03, Y - 2.4), at(two, Y - 2.4), 0.16, 1.4, DARK, { hasEnds: true });
        const spot = add(at((one + two) / 2, Y - 3.5), [into[0] * 0.4, 0, into[2] * 0.4]);
        w.box(spot, [0.14, 0.14, 0.14], look("lamp", [[1, 0.1, 0.2], [0.6, 0.3, 1]][(step / 2) % 2], 0.8));
        flares.push([...spot, 1.1, ...[[1, 0.1, 0.2], [0.6, 0.3, 1]][(step / 2) % 2], 0.4]);
      }
    }
  });

  // Walls and roof between the frames.
  const pane = look("glass", [0.36, 0.44, 0.6], 0.5);
  const sky = look("lamp", [0.6, 0.54, 0.86], 0.3);
  for (let index = 0; index < FRAMES - 1; index += 1) {
    const [one, two] = [frameZ(index), frameZ(index + 1)];
    const isOpen = two < OPEN.front && one > OPEN.back - 1;
    for (let side = 0; side < OUTLINE.length - 1; side += 1) {
      const [[x, y], [nextX, nextY]] = [OUTLINE[side], OUTLINE[side + 1]];
      if (isOpen && side > 4) {
        continue;
      }
      if (side === 0 && one > -40 && two < -20) {
        continue;
      }
      if (side === 0 && one < nookFront + 4 && two > nookBack - 4) {
        continue;
      }
      if (side > 4 || (side === 1 && index % 3 === 1)) {
        // Bright windows low in the slanted walls.
        const at = (share, z) => {
          return [x + (nextX - x) * share, y + (nextY - y) * share, z];
        };
        const [low, high] = [0.1, 0.86];
        w.quad(at(0, one), at(0, two), at(low, two), at(low, one), PLATES);
        w.quad(at(high, one), at(high, two), at(1, two), at(1, one), PLATES);
        // Dark leaning doors with crossed braces stand between bright openings.
        const parts = 4;
        for (let part = 0; part < parts; part += 1) {
          const [from, to] = [part, part + 1].map((step) => {
            return one + ((two - one) * step) / parts;
          });
          if (side > 4 && part % 2 === 0) {
            w.quad(at(low, from), at(low, to), at(high, to), at(high, from), PLATES);
            w.bar(at(low, from), at((low + high) / 2, to), 0.12, 0.2, FRAME, { up: [1, 0.4, 0] });
            w.bar(at((low + high) / 2, to), at(high, from), 0.12, 0.2, FRAME, { up: [1, 0.4, 0] });
          } else if (side > 4) {
            w.quad(at(low, from), at(low, to), at(high, to), at(high, from), sky);
          } else {
            w.quad(at(low, from), at(low, to), at(high, to), at(high, from), pane);
          }
          w.bar(at(low, from), at(high, from), 0.3, 0.44, FRAME, { up: [0, 0, 1] });
        }
        w.bar(at(low, one), at(low, two), 0.3, 0.4, FRAME);
      } else {
        w.quad([x, y, one], [x, y, two], [nextX, nextY, two], [nextX, nextY, one], PLATES);
      }
    }
  }
  // The left wall beside the door and the nook, where the bays are cut.
  const wall = (from, to, low, high) => {
    w.quad([left, low, from], [left, low, to], [left, high, to], [left, high, from], PLATES);
  };
  wall(frameZ(1), frameZ(2), Y, -1);
  wall(frameZ(1), -22.4, -1, 1.5);
  for (let index = 0; index < FRAMES; index += 1) {
    const z = frameZ(index);
    const isOpen = z < OPEN.front + 1 && z > OPEN.back - 1 && index > 1 && index < 5;
    for (let side = 0; side < OUTLINE.length - 1; side += 1) {
      if (isOpen && side > 4) {
        continue;
      }
      const into = ([x, y]) => {
        return [92 + (x - 92) * 0.965, y - 0.3, z];
      };
      w.bar(into(OUTLINE[side]), into(OUTLINE[side + 1]), 0.7, 1.1, FRAME, { up: [0, 0, 1] });
    }
    // Great jacks hold the slanted frames, but not in the bar.
    if (z < OPEN.back && z > LOUNGE_BAR.front) {
      buildJack(w, z, flares);
      if (z - 4.7 > LOUNGE_BAR.front) {
        buildJack(w, z - 4.7, flares);
      }
    }
    if (index > 0 && index < FRAMES - 1) {
      for (const x of [78, 88, 98]) {
        const from = [x, 12.1, z + 3.4];
        w.box(add(from, [0, 0.16, 0]), [1.5, 0.3, 2.6], DARK);
        // Six small panes of light in each.
        for (const [aside, along] of [[-0.3, -0.74], [0.3, -0.74], [-0.3, 0], [0.3, 0], [-0.3, 0.74], [0.3, 0.74]]) {
          w.box(add(from, [aside, 0, along]), [0.46, 0.14, 0.6], look("lamp", WHITE, 0.95), "top");
        }
        flares.push([x, 11.9, z + 3.4, 3.4, ...WHITE, 0.36], [x, 11.4, z + 3.4, 9, 0.6, 0.6, 1, 0.13]);
      }
    }
  }
  for (const x of [74, 84, 94, 104]) {
    w.bar([x, 11.5, front], [x, 11.5, back], 0.34, 0.6, FRAME);
  }
  // The round frame of the open side: a thick bent rim.
  const rim = [];
  for (let step = 0; step <= 28; step += 1) {
    const angle = (step / 28) * Math.PI * 2;
    const round = (value) => {
      return Math.sign(value) * Math.abs(value) ** 0.42;
    };
    const across = round(Math.cos(angle));
    const up = round(Math.sin(angle));
    const middle = (OPEN.front + OPEN.back) / 2;
    const level = 3.5 + up * 8.4;
    let x = 117 - Math.max(0, level - 1) * 0.55;
    if (level < 0) {
      x = 117.8;
    }
    rim.push([x, level, middle + across * ((OPEN.front - OPEN.back) / 2 - 0.4)]);
  }
  for (let step = 0; step < 28; step += 1) {
    w.bar(rim[step], rim[step + 1], 1.5, 1.2, FRAME, { up: [1, 0.3, 0], hasEnds: true });
    if (step % 2 === 0) {
      const level = rim[step];
      w.box(add(level, [-0.75, 0, 0]), [0.12, 0.4, 0.4], look("lamp", [1, 0.5, 0.2], 0.4));
    }
  }

  // The two end walls, with ribs.
  for (const z of [front, back]) {
    const places = OUTLINE.map(([x, y]) => {
      return [x, y, z];
    });
    for (let step = 1; step < places.length - 1; step += 1) {
      w.quad(places[0], places[step], places[step + 1], places[step + 1], PLATES, [places[0], places[step], places[step + 1], places[step + 1]].map(([x, y]) => {
        return [x, y];
      }));
    }
    const into = Math.sign(-50 - z);
    for (let x = 65; x < 116; x += 6.2) {
      w.bar([x, Y, z + into * 0.3], [x, 10, z + into * 0.3], 0.6, 0.6, FRAME, { up: [0, 0, 1] });
    }
  }
  // Arrows, dashes and numbers on the floor.
  const under = [0.4, 0.4, 0.46];
  const mark = (x, z, wide, long, turn, name) => {
    const at = (one, two) => {
      return [x + Math.cos(turn) * one * wide - Math.sin(turn) * two * long, Y + 0.02, z + Math.sin(turn) * one * wide + Math.cos(turn) * two * long];
    };
    sign(w, [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], name, under, IN);
  };
  for (let index = 0; index < 5; index += 1) {
    mark(67.6 + 0.6 * (index % 2), -17 - index * 9, 1.3, 1.3, Math.PI / 2, "arrow");
  }
  for (const x of [84, 104]) {
    mark(x, -17, 1.8, 1.8, Math.PI, "arrow");
  }
  mark(111, -30, 1.8, 1.6, 0, "arrow");
  // Red and dark dashes run round the pit.
  const dash = look("steel", [0.46, 0.1, 0.1], IN);
  const black = look("cloth", [0.16, 0.14, 0.16], IN);
  const dashes = (from, to) => {
    const way = [to[0] - from[0], to[1] - from[1]];
    const size = Math.hypot(way[0], way[1]);
    const count = Math.round(size / 0.9);
    const across = [(-way[1] / size) * 0.13, (way[0] / size) * 0.13];
    for (let index = 0; index < count; index += 1) {
      const at = (share, side) => {
        return [from[0] + way[0] * ((index + share) / count) + across[0] * side, Y + 0.02, from[1] + way[1] * ((index + share) / count) + across[1] * side];
      };
      w.quad(at(0, 1), at(0.5, 1), at(0.5, -1), at(0, -1), dash);
      if (index % 3 === 0) {
        w.quad(at(0.5, 1), at(1, 1), at(1, -1), at(0.5, -1), black);
      }
    }
  };
  dashes([PIT.left - 1.1, PIT.front + 1.1], [PIT.left - 1.1, PIT.back - 1.1]);
  dashes([PIT.left - 1.1, PIT.front + 1.1], [PIT.right + 1.1, PIT.front + 1.1]);
  dashes([PIT.left - 1.1, PIT.back - 1.1], [PIT.right + 1.1, PIT.back - 1.1]);
  return flares;
}

const BROWN = look("stone", [0.42, 0.34, 0.33], IN);

// Dead Orbit's corner in the nook: a round pattern, red cloth, hanging nets.
export function buildNook(w) {
  const flares = [];
  const { left, nook, nookFront, nookBack } = HANGAR;
  const top = 1.5;
  w.quad([nook, Y, nookFront], [nook, Y, nookBack], [nook, top, nookBack], [nook, top, nookFront], BROWN);
  for (const z of [nookFront, nookBack]) {
    w.quad([nook, Y, z], [left, Y, z], [left, top, z], [nook, top, z], BROWN);
  }
  slab(w, nook, left, nookBack, nookFront, top, DARK);
  // Beside the nook the wall of the hall goes on.
  for (const [from, to] of [[frameZ(3), nookFront], [nookBack, frameZ(6)]]) {
    w.quad([left, Y, from], [left, Y, to], [left, top, to], [left, top, from], PLATES);
  }
  sign(w, [[55, Y + 0.02, -42.6], [63, Y + 0.02, -42.6], [63, Y + 0.02, -50.6], [55, Y + 0.02, -50.6]], "orbit", [0.44, 0.45, 0.5], IN + 0.05);
  slab(w, 54, 58.6, -53.4, -50.2, Y + 0.03, look("rug", [0.5, 0.08, 0.07], IN));
  sofa(w, [55.4, Y, -53.2], [0.0001, 1], 3.6, look("cloth", [0.5, 0.2, 0.12], IN));
  sofa(w, [53.9, Y, -48], [1, 0.0001], 3, look("cloth", [0.2, 0.18, 0.2], IN));
  table(w, [55.8, Y, -44], [1.2, 0.95, 2.6], DARK);
  for (let index = 0; index < 5; index += 1) {
    w.box([55.5 + 0.4 * (index % 2), Y + 1.1, -45 + index * 0.5], [0.24, 0.3, 0.3], look("lamp", [1, 0.6, 0.3], 0.26));
  }
  crate(w, [54.2, Y, -40.6], [1.3, 1.3, 1.3], DARK, 0.1);
  crate(w, [54.2, Y + 1.3, -40.6], [1, 1, 1], BROWN, -0.2);
  crate(w, [59.6, Y, -40.2], [1.6, 1, 1.1], DARK, 0);
  rack(w, [53.5, Y, -50.4], [1, 0.0001], [3, 2.6], 21, IN);
  rack(w, [57.4, Y, -39.5], [0.0001, -1], [3.6, 3], 23, IN);
  rack(w, [59.4, Y, -53.6], [0.0001, 1], [2, 3.2], 25, IN);
  signAt(w, [53.06, Y + 4, -46.5], [1, 0.0001], 3.2, 3.2, "orbit", [0.42, 0.34, 0.33], IN);
  for (let index = 0; index < 5; index += 1) {
    // Long rolls of cloth and hoses hang on the wall.
    w.turned([53.3, Y + 2.2, -43.4 + index * 0.5], [0, 1, 0], [[0, 0.02], [0, 0.13], [2.2 + 0.4 * (index % 2), 0.16], [2.4, 0.02]], 7, look("cloth", [0.4 - 0.05 * index, 0.12, 0.1], IN));
  }
  for (const [x, z] of [[55, -52], [57.6, -52.4], [54.6, -46]]) {
    w.quad([x - 1, top - 0.05, z], [x + 1, top - 0.05, z + 0.4], [x + 0.6, top - 3, z + 0.3], [x - 0.5, top - 2.6, z], look("net", [0.12, 0.11, 0.11], IN));
  }
  for (const z of [-43, -47, -51]) {
    // The red beams that slant over it.
    w.bar([nook + 0.4, top - 2.4, z], [left + 0.6, top - 0.2, z], 0.5, 0.7, look("steel", [0.62, 0.12, 0.09], IN), { up: [0, 0, 1] });
  }
  for (const [x, z] of [[56, -50], [58.6, -44]]) {
    w.pipe([[x, top, z], [x, top - 0.9, z]], 0.02, DARK, 4);
    w.box([x, top - 1, z], [0.36, 0.14, 0.36], look("lamp", [1, 0.8, 0.56], 0.95));
    flares.push([x, top - 1.05, z, 1.9, 1, 0.8, 0.56, 0.4]);
  }

  return flares;
}

// The glass room of the Future War Cult on its platform, with a ramp of plates.
export function buildCult(w) {
  const flares = [];
  const y = LEVELS.cult;
  const roof = y + 4.4;
  slab(w, CULT.left, CULT.right, CULT.back, CULT.front, y, look("deck", [0.4, 0.4, 0.46], IN));
  slab(w, CULT.left, CULT.right, CULT.back, CULT.front, y - 0.5, DARK);
  slab(w, CULT.left, CULT.right, CULT.back, CULT.front, roof, DARK);
  w.bar([CULT.left, y - 0.25, CULT.front], [CULT.right, y - 0.25, CULT.front], 0.4, 0.5, FRAME, { hasEnds: true });
  w.bar([CULT.right, y - 0.25, CULT.front], [CULT.right, y - 0.25, CULT.back], 0.4, 0.5, FRAME, { hasEnds: true });
  const glass = look("lattice", [0.3, 0.3, 0.36], 0.2);
  for (let index = 0; index <= 7; index += 1) {
    const x = CULT.left + (CULT.right - CULT.left) * (index / 7);
    w.bar([x, y, CULT.front - 0.2], [x, roof, CULT.front - 0.2], 0.24, 0.24, FRAME, { up: [0, 0, 1] });
    if (index < 7 && index !== 5) {
      w.quad([x, y + 1, CULT.front - 0.2], [x + 4, y + 1, CULT.front - 0.2], [x + 4, roof, CULT.front - 0.2], [x, roof, CULT.front - 0.2], glass);
      w.quad([x, y, CULT.front - 0.2], [x + 4, y, CULT.front - 0.2], [x + 4, y + 1, CULT.front - 0.2], [x, y + 1, CULT.front - 0.2], PLATES);
    }
    w.bar([x, Y, CULT.front - 1], [x, y - 0.5, CULT.front - 1], 0.4, 0.4, FRAME, { up: [0, 0, 1] });
  }
  for (let index = 0; index < 4; index += 1) {
    const z = CULT.front - 4.6 * index;
    w.quad([CULT.right, y, z - 0.2], [CULT.right, y, z - 4.4], [CULT.right, roof, z - 4.4], [CULT.right, roof, z - 0.2], glass);
  }
  w.quad([CULT.left, y, CULT.front], [CULT.left, y, CULT.back], [CULT.left, roof, CULT.back], [CULT.left, roof, CULT.front], PLATES);
  signAt(w, [83, roof + 0.9, CULT.front + 0.02], [0.0001, 1], 3, 3, "cult", [0.25, 0.25, 0.3], IN);
  // Benches with bright screens and a coil that glows in its middle.
  for (const [x, z] of [[72, -84], [72, -91], [78, -95], [86, -95]]) {
    table(w, [x, y, z], [1.4, 0.9, 1.4], PALE);
    signAt(w, [x, y + 1.6, z], [83 - x, -86 - z], 1.4, 1, "screen", [0.4, 0.7, 1], 0.3);
    flares.push([x, y + 1.6, z, 1.4, 0.4, 0.7, 1, 0.2]);
  }
  // Racks, a long table with a map of light, and thick cables under the roof.
  for (const [x, seed] of [[75.4, 31], [82, 33], [89.6, 35], [94, 37]]) {
    rack(w, [x, y, CULT.back + 0.4], [0.0001, 1], [3.6, 2.8], seed, IN);
  }
  for (const [z, seed] of [[-81, 39], [-87.6, 41]]) {
    rack(w, [CULT.left + 0.4, y, z], [1, 0.0001], [3, 2.8], seed, IN);
  }
  w.box([81, y + 0.45, -87], [5, 0.9, 2.2], DARK, "bottom");
  w.quad([78.8, y + 0.92, -86.2], [83.2, y + 0.92, -86.2], [83.2, y + 0.92, -87.8], [78.8, y + 0.92, -87.8], look("lamp", [0.3, 0.2, 0.75], 0.42));
  w.turned([81, y + 1.5, -87], [0, 1, 0], [[0, 0.04], [0.2, 0.42], [0.5, 0.56], [0.8, 0.42], [1, 0.04]], 12, look("lamp", [0.5, 0.34, 1], 0.42));
  flares.push([81, y + 2, -86.4, 2.6, 0.5, 0.34, 1, 0.4]);
  for (const x of [73, 79, 87, 94]) {
    w.pipe([[x, roof - 0.2, CULT.front], [x + 0.6, roof - 0.5, -87], [x, roof - 0.2, CULT.back]], 0.13, DARK, 6);
    w.quad([x, y + 1.4, CULT.back + 0.86], [x + 1.3, y + 1.4, CULT.back + 0.86], [x + 1.3, y + 4, CULT.back + 0.86], [x, y + 4, CULT.back + 0.86], look("cloth", [[0.62, 0.42, 0.1], [0.56, 0.12, 0.1], [0.24, 0.24, 0.46], [0.6, 0.58, 0.54]][Math.round((x - 73) / 7)], IN));
  }
  w.turned([90, y, -88], [0, 1, 0], [[0, 1.6], [0.4, 1.5], [0.5, 0.6], [2.6, 0.5], [2.8, 1.2], [3.2, 1.2], [3.3, 0.02]], 14, DARK);
  w.turned([90, y + 0.9, -88], [0, 1, 0], [[0, 0.62], [1.4, 0.62]], 14, look("lamp", [0.55, 0.35, 1], 0.6));
  flares.push([90, y + 1.6, -87.2, 3, 0.55, 0.35, 1, 0.4]);
  for (const x of [74, 82, 90]) {
    flares.push(tube(w, [x - 1.4, roof - 0.14, -87], [x + 1.4, roof - 0.14, -87], [1, 0.9, 0.8], 0.75, 0.16));
  }
  // The stairs up to it, beside slanted plates of metal.
  stairs(w, [91, Y, CULT.front + 7.4], [91, y, CULT.front], 3.4, 20, look("deck", [0.5, 0.48, 0.5], IN), DARK);
  w.railing([[89.2, Y, CULT.front + 7.4], [89.2, y, CULT.front + 0.1]], YELLOW, { step: 1.8 });
  return flares;
}

// The tilted plates behind the pit: two bright ones and two in the shade, on frames.
function buildRamps(w) {
  const [low, high] = [PIT.back - 2, PIT.back - 8];
  for (let index = 0; index < 4; index += 1) {
    const x = 70.6 + index * 3.7;
    const top = Y + [3.7, 3.4, 2.5, 2.1][index];
    let paint = look("steel", [0.82, 0.82, 0.9], 0.34);
    if (index > 1) {
      paint = look("steel", [0.4, 0.41, 0.5], IN);
    }
    w.quad([x, Y + 0.12, low], [x + 3.5, Y + 0.12, low], [x + 3.5, top, high], [x, top, high], paint);
    for (const aside of [0, 3.5]) {
      w.bar([x + aside, Y + 0.12, low], [x + aside, top, high], 0.12, 0.2, DARK);
      w.bar([x + aside, Y, high], [x + aside, top, high], 0.16, 0.16, DARK, { up: [0, 0, 1] });
      w.bar([x + aside, Y, high], [x + aside, (Y + top) / 2, (low + high) / 2], 0.12, 0.12, DARK);
    }
    w.bar([x, top, high], [x + 3.5, top, high], 0.2, 0.16, DARK);
    w.bar([x, Y + 0.1, low], [x + 3.5, Y + 0.1, low], 0.2, 0.16, DARK);
  }
}

// Behind them a scaffold as high as a house, with a dark hull on it that is being
// taken apart, cages of mesh, yellow machines and work lamps.
function buildScaffold(w) {
  const flares = [];
  const black = look("steel", [0.17, 0.16, 0.2], IN);
  const mesh = look("net", [0.13, 0.12, 0.15], IN);
  const [left, right, front, back] = [70.6, 87.4, -69, -75.4];
  const decks = [Y + 2.9, Y + 6.2];
  for (const x of [left, 74.8, 79, 83.2, right]) {
    for (const z of [front, back]) {
      w.bar([x, Y, z], [x, Y + 9.4, z], 0.2, 0.2, black, { up: [0, 0, 1] });
    }
  }
  for (const [index, level] of decks.entries()) {
    slab(w, left, right, back, front, level, look("deck", [0.24, 0.23, 0.28], IN));
    for (const z of [front, back]) {
      w.bar([left, level - 0.1, z], [right, level - 0.1, z], 0.24, 0.24, black, { hasEnds: true });
    }
    w.railing([[left, level, front], [right, level, front], [right, level, back]], [black, YELLOW][index], { step: 2.1, bars: 2 });
  }
  for (let index = 0; index < 4; index += 1) {
    const x = left + index * 4.2;
    w.bar([x, Y, front], [x + 4.2, decks[0], front], 0.12, 0.12, black);
    // Cages of mesh round the upper deck, some of them open.
    if (index !== 1) {
      w.quad([x, decks[1], front - 0.1], [x + 4.2, decks[1], front - 0.1], [x + 4.2, decks[1] + 3, front - 0.1], [x, decks[1] + 3, front - 0.1], mesh);
    }
    w.quad([x, decks[0], back], [x + 4.2, decks[0], back], [x + 4.2, decks[1], back], [x, decks[1], back], mesh);
  }
  w.quad([right, decks[1], front], [right, decks[1], back], [right, decks[1] + 3, back], [right, decks[1] + 3, front], mesh);
  // The hull: a blunt dark nose that hangs over the lower deck.
  w.skin([[73, 0.4, 0.5], [75, 1.5, 1.2], [78, 2, 1.7], [81.6, 1.9, 1.7], [84, 1, 0.9]].map(([x, half, high]) => {
    return [[x, decks[0] + 1.5 - high, front + 0.4 - half], [x, decks[0] + 1.7, front + 0.8 - half * 2], [x, decks[0] + 1.5 + high * 0.8, front - 0.4 - half * 0.6], [x, decks[0] + 1.9 + high * 0.5, front + 0.6], [x, decks[0] + 1.2, front + 1.2 + half * 0.5]];
  }), black, { isRound: true, sharp: 0.7 });
  for (const [x, level, z, size] of [[72.4, decks[0], front - 1, 1.1], [85.6, decks[0], front - 1.2, 1.4], [76.6, decks[1], front - 1, 0.9], [82, decks[1], front - 1.4, 1.2]]) {
    crate(w, [x, level, z], [size * 1.5, size, size], BROWN, 0.1);
  }
  for (const [x, level, colour] of [[73, decks[1] - 0.3, [1, 0.62, 0.3]], [80.6, decks[1] - 0.3, [1, 0.62, 0.3]], [71.2, decks[1] + 2.6, [1, 0.34, 0.24]], [84.6, decks[1] + 2.8, [0.7, 0.76, 1]]]) {
    w.box([x, level, front + 0.16], [0.8, 0.24, 0.12], look("lamp", colour, 0.9));
    flares.push([x, level, front + 0.3, 2.6, ...colour, 0.5]);
  }
  // Red and violet hoses run up its side.
  for (let index = 0; index < 4; index += 1) {
    const x = left - 0.2 + index * 0.16;
    w.pipe([[x, Y, front + 0.2], [x - 0.1, Y + 5, front + 0.3], [x + 0.5, 10.6, front + 0.6]], 0.05, look("steel", [[0.62, 0.12, 0.14], [0.4, 0.2, 0.56]][index % 2], IN), 4);
  }
  return flares;
}

// What else stands in the Hangar: tanks, crates, cranes with hooks, hoses and banners.
export function buildHangarThings(w) {
  const flares = [];
  const { left, back } = HANGAR;
  for (const [x, z, high, paint] of [[64, -31.5, 4.2, DARK], [64.2, -37, 5, YELLOW], [63.6, -61, 4.4, FRAME], [111, -73, 4, DARK]]) {
    w.turned([x, Y, z], [0, 1, 0], [[0, 1.2], [0.3, 1.4], [high - 0.5, 1.4], [high, 0.9], [high + 0.3, 0.3], [high + 0.3, 0.02]], 14, paint);
    w.pipe([[x, Y + high + 0.2, z], [x - 0.8, Y + high + 1.6, z], [61.4, Y + high + 1.8, z]], 0.12, DARK, 6);
  }
  for (let index = 0; index < 26; index += 1) {
    const spots = [[65, -8], [72, -6], [65, -70], [91, -64], [113, -60], [104, -8], [109, -75], [64, -15]];
    const [x, z] = spots[index % spots.length];
    const size = 0.8 + 0.8 * chanceAt(index, 1, 120);
    const level = Math.floor(index / spots.length);
    if (level < 2) {
      const paints = [DARK, FRAME, PALE, BROWN];
      crate(w, [x + (chanceAt(index, 2, 120) - 0.5) * 3 + level * 1.8, Y, z + (chanceAt(index, 3, 120) - 0.5) * 2 - level], [size * 1.5, size, size * 1.1], paints[(index * 3) % 4], chanceAt(index, 4, 120));
    }
  }
  for (const [x, z] of [[83, -37], [99, -52], [70, -44]]) {
    w.bar([x - 4, 10.8, z], [x + 4, 10.8, z], 0.5, 0.8, DARK, { hasEnds: true });
    w.box([x, 10.1, z], [1.4, 0.8, 1.2], DARK);
    w.pipe([[x, 9.8, z], [x, 5.4, z]], 0.05, DARK, 5);
    w.pipe([[x, 5.4, z], [x, 4.6, z], [x + 0.4, 4.2, z], [x + 0.8, 4.5, z], [x + 0.7, 4.9, z]], 0.14, YELLOW, 6);
  }
  for (const [z, name] of [[-12, "vanguard"], [-33, "crucible"], [-62, "vanguard"]]) {
    w.quad([62.4, 2.2, z + 1.3], [62.4, 2.2, z - 1.3], [66.6, 8.4, z - 1.3], [66.6, 8.4, z + 1.3], RED);
    signAt(w, [64.7, 4.6, z], [1, 0.0001], 1.9, 2.4, name, [0.62, 0.1, 0.09], IN);
  }
  buildRamps(w);
  flares.push(...buildScaffold(w), ...buildHangarClutter(w));
  // A walk of grating along the left wall, over the way in.
  slab(w, left, 66, -36, -14, 1.6, look("deck", [0.36, 0.36, 0.42], IN));
  w.railing([[left, 1.6, -14], [66, 1.6, -14], [66, 1.6, -36], [left, 1.6, -36]], DARK, { step: 2 });
  for (const z of [-15, -29.4, -35.4]) {
    w.bar([65.8, Y, z], [65.8, 1.5, z], 0.3, 0.3, FRAME, { up: [0, 0, 1] });
  }
  flares.push(tube(w, [63.4, 1.4, -26], [63.4, 1.4, -24], WHITE, 0.8, 0.16));
  w.box([(left + 99) / 2, Y + 0.3, back + 0.8], [30, 0.6, 1], FRAME, "bottom");
  return flares;
}

// A jumpship: a long body with a cockpit, stub wings, engines and fins, 14 m long,
// nose towards +x.
function ship(w, [x, y, z], turn, paint, accent) {
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    const rows = [[-6, 0.9, 0.5, 0.2], [-5.4, 1.5, 0.95, 0.2], [-2, 1.7, 1.15, 0.25], [1.4, 1.35, 1.05, 0.2], [4, 0.85, 0.7, 0], [6.6, 0.4, 0.3, -0.24], [7.6, 0.08, 0.06, -0.34]].map(([far, half, high, lift]) => {
      return [[far, lift - high * 0.7, -half * 0.6], [far, lift, -half], [far, lift + high * 0.7, -half * 0.55], [far, lift + high * 0.7, half * 0.55], [far, lift, half], [far, lift - high * 0.7, half * 0.6]];
    });
    w.skin(rows, paint, { isRound: true, sharp: 0.85 });
    w.quad(rows[0][0], rows[0][1], rows[0][4], rows[0][5], accent);
    w.quad(rows[0][1], rows[0][2], rows[0][3], rows[0][4], accent);
    // The cockpit's glass.
    w.skin([[1.3, 0.62, 0.9], [2.4, 0.56, 1.06], [3.8, 0.4, 0.66], [4.8, 0.16, 0.34]].map(([far, half, high]) => {
      return [[far, high - 0.3, -half], [far, high, 0], [far, high - 0.3, half]];
    }), look("glass", [0.22, 0.28, 0.4], 0.4), { sharp: 0.4 });
    for (const side of [-1, 1]) {
      w.skin([[1.5, 0, 0, 1.7], [-0.5, -0.34, 1.4, 4.2], [-3, -0.62, 3.2, 6]].map(([front, drop, , far], index) => {
        const root = [1.6, 3.4, 5][index] * side;
        const long = [3.6, 2.6, 1.2][index];
        return [[front, drop, root], [front - long, drop + 0.02 * far, root], [front - long, drop + 0.2, root], [front, drop + 0.12, root]];
      }), accent, { isRound: true });
      w.turned([-3.4, 0.3, side * 2], [-1, 0, 0], [[-2, 0.3], [-1.8, 0.56], [1.4, 0.6], [2.4, 0.44], [2.4, 0.3], [1.9, 0.02]], 10, paint);
      w.skin([[-3.6, 0.8, 1], [-5.4, 2.7, 1.5]].map(([far, high, aside], index) => {
        const long = [2.2, 0.9][index];
        return [[far, high, side * aside], [far - long, high, side * aside]];
      }), accent);
      w.bar([-1.4, -0.5, side * 1.2], [-1.6, -1.7, side * 1.5], 0.16, 0.16, PALE);
      w.box([-1.6, -1.76, side * 1.5], [0.9, 0.14, 0.4], DARK);
    }
    w.bar([3.6, -0.3, 0], [3.8, -1.7, 0], 0.14, 0.14, PALE);
    w.box([3.8, -1.76, 0], [0.8, 0.14, 0.34], DARK);
  });
}

// The ships: two parked, and one hung from the roof.
export function buildShips(w) {
  const white = look("steel", [0.82, 0.83, 0.86], 0.12);
  const blue = look("steel", [0.2, 0.3, 0.52], 0.12);
  ship(w, [106, Y + 1.84, -14.6], -0.3, look("steel", [0.46, 0.47, 0.54], 0.12), white);
  ship(w, [100.6, Y + 1.84, -67.4], 2.6, white, blue);
  ship(w, [84, 7.6, -20], 0.6, look("steel", [0.4, 0.2, 0.18], 0.12), DARK);
  for (const x of [82, 86.4]) {
    w.bar([x, 8.4, -20], [x, 11.6, -20], 0.05, 0.05, DARK);
  }
}

// The Hangar's building as it looks from the plaza: the leaning ribbed wall, the door
// with its steps, the flared top, and the round deck that hangs over the City.
export function buildRightFront(w, line) {
  const flares = [];
  const dim = PAINTS.dim();
  const steel = PAINTS.dark();
  const green = look("panel", [0.36, 0.41, 0.385]);
  const parts = [16, 24, 32][w.detail];
  const places = [];
  for (let index = 0; index <= parts; index += 1) {
    places.push(line(index / parts));
  }
  const profile = [[0, -0.2, dim], [0, 0.9, steel], [0.4, 0.9, green], [2, 9.6, steel], [-0.4, 12.2, dim], [-0.4, 13.2, dim], [4, 13.2]];
  const isDoor = (index) => {
    const [, z] = places[index];
    const [, next] = places[index + 1];
    const middle = (z + next) / 2;
    return Math.abs(middle - RIGHT_DOOR.z) < 3.2;
  };
  for (let level = 0; level < profile.length - 1; level += 1) {
    for (let index = 0; index < parts; index += 1) {
      const on = (step, [out, high]) => {
        return [places[step][0] + out, high, places[step][1]];
      };
      if (level < 3 && isDoor(index)) {
        if (level === 2) {
          // The wall over the door.
          const from = [0.9, 5.4];
          w.quad(on(index, from), on(index + 1, from), on(index + 1, profile[3]), on(index, profile[3]), green);
        }
        continue;
      }
      w.quad(on(index, profile[level]), on(index + 1, profile[level]), on(index + 1, profile[level + 1]), on(index, profile[level + 1]), profile[level][2]);
    }
  }
  for (let index = 0; index <= parts; index += 1) {
    const [x, z] = places[index];
    if (index < parts && isDoor(index) && index > 0 && isDoor(index - 1)) {
      continue;
    }
    w.bar([x + 0.1, 0.5, z], [x + 1.8, 9.8, z], 0.34, 0.5, dim, { up: [0, 0, 1] });
    if (index % 2 === 0) {
      w.bar([x + 1.4, 9.4, z], [x - 0.7, 12.4, z], 0.24, 0.4, steel, { up: [0, 0, 1] });
    }
  }
  w.railing(places.filter((place, index) => {
    return index % 2 === 0;
  }).map(([x, z]) => {
    return [x - 0.2, 13.2, z];
  }), PAINTS.black(), { step: 1.6, bars: 3 });
  // The door in its red recess, with steps up to it.
  const { x, z } = RIGHT_DOOR;
  const red = look("steel", [0.56, 0.13, 0.11], 0.6);
  for (const side of [-1, 1]) {
    w.quad([x - 0.4, 0, z + side * 3.4], [x + 1.6, 0, z + side * 3.4], [x + 1.6, 5.5, z + side * 3.4], [x - 0.4, 5.5, z + side * 3.4], red);
    w.bar([x - 0.5, 0, z + side * 3.7], [x + 0.2, 5.8, z + side * 3.5], 0.7, 0.7, dim, { up: [0, 0, 1] });
  }
  w.bar([x + 0.2, 5.6, z - 3.9], [x + 0.2, 5.6, z + 3.9], 0.8, 0.6, dim, { hasEnds: true });
  stairs(w, [x - 5, 0, z], [x - 0.9, LEVELS.door, z], 7.4, 9, PAINTS.paving(), PAINTS.stone());
  slab(w, x - 0.9, x + 1.2, z - 3.7, z + 3.7, LEVELS.door, PAINTS.paving(0.6));
  // An old red plate on the wall beside it, with a round sign.
  w.quad([x + 0.24, 0.9, z - 9], [x + 0.24, 0.9, z - 3.9], [x + 0.9, 5.6, z - 3.9], [x + 0.9, 5.6, z - 9], look("stone", [0.5, 0.12, 0.1]));
  signAt(w, [x + 0.16, 3.6, z - 6.4], [-1, 0.0001], 2.2, 2.2, "monarchy", [0.5, 0.12, 0.1]);
  flares.push(tube(w, [x + 0.1, 5.2, z - 1.4], [x + 0.1, 5.2, z + 1.4], [1, 0.74, 0.5], 0.8, 0.14));

  // The round dark deck at the City's end, on slanted pipes.
  const middle = [39.6, 24];
  roundWall(w, middle, [[0.1, 6.8], [7.6, 6.8], [9.2, 7.3], [9.4, 7.7], [8.8, 7.8], [0.1, 7.8]], 0, Math.PI * 2, [20, 28, 40][w.detail], look("steel", [0.34, 0.35, 0.42]));
  roundWall(w, middle, [[3, 7.8], [2.6, 12], [3.4, 12.4], [0.1, 12.6]], 0, Math.PI * 2, 16, dim);
  const edge = [];
  for (let step = 0; step <= 20; step += 1) {
    const angle = (step / 20) * Math.PI * 2;
    edge.push([middle[0] + Math.cos(angle) * 9, 7.8, middle[1] + Math.sin(angle) * 9]);
  }
  w.railing(edge, PAINTS.black(), { step: 1.8, bars: 2 });
  for (const [fromX, fromZ, toX, toZ] of [[35.4, 21, 34.2, 28], [38, 19.6, 41, 29], [43, 20, 45, 27]]) {
    w.pipe([[fromX, -2.4, fromZ], [toX, 7, toZ]], 0.42, steel, 10);
  }
  return flares;
}
