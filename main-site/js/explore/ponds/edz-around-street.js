// Explore: the narrow street between The Outskirts' lake and the square: broken
// asphalt between tall houses, a wall that is nothing but ivy, a fallen awning
// with a bus under it, and black cables from roof to roof.
//
// Looking away from the lake (toward +z) the ivy is on the right, the awning on
// the left.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addBand, addWall, makeWall } from "./edz-around-houses.js";
import { LOOK } from "./edz-around-look.js";
import { SEED } from "./edz-around-plan.js";
import { addLoosestrife, addPlates } from "./edz-around-square.js";
import { addBus } from "./edz-around-wrecks.js";

// The street's middle line as [z, x].
const MIDDLE = [[24, 8.6], [40, 11], [62, 10], [72, 11.4]];
// The blind wall under the ivy: from its south end to its north one, as [x, z].
const IVY_WALL = { from: [4.55, 41.2], to: [3.9, 27.6], height: 10.6, base: 1.2 };

// Where the street's middle lies at a place along it.
function middleAt(pointZ) {
  for (let index = 0; index < MIDDLE.length - 1; index += 1) {
    const here = MIDDLE[index];
    const next = MIDDLE[index + 1];
    if (pointZ <= next[0]) {
      return here[1] + (next[1] - here[1]) * Math.max(0, (pointZ - here[0]) / (next[0] - here[0]));
    }
  }
  return MIDDLE[MIDDLE.length - 1][1];
}

// A sagging line between two places, in the builder's present frame.
export function addCable(builder, from, to, sag, thick, steps) {
  const points = [];
  const radii = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    points.push([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share), from[2] + (to[2] - from[2]) * share]);
    radii.push(thick);
  }
  builder.tube(points, radii, 3, LOOK.cable);
}

// The awning: a corrugated sheet with a pale rim that has come down across the
// pavement, and the frame that still holds its far end.
function addAwning(builder, base, level) {
  builder.moveTo(14.5, base, 40.6, 0.1);
  const half = 2.6;
  const near = -5.4;
  const far = 4;
  // The sheet's height at a place on it.
  function lift(sideX, alongZ) {
    return 0.35 + (alongZ - near) * 0.33 - sideX * 0.12;
  }
  // One sheet with one picture on it: its seams and its rust run along the waves,
  // or it would look like rows of tiles.
  const waves = [13, 34, 46][level];
  // One corner of the sheet: its place, and where that is on the picture.
  function corner(sideX, alongZ, wave) {
    const sag = 0.1 * Math.sin((sideX + half) * 1.7) * Math.sin((alongZ - near) * 0.6);
    return { place: [sideX, lift(sideX, alongZ) + wave - sag, alongZ], spot: [alongZ / 4.6 + 0.2, sideX / 4.6] };
  }
  // One flat side of a wave, from `from` to `to`, seen from above.
  function slope(from, to, start, end, shades) {
    for (const [left, right] of [[-half, 0], [0, half]]) {
      const parts = [corner(left, to, end), corner(right, to, end), corner(right, from, start), corner(left, from, start)];
      builder.face(parts.map(function placeOf(part) { return part.place; }), parts.map(function spotOf(part) { return part.spot; }), LOOK.awning, [shades[1], shades[1], shades[0], shades[0]]);
    }
  }
  for (let wave = 0; wave < waves; wave += 1) {
    const from = near + (wave / waves) * (far - near);
    const to = near + ((wave + 1) / waves) * (far - near);
    const middle = (from + to) / 2;
    const light = 0.92 + 0.16 * fractalNoise(wave * 0.8, 3, SEED + 231, 2);
    slope(from, middle, 0, 0.085, [light * 0.42, light * 1.2]);
    slope(middle, to, 0.085, 0, [light * 1.2, light * 0.42]);
  }
  const corners = [[-half, near], [half, near], [half, far], [-half, far]];
  for (let index = 0; index < 4; index += 1) {
    const here = corners[index];
    const next = corners[(index + 1) % 4];
    builder.beam([here[0], lift(here[0], here[1]) + 0.02, here[1]], [next[0], lift(next[0], next[1]) + 0.02, next[1]], 0.17, LOOK.silver);
  }
  if (level === 0) {
    return;
  }
  for (const post of [[-2.3, 3.7], [2.3, 3.7], [2.3, 0.4]]) {
    builder.beam([post[0], -0.4, post[1]], [post[0], lift(post[0], post[1]), post[1]], 0.13, LOOK.redIron);
  }
  for (const brace of [-1.2, 0, 1.2]) {
    builder.beam([brace, lift(brace, near) - 0.1, near + 0.1], [brace, lift(brace, far) - 0.1, far - 0.1], 0.1, LOOK.gloom);
  }
}

// The house of white plaster on brick: a bay window over the street, a green
// sign on an arm and a lean-to of rusty sheets.
function addWhiteHouse(builder, random, base, level) {
  if (level === 0) {
    return;
  }
  // The bay hangs over the pavement from the first floor up.
  builder.moveTo(0, base + 3.4, 0);
  const plan = { storeys: 1, wallTop: 6.1, tint: [1.62, 1.5, 1.34], blueFrom: 99, ruin: 0.5, roof: "flat", detail: level, groundCell: "sash", holes: [], hasPlainWindows: true, hasNoFoot: true };
  const corners = [[5.9, 50.2], [5.72, 47.6], [4.6, 47], [4.8, 50.8]];
  for (const pair of [[0, 1], [1, 2], [3, 0]]) {
    addWall(builder, makeWall(corners[pair[0]], corners[pair[1]]), Object.assign({}, plan, { wallNumber: pair[0] }), random);
  }
  builder.panel(corners.map(function under(corner) { return [corner[0], -0.02, corner[1]]; }), LOOK.ledge, [0.6, 0.6, 0.6, 0.6]);
  builder.panel(corners.map(function over(corner) { return [corner[0], 6.12, corner[1]]; }).reverse(), LOOK.mossRoofing);
  builder.moveTo(0, base, 0);
  // The sign.
  builder.beam([4.6, 4.7, 44.6], [6.2, 4.7, 44.5], 0.07, LOOK.cable);
  builder.box(1.3, 1.9, 0.12, 5.5, 2.75, 44.55, { surface: LOOK.signRed.surface, tile: 3, colour: [0.1, 0.24, 0.17] });
  // The lean-to.
  for (let sheet = 0; sheet < 4; sheet += 1) {
    const from = 51.4 + sheet * 1.05;
    const drop = 0.1 * Math.sin(sheet * 4);
    builder.panel([[7, 2.3 + drop, from + 1], [7, 2.25 + drop, from], [4.4, 3.3, from], [4.4, 3.3, from + 1.04]], LOOK.coping, [0.9, 0.8, 0.7, 0.8], sheet * 0.3);
    builder.beam([6.9, -0.4, from + 0.1], [6.9, 2.25 + drop, from + 0.1], 0.1, LOOK.timber);
  }
}

// The wall of ivy's own masonry and the black sign with its red edge. The leaves
// hang on it later, at streetIvyPlaces.
function addIvyWall(builder) {
  builder.moveTo(0, IVY_WALL.base, 0);
  const wall = makeWall(IVY_WALL.from, IVY_WALL.to);
  const { length } = wall;
  builder.panel([wall.at(0, -2, 0), wall.at(length, -2, 0), wall.at(length, IVY_WALL.height, 0), wall.at(0, IVY_WALL.height, 0)], LOOK.brick, [0.4, 0.4, 0.7, 0.7]);
  builder.panel([wall.at(0, -2, -0.6), wall.at(0, -2, 0), wall.at(0, IVY_WALL.height, 0), wall.at(0, IVY_WALL.height, -0.6)], LOOK.brick);
  builder.panel([wall.at(length, -2, 0), wall.at(length, -2, -0.6), wall.at(length, IVY_WALL.height, -0.6), wall.at(length, IVY_WALL.height, 0)], LOOK.brick);
  addBand(builder, wall, 0, length, IVY_WALL.height - 0.3, 0.3, 0.12, LOOK.ledge);
  // It stands out from the wall, so its face looks up the street.
  for (const face of [0, 0.14]) {
    const board = [wall.at(2.6 + face, 5, 0.6), wall.at(2.6 + face, 5, 2.3), wall.at(2.6 + face, 6.9, 2.3), wall.at(2.6 + face, 6.9, 0.6)];
    builder.panel(board, LOOK.signBlack);
  }
  builder.panel([wall.at(2.55, 4.95, 2.3), wall.at(2.8, 4.95, 2.3), wall.at(2.8, 6.95, 2.3), wall.at(2.55, 6.95, 2.3)], LOOK.signRed);
  for (const face of [2.585, 2.755]) {
    builder.panel([wall.at(face, 4.96, 2.12), wall.at(face, 4.96, 2.31), wall.at(face, 6.94, 2.31), wall.at(face, 6.94, 2.12)], LOOK.signRed, [1.2, 1.2, 1.2, 1.2]);
  }
  for (const up of [5.3, 6.6]) {
    builder.beam(wall.at(2.67, up, 0), wall.at(2.67, up, 0.7), 0.07, LOOK.cable);
  }
}

// Builds the street. `level` is 0 (plain) to 2 (everything).
export function addStreetScene(builder, random, level, heightAt) {
  const columns = [2, 3, 5][level];
  const rows = [9, 16, 26][level];
  addPlates(builder, random, heightAt, {
    columns, rows, shade: 0.86,
    placeAt(column, row) {
      const pointZ = 27 + (row / rows) * 37;
      return [middleAt(pointZ) - 3.7 + (column / columns) * 7.4, pointZ];
    },
    keep(pointX, pointZ) {
      return fractalNoise(pointX * 0.3 + 5, pointZ * 0.3, SEED + 233, 2) > 0.22;
    },
  });
  const base = heightAt(14, 41);
  addBus(builder, 15.1, base, 46.4, 1.62, level === 0, LOOK.coping);
  addAwning(builder, base, level);
  addIvyWall(builder);
  addWhiteHouse(builder, random, heightAt(5, 48), level);
  if (level === 0) {
    return;
  }
  builder.moveTo(0, base, 0);
  const lines = [[16.4, 10.4, 33.6, 3.6, 9.4, 37], [16.5, 11.2, 36, 4.2, 8.2, 41.4], [16.6, 8.8, 40, 4.4, 9.6, 43.4], [16.9, 11.4, 44, 4.6, 10.4, 45], [17, 10, 48, 4.7, 9.2, 52], [17.2, 9, 52.4, 4.8, 10.6, 54.6], [16.5, 10.6, 35, 4.6, 11, 46]];
  for (let line = 0; line < lines.length; line += 1) {
    const [fromX, fromY, fromZ, toX, toY, toZ] = lines[line];
    addCable(builder, [fromX, fromY, fromZ], [toX, toY, toZ], 0.9 + (line % 3) * 0.5, 0.045, 5 + level * 3);
  }
  for (const spot of [[5.8, 38], [5.6, 33], [6.2, 43.4]]) {
    addLoosestrife(builder, random, heightAt, spot[0], spot[1], 5 + level * 3);
  }
  // Bricks and slates at the foot of the walls.
  builder.moveTo(0, 0, 0);
  for (let stone = 0; stone < level * 34; stone += 1) {
    const isLeft = stone % 3 === 0;
    const pointZ = 28 + random() * 30;
    let pointX = middleAt(pointZ) - 4.2 - random() * 2;
    if (isLeft) {
      pointX = middleAt(pointZ) + 4 + random() * 1.4;
    }
    const size = 0.1 + random() * random() * 0.36;
    if (stone % 2 === 0) {
      builder.box(size * 2, size, size * 1.2, pointX, heightAt(pointX, pointZ), pointZ, LOOK.brick, random() * 6);
    } else {
      builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.2, pointZ, size, random() * 6, LOOK.rubble);
    }
  }
}

// Places for the leaves on the wall of ivy: { x, y, z, turn } for `count` clumps.
export function streetIvyPlaces(random, count) {
  const wall = makeWall(IVY_WALL.from, IVY_WALL.to);
  const turn = Math.atan2(wall.at(0, 0, 1)[0] - wall.at(0, 0, 0)[0], wall.at(0, 0, 1)[2] - wall.at(0, 0, 0)[2]);
  const places = [];
  for (let index = 0; index < count; index += 1) {
    // An even net first, so that no brick shows, pushed about a little.
    const place = wall.at(((index * 0.618) % 1) * (wall.length + 0.5) - 0.25, 0, 0.1 + random() * 0.3);
    places.push({ x: place[0], y: IVY_WALL.base - 0.2 + ((index + 0.5) / count) * (IVY_WALL.height + 0.7), z: place[2], turn });
  }
  return places;
}
