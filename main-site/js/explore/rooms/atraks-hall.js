// Explore: the hall of Clarity Control, where the four pods stand ready. White
// moulded walls with brown murals, a long leaning screen over the pods, consoles,
// and a low wide opening to each side room.
import { arc } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { GATE, HALL, POD, PODS } from "./atraks-plan.js";
import { INK, consoleDesk, doorPanel, floorMark, placed, podWall, softShadow, stairs, stripLamp, wallMark } from "./atraks-things.js";

// Where the side walls begin to lean in, and how far they come at the top.
const LEAN = { from: 3.7, to: 8.3, inset: 2.6 };
const HIGH_WALL = paintOf("#7c3226", { gloss: 0.3, kind: "plates", glow: 0.05 });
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

export function buildHall(set) {
  const { solid } = set;
  // The floor, with a bowed edge towards the lab.
  const bow = arc(-3, HALL.south - 26, 26.4, Math.PI / 2 - 0.34, Math.PI / 2 + 0.3, 14);
  const edge = [[HALL.east, HALL.south - 0.6], [7.6, HALL.south - 0.6], ...bow.filter(([x]) => { return x < 6.2 && x > -10.6; }), [HALL.west, HALL.south - 1]];
  const outline = [[HALL.west, HALL.ledgeSouth], [HALL.east, HALL.ledgeSouth], ...edge];
  solid.floor(outline, 0, PAINTS.whiteFloor);
  solid.sweep([[0.1, -2.4, PAINTS.dark, 0.4], [0.1, -2.2, PAINTS.white, 0.6], [0.1, -0.4, PAINTS.whitePlain], [-0.06, -0.3, PAINTS.whitePlain], [-0.06, -0.06, PAINTS.whitePlain], [0, 0, null]], edge);
  wallMark(set, "star", [2.6, -0.95, HALL.south + 0.2], 0.9, 1.1, INK.grey);
  wallMark(set, "logo", [3.9, -1.5, HALL.south + 0.2], 1.7, 1.2, INK.grey);
  floorMark(set, "dialMural", -1, -6.9, 6.4, 3, 0, INK.brown);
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
  buildSide(set, INK.brown);
  placed(set, { isMirrored: true }, () => { buildSide(set, INK.green); });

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
