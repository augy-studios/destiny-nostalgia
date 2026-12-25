// Explore: what the hall of the Hall of Two Souls has besides the game's scene.
// Seen in the pictures of the real place: the deep moulded rim and the free
// hanging rings of the ceiling, the pale pillars between the boulders, ivy that
// falls from the wall beside the trees, the bowls beside the sun disc, the rings
// and spokes of the disc, and the resting stone figure under the west wall.
// Guesses: the arches round two of the doorways, the ribs that run from the pillars up to the ceiling (their shape is
// that of the ribs in the Queenswalk next door), and all of the east side.
import { add, around, bend } from "../../play/the-vault-scene-shapes.js";

const PALE = { colour: [0.60, 0.565, 0.455], kind: 0 };
const DOOR_STONE = { colour: [0.19, 0.18, 0.14], kind: 0 };
const STONE = { colour: [0.27, 0.26, 0.205], kind: 0 };
const BRONZE = { colour: [0.12, 0.108, 0.075], kind: 1 };
const DARK = { colour: [0.05, 0.047, 0.035], kind: 1 };
const GOLD = { colour: [0.78, 0.68, 0.44], kind: 1 };
const SILVER = { colour: [0.62, 0.64, 0.62], kind: 1 };
const BANNER = { colour: [0.205, 0.168, 0.08], kind: 4 };
// The metal of the ceiling: old, with only its edges bright.
const OLD_GOLD = { colour: [0.36, 0.31, 0.20], kind: 1 };
const OLD_SILVER = { colour: [0.34, 0.35, 0.33], kind: 1 };

// The game's sun disc and how much larger the real one is: `before` is the
// height of its middle in the game, `height` where it is here.
export const DISC = { before: 8.6, height: 9.5, scale: 1.3 };
const DISC_FACE = -27.86;

// A square bar bent along `places`, laid with its broad side to `facing`.
function bar(shaper, places, wide, deep, look, facing) {
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]];
  const rows = places.map((place, index) => {
    const before = places[Math.max(0, index - 1)];
    const after = places[Math.min(places.length - 1, index + 1)];
    const ahead = add(after, before, -1);
    const front = facing(place);
    // Square to the way it runs and to where it faces.
    const side = [ahead[1] * front[2] - ahead[2] * front[1], ahead[2] * front[0] - ahead[0] * front[2], ahead[0] * front[1] - ahead[1] * front[0]];
    const long = Math.max(0.0001, Math.hypot(...side));
    return corners.map(([across, forward]) => {
      return add(add(place, side, (across * wide) / 2 / long), front, (forward * deep) / 2);
    });
  });
  for (let edge = 0; edge < 4; edge += 1) {
    shaper.grid(rows.map((row) => { return [row[edge], row[edge + 1]]; }), look);
  }
}

// The way from a place to the middle of the hall, level.
function inward([x, , z]) {
  const far = Math.max(0.001, Math.hypot(x, z));
  return [-x / far, 0, -z / far];
}

/* ---- The ceiling ---- */

// Rolls of dark bronze round the dish, flat rings that hang free under it, the
// rods between them, small balls, and little stars of light.
function buildCeiling(shaper, { random, share, spots }) {
  // The rim: two deep rolls with a groove between them, lit on their inner side.
  const rim = [[12.3, 15.35], [12.45, 14.75], [12.8, 14.35], [13.25, 14.25], [13.6, 14.5], [13.75, 14.95], [13.95, 15.05], [14.15, 14.8], [14.5, 14.65], [14.85, 14.8], [15.0, 15.3], [15.1, 16.4], [15.2, 17.4]];
  shaper.turned([0, 0, 0], rim, BRONZE, 80);
  for (const [radius, height, thick] of [[12.42, 14.78, 0.05], [13.72, 14.9, 0.045], [14.98, 15.1, 0.05]]) {
    shaper.hoop([0, height, 0], [0, 1, 0], radius, thick * 0.8, OLD_GOLD, { steps: 80, sides: 4 });
  }
  // What closes the dish over the globe: a shallow cup with a rose in it.
  shaper.turned([0, 0, 0], [[2.45, 17.38], [2.2, 17.75], [1.5, 17.95], [0.02, 18.0]], BRONZE, 40);
  for (const [radius, height] of [[2.0, 17.72], [1.35, 17.86], [0.5, 17.9]]) {
    shaper.hoop([0, height, 0], [0, 1, 0], radius, 0.05, OLD_GOLD, { steps: 40, sides: 5 });
  }
  // The free rings, each a flat band on edge, some of them broken off.
  const rings = [[3.9, 15.9, 0, 360, OLD_GOLD], [4.7, 15.2, 20, 215, OLD_SILVER], [5.9, 14.95, 0, 360, OLD_SILVER], [7.9, 15.15, 150, 480, OLD_GOLD], [8.35, 14.85, 0, 360, OLD_GOLD], [9.2, 15.2, 60, 300, OLD_SILVER], [10.9, 14.95, 0, 360, BRONZE], [11.2, 14.75, 200, 440, OLD_GOLD]];
  for (const [radius, height, start, end, look] of rings) {
    shaper.band([0, height, 0], [0, 1, 0], radius, { wide: 0.05, deep: 0.15, start, end, steps: 72 }, look);
  }
  // Rods that hold them, in uneven steps, with balls on them.
  for (let index = 0; index < 15; index += 1) {
    const degrees = index * 24 + random() * 9;
    const inner = 3.9 + (index % 3) * 1.5;
    const outer = 9.2 + (index % 2) * 1.9;
    const middle = (inner + outer) / 2;
    shaper.tube(bend(shaper.THREE, [around(degrees, inner, 15.5), around(degrees + 5, middle, 15.0), around(degrees + 13, outer, 14.95)], 10), 0.03, BRONZE, { sides: 4 });
    shaper.ball(around(degrees + 5, middle, 14.96), 0.13 + random() * 0.07, STONE, 1);
    if (index % 4 === 0) {
      // A small round eye hanging on edge, as in the picture's upper left.
      const eye = around(degrees + 13, outer, 14.72);
      shaper.hoop(eye, [0.2, 1, 0.1], 0.24, 0.05, OLD_SILVER, { steps: 16, sides: 5 });
    }
  }
  // The little stars: dew on the dish and the rings.
  for (let index = 0; index < 90 * share; index += 1) {
    const [radius, height] = rings[index % rings.length];
    spots.sparks.push({ at: around(random() * 360, radius + (random() - 0.5) * 0.2, height - 0.08), size: 0.12 + random() ** 3 * 0.34, colour: [[0.95, 0.95, 0.85], [1.0, 0.84, 0.55]][index % 2] });
  }
}

/* ---- The walls ---- */

// A worn moulded arch round the mouth of a doorway, over the thin edge that the
// game's passage ends in.
function buildDoorArch(shaper, degrees, tall) {
  const angle = (degrees * Math.PI) / 180;
  const outline = [[-3.95, 0], [-3.95, 1.5], [-3.95, 3], [-3.8, 4.6], [-2.38, 6.2], [0, 7.05], [2.38, 6.2], [3.8, 4.6], [3.95, 3], [3.95, 1.5], [3.95, 0]];
  const at = (across, height, out) => { return [Math.sin(angle) * out + Math.cos(angle) * across, height * tall, Math.cos(angle) * out - Math.sin(angle) * across]; };
  const facing = () => { return [-Math.sin(angle), 0, -Math.cos(angle)]; };
  bar(shaper, bend(shaper.THREE, outline.map(([across, height]) => { return at(across, height, 16.75); }), 34), 0.62, 0.5, DOOR_STONE, facing);
  bar(shaper, bend(shaper.THREE, outline.map(([across, height]) => { return at(across * 1.05, height * 1.03, 16.5); }), 34), 0.2, 0.24, DOOR_STONE, facing);
}

// Ribs that grow out of the pillars, cross over the wall and run on to the rim.
function buildRibs(shaper) {
  for (let index = 0; index < 24; index += 1) {
    const degrees = index * 15 + 7.5;
    const isByDisc = Math.abs(degrees - 180) < 34;
    if (!isByDisc) {
      const long = bend(shaper.THREE, [around(degrees, 23.2, 10.9), around(degrees, 22.7, 12.8), around(degrees, 21.2, 14.8), around(degrees, 18.6, 16.2), around(degrees, 15.1, 16.6)], 16);
      bar(shaper, long, 0.46, 0.5, STONE, inward);
      bar(shaper, long.map((place) => { return add(place, inward(place), 0.27); }), 0.16, 0.12, STONE, inward);
      if (Math.abs(degrees + 7.5 - 180) > 40) {
        // Two bent arms that meet over the niche in a point, turned outwards.
        for (const side of [-1, 1]) {
          const arm = [[0, 11.1], [0.9, 12.0], [2.6, 12.8], [5.0, 14.0], [6.6, 15.6], [7.3, 17.3]].map(([turned, height]) => {
            return around(degrees + 7.5 + side * (7.5 - turned), 23.75 - (height - 11) * 0.03, height);
          });
          bar(shaper, bend(shaper.THREE, arm, 14), 0.3, 0.3, STONE, inward);
        }
      }
    }
  }
}

// A slim pale pillar of four shafts, with a head that opens like a flower.
function buildPillar(shaper, degrees, radius, tall) {
  const at = around(degrees, radius);
  shaper.box(at, [1.35, 0.5, 1.35], PALE, degrees);
  shaper.box([at[0], 0.5, at[2]], [1.05, 0.25, 1.05], PALE, degrees);
  shaper.box([at[0], 0.75, at[2]], [0.62, tall - 2.2, 0.62], PALE, degrees);
  for (const [across, out] of [[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33]]) {
    const angle = (degrees * Math.PI) / 180;
    const foot = [at[0] + Math.cos(angle) * across + Math.sin(angle) * out, 0.75, at[2] - Math.sin(angle) * across + Math.cos(angle) * out];
    shaper.tube([foot, [foot[0], tall - 1.4, foot[2]]], 0.13, PALE, { sides: 7 });
  }
  shaper.turned([at[0], tall - 1.5, at[2]], [[0.5, 0], [0.62, 0.06], [0.62, 0.16], [0.5, 0.24], [0.52, 0.6], [0.66, 1.0], [0.92, 1.36], [0.96, 1.5]], PALE, 16);
  shaper.box([at[0], tall, at[2]], [2.0, 0.42, 1.7], PALE, degrees);
  shaper.box([at[0], tall + 0.42, at[2]], [1.5, 11.4 - tall, 1.2], STONE, degrees);
}

// A hanging bowl on a bracket, with what grows out of it.
function buildBowl(shaper, degrees, radius, height, { random, share, spots }) {
  const at = around(degrees, radius, height);
  shaper.turned(at, [[0.02, -0.5], [0.16, -0.46], [0.2, -0.3], [0.34, -0.22], [0.36, -0.1], [0.62, 0.04], [0.86, 0.34], [0.94, 0.62], [1.02, 0.66], [1.02, 0.78], [0.9, 0.78], [0.86, 0.68], [0.02, 0.66]], DARK, 22);
  shaper.tube([add(at, inward(at), -1.6), add(add(at, inward(at), -0.7), [0, 0.1, 0]), at], 0.09, DARK, { sides: 5 });
  for (let index = 0; index < 50 * share; index += 1) {
    const turn = random() * 6.3;
    const hang = random() ** 2 * 3.1;
    const reach = 0.55 + random() * 0.55;
    spots.leaves.push({
      at: [at[0] + Math.cos(turn) * reach, height + 0.9 - hang, at[2] + Math.sin(turn) * reach], size: 0.34 + random() * 0.4,
      turn: [-1.1 + random() * 1.5, random() * 6.3, random() * 6.3], colour: [[0.20, 0.215, 0.10], [0.11, 0.125, 0.06], [0.07, 0.08, 0.045]][index % 3], tile: 0,
    });
  }
}

// The great round planter before the pale wall, and a dark bowl on a foot, both
// full of ferns.
function buildPlanters(shaper, { random, share, spots }) {
  const planter = [-15.7, 0, -14.3];
  shaper.turned(planter, [[2.55, 0], [2.55, 0.14], [2.42, 0.2], [2.42, 1.78], [2.56, 1.84], [2.58, 2.04], [2.3, 2.06], [2.26, 1.8], [0.02, 1.9]], PALE, 44);
  shaper.turned([-12.9, 0, -15.6], [[0.95, 0], [0.95, 0.95], [1.02, 0.98], [1.02, 1.1], [0.86, 1.1], [0.02, 1.0]], PALE, 28);
  const bowl = [-17.3, 0, 0.4];
  shaper.turned(bowl, [[0.7, 0], [0.7, 0.2], [0.46, 0.3], [0.34, 0.8], [0.42, 1.2], [0.9, 1.5], [1.3, 1.9], [1.42, 2.02], [1.42, 2.16], [1.25, 2.16], [0.02, 2.0]], DARK, 26);
  for (const [[x, , z], reach, height, count] of [[planter, 2.2, 1.95, 90], [[-12.9, 0, -15.6], 0.8, 1.05, 16], [bowl, 1.2, 2.1, 46]]) {
    for (let index = 0; index < count * share; index += 1) {
      const turn = random() * 6.3;
      const far = Math.sqrt(random()) * reach;
      const size = 0.55 + random() * 0.75;
      // Blades that stand up, and fans that lean out over the edge.
      const isBlade = index % 3 !== 0;
      let turned = [-1.0 + random() * 0.6, turn, 0];
      if (isBlade) {
        turned = [0, random() * 6.3, 0];
      }
      spots.leaves.push({ at: [x + Math.sin(turn) * far, height + size * 0.4, z + Math.cos(turn) * far], size, turn: turned, colour: [[0.17, 0.18, 0.085], [0.10, 0.115, 0.055], [0.13, 0.12, 0.06]][index % 3], tile: Number(isBlade) });
    }
  }
}

// Ivy that falls down the wall in ropes: long at the middle of the curtain.
function hangIvy(shaper, [degrees, wide, top, low, away = 22.9], { random, share, spots }) {
  const ropes = Math.round(9 * share) + 3;
  for (let rope = 0; rope < ropes; rope += 1) {
    const turn = degrees + (random() + random() - 1) * wide;
    const radius = away - random() * 1.3;
    const end = low + random() ** 1.5 * (top - low) * 0.6;
    const places = Array.from({ length: 8 }, (unused, step) => {
      const down = step / 7;
      return around(turn + Math.sin(down * 5 + rope) * 0.5, radius + Math.sin(down * 3 + rope * 2) * 0.2, top + (end - top) * down);
    });
    shaper.tube(places, (part) => { return 0.05 - part * 0.035; }, { colour: [0.10, 0.09, 0.055], kind: 3 }, { sides: 4 });
    const count = (top - end) * 9 * share;
    for (let index = 0; index < count; index += 1) {
      const down = random();
      const from = places[Math.floor(down * 6.99)];
      const height = top + (end - top) * down;
      const loose = 0.2 + 0.5 * Math.sin(down * 3.1);
      // The outermost leaves catch the lamp.
      let colour = [0.075, 0.088, 0.042];
      if (random() < 0.42) {
        colour = [0.17, 0.185, 0.08];
      }
      spots.leaves.push({ at: [from[0] + (random() - 0.5) * loose * 2, height, from[2] + (random() - 0.5) * loose * 2], size: 0.35 + random() * 0.55, turn: [-0.9 + random() * 1.2, random() * 6.3, random() * 6.3], colour, tile: 0 });
    }
  }
}

// The stone figure that lies on a low bench under the west wall, worn smooth.
function buildRestingFigure(shaper) {
  const degrees = -57;
  const place = (across, height, forward) => { return around(degrees + (across / 20.2) * 57.3, 20.2 - forward, height); };
  const bench = [[0, 0.62], [0.12, 0.66], [0.2, 0.5], [0.46, 0.5], [0.52, 0.62], [0.6, 0.62], [0.6, -0.5]];
  const steps = Array.from({ length: 15 }, (unused, step) => { return step / 7 - 1; });
  shaper.grid(bench.map(([height, forward]) => { return steps.map((across) => { return place(across * 2.2, height, forward); }); }), PALE, { isTurned: true });
  // One long soft body: head, shoulder, hip and drawn up knees.
  const body = [[-1.75, 0.2, 0.86], [-1.5, 0.25, 0.9], [-1.25, 0.15, 0.82], [-1.0, 0.34, 0.86], [-0.6, 0.31, 0.82], [-0.2, 0.26, 0.76], [0.2, 0.34, 0.82], [0.6, 0.3, 0.84], [1.0, 0.22, 0.98], [1.3, 0.17, 0.82], [1.65, 0.12, 0.7], [1.85, 0.03, 0.66]];
  const rows = body.map(([across, thick, height]) => {
    return Array.from({ length: 12 }, (unused, step) => {
      const angle = (step / 12) * Math.PI * 2;
      return place(across, height + Math.sin(angle) * thick * 0.85, Math.cos(angle) * thick);
    });
  });
  shaper.grid(rows, PALE, { isRound: true });
  shaper.tube([place(-0.95, 1.05, 0.2), place(-0.6, 0.86, 0.42), place(-0.15, 0.72, 0.42), place(0.1, 0.74, 0.3)], 0.085, PALE, { sides: 6 });
}

// The second banner, across the hall from the first: a guess.
function buildEastBanner(shaper) {
  const degrees = 37;
  const out = 22.6;
  const place = (across, height, forward) => { return around(degrees + (across / out) * 57.3, out - forward, height); };
  const rows = Array.from({ length: 27 }, (unused, row) => {
    const share = row / 26;
    const half = 0.62 + 0.24 * (1 - share) ** 2;
    return Array.from({ length: 25 }, (nothing, column) => {
      const across = column / 12 - 1;
      // Torn off a hand's breadth higher at one side.
      const tear = (1 - share) * (0.5 * Math.max(0, across) + 0.16 * Math.sin(across * 11));
      return place(-across * half, 1.9 + share * 6.2 + tear, 0.2 + 0.07 * Math.sin(across * 12 + 1) * (0.4 + share) + 0.05 * Math.cos(across * 4 + share * 5));
    });
  });
  shaper.grid(rows, BANNER, { isTurned: true });
  shaper.tube([place(-1.0, 8.2, 0.2), place(0, 8.06, 0.34), place(1.0, 8.2, 0.2)], 0.07, GOLD, { sides: 6 });
  for (const [height, radius] of [[2.8, 0.6], [2.8, 0.42], [2.8, 0.16], [6.4, 0.24]]) {
    shaper.hoop(place(0, height, 0.36), inward(place(0, height, 0)), radius, 0.035, GOLD, { steps: 26, sides: 5 });
  }
}

// The low rail with its flowing lines, on the east side as on the west: a guess.
function buildEastRail(shaper) {
  const radius = 21.6;
  const [from, to] = [24, 92];
  const place = (degrees, height, forward = 0) => { return around(degrees, radius - forward, height); };
  const line = (height, forward) => { return Array.from({ length: 35 }, (unused, step) => { return place(from + ((to - from) * step) / 34, height, forward); }); };
  shaper.grid([line(0, 0.35), line(0.2, 0.35), line(0.22, 0.2), line(1.0, 0.2), line(1.02, 0.34), line(1.16, 0.34), line(1.16, -0.3), line(0, -0.3)], PALE, { isTurned: true });
  for (let index = 0; index < 13; index += 1) {
    const middle = from + 4 + index * 5;
    for (const size of [2.6, 2.1, 1.6]) {
      const arc = Array.from({ length: 13 }, (unused, step) => {
        const angle = (step / 12) * Math.PI;
        return place(middle + Math.cos(angle) * size, 0.24 + Math.sin(angle) * size * 0.29, 0.21);
      });
      shaper.tube(arc, 0.022, STONE, { sides: 4 });
    }
  }
  for (const degrees of [27, 52, 88]) {
    shaper.box(place(degrees, 0, 0.1), [0.9, 1.5, 0.9], PALE, degrees);
    shaper.turned(place(degrees, 1.5, 0.1), [[0.3, 0], [0.2, 0.08], [0.12, 0.2], [0.3, 0.42], [0.46, 0.7], [0.48, 0.95], [0.55, 1.05], [0.5, 1.08], [0.4, 0.98], [0.01, 0.9]], PALE, 18);
  }
}

// The great dark ring on the sun disc, the knobs on it, its spokes and its edge.
function buildDiscRings(shaper) {
  const middle = [0, DISC.height, DISC_FACE];
  const at = (radius, turn) => { return [Math.sin(turn) * radius, DISC.height + Math.cos(turn) * radius, DISC_FACE]; };
  shaper.band(middle, [0, 0, 1], 4.35, { wide: 0.13, deep: 0.1, steps: 90 }, DARK);
  shaper.band(middle, [0, 0, 1], 6.55, { wide: 0.1, deep: 0.1, steps: 90 }, DARK);
  for (let index = 0; index < 12; index += 1) {
    const turn = (index / 12) * Math.PI * 2 + 0.26;
    shaper.ball(at(4.35 + (index % 2) * 2.2, turn + 0.2), [0.17, 0.17, 0.1], DARK, 1);
    if (index % 2 === 0) {
      shaper.tube([at(4.4, turn), at(6.5, turn)], 0.055, DARK, { sides: 5 });
    } else if (index % 4 === 1) {
      shaper.tube([at(2.5, turn), at(4.3, turn)], 0.05, DARK, { sides: 5 });
    }
  }
  // A second frame stands behind the disc, set off to the left.
  shaper.band([-1.5, DISC.height - 0.3, -28.2], [0, 0, 1], 7.5, { wide: 0.22, deep: 0.3, start: 95, end: 265, steps: 50 }, STONE);
  shaper.band([-1.5, DISC.height - 0.3, -28.2], [0, 0, 1], 6.9, { wide: 0.1, deep: 0.3, start: 100, end: 260, steps: 50 }, DARK);
}

// Adds all of it to `shaper`; leaves, growth and small lights go into `spots`.
export function buildHallParts(shaper, tools) {
  const { random, share, spots } = tools;
  buildCeiling(shaper, tools);
  buildRibs(shaper);
  buildDoorArch(shaper, 120, 0.78);
  buildDoorArch(shaper, -120, 0.85);
  for (const [degrees, radius, tall] of [[107.5, 21.6, 8.4], [130.5, 21.2, 8.9], [137.5, 21.9, 8.4], [100, 22.2, 8.0]]) {
    buildPillar(shaper, degrees, radius, tall);
  }
  for (const [degrees, radius, height] of [[-146, 23.0, 5.3], [146, 23.2, 5.5], [52, 22.7, 5.0]]) {
    buildBowl(shaper, degrees, radius, height, tools);
  }
  for (const curtain of [[-109, 2.2, 10.8, 0.2, 19.8], [-108, 3.6, 10.5, 0.2], [-131, 2.8, 9.8, 1.0], [-150, 2.5, 9.5, 3.0], [-86, 4, 11, 3.4], [152, 3, 11.5, 4.5], [70, 5, 11.5, 4.2], [-15.5, 1.6, 10.5, 1.8], [16, 1.6, 10.5, 3.2]]) {
    hangIvy(shaper, curtain, tools);
  }
  buildPlanters(shaper, tools);
  buildRestingFigure(shaper);
  buildEastBanner(shaper);
  buildEastRail(shaper);
  buildDiscRings(shaper);
  // Black growth round the disc's right edge and over the lit walls, in clumps.
  for (const [degrees, height, wide, tall, count] of [[161, 7, 5, 6, 70], [60, 8.5, 7, 3, 50], [-70, 8.8, 5, 2.4, 40]]) {
    for (let index = 0; index < count * share; index += 1) {
      const turn = degrees + (random() + random() - 1) * wide;
      spots.growth.push({
        at: around(turn, 23.2 - random() * 1.2, Math.max(0.5, height + (random() + random() - 1) * tall)), size: 1.1 + random() * 1.4,
        turn: [(random() - 0.5) * 0.9, (turn * Math.PI) / 180 + Math.PI + (random() - 0.5) * 1.3, random() * 6.3], colour: [0.075, 0.075, 0.068], tile: 0,
      });
    }
  }
}
