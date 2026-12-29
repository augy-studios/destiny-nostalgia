// Explore: the Sinking Docks on Titan, all the way round: old rigs on great legs over
// a rough dark green sea, joined by mesh bridges, with the glass dome of the Arcology
// behind them.
//
//   sinking-docks-around-plan.js        where everything stands, and the swells
//   sinking-docks-around-kit.js         hulls, legs, houses, trusses, stairs, dishes
//   sinking-docks-around-paint.js       the painted sheets
//   sinking-docks-around-look.js        light, air, sky, steel, lamps, spray
//   sinking-docks-around-sea.js         the sea
//   sinking-docks-around-frame.js       rigs that stand turned or tipped, ships' hulls
//   sinking-docks-around-arrival.js     the open deck, the tipped house, the parking hall
//   sinking-docks-around-stormvogel.js  the Stormvogel 02 in the middle
//   sinking-docks-around-deverloper.js  the Deverloper 03 behind it
//   sinking-docks-around-north.js       the Kemphaan and the Poelruiter
//   sinking-docks-around-underdeck.js   the red hall with the great fan under the latter
//   sinking-docks-around-west.js        the orange town, and the teal rig in the haze
//   sinking-docks-around-south.js       the pump tower, the hose bridge, the pumps
//   sinking-docks-around-far.js         the white rig and the wrecks in the west
//   sinking-docks-around-arcology.js    the great dome, the Hive's growth, the broken dome
//
// The pond's own rigs are pictures that are only right from its edge, so all of them
// are put away here and solid ones take their place, further up the pond's z.
//
// Which rig stands where, their colours, names and signs are read off a long walk through
// the real place. Nobody ever saw the roofs from above, the far sides of the northern rigs
// or what carries the deck one arrives on: those are guesses in the same style.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeDay } from "../../fishing/scene-paintings.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { makeYard } from "./midtown-around-shapes.js";
import { makeArcology } from "./sinking-docks-around-arcology.js";
import { buildArrival } from "./sinking-docks-around-arrival.js";
import { buildDeverloper } from "./sinking-docks-around-deverloper.js";
import { buildFar } from "./sinking-docks-around-far.js";
import { SHADE_HIGH, airCode, makeLamps, makeSkyBall, makeSolidMaterial, makeSpray } from "./sinking-docks-around-look.js";
import { buildNorth } from "./sinking-docks-around-north.js";
import { paintNoise, paintSheets } from "./sinking-docks-around-paint.js";
import { BOX, SEA_LEVEL, SHIFT, SUN_WAY, partOf } from "./sinking-docks-around-plan.js";
import { makeSea } from "./sinking-docks-around-sea.js";
import { buildSouth } from "./sinking-docks-around-south.js";
import { buildStormvogel } from "./sinking-docks-around-stormvogel.js";
import { buildWest } from "./sinking-docks-around-west.js";

const SEED = 6207;
const EXPOSURE = 1.08;
// The colours of the haze that rain and storms bring.
const RAIN_HAZE = "#7d9a86";
const STORM_HAZE = "#43584c";

// The sea goes on past the haze, so no cloud is seen; it lies deep below.
export const MIST_SEA = { level: 60, halfWidth: 1500, halfDepth: 1500, middleZ: SHIFT, white: "#8aa892", gap: "#6d8a74", paintClouds: paintPlainCloud };

// How finely the tops of solid things are kept (metres), and how many above each other.
const TOP_CELL = 0.7;
const LEVELS = 6;
// An orb passes under what is more than this above its middle.
const HEAD_ROOM = 1.1;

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

// Keeps the tops of solid meshes in a grid: up to LEVELS heights a cell, for decks,
// galleries and roofs above each other.
function makeTops() {
  const columns = Math.ceil((BOX.toX - BOX.fromX) / TOP_CELL);
  const rows = Math.ceil((BOX.toZ - BOX.fromZ) / TOP_CELL);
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

  // Reads every face of a mesh that looks up. The mesh stands where it was made.
  async function read(mesh, breathe) {
    const places = mesh.geometry.getAttribute("position").array;
    const index = mesh.geometry.getIndex().array;
    for (let corner = 0; corner < index.length; corner += 3) {
      const [first, second, third] = [index[corner] * 3, index[corner + 1] * 3, index[corner + 2] * 3];
      const across = [places[second] - places[first], places[second + 1] - places[first + 1], places[second + 2] - places[first + 2]];
      const back = [places[third] - places[first], places[third + 1] - places[first + 1], places[third + 2] - places[first + 2]];
      const up = across[2] * back[0] - across[0] * back[2];
      const long = Math.hypot(across[1] * back[2] - across[2] * back[1], up, across[0] * back[1] - across[1] * back[0]);
      if (up / long > 0.45 && long > 0.02) {
        const longest = Math.max(Math.hypot(across[0], across[2]), Math.hypot(back[0], back[2]));
        let slack = 0.02;
        if (longest > 8) {
          slack = 0.00001;
        }
        const from = [places[first] - BOX.fromX, places[first + 2] - BOX.fromZ];
        const fromColumn = Math.max(0, Math.floor((from[0] + Math.min(0, across[0], back[0])) / TOP_CELL));
        const toColumn = Math.min(columns - 1, Math.floor((from[0] + Math.max(0, across[0], back[0])) / TOP_CELL));
        const fromRow = Math.max(0, Math.floor((from[1] + Math.min(0, across[2], back[2])) / TOP_CELL));
        const toRow = Math.min(rows - 1, Math.floor((from[1] + Math.max(0, across[2], back[2])) / TOP_CELL));
        for (let row = fromRow; row <= toRow; row += 1) {
          for (let column = fromColumn; column <= toColumn; column += 1) {
            const pointX = (column + 0.5) * TOP_CELL - from[0];
            const pointZ = (row + 0.5) * TOP_CELL - from[1];
            const share = (back[0] * pointZ - back[2] * pointX) / up;
            const other = (across[2] * pointX - across[0] * pointZ) / up;
            if (share >= -slack && other >= -slack && share + other <= 1 + slack) {
              keep(column, row, places[first + 1] + across[1] * share + back[1] * other);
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
    const column = Math.floor((pointX - BOX.fromX) / TOP_CELL);
    const row = Math.floor((pointZ - BOX.fromZ) / TOP_CELL);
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

// Says what holds an orb up at a place of the world.
function makeGroundAt(tops) {
  const found = { height: 0, kind: "land", still: SEA_LEVEL };
  return function groundAt(pointX, pointZ, nearY) {
    const top = tops.topAt(pointX, pointZ - SHIFT, nearY + HEAD_ROOM);
    found.kind = "land";
    found.height = top;
    if (top <= SEA_LEVEL) {
      found.kind = "water";
      found.height = SEA_LEVEL;
    }
    return found;
  };
}

/* ------------------------------------------------------------------ */
/* Shade                                                                */
/* ------------------------------------------------------------------ */

// Paints, seen from above, how high the shadow of all decks and houses reaches (red),
// the highest thing that covers a spot (green), and the light of the lamps (blue).
async function paintShadeMap(THREE, rig, quality, breathe) {
  const wide = countFor(quality, 700, 560, 360);
  const step = (BOX.toX - BOX.fromX) / wide;
  const high = Math.round((BOX.toZ - BOX.fromZ) / step);
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, wide, high);
  for (const thing of rig.shade.slice().sort((first, second) => { return first.top - second.top; })) {
    pen.fillStyle = "rgb(" + Math.round(Math.max(0, Math.min(255, thing.top / SHADE_HIGH * 255))) + ", 0, 0)";
    pen.beginPath();
    thing.outline.forEach((corner, index) => {
      const place = [(corner[0] - BOX.fromX) / step, (corner[1] - BOX.fromZ) / step];
      if (index === 0) {
        pen.moveTo(place[0], place[1]);
      } else {
        pen.lineTo(place[0], place[1]);
      }
    });
    pen.fill();
  }
  const image = pen.getImageData(0, 0, wide, high);
  const solid = new Float32Array(wide * high);
  for (let spot = 0; spot < solid.length; spot += 1) {
    solid[spot] = image.data[spot * 4] / 255 * SHADE_HIGH;
  }
  await breathe();
  pen.fillStyle = "#000000";
  pen.fillRect(0, 0, wide, high);
  pen.globalCompositeOperation = "lighter";
  for (const pool of rig.pools) {
    const [x, y, size] = [(pool.x - BOX.fromX) / step, (pool.z - BOX.fromZ) / step, pool.size / step];
    const light = pen.createRadialGradient(x, y, 0, x, y, size);
    light.addColorStop(0, "rgba(255, 255, 255, " + pool.light + ")");
    light.addColorStop(0.4, "rgba(255, 255, 255, " + pool.light * 0.5 + ")");
    light.addColorStop(1, "rgba(255, 255, 255, 0)");
    pen.fillStyle = light;
    pen.fillRect(x - size, y - size, size * 2, size * 2);
  }
  const pools = pen.getImageData(0, 0, wide, high).data;
  await breathe();
  const flat = Math.hypot(SUN_WAY[0], SUN_WAY[2]);
  const rise = SUN_WAY[1] / flat;
  const way = [SUN_WAY[0] / flat, SUN_WAY[2] / flat];
  const longest = Math.ceil(SHADE_HIGH / rise / step);
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      const here = row * wide + column;
      let shadow = solid[here];
      for (let away = 1; away < longest; away += 1) {
        const sunColumn = Math.round(column + way[0] * away);
        const sunRow = Math.round(row + way[1] * away);
        if (sunColumn < 0 || sunRow < 0 || sunColumn >= wide || sunRow >= high) {
          break;
        }
        shadow = Math.max(shadow, solid[sunRow * wide + sunColumn] - away * step * rise);
      }
      image.data[here * 4] = Math.min(255, Math.max(0, shadow) / SHADE_HIGH * 255);
      image.data[here * 4 + 1] = Math.min(255, solid[here] / SHADE_HIGH * 255);
      image.data[here * 4 + 2] = pools[here * 4];
      image.data[here * 4 + 3] = 255;
    }
    if (row % 6 === 0) {
      await breathe();
    }
  }
  pen.globalCompositeOperation = "source-over";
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
      // The shade is in a map of its own (paintShadeMap), on every device.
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

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond } = options;
  const quality = contentQualityFor(options.quality);
  const breathe = makePacer(options.rest);
  const { onProgress } = options;
  const random = seededRandom(SEED);
  let isStill = options.isMotionReduced === true;
  const group = new THREE.Group();
  group.name = "around-sinking-docks";
  // Everything but the sea and the sky is built round 0, 0 and moved as one.
  const docks = new THREE.Group();
  docks.position.z = SHIFT;
  group.add(docks);
  const bringBack = hidePictures(pond);
  const putSunBack = turnSun(pond);

  const sheets = await paintSheets(THREE, { quality, random, breathe });
  onProgress(0.3);
  const noise = paintNoise(THREE, seededRandom(SEED + 1));
  const day = makeDay(THREE, RAIN_HAZE);
  const rainHaze = new THREE.Color(RAIN_HAZE);
  const stormHaze = new THREE.Color(STORM_HAZE);
  const time = { value: 0 };
  const wetness = { value: 0 };
  const air = { code: airCode(EXPOSURE), uniforms: Object.assign({ noiseMap: { value: noise }, airTime: time }, day) };

  // What is built goes into two yards: one for solid sheets, one for those with holes.
  const level = countFor(quality, 2, 1, 0);
  const smallest = countFor(quality, 0, 0.065, 0.125);
  const simplest = countFor(quality, 0, 0.5, 0.9);
  const rig = { yard: makeYard(THREE, partOf, smallest, simplest), cut: makeYard(THREE, partOf, smallest, simplest), random, level, shade: [], pools: [], lamps: [], legs: [] };
  await buildStormvogel(rig, breathe);
  await buildArrival(rig, breathe);
  await buildDeverloper(rig, breathe);
  onProgress(0.4);
  await buildNorth(rig, breathe);
  await buildWest(rig, breathe);
  onProgress(0.5);
  await buildSouth(rig, breathe);
  await buildFar(rig, breathe);
  const arcology = await makeArcology(THREE, { quality, air, random, lamps: rig.lamps, breathe });
  docks.add(arcology);
  onProgress(0.6);

  const shadeMap = await paintShadeMap(THREE, rig, quality, breathe);
  onProgress(0.75);
  const solidLook = makeSolidMaterial(THREE, { sheets, shadeMap, quality, wetness, air, isCut: false });
  const cutLook = makeSolidMaterial(THREE, { sheets, shadeMap, quality, wetness, air, isCut: true });
  const tops = makeTops();
  // Thin things of a part are drawn only when the eye is near it.
  const fine = [];
  const near = countFor(quality, 110, 13, 5);
  for (const { name, mesh } of rig.yard.build(solidLook)) {
    if (name.endsWith("-fine")) {
      mesh.geometry.computeBoundingBox();
      fine.push(mesh);
    } else if (name !== "far") {
      await tops.read(mesh, breathe);
    }
    docks.add(mesh);
  }
  for (const { name, mesh } of rig.cut.build(cutLook)) {
    if (name !== "far") {
      await tops.read(mesh, breathe);
    }
    docks.add(mesh);
  }
  onProgress(0.95);

  const sea = makeSea(THREE, { scene: pond.group.parent, quality, air, shadeMap });
  group.add(sea.mesh);
  const lamps = makeLamps(THREE, rig.lamps, air);
  docks.add(lamps.mesh);
  const spray = makeSpray(THREE, rig.legs, countFor(quality, 110, 70, 30), air, sea);
  docks.add(spray.mesh);
  group.add(makeSkyBall(THREE, air));
  const size = new THREE.Vector2();
  // Lamps and drops keep their size on every screen.
  lamps.mesh.onBeforeRender = function measureScreen(renderer) {
    renderer.getDrawingBufferSize(size);
    lamps.pixelHeight.value = size.y;
    spray.pixelHeight.value = size.y;
  };
  const eyeHere = new THREE.Vector3();
  onProgress(1);

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(tops),
    groundReach: 1500,
    // Moves sky, sea and lamps, and follows the weather. `weather` is weather.js's
    // snapshot, or null for a clear day.
    update(seconds, weather) {
      sea.follow();
      eyeHere.copy(sea.eye);
      eyeHere.z -= SHIFT;
      for (const mesh of fine) {
        mesh.visible = mesh.geometry.boundingBox.distanceToPoint(eyeHere) < near;
      }
      time.value = seconds;
      if (isStill) {
        time.value = 0;
      }
      spray.mesh.visible = !isStill;
      if (weather === null || weather === undefined) {
        return;
      }
      day.dayLight.value = 1 - 0.16 * weather.cloudiness - 0.22 * weather.storminess;
      day.dayHaze.value = 0.6 * weather.cloudiness + 0.24 * weather.storminess;
      day.dayFlash.value = pond.sky.uniforms.flash.value;
      day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
      wetness.value = weather.wetness;
    },
    // Fewer drops on a device that turns out to be slow.
    setQuality(nextQuality) {
      let share = 1;
      if (nextQuality === "low") {
        share = 3;
      }
      spray.mesh.geometry.setDrawRange(0, Math.floor(spray.mesh.geometry.getAttribute("position").count / share));
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      bringBack();
      putSunBack();
      sea.dispose();
      sheets.dispose();
      shadeMap.dispose();
      noise.dispose();
      disposeAround(group);
    },
  };
}
