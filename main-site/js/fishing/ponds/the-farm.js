// Fishing: the scenery of the Farm, in the European Dead Zone.
//
// You stand on an old wooden jetty over a wide, still lake on a bright day, with the sun
// high behind you. One sharp, lopsided peak stands straight ahead with its feet in pale
// haze under white cloud. The jetty's arm goes out on the left with a park bench on it,
// and layered grey rocks climb away on the right.
//
// The jetty, posts, reeds and rocks are solid (the-farm-jetty.js, the-farm-shore.js).
// The sky and the mountains are painted (the-farm-sky.js) on sheets far out, and the same
// pictures, upside down, are what the lake mirrors. Colours are written as they should
// look on the screen (scene-paintings.js).
//
// The real jetty is only about 3 m wide. This one goes on to both sides of its two long
// beams, so that everybody fishing has room.

import { addBankGround, addBladeGrass, bankTopAt } from "../scene-meadow.js";
import { addMirror, addReflected, paintMirror } from "../scene-mirror.js";
import { addPicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { smoothStep } from "../scene-terrain.js";
import { addJetty, armSideGeometry, isOnJetty, jettyHeightAt, postGeometry } from "./the-farm-jetty.js";
import { addShoreThings, isInRocks } from "./the-farm-shore.js";
import { SHOT, paintMountains, paintSky } from "./the-farm-sky.js";

/* ------------------------------------------------------------------ */
/* Numbers                                                              */
/* ------------------------------------------------------------------ */

// The ground at both ends of the jetty (see scene-meadow.js). In the middle it lies out of
// sight under the planks.
const BANK = { top: -0.4, innerZ: -2.75, outerZ: -4.6, sideTop: 0.1, sideStartX: 5, endX: 19 };
// Its colours, as shares: under the grass, and where the earth is bare.
const GROUND_LOOK = { grassy: [0.4, 0.46, 0.17], bare: [0.56, 0.45, 0.33], lumpScale: 3, lumpStrength: 0.5 };

// How far out (metres) the sky and the mountains are: the mountains in front of the
// lightning, the sky behind it.
const SKY_REACH = 500;
const MOUNTAIN_REACH = 145;

// How much of the view the lake mirrors, and how that looks: deep teal, with the pale
// sky in it.
const MIRROR_AREA = { left: -900, right: 2360, tall: 620 };
const MIRROR_LOOK = { middleDepth: 200, reach: 170, tint: [0.36, 0.43, 0.42], lift: [-0.012, 0.0, -0.002], glint: [0.024, 0.032, 0.034], dim: 0.62, cover: [0.96, 0.92, 0.1, 0.4] };
// How much darker things close to are in the water.
const REFLECTED_TINT = [0.2, 0.25, 0.23];

// The colour of the haze that rain brings, and a storm's.
const HAZE_COLOUR = "#93a0a4";
const STORM_COLOUR = "#565f69";

/* ------------------------------------------------------------------ */
/* Across the lake                                                      */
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

// The sky and the mountains, and what the lake mirrors of them. Lightning
// (scene-weather.js, drawn at 1) strikes between the two. Returns the mirror's uniforms.
function addPictures(THREE, context, day, tile) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const rows = [
    { picture: paintSky(random, tile, countFor(quality, 3, 4.5, 7)), depth: SKY_REACH, haze: 0.95, order: -19, isSolid: true },
    { picture: paintMountains(random, tile, countFor(quality, 0.75, 0.6, 0.42)), depth: MOUNTAIN_REACH, haze: 0.82, order: 1.05 },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    const material = makeShownMaterial(THREE, settings, day, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    addPicture(THREE, context, placeInShot, row.picture, bentDepth(row.depth), row.order, material);
  }
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#b8d2d4");
  return addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK);
}

/* ------------------------------------------------------------------ */
/* The builder                                                          */
/* ------------------------------------------------------------------ */

// Builds the Farm (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random, quality } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  const mirror = addPictures(THREE, context, day, tile);
  addBankGround(THREE, context, day, tile, BANK, GROUND_LOOK);
  addBladeGrass(THREE, context, day, BANK, {
    foot: [0.07, 0.09, 0.025], tip: [0.5, 0.52, 0.2], tufts: [5200, 3000, 1400],
    // None comes up through the jetty.
    shareAt(x, z) {
      if (isOnJetty(x, z)) {
        return 0;
      }
      return smoothStep(0.3, 0.55, noiseAt(tile, x * 9 + 40, z * 13 + 80));
    },
  });
  const wooden = addJetty(THREE, context, day, tile);
  addShoreThings(THREE, context, day, tile);
  const near = joinGeometries(THREE, [postGeometry(THREE, countFor(quality, 12, 10, 7)), armSideGeometry(THREE)]);
  addReflected(THREE, context, day, near, REFLECTED_TINT, mirror.time);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);

  // A landed fish lies on the planks, or on a beam.
  extras.bankHeightAt = function bankHeightAt(x, z) {
    if (isOnJetty(x, z)) {
      return jettyHeightAt(x);
    }
    return Math.max(0, bankTopAt(BANK, x, z));
  };
  // Dry on the jetty's arm and the rocks.
  extras.isDryAt = function isDryAt(x, z) {
    return isOnJetty(x, z) || isInRocks(x, z);
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
  };
  extras.setWeather = function setWeather(weather) {
    day.dayLight.value = 1 - 0.16 * weather.cloudiness - 0.26 * weather.storminess;
    day.dayHaze.value = 0.62 * weather.cloudiness + 0.24 * weather.storminess;
    day.dayFlash.value = weather.lightningGlow;
    day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    mirror.rough.value = Math.max(weather.storminess, weather.wetness * 0.45);
    // Wet wood is darker.
    for (const material of wooden) {
      material.color.setScalar(1 - 0.42 * weather.wetness);
    }
  };
}
