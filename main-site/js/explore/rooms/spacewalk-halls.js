// Explore: the two bright halls of the Morning Star before Rapture. The first is
// white under cyan light, with yellow stripes on its floor and an orange cylinder
// overhead. A bridge of grids leads under its far end into the lilac one, which has a
// round slotted disc in its floor and a wide wheel door at its end.
import { CYAN, LILAC } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { BLACK, RED_LAMP, buildDoorway } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_GREY, GLOSS_WHITE, buildSlatWall, buildWheelDoor, closeEnd, drawOut, triangle } from "./spacewalk-doors.js";

const YELLOW = { colour: [0.98, 0.66, 0.05], kind: KINDS.gloss, open: 1 };
const COPPER = { colour: [0.72, 0.36, 0.08], kind: KINDS.gloss, open: 1 };
const PANE = { colour: [0.1, 0.13, 0.16], kind: KINDS.gloss, open: 1 };
const GRID = { colour: [0.3, 0.29, 0.36], kind: KINDS.slots, open: 1 };
const LINE_LAMP = lampLook([0.94, 0.98, 1], 1.1);

// A flat piece of floor, [left, right, front, back], with its plates along the hall.
function floorPiece(welder, [left, right, front, back], y, look) {
  welder.quad([left, y, front], [right, y, front], [right, y, back], [left, y, back], look, [[left, -front], [right, -front], [right, -back], [left, -back]]);
}

// Three-cornered hatches cut in pairs into a sloping plate. `at` gives a place on it
// for two numbers in metres: across, and along.
function buildHatches(welder, at, looks = PANE) {
  for (const [one, two, three] of [[[-0.9, 0.7], [-0.9, -0.5], [0.3, 0.5]], [[0.95, -0.8], [0.95, 0.4], [-0.25, -0.6]]]) {
    triangle(welder, at(...one), at(...two), at(...three), looks);
    for (const [from, to] of [[one, two], [two, three], [three, one]]) {
      welder.bar(at(...from), at(...to), 0.06, 0.05, GLOSS_GREY);
    }
  }
}

// The cylinder that hangs along the right side of the first hall.
function buildHangingCylinder(welder) {
  const { detail } = welder;
  const sides = [18, 30, 48][detail];
  const [x, y, radius] = [4.7, 6.3, 2.5];
  const at = (z) => {
    return [x, y, z];
  };
  welder.turned(at(-6), [0, 0, 1], [[0, 0.05], [0, 1.2], [-0.3, 1.9], [-0.9, radius], [-5.4, radius]], sides, COPPER);
  welder.turned(at(-11.4), [0, 0, -1], [[0, radius], [0.05, radius + 0.12], [0.5, radius + 0.12], [0.55, radius - 0.1], [2.2, radius - 0.1], [2.25, radius + 0.12], [2.7, radius + 0.12], [2.75, radius]], sides, GLOSS_BLACK);
  welder.turned(at(-14.1), [0, 0, -1], [[0, radius], [6.6, radius], [6.7, radius - 0.12], [7.1, radius - 0.12], [7.2, radius], [11, radius], [12, radius - 0.6], [12.6, radius - 1.6], [12.7, 0.05]], sides, COPPER);
  // A box with a small window in it, that looks down into the hall.
  welder.within([x - radius * 0.86, y - radius * 0.56, -12.6], [0.52, -0.85, 0], [0.85, 0.52, 0], [0, 0, 1], () => {
    welder.box([0, 0, 0], [0.7, 1.7, 1.5], GLOSS_BLACK);
    welder.box([0.02, 0, 0.77], [0.5, 1.1, 0.06], lampLook([0.6, 0.9, 1], 0.5));
    welder.box([0.36, 0, 0], [0.08, 1.2, 1], lampLook([0.6, 0.9, 1], 0.4));
  });
  for (const z of [-9, -18, -24]) {
    welder.box([x + 0.4, y + radius + 0.2, z], [2.4, 1, 0.8], FRAME);
  }
}

export function buildCyanHall(welder) {
  const { detail } = welder;
  const { middle, half, front, back, floor, high } = CYAN;
  const long = front - back;
  welder.within([middle, floor, front], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    // The floor: white, with two broad yellow stripes and a sunken strip of glass.
    for (const [left, right, look] of [[-half, -5, GLOSS_WHITE], [-5, -3.7, YELLOW], [-3.7, -3.2, GLOSS_WHITE], [-0.4, 0.1, GLOSS_WHITE], [0.1, 1.5, YELLOW], [1.5, half, GLOSS_WHITE]]) {
      floorPiece(welder, [left, right, 0, -long], 0, look);
    }
    for (const [from, to] of [[0, -1.6], [-24, -long]]) {
      floorPiece(welder, [-3.2, -0.4, from, to], 0, GLOSS_WHITE);
    }
    floorPiece(welder, [-3.2, -0.4, -1.6, -24], -0.5, PANE);
    for (const x of [-3.2, -0.4]) {
      welder.quad([x, 0, -1.6], [x, 0, -24], [x, -0.5, -24], [x, -0.5, -1.6], GLOSS_GREY);
    }
    for (const z of [-1.6, -24]) {
      welder.quad([-3.2, 0, z], [-0.4, 0, z], [-0.4, -0.5, z], [-3.2, -0.5, z], GLOSS_GREY);
    }
    for (let z = -3; z > -23; z -= 3.4) {
      welder.bar([-3.1, -0.36, z], [-0.5, -0.1, z - 1.6], 0.12, 0.1, GLOSS_WHITE);
      welder.bar([-3.1, -0.1, z - 1.6], [-0.5, -0.36, z - 3.2], 0.1, 0.08, GLOSS_GREY);
    }
    // Left: panels as high as a man with round shoulders, a dark gap above, and the
    // white ceiling that rises to the line of light.
    for (let z = 0; z > -long + 1; z -= 7.5) {
      const end = z - 7.3;
      drawOut(welder, [[-6.1, 0], [-6.2, 1.5], [-6.5, 1.96], [-half, 2.1]], z, end, GLOSS_WHITE, { sharp: 0.5 });
      closeEnd(welder, [[-6.1, 0], [-6.2, 1.5], [-6.5, 1.96], [-half, 2.1], [-half, 0]], [-6.9, 1], z - 0.01, GLOSS_GREY);
      closeEnd(welder, [[-6.1, 0], [-6.2, 1.5], [-6.5, 1.96], [-half, 2.1], [-half, 0]], [-6.9, 1], end, GLOSS_GREY);
      welder.box([-6.12, 0.3, z - 3.6], [0.1, 0.1, 3], BLACK);
      if (detail > 0) {
        welder.box([-6.18, 1.2, z - 6.4], [0.08, 0.12, 0.3], lampLook([1, 0.1, 0.12], 0.9));
      }
    }
    welder.quad([-half, 0, 0], [-half, 0, -long], [-half, 3, -long], [-half, 3, 0], DARK);
    for (const y of [2.42, 2.72]) {
      welder.bar([-7.3, y, 0], [-7.3, y, -long], 0.24, 0.12, GLOSS_GREY);
    }
    drawOut(welder, [[-half, 3], [-6.9, 2.94], [-0.5, 5.1]], 0, -long, GLOSS_WHITE);
    welder.box([-0.3, 5.08, -long / 2], [0.42, 0.24, long], BLACK);
    welder.box([-0.3, 4.93, -long / 2], [0.2, 0.08, long - 0.6], LINE_LAMP);
    drawOut(welder, [[-0.1, 5.1], [1.6, high]], 0, -long, GLOSS_WHITE);
    welder.quad([1.6, high, 0], [half, high, 0], [half, high, -long], [1.6, high, -long], GLOSS_BLACK);
    // Screens that hang tilted from the ceiling.
    for (const z of [-7, -19]) {
      welder.within([-2.2, 4, z], [0.94, 0.34, 0], [-0.34, 0.94, 0], [0, 0, 1], () => {
        welder.box([0, 0, 0], [0.9, 0.22, 1.5], GLOSS_BLACK);
        welder.box([0, -0.13, 0], [0.6, 0.05, 1.1], lampLook([1, 0.24, 0.24], 0.45));
      });
    }
    // Right: a slope of grey steps, a shelf, and a wall with tall lamps in it.
    const steps = 12 + detail * 6;
    for (let step = 0; step < steps; step += 1) {
      const share = step / steps;
      const next = (step + 1) / steps;
      const [fromX, toX] = [2.6 + share * 3, 2.6 + next * 3];
      welder.quad([fromX, share * 1.9, -1], [fromX, share * 1.9, -13.4], [fromX + 0.02, next * 1.9, -13.4], [fromX + 0.02, next * 1.9, -1], BLACK);
      welder.quad([fromX, next * 1.9, -1], [fromX, next * 1.9, -13.4], [toX, next * 1.9, -13.4], [toX, next * 1.9, -1], GLOSS_GREY, [[0, 0], [12.4, 0], [12.4, 0.2], [0, 0.2]]);
    }
    const block = [[2.4, 0], [2.6, 0.9], [2.9, 1.3], [5.6, 1.94], [half, 2]];
    for (const [from, to] of [[0, -1], [-13.4, -long + 1.4]]) {
      drawOut(welder, block, from, to, GLOSS_WHITE, { sharp: 0.7 });
      for (const z of [from, to]) {
        closeEnd(welder, [...block, [half, 0]], [5, 0.8], z - 0.01, GLOSS_GREY);
      }
    }
    floorPiece(welder, [5.58, half, 0, -13.4], 1.92, GLOSS_WHITE);
    welder.quad([5.58, 1.8, 0], [5.58, 1.8, -13.4], [5.58, 1.92, -13.4], [5.58, 1.92, 0], GLOSS_GREY);
    welder.quad([half, 0, -long + 1.6], [half, 0, -long], [half, 2, -long], [half, 2, -long + 1.6], GLOSS_GREY);
    for (const z of [-17, -21.6, -26]) {
      buildHatches(welder, (across, along) => {
        const x = 4.3 + across;
        return [x, 1.3 + ((x - 2.9) / 2.7) * 0.64 + 0.03, z + along];
      });
    }
    drawOut(welder, [[half, 1.8], [half - 0.2, 3.4], [half - 1, 5.4], [half - 1, high]], 0, -long, GLOSS_GREY);
    for (let z = -2.4; z > -long + 2; z -= 4.2) {
      welder.bar([half - 0.18, 2.5, z], [half - 0.86, 4.8, z], 0.12, 0.5, lampLook([0.6, 1, 1], 0.9), { up: [0, 0, 1], hasEnds: true });
      welder.bar([half - 0.1, 2.2, z - 1.4], [half - 0.94, 5.4, z - 1.4], 0.4, 0.5, GLOSS_WHITE, { up: [0, 0, 1], hasEnds: true });
    }
    buildHangingCylinder(welder);
    // Pipes in a dark tray under the high ceiling.
    for (const [x, y, radius] of [[2.4, 7.4, 0.3], [6.4, 7.5, 0.26]]) {
      welder.pipe([[x, y, 0], [x, y, -long]], radius, GREY, 6 + detail * 4);
    }
    // The far end: tall white panels with rounded edges, dark ladders of ribs between
    // them, over a low way out that glows red.
    const end = -long + 0.1;
    for (let index = 0; index < 5; index += 1) {
      const x = -6 + index * 3;
      const edge = [[-1.2, 0], [-1.1, 0.8], [-0.8, 1.1], [0.8, 1.1], [1.1, 0.8], [1.2, 0]];
      welder.skin([[2.7, 0.5], [3.1, 1], [high, 1]].map(([y, share]) => {
        return edge.map(([aside, out]) => {
          return [x + aside, y, end + out * share];
        });
      }), GLOSS_WHITE, { sharp: 0.5 });
      welder.quad([x - 1.2, 2.7, end], [x + 1.2, 2.7, end], [x + 0.8, 2.7, end + 0.5], [x - 0.8, 2.7, end + 0.5], GLOSS_GREY);
      for (let y = 3.1; y < high; y += [1.2, 0.6, 0.4][detail]) {
        welder.box([x + 1.5, y, end + 0.7], [0.62, 0.1, 0.5], FRAME);
      }
      welder.pipe([[x + 1.5, 2.7, end + 0.4], [x + 1.5, high, end + 0.4]], 0.22, GLOSS_BLACK, 6 + detail * 3);
    }
    buildDoorway(welder, { middle: [-1.7, 1.21], half: [3.3, 1.19], round: 0.4, z: end, deep: 0.4, frame: GLOSS_WHITE, wall: GLOSS_GREY, box: [-half, half, 0, high] });
    welder.box([-1.7, 2.5, end + 0.3], [7.4, 0.12, 0.2], RED_LAMP);
    // The wall one comes in by.
    // The violet way has a door in the same place: this one is a little wider, so that
    // the two linings never share a surface.
    buildDoorway(welder, { middle: [0, 1.46], half: [1.5, 1.47], round: 0.54, z: -0.02, deep: 0.6, frame: GLOSS_GREY, wall: GLOSS_GREY, box: [-half, half, 0, high] });
  });
}

// Left side of the lilac hall: panels that lean in, each with a dark window or a dark
// upright strip, and a shelf before them.
function buildLeaningPanels(welder, long) {
  const { detail } = welder;
  const foot = [-7.6, 0.9];
  const head = [-5, 4.6];
  const at = (share, out, z) => {
    return [foot[0] + (head[0] - foot[0]) * share + out * 0.82, foot[1] + (head[1] - foot[1]) * share - out * 0.58, z];
  };
  drawOut(welder, [[-5.4, 0], [-5.5, 0.5], [-5.8, 0.72], [-8, 0.8]], 0, -long, GLOSS_WHITE, { sharp: 0.5 });
  welder.quad([-8, 0.8, 0], [-8, 0.8, -long], [-5, 4.9, -long], [-5, 4.9, 0], GLOSS_BLACK);
  let index = 0;
  for (let z = -0.4; z > -long + 1; z -= 3.4) {
    const end = z - 3.1;
    welder.skin([z, end].map((place) => {
      return [at(0, 0, place), at(0.02, 0.26, place), at(0.98, 0.26, place), at(1, 0, place)];
    }), GLOSS_WHITE, { sharp: 0.7 });
    for (const place of [z, end]) {
      welder.quad(at(0, 0, place), at(0.02, 0.26, place), at(0.98, 0.26, place), at(1, 0, place), GLOSS_GREY);
    }
    if (index % 2 === 0) {
      welder.quad(at(0.42, 0.29, z - 0.5), at(0.42, 0.29, end + 0.5), at(0.84, 0.29, end + 0.5), at(0.84, 0.29, z - 0.5), PANE);
      welder.bar(at(0.4, 0.3, z - 0.4), at(0.4, 0.3, end + 0.4), 0.1, 0.1, GLOSS_GREY);
    } else {
      welder.quad(at(0.1, 0.29, z - 1), at(0.1, 0.29, z - 1.9), at(0.92, 0.29, z - 1.9), at(0.92, 0.29, z - 1), BLACK);
    }
    if (detail > 0) {
      welder.box(at(0.2, 0.3, z - 0.4), [0.08, 0.08, 0.08], lampLook([1, 0.14, 0.2], 0.9));
    }
    index += 1;
  }
  // A blue and a red glow along the foot of the panels.
  welder.box([-6.9, 0.86, -long * 0.3], [0.12, 0.08, long * 0.4], lampLook([0.4, 0.4, 1], 0.6));
  welder.box([-6.9, 0.86, -long * 0.66], [0.12, 0.08, long * 0.24], lampLook([1, 0.16, 0.24], 0.6));
}

export function buildLilacHall(welder) {
  const { detail } = welder;
  const { middle, half, front, back, floor, high } = LILAC;
  const long = front - back;
  const bridge = 8.4;
  const lobby = 5.6;
  const sides = [18, 30, 52][detail];
  welder.within([middle, floor, front], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    // The bridge of grids over a pale hollow, with dark rails.
    floorPiece(welder, [-half, half, 0.06, -bridge - 0.4], -0.9, GLOSS_WHITE);
    for (const [left, right] of [[-3.6, -1.75], [-1.65, 0.2]]) {
      floorPiece(welder, [left, right, 0, -bridge], 0, GRID);
    }
    for (const x of [-3.65, -1.7, 0.25]) {
      welder.bar([x, -0.06, 0.1], [x, -0.06, -bridge], 0.14, 0.24, FRAME, { hasEnds: true });
    }
    for (const x of [-3.75, 0.35]) {
      for (let post = 0; post <= 4; post += 1) {
        const z = -0.4 - post * 1.9;
        welder.bar([x, 0, z], [x, 1, z], 0.06, 0.12, BLACK);
      }
      welder.bar([x, 1.02, -0.3], [x, 1.02, -8.1], 0.07, 0.09, BLACK, { hasEnds: true });
      welder.bar([x, 0.55, -0.3], [x, 0.55, -8.1], 0.04, 0.05, BLACK, { hasEnds: true });
    }
    for (const [from, to] of [[-3.75, -6.6], [0.35, 4]]) {
      welder.railing([[from, 0, -bridge - 0.3], [to, 0, -bridge - 0.3]], BLACK, { high: 1 });
    }
    drawOut(welder, [[0.7, -0.9], [2.4, 0.1], [3, 0.3], [half, 0.4]], 0, -bridge, GLOSS_WHITE, { sharp: 0.6 });
    drawOut(welder, [[-4.2, -0.9], [-5, -0.1], [-5.4, 0]], 0, -bridge, GLOSS_WHITE, { sharp: 0.6 });
    // What the slope beside the bridge leaves open over the floor at its end.
    closeEnd(welder, [[2.1, -0.06], [2.4, 0.09], [3, 0.29], [3.72, 0.31], [3.72, -0.06]], [3.2, 0.06], -bridge + 0.012, GLOSS_WHITE);
    // The floor, and the round disc in it: rings of slots with a pale lid.
    const start = -bridge;
    const stop = -long + lobby;
    floorPiece(welder, [-half, 3.6, start, stop], 0, GLOSS_WHITE);
    welder.quad([-half, 0, start], [half, 0, start], [half, -0.9, start], [-half, -0.9, start], GLOSS_GREY);
    const disc = [0.4, 0, -13];
    const flat = {
      sheetAt([x, , z]) {
        return [x, z];
      },
    };
    welder.turned([disc[0], 0, disc[2]], [0, 1, 0], [[0, 2.7], [0.03, 2.62], [0.03, 2.4]], sides, GLOSS_GREY, flat);
    welder.turned([disc[0], 0, disc[2]], [0, 1, 0], [[0.03, 1.5], [0.05, 1.4], [0.05, 0.02]], sides, GLOSS_WHITE, flat);
    const slots = [28, 48, 72][detail];
    for (let index = 0; index < slots; index += 1) {
      const angle = (index / slots) * Math.PI * 2;
      if (index % (slots / 4) > 1) {
        const [wayX, wayZ] = [Math.cos(angle), Math.sin(angle)];
        welder.bar([disc[0] + wayX * 1.62, 0.02, disc[2] + wayZ * 1.62], [disc[0] + wayX * 2.32, 0.02, disc[2] + wayZ * 2.32], 0.07, 0.03, BLACK, { hasEnds: true });
      }
    }
    // Dark glass set into the floor, and letters worn flat.
    for (const [x, z, wide, deep] of [[-4, -11.4, 1.5, 3], [-3.4, -17, 1.2, 2.4]]) {
      welder.box([x, 0.01, z], [wide + 0.24, 0.05, deep + 0.24], GLOSS_GREY, "bottom");
      welder.box([x, 0.03, z], [wide, 0.05, deep], PANE, "bottom");
    }
    // Right: a raised white block with three-cornered hatches and a dark step before it.
    const block = [[3.6, 0], [3.7, 0.5], [4, 0.76], [half, 1.5]];
    drawOut(welder, block, start, stop, GLOSS_WHITE, { sharp: 0.6 });
    for (const z of [start, stop]) {
      closeEnd(welder, [...block, [half, 0]], [6, 0.5], z, GLOSS_GREY);
    }
    welder.quad([3.4, 0.02, start - 0.4], [3.6, 0.02, start - 0.4], [3.6, 0.02, stop + 0.4], [3.4, 0.02, stop + 0.4], BLACK);
    for (const z of [-11, -14.6, -18]) {
      buildHatches(welder, (across, along) => {
        const x = 5.7 + across;
        return [x, 0.76 + ((x - 4) / (half - 4)) * 0.74 + 0.03, z + along];
      });
    }
    // Louvres at the right of the bridge, then a smooth wall that leans in, with an
    // upright dark strip.
    buildSlatWall(welder, [half, 0.4], [half - 0.3, 4], 0, -bridge, { colour: [0.7, 0.74, 1], kind: KINDS.slats, open: 0.6 });
    welder.quad([half, 1.5, start + 0.08], [half, 1.5, -long], [half - 0.7, 4, -long], [half - 0.7, 4, start + 0.08], GLOSS_WHITE);
    welder.quad([half + 0.12, 1.4, start + 0.03], [half + 0.12, 4.1, start + 0.03], [half - 0.72, 4.1, start + 0.03], [half, 1.4, start + 0.03], GLOSS_GREY);
    welder.quad([half - 0.16, 1.7, stop + 2.4], [half - 0.16, 1.7, stop + 1], [half - 0.62, 3.6, stop + 1], [half - 0.62, 3.6, stop + 2.4], BLACK);
    welder.quad([half, 0, stop], [half, 0, -long], [half, 1.5, -long], [half, 1.5, stop], GLOSS_WHITE);
    buildLeaningPanels(welder, long);
    // Above: a white fold with the line of light, and a fat dark pipe left of it.
    drawOut(welder, [[half, 3.6], [half - 1.4, 4], [0.6, 4.9], [-0.4, 4.7], [-1, high]], 0, stop, GLOSS_WHITE);
    closeEnd(welder, [[half, 3.6], [half - 1.4, 4], [0.6, 4.9], [-0.4, 4.7], [-1, high], [half, high]], [half - 1.6, 5], stop, GLOSS_WHITE);
    // Over the lobby the walls go on up to the ceiling, and down to its lower floor.
    welder.quad([half - 0.7, 3.98, stop + 0.4], [half - 0.7, 3.98, -long], [half - 0.7, high, -long], [half - 0.7, high, stop + 0.4], GLOSS_WHITE);
    welder.quad([-5.02, 4.86, 0], [-5.02, 4.86, -long], [-5.6, high, -long], [-5.6, high, 0], GLOSS_BLACK);
    for (const sign of [-1, 1]) {
      welder.quad([sign * half, -0.2, stop + 0.2], [sign * half, -0.2, -long], [sign * half, 0.02, -long], [sign * half, 0.02, stop + 0.2], GLOSS_GREY);
    }
    welder.box([-0.55, 4.72, stop / 2], [0.26, 0.2, -stop], BLACK);
    welder.box([-0.55, 4.6, stop / 2], [0.16, 0.07, -stop - 0.6], LINE_LAMP);
    welder.quad([-half, high, 0], [half, high, 0], [half, high, -long], [-half, high, -long], DARK);
    welder.turned([-3.1, 4.8, 0], [0, 0, -1], [[0, 0.1], [0, 1.2], [8, 1.2], [8.1, 1.34], [8.6, 1.34], [8.7, 1.2], [15, 1.2], [15.1, 1.34], [15.6, 1.34], [15.7, 1.2], [-stop, 1.2], [1 - stop, 0.6], [1.2 - stop, 0.02]], [14, 24, 36][detail], GLOSS_BLACK);
    for (const z of [-3, -5]) {
      welder.box([-3.5, 3.62, z], [0.3, 0.1, 0.3], lampLook([1, 0.2, 0.3], 0.9));
    }
    // Boards that hang tilted before the panels.
    for (const [x, y, z, turn] of [[-4.4, 1.7, -15.4, 0.7], [4.7, 2.7, -10.4, -0.6]]) {
      welder.within([x, y, z], [Math.cos(turn), Math.sin(turn), 0], [-Math.sin(turn), Math.cos(turn), 0], [0, 0, 1], () => {
        welder.box([0, 0, 0], [1.7, 0.3, 1.1], GLOSS_WHITE);
        welder.box([0, 0, 0], [1.2, 0.34, 0.8], GLOSS_BLACK);
        welder.box([0, 0, 0], [1, 0.36, 0.16], lampLook([1, 0.2, 0.2], 0.4));
      });
    }
    // The lobby: a sunken strip of slots between white sills, then the wide door.
    const edge = stop;
    welder.box([0, -0.06, edge], [half * 2, 0.24, 0.5], GLOSS_WHITE);
    floorPiece(welder, [-half, half, edge, -long + 1.6], -0.16, BLACK);
    floorPiece(welder, [-half, half, edge - 0.2, -long + 1.6], -0.06, { colour: [0.8, 0.8, 0.86], kind: KINDS.slots, open: 1 });
    floorPiece(welder, [-half, half, -long + 1.6, -long - 0.2], 0.02, GLOSS_WHITE);
    welder.quad([-half, 0.02, -long + 1.6], [half, 0.02, -long + 1.6], [half, -0.2, -long + 1.6], [-half, -0.2, -long + 1.6], GLOSS_GREY);
    // The step down to the lower floor of Rapture, under the sill of the door.
    welder.quad([-half, 0.02, -long - 0.2], [half, 0.02, -long - 0.2], [half, -0.8, -long - 0.2], [-half, -0.8, -long - 0.2], GLOSS_GREY);
    // Over it the ceiling opens in a round shaft with a pale window.
    welder.turned([0, high - 1.2, edge - 1.6], [0, 1, 0], [[0, 2.6], [0.1, 3], [1.1, 3.1]], sides, GLOSS_BLACK);
    welder.turned([0, high - 1.2, edge - 1.6], [0, 1, 0], [[0, 2.6], [0.9, 2.2]], sides, FRAME);
    welder.box([0, high - 0.4, edge - 1.6], [1.8, 0.1, 1.3], lampLook([0.5, 0.66, 1], 0.4));
    buildWheelDoor(welder, {
      floor: 0.03, z: -long, half: 3.5, high: 2.6, gap: 2.2, wall: { colour: [0.62, 0.61, 0.66], kind: KINDS.gloss, open: 1 }, box: [-half, half, -0.2, high], lamp: lampLook([0.96, 0.97, 1], 1.1),
    });
    if (detail > 0) {
      for (const x of [-4.6, 4.6]) {
        welder.box([x, 1.1, -long + 0.06], [0.5, 0.2, 0.08], BLACK);
      }
    }
    welder.quad([-half - 0.15, -0.95, 0.02], [-5.2, -0.95, 0.02], [-5.2, high, 0.02], [-half - 0.15, high, 0.02], GLOSS_BLACK);
    welder.quad([1.72, -0.95, 0.045], [2.2, -0.95, 0.045], [2.2, 3, 0.045], [1.72, 3, 0.045], BLACK);
    welder.quad([1.8, -0.95, 0.02], [half + 0.15, -0.95, 0.02], [half + 0.15, high, 0.02], [1.8, high, 0.02], GLOSS_BLACK);
    welder.quad([-5.2, 2.5, 0.02], [1.8, 2.5, 0.02], [1.8, high, 0.02], [-5.2, high, 0.02], { ...GLOSS_WHITE, colour: [0.6, 0.76, 0.78] }, [[0, 0], [7, 0], [7, 3.5], [0, 3.5]]);
    welder.quad([-5.2, -0.95, 0.02], [1.8, -0.95, 0.02], [1.8, -0.004, 0.02], [-5.2, -0.004, 0.02], BLACK);
  });
}
