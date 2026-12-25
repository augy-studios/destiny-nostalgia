// Explore: the square of the Outskirts, behind and to the left of the lake:
// the round fountain with its steps and three robed stone figures, the curved
// terrace grown over with ivy, broken road slabs on the cobbles, lorry boxes,
// dead cars and the stumps of fallen walls.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { SEED, SQUARE } from "./edz-around-ground.js";
import { CELL, LOOK, SURFACE, TINT } from "./edz-around-look.js";
import { addChimney, addDormer, addFlatRoof, addWall, heightOfStorey, makeWall } from "./edz-around-houses.js";

const FOUNTAIN = { x: SQUARE.x, z: SQUARE.z, radius: 9.6 };
// The three pedestals stand on the rim. Angles are seen from above, 0 toward
// +z and on toward +x.
const FIGURES = [
  { angle: 2.3, turn: 2.6, pose: "reaching" },
  { angle: 4.35, turn: 4.35 - 1.9, pose: "jug" },
  { angle: 6.15, turn: 3.4, pose: "headless" },
];
// The terrace stands in the west, from the corner house in the north round to
// its broken end by the forest road.
const TERRACE = { from: 4.05, to: 5.62, inner: 27.5, outer: 36.5, pieces: 7 };

export const FOUNTAIN_WATER = { x: FOUNTAIN.x, z: FOUNTAIN.z, height: SQUARE.height + 0.42, radiusX: 8.55, radiusZ: 8.55, colour: "#3a3f24", steps: 40 };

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

// One stone figure in a long robe, about 4.4 m tall, on its round pedestal.
// `pose` is "reaching", "jug" or "headless".
function addFigure(builder, figure, quality) {
  const [pointX, pointZ] = squarePlace(figure.angle, FOUNTAIN.radius + 0.3);
  builder.moveTo(pointX, SQUARE.height, pointZ, figure.turn);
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
  builder.turned(0, 0, [[1.62, -1], [1.62, 1.28], [1.56, 1.4], [1.5, 1.42], [0, 1.43]], sides, LOOK.darkConcrete);
  const foot = 1.42;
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

// The ring of the fountain: three steps up to a broad rim, chipped.
function addFountain(builder, quality) {
  let sides = 56;
  if (quality === "medium") {
    sides = 40;
  } else if (quality === "low") {
    sides = 20;
  }
  builder.moveTo(0, 0, 0);
  const base = SQUARE.height;
  const { x, z, radius } = FOUNTAIN;
  const profile = [
    [radius + 1.5, -0.3], [radius + 1.5, 0.2], [radius + 0.9, 0.22], [radius + 0.9, 0.42], [radius + 0.35, 0.44], [radius + 0.35, 0.66], [radius - 0.85, 0.69], [radius - 0.95, 0.6], [radius - 0.95, 0.1],
  ];
  builder.sheet(sides, profile.length - 1, function placeAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const chip = fractalNoise(column * 0.7 + 3, row * 0.6, SEED + 115, 2);
    const drop = 0.13 * Math.max(0, chip - 0.52) * 4;
    return [x + Math.sin(angle) * profile[row][0], base + profile[row][1] - drop * Math.min(1, row * 0.4), z + Math.cos(angle) * profile[row][0]];
  }, function lookAt(column, row) {
    let shade = 1.02;
    if (row % 2 === 0) {
      shade = 0.72;
    }
    return { spot: [(column / sides) * 20, row * 0.21], shade: shade * (0.86 + 0.3 * fractalNoise(column * 0.5, row, SEED + 117, 2)) };
  }, LOOK.concrete);
  // The mound of earth that has filled its right half.
  builder.sheet(12, 4, function placeAt(column, row) {
    const angle = 0.2 + (column / 12) * 2.9 + 1.6;
    const away = (radius - 0.95) * (1 - row / 4);
    const lift = 0.4 + 0.24 * Math.sin((row / 4) * Math.PI * 0.5) * Math.sin((column / 12) * Math.PI);
    return [x + Math.sin(angle) * away, base + lift, z + Math.cos(angle) * away];
  }, function lookAt(column, row) {
    return { spot: [column * 0.13, row * 0.2], shade: 0.9 };
  }, LOOK.mossRoofing);
}

// The cobbles: a round field on the square, following the ground.
export function addCobbles(builder, heightAt, quality) {
  let sides = 40;
  let rows = 5;
  if (quality === "low") {
    sides = 18;
    rows = 2;
  }
  builder.moveTo(0, 0, 0);
  const inner = FOUNTAIN.radius + 1.3;
  builder.sheet(sides, rows, function placeAt(column, row) {
    const angle = (column / sides) * Math.PI * 2;
    const edge = SQUARE.radius - 0.6 + 2.6 * fractalNoise(Math.sin(angle) * 3 + 5, Math.cos(angle) * 3 + 5, SEED + 119, 2);
    const away = inner + (edge - inner) * (row / rows);
    const [pointX, pointZ] = squarePlace(angle, away);
    let lift = 0.09;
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

/* ------------------------------------------------------------------ */
/* The terrace                                                          */
/* ------------------------------------------------------------------ */

// The curved row of houses: a brick arcade below, two storeys over it, a rusty
// mansard and tall chimneys on the walls between the houses.
function addTerrace(builder, random, quality, heightAt) {
  const { from, to, inner, outer, pieces } = TERRACE;
  const storeys = 2;
  const wallTop = heightOfStorey(storeys + 1);
  let detail = 2;
  if (quality === "medium") {
    detail = 1;
  } else if (quality === "low") {
    detail = 0;
  }
  const middle = squarePlace((from + to) / 2, inner);
  const base = heightAt(middle[0], middle[1]) + 0.05;
  builder.moveTo(SQUARE.x, base, SQUARE.z);
  addTerraceRoof(builder, wallTop, detail);
  for (let piece = 0; piece < pieces; piece += 1) {
    builder.moveTo(SQUARE.x, base, SQUARE.z);
    const start = from + (piece / pieces) * (to - from);
    const end = from + ((piece + 1) / pieces) * (to - from);
    const mouth = [Math.sin(start), Math.cos(start), Math.sin(end), Math.cos(end)];
    // Seen from the square the end of each house is on the left.
    const corners = [[mouth[2] * inner, mouth[3] * inner], [mouth[0] * inner, mouth[1] * inner], [mouth[0] * outer, mouth[1] * outer], [mouth[2] * outer, mouth[3] * outer]];
    const plan = {
      storeys, wallTop, tint: [TINT.shade[0] * 0.66, TINT.shade[1] * 0.7, TINT.shade[2] * 0.76], blueFrom: 99, ruin: 0.95, roof: "mansard", roofLook: LOOK.rust, detail, groundCell: "arcade", roofInset: 3.4, holes: [], shift: piece * 0.3,
    };
    if (piece === 2) {
      plan.holes = [{ wall: 0, share: 0.4, wide: 1, storey: 1, high: 2 }];
      plan.ruin = 0.95;
    }
    if (piece === 4) {
      plan.holes = [{ wall: 0, share: 0.6, wide: 1, storey: 2, high: 1 }];
    }
    if (piece === pieces - 1) {
      plan.roof = "open";
      plan.ruin = 0.7;
    }
    const isAtEnd = piece === 0 || piece === pieces - 1;
    for (let side = 0; side < 4; side += 1) {
      const isParty = (side === 1 && piece > 0) || (side === 3 && piece < pieces - 1);
      if (isParty) {
        continue;
      }
      const wall = makeWall(corners[side], corners[(side + 1) % 4]);
      let blindPlan = Object.assign({}, plan, { wallNumber: side });
      if (side !== 0) {
        blindPlan = Object.assign(blindPlan, { isBlind: isAtEnd && side !== 2, groundCell: "ashlar", detail: Math.min(1, detail) });
      }
      addWall(builder, wall, blindPlan, random);
    }
    if (plan.roof === "mansard") {
      const front = makeWall(corners[0], corners[1]);
      for (const share of [0.27, 0.74]) {
        if (detail > 0 && random() < 0.82) {
          addDormer(builder, front, front.length * share, wallTop + 0.55, LOOK.terraceRoof);
        }
      }
    } else {
      addFlatRoof(builder, corners.map(function shrink(corner) { return [corner[0] * 0.995, corner[1] * 0.995]; }), wallTop - 2.6, Object.assign({}, plan, { isMossy: true }));
    }
    if (piece > 0 && piece !== 3) {
      const angle = start;
      const away = (inner + outer) / 2;
      addChimney(builder, Math.sin(angle) * away, wallTop - 0.4, Math.cos(angle) * away, 4.6, 4.9, angle - Math.PI / 2, random, detail);
    }
  }
}

// The rusty mansard of the terrace, one curved sheet that sags between the
// chimneys, with a few holes rusted through its steep side.
function addTerraceRoof(builder, wallTop, detail) {
  const { from, to, inner, outer, pieces } = TERRACE;
  const end = to - (to - from) / pieces;
  const profile = [[inner - 0.34, 0], [inner + 0.24, 0.95], [inner + 1, 2.55], [inner + 1.2, 2.75], [(inner + outer) / 2, 3.9], [outer - 1.2, 2.75], [outer - 1, 2.55], [outer + 0.34, 0]];
  let columns = 24;
  if (detail === 0) {
    columns = 12;
  }
  builder.sheet(columns, profile.length - 1, function placeAt(column, row) {
    const angle = end + (column / columns) * (from - end);
    const sag = 0.34 * fractalNoise(column * 0.55, row * 0.3, SEED + 131, 2) * Math.min(1, row) * Math.min(1, 7 - row);
    return [Math.sin(angle) * profile[row][0], wallTop + profile[row][1] - sag, Math.cos(angle) * profile[row][0]];
  }, function lookAt(column, row) {
    const along = (column / columns) * (end - from) * inner;
    const up = [0, 1.1, 2.9, 3.2, 6.8, 10.4, 10.7, 13.6][row];
    return { spot: [along / LOOK.rust.tile, up / LOOK.rust.tile], shade: 0.78 + 0.4 * fractalNoise(column * 0.5, row * 0.6, SEED + 133, 2) };
  }, LOOK.terraceRoof);
  // Its last gable, over the house that has fallen in.
  for (const angle of [from, end]) {
    const rim = profile.map(function lift(place) {
      return [Math.sin(angle) * place[0], wallTop + place[1], Math.cos(angle) * place[0]];
    });
    builder.panel(rim, LOOK.brick);
  }
}

/* ------------------------------------------------------------------ */
/* What lies about                                                      */
/* ------------------------------------------------------------------ */

// The outline of a car or van from the side, nose to the right: [along, up].
function carOutline(isVan) {
  if (isVan) {
    return [[-2.1, 0.34], [2.02, 0.34], [2.16, 0.62], [2.1, 1.02], [1.86, 1.2], [1.36, 2.02], [1.16, 2.12], [-1.96, 2.14], [-2.12, 1.98], [-2.16, 1.1]];
  }
  return [[-2.02, 0.32], [1.96, 0.3], [2.1, 0.5], [2.02, 0.74], [1.2, 0.9], [0.98, 0.95], [0.36, 1.38], [0.12, 1.44], [-1.02, 1.42], [-1.3, 1.32], [-1.82, 0.94], [-2.08, 0.84], [-2.12, 0.55]];
}

// A dead car, sunk on its wheels: a rounded body with dark windows, moss on its
// roof and bonnet and nothing left of its lamps.
export function addCar(builder, pointX, pointY, pointZ, turn, isVan) {
  builder.moveTo(pointX, pointY - 0.12, pointZ, turn);
  const outline = carOutline(isVan);
  let waist = 0.96;
  let slope = 0.42;
  let widest = 0.79;
  let windows = [[[-1.24, 0.96], [-0.5, 0.96], [-0.5, 1.34], [-1.02, 1.32]], [[-0.4, 0.96], [0.78, 0.96], [0.28, 1.32], [-0.4, 1.34]]];
  if (isVan) {
    waist = 1.2;
    slope = 0.13;
    widest = 0.84;
    windows = [[[0.42, 1.2], [1.58, 1.2], [1.2, 1.92], [0.42, 1.94]], [[-1.7, 1.3], [-0.2, 1.3], [-0.2, 1.88], [-1.7, 1.88]]];
  }
  // How far out the side is at a height.
  function halfWidth(up) {
    return widest - Math.max(0, up - waist) * slope;
  }
  for (const side of [-1, 1]) {
    // The side in two parts, below and above the waist, so that it bends in.
    function lay(places, out) {
      const corners = places.map(function lift(place) {
        return [place[0], place[1], (halfWidth(place[1]) + out) * side];
      });
      if (side < 0) {
        corners.reverse();
      }
      return corners;
    }
    const below = outline.filter(function isLow(place) { return place[1] <= waist; });
    const above = outline.filter(function isHigh(place) { return place[1] >= waist - 0.08; });
    builder.panel(lay(below, 0), LOOK.car, null, 0.3);
    builder.panel(lay(above, 0), LOOK.car, null, 0.3);
    for (const glass of windows) {
      builder.panel(lay(glass, 0.012), LOOK.dark);
    }
    // The sill under the doors, and the wheels in their dark arches.
    builder.panel(lay([[-0.9, 0.3], [0.86, 0.3], [0.86, 0.4], [-0.9, 0.4]], 0.03), LOOK.gloom);
    for (const wheel of [-1.3, 1.24]) {
      const arch = [];
      const rim = [];
      const hub = [];
      for (let step = 0; step < 8; step += 1) {
        const angle = (step / 8) * Math.PI * 2;
        const across = Math.cos(angle);
        const up = Math.sin(angle);
        arch.push([wheel + across * 0.42, Math.max(0.3, 0.38 + up * 0.4)]);
        rim.push([wheel + across * 0.32, 0.31 + up * 0.32]);
        hub.push([wheel + across * 0.17, 0.31 + up * 0.17]);
      }
      builder.panel(lay(arch, 0.008), LOOK.dark);
      builder.panel(lay(rim, 0.024), LOOK.gloom);
      builder.panel(lay(hub, 0.032), LOOK.redIron);
    }
  }
  const moss = { surface: SURFACE.roofing, tile: 3, colour: [0.72, 0.78, 0.5] };
  for (let index = 0; index < outline.length; index += 1) {
    const here = outline[index];
    const next = outline[(index + 1) % outline.length];
    const steep = Math.abs(next[1] - here[1]) / Math.hypot(next[0] - here[0], next[1] - here[1]);
    let look = LOOK.car;
    // The windscreen and the rear window slope, roof and bonnet lie flat.
    if (index > 0 && here[1] > 0.9 && next[1] > 0.9 && steep > 0.4 && Math.abs(next[1] - here[1]) > 0.3) {
      look = LOOK.dark;
    } else if (index > 0 && steep < 0.3 && here[1] > 0.7) {
      look = moss;
    }
    builder.panel([[here[0], here[1], halfWidth(here[1])], [here[0], here[1], -halfWidth(here[1])], [next[0], next[1], -halfWidth(next[1])], [next[0], next[1], halfWidth(next[1])]], look);
  }
}

// A lorry's steel box on the ground, grass growing on its lid.
function addContainer(builder, pointX, pointY, pointZ, turn, length) {
  builder.moveTo(pointX, pointY, pointZ, turn);
  builder.box(length, 2.5, 2.4, 0, 0.35, 0, LOOK.container, 0, true);
  builder.box(length + 0.06, 0.62, 2.46, 0, 0.4, 0, { surface: SURFACE.metal, tile: 2.2, colour: [0.24, 0.31, 0.36] });
  for (const edge of [-1, 1]) {
    builder.beam([edge * length / 2, 0.35, 1.2], [edge * length / 2, 2.85, 1.2], 0.16, LOOK.container);
    builder.beam([edge * length / 2, 0.35, -1.2], [edge * length / 2, 2.85, -1.2], 0.16, LOOK.container);
    builder.beam([-length / 2, 2.85, edge * 1.2], [length / 2, 2.85, edge * 1.2], 0.16, LOOK.container);
  }
  builder.panel([[-length / 2 + 0.1, 2.9, 1.1], [length / 2 - 0.1, 2.9, 1.1], [length / 2 - 0.1, 2.9, -1.1], [-length / 2 + 0.1, 2.9, -1.1]], LOOK.mossRoofing);
}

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

// Everything on the square but its cobbles.
export function addSquare(builder, random, quality, heightAt) {
  addFountain(builder, quality);
  for (const figure of FIGURES) {
    addFigure(builder, figure, quality);
  }
  addTerrace(builder, random, quality, heightAt);
  // [angle, away, turn, length] of the lorry boxes.
  for (const box of [[3.28, 21, 0.5, 6.4], [1.05, 23, 2.3, 7.4]]) {
    const [pointX, pointZ] = squarePlace(box[0], box[1]);
    addContainer(builder, pointX, heightAt(pointX, pointZ), pointZ, box[2], box[3]);
  }
  if (quality === "low") {
    return;
  }
  const cars = [[0.55, 12.6, 0.9, false], [1.45, 20, 2.2, false], [6.1, 19, 0.3, true], [2.5, 24, 1.1, false]];
  if (quality === "medium") {
    cars.length = 3;
  }
  for (const car of cars) {
    const [pointX, pointZ] = squarePlace(car[0], car[1]);
    addCar(builder, pointX, heightAt(pointX, pointZ) + 0.1, pointZ, car[2], car[3]);
  }
  // Fallen walls: by the forest road, and between the square and the lake.
  const stumps = [
    { angle: 0.12, away: 27, turn: 0.15, points: [[-4.6, 1.2], [-3.4, 3.4], [-2.2, 3.1], [-1.2, 6.4], [0, 7], [0.9, 4.2], [2.4, 3.6], [3.4, 1.1]] },
    { angle: 0.52, away: 28, turn: 0.6, points: [[-3.6, 0.8], [-2.6, 2.6], [-0.6, 2.9], [1.4, 2.4], [3.8, 2.7], [5, 0.7]] },
    { angle: 2.75, away: 26.5, turn: 2.9, points: [[-5.4, 2.6], [-3.8, 3.5], [-2, 3.2], [-0.2, 3.7], [2, 3.1], [3.6, 3.4], [4.8, 1.3]] },
    { angle: 1.9, away: 27, turn: 2, points: [[-3.4, 0.7], [-2.2, 3.1], [-1, 5.4], [0.4, 4.1], [1.6, 1.9], [3, 0.9]] },
  ];
  for (const stump of stumps) {
    const [pointX, pointZ] = squarePlace(stump.angle, stump.away);
    builder.moveTo(pointX, heightAt(pointX, pointZ), pointZ, stump.turn);
    addStump(builder, stump.points, 1.1);
  }
  // The mouth of an old garage, set into the broken wall in the north.
  const [mouthX, mouthZ] = squarePlace(3.02, 26.2);
  builder.moveTo(mouthX, heightAt(mouthX, mouthZ), mouthZ, 3.02 + Math.PI);
  const front = makeWall([-2.4, 1.2], [2.4, 1.2]);
  builder.face([front.at(0, 0, 0), front.at(4.8, 0, 0), front.at(4.8, 3.4, 0), front.at(0, 3.4, 0)], frontSpots(CELL.arcade), { surface: SURFACE.front, tile: 1, colour: TINT.grey });
  builder.box(5.4, 0.8, 3.6, 0, 3.4, -0.4, LOOK.mossRoofing, 0, true);
  builder.box(0.7, 3.4, 3.2, -2.7, 0, -0.4, LOOK.darkConcrete);
  builder.box(0.7, 3.4, 3.2, 2.7, 0, -0.4, LOOK.darkConcrete);
  for (const lamp of [[2.95, 21.5, 0.1], [0.8, 17, -0.25], [4.6, 22, 0.05]]) {
    const [pointX, pointZ] = squarePlace(lamp[0], lamp[1]);
    addLamp(builder, pointX, heightAt(pointX, pointZ), pointZ, lamp[2]);
  }
}

// The four corners of a cell on the sheet of fronts.
function frontSpots(cell) {
  const left = cell.column / 4 + 0.002;
  const right = (cell.column + 1) / 4 - 0.002;
  const bottom = 1 - (cell.row + 1) / 4 + 0.002;
  const top = 1 - cell.row / 4 - 0.002;
  return [[left, bottom], [right, bottom], [right, top], [left, top]];
}

// A place on the terrace's roof for what grows there: `share` runs along it and
// `back` from its eaves (0) to its ridge (1).
export function terraceRoofPlace(share, back) {
  const angle = TERRACE.from + share * (TERRACE.to - TERRACE.from);
  const middle = (TERRACE.inner + TERRACE.outer) / 2;
  const [pointX, pointZ] = squarePlace(angle, TERRACE.inner + (middle - TERRACE.inner) * back);
  return [pointX, SQUARE.height + heightOfStorey(3) + 2.5 * smoothStep(0, 0.26, back) + 1.5 * back, pointZ];
}

// Places on the square for ivy: { x, y, z, turn } of the terrace's wall, by a
// share along it and a height.
export function terraceWallPlace(share, up, out) {
  const angle = TERRACE.from + share * (TERRACE.to - TERRACE.from);
  const [pointX, pointZ] = squarePlace(angle, TERRACE.inner - out);
  return { x: pointX, y: SQUARE.height + up, z: pointZ, turn: angle + Math.PI };
}
