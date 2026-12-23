// Fishing: the scenery of the Gardens of Esila, in the Dreaming City.
//
// You stand on a paved terrace high over a sea of cloud, at the low white kerb of a dark,
// clear pond. An old tree stands on a white saucer across the water, propped on thick roots
// over the rocks, and a slim carved bridge comes down from it. Behind it is the great dome of
// ribs under curtains of vines, with a white-hot ring in the sky over its shoulder, and a dark
// cliff with a thin waterfall closes the view on the right.
//
// The terrace, planters, urns, near boulders and lily pads are solid
// (gardens-of-esila-shore.js). Everything over the water is painted (gardens-of-esila-sky.js,
// -saucer.js, -dome.js, -rocks.js) on sheets at their own depths, and the same pictures,
// upside down, are what the pond mirrors. Colours are written as they should look on the
// screen (scene-paintings.js).
//
// In a storm the sky turns the green of the city's own curse, with small black flecks hanging
// in the air and green flashes behind the dome.

import { makeCragTile } from "../scene-cave.js";
import { addMirror, addReflected, paintMirror } from "../scene-mirror.js";
import { addPicture, addShorePicture, makeDay, makeLevelShot, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { joinGeometries } from "../scene-plants.js";
import { makeNoiseTile } from "../scene-rock-paint.js";
import { paintDome } from "./gardens-of-esila-dome.js";
import { paintCliff, paintGreatBoulder, paintShore, paintStack } from "./gardens-of-esila-rocks.js";
import { paintSaucer } from "./gardens-of-esila-saucer.js";
import { addGarden, bankHeightAt, isOnGround } from "./gardens-of-esila-shore.js";
import { SHOT, addGlare, cloudDepthAt, paintCloudSea, paintFarThings, paintSky } from "./gardens-of-esila-sky.js";

// How far out (metres) the sky and the far things are. Lightning strikes between the two.
const SKY_REACH = 500;
const FAR_REACH = 230;

// How much of the view the pond mirrors, and how that looks: dark and olive.
const MIRROR_AREA = { left: -1500, right: 3300, tall: 640 };
const MIRROR_LOOK = { middleDepth: 60, tint: [0.52, 0.48, 0.34], lift: [0.026, 0.024, 0.006], glint: [0.04, 0.052, 0.095], dim: 0.62, cover: [0.97, 0.86, 0.1, 0.4] };
// How much darker things close to are in the water.
const REFLECTED_TINT = [0.42, 0.38, 0.42];

// The colours of the haze that rain brings, and a storm's: the city's green curse.
const HAZE_COLOUR = "#77789c";
const STORM_COLOUR = "#2f5c58";

// Gives how far out a picture is at a place in the drawing: `reach` metres, bending round
// the player so that its ends stay in sight in a wide window.
function bentDepth(reach) {
  return function depthAt(down, across) {
    const aside = (across - SHOT.middle) * SHOT.pointShare;
    const up = (SHOT.seaLine - down) * SHOT.pointShare;
    return reach / Math.sqrt(1 + aside * aside + up * up);
  };
}

// Everything over the water, furthest first, and what the pond mirrors of it. `day` lights
// the garden, `outside` the sky. Returns the mirror's uniforms and the glare's.
function addPictures(THREE, context, day, outside, tile) {
  const { settings, random, quality } = context;
  const placeInShot = makeLevelShot(SHOT);
  const crags = makeCragTile(random);
  const share = countFor(quality, 1.4, 1.05, 0.7);
  const step = countFor(quality, 1.1, 1.6, 2.5);
  const leaves = countFor(quality, 1, 0.72, 0.42);
  const rows = [
    { picture: paintSky(random, tile, countFor(quality, 0.57, 0.5, 0.3), step * 3.4), depth: SKY_REACH, bends: true, haze: 0.9, order: -19, isSolid: true, day: outside, wash: "rgba(74, 70, 40, 0.6)" },
    { picture: paintFarThings(random, tile, share * 0.72), depth: FAR_REACH, bends: true, haze: 0.7, order: 1.05, day: outside },
    { picture: paintStack(random, tile, crags, share, step * 1.15, leaves), depth: 74, haze: 0.4, order: 1.1 },
    { picture: paintDome(random, tile, share * 1.1, step * 0.9, leaves), depth: 62, haze: 0.34, order: 1.14 },
    { picture: paintCliff(random, tile, crags, 2480, 4600, share * 0.42, step * 3, leaves * 0.4, true), depth: 54, haze: 0.3, order: 1.18 },
    { picture: paintCliff(random, tile, crags, 840, 2560, share * 0.9, step * 1.45, leaves, false), depth: 54, haze: 0.3, order: 1.2 },
    { picture: paintSaucer(random, tile, crags, share * 1.1, step * 0.85, leaves), depth: 36, haze: 0.16, order: 1.3 },
    { picture: paintShore(random, tile, crags, share * 0.9, step), depth: 27, haze: 0.12, order: 1.4 },
    { picture: paintGreatBoulder(random, tile, crags, share, step), depth: 17, haze: 0.06, order: 1.5 },
  ];
  for (const row of rows) {
    const map = textureFrom(THREE, row.picture.canvas, false, countFor(quality, 4, 2, 1));
    let rowDay = day;
    if (row.day !== undefined) {
      rowDay = row.day;
    }
    let depthAt = () => {
      return row.depth;
    };
    if (row.bends === true) {
      depthAt = bentDepth(row.depth);
    }
    const material = makeShownMaterial(THREE, settings, rowDay, row.haze, { map, transparent: row.isSolid !== true, depthWrite: row.isSolid === true });
    addPicture(THREE, context, placeInShot, row.picture, depthAt, row.order, material);
  }
  // The cloud stands close behind the planter, so it isn't in the pond.
  const cloud = paintCloudSea(tile, countFor(quality, 0.5, 0.4, 0.3), step * 2.4);
  const cloudMap = textureFrom(THREE, cloud.canvas, false, countFor(quality, 4, 2, 1));
  addShorePicture(THREE, context, placeInShot, cloud, cloudDepthAt, 1.26, makeShownMaterial(THREE, settings, outside, 0.6, { map: cloudMap, transparent: true, depthWrite: false }));
  const glare = addGlare(THREE, context, outside, placeInShot, 34);
  const mirrored = paintMirror(SHOT, MIRROR_AREA, rows, countFor(quality, 2048, 1536, 1024), "#5a5a78");
  return { mirror: addMirror(THREE, context, day, SHOT, MIRROR_AREA, mirrored, MIRROR_LOOK), glare };
}

// Small black flecks that hang in the air in a storm, as the curse has them. Returns them.
function addFlecks(THREE, context, day) {
  const { group, settings, random, quality } = context;
  const positions = [];
  const count = countFor(quality, 130, 90, 50);
  for (let index = 0; index < count; index += 1) {
    const z = -6 - random() * 24;
    const x = (random() * 2 - 1) * (3 - z * 0.8);
    const y = 0.9 + random() * (1 - z * 0.42);
    const size = 0.012 + random() * random() * 0.06;
    const tall = size * (1 + random() * 3);
    positions.push(x - size, y, z, x + size * (random() - 0.5), y - tall, z, x + size, y + size * random(), z);
    positions.push(x - size, y, z, x + size, y + size * random(), z, x + size * (random() - 0.5), y + tall * 0.7, z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  const flecks = new THREE.Mesh(geometry, makeShownMaterial(THREE, settings, day, 0, { color: "#07060a", side: THREE.DoubleSide }));
  flecks.name = "flecks";
  flecks.visible = false;
  group.add(flecks);
  return flecks;
}

// Builds the Gardens of Esila (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, random } = context;
  const day = makeDay(THREE, HAZE_COLOUR);
  const outside = makeDay(THREE, HAZE_COLOUR);
  const tile = makeNoiseTile(random);
  const { mirror, glare } = addPictures(THREE, context, day, outside, tile);
  const garden = addGarden(THREE, context, day, tile);
  addReflected(THREE, context, day, joinGeometries(THREE, garden.mirrored), REFLECTED_TINT, mirror.time);
  const flecks = addFlecks(THREE, context, day);
  const rainHaze = new THREE.Color(HAZE_COLOUR);
  const stormHaze = new THREE.Color(STORM_COLOUR);
  let nod = 0;

  // A landed fish lies on the paving.
  extras.bankHeightAt = function heightOfBank(x, z) {
    return Math.max(0, bankHeightAt(x, z));
  };
  // Dry in the planters, on the rocks and the far shore.
  extras.isDryAt = function isDryAt(x, z) {
    return isOnGround(x, z);
  };
  extras.animate = function animate(clock) {
    mirror.time.value = clock;
    // The pads rise and sink a little, more in the rain, and lie as much higher in rough
    // weather as the mirror does.
    garden.pads.position.y = 0.05 * mirror.rough.value + Math.sin(clock * 1.1) * (0.002 + 0.006 * nod);
    flecks.position.y = Math.sin(clock * 0.3) * 0.12;
  };
  extras.setWeather = function setWeather(weather) {
    for (const light of [day, outside]) {
      light.dayLight.value = 1 - 0.14 * weather.cloudiness - 0.24 * weather.storminess;
      light.dayHaze.value = 0.6 * weather.cloudiness + 0.2 * weather.storminess;
      light.dayFlash.value = 0.8 * weather.lightningGlow;
      light.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
    }
    outside.dayFlash.value = 1.7 * weather.lightningGlow;
    // The ring dims to a pale disc, and without it nothing throws a shadow.
    glare.shining.value = 1 - 0.8 * weather.cloudiness;
    garden.shadows.opacity = Math.max(0, 1 - weather.cloudiness);
    garden.shadows.visible = garden.shadows.opacity > 0.05;
    flecks.visible = weather.storminess > 0.3;
    nod = weather.wetness;
    mirror.rough.value = Math.max(0.13, 0.8 * weather.storminess, weather.wetness * 0.35);
  };
}
