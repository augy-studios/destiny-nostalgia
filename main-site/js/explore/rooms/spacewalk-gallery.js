// Explore: the gallery of pipes on the Morning Star. One runs along fat pipes and
// grids, with a wall of doors on the left, the pale hull above and the open sky on
// the right, where caged girders reach out to the arms with their panels.
import { DECKS, underAt } from "./spacewalk-plan.js";
import { KINDS, chanceAt } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, RUST, WHITE, lampLook, plateEdge } from "./spacewalk-hull.js";
import { BLACK, FLOORS, GREEN, LIGHT, PAINT, PALE, RED_LAMP, buildCable, buildClutter, buildLadder, sideways, upright } from "./spacewalk-parts.js";

const WALL_X = -6.6;
const STEEL = { colour: [0.4, 0.42, 0.44], kind: KINDS.steel, open: 1 };

// The block on the left that the gallery runs along.
function buildBlock(welder) {
  const { detail } = welder;
  const front = 127;
  const full = 112;
  const back = 66;
  const outline = [[WALL_X, 9.8], [WALL_X, -8.4], [WALL_X - 1.6, -10.8], [-11.6, -10.8], [-13.4, -9], [-13.4, 10.4]];
  // It grows out of the belly of the hull: at its front it lies inside it, and from
  // there its underside slopes down, so that no blunt end shows from the catwalk.
  const rows = [front, full, back].map((z) => {
    return outline.map(([x, y]) => {
      if (z === front && y < 0) {
        return [x, underAt(z, x) + 0.4 + (y + 10.8) * 0.06, z];
      }
      return [x, y, z];
    });
  });
  welder.skin(rows, { ...WHITE, colour: [0.46, 0.48, 0.51] }, { sharp: 0.9 });
  for (const row of [rows[0], rows[2]]) {
    welder.skin([row, row.map(([, , z]) => {
      return [-10, 4, z];
    })], { ...WHITE, colour: [0.5, 0.52, 0.55] }, { isRound: true, sheetAt: upright });
  }
  // Its back, which only someone who flies round it sees.
  for (let z = full; z > back + 6; z -= 15.2) {
    plateEdge(welder, outline[4], outline[5], { front: z, back: z - 15.2, rim: 1 });
  }
  // Doors and tall panels that stand a little out of the wall, dark gaps between.
  for (let z = 111.2; z > 69; z -= 6.4) {
    const pick = chanceAt(Math.round(z), 4, 8);
    welder.box([WALL_X + 0.1, -0.4, z - 5.4], [0.5, 8.2, 0.9], BLACK, "left");
    welder.box([WALL_X + 0.16, 0, z - 2.3], [0.36, 7.4, 4.7], { ...WHITE, colour: [0.38 + pick * 0.16, 0.4 + pick * 0.16, 0.43 + pick * 0.16] }, "left");
    if (pick > 0.5) {
      welder.box([WALL_X + 0.4, -1.4, z - 2.3], [0.18, 4.4, 2.6], GREY, "left");
      welder.box([WALL_X + 0.52, -0.6, z - 2.3], [0.1, 1.2, 1.6], BLACK, "left");
      welder.box([WALL_X + 0.54, 1.1, z - 2.3], [0.16, 0.12, 1.5], lampLook([0.62, 0.98, 0.92], 0.55));
    } else {
      for (const [y, high] of [[2.4, 0.5], [0.4, 0.5], [-1.6, 0.5]]) {
        welder.box([WALL_X + 0.4, y, z - 2.3], [0.14, high, 3.4], DARK, "left");
      }
      welder.box([WALL_X + 0.42, -2.9, z - 0.8], [0.2, 0.34, 0.34], BLACK, "left");
      welder.box([WALL_X + 0.42, 2.9, z - 3.8], [0.2, 0.34, 0.34], BLACK, "left");
    }
  }
  for (const [y, thick] of [[4.4, 0.6], [-4.2, 0.4], [6.2, 0.3]]) {
    welder.box([WALL_X + 0.2, y, (full + back) / 2], [0.6, thick, full - back - 1], WHITE, "left");
  }
  buildClutter(welder, 34, 31, (along, up) => {
    return [WALL_X + 0.5, -3.6 + up * 11, full - 1 - along * 44];
  }, "x", [GREY, DARK, STEEL]);
  // The great round lock near the end of the wall, with bolts and spokes.
  const lock = [WALL_X + 0.3, -0.6, 72.6];
  const sides = [14, 24, 40][detail];
  welder.turned(lock, [1, 0, 0], [[0, 3], [0.5, 2.9], [0.55, 2.4], [0.3, 2.3], [0.34, 1.7], [0.6, 1.6], [0.62, 0.7], [0.9, 0.6], [0.94, 0.02]], sides, STEEL, { sheetAt: sideways });
  for (let index = 0; index < [6, 10, 16][detail]; index += 1) {
    const angle = (index / [6, 10, 16][detail]) * Math.PI * 2;
    welder.box([lock[0] + 0.56, lock[1] + Math.cos(angle) * 2.65, lock[2] + Math.sin(angle) * 2.65], [0.16, 0.24, 0.24], DARK);
  }
  // The belly of the block, which one sees from below: pipes and girders.
  for (const [x, radius] of [[-9.4, 0.5], [-11.4, 0.36]]) {
    welder.pipe([[x, -11.2, full], [x, -11.2, 68]], radius, RUST, 6 + detail * 3);
  }
  welder.truss([-10.4, -12.4, full], [-10.4, -12.4, 69], { wide: 2, high: 1.4, bay: [8, 4, 2.6][detail], thick: 0.18, strut: 0.11, look: FRAME });
}

// The gallery's floor: grids between three fat pale pipes, a beam at its edge, and
// girders below.
function buildFloor(welder) {
  const { detail } = welder;
  const [left, right, front, back, floor] = DECKS.gallery.box;
  const long = front - back;
  welder.quad([left, floor - 0.5, front], [right, floor - 0.5, front], [right, floor - 0.5, back], [left, floor - 0.5, back], BLACK);
  for (const [fromX, toX] of [[-5.1, -3.5], [-2.4, -1]]) {
    welder.quad([fromX, floor, front], [toX, floor, front], [toX, floor, back], [fromX, floor, back], FLOORS.slots, [[0, 0], [toX - fromX, 0], [toX - fromX, long], [0, long]]);
    for (const x of [fromX, toX]) {
      welder.bar([x, floor - 0.06, front], [x, floor - 0.06, back], 0.1, 0.2, FRAME);
    }
  }
  const sides = 6 + detail * 5;
  for (const [x, y, radius] of [[-5.8, floor - 0.02, 0.44], [-2.95, floor - 0.06, 0.48], [-6.1, floor + 1, 0.2]]) {
    welder.pipe([[x, y, front], [x, y, back]], radius, PALE, sides);
    for (let z = front - 3; z > back; z -= [12, 7, 5][detail]) {
      welder.turned([x, y, z], [0, 0, -1], [[0, radius + 0.06], [0.5, radius + 0.06]], sides, DARK);
    }
  }
  // Strips of light among the pipes, by which one finds the way.
  for (const z of [101, 95.4, 89]) {
    welder.box([-5.2, floor + 0.12, z], [0.24, 0.1, 3.6], lampLook([0.9, 0.98, 1], 1));
  }
  welder.bar([-0.5, floor + 0.02, front], [-0.5, floor + 0.02, back], 1, 0.5, GREEN, { hasEnds: true });
  welder.bar([0, floor - 0.6, front], [0, floor - 0.6, back], 0.3, 1.1, DARK, { hasEnds: true });
  for (let z = front - 1.5; z > back; z -= [10, 5, 3.4][detail]) {
    welder.bar([0.1, floor - 0.8, z], [WALL_X, floor - 4, z], 0.2, 0.26, GREEN);
  }
  // Posts up to the hull. One of them is rusty.
  for (const [index, z] of [123, 112, 101, 90, 79].entries()) {
    let look = GREEN;
    if (index === 2) {
      look = RUST;
    }
    const top = underAt(z, -0.1);
    welder.box([-0.1, (floor + top) / 2, z], [0.44, top - floor, 0.6], look);
    welder.box([-0.1, floor + 0.3, z], [0.8, 0.5, 1], look);
    welder.bar([-0.1, top - 0.3, z], [2.4, underAt(z, 2.4) - 0.2, z], 0.2, 0.3, look);
  }
  welder.box([0.1, floor + 0.36, back + 0.4], [0.3, 0.24, 0.4], RED_LAMP);
}

// A girder in a cage of eight-sided hoops that reaches out to the right, with a
// floor of slits in it, and what is at its end.
function buildCagedBeam(welder, z, y, long, hasBarrels) {
  const { detail } = welder;
  const corners = [[-1.1, -0.9], [1.1, -0.9], [1.5, 0], [1.1, 1.1], [-1.1, 1.1], [-1.5, 0]];
  for (const [aside, up] of corners) {
    welder.bar([0, y + up, z + aside], [long, y + up, z + aside], 0.15, 0.17, GREEN);
  }
  welder.quad([0, y - 0.76, z - 1.1], [0, y - 0.76, z + 1.1], [long, y - 0.76, z + 1.1], [long, y - 0.76, z - 1.1], FLOORS.slots, [[0, 0], [0, 2.2], [long, 2.2], [long, 0]]);
  const step = [5, 3, 2.4][detail];
  for (let x = 0.4; x < long; x += step) {
    corners.forEach(([aside, up], index) => {
      const [nextAside, nextUp] = corners[(index + 1) % corners.length];
      welder.bar([x, y + up, z + aside], [x, y + nextUp, z + nextAside], 0.15, 0.2, LIGHT);
    });
    welder.bar([x, y - 0.9, z - 1.1], [x + step, y + 1.1, z - 1.1], 0.09, 0.09, GREEN);
    welder.bar([x, y - 0.9, z + 1.1], [x + step, y + 1.1, z + 1.1], 0.09, 0.09, GREEN);
  }
  welder.box([long + 0.2, y, z], [0.4, 0.5, 0.5], RED_LAMP);
  // A ladder that hangs below it, and a mast above.
  buildLadder(welder, [long * 0.4, y - 7, z], 6, [0, 0, 1], GREEN);
  welder.truss([long * 0.72, y + 1.2, z], [long * 0.72, y + 8, z], { wide: 0.9, high: 0.9, bay: [3, 2, 1.3][detail], thick: 0.12, strut: 0.08, look: DARK, up: [0, 0, 1] });
  if (hasBarrels) {
    const sides = [10, 18, 28][detail];
    for (const x of [long * 0.42, long * 0.62, long * 0.84]) {
      welder.turned([x, y + 2.3, z + 1.5], [0, 0, -1], [[0, 0.02], [0, 0.5], [0.12, 0.6], [0.12, 1], [0, 1.1], [0.2, 1.3], [2.8, 1.3], [3, 1.1], [3, 0.02]], sides, STEEL);
      welder.box([x, y + 1.2, z], [1.6, 0.5, 1.8], DARK);
    }
  }
  for (const [far, sag] of [[0.9, 0.8], [0.6, 1.6]]) {
    buildCable(welder, [0, y + 3, z], [long * far, y + 1.2, z], sag, 0.035);
  }
}

// Along the pipes, and the short bridge at the end.
export function buildGallery(welder) {
  const { detail } = welder;
  buildBlock(welder);
  buildFloor(welder);
  buildCagedBeam(welder, 97, -3.4, 25, false);
  buildCagedBeam(welder, 77, -3.6, 21, true);
  // What hangs under the hull on the right.
  welder.truss([7, underAt(100, 7) - 0.9, 108], [7, underAt(80, 7) - 0.9, 70], { wide: 1, high: 1.3, bay: [8, 4, 2.6][detail], thick: 0.16, strut: 0.1, look: DARK });
  for (const z of [104, 86, 70]) {
    welder.box([4, underAt(z, 4) - 0.3, z], [2.4, 0.6, 3], GREY);
  }
  // The bridge: slits between two girders as high as a rail, under a crossed frame.
  const [left, right, front, back, floor] = DECKS.bridge.box;
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], { ...FLOORS.slots, colour: [0.66, 0.72, 0.72] }, [[0, 0], [right - left, 0], [right - left, front - back], [0, front - back]]);
  for (const x of [left - 0.2, right + 0.2]) {
    welder.truss([x, floor + 0.4, front + 5], [x, floor + 0.4, back], { wide: 0.3, high: 1.6, bay: [4, 2.6, 1.7][detail], thick: 0.18, strut: 0.12, look: LIGHT, sides: "left" });
  }
  for (const z of [front + 2, front - 6, back]) {
    for (const [from, to] of [[left - 0.4, right + 0.4], [right + 0.4, left - 0.4]]) {
      welder.bar([from, floor + 1.2, z], [to, underAt(z, to) + 0.2, z - 1.4], 0.3, 0.36, DARK);
    }
    welder.bar([left - 0.4, floor - 0.6, z], [right + 0.4, floor - 0.6, z], 0.3, 0.4, GREEN);
  }
  welder.box([right + 0.3, floor - 0.2, back + 0.3], [0.3, 0.24, 0.4], RED_LAMP);
  welder.pipe([[left - 0.6, floor - 0.6, front + 4], [left - 0.6, floor - 0.6, back]], 0.2, PAINT, 6 + detail * 2);
}
