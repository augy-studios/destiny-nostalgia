// Fishing: the scenery of the Pouka Pond, in the Hall of Heroes in Neomuna on Neptune.
//
// You stand on the pale stone rim of an indoor garden pond. A tall lilac panel stands
// straight across the turquoise water, with a thin waterfall coming out of the middle one
// of its three pill-shaped frames. Bronze plants stand in two round bowls in the water, two
// twisted trees with lily pads for leaves stand behind it before amber alcoves, and a
// ceiling painted with mazes of thin lines hangs over it all. Poukas swim about.
//
// The walls, panel and ceiling are painted (neomuna-pouka-pond-room.js); the rim, the
// ledges, the lamps (-rim.js, -room.js) and every plant (-plants.js, -leaves.js) are solid,
// coloured corner by corner (-shapes.js). The water and waterfall are in -water.js and the
// poukas in -poukas.js. Colours are written as they should look on the screen
// (scene-paintings.js).
//
// It is indoors, under a sealed roof (`isIndoors` in fish-data.js), so there is no sky
// and no drop falls inside (scene-weather.js setRoof()).
// Rain outside greys the light and swells the waterfall. In a storm the hall changes to its
// other light, as it does in the game: a golden glow from the waterfall, olive water and
// teal alcoves.

import { makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { paintLeaves } from "./neomuna-pouka-pond-leaves.js";
import { addBowlPlants, addTrees, addWaterPlants, makeGarden } from "./neomuna-pouka-pond-plants.js";
import { addPoukas } from "./neomuna-pouka-pond-poukas.js";
import { FLOOR_AREA, addBowls, addDarkFloor, addJars, addRim, addSeat, edgePlaces, floorBackAt, paintFloor, rimHeightAt } from "./neomuna-pouka-pond-rim.js";
import { addColumns, addLamps, addLedges, addPaintedRoom, addSoffits, addStacks, paintSoffits } from "./neomuna-pouka-pond-room.js";
import { addSheet, geometryOf, lightInRoom, makePile } from "./neomuna-pouka-pond-shapes.js";
import { addPondWater, addWaterfall } from "./neomuna-pouka-pond-water.js";

// The colour of the haze that rain brings to the room, and a storm's; and the teal that the
// alcoves turn to.
const RAIN_HAZE = "#62626f";
const STORM_HAZE = "#4a3517";
const ALCOVE_TEAL = "#2b6f6d";

// Worn stone and metal: a pale tile of soft blotches, specks and hair scratches.
function paintGrain(random, tile, size) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(size, size);
  const step = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const level = 226 + (noiseAt(tile, column * step, row * step) - 0.5) * 44 + (random() - 0.5) * 16;
      const spot = (row * size + column) * 4;
      image.data[spot] = level;
      image.data[spot + 1] = level - 1;
      image.data[spot + 2] = level + 1;
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  for (let scratch = 0; scratch < 60; scratch += 1) {
    const across = random() * size;
    const down = random() * size;
    pen.strokeStyle = "rgba(70, 60, 78, " + (0.06 + random() * 0.16) + ")";
    pen.lineWidth = (0.5 + random() * 1.2) * (size / 512);
    pen.beginPath();
    pen.moveTo(across, down);
    pen.lineTo(across + (random() - 0.3) * size * 0.16, down + (random() - 0.5) * size * 0.03);
    pen.stroke();
  }
  return canvas;
}

// Adds a pile to the scene with one material.
function addPile(THREE, context, pile, material, name) {
  const mesh = new THREE.Mesh(geometryOf(THREE, pile), material);
  mesh.name = name;
  context.group.add(mesh);
}

// Adds the painted floor behind the rim.
function addNearFloor(THREE, context, day, tile, edge) {
  const { settings, random, quality } = context;
  const { left, right, back, front } = FLOOR_AREA;
  const pile = makePile();
  addSheet(pile, 52, 2, function onFloor(columnShare, rowShare) {
    const x = left + (right - left) * columnShare;
    const nearest = floorBackAt(edge, x);
    const z = nearest + (front - nearest) * rowShare;
    return { place: [x, 0.03, z], spot: [columnShare, (front - z) / (front - back)], colour: [255, 255, 255] };
  }, lightInRoom);
  const map = textureFrom(THREE, paintFloor(random, tile, countFor(quality, 110, 78, 44)).canvas, false, countFor(quality, 8, 4, 2));
  addPile(THREE, context, pile, makeShownMaterial(THREE, settings, day, 0.1, { map, vertexColors: true, side: THREE.DoubleSide }), "near-floor");
}

// Builds the Pouka Pond (see scene-parts.js for `context`).
export function build(THREE, context) {
  const { extras, settings, random, quality } = context;
  const day = makeDay(THREE, RAIN_HAZE);
  const alcove = makeDay(THREE, RAIN_HAZE);
  // What shines by itself does not dim with the day.
  const shining = makeDay(THREE, RAIN_HAZE);
  const tile = makeNoiseTile(random);
  const pictures = addPaintedRoom(THREE, context, { room: day, alcove }, tile);
  const solid = makePile();
  const glowing = makePile();
  const soffits = makePile();
  addSoffits(context, soffits, solid, glowing);
  addColumns(solid);
  addLedges(THREE, context, solid, tile);
  addStacks(context, solid);
  addLamps(context, solid, tile);
  const edge = edgePlaces(THREE, 400);
  addDarkFloor(solid, tile, edge);
  addRim(THREE, context, solid, tile);
  addSeat(THREE, context, solid, tile);
  addBowls(context, solid);
  addJars(context, solid, glowing);
  const grain = textureFrom(THREE, paintGrain(random, tile, countFor(quality, 512, 512, 256)), true, countFor(quality, 8, 4, 2));
  addPile(THREE, context, solid, makeShownMaterial(THREE, settings, day, 0.15, { map: grain, vertexColors: true, side: THREE.DoubleSide }), "stone");
  const soffitGrain = textureFrom(THREE, paintSoffits(random, tile, countFor(quality, 72, 52, 32)).canvas, false, countFor(quality, 8, 4, 2));
  addPile(THREE, context, soffits, makeShownMaterial(THREE, settings, day, 0.15, { map: soffitGrain, vertexColors: true, side: THREE.DoubleSide }), "soffits");
  addPile(THREE, context, glowing, makeShownMaterial(THREE, settings, shining, 0, { vertexColors: true, side: THREE.DoubleSide }), "lights");
  addNearFloor(THREE, context, day, tile, edge);
  const garden = makeGarden(quality);
  addTrees(THREE, context, garden);
  addBowlPlants(context, garden);
  addWaterPlants(THREE, context, garden, tile);
  const leaves = textureFrom(THREE, paintLeaves(random, tile, countFor(quality, 2048, 1448, 1024)), false, countFor(quality, 8, 4, 2));
  addPile(THREE, context, garden, makeShownMaterial(THREE, settings, day, 0.15, { map: leaves, vertexColors: true, alphaTest: 0.34, side: THREE.DoubleSide }), "garden");
  const water = addPondWater(THREE, context, day, pictures);
  const flow = addWaterfall(THREE, context, day, water);
  const movePoukas = addPoukas(THREE, context, day);

  const rainHaze = new THREE.Color(RAIN_HAZE);
  const stormHaze = new THREE.Color(STORM_HAZE);
  const alcoveTeal = new THREE.Color(ALCOVE_TEAL);
  let haste = 0;
  let clockNow = 0;

  // A landed fish lies on the flat of the rim.
  extras.bankHeightAt = rimHeightAt;
  // Dry on the tongue that the seat is on.
  extras.isDryAt = function isDryAt(x, z) {
    return x < -4.6 && x > -10.2 && z > -10.9;
  };
  extras.animate = function animate(clock) {
    clockNow = clock;
    water.time.value = clock;
    movePoukas(clock, haste);
  };
  extras.setWeather = function setWeather(weather) {
    const { cloudiness, storminess, wetness, lightningGlow } = weather;
    // The lights of the room falter now and then in a storm.
    const falter = 0.1 * storminess * Math.max(0, Math.sin(clockNow * 7.3) * Math.sin(clockNow * 2.1) * Math.sin(clockNow * 0.63));
    for (const light of [day, alcove]) {
      light.dayLight.value = 1 - 0.14 * cloudiness - 0.24 * storminess - falter;
      light.dayHaze.value = 0.5 * cloudiness + 0.9 * storminess;
      light.dayFlash.value = 0.35 * lightningGlow;
      light.hazeColour.value.copy(rainHaze).lerp(stormHaze, storminess);
    }
    alcove.dayHaze.value = 0.3 * cloudiness + 0.24 * storminess;
    alcove.hazeColour.value.copy(rainHaze).lerp(alcoveTeal, storminess);
    shining.dayLight.value = 1 - 0.1 * cloudiness - falter * 2;
    water.mood.value = storminess;
    water.rough.value = Math.max(0.6 * storminess, 0.25 * wetness);
    flow.value = Math.max(storminess, 0.5 * wetness);
    haste = storminess;
  };
}
