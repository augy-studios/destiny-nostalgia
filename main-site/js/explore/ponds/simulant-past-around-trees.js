// Explore: the trees of the Simulant Past, like giant fungus or lily pads.
//
// There are two kinds. A fat one has a trunk as thick as a hut under one wide crown. A
// split one has bare arms from near the ground that carry four to eight flat plates.
// The plates are dark red and ribbed underneath and full of holes, solid pink on top
// with a fringe of spines, and vines hang from their rims.

import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { CARDS } from "./simulant-past-around-paint.js";
import { CHANNEL_HALF, CYLINDERS, GREAT, LEDGES, TERRACES, awayFromChannel, insideTerrace, noiseAt, shoreDistance } from "./simulant-past-around-plan.js";

const FULL_TURN = Math.PI * 2;

// The trees one can come near: { x, z, kind, size (height of the crown in metres), wide
// (its half width), turn, base (metres over the ground, on a ledge) }.
export const TREES = [
  // The fat one on its knoll over the long pond (pictures 06 and 07), and its row.
  { x: 60, z: 26, kind: "fat", size: 14.5, wide: 15, turn: 0.4 },
  { x: 92, z: -40, kind: "split", size: 21, wide: 23, turn: 2.1 },
  { x: 56, z: -124, kind: "split", size: 22, wide: 25, turn: 0.2 },
  { x: 118, z: -96, kind: "split", size: 18, wide: 19, turn: 4 },
  // Behind the ponds (picture 01).
  { x: 19, z: -152, kind: "fat", size: 17, wide: 18, turn: 1.2 },
  { x: 34, z: -166, kind: "split", size: 15, wide: 17, turn: 5.2 },
  { x: -26, z: -196, kind: "split", size: 20, wide: 21, turn: 3 },
  { x: -92, z: -196, kind: "split", size: 21, wide: 20, turn: 1.4 },
  // On the left bank and under the ridge (pictures 02, 04 and 05).
  { x: -83, z: -43, kind: "split", size: 19, wide: 21, turn: 0.9 },
  { x: -132, z: 8, kind: "fat", size: 14, wide: 15, turn: 2.2 },
  { x: -121, z: -2, kind: "lean", size: 9, wide: 9, turn: 5.4 },
  { x: -170, z: 82, kind: "split", size: 18, wide: 19, turn: 0.3, isOnHill: true },
  // On the right, by the terraces (picture 08).
  { x: 108, z: 41, kind: "holed", size: 9.4, wide: 7, turn: 0.2 },
  { x: 90, z: 4, kind: "split", size: 13, wide: 14, turn: 1.8 },
  { x: 76, z: -9, kind: "lean", size: 12, wide: 11, turn: 2.6 },
  { x: 142, z: 32, kind: "lean", size: 12, wide: 10, turn: 0.6, base: 0 },
  { x: 176, z: 27, kind: "fat", size: 9, wide: 9, turn: 3.2 },
  // On the ledge over the water (picture 13), and the hill beside it.
  { x: 151, z: -104, kind: "umbrella", size: 14, wide: 14, turn: 1, base: LEDGES[0].top },
  { x: 201, z: -107, kind: "umbrella", size: 9, wide: 9, turn: 2, base: LEDGES[2].top },
  { x: 106, z: -168, kind: "split", size: 18, wide: 20, turn: 5.6 },
  // Over the channel (pictures 09, 11 and 16).
  { x: 188, z: 92, kind: "split", size: 15, wide: 19, turn: 2.4 },
  { x: 140, z: 128, kind: "split", size: 14, wide: 18, turn: 0.7 },
  // Behind the start: guesses in the same manner.
  { x: -48, z: 122, kind: "split", size: 18, wide: 20, turn: 4.4 },
  { x: 52, z: 162, kind: "fat", size: 15, wide: 16, turn: 5 },
  { x: -7, z: 176, kind: "lean", size: 11, wide: 11, turn: 1.1 },
  { x: -64, z: 40, kind: "holed", size: 5.6, wide: 5, turn: 2.8 },
];

// The colours of the growth on top: from deep rose to pink with some orange in it.
const PINKS = [[0.72, 0.5, 0.66], [0.8, 0.6, 0.7], [0.66, 0.42, 0.62], [0.84, 0.62, 0.56]];

/* ------------------------------------------------------------------ */
/* The parts of a tree                                                  */
/* ------------------------------------------------------------------ */

// Adds one plate of a crown. `plate`: { at [x, y, z] the middle of its underside, wide its
// half width, deep how far its rim lies over its middle (a funnel), tiltX, tiltZ (its slope),
// stretch, turn }. `detail`: { spokes, rings, tufts, vines }.
function addPlate(yard, random, plate, detail, pink) {
  const seed = plate.at[0] * 0.31 + plate.at[2] * 0.17 + plate.at[1];
  const { spokes, rings } = detail;
  const cosine = Math.cos(plate.turn);
  const sine = Math.sin(plate.turn);

  // How far out the plate goes toward an angle: it has lobes.
  function reachAt(angle) {
    const lobes = noiseAt(Math.cos(angle) * 1.5 + seed, Math.sin(angle) * 1.5 + 9) - 0.5;
    const small = noiseAt(Math.cos(angle) * 4.5 + seed, Math.sin(angle) * 4.5 + 33) - 0.5;
    return plate.wide * (0.94 + 0.62 * lobes + 0.26 * small);
  }

  // A place on the plate: `out` 0 to 1, and `over` metres above its underside.
  function placeAt(out, angle, over) {
    const reach = reachAt(angle) * out;
    const across = Math.cos(angle) * reach * plate.stretch;
    const along = Math.sin(angle) * reach / plate.stretch;
    const sideX = across * cosine - along * sine;
    const sideZ = across * sine + along * cosine;
    const wave = (noiseAt(sideX * 0.24 + seed, sideZ * 0.24 + 70) - 0.5) * plate.wide * 0.11 * smoothStep(0.2, 0.8, out);
    const lift = plate.deep * (1 - Math.pow(1 - out, 1.7)) + wave;
    return [plate.at[0] + sideX, plate.at[1] + lift + over + sideX * plate.tiltX + sideZ * plate.tiltZ, plate.at[2] + sideZ];
  }

  // Where on the painted crown a place lies.
  function shownAt(box, out, angle) {
    const share = Math.min(0.985, out * 0.97);
    const spin = angle + seed;
    return [box[0] + (box[2] - box[0]) * (0.5 + 0.5 * share * Math.cos(spin)), box[1] + (box[3] - box[1]) * (0.5 + 0.5 * share * Math.sin(spin)), 0];
  }

  const thick = plate.wide * 0.055 + 0.12;
  for (const side of [{ box: CARDS.web, over: 0, isTurned: true }, { box: CARDS.top, over: thick, isTurned: false }]) {
    yard.addSheet("cards", rings + 1, spokes + 1, {
      isRound: true,
      isTurned: side.isTurned,
      placeAt(row, column) {
        const out = 0.06 + 0.94 * (row / rings);
        const angle = ((column % spokes) / spokes) * FULL_TURN;
        // Both sides meet at the rim, which is rounded.
        const over = side.over * Math.sqrt(Math.max(0, 1 - Math.pow(out, 6))) * (1 + 0.8 * (1 - out));
        return placeAt(out, angle, over);
      },
      colourAt(row, column) {
        const out = row / rings;
        if (side.over === 0) {
          // Darker in the hollow by the trunk.
          const shade = 0.5 + 0.5 * out;
          return [shade, shade * 0.92, shade];
        }
        const patch = 0.78 + 0.4 * noiseAt(column * 0.9 + seed, row * 1.7);
        return [pink[0] * patch, pink[1] * patch, pink[2] * patch];
      },
      extraAt(row, column) {
        const out = 0.06 + 0.94 * (row / rings);
        return shownAt(side.box, out, (column / spokes) * FULL_TURN);
      },
    });
  }

  // The fringe: a band of spines that runs all along the rim and stands out and up from
  // it. The picture runs to and fro, so that it never shows a joint.
  const fringe = (0.34 + 0.05 * plate.wide) * detail.tuftSize;
  if (detail.hasFringe) {
    yard.addSheet("cards", 2, spokes + 1, {
      isTurned: false,
      placeAt(row, column) {
        const angle = ((column % spokes) / spokes) * FULL_TURN;
        const foot = placeAt(0.975, angle, thick * 0.12);
        if (row === 0) {
          return foot;
        }
        const tall = fringe * (0.75 + 0.6 * noiseAt((column % spokes) * 1.3 + seed, 51));
        const facing = angle + plate.turn;
        return [foot[0] + Math.cos(facing) * tall * 0.6, foot[1] + tall, foot[2] + Math.sin(facing) * tall * 0.6];
      },
      colourAt(row, column) {
        const tone = (0.86 + 0.3 * noiseAt((column % spokes) * 0.8 + seed, 77)) * (0.8 + 0.3 * row);
        return [pink[0] * tone, pink[1] * tone, pink[2] * tone];
      },
      extraAt(row, column) {
        let across = 0.17;
        if (column % 2 === 1) {
          across = 0.83;
        }
        return [CARDS.tuft[0] + (CARDS.tuft[2] - CARDS.tuft[0]) * across, CARDS.tuft[3] - 0.004 - (CARDS.tuft[3] - CARDS.tuft[1] - 0.008) * row, 0.05 * row];
      },
    });
  }
  // More tufts all over the top.
  for (let tuft = 0; tuft < detail.tufts; tuft += 1) {
    const out = 0.8 * Math.sqrt(random());
    const angle = random() * FULL_TURN;
    const foot = placeAt(out, angle, thick * Math.sqrt(1 - Math.pow(out, 6)) * 0.7);
    const wide = Math.min(4.4, plate.wide * (0.42 + 0.3 * random()) * detail.tuftSize);
    const facing = random() * FULL_TURN;
    const lean = 0.1;
    const tall = (0.3 + 0.045 * plate.wide) * (0.75 + 0.6 * random());
    const outX = Math.sin(facing) * lean * tall;
    const outZ = -Math.cos(facing) * lean * tall;
    const tone = 0.8 + 0.34 * random();
    yard.addCard(CARDS.tuft, [foot[0], foot[1] - tall * 0.12, foot[2]], [Math.cos(facing) * wide, 0, Math.sin(facing) * wide], [outX, tall, outZ], [pink[0] * tone, pink[1] * tone, pink[2] * tone], 0.05);
  }
  // Vines under it, most of them near the rim.
  for (let vine = 0; vine < detail.vines; vine += 1) {
    const angle = random() * FULL_TURN;
    const top = placeAt(0.45 + 0.52 * random(), angle, 0.05);
    const long = (1 + plate.wide * 0.16) * (0.6 + 0.8 * random());
    const wide = 0.9 + 1.3 * random();
    const facing = random() * FULL_TURN;
    const tone = 0.6 + 0.4 * random();
    yard.addCard(CARDS.vine, [top[0], top[1] - long, top[2]], [Math.cos(facing) * wide, 0, Math.sin(facing) * wide], [0, long, 0], [tone, tone, tone], 0.16, true);
  }
}

// The points of a bough that leaves the trunk steeply and bends out to a plate.
function boughTo(from, to, steps, bend) {
  const points = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const flat = Math.pow(share, 1.18);
    const up = Math.pow(share, 0.88);
    const wander = Math.sin(share * Math.PI) * bend;
    points.push([
      from[0] + (to[0] - from[0]) * flat + wander * (to[2] - from[2]) * 0.2,
      from[1] + (to[1] - from[1]) * up,
      from[2] + (to[2] - from[2]) * flat - wander * (to[0] - from[0]) * 0.2,
    ]);
  }
  return points;
}

// Radii along a bough: thick at the foot, thin in the middle, opening out under a plate.
function boughRadii(steps, foot, tip, flare) {
  const radii = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    radii.push((foot + (tip - foot) * Math.pow(share, 0.7)) * (1 + 0.5 * Math.pow(1 - share, 8)) + flare * Math.pow(share, 7));
  }
  return radii;
}

const BARK_LOW = [0.6, 0.62, 0.78];
const BARK_HIGH = [0.82, 0.4, 0.5];

/* ------------------------------------------------------------------ */
/* Whole trees                                                          */
/* ------------------------------------------------------------------ */

// Adds the tree of picture 08: a knotted trunk whose crown is a few thick loops with great
// holes in them, furred with red spines on top.
function addLoops(yard, random, tree, base, detail, pink) {
  const { size, wide } = tree;
  const fork = base + size * 0.42;
  const colours = { from: [0.62, 0.4, 0.42], to: [0.86, 0.36, 0.34], flutes: 0 };
  yard.addLimb([[tree.x, base - 0.8, tree.z], [tree.x, base + 0.1, tree.z], [tree.x + wide * 0.06, base + size * 0.17, tree.z], [tree.x - wide * 0.05, base + size * 0.3, tree.z], [tree.x, fork, tree.z], [tree.x, fork + size * 0.1, tree.z]], [wide * 0.36, wide * 0.27, wide * 0.17, wide * 0.21, wide * 0.17, wide * 0.1], detail.sides, { from: BARK_LOW, to: [0.7, 0.36, 0.36], flutes: 0.3 });
  const loops = 7;
  const steps = detail.steps * 2 + 2;
  for (let loop = 0; loop < loops; loop += 1) {
    // Six lie flat side by side like a broad leaf with holes, one stands up over them.
    let angle = tree.turn + (loop / 6) * FULL_TURN;
    let reach = 0.92 + 0.24 * noiseAt(loop * 5.3, 2.5);
    let rise = 0.2 + 0.12 * noiseAt(loop * 2.9, 8.5);
    let arch = 0.05;
    if (loop === 6) {
      angle = tree.turn + 0.4;
      reach = 0.62;
      rise = 0.42;
      arch = 0.26;
    }
    const points = [];
    const radii = [];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const round = share * FULL_TURN;
      // From the fork out along the underside, and back over the top.
      const out = wide * 0.5 * (1 - Math.cos(round)) * reach * (0.9 + 0.2 * noiseAt(loop * 3.1, share * 4));
      const aside = Math.sin(round) * wide * 0.36 * (1 - arch * 2.6);
      const lift = size * (rise * (1 - Math.cos(round)) * 0.5 - Math.sin(round) * arch + 0.06);
      points.push([tree.x + Math.cos(angle) * out - Math.sin(angle) * aside, fork + lift, tree.z + Math.sin(angle) * out + Math.cos(angle) * aside]);
      radii.push(wide * (0.05 + 0.03 * Math.abs(Math.cos(round * 0.5)) + 0.035 * noiseAt(loop * 7.7, share * 6)));
    }
    yard.addLimb(points, radii, detail.loopSides, colours);
    for (let tuft = 0; tuft < detail.plate.tufts * 0.7; tuft += 1) {
      const share = 0.3 + 0.68 * random();
      const place = points[Math.min(steps, Math.floor(share * steps))];
      const next = points[Math.min(steps, Math.floor(share * steps) + 1)];
      const along = random();
      const facing = random() * FULL_TURN;
      const tall = size * (0.07 + 0.07 * random());
      const half = wide * (0.1 + 0.08 * random());
      yard.addCard(CARDS.tuft, [place[0] + (next[0] - place[0]) * along, place[1] + (next[1] - place[1]) * along + wide * 0.03, place[2] + (next[2] - place[2]) * along], [Math.cos(facing) * half, 0, Math.sin(facing) * half], [0, tall, 0], [pink[0] * 1.3, pink[1] * 0.9, pink[2] * 0.6], 0.03);
    }
  }
}

// Adds one tree. `detail` says how fine it is made.
function addTree(yard, random, tree, ground, detail) {
  let base = ground;
  if (tree.base !== undefined && tree.base > 0) {
    base = tree.base;
  }
  yard.moveTo(tree.x, tree.z);
  const pink = PINKS[Math.floor(random() * PINKS.length)];
  const { size, wide } = tree;
  const steps = detail.steps;
  function limb(points, radii, flutes) {
    yard.addLimb(points, radii, detail.sides, { from: BARK_LOW, to: BARK_HIGH, flutes });
  }

  if (tree.kind === "holed") {
    addLoops(yard, random, tree, base, detail, pink);
    return;
  }
  if (tree.kind === "fat" || tree.kind === "umbrella") {
    let girth = wide * 0.19;
    if (tree.kind === "umbrella") {
      girth = wide * 0.075;
    }
    const neck = size * 0.6;
    const lean = (random() - 0.5) * size * 0.1;
    const points = [[tree.x, base - 1.2, tree.z], [tree.x, base + 0.15, tree.z], [tree.x + lean * 0.3, base + neck * 0.42, tree.z], [tree.x + lean, base + neck * 0.8, tree.z], [tree.x + lean, base + neck * 1.06, tree.z], [tree.x + lean, base + neck * 1.22, tree.z]];
    limb(points, [girth * 1.75, girth * 1.4, girth * 0.95, girth * 0.92, girth * 1.35, girth * 2.3], 0.2);
    // Arms fan out under the crown and carry it.
    const arms = detail.arms;
    for (let arm = 0; arm < arms; arm += 1) {
      const angle = (arm / arms) * FULL_TURN + tree.turn + (random() - 0.5) * 0.4;
      const out = wide * (0.62 + 0.2 * random());
      const from = [tree.x + lean + Math.cos(angle) * girth * 0.6, base + neck * 0.92, tree.z + Math.sin(angle) * girth * 0.6];
      const to = [tree.x + lean + Math.cos(angle) * out, base + size * 0.93, tree.z + Math.sin(angle) * out];
      limb(boughTo(from, to, steps, 0), boughRadii(steps, girth * 0.42, wide * 0.022, 0), 0);
    }
    addPlate(yard, random, { at: [tree.x + lean, base + neck * 1.1, tree.z], wide, deep: size * 0.36, tiltX: (random() - 0.5) * 0.09, tiltZ: (random() - 0.5) * 0.09, stretch: 1.08, turn: tree.turn }, detail.plate, pink);
    if (tree.kind === "fat") {
      // A second, smaller shelf at one side (picture 10).
      const angle = tree.turn + 1.9;
      const to = [tree.x + Math.cos(angle) * wide * 0.72, base + size * 0.56, tree.z + Math.sin(angle) * wide * 0.72];
      limb(boughTo([tree.x + Math.cos(angle) * girth * 0.5, base + neck * 0.6, tree.z + Math.sin(angle) * girth * 0.5], to, steps, 0.3), boughRadii(steps, girth * 0.36, wide * 0.03, wide * 0.05), 0);
      addPlate(yard, random, { at: to, wide: wide * 0.42, deep: size * 0.08, tiltX: Math.cos(angle) * 0.06, tiltZ: Math.sin(angle) * 0.06, stretch: 1.2, turn: angle }, detail.smallPlate, pink);
    }
    return;
  }

  if (tree.kind === "lean") {
    // One leaning trunk with two shelves (pictures 08 and 09).
    const angle = tree.turn;
    const to = [tree.x + Math.cos(angle) * wide * 0.7, base + size * 0.86, tree.z + Math.sin(angle) * wide * 0.7];
    const points = boughTo([tree.x, base - 0.8, tree.z], to, steps + 2, 0.4);
    limb(points, boughRadii(steps + 2, wide * 0.11, wide * 0.05, wide * 0.09), 0.2);
    addPlate(yard, random, { at: to, wide: wide * 0.92, deep: size * 0.13, tiltX: Math.cos(angle) * 0.05, tiltZ: Math.sin(angle) * 0.05, stretch: 1.15, turn: angle }, detail.plate, pink);
    const middle = points[Math.floor(points.length / 2)];
    const side = [middle[0] - Math.cos(angle + 0.5) * wide * 0.42, base + size * 0.6, middle[2] - Math.sin(angle + 0.5) * wide * 0.42];
    limb(boughTo(middle, side, steps, 0.2), boughRadii(steps, wide * 0.045, wide * 0.025, wide * 0.05), 0);
    addPlate(yard, random, { at: side, wide: wide * 0.44, deep: size * 0.07, tiltX: 0, tiltZ: 0.04, stretch: 1.1, turn: angle + 1 }, detail.smallPlate, pink);
    return;
  }

  // Split: a short thick foot, then arms that part low and part again.
  const fork = base + size * 0.13;
  limb([[tree.x, base - 1.2, tree.z], [tree.x, base + 0.1, tree.z], [tree.x, fork, tree.z], [tree.x, fork + size * 0.07, tree.z]], [wide * 0.13, wide * 0.1, wide * 0.082, wide * 0.05], 0.2);
  const arms = detail.boughs;
  for (let arm = 0; arm < arms; arm += 1) {
    const angle = tree.turn + (arm / arms) * FULL_TURN + (random() - 0.5) * 0.5;
    const isHigh = arm % 2 === 0;
    let out = wide * (0.56 + 0.16 * random());
    let high = size * (0.6 + 0.14 * random());
    let half = wide * (0.32 + 0.1 * random());
    if (isHigh) {
      out = wide * (0.32 + 0.2 * random());
      high = size * (0.86 + 0.1 * random());
      half = wide * (0.42 + 0.12 * random());
    }
    const to = [tree.x + Math.cos(angle) * out, base + high, tree.z + Math.sin(angle) * out];
    const points = boughTo([tree.x, fork - size * 0.02, tree.z], to, steps + 1, (random() - 0.5) * 0.9);
    limb(points, boughRadii(steps + 1, wide * 0.05, wide * 0.021, wide * 0.045), 0);
    let shape = detail.smallPlate;
    if (isHigh) {
      shape = detail.plate;
    }
    addPlate(yard, random, { at: to, wide: half, deep: size * 0.075, tiltX: Math.cos(angle) * 0.07, tiltZ: Math.sin(angle) * 0.07, stretch: 1.12 + 0.2 * random(), turn: angle }, shape, pink);
    if (detail.hasTwigs && arm % 2 === 1) {
      // A thin side arm with a small shelf of its own.
      const from = points[Math.floor(points.length * 0.55)];
      const twig = angle + 0.7 * Math.sign(random() - 0.5);
      const end = [from[0] + Math.cos(twig) * wide * 0.34, from[1] + size * 0.1, from[2] + Math.sin(twig) * wide * 0.34];
      limb(boughTo(from, end, 3, 0), boughRadii(3, wide * 0.022, wide * 0.012, wide * 0.03), 0);
      addPlate(yard, random, { at: end, wide: wide * 0.2, deep: size * 0.035, tiltX: 0, tiltZ: 0, stretch: 1.2, turn: twig }, detail.smallPlate, pink);
    }
  }
}

// How finely trees are made: near ones, and those out on the plain.
function detailsFor(quality) {
  return {
    near: {
      sides: countFor(quality, 10, 8, 5), loopSides: countFor(quality, 12, 9, 4), steps: countFor(quality, 6, 4, 3), arms: countFor(quality, 9, 7, 5), boughs: countFor(quality, 7, 6, 5), hasTwigs: quality !== "low",
      plate: { spokes: countFor(quality, 24, 17, 10), rings: countFor(quality, 4, 3, 2), hasFringe: true, tufts: countFor(quality, 22, 9, 0), vines: countFor(quality, 18, 9, 3), tuftSize: countFor(quality, 0.95, 1.1, 1.25) },
      smallPlate: { spokes: countFor(quality, 16, 11, 8), rings: countFor(quality, 3, 2, 1), hasFringe: true, tufts: countFor(quality, 8, 3, 0), vines: countFor(quality, 8, 4, 1), tuftSize: countFor(quality, 0.95, 1.1, 1.25) },
    },
    far: {
      sides: countFor(quality, 6, 5, 4), steps: 2, arms: 3, boughs: countFor(quality, 6, 5, 4), hasTwigs: false,
      plate: { spokes: countFor(quality, 12, 9, 7), rings: 2, hasFringe: quality === "high", tufts: 0, vines: 0, tuftSize: 1.5 },
      smallPlate: { spokes: countFor(quality, 9, 7, 5), rings: countFor(quality, 2, 1, 1), hasFringe: false, tufts: 0, vines: 0, tuftSize: 1.5 },
    },
  };
}

// Whether a far tree may stand at a place.
function isFreeForTree(pointX, pointZ) {
  if (shoreDistance(pointX, pointZ) < 8 || awayFromChannel(pointX, pointZ) < CHANNEL_HALF + 22 || insideTerrace(TERRACES[0], pointX, pointZ) > -14) {
    return false;
  }
  if (Math.hypot(pointX - GREAT.x, pointZ - GREAT.z) < 58) {
    return false;
  }
  for (const cylinder of CYLINDERS) {
    if (Math.hypot(pointX - cylinder.x, pointZ - cylinder.z) < cylinder.radius + 20) {
      return false;
    }
  }
  for (const tree of TREES) {
    if (Math.hypot(pointX - tree.x, pointZ - tree.z) < tree.wide + 20) {
      return false;
    }
  }
  return true;
}

// Adds all trees: those of the list, and many more out to the horizon (pictures 03, 11
// and 12). Puts the round shade of each crown on `shadows`: [x, z, half width, height].
export async function addTrees(yard, random, quality, ground, shadows, breathe) {
  const details = detailsFor(quality);
  for (const tree of TREES) {
    addTree(yard, random, tree, ground.heightAt(tree.x, tree.z), details.near);
    if (tree.base === undefined || tree.base === 0) {
      shadows.push([tree.x, tree.z, tree.wide, tree.size]);
    }
    await breathe();
  }
  const many = countFor(quality, 90, 34, 18);
  const placed = [];
  for (let attempt = 0; attempt < many * 30 && placed.length < many; attempt += 1) {
    const angle = random() * FULL_TURN;
    const out = 215 + 1150 * Math.pow(random(), 1.7);
    const pointX = 20 + Math.cos(angle) * out;
    const pointZ = -20 + Math.sin(angle) * out;
    if (!isFreeForTree(pointX, pointZ)) {
      continue;
    }
    const isCrowded = placed.some((other) => {
      return Math.hypot(other[0] - pointX, other[1] - pointZ) < 46;
    });
    if (isCrowded) {
      continue;
    }
    placed.push([pointX, pointZ]);
    let kind = "split";
    if (random() < 0.26) {
      kind = "fat";
    }
    const size = 14 + random() * 10;
    addTree(yard, random, { x: pointX, z: pointZ, kind, size, wide: size * (0.95 + random() * 0.25), turn: random() * 6 }, ground.heightAt(pointX, pointZ) - 0.4, details.far);
    await breathe();
  }
}
