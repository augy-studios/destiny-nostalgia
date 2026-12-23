// Fishing: the scenery of the Pouka Pond, in the Hall of Heroes in Neomuna on Neptune.
//
// You stand on the pale stone rim of an indoor garden pond. A tall lilac panel stands
// straight across the turquoise water, with a thin waterfall coming out of the middle one
// of its three pill-shaped frames. Bronze plants stand in two round bowls in the water, two
// twisted trees with lily pads for leaves stand behind it before amber alcoves, and a
// ceiling painted with mazes of thin lines hangs over it all. Poukas swim about, and
// ornamental fish glide round in the water.
//
// The walls, panel and ceiling are painted (neomuna-pouka-pond-room.js); the rim, the
// ledges, the lamps (-rim.js, -room.js) and every plant (-plants.js, -leaves.js) are solid,
// coloured corner by corner (-shapes.js). The water is in -water.js, the waterfall in
// -waterfall.js, the fish in -fish.js and the poukas in -poukas.js. Colours are written as they should look on the screen
// (scene-paintings.js).
//
// It is indoors (`isIndoors` in fish-data.js), so there is no sky and no weather.

import { makeDay, makeShownMaterial, textureFrom } from "../scene-paintings.js";
import { countFor } from "../scene-parts.js";
import { makeNoiseTile, noiseAt } from "../scene-rock-paint.js";
import { paintLeaves } from "./neomuna-pouka-pond-leaves.js";
import { addBowlPlants, addTrees, addWaterPlants, makeGarden } from "./neomuna-pouka-pond-plants.js";
import { addPondFish } from "./neomuna-pouka-pond-fish.js";
import { addPoukas } from "./neomuna-pouka-pond-poukas.js";
import { FLOOR_AREA, addBowls, addDarkFloor, addJars, addRim, addSeat, edgePlaces, floorBackAt, paintFloor, rimHeightAt } from "./neomuna-pouka-pond-rim.js";
import { addColumns, addLamps, addLedges, addPaintedRoom, addSoffits, addStacks, paintSoffits } from "./neomuna-pouka-pond-room.js";
import { addSheet, geometryOf, lightInRoom, makePile } from "./neomuna-pouka-pond-shapes.js";
import { addPondWater } from "./neomuna-pouka-pond-water.js";
import { addWaterfall } from "./neomuna-pouka-pond-waterfall.js";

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
  // The light in the room never changes.
  const day = makeDay(THREE, settings.hazeColour);
  const tile = makeNoiseTile(random);
  const pictures = addPaintedRoom(THREE, context, day, tile);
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
  addPile(THREE, context, glowing, makeShownMaterial(THREE, settings, day, 0, { vertexColors: true, side: THREE.DoubleSide }), "lights");
  addNearFloor(THREE, context, day, tile, edge);
  const garden = makeGarden(quality);
  addTrees(THREE, context, garden);
  addBowlPlants(context, garden);
  addWaterPlants(THREE, context, garden, tile);
  const leaves = textureFrom(THREE, paintLeaves(random, tile, countFor(quality, 2048, 1448, 1024)), false, countFor(quality, 8, 4, 2));
  addPile(THREE, context, garden, makeShownMaterial(THREE, settings, day, 0.15, { map: leaves, vertexColors: true, alphaTest: 0.34, side: THREE.DoubleSide }), "garden");
  const water = addPondWater(THREE, context, day, pictures);
  addPondFish(THREE, context, day, water);
  addWaterfall(THREE, context, day, water, pictures);
  const movePoukas = addPoukas(THREE, context, day);

  // A landed fish lies on the flat of the rim.
  extras.bankHeightAt = rimHeightAt;
  // Dry on the tongue that the seat is on.
  extras.isDryAt = function isDryAt(x, z) {
    return x < -4.6 && x > -10.2 && z > -10.9;
  };
  extras.animate = function animate(clock) {
    water.time.value = clock;
    movePoukas(clock);
  };
}
