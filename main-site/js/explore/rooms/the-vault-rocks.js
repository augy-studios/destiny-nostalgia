// Explore: the bay with the rocks beside the Hall of Two Souls, after a video of the
// real place. A pale sandy floor runs in between two masses of boulders to a round
// floor of teal and cream marble. Slim pillars of dark blue glass stand round it,
// each on a foot with round-headed panels, held by silver bands that cross in an X.
// In front stand one great slab of tan rock and a block, black on the side of the
// hall, because the bay has a strong lamp of its own high over its back. There a
// teal step leads up to a pale walk and a wall of square pillars with cut rock between them.
// On the right, towards the entrance, is the black mouth of the tunnel.
// Guesses: the ceiling, the left side and how deep the bay is.
import { add } from "../../play/the-vault-scene-shapes.js";
import { ROOM, ROOMS, WALK } from "./the-vault-ground.js";
import { LAMPS, MARBLE } from "./the-vault-light.js";
import { buildShell, DOOR, doorArch } from "./the-vault-rooms.js";
import { bar, buildBoulder, buildRockFace, buildRubble, buildSlab, KINDS, placer, some, soft, steps } from "./the-vault-tools.js";

const CAVE = { colour: [0.27, 0.275, 0.235], kind: KINDS.boulder };
const TAN = { colour: [0.60, 0.565, 0.44], kind: KINDS.boulder };
const BROWN = { colour: [0.225, 0.205, 0.155], kind: KINDS.boulder };
const CUT_ROCK = { colour: [0.50, 0.50, 0.405], kind: KINDS.boulder };
const SAND = { colour: [0.66, 0.635, 0.50], kind: KINDS.sand };
const KERB = { colour: [0.58, 0.56, 0.46], kind: KINDS.clean };
const MARBLE_FLOOR = { colour: [0.4, 0.45, 0.4], kind: KINDS.marbleRing };
const TEAL = { colour: [0.24, 0.36, 0.33], kind: KINDS.veined };
const WALK_STONE = { colour: [0.80, 0.80, 0.70], kind: KINDS.clean };
const PALE = { colour: [0.82, 0.84, 0.75], kind: KINDS.clean };
const GREY = { colour: [0.40, 0.42, 0.37], kind: KINDS.clean };
const BLUE_STONE = { colour: [0.085, 0.120, 0.125], kind: KINDS.veined };
const BLUE_GLASS = { colour: [0.024, 0.040, 0.062], kind: KINDS.glass };
const SILVER = { colour: [0.27, 0.30, 0.29], kind: KINDS.clean };

// A slim pillar: a square foot with a round-headed panel on each side, a silver
// collar that flows up into the shaft, and a shaft of dark blue glass with silver
// bands at its edges that cross once. `tall` is null when it goes up out of sight.
function buildBluePillar(shaper, place, [right, out], turn, tall, fine) {
  const [sine, cosine] = [Math.sin(turn), Math.cos(turn)];
  // Places round the pillar's own middle.
  const at = (across, height, deep) => { return place(right + across * cosine + deep * sine, height, out - across * sine + deep * cosine); };
  const ring = (half, height, roundness, columns) => {
    return Array.from({ length: columns }, (unused, column) => {
      const angle = (column / columns) * Math.PI * 2 + Math.PI / columns;
      const [across, deep] = [Math.sin(angle), Math.cos(angle)];
      const reach = half / (Math.abs(across) ** roundness + Math.abs(deep) ** roundness) ** (1 / roundness);
      return at(across * reach, height, deep * reach);
    });
  };
  const columns = some(24, fine, 12);
  shaper.grid([[0, 0.70], [0.12, 0.70], [0.16, 0.655], [1.55, 0.655], [1.80, 0.61], [1.96, 0.50]].map(([height, half]) => { return ring(half, height, 9, columns); }), BLUE_STONE, { isRound: true });
  shaper.grid([[1.90, 0.55], [2.02, 0.50], [2.16, 0.40], [2.42, 0.325], [2.9, 0.285], [3.5, 0.272]].map(([height, half]) => { return ring(half, height, 6, columns); }), SILVER, { isRound: true });
  let top = ROOM.tall;
  if (tall !== null) {
    top = tall;
  }
  shaper.grid([[3.4, 0.235], [6, 0.235], [top - 0.5, 0.235]].map(([height, half]) => { return ring(half, height, 9, 12); }), BLUE_GLASS, { isRound: true });
  if (tall !== null) {
    shaper.grid([[top - 0.5, 0.245], [top - 0.46, 0.265], [top - 0.40, 0.265], [top, 0.012]].map(([height, half]) => { return ring(half, height, 9, 12); }), SILVER, { isRound: true });
  }
  const crossing = Math.min(5.6, top * 0.62);
  for (const [faceAcross, faceDeep] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const on = (along, height, off) => { return at(faceAcross * off - faceDeep * along, height, faceDeep * off + faceAcross * along); };
    const facing = () => { return add(on(0, 0, 1), on(0, 0, 0), -1); };
    // The panel: a raised frame with a round head, and the dark field in it.
    const head = steps(180, 0, some(10, fine, 6)).map((degrees) => {
      const angle = (degrees * Math.PI) / 180;
      return on(Math.cos(angle) * 0.40, 1.30 + Math.sin(angle) * 0.42, 0.655);
    });
    bar(shaper, [on(-0.40, 0.16, 0.66), on(-0.40, 0.8, 0.66), ...head, on(0.40, 0.8, 0.66), on(0.40, 0.16, 0.66)], 0.10, 0.07, SILVER, facing);
    bar(shaper, [on(0, 0.16, 0.655), on(0, 1.60, 0.655)], 0.05, 0.05, BLUE_STONE, facing);
    // The silver runs up in two points on each side, open like a leaf between them.
    for (const side of [-1, 1]) {
      const band = [[side * 0.215, 3.3], [side * 0.225, crossing - 1.25], [side * 0.20, crossing - 0.75], [side * 0.06, crossing - 0.18], [-side * 0.06, crossing + 0.18], [-side * 0.20, crossing + 0.75], [-side * 0.225, crossing + 1.25], [-side * 0.225, top - 0.5]];
      bar(shaper, soft(shaper, band.map(([along, height]) => { return on(along, height, 0.242); }), 22, fine), 0.05, 0.035, SILVER, facing);
    }
  }
}

// The floors: sand up to the round marble, the marble a finger higher with a pale
// rim, a kerb towards the hall and the step up to the walk.
function buildFloors(plain, solid, place, fine) {
  const around = some(48, fine, 24);
  plain.grid([23.3, 25, 27, 30, 33, 36, WALK.out + 0.05].map((out) => { return steps(-ROOM.half, ROOM.half, 10).map((right) => { return place(right, 0.03, out); }); }), SAND);
  const circle = (radius, height) => {
    return Array.from({ length: around }, (unused, step) => {
      const angle = (step / around) * Math.PI * 2;
      return place(Math.sin(angle) * radius, height, MARBLE.out + Math.cos(angle) * radius);
    });
  };
  plain.grid([[0.01, 0.105], [2, 0.105], [4, 0.105], [MARBLE.radius, 0.105]].map(([radius, height]) => { return circle(radius, height); }), MARBLE_FLOOR, { isRound: true });
  plain.grid([[MARBLE.radius, 0.105], [MARBLE.radius + 0.03, 0.125], [MARBLE.radius + 0.22, 0.125], [MARBLE.radius + 0.27, 0.10], [MARBLE.radius + 0.29, 0.02]].map(([radius, height]) => { return circle(radius, height); }), KERB, { isRound: true });
  // The kerb: a straight low bar of stone along the hall's edge.
  plain.grid([[22.86, 0], [22.88, 0.13], [22.94, 0.16], [23.36, 0.16], [23.42, 0.13], [23.44, 0.02]].map(([out, height]) => { return steps(-ROOM.mouth, ROOM.mouth, 6).map((right) => { return place(right, height, out); }); }), KERB);
  // The step and the walk behind it.
  solid.grid([[WALK.out, 0.02], [WALK.out, WALK.height - 0.07], [WALK.out - 0.05, WALK.height - 0.06], [WALK.out - 0.05, WALK.height - 0.01], [WALK.out, WALK.height]].map(([out, height]) => { return steps(-ROOM.half, ROOM.half, 10).map((right) => { return place(right, height, out); }); }), TEAL);
  plain.grid([WALK.out, 40.6, ROOM.far].map((out) => { return steps(-ROOM.half, ROOM.half, 8).map((right) => { return place(right, WALK.height, out); }); }), WALK_STONE);
}

// The back wall: square pale pillars, and cut rock between them.
function buildBackWall(shaper, place, fine) {
  const { degrees } = ROOMS[1];
  const rights = [-8.9, -5.9, -3.7, -0.6, 2.4, 4.4, 7.6];
  const front = add(place(0, 0, 0), place(0, 0, 1), -1);
  rights.forEach((right, index) => {
    const wide = [1.0, 0.7, 1.15, 0.8, 1.2, 0.7, 1.05][index];
    shaper.box(place(right, WALK.height, 41.75), [wide + 0.36, 0.55, 1.1], PALE, degrees);
    shaper.box(place(right, WALK.height + 0.55, 41.80), [wide, 8.4, 0.9], PALE, degrees);
    shaper.box(place(right, WALK.height + 8.95, 41.75), [wide + 0.30, 0.5, 1.05], PALE, degrees);
    shaper.box(place(right, WALK.height + 9.45, 41.85), [wide * 0.8, 5.1, 0.7], GREY, degrees);
    // A slim shaft beside each, as if it were built of two.
    shaper.box(place(right + wide / 2 + 0.17, WALK.height, 41.95), [0.22, 9.0, 0.7], GREY, degrees);
    const next = rights[index + 1];
    if (next !== undefined) {
      const [from, to] = [right + wide / 2, next - 0.35];
      buildRockFace(shaper, (share, height) => { return place(from + (to - from) * share, height, 41.9); }, [WALK.height, ROOM.tall], front, { look: CUT_ROCK, seed: index * 3.7 + 1, rough: 0.42, fine, wide: to - from });
    }
  });
}

// The right side wall with the tunnel's black mouth between ribs that end in
// curved feet, and rock on both sides of it; the left one is all rock and pillars.
function buildSideWalls(solid, plain, place, fine) {
  const { degrees } = ROOMS[1];
  for (const side of [-1, 1]) {
    const front = add(place(-side, 0, 0), place(0, 0, 0), -1);
    for (const [from, to, seed] of [[26.0, DOOR.from - 1.15, 2.2], [DOOR.to + 1.15, 41.4, 8.8]]) {
      buildRockFace(plain, (share, height) => { return place(side * (ROOM.half - 0.05), height, from + (to - from) * share); }, [0, ROOM.tall], front, { look: CAVE, seed: seed + side, rough: 0.8, fine, wide: to - from });
      for (const share of [0.02, 0.5]) {
        const out = from + (to - from) * share;
        solid.box(place(side * 9.45, 0, out), [0.7, 0.6, 0.95], GREY, degrees);
        solid.box(place(side * 9.52, 0.6, out), [0.5, ROOM.tall - 0.6, 0.7], GREY, degrees);
      }
    }
    // The ribs of the doorway, one inside the other.
    const facing = () => { return front; };
    bar(solid, doorArch(side, place, 0.14, 0.12), 0.24, 0.42, GREY, facing);
    bar(solid, doorArch(side, place, 0.34, 0.46), 0.17, 0.30, GREY, facing);
    const middle = (DOOR.from + DOOR.to) / 2;
    const half = (DOOR.to - DOOR.from) / 2;
    for (const end of [-1, 1]) {
      // A foot that curves out into the bay.
      const foot = [[0.34, 2.4, 0.46], [0.36, 1.1, 0.46], [0.48, 0.5, 0.52], [0.85, 0.16, 0.66], [1.3, 0.06, 0.80]];
      bar(solid, soft(solid, foot.map(([off, height, away]) => { return place(side * (ROOM.half - off), height, middle + end * (half + away)); }), 14, fine), 0.20, 0.30, SILVER, facing);
      // Slim pillars beside it, up into the dark.
      solid.box(place(side * 9.6, 0, middle + end * (half + 0.95)), [0.6, ROOM.tall, 0.42], GREY, degrees);
    }
  }
}

// Adds the bay. `solid` holds what throws a shadow, `plain` what doesn't.
export function buildRocks({ solid, plain }, tools) {
  const { random, share, spots, fine } = tools;
  const place = placer(ROOMS[1].degrees);
  buildShell(plain, ROOMS[1], { colour: [0.15, 0.155, 0.13], kind: KINDS.boulder });
  buildFloors(plain, solid, place, fine);
  buildBackWall(solid, place, fine);
  buildSideWalls(solid, plain, place, fine);
  // The standing slab and the block before it.
  buildSlab(solid, place, [[-0.1, -2.75, 1.25, 26.2, 28.3], [1.4, -2.60, 1.20, 26.3, 28.2], [3.4, -2.45, 1.10, 26.5, 28.1], [4.7, -2.20, 1.00, 26.6, 28.0], [5.5, -1.60, 0.90, 26.7, 27.9], [6.9, -1.20, 0.65, 26.9, 27.8], [7.8, -0.85, 0.40, 27.0, 27.7], [8.4, -0.50, 0.10, 27.1, 27.6]], { look: TAN, seed: 4.6, rough: 0.14, fine: fine * 1.15 });
  buildSlab(solid, place, [[-0.1, 1.15, 3.95, 24.7, 26.2], [0.9, 1.20, 3.90, 24.7, 26.2], [1.45, 1.30, 3.80, 24.8, 26.1]], { look: TAN, seed: 7.9, rough: 0.12, fine: fine * 0.75 });
  // The pillars round the marble.
  const pillars = [[-126, 8.8], [-92, null], [-54, 9.2], [-19, null], [20, 8.6], [60, null], [97, 8.8]];
  pillars.forEach(([degrees, tall]) => {
    const angle = (degrees * Math.PI) / 180;
    buildBluePillar(solid, place, [Math.sin(angle) * (MARBLE.radius + 0.75), MARBLE.out + Math.cos(angle) * (MARBLE.radius + 0.75)], angle, tall, fine);
  });
  // The masses of boulders at both sides of the opening.
  const turn = (ROOMS[1].degrees * Math.PI) / 180 + Math.PI;
  for (const [right, height, out, size, seed, coarse, look] of [
    [8.0, 2.2, 23.7, [2.0, 5.2, 1.8], 1.3, 1.0, BROWN], [7.7, 7.6, 24.0, [1.9, 5.6, 1.7], 6.1, 0.9, BROWN], [6.9, 0.5, 22.6, [1.3, 1.7, 1.2], 2.9, 1.0, BROWN],
    [-7.9, 3.4, 23.6, [1.9, 6.4, 1.8], 8.2, 0.95, BROWN], [-7.8, 9.6, 24.0, [2.0, 4.6, 1.8], 3.7, 0.9, BROWN], [-8.6, 1.0, 25.6, [1.4, 2.6, 1.5], 5.8, 1.0, BROWN],
    [8.9, 1.0, 26.6, [1.3, 3.6, 1.9], 7.4, 1.0, TAN],
  ]) {
    buildBoulder(solid, { at: place(right, height, out), size, look, seed, coarse: coarse * 0.8, deep: 0.36, turn, fine });
  }
  // A few pale points of rock that hang from the ceiling, in groups.
  for (const [right, out, size] of [[-2.6, 38.2, 2.3], [-2.0, 38.6, 1.5], [5.6, 37.2, 2.7], [6.2, 36.8, 1.6], [5.2, 36.6, 1.2], [-6.4, 34.6, 2.4], [-5.9, 35.1, 1.4]]) {
    buildBoulder(plain, { at: place(right, ROOM.tall, out), size: [size * 0.17, size, size * 0.16], look: GREY, seed: size * 9 + right, coarse: 1.2, deep: 0.5, fine: fine * 0.4 });
  }
  // Pebbles at the foot of the rocks, along the kerb and on the marble.
  const pebbles = [];
  for (let index = 0; index < 210 * share; index += 1) {
    const group = index % 6;
    let spot = [(random() * 2 - 1) * 2.7 - 0.5, 25.6 + random() * 3.4];
    if (group === 1) {
      spot = [2.5 + (random() - 0.5) * 3.8, 24.2 + random() * 2.4];
    } else if (group === 2) {
      spot = [(random() * 2 - 1) * 9.2, 24 + random() * 15];
    } else if (group === 3) {
      spot = [(random() * 2 - 1) * 9, WALK.out - 0.1 - random() * 0.5];
    } else if (group === 4) {
      spot = [(Math.floor(random() * 2) * 2 - 1) * (6.2 + random() * 1.6), 23.6 + random() * 3];
    }
    pebbles.push(place(spot[0], 0.05, spot[1]));
  }
  for (let index = 0; index < 60 * share; index += 1) {
    pebbles.push(place((random() * 2 - 1) * 9, WALK.height + 0.02, 40.9 + random() * 0.4));
  }
  buildRubble(solid, pebbles, { look: TAN, random, size: 0.34 });
  const { at, colour } = LAMPS[0];
  spots.sparks.push({ at, size: 3.4, colour }, { at: place(-5.6, 10.6, 26.2), size: 1.9, colour: [0.72, 1.0, 0.86] });
}
