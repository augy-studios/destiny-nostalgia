// Explore: the bigger things that lie about in Clarity Control and on the Morning
// Star: heaps under cloth, tanks, benches with louvred cases, scanners with a bent
// arm, man-high crates, coils of cable, stains, wrecks, and walls with openings.
import { smoothLine } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { INK, canister, floorMark, placed, softShadow, wallMark } from "./atraks-things.js";

const FULL_TURN = Math.PI * 2;
const PALE_CLOTH = paintOf("#8f8d8c", { gloss: 0.14, kind: "cloth" });
const ZIGZAG = paintOf("#2f4a86", { gloss: 0.2 });
const RUSTY = paintOf("#6d7a66", { gloss: 0.3, kind: "plates" });
const RUST = paintOf("#8a3c12", { gloss: 0.25 });
const DRUM = paintOf("#7d8076", { gloss: 0.35 });
const TAN = paintOf("#b08f55", { gloss: 0.45, metal: 0.2 });
const TAN_DARK = paintOf("#6d5530", { gloss: 0.4, metal: 0.2 });
const SHELL_RED = paintOf("#5a1a13", { gloss: 0.4 });
const SHELL_RIB = paintOf("#8d8270", { gloss: 0.35 });
const DARK = paintOf("#000000");
const SOFT = { left: 2, right: 3, top: 3, bottom: 2 };

// A flat wall at one x, from `north` to `south` and from `foot` to `head`, with
// `holes` in it, each { north, south, foot, head }, listed from north to south.
// `side` 1 looks east, -1 looks west.
export function wallWithHoles(solid, { x, side, north, south, foot, head, holes, paint }) {
  function piece(fromZ, toZ, low, high) {
    if (toZ - fromZ < 0.001 || high - low < 0.001) {
      return;
    }
    const corners = [[x, low, toZ], [x, low, fromZ], [x, high, fromZ], [x, high, toZ]];
    if (side < 0) {
      corners.reverse();
    }
    solid.plate(corners, paint);
  }
  let from = north;
  for (const hole of holes) {
    piece(from, hole.north, foot, head);
    piece(hole.north, hole.south, foot, hole.foot);
    piece(hole.north, hole.south, hole.head, head);
    from = hole.south;
  }
  piece(from, south, foot, head);
}

// The four inner sides of an opening that goes through a wall from `west` to `east`.
export function holeSides(solid, { west, east, north, south, foot, head }, paint, sill = paint) {
  solid.plate([[west, foot, south], [east, foot, south], [east, foot, north], [west, foot, north]], sill);
  solid.plate([[west, head, north], [east, head, north], [east, head, south], [west, head, south]], paint);
  solid.plate([[west, foot, north], [east, foot, north], [east, head, north], [west, head, north]], paint);
  solid.plate([[east, foot, south], [west, foot, south], [west, head, south], [east, head, south]], paint);
}

// A mark on the outside of an upright cylinder, its middle at `angle`.
export function curvedMark(builder, { x, z, radius, angle, wide, foot, tall, paint, name }) {
  const steps = 5;
  const region = REGIONS[name];
  const half = wide / radius / 2;
  function at(share, height) {
    // Seen from outside the angle falls from left to right.
    const turn = angle + half - share * half * 2;
    return [x + Math.cos(turn) * radius, height, z + Math.sin(turn) * radius];
  }
  const across = region.right - region.left;
  for (let step = 0; step < steps; step += 1) {
    const from = step / steps;
    const to = (step + 1) / steps;
    const picture = { left: region.left + across * from, right: region.left + across * to, top: region.top, bottom: region.bottom };
    builder.plate([at(from, foot), at(to, foot), at(to, foot + tall), at(from, foot + tall)], paint, { picture });
  }
}

// A soft dark shape on a floor between four corners [x, z]: the shadow of
// something big and far off.
export function slantShadow(set, corners, height, strength) {
  const shades = [strength, strength, strength, strength];
  set.marks.plate(corners.map(([x, z]) => { return [x, height, z]; }), DARK, { picture: SOFT, shades });
}

// Something spilt on a floor.
export function stain(set, x, z, wide, deep, height, ink = RUST, turn = 0) {
  floorMark(set, "stain", x, z, wide, deep, height, ink, turn);
}

// A thick black cable that lies in rings and then runs away along `tail`, places
// [x, z] from the middle of the rings.
export function cableCoil(set, { x, z, y = 0, radius = 0.8, rings = 3, thick = 0.05, tail = [] }) {
  const line = [];
  const steps = set.solid.pieces(16, 9);
  for (let step = 0; step <= steps * rings; step += 1) {
    const angle = (step / steps) * FULL_TURN;
    const wide = radius * (1 - 0.13 * Math.sin(angle * 0.37 + 1) - (step / (steps * rings)) * 0.12);
    line.push([x + Math.cos(angle) * wide, y + thick + 0.02 + 0.03 * (step / steps), z + Math.sin(angle) * wide * 0.8]);
  }
  if (tail.length > 0) {
    const [endX, , endZ] = line[line.length - 1];
    const way = tail.map(([alongX, alongZ]) => { return [x + alongX, y + thick + 0.012, z + alongZ]; });
    line.push(...smoothLine([[endX, y + thick + 0.05, endZ], ...way], set.solid.pieces(6, 3)).slice(1));
  }
  set.solid.pipe(line, thick, 6, PAINTS.cable);
}

// Cables that lie side by side on a floor along `line`, places [x, z].
export function looseCables(set, line, { y = 0, count = 3, thick = 0.045, gap = 0.17 } = {}) {
  for (let cable = 0; cable < count; cable += 1) {
    const aside = (cable - (count - 1) / 2) * gap;
    const points = line.map(([x, z], index) => {
      const wave = Math.sin(index * 1.9 + cable * 2.1) * 0.13;
      return [x + aside + wave, y + thick + 0.004, z + wave + aside * 0.5];
    });
    set.solid.pipe(smoothLine(points, set.solid.pieces(7, 3)), thick, 5, PAINTS.cable);
  }
}

// Something big and uneven under a cloth that falls in creased folds. hasPrint adds
// the jagged blue strokes.
export function clothHeap(set, { x, z, y = 0, wide, deep, tall, turn = 0, seed = 0, paint = PALE_CLOTH, hasPrint = false }) {
  placed(set, { at: [x, y, z], turn }, () => {
    softShadow(set, -wide / 2, -deep / 2, wide / 2, deep / 2, 0, 0.9);
    // Folds hang where the cloth has too much width: narrow ridges with wide hollows
    // between them, uneven in place and depth. 1 is a ridge, 0 the hollow.
    function foldAt(angle) {
      const wander = angle + Math.sin(angle * 2 + seed) * 0.16 + Math.sin(angle * 5 + seed * 1.3) * 0.05;
      const broad = 1 - Math.abs(Math.sin(wander * 5.5 + seed));
      const fine = 1 - Math.abs(Math.sin(wander * 11.5 + seed * 2.1));
      const depth = 0.55 + 0.45 * Math.sin(angle * 3 + seed * 0.7);
      return broad ** 1.6 * depth + fine ** 2 * 0.38 * (1 - depth * 0.6);
    }
    function at(across, along) {
      const angle = -across * FULL_TURN;
      const boxy = 1 / Math.max(Math.abs(Math.cos(angle)) ** 5 + Math.abs(Math.sin(angle)) ** 5, 0.0001) ** 0.2;
      const drop = Math.min(along / 0.56, 1);
      const inwards = Math.max(along - 0.56, 0) / 0.44;
      // Folds are deepest at the hem and gone where the cloth lies on top.
      const loose = (1 - drop) ** 0.7 + 0.24 * (1 - inwards) ** 3;
      const fold = foldAt(angle + (1 - drop) * 0.05 * Math.sin(angle * 4 + seed));
      const reach = boxy * (0.95 + 0.17 * (1 - drop) ** 1.6 + (fold - 0.35) * 0.2 * loose) * (1 - inwards);
      const placeX = Math.cos(angle) * reach;
      const placeZ = Math.sin(angle) * reach;
      // What is under it stands at uneven heights, and long creases run between.
      const lumps = 0.88 + 0.1 * Math.sin(placeX * 3 + seed) + 0.08 * Math.sin(placeZ * 3.4 + seed * 1.7);
      const crease = (1 - Math.abs(Math.sin(placeX * 3.1 + placeZ * 2.3 + seed * 1.9))) ** 4 * 0.055 + (1 - Math.abs(Math.sin(placeX * 2.2 - placeZ * 3.7 + seed))) ** 5 * 0.05;
      const dome = 0.68 * drop ** 1.15 + 0.32 * Math.sin(inwards * Math.PI * 0.5);
      // The hem is drawn up between the folds, and lies on the floor under them.
      const hem = (1 - drop) ** 5 * (0.02 + 0.05 * (1 - Math.min(fold * 1.6, 1)));
      return [placeX * wide * 0.5, tall * (dome * lumps + crease * drop + hem), placeZ * deep * 0.5];
    }
    // The hollows get less light than the ridges.
    function shadeAt(across, along) {
      const loose = Math.max(1 - along / 0.62, 0);
      const fold = Math.min(foldAt(-across * FULL_TURN) * 1.5, 1);
      return (0.4 + 0.6 * Math.min(along * 1.9, 1)) * (1 - 0.6 * (1 - fold) * loose ** 0.6);
    }
    set.solid.skin(set.solid.pieces(128, 44), set.solid.pieces(28, 11), at, paint, { shadeAt });
    if (hasPrint) {
      for (const [from, to, low, high] of [[0.16, 0.34, 0.34, 0.84], [0.62, 0.8, 0.3, 0.8]]) {
        const steps = 14;
        const region = REGIONS.zigzag;
        for (let row = 0; row < steps; row += 1) {
          for (let column = 0; column < steps; column += 1) {
            const shares = [[column, row], [column + 1, row], [column + 1, row + 1], [column, row + 1]].map(([a, b]) => { return [a / steps, b / steps]; });
            const corners = shares.map(([a, b]) => { return at(from + (to - from) * a, low + (high - low) * b).map((value, axis) => { return value + [0, 0.02, 0][axis]; }); });
            const middle = corners.map(([a, b, c]) => { return [a * 1.018, b, c * 1.018]; });
            const picture = {
              left: region.left + (region.right - region.left) * (column / steps), right: region.left + (region.right - region.left) * ((column + 1) / steps),
              bottom: region.bottom + (region.top - region.bottom) * (row / steps), top: region.bottom + (region.top - region.bottom) * ((row + 1) / steps),
            };
            set.marks.plate(middle, ZIGZAG, { picture });
          }
        }
      }
    }
  });
}

// An old grey-green tank with rounded corners, a lid and rust.
export function rustyTank(set, { x, z, turn = 0, tall = 1.6 }) {
  placed(set, { at: [x, 0, z], turn }, () => {
    const { solid } = set;
    softShadow(set, -0.95, -0.7, 0.95, 0.7, 0, 0.9);
    solid.block([-0.95, 0.1, -0.7], [0.95, tall - 0.2, 0.7], RUSTY, { edge: 0.24, skip: "y" });
    solid.block([-0.7, tall - 0.22, -0.5], [0.7, tall, 0.5], DRUM, { edge: 0.1, skip: "y" });
    solid.block([-1.02, 0, -0.76], [1.02, 0.16, 0.76], PAINTS.dark, { edge: 0.05, skip: "y" });
    for (const side of [-1, 1]) {
      solid.pipe([[side * 0.5, tall - 0.04, 0.3], [side * 0.5, tall + 0.16, 0.3], [side * 0.5, tall + 0.16, -0.3], [side * 0.5, tall - 0.04, -0.3]], 0.03, 5, PAINTS.steel);
      wallMark(set, "stain", [side * 0.4, 0.8, 0.714], 0.9, 1.1, RUST);
    }
  });
}

// Round drums that lie stacked on a low rack, their lids to the front.
export function drumStack(set, { x, z, turn = 0, columns = 4, radius = 0.27, long = 1 }) {
  placed(set, { at: [x, 0, z], turn }, () => {
    const { solid } = set;
    const wide = columns * radius * 2.08;
    softShadow(set, -wide / 2, -long / 2, wide / 2, long / 2, 0, 0.9);
    solid.block([-wide / 2 - 0.1, 0, -long / 2], [wide / 2 + 0.1, 0.12, long / 2], PAINTS.oldSteel, { skip: "y" });
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < columns - row; column += 1) {
        const across = (column - (columns - row - 1) / 2) * radius * 2.08;
        solid.push({ at: [across, 0.12 + radius + row * radius * 1.8, -long / 2], tip: Math.PI / 2 });
        solid.lathe(0, 0, [[radius, 0, DRUM], [radius, long * 0.94, PAINTS.steel], [radius * 0.86, long, PAINTS.dark], [radius * 0.62, long - 0.03, DRUM], [radius * 0.2, long + 0.02, PAINTS.steel], [0, long + 0.02, null]], 14);
        solid.pop();
      }
    }
  });
}

// Two tall shells side by side, bent like shields, ribbed inside, with grab rails on
// their heads. Their hollow side looks south.
export function ribbedShells(set, { x, y = 0, z, turn = 0, tall = 3 }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    softShadow(set, -1.9, -0.8, 1.9, 0.8, 0, 0.85);
    function bent(share, thick) {
      const angle = (share - 0.45) * 1.7;
      return [-Math.cos(angle) * (1.9 + thick) + 1.75, share * tall];
    }
    for (const side of [-1, 1]) {
      solid.push({ at: [side * 0.88, 0, 0], roll: -side * 0.05 });
      solid.push({ turn: -Math.PI / 2 });
      const steps = 7;
      const back = [];
      const front = [];
      const rib = [];
      for (let step = 0; step <= steps; step += 1) {
        back.push(bent(step / steps, 0.12));
        front.push(bent(step / steps, 0));
        rib.push(bent(step / steps, -0.14));
      }
      solid.prism([...back, ...[...front].reverse()], -0.82, 0.82, SHELL_RED);
      for (const at of [-0.8, -0.48, -0.16, 0.16, 0.48, 0.72]) {
        solid.prism([...front, ...[...rib].reverse()], at, at + 0.08, SHELL_RIB);
      }
      solid.pop();
      solid.block([-0.86, 0, -0.3], [0.86, 0.14, 0.5], PAINTS.dark, { edge: 0.04, skip: "y" });
      for (const at of [-0.55, 0.15]) {
        solid.pipe([[at, tall - 0.05, 0.34], [at, tall + 0.17, 0.34], [at + 0.45, tall + 0.17, 0.34], [at + 0.45, tall - 0.05, 0.34]], 0.024, 5, PAINTS.steel);
      }
      solid.pop();
    }
  });
}

// The round tan tank with its domes and pipes.
export function tanTank(set, { x, y = 0, z, turn = 0, radius = 0.95 }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    softShadow(set, -radius, -radius, radius, radius, 0, 0.85);
    const profile = [];
    for (let step = 0; step <= 10; step += 1) {
      const angle = (step / 10 - 0.5) * Math.PI;
      profile.push([Math.max(Math.cos(angle) * radius, 0.3), 0.36 + radius + Math.sin(angle) * radius * 0.95, TAN]);
    }
    solid.lathe(0, 0, profile, 24, { isRound: true });
    solid.lathe(0, 0, [[radius * 0.8, 0, PAINTS.oldSteel], [radius * 0.6, 0.5, PAINTS.oldSteel], [radius * 0.5, 0.62, null]], 16);
    solid.lathe(0, 0, [[radius * 1.0, radius + 0.27, TAN_DARK], [radius * 1.06, radius + 0.3, TAN_DARK], [radius * 1.06, radius + 0.42, TAN_DARK], [radius, radius + 0.45, null]], 24);
    solid.lathe(0, 0, [[0.36, radius * 2 + 0.2, TAN_DARK], [0.36, radius * 2 + 0.5, TAN], [0.2, radius * 2 + 0.62, PAINTS.steel], [0.08, radius * 2 + 0.66, PAINTS.steel], [0.08, radius * 2 + 1.1, PAINTS.steel], [0, radius * 2 + 1.12, null]], 14);
    for (const angle of [0.5, 1.5, 2.6, 4.2, 5.3]) {
      solid.push({ at: [Math.cos(angle) * radius * 0.86, radius * 1.25 + 0.36, Math.sin(angle) * radius * 0.86], turn: Math.PI / 2 - angle, tip: 1.1 });
      solid.lathe(0, 0, [[0.24, 0, TAN_DARK], [0.24, 0.18, TAN_DARK], [0.17, 0.22, PAINTS.dark], [0, 0.2, null]], 12);
      solid.pop();
    }
    solid.pipe([[0.3, radius * 2 + 0.3, 0], [0.8, radius * 2 + 0.2, 0.2], [1.1, radius * 1.4, 0.3], [1.05, 0.7, 0.4], [0.6, 0.3, 0.6]], 0.06, 6, PAINTS.oldSteel);
    solid.pipe([[-0.3, radius * 2 + 0.3, 0.1], [-0.7, radius * 2 + 0.1, 0.6], [-0.7, radius, 0.95], [-0.5, 0.2, 0.9]], 0.05, 6, PAINTS.brass);
  });
}

// A long white bench with drawers. What stands on it is built by `carry(top)`.
export function labBench(set, { x, y = 0, z, turn = 0, long = 3.5, carry = null }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    const half = long / 2;
    softShadow(set, -half, -0.6, half, 0.6, 0, 0.85);
    solid.block([-half + 0.1, 0, -0.5], [half - 0.1, 0.12, 0.5], PAINTS.black, { skip: "yY" });
    solid.block([-half, 0.12, -0.6], [half, 0.92, 0.6], PAINTS.whitePlain, { edge: 0.06, skip: "y" });
    const count = Math.round(long / 0.86);
    for (let drawer = 0; drawer < count; drawer += 1) {
      const from = -half + 0.12 + (drawer / count) * (long - 0.24);
      const to = from + (long - 0.24) / count - 0.06;
      for (const side of [-1, 1]) {
        const face = side * 0.606;
        solid.block([from, 0.2, Math.min(face, face - side * 0.02)], [to, 0.52, Math.max(face, face - side * 0.02)], PAINTS.white);
        solid.block([from, 0.56, Math.min(face, face - side * 0.02)], [to, 0.84, Math.max(face, face - side * 0.02)], PAINTS.white);
        solid.block([from + 0.25, 0.68, Math.min(face, face + side * 0.03)], [to - 0.25, 0.71, Math.max(face, face + side * 0.03)], PAINTS.darkPlain);
      }
    }
    if (carry !== null) {
      carry(0.92);
    }
  });
}

// A yellow or orange cabinet with a glass door and louvres, and the brass
// instruments on top of it. It looks both ways.
export function louvredCase(set, { x = 0, y = 0, z = 0, turn = 0, wide = 1.4, tall = 1, deep = 0.9, paint = PAINTS.yellowCase, hasTools = true }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    const half = wide / 2;
    solid.block([-half, 0.06, -deep / 2], [half, tall, deep / 2], paint, { edge: 0.05 });
    for (const side of [-1, 1]) {
      const face = side * (deep / 2);
      function inlay(from, foot, to, head, thick, look) {
        solid.block([from, foot, Math.min(face, face + side * thick)], [to, head, Math.max(face, face + side * thick)], look);
      }
      inlay(-half + 0.1, 0.16, -half + wide * 0.44, tall - 0.12, 0.012, PAINTS.black);
      inlay(-half + 0.13, 0.2, -half + wide * 0.41, tall - 0.16, 0.018, PAINTS.greyPlain);
      const rows = solid.pieces(8, 5);
      for (let row = 0; row < rows; row += 1) {
        const foot = 0.2 + (row / rows) * (tall - 0.4);
        inlay(half - wide * 0.46, foot, half - 0.1, foot + 0.04, 0.012, PAINTS.black);
      }
    }
    if (hasTools) {
      canister(set, { x: -0.36, y: tall, z: 0.1, radius: 0.09, tall: 0.42, paint: PAINTS.brass });
      canister(set, { x: -0.12, y: tall, z: -0.12, radius: 0.09, tall: 0.42, paint: PAINTS.brass });
      canister(set, { x: 0.2, y: tall, z: 0.1, isLying: true, turn: 1.2, radius: 0.08, tall: 0.4, paint: PAINTS.brass });
      canister(set, { x: 0.46, y: tall, z: -0.14, radius: 0.07, tall: 0.22, paint: PAINTS.whitePlain });
    }
  });
}

// A white drum with a dark lid.
export function whiteDrum(set, { x, y = 0, z, radius = 0.42, tall = 0.95, paint = PAINTS.whitePlain }) {
  softShadow(set, x - radius, z - radius, x + radius, z + radius, y, 0.8);
  set.solid.lathe(x, z, [[radius, y, paint], [radius, y + tall * 0.3, PAINTS.greyPlain], [radius * 1.03, y + tall * 0.31, PAINTS.greyPlain], [radius * 1.03, y + tall * 0.38, paint], [radius, y + tall * 0.39, paint], [radius, y + tall * 0.94, paint], [radius * 0.9, y + tall, PAINTS.dark], [0, y + tall + 0.01, null]], 18);
}

// The tall white scanner: a thick back, an arm that bends out over a round plate, a
// round head under it, a frame of tubes, and light that falls from the head. Its
// mouth looks south.
export function bentScanner(set, { x, y = 0, z, turn = 0, tall = 2.6, light = PAINTS.yellowLamp, cone = null }) {
  placed(set, { at: [x, y, z], turn, scale: tall / 2.6 }, () => {
    const { solid } = set;
    softShadow(set, -1.3, -1.3, 1.3, 1.1, 0, 0.85);
    // The side of it as seen from the west: a C with round corners.
    const side = [[-1.5, 0], [1.2, 0], [1.3, 0.14], [1.24, 0.3], [-0.5, 0.36], [-0.72, 0.56], [-0.72, 1.62], [-0.5, 1.86], [1.2, 1.92], [1.46, 2.06], [1.5, 2.3], [1.36, 2.52], [1, 2.6], [-0.9, 2.6], [-1.3, 2.4], [-1.5, 2]];
    solid.push({ turn: -Math.PI / 2 });
    solid.prism(side, -0.95, 0.95, PAINTS.white, { sides: PAINTS.whitePlain });
    solid.pop();
    solid.lathe(0, 0.42, [[0.4, 1.7, PAINTS.black], [1.16, 1.74, PAINTS.black], [1.24, 1.84, PAINTS.whitePlain], [1.24, 2.34, PAINTS.whitePlain], [1.12, 2.5, PAINTS.whitePlain], [0.9, 2.62, PAINTS.whitePlain], [0, 2.63, null]], 26);
    solid.lathe(0, 0.42, [[0, 1.69, light], [0.5, 1.69, null]], 18, { isInside: true });
    solid.lathe(0, 0.42, [[1.2, 0, PAINTS.whitePlain], [1.2, 0.26, PAINTS.whitePlain], [1.08, 0.36, PAINTS.greyPlain], [0.72, 0.37, light], [0, 0.372, null]], 26);
    solid.block([-0.7, 0.5, -0.74], [0.7, 1.66, -0.68], PAINTS.machine, { skip: "z" });
    for (const edge of [-1, 1]) {
      solid.pipe([[edge * 1.02, 0.4, 0.9], [edge * 1.02, 1.56, 0.9], [edge * 1.02, 1.7, 0.76], [edge * 1.02, 1.7, -0.4], [edge * 1.02, 1.56, -0.54], [edge * 1.02, 0.6, -0.54], [edge * 1.02, 0.42, -0.4], [edge * 1.02, 0.42, 0.9]], 0.05, 7, PAINTS.darkPlain);
      solid.pipe([[edge * 0.96, 1, -0.54], [edge * 0.96, 1, 0.9]], 0.03, 6, PAINTS.steel);
      solid.block([Math.min(edge * 0.94, edge * 0.985), 0.6, -1.3], [Math.max(edge * 0.94, edge * 0.985), 1.9, -0.86], PAINTS.dark, { edge: 0.02 });
    }
    if (cone !== null) {
      set.marks.lathe(0, 0.42, [[0.92, 0.38, cone], [0.44, 1.69, null]], 18, { isRound: true });
    }
  });
}

// A crate as tall as a man: eight-sided, dark red, in a grey rim, with a flat door.
export function tallCase(set, { x, y = 0, z, turn = 0, tall = 2.05, wide = 1.8, deep = 1.5, paint = PAINTS.darkRed, rim = PAINTS.greyPlain }) {
  placed(set, { at: [x, y, z], turn }, () => {
    const { solid } = set;
    const half = wide / 2;
    const cut = 0.34;
    const outline = [[-half + cut, 0], [half - cut, 0], [half, cut], [half, tall - cut], [half - cut, tall], [-half + cut, tall], [-half, tall - cut], [-half, cut]];
    const inner = outline.map(([a, b]) => { return [a * 0.86, tall / 2 + (b - tall / 2) * 0.88]; });
    softShadow(set, -half, -deep / 2, half, deep / 2, 0, 0.9);
    solid.prism(outline, -deep / 2, deep / 2, rim, { sides: rim });
    for (const [from, to] of [[deep / 2, deep / 2 + 0.05], [-deep / 2 - 0.05, -deep / 2]]) {
      solid.prism(inner, from, to, paint, { sides: PAINTS.darkPlain });
    }
    const outer = outline.map(([a, b]) => { return [a * 1.035, tall / 2 + (b - tall / 2) * 1.03]; });
    solid.prism(outer, -0.12, 0.12, PAINTS.dark, { sides: PAINTS.darkPlain });
    wallMark(set, "star", [half * 0.4, tall * 0.26, deep / 2 + 0.056], 0.3, 0.3, INK.white);
    wallMark(set, "letters", [-half * 0.2, tall * 0.72, deep / 2 + 0.056], 0.8, 0.12, INK.white);
    solid.block([-0.3, tall * 0.44, deep / 2 + 0.04], [0.3, tall * 0.5, deep / 2 + 0.075], PAINTS.darkPlain, { skip: "z" });
  });
}

// What is left of one of the small machines that fought here: a round body on its
// side, bent plates and wires.
export function wreck(set, { x, y = 0, z, turn = 0, size = 0.42 }) {
  placed(set, { at: [x, y, z], turn, scale: size }, () => {
    const { solid } = set;
    softShadow(set, -1, -0.8, 1, 0.8, 0, 0.8, 0.5);
    solid.push({ at: [0, 0.5, 0], tip: 0.9, roll: 0.3 });
    solid.lathe(0, 0, [[0.2, -0.5, PAINTS.black], [0.8, -0.3, PAINTS.oldSteel], [0.95, 0, PAINTS.dark], [0.8, 0.3, PAINTS.black], [0.35, 0.5, PAINTS.oldSteel], [0, 0.52, null]], 12);
    solid.pop();
    solid.push({ at: [0.9, 0.1, 0.4], turn: 0.7, tip: 0.35 });
    solid.block([-0.6, -0.1, -0.3], [0.6, 0.06, 0.3], PAINTS.darkPlain, { edge: 0.05 });
    solid.pop();
    solid.push({ at: [-0.9, 0.12, -0.3], turn: -0.4, tip: -0.3 });
    solid.block([-0.5, -0.12, -0.24], [0.5, 0.05, 0.24], PAINTS.oldSteel, { edge: 0.05 });
    solid.pop();
    solid.pipe([[-0.3, 0.7, 0.3], [-0.9, 0.5, 0.8], [-1.5, 0.05, 0.9], [-1.9, 0.05, 0.5]], 0.05, 5, PAINTS.cable);
  });
}

// A flat piece of plate that came down, lying slanted on whatever is under it.
export function fallenPlate(set, { x, y = 0, z, turn = 0, tip = 0.1, roll = 0, wide = 2, deep = 1.3, paint = PAINTS.grey }) {
  set.solid.push({ at: [x, y, z], turn, tip, roll });
  set.solid.block([-wide / 2, 0, -deep / 2], [wide / 2, 0.07, deep / 2], paint, { edge: 0.015 });
  set.solid.pop();
}

// A chair on its side: a bent seat shell on a foot of five arms.
export function fallenChair(set, { x, y = 0, z, turn = 0, paint = PAINTS.orange }) {
  placed(set, { at: [x, y, z], turn, tip: 0 }, () => {
    const { solid } = set;
    softShadow(set, -0.6, -0.5, 0.6, 0.5, 0, 0.7);
    solid.push({ at: [0, 0.34, 0], roll: 1.35 });
    solid.skin(6, 8, (across, along) => {
      const angle = -0.5 + along * 2;
      const side = (across - 0.5) * 2;
      return [side * 0.34, 0.1 + (1 - Math.cos(Math.max(angle, 0))) * 0.42 + side * side * 0.07, 0.3 - Math.sin(angle) * 0.42 - Math.max(angle - 1.2, 0) * 0.1];
    }, paint, { isDouble: true });
    solid.pipe([[0, 0.08, 0.1], [0, -0.4, 0.1]], 0.04, 6, PAINTS.steel);
    for (let arm = 0; arm < 5; arm += 1) {
      const angle = (arm / 5) * FULL_TURN;
      solid.bar([0, -0.4, 0.1], [Math.cos(angle) * 0.34, -0.46, 0.1 + Math.sin(angle) * 0.34], 0.045, PAINTS.steel);
    }
    solid.pop();
  });
}
