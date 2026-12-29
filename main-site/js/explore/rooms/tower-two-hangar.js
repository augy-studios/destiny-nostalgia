// Explore: the Hangar of the Tower of Destiny 2: a long dark hall with a great round door
// at both ends, one to the mountains in the north and one to the City in the south. Here
// are its floor, walls and doors. The rest of it:
//   tower-two-hangar-parts.js  the outline of the doors, nets, landing places, racks
//   tower-two-hangar-apron.js  what lies before the doors
//   tower-two-hangar-roof.js   ribs, pipes, ducts, cranes and lamps under the roof
//   tower-two-hangar-west.js   the west side
//   tower-two-hangar-bay.js    the crew's lower floor in the west
//   tower-two-hangar-glare.js  the daylight in the doors
//   tower-two-hangar-east.js   the east side with towers, racks and a shrine
//   tower-two-crew.js          Saint-14's corner, and tower-two-ships.js the ships
// All of them build round a floor at y 0. onHangarLevel() puts it at LEVELS.hangar.
import { HANGAR, HANGAR_DOOR, HANGAR_LOW } from "./tower-two-plan.js";
import { SHAFT_DOOR } from "./tower-two-hangar-bay.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, cone, girder, holed, look, lump, patch, plane, slab } from "./tower-two-parts.js";
import { DARK, GREY, IN, PALE, RED, RIM, SLATE, TREAD, YELLOW, banner, bentBeam, doorBand, doorFace, doorLine, doorWall, floorSign, landingPlace, lowRail, onHangarLevel, outside, paintedRoad } from "./tower-two-hangar-parts.js";

const { left, right, back, front, top } = HANGAR;
const LOW = HANGAR_LOW;
// The two landing places: [left, right, back, front].
const PLACES = [[89, 119, -55.4, -32], [89, 119, -5.4, 17.6]];
// The low windows in the east wall, as metres from the north: [from, to, low, high].
export const EAST_WINDOWS = [[13, 19.4, 1.5, 4.6], [28, 34, 1.5, 4.6], [41, 47, 1.5, 4.6], [60, 65, 1.5, 4.6]];

// The floor: steel with a grip, two landing places, painted roads and yards between them,
// and a long painted cloth across the middle.
export const buildHangarFloor = onHangarLevel((w) => {
  const shine = [];
  // All of it but the lower floor of the crew.
  slab(w, LOW.right, right, back, front, 0, TREAD);
  slab(w, left, LOW.right, back, LOW.back, 0, TREAD);
  slab(w, left, LOW.right, LOW.front, front, 0, TREAD);
  // The two pads: the one in the south has sun on it.
  shine.push(...landingPlace(w, PLACES[0], SLATE), ...landingPlace(w, PLACES[1], look("landing", [0.42, 0.43, 0.47], 0.3)));
  // Gratings, pale lines and a number on the one in the north.
  const grate = PAINTS.grate(IN);
  for (const box of [[92.6, 103.4, -51.8, -44.6], [104.6, 115.4, -51.8, -44.6], [104.6, 115.4, -43.4, -35.6]]) {
    slab(w, ...box, 0.07, grate);
  }
  slab(w, 92.1, 115.9, -44.3, -43.7, 0.09, RIM);
  slab(w, 103.7, 104.3, -51.9, -44.3, 0.09, RIM);
  slab(w, 103.7, 104.3, -43.7, -35.5, 0.09, RIM);
  floorSign(w, [98.4, 102.8, -43, -40.4], 0.08, "number", [0.7, 0.68, 0.63], 0);
  // Dark blue yards with yellow lines between the two, and beside the roads.
  const yard = look("landing", [0.39, 0.41, 0.49], IN);
  for (const [from, to, near, far, columns] of [[89, 119, -30.6, -23.6, 3], [89, 119, -14.4, -6.8, 3]]) {
    slab(w, from, to, near, far, 0.03, yard);
    for (const z of [near + 0.12, far - 0.12]) {
      slab(w, from, to, z - 0.12, z + 0.12, 0.05, YELLOW);
    }
    for (let index = 0; index <= columns; index += 1) {
      const x = from + 0.12 + ((to - from - 0.24) * index) / columns;
      slab(w, x - 0.12, x + 0.12, near + 0.24, far - 0.24, 0.05, YELLOW);
    }
  }
  slab(w, 79.8, 83.6, -56, -10, 0.03, yard);
  slab(w, 126, 133.6, -46, -26, 0.03, yard);
  slab(w, 126, 133.6, 0, 18, 0.03, yard);
  paintedRoad(w, 86.4, -56.6, 18.8, 84.6);
  paintedRoad(w, 122.6, -56.6, 18.8, 124.6);
  // Sandy dirt, and the cloth with its big eyes.
  slab(w, 88.2, 120.4, -22.8, -15, 0.025, look("tread", [0.42, 0.32, 0.23], IN));
  const cells = 6;
  for (let index = 0; index < cells; index += 1) {
    const from = 87.4 + index * 5;
    const skew = 0.5 * Math.sin(index * 1.7);
    if (index > 0 && index < cells - 1) {
      floorSign(w, [from, from + 5, -21.2, -16.6], 0.06, "eyes", [0.56, 0.44, 0.22], 0, 0.16);
    } else {
      slab(w, from, from + 5, -21 + skew, -16.8 + skew * 0.5, 0.06, look("cloth", [0.66, 0.62, 0.55], 0.16));
    }
  }
  lowRail(w, 90, 96.6, -31.4);
  lowRail(w, 98, 104.6, -31.4);
  // A football, and cones.
  football(w, [99.6, 0.44, -14.7], 0.42);
  for (const [x, z] of [[110.4, -23.2], [93.4, -14.6], [95.4, -7.4], [88.2, -28.6], [117.8, -30.4], [84.4, -7.6], [124, -8.6]]) {
    cone(w, [x, 0.04, z], 0.3);
  }
  // The edge of the lower floor.
  const edge = look("steel", [0.46, 0.46, 0.5], IN);
  w.quad([LOW.right, -LOW.deep, LOW.back], [LOW.right, -LOW.deep, LOW.front], [LOW.right, 0, LOW.front], [LOW.right, 0, LOW.back], edge);
  for (const z of [LOW.back, LOW.front]) {
    w.quad([left, -LOW.deep, z], [LOW.right, -LOW.deep, z], [LOW.right, 0, z], [left, 0, z], edge);
  }
  return shine;
});

// A white ball with dark patches.
function football(w, at, radius) {
  const count = [5, 7, 10][w.detail];
  const rings = [];
  for (let index = 0; index <= count; index += 1) {
    const turn = (index / count) * Math.PI;
    rings.push([-Math.cos(turn) * radius, Math.max(Math.sin(turn) * radius, 0.004)]);
  }
  w.turned(at, [0.3, 1, 0.2], rings, [8, 12, 20][w.detail], look("steel", [0.82, 0.82, 0.8], 0.3), {
    lookAt(row, column) {
      if ((row * 2 + column) % 5 === 0) {
        return PAINTS.black(0.3);
      }
      return look("steel", [0.82, 0.82, 0.8], 0.3);
    },
  });
}

// One end of the hall: the wall with its great door, the yellow frame of the door, the big
// flat leaf that covers its east, and a second yellow rib inside. `out` is the way out.
function buildEnd(w, z, out, line) {
  const shine = [];
  doorWall(w, z, [left, right, 0, top], DARK, line);
  const inner = z - out * 0.5;
  // A thick yellow edge with a dark one round it, and a deep yellow side.
  const wide = outside(line, 1.15);
  doorFace(w, line, wide, inner, YELLOW);
  doorBand(w, line, inner, z + out * 1.7, YELLOW);
  doorBand(w, wide, inner, z, DARK);
  doorBand(w, line, z + out * 1.7, z + out * 3, look("steel", [0.3, 0.3, 0.33], 0.3));
  // The second rib stands further in, on dark ribs that reach the wall.
  const rib = outside(line, 2.1);
  const far = z - out * 3.4;
  doorFace(w, rib, outside(line, 2.9), far, YELLOW);
  doorBand(w, rib, far, far + out * 0.8, YELLOW);
  const each = [5, 4, 4][w.detail];
  for (let index = 2; index < line.length - 2; index += 1) {
    const [x, y] = line[index];
    if (index % each === 0) {
      w.bar([wide[index][0], wide[index][1], inner], [rib[index][0], rib[index][1], far + out * 0.8], 0.5, 0.5, DARK);
    }
    if (index % each === 1 && y > 3) {
      // Small pale lamps along the frame.
      w.box([x, y - 0.1, inner - out * 0.1], [0.7, 0.3, 0.3], look("steel", [0.62, 0.62, 0.62], IN));
      w.box([x, y - 0.16, inner - out * 0.24], [0.5, 0.16, 0.06], look("lamp", [0.86, 0.92, 1], 0.7));
    }
  }
  // The leaf: pale plates, dark braces on the inside, and checks up its free edge.
  const { leaf, right: doorRight, top: high } = HANGAR_DOOR;
  const middle = z + out * 0.95;
  const pale = look("container", [0.82, 0.85, 0.92], 0.5);
  const [from, to] = [leaf, doorRight + 1];
  const plate = { ...pale, kind: look("steel", [0, 0, 0]).kind };
  w.box([(from + to) / 2, high / 2, middle], [to - from, high, 0.5], plate, "bottom");
  const face = middle - out * 0.42;
  const brace = look("steel", [0.5, 0.53, 0.6], 0.2);
  for (const [one, two] of [[[from + 0.4, 0], [from + 0.4, high]], [[from + 6.4, 0], [from + 6.4, high]], [[to - 0.6, 0], [to - 0.6, high]], [[from + 0.4, 5.6], [to, 5.6]], [[from + 0.4, 11], [to, 11]], [[from + 0.4, 0.3], [to, 0.3]], [[from + 0.8, 5.6], [from + 6.2, 0.4]], [[from + 6.6, 0.4], [to - 0.8, 5.4]], [[from + 0.8, 10.8], [from + 6.2, 5.8]], [[from + 6.6, 5.8], [to - 0.8, 10.8]], [[from + 0.8, 11.2], [from + 6.2, 16]], [[from + 6.6, 16], [to - 0.8, 11.2]]]) {
    w.bar([...one, face], [...two, face], 0.5, 0.36, brace, { up: [0, 0, 1] });
  }
  for (const side of [-0.26, 0.26]) {
    const d = middle + side + Math.sign(side) * 0.02;
    w.quad([from, 0, d], [from + 0.22, 0, d], [from + 0.22, high, d], [from, high, d], look("barrier", [0.6, 0.1, 0.1], 0.3), [[0, 0], [0.01, 0], [0.01, high], [0, high]]);
  }
  w.quad([from - 0.02, 0, middle - 0.25], [from - 0.02, 0, middle + 0.25], [from - 0.02, high, middle + 0.25], [from - 0.02, high, middle - 0.25], look("barrier", [0.6, 0.1, 0.1], 0.3), [[0, 0], [0.01, 0], [0.01, high], [0, high]]);
  return shine;
}

// The four walls, the ceiling, and the two doors.
export const buildHangarWalls = onHangarLevel((w) => {
  const line = doorLine(w.detail);
  const shine = [...buildEnd(w, back, -1, line), ...buildEnd(w, front, 1, line)];
  const deep = front - back;
  // West: the bay of the lower floor. Its lower part is pale
  // steel, and a band of padded plates runs along it higher up.
  const west = plane([left, 0, front], [0, -1]);
  const bay = [front - LOW.front, front - LOW.back, -LOW.deep, LOW.top];
  // The bay's own walls and ceiling begin right at this wall, so its opening needs no sides:
  // they would lie in the same planes and flicker.
  holed(w, west, [0, deep, 0, 9.4], [bay], PALE);
  holed(w, west, [0, deep, 9.4, 15], [bay], look("quilt", [0.66, 0.66, 0.68], IN));
  patch(w, west, [0, deep, 15, top], DARK);
  lump(w, west, [0, deep, 15, 15.7], 0, 0.7, GREY);
  lump(w, west, [bay[1], deep, 9, 9.5], 0, 0.5, GREY);
  for (const z of [-55, -48.4, -30.6, -9.6]) {
    banner(w, west, [front - z, 13.8], [1.1, 2.6], 0.3);
  }
  for (let index = 0; index < 13; index += 1) {
    const u = 1.4 + index * 6.2;
    if (u > bay[0] - 1.4 && u < bay[1] + 1) {
      lump(w, west, [u, u + 1, 11.4, 15], 0, 0.6, GREY);
      continue;
    }
    lump(w, west, [u, u + 1, 0, 15], 0, 0.6, GREY);
    for (const [shift, v] of [[2.2, 11], [2.2, 13.2], [4.6, 12.2]]) {
      if (u + shift + 0.6 < deep) {
        vent(w, west, [u + shift, v], 0.56);
      }
    }
  }
  // East: dark, with low windows to the daylight between slanted piers.
  const east = plane([right, 0, back], [0, 1]);
  holed(w, east, [0, deep, 0, top], EAST_WINDOWS, look("concrete", [0.36, 0.37, 0.42], IN), { deep: 1.4, side: PAINTS.steel(0.4) });
  for (const [from, to, low, high] of EAST_WINDOWS) {
    lump(w, east, [from - 0.3, to + 0.3, low - 0.3, low], 0, 0.3, GREY);
    lump(w, east, [from - 0.3, to + 0.3, high, high + 0.4], 0, 0.4, GREY);
    shine.push([...east((from + to) / 2, 3, 1), 6, 0.76, 0.86, 1, 0.24]);
  }
  for (const u of [10.6, 23.6, 37.6, 55, 68.4]) {
    // Each pier leans into the hall towards the roof.
    for (const side of [0, 1.2]) {
      w.quad(east(u + side, 0, 0), east(u + side, 0, 1.6), east(u + side, 15, 4.4), east(u + side, 15, 0), DARK);
    }
    w.quad(east(u, 0, 1.6), east(u + 1.2, 0, 1.6), east(u + 1.2, 15, 4.4), east(u, 15, 4.4), GREY);
    lump(w, east, [u - 0.2, u + 1.4, 15, 15.6], 0, 4.8, DARK);
  }
  // The bay of the lower floor: three walls, a ceiling and the floor. In its west wall is
  // the tall opening of the shaft that leads up to the Courtyard.
  const floor = look("landing", [0.6, 0.6, 0.67], 0.2);
  slab(w, LOW.left, LOW.right, LOW.back, LOW.front, -LOW.deep, floor);
  slab(w, LOW.left, left, LOW.back, LOW.front, LOW.top, look("concrete", [0.24, 0.24, 0.28], IN));
  const plates = look("plates", [0.54, 0.53, 0.6], IN);
  holed(w, plane([LOW.left, 0, LOW.front], [0, -1]), [0, LOW.front - LOW.back, -LOW.deep, LOW.top], [[LOW.front - SHAFT_DOOR.front, LOW.front - SHAFT_DOOR.back, 0, SHAFT_DOOR.top]], plates);
  patch(w, plane([LOW.left, 0, LOW.back], [1, 0]), [0, left - LOW.left, -LOW.deep, LOW.top], plates);
  patch(w, plane([left, 0, LOW.front], [-1, 0]), [0, left - LOW.left, -LOW.deep, LOW.top], plates);
  // The ceiling: dark plates between long beams.
  slab(w, left, right, back, front, top, look("concrete", [0.2, 0.2, 0.24], 0.02));
  const beams = [8, 11, 14][w.detail];
  for (let index = 0; index < beams; index += 1) {
    const x = left + 3 + ((right - left - 6) * index) / (beams - 1);
    w.box([x, top - 0.5, (back + front) / 2], [0.7, 1, deep - 0.2], [DARK, look("steel", [0.3, 0.31, 0.36], IN)][index % 2], "top");
  }
  // Red steps of paint at the foot of the doors, and columns in the corners.
  for (const [z, out] of [[back, -1], [front, 1]]) {
    for (const x of [left + 1.2, right - 1.2]) {
      girder(w, [x, 0, z - out * 0.8], [x, top, z - out * 0.8], 1.2, GREY, [1, 0, 0]);
    }
    bentBeam(w, [[left + 2.6, 0, z - out * 1.2], [left + 2.6, 12, z - out * 1.2], [left + 4.8, 19.4, z - out * 1.2]], 0.28, [YELLOW, RED][Math.round(chanceAt(z, 1, 7))]);
  }
  return shine;
});

// A round dark opening with a pale ring, on a plane.
export function vent(w, on, [u, v], radius, d = 0.06) {
  const steps = [6, 8, 14][w.detail];
  const at = (index, size, out) => {
    const turn = (index / steps) * Math.PI * 2;
    return on(u + Math.cos(turn) * size, v + Math.sin(turn) * size, out);
  };
  for (let index = 0; index < steps; index += 1) {
    w.quad(at(index, radius, d), at(index + 1, radius, d), at(index + 1, radius * 1.2, d), at(index, radius * 1.2, d), GREY);
    if (index % 2 === 0) {
      w.quad(on(u, v, d), at(index, radius, d), at(index + 1, radius, d), at(index + 2, radius, d), PAINTS.black(IN));
    }
  }
}
