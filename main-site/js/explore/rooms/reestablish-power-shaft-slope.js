// Explore: the walls of the way down under the hatch of Ishtar Chronoscopic
// Analysis: the square collar under the door, the long slope and its landing.
// The numbers in brackets name the pictures it follows:
//   (03, 14)  the open door: painted band, slats, ledge with bolts, bent pipe
//   (upper), (middle), (lower)   the stills from the slope: ribbed kerbs and
//             twin rails on the floor, a beam along each wall with wide
//             grooved plates leaning across it, square lamps on the left, and
//             orange frames under the ceiling
//   (foot)    the stills of the landing: leaning posts with lamps, low walls
//             of steel boxes, loose floor plates, cables, stones
// No picture shows the collar's canyon side or the sill; they are made like
// the sides beside them.
import { smoothLine } from "../../play/reestablish-power-scene-shapes.js";
import { noiseAt } from "../../play/reestablish-power-scene-town.js";
import { COLLAR, DOWNWARDS, LANDING, LOW_FLOOR, SHAFT, SHAFT_LONG, UPRIGHT_HIGH } from "./reestablish-power-shaft-plan.js";

const RED_BAND = [0.62, 0.25, 0.2];
const DARK = [0.24, 0.245, 0.26];
const EDGE = [0.42, 0.4, 0.38];
const FRAME_ORANGE = [1.5, 0.62, 0.24];
const CONCRETE = [1.05, 0.98, 0.92];
const LAMP_WHITE = [3.4, 2.5, 2];
const BLACK_CABLE = [0.13, 0.13, 0.14];
export const SAND = [1.5, 2.3, 2.7];

const [DOWN_Y, DOWN_Z] = DOWNWARDS;
// Where the slanting ceiling begins and ends, in metres down the slope.
const CEILING_START = (SHAFT.startZ - COLLAR.near) * -DOWN_Z + ((SHAFT.startZ - COLLAR.near) * SHAFT.steepness - UPRIGHT_HIGH) * -DOWN_Y;
const CEILING_END = (SHAFT.startZ - LANDING.start) * -DOWN_Z + (SHAFT.startY - LOW_FLOOR - LANDING.high) * -DOWN_Y;
// The lamps on the left wall, and the groups of frames under the ceiling.
const LAMPS_AT = [11.5, 22.5, 33.5, 43];
const FRAMES_AT = [14.5, 25.5, 36.5];
const PLATES_AT = [9.5, 20.5, 31.5];

// Builds something on the slope: x across, y square to its floor, z up the
// slope, so that `along` metres down is at z = -along.
function onSlope(shaper, build) {
  shaper.within({ at: [0, SHAFT.startY, SHAFT.startZ], right: [1, 0, 0], up: [0, -DOWN_Z, DOWN_Y], front: [0, -DOWN_Y, -DOWN_Z] }, build);
}

// A wall across the room: its front looks along z towards `facing` (1 or -1).
function acrossWall(shaper, [left, right], [low, high], z, facing) {
  let [first, second] = [left, right];
  if (facing < 0) {
    [first, second] = [right, left];
  }
  shaper.face([[first, low, z], [second, low, z], [second, high, z], [first, high, z]]);
}

// A wall along the room at x, looking inwards, from line to line: `low` and
// `high` give its edges for a z.
function sideWall(shaper, x, [near, far], low, high, parts) {
  const rows = [[], []];
  for (let part = 0; part <= parts; part += 1) {
    let z = near + ((far - near) * part) / parts;
    if (x < 0) {
      z = far - ((far - near) * part) / parts;
    }
    rows[0].push([x, low(z), z]);
    rows[1].push([x, high(z), z]);
  }
  shaper.grid(rows, { isLevel: true });
}

// The collar under the door: four walls with the red band, the slats, the
// ledge and the sill round the way down (03, 14).
function buildCollar(shaper) {
  const { half, near, far, sill } = COLLAR;
  const middle = (near + far) / 2;
  for (const [yaw, isSpireSide, isFarSide] of [[0, true, false], [90, false, false], [180, false, true], [270, false, false]]) {
    shaper.within({ at: [0, 0, middle], yaw }, () => {
      const z = -half;
      // The painted band with its pale worn stripe, in bolted panels.
      shaper.use("steel", RED_BAND, 0.02);
      acrossWall(shaper, [-half, half], [-1.75, 0.02], z, 1);
      shaper.use("steel", [0.82, 0.7, 0.62], 0.02);
      shaper.box([0, -0.36, z + 0.02], [half * 2, 0.16, 0.05]);
      shaper.use("steel", [0.5, 0.2, 0.17]);
      for (let index = 0; index < 5; index += 1) {
        shaper.box([-half + 1.1 + index * 2.2, -1.05, z + 0.03], [2.04, 0.96, 0.07], { bevel: 0.03 });
      }
      shaper.use("steel", EDGE);
      shaper.box([0, -1.8, z + 0.09], [half * 2, 0.16, 0.2], { bevel: 0.04 });
      shaper.use("steel", DARK);
      if (isSpireSide) {
        // The grille of pale slats, and under it the ledge with its bolts.
        acrossWall(shaper, [-half, half], [-6.5, -1.75], z, 1);
        shaper.use("steel", [1.5, 1.36, 1.12]);
        for (let slat = 0; slat < 6; slat += 1) {
          shaper.box([0, -2.16 - slat * 0.32, z + 0.16], [half * 2 - 0.5, 0.05, 0.3], { tilt: 32 });
        }
        shaper.use("steel", [0.3, 0.3, 0.32]);
        for (const x of [-half + 0.22, -1.8, 1.8, half - 0.22]) {
          shaper.box([x, -2.95, z + 0.1], [0.14, 2.1, 0.2]);
        }
        shaper.use("steel", [0.4, 0.42, 0.44], 0.05);
        shaper.box([0, -4.35, z + 0.5], [half * 2, 0.34, 1], { bevel: 0.08 });
        shaper.box([0, -5.5, z + 0.18], [half * 2, 1.9, 0.36], { bevel: 0.06 });
        shaper.use("steel", [0.75, 0.72, 0.66]);
        for (let bolt = 0; bolt < 10; bolt += 1) {
          shaper.box([-half + 0.65 + bolt * 1.08, -4.35, z + 1.01], [0.11, 0.11, 0.05]);
        }
        // The pipe that comes down from the block in the street.
        shaper.use("steel", [0.2, 0.19, 0.19]);
        shaper.tube([[0, -0.05, z + 0.34], [0, -1.5, z + 0.36], [0, -2.1, z + 0.46]], 0.17, { sides: 10 });
        shaper.turned([0, -2.5, z + 0.46], [[0.02, 0], [0.24, 0.04], [0.24, 0.5], [0.17, 0.56]], 12);
        return;
      }
      acrossWall(shaper, [-half, half], [sill, -1.75], z, 1);
      // Below the band: dark panels between uprights, a leaning brace in each.
      shaper.use("steel", [0.17, 0.19, 0.27]);
      for (let index = 0; index < 4; index += 1) {
        const x = -half + 1.38 + index * 2.75;
        shaper.box([x, -3.2, z + 0.05], [2.4, 2.3, 0.1], { bevel: 0.05 });
      }
      shaper.use("steel", EDGE);
      for (let index = 0; index <= 4; index += 1) {
        const x = Math.min(half - 0.1, Math.max(-half + 0.1, -half + index * 2.75));
        shaper.box([x, -3.2, z + 0.12], [0.18, 2.7, 0.26], { bevel: 0.04 });
        if (index < 4 && !isFarSide) {
          shaper.beam([x + 0.2, -4.4, z + 0.14], [x + 2.5, -2, z + 0.14], 0.1, 0.14);
        }
      }
      shaper.use("steel", [0.36, 0.36, 0.38], 0.1);
      shaper.box([0, sill + 0.1, z + 0.1], [half * 2, 0.24, 0.22], { bevel: 0.04 });
    });
  }
  // The sill on three sides, with a drift that fell in when the door opened.
  shaper.use("floor", [0.6, 0.58, 0.55]);
  const inner = SHAFT.half;
  const sandAt = ([x, , z]) => { return 0.25 + 0.5 * noiseAt(x * 0.5, 3, z * 0.5); };
  for (const [left, right, back, front] of [[-half, -inner, near, far], [inner, half, near, far], [-inner, inner, SHAFT.startZ, far]]) {
    shaper.grid([[[left, sill, front], [right, sill, front]], [[left, sill, back], [right, sill, back]]], { sandAt });
  }
  shaper.use("steel", [0.95, 0.72, 0.3], 0.04);
  for (const side of [-1, 1]) {
    shaper.box([side * (inner + 0.06), sill + 0.05, (near + SHAFT.startZ) / 2], [0.14, 0.1, SHAFT.startZ - near]);
  }
  shaper.box([0, sill + 0.03, SHAFT.startZ + 0.06], [inner * 2, 0.06, 0.12]);
}

// How high the floor of the slope lies at z, and how high the cut square to
// it lies that starts `along` metres down.
function floorAt(z) {
  return Math.max(LOW_FLOOR, SHAFT.startY - (SHAFT.startZ - z) * SHAFT.steepness);
}
function cutAt(along, z) {
  return SHAFT.startY + along * DOWN_Y + (SHAFT.startZ + along * DOWN_Z - z) / SHAFT.steepness;
}

// Floor, walls and ceiling of the slope, closed from the sill to the landing.
function buildHull(shaper) {
  const { half, high } = SHAFT;
  const long = CEILING_END - CEILING_START;
  const pieces = 5;
  onSlope(shaper, () => {
    // The floor's cut from side to side: ribbed kerbs, wide plates, and a pair
    // of rails with a groove on each side of the middle.
    const outline = [[4.5, 0.62], [4.28, 0.62], [4.2, 0.44], [3.92, 0.44], [3.84, 0.24], [3.5, 0.24], [3.42, 0], [0.78, 0], [0.7, 0.09], [0.5, 0.09], [0.44, -0.07], [0.2, -0.07], [0.14, 0.05]];
    const rows = [...outline.map(([x, y]) => { return [-x, y]; }), ...outline.slice().reverse()].map(([x, y]) => {
      return Array.from({ length: 13 }, (unused, index) => { return [x, y, -SHAFT_LONG + (index / 12) * SHAFT_LONG]; });
    });
    shaper.use("steel", [0.74, 0.68, 0.64]);
    shaper.grid(rows, { isHard: true, sandAt: ([x, , z]) => { return 0.03 + 0.42 * Math.exp(z / 7) * noiseAt(x * 0.6, 2, z * 0.25) + 0.3 * Math.exp(-(SHAFT_LONG + z) / 4) + 0.12 * Number(Math.abs(x) > 3.3); } });
    // The seams of the plates, their bolts and small covers (upper, lower).
    for (let index = 0; index < 9; index += 1) {
      const z = -3.4 - index * 5.1;
      for (const side of [-1, 1]) {
        shaper.use("steel", [0.3, 0.28, 0.27]);
        shaper.box([side * 2.1, 0.012, z], [2.6, 0.03, 0.09]);
        shaper.use("steel", [1, 0.92, 0.85]);
        for (const x of [0.98, 3.24]) {
          shaper.box([side * x, 0.02, z + 0.24], [0.1, 0.04, 0.1]);
        }
        if ((index + side) % 3 === 0) {
          shaper.use("steel", [0.45, 0.42, 0.4]);
          shaper.box([side * 2.5, 0.02, z + 2.2], [0.62, 0.04, 0.9], { bevel: 0.03 });
          shaper.use("steel", [0.18, 0.17, 0.17]);
          shaper.box([side * 2.5, 0.05, z + 2.2], [0.3, 0.03, 0.5]);
        }
      }
    }
    // The strip of small panels along the left kerb (upper, daylit).
    shaper.use("cells", [0.62, 0.55, 0.5]);
    for (let index = 0; index < 10; index += 1) {
      shaper.box([-4.06, 0.5, -4 - index * 4.4], [0.26, 0.13, 1.5], { cells: { top: "console" }, bevel: 0.02 });
    }
    // Walls of rough plaster, and the ceiling.
    for (let piece = 0; piece < pieces; piece += 1) {
      const from = -CEILING_START - (long * piece) / pieces;
      const to = from - long / pieces;
      shaper.use("concrete", CONCRETE);
      shaper.face([[half, 0, to], [half, 0, from], [half, high, from], [half, high, to]]);
      shaper.face([[-half, 0, from], [-half, 0, to], [-half, high, to], [-half, high, from]]);
      shaper.use("steel", [0.56, 0.5, 0.46]);
      shaper.face([[-half, high, to], [half, high, to], [half, high, from], [-half, high, from]]);
    }
  });
  // The sides under the collar and at the foot, which end upright.
  shaper.use("concrete", CONCRETE);
  for (const side of [-1, 1]) {
    sideWall(shaper, side * half, [COLLAR.near, SHAFT.startZ], (z) => { return Math.max(floorAt(z), cutAt(CEILING_START, z)); }, () => { return COLLAR.sill; }, 20);
    sideWall(shaper, side * half, [LANDING.start, SHAFT.startZ + CEILING_END * DOWN_Z], floorAt, (z) => { return Math.min(LOW_FLOOR + LANDING.high, cutAt(CEILING_END, z)); }, 12);
  }
}

// A wide plate with two raised edges and a sunk groove, from one place on a
// wall to another (upper): `inwards` is the way from the wall into the room.
function groovedPlate(shaper, from, to, inwards, wide) {
  const way = to.map((value, axis) => { return value - from[axis]; });
  const long = Math.hypot(...way);
  const front = way.map((value) => { return value / long; });
  const right = [inwards[1] * front[2] - inwards[2] * front[1], inwards[2] * front[0] - inwards[0] * front[2], inwards[0] * front[1] - inwards[1] * front[0]];
  const at = from.map((value, axis) => { return value + way[axis] / 2; });
  shaper.within({ at, right, up: inwards, front }, () => {
    shaper.use("steel", [0.5, 0.45, 0.42]);
    shaper.box([0, 0.1, 0], [wide, 0.2, long], { bevel: 0.03 });
    shaper.use("steel", [0.66, 0.6, 0.56]);
    for (const x of [-wide / 2 + 0.1, -0.2, 0.2, wide / 2 - 0.1]) {
      shaper.box([x, 0.24, 0], [0.15, 0.16, long], { bevel: 0.03 });
    }
    shaper.use("steel", [0.13, 0.12, 0.12]);
    shaper.box([0, 0.205, 0], [0.26, 0.03, long]);
    // Small covers and bolts in the groove.
    shaper.use("steel", [0.9, 0.82, 0.74]);
    for (let index = 0; index < 4; index += 1) {
      const z = (index - 1.5) * (long / 4.4);
      shaper.box([0.36, 0.22, z], [0.12, 0.06, 0.5]);
      shaper.box([-0.36, 0.22, z + 0.6], [0.09, 0.06, 0.09]);
    }
  });
}

// One of the orange frames that hang under the ceiling, with its corners.
function hangingFrame(shaper, x, y, z) {
  const [wide, deep] = [0.86, 0.68];
  for (const side of [-1, 1]) {
    shaper.box([x + side * wide, y, z], [0.09, 0.13, deep * 2]);
    shaper.box([x, y, z + side * deep], [wide * 2, 0.13, 0.09]);
    for (const end of [-1, 1]) {
      shaper.box([x + side * (wide - 0.05), y + 0.02, z + end * (deep - 0.05)], [0.3, 0.2, 0.3]);
      shaper.box([x + side * wide, y + 0.32, z + end * deep * 0.72], [0.07, 0.6, 0.1]);
    }
  }
}

// What is fixed to the walls and the ceiling of the slope.
function buildFittings(shaper) {
  const { half, high } = SHAFT;
  onSlope(shaper, () => {
    const middle = -(CEILING_START + CEILING_END) / 2;
    const long = CEILING_END - CEILING_START;
    for (const side of [-1, 1]) {
      const inwards = [-side, 0, 0];
      // The beam that runs down along the wall, and one under the ceiling.
      shaper.use("steel", [0.52, 0.46, 0.43]);
      shaper.box([side * (half - 0.2), 3.5, -(CEILING_END + 3.5) / 2], [0.4, 0.3, CEILING_END - 3.5], { bevel: 0.05 });
      shaper.box([side * (half - 0.09), 3.5, -(CEILING_END + 3.5) / 2], [0.18, 0.62, CEILING_END - 3.5], { bevel: 0.04 });
      shaper.box([side * (half - 0.2), high - 0.18, middle], [0.4, 0.36, long], { bevel: 0.05 });
      for (const along of PLATES_AT) {
        groovedPlate(shaper, [side * half, 0.6, -along - 5.6], [side * half, high - 0.3, -along], inwards, 1.25);
        // A thinner strut leans the other way in the open field after it.
        shaper.use("steel", [0.44, 0.39, 0.37]);
        shaper.beam([side * (half - 0.12), 3.8, -along - 9.7], [side * (half - 0.12), high - 0.3, -along - 6.6], 0.24, 0.22);
        shaper.beam([side * (half - 0.12), 0.6, -along - 9.9], [side * (half - 0.12), 3.2, -along - 7.4], 0.24, 0.22);
      }
    }
    for (const along of LAMPS_AT) {
      // A square lamp on the left wall's beam.
      shaper.use("steel", [0.2, 0.19, 0.19]);
      shaper.box([-half + 0.45, 3.55, -along], [0.2, 0.86, 0.86], { bevel: 0.05 });
      shaper.use("glow", LAMP_WHITE);
      shaper.box([-half + 0.57, 3.55, -along], [0.08, 0.56, 0.56]);
    }
    for (const along of FRAMES_AT) {
      // A dark tray with a rail in the middle, then six frames under it.
      shaper.use("steel", [0.3, 0.27, 0.26]);
      shaper.box([0, high - 0.07, -along - 2.4], [4.9, 0.14, 5.6], { bevel: 0.04 });
      shaper.box([0, high - 0.3, -along - 2.4], [0.3, 0.4, 5.4], { bevel: 0.05 });
      shaper.use("steel", FRAME_ORANGE);
      for (const x of [-1.15, 1.15]) {
        for (const shift of [0.7, 2.4, 4.1]) {
          hangingFrame(shaper, x, high - 0.72, -along - shift);
        }
      }
    }
    // Pale panels in the ceiling between the frames (upper, daylit).
    for (const along of [9.2, 21.8, 32.8]) {
      shaper.use("steel", [0.95, 0.88, 0.8]);
      for (const x of [-1.5, 1.5]) {
        shaper.box([x, high - 0.05, -along - 0.4], [2.4, 0.1, 2.2], { bevel: 0.03 });
      }
      shaper.use("steel", [0.34, 0.31, 0.3]);
      shaper.box([0, high - 0.16, -along + 1.1], [half * 2, 0.32, 0.36], { bevel: 0.05 });
    }
  });
}

// Loose broken stones of all sizes round a place. `spots` is how many, `reach`
// how far they lie from it, [across, along]. Each is a block with its corners
// knocked about, so that every side is flat.
export function throwStones(shaper, random, at, spots, reach) {
  shaper.use("concrete", [0.62, 0.55, 0.47]);
  for (let index = 0; index < spots * Math.sqrt(shaper.detail); index += 1) {
    const size = 0.07 + random() * random() * 0.3;
    const place = [at[0] + (random() - 0.5) * 2 * reach[0], at[1] + size * 0.24, at[2] + (random() - 0.5) * 2 * reach[1]];
    shaper.within({ at: place, yaw: random() * 360, tilt: random() * 40 - 20 }, () => {
      const [back, front] = [-1, 1].map((along) => {
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([across, up]) => {
          const knock = () => { return 0.55 + random() * 0.55; };
          return [across * size * knock(), up * size * 0.55 * knock(), along * size * 0.8 * knock()];
        });
      });
      shaper.face(front);
      shaper.face([back[1], back[0], back[3], back[2]]);
      shaper.face([front[1], back[1], back[2], front[2]]);
      shaper.face([back[0], front[0], front[3], back[3]]);
      shaper.face([front[3], front[2], back[2], back[3]]);
    });
  }
}

// A soft heap of blown-in sand.
export function heapSand(shaper, at, [wide, deep, high]) {
  shaper.use("slab", SAND);
  const rows = [];
  for (let row = 0; row <= 12; row += 1) {
    const z = 1 - row / 6;
    rows.push(Array.from({ length: 15 }, (unused, column) => {
      const x = column / 7 - 1;
      const far = Math.min(1, Math.hypot(x, z));
      const up = high * (Math.cos(far * Math.PI) * 0.5 + 0.5) * (0.7 + 0.6 * noiseAt(x * 2 + at[0], 1, z * 2 + at[2]));
      return [at[0] + x * wide, at[1] - 0.03 + up, at[2] + z * deep];
    }));
  }
  shaper.grid(rows, { sandAt: () => { return 1; } });
}

// A black cable lying in loops on the floor.
export function layCable(shaper, places, width = 0.07) {
  shaper.use("steel", BLACK_CABLE);
  shaper.tube(smoothLine(places, 0.4 / Math.sqrt(shaper.detail)), width, { sides: 6 });
}

// The landing between the slope and the hall (foot).
function buildLanding(shaper, random) {
  const { half, high, start, end } = LANDING;
  const top = LOW_FLOOR + high;
  shaper.use("floor", [0.66, 0.6, 0.56]);
  const sandAt = ([x, , z]) => { return 0.12 + 0.4 * noiseAt(x * 0.4, 6, z * 0.4) + 0.4 * Math.exp(-(half - Math.abs(x)) / 0.8); };
  const columns = 9;
  const rows = [];
  for (let row = 0; row <= 5; row += 1) {
    const z = SHAFT.footZ + ((end - SHAFT.footZ) * row) / 5;
    rows.push(Array.from({ length: columns }, (unused, column) => { return [-half + (column / (columns - 1)) * half * 2, LOW_FLOOR, z]; }));
  }
  shaper.grid(rows, { sandAt });
  // Two grooved tracks go on from the slope, with loose plates beside them.
  for (const side of [-1, 1]) {
    shaper.use("steel", [0.5, 0.45, 0.42]);
    for (const x of [2.7, 2.95, 3.2]) {
      shaper.box([side * x, LOW_FLOOR + 0.05, (SHAFT.footZ + end) / 2], [0.12, 0.12, SHAFT.footZ - end]);
    }
    shaper.use("concrete", CONCRETE);
    sideWall(shaper, side * half, [end, start], () => { return LOW_FLOOR; }, () => { return top; }, 3);
    acrossWall(shaper, [Math.min(side * SHAFT.half, side * half), Math.max(side * SHAFT.half, side * half)], [LOW_FLOOR, top], start, -1);
    // The low wall of steel boxes with a rail along its top.
    shaper.use("cells", [0.5, 0.46, 0.43]);
    for (let index = 0; index < 3; index += 1) {
      const names = { left: "machine", right: "machine", front: "console", back: "console" };
      shaper.box([side * (half - 0.22), LOW_FLOOR + 1.1, start - 1.05 - index * 2.05], [0.44, 1.7, 1.9], { cells: names, bevel: 0.05 });
    }
    shaper.use("steel", [0.38, 0.34, 0.32]);
    shaper.box([side * (half - 0.26), LOW_FLOOR + 2.15, (start + end) / 2], [0.56, 0.3, start - end], { bevel: 0.06 });
    shaper.box([side * (half - 0.24), LOW_FLOOR + 0.14, (start + end) / 2], [0.6, 0.28, start - end], { bevel: 0.06 });
    // The posts lean back up the slope, a pair of lamps near the top of each.
    for (const z of [-21.4, -25.1]) {
      shaper.use("steel", [0.4, 0.33, 0.3]);
      const [foot, head] = [[side * (half - 0.32), LOW_FLOOR + 0.1, z], [side * (half - 0.32), top, z + 2.6]];
      shaper.beam(foot, head, 0.62, 0.34);
      shaper.use("steel", [0.55, 0.47, 0.43]);
      shaper.beam([foot[0] - side * 0.2, foot[1], foot[2] - 0.24], [head[0] - side * 0.2, head[1], head[2] - 0.24], 0.12, 0.16);
      shaper.beam([foot[0] - side * 0.2, foot[1], foot[2] + 0.24], [head[0] - side * 0.2, head[1], head[2] + 0.24], 0.12, 0.16);
      shaper.use("glow", [4, 3, 1.9]);
      for (const shift of [-0.13, 0.13]) {
        shaper.beam([foot[0] - side * 0.22, LOW_FLOOR + 6.2, z + 1.96 + shift], [foot[0] - side * 0.22, LOW_FLOOR + 7, z + 2.21 + shift], 0.09, 0.06);
      }
    }
  }
  shaper.use("steel", [0.42, 0.38, 0.36]);
  shaper.face([[-half, top, end], [half, top, end], [half, top, start], [-half, top, start]]);
  shaper.use("steel", [0.3, 0.27, 0.26]);
  for (const z of [start - 0.2, -22.9]) {
    shaper.box([0, top - 0.24, z], [half * 2, 0.48, 0.5], { bevel: 0.08 });
  }
  // The edge towards the hall, and the bracket that hangs in its middle.
  shaper.box([0, LOW_FLOOR + 0.12, end + 0.3], [half * 2, 0.24, 0.5], { bevel: 0.06 });
  shaper.use("steel", [0.27, 0.25, 0.24]);
  shaper.box([0, top - 0.5, end + 0.3], [2.6, 1, 0.5], { bevel: 0.1 });
  shaper.box([0, top - 1.2, end + 0.3], [1.7, 0.5, 0.44], { bevel: 0.1 });
  shaper.use("steel", [0.6, 0.55, 0.5]);
  for (const side of [-1, 1]) {
    shaper.beam([side * 1.35, top - 0.1, end + 0.56], [side * 0.8, top - 1.45, end + 0.56], 0.12, 0.08);
  }
  shaper.box([0, top - 1.46, end + 0.56], [1.7, 0.1, 0.08]);
  // What lies about.
  shaper.use("cells", [0.7, 0.62, 0.56], 0.16);
  for (const [x, z, size, yaw] of [[0.7, -20.6, 2.9, 12], [-1.2, -23.2, 2.4, -24], [1.6, -24.6, 1.9, 40]]) {
    shaper.box([x, LOW_FLOOR + 0.05, z], [size, 0.07, size * 0.8], { yaw, tilt: 1.2, cells: { top: "plate" } });
  }
  const loop = Array.from({ length: 26 }, (unused, index) => {
    const angle = index * 0.55;
    return [0.4 + Math.sin(angle) * (1 + index * 0.012), LOW_FLOOR + 0.12 + index * 0.004, -22.2 + Math.cos(angle) * (0.8 + index * 0.01)];
  });
  layCable(shaper, [...loop, [1.8, LOW_FLOOR + 0.1, -23.6], [2.4, LOW_FLOOR + 0.1, -25], [2.1, LOW_FLOOR + 0.3, -26.3]]);
  heapSand(shaper, [3.5, LOW_FLOOR, -24.7], [2, 1.7, 0.75]);
  heapSand(shaper, [-3.9, LOW_FLOOR, -20.4], [1.5, 2.2, 0.4]);
  throwStones(shaper, random, [-3, LOW_FLOOR, -22], 26, [1.6, 3.4]);
  throwStones(shaper, random, [2.6, LOW_FLOOR, -22], 26, [2, 3.4]);
}

// Builds the collar, the slope and the landing.
export function buildSlope(shaper, random) {
  buildCollar(shaper);
  buildHull(shaper);
  buildFittings(shaper);
  buildLanding(shaper, random);
  // What rolled down from the street and stayed on the sill and the kerbs.
  throwStones(shaper, random, [0, COLLAR.sill, COLLAR.far - 0.45], 14, [5, 0.35]);
  heapSand(shaper, [-2.6, COLLAR.sill, COLLAR.far - 0.3], [2.6, 0.7, 0.55]);
  heapSand(shaper, [4.9, COLLAR.sill, 9.6], [0.55, 2.4, 0.5]);
}
