// Explore: the round deck in the middle of the Morning Star's hall. Its eastern
// half is round and hangs free; in the west it runs on, as wide as it is, to the
// red room. It stands on a white stem with a dark cone for a foot.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { REGIONS } from "./atraks-pictures.js";
import { STAGE, WEST_EDGE, WING } from "./atraks-plan.js";
import { INK, floorMark, softShadow, wallMark } from "./atraks-things.js";
import { arc } from "./atraks-builder.js";

const CASE = paintOf("#0d0e11", { gloss: 0.5 });
const DECK = paintOf("#34383f", { gloss: 0.5, kind: "plates", metal: 0.25 });
const PLATE = paintOf("#2c2f36", { gloss: 0.62, kind: "plates", metal: 0.2 });
const SEAM = paintOf("#0b0c0f", { gloss: 0.4 });
const RING = paintOf("#c9ccd2", { gloss: 0.55 });
const HOLLOW = paintOf("#3c3f49", { gloss: 0.4, kind: "machine" });
const CONE = paintOf("#4b4a50", { gloss: 0.45, kind: "plates" });
const PALE_LAMP = paintOf("#eef0ff", { glow: 2.6 });
// Where the deck ends in the west, on the red floor.
const WEST = -WING.inner - 0.5;
const INNER = 9.4;

// The line `radius` from the middle: along the north side, round the east and
// back along the south side. Its outer side is on the left.
function lineAt(set, radius, west = WEST) {
  return [[WEST, -radius], ...arc(0, 0, radius, -Math.PI / 2, Math.PI / 2, set.solid.pieces(44, 20)), [west, radius]];
}

// The grey plates of the deck: fans in the round half, squares in the west.
function layPlates(set) {
  const { solid } = set;
  const { height } = STAGE;
  const level = height + 0.012;
  const fans = 10;
  for (let index = 0; index < fans; index += 1) {
    const from = -Math.PI / 2 + ((index + 0.06) / fans) * Math.PI;
    const to = -Math.PI / 2 + ((index + 0.94) / fans) * Math.PI;
    for (const [near, far] of [[4.1, 6.5], [6.8, 9.1], [9.9, 11.3]]) {
      const outer = arc(0, 0, far, from, to, 2);
      const inner = arc(0, 0, near, to, from, 2);
      solid.floor([...outer, ...inner], level, PLATE);
    }
  }
  for (let x = -16.9; x < -4; x += 3.1) {
    for (const [near, far] of [[-9.1, -6.5], [-6.2, -3.3], [-3, -0.15], [0.15, 3], [3.3, 6.2], [6.5, 9.1]]) {
      if (x < -5 || Math.abs(near + far) > 9.6) {
        solid.floor([[x, near], [x + 2.7, near], [x + 2.7, far], [x, far]], level, PLATE);
      }
    }
  }
  for (let x = -16.9; x < -1; x += 3.1) {
    for (const side of [-1, 1]) {
      solid.floor([[x, side * 9.95], [x + 2.7, side * 9.95], [x + 2.7, side * 11.3], [x, side * 11.3]], level, PLATE);
    }
  }
}

// A dark case on a dark foot with a board of lights on its south side.
function boardCase(set, x, z, turn) {
  const { solid } = set;
  const { height } = STAGE;
  solid.push({ at: [x, height, z], turn });
  solid.block([-1.3, 0, -0.95], [1.3, 0.6, 0.95], PAINTS.black, { edge: 0.12, skip: "y" });
  solid.block([-0.95, 0.6, -0.7], [0.95, 2.5, 0.6], CASE, { edge: 0.14, skip: "y" });
  solid.picture([0, 1.56, 0.612], [0.76, 0, 0], [0, 0.78, 0], PAINTS.screen, REGIONS.cabinet);
  solid.pop();
}

// Small broken things that lie about on the deck.
function strewPieces(set) {
  const { solid } = set;
  for (const [x, z, size, turn] of [[4.6, 5.4, 0.34, 0.4], [6.8, 3.4, 0.26, 1.1], [5.2, 8, 0.2, 0.2], [8.6, -4.4, 0.3, 0.8], [-2.4, 7.4, 0.22, 1.4], [2.2, -9.2, 0.3, 0.5]]) {
    solid.push({ at: [x, STAGE.height, z], turn, tip: 0.3 });
    solid.block([-size, -0.1, -size * 0.6], [size, size * 0.8, size * 0.6], PAINTS.black, { edge: size * 0.2 });
    solid.pop();
  }
}

// The low white dome in the middle, with slanted windows all round.
function buildDome(set) {
  const { solid } = set;
  const { height } = STAGE;
  solid.lathe(0, 0, [
    [3.6, height, RING], [3.5, height + 0.16, RING], [2.9, height + 0.2, PAINTS.whitePlain], [2.5, height + 0.3, PAINTS.whitePlain], [1.8, height + 1.1, PAINTS.dark], [1.72, height + 1.12, PAINTS.dark], [1.72, height + 1.26, PAINTS.darkRed], [1.4, height + 1.36, PAINTS.greyPlain], [0.9, height + 1.56, PAINTS.greyPlain], [0, height + 1.6, null],
  ], 44);
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2 + 0.2;
    solid.push({ at: [Math.cos(angle) * 2.16, height + 0.71, Math.sin(angle) * 2.16], turn: Math.PI / 2 - angle, tip: -0.72 });
    solid.block([-0.66, -0.36, -0.05], [0.66, 0.36, 0.03], PAINTS.black, { edge: 0.05 });
    solid.pop();
  }
}

// The white stem, the dark cone at its foot and the arms under the deck.
function buildStem(set) {
  const { solid } = set;
  const { radius, height, stem } = STAGE;
  solid.lathe(0, 0, [[stem, height - 1.7, PAINTS.whitePlain], [stem + 0.8, height - 1.4, PAINTS.steel], [stem + 2, height - 1.15, HOLLOW, 0.7], [radius - 0.9, height - 1, null, 0.4]], 48);
  solid.lathe(0, 0, [
    [4.5, 0, CONE, 0.6], [4.4, 0.26, CONE], [2.95, 2.05, PAINTS.greyPlain], [2.8, 2.2, PAINTS.whitePlain], [2.62, 2.26, PAINTS.whitePlain], [2.62, 2.46, PALE_LAMP], [2.62, 2.56, PAINTS.whitePlain], [stem + 0.1, 2.66, PAINTS.whitePlain], [stem + 0.1, 3.3, PAINTS.dark], [stem + 0.2, 3.34, PAINTS.dark], [stem + 0.2, 3.5, PAINTS.whitePlain], [stem, 3.54, PAINTS.whitePlain], [stem, 4, PAINTS.red], [stem, height - 1.7, null],
  ], 48);
  softShadow(set, -4.9, -4.9, 4.9, 4.9, 0, 0.75, 1.6);
  // The company's sign on the red band of the stem.
  for (const turn of [0.9, 0.9 + Math.PI / 2, 0.9 + Math.PI, 0.9 - Math.PI / 2]) {
    wallMark(set, "logo", [Math.sin(turn) * (stem + 0.03), 4.44, Math.cos(turn) * (stem + 0.03)], 0.9, 0.66, INK.white, turn);
  }
  // Flaps on the cone.
  for (let index = 0; index < 8; index += 1) {
    solid.push({ turn: (index / 8) * Math.PI * 2 + 0.3 });
    for (const aside of [-0.22, 0.22]) {
      solid.block([aside - 0.07, 0.8, 3.72], [aside + 0.07, 1.3, 4.05], PAINTS.dark, { skip: "zy" });
    }
    solid.pop();
  }
  // Under the part that runs west: the same dark belly, with beams.
  solid.floor([[WEST, -radius + 0.9], [0, -radius + 0.9], [0, radius - 0.9], [WEST, radius - 0.9]], height - 1, HOLLOW, { isCeiling: true, shade: 0.5 });
  for (const z of [-7.5, 0, 7.5]) {
    solid.block([-16.9, height - 1.6, z - 0.3], [-4.6, height - 1.02, z + 0.3], PAINTS.dark, { edge: 0.1, skip: "Y" });
  }
  // Struts from the stem out to the rim, and cables that hang between them.
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * Math.PI * 2 + 0.2;
    const across = Math.cos(angle);
    const along = Math.sin(angle);
    solid.bar([across * 3, height - 1.6, along * 3], [across * 7.4, height - 1.06, along * 7.4], 0.24, PAINTS.dark);
    solid.bar([across * 5, height - 1.12, along * 5], [across * (radius - 1.4), height - 1.12, along * (radius - 1.4)], 0.34, PAINTS.darkPlain);
    if (index % 2 === 0) {
      const next = angle + 0.62;
      solid.pipe([[across * 9.4, height - 1.05, along * 9.4], [Math.cos(angle + 0.2) * 9.2, height - 1.5, Math.sin(angle + 0.2) * 9.2], [Math.cos(angle + 0.42) * 9.2, height - 1.52, Math.sin(angle + 0.42) * 9.2], [Math.cos(next) * 9.4, height - 1.05, Math.sin(next) * 9.4]], 0.06, 6, PAINTS.black);
    }
  }
}

// A bracket with a hole, hung under the edge at [x, z], and a red lamp by it.
function hangBracket(set, x, z, turn, hasLamp) {
  const { solid } = set;
  const { height } = STAGE;
  solid.push({ at: [x, height, z], turn });
  solid.push({ turn: Math.PI / 2 });
  solid.prism([[0.3, -0.7], [2.6, -0.96], [2.2, -1.2], [1.1, -1.6], [0.7, -1.6]], -0.16, 0.16, PAINTS.darkPlain);
  solid.pop();
  if (hasLamp) {
    solid.block([-0.24, -0.42, -0.04], [0.24, -0.3, 0.05], PAINTS.redLamp, { skip: "z" });
  }
  solid.pop();
}

export function buildStage(set) {
  const { solid } = set;
  const { radius, height } = STAGE;
  solid.floor(lineAt(set, radius - 0.3), height, SEAM);
  // The rim, and the double white line along it.
  const join = WEST_EDGE[0][0];
  solid.sweep([[2, height - 1.05, HOLLOW, 0.4], [0.5, height - 0.8, PAINTS.dark, 0.7], [0, height - 0.66, PAINTS.darkPlain], [0, height - 0.2, PAINTS.steel], [0.08, height - 0.02, PAINTS.darkPlain], [0.34, height + 0.004, null]], lineAt(set, radius, join));
  for (const [from, to, paint] of [[0.5, 0.92, RING], [1.6, 1.7, RING]]) {
    solid.sweep([[from, height + 0.02, paint], [to, height + 0.02, null]], lineAt(set, radius));
  }
  solid.sweep([[radius - INNER - 0.25, height + 0.02, RING], [radius - INNER, height + 0.02, null]], lineAt(set, radius));
  layPlates(set);
  buildStem(set);
  buildDome(set);
  strewPieces(set);
  for (let index = 0; index < 9; index += 1) {
    const angle = -Math.PI / 2 + ((index + 0.5) / 9) * Math.PI;
    hangBracket(set, Math.cos(angle) * radius, Math.sin(angle) * radius, Math.PI / 2 - angle, index % 2 === 1);
  }
  for (const x of [-4, -9.4, -14.6]) {
    hangBracket(set, x, radius, 0, x === -9.4);
    hangBracket(set, x, -radius, Math.PI, false);
  }
  solid.block([0.4, height - 0.42, radius - 0.02], [0.88, height - 0.3, radius + 0.05], PAINTS.redLamp, { skip: "z" });
  for (const [x, z, turn] of [[-9.9, 3, 0.05], [-4.7, 3.6, -0.05], [-10.7, -6.3, 0.1], [-5.5, -8.1, -0.1]]) {
    boardCase(set, x, z, turn);
  }
  solid.floor([[-2.5, -2.4], [-2.5, 2.4], [-4, 1.6], [-4, -1.6]], height + 0.018, DECK);
  floorMark(set, "arrowSign", -13, 1.6, 2.6, 0.7, height + 0.014, INK.grey, 1.2);
  floorMark(set, "logo", 8, 0.8, 1.4, 1, height + 0.014, INK.grey, -0.7);
}
