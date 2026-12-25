// Explore: what stands far off round the Forgotten Shore (see
// forgotten-shore-around.js): the dish and the long houses of Skywatch on their
// red hill, the hall with the round roof by the sea, the port over the bay with
// its cranes and the liner, and the Fallen's ships in the sky.

import { KIND, PAINT } from "./forgotten-shore-around-look.js";
import { DISH, HALL } from "./forgotten-shore-around-plan.js";

const WALL = { kind: KIND.concrete, a: 0.7, b: 0.4, tint: [0.72, 0.68, 0.66] };
const BAND = { kind: KIND.concrete, a: 0.9, b: 0.2, tint: [0.42, 0.4, 0.4] };
const TALL = { kind: KIND.concrete, a: 0.5, tint: [0.96, 0.82, 0.7] };
const DARK = { kind: KIND.metal, a: 0.6, c: PAINT.brown, tint: [0.5, 0.48, 0.5] };
const BOWL = { kind: KIND.metal, a: 0.3, c: PAINT.blue, tint: [0.8, 0.8, 0.84] };
const TIN = { kind: KIND.metal, a: 0.36, c: PAINT.cream, tint: [1.2, 1.24, 1.3] };

// A mast with cross pieces and a stay or two.
function addMast(yard, random, place, tall) {
  yard.pipe(place, [place[0], place[1] + tall, place[2]], 0.4, 0.14, 5, DARK);
  for (let arm = 0; arm < 4; arm += 1) {
    const level = place[1] + tall * (0.4 + 0.15 * arm);
    const reach = 1.2 + random() * 1.8;
    yard.beam([place[0] - reach, level, place[2]], [place[0] + reach, level, place[2]], 0.24, DARK);
    yard.box([0.9, 1.3, 0.9], [place[0] + reach * Math.sign(random() - 0.5), level, place[2]], DARK);
  }
}

// The dish: a deep bowl of ribs on a yoke, turned up to the sky.
function addDish(yard, place, radius, sides) {
  yard.within(place, [2.5, 0, 0], function dish() {
    yard.pipe([0, 0, 0], [0, 7, 0], 3, 2.2, 10, WALL);
    yard.box([6, 2.4, 5], [0, 6, 0], DARK);
    for (const side of [-1, 1]) {
      yard.beam([side * 2.8, 7, 0], [side * 2.4, 12, 0.4], 1, DARK);
    }
    yard.within([0, 12, 0], [0, -0.7, 0], function bowl() {
      const rings = [];
      for (let ring = 0; ring <= 5; ring += 1) {
        const share = ring / 5;
        const row = [];
        for (let step = 0; step < sides; step += 1) {
          const angle = step / sides * Math.PI * 2;
          row.push([Math.cos(angle) * radius * (0.08 + 0.92 * share), Math.sin(angle) * radius * (0.08 + 0.92 * share), 1.6 + radius * 0.42 * share * share]);
        }
        rings.push(row);
      }
      yard.loft(rings, BOWL, { startCap: true });
      // Ribs and hoops behind it, the feed on three struts before it.
      for (let rib = 0; rib < 12; rib += 1) {
        const angle = rib / 12 * Math.PI * 2;
        const half = [Math.cos(angle) * radius * 0.55, Math.sin(angle) * radius * 0.55, 1.1 + radius * 0.13];
        yard.beam([Math.cos(angle) * 1.2, Math.sin(angle) * 1.2, 0.2], half, 0.3, DARK);
        yard.beam(half, [Math.cos(angle) * radius * 0.98, Math.sin(angle) * radius * 0.98, 1.3 + radius * 0.4], 0.26, DARK);
      }
      for (let strut = 0; strut < 3; strut += 1) {
        const angle = 0.5 + strut * 2.09;
        yard.beam([Math.cos(angle) * radius * 0.7, Math.sin(angle) * radius * 0.7, 1.6 + radius * 0.2], [0, 0, radius * 0.95], 0.26, DARK);
      }
      yard.pipe([0, 0, radius * 0.84], [0, 0, radius * 1.02], 0.9, 0.6, 8, DARK, { startCap: true, endCap: true });
    });
  });
}

// A long low house in panels with a dark band of windows and a flat roof.
function addLongHouse(yard, random, place, size, turn) {
  const [long, high, deep] = size;
  yard.within(place, [turn, 0, 0], function house() {
    yard.box([long, high + 4, deep], [0, -4, 0], WALL);
    yard.box([long * 0.97, high * 0.2, deep + 0.4], [0, high * 0.52, 0], BAND);
    yard.box([long + 1.4, 0.8, deep + 1.4], [0, high, 0], WALL);
    const bays = Math.round(long / 5);
    for (let bay = 0; bay <= bays; bay += 1) {
      for (const side of [-1, 1]) {
        yard.box([0.6, high, 0.5], [(bay / bays - 0.5) * (long - 0.7), 0, side * (deep / 2 + 0.24)], WALL);
      }
    }
    for (let box = 0; box < bays / 2; box += 1) {
      yard.box([1.4 + random() * 3, 0.8 + random() * 2, 1.4 + random() * 2], [(random() - 0.5) * long * 0.9, high + 0.7, (random() - 0.5) * deep * 0.7], WALL, random());
    }
  });
}

// Everything on the hill.
function addSkywatch(yard, random, quality, ground) {
  const top = ground.heightAt(DISH[0], DISH[1]);
  let sides = 28;
  if (quality === "low") {
    sides = 14;
  }
  yard.within([DISH[0], top, DISH[1]], [0.72, 0, 0], function skywatch() {
    addLongHouse(yard, random, [-14, 0, -20], [74, 9, 15], 0.04);
    addLongHouse(yard, random, [38, -2, -14], [46, 7, 14], -0.2);
    addLongHouse(yard, random, [-38, 0, 2], [24, 7, 22], 0.1);
    // The tall block with the dish on top.
    yard.box([15, 32, 14], [4, -4, -10], TALL);
    yard.box([16.4, 1.4, 15.4], [4, 19, -10], WALL);
    yard.box([16.2, 1.2, 15.2], [4, 28, -10], BAND);
    for (const side of [-1, 1]) {
      yard.box([1.6, 27, 15], [4 + side * 7, 0, -10], WALL);
    }
    yard.box([7, 4, 0.4], [4, 22, -17.2], BAND);
    addDish(yard, [4, 28.4, -10], 13.5, sides);
    addMast(yard, random, [-44, 7, -14], 16);
    addMast(yard, random, [-34, 9, -18], 11);
    addMast(yard, random, [30, 7, -12], 13);
    addMast(yard, random, [56, 4, -12], 19);
    addMast(yard, random, [60, 4, -16], 13);
    // The two short drums beside the mast on the right.
    for (const drum of [[46, 5], [52, 3]]) {
      yard.pipe([drum[0], 4, -12], [drum[0], 12, -12], 3.4, 3.4, 12, WALL, { endCap: true });
      yard.pipe([drum[0], 9, -12], [drum[0], 9.8, -12], 3.6, 3.6, 12, BAND);
    }
    // The terrace wall under the houses.
    for (let slab = 0; slab < 26; slab += 1) {
      yard.box([4.4, 12, 1.2], [-58 + slab * 4.7, -11.4 - random() * 1.4, -34 + Math.abs(slab - 13) * 0.5], WALL, (random() - 0.5) * 0.06, 0.08);
    }
  }, 1.32);
}

// The hall with the round roof, lower down on the side of the sea.
function addHall(yard, random, quality, ground) {
  const level = ground.heightAt(HALL[0], HALL[1]);
  let steps = 14;
  if (quality === "low") {
    steps = 7;
  }
  yard.within([HALL[0], level - 1, HALL[1]], [0.3, 0, 0], function hall() {
    yard.box([44, 27, 26], [0, -20, 0], WALL);
    yard.box([44.6, 1.6, 26.6], [0, 3.6, 0], BAND);
    for (let bay = 0; bay < 11; bay += 1) {
      for (const side of [-1, 1]) {
        yard.box([0.8, 8, 0.6], [-21 + bay * 4.2, -1, side * 13.2], WALL);
      }
    }
    const rings = [-22, -11, 0, 11, 22].map(function arch(along) {
      const row = [];
      for (let step = 0; step <= steps; step += 1) {
        const angle = Math.PI * step / steps;
        row.push([along, 7 + Math.sin(angle) * 7.4, Math.cos(angle) * 13]);
      }
      return row;
    });
    yard.loft(rings, TIN, { isOpen: true });
    for (const end of [0, 4]) {
      yard.fan(rings[end], WALL);
    }
    for (let rib = 0; rib < 9; rib += 1) {
      let last = null;
      for (let step = 0; step <= steps; step += 1) {
        const angle = Math.PI * step / steps;
        const place = [-20 + rib * 5, 7.1 + Math.sin(angle) * 7.4, Math.cos(angle) * 13.1];
        if (last !== null) {
          yard.beam(last, place, 0.3, DARK, 0.24);
        }
        last = place;
      }
    }
    addMast(yard, random, [26, 0, 8], 9);
    yard.box([6, 18, 5], [27, -16, -4], WALL);
  });
}

// Small dark houses in the valley between the shore and the hill (ref 13, 03).
function addVillage(yard, random, ground) {
  for (const house of [[-60, 60, 12, 4, 7, 0.4], [-84, 92, 9, 3.4, 6, 1.1], [-104, 72, 14, 4.6, 8, 0.2], [-50, 104, 8, 3.4, 6, 0.8], [-128, 104, 10, 4, 7, -0.3], [-70, 134, 11, 4, 7, 0.6], [30, 68, 9, 3.4, 6, 0.3], [-20, 70, 8, 3.2, 5.4, 1.3]]) {
    const height = ground.heightAt(house[0], house[1]);
    yard.within([house[0], height - 0.6, house[1]], [house[5], 0, 0], function hut() {
      yard.box([house[2], house[3], house[4]], [0, 0, 0], WALL);
      yard.box([house[2] + 1, 0.3, house[4] + 1], [0, house[3], 0], DARK, 0, (random() - 0.5) * 0.08);
      for (let window = 0; window < 3; window += 1) {
        for (const side of [-1, 1]) {
          yard.box([1.3, 1.2, 0.12], [(window - 1) * house[2] * 0.28, house[3] * 0.45, side * (house[4] / 2 + 0.05)], BAND);
          yard.beam([(window - 1) * house[2] * 0.28 - 0.8, house[3] * 0.43, side * (house[4] / 2 + 0.1)], [(window - 1) * house[2] * 0.28 + 0.8, house[3] * 0.43, side * (house[4] / 2 + 0.1)], 0.14, WALL);
        }
      }
      yard.box([1.4, 1.3, 1.2], [house[2] * 0.2, house[3] + 0.3, 0], DARK, 0.4);
    });
    addPole(yard, house[0] + house[2] * 0.7, height, house[1] + 3);
  }
}

// A wooden pole with two arms.
function addPole(yard, pointX, height, pointZ) {
  yard.pipe([pointX, height - 1, pointZ], [pointX + 0.2, height + 9, pointZ], 0.17, 0.12, 5, DARK);
  yard.beam([pointX - 1.1, height + 8.2, pointZ], [pointX + 1.4, height + 8.2, pointZ], 0.16, DARK);
  yard.beam([pointX - 0.8, height + 7.2, pointZ], [pointX + 1.1, height + 7.2, pointZ], 0.14, DARK);
}

/* ------------------------------------------------------------------ */
/* Over the sea                                                         */
/* ------------------------------------------------------------------ */

// A crane of the port: a tall gate with a long arm.
function addCrane(yard, place, size, turn) {
  const steel = { kind: KIND.far, a: 0.3, tint: [0.36, 0.4, 0.44] };
  yard.within(place, [turn, 0, 0], function crane() {
    for (const across of [-9, 9]) {
      for (const deep of [-7, 7]) {
        yard.beam([across, 0, deep], [across * 0.8, 40, deep * 0.8], 1.9, steel);
      }
      yard.beam([across * 0.9, 20, -6.5], [across * 0.9, 20, 6.5], 1.4, steel);
    }
    yard.beam([-9, 27, 0], [9, 27, 0], 1.6, steel);
    yard.beam([-24, 40, 0], [46, 43, 0], 2.6, steel);
    yard.beam([0, 40, 0], [0, 62, 0], 1.7, steel);
    yard.beam([0, 61, 0], [44, 43, 0], 0.8, steel);
    yard.beam([0, 61, 0], [-23, 41, 0], 0.8, steel);
    yard.box([9, 5, 6], [-14, 35, 0], steel);
  }, size);
}

// A great ship far out: a hull with houses in steps and two funnels.
function addLiner(yard, place, long, turn, tint) {
  const paint = { kind: KIND.far, a: 0.35, tint };
  const dark = { kind: KIND.far, a: 0.3, tint: [0.3, 0.27, 0.27] };
  yard.within(place, [turn, 0.02, 0.03], function liner() {
    const rings = [-0.5, -0.44, -0.2, 0.2, 0.4, 0.52].map(function ring(share, index) {
      const wide = [3, 7, 9, 9, 5, 0.4][index] / 100 * long;
      const high = [11, 10, 9, 9, 11, 13][index] / 100 * long;
      return [[share * long, high, -wide], [share * long * 0.96, -4, -wide * 0.7], [share * long * 0.96, -4, wide * 0.7], [share * long, high, wide]];
    });
    yard.loft(rings, dark, { isOpen: true });
    yard.box([0.62 * long, 0.05 * long, 0.13 * long], [-0.05 * long, 0.085 * long, 0], paint);
    yard.box([0.46 * long, 0.05 * long, 0.11 * long], [-0.08 * long, 0.13 * long, 0], paint);
    yard.box([0.24 * long, 0.045 * long, 0.09 * long], [-0.1 * long, 0.175 * long, 0], paint);
    yard.pipe([-0.14 * long, 0.2 * long, 0], [-0.15 * long, 0.29 * long, 0], 0.026 * long, 0.024 * long, 8, dark, { endCap: true });
    yard.pipe([0.1 * long, 0.17 * long, 0], [0.1 * long, 0.3 * long, 0], 0.004 * long, 0.003 * long, 4, dark);
  });
}

// The far side of the bay (new 04, 06, 07; ref 04 and 08).
function addPort(yard, random) {
  for (const crane of [[430, -1330, 1, 0.3], [490, -1345, 1, 0.3], [545, -1362, 1, 0.3], [700, -1330, 0.9, 0.5], [-420, -1500, 1, -0.2], [-350, -1510, 1, -0.2]]) {
    addCrane(yard, [crane[0], -1, crane[1]], crane[2], crane[3]);
  }
  addLiner(yard, [150, -1, -1220], 190, 0.12, [0.95, 0.9, 0.84]);
  addLiner(yard, [-560, -1, -1420], 170, -0.3, [0.7, 0.62, 0.56]);
  addLiner(yard, [860, -1, -1240], 150, 2.7, [0.62, 0.52, 0.46]);
  // The low spit all of it lies against, with sheds.
  const sand = { kind: KIND.far, a: 0.6, tint: [0.46, 0.38, 0.3] };
  for (const spit of [[560, -1420, 460, 46], [-420, -1580, 420, 40], [1080, -1160, 380, 60]]) {
    const rings = [];
    for (let ring = 0; ring <= 14; ring += 1) {
      const share = ring / 14;
      const wide = spit[3] * Math.sin(Math.PI * share) * (0.7 + random() * 0.6) + 0.5;
      const high = 9 * Math.sin(Math.PI * share) * (0.4 + random());
      const along = spit[0] + (share - 0.5) * spit[2] * 2;
      rings.push([[along, -2, spit[1] + wide], [along, high * 0.7, spit[1] + wide * 0.5], [along, high, spit[1]], [along, -2, spit[1] - wide]]);
    }
    yard.loft(rings, sand, { isOpen: true });
    for (let shed = 0; shed < 9; shed += 1) {
      yard.box([14 + random() * 34, 6 + random() * 15, 16], [spit[0] + (random() - 0.5) * spit[2] * 1.3, 1, spit[1] + 8], { kind: KIND.far, a: 0.4, tint: [0.44, 0.44, 0.46] }, random() * 0.4);
    }
  }
}

/* ------------------------------------------------------------------ */
/* In the sky                                                           */
/* ------------------------------------------------------------------ */

// One Fallen ship, `long` metres from end to end along z: a tall blunt bow with
// a slanted face, a flat back of plates, a dark belly with gear, a drawn-out tail.
function addKetch(yard, random, long) {
  const plate = { kind: KIND.far, a: 0.4, tint: [0.27, 0.34, 0.48] };
  const light = { kind: KIND.far, a: 0.4, tint: [0.36, 0.43, 0.57] };
  const dark = { kind: KIND.far, a: 0.4, tint: [0.13, 0.17, 0.26] };
  const rows = [[-0.5, 0.035, 0.05, 0.055], [-0.47, 0.07, 0.075, 0.075], [-0.36, 0.095, 0.08, 0.06], [-0.12, 0.105, 0.07, 0.05], [0.12, 0.1, 0.055, 0.05], [0.3, 0.08, 0.04, 0.035], [0.42, 0.045, 0.02, 0.02], [0.5, 0.012, 0.008, 0.006]];
  const rings = rows.map(function ringAt(row) {
    const [share, wide, high, deep] = row;
    const along = share * long;
    // The bow leans: its top reaches further than its keel.
    const lean = 0.05 * long * Math.max(0, -share - 0.3) / 0.2;
    return [[-wide * long, 0, along], [-wide * long * 0.78, high * long * 0.8, along - lean * 0.6], [-wide * long * 0.3, high * long, along - lean], [wide * long * 0.3, high * long, along - lean], [wide * long * 0.78, high * long * 0.8, along - lean * 0.6], [wide * long, 0, along], [wide * long * 0.6, -deep * long, along + lean], [-wide * long * 0.6, -deep * long, along + lean]];
  });
  yard.loft(rings, plate, { startCap: true, endCap: true, looks(ring, step) {
    if (step > 4) {
      return dark;
    }
    if (step === 2 || (ring + step) % 4 === 0) {
      return light;
    }
    return null;
  } });
  // Seams between the plates: lines along the hull and round it.
  for (const side of [-1, 1]) {
    for (const [out, high] of [[0.096, 0.024], [0.085, 0.052], [0.045, 0.071]]) {
      yard.beam([side * out * long, high * long, -0.34 * long], [side * out * 1.07 * long, high * 0.92 * long, 0.02 * long], long * 0.0022, dark, long * 0.003);
    }
    for (const share of [-0.33, -0.2, -0.08, 0.05]) {
      yard.beam([side * 0.105 * long, 0.004 * long, share * long], [side * 0.082 * long, 0.062 * long, share * long], long * 0.0024, light, long * 0.0024);
    }
  }
  for (let piece = 0; piece < 16; piece += 1) {
    const along = (random() * 0.74 - 0.44) * long;
    yard.box([long * (0.03 + random() * 0.07), long * 0.016, long * (0.03 + random() * 0.1)], [(random() - 0.5) * long * 0.1, long * (0.062 + 0.018 * Math.max(0, -along / long)), along], light, 0, 0.02);
  }
  for (let gear = 0; gear < 15; gear += 1) {
    const along = (random() * 0.7 - 0.42) * long;
    yard.box([long * (0.01 + random() * 0.05), long * (0.02 + random() * 0.03), long * (0.02 + random() * 0.05)], [(random() - 0.5) * long * 0.11, -long * (0.07 + random() * 0.012), along], dark);
  }
  // The slanted windows on its cheek glow a cold white.
  for (let light2 = 0; light2 < 4; light2 += 1) {
    for (const side of [-1, 1]) {
      yard.box([long * 0.003, long * 0.012, long * 0.006], [side * long * 0.1, long * 0.012, (-0.1 + light2 * 0.022) * long], { kind: KIND.lamp, tint: [0.7, 0.76, 0.95] }, 0, 0.4);
    }
  }
}

// The long banners that wind behind a ship: two ribbons with darker edges.
function addBanner(yard, from, to, wide, sag) {
  const cloth = { kind: KIND.far, a: 0.2, tint: [0.34, 0.4, 0.56] };
  const edge = { kind: KIND.far, a: 0.2, tint: [0.62, 0.68, 0.82] };
  const rings = [];
  for (let step = 0; step <= 22; step += 1) {
    const share = step / 22;
    const wave = Math.sin(share * 9) * sag * Math.sin(Math.PI * share) + sag * 0.8 * Math.sin(Math.PI * share);
    const place = [0, 1, 2].map(function mix(axis) {
      return from[axis] + (to[axis] - from[axis]) * share;
    });
    const half = wide * (0.5 + 0.2 * Math.sin(share * 11));
    rings.push([-1, -0.72, 0.72, 1].map(function across(off) {
      return [place[0], place[1] - wave + off * half, place[2] + off * half * 0.5];
    }));
  }
  yard.loft(rings, cloth, { isOpen: true, looks(ring, step) {
    if (step !== 1) {
      return edge;
    }
    return null;
  } });
}

// The group of three great ships and some small ones over the bay (new 03, seen
// from the ruin over the hill of the dish and to its right).
function addFallenShips(yard, random, quality) {
  const ships = [[-803, 400, 475, 500, -1.87, -0.05], [-930, 335, 13, 440, -2.05, 0.03], [-850, 262, 450, 320, -1.8, -0.03], [-960, 360, 290, 56, -1.7, 0], [-980, 372, 190, 56, -1.8, 0], [-760, 300, 470, 24, -1.2, 0]];
  ships.forEach(function hang(ship, index) {
    if (quality === "low" && index > 3) {
      return;
    }
    yard.within([ship[0], ship[1], ship[2]], [ship[4], ship[5], 0.04], function ketch() {
      addKetch(yard, random, ship[3]);
    });
  });
  addBanner(yard, [-1020, 372, 412], [-1010, 318, 90], 13, 20);
  addBanner(yard, [-1010, 352, 400], [-1000, 296, 96], 10, 26);
}

// Puts down everything that stands far off.
export async function addFar(yard, random, quality, ground, breathe) {
  addSkywatch(yard, random, quality, ground);
  await breathe();
  addHall(yard, random, quality, ground);
  addVillage(yard, random, ground);
  await breathe();
  addPort(yard, random);
  addFallenShips(yard, random, quality);
  await breathe();
}
