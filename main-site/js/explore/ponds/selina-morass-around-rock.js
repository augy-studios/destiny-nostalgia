// Explore: the rock round the Selina Morass (see selina-morass-around.js): one
// wall in dark flat layers that runs from the ledge in the east by the south to
// the mossy cliff in the west, and loose stones at its foot and by the water.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { FALL, LEDGE, SOUTH, WEST, heightAt } from "./selina-morass-around-plan.js";
import { KIND } from "./selina-morass-around-look.js";
import { smoothLine } from "./selina-morass-around-solid.js";

// The whole wall as one line; its last places are the first of the next.
const WHOLE = [...LEDGE, ...SOUTH.slice(1), ...WEST.slice(1)].map((place) => { return [place[0], place[1], place[2], 0]; });

// A number from 0 to 1 for a block of rock.
function blockNumber(column, row, seed) {
  const mixed = Math.sin(column * 127.1 + row * 311.7 + seed * 74.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

// How far the rock stands out at a place on the wall: `along` it, `above` its
// foot, and how high the wall is.
function standOut(along, above, height, isOver) {
  const share = above / height;
  // Layers, each pushed out or in by a piece of its own.
  const tilt = above + 1.5 * (fractalNoise(along * 0.05 + 50, 3, 911, 2) - 0.5) + along * 0.035;
  const layer = Math.floor(tilt / 1.35);
  const inLayer = tilt / 1.35 - layer;
  const step = along / (3.4 + 3 * blockNumber(layer, 1, 7)) + blockNumber(layer, 2, 7) * 9;
  const block = Math.floor(step);
  const inBlock = step - block;
  const here = blockNumber(block, layer, 3);
  const next = blockNumber(block + 1, layer, 3);
  const pushed = here + (next - here) * smoothStep(0.82, 1, inBlock);
  // The edge of a layer is worn.
  const worn = 1 - 0.5 * (smoothStep(0.22, 0, inLayer) + smoothStep(0.78, 1, inLayer));
  let out = (pushed - 0.4) * 1.5 * worn;
  out += (fractalNoise(along * 0.09 + 20, above * 0.12 + 20, 919, 3) - 0.5) * 5.6;
  out += (fractalNoise(along * 0.5 + 20, above * 0.7 + 20, 929, 2) - 0.5) * 0.7;
  // Rubble at the foot, and the lip that hangs over.
  out += 1.6 * Math.pow(Math.max(0, 1 - share * 3.2), 1.5);
  if (isOver) {
    out += 3.1 * smoothStep(0.5, 0.86, share) - 1.3 * Math.exp(-Math.pow((share - 0.36) / 0.2, 2));
  } else {
    out += 0.9 * smoothStep(0.75, 1, share);
  }
  return out;
}

// Adds a stretch of the wall, from one share of the whole line to another. `cell`
// is how far apart its corners are.
export function addWall(heap, from, to, cell) {
  const lineAt = smoothLine(WHOLE);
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
    across.push({ x: here[0], z: here[1], height: here[2], outX: -(ahead[1] - back[1]) / long, outZ: (ahead[0] - back[0]) / long, along: wanted });
  }
  const tall = 15;
  const faceRows = Math.max(7, Math.ceil(tall / (cell * 0.9)));
  const topRows = Math.max(5, Math.round(9 / cell));
  heap.grid(faceRows + topRows + 1, across.length, KIND.rock, function wallCorner(row, column) {
    const here = across[column];
    // The ledge hangs over; so does the rock beside the fall.
    const isOver = here.x > 4 && here.z < 32;
    const foot = -1.2;
    const height = here.height - foot;
    let above = height;
    let out = 0;
    let level = here.height;
    let moss = 0.32;
    let open = 1;
    if (row <= faceRows) {
      const share = row / faceRows;
      above = height * share;
      out = standOut(here.along, above, height, isOver);
      level = foot + above;
      // It is darker under the lip and at the foot.
      open = 0.5 + 0.5 * smoothStep(0, 0.35, share);
      if (isOver) {
        open *= 1 - 0.6 * Math.exp(-Math.pow((share - 0.5) / 0.2, 2));
      }
      // The west side is hung with sheets of moss.
      if (here.x < -20) {
        moss = 0.62;
      }
      // Moss creeps over the edge.
      moss += 0.5 * smoothStep(0.86, 1, share);
    } else {
      const inward = (row - faceRows) / topRows;
      out = standOut(here.along, height, height, isOver) * (1 - inward) - 10.5 * inward;
      const edge = here.height + 0.5 * Math.sin(inward * Math.PI) + (fractalNoise(here.along * 0.27 + 9, inward * 2 + 9, 937, 3) - 0.5) * 2 * (1 - inward);
      const pointX = here.x + here.outX * out;
      const pointZ = here.z + here.outZ * out;
      // It lies on the land once that is up, then goes under it.
      level = edge + (heightAt(pointX, pointZ) + 0.22 - edge) * smoothStep(0.5, 0.7, inward) - 0.9 * smoothStep(0.72, 1, inward);
      moss = 0.85;
    }
    // The fall has worn a notch into the edge.
    const fromFall = Math.hypot(here.x - FALL.x, (here.z - FALL.z) * 0.4);
    if (level > FALL.top - 2 && fromFall < 3) {
      level -= (level - FALL.top + 0.25) * smoothStep(2.6, 0.9, fromFall);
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
    const up = (row / rings) * Math.PI * 0.94 + 0.03;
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

// Stones with a place of their own: x, z, size, how much moss. Those by the start
// lie where the scene of the story has them.
const STONES = [
  [6.4, -13.2, 1.5, 0.75], [7.9, -12.1, 1, 0.6], [5.6, -15.4, 0.8, 0.5], [9.4, -14.4, 1.2, 0.8], [6.9, -16.8, 0.6, 0.4],
  [-9.8, 2.4, 0.8, 0.7], [-8.4, 6.2, 1.4, 0.8], [3.9, 6.8, 0.7, 0.6], [12.9, 9.6, 1.7, 0.7], [14.6, 12, 1.2, 0.6], [-3.6, -8.4, 0.6, 0.6],
  [15.6, -12.6, 1.6, 0.5], [18.6, -13.8, 2.2, 0.55], [11.4, -34.4, 1.7, 0.4], [9, -37.6, 1.2, 0.4], [8.6, -52, 1.5, 0.4], [12.6, -58, 2, 0.5],
  [-30, 2, 1.8, 0.8], [-29.4, 12, 2.2, 0.8], [-27.4, 21, 1.6, 0.8], [-24, 30, 2.4, 0.8], [-13.6, 36, 2.1, 0.7], [-4.8, 40.6, 1.5, 0.6], [7, 40.2, 1.8, 0.6], [14.6, 34, 1.9, 0.6], [5.4, 36, 0.9, 0.7], [-2.6, 35.2, 0.8, 0.7],
];

// Adds the loose stones. `count` more lie at the foot of the wall and in the
// forest.
export function addStones(heap, random, rings, count) {
  for (const [pointX, pointZ, size, moss] of STONES) {
    addStone(heap, [pointX, heightAt(pointX, pointZ) + size * 0.12, pointZ], [size, size * 0.72, size * (0.8 + 0.4 * random())], random, rings, moss);
  }
  const lineAt = smoothLine(WHOLE);
  for (let index = 0; index < count; index += 1) {
    let pointX = (random() - 0.5) * 190;
    let pointZ = -30 + (random() - 0.5) * 190;
    if (index % 5 < 3) {
      const here = lineAt(random());
      pointX = here[0] * 0.9 + (random() - 0.5) * 5;
      pointZ = here[1] * 0.93 + (random() - 0.5) * 5;
    }
    const height = heightAt(pointX, pointZ);
    if (height > -0.1) {
      const size = 0.4 + 1.5 * random() * random();
      addStone(heap, [pointX, height + size * 0.1, pointZ], [size * 1.2, size * 0.8, size], random, Math.max(4, rings - 2), 0.4 + 0.5 * random());
    }
  }
}
