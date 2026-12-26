// Explore: the west of The Outskirts: the cracked old road behind the crescent,
// the stream under its mossy cliff with the round-arched door, the boulders, the
// road bridge and what stands by the lake.
//
// Where everything lies is in edz-around-plan.js, the torn-open house over the
// road in edz-around-ruin.js.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { addArchStones, addArchedWall } from "./edz-around-arcade.js";
import { LOOK } from "./edz-around-look.js";
import { BRIDGE, BRIDGE_ROADS, SEED, STREAM, STREAM_ARM, STREAM_DOOR, STREAM_HEIGHT, WEST_ROAD, westWaterDistance } from "./edz-around-plan.js";
import { addLoosestrife } from "./edz-around-square.js";
import { addCable } from "./edz-around-street.js";
import { addLorry } from "./edz-around-wrecks.js";

// The slab that leads from the road over to the islet: from, to, half its width.
const RAMP_BRIDGE = { from: [-113.4, 85.6], to: [-117.6, 101.4], halfWidth: 2 };

// The mossy boulders: [x, z, size, height, turn].
const BOULDERS = [
  [-111.6, 96.4, 2.3, 2.9, 0.4], [-116.6, 103.6, 2.9, 3.1, 1.2], [-118.6, 107.4, 2.6, 2.4, 2.4], [-104.6, 97, 3.4, 5.2, 0.8], [-104.2, 98.6, 2.5, 6.2, 2], [-105.8, 113.8, 3, 6.4, 0.2], [-110.6, 113.6, 2.5, 6, 2.2], [-114.4, 118, 2.4, 3.2, 1.3], [-107.8, 116, 2.6, 4.2, 1.6],
  [-128.4, 128.2, 3.2, 2.2, 0.6], [-131.8, 126.6, 2.4, 1.7, 1.9], [-133.6, 123.2, 3, 2, 2.6], [-123.6, 116.4, 1.9, 1.5, 0.3], [-103.4, 92.2, 2.2, 2.6, 0.1], [-135.4, 111, 3.4, 3.4, 1.1], [-134.4, 104, 2.8, 2.8, 2.2],
  [-104.4, 128.6, 1.4, 1, 0.9], [-121.4, 136.8, 2.1, 1.5, 1.4], [-133.4, 137.4, 2.4, 1.6, 0.5], [-101, 139.4, 1.8, 1.4, 2.8],
];

// The middles of a path's cross-strips: [{ x, y, z, sideX, sideZ, along }].
function stationsOf(path, step) {
  const places = [];
  let along = 0;
  for (let leg = 0; leg < path.length - 1; leg += 1) {
    const from = path[leg];
    const to = path[leg + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(length / step));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      places.push({ x: from[0] + (to[0] - from[0]) * share, y: from[2] + (to[2] - from[2]) * share, z: from[1] + (to[1] - from[1]) * share, along: along + length * share });
    }
    along = along + length;
  }
  const last = path[path.length - 1];
  places.push({ x: last[0], y: last[2], z: last[1], along });
  for (let index = 0; index < places.length; index += 1) {
    const before = places[Math.max(0, index - 1)];
    const after = places[Math.min(places.length - 1, index + 1)];
    const length = Math.hypot(after.x - before.x, after.z - before.z);
    places[index].sideX = -(after.z - before.z) / length;
    places[index].sideZ = (after.x - before.x) / length;
  }
  return places;
}

// A road of cracked asphalt along a path of [x, z, height], frayed at both sides,
// with what is left of its white middle line.
function addRoad(builder, path, halfWidth, step, heightAt) {
  const stations = stationsOf(path, step);
  const across = [-1, -0.94, -0.45, 0, 0.45, 0.94, 1];
  // One corner of the road.
  function placeOf(column, row) {
    const station = stations[row];
    const wide = halfWidth * (0.9 + 0.24 * fractalNoise(station.along * 0.24, across[column] * 2 + 7, SEED + 241, 2));
    const pointX = station.x + station.sideX * across[column] * wide;
    const pointZ = station.z + station.sideZ * across[column] * wide;
    let height = Math.max(station.y + 0.03 * (1 - across[column] * across[column]), heightAt(pointX, pointZ) + 0.06);
    if (column === 0 || column === across.length - 1 || row === 0 || row === stations.length - 1) {
      height = heightAt(pointX, pointZ) - 0.25;
    }
    return [pointX, height, pointZ];
  }
  builder.moveTo(0, 0, 0);
  builder.sheet(across.length - 1, stations.length - 1, placeOf, function lookAt(column, row) {
    const place = placeOf(column, row);
    return { spot: [place[0] / LOOK.road.tile, place[2] / LOOK.road.tile], shade: 0.78 + 0.4 * fractalNoise(place[0] * 0.2, place[2] * 0.2, SEED + 243, 2) };
  }, LOOK.road);
  for (let row = 1; row < stations.length - 2; row += 1) {
    if (fractalNoise(row * 0.7, 3, SEED + 245, 2) < 0.36) {
      continue;
    }
    const here = stations[row];
    const next = stations[row + 1];
    const corners = [];
    for (const [station, side] of [[here, -0.07], [next, -0.07], [next, 0.07], [here, 0.07]]) {
      corners.push([station.x + station.sideX * side, Math.max(station.y + 0.03, heightAt(station.x, station.z) + 0.06) + 0.035, station.z + station.sideZ * side]);
    }
    builder.panel(corners, LOOK.roadLine, null, row * 0.3);
  }
}

// The rusty rail along the road's lower side: posts that lean and a beam that has
// come loose in places.
function addGuardRail(builder, random, heightAt, level) {
  const stations = stationsOf(WEST_ROAD, 2.4 + (2 - level) * 1.4).filter(function isKept(station) {
    return station.z > 44 && station.z < 86 && station.x < -84;
  });
  builder.moveTo(0, 0, 0);
  let before = null;
  for (let index = 0; index < stations.length; index += 1) {
    const station = stations[index];
    // The side the stream is on.
    let side = 4.2;
    if (station.sideX > 0) {
      side = -4.2;
    }
    const pointX = station.x + station.sideX * side;
    const pointZ = station.z + station.sideZ * side;
    const base = heightAt(pointX, pointZ);
    const top = base + 0.62 - 0.4 * Math.max(0, Math.sin(index * 1.3) - 0.6);
    builder.beam([pointX, base - 0.4, pointZ], [pointX + (random() - 0.5) * 0.2, top + 0.08, pointZ], 0.12, LOOK.redIron);
    if (before !== null) {
      for (const lift of [0.05, -0.12]) {
        builder.beam([before[0], before[1] + lift, before[2]], [pointX, top + lift, pointZ], 0.09, LOOK.rustRed);
      }
      builder.panel([[before[0], before[1] - 0.16, before[2]], [pointX, top - 0.16, pointZ], [pointX, top + 0.1, pointZ], [before[0], before[1] + 0.1, before[2]]], LOOK.rustRed, [0.7, 0.7, 1, 1]);
    }
    before = [pointX, top, pointZ];
  }
}

// A lamp post with a curved arm, its head hanging over the road.
function addRoadLamp(builder, pointX, base, pointZ, turn, lean) {
  builder.moveTo(pointX, base, pointZ, turn);
  builder.tube([[0, -0.5, 0], [lean * 0.4, 3, 0], [lean, 6, 0], [lean + 0.35, 6.8, 0], [lean + 1.2, 7.25, 0], [lean + 2, 7.2, 0]], [0.12, 0.09, 0.07, 0.06, 0.05, 0.05], 6, LOOK.greyTank);
  builder.box(0.8, 0.14, 0.26, lean + 2.3, 7.1, 0, LOOK.silver, 0, true);
}

// A road sign: two posts and a board of `look`, bent by `lean`.
function addRoadSign(builder, pointX, base, pointZ, turn, look, wide) {
  builder.moveTo(pointX, base, pointZ, turn);
  for (const side of [-1, 1]) {
    builder.beam([side * wide * 0.36, -0.5, 0], [side * wide * 0.36 + 0.1, 3.2, 0], 0.09, LOOK.greyTank);
  }
  const board = [[-wide / 2, 2.05, 0.08], [wide / 2, 1.95, 0.08], [wide / 2 + 0.06, 3.05, 0.08], [-wide / 2 + 0.05, 3.2, 0.08]];
  builder.panel(board, look, [0.8, 0.8, 1, 1]);
  builder.panel(board.map(function back(place) { return [place[0], place[1], 0.05]; }).reverse(), LOOK.greyTank);
  // A pale rim and two worn lines of writing.
  for (const line of [[0.42, 0.5, 0.78], [0.42, 0.24, 0.6], [0.44, 0.93, 0.97], [0.44, 0.03, 0.07]]) {
    const low = 2 + line[1] * 1.1;
    builder.panel([[-wide * line[0], low, 0.095], [wide * line[0] * (line[2] - 0.1), low - 0.02, 0.095], [wide * line[0] * (line[2] - 0.1), low + 0.09, 0.095], [-wide * line[0], low + 0.09, 0.095]], LOOK.signWhite);
  }
}

// A boulder with moss on its back and bare brown stone below it. `size` is half
// its width, `height` how far it stands out of the ground.
export function addMossRock(builder, pointX, base, pointZ, size, height, turn, level) {
  const columns = [8, 13, 22][level];
  const rows = [3, 6, 12][level];
  builder.moveTo(pointX, base, pointZ, turn);
  // How far out the stone reaches at a corner.
  function lumpAt(column, row) {
    const angle = ((column % columns) / columns) * Math.PI * 2;
    const broad = fractalNoise(Math.cos(angle) * 1.3 + pointX * 0.7, Math.sin(angle) * 1.3 + row * 0.35 + pointZ * 0.7, SEED + 247, 3);
    const fine = fractalNoise(Math.cos(angle) * 3.4 + pointZ, Math.sin(angle) * 3.4 + row * 0.7, SEED + 246, 2) - 0.5;
    // Ridges and ledges, where it has split.
    const ridge = 1 - Math.abs(fractalNoise(Math.cos(angle) * 2.1 + pointZ * 0.9, Math.sin(angle) * 2.1 + row / rows * 2.6 + pointX, SEED + 244, 2) - 0.5) * 4;
    return 0.72 + 0.56 * broad + 0.34 * fine + 0.16 * Math.max(0, ridge);
  }
  // One corner of the stone.
  function placeAt(column, row) {
    const angle = ((column % columns) / columns) * Math.PI * 2;
    // Steep sides that round over into a broad, uneven back.
    const bend = -0.3 + (row / rows) * (Math.PI / 2 + 0.3);
    const reach = Math.pow(Math.max(0, Math.cos(bend)), 0.62) * lumpAt(column, row) * size;
    const lift = Math.sign(bend) * Math.pow(Math.abs(Math.sin(bend)), 0.72);
    let dent = 1;
    if (row < rows) {
      dent = 0.8 + 0.34 * fractalNoise(column % columns + pointX, row * 0.6 + pointZ, SEED + 248, 2);
    }
    return [Math.sin(angle) * reach * 1.25, lift * height * dent, Math.cos(angle) * reach];
  }
  builder.sheet(columns, rows, placeAt, function lookAt(column, row) {
    const place = placeAt(column, row);
    const share = row / rows;
    const patch = fractalNoise((column % columns) * 0.8 + pointX, row * 0.8, SEED + 249, 2);
    // The moss itself is drawn by the material, finer than any corner could be.
    return { spot: [place[0], place[1]], shade: (0.62 + 0.46 * share) * (0.76 + 0.5 * patch) };
  }, LOOK.boulder);
}

// The round-arched doorway in the foot of the cliff, its quay and the steps down
// to the water.
function addStreamDoor(builder, random, level) {
  // z looks out over the stream, x runs down it.
  builder.moveTo(STREAM_DOOR.x, STREAM_HEIGHT, STREAM_DOOR.z, STREAM_DOOR.turn);
  const arch = { middle: 0, width: 5, spring: 2.7, crown: 5.1 };
  // A place on the face of the stone wall.
  function onWall(along, up, back) {
    return [along, up, -back];
  }
  const looks = { outside: LOOK.darkAshlar, inside: LOOK.gloom, reveal: LOOK.darkAshlar };
  addArchedWall(builder, onWall, { left: -4.8, right: 4.8, bottom: -1.6, top: 6.6 }, [arch], 1.5, looks, 6 + level * 4);
  for (const end of [-4.8, 4.8]) {
    builder.panel([[end, -1.6, 0], [end, -1.6, -3.4], [end, 6.6, -3.4], [end, 6.6, 0]], LOOK.darkAshlar);
  }
  builder.panel([[-4.8, 6.6, 0], [4.8, 6.6, 0], [4.8, 6.95, -5.6], [-4.8, 6.95, -5.6]], LOOK.mossRoofing);
  // The door: dark steel with ribs and a pale ring on it.
  builder.panel([[-2.6, 0, -1.42], [2.6, 0, -1.42], [2.6, 5.2, -1.42], [-2.6, 5.2, -1.42]], LOOK.gloom);
  if (level > 0) {
    addArchStones(builder, onWall, arch, 0.62, 5 + level * 5, 0.16, LOOK.darkAshlar, random);
    for (const rib of [-1.7, -0.85, 0, 0.85, 1.7]) {
      builder.beam([rib, 0.1, -1.34], [rib, 4.6, -1.34], 0.13, LOOK.greyTank);
    }
    for (const bar of [1.1, 2.6, 3.9]) {
      builder.beam([-2.5, bar, -1.36], [2.5, bar, -1.36], 0.12, LOOK.greyTank);
    }
    const ring = [];
    for (let step = 0; step <= 14; step += 1) {
      const angle = (step / 14) * Math.PI * 2;
      ring.push([3.55 + Math.cos(angle) * 0.42, 3.4 + Math.sin(angle) * 0.42, 0.06]);
    }
    builder.tube(ring, ring.map(function thin() { return 0.06; }), 4, LOOK.signWhite);
  }
  // The quay, its boards and its piles.
  const deck = 0.52;
  builder.box(9.6, 0.24, 2.6, 0.4, deck - 0.24, 1.2, LOOK.darkPlank, 0, true);
  builder.panel([[-4.35, deck + 0.015, 2.46], [5.15, deck + 0.015, 2.46], [5.15, deck + 0.015, -1.3], [-4.35, deck + 0.015, -1.3]], LOOK.darkPlank, [1.7, 1.7, 1, 1]);
  for (const pile of [-4.1, -1.2, 1.9, 4.9]) {
    builder.beam([pile, -1.8, 2.3], [pile, deck + 0.35, 2.3], 0.24, LOOK.timber);
  }
  for (let step = 0; step < 4; step += 1) {
    builder.box(2.7, 0.08, 0.36, -2.8, deck - 0.16 - step * 0.17, 2.66 + step * 0.34, LOOK.plank, 0, true);
  }
  for (const side of [-4.15, -1.45]) {
    builder.beam([side, deck, 2.4], [side, -0.3, 3.9], 0.16, LOOK.timber);
  }
  if (level > 0) {
    builder.box(1.1, 0.95, 1, 4.2, deck + 0.02, 0.6, LOOK.rustRed, 0.2);
    builder.box(0.8, 0.7, 0.8, 3.1, deck + 0.02, 0.2, LOOK.darkPlank, -0.3);
  }
}

// The bridge: a flat slab of concrete, its road, a kerb wall with a thin rail on
// the lake's side only.
function addBridge(builder, level) {
  const { left, right, z, halfWidth, top } = BRIDGE;
  builder.moveTo(0, 0, 0);
  const middle = (left + right) / 2;
  const length = right - left;
  builder.box(length + 1.6, 0.95, halfWidth * 2 + 0.5, middle, top - 1.02, z, LOOK.concrete, 0, true);
  const parts = 4;
  for (let part = 0; part < parts; part += 1) {
    const from = left - 0.8 + (part / parts) * (length + 1.6);
    const to = left - 0.8 + ((part + 1) / parts) * (length + 1.6);
    const corners = [[from, top, z + halfWidth], [to, top, z + halfWidth], [to, top, z - halfWidth], [from, top, z - halfWidth]];
    builder.face(corners, corners.map(function spotOf(place) { return [place[0] / LOOK.road.tile, place[2] / LOOK.road.tile]; }), LOOK.road);
    builder.panel([[from + 1, top + 0.035, z + 0.07], [to - 1.4, top + 0.035, z + 0.07], [to - 1.4, top + 0.035, z - 0.07], [from + 1, top + 0.035, z - 0.07]], LOOK.roadLine, null, part * 0.4);
  }
  for (const side of [-1, 1]) {
    const edge = z + side * (halfWidth + 0.05);
    let high = 0.16;
    if (side > 0) {
      high = 0.42;
    }
    builder.box(length + 1.6, high, 0.42, middle, top - 0.02, edge, LOOK.warmStone);
    builder.beam([left - 0.8, top - 0.62, z + side * (halfWidth + 0.3)], [right + 0.8, top - 0.62, z + side * (halfWidth + 0.3)], 0.2, LOOK.concrete);
  }
  const rail = z + halfWidth + 0.05;
  const posts = 4 + level * 3;
  for (let post = 0; post <= posts; post += 1) {
    const pointX = left + (post / posts) * length;
    builder.beam([pointX, top + 0.3, rail], [pointX, top + 0.86, rail], 0.05, LOOK.redIron);
  }
  builder.beam([left, top + 0.86, rail], [right, top + 0.8, rail], 0.05, LOOK.redIron);
  for (const end of [left + 0.2, middle, right - 0.2]) {
    builder.box(1.2, 4.4, halfWidth * 2 - 0.6, end, top - 5.4, z, LOOK.damConcrete);
  }
}

// The sloping slab over the stream's second arm.
function addRampBridge(builder, heightAt) {
  const { from, to, halfWidth } = RAMP_BRIDGE;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const turn = Math.atan2(to[0] - from[0], to[1] - from[1]);
  const start = heightAt(from[0], from[1]) + 0.12;
  const end = Math.max(1.5, heightAt(to[0], to[1]) + 0.12);
  builder.moveTo(from[0], 0, from[1], turn);
  const parts = 5;
  for (let part = 0; part < parts; part += 1) {
    const near = (part / parts) * length;
    const far = ((part + 1) / parts) * length;
    const low = start + (end - start) * (part / parts);
    const high = start + (end - start) * ((part + 1) / parts);
    builder.panel([[halfWidth, low, near + 0.03], [-halfWidth, low, near + 0.03], [-halfWidth, high, far - 0.03], [halfWidth, high, far - 0.03]], LOOK.warmStone, null, part * 0.3);
    for (const side of [-halfWidth, halfWidth]) {
      builder.panel([[side, low - 0.45, near], [side, high - 0.45, far], [side, high, far], [side, low, near]], LOOK.concrete, [0.6, 0.6, 0.8, 0.8]);
    }
    builder.panel([[halfWidth, low - 0.45, near], [halfWidth, high - 0.45, far], [-halfWidth, high - 0.45, far], [-halfWidth, low - 0.45, near]], LOOK.gloom);
  }
  builder.box(halfWidth * 2, 0.5, 0.05, 0, end - 0.5, length, LOOK.concrete);
  builder.box(halfWidth * 2, 0.6, 0.05, 0, start - 0.6, 0, LOOK.concrete);
}

// The poles along the lake road with their two wires, the torn red sign and the
// lorry nobody came back for.
function addLakeSide(builder, random, heightAt, level) {
  const poles = [[-78, 157.4], [-99.6, 141.4], [-114, 138.4], [-137.8, 137.8], [-158, 134]];
  const tops = [];
  for (const [pointX, pointZ] of poles) {
    const base = heightAt(pointX, pointZ);
    const lean = (random() - 0.5) * 0.5;
    builder.moveTo(pointX, base, pointZ, 0);
    builder.tube([[0, -0.5, 0], [lean, 7.6, 0]], [0.15, 0.1], 6, LOOK.bark);
    builder.beam([lean, 7, -0.8], [lean, 7, 0.8], 0.12, LOOK.timber);
    tops.push([pointX + lean, base + 7.1, pointZ]);
  }
  builder.moveTo(0, 0, 0);
  for (let index = 0; index < tops.length - 1; index += 1) {
    for (const side of [-0.7, 0.7]) {
      const from = tops[index];
      const to = tops[index + 1];
      addCable(builder, [from[0], from[1], from[2] + side], [to[0], to[1], to[2] + side], 0.8, 0.028, 5 + level * 2);
    }
  }
  // The sign on its post: a sheet torn along its lower edge.
  const signBase = heightAt(-136.4, 136.8);
  builder.moveTo(-136.4, signBase, 136.8, 2.7);
  builder.beam([0, -0.5, 0], [0.1, 5.4, 0], 0.14, LOOK.greyTank);
  builder.beam([1.9, 1.4, 0], [2, 5.2, 0], 0.08, LOOK.greyTank);
  for (const face of [0.09, -0.09]) {
    const sheet = [[-0.3, 3.4, face], [0.5, 3.15, face], [1.2, 3.5, face], [2.3, 3.2, face], [2.5, 5, face], [1.5, 5.3, face], [-0.2, 4.9, face]];
    if (face < 0) {
      sheet.reverse();
    }
    builder.panel(sheet, LOOK.signRed);
  }
  addLorry(builder, -92, heightAt(-92, 134.4), 134.4, -0.5, level === 0);
  if (level === 0) {
    return;
  }
  // Black stumps and snags on the low orange earth.
  for (const [pointX, pointZ, tall] of [[-133.4, 116, 3.6], [-136, 118.6, 2.4], [-132, 119.6, 1.7], [-137.6, 113.4, 4.4], [-109.6, 132.6 + 8, 6.4], [-127.4, 97.4, 2.2]]) {
    const base = heightAt(pointX, pointZ);
    builder.moveTo(pointX, base, pointZ, random() * 6);
    builder.tube([[0, -0.4, 0], [0.1, tall * 0.5, 0.05], [0.3, tall, 0.1]], [0.42, 0.3, 0.06], 7, LOOK.gloom);
    builder.tube([[0.1, tall * 0.55, 0.05], [0.7, tall * 0.74, 0.2]], [0.12, 0.03], 4, LOOK.gloom);
  }
  for (const spot of [[-103, 121], [-100.6, 127], [-109.6, 118]]) {
    addLoosestrife(builder, random, heightAt, spot[0], spot[1], 5 + level * 3);
  }
}

// A broken row of mossy stones along both sides of the stream, half in the water,
// where the banks would else meet it in a zigzag.
function addWaterside(builder, random, level, heightAt) {
  builder.moveTo(0, 0, 0);
  const step = [0, 3, 1.45][level];
  for (const path of [STREAM, STREAM_ARM]) {
    for (const station of stationsOf(path.slice(0, -1), step)) {
      for (const side of [-1, 1]) {
        // Walks out from the middle until the water ends.
        let out = 2;
        let pointX = 0;
        let pointZ = 0;
        do {
          out += 0.3;
          pointX = station.x + station.sideX * side * out;
          pointZ = station.z + station.sideZ * side * out;
        } while (westWaterDistance(pointX, pointZ) < 0.1 && out < 9);
        const isAtDoor = Math.hypot(pointX - STREAM_DOOR.x, pointZ - STREAM_DOOR.z) < 7.5;
        if (out >= 9 || isAtDoor || Math.abs(pointZ - BRIDGE.z) < 4.6 || random() < 0.16) {
          continue;
        }
        const size = 0.42 + random() * random() * 1.1;
        builder.rock(pointX + (random() - 0.5) * 0.7, Math.min(heightAt(pointX, pointZ), STREAM_HEIGHT) - size * 0.2, pointZ + (random() - 0.5) * 0.7, size, random() * 6, LOOK.boulder);
      }
    }
  }
}

// Builds all of it. `level` is 0 (plain) to 2 (everything).
export async function addWest(builder, random, level, heightAt, breathe) {
  const step = [6, 3.4, 2.4][level];
  addRoad(builder, WEST_ROAD, 3.5, step, heightAt);
  for (const path of BRIDGE_ROADS) {
    addRoad(builder, path, 3.4, step, heightAt);
  }
  await breathe();
  addBridge(builder, level);
  addRampBridge(builder, heightAt);
  addStreamDoor(builder, random, level);
  await breathe();
  let boulders = BOULDERS.length;
  if (level === 0) {
    boulders = 11;
  }
  for (let index = 0; index < boulders; index += 1) {
    const [pointX, pointZ, size, height, turn] = BOULDERS[index];
    addMossRock(builder, pointX, Math.min(heightAt(pointX, pointZ), STREAM_HEIGHT + 0.4) - 0.3, pointZ, size, height, turn, level);
  }
  addLakeSide(builder, random, heightAt, level);
  addGuardRail(builder, random, heightAt, level);
  addRoadLamp(builder, -100.6, heightAt(-100.6, 80.4), 80.4, 0.4, 0.3);
  addRoadLamp(builder, -108.6, heightAt(-108.6, 60), 60, 0.1, -0.2);
  addRoadLamp(builder, -84, heightAt(-84, 89), 89, 1.3, 0.2);
  addRoadSign(builder, -108.8, heightAt(-108.8, 68.6), 68.6, 1.5, LOOK.signRed, 2.6);
  addRoadSign(builder, -111, heightAt(-111, 63.4), 63.4, 1.3, LOOK.signBlue, 2);
  if (level === 0) {
    return;
  }
  addWaterside(builder, random, level, heightAt);
  // Loose stones on the banks.
  builder.moveTo(0, 0, 0);
  for (let stone = 0; stone < level * 60; stone += 1) {
    const pointX = -101 - random() * 38;
    const pointZ = 90 + random() * 52;
    const away = westWaterDistance(pointX, pointZ);
    if (away < -0.8 || away > 3 || Math.abs(pointZ - BRIDGE.z) < 5) {
      continue;
    }
    const size = 0.14 + random() * random() * 0.8;
    builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.3, pointZ, size, random() * 6, LOOK.boulder);
  }
}

// The tops of both bridges at a place, for whoever floats over them, or null
// beside them. Under the slab, at `nearY`, there is only the water.
export function bridgeTop(pointX, pointZ, nearY, heightAt) {
  if (pointX > BRIDGE.left - 0.8 && pointX < BRIDGE.right + 0.8 && Math.abs(pointZ - BRIDGE.z) < BRIDGE.halfWidth + 0.25 && !(nearY < BRIDGE.top - 0.9)) {
    return BRIDGE.top;
  }
  const { from, to, halfWidth } = RAMP_BRIDGE;
  const acrossX = to[0] - from[0];
  const acrossZ = to[1] - from[1];
  const length = Math.hypot(acrossX, acrossZ);
  const share = ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (length * length);
  const aside = Math.abs((pointX - from[0]) * acrossZ - (pointZ - from[1]) * acrossX) / length;
  if (share < 0 || share > 1 || aside > halfWidth) {
    return null;
  }
  const start = heightAt(from[0], from[1]) + 0.12;
  const end = Math.max(1.5, heightAt(to[0], to[1]) + 0.12);
  return start + (end - start) * share;
}
