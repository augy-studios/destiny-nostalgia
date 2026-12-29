// Explore: what stands far off round the Mothyards (see mothyards-around.js): the
// endless wall over the lake with its roof and its back, the plain on the right
// with its domes, pads, parked aircraft and ruined towers, and the Fallen ships
// that hang over it.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";

const SEED = 97;
const SLIM_PIER = { kind: KIND.concrete, a: 0.6, tint: [1.2, 1.12, 1.08] };
const PIER = { kind: KIND.concrete, a: 0.2, tint: [1.9, 1.86, 1.82] };
const SKIN = { kind: KIND.pipes, a: 0.7, tint: [1.4, 1.26, 1.22] };
const DARK_SKIN = { kind: KIND.pipes, a: 0.9, tint: [0.95, 0.86, 0.84] };
const TRUSS = { kind: KIND.lattice, a: 0.36, b: 0.3, c: 0.4, tint: [1.2, 1.15, 1.1] };
const RUST = { kind: KIND.metal, a: 0.8, tint: [0.95, 0.8, 0.74] };
const PALE_PIPE = { kind: KIND.metal, a: 0.24, c: 0.2, tint: [1.4, 1.26, 1.2] };
const ROSY = { kind: KIND.metal, a: 0.6, tint: [1.4, 0.92, 0.82] };
const TEAL = { kind: KIND.metal, a: 0.25, tint: [0.42, 0.72, 0.68] };
const DECK = { kind: KIND.concrete, a: 0.8, b: 0.4, tint: [0.6, 0.6, 0.58] };

// The wall's own way: [x, z] corners from left to right.
const WALL_WAY = [[-2250, -1080], [-1500, -920], [-800, -820], [-100, -780], [560, -800], [1150, -920], [1640, -1130]];

// A place on the wall's way, `along` metres from its left end: [x, z, turn].
function onWay(along) {
  let left = along;
  for (let index = 0; index < WALL_WAY.length - 1; index += 1) {
    const from = WALL_WAY[index];
    const to = WALL_WAY[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (left <= long || index === WALL_WAY.length - 2) {
      const share = left / long;
      return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, -Math.atan2(to[1] - from[1], to[0] - from[0])];
    }
    left -= long;
  }
  return [0, 0, 0];
}

// One bay of the wall, `wide` metres, front to +z. `bay`: { high, isBent (knee piers with rust pipes, or straight ones),
// isMain (its pier is one of the broad ones) }.
function addBay(yard, random, quality, wide, bay) {
  const high = bay.high;
  const half = wide / 2;
  // The skin, standing back, the shelf at its foot and the plain back.
  yard.face([[-half, 0, 0], [half, 0, 0], [half, high, 0], [-half, high, 0]], SKIN, [[bay.along, 0], [bay.along + wide, 0], [bay.along + wide, high], [bay.along, high]]);
  yard.face([[-half, 0, -40], [half, 0, -40], [half, high, -34], [-half, high, -34]], DARK_SKIN, [[bay.along, 0], [bay.along + wide, 0], [bay.along + wide, high], [bay.along, high]]);
  yard.face([[-half, high, 0], [half, high, 0], [half, high, -34], [-half, high, -34]], DECK);
  if (quality !== "low") {
    yard.face([[-half, 15, 34], [half, 15, 34], [half, 15, 0], [-half, 15, 0]], DECK);
    yard.face([[-half, -6, 35], [half, -6, 35], [half, 15, 34], [-half, 15, 34]], DARK_SKIN, [[bay.along, 0], [bay.along + wide, 0], [bay.along + wide, 21], [bay.along, 21]]);
  }
  // The pier on its left: a slab whose front edge has a knee.
  // Every third one is a broad white one; those between are slimmer and lower.
  let pier = SLIM_PIER;
  let wideHalf = 1.5;
  let crown = 1;
  if (bay.isMain) {
    pier = PIER;
    wideHalf = 3.4;
    crown = 7;
  }
  // It curves back over the top like a rib.
  let profile = [[0, 0], [22, 0], [22, high * 0.8], [20.6, high * 0.9], [16, high * 0.97 + crown * 0.5], [8, high + crown], [-6, high + crown]];
  if (bay.isBent) {
    profile = [[0, 0], [37, 0], [36, 9], [19, high * 0.36], [22, high * 0.8], [21, high * 0.92], [14, high + crown], [-6, high + crown + 1]];
  }
  const near = profile.map(function put(place) {
    return [-half - wideHalf, place[1], place[0]];
  });
  const far = profile.map(function put(place) {
    return [-half + wideHalf, place[1], place[0]];
  });
  yard.loft([near, far], pier);
  for (const side of [near, far]) {
    // Fanned from the foot of the skin, which sees every other corner.
    for (let index = 1; index < side.length - 1; index += 1) {
      yard.face([side[0], side[index], side[index + 1]], pier);
    }
  }
  // Under the roof a girder runs from pier to pier; over it lie great pipes.
  yard.face([[-half + 2, 69, 15], [half - 2, 69, 15], [half - 2, 80, 15], [-half + 2, 80, 15]], TRUSS, [[0, 0], [wide - 4, 0], [wide - 4, 11], [0, 11]]);
  let pipeLook = PALE_PIPE;
  if (random() < 0.3) {
    pipeLook = ROSY;
  }
  let sides = 5;
  if (quality === "low") {
    sides = 3;
  }
  yard.pipe([-half, high + 2, 9], [half, high + 2 + (random() - 0.5) * 2, 9], 5, 5, sides, pipeLook);
  if (quality === "low") {
    return;
  }
  if (bay.isBent) {
    for (let pipe = 0; pipe < 2; pipe += 1) {
      if (random() < 0.75) {
        const across = -half + 7 + pipe * 13 + random() * 5;
        yard.pipe([across, 13, 26], [across + 5 + random() * 5, high * 0.8, 4], 1.7, 1.7, 4, ROSY);
      }
    }
    // A pair of open masts between the piers.
    if (random() < 0.7) {
      for (const across of [2, 9]) {
        yard.face([[across, 8, 20], [across + 4.4, 8, 20], [across + 4.4, high * 0.7, 20], [across, high * 0.7, 20]], TRUSS, [[0, 0], [3.7, 0], [3.7, high * 0.6], [0, high * 0.6]]);
      }
    }
  } else {
    yard.box([4 + random() * 5, high * 0.6, 9], [half - 7, 0, 5], SLIM_PIER);
  }
  // What clutters the roof: sheds, vents, plates (picture 05).
  if (random() < 0.7) {
    yard.box([8 + random() * 16, 4 + random() * 8, 8 + random() * 9], [(random() - 0.5) * 20, high, -18], RUST, random() * 0.3);
  }
  if (random() < 0.4) {
    yard.box([5, 9 + random() * 9, 5], [(random() - 0.5) * 24, high, -26], DECK);
  }
}

// The whole wall, from past the left end of the lake to the mountain.
export async function addWall(yard, random, quality, ground, breathe) {
  let wide = 41;
  if (quality === "low") {
    wide = 92;
  }
  let whole = 0;
  for (let index = 0; index < WALL_WAY.length - 1; index += 1) {
    whole += Math.hypot(WALL_WAY[index + 1][0] - WALL_WAY[index][0], WALL_WAY[index + 1][1] - WALL_WAY[index][1]);
  }
  const count = Math.floor(whole / wide);
  for (let index = 0; index < count; index += 1) {
    const along = (index + 0.5) * wide;
    const [pointX, pointZ, turn] = onWay(along);
    const high = 106 + fractalNoise(index * 0.05, 5, SEED, 2) * 8;
    // Straight piers on the left, knees on the right, as in the video.
    const isBent = pointX > -330;
    yard.within([pointX, Math.min(14, ground.heightAt(pointX, pointZ)) - 4, pointZ], [turn, 0, 0], function bay() {
      addBay(yard, random, quality, wide, { high, isBent, along, isMain: index % 3 === 0 || wide > 60 });
    });
    if (index % 8 === 7) {
      await breathe();
    }
  }
}

/* ------------------------------------------------------------------ */
/* The plain on the right                                               */
/* ------------------------------------------------------------------ */

// A low launch building: a wide pad with a teal rim, blocks and a white dome.
function addDomeYard(yard, random, quality, size) {
  yard.box([size * 2.2, 7, size * 1.5], [0, -2, 0], { kind: KIND.concrete, a: 0.8, b: 0.5, tint: [0.55, 0.55, 0.53] });
  yard.box([size * 2.3, 1.6, size * 1.6], [0, 4, 0], TEAL);
  yard.box([size * 1.3, 8, size * 0.9], [size * 0.2, 5, 0], { kind: KIND.corrugated, a: 0.5, tint: [0.6, 0.72, 0.74] });
  let sides = 12;
  let rows = 5;
  if (quality === "low") {
    sides = 7;
    rows = 2;
  }
  const rings = [];
  for (let row = 0; row <= rows; row += 1) {
    const angle = -0.35 + row / rows * (Math.PI / 2 + 0.33);
    const ring = [];
    for (let side = 0; side < sides; side += 1) {
      const round = side / sides * Math.PI * 2 + row * 0.26;
      ring.push([size * 0.2 + Math.cos(round) * Math.cos(angle) * size * 0.36, 16 + Math.sin(angle) * size * 0.36, Math.sin(round) * Math.cos(angle) * size * 0.36]);
    }
    rings.push(ring);
  }
  yard.loft(rings, { kind: KIND.concrete, a: 0.7, tint: [1.2, 1.24, 1.26] });
  for (let block = 0; block < 5; block += 1) {
    yard.box([6 + random() * 18, 5 + random() * 8, 6 + random() * 12], [(random() - 0.5) * size * 2, 5, (random() - 0.5) * size * 1.3], DECK);
  }
  yard.pipe([-size * 1.1, 3, size * 0.9], [size * 1.2, 3, size * 0.9], 1.6, 1.6, 5, RUST);
}

// A parked aircraft with swept wings and two fins, blue and white (picture 20).
function addParked(yard, long) {
  const blue = { kind: KIND.metal, a: 0.12, tint: [0.42, 0.5, 0.78] };
  const pale = { kind: KIND.metal, a: 0.15, tint: [1.1, 1.14, 1.2] };
  yard.pipe([0, 2, -long / 2], [0, 2.4, long / 2], 0.6, 1.9, 6, pale, { startCap: true, endCap: true });
  for (const side of [-1, 1]) {
    yard.face([[side * 1.2, 2.4, -long * 0.1], [side * long * 0.5, 2.1, long * 0.36], [side * long * 0.5, 2.1, long * 0.46], [side * 1.2, 2.4, long * 0.34]], blue);
    yard.face([[side * 1.4, 2.6, long * 0.24], [side * 1.4, 2.6, long * 0.46], [side * 3.4, 8, long * 0.56], [side * 3.4, 8, long * 0.44]], blue);
  }
}

// A ruined tower of the old pads far off: a broken shaft with ribs of steel.
function addRuin(yard, random, wide, high) {
  const look = { kind: KIND.metal, a: 0.7, tint: [0.42, 0.38, 0.38] };
  const open = { kind: KIND.lattice, a: 0.32, b: 0.7, c: 0.5, tint: [0.6, 0.52, 0.5] };
  yard.box([wide * 2.4, 14, wide * 1.8], [0, -6, 0], DECK);
  yard.box([wide * 0.62, high * 0.92, wide * 0.7], [-wide * 0.16, 0, 0], look, 0, 0, 0.02);
  yard.box([wide * 0.3, high * (0.6 + random() * 0.3), wide * 0.4], [wide * 0.36, 0, wide * 0.1], look, 0.1);
  for (const deep of [-0.45, 0.45]) {
    yard.face([[-wide * 0.6, 0, wide * deep], [wide * 0.62, 0, wide * deep], [wide * 0.5, high * 0.86, wide * deep * 0.8], [-wide * 0.5, high, wide * deep * 0.8]], open);
    yard.beam([wide * 1.1, 0, wide * deep], [wide * 0.4, high * 0.42, wide * deep * 0.7], wide * 0.12, DECK);
    yard.beam([-wide * 1.1, 0, wide * deep], [-wide * 0.4, high * 0.3, wide * deep * 0.7], wide * 0.12, DECK);
  }
  for (let arm = 0; arm < 9; arm += 1) {
    const level = high * (0.3 + 0.68 * random());
    yard.beam([0, level, 0], [(random() - 0.35) * wide * 1.6, level + (random() - 0.6) * 8, (random() - 0.5) * wide], 1.4, look);
  }
}

// Everything on the plain.
export async function addPlain(yard, random, quality, ground, breathe) {
  const domes = [[430, 330, 46, 0.3], [520, 180, 40, 1.1], [640, 420, 52, 0.7], [760, 250, 44, 2.2], [590, 60, 34, 0.2], [380, 560, 48, 1.7]];
  for (const place of domes) {
    yard.within([place[0], ground.heightAt(place[0], place[1]), place[1]], [place[3], 0, 0], function pad() {
      addDomeYard(yard, random, quality, place[2]);
    });
  }
  await breathe();
  const ruins = [[1010, 330, 34, 168], [1130, 390, 30, 160], [900, 480, 16, 78], [1290, 210, 14, 70], [980, -390, 30, 62], [1210, -420, 22, 50]];
  for (const place of ruins) {
    yard.within([place[0], ground.heightAt(place[0], place[1]), place[1]], [random() * 0.8, 0, 0], function tower() {
      addRuin(yard, random, place[2], place[3]);
    });
  }
  let parked = 26;
  if (quality === "low") {
    parked = 9;
  }
  for (let index = 0; index < parked; index += 1) {
    const row = Math.floor(index / 7);
    const pointX = 430 + (index % 7) * 44 + random() * 14;
    const pointZ = -245 - row * 46 + random() * 10;
    yard.within([pointX, ground.heightAt(pointX, pointZ) + 0.4, pointZ], [2.2 + random() * 0.3, 0, 0], function plane() {
      addParked(yard, 19 + random() * 8);
    });
  }
  await breathe();
}

/* ------------------------------------------------------------------ */
/* The Fallen ships                                                     */
/* ------------------------------------------------------------------ */

// A Fallen ketch: a long purple-grey wedge of plates with a deep belly, ribs and
// banners (picture 07).
function addKetch(yard, random, long) {
  const hull = { kind: KIND.metal, a: 0.3, tint: [0.44, 0.37, 0.52] };
  const dark = { kind: KIND.metal, a: 0.5, tint: [0.22, 0.18, 0.26] };
  const rows = [[-0.5, 0.05, 0.03, 0], [-0.42, 0.13, 0.06, -0.01], [-0.2, 0.15, 0.08, -0.02], [0.05, 0.12, 0.085, -0.03], [0.24, 0.13, 0.07, -0.02], [0.38, 0.08, 0.05, 0], [0.5, 0.03, 0.02, 0.02]];
  const rings = rows.map(function ringAt(row) {
    const wide = row[1] * long;
    const high = row[2] * long;
    const lift = row[3] * long;
    return [[-wide, lift, row[0] * long], [-wide * 0.55, lift + high * 0.7, row[0] * long], [wide * 0.55, lift + high * 0.7, row[0] * long], [wide, lift, row[0] * long], [wide * 0.5, lift - high, row[0] * long], [-wide * 0.5, lift - high, row[0] * long]];
  });
  yard.loft(rings, hull, { startCap: true, endCap: true, looks(ring, step) {
    if ((ring + step) % 3 === 0) {
      return dark;
    }
    return null;
  } });
  for (let plate = 0; plate < 8; plate += 1) {
    const along = (random() - 0.5) * 0.8 * long;
    yard.box([long * (0.05 + random() * 0.1), long * 0.02, long * (0.04 + random() * 0.09)], [(random() - 0.5) * long * 0.16, long * (0.03 + random() * 0.025), along], hull, random());
  }
  for (let fin = 0; fin < 6; fin += 1) {
    const along = -0.4 + fin * 0.15;
    yard.box([long * 0.02, long * 0.07, long * 0.05], [(fin % 2 - 0.5) * long * 0.1, -long * 0.13, along * long], dark);
  }
  for (let banner = 0; banner < 5; banner += 1) {
    const along = (-0.3 + banner * 0.13) * long;
    yard.beam([(random() - 0.5) * long * 0.1, -long * 0.08, along], [(random() - 0.5) * long * 0.2, -long * 0.17, along + long * 0.12], long * 0.006, dark);
  }
}

// The group of them, high over the plain, right of the usual view.
export function addFallenShips(yard, random, quality) {
  const ships = [[900, 520, 190, 330, 2.5, 0.12], [1180, 420, 380, 210, 2.2, 0.06], [1330, 500, -60, 190, 1.2, -0.05], [1500, 610, 330, 80, 2.8, 0], [1420, 660, 180, 60, 2, 0]];
  ships.forEach(function hang(ship, index) {
    if (quality === "low" && index > 0) {
      return;
    }
    yard.within([ship[0], ship[1], ship[2]], [ship[4], ship[5], 0.08], function ketch() {
      addKetch(yard, random, ship[3]);
    });
  });
}
