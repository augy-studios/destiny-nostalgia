// Explore: the hall of the Morning Star. A round dark stage on a white stem, a
// white floor under it with grey crates, a red floor all round one storey up, and
// a wide window full of Europa. White slopes with red pictures hold the roof.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { FLOOR, LEDGE_EDGE, LEDGE_SOUTH, LOWER_LOCK, POD, PODS, ROOF, STAGE, UPPER, WINDOW, WING } from "./atraks-plan.js";
import { INK, archedMachine, cabinet, capsuleCrate, consoleDesk, doorPanel, floorMark, hatchWall, placed, podWall, railing, softShadow, stripLamp, truss, wallMark } from "./atraks-things.js";

const DECK = paintOf("#34383f", { gloss: 0.5, kind: "plates", metal: 0.25 });
const DECK_LINE = paintOf("#0b0c0f", { gloss: 0.4 });
const FIN = paintOf("#16181f", { gloss: 0.5, kind: "plates" });
const HOLLOW = paintOf("#3c3f49", { gloss: 0.4, kind: "machine" });
const CONE = paintOf("#4b4a50", { gloss: 0.45, kind: "plates" });
const PALE_LAMP = paintOf("#eef0ff", { glow: 2.6 });
// The slopes of the roof: from its red middle down to the side rooms.
const SLOPE = { top: [6.8, 15.3], foot: [WING.inner, UPPER + WING.ceiling] };

// The round stage, its stem and the cone it stands on.
function buildStage(set) {
  const { solid } = set;
  const { radius, height, stem } = STAGE;
  solid.lathe(0, 0, [
    [radius - 1.6, height - 0.95, HOLLOW, 0.4], [radius - 0.5, height - 0.6, PAINTS.dark, 0.7], [radius, height - 0.5, PAINTS.dark], [radius, height - 0.22, PAINTS.greyPlain], [radius - 0.05, height - 0.04, PAINTS.greyPlain], [radius - 0.2, height, DECK_LINE],
    [radius - 0.34, height, PAINTS.greyPlain], [radius - 0.62, height, DECK_LINE], [radius - 0.7, height, PAINTS.grate], [radius - 1.8, height, DECK_LINE], [radius - 1.92, height, DECK], [radius - 3.6, height, DECK_LINE], [radius - 3.72, height, PAINTS.greyPlain], [radius - 3.86, height, DECK_LINE], [radius - 3.95, height, DECK], [3, height, DECK_LINE], [2.9, height, null],
  ], 88);
  solid.lathe(0, 0, [[stem, height - 1.5, PAINTS.whitePlain], [stem + 0.7, height - 1.2, PAINTS.steel], [stem + 1.6, height - 1, HOLLOW, 0.7], [radius - 1.6, height - 0.95, null, 0.4]], 48);
  solid.lathe(0, 0, [
    [4, 0, CONE, 0.6], [3.9, 0.24, CONE], [2.75, 1.65, PAINTS.greyPlain], [2.55, 1.8, PAINTS.whitePlain], [2.35, 1.86, PAINTS.whitePlain], [2.35, 2.05, PALE_LAMP], [2.35, 2.13, PAINTS.whitePlain], [2.3, 2.2, PAINTS.whitePlain], [2.3, 3.1, PAINTS.dark], [2.4, 3.12, PAINTS.dark], [2.4, 3.24, PAINTS.whitePlain], [stem, 3.26, PAINTS.whitePlain], [stem, height - 1.5, null],
  ], 48);
  softShadow(set, -4.4, -4.4, 4.4, 4.4, 0, 0.75, 1.4);
  // Seams that run out over the stage, struts under it, red lamps on its edge.
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    solid.push({ at: [0, 0, 0], turn: angle });
    solid.block([-0.035, height - 0.02, 3.1], [0.035, height + 0.008, radius - 0.75], DECK_LINE, { skip: "yzZ" });
    if (index % 2 === 0) {
      solid.prism([[-2.6, height - 1.2], [-radius + 1.5, height - 1], [-radius + 1.9, height - 1.35], [-3.4, height - 1.9]], -0.12, 0.12, PAINTS.dark);
    }
    if (index % 3 === 1) {
      solid.block([-0.22, height - 0.42, radius - 0.03], [0.22, height - 0.32, radius + 0.03], PAINTS.redLamp, { skip: "z" });
    } else if (index % 3 === 0) {
      solid.block([-0.5, height - 0.62, radius - 0.4], [0.5, height - 0.34, radius + 0.16], PAINTS.darkPlain, { edge: 0.06 });
    }
    solid.pop();
  }
  // The low white dome with slanted windows on the stage, and cabinets round it.
  solid.lathe(2.4, -1.6, [
    [1.95, height, PAINTS.whitePlain], [1.9, height + 0.24, PAINTS.whitePlain], [1.72, height + 0.34, PAINTS.whitePlain], [1.3, height + 0.72, PAINTS.whitePlain], [1.2, height + 0.76, PAINTS.dark], [1.2, height + 0.86, PAINTS.dark], [0.66, height + 0.98, PAINTS.greyPlain], [0.6, height + 1.12, PAINTS.greyPlain], [0, height + 1.16, null],
  ], 40);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2 + 0.2;
    solid.push({ at: [2.4 + Math.cos(angle) * 1.53, height + 0.53, -1.6 + Math.sin(angle) * 1.53], turn: Math.PI / 2 - angle, tip: -0.83 });
    solid.block([-0.36, -0.17, -0.05], [0.36, 0.17, 0.03], PAINTS.black, { edge: 0.05 });
    solid.pop();
  }
  for (const [x, z, turn] of [[-3.4, 0.6, 0.3], [-1.2, -4.2, -0.4], [-4.8, -3.4, 1], [4.8, 3.2, 2.6]]) {
    cabinet(set, { x, y: height, z, turn, tall: 1.15, wide: 1 });
  }
  consoleDesk(set, { x: -3.4, y: height, z: 4.8, turn: Math.PI - 0.5, isDark: true });
  consoleDesk(set, { x: 1.2, y: height, z: 4.2, turn: Math.PI + 0.2, isDark: true });
  floorMark(set, "arrowSign", -6.6, 1.4, 2.6, 0.7, height, INK.grey, 1.2);
  floorMark(set, "logo", 6.4, 0.6, 1.4, 1, height, INK.grey, -0.7);
}

// A black fin that holds the roof, as the eastern one stands.
function buildFin(set, z) {
  const { solid } = set;
  const x = 13;
  solid.lathe(x, z, [[2.7, 0, PAINTS.dark, 0.6], [2.6, 0.24, PAINTS.dark], [1.5, 1.35, PAINTS.dark], [1.25, 1.6, null]], 36);
  softShadow(set, x - 2.4, z - 2.4, x + 2.4, z + 2.4, 0, 0.7, 0.8);
  const inner = [[-1.35, 0.9], [-1.1, 2.2], [-0.98, 4], [-1, 6.4], [-1.24, 8.8], [-1.8, 10.8], [-2.4, 12.6], [-2.6, 13.2]];
  const outer = [[-2.1, 13.5], [-1.2, 13.1], [0.4, 12.2], [2.2, 11.5], [4, 11], [3.4, 9.8], [2.2, 7.8], [1.3, 5.6], [1.05, 3.4], [1.3, 0.9]];
  const outline = [...inner, ...outer].map(([aside, height]) => { return [x + aside, height]; });
  solid.prism(outline, z - 0.62, z + 0.62, FIN, { sides: FIN });
  // Softer edges: a slimmer, deeper piece inside.
  const slim = outline.map(([a, b]) => { return [x + (a - x) * 0.86, 7 + (b - 7) * 0.985]; });
  solid.prism(slim, z - 0.85, z + 0.85, FIN, { sides: FIN });
  for (const height of [2.4, 5.4]) {
    solid.block([x - 1.16, height, z - 0.9], [x + 1.2, height + 0.14, z + 0.9], PAINTS.darkPlain, { edge: 0.04 });
  }
}

// Upright pipes with collars and bolts beside the ledge.
function buildPipes(set) {
  const { solid } = set;
  const kinds = [[14.7, 9.6, 0.3, PAINTS.steel], [15.45, 9.9, 0.36, PAINTS.brass], [14.95, 10.5, 0.24, PAINTS.oldSteel], [15.8, 10.8, 0.28, PAINTS.steel]];
  for (const [x, z, radius, paint] of kinds) {
    const profile = [[radius, 0, paint]];
    for (let height = 0.7; height < 13; height += 1.7) {
      profile.push([radius, height, PAINTS.darkPlain], [radius * 1.22, height + 0.04, PAINTS.steel], [radius * 1.22, height + 0.34, PAINTS.darkPlain], [radius, height + 0.38, paint]);
    }
    profile.push([radius, 13.6, null]);
    solid.lathe(x, z, profile, 18);
    for (let height = 1.6; height < 12; height += 3.4) {
      solid.push({ at: [x - radius - 0.02, height, z + 0.05], roll: Math.PI / 2 });
      solid.lathe(0, 0, [[0.2, 0, PAINTS.steel], [0.2, 0.12, PAINTS.steel], [0.08, 0.14, PAINTS.dark], [0, 0.14, null]], 12);
      solid.pop();
    }
  }
  solid.block([15.9, 0, 9.4], [16.9, 13.6, 11.2], PAINTS.machine, { edge: 0.1, skip: "yY" });
}

// One long side: the wall under the red floor with its low airlock, the edge of
// the red floor, and the white slope of the roof. As the eastern one lies.
function buildSide(set, isEast) {
  const { solid, marks } = set;
  const x = FLOOR.half;
  const { north, south } = FLOOR;
  const lock = LOWER_LOCK;
  function wall(fromZ, toZ, foot, head, paint) {
    solid.plate([[x, foot, fromZ], [x, foot, toZ], [x, head, toZ], [x, head, fromZ]], paint);
  }
  const locked = [lock.z - lock.half, lock.z + lock.half];
  wall(north, locked[0], 0, UPPER - 0.7, PAINTS.dark);
  wall(locked[1], south, 0, UPPER - 0.7, PAINTS.dark);
  wall(locked[0], locked[1], lock.height, UPPER - 0.7, PAINTS.dark);
  for (const [fromZ, toZ] of [[-19.4, -15.4], [-14.6, -11.4], [-2.2, 2.4], [3.2, 7.8]]) {
    solid.block([x - 0.16, 0.3, fromZ], [x, 3.7, toZ], PAINTS.slats, { edge: 0.08, skip: "X" });
    solid.block([x - 0.34, 0, fromZ - 0.1], [x, 0.4, toZ + 0.1], PAINTS.greyPlain, { edge: 0.08, skip: "yX" });
  }
  // The lip of the red floor.
  solid.sweep([[0, UPPER - 0.7, PAINTS.dark], [-0.24, UPPER - 0.6, PAINTS.dark], [-0.3, UPPER - 0.1, PAINTS.greyPlain], [-0.24, UPPER, PAINTS.redFloor], [0.6, UPPER, null]], [[x, south], [x, north]]);
  for (let z = north + 2; z < south; z += 6.2) {
    solid.block([x - 0.34, UPPER - 0.4, z], [x - 0.28, UPPER - 0.28, z + 0.5], PAINTS.redLamp, { skip: "X" });
  }
  // The low airlock: white cheeks that lean together, a red picture over a hatch.
  const [near, far] = locked;
  const end = lock.to;
  solid.plate([[x, 0.004, far], [end, 0.004, far - 0.7], [end, 0.004, near + 0.7], [x, 0.004, near]], PAINTS.whiteFloor);
  solid.plate([[end, 0, far - 0.7], [x, 0, far], [x, lock.height, far - 0.9], [end, lock.height, far - 1.4]], PAINTS.white);
  solid.plate([[x, 0, near], [end, 0, near + 0.7], [end, lock.height, near + 1.4], [x, lock.height, near + 0.9]], PAINTS.white);
  for (const share of [0.16, 0.5, 0.84]) {
    const at = x + (end - x) * share;
    for (const [z, side] of [[near + 0.7 * share, 1], [far - 0.7 * share, -1]]) {
      solid.bar([at, 0, z + side * 0.08], [at, lock.height, z + side * (0.95 - share * 0.1)], 0.22, PAINTS.greyPlain);
    }
  }
  solid.plate([[x, lock.height, near], [end, lock.height, near], [end, lock.height, far], [x, lock.height, far]], PAINTS.white);
  solid.plate([[x - 0.02, lock.height - 0.9, far], [x - 0.02, lock.height - 0.9, near], [x - 0.02, lock.height + 0.1, near], [x - 0.02, lock.height + 0.1, far]].reverse(), PAINTS.white);
  hatchWall(set, { x: end, y: 0, z: lock.z, half: lock.half, height: lock.height, turn: -Math.PI / 2 });
  marks.plate([[x - 0.04, lock.height - 0.86, near + 0.2], [x - 0.04, lock.height - 0.86, far - 0.2], [x - 0.04, lock.height + 0.06, far - 0.2], [x - 0.04, lock.height + 0.06, near + 0.2]], INK.red, { picture: REGIONS.doorMural });
  stripLamp(set, [x + 2, lock.height - 0.14, lock.z - 1.6], [x + 2, lock.height - 0.14, lock.z + 1.6], 0.24, PALE_LAMP, PAINTS.dark);
  capsuleCrate(set, { x: x + 3, z: lock.z + 1.6, turn: 1.4, long: 1.8, wide: 1, tall: 1, paint: PAINTS.whitePlain });

  // The slope of the roof with its long joints and its picture.
  const [topX, topY] = SLOPE.top;
  const [footX, footY] = SLOPE.foot;
  const back = WINDOW.z;
  const front = 15;
  function onSlope(z, share, off = 0) {
    return [footX + (topX - footX) * share - off * 0.46, footY + (topY - footY) * share - off * 0.89, z];
  }
  solid.plate([onSlope(back, 0), onSlope(front, 0), onSlope(front, 1), onSlope(back, 1)], PAINTS.white);
  solid.sweep([[-0.5, footY + 0.2, PAINTS.whitePlain], [-0.42, footY - 0.1, PAINTS.whitePlain], [0.1, footY - 0.24, PAINTS.whitePlain], [0.6, footY, null]].reverse(), [[footX, front], [footX, back]], { isFlipped: true });
  for (const z of [-20.4, -13.6, -4.6, 4.4, 11]) {
    const four = [onSlope(z - 0.14, 0, 0.1), onSlope(z + 0.14, 0, 0.1), onSlope(z + 0.14, 1, 0.1), onSlope(z - 0.14, 1, 0.1)];
    solid.plate(four, PAINTS.greyPlain);
  }
  for (const z of [-16.8, -9.2, 7.6]) {
    solid.bar(onSlope(z, 0.12, 0.06), onSlope(z, 0.34, 0.06), 0.13, PAINTS.black);
    solid.bar(onSlope(z + 0.7, 0.12, 0.06), onSlope(z + 0.7, 0.34, 0.06), 0.13, PAINTS.black);
  }
  let picture = REGIONS.skullMural;
  let span = [-16.6, -8.8];
  if (!isEast) {
    picture = REGIONS.planetMural;
    span = [-18.6, -8];
  }
  const marked = [onSlope(span[1], 0.18, 0.03), onSlope(span[0], 0.18, 0.03), onSlope(span[0], 0.9, 0.03), onSlope(span[1], 0.9, 0.03)];
  // Seen from below, the picture runs from the south to the north in the east.
  let shown = picture;
  if (!isEast) {
    shown = { left: picture.right, right: picture.left, top: picture.top, bottom: picture.bottom };
  }
  marks.plate(marked, INK.red, { picture: shown });
  // Two bright strips along the slope beside the window.
  for (const z of [back + 1.4, back + 2]) {
    solid.bar(onSlope(z, 0.06, 0.14), onSlope(z, 0.9, 0.14), 0.12, PALE_LAMP);
  }
  solid.block([footX - 0.7, UPPER, back], [footX, footY + 0.3, back + 1.2], PAINTS.white, { edge: 0.1, skip: "y" });
  // The side of the ledge with the pods, up to the roof.
  solid.plate([[x, UPPER, WING.south - 0.1], [x, UPPER, LEDGE_SOUTH], [x, footY + 0.1, LEDGE_SOUTH], [x, footY + 0.1, WING.south - 0.1]], PAINTS.white);
  buildFin(set, -6);
  buildPipes(set);
}

export function buildStation(set) {
  const { solid } = set;
  const { half, north, south } = FLOOR;
  // The white floor, with a big hatch in red and white lines in the north.
  solid.floor([[-half, north], [half, north], [half, south], [-half, south]], 0, PAINTS.whiteFloor);
  floorMark(set, "floorEmblem", 7.6, -13.6, 5.6, 5.2, 0, INK.red);
  for (const [fromX, fromZ, toX, toZ] of [[4.6, -16.6, 10.6, -16.6], [10.6, -16.6, 10.6, -10.6], [10.6, -10.6, 4.6, -10.6], [4.6, -10.6, 4.6, -16.6]]) {
    solid.bar([fromX, 0.02, fromZ], [toX, 0.02, toZ], 0.16, PAINTS.orange);
  }
  solid.plate([[4.7, 0.006, -10.7], [10.5, 0.006, -10.7], [10.5, 0.006, -16.5], [4.7, 0.006, -16.5]], PAINTS.grey);
  floorMark(set, "logo", -8.4, 6.6, 3.2, 2.4, 0, INK.grey, 0.4);
  floorMark(set, "letters", 9.4, 5.4, 4.6, 0.6, 0, INK.grey, -0.2);
  for (const [x, z, turn, long] of [[7.6, 6.2, 0.35, 3], [10.8, 9.8, -0.5, 3.4], [-9.8, 4.4, 0.2, 2.6], [-12.4, 9.2, 1.1, 3], [-13.6, -13.4, 1.4, 3], [2.4, -12.8, -0.8, 2.4], [-5.4, -12, 0.5, 2.6]]) {
    capsuleCrate(set, { x, z, turn, long });
  }
  // The round low wall under the ledge and other raised dark islands.
  for (const [x, z, wide] of [[-8.6, -17.2, 5.4], [-14, 1.6, 2.2]]) {
    solid.push({ at: [x, 0, z] });
    solid.prism([[-wide / 2, 0], [wide / 2, 0], [wide / 2 - 0.4, 1.3], [-wide / 2 + 0.4, 1.3]], -1.6, 1.6, PAINTS.dark, { sides: PAINTS.dark });
    solid.pop();
  }

  buildStage(set);
  buildSide(set, true);
  placed(set, { isMirrored: true }, () => { buildSide(set, false); });

  // North: the wall under the red floor, and the red floor before the window.
  solid.plate([[-half, 0, north], [half, 0, north], [half, UPPER - 0.7, north], [-half, UPPER - 0.7, north]], PAINTS.dark);
  for (const x of [-12.6, -4.2, 4.2, 12.6]) {
    solid.block([x - 3, 0.3, north], [x + 3, 3.6, north + 0.18], PAINTS.machine, { edge: 0.1, skip: "z" });
  }
  solid.sweep([[0, UPPER - 0.7, PAINTS.dark], [-0.24, UPPER - 0.6, PAINTS.dark], [-0.3, UPPER - 0.1, PAINTS.greyPlain], [-0.24, UPPER, PAINTS.redFloor], [0.4, UPPER, null]], [[half, north], [-half, north]]);
  solid.floor([[-half, north - 0.3], [half, north - 0.3], [half, WINDOW.z], [-half, WINDOW.z]], UPPER, PAINTS.redFloor);
  railing(set, [[-half + 0.4, north + 0.05], [half - 0.4, north + 0.05]], UPPER, { paint: PAINTS.darkPlain, gap: 2.4 });
  floorMark(set, "floorSweep", 0, north - 3.8, 8, 4, UPPER, INK.white);
  // The window: a sill, frames with cut corners, and trusses that hold the glass.
  const z = WINDOW.z;
  solid.block([-half, UPPER, z - 0.3], [half, WINDOW.foot, z + 0.7], PAINTS.dark, { edge: 0.12, skip: "yz" });
  const line = [[-half, UPPER + 0.4], [-half + 0.6, UPPER + WING.ceiling], [-SLOPE.top[0], SLOPE.top[1] - 0.6], [SLOPE.top[0], SLOPE.top[1] - 0.6], [half - 0.6, UPPER + WING.ceiling], [half, UPPER + 0.4]];
  for (let index = 0; index < line.length - 1; index += 1) {
    solid.bar([...line[index], z], [...line[index + 1], z], 0.5, PAINTS.dark);
  }
  for (const side of [-1, 1]) {
    solid.pipe([[side * 4.4, 14.6, z], [side * 4.4, 12.4, z], [side * 7.6, 10.4, z], [side * 7.6, 7.4, z], [side * 10, 5.6, z]], 0.09, 8, PAINTS.darkPlain);
    solid.pipe([[side * 7.6, 10.4, z], [side * 11.6, 10.4, z], [side * 14, 9.2, z]], 0.07, 8, PAINTS.darkPlain);
    truss(set, [side * 15, 5.6, z - 0.6], [side * 15, 10.4, z - 0.6], 0.6, { paint: PAINTS.oldSteel, bay: 1.2 });
  }
  solid.pipe([[-4.4, 12.4, z], [4.4, 12.4, z]], 0.07, 8, PAINTS.darkPlain);
  set.marks.plate([[-half, UPPER, z - 0.05], [half, UPPER, z - 0.05], [half, 15, z - 0.05], [-half, 15, z - 0.05]], PAINTS.glass);

  // The red middle of the roof with half a ball of glass and light in it.
  const [topX, topY] = SLOPE.top;
  solid.plate([[-topX, topY, z], [topX, topY, z], [topX, topY, 15], [-topX, topY, 15]], PAINTS.redFloor);
  for (const side of [-1, 1]) {
    solid.block([side * topX - 0.3, topY - 0.36, z], [side * topX + 0.3, topY + 0.1, 15], PAINTS.dark, { edge: 0.1, skip: "Yz" });
  }
  const ball = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = (step / 12) * Math.PI * 0.5;
    ball.push([Math.sin(angle) * 4, topY + 0.6 - Math.cos(angle) * 2.5, PAINTS.white]);
  }
  solid.lathe(0, 1.6, ball, 56, { isRound: true });
  solid.lathe(0, 1.6, [[4, topY - 0.3, PAINTS.dark], [4.5, topY - 0.26, PAINTS.dark], [4.5, topY, null]], 56);
  solid.lathe(0, 1.6, [[0, topY - 1.94, PALE_LAMP], [1.5, topY - 1.78, PALE_LAMP], [1.62, topY - 1.6, null]], 32);

  // South: the ledge with the four pods, its front bowed towards the hall.
  const edge = LEDGE_EDGE.filter(([x]) => { return Math.abs(x) <= half; });
  solid.floor([...edge, [half, LEDGE_SOUTH], [-half, LEDGE_SOUTH]], UPPER, PAINTS.redFloor);
  solid.sweep([[-1.5, 0, PAINTS.slats, 0.6], [-1.5, 1.5, PAINTS.greyPlain], [-1.7, 1.56, PAINTS.dark], [-1.9, 3, PAINTS.darkRed, 0.6], [-0.9, 3.5, PAINTS.dark], [-0.3, 3.9, PAINTS.dark], [-0.2, 4.2, PALE_LAMP], [-0.2, 4.28, PAINTS.dark], [0.1, 4.4, PAINTS.dark], [0.1, 4.85, PAINTS.greyPlain], [0, UPPER, null]], edge);
  railing(set, edge.map(([x, at]) => { return [x, at + 0.12]; }), UPPER, { paint: PAINTS.darkPlain, gap: 2.4 });
  floorMark(set, "floorSweep", 0, 18, 9, 4.4, UPPER, INK.white, Math.PI);
  placed(set, { turn: Math.PI }, () => {
    podWall(set, { places: PODS, half: POD.half, spring: POD.spring, depth: POD.depth, foot: UPPER, head: UPPER + 4.3, west: -half, east: half, z: -LEDGE_SOUTH, paint: PAINTS.white });
    for (const x of PODS) {
      doorPanel(set, { x: x + POD.half + 0.58, y: UPPER + 1.75, z: -LEDGE_SOUTH });
    }
    for (const x of [-12, -4.6, 4.6, 12]) {
      wallMark(set, "logo", [x, UPPER + 4.8, -LEDGE_SOUTH + 0.28], 0.9, 0.7, INK.black, 0, -0.5);
    }
  });
  const crown = [[LEDGE_SOUTH, UPPER + 4.3], [LEDGE_SOUTH - 0.7, UPPER + 5.4], [LEDGE_SOUTH - 3, UPPER + 7], [15, 14.2], [15, topY]];
  for (let index = 0; index < crown.length - 1; index += 1) {
    const [fromZ, fromY] = crown[index];
    const [toZ, toY] = crown[index + 1];
    solid.plate([[half, fromY, fromZ], [-half, fromY, fromZ], [-half, toY, toZ], [half, toY, toZ]], PAINTS.white);
  }
  stripLamp(set, [-half + 1, UPPER + 5.7, LEDGE_SOUTH - 1.4], [half - 1, UPPER + 5.7, LEDGE_SOUTH - 1.4], 0.26, PALE_LAMP, PAINTS.dark);
  for (const [x, at, turn] of [[-13.4, 21, 0.4], [13.6, 21.4, -0.3]]) {
    capsuleCrate(set, { x, y: UPPER, z: at, turn, long: 2.2, paint: PAINTS.whitePlain });
  }
  // White blocks with two horns that hold dark cabinets, before the ledge.
  for (const [x, z, turn] of [[-8.6, 11, 0.5], [9.4, 10.6, -0.6], [-1.2, 8.8, 0.1], [-13.8, -9.4, 1.4]]) {
    placed(set, { at: [x, 0, z], turn: turn + Math.PI }, () => {
      softShadow(set, -0.9, -0.5, 0.9, 0.5, 0, 0.8);
      solid.block([-0.9, 0, -0.45], [0.9, 0.9, 0.45], PAINTS.whitePlain, { edge: 0.12, skip: "y" });
      for (const side of [-1, 1]) {
        solid.block([side * 0.66 - 0.24, 0.8, -0.45], [side * 0.66 + 0.24, 1.9, 0.45], PAINTS.whitePlain, { edge: 0.12, skip: "y" });
      }
      solid.block([-0.42, 0.85, -0.6], [0.42, 3.1, 0.2], PAINTS.darkPlain, { edge: 0.08 });
    });
  }
  // On the white floor under the ledge: the lit machine and boards beside it.
  archedMachine(set, { x: -5.2, z: 9, turn: Math.PI, hasPipe: 0 });
  cabinet(set, { x: -3.2, z: 9.6, turn: Math.PI, wide: 1.5 });
  cabinet(set, { x: 5.6, z: 9.4, turn: Math.PI + 0.1, wide: 1.4, isWhite: true });
}

export function buildStationMist() {
  const clouds = [
    { at: [0, 12.6, 1.6], size: 5, light: [0.03, 0.034, 0.055], drift: 0.2 }, { at: [0, 9, 4], size: 7, light: [0.007, 0.008, 0.015] }, { at: [0, 2.2, 0], size: 3.6, light: [0.05, 0.05, 0.075], drift: 0.2 },
    { at: [-5.2, 1.2, 9], size: 2, light: [0.2, 0.13, 0.03], drift: 0.2 }, { at: [0, 9.6, -28], size: 10, light: [0.016, 0.018, 0.026] },
  ];
  for (const side of [-1, 1]) {
    clouds.push({ at: [side * 22, 2.6, -7], size: 3.2, light: [0.07, 0.06, 0.065], drift: 0.2 });
    clouds.push({ at: [side * 23.5, 8.2, 19.6], size: 2.6, light: [0.08, 0.075, 0.09], drift: 0.2 });
    clouds.push({ at: [side * 23, 8.6, -4], size: 6, light: [0.02, 0.013, 0.015] });
    clouds.push({ at: [side * 12, 12.4, -26.6], size: 3, light: [0.05, 0.052, 0.07], drift: 0.2 });
  }
  return clouds;
}

