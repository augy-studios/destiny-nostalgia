// Fishing: the scenery of Midtown, in the Last City.
//
// You stand in a small garden at the edge of a canal. A pale wall with two red banners
// stands straight in the dark water, with a low bridge on both sides of it and one huge
// tower block above; the city goes off into blue haze behind. A blue house, a painted
// board and the garden's own low white wall are on the left, and the canal's long wall
// comes toward you on the right.
//
// The garden underfoot is solid. Everything over the water is painted
// (midtown-city.js, midtown-canal.js) on sheets that stand at their own depths, and the
// same pictures, upside down, are what the canal mirrors. Colours are written as they
// should look on the screen (scene-paintings.js).
//
// The water runs up a beach that is hidden under the garden (scene-shore.js), so the
// garden ends in a raised stone lip the waves stay behind, and its two ends (where that
// beach curves away) are low walls.

import { stonePiece } from "../scene-banks.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile } from "../scene-rock-paint.js";
import { SHOT, makeGrime, paintCity, paintSky, paintTowers } from "./midtown-city.js";
import { gardenDepthAt, gardenFootAt, isInGarden, longWallDepthAt, longWallFootAt, paintBlueHouse, paintBoard, paintBridge, paintGarden, paintGreatHouse, paintLawn, paintLongWall, paintPaleStone, paintPinkTree } from "./midtown-canal.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The stone lip: where it starts and ends, how high it is, where its two rows of blocks
// meet, and how high the low walls at both ends are and where they start and stop
// (metres).
const LIP_TOP = 0.16;
const LIP_INNER_Z = -3.05;
const LIP_OUTER_Z = -4.9;
const CAP_Z = -3.62;
const WALL_TOP = 0.5;
const WALL_START_X = 7.6;
const WALL_END_X = 19;
// Metres one copy of the stone's and the grass's pictures covers.
const STONE_TILE = 3;
const LAWN_TILE = 2.6;

// How far out (metres) the wall and the bridge stand.
const BRIDGE_DEPTH = 33;

// How far out (metres) the sky is: past the lightning, but no further than the camera
// can see.
const SKY_REACH = 500;

// How much of the view the canal mirrors, and how that looks: dark and glassy, with
// warm glints on the ripples close to.
const MIRROR_AREA = { left: -700, right: 2620, tall: 430 };
const MIRROR_LOOK = { middleDepth: BRIDGE_DEPTH, tint: [0.74, 0.74, 0.8], lift: [0.002, 0.003, 0.008], glint: [0.12, 0.075, 0.07], cover: [0.98, 0.5, 0.07, 0.34] };

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#7d8aa6";

/* ------------------------------------------------------------------ */
/* Across the canal                                                     */
/* ------------------------------------------------------------------ */

// How far out the sky is at a place in the drawing. It bends round the player, so that
// its ends stay in sight in a wide window.
function skyDepthAt(down, across) {
  const aside = (across - SHOT.middle) * SHOT.pointShare;
  const up = (SHOT.seaLine - down) * SHOT.pointShare;
  return SKY_REACH / Math.sqrt(1 + aside * aside + up * up);
}

// The sky, the city, the walls and the houses, furthest first, and what the canal
// mirrors of them. Lightning (scene-weather.js, drawn at 1) strikes in front of the sky
// and behind the rest; the line, the drops and the rain (3 and over) are in front of it
// all. Returns the mirror's uniforms.
function addPictures(THREE, context, day) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const tile = makeNoiseTile(random);
  const grime = makeGrime(tile);
  const share = countFor(quality, 1, 0.72, 0.45);
  const rows = [
    { picture: paintSky(tile, countFor(quality, 5, 6, 9)), depth: SKY_REACH, depthAt: skyDepthAt, haze: 0.8, order: -19, isSolid: true, wash: "rgba(40, 45, 74, 0.72)" },
    { picture: paintCity(random, grime, 0.95 * share), depth: 140, haze: 0.75, order: 1.05, wash: "rgba(40, 45, 74, 0.2)" },
    { picture: paintTowers(random, grime, 1.9 * share), depth: 120, haze: 0.55, order: 1.1, wash: "rgba(44, 50, 80, 0.28)" },
    { picture: paintBoard(random, grime, 1.6 * share), depth: 60, haze: 0.3, order: 1.15 },
    { picture: paintLongWall(random, grime, 0.75 * share), haze: 0.2, order: 1.2, depthAt: longWallDepthAt, footAt: longWallFootAt },
    { picture: paintPinkTree(random, 1.7 * share), depth: BRIDGE_DEPTH + 1, haze: 0.18, order: 1.25 },
    { picture: paintBridge(random, grime, tile, 1.4 * share), depth: BRIDGE_DEPTH, haze: 0.18, order: 1.3 },
    { picture: paintGreatHouse(random, grime, 0.6 * share), depth: 20, haze: 0.1, order: 1.35 },
    { picture: paintBlueHouse(random, grime, 1.6 * share), depth: 24, haze: 0.12, order: 1.4 },
    { picture: paintGarden(random, grime, tile, 0.9 * share), haze: 0.08, order: 1.45, depthAt: gardenDepthAt, footAt: gardenFootAt },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.footAt !== undefined) {
      addShorePicture(THREE, context, placeInShot, row.picture, row.depthAt, row.order, material);
      continue;
    }
    let depthAt = row.depthAt;
    if (depthAt === undefined) {
      depthAt = function flatDepthAt() {
        return row.depth;
      };
    }
    addPicture(THREE, context, placeInShot, row.picture, depthAt, row.order, material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#3f4a6c");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

const LIT = [0.62, 0.64, 0.72];
const DIM = [0.5, 0.53, 0.63];
const WORN = [0.3, 0.32, 0.4];
const SHADE = [0.26, 0.29, 0.4];
const DEEP = [0.12, 0.14, 0.24];

// A dark joint across the lip, `x` aside, from `near` to `far` out.
function makeJoint(THREE, x, near, far) {
  const high = LIP_TOP + 0.003;
  return stonePiece(THREE, [[x - 0.008, high, near], [x + 0.008, high, near], [x + 0.008, high, far], [x - 0.008, high, far]], [DEEP, DEEP], STONE_TILE);
}

// The stone: the lip along the water, a low wall at each end, and square stepping
// stones in the grass.
function addStone(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const start = WALL_START_X;
  const edge = 0.03;
  const pieces = [
    stonePiece(THREE, [[-start, 0, LIP_INNER_Z], [start, 0, LIP_INNER_Z], [start, LIP_TOP - edge, LIP_INNER_Z], [-start, LIP_TOP - edge, LIP_INNER_Z]], [DEEP, SHADE], STONE_TILE),
    stonePiece(THREE, [[-start, LIP_TOP - edge, LIP_INNER_Z], [start, LIP_TOP - edge, LIP_INNER_Z], [start, LIP_TOP, LIP_INNER_Z - edge], [-start, LIP_TOP, LIP_INNER_Z - edge]], [LIT, LIT], STONE_TILE),
    stonePiece(THREE, [[-start, -0.9, LIP_OUTER_Z], [start, -0.9, LIP_OUTER_Z], [start, LIP_TOP, LIP_OUTER_Z], [-start, LIP_TOP, LIP_OUTER_Z]], [DEEP, SHADE], STONE_TILE),
  ];
  for (const side of [-1, 1]) {
    const near = side * start;
    const left = Math.min(near, side * WALL_END_X);
    const right = Math.max(near, side * WALL_END_X);
    pieces.push(stonePiece(THREE, [[left, WALL_TOP, 1.4], [right, WALL_TOP, 1.4], [right, WALL_TOP, LIP_OUTER_Z], [left, WALL_TOP, LIP_OUTER_Z]], [DIM, LIT], STONE_TILE));
    pieces.push(stonePiece(THREE, [[near, -0.9, 1.4], [near, -0.9, LIP_OUTER_Z], [near, WALL_TOP, LIP_OUTER_Z], [near, WALL_TOP, 1.4]], [DEEP, SHADE], STONE_TILE));
  }
  // The lip's top is laid in two rows of blocks, each a little lighter or darker, with
  // dark joints between them.
  for (const row of [[LIP_INNER_Z - edge, CAP_Z, 1.15, 0.86], [CAP_Z, LIP_OUTER_Z, 2.2, 1]]) {
    const [near, far, long, light] = row;
    let across = -start;
    while (across < start) {
      const end = Math.min(start, across + long * (0.8 + random() * 0.4));
      const tone = light * (0.86 + random() * 0.2);
      const colour = [LIT[0] * tone, LIT[1] * tone, LIT[2] * tone];
      pieces.push(stonePiece(THREE, [[across, LIP_TOP, near], [end, LIP_TOP, near], [end, LIP_TOP, far], [across, LIP_TOP, far]], [colour, colour], STONE_TILE));
      pieces.push(makeJoint(THREE, end, near, far));
      across = end;
    }
  }
  // And one along it, between the cap and the bricks under it.
  pieces.push(stonePiece(THREE, [[-start, LIP_TOP + 0.003, CAP_Z + 0.008], [start, LIP_TOP + 0.003, CAP_Z + 0.008], [start, LIP_TOP + 0.003, CAP_Z - 0.008], [-start, LIP_TOP + 0.003, CAP_Z - 0.008]], [DEEP, DEEP], STONE_TILE));
  // The stepping stones: [x, z, half as wide, turn] each.
  for (const stone of [[-3.5, -1.95, 0.33, 0.5], [-2.35, -2.4, 0.3, -0.25], [-1.1, -2.05, 0.34, 0.2], [0.25, -2.45, 0.31, 0.62], [1.6, -2.1, 0.33, -0.1], [2.9, -2.5, 0.31, 0.35], [-4.7, -2.45, 0.32, 0.1], [4.3, -2.1, 0.34, 0.7]]) {
    const [x, z, half, turn] = stone;
    const top = [];
    const under = [];
    for (const corner of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const acrossStone = corner[0] * half * (0.92 + random() * 0.14);
      const alongStone = corner[1] * half * (0.92 + random() * 0.14);
      const place = [x + acrossStone * Math.cos(turn) - alongStone * Math.sin(turn), 0.05, z + acrossStone * Math.sin(turn) + alongStone * Math.cos(turn)];
      top.push(place);
      under.push([place[0], 0, place[2]]);
    }
    pieces.push(stonePiece(THREE, top, [WORN, WORN], STONE_TILE));
    for (let side = 0; side < 4; side += 1) {
      const next = (side + 1) % 4;
      pieces.push(stonePiece(THREE, [under[side], under[next], top[next], top[side]], [DEEP, SHADE], STONE_TILE));
    }
  }
  const map = textureFrom(THREE, paintPaleStone(random, makeNoiseTile(random), countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide });
  const stone = new THREE.Mesh(joinGeometries(THREE, pieces), material);
  stone.name = "stone";
  group.add(stone);
}

// One leaning blade of grass from a root: three corners, dark at the foot.
function pushBlade(random, root, tall, positions, colours) {
  const turn = random() * 6.283;
  const lean = (random() - 0.5) * tall * 0.9;
  const wide = 0.006 + random() * 0.006;
  positions.push(root[0] - Math.cos(turn) * wide, root[1], root[2] - Math.sin(turn) * wide);
  positions.push(root[0] + Math.cos(turn) * wide, root[1], root[2] + Math.sin(turn) * wide);
  positions.push(root[0] + lean, root[1] + tall, root[2] + (random() - 0.5) * tall * 0.6);
  const light = 0.7 + random() * 0.5;
  const dry = random() * 0.35;
  colours.push(0.06, 0.055, 0.02, 0.06, 0.055, 0.02, (0.08 + dry * 0.26) * light, (0.085 + dry * 0.18) * light, 0.032 * light);
}

// The lawn, with tufts of rough grass along the foot of the stone.
function addLawn(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const lawn = stonePiece(THREE, [[-WALL_START_X, 0, 1.4], [WALL_START_X, 0, 1.4], [WALL_START_X, 0, LIP_INNER_Z], [-WALL_START_X, 0, LIP_INNER_Z]], [[0.32, 0.35, 0.38], [0.4, 0.42, 0.43]], LAWN_TILE);
  const map = textureFrom(THREE, paintLawn(random, makeNoiseTile(random), countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  const ground = new THREE.Mesh(lawn, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide }));
  ground.name = "lawn";
  group.add(ground);
  const positions = [];
  const colours = [];
  const tufts = countFor(quality, 620, 380, 170);
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const x = -WALL_START_X + 0.1 + random() * (WALL_START_X * 2 - 0.2);
    let z = LIP_INNER_Z + 0.02 + random() * random() * 1.9;
    if (tuft % 3 === 0) {
      z = LIP_INNER_Z + 0.02 + random() * 0.09;
    }
    const tall = 0.05 + random() * 0.09;
    for (let blade = 0; blade < 9; blade += 1) {
      pushBlade(random, [x + (random() - 0.5) * 0.09, 0, z + (random() - 0.5) * 0.07], tall * (0.6 + random() * 0.6), positions, colours);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const grass = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { vertexColors: true, side: THREE.DoubleSide }));
  grass.name = "grass";
  group.add(grass);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds Midtown (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const mirror = addPictures(THREE, context, day);
  addStone(THREE, context, day);
  addLawn(THREE, context, day);

  // A landed fish lies on the lip.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < LIP_INNER_Z) {
      return LIP_TOP;
    }
    return 0;
  };
  // Dry in the garden, behind the bridge and past the long wall.
  extras.isDryAt = function isDryAt(x, z) {
    const away = 0.2 - z;
    if (isInGarden(x) || away > BRIDGE_DEPTH - 1.5) {
      return true;
    }
    const across = SHOT.middle + x / (SHOT.pointShare * away);
    return across > 1470 && away > longWallDepthAt(across) - 1;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.34 * weather.cloudiness;
    day.dayHaze.value = 0.6 * weather.cloudiness + 0.1 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.42 * weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
  };
}
