// Explore: what the Fallen of the Sunken Lair live in and walk over (see
// sunken-lair-around.js): the round huts one can walk through, with their arches, the
// stepped floor, the heap of crystal under the skylight and the machines on the walls;
// and the stairs and walkways under torn cloth on glowing posts. Each is drawn in its
// own frame, with its front towards +z.
//
// What is small goes into bins that are only drawn for someone close by (see TIERS in
// sunken-lair-around-shapes.js).

import { noise } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { hanging, like } from "./sunken-lair-around-shapes.js";
import { BLACK, DECK, GREY, IRON, ORANGE, POLE, ROPE, TAN, faceOf, rail } from "./sunken-lair-around-things.js";

const FULL_TURN = Math.PI * 2;
// How many of the usual sides round things get here.
const SHARE = 0.82;
// The walls inside are of blue-grey plates.
const INSIDE = { kind: KIND.plates, a: 0.34, b: 0.45, c: 0, tint: [0.46, 0.53, 0.62] };
const GRATE = { kind: KIND.steel, a: 0.55, b: 1, c: 0.5, tint: [1.5, 1.2, 0.9] };
const SCREEN = { kind: KIND.glow, a: 0.16, tint: [0.28, 0.95, 1.45] };
const SKYLIGHT = { kind: KIND.glow, a: 0.3, tint: [0.75, 1.1, 1.5] };
const TUBE_LIGHT = { kind: KIND.glow, a: 0.11, tint: [1.9, 0.52, 0.22] };
const BONES = { kind: KIND.plates, a: 0.05, b: 0.1, c: 0, tint: [1.4, 1.42, 1.44] };
const CANOPY = { kind: KIND.sail, a: 0.16, b: 0.8, c: 1, tint: [0.52, 0.3, 0.23] };
// How wide and high an arch is, clear, for a hut of radius 7.5.
const ARCH = { half: 2.75, high: 4.5, frame: 0.8 };

/* ------------------------------------------------------------------ */
/* The hut one can walk through                                         */
/* ------------------------------------------------------------------ */

// How high an arch is at a place across it, in shares of its half width.
function archHeight(half, high, share) {
  return high - half + Math.sqrt(Math.max(0, 1 - share * share)) * half;
}

// The way round of a hut's columns: every arch has its own, two of them in one place at
// each of its sides (the wall beside it from the floor up, and the wall over it), and the wall between them is split evenly. Returns rows of { turn, foot }, foot
// being how high the wall begins there.
function hutColumns(radius, half, high, arches, gap) {
  const columns = [];
  const width = Math.asin(half / radius);
  const sorted = arches.map((turn) => {
    return ((turn % FULL_TURN) + FULL_TURN) % FULL_TURN;
  }).sort((one, two) => {
    return one - two;
  });
  sorted.forEach((middle, index) => {
    columns.push({ turn: middle - width, foot: 0 });
    for (const share of [-1, -0.92, -0.72, -0.4, 0, 0.4, 0.72, 0.92, 1]) {
      columns.push({ turn: middle + Math.asin((share * half) / radius), foot: archHeight(half, high, share) });
    }
    columns.push({ turn: middle + width, foot: 0 });
    let next = sorted[(index + 1) % sorted.length];
    if (next <= middle) {
      next += FULL_TURN;
    }
    const from = middle + width;
    const to = next - width;
    const steps = Math.max(2, Math.round((to - from) / gap));
    for (let step = 1; step < steps; step += 1) {
      columns.push({ turn: from + ((to - from) * step) / steps, foot: 0 });
    }
  });
  columns.push({ turn: columns[0].turn + FULL_TURN, foot: 0 });
  return columns;
}

// The frame of an arch: a thick band round the opening that runs from inside the hut
// to well before its wall, with a row of keyhole slots on its face. Its legs end `foot`
// metres under the floor.
function hutArch(works, { radius, half, high, deep, foot }, skin, nearBin, mainBin) {
  const steps = [10, 14, 22][works.detail];
  const back = radius * 0.8;
  const front = radius * 0.94 + deep;
  const arch = (wider, depth) => {
    const rows = [];
    for (let step = 0; step <= steps; step += 1) {
      const angle = Math.PI * (1.16 * (step / steps) - 0.08);
      const reach = half + wider;
      let height = high - half + Math.sin(angle) * reach;
      let across = -Math.cos(angle) * reach;
      if (step === 0 || step === steps) {
        height = -foot;
        across = Math.sign(across) * reach;
      }
      rows.push([across, height, depth]);
    }
    return rows;
  };
  const frame = ARCH.frame * (half / ARCH.half);
  // The last four close it on the side of the room.
  const rings = [[frame, back + 0.08], [frame, front - 0.16], [frame - 0.12, front], [0.14, front], [0.02, front - 0.14], [0.02, front - 0.4], [0.16, front - 0.46], [0.16, front - 0.72], [0, front - 0.78], [0, back + 0.1], [0.1, back], [frame - 0.08, back], [frame, back + 0.08]].map((ring) => {
    return arch(ring[0], ring[1]);
  });
  // The plates outside and the dark steel inside are two sheets that meet at the inner
  // edge: the number of a kind must never change within one sheet, as the numbers in
  // between belong to other kinds.
  const casing = like(skin, { a: 0.62, tint: skin.tint.map((part) => {
    return part * 0.82;
  }) });
  for (const [first, last, look] of [[0, 4, casing], [4, rings.length - 1, like(BLACK, { a: 0.4, tint: [0.86, 0.84, 0.86] })]]) {
    works.skin(steps, last - first, (column, row) => {
      return rings[first + row][column];
    }, () => {
      return look;
    }, { isTurned: true, spotAt: (column, row) => {
      return [(column / steps) * (half + 0.4) * 3.6, rings[first + row][0][2] + (first + row) * 0.2];
    } });
  }
  // A deep arch is ribbed inside like a barrel.
  if (deep > 1.4) {
    for (const depth of [front - 1.1, front - 1.7, front - 2.3]) {
      works.tube(arch(0.02, depth), 0.13, 5, like(BLACK, { tint: [0.9, 0.82, 0.78] }));
    }
  }
  // The keyholes: a round hole and a slot from it.
  works.into(nearBin, SHARE);
  const slots = [7, 15, 21][works.detail];
  for (let slot = 0; slot < slots; slot += 1) {
    const angle = Math.PI * (0.03 + (0.94 * (slot + 0.5)) / slots);
    const reach = half + frame * 0.52;
    works.at([-Math.cos(angle) * reach, high - half + Math.sin(angle) * reach, front], 0, () => {
      works.lathe([[0.13, 0], [0.13, 0.03], [0.02, 0.03]], 8, like(BLACK, { tint: [0.25, 0.22, 0.24] }));
    }, { pitch: Math.PI / 2 });
    works.at([-Math.cos(angle) * (reach - 0.2), high - half + Math.sin(angle) * (reach - 0.2), front + 0.005], 0, () => {
      works.block([0.34, 0.08, 0.02], like(BLACK, { tint: [0.25, 0.22, 0.24] }), { bevel: 0.01 });
    }, { roll: Math.PI - angle });
  }
  works.into(mainBin, SHARE);
  // Where the earth falls away before it, a doorstep of studded plate, and a lower one.
  if (foot > 1) {
    const stud = like(DECK, { a: 0.55, b: 1, tint: [1.12, 0.96, 0.84] });
    works.at([0, -foot, (radius * 0.9 + front) / 2 - 0.1], 0, () => {
      works.block([half * 2 + 0.3, foot + 0.09, front - radius * 0.9 - 0.2], stud, { bevel: 0.06 });
    });
    works.at([0, -foot, front + 0.42], 0, () => {
      works.block([half * 2 + 0.9, foot - 0.3, 1], stud, { bevel: 0.06 });
    });
  }
}

// The stepped floor, the round pedestal with its heap of crystal and bones, and the
// struts that rise from it to the skylight.
function hutMiddle(works, radius, high) {
  const wide = radius * 0.62;
  works.lathe([[radius * 0.97, -0.6], [radius * 0.97, 0.05], [wide + 0.02, 0.05]], 30, like(DECK, { a: 0.65, tint: [0.9, 0.82, 0.78] }));
  works.lathe([[wide, 0.05], [wide, 0.2], [wide * 0.985, 0.24], [wide * 0.82, 0.24], [wide * 0.82, 0.3]], 34, like(IRON, { a: 0.6, b: 0.9, tint: [1.4, 1.2, 1.1] }), { looks: (band) => {
    if (band === 2) {
      return GRATE;
    }
    return null;
  } });
  works.lathe([[wide * 0.82, 0.3], [wide * 0.81, 0.36], [1.7, 0.36]], 34, like(DECK, { a: 0.35, tint: [1.05, 1.02, 1] }));
  works.lathe([[2.6, 0.3], [2.6, 0.5], [2.42, 0.58], [2.38, 1.3], [2.5, 1.36], [2.54, 1.52], [2.4, 1.6], [2.1, 1.5], [0.02, 1.62]], 28, like(TAN, { a: 0.4, tint: [1.12, 0.92, 0.72] }));
  for (let index = 0; index < 4; index += 1) {
    const turn = (index / 4) * FULL_TURN + 0.35;
    // The struts: two pale rails with a dark inlay, leaning in to the skylight.
    works.at([Math.sin(turn) * 3.05, 0.3, Math.cos(turn) * 3.05], turn + Math.PI, () => {
      works.block([0.5, high * 0.86, 0.34], like(GREY, { a: 0.4, tint: [0.86, 0.94, 1.02] }), { bevel: 0.07 });
      works.at([0, 0.3, -0.18], 0, () => {
        works.block([0.18, high * 0.78, 0.06], BLACK, { bevel: 0.02 });
      });
      works.block([0.95, 0.42, 0.8], like(GREY, { a: 0.6, tint: [0.7, 0.72, 0.76] }), { bevel: 0.1 });
    }, { pitch: 0.25 });
    // A long rounded slot in the pedestal between two struts.
    const middle = turn + FULL_TURN / 8;
    works.at([Math.sin(middle) * 2.4, 0.76, Math.cos(middle) * 2.4], middle, () => {
      works.block([1.7, 0.4, 0.16], like(BLACK, { tint: [0.3, 0.3, 0.34] }), { bevel: 0.1 });
    });
  }
  const shards = [5, 9, 15][works.detail];
  for (let index = 0; index < shards; index += 1) {
    const turn = index * 2.4;
    const away = 0.2 + 1.5 * noise(index * 1.7, 3, radius);
    const tall = 0.3 + 1.3 * noise(index * 2.3, 6, radius) * (1.2 - away * 0.5);
    const foot = [Math.sin(turn) * away, 1.5, Math.cos(turn) * away];
    works.pole(foot, [foot[0] * 1.25 + 0.1, 1.5 + tall, foot[2] * 1.25], 0.2, 0.05, 5, { kind: KIND.crystal, a: 0.5, tint: [1.4, 1.35, 1.3] });
    works.stone([foot[2] * 1.05, 1.62, -foot[0] * 1.05], [0.62, 0.36, 0.5], BONES, index + 5, 1);
  }
}

// The machines along the wall inside: fans in pairs, stacked tanks, pipes and screens.
function hutMachines(works, radius, high, turns) {
  turns.forEach((turn, index) => {
    works.at([Math.sin(turn) * radius * 0.87, 0, Math.cos(turn) * radius * 0.87], turn + Math.PI, () => {
      const pick = index % 3;
      if (pick === 0) {
        // Two fans, one over the other, in dark round frames.
        for (const height of [2.1, 3.7]) {
          works.at([0, height, 0.1 + height * 0.1], 0, () => {
            works.lathe([[0.78, 0], [0.82, 0.24], [0.64, 0.3], [0.6, 0.12], [0.02, 0.1]], 16, like(GREY, { a: 0.5, tint: [0.62, 0.7, 0.8] }));
            for (let blade = 0; blade < 5; blade += 1) {
              const way = (blade / 5) * FULL_TURN;
              works.pole([0, 0.18, 0], [Math.sin(way) * 0.6, 0.18, Math.cos(way) * 0.6], 0.06, 0.13, 4, BLACK);
            }
          }, { pitch: Math.PI / 2 });
        }
        works.block([1.9, 1.05, 0.7], like(GREY, { a: 0.6, tint: [0.5, 0.56, 0.64] }), { bevel: 0.1 });
      } else if (pick === 1) {
        // Tanks that lie in a rack, and a pipe beside them.
        for (let row = 0; row < 4; row += 1) {
          works.pole([-0.85, 0.7 + row * 0.95, 0.25 + row * 0.13], [0.65, 0.7 + row * 0.95, 0.25 + row * 0.13], 0.36, 0.36, 10, like(GREY, { a: 0.45, tint: [0.7, 0.72, 0.78] }));
        }
        works.tube([[0.95, 0, 0.3], [0.98, 2.6, 0.45], [0.9, 4.6, 0.9]], 0.13, 6, IRON);
      } else {
        // A desk with a lit screen over it.
        works.block([1.7, 1.0, 0.8], like(BLACK, { tint: [0.8, 0.8, 0.9] }), { bevel: 0.08 });
        works.at([0, 1.25, 0.1], 0, () => {
          works.block([1.3, 0.95, 0.3], like(GREY, { tint: [0.55, 0.58, 0.64] }), { bevel: 0.07 });
          works.face([[-0.52, 0.14, 0.165], [0.52, 0.14, 0.165], [0.52, 0.8, 0.165], [-0.52, 0.8, 0.165]], SCREEN);
        }, { pitch: -0.12 });
        works.tube([[-0.9, 0.4, 0.3], [-1.2, 0.12, 1.1], [-0.7, 0.1, 1.7]], 0.07, 5, IRON);
      }
    });
  });
  // Pipes that run round over the arches.
  const ring = [];
  for (let step = 0; step <= 30; step += 1) {
    const turn = (step / 30) * FULL_TURN;
    ring.push([Math.sin(turn) * radius * 0.76, high * 0.6, Math.cos(turn) * radius * 0.76]);
  }
  works.tube(ring, 0.1, 5, IRON);
}

// A great hut of plates: `hut` says how large it is and where its arches are (see
// WALK_HUTS). `face` is where the eyes are on its brow, `letters` where the crew's red
// letters stand; null for none.
export function walkInHut(works, hut, name, { skin = TAN, face = null, letters = null, bulges = [], seed = 1 } = {}) {
  const { radius, high, arches, deep, foot = 0.35 } = hut;
  const share = radius / 7.5;
  const half = ARCH.half * Math.min(1, share * 1.03);
  const tall = Math.min(ARCH.high, high * 0.5);
  const mainBin = name;
  const nearBin = "near:" + name;
  const surface = (turn, up, off = 0) => {
    const reach = radius * Math.pow(Math.max(0, Math.cos(up)), 0.62) + off * Math.cos(up);
    return [Math.sin(turn) * reach, Math.sin(up) * high + off * Math.sin(up), Math.cos(turn) * reach];
  };
  // How far the wall leans back there: the way it faces, from level to straight up. What
  // is built on to it stands square to the wall, or its edge would cut through the inside.
  const leanAt = (up) => {
    return Math.atan2(0.62 * radius * Math.sin(up) * Math.pow(Math.cos(up), -0.38), high * Math.cos(up));
  };
  const isInArch = (turn, more) => {
    return arches.some((middle) => {
      const gap = Math.abs(((turn - middle + Math.PI * 5) % FULL_TURN) - Math.PI);
      return gap < Math.asin((half + ARCH.frame) / radius) + more;
    });
  };
  works.at([hut.x, hut.y, hut.z], 0, () => {
    works.into(mainBin, SHARE);
    // The holes in the wall are wider than the arches, so that its edge lies within the
    // thick frame and never shows in the opening.
    const spare = 0.36 * share;
    const columns = hutColumns(radius, half + spare, tall + spare, arches, [0.34, 0.24, 0.16][works.detail]);
    const rows = [6, 9, 13][works.detail];
    const last = 1.36;
    // How far up a corner of the wall is. Every column has its corners at the same heights,
    // so that no two of them pull a long sliver through the wall between them; over an
    // arch those that would be in the opening lie on its edge.
    const upAt = (column, row) => {
      return Math.max(Math.asin(Math.min(0.99, columns[column].foot / high)), (last * row) / rows);
    };
    // The wall outside, and the one inside with the skylight at its top.
    for (const side of ["outside", "inside"]) {
      const isOutside = side === "outside";
      if (!isOutside) {
        works.into("middle:" + name, SHARE);
      }
      works.skin(columns.length - 1, rows, (column, row) => {
        const up = upAt(column, row);
        if (isOutside) {
          return surface(columns[column].turn, up, 0);
        }
        return surface(columns[column].turn, up, -0.42);
      }, (column, row) => {
        if (isOutside) {
          return skin;
        }
        return like(INSIDE, { ao: 0.5 + (0.35 * row) / rows });
      }, { isTurned: !isOutside, skips: (column) => {
        // Between the two columns at the side of an arch there is nothing.
        return columns[column + 1].turn === columns[column].turn;
      }, spotAt: (column, row) => {
        return [columns[column].turn * radius, (high * 1.2 * upAt(column, row)) / last];
      } });
    }
    works.into(mainBin, SHARE);
    // A plinth, so that the wall does not end in the ground like paper.
    for (let index = 0; index < arches.length; index += 1) {
      const width = Math.asin((half + 0.3) / radius);
      const sorted = arches.map((turn) => {
        return ((turn % FULL_TURN) + FULL_TURN) % FULL_TURN;
      }).sort((one, two) => {
        return one - two;
      });
      const from = sorted[index] + width;
      let to = sorted[(index + 1) % sorted.length] - width;
      if (to < from) {
        to += FULL_TURN;
      }
      works.lathe([[radius * 1.02, -0.85 - foot], [radius * 1.04, 0.36], [radius * 1.0, 0.46]], 30 * ((to - from) / FULL_TURN), like(skin, { a: 0.8 }), { from, to });
      // The orange band on every wall between two arches.
      const inner = [from + 0.42 / share, to - 0.42 / share];
      if (inner[1] - inner[0] > 0.3) {
        const low = Math.asin(1.6 / high);
        const top = Math.asin(2.8 / high);
        works.lathe([[surface(0, low, 0.05)[2], surface(0, low)[1]], [surface(0, top, 0.05)[2], surface(0, top)[1]]], 40 * ((inner[1] - inner[0]) / FULL_TURN), ORANGE, { from: inner[0], to: inner[1] });
      }
    }
    // The cap round the skylight.
    const crown = surface(0, last, 0);
    works.at([0, crown[1], 0], 0, () => {
      works.lathe([[crown[2] + 0.12, -0.25], [crown[2] + 0.14, 0.14], [crown[2] * 0.82, 0.3], [crown[2] * 0.8, 0.12], [crown[2] * 0.62, 0.12], [crown[2] * 0.6, 0.26], [crown[2] * 0.42, 0.26], [crown[2] * 0.4, 0.1], [0.02, 0.1]], 26, like(IRON, { a: 0.6, b: 0.5, tint: [1.2, 1.15, 1.1] }));
      const ring = [];
      for (let step = 0; step < 14; step += 1) {
        const turn = (step / 14) * FULL_TURN;
        ring.push([Math.sin(turn) * crown[2] * 0.93, -0.36, Math.cos(turn) * crown[2] * 0.93]);
      }
      works.lid(ring, SKYLIGHT, false);
    });
    arches.forEach((turn) => {
      works.at([0, 0, 0], turn, () => {
        hutArch(works, { radius, half, high: tall, deep, foot }, skin, nearBin, mainBin);
      });
    });
    works.within("middle", () => {
      hutMiddle(works, radius, high);
    });
    // Heavy ribs over the dome, between the arches.
    for (let rib = 0; rib < 9; rib += 1) {
      const turn = seed + (rib / 9) * FULL_TURN;
      let from = 0.06;
      if (isInArch(turn, 0.04)) {
        from = Math.asin(Math.min(0.95, (tall + ARCH.frame + 0.25) / high));
      }
      const steps = [];
      for (let step = 0; step <= 7; step += 1) {
        steps.push(surface(turn, from + ((last - 0.02 - from) * step) / 7, 0.03));
      }
      works.tube(steps, 0.075, 4, like(skin, { a: 0.75, tint: skin.tint.map((part) => {
        return part * 0.62;
      }) }));
    }
    // Small domes that have been built on.
    bulges.forEach(([turn, up, size], index) => {
      const at = surface(turn, up, -size * 0.17);
      works.at(at, turn, () => {
        works.lathe([[size, 0], [size * 1.02, size * 0.28], [size * 0.86, size * 0.62], [size * 0.52, size * 0.86], [size * 0.5, size * 0.98], [0.02, size]], 18, like(skin, { a: 0.3 + 0.2 * (index % 3) }));
      }, { pitch: Math.PI / 2 - leanAt(up) });
    });
    works.into("middle:" + name, SHARE);
    // Short tubes like eyes in a row on its brow, dark ports, and pipes that climb it.
    if (face !== null) {
      for (const [off, up, size] of [[-0.3, 0.92, 0.36], [-0.1, 0.98, 0.42], [0.12, 0.98, 0.42], [0.32, 0.92, 0.36], [0, 0.72, 0.3]]) {
        eyeTube(works, surface(face + off, up, 0), face + off, leanAt(up), size * share, skin);
      }
      works.at(surface(face, 0.62, 0.25), face, () => {
        faceOf(works, 0.62 * share, skin);
      });
    }
    for (let port = 0; port < 7; port += 1) {
      const turn = seed * 2 + port * 0.93;
      const up = 0.62 + 0.5 * noise(port * 2.3, seed, 5);
      if (isInArch(turn, 0.1) && up < 0.75) {
        continue;
      }
      eyeTube(works, surface(turn, up, 0), turn, leanAt(up), (0.3 + 0.24 * noise(port, seed, 2)) * share, skin);
    }
    if (letters !== null) {
      crewLetters(works, surface, letters);
    }
    works.into(nearBin, SHARE);
    const gaps = [];
    for (let step = 0; step < 14; step += 1) {
      const turn = (step / 14) * FULL_TURN + 0.1;
      if (!isInArch(turn, 0.1)) {
        gaps.push(turn);
      }
    }
    hutMachines(works, radius, high, gaps);
    gaps.forEach((turn, index) => {
      if (index % 3 === 1) {
        works.tube([surface(turn, 0.02, 0.24), surface(turn, 0.3, 0.2), surface(turn + 0.06, 0.62, 0.18), surface(turn + 0.2, 0.86, 0.14)], 0.11, 6, like(IRON, { a: 0.7, c: 1 }));
      }
    });
    works.into(mainBin, SHARE);
  });
}

// A short tube that stands out of a dome like an eye; `lean` is how far the wall there
// leans back.
function eyeTube(works, place, turn, lean, size, skin) {
  works.at(place, turn, () => {
    works.lathe([[size, -0.1], [size, size * 0.7], [size * 1.12, size * 0.74], [size * 1.12, size * 0.98], [size * 0.8, size], [size * 0.76, size * 0.6], [0.02, size * 0.56]], 14, like(skin, { a: 0.6 }), { looks: (band) => {
      if (band > 3) {
        return like(BLACK, { b: 0.6, tint: [0.4, 0.4, 0.46] });
      }
      return null;
    } });
  }, { pitch: Math.PI / 2 - lean });
}

// The letters the Fallen paint on their huts: strokes in a square of their own.
const LETTERS = [[[0, 0, 0, 1], [0, 1, 0.7, 1], [0.35, 0.5, 0.7, 0.5]], [[0, 0, 0.7, 0], [0.7, 0, 0.7, 1], [0, 0.5, 0.35, 1]], [[0, 1, 0.7, 1], [0.7, 1, 0.35, 0], [0, 0.4, 0.2, 0]], [[0, 0, 0, 0.6], [0.35, 0.2, 0.35, 1], [0.7, 0.4, 0.7, 1]]];

// Four of them in a row round the wall, `middle` being the turn they stand at.
function crewLetters(works, surface, middle) {
  LETTERS.forEach((strokes, index) => {
    for (const [left, low, right, top] of strokes) {
      const from = [middle + (index - 1.5) * 0.15 + left * 0.12, 0.56 + low * 0.14];
      const to = [middle + (index - 1.5) * 0.15 + right * 0.12, 0.56 + top * 0.14];
      works.face([surface(from[0] - 0.012, from[1] - 0.014, 0.05), surface(from[0] + 0.012, from[1] - 0.014, 0.05), surface(to[0] + 0.012, to[1] + 0.014, 0.05), surface(to[0] - 0.012, to[1] + 0.014, 0.05)], like(ORANGE, { tint: [1.5, 0.34, 0.12] }));
    }
  });
}

/* ------------------------------------------------------------------ */
/* Ways under torn cloth                                                */
/* ------------------------------------------------------------------ */

// A walkway from one place to another at one height: patterned tread plates, louvred
// panels at its sides, four slanting posts with a glowing tube each, and over them a
// ribbed torn cloth that hangs down in points.
export function canopyWalk(works, from, to, wide, name, { high = 4.6, seed = 1 } = {}) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
  works.at(from, yaw, () => {
    works.into(name, SHARE);
    const half = wide / 2;
    works.at([0, -0.3, long / 2], 0, () => {
      works.block([wide, 0.3, long], like(DECK, { a: 0.5, b: 1, tint: [1.15, 0.98, 0.84] }), { bevel: 0.06 });
    });
    for (const side of [-1, 1]) {
      works.pole([side * half, -0.2, 0], [side * half, -0.2, long], 0.17, 0.17, 5, IRON);
      // Two panels on each side, a gap between them.
      const count = 2;
      for (let panel = 0; panel < count; panel += 1) {
        works.at([side * (half + 0.02), 0.02, (long * (panel + 0.5)) / count], (side * Math.PI) / 2, () => {
          const reach = long / count - 0.7;
          works.block([reach, 1.05, 0.16], like(TAN, { a: 0.8, tint: [0.62, 0.44, 0.34] }), { bevel: 0.05 });
          works.within("near", () => {
            for (let slat = 0; slat < 5; slat += 1) {
              works.at([0, 0.16 + slat * 0.17, -0.1], 0, () => {
                works.block([reach * 0.86, 0.1, 0.07], like(BLACK, { a: 0.7, tint: [0.5, 0.42, 0.4] }), { bevel: 0.02 });
              }, { pitch: -0.4 });
            }
          });
        });
      }
    }
    // The posts lean outwards, each with its tube of light on the inside.
    const heads = [];
    for (const [side, along] of [[-1, 0.25], [1, 0.25], [1, long - 0.25], [-1, long - 0.25]]) {
      const lean = (along - long / 2) * 0.16;
      const foot = [side * (half + 0.12), -0.2, along];
      const head = [side * (half + 1.75), high, along + lean];
      heads.push(head);
      works.pole(foot, head, 0.2, 0.14, 7, like(POLE, { tint: [1.1, 0.82, 0.62] }));
      const at = (share) => {
        return [foot[0] + (head[0] - foot[0]) * share - side * 0.19, foot[1] + (head[1] - foot[1]) * share, foot[2] + (head[2] - foot[2]) * share];
      };
      works.pole(at(0.3), at(0.82), 0.055, 0.055, 5, TUBE_LIGHT);
      for (const share of [0.27, 0.85]) {
        works.at(at(share), 0, () => {
          works.block([0.3, 0.2, 0.3], IRON, { bevel: 0.05 });
        });
      }
      works.at([foot[0], -0.1, foot[2]], 0, () => {
        works.block([0.62, 0.7, 0.72], like(IRON, { a: 0.8, tint: [1.3, 1, 0.84] }), { bevel: 0.14 });
      });
    }
    // The cloth: high along its middle, down in points at the posts and between them.
    const columns = [8, 14, 20][works.detail];
    const rows = [6, 10, 14][works.detail];
    const over = 0.9;
    works.skin(columns, rows, (column, row) => {
      const across = (column / columns) * 2 - 1;
      const along = row / rows;
      const ribs = Math.abs(Math.sin(along * Math.PI * 3));
      const ends = Math.abs(along * 2 - 1);
      const edge = Math.abs(across);
      const x = across * (half + 2 + 0.35 * ends);
      const y = high + 0.95 - 0.95 * edge * edge - 0.5 * ends * ends - 0.95 * Math.pow(edge, 3) * ribs + 0.12 * ribs - 0.35 * Math.pow(ends, 6) * (0.5 + noise(column * 0.9, seed, 3));
      return [x, y, -over + (long + over * 2) * along + (noise(column, row, seed) - 0.5) * 0.12];
    }, () => {
      return CANOPY;
    }, { isTurned: true, spotAt: (column, row) => {
      return [column / columns, row / rows];
    } });
    // Bent ribs under it, with cross struts.
    works.into("near:" + name, SHARE);
    for (const along of [0.02, 0.34, 0.66, 0.98]) {
      const bow = [];
      for (let step = 0; step <= 8; step += 1) {
        const across = (step / 8) * 2 - 1;
        const ends = Math.abs(along * 2 - 1);
        bow.push([across * (half + 1.8), high + 0.84 - 0.95 * across * across - 0.5 * ends * ends, -over + (long + over * 2) * along]);
      }
      works.tube(bow, 0.055, 4, IRON);
      works.tube(bow.map((place) => {
        return [place[0], place[1] - 0.3, place[2]];
      }), 0.04, 4, IRON);
      for (let step = 0; step < 8; step += 1) {
        works.tube([bow[step], [bow[step + 1][0], bow[step + 1][1] - 0.3, bow[step + 1][2]]], 0.025, 3, IRON);
      }
    }
    works.tube(hanging(heads[0], heads[3], 0.3, 6), 0.04, 3, ROPE);
    works.tube(hanging(heads[1], heads[2], 0.3, 6), 0.04, 3, ROPE);
    works.into(name, SHARE);
  });
}

/* ------------------------------------------------------------------ */
/* The machine at the end of the hose                                   */
/* ------------------------------------------------------------------ */

// The round machine an orange hose comes out of: a ball of plates with a great dark
// mouth, and small white lights on the brackets round it.
export function hoseMachine(works, place, yaw, size = 1.45) {
  works.at([place[0], place[1] + size * 0.9, place[2]], yaw, () => {
    works.stone([0, 0, 0], [size * 2.15, size * 2, size * 2.05], TAN, 40, 3);
    works.lathe([[size * 0.8, -size * 1.05], [size * 0.95, -size * 0.8], [size * 0.7, -size * 0.55]], 16, IRON);
    works.at([0, 0, size * 0.72], 0, () => {
      works.lathe([[size * 0.86, 0], [size * 0.86, size * 0.2], [size * 0.7, size * 0.3], [size * 0.46, size * 0.3], [size * 0.42, size * 0.05], [0.02, 0]], 24, like(BLACK, { a: 0.4, b: 0.7, tint: [0.8, 0.74, 0.72] }));
      works.lathe([[size * 0.6, size * 0.3], [size * 0.62, size * 0.37], [size * 0.52, size * 0.37], [size * 0.5, size * 0.3]], 20, like(IRON, { tint: [1.4, 1.2, 1] }));
      for (let index = 0; index < 5; index += 1) {
        const turn = (index / 5) * FULL_TURN + 0.6;
        works.at([Math.sin(turn) * size * 0.78, size * 0.2, Math.cos(turn) * size * 0.78], turn, () => {
          works.block([size * 0.24, size * 0.16, size * 0.36], BLACK, { bevel: 0.04 });
          works.at([0, size * 0.165, 0], 0, () => {
            works.block([size * 0.14, size * 0.02, size * 0.2], { kind: KIND.glow, a: 0.42, tint: [1.2, 1.3, 1.5] }, { bevel: 0.01 });
          });
        });
      }
    }, { pitch: Math.PI / 2 });
    works.pole([size * 0.3, size * 0.8, -size * 0.2], [size * 0.55, size * 1.9, -size * 0.3], 0.035, 0.02, 4, BLACK);
    works.pole([-size * 0.3, size * 0.8, -size * 0.2], [-size * 0.4, size * 1.6, -size * 0.1], 0.035, 0.02, 4, BLACK);
  });
}

/* ------------------------------------------------------------------ */
/* The great closed dome                                                */
/* ------------------------------------------------------------------ */

// A great dome of pale plates with a ringed vent on top, round ports, small domes built
// on to it and a lamp on a mast. `radius` across, `high` up. It goes into the bin
// `name`.
export function ventDome(works, place, yaw, radius, high, name, { skin = like(TAN, { a: 0.3, tint: [1.04, 1, 0.94] }), hasMast = true, hasRamps = true } = {}) {
  works.at(place, yaw, () => {
    works.into(name, SHARE);
    const steps = [8, 12, 17][works.detail];
    const last = 1.12;
    const profile = [[radius * 0.93, -radius * 0.55]];
    for (let step = 0; step <= steps; step += 1) {
      const up = -0.18 + ((last + 0.18) * step) / steps;
      profile.push([radius * Math.pow(Math.cos(up), 0.86), high * 0.28 + Math.sin(up) * high * 0.8]);
    }
    works.lathe(profile, 44, skin);
    const crown = profile[profile.length - 1];
    // A dark seam at two thirds of its height.
    const seam = profile[Math.round(steps * 0.62)];
    works.lathe([[seam[0] + 0.02, seam[1] - 0.12], [seam[0] + 0.09, seam[1] - 0.06], [seam[0] + 0.05, seam[1] + 0.08], [seam[0] - 0.12, seam[1] + 0.12]], 44, like(BLACK, { a: 0.5, tint: [0.6, 0.5, 0.46] }));
    // The vent: rings, each a step higher, round a black hole.
    const rings = [[crown[0] + 0.06, crown[1] - 0.12], [crown[0] + 0.02, crown[1] + 0.16]];
    const count = [3, 5, 6][works.detail];
    for (let ring = 0; ring < count; ring += 1) {
      const outer = crown[0] * (1 - (0.82 * ring) / count);
      const inner = crown[0] * (1 - (0.82 * (ring + 0.62)) / count);
      const height = crown[1] + 0.16 + ring * 0.1;
      rings.push([outer - 0.02, height], [inner, height + 0.03], [inner - 0.03, height - 0.08], [crown[0] * (1 - (0.82 * (ring + 1)) / count), height - 0.07]);
    }
    rings.push([crown[0] * 0.17, crown[1] - 0.3], [0.02, crown[1] - 0.3]);
    works.lathe(rings, 40, like(skin, { a: 0.5 }), { looks: (band) => {
      if (band > 1 && (band - 2) % 4 > 1) {
        return like(BLACK, { a: 0.5, tint: [0.42, 0.36, 0.36] });
      }
      return null;
    } });
    works.into("middle:" + name, SHARE);
    const onDome = (turn, up, off) => {
      const reach = radius * Math.pow(Math.cos(up), 0.86) + off;
      return [Math.sin(turn) * reach, high * 0.28 + Math.sin(up) * high * 0.8 + off * Math.sin(up), Math.cos(turn) * reach];
    };
    // Ribs, ports of two sizes, and one great round machine on its front.
    for (let rib = 0; rib < 8; rib += 1) {
      const rows = [];
      for (let step = 0; step <= 8; step += 1) {
        rows.push(onDome((rib / 8) * FULL_TURN + 0.2, -0.15 + step * 0.155, 0.02));
      }
      works.tube(rows, 0.05, 4, like(skin, { a: 0.8, tint: [0.62, 0.56, 0.52] }));
    }
    for (let port = 0; port < 13; port += 1) {
      const turn = port * 1.31 + 0.4;
      const up = 0.12 + 0.62 * noise(port * 1.9, 4, radius);
      eyeTube(works, onDome(turn, up, -0.05), turn, up, radius * (0.055 + 0.05 * (port % 3)), skin);
    }
    for (const [turn, up, size] of [[0.5, 0.32, 0.3], [-0.7, 0.1, 0.24], [1.5, 0.14, 0.3], [2.7, 0.2, 0.26]]) {
      works.at(onDome(turn, up, -radius * 0.08), turn, () => {
        const own = radius * size;
        works.lathe([[own, 0], [own * 0.98, own * 0.36], [own * 0.78, own * 0.66], [own * 0.44, own * 0.82], [own * 0.4, own * 0.7], [0.02, own * 0.7]], 18, like(skin, { a: 0.45 }));
      }, { pitch: Math.PI / 2 - up });
    }
    if (hasRamps) {
      // Slatted steps that lean on it.
      for (const [turn, up] of [[-1.15, 0.5], [-1.3, 0.2]]) {
        works.at(onDome(turn, up, 0.35), turn + 0.2, () => {
          for (let slat = 0; slat < 9; slat += 1) {
            works.at([(slat - 4) * 0.3, 0, 0], 0, () => {
              works.block([0.12, 0.05, 1.1], GRATE, { bevel: 0.02 });
            });
          }
          works.pole([-1.4, 0, -0.5], [1.4, 0, -0.5], 0.06, 0.06, 4, IRON);
          works.pole([-1.4, 0, 0.5], [1.4, 0, 0.5], 0.06, 0.06, 4, IRON);
        }, { pitch: 0.9 - up, roll: 0.14 });
      }
    }
    if (hasMast) {
      works.into(name, SHARE);
      const top = crown[1] + radius * 0.95;
      works.pole([0, crown[1] - 0.2, 0], [0.12, top, 0.05], 0.16, 0.12, 6, IRON);
      works.at([0.12, top, 0.05], 0, () => {
        works.lathe([[0.18, -0.4], [0.5, -0.2], [1.2, 0], [1.24, 0.16], [0.7, 0.34], [0.3, 0.5], [0.02, 0.52]], 16, like(GREY, { a: 0.6, tint: [0.7, 0.68, 0.68] }));
        for (let arm = 0; arm < 4; arm += 1) {
          const turn = (arm / 4) * FULL_TURN;
          works.pole([Math.sin(turn) * 0.9, 0, Math.cos(turn) * 0.9], [Math.sin(turn) * 1.5, -0.32, Math.cos(turn) * 1.5], 0.12, 0.1, 5, BLACK);
        }
      });
    }
    works.into(name, SHARE);
  });
}

// A round deck on a foot, with a thick worn rim and part of a rail: the island's side
// deck and the decks that stand in the pool.
export function roundDeck(works, place, radius, foot, look, { railFrom = 0, railTo = 0 } = {}) {
  works.at(place, 0, () => {
    const sides = works.sidesFor(34);
    const ring = [];
    for (let side = 0; side < sides; side += 1) {
      const turn = (side / sides) * FULL_TURN;
      ring.push([Math.sin(turn) * radius, 0, Math.cos(turn) * radius]);
    }
    works.lid(ring, look, true);
    works.lathe([[radius * 0.34, foot], [radius * 0.3, -1.8], [radius * 0.86, -0.7], [radius - 0.1, -0.62], [radius + 0.22, -0.4], [radius + 0.22, -0.12], [radius, 0]], 34, like(IRON, { a: 0.8, tint: [1.05, 0.92, 0.88] }), { looks: (band) => {
      if (band === 4) {
        return like(IRON, { a: 0.7, b: 1, tint: [1.4, 1.2, 1.05] });
      }
      return null;
    } });
    if (railTo > railFrom) {
      rail(works, radius - 0.3, railFrom, railTo);
    }
  });
}
