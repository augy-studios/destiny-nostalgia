// Explore: what the Fallen have built and brought into the Sunken Lair (see
// sunken-lair-around.js): the ring cannons on their round pads, the plated dome huts
// with their faces, sails, banners, tanks, cranes, nets of mines, cages, rails and
// stairs. Each is drawn in its own frame, with its front towards +z.

import { noise } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { hanging, like } from "./sunken-lair-around-shapes.js";
import { RED_LAMP } from "./sunken-lair-around-sphere.js";

const FULL_TURN = Math.PI * 2;
export const TAN = { kind: KIND.plates, a: 0.42, b: 0.35, c: 0, tint: [1.02, 0.94, 0.8] };
export const WHITE = { kind: KIND.plates, a: 0.16, b: 0.3, c: 0, tint: [1.18, 1.16, 1.12] };
export const GREY = { kind: KIND.plates, a: 0.5, b: 0.4, c: 0, tint: [0.78, 0.77, 0.78] };
export const ORANGE = { kind: KIND.plates, a: 0.5, b: 0.3, c: 0, tint: [1.5, 0.46, 0.13] };
export const IRON = { kind: KIND.steel, a: 0.4, b: 0, c: 0, tint: [1, 1, 1] };
export const BLACK = { kind: KIND.steel, a: 0.2, b: 0, c: 0, tint: [0.5, 0.5, 0.56] };
export const POLE = { kind: KIND.planks, tint: [1, 1, 1] };
export const DECK = { kind: KIND.deck, a: 0.4, b: 0, tint: [1, 1, 1] };
export const ROPE = { kind: KIND.rope, tint: [1, 1, 1] };
export const PURPLE = { kind: KIND.sail, a: 0.55, b: 0.6, tint: [0.7, 0.32, 1.15] };
export const DARK_SAIL = { kind: KIND.sail, a: 0.08, b: 0.7, tint: [0.15, 0.09, 0.23] };
const ORANGE_LAMP = { kind: KIND.glow, a: 0.12, tint: [1.9, 0.5, 0.17] };
const RED_BARS = { kind: KIND.glow, a: 0.1, tint: [1.9, 0.33, 0.28] };
export const ORANGE_HOSE = { kind: KIND.hose, a: 0.22, tint: [1.5, 0.42, 0.12] };

// A lamp the size of a fist.
export function lamp(works, place, look = RED_LAMP, size = 0.2) {
  works.stone(place, [size, size, size], look, 1, 0);
}

/* ------------------------------------------------------------------ */
/* Cloth and rope                                                       */
/* ------------------------------------------------------------------ */

// A sail between four places, `sag` metres deep in its middle. Two of them may be the
// same, which makes it three-cornered.
export function sail(works, corners, sag, look, seed = 1, fine = 1) {
  const count = Math.max(3, Math.round([5, 8, 12][works.detail] * fine));
  works.skin(count, count, (column, row) => {
    const across = column / count;
    const back = row / count;
    const weight = 4 * across * (1 - across) * 0.75 + 4 * back * (1 - back) * 0.75;
    return [0, 1, 2].map((axis) => {
      const near = corners[0][axis] + (corners[1][axis] - corners[0][axis]) * across;
      const far = corners[3][axis] + (corners[2][axis] - corners[3][axis]) * across;
      let value = near + (far - near) * back;
      if (axis === 1) {
        value -= weight * sag * 0.62;
        value += (noise(across * 5 + seed * 3, back * 5, seed) - 0.5) * Math.min(1, sag) * 0.8 * Math.min(1, weight);
      }
      return value;
    });
  }, () => {
    return look;
  }, { spotAt: (column, row) => {
    return [column / count, row / count];
  } });
}

// A pole a sail is tied to, and the rope from its head to the ground.
export function mast(works, foot, top, { rope = null, thick = 0.16 } = {}) {
  works.pole(foot, top, thick * 1.2, thick * 0.8, 6, POLE);
  if (rope !== null) {
    works.tube(hanging(top, rope, 0.3, 4), 0.035, 3, ROPE);
  }
}

// A banner that hangs from a place: the sign is on both sides. It faces `yaw`.
export function banner(works, place, yaw, wide, long, tint = [0.62, 0.3, 0.95]) {
  works.at(place, yaw, () => {
    const count = [4, 7, 10][works.detail];
    works.skin(4, count, (column, row) => {
      const down = row / count;
      return [(column / 4 - 0.5) * wide * (1 - 0.12 * down), -down * long, Math.sin(column * 1.7 + down * 3) * 0.09 * wide * down + 0.12 * down * down];
    }, () => {
      return { kind: KIND.banner, tint };
    }, { isTurned: true, spotAt: (column, row) => {
      return [column / 4, row / count];
    } });
    works.pole([-wide * 0.62, 0.02, 0], [wide * 0.62, 0.02, 0], 0.07, 0.07, 5, IRON);
  });
}

// A mine: a dark green ball with studs and a small red light.
export function mine(works, place, size, seed = 0) {
  const look = { kind: KIND.steel, a: 0.25, tint: [0.75, 1.05, 0.62] };
  works.stone(place, [size, size, size], look, 2, works.detail);
  works.within("near", () => {
    mineStuds(works, place, size, seed, look);
  });
  if (seed % 3 === 0) {
    lamp(works, [place[0], place[1] + size * 0.32, place[2] + size * 0.36], RED_LAMP, size * 0.16);
  }
}

// The studs of a mine.
function mineStuds(works, place, size, seed, look) {
  for (let stud = 0; stud < [0, 2, 7][works.detail]; stud += 1) {
    const turn = stud * 2.4 + seed;
    const up = Math.sin(stud * 1.9 + seed) * 0.8;
    const flat = Math.sqrt(1 - up * up);
    const way = [Math.sin(turn) * flat, up, Math.cos(turn) * flat];
    works.pole([0, 1, 2].map((axis) => {
      return place[axis] + way[axis] * size * 0.4;
    }), [0, 1, 2].map((axis) => {
      return place[axis] + way[axis] * size * 0.56;
    }), size * 0.1, size * 0.08, 5, look);
  }
}

// A net full of mines on a rope from `top`.
export function netOfMines(works, top, drop, size = 1) {
  const middle = [top[0], top[1] - drop, top[2]];
  works.tube([top, [middle[0], middle[1] + 2.2 * size, middle[2]]], 0.04, 3, ROPE);
  for (let index = 0; index < 5; index += 1) {
    const turn = index * 2.5;
    mine(works, [middle[0] + Math.sin(turn) * 0.42 * size, middle[1] + (index % 3) * 0.42 * size - 0.3, middle[2] + Math.cos(turn) * 0.42 * size], 0.72 * size, index);
  }
  works.at(middle, 0, () => {
    works.lathe([[0.05, -0.85 * size], [0.62 * size, -0.62 * size], [0.95 * size, 0], [0.72 * size, 0.8 * size], [0.05, 2.2 * size]], 9, { kind: KIND.mesh, a: 0.16, b: 0.12, c: 1, tint: [0.28, 0.2, 0.2] });
  });
  for (let index = 0; index < 4; index += 1) {
    const turn = index * 1.57;
    works.tube([[middle[0], middle[1] + 2.2 * size, middle[2]], [middle[0] + Math.sin(turn) * 0.75 * size, middle[1] + 0.7 * size, middle[2] + Math.cos(turn) * 0.75 * size]], 0.03, 3, { kind: KIND.hose, a: 0.5, tint: [1.2, 0.4, 0.2] });
  }
}

/* ------------------------------------------------------------------ */
/* The ring cannon                                                      */
/* ------------------------------------------------------------------ */

// A cannon on its foot. `tilt` is how far its ring looks up from level.
export function cannon(works, place, yaw, { tilt = 0.55, sides = 40, size = 1, spin = -1.15 } = {}) {
  works.at(place, yaw, () => {
    // The foot, the column and the round joint.
    works.block([1.7, 0.75, 1.9], TAN, { bevel: 0.2, topShare: 0.86 });
    works.at([0, 0.6, 0], 0, () => {
      works.block([1.05, 3.1, 1.15], TAN, { bevel: 0.2, topShare: 0.72 });
    });
    works.pole([-0.72, 3.65, 0], [0.72, 3.65, 0], 0.62, 0.62, 12, IRON);
    works.pole([-0.82, 3.65, 0], [0.82, 3.65, 0], 0.4, 0.4, 10, like(BLACK, { b: 0.8 }));
    works.at([0, 3.75, 0], 0, () => {
      // The arm: a long worn casing, thin behind, that carries the ring in front.
      works.at([0, -0.3, -1.1], 0, () => {
        works.block([0.72, 0.62, 3.6], TAN, { bevel: 0.14 });
      });
      works.at([0, -0.16, -3.3], 0, () => {
        works.block([0.5, 0.42, 1.8], like(GREY, { tint: [0.6, 0.56, 0.5] }), { bevel: 0.08 });
      });
      works.at([0, 0.32, -1.9], 0, () => {
        works.block([0.34, 0.24, 2], IRON, { bevel: 0.05 });
      });
      works.pole([0.36, -0.42, -0.4], [0.36, -0.62, -2.9], 0.09, 0.07, 6, IRON);
      works.pole([-0.36, -0.42, -0.4], [-0.36, -0.62, -2.9], 0.09, 0.07, 6, IRON);
      works.pole([0, 0.1, -4], [0, -0.55, -4.5], 0.08, 0.06, 5, BLACK);
      works.block([0.6, 0.5, 1.6], IRON, { bevel: 0.1 });
    }, { pitch: 0.42 });
    // The ring at the end of the arm; its hole looks aside and a little up.
    works.at([0, 5.25, 3.3], -Math.PI / 2 + spin, () => {
      works.at([0, -0.9, 0], 0, () => {
        works.lathe([[2.12, -0.95], [2.45, -1.05], [2.62, -0.9], [2.78, -0.4], [2.7, 1.35]], sides, TAN);
        works.lathe([[2.62, 1.35], [2.76, 1.4], [2.8, 1.62], [2.7, 1.86], [2.34, 1.9], [2.2, 1.76], [2.12, 1.6]], sides, like(BLACK, { c: 1, tint: [0.72, 0.68, 0.66] }));
        works.lathe([[2.12, 1.6], [2.12, -0.95]], sides, like(BLACK, { b: 0.5, tint: [0.66, 0.6, 0.6] }));
        const teeth = [0, 30, 44][works.detail];
        works.within("middle", () => {
          for (let tooth = 0; tooth < teeth; tooth += 1) {
            const turn = (tooth / teeth) * FULL_TURN;
            works.at([Math.sin(turn) * 2.74, 1.44, Math.cos(turn) * 2.74], turn, () => {
              works.block([0.24, 0.34, 0.16], BLACK, { bevel: 0.03 });
            });
          }
        });
        // Bars of red light inside, three by three.
        for (let group = 0; group < 6; group += 1) {
          const start = (group / 6) * FULL_TURN + 0.12;
          for (let bar = 0; bar < 3; bar += 1) {
            const high = 0.3 + bar * 0.42;
            works.lathe([[2.08, high + 0.08], [2.08, high - 0.08]], Math.round(sides / 5), RED_BARS, { from: start, to: start + 0.8 });
          }
          works.within("middle", () => {
            works.at([Math.sin(start - 0.12) * 2.06, 0, Math.cos(start - 0.12) * 2.06], start - 0.12, () => {
              works.block([0.3, 1.5, 0.12], TAN, { bevel: 0.04 });
            });
            // Ribbed blocks on its back edge.
            works.at([Math.sin(start + 0.4) * 2.5, -0.42, Math.cos(start + 0.4) * 2.5], start + 0.4, () => {
              works.block([0.62, 0.72, 0.42], like(BLACK, { b: 1, tint: [0.7, 0.66, 0.64] }), { bevel: 0.07 });
            });
          });
        }
      });
    }, { pitch: Math.PI / 2 - tilt, size: 1.14 });
  }, { size });
}

// The round pad under a cannon, the same piece everywhere: its plates, its slotted ring
// and its band of grating are drawn by KIND.pad; here are its rim, a rail on the far
// side, the two dark wedges with their upright lights and the small lamps on the floor.
export function pad(works, place, radius, { railFrom = 2.2, railTo = 5.2, foot = 0.9, tint = [1, 1, 1] } = {}) {
  works.at(place, 0, () => {
    const count = works.sidesFor(48);
    const ring = [];
    for (let side = 0; side < count; side += 1) {
      const turn = (side / count) * FULL_TURN;
      ring.push([Math.sin(turn) * radius, 0, Math.cos(turn) * radius]);
    }
    works.lid(ring, { kind: KIND.pad, a: radius / 10, tint }, true);
    works.lathe([[radius - 0.5, -foot], [radius + 0.1, -foot], [radius + 0.42, -0.34], [radius + 0.42, -0.14], [radius + 0.05, -0.08], [radius, 0]], 48, like(IRON, { a: 0.7 }), {
      looks: (band) => {
        if (band === 3) {
          return { kind: KIND.steel, a: 0.6, b: 1, tint: [1.3, 1.15, 1] };
        }
        return null;
      },
    });
    if (railTo <= railFrom) {
      return;
    }
    works.within("middle", () => {
      rail(works, radius + 0.1, railFrom, railTo);
      padFittings(works, radius, railFrom, railTo);
    });
  });
}

// The wedges and the lamps on a pad, on the side of its rail.
function padFittings(works, radius, railFrom, railTo) {
  const middle = (railFrom + railTo) / 2;
  for (const turn of [middle - 0.32, middle + 0.32]) {
    works.at([Math.sin(turn) * radius * 0.86, 0, Math.cos(turn) * radius * 0.86], turn + Math.PI / 2, () => {
      padWedge(works);
    });
  }
  for (let index = 0; index < 5; index += 1) {
    const turn = railFrom + ((railTo - railFrom) * (index + 0.5)) / 5;
    if (Math.abs(turn - middle) < 0.2) {
      continue;
    }
    works.at([Math.sin(turn) * radius * 0.92, 0, Math.cos(turn) * radius * 0.92], turn, () => {
      works.block([0.7, 0.1, 0.26], BLACK, { bevel: 0.03 });
      works.at([0, 0.1, 0], 0, () => {
        works.block([0.54, 0.05, 0.13], ORANGE_LAMP, { bevel: 0.02 });
      });
    });
  }
}

// One of the dark wedges on a pad: low in front, 1.1 m high behind, with a strip of
// light standing at its high end.
function padWedge(works) {
  const half = 0.2;
  const outline = [[-0.95, 0], [0.75, 0], [0.75, 1.12], [0.42, 1.12], [-0.95, 0.24]];
  const look = like(BLACK, { a: 0.45, tint: [0.62, 0.58, 0.58] });
  for (const side of [-1, 1]) {
    const ring = outline.map(([x, y]) => {
      return [x, y, side * half];
    });
    if (side < 0) {
      ring.reverse();
    }
    works.face(ring, look, ring.map((place) => {
      return [place[0], place[1]];
    }));
  }
  for (let index = 1; index < outline.length; index += 1) {
    const from = outline[index];
    const to = outline[(index + 1) % outline.length];
    works.face([[from[0], from[1], half], [from[0], from[1], -half], [to[0], to[1], -half], [to[0], to[1], half]], like(look, { a: 0.7, tint: [0.95, 0.86, 0.8] }));
  }
  works.at([0.56, 0.12, 0], 0, () => {
    works.block([0.12, 0.92, half * 2 + 0.05], { kind: KIND.glow, a: 0.12, tint: [1.9, 0.72, 0.32] }, { bevel: 0.02 });
  });
}

// A rail that follows a round edge: bent dark posts with two pipes.
export function rail(works, radius, from, to) {
  const count = Math.max(2, Math.round(((to - from) * radius) / 1.9));
  const rows = [[], []];
  for (let index = 0; index <= count; index += 1) {
    const turn = from + ((to - from) * index) / count;
    const way = [Math.sin(turn), Math.cos(turn)];
    const at = (out, up) => {
      return [way[0] * (radius + out), up, way[1] * (radius + out)];
    };
    works.tube([at(0, -0.1), at(0.22, 0.5), at(0.1, 1.12)], 0.06, 5, like(IRON, { a: 0.8 }));
    rows[0].push(at(0.1, 1.1));
    rows[1].push(at(0.22, 0.6));
    if (index % 3 === 1) {
      lamp(works, at(0.12, 0.2), ORANGE_LAMP, 0.16);
    }
  }
  works.tube(rows[0], 0.05, 4, like(IRON, { a: 0.9 }));
  works.tube(rows[1], 0.035, 4, like(IRON, { a: 0.9 }));
}

// A straight rail from one place to another.
export function fence(works, from, to, { lamps = true } = {}) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const count = Math.max(1, Math.round(long / 2.1));
  const at = (share, up) => {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + up, from[2] + (to[2] - from[2]) * share];
  };
  for (let index = 0; index <= count; index += 1) {
    const share = index / count;
    if (noise(from[0] + index * 2.3, 3, from[2]) > 0.86) {
      continue;
    }
    works.pole(at(share, -0.1), at(share, 1.08), 0.055, 0.05, 5, like(IRON, { a: 0.8 }));
    if (lamps && index % 3 === 1) {
      lamp(works, at(share, 0.12), RED_LAMP, 0.17);
    }
  }
  works.tube(hanging(at(0, 1.06), at(1, 1.06), 0.12, count), 0.045, 4, like(IRON, { a: 0.9 }));
  works.tube(hanging(at(0, 0.56), at(1, 0.56), 0.16, count), 0.035, 4, like(IRON, { a: 0.9 }));
}

/* ------------------------------------------------------------------ */
/* Huts                                                                 */
/* ------------------------------------------------------------------ */

// The letters the Fallen paint on their huts: strokes in a square of their own.
const LETTERS = [[[0, 0, 0, 1], [0, 1, 0.7, 1], [0.35, 0.5, 0.7, 0.5]], [[0, 0, 0.7, 0], [0.7, 0, 0.7, 1], [0, 0.5, 0.35, 1]], [[0, 1, 0.7, 1], [0.7, 1, 0.35, 0], [0, 0.4, 0.2, 0]], [[0, 0, 0, 0.6], [0.35, 0.2, 0.35, 1], [0.7, 0.4, 0.7, 1]]];

// A dome of plates. `radius` across, `high` up; `doors` are turns, 0 to the front.
export function hut(works, place, yaw, radius, high, { skin = TAN, doors = [0], face = null, band = true, glow = 0.7, vents = 5, sides = 34, letters = null } = {}) {
  works.at(place, yaw, () => {
    const surface = (turn, up, off = 0) => {
      const reach = radius * Math.pow(Math.cos(up), 0.72) + off * Math.cos(up);
      return [Math.sin(turn) * reach, Math.sin(up) * high + off * Math.sin(up), Math.cos(turn) * reach];
    };
    const profile = [];
    const steps = [6, 9, 12][works.detail];
    for (let step = 0; step <= steps; step += 1) {
      const place = surface(0, (step / steps) * 1.52);
      profile.push([Math.max(0.05, place[2]), place[1]]);
    }
    works.lathe([[radius * 1.03, -1.2], [radius * 1.04, 0.35], [radius, 0.42]].concat(profile.slice(1)), sides, skin);
    // Ribs over the dome where its plates meet.
    for (let rib = 0; rib < 5; rib += 1) {
      const rows = [];
      for (let step = 0; step <= 8; step += 1) {
        rows.push(surface(0.63 + (rib / 5) * FULL_TURN, 0.03 + (step / 8) * 1.4, 0.02));
      }
      works.tube(rows, 0.055, 4, like(skin, { a: 0.7, tint: skin.tint.map((part) => {
        return part * 0.7;
      }) }));
    }
    if (band) {
      for (const [from, to] of [[0.75, 1.9], [3.7, 5.3]]) {
        works.lathe([[surface(0, 0.12, 0.03)[2], surface(0, 0.12)[1]], [surface(0, 0.3, 0.03)[2], surface(0, 0.3)[1]]], 26, ORANGE, { from, to });
      }
    }
    if (letters !== null) {
      LETTERS.forEach((strokes, index) => {
        for (const [left, low, right, top] of strokes) {
          const from = [letters + (index - 1.5) * 0.17 + left * 0.13, 0.62 + low * 0.2];
          const to = [letters + (index - 1.5) * 0.17 + right * 0.13, 0.62 + top * 0.2];
          const wide = [0.012, 0.018];
          works.face([surface(from[0] - wide[0], from[1] - wide[1], 0.05), surface(from[0] + wide[0], from[1] - wide[1], 0.05), surface(to[0] + wide[0], to[1] + wide[1], 0.05), surface(to[0] - wide[0], to[1] + wide[1], 0.05)], ORANGE);
        }
      });
    }
    doors.forEach((turn, index) => {
      door(works, turn, radius, Math.min(high * 0.62, radius * 0.72), skin, glow, index);
    });
    if (face !== null) {
      const at = surface(face, 0.82, -radius * 0.05);
      works.at(at, face, () => {
        faceOf(works, radius * 0.36, skin);
      });
    }
    for (let vent = 0; vent < vents; vent += 1) {
      const turn = 0.5 + vent * 2.4;
      const up = 0.75 + 0.55 * noise(vent * 3, radius, 2);
      const at = surface(turn, up, -0.05);
      works.at(at, turn, () => {
        const size = radius * (0.1 + 0.05 * (vent % 2));
        works.lathe([[size * 0.55, -0.1], [size * 0.55, size * 0.5], [size, size * 0.55], [size * 0.95, size * 0.85], [size * 0.4, size * 1.05], [0.02, size * 1.08]], 12, like(GREY, { a: 0.6 }));
      }, { pitch: Math.PI / 2 - up });
    }
    works.at([0, high * 0.985, 0], 0, () => {
      works.lathe([[radius * 0.26, -0.12], [radius * 0.26, 0.1], [radius * 0.2, 0.2], [0.02, 0.24]], 16, IRON);
    });
  });
}

// A round door: a thick frame that stands out of the dome, and the blue room behind.
function door(works, turn, radius, high, skin, glow) {
  works.at([0, 0, 0], turn, () => {
    const wide = high * 0.52;
    // The room behind has to lie before the dome's own wall, so the frame stands out.
    const front = radius * 1.05 + 0.5;
    const back = radius * 0.62;
    const steps = [8, 12, 18][works.detail];
    const arch = (scale, depth) => {
      const rows = [];
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const angle = Math.PI * (1.12 * share - 0.06);
        rows.push([-Math.cos(angle) * wide * scale, Math.max(-0.3, high * 0.48 + Math.sin(angle) * high * 0.52 * scale), depth]);
      }
      return rows;
    };
    const shells = [[1.24, back], [1.24, front - 0.12], [1.14, front + 0.06], [1.02, front], [0.98, front - 0.2], [0.98, back]].map((row) => {
      return arch(row[0], row[1]);
    });
    works.skin(steps, 5, (column, row) => {
      return shells[row][column];
    }, (column, row) => {
      if (row > 3) {
        return like(BLACK, { tint: [0.8, 0.8, 0.9] });
      }
      return like(skin, { a: 0.55, ao: 0.9 });
    }, { isTurned: true, spotAt: (column, row) => {
      return [(column / steps) * high * 1.9, shells[row][0][2] + row * 0.1];
    } });
    // Dark slots along the frame.
    for (let slot = 1; slot < steps; slot += 2) {
      const place = shells[2][slot];
      lampBar(works, place, slot, steps);
    }
    const room = arch(0.99, radius * 1.05).reverse();
    works.face(room, { kind: KIND.inside, a: glow, tint: [1, 1, 1] }, room.map((place) => {
      return [place[0], place[1]];
    }));
  });
}

// One dark slot in a door's frame.
function lampBar(works, place, slot, steps) {
  const angle = Math.PI * (1.12 * (slot / steps) - 0.06);
  works.at([place[0], place[1], place[2] + 0.02], 0, () => {
    works.block([0.09, 0.34, 0.06], BLACK, { bevel: 0.02 });
  }, { roll: -angle });
}

// The "face" on a hut: a round head with one eye and a nose of bent pipe.
export function faceOf(works, size, skin, eyeLook = null) {
  let eye = { kind: KIND.steel, a: 0.6, tint: [0.7, 0.62, 0.6] };
  if (eyeLook !== null) {
    eye = eyeLook;
  }
  works.stone([0, 0, 0], [size * 2.1, size * 1.9, size * 1.9], skin, 40, 2);
  works.at([0, size * 0.28, size * 0.72], 0, () => {
    works.lathe([[size * 0.62, 0], [size * 0.62, size * 0.2], [size * 0.44, size * 0.26], [size * 0.42, size * 0.1], [size * 0.02, size * 0.08]], 18, like(skin, { a: 0.6 }));
    works.stone([0, size * 0.1, 0], [size * 0.6, size * 0.3, size * 0.6], eye, 2, 1);
  }, { pitch: Math.PI / 2 });
  const pipe = size * 0.17;
  works.tube([[size * 0.05, -size * 0.2, size * 0.7], [size * 0.05, -size * 0.25, size * 1.2], [size * 0.05, -size * 0.5, size * 1.32], [size * 0.05, -size * 1, size * 1.3]], pipe, 8, like(skin, { a: 0.6 }));
  works.tube([[-size * 0.1, -size * 0.42, size * 1.2], [-size * 0.7, -size * 0.44, size * 1.16]], pipe * 0.8, 7, like(skin, { a: 0.6 }));
}

/* ------------------------------------------------------------------ */
/* Tanks, cranes, cages                                                 */
/* ------------------------------------------------------------------ */

// A standing tank with bands. `stripe` puts an orange one round it.
export function tank(works, place, radius, high, look = TAN, stripe = true) {
  works.at(place, noise(place[0], 1, place[2]) * 6, () => {
    works.lathe([[radius * 1.1, 0], [radius * 1.1, high * 0.05], [radius * 0.96, high * 0.07], [radius * 0.96, high * 0.86], [radius * 0.86, high * 0.93], [radius * 0.5, high * 0.98], [0.02, high]], 20, look);
    works.within("middle", () => {
      for (const share of [0.3, 0.62, 0.84]) {
        works.lathe([[radius * 0.97, high * share - 0.08], [radius * 1.04, high * share - 0.05], [radius * 1.04, high * share + 0.05], [radius * 0.97, high * share + 0.08]], 20, like(IRON, { a: 0.6 }));
      }
      works.tube([[radius * 1.02, 0.2, 0], [radius * 1.12, high * 0.4, 0], [radius * 1.02, high * 0.7, 0.2]], 0.07, 5, IRON);
      works.lathe([[radius * 0.24, high * 0.97], [radius * 0.24, high * 1.05], [0.02, high * 1.06]], 10, IRON);
    });
    if (stripe) {
      works.lathe([[radius * 0.985, high * 0.66], [radius * 0.985, high * 0.78]], 20, ORANGE);
    }
  });
}

// An egg-shaped tank with an upright orange stripe and pipes.
export function eggTank(works, place, size) {
  works.at(place, 0, () => {
    works.stone([0, size * 0.62, 0], [size * 1.5, size * 1.4, size * 1.5], like(GREY, { tint: [0.5, 0.5, 0.56] }), 77, 2);
    works.lathe([[size * 0.75, 0], [size * 0.72, size * 0.25], [size * 0.5, size * 0.3]], 14, IRON);
    works.lathe([[size * 0.72, size * 0.4], [size * 0.76, size * 0.7], [size * 0.62, size * 1.05]], 26, ORANGE, { from: -0.16, to: 0.16 });
    for (const side of [-1, 0, 1]) {
      works.at([side * size * 0.45, size * 1.12, 0], 0, () => {
        works.lathe([[0.08, 0], [0.08, size * 0.32], [0.22, size * 0.34], [0.2, size * 0.42], [0.02, size * 0.45]], 8, GREY);
      });
    }
  });
}

// A crane on a bottle-shaped foot: post, pale elbow, thin jib with a wheel at its end.
// The jib points to `yaw` and rises by `rise`.
export function crane(works, place, yaw, high, long, rise, load = 1) {
  works.at(place, yaw, () => {
    works.lathe([[0.95, 0], [1, 0.5], [0.8, 1.5], [0.42, 2.1], [0.36, 2.6]], 14, TAN, { looks: (band) => {
      if (band === 1) {
        return like(GREY, { a: 0.5 });
      }
      return null;
    } });
    works.lathe([[0.83, 1.32], [0.78, 1.52]], 14, ORANGE);
    for (let part = 0; part < 5; part += 1) {
      const from = 2.4 + ((high - 2.8) * part) / 5;
      const wide = 0.34 - 0.03 * part;
      works.lathe([[wide * 0.7, from], [wide, from + 0.1], [wide, from + (high - 2.8) / 5 - 0.25], [wide * 0.6, from + (high - 2.8) / 5]], 9, like(IRON, { a: 0.55, c: 1, tint: [1.2, 1.1, 1] }));
    }
    works.at([0, high - 0.6, 0], 0, () => {
      works.block([0.85, 1.1, 1.5], TAN, { bevel: 0.25 });
      works.pole([-0.5, 0.55, 0.15], [0.5, 0.55, 0.15], 0.34, 0.34, 10, IRON);
    });
    const tip = [0, high + Math.sin(rise) * long, Math.cos(rise) * long];
    const start = [0, high, 0.5];
    const along = (share, side, up) => {
      return [side, start[1] + (tip[1] - start[1]) * share + up, start[2] + (tip[2] - start[2]) * share];
    };
    works.tube([along(0, 0, -0.25), along(1, 0, -0.06)], 0.1, 5, TAN);
    works.tube([along(0, -0.22, 0.25), along(1, -0.04, 0.06)], 0.06, 4, IRON);
    works.tube([along(0, 0.22, 0.25), along(1, 0.04, 0.06)], 0.06, 4, IRON);
    const struts = [5, 9, 13][works.detail];
    works.within("middle", () => {
      for (let index = 0; index < struts; index += 1) {
        const share = index / struts;
        const gap = 1 - share * 0.75;
        let sideways = 0.22;
        if (index % 2 === 0) {
          sideways = -0.22;
        }
        works.tube([along(share, sideways * gap, 0.25 * gap), along(share + 0.5 / struts, 0, -0.22 * gap), along(share + 1 / struts, -sideways * gap, 0.25 * gap)], 0.03, 3, IRON);
      }
    });
    works.at(tip, 0, () => {
      works.lathe([[0.3, -0.08], [0.46, -0.1], [0.46, 0.1], [0.3, 0.08], [0.3, -0.08]], 14, IRON);
    }, { roll: Math.PI / 2 });
    // The short tail with its weight.
    works.pole([0, high, -0.5], [0, high - 0.4, -2.2], 0.16, 0.12, 6, TAN);
    works.at([0, high - 0.9, -2.3], 0, () => {
      works.block([0.7, 0.8, 0.7], IRON, { bevel: 0.1 });
    });
    if (load === 1) {
      netOfMines(works, [tip[0], tip[1] - 0.4, tip[2]], 4.2, 1);
    } else if (load === 2) {
      works.tube(hanging(tip, [0.6, high * 0.3, tip[2] - 1], -0.2, 5), 0.05, 4, ROPE);
      netOfMines(works, [tip[0], tip[1] - 0.4, tip[2]], 7, 0.8);
    }
    works.tube(hanging([0, high + 0.6, 0], tip, 0.7, 6), 0.03, 3, ROPE);
  });
}

// A cage of bars with a mine in each of its rooms; `tint` is the colour of its bars.
export function cage(works, place, yaw, wide, high, deep, tint = [1.2, 1.1, 1.05]) {
  works.at(place, yaw, () => {
    const half = [wide / 2, deep / 2];
    const bars = like(IRON, { a: 0.7, tint });
    for (const x of [-1, 0, 1]) {
      for (const z of [-1, 1]) {
        works.pole([x * half[0], 0, z * half[1]], [x * half[0], high, z * half[1]], 0.09, 0.09, 4, bars);
      }
    }
    const floors = Math.max(2, Math.round(high / 0.55));
    for (let floor = 0; floor <= floors; floor += 1) {
      const y = (high * floor) / floors;
      let thick = 0.035;
      if (floor === 0 || floor === floors) {
        thick = 0.08;
      }
      for (const z of [-1, 1]) {
        works.pole([-half[0], y, z * half[1]], [half[0], y, z * half[1]], thick, thick, 4, bars);
      }
      for (const x of [-1, 1]) {
        works.pole([x * half[0], y, -half[1]], [x * half[0], y, half[1]], thick, thick, 4, bars);
      }
    }
    works.within("near", () => {
      for (const x of [-0.5, 0.5]) {
        mine(works, [x * half[0], high * 0.3, 0], Math.min(deep, half[0], high) * 0.68, Math.round(place[0] + x));
        mine(works, [x * half[0] * 0.9, high * 0.3 + Math.min(deep, half[0], high) * 0.62, 0.05], Math.min(deep, half[0], high) * 0.56, 2);
      }
    });
    const lid = { kind: KIND.mesh, a: 0.2, b: 0.4, c: 0, tint: [0.6, 0.55, 0.55] };
    works.face([[-half[0], high, half[1]], [half[0], high, half[1]], [half[0], high, -half[1]], [-half[0], high, -half[1]]], lid);
    works.face([[-half[0], 0.04, half[1]], [half[0], 0.04, half[1]], [half[0], 0.04, -half[1]], [-half[0], 0.04, -half[1]]], IRON);
  });
}

// A flight of open steps from low to high, `wide` across.
export function stairs(works, low, high, wide) {
  const long = Math.hypot(high[0] - low[0], high[2] - low[2]);
  const yaw = Math.atan2(high[0] - low[0], high[2] - low[2]);
  const count = Math.max(3, Math.round((high[1] - low[1]) / 0.34));
  works.at(low, yaw, () => {
    for (let step = 0; step < count; step += 1) {
      const share = (step + 0.5) / count;
      works.at([0, (high[1] - low[1]) * share, long * share], 0, () => {
        works.block([wide, 0.09, (long / count) * 1.05], DECK, { bevel: 0.02 });
      });
    }
    for (const side of [-1, 1]) {
      const at = (share, up) => {
        return [side * (wide / 2 + 0.05), (high[1] - low[1]) * share + up, long * share];
      };
      works.pole(at(0, -0.1), at(1, 0), 0.13, 0.13, 4, IRON);
      works.pole(at(0, 1), at(1, 1.05), 0.045, 0.045, 4, IRON);
      for (const share of [0, 0.5, 1]) {
        works.pole(at(share, 0), at(share, 1.03), 0.05, 0.05, 4, IRON);
      }
    }
  });
}

// A deck with a broken outline: its places round the edge [x, z], at height y. Beams
// and flared pillars carry it where `pillars` ([x, z, foot]) says so.
export function deck(works, outline, y, look = DECK, { thick = 0.42, pillars = [] } = {}) {
  const top = outline.map(([x, z]) => {
    return [x, y, z];
  });
  works.lid(top, look, true);
  works.lid(top.map((place) => {
    return [place[0], y - thick, place[2]];
  }), like(IRON, { a: 0.7, ao: 0.6, b: 0.6 }), false);
  let signed = 0;
  outline.forEach((place, index) => {
    const next = outline[(index + 1) % outline.length];
    signed += place[1] * next[0] - place[0] * next[1];
  });
  outline.forEach((place, index) => {
    let from = place;
    let to = outline[(index + 1) % outline.length];
    if (signed < 0) {
      const kept = from;
      from = to;
      to = kept;
    }
    works.face([[from[0], y - thick, from[1]], [to[0], y - thick, to[1]], [to[0], y, to[1]], [from[0], y, from[1]]], like(IRON, { a: 0.75, tint: [1.15, 1, 0.95] }));
    works.tube([[from[0], y - thick * 0.3, from[1]], [to[0], y - thick * 0.3, to[1]]], 0.13, 5, like(IRON, { a: 0.7 }));
  });
  for (const [x, z, foot] of pillars) {
    works.at([x, 0, z], 0, () => {
      works.lathe([[0.5, foot], [0.42, foot + 0.4], [0.4, y - thick - 1.7], [0.62, y - thick - 1], [1.35, y - thick - 0.1], [1.35, y - thick]], 10, like(GREY, { tint: [0.6, 0.55, 0.52] }));
    });
  }
}

// Crates, drums and small machines in a heap, for a deck.
export function clutter(works, place, seed, count = 6, spread = 2.4) {
  for (let index = 0; index < count; index += 1) {
    const pick = noise(seed * 3.1, index * 2.7, 5);
    const x = place[0] + (noise(seed, index * 3.3, 1) - 0.5) * spread * 2;
    const z = place[2] + (noise(seed, index * 2.1, 9) - 0.5) * spread * 1.4;
    const yaw = pick * 9;
    if (index % 4 === 0) {
      works.at([x, place[1], z], yaw, () => {
        works.block([1.2 + pick * 0.7, 0.7 + pick * 0.5, 0.9], like(GREY, { a: 0.75, tint: [0.62, 0.52, 0.46] }), { bevel: 0.12 });
        works.at([0, 0.72 + pick * 0.5, 0], 0.3, () => {
          works.block([0.8, 0.2, 0.5], IRON, { bevel: 0.05 });
        });
        if (index % 8 === 0) {
          lamp(works, [0.62 + pick * 0.36, 0.5, 0.2], ORANGE_LAMP, 0.14);
        }
      });
    } else if (index % 4 === 1) {
      works.at([x, place[1], z], yaw, () => {
        works.lathe([[0.42, 0], [0.45, 0.1], [0.42, 0.5], [0.46, 0.55], [0.42, 0.62], [0.42, 1.05], [0.36, 1.1], [0.02, 1.1]], 12, like(TAN, { a: 0.85, tint: [0.8, 0.6, 0.5] }));
      });
    } else if (index % 4 === 2) {
      mine(works, [x, place[1] + 0.35, z], 0.75, index);
    } else {
      works.at([x, place[1], z], yaw, () => {
        works.block([0.9, 0.3, 0.9], BLACK, { bevel: 0.08 });
        works.at([0, 0.28, 0], 0, () => {
          works.lathe([[0.34, 0], [0.34, 0.5], [0.22, 0.66], [0.02, 0.68]], 9, IRON);
        });
        works.pole([0.1, 0.8, 0], [0.22, 1.9, 0.1], 0.03, 0.015, 4, BLACK);
      });
    }
  }
}

// A bundle of loose planks and a rolled net.
export function planks(works, place, yaw, seed) {
  works.at(place, yaw, () => {
    for (let index = 0; index < 5; index += 1) {
      works.at([(index - 2) * 0.3, 0.02 + (index % 2) * 0.1, noise(seed, index, 1)], (noise(seed, index, 4) - 0.5) * 0.3, () => {
        works.block([0.26, 0.09, 3 + noise(seed, index, 7) * 1.4], POLE, { bevel: 0.02 });
      });
    }
  });
}
