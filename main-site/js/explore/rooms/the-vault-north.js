// Explore: the side of the sun disc in the Hall of Two Souls, after a video of the
// real place: broad whole steps of pale stone that spread to the left, with their
// right end buried in black growth; the disc over them with its spokes, studs and
// worn bronze ball; two smooth round planters one before the other, under a torn
// piece of pale wall; and one mass of boulders to the right of the steps.
import { add, around } from "../../play/the-vault-scene-shapes.js";
import { STEPS } from "./the-vault-ground.js";
import { buildBoulder, buildRubble, growBlack, hangRope, KINDS, plantGrass, some, steps } from "./the-vault-tools.js";

const STONE = { colour: [0.76, 0.73, 0.61], kind: KINDS.clean };
const PLANTER = { colour: [0.66, 0.635, 0.54], kind: KINDS.clean };
const TAN_ROCK = { colour: [0.30, 0.278, 0.205], kind: KINDS.boulder };
const FRAME = { colour: [0.40, 0.385, 0.31], kind: KINDS.veined };
const SPOKE = { colour: [0.60, 0.575, 0.47], kind: KINDS.veined };
const THIN = { colour: [0.09, 0.085, 0.065], kind: KINDS.bronze };
const BALL = { colour: [0.34, 0.325, 0.22], kind: KINDS.bronze };
const GRASS = [[0.095, 0.105, 0.055], [0.15, 0.165, 0.085], [0.06, 0.07, 0.038]];
const IVY = [[0.09, 0.105, 0.05], [0.16, 0.18, 0.08], [0.24, 0.26, 0.11]];

// The game's sun disc and how much larger the real one is: `before` is the
// height of its middle in the game, `height` where it is here.
export const DISC = { before: 8.6, height: 9.5, scale: 1.3, face: -28 };
const DISC_RADIUS = 5.5 * DISC.scale;

function buildSteps(shaper, { random, fine }) {
  const { count, left, right, bottom, top } = STEPS;
  const deep = (bottom - top) / count;
  const tall = 2.4 / count;
  for (let step = 0; step < count; step += 1) {
    const share = step / count;
    // The left ends lie one behind the other like the pieces of a wall.
    const from = left[0] + (left[1] - left[0]) * share - 0.35 + (random() - 0.5) * 0.5 + 0.25 * (step % 3);
    const to = right[0] + (right[1] - right[0]) * share + 0.6;
    const front = bottom - step * deep;
    const pieces = some(3, fine, 2);
    for (let piece = 0; piece < pieces; piece += 1) {
      // Long stones with a hair's breadth between them.
      const start = from + ((to - from) * piece) / pieces;
      const long = (to - from) / pieces;
      shaper.box([start + long / 2, tall * step, front - 0.65], [long - 0.022, tall - 0.012, 1.3], STONE);
    }
    shaper.box([(from + to) / 2, tall * step, front - 0.70], [to - from - 0.1, tall - 0.03, 1.3], FRAME);
  }
  shaper.box([0, 0, -26.86], [17, 2.4, 6.1], STONE);
  // Pieces that have come off the left end.
  buildRubble(shaper, Array.from({ length: some(16, fine, 6) }, (unused, index) => { return [left[0] - 0.6 + index * 0.33 + random() * 0.4, 0.02, bottom - 0.5 - index * 0.3 + random() * 0.8]; }), { look: STONE, random, size: 0.30 });
}

// What stands out on the disc: its frame with short spokes, thin rings, studs, the
// seam it opens along, and the ball with a sunburst of teeth.
function buildDisc(shaper, { fine, spots }) {
  const face = DISC.face + 0.02;
  const middle = [0, DISC.height, face];
  const at = (radius, turn, forward = 0) => { return [Math.sin(turn) * radius, DISC.height + Math.cos(turn) * radius, face + forward]; };
  shaper.band([0, DISC.height, face - 0.05], [0, 0, 1], DISC_RADIUS + 0.22, { wide: 0.50, deep: 0.62, steps: 90 }, FRAME);
  shaper.band([0, DISC.height, face + 0.02], [0, 0, 1], DISC_RADIUS - 0.06, { wide: 0.07, deep: 0.16, steps: 90 }, SPOKE);
  const spokes = some(96, fine, 40);
  for (let index = 0; index < spokes; index += 1) {
    const turn = (index / spokes) * Math.PI * 2;
    shaper.tube([at(DISC_RADIUS - 0.72, turn, 0.01), at(DISC_RADIUS - 0.10, turn, 0.01)], 0.028, SPOKE, { sides: 4 });
  }
  for (const [radius, wide] of [[DISC_RADIUS - 0.75, 0.05], [5.15, 0.035], [3.55, 0.035], [2.55, 0.045]]) {
    shaper.band(add(middle, [0, 0, 0.012]), [0, 0, 1], radius, { wide, deep: 0.05, steps: 72 }, THIN);
  }
  for (let index = 0; index < 4; index += 1) {
    const turn = Math.PI / 4 + (index * Math.PI) / 2;
    shaper.ball(at(5.15, turn, 0.04), [0.11, 0.11, 0.07], SPOKE, 1);
    spots.sparks.push({ at: at(5.15, turn, 0.14), size: 0.55, colour: [0.90, 0.98, 1.0] });
    shaper.tube([at(3.6, turn + 0.5, 0.01), at(5.1, turn + 0.5, 0.01)], 0.02, THIN, { sides: 4 });
  }
  // The ball, worn by hands.
  const ball = steps(0, Math.PI / 2, some(9, fine, 5)).map((rise) => {
    return steps(0, Math.PI * 2, some(40, fine, 18)).slice(0, -1).map((turn) => {
      return add(at((Math.cos(rise) + 0.001) * 1.56, turn), [0, 0, 0.10 + Math.sin(rise) * 0.80]);
    });
  });
  shaper.grid(ball, BALL, { isRound: true });
  shaper.band(add(middle, [0, 0, 0.09]), [0, 0, 1], 1.68, { wide: 0.16, deep: 0.26, steps: 60 }, FRAME);
  const teeth = some(44, fine, 26);
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const turn = (tooth / teeth) * Math.PI * 2;
    const half = (Math.PI / teeth) * 0.82;
    shaper.face([at(1.76, turn + half, 0.18), at(2.22, turn, 0.09), at(2.22, turn, 0.09), at(1.76, turn - half, 0.18)], THIN);
  }
}

// Two smooth drums of pale stone full of ferns.
function buildPlanters(shaper, tools) {
  const { fine, random, share, spots } = tools;
  const drum = (at, radius, tall) => {
    shaper.turned(at, [[radius + 0.02, 0], [radius + 0.02, 0.10], [radius - 0.02, 0.14], [radius, tall * 0.5], [radius, tall - 0.05], [radius - 0.04, tall], [radius - 0.16, tall], [radius - 0.20, tall - 0.05], [radius - 0.22, tall - 0.16], [0.02, tall - 0.08]], PLANTER, some(56, fine, 26));
  };
  const [big, small] = [[-13.8, 0, -15.85], [-10.7, 0, -18.0]];
  drum(big, 2.75, 1.9);
  drum(small, 1.8, 1.3);
  for (const [at, reach, height, count] of [[big, 2.3, 1.82, 120], [small, 1.45, 1.22, 60]]) {
    plantGrass([at[0], height, at[2]], { count: count * 0.7, reach, size: 0.62, greens: GRASS }, tools);
    // Fans that lean out over the edge.
    for (let index = 0; index < count * share; index += 1) {
      const turn = random() * 6.3;
      const far = reach * (0.55 + random() * 0.5);
      spots.leaves.push({ at: [at[0] + Math.sin(turn) * far, height + 0.10 + random() * 0.22, at[2] + Math.cos(turn) * far], size: 0.5 + random() * 0.45, turn: [-1.25 + random() * 0.7, turn, 0], colour: GRASS[index % 3], tile: 0 });
    }
  }
}

// The black growth on this side: between the planters and the steps from the
// wall down to the floor, over the right end of the steps and round the disc.
function growNorth(tools) {
  for (const [at, wide, tall, deep, count, size] of [
    [[-9.6, 1.0, -21.6], 1.7, 1.5, 1.6, 90, 1.5], [[-10.6, 4.2, -22.0], 2.0, 3.0, 1.2, 120, 2.1], [[-9.6, 8.6, -24.4], 3.0, 5.6, 1.0, 190, 2.5], [[-14.0, 10.4, -19.0], 4.0, 2.6, 1.2, 150, 2.6],
    [[6.9, 1.6, -21.6], 1.5, 1.6, 1.8, 110, 1.6], [[7.3, 4.2, -23.4], 1.6, 3.0, 1.2, 110, 2.0], [[10.4, 8.2, -22.8], 3.4, 5.8, 1.2, 210, 2.5], [[15.4, 11.4, -18.6], 3.6, 2.6, 1.2, 120, 2.6], [[5.5, 0.7, -19.0], 0.8, 0.6, 1.5, 60, 0.9], [[5.3, 2.4, -22.8], 0.9, 0.7, 0.9, 60, 1.1],
  ]) {
    growBlack(at, { wide, tall, deep, count, size }, tools);
  }
}

// Adds the north side to `shaper`; leaves, growth and lights go into `spots`.
export function buildNorth(shaper, tools) {
  const { random, fine } = tools;
  buildSteps(shaper, tools);
  buildDisc(shaper, tools);
  buildPlanters(shaper, tools);
  // One mass of three boulders grown together, with small stones at its foot.
  for (const [at, size, seed, coarse, lean] of [[[12.6, 2.6, -16.8], [2.9, 5.2, 2.4], 4.7, 0.80, 0.10], [[10.7, 0.9, -16.4], [2.3, 3.1, 1.9], 11.3, 0.85, 0.22], [[14.7, 2.6, -15.3], [2.0, 6.2, 2.0], 7.9, 0.75, 0]]) {
    buildBoulder(shaper, { at, size, look: TAN_ROCK, seed, coarse, deep: 0.42, lean, turn: 0.5, fine: Math.min(1.25, fine * 1.3) });
  }
  buildRubble(shaper, Array.from({ length: some(46, fine, 16) }, () => { return add(around(137 + random() * 26, 15.4 + random() * 2.2), [0, 0.02, 0]); }), { look: TAN_ROCK, random, size: 0.42 });
  growNorth(tools);
  for (const [degrees, radius, height, long] of [[-144.5, 22.9, 6.2, 2.0], [-147.5, 22.9, 6.2, 1.6]]) {
    hangRope(shaper, around(degrees, radius, height), long, tools, { greens: IVY });
  }
}
