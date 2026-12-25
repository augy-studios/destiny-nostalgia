// Explore: the whole of the Forgotten Shore round its fishing spot, as it is in
// the game: a sandy beach of the Cosmodrome strewn with stranded ships.
//
// In front the creek with its posts, the beached hull with the anchor, the funnel
// ship, and far out on its head the ruin with the two slabs. On the left the open
// sea, on the right banded cliffs under a bare mountain, behind the slab wall
// with the road, and over the valley the hill with the great dish.
//
// The pond (js/fishing/ponds/forgotten-shore.js) paints most of that on flat
// sheets for one who stands still. Here only its water, its sky and its light
// stay; everything else is built again, whole and in its true size.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addFar } from "./forgotten-shore-around-hill.js";
import { addHulls, isOnHull } from "./forgotten-shore-around-hull.js";
import { addMountains, addRocks, makeGround } from "./forgotten-shore-around-land.js";
import { makeSolidMaterial } from "./forgotten-shore-around-look.js";
import { paintSurfaces } from "./forgotten-shore-around-paint.js";
import { LAND_REACH, ROAD, WATER, lineDistance } from "./forgotten-shore-around-plan.js";
import { addPlants } from "./forgotten-shore-around-plants.js";
import { addRuin, isOnRuin } from "./forgotten-shore-around-ruin.js";
import { makeShade } from "./forgotten-shore-around-shade.js";
import { addShip, isOnShip } from "./forgotten-shore-around-ship.js";
import { addWorks, isOnWorks } from "./forgotten-shore-around-wall.js";
import { makeSea } from "./forgotten-shore-around-water.js";
import { makeYard } from "./mothyards-around-yard.js";

const SEED = 31807;
// The land and the sea go on to the horizon, so the sea of cloud lies out of
// sight under them.
export const MIST_SEA = { level: 90, halfWidth: 300, halfDepth: 300, middleZ: 0, white: "#c4c9c6", gap: "#b0b8b8", paintClouds: paintNoClouds };

// A plain picture for the cloud nobody sees.
function paintNoClouds(THREE) {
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

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object === pond.sky.mesh) {
      return;
    }
    object.visible = false;
  });
}

// Heaps the sky's clouds as in the game: round and soft, big overhead and small
// towards the horizon, with a shaded side. Only this map's own sky is changed.
function heapClouds(pond, quality) {
  const material = pond.sky.mesh.material;
  const calls = [
    ["vec2 plane = direction.xz / max(up, 0.03);", "vec2 plane = direction.xz / (up + 0.24) * 0.95;"],
    ["float billow = fractalNoise(point * 1.7 + vec2(time * 0.02, -time * 0.015));", "vec2 puff = point * 1.5 + vec2(time * 0.01, -time * 0.008);\n  float billow = 0.62 * abs(noise(puff) * 2.0 - 1.0) + 0.42 * abs(noise(puff.yx * 2.2 + 4.0) * 2.0 - 1.0) + 0.26 * abs(noise(puff * 4.7 + 9.0) * 2.0 - 1.0) + 0.1 * noise(puff.yx * 11.0);"],
    ["float body = smoothstep(0.5, 0.6, density);", "float body = smoothstep(0.47, 0.64, density);"],
    ["float horizonFade = smoothstep(0.0, 0.12, up);", "float horizonFade = smoothstep(0.0, 0.07, up);"],
  ];
  if (quality !== "low") {
    calls.push(["float under = smoothstep(0.55, 0.85, density) * 0.8;", "float under = smoothstep(-0.12, 0.2, cumulus(low + vec2(-0.16, -0.11)) - density + 0.35 * (density - 0.6));"]);
    calls.push(["float upper = cumulus(low - normalize(plane + vec2(0.0001)) * 0.35);", "float upper = cumulus(low + vec2(-0.16, -0.11)) + 0.35 * (density - 0.6);"]);
    calls.push(["float under = smoothstep(-0.02, 0.12, upper - density);", "float under = smoothstep(-0.12, 0.2, upper - density);"]);
  }
  for (const call of calls) {
    material.fragmentShader = material.fragmentShader.replace(call[0], call[1]);
  }
  material.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* What is under a place                                                */
/* ------------------------------------------------------------------ */

// The top of one solid thing at a place, or null beside it. `floor`: { x, z,
// turn, halfWide, halfDeep, top, isRound }.
function topOf(floor, pointX, pointZ) {
  const sideX = pointX - floor.x;
  const sideZ = pointZ - floor.z;
  const across = Math.abs(sideX * Math.cos(floor.turn) - sideZ * Math.sin(floor.turn)) / floor.halfWide;
  const deep = Math.abs(sideX * Math.sin(floor.turn) + sideZ * Math.cos(floor.turn)) / floor.halfDeep;
  if (floor.isRound && across * across + deep * deep < 1) {
    return floor.top;
  }
  if (!floor.isRound && across < 1 && deep < 1) {
    return floor.top;
  }
  return null;
}

// Makes groundAt(x, z, nearY). A deck or a roof only counts for those above
// it, so one can fly in under it.
function makeGroundAt(ground, floors) {
  const answer = { height: 0, kind: "none", still: undefined };
  // Sorted into squares of 16 m, so that few are looked at each time.
  const squares = new Map();
  for (const floor of floors) {
    const reach = Math.hypot(floor.halfWide, floor.halfDeep);
    const box = [floor.x - reach, floor.x + reach, floor.z - reach, floor.z + reach];
    for (let column = Math.floor(box[0] / 16); column <= Math.floor(box[1] / 16); column += 1) {
      for (let row = Math.floor(box[2] / 16); row <= Math.floor(box[3] / 16); row += 1) {
        const key = column + ":" + row;
        if (!squares.has(key)) {
          squares.set(key, []);
        }
        squares.get(key).push(floor);
      }
    }
  }
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    if (Math.max(Math.abs(pointX), Math.abs(pointZ)) >= LAND_REACH) {
      answer.kind = "none";
      answer.height = -60;
      return answer;
    }
    let height = ground.heightAt(pointX, pointZ);
    let near = squares.get(Math.floor(pointX / 16) + ":" + Math.floor(pointZ / 16));
    if (near === undefined) {
      near = [];
    }
    for (const floor of near) {
      const top = topOf(floor, pointX, pointZ);
      // Rock is solid: whoever comes at it from the side rises over it.
      let room = 0.9;
      if (floor.isRound === true) {
        room = 3.6;
      }
      if (top !== null && top > height && top < eyeHeight + room) {
        height = top;
      }
    }
    answer.kind = "land";
    answer.height = height;
    if (height <= WATER + 0.05) {
      answer.kind = "water";
      answer.height = WATER;
    }
    return answer;
  };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-forgotten-shore";
  clearPond(pond);
  heapClouds(pond, quality);

  const wetness = { value: 0 };
  const shadeMap = { value: null };
  const surfaces = await paintSurfaces(THREE, quality, breathe);
  onProgress(0.2);
  const ground = await makeGround(quality, breathe);
  onProgress(0.4);

  const yard = makeYard(THREE);
  const floors = [];
  function isFree(pointX, pointZ, room) {
    return !isOnHull(pointX, pointZ, room) && !isOnShip(pointX, pointZ, room) && !isOnRuin(pointX, pointZ, room) && !isOnWorks(pointX, pointZ, room) && lineDistance(ROAD, pointX, pointZ) > 3.4 + room;
  }
  await addHulls(yard, random, quality, ground, floors, breathe);
  await addShip(yard, random, quality, ground, floors, breathe);
  await addRuin(yard, random, quality, ground, floors, breathe);
  await addWorks(yard, random, quality, ground, floors, breathe);
  onProgress(0.55);
  await addRocks(yard, random, quality, ground, floors, isFree, breathe);
  onProgress(0.7);
  await addFar(yard, random, quality, ground, breathe);
  addMountains(yard, quality);
  ground.lay(yard);
  await breathe();

  const material = makeSolidMaterial(THREE, { surfaces, wetness, shadeMap });
  const shade = makeShade(THREE, countFor(quality, 768, 512, 288));
  for (const mesh of yard.build(material)) {
    group.add(mesh);
    if (mesh.name.startsWith("around-near")) {
      shade.read(mesh.geometry.getAttribute("position").array, mesh.geometry.index.array);
      await breathe();
    }
  }
  shadeMap.value = shade.finish(ground.heightAt);
  // Counted and cleared away with the painted pictures.
  material.userData.surfaces = surfaces.concat([shadeMap.value]);
  onProgress(0.85);
  await breathe();
  const sea = makeSea(THREE, quality, ground, shadeMap);
  group.add(sea.mesh);
  sea.follow(pond.group.parent);
  await breathe();
  const sway = makeSwayUniforms();
  await addPlants(THREE, { group, random, quality, ground, sway, shadeMap, isFree, breathe });
  onProgress(1);

  const sky = pond.sky.uniforms;
  // The game's sky here: grey-blue overhead under heaped, warm cream cloud.
  const blue = new THREE.Color("#7f93b0");
  const paleBlue = new THREE.Color("#b4c0c2");
  const cream = new THREE.Color("#efe7dc");
  const grey = new THREE.Color("#98a2ae");
  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(ground, floors),
    groundReach: LAND_REACH,
    // Moves the leaves, wets the land and heaps the clouds. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      sea.follow(group.parent);
      sway.swayTime.value = seconds;
      if (isStill) {
        sway.swayTime.value = 0;
      }
      let rain = 0;
      let gust = 0;
      let cloudiness = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (Number.isFinite(weather.cloudiness)) {
          cloudiness = weather.cloudiness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
      // Cloud over two thirds of the sky, with grey-blue gaps (ref 01 and 05).
      const clear = 1 - smoothStep(0.2, 0.9, cloudiness);
      sky.cumulusAmount.value = Math.max(sky.cumulusAmount.value, 0.94 * clear);
      sky.cloudCoverage.value = 0.1 + 0.5 * clear;
      sky.zenithColour.value.lerp(blue, 0.8 * clear);
      sky.horizonColour.value.lerp(paleBlue, 0.7 * clear);
      sky.cloudLit.value.lerp(cream, clear);
      sky.cloudShade.value.lerp(grey, clear);
    },
    // Thins the plants out on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      group.traverse(function thinOut(object) {
        if (object.name === "around-grass" || object.name === "around-bushes") {
          object.count = Math.ceil(object.count * 0.4);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      // The sea's uniforms are the pond's own, so only its material goes.
      disposeAround(group);
    },
  };
}
