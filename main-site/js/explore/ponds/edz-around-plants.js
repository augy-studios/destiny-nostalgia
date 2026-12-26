// Explore: the woods, grass and ivy round The Outskirts' lake. Spruces with
// real branches stand where flyers come close; the deep of the forest, on the
// slopes and cliffs, is painted trees on crossed cards.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeBroadleafTree, makeCardMaterial, makeGrassMaterial, makeTuftGeometry, placeMany } from "../../fishing/scene-plants.js";
import { keepCardNormals, makeSkyLitQuads } from "../../fishing/ponds/edz-backdrop.js";
import { distanceToPath, placeInSectors, scatter } from "./around-kit.js";
import { DAM, KNOB, RESERVOIR, SEED, SQUARE, STREETS, bankSurface, basinShare } from "./edz-around-ground.js";
import { addAir } from "./edz-around-look.js";
import { makeBarePine, makeFir } from "./edz-around-trees.js";
import { arcadeIvyPlaces } from "./edz-around-arcade.js";
import { terraceRoofPlace, terraceWallPlace, tornRoofPlaces } from "./edz-around-crescent.js";
import { BUNKER, RUIN, TERRACE, arcadeShare, ruinDistance, westRoadDistance, westWaterDistance } from "./edz-around-plan.js";
import { fountainTop, squarePlace } from "./edz-around-square.js";
import { streetIvyPlaces } from "./edz-around-street.js";
import { HOTEL, isByHouse, isByOldHouse, ivyPlaces, roofGrowth, roofTreePlaces } from "./edz-around-town.js";

// How far a place is from the nearest street.
function streetDistance(pointX, pointZ) {
  let away = Infinity;
  for (const street of STREETS) {
    away = Math.min(away, distanceToPath(street, pointX, pointZ));
  }
  return away;
}

// True where a tree may stand: off the streets, the squares, the houses, the
// water and the dam. `gap` is how much room it needs.
function isTreeGround(pointX, pointZ, gap) {
  const fromSquare = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
  if (fromSquare < SQUARE.radius + 1 + gap || isByTerrace(pointX, pointZ, fromSquare, gap)) {
    return false;
  }
  if (streetDistance(pointX, pointZ) < 3.6 + gap * 0.4 || isByHouse(pointX, pointZ, gap)) {
    return false;
  }
  if (isInRuin(pointX, pointZ, 2.6 + gap * 0.5)) {
    return false;
  }
  if (Math.hypot(pointX, pointZ) < 12 || arcadeShare(pointX, pointZ) > 0.2) {
    return false;
  }
  if (pointX < -58 && (westWaterDistance(pointX, pointZ) < 0.6 + gap * 0.4 || westRoadDistance(pointX, pointZ) < 4 + gap * 0.5 || ruinDistance(pointX, pointZ) < 7 + gap * 0.5 || Math.hypot(pointX - BUNKER.x, pointZ - BUNKER.z) < 8.5 + gap)) {
    return false;
  }
  const isAtDam = pointX > DAM.x - 27 && pointX < DAM.x + 14 && pointZ > DAM.farZ - 9 && pointZ < DAM.nearZ + 24;
  return !isAtDam && (pointX > DAM.x || basinShare(pointX, pointZ) > 1.12);
}

// True inside the torn house and up to `gap` metres from its walls, where boughs
// would grow through them.
function isInRuin(pointX, pointZ, gap) {
  const offX = pointX - RUIN.x;
  const offZ = pointZ - RUIN.z;
  const alongX = offX * Math.cos(RUIN.turn) - offZ * Math.sin(RUIN.turn);
  const alongZ = offX * Math.sin(RUIN.turn) + offZ * Math.cos(RUIN.turn);
  return Math.abs(alongX) < RUIN.width / 2 + gap && Math.abs(alongZ) < RUIN.depth / 2 + gap;
}

// True on the curved terrace at the square and close behind it.
function isByTerrace(pointX, pointZ, fromSquare, gap) {
  let angle = Math.atan2(pointX - SQUARE.x, pointZ - SQUARE.z);
  if (angle < 0) {
    angle = angle + Math.PI * 2;
  }
  return angle > TERRACE.from - 0.06 && angle < TERRACE.to + 0.1 && fromSquare < TERRACE.outer + 1 + gap;
}

// True on the line from the torn house's upper floor down the stream, which
// stays open: that view is what one climbs up there for.
function isInView(pointX, pointZ) {
  const share = ((pointX + 91) * -34 + (pointZ - 61) * 71) / (34 * 34 + 71 * 71);
  const away = Math.hypot(pointX + 91 + 34 * share, pointZ - 61 - 71 * share);
  return share > 0 && share < 0.9 && away < 5 + share * 9;
}

// How near a place is to where one walks in the west: 1 on the square, along the
// stream and at the bridge, 0 a good way off. Real trees stand there, the painted
// ones only behind them, where the haze takes them.
function nearWalks(pointX, pointZ) {
  let away = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z) - 20;
  for (const heart of [[-96, 62], [-112, 98], [-122, 130], [-90, 138]]) {
    away = Math.min(away, Math.hypot(pointX - heart[0], pointZ - heart[1]));
  }
  return 1 - smoothStep(32, 50, away);
}

// How thick the forest stands at a place, 0 to 1: the whole west, the banks
// round the town, the cliff by the dam and the flanks of the knob.
function forestShare(pointX, pointZ, height) {
  const clump = fractalNoise(pointX * 0.045 + 33, pointZ * 0.045 + 12, SEED + 41, 2);
  const west = smoothStep(-70, -98, pointX) * 0.8;
  const south = smoothStep(100, 122, pointZ + (clump - 0.5) * 24);
  const cliff = smoothStep(112, 140, pointX) * smoothStep(62, 78, pointZ);
  const north = smoothStep(-128, -170, pointZ) * (1 - smoothStep(100, 190, pointX) * 0.4);
  const east = smoothStep(DAM.x + 8, DAM.x + 26, pointX);
  const rock = smoothStep(118, 160, pointX) * smoothStep(-30, -50, pointZ) * 0.55;
  // Loose groups of trees in the gaps between the hotel, the town and the gorge.
  const loose = smoothStep(46, 60, Math.abs(pointX + 4)) * smoothStep(-128, -110, pointZ) * smoothStep(1.4, 1.7, basinShare(pointX, pointZ)) * 0.62;
  // The pines that stand before and behind the old houses on the far shore.
  const behindTown = smoothStep(-86, -96, pointZ) * smoothStep(-150, -136, pointZ) * 0.6;
  // Between the houses of the town, in its yards.
  const yards = smoothStep(20, 32, pointZ) * smoothStep(-24, -10, pointX) * 0.5;
  // The rock of the cliff shows between its trees.
  let share = Math.max(west, south, cliff * (0.44 + 0.3 * smoothStep(112, 120, pointZ)), north, east, rock, loose, behindTown, yards);
  // The top of the knob is bare grass and rock.
  const fromKnob = Math.hypot(pointX - KNOB.x, pointZ - KNOB.z);
  share = share * smoothStep(9, 38, fromKnob + clump * 12) * (1 - smoothStep(38, 58, height) * 0.7);
  return share * smoothStep(0.2, 0.46, clump + share * 0.22);
}

// True on the old land beside the start's view and behind the houses on the far
// shore, where Fishing has only grass.
function isBesideView(pointX, pointZ, pond) {
  if (pond.shoreDistance(pointX, pointZ) < 9 || isByOldHouse(pointX, pointZ, 4)) {
    return false;
  }
  if (pointZ < -90) {
    // The hill stays bare.
    return pointZ > -134;
  }
  return Math.abs(pointX) > 1.12 * (8 - pointZ);
}

// Adds every tree, bush and tuft to `group`. `ground(x, z)` gives the height
// of all land, `darken(x, z, radius, strength)` puts shade on it. Returns the
// meshes of the grass.
export async function addPlants(THREE, parts) {
  const { group, random, quality, pond, land, ground, darken, sway, rain, kit, breathe } = parts;

  // Spruces close by.
  const spruces = [];
  // Plants one spruce and darkens the ground under it.
  function addSpruce(pointX, pointZ, size) {
    const colour = new THREE.Color().setRGB(0.78 + random() * 0.44, 0.84 + random() * 0.32, 0.7 + random() * 0.26);
    const girth = size * (0.7 + random() * 0.42);
    spruces.push({ x: pointX, y: ground(pointX, pointZ) - 0.2, z: pointZ, sx: girth, sy: size, sz: girth, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.06, tiltZ: (random() - 0.5) * 0.06, colour });
    darken(pointX, pointZ, 2.6 * girth, 0.45);
  }
  // Those the pictures show standing alone: before the hotel, on the square and
  // in the narrow streets.
  const chosen = [
    [51.6, -27, 1.5], [53.4, -21, 1.15], [56.2, -42, 1.25], [55, -4.5, 0.8], [58.6, -31, 0.9], [60.2, 8.4, 1.3], [48.6, -40, 0.95], [66.5, 18.5, 1.05],
    [-33, 88, 1.45], [-27, 90, 1.2], [-15, 71.5, 1.5], [-13, 56, 1.25], [-20, 36, 1.35], [16, 64, 0.95], [24.5, 60.4, 1.1], [56, 62, 1.15], [31.5, 42.5, 0.85], [-12, 22, 1.2], [18, 12, 1.05], [33, 11.5, 1.2], [-24, 13, 1.1],
    [39, 63.6, 1.3], [56.8, 74, 1.15], [79, 66.4, 1.2], [80, 84, 1.1], [82, 43.6, 1.05], [52.6, 55, 1.2], [8.6, 68, 0.9], [100, 66, 1.35],
    // On the bank over the water, and behind the church.
    [112, -14, 1.3], [116.5, -8, 0.95], [109, 24, 1.45], [117, 38, 1.15], [104, 5, 1.1], [120, -36, 1.4], [126, 52, 1.2], [15, -99, 1.2], [19.4, -103, 0.9], [-8, -98, 1.3], [46, -98, 1.15], [-34, -112, 1.4], [9, -128, 1.25], [62, -104, 1.35],
  ];
  // Tall old ones round the square, with gaps between them: a few look over the
  // roofs of the crescent, more stand by the way out to the road: [angle, metres
  // from the fountain, size].
  const ring = [[5.66, 34, 1.75], [3.52, 42, 1.6], [0.02, 38, 1.7], [6.04, 31, 1.45], [4.42, 43, 1.75], [2.5, 34, 1.5], [0.42, 37, 1.6], [3.98, 44, 1.8], [4.5, 51, 1.6],
    [5.82, 38, 1.9], [3.72, 46, 1.9], [0.2, 45, 1.9], [6.2, 43, 1.8], [4.2, 48, 1.9], [3.3, 44, 1.7], [0.74, 33, 1.3], [5.55, 41, 1.5], [1.9, 31, 1.3], [3.04, 47, 1.6], [6.12, 36, 1.2]];
  const tallCount = countFor(quality, ring.length, 11, 6);
  for (let index = 0; index < tallCount; index += 1) {
    const [angle, away, size] = ring[(index * 7) % ring.length];
    const [pointX, pointZ] = squarePlace(angle, away);
    if (!isByHouse(pointX, pointZ, 1.4) && !isInRuin(pointX, pointZ, 3.4) && westRoadDistance(pointX, pointZ) > 5) {
      addSpruce(pointX, pointZ, size);
    }
  }
  let kept = countFor(quality, chosen.length, 11, 6);
  if (quality === "medium") {
    // The bank and the churchyard matter more than the last back streets.
    chosen.splice(16, 8, ...chosen.splice(-8, 8));
  }
  kept = Math.min(kept, chosen.length);
  for (let index = 0; index < kept; index += 1) {
    addSpruce(chosen[index][0], chosen[index][1], chosen[index][2]);
  }
  const onRoofs = roofTreePlaces().slice(0, countFor(quality, 6, 4, 0));
  const doorstep = ground(HOTEL.x, HOTEL.z);
  for (const place of onRoofs) {
    addSpruce(place[0], place[1], place[3]);
    spruces[spruces.length - 1].y = doorstep + place[2] - 0.4;
  }
  // And on the flat roofs of the town.
  for (const place of roofGrowth(random, countFor(quality, 110, 50, 0), ground)) {
    if (place.isTree) {
      addSpruce(place.x, place.z, 0.35 + place.size * 0.3);
      spruces[spruces.length - 1].y = place.y - 0.15;
    }
  }
  const wild = scatter(random, countFor(quality, 14, 3, 3), { minimumX: -122, maximumX: 118, minimumZ: -96, maximumZ: 122 }, 4.2, function isWood(pointX, pointZ) {
    if (!isTreeGround(pointX, pointZ, 2.6)) {
      return false;
    }
    if (pointZ < 3 && (Math.abs(pointX) < 1.15 * (6 - pointZ) || pond.shoreDistance(pointX, pointZ) < 6)) {
      // Outside the view from the start to the far shore.
      return false;
    }
    return random() < forestShare(pointX, pointZ, ground(pointX, pointZ)) + 0.06;
  });
  for (const spot of wild) {
    addSpruce(spot.x, spot.z, 0.85 + random() * 0.95);
  }
  // The woods of the west: single firs along the road and the stream, close
  // enough to walk between, and bare pines among them.
  for (const [pointX, pointZ, size] of [[-119.4, 105.4, 1.9], [-122.4, 109, 1.5], [-101.6, 96, 1.6], [-97.6, 103, 1.9], [-133.6, 129.4 + 9, 1.7], [-129.4, 124.2, 1.8]].slice(0, countFor(quality, 6, 6, 4))) {
    addSpruce(pointX, pointZ, size);
  }
  const westBox = { minimumX: -168, maximumX: -64, minimumZ: 36, maximumZ: 176 };
  const wood = scatter(random, countFor(quality, 47, 20, 8), westBox, 5.4, function isWestWood(pointX, pointZ) {
    return isTreeGround(pointX, pointZ, 2) && !isInView(pointX, pointZ) && nearWalks(pointX, pointZ) > 0.05 && ground(pointX, pointZ) > 0.2;
  });
  for (const spot of wood) {
    addSpruce(spot.x, spot.z, 1.15 + random() * 0.9);
  }
  const barePines = scatter(random, countFor(quality, 48, 20, 8), { minimumX: -166, maximumX: -20, minimumZ: 30, maximumZ: 170 }, 4.4, function isPineGround(pointX, pointZ) {
    return isTreeGround(pointX, pointZ, 0.8) && !isInView(pointX, pointZ) && nearWalks(pointX, pointZ) > 0.05 && ground(pointX, pointZ) > 0.2 && !isByHouse(pointX, pointZ, 2);
  });
  await breathe();
  const spruce = makeFir(THREE, random, { whorls: countFor(quality, 12, 10, 8), boughs: countFor(quality, 5, 4, 4), parts: countFor(quality, 3, 2, 2), barkColour: "#5a4c40" });
  await breathe();
  const spruceMaterial = addAir(keepCardNormals(makeCardMaterial(THREE, kit.needleCard(["#333b2c", "#868a5c"], 5), sway, 0.006, "around-spruce")), rain, "spruce");
  const barkMaterial = addAir(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), rain, "bark");
  for (const mesh of placeInSectors(THREE, group, spruce.crown, spruceMaterial, spruces, countFor(quality, 4, 1, 1), [10, 10])) {
    mesh.castShadow = true;
  }
  placeMany(THREE, group, spruce.trunk, barkMaterial, spruces).castShadow = true;
  await breathe();
  const pineItems = barePines.map(function stand(spot) {
    const light = 0.86 + random() * 0.3;
    return { x: spot.x, y: ground(spot.x, spot.z) - 0.3, z: spot.z, scale: 0.72 + random() * 0.36, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.14, tiltZ: (random() - 0.5) * 0.14, colour: new THREE.Color().setRGB(light, light, light) };
  });
  const pine = makeBarePine(THREE, random, { tufts: countFor(quality, 15, 10, 8), twigs: countFor(quality, 9, 5, 0), sides: countFor(quality, 7, 5, 4) });
  for (const mesh of placeInSectors(THREE, group, pine.crown, spruceMaterial, pineItems, countFor(quality, 3, 1, 1), [10, 10])) {
    mesh.castShadow = quality === "high";
  }
  placeMany(THREE, group, pine.trunk, barkMaterial, pineItems).castShadow = quality !== "low";
  await breathe();

  // Small trees turning orange, in the holes of the houses and by the square.
  const autumn = [];
  const amberSpots = [
    [-22, 41.5, 0.8], [-35, 83, 0.6], [57.5, -47, 0.75], [57, -12, 0.6], [14, 25, 0.66], [9.6, 17, 0.5], [-9, 20, 0.7], [40, 15.5, 0.6], [6, 56, 0.5], [54, 27, 0.7], [-58, 31, 0.75], [-30, 26, 0.6], [23.4, 22.6, 0.5], [57, 43, 0.6], [22, 90, 0.7],
    // Thin ones by the stream and on the meadow before the bridge.
    [-104.4, 118.6, 0.62], [-107.6, 121.4, 0.5], [-101.6, 126.6, 0.6], [-119.6, 107.6, 0.46], [-131.6, 105.6, 0.6], [-100.4, 88, 0.6], [-134, 121.4, 0.55], [-101.6, 131.4, 0.45],
  ];
  if (quality === "medium") {
    amberSpots.splice(3, 6, ...amberSpots.splice(-6, 6));
  }
  const amberCount = countFor(quality, amberSpots.length, 9, 0);
  for (let index = 0; index < amberCount; index += 1) {
    const spot = amberSpots[index];
    const warm = random();
    autumn.push({ x: spot[0], y: ground(spot[0], spot[1]) - 0.12, z: spot[1], scale: spot[2], rotation: random() * 6.3, colour: new THREE.Color().setRGB(1.5 + warm * 0.4, 0.86 + warm * 0.12, 0.46) });
  }
  const ivyCard = kit.foliageCard(["#3f5128", "#74823c", "#2f3f22"], 17);
  let leafCard = ivyCard;
  if (quality === "high") {
    leafCard = kit.foliageCard(["#5d6b38", "#8a8f4c", "#46562f"], 13);
  }
  const leafMaterial = addAir(keepCardNormals(makeCardMaterial(THREE, leafCard, sway, 0.01, "around-leaves")), rain, "leaves");
  if (autumn.length > 0) {
    const sapling = makeBroadleafTree(THREE, random, { height: 8, trunkRadius: 0.12, branches: countFor(quality, 3, 2, 2), spread: 1.5, rise: 0.75, cardsPerClump: countFor(quality, 9, 9, 6), cardSize: 1.05, clumpWidth: 1.9, clumpHeight: 2.2, cardTilt: 1.2, barkColour: "#4d443a", barkTopColour: "#6f6252" });
    await breathe();
    placeMany(THREE, group, sapling.crown, leafMaterial, autumn).castShadow = true;
    const trunks = autumn.map(function plain(item) {
      return Object.assign({}, item, { colour: new THREE.Color().setRGB(1, 1, 1) });
    });
    placeMany(THREE, group, sapling.trunk, barkMaterial, trunks);
  }
  addIvy(THREE, { group, random, quality, card: ivyCard, sway, rain, ground });
  await breathe();

  // The deep of the forest.
  const stands = [[], []];
  const wanted = countFor(quality, 2350, 860, 460);
  let placed = 0;
  for (let attempt = 0; attempt < wanted * 9 && placed < wanted; attempt += 1) {
    let pointX = -262 + random() * 592;
    let pointZ = -320 + random() * 570;
    if (attempt % 9 === 0) {
      // The cliff right of the dam is the thickest of all.
      pointX = 114 + random() * 150;
      pointZ = 62 + random() * 56;
    }
    if (attempt % 400 === 399) {
      await breathe();
    }
    // The lake's own view has its own trees.
    if (Math.abs(pointX) < 78 && pointZ < 3 && pointZ > -196 && !isBesideView(pointX, pointZ, pond)) {
      continue;
    }
    // Where one walks in the west only real trees stand.
    if (random() < nearWalks(pointX, pointZ) * 1.6) {
      continue;
    }
    const height = ground(pointX, pointZ);
    const isInReservoir = pointX > DAM.x && height < RESERVOIR.height + 0.5 && Math.abs(pointZ + 4) < 62;
    if (height < -2.2 || isInReservoir || random() > forestShare(pointX, pointZ, height) || !isTreeGround(pointX, pointZ, 2.4)) {
      continue;
    }
    // Shares of the start's view that must stay open.
    if (pointZ < -6 && pointZ > -90 && Math.abs(pointX) < 1.02 * (0.2 - pointZ) && Math.abs(pointX) < 118) {
      continue;
    }
    // Two of three cards show a whole clump of trees.
    const isClump = placed % 3 > 0 || quality === "low";
    let tall = 8 + random() * 9;
    let width = tall * (0.26 + random() * 0.12);
    if (isClump) {
      tall = 11 + random() * 6;
      width = 14 + random() * 7;
      if (Math.abs(pointX) < 112 && pointZ > -140 && pointZ < 116) {
        // Between houses only small groups fit.
        width = 8 + random() * 3;
        tall = 9 + random() * 5;
      }
    }
    // Those behind the square are old and tall.
    const lift = 1 + 0.3 * smoothStep(-64, -84, pointX) * smoothStep(14, 32, pointZ);
    // The cliff right of the dam is small, and so are the trees on it.
    const onCliff = smoothStep(118, 140, pointX) * smoothStep(58, 70, pointZ);
    tall = tall * lift * (1 - 0.36 * onCliff);
    width = width * lift * (1 - 0.3 * onCliff);
    let stand = 0;
    let sink = 0.6;
    if (isClump) {
      stand = 1;
      sink = 1.5;
    }
    darken(pointX, pointZ, width * 0.75, 0.26);
    const light = 0.62 + random() * 0.34;
    const warm = random() * 0.16;
    const colour = new THREE.Color().setRGB(light * (1.06 + warm), light * (1.02 + warm * 0.4), light * 0.8);
    stands[stand].push({ x: pointX, y: height - sink, z: pointZ, sx: width, sy: tall, sz: width, rotation: random() * 6.3, colour });
    placed = placed + 1;
  }
  // A painted heart in every real spruce fills the gaps between its boughs.
  let hearts = spruces;
  if (quality === "low") {
    // Low draws one kind of stand only, to save a draw call.
    hearts = [];
  }
  for (const tree of hearts) {
    const colour = new THREE.Color().setRGB(tree.colour.r * 1.02, tree.colour.g * 1.04, tree.colour.b * 0.8);
    stands[0].push({ x: tree.x, y: tree.y - 0.3, z: tree.z, sx: tree.sx * 3.6, sy: tree.sy * 10.4, sz: tree.sx * 3.6, rotation: tree.rotation, tiltX: tree.tiltX, tiltZ: tree.tiltZ, colour });
  }
  const quads = makeSkyLitQuads(THREE);
  for (let stand = 0; stand < 2; stand += 1) {
    if (stands[stand].length === 0) {
      continue;
    }
    const map = paintPines(THREE, [1, 5][stand], quality, random);
    // A little light of their own stands in for the sky's, or the ones that
    // turn away from the sun go black, and in rain all of them do.
    const material = addAir(addNeedles(keepCardNormals(new THREE.MeshLambertMaterial({ map, alphaTest: 0.3, side: THREE.DoubleSide, emissive: "#1c2419" })), [[34, 90], [200, 150]][stand]), rain, "forest-" + stand);
    placeMany(THREE, group, quads, material, stands[stand]).name = "around-forest";
  }
  await breathe();
  addWeeds(THREE, { group, random, quality, pond, quads, ground, rain });

  if (quality === "low") {
    return [];
  }

  // Grass on the bank behind the start and in the cracks of the town. Low
  // does without.
  const tufts = [];
  const meadow = scatter(random, countFor(quality, 330, 100, 0), { minimumX: -72, maximumX: 62, minimumZ: 3.1, maximumZ: 88 }, 0, function isMeadow(pointX, pointZ) {
    const away = Math.hypot(pointX, pointZ - 3);
    const fromFountain = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
    if (fromFountain < SQUARE.radius) {
      return fromFountain < 8.4 || (random() < 0.3 && fromFountain > 12);
    }
    return random() < 1.1 - away / 66 && streetDistance(pointX, pointZ) > 2 && !isByHouse(pointX, pointZ, 0.3) && !isByTerrace(pointX, pointZ, fromFountain, 0);
  });
  await breathe();
  for (const spot of meadow) {
    const size = (0.24 + random() * 0.44) * (0.7 + 0.5 * smoothStep(3, 12, spot.z));
    const warm = random();
    let height = land.heightAt(spot.x, spot.z);
    for (const top of [fountainTop(spot.x, spot.z), bankSurface(spot.x, spot.z)]) {
      if (top !== null) {
        height = Math.max(height, top);
      }
    }
    tufts.push({ x: spot.x, y: height + 0.02, z: spot.z, sx: size * 1.2, sy: size, sz: size * 1.2, rotation: random() * 6.3, colour: new THREE.Color().setRGB(0.8 + warm * 0.6, 0.8 + warm * 0.3, 0.72) });
  }
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 9, 6, 6), height: 1, width: 0.03, spread: 0.09, lean: 0.6, baseColour: "#4a4526", tipColour: "#c7ac62" });
  const grown = placeInSectors(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.12, "grass"), tufts, countFor(quality, 3, 1, 1), [-6, 20]);
  await breathe();
  return grown;
}

// Dry grass and low weeds over the open ground round the lake and through the
// yards of the town, painted on small crossed cards. None on low.
function addWeeds(THREE, { group, random, quality, pond, quads, ground, rain }) {
  const wanted = countFor(quality, 1350, 350, 0);
  if (wanted === 0) {
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = countFor(quality, 256, 128, 128);
  canvas.height = canvas.width / 4;
  const pen = canvas.getContext("2d");
  pen.scale(canvas.width / 256, canvas.width / 256);
  pen.lineCap = "round";
  for (let blade = 0; blade < 120; blade += 1) {
    const from = 16 + random() * 224;
    const reach = (8 + 52 * Math.pow(random(), 1.6)) * (1 - Math.pow(Math.abs(from - 128) / 128, 2) * 0.7);
    const light = 0.55 + random() * 0.6;
    pen.strokeStyle = "rgb(" + Math.round(118 * light) + ", " + Math.round((102 + random() * 20) * light) + ", " + Math.round(70 * light) + ")";
    pen.lineWidth = 1 + random() * 1.4;
    pen.beginPath();
    pen.moveTo(from, 64);
    pen.quadraticCurveTo(from + (random() - 0.5) * 8, 64 - reach * 0.6, from + (random() - 0.5) * 46, 64 - reach);
    pen.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const items = [];
  for (let attempt = 0; attempt < wanted * 6 && items.length < wanted; attempt += 1) {
    const pointX = -62 + random() * 164;
    let pointZ = 3.6 + Math.pow(random(), 1.6) * 98;
    if (attempt % 4 === 0) {
      // The far shore, round the church and its houses.
      pointZ = -24 - random() * 78;
      if (pond.shoreDistance(pointX, pointZ) < 5 || isByOldHouse(pointX, pointZ, 0.5)) {
        continue;
      }
    }
    let isWest = false;
    if (attempt % 4 === 1 || attempt % 4 === 2) {
      // The verges of the road in the west and the banks of the stream.
      isWest = true;
      pointZ = 40 + random() * 112;
    }
    let placeX = pointX;
    if (isWest) {
      placeX = -148 + random() * 84;
      if (westWaterDistance(placeX, pointZ) < 0.3 || westRoadDistance(placeX, pointZ) < 3.1 || ruinDistance(placeX, pointZ) < 5 || isByTerrace(placeX, pointZ, Math.hypot(placeX - SQUARE.x, pointZ - SQUARE.z), 0)) {
        continue;
      }
    }
    const patch = fractalNoise(placeX * 0.13 + 11, pointZ * 0.13 + 40, SEED + 53, 2);
    if (patch < 0.38 + random() * 0.16 || Math.hypot(placeX - SQUARE.x, pointZ - SQUARE.z) < SQUARE.radius || streetDistance(placeX, pointZ) < 3 || isByHouse(placeX, pointZ, 0.2)) {
      continue;
    }
    const size = 0.8 + random() * 1.3;
    const light = 0.7 + random() * 0.5;
    items.push({ x: placeX, y: ground(placeX, pointZ) - 0.05, z: pointZ, sx: size, sy: 0.3 + random() * random() * 0.7, sz: size, rotation: random() * 6.3, colour: new THREE.Color().setRGB(light * (0.8 + patch * 0.4), light, light * 0.8) });
  }
  // High grass and low bushes over the bank above the halls, on all its sides.
  const onBank = countFor(quality, 300, 90, 0);
  for (let index = 0; index < onBank; index += 1) {
    const pointX = -46 + random() * 42;
    const pointZ = 2 + random() * 44;
    const top = bankSurface(pointX, pointZ);
    if (top === null || top < ground(pointX, pointZ) + 0.05) {
      continue;
    }
    const patch = fractalNoise(pointX * 0.2 + 31, pointZ * 0.2 + 5, SEED + 57, 2);
    const size = 1 + random() * 1.5;
    const light = 0.62 + random() * 0.5;
    items.push({ x: pointX, y: top - 0.08, z: pointZ, sx: size, sy: 0.4 + random() * 0.9 * patch * 2, sz: size, rotation: random() * 6.3, colour: new THREE.Color().setRGB(light * (0.78 + patch * 0.4), light, light * 0.76) });
  }
  // The dry bowl of the fountain stands full of yellow grass, and more of it
  // grows between the plates around it.
  const inBowl = countFor(quality, 320, 80, 0);
  for (let index = 0; index < inBowl; index += 1) {
    const angle = random() * 6.3;
    let away = Math.sqrt(random()) * 8;
    if (index % 3 === 0) {
      away = 12.4 + random() * 13;
    }
    const pointX = SQUARE.x + Math.sin(angle) * away;
    const pointZ = SQUARE.z + Math.cos(angle) * away;
    if (away > 12 && fractalNoise(pointX * 0.2 + 7, pointZ * 0.2, SEED + 55, 2) < 0.55) {
      continue;
    }
    let height = ground(pointX, pointZ);
    const bowl = fountainTop(pointX, pointZ);
    if (bowl !== null) {
      height = Math.max(height, bowl);
    }
    const size = 0.7 + random() * 0.8;
    const light = 0.85 + random() * 0.5;
    items.push({ x: pointX, y: height - 0.04, z: pointZ, sx: size, sy: 0.26 + random() * 0.36, sz: size, rotation: random() * 6.3, colour: new THREE.Color().setRGB(light * 1.12, light, light * 0.7) });
  }
  const material = addAir(keepCardNormals(new THREE.MeshLambertMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide })), rain, "weeds");
  placeMany(THREE, group, quads, material, items).name = "around-weeds";
}

// Breaks a painted tree up into sprays of needles for eyes that come close, so
// that a card doesn't turn to blurred paint. From afar nothing changes.
// `counts` is how many sprays lie across the card and up it.
//
// Far off, a painted tree is only a few dots big, and the picture is then read
// from its small copies, where the empty parts have mixed black into the boughs
// and thinned them out to stripes. So the colour is brought back by how full
// each dot is, and the boughs are kept as broad as they look from close by.
function addNeedles(material, counts) {
  const size = material.map.image;
  const earlier = material.onBeforeCompile;
  material.onBeforeCompile = function addNeedleShader(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = [
      "float needleHash(vec2 place) { return fract(sin(dot(place, vec2(127.1, 311.7))) * 43758.5453); }",
      "float needleNoise(vec2 place) {",
      "  vec2 cell = floor(place);",
      "  vec2 blend = fract(place);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(needleHash(cell), needleHash(cell + vec2(1.0, 0.0)), blend.x), mix(needleHash(cell + vec2(0.0, 1.0)), needleHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "#include <map_fragment>",
      "vec2 pineDots = vMapUv * vec2(" + size.width.toFixed(1) + ", " + size.height.toFixed(1) + ");",
      "float pineSmall = log2(max(1.0, max(length(dFdx(pineDots)), length(dFdy(pineDots)))));",
      "diffuseColor.rgb *= mix(1.0, 0.62 / clamp(diffuseColor.a, 0.3, 1.0), min(1.0, pineSmall));",
      "diffuseColor.a *= 1.0 + 1.3 * min(4.0, pineSmall);",
      "vec2 needlePlace = vMapUv * vec2(" + counts[0].toFixed(1) + ", " + counts[1].toFixed(1) + ");",
      "float needleShare = 1.0 - smoothstep(0.12, 0.7, max(length(dFdx(needlePlace)), length(dFdy(needlePlace))));",
      "if (needleShare > 0.0) {",
      "  float spray = needleNoise(needlePlace * 0.8);",
      "  float leftward = needleNoise(vec2((needlePlace.x + needlePlace.y * 0.8) * 4.0, (needlePlace.y - needlePlace.x) * 0.8));",
      "  float rightward = needleNoise(vec2((needlePlace.x - needlePlace.y * 0.8) * 4.0 + 31.0, (needlePlace.y + needlePlace.x) * 0.8));",
      "  float needles = mix(leftward, rightward, smoothstep(0.4, 0.6, needleNoise(needlePlace * 0.35 + 9.0)));",
      "  float shape = spray * 0.55 + needles * 0.45;",
      "  diffuseColor.rgb *= mix(1.0, 0.36 + 1.3 * shape, needleShare);",
      "  diffuseColor.a *= mix(1.0, smoothstep(0.2, 0.42, shape), needleShare);",
      "}",
    ].join("\n"));
  };
  return material;
}

// Paints `count` pines side by side on one card, near ones over far ones, so
// that a few cards make a thick forest: a bare foot with dead twigs, then
// drooping boughs that leave gaps, no two alike, lit from the right.
function paintPines(THREE, count, quality, random) {
  const height = countFor(quality, 400, 256, 256);
  let width = height * 2;
  if (count === 1) {
    width = height / 2;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  const places = [0.5, 0.2, 0.8, 0.36, 0.65];
  for (let index = 0; index < count; index += 1) {
    let tall = height * (0.66 + 0.32 * random());
    let middle = places[index] * width + (random() - 0.5) * width * 0.04;
    if (count === 1) {
      tall = height * 0.98;
      middle = width / 2;
    }
    paintPine(pen, middle, height, tall, 0.62 + index * 0.1, random);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Paints one pine with its foot at (middle, bottom), in canvas pixels. `light`
// is 1 for a near one, less for one further back.
function paintPine(pen, middle, bottom, tall, light, random) {
  // A shade of a colour as canvas text.
  function shade(red, green, blue, share) {
    return "rgb(" + Math.round(red * share * light) + ", " + Math.round(green * share * light) + ", " + Math.round(blue * share * light) + ")";
  }
  const lean = (random() - 0.5) * tall * 0.03;
  const bare = 0.1 + random() * 0.16;
  const reach = tall * (0.2 + random() * 0.07);
  pen.fillStyle = shade(74, 62, 50, 1);
  pen.beginPath();
  pen.moveTo(middle - tall * 0.012, bottom);
  pen.lineTo(middle + tall * 0.012, bottom);
  pen.lineTo(middle + lean + 1, bottom - tall);
  pen.lineTo(middle + lean - 1, bottom - tall);
  pen.fill();
  const rows = Math.round(tall / 5.5);
  for (let row = 0; row < rows; row += 1) {
    // From the foot up, so that upper boughs lie over lower ones.
    const up = bare * 0.5 + (1 - bare * 0.5) * (row / rows);
    const isTwig = up < bare;
    const heart = middle + lean * up;
    const level = bottom - tall * up;
    const wide = reach * Math.pow(1 - (up - bare) / (1 - bare), 0.72) * [1, 0.84, 0.66, 0.46][row % 4];
    for (const side of [-1, 1]) {
      if (isTwig) {
        if (random() < 0.3) {
          pen.strokeStyle = shade(70, 60, 50, 0.8);
          pen.lineWidth = 1;
          pen.beginPath();
          pen.moveTo(heart, level);
          pen.lineTo(heart + side * reach * (0.2 + random() * 0.4), level + tall * 0.012);
          pen.stroke();
        }
        continue;
      }
      if (random() < 0.08) {
        continue;
      }
      const out = wide * (0.62 + random() * 0.42);
      const drop = out * (0.3 + random() * 0.3);
      const sprays = Math.max(2, Math.round(out / 4));
      for (let spray = 0; spray <= sprays; spray += 1) {
        const share = spray / sprays;
        const pointX = heart + side * out * share;
        const pointY = level + drop * share * share + (random() - 0.5) * 3;
        // Bright at the tips and on the sunny side, dark by the trunk.
        const glow = 0.5 + 0.55 * share + 0.16 * side + random() * 0.24;
        pen.strokeStyle = shade(68 + random() * 16, 86 + random() * 14, 52, glow);
        pen.lineWidth = tall * 0.0075 * (1.35 - share * 0.75);
        pen.beginPath();
        pen.moveTo(pointX, pointY);
        pen.lineTo(pointX + side * (1 + random() * 4), pointY + tall * (0.012 + 0.014 * random()));
        pen.stroke();
      }
    }
  }
}

// Bushes on the open ground behind the church and on the bank over the water,
// some of them turned orange. `addLeaves(place, size, tilt, tint)` puts one
// spray of leaves down.
function addBushes(addLeaves, random, quality, ground) {
  const wanted = countFor(quality, 230, 60, 0);
  const sprays = countFor(quality, 7, 6, 6);
  // Plants one bush with its foot at a place.
  function addBush(pointX, foot, pointZ, size, tint) {
    for (let spray = 0; spray < sprays; spray += 1) {
      const angle = (spray / sprays) * 6.3 + random();
      const out = size * (0.25 + random() * 0.6);
      addLeaves([pointX + Math.cos(angle) * out, foot + size * (0.3 + random() * 0.55), pointZ + Math.sin(angle) * out], size * (0.9 + random() * 0.6), (random() - 0.5) * 1.3, tint);
    }
  }
  // Low scrub over the bank above the halls.
  const onBank = countFor(quality, 44, 18, 0);
  for (let index = 0; index < onBank; index += 1) {
    const pointX = -44 + random() * 36;
    const pointZ = 4 + random() * 34;
    const top = bankSurface(pointX, pointZ);
    if (top === null || top < ground(pointX, pointZ) + 0.1) {
      continue;
    }
    let tint = [1.9, 2, 0.95];
    if (index % 6 === 0) {
      tint = [4, 2.1, 0.8];
    }
    addBush(pointX, top - 0.1, pointZ, 0.45 + random() * random() * 0.9, tint);
  }
  let placed = 0;
  for (let attempt = 0; attempt < wanted * 6 && placed < wanted; attempt += 1) {
    let pointX = -72 + random() * 146;
    let pointZ = -92 - random() * random() * 80;
    if (attempt % 4 === 0) {
      pointX = 99 + random() * 40;
      pointZ = -46 + random() * 108;
    } else if (attempt % 4 === 1) {
      // The yards of the town and the bank behind the start.
      pointX = -30 + random() * 132;
      pointZ = 12 + random() * 92;
    } else if (attempt % 4 === 2) {
      // Under the trees beside the lake.
      pointX = (46 + random() * 40) * Math.sign(random() - 0.5);
      pointZ = -40 + random() * 60;
    }
    const patch = fractalNoise(pointX * 0.08 + 61, pointZ * 0.08, SEED + 47, 2);
    if (patch < 0.46 || isByOldHouse(pointX, pointZ, 1) || !isTreeGround(pointX, pointZ, 0.6)) {
      continue;
    }
    placed = placed + 1;
    const size = 0.5 + random() * random() * 1.1;
    let tint = [2.1, 2.05, 1.2];
    if (random() < 0.22) {
      tint = [4.4, 2.2, 0.9];
    }
    addBush(pointX, ground(pointX, pointZ), pointZ, size, tint);
  }
}

// Sheets of ivy on the terrace at the square, on its broken end and on the
// houses by the street: leaf cards that lie on the walls.
function addIvy(THREE, { group, random, quality, card, sway, rain, ground }) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const colours = new Float32Array(12).fill(1);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const items = [];
  // `boost` is for walls that face away from the sun.
  function addClump(place, size, boost) {
    const light = (0.55 + random() * 0.6) * boost;
    items.push({ x: place.x, y: place.y, z: place.z, sx: size, sy: size * (0.9 + random() * 0.4), sz: 1, rotation: place.turn + (random() - 0.5) * 0.5, tiltX: 0, tiltZ: 0, colour: new THREE.Color().setRGB(light * 1.16, light, light * 0.56) });
  }
  // One spray of a bush, tipped over by `tilt`.
  function addLeaves(place, size, tilt, tint) {
    const light = 0.6 + random() * 0.6;
    items.push({ x: place[0], y: place[1], z: place[2], sx: size, sy: size, sz: 1, rotation: random() * 6.3, tiltX: tilt, tiltZ: (random() - 0.5) * 0.6, colour: new THREE.Color().setRGB(light * tint[0], light * tint[1], light * tint[2]) });
  }
  const onTerrace = countFor(quality, 1300, 420, 170);
  for (let index = 0; index < onTerrace; index += 1) {
    // Broad curtains: [share along the row, half its width, how high it goes].
    const sheet = [[0.4, 0.055, 11.6], [0.55, 0.045, 11], [0.71, 0.05, 11.8], [0.83, 0.035, 12], [0.47, 0.03, 8.6], [0.22, 0.016, 11.2]][index % 6];
    const up = 0.2 + ((index * 0.618) % 1) * sheet[2];
    addClump(terraceWallPlace(Math.max(0.004, sheet[0] + (random() - 0.5) * 2 * sheet[1] * (1.15 - (up / sheet[2]) * 0.35)), up, 0.14 + random() * 0.24), countFor(quality, 0.75, 1.1, 1.7) + random() * 0.6, 1.25);
  }
  for (const place of tornRoofPlaces(random, countFor(quality, 150, 60, 20))) {
    addClump(place, countFor(quality, 0.8, 1, 1.5) + random() * 0.4, 1);
  }
  for (const place of arcadeIvyPlaces(random, countFor(quality, 560, 170, 60))) {
    addClump(place, countFor(quality, 0.6, 0.9, 1.3) + random() * 0.5, 0.85);
  }
  for (const place of streetIvyPlaces(random, countFor(quality, 900, 300, 100))) {
    addClump(place, countFor(quality, 0.95, 1.5, 2.4) + random() * 0.4, 1.3);
  }
  for (const place of ivyPlaces(random, countFor(quality, 1700, 350, 50), ground)) {
    addClump(place, 0.55 + random() * 0.6, 1);
  }
  addBushes(addLeaves, random, quality, ground);
  // Growth on the roofs of the town, and hanging over the terrace's eaves.
  for (const place of roofGrowth(random, countFor(quality, 330, 90, 10), ground)) {
    for (let spray = 0; spray < 2; spray += 1) {
      addLeaves([place.x + (random() - 0.5) * place.size, place.y + place.size * 0.3, place.z + (random() - 0.5) * place.size], place.size * 1.3, (random() - 0.5) * 1.6, [1.5, 1.4, 0.72]);
    }
  }
  const overTerrace = countFor(quality, 520, 150, 40);
  for (let index = 0; index < overTerrace; index += 1) {
    // Thickest over its broken end.
    const share = 0.99 - Math.pow(random(), 1.4) * 0.76;
    const place = terraceRoofPlace(share, random() * random() * 0.9);
    addLeaves([place[0], place[1] + 0.1, place[2]], 0.7 + random() * 0.9, 0.6 + random() * 0.9, [1.3, 1.25, 0.62]);
  }
  // Growth hanging over the top of the dam and beside its falls.
  const onDam = countFor(quality, 260, 70, 16);
  for (let index = 0; index < onDam; index += 1) {
    const bunch = [-58, -52, -24, -21, 2, 9, 16, 20][index % 8];
    const down = random() * random();
    // On the wall over the rounded beam, or hanging down over the beam.
    let pointX = DAM.x - 5.1;
    let height = DAM.crest - 0.5 - down * 5.6;
    if (down > 0.5) {
      pointX = DAM.x - 6.35;
      height = 28.1 - (down - 0.5) * 5;
    }
    addClump({ x: pointX, y: height, z: bunch + (random() - 0.5) * 6 * (1.2 - down), turn: -Math.PI / 2 }, 1 + random() * 1.3, 2.4);
  }
  const material = addAir(keepCardNormals(makeCardMaterial(THREE, card, sway, 0.004, "around-ivy")), rain, "ivy");
  placeMany(THREE, group, geometry, material, items).name = "around-ivy";
}
