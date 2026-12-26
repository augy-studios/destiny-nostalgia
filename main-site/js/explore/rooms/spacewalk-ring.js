// Explore: the great double ring of the Morning Star with its three wings of
// blue sun panels, and the Fallen Ketch that waits beside it.
import { HUB, KETCH, RING } from "./spacewalk-plan.js";
import { KINDS, acrossOf, add, chanceAt, unitOf } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, WHITE, dishMast, lampLook } from "./spacewalk-hull.js";

const SHELL = { colour: [0.25, 0.24, 0.26], kind: KINDS.hull, open: 1 };
const RED_SHEET = { colour: [0.62, 0.07, 0.035], kind: KINDS.steel, open: 1 };
const HOLLOW = { colour: [0.3, 0.29, 0.31], kind: KINDS.ribs, open: 1 };
const TEAL_LAMP = lampLook([0.3, 1, 0.85], 0.8);
const BLUE_LAMP = lampLook([0.3, 0.8, 1], 0.5);

// A place on the ring: `turn` in radians from the lowest point, how far from the
// middle, and how far to the front.
function onRing(turn, far, ahead) {
  return [RING.middle[0] + Math.sin(turn) * far, RING.middle[1] - Math.cos(turn) * far, RING.middle[2] + ahead];
}

// One turn of the ring: a deep dark band full of ribs and machines between two
// rims, with short teal lamps in groups. `rows` of its outline are [out, ahead].
function buildBand(welder) {
  const { detail } = welder;
  const count = [60, 90, 120][detail];
  const step = (Math.PI * 2) / count;
  const { inner, outer } = RING;
  const profile = [
    [inner - 4, -11], [inner - 4, 11], [inner + 2, 13], [inner + 5, 9], [inner + 13, 7], [inner + 15, 11], [inner + 20, 11], [inner + 22, 6], [outer - 9, 5], [outer - 7, 12], [outer, 13], [outer + 5, 9], [outer + 5, -11], [outer - 6, -13], [inner + 6, -13],
  ];
  const rows = [];
  for (let index = 0; index <= count; index += 1) {
    rows.push(profile.map(([far, aside]) => {
      return onRing(index * step, far, aside);
    }));
  }
  welder.skin(rows, SHELL, {
    isRound: true,
    lookAt(row, column) {
      if (column === 3 || column === 7) {
        return DARK;
      }
      if (column === 0) {
        return HOLLOW;
      }
      if (column === 10 && chanceAt(Math.floor(row / 4), 3, 1) > 0.86) {
        return RED_SHEET;
      }
      return SHELL;
    },
  });
  for (let index = 0; index < count; index += 1) {
    const turn = (index + 0.5) * step;
    const long = inner * step;
    const out = unitOf([Math.sin(turn), -Math.cos(turn), 0]);
    const along = [Math.cos(turn), Math.sin(turn), 0];
    welder.within(onRing(turn, inner, 0), along, out, [0, 0, 1], () => {
      const chance = chanceAt(index, 7, 2);
      // Ribs across the whole band, thick ones now and then.
      let thick = 0.8;
      if (index % 6 === 0) {
        thick = 2.2;
      }
      welder.box([long / 2, 20, 10], [thick, 46, 4], FRAME);
      welder.box([long / 2, -4.4, 0], [thick, 1.6, 22], FRAME);
      // Boxes, tanks and pipes in the two channels.
      const size = 1.6 + chanceAt(index, 9, 4) * 2.4;
      welder.box([0, 9, 9], [size * 2.2, size * 1.6, 4 + chance * 4], GREY);
      if (detail > 0) {
        welder.box([long * 0.2, 28, 8], [size * 1.4, 7, 5], SHELL);
        welder.box([-long * 0.24, 17.6, 12], [2.2, 3, 3 + chance * 3], RUST);
        welder.box([-long * 0.1, -5, -5 + chance * 10], [size * 1.6, 1.6, 2.6], GREY);
      }
      // The lamps stand in groups of a few, then there are none for a while.
      if (chanceAt(Math.floor(index / 4), 5, 6) > 0.6) {
        let ends = [0];
        if (detail > 0) {
          ends = [-0.3, 0, 0.3].filter((place) => {
            return chanceAt(index, place, 7) > 0.24;
          });
        }
        for (const place of ends) {
          welder.box([place * long, -0.6, 13], [long * 0.11, 0.9, 1], TEAL_LAMP);
          if (chanceAt(index, place, 9) > 0.45) {
            welder.box([place * long, 38.6, 13], [long * 0.1, 0.8, 0.8], BLUE_LAMP);
          }
          if (chanceAt(index, place, 5) > 0.4) {
            welder.box([place * long, -4.4, 6], [long * 0.11, 0.8, 0.9], TEAL_LAMP);
          }
        }
      }
      if (chanceAt(index, 8, 8) > 0.93) {
        welder.box([0, 17.6, 11.6], [long * 0.6, 3, 1], RED_SHEET);
      }
    });
  }
}

// The ring is built at the size it once had in the plan and then made bigger.
function inRingSize(welder, work) {
  const { middle, size } = RING;
  welder.within(middle.map((value) => {
    return value * (1 - size);
  }), [1, 0, 0], [0, 1, 0], [0, 0, 1], work, size);
}

export function buildRing(welder) {
  inRingSize(welder, () => {
    buildBothRings(welder);
  });
}

function buildBothRings(welder) {
  const { detail } = welder;
  buildBand(welder);
  // Struts from the heart of the station: one down, two up to the sides.
  for (const [turn, from] of [[0, 32], [Math.PI * 0.68, 44], [-Math.PI * 0.68, 44]]) {
    for (const aside of [-4, 4]) {
      const along = [Math.cos(turn), Math.sin(turn), 0];
      const start = add(onRing(turn, from, 14), along, aside);
      welder.truss(start, add(onRing(turn, RING.inner - 3, 5), along, aside), { wide: 3, high: 3, bay: [14, 7, 5][detail], thick: 0.55, strut: 0.28, look: FRAME, up: [0, 0, 1] });
    }
  }
  // A few masts that stand out from the rim.
  for (const turn of [0.02, -0.34, 0.5, 1.9, -2.2]) {
    const foot = onRing(turn, RING.outer + 3, -2);
    welder.bar(foot, onRing(turn, RING.outer + 17, -2), 0.9, 0.9, WHITE, { hasEnds: true });
    welder.box(onRing(turn, RING.outer + 14, -2), [3, 5, 2.4], GREY);
  }
}

// One wing inside the ring: a girder with four pairs of blue panels.
function buildWing(welder, turn) {
  const { detail } = welder;
  const out = [Math.sin(turn), -Math.cos(turn), 0];
  const along = [Math.cos(turn), Math.sin(turn), 0];
  welder.within(onRing(turn, 0, 24), along, out, [0, 0, 1], () => {
    const start = 66;
    const end = 178;
    welder.truss([0, start, 0], [0, end, 0], { wide: 3, high: 3, bay: [18, 9, 5][detail], thick: 0.5, strut: 0.26, look: FRAME, up: [0, 0, 1] });
    const cell = { colour: [0.05, 0.085, 0.3], kind: KINDS.cells, open: 1 };
    for (let pair = 0; pair < 4; pair += 1) {
      const from = start + 6 + pair * 26;
      for (const sign of [-1, 1]) {
        // Four strips for each panel, with gaps between them.
        for (let strip = 0; strip < 4; strip += 1) {
          const low = from + strip * 5.2;
          const near = sign * 3;
          const far = sign * 18;
          welder.quad([near, low, 0], [far, low, 0], [far, low + 4.6, 0], [near, low + 4.6, 0], cell, [[0, 0], [28, 0], [28, 7.7], [0, 7.7]]);
        }
        welder.bar([sign * 1.6, from + 10, 0.3], [sign * 18, from + 10, 0.3], 0.5, 0.8, FRAME, { up: [0, 0, 1] });
      }
    }
  });
}

export function buildWings(welder) {
  inRingSize(welder, () => {
    for (const turn of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
      buildWing(welder, turn);
    }
  });
  dishMast(welder, [HUB.middle[0] - 60, HUB.middle[1] - 44, HUB.front], [-0.8, -0.4, 0.4], 22);
}

// The Ketch: a long blade of a ship, with a round engine on its back that glows
// like a stove. Returns the lamps on it.
export function buildKetch(welder) {
  const { detail } = welder;
  const lamps = [];
  const dark = { colour: [0.26, 0.27, 0.3], kind: KINDS.steel, open: 1 };
  const plate = { colour: [0.42, 0.44, 0.48], kind: KINDS.hull, open: 1 };
  const forward = unitOf([0.2, -0.1, -0.97]);
  const [side, above] = acrossOf(forward);
  const size = KETCH.length / 118;
  welder.within(KETCH.at, side, above, forward, () => {
    const scaled = (list) => {
      return list.map((value) => {
        return value * size;
      });
    };
    // The body, from its stern (-) to its beak (+): [along, half width, top, bottom, lift].
    const body = [
      [-44, 5, 5, -6, 1], [-40, 10, 8, -9, 1], [-28, 13, 9.5, -11, 1], [-12, 13, 9, -10, 0.5], [4, 10.5, 7, -7.5, 0], [20, 7.4, 4.6, -5.4, -0.6], [38, 4.2, 2.6, -3.2, -1.6], [54, 1.8, 1, -1.4, -2.6], [68, 0.3, 0.2, -0.2, -3.4],
    ];
    const round = [8, 14, 20][detail];
    welder.skin(body.map(([along, wide, top, bottom, lift]) => {
      const line = [];
      for (let index = 0; index < round; index += 1) {
        const angle = (index / round) * Math.PI * 2;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        let height = top;
        if (y < 0) {
          height = -bottom;
        }
        // Squarer than an egg.
        line.push(scaled([Math.sign(x) * Math.abs(x) ** 0.75 * wide, lift + Math.sign(y) * Math.abs(y) ** 0.8 * height, along]));
      }
      return line;
    }), plate, { isRound: true, sharp: 0.62 });
    welder.turned(scaled([0, 1, -44]), [0, 0, -1], [[0, 5 * size], [0.4, 0.1]], round, dark);
    // Two wings swept forward to long points, thin as blades, one lower than the other.
    for (const sign of [-1, 1]) {
      const wing = [
        // [along, from the middle, how far out, height, thickness]
        [-34, 9, 25, 0.5, 2.6], [-16, 11, 31, -1.4, 3.2], [4, 9.5, 27, -3.2, 2.6], [22, 6.6, 18, -4.2, 2], [42, 3.6, 9.6, -5, 1.2], [62, 1, 4.4, -5.8, 0.4],
      ];
      welder.skin(wing.map(([along, near, far, height, thick]) => {
        return [
          scaled([sign * near, height + thick, along]), scaled([sign * (near + far) * 0.5, height + thick * 0.7 - 1, along - 1]), scaled([sign * far, height - 3.4, along - 5]),
          scaled([sign * (near + far) * 0.5, height - thick - 1, along - 1]), scaled([sign * near, height - thick, along]),
        ];
      }), dark, { isRound: true, sharp: 0.8 });
      // Smaller engines under the wings.
      const engine = scaled([sign * 14, -5, -30]);
      welder.turned(engine, [0, 0, -1], [[-12, 0.4], [-9, 2.6 * size], [0, 3.1 * size], [7, 2.7 * size], [7.2, 2.1 * size], [5.8, 2 * size]], round, plate);
      welder.turned(add(engine, [0, 0, -5.8]), [0, 0, -1], [[0, 2 * size], [0.1, 0.05]], round, lampLook([1, 0.24, 0.14], 0.55));
      lamps.push([sign * 14, -5, -38.4, 3.6, 1, 0.16, 0.08, 0.7]);
    }
    // The great round engine on its back.
    const from = scaled([0, 15, -16]);
    welder.turned(from, [0, 0, -1], [[-9, 2], [-7, 6.4], [-2, 8.6], [4, 9.2], [6, 9.9], [9, 9.9], [10, 9.2], [18, 9.2], [19, 9.8], [22, 9.8], [23, 8.4], [20, 7.4]].map(([far, radius]) => {
      return [far * size, radius * size];
    }), round + 6, plate);
    // Behind it a dark neck, and at its end the big red stern: a glowing plate that
    // bulges out, so that it is seen from the side too, with a dark bar across it.
    welder.turned(from, [0, 0, -1], [[20, 7.4], [21, 6.6], [29, 6.2], [30, 8.2], [31.4, 8.6], [31.6, 8]].map(([far, radius]) => {
      return [far * size, radius * size];
    }), round + 6, dark);
    // It is dark red at its rim and hotter towards its middle, behind thin dark vanes.
    const glow = [[31.6, 8], [33, 7.8], [34.2, 7.1], [35.2, 5.8], [35.9, 3.8], [36.2, 1.8], [36.3, 0.05]];
    for (const [first, last, strength] of [[0, 2, 0.26], [2, 3, 0.34], [3, 4, 0.42], [4, 6, 0.54]]) {
      welder.turned(from, [0, 0, -1], glow.slice(first, last + 1).map(([far, radius]) => {
        return [far * size, radius * size];
      }), round + 6, lampLook([1, 0.16, 0.09], strength));
    }
    const vanes = [6, 12, 16][detail];
    for (let index = 0; index < vanes; index += 1) {
      const angle = ((index + 0.5) / vanes) * Math.PI * 2;
      for (let step = 1; step < 4; step += 1) {
        const place = ([far, radius]) => {
          return scaled([Math.cos(angle) * (radius + 0.05), 15 + Math.sin(angle) * (radius + 0.05), -16.05 - far]);
        };
        welder.bar(place(glow[step]), place(glow[step + 1]), 0.3 * size, 0.3 * size, dark);
      }
    }
    welder.turned(from, [0, 0, -1], [[35.7, 4.1], [36.1, 4.2], [36.3, 3.7], [35.9, 3.6]].map(([far, radius]) => {
      return [far * size, radius * size];
    }), round + 6, dark);
    welder.box(scaled([0, 14, -51]), scaled([17, 2, 3.4]), dark);
    welder.box(scaled([0, 14, -52.4]), scaled([9, 1.6, 1.4]), dark);
    lamps.push([0, 15, -53, 16, 1, 0.1, 0.05, 0.5]);
    for (let index = 0; index < 10; index += 1) {
      const angle = (index / 10) * Math.PI * 2;
      const x = Math.cos(angle) * 9.7;
      const y = 15 + Math.sin(angle) * 9.7;
      welder.bar(scaled([x, y, -18]), scaled([x, y, -46.6]), 0.7 * size, 0.7 * size, dark, { hasEnds: true });
      if (index % 3 === 0) {
        lamps.push([x, y, -47.2, 0.9, 1, 0.3, 0.2, 1]);
      }
    }
    welder.box(scaled([0, 9.4, -16]), scaled([5, 6, 18]), dark);
    // Plates, pipes and towers on the hull.
    for (let index = 0; index < [16, 44, 90][detail]; index += 1) {
      const along = -38 + chanceAt(index, 1, 7) * 66;
      const angle = chanceAt(index, 2, 7) * Math.PI * 2;
      const share = 1 - Math.max(0, along) / 62;
      const wide = 12.4 * Math.max(0.2, share ** 0.8);
      const high = 9 * Math.max(0.2, share);
      let look = plate;
      if (index % 2 === 0) {
        look = dark;
      }
      welder.box(scaled([Math.cos(angle) * wide, 0.4 + Math.sin(angle) * high, along]), scaled([1.4 + chanceAt(index, 3, 7) * 3, 0.9 + chanceAt(index, 4, 7) * 1.6, 2 + chanceAt(index, 5, 7) * 8]), look);
    }
    for (const [x, y, z] of [[-10, 5, 2], [-9, 4, 9], [9, 5, 6], [-12, 3, -8], [6, 3, 24], [-5, 2, 32], [12, 2, -20]]) {
      welder.box(scaled([x, y, z]), scaled([0.8, 0.8, 0.8]), lampLook([1, 0.94, 0.82], 0.9));
      lamps.push([x, y, z, 1.1, 1, 0.92, 0.8, 0.9]);
    }
    for (const x of [-3, 3]) {
      welder.bar(scaled([x, 7, -4]), scaled([x * 1.4, 20, -9]), 0.3, 0.3, RUST);
    }
  });
  // Skiffs that hang in the dark between the Ketch and Europa.
  const skiffs = [];
  for (let index = 0; index < 2; index += 1) {
    skiffs.push([KETCH.at[0] + 10 + chanceAt(index, 1, 4) * 30, KETCH.at[1] - 34 + chanceAt(index, 2, 4) * 62, KETCH.at[2] - 50 - chanceAt(index, 3, 4) * 70]);
  }
  for (const at of skiffs) {
    welder.skin([[-2.4, 0.8, 0.7], [-0.4, 1.1, 0.9], [1.8, 0.6, 0.5], [3.6, 0.1, 0.08]].map(([along, wide, high]) => {
      return [[-wide, 0, along], [0, high, along], [wide, 0, along], [0, -high, along]].map(([x, y, z]) => {
        return add(add(add(at, forward, z), side, x), above, y);
      });
    }), dark, { isRound: true });
    // Its mast, the pods at its sides and the crew's deck behind.
    const part = (x, y, z) => {
      return add(add(add(at, forward, z * 0.55), side, x * 0.55), above, y * 0.55);
    };
    for (const wide of [-1, 1]) {
      welder.bar(part(wide * 1.6, 0.4, 0), part(wide * 4.6, 1.4, -3), 0.4, 0.5, dark);
      welder.bar(part(wide * 4.6, 1.4, -5), part(wide * 4.6, 1.2, 0.6), 0.8, 0.9, dark, { hasEnds: true });
    }
    welder.bar(part(0, 1, -2), part(0, 5.4, -4.4), 0.3, 0.5, dark);
    welder.bar(part(0, 0.6, -4), part(0, 0.8, -9), 1.3, 0.8, dark, { hasEnds: true });
  }
  return lamps.map(([x, y, z, ...rest]) => {
    const at = add(add(add(KETCH.at, side, x * size), above, y * size), forward, z * size);
    return [...at, ...rest];
  });
}
