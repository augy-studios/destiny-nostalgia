// Explore: the south end of the Morning Star's hall. On the upper level the wall
// with the four pods and a grated platform before them, which stands on struts over
// the red floors beside it, with steps at both sides. Then comes the drop to the
// hall. Under it a landing with a lit machine, and slatted steps down.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { FLOOR, LANDING, LEDGE, LEDGE_SOUTH, PLATFORM, POD, PODS, ROOF, UPPER } from "./atraks-plan.js";
import { INK, archedMachine, cabinet, consoleDesk, doorPanel, placed, podWall, softShadow, stripLamp, wallMark } from "./atraks-things.js";
import { WALK_RED } from "./atraks-walk.js";

const PALE_LAMP = paintOf("#eef0ff", { glow: 2.6 });
const SLAT = paintOf("#4a4d55", { gloss: 0.5, metal: 0.3 });
const GRATE = paintOf("#aeb0b8", { gloss: 0.5, kind: "grate", metal: 0.5 });
const BEAM = paintOf("#16181c", { gloss: 0.4 });
const HOOD_PAINT = paintOf("#2c2b33", { gloss: 0.42, kind: "plates" });
const POD_WALL = paintOf("#a19fa8", { gloss: 0.5 });
// The white wall of the pods bends forward over them; over that the band of
// screens leans out into the hall.
const WALL_HEAD = LEDGE + 4.3;
const HOOD = { out: 2.5, rise: 0.8 };
const SCREENS = { foot: WALL_HEAD + 0.9, head: WALL_HEAD + 3.2, out: 1 };

// The wall with the pods, the screens over it and the red wall above, as seen
// from the north. Built the other way round, then turned.
function buildPods(set) {
  const { solid } = set;
  const { half } = FLOOR;
  const wide = PLATFORM.half;
  placed(set, { turn: Math.PI }, () => {
    const back = -LEDGE_SOUTH;
    const near = back + HOOD.out - 0.4;
    podWall(set, { places: PODS, half: POD.half, spring: POD.spring, depth: POD.depth, foot: LEDGE, head: WALL_HEAD, west: -wide, east: wide, z: back, paint: POD_WALL });
    for (const x of [PODS[0] - POD.half - 0.55, ...PODS.map((pod) => { return pod + POD.half + 0.55; })]) {
      doorPanel(set, { x, y: LEDGE + 1.9, z: back });
    }
    for (const x of PODS) {
      softShadow(set, x - 1.1, back - 0.2, x + 1.1, back + 0.6, LEDGE, 0.5);
    }
    // The wall bends forward to a white hood with lamps in it.
    const bend = [[0, WALL_HEAD]];
    const steps = solid.pieces(7, 4);
    for (let step = 1; step <= steps; step += 1) {
      const angle = (step / steps) * Math.PI * 0.5;
      bend.push([(1 - Math.cos(angle)) * 1.1, WALL_HEAD + Math.sin(angle) * HOOD.rise * 0.8]);
    }
    bend.push([HOOD.out - 0.2, WALL_HEAD + HOOD.rise * 0.86]);
    for (let index = 0; index < bend.length - 1; index += 1) {
      const [out, height] = bend[index];
      const [nextOut, nextHeight] = bend[index + 1];
      solid.plate([[-wide, height, back + out], [wide, height, back + out], [wide, nextHeight, back + nextOut], [-wide, nextHeight, back + nextOut]], POD_WALL);
    }
    solid.block([-half, WALL_HEAD + HOOD.rise * 0.8, near], [half, SCREENS.foot + 0.16, near + 0.5], PAINTS.whitePlain, { edge: 0.12, skip: "xX" });
    for (const x of [-4.6, 4.6]) {
      stripLamp(set, [x - 1.1, WALL_HEAD + HOOD.rise * 0.8, back + 1.6], [x + 1.1, WALL_HEAD + HOOD.rise * 0.8, back + 1.6], 0.16, PALE_LAMP, PAINTS.dark);
    }
    function onScreen(x, share, out = 0.03) {
      return [x, SCREENS.foot + (SCREENS.head - SCREENS.foot) * share - out * 0.45, near + SCREENS.out * share + out * 0.9];
    }
    solid.plate([onScreen(-half, 0, 0), onScreen(half, 0, 0), onScreen(half, 1, 0), onScreen(-half, 1, 0)], HOOD_PAINT);
    // Over that a plain dark hood curves back up to the roof.
    const front = near + SCREENS.out;
    const rise = ROOF - SCREENS.head;
    let [out, height] = [front, SCREENS.head];
    for (let step = 1; step <= steps + 2; step += 1) {
      const share = step / (steps + 2);
      const nextOut = front - (1 - Math.cos(share * Math.PI * 0.5)) * (HOOD.out - 0.6);
      const nextHeight = SCREENS.head + rise * share;
      solid.plate([[-half, height, out], [half, height, out], [half, nextHeight, nextOut], [-half, nextHeight, nextOut]], HOOD_PAINT);
      [out, height] = [nextOut, nextHeight];
    }
    solid.block([-half, SCREENS.head - 0.12, front - 0.1], [half, SCREENS.head + 0.18, front + 0.14], BEAM, { edge: 0.05 });
    for (const x of [-5.4, 0, 5.4]) {
      solid.block([x - 0.5, SCREENS.head + 0.5, front - 0.12], [x + 0.5, SCREENS.head + 0.62, front + 0.03], PALE_LAMP, { skip: "z" });
    }
    // Beside the pods the wall stands back in the dark, with a door and a sign.
    for (const side of [-1, 1]) {
      const [from, to] = [Math.min(side * wide, side * half), Math.max(side * wide, side * half)];
      solid.plate([[from, UPPER, back], [to, UPPER, back], [to, SCREENS.foot, back], [from, SCREENS.foot, back]], PAINTS.dark);
      solid.floor([[from, back], [to, back], [to, near + 0.1], [from, near + 0.1]], SCREENS.foot - 0.1, PAINTS.dark, { isCeiling: true });
      const x = side * 14.4;
      solid.block([x - 1.7, UPPER, back - 0.02], [x + 1.7, UPPER + 3, back + 0.24], PAINTS.greyPlain, { edge: 0.18, skip: "yz" });
      solid.block([x - 1.35, UPPER, back], [x + 1.35, UPPER + 2.7, back + 0.3], PAINTS.machine, { edge: 0.12, skip: "yz" });
      stripLamp(set, [x - 1.3, UPPER + 3.3, back + 0.2], [x + 1.3, UPPER + 3.3, back + 0.2], 0.14, PALE_LAMP, PAINTS.dark);
      wallMark(set, "logo", [x, UPPER + 4.7, back + 0.012], 2, 1.5, INK.grey);
    }
  });
}

// The platform: a grated floor in a narrow white frame with cut corners, struts
// under it, and the edge of the red floor below.
function buildPlatform(set) {
  const { solid } = set;
  const { half, north, corner, steps, stepDeep, stairNorth, stairSouth } = PLATFORM;
  const south = LEDGE_SOUTH;
  // The frame, and in it the grate; before the pods the floor is white.
  const white = south - 1.9;
  solid.floor([[-half + 0.5, white], [-half + 0.5, north + corner + 0.2], [-half + corner + 0.2, north + 0.5], [half - corner - 0.2, north + 0.5], [half - 0.5, north + corner + 0.2], [half - 0.5, white]], LEDGE, GRATE);
  solid.floor([[-half, white], [half, white], [half, south], [-half, south]], LEDGE, PAINTS.whiteFloor);
  // The rim runs with the drop on its left.
  const rim = [[half, south], [half, north + corner], [half - corner, north], [-half + corner, north], [-half, north + corner], [-half, south]];
  solid.sweep([[1.6, LEDGE - 0.46, BEAM, 0.6], [0.1, LEDGE - 0.4, BEAM], [0, LEDGE - 0.3, PAINTS.whitePlain], [0, LEDGE + 0.06, PAINTS.whitePlain], [0.06, LEDGE + 0.1, PAINTS.whitePlain], [0.44, LEDGE + 0.1, PAINTS.whitePlain], [0.5, LEDGE, null]], rim, { isSmooth: false });
  solid.floor([[-half + 1.5, north + 1.5], [half - 1.5, north + 1.5], [half - 1.5, south], [-half + 1.5, south]], LEDGE - 0.46, BEAM, { isCeiling: true });
  for (const x of [-7.6, -2.6, 2.6, 7.6]) {
    solid.bar([x, LEDGE - 0.5, north + 0.5], [x, UPPER - 0.3, north + 2], 0.2, BEAM);
    solid.block([x - 0.16, LEDGE - 0.62, north + 0.4], [x + 0.16, LEDGE - 0.42, south - 1], BEAM, { edge: 0.03 });
  }
  // Under it the edge of the red floor, with red lamps, and a dark back.
  const low = LANDING.ceiling;
  const under = north + 0.7;
  solid.block([-9.4, low, under], [9.4, UPPER, south], PAINTS.dark, { skip: "zxXy", top: WALK_RED });
  solid.block([-9.4, UPPER - 0.22, under - 0.08], [9.4, UPPER - 0.06, under + 0.1], PAINTS.red, { skip: "zxX" });
  solid.plate([[9.4, UPPER, south - 3.4], [-9.4, UPPER, south - 3.4], [-9.4, LEDGE - 0.4, south - 3.4], [9.4, LEDGE - 0.4, south - 3.4]], PAINTS.machine);
  for (const x of [-7.8, 7.8]) {
    solid.block([x - 0.26, LEDGE - 0.24, north - 0.05], [x + 0.26, LEDGE - 0.12, north + 0.02], PAINTS.redLamp, { skip: "Z" });
  }
  // Red floor on both sides, and the steps of slats up from it.
  for (const isMirrored of [false, true]) {
    solid.push({ isMirrored });
    solid.floor([[9.4, north], [17.5, north], [17.5, south], [9.4, south]], UPPER, WALK_RED);
    const tall = (LEDGE - UPPER) / steps;
    for (let step = 0; step < steps; step += 1) {
      const height = LEDGE - step * tall;
      const x = half + step * stepDeep;
      solid.block([x + 0.02, height - 0.08, stairNorth], [x + stepDeep * 0.72, height - 0.01, stairSouth], SLAT, { edge: 0.02 });
    }
    for (const z of [stairNorth + 0.1, stairSouth - 0.1]) {
      solid.bar([half, LEDGE - 0.2, z], [half + steps * stepDeep, UPPER, z], 0.14, BEAM);
    }
    solid.pop();
  }
  for (const side of [-1, 1]) {
    consoleDesk(set, { x: side * 15.6, y: UPPER, z: 34.6, turn: (-side * Math.PI) / 2 });
  }
}

// The white block with two horns at an end of the steps, and the tall dark case
// that it holds.
function hornedCase(set, x, z) {
  const { solid } = set;
  solid.push({ at: [x, 0, z] });
  solid.block([-1.45, 0, -0.95], [1.45, 1.5, 0.95], PAINTS.whitePlain, { edge: 0.24, skip: "y" });
  for (const end of [-1, 1]) {
    solid.block([end * 1.08 - 0.37, 1.2, -0.95], [end * 1.08 + 0.37, 2.5, 0.95], PAINTS.whitePlain, { edge: 0.16, skip: "y" });
  }
  solid.block([-1.2, 1.3, -0.8], [1.2, 4.6, 0.8], PAINTS.darkPlain, { edge: 0.12, skip: "y" });
  solid.block([-0.32, 1.6, -0.84], [0.32, 4.3, -0.78], PAINTS.darkRed, { skip: "Z" });
  solid.block([-1.24, 4.1, -0.84], [1.24, 4.18, 0.84], PAINTS.black);
  solid.pop();
  softShadow(set, x - 1.5, z - 1, x + 1.5, z + 1, 0, 0.8);
}

// The landing under the pods and the steps down from it.
function buildLanding(set) {
  const { solid } = set;
  const { half, north, south, height, ceiling, stairs, foot } = LANDING;
  solid.floor([[-half, north], [half, north], [half, south], [-half, south]], height, PAINTS.whiteFloor);
  solid.floor([[-half, PLATFORM.north + 0.7], [half, PLATFORM.north + 0.7], [half, south], [-half, south]], ceiling, PAINTS.dark, { isCeiling: true });
  solid.plate([[half, height, south], [-half, height, south], [-half, ceiling, south], [half, ceiling, south]], PAINTS.white);
  for (const side of [-1, 1]) {
    const wall = [[side * half, height, north], [side * half, height, south], [side * half, UPPER, south], [side * half, UPPER, north]];
    if (side < 0) {
      wall.reverse();
    }
    solid.plate(wall, PAINTS.dark);
    const west = Math.min(side * stairs, side * half);
    const east = Math.max(side * stairs, side * half);
    solid.plate([[east, 0, north], [west, 0, north], [west, height, north], [east, height, north]], PAINTS.whitePlain);
    for (const z of [25.4, 28.4]) {
      const from = Math.min(side * half, side * (half - 0.16));
      solid.block([from, height + 0.5, z], [from + 0.16, height + 3, z + 2.2], PAINTS.slats, { edge: 0.06 });
    }
    hornedCase(set, side * 7.85, 21.3);
  }
  // Steps of dark slats, open between them.
  const steps = 8;
  const deep = (north - foot) / steps;
  const tall = height / steps;
  solid.push({ turn: Math.PI / 2 });
  solid.prism([[-foot, 0], [-north, height - 0.3], [-north, 0]], -stairs, stairs, PAINTS.black);
  solid.pop();
  for (let step = 0; step < steps; step += 1) {
    const z = foot + step * deep;
    const top = (step + 1) * tall;
    solid.block([-stairs, top - 0.08, z], [stairs, top, z + deep * 0.62], SLAT, { edge: 0.02 });
    solid.block([-stairs, top - 0.21, z + 0.05], [stairs, top - 0.14, z + 0.14], SLAT, { skip: "Z" });
  }
  stripLamp(set, [-half + 0.6, ceiling - 0.2, PLATFORM.north + 2], [half - 0.6, ceiling - 0.2, PLATFORM.north + 2], 0.26, PALE_LAMP, PAINTS.dark);
  for (const x of [-6.2, -2, 2, 6.2]) {
    solid.block([x - 0.14, ceiling - 0.3, 32.6], [x + 0.14, ceiling, south], PAINTS.greyPlain, { skip: "YzZ" });
  }
  // What stands on the landing.
  archedMachine(set, { x: -3.4, y: height, z: 34.6, turn: Math.PI });
  cabinet(set, { x: -0.6, y: height, z: 34.8, turn: Math.PI, wide: 1.7, tall: 1.8 });
  cabinet(set, { x: 4.4, y: height, z: 34.8, turn: Math.PI, wide: 1.7, tall: 1.8 });
  consoleDesk(set, { x: 7.4, y: height, z: 30.4, turn: -Math.PI / 2, isDark: true });
  for (const x of [-7.4, 1.9, 7.2]) {
    solid.block([x - 1.1, height + 0.4, south - 0.2], [x + 1.1, height + 3, south], PAINTS.machine, { edge: 0.1, skip: "Z" });
  }
}

export function buildLifts(set) {
  buildPods(set);
  buildPlatform(set);
  buildLanding(set);
}
