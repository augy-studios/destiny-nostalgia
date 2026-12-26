// Explore: the round wall of the Hall of Two Souls and its ceiling. After a video of
// the real place the two long stretches beside the entrance are flat pale plaster
// with black joints and one broad dark pilaster each, over a high rail of broad
// half circles that lie one behind the other. Two dark bowls hang on each with ropes
// of ivy; urns on stands and heaps of fat pale jars stand before the rail; square
// pale piers end the wall beside the way in. On the west side hangs one tall banner.
// Over some nine metres everything is lost in black growth.
// From pictures: the deep moulded rim and the free hanging rings of the ceiling and
// the resting stone figure. Guesses: the ribs that run up from the wall.
import { add, around, bend } from "../../play/the-vault-scene-shapes.js";
import { ROOM } from "./the-vault-ground.js";
import { bar, buildBoulder, growBlack, hangRope, inward, KINDS, lyingTurned, plantGrass, some, soft, steps } from "./the-vault-tools.js";

const PLASTER = { colour: [0.56, 0.535, 0.445], kind: KINDS.plaster };
const PALE = { colour: [0.60, 0.57, 0.465], kind: KINDS.clean };
const MOULDING = { colour: [0.545, 0.515, 0.415], kind: KINDS.clean };
const GROOVE = { colour: [0.215, 0.20, 0.15], kind: KINDS.clean };
const DARK_WALL = { colour: [0.10, 0.098, 0.078], kind: KINDS.veined };
const PILASTER = { colour: [0.052, 0.054, 0.044], kind: KINDS.veined };
const JOINT = { colour: [0.018, 0.018, 0.015], kind: KINDS.earth };
const STONE = { colour: [0.27, 0.26, 0.205], kind: KINDS.veined };
const BRONZE = { colour: [0.12, 0.108, 0.075], kind: KINDS.bronze };
const BOWL = { colour: [0.085, 0.088, 0.078], kind: KINDS.veined };
const HOLE = { colour: [0.012, 0.012, 0.011], kind: KINDS.earth };
const MOUTH = { colour: [0.40, 0.375, 0.275], kind: KINDS.clean };
const BROWN_ROCK = { colour: [0.215, 0.195, 0.148], kind: KINDS.boulder };
const GOLD = { colour: [0.62, 0.53, 0.32], kind: KINDS.bronze };
const BANNER = { colour: [0.66, 0.565, 0.355], kind: KINDS.cloth };
const KERB_STONE = { colour: [0.10, 0.115, 0.12], kind: KINDS.veined };
// The metal of the ceiling: old, with only its edges bright.
const OLD_GOLD = { colour: [0.36, 0.31, 0.20], kind: KINDS.bronze };
const OLD_SILVER = { colour: [0.34, 0.35, 0.33], kind: KINDS.bronze };

const IVY = [[0.10, 0.105, 0.055], [0.19, 0.195, 0.10], [0.32, 0.32, 0.17]];
const DRY_GRASS = [[0.13, 0.14, 0.07], [0.20, 0.20, 0.095], [0.08, 0.09, 0.045]];

// How far to each side of a bay's middle its opening reaches, in degrees.
const OPENING = (Math.asin(ROOM.mouth / 24) * 180) / Math.PI;
// The two pale stretches of wall: where they begin and end, where the dark
// pilaster stands, the bowls, urns and heaps of jars, all in degrees.
const SIDES = [
  { from: 27.5, to: 87, pilaster: 53, bowls: [42.5, 63.5], urns: [50, 71], heaps: [30.5, 47, 69], bench: 58.5, joints: [36, 48.2, 57.8, 69, 80] },
  { from: -87, to: -33, pilaster: -59, bowls: [-48.5, -70], urns: [-44, -76], heaps: [-37.5, -73, -83.5], bench: null, joints: [-41.5, -53.5, -64.5, -76] },
];
const RAIL_RADIUS = 22.35;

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

/* ---- The wall itself ---- */

// How far out the wall stands: the room opens up behind the sun disc.
export function wallRadius(degrees) {
  const away = Math.abs(((degrees + 540) % 360) - 180);
  const fromDisc = 180 - away;
  const flat = 28.4 / Math.cos((Math.min(fromDisc, 30) * Math.PI) / 180);
  const share = Math.min(1, Math.max(0, (fromDisc - 20) / 9));
  return flat + (24 - flat) * share;
}

// Plaster up to the openings' heads, dark stone over it, and nothing where the
// bays open. Behind the disc it is dark all the way.
function buildRound(shaper, quality) {
  const step = { high: 2, medium: 3, low: 4 }[quality];
  const stretch = (from, to, heights, look) => {
    const turns = steps(from, to, Math.max(2, Math.round((to - from) / step)));
    shaper.grid(heights.map((height) => { return turns.map((degrees) => { return around(degrees, wallRadius(degrees) + Math.max(0, height - 14) * 0.18, height); }); }), look);
  };
  const lower = [0, 1.6, 3.2, 5, 7, 9.5, ROOM.open];
  stretch(OPENING, 120 - OPENING, lower, PLASTER);
  stretch(-120 + OPENING, -OPENING, lower, PLASTER);
  stretch(120 + OPENING, 160, lower, PLASTER);
  stretch(200, 240 - OPENING, lower, PLASTER);
  stretch(160, 200, lower, DARK_WALL);
  stretch(0, 360, [ROOM.open, 14, 16, 18.6], DARK_WALL);
}

// Ribs that grow out of the wall over the growth, and run on to the ceiling's rim.
function buildRibs(shaper) {
  for (let index = 0; index < 24; index += 1) {
    const degrees = index * 15 + 7.5;
    if (Math.abs(degrees - 180) >= 34) {
      const long = bend(shaper.THREE, [around(degrees, 23.6, 12.7), around(degrees, 22.6, 13.5), around(degrees, 21.2, 14.8), around(degrees, 18.6, 16.2), around(degrees, 15.1, 16.6)], 12);
      bar(shaper, long, 0.46, 0.5, STONE, inward);
      bar(shaper, long.map((place) => { return add(place, inward(place), 0.27); }), 0.16, 0.12, STONE, inward);
    }
  }
}

/* ---- The two pale stretches ---- */

// The rail: a low plinth, a face with half circles of broad mouldings one behind
// the other, and a plain cornice with a bevel.
function buildRail(shaper, { from, to }, fine) {
  const place = (degrees, height, forward = 0) => { return around(degrees, RAIL_RADIUS - forward, height); };
  const count = some(30, fine, 12);
  const line = (height, forward) => { return steps(from, to, count).map((degrees) => { return place(degrees, height, forward); }); };
  shaper.grid([line(0, 0.62), line(0.26, 0.62), line(0.32, 0.50), line(0.34, 0.12)], MOULDING);
  shaper.grid([line(0.34, 0.12), line(1.96, 0.12)], GROOVE);
  shaper.grid([line(1.96, 0.12), line(1.98, 0.26), line(2.08, 0.32), line(2.30, 0.32), line(2.36, 0.46), line(2.50, 0.50), line(2.56, 0.44), line(2.57, -1.72)], MOULDING);
  for (const end of [from, to]) {
    shaper.grid([[place(end, 0, 0.62), place(end, 0, -1.7)], [place(end, 0.32, 0.5), place(end, 0.32, -1.7)], [place(end, 1.96, 0.2), place(end, 1.96, -1.7)], [place(end, 2.56, 0.46), place(end, 2.56, -1.7)]], MOULDING);
  }
  // Four bands to each half circle. The ones in front stand side by side; those
  // behind show between them.
  const metre = 57.2958 / RAIL_RADIUS;
  const spacing = 2.95;
  const long = (to - from) / metre;
  const number = Math.floor(long / spacing);
  const start = from + ((long - number * spacing) / 2) * metre;
  const facing = inward;
  for (let index = 0; index <= number * 2; index += 1) {
    const isBehind = index % 2 === 1;
    const middle = start + (index / 2) * spacing * metre;
    [[1.86, 0.24], [1.52, 0.17], [1.22, 0.17], [0.86, 0.24]].forEach(([radius, wide], ringNumber) => {
      let forward = 0.20 - ringNumber * 0.012;
      if (isBehind) {
        forward = 0.13;
      }
      let run = [];
      for (const degrees of steps(4, 176, some(24, fine, 10))) {
        const angle = (degrees * Math.PI) / 180;
        const [along, up] = [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.84];
        const own = middle + along * metre;
        // What the half circles in front cover is left out, and what sticks out at
        // the ends of the rail.
        const covered = isBehind && Math.hypot(Math.abs(along) - spacing / 2, up / 0.84) < 1.98;
        if (own > from + 0.2 && own < to - 0.2 && !covered) {
          run.push(place(own, 0.36 + up, forward));
        } else {
          if (run.length > 1) {
            bar(shaper, run, wide, 0.14, MOULDING, facing, false);
          }
          run = [];
        }
      }
      if (run.length > 1) {
        bar(shaper, run, wide, 0.14, MOULDING, facing, false);
      }
    });
  }
}

// A dark bowl on a bracket with dry grass in it and two ropes of ivy.
function buildBowl(shaper, degrees, tools, height = 4.8, radius = 23.0) {
  const at = around(degrees, radius, height);
  shaper.turned(at, [[0.02, -0.98], [0.13, -0.92], [0.17, -0.76], [0.34, -0.70], [0.38, -0.60], [0.56, -0.56], [0.62, -0.38], [0.66, -0.32], [0.68, -0.20], [0.80, -0.14], [0.84, 0], [0.92, 0.03], [0.92, 0.16], [0.80, 0.16], [0.76, 0.04], [0.02, 0.02]], BOWL, some(28, tools.fine, 14));
  shaper.box(add(at, inward(at), -0.55), [0.34, 0.1, 0.9], BOWL, degrees);
  shaper.tube([add(at, [0, -0.5, 0]), add(add(at, inward(at), -0.55), [0, -0.75, 0]), add(add(at, inward(at), -0.95), [0, -1.2, 0])], 0.07, BOWL, { sides: 5 });
  plantGrass(add(at, [0, 0.06, 0]), { count: 40, reach: 0.78, size: 0.62, greens: DRY_GRASS }, tools);
  for (const [turned, long] of [[-1.25, 2.5], [1.35, 2.2]]) {
    hangRope(shaper, around(degrees + turned, radius - 0.42, height + 0.12), long, tools, { greens: IVY, loose: 0.15, dense: 34, size: 0.30 });
  }
}

// An urn on its stand: a stone block with an arch in it, a round jar on that, and
// an urn like an egg with a wide flat mouth. All together 2.4 metres.
function buildUrn(shaper, degrees, fine) {
  const at = around(degrees, RAIL_RADIUS - 0.98);
  const sides = some(22, fine, 12);
  shaper.box(at, [0.86, 0.12, 0.86], PALE, degrees);
  shaper.box(add(at, [0, 0.12, 0]), [0.72, 0.62, 0.72], BOWL, degrees);
  const front = add(at, inward(at), 0.37);
  shaper.box(front, [0.40, 0.60, 0.05], HOLE, degrees);
  shaper.box(add(at, [0, 0.74, 0]), [0.84, 0.09, 0.84], PALE, degrees);
  shaper.turned(add(at, [0, 0.83, 0]), [[0.24, 0], [0.33, 0.08], [0.36, 0.20], [0.32, 0.34], [0.20, 0.42], [0.18, 0.47], [0.26, 0.50], [0.27, 0.55], [0.13, 0.58], [0.10, 0.68], [0.14, 0.74]], PALE, sides);
  shaper.turned(add(at, [0, 1.55, 0]), [[0.10, 0], [0.20, 0.06], [0.33, 0.26], [0.42, 0.52], [0.45, 0.68], [0.47, 0.74], [0.45, 0.80], [0.36, 0.82], [0.30, 0.76], [0.02, 0.72]], PALE, sides);
}

// A fat pale jar with flat sides, lying, with a round dark mouth towards `turn`.
function buildJar(shaper, at, size, turn, fine) {
  const sides = some(16, fine, 9);
  const axis = [Math.sin(turn), 0, Math.cos(turn)];
  const half = size / 2;
  lyingTurned(shaper, at, axis, [[0.02, -half], [half * 0.60, -half], [half * 0.90, -half * 0.72], [half, -half * 0.2], [half, half * 0.25], [half * 0.90, half * 0.72], [half * 0.74, half * 0.92]], PALE, sides);
  lyingTurned(shaper, at, axis, [[half * 0.74, half * 0.90], [half * 0.78, half * 1.02], [half * 0.70, half * 1.06], [half * 0.44, half * 0.98]], MOUTH, sides);
  lyingTurned(shaper, at, axis, [[half * 0.45, half * 1.0], [half * 0.36, half * 0.80], [0.01, half * 0.78]], HOLE, sides);
}

// A heap of them: three or four on the floor and one on top, and a thin flask.
function buildHeap(shaper, degrees, floor, { random, fine }) {
  const metre = 57.2958 / (RAIL_RADIUS - 1);
  const size = 0.60;
  const jars = [[-0.72, 0, 0.02], [-0.04, 0, -0.08], [0.62, 0, 0.05], [-0.42, 1, -0.04]];
  if (Math.abs(degrees) % 2 > 0.9) {
    jars.push([1.28, 0, -0.12]);
  }
  for (const [along, row, forward] of jars) {
    const own = size * (0.94 + random() * 0.14);
    const at = around(degrees + along * metre, RAIL_RADIUS - 1.02 - forward, floor + own / 2 + row * size * 0.93);
    buildJar(shaper, at, own, ((degrees + 180) * Math.PI) / 180 + (random() - 0.5) * 1.1, fine);
  }
  shaper.turned(around(degrees - 1.35 * metre, RAIL_RADIUS - 0.95, floor), [[0.10, 0], [0.13, 0.08], [0.12, 0.26], [0.05, 0.36], [0.05, 0.50], [0.09, 0.58], [0.02, 0.57]], PALE, some(12, fine, 8));
}

// Everything on one of the two stretches.
function buildSide(shaper, side, tools) {
  const { fine } = tools;
  buildRail(shaper, side, fine);
  // The broad dark pilaster from the floor up, with a fine edge on both sides.
  shaper.box(around(side.pilaster, 23.55), [1.75, ROOM.open, 0.9], PILASTER, side.pilaster);
  shaper.box(around(side.pilaster, RAIL_RADIUS - 0.18), [1.5, 2.62, 0.95], PILASTER, side.pilaster);
  for (const turned of [-1, 1]) {
    shaper.tube([around(side.pilaster + turned * 2.0, 23.12, 2.6), around(side.pilaster + turned * 2.0, 23.12, ROOM.open)], 0.09, STONE, { sides: 6 });
  }
  for (const degrees of side.joints) {
    shaper.box(around(degrees, 23.99, 2.5), [0.075, ROOM.open - 2.5, 0.09], JOINT, degrees);
  }
  const level = steps(side.from - 2, side.to + 2, some(24, fine, 10));
  shaper.grid([level.map((degrees) => { return around(degrees, 23.93, 7.35); }), level.map((degrees) => { return around(degrees, 23.93, 7.41); })], JOINT);
  side.bowls.forEach((degrees) => { buildBowl(shaper, degrees, tools); });
  side.urns.forEach((degrees) => { buildUrn(shaper, degrees, fine); });
  side.heaps.forEach((degrees) => { buildHeap(shaper, degrees, 0, tools); });
  if (side.bench !== null) {
    const at = around(side.bench, RAIL_RADIUS - 0.95);
    shaper.box(at, [2.3, 0.20, 0.62], MOULDING, side.bench);
    shaper.box(add(at, [0, 0.20, 0]), [2.5, 0.14, 0.74], PALE, side.bench);
  }
}

// The square piers that end both walls beside the way in, on the entrance's step.
function buildPiers(shaper) {
  for (const [degrees, radius, wide, deep, tall] of [[19.2, 22.75, 0.72, 1.3, 9.2], [22.0, 22.9, 1.25, 1.7, 10.6], [25.4, 23.1, 0.95, 1.3, 11.4]]) {
    for (const side of [-1, 1]) {
      // The banner's recess takes the place of the third pier in the west.
      if (side === 1 || degrees < 20) {
        shaper.box(around(degrees * side, radius), [wide, tall, deep], PALE, degrees * side);
        shaper.box(around(degrees * side, radius - 0.04), [wide + 0.12, 0.34, deep + 0.12], MOULDING, degrees * side);
      }
    }
  }
}

// The banner in its recess between two pale pillars, next to the way in: tall,
// pale gold, in deep folds, with rings low down on it and a horned holder.
function buildBanner(shaper, fine) {
  const degrees = -25.4;
  const out = 22.75;
  const place = (across, height, forward) => { return around(degrees + (across / out) * 57.3, out - forward, height); };
  for (const [across, wide] of [[-1.52, 0.56], [1.52, 0.66]]) {
    shaper.box(place(across, 0, -0.15), [wide, 10.4, 1.5], PALE, degrees);
    shaper.box(place(across, 0, -0.08), [wide + 0.14, 0.4, 1.6], MOULDING, degrees);
    shaper.box(place(across * 0.80, 0.4, -0.35), [0.10, 9.6, 1.0], JOINT, degrees);
  }
  shaper.box(place(0, 0, -0.95), [2.7, 10.4, 0.3], PILASTER, degrees);
  const rows = steps(0, 1, some(30, fine, 12)).map((share) => {
    return steps(-1, 1, some(44, fine, 20)).map((across) => {
      const half = 0.80 + 0.18 * (1 - share) ** 2 + 0.10 * share ** 6;
      const fold = 0.105 * Math.sin(across * 15.5) * (0.45 + 0.55 * share) + 0.05 * Math.cos(across * 6 + share * 3);
      const sag = 0.46 * (1 - across * across) * share ** 7;
      const hem = (1 - share) ** 6 * 0.10 * Math.sin(across * 9);
      return place(across * half, 1.0 + share * 7.0 - sag + hem, 0.10 + fold);
    });
  });
  shaper.grid(rows, BANNER);
  const facing = around(degrees + 180, 1);
  for (const [height, radius, thick] of [[2.15, 0.66, 0.045], [2.15, 0.50, 0.032], [2.15, 0.34, 0.03], [2.15, 0.15, 0.04], [6.55, 0.27, 0.045], [6.55, 0.13, 0.03]]) {
    shaper.hoop(place(0, height, 0.30), facing, radius, thick, GOLD, { steps: 30, sides: 5 });
  }
  // The holder: a bar with a horn at each end that turns up and in.
  shaper.tube(soft(shaper, [[-0.62, 8.95, 0.16], [-0.98, 8.55, 0.18], [-0.92, 8.12, 0.22], [-0.45, 7.98, 0.28], [0, 7.74, 0.32], [0.45, 7.98, 0.28], [0.92, 8.12, 0.22], [0.98, 8.55, 0.18], [0.62, 8.95, 0.16]].map((spot) => { return place(...spot); }), 30, fine), (part) => { return 0.035 + 0.06 * Math.sin(part * Math.PI); }, GOLD, { sides: 6 });
}

// The stone figure that lies on a low bench under the west wall, worn smooth.
function buildRestingFigure(shaper) {
  const degrees = -64.5;
  const place = (across, height, forward) => { return around(degrees + (across / 20.6) * 57.3, 20.6 - forward, height); };
  const bench = [[0, 0.62], [0.12, 0.66], [0.2, 0.5], [0.46, 0.5], [0.52, 0.62], [0.6, 0.62], [0.6, -0.5]];
  const across = steps(-1, 1, 14);
  shaper.grid(bench.map(([height, forward]) => { return across.map((share) => { return place(share * 2.2, height, forward); }); }), PALE);
  // One long soft body: head, shoulder, hip and drawn up knees.
  const body = [[-1.75, 0.2, 0.86], [-1.5, 0.25, 0.9], [-1.25, 0.15, 0.82], [-1.0, 0.34, 0.86], [-0.6, 0.31, 0.82], [-0.2, 0.26, 0.76], [0.2, 0.34, 0.82], [0.6, 0.3, 0.84], [1.0, 0.22, 0.98], [1.3, 0.17, 0.82], [1.65, 0.12, 0.7], [1.85, 0.03, 0.66]];
  shaper.grid(body.map(([along, thick, height]) => {
    return Array.from({ length: 12 }, (unused, step) => {
      const angle = (step / 12) * Math.PI * 2;
      return place(along, height + Math.sin(angle) * thick * 0.85, Math.cos(angle) * thick);
    });
  }), PALE, { isRound: true });
  shaper.tube([place(-0.95, 1.05, 0.2), place(-0.6, 0.86, 0.42), place(-0.15, 0.72, 0.42), place(0.1, 0.74, 0.3)], 0.085, PALE, { sides: 6 });
}

/* ---- The growth on the walls ---- */

// Torn black growth high over the pale walls. Its edge is flat and ragged, made of
// small pieces with holes between them (the light's shader goes on with it as torn
// shadow), and it only comes down to the bowls at the ends of the walls.
function growWalls(tools) {
  const { random } = tools;
  for (const [from, to] of [[17, 103], [-103, -17]]) {
    for (let degrees = from; degrees <= to; degrees += 4.3) {
      // Its lower edge goes up and down in long waves, so the wall shows higher here than there.
      const wave = Math.sin(degrees * 0.21 + 0.6) * 0.8 + Math.sin(degrees * 0.47 + 2) * 0.6;
      growBlack(around(degrees, 23.1, 13.0 + wave * 0.5 + random() * 0.6), { wide: 2.3, tall: 1.2, deep: 1.2, count: 15, size: 2.0 }, tools);
      growBlack(around(degrees + random() * 3, 23.5, 11.6 + wave), { wide: 1.7, tall: 0.8, deep: 0.25, count: 17, size: 0.70 }, tools);
    }
  }
  for (const [degrees, height, wide, tall, count, size] of [
    [27, 9.0, 1.3, 1.9, 40, 1.0], [31, 10.0, 1.4, 1.4, 34, 0.9], [73, 9.4, 1.1, 1.2, 26, 0.8], [86, 8.9, 1.6, 1.9, 50, 1.3],
    [-34, 9.6, 1.1, 1.6, 32, 0.9], [-56, 9.9, 0.9, 1.0, 22, 0.8], [-80, 8.0, 1.5, 1.9, 46, 1.1], [-88, 6.6, 1.3, 2.6, 60, 1.2], [-93, 5.2, 1.2, 3.2, 70, 1.5], [-99, 6, 1.1, 4.4, 60, 1.9],
    [19, 10.4, 1.4, 1.4, 40, 1.6], [-19, 10.6, 1.4, 1.4, 40, 1.6], [0, 12.7, 5.6, 0.9, 120, 2.2], [120, 13.0, 5.6, 0.8, 90, 2.2], [-140, 8.6, 1.6, 2.6, 50, 2.0], [141, 8.4, 1.6, 3.6, 60, 2.2],
  ]) {
    growBlack(around(degrees, 23.2, height), { wide, tall, deep: 0.5, count, size }, tools);
  }
}

// Adds all of it. `solid` holds what throws a shadow, `plain` what doesn't;
// leaves, growth and small lights go into `spots`.
export function buildWalls({ solid, plain }, tools) {
  const { quality, fine, random, share, spots } = tools;
  buildRound(plain, quality);
  buildCeiling(plain, tools);
  buildRibs(plain);
  SIDES.forEach((side) => { buildSide(solid, side, tools); });
  buildPiers(solid);
  buildBanner(solid, fine);
  buildRestingFigure(solid);
  // Brown boulders lean on the north end of the east wall.
  for (const [degrees, radius, height, size, seed] of [[91.5, 22.6, 1.2, [1.5, 3.3, 1.2], 6.6], [95.5, 22.4, 1.8, [1.6, 4.6, 1.3], 2.2], [88.4, 22.2, 0.3, [1.0, 1.3, 0.9], 9.4]]) {
    buildBoulder(solid, { at: around(degrees, radius, height), size, look: BROWN_ROCK, seed, coarse: 0.8, deep: 0.36, turn: (degrees * Math.PI) / 180, fine });
  }
  // The torn wall over the planters has a bowl of its own.
  buildBowl(solid, -146, tools, 6.0, 22.9);
  // The raised stone lip round each plate.
  for (const degrees of [0, 120, -120]) {
    solid.turned(around(degrees, 8.8), [[2.02, 0], [2.0, 0.045], [1.96, 0.06], [1.88, 0.06], [1.82, 0.045], [1.79, 0.012]], KERB_STONE, 72);
  }
  growWalls(tools);
  // Tufts along the foot of the rails.
  for (let index = 0; index < 60 * share; index += 1) {
    const [from, to] = [[30, 86], [-86, -34]][index % 2];
    const size = 0.22 + random() * 0.28;
    spots.leaves.push({ at: around(from + random() * (to - from), RAIL_RADIUS - 0.72 - random() * 0.3, size * 0.42), size, turn: [0, random() * 6.3, 0], colour: DRY_GRASS[index % 3], tile: 1 });
  }
}
