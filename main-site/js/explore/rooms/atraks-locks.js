// Explore: the airlocks of the Morning Star. White cheeks that flare out to a
// round rim, a white lid that slopes down to the door with a red picture on it,
// and a dark door with a window like half a moon. Behind an open one lies a short
// chamber with a red stripe on its floor, and at its end the door out to space.
import { smoothLine } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { LOCK } from "./atraks-plan.js";
import { INK, doorPanel, floorMark, placed, softShadow, stripLamp, wallMark } from "./atraks-things.js";

const PALE_LAMP = paintOf("#fff0ee", { glow: 3 });
const WARM = paintOf("#d8cdc8", { gloss: 0.42, kind: "plates" });
const LEAF = paintOf("#4a4140", { gloss: 0.45, kind: "machine" });
const LEAF_RIM = paintOf("#6a5d5b", { gloss: 0.5 });
const PANE = paintOf("#584a4a", { gloss: 0.8 });
const SPACE = paintOf("#2f3e50", { gloss: 0.85, glow: 0.05 });
const STRIPE = paintOf("#dd4a1c", { gloss: 0.4, glow: 0.04 });
const CREAM = paintOf("#ddd0bd", { gloss: 0.42, kind: "plates" });
const CREAM_PLAIN = paintOf("#e4d9c8", { gloss: 0.45 });
const RECESS = paintOf("#a89a88", { gloss: 0.4, glow: 0.08 });

// Half the width of a lock at a height, at its rim and at the wall of its door:
// narrowest at the knee, wide at the foot.
const RIM = [[0, 3.1], [0.3, 2.7], [0.7, 2.5], [1.1, 2.44], [1.9, 2.52], [2.95, 2.68]];
const BACK = [[0, 2.35], [0.3, 2.12], [0.7, 2.02], [1.1, 2], [1.9, 2.01], [2.95, 2.04]];
const LINTEL = 2.95;
const WIDEST = 3.35;
// The chamber behind the door: half its width at a height.
const SIDE = [[0, 1.5], [1.05, 2.45], [1.9, 2.45], [2.95, 1.5]];

// The door itself, or, when it is open, only the edge of its upper half. `wide` is
// half the width of its upper window.
function buildLeaf(set, z, pane, isOpen, wide = 0.95) {
  const { solid } = set;
  const { half, height } = LOCK;
  const frame = [[-half, 0], [-half, height - 0.4], [-half + 0.4, height], [half - 0.4, height], [half, height - 0.4], [half, 0]].map(([x, y]) => { return [x, y, z + 0.1]; });
  solid.pipe(frame, 0.13, 8, LEAF_RIM);
  if (isOpen) {
    solid.block([-half, height - 0.34, z - 0.24], [half, height, z - 0.1], LEAF, { edge: 0.04 });
    return;
  }
  solid.block([-half, 0, z - 0.02], [half, height, z + 0.06], LEAF, { skip: "zyxX" });
  solid.block([-wide, 1.62, z + 0.05], [wide, 2.3, z + 0.075], pane, { edge: 0.02, skip: "z" });
  const moon = [];
  for (let step = 0; step <= 12; step += 1) {
    const angle = Math.PI + (step / 12) * Math.PI;
    moon.push([Math.cos(angle) * 0.98, 1.22 + Math.sin(angle) * 0.98]);
  }
  solid.prism(moon, z + 0.05, z + 0.075, pane);
  solid.pipe([...moon, moon[0]].map(([x, y]) => { return [x, y, z + 0.08]; }), 0.05, 6, LEAF_RIM);
  solid.pipe([[-wide, 1.62], [-wide, 2.3], [wide, 2.3], [wide, 1.62], [-wide, 1.62]].map(([x, y]) => { return [x, y, z + 0.08]; }), 0.05, 6, LEAF_RIM);
  solid.block([-0.09, 0.2, z + 0.06], [0.09, 1.3, z + 0.14], LEAF_RIM, { edge: 0.02, skip: "z" });
  solid.push({ at: [0, 1.42, z + 0.06], tip: Math.PI / 2 });
  solid.lathe(0, 0, [[0.34, 0, LEAF_RIM], [0.34, 0.1, LEAF_RIM], [0.26, 0.14, LEAF], [0.1, 0.12, LEAF], [0, 0.16, null]], 22);
  solid.pop();
  for (const [x, y] of [[1.16, 0.7], [1.16, 0.82], [1.16, 0.94], [1.22, 1.06], [1.22, 1.18]]) {
    solid.block([x - 0.03, y - 0.03, z + 0.05], [x + 0.03, y + 0.03, z + 0.08], PAINTS.orange, { skip: "z" });
  }
}

// What the two chambers are painted with: the way out to the jumping puzzle is lit and
// cream, the low one is nearly dark.
const LIT_LOOK = { shell: CREAM, plain: CREAM_PLAIN, recess: RECESS, lamp: PALE_LAMP, stripe: STRIPE };
const DIM_LOOK = {
  shell: paintOf("#4d3f38", { gloss: 0.4, kind: "plates" }), plain: paintOf("#5b4b42", { gloss: 0.42 }), recess: paintOf("#33201c", { gloss: 0.4 }),
  lamp: paintOf("#ff8a70", { glow: 0.5 }), stripe: paintOf("#8c2c14", { gloss: 0.4 }),
};

// The chamber between the inner and the outer door.
function buildChamber(set, look) {
  const { solid } = set;
  const { half, height, chamber, deep, wall } = LOCK;
  const near = -deep - wall;
  const far = near - chamber;
  // Through the wall.
  solid.plate([[half, 0, near], [half, 0, -deep], [half, height, -deep], [half, height, near]], LEAF);
  solid.plate([[-half, 0, -deep], [-half, 0, near], [-half, height, near], [-half, height, -deep]], LEAF);
  solid.plate([[-half, height, near], [half, height, near], [half, height, -deep], [-half, height, -deep]], LEAF);
  solid.plate([[-half, 0, -deep], [half, 0, -deep], [half, 0, near], [-half, 0, near]], PAINTS.grate);
  // Floor and ceiling run on a little behind the slanted walls, so that no light
  // comes through the joints.
  solid.floor([[-1.58, far], [1.58, far], [1.58, near], [-1.58, near]], 0, look.shell);
  solid.floor([[-0.6, far + 1], [0.6, far + 1], [0.6, near], [-0.6, near]], 0.014, look.stripe);
  for (const x of [-0.72, 0.68]) {
    solid.block([x, 0, far + 1], [x + 0.04, 0.012, near], PAINTS.darkPlain, { skip: "yzZ" });
  }
  floorMark(set, "holes", 0, near - 1.2, 1, 0.3, 0.014, INK.black);
  floorMark(set, "holes", 0, far + 2, 1, 0.3, 0.014, INK.black);
  floorMark(set, "letters", 1.06, near - 2.6, 1.6, 0.16, 0, INK.black, Math.PI / 2);
  floorMark(set, "stripes", -1.08, near - 4.6, 0.5, 0.9, 0, INK.grey);
  solid.floor([[-1.58, far], [1.58, far], [1.58, near], [-1.58, near]], LINTEL, look.shell, { isCeiling: true });
  for (const isMirrored of [false, true]) {
    solid.push({ isMirrored });
    [look.shell, look.recess, look.shell].forEach((paint, index) => {
      const [low, wide] = SIDE[index];
      const [high, narrow] = SIDE[index + 1];
      // A little longer than the chamber, so that no light shows in the corner.
      solid.plate([[wide, low, far - 0.03], [wide, low, near + 0.03], [narrow, high, near + 0.03], [narrow, high, far - 0.03]], paint);
      // The wall round the inner door, as seen from inside, and the outer one.
      const top = Math.min(high, height);
      const atTop = narrow + ((wide - narrow) * (high - top)) / (high - low);
      solid.plate([[wide, low, near], [half, low, near], [half, top, near], [atTop, top, near]], LEAF);
      solid.plate([[0, low, far], [wide, low, far], [narrow, high, far], [0, high, far]], LEAF);
    });
    solid.block([2.36, 1.22, (near + far) / 2 - 0.3], [2.44, 1.6, (near + far) / 2 + 0.3], look.lamp, { skip: "X" });
    solid.block([2.3, 1.12, (near + far) / 2 - 0.42], [2.45, 1.7, (near + far) / 2 + 0.42], PAINTS.darkPlain, { skip: "xX" });
    solid.pop();
  }
  // Over the door, as wide at its foot as the slanted walls are there.
  const [low, wide] = SIDE[2];
  const [high, narrow] = SIDE[3];
  const atHead = narrow + ((wide - narrow) * (high - height)) / (high - low);
  solid.plate([[atHead, height, near], [-atHead, height, near], [-narrow, LINTEL, near], [narrow, LINTEL, near]], LEAF);
  // A second skin just behind that wall, so that no light comes through its joints.
  const behind = near + 0.02;
  solid.plate([[2.1, height + 0.02, behind], [-2.1, height + 0.02, behind], [-1.6, LINTEL + 0.02, behind], [1.6, LINTEL + 0.02, behind]], LEAF);
  for (const [from, to] of [[half + 0.02, 2.3], [-2.3, -half - 0.02]]) {
    solid.plate([[to, 0.9, behind], [from, 0.9, behind], [from, height + 0.1, behind], [to, height + 0.1, behind]], LEAF);
  }
  // One thick smooth ring with round corners, and between it and the doors slanted
  // ribs in the recesses, each with a line of light behind it.
  const steps = solid.pieces(8, 5);
  const ring = smoothLine([[-1.3, 0, 0], [-1.72, 0.4, 0], [-2.14, 0.94, 0], [-2.26, 1.46, 0], [-2.12, 2, 0], [-1.72, 2.46, 0], [-1.2, 2.7, 0], [0, 2.76, 0], [1.2, 2.7, 0], [1.72, 2.46, 0], [2.12, 2, 0], [2.26, 1.46, 0], [2.14, 0.94, 0], [1.72, 0.4, 0], [1.3, 0, 0]], Math.ceil(steps / 2));
  const middle = (near + far) / 2 + 0.6;
  for (const aside of [-0.16, 0.16]) {
    solid.pipe(ring.map(([x, y]) => { return [x, y, middle + aside]; }), 0.24, 10, look.plain);
  }
  for (const side of [-1, 1]) {
    for (const z of [near - 0.9, near - 1.9, far + 2.2, far + 1.2]) {
      solid.bar([side * 2.4, 1.02, z], [side * 2.4, 1.94, z - 0.4], 0.16, look.plain);
      solid.bar([side * 2.41, 1.08, z - 0.2], [side * 2.41, 1.88, z - 0.6], 0.05, look.lamp);
    }
  }
  // Red cables on the right of the outer door.
  for (let cable = 0; cable < 5; cable += 1) {
    const x = 1.5 + cable * 0.075;
    solid.pipe([[x, 0.02, far + 0.1], [x + 0.06, 0.7, far + 0.12], [x + 0.2, 1.3, far + 0.14 + cable * 0.01], [x - 0.02, 1.9, far + 0.12], [x - 0.24, 2.5, far + 0.1]], 0.026, 5, PAINTS.redCable);
  }
  stripLamp(set, [-0.6, LINTEL - 0.1, near - 1.6], [0.6, LINTEL - 0.1, near - 1.6], 0.2, look.lamp, PAINTS.dark);
  stripLamp(set, [-0.6, LINTEL - 0.1, far + 1.6], [0.6, LINTEL - 0.1, far + 1.6], 0.2, look.lamp, PAINTS.dark);
  solid.floor([[-1.3, far + 0.06], [1.3, far + 0.06], [1.3, far + 1], [-1.3, far + 1]], 0.026, PAINTS.grate);
  buildLeaf(set, far + 0.02, SPACE, false, 1.16);
}

// An airlock in a wall. `at` is the middle of its foot on the line of the wall,
// `turn` 0 looks south. `top` is the height of its lid at the rim, and lineAt(y)
// tells how far the wall stands before that line at a height.
export function buildLock(set, { at, turn, top, lineAt, floor, isOpen = false, isDim = false }) {
  const { solid, marks } = set;
  const { deep } = LOCK;
  const rows = [0, 0.3, 0.7, 1.1, 1.9, LINTEL, top];
  const rim = [...RIM, [top, 2.68 + (top - LINTEL) * 0.12]];
  const back = [...BACK, [top, 2.04 + (top - LINTEL) * 0.12]];
  const out = 0.2;
  const lid = lineAt(top) + out;
  function depthAt(height) {
    if (height <= LINTEL) {
      return -deep;
    }
    return -deep + ((height - LINTEL) / (top - LINTEL)) * (deep + lid);
  }
  placed(set, { at, turn }, () => {
    for (const isMirrored of [false, true]) {
      solid.push({ isMirrored });
      const edge = rows.map((height, index) => { return [rim[index][1], height, lineAt(height) + out]; });
      const inner = rows.map((height, index) => { return [back[index][1], height, depthAt(height)]; });
      // At its top a cheek ends in the lid.
      inner[rows.length - 1] = edge[rows.length - 1];
      for (let row = 0; row < rows.length - 1; row += 1) {
        solid.plate([inner[row], edge[row], edge[row + 1], inner[row + 1]], WARM);
        solid.plate([edge[row], [WIDEST, rows[row], lineAt(rows[row])], [WIDEST, rows[row + 1], lineAt(rows[row + 1])], edge[row + 1]], PAINTS.whitePlain);
      }
      solid.pipe(edge, 0.11, 8, PAINTS.whitePlain);
      // Machinery beside the door.
      solid.block([1.62, 0.3, -deep], [1.94, 2.5, -deep + 0.12], PAINTS.darkPlain, { edge: 0.04, skip: "z" });
      if (!isOpen) {
        solid.plate([[0, 0, -deep], [2.36, 0, -deep], [2.04, LINTEL, -deep], [0, LINTEL, -deep]], LEAF);
      } else {
        solid.plate([[LOCK.half, 0, -deep], [2.36, 0, -deep], [2.04, LINTEL, -deep], [LOCK.half, LINTEL, -deep]], LEAF);
        solid.plate([[0, LOCK.height, -deep], [LOCK.half, LOCK.height, -deep], [LOCK.half, LINTEL, -deep], [0, LINTEL, -deep]], LEAF);
      }
      solid.pop();
    }
    // The lid and its picture.
    const wide = rim[rows.length - 1][1];
    solid.plate([[-2.04, LINTEL, -deep], [2.04, LINTEL, -deep], [wide, top, lid], [-wide, top, lid]], WARM);
    function onLid(across, share) {
      return [across * (2.04 + (wide - 2.04) * share), LINTEL + (top - LINTEL) * share - 0.012, -deep + (deep + lid) * share + 0.016];
    }
    marks.plate([onLid(-0.92, 0.2), onLid(0.92, 0.2), onLid(0.92, 0.94), onLid(-0.92, 0.94)], INK.red, { picture: REGIONS.doorMural });
    solid.bar([-wide, top + 0.02, lid], [wide, top + 0.02, lid], 0.22, PAINTS.whitePlain);
    solid.plate([[-WIDEST, top, lineAt(top)], [WIDEST, top, lineAt(top)], [wide, top + 0.12, lid], [-wide, top + 0.12, lid]], PAINTS.whitePlain);
    stripLamp(set, [-0.8, LINTEL + 0.02, -deep + 0.3], [0.8, LINTEL + 0.02, -deep + 0.3], 0.2, PALE_LAMP, PAINTS.dark);
    for (const x of [-0.42, 0.42]) {
      solid.block([x - 0.16, 2.68, -deep], [x + 0.16, 2.8, -deep + 0.1], PALE_LAMP, { skip: "z" });
    }
    doorPanel(set, { x: -1.78, y: 1.42, z: -deep + 0.13 });
    solid.floor([[-3.1, 0], [-2.36, -deep], [2.36, -deep], [3.1, 0]], 0, floor);
    solid.floor([[-1.5, -deep + 0.03], [1.5, -deep + 0.03], [1.9, -deep + 0.5], [1.9, -deep + 1.2], [1.6, -deep + 1.5], [-1.6, -deep + 1.5], [-1.9, -deep + 1.2], [-1.9, -deep + 0.5]], 0.018, PAINTS.grate);
    softShadow(set, -2.2, -deep, 2.2, -deep + 0.6, 0, 0.5);
    buildLeaf(set, -deep, PANE, isOpen);
    if (isOpen) {
      let look = LIT_LOOK;
      if (isDim) {
        look = DIM_LOOK;
      }
      buildChamber(set, look);
    }
  });
}

// White plates with black signs on a dark wall, `at` the middle of its foot.
export function signWall(set, { at, turn, isMirrored = false }) {
  const { solid } = set;
  placed(set, { at, turn, isMirrored }, () => {
    const plates = [
      [[-2.3, 0.1], [-0.75, 0.1], [-0.75, 1.1], [-1.3, 1.7], [-1.3, 2.2], [-0.9, 2.7], [-0.9, 3.7], [-1.4, 4.3], [-2.3, 4.3]],
      [[2.3, 0.1], [2.3, 4.3], [1.1, 4.3], [0.7, 3.8], [0.7, 2.9], [1.15, 2.3], [1.15, 1.8], [0.75, 1.3], [0.75, 0.1]],
      [[-0.5, 1.5], [0.4, 1.5], [0.85, 2.05], [0.4, 2.65], [-0.5, 2.65], [-1, 2.05]],
      [[-0.55, 3.1], [0.35, 3.1], [0.35, 4.1], [0.1, 4.35], [-0.55, 4.35]],
    ];
    for (const outline of plates) {
      solid.prism(outline, 0, 0.07, PAINTS.whitePlain);
    }
    // Three stripes that rise and bend outward.
    for (const step of [0, 1, 2]) {
      const x = -0.36 + step * 0.26;
      solid.bar([x, 0.1, 0.03], [x, 0.7 + step * 0.05, 0.03], 0.11, PAINTS.whitePlain);
      solid.bar([x, 0.68 + step * 0.05, 0.03], [x + 0.34, 1.24, 0.03], 0.11, PAINTS.whitePlain);
    }
    wallMark(set, "letters", [-1.6, 3.85, 0.078], 1, 0.17, INK.black);
    wallMark(set, "letters", [1.7, 3.5, 0.078], 0.9, 0.15, INK.black);
    wallMark(set, "logo", [1.6, 1, 0.078], 0.9, 0.66, INK.black);
    wallMark(set, "arrowSign", [-1.6, 0.8, 0.078], 1.1, 0.28, INK.black);
  });
}
