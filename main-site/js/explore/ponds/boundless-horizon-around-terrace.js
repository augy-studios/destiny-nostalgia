// Explore: what lies behind you at the Boundless Horizon. First the terrace of
// big pale slabs with a round plinth at each side (09, 11), then a drop of 4 m
// with broken blocks, dark gaps full of Vex circuits and leaning beams (12, 13),
// a lawn with low walls, and past its broken edge the canyon: sheer walls of
// giant pale blocks with flat tops full of flowers (09, 10).

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { PALE, PLATING, surfaceCode } from "./sanctified-mind-around-look.js";
import { addBlock, frameAt } from "./sanctified-mind-around-shapes.js";
import { addField } from "./boundless-horizon-around-cliffs.js";

const FULL_TURN = Math.PI * 2;
// The pale concrete, and the same where moss and shade have been at it.
const CONCRETE = [0.94, 0.96, 0.8];
const WORN = [0.66, 0.72, 0.56];
// How low the lawn behind the terrace lies.
export const LAWN = -4.2;
// The terrace's far edge.
export const TERRACE_END = 13.6;

/* ------------------------------------------------------------------ */
/* The terrace                                                          */
/* ------------------------------------------------------------------ */

// Every stone here that one can rest on: [x, z, half width, half depth, top].
// `turn` is left out: they are close enough to square.
const floors = [];

// Lays one block with its top at `top` and remembers it as a floor.
function layBlock(THREE, heap, random, own) {
  const { x, z, wide, deep, top, high } = own;
  const settings = Object.assign({ turn: 0, leanX: 0, leanZ: 0, moss: 0.1, colour: CONCRETE, cuts: [3, 3, 3], wear: 0.16, taper: 1, surface: PALE, tile: 3.4 }, own);
  addBlock(THREE, heap, frameAt(THREE, x, top - high / 2, z, settings.turn, settings.leanX, settings.leanZ), {
    size: [wide, high, deep], cuts: settings.cuts, wear: settings.wear, taper: settings.taper, surface: settings.surface, moss: settings.moss, colour: settings.colour, tile: settings.tile, random, damage: settings.damage,
  });
  const cosine = Math.abs(Math.cos(settings.turn));
  const sine = Math.abs(Math.sin(settings.turn));
  floors.push([x, z, (wide * cosine + deep * sine) / 2, (deep * cosine + wide * sine) / 2, top]);
}

// The round plinth a statue kneels on, as wide as Fishing's: a drum with three
// worn steps. Its middle is at x, z and its foot under the milk.
function addPlinth(heap, x, z, foot, quality, moss) {
  const sides = countFor(quality, 40, 24, 12);
  const rings = [[2.62, foot], [2.6, 0.2], [2.52, 0.3], [2.28, 0.33], [2.24, 0.34], [2.2, 0.62], [2.08, 0.68], [1.72, 0.66], [1.7, 0.9], [1.6, 0.95], [0.01, 0.95]];
  let below = [];
  for (let ring = 0; ring < rings.length; ring += 1) {
    const line = [];
    for (let side = 0; side <= sides; side += 1) {
      const turn = ((side % sides) / sides) * FULL_TURN;
      const bite = smoothStep(0.62, 0.78, fractalNoise(Math.cos(turn) * 2.3 + ring * 0.1 + x, Math.sin(turn) * 2.3 + z, 911, 2));
      const reach = rings[ring][0] * (1 - 0.05 * bite) * (0.99 + 0.02 * fractalNoise((side % sides) * 0.9, ring, 917, 1));
      const y = rings[ring][1] - bite * 0.06 * Math.min(1, ring);
      const light = (0.66 + 0.5 * fractalNoise((side % sides) * 0.4, ring * 0.7, 919, 2)) * (0.7 + 0.3 * smoothStep(0, 0.6, y));
      line.push(heap.corner(x + Math.cos(turn) * reach, y, z + Math.sin(turn) * reach, CONCRETE.map((part) => { return part * light; }), [(side / sides) * 5, y / 3 + ring * 0.05, surfaceCode(PALE, moss * smoothStep(-0.4, 0.7, y)), 0]));
    }
    if (ring > 0) {
      for (let side = 0; side < sides; side += 1) {
        heap.quad(below[side], line[side], line[side + 1], below[side + 1]);
      }
    }
    below = line;
  }
  floors.push([x, z, 1.6, 1.6, 0.95]);
}

// Slabs, side beds, plinth, outer wall and what lies broken before it.
export function addTerrace(THREE, heap, random, quality) {
  floors.length = 0;
  const cut = countFor(quality, 6, 3, 2);
  // The pale middle: few very large slabs with one long joint and a cross joint.
  const slabs = [
    { x: -6.35, z: 4.5, wide: 12.5, deep: 6.1, top: 0.02 }, { x: 6.35, z: 4.4, wide: 12.5, deep: 5.9, top: 0 },
    { x: -6.5, z: 10.55, wide: 12.7, deep: 5.9, top: -0.03 }, { x: 6.2, z: 10.4, wide: 12.2, deep: 6, top: 0.05 },
  ];
  for (const slab of slabs) {
    layBlock(THREE, heap, random, Object.assign({ high: 4.6, cuts: [cut + 2, 3, cut], wear: 0.12, moss: 0.06 }, slab));
  }
  // What the joints open onto: dark packed earth, never the mist below.
  addBlock(THREE, heap, frameAt(THREE, 0, -2.3, 7.05, 0, 0, 0), { size: [26, 4, 13.4], cuts: 1, wear: 0, taper: 1, surface: PALE, moss: 0.5, colour: [0.24, 0.27, 0.2], tile: 3.4, random });
  // The sides lie a little higher, broken and grown over.
  const sides = [
    [-16, 4, 6.4, 5, 0.42, 0.6], [-15.6, 9.6, 5.6, 6, 0.3, 0.75], [-21.6, 5.4, 4.6, 7.2, 0.2, 0.95], [-20.8, 11.6, 4.2, 4.6, -0.5, 0.9],
    [15.9, 4.2, 6.4, 5.4, 0.46, 0.8], [15.4, 9.8, 5.6, 5.6, 0.34, 0.92], [21.4, 5, 4.4, 6.8, 0.1, 0.97], [20.4, 11.6, 4.4, 5, -0.7, 0.95],
  ];
  for (const [x, z, wide, deep, top, moss] of sides) {
    layBlock(THREE, heap, random, { x, z, wide, deep, top, high: 4.8, moss, wear: 0.34, turn: (random() - 0.5) * 0.05, cuts: [cut, 3, cut], colour: WORN });
  }
  // Stumps of walls on it (09): blocks as high as a chair or a table.
  for (const [x, z, wide, deep, top, turn] of [[-13.4, 12.2, 1.8, 1.4, 1.5, 0.1], [-18.4, 8.4, 2.2, 1.2, 1.2, 0.5], [13.2, 12, 2.2, 1.5, 1.3, -0.1], [18.6, 7.4, 1.5, 1.5, 1.4, 0.4], [12.9, 6.4, 1, 3.2, 0.9, 0], [-12.9, 5.4, 0.9, 2.6, 0.75, 0], [4.4, 12.6, 1.6, 0.9, 0.5, 0.3], [21, 2.4, 2, 1.4, 1.1, 0.8]]) {
    layBlock(THREE, heap, random, { x, z, wide, deep, top, high: top + 0.5, turn, moss: 0.72, wear: 0.24, colour: WORN, cuts: countFor(quality, 4, 3, 2) });
  }
  // Chips and rubble, thickest beside the plinths (11).
  for (let chip = 0; chip < countFor(quality, 90, 24, 8); chip += 1) {
    const side = Math.sign(random() - 0.5);
    const x = side * (12.6 - Math.pow(random(), 1.6) * 7);
    const z = 1.6 + random() * 11.4;
    const size = 0.07 + random() * random() * 0.34;
    addBlock(THREE, heap, frameAt(THREE, x, size * 0.28, z, random() * 6, random() * 0.4, random() * 0.4), { size: [size * 1.4, size * 0.7, size], cuts: 1, wear: size * 0.4, taper: 0.8, surface: PALE, moss: random() * 0.5, colour: WORN, tile: 1.5, random });
  }
  addPlinth(heap, LEFT_STATUE.x, LEFT_STATUE.z, -1.6, quality, 0.4);
  addOuterWall(THREE, heap, random, quality);
}

// Where the statue on the left kneels, and the overgrown one on the grass.
export const LEFT_STATUE = { x: -12.8, z: -9 };
export const MOSSY_STATUE = { x: 24.4, z: -4.6 };

// The terrace's far side: broken blocks before dark gaps of machine (12, 13).
function addOuterWall(THREE, heap, random, quality) {
  // The machine behind the gaps.
  for (const [x, wide] of [[-15, 9], [-4.2, 8], [6.6, 9], [16.8, 8]]) {
    addBlock(THREE, heap, frameAt(THREE, x, LAWN / 2 - 0.4, TERRACE_END - 0.05, 0, 0, 0), { size: [wide, 3.5, 0.7], cuts: [2, 2, 1], wear: 0.04, taper: 1, surface: PLATING, moss: 0, colour: [0.5, 0.72, 0.8], tile: 3.6, random });
  }
  // The blocks: thick and thin, some pushed out, some fallen.
  let x = -23.4;
  let number = 0;
  while (x < 23) {
    const wide = 1.7 + random() * 3.3;
    const isGap = number % 4 === 2;
    if (!isGap) {
      const tall = 3 + random() * 1.7;
      const top = LAWN + tall + 0.1;
      layBlock(THREE, heap, random, { x: x + wide / 2, z: TERRACE_END + 0.7 + random() * 0.7, wide, deep: 1.5 + random() * 0.9, top, high: tall + 0.9, turn: (random() - 0.5) * 0.16, leanX: (random() - 0.4) * 0.1, leanZ: (random() - 0.5) * 0.05, moss: 0.2 + random() * 0.5, wear: 0.26, cuts: countFor(quality, 5, 3, 2), damage: breakAt(random, wide) });
    } else {
      // A lintel over the gap.
      layBlock(THREE, heap, random, { x: x + wide / 2, z: TERRACE_END + 0.5, wide: wide + 0.6, deep: 1.4, top: -0.1, high: 0.9, turn: 0, moss: 0.7, wear: 0.2, cuts: [4, 3, 3] });
    }
    x += wide + 0.12;
    number += 1;
  }
  // What has fallen on the lawn, and the low walls that divide it.
  for (let fallen = 0; fallen < countFor(quality, 16, 11, 6); fallen += 1) {
    const size = 0.8 + random() * 1.8;
    const spotX = -26 + random() * 54;
    const spotZ = 17 + random() * random() * 16;
    layBlock(THREE, heap, random, { x: spotX, z: spotZ, wide: size * (1 + random()), deep: size, top: lawnHeightAt(spotX, spotZ) + size * 0.62, high: size * 1.1, turn: random() * 3, leanX: (random() - 0.5) * 0.5, leanZ: (random() - 0.5) * 0.5, moss: 0.55 + random() * 0.4, wear: 0.24, cuts: countFor(quality, 4, 3, 2), colour: WORN });
  }
  for (const [spotX, spotZ, wide, top, turn] of [[-10, 23.4, 13, 1, 0.03], [6.4, 24.4, 9, 1.3, -0.04], [17.6, 21, 7.6, 1.6, 1.5], [-22, 20.6, 8, 1.4, 1.62], [22, 28, 10, 1.1, 0.1]]) {
    layBlock(THREE, heap, random, { x: spotX, z: spotZ, wide, deep: 1.1, top: LAWN + top, high: 2.6, turn, moss: 0.8, wear: 0.24, cuts: [cutsFor(wide, quality), 4, 3], colour: WORN, damage: breakAt(random, wide) });
  }
  addBeams(THREE, heap, random, quality);
}

// How finely a wall as wide as this is cut.
function cutsFor(wide, quality) {
  return Math.round(wide * countFor(quality, 1.2, 0.7, 0.45)) + 3;
}

// Says how broken a stone is at a place: whole in its middle, crumbled along the
// top and at one end.
function breakAt(random, wide) {
  const seed = Math.floor(random() * 5000);
  return function damage(spot) {
    const top = smoothStep(0.2, 1.6, spot[1]);
    const end = smoothStep(wide * 0.2, wide * 0.55, spot[0]);
    return 0.1 + (0.3 * top + 0.34 * end) * (0.4 + 1.2 * fractalNoise(spot[0] * 0.7 + 20, spot[1] * 0.9 + 20, seed, 2));
  };
}

// The Vex's leaning beams: two tall thin ones, blue-grey, and one that has bent
// over between them (09, 12).
function addBeams(THREE, heap, random, quality) {
  const blue = [0.62, 0.95, 1.12];
  for (const beam of [{ x: 1.2, z: 25, long: 23, leanZ: 0.045, turn: 0.5 }, { x: -6.6, z: 25.6, long: 21, leanZ: -0.13, turn: 0.3 }, { x: -13.4, z: 18.4, long: 8.6, leanZ: -0.62, turn: 0.1 }]) {
    const frame = frameAt(THREE, beam.x, LAWN - 0.6, beam.z, beam.turn, 0.03, beam.leanZ);
    const pieces = Math.round(beam.long / 2.6);
    for (let piece = 0; piece < pieces; piece += 1) {
      // Thin plates, one over the other, with air between some of them.
      const wide = 0.72 - 0.34 * (piece / pieces) + (random() - 0.5) * 0.12;
      addBlock(THREE, heap, frameAt(THREE, (random() - 0.5) * 0.1, (piece + 0.5) * 2.6, 0, 0, 0, 0, frame), { size: [wide, 2.62, 0.1], cuts: 1, wear: 0, taper: 0.97, surface: PLATING, moss: 0, colour: blue, tile: 2.2, random, damage: () => { return 0.9; } });
    }
  }
  addRib(heap, quality);
}

// The bent one between them: a smooth curved rib, the ochre of old copper, with
// a seam every half metre (09).
function addRib(heap, quality) {
  const steps = countFor(quality, 22, 14, 8);
  const ochre = [1.15, 0.78, 0.44];
  let below = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const turn = 0.12 + share * 1.36;
    const out = 1 - 0.35 * share;
    const line = [];
    // Two corners at every edge, so that the edges stay sharp.
    for (const [across, up] of [[-0.5, 0], [0.5, 0], [0.5, 0], [0.5, 0.42], [0.5, 0.42], [-0.5, 0.42], [-0.5, 0.42], [-0.5, 0]]) {
      const reach = 8.2 + up * out;
      const light = 0.62 + 0.5 * fractalNoise(step * 1.7, across * 3 + up * 9, 947, 2);
      line.push(heap.corner(-6 + Math.sin(turn) * reach, LAWN - 1.6 + Math.cos(turn) * reach * 0.82, 23.4 + across * 0.95 * out + share * 1.6, ochre.map((part) => { return part * light; }), [across, share * 4, surfaceCode(PALE, 0.12), 0]));
    }
    for (let edge = 0; edge < 8 && step > 0; edge += 2) {
      heap.quad(below[edge], line[edge], line[edge + 1], below[edge + 1]);
    }
    below = line;
  }
}

/* ------------------------------------------------------------------ */
/* The lawn                                                             */
/* ------------------------------------------------------------------ */

// The height of the lawn under the terrace.
export function lawnHeightAt(x, z) {
  const rough = fractalNoise(x * 0.17 + 9, z * 0.17, 831, 3) - 0.5;
  const outward = Math.max(smoothStep(26, 42, z), smoothStep(30, 46, Math.abs(x)));
  return LAWN + rough * 1.1 - 1.6 * outward + 0.5 * smoothStep(20, 14, z);
}

// The lawn, down to its broken edge over the canyon. Returns its topAt.
export function addLawn(heap, quality) {
  return addField(heap, {
    box: [-40, 40, 13, 37], gap: countFor(quality, 1.6, 2.5, 5), heightAt: lawnHeightAt, tile: 8, lowest: -99, skirts: ["left", "right", "near"],
    mossAt: () => { return 0.98; },
    colourAt: () => { return [0.62, 0.72, 0.38]; },
  });
}

/* ------------------------------------------------------------------ */
/* The canyon                                                           */
/* ------------------------------------------------------------------ */

// The giant blocks across the canyon: the corners of each one's top in order,
// and how high that lies. The near ones follow 09,
// measured from where it was taken; the rest goes on as in 10.
const PLATEAUS = [
  { top: 5.4, corners: [[-6, 92], [-30, 240], [-120, 232], [-150, 130], [-57, 45]] },
  { top: 6, corners: [[-61, 41], [-76, 56], [-88, 46], [-71, 31]] },
  { top: 5, corners: [[-78, 26], [-106, 58], [-164, 124], [-214, 60], [-122, -14]] },
  { top: 6.6, corners: [[22, 86], [32, 150], [62, 196], [150, 196], [168, 118], [98, 70]] },
  { top: 10.6, corners: [[36, 92], [44, 140], [74, 176], [140, 168], [146, 118], [96, 82]] },
  { top: 5.8, corners: [[-24, 252], [-110, 330], [-90, 420], [20, 424], [112, 330], [66, 214]] },
  { top: 6.4, corners: [[108, 62], [130, 104], [222, 122], [236, 24], [150, -26]] },
  { top: 5, corners: [[-156, 140], [-130, 240], [-220, 380], [-384, 262], [-330, 110], [-224, 74]] },
  { top: 5.8, corners: [[-132, -20], [-224, 52], [-340, 90], [-390, -20], [-262, -96]] },
  { top: 5.6, corners: [[-120, 330], [-104, 430], [60, 620], [-210, 650], [-270, 450], [-216, 392]] },
  { top: 6.6, corners: [[122, 338], [40, 430], [90, 560], [380, 540], [420, 300], [200, 210]] },
];

// The corners in the order that makes the walls look outward.
function turnedRight(corners) {
  let area = 0;
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    area += corner[0] * next[1] - next[0] * corner[1];
  });
  if (area > 0) {
    return corners.slice().reverse();
  }
  return corners;
}

// Sheer walls and flat tops. The material knows this stone by the last part of
// its `surface` (see makeHorizonMaterial).
export function addCanyon(heap, quality) {
  const step = countFor(quality, 13, 25, 60);
  for (const plateau of PLATEAUS) {
    const { top } = plateau;
    const corners = turnedRight(plateau.corners);
    const mark = [0, 0, surfaceCode(PALE, 0), 10 + top];
    const white = [1, 1, 1];
    const rim = [];
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % corners.length];
      const long = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
      const pieces = Math.max(1, Math.round(long / step));
      const outX = -(next[1] - corner[1]) / long;
      const outZ = (next[0] - corner[0]) / long;
      for (let piece = 0; piece < pieces; piece += 1) {
        const share = piece / pieces;
        // Blocks that stand a little back or forward of their neighbours.
        let push = 0;
        if (piece > 0) {
          push = (fractalNoise(corner[0] + piece * 2.7, corner[1], 841, 1) - 0.5) * 4;
        }
        rim.push([corner[0] + (next[0] - corner[0]) * share + outX * push, corner[1] + (next[1] - corner[1]) * share + outZ * push]);
      }
    });
    let middleX = 0;
    let middleZ = 0;
    for (const spot of rim) {
      middleX += spot[0] / rim.length;
      middleZ += spot[1] / rim.length;
    }
    // Each piece of wall has corners of its own, so that its edges stay sharp.
    for (let index = 0; index < rim.length; index += 1) {
      const from = rim[index];
      const to = rim[(index + 1) % rim.length];
      const net = [[from, DOWN], [to, DOWN], [to, top], [from, top]].map((spot) => { return heap.corner(spot[0][0], spot[1], spot[0][1], white, mark); });
      heap.quad(net[0], net[1], net[2], net[3]);
    }
    let outer = rim.map((spot) => { return heap.corner(spot[0], top, spot[1], white, mark); });
    for (const share of [0.12, 0.5, 1]) {
      const inner = rim.map((spot) => {
        const x = spot[0] + (middleX - spot[0]) * share;
        const z = spot[1] + (middleZ - spot[1]) * share;
        return heap.corner(x, top + 0.9 * (fractalNoise(x * 0.05, z * 0.05, 853, 2) - 0.3), z, white, mark);
      });
      for (let index = 0; index < rim.length; index += 1) {
        const next = (index + 1) % rim.length;
        heap.quad(outer[index], outer[next], inner[next], inner[index]);
      }
      outer = inner;
    }
  }
}

// How deep the canyon's walls go down.
const DOWN = -46;

// How high the ground is at a place: a stone of the terrace, a plateau, or null.
export function stoneTopAt(x, z) {
  let best = null;
  for (const floor of floors) {
    if (Math.abs(x - floor[0]) < floor[2] && Math.abs(z - floor[1]) < floor[3] && (best === null || floor[4] > best)) {
      best = floor[4];
    }
  }
  if (best !== null) {
    return best;
  }
  for (const plateau of PLATEAUS) {
    if ((best === null || plateau.top > best) && isInsideCorners(plateau.corners, x, z)) {
      best = plateau.top + 0.2;
    }
  }
  return best;
}

// Whether a place lies inside the outline through `corners`.
function isInsideCorners(corners, x, z) {
  let isIn = false;
  for (let index = 0; index < corners.length; index += 1) {
    const from = corners[index];
    const to = corners[(index + 1) % corners.length];
    if ((from[1] > z) !== (to[1] > z) && x < from[0] + ((to[0] - from[0]) * (z - from[1])) / (to[1] - from[1])) {
      isIn = !isIn;
    }
  }
  return isIn;
}
