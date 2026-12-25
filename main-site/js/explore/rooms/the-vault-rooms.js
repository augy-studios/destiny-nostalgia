// Explore: the three rooms behind the doorways of the Hall of Two Souls and the
// tunnel that joins them. A guide's plan of the place shows where they lie: the
// entrance with its steps, the rocks and the wood. Seen through the doorways in
// pictures: the leaning tree with the flat crown, the low hedge, the dark urns
// and the green light of the wood, and the slim dark stones, the boulders and
// the pale haze of the rocks. Their size, their walls, the entrance with its
// ball and the tunnel are guesses in the style of the hall.
import { add, bend } from "../../play/the-vault-scene-shapes.js";
import { groundNoise, PASSAGE, ROOM, ROOMS } from "./the-vault-ground.js";

const WALL = { colour: [0.21, 0.205, 0.165], kind: 0 };
const PALE = { colour: [0.56, 0.53, 0.43], kind: 0 };
const TRIM = { colour: [0.33, 0.315, 0.25], kind: 0 };
const DARK_STONE = { colour: [0.10, 0.115, 0.11], kind: 0 };
const BRONZE = { colour: [0.095, 0.09, 0.07], kind: 1 };
const GOLD = { colour: [0.42, 0.34, 0.17], kind: 1 };
const ROCK = { colour: [0.42, 0.385, 0.30], kind: 2 };
const TUNNEL = { colour: [0.13, 0.135, 0.12], kind: 0 };
const BARK = { colour: [0.11, 0.095, 0.07], kind: 3 };
const EARTH = { colour: [0.115, 0.135, 0.055], kind: 5 };
const HEDGE = { colour: [0.05, 0.065, 0.035], kind: 5 };

// Turns places of a room into places of the map: `across` to its right as seen
// from the hall's middle, `out` metres from there.
function placer(room) {
  const angle = (room.degrees * Math.PI) / 180;
  return (across, height, out) => { return [Math.sin(angle) * out + Math.cos(angle) * across, height, Math.cos(angle) * out - Math.sin(angle) * across]; };
}
const [STAIRS, ROCKS, TREES] = ROOMS;

// One lamp for each room: where it hangs, its colour, how strongly it lights and
// how much it glows in the haze.
export const ROOM_LAMPS = [
  { at: placer(STAIRS)(0, 7.0, 31), colour: [0.86, 0.72, 0.46], glow: 0.62, haze: 0.030 },
  { at: placer(ROCKS)(1.5, 6.4, 33), colour: [0.92, 0.90, 0.70], glow: 1.15, haze: 0.085 },
  { at: placer(TREES)(2.6, 7.6, 33.5), colour: [0.62, 0.80, 0.46], glow: 1.25, haze: 0.080 },
];

// The pointed vault of a room, from one foot over the top to the other.
const VAULT = [[-1, 0], [-1, 0.3], [-1, 0.5], [-0.95, 0.63], [-0.82, 0.76], [-0.6, 0.87], [-0.3, 0.95], [0, 1], [0.3, 0.95], [0.6, 0.87], [0.82, 0.76], [0.95, 0.63], [1, 0.5], [1, 0.3], [1, 0]];
// The opening of the passage from the hall, as the game's scene has it.
const MOUTH = [[-3.9, 0], [-3.9, 3], [-3.744, 4.6], [-2.34, 6.2], [0, 7], [2.34, 6.2], [3.744, 4.6], [3.9, 3], [3.9, 0]];
const MOUTH_HEIGHTS = { stairs: 1, rocks: 0.78, trees: 0.85 };

/* ---- The shell of a room ---- */

// A flat wall with the mouth of the passage in it, from the mouth out to `rim`,
// a list of [across, height] with as many places as the mouth has.
function buildMouthWall(shaper, place, tall, rim, out, isTurned, look) {
  const rows = [0, 0.5, 1].map((share) => {
    return MOUTH.map(([across, height], index) => {
      const [edge, high] = rim[index];
      return place(across + (edge - across) * share, height * tall + (high - height * tall) * share, out);
    });
  });
  shaper.grid(rows, look, { isTurned });
}

// The walls, the vault, the floor and the ribs of a room, with an opening at
// each side for the tunnel.
function buildRoomShell(shaper, room) {
  const place = placer(room);
  const { half, tall } = ROOM;
  const near = 23.85;
  const door = Math.sqrt(PASSAGE.radius ** 2 - half ** 2);
  const [from, to] = [door - PASSAGE.half, door + PASSAGE.half];
  const height = MOUTH_HEIGHTS[room.id];
  // The vault, over the height of the tunnel's opening.
  const outs = Array.from({ length: 13 }, (unused, step) => { return near + ((ROOM.far - near) * step) / 12; });
  const high = VAULT.slice(2, 13);
  shaper.grid(high.map(([across, share]) => { return outs.map((out) => { return place(across * half, share * tall, out); }); }), WALL);
  for (const side of [-1, 1]) {
    for (const [start, end, foot] of [[near, from, 0], [to, ROOM.far, 0]]) {
      const steps = [0, 0.5, 1].map((share) => { return start + (end - start) * share; });
      shaper.grid([foot, (foot + tall * 0.5) / 2, tall * 0.5].map((level) => { return steps.map((out) => { return place(side * half, level, out); }); }), WALL, { isTurned: side === 1 });
    }
    // The opening: the wall over its round head, and a frame on it.
    const arch = Array.from({ length: 13 }, (unused, step) => {
      const angle = Math.PI * (step / 12);
      return [door - Math.cos(angle) * PASSAGE.half, 2.85 + Math.sin(angle) * 1.6];
    });
    shaper.grid([arch.map(([out, level]) => { return place(side * half, level, out); }), arch.map(([out]) => { return place(side * half, tall * 0.5, out); })], WALL, { isTurned: side === 1 });
    const frame = arch.map(([out, level]) => { return place(side * (half - 0.05), level, out); });
    shaper.tube([place(side * (half - 0.05), 0, from), ...frame, place(side * (half - 0.05), 0, to)], 0.17, TRIM, { sides: 6 });
  }
  // Skirting, and ribs over the vault with a slim shaft under each.
  for (const out of [near + 0.4, 28.2, 36.2, ROOM.far - 0.2]) {
    const rib = VAULT.map(([across, share]) => { return place(across * (half - 0.12), Math.min(tall - 0.1, share * tall), out); });
    shaper.tube(bend(shaper.THREE, rib, 30), 0.19, TRIM, { sides: 6 });
    for (const side of [-1, 1]) {
      shaper.box(place(side * (half - 0.3), room.floor, out), [0.8, 0.6, 0.8], TRIM, room.degrees);
      shaper.box(place(side * (half - 0.28), tall * 0.5, out), [0.7, 0.3, 0.7], TRIM, room.degrees);
    }
  }
  // Both sides of the wall to the hall.
  const roomRim = [[-1, 0], [-1, 0.36], [-0.95, 0.63], [-0.6, 0.87], [0, 1], [0.6, 0.87], [0.95, 0.63], [1, 0.36], [1, 0]].map(([across, share]) => { return [across * half, share * tall]; });
  buildMouthWall(shaper, place, height, roomRim, near + 0.05, false, WALL);
  const hallRim = [[-6.4, 0], [-6.4, 4], [-6.4, 7.5], [-6.4, 11.05], [0, 11.05], [6.4, 11.05], [6.4, 7.5], [6.4, 4], [6.4, 0]];
  buildMouthWall(shaper, place, height, hallRim, 23.12, true, WALL);
  // The far wall, with a blind arch.
  shaper.grid([VAULT.map(([across]) => { return place(across * half, 0, ROOM.far); }), VAULT.map(([across, share]) => { return place(across * half, share * tall, ROOM.far); })], WALL, { isTurned: true });
}

// A level floor, a little over the game's own.
function buildFloor(shaper, room, look, near = 23) {
  const place = placer(room);
  const rows = [near, 27, 31, 35, ROOM.far].map((out) => {
    return [-1, -0.5, 0, 0.5, 1].map((across) => { return place(across * ROOM.half, room.floor + 0.015, out); });
  });
  shaper.grid(rows, look, { isTurned: true });
}

// The tunnel from room to room: a low pointed vault, ribbed, with a kerb.
function buildTunnel(shaper) {
  const { radius, half, tall } = PASSAGE;
  const away = (Math.asin(ROOM.half / radius) * 180) / Math.PI - 0.25;
  const outline = [[1, 0], [1, 0.62], [0.86, 0.78], [0.5, 0.92], [0, 1], [-0.5, 0.92], [-0.86, 0.78], [-1, 0.62], [-1, 0]];
  const at = (degrees, across, height) => {
    const angle = (degrees * Math.PI) / 180;
    return [Math.sin(angle) * (radius + across * half), height * tall, Math.cos(angle) * (radius + across * half)];
  };
  for (const start of [0, 120, 240]) {
    const [from, to] = [start + away, start + 120 - away];
    const steps = Array.from({ length: 33 }, (unused, step) => { return from + ((to - from) * step) / 32; });
    shaper.grid(outline.map(([across, height]) => { return steps.map((degrees) => { return at(degrees, across, height); }); }), TUNNEL, { isTurned: true });
    shaper.grid([1, -1].map((across) => { return steps.map((degrees) => { return at(degrees, across, 0.004); }); }), DARK_STONE);
    // Ribs, on the marks where no lamp hangs.
    for (let degrees = Math.ceil((from - 7.5) / 15) * 15 + 7.5; degrees < to; degrees += 15) {
      shaper.tube(bend(shaper.THREE, outline.map(([across, height]) => { return at(degrees, across * 0.95, height * 0.98); }), 20), 0.13, TRIM, { sides: 5 });
    }
  }
}

// The small green lamps in the tunnel, on its outer side.
function lampSpots() {
  const spots = [];
  for (let degrees = 15; degrees < 360; degrees += 15) {
    if (degrees % 120 !== 0) {
      const angle = (degrees * Math.PI) / 180;
      spots.push([Math.sin(angle) * 35.05, 2.5, Math.cos(angle) * 35.05]);
    }
  }
  return spots;
}

/* ---- Things that stand in them ---- */

// A boulder: a ball pushed about, with folds that run up and down it.
function buildBoulder(shaper, [x, height, z], [wide, tall, deep], seed) {
  const rows = Array.from({ length: 13 }, (unused, row) => {
    const up = (row / 12) * Math.PI - Math.PI / 2;
    return Array.from({ length: 22 }, (nothing, column) => {
      const turn = (column / 22) * Math.PI * 2;
      const [sideX, sideZ] = [Math.sin(turn), Math.cos(turn)];
      let push = 1 + groundNoise(sideX * 1.3 + seed, sideZ * 1.3 + up) * 0.26 + groundNoise(sideX * 3 + seed, sideZ * 3 + up * 2.4) * 0.12;
      push -= Math.abs(groundNoise(sideX * 2.4 + seed * 3, sideZ * 2.4 + up * 0.4)) * 0.24;
      return [x + sideX * Math.cos(up) * wide * push, height + Math.sin(up) * tall * push, z + sideZ * Math.cos(up) * deep * push];
    });
  });
  shaper.grid(rows, ROCK, { isRound: true });
}

// A slim dark stone, square, worn to a point, on a square foot.
function buildObelisk(shaper, [x, foot, z], tall, turn) {
  shaper.box([x, foot, z], [1.05, 0.5, 1.05], DARK_STONE, turn);
  shaper.box([x, foot + 0.5, z], [0.78, 0.34, 0.78], DARK_STONE, turn);
  const angle = (turn * Math.PI) / 180;
  const rows = [[0.84, 0.29], [1.3, 0.31], [tall * 0.6, 0.27], [tall - 0.55, 0.24], [tall - 0.46, 0.25], [tall, 0.02]].map(([height, half], row) => {
    return Array.from({ length: 12 }, (unused, column) => {
      const corner = (column / 12) * Math.PI * 2 + Math.PI / 4;
      const square = 1 / Math.max(Math.abs(Math.cos(corner)), Math.abs(Math.sin(corner)));
      const reach = half * square * (1 + groundNoise(x + column, height + row) * 0.06);
      return [x + Math.cos(corner + angle) * reach, foot + height, z + Math.sin(corner + angle) * reach];
    });
  });
  shaper.grid(rows, DARK_STONE, { isRound: true, isTurned: true });
}

// A great dark urn on a waisted foot.
function buildUrn(shaper, at, size) {
  const profile = [[0.62, 0], [0.62, 0.3], [0.5, 0.36], [0.36, 0.8], [0.34, 1.25], [0.5, 1.6], [0.86, 2.0], [1.02, 2.4], [0.98, 2.66], [1.14, 2.74], [1.14, 2.88], [1.0, 2.9], [0.9, 2.74], [0.02, 2.7]];
  shaper.turned(at, profile.map(([radius, height]) => { return [radius * size, height * size]; }), DARK_STONE, 24);
}

// The leaning tree with the flat crown. Its pads of leaves go into `spots`.
function buildFlatTree(shaper, place, { random, share, spots }) {
  const trunk = bend(shaper.THREE, [place(-3.4, 0.4, 32.5), place(-3.0, 1.8, 32.8), place(-1.9, 3.3, 33.1), place(-0.4, 4.7, 33.2), place(1.3, 5.8, 33.4), place(3.0, 6.4, 33.2)], 22);
  shaper.tube(trunk, (part) => { return 0.36 * (1 - part * 0.72) * (1 + 0.5 * Math.max(0, 1 - part * 7)) + 0.03 * Math.sin(part * 30); }, BARK, { sides: 9 });
  for (let root = 0; root < 6; root += 1) {
    const turn = root * 1.05;
    shaper.tube(bend(shaper.THREE, [[0, 1.0], [0.35, 0.55], [0.8, 0.3], [1.35, 0.05]].map(([reach, height]) => { return add(place(-3.4, height + 0.2, 32.5), [Math.cos(turn) * reach, 0, Math.sin(turn) * reach]); }), 7), (part) => { return 0.17 * (1 - part * 0.8); }, BARK, { sides: 5 });
  }
  const limbs = [[0.42, -1.6, 5.2, 31.6], [0.52, -2.4, 6.2, 34.4], [0.6, 0.4, 6.6, 31.2], [0.68, 0.6, 7.2, 35.2], [0.8, 2.6, 7.0, 31.6], [0.86, 3.4, 7.5, 35.0], [1, 4.6, 6.9, 33.0], [0.74, -0.6, 7.6, 33.2]];
  for (const [part, across, height, out] of limbs) {
    const start = trunk[Math.round(part * (trunk.length - 1))];
    const end = place(across, height, out);
    const middle = add(add(start, end, 1).map((value) => { return value / 2; }), [(random() - 0.5) * 0.5, -0.25, (random() - 0.5) * 0.5]);
    shaper.tube(bend(shaper.THREE, [start, middle, end], 9), (along) => { return 0.11 * (1 - along * 0.75) + 0.012; }, BARK, { sides: 5 });
    for (let leaf = 0; leaf < 46 * share; leaf += 1) {
      const turn = random() * 6.3;
      const reach = Math.sqrt(random()) * 1.75;
      const lit = 0.6 + random() * 0.8;
      spots.leaves.push({ at: add(end, [Math.cos(turn) * reach, 0.12 + (random() - 0.4) * 0.5, Math.sin(turn) * reach]), size: 0.7 + random() * 0.7, turn: [-1.57 + (random() - 0.5) * 0.7, random() * 6.3, 0], colour: [0.40 * lit, 0.42 * lit, 0.13 * lit], tile: 0 });
    }
  }
}

// The wood: grass on hummocks, the leaning tree, the hedge, urns and stones.
function buildWood(shaper, tools) {
  const { random, share, spots } = tools;
  const place = placer(TREES);
  buildFloor(shaper, TREES, { colour: [0.13, 0.14, 0.075], kind: 5 });
  // Ground that rises to the back in soft humps.
  const rows = Array.from({ length: 12 }, (unused, row) => {
    return Array.from({ length: 15 }, (nothing, column) => {
      const across = (column / 7 - 1) * (ROOM.half - 0.02);
      const out = 29.6 + row * 0.81;
      const path = Math.min(1, Math.max(0, (Math.abs(across) - 0.2) / 2.2)) * 0.5 + 0.5;
      const lane = Math.min(1, Math.abs(out - 33.6) / 2.6 + Math.max(0, 1 - Math.max(0, Math.abs(across) - 3) / 2.5));
      return place(across, Math.max(0.03, (row / 11) ** 1.3 * 2.0 * path * lane + groundNoise(across * 0.8, out * 0.8) * 0.3 * (row / 11)), out);
    });
  });
  shaper.grid(rows, EARTH, { isTurned: true });
  buildFlatTree(shaper, place, tools);
  // The hedge: long and low, clipped, but grown out again.
  const hedge = [[0, 0.40], [0.2, 0.50], [0.45, 0.52], [0.66, 0.46], [0.78, 0.26], [0.8, 0], [0.77, -0.26], [0.6, -0.46], [0, -0.42]];
  const alongHedge = Array.from({ length: 19 }, (unused, step) => { return -4.4 + step * 0.322; });
  shaper.grid(hedge.map(([height, deep]) => {
    return alongHedge.map((across, step) => {
      const end = Math.min(1, 0.35 + Math.min(step, 18 - step) * 0.4);
      const push = 1 + groundNoise(across * 1.7, height * 4 + deep * 3) * 0.16;
      return place(across, height * push * (0.75 + 0.25 * end), 28.3 - deep * push * end);
    });
  }), HEDGE);
  for (let index = 0; index < 340 * share; index += 1) {
    const [height, deep] = hedge[1 + (index % 7)];
    const lit = 0.5 + random() * 0.9;
    spots.leaves.push({
      at: place(-4.5 + random() * 6, height * (0.35 + random() * 0.7), 28.3 - deep * (1.02 + random() * 0.1)), size: 0.22 + random() * 0.24,
      turn: [-1.2 + random() * 1.4, random() * 6.3, random() * 6.3], colour: [0.13 * lit, 0.16 * lit, 0.06 * lit], tile: 0,
    });
  }
  buildUrn(shaper, place(4.2, 0, 28.6), 0.92);
  buildUrn(shaper, place(-5.4, 0, 25.8), 0.72);
  for (const [across, out, size, seed] of [[5.2, 36.6, 1.2, 3.1], [-4.8, 36.9, 1.5, 8.4], [3.4, 37.5, 0.9, 5.6]]) {
    buildBoulder(shaper, place(across, 0.9, out), [size, size * 0.8, size], seed);
  }
  for (let index = 0; index < 420 * share; index += 1) {
    const across = (random() * 2 - 1) * 6.2;
    const out = 24.4 + random() * 13.6;
    const size = 0.35 + random() * 0.6;
    const rise = Math.max(0, (out - 30) / 8) ** 1.3 * 1.3;
    const isOpen = Math.abs(across) > 1.6 || out > 29;
    if (isOpen) {
      spots.leaves.push({ at: place(across, rise + size * 0.42, out), size, turn: [0, random() * 6.3, 0], colour: [[0.26, 0.29, 0.10], [0.16, 0.19, 0.07], [0.09, 0.11, 0.05]][index % 3], tile: 1 });
    }
  }
}

// The room of the rocks: tall boulders, slim dark stones and rubble.
function buildRockRoom(shaper, { random, share }) {
  const place = placer(ROCKS);
  buildFloor(shaper, ROCKS, { colour: [0.42, 0.39, 0.31], kind: 0 });
  const rocks = [[-4.6, 1.2, 28.2, 1.7, 3.6, 1.6], [5.0, 0.8, 27.4, 1.5, 2.6, 1.5], [0.4, 1.4, 36.4, 1.9, 5.4, 1.5], [-2.6, 0.6, 37.2, 2.0, 2.8, 1.4], [3.9, 0.7, 37.0, 1.9, 3.7, 1.5], [-5.4, 0.3, 37.4, 1.3, 1.9, 1.2]];
  rocks.forEach(([across, height, out, wide, tall, deep], index) => {
    buildBoulder(shaper, place(across, height, out), [wide, tall, deep], index * 4.7 + 2.3);
  });
  for (const [across, out, tall, turn] of [[-2.6, 29.4, 3.9, 12], [2.3, 30.4, 3.5, 40], [-0.9, 32.2, 4.3, 70], [3.4, 33.0, 3.2, 25], [-3.6, 33.6, 3.4, 5]]) {
    buildObelisk(shaper, place(across, 0, out), tall, turn);
  }
  for (let index = 0; index < 70 * share; index += 1) {
    const size = 0.05 + random() ** 4 * 0.4;
    const across = (random() * 2 - 1) * 5.9;
    shaper.ball(place(across, size * 0.3, 24.5 + random() * 13.4), [size * 1.4, size * 0.8, size], ROCK, 0);
  }
}

// The entrance: broad steps up to a closed door, and the ball the guides name
// this plate after.
function buildEntrance(shaper) {
  const place = placer(STAIRS);
  const { floor } = STAIRS;
  buildFloor(shaper, STAIRS, { colour: [0.40, 0.375, 0.30], kind: 0 }, 23.2);
  for (let step = 0; step < 9; step += 1) {
    shaper.box(place(0, floor, 35.75 + step * 0.17), [7.4 - step * 0.12, 0.17 * (step + 1), 5.4 - step * 0.34], PALE);
  }
  // The door: two leaves of dark bronze in a pointed frame, a sun over them.
  const top = floor + 1.53;
  const out = ROOM.far - 0.12;
  const arch = [[-2.1, 0], [-2.1, 2.2], [-1.9, 3.3], [-1.2, 4.4], [0, 5.3], [1.2, 4.4], [1.9, 3.3], [2.1, 2.2], [2.1, 0]];
  const frame = bend(shaper.THREE, arch.map(([across, height]) => { return place(across, top + height, out - 0.15); }), 34);
  shaper.tube(frame, 0.24, PALE, { sides: 8 });
  shaper.grid([arch.map(([across]) => { return place(across, top, out); }), arch.map(([across, height]) => { return place(across, top + height, out); })], BRONZE, { isTurned: true });
  shaper.tube([place(0, top, out - 0.05), place(0, top + 5.1, out - 0.05)], 0.05, GOLD, { sides: 5 });
  for (const radius of [1.15, 0.8, 0.3]) {
    shaper.hoop(place(0, top + 2.9, out - 0.08), [0, 0, 1], radius, 0.05, GOLD, { steps: 30, sides: 5 });
  }
  for (const side of [-1, 1]) {
    shaper.tube(bend(shaper.THREE, [[1.7, 0.2], [1.2, 1.0], [1.5, 1.9], [0.7, 1.7]].map(([across, height]) => { return place(across * side, top + height, out - 0.08); }), 16), 0.035, GOLD, { sides: 5 });
    buildUrn(shaper, place(side * 5.1, floor, 28.0), 0.62);
  }
  // The ball, on a low ring, to one side of the way.
  const ball = place(-4.3, floor + 1.55, 31.4);
  shaper.ball(ball, 1.15, BRONZE, 3);
  shaper.hoop(ball, [0.2, 1, 0.1], 1.18, 0.05, GOLD, { steps: 40, sides: 5 });
  shaper.turned([ball[0], floor, ball[2]], [[1.05, 0], [1.05, 0.22], [0.86, 0.3], [0.62, 0.52], [0.7, 0.66]], PALE, 28);
}

// Adds the rooms and the tunnel to `shaper`; leaves and lamps go into `spots`.
export function buildRooms(shaper, tools) {
  for (const room of ROOMS) {
    buildRoomShell(shaper, room);
  }
  buildTunnel(shaper);
  buildEntrance(shaper);
  buildRockRoom(shaper, tools);
  buildWood(shaper, tools);
  for (const at of lampSpots()) {
    const far = Math.hypot(at[0], at[2]);
    shaper.ball(at, 0.09, GOLD, 1);
    shaper.tube([at, [(at[0] * 35.6) / far, 2.2, (at[2] * 35.6) / far]], 0.03, BRONZE, { sides: 4 });
    tools.spots.sparks.push({ at, size: 1.1, colour: [0.62, 1.0, 0.86] });
  }
  for (const { at, colour } of ROOM_LAMPS) {
    tools.spots.sparks.push({ at, size: 2.2, colour });
  }
}
