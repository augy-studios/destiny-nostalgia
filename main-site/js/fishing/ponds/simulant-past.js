// Fishing: the scenery of the Simulant Past, in the Infinite Forest.
//
// You stand on a low rim of earth and golden grass at the edge of a turquoise lake,
// looking into the low sun. A Vex cylinder hangs over the water's far side with the sun
// at its foot, a huge one with white rings hangs on the left over a stepped building,
// slabs of stone float between them, and flat-topped pink trees stand on the dunes to
// the right with the Traveler behind them in a great heap of cloud.
//
// The ground underfoot is solid. Everything over the water is painted
// (simulant-past-sky.js, -vex.js, -stone.js, -ruins.js, -trees.js, -land.js) on sheets
// that stand at their own depths, and the same pictures, upside down, are what the lake
// mirrors. Colours are written as they should look on the screen (scene-paintings.js).
//
// The water runs up a beach that is hidden under the ground (scene-shore.js), so the
// ground ends in a rim the waves stay behind, which rises to dunes at both ends (where
// that beach curves away).

import { seededRandom } from "../fish-models.js";
import { cardGeometry } from "../scene-banks.js";
import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom, waterDepthAt } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { PLANT_KINDS, paintDunes, paintPlants, paintRoots, paintShore, paintWideDunes, shoreDepthAt, shoreFootAt } from "./simulant-past-land.js";
import { SHOT, addStars, paintPlain, paintSky } from "./simulant-past-sky.js";
import { makeGrime } from "./simulant-past-stone.js";
import { paintMiddleVex, paintVex } from "./simulant-past-vex.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The bank you stand on (see scene-meadow.js): a low rim that rises to dunes at both ends.
const BANK = { top: 0.16, innerZ: -2.75, outerZ: -4.72, sideTop: 0.62, sideStartX: 7.3, endX: 19 };
// The ground's colours, as shares: under the grass, and where the sand is bare.
const GROUND_LOOK = { grassy: [0.98, 0.62, 0.17], bare: [0.92, 0.56, 0.33], lumpScale: 3, lumpStrength: 0.4 };

// How many random numbers go by before the ground is made, so that its grass, roots and
// flowers keep the places they have always had.
const GROUND_CHANCES = 341515;

// How far out (metres) the sky is: past the lightning, but no further than the camera
// can see.
const SKY_REACH = 500;
// How far out the dunes and what stands on them are.
const DUNES_REACH = 42;
// How far out the water stops hiding the foot of what stands on the dunes: a little past the
// shore.
const UNHIDDEN_FROM = 17;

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
  return Math.min(DUNES_REACH, waterDepthAt(SHOT, Math.max(SHOT.seaLine + 1, down)) * 0.94);
}

// The same for the plain behind them.
function plainDepthAt(down) {
  return Math.min(140, waterDepthAt(SHOT, Math.max(SHOT.seaLine + 1, down)) * 0.97);
}

// Lets a picture that stands upright behind the shore be seen whole. Its foot goes down
// below the lake, which goes on out there, so to the water it is as if it stood nearer.
// Laying its foot back over the water instead would make walls and rocks lean over when
// seen from the ends of the bank.
function showOverWater(material) {
  const showAsPainted = material.onBeforeCompile;
  const paintedKey = material.customProgramCacheKey();
  material.onBeforeCompile = function showWhole(shader) {
    showAsPainted(shader);
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", [
      "#include <project_vertex>",
      "vec4 nearer = projectionMatrix * vec4(0.0, 0.0, " + (-UNHIDDEN_FROM).toFixed(1) + ", 1.0);",
      "gl_Position.z = nearer.z / nearer.w * gl_Position.w;",
    ].join("\n"));
  };
  material.customProgramCacheKey = function wholeKey() {
    return paintedKey + "-over-water";
  };
}

// Stands up a picture of land with upright things on it. Where the ground lies back, its
// strips are the finer the faster it does so, or the things on it would have edges like a
// saw; above `standing` (how far down the drawing) it stands up and one strip is enough.
// `land` holds that, its `depthAt`, and how many `columns` and `strips` it is made of.
function addLand(THREE, context, placeInShot, picture, land, order, material) {
  const { depthAt, standing, columns, strips } = land;
  const nearest = picture.bottom - SHOT.seaLine;
  const geometry = new THREE.PlaneGeometry(1, 1, columns, strips);
  const position = geometry.getAttribute("position");
  const spread = geometry.getAttribute("uv");
  for (let index = 0; index < position.count; index += 1) {
    const strip = Math.round((0.5 - position.getY(index)) * strips);
    let down = picture.top;
    if (strip > 0) {
      down = SHOT.seaLine + (standing - SHOT.seaLine) * Math.pow(nearest / (standing - SHOT.seaLine), (strip - 1) / (strips - 1));
    }
    const across = picture.left + (position.getX(index) + 0.5) * (picture.right - picture.left);
    const place = placeInShot(across, down, depthAt(down));
    position.setXYZ(index, place[0], place[1], place[2]);
    spread.setY(index, 1 - (down - picture.top) / (picture.bottom - picture.top));
  }
  geometry.computeBoundingSphere();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.renderOrder = order;
  context.group.add(sheet);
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
  // What stands on the land has chances of its own, so that painting it another way leaves
  // the sky and the ground underfoot as they are.
  const chance = seededRandom(settings.seed + 7);
  const grime = makeGrime(chance, tile);
  const sky = paintSky(random, tile, countFor(quality, 4, 5.5, 8));
  addStars(sky.pen, random, 420);
  const rows = [
    { picture: sky, depth: SKY_REACH, depthAt: skyDepthAt, haze: 0.62, order: -19, isSolid: true },
    { picture: paintPlain(random, chance, tile, 0.75 * share), depth: 140, haze: 0.6, order: 1.05, land: { depthAt: plainDepthAt, standing: 621, columns: 60, strips: 36 } },
    { picture: paintVex(chance, grime, 1.7 * share), depth: 110, haze: 0.42, order: 1.1 },
    { picture: paintWideDunes(tile, 0.5 * share, countFor(quality, 4, 5, 7)), depth: DUNES_REACH, depthAt: duneDepthAt, haze: 0.3, order: 1.14, strips: 90 },
    { picture: paintDunes(chance, grime, share, countFor(quality, 2, 2.6, 4)), depth: DUNES_REACH, haze: 0.3, order: 1.15, isUpright: true },
    { picture: paintMiddleVex(chance, grime, 3 * share), depth: 19, haze: 0.24, order: 1.2 },
    { picture: paintShore(chance, grime, -2700, 4500, 0.54 * share, countFor(quality, 3, 4, 6), 0), haze: 0.14, order: 1.25, depthAt: shoreDepthAt, footAt: shoreFootAt },
    { picture: paintShore(chance, grime, -420, 2100, 1.6 * share, countFor(quality, 1.4, 2, 3), 50), haze: 0.14, order: 1.3, depthAt: shoreDepthAt, footAt: shoreFootAt },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.footAt !== undefined) {
      addShorePicture(THREE, context, placeInShot, row.picture, row.depthAt, row.order, material);
      continue;
    }
    if (row.land !== undefined) {
      addLand(THREE, context, placeInShot, row.picture, row.land, row.order, material);
      continue;
    }
    if (row.isUpright === true) {
      showOverWater(material);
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

// The bare earth with roots, lying on the ground.
function addRoots(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const roots = new THREE.PlaneGeometry(5.6, 2.9);
  roots.rotateX(-Math.PI / 2);
  roots.translate(-0.4, 0.035, -1.55);
  const bare = textureFrom(THREE, paintRoots(random, tile, countFor(quality, 1536, 1024, 512)), false, countFor(quality, 8, 4, 2));
  const earth = new THREE.Mesh(roots, makeShownMaterial(THREE, settings, day, 0, { map: bare, transparent: true, depthWrite: false }));
  earth.name = "earth";
  earth.renderOrder = 0.1;
  group.add(earth);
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
    clumps.push({ x, y: bankTopAt(BANK, x, z) - 0.02, z, half: tall * 0.55, tall, kind, tone: 0.66 + random() * 0.4 });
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
  // The ground was drawn up with this many chances already spent (GROUND_CHANCES).
  for (let spent = 0; spent < GROUND_CHANCES; spent += 1) {
    random();
  }
  const tile = makeNoiseTile(random);
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addRoots(THREE, context, day, tile);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.3, 0.15, 0.03], tip: [1.05, 0.72, 0.2], tufts: [9000, 5000, 2000],
    shareAt(x, z) {
      return grassShareAt(tile, x, z);
    },
  });
  addPlants(THREE, context, day, tile);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);

  // A landed fish lies on the rim.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, bankTopAt(BANK, x, z));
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
