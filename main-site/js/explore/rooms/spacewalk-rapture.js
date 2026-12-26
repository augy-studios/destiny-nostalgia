// Explore: Rapture, the last hall of the Morning Star, over whose floor the station
// is held on its way: an orange floor between truss rails with a dark strip of glass
// down the middle, black servers on it, and the great cylinder with its golden belly
// overhead. Round it a deeper deck runs along lilac steel, and on the right stands
// the great window.
import { REACTOR } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { BLACK, BOARD, FLOORS, NET, RED_LAMP, WHITE_LAMP, buildCable, buildClutter, buildStairs, buildTank } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_GREY, GLOSS_ORANGE, GLOSS_WHITE, buildWheelDoor, closeEnd, drawOut } from "./spacewalk-doors.js";

const LILAC_STEEL = { colour: [0.5, 0.47, 0.6], kind: KINDS.steel, open: 1 };
const LILAC_WALL = { colour: [0.5, 0.47, 0.58], kind: KINDS.gloss, open: 1 };
const DIM = { colour: [0.27, 0.25, 0.34], kind: KINDS.hull, open: 1 };
const RAIL = { colour: [0.96, 0.62, 0.09], kind: KINDS.steel, open: 1 };
const GOLD = { colour: [1, 0.6, 0.14], kind: KINDS.gloss, open: 1 };
const PANE = { colour: [0.12, 0.13, 0.18], kind: KINDS.gloss, open: 1 };
// Half the width of the orange floor, and of the dark strip in it.
const EDGE = 6.9;
const STRIP = 2.3;

// The orange floor with the strip in it, whose near end is a half round.
function buildFloor(welder, long) {
  const { detail } = welder;
  const start = -8;
  const stop = -long + 9;
  const sheet = (corners) => {
    return corners.map(([x, , z]) => {
      return [x, -z];
    });
  };
  const plate = (corners, look) => {
    welder.quad(...corners, look, sheet(corners));
  };
  plate([[-EDGE, 0, 0], [EDGE, 0, 0], [EDGE, 0, start + STRIP], [-EDGE, 0, start + STRIP]], GLOSS_ORANGE);
  plate([[-EDGE, 0, stop], [EDGE, 0, stop], [EDGE, 0, -long], [-EDGE, 0, -long]], GLOSS_ORANGE);
  for (const sign of [-1, 1]) {
    plate([[sign * STRIP, 0, start], [sign * EDGE, 0, start], [sign * EDGE, 0, stop], [sign * STRIP, 0, stop]], GLOSS_ORANGE);
    // Round the head of the strip.
    const pieces = 5 + detail * 5;
    for (let piece = 0; piece < pieces; piece += 1) {
      const from = (piece / pieces) * Math.PI * 0.5;
      const to = ((piece + 1) / pieces) * Math.PI * 0.5;
      const inner = [from, to].map((angle) => {
        return [sign * Math.cos(angle) * STRIP, 0, start + Math.sin(angle) * STRIP];
      });
      const outer = [from, to].map((angle) => {
        const reach = 1 / Math.max(Math.sin(angle), 0.0001);
        const wide = Math.min(EDGE / STRIP, Math.cos(angle) * reach);
        const high = Math.min(1, (Math.tan(angle) * EDGE) / STRIP);
        return [sign * wide * STRIP, 0, start + high * STRIP];
      });
      plate([inner[0], outer[0], outer[1], inner[1]], GLOSS_ORANGE);
      if (outer[0][2] < start + STRIP - 0.001 && outer[1][2] > start + STRIP - 0.001) {
        plate([outer[0], [sign * EDGE, 0, start + STRIP], outer[1], outer[1]], GLOSS_ORANGE);
      }
      for (const [low, top] of [[-0.24, 0]]) {
        welder.quad([inner[0][0], low, inner[0][2]], [inner[1][0], low, inner[1][2]], [inner[1][0], top, inner[1][2]], [inner[0][0], top, inner[0][2]], BLACK);
      }
      plate([[0, -0.2, start], [inner[0][0], -0.2, inner[0][2]], [inner[1][0], -0.2, inner[1][2]], [inner[1][0] * 0.5, -0.2, (inner[1][2] + start) / 2]], PANE);
    }
    welder.quad([sign * STRIP, -0.24, start], [sign * STRIP, -0.24, stop], [sign * STRIP, 0, stop], [sign * STRIP, 0, start], BLACK);
    // A thin bright line beside the strip, and a small lamp at its head.
    welder.box([sign * (STRIP + 0.4), 0.012, (start + stop) / 2], [0.05, 0.02, start - stop - 2], lampLook([1, 0.72, 0.4], 0.5), "bottom");
    welder.box([sign * (STRIP + 0.14), 0.03, start - 0.2], [0.12, 0.05, 0.3], lampLook([1, 0.96, 0.9], 1));
  }
  // The strip: glass in fields between bands of slots, red works under some of them.
  let z = start;
  let index = 0;
  while (z > stop + 0.1) {
    const end = Math.max(z - 4.4, stop);
    welder.quad([-STRIP, -0.2, z], [STRIP, -0.2, z], [STRIP, -0.2, end], [-STRIP, -0.2, end], PANE, [[0, 0], [4.6, 0], [4.6, z - end], [0, z - end]]);
    if (z - end > 2) {
      welder.quad([-STRIP, -0.12, end + 1.1], [STRIP, -0.12, end + 1.1], [STRIP, -0.12, end], [-STRIP, -0.12, end], { colour: [0.24, 0.22, 0.24], kind: KINDS.vents, open: 1 }, [[0, 0.32], [4.6, 0.32], [4.6, 1.8], [0, 1.8]]);
      for (const x of [-1.5, 1.5]) {
        welder.box([x, -0.17, z - 1.7], [0.08, 0.05, 2.6], GLOSS_GREY, "bottom");
      }
      welder.box([0, -0.16, z - 0.5], [3, 0.05, 0.08], GLOSS_GREY, "bottom");
      if (index % 2 === 1) {
        for (const x of [-0.5, 0, 0.5]) {
          welder.box([x, -0.16, z - 1.8], [0.3, 0.05, 1.5], lampLook([1, 0.16, 0.08], 0.34), "bottom");
        }
      }
    }
    z = end;
    index += 1;
  }
}

// Both sides of the orange floor: near the door walls that rise from it in a round
// bend and end in a rounded edge, further on a gutter and a truss rail.
function buildFlanks(welder, long) {
  const { detail } = welder;
  for (const sign of [-1, 1]) {
    const wall = [[EDGE, 0], [EDGE + 0.7, 0.16], [EDGE + 1.3, 0.7], [EDGE + 1.7, 1.6], [EDGE + 2.1, 3.4], [EDGE + 1.7, 4.4], [EDGE + 0.3, 5]].map(([x, y]) => {
      return [sign * x, y];
    });
    const outer = wall.map(([x, y]) => {
      return [x + sign * 0.5, y + 0.1];
    });
    drawOut(welder, wall, 0, -12.4, GLOSS_ORANGE, { sharp: 0.5 });
    drawOut(welder, outer, 0, -12.4, GLOSS_ORANGE, { sharp: 0.5 });
    // Its far edge swings back with a thick rounded rim, so that it reads as a frame.
    welder.skin([[-12.4, 0, 0], [-13, 0.05, 0.25], [-12.4, 0.5, 0.5]].map(([z, , share]) => {
      return wall.map(([x, y], index) => {
        return [x + (outer[index][0] - x) * share * 2, y + (outer[index][1] - y) * share * 2, z];
      });
    }), RAIL, { sharp: 0.4 });
    // A dark groove with little lamps along the wall.
    welder.box([sign * (EDGE + 1.86), 2.3, -6], [0.14, 0.24, 10], BLACK);
    welder.box([sign * (EDGE + 1.8), 2.3, -5], [0.1, 0.08, 1.8], lampLook([1, 0.8, 0.5], 0.8));
    // The slope beyond it, up to the edge of the deck.
    const slope = [[EDGE, 0], [EDGE + 0.9, 0.06], [EDGE + 1, -0.2], [EDGE + 1.7, -0.2], [EDGE + 1.8, 0.1], [EDGE + 2.8, 0.7], [EDGE + 3, 0.62], [EDGE + 3, -1.6]].map(([x, y]) => {
      return [sign * x, y];
    });
    drawOut(welder, slope, -12.8, -long, GLOSS_ORANGE, {
      lookAt(row, column) {
        if (column === 1 || column === 2 || column === 3) {
          return BLACK;
        }
        if (column === 6) {
          return DIM;
        }
        return GLOSS_ORANGE;
      },
    });
    for (let z = -14; z > -long + 3; z -= 5) {
      welder.quad([sign * (EDGE + 0.95), -0.02, z], [sign * (EDGE + 1.75), -0.02, z], [sign * (EDGE + 1.75), -0.02, z - 3.4], [sign * (EDGE + 0.95), -0.02, z - 3.4], { colour: [0.42, 0.4, 0.5], kind: KINDS.slots, open: 1 }, [[0, 0], [0, 0.8], [3.4, 0.8], [3.4, 0]]);
    }
    // The rail: a yellow girder with slanted struts.
    const x = sign * (EDGE + 2.9);
    welder.bar([x, 1.5, -12.8], [x, 1.5, -long], 0.2, 0.26, RAIL, { hasEnds: true });
    welder.bar([x, 0.76, -12.8], [x, 0.76, -long], 0.2, 0.16, RAIL, { hasEnds: true });
    const step = [4, 2.4, 1.7][detail];
    let isUp = true;
    for (let z = -12.9; z > -long + step; z -= step) {
      let [low, top] = [0.78, 1.46];
      if (isUp) {
        [low, top] = [top, low];
      }
      welder.bar([x, low, z], [x, top, z - step], 0.14, 0.14, RAIL);
      isUp = !isUp;
    }
  }
}

// A server: a black block on a broad plinth, its faces full of bright lines.
function buildServer(welder, x, z) {
  const deep = -Math.sign(x) * 0.12;
  welder.within([x, 0, z], [Math.cos(deep), 0, Math.sin(deep)], [0, 1, 0], [-Math.sin(deep), 0, Math.cos(deep)], () => {
    welder.box([0, 0.2, 0], [2.7, 0.4, 1.9], BLACK, "bottom");
    welder.box([0, 0.55, -0.1], [2.3, 0.34, 1.5], GLOSS_BLACK, "bottom");
    welder.box([0, 1.7, -0.2], [1.8, 2.1, 0.9], BLACK, "bottom");
    for (const [face, sign] of [[0.27, 1], [-0.67, -1]]) {
      welder.quad([-sign * 0.8, 0.8, face], [sign * 0.8, 0.8, face], [sign * 0.8, 2.6, face], [-sign * 0.8, 2.6, face], BOARD);
    }
    welder.box([0, 2.78, -0.2], [1.9, 0.1, 1], FRAME);
    for (const side of [-1.1, 1.1]) {
      welder.box([side, 0.5, 0.7], [0.5, 0.3, 0.4], BLACK);
    }
  });
}

// The great cylinder over the axis: a golden, rounded front with a band of glass
// above, dark hoops round its orange body, and lamps under its belly.
function buildGreatCylinder(welder, long) {
  const { detail } = welder;
  const sides = [22, 36, 60][detail];
  const at = (z) => {
    return [0, 10, z];
  };
  const radius = 4;
  welder.turned(at(-14), [0, 0, -1], [[0.3, 0.02], [0.3, 1.5], [0, 1.6], [0, 2.1], [0.35, 2.16], [0.4, 2.7], [0.7, 3.1], [1.4, 3.66], [1.8, radius]], sides, GOLD, { sharp: 0.7 });
  welder.turned(at(-15.8), [0, 0, -1], [[0, radius], [0.1, radius + 0.2], [0.7, radius + 0.2], [0.8, radius]], sides, FRAME);
  welder.turned(at(-16.6), [0, 0, -1], [[0, radius], [6, radius]], sides, GOLD);
  welder.turned(at(-22.6), [0, 0, -1], [[0, radius], [0.1, radius + 0.24], [2, radius + 0.24], [2.1, radius]], sides, { colour: [0.12, 0.11, 0.13], kind: KINDS.ribs, open: 1 });
  welder.turned(at(-24.7), [0, 0, -1], [[0, radius], [long - 31, radius], [long - 30, radius - 1.2], [long - 29.9, 0.05]], sides, GLOSS_ORANGE);
  // The window in its brow, with a white hatch.
  welder.within([0, 12.6, -15.3], [1, 0, 0], [0, 0.78, 0.62], [0, -0.62, 0.78], () => {
    welder.box([0, 0, 0], [2.4, 1.6, 0.5], GLOSS_BLACK);
    welder.box([0, 0, 0.27], [1.7, 1, 0.06], lampLook([0.62, 0.7, 1], 0.36));
  });
  // The lamps under it, in a sunk case, and the straps that hold it.
  welder.box([0, 6.02, -16.3], [1.5, 0.2, 1.2], GOLD);
  for (const [x, z] of [[-0.4, -16.3], [0.4, -16.3], [0, -20], [0, -27]]) {
    welder.box([x, 5.9, z], [0.34, 0.12, 0.5], lampLook([1, 0.82, 0.5], 1.25));
  }
  for (const z of [-18, -26, -34]) {
    for (const sign of [-1, 1]) {
      welder.bar([sign * 3.4, 12.4, z], [sign * 7.4, 16.6, z], 0.6, 0.9, LILAC_STEEL);
      welder.bar([sign * 4.1, 9.8, z], [sign * 11, 11.4, z - 2], 0.4, 0.6, DARK, { hasEnds: true });
    }
  }
}

// The dark ceiling of nets right behind the door, on lilac girders, and the frames
// that lean at its sides.
function buildPorch(welder) {
  const { detail } = welder;
  const long = 9.6;
  welder.quad([-10, 5.5, 0], [10, 5.5, 0], [10, 5.2, -long], [-10, 5.2, -long], { ...NET, colour: [0.26, 0.25, 0.34] }, [[0, 0], [20, 0], [20, long], [0, long]]);
  welder.quad([-10, 6, 0], [10, 6, 0], [10, 5.7, -long], [-10, 5.7, -long], GLOSS_BLACK);
  for (const x of [-9.6, -5, 0, 5, 9.6]) {
    welder.bar([x, 5.36, 0], [x, 5.06, -long], 0.16, 0.3, LILAC_STEEL, { hasEnds: true });
  }
  for (const z of [-2.4, -4.8, -7.2, -long]) {
    welder.bar([-10, 5.4 - z * -0.03, z], [10, 5.4 - z * -0.03, z], 0.2, 0.26, LILAC_STEEL, { hasEnds: true });
  }
  for (const sign of [-1, 1]) {
    for (const z of [-7.4, -long]) {
      welder.bar([sign * 9.6, 0.9, z], [sign * 5.6, 5.2, z], 0.34, 0.46, DARK);
      welder.bar([sign * 11, 2.4, z], [sign * 8, 5.3, z], 0.24, 0.34, LILAC_STEEL);
    }
    if (detail > 0) {
      welder.box([sign * 7.2, 5, -5], [0.5, 0.14, 0.5], lampLook([0.84, 0.84, 1], 0.9));
    }
  }
}

// The great window in the flank of the hull: leaning posts, and only space behind.
function buildGreatWindow(welder) {
  const { right, front, back, low: floor, roof } = REACTOR;
  const from = front - 9;
  const to = front - 45;
  const low = floor + 2.4;
  const high = roof - 3;
  const plate = (one, two, down, up) => {
    welder.quad([right, down, one], [right, down, two], [right, up, two], [right, up, one], LILAC_WALL, [[one, down], [two, down], [two, up], [one, up]]);
  };
  plate(front, from, floor, roof);
  plate(to, back, floor, roof);
  plate(from, to, floor, low);
  plate(from, to, high, roof);
  // The reveal through the thickness of the hull.
  for (const y of [low, high]) {
    welder.quad([right, y, from], [right, y, to], [right + 5, y, to], [right + 5, y, from], GREY);
  }
  for (const z of [from, to]) {
    welder.quad([right, low, z], [right + 5, low, z], [right + 5, high, z], [right, high, z], GREY);
  }
  for (let z = from; z >= to - 0.1; z -= 6) {
    welder.bar([right + 1.4, low - 0.4, z], [right - 1.6, high + 0.6, z], 0.6, 1, LILAC_WALL, { up: [0, 0, 1], hasEnds: true });
    welder.box([right - 0.2, low - 0.3, z], [2.2, 1.6, 1.4], LILAC_WALL);
    welder.box([right - 1.32, low - 0.3, z], [0.06, 0.12, 0.8], lampLook([0.7, 0.8, 1], 0.9));
  }
  for (const share of [0.34, 0.7]) {
    const x = right + 1.4 - 3 * share;
    const y = low + (high - low) * share;
    welder.bar([x, y, from], [x, y, to], 0.3, 0.34, LILAC_STEEL, { hasEnds: true });
  }
  // The skin of the hull round the window, outside.
  for (const [down, up] of [[0, low], [high, 29]]) {
    welder.quad([right + 4, down, from + 1], [right + 4, down, to - 1], [right + 4, up, to - 1], [right + 4, up, from + 1], { ...GLOSS_WHITE, kind: KINDS.hull }, [[0, down], [38, down], [38, up], [0, up]]);
  }
}

// The deck that runs lower down round the orange floor, the walls, and the roof with
// its girders.
function buildSurround(welder) {
  const { left, right, front, back, low, roof, middle, floor } = REACTOR;
  const { detail } = welder;
  const wide = right - left;
  const long = front - back;
  welder.quad([left, low, front], [right, low, front], [right, low, back], [left, low, back], { colour: [0.36, 0.34, 0.42], kind: KINDS.tiles, open: 1 }, [[0, 0], [wide, 0], [wide, long], [0, long]]);
  welder.quad([left, low, front], [left, low, back], [left, roof, back], [left, roof, front], DIM);
  welder.quad([left, roof, front], [right, roof, front], [right, roof, back], [left, roof, back], DIM);
  buildGreatWindow(welder);
  // The left wall: ribs, windows with lilac light, vents.
  for (let z = front - 6; z > back; z -= 8) {
    welder.box([left + 0.6, (low + roof) / 2, z], [1.4, roof - low, 1.4], LILAC_WALL);
    welder.box([left + 0.4, low + 6.4, z - 4], [0.7, 5, 5.2], GLOSS_BLACK);
    welder.box([left + 0.8, low + 6.4, z - 4], [0.1, 4.2, 4.4], lampLook([0.6, 0.52, 0.9], 0.24));
    welder.box([left + 0.5, low + 1.6, z - 4], [0.9, 2.2, 4.4], GLOSS_GREY);
    welder.box([left + 1.4, low + 3.6, z], [0.3, 0.3, 0.8], RED_LAMP);
  }
  // The front wall with the wide door, seen from inside. A little wider than the one
  // of the hall before it, so that the two linings never share a surface.
  buildWheelDoor(welder, {
    x: middle, floor: floor + 0.03, z: front - 0.5, half: 3.55, high: 2.9, gap: 2.2, wall: GLOSS_GREY, box: [left, right, low, roof], lamp: WHITE_LAMP,
  });
  for (let x = left + 4; x < right; x += 9) {
    if (Math.abs(x - middle) > 11) {
      welder.box([x, (low + roof) / 2, front - 1.1], [1.4, roof - low, 1.2], LILAC_WALL);
      welder.box([x + 4, low + 5, front - 0.9], [5, 4, 0.7], GLOSS_GREY);
      welder.box([x + 4, low + 7.6, front - 1], [3.6, 0.2, 0.5], WHITE_LAMP);
    }
  }
  // The far wall is full of light: a raised stage with steps, high windows in a row
  // with haze behind them, and white blocks.
  welder.quad([left, low, back], [right, low, back], [right, roof, back], [left, roof, back], DIM);
  for (let x = middle - 18; x <= middle + 18; x += 6) {
    welder.box([x, floor + 7, back + 0.4], [4.8, 5.4, 0.5], LILAC_WALL);
    welder.box([x, floor + 7, back + 0.7], [4, 4.6, 0.12], lampLook([0.78, 0.7, 1], 0.2));
    welder.box([x + 3, floor + 6, back + 0.9], [0.7, 12, 1], LILAC_STEEL);
  }
  welder.box([middle, floor + 0.6, back + 3], [30, 1.2, 6], GLOSS_WHITE);
  buildStairs(welder, [middle, floor + 1.2, back + 6], [middle, floor, back + 8.6], 6, FLOORS.slots);
  for (const x of [-11, -7.4, 7.4, 11]) {
    drawOut(welder, [[middle + x - 1.5, floor + 1.2], [middle + x - 1.2, floor + 3], [middle + x + 1.2, floor + 3], [middle + x + 1.5, floor + 1.2]], back + 4.6, back + 1, GLOSS_WHITE);
    closeEnd(welder, [[middle + x - 1.5, floor + 1.2], [middle + x - 1.2, floor + 3], [middle + x + 1.2, floor + 3], [middle + x + 1.5, floor + 1.2]], [middle + x, floor + 2], back + 4.6, GLOSS_WHITE);
  }
  welder.box([middle, floor + 3.4, back + 1], [5, 3.8, 1], GLOSS_ORANGE);
  welder.box([middle, floor + 3.2, back + 1.52], [3.8, 3, 0.1], lampLook([1, 0.7, 0.36], 0.4));
  // Steel under the roof, near the door as tight as a net, with vents and lamps.
  const bay = [9, 5, 3][detail];
  for (let x = left + 5; x < right; x += [17, 8.5, 8.5][detail]) {
    welder.truss([x, roof - 4.6, front - 1], [x, roof - 4.6, back], { wide: 1, high: 1.6, bay, thick: 0.24, strut: 0.14, look: LILAC_STEEL });
  }
  for (let z = front - 12; z > back + 2; z -= [15, 7.5, 7.5][detail]) {
    welder.truss([left, roof - 7, z], [right, roof - 7, z], { wide: 0.8, high: 1.5, bay, thick: 0.22, strut: 0.13, look: LILAC_STEEL });
    for (const x of [left + 7, right - 7]) {
      welder.box([x, roof - 8.3, z - 3], [3.6, 0.4, 2.6], GLOSS_GREY);
      welder.box([x, roof - 8.55, z - 3], [3, 0.1, 2], lampLook([0.84, 0.8, 1], 0.9));
    }
  }
  for (const x of [middle - 13.6, middle + 13.6]) {
    welder.box([x, roof - 9, (front + back) / 2 - 2], [3.4, 1.6, long - 14], { colour: [0.44, 0.41, 0.52], kind: KINDS.ribs, open: 1 });
  }
  // What stands on the deep deck: tanks, crates of steel, cables.
  for (const [x, z] of [[left + 5, front - 14], [left + 5, front - 34]]) {
    buildTank(welder, [x, low + 1.3, z], [0, 0, 1], 1.1, 6);
  }
  for (const [fromX, toX] of [[left + 3, middle - 8], [right - 3, middle + 8]]) {
    buildCable(welder, [fromX, roof - 5, front - 18], [toX, roof - 8, front - 25], 2, 0.12);
    welder.pipe([[toX, floor + 0.1, front - 13], [(toX + middle) / 2 + 1, floor + 0.08, front - 14.4], [toX, floor + 0.08, front - 16]], 0.07, { colour: [0.6, 0.2, 0.12], kind: KINDS.steel, open: 1 }, 5 + detail);
  }
  buildClutter(welder, 40, 97, (along, up) => {
    return [left + 3 + along * (wide - 6), floor + 10 + up * 5, back + 0.3];
  }, "z", [GREY, BLACK, LILAC_WALL]);
}

export function buildReactor(welder) {
  const { middle, floor, front, back } = REACTOR;
  const long = front - back - 6;
  buildSurround(welder);
  welder.within([middle, floor, front - 0.2], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    buildFloor(welder, long);
    buildFlanks(welder, long);
    buildPorch(welder);
    buildGreatCylinder(welder, long);
    for (const [x, z] of [[-4.6, -11.6], [4.6, -11.6], [-4.6, -19.6], [4.6, -19.6]]) {
      buildServer(welder, x, z);
    }
    // Under the orange floor there is only shade.
    for (const sign of [-1, 1]) {
      welder.quad([sign * (EDGE + 2.9), -1.6, 0], [sign * (EDGE + 2.9), -1.6, -12.8], [sign * (EDGE + 2.9), 0.6, -12.8], [sign * (EDGE + 2.9), 0.6, 0], DIM);
    }
  });
}
