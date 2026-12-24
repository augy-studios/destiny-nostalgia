// Fishing: the scenery of the Forgotten Shore, in the Cosmodrome.
//
// A dark creek runs out between sand banks to a misty sea, late in the afternoon.
// A cliff behind the player keeps the creek and the near banks in shade; the low
// sun reaches only the dunes beyond, where a rusted ship lies beached on the right
// with more wrecks and a ruin hazy behind it. Black mooring posts stand along the
// left bank under a wall of leaning concrete slabs.
//
// The banks, the posts, the near rocks and the plants are solid shapes. The rest
// is painted (forgotten-shore-parts.js and its fellows) on sheets that stand at their own depths.
// Colours are written as they should look on the screen (scene-paintings.js).

import { seededRandom } from "../fish-models.js";
import { bankGeometry, cardGeometry, dressStone, slabGeometry } from "../scene-banks.js";
import { addPicture, makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile, stepBetween } from "../scene-rock-paint.js";
import { WATER_LEVEL, smoothStep } from "../scene-terrain.js";
import { PLANT_KINDS, paintPlants, paintSand, paintSandstone, paintSeaHaze, paintSky, placeInShot } from "./forgotten-shore-parts.js";
import { paintWall } from "./forgotten-shore-quay.js";
import { paintBeachedShip } from "./forgotten-shore-ship.js";
import { paintFarWrecks } from "./forgotten-shore-wrecks.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#7e878a";

// The way to the sun: low on the left, behind the player.
const SUN_WAY = [-0.62, 0.62, 0.48];

// Where the creek's two edges run in the drawing, by how far down it. Both banks go
// on outward from there.
const RIGHT_EDGE = [[521, 660], [536, 684], [552, 706], [570, 690], [600, 676], [640, 690], [680, 716], [730, 700], [790, 690], [860, 720]];
const LEFT_EDGE = [[530, 316], [540, 334], [555, 380], [575, 424], [610, 436], [660, 420], [720, 400], [790, 380]];

// How far (metres) each bank is drawn aside near the player, to leave the water
// open for casting.
const RIGHT_ASIDE = 7;
const LEFT_ASIDE = 1.7;

// Where a place in the drawing lies on the ground at `height`, as [x, z].
function groundAt(across, down, height) {
  const place = placeInShot(across, down, 1);
  const depth = (height - 1.7) / (place[1] - 1.7);
  const open = smoothStep(21, 11, depth);
  // The right bank starts well left of the drawing's middle.
  if (across > 560) {
    return [place[0] * depth + RIGHT_ASIDE * open, 0.2 - depth];
  }
  return [place[0] * depth - LEFT_ASIDE * open, 0.2 - depth];
}

/* ------------------------------------------------------------------ */
/* The far pictures                                                     */
/* ------------------------------------------------------------------ */

// The pictures, kept between visits because they take a moment to paint, and the
// quality they were painted for.
const painted = { quality: "", pictures: [] };

// The sky, the haze on the sea, the far wrecks, the beached ship and the slab wall.
// The haze stands a little nearer than the wrecks so that it covers more of the sea,
// but is drawn behind them. Lightning
// (scene-weather.js, drawn at 1) strikes in front of the sky; the line and the rain
// (3 and over) are in front of everything.
function addFarPictures(THREE, context, day, tile) {
  const { settings, quality } = context;
  if (painted.quality !== quality) {
    // They have their own chances, so that everything else lands in the same place
    // whether or not they are painted on this visit.
    painted.pictures = [
      paintSky(tile, countFor(quality, 0.45, 0.35, 0.22)),
      paintSeaHaze(countFor(quality, 0.25, 0.25, 0.2)),
      paintFarWrecks(seededRandom(settings.seed + 5), countFor(quality, 1.7, 1, 0.55), tile),
      paintBeachedShip(seededRandom(settings.seed + 6), countFor(quality, 1.4, 1, 0.55), tile),
      paintWall(seededRandom(settings.seed + 7), countFor(quality, 1.1, 0.8, 0.45), tile),
    ];
    painted.quality = quality;
  }
  const rows = [
    { depth: 88, order: 0.9, haze: 0.95 },
    { depth: 40, order: 1.05, haze: 0.9 },
    { depth: 46, order: 1.1, haze: 0.8 },
    { depth: 21.5, order: 1.3, haze: 0.45 },
    { depth: 18, order: 1.4, haze: 0.4 },
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, painted.pictures[index].canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: true, depthWrite: false });
    addPicture(THREE, context, placeInShot, painted.pictures[index], () => { return row.depth; }, row.order, material);
  }
}

/* ------------------------------------------------------------------ */
/* The banks                                                            */
/* ------------------------------------------------------------------ */

// How brightly a place in the drawing is lit on the banks: sunlight beyond the
// cliff's shadow on the right, shade nearer and on the left.
function bankLight(across, down) {
  const hump = 0.86 + 0.14 * Math.sin(across * 0.021 + down * 0.09) * Math.sin(down * 0.13);
  if (across < 560) {
    return (0.12 + 0.1 * smoothStep(585, 545, down)) * hump;
  }
  return (0.18 + 0.5 * smoothStep(600 + across * 0.012, 545, down)) * hump;
}

// How high the bank with the water's edge `edge` stands at [x, z], which is `away`
// from that edge and at `down` in the drawing. Its near end goes down into the
// water.
function bankHeight(x, z, away, edge, down) {
  const swell = 0.5 + 0.5 * Math.sin(x * 0.55 + z * 0.4) * Math.sin(z * 0.5 - x * 0.2);
  const height = WATER_LEVEL - 0.1 + 0.2 * smoothStep(0, 40, away) + 0.26 * swell * smoothStep(20, 240, away);
  const first = edge[0][0];
  const last = edge[edge.length - 1][0];
  const sunk = smoothStep(first + 0.78 * (last - first), last, down);
  return height + (WATER_LEVEL - 0.5 - height) * sunk;
}

// Both sand banks.
function addBanks(THREE, context, day, tile) {
  const { group, settings, quality } = context;
  const parts = [];
  for (const side of [[RIGHT_EDGE, 3000], [LEFT_EDGE, -1500]]) {
    parts.push(bankGeometry(THREE, { edge: side[0], far: side[1], tile: 9, groundAt, lightAt: bankLight, heightAt: bankHeight }));
  }
  const map = textureFrom(THREE, paintSand(tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), makeShownMaterial(THREE, settings, day, 0.07, { map, vertexColors: true, side: THREE.DoubleSide })));
}

// Slabs of cracked sandstone along the right bank, with a stack of big ones beside
// the player, and a few low ones on the left.
function addRocks(THREE, context, day, tile) {
  const { group, settings, random, quality } = context;
  const parts = [];
  // Adds one slab: its middle, half sizes, top, how thick it is and its light.
  function addSlab(x, z, wide, deep, top, thick, light) {
    const points = [];
    for (let side = 0; side < 13; side += 1) {
      const turn = -(side / 13) * Math.PI * 2;
      const reach = 0.82 + random() * 0.32;
      points.push([x + Math.cos(turn) * wide * reach, z + Math.sin(turn) * deep * reach]);
    }
    parts.push(dressStone(THREE, slabGeometry(THREE, points, top, thick), { stone: "#e8dccf", moss: "#7c7a4a", mossy: 0.1, bright: light, tile: 2.6, sunWay: SUN_WAY }));
  }
  const slabs = [
    [6.3, -6.3, 0.9, 0.7, 0.1, 0.6, 0.3], [7.5, -7.1, 1.3, 1, 0.46, 0.9, 0.4], [8.4, -8.3, 1.4, 1, 0.62, 0.9, 0.55], [9.9, -7.6, 2, 1.3, 1.02, 1.4, 0.5], [10.4, -8.2, 1.5, 1, 1.42, 0.6, 0.66],
    [9.1, -5.4, 2, 1.2, 0.6, 1.1, 0.24], [6.5, -9.4, 0.7, 0.5, 0.04, 0.4, 0.42], [7.1, -10.6, 0.9, 0.6, 0.2, 0.5, 0.5], [12.9, -9, 1.9, 1.3, 1.1, 1.5, 0.62], [13.6, -11.8, 1.7, 1, 0.7, 1, 0.85],
    [-6.7, -6.6, 0.8, 0.5, 0.06, 0.5, 0.18], [-7.6, -11.4, 1, 0.6, 0.2, 0.6, 0.2], [-7, -15.2, 0.7, 0.4, 0, 0.4, 0.3],
    // Lying nearly level with the sand where the player stands.
    [3.5, -2.15, 1.25, 0.55, 0.05, 0.3, 0.26], [4.9, -2.5, 0.8, 0.45, 0.1, 0.35, 0.3], [-3.5, -2.5, 0.9, 0.4, 0.04, 0.3, 0.2], [2, -1.75, 0.5, 0.28, 0.03, 0.2, 0.22],
  ];
  for (const slab of slabs) {
    addSlab(...slab);
  }
  // Low broken pieces along the water's edge.
  for (let piece = 0; piece < countFor(quality, 46, 34, 18); piece += 1) {
    const down = 552 + Math.pow(random(), 1.2) * 170;
    const place = groundAt(stepBetween(RIGHT_EDGE, down) + 4 + random() * random() * 90, down, WATER_LEVEL);
    const size = 0.14 + random() * random() * 0.5;
    addSlab(place[0], place[1], size * 1.4, size, WATER_LEVEL + 0.04 + random() * 0.14, 0.3, 0.26 + 0.7 * bankLight(700, down));
  }
  const map = textureFrom(THREE, paintSandstone(tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), makeShownMaterial(THREE, settings, day, 0.03, { map, vertexColors: true })));
}

// Gives a solid shape one colour, darker on the sides turned from the sun.
function tint(THREE, geometry, colour) {
  const normal = geometry.getAttribute("normal");
  const colours = new Float32Array(normal.count * 3);
  for (let index = 0; index < normal.count; index += 1) {
    const facing = normal.getX(index) * SUN_WAY[0] + normal.getY(index) * SUN_WAY[1] + normal.getZ(index) * SUN_WAY[2];
    const light = 0.4 + 0.75 * Math.max(0, facing);
    colours[index * 3] = colour[0] * light;
    colours[index * 3 + 1] = colour[1] * light;
    colours[index * 3 + 2] = colour[2] * light;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// The three mooring posts: an eight-sided concrete sleeve, a tight bundle of rods
// that narrows upward out of it, and short stakes at the foot. All but black.
function addPosts(THREE, context, day) {
  const { group, settings, random } = context;
  const parts = [];
  const rustColour = [0.013, 0.0095, 0.0085];
  const sleeveColour = [0.012, 0.0095, 0.009];
  // [x, z, height out of the water]
  for (const post of [[-5.35, -6.1, 2.35], [-6.1, -9.7, 2.6], [-6.9, -13.4, 2.6]]) {
    const [x, z, tall] = post;
    const foot = WATER_LEVEL - 0.4;
    const sleeve = new THREE.CylinderGeometry(0.225, 0.235, tall * 0.61 + 0.4, 8);
    sleeve.translate(x, foot + (tall * 0.61 + 0.4) / 2, z);
    parts.push(tint(THREE, sleeve.toNonIndexed(), sleeveColour));
    const lip = new THREE.CylinderGeometry(0.245, 0.245, 0.07, 8);
    lip.translate(x, foot + tall * 0.61 + 0.36, z);
    parts.push(tint(THREE, lip.toNonIndexed(), sleeveColour));
    for (let rod = 0; rod < 7; rod += 1) {
      const turn = (rod / 7) * Math.PI * 2;
      const long = tall * (0.36 + random() * 0.035);
      const bar = new THREE.CylinderGeometry(0.042, 0.054, long, 6);
      bar.translate(0, long / 2, 0);
      bar.rotateZ(0.075 * Math.cos(turn));
      bar.rotateX(-0.075 * Math.sin(turn));
      bar.translate(x + Math.cos(turn) * 0.145, foot + tall * 0.61 + 0.4, z + Math.sin(turn) * 0.145);
      parts.push(tint(THREE, bar.toNonIndexed(), rustColour));
    }
    for (const ring of [0.72, 0.93]) {
      const band = new THREE.CylinderGeometry(0.195 - (ring - 0.72) * 0.25, 0.2 - (ring - 0.72) * 0.25, 0.045, 10);
      band.translate(x, foot + tall * ring + 0.4, z);
      parts.push(tint(THREE, band.toNonIndexed(), rustColour));
    }
    for (let stake = 0; stake < 6; stake += 1) {
      const turn = stake * 1.05 + 0.4;
      const high = 0.6 + random() * 0.4;
      const stub = new THREE.CylinderGeometry(0.047, 0.052, high, 6);
      stub.translate(x + Math.cos(turn) * 0.34, foot + high / 2 + 0.2, z + Math.sin(turn) * 0.34);
      parts.push(tint(THREE, stub.toNonIndexed(), rustColour));
    }
  }
  group.add(new THREE.Mesh(joinGeometries(THREE, parts), makeShownMaterial(THREE, settings, day, 0.07, { vertexColors: true })));
}

// Scrub and dry grass on the banks, in patches.
function addPlants(THREE, context, day) {
  const { group, settings, random, quality, terrain } = context;
  const clumps = [];
  // Adds one clump at a place in the drawing on one of the banks.
  function plant(across, down, edge, size) {
    const place = groundAt(across, down, 0);
    const foot = bankHeight(place[0], place[1], Math.abs(across - stepBetween(edge, down)), edge, down);
    if (foot < WATER_LEVEL + 0.02) {
      return;
    }
    const tall = size * (0.7 + random() * 0.6);
    clumps.push({ x: place[0], y: foot - 0.03, z: place[1], kind: Math.min(2, Math.floor(random() * 2.3)), half: tall * 0.75, tall, tone: (0.12 + 1.1 * bankLight(across, down)) * (0.8 + random() * 0.4) });
  }
  let left = countFor(quality, 760, 480, 240);
  for (let attempt = 0; attempt < 6000 && left > 0; attempt += 1) {
    const down = 546 + Math.pow(random(), 1.3) * 240;
    const across = stepBetween(RIGHT_EDGE, down) + 50 + Math.pow(random(), 1.2) * 1700;
    const patch = Math.sin(across * 0.013 + down * 0.05) * Math.sin(down * 0.071 - across * 0.006) + (across - 1300) / 1400;
    if (patch > 0.12 + random() * 0.5) {
      plant(across, down, RIGHT_EDGE, 0.34);
      left -= 1;
    }
  }
  for (let clump = 0; clump < countFor(quality, 160, 110, 60); clump += 1) {
    const down = 545 + random() * 150;
    plant(stepBetween(LEFT_EDGE, down) - 30 - Math.pow(random(), 1.5) * 700, down, LEFT_EDGE, 0.32);
  }
  // Bushes between the big slabs, and a little dry grass on the player's own bank.
  for (const bush of [[8.4, -6.4, 0.7], [9, -6.3, 0.8], [7.8, -5.9, 0.6], [10.6, -6.4, 0.9], [7.9, -8.6, 0.6], [11.6, -7.4, 0.8], [8.6, -9.2, 0.6]]) {
    for (let clump = 0; clump < 4; clump += 1) {
      const tall = bush[2] * (0.7 + random() * 0.5);
      clumps.push({ x: bush[0] + (random() - 0.5) * 0.7, y: 0, z: bush[1] + (random() - 0.5) * 0.5, kind: 0, half: tall * 0.65, tall, tone: 0.3 + random() * 0.3 });
    }
  }
  for (let clump = 0; clump < countFor(quality, 110, 70, 36); clump += 1) {
    const x = (random() - 0.5) * 20;
    const z = -0.9 - random() * 3;
    const foot = terrain.heightAt(x, z);
    if (foot > WATER_LEVEL + 0.12 && Math.sin(x * 1.3 + 2) * Math.sin(z * 1.9) > 0.1) {
      const tall = 0.1 + random() * 0.14;
      clumps.push({ x, y: foot - 0.01, z, kind: 1 + Math.floor(random() * 2), half: tall * 0.7, tall, tone: 0.14 + random() * 0.14 });
    }
  }
  const map = textureFrom(THREE, paintPlants(random, countFor(quality, 256, 256, 128)), false, 2);
  group.add(new THREE.Mesh(cardGeometry(THREE, random, clumps, PLANT_KINDS), makeShownMaterial(THREE, settings, day, 0.07, { map, vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide })));
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the shore (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { random, extras, settings, terrain } = context;
  // The sky is made by now; what is left in the settings is what the water mirrors.
  // The cliff behind the player keeps the creek darker than the sky.
  Object.assign(settings, { zenith: "#2c3a46", horizon: "#58666e" });
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  addFarPictures(THREE, context, day, tile);
  addBanks(THREE, context, day, tile);
  addRocks(THREE, context, day, tile);
  addPosts(THREE, context, day);
  addPlants(THREE, context, day);

  // Where the banks stand in the water.
  extras.isDryAt = function isDryAt(x, z) {
    if (z > -13) {
      return x > 4.9 || x < -6;
    }
    // Farther out the right bank slants across, up to the painted dunes.
    return z < -20 || x < -8.5 || x > 2.3 + (z + 14) * 1.2;
  };
  // Where a landed fish lies.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(terrain.heightAt(x, z), WATER_LEVEL);
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.34 * weather.cloudiness - 0.12 * weather.storminess;
    day.dayHaze.value = 0.72 * weather.cloudiness + 0.12 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.3 * weather.storminess);
  };
}
