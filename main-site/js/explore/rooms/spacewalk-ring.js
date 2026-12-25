// Explore: the great double ring of the Morning Star with its three wings of
// blue sun panels, and the Fallen Ketch that waits beside it.
import { HUB, KETCH, RING } from "./spacewalk-plan.js";
import { KINDS, acrossOf, add, chanceAt, unitOf } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, WHITE, dishMast, lampLook } from "./spacewalk-hull.js";

const SHELL = { colour: [0.36, 0.34, 0.34], kind: KINDS.hull, open: 1 };
const RED_SHEET = { colour: [0.62, 0.07, 0.035], kind: KINDS.steel, open: 1 };
const TEAL_LAMP = lampLook([0.3, 1, 0.85], 0.6);
const BLUE_LAMP = lampLook([0.45, 0.68, 1], 0.7);

// A place on the ring: `turn` in radians from the lowest point, how far from the
// middle, and how far to the front.
function onRing(turn, far, ahead) {
  return [RING.middle[0] + Math.sin(turn) * far, RING.middle[1] - Math.cos(turn) * far, RING.middle[2] + ahead];
}

// One of the two rings: two pale rims with a dark channel full of machines
// between them.
function buildBand(welder, { far, ahead, wide, deep, isOuter }) {
  const { detail } = welder;
  const count = [60, 90, 100][detail];
  const step = (Math.PI * 2) / count;
  // The outline of the band, [out, ahead], once round.
  const rim = wide * 0.27;
  const profile = [
    [-deep, -wide], [-deep, -wide + rim], [-deep * 0.45, -wide + rim], [-deep * 0.45, wide - rim], [-deep, wide - rim], [-deep, wide],
    [deep, wide], [deep, wide - rim], [deep * 0.4, wide - rim], [deep * 0.4, -wide + rim], [deep, -wide + rim], [deep, -wide],
  ];
  const rows = [];
  for (let index = 0; index <= count; index += 1) {
    rows.push(profile.map(([out, aside]) => {
      return onRing(index * step, far + out, ahead + aside);
    }));
  }
  welder.skin(rows, SHELL, {
    isRound: true,
    lookAt(row, column) {
      if (column === 2 || column === 8 || column === 1 || column === 3 || column === 7 || column === 9) {
        return DARK;
      }
      if (isOuter && (column === 5 || column === 0) && chanceAt(Math.floor(row / 4), 3, 1) > 0.82) {
        return RED_SHEET;
      }
      return SHELL;
    },
  });
  for (let index = 0; index < count; index += 1) {
    const turn = (index + 0.5) * step;
    const long = far * step;
    const out = unitOf([Math.sin(turn), -Math.cos(turn), 0]);
    const along = [Math.cos(turn), Math.sin(turn), 0];
    welder.within(onRing(turn, far, ahead), along, out, [0, 0, 1], () => {
      // Struts across the channel, inside and outside.
      for (const side of [-0.94, 0.94]) {
        welder.bar([-long / 2, side * deep, rim - wide], [long / 2, side * deep, wide - rim], 0.3, 0.3, FRAME, { up: [0, 1, 0] });
        if (detail > 0) {
          welder.bar([long / 2, side * deep, rim - wide], [-long / 2, side * deep, wide - rim], 0.3, 0.3, FRAME, { up: [0, 1, 0] });
          welder.bar([-long / 2, side * deep, rim - wide], [-long / 2, side * deep, wide - rim], 0.4, 0.4, FRAME, { up: [0, 1, 0] });
        }
      }
      // Machines on the rims and lamps in rows.
      const chance = chanceAt(index, far, 2);
      if (chance > 0.4) {
        const size = 0.6 + chanceAt(index, far, 4) * 1.6;
        welder.box([0, -deep - size * 0.4, wide - rim * (0.3 + chance * 0.5)], [size * 2.2, size, size], GREY);
      }
      if (detail > 0 && chance < 0.55) {
        welder.box([long * 0.2, deep + 0.4, rim * 0.6 - wide], [2.6, 0.9, 1.4], SHELL);
        welder.box([-long * 0.24, -deep - 0.7, 0.4 * rim - wide], [0.4, 1.8, 0.4], WHITE);
      }
      const isLit = chanceAt(Math.floor(index / 3), far, 6);
      if (isLit > 0.42) {
        let lamp = TEAL_LAMP;
        if (isOuter || isLit > 0.8) {
          lamp = BLUE_LAMP;
        }
        let ends = [0];
        if (detail > 0) {
          ends = [-0.28, 0.04, 0.3];
        }
        for (const place of ends) {
          if (chanceAt(index, place, 9) > 0.3) {
            welder.box([place * long, -deep - 0.2, wide - rim * 0.5], [long * 0.14, 0.9, 0.5], lamp);
            welder.box([place * long, -deep * 0.72, wide + 0.3], [long * 0.12, 0.4, 0.9], lamp);
          }
        }
      }
      if (isOuter && chanceAt(index, 8, 8) > 0.8) {
        welder.box([0, 0, wide - rim * 0.4], [long * 0.9, deep * 1.5, rim * 0.9], RED_SHEET);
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
  buildBand(welder, { far: RING.inner, ahead: 5, wide: 8.5, deep: 3.2, isOuter: false });
  buildBand(welder, { far: RING.outer, ahead: -6, wide: 9, deep: 3.6, isOuter: true });
  // Short girders that hold one ring in the other.
  for (let index = 0; index < 24; index += 1) {
    const turn = ((index + 0.5) / 24) * Math.PI * 2;
    welder.truss(onRing(turn, RING.inner + 3, 3), onRing(turn, RING.outer - 3.4, -3), { wide: 2.6, high: 3.4, bay: [12, 6, 4.4][detail], thick: 0.5, strut: 0.26, look: FRAME, up: [0, 0, 1] });
  }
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

// One wing: a long girder with five pairs of blue panels, dishes at its end.
function buildWing(welder, turn) {
  const { detail } = welder;
  const out = [Math.sin(turn), -Math.cos(turn), 0];
  const along = [Math.cos(turn), Math.sin(turn), 0];
  welder.within(onRing(turn, 0, 24), along, out, [0, 0, 1], () => {
    const start = 72;
    const end = 326;
    welder.truss([0, start, 0], [0, end, 0], { wide: 6, high: 6, bay: [18, 9, 6.4][detail], thick: 0.8, strut: 0.4, look: FRAME, up: [0, 0, 1] });
    const cell = { colour: [0.05, 0.085, 0.3], kind: KINDS.cells, open: 1 };
    for (let pair = 0; pair < 5; pair += 1) {
      const from = start + 12 + pair * 45 + Math.floor(pair / 3) * 6;
      for (const sign of [-1, 1]) {
        // Four strips for each panel, with gaps between them.
        for (let strip = 0; strip < 4; strip += 1) {
          const low = from + strip * 8.6;
          const near = sign * 5;
          const far = sign * 33;
          welder.quad([near, low, 0], [far, low, 0], [far, low + 7.7, 0], [near, low + 7.7, 0], cell, [[0, 0], [28, 0], [28, 7.7], [0, 7.7]]);
        }
        welder.bar([sign * 3, from + 17, 0], [sign * 33, from + 17, 0], 0.6, 0.9, FRAME, { up: [0, 0, 1] });
      }
    }
    for (const [x, y] of [[-6, 312], [6, 312], [-11, 320], [11, 320], [-6, 330], [6, 330]]) {
      welder.turned([x, y, 0], [0, 0, 1], [[0, 0.1], [0.5, 2], [1.6, 3.4], [1.8, 3.4], [0.8, 0.1]], [8, 12, 18][detail], GREY);
      welder.bar([x, y, 0], [0, y, 0], 0.5, 0.5, FRAME);
    }
    welder.bar([0, end, 0], [0, end + 34, 0], 0.7, 0.7, DARK);
    welder.bar([-4, end + 12, 0], [4, end + 12, 0], 0.5, 0.5, DARK);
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
  const forward = unitOf([0.94, -0.16, -0.3]);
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
      welder.turned(add(engine, [0, 0, -5.8]), [0, 0, -1], [[0, 2 * size], [0.1, 0.05]], round, lampLook([1, 0.3, 0.1], 0.75));
      lamps.push([sign * 14, -5, -38.4, 3.4, 1, 0.3, 0.12, 0.8]);
    }
    // The great round engine on its back.
    const from = scaled([0, 15, -16]);
    welder.turned(from, [0, 0, -1], [[-9, 2], [-7, 6.4], [-2, 8.6], [4, 9.2], [6, 9.9], [9, 9.9], [10, 9.2], [18, 9.2], [19, 9.8], [22, 9.8], [23, 8.4], [20, 7.4]].map(([far, radius]) => {
      return [far * size, radius * size];
    }), round + 6, plate);
    welder.turned(add(from, [0, 0, -20 * size]), [0, 0, -1], [[0, 7.4 * size], [-1.6, 4.4 * size]], round + 6, lampLook([1, 0.2, 0.05], 0.85));
    welder.turned(add(from, [0, 0, -18.4 * size]), [0, 0, -1], [[0, 4.4 * size], [1.6, 2.6 * size], [1.7, 0.05]], round + 6, dark);
    lamps.push([0, 15, -40.5, 11, 1, 0.34, 0.14, 1.3]);
    for (let index = 0; index < 10; index += 1) {
      const angle = (index / 10) * Math.PI * 2;
      const x = Math.cos(angle) * 9.7;
      const y = 15 + Math.sin(angle) * 9.7;
      welder.bar(scaled([x, y, -18]), scaled([x, y, -40]), 0.7 * size, 0.7 * size, dark, { hasEnds: true });
      if (index % 3 === 0) {
        lamps.push([x, y, -40.6, 0.9, 1, 0.3, 0.2, 1]);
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
  for (let index = 0; index < 9; index += 1) {
    skiffs.push([KETCH.at[0] + 30 + chanceAt(index, 1, 4) * 90, KETCH.at[1] - 34 + chanceAt(index, 2, 4) * 62, KETCH.at[2] - 50 - chanceAt(index, 3, 4) * 70]);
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
