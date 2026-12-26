// Explore: the long sides of the Morning Star's hall. Red balconies with black
// rims run from the pods to the side rooms, over dark walls with a white foot.
// Over them hangs a white beam, and further north the white slopes of the roof
// with their red pictures.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { EAST_EDGE, FLOOR, LEDGE_SOUTH, LOWER_BAY, LOWER_LOCK, PLATFORM, ROOF, SLOPE, STAGE, UPPER, WEST_EDGE, WINDOW, WING } from "./atraks-plan.js";
import { buildLock, signWall } from "./atraks-locks.js";
import { INK, capsuleCrate, floorMark, stripLamp, wallMark } from "./atraks-things.js";

const COLUMN = paintOf("#3d404c", { gloss: 0.4, kind: "plates" });
// A paler red than that of the other red floors, as it lies in dim light.
const RED = paintOf("#8a3226", { gloss: 0.4, kind: "plates" });
const PARAPET = paintOf("#8f929b", { gloss: 0.4 });
const PILLAR = paintOf("#4a2620", { gloss: 0.35, kind: "plates" });
const PALE_LAMP = paintOf("#eef0ff", { glow: 2.6 });
// The white beam over a balcony: as broad as it is; behind its inner side the
// roof goes on up.
const BEAM = { edge: 9.4, foot: UPPER + 8.3, head: UPPER + 10.2, north: 19 };
// The rim of the red floors, and the wall under a balcony with its white foot.
// Both run along a line with the hall on its left.
const LIP = [[0.5, UPPER - 1, PAINTS.dark, 0.6], [0.06, UPPER - 0.86, PAINTS.dark], [0, UPPER - 0.7, PAINTS.steel], [0.03, UPPER - 0.62, PAINTS.dark], [0, UPPER - 0.12, PAINTS.darkPlain], [0.12, UPPER, PAINTS.darkPlain], [0.62, UPPER + 0.012, null]];
const UNDER = [[-0.7, 0, PAINTS.whitePlain, 0.6], [0.28, 1.9, PAINTS.greyPlain], [0.36, 1.94, COLUMN], [0.36, UPPER - 0.95, null]];

// The wall under the red floor of a side room, and the lit bay in it.
function buildLowWall(set, isEast) {
  const { solid } = set;
  const x = FLOOR.half;
  const { to, north, south, height } = LOWER_BAY;
  const under = UPPER - 0.9;
  function wall(fromZ, toZ, foot) {
    solid.plate([[x, foot, fromZ], [x, foot, toZ], [x, under, toZ], [x, under, fromZ]], PAINTS.dark);
  }
  wall(FLOOR.north, north, 0);
  wall(south, 14, 0);
  wall(north, south, height);
  for (const [fromZ, toZ] of [[-26, -16.4], [8.2, 11]]) {
    solid.block([x - 0.16, 0.3, fromZ], [x, 4.8, toZ], PAINTS.slats, { edge: 0.08, skip: "X" });
    solid.block([x - 0.34, 0, fromZ - 0.1], [x, 0.5, toZ + 0.1], PAINTS.greyPlain, { edge: 0.08, skip: "yX" });
  }
  // The bay: white walls with ribs, a dark roof with lamps, crates.
  const { z, half } = LOWER_LOCK;
  solid.plate([[x, 0.004, south], [to, 0.004, south], [to, 0.004, north], [x, 0.004, north]], PAINTS.whiteFloor);
  solid.floor([[x, north], [to, north], [to, south], [x, south]], height, PAINTS.dark, { isCeiling: true });
  solid.plate([[to, 0, south], [x, 0, south], [x, height, south], [to, height, south]], PAINTS.white);
  solid.plate([[x, 0, north], [to, 0, north], [to, height, north], [x, height, north]], PAINTS.dark);
  solid.plate([[to, 0, z + half], [to, 0, south], [to, height, south], [to, height, z + half]], PAINTS.white);
  solid.plate([[to, 0, north], [to, 0, z - half], [to, height, z - half], [to, height, north]], PAINTS.white);
  solid.plate([[to, LOWER_LOCK.height, z - half], [to, LOWER_LOCK.height, z + half], [to, height, z + half], [to, height, z - half]], PAINTS.white);
  for (const at of [-2.6, 1, 4.2]) {
    solid.bar([to - 0.02, 0, at], [to - 0.7, height, at], 0.34, PAINTS.greyPlain);
    solid.block([to - 0.2, 0.5, at + 0.7], [to, 3.4, at + 2.5], PAINTS.machine, { edge: 0.1, skip: "X" });
  }
  solid.block([x - 0.08, height - 0.1, north], [x + 0.3, height + 0.3, south], PAINTS.greyPlain, { edge: 0.08, skip: "zZX" });
  stripLamp(set, [x + 2.2, height - 0.2, -9.6], [x + 2.2, height - 0.2, -4.6], 0.3, PALE_LAMP, PAINTS.dark);
  stripLamp(set, [x + 2.2, height - 0.2, -0.6], [x + 2.2, height - 0.2, 5.6], 0.3, PALE_LAMP, PAINTS.dark);
  wallMark(set, "logo", [x - 0.18, 2.7, -21.2], 3.4, 2.5, INK.grey, -Math.PI / 2);
  capsuleCrate(set, { x: x + 3, z: 2.6, turn: 0.2, long: 2.6, paint: PAINTS.whitePlain, ends: PAINTS.red });
  capsuleCrate(set, { x: x + 2.4, z: 5.8, turn: 1.4, long: 2, paint: PAINTS.dark });
  buildLock(set, { at: [to, 0, z], turn: -Math.PI / 2, top: LOWER_LOCK.height, lineAt() { return 0; }, floor: PAINTS.whiteFloor, isOpen: isEast, isDim: true });
  // Black signs beside it, and a large red one on the floor before it.
  signWall(set, { at: [(x + to) / 2, 0, north + 0.01], turn: 0 });
  signWall(set, { at: [x - 0.18, 0, north - 2.6], turn: -Math.PI / 2 });
  floorMark(set, "floorEmblem", x - 2.4, z, 3.4, 3.2, 0, INK.red, -Math.PI / 2);
}

// The slope of the roof with its long joints, its picture and its lamps.
function buildSlope(set, isEast) {
  const { solid, marks } = set;
  const [topX, topY] = SLOPE.top;
  const [footX, footY] = SLOPE.foot;
  const back = WINDOW.z;
  const front = SLOPE.south;
  function onSlope(z, share, off = 0) {
    return [footX + (topX - footX) * share - off * 0.72, footY + (topY - footY) * share - off * 0.69, z];
  }
  solid.plate([onSlope(back, 0), onSlope(front, 0), onSlope(front, 1), onSlope(back, 1)], PAINTS.white);
  solid.sweep([[-0.5, footY + 0.24, PAINTS.whitePlain], [-0.42, footY - 0.1, PAINTS.whitePlain], [0.1, footY - 0.24, PAINTS.whitePlain], [0.6, footY, null]].reverse(), [[footX, front], [footX, back]], { isFlipped: true });
  for (const z of [-22.4, -16.4, -11, -4.4, 1.2, 6.8]) {
    solid.plate([onSlope(z - 0.07, 0, 0.1), onSlope(z + 0.07, 0, 0.1), onSlope(z + 0.07, 1, 0.1), onSlope(z - 0.07, 1, 0.1)], PAINTS.greyPlain);
  }
  for (const share of [0.36, 0.7]) {
    solid.bar(onSlope(back, share, 0.01), onSlope(front, share, 0.01), 0.05, PAINTS.greyPlain);
  }
  for (const z of [-19.2, 4.2, 9]) {
    for (const aside of [0, 0.7]) {
      solid.bar(onSlope(z + aside, 0.08, 0.06), onSlope(z + aside, 0.24, 0.06), 0.13, PAINTS.black);
    }
  }
  let picture = REGIONS.skullMural;
  let span = [-17.4, -6.6];
  // Seen from below, the picture runs from the south to the north in the east.
  if (!isEast) {
    const { left, right, top, bottom } = REGIONS.planetMural;
    picture = { left: right, right: left, top, bottom };
    span = [-13.4, -0.6];
  }
  marks.plate([onSlope(span[1], 0.12, 0.13), onSlope(span[0], 0.12, 0.13), onSlope(span[0], 0.84, 0.13), onSlope(span[1], 0.84, 0.13)], INK.red, { picture });
  // Two bright strips along the slope beside the window.
  for (const z of [back + 1.4, back + 2.1]) {
    solid.bar(onSlope(z, 0.05, 0.14), onSlope(z, 0.62, 0.14), 0.13, PALE_LAMP);
  }
}

// A dark pillar with collars at the inner edge of the way along the outer wall.
function buildPillar(set) {
  const { solid } = set;
  const x = FLOOR.half;
  const z = 24.4;
  solid.block([x - 0.6, UPPER, z - 0.6], [x + 0.6, BEAM.foot, z + 0.6], PILLAR, { edge: 0.14, skip: "yY" });
  for (const height of [0, 1.6, 4.4, 7]) {
    solid.block([x - 0.74, UPPER + height, z - 0.74], [x + 0.74, UPPER + height + 0.36, z + 0.74], PAINTS.darkPlain, { edge: 0.06, skip: "y" });
  }
  for (const aside of [-0.3, 0.3]) {
    solid.pipe([[x - 0.68, UPPER + 0.3, z + aside], [x - 0.68, BEAM.foot, z + aside]], 0.09, 7, PAINTS.oldSteel);
  }
}

// The white beam: its flat foot, its round inner side, and the dark wall with
// machines up to the roof behind it. In the north it runs out into the slope.
function buildBeam(set) {
  const { solid } = set;
  const x = FLOOR.half;
  const [topX, topY] = SLOPE.top;
  const front = SLOPE.south;
  const { edge, foot, head, north } = BEAM;
  solid.floor([[x, front], [edge + 0.5, north], [edge + 0.5, LEDGE_SOUTH], [x, LEDGE_SOUTH]], foot, PAINTS.white, { isCeiling: true });
  solid.sweep([[0.5, foot, PAINTS.whitePlain], [0.14, foot + 0.12, PAINTS.whitePlain], [0, foot + 0.5, PAINTS.white], [0, head - 0.4, PAINTS.whitePlain], [0.2, head, PAINTS.whitePlain], [0.7, head + 0.1, null]], [[edge, LEDGE_SOUTH], [edge, north]]);
  solid.plate([[x, foot, front], [edge + 0.5, foot, north], [topX, topY, front], [topX, topY, front - 0.1]], PAINTS.white);
  solid.plate([[edge + 0.5, foot, north], [edge + 0.2, head, north], [topX, topY, north], [topX, topY, front]], PAINTS.white);
  solid.plate([[edge + 0.6, head, north], [edge + 0.6, head, LEDGE_SOUTH], [edge + 0.6, ROOF, LEDGE_SOUTH], [edge + 0.6, ROOF, north]], PAINTS.machine);
  for (let z = 21; z < 36; z += 4.6) {
    solid.block([edge + 0.1, head + 0.4, z], [edge + 0.6, ROOF - 0.4, z + 1.2], PAINTS.dark, { edge: 0.1, skip: "X" });
  }
  for (const height of [head + 1.4, head + 3.4]) {
    solid.pipe([[edge + 0.3, height, north], [edge + 0.3, height, 36.6]], 0.16, 8, PAINTS.oldSteel);
  }
}

// What both long sides share, as the eastern one lies.
export function buildSide(set, isEast) {
  buildLowWall(set, isEast);
  buildSlope(set, isEast);
  buildPillar(set);
  buildBeam(set);
}

// The low wall over the red floor where the eastern edge bends: straight to the
// hall, leaning to the floor, with a flat top and closed at both ends.
function buildLowParapet(set) {
  const { solid } = set;
  const line = EAST_EDGE.slice(3, 11);
  const across = [[0.55, 0], [0.5, 1.05], [0.56, 1.16], [0.96, 1.16], [1.02, 1.06], [1.7, 0]];
  const paints = [PARAPET, PARAPET, PAINTS.dark, PARAPET, PARAPET, null];
  solid.sweep(across.map(([out, height], index) => { return [out, UPPER + height, paints[index]]; }), line, { isSmooth: false });
  for (const [end, next] of [[0, 1], [line.length - 1, line.length - 2]]) {
    const [x, z] = line[end];
    const long = Math.hypot(line[next][0] - x, line[next][1] - z);
    let way = [(line[next][0] - x) / long, (line[next][1] - z) / long];
    if (end > 0) {
      way = [-way[0], -way[1]];
    }
    const corners = across.map(([out, height]) => { return [x - way[1] * out, UPPER + height, z + way[0] * out]; });
    if (end === 0) {
      corners.reverse();
    }
    solid.plate([corners[0], corners[1], corners[4], corners[5]], PARAPET);
    solid.plate([corners[1], corners[2], corners[3], corners[4]], PARAPET);
  }
}

// The red balconies and the rims of all red floors.
export function buildBalconies(set) {
  const { solid } = set;
  const { half, north } = FLOOR;
  const wall = half + 0.5;
  solid.floor([...EAST_EDGE, [wall, 8], [wall, PLATFORM.north]], UPPER, RED);
  solid.floor([...WEST_EDGE, [-wall, PLATFORM.north], [-wall, 12.4]], UPPER, RED);
  solid.sweep(LIP, [...EAST_EDGE, [half, north]]);
  solid.sweep(LIP, WEST_EDGE);
  solid.sweep(LIP, [[-half, north], [-half, -STAGE.radius]]);
  solid.sweep(UNDER, EAST_EDGE);
  solid.sweep(UNDER, [[-half, 12.6], ...WEST_EDGE.slice(3)]);
  for (const side of [-1, 1]) {
    solid.block([side * 9.4 - 0.05, UPPER - 0.46, 26.3], [side * 9.4 + 0.05, UPPER - 0.34, 26.8], PAINTS.redLamp);
    capsuleCrate(set, { x: side * 15.2, y: UPPER, z: 28.4, turn: side * 1.4, long: 2, paint: PAINTS.dark });
    // Three-cornered signs on the white foot of the wall.
    for (const z of [25, 28]) {
      wallMark(set, "logo", [side * 9.72, 1, z], 0.9, 0.7, INK.black, (-side * Math.PI) / 2, -0.46);
    }
  }
  // Where the eastern edge bends, a low white wall leans over the red floor.
  buildLowParapet(set);
  for (const z of [-22, -15, -1]) {
    solid.block([half - 0.05, UPPER - 0.46, z], [half + 0.05, UPPER - 0.34, z + 0.5], PAINTS.redLamp, { skip: "X" });
  }
}
