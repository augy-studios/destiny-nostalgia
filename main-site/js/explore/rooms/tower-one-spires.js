// Explore: the tall middle of the Tower of the first Destiny: the pale tower with its
// blue channel over the way down to the Hall, the building behind it, the two spires,
// and Traveler's Walk, the green deck between them and the mountains.
import { BOX, LEVELS, SPIRES, SPIRE_HEIGHT, STAIRWELL, WALK } from "./tower-one-plan.js";
import { PAINTS, blade, fern, floorOf, ivy, look, signAt, slab, stairs, tube } from "./tower-one-parts.js";
import { add } from "./spacewalk-welder.js";

const LEAVES = look("leaf", [0.31, 0.37, 0.17]);
const IVY = look("leaf", [0.21, 0.25, 0.11]);
const MIDDLE = -24;

function mix(one, two, share) {
  return one + (two - one) * share;
}

// The pale tower: folded fins on each side of a channel, wide at its foot.
export function buildCentral(w) {
  const stone = PAINTS.stone();
  const channel = look("glass", [0.25, 0.3, 0.42]);
  // A quarter of the outline from the middle of the front to the side: x, z, and how
  // much lower than the top it ends.
  const quarter = [[1.6, 3.5, 0], [1.66, 4.5, 0], [3.5, 3.9, 0.5], [3.5, 2, 1.8], [3.86, 2.8, 2.3], [5.4, 1.9, 2.9], [5.8, 0.6, 3.3]];
  const outline = [];
  for (const [side, depth, isBack] of [[1, 1, true], [1, -1, false], [-1, -1, true], [-1, 1, false]]) {
    let list = quarter.slice();
    if (!isBack) {
      list = list.reverse();
    }
    for (const [x, z, less] of list) {
      outline.push([x * side, z * depth, less]);
    }
  }
  const levels = [0, 1.4, 3, 4.8, 6.8, 9, 11.6, 15, 21, 31];
  const rows = levels.map((level) => {
    const foot = Math.max(0, 1 - level / 17);
    const wide = 0.94 + 0.92 * foot ** 1.8 + 0.12 * (level / 31) ** 2;
    const deep = 1 + 0.9 * foot ** 1.7;
    return outline.map(([x, z, less]) => {
      let height = level;
      if (level > 25) {
        height -= less;
      }
      let across = x * wide;
      if (Math.abs(x) < 1.7) {
        across = x;
      }
      return [across, height, MIDDLE + z * deep];
    });
  });
  // Where the two halves of the channel meet the paint is blue.
  const last = outline.length - 1;
  w.skin(rows, stone, {
    isRound: true, sharp: 0.8, lookAt(row, column) {
      if (column === last || column === 13) {
        return channel;
      }
      return stone;
    },
  });
  const top = rows[rows.length - 1];
  for (let index = 0; index < 7; index += 1) {
    // The flat top, in strips from the front to the back.
    const front = top[index];
    const back = top[13 - index];
    const frontLeft = top[27 - index];
    const backLeft = top[14 + index];
    if (index < 6) {
      w.quad(front, top[index + 1], top[12 - index], back, stone);
      w.quad(frontLeft, top[26 - index], top[15 + index], backLeft, stone);
    }
  }
  w.quad(top[0], top[27], top[14], top[13], stone);
  // Small lamps along the channel, as a ladder of light.
  const flares = [];
  for (let step = 0; step < 6; step += 1) {
    const level = 8 + step * 3.9;
    for (const side of [-1, 1]) {
      const depth = MIDDLE + 4.36 * (1 + 0.9 * Math.max(0, 1 - level / 19) ** 1.7);
      w.box([side * 1.7, level, depth + 0.14], [0.09, 0.22, 0.09], look("lamp", [1, 0.92, 0.8], 0.7));
      flares.push([side * 1.7, level, depth + 0.24, 0.6, 1, 0.9, 0.75, 0.16]);
    }
  }

  // The arch over the stairs, with a lattice door in its depth.
  const arch = (half, high, z) => {
    const line = [];
    for (let step = 0; step <= 14; step += 1) {
      const angle = Math.PI * (step / 14);
      line.push([-Math.cos(angle) * half * (1 + 0.12 * (1 - Math.sin(angle))), 0.35 + Math.sin(angle) ** 0.8 * high, z]);
    }
    return line;
  };
  const front = STAIRWELL.back + 1.5;
  w.skin([arch(3.9, 5.5, front - 2.6), arch(3.9, 5.5, front), arch(3.3, 4.8, front + 0.1), arch(3.1, 4.6, front - 2.2)], look("stone", [0.33, 0.33, 0.35]), { sharp: 0.8 });
  const door = look("steel", [0.3, 0.2, 0.18], 0.3);
  w.quad([-3.6, 0.3, front - 2.2], [3.6, 0.3, front - 2.2], [3.6, 5.2, front - 2.2], [-3.6, 5.2, front - 2.2], look("cloth", [0.24, 0.11, 0.1], 0.2));
  for (let index = 0; index < 6; index += 1) {
    w.turned([-2.25 + index * 0.9, 0.35, front - 1.9], [0, 1, 0], [[0, 0.3], [4.2 - Math.abs(index - 2.5) * 0.5, 0.3]], 8, door);
  }
  flares.push(tube(w, [-0.8, 4.4, front - 1.2], [0.8, 4.4, front - 1.2], [1, 0.82, 0.6], 0.8));
  return flares;
}

// The two spires. Each stands on two legs that one can walk between.
export function buildSpires(w) {
  const stone = PAINTS.stone();
  const flares = [];
  for (const [x, z] of SPIRES) {
    const inwards = Math.sign(-x);
    const y = LEVELS.walk - 3;
    const outline = (level, middle, half, deep) => {
      const shift = x + inwards * (middle + level * 0.03);
      return [[-half, -deep * 0.5], [0, -deep], [half, -deep * 0.5], [half, deep * 0.5], [0, deep], [-half, deep * 0.5]].map(([one, two]) => {
        return [shift + one, y + level, z + two];
      });
    };
    for (const side of [-1, 1]) {
      const rows = [[-5, 10.8, 2.5, 7.8], [0, 9.6, 2.5, 7.4], [6, 8.1, 2.65, 6.9], [12, 6.7, 3, 6.3], [18, 5.4, 3.6, 5.8], [25, 4.4, 4.4, 5.3]].map(([level, middle, half, deep]) => {
        // The leg on the side of the Walk stands closer.
        let reach = middle;
        if (side === 1) {
          reach = middle - Math.max(0, middle - 4.4) * 0.42;
        }
        return outline(level, side * reach, half, deep);
      });
      w.skin(rows, stone, { isRound: true, sharp: 0.85 });
      for (const edge of [-1, 1]) {
        const at = x + inwards * 0.1 + side * 6.4;
        flares.push(tube(w, [at, LEVELS.walk + 2.2, z + edge * 6.86], [at, LEVELS.walk + 5, z + edge * 6.62], [0.85, 0.93, 1], 0.75, 0.12));
      }
    }
    const upper = [[24.8, 8.75, 5.25], [34, 7.1, 4.7], [50, 5.5, 3.9], [68, 4.1, 3], [88, 2.5, 2], [106, 1.15, 1.05], [SPIRE_HEIGHT, 0.14, 0.18]].map(([level, half, deep]) => {
      return outline(level, 0, half, deep);
    });
    w.skin(upper, stone, { isRound: true, sharp: 0.85 });
    // A dark band runs up the side that looks at the other spire.
    w.skin([[25, 8.76, 1.3], [34, 7.13, 1.2], [50, 5.53, 1], [68, 4.13, 0.8], [88, 2.53, 0.5]].map(([level, half, deep]) => {
      const at = x + inwards * (half + level * 0.03 + 0.05);
      return [[at, y + level, z - deep], [at, y + level, z + deep]];
    }), look("glass", [0.22, 0.25, 0.34]));
    const tip = [x + inwards * SPIRE_HEIGHT * 0.03, y + SPIRE_HEIGHT, z];
    w.turned(tip, [0, 1, 0], [[-0.6, 0.5], [0, 0.6], [0.2, 0.32], [1, 0.32], [1.2, 0.5], [1.7, 0.05], [3, 0.03]], 8, PAINTS.dark());
    flares.push([tip[0], tip[1] + 0.6, tip[2], 2.4, 1, 0.24, 0.14, -0.8]);
  }
  return flares;
}

// The building behind the pale tower, with a planted roof and the arch to the Walk.
export function buildBox(w) {
  const stone = PAINTS.stone();
  const dim = PAINTS.dim();
  const flares = [];
  const { side, front, back, height } = BOX;
  const y = LEVELS.walk;
  const top = y + height;
  for (const edge of [-1, 1]) {
    w.quad([edge * side, y - 0.2, front], [edge * side, y - 0.2, back], [edge * (side - 0.8), top, back], [edge * (side - 0.8), top, front], stone);
    for (let index = 0; index < 5; index += 1) {
      const z = front - 1.6 - index * 3.9;
      w.bar([edge * (side + 0.2), y, z], [edge * (side - 0.6), top + 0.3, z], 0.6, 0.7, dim, { up: [0, 0, 1] });
    }
    ivy(w, [edge * (side - 0.7), top, front], [edge * (side - 0.7), top, back], 2.4, [edge, 0, 0], IVY, 200 + edge);
  }
  w.quad([-side, 0, front], [side, 0, front], [side - 0.8, top, front], [-side + 0.8, top, front], stone);
  slab(w, -side + 0.8, side - 0.8, back, front, top, look("lawn", [0.34, 0.4, 0.18]));
  // The back: blue glass above, a ledge with plants, and the arch in the middle.
  const inner = side - 0.8;
  w.quad([-inner, y + 5.6, back + 0.4], [inner, y + 5.6, back + 0.4], [inner, top, back + 0.4], [-inner, top, back + 0.4], look("glass", [0.2, 0.26, 0.44]));
  w.box([0, y + 5.45, back - 0.3], [inner * 2, 0.5, 1.6], dim);
  w.box([0, top + 0.1, back], [inner * 2 + 0.6, 0.5, 1.4], dim);
  for (let index = 0; index < 9; index += 1) {
    fern(w, [-inner + 1 + index * 1.9, top + 0.2, back], 0.9, LEAVES, 210 + index, 4 + w.detail * 2);
    if (index % 2 === 0) {
      fern(w, [-inner + 1 + index * 1.9, y + 5.7, back - 0.5], 0.7, LEAVES, 220 + index, 4 + w.detail);
    }
  }
  ivy(w, [-inner, top + 0.1, back - 0.7], [inner, top + 0.1, back - 0.7], 2.2, [0, 0, -1], IVY, 230, 0.7);
  const profile = [];
  for (let step = 0; step <= 16; step += 1) {
    const angle = Math.PI * (step / 16);
    profile.push([-Math.cos(angle) * 3.6 * (1.18 - 0.18 * Math.sin(angle)), y + Math.sin(angle) ** 0.72 * 4.5]);
  }
  const line = (z, grow = 1) => {
    return profile.map(([x, high]) => {
      return [x * grow, y + (high - y) * grow, z];
    });
  };
  w.skin([line(back - 0.9, 1.14), line(back - 1, 1), line(back + 5.6, 0.92)], look("stone", [0.7, 0.58, 0.54], 0.75), { sharp: 0.7 });
  // The wall round the arch, between it and the sides and the ledge.
  for (let step = 0; step < 16; step += 1) {
    const [one, two] = [profile[step], profile[step + 1]];
    const edge = (x) => {
      return Math.max(-inner - 0.6, Math.min(inner + 0.6, x * 2.35));
    };
    w.quad([one[0] * 1.14, y + (one[1] - y) * 1.14, back - 0.88], [two[0] * 1.14, y + (two[1] - y) * 1.14, back - 0.88], [edge(two[0]), y + 5.5, back - 0.2], [edge(one[0]), y + 5.5, back - 0.2], stone);
  }
  for (const edge of [-1, 1]) {
    w.quad([edge * 3.6 * 1.18 * 1.14, y, back - 0.88], [edge * (inner + 0.7), y, back - 0.2], [edge * (inner + 0.6), y + 5.5, back - 0.2], [edge * 3.6 * 1.18 * 2.2, y + 5.5, back - 0.2], stone);
    // Tall pointed fins on both sides.
    for (const [far, high, deep] of [[10.6, 13, 0], [14.6, 10.5, -1.6]]) {
      const at = edge * far;
      w.skin([[y, 1.5, 0], [y + high * 0.45, 1.25, 0.5], [y + high * 0.8, 0.8, 1.2], [y + high, 0.1, 1.9]].map(([level, half, lean]) => {
        const middle = at - edge * lean;
        return [[middle - half, level, back + deep - 0.5], [middle + half, level, back + deep - 0.5], [middle + half, level, back + deep + 0.3], [middle - half, level, back + deep + 0.3]];
      }), stone, { isRound: true });
      flares.push(tube(w, [at, y + 0.4, back + deep - 0.75], [at, y + 2.2, back + deep - 0.72], [0.8, 0.9, 1], 0.75, 0.11));
    }
  }
  // The small round room behind the arch.
  const room = look("stone", [0.68, 0.5, 0.48], 0.3);
  const sweep = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = Math.PI * (step / 12);
    sweep.push([-Math.cos(angle) * 4.4, back + 5.4 + Math.sin(angle) * 5]);
  }
  w.skin([y, y + 4.6].map((level) => {
    return sweep.map(([x, z]) => {
      return [x, level, z];
    });
  }), room, { sharp: 0.3 });
  floorOf(w, sweep.map(([x, z]) => {
    return [x, back + 5.4, z];
  }), y + 4.6, room);
  floorOf(w, sweep.map(([x, z]) => {
    return [x, back + 5.4, z];
  }), y + 0.02, look("paving", [0.6, 0.5, 0.52], 0.3));
  slab(w, -4.2, 4.2, back - 1, back + 5.4, y + 0.02, look("paving", [0.6, 0.5, 0.52], 0.5));
  flares.push(tube(w, [-1.4, y + 4.3, back + 6.6], [1.4, y + 4.3, back + 6.6], [1, 0.8, 0.6], 0.85, 0.2));
  signAt(w, [0, y + 2.3, back + 10.25], [0, -1], 2.4, 2.4, "ring", [0.5, 0.36, 0.34], 0.3);
  return flares;
}

// Traveler's Walk: the ways past the building, the open deck with lawns, a path, four
// pillars and a rail.
export function buildWalk(w) {
  const paving = PAINTS.paving();
  const stone = PAINTS.stone();
  const dim = PAINTS.dim();
  const lawn = look("lawn", [0.24, 0.24, 0.11]);
  const y = LEVELS.walk;
  const { side, wing, wingFront, wingBack, back, front, inner } = WALK;
  for (const edge of [-1, 1]) {
    slab(w, Math.min(edge * inner, edge * side), Math.max(edge * inner, edge * side), BOX.back, front, y, paving);
    slab(w, Math.min(edge * side, edge * wing), Math.max(edge * side, edge * wing), wingBack, wingFront, y, paving);
    stairs(w, [edge * 15.2, 0, -27.4], [edge * 15.2, y, front], 11.4, 8, paving, dim);
    // The wall of leaning pillars along the outer side.
    for (let index = 0; index < 8; index += 1) {
      const z = front + 1.4 - index * 2.9;
      const high = 9.4 + 1.6 * ((index * 5) % 3);
      w.skin([[y - 1.4, 0], [y + high, 1.7]].map(([level, lean]) => {
        const x = edge * (side + 0.4 + lean);
        return [[x - 0.45, level, z - 1.2], [x + 0.45, level, z - 1.2], [x + 0.45, level, z + 1.2], [x - 0.45, level, z + 1.2]];
      }), dim, { isRound: true });
      w.quad([edge * (side + 1.65), y + high, z - 1.2], [edge * (side + 2.55), y + high, z - 1.2], [edge * (side + 2.55), y + high, z + 1.2], [edge * (side + 1.65), y + high, z + 1.2], dim);
      if (index % 2 === 0) {
        fern(w, [edge * (side - 0.5), y, z + 1.3], 0.9, LEAVES, 300 + index + edge, 5 + w.detail);
      }
    }
    // A strip of grass between the way and the pillars.
    slab(w, Math.min(edge * (side - 2.6), edge * (side - 0.1)), Math.max(edge * (side - 2.6), edge * (side - 0.1)), BOX.back, front - 0.4, y + 0.06, lawn);
    for (const z of [-40, -48]) {
      blade(w, [edge * 11.4, y, z], [edge * -0.1 + edge, -0.4], 6.4, { wide: 1.6 });
    }
    // The open lawns, sunk a little behind their kerbs, with steps at the sides.
    slab(w, Math.min(edge * 2.3, edge * 11), Math.max(edge * 2.3, edge * 11), -91.5, -57.5, y + 0.07, lawn);
    const outline = [[edge * 2.3, -57.5], [edge * 11, -57.5], [edge * 11, -91.5], [edge * 2.3, -91.5]];
    outline.forEach(([x, z], index) => {
      const [nextX, nextZ] = outline[(index + 1) % 4];
      w.bar([x, y + 0.07, z], [nextX, y + 0.07, nextZ], 0.3, 0.26, stone);
    });
    for (let index = 0; index < 3; index += 1) {
      const z = -62 - index * 11;
      w.box([edge * 12.3, y + 0.24, z], [1.5, 0.48, 6.4], dim, "bottom");
      w.box([edge * 13.4, y + 0.44, z], [1.3, 0.88, 6.4], dim, "bottom");
      fern(w, [edge * 12.2, y + 0.48, z + 2.4], 0.8, LEAVES, 320 + index, 5 + w.detail);
    }
    for (const [far, z] of [[6.4, -94.4], [15.8, -90.6]]) {
      w.skin([[y, 0.86], [y + 7.8, 0.5]].map(([level, half]) => {
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([one, two]) => {
          return [edge * far + one * half, level, z + two * half];
        });
      }), stone, { isRound: true });
      w.box([edge * far, y + 8, z], [1.24, 0.5, 1.24], dim);
    }
    // Lamp posts with blue-white tubes.
    for (const z of [-59, -74, -88]) {
      w.bar([edge * 11.8, y, z], [edge * 11.8, y + 2.9, z], 0.16, 0.16, PAINTS.black(), { hasEnds: true });
    }
  }
  slab(w, -side, side, back, BOX.back, y, paving);
  // The path of long stones down the middle, over a dark drain.
  slab(w, -2, 2, -91.5, -57.5, y + 0.03, look("steel", [0.2, 0.2, 0.2]));
  for (let index = 0; index < 26; index += 1) {
    w.box([0, y + 0.06, -58.2 - index * 1.29], [3.3, 0.12, 1.12], stone, "bottom");
  }
  // The rail along the edges, and the thick edge of the deck under it.
  const rail = [[wing, wingFront], [wing, wingBack], [side, wingBack], [side, back]];
  const steel = look("steel", [0.27, 0.28, 0.34]);
  for (const edge of [-1, 1]) {
    const line = rail.map(([x, z]) => {
      return [edge * (x - 0.2), y, z + 0.2];
    });
    w.railing(line, steel, { step: 1.7, bars: 3 });
    for (let index = 0; index < line.length - 1; index += 1) {
      w.bar(add(line[index], [0, -0.7, 0]), add(line[index + 1], [0, -0.7, 0]), 0.7, 1.5, dim, { hasEnds: true });
    }
  }
  w.railing([[-side + 0.2, y, back + 0.2], [side - 0.2, y, back + 0.2]], steel, { step: 1.7, bars: 3 });
  w.bar([-side, y - 0.7, back + 0.2], [side, y - 0.7, back + 0.2], 0.7, 1.5, dim, { hasEnds: true });
  const flares = [];
  for (const edge of [-1, 1]) {
    for (const z of [-59, -74, -88]) {
      flares.push(tube(w, [edge * 11.66, y + 1.1, z], [edge * 11.66, y + 2.7, z], [0.82, 0.92, 1], 0.7));
    }
  }
  return flares;
}

// Rows of small lamps that show the edge of a way: used under the arches.
export function edgeLamps(w, from, to, count) {
  const flares = [];
  for (let index = 0; index < count; index += 1) {
    const share = index / Math.max(count - 1, 1);
    const at = [mix(from[0], to[0], share), mix(from[1], to[1], share), mix(from[2], to[2], share)];
    w.box(at, [0.12, 0.08, 0.12], look("lamp", [0.8, 0.9, 1], 0.8));
    flares.push([...at, 0.8, 0.75, 0.88, 1, 0.3]);
  }
  return flares;
}
