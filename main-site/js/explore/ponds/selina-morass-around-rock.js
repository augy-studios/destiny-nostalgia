// Explore: the rock round the Selina Morass (see selina-morass-around.js): three
// walls in dark flat layers (the ledge east of the lane, the bluff across the way
// out, and the west side from its overhanging ledge to the mossy cliff), and
// loose stones at their feet, in the grass and by the water.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { WALLS, heightAt } from "./selina-morass-around-plan.js";
import { KIND } from "./selina-morass-around-look.js";
import { smoothLine } from "./selina-morass-around-solid.js";

// A number from 0 to 1 for a block of rock.
function blockNumber(column, row, seed) {
  const mixed = Math.sin(column * 127.1 + row * 311.7 + seed * 74.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

// How many layers a wall has, whatever its height.
const LAYERS = 8;

// How long a stretch of rock is before a crack runs through all of its layers, and
// on the far side of which they lie higher or lower.
const FAULT = 7.5;

// A number that keeps its value along a stretch of rock and jumps to the next one
// at a crack.
function byFault(along, seed) {
  const step = along / FAULT + 40;
  const stretch = Math.floor(step);
  const here = blockNumber(stretch, seed, 21);
  return here + (blockNumber(stretch + 1, seed, 21) - here) * smoothStep(0.9, 1, step - stretch);
}

// Where a layer begins at a place along the wall, as a share of its height. No
// layer is as thick as the next, none lies quite level, and all of them break off
// at the cracks.
function layerFoot(layer, along) {
  if (layer <= 0 || layer >= LAYERS) {
    return Math.min(1, Math.max(0, layer / LAYERS));
  }
  const uneven = 0.4 * (blockNumber(layer, 5, 11) - 0.5);
  const broken = 0.78 * (byFault(along, layer) - 0.5);
  const tipped = 0.1 * Math.sin(along * 0.21 + layer * 0.6);
  return (layer + uneven + broken + tipped) / LAYERS;
}

// Whether a layer is one piece with the one below it here, so that some faces are
// tall and others low. The top two mostly are: they make the slab that hangs over.
function isJoined(layer, along) {
  let chance = 0.62;
  if (layer === LAYERS - 1) {
    chance = 0.86;
  }
  return layer % 2 === 1 && blockNumber(Math.floor(along / FAULT + 40), layer, 27) < chance;
}

// How far the rock stands out at a place on the wall: `along` it, in which
// `layer`, how far up in that layer (0 to 1) and in the whole wall, and how far
// the wall hangs over (0 to 1). Each layer is broken into blocks with flat, turned
// faces and sharp gaps between them.
function standOut(along, layer, inLayer, share, over) {
  let piece = layer;
  if (isJoined(layer, along)) {
    piece = layer - 1;
  }
  const step = along / (2.1 + 3.4 * blockNumber(piece, 1, 7)) + blockNumber(piece, 2, 7) * 9;
  const block = Math.floor(step);
  const inBlock = step - block;
  const here = blockNumber(block, piece, 3);
  const next = blockNumber(block + 1, piece, 3);
  const pushed = here + (next - here) * smoothStep(0.84, 1, inBlock);
  // Blocks are turned a little, and their faces lean in or out.
  let lean = (blockNumber(block, piece, 9) - 0.5) * 1.5 * (inBlock - 0.5);
  lean += (blockNumber(block, piece, 13) - 0.35) * 0.8 * (0.5 - inLayer);
  // Corners are chipped, but only where a block ends.
  let ends = smoothStep(0.94, 1, inLayer);
  let begins = smoothStep(0.1, 0, inLayer);
  if (piece !== layer) {
    begins = 0;
  } else if (layer + 1 < LAYERS && isJoined(layer + 1, along)) {
    ends = 0;
  }
  const chipped = 0.3 * begins + 0.16 * ends + 0.55 * smoothStep(0.88, 1, inBlock);
  let out = (pushed - 0.45) * 2.5 + lean - chipped;
  out += (fractalNoise(along * 0.07 + 20, share * 1.5 + 20, 919, 2) - 0.5) * 4.6;
  out += (fractalNoise(along * 0.7 + 20, share * 7 + 20, 929, 2) - 0.5) * 0.8;
  // Broken rock slopes out at the foot; over it is a deep hollow, and over that
  // the flat slab that hangs far out.
  out += 2.4 * Math.pow(Math.max(0, 1 - share * 2.5), 1.3);
  const middle = (layer + 0.5) / LAYERS;
  return out + over * (2.7 * smoothStep(0.66, 0.78, middle) - 1.6 * Math.exp(-Math.pow((middle - 0.58) / 0.14, 2)));
}

// Adds a stretch of a wall (selina-morass-around-plan.js), from one share of its
// line to another. `shift` makes the layers of each wall its own, and `cell` is
// how far apart the corners are.
export function addWall(heap, wall, shift, from, to, cell) {
  const lineAt = smoothLine(wall);
  const across = [];
  let along = 0;
  let former = lineAt(0);
  // Walks the line to know how far along each corner is.
  const fine = 600;
  const spots = [{ share: 0, along: 0 }];
  for (let step = 1; step <= fine; step += 1) {
    const here = lineAt(step / fine);
    along += Math.hypot(here[0] - former[0], here[1] - former[1]);
    former = here;
    spots.push({ share: step / fine, along });
  }
  const startAlong = from * along;
  const endAlong = to * along;
  const count = Math.max(2, Math.ceil((endAlong - startAlong) / cell));
  let place = 0;
  for (let column = 0; column <= count; column += 1) {
    const wanted = startAlong + ((endAlong - startAlong) * column) / count;
    while (place < spots.length - 2 && spots[place + 1].along < wanted) {
      place += 1;
    }
    const before = spots[place];
    const after = spots[place + 1];
    const share = before.share + ((after.share - before.share) * (wanted - before.along)) / Math.max(0.0001, after.along - before.along);
    const here = lineAt(share);
    const ahead = lineAt(Math.min(1, share + 0.004));
    const back = lineAt(Math.max(0, share - 0.004));
    const long = Math.max(0.0001, Math.hypot(ahead[0] - back[0], ahead[1] - back[1]));
    across.push({ x: here[0], z: here[1], height: here[2], over: here[3], outX: -(ahead[1] - back[1]) / long, outZ: (ahead[0] - back[0]) / long, along: wanted + shift });
  }
  // The rows of corners lie on the edges of the layers.
  let steps = [0.01, 0.1, 0.5, 0.93, 0.99];
  if (cell > 0.9) {
    steps = [0.01, 0.12, 0.9, 0.99];
  }
  if (cell > 1.5) {
    steps = [0.03, 0.97];
  }
  const faceRows = LAYERS * steps.length - 1;
  const topRows = Math.max(5, Math.round(8 / cell));
  heap.grid(faceRows + topRows + 1, across.length, KIND.rock, function wallCorner(row, column) {
    const here = across[column];
    const foot = -1.2;
    const height = here.height - foot;
    let above = height;
    let out = 0;
    let level = here.height;
    let moss = 0.32;
    let open = 1;
    if (row <= faceRows) {
      const layer = Math.floor(row / steps.length);
      const inLayer = steps[row % steps.length];
      const below = layerFoot(layer, here.along);
      const share = below + (layerFoot(layer + 1, here.along) - below) * inLayer;
      above = height * share + 0.9 * Math.sin(Math.PI * share) * (fractalNoise(here.along * 0.06 + 40, 5, 911, 2) - 0.5);
      out = standOut(here.along, layer, inLayer, share, here.over);
      level = foot + above;
      // Where two layers are one piece there is no edge between them, and only
      // some edges carry moss.
      let edgeAbove = 0.15 + 0.85 * smoothStep(0.35, 0.75, fractalNoise(here.along * 0.16 + 70, layer * 3.7 + 5, 953, 2));
      let edgeBelow = 1;
      if (isJoined(layer, here.along)) {
        edgeBelow = 0;
      }
      if (layer + 1 < LAYERS && isJoined(layer + 1, here.along)) {
        edgeAbove = 0;
      }
      // It is darker under the lip and at the foot.
      open = 0.5 + 0.5 * smoothStep(0, 0.35, share);
      open *= 1 - 0.68 * here.over * Math.exp(-Math.pow((share - 0.58) / 0.2, 2));
      // The cliff in the west is hung with sheets of moss.
      moss += 0.3 * (1 - here.over);
      // Moss creeps over the edge.
      moss += 0.5 * smoothStep(0.86, 1, share) + 0.5 * edgeAbove * smoothStep(0.8, 0.98, inLayer);
      // The underside of a layer sees no sky.
      open *= 1 - 0.5 * edgeBelow * smoothStep(0.3, 0, inLayer);
    } else {
      const inward = (row - faceRows) / topRows;
      out = standOut(here.along, LAYERS - 1, 0.985, 1, here.over) * (1 - inward) - 8.6 * inward;
      const edge = here.height + 0.5 * Math.sin(inward * Math.PI) + (fractalNoise(here.along * 0.27 + 9, inward * 2 + 9, 937, 3) - 0.5) * 2 * (1 - inward);
      const pointX = here.x + here.outX * out;
      const pointZ = here.z + here.outZ * out;
      // It lies on the land once that is up, then goes under it.
      level = edge + (heightAt(pointX, pointZ) + 0.22 - edge) * smoothStep(0.5, 0.7, inward) - 0.9 * smoothStep(0.72, 1, inward);
      moss = 0.85;
    }
    return { point: [here.x + here.outX * out, level, here.z + here.outZ * out], across: here.along, along: above, tone: 1, moss, open };
  });
}

// Adds a stone: a lump with flat sides, half sunk.
export function addStone(heap, middle, size, random, rings, moss) {
  const seed = Math.floor(random() * 900);
  const turn = random() * 6.3;
  const sides = rings + 3;
  heap.grid(rings + 1, sides + 1, KIND.rock, function stoneCorner(row, column) {
    const up = (row / rings) * (Math.PI - 0.035) + 0.03;
    const round = ((column % sides) / sides) * Math.PI * 2;
    const wayX = Math.sin(up) * Math.cos(round);
    const wayY = -Math.cos(up);
    const wayZ = Math.sin(up) * Math.sin(round);
    const lump = 0.72 + 0.62 * fractalNoise(wayX * 1.4 + wayY * 0.9 + 9, wayZ * 1.4 - wayY * 0.7 + 9, seed, 2);
    // Pushed flat where a side of a block would be.
    const flat = Math.min(1, 0.86 / Math.max(Math.abs(wayX), Math.abs(wayY) * 1.1, Math.abs(wayZ)));
    const reach = lump * (0.55 + 0.45 * flat);
    const pointX = wayX * reach * size[0];
    const pointZ = wayZ * reach * size[2];
    return {
      point: [middle[0] + pointX * Math.cos(turn) + pointZ * Math.sin(turn), middle[1] + wayY * reach * size[1], middle[2] - pointX * Math.sin(turn) + pointZ * Math.cos(turn)],
      across: round * size[0], along: wayY * size[1], tone: 1, moss, open: 0.55 + 0.45 * smoothStep(-0.6, 0.4, wayY),
    };
  }, { isRound: true });
}

// Stones with a place of their own: x, z, half their width, how much moss, and
// how tall they are for their width. The big ones stand on the left of the lane,
// the flat ones lie in the grass of the hill, and the cairn of mossy blocks lies
// where the meadow meets the marsh.
const STONES = [
  [8.4, -24.4, 2.3, 0.8, 0.95], [7.6, -29.6, 2.6, 0.82, 0.9], [8.9, -33.8, 2.1, 0.7, 1.1], [7.4, -38.2, 1.8, 0.75, 0.9], [6.7, -26.9, 0.9, 0.6, 0.8], [5.9, -31.9, 0.8, 0.5, 0.7], [6.4, -35.9, 1, 0.62, 0.7], [9.6, -42, 2.2, 0.6, 0.9],
  [-1.4, 12.6, 1.5, 0.95, 0.55], [0.7, 13.2, 1.3, 0.8, 0.62], [2.1, 12.5, 0.8, 0.5, 0.6], [-3, 13.2, 0.7, 0.4, 0.5], [1.6, 14.3, 0.6, 0.6, 0.5], [-0.3, 14, 0.55, 0.4, 0.6], [3.3, 13.4, 0.45, 0.3, 0.7],
  [3.6, -54.5, 1.5, 0.4, 0.2], [5.8, -58, 1.9, 0.35, 0.18], [2, -61.5, 1.2, 0.4, 0.2], [6.9, -63.4, 1.4, 0.3, 0.22], [0.6, -66.4, 1.7, 0.4, 0.18], [4.4, -69, 1.3, 0.35, 0.2], [-3.6, -64, 1.5, 0.45, 0.2], [8.6, -68.4, 1.6, 0.3, 0.2], [5, -50.2, 1.1, 0.4, 0.2], [3.4, -47, 0.8, 0.5, 0.25],
  [-0.4, -58.6, 1.3, 0.6, 0.6], [-1.6, -61, 1.6, 0.7, 0.6], [1.2, -55.9, 0.7, 0.5, 0.6],
  [9.4, -12.4, 1.3, 0.75, 0.6], [11.4, -10.6, 1.6, 0.8, 0.5], [13.6, -12, 1.2, 0.5, 0.7], [7.6, -14.2, 0.8, 0.6, 0.6], [16.4, -8.8, 2.1, 0.6, 0.7], [18.4, -12.8, 2, 0.55, 0.8],
  [13.4, 12.8, 1.7, 0.5, 0.8], [15.6, 10.6, 1.3, 0.4, 0.8], [10.8, 14.8, 1.2, 0.5, 0.8], [9.9, 18.4, 1.4, 0.55, 0.75], [9.6, 22.4, 1, 0.5, 0.8], [10.2, 25.6, 1.3, 0.6, 0.8], [20.8, 9.4, 1.5, 0.5, 0.8], [19.8, -2.6, 1.7, 0.5, 0.8], [25.6, 0.9, 1.4, 0.5, 0.8],
  [-12.4, -10.6, 1.1, 0.8, 0.5], [-18.4, 3.6, 0.9, 0.7, 0.6], [-32.6, 1.4, 1.8, 0.8, 0.8], [-31.6, 13.4, 2.2, 0.8, 0.8], [-24.4, 18.6, 1.6, 0.6, 0.8], [-15.6, 23, 2.1, 0.6, 0.8], [-10.4, 29, 1.7, 0.6, 0.8], [-7.8, 25.4, 0.9, 0.7, 0.6],
];
// The great flat slab near the top of the hill, propped on two smaller blocks.
const SLAB = { x: 4.6, z: -74, wide: 3.4 };

// Adds the loose stones. `count` more lie at the foot of the walls and in the
// forest.
export function addStones(heap, random, rings, count) {
  for (const [pointX, pointZ, size, moss, tall] of STONES) {
    addStone(heap, [pointX, heightAt(pointX, pointZ) + size * tall * 0.18, pointZ], [size, size * tall, size * (0.8 + 0.4 * random())], random, rings, moss);
  }
  const foot = heightAt(SLAB.x, SLAB.z);
  addStone(heap, [SLAB.x, foot + 1.5, SLAB.z], [SLAB.wide, 0.7, SLAB.wide * 0.72], random, rings + 2, 0.62);
  addStone(heap, [SLAB.x - 1.5, foot + 0.4, SLAB.z + 0.4], [1.2, 1, 1.2], random, rings, 0.4);
  addStone(heap, [SLAB.x + 1.7, foot + 0.4, SLAB.z - 0.5], [1, 1, 1.3], random, rings, 0.4);
  const lines = WALLS.map(smoothLine);
  for (let index = 0; index < count; index += 1) {
    let pointX = (random() - 0.5) * 190;
    let pointZ = -30 + (random() - 0.5) * 190;
    if (index % 5 < 3) {
      const here = lines[index % lines.length](random());
      pointX = here[0] + (random() - 0.5) * 7;
      pointZ = here[1] + (random() - 0.5) * 7;
    }
    const height = heightAt(pointX, pointZ);
    if (height > -0.1 && height < 6) {
      const size = 0.4 + 1.5 * random() * random();
      addStone(heap, [pointX, height + size * 0.1, pointZ], [size * 1.2, size * 0.8, size], random, Math.max(4, rings - 2), 0.4 + 0.5 * random());
    }
  }
}
