// Explore: the whole of the Simulant Past round its fishing spot, as it is in the game:
// Mercury long ago, as the Vex remember it.
//
// Turquoise ponds in gold grass and orange dunes; flat pink trees; giant cylinders that
// hang in the air with rings of light; floating stones with roots; a channel of white
// fluid; and a huge low sun with the Traveler beside it. Where everything stands is in
// simulant-past-around-plan.js, what it is made of in -look.js and -paint.js.
//
// The pond's own scenery is one painted front, so all of it but its sky ball, its light
// and its water makes way for solid things.

import { seededRandom } from "../../fishing/fish-models.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { countFor } from "../../fishing/scene-parts.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addMountains, addStones, makeGround, makeWater, paintMap } from "./simulant-past-around-land.js";
import { makeMaterials } from "./simulant-past-around-look.js";
import { paintPictures } from "./simulant-past-around-paint.js";
import { LAND_REACH, WATER } from "./simulant-past-around-plan.js";
import { FLOWER_REACH, GRASS_REACH, addRoundPlants, addStandingPlants, makePetals } from "./simulant-past-around-plants.js";
import { dressSky, makeAir, sceneColour } from "./simulant-past-around-sky.js";
import { addTrees } from "./simulant-past-around-trees.js";
import { addVex, makeBeams } from "./simulant-past-around-vex.js";
import { makeYard } from "./simulant-past-around-yard.js";

const SEED = 7301;
const FLOOR_SQUARE = 16;

// The sea of mist that pond-world.js lays round a pond has no place here: the land goes on
// to the horizon. So it lies deep under it.
export const MIST_SEA = { level: 90, halfWidth: 300, halfDepth: 300, middleZ: 0, white: "#c0b4c8", gap: "#a89cb4", paintClouds: paintPlainMist };

// The mist's picture: nothing on it, for nobody sees it.
function paintPlainMist(THREE) {
  const picture = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 4, height: 4 }));
  picture.wrapS = THREE.RepeatWrapping;
  picture.wrapT = THREE.RepeatWrapping;
  return picture;
}

/* ------------------------------------------------------------------ */
/* The pond's own things                                                */
/* ------------------------------------------------------------------ */

// Puts away everything the pond draws but its sky.
function clearPond(pond) {
  pond.group.traverse(function putAway(object) {
    const isDrawn = object.isMesh === true || object.isPoints === true || object.isSprite === true || object.isLine === true;
    if (isDrawn && object !== pond.sky.mesh) {
      object.visible = false;
    }
  });
}

/* ------------------------------------------------------------------ */
/* What is under a place                                                */
/* ------------------------------------------------------------------ */

// The top of one solid thing at a place, or null beside it.
function topOf(floor, pointX, pointZ) {
  const sideX = pointX - floor.x;
  const sideZ = pointZ - floor.z;
  const cosine = Math.cos(floor.turn);
  const sine = Math.sin(floor.turn);
  const across = Math.abs(sideX * cosine - sideZ * sine) / floor.halfWide;
  const deep = Math.abs(sideX * sine + sideZ * cosine) / floor.halfDeep;
  if (floor.isRound && across * across + deep * deep < 1) {
    return floor.top;
  }
  if (!floor.isRound && across < 1 && deep < 1) {
    return floor.top;
  }
  return null;
}

// Makes groundAt(x, z, nearY). What hangs in the air only counts for those above it, so
// that one can fly under it.
function makeGroundAt(ground, floors) {
  const answer = { height: 0, kind: "none", still: undefined };
  const squares = new Map();
  for (const floor of floors) {
    const reach = Math.hypot(floor.halfWide, floor.halfDeep);
    for (let column = Math.floor((floor.x - reach) / FLOOR_SQUARE); column <= Math.floor((floor.x + reach) / FLOOR_SQUARE); column += 1) {
      for (let row = Math.floor((floor.z - reach) / FLOOR_SQUARE); row <= Math.floor((floor.z + reach) / FLOOR_SQUARE); row += 1) {
        const key = column + ":" + row;
        if (!squares.has(key)) {
          squares.set(key, []);
        }
        squares.get(key).push(floor);
      }
    }
  }
  const none = [];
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
    let isBuilt = false;
    let near = squares.get(Math.floor(pointX / FLOOR_SQUARE) + ":" + Math.floor(pointZ / FLOOR_SQUARE));
    if (near === undefined) {
      near = none;
    }
    for (const floor of near) {
      const top = topOf(floor, pointX, pointZ);
      // Whoever comes at a stone from the side rises over it.
      let room = 0.9;
      if (floor.room !== undefined) {
        room = floor.room;
      } else if (floor.isRound === true) {
        room = 3;
      }
      if (top !== null && top > height && top < eyeHeight + room) {
        height = top;
        isBuilt = true;
      }
    }
    answer.kind = "land";
    answer.height = height;
    if (!isBuilt && height <= WATER + 0.05 && height > WATER - 4) {
      answer.kind = "water";
      answer.height = WATER;
    }
    return answer;
  };
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// The number in a weather snapshot, or 0 where it has none.
function numberIn(weather, name) {
  if (weather !== null && weather !== undefined && Number.isFinite(weather[name])) {
    return weather[name];
  }
  return 0;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-simulant-past";
  clearPond(pond);
  const air = makeAir(THREE);
  const sky = await dressSky(THREE, pond, air, quality, breathe);
  onProgress(0.1);
  const pictures = await paintPictures(THREE, quality, breathe);
  onProgress(0.35);
  const ground = await makeGround(quality, breathe);
  onProgress(0.45);

  // A phone would rather draw a few triangles more than a few meshes more.
  let whole = ["fluid"];
  if (quality === "low") {
    whole = ["fluid", "great"];
  }
  const yard = makeYard(THREE, whole);
  const floors = [];
  const shadows = [];
  await addVex(yard, random, quality, ground, floors, shadows, breathe);
  onProgress(0.55);
  await addTrees(yard, random, quality, ground, shadows, breathe);
  onProgress(0.68);
  await addStones(yard, random, quality, ground, floors, breathe);
  addMountains(yard, quality);
  await addStandingPlants(yard, random, quality, ground, breathe);
  const maps = await paintMap(THREE, ground, shadows, quality, breathe);
  onProgress(0.85);

  const wetness = { value: 0 };
  const sway = makeSwayUniforms();
  const glow = { value: sceneColour(THREE, "#f4fbff").multiplyScalar(2.2) };
  const glowWhole = glow.value.clone();
  const materials = makeMaterials(THREE, {
    pictures, maps, air, wetness, sway, glow, quality,
    grassReach: countFor(quality, GRASS_REACH.high, GRASS_REACH.medium, GRASS_REACH.low), flowerReach: countFor(quality, FLOWER_REACH.high, FLOWER_REACH.medium, FLOWER_REACH.low),
  });
  await ground.addTo(THREE, group, materials.ground);
  for (const mesh of yard.build(materials)) {
    group.add(mesh);
    await breathe();
  }
  const water = makeWater(THREE, quality, ground, air, maps);
  group.add(water.mesh);
  water.follow(pond.group.parent);
  const beams = makeBeams(THREE, ground, sceneColour);
  group.add(beams);
  const round = addRoundPlants(THREE, group, random, quality, materials);
  group.add(makePetals(THREE, random, quality, sway, sceneColour));
  onProgress(1);

  // The grass and the flowers are drawn only where the eye is near the ground.
  const eye = new THREE.Vector3();
  materials.ground.onBeforeRender = function lookDown(renderer, scene, camera) {
    eye.setFromMatrixPosition(camera.matrixWorld);
    const over = eye.y - ground.heightAt(eye.x, eye.z);
    round.setShown(over > -8 && over < 26);
  };

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(ground, floors),
    groundReach: LAND_REACH,
    // Moves the leaves, wets the stone, and lets the rings of light flicker in a storm.
    // `weather` is weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      water.follow(group.parent);
      sway.swayTime.value = seconds;
      if (isStill) {
        sway.swayTime.value = 0;
      }
      beams.material.uniforms.seconds.value = sway.swayTime.value;
      const rain = numberIn(weather, "wetness");
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = 0;
      if (weather !== null && weather !== undefined) {
        sway.swayGust.value = numberIn(weather.wind, "gust");
      }
      air.airGrey.value = 0.62 * numberIn(weather, "cloudiness");
      let shine = 1;
      const storm = numberIn(weather, "storminess");
      if (storm > 0.2 && !isStill) {
        shine = 1 - 0.4 * storm * Math.max(0, Math.sin(seconds * 2.1) * Math.sin(seconds * 5.3));
      }
      glow.value.copy(glowWhole).multiplyScalar(shine);
    },
    // Thins the grass out on a device that turns out to be slow.
    setQuality(nextQuality) {
      let share = 1;
      if (nextQuality === "low" && quality !== "low") {
        share = 0.35;
      }
      round.setShare(share);
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      disposeAround(group);
      for (const picture of [...Object.values(pictures), maps.kinds, maps.heights]) {
        picture.dispose();
      }
      materials.dispose();
      sky.dispose();
    },
  };
}
