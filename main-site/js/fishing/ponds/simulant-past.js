// Fishing: the scenery of the Simulant Past, in the Infinite Forest.
//
// You stand on a low rim of earth and golden grass at the edge of a turquoise lake,
// looking into the low sun. A Vex cylinder hangs over the water's far side with the sun
// at its foot, a huge one with white rings hangs on the left over a stepped building,
// slabs of stone float between them, and flat-topped pink trees stand on the dunes to
// the right with the Traveler behind them in a great heap of cloud.
//
// The ground underfoot is solid. Everything over the water is painted
// (simulant-past-sky.js, -vex.js, -trees.js, -land.js) on sheets that stand at their own
// depths, and the same pictures, upside down, are what the lake mirrors. Colours are
// written as they should look on the screen (scene-paintings.js).
//
// The water runs up a beach that is hidden under the ground (scene-shore.js), so the
// ground ends in a rim the waves stay behind, which rises to dunes at both ends (where
// that beach curves away).

import { cardGeometry } from "../scene-banks.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom, waterDepthAt } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { PLANT_KINDS, paintDunes, paintDryGround, paintPlants, paintRoots, paintShore, paintWideDunes, shoreDepthAt, shoreFootAt } from "./simulant-past-land.js";
import { SHOT, addStars, paintPlain, paintSky } from "./simulant-past-sky.js";
import { paintMiddleVex, paintVex } from "./simulant-past-vex.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The rim: how high it is, where it starts to rise and where it falls to the water, how
// high the dunes at both ends are, and where those start and stop (metres).
const RIM_TOP = 0.16;
const RIM_INNER_Z = -2.75;
const RIM_OUTER_Z = -4.72;
const DUNE_TOP = 0.62;
const DUNE_START_X = 7.3;
const GROUND_END_X = 19;
// Metres one copy of the ground's picture covers.
const EARTH_TILE = 2.4;
// The ground's colours, as shares: under the grass, and where the sand is bare.
const STRAW = [0.98, 0.62, 0.17];
const SAND = [0.92, 0.56, 0.33];

// How far out (metres) the sky is: past the lightning, but no further than the camera
// can see.
const SKY_REACH = 500;

// How much of the view the lake mirrors, and how that looks: milky turquoise, with the
// sun on its ripples.
const MIRROR_AREA = { left: -700, right: 2380, tall: 480 };
const MIRROR_LOOK = { middleDepth: 40, tint: [0.42, 0.52, 0.5], lift: [0.14, 0.3, 0.31], glint: [0.2, 0.2, 0.15], cover: [0.94, 0.5, 0.08, 0.36] };

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#c6a4a2";
const STORM_COLOUR = "#84708e";

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
/* ------------------------------------------------------------------ */

// How far out the sky is at a place in the drawing. It bends round the player, so that
// its ends stay in sight in a wide window.
function skyDepthAt(down, across) {
  const aside = (across - SHOT.middle) * SHOT.pointShare;
  const up = (SHOT.seaLine - down) * SHOT.pointShare;
  return SKY_REACH / Math.sqrt(1 + aside * aside + up * up);
}

// How far out the dunes are at a place in the drawing: they stand up in the distance, and
// their nearer ground lies back over the water that goes on under it.
function duneDepthAt(down) {
  return Math.min(55, waterDepthAt(SHOT, Math.max(SHOT.seaLine + 1, down)) * 0.94);
}

// The same for the plain behind them.
function plainDepthAt(down) {
  return Math.min(140, waterDepthAt(SHOT, Math.max(SHOT.seaLine + 1, down)) * 0.97);
}

// The sky, the plain, the Vex stone, the dunes and the shore, furthest first, and what
// the lake mirrors of them. Lightning (scene-weather.js, drawn at 1) strikes in front of
// the sky and behind the rest; the line, the drops and the rain (3 and over) are in
// front of it all. Returns the mirror's uniforms.
function addPictures(THREE, context, day) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const tile = makeNoiseTile(random);
  const share = countFor(quality, 1, 0.74, 0.46);
  const sky = paintSky(random, tile, countFor(quality, 4, 5.5, 8));
  addStars(sky.pen, random, 420);
  const rows = [
    { picture: sky, depth: SKY_REACH, depthAt: skyDepthAt, haze: 0.62, order: -19, isSolid: true },
    { picture: paintPlain(random, tile, 0.75 * share), depth: 140, depthAt: plainDepthAt, haze: 0.6, order: 1.05, strips: 90 },
    { picture: paintVex(random, 1.7 * share), depth: 110, haze: 0.42, order: 1.1 },
    { picture: paintWideDunes(tile, 0.5 * share, countFor(quality, 4, 5, 7)), depth: 55, depthAt: duneDepthAt, haze: 0.3, order: 1.14, strips: 90 },
    { picture: paintDunes(random, tile, share, countFor(quality, 2, 2.6, 4)), depth: 55, depthAt: duneDepthAt, haze: 0.3, order: 1.15, strips: 240 },
    { picture: paintMiddleVex(random, 3 * share), depth: 19, haze: 0.24, order: 1.2 },
    { picture: paintShore(random, tile, -2700, 4500, 0.54 * share, countFor(quality, 3, 4, 6), 0), haze: 0.14, order: 1.25, depthAt: shoreDepthAt, footAt: shoreFootAt },
    { picture: paintShore(random, tile, -420, 2100, 1.6 * share, countFor(quality, 1.4, 2, 3), 50), haze: 0.14, order: 1.3, depthAt: shoreDepthAt, footAt: shoreFootAt },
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
    addPicture(THREE, context, placeInShot, row.picture, depthAt, row.order, material, row.strips);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#e8d0c4");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// How high the ground is at a place.
function groundHeightAt(x, z) {
  const rise = smoothStep(RIM_INNER_Z, RIM_INNER_Z - 0.55, z);
  const aside = smoothStep(DUNE_START_X, DUNE_START_X + 2.4, Math.abs(x));
  const top = RIM_TOP + (DUNE_TOP - RIM_TOP) * aside;
  const inner = DUNE_TOP * 0.8 * aside;
  const height = inner + (top - inner) * rise;
  return height - 1.1 * smoothStep(RIM_OUTER_Z, RIM_OUTER_Z - 0.3, z);
}

// The ground: earth and sand, lumpy, with the low sun ahead on its far slopes and shade
// on the side that faces the player.
function addGround(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const columns = countFor(quality, 190, 130, 80);
  const lines = [];
  for (let line = 0; line <= 44; line += 1) {
    lines.push(1.4 - (6.42 * line) / 44);
  }
  const positions = [];
  const places = [];
  const colours = [];
  const indices = [];
  for (let row = 0; row < lines.length; row += 1) {
    const z = lines[row];
    for (let column = 0; column <= columns; column += 1) {
      const x = -GROUND_END_X + (2 * GROUND_END_X * column) / columns;
      const lumps = (noiseAt(tile, x * 26 + 300, z * 26 + 300) - 0.5) * 0.045;
      positions.push(x, groundHeightAt(x, z) + lumps * smoothStep(1.4, -1, z), z);
      places.push(x / EARTH_TILE, z / EARTH_TILE);
      // Sand is laid bare along the rim, and grass keeps the ground behind it darker.
      const slope = groundHeightAt(x, z - 0.1) - groundHeightAt(x, z + 0.1);
      const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
      const light = (1.02 + 0.5 * (patch - 0.5) + 0.12 * smoothStep(-3.2, -4.4, z)) * (1 - Math.max(0, Math.min(0.55, slope * 2.6)));
      const bare = Math.max(smoothStep(-3.1, -3.9, z), smoothStep(0.44, 0.26, patch)) * (1 - 0.6 * smoothStep(6, 9, Math.abs(x)));
      for (let channel = 0; channel < 3; channel += 1) {
        colours.push(light * (STRAW[channel] + (SAND[channel] - STRAW[channel]) * bare));
      }
      if (row > 0 && column > 0) {
        const corner = row * (columns + 1) + column;
        const above = corner - columns - 1;
        indices.push(above - 1, above, corner, above - 1, corner, corner - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  const map = textureFrom(THREE, paintDryGround(random, tile, countFor(quality, 1024, 768, 512)), true, countFor(quality, 8, 4, 2));
  const ground = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide }));
  ground.name = "ground";
  group.add(ground);
  // The bare earth with roots, lying on it.
  const roots = new THREE.PlaneGeometry(5.6, 2.9);
  roots.rotateX(-Math.PI / 2);
  roots.translate(-0.4, 0.035, -1.55);
  const bare = textureFrom(THREE, paintRoots(random, tile, countFor(quality, 1536, 1024, 512)), false, countFor(quality, 8, 4, 2));
  const earth = new THREE.Mesh(roots, makeShownMaterial(THREE, settings, day, 0, { map: bare, transparent: true, depthWrite: false }));
  earth.name = "earth";
  earth.renderOrder = 0.1;
  group.add(earth);
}

// One leaning blade of golden grass from a root: three corners, dark at the foot.
function pushBlade(random, root, tall, positions, colours) {
  const turn = random() * 6.283;
  const lean = (random() - 0.5) * tall * 1.1;
  const wide = 0.004 + random() * 0.005 + tall * 0.012;
  positions.push(root[0] - Math.cos(turn) * wide, root[1], root[2] - Math.sin(turn) * wide);
  positions.push(root[0] + Math.cos(turn) * wide, root[1], root[2] + Math.sin(turn) * wide);
  positions.push(root[0] + lean, root[1] + tall, root[2] + (random() - 0.5) * tall * 0.7);
  const light = 0.62 + random() * 0.5;
  colours.push(0.3, 0.15, 0.03, 0.3, 0.15, 0.03, 1.05 * light, 0.72 * light, 0.2 * light);
}

// How much grass grows at a place, 0 to 1: none on the bare earth, little on the rim.
function grassShareAt(tile, x, z) {
  const patch = noiseAt(tile, x * 9 + 40, z * 13 + 80);
  const aside = smoothStep(4.6, 7.6, Math.abs(x));
  const fromEarth = Math.sqrt(Math.pow((x + 0.4) / 2.3, 2) + Math.pow((z + 1.55) / 1.25, 2));
  let share = smoothStep(0.1, 0.34, patch + 0.3 * aside) * smoothStep(0.75, 1.15, fromEarth);
  share *= 1 - 0.5 * smoothStep(-3.0, -3.7, z) * (1 - aside);
  return share;
}

// The grass itself: blade by blade, long at the sides and short where fish land.
function addGrass(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const positions = [];
  const colours = [];
  const tufts = countFor(quality, 9000, 5000, 2000);
  for (let tuft = 0; tuft < tufts; tuft += 1) {
    const x = (random() * 2 - 1) * 12;
    const z = -0.6 - random() * 4.1;
    if (random() > grassShareAt(tile, x, z)) {
      continue;
    }
    const aside = smoothStep(4.6, 8, Math.abs(x));
    let tall = 0.07 + random() * 0.11 + aside * (0.08 + random() * 0.2);
    if (z < -3 && aside < 0.4) {
      tall *= 0.6;
    }
    const height = groundHeightAt(x, z) - 0.01;
    for (let blade = 0; blade < 9; blade += 1) {
      pushBlade(random, [x + (random() - 0.5) * 0.13, height, z + (random() - 0.5) * 0.1], tall * (0.6 + random() * 0.7), positions, colours);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  const grass = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { vertexColors: true, side: THREE.DoubleSide }));
  grass.name = "grass";
  group.add(grass);
}

// Pink flower spikes and dry stalks in the grass, in clumps: many to the sides, a few along the
// edge of the water, and none where fish land or right before the player.
function addPlants(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const clumps = [];
  const count = countFor(quality, 900, 620, 340);
  for (let index = 0; index < count; index += 1) {
    const x = (random() * 2 - 1) * 12;
    const z = -1.1 - random() * 3.7;
    const aside = smoothStep(5.2, 7.8, Math.abs(x));
    const drift = noiseAt(tile, x * 14 + 200, z * 14 + 20);
    if (drift < 0.62 - aside * 0.07 || grassShareAt(tile, x, z) < 0.3 || (z > -4.3 && aside < 0.4)) {
      continue;
    }
    let kind = 0;
    if (random() < 0.12) {
      kind = 1;
    }
    let tall = 0.2 + random() * 0.18 + aside * 0.2;
    if (z < -4.3) {
      tall *= 0.75;
    }
    clumps.push({ x, y: groundHeightAt(x, z) - 0.02, z, half: tall * 0.55, tall, kind, tone: 0.66 + random() * 0.4 });
  }
  clumps.sort((one, other) => {
    return one.z - other.z;
  });
  const map = textureFrom(THREE, paintPlants(random, countFor(quality, 768, 512, 256)), false, countFor(quality, 4, 2, 1));
  const plants = new THREE.Mesh(cardGeometry(THREE, random, clumps, PLANT_KINDS), makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide }));
  plants.name = "plants";
  group.add(plants);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Simulant Past (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const mirror = addPictures(THREE, context, day);
  const tile = makeNoiseTile(random);
  addGround(THREE, context, day, tile);
  addGrass(THREE, context, day, tile);
  addPlants(THREE, context, day, tile);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);

  // A landed fish lies on the rim.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, groundHeightAt(x, z));
  };
  // Dry past the shore.
  extras.isDryAt = function isDryAt(x, z) {
    const away = Math.max(0.5, 0.2 - z);
    return away > shoreDepthAt(SHOT.middle + x / (SHOT.pointShare * away)) - 0.6;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.14 * weather.cloudiness - 0.24 * weather.storminess;
    day.dayHaze.value = 0.5 * weather.cloudiness + 0.2 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
  };
}
