// Explore: the square of the Outskirts, behind and to the left of the lake:
// the round fountain, dry and full of grass, with its steps and three robed stone
// figures, the cobbles with the broken sheet of asphalt on them, old lorries and
// the stumps of fallen walls. The curved row of houses is in edz-around-crescent.js
// and the building with the arches in edz-around-arcade.js.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { distanceToPath } from "./around-kit.js";
import { STREETS } from "./edz-around-ground.js";
import { ARCADE, SEED, SQUARE, arcadeToWorld } from "./edz-around-plan.js";
import { LOOK } from "./edz-around-look.js";
import { addBus, addCar, addContainer, addLorry } from "./edz-around-wrecks.js";

const FOUNTAIN = { x: SQUARE.x, z: SQUARE.z, radius: 9.6 };
// The three pedestals stand on the rim. Angles are seen from above, 0 toward
// +z and on toward +x.
const FIGURES = [
  { angle: 1.2, turn: 1.5, pose: "reaching" },
  { angle: 3.3, turn: 1.4, pose: "jug" },
  { angle: 5.4, turn: 2.65, pose: "headless" },
];
// How much larger than their measures below the figures are, and how high over
// the square they stand.
const FIGURE_SIZE = 1.3;
const FIGURE_FOOT = 2.4;
// The top of the rim, the fill inside it, and how far out the lowest step lies.
const RIM_HEIGHT = 0.98;
const STEPS_OUT = 1.95;

// Where a place on the square is, by its angle and distance from the middle.
export function squarePlace(angle, away) {
  return [SQUARE.x + Math.sin(angle) * away, SQUARE.z + Math.cos(angle) * away];
}

/* ------------------------------------------------------------------ */
/* The figures                                                          */
/* ------------------------------------------------------------------ */

// The robe's width and depth at heights from the hem to the neck.
const ROBE = [
  [0, 0.6, 0.52], [0.25, 0.56, 0.5], [0.8, 0.5, 0.44], [1.4, 0.47, 0.41], [1.95, 0.5, 0.4], [2.35, 0.45, 0.36], [2.65, 0.37, 0.3],
  [2.95, 0.42, 0.33], [3.25, 0.5, 0.34], [3.45, 0.5, 0.28], [3.58, 0.32, 0.2], [3.7, 0.15, 0.15], [3.88, 0.13, 0.14],
];

// Rounds a bent line: puts `parts` places on each leg of `points`, with the
// radii to match.
function roundLine(points, radii, parts) {
  const places = [];
  const widths = [];
  for (let leg = 0; leg < points.length - 1; leg += 1) {
    const before = points[Math.max(0, leg - 1)];
    const after = points[Math.min(points.length - 1, leg + 2)];
    for (let part = 0; part < parts; part += 1) {
      const share = part / parts;
      places.push([0, 1, 2].map(function bend(axis) {
        const start = points[leg][axis];
        const end = points[leg + 1][axis];
        const startWay = (end - before[axis]) * 0.4;
        const endWay = (after[axis] - start) * 0.4;
        const square = share * share;
        const cube = square * share;
        return (2 * cube - 3 * square + 1) * start + (cube - 2 * square + share) * startWay + (3 * square - 2 * cube) * end + (cube - square) * endWay;
      }));
      widths.push(radii[leg] + (radii[leg + 1] - radii[leg]) * share);
    }
  }
  places.push(points[points.length - 1]);
  widths.push(radii[radii.length - 1]);
  return { places, widths };
}

// Hands pieces on to a builder larger, and with their foot at `lift`.
function makeLarger(builder, size, lift) {
  // One place, larger.
  function grow(place) {
    return [place[0] * size, lift + place[1] * size, place[2] * size];
  }
  return {
    sheet(columns, rows, placeAt, lookAt, look) {
      builder.sheet(columns, rows, function larger(column, row) {
        return grow(placeAt(column, row));
      }, lookAt, look);
    },
    tube(points, radii, sides, look) {
      builder.tube(points.map(grow), radii.map(function wider(radius) { return radius * size; }), sides, look);
    },
    turned(pointX, pointZ, profile, sides, look) {
      builder.turned(pointX * size, pointZ * size, profile.map(function wider(row) { return [row[0] * size, lift + row[1] * size]; }), sides, look);
    },
  };
}

// One stone figure in a long robe, nearly six metres tall, on its round pedestal.
// `pose` is "reaching", "jug" or "headless".
function addFigure(plainBuilder, figure, quality) {
  const [pointX, pointZ] = squarePlace(figure.angle, FOUNTAIN.radius + 0.35);
  plainBuilder.moveTo(pointX, SQUARE.height, pointZ, figure.turn);
  let sides = 28;
  let parts = 2;
  if (quality !== "high") {
    parts = 1;
  }
  if (quality === "medium") {
    sides = 18;
  } else if (quality === "low") {
    sides = 7;
  }
  const pedestal = [[1.5, -1], [1.5, 1.02], [1.42, 1.12], [1.35, 1.14], [1.35, 2.12], [1.44, 2.18], [1.46, 2.34], [1.4, FIGURE_FOOT - 0.02], [0, FIGURE_FOOT]];
  plainBuilder.turned(0, 0, pedestal, sides, LOOK.pedestal);
  const builder = makeLarger(plainBuilder, FIGURE_SIZE, FIGURE_FOOT);
  // Its measures count from its own foot.
  const foot = 0;
  if (quality !== "low") {
    // The low block of stone it was cut out of.
    builder.turned(0, 0, [[0.72, -0.02], [0.74, 0.1], [0.66, 0.16], [0, 0.17]], 9, LOOK.statue);
  }
  const kept = ROBE.slice();
  if (figure.pose === "headless") {
    kept.length = 10;
  }
  // More rows between the ones drawn up above, for rounder cloth.
  const rows = [];
  for (let leg = 0; leg < kept.length - 1; leg += 1) {
    for (let part = 0; part < parts; part += 1) {
      const share = part / parts;
      rows.push([0, 1, 2].map(function between(column) {
        const eased = share * share * (3 - 2 * share);
        if (column === 0) {
          return kept[leg][0] + (kept[leg + 1][0] - kept[leg][0]) * share;
        }
        return kept[leg][column] + (kept[leg + 1][column] - kept[leg][column]) * eased;
      }));
    }
  }
  rows.push(kept[kept.length - 1]);
  // How deep the robe's folds lie at a place: they fall from the hip, and more
  // are drawn across from one shoulder.
  function foldAt(angle, height) {
    const cloth = Math.max(0, 1 - height / 3.3);
    const hanging = 0.13 * cloth * Math.sin(angle * 7 + height * 0.7 + figure.angle * 3) + 0.07 * cloth * Math.sin(angle * 13 + height * 1.9);
    const drawn = 0.05 * Math.sin((height * 3.1 + Math.sin(angle + 0.6) * 1.5) * 4) * smoothStep(1, 1.7, height) * (1 - smoothStep(3, 3.4, height));
    return hanging + drawn;
  }
  const lean = { reaching: 0.12, jug: -0.08, headless: 0.05 }[figure.pose];
  // How far the figure leans to the side at a height.
  function sway(height) {
    return Math.sin(height * 0.95 + 0.4) * 0.1 + lean * height * 0.12;
  }
  builder.sheet(sides, rows.length - 1, function placeAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const [height, wide, deep] = rows[row];
    const fold = 1 + foldAt(angle, height);
    let rise = 0;
    if (figure.pose === "headless" && row === rows.length - 1) {
      rise = -0.5 * fractalNoise(column * 0.6, 3, SEED + 111, 2);
    }
    return [Math.sin(angle) * wide * fold + sway(height), foot + height + rise, Math.cos(angle) * deep * fold];
  }, function lookAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const height = rows[row][0];
    // Dark in the folds.
    return { spot: [(column / sides) * 1.4, height / 2.4], shade: 0.84 + 2.7 * foldAt(angle, height) + 0.2 * fractalNoise(column * 0.5, row * 0.8, SEED + 113, 2) };
  }, LOOK.statue);
  // A cloth across the chest and over the shoulder.
  builder.tube([[-0.4 + sway(2.5), foot + 2.35, 0.22], [0 + sway(2.8), foot + 2.8, 0.38], [0.34 + sway(3.3), foot + 3.4, 0.16], [0.36 + sway(3.2), foot + 3.1, -0.24], [0.3 + sway(2), foot + 1.9, -0.4]], [0.06, 0.1, 0.13, 0.12, 0.05], 6, LOOK.statue);
  // An arm, a hanging sleeve or a hand, rounded as far as there is power for it.
  function addLimb(points, radii) {
    let parts = 3;
    let around = 9;
    if (quality !== "high") {
      parts = 2;
      around = 7;
    }
    if (quality === "low") {
      parts = 1;
      around = 5;
    }
    const line = roundLine(points, radii, parts);
    builder.tube(line.places, line.widths, around, LOOK.statue);
  }
  const shoulder = foot + 3.36;
  const middle = sway(3.4);
  if (figure.pose === "headless") {
    addLimb([[middle - 0.42, shoulder, 0], [middle - 0.6, shoulder - 0.4, 0.05], [middle - 0.58, shoulder - 0.75, 0.16]], [0.17, 0.14, 0.1]);
    return;
  }
  // Neck, head and hair.
  let nod = 0.1;
  if (figure.pose === "reaching") {
    nod = -0.24;
  }
  builder.turned(sway(3.9), nod * 0.6, [[0, foot + 3.84], [0.13, foot + 3.9], [0.19, foot + 4.02], [0.215, foot + 4.17], [0.21, foot + 4.3], [0.155, foot + 4.43], [0, foot + 4.49]], 12, LOOK.statue);
  if (quality === "high") {
    // Nose, brow and chin, and two fingers' worth of hair at the sides.
    const face = nod * 0.6;
    builder.tube([[sway(3.9), foot + 4.32, face + 0.2], [sway(3.9), foot + 4.2, face + 0.25], [sway(3.9), foot + 4.17, face + 0.2]], [0.02, 0.035, 0.02], 5, LOOK.statue);
    builder.tube([[sway(3.9) - 0.15, foot + 4.29, face + 0.13], [sway(3.9), foot + 4.31, face + 0.21], [sway(3.9) + 0.15, foot + 4.29, face + 0.13]], [0.02, 0.035, 0.02], 5, LOOK.statue);
    builder.tube([[sway(3.9) - 0.09, foot + 4.03, face + 0.15], [sway(3.9), foot + 4.01, face + 0.2], [sway(3.9) + 0.09, foot + 4.03, face + 0.15]], [0.02, 0.045, 0.02], 5, LOOK.statue);
    for (const side of [-1, 1]) {
      builder.tube([[sway(3.9) + side * 0.12, foot + 4.44, face], [sway(3.9) + side * 0.22, foot + 4.24, face - 0.02], [sway(3.9) + side * 0.18, foot + 3.98, face - 0.1], [sway(3.9) + side * 0.14, foot + 3.7, face - 0.14]], [0.04, 0.07, 0.06, 0.03], 6, LOOK.statue);
    }
  }
  builder.turned(sway(3.9), nod * 0.6 - 0.2, [[0, foot + 4.08], [0.13, foot + 4.14], [0.14, foot + 4.28], [0, foot + 4.36]], 8, LOOK.statue);
  if (figure.pose === "reaching") {
    // Both arms up and out, one hand gone.
    addLimb([[middle - 0.42, shoulder, 0], [middle - 0.86, shoulder + 0.22, 0.12], [middle - 0.98, shoulder + 0.85, 0.2], [middle - 0.8, shoulder + 1.25, 0.24]], [0.2, 0.15, 0.1, 0.06]);
    addLimb([[middle + 0.42, shoulder, 0], [middle + 0.92, shoulder + 0.06, 0.14], [middle + 1.18, shoulder + 0.5, 0.24]], [0.2, 0.15, 0.09]);
    addLimb([[middle - 0.6, shoulder + 0.02, 0.05], [middle - 0.72, shoulder - 0.6, 0], [middle - 0.6, shoulder - 1.2, -0.05]], [0.12, 0.1, 0.03]);
    return;
  }
  // One arm holds a jug on the head, the other lies on the breast.
  addLimb([[middle - 0.42, shoulder, 0], [middle - 0.72, shoulder + 0.42, 0.06], [middle - 0.44, shoulder + 1.02, 0.1], [middle - 0.16, shoulder + 1.3, 0.1]], [0.19, 0.14, 0.1, 0.07]);
  addLimb([[middle + 0.42, shoulder, 0], [middle + 0.66, shoulder - 0.5, 0.12], [middle + 0.3, shoulder - 0.34, 0.4], [middle - 0.02, shoulder - 0.2, 0.42]], [0.19, 0.15, 0.1, 0.07]);
  builder.turned(sway(3.9), 0.06, [[0.1, foot + 4.5], [0.27, foot + 4.66], [0.29, foot + 4.82], [0.15, foot + 5], [0.21, foot + 5.1], [0.1, foot + 5.09]], 10, LOOK.statue);
}

/* ------------------------------------------------------------------ */
/* Fountain, cobbles and road slabs                                     */
/* ------------------------------------------------------------------ */

// The fountain: four cracked steps up to a broad flat rim, and earth with dry
// grass where the water was.
function addFountain(builder, quality) {
  let sides = 72;
  if (quality === "medium") {
    sides = 40;
  } else if (quality === "low") {
    sides = 20;
  }
  builder.moveTo(0, 0, 0);
  const base = SQUARE.height;
  const { x, z, radius } = FOUNTAIN;
  const out = radius + STEPS_OUT;
  const profile = [
    [out + 0.03, -0.3], [out, 0.2], [out - 0.05, 0.24], [out - 0.52, 0.26], [out - 0.55, 0.45], [out - 0.6, 0.49], [out - 1.06, 0.51], [out - 1.09, 0.7], [out - 1.14, 0.74],
    [out - 1.6, 0.76], [out - 1.63, 0.93], [out - 1.68, RIM_HEIGHT], [radius - 0.93, RIM_HEIGHT + 0.02], [radius - 1, 0.92], [radius - 1.02, 0.5],
  ];
  const isTread = [true, false, true, true, false, true, true, false, true, true, false, true, true, false, false];
  builder.sheet(sides, profile.length - 1, function placeAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const level = Math.floor(row / 3);
    // Whole blocks have sunk, and corners are broken off.
    const block = 0.05 * (fractalNoise(Math.floor((column % sides) / 3) * 1.7, level * 3.1, SEED + 114, 2) - 0.5);
    const chip = fractalNoise((column % sides) * 0.7 + 3, row * 0.6, SEED + 115, 2);
    const drop = 0.3 * Math.max(0, chip - 0.56);
    const away = profile[row][0] + block - drop * 0.8;
    return [x + Math.sin(angle) * away, base + profile[row][1] + (block * 1.2 - drop) * Math.min(1, row), z + Math.cos(angle) * away];
  }, function lookAt(column, row) {
    let shade = 1.08;
    if (!isTread[row]) {
      shade = 0.6;
    }
    // Grime gathers where a step meets the next.
    const joint = 0.82 + 0.36 * fractalNoise((column % sides) * 0.5, row, SEED + 117, 2);
    return { spot: [(column / sides) * 17, row * 0.13], shade: shade * joint };
  }, LOOK.warmStone);
  if (quality !== "low") {
    // Upright joints between the blocks of each step.
    for (let level = 0; level < 4; level += 1) {
      const count = 34 - level * 2;
      for (let joint = 0; joint < count; joint += 1) {
        const angle = ((joint + (level % 2) * 0.5) / count) * Math.PI * 2 + 0.03 * Math.sin(joint * 7);
        const away = out - level * 0.545;
        const bottom = base + level * 0.25 - 0.02;
        const half = 0.018;
        const front = [angle - half / away, angle + half / away].map(function lay(place) { return [x + Math.sin(place) * (away + 0.012), z + Math.cos(place) * (away + 0.012)]; });
        builder.panel([[front[0][0], bottom, front[0][1]], [front[1][0], bottom, front[1][1]], [front[1][0], bottom + 0.21, front[1][1]], [front[0][0], bottom + 0.21, front[0][1]]], LOOK.gloom);
      }
    }
  }
  // The earth inside, humped where it has heaped up.
  const rows = 5;
  const around = Math.round(sides / 2);
  builder.sheet(around, rows, function placeAt(column, row) {
    const angle = (column / around) * Math.PI * 2;
    const away = (radius - 0.98) * (1 - row / rows);
    const pointX = x + Math.sin(angle) * away;
    const pointZ = z + Math.cos(angle) * away;
    return [pointX, base + fillHeight(pointX, pointZ), pointZ];
  }, function lookAt(column, row) {
    const angle = (column / around) * Math.PI * 2;
    const away = 1 - row / rows;
    return { spot: [Math.sin(angle) * away * 1.4, Math.cos(angle) * away * 1.4], shade: 0.8 + 0.4 * fractalNoise(column, row, SEED + 118, 2) };
  }, LOOK.earth);
}

// How high the earth inside the fountain lies over the square.
function fillHeight(pointX, pointZ) {
  return RIM_HEIGHT - 0.24 + 0.36 * fractalNoise(pointX * 0.2 + 9, pointZ * 0.2 + 3, SEED + 119, 2);
}

// The top of the fountain at a place, for whoever floats over it, or null beside
// it.
export function fountainTop(pointX, pointZ) {
  const away = Math.hypot(pointX - FOUNTAIN.x, pointZ - FOUNTAIN.z);
  if (away > FOUNTAIN.radius + STEPS_OUT + 0.2) {
    return null;
  }
  if (away < FOUNTAIN.radius - 0.98) {
    return SQUARE.height + fillHeight(pointX, pointZ);
  }
  return SQUARE.height + RIM_HEIGHT * (1 - smoothStep(FOUNTAIN.radius + 0.2, FOUNTAIN.radius + STEPS_OUT + 0.2, away));
}

// The cobbles: a round field on the square, following the ground.
export function addCobbles(builder, heightAt, quality) {
  let sides = 54;
  let rows = 9;
  if (quality === "low") {
    sides = 18;
    rows = 2;
  }
  builder.moveTo(0, 0, 0);
  const inner = FOUNTAIN.radius + STEPS_OUT - 0.2;
  builder.sheet(sides, rows, function placeAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const edge = SQUARE.radius - 0.6 + 2.6 * fractalNoise(Math.sin(angle) * 3 + 5, Math.cos(angle) * 3 + 5, SEED + 119, 2);
    const away = inner + (edge - inner) * (row / rows);
    const [pointX, pointZ] = squarePlace(angle, away);
    let lift = 0.12;
    if (row === rows) {
      lift = -0.15;
    }
    return [pointX, heightAt(pointX, pointZ) + lift, pointZ];
  }, function lookAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const [pointX, pointZ] = squarePlace(angle, inner + 17 * (row / rows));
    return { spot: [pointX / LOOK.cobbles.tile, pointZ / LOOK.cobbles.tile], shade: 0.7 + 0.5 * fractalNoise(pointX * 0.13, pointZ * 0.13, SEED + 121, 3) };
  }, LOOK.cobbles);
}

// The bare earth and broken paving between the houses: a sheet over the ground
// of the town whose edges run under the grass.
export function addTownFloor(builder, heightAt, quality) {
  let columns = 26;
  let rows = 18;
  if (quality === "low") {
    columns = 10;
    rows = 8;
  }
  const area = { left: -13, right: 106, far: 23, near: 106 };
  builder.moveTo(0, 0, 0);
  builder.sheet(columns, rows, function placeAt(column, row) {
    const pointX = area.left + (column / columns) * (area.right - area.left);
    const pointZ = area.near + (row / rows) * (area.far - area.near);
    let lift = 0.07;
    if (column === 0 || row === 0 || column === columns || row === rows) {
      lift = -0.5;
    } else if (fractalNoise(pointX * 0.12, pointZ * 0.12, SEED + 127, 2) > 0.62) {
      lift = -0.25;
    }
    // It stays well under the streets, or both would shimmer from high up.
    for (const street of STREETS) {
      if (distanceToPath(street, pointX, pointZ) < 6) {
        lift = -0.5;
      }
    }
    return [pointX, heightAt(pointX, pointZ) + lift, pointZ];
  }, function lookAt(column, row) {
    const pointX = area.left + (column / columns) * (area.right - area.left);
    const pointZ = area.near + (row / rows) * (area.far - area.near);
    return { spot: [pointX / LOOK.earth.tile, pointZ / LOOK.earth.tile], shade: 0.6 + 0.6 * fractalNoise(pointX * 0.09, pointZ * 0.09, SEED + 129, 3) };
  }, LOOK.earth);
}

// A street of cobbles along a path of [x, z] corners.
export function addStreet(builder, path, halfWidth, heightAt, step) {
  builder.moveTo(0, 0, 0);
  const places = [];
  for (let leg = 0; leg < path.length - 1; leg += 1) {
    const length = Math.hypot(path[leg + 1][0] - path[leg][0], path[leg + 1][1] - path[leg][1]);
    const count = Math.max(1, Math.round(length / step));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      places.push([path[leg][0] + (path[leg + 1][0] - path[leg][0]) * share, path[leg][1] + (path[leg + 1][1] - path[leg][1]) * share]);
    }
  }
  places.push(path[path.length - 1]);
  const across = [-1, -0.88, -0.3, 0.3, 0.88, 1];
  // A place on the street, from its column and row.
  function placeOf(column, row) {
    const here = places[row];
    const before = places[Math.max(0, row - 1)];
    const after = places[Math.min(places.length - 1, row + 1)];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
    const wide = halfWidth * (0.82 + 0.36 * fractalNoise(row * 0.5, column, SEED + 123, 2));
    const pointX = here[0] + ((after[1] - before[1]) / length) * across[column] * wide;
    const pointZ = here[1] - ((after[0] - before[0]) / length) * across[column] * wide;
    return [pointX, pointZ];
  }
  builder.sheet(5, places.length - 1, function placeAt(column, row) {
    const [pointX, pointZ] = placeOf(5 - column, row);
    let lift = 0.17;
    if (column === 0 || column === 5 || row === 0 || row === places.length - 1) {
      // Its edges and its two ends run out under the grass.
      lift = -0.2;
    }
    return [pointX, heightAt(pointX, pointZ) + lift, pointZ];
  }, function lookAt(column, row) {
    const [pointX, pointZ] = placeOf(5 - column, row);
    return { spot: [pointX / LOOK.cobbles.tile, pointZ / LOOK.cobbles.tile], shade: 0.62 + 0.5 * fractalNoise(pointX * 0.16, pointZ * 0.16, SEED + 125, 3) };
  }, LOOK.cobbles);
}

// Where a place lies on the picture of the asphalt, seen from above.
function flatSpot(place) {
  return [place[0] / LOOK.asphalt.tile, place[2] / LOOK.asphalt.tile];
}

// Slabs of the old road, cracked loose and lying on the cobbles.
export function addRoadSlabs(builder, random, heightAt, spots) {
  builder.moveTo(0, 0, 0);
  for (const spot of spots) {
    const corners = [];
    const count = 8 + Math.floor(random() * 4);
    const turn = random() * 6.3;
    // One edge has sunk between the cobbles, the other stands up a little.
    const lift = 0.12 + random() * 0.05;
    const tiltX = (random() - 0.5) * 0.045;
    const tiltZ = (random() - 0.5) * 0.045;
    const middle = heightAt(spot[0], spot[1]);
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const reach = spot[2] * (0.5 + 0.3 * fractalNoise(Math.cos(angle) * 1.6 + spot[0], Math.sin(angle) * 1.6 + spot[1], SEED + 137, 2) + random() * 0.5);
      const sideX = Math.cos(angle) * reach * 1.2;
      const sideZ = -Math.sin(angle) * reach * 0.95;
      const alongX = sideX * Math.cos(turn) + sideZ * Math.sin(turn);
      const alongZ = sideZ * Math.cos(turn) - sideX * Math.sin(turn);
      const pointX = spot[0] + alongX;
      const pointZ = spot[1] + alongZ;
      corners.push([pointX, Math.max(heightAt(pointX, pointZ) - 0.06, middle + lift + alongX * tiltX + alongZ * tiltZ), pointZ]);
    }
    const heart = [spot[0], middle + lift + 0.02, spot[1]];
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const top = [corners[index], corners[next], heart];
      builder.face(top, top.map(flatSpot), LOOK.asphalt, [1.08, 1.08, 0.96]);
      const here = corners[index];
      const after = corners[next];
      builder.panel([[here[0], here[1] - 0.24, here[2]], [after[0], after[1] - 0.24, after[2]], after, here], LOOK.asphalt, [0.4, 0.4, 0.6, 0.6]);
    }
    if (spot[2] > 1.9 && random() < 0.3) {
      // What is left of the white line down the road.
      const reach = spot[2] * 0.62;
      const lineX = Math.cos(turn);
      const lineZ = -Math.sin(turn);
      const line = [[-reach, 0.09], [reach, 0.09], [reach, -0.09], [-reach, -0.09]].map(function lay(place) {
        const alongX = lineX * place[0] - lineZ * place[1];
        const alongZ = lineZ * place[0] + lineX * place[1];
        return [spot[0] + alongX, heart[1] + 0.015 + (1 - Math.abs(place[0]) / reach) * 0.01, spot[1] + alongZ];
      });
      builder.panel(line, LOOK.concrete, [1.5, 1.3, 1.3, 1.5]);
    }
  }
}

// A sheet of asphalt that has broken into plates which still lie side by side.
// `options`: { columns, rows, placeAt(column, row) -> [x, z] with parts of a step
// allowed, keep(x, z) false where it is gone, shade }. Neighbours share their
// edges, so the cracks between them stay narrow.
export function addPlates(builder, random, heightAt, options) {
  builder.moveTo(0, 0, 0);
  const { columns, rows, placeAt, keep } = options;
  // A bent corner of the net of cracks.
  function bend(column, row) {
    const sideways = (fractalNoise(column * 1.9 + 4, row * 1.9, SEED + 141, 2) - 0.5) * 1.1;
    const onward = (fractalNoise(column * 1.9, row * 1.9 + 40, SEED + 143, 2) - 0.5) * 1.1;
    return placeAt(column + sideways, row + onward);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const heart = bend(column + 0.5, row + 0.5);
      if (!keep(heart[0], heart[1])) {
        continue;
      }
      const middle = heightAt(heart[0], heart[1]);
      const lift = 0.18 + random() * 0.06;
      const tiltX = (random() - 0.5) * 0.045;
      const tiltZ = (random() - 0.5) * 0.045;
      const corners = [];
      for (const share of [[0, 0], [0, 0.5], [0, 1], [0.5, 1], [1, 1], [1, 0.5], [1, 0], [0.5, 0]]) {
        const place = bend(column + share[0], row + share[1]);
        const offX = (place[0] - heart[0]) * 0.965;
        const offZ = (place[1] - heart[1]) * 0.965;
        corners.push([heart[0] + offX, Math.max(heightAt(place[0], place[1]) + 0.155, middle + lift + offX * tiltX + offZ * tiltZ), heart[1] + offZ]);
      }
      const light = options.shade * (0.86 + random() * 0.24);
      const top = [heart[0], middle + lift + 0.015, heart[1]];
      // Which way round the corners run depends on how the net is laid.
      const turn = (corners[2][0] - corners[0][0]) * (corners[6][2] - corners[0][2]) - (corners[2][2] - corners[0][2]) * (corners[6][0] - corners[0][0]);
      if (turn > 0) {
        corners.reverse();
      }
      for (let index = 0; index < corners.length; index += 1) {
        const here = corners[index];
        const after = corners[(index + 1) % corners.length];
        const piece = [here, after, top];
        builder.face(piece, piece.map(flatSpot), LOOK.asphalt, [light * 1.12, light * 1.12, light]);
        builder.panel([[here[0], here[1] - 0.16, here[2]], [after[0], after[1] - 0.16, after[2]], after, here], LOOK.asphalt, [0.3, 0.3, 0.55, 0.55]);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* What lies about                                                      */
/* ------------------------------------------------------------------ */

// A stump of thick old wall: a ragged upper edge along `points`, a list of
// [along, height], `thick` metres deep.
export function addStump(builder, points, thick) {
  const half = thick / 2;
  for (let index = 0; index < points.length - 1; index += 1) {
    const here = points[index];
    const next = points[index + 1];
    const waveHere = 0.2 * Math.sin(index * 2.3);
    const waveNext = 0.2 * Math.sin(index * 2.3 + 2.3);
    const spread = 1.25;
    builder.panel([[here[0], -1.5, half * spread + waveHere], [next[0], -1.5, half * spread + waveNext], [next[0], next[1], half * 0.8 + waveNext], [here[0], here[1], half * 0.8 + waveHere]], LOOK.damConcrete, [0.55, 0.55, 1, 1], index * 0.21);
    builder.panel([[next[0], -1.5, -half * spread + waveNext], [here[0], -1.5, -half * spread + waveHere], [here[0], here[1], -half * 0.8 + waveHere], [next[0], next[1], -half * 0.8 + waveNext]], LOOK.damConcrete, [0.55, 0.55, 1, 1], index * 0.27);
    builder.panel([[here[0], here[1], half * 0.8 + waveHere], [next[0], next[1], half * 0.8 + waveNext], [next[0], next[1], -half * 0.8 + waveNext], [here[0], here[1], -half * 0.8 + waveHere]], LOOK.mossRoofing);
  }
  for (const end of [[points[0], points[1], -1], [points[points.length - 1], points[points.length - 2], 1]]) {
    const place = end[0];
    let corners = [[place[0], -1.5, half * 1.25], [place[0], -1.5, -half * 1.25], [place[0], place[1], -half * 0.8], [place[0], place[1], half * 0.8]];
    if (end[2] < 0) {
      corners = corners.reverse();
    }
    builder.panel(corners, LOOK.damConcrete);
  }
}

// A street lamp with an old-fashioned lantern.
export function addLamp(builder, pointX, pointY, pointZ, lean) {
  builder.moveTo(pointX, pointY, pointZ);
  builder.tube([[0, -0.4, 0], [0, 0.6, 0], [lean * 0.4, 2, 0], [lean, 3.7, 0]], [0.11, 0.08, 0.05, 0.05], 6, LOOK.dark);
  builder.turned(lean, 0, [[0.05, 3.7], [0.16, 3.78], [0.21, 4.12], [0.24, 4.14], [0.05, 4.36], [0, 4.44]], 6, LOOK.gloom);
}

// What is left of a thick old wall: rough pale masonry that has broken off in
// steps, with brick where the outer stones have come away. `outline` is a list of
// [along, height], `thick` its depth at the foot, `level` 0 (plain) to 2.
export function addPaleWall(builder, pointX, pointY, pointZ, turn, outline, thick, level) {
  builder.moveTo(pointX, pointY, pointZ, turn);
  const from = outline[0][0];
  const length = outline[outline.length - 1][0] - from;
  const columns = Math.max(3, Math.round(length / [1.7, 0.8, 0.46][level]));
  const course = [1.3, 0.7, 0.42][level];
  const wide = length / columns;
  // How many courses still stand in each column.
  const standing = [];
  for (let column = 0; column < columns; column += 1) {
    const along = from + (column + 0.5) * wide;
    let leg = 0;
    while (leg < outline.length - 2 && along > outline[leg + 1][0]) {
      leg += 1;
    }
    const share = (along - outline[leg][0]) / (outline[leg + 1][0] - outline[leg][0]);
    const wanted = outline[leg][1] + (outline[leg + 1][1] - outline[leg][1]) * share;
    standing.push(Math.max(1, Math.round(wanted / course + (fractalNoise(column * 1.3 + pointX, 5, SEED + 145, 2) - 0.5) * 2.4)));
  }
  // One corner of the masonry, on the front (side 1) or the back (-1). Every stone
  // that meets there uses the same one, so no gap opens.
  function corner(column, row, side) {
    const rough = fractalNoise(column * 0.9 + pointX, row * 0.9 + side * 7 + 20, SEED + 147, 2) - 0.5;
    const drift = fractalNoise(column * 1.7 + pointZ, row * 1.7 + side * 3 + 40, SEED + 148, 2) - 0.5;
    const batter = 1 - 0.28 * Math.min(1, (row * course) / 6);
    let height = row * course + drift * course * 0.7;
    if (row === 0) {
      height = -0.7;
    }
    return [from + column * wide + rough * wide * 0.7, height, side * thick * 0.5 * batter + rough * 0.42 * Math.min(1, 0.4 + row * 0.3)];
  }
  // One stone's face, a little lighter or darker than the next.
  function stone(corners, column, row, light) {
    let look = LOOK.paleStone;
    if (fractalNoise(column * 0.5 + pointX * 0.3, row * 0.5 + 60, SEED + 149, 2) > 0.72) {
      look = LOOK.paleBrick;
    }
    const shade = light * (0.84 + 0.3 * fractalNoise(column * 2.3 + 9, row * 2.3 + pointZ, SEED + 150, 2)) * (0.72 + 0.28 * Math.min(1, row * course / 1.2));
    builder.panel(corners, look, [shade, shade, shade, shade], column * wide / look.tile);
  }
  for (let column = 0; column < columns; column += 1) {
    const rows = standing[column];
    for (let row = 0; row < rows; row += 1) {
      stone([corner(column, row, 1), corner(column + 1, row, 1), corner(column + 1, row + 1, 1), corner(column, row + 1, 1)], column, row, 1);
      stone([corner(column + 1, row, -1), corner(column, row, -1), corner(column, row + 1, -1), corner(column + 1, row + 1, -1)], column, row + 9, 1);
    }
    builder.panel([corner(column, rows, 1), corner(column + 1, rows, 1), corner(column + 1, rows, -1), corner(column, rows, -1)], LOOK.paleStone);
    // The broken ends where a neighbour is lower.
    for (const [next, edge, isRight] of [[column + 1, column + 1, true], [column - 1, column, false]]) {
      let low = 0;
      if (next >= 0 && next < columns) {
        low = standing[next];
      }
      for (let row = low; row < rows; row += 1) {
        const corners = [corner(edge, row, 1), corner(edge, row, -1), corner(edge, row + 1, -1), corner(edge, row + 1, 1)];
        if (!isRight) {
          corners.reverse();
        }
        stone(corners, column + 3, row, 0.86);
      }
    }
  }
  // Stones that fell from it, at its foot.
  for (let piece = 0; piece < level * 7; piece += 1) {
    const spread = fractalNoise(piece * 3.7 + pointX, 9, SEED + 152, 2);
    const other = fractalNoise(piece * 5.3 + pointZ, 19, SEED + 153, 2);
    let side = 1;
    if (piece % 2 === 0) {
      side = -1;
    }
    const size = 0.16 + 0.5 * other;
    builder.rock(from + ((piece + 0.5) / (level * 7)) * length, 0.2 - size * 0.4, side * (thick * 0.5 + 0.2 + spread * 1.3), size, piece * 2.1 + pointX, LOOK.rockRubble);
  }
}

// An advertising pillar: a drum with a lid and torn paper in bands.
function addPillar(builder, pointX, pointY, pointZ, look) {
  builder.moveTo(pointX, pointY, pointZ);
  builder.turned(0, 0, [[1.02, -0.4], [1.02, 0.24], [0.92, 0.28], [0.92, 0.8]], 14, look);
  builder.turned(0, 0, [[0.925, 0.8], [0.925, 1.02]], 14, LOOK.gloom);
  builder.turned(0, 0, [[0.92, 1.02], [0.92, 1.5]], 14, look);
  builder.turned(0, 0, [[0.925, 1.5], [0.925, 1.66]], 14, LOOK.gloom);
  builder.turned(0, 0, [[0.92, 1.66], [0.92, 2.1], [1.1, 2.16], [1.1, 2.28], [0.7, 2.44], [0, 2.52]], 14, look);
}

// Spikes of purple loosestrife in a clump.
export function addLoosestrife(builder, random, heightAt, pointX, pointZ, count) {
  builder.moveTo(0, 0, 0);
  for (let index = 0; index < count; index += 1) {
    const footX = pointX + (random() - 0.5) * 2.4;
    const footZ = pointZ + (random() - 0.5) * 2.4;
    const base = heightAt(footX, footZ);
    const tall = 0.8 + random() * 0.7;
    const turn = random() * 3;
    for (const angle of [turn, turn + 1.6]) {
      const sideX = Math.cos(angle);
      const sideZ = Math.sin(angle);
      builder.panel([[footX - sideX * 0.05, base, footZ - sideZ * 0.05], [footX + sideX * 0.05, base, footZ + sideZ * 0.05], [footX + sideX * 0.02, base + tall * 0.5, footZ + sideZ * 0.02], [footX - sideX * 0.02, base + tall * 0.5, footZ - sideZ * 0.02]], LOOK.stalk);
      builder.panel([[footX - sideX * 0.075, base + tall * 0.42, footZ - sideZ * 0.075], [footX + sideX * 0.075, base + tall * 0.42, footZ + sideZ * 0.075], [footX + sideX * 0.01, base + tall, footZ + sideZ * 0.01], [footX - sideX * 0.01, base + tall, footZ - sideZ * 0.01]], LOOK.loosestrife);
    }
  }
}

// Everything on the square but its cobbles and the houses.
export function addSquare(builder, random, quality, heightAt) {
  addFountain(builder, quality);
  for (const figure of FIGURES) {
    addFigure(builder, figure, quality);
  }
  const isLow = quality === "low";
  // A lorry's box on its trailer between the arches and the corner house, and
  // one by the way in from the street.
  addContainer(builder, -46.6, heightAt(-46.6, 38.8), 38.8, 1.28, 6.6, isLow);
  addContainer(builder, -20.6, heightAt(-20.6, 71.4), 71.4, -0.5, 7.4, isLow);
  addLorry(builder, -27, heightAt(-27, 82), 82, 0.12, isLow);
  addBus(builder, -44, heightAt(-44, 88), 88, 0.05, isLow, LOOK.signRed);
  // Fallen walls behind the headless figure and by the way out to the road.
  const lumps = [
    { x: -59.4, z: 80, turn: 0.62, thick: 1.4, outline: [[-5, 0.6], [-3.6, 1.8], [-2.2, 2.2], [-1.7, 5.2], [0.3, 6.1], [1.5, 5.3], [2, 2.6], [4.2, 2], [5.8, 0.5]] },
    { x: -52.4, z: 84.4, turn: 0.2, thick: 1.2, outline: [[-4, 0.5], [-2.6, 3.4], [-0.9, 3.9], [-0.3, 2.2], [1.6, 1.7], [3.4, 2.7], [4.8, 0.5]] },
    { x: -33.4, z: 88, turn: -0.35, thick: 1.2, outline: [[-3.6, 0.5], [-2, 2.7], [0.1, 2.4], [0.6, 1.4], [2.2, 3.2], [3.8, 0.5]] },
  ];
  for (const lump of lumps) {
    addPaleWall(builder, lump.x, heightAt(lump.x, lump.z) - 0.2, lump.z, lump.turn, lump.outline, lump.thick, { high: 2, medium: 1, low: 0 }[quality]);
  }
  addPlates(builder, random, heightAt, {
    columns: { high: 44, medium: 26, low: 14 }[quality], rows: { high: 5, medium: 3, low: 2 }[quality], shade: 1,
    placeAt(column, row) {
      return squarePlace((column / { high: 44, medium: 26, low: 14 }[quality]) * Math.PI * 2, 11.9 + (row / { high: 5, medium: 3, low: 2 }[quality]) * 8.6);
    },
    keep(pointX, pointZ) {
      const away = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
      return fractalNoise(pointX * 0.11 + 2, pointZ * 0.11 + 8, SEED + 151, 2) > 0.4 + (away - 12) * 0.018;
    },
  });
  const westPillar = arcadeToWorld(-2.6, 1.6);
  const eastPillar = arcadeToWorld(ARCADE.width + 1.6, 1.9);
  addPillar(builder, westPillar[0], heightAt(westPillar[0], westPillar[1]), westPillar[1], LOOK.greyTank);
  addPillar(builder, eastPillar[0], heightAt(eastPillar[0], eastPillar[1]), eastPillar[1], LOOK.rustRed);
  if (isLow) {
    return;
  }
  // A wreck at the foot of the torn houses, two more by the way in.
  const cars = [[4.93, 24.6, 1.9, false], [1.92, 21, 2.2, false], [0.62, 22, 0.9, true]];
  for (const car of cars) {
    const [pointX, pointZ] = squarePlace(car[0], car[1]);
    addCar(builder, pointX, heightAt(pointX, pointZ) + 0.1, pointZ, car[2], car[3]);
  }
  for (const lamp of [[2.95, 22.5, 0.1], [0.8, 17, -0.25], [4.5, 21.4, 0.05]]) {
    const [pointX, pointZ] = squarePlace(lamp[0], lamp[1]);
    addLamp(builder, pointX, heightAt(pointX, pointZ), pointZ, lamp[2]);
  }
}
