// Explore: what follows the white hall of the Morning Star: the dark lock with its
// orange square, the round white hall with the pit in its middle, and the violet way
// between walls of lit slits, with its bend.
import { HALL, ROUND, VIOLET } from "./spacewalk-plan.js";
import { KINDS } from "./spacewalk-welder.js";
import { DARK, FRAME, GREY, lampLook } from "./spacewalk-hull.js";
import { BLACK, WHITE_LAMP, buildDoorway, roundedPlaces } from "./spacewalk-parts.js";
import { GLOSS_BLACK, GLOSS_GREY, GLOSS_WHITE, buildSlatWall, buildWheelDoor, closeEnd, drawOut, triangle } from "./spacewalk-doors.js";

const VIOLET_SLATS = { colour: [0.78, 0.74, 1], kind: KINDS.slats, open: 0.62 };
const GRID = { colour: [0.36, 0.34, 0.42], kind: KINDS.slots, open: 1 };
const RED = { colour: [0.62, 0.14, 0.1], kind: KINDS.boards, open: 1 };

// The lock, along its own -z from the hall: folded white wedges, a brown floor with
// an orange square, and the wheel door to the round hall.
function buildLock(welder) {
  const { detail } = welder;
  const from = -HALL.back + HALL.at[0];
  const to = ROUND.middle[0] - ROUND.radius + 0.75;
  const long = to - from;
  const high = 3.9;
  const half = 4.7;
  welder.within([from, ROUND.floor, HALL.at[2]], [0, 0, 1], [0, 1, 0], [-1, 0, 0], () => {
    const brown = { colour: [0.3, 0.2, 0.18], kind: KINDS.gloss, open: 1 };
    welder.quad([-half, 0.008, 0.4], [half, 0.008, 0.4], [half, 0.008, -long], [-half, 0.008, -long], brown, [[0, 0], [9, 0], [9, long], [0, long]]);
    welder.quad([-1.8, 0.05, -1.5], [1.8, 0.05, -1.5], [1.8, 0.05, -long + 1.6], [-1.8, 0.05, -long + 1.6], { colour: [1, 0.42, 0.06], kind: KINDS.gloss, open: 1 });
    welder.quad([-half, high, 0.4], [half, high, 0.4], [half, high, -long], [-half, high, -long], GLOSS_BLACK);
    for (const sign of [-1, 1]) {
      // Two folds in each wall: they come in low, and lean back above.
      drawOut(welder, [[sign * 2.5, 0], [sign * 3.7, 0.7], [sign * 4.4, 0.9]], 0.4, -long, GLOSS_GREY);
      drawOut(welder, [[sign * 4.4, 0.9], [sign * 4.6, 2], [sign * 4.1, 2.9]], 0.4, -long, { colour: [0.24, 0.23, 0.36], kind: KINDS.gloss, open: 1 });
      drawOut(welder, [[sign * 4.1, 2.9], [sign * 2.4, high]], 0.4, -long, GLOSS_GREY);
      for (const along of [-1.2, -long + 1.2]) {
        triangle(welder, [sign * 2.7, 0.16, along], [sign * 3.55, 0.65, along - 0.7], [sign * 3.55, 0.65, along + 0.7], BLACK);
      }
    }
    // The bright rounded rim halfway.
    const pieces = 3 + detail * 3;
    const middle = [0, 1.75];
    welder.skin([roundedPlaces(middle, [4, 1.68], 1.2, -long * 0.52, pieces), roundedPlaces(middle, [3.8, 1.58], 1.1, -long * 0.52, pieces)], lampLook([0.7, 0.66, 1], 0.34), { isRound: true, sharp: 0.9 });
    welder.skin([roundedPlaces(middle, [4.8, 2.2], 0.9, -long * 0.52 + 0.1, pieces), roundedPlaces(middle, [4, 1.68], 1.2, -long * 0.52 + 0.1, pieces), roundedPlaces(middle, [4, 1.68], 1.2, -long * 0.52 - 0.1, pieces), roundedPlaces(middle, [4.8, 2.2], 0.9, -long * 0.52 - 0.1, pieces)], { colour: [0.2, 0.19, 0.24], kind: KINDS.gloss, open: 1 }, { isRound: true, sharp: 0.7 });
    buildWheelDoor(welder, { floor: 0.02, z: -long, half: 3.9, high: 2.9, gap: 2.5, wall: { colour: [0.3, 0.29, 0.3], kind: KINDS.gloss, open: 1 }, box: [-half, half, 0, high] });
    welder.box([0, high - 0.06, -long * 0.75], [2.4, 0.08, 0.3], lampLook([1, 0.8, 0.7], 0.5));
  });
}

// The round hall: a white floor round a sunken pit, a bench along walls that lean in,
// with dark gaps between them, two pillars with red strips and a broad milky pane.
function buildRoundHall(welder) {
  const { detail } = welder;
  const [x, z] = ROUND.middle;
  const { radius, floor, roof } = ROUND;
  const sides = [32, 48, 80][detail];
  const place = (angle, far, y) => {
    return [x + Math.cos(angle) * far, y, z + Math.sin(angle) * far];
  };
  const awayFrom = (angle, gap) => {
    return Math.abs(Math.atan2(Math.sin(angle - gap), Math.cos(angle - gap)));
  };
  const ring = (from, to, rows, look) => {
    for (let row = 0; row < rows.length - 1; row += 1) {
      const [far, y] = rows[row];
      const [nextFar, nextY] = rows[row + 1];
      const up = row * 2;
      const high = Math.hypot(nextFar - far, nextY - y);
      welder.quad(place(from, far, y), place(to, far, y), place(to, nextFar, nextY), place(from, nextFar, nextY), look, [[from * radius, up], [to * radius, up], [to * radius, up + high], [from * radius, up + high]]);
    }
  };
  const wall = { colour: [0.8, 0.79, 0.8], kind: KINDS.gloss, open: 1 };
  // Closes the cut through the bench and the wall over it at one angle. Both outlines
  // are [distance from the middle, height] and filled from a place inside them.
  const closeBench = (angle) => {
    const bench = [[1.4, 0], [1.6, 0.44], [2.1, 0.54], [2.26, 0.68], [2.1, 0.8], [0.4, 0.84], [-0.3, 0.84], [-0.3, 0]];
    const back = [[0.4, 0.84], [0.55, 0.8], [0.1, 1.6], [0, 2.6], [0, 3.3], [-0.3, 3.3], [-0.3, 0.84]];
    for (const [outline, inside] of [[bench, [1.2, 0.64]], [back, [-0.1, 2]]]) {
      const line = outline.map(([far, y]) => {
        return place(angle, radius - far, floor + y);
      });
      welder.skin([line, line.map(() => {
        return place(angle, radius - inside[0], floor + inside[1]);
      })], GLOSS_WHITE, {
        isRound: true,
        sheetAt([placeX, y, placeZ]) {
          return [Math.hypot(placeX - x, placeZ - z), y];
        },
      });
    }
  };
  for (let index = 0; index < sides; index += 1) {
    const from = (index / sides) * Math.PI * 2;
    const to = ((index + 1) / sides) * Math.PI * 2;
    const angle = (from + to) / 2;
    // Two ways lead out: back to the lock (-x) and on to the violet way (-z).
    const isLock = awayFrom(angle, Math.PI) < 0.42;
    const isWay = awayFrom(angle, Math.PI * 1.5) < 0.24;
    const upper = [[radius, floor + 3.3], [radius - 0.5, floor + 4], [radius - 1.9, roof - 0.4], [radius - 3, roof]];
    if (isLock || isWay) {
      ring(from, to, upper, wall);
    } else {
      const isGap = [0.52, -0.52, 2.2, -2.2, 1.35].some((gap) => {
        return awayFrom(angle, gap) < 0.07;
      });
      let look = wall;
      let back = 0;
      if (isGap) {
        look = DARK;
        back = 0.25;
      }
      if (isGap) {
        // The gap lies deeper than the wall: its two sides are closed.
        for (const side of [from, to]) {
          const steps = [[0.55, 0.8], [0.1, 1.6], [0, 2.6], [0, 3.3], [0.5, 4], [1.9, roof - 0.4 - floor], [3, roof - floor]];
          for (let step = 0; step < steps.length - 1; step += 1) {
            const [near, low] = steps[step];
            const [nextNear, top] = steps[step + 1];
            welder.quad(place(side, radius - near, floor + low), place(side, radius - near + 0.27, floor + low), place(side, radius - nextNear + 0.27, floor + top), place(side, radius - nextNear, floor + top), DARK);
          }
        }
      }
      ring(from, to, [[radius - 0.55 + back, floor + 0.8], [radius - 0.1 + back, floor + 1.6], [radius + back, floor + 2.6], [radius + back, floor + 3.3], [radius - 0.5 + back, floor + 4], [radius - 1.9 + back, roof - 0.4], [radius - 3, roof]], look);
      // The bench with its thick edge, over a dark gap with short legs in it.
      ring(from, to, [[radius - 0.4 + back * 1.6, floor + 0.84], [radius - 2.1, floor + 0.8], [radius - 2.26, floor + 0.68], [radius - 2.1, floor + 0.54], [radius - 1.6, floor + 0.44]], GLOSS_WHITE);
      ring(from, to, [[radius - 1.6, floor + 0.44], [radius - 1.4, floor]], BLACK);
      if (index % 3 === 0) {
        welder.bar(place(angle, radius - 1.95, floor + 0.5), place(angle, radius - 1.5, floor), 0.1, 0.24, FRAME, { up: [0, 1, 0] });
      }
    }
    // Where the bench stops beside a way out, its end and the wall's are closed.
    for (const [edge, aside] of [[from, -1], [to, 1]]) {
      const next = angle + (aside * Math.PI * 2) / sides;
      const isNextOpen = awayFrom(next, Math.PI) < 0.42 || awayFrom(next, Math.PI * 1.5) < 0.24;
      if (!isLock && !isWay && isNextOpen) {
        closeBench(edge);
      }
    }
    // The floor round the pit, the pit's white rim, its dark side, and short feet.
    welder.quad(place(from, 2.75, floor), place(to, 2.75, floor), place(to, radius + 0.3, floor), place(from, radius + 0.3, floor), wall, [from, to].map((turn) => {
      return [Math.cos(turn) * 2.75, Math.sin(turn) * 2.75];
    }).concat([to, from].map((turn) => {
      return [Math.cos(turn) * radius, Math.sin(turn) * radius];
    })));
    ring(from, to, [[3.1, floor + 0.01], [3, floor + 0.22], [2.72, floor + 0.26], [2.5, floor + 0.2], [2.46, floor + 0.06]], GLOSS_WHITE);
    ring(from, to, [[2.46, floor + 0.06], [2.6, floor - 0.6]], BLACK);
    if (index % 4 === 0) {
      welder.bar(place(angle, 2.5, floor), place(angle, 2.1, floor - 0.6), 0.1, 0.2, FRAME);
    }
  }
  const flat = {
    sheetAt([placeX, , placeZ]) {
      return [placeX, placeZ];
    },
  };
  welder.turned([x, floor - 0.6, z], [0, 1, 0], [[0, 0.02], [0, 2.62]], sides, GLOSS_BLACK, flat);
  welder.turned([x, floor - 0.6, z], [0, 1, 0], [[0, 1.3], [0.12, 1.24], [0.14, 0.7], [0.3, 0.6], [0.32, 0.02]], sides, GLOSS_GREY, flat);
  welder.turned([x, roof, z], [0, 1, 0], [[0, 0.02], [0, radius - 2.9]], sides, GREY, flat);
  // Square lamps in the ceiling, in a ring.
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) / 8) * Math.PI * 2;
    welder.within(place(angle, 5, roof - 0.14), [Math.cos(angle), 0, Math.sin(angle)], [0, 1, 0], [-Math.sin(angle), 0, Math.cos(angle)], () => {
      welder.box([0, 0.02, 0], [2, 0.16, 2], GREY);
      welder.box([0, -0.08, 0], [1.6, 0.08, 1.6], WHITE_LAMP);
    });
  }
  // The pillars, and between them a pane as wide as a door.
  for (const angle of [-0.3, 0.3]) {
    const at = place(angle, radius - 1.3, 0);
    welder.box([at[0], (floor + roof) / 2, at[2]], [1, roof - floor, 1.1], GLOSS_GREY);
    welder.box([at[0] - 0.52, floor + 3, at[2]], [0.08, 3.2, 0.42], RED);
    welder.box([at[0] - 0.5, floor + 3.4, at[2]], [0.2, 0.36, 1.2], GLOSS_WHITE);
  }
  const paneX = x + radius - 1.2;
  welder.box([paneX, floor + 2.7, z], [0.3, 3.5, 4.3], GLOSS_WHITE);
  welder.box([paneX - 0.17, floor + 2.7, z], [0.06, 3, 3.7], lampLook([0.86, 0.9, 0.92], 0.34));
  welder.box([paneX - 0.24, floor + 1.02, z], [0.4, 0.2, 4], GLOSS_BLACK);
}

// A straight stretch of the violet way, along its own -z from z = 0 with its middle
// at x = 0, open to the bend at `openAt`: a bridge of grids with a rail on each side, white benches that glow, and
// walls of slits that lean outwards.
function buildStretch(welder, long, openAt) {
  const { detail } = welder;
  const { high } = VIOLET;
  welder.quad([-4, -0.7, 0], [4, -0.7, 0], [4, -0.7, -long], [-4, -0.7, -long], GLOSS_BLACK);
  // Under the grid, the end where the door is.
  const shut = -long - openAt;
  welder.quad([-4, -0.7, shut], [4, -0.7, shut], [4, 0.02, shut], [-4, 0.02, shut], GLOSS_BLACK);
  welder.quad([-1.7, 0.01, 0], [1.7, 0.01, 0], [1.7, 0.01, -long], [-1.7, 0.01, -long], GRID, [[0, 0], [3.4, 0], [3.4, long], [0, long]]);
  for (const sign of [-1, 1]) {
    welder.bar([sign * 1.74, -0.05, 0], [sign * 1.74, -0.05, -long], 0.14, 0.22, FRAME, { hasEnds: true });
    drawOut(welder, [[sign * 1.86, -0.7], [sign * 1.9, -0.1], [sign * 2.7, 0.86], [sign * 2.95, 0.98], [sign * 3.9, 1.04]], 0, -long, GLOSS_WHITE, { sharp: 0.6 });
    welder.quad([sign * 3.9, 1.04, 0], [sign * 3.9, 1.04, -long], [sign * 3.9, 1.2, -long], [sign * 3.9, 1.2, 0], BLACK);
    buildSlatWall(welder, [sign * 3.7, 1.2], [sign * 4.02, 3.05], 0, -long, VIOLET_SLATS);
    // Over them a slanted ceiling with dark three-cornered fields.
    drawOut(welder, [[sign * 4.02, 3.05], [sign * 3.7, 3.25], [sign * 1.9, high], [0, high]], 0, -long, { colour: [0.26, 0.25, 0.36], kind: KINDS.gloss, open: 1 });
    const count = Math.round(long / 5);
    for (let index = 0; index < count; index += 1) {
      const middle = (-long * (index + 0.5)) / count;
      const size = long / count / 2 - 0.35;
      const low = [sign * 3.4, 3.39];
      const top = [sign * 2.1, 4.24];
      welder.quad([low[0], low[1], middle + size], [low[0], low[1], middle - size], [top[0], top[1], middle - size * 0.55], [top[0], top[1], middle + size * 0.55], GLOSS_BLACK);
    }
    // The rail: posts bent outwards, with a bar on top.
    const posts = Math.max(2, Math.round(long / 2.6));
    for (let post = 0; post <= posts; post += 1) {
      const along = -0.2 - ((long - 0.4) * post) / posts;
      welder.pipe([[sign * 1.72, 0, along], [sign * 1.98, 0.36, along], [sign * 1.82, 0.98, along]], 0.045, BLACK, 4 + detail);
    }
    welder.bar([sign * 1.82, 1, -0.2], [sign * 1.82, 1, -long + 0.2], 0.07, 0.07, BLACK, { hasEnds: true });
  }
  // What the open end shows round the outline of the walls.
  for (const sign of [-1, 1]) {
    welder.quad([sign * 4.1, 3.05, openAt], [sign * 4.02, 3.05, openAt], [sign * 1.9, high, openAt], [sign * 4.1, high, openAt], GLOSS_GREY);
    closeEnd(welder, [[sign * 1.86, -0.7], [sign * 1.9, -0.1], [sign * 2.7, 0.86], [sign * 2.95, 0.98], [sign * 3.7, 1.2], [sign * 4.02, 3.05], [sign * 4.1, 3.05], [sign * 4.1, -0.7]], [sign * 3.85, 0.6], openAt, GLOSS_WHITE);
  }
  welder.quad([-1.9, -0.7, openAt], [1.9, -0.7, openAt], [1.9, 0.01, openAt], [-1.9, 0.01, openAt], BLACK);
  for (let along = -1.4; along > -long; along -= 3.2) {
    for (const x of [-0.24, 0.24]) {
      welder.box([x, high - 0.02, along], [0.14, 0.05, 0.14], lampLook([0.8, 0.72, 1], 1));
    }
  }
}

// The violet way with its bend.
function buildViolet(welder) {
  const { floor, high, first, bend, second } = VIOLET;
  const { detail } = welder;
  const pale = { colour: [0.42, 0.4, 0.5], kind: KINDS.gloss, open: 1 };
  const door = { half: [1.45, 1.42], round: 0.5, deep: 0.8, frame: GLOSS_GREY, wall: pale, box: [-4.1, 4.1, 0, high] };
  const lamp = lampLook([0.86, 0.82, 1], 1);
  const middleX = (first[0] + first[1]) / 2;
  const nextX = (second[0] + second[1]) / 2;
  const long = second[2] - second[3];
  welder.within([middleX, floor, first[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    buildStretch(welder, first[2] - first[3], first[3] - first[2]);
    buildDoorway(welder, { ...door, middle: [0, 1.46], z: 0 });
    for (const x of [-3, 3]) {
      welder.quad([x - 1.2, 0, 0.02], [x + 1.2, 0, 0.02], [x + 1.2, 1, 0.02], [x - 1.2, 1, 0.02], BLACK);
    }
  });
  welder.within([nextX, floor, second[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
    buildStretch(welder, long, 0);
    // The far wall, with the way out into the light.
    buildDoorway(welder, { ...door, middle: [0, 1.46], z: -long });
    welder.box([0, 3.6, -long + 0.12], [4.4, 0.2, 0.12], BLACK);
    welder.box([0, 3.6, -long + 0.22], [1.5, 0.12, 0.12], lamp);
    for (const x of [-1.95, 1.95]) {
      welder.box([x, 1.6, -long + 0.1], [0.18, 1, 0.1], BLACK);
      welder.box([x * 1.14, 2.4, -long + 0.1], [0.07, 0.07, 0.06], lampLook([1, 0.5, 0.1], 0.9));
      welder.box([x * 1.14, 2.2, -long + 0.1], [0.07, 0.07, 0.06], lampLook([1, 0.3, 0.1], 0.9));
    }
  });
  // The bend: a white floor, benches with rounded corners, tables, and square lamps.
  const [left, right, front, back] = bend;
  // Dark blocks right under the joints of the floor, where a hair's breadth stays open.
  for (const [middle, z] of [[middleX, front], [nextX, back]]) {
    for (const side of [-2, 2]) {
      welder.box([middle + side, floor - 0.09, z], [0.7, 0.1, 0.5], BLACK);
    }
  }
  const width = right - left;
  welder.quad([left, floor, front], [right, floor, front], [right, floor, back], [left, floor, back], GLOSS_WHITE, [[0, 0], [width, 0], [width, front - back], [0, front - back]]);
  welder.quad([left, floor + high, front], [right, floor + high, front], [right, floor + high, back], [left, floor + high, back], GLOSS_GREY);
  // One wall towards the round hall, one towards the bright one, and the two ends:
  // each from a corner to a corner, seen from inside.
  for (const [from, to] of [[[left, front], [first[0], front]], [[right, back], [second[1], back]], [[right, front], [right, back]], [[left, back], [left, front]]]) {
    const long2 = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const along = [(to[0] - from[0]) / long2, 0, (to[1] - from[1]) / long2];
    const inward = [along[2], 0, -along[0]];
    let sense = 1;
    const middle = [(from[0] + to[0]) / 2 + inward[0], (from[1] + to[1]) / 2 + inward[2]];
    if (middle[0] < left || middle[0] > right || middle[1] > front || middle[1] < back) {
      sense = -1;
    }
    welder.within([from[0], floor, from[1]], inward.map((value) => {
      return value * sense;
    }), [0, 1, 0], along, () => {
      drawOut(welder, [[1.5, 0], [1.6, 0.4], [1.4, 0.8], [0.3, 0.95]], 0, long2, GLOSS_WHITE, { sharp: 0.6 });
      for (const end of [0.01, long2 - 0.01]) {
        closeEnd(welder, [[1.5, 0], [1.6, 0.4], [1.4, 0.8], [0.3, 0.95], [0, 1.8], [0.1, 3], [0.9, high], [-0.02, high], [-0.02, 0]], [0.05, 1.4], end, pale);
      }
      drawOut(welder, [[0.3, 0.95], [0, 1.8], [0.1, 3], [0.9, high]], 0, long2, pale, { sharp: 0.7 });
      for (let place = 2.6; place < long2 - 1; place += 4.4) {
        const pieces = 2 + detail * 2;
        welder.within([0.05, 2.2, place], [0, 0, 1], [0, 1, 0], [1, 0, 0], () => {
          welder.skin([roundedPlaces([0, 0], [0.62, 0.55], 0.2, 0, pieces), roundedPlaces([0, 0], [0.58, 0.5], 0.18, 0.16, pieces), roundedPlaces([0, 0], [0.44, 0.38], 0.14, 0.14, pieces)], BLACK, { isRound: true });
          welder.box([0, 0, 0.08], [0.86, 0.74, 0.1], lampLook([1, 0.94, 0.86], 0.95));
        });
      }
    });
  }
  // A leaning frame halfway, like a gate without a door.
  welder.within([64.8, floor, (front + back) / 2], [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    const half = (front - back) / 2;
    buildDoorway(welder, { middle: [0, 1.8], half: [2.5, 1.78], round: 0.9, z: 0, deep: 1.1, frame: GLOSS_WHITE, wall: { colour: [0.36, 0.24, 0.34], kind: KINDS.gloss, open: 1 }, box: [-half, half, 0, high] });
  });
  for (const [x, z] of [[60, -309], [70.2, -309.4]]) {
    const sides = [12, 20, 32][detail];
    welder.turned([x, floor, z], [0, 1, 0], [[0, 0.7], [0.08, 0.66], [0.1, 0.3], [0.84, 0.26], [0.9, 1.1], [0.98, 1.2], [1.06, 1.14], [1.08, 0.02]], sides, GLOSS_WHITE, { sharp: 0.7 });
    welder.box([x + 0.3, floor + 1.14, z], [0.5, 0.1, 0.36], BLACK);
  }
}

// What lies between the white hall and the violet way.
export function buildRoundRooms(welder) {
  buildLock(welder);
  buildRoundHall(welder);
}

export function buildVioletWay(welder) {
  buildViolet(welder);
}
