// Explore: the woods, grass and ivy round The Outskirts' lake. Spruces with
// real branches stand where flyers come close; the deep of the forest, on the
// slopes and cliffs, is painted trees on crossed cards.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeBroadleafTree, makeCardMaterial, makeCardSpruce, makeGrassMaterial, makeTuftGeometry, placeMany } from "../../fishing/scene-plants.js";
import { keepCardNormals, makeSkyLitQuads } from "../../fishing/ponds/edz-backdrop.js";
import { distanceToPath, placeInSectors, scatter } from "./around-kit.js";
import { DAM, KNOB, RESERVOIR, SEED, SQUARE, STREETS, basinShare } from "./edz-around-ground.js";
import { addAir } from "./edz-around-look.js";
import { terraceWallPlace } from "./edz-around-square.js";
import { HOTEL, isByHouse, isByOldHouse, ivyPlaces, roofTreePlaces } from "./edz-around-town.js";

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
  if (Math.hypot(pointX, pointZ) < 12) {
    return false;
  }
  const isAtDam = pointX > DAM.x - 27 && pointX < DAM.x + 14 && pointZ > DAM.farZ - 9 && pointZ < DAM.nearZ + 24;
  return !isAtDam && (pointX > DAM.x || basinShare(pointX, pointZ) > 1.12);
}

// True on the curved terrace at the square and close behind it.
function isByTerrace(pointX, pointZ, fromSquare, gap) {
  return pointX < SQUARE.x + 4 && fromSquare < 37.5 + gap;
}

// How thick the forest stands at a place, 0 to 1: the whole west, the banks
// round the town, the cliff by the dam and the flanks of the knob.
function forestShare(pointX, pointZ, height) {
  const clump = fractalNoise(pointX * 0.045 + 33, pointZ * 0.045 + 12, SEED + 41, 2);
  const west = smoothStep(-70, -98, pointX);
  const south = smoothStep(100, 122, pointZ + (clump - 0.5) * 24);
  const cliff = smoothStep(112, 140, pointX) * smoothStep(62, 78, pointZ);
  const north = smoothStep(-128, -170, pointZ) * (1 - smoothStep(100, 190, pointX) * 0.4);
  const east = smoothStep(DAM.x + 8, DAM.x + 26, pointX);
  const rock = smoothStep(118, 160, pointX) * smoothStep(-30, -50, pointZ) * 0.55;
  // Loose groups of trees in the gaps between the hotel, the town and the gorge.
  const loose = smoothStep(64, 82, Math.abs(pointX + 8)) * smoothStep(-120, -96, pointZ) * smoothStep(1.7, 2.1, basinShare(pointX, pointZ)) * 0.34;
  // The rock of the cliff shows between its trees.
  let share = Math.max(west, south, cliff * (0.44 + 0.3 * smoothStep(112, 120, pointZ)), north, east, rock, loose);
  // The top of the knob is bare grass and rock.
  const fromKnob = Math.hypot(pointX - KNOB.x, pointZ - KNOB.z);
  share = share * smoothStep(9, 38, fromKnob + clump * 12) * (1 - smoothStep(38, 58, height) * 0.7);
  return share * smoothStep(0.2, 0.46, clump + share * 0.22);
}

// Adds every tree, bush and tuft to `group`. `ground(x, z)` gives the height
// of all land, `darken(x, z, radius, strength)` puts shade on it.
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
  let kept = countFor(quality, chosen.length, 15, 6);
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
  const wild = scatter(random, countFor(quality, 8, 4, 3), { minimumX: -122, maximumX: 118, minimumZ: -96, maximumZ: 122 }, 4.2, function isWood(pointX, pointZ) {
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
  await breathe();
  const spruce = makeCardSpruce(THREE, random, { whorls: countFor(quality, 12, 10, 8), branchesPerWhorl: countFor(quality, 5, 4, 4), barkColour: "#4b3f34" });
  await breathe();
  const spruceMaterial = addAir(keepCardNormals(makeCardMaterial(THREE, kit.needleCard(["#1f3021", "#66794a"], 5), sway, 0.006, "around-spruce")), rain, "spruce");
  const barkMaterial = addAir(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }), rain, "bark");
  for (const mesh of placeInSectors(THREE, group, spruce.crown, spruceMaterial, spruces, countFor(quality, 4, 2, 1), [10, 10])) {
    mesh.castShadow = true;
  }
  placeMany(THREE, group, spruce.trunk, barkMaterial, spruces).castShadow = true;
  await breathe();

  // Small trees turning orange, in the holes of the houses and by the square.
  const autumn = [];
  const amberSpots = [
    [-22, 41.5, 0.8], [-35, 83, 0.6], [57.5, -47, 0.75], [57, -12, 0.6], [14, 25, 0.66], [9.6, 17, 0.5], [-9, 20, 0.7], [40, 15.5, 0.6], [6, 56, 0.5], [54, 27, 0.7], [-58, 31, 0.75], [-30, 26, 0.6], [23.4, 22.6, 0.5], [57, 43, 0.6], [22, 90, 0.7],
  ];
  const amberCount = countFor(quality, amberSpots.length, 5, 0);
  for (let index = 0; index < amberCount; index += 1) {
    const spot = amberSpots[index];
    const warm = random();
    autumn.push({ x: spot[0], y: ground(spot[0], spot[1]) - 0.12, z: spot[1], scale: spot[2], rotation: random() * 6.3, colour: new THREE.Color().setRGB(1.5 + warm * 0.4, 0.86 + warm * 0.12, 0.46) });
  }
  const leafMaterial = addAir(keepCardNormals(makeCardMaterial(THREE, kit.foliageCard(["#5d6b38", "#8a8f4c", "#46562f"], 13), sway, 0.01, "around-leaves")), rain, "leaves");
  if (autumn.length > 0) {
    const sapling = makeBroadleafTree(THREE, random, { height: 8, trunkRadius: 0.12, branches: countFor(quality, 3, 2, 2), spread: 1.5, rise: 0.75, cardsPerClump: countFor(quality, 11, 10, 6), cardSize: 1.05, clumpWidth: 1.9, clumpHeight: 2.2, cardTilt: 1.2, barkColour: "#4d443a", barkTopColour: "#6f6252" });
    await breathe();
    placeMany(THREE, group, sapling.crown, leafMaterial, autumn).castShadow = true;
    const trunks = autumn.map(function plain(item) {
      return Object.assign({}, item, { colour: new THREE.Color().setRGB(1, 1, 1) });
    });
    placeMany(THREE, group, sapling.trunk, barkMaterial, trunks);
  }
  addIvy(THREE, { group, random, quality, kit, sway, rain, ground });
  await breathe();

  // The deep of the forest.
  const stands = [[], []];
  const wanted = countFor(quality, 2280, 880, 310);
  let placed = 0;
  for (let attempt = 0; attempt < wanted * 9 && placed < wanted; attempt += 1) {
    let pointX = -200 + random() * 530;
    let pointZ = -320 + random() * 520;
    if (attempt % 9 === 0) {
      // The cliff right of the dam is the thickest of all.
      pointX = 114 + random() * 150;
      pointZ = 62 + random() * 56;
    }
    if (attempt % 400 === 399) {
      await breathe();
    }
    // The lake's own view has its own trees.
    if (Math.abs(pointX) < 78 && pointZ < 3 && pointZ > -196) {
      continue;
    }
    const height = ground(pointX, pointZ);
    const isInReservoir = pointX > DAM.x && height < RESERVOIR.height + 0.5 && Math.abs(pointZ + 4) < 62;
    if (height < -2.2 || isInReservoir || random() > forestShare(pointX, pointZ, height) || !isTreeGround(pointX, pointZ, 2.4)) {
      continue;
    }
    // Shares of the start's view that must stay open.
    if (pointZ < -6 && pointZ > -200 && Math.abs(pointX) < 1.02 * (0.2 - pointZ) && Math.abs(pointX) < 118) {
      continue;
    }
    // Two of three cards show a whole clump of trees.
    const isClump = placed % 3 > 0;
    let tall = 8 + random() * 9;
    let width = tall * (0.26 + random() * 0.12);
    if (isClump) {
      tall = 11 + random() * 6;
      width = 14 + random() * 7;
    }
    // The tallest stand behind the terrace at the square.
    const lift = 1 + 0.55 * smoothStep(-64, -84, pointX) * smoothStep(14, 32, pointZ);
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
  const quads = makeSkyLitQuads(THREE);
  for (let stand = 0; stand < 2; stand += 1) {
    let map = kit.spruceSilhouette(["#24331f", "#75824a"], 9);
    if (stand === 1) {
      map = paintClump(THREE, [map, kit.spruceSilhouette(["#24331f", "#75824a"], 10)], quality, random);
    }
    const material = addAir(addNeedles(keepCardNormals(new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide })), [[34, 90], [200, 150]][stand]), rain, "forest-" + stand);
    placeMany(THREE, group, quads, material, stands[stand]).name = "around-forest";
  }
  await breathe();

  // Grass on the bank behind the start and in the cracks of the town.
  const tufts = [];
  const meadow = scatter(random, countFor(quality, 230, 48, 15), { minimumX: -72, maximumX: 62, minimumZ: 3.1, maximumZ: 88 }, 0, function isMeadow(pointX, pointZ) {
    const away = Math.hypot(pointX, pointZ - 3);
    const fromFountain = Math.hypot(pointX - SQUARE.x, pointZ - SQUARE.z);
    if (fromFountain < SQUARE.radius) {
      return random() < 0.16 && fromFountain > 12;
    }
    return random() < 1.1 - away / 66 && streetDistance(pointX, pointZ) > 2 && !isByHouse(pointX, pointZ, 0.3) && !isByTerrace(pointX, pointZ, fromFountain, 0);
  });
  await breathe();
  for (const spot of meadow) {
    const size = (0.24 + random() * 0.44) * (0.7 + 0.5 * smoothStep(3, 12, spot.z));
    const warm = random();
    tufts.push({ x: spot.x, y: land.heightAt(spot.x, spot.z) + 0.02, z: spot.z, sx: size * 1.2, sy: size, sz: size * 1.2, rotation: random() * 6.3, colour: new THREE.Color().setRGB(0.8 + warm * 0.6, 0.8 + warm * 0.3, 0.72) });
  }
  const tuft = makeTuftGeometry(THREE, random, { bladeCount: countFor(quality, 9, 6, 6), height: 1, width: 0.03, spread: 0.09, lean: 0.6, baseColour: "#2c3a20", tipColour: "#a7a25e" });
  placeInSectors(THREE, group, tuft, makeGrassMaterial(THREE, sway, 0.12, "grass"), tufts, countFor(quality, 3, 1, 1), [-6, 20]);
  await breathe();
}

// Breaks a painted tree up into sprays of needles for eyes that come close, so
// that a card doesn't turn to blurred paint. From afar nothing changes.
// `counts` is how many sprays lie across the card and up it.
function addNeedles(material, counts) {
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

// Paints seven trees of the kit side by side on one card, near ones over far
// ones, so that a few cards make a thick forest.
function paintClump(THREE, trees, quality, random) {
  const size = countFor(quality, 512, 512, 256);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size / 2;
  const pen = canvas.getContext("2d");
  const places = [0.5, 0.2, 0.82, 0.34, 0.66, 0.1, 0.9];
  for (let index = 0; index < places.length; index += 1) {
    const height = canvas.height * (0.62 + 0.36 * random());
    const width = height * 0.4;
    const left = Math.max(0, Math.min(size - width, places[index] * size - width / 2 + (random() - 0.5) * size * 0.05));
    pen.filter = "brightness(" + (0.72 + index * 0.05) + ")";
    pen.drawImage(trees[index % 2].image, left, canvas.height - height, width, height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Bushes on the open ground behind the church and on the bank over the water,
// some of them turned orange. `addLeaves(place, size, tilt, tint)` puts one
// spray of leaves down.
function addBushes(addLeaves, random, quality, ground) {
  const wanted = countFor(quality, 105, 36, 0);
  const sprays = countFor(quality, 8, 6, 6);
  let placed = 0;
  for (let attempt = 0; attempt < wanted * 6 && placed < wanted; attempt += 1) {
    let pointX = -72 + random() * 146;
    let pointZ = -92 - random() * random() * 80;
    if (attempt % 2 === 0) {
      pointX = 99 + random() * 40;
      pointZ = -46 + random() * 108;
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
    const foot = ground(pointX, pointZ);
    for (let spray = 0; spray < sprays; spray += 1) {
      const angle = (spray / sprays) * 6.3 + random();
      const out = size * (0.25 + random() * 0.6);
      addLeaves([pointX + Math.cos(angle) * out, foot + size * (0.3 + random() * 0.55), pointZ + Math.sin(angle) * out], size * (0.9 + random() * 0.6), (random() - 0.5) * 1.3, tint);
    }
  }
}

// Sheets of ivy on the terrace at the square, on its broken end and on the
// houses by the street: leaf cards that lie on the walls.
function addIvy(THREE, { group, random, quality, kit, sway, rain, ground }) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const colours = new Float32Array(12).fill(1);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  const items = [];
  // `boost` is for walls that face away from the sun.
  function addClump(place, size, boost) {
    const light = (0.55 + random() * 0.6) * boost;
    items.push({ x: place.x, y: place.y, z: place.z, sx: size, sy: size * (0.9 + random() * 0.4), sz: 1, rotation: place.turn + (random() - 0.5) * 0.5, tiltX: 0, tiltZ: 0, colour: new THREE.Color().setRGB(light * 1.06, light, light * 0.66) });
  }
  // One spray of a bush, tipped over by `tilt`.
  function addLeaves(place, size, tilt, tint) {
    const light = 0.6 + random() * 0.6;
    items.push({ x: place[0], y: place[1], z: place[2], sx: size, sy: size, sz: 1, rotation: random() * 6.3, tiltX: tilt, tiltZ: (random() - 0.5) * 0.6, colour: new THREE.Color().setRGB(light * tint[0], light * tint[1], light * tint[2]) });
  }
  const onTerrace = countFor(quality, 860, 260, 24);
  for (let index = 0; index < onTerrace; index += 1) {
    // [share along the terrace, width, how high it goes]
    const sheet = [[0.05, 0.11, 10.5], [0.2, 0.07, 9.5], [0.64, 0.045, 9], [0.79, 0.06, 10.4], [0.4, 0.03, 6.4]][index % 5];
    const up = Math.pow(random(), 0.8) * sheet[2];
    addClump(terraceWallPlace(Math.max(0.004, sheet[0] + (random() - 0.5) * sheet[1] * 2 * (1.1 - (up / sheet[2]) * 0.6)), up, 0.12 + random() * 0.14), 0.55 + random() * 0.6, 1);
  }
  for (const place of ivyPlaces(random, countFor(quality, 1050, 330, 40), ground)) {
    addClump(place, 0.55 + random() * 0.6, 1);
  }
  addBushes(addLeaves, random, quality, ground);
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
  const material = addAir(keepCardNormals(makeCardMaterial(THREE, kit.foliageCard(["#3f5128", "#74823c", "#2f3f22"], 17), sway, 0.004, "around-ivy")), rain, "ivy");
  placeMany(THREE, group, geometry, material, items).name = "around-ivy";
}
