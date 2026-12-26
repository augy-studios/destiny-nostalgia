// Explore: the airlock of the Morning Star that opens under the station: a wide low
// chamber of brown-rose metal with a room before it, both with the same broad opening,
// and the white block they stand in, seen from outside.
import { AIRLOCK, ROOMS } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, WHITE, lampLook } from "./spacewalk-hull.js";
import { BLACK, RED_LAMP, WHITE_LAMP, buildClutter, buildDoorway } from "./spacewalk-parts.js";
import { GLOSS_WHITE, drawOut } from "./spacewalk-doors.js";

const BROWN = { colour: [0.35, 0.275, 0.265], kind: KINDS.gloss, open: 1 };
const DEEP_BROWN = { colour: [0.215, 0.165, 0.16], kind: KINDS.gloss, open: 1 };
const ROSY = { colour: [0.5, 0.37, 0.36], kind: KINDS.gloss, open: 1 };
const RED_PAINT = { colour: [0.6, 0.07, 0.06], kind: KINDS.boards, open: 1 };
// Both openings: half their width, and their height.
const WAY = { half: 2.8, high: 2.9 };

// Half of the wheel in the door, as thick arcs on a flat leaf.
function buildHalfWheel(welder, [x, y, z], sign, out) {
  const pieces = 5 + welder.detail * 5;
  for (const [inner, outer, deep] of [[0.62, 0.8, 0.07], [0.1, 0.34, 0.1]]) {
    const rows = [];
    for (let piece = 0; piece <= pieces; piece += 1) {
      const angle = (piece / pieces - 0.5) * Math.PI;
      rows.push([[inner, 0], [inner, deep], [outer, deep], [outer, 0]].map(([far, up]) => {
        return [x + sign * Math.cos(angle) * far, y + Math.sin(angle) * far, z + out * up];
      }));
    }
    welder.skin(rows, ROSY, { sharp: 0.9 });
  }
}

// One wide opening across z with its thick frame: blocks and clamps at both sides, the
// two halves of the door drawn back into the walls, and a beam over it with a dark
// slot and half of a hub.
function buildWay(welder, z) {
  const { left, right, floor, roof } = AIRLOCK;
  const middle = (left + right) / 2;
  const { half, high } = WAY;
  buildDoorway(welder, { middle: [middle, floor + high / 2 + 0.02], half: [half, high / 2], round: 0.42, z, deep: 0.9, frame: BROWN, wall: DEEP_BROWN, box: [left, right, floor, roof] });
  for (const out of [-1, 1]) {
    const face = z + out * 0.5;
    welder.box([middle, floor + high + 0.34, face], [half * 2 - 0.5, 0.26, 0.12], DEEP_BROWN);
    welder.box([middle, floor + high + 0.36, face + out * 0.08], [half * 2 - 1.1, 0.14, 0.04], BLACK);
    welder.turned([middle, floor + high + 0.36, face + out * 0.02], [0, 0, out], [[0, 0.36], [0.1, 0.34], [0.12, 0.14], [0.16, 0.12], [0.16, 0.01]], 12 + welder.detail * 8, BROWN);
    for (const sign of [-1, 1]) {
      const x = middle + sign * (half + 0.42);
      // The leaf in the wall, with its window's edge, half a wheel and red writing.
      welder.box([x, floor + high * 0.5, z + out * 0.28], [0.7, high * 0.94, 0.3], BROWN);
      buildHalfWheel(welder, [middle + sign * (half + 0.1), floor + 1.05, z + out * 0.44], sign, out);
      welder.box([x, floor + 2.35, z + out * 0.45], [0.42, 0.56, 0.05], BLACK);
      welder.box([x + sign * 0.2, floor + 1.95, z + out * 0.46], [0.1, 0.3, 0.05], RED_PAINT);
      welder.box([x + sign * 0.16, floor + 0.3, z + out * 0.45], [0.06, 0.06, 0.04], lampLook([1, 0.42, 0.14], 0.8));
      // The clamp that holds it.
      welder.box([middle + sign * (half + 0.02), floor + 1.62, z + out * 0.5], [0.34, 0.34, 0.24], ROSY);
      welder.box([middle + sign * (half - 0.04), floor + 1.5, z + out * 0.62], [0.12, 0.9, 0.08], DARK);
    }
  }
}

// The chamber and the room before it, from the cream room to the way out.
export function buildAirlock(welder) {
  const { left, right, floor, roof, front, inner, back } = AIRLOCK;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const long = back - front;
  // Dark plates down the middle between strips full of holes.
  welder.quad([left, floor - 0.06, back], [right, floor - 0.06, back], [right, floor - 0.06, front], [left, floor - 0.06, front], DEEP_BROWN);
  welder.quad([middle - 1.5, floor, back], [middle + 1.5, floor, back], [middle + 1.5, floor, front], [middle - 1.5, floor, front], { colour: [0.27, 0.22, 0.225], kind: KINDS.gloss, open: 1 }, [[0, 0], [3, 0], [3, long], [0, long]]);
  // In short pieces: long ones that run on under the camera lost a corner now and then.
  for (const [from, to] of [[back, 241], [241, 235.6], [235.6, 230.4], [230.4, front]]) {
    for (const sign of [-1, 1]) {
      welder.quad([middle + sign * 1.56, floor, from], [middle + sign * 2.8, floor, from], [middle + sign * 2.8, floor, to], [middle + sign * 1.56, floor, to], { colour: [0.34, 0.26, 0.26], kind: KINDS.vents, open: 1 }, [[back - from, 0], [back - from, 1.24], [back - to, 1.24], [back - to, 0]]);
    }
  }
  for (const sign of [-1, 1]) {
    const place = ([out, up]) => {
      return [middle + sign * out, floor + up];
    };
    // A white skirt, a brown wall with a soft bend, and a shoulder to the ceiling.
    const half = (right - left) / 2;
    const cuts = [back, 241, 235.6, 230.4, front];
    cuts.slice(1).forEach((to, index) => {
      const from = cuts[index];
      drawOut(welder, [[2.86, 0], [3.1, 0.12], [3.42, 0.62], [half - 0.08, 0.7]].map(place), from, to, { colour: [0.66, 0.56, 0.55], kind: KINDS.gloss, open: 1 });
      drawOut(welder, [[half - 0.08, 0.7], [half - 0.02, 1.4], [half - 0.14, 2.6], [half - 0.9, roof - floor - 0.12], [0, roof - floor]].map(place), from, to, BROWN, { sharp: 0.6 });
    });
    for (const z of [243.6, 240.4, 237.4, 232.6, 229.6]) {
      // Rounded ribs, and between them flat cases with small signs.
      welder.skin([z + 0.24, z + 0.12, z - 0.12, z - 0.24].map((edge, index) => {
        const thick = [0, 0.16, 0.16, 0][index];
        return [[half - 0.06 - thick, 0.66], [half - 0.02 - thick, 1.4], [half - 0.14 - thick, 2.6], [half - 0.9 - thick, roof - floor - 0.14 - thick * 0.7]].map(place).map(([x, y]) => {
          return [x, y, edge];
        });
      }), ROSY, { sharp: 0.7 });
      welder.box([middle + sign * (half - 0.1), floor + 1.7, z - 1.3], [0.2, 1.1, 1.3], DEEP_BROWN);
      welder.box([middle + sign * (half - 0.22), floor + 1.95, z - 1.1], [0.05, 0.3, 0.3], RED_PAINT);
      welder.box([middle + sign * (half - 0.22), floor + 1.4, z - 1.6], [0.05, 0.05, 0.05], lampLook([1, 0.5, 0.2], 0.9));
    }
    welder.pipe([[middle + sign * 2.7, roof - 0.28, back], [middle + sign * 2.7, roof - 0.28, front]], 0.08, FRAME, 6 + detail);
  }
  // Dim lamps in a slot beside the middle.
  for (const z of [240.6, 230.6]) {
    welder.box([middle + 1.7, roof - 0.1, z], [0.3, 0.1, 2.2], DARK);
    welder.box([middle + 1.7, roof - 0.17, z], [0.12, 0.05, 1.8], lampLook([1, 0.72, 0.68], 0.16));
  }
  buildWay(welder, inner);
  buildWay(welder, front + 0.4);
  // Pale rounded edges where the cream room begins, a little over the floor.
  buildDoorway(welder, { middle: [middle, floor + 1.72], half: [3.2, 1.7], round: 0.7, z: back - 0.12, deep: 0.5, frame: ROSY, wall: DEEP_BROWN, box: [left, right, floor, roof + 0.02] });
  buildClutter(welder, 8, 47, (along) => {
    return [left + 0.3, floor + 1.6, back - 2 - along * 8];
  }, "x", [DEEP_BROWN, BLACK]);
}

// The airlock and the cream room from outside: a white block with rounded edges, a
// rim round the way out, lamps.
export function buildShell(welder) {
  const { left, right, floor, front, back } = AIRLOCK;
  // How high the block outside is.
  const roof = 3.6;
  const { detail } = welder;
  const middle = (left + right) / 2;
  const shell = [[front - 0.3, 0.6], [front + 0.4, 0], [back, 0]].map(([z, less]) => {
    return [[left - 1.6 + less, floor - 0.7 + less], [right + 1.4 - less, floor - 0.7 + less], [right + 1.6 - less, roof + 1.4 - less], [right - 0.4 - less, roof + 3 - less], [left + 0.4 + less, roof + 3 - less], [left - 1.6 + less, roof + 1.4 - less]].map(([x, y]) => {
      return [x, y, z];
    });
  });
  welder.skin(shell, WHITE, { isRound: true, sharp: 0.8 });
  buildDoorway(welder, { middle: [middle, floor + WAY.high / 2], half: [WAY.half + 0.2, WAY.high / 2 + 0.16], round: 0.7, z: front - 0.32, deep: 0.5, frame: GLOSS_WHITE, wall: WHITE, box: [left - 1, right + 1, floor - 0.1, roof + 2.2] });
  welder.box([middle, roof + 1.6, front - 0.7], [3, 0.3, 0.3], WHITE_LAMP);
  for (const x of [left - 0.4, right + 0.3]) {
    welder.box([x, floor + 2.2, front - 0.6], [0.7, 1.6, 0.4], GREY);
    welder.box([x, floor + 2.6, front - 0.82], [0.4, 0.14, 0.06], RED_LAMP);
  }
  const [roomLeft, , roomFront, , , roomRoof] = ROOMS.cream;
  const outer = [roomFront + 1.4, roomFront + 0.4, back + 0.02, back - 1].map((z, index) => {
    let less = 0;
    if (index === 0 || index === 3) {
      less = 0.8;
    }
    return [[6.6, roomRoof + 2.4 - less], [roomLeft + 0.8 + less, roomRoof + 2.4 - less], [roomLeft - 0.8 + less, roomRoof + 0.8 - less], [roomLeft - 0.8 + less, floor - 0.9 + less], [6.6, floor - 0.9 + less]].map(([x, y]) => {
      return [x, y, z];
    });
  });
  // It has no side towards the hull, where the corridor comes in.
  welder.skin(outer, WHITE, { sharp: 0.8 });
  welder.quad(outer[0][3], outer[0][4], outer[0][0], outer[0][1], WHITE);
  welder.quad(outer[0][3], outer[0][1], outer[0][2], outer[0][3], WHITE);
  for (let z = 257; z > 228; z -= 5.8) {
    let x = left - 1.7;
    if (z > back) {
      x = roomLeft - 0.9;
    }
    welder.box([x, floor + 2.2, z], [0.5, 1.8, 2.6], GREY);
    welder.box([x - 0.26, floor + 2.6, z], [0.06, 0.2, 1.6], lampLook([0.34, 1, 0.84], 0.8));
    welder.pipe([[x, floor + 4, z + 2], [x - 0.1, floor + 4.4, z], [x, floor + 4, z - 2.6]], 0.16, FRAME, 6 + detail);
  }
}
