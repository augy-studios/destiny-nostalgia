// Explore: the things that stand about in Clarity Control and on the Morning
// Star: consoles, cabinets, crates, pods, railings, trusses and lamps.
//
// A `set` is { solid, marks }: the two builders of one room (atraks-builder.js),
// one for what is solid and one for what is drawn on it, glass and soft shadows.
// Everything faces south (+z) unless `turn` says otherwise.
import { smoothLine } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";

const SOFT = { left: 2, right: 3, top: 3, bottom: 2 };
const SHADE = paintOf("#000000");
const INK = {
  red: paintOf("#a92316", { gloss: 0.4 }),
  deepRed: paintOf("#6a1d15", { gloss: 0.35 }),
  black: paintOf("#0f1112", { gloss: 0.4 }),
  grey: paintOf("#4b5254", { gloss: 0.4 }),
  white: paintOf("#dfe3e3", { gloss: 0.4 }),
  yellow: paintOf("#d2a90c", { gloss: 0.4 }),
  green: paintOf("#5f7438", { gloss: 0.35 }),
  brown: paintOf("#8a3324", { gloss: 0.35 }),
};
export { INK };

// Builds in both builders of a set at the same place.
export function placed(set, options, build) {
  set.solid.push(options);
  set.marks.push(options);
  build();
  set.solid.pop();
  set.marks.pop();
}

// A soft shadow on the floor, over [fromX, fromZ] to [toX, toZ].
export function softShadow(set, fromX, fromZ, toX, toZ, height, strength = 0.6, spread = 0.35) {
  const west = fromX - spread;
  const east = toX + spread;
  const north = fromZ - spread;
  const south = toZ + spread;
  const level = height + 0.006;
  set.marks.plate([[west, level, south], [east, level, south], [east, level, north], [west, level, north]], SHADE, { picture: SOFT, shades: [strength, strength, strength, strength] });
}

// A mark on a floor: its middle, how wide and deep it is, and which way is up.
export function floorMark(set, name, x, z, wide, deep, height, ink, turn = 0) {
  const across = [(Math.cos(turn) * wide) / 2, 0, (-Math.sin(turn) * wide) / 2];
  const up = [(-Math.sin(turn) * deep) / 2, 0, (-Math.cos(turn) * deep) / 2];
  set.marks.picture([x, height + 0.01, z], across, up, ink, REGIONS[name]);
}

// A mark on something upright, at `middle`; `turn` is the way it faces.
export function wallMark(set, name, middle, wide, tall, ink, turn = 0, tip = 0) {
  const across = [(Math.cos(turn) * wide) / 2, 0, (-Math.sin(turn) * wide) / 2];
  const up = [(Math.sin(turn) * Math.sin(tip) * tall) / 2, (Math.cos(tip) * tall) / 2, (Math.cos(turn) * Math.sin(tip) * tall) / 2];
  set.marks.picture(middle, across, up, ink, REGIONS[name]);
}

// A bright screen in a dark frame, leaning back by `tip`.
function tiltedScreen(set, name, x, y, z, wide, tall, tip) {
  set.solid.push({ at: [x, y, z], tip: -tip });
  set.solid.block([-wide / 2 - 0.05, 0, -0.09], [wide / 2 + 0.05, tall + 0.1, 0], PAINTS.black, { edge: 0.03 });
  set.solid.picture([0, tall / 2 + 0.05, 0.006], [wide / 2, 0, 0], [0, tall / 2, 0], PAINTS.screen, REGIONS[name]);
  set.solid.pop();
}

// The low desk with two leaning screens; hasBoard adds the tall board of wires in
// a white frame at its back, and isDark makes it black instead of white.
export function consoleDesk(set, { x, z, y = 0, turn = 0, hasBoard = false, isDark = false, screens = 2 }) {
  placed(set, { at: [x, y, z], turn, scale: 1.2 }, () => {
    const half = screens * 0.6;
    let body = PAINTS.whitePlain;
    if (isDark) {
      body = PAINTS.darkPlain;
    }
    softShadow(set, -half, -0.5, half, 0.5, 0, 0.75);
    set.solid.block([-half + 0.06, 0, -0.42], [half - 0.06, 0.1, 0.4], PAINTS.black, { skip: "y" });
    set.solid.block([-half, 0.1, -0.48], [half, 0.62, 0.46], body, { edge: 0.05, skip: "y" });
    for (const side of [-1, 1]) {
      set.solid.block([side * half - 0.03, 0.14, 0.2], [side * half + 0.03, 0.66, 0.5], PAINTS.yellow, { edge: 0.02 });
    }
    set.solid.block([-half + 0.08, 0.62, -0.4], [half - 0.08, 0.7, 0.38], PAINTS.black, { skip: "y" });
    // Dark notches where the top is let into the front, and a slot under it.
    for (let index = 0; index <= screens; index += 1) {
      const middle = -half + index * 1.2;
      set.solid.block([Math.max(middle - 0.09, -half + 0.05), 0.4, 0.4], [Math.min(middle + 0.09, half - 0.05), 0.64, 0.475], PAINTS.black, { edge: 0.02 });
    }
    set.solid.block([-half + 0.2, 0.13, 0.42], [half - 0.2, 0.18, 0.475], PAINTS.black);
    const names = ["consoleOne", "consoleTwo", "consoleOne", "consoleThree"];
    for (let index = 0; index < screens; index += 1) {
      const middle = -half + 0.6 + index * 1.2;
      tiltedScreen(set, names[index % 4], middle, 0.66, 0.24, 1.02, 0.68, 0.72);
      set.solid.block([middle + 0.3, 0.2, 0.455], [middle + 0.46, 0.27, 0.475], PAINTS.softLamp);
    }
    if (hasBoard) {
      set.solid.block([-0.62, 0.62, -0.74], [0.62, 2.12, -0.42], body, { edge: 0.12 });
      set.solid.picture([0, 1.36, -0.41], [0.5, 0, 0], [0, 0.62, 0], PAINTS.screen, REGIONS.circuits);
    }
  });
}

// A tall cabinet of electronics on a white foot.
export function cabinet(set, { x, z, y = 0, turn = 0, tall = 1.7, wide = 1.1, isWhite = false }) {
  placed(set, { at: [x, y, z], turn }, () => {
    let body = PAINTS.black;
    if (isWhite) {
      body = PAINTS.whitePlain;
    }
    softShadow(set, -wide / 2, -0.42, wide / 2, 0.42, 0, 0.7);
    set.solid.block([-wide / 2 - 0.16, 0, -0.5], [wide / 2 + 0.16, 0.3, 0.5], PAINTS.whitePlain, { edge: 0.06, skip: "y" });
    set.solid.block([-wide / 2, 0.3, -0.4], [wide / 2, 0.3 + tall, 0.36], body, { edge: 0.05, skip: "y" });
    set.solid.picture([0, 0.34 + tall / 2, 0.37], [wide / 2 - 0.08, 0, 0], [0, tall / 2 - 0.12, 0], PAINTS.screen, REGIONS.cabinet);
  });
}

// A crate with cut edges and the company's sign, lying or upright.
export function capsuleCrate(set, { x, z, y = 0, turn = 0, long = 3, wide = 1.6, tall = 1.5, paint = PAINTS.grey }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const cut = 0.34;
    const w = wide / 2;
    const outline = [[-w + cut, 0.06], [w - cut, 0.06], [w, 0.06 + cut], [w, tall - cut], [w - cut, tall], [-w + cut, tall], [-w, tall - cut], [-w, 0.06 + cut]];
    softShadow(set, -w, -long / 2, w, long / 2, 0, 0.8);
    set.solid.prism(outline, -long / 2, long / 2, paint, { sides: paint });
    const rim = outline.map(([a, b]) => { return [a * 1.03, tall / 2 + (b - tall / 2) * 1.03]; });
    for (const at of [-long / 2 + 0.18, long / 2 - 0.3]) {
      set.solid.prism(rim, at, at + 0.12, PAINTS.dark, { sides: PAINTS.dark });
    }
    for (const side of [0, 1]) {
      wallMark(set, "logo", [0, tall * 0.5, (long / 2 + 0.012) * (1 - 2 * side)], 0.9, 0.68, INK.black, side * Math.PI);
    }
    set.solid.block([-w - 0.02, tall * 0.42, -0.24], [-w + 0.02, tall * 0.56, 0.24], PAINTS.black);
    set.solid.block([w - 0.02, tall * 0.42, -0.24], [w + 0.02, tall * 0.56, 0.24], PAINTS.black);
  });
}

// The white machine with a round hood and a lit chamber.
export function archedMachine(set, { x, z, y = 0, turn = 0, light = PAINTS.yellowLamp, hasPipe = 0 }) {
  placed(set, { at: [x, y, z], turn }, () => {
    softShadow(set, -1.1, -0.9, 1.1, 1.1, 0, 0.8);
    const white = PAINTS.whitePlain;
    set.solid.lathe(0, 0, [[1.12, 0, white], [1.12, 0.36, white], [1.02, 0.46, white], [0, 0.46, white]], 22);
    // The chamber: a dark back with a glowing wall, open to the front.
    set.solid.lathe(0, 0, [[0.94, 0.46, light, 0.7], [0.94, 1.9, light, 1]], 18, { from: Math.PI * 1.02, to: Math.PI * 1.98, isInside: true });
    set.solid.lathe(0, 0, [[1.05, 0.4, white], [1.05, 1.95, white]], 20, { from: Math.PI * 0.94, to: Math.PI * 2.06 });
    for (const side of [-1, 1]) {
      set.solid.block([side * 0.98 - 0.1, 0.4, 0.02], [side * 0.98 + 0.1, 1.95, 0.34], white, { edge: 0.04 });
      set.solid.pipe([[side * 1.16, 0.6, 0.5], [side * 1.16, 1.7, 0.5]], 0.035, 6, PAINTS.steel);
    }
    set.solid.lathe(0, 0, [[0.5, 1.86, PAINTS.black], [1.2, 1.9, PAINTS.black], [1.26, 2, white], [1.26, 2.3, white], [1.1, 2.48, white], [0.5, 2.56, white], [0, 2.58, white]], 24, { isRound: false });
    set.solid.lathe(0, 0, [[0.3, 0.46, PAINTS.steel], [0.24, 0.8, PAINTS.steel], [0.34, 0.86, PAINTS.steel], [0, 0.88, PAINTS.steel]], 12);
    if (hasPipe > 0) {
      set.solid.lathe(0, 0, [[0.6, 2.5, PAINTS.grey], [0.6, hasPipe, PAINTS.grey]], 18);
      for (let height = 3; height < hasPipe - 0.4; height += 1.1) {
        set.solid.lathe(0, 0, [[0.6, height, PAINTS.greyPlain], [0.72, height + 0.03, PAINTS.greyPlain], [0.72, height + 0.2, PAINTS.greyPlain], [0.6, height + 0.23, PAINTS.greyPlain]], 18);
      }
    }
  });
}

// A railing of two bars along `line`, places [x, z], on a floor at `height`.
export function railing(set, line, height, { paint = PAINTS.darkPlain, tall = 1.05, gap = 1.5 } = {}) {
  for (const share of [0.55, 1]) {
    set.solid.pipe(line.map(([x, z]) => { return [x, height + tall * share, z]; }), 0.028, 6, paint);
  }
  for (let index = 0; index < line.length - 1; index += 1) {
    const [fromX, fromZ] = line[index];
    const [toX, toZ] = line[index + 1];
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const count = Math.max(1, Math.round(long / gap));
    for (let post = 0; post < count + Number(index === line.length - 2); post += 1) {
      const share = post / count;
      const x = fromX + (toX - fromX) * share;
      const z = fromZ + (toZ - fromZ) * share;
      set.solid.block([x - 0.03, height, z - 0.03], [x + 0.03, height + tall, z + 0.03], paint, { skip: "yY" });
    }
  }
}

// Stairs that climb to the north, `half` wide to each side of x.
export function stairs(set, { x, half, fromZ, toZ, fromY, toY, steps, paint = PAINTS.whiteFloor, front = PAINTS.dark, hasCheeks = true }) {
  const deep = (fromZ - toZ) / steps;
  const tall = (toY - fromY) / steps;
  for (let step = 0; step < steps; step += 1) {
    const south = fromZ - step * deep;
    const top = fromY + (step + 1) * tall;
    set.solid.plate([[x - half, top - tall, south], [x + half, top - tall, south], [x + half, top, south], [x - half, top, south]], front, { shades: [0.5, 0.5, 1, 1] });
    set.solid.plate([[x - half, top, south], [x + half, top, south], [x + half, top, south - deep], [x - half, top, south - deep]], paint, { shades: [1, 1, 0.6, 0.6] });
    set.solid.plate([[x - half, top - 0.03, south + 0.006], [x + half, top - 0.03, south + 0.006], [x + half, top, south + 0.006], [x - half, top, south + 0.006]], PAINTS.whitePlain);
  }
  if (hasCheeks) {
    for (const side of [-1, 1]) {
      const edge = x + side * half;
      const outline = [[-fromZ - 0.3, fromY], [-fromZ - 0.3, fromY + 0.16], [-toZ, toY + 0.16], [-toZ, fromY]];
      set.solid.push({ at: [edge, 0, 0], turn: Math.PI / 2 });
      set.solid.prism(outline, -0.12, 0.12, PAINTS.white);
      set.solid.pop();
    }
  }
}

// A flat truss between two places on one height: two bars and slanted ones.
export function truss(set, from, to, tall, { paint = PAINTS.steel, thick = 0.09, bay = 1.3, isSingle = false } = {}) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const count = Math.max(2, Math.round(long / bay));
  function at(share, height) {
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + height, from[2] + (to[2] - from[2]) * share];
  }
  set.solid.bar(at(0, 0), at(1, 0), thick, paint);
  if (!isSingle) {
    set.solid.bar(at(0, -tall), at(1, -tall), thick, paint);
  }
  for (let index = 0; index < count; index += 1) {
    let heights = [0, -tall];
    if (index % 2 === 1) {
      heights = [-tall, 0];
    }
    set.solid.bar(at(index / count, heights[0]), at((index + 1) / count, heights[1]), thick * 0.7, paint);
  }
}

// A long lamp: a bright strip in a dark or white case, from one place to another.
// It shines down, or the way `tip` leans it round its own length.
export function stripLamp(set, from, to, wide, light, frame, { tip = 0 } = {}) {
  const middle = from.map((value, axis) => { return (value + to[axis]) / 2; });
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const turn = Math.atan2(to[0] - from[0], to[2] - from[2]);
  set.solid.push({ at: middle, turn, roll: tip });
  set.solid.block([-wide * 0.8, 0, -long / 2 - 0.08], [wide * 0.8, 0.16, long / 2 + 0.08], frame, { edge: 0.03 });
  set.solid.plate([[-wide / 2, -0.006, -long / 2], [wide / 2, -0.006, -long / 2], [wide / 2, -0.006, long / 2], [-wide / 2, -0.006, long / 2]], light);
  set.solid.pop();
}

// The wall with the four pods, seen from the south. The arches stand at `places`
// on `foot`; the wall runs from `west` to `east` up to `head`. Behind each arch is
// a niche with a ribbed door.
export function podWall(set, { places, half, spring, depth, foot, head, west, east, z, paint }) {
  const { solid } = set;
  const steps = solid.pieces(16, 8);
  let left = west;
  for (const x of places) {
    solid.plate([[left, foot, z], [x - half, foot, z], [x - half, head, z], [left, head, z]], paint);
    left = x + half;
    const curve = [];
    for (let step = 0; step <= steps; step += 1) {
      const angle = Math.PI - (Math.PI * step) / steps;
      curve.push([x + Math.cos(angle) * half, foot + spring + Math.sin(angle) * half]);
    }
    for (let step = 0; step < steps; step += 1) {
      const [fromX, fromY] = curve[step];
      const [toX, toY] = curve[step + 1];
      solid.plate([[fromX, fromY, z], [toX, toY, z], [toX, head, z], [fromX, head, z]], paint);
    }
    // The niche and its rim.
    const outline = [[x - half, foot], ...curve, [x + half, foot]];
    for (let index = 0; index < outline.length - 1; index += 1) {
      const [fromX, fromY] = outline[index];
      const [toX, toY] = outline[index + 1];
      solid.plate([[fromX, fromY, z], [fromX, fromY, z - depth], [toX, toY, z - depth], [toX, toY, z]], PAINTS.dark, { shades: [1, 0.35, 0.35, 1] });
      const grow = 1.09;
      const middleY = foot + spring;
      const outFrom = [x + (fromX - x) * grow, middleY + Math.max(fromY - middleY, 0) * grow + Math.min(fromY - middleY, 0)];
      const outTo = [x + (toX - x) * grow, middleY + Math.max(toY - middleY, 0) * grow + Math.min(toY - middleY, 0)];
      solid.plate([[outFrom[0], outFrom[1], z], [fromX, fromY, z + 0.07], [toX, toY, z + 0.07], [outTo[0], outTo[1], z]], PAINTS.greyPlain);
      solid.plate([[fromX, fromY, z + 0.07], [fromX, fromY, z], [toX, toY, z], [toX, toY, z + 0.07]], PAINTS.black);
    }
    solid.plate([[x - half, foot + 0.004, z], [x + half, foot + 0.004, z], [x + half, foot + 0.004, z - depth], [x - half, foot + 0.004, z - depth]], PAINTS.grate, { shades: [1, 1, 0.4, 0.4] });
    // The door: ribs like the folds of a curtain, bent inwards.
    const ribs = 12;
    const back = z - depth + 0.5;
    for (let rib = 0; rib < ribs; rib += 1) {
      const fromX = -half + (rib / ribs) * half * 2;
      const toX = fromX + (half * 2) / ribs;
      const middle = (fromX + toX) / 2;
      function depthAt(place) {
        return back - Math.sqrt(Math.max(1 - (place / half) ** 2, 0)) * 0.45;
      }
      const top = foot + spring + Math.sqrt(Math.max(half * half - middle * middle, 0)) + 0.05;
      solid.plate([[x + fromX, foot, depthAt(fromX)], [x + middle, foot, depthAt(middle) + 0.07], [x + middle, top, depthAt(middle) + 0.07], [x + fromX, top, depthAt(fromX)]], PAINTS.darkPlain, { shades: [0.4, 0.8, 1, 0.6] });
      solid.plate([[x + middle, foot, depthAt(middle) + 0.07], [x + toX, foot, depthAt(toX)], [x + toX, top, depthAt(toX)], [x + middle, top, depthAt(middle) + 0.07]], PAINTS.darkPlain, { shades: [0.8, 0.4, 0.6, 1] });
    }
    solid.block([x - 0.05, foot, back - 0.38], [x + 0.05, foot + spring + half * 0.96, back - 0.3], PAINTS.steel, { skip: "z" });
    solid.block([x - 0.24, foot + 1.5, back - 0.36], [x + 0.24, foot + 1.56, back - 0.24], PAINTS.tealLamp);
  }
  solid.plate([[left, foot, z], [east, foot, z], [east, head, z], [left, head, z]], paint);
}

// The small lit panel beside a pod or an airlock.
export function doorPanel(set, { x, y, z, turn = 0, scale = 1 }) {
  set.solid.push({ at: [x, y, z], turn, scale });
  set.solid.block([-0.21, -0.32, 0], [0.21, 0.32, 0.08], PAINTS.black, { edge: 0.04, skip: "z" });
  set.solid.picture([0, 0, 0.086], [0.16, 0, 0], [0, 0.26, 0], PAINTS.brightScreen, REGIONS.podPanel);
  set.solid.pop();
}

// A round hatch in a dark wall, with a bright strip over it: an airlock's end.
export function hatchWall(set, { x, y, z, half, height, turn = 0 }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    solid.plate([[-half, 0, 0], [half, 0, 0], [half, height, 0], [-half, height, 0]], PAINTS.machine);
    solid.block([-1.36, 0, 0], [1.36, 2.72, 0.14], PAINTS.black, { edge: 0.12, skip: "yz" });
    solid.block([-1.2, 0.12, 0.1], [1.2, 2.58, 0.2], PAINTS.white, { edge: 0.2, skip: "z" });
    wallMark(set, "hatch", [0, 1.35, 0.212], 1.9, 1.9, INK.black);
    solid.push({ at: [0, 1.35, 0.2], tip: Math.PI / 2 });
    solid.lathe(0, 0, [[1.02, 0, PAINTS.steel], [1.02, 0.06, PAINTS.steel], [0.9, 0.08, PAINTS.steel], [0.9, 0.02, PAINTS.steel]], 26);
    solid.lathe(0, 0, [[0.2, 0, PAINTS.steel], [0.2, 0.12, PAINTS.steel], [0, 0.14, PAINTS.steel]], 12);
    solid.pop();
    for (const side of [-1, 1]) {
      solid.block([side * 1.7 - 0.09, 0.3, 0], [side * 1.7 + 0.09, 2.5, 0.16], PAINTS.steel, { edge: 0.03, skip: "z" });
    }
    solid.block([-1.5, height - 0.5, 0.05], [1.5, height - 0.36, 0.2], PAINTS.lamp);
    doorPanel(set, { x: -half + 0.7, y: 1.5, z: 0.02 });
  });
}

// A cylinder with straps, lying along z, as cargo.
export function cargoTank(set, { x, y, z, radius, long, turn = 0, paint = PAINTS.grey }) {
  placed(set, { at: [x, y, z], turn }, () => {
    softShadow(set, -radius, -long / 2, radius, long / 2, 0, 0.8);
    set.solid.push({ at: [0, radius + 0.1, -long / 2], tip: Math.PI / 2 });
    set.solid.lathe(0, 0, [
      [0, -0.02, PAINTS.dark], [radius * 0.8, 0, paint], [radius, radius * 0.2, paint], [radius, long * 0.3, PAINTS.dark], [radius * 1.05, long * 0.3, PAINTS.dark], [radius * 1.05, long * 0.34, PAINTS.dark],
      [radius, long * 0.34, paint], [radius, long * 0.66, PAINTS.dark], [radius * 1.05, long * 0.66, PAINTS.dark], [radius * 1.05, long * 0.7, PAINTS.dark], [radius, long * 0.7, paint], [radius, long - radius * 0.2, paint], [radius * 0.8, long, PAINTS.dark], [0, long + 0.02, PAINTS.dark],
    ], 22);
    set.solid.pop();
    for (const side of [-1, 1]) {
      set.solid.block([side * radius * 0.7 - 0.12, 0, -long * 0.42], [side * radius * 0.7 + 0.12, radius * 0.5, long * 0.42], PAINTS.dark, { skip: "y" });
    }
  });
}

// Something under a tarpaulin: a soft box with folds down to the floor.
export function tarpaulin(set, { x, z, y = 0, wide, deep, tall, paint = PAINTS.cloth, turn = 0, seed = 0 }) {
  placed(set, { at: [x, y, z], turn }, () => {
    softShadow(set, -wide / 2, -deep / 2, wide / 2, deep / 2, 0, 0.85);
    const columns = set.solid.pieces(56, 20);
    const rows = set.solid.pieces(22, 8);
    set.solid.skin(columns, rows, (across, along) => {
      const angle = -across * Math.PI * 2;
      const share = Math.min(along / 0.62, 1);
      const inwards = Math.max(along - 0.62, 0) / 0.38;
      // A box with round corners, wider at its foot where the cloth falls free.
      const boxy = 1 / (Math.abs(Math.cos(angle)) ** 7 + Math.abs(Math.sin(angle)) ** 7) ** (1 / 7);
      const folds = Math.sin(angle * 9 + seed) * 0.045 + Math.sin(angle * 17 + seed * 2.3) * 0.03;
      const flare = 1 + 0.13 * (1 - share) ** 2 + folds * (1.3 - share);
      const reach = boxy * flare * (1 - inwards);
      const sag = Math.sin(across * 31 + seed) * 0.03 * (1 - inwards) - inwards * (1 - inwards) * 0.22;
      return [Math.cos(angle) * reach * wide * 0.5, tall * share ** 1.05 + sag * Number(along > 0.02), Math.sin(angle) * reach * deep * 0.5];
    }, paint, { shadeAt(across, along) { return 0.45 + 0.55 * Math.min(along * 2, 1); } });
  });
}

// A fat ribbed hose through a few places.
export function hose(set, points, radius, paint, steps = 16) {
  const many = Math.max(6, Math.round(steps * (0.4 + 0.6 * set.solid.detail)));
  set.solid.pipe(smoothLine(points, many), radius, 14, paint, { ribs: 0.16 });
}

// A small canister with a handle, standing or lying.
export function canister(set, { x, y, z, radius = 0.13, tall = 0.42, isLying = false, turn = 0, paint = PAINTS.darkPlain }) {
  const options = { at: [x, y, z], turn };
  if (isLying) {
    options.at = [x, y + radius, z];
    options.tip = Math.PI / 2;
  }
  set.solid.push(options);
  set.solid.lathe(0, 0, [[radius, 0, PAINTS.steel], [radius, tall * 0.12, paint], [radius * 0.92, tall * 0.16, paint], [radius * 0.92, tall * 0.84, PAINTS.steel], [radius, tall * 0.88, PAINTS.steel], [radius, tall, PAINTS.steel], [0, tall * 1.02, PAINTS.steel]], 14);
  set.solid.pipe([[-radius * 0.7, tall, 0], [-radius * 0.7, tall * 1.25, 0], [radius * 0.7, tall * 1.25, 0], [radius * 0.7, tall, 0]], 0.012, 5, PAINTS.steel);
  set.solid.pop();
}

// A square column from floor to ceiling with a dark slot full of small lamps on
// two sides, wider at its foot and head.
export function lampColumn(set, { x, z, foot, head, wide = 1.5, deep = 1.15, lit = PAINTS.dashes, body = PAINTS.white }) {
  placed(set, { at: [x, 0, z] }, () => {
    const { solid } = set;
    softShadow(set, -wide / 2, -deep / 2, wide / 2, deep / 2, foot, 0.8);
    solid.block([-wide / 2, foot, -deep / 2], [wide / 2, head, deep / 2], body, { edge: 0.1, skip: "yY" });
    for (const side of [-1, 1]) {
      const face = side * (deep / 2 + 0.012);
      const corners = [[-side * wide * 0.27, foot + 0.9, face], [side * wide * 0.27, foot + 0.9, face], [side * wide * 0.27, head - 0.9, face], [-side * wide * 0.27, head - 0.9, face]];
      solid.plate(corners, lit);
      solid.block([side * (wide / 2) - 0.03, foot + 0.9, -deep * 0.22], [side * (wide / 2) + 0.03, head - 0.9, deep * 0.22], PAINTS.oldSteel, { edge: 0.02 });
    }
    for (const height of [foot + (head - foot) * 0.36, foot + (head - foot) * 0.62]) {
      solid.block([-wide / 2 - 0.05, height, -deep / 2 - 0.05], [wide / 2 + 0.05, height + 0.16, deep / 2 + 0.05], PAINTS.greyPlain, { edge: 0.04 });
    }
    solid.block([-wide * 0.62, foot, -deep * 0.66], [wide * 0.62, foot + 0.3, deep * 0.66], PAINTS.greyPlain, { edge: 0.1, skip: "y" });
    solid.block([-wide * 0.66, head - 0.5, -deep * 0.7], [wide * 0.66, head, deep * 0.7], body, { edge: 0.12, skip: "Y" });
  });
}
