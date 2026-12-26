// Explore: the laboratory of Clarity Control, where the first exos were made, and
// the control room that looks into it through a wide window. Under white globes
// and yellow tanks stands the pod itself, like a diving bell, with fat hoses.
import { wallWithHoles } from "./atraks-heaps.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { CONTROL, EXO, HALL, LAB, LAB_GATE, LAB_WINDOW, LAB_WINDOWS, RING, RING_DOOR, SIDE_DOOR, SLOT } from "./atraks-plan.js";
import { buildRing } from "./atraks-ring.js";
import { INK, cabinet, consoleDesk, hose, placed, railing, softShadow, stripLamp, wallMark } from "./atraks-things.js";

const LAB_FLOOR = LAB.floor;
const POD_WINDOW = paintOf("#a8c4e8", { gloss: 0.9, glow: 1.5 });
const POD_BODY = paintOf("#76878c", { gloss: 0.55, metal: 0.25 });
const TANK = paintOf("#b39a2c", { gloss: 0.5 });
const PLATE = paintOf("#5a6467", { gloss: 0.6 });
const LIT_NOZZLE = paintOf("#ff9a3c", { glow: 1.6 });
// How much larger than its plan the bell stands there.
const EXO_SCALE = 1.25;

// The bell with its round window, seen from the south.
function buildExoPod(set) {
  const { solid } = set;
  placed(set, { at: [EXO.x, LAB_FLOOR + 0.5, EXO.z], scale: EXO_SCALE }, () => {
    softShadow(set, -1.8, -1.8, 1.8, 1.8, 0, 0.9, 0.5);
    solid.lathe(0, 0, [
      [2.1, 0, PAINTS.dark], [2.1, 0.24, PAINTS.dark], [1.75, 0.4, POD_BODY], [1.82, 0.9, POD_BODY], [1.86, 1.5, POD_BODY], [1.76, 2.2, POD_BODY], [1.46, 2.86, POD_BODY], [0.98, 3.3, POD_BODY], [0.45, 3.5, PAINTS.steel], [0.45, 3.72, PAINTS.steel], [0, 3.76, null],
    ], 40, { isRound: true });
    // Bands round it, and bolts on the bands.
    for (const [height, radius] of [[0.86, 1.85], [2.12, 1.81]]) {
      solid.lathe(0, 0, [[radius, height, PAINTS.steel], [radius + 0.1, height + 0.03, PAINTS.steel], [radius + 0.1, height + 0.17, PAINTS.steel], [radius, height + 0.2, PAINTS.steel]], 40);
      for (let bolt = 0; bolt < 20; bolt += 1) {
        const angle = (bolt / 20) * Math.PI * 2;
        solid.push({ at: [Math.cos(angle) * (radius + 0.09), height + 0.1, Math.sin(angle) * (radius + 0.09)], turn: Math.PI / 2 - angle });
        solid.block([-0.045, -0.045, 0], [0.045, 0.045, 0.05], PAINTS.darkPlain, { skip: "z" });
        solid.pop();
      }
    }
    // The window: a ring of six straight pieces and light behind the glass.
    for (const [turn, wide, tall] of [[0, 0.78, 0.98], [Math.PI, 0.5, 0.6]]) {
      solid.push({ at: [0, 1.62, 0], turn });
      const outline = [[-wide * 0.62, -tall], [wide * 0.62, -tall], [wide, -tall * 0.5], [wide, tall * 0.55], [wide * 0.6, tall], [-wide * 0.6, tall], [-wide, tall * 0.55], [-wide, -tall * 0.5]];
      solid.prism(outline.map(([x, y]) => { return [x * 1.2, y * 1.16]; }), 1.4, 1.93, PAINTS.steel, { isOpenBack: true });
      solid.prism(outline, 1.5, 1.95, POD_WINDOW, { sides: PAINTS.black, isOpenBack: true });
      for (const height of [-0.3, 0.3]) {
        solid.block([-wide, height * tall - 0.03, 1.94], [wide, height * tall + 0.03, 1.99], PAINTS.steel, { skip: "z" });
      }
      solid.pop();
    }
    // Four necks where the hoses go in, a crown of loops and handles.
    for (const angle of [0.36, 2.78, -0.5, 3.64]) {
      for (const [height, tip] of [[1.1, 1.52], [2.35, 1.1]]) {
        solid.push({ at: [Math.cos(angle) * 1.5, height, Math.sin(angle) * 1.5], turn: Math.PI / 2 - angle, tip });
        solid.lathe(0, 0, [[0.4, 0, PAINTS.steel], [0.4, 0.55, PAINTS.steel], [0.5, 0.56, PAINTS.steel], [0.5, 0.72, PAINTS.steel], [0.34, 0.74, PAINTS.dark], [0, 0.74, null]], 18);
        solid.pop();
      }
    }
    for (const side of [-1, 1]) {
      solid.pipe([[side * 0.5, 3.2, 0.5], [side * 0.62, 3.95, 0.5], [side * 0.5, 4.2, 0], [side * 0.62, 3.95, -0.5], [side * 0.5, 3.2, -0.5]], 0.06, 7, PAINTS.steel);
      solid.push({ at: [side * 1.25, 3, -0.5] });
      solid.lathe(0, 0, [[0.32, -0.4, TANK], [0.32, 0.5, TANK], [0.2, 0.75, TANK], [0, 0.8, TANK]], 16, { isRound: false });
      solid.pop();
    }
    // Hoses from its necks to the ceiling and the floor.
    const lines = [
      [[1.9, 1.2, 0.8], [3, 1, 1.4], [4.2, 1.6, 1.6], [5.2, 4.4, 1.2], [5.6, 7.5, 0.4]],
      [[1.75, 2.75, 0.7], [2.8, 3.5, 1.2], [3.8, 5, 1.2], [4.2, 7.5, 0.6]],
      [[-1.9, 1.2, 0.7], [-3, 0.8, 1.4], [-4, 0.2, 2.6], [-5.4, -0.2, 3.6]],
      [[-1.75, 2.75, 0.6], [-2.9, 3.6, 0.8], [-3.4, 5.2, 0.2], [-3.2, 7.5, -0.4]],
      [[1.75, 2.7, -0.8], [2.8, 2.9, -1.4], [3, 1.6, -1.6], [3.1, 0.3, -1.7], [4.6, -0.1, -2.4]],
      [[-1.8, 1.2, -0.8], [-3.2, 0.7, -1.6], [-4.6, 0.1, -2.2], [-6.4, -0.1, -1.8]],
    ];
    lines.forEach((line, index) => {
      let paint = PAINTS.hose;
      if (index % 3 === 2) {
        paint = PAINTS.grey;
      }
      hose(set, line, 0.26, paint, 12);
    });
    // Small glowing nozzles in a row on its western side.
    for (const angle of [2.3, 2.66, 3.02]) {
      solid.push({ at: [Math.cos(angle) * 1.78, 2.5, Math.sin(angle) * 1.78], turn: Math.PI / 2 - angle, tip: 1.2 });
      solid.lathe(0, 0, [[0.17, 0, PAINTS.dark], [0.17, 0.3, PAINTS.dark], [0.12, 0.32, LIT_NOZZLE], [0, 0.31, null]], 12);
      solid.pop();
    }
  });
}

// A hanging yellow tank on its pipe, with the company's sign.
function hangingTank(set, x, z, top, tall) {
  const { solid } = set;
  solid.lathe(x, z, [[0, top - tall - 0.5, PAINTS.dark], [0.2, top - tall - 0.45, PAINTS.dark], [0.26, top - tall - 0.2, TANK], [0.62, top - tall, TANK], [0.62, top - 0.4, PAINTS.dark], [0.66, top - 0.4, PAINTS.dark], [0.66, top - 0.25, PAINTS.dark], [0.4, top, PAINTS.steel], [0.22, top + 0.1, PAINTS.steel], [0.22, LAB.ceiling, null]], 22);
  wallMark(set, "tank", [x, top - 1, z + 0.64], 0.7, 0.7, INK.white);
  wallMark(set, "tank", [x, top - 1, z - 0.64], 0.7, 0.7, INK.white, Math.PI);
}

// One long side of the laboratory, as the eastern one lies: under the deck the wall
// of the basin, over it windows and a gate, and above them a white bulging wall.
function buildSide(set) {
  const { solid } = set;
  const { east, north, south, ceiling } = LAB;
  const basin = RING.basin;
  solid.plate([[basin, LAB_FLOOR, HALL.south - 0.5], [basin, LAB_FLOOR, south], [basin, -0.02, south], [basin, -0.02, HALL.south - 0.5]], PAINTS.oldSteel, { shades: [0.4, 0.4, 0.8, 0.8] });
  const holes = LAB_WINDOWS.map(([from, to]) => { return { north: from, south: to, foot: LAB_WINDOW.foot, head: LAB_WINDOW.head }; });
  holes.splice(3, 0, { north: LAB_GATE.north, south: LAB_GATE.south, foot: 0, head: LAB_GATE.height });
  const head = 3.2;
  wallWithHoles(solid, { x: east, side: -1, north: north + 0.1, south, foot: 0, head, holes, paint: PAINTS.dark });
  // Pillars between the windows, and a ledge over them.
  for (const z of [7.2, 9.3, 12.1, 16.9, 20.4]) {
    solid.block([east - 0.34, 0, z - 0.17], [east, head, z + 0.17], PAINTS.greyPlain, { edge: 0.07, skip: "yYX" });
  }
  for (const [from, to] of LAB_WINDOWS) {
    solid.block([east - 0.12, LAB_WINDOW.foot - 0.12, from], [east, LAB_WINDOW.foot, to], PAINTS.greyPlain, { edge: 0.03, skip: "X" });
    solid.block([east - 0.2, 0.08, from + 0.1], [east, LAB_WINDOW.foot - 0.16, to - 0.1], PAINTS.machine, { edge: 0.04, skip: "X" });
  }
  const upper = [[-0.36, head - 0.1, PAINTS.dark, 0.6], [-0.5, head, PAINTS.whitePlain], [-0.6, head + 0.5, PAINTS.whitePlain], [-0.5, 4.1, PAINTS.dark], [-0.5, 4.7, PAINTS.white], [-1.1, 5.4, PAINTS.whitePlain], [-1.3, 6.2, PAINTS.dark], [-1.3, ceiling + 0.04, null]];
  solid.plate([[east - 0.36, head - 0.1, north], [east - 0.36, head - 0.1, south], [east, head - 0.1, south], [east, head - 0.1, north]].reverse(), PAINTS.darkPlain);
  // A little too long, so that no light shows where it meets the walls.
  solid.sweep(upper, [[east, south + 0.04], [east, north]]);
  for (const z of [8.2, 13.6, 18.6]) {
    for (const aside of [-0.3, 0.3]) {
      solid.block([east - 0.62, 4.2, z + aside - 0.18], [east - 0.46, 4.56, z + aside + 0.18], PAINTS.tealLamp, { skip: "X" });
    }
  }
}

export function buildLab(set) {
  const { solid } = set;
  const { west, east, north, south, ceiling } = LAB;
  solid.floor([[-RING.basin, north - 1.4], [RING.basin, north - 1.4], [RING.basin, south], [-RING.basin, south]], LAB_FLOOR, PAINTS.dark);
  // The round foot of the bell, one step up.
  solid.lathe(EXO.x, EXO.z, [[4.4, LAB_FLOOR, PAINTS.steel, 0.5], [4.36, LAB_FLOOR + 0.36, PAINTS.whitePlain], [4.36, LAB_FLOOR + 0.5, PAINTS.whitePlain], [4, LAB_FLOOR + 0.505, PAINTS.grate], [2.9, LAB_FLOOR + 0.505, PAINTS.steel], [2.7, LAB_FLOOR + 0.505, PAINTS.dark], [0, LAB_FLOOR + 0.505, null]], 52);
  for (const side of [1, -1]) {
    placed(set, { isMirrored: side < 0 }, () => { buildSide(set); });
  }
  buildRing(set);
  // The south side beside and over the window of the control room, with a door in it
  // on each side.
  const glass = { half: 6.2, head: 4.3 };
  solid.plate([[RING.basin, LAB_FLOOR, south], [-RING.basin, LAB_FLOOR, south], [-RING.basin, 0, south], [RING.basin, 0, south]], PAINTS.dark);
  for (const side of [1, -1]) {
    placed(set, { isMirrored: side < 0 }, () => {
      const { from, to, height } = RING_DOOR;
      for (const [left, right, foot, head] of [[east, to, 0, height], [from, glass.half, 0, height], [east, glass.half, height, ceiling + 0.04]]) {
        solid.plate([[left, foot, south], [right, foot, south], [right, head, south], [left, head, south]], PAINTS.white);
      }
      for (const x of [from - 0.16, to]) {
        solid.block([x, 0, south - 0.16], [x + 0.16, height + 0.16, south], PAINTS.dark, { edge: 0.04, skip: "yZ" });
      }
      solid.block([from, height, south - 0.16], [to, height + 0.16, south], PAINTS.dark, { edge: 0.04, skip: "Z" });
    });
  }
  solid.plate([[glass.half, glass.head, south], [-glass.half, glass.head, south], [-glass.half, ceiling + 0.04, south], [glass.half, ceiling + 0.04, south]], PAINTS.dark);
  solid.block([-glass.half - 0.4, 0, south - 0.3], [glass.half + 0.4, 0.14, south], PAINTS.oldSteel, { edge: 0.05, skip: "yZ" });
  // The wall over the opening to the hall.
  solid.plate([[west, HALL.ceiling - 3.4, north + 0.42], [east, HALL.ceiling - 3.4, north + 0.42], [east, ceiling, north + 0.42], [west, ceiling, north + 0.42]], PAINTS.dark);
  // White globes that bulge out of the ceiling, with a dark frame round each.
  solid.floor([[west, north], [east, north], [east, south + 0.04], [west, south + 0.04]], ceiling, PAINTS.dark, { isCeiling: true });
  for (const [x, z, radius] of [[-8.6, 8.6, 2.7], [-2.9, 8, 2.8], [2.9, 8, 2.8], [8.6, 8.6, 2.7], [-8.6, 14.6, 2.9], [8.6, 14.6, 2.9], [-3.6, 18.4, 2.5], [3.6, 18.4, 2.5]]) {
    const profile = [];
    for (let step = 0; step <= 9; step += 1) {
      const angle = (step / 9) * Math.PI * 0.5;
      profile.push([Math.sin(angle) * radius, ceiling + 0.5 - Math.cos(angle) * radius * 0.92, PAINTS.whitePlain]);
    }
    solid.lathe(x, z, profile, 34, { isRound: true });
    solid.lathe(x, z, [[radius * 0.985, ceiling - 0.2, PAINTS.steel], [radius * 1.05, ceiling - 0.2, PAINTS.steel], [radius * 1.05, ceiling, null]], 34);
    solid.lathe(x, z, [[radius * 0.3, ceiling + 0.4 - radius * 0.9, PAINTS.darkPlain], [radius * 0.34, ceiling + 0.36 - radius * 0.9, null]], 20);
  }
  buildExoPod(set);
  hangingTank(set, -2.2, 16.2, 4.6, 1.7);
  hangingTank(set, 6.8, 11.4, 5, 1.5);
  hangingTank(set, -7, 10.6, 4.8, 1.6);
  for (const [x, z, turn] of [[-3.6, 16.6, 0.5], [3.4, 16.2, -0.4], [-4.8, 9.2, 0.2]]) {
    solid.push({ at: [x, LAB_FLOOR, z], turn, tip: 0.1 });
    solid.lathe(0, 0, [[0.5, 0, PAINTS.dark], [0.5, 0.2, TANK], [0.5, 1.3, TANK], [0.32, 1.6, PAINTS.steel], [0.16, 1.7, PAINTS.steel], [0, 1.72, null]], 20);
    solid.pop();
  }
  // Torn cables that hang from the ceiling.
  for (const [x, z, long] of [[5.6, 17.6, 2.6], [-5.4, 13, 2.1], [7.4, 6.8, 2.4], [1.6, 10, 1.6]]) {
    for (let index = 0; index < 4; index += 1) {
      const aside = index * 0.24 - 0.36;
      solid.pipe([[x + aside, ceiling, z], [x + aside * 1.7, ceiling - long * 0.5, z + aside * 0.4], [x + aside * 1.2, ceiling - long * (0.7 + index * 0.1), z + 0.2]], 0.03, 5, PAINTS.cable);
    }
  }
}

export function buildControl(set) {
  const { solid, marks } = set;
  const { west, east, north, south, ceiling } = CONTROL;
  // The floor: a walkway of grates with glass plates between, white at the sides.
  for (const [fromX, toX] of [[west, -4.4], [4.4, east]]) {
    solid.floor([[fromX, north], [toX, north], [toX, south], [fromX, south]], 0, PAINTS.whiteFloor);
  }
  solid.floor([[-4.4, north], [4.4, north], [4.4, south], [-4.4, south]], -0.05, PLATE);
  function strip(fromX, fromZ, toX, toZ) {
    solid.block([fromX, -0.05, fromZ], [toX, 0.01, toZ], PAINTS.grate, { skip: "y" });
  }
  for (const x of [-4.4, -1.9, 1.5, 4]) {
    strip(x, north + 0.1, x + 0.4, south);
  }
  for (const z of [north + 0.1, 25.2, 28, 30.6]) {
    strip(-4.4, z, 4.4, z + 0.45);
  }
  for (const [fromX, toX] of [[-3.8, -2.1], [-1.3, 1.3], [2.1, 3.8]]) {
    for (const [fromZ, toZ] of [[21.8, 25], [25.9, 27.8], [28.7, 30.4]]) {
      for (const x of [fromX, toX]) {
        solid.block([x - 0.02, -0.05, fromZ], [x + 0.02, -0.035, toZ], PAINTS.yellow, { skip: "y" });
      }
      solid.block([fromX, -0.05, toZ - 0.04], [toX, -0.035, toZ], PAINTS.yellow, { skip: "y" });
    }
  }
  // The window into the laboratory: glass in thin frames, with cut corners.
  const half = 6.2;
  const head = 4.3;
  const z = north + 0.02;
  for (const side of [1, -1]) {
    placed(set, { isMirrored: side < 0 }, () => {
      const { from, to, height } = RING_DOOR;
      for (const [left, right, foot, top] of [[half, from, 0, height], [to, east, 0, height], [half, east, height, ceiling]]) {
        solid.plate([[left, foot, z], [right, foot, z], [right, top, z], [left, top, z]], PAINTS.white);
      }
      // The frame of the door to the walkway.
      for (const x of [from - 0.14, to]) {
        solid.block([x, 0, z], [x + 0.14, height + 0.14, z + 0.14], PAINTS.greyPlain, { edge: 0.04, skip: "yz" });
      }
      solid.block([from, height, z], [to, height + 0.14, z + 0.14], PAINTS.greyPlain, { edge: 0.04, skip: "z" });
    });
  }
  solid.plate([[-half, head, z], [half, head, z], [half, ceiling, z], [-half, ceiling, z]], PAINTS.white);
  for (const side of [-1, 1]) {
    // White round pillars that widen at foot and head beside the glass.
    const line = [[side * 6.5, 0], [side * 6, 0.35], [side * 5.72, 1.2], [side * 5.72, 2.9], [side * 6, 3.9], [side * 6.5, 4.4], [side * 7, 4.4], [side * 7, 0]];
    solid.prism(line, north - 0.3, north + 0.5, PAINTS.whitePlain);
    const bars = [
      [[side * 5.7, 1], [side * 4.4, 1], [side * 3.6, 0.1]], [[side * 5.7, 2.4], [side * 4.4, 2.4], [side * 3.6, 3.2], [side * 3.6, 4.2]], [[side * 4.4, 1], [side * 4.4, 2.4]],
    ];
    for (const bar of bars) {
      solid.pipe(bar.map(([x, y]) => { return [x, y, north - 0.05]; }), 0.055, 7, PAINTS.steel);
    }
  }
  solid.block([-3.6, 3.96, north - 0.1], [3.6, 4.02, north], PAINTS.steel);
  marks.plate([[-half, 0, north - 0.08], [half, 0, north - 0.08], [half, head, north - 0.08], [-half, head, north - 0.08]], PAINTS.glass);
  // The long leaning screen overhead, in a white frame.
  const low = [22.2, 3.95];
  const high = [25.9, ceiling - 0.14];
  function over(x, share, down = 0) {
    return [x, low[1] + (high[1] - low[1]) * share - down, low[0] + (high[0] - low[0]) * share + down * 0.2];
  }
  solid.plate([over(-7.4, 0), over(7.4, 0), over(7.4, 1), over(-7.4, 1)], PAINTS.dark);
  solid.plate([over(-5.2, 0.1, 0.03), over(5.2, 0.1, 0.03), over(5.2, 0.92, 0.03), over(-5.2, 0.92, 0.03)], PAINTS.screen, { picture: REGIONS.bodies });
  for (const [from, to] of [[over(-7.4, 0), over(7.4, 0)], [over(-7.4, 1), over(7.4, 1)]]) {
    solid.bar(from, to, 0.24, PAINTS.whitePlain);
  }
  for (const x of [-6.2, 6.2]) {
    solid.plate([over(x - 0.9, 0.02, 0.05), over(x + 0.9, 0.02, 0.05), over(x + 0.9, 0.98, 0.05), over(x - 0.9, 0.98, 0.05)], PAINTS.white);
  }
  solid.plate([[-east, low[1] - 0.02, z], [east, low[1] - 0.02, z], [east, low[1] - 0.02, low[0]], [-east, low[1] - 0.02, low[0]]], PAINTS.white);
  // It ends behind the wall of the laboratory, so that its edge never shows in there.
  solid.floor([[west, z], [east, z], [east, south], [west, south]], ceiling, PAINTS.white, { isCeiling: true });
  for (const x of [-3.4, 3.4]) {
    stripLamp(set, [x, ceiling - 0.2, 27], [x, ceiling - 0.2, 31], 0.3, PAINTS.tealLamp, PAINTS.greyPlain);
  }
  for (const side of [1, -1]) {
    placed(set, { isMirrored: side < 0 }, () => {
      // The side walls: a long low window into the side room, a door beside it, and
      // over both a white wall that leans in.
      const holes = [{ north: SLOT.north, south: SLOT.south, foot: SLOT.foot, head: SLOT.head }, { north: SIDE_DOOR.north, south: SIDE_DOOR.south, foot: 0, head: SIDE_DOOR.height }];
      wallWithHoles(solid, { x: east, side: -1, north: z, south, foot: 0, head: 3.1, holes, paint: PAINTS.white });
      solid.sweep([[0, 3.1, PAINTS.whitePlain], [-0.12, 3.2, PAINTS.whitePlain], [-0.5, 4.3, PAINTS.white], [-0.9, ceiling, null]], [[east, south], [east, z]]);
      for (const [low, high] of [[SLOT.foot - 0.14, SLOT.foot], [SLOT.head, SLOT.head + 0.14]]) {
        solid.block([east - 0.12, low, SLOT.north - 0.14], [east, high, SLOT.south + 0.14], PAINTS.dark, { edge: 0.03, skip: "X" });
      }
      for (const at of [SIDE_DOOR.north - 0.2, SIDE_DOOR.south]) {
        solid.block([east - 0.12, 0, at], [east, SIDE_DOOR.height + 0.16, at + 0.2], PAINTS.dark, { edge: 0.03, skip: "yX" });
      }
      const ink = INK.grey;
      let picture = REGIONS.arrowSign;
      if (side < 0) {
        picture = { left: picture.right, right: picture.left, top: picture.top, bottom: picture.bottom };
      }
      marks.plate([[east - 0.01, 2.5, 25.2], [east - 0.01, 2.5, 23.2], [east - 0.01, 3, 23.2], [east - 0.01, 3, 25.2]], ink, { picture });
      // The tall cabinets on both sides of the walkway, and desks behind them.
      solid.push({ at: [2.95, 0, 23.6] });
      solid.block([-0.2, 0, -0.95], [0.2, 2.24, 0.95], PAINTS.whitePlain, { edge: 0.06, skip: "y" });
      solid.block([-0.26, 0.2, -0.95], [-0.16, 2.12, 0.8], PAINTS.black, { edge: 0.04 });
      solid.push({ at: [-0.27, 1.16, 0], turn: -Math.PI / 2 });
      solid.picture([0, 0, 0], [0.66, 0, 0], [0, 0.9, 0], PAINTS.screen, REGIONS.circuits);
      solid.pop();
      solid.push({ at: [0.21, 1.2, 0], turn: Math.PI / 2 });
      solid.picture([0, 0.2, 0], [0.6, 0, 0], [0, 0.5, 0], PAINTS.screen, REGIONS.cabinet);
      solid.pop();
      solid.pop();
      softShadow(set, 2.6, 22.6, 3.3, 24.6, 0.01, 0.7);
      consoleDesk(set, { x: 5, z: 23.6, turn: 0, screens: 1 });
      consoleDesk(set, { x: 4.9, z: 26.4, turn: Math.PI / 2, screens: 3 });
      railing(set, [[4.3, 24.6], [4.3, 27.2]], 0, { paint: PAINTS.darkPlain });
      railing(set, [[1.75, 22], [1.75, 25]], 0, { paint: PAINTS.darkPlain });
      cabinet(set, { x: 8.2, z: 30.5, turn: -Math.PI / 2, isWhite: true });
    });
  }
}

export function buildLabMist() {
  const clouds = [
    { at: [0, 0.2, 14.4], size: 2.6, light: [0.36, 0.6, 0.68], drift: 0.2 }, { at: [0, -0.8, 13], size: 5, light: [0.05, 0.12, 0.13] },
    { at: [-8, 0, 12], size: 5, light: [0.025, 0.07, 0.075] }, { at: [8, 0.6, 11], size: 5, light: [0.025, 0.07, 0.075] },
    { at: [0, 5.2, 10], size: 6, light: [0.03, 0.08, 0.085] }, { at: [0, 2.4, 19], size: 4, light: [0.012, 0.035, 0.036] },
    { at: [0, 4.4, 24], size: 3.4, light: [0.02, 0.05, 0.052] }, { at: [-8.6, 1.2, 26], size: 2.6, light: [0.012, 0.035, 0.036] }, { at: [8.6, 1.2, 26], size: 2.6, light: [0.012, 0.035, 0.036] },
  ];
  return clouds;
}
