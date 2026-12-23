// Fishing: the scenery of the Mothyards, in the Cosmodrome.
//
// You stand on smooth brown sandstone at the edge of a deep blue lake. Rusty wrecked
// airliners lie on the left bank, and the tail of another stands out of the water ahead.
// The Cosmodrome's endless pale wall runs along behind the far bank, with launch towers and
// a warm mountain in the haze to its right.
//
// The planes, the rock and the shrubs are solid (mothyards-planes.js, mothyards-shore.js).
// The sky, the wall and the far bank are painted (mothyards-far.js) on sheets that stand far
// out, and the same pictures, upside down, are what the lake mirrors. Colours are written as
// they should look on the screen (scene-paintings.js).
//
// The game's own lookout is on a rock too high up to fish from, so this is the shore below.

import { layeredLight, makeCragTile } from "../scene-cave.js";
import { addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, paintMirror } from "../scene-mirror.js";
import { addPicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { BANK_REACH, SHOT, paintFarBank, paintMountain, paintSky, paintWall } from "./mothyards-far.js";
import { addPlanes } from "./mothyards-planes.js";
import { BANK, addShore, isOnLeftBank, leftBankAt } from "./mothyards-shore.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// How far out (metres) the painted pictures stand.
const SKY_REACH = 520;
const MOUNTAIN_REACH = 300;
const WALL_REACH = 170;

// How much of the view the lake mirrors, and how that looks: deep blue, with the piers of
// the wall in it as long pale streaks.
const MIRROR_AREA = { left: -900, right: 2580, tall: 620 };
const MIRROR_LOOK = { middleDepth: 150, reach: 64, tint: [0.13, 0.19, 0.26], lift: [-0.008, 0.004, 0.026], glint: [0.025, 0.035, 0.05], dim: 0.6, cover: [0.97, 0.86, 0.1, 0.4] };

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#a3adb0";
const STORM_COLOUR = "#5c6670";

/* ------------------------------------------------------------------ */
/* Over the lake                                                        */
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

// The painted pictures, furthest first, and what the lake mirrors of them. Lightning
// (scene-weather.js, drawn at 1) strikes between the sky and the rest. Returns the mirror's
// uniforms.
function addPictures(THREE, context, day, tile) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const crags = makeCragTile(random);
  const share = countFor(quality, 1, 0.76, 0.5);
  const step = countFor(quality, 1, 1.5, 2.4);
  const rows = [
    { picture: paintSky(tile, step * 3), depth: SKY_REACH, haze: 0.95, order: -19, isSolid: true },
    { picture: paintMountain(random, tile, 1.4 * share, step * 1.6), depth: MOUNTAIN_REACH, haze: 0.9, order: 1.05 },
    { picture: paintWall(random, tile, -900, 840, 2.3 * share), depth: WALL_REACH, haze: 0.7, order: 1.1 },
    { picture: paintWall(random, tile, 840, 1800, 2.3 * share), depth: WALL_REACH, haze: 0.7, order: 1.11 },
  ];
  for (const side of [[-1300, 840], [840, 2980]]) {
    // The far bank stands straight across the lake.
    rows.push({ picture: paintFarBank(random, tile, crags, side[0], side[1], 1.8 * share, step, layeredLight), depth: BANK_REACH, isStraight: true, haze: 0.5, order: 1.2 });
  }
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    let depthAt = bentDepth(row.depth);
    if (row.isStraight === true) {
      depthAt = function straightDepth() {
        return row.depth;
      };
    }
    addPicture(THREE, context, placeInShot, row.picture, depthAt, row.order, material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#b4c0c4");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Mothyards (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  const mirror = addPictures(THREE, context, day, tile);
  const rocky = addShore(THREE, context, day, tile);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.09, 0.075, 0.03], tip: [0.46, 0.39, 0.17], tufts: [3600, 2200, 1000],
    // Tufts in the hollows of the rock, most of them at the sides.
    shareAt(x, z) {
      const aside = smoothStep(4.4, 7.4, Math.abs(x));
      return smoothStep(0.6, 0.76, noiseAt(tile, x * 12 + 40, z * 15 + 80) + 0.16 * aside) * (0.35 + 0.65 * aside) * smoothStep(-4.1, -3.7, z);
    },
  });
  // Gives how high the left bank is under a plane.
  function groundAt(x, z) {
    return leftBankAt(tile, x, z);
  }
  rocky.push(addPlanes(THREE, context, day, tile, groundAt, mirror.time));
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);

  // A landed fish lies on the rock.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry on the left bank, and past the far one.
  extras.isDryAt = function isDryAt(x, z) {
    return z < 0.2 - BANK_REACH || isOnLeftBank(tile, x, z);
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.2 * weather.cloudiness - 0.28 * weather.storminess;
    day.dayHaze.value = 0.6 * weather.cloudiness + 0.24 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
    // Wet rock and rust are darker.
    for (const material of rocky) {
      material.color.setScalar(1 - 0.36 * weather.wetness);
    }
  };
}
