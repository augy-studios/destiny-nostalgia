// Explore: the hall at the foot of the shaft under Ishtar Chronoscopic
// Analysis, after the pictures of it: the locked door, a great square on its
// corner with orange strips, the open stairs before it, four concrete pillars
// with their consoles, round drums in the side walls, a catwalk and the
// yellow-lit opening to the vents high on the left, and storeys of grating
// with old monitors on the right, beside the way in. Seen from the way in, the
// door is straight ahead (towards -z), left is -x and right is +x.
// Made up, because no picture shows them whole: the exact sizes, the number of
// drums, how the shelves meet the wall, and the first metres of the vent.
import { consoleRow, crate, lattice, monitor, railing } from "../../play/reestablish-power-scene-parts.js";
import { noiseAt } from "../../play/reestablish-power-scene-town.js";
import { HALL, LANDING, LOW_FLOOR, VENT } from "./reestablish-power-shaft-plan.js";
import { heapSand, layCable, throwStones } from "./reestablish-power-shaft-slope.js";

const CONCRETE = [1.1, 1.12, 1.08];
const DARK_WALL = [0.5, 0.54, 0.55];
const STEEL = [0.42, 0.44, 0.45];
const DARK_STEEL = [0.22, 0.23, 0.24];
const YELLOW = [1.5, 1.15, 0.28];
const RED_LAMP = [1.15, 0.05, 0.035];
const DOOR_GLOW = [1.05, 0.21, 0.012];
const WHITE_LAMP = [3.4, 4, 4.2];
const TOP = LOW_FLOOR + HALL.high;
// The pillars: [x, z]. The first two stand beside the way in.
const PILLARS = [[-7.6, -28.4], [7.6, -28.4], [-7.4, -36], [7.4, -36]];
const PILLAR_WIDE = 2.1;
const DOOR_MIDDLE = 6.6;

// Floor, walls and roof. The left wall has a hole for the vent.
function buildHull(shaper) {
  const { half, near, far } = HALL;
  shaper.use("floor", [0.92, 1, 0.98]);
  const rows = [];
  for (let row = 0; row <= 9; row += 1) {
    const z = near + ((far - near) * row) / 9;
    rows.push(Array.from({ length: 14 }, (unused, column) => { return [-half + (column / 13) * half * 2, LOW_FLOOR, z]; }));
  }
  shaper.grid(rows, { sandAt: ([x, , z]) => { return 0.1 + 0.42 * noiseAt(x * 0.23, 4, z * 0.23) + 0.35 * Math.exp((near - z) / -5); } });
  const [ventLow, ventHigh] = [LOW_FLOOR + VENT.low, LOW_FLOOR + VENT.high];
  shaper.use("inner", DARK_WALL);
  // The end with the door, and the end one comes in by, round its opening.
  shaper.face([[-half, LOW_FLOOR, far], [half, LOW_FLOOR, far], [half, TOP, far], [-half, TOP, far]]);
  const mouthTop = LOW_FLOOR + LANDING.high;
  shaper.face([[half, mouthTop, near], [-half, mouthTop, near], [-half, TOP, near], [half, TOP, near]]);
  shaper.face([[half, LOW_FLOOR, near], [LANDING.half, LOW_FLOOR, near], [LANDING.half, mouthTop, near], [half, mouthTop, near]]);
  shaper.face([[-LANDING.half, LOW_FLOOR, near], [-half, LOW_FLOOR, near], [-half, mouthTop, near], [-LANDING.half, mouthTop, near]]);
  // The sides.
  shaper.face([[half, LOW_FLOOR, far], [half, LOW_FLOOR, near], [half, TOP, near], [half, TOP, far]]);
  for (const [from, to, low, high] of [[near, VENT.to, LOW_FLOOR, TOP], [VENT.from, far, LOW_FLOOR, TOP], [VENT.to, VENT.from, LOW_FLOOR, ventLow], [VENT.to, VENT.from, ventHigh, TOP]]) {
    shaper.face([[-half, low, from], [-half, low, to], [-half, high, to], [-half, high, from]]);
  }
  shaper.use("steel", [0.3, 0.32, 0.32]);
  shaper.face([[-half, TOP, far], [half, TOP, far], [half, TOP, near], [-half, TOP, near]]);
}

// Uprights, panels, drums and braces along both side walls.
function buildSides(shaper) {
  const { half, near, far } = HALL;
  for (const side of [-1, 1]) {
    // Inwards from the wall is +z here, and along it x.
    shaper.within({ at: [side * half, LOW_FLOOR, (near + far) / 2], yaw: -side * 90 }, () => {
      const long = near - far;
      // The vent on the left must stay open: where it is along this wall.
      const ventAt = (near + far) / 2 - (VENT.from + VENT.to) / 2;
      const isFree = (x, reach) => { return side > 0 || Math.abs(x + ventAt * side) > reach; };
      for (let index = 0; index <= 13; index += 1) {
        const x = -long / 2 + 0.2 + (index * (long - 0.4)) / 13;
        shaper.use("steel", DARK_STEEL);
        if (isFree(x, 0.95)) {
          shaper.box([x, 10.6, 0.12], [0.14, 10.2, 0.24]);
        }
        if (index % 3 === 0) {
          shaper.box([x, 2.8, 0.2], [0.3, 5.6, 0.4], { bevel: 0.05 });
        }
      }
      shaper.use("steel", STEEL);
      for (const [y, thick] of [[5.6, 0.42], [8.6, 0.16], [12.4, 0.2], [15.4, 0.5]]) {
        shaper.box([0, y, 0.24], [long, thick, 0.44], { bevel: 0.05 });
      }
      shaper.box([0, 0.3, 0.3], [long, 0.6, 0.6], { bevel: 0.08 });
      // The drums, each with a yellow-brown middle and three small bolts (side wall).
      for (const x of [-6.7, -2.3, 2.1]) {
        shaper.within({ at: [x, 3.1, 0.2], tilt: 90 }, () => {
          shaper.use("steel", [0.3, 0.32, 0.33]);
          shaper.turned([0, 0, 0], [[1.85, 0], [1.85, 0.5], [1.6, 0.66]], 32, { isHard: true });
          shaper.use("steel", [1.5, 1.52, 1.48]);
          shaper.turned([0, 0, 0], [[1.6, 0.66], [1.5, 0.74], [0.86, 0.84], [0.84, 0.76]], 32, { isHard: true });
          shaper.use("steel", [1.25, 0.92, 0.36]);
          shaper.turned([0, 0, 0], [[0.84, 0.76], [0.8, 0.82], [0.42, 0.86]], 26, { isHard: true });
          shaper.use("steel", [1.3, 1.3, 1.26]);
          shaper.turned([0, 0, 0], [[0.42, 0.86], [0.42, 0.98], [0.2, 1.02], [0.18, 1.1], [0.01, 1.11]], 20, { isHard: true });
          for (const angle of [0.6, 2.7, 4.8]) {
            shaper.turned([Math.sin(angle) * 1.2, 0.76, Math.cos(angle) * 1.2], [[0.15, 0], [0.15, 0.12], [0.01, 0.13]], 10, { isHard: true });
          }
        });
        shaper.use("steel", STEEL);
        for (const shift of [-1.2, 0, 1.2]) {
          shaper.beam([x + shift, 0.6, 0.9], [x + shift, 1.2, 0.9], 0.1);
        }
        shaper.beam([x - 1.7, 1.2, 0.9], [x + 1.7, 1.2, 0.9], 0.14);
        shaper.beam([x - 1.7, 0.66, 0.9], [x + 1.7, 0.66, 0.9], 0.1);
      }
      // The lattice ribs that lean in towards the roof.
      for (const x of [-4.5, 4.6]) {
        shaper.use("steel", [0.6, 0.62, 0.6]);
        if (isFree(x, 2.6)) {
          lattice(shaper, [x, 0.6, 0.9], [x, 8, 1], 0.28, 9, 0.08);
          lattice(shaper, [x, 8, 1], [x, 15.6, 2.8], 0.28, 9, 0.08);
        }
      }
    });
  }
}

// One pillar: rough concrete, a yellow line round it, a square plate on each
// of two sides, standing on a narrower steel foot.
function buildPillar(shaper, [x, z]) {
  shaper.within({ at: [x, LOW_FLOOR, z] }, () => {
    const wide = PILLAR_WIDE;
    shaper.use("steel", DARK_STEEL);
    shaper.box([0, 0.5, 0], [wide - 0.3, 1, wide - 0.3]);
    shaper.use("concrete", CONCRETE);
    shaper.box([0, 8.45, 0], [wide, 15.1, wide], { bevel: 0.07 });
    shaper.use("steel", [0.5, 0.52, 0.52]);
    for (const y of [1.5, 9.4, 12.6]) {
      for (const [across, along] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        shaper.box([across * (wide / 2 + 0.03), y, along * 0.7], [0.08, 0.16, 0.16]);
      }
    }
    shaper.use("steel", YELLOW);
    for (const side of [-1, 1]) {
      shaper.box([side * (wide / 2 + 0.03), 5.5, 0], [0.06, 0.07, wide + 0.12]);
      shaper.box([0, 5.5, side * (wide / 2 + 0.03)], [wide + 0.12, 0.07, 0.06]);
    }
    for (const [yaw, isLit] of [[0, true], [Math.sign(x) * -90, false], [180, true]]) {
      shaper.within({ at: [0, 4.5, 0], yaw }, () => {
        shaper.within({ at: [0, 0, wide / 2], roll: 45 }, () => {
          shaper.use("steel", [0.3, 0.32, 0.32]);
          shaper.box([0, 0, 0.09], [0.78, 0.78, 0.18], { bevel: 0.06 });
          shaper.use("steel", [0.75, 0.78, 0.76]);
          for (const side of [-1, 1]) {
            shaper.box([side * 0.27, 0, 0.2], [0.06, 0.5, 0.06]);
            shaper.box([0, side * 0.27, 0.2], [0.34, 0.06, 0.06]);
          }
          shaper.use("steel", DARK_STEEL);
          if (isLit) {
            shaper.use("glow", RED_LAMP);
          }
          shaper.box([0, 0, 0.21], [0.22, 0.22, 0.08]);
        });
      });
    }
  });
}

// Something with the same outline from side to side, `half` wide on each: each
// level is [height, back, front], from the foot up.
function outlined(shaper, levels, half) {
  for (let index = 0; index < levels.length - 1; index += 1) {
    const [low, lowBack, lowFront] = levels[index];
    const [high, highBack, highFront] = levels[index + 1];
    shaper.face([[-half, low, lowFront], [half, low, lowFront], [half, high, highFront], [-half, high, highFront]]);
    shaper.face([[half, low, lowBack], [-half, low, lowBack], [-half, high, highBack], [half, high, highBack]]);
    shaper.face([[half, low, lowFront], [half, low, lowBack], [half, high, highBack], [half, high, highFront]]);
    shaper.face([[-half, low, lowBack], [-half, low, lowFront], [-half, high, highFront], [-half, high, highBack]]);
  }
  const [top, back, front] = levels[levels.length - 1];
  shaper.face([[-half, top, front], [half, top, front], [half, top, back], [-half, top, back]]);
}

// A tall cabinet with a waist and six screens in two columns (the hall from
// the way in). `litScreen` is the one that is on, or null.
function monitorBank(shaper, at, yaw, litScreen = null) {
  shaper.within({ at, yaw }, () => {
    shaper.use("steel", [0.36, 0.39, 0.39]);
    outlined(shaper, [[0, -0.55, 0.6], [0.75, -0.55, 0.52], [0.8, -0.55, 0.1], [2.55, -0.55, 0.02], [2.95, -0.55, 0.62], [3.5, -0.55, 0.66]], 0.62);
    // The sides stand out a little, with a pale worn edge.
    for (const side of [-1, 1]) {
      shaper.within({ at: [side * 0.66, 0, 0] }, () => {
        shaper.use("steel", [0.3, 0.33, 0.33]);
        outlined(shaper, [[0, -0.6, 0.78], [0.7, -0.6, 0.66], [1.3, -0.6, 0.2], [2.35, -0.6, 0.18], [2.9, -0.6, 0.7], [3.54, -0.6, 0.72]], 0.06);
      });
    }
    // Each screen lies in a frame, tipped back with the front.
    for (let index = 0; index < 6; index += 1) {
      const x = -0.29 + (index % 2) * 0.58;
      const y = 1.12 + Math.floor(index / 2) * 0.52;
      shaper.use("steel", [0.62, 0.66, 0.64]);
      shaper.box([x, y, 0.12], [0.52, 0.46, 0.12], { bevel: 0.03 });
      shaper.use("steel", [0.06, 0.07, 0.08]);
      if (index === litScreen) {
        shaper.use("glow", [0.24, 0.62, 2.3]);
      }
      shaper.box([x, y + 0.01, 0.185], [0.38, 0.32, 0.03]);
    }
    if (litScreen !== null) {
      // A few bright strokes on it, like the sign in the real picture.
      shaper.use("glow", [2.4, 3.2, 4.4]);
      const [x, y] = [-0.29 + (litScreen % 2) * 0.58, 1.13 + Math.floor(litScreen / 2) * 0.52];
      for (const shift of [-0.09, -0.03, 0.03, 0.09]) {
        shaper.box([x + shift, y - Math.abs(shift) * 0.4, 0.21], [0.022, 0.2 - Math.abs(shift), 0.02]);
      }
    }
    // The desk with its keys.
    shaper.use("cells", [0.6, 0.64, 0.62]);
    shaper.face([[-0.58, 0.76, 0.86], [0.58, 0.76, 0.86], [0.58, 0.98, 0.24], [-0.58, 0.98, 0.24]], { cell: "keys" });
    shaper.use("steel", [0.45, 0.48, 0.47]);
    shaper.box([0, 0.72, 0.62], [1.24, 0.08, 0.6]);
  });
}

// A low broad console with a sloping dark screen, as beside the pillars.
function broadConsole(shaper, at, yaw) {
  shaper.within({ at, yaw }, () => {
    for (const x of [-0.95, 0.95]) {
      shaper.within({ at: [x, 0, 0] }, () => {
        shaper.use("steel", [0.36, 0.4, 0.39]);
        outlined(shaper, [[0, -0.7, 0.62], [1.05, -0.7, 0.7], [1.1, -0.7, 0.62], [1.72, -0.7, 0.12]], 0.93);
        shaper.use("steel", [0.07, 0.08, 0.09]);
        shaper.within({ at: [0.1, 1.42, 0.38], tilt: -39 }, () => {
          shaper.box([0, 0, 0], [1, 0.56, 0.04]);
        });
        shaper.use("steel", [0.6, 0.64, 0.62]);
        shaper.box([-0.66, 0.6, 0.68], [0.3, 0.5, 0.05]);
        shaper.box([0, 0.12, 0.66], [1.7, 0.08, 0.08]);
      });
    }
  });
}

// The locked door (the hall's best picture): a square on its corner in a deep
// frame, orange strips in its left and right corners and along the lower
// edges, four small lamps in the middle and one near each side corner.
function buildDoor(shaper) {
  shaper.within({ at: [0, LOW_FLOOR + DOOR_MIDDLE, HALL.far], roll: 45 }, () => {
    const half = 3.7;
    // The frame: three steps, each a little nearer.
    for (const [reach, wide, deep, tint] of [[5, 0.7, 0.7, [0.26, 0.24, 0.2]], [4.5, 0.5, 1, [0.44, 0.38, 0.3]], [4.06, 0.44, 0.8, [0.6, 0.5, 0.36]]]) {
      shaper.use("steel", tint);
      for (const side of [-1, 1]) {
        shaper.box([side * reach, 0, deep / 2], [wide, reach * 2 + wide, deep], { bevel: 0.08 });
        shaper.box([0, side * reach, deep / 2], [reach * 2 - wide, wide, deep], { bevel: 0.08 });
      }
    }
    // Pipes and blocks on the frame.
    shaper.use("steel", [0.75, 0.6, 0.4]);
    for (const side of [-1, 1]) {
      shaper.tube([[side * 4.75, -3.6, 0.86], [side * 4.75, -1, 0.9], [side * 4.68, 0.4, 1.02], [side * 4.75, 1.6, 0.9], [side * 4.75, 3.8, 0.86]], 0.06, { sides: 6 });
      shaper.tube([[-3.6, side * 4.75, 0.86], [-1, side * 4.75, 0.9], [0.4, side * 4.68, 1.02], [1.6, side * 4.75, 0.9], [3.8, side * 4.75, 0.86]], 0.06, { sides: 6 });
      for (const at of [-2.6, 0.2, 2.9]) {
        shaper.box([side * 5, at, 0.8], [0.5, 1.1, 0.3], { bevel: 0.06 });
        shaper.box([at, side * 5, 0.8], [1.1, 0.5, 0.3], { bevel: 0.06 });
      }
    }
    // The leaves: four squares round the middle, their seams upright and level
    // once the square stands on its corner, and a cross of flat bars.
    shaper.use("steel", [0.7, 0.44, 0.26]);
    shaper.box([0, 0, 0.12], [half * 2, half * 2, 0.24]);
    shaper.use("steel", [0.9, 0.52, 0.28]);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      shaper.box([x * 1.9, y * 1.9, 0.27], [3.2, 3.2, 0.08], { bevel: 0.05 });
    }
    shaper.use("steel", [0.4, 0.33, 0.25]);
    for (const roll of [45, -45]) {
      shaper.box([0, 0, 0.32], [0.1, half * 2.7, 0.06], { roll });
    }
    shaper.use("steel", [0.9, 0.7, 0.44]);
    shaper.box([-1.9, 0.06, 0.34], [3.4, 0.2, 0.06]);
    shaper.box([0.06, -1.9, 0.34], [0.2, 3.4, 0.06]);
    // The strips. In this turned frame the left corner is (-, +), the right one
    // (+, -), and the lower one (-, -).
    const edge = half - 0.22;
    shaper.use("glow", DOOR_GLOW);
    for (const [from, to] of [[-edge, -edge * 0.36]]) {
      const [middle, long] = [(from + to) / 2, to - from];
      shaper.box([middle, edge, 0.36], [long, 0.2, 0.1]);
      shaper.box([edge, middle, 0.36], [0.2, long, 0.1]);
    }
    for (const [from, to] of [[-edge * 0.25, edge], [-edge * 0.74, -edge * 0.46]]) {
      const [middle, long] = [(from + to) / 2, to - from];
      shaper.box([-edge, middle, 0.36], [0.2, long, 0.1]);
      shaper.box([middle, -edge, 0.36], [long, 0.2, 0.1]);
    }
    // The strips in the upper corner are out.
    shaper.use("steel", [0.8, 0.6, 0.24]);
    shaper.box([edge * 0.55, edge, 0.36], [edge * 0.8, 0.12, 0.08]);
    shaper.box([edge, edge * 0.55, 0.36], [0.12, edge * 0.8, 0.08]);
    for (const [x, y, size] of [[-0.3, 0.3, 0.17], [0.3, -0.3, 0.17], [0.3, 0.3, 0.1], [-0.3, -0.3, 0.1], [-edge + 0.5, edge - 0.5, 0.2], [edge - 0.5, -edge + 0.5, 0.2]]) {
      shaper.use("steel", [0.3, 0.27, 0.22]);
      shaper.box([x, y, 0.36], [size * 1.9, size * 1.9, 0.08]);
      shaper.use("glow", WHITE_LAMP);
      shaper.box([x, y, 0.42], [size, size, 0.06]);
    }
  });
}

// The open metal stairs, the rail and the desks under the door, and the two
// pairs of lamps high beside it.
function buildDoorEnd(shaper, random) {
  const { far } = HALL;
  const [foot, head] = [far + 5.6, far + 1.4];
  const high = 3.1;
  shaper.use("steel", [1.1, 1.12, 1.05]);
  for (const side of [-1, 1]) {
    shaper.beam([side * 2.75, LOW_FLOOR, foot], [side * 2.2, LOW_FLOOR + high, head], 0.12, 0.3);
    shaper.beam([side * 1.9, LOW_FLOOR, head], [side * 1.9, LOW_FLOOR + high, head], 0.14);
  }
  for (let step = 0; step < 11; step += 1) {
    const share = (step + 0.5) / 11;
    const z = foot + (head - foot) * share;
    shaper.box([0, LOW_FLOOR + high * share + 0.04, z], [(2.7 - 0.55 * share) * 2, 0.07, 0.2]);
  }
  shaper.use("floor", [0.8, 0.8, 0.76]);
  shaper.box([0, LOW_FLOOR + high, far + 0.9], [4.6, 0.12, 1.3], { bevel: 0.03 });
  shaper.use("steel", STEEL);
  for (const side of [-1, 1]) {
    // The rail and the plinth behind the desks.
    shaper.box([side * 8.6, LOW_FLOOR + 2.3, far + 0.75], [12.4, 0.16, 0.16]);
    shaper.box([side * 8.6, LOW_FLOOR + 2.75, far + 0.75], [12.4, 0.08, 0.1]);
    for (let index = 0; index < 6; index += 1) {
      shaper.box([side * (3 + index * 2.3), LOW_FLOOR + 1.4, far + 0.75], [0.12, 2.8, 0.12]);
    }
  }
  consoleRow(shaper, [-6.4, LOW_FLOOR, far + 1.9], 0, 4, { monitors: [1, 0, 1, 0], tint: [0.62, 0.62, 0.58] });
  consoleRow(shaper, [6.4, LOW_FLOOR, far + 1.9], 0, 4, { monitors: [0, 1, 0, 1], tint: [0.62, 0.62, 0.58] });
  // Orange chairs, one of them knocked over.
  for (const [x, z, yaw, roll] of [[-7.4, far + 3.5, 200, 0], [6.1, far + 3.4, 160, 0], [8.1, far + 3.9, 120, 0], [-4.6, far + 4.1, 40, 84]]) {
    shaper.within({ at: [x, LOW_FLOOR + 0.02 + 0.24 * Number(roll > 0), z], yaw, roll }, () => {
      shaper.use("steel", [1.5, 0.42, 0.16]);
      shaper.box([0, 0.5, 0], [0.5, 0.08, 0.5], { bevel: 0.02 });
      shaper.box([0, 0.86, -0.25], [0.46, 0.46, 0.07], { bevel: 0.02, tilt: -8 });
      shaper.use("steel", DARK_STEEL);
      shaper.box([0, 0.26, 0], [0.07, 0.46, 0.07]);
      shaper.box([0, 0.04, 0], [0.56, 0.05, 0.07]);
      shaper.box([0, 0.04, 0], [0.07, 0.05, 0.56]);
      shaper.box([0, 0.62, -0.25], [0.06, 0.3, 0.05]);
    });
  }
  // The wall round the door: great uprights, cross beams and leaning struts.
  for (const side of [-1, 1]) {
    shaper.use("steel", DARK_STEEL);
    for (const x of [7.2, 10.4, 13.6]) {
      shaper.box([side * x, LOW_FLOOR + HALL.high / 2, far + 0.25], [0.5, HALL.high, 0.5], { bevel: 0.08 });
    }
    shaper.box([side * 10.8, LOW_FLOOR + 6.4, far + 0.3], [8, 0.5, 0.5], { bevel: 0.08 });
    shaper.box([side * 10.8, LOW_FLOOR + 11.4, far + 0.3], [8, 0.4, 0.4], { bevel: 0.08 });
    shaper.use("steel", STEEL);
    shaper.beam([side * 6.9, LOW_FLOOR + 6.2, far + 0.6], [side * 4.4, LOW_FLOOR + 3.4, far + 0.9], 0.24);
    shaper.beam([side * 7.1, LOW_FLOOR + 7.4, far + 0.6], [side * 4.7, LOW_FLOOR + 9.9, far + 0.9], 0.24);
    // The left pair shines, of the right one only the upper lamp.
    for (const [y, isLit] of [[12.6, true], [11.95, side < 0]]) {
      shaper.use("steel", DARK_STEEL);
      shaper.box([side * 4.4, LOW_FLOOR + y, far + 0.3], [1.25, 0.5, 0.6]);
      shaper.use("steel", [0.4, 0.42, 0.4]);
      if (isLit) {
        shaper.use("glow", [2.4, 3.1, 2.7]);
      }
      shaper.box([side * 4.4, LOW_FLOOR + y, far + 0.62], [1.05, 0.3, 0.06]);
    }
  }
  heapSand(shaper, [4.2, LOW_FLOOR, far + 2.6], [1.8, 1.9, 0.95]);
  throwStones(shaper, random, [0, LOW_FLOOR, far + 6.6], 24, [4, 1]);
}

// The catwalk high on the left, and the opening to the vents behind it.
function buildWayOn(shaper) {
  const y = LOW_FLOOR + 8.7;
  const [near, far] = [PILLARS[2][1] + 0.6, HALL.far + 0.3];
  const x = -7.6;
  shaper.use("cells", [0.42, 0.48, 0.46]);
  const long = near - far;
  for (let index = 0; index < 4; index += 1) {
    shaper.box([x, y, far + ((index + 0.5) * long) / 4], [1.9, 0.08, long / 4], { cells: { top: "vent", bottom: "vent" } });
  }
  shaper.use("steel", [0.85, 0.9, 0.84]);
  for (const side of [-1, 1]) {
    shaper.box([x + side * 0.98, y - 0.05, (near + far) / 2], [0.1, 0.34, long]);
    // A small red lamp at each end.
    for (const z of [near - 0.4, far + 0.7]) {
      shaper.use("glow", RED_LAMP);
      shaper.box([x + side * 1.05, y + 0.02, z], [0.08, 0.13, 0.13]);
      shaper.use("steel", [0.85, 0.9, 0.84]);
    }
  }
  // Over to the opening: a narrow plank of the same grating.
  shaper.use("cells", [0.42, 0.48, 0.46]);
  const middle = (VENT.from + VENT.to) / 2;
  shaper.box([(x - HALL.half) / 2 - 0.3, y - 0.02, middle], [HALL.half + x - 0.4, 0.07, 0.9], { cells: { top: "vent", bottom: "vent" } });
  shaper.use("steel", STEEL);
  shaper.beam([-HALL.half, y - 1.6, middle], [-HALL.half + 2.4, y - 0.1, middle], 0.14);
  // The opening: a pale frame, two lamps on its side, and a lined duct behind.
  const [low, high] = [LOW_FLOOR + VENT.low, LOW_FLOOR + VENT.high];
  const [left, back] = [-HALL.half, -HALL.half - VENT.deep];
  shaper.use("steel", [1.35, 1.12, 0.62]);
  shaper.face([[left, low, VENT.from], [back, low, VENT.from], [back, low, VENT.to], [left, low, VENT.to]]);
  shaper.face([[back, high, VENT.from], [left, high, VENT.from], [left, high, VENT.to], [back, high, VENT.to]]);
  shaper.face([[back, low, VENT.from], [left, low, VENT.from], [left, high, VENT.from], [back, high, VENT.from]]);
  shaper.face([[left, low, VENT.to], [back, low, VENT.to], [back, high, VENT.to], [left, high, VENT.to]]);
  shaper.use("cells", [0.9, 0.75, 0.42]);
  shaper.face([[back, low, VENT.to], [back, low, VENT.from], [back, high, VENT.from], [back, high, VENT.to]], { cell: "vent" });
  shaper.use("steel", [0.5, 0.44, 0.3]);
  for (let index = 1; index < 5; index += 1) {
    const at = left - index * 0.9;
    for (const z of [VENT.from + 0.04, VENT.to - 0.04]) {
      shaper.box([at, (low + high) / 2, z], [0.08, high - low, 0.08]);
    }
    shaper.box([at, high - 0.04, middle], [0.08, 0.08, VENT.to - VENT.from]);
  }
  shaper.use("steel", [0.95, 0.9, 0.7]);
  for (const z of [VENT.from - 0.1, VENT.to + 0.1]) {
    shaper.box([left + 0.06, (low + high) / 2, z], [0.24, high - low + 0.4, 0.2], { bevel: 0.03 });
  }
  for (const edge of [low - 0.1, high + 0.1]) {
    shaper.box([left + 0.06, edge, middle], [0.24, 0.2, VENT.to - VENT.from], { bevel: 0.03 });
  }
  shaper.use("glow", [4.2, 3.5, 1.9]);
  for (const height of [low + 0.6, high - 0.6]) {
    shaper.box([left - 0.35, height, VENT.to - 0.06], [0.34, 0.34, 0.08]);
  }
  shaper.box([back + 0.5, high - 0.1, middle], [0.5, 0.06, 0.7]);
}

// The storeys of grating against concrete in the corner on the right.
function buildShelves(shaper) {
  const { half, near } = HALL;
  const [left, right, back, front] = [9.4, half - 0.5, near - 0.35, near - 4.2];
  const middle = (left + right) / 2;
  shaper.use("concrete", CONCRETE);
  shaper.box([middle, LOW_FLOOR + 5.6, back], [right - left, 11.2, 0.5], { bevel: 0.05 });
  for (const y of [3.4, 7.4, 11.3]) {
    shaper.use("cells", [0.4, 0.45, 0.44]);
    for (const [from, to] of [[left, middle], [middle, right]]) {
      shaper.box([(from + to) / 2, LOW_FLOOR + y, (back + front) / 2], [to - from, 0.1, back - front], { cells: { top: "vent", bottom: "vent" } });
    }
    shaper.use("steel", STEEL);
    shaper.box([middle, LOW_FLOOR + y - 0.12, front], [right - left + 0.3, 0.42, 0.28], { bevel: 0.05 });
    shaper.box([left, LOW_FLOOR + y - 0.12, (back + front) / 2], [0.28, 0.42, back - front], { bevel: 0.05 });
  }
  shaper.use("steel", DARK_STEEL);
  for (const x of [left, right]) {
    shaper.box([x, LOW_FLOOR + 5.7, front], [0.4, 11.4, 0.5], { bevel: 0.06 });
  }
  monitorBank(shaper, [11.4, LOW_FLOOR + 7.45, back - 0.9], 180, 3);
  monitorBank(shaper, [12.9, LOW_FLOOR + 3.45, back - 0.9], 180);
  broadConsole(shaper, [12, LOW_FLOOR, back - 1.2], 180);
  crate(shaper, [13.2, LOW_FLOOR + 7.45, back - 1.2], { yaw: 8, size: 1.3, foil: ["back"] });
  railing(shaper, [[left + 0.2, LOW_FLOOR + 7.45, front], [right - 0.2, LOW_FLOOR + 7.45, front]], 1, [0.5, 0.54, 0.52]);
}

// Trusses and round fittings under the roof.
function buildRoof(shaper) {
  const { half, near, far } = HALL;
  for (const z of [near - 3.6, near - 9.4, near - 14.6]) {
    shaper.use("steel", DARK_STEEL);
    shaper.beam([-half, TOP - 0.3, z], [half, TOP - 0.3, z], 0.4, 0.4);
    shaper.beam([-half, TOP - 2.1, z], [half, TOP - 2.1, z], 0.26, 0.3);
    shaper.use("steel", STEEL);
    for (let index = 0; index < 12; index += 1) {
      const x = -half + index * 2.5;
      const isRising = Number(index % 2 === 0);
      shaper.beam([x, TOP - 0.4 - 1.6 * isRising, z], [x + 2.5, TOP - 2 + 1.6 * isRising, z], 0.12);
    }
  }
  shaper.use("steel", DARK_STEEL);
  for (const x of [-10.8, -3.6, 3.6, 10.8]) {
    shaper.box([x, TOP - 0.25, (near + far) / 2], [0.4, 0.5, near - far], { bevel: 0.06 });
  }
  for (const [x, z] of [[11.2, -33.4], [-11.2, -33.4], [11.2, -40.6], [-11.2, -30]]) {
    shaper.within({ at: [x, TOP - 1.4, z], roll: 180 }, () => {
      shaper.use("steel", [0.34, 0.36, 0.36]);
      shaper.turned([0, 0, 0], [[2.3, -1.2], [2.3, 0], [2, 0.3], [1.1, 0.42]], 30, { isHard: true });
      shaper.use("steel", [1, 1.04, 1]);
      shaper.turned([0, 0, 0], [[1.1, 0.42], [1, 0.5], [0.4, 0.56], [0.36, 0.86], [0.01, 0.88]], 22, { isHard: true });
    });
  }
}

// What lies on the floor: great steel plates, cables, sand and stones.
function buildFloor(shaper, random) {
  shaper.use("cells", [0.86, 0.95, 0.94], 0.1);
  const plates = [[-1.8, -29.4, 3.6, 0], [2, -30.2, 3.2, 2], [0.6, -33.6, 4.2, 28], [-3.4, -34.4, 3, -8], [3.8, -35.6, 3, 4], [-1, -37.4, 3.4, -4], [-10.6, -33, 3, 10], [11, -38, 3, -12], [5.4, -31.4, 2.4, 52]];
  for (const [x, z, size, yaw] of plates) {
    shaper.box([x, LOW_FLOOR + 0.05, z], [size, 0.09, size * 0.8], { yaw, tilt: 0.5, cells: { top: "plate" }, bevel: 0.02 });
  }
  const low = LOW_FLOOR + 0.16;
  const loop = Array.from({ length: 30 }, (unused, index) => {
    const angle = index * 0.5;
    return [1.4 + Math.sin(angle) * (1.05 + index * 0.012), low + index * 0.004, -31.6 + Math.cos(angle) * 0.8];
  });
  layCable(shaper, [...loop, [2.8, low, -33], [2.2, low, -34.8], [0.6, low, -36.2], [-0.6, low, -38], [-0.2, low, -40.4], [-1.2, low, -43]], 0.065);
  layCable(shaper, [[-6, low, -34.6], [-4, low + 0.1, -35.6], [-1.6, low + 0.05, -36], [0.6, low, -35.2], [2.6, low, -35.9], [4, low, -38], [4.6, low, -40.6], [3.2, low, -43.4]], 0.07);
  layCable(shaper, [[-3.6, low, -30.4], [-2.4, low, -32.6], [-2.8, low, -35], [-1.6, low, -37.6], [-2.2, low, -40.8], [-4.4, low, -42.6]], 0.055);
  heapSand(shaper, [-6, LOW_FLOOR, -33], [4.6, 3.4, 1.15]);
  heapSand(shaper, [6.2, LOW_FLOOR, -29.6], [3.8, 2.8, 0.8]);
  heapSand(shaper, [-11.6, LOW_FLOOR, -28.8], [3.2, 2.6, 1.3]);
  heapSand(shaper, [10.8, LOW_FLOOR, -41.6], [3.4, 2.6, 0.9]);
  throwStones(shaper, random, [-3.4, LOW_FLOOR + 0.05, -33.4], 46, [2.6, 2.6]);
  throwStones(shaper, random, [3, LOW_FLOOR, -29.6], 34, [4, 2]);
  throwStones(shaper, random, [0, LOW_FLOOR, -38.4], 22, [6, 2]);
  // The slatted steps on both sides of the way in.
  for (const side of [-1, 1]) {
    shaper.use("steel", [0.7, 0.74, 0.7]);
    for (let step = 0; step < 5; step += 1) {
      shaper.box([side * 4.35, LOW_FLOOR + 0.2 + step * 0.17, HALL.near - 1.5 + step * 0.3], [1.5, 0.05, 0.22]);
    }
    for (const x of [3.6, 5.1]) {
      shaper.beam([side * x, LOW_FLOOR, HALL.near - 1.7], [side * x, LOW_FLOOR + 0.95, HALL.near - 0.15], 0.07, 0.24);
    }
    // The frame round the way in.
    shaper.use("steel", DARK_STEEL);
    shaper.box([side * (LANDING.half + 0.3), LOW_FLOOR + LANDING.high / 2, HALL.near - 0.2], [0.6, LANDING.high, 0.5], { bevel: 0.08 });
  }
  shaper.use("steel", DARK_STEEL);
  shaper.box([0, LOW_FLOOR + LANDING.high + 0.25, HALL.near - 0.2], [LANDING.half * 2 + 1.2, 0.5, 0.5], { bevel: 0.08 });
}

// Builds the hall.
export function buildHall(shaper, random) {
  buildHull(shaper);
  buildSides(shaper);
  for (const pillar of PILLARS) {
    buildPillar(shaper, pillar);
    // Beside each a console, turned to the middle and to the way in.
    const [x, z] = pillar;
    const side = Math.sign(x);
    monitorBank(shaper, [x - side * 1.75, LOW_FLOOR, z + 0.3], -side * 62);
  }
  broadConsole(shaper, [-9.3, LOW_FLOOR, -34.2], 24);
  broadConsole(shaper, [9.3, LOW_FLOOR, -34.2], -24);
  monitor(shaper, [9.6, LOW_FLOOR + 0.02, -30.8], 200);
  buildDoor(shaper);
  buildDoorEnd(shaper, random);
  buildWayOn(shaper);
  buildShelves(shaper);
  buildRoof(shaper);
  buildFloor(shaper, random);
}
