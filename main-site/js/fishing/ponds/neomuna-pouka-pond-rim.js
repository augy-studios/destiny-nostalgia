// Fishing: what lies round the water of the Pouka Pond (see ponds/neomuna-pouka-pond.js):
// the pale rim that runs round it in one long curve, the sunken seat on a tongue of it,
// the floor, the bowls that stand in the water and the glowing jars.

import { openPicture } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { layGrime } from "./neomuna-pouka-pond-room.js";
import { addBox, addRun, addSheet, addTurned, dimmed, inkOf, noLight, roundedPath, smoothPath } from "./neomuna-pouka-pond-shapes.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// How far out (z) the straight middle of the near rim meets the water.
const NEAR_EDGE = -6.5;
// The water's edge, walked from the wall on the left of the waterfall, round the near side
// and back to the wall on its right ([x, z]). You stand behind its straight middle.
const EDGE = [
  [-3.9, -26], [-4.1, -24], [-5.2, -22.9], [-7.5, -22.6], [-11.5, -22.4], [-14, -21.4], [-14.7, -19.4], [-14.8, -14], [-14.6, -7.6], [-13.6, -5.6], [-11.6, -5.0],
  [-10.2, -5.5], [-9.6, -6.9], [-9.5, -8.8], [-8.8, -10.1], [-7.4, -10.4], [-5.9, -10.0], [-5.3, -8.8], [-5.1, -7.2], [-4.4, -6.7], [-3.2, NEAR_EDGE], [-1, NEAR_EDGE], [2, NEAR_EDGE], [5.2, NEAR_EDGE],
  [6.6, -6.3], [7.6, -5.4], [8.6, -4.4], [10.2, -4.1], [12, -4.3], [13.4, -5.3], [14, -7.2], [14.2, -13], [14.1, -19.2], [13.3, -21.3], [11, -22.4], [7.5, -22.6], [5.2, -22.9], [4.1, -24], [3.9, -26],
];
// Where the middle of the seat is, and the bowls that stand in the water.
const SEAT = [-7.4, -8.1];
export const BOWLS = [[-4.0, -18.2], [4.2, -18.0]];
export const BOWL_RADIUS = 1.5;
// How high the flat of the rim is that a fish lies on, and the floor behind it.
const RIM_TOP = 0.13;
const FLOOR = 0.02;

// How high (metres) the ground is at a place in front of you, by how far that is behind the
// water's edge on the straight middle of the rim.
export function rimHeightAt(x, z) {
  const behind = z - NEAR_EDGE;
  if (behind < 0) {
    return 0;
  }
  if (behind < 1.72) {
    return RIM_TOP;
  }
  return FLOOR + 0.03;
}

/* ------------------------------------------------------------------ */
/* The rim                                                              */
/* ------------------------------------------------------------------ */

const PALE = [206, 197, 208];
const MAUVE = [178, 165, 181];
const DARK = [40, 36, 48];

// The rim's cross-section, from under the water outward: a pale channel, a dark groove, the
// broad mauve band with a line down it, and a rounded outer edge.
const RIM_SECTION = [
  { out: 0, up: -0.8, colour: [104, 128, 128] }, { out: 0, up: -0.17, colour: [92, 98, 100] }, { out: 0, up: 0.04, colour: PALE }, { out: 0.03, up: 0.085, colour: [216, 209, 218] },
  { out: 0.31, up: 0.085, colour: DARK }, { out: 0.33, up: 0.05, colour: [30, 27, 38] }, { out: 0.38, up: 0.05, colour: [96, 88, 102] }, { out: 0.4, up: 0.12, colour: [196, 186, 198] }, { out: 0.44, up: RIM_TOP, colour: MAUVE },
  { out: 1.18, up: RIM_TOP, colour: DARK }, { out: 1.2, up: 0.1, colour: DARK }, { out: 1.23, up: 0.1, colour: [198, 188, 200] }, { out: 1.25, up: RIM_TOP, colour: [174, 160, 176] },
  { out: 1.5, up: RIM_TOP, colour: [184, 171, 186] }, { out: 1.58, up: 0.1, colour: [116, 106, 120] }, { out: 1.6, up: 0.06, colour: [54, 48, 62] },
  { out: 1.64, up: 0.06, colour: [170, 157, 172] }, { out: 1.98, up: 0.06, colour: [150, 138, 153] }, { out: 2.04, up: 0.0 },
];

// Adds the rim. Marks and seams run across it, and grime lies in patches along it.
export function addRim(THREE, context, pile, tile) {
  const { quality, random } = context;
  const path = smoothPath(THREE, EDGE, countFor(quality, 420, 260, 140), false);
  addRun(pile, path, RIM_SECTION, function wearAt(along, out) {
    const stain = noiseAt(tile, along * 9, out * 50 + 40) * 0.6 + noiseAt(tile, along * 47, out * 130 + 90) * 0.4;
    // Splashed darker here and there, most by the water.
    const splashed = smoothStep(0.5, 0.72, noiseAt(tile, along * 3.1 + 30, 150)) * smoothStep(1.5, 0.3, out);
    return (0.66 + 0.5 * stain) * (1 - 0.26 * splashed);
  });
  // Joints between its stones, and small arrows pressed into the pale channel.
  let nextJoint = 1.4;
  let nextMark = 0.5;
  for (const step of path) {
    if (step.along > nextJoint) {
      nextJoint += 1.8 + random() * 1.1;
      addMark(pile, step, 0.44, 1.5, 0.018, RIM_TOP + 0.003, [66, 59, 72]);
      addMark(pile, step, 0.03, 0.31, 0.012, 0.088, [120, 112, 126]);
    }
    // Chips out of its edges, each a few dark flakes, and dirt that they gather.
    if (step.z > -12 && random() < countFor(quality, 0.3, 0.34, 0.2)) {
      const [edge, up] = [[0.03, 0.089], [0.44, RIM_TOP + 0.003], [1.17, RIM_TOP + 0.003], [1.26, RIM_TOP + 0.003], [1.49, RIM_TOP + 0.003]][Math.floor(random() * 5)];
      for (let flake = 0; flake < 2; flake += 1) {
        const tone = 0.7 + random() * 0.5;
        const from = edge + (random() - 0.5) * 0.03;
        addMark(pile, step, from, from + 0.012 + random() * 0.045, 0.012 + random() * 0.06, up + flake * 0.001, [112 * tone, 102 * tone, 118 * tone]);
      }
    }
    if (step.along > nextMark && step.z > -14) {
      nextMark += 0.5 + random() * 0.3;
      addMark(pile, step, 0.1, 0.17, 0.03, 0.089, [158, 150, 164]);
      addMark(pile, step, 0.19, 0.24, 0.05, 0.089, [172, 164, 177]);
    }
  }
}

// A thin flat mark across the rim at one step of its path.
function addMark(pile, step, from, to, half, up, colour) {
  addSheet(pile, 1, 1, function onMark(columnShare, rowShare) {
    const out = from + (to - from) * rowShare;
    const side = (columnShare * 2 - 1) * half;
    return { place: [step.x + step.outX * out - step.outZ * side, up, step.z + step.outZ * out + step.outX * side], spot: [columnShare * 0.1, rowShare], colour };
  });
}

// Places along the water's edge, for the fallen leaves: each `x`, `z` and the way out.
export function edgePlaces(THREE, count) {
  return smoothPath(THREE, EDGE, count, false);
}

/* ------------------------------------------------------------------ */
/* The floor                                                            */
/* ------------------------------------------------------------------ */

// How much of the room the floor's picture shows.
export const FLOOR_AREA = { left: -13, right: 13, back: -6.6, front: -1.8 };

// How far back (z) the floor reaches at `x`: to under the rim, wherever that runs.
export function floorBackAt(path, x) {
  let back = -6.5;
  if (x > -10 && x < -4.6) {
    return back;
  }
  for (const step of path) {
    if (step.outZ > 0.25 && step.z > -8 && Math.abs(step.x + step.outX * 1.5 - x) < 0.5) {
      back = Math.max(back, step.z + step.outZ * 1.5);
    }
  }
  if (Math.abs(x) > 13.8) {
    // Past the ends of the pond.
    back = Math.max(back, -4.4);
  }
  return back;
}

// The hard shadow that the tree behind you throws over the floor: bent boughs with round
// leaves on them.
function paintShadows(picture, random, scale) {
  // Drawn on a sheet of its own, so that it is no darker where boughs cross.
  const { left, right, back, front } = FLOOR_AREA;
  const shadow = openPicture(left, back, right, front, scale);
  const { pen } = shadow;
  pen.strokeStyle = "rgb(40, 35, 60)";
  pen.fillStyle = "rgb(40, 35, 60)";
  pen.lineCap = "round";
  // Grows one bough, with leaves toward its end.
  function growBough(x, z, turn, long, wide) {
    const nextX = x + Math.cos(turn) * long;
    const nextZ = z + Math.sin(turn) * long * 0.7;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x, z);
    pen.quadraticCurveTo(x + Math.cos(turn + 0.5) * long * 0.5, z + Math.sin(turn + 0.5) * long * 0.4, nextX, nextZ);
    pen.stroke();
    if (long < 0.34) {
      for (let leaf = 0; leaf < 5; leaf += 1) {
        pen.beginPath();
        pen.ellipse(nextX + (random() - 0.5) * 0.4, nextZ + (random() - 0.5) * 0.26, 0.03 + random() * 0.09, 0.02 + random() * 0.05, random() * 3, 0.3, 6.1);
        pen.fill();
      }
    }
    if (long > 0.2) {
      growBough(nextX, nextZ, turn - 0.2 - random() * 0.5, long * (0.66 + random() * 0.14), wide * 0.66);
      growBough(nextX, nextZ, turn + 0.2 + random() * 0.6, long * (0.6 + random() * 0.16), wide * 0.6);
    }
  }
  growBough(-3.4, -1.8, -1.0, 0.85, 0.12);
  growBough(3.9, -1.8, -2.3, 0.8, 0.1);
  picture.pen.save();
  picture.pen.globalAlpha = 0.55;
  picture.pen.drawImage(shadow.canvas, left, back, right - left, front - back);
  picture.pen.restore();
}

// Damp patches that dried in from their rims, dirt in the grooves, and chipped joints.
function layStains(pen, random) {
  const { left, right, back, front } = FLOOR_AREA;
  for (let patch = 0; patch < 34; patch += 1) {
    const middle = [left + random() * (right - left), back + 1.9 + random() * (front - back - 1.9)];
    const size = 0.1 + random() * random() * 0.5;
    pen.fillStyle = "rgba(46, 40, 60, " + (0.05 + random() * 0.1) + ")";
    for (let ring = 0; ring < 3; ring += 1) {
      pen.beginPath();
      const swing = random() * 6;
      for (let step = 0; step <= 24; step += 1) {
        const turn = (step / 24) * Math.PI * 2;
        const reach = size * (1 - ring * 0.12) * (0.8 + 0.16 * Math.sin(turn * 2 + swing) + 0.1 * Math.sin(turn * 5 + swing * 3));
        pen.lineTo(middle[0] + Math.cos(turn) * reach, middle[1] + Math.sin(turn) * reach * 0.7);
      }
      pen.fill();
    }
  }
  // Dirt gathers along both sides of the band of vents and in the joints of the step.
  for (let crumb = 0; crumb < 520; crumb += 1) {
    const spread = (random() - 0.5) * random() * 0.16;
    let spot = [left + random() * (right - left), [-4.4, -3.92][crumb % 2] + spread];
    if (crumb % 5 === 0) {
      spot = [[-2.9, -1, 1, 2.9][crumb % 4] + spread, -3.9 + random() * 2.1];
    }
    pen.fillStyle = "rgba(36, 30, 42, " + (0.1 + random() * 0.32) + ")";
    pen.beginPath();
    pen.ellipse(spot[0], spot[1], 0.01 + random() * 0.05, 0.006 + random() * 0.018, random() * 3, 0, 6.3);
    pen.fill();
  }
  for (let chip = 0; chip < 26; chip += 1) {
    const across = [-2.9, -1, 1, 2.9][chip % 4] + 0.02;
    const down = -3.9 + random() * 2.1;
    pen.fillStyle = "rgba(108, 100, 118, " + (0.4 + random() * 0.4) + ")";
    pen.beginPath();
    pen.moveTo(across, down);
    pen.lineTo(across + 0.02 + random() * 0.05, down + 0.02 + random() * 0.03);
    pen.lineTo(across + random() * 0.03, down + 0.05 + random() * 0.08);
    pen.fill();
  }
}

// Paints the floor just behind the rim, in metres: a dark blue ribbed mat, a white step
// let into the middle of it with long vents, and hard patches of daylight.
export function paintFloor(random, tile, scale) {
  const { left, right, back, front } = FLOOR_AREA;
  const picture = openPicture(left, back, right, front, scale);
  const { pen } = picture;
  pen.fillStyle = "rgb(50, 56, 88)";
  pen.fillRect(left, back, right - left, front - back);
  // The ribs of the mat, each a little worn.
  for (let across = left; across < right; across += 0.045) {
    const tone = 0.6 + random() * 0.9;
    pen.fillStyle = inkOf([58 * tone, 64 * tone, 102 * tone], 0.55);
    pen.fillRect(across, back, 0.022, front - back);
  }
  layGrime(pen, tile, [left, back, right, front], 0.4, 2.8, 25);
  // The white step.
  const step = [-2.9, 2.9];
  pen.fillStyle = "rgb(206, 201, 212)";
  pen.fillRect(step[0], back, step[1] - step[0], front - back);
  layGrime(pen, tile, [step[0], back, step[1], front], 0.12, 4.4, 66);
  for (const across of [-2.9, -1.0, 1.0, 2.9]) {
    pen.fillStyle = "rgb(92, 86, 102)";
    pen.fillRect(across - 0.02, back, 0.04, front - back);
    pen.fillStyle = "rgba(255, 255, 255, 0.5)";
    pen.fillRect(across + 0.02, back, 0.015, front - back);
  }
  for (const across of [-0.55, 0.55]) {
    pen.fillStyle = "rgb(44, 41, 54)";
    pen.beginPath();
    pen.roundRect(across - 0.11, -3.7, 0.22, 1.4, 0.04);
    pen.fill();
    for (let rib = 0; rib < 18; rib += 1) {
      pen.fillStyle = "rgba(150, 144, 162, 0.55)";
      pen.fillRect(across - 0.09, -3.66 + rib * 0.077, 0.18, 0.026);
    }
  }
  // Shade that the unseen frame of the room's opening throws across the daylight.
  pen.fillStyle = "rgba(40, 36, 62, 0.5)";
  for (const shade of [[[-8.4, -6.6], [-3.8, -6.6], [-1.9, -1.8], [-7, -1.8]], [[1.1, -6.6], [1.9, -6.6], [4.6, -1.8], [3.3, -1.8]], [[5.1, -6.6], [13, -6.6], [13, -1.8], [7.4, -1.8]]]) {
    pen.beginPath();
    for (const point of shade) {
      pen.lineTo(point[0] + (random() - 0.5) * 0.2, point[1]);
    }
    pen.closePath();
    pen.fill();
  }
  // A band of stone behind the rim, with short perforated vents let into it end to end.
  pen.fillStyle = "rgb(150, 140, 155)";
  pen.fillRect(left, -4.42, right - left, 0.5);
  layGrime(pen, tile, [left, -4.42, right, -3.92], 0.34, 1.7, 9);
  for (const down of [-4.42, -3.94]) {
    pen.fillStyle = "rgba(38, 33, 48, 0.85)";
    pen.fillRect(left, down, right - left, 0.025);
  }
  // The vents are of uneven length, and some places were never cut.
  let across = left;
  while (across < right) {
    const wide = 0.42 + random() * 0.56;
    const gap = 0.14 + random() * 0.2;
    if (random() < 0.16) {
      // A plain stone, with its joint.
      pen.fillStyle = "rgba(40, 35, 50, 0.7)";
      pen.fillRect(across + wide * 0.5, -4.4, 0.018, 0.46);
      across += wide + gap;
      continue;
    }
    pen.fillStyle = "rgba(210, 202, 216, 0.5)";
    pen.fillRect(across - 0.012, -4.282, wide + 0.024, 0.214);
    pen.fillStyle = "rgb(38, 35, 48)";
    pen.fillRect(across, -4.27, wide, 0.19);
    const holes = Math.round(wide / 0.034);
    for (let hole = 0; hole < holes * 2; hole += 1) {
      // Some of the holes are clogged with dust.
      pen.fillStyle = inkOf([132, 124, 142], 0.3 + random() * 0.4);
      pen.fillRect(across + 0.012 + (hole % holes) * 0.034, -4.25 + Math.floor(hole / holes) * 0.085, 0.014, 0.07);
    }
    across += wide + gap;
  }
  layStains(pen, random);
  paintShadows(picture, random, scale);
  // Scuffs from many boots, and dust along the joints.
  for (let scuff = 0; scuff < 170; scuff += 1) {
    const from = [left + random() * (right - left), back + random() * (front - back)];
    const turn = random() * 6.3;
    const long = 0.05 + random() * 0.34;
    pen.strokeStyle = "rgba(52, 44, 58, " + (0.05 + random() * 0.18) + ")";
    pen.lineWidth = 0.006 + random() * 0.03;
    pen.beginPath();
    pen.moveTo(from[0], from[1]);
    pen.quadraticCurveTo(from[0] + Math.cos(turn) * long * 0.5, from[1] + Math.sin(turn) * long * 0.5 + 0.02, from[0] + Math.cos(turn) * long, from[1] + Math.sin(turn) * long);
    pen.stroke();
  }
  for (let speck = 0; speck < 1400; speck += 1) {
    pen.fillStyle = "rgba(30, 26, 40, " + (0.1 + random() * 0.24) + ")";
    pen.fillRect(left + random() * (right - left), back + random() * (front - back), 0.006 + random() * 0.02, 0.006 + random() * 0.012);
  }
  return picture;
}

// The rest of the floor, dark wood and mats that lie in shade, all round the pond.
export function addDarkFloor(pile, tile, path) {
  const wood = [62, 52, 60];
  for (const area of [[-17, -14.9, -26, -4], [14.4, 17, -26, -4], [-17, 17, undefined, 2]]) {
    addSheet(pile, 34, 6, function onFloor(columnShare, rowShare) {
      const x = area[0] + (area[1] - area[0]) * columnShare;
      let back = area[2];
      if (back === undefined) {
        back = floorBackAt(path, x);
      }
      const z = back + (area[3] - back) * rowShare;
      return { place: [x, 0, z], spot: [x / 1.6, z / 0.5], colour: dimmed(wood, 0.6 + 0.6 * noiseAt(tile, x * 14, z * 14)) };
    });
  }
}

/* ------------------------------------------------------------------ */
/* The seat                                                             */
/* ------------------------------------------------------------------ */

// Fills the inside of a closed path at one height.
function addTop(pile, middle, path, inset, up, colour, tile) {
  addSheet(pile, path.length - 1, 3, function onTop(columnShare, rowShare) {
    const step = path[Math.round(columnShare * (path.length - 1))];
    const x = middle[0] + (step.x + step.outX * inset - middle[0]) * rowShare;
    const z = middle[1] + (step.z + step.outZ * inset - middle[1]) * rowShare;
    return { place: [x, up, z], spot: [x / 0.9, z / 0.9], colour: dimmed(colour, 0.8 + 0.4 * noiseAt(tile, x * 40, z * 40)) };
  });
}

// A plump square cushion lying at a `middle` ([x, y, z]), turned by `turn`. Each of its
// faces is `pieces` by `pieces` flat bits.
function addCushion(pile, pieces, middle, half, turn, colour) {
  for (const face of [1, -1]) {
    addSheet(pile, pieces, pieces, function onCushion(columnShare, rowShare) {
      const across = columnShare * 2 - 1;
      const along = rowShare * 2 - 1;
      const plump = Math.pow(Math.max(0, (1 - across * across) * (1 - along * along)), 0.42);
      // Its sides are drawn in between the corners.
      const x = across * half * (1 - 0.13 * (1 - along * along));
      const z = along * half * (1 - 0.13 * (1 - across * across));
      const weave = 0.93 + 0.1 * Math.sin(across * 34) * Math.sin(along * 34);
      return {
        place: [middle[0] + x * Math.cos(turn) - z * Math.sin(turn), middle[1] + face * plump * half * 0.3, middle[2] + x * Math.sin(turn) + z * Math.cos(turn)],
        spot: [columnShare, rowShare],
        colour: dimmed(colour, weave * (0.72 + 0.28 * plump)),
      };
    });
  }
}

// The stepped plinth on the tongue, the blue mat sunk in it, the cushions, and the low
// table with its copper pot and incense tray.
export function addSeat(THREE, context, pile, tile) {
  const path = roundedPath(THREE, SEAT, 1.62, 1.62, 0.85, countFor(context.quality, 88, 60, 36));
  const lit = [208, 199, 211];
  const flat = [186, 174, 188];
  const section = [
    { out: 0, up: 0.05, colour: [120, 110, 126] }, { out: 0, up: 0.2, colour: lit }, { out: -0.05, up: 0.25, colour: flat }, { out: -0.2, up: 0.25, colour: DARK }, { out: -0.21, up: 0.22, colour: [62, 56, 70] },
    { out: -0.23, up: 0.36, colour: lit }, { out: -0.28, up: 0.41, colour: flat }, { out: -0.44, up: 0.41, colour: DARK }, { out: -0.45, up: 0.38, colour: [62, 56, 70] },
    { out: -0.47, up: 0.52, colour: lit }, { out: -0.52, up: 0.57, colour: [206, 196, 208] }, { out: -0.76, up: 0.57, colour: [226, 219, 228] }, { out: -0.8, up: 0.55, colour: [104, 96, 116] }, { out: -0.8, up: 0.42 },
  ];
  addRun(pile, path, section, function wearAt(along, out) {
    return 0.8 + 0.3 * noiseAt(tile, along * 24, out * 90 + 200);
  });
  addTop(pile, SEAT, path, -0.8, 0.42, [48, 56, 98], tile);
  const pieces = countFor(context.quality, 9, 8, 5);
  addCushion(pile, pieces, [SEAT[0] - 0.36, 0.55, SEAT[1] + 0.3], 0.34, 0.5, [226, 150, 178]);
  addCushion(pile, pieces, [SEAT[0] + 0.06, 0.53, SEAT[1] + 0.44], 0.32, 0.1, [142, 138, 156]);
  addCushion(pile, pieces, [SEAT[0] + 0.46, 0.55, SEAT[1] + 0.26], 0.34, -0.42, [130, 196, 178]);
  // The table stands at the end toward the waterfall.
  const table = [SEAT[0] + 0.05, SEAT[1] - 0.62];
  addTurned(pile, [table[0], 0.42, table[1]], [[0.26, 0, [52, 48, 60]], [0.22, 0.3, [64, 59, 72]], [0.34, 0.44, [96, 88, 104]], [0.36, 0.48]], 16);
  const board = roundedPath(THREE, table, 0.6, 0.38, 0.12, 40);
  addRun(pile, board, [{ out: -0.14, up: 0.86, colour: [70, 64, 78] }, { out: 0, up: 0.92, colour: [176, 166, 180] }, { out: 0, up: 0.98, colour: [226, 220, 228] }, { out: -0.05, up: 1.0, colour: [198, 189, 202] }, { out: -0.1, up: 1.0 }]);
  addTop(pile, table, board, -0.1, 1.0, [190, 180, 196], tile);
  addTurned(pile, [table[0] - 0.36, 1.0, table[1]], [[0.07, 0, [92, 50, 34]], [0.13, 0.05, [178, 98, 64]], [0.15, 0.11, [206, 122, 82]], [0.12, 0.17, [150, 80, 54]], [0.07, 0.2, [84, 46, 34]], [0.09, 0.23, [226, 150, 108]], [0.05, 0.23, [40, 24, 22]], [0.01, 0.2]], 18);
  addBox(pile, [table[0] - 0.1, 1.0, table[1] - 0.16], [table[0] + 0.22, 1.05, table[1] + 0.14], [70, 50, 44]);
  addBox(pile, [table[0] - 0.07, 1.05, table[1] - 0.13], [table[0] + 0.19, 1.053, table[1] + 0.11], [36, 30, 34]);
}

/* ------------------------------------------------------------------ */
/* Bowls and jars                                                       */
/* ------------------------------------------------------------------ */

// The two low round bowls that stand in the water.
export function addBowls(context, pile) {
  for (const bowl of BOWLS) {
    addTurned(pile, [bowl[0], WATER_LEVEL, bowl[1]], [
      [BOWL_RADIUS - 0.06, -0.3, [84, 88, 104]], [BOWL_RADIUS - 0.03, 0.05, [112, 107, 128]], [BOWL_RADIUS, 0.12, [160, 151, 172]], [BOWL_RADIUS + 0.03, 0.44, [88, 82, 98]], [BOWL_RADIUS + 0.03, 0.47, [190, 181, 200]],
      [BOWL_RADIUS + 0.02, 0.56, [208, 199, 216]], [BOWL_RADIUS - 0.09, 0.57, [66, 58, 72]], [BOWL_RADIUS - 0.13, 0.46, [66, 44, 50]], [BOWL_RADIUS * 0.6, 0.5, [84, 48, 54]], [0.02, 0.54],
    ], countFor(context.quality, 60, 40, 26));
  }
}

// The yellow-green glowing jars on low glass tables beyond the right rim.
export function addJars(context, pile, glowing) {
  const sides = countFor(context.quality, 14, 12, 7);
  for (const jar of [[15.1, -19.6, 0.62], [15.5, -17.4, 0.8], [15.0, -15.9, 0.66], [15.6, -15.4, 0.86]]) {
    const [x, z, up] = jar;
    addTurned(pile, [x, 0, z], [[0.3, 0.02, [44, 46, 56]], [0.05, 0.06, [70, 74, 84]], [0.05, up - 0.05, [92, 98, 108]], [0.42, up - 0.03, [120, 130, 138]], [0.42, up, [94, 104, 112]], [0.02, up]], sides);
    addTurned(glowing, [x, up, z], [[0.11, 0, [58, 66, 34]], [0.15, 0.1, [112, 120, 40]], [0.16, 0.22, [236, 238, 120]], [0.15, 0.36, [176, 186, 58]], [0.11, 0.48, [84, 98, 40]], [0.05, 0.58, [52, 66, 36]], [0.08, 0.72, [70, 88, 44]], [0.02, 0.78]], sides, noLight);
  }
}
