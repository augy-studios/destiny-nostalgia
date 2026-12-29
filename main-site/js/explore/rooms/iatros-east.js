// Explore: the right side of The Chambers, after the picture of it: a white
// wall with a round tunnel through it, cream light pouring out over the floor,
// a pale root with holes in it, and right of the wall a gap with low steps
// into a garden of huge orange balls under violet haze. A rooty passage leads
// from here to the high island.
import { noiseAt } from "../../play/iatros-scene-build.js";
import { LANDS, hallShare, isInHall, landHeightAt, mixed, ramp } from "./iatros-ground.js";
import { FUNGUS, MOSS, ROOT, SOIL, brokenBlock, buildArchway, buildBall, buildFern, buildGrass, buildLand, buildRoots, buildRootWall, buildStalk, buildVexBox, frameAt } from "./iatros-kit.js";

// The garden behind the cave's old wall: its middle and half its size.
export const EAST_HALL = { at: [70, 14, -3], half: [28, 21, 29] };
const FRAME = { at: [46, 7, -5], turn: -0.963 };
const STONE = [0.66, 0.86, 1.25, 0];
const PALE_ROOT = [1.1, 1.4, 2.1, 0];
const ORANGE = [2.5, 1.2, 0.5, 0];

// How high the ground is here: the higher one of the two pieces of land.
function groundHeight(x, z) {
  let height = landHeightAt(LANDS.east, x, z);
  const other = landHeightAt(LANDS.garden, x, z);
  if (height === null || (other !== null && other > height)) {
    height = other;
  }
  if (height === null) {
    return 7;
  }
  return height;
}

// The white stone front with the tunnel's mouth, and the tunnel behind it.
function buildWall(kit, placeAt) {
  const { THREE, builder, random, detail } = kit;
  const { turn } = FRAME;
  // `z` is where the block's front is.
  function block(x, y, z, size, tint = STONE, bite = 0.5) {
    brokenBlock(kit, "slab", { at: placeAt(x, y + size[1] / 2, z - size[2] / 2), size, turn: turn + (random() - 0.5) * 0.015, bite, tint });
  }
  // The tunnel: a round arch lined with rings of small tiles.
  const tunnelAt = frameAt(placeAt(-6, 0.3, 0), turn);
  const [radius, leg, deep] = [4.7, 0.9, 13];
  buildArchway(kit, "slab", tunnelAt, { wide: 13, high: 10.4, deep, radius, leg, tint: STONE, inside: "panel", insideTint: [1.7, 1.6, 1.5, 0] });
  const tiles = Math.round(8 + detail * 18);
  for (let ring = 0; ring < 3 + detail * 11; ring += 1) {
    const z = -0.9 - (ring / (3 + detail * 11)) * (deep - 1.2);
    for (let tile = 0; tile < tiles; tile += 1) {
      if (random() < 0.12) {
        continue;
      }
      const angle = ((tile + random() * 0.4) / tiles) * (Math.PI + 0.4) - 0.2;
      const far = radius - 0.06 - random() * 0.1;
      const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, angle)));
      const shade = 1.2 + random() * 0.9;
      builder.block("panel", { at: tunnelAt(Math.cos(angle) * far, leg + Math.sin(angle) * far, z + (random() - 0.5) * 0.2), size: [0.14 + random() * 0.16, ((Math.PI * radius) / tiles) * (0.6 + random() * 0.5), 0.36 + random() * 0.36], turn: lean, tint: [shade, shade * 0.95, shade * 0.88, 0] });
    }
  }
  // Brown earth on its floor, that rises a little towards the garden.
  for (const lift of [0, -0.7]) {
    builder.sheet(SOIL, 9, 16, (u, v) => {
      const [x, y, z] = tunnelAt(mixed(-radius - 0.4, radius + 0.4, u), 0, mixed(0.8, -deep - 4, v));
      return [x, y + mixed(-0.1, 1.2, Math.sqrt(v)) + (noiseAt(x / 1.7, 2, z / 1.7) - 0.5) * 0.34 + lift, z];
    }, { leastDetail: 0.6, tintAt() { return [2.9, 1.7, 1.1, 0.02]; } });
  }
  // Heavy stone round it: beside its left foot, over it, and layered blocks at its right.
  block(-14.4, -0.6, 1.6, [4.6, 6.4, 5]);
  block(-13.6, 5.6, 1.9, [5.6, 4.4, 5]);
  block(-8.4, 9.8, 1.6, [9, 2.6, 6]);
  block(-1.2, 9.2, 0.7, [6.6, 4.2, 6]);
  block(3, -0.8, 2.4, [4.6, 4.6, 4.4], STONE, 0.7);
  for (const [y, wide, out, high] of [[3.7, 4.2, 1.5, 0.9], [4.6, 4.6, 1.8, 1], [5.6, 4.5, 1.45, 1.1], [6.7, 4.7, 1.75, 1], [7.7, 4.4, 1.45, 1.6]]) {
    block(2.7, y, out, [wide, high, 4], STONE, 0.28);
  }
  buildVexBox(kit, { at: placeAt(4.4, 7.3, 0.4), size: [2.2, 1, 2.4], turn, hasDrips: false, plates: 16, spirals: 0 });
  // The long side wall that goes back from the corner, its paint flaking off.
  block(4.3, -0.6, 1, [2.6, 13.6, 7.4], [0.66, 0.62, 0.72, 0], 0.7);
  block(4.1, -0.6, -6, [2.5, 13, 7], [0.62, 0.52, 0.56, 0], 0.7);
  // The low steps in the gap.
  for (let step = 0; step < 6; step += 1) {
    block(11, -0.25 + step * 0.26, 4.4 - step * 0.7, [11 - step * 0.3, 0.42, 1.4], STONE, 0.14);
  }
  // Works that hang over all of it at the left, and a stone lid over the gap.
  const over = [[-10, 13.6, 4.6, [9, 2.4, 6]], [-15.4, 15.4, 3.4, [6.6, 3, 7]], [-3.6, 14.6, 3.4, [6, 3, 5.6]], [-8, 16.8, 1.4, [12, 3.4, 7]]];
  for (const [x, y, z, size] of over) {
    buildVexBox(kit, { at: placeAt(x, y, z), size, turn, plates: 40, spirals: 1 });
  }
  brokenBlock(kit, "slab", { at: placeAt(11, 12.9, 0.4), size: [15, 2.6, 7.6], turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, turn, 0.1)), bite: 0.8, tint: [0.78, 0.84, 1, 0] });
  // The bright white blocks at the far right.
  block(17, -0.8, 7.2, [6.4, 8, 6.4], [1.3, 1.9, 2, 0], 0.35);
  block(17.6, 2.2, 7.7, [5.4, 4.2, 1], [1.36, 2, 2.1, 0], 0.16);
  block(13.8, -0.8, 6.4, [1.6, 6, 4.6], [1.2, 1.7, 1.86, 0], 0.3);
  block(17, 7, 6.2, [5.4, 5.4, 5], [1, 1.4, 1.6, 0], 0.5);
}

// The mossy land before the wall, with its slabs, trees and hanging works.
function buildFront(kit, placeAt) {
  const { THREE, builder, random, detail } = kit;
  const { turn } = FRAME;
  buildLand(kit, LANDS.east, MOSS, {
    depth: 15, columns: 84, rows: 30,
    tintAt(u, v, place) {
      // Brown earth before the tunnel, moss in cells away from it.
      const near = Math.exp(-((place[0] - 41) ** 2 + (place[2] + 5) ** 2) / 90);
      const bare = Math.exp(-((place[0] - 39) ** 2 + (place[2] - 2) ** 2) / 190);
      const earth = [0.4 + near * 2.2, 0.32 + near * 1.05, 0.3 + near * 0.4, -Math.min(1, bare * 1.7)];
      // In the rooty passage teal moss in cells grows on dark ground.
      const share = ramp(-5, -1.5, place[2]);
      return [0.5, 0.74, 0.95, -0.12].map((part, index) => { return mixed(earth[index], part, share); });
    },
  });
  buildLand(kit, LANDS.garden, SOIL, { depth: 9, columns: 56, rows: 16, tintAt() { return [1.6, 0.95, 0.75, 0.1]; } });
  // White floor before the tunnel with a kerb and steps down at its left.
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0));
  for (const [x, z, wide, deep] of [[-8, 4.4, 5, 4], [-12.4, 5, 3.6, 5], [-5, 7.4, 4.4, 2.8], [-9, 8.4, 4, 3.6]]) {
    const outline = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([cornerX, cornerZ]) => {
      return [(cornerX * wide) / 2 + (random() - 0.5) * 0.5, (cornerZ * deep) / 2 + (random() - 0.5) * 0.5];
    });
    const [atX, , atZ] = placeAt(x, 0, z);
    builder.slab("slab", { at: [atX, groundHeight(atX, atZ) + 0.12, atZ], outline, thickness: 0.6, tilt: lean, tint: [1.25, 1.2, 1.15, 0] });
  }
  for (let step = 0; step < 5; step += 1) {
    brokenBlock(kit, "slab", { at: placeAt(-12.8 - step * 0.6, 0.1 - step * 0.26, 9.4 + step * 0.2), size: [0.9, 0.34, 5], turn: turn + 0.12, bite: 0.12, tint: STONE });
  }
  // Loose planks and dark grating on the ground.
  for (let index = 0; index < 15; index += 1) {
    const [x, , z] = placeAt(-1 + (random() - 0.5) * 6, 0, 7.4 + (random() - 0.5) * 4);
    let surface = "panel";
    let tint = [1.3, 1, 0.95, 0];
    if (index % 3 === 0) {
      surface = "slab";
      tint = [0.85, 0.9, 1.1, 0];
    }
    builder.block(surface, { at: [x, groundHeight(x, z) + 0.12 + random() * 0.24, z], size: [2.4 + random() * 3, 0.09 + random() * 0.08, 0.3 + random() * 0.5], turn: turn + (random() - 0.5) * 0.5, tint });
  }
  // The pale root with holes in it, left of the tunnel: strands that part and
  // grow together again, thick at the foot and where they meet.
  const strands = [
    [[-15.6, -0.3, 5], [-14.9, 1.6, 4.8], [-14, 4.4, 4.5], [-14.3, 7.6, 4.3], [-15.2, 11, 4], [-15.6, 15.4, 3.6]],
    [[-12.6, -0.3, 4.6], [-13.4, 1.8, 4.7], [-13.8, 4.6, 4.5], [-13, 7.4, 4.5], [-13.2, 10.6, 4.2], [-12, 15, 4]],
    [[-10.4, -0.3, 6.4], [-11.8, 1.3, 5.4], [-13.1, 3.4, 4.8], [-14, 5.6, 4.5]],
    [[-13, 6.8, 4.5], [-11.4, 8.4, 4.8], [-10.4, 10.6, 5.2], [-10.8, 13.4, 5]],
    [[-14, 5.4, 4.5], [-16, 6.6, 4.3], [-16.8, 9.4, 4.2], [-16, 12.4, 4]],
    [[-16.9, -0.2, 5.4], [-17, 2.8, 5], [-15.8, 5, 4.6], [-14.4, 7.8, 4.3]],
    [[-13.2, 10.4, 4.2], [-14.2, 11.8, 4.1], [-15.4, 12.8, 3.9]],
    [[-11.2, 8.6, 4.8], [-12.4, 9.6, 4.5], [-13.3, 11, 4.2]],
    [[-12, 1.2, 5.3], [-11.8, 3.4, 5], [-12.8, 5.6, 4.6], [-13.1, 7.4, 4.5]],
  ];
  strands.forEach((strand, index) => {
    const thick = [0.4, 0.36, 0.34, 0.22, 0.19, 0.2, 0.15, 0.14, 0.16][index];
    const points = strand.map(([x, y, z]) => { return placeAt(x, y, z); });
    builder.limb(ROOT, points, (v) => { return thick * (0.62 + Math.abs(v * 2 - 1) ** 3 * 0.75 + (1 - v) ** 4 * 0.5); }, { sides: 10, steps: 18, lump: thick * 0.25, lumpSize: 1.2, leastDetail: 0.6, tintAt() { return PALE_ROOT; } });
  });
  // Round fruit at its foot, dry grass in the light, dark stalks and curled ferns at the right.
  for (let index = 0; index < 9; index += 1) {
    const [x, y, z] = placeAt(-12.6 + random() * 3.4, 0, 6.2 + random() * 1.4);
    buildBall(kit, FUNGUS, [x, y + 0.2, z], 0.22 + random() * 0.26, [2, 1.2, 0.6, 0], { sides: 11 });
  }
  for (let index = 0; index < 34 + detail * 130; index += 1) {
    const [x, , z] = placeAt(-11 + random() * 9.4, 0, 1 + random() * 5 - Number(random() < 0.3) * 9);
    buildGrass(kit, [x, groundHeight(x, z), z], 0.25 + random() * 0.45, [2.1, 1.5, 0.75, 0], 5);
  }
  for (let index = 0; index < 8 + detail * 22; index += 1) {
    const [x, , z] = placeAt(8.8 + random() * 7, 0, 7.4 + random() * 1.8);
    buildFern(kit, [x, groundHeight(x, z), z], 0.45 + random() * 0.6, [0.55, 0.72, 0.42, 0]);
  }
  for (const [x, z, high, head] of [[9.4, 6.6, 2.7, 0.13], [11.4, 8.4, 3.2, 0.15], [12, 8.2, 1.9, 0.12], [12.6, 8.4, 1.5, 0.11], [2, 5, 1.4, 0.09], [-4, 3.6, 1.8, 0.1], [4.6, 5.2, 1.2, 0.1]]) {
    const [atX, , atZ] = placeAt(x, 0, z);
    buildStalk(kit, [atX, groundHeight(atX, atZ), atZ], high, head, [0.5, 0.45, 0.35, 0]);
  }
}

// The garden's own walls and roof, as one closed shell.
export function buildEastHall({ builder }) {
  const { at, half } = EAST_HALL;
  builder.sheet("rock", 60, 34, (u, v) => {
    const angle = u * Math.PI * 2;
    const slant = v * Math.PI;
    const out = [Math.sin(slant) * Math.cos(angle), Math.cos(slant), Math.sin(slant) * Math.sin(angle)];
    const share = hallShare(EAST_HALL, out);
    return [0, 1, 2].map((axis) => { return at[axis] + out[axis] * half[axis] * share; });
  }, { isClosed: true, leastDetail: 0.5, tintAt(u, v, place) { return [1.2, 0.95, 1.1, 0.1 + noiseAt(place[0] / 9, place[1] / 9, place[2] / 9) * 0.5]; } });
}

// The rooty passage between this land and the high island: where it begins and
// ends, half the width of the way through it, and how high that is.
const PASSAGE = { from: [44, -1.6], to: [41.6, 7.8], half: 2.65, high: 6.4 };
const VIOLET_ROCK = [0.2, 0.25, 0.52, 0];
const PASSAGE_ROOT = [0.4, 0.5, 0.74, 0];

// A natural arch of dark violet rock, wrapped in nets of roots.
function buildPassage(kit) {
  const { builder, random, detail } = kit;
  const { from, to, half, high } = PASSAGE;
  const wayX = to[0] - from[0];
  const wayZ = to[1] - from[1];
  const long = Math.hypot(wayX, wayZ);
  const turn = Math.atan2(wayX, wayZ);
  const placeAt = frameAt([from[0], 6.7, from[1]], turn);
  // The way over the opening at `share` of the arch, from one foot to the other. `out` is 0 at the
  // opening and 1 on the outside.
  function spotAt(share, out, along) {
    const angle = Math.PI * (1.06 - share * 1.12);
    const inner = [Math.cos(angle) * half * (1.05 + noiseAt(share * 5, along / 2.2, 3) * 0.24), Math.sin(angle) * high * (0.9 + noiseAt(share * 4, along / 2, 8) * 0.2)];
    const outer = [Math.cos(angle) * (half + 3.3), Math.sin(angle) * (high + 3.6)];
    return placeAt(mixed(inner[0], outer[0], out), mixed(inner[1], outer[1], out), along);
  }
  function rockTint() { return VIOLET_ROCK; }
  builder.sheet("rock", 22, 9, (u, v) => { return spotAt(u, 0, v * long); }, { leastDetail: 0.55, tintAt: rockTint });
  builder.sheet("rock", 26, 9, (u, v) => {
    const bulge = noiseAt(u * 7, v * 4, 6) * 0.4;
    return spotAt(u, 1 + bulge - 0.2, mixed(-0.4, long + 0.4, v));
  }, { leastDetail: 0.55, tintAt: rockTint });
  for (const [end, way] of [[0, -1], [long, 1]]) {
    builder.sheet("rock", 22, 4, (u, v) => { return spotAt(u, v, end + way * Math.sin(v * Math.PI) * 1.1 + way * 0.4 * v); }, { leastDetail: 0.55, tintAt: rockTint });
  }
  // Nets of roots over both ends, along its open side and inside at the right.
  for (const [end, way] of [[0, -1], [long, 1]]) {
    buildRootWall(kit, ROOT, { across: 11, up: 3, thick: 0.46, tint: PASSAGE_ROOT, missing: 0.08, placeAt(u, v) { return spotAt(u, 0.04 + v * 0.9, end + way * (0.75 + Math.sin(v * Math.PI) * 1.2 + v * 0.4)); } });
  }
  buildRootWall(kit, ROOT, { across: 5, up: 4, thick: 0.44, tint: PASSAGE_ROOT, missing: 0.08, placeAt(u, v) { return spotAt(0.03 + v * 0.36, 0.97, mixed(0.6, long - 0.6, u)); } });
  buildRootWall(kit, ROOT, { across: 5, up: 4, thick: 0.28, tint: PASSAGE_ROOT, missing: 0.08, placeAt(u, v) { return spotAt(0.98 - v * 0.34, 0.05, mixed(0.8, long - 0.8, u)); } });
  // Stalks with round heads, brown balls and ferns at both ends.
  for (let index = 0; index < 5 + detail * 8; index += 1) {
    const side = Math.sign(random() - 0.5);
    const [x, , z] = placeAt(side * (2.2 + random() * 1.4), 0, mixed(-1.6, long + 1.8, Math.round(random())) + (random() - 0.5) * 1.2);
    const low = groundHeight(x, z);
    buildStalk(kit, [x, low, z], 0.8 + random() * 1.8, 0.1 + random() * 0.14, [0.8, 0.5, 0.42, 0]);
    buildFern(kit, [x + random() * 0.6, low, z + random() * 0.6], 0.5 + random() * 0.6, [0.62, 0.78, 0.36, 0]);
  }
  for (const [share, out, along, size] of [[0.3, 0.1, long + 0.9, 0.5], [0.25, 0.3, long + 1, 0.42], [0.36, 0.26, long + 1.1, 0.36], [0.78, 0.4, -1, 0.46], [0.72, 0.24, -1.1, 0.34]]) {
    buildBall(kit, FUNGUS, spotAt(share, out, along), size, [0.62, 0.4, 0.32, 0], { sides: 24 });
  }
}

// The big slanting face of Vex works right of the tunnel, over the garden's
// gap. It leans in over the ground, between two rims of smooth white stone.
function buildLeaningWall(kit, placeAt) {
  const { THREE, builder, random, detail } = kit;
  const [wide, high] = [15, 10];
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, FRAME.turn, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, -0.14)));
  const middle = new THREE.Vector3(...placeAt(12.4, 18.4, 1.2));
  const point = new THREE.Vector3();
  // A place on the wall: across it, up it and out of its face.
  function spot(x, y, out) {
    point.set(x, y, out).applyQuaternion(lean).add(middle);
    return point.toArray();
  }
  brokenBlock(kit, "slab", { at: spot(0, 0, -1.3), size: [wide + 2.6, high + 2.4, 2], turn: lean, bite: 0.7, tint: [1.12, 1.02, 1.2, 0], square: 2 });
  builder.block("panel", { at: spot(0, 0, 0), size: [wide, high, 0.8], turn: lean, tint: [1.7, 1.75, 1.95, 0] });
  for (let index = 0; index < 26 + detail * 60; index += 1) {
    const long = 0.6 + random() * random() * 3.6;
    const tall = 0.5 + random() * random() * 3;
    // Every piece is a little thicker or thinner than all others, so no two faces lie level.
    const thick = 0.16 + ((index * 0.618) % 1) * 0.3;
    const shade = 1.4 + random() * 1.3;
    const x = (random() - 0.5) * (wide - long);
    const y = (random() - 0.5) * (high - tall);
    builder.block("panel", { at: spot(x, y, 0.4 + thick / 2), size: [long, tall, thick], turn: lean, tint: [shade, shade * 1.03, shade * 1.14, 0] });
    if (index % 3 === 0) {
      builder.block("panel", { at: spot(x, y, 0.45 + thick), size: [long * 0.7, 0.1, 0.14], turn: lean, tint: [shade * 0.6, shade * 0.62, shade * 0.7, 0] });
      builder.block("panel", { at: spot(x - long * 0.3, y, 0.46 + thick), size: [0.1, tall * 0.7, 0.14], turn: lean, tint: [shade * 0.6, shade * 0.62, shade * 0.7, 0] });
    }
  }
}

// The orange fungus and the roots behind the wall.
function buildGarden(kit, placeAt) {
  const { builder, random, detail } = kit;
  // Orange balls higher than a house, pressed together under the roof.
  for (const [x, y, z, size] of [[13, 13, -11, 4.6], [19, 10.6, -9, 4.2], [16, 7.6, -13, 3.8], [20.4, 15.4, -12, 4.4], [9, 16, -14, 3.8], [24, 9, -13, 4.4], [21.6, 5, -6, 1.7], [22.4, 7.8, -5.6, 1.4], [21.8, 3, -5, 1.3], [-9, 5, -19, 2.6], [-4, 7, -22, 2.4]]) {
    buildBall(kit, ROOT, placeAt(x, y, z), size, ORANGE, { sides: 28, lump: 0.34 });
  }
  // Branches across the gap, and roots with holes in them all the way back.
  const branch = [[4.6, 8.4, -1, 0.5], [9, 9.2, -2, 0.42], [14, 8.8, -1.6, 0.44], [19, 9.4, -1, 0.5], [8, 5.6, -3.4, 0.3], [11.4, 12, -3.4, 0.4], [16.4, 12.6, -3, 0.5], [6, 3.8, -5, 0.26]].map(([x, y, z, thick]) => { return [...placeAt(x, y, z), thick]; });
  buildRoots(kit, ROOT, branch, [[0, 1], [1, 2], [2, 3], [1, 4], [4, 7], [1, 5], [2, 6], [5, 6], [2, 5]], [1.5, 0.8, 0.5, 0], { steps: 14, sides: 9 });
  buildRootWall(kit, ROOT, { across: 8, up: 5, thick: 0.55, tint: [1.5, 1, 1.05, 0], placeAt(u, v) { return placeAt(mixed(5, 26, u), -0.5 + v * 14, -17 - Math.sin(u * Math.PI) * 4); } });
  buildRootWall(kit, ROOT, { across: 5, up: 4, thick: 0.4, tint: [1.9, 1.5, 1.2, 0], placeAt(u, v) { return placeAt(mixed(-14, 0, u), -0.4 + v * 9, -21 - Math.sin(u * 3) * 2); } });
  for (let trunk = 0; trunk < 2; trunk += 1) {
    const [x, z] = [[8, -14], [17, -17]][trunk];
    builder.limb(ROOT, [placeAt(x, -0.4, z), placeAt(x + 0.7, 5, z - 0.4), placeAt(x + 0.1, 11, z - 1), placeAt(x + 1.6, 18, z - 2)], (v) => { return 0.95 - Math.sin(v * Math.PI) * 0.45; }, { sides: 14, steps: 20, lump: 0.7, lumpSize: 1.4, leastDetail: 0.5, tintAt() { return [1.6, 1.05, 0.9, 0]; } });
  }
  for (let index = 0; index < 14 + detail * 40; index += 1) {
    const [x, , z] = placeAt(7 + random() * 15, 0, -1.4 - random() * 12);
    buildGrass(kit, [x, groundHeight(x, z), z], 0.3 + random() * 0.6, [2, 1, 0.6, 0], 5);
  }
}

// The big net of roots on the wall at the back right, and what frames the
// terrace: rock that the green balls grow on.
function buildFarRoots(kit) {
  buildRootWall(kit, ROOT, {
    across: 11, up: 8, thick: 0.9, tint: [0.62, 0.72, 0.72, 0], missing: 0.3, sides: 5, steps: 4,
    placeAt(u, v) {
      const angle = mixed(-1.3, -0.45, u);
      const far = 55 - v * 6;
      return [Math.cos(angle) * far, mixed(-6, 40, v) + Math.sin(u * 5) * 4, -8 + Math.sin(angle) * far];
    },
  });
}

// Builds all of it into the kit's builder. Returns its lights: { flares, streams }.
export async function buildEast(kit, rest) {
  const placeAt = frameAt(FRAME.at, FRAME.turn);
  buildWall(kit, placeAt);
  await rest();
  buildFront(kit, placeAt);
  buildPassage(kit);
  buildLeaningWall(kit, placeAt);
  await rest();
  buildGarden(kit, placeAt);
  buildFarRoots(kit);
  await rest();
  const cream = [0.24, 0.145, 0.075];
  return {
    flares: [{ at: placeAt(-6, 3.8, -17), size: 8, colour: [0.85, 0.5, 0.27] }],
    streams: [
      { from: placeAt(-6, 4.4, -14), to: placeAt(-9, 0.8, 7), wide: [6, 9], colour: cream, flow: 0.02 },
      { from: placeAt(-5, 3, -14), to: placeAt(-11, 1.2, 9), wide: [4, 6], colour: cream, flow: 0.03 },
    ],
  };
}

// Which of the old cave's wall has to go to open the garden.
export function isInEastHall(x, y, z) {
  return x > 38 && isInHall(EAST_HALL, x, y, z);
}
