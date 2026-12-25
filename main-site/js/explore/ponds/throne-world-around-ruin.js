// Explore: what somebody built in the swamp round the Miasma's lake: the huge
// curved ruin wall behind the raft, the leaning Hive gate tower with its lit
// arch, the spiky ruin by the road, and the gangway of planks from the raft to
// the land at the left.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { openingCorners } from "./around-kit.js";
import { LOOK } from "./throne-world-around-look.js";
import { makeLimb } from "./throne-world-around-trees.js";

const FULL_TURN = Math.PI * 2;

// The curved wall: the middle of its circle, its radius and its height.
export const DRUM = { x: 9, z: 59, radius: 21, height: 19, thickness: 1.9 };
// The gate tower: where it stands and which way it looks (about y).
export const TOWER = { x: 60, z: 79, turn: 0.72, lean: -0.15 };
// The spiky ruin by the road: its two ends.
export const SPIKES = { from: [84, 56], to: [64, 63] };

/* ------------------------------------------------------------------ */
/* The curved wall                                                      */
/* ------------------------------------------------------------------ */

// How high the wall still stands at `turn` (radians from the way to the lake,
// + is to its left seen from the raft): a torn crest of plates, two deep
// slits and a long broken fall at either end.
function crestAt(turn) {
  const along = turn * DRUM.radius;
  const wide = fractalNoise(along * 0.1 + 40, 4.5, 811, 3) - 0.5;
  // Whole plates of every width broke off at their own height, some aslant.
  const plate = along * 0.34 + 2.2 * fractalNoise(along * 0.21 + 70, 9.5, 815, 2);
  const within = plate - Math.floor(plate);
  const number = Math.floor(plate) * 7.31;
  const step = (fractalNoise(number, 1.7, 817, 1) - 0.5) * 7;
  const slant = (fractalNoise(number, 8.3, 819, 1) - 0.5) * 5 * within;
  const splinters = Math.pow(fractalNoise(along * 1.35 + 9, 2.5, 813, 2), 3);
  let height = DRUM.height * (0.84 + wide * 0.5) + step + slant + splinters * 4;
  for (const slit of [[0.42, 0.045], [-0.86, 0.075]]) {
    height -= 24 * Math.exp(-Math.pow((turn - slit[0]) / slit[1], 2));
  }
  height *= 1 - 0.45 * smoothStep(0.45, 0.62, turn) * (1 - smoothStep(0.95, 1.1, turn));
  return Math.max(1.2, height * smoothStep(2.15, 1.55, Math.abs(turn)) + 1);
}

// How far out the wall's face lies at a height: two tiers with a deep, straight
// groove between them, ribs all the way round.
function faceAt(turn, height) {
  const along = turn * DRUM.radius;
  // The seam climbs a little along the wall.
  const seam = 9.4 + turn * 1.1;
  const groove = smoothStep(seam - 0.45, seam - 0.25, height) * (1 - smoothStep(seam + 0.55, seam + 0.75, height));
  const lip = Math.exp(-Math.pow((height - seam + 0.75) / 0.4, 2)) * 0.5;
  const rib = Math.pow(Math.max(0, Math.cos(along * 2.15 + Math.sin(along * 0.37) * 1.6)), 5) * 0.34;
  const buttress = Math.pow(Math.max(0, Math.cos(along * 0.62 + 0.8)), 14) * 0.85 * (1 - smoothStep(seam - 2, seam, height));
  const dent = (fractalNoise(along * 0.16 + 3, height * 0.18 + 3, 821, 3) - 0.5) * 0.9;
  let tier = 0;
  if (height > seam) {
    tier = 0.35 - (height - seam) * 0.05;
  }
  return tier + lip + rib + buttress + dent - groove * 0.75;
}

// The wall as one closed ribbon: out over its face, across the torn top and
// down its back.
function addDrum(THREE, pile, quality) {
  const columns = countFor(quality, 150, 84, 40);
  const rows = countFor(quality, 14, 11, 5);
  const backRows = countFor(quality, 4, 3, 2);
  const reach = 2.15;
  const positions = [];
  const uvs = [];
  const indices = [];
  const total = rows + backRows + 2;
  for (let column = 0; column <= columns; column += 1) {
    const turn = (column / columns - 0.5) * 2 * reach;
    const crest = crestAt(turn);
    // 0 is straight toward the lake.
    const outX = -Math.sin(turn);
    const outZ = -Math.cos(turn);
    for (let row = 0; row < total; row += 1) {
      let height = 0;
      let away = DRUM.radius;
      if (row <= rows) {
        height = -1.5 + (crest + 1.5) * (row / rows);
        away += faceAt(turn, height);
      } else {
        const down = (row - rows - 1) / backRows;
        height = crest - 0.25 - (crest + 1.25) * down;
        const strut = Math.pow(Math.max(0, Math.cos(turn * DRUM.radius * 0.9)), 6) * 0.6;
        away -= DRUM.thickness * (0.7 + 0.5 * fractalNoise(turn * 9 + 5, height * 0.2 + 5, 823, 2)) + strut * down;
      }
      positions.push(outX * away, height, outZ * away);
      uvs.push(turn * DRUM.radius, height + (row > rows) * 3.3);
      if (column < columns && row < total - 1) {
        const first = column * total + row;
        const next = first + total;
        indices.push(first, first + 1, next, first + 1, next + 1, next);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  pile.moveTo(DRUM.x, 0, DRUM.z);
  pile.add(geometry, LOOK.wall, true);
}

// Bars, slabs and splinters that fell off the wall, half sunk in the mud.
function addFallenPlates(pile, random, land, quality) {
  const count = countFor(quality, 26, 16, 6);
  for (let piece = 0; piece < count; piece += 1) {
    const turn = (random() - 0.5) * 3.6;
    const away = DRUM.radius + 1.5 + random() * random() * 9;
    const pointX = DRUM.x - Math.sin(turn) * away;
    const pointZ = DRUM.z - Math.cos(turn) * away;
    pile.moveTo(pointX, land.heightAt(pointX, pointZ) - 0.2, pointZ, random() * FULL_TURN, (random() - 0.5) * 0.7, (random() - 0.5) * 0.9);
    const long = 1 + random() * 3;
    const wide = 0.5 + random() * 1.3;
    pile.slab([[-long / 2, 0.3, -wide / 2], [long * 0.4, 0.35, -wide * 0.36], [long / 2, 0.3, wide * 0.2], [long * 0.1, 0.38, wide / 2], [-long * 0.46, 0.3, wide * 0.32]], 0.32, LOOK.darkPlate);
  }
}

/* ------------------------------------------------------------------ */
/* Spikes                                                               */
/* ------------------------------------------------------------------ */

// One tall, hooked Hive spike from a foot to a point, five-sided and ridged.
function addSpike(THREE, pile, foot, tall, thick, leanX, leanZ, quality) {
  const points = [];
  for (let step = 0; step <= 4; step += 1) {
    const share = step / 4;
    const bow = Math.sin(share * Math.PI) * tall * 0.035;
    points.push(new THREE.Vector3(foot[0] + leanX * share * share * tall + bow, foot[1] + share * tall, foot[2] + leanZ * share * share * tall));
  }
  pile.add(makeLimb(THREE, points, {
    radiusAt(share) {
      return thick * Math.max(0.02, Math.pow(1 - share, 0.85));
    },
    sides: countFor(quality, 10, 5, 5), segments: countFor(quality, 7, 6, 4), ribs: 5, ribDepth() {
      return 0.16;
    },
  }), LOOK.spire, true);
}

// The spiky ruin by the road: a dark, broken wall with a comb of needles of
// every height standing out of it.
function addSpikyRuin(THREE, pile, random, land, quality) {
  const length = Math.hypot(SPIKES.to[0] - SPIKES.from[0], SPIKES.to[1] - SPIKES.from[1]);
  const turn = -Math.atan2(SPIKES.to[1] - SPIKES.from[1], SPIKES.to[0] - SPIKES.from[0]);
  const ground = land.heightAt((SPIKES.from[0] + SPIKES.to[0]) / 2, (SPIKES.from[1] + SPIKES.to[1]) / 2);
  pile.moveTo(SPIKES.from[0], ground - 0.6, SPIKES.from[1], turn);
  const outline = [[0, -1], [length, -1]];
  const teeth = countFor(quality, 22, 16, 8);
  for (let tooth = teeth; tooth >= 0; tooth -= 1) {
    const share = tooth / teeth;
    outline.push([share * length, 5.2 + Math.sin(share * 5.2) * 1.7 + random() * 2.6 * (tooth % 2)]);
  }
  pile.wall([0, -0.9], [1, -0.9], 1.8, outline, [openingCorners(length * 0.3, -0.5, 1.9, 4.2, countFor(quality, 8, 6, 3))], LOOK.darkPlate);
  // Fins that hold the wall up, front and back.
  for (let fin = 0; fin < 7; fin += 1) {
    const along = (fin + 0.4 + random() * 0.4) * (length / 7);
    const side = [-1, 1][fin % 2];
    pile.beam([along, -0.8, side * 2.4], [along + 0.2, 5.4 + random() * 2, side * 0.8], 0.6, LOOK.plate, 1.2);
  }
  // From the tallest at one end down to stubs at the other, never in step.
  const heights = [15, 8.5, 19, 6, 11.5, 14, 5, 9, 4.2, 7];
  for (let spike = 0; spike < heights.length; spike += 1) {
    const along = ((spike + 0.3 + random() * 0.5) / heights.length) * length;
    addSpike(THREE, pile, [along, 2, (random() - 0.5) * 1.6], heights[heights.length - 1 - spike], 0.45 + heights[heights.length - 1 - spike] * 0.035, (random() - 0.5) * 0.14, (random() - 0.5) * 0.1, quality);
  }
}

/* ------------------------------------------------------------------ */
/* The gate tower                                                       */
/* ------------------------------------------------------------------ */

// The leaning gate tower: a tall, narrowing block of ribbed plates with a round
// arch lit orange from inside, a dark band of small openings, a pale, sunk roof
// and hooked spikes on its corners.
function addTower(THREE, pile, land, quality) {
  const ground = land.heightAt(TOWER.x, TOWER.z);
  const wide = 9;
  const deep = 7;
  const tall = 17;
  const archSteps = countFor(quality, 10, 7, 4);
  // `pile.wall` stands on x; each side of the tower is one of them, turned.
  function side(turn, length, offset, holes, crest) {
    pile.moveTo(TOWER.x, ground - 1, TOWER.z, TOWER.turn + turn, TOWER.lean);
    const half = length / 2;
    const outline = [[-half, 0], [half, 0], [half * 0.86, tall * 0.62], [half * 0.84, tall]];
    for (const point of crest) {
      outline.push([half * point[0], tall + point[1]]);
    }
    outline.push([-half * 0.84, tall], [-half * 0.86, tall * 0.62]);
    pile.wall([0, -offset], [1, -offset], 0.8, outline, holes, LOOK.plate);
  }
  const slots = [];
  for (let slot = 0; slot < 9; slot += 1) {
    const across = -2.75 + slot * 0.68;
    const lift = Math.sin(slot * 2.3) * 0.2;
    slots.push([[across, 11.2 + lift], [across + 0.38, 11.2 + lift], [across + 0.34, 13.2 + lift * 2], [across + 0.08, 13.4 - lift]]);
  }
  side(0, wide, deep / 2, [openingCorners(0, 0.4, 3.5, 5.6, archSteps)].concat(slots), [[0.5, 0.5], [0.2, 0.1], [-0.3, 0.7]]);
  side(Math.PI, wide, deep / 2, [], [[0.6, 0.9], [0, 0.2], [-0.4, 0.4]]);
  side(Math.PI / 2, deep, wide * 0.43, [slots[2], slots[4], slots[5]], [[0.3, 0.4], [-0.3, 0.1]]);
  side(-Math.PI / 2, deep, wide * 0.43, [slots[3], slots[5]], [[0.4, 0.2], [-0.2, 0.6]]);

  pile.moveTo(TOWER.x, ground - 1, TOWER.z, TOWER.turn, TOWER.lean);
  // The roof, and the lit passage: warm walls behind the arch.
  pile.box(wide * 0.82, 0.5, deep * 0.9, 0, tall - 0.7, 0, LOOK.spire);
  pile.box(4.4, 0.3, deep - 1.2, 0, 6.6, 0, LOOK.glow);
  for (const wall of [-2.2, 2.2]) {
    pile.box(0.3, 6.4, deep - 1.6, wall, 0.3, 0, LOOK.glow);
  }
  // The far end of the passage, where the light is.
  pile.box(4.4, 6.6, 0.3, 0, 0.2, 1.4, LOOK.glow);
  // The arch's raised frame, and level bands round the tower.
  for (let step = 0; step < archSteps + 2; step += 1) {
    const from = archPoint(step / (archSteps + 2));
    const to = archPoint((step + 1.05) / (archSteps + 2));
    pile.beam([from[0], from[1], -deep / 2 - 0.55], [to[0], to[1], -deep / 2 - 0.55], 0.5, LOOK.spire, 0.8);
  }
  for (const band of [[8.6, 0.92], [10.4, 0.9], [13.9, 0.88], [16.6, 0.88]]) {
    pile.box(wide * band[1] + 0.8, 0.42, deep * band[1] + 1, 0, band[0], 0, LOOK.spire);
  }
  // Four buttresses that grow into the corner spikes.
  const corners = [[-1, -1, 9.5], [1, -1, 11.5], [1, 1, 6.5], [-1, 1, 8]];
  for (const corner of corners) {
    const footX = corner[0] * wide * 0.56;
    const footZ = corner[1] * deep * 0.6;
    pile.beam([footX, -0.4, footZ], [corner[0] * wide * 0.44, tall, corner[1] * deep * 0.46], 1.15, LOOK.plate, 1.3);
    addSpike(THREE, pile, [corner[0] * wide * 0.44, tall - 1.2, corner[1] * deep * 0.46], corner[2], 0.85, corner[0] * 0.05, corner[1] * 0.05, quality);
  }
  addSpike(THREE, pile, [0.4, tall - 1, deep * 0.44], 5, 0.5, 0.04, 0.1, quality);
}

// A place on the arch of the tower's gate, 0 at one foot to 1 at the other.
function archPoint(share) {
  const half = 2.05;
  const spring = 4.2;
  const rise = 0.27;
  if (share < rise) {
    return [-half, (share / rise) * spring];
  }
  if (share > 1 - rise) {
    return [half, ((1 - share) / rise) * spring];
  }
  const angle = Math.PI * (1 - (share - rise) / (1 - rise * 2));
  return [Math.cos(angle) * half, spring + Math.sin(angle) * half];
}

/* ------------------------------------------------------------------ */
/* The gangway                                                          */
/* ------------------------------------------------------------------ */

// The spans of the gangway from the raft's left side to the mud under the
// cliff: [from x, height, z, to x, height, z].
const SPANS = [[-7, 0.08, -1.8, -11.1, 0.36, -1.3], [-10.7, 0.44, -1.5, -14.6, 0.46, -0.7], [-14.1, 0.55, -0.9, -17.6, 0.62, 0.6]];
// Boards across one span.
const BOARDS = 7;

// Long, bent boards laid along the way, no two ends in line, over logs. The
// planks' picture has eight boards side by side; each of ours takes one.
function addGangway(THREE, pile, random, quality) {
  const steps = countFor(quality, 5, 4, 2);
  for (const span of SPANS) {
    const alongX = span[3] - span[0];
    const alongZ = span[5] - span[2];
    const length = Math.hypot(alongX, alongZ);
    pile.moveTo(span[0], 0, span[2], -Math.atan2(alongZ, alongX));
    for (let board = 0; board < BOARDS; board += 1) {
      const wide = 0.25 + random() * 0.07;
      const across = (board - (BOARDS - 1) / 2) * 0.31 + (random() - 0.5) * 0.05;
      const start = -random() * 0.7;
      const end = length + random() * 0.8 - 0.2;
      const skew = (random() - 0.5) * 0.22;
      const sag = (random() - 0.3) * 0.12;
      const strip = Math.floor(random() * 8) / 8;
      const slide = random() * 3;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const place = start + (end - start) * share;
        const level = span[1] + (span[4] - span[1]) * share - Math.sin(share * Math.PI) * sag + (board % 2) * 0.02;
        const middle = across + skew * (share - 0.5);
        const corners = [[-wide / 2, 0], [wide / 2, 0], [wide / 2, -0.055], [-wide / 2, -0.055]];
        for (let corner = 0; corner <= 4; corner += 1) {
          const [aside, below] = corners[corner % 4];
          positions.push(place, level + below, middle + aside);
          // Round the board and back, so that no other board's picture shows.
          const [left, right] = [0.008, 0.117];
          uvs.push(strip + [left, right, right - 0.02, left + 0.02, left][corner], (place + slide) / 3.2);
        }
        if (step < steps) {
          for (let corner = 0; corner < 4; corner += 1) {
            const first = step * 5 + corner;
            indices.push(first, first + 5, first + 1, first + 1, first + 5, first + 6);
          }
        }
      }
      const last = steps * 5;
      indices.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
      geometry.setIndex(indices);
      const flat = geometry.toNonIndexed();
      flat.computeVertexNormals();
      const light = 0.75 + random() * 0.45;
      pile.add(flat, Object.assign({}, LOOK.plank, { colour: LOOK.plank.colour.map(function dim(value) {
        return value * light;
      }) }), true);
    }
    // The logs it lies on.
    for (const share of [0.12, 0.86]) {
      const place = length * share;
      const level = span[1] + (span[4] - span[1]) * share - 0.2;
      pile.add(makeLimb(THREE, [new THREE.Vector3(place, level, -1.35), new THREE.Vector3(place + 0.06, level + 0.02, 0), new THREE.Vector3(place, level - 0.03, 1.3 + random() * 0.3)], {
        radiusAt(along) {
          return 0.14 * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.abs(along * 2 - 1), 20)));
        },
        sides: countFor(quality, 9, 7, 5), segments: countFor(quality, 16, 12, 8),
      }), LOOK.paleBark, true);
    }
  }
}

// The height of the gangway at a place, or null beside it.
export function gangwayTop(pointX, pointZ) {
  for (const span of SPANS) {
    const alongX = span[3] - span[0];
    const alongZ = span[5] - span[2];
    const share = ((pointX - span[0]) * alongX + (pointZ - span[2]) * alongZ) / (alongX * alongX + alongZ * alongZ);
    const aside = Math.abs((pointX - span[0]) * alongZ - (pointZ - span[2]) * alongX) / Math.hypot(alongX, alongZ);
    if (share >= 0 && share <= 1 && aside < 1.1) {
      return span[1] + (span[4] - span[1]) * share;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Adds everything built to `pile`.
export async function addWorks(THREE, pile, { random, quality, land, breathe }) {
  pile.setFootShade(0.45);
  addDrum(THREE, pile, quality);
  addFallenPlates(pile, random, land, quality);
  await breathe();
  addSpikyRuin(THREE, pile, random, land, quality);
  addTower(THREE, pile, land, quality);
  await breathe();
  pile.setFootShade(0);
  addGangway(THREE, pile, random, quality);
  await breathe();
}
