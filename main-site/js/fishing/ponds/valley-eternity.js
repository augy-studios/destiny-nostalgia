// Fishing: the scenery of Valley, in Eternity.
//
// You stand on a slab of white marble at the edge of a still blue lake. Across it
// lies the wreck of two marble prows, with a long square beam out over the water;
// a leaning tower stands to its left, and behind it all a huge dark planet, with a
// star on its rim, sinks behind bleached white cliffs.
//
// The marble underfoot is solid. Everything over the water is painted
// (valley-eternity-parts.js, valley-eternity-ruins.js) on sheets that stand at their
// own depths, and the same pictures, upside down, are what the lake mirrors. Colours
// are written as they should look on the screen (scene-paintings.js).
//
// The lake runs up a beach that is hidden under the marble (scene-shore.js), so the
// marble ends in a raised step the waves stay behind, and its two ends (where that
// beach curves away) are great blocks.

import { joinGeometries } from "../scene-plants.js";
import { countFor } from "../scene-parts.js";
import { stonePiece } from "../scene-banks.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { makeNoiseTile } from "../scene-rock-paint.js";
import { SHOT, makeStones, paintBoulder, paintFarShore, paintFarWalls, paintMarble, paintPlanet, paintSky, shoreDepthAt, shoreFootAt } from "./valley-eternity-parts.js";
import { paintBeam, paintDisc, paintRuins } from "./valley-eternity-ruins.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The marble: where the step along its edge starts and ends, how high it is, and
// where the great blocks at both ends start and stop (metres).
const STEP_TOP = 0.16;
const STEP_INNER_Z = -3.05;
const STEP_OUTER_Z = -4.9;
const BLOCK_TOP = 0.5;
const BLOCK_START_X = 7.6;
const BLOCK_END_X = 19;
// Metres of marble one copy of its picture covers.
const MARBLE_TILE = 4;

// How much of the view the lake mirrors, and how that looks: a deeper blue than what
// it shows, with a little light on the ripples close to.
const MIRROR_AREA = { left: -700, right: 2620, tall: 400 };
const MIRROR_LOOK = { middleDepth: 58, tint: [0.44, 0.65, 0.84], lift: [0, 0.015, 0.04], glint: [0.05, 0.09, 0.11], cover: [0.96, 0.3, 0.045, 0.25] };

// The colour of the haze that rain brings.
const HAZE_COLOUR = "#46678f";

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
/* ------------------------------------------------------------------ */

// The sky, the cliffs and the ruins, furthest first, and what the lake mirrors of
// them. Lightning (scene-weather.js, drawn at 1) strikes in front of the sky and
// the planet and behind the rest; the line, the drops and the rain (3 and over) are in
// front of it all. Returns the mirror's uniforms.
function addFarPictures(THREE, context, day) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const tile = makeNoiseTile(random);
  const stones = makeStones(random);
  const share = countFor(quality, 1, 0.72, 0.42);
  const rows = [
    { picture: paintSky(random, countFor(quality, 4, 5, 8)), depth: 330, haze: 0.9, isSolid: true },
    { picture: paintPlanet(countFor(quality, 1.6, 1.2, 0.8)), depth: 320, haze: 0.75 },
    { picture: paintFarWalls(tile, stones, share), depth: 120, haze: 0.5 },
    { picture: paintRuins(random, tile, stones, countFor(quality, 2.2, 1.5, 0.9)), depth: 58, haze: 0.26 },
    { picture: paintBoulder(random, tile, stones, share), depth: 34, haze: 0.16 },
    { picture: paintFarShore(random, tile, stones, share), depth: 48, haze: 0.18, footAt: shoreFootAt },
    { picture: paintDisc(tile, countFor(quality, 2.2, 1.6, 1)), depth: 58, haze: 0.2 },
    { picture: paintBeam(random, tile, stones, countFor(quality, 2.2, 1.6, 1)), depth: 40, haze: 0.1 },
  ];
  const orders = [-19, -18, 1.1, 1.15, 1.2, 1.25, 1.27, 1.3];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    if (row.footAt !== undefined) {
      addShorePicture(THREE, context, placeInShot, row.picture, shoreDepthAt, orders[index], material);
      continue;
    }
    addPicture(THREE, context, placeInShot, row.picture, () => {
      return row.depth;
    }, orders[index], material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#1b3c6c");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

/* ------------------------------------------------------------------ */
/* Underfoot                                                            */
/* ------------------------------------------------------------------ */

// The slab: a level floor, a low step along the water and a great square block at
// each end, all with straight cut edges.
function addMarble(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const lit = [0.93, 0.98, 1];
  const dim = [0.74, 0.86, 0.95];
  const shade = [0.42, 0.6, 0.8];
  const deep = [0.26, 0.44, 0.68];
  const start = BLOCK_START_X;
  const edge = 0.025;
  const pieces = [
    stonePiece(THREE, [[-start, 0, 1.4], [start, 0, 1.4], [start, 0, STEP_INNER_Z], [-start, 0, STEP_INNER_Z]], [dim, dim], MARBLE_TILE),
    stonePiece(THREE, [[-start, 0, STEP_INNER_Z], [start, 0, STEP_INNER_Z], [start, STEP_TOP - edge, STEP_INNER_Z], [-start, STEP_TOP - edge, STEP_INNER_Z]], [deep, shade], MARBLE_TILE),
    // The step's worn, bright corner.
    stonePiece(THREE, [[-start, STEP_TOP - edge, STEP_INNER_Z], [start, STEP_TOP - edge, STEP_INNER_Z], [start, STEP_TOP, STEP_INNER_Z - edge], [-start, STEP_TOP, STEP_INNER_Z - edge]], [lit, lit], MARBLE_TILE),
    stonePiece(THREE, [[-start, STEP_TOP, STEP_INNER_Z - edge], [start, STEP_TOP, STEP_INNER_Z - edge], [start, STEP_TOP, STEP_OUTER_Z], [-start, STEP_TOP, STEP_OUTER_Z]], [lit, lit], MARBLE_TILE),
    stonePiece(THREE, [[-start, -0.9, STEP_OUTER_Z], [start, -0.9, STEP_OUTER_Z], [start, STEP_TOP, STEP_OUTER_Z], [-start, STEP_TOP, STEP_OUTER_Z]], [deep, shade], MARBLE_TILE),
  ];
  for (const side of [-1, 1]) {
    const near = side * start;
    const left = Math.min(near, side * BLOCK_END_X);
    const right = Math.max(near, side * BLOCK_END_X);
    pieces.push(stonePiece(THREE, [[left, BLOCK_TOP, 1.4], [right, BLOCK_TOP, 1.4], [right, BLOCK_TOP, STEP_OUTER_Z], [left, BLOCK_TOP, STEP_OUTER_Z]], [dim, lit], MARBLE_TILE));
    pieces.push(stonePiece(THREE, [[near, -0.9, 1.4], [near, -0.9, STEP_OUTER_Z], [near, BLOCK_TOP, STEP_OUTER_Z], [near, BLOCK_TOP, 1.4]], [deep, shade], MARBLE_TILE));
  }
  // Thin dark joints between the slabs, at different places on the floor and the step.
  const joints = [[-4.1, 0, -0.6, STEP_INNER_Z], [0.9, 0, -0.6, STEP_INNER_Z], [5.2, 0, -0.6, STEP_INNER_Z], [-2.2, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [2.7, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [6.6, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z], [-6.4, STEP_TOP, STEP_INNER_Z - edge, STEP_OUTER_Z]];
  for (const joint of joints) {
    const [across, high, near, far] = joint;
    pieces.push(stonePiece(THREE, [[across - 0.007, high + 0.003, near], [across + 0.007, high + 0.003, near], [across + 0.007, high + 0.003, far], [across - 0.007, high + 0.003, far]], [shade, shade], MARBLE_TILE));
  }
  const map = textureFrom(THREE, paintMarble(random, makeNoiseTile(random), countFor(quality, 1024, 1024, 512)), true, countFor(quality, 8, 4, 2));
  const material = makeShownMaterial(THREE, settings, day, 0, { map, vertexColors: true, side: THREE.DoubleSide });
  const marble = new THREE.Mesh(joinGeometries(THREE, pieces), material);
  marble.name = "marble";
  group.add(marble);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds Valley (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const mirror = addFarPictures(THREE, context, day);
  addMarble(THREE, context, day);

  // A landed fish lies on the step.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (z < STEP_INNER_Z) {
      return STEP_TOP;
    }
    return 0;
  };
  // The far shore comes in toward you on the right.
  extras.isDryAt = function isDryAt(x, z) {
    const away = 0.2 - z;
    const across = SHOT.middle + x / (SHOT.pointShare * away);
    return across > 790 && away > shoreDepthAt(across) - 1.5;
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.3 * weather.cloudiness;
    day.dayHaze.value = 0.6 * weather.cloudiness + 0.1 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.set(HAZE_COLOUR).multiplyScalar(1 - 0.4 * weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
  };
}
