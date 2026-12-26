// Explore: the white shard in the marsh of the Dark Forest (see dark-forest-around.js): a
// blunt tilted tooth of the Traveler, 13 m tall, with a hollow and crumbled ledges on the
// left of its broad face, a patch of deep pits right of the middle, and a heap of dark blue
// crystals at its foot.
//
// It is built in its own directions: `along` goes to the right as one sees it from the
// muddy bar, `out` toward the one who looks. The shader draws the pits from `along` and
// the height, which stand in the uv of its corners.

import { FRAGMENT, FRAGMENT_FACE, WATER } from "./dark-forest-around-plan.js";
import { addSkin } from "./dark-forest-around-stone.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

// Its outline from the bar, from the foot up: [share of its height, left, right], metres
// from its middle.
const SIDES = [
  [0, -5.3, 5.3], [0.1, -5.4, 5.05], [0.24, -5.3, 4.5], [0.39, -5.1, 4.2], [0.48, -5.3, 3.7], [0.62, -4.8, 3.3], [0.72, -4.2, 2.8], [0.8, -3.75, 2.55], [0.86, -3.3, 2.3], [0.92, -2.65, 2.0], [0.965, -2.25, 1.55], [1, -2.0, 0.7],
];
// Where it starts, under the mud.
const FOOT = WATER - 0.35;

// A place given by its own directions, in the world: [x, y, z].
function inWorld(along, height, out) {
  return [FRAGMENT.x + FRAGMENT_FACE[1] * along + FRAGMENT_FACE[0] * out, height, FRAGMENT.z - FRAGMENT_FACE[0] * along + FRAGMENT_FACE[1] * out];
}

// Its left and right edge at a share of its height, rounded between the rows.
function sidesAt(share) {
  let index = 1;
  while (index < SIDES.length - 1 && SIDES[index][0] < share) {
    index += 1;
  }
  const from = SIDES[index - 1];
  const to = SIDES[index];
  const part = smoothStep(from[0], to[0], share) * 0.35 + 0.65 * Math.max(0, Math.min(1, (share - from[0]) / (to[0] - from[0])));
  return [from[1] + (to[1] - from[1]) * part, from[2] + (to[2] - from[2]) * part];
}

// 1 in the middle of a round place of the face, going down to 0 at its edge. `ragged` makes
// the edge crumble.
function within(along, share, middle, size, ragged) {
  const away = Math.hypot((along - middle[0]) / size[0], (share - middle[1]) / size[1]);
  return smoothStep(1.1, 0.72, away + ragged);
}

// What the face is like at a place: how far it goes in (metres), how rough it is, how
// pitted and how dark, each 0 to 1.
function faceAt(along, share) {
  const crumbs = fractalNoise(along * 1.1 + 40, share * 13 + 7, 709, 3) - 0.5;
  // The big smooth hollow on the left, and the ledge that breaks off round it.
  const hollow = within(along, share, [-4.0, 0.5], [1.35, 0.2], crumbs * 0.55);
  const rim = within(along, share, [-3.5, 0.5], [2.1, 0.285], crumbs * 0.9) * (1 - hollow);
  // Two crumbled notches over it, and the broken seam that runs from there to the foot.
  const notches = Math.max(within(along, share, [-2.55, 0.82], [1.0, 0.042], crumbs * 1.3), within(along, share, [-3.2, 0.715], [1.15, 0.036], crumbs * 1.3));
  const seam = smoothStep(0.62, 0.1, Math.abs(along + 2.75 - 1.1 * smoothStep(0.62, 0.95, share) + crumbs * 1.7)) * smoothStep(0.05, 0.16, share) * smoothStep(0.97, 0.88, share);
  // The patch where pits run into each other, and a shallow crease low on the right.
  const lean = along - 1.35 + (share - 0.56) * 1.6;
  const patch = Math.hypot(lean / 1.15, (share - 0.55) / 0.235);
  const pitted = smoothStep(1.25, 0.35, patch + crumbs * 0.5) * (0.72 + 0.28 * smoothStep(0.26, 0.05, Math.abs(share - 0.46)));
  const crease = smoothStep(0.5, 0, Math.abs(along - 3.1 - (0.3 - share) * 5 + crumbs)) * smoothStep(0.06, 0.12, share) * smoothStep(0.34, 0.26, share);
  return {
    depth: 0.95 * hollow + 0.32 * rim * (0.6 + crumbs) + 0.7 * notches + 0.42 * seam * (0.7 + crumbs * 1.4) + 0.16 * pitted + 0.2 * crease,
    rough: Math.min(1, 0.95 * rim + notches + 0.85 * seam + 0.5 * crease + 0.35 * hollow),
    pitted,
    dark: Math.min(1, 0.95 * hollow + 0.75 * notches + 0.3 * seam),
  };
}

// Adds the shard. `fine` is how many rows it has.
export function addFragment(basket, fine) {
  const columns = Math.round(fine * 1.25);
  const caps = 4;
  const looks = [];
  addSkin(basket, fine + caps, columns, (row, column) => {
    const share = Math.min(1, row / fine);
    // Over the last row it closes: a flat worn top.
    const closing = Math.max(0, row - fine) / caps;
    const [left, right] = sidesAt(share);
    const middle = (left + right) / 2;
    const wide = ((right - left) / 2) * (1 - closing * 0.999);
    let deep = wide * (0.62 - 0.1 * share) + 0.25 * (1 - closing);
    // More corners on the broad front than behind.
    const even = (column / columns) * Math.PI * 2;
    const angle = even - 0.42 * Math.sin(even - Math.PI / 2 + Math.PI);
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const square = Math.pow(Math.pow(Math.abs(cosine), 2.5) + Math.pow(Math.abs(sine), 2.5), -1 / 2.5);
    const isFront = smoothStep(-0.1, 0.35, sine);
    let along = middle + cosine * square * wide;
    const look = faceAt(along, share);
    const seedX = cosine * 2.4 + 20;
    const seedZ = sine * 2.4 + 20;
    const swell = fractalNoise(seedX * 0.8, share * 4 + seedZ * 0.8, 701, 2) - 0.5;
    const chips = fractalNoise(seedX * 2.6, share * 17 + seedZ * 2.6, 703, 3) - 0.5;
    const behind = 1 - isFront;
    const isEdge = smoothStep(-0.72, -0.95, cosine * square);
    const rough = Math.max(look.rough * isFront, behind * 0.85, isEdge * 0.7);
    if (sine < 0) {
      deep *= 0.86;
    }
    let out = sine * square * deep * (1 + swell * 0.22);
    out -= look.depth * isFront;
    out += chips * rough * 0.62;
    along += (swell * 0.5 + chips * 0.85 * Math.max(isEdge, behind) + look.depth * 0.55 * isEdge) * (1 - closing);
    // It leans back a little as it goes up.
    out -= share * 0.7;
    const top = (fractalNoise(along * 0.9 + 5, out * 0.9 + 5, 705, 2) - 0.5) * 0.7 * smoothStep(0.9, 1, share) - 0.34 * smoothStep(0.6, 1.4, along + 0.7) * smoothStep(0.96, 1, share);
    const height = FOOT + share * (FRAGMENT.tall - FOOT + WATER) + top + 0.12 * closing;
    looks.push({ rough, pitted: Math.max(look.pitted * isFront, 0.42 * behind * smoothStep(0.1, 0.3, share)), dark: look.dark * isFront, along, height });
    return inWorld(along, height, out);
  }, (row, column) => {
    const look = looks[row * (columns + 1) + column];
    return { mark: [2, 255 * look.dark, 255 * look.rough, 255 * look.pitted], paint: [0.66, 0.76, 0.84], uv: [look.along, look.height] };
  }, true);
}

// How high the shard stands at a place, or -Infinity beside it.
export function fragmentTop(pointX, pointZ) {
  const offX = pointX - FRAGMENT.x;
  const offZ = pointZ - FRAGMENT.z;
  const along = offX * FRAGMENT_FACE[1] - offZ * FRAGMENT_FACE[0];
  const out = offX * FRAGMENT_FACE[0] + offZ * FRAGMENT_FACE[1];
  const away = Math.hypot((along + 0.2) / 5.5, (out + 0.3) / 3.7);
  if (away > 1) {
    return -Infinity;
  }
  return FRAGMENT.tall * Math.min(1, (1 - away) * 1.7);
}

// Where the crystals lie, as a place in the world: [x, y, z].
export const CRYSTALS = inWorld(-4.5, 0.2, 2.3);

// Adds the heap of crystals at its left foot: many small six-sided spikes that lean out of
// the middle, dark blue with nearly white edges.
export function addCrystals(basket, random, wanted) {
  for (let index = 0; index < wanted; index += 1) {
    const turn = random() * Math.PI * 2;
    const away = Math.pow(random(), 0.7);
    const along = -4.7 + Math.cos(turn) * away * 1.55;
    const out = 1.75 + Math.sin(turn) * away * 1.15 + 0.4 * random();
    const heap = 1.75 * (1 - away * away) * (0.4 + 0.6 * random());
    const long = (0.35 + 0.75 * random()) * (1.15 - 0.4 * away);
    const thick = long * (0.17 + 0.16 * random());
    const lean = [Math.cos(turn) * away * 0.8 + (random() - 0.5) * 0.9, 1, Math.sin(turn) * away * 0.8 + 0.3 + (random() - 0.5) * 0.9];
    const size = Math.hypot(lean[0], lean[1], lean[2]);
    const spin = random() * 1.05;
    const tone = 0.7 + 0.6 * random();
    addSkin(basket, 3, 6, (row, column) => {
      const rise = [-0.2, 0.62, 0.8, 1][row];
      const round = thick * [0.8, 1, 0.55, 0.03][row];
      const angle = (column / 6) * Math.PI * 2 + spin;
      return inWorld(along + lean[0] / size * rise * long + Math.cos(angle) * round, WATER + 0.25 + heap + rise * long * lean[1] / size, out + lean[2] / size * rise * long + Math.sin(angle) * round);
    }, (row, column) => { return { mark: [7, 0, 255, 0], paint: [0.012 * tone, 0.052 * tone, 0.21 * tone], uv: [column, row] }; }, true);
  }
}
