// The cave itself: its vault with the hole in the roof, the great arch, the three areas with
// their slabs, the black machine towers, broken bridges, leaning pale beams, roots and bulbs.
// Everything goes into a builder and stands still.
//
// Metres. The ring hangs at x 0, z 0. The upper area is at the front right, the middle one at the
// back, the lower one on the left.

import { lumpsAt, noiseAt } from "./iatros-scene-build.js";
import { HOLE } from "./iatros-scene-shade.js";

// The middle of each area on its floor, and how wide it is.
export const AREAS = [
  { at: [24, 7, 18], radius: 15 },
  { at: [12, 2, -38], radius: 17 },
  { at: [-30, -5, -2], radius: 14 },
];
// Where the plates lie, and how wide they are.
export const PLATES = [
  { at: [28, 7.16, 20], radius: 4.4 },
  { at: [12, 3.74, -38], radius: 4.6 },
  { at: [-31, -4.86, -4], radius: 4 },
];
// The Vex towers: where they stand and how high and wide they are. Those with a `foot` stand on
// that many metres of white stone. Three stand round each plate, as in the real place.
export const TOWERS = [
  // Upper: one by the bridge, one behind the plate and one towards the tunnel.
  { at: [26.4, 7, 8.2], height: 7.6, wide: 3, foot: 4.1 },
  { at: [30.2, 7, 29], height: 8.2, wide: 2.6, foot: 4.9 },
  { at: [38.6, 7, 17.2], height: 7.8, wide: 2.8, foot: 4.2 },
  // One close by, that rises out of the drop beside the player.
  { at: [3.9, -5.4, 20.4], height: 12.4, wide: 2.2, turn: 0.4 },
  // Middle: left behind the drum, right behind it, and left in front, seen from the bridge.
  { at: [5.2, 2.2, -43.6], height: 7.4, wide: 2.8, foot: 4.1 },
  { at: [16.5, 2.2, -51.6], height: 7, wide: 2.6, foot: 4 },
  { at: [3.9, 2.2, -31.2], height: 6.8, wide: 2.2, foot: 3.9 },
  // Lower: the three the plate lies among. The last one is the tallest.
  { at: [-24.8, -5.1, -4.3], height: 6.2, wide: 2.6, foot: 3.3 },
  { at: [-41.4, -5.1, 3.4], height: 6.4, wide: 2.7, foot: 3.4 },
  { at: [-22.4, -5.1, 6.7], height: 8.4, wide: 2.4, foot: 4.4 },
  // On the ruins between them.
  { at: [-8, -6, 14], height: 5, wide: 2.2 },
  { at: [40, 2, -30], height: 8, wide: 3.4 },
  { at: [35, 0, -12], height: 7, wide: 3 },
];
const VAULT_MIDDLE = [0, 4, -8];

function mixed(from, to, share) {
  return from + (to - from) * share;
}

// 0 below `low`, 1 above `high`, and soft between them.
function ramp(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

/* Rock. */

function buildVault(builder) {
  // Seen from inside: a lumpy hall, wider at the back, with a hole at the top.
  builder.sheet("rock", 126, 62, (u, v) => {
    const angle = u * Math.PI * 2;
    // From the edge of the hole in the roof down into the deep.
    const down = 0.045 + v * 0.955;
    const slant = down * Math.PI;
    const middleX = mixed(HOLE[0], VAULT_MIDDLE[0], ramp(0, 0.36, v));
    const middleZ = mixed(HOLE[2], VAULT_MIDDLE[2], ramp(0, 0.36, v));
    const wide = 66 + noiseAt(Math.cos(angle) * 2 + 5, slant * 1.6, Math.sin(angle) * 2) * 26;
    let far = Math.sin(slant) * wide;
    if (v < 0.03) {
      far += noiseAt(Math.cos(angle) * 5 + 30, 1, Math.sin(angle) * 5) * 3.2 - 1.6;
    }
    const place = [middleX + Math.cos(angle) * far, 6 + Math.cos(slant) * 56, middleZ + Math.sin(angle) * far];
    const bulge = lumpsAt(place, 12, 0.12) * 7 + lumpsAt(place, 5, 0.1) * 2;
    const share = ramp(0, 0.1, v) * 0.9 + 0.1;
    const inward = (bulge * share) / Math.max(20, Math.hypot(place[0], place[1] - 6, place[2] + 8));
    return [place[0] - (place[0] - 0) * inward, place[1] - (place[1] - 6) * inward, place[2] - (place[2] + 8) * inward];
  }, {
    isClosed: true,
    tintAt(u, v, place) {
      // Orange lichen in patches on the red side, a little everywhere.
      const lichen = noiseAt(place[0] / 13 + 3, place[1] / 13, place[2] / 13) * 0.9 + ramp(-10, -50, place[0]) * 0.28 - 0.28;
      return [1, 1, 1, Math.max(0.02, lichen)];
    },
  });
}

function buildArch(builder) {
  // The great arch slants from the deep on the left up over everything to the right.
  const lichenOf = (u, v, place) => {
    return [0.8, 0.75, 0.95, Math.max(0.02, noiseAt(place[0] / 8, place[1] / 8 + 9, place[2] / 8) * 0.8 - 0.3)];
  };
  builder.limb("rock", [[-46, -34, -40], [-31, -8, -36], [-20, 10, -31], [-7, 24, -25], [10, 36, -19], [32, 47, -14], [58, 52, -12]], (v) => {
    return 11 - Math.sin(v * Math.PI) * 5.2 + Math.max(0, v - 0.75) * 14;
  }, { sides: 62, steps: 168, lump: 3.8, lumpSize: 5.6, fine: 0.16, leastDetail: Math.min(0.9, builder.detail * 1.5), tintAt: lichenOf });
  // A rough column that opens like a tree under the roof.
  const column = [[34, -40, -66], [33, -6, -62], [36, 14, -60], [33, 30, -58]];
  builder.limb("rock", column, (v) => {
    return 5.2 - Math.sin(v * Math.PI) * 1.6;
  }, { sides: 30, steps: 60, lump: 3, lumpSize: 4, fine: 0.1, tintAt: lichenOf });
  for (const end of [[16, 52, -72], [48, 54, -70], [44, 56, -44], [30, 60, -84]]) {
    builder.limb("rock", [[33, 24, -58], [mixed(33, end[0], 0.45), 38, mixed(-58, end[2], 0.4)], end], (v) => {
      return 3.2 + v * v * 5;
    }, { sides: 20, steps: 26, lump: 2.6, lumpSize: 3.8, fine: 0.1, tintAt: lichenOf });
  }
  // The mass of rock beside the upper area, and the shoulder over the lower one.
  builder.limb("rock", [[52, -40, 34], [48, -6, 36], [50, 14, 38], [58, 40, 40]], (v) => {
    return 13 - Math.sin(v * Math.PI) * 3;
  }, { sides: 44, steps: 54, lump: 4, lumpSize: 5.4, fine: 0.14, tintAt: (u, v, place) => { return [0.75, 0.9, 0.8, 0.34 + noiseAt(place[0] / 6, place[1] / 6, place[2] / 6) * 0.3]; } });
  builder.limb("rock", [[-66, -30, 14], [-56, -2, 12], [-54, 16, 8], [-62, 40, 0]], (v) => {
    return 12 - Math.sin(v * Math.PI) * 4;
  }, { sides: 40, steps: 50, lump: 4.4, lumpSize: 5.8, fine: 0.12, tintAt: lichenOf });
}

// The rock an area stands on: flat and rough on top, with a ragged rim, hanging down into the blue.
// `shape(x, z, height)` may change the height of its top, and `fine` is how finely that is built.
function buildIsland(builder, { at, radius }, surface, { grow, rise, seed, shape = null, fine = 1 }) {
  function edgeAt(angle) {
    return radius * (0.86 + noiseAt(Math.cos(angle) * 1.7 + seed, 3, Math.sin(angle) * 1.7) * 0.34);
  }
  function topAt(x, z) {
    if (shape !== null) {
      return shape(x, z);
    }
    return (noiseAt(x / 3.2 + seed, 1, z / 3.2) - 0.5) * rise + (noiseAt(x / 0.9, 4, z / 0.9 + seed) - 0.5) * 0.12;
  }
  builder.sheet(surface, Math.round(76 * fine), Math.round(20 * fine), (u, v) => {
    const angle = u * Math.PI * 2;
    const far = edgeAt(angle) * v;
    const x = Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    return [at[0] + x, at[1] - 0.12 + topAt(x, z) - ramp(0.9, 1, v) * 0.5, at[2] + z];
  }, { isClosed: true, tintAt: grow });
  builder.sheet("rock", 64, 15, (u, v) => {
    const angle = u * Math.PI * 2;
    const far = edgeAt(angle) * (1 - v * v * 0.72);
    const place = [at[0] + Math.cos(angle) * far, at[1] - 0.62 - v * 17, at[2] + Math.sin(angle) * far];
    const bulge = (lumpsAt(place, 3.4) - 0.5) * 3.4 * ramp(0, 0.12, v);
    return [place[0] + Math.cos(angle) * bulge, place[1], place[2] + Math.sin(angle) * bulge];
  }, { isClosed: true, tintAt: () => { return [0.7, 0.8, 1, 0.1]; } });
}

/* Slabs. */

// An uneven four-sided outline, `wide` by `deep`, with one corner broken off now and then.
function slabOutline(random, wide, deep, loose = 0.26) {
  function shake(size) {
    return (random() - 0.5) * size * loose;
  }
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
    return [(x * wide) / 2 + shake(wide), (z * deep) / 2 + shake(deep)];
  });
  if (random() < 0.55) {
    const broken = Math.floor(random() * 4);
    const corner = corners[broken];
    const share = 0.3 + random() * 0.35;
    const before = corners[(broken + 3) % 4];
    const next = corners[(broken + 1) % 4];
    corners.splice(broken, 1, [mixed(corner[0], before[0], share), mixed(corner[1], before[1], share)], [mixed(corner[0], next[0], share * 0.8), mixed(corner[1], next[1], share * 0.8)]);
  }
  return corners;
}

function tiltOf(THREE, x, turn, z) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, turn, z));
}

// Orange moss: a handful of low lumpy cushions that run into each other, about `radius` metres wide.
function buildMoss(builder, random, [x, y, z], radius) {
  const count = 1 + Math.round(radius * 2 * (0.4 + builder.detail * 0.6));
  for (let cushion = 0; cushion < count; cushion += 1) {
    const turn = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * radius;
    const middle = [x + Math.cos(turn) * away, z + Math.sin(turn) * away];
    const size = (0.16 + random() * 0.3) * (0.6 + radius * 0.4);
    const long = 0.7 + random() * 0.8;
    const high = 0.05 + size * 0.3;
    const shade = 0.35 + random() * 0.4;
    const green = 0.8 + random() * 0.5;
    builder.sheet("moss", 11, 3, (u, v) => {
      const angle = u * Math.PI * 2;
      const far = size * v * (0.78 + noiseAt(Math.cos(angle) * 2.4 + middle[0], cushion, Math.sin(angle) * 2.4 + middle[1]) * 0.44);
      const alongX = Math.cos(angle) * far * long;
      const alongZ = (Math.sin(angle) * far) / long;
      return [middle[0] + alongX * Math.cos(turn) - alongZ * Math.sin(turn), y + high * (1 - v * v) - v ** 4 * 0.06, middle[1] + alongX * Math.sin(turn) + alongZ * Math.cos(turn)];
    }, { isClosed: true, tintAt: () => { return [shade, shade * green, shade, 0]; } });
  }
}

// A tuft of long thin blades that lean apart.
function buildTuft(builder, random, [x, y, z], high, tint) {
  for (let blade = 0; blade < 7; blade += 1) {
    const angle = random() * Math.PI * 2;
    const lean = high * (0.15 + random() * 0.5);
    const long = high * (0.55 + random() * 0.6);
    const side = [Math.cos(angle + 1.57) * 0.03, Math.sin(angle + 1.57) * 0.03];
    const foot = [x + (random() - 0.5) * 0.3, z + (random() - 0.5) * 0.3];
    const tip = [foot[0] + Math.cos(angle) * lean, foot[1] + Math.sin(angle) * lean];
    builder.quad("plant", [[foot[0] - side[0], y, foot[1] - side[1]], [foot[0] + side[0], y, foot[1] + side[1]], [tip[0] + side[0] * 0.2, y + long, tip[1] + side[1] * 0.2], [tip[0] - side[0] * 0.2, y + long, tip[1] - side[1] * 0.2]], [0.06, long], { tint, hasEdge: false });
  }
}

function buildUpper(THREE, builder, random) {
  const [middleX, floor, middleZ] = AREAS[0].at;
  buildIsland(builder, AREAS[0], "ground", {
    rise: 0.5,
    seed: 3,
    grow(u, v, place) {
      return [1, 1, 1, 0.35 + noiseAt(place[0] / 4, 8, place[2] / 4) * 0.65];
    },
  });
  // One broken pavement of pale slabs, laid close in rings about the plate. Only towards the drop are
  // some of them gone. Moss grows in the joints.
  const [plateX, , plateZ] = PLATES[0].at;
  for (let ring = 0; ring < 5; ring += 1) {
    const far = 6.5 + ring * 3.15;
    const count = 11 + ring * 5;
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + (ring % 2) * 0.5 + random() * 0.08) / count) * Math.PI * 2;
      const x = plateX + Math.cos(angle) * far;
      const z = plateZ + Math.sin(angle) * far;
      const fromMiddle = Math.hypot(x - middleX, z - middleZ);
      if (fromMiddle > 14.6 || random() < (fromMiddle - 10.5) * 0.09) {
        continue;
      }
      const wide = (far * Math.PI * 2) / count;
      const shade = 0.88 + random() * 0.24;
      // The orange moss covers most of what lies behind the plate, and thins out from there.
      const behind = Math.max(0, Math.cos(angle + 0.15));
      const moss = random() * 0.22 + ramp(13, 5, far) * behind * 0.55;
      builder.slab("slab", {
        at: [x, floor + 0.1 + random() * 0.1, z],
        outline: slabOutline(random, 3.16, wide, 0.07),
        thickness: 0.5,
        tilt: tiltOf(THREE, (random() - 0.5) * 0.035, -angle, (random() - 0.5) * 0.035),
        tint: [2.5 * shade, 2.35 * shade, 2.05 * shade, moss],
        bite: 0.1,
      });
    }
  }
  // Orange and yellow moss creeps round the plate and over its rim, mostly on the far side of it, and
  // lies about in the joints elsewhere.
  for (let index = 0; index < 6 + builder.detail * 12; index += 1) {
    const angle = -1.9 + random() * 3.5;
    const far = 4.8 + random() * random() * 5;
    buildMoss(builder, random, [plateX + Math.cos(angle) * far, floor + 0.18, plateZ + Math.sin(angle) * far], 0.6 + random() * 1.5);
  }
  for (const [x, z, size] of [[13.6, 16.4, 1.3], [18.4, 10.4, 1.5], [12.6, 21.6, 1], [22.4, 7.4, 1.4], [16.4, 24.4, 1.2], [15.4, 12.2, 0.8], [20.6, 13.4, 0.9]]) {
    buildMoss(builder, random, [x, floor + 0.17, z], size);
  }
  for (let index = 0; index < 110 * (0.1 + builder.detail * 0.85); index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 5.2 + random() * 10;
    const x = plateX + Math.cos(angle) * far;
    const z = plateZ + Math.sin(angle) * far;
    if (Math.hypot(x - middleX, z - middleZ) < 14) {
      let tint = [1.3, 0.8, 0.22, 0];
      if (random() < 0.4) {
        tint = [0.75, 0.85, 0.3, 0];
      }
      buildTuft(builder, random, [x, floor + 0.1, z], 0.45 + random() * 0.6, tint);
    }
  }
  // The broken edge towards the ring, with big slabs that tip over the drop.
  for (const [x, z, wide, deep, tipX, turn, tipZ] of [[11, 14, 7, 5, 0.05, 0.4, 0.09], [9.5, 20.5, 6, 6, -0.05, 0.1, 0.13], [13.5, 8.5, 6.4, 4.4, 0.12, 0.7, 0.05], [20, 4.4, 7.4, 4.4, -0.08, 0.1, -0.02], [28, 4, 6, 4, -0.05, -0.2, 0.05], [12, 27.5, 6, 5, 0.09, -0.5, 0.06]]) {
    builder.slab("slab", { at: [x, floor + 0.12, z], outline: slabOutline(random, wide, deep), thickness: 1.5, tilt: tiltOf(THREE, tipX, turn, tipZ), tint: [1.7, 1.65, 1.5, 0.2] });
  }
  // The long slab that slants away below, at the lower left of the picture.
  builder.slab("slab", { at: [-1, -1.2, 23], outline: slabOutline(random, 25, 12), thickness: 1.8, tilt: tiltOf(THREE, 0.05, 0.5, 0.13), tint: [0.72, 0.74, 0.92, 0.05] });
  builder.slab("slab", { at: [-14, -5.4, 16], outline: slabOutline(random, 12, 8), thickness: 1.6, tilt: tiltOf(THREE, -0.12, 0.2, 0.2), tint: [0.7, 0.7, 0.9, 0.05] });
  // Boulders and worn steps at the back.
  for (const [x, z, size] of [[36.5, 11, 2.6], [38, 27, 3.2], [31, 31.5, 2], [22, 32, 1.6], [15.5, 30.5, 1.2]]) {
    builder.sheet("rock", 26, 14, (u, v) => {
      const angle = u * Math.PI * 2;
      const slant = v * Math.PI;
      const out = [Math.sin(slant) * Math.cos(angle), Math.cos(slant) * 0.72, Math.sin(slant) * Math.sin(angle)];
      const place = [x + out[0] * size, floor + size * 0.2 + out[1] * size, z + out[2] * size];
      const bulge = lumpsAt(place, size * 0.8) * size * 0.45;
      return [0, 1, 2].map((axis) => { return place[axis] + out[axis] * bulge; });
    }, { isClosed: true, tintAt: () => { return [0.8, 1, 0.95, 0.6]; } });
  }
  return [middleX, middleZ];
}

function buildMiddle(THREE, builder, random) {
  const [middleX, floor, middleZ] = AREAS[1].at;
  buildIsland(builder, AREAS[1], "ground", { rise: 0.3, seed: 11, grow() { return [1.6, 1.8, 1.9, 0]; } });
  // Big slabs in rings, laid close, with a rim that broke off in blocks.
  for (let ring = 0; ring < 3; ring += 1) {
    const far = 7.6 + ring * 3.9;
    const count = 11 + ring * 3;
    for (let index = 0; index < count; index += 1) {
      if (random() < 0.03 + ring * 0.1) {
        continue;
      }
      const angle = ((index + ring * 0.4 + random() * 0.16) / count) * Math.PI * 2;
      const wide = (far * Math.PI * 2) / count;
      builder.slab("slab", {
        at: [middleX + Math.cos(angle) * far, floor + 0.05 + random() * 0.16, middleZ + Math.sin(angle) * far],
        outline: slabOutline(random, 3.9, wide * 1.02),
        thickness: 0.7 + ring * 0.5,
        tilt: tiltOf(THREE, (random() - 0.5) * 0.035, -angle, (random() - 0.5) * 0.035),
        tint: [0.92, 0.98, 1, 0],
      });
    }
  }
  // The raised drum: one tall dark side, with wide shallow stairs on the left and on the right.
  const place = new THREE.Matrix4().makeTranslation(middleX, floor, middleZ);
  builder.lathe("slab", [[5.74, 0], [5.78, 0.5], [5.7, 0.56], [5.72, 1.42], [5.6, 1.58], [5.3, 1.63], [0, 1.64]], { sides: 72, place, tint: [0.85, 0.95, 1, 0], uvAt(spot) { return [(spot.x + spot.y * 1.3) / 9, (spot.z + spot.y) / 9]; } });
  for (const start of [0.95, 4.2]) {
    for (let step = 0; step < 6; step += 1) {
      const far = 5.7 + step * 0.62;
      const high = 1.36 - step * 0.24;
      const wide = 0.84 + random() * 0.14;
      builder.lathe("slab", [[far + 0.64, 0], [far + 0.62, high - 0.04], [far + 0.58, high], [far - 0.1, high]], { sides: 72, place, arc: wide, start: start + random() * 0.1, tint: [0.8, 0.92, 1, 0] });
    }
  }
  for (let index = 0; index < 14; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 6 + random() * 1.4;
    builder.slab("slab", { at: [middleX + Math.cos(angle) * far, floor + 0.3 + random() * 0.4, middleZ + Math.sin(angle) * far], outline: slabOutline(random, 0.8 + random(), 0.6 + random() * 0.8), thickness: 0.4, tilt: tiltOf(THREE, random() * 0.6 - 0.3, random() * 3, random() * 0.6 - 0.3), tint: [0.8, 0.9, 1, 0], bite: 0.12 });
  }
  // The dark round grille that lies about it.
  for (const radius of [8.6, 9, 9.5]) {
    builder.lathe("panel", [[radius, 0.16], [radius, 0.27], [radius + 0.16, 0.27], [radius + 0.16, 0.16]], { sides: 80, place, arc: 4.6, start: radius });
  }
  // Loose blocks where the rim broke, some of them over the drop towards the ring.
  for (const [x, y, z, wide, deep, tipX, turn, tipZ] of [[2, 1.2, -25, 7, 5, 0.16, 0.5, 0.08], [9, 0.6, -20.6, 6, 4.4, 0.2, 0.1, -0.06], [17, 1.2, -20.4, 7, 5, 0.1, -0.2, 0.04], [25, 1, -24.6, 6, 6, 0.09, -0.6, -0.09], [-4.6, 0.4, -32, 5, 6, 0.04, 0.2, 0.2], [30, 1.2, -34, 5, 7, 0.02, 0.1, -0.13]]) {
    builder.slab("slab", { at: [x, y, z], outline: slabOutline(random, wide, deep), thickness: 2.2, tilt: tiltOf(THREE, tipX, turn, tipZ), tint: [0.78, 0.9, 1, 0] });
  }
}

function buildLower(THREE, builder, random) {
  const [middleX, floor, middleZ] = AREAS[2].at;
  const [plateX, plateY, plateZ] = PLATES[2].at;
  const plateRadius = PLATES[2].radius;
  // Broad soft drifts of pale lilac sand. The plate lies flush in it, and the sand creeps over its rim.
  function duneAt(x, z) {
    const wind = noiseAt(x / 7 + 23, 2, z / 4.6) * 0.75 + noiseAt(x / 3.1, 6, z / 2.3 + 23) * 0.22;
    const dune = wind * 1.05 - 0.46;
    const far = Math.hypot(x + middleX - plateX, z + middleZ - plateZ);
    const creep = (noiseAt(x * 0.55 + 9, 5, z * 0.55) - 0.42) * 2.6;
    const level = plateY - floor + 0.12;
    const rim = mixed(level - 0.5, level + 0.13, ramp(plateRadius - 0.9, plateRadius + 0.35, far - creep));
    return mixed(rim, dune + 0.1, ramp(plateRadius + 0.6, plateRadius + 4.5, far));
  }
  buildIsland(builder, AREAS[2], "sand", { rise: 0.75, seed: 23, shape: duneAt, fine: 1.5, grow() { return [1, 1, 1, 0]; } });
  for (const [x, z, wide, deep, tipX, turn, tipZ] of [[-20, 4, 6, 7, 0.04, 0.3, -0.1], [-18.6, -5, 5, 6, -0.04, 0, -0.14], [-23, 9.5, 6, 4, 0.12, 0.4, -0.04], [-27, -13, 7, 5, -0.07, 0.2, -0.03], [-38, 6.5, 5, 5, 0.06, 0.8, 0.05], [-36, -11.5, 5, 4, -0.03, 0.9, 0.05], [-24.5, -2.6, 4, 3, 0, 0.7, 0.03], [-31, 5, 4.4, 3.2, 0.02, 0.1, 0]]) {
    builder.slab("slab", { at: [x, floor + 0.05, z], outline: slabOutline(random, wide, deep), thickness: 1.4, tilt: tiltOf(THREE, tipX, turn, tipZ), tint: [0.95, 0.8, 0.98, 0] });
  }
  // Pinkish tufts at its edge.
  for (let index = 0; index < 26; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 9.5 + random() * 2.5;
    const x = Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    buildTuft(builder, random, [middleX + x, floor - 0.2 + duneAt(x, z), middleZ + z], 0.5 + random() * 0.6, [1.2, 0.55, 0.6, 0]);
  }
  return [middleX, middleZ];
}

/* Machines. */

// A stump of black boxes with antennas: the Vex towers that stand about everywhere. Returns
// where its small lamps are.
export function buildTower(THREE, builder, random, { at, height, wide, foot = 0, turn = random() * 3 }) {
  const lamps = [];
  // Its works stand on a foot of stone, where it has one, and are slimmer there.
  let base = at[1];
  let tall = height;
  let slim = 1;
  let mastShare = 0.42;
  if (foot > 0) {
    base += foot - 0.5;
    tall = height - foot + 0.5;
    slim = 0.66;
    mastShare = 0.62;
  }
  const count = Math.round((16 + wide * 5) * (0.3 + builder.detail * 0.7));
  for (let index = 0; index < count; index += 1) {
    const share = index / count;
    const angle = random() * Math.PI * 2;
    const far = random() * wide * 0.34 * slim;
    const high = tall * (0.42 + random() * 0.58) * (1 - far / (wide * 1.1));
    const size = [wide * slim * (0.2 + random() * 0.3), high, wide * slim * (0.2 + random() * 0.3)];
    const shade = 0.55 + random() * 0.6;
    builder.block("panel", { at: [at[0] + Math.cos(angle) * far, base + high / 2 - 0.3, at[2] + Math.sin(angle) * far], size, turn: turn + Math.round(random() * 3) * (Math.PI / 2) + (random() - 0.5) * 0.12, taper: 0.86 + random() * 0.14, tint: [shade, shade, shade * 1.05, 0] });
    // Small boxes that stick out of its sides.
    const out = turn + Math.round(random() * 3) * (Math.PI / 2);
    if (builder.detail > 0.4 || index % 3 === 0) {
      builder.block("panel", { at: [at[0] + Math.cos(out) * wide * slim * 0.4, base + tall * (0.1 + random() * 0.6), at[2] + Math.sin(out) * wide * slim * 0.4], size: [0.2 + random() * 0.5, 0.2 + random() * 0.9, 0.2 + random() * 0.5], turn: out, tint: [shade * 0.9, shade * 0.9, shade, 0] });
    }
    if (share < 0.3) {
      const mast = 0.6 + random() * tall * mastShare;
      builder.block("panel", { at: [at[0] + Math.cos(angle) * far * 0.8, base + high + mast / 2 - 0.4, at[2] + Math.sin(angle) * far * 0.8], size: [0.07, mast, 0.07], turn, tint: [0.7, 0.7, 0.8, 0] });
    }
    if (random() < 0.13) {
      lamps.push([at[0] + Math.cos(out) * wide * slim * 0.56, base + tall * (0.2 + random() * 0.55), at[2] + Math.sin(out) * wide * slim * 0.56]);
    }
  }
  return lamps;
}

// The stone a tower stands on: a flat dark disc of works in the ground, thick white rings that
// lie a little askew on each other, and a torn, streaky stump of stone.
function buildFoot(THREE, builder, random, { at, wide, foot }) {
  const outer = 1.42 + wide * 0.12;
  const place = new THREE.Matrix4().makeTranslation(at[0], at[1], at[2]);
  // Smaller devices get it without the grooves.
  const isPlain = builder.detail < 0.6;
  let disc = [[outer + 0.8, -0.2], [outer + 0.78, 0.2], [outer + 0.62, 0.26], [outer + 0.6, 0.17], [outer + 0.34, 0.17], [outer + 0.32, 0.27], [outer - 0.2, 0.28]];
  if (isPlain) {
    disc = [[outer + 0.8, -0.2], [outer + 0.78, 0.2], [outer - 0.2, 0.28]];
  }
  builder.lathe("panel", disc, { sides: 34, place, tint: [1.05, 1.08, 1.2, 0] });
  // Short works that lie across the disc like the teeth of a wheel. They reach down into the
  // ground, so that no underside lies level with a slab.
  const teeth = Math.round(3 + builder.detail * 12);
  for (let index = 0; index < teeth; index += 1) {
    const angle = ((index + random() * 0.4) / teeth) * Math.PI * 2;
    const far = outer + 0.36 + random() * 0.4;
    builder.block("panel", { at: [at[0] + Math.cos(angle) * far, at[1] + 0.14 + random() * 0.05, at[2] + Math.sin(angle) * far], size: [0.5 + random() * 0.7, 0.36 + random() * 0.14, 0.18 + random() * 0.3], turn: -angle, tint: [1.5, 1.5, 1.65, 0] });
  }
  const rings = Math.max(2, Math.round((foot - 1.6) / 0.92));
  let low = 0.12;
  for (let ring = 0; ring < rings; ring += 1) {
    const high = 0.8 + random() * 0.2;
    const radius = outer - ring * 0.07 + (random() - 0.5) * 0.12;
    const shifted = new THREE.Matrix4().makeTranslation(at[0] + (random() - 0.5) * 0.2, at[1] + low, at[2] + (random() - 0.5) * 0.2);
    const shade = 0.95 + random() * 0.16;
    let outline = [[radius - 0.2, 0], [radius - 0.02, 0.02], [radius + 0.02, 0.1], [radius + 0.02, high * 0.42], [radius - 0.05, high * 0.47], [radius - 0.05, high * 0.56], [radius + 0.03, high * 0.62], [radius + 0.03, high - 0.08], [radius - 0.07, high], [radius - 0.6, high + 0.01]];
    if (isPlain) {
      outline = [[radius - 0.12, 0], [radius + 0.02, 0.1], [radius + 0.03, high - 0.08], [radius - 0.07, high], [radius - 0.6, high + 0.01]];
    }
    builder.lathe("slab", outline, { sides: 28, place: shifted, tint: [shade, shade * 1.02, shade * 1.06, 0] });
    low += high + 0.015;
  }
  // The stump: deep furrows run up it, and its rim is broken off unevenly.
  const seed = at[0] * 1.7 + at[2];
  builder.sheet("slab", 28, 7, (u, v) => {
    const angle = u * Math.PI * 2;
    const [side, front] = [Math.cos(angle), Math.sin(angle)];
    const torn = noiseAt(side * 2.2 + seed, 3, front * 2.2);
    const furrow = Math.abs(noiseAt(side * 6 + seed, v * 0.7, front * 6) - 0.5);
    const top = foot + (torn - 0.5) * 1.7;
    let radius = (outer - 0.22) * (1 - v * 0.2) - furrow * 0.62 * ramp(0, 0.3, v);
    let y = mixed(low - 0.1, top, Math.min(1, v * 1.17));
    if (v > 0.99) {
      // The last row closes it.
      radius *= 0.35;
      y = foot - 0.6;
    }
    return [at[0] + side * radius, at[1] + y, at[2] + front * radius];
  }, { isClosed: true, leastDetail: 0.45, tintAt(u, v) {
    const shade = 0.78 + noiseAt(Math.cos(u * 6.283) * 7 + seed, v * 0.6, Math.sin(u * 6.283) * 7) * 0.45;
    return [shade, shade * 1.02, shade * 1.08, 0.06];
  }, uvAt(spot, u, v) { return [u * 2, v * 0.24]; } });
}

// A broken bridge of dark grating from one point to another, sagging and full of holes.
function buildBridge(THREE, builder, random, from, to, wide) {
  const start = new THREE.Vector3(...from);
  const way = new THREE.Vector3(...to).sub(start);
  const length = way.length();
  const turn = Math.atan2(way.x, way.z);
  const side = [Math.cos(turn), -Math.sin(turn)];
  const amount = 0.3 + builder.detail * 0.7;
  const steps = Math.round((length / 0.56) * amount);
  function spot(along, across, lift) {
    const share = along / length;
    const sag = Math.sin(share * Math.PI) * -length * 0.03;
    return [start.x + way.x * share + side[0] * across, start.y + way.y * share + sag + lift, start.z + way.z * share + side[1] * across];
  }
  for (let index = 0; index < steps; index += 1) {
    if (random() < 0.16) {
      continue;
    }
    const across = (random() - 0.5) * wide * 0.24;
    const reach = wide * (0.7 + random() * 0.34);
    builder.block("panel", { at: spot((index + 0.5) * (length / steps), across, random() * 0.07), size: [reach, 0.08 + random() * 0.1, (0.24 + random() * 0.2) / amount], turn: turn + (random() - 0.5) * 0.06, tint: [0.7, 0.75, 0.85, 0] });
  }
  // The beams it lies on, broken in places, and loose ends under it.
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(-way.y, Math.hypot(way.x, way.z)), turn, 0, "YXZ"));
  for (const across of [-0.5, -0.17, 0.2, 0.5]) {
    for (let along = random() * 2; along < length - 1.6; along += 3.1) {
      if (random() < 0.86) {
        builder.block("panel", { at: spot(along + 1.5, across * wide, 0.02), size: [0.16 + random() * 0.14, 0.26 + random() * 0.24, 3.3], turn: lean, tint: [0.75, 0.8, 0.95, 0] });
      }
    }
  }
  for (let index = 0; index < length * 0.5 * amount; index += 1) {
    const along = random() * length;
    const long = 1.5 + random() * 3;
    builder.block("panel", { at: spot(Math.min(length - 1, along), (random() - 0.5) * wide, -0.2 - random() * 0.8), size: [0.14 + random() * 0.3, 0.14 + random() * 0.5, long], turn: turn + (random() - 0.5) * 0.05, tint: [0.6, 0.62, 0.75, 0] });
  }
  for (let index = 0; index < length * 0.35 * amount; index += 1) {
    const along = random() * length;
    builder.block("panel", { at: spot(along, (random() - 0.5) * wide, 0.12), size: [0.8 + random() * 1.8, 0.3 + random() * 0.6, 0.8 + random() * 2], turn: turn + (random() - 0.5) * 0.08, tint: [0.62, 0.7, 0.8, 0] });
  }
}

// Heaps of dark machinery that grow out of the wall: long boxes on long boxes.
function buildWorks(builder, random, { at, size, count, turn }) {
  for (let index = 0; index < count * (0.25 + builder.detail * 0.75); index += 1) {
    const flat = random() < 0.6;
    let block = [size[0] * (0.2 + random() * 0.45), size[1] * (0.04 + random() * 0.16), size[2] * (0.2 + random() * 0.5)];
    if (!flat) {
      block = [size[0] * (0.05 + random() * 0.14), size[1] * (0.2 + random() * 0.55), size[2] * (0.06 + random() * 0.2)];
    }
    const x = (random() - 0.5) * size[0];
    const z = (random() - 0.5) * size[2];
    const shade = 0.5 + random() * 0.6;
    builder.block("panel", { at: [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] + (random() - 0.5) * size[1], at[2] - x * Math.sin(turn) + z * Math.cos(turn)], size: block, turn: turn + (random() - 0.5) * 0.05, tint: [shade, shade, shade * 1.1, 0] });
  }
}

function buildMachines(THREE, builder, random) {
  const lamps = [];
  for (const tower of TOWERS) {
    lamps.push(...buildTower(THREE, builder, random, tower));
  }
  buildBridge(THREE, builder, random, [27, 6.4, 3], [22, 2.4, -22], 5.4);
  buildBridge(THREE, builder, random, [13.5, 6.5, 6], [9.5, 1.6, -19], 4.2);
  buildBridge(THREE, builder, random, [38, 5, 2], [31, 2, -26], 4);
  buildBridge(THREE, builder, random, [-9, -3.4, 5], [-17, -5, 1], 3.4);
  buildBridge(THREE, builder, random, [-17, -5.4, -12], [-5, 0.6, -30], 3.6);
  // The dark wall of machinery on the right, and pieces of it across the drop.
  buildWorks(builder, random, { at: [50, 6, -14], size: [16, 22, 34], count: 110, turn: 0.2 });
  buildWorks(builder, random, { at: [44, 16, 6], size: [14, 9, 16], count: 40, turn: 0.4 });
  buildWorks(builder, random, { at: [-60, 2, -34], size: [14, 16, 18], count: 46, turn: 0.7 });
  buildWorks(builder, random, { at: [2, 6, -70], size: [44, 14, 8], count: 60, turn: 0 });
  buildWorks(builder, random, { at: [30, -9, -4], size: [18, 7, 12], count: 40, turn: 0.3 });
  for (let index = 0; index < 26; index += 1) {
    lamps.push([42 + random() * 5 - 2, 2 + random() * 16, -30 + random() * 40], [-16 + random() * 40, 2 + random() * 11, -65.4]);
  }
  return lamps;
}

// Long pale beams with their ends cut off clean. They all lean the same way, and keep out of the
// free spaces where the climbs are (CLIMB_SPACES in -scene-machine).
function buildBeams(THREE, builder, random) {
  const spots = [
    [-34, 27, -42, 26], [-26, 34, -50, 30], [-44, 20, -30, 22], [-14, 38, -58, 28], [2, 33, -66, 22], [-52, 32, -18, 30], [-40, 40, -4, 26], [30, 36, -70, 24], [44, 34, -52, 26], [-30, 44, 14, 30], [-22, 50, 42, 30], [-8, 27, -64, 16], [24, 30, -80, 15], [-18, 21, -34, 17], [-27, 25, -27, 20], [-54, 26, -34, 20], [-20, 31, -20, 15],
  ];
  for (const [x, y, z, long] of spots) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + (random() - 0.5) * 0.12, 0.62 + (random() - 0.5) * 0.12, 0.46 + (random() - 0.5) * 0.1));
    const shade = 0.75 + random() * 0.25;
    const wide = 2.4 + random() * 1.8;
    builder.block("beam", { at: [x, y, z], size: [wide, long, 1.1 + random() * 0.8], turn, tint: [shade, shade * 0.98, shade, 0] });
    // A thin red-brown joint near one end.
    builder.block("beam", { at: [x, y, z], size: [wide * 1.004, 0.16, 2], turn, tint: [0.32, 0.12, 0.1, 0] });
  }
}

/* What grows. */

const BULB_GREEN = [0.5, 0.75, 0.22, 0.42];
const BULB_ORANGE = [1.15, 0.5, 0.14, 0.05];

function buildBulb(builder, at, size, tint) {
  // Small ones need fewer corners.
  const sides = Math.round(12 + Math.min(1, size) * 8);
  builder.sheet("plant", sides, Math.round(sides * 0.62), (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * Math.PI;
    const out = [Math.sin(slant) * Math.cos(angle), Math.cos(slant), Math.sin(slant) * Math.sin(angle)];
    const bulge = size * (0.86 + noiseAt(out[0] * 2 + at[0], out[1] * 2, out[2] * 2) * 0.3);
    return [at[0] + out[0] * bulge, at[1] + out[1] * bulge * 0.92, at[2] + out[2] * bulge];
  }, { isClosed: true, tintAt: () => { return tint; } });
}

// A root or stem that winds from one point to another.
function windingPoints(random, from, to, count, wander) {
  return Array.from({ length: count }, (unused, index) => {
    const share = index / (count - 1);
    const loose = Math.sin(share * Math.PI) * wander;
    return [0, 1, 2].map((axis) => { return mixed(from[axis], to[axis], share) + (random() - 0.5) * loose; });
  });
}

function buildGrowth(builder, random) {
  // Roots as thick as trees on the far walls.
  const roots = [
    [[-46, 34, -36], [-38, -12, -44], 1.3], [[-38, 42, -48], [-30, -14, -52], 1.1], [[-58, 30, -10], [-49, -14, -18], 1.4],
    [[10, 44, -78], [-6, -8, -66], 1.2], [[28, 40, -80], [18, -10, -68], 1], [[50, 40, -58], [42, -8, -48], 1.3],
    [[46, 24, 20], [38, 8, 27], 0.7], [[52, 32, 8], [42, 12, 10], 0.9], [[-4, 40, -70], [-24, 2, -58], 0.8], [[-54, 24, 18], [-43, -10, 8], 0.9],
  ];
  for (const [from, to, thick] of roots) {
    for (let index = 0; index < 3; index += 1) {
      const points = windingPoints(random, from.map((value) => { return value + (random() - 0.5) * 7; }), to.map((value) => { return value + (random() - 0.5) * 9; }), 6, 11);
      const shade = 0.5 + random() * 0.3;
      builder.limb("plant", points, (v) => { return thick * (1.1 - v * 0.55) * (0.55 + 0.2 * index); }, { sides: 8, steps: 22, lump: 0.4, lumpSize: 1.3, tintAt: () => { return [shade * 0.9, shade * 0.95, shade * 0.6, 0.22]; } });
    }
  }
  // A thick old root, two strands wound round each other, hangs down close beside the upper area.
  for (const [thick, shift] of [[0.5, 0], [0.34, 1.9]]) {
    const points = [[-22, 58, 0], [-13, 38, 9], [-5, 23, 16], [-0.6, 14, 19], [1.2, 9.6, 19.6], [1.6, 4.6, 20], [-0.4, -3, 20.6]].map(([x, y, z], index) => {
      return [x + Math.sin(index * 1.7 + shift) * 0.42, y + Math.cos(index * 1.7 + shift) * 0.36, z + Math.cos(index * 2.1 + shift) * 0.4];
    });
    builder.limb("plant", points, (v) => { return thick * (1.15 - v * 0.6); }, { sides: 9, steps: 34, lump: 0.26, lumpSize: 0.8, tintAt: () => { return [0.72, 0.78, 0.36, 0.32]; } });
  }
  // Green bulbs with holes on thick twisted stems, on the rock beside the upper area.
  const stems = [[[42, 9, 18], [34.6, 12.4, 13.6], 0.36, 1.25], [[43, 12, 26], [37.4, 11.6, 25], 0.3, 0.95], [[40, 7, 8], [35.6, 10.4, 5.4], 0.3, 1], [[44, 15, 13], [37.6, 15.4, 10.6], 0.3, 0.85], [[-44, -4, 6], [-39.4, -1.4, 8.6], 0.24, 0.7]];
  for (const [from, to, thick, size] of stems) {
    builder.limb("plant", windingPoints(random, from, to, 5, 2.4), (v) => { return thick * (1.3 - v * 0.5); }, { sides: 8, steps: 18, lump: 0.12, lumpSize: 0.5, tintAt: () => { return [0.5, 0.6, 0.2, 0.4]; } });
    buildBulb(builder, to, size, BULB_GREEN);
    buildBulb(builder, [to[0] + size * 1.1, to[1] - size * 1.3, to[2] + size * 0.5], size * 0.62, BULB_GREEN);
  }
  // Orange bulbs on thin stalks, in loose bunches.
  for (const [x, y, z, count] of [[17.5, 6.9, 25.5, 7], [32, 6.9, 27.5, 6], [30.5, 6.9, 8.8, 5], [-22.5, -5.1, 6.6, 6], [-35.4, -5.1, 8.6, 6], [-25, -5.1, -11.5, 4]]) {
    for (let index = 0; index < count; index += 1) {
      const foot = [x + (random() - 0.5) * 2.6, y, z + (random() - 0.5) * 2.6];
      const high = 0.7 + random() * 1.6;
      const head = [foot[0] + (random() - 0.5) * 0.7, y + high, foot[2] + (random() - 0.5) * 0.7];
      builder.limb("plant", windingPoints(random, foot, head, 4, 0.3), () => { return 0.028; }, { sides: 5, steps: 6, tintAt: () => { return [0.6, 0.3, 0.12, 0]; } });
      buildBulb(builder, head, 0.13 + random() * 0.17, BULB_ORANGE);
    }
  }
  // The hanging cage of yellow roots.
  for (let index = 0; index < 13; index += 1) {
    const angle = (index / 13) * Math.PI * 2;
    const top = [-33 + Math.cos(angle) * 3.4, 22, -26 + Math.sin(angle) * 3.4];
    const low = [-33 + Math.cos(angle + 0.5) * 2.2, 14 + random() * 2.4, -26 + Math.sin(angle + 0.5) * 2.2];
    builder.limb("plant", windingPoints(random, top, low, 5, 1.8), (v) => { return 0.3 * (1 - v * 0.75); }, { sides: 6, steps: 14, lump: 0.1, lumpSize: 0.5, tintAt: () => { return [1.2, 0.85, 0.3, 0]; } });
  }
}

// Puts the whole cave into the builder. Returns { lamps }: where tiny lamps glow on the machines.
export function buildCave(THREE, builder, random) {
  buildVault(builder);
  buildArch(builder);
  buildUpper(THREE, builder, random);
  buildMiddle(THREE, builder, random);
  buildLower(THREE, builder, random);
  const lamps = buildMachines(THREE, builder, random);
  buildBeams(THREE, builder, random);
  buildGrowth(builder, random);
  for (const tower of TOWERS) {
    if (tower.foot !== undefined) {
      buildFoot(THREE, builder, random, tower);
    }
  }
  return { lamps };
}
