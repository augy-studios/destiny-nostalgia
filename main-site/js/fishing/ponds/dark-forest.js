// Fishing: the scenery of the Dark Forest, in the European Dead Zone.
//
// You stand on a low bank of black peat at the edge of a strong blue marsh. A tall white
// fragment of the Traveler leans on a low islet straight ahead, with sparks crawling at its
// foot. Over the dead wood behind it hangs the whole broken Shard, violet blue in the cloud,
// with an oval hole through it. A great swollen tree stands on the left, black trunks and
// horned trees on the right, and pale mist lies between them all.
//
// The bank is solid (dark-forest-bank.js). Everything over the water is painted
// (dark-forest-sky.js, -wood.js, -trees.js, -islet.js) on sheets at their own depths, and
// the same pictures, upside down, are what the marsh mirrors. Colours are written as they
// should look on the screen (scene-paintings.js).
//
// In the real marsh the water is a narrow strip. The open pool in front of the islet is
// ours, so that there is room to fish.

import { blend } from "../scene-cave.js";
import { bankTopAt } from "../scene-meadow.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, paintSoftly, textureFrom, waterLineAt } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { BANK, addBank } from "./dark-forest-bank.js";
import { FRAGMENT_DEPTH, addIsletTufts, isletDepthAt, paintIslet, paintShore, paintSmoke, paintSparks, shoreDepthAt, shoreFootAt } from "./dark-forest-islet.js";
import { SHOT, paintShard, paintSky } from "./dark-forest-sky.js";
import { paintFarWood, paintGreatTree, paintHornedWood, paintMidWood, paintMountain, paintWoodWall } from "./dark-forest-wood.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// How far out (metres) each of the pictures stands.
const SKY_REACH = 480;
const MOUNTAIN_REACH = 250;
const FAR_WOOD_DEPTH = 112;
const MID_WOOD_DEPTH = 76;
const SIDE_WOOD_DEPTH = 48;
const HORNED_WOOD_DEPTH = 45;
const GREAT_TREE_DEPTH = 33;
const SMOKE_DEPTH = 40;

// How much of the view the marsh mirrors, and how that looks: a strong deep blue.
const MIRROR_AREA = { left: -1500, right: 3760, tall: 1180 };
const MIRROR_LOOK = { middleDepth: 45, tint: [0.20, 0.36, 0.49], lift: [0.0, 0.042, 0.1], glint: [0.022, 0.04, 0.056], dim: 0.5, cover: [0.97, 0.88, 0.08, 0.4] };

// The sparks: [from across, from down, to across, to down, thickness] each. Three sets crawl
// on the fragment's foot by turns.
const FRAGMENT_SPARKS = [
  [[1193, 906, 1219, 930, 1.7], [1222, 948, 1247, 955, 1.3], [1374, 965, 1388, 986, 1.4], [1397, 1004, 1413, 1000, 1.3]],
  [[1189, 909, 1205, 946, 1.5], [1247, 953, 1257, 932, 1.6], [1280, 993, 1327, 1001, 1.2], [1364, 969, 1383, 979, 1.2]],
  [[1198, 902, 1236, 911, 1.4], [1219, 934, 1226, 972, 1.7], [1331, 1004, 1348, 993, 1.4], [1385, 974, 1404, 1002, 1.5]],
];
// And two sets of thin forks low in the wood, down to the smoke, with a tiny one on the great
// tree.
const WOOD_SPARKS = [
  [[352, 902, 404, 984, 1.7], [18, 700, 34, 716, 1.2], [1888, 912, 1868, 968, 1.5], [2136, 950, 2196, 962, 1.6], [-560, 900, -500, 972, 2]],
  [[548, 926, 566, 976, 1.4], [1716, 930, 1700, 980, 1.4], [2060, 880, 2030, 964, 1.6], [2452, 928, 2520, 970, 1.7], [-250, 930, -290, 976, 1.7]],
];
// Which part of the drawing each kind of spark is painted in: [left, top, right, bottom].
const FRAGMENT_SPARK_AREA = [1140, 868, 1460, 1013];
const WOOD_SPARK_AREA = [-760, 640, 2620, 1012];

// Where the low smoke is lit from inside: [across, down, how far it reaches, how strongly].
const SMOKE_LIGHTS = [[330, 975, 130, 0.9], [560, 968, 120, 0.55], [90, 960, 150, 0.6], [1700, 968, 130, 0.75], [1890, 962, 160, 0.95], [2180, 960, 170, 0.6], [1010, 975, 90, 0.35], [2560, 950, 190, 0.7], [-420, 950, 190, 0.6]];

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#6c8290";
const STORM_COLOUR = "#3c4c5e";

/* ------------------------------------------------------------------ */
/* Over the water                                                       */
/* ------------------------------------------------------------------ */

// Gives how far out a picture is at a place in the drawing: `reach` metres, bending round
// the player so that its ends stay in sight in a wide window.
function bentDepth(reach) {
  return function depthAt(down, across) {
    const aside = (across - SHOT.middle) * SHOT.pointShare;
    const up = (SHOT.seaLine - down) * SHOT.pointShare;
    return reach / Math.sqrt(1 + aside * aside + up * up);
  };
}

// Gives the same depth everywhere.
function flatDepth(depth) {
  return function depthAt() {
    return depth;
  };
}

// Everything over the water, furthest first, and what the marsh mirrors of it. `day` lights
// it and `outside` the sky, where a flash is brightest. Returns the mirror's uniforms.
function addPictures(THREE, context, day, outside, tile) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const share = countFor(quality, 1, 0.76, 0.48);
  const rows = [
    { picture: paintSky(tile, countFor(quality, 4.5, 6, 9)), depth: SKY_REACH, depthAt: bentDepth(SKY_REACH), haze: 0.8, order: -19, isSolid: true, day: outside },
    { picture: paintShard(random, tile, 1.7 * share, countFor(quality, 1.8, 2.6, 4.4)), depth: SKY_REACH - 10, depthAt: bentDepth(SKY_REACH - 10), haze: 1, order: -18, day: outside },
    { picture: paintMountain(tile, 0.53 * share), depth: MOUNTAIN_REACH, depthAt: bentDepth(MOUNTAIN_REACH), haze: 0.8, order: 1.05, day: outside },
    { picture: paintFarWood(random, tile, 1.16 * share), depth: FAR_WOOD_DEPTH, haze: 0.6, order: 1.1 },
    { picture: paintMidWood(random, tile, 1.16 * share), depth: MID_WOOD_DEPTH, haze: 0.45, order: 1.15 },
    { picture: paintWoodWall(random, tile, 0.8 * share, 1), depth: SIDE_WOOD_DEPTH, haze: 0.26, order: 1.18 },
    { picture: paintWoodWall(random, tile, 0.8 * share, -1), depth: SIDE_WOOD_DEPTH, haze: 0.26, order: 1.19 },
    { picture: paintHornedWood(random, tile, 1.5 * share), depth: HORNED_WOOD_DEPTH, haze: 0.24, order: 1.2 },
    { picture: paintGreatTree(random, tile, 1.6 * share), depth: GREAT_TREE_DEPTH, haze: 0.18, order: 1.26 },
    { picture: paintIslet(random, tile, 2.3 * share, share), depth: FRAGMENT_DEPTH, depthAt: isletDepthAt, strips: 72, haze: 0.14, order: 1.3 },
    { picture: paintShore(random, tile, 1.1 * share, -1, share), haze: 0.12, order: 1.34, shoreAt: shoreDepthAt, footAt: shoreFootAt },
    { picture: paintShore(random, tile, 1.1 * share, 1, share), haze: 0.12, order: 1.36, shoreAt: shoreDepthAt, footAt: shoreFootAt },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    let rowDay = day;
    if (row.day !== undefined) {
      rowDay = row.day;
    }
    const material = makeShownMaterial(THREE, settings, rowDay, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.shoreAt !== undefined) {
      addShorePicture(THREE, context, placeInShot, row.picture, row.shoreAt, row.order, material);
      continue;
    }
    let depthAt = row.depthAt;
    let strips = row.strips;
    if (depthAt === undefined) {
      strips = 2;
      depthAt = flatDepth(row.depth);
    }
    addPicture(THREE, context, placeInShot, row.picture, depthAt, row.order, material, strips);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#1c4a60");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

// Adds a bank of mist where the water ends under the far trees, and two layers of low smoke
// that drift past each other. Returns them, to be moved.
function addSmoke(THREE, context, day, tile) {
  const { group, settings, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const step = countFor(quality, 2, 2.8, 4.4);
  const layers = [];
  for (const layer of [
    { left: -1500, right: 3500, top: 880, foot: 1002, depth: 39, lights: [], order: 1.16, sway: 0, bank: { line: 960, colour: [74, 122, 140], pale: 1, sides: { line: 984, colour: [32, 86, 104], pale: 0.5, gap: [360, 1040] } } },
    { left: -1500, right: 3400, top: 880, foot: waterLineAt(SHOT, SMOKE_DEPTH), depth: SMOKE_DEPTH, lights: SMOKE_LIGHTS, order: 1.22, sway: 0.5 },
    { left: -900, right: 3000, top: 915, foot: waterLineAt(SHOT, 31), depth: 31, lights: [[500, 1000, 120, 0.4], [1760, 998, 150, 0.45], [2040, 1000, 140, 0.6]], order: 1.28, sway: -0.4 },
  ]) {
    const picture = paintSmoke(tile, { left: layer.left, right: layer.right, top: layer.top, foot: layer.foot, lights: layer.lights, step, bank: layer.bank });
    const map = textureFrom(THREE, picture.canvas, false, 1);
    const holder = new THREE.Group();
    group.add(holder);
    const material = makeShownMaterial(THREE, settings, day, 0.4, { map, transparent: true, depthWrite: false });
    addPicture(THREE, { group: holder }, placeInShot, picture, flatDepth(layer.depth), layer.order, material, 2);
    layers.push({ holder, sway: layer.sway });
  }
  return layers;
}

// Lays the matt blue skin of low mist on the water: whole toward the islet, and drifting
// patches of it, a few metres wide, nearer the player.
function addWaterSkin(THREE, context, day, tile) {
  const { group, settings, quality } = context;
  // Its picture is a plan of the water in metres: across, and how far out.
  const area = { left: -17, right: 17, top: -31, bottom: -5.4 };
  const canvas = paintSoftly(area, countFor(quality, 0.07, 0.1, 0.14), (across, down) => {
    const away = -down;
    const broad = noiseAt(tile, across * 2.6 + 40, away * 5 + 90);
    const wisps = noiseAt(tile, across * 9 + 10, away * 26 + 30);
    const patch = smoothStep(0.5, 0.66, broad + (wisps - 0.5) * 0.22);
    const far = smoothStep(17, 28, away + (broad - 0.5) * 9);
    const cover = Math.max(0.74 * patch * smoothStep(5.6, 8, away), 0.8 * far) * smoothStep(17, 13, Math.abs(across));
    const colour = blend([14, 78, 124], [47, 112, 158], 0.8 * far * (0.6 + 0.6 * wisps));
    return [colour[0], colour[1], colour[2], 255 * (0.09 + 0.91 * cover)];
  });
  const map = textureFrom(THREE, canvas, false, countFor(quality, 4, 2, 1));
  const geometry = new THREE.PlaneGeometry(area.right - area.left, area.bottom - area.top);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((area.left + area.right) / 2, WATER_LEVEL + 0.035, (area.top + area.bottom) / 2);
  const skin = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0.4, { map, transparent: true, depthWrite: false }));
  skin.renderOrder = 0.93;
  group.add(skin);
}

// Adds the sparks. Returns the two kinds, `onFragment` and `inWood`: each holds its material,
// its `map` and how many `sets` of sparks that has, one above another.
function addSparks(THREE, context, day) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const share = countFor(quality, 1, 0.76, 0.48);
  // Hangs up one kind of them, on a sheet that shows one set at a time.
  function hangSparks(sets, area, scale, depth, order) {
    const map = textureFrom(THREE, paintSparks(random, area, scale * share, sets).canvas, false, countFor(quality, 4, 2, 1));
    map.repeat.set(1, 1 / sets.length);
    const material = makeShownMaterial(THREE, settings, day, 0, { map, transparent: true, depthWrite: false });
    const sheet = { left: area[0], top: area[1], right: area[2], bottom: area[3] };
    addPicture(THREE, context, placeInShot, sheet, flatDepth(depth), order, material, 2);
    return { material, map, sets: sets.length };
  }
  return {
    onFragment: hangSparks(FRAGMENT_SPARKS, FRAGMENT_SPARK_AREA, 2.3, FRAGMENT_DEPTH - 0.1, 1.32),
    inWood: hangSparks(WOOD_SPARKS, WOOD_SPARK_AREA, 0.95, GREAT_TREE_DEPTH - 0.5, 1.27),
  };
}

// Lights one set of `sparks`, counted from the lowest in its picture, `bright` (0 to 1).
function showSparks(sparks, set, bright) {
  sparks.map.offset.y = set / sparks.sets;
  sparks.material.opacity = Math.min(1, bright);
}

// Some number from 0 to 1 that belongs to a whole `beat` and a `start`.
function chanceAt(beat, start) {
  return Math.abs(Math.sin(beat * 12.9898 + start * 78.233) * 43758.5453) % 1;
}

// Makes `sparks` flicker: they jump to a new brightness, between `low` and `low` + `high`,
// `rate` times a second, and now and then to another set.
function flickerSparks(sparks, clock, start, rate, low, high) {
  const beat = Math.floor(clock * rate);
  const chance = chanceAt(beat, start);
  const set = Math.floor(chanceAt(Math.floor(beat / 3), start + 5) * sparks.sets);
  showSparks(sparks, set, low + high * chance * chance);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Dark Forest (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  // The same weather in the sky, where a flash is brightest.
  const outside = makeDay(THREE, HAZE_COLOUR);
  // The sparks keep their own light in any weather.
  const steady = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  const mirror = addPictures(THREE, context, day, outside, tile);
  const smoke = addSmoke(THREE, context, day, tile);
  const sparks = addSparks(THREE, context, steady);
  addWaterSkin(THREE, context, day, tile);
  addIsletTufts(THREE, context, day, tile);
  const { wetStone, floating } = addBank(THREE, context, day, tile);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);
  let storm = 0;
  let rockPhase = 0;
  let lastClock = 0;

  // A landed fish lies on the rim.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry past the far shores, and on the islet.
  extras.isDryAt = function isDryAt(x, z) {
    const away = Math.max(0.5, 0.2 - z);
    return away > 21 || away > shoreDepthAt(SHOT.middle + x / (SHOT.pointShare * away)) - 0.6;
  };
  extras.animate = function animate(clock) {
    // The clock stands at 0 for a player who wants no movement.
    const isStill = clock === 0;
    mirror.time.value = clock;
    for (const layer of smoke) {
      layer.holder.position.x = Math.sin(clock * 0.05) * 3 * layer.sway;
    }
    if (isStill) {
      showSparks(sparks.onFragment, 2, 0.85);
      showSparks(sparks.inWood, 1, 0.6);
    } else {
      flickerSparks(sparks.onFragment, clock, 1, 9, 0.3 + 0.4 * storm, 0.9);
      flickerSparks(sparks.inWood, clock, 11, 6, 0.04, 0.85 + 0.5 * storm);
    }
    // The rocks bob faster in a storm. Their way through it is added up bit by bit, so that a
    // change in the weather doesn't make them jump.
    rockPhase += Math.max(0, Math.min(0.1, clock - lastClock)) * (0.35 + 0.5 * storm);
    lastClock = clock;
    for (const { mesh, rock } of floating) {
      mesh.position.y = rock.place[1] + Math.sin(rockPhase + rock.start) * rock.bob * (1 + storm);
      mesh.rotation.y = rock.start + clock * 0.04;
    }
  };
  extras.setWeather = function setWeather(weather) {
    storm = weather.storminess;
    for (const light of [day, outside]) {
      light.dayLight.value = 1 - 0.14 * weather.cloudiness - 0.3 * weather.storminess;
      light.dayHaze.value = 0.5 * weather.cloudiness + 0.22 * weather.storminess;
      light.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    }
    outside.dayFlash.value = 1.5 * weather.lightningGlow;
    day.dayFlash.value = 0.7 * weather.lightningGlow;
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
    // Wet stone is darker.
    wetStone.color.setScalar(1 - 0.35 * weather.wetness);
  };
}
