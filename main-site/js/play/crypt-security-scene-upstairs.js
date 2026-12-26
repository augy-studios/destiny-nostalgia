// Crypt Security: the hall upstairs, the light room and the dark room either side of the six fuse
// tubes (see crypt-security-scene.js). Modelled on the raid's room from pictures: the domed roof
// with its ladder ribs, the long teal beam, slanted windows, white doors, raised decks with glowing
// rims, server columns, glowing columns over glass floors, and the clutter people left behind.

import { pick, roundRing } from "./crypt-security-scene-kit.js";
import { shadowBlock, shadowPost } from "./crypt-security-scene-light.js";
import { makeRandom } from "./crypt-security-scene-paint.js";
import {
  BEAM_BOTTOM, BEAM_TOP, COLUMNS, DARK_DECK, DARK_DECKS, DOME_BOTTOM, DOME_RING, DOME_TOP, DOOR_BLOCK, DOORWAYS, FUSES, groundAt,
  isInside, LEDGE_BOTTOM, openingCorners, outlinePoints, RED_PANELS, SUNKEN_EDGE, SUNKEN_FLOOR, shareAtGround, TERMINALS, WALL_LINE, WALL_WHITE, wellCorners, windowCorners, WINDOW_REACH,
} from "./crypt-security-scene-plan.js";
import { addBooth, addDashColumn, addFlange, addGlowColumn, addHose, addShaft, addTube, SLOTS } from "./crypt-security-scene-things.js";

const QUARTER = Math.PI / 2;
const WHITE = "#e4e8e8";
const TEAL = "#1fa0ae";
const TEAL_DARK = "#2a5a58";
const BROWN = "#5b4a40";
const BLACK = "#1b1b1f";
// Where the dome is glass, as an angle round from the east by the south; the rest is hull.
const GLASS_FROM = 0.32;
const GLASS_TO = 2.86;
const RIBS = 22;

/* ---- Light ---- */

// Lamps of the hall: the dome over the light room, pink and violet wall lamps, the glowing
// columns and dashes, and the doors. Explore has the crates in other places.
export function upstairsLight(crates = CRATES) {
  const lamps = [
    { at: [17, 15, -13], colour: [0.98, 1.75, 1.95], reach: 30, only: 1 },
    { at: [9, 14.5, 7], colour: [0.1, 0.17, 0.2], reach: 22, only: 1 },
    { at: [3.4, 7.6, -17], colour: [0.3, 0.7, 0.8], reach: 12, only: 1 },
    // What comes over the wall into the dark room.
    { at: [7, 15, -13], colour: [0.2, 0.42, 0.48], reach: 26 },
    // The dark dome's own dim sky.
    { at: [-15, 14, 9], colour: [0.075, 0.065, 0.1], reach: 26, only: -1 },
  ];
  for (const [x, z] of [[24, -14], [24.2, -7], [24.2, 0], [23.4, 7], [20, 14.4], [14, 19]]) {
    lamps.push({ at: [x * 0.9, 4.9, z * 0.9], colour: [5.6, 1.7, 1.2], reach: 5.6, only: 1, down: true });
  }
  for (const [x, z] of [[-24, -12], [-24.2, -2], [-23.6, 7], [-19, 15.4], [-12, 19.6]]) {
    lamps.push({ at: [x * 0.955, 4.7, z * 0.955], colour: [0.78, 0.47, 0.95], reach: 4.6, only: -1, down: true });
  }
  for (const [x, z, floor] of COLUMNS[2]) {
    lamps.push({ at: [x, floor + 1.9, z], colour: [0.3, 0.52, 0.62], reach: 3, only: 1 });
  }
  for (const [x, z, floor] of COLUMNS[1]) {
    for (const side of [-1, 1]) {
      lamps.push({ at: [x, floor + 1.9, z + side * 1.2], colour: [0.15, 0.18, 0.32], reach: 2.4, only: -1 });
    }
  }
  for (const [x, z] of DOORWAYS) {
    lamps.push({ at: [x + 1.1, 3.1, z], colour: [0.9, 0.95, 1], reach: 2.4, only: 1 });
    lamps.push({ at: [x - 1.1, 3.1, z], colour: [0.75, 0.6, 0.6], reach: 2.6, only: -1 });
  }
  lamps.push({ at: [-4.4, 3.8, 19.7], colour: [0.9, 0.75, 0.85], reach: 3, only: -1 });
  lamps.push({ at: [4.4, 3.8, 19.7], colour: [1, 1, 1.05], reach: 3, only: 1 });

  const shadows = [
    shadowBlock(-1.6, -14.9, 0.9, 15, -2, BEAM_TOP, 0),
    shadowBlock(-0.8, -5.25, 0.9, 4.7, -2, BEAM_TOP, 0.356),
    shadowBlock(0, 6.3, 0.9, 18.8, -2, BEAM_TOP, 0),
    shadowBlock(0, 19, 7.4, 6.6, -2, 6, 0),
  ];
  for (const [x, z] of FUSES) {
    shadows.push(shadowPost(x, z, 1.55, 0, 8.5));
  }
  for (const [x, z, floor] of COLUMNS[2]) {
    shadows.push(shadowPost(x, z, 0.85, floor, floor + 3.4));
  }
  for (const [x, z, floor] of COLUMNS[1]) {
    shadows.push(shadowBlock(x, z, 1.5, 1.5, floor, floor + 3.6, 0));
  }
  for (const terminal of TERMINALS.slice(1)) {
    shadows.push(shadowPost(terminal.x, terminal.z, 1.15, 2.2, 2.75));
  }
  for (const crate of crates) {
    shadows.push(shadowBlock(crate[0], crate[2], crate[4], crate[5], crate[1], crate[1] + crate[6], crate[3]));
  }
  // The soft light from everywhere: cyan from above in the east, near black brown in the west.
  function skyAt(x, y, z, normalY) {
    const up = 0.62 + 0.38 * normalY;
    if (x > -0.8) {
      let sunk = 1;
      if (y < -0.2) {
        sunk = 0.62;
      }
      return [0.022 * up * sunk, 0.042 * up * sunk, 0.05 * up * sunk];
    }
    return [0.06 * up, 0.037 * up, 0.032 * up];
  }
  return { lamps, shadows, skyAt };
}

// Rounded crates: x, floor, z, turn, width, depth, height.
const CRATES = [
  [5.2, 0, -16.6, 0.5, 1.7, 1.2, 1.35], [9.3, 0, -17.5, -0.2, 1.9, 1.3, 1.6], [15.6, 0, -20.7, 0.9, 1.9, 1.4, 1.8], [17.5, SUNKEN_FLOOR, -1.2, 0.3, 1.5, 1.1, 1.1],
  [22.6, 0, 9.4, 0.8, 1.6, 1.1, 1.3], [12.4, SUNKEN_FLOOR, -17.6, 0.2, 1.5, 1.1, 0.7],
  [-21.6, 0, -1.6, 0.2, 1.7, 1.2, 1.3], [-6.8, 0, 13.6, 0.9, 1.5, 1.1, 1.2], [-3.4, 0, -20.4, 0.2, 1.6, 1.1, 1.3],
];

/* ---- The shell: ground, outer wall, ledge, dome ---- */

export function halves() {
  const all = outlinePoints(0, 14);
  const east = all.filter((point) => {
    return point[0] > 0;
  });
  const west = all.filter((point) => {
    return point[0] < 0;
  });
  return {
    all,
    east: [...east, [0, 22.35], [0, -3.1], [-1.6, -7.4], [-1.6, -22.35]],
    west: [[0, 22.35], ...west, [-1.6, -22.35], [-1.6, -7.4], [0, -3.1]],
  };
}

// `wayDown` is WAY_DOWN in Explore, where stairs go through the floor, and null in the game.
function addGround(model, outline, wayDown) {
  let { east, west } = outline;
  if (wayDown !== null) {
    // The opening for the stairs lies on the line where the two floors meet.
    const [first, second, ...others] = east.slice(-4);
    east = [...east.slice(0, -4), first, ...openingCorners(1, wayDown.hallOpening), second, ...others];
    west = [...west, ...openingCorners(-1, wayDown.hallOpening).reverse()];
  }
  function holesOf(place, wanted) {
    const holes = [];
    COLUMNS[place].forEach((column, index) => {
      if (wanted(column)) {
        holes.push(wellCorners(place, index, 0));
      }
    });
    return holes;
  }
  // The dark room's floor runs under its decks, where the shafts are already wider.
  const darkHoles = COLUMNS[1].map((column, index) => {
    return wellCorners(1, index, shareAtGround(column[2]));
  });
  model.use({ map: "floor", mode: "ground", colour: "#dcf0f5", metres: 8 });
  model.plate(east, 0, { holes: [SUNKEN_EDGE, ...holesOf(2, (column) => { return column[2] === 0; })] });
  model.use({ map: "floor", mode: "ground", colour: "#3f6672", metres: 8 });
  model.plate(SUNKEN_EDGE, SUNKEN_FLOOR, { holes: holesOf(2, (column) => { return column[2] < 0; }) });
  model.use({ map: "floor", mode: "ground", colour: "#7d6666", metres: 8 });
  model.plate(west, 0, { holes: darkHoles });
  model.use({ map: "floor", mode: "ground", colour: "#957d82", metres: 8 });
  for (const deck of DARK_DECKS) {
    model.plate(deck, DARK_DECK, { holes: holesOf(1, (column) => { return column[2] > 0 && isInside(deck, column[0], column[1]); }) });
  }
}

// The white lip and the hollow wall round the light room's sunken floor, with slatted ramps.
function addSunkenEdge(model) {
  model.use({ map: "metal", colour: "#dfe6e8" });
  model.sweep(SUNKEN_EDGE, [[0.2, -0.24], [0.25, -0.17], [0.26, -0.09], [0.22, -0.025], [0.14, 0], [0, 0.004]], { isClosed: true, largest: 1.6 });
  model.use({ map: "metal", colour: "#5d7f88" });
  model.sweep(SUNKEN_EDGE, [[0.3, SUNKEN_FLOOR], [0.1, SUNKEN_FLOOR + 0.16], [0.02, -1], [0.05, -0.5], [0.2, -0.24]], { isClosed: true, largest: 1.6 });
  model.use({ map: "metal", colour: "#26343a" });
  model.sweep(SUNKEN_EDGE, [[0.2, SUNKEN_FLOOR + 0.02], [0.36, SUNKEN_FLOOR + 0.02], [0.36, SUNKEN_FLOOR + 0.1]], { isClosed: true, largest: 3 });
  addRamp(model, 4.7, 0, -12.1, QUARTER, 4.2, 2.9, -SUNKEN_FLOOR, "#9fb4ba");
  addRamp(model, 17.9, 0, -3.5, Math.PI, 5.4, 2.9, -SUNKEN_FLOOR, "#9fb4ba");
  // From the fuses' side, as on both maps of the raid. On the far side it would cut through a column.
  addRamp(model, 6.3, 0, 5.8, QUARTER, 3.4, 2.6, -SUNKEN_FLOOR, "#9fb4ba");
}

// Slats going down to the front (+z of its turn), between two cheeks. x, y, z is the top edge.
export function addRamp(model, x, y, z, turn, width, reach, drop, colour) {
  model.at(x, y, z, turn);
  const steps = 9;
  model.use({ map: "metal", colour });
  for (let index = 0; index < steps; index += 1) {
    const front = (index / steps) * reach;
    const top = -(index / steps) * drop;
    model.block(0, top - 0.09, front + reach / steps / 2, width, 0.07, (reach / steps) * 0.86, { bevel: 0.015 });
  }
  model.use({ map: "plain", colour: "#0c1114" });
  model.quad([-width / 2, -drop - 0.12, reach], [width / 2, -drop - 0.12, reach], [width / 2, -0.12, 0], [-width / 2, -0.12, 0]);
  model.use({ map: "metal", colour: "#6a7f86" });
  for (const side of [-1, 1]) {
    const edge = (side * width) / 2;
    model.bar([edge, -0.02, -0.1], [edge, -drop + 0.02, reach + 0.05], 0.14, 0.34);
  }
  model.at(0, 0, 0);
}

// The outer wall that bulges out, its thin teal line, the black joints, and the heavy ledge.
function addOuterWall(model, outline) {
  const skin = [];
  for (let index = 0; index <= 8; index += 1) {
    const share = index / 8;
    skin.push([0.15 + Math.sin(share * Math.PI) * -0.75 + share * share * 0.9, share * LEDGE_BOTTOM]);
  }
  for (const [part, tone, line, ledge] of [["east", "#cfc9c9", "#2b8d90", "#57686a"], ["west", "#8d8389", "#214f50", "#2f2a2c"]]) {
    const path = outline.all.filter((point) => {
      return (part === "east") === (point[0] > 0);
    });
    if (part === "east") {
      path.unshift([-1.6, -22.35]);
      path.push([0, 22.35]);
    } else {
      path.unshift([0, 22.35]);
      path.push([-1.6, -22.35]);
    }
    model.use({ map: "metal", colour: tone });
    model.sweep(path, skin, { largest: 1.5 });
    model.use({ map: "plain", colour: line });
    model.sweep(path, [[-0.42, 2.3], [-0.3, 2.32], [-0.3, 2.46], [-0.42, 2.48]], { largest: 3 });
    model.use({ map: "metal", colour: "#4a4a4d" });
    model.sweep(path, [[0.3, 0], [0.34, 0.24], [0.1, 0.3], [-0.2, 0.32]], { largest: 3 });
    model.use({ map: "metal", colour: ledge });
    model.sweep(path, [[0.2, LEDGE_BOTTOM - 0.1], [1.3, LEDGE_BOTTOM - 0.05], [2.1, 5.35], [2.5, 5.6], [2.62, 5.95], [2.5, 6.35], [2.05, DOME_BOTTOM], [0.6, DOME_BOTTOM + 0.1]], { largest: 1.6 });
  }
  // Joints in the wall, and the lamps under the ledge.
  const places = outlinePoints(-0.3, 12);
  places.forEach((place, index) => {
    const next = places[(index + 1) % places.length];
    const angle = Math.atan2(-(place[0] + next[0]), -(place[1] + next[1]));
    const middleX = (place[0] + next[0]) / 2;
    const middleZ = (place[1] + next[1]) / 2;
    const length = Math.hypot(next[0] - place[0], next[1] - place[1]);
    if (length < 1) {
      return;
    }
    model.at(middleX, 0, middleZ, Math.atan2(-(next[1] - place[1]), next[0] - place[0]) + Math.PI);
    model.use({ map: "plain", colour: "#26262a" });
    model.quad([-0.02, 0.4, 0.33], [0.02, 0.4, 0.33], [0.02, 2.2, 0.05], [-0.02, 2.2, 0.05]);
    if (index % 2 === 0) {
      let colour = "#ffc9b4";
      let glow = 3.2;
      if (middleX < 0) {
        colour = "#b9a4ff";
        glow = 1.9;
      }
      model.at(middleX * 0.955, LEDGE_BOTTOM - 0.13, middleZ * 0.955, angle);
      model.use({ map: "plain", colour, glow });
      model.block(0, 0, 0, 1.2, 0.06, 0.14, { corner: 0.05 });
      model.use({ map: "plain", colour: "#2a2a2e" });
      model.block(0, 0.05, 0, 1.4, 0.12, 0.26, { corner: 0.06 });
      model.at(0, 0, 0);
      model.halo(middleX * 0.95, LEDGE_BOTTOM - 0.2, middleZ * 0.95, 2.4, colour, pick(middleX < 0, 0.14, 0.3), { wide: 1.8 });
    }
    model.at(0, 0, 0);
  });
}

// How far the edge of the hall lies from the middle at an angle.
function reachAt(angle) {
  let near = 10;
  let far = 40;
  const corners = outlinePoints(1.1, 14);
  for (let step = 0; step < 18; step += 1) {
    const middle = (near + far) / 2;
    if (isInside(corners, Math.cos(angle) * middle, Math.sin(angle) * middle)) {
      near = middle;
    } else {
      far = middle;
    }
  }
  return near;
}

// A place on the dome: how far round and how far up, pushed inwards by `inset`.
function domeAt(angle, share, inset, reach) {
  const radius = reach + (DOME_RING - reach) * Math.pow(share, 1.12) - inset;
  const height = DOME_BOTTOM + (DOME_TOP - DOME_BOTTOM) * Math.pow(share, 0.88) - inset * 0.7;
  return [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
}

export function addDome(model) {
  const random = makeRandom(77);
  const step = (Math.PI * 2) / RIBS;
  const reaches = [];
  for (let index = 0; index <= RIBS * 4; index += 1) {
    reaches.push(reachAt((index * step) / 4));
  }
  for (let index = 0; index < RIBS; index += 1) {
    const from = index * step;
    const middle = from + step / 2;
    const isGlass = middle > GLASS_FROM && middle < GLASS_TO;
    const isEast = Math.cos(middle) > 0;
    // One panel of glass or hull between two ribs.
    function panel(settings, inset, uvAt) {
      model.use(settings);
      model.net(6, 4, (row, column) => {
        const angle = from + (step * column) / 4;
        // The foot follows the edge of the hall, so it meets the ledge in the corners too.
        const point = domeAt(angle, row / 6, inset, reaches[index * 4 + column]);
        return { point, normal: [-Math.cos(angle) * 0.7, -0.7, -Math.sin(angle) * 0.7], uv: uvAt(angle, row / 6) };
      }, false);
    }
    function overAll(angle, share) {
      return [angle / Math.PI, share];
    }
    if (isGlass) {
      let sky = { map: "mountains", colour: "#000000", glow: 0.2, slot: 46 };
      let dirt = { map: "pane", mode: "blend", colour: "#6b6068", alpha: 0.95 };
      if (isEast) {
        sky = { map: "mountains", colour: "#000000", glow: 0.42, slot: 47 };
        dirt = { map: "pane", mode: "blend", colour: "#7fb0ba", alpha: 0.9 };
      }
      panel(sky, 0, overAll);
      panel(dirt, 0.1, (angle, share) => {
        return [(angle - from) / step, share];
      });
    } else {
      let hull = "#b9b3b4";
      if (!isEast) {
        hull = "#8a5842";
      }
      panel({ map: "metal", colour: hull }, 0, (angle, share) => {
        // The dark side's plates are twice as big.
        return [angle * pick(isEast, 4, 1.9), share * pick(isEast, 2.6, 1.2)];
      });
      // Small windows high in the hull, bright over the light room and dark elsewhere.
      if (index % 2 === 0 || index === 17) {
        addHullWindow(model, middle, pick(isEast, 0.34, 0.2) + random() * 0.12, reaches[index * 4 + 2], isEast);
      }
    }
    // Ladder beams only between glass; the hull has thin joints.
    if (from > GLASS_FROM - 0.2 && from < GLASS_TO + 0.2) {
      addRib(model, from, reaches[index * 4], isEast);
    } else if (isEast || index % 2 === 0) {
      model.use({ map: "plain", colour: "#2b2628" });
      for (let part = 0; part < 5; part += 1) {
        model.bar(domeAt(from, part / 5, 0.02, reaches[index * 4]), domeAt(from, (part + 1) / 5, 0.02, reaches[index * 4]), 0.05, 0.06);
      }
    }
  }
  // Light hanging in the haze under the dome.
  model.halo(9, 11, 9, 30, "#3fc4e0", 0.42);
  model.halo(15, 9.5, -9, 20, "#4fd0e8", 0.2);
  model.halo(2.5, 9.4, -9, 15, "#5fe0ea", 0.3);
  // The ring on top, the dark lid with its beams, and the fat pipe down to the tubes.
  model.use({ map: "metal", colour: "#3f6f70" });
  model.lathe(0, DOME_TOP, 0, [[DOME_RING - 1.4, -0.3], [DOME_RING - 0.2, -0.9], [DOME_RING + 0.5, -0.7], [DOME_RING + 0.6, 0.3]], { segments: 40 });
  model.use({ map: "metal", colour: "#2c3436" });
  model.lathe(0, DOME_TOP, 0, [[1, 1.4], [DOME_RING - 1.4, -0.3]], { segments: 40 });
  for (let index = 0; index < 12; index += 1) {
    const angle = (index * Math.PI) / 6;
    model.use({ map: "metal", colour: "#466a6b" });
    model.bar([Math.cos(angle) * 1.6, DOME_TOP + 0.7, Math.sin(angle) * 1.6], [Math.cos(angle) * 7.4, DOME_TOP - 0.7, Math.sin(angle) * 7.4], 0.34, 0.5);
  }
  model.use({ map: "metal", colour: "#4b7274" });
  model.lathe(0, 0, 3.1, [[1.05, 7.2], [1.05, 13.2], [1.35, 13.3], [1.35, 13.9], [1.05, 14], [1.05, 16.4]], { segments: 18 });
  model.tube([[1.2, 8, 3.4], [1.2, 16, 3.4]], 0.14, { sides: 6, isStraight: true });
  model.tube([[-1.15, 8, 3.7], [-1.15, 16, 3.7]], 0.1, { sides: 6, isStraight: true });
}

// A ladder beam up the dome: two rails, rungs, and the dark gap between.
function addRib(model, angle, reach, isEast) {
  let colour = "#6f5d52";
  if (isEast) {
    colour = "#4a7f82";
  }
  model.use({ map: "metal", colour });
  const sideX = -Math.sin(angle);
  const sideZ = Math.cos(angle);
  function rail(shift, share) {
    const place = domeAt(angle, share, 0.3, reach);
    return [place[0] + sideX * shift, place[1], place[2] + sideZ * shift];
  }
  const pieces = 5;
  for (let index = 0; index < pieces; index += 1) {
    for (const shift of [-0.27, 0.27]) {
      model.bar(rail(shift, index / pieces), rail(shift, (index + 1) / pieces), 0.13, 0.3);
    }
  }
  for (let index = 0; index <= 13; index += 1) {
    model.bar(rail(-0.27, index / 13), rail(0.27, index / 13), 0.2, 0.18);
  }
}

// A tall hatch that lies flat in the hull, along the ribs: bright glass over the light room, black
// in the dark one.
function addHullWindow(model, angle, share, reach, isBright) {
  const place = domeAt(angle, share, 0.16, reach);
  const below = domeAt(angle, share - 0.06, 0.16, reach);
  const above = domeAt(angle, share + 0.06, 0.16, reach);
  const inwards = Math.hypot(below[0], below[2]) - Math.hypot(above[0], above[2]);
  const wide = pick(isBright, 2, 1.6);
  const tall = pick(isBright, 2.4, 3);
  model.at(place[0], place[1], place[2], Math.atan2(-Math.cos(angle), -Math.sin(angle)), Math.atan2(inwards, above[1] - below[1]));
  model.use({ map: "metal", colour: pick(isBright, "#56696b", "#33251f") });
  model.loft([roundRing(0, 0, 0, wide + 0.3, tall + 0.3, 0.06, 1), roundRing(0, 0, 0.12, wide + 0.24, tall + 0.24, 0.06, 1), roundRing(0, 0, 0.12, wide, tall, 0.04, 1), roundRing(0, 0, 0.03, wide, tall, 0.04, 1)]);
  model.use({ map: "plain", colour: "#060506" });
  if (isBright) {
    model.use({ map: "plain", colour: "#d6fff2", glow: 3.4 });
  }
  model.quad([-wide / 2, -tall / 2, 0.04], [wide / 2, -tall / 2, 0.04], [wide / 2, tall / 2, 0.04], [-wide / 2, tall / 2, 0.04]);
  model.at(0, 0, 0);
  if (isBright) {
    model.halo(place[0], place[1], place[2], 9, "#a9f3f3", 0.7);
  }
}

// The deep rounded alcoves along the dark room's west wall: thick light frames that stand out from
// the wall round a dark hollow. x, floor, z and the way each one faces.
const ALCOVES = [[-25.3, DARK_DECK, -15.2, QUARTER], [-25.3, DARK_DECK, -11, QUARTER], [-25.3, DARK_DECK, -6.8, QUARTER], [-25.3, 0, -0.4, QUARTER]];
for (const round of [0.1, 0.36]) {
  ALCOVES.push([-7.7 - Math.cos(round) * 17.6, 0, 4.75 + Math.sin(round) * 17.6, Math.atan2(Math.cos(round), -Math.sin(round))]);
}

function addAlcoves(model) {
  for (const [x, floor, z, turn] of ALCOVES) {
    model.at(x, floor, z, turn);
    model.use({ map: "metal", colour: "#a89a94" });
    model.loft([
      roundRing(0, 1.5, 0, 3.5, 3.4, 0.6, 5), roundRing(0, 1.5, 0.82, 3.3, 3.25, 0.6, 5), roundRing(0, 1.48, 0.95, 3.1, 3.1, 0.58, 5),
      roundRing(0, 1.42, 0.95, 2.66, 2.78, 0.5, 5), roundRing(0, 1.42, 0.82, 2.4, 2.6, 0.46, 5),
    ]);
    model.use({ map: "plain", colour: "#171114" });
    model.loft([roundRing(0, 1.42, 0.82, 2.4, 2.6, 0.46, 5), roundRing(0, 1.42, 0.74, 2.3, 2.5, 0.44, 5)]);
    model.use({ map: "metal", colour: "#3a2e30" });
    model.loft([roundRing(0, 1.42, 0.74, 2.3, 2.5, 0.44, 5), roundRing(0, 1.42, 0.05, 2.1, 2.36, 0.4, 5)]);
    model.use({ map: "metal", colour: "#241b1e" });
    model.quad([-1.05, 0.2, 0.06], [1.05, 0.2, 0.06], [1.05, 2.64, 0.06], [-1.05, 2.64, 0.06]);
    // A shut locker and its one small light inside.
    model.use({ map: "metal", colour: "#4b3f42" });
    model.block(-0.35, 0.3, 0.2, 0.9, 1.9, 0.24, { corner: 0.05, bevel: 0.04 });
    model.use({ map: "plain", colour: "#cbbfe6", glow: 0.7 });
    model.block(0.55, 2.02, 0.12, 0.5, 0.05, 0.04);
    model.at(0, 0, 0);
  }
}

/* ---- The middle wall ---- */

// One straight side of the wall, in its own frame: x along it, z out of it. Openings are
// [middle, bottom, width, height] and none may overlap along the wall.
function addWallFace(model, half, bottom, top, openings, leanAt) {
  function piece(left, right, low, high) {
    if (right - left < 0.01 || high - low < 0.01) {
      return;
    }
    model.quad([left, low, leanAt(low)], [right, low, leanAt(low)], [right, high, leanAt(high)], [left, high, leanAt(high)]);
  }
  let edge = -half;
  const sorted = [...openings].sort((a, b) => {
    return a[0] - b[0];
  });
  for (const [middle, low, width, height] of sorted) {
    piece(edge, middle - width / 2, bottom, top);
    piece(middle - width / 2, middle + width / 2, bottom, low);
    piece(middle - width / 2, middle + width / 2, low + height, top);
    edge = middle + width / 2;
  }
  piece(edge, half, bottom, top);
}

// The frame of an opening: a raised edge and the way through to the middle of the wall.
function addFrame(model, [middle, low, width, height], leanAt, back, colour, thick) {
  const left = middle - width / 2;
  const right = middle + width / 2;
  const high = low + height;
  model.use({ map: "metal", colour });
  const front = [leanAt(low) + 0.05, leanAt(high) + 0.05];
  model.quad([left, low, front[0]], [left, low, back], [left, high, back], [left, high, front[1]]);
  model.quad([right, low, back], [right, low, front[0]], [right, high, front[1]], [right, high, back]);
  model.quad([left, high, front[1]], [left, high, back], [right, high, back], [right, high, front[1]]);
  model.quad([left, low, back], [left, low, front[0]], [right, low, front[0]], [right, low, back]);
  model.bar([left, low, front[0]], [left, high, front[1]], thick, 0.12);
  model.bar([right, low, front[0]], [right, high, front[1]], thick, 0.12);
  model.bar([left - thick / 2, low, front[0]], [right + thick / 2, low, front[0]], 0.12, thick);
  model.bar([left - thick / 2, high, front[1]], [right + thick / 2, high, front[1]], 0.12, thick);
}

function addWindowGlass(model, corners, isEast) {
  let colour = "#3c4448";
  if (!isEast) {
    colour = "#5b5558";
  }
  model.use({ map: "frost", mode: "blend", colour, alpha: pick(isEast, 0.32, 0.12), metres: 5 });
  model.quad(corners[0], corners[1], corners[2], corners[3]);
}

// `wayDown` is WAY_DOWN in Explore, where the stairs pass under the wall's south end.
export function addWall(model, wayDown) {
  for (const side of [1, -1]) {
    const isEast = side > 0;
    let colour = "#a9bbc0";
    let beam = TEAL;
    if (!isEast) {
      colour = "#b0a5a6";
      beam = TEAL_DARK;
    }
    function flat() {
      return 0.4;
    }
    function slanted(y) {
      return 0.4 + ((y - WALL_WHITE) / (BEAM_BOTTOM - WALL_WHITE)) * 0.5;
    }
    const runs = [
      { x: -1.6, middle: -14.9, half: 7.5, doors: [-12.1], small: [-8.9, -15.6], slits: [], long: [[-11.6, 5.4], [-18.4, 5]] },
      { x: 0, middle: 6.3, half: 9.4, doors: [12], small: [8.7], slits: [], long: [[12, 5]] },
    ];
    for (const run of runs) {
      model.at(run.x, 0, run.middle, side * QUARTER);
      function along(z) {
        return -(z - run.middle) * side;
      }
      const lower = [
        ...run.doors.map((z) => { return [along(z), 0, 3.6, 2.7]; }),
        ...run.small.map((z) => { return [along(z), 1, 1.5, 1.6]; }),
      ];
      let skirtingFrom = -run.half;
      let skirtingTo = run.half;
      if (wayDown !== null && run.x === 0) {
        lower.push(...wayDown.wallCuts.map(([z, foot, width, height]) => { return [along(z), foot, width, height, true]; }));
        if (isEast) {
          skirtingFrom = along(wayDown.skirtingEnd);
        } else {
          skirtingTo = along(wayDown.skirtingEnd);
        }
      }
      const upper = run.long.map(([z, width]) => { return [along(z), WALL_WHITE + 0.45, width, 1.95]; });
      model.use({ map: "metal", colour });
      addWallFace(model, run.half, 0, WALL_WHITE, lower, flat);
      model.use({ map: "metal", colour: pick(isEast, "#5f9aa0", "#4d5a5a") });
      addWallFace(model, run.half, WALL_WHITE, BEAM_BOTTOM, upper, slanted);
      // The white rail between the two halves, and the dark skirting.
      model.use({ map: "metal", colour });
      model.bar([-run.half, WALL_WHITE, 0.46], [run.half, WALL_WHITE, 0.46], 0.2, 0.16);
      model.use({ map: "metal", colour: "#4b5154" });
      model.bar([skirtingFrom, 0.09, 0.42], [skirtingTo, 0.09, 0.42], 0.1, 0.18);
      for (const opening of upper) {
        addFrame(model, opening, slanted, 0, BROWN, 0.16);
        const [middle, low, width, height] = opening;
        addWindowGlass(model, [[middle - width / 2, low, 0.2], [middle + width / 2, low, 0.2], [middle + width / 2, low + height, 0.4], [middle - width / 2, low + height, 0.4]], isEast);
      }
      for (const opening of lower) {
        if (opening[4] === true) {
          continue;
        }
        if (opening[1] > 0) {
          addFrame(model, opening, flat, 0, "#33302f", 0.12);
          const [middle, low, width, height] = opening;
          addWindowGlass(model, [[middle - width / 2, low, 0.1], [middle + width / 2, low, 0.1], [middle + width / 2, low + height, 0.1], [middle - width / 2, low + height, 0.1]], isEast);
        } else {
          addDoor(model, opening[0], isEast);
        }
      }
      model.at(0, 0, 0);
    }
    addKink(model, side, colour, isEast);
    // The long beam on top.
    let line = WALL_LINE;
    if (isEast) {
      line = [...WALL_LINE].reverse();
    }
    model.use({ map: "metal", colour: beam, metres: 5 });
    model.sweep(line, [[0.5, BEAM_BOTTOM - 0.05], [1, BEAM_BOTTOM + 0.02], [1.02, 7.1], [0.86, 7.75], [0.6, BEAM_TOP], [0, BEAM_TOP + 0.03]], { largest: 1.6 });
    model.use({ map: "metal", colour: "#232a2c" });
    model.sweep(line, [[1.02, 6.55], [1.05, 6.56], [1.05, 6.62], [1.02, 6.63]], { largest: 4 });
  }
}

// The bent piece by the terminal: a big window cut off by a slanting white edge.
function addKink(model, side, colour, isEast) {
  let turn = 1.927;
  if (!isEast) {
    turn -= Math.PI;
  }
  model.at(-0.8, 0, -5.25, turn);
  // The tall end is next to the tubes: left as seen from the east, right from the west.
  const tall = -2.35 * side;
  const low = 2.35 * side;
  function face(points, z) {
    const placed = points.map(([x, y]) => { return [x, y, z]; });
    if (side < 0) {
      placed.reverse();
    }
    model.quad(placed[0], placed[1], placed[2], placed[3]);
  }
  model.use({ map: "metal", colour });
  face([[tall, 0], [low, 0], [low, 0.7], [tall, 0.7]], 0.4);
  model.bar([tall, 6.1, 0.42], [low, 3.1, 0.42], 0.34, 0.5);
  model.bar([low, 0, 0.36], [low, 3.4, 0.36], 0.5, 0.3);
  model.use({ map: "metal", colour: pick(isEast, "#5f9aa0", "#4d5a5a") });
  face([[tall, 6.1], [low, 3.1], [low, BEAM_BOTTOM], [tall, BEAM_BOTTOM]], 0.36);
  model.use({ map: "metal", colour: "#3a3534" });
  model.bar([tall, 0.78, 0.42], [low, 0.78, 0.42], 0.14, 0.16);
  model.bar([0.4 * side, 0.7, 0.3], [0.4 * side, 4.3, 0.3], 0.14, 0.16);
  addWindowGlass(model, [[Math.min(tall, low), 0.7, 0.1], [Math.max(tall, low), 0.7, 0.1], [Math.max(tall, low), pick(side > 0, 3.1, 6.1), 0.1], [Math.min(tall, low), pick(side > 0, 6.1, 3.1), 0.1]], isEast);
  model.at(0, 0, 0);
}

// A white door: a big rounded frame that stands out from the wall, a round-cornered way through
// with a rubber line and a deep dark sleeve, two small lamps on top, a green strip and an extinguisher.
function addDoor(model, middle, isEast) {
  const wide = 2.4;
  const tall = 2.3;
  const up = tall / 2 + 0.1;
  model.use({ map: "metal", colour: pick(isEast, "#f4f8f8", "#e2d8d6"), glow: pick(isEast, 0.03, 0.01) });
  model.loft([
    roundRing(middle, 1.53, 0.38, 4.44, 3.06, 0.3, 8), roundRing(middle, 1.53, 0.58, 4.4, 3.04, 0.3, 8), roundRing(middle, 1.53, 0.65, 4.28, 2.94, 0.27, 8),
    roundRing(middle, up, 0.65, wide + 0.34, tall + 0.32, 0.6, 8), roundRing(middle, up, 0.6, wide + 0.16, tall + 0.14, 0.52, 8),
  ]);
  model.use({ map: "plain", colour: "#101214" });
  model.loft([roundRing(middle, up, 0.6, wide + 0.16, tall + 0.14, 0.52, 8), roundRing(middle, up, 0.58, wide, tall, 0.45, 8)]);
  model.use({ map: "metal", colour: "#23282b" });
  model.loft([roundRing(middle, up, 0.58, wide, tall, 0.45, 8), roundRing(middle, up, 0.3, wide - 0.06, tall - 0.06, 0.43, 8), roundRing(middle, up, 0, wide - 0.12, tall - 0.12, 0.42, 8)]);
  // A step in front, and seams in the frame.
  model.use({ map: "metal", colour: "#5c6467" });
  model.block(middle, 0, 0.62, 2.7, 0.09, 0.62, { corner: 0.08, bevel: 0.03 });
  model.use({ map: "plain", colour: "#4b5255" });
  for (const side of [-1, 1]) {
    model.quad([middle + side * 1.72 - 0.009, 2.5, 0.653], [middle + side * 1.72 + 0.009, 2.5, 0.653], [middle + side * 1.72 + 0.009, 2.98, 0.653], [middle + side * 1.72 - 0.009, 2.98, 0.653]);
  }
  model.use({ map: "plain", colour: "#33363a" });
  model.block(middle, 2.68, 0.67, 1.5, 0.16, 0.06, { corner: 0.02 });
  model.use({ map: "plain", colour: "#f4f6ff", glow: 3.4 });
  for (const side of [-1, 1]) {
    model.block(middle + side * 0.36, 2.72, 0.71, 0.5, 0.08, 0.05, { corner: 0.02 });
  }
  model.halo(middle, 2.76, 0.9, 1.5, "#dfe6ff", 0.34, { wide: 2.6 });
  model.use({ map: "sheet", colour: "#dddddd" });
  model.decal("extinguisher", middle - 1.72, 1.35, 0.665, 0.62, 0.85);
  model.use({ map: "sheet", colour: "#333333", glow: 1.1 });
  model.decal("green", middle + 1.72, 1.35, 0.665, 0.54, 0.85);
}

/* ---- The block over the way down ---- */

// The dark end of the way that shows for a moment behind an open round door in the game.
function addShortWay(model, door) {
  model.use({ map: "metal", colour: "#3a3437" });
  model.loft([roundRing(door, 1.62, -0.36, 2.9, 2.9, 0.3, 4), roundRing(door, 1.62, -2.2, 2.6, 2.7, 0.3, 4)]);
  model.use({ map: "plain", colour: "#0b090b" });
  model.quad([door - 1.5, 0.1, -2.2], [door + 1.5, 0.1, -2.2], [door + 1.5, 3.1, -2.2], [door - 1.5, 3.1, -2.2]);
  model.use({ map: "plain", colour: "#ffd9d0", glow: 1.4 });
  model.block(door, 2.62, -2.1, 1.5, 0.07, 0.06);
  model.halo(door, 2.5, -1.8, 2.4, "#ff8f7a", 0.3);
}

export function addDoorBlock(model, wayDown) {
  const { left, right, top, bottom } = DOOR_BLOCK;
  const middleZ = (top + bottom) / 2;
  for (const side of [-1, 1]) {
    const isEast = side > 0;
    let colour = "#c9bfbe";
    let slab = "#3a3032";
    let mural = "#1c5a4d";
    if (isEast) {
      colour = "#dbe3e5";
      slab = "#7e9aa0";
      mural = "#2a6f72";
    }
    // The long side with the round door in it.
    model.at(side * right, 0, middleZ, side * QUARTER);
    model.use({ map: "metal", colour });
    const door = side * (middleZ - 19.7);
    addWallFace(model, (bottom - top) / 2, 0, 6.4, [[door, 0, 3.2, 3.1]], () => { return 0; });
    // The way down behind the round door: a thick frame, dark walls and a strip of light at the end.
    model.loft([roundRing(door, 1.62, -0.02, 3.52, 3.26, 0.2, 4), roundRing(door, 1.62, 0.12, 3.5, 3.24, 0.2, 4), roundRing(door, 1.62, 0.17, 3.4, 3.14, 0.2, 4), roundRing(door, 1.62, 0.17, 2.74, 2.78, 0.3, 4), roundRing(door, 1.62, 0, 2.68, 2.72, 0.3, 4)]);
    // Explore has a real passage here.
    if (wayDown === null) {
      addShortWay(model, door);
    }
    model.use({ map: "plain", colour: "#2a2a2d" });
    model.block(door, 3.42, 0.06, 3.3, 0.26, 0.16, { corner: 0.04 });
    model.use({ map: "plain", colour: "#efe6ff", glow: 2.6 });
    for (const shift of [-1, 0.05, 1.05]) {
      model.block(door + shift, 3.47, 0.15, 0.82, 0.14, 0.05, { corner: 0.03 });
    }
    model.halo(door, 3.5, 0.5, 2, "#cdbcff", 0.2, { wide: 2.4 });
    // Vents and marks beside the panel.
    const panel = side * (middleZ - RED_PANELS[0][2]);
    model.use({ map: "plain", colour: "#1b1b1f" });
    for (const shift of [-0.75, 0.8]) {
      model.block(panel + shift, 1, 0.03, 0.14, 1.2, 0.08, { corner: 0.05, steps: 2 });
    }
    model.block(panel, 0.28, 0.02, 1, 0.12, 0.06, { corner: 0.05 });
    model.use({ map: "metal", colour: "#8d9091" });
    model.block(panel, 0.5, 0.02, 0.8, 0.4, 0.05, { corner: 0.05, bevel: 0.02 });
    model.use({ map: "sheet", mode: "blend", alpha: 0.6 });
    model.decal("soot", panel, 2.9, 0.02, 2.6, 2.4);
    // The slanting slab at the front, with the tree painted on it.
    model.at(0, 0, top, 0);
    model.use({ map: "metal", colour: slab });
    const near = side * 0.4;
    const far = side * 4.9;
    const steep = side * 3.1;
    model.at(0, 0, 0);
    function slope(points) {
      if (isEast) {
        points.reverse();
      }
      model.quad(points[0], points[1], points[2], points[3]);
    }
    slope([[near, 0, top - 1.7], [far, 0, top - 1.7], [steep + side * 0.75, 5.7, top - 0.1], [near, 5.7, top - 0.1]]);
    slope([[far, 0, top - 1.7], [side * right, 0, top + 0.4], [side * right, 5.7, top + 0.4], [steep + side * 0.75, 5.7, top - 0.1]]);
    model.use({ map: "metal", colour });
    model.bar([far, 0, top - 1.72], [steep + side * 0.75, 5.7, top - 0.12], 0.2, 0.14);
    model.at(side * 2.55, 2.6, top - 0.98, Math.PI, 0.273);
    model.use({ map: "sheet", mode: "blend", colour: mural, alpha: 0.85 });
    model.decal("treeMural", 0, 0, 0.03, 3, 3.6);
    model.at(0, 0, 0);
  }
  model.use({ map: "metal", colour: "#6c7476" });
  model.block(0, 6.3, middleZ, right - left + 0.4, 0.3, bottom - top + 0.6, { bevel: 0.1 });
}

/* ---- Decks in the dark room ---- */

function addDecks(model) {
  DARK_DECKS.forEach((deck) => {
    // The glowing white rim, then the black slotted sides and a dark foot.
    model.use({ map: "plain", colour: "#b9bff0", glow: 0.32, slot: SLOTS.pale });
    model.sweep(deck, [[-0.02, DARK_DECK - 0.24], [-0.13, DARK_DECK - 0.16], [-0.15, DARK_DECK - 0.05], [-0.08, DARK_DECK + 0.02], [0.34, DARK_DECK + 0.02], [0.36, DARK_DECK]], { isClosed: true, largest: 2 });
    model.use({ map: "metal", colour: "#4a3f44" });
    model.sweep(deck, [[0.35, 0], [0.12, 0.05], [0.1, 0.2], [0.22, 0.24]], { isClosed: true, largest: 2 });
    model.sweep(deck, [[0.22, DARK_DECK - 0.3], [0, DARK_DECK - 0.28], [0, DARK_DECK - 0.2]], { isClosed: true, largest: 2 });
    deck.forEach((place, index) => {
      const next = deck[(index + 1) % deck.length];
      const length = Math.hypot(next[0] - place[0], next[1] - place[1]);
      const middleX = (place[0] + next[0]) / 2;
      const middleZ = (place[1] + next[1]) / 2;
      if (Math.abs(middleX) > 24.6 || middleZ < -21.8) {
        return;
      }
      model.at(middleX, 0, middleZ, Math.atan2(-(next[1] - place[1]), next[0] - place[0]) + Math.PI);
      const count = Math.max(1, Math.round(length / 1.8));
      model.use({ map: "sheet", colour: "#ffffff", glow: 0.35 });
      for (let part = 0; part < count; part += 1) {
        model.decal("slits", -length / 2 + ((part + 0.5) * length) / count, 0.66, -0.2, length / count, 0.88);
      }
      // Trusses of the big deck, as under the one seen through the window.
      if (length > 5) {
        model.use({ map: "metal", colour: "#3a3034" });
        for (let part = 0; part < count; part += 1) {
          const left = -length / 2 + (part * length) / count;
          model.bar([left, 0.2, -0.08], [left + length / count / 2, 1.1, -0.08], 0.07, 0.1);
          model.bar([left + length / count / 2, 1.1, -0.08], [left + length / count, 0.2, -0.08], 0.07, 0.1);
        }
      }
      model.at(0, 0, 0);
    });
  });
  addStairs(model, -16.6, 6.75, 0, 3.4);
  addStairs(model, -7.95, -12.2, QUARTER, 2.4);
  addStairs(model, -20.15, -5.4, QUARTER, 2.6);
}

// Wide steps with rounded cheeks up to a deck. x, z is the top edge and `turn` where they face.
function addStairs(model, x, z, turn, width) {
  model.at(x, 0, z, turn);
  const steps = 7;
  for (let index = 0; index < steps; index += 1) {
    const height = DARK_DECK * (1 - (index + 0.5) / steps);
    model.use({ map: "metal", colour: "#5d5055" });
    model.block(0, height - 0.05, 0.16 + index * 0.31, width, 0.06, 0.3, { bevel: 0.012 });
    model.use({ map: "plain", colour: "#131014" });
    model.quad([-width / 2, 0, 0.04 + index * 0.31], [width / 2, 0, 0.04 + index * 0.31], [width / 2, height, 0.04 + index * 0.31], [-width / 2, height, 0.04 + index * 0.31], { largest: 4 });
    model.use({ map: "plain", colour: "#6a5d62" });
    model.quad([-width / 2, height + 0.012, 0.29 + index * 0.31], [width / 2, height + 0.012, 0.29 + index * 0.31], [width / 2, height + 0.012, 0.25 + index * 0.31], [-width / 2, height + 0.012, 0.25 + index * 0.31], { largest: 4 });
  }
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: "#74666b" });
    model.block(side * (width / 2 + 0.22), 0, 0.95, 0.42, DARK_DECK - 0.18, 2.3, { corner: 0.16, bevel: 0.08, steps: 2, taper: 0.96 });
    model.use({ map: "plain", colour: "#b9bff0", glow: 0.28, slot: SLOTS.pale });
    model.block(side * (width / 2 + 0.22), DARK_DECK - 0.2, 0.95, 0.46, 0.13, 2.36, { corner: 0.18, bevel: 0.05, steps: 2 });
  }
  model.at(0, 0, 0);
}

/* ---- Glass in the floor ---- */

export function addFloorWindows(model) {
  for (const place of [1, 2]) {
    COLUMNS[place].forEach(([x, z, floor], index) => {
      const corners = windowCorners(x, z, WINDOW_REACH);
      let frame = "#8fa6ad";
      if (place === 1) {
        frame = "#8b8298";
      }
      // The raised frame, its bolts, and the shaft down to the basement.
      model.use({ map: "metal", colour: frame, glow: 0.04 });
      model.sweep(corners, [[-0.12, floor + 0.005], [-0.09, floor + 0.04], [0.05, floor + 0.04], [0.08, floor - 0.02], [0.08, floor - 0.12]], { isClosed: true });
      addShaft(model, place, index, "solid");
      addFlange(model, place, index, "solid");
      model.use({ map: "plain", colour: "#20242a" });
      corners.forEach((corner) => {
        model.lathe(corner[0], floor + 0.04, corner[1], [[0.05, 0], [0.045, 0.025], [0, 0.03]], { segments: 6 });
      });
      // Spokes from the column's foot to every second corner, and the glass itself.
      model.use({ map: "metal", colour: frame });
      for (let spoke = 0; spoke < 4; spoke += 1) {
        const corner = corners[spoke * 2];
        const share = 0.44;
        model.bar([x + (corner[0] - x) * share, floor - 0.03, z + (corner[1] - z) * share], [corner[0], floor - 0.03, corner[1]], 0.035, 0.05);
      }
      model.use({ map: "frost", mode: "blend", colour: pick(place === 1, "#5d5568", "#7fa3b0"), alpha: 0.12, metres: 4 });
      model.plate(corners, floor - 0.02);
    });
  }
}

/* ---- Clutter ---- */

function addCrate(model, [x, y, z, turn, width, depth, height]) {
  model.at(x, y, z, turn);
  const isEast = x > 0;
  model.use({ map: "metal", colour: pick(isEast, "#5fa3ac", "#6d6468") });
  model.block(0, 0.1, 0, width, height, depth, { corner: 0.2, bevel: 0.12, steps: 3 });
  model.use({ map: "metal", colour: "#2b3235" });
  for (const side of [-1, 1]) {
    model.block(side * width * 0.3, 0, 0, 0.12, height + 0.14, depth + 0.05, { corner: 0.03 });
    model.block(side * width * 0.5, height * 0.42, 0, 0.09, 0.32, 0.4, { corner: 0.04 });
  }
  model.use({ map: "sheet", colour: pick(isEast, "#c4dadc", "#8b8086") });
  model.decal("carton", 0, height * 0.55 + 0.08, depth / 2 + 0.03, width * 0.8, height * 0.8);
  model.at(0, 0, -depth);
  model.at(x, y, z, turn + Math.PI);
  model.decal("carton", 0, height * 0.55 + 0.08, depth / 2 + 0.03, width * 0.8, height * 0.8);
  model.at(0, 0, 0);
}

// A white cart with two boxes of drawers on small wheels, under a wire top.
function addDrawerCart(model, x, y, z, turn) {
  model.at(x, y, z, turn);
  model.use({ map: "metal", colour: WHITE });
  model.block(0, 0.16, 0, 0.92, 0.62, 0.6, { corner: 0.03, bevel: 0.02 });
  model.block(0, 0.84, 0, 0.92, 0.62, 0.6, { corner: 0.03, bevel: 0.02 });
  model.use({ map: "sheet", colour: "#dfe8ea" });
  model.decal("drawers", 0, 0.81, 0.306, 0.86, 1.28);
  model.use({ map: "metal", colour: "#2c3134" });
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      model.bar([side * 0.48, 0.12, front * 0.31], [side * 0.48, 1.9, front * 0.31], 0.035);
      model.lathe(side * 0.42, 0, front * 0.26, [[0.02, 0], [0.07, 0.02], [0.07, 0.11], [0.02, 0.14]], { segments: 8 });
    }
    model.bar([side * 0.48, 1.9, -0.31], [side * 0.48, 1.9, 0.31], 0.035);
  }
  for (const front of [-1, 1]) {
    model.bar([-0.48, 1.9, front * 0.31], [0.48, 1.9, front * 0.31], 0.035);
    model.bar([-0.48, 0.8, front * 0.31], [0.48, 0.8, front * 0.31], 0.035);
  }
  model.at(0, 0, 0);
}

// A black shelf trolley full of jars, boxes and coils.
function addTrolley(model, x, y, z, turn, seed) {
  const random = makeRandom(seed);
  model.at(x, y, z, turn);
  for (const height of [0.2, 0.75, 1.3]) {
    model.use({ map: "metal", colour: "#33393c" });
    model.block(0, height, 0, 1.1, 0.045, 0.6, { corner: 0.05 });
    for (let index = 0; index < 4; index += 1) {
      const spotX = -0.42 + index * 0.27 + random() * 0.05;
      const tall = 0.12 + random() * 0.26;
      const tone = ["#4b5559", "#7d8b8f", "#37474c", "#9aa5a7", "#5a3b35"][Math.floor(random() * 5)];
      model.use({ map: "metal", colour: tone });
      if (random() < 0.5) {
        model.lathe(spotX, height + 0.045, random() * 0.2 - 0.1, [[0.09, 0], [0.1, 0.02], [0.1, tall], [0.05, tall + 0.03], [0.05, tall + 0.07], [0, tall + 0.08]], { segments: 9 });
      } else {
        model.block(spotX, height + 0.045, random() * 0.2 - 0.1, 0.2, tall, 0.3, { corner: 0.02 });
      }
    }
  }
  model.use({ map: "metal", colour: "#23282a" });
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      model.bar([side * 0.55, 0.08, front * 0.29], [side * 0.55, 1.42, front * 0.29], 0.045);
      model.lathe(side * 0.55, 0, front * 0.29, [[0.02, 0], [0.06, 0.02], [0.06, 0.1], [0.02, 0.12]], { segments: 7 });
    }
  }
  model.at(0, 0, 0);
}

// Plastic sheeting thrown over a heap: a lumpy skin with folds.
function addSheeting(model, x, z, width, depth, colour) {
  model.at(x, 0, z, 0.4);
  model.use({ map: "frost", colour, metres: 3 });
  function heightAt(column, row) {
    const across = column / 12 - 0.5;
    const along = row / 9 - 0.5;
    const hill = Math.max(0, 1 - (across * across + along * along) * 4.4);
    const folds = Math.abs(Math.sin(across * 17 + Math.sin(along * 9) * 2)) * 0.16 + Math.sin(along * 21 + across * 6) * 0.05;
    return hill * (0.62 + folds * 1.6) + folds * 0.12 * hill + 0.01;
  }
  model.net(9, 12, (row, column) => {
    const slopeX = heightAt(column + 0.5, row) - heightAt(column - 0.5, row);
    const slopeZ = heightAt(column, row + 0.5) - heightAt(column, row - 0.5);
    return { point: [(column / 12 - 0.5) * width, heightAt(column, row), (row / 9 - 0.5) * depth], normal: [-slopeX * 5, 1, -slopeZ * 5], uv: [column / 7, row / 7] };
  }, false);
  model.at(0, 0, 0);
}

const CARTS = [[10.6, 0, -6.5, -0.7], [9.4, 0, -6.4, -0.5], [21.6, 0, 3.8, -1.2], [-22.7, 0, 8.8, 1.2]];
const TROLLEYS = [[2.6, 0, -3.6, 1.7, 5], [13.8, 0, -20.2, 0.5, 31], [22.4, 0, 6.4, -1.4, 9], [15.7, SUNKEN_FLOOR, 0.9, 0.4, 12], [-4.6, 0, 9.6, -1.6, 21], [-22.6, DARK_DECK, -14.6, 1.4, 25]];
const SHEETINGS = [[7.6, 17.2, 4.6, 3, "#cfe0e4"], [-8.4, 18.2, 3.8, 2.6, "#6b6068"]];
const HOSES = [
  [[[8.6, 0.05, -5.8], [8, 0.05, -5.1], [8.8, 0.06, -4.8], [9, 0.06, -5.6], [8.2, 0.07, -5.7], [8.1, 0.07, -5], [8.9, 0.05, -5.2], [7.4, 0.05, -4.4], [6.4, 0.05, -4.9]], 0.05, "#2a2f31"],
  [[[13, -1.55, -18.4], [13.8, -1.55, -17], [13, -1.55, -15.6], [11.6, -1.55, -15.9], [10.8, -1.55, -14.6]], 0.045, "#1f2527"],
  [[[-3, 0.04, 9], [-4.8, 0.04, 8.2], [-6, 0.04, 9.4], [-8, 0.04, 9]], 0.04, "#1a1518"],
];

// What the game's hall holds. Explore passes lists of its own, and its own way to tell how high
// the ground is; its ledge with icicles starts further south, at the z of `ledgeFrom`.
const GAME_CLUTTER = { crates: CRATES, carts: CARTS, trolleys: TROLLEYS, sheetings: SHEETINGS, hoses: HOSES, heightAt: groundAt, ledgeFrom: -100 };

// What stands and lies about in one room: 1 for the dark one, 2 for the light one.
export function addClutter(model, place, { crates, carts, trolleys, sheetings, hoses, heightAt, ledgeFrom } = GAME_CLUTTER) {
  function isHere(x) {
    return x > 0 === (place === 2);
  }
  crates.filter((crate) => { return isHere(crate[0]); }).forEach((crate) => { addCrate(model, crate); });
  carts.filter((cart) => { return isHere(cart[0]); }).forEach((cart) => { addDrawerCart(model, ...cart); });
  trolleys.filter((trolley) => { return isHere(trolley[0]); }).forEach((trolley) => { addTrolley(model, ...trolley); });
  sheetings.filter((sheeting) => { return isHere(sheeting[0]); }).forEach((sheeting) => { addSheeting(model, ...sheeting); });
  hoses.filter((hose) => { return isHere(hose[0][0][0]); }).forEach((hose) => { addHose(model, ...hose); });
  if (place === 1) {
    // The red cable reel by the raised deck.
    model.at(-6.8, 0.36, -9.3, 0, 0, 0.2);
    model.use({ map: "metal", colour: "#8f2329" });
    model.lathe(0, -0.22, 0, [[0, 0], [0.42, 0], [0.42, 0.06], [0.26, 0.08], [0.26, 0.36], [0.42, 0.38], [0.42, 0.44], [0, 0.44]], { segments: 16 });
    model.at(0, 0, 0);
  }
  // Benches along the light room's east wall, with a low machine in front of the terminal.
  for (const [x, z, turn] of [[23.2, -10.4, -QUARTER], [23.3, -4, -QUARTER], [-23.6, 3, QUARTER]].filter((bench) => { return isHere(bench[0]); })) {
    model.at(x, 0, z, turn);
    model.use({ map: "metal", colour: pick(x > 0, "#c9b3b0", "#5a5158") });
    model.block(0, 0, 0, 3.6, 0.9, 1, { corner: 0.14, bevel: 0.08, steps: 2 });
    model.use({ map: "metal", colour: "#30353a" });
    model.block(-0.9, 0.9, -0.05, 0.9, 0.42, 0.6, { corner: 0.05, bevel: 0.04 });
    model.lathe(0.7, 0.9, 0, [[0.18, 0], [0.2, 0.05], [0.2, 0.4], [0.1, 0.52], [0.1, 0.6], [0, 0.62]], { segments: 10 });
    model.at(0, 0, 0);
  }
  // Loose papers and scraps on the floor.
  const random = makeRandom(61);
  for (let index = 0; index < 46; index += 1) {
    const x = (random() * 2 - 1) * 20;
    const z = (random() * 2 - 1) * 15;
    const isOnGlass = [...COLUMNS[1], ...COLUMNS[2]].some((column) => { return Math.hypot(column[0] - x, column[1] - z) < 2.6; });
    if (Math.abs(x) > 3.6 && isHere(x) && !isOnGlass) {
      model.at(x, heightAt(x, z) + 0.012, z, random() * 6);
      model.use({ map: "metal", colour: pick(x > 0, "#e8f0f0", "#7d7074") });
      const size = 0.06 + random() * 0.11;
      model.quad([-size, 0, size * 0.7], [size, random() * 0.03, size * 0.7], [size, 0, -size * 0.7], [-size, random() * 0.03, -size * 0.7]);
    }
  }
  model.at(0, 0, 0);
  if (place === 1) {
    return;
  }
  // Icicles under the ledge where the cold gets in.
  model.use({ map: "plain", colour: "#c8edf5" });
  const edge = outlinePoints(1.85, 14);
  for (let index = 0; index < 90; index += 1) {
    const piece = Math.floor(random() * (edge.length - 1));
    const share = random();
    const x = edge[piece][0] * (1 - share) + edge[piece + 1][0] * share;
    const z = edge[piece][1] * (1 - share) + edge[piece + 1][1] * share;
    if (x > 0 && z > ledgeFrom) {
      const length = 0.15 + random() * 0.5;
      model.lathe(x, 5.6 - length, z, [[0, 0], [0.035, length * 0.7], [0.06, length]], { segments: 5 });
    }
  }
}

/* ---- Everything upstairs ---- */

// In two parts, so that what a camera looking down through a window can't see needn't be drawn.
export const UPSTAIRS_PARTS = {
  near(model, wayDown = null) {
    addGround(model, halves(), wayDown);
    addSunkenEdge(model);
    addDecks(model);
    addFloorWindows(model);
    for (const [x, z, floor] of COLUMNS[1]) {
      addDashColumn(model, x, floor, z, 3.6, 0);
    }
    COLUMNS[2].forEach(([x, z, floor], index) => { addGlowColumn(model, x, floor, z, 3.2, [2.7, 2.2, 2.5, 2.4][index]); });
  },
  far(model, wayDown = null) {
    addOuterWall(model, halves());
    addAlcoves(model);
    addDome(model);
    addWall(model, wayDown);
    addDoorBlock(model, wayDown);
    FUSES.forEach(([x, z], index) => { addTube(model, x, z, index); });
    addFigureMural(model);
  },
  // The furniture of each room, so the smallest level can leave out the room you aren't in.
  darkThings(model) {
    // Two more servers with white skirts on the long deck, as seen through the window.
    for (const x of [-9.6, -16.4]) {
      addDashColumn(model, x, DARK_DECK, -20.8, 3.4, 0, { hasSkirt: true });
    }
    addBooth(model, TERMINALS[1], 30);
    addClutter(model, 1);
  },
  lightThings(model) {
    addBooth(model, TERMINALS[2], 31);
    addClutter(model, 2);
  },
};

export function addFigureMural(model) {
  // The tall painted figure on the hull over the light room's wall.
  model.at(-3.4, 11.2, -13.6, 1.35, 0.62);
  model.use({ map: "sheet", mode: "blend", colour: "#1d6468", alpha: 0.75 });
  model.decal("figureMural", 0, 0, 0, 6, 6.8);
  model.at(0, 0, 0);
}
