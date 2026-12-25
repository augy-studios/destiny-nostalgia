// Explore: the whole of Midtown in the Last City, as it is in the game: the garden with
// the stepping stones behind its curved white wall, the big house with the pagoda
// roofs, the blue house at the dock, the streets, courts and market behind them, the
// wall with the red banners between its arched bridges, the long wall with the ivy, the
// twin bridge, and the city's towers all round.
//
//   midtown-around-plan.js     where everything stands, read off the map's plan
//   midtown-around-shapes.js   faces, bars, pipes and round things
//   midtown-around-paint.js    the painted sheets
//   midtown-around-look.js     light, air, sky, materials, the canal's water
//   midtown-around-houses.js   the houses, signs and washing lines
//   midtown-around-canal.js    walls, bridges, quays and boats
//   midtown-around-streets.js  ground, garden, courts, stalls
//   midtown-around-city.js     towers near and far, the City Wall
//   midtown-around-plants.js   ivy, trees, grass
//
// The pond's own houses, bridge and city are pictures that are only right from its
// shore, so all of them are put away here and solid ones take their place.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { makeDay } from "../../fishing/scene-paintings.js";
import { makeNoiseTile } from "../../fishing/scene-rock-paint.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { buildCanalSides } from "./midtown-around-canal.js";
import { buildCity } from "./midtown-around-city.js";
import { buildHouses } from "./midtown-around-houses.js";
import { MIRROR_LAYER, SUN_BOX, airCode, makeCanal, makeLeafMaterial, makeSkyBall, makeSolidMaterial } from "./midtown-around-look.js";
import { paintLeaves, paintNoise, paintSheets } from "./midtown-around-paint.js";
import { STREET, SUN_WAY, WATER, groundHeight, isCanal } from "./midtown-around-plan.js";
import { growAll, makeCards } from "./midtown-around-plants.js";
import { makeYard } from "./midtown-around-shapes.js";
import { buildStreets } from "./midtown-around-streets.js";

const SEED = 4177;
const EXPOSURE = 1.05;
// The colours of the haze that rain and storms bring.
const RAIN_HAZE = "#8d99b4";
const STORM_HAZE = "#525a6c";

// The city's ground goes on past the haze, so no cloud is seen; it lies deep below.
export const MIST_SEA = { level: 60, halfWidth: 1500, halfDepth: 1500, middleZ: 0, white: "#a8b2c6", gap: "#8f9ab2", paintClouds: paintPlainCloud };

// How finely the tops of solid things are kept (metres), and over which box.
const TOP_CELL = 0.5;
const TOP_BOX = { minimumX: -122, maximumX: 100, minimumZ: -116, maximumZ: 132 };
// An orb passes under what is more than this above its middle.
const HEAD_ROOM = 1.1;
const LEVELS = 6;

// A plain picture for the cloud far below: middle grey, as nobody gets to see it.
function paintPlainCloud(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#808080";
  pen.fillRect(0, 0, 4, 4);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/* ------------------------------------------------------------------ */
/* What an orb can rest on                                              */
/* ------------------------------------------------------------------ */

// Keeps the tops of solid meshes in a grid: up to LEVELS heights a cell, for streets,
// bridges and roofs above each other.
function makeTops() {
  const columns = Math.ceil((TOP_BOX.maximumX - TOP_BOX.minimumX) / TOP_CELL);
  const rows = Math.ceil((TOP_BOX.maximumZ - TOP_BOX.minimumZ) / TOP_CELL);
  const heights = new Float32Array(columns * rows * LEVELS).fill(-100);

  // Puts one height into a cell, together with others close to it.
  function keep(column, row, height) {
    const first = (row * columns + column) * LEVELS;
    let lowest = first;
    for (let index = first; index < first + LEVELS; index += 1) {
      if (Math.abs(heights[index] - height) < 0.5) {
        heights[index] = Math.max(heights[index], height);
        return;
      }
      if (heights[index] < heights[lowest]) {
        lowest = index;
      }
    }
    if (height > heights[lowest]) {
      heights[lowest] = height;
    }
  }

  // The first and last cell that a face touches along one side of the box.
  function cellsOf(first, second, third, from, count) {
    return [Math.max(0, Math.floor((Math.min(first, second, third) - from) / TOP_CELL)), Math.min(count - 1, Math.floor((Math.max(first, second, third) - from) / TOP_CELL))];
  }

  // Reads every face of a mesh that looks up. The mesh stands where it was made.
  async function read(mesh, breathe) {
    const positions = mesh.geometry.getAttribute("position").array;
    const index = mesh.geometry.getIndex().array;
    for (let corner = 0; corner < index.length; corner += 3) {
      const first = index[corner] * 3;
      const second = index[corner + 1] * 3;
      const third = index[corner + 2] * 3;
      const firstX = positions[first];
      const firstZ = positions[first + 2];
      const acrossX = positions[second] - firstX;
      const acrossY = positions[second + 1] - positions[first + 1];
      const acrossZ = positions[second + 2] - firstZ;
      const backX = positions[third] - firstX;
      const backY = positions[third + 1] - positions[first + 1];
      const backZ = positions[third + 2] - firstZ;
      const up = acrossZ * backX - acrossX * backZ;
      const long = Math.hypot(acrossY * backZ - acrossZ * backY, up, acrossX * backY - acrossY * backX);
      if (up / long > 0.45 && long > 0.02) {
        // Faces that touch may leave no gap between them, but none may reach out further
        // than a hand: a share of a very big face would be metres of nothing to stand on.
        const longest = Math.max(Math.hypot(acrossX, acrossZ), Math.hypot(backX, backZ), Math.hypot(acrossX - backX, acrossZ - backZ));
        let slack = 0.02;
        if (longest > 8) {
          slack = 0.00001;
        }
        const [fromColumn, toColumn] = cellsOf(firstX, firstX + acrossX, firstX + backX, TOP_BOX.minimumX, columns);
        const [fromRow, toRow] = cellsOf(firstZ, firstZ + acrossZ, firstZ + backZ, TOP_BOX.minimumZ, rows);
        for (let row = fromRow; row <= toRow; row += 1) {
          for (let column = fromColumn; column <= toColumn; column += 1) {
            const pointX = TOP_BOX.minimumX + (column + 0.5) * TOP_CELL - firstX;
            const pointZ = TOP_BOX.minimumZ + (row + 0.5) * TOP_CELL - firstZ;
            const share = (backX * pointZ - backZ * pointX) / up;
            const other = (acrossZ * pointX - acrossX * pointZ) / up;
            if (share >= -slack && other >= -slack && share + other <= 1 + slack) {
              keep(column, row, positions[first + 1] + acrossY * share + backY * other);
            }
          }
        }
      }
      if (corner % 3000 === 0) {
        await breathe();
      }
    }
  }

  // The highest top at a place that isn't above `ceiling`, or -100.
  function topAt(pointX, pointZ, ceiling) {
    const column = Math.floor((pointX - TOP_BOX.minimumX) / TOP_CELL);
    const row = Math.floor((pointZ - TOP_BOX.minimumZ) / TOP_CELL);
    if (column < 0 || row < 0 || column >= columns || row >= rows) {
      return -100;
    }
    let highest = -100;
    const first = (row * columns + column) * LEVELS;
    for (let index = first; index < first + LEVELS; index += 1) {
      if (heights[index] <= ceiling && heights[index] > highest) {
        highest = heights[index];
      }
    }
    return highest;
  }

  return { read, topAt };
}

// Says what holds an orb up at a place.
function makeGroundAt(tops) {
  const found = { height: 0, kind: "land", still: WATER };
  return function groundAt(pointX, pointZ, nearY) {
    const top = tops.topAt(pointX, pointZ, nearY + HEAD_ROOM);
    let ground = groundHeight(pointX, pointZ);
    found.kind = "land";
    if (ground === null) {
      ground = WATER;
      if (top <= WATER + 0.02) {
        found.kind = "water";
      }
    }
    found.height = Math.max(ground, top);
    return found;
  };
}

/* ------------------------------------------------------------------ */
/* Sun and shade                                                        */
/* ------------------------------------------------------------------ */

// Paints how high the shadow of all solid things reaches over every spot of ground (red,
// 255 for SUN_BOX.high metres), and how open the sky is there (green).
async function paintSunMap(THREE, shade, quality, breathe) {
  const wide = countFor(quality, 640, 480, 320);
  const step = (SUN_BOX.toX - SUN_BOX.fromX) / wide;
  const high = Math.round((SUN_BOX.toZ - SUN_BOX.fromZ) / step);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, wide, high);
  for (const thing of shade.slice().sort((first, second) => { return first.top - second.top; })) {
    const light = Math.round(Math.max(0, Math.min(255, (thing.top - 0.9) / SUN_BOX.high * 255)));
    pen.fillStyle = "rgb(" + light + ", 0, 0)";
    pen.beginPath();
    thing.outline.forEach((corner, index) => {
      const across = (corner[0] - SUN_BOX.fromX) / step;
      const down = (corner[1] - SUN_BOX.fromZ) / step;
      if (index === 0) {
        pen.moveTo(across, down);
      } else {
        pen.lineTo(across, down);
      }
    });
    pen.fill();
  }
  const image = pen.getImageData(0, 0, wide, high);
  const solid = new Float32Array(wide * high);
  for (let spot = 0; spot < solid.length; spot += 1) {
    solid[spot] = image.data[spot * 4] / 255 * SUN_BOX.high;
  }
  const flat = Math.hypot(SUN_WAY[0], SUN_WAY[2]);
  const rise = SUN_WAY[1] / flat;
  const way = [SUN_WAY[0] / flat, SUN_WAY[2] / flat];
  const ways = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      let shadow = solid[row * wide + column];
      for (let away = 1; away < 110 / step; away += 1) {
        const sunColumn = Math.round(column + way[0] * away);
        const sunRow = Math.round(row + way[1] * away);
        if (sunColumn < 0 || sunRow < 0 || sunColumn >= wide || sunRow >= high) {
          break;
        }
        shadow = Math.max(shadow, solid[sunRow * wide + sunColumn] - away * step * rise);
      }
      // How much of the sky the houses round a place leave open.
      let open = 0;
      for (const [alongX, alongZ] of ways) {
        let tallest = 0;
        for (const away of [1.2, 3, 6, 11]) {
          const nearColumn = Math.round(column + alongX * away / step);
          const nearRow = Math.round(row + alongZ * away / step);
          if (nearColumn >= 0 && nearRow >= 0 && nearColumn < wide && nearRow < high) {
            tallest = Math.max(tallest, (solid[nearRow * wide + nearColumn] - STREET) / away);
          }
        }
        open += 1 / (1 + tallest * tallest * 0.5) / ways.length;
      }
      const spot = (row * wide + column) * 4;
      image.data[spot] = Math.min(255, Math.max(0, shadow) / SUN_BOX.high * 255);
      image.data[spot + 1] = 255 * open;
      image.data[spot + 2] = 0;
      image.data[spot + 3] = 255;
    }
    if (row % 6 === 0) {
      await breathe();
    }
  }
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// Turns the pond's sun to where it stands over this map. Returns a function that puts
// it back.
function turnSun(pond) {
  const kept = [];
  pond.group.traverse(function look(object) {
    if (object.isDirectionalLight === true) {
      const away = object.position.distanceTo(object.target.position);
      kept.push({ object, place: object.position.clone(), hasShadow: object.castShadow });
      object.position.set(SUN_WAY[0], SUN_WAY[1], SUN_WAY[2]).multiplyScalar(away).add(object.target.position);
      // The shade is in the sun's own map (paintSunMap), on every device.
      object.castShadow = false;
    }
  });
  return function putBack() {
    for (const { object, place, hasShadow } of kept) {
      object.position.copy(place);
      object.castShadow = hasShadow;
    }
  };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Puts away everything of the pond that stands above its water, and its sky. Returns a
// function that brings it back.
function hidePictures(pond) {
  const hidden = [];
  pond.group.traverse(function look(object) {
    const isSeen = object.isMesh === true || object.isPoints === true || object.isSprite === true || object.isLine === true;
    if (!isSeen || !object.visible) {
      return;
    }
    let parent = object;
    while (parent !== null) {
      if (parent.name === "pond-water" || parent.name === "rain" || parent.name === "weather") {
        return;
      }
      parent = parent.parent;
    }
    hidden.push(object);
  });
  for (const object of hidden) {
    object.visible = false;
  }
  return function bringBack() {
    for (const object of hidden) {
      object.visible = true;
    }
  };
}

// The part of the map a place is in: what is far apart is drawn apart.
function partOf(x, z) {
  if (x > 58) {
    return "across";
  }
  if (z > 58 || x > 34) {
    return "south";
  }
  if (z < -38 && x > -22) {
    return "banners";
  }
  if (x > -15) {
    return "garden";
  }
  if (z < 6) {
    return "court";
  }
  return "market";
}

// The squares of water, [x, z, wide, deep]: only where some of the canal is.
function canalCells() {
  const cells = [];
  const wide = 8;
  for (let x = -262; x < 262; x += wide) {
    for (let z = -330; z < 262; z += wide) {
      let isWet = false;
      for (let across = 0; across <= wide && !isWet; across += 2) {
        for (let down = 0; down <= wide && !isWet; down += 2) {
          isWet = isCanal(x + across, z + down);
        }
      }
      if (isWet) {
        cells.push([x, z, wide, wide]);
      }
    }
  }
  return cells;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond } = options;
  const quality = contentQualityFor(options.quality);
  const breathe = makePacer(options.rest);
  const { onProgress } = options;
  const random = seededRandom(SEED);
  let isStill = options.isMotionReduced === true;
  const group = new THREE.Group();
  group.name = "around-midtown";
  const bringBack = hidePictures(pond);
  const putSunBack = turnSun(pond);

  const tile = makeNoiseTile(seededRandom(SEED + 1));
  const sheets = await paintSheets(THREE, { quality, tile, random, breathe });
  onProgress(0.3);
  const noise = paintNoise(THREE, tile);
  const day = makeDay(THREE, RAIN_HAZE);
  const rainHaze = new THREE.Color(RAIN_HAZE);
  const stormHaze = new THREE.Color(STORM_HAZE);
  const time = { value: 0 };
  const wetness = { value: 0 };
  const air = { code: airCode(EXPOSURE), uniforms: Object.assign({ noiseMap: { value: noise }, airTime: time }, day) };

  // Everything is built into one yard, so that one material draws it.
  const level = countFor(quality, 2, 1, 0);
  const yard = makeYard(THREE, partOf, countFor(quality, 0, 0.09, 0.26), countFor(quality, 0, 0.5, 0.9));
  const town = { yard, random, level, ivy: [], shade: [], trees: [], bushes: [] };
  await buildHouses(town, breathe);
  onProgress(0.4);
  await buildCanalSides(town, breathe);
  await buildStreets(town, breathe);
  onProgress(0.5);
  await buildCity(town, breathe);
  onProgress(0.6);
  const cards = makeCards(THREE, partOf);
  await growAll(town, cards, breathe);
  for (const tree of town.trees) {
    const outline = [];
    for (let corner = 0; corner < 9; corner += 1) {
      outline.push([tree.x + Math.cos(corner * 0.7) * tree.tall * (0.4 + 0.1 * (corner % 3)), tree.z + Math.sin(corner * 0.7) * tree.tall * (0.34 + 0.12 * (corner % 2))]);
    }
    if (tree.kind === "garden" || tree.kind === "court") {
      town.shade.push({ outline, top: tree.y + tree.tall * 0.62 });
    }
  }
  onProgress(0.7);

  const sunMap = await paintSunMap(THREE, town.shade, quality, breathe);
  onProgress(0.8);
  const solidLook = makeSolidMaterial(THREE, { sheets, sunMap, quality, wetness, air });
  const sway = makeSwayUniforms();
  const leaves = paintLeaves(THREE, quality, random);
  const leafLook = makeLeafMaterial(THREE, { picture: leaves, sunMap, sway, air });
  // What is seen in the canal's mirror: on slow devices the big things only.
  const mirrored = ["great", "tower", "across", "banners", "garden", "south", "far0", "far1", "far2", "far3"];
  if (quality === "low") {
    mirrored.splice(4, 6);
  }
  const tops = makeTops();
  // Thin things of a part are drawn only when the eye is near it.
  const fine = [];
  const near = countFor(quality, 90, 17, 8);
  // Rain costs a lot by itself and breaks the mirror picture up, so while it falls
  // the smaller things are left out of the water and thin things are drawn nearer by.
  const spared = [];
  let isSparing = false;
  for (const { name, mesh } of yard.build(solidLook)) {
    if (name.endsWith("-fine")) {
      mesh.geometry.computeBoundingBox();
      fine.push(mesh);
    }
    if (mirrored.includes(name)) {
      mesh.layers.enable(MIRROR_LAYER);
    }
    if (mirrored.includes(name) && (name === "south" || name === "garden" || name === "across")) {
      spared.push(mesh);
    }
    group.add(mesh);
    if (!name.startsWith("far") && !name.endsWith("-fine") && name !== "bank" && name !== "wall") {
      await tops.read(mesh, breathe);
    }
  }
  for (const { name, mesh } of cards.build(leafLook)) {
    if (mirrored.includes(name) && (quality === "high" || (quality === "medium" && name !== "garden" && name !== "south"))) {
      mesh.layers.enable(MIRROR_LAYER);
      spared.push(mesh);
    }
    group.add(mesh);
  }
  onProgress(0.95);

  // Leaves the smaller things out of the water's mirror, or puts them back.
  function spareMirror(isWanted) {
    if (isWanted === isSparing) {
      return;
    }
    isSparing = isWanted;
    for (const mesh of spared) {
      if (isWanted) {
        mesh.layers.disable(MIRROR_LAYER);
      } else {
        mesh.layers.enable(MIRROR_LAYER);
      }
    }
  }

  const canal = makeCanal(THREE, { quality, air, cells: canalCells() });
  group.add(canal.mesh);
  canal.follow(pond.group.parent);
  group.add(makeSkyBall(THREE, air));
  onProgress(1);

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(tops),
    groundReach: 1500,
    // Moves clouds, water and leaves, and follows the weather. `weather` is weather.js's
    // snapshot, or null for a clear day.
    update(seconds, weather) {
      canal.follow(pond.group.parent);
      let reach = near;
      if (isSparing) {
        reach = near * 0.6;
      }
      for (const mesh of fine) {
        mesh.visible = mesh.geometry.boundingBox.distanceToPoint(canal.eye) < reach;
      }
      time.value = seconds;
      sway.swayTime.value = seconds;
      if (isStill) {
        time.value = 0;
        sway.swayTime.value = 0;
      }
      if (weather === null || weather === undefined) {
        return;
      }
      day.dayLight.value = 1 - 0.16 * weather.cloudiness - 0.26 * weather.storminess;
      day.dayHaze.value = 0.6 * weather.cloudiness + 0.24 * weather.storminess;
      day.dayFlash.value = pond.sky.uniforms.flash.value;
      day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
      wetness.value = weather.wetness;
      spareMirror(weather.wetness > 0.12);
      sway.swayRain.value = weather.wetness;
      sway.swayGust.value = weather.wind.gust;
    },
    // Thins the leaves out on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      group.traverse(function thinOut(object) {
        if (object.isInstancedMesh === true) {
          object.count = Math.ceil(object.count * 0.6);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      bringBack();
      putSunBack();
      canal.dispose();
      sheets.dispose();
      sunMap.dispose();
      noise.dispose();
      leaves.dispose();
      disposeAround(group);
    },
  };
}
