// Explore: the whole of the Bay of Drowned Wishes round its fishing spot, as it
// is in the game: a dark still pool in torn mud, twisted trees on great split
// boulders, bright mist lying flat behind them, and along the right side a huge
// rust-brown cliff with a free pinnacle before it. A path leads along the cliff
// to a door with blue light in it, and through that to a round chamber under a
// hole in the roof. On the left there is only the sea in the mist.
//
// The pond (js/fishing/ponds/drowned-wishes.js) draws the boulders small and near
// and the cliff as an edge of haze, for one who stands still. Here only its
// water, its sky and its light stay; everything else is built again in its true
// size, at places that give the same view from the shore.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addFar } from "./drowned-wishes-around-far.js";
import { addLair, addTunnels, caveAt, caveLightAt, lairFloorAt } from "./drowned-wishes-around-lair.js";
import { addLoose, makeGround } from "./drowned-wishes-around-land.js";
import { lightUp, makeShade, paintGroundLight } from "./drowned-wishes-around-light.js";
import { makeBayMaterial, makeShared, paintPictures } from "./drowned-wishes-around-look.js";
import { DOOR, FIELD, LAIR, WATER } from "./drowned-wishes-around-plan.js";
import { addPetals, makeShaft } from "./drowned-wishes-around-small.js";
import { addBoulders, addCliff, addFootRocks, addGreatBoulders, addLedges, addPinnacle, makeHeap } from "./drowned-wishes-around-stone.js";
import { makeGrove, plantTrees } from "./drowned-wishes-around-trees.js";
import { MIRROR_LAYER, makeBayWater, openSky } from "./drowned-wishes-around-water.js";

const SEED = 5513;
// The cliff is built in stretches, so that those out of sight cost nothing.
const CLIFF_STRETCHES = [0, 0.26, 0.5, 0.74, 1];

// Puts away what the pond only painted, or built small for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object === pond.sky.mesh) {
      return;
    }
    object.visible = false;
  });
}

// The pond's sun and sky light, whose colours the weather changes.
function findLights(pond) {
  const lights = { sun: null, sky: null };
  pond.group.traverse(function look(object) {
    if (object.isDirectionalLight === true) {
      lights.sun = object;
    }
    if (object.isHemisphereLight === true) {
      lights.sky = object;
    }
  });
  return lights;
}

// Leaves the banks of mist out where they would lie through the caves.
const NO_MIST_INSIDE = [
  "if (vPlace.y < 14.0 && vPlace.x > -8.0 && vPlace.x < 42.0 && vPlace.z > 63.0 && vPlace.z < 107.0) { alpha = 0.0; }",
  "    if (vPlace.y < 22.0 && vPlace.x > 86.0 && vPlace.x < 148.0 && vPlace.z > -140.0 && vPlace.z < -96.0) { alpha = 0.0; }",
  "    gl_FragColor = vec4(colour, alpha);",
].join("\n");

// What lies under the ground is dark for whoever is above it, or the bright mist
// down there would glint through the finest seams between two triangles.
const DARK_BELOW = [
  "if (cameraPosition.y > 0.0 && vPlace.x > -140.0 && vPlace.x < 165.0 && vPlace.z > -185.0 && vPlace.z < 120.0) { colour = vec3(0.09, 0.08, 0.13); }",
  "    gl_FragColor = vec4(colour, alpha);",
].join("\n");

// Puts lines of its own at the end of a mist's shader, once.
function endMistWith(material, lines) {
  if (!material.fragmentShader.includes(lines)) {
    material.fragmentShader = material.fragmentShader.replace("gl_FragColor = vec4(colour, alpha);", lines);
    material.needsUpdate = true;
  }
}

// Finds the banks of mist, which are kept out of the caves here, and the falling
// rain of the world outside.
function findOutdoors(scene, outdoors) {
  outdoors.rain.length = 0;
  scene.traverse(function look(object) {
    if (object.name === "mist-bank") {
      endMistWith(object.material, NO_MIST_INSIDE);
    }
    if (object.name === "mist-under") {
      endMistWith(object.material, DARK_BELOW);
    }
    if (object.isMesh === true && object.material.uniforms !== undefined && object.material.uniforms.uMilk !== undefined) {
      outdoors.rain.push(object);
    }
  });
}

// Shows things or not. By layers, as whoever made them switches `visible`.
function showAll(objects, isShown) {
  for (const object of objects) {
    if (isShown) {
      object.layers.enable(0);
    } else {
      object.layers.disable(0);
    }
  }
}

// Makes groundAt(x, z, nearY).
function makeGroundAt(ground, shade) {
  const answer = { height: 0, kind: "none", still: undefined, ceiling: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    answer.ceiling = undefined;
    answer.kind = "land";
    if (caveAt(pointX, pointZ, eyeHeight, answer)) {
      return answer;
    }
    answer.ceiling = undefined;
    const top = shade.topAt(pointX, pointZ);
    const height = ground.heightAt(pointX, pointZ);
    // Rock is solid: whoever comes at it from the side rises over it.
    if (top > height && top > WATER && top < eyeHeight + 3.6) {
      answer.height = top;
      return answer;
    }
    if (pointX > FIELD.right || pointX < FIELD.left - 60 || pointZ > FIELD.near || pointZ < FIELD.far - 60) {
      answer.kind = "none";
      answer.height = -60;
      return answer;
    }
    answer.height = height;
    if (height <= WATER + 0.09) {
      answer.kind = "water";
      answer.height = WATER;
    }
    return answer;
  };
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-drowned-wishes";
  clearPond(pond);
  openSky(pond);
  const lights = findLights(pond);

  const pictures = await paintPictures(THREE, quality, breathe);
  const shared = makeShared(THREE, pictures);
  const materials = {};
  for (const kind of ["stone", "land", "wood", "leaf", "loose", "grass"]) {
    materials[kind] = makeBayMaterial(THREE, kind, shared);
  }
  onProgress(0.15);
  const ground = await makeGround(THREE, quality, breathe);
  onProgress(0.25);

  /* The rock. */

  const bodies = [];
  const stones = [];
  // Ends a heap and keeps it to be lit once everything stands.
  function keep(heap, isSolid, name, isMirrored) {
    stones.push({ geometry: heap.finish(THREE, isSolid), isSolid, name, isMirrored });
  }
  const detail = countFor(quality, 29, 22, 13);
  const great = makeHeap(bodies);
  addGreatBoulders(great, detail);
  addPinnacle(great, detail);
  keep(great, true, "around-great-boulders", true);
  const boulders = makeHeap(bodies);
  addBoulders(boulders, Math.ceil(detail * 0.62), random);
  keep(boulders, true, "around-boulders", false);
  await breathe();
  const foot = makeHeap(bodies);
  addLedges(foot, Math.ceil(detail * 0.6), ground.heightAt);
  addFootRocks(foot, random, detail, countFor(quality, 90, 40, 26), ground.heightAt);
  keep(foot, true, "around-foot", false);
  await breathe();
  for (let index = 1; index < CLIFF_STRETCHES.length; index += 1) {
    const cliff = makeHeap(bodies);
    addCliff(cliff, CLIFF_STRETCHES[index - 1], CLIFF_STRETCHES[index], { cell: countFor(quality, 0.9, 1.35, 2.2), isFine: quality !== "low" });
    keep(cliff, true, "around-cliff", false);
    await breathe();
  }
  for (const addCave of [addLair, addTunnels]) {
    const cave = makeHeap(bodies);
    addCave(cave, quality, random);
    keep(cave, false, "around-" + addCave.name, false);
  }
  const far = makeHeap(bodies);
  addFar(far, quality);
  keep(far, false, "around-far", false);
  await breathe();
  onProgress(0.45);

  /* The trees, and the light on everything. */

  const shade = await makeShade(bodies, breathe);
  onProgress(0.5);
  // The top of the rock, or the ground where there is none.
  function groundOf(pointX, pointZ) {
    return Math.max(ground.heightAt(pointX, pointZ), shade.topAt(pointX, pointZ));
  }
  const grove = makeGrove(THREE);
  await plantTrees(THREE, { grove, random, quality, groundOf, lairFloor: lairFloorAt(128, -124), breathe });
  for (const spot of grove.crownSpots) {
    if (spot[1] > 0) {
      shade.addCrown(spot[0], spot[1], spot[2], spot[3], spot[4]);
    }
  }
  for (const kind of ["great", "small"]) {
    const [wood, leaves] = await grove.finish(kind, shade, breathe);
    for (const [geometry, material, name] of [[wood, materials.wood, "around-wood"], [leaves, materials.leaf, "around-leaves"]]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      if (kind === "great") {
        mesh.layers.enable(MIRROR_LAYER);
      }
      group.add(mesh);
    }
  }
  onProgress(0.62);
  for (const stone of stones) {
    // The cliff is coarser than the map of heights: ask a little further out, or
    // it would throw shadows on itself.
    let away = 1.3;
    if (stone.name === "around-cliff") {
      away = 2.4;
    }
    await lightUp(THREE, stone.geometry, shade, breathe, away);
    if (stone.name === "around-addLair" || stone.name === "around-addTunnels") {
      const position = stone.geometry.getAttribute("position");
      const lit = stone.geometry.getAttribute("lit");
      for (let index = 0; index < position.count; index += 1) {
        const light = caveLightAt(position.getX(index), position.getY(index), position.getZ(index));
        lit.setY(index, light[0] * 255);
        lit.setZ(index, light[1] * 255);
      }
    }
    if (stone.name === "around-far") {
      stone.geometry.getAttribute("lit").array.fill(255);
    }
    const mesh = new THREE.Mesh(stone.geometry, materials.stone);
    mesh.name = stone.name;
    if (stone.isMirrored) {
      mesh.layers.enable(MIRROR_LAYER);
    }
    group.add(mesh);
    await breathe();
  }
  onProgress(0.78);
  shared.groundLight.value = await paintGroundLight(THREE, shade, ground.heightAt, countFor(quality, 1024, 640, 320), breathe);
  const land = new THREE.Mesh(ground.geometry, materials.land);
  land.name = "around-land";
  group.add(land);
  onProgress(0.9);

  /* Water, and the small things. */

  const mirrorSize = countFor(quality, 1024, 640, 0);
  const water = makeBayWater(THREE, { heightAt: ground.heightAt, cell: countFor(quality, 3, 4.4, 9), mirrorSize, shared });
  group.add(water.mesh);
  water.follow(pond.group.parent);
  const lair = group.getObjectByName("around-addLair");
  const outdoors = { rain: [] };
  water.onEye(function hideOutdoors(eye, scene) {
    if (outdoors.rain.length === 0) {
      findOutdoors(scene, outdoors);
    }
    // It doesn't rain under a roof.
    const isInCave = eye.z > 66 && eye.z < 108 && eye.x > -6 && eye.x < 42 && eye.y < 14;
    const isInLair = eye.x > DOOR.x + 3 && eye.y < LAIR.top && Math.hypot(eye.x - LAIR.x, eye.z - LAIR.z) < 44;
    const isUnderHole = Math.hypot(eye.x - LAIR.holeX, eye.z - LAIR.holeZ) < LAIR.holeRadius;
    showAll(outdoors.rain, !isInCave && (!isInLair || isUnderHole));
    // Nothing of the chamber shows from the bay but through its door.
    lair.visible = Math.hypot(eye.x - LAIR.x, eye.z - LAIR.z) < 82;
  });
  // Says whether no rock stands at a place.
  function isFree(pointX, pointZ) {
    return shade.topAt(pointX, pointZ) < ground.heightAt(pointX, pointZ) + 0.1;
  }
  const grass = await addLoose(THREE, { group, random, quality, ground, materials, isFree, breathe });
  const shards = group.getObjectByName("around-shards");
  const ferns = await addPetals(THREE, { group, random, quality, materials, cliffs: stones.filter((stone) => { return stone.name === "around-cliff"; }), breathe });
  const shaft = makeShaft(THREE, shared);
  group.add(shaft);
  onProgress(1);

  // Hands the pond's light on to the shaders. The numbers bring the stone and
  // the mud to the colours of the pictures.
  function passLight() {
    shared.sunLight.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity * 0.78);
    shared.skyLight.value.copy(lights.sky.color).multiplyScalar(lights.sky.intensity * 1.12);
    shared.earthLight.value.copy(lights.sky.groundColor).multiplyScalar(lights.sky.intensity * 0.8);
  }
  passLight();

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(ground, shade),
    groundReach: 200,
    // Moves the leaves and the mist and follows the weather's light. `weather`
    // is weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      water.follow(group.parent);
      passLight();
      let now = seconds;
      if (isStill) {
        now = 0;
      }
      let rain = 0;
      let gust = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      shared.bayWind.value.setRGB(now, gust, rain);
      shared.airTime.value = now;
    },
    // Thins the plants and drops the mirror on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      water.dropMirror();
      for (const plants of [grass, ferns]) {
        plants.count = Math.ceil(plants.count * 0.25);
      }
      shards.count = Math.ceil(shards.count * 0.2);
      // Every second leaf goes; each is a card of two triangles.
      group.traverse(function thin(object) {
        if (object.name === "around-leaves" && object.geometry.userData.isThin !== true) {
          object.geometry.userData.isThin = true;
          const kept = Array.from(object.geometry.getIndex().array).filter((corner, place) => {
            return Math.floor(place / 6) % 2 === 0;
          });
          object.geometry.setIndex(kept);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      water.dispose();
      for (const picture of [pictures.rock, pictures.mud, pictures.bark, pictures.leaves, pictures.plates, pictures.blades, shared.groundLight.value, shared.cornerNumbers.value]) {
        picture.dispose();
      }
      disposeAround(group);
    },
  };
}

