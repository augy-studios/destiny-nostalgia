// Explore: the hall of Clarity Control, where the four pods stand ready. White
// moulded walls with brown murals, a long leaning screen over the pods, consoles,
// and a low wide opening to each side room.
import { arc } from "./atraks-builder.js";
import { fallenPlate, slantShadow, stain, wreck } from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { GATE, HALL, POD, PODS } from "./atraks-plan.js";
import { INK, consoleDesk, doorPanel, floorMark, placed, podWall, softShadow, stairs, stripLamp, wallMark } from "./atraks-things.js";

// Where the side walls begin to lean in, and how far they come at the top.
const LEAN = { from: 3.7, to: 8.3, inset: 2.6 };
const HIGH_WALL = paintOf("#6e2318", { gloss: 0.3, kind: "plates", glow: 0.03 });
const BRICK = paintOf("#c33a24", { gloss: 0.36, glow: 0.05 });
const SCALES = paintOf("#2f3a24", { gloss: 0.35, kind: "cloth" });
const SPINES = paintOf("#56603a", { gloss: 0.4 });
const RED_EYE = paintOf("#ff3418", { glow: 4 });
const SOOT = paintOf("#15110e", { gloss: 0.3 });
const HUNG = [0.4, 6.9, -2.6];
const SCREEN = { foot: 5.05, head: 7.2, out: 1.8 };

// One side wall as the eastern one lies, from the opening to the lab north.
function buildSide(set, ink) {
  const { solid } = set;
  const x = HALL.east;
  const white = PAINTS.white;
  const { north, south, height } = GATE;
  // Under the lean: whole pieces beside the opening and a strip above it.
  function upright(fromZ, toZ, foot, head, paint) {
    solid.plate([[x, foot, fromZ], [x, foot, toZ], [x, head, toZ], [x, head, fromZ]], paint);
  }
  upright(south, HALL.south, 0, LEAN.from, white);
  upright(-11.4, north, 0, LEAN.from, white);
  upright(HALL.north, -11.4, 0, LEAN.from, PAINTS.dark);
  upright(north, south, height, LEAN.from, white);
  // The frame of the opening: a white sill, rounded cheeks and a dark lintel.
  const deep = 0.6;
  solid.plate([[x, 0, south], [x + deep, 0, south], [x + deep, height, south], [x, height, south]].reverse(), PAINTS.whitePlain);
  solid.plate([[x, 0, north], [x + deep, 0, north], [x + deep, height, north], [x, height, north]], PAINTS.whitePlain);
  solid.plate([[x, height, north], [x + deep, height, north], [x + deep, height, south], [x, height, south]], PAINTS.dark);
  solid.block([x - 0.16, height - 0.02, north - 0.2], [x + 0.02, height + 0.3, south + 0.2], PAINTS.whitePlain, { edge: 0.07 });
  solid.block([x - 0.14, 0, north - 0.24], [x + 0.02, height, north], PAINTS.whitePlain, { edge: 0.06 });
  solid.block([x - 0.14, 0, south], [x + 0.02, height, south + 0.24], PAINTS.whitePlain, { edge: 0.06 });
  solid.plate([[x - 0.02, 0.008, south], [x + deep, 0.008, south], [x + deep, 0.008, north], [x - 0.02, 0.008, north]], PAINTS.whitePlain);
  // The leaning wall, the rounded crown above it.
  const top = x - LEAN.inset;
  solid.sweep([
    [0, LEAN.from, PAINTS.whitePlain], [-0.12, LEAN.from + 0.16, white], [-LEAN.inset, LEAN.to, PAINTS.dark], [-LEAN.inset - 0.5, LEAN.to + 0.12, PAINTS.dark], [-LEAN.inset - 0.7, HALL.ceiling, null], [0, HALL.ceiling, null],
  ], [[x, HALL.south + 0.4], [x, HALL.north]]);
  // The mural over the leaning wall, and three-cornered windows beside it.
  function onLean(z, share) {
    const height2 = LEAN.from + 0.16 + (LEAN.to - LEAN.from - 0.16) * share;
    return [x - 0.12 - (LEAN.inset - 0.12) * share - 0.012, height2, z];
  }
  set.marks.plate([onLean(-13.6, 0.01), onLean(-6.6, 0.01), onLean(-6.6, 0.98), onLean(-13.6, 0.98)].reverse(), ink, { picture: { left: REGIONS.hallMural.right, right: REGIONS.hallMural.left, top: REGIONS.hallMural.bottom, bottom: REGIONS.hallMural.top } });
  // More brick red below the lean: round the dark door, and between the opening and
  // the laboratory, with the same clear channels.
  const low = REGIONS.hallMural;
  for (const [fromZ, toZ, foot, head, left, right] of [[-13.98, -10.7, 0.1, LEAN.from + 0.1, 0.04, 0.6], [1.3, 4.5, 0.3, LEAN.from - 0.1, 0.36, 0.98], [-8.3, 0.6, height + 0.32, LEAN.from + 0.02, 0.02, 0.96]]) {
    const across = low.right - low.left;
    let top = low.top;
    if (toZ - fromZ > 5) {
      top = low.bottom + (low.top - low.bottom) * 0.14;
    }
    set.marks.plate([[x - 0.014, foot, toZ], [x - 0.014, foot, fromZ], [x - 0.014, head, fromZ], [x - 0.014, head, toZ]], ink, { picture: { left: low.left + across * left, right: low.left + across * right, top, bottom: low.bottom } });
  }
  // A long field over the windows up to the crown.
  set.marks.plate([onLean(-6.4, 0.76), onLean(4.6, 0.76), onLean(4.6, 0.99), onLean(-6.4, 0.99)].reverse(), ink, { picture: { left: low.right, right: low.left, top: low.bottom + (low.top - low.bottom) * 0.3, bottom: low.bottom + (low.top - low.bottom) * 0.62 } });
  // Two and two they stand point down, with an upright post between them.
  for (const [from, isNorth] of [[-6.5, true], [-4.7, false], [-0.9, true], [1.9, false]]) {
    let wide = 1.6;
    if (from > -4) {
      wide = 2.6;
    }
    let corners = [onLean(from + wide, 0.2), onLean(from + wide, 0.72), onLean(from, 0.72)];
    if (!isNorth) {
      corners = [onLean(from, 0.2), onLean(from + wide, 0.72), onLean(from, 0.72)];
    }
    const middle = [0, 1, 2].map((axis) => { return (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3; });
    const inner = corners.map((corner) => { return corner.map((value, axis) => { return middle[axis] + (value - middle[axis]) * 0.84; }); });
    solid.plate([inner[0], inner[1], inner[2], inner[2]], PAINTS.black);
    for (let index = 0; index < 3; index += 1) {
      const next = (index + 1) % 3;
      const raised = [corners[index], corners[next], inner[next], inner[index]].map(([a, b, c]) => { return [a - 0.05, b - 0.03, c]; });
      solid.plate(raised, PAINTS.whitePlain);
    }
  }
  // The dark door by the pods.
  solid.block([x - 0.14, 0, -13.6], [x + 0.02, 3.2, -11.6], PAINTS.machine, { edge: 0.06, skip: "yX" });
  solid.block([x - 0.2, 0, -13.75], [x, 3.4, -13.5], PAINTS.greyPlain, { edge: 0.04, skip: "yX" });
  solid.block([x - 0.2, 0, -11.7], [x, 3.4, -11.45], PAINTS.greyPlain, { edge: 0.04, skip: "yX" });
  solid.block([x - 0.2, 3.2, -13.75], [x, 3.4, -11.45], PAINTS.greyPlain, { edge: 0.04, skip: "X" });
  // A curved column at the edge of the opening, as wide at its foot as a bell.
  solid.lathe(x - 0.1, north - 1.1, [[0.95, 0, PAINTS.whitePlain], [0.62, 0.5, PAINTS.whitePlain], [0.5, 1.2, PAINTS.whitePlain], [0.52, 2.7, PAINTS.whitePlain], [0.8, 3.5, PAINTS.whitePlain], [1.1, 3.9, PAINTS.whitePlain]], 26, { isRound: true });
  return top;
}

// The machine that hangs from the ceiling on its cables: a round body in dark scales
// with spines all over, and a few red lamps that still burn.
function buildHungMachine(set) {
  const { solid } = set;
  const [x, y, z] = HUNG;
  solid.push({ at: HUNG, tip: 0.35, turn: 0.5 });
  solid.skin(solid.pieces(30, 14), solid.pieces(16, 8), (across, along) => {
    const angle = -across * Math.PI * 2;
    const up = (along - 0.5) * Math.PI;
    const scale = 1 + 0.07 * Math.abs(Math.sin(angle * 5 + along * 9)) + 0.05 * Math.sin(up * 7);
    return [Math.cos(angle) * Math.cos(up) * 1.05 * scale, Math.sin(up) * 0.8 * scale, Math.sin(angle) * Math.cos(up) * 0.92 * scale];
  }, SCALES, { shadeAt(across, along) { return 0.5 + along * 0.5; } });
  const count = solid.pieces(64, 26);
  for (let index = 0; index < count; index += 1) {
    const height = 1 - (2 * (index + 0.5)) / count;
    const flat = Math.sqrt(Math.max(1 - height * height, 0));
    const angle = index * 2.39996;
    const way = [Math.cos(angle) * flat, height, Math.sin(angle) * flat];
    const long = 1.18 + ((index * 7) % 5) * 0.06;
    solid.bar([way[0] * 0.98, way[1] * 0.74, way[2] * 0.86], [way[0] * long * 1.05, way[1] * long * 0.86 + 0.05, way[2] * long * 0.95], 0.045, SPINES);
  }
  for (const angle of [1, 1.7, 2.5]) {
    solid.push({ at: [Math.cos(angle) * 0.98, 0.08, Math.sin(angle) * 0.88], turn: Math.PI / 2 - angle });
    solid.block([-0.07, -0.05, 0], [0.07, 0.05, 0.12], RED_EYE, { skip: "z" });
    solid.pop();
  }
  solid.pop();
  for (const [aside, along] of [[-0.5, 0.2], [0.1, -0.5], [0.55, 0.3]]) {
    solid.pipe([[x + aside, HALL.ceiling, z + along * 1.6], [x + aside * 1.3, y + 1.2, z + along], [x + aside * 0.8, y + 0.4, z + along * 0.6]], 0.05, 5, PAINTS.cable);
  }
  solid.pipe([[x + 0.3, y - 0.6, z], [x + 0.6, y - 1.3, z + 0.2], [x + 0.4, y - 1.8, z + 0.1]], 0.035, 5, PAINTS.cable);
}

export function buildHall(set) {
  const { solid } = set;
  // The floor, with a bowed edge towards the lab. On both sides it ends in a straight
  // line where the walkway of the lab begins, so that nothing gapes or lies double.
  const bow = arc(-3, HALL.south - 26, 26.4, Math.PI / 2 - 0.34, Math.PI / 2 + 0.3, 14);
  const deckEdge = HALL.south - 0.58;
  const edge = [[HALL.east, deckEdge], [7.6, deckEdge], ...bow.filter(([x]) => { return x < 6.2 && x > -6.9; }), [-7.15, HALL.south + 0.05], [-7.15, deckEdge], [HALL.west, deckEdge]];
  const outline = [[HALL.west, HALL.ledgeSouth], [HALL.east, HALL.ledgeSouth], ...edge];
  solid.floor(outline, 0, PAINTS.whiteFloor);
  solid.sweep([[0.1, -2.4, PAINTS.dark, 0.4], [0.1, -2.2, PAINTS.white, 0.6], [0.1, -0.4, PAINTS.whitePlain], [-0.06, -0.3, PAINTS.whitePlain], [-0.06, -0.06, PAINTS.whitePlain], [0, 0, null]], edge);
  wallMark(set, "star", [2.6, -0.95, HALL.south + 0.2], 0.9, 1.1, INK.grey);
  wallMark(set, "logo", [3.9, -1.5, HALL.south + 0.2], 1.7, 1.2, INK.grey);
  // The wide red band across the floor, with its white sign and white arrows.
  solid.floor([[HALL.west, -8.5], [-2.4, -8.5], [-1.4, -8.1], [HALL.east, -8.1], [HALL.east, -4.7], [1.4, -4.7], [0.6, -4.3], [HALL.west, -4.3]], 0.012, BRICK);
  floorMark(set, "logo", 3.4, -6.4, 4, 3, 0.012, INK.white);
  floorMark(set, "arrowSign", -5.4, -6.4, 6, 1.5, 0.012, INK.white);
  floorMark(set, "star", 9.8, -6.4, 2.4, 2.4, 0.012, INK.white);
  floorMark(set, "hallMural", -8.6, -1.4, 5, 4, 0, BRICK, 0.2);
  floorMark(set, "stripes", 8.6, -1.4, 1.6, 3, 0, INK.grey, 0.2);
  floorMark(set, "letters", -6.2, 1.8, 3.4, 0.42, 0, INK.grey, 0.1);

  // The ledge before the pods.
  const { ledge, ledgeSouth, north, west, east } = HALL;
  solid.floor([[west, north], [east, north], [east, ledgeSouth], [west, ledgeSouth]], ledge, PAINTS.whiteFloor);
  for (const [from, to] of [[west, -3.6], [3.6, east]]) {
    solid.plate([[from, 0, ledgeSouth], [to, 0, ledgeSouth], [to, ledge - 0.1, ledgeSouth + 0.1], [from, ledge - 0.1, ledgeSouth + 0.1]], PAINTS.white, { shades: [0.5, 0.5, 1, 1] });
    solid.plate([[from, ledge - 0.1, ledgeSouth + 0.1], [to, ledge - 0.1, ledgeSouth + 0.1], [to, ledge, ledgeSouth], [from, ledge, ledgeSouth]], PAINTS.whitePlain);
    const middle = (from + to) / 2;
    solid.block([middle - 1.2, 0.26, ledgeSouth - 0.1], [middle + 1.2, 0.6, ledgeSouth + 0.09], PAINTS.black, { skip: "z" });
  }
  stairs(set, { x: 0, half: 3.6, fromZ: ledgeSouth + 1.8, toZ: ledgeSouth, fromY: 0, toY: ledge, steps: 5, front: PAINTS.greyPlain });

  // The pods, the leaning screen and the brown wall above it.
  podWall(set, { places: PODS, half: POD.half, spring: POD.spring, depth: POD.depth, foot: ledge, head: SCREEN.foot, west, east, z: north, paint: PAINTS.whiteFloor });
  for (const x of PODS) {
    doorPanel(set, { x: x + POD.half + 0.58, y: ledge + 1.75, z: north });
    softShadow(set, x - 1.1, north - 0.2, x + 1.1, north + 0.6, ledge, 0.5);
  }
  const screenZ = north + SCREEN.out;
  solid.plate([[west, SCREEN.foot, north], [east, SCREEN.foot, north], [east, SCREEN.head, screenZ], [west, SCREEN.head, screenZ]], PAINTS.dark);
  solid.block([west, SCREEN.foot - 0.12, north - 0.1], [east, SCREEN.foot + 0.12, north + 0.18], PAINTS.whitePlain, { edge: 0.06 });
  function onScreen(x, share, out = 0.03) {
    return [x, SCREEN.foot + (SCREEN.head - SCREEN.foot) * share - out * 0.66, north + SCREEN.out * share + out * 0.75];
  }
  solid.plate([onScreen(-8, 0.1), onScreen(5.4, 0.1), onScreen(5.4, 0.94), onScreen(-8, 0.94)], PAINTS.screen, { picture: REGIONS.bodies });
  solid.plate([onScreen(5.6, 0.1), onScreen(9.6, 0.1), onScreen(9.6, 0.94), onScreen(5.6, 0.94)], PAINTS.screen, { picture: REGIONS.tables });
  solid.plate([[west, SCREEN.head, screenZ], [east, SCREEN.head, screenZ], [east, HALL.ceiling, screenZ], [west, HALL.ceiling, screenZ]], HIGH_WALL);
  solid.block([west, SCREEN.head - 0.1, screenZ - 0.1], [east, SCREEN.head + 0.14, screenZ + 0.12], PAINTS.whitePlain, { edge: 0.05 });
  for (const x of [-6.5, 0, 6.5]) {
    set.marks.plate([[x - 1.6, SCREEN.head + 0.2, screenZ + 0.02], [x + 1.6, SCREEN.head + 0.2, screenZ + 0.02], [x + 1.6, HALL.ceiling, screenZ + 0.02], [x - 1.6, HALL.ceiling, screenZ + 0.02]], INK.brown, { picture: REGIONS.star });
  }

  // Both side walls, the second one mirrored.
  buildSide(set, BRICK);
  placed(set, { isMirrored: true }, () => { buildSide(set, BRICK); });

  // The ceiling: dark plates between two white beams with long lamps.
  solid.floor([[west, screenZ], [east, screenZ], [east, HALL.south + 0.4], [west, HALL.south + 0.4]], HALL.ceiling, PAINTS.dark, { isCeiling: true });
  for (const x of [-6, 6]) {
    solid.block([x - 0.55, HALL.ceiling - 0.6, screenZ], [x + 0.55, HALL.ceiling, HALL.south + 0.4], PAINTS.dark, { edge: 0.12, skip: "Yz" });
    stripLamp(set, [x, HALL.ceiling - 0.66, -9.6], [x, HALL.ceiling - 0.66, 2], 0.12, PAINTS.softLamp, PAINTS.dark);
  }
  for (const z of [-9, -4, 1]) {
    solid.block([-5.45, HALL.ceiling - 0.3, z - 0.16], [5.45, HALL.ceiling, z + 0.16], PAINTS.greyPlain, { edge: 0.05, skip: "xXY" });
  }

  // The white frame round the opening to the lab.
  const frame = [[-12, 0], [-10.4, 0], [-10.4, 5.4], [-8.6, 7.7], [8.6, 7.7], [10.4, 5.4], [10.4, 0], [12, 0], [12, 9], [-12, 9]];
  solid.prism(frame, HALL.south - 0.35, HALL.south + 0.4, PAINTS.white, { sides: PAINTS.whitePlain });
  wallMark(set, "letters", [0, 8.3, HALL.south - 0.37], 4.2, 0.5, INK.grey, Math.PI);

  buildHungMachine(set);
  // What was shot here, burnt spots, and the long shadows of the laboratory.
  for (const [x, z, turn, size] of [[-1.6, -2.6, 0.4, 0.46], [2.8, -0.8, 2, 0.5], [8.8, -5.4, 1.2, 0.44], [-9.6, -4.6, 2.8, 0.48], [6.2, 0.4, 0.2, 0.36], [-4.8, -5.6, 1.7, 0.34], [10.6, 2, 3, 0.42]]) {
    wreck(set, { x, y: 0.012, z, turn, size });
  }
  fallenPlate(set, { x: 9.8, y: 0.03, z: 0.6, turn: 0.7, tip: 0.05, wide: 1.4, deep: 0.8, paint: PAINTS.oldSteel });
  fallenPlate(set, { x: -10.2, y: 0.03, z: -1.6, turn: 1.9, tip: 0.05, wide: 1.2, deep: 0.8, paint: PAINTS.dark });
  for (const [x, z, wide, deep, turn] of [[-1.2, -2, 2.6, 2.2, 0.4], [5.8, -1.2, 2.2, 2.6, 1.7], [9.4, 2.4, 2.4, 2, 0.2], [-8.8, 1.6, 2.6, 2.2, 2.4]]) {
    stain(set, x, z, wide, deep, 0.002, SOOT, turn);
  }
  slantShadow(set, [[-9.4, 4], [-6.6, 4], [-2.4, -10.4], [-4.6, -10.4]], 0.016, 0.62);
  slantShadow(set, [[2.2, 4], [3.8, 4], [7.6, -10.4], [6.4, -10.4]], 0.016, 0.5);
  slantShadow(set, [[7.6, 4], [11.9, 4], [11.9, -3], [10, -5]], 0.016, 0.6);

  // Consoles, as they stand in the pictures.
  consoleDesk(set, { x: -3.6, z: 0.4, turn: 0.12, hasBoard: true });
  consoleDesk(set, { x: -7.2, z: -7.4, turn: 0.1 });
  consoleDesk(set, { x: 4.6, z: -7.6, turn: -0.16 });
  consoleDesk(set, { x: 8.2, z: -3.6, turn: -0.5, hasBoard: true, isDark: true });
  consoleDesk(set, { x: 5.4, z: 2.6, turn: Math.PI - 0.2, isDark: true });
  consoleDesk(set, { x: -9.4, z: 2.6, turn: Math.PI + 0.4 });
}

// The violet light that hangs over the floor of the hall, and what hangs in the
// air before the pods.
export function buildHallLights() {
  return [
    { at: [1.5, 1.65, -7], size: 1.3, light: [0.34, 0.26, 1.5], drift: 0.2 },
    { at: [1.5, 1.65, -7], size: 0.42, light: [2.4, 2.2, 5], drift: 0.2 },
    { at: [3, 7.6, 5.4], size: 5, light: [0.05, 0.125, 0.13] },
    { at: [-3, 5, -4], size: 6, light: [0.02, 0.045, 0.048] },
    { at: [-11.6, 1.8, -4], size: 2.6, light: [0.02, 0.045, 0.045] },
    { at: [11.8, 1.8, -4], size: 2.4, light: [0.05, 0.008, 0.007] },
  ];
}
