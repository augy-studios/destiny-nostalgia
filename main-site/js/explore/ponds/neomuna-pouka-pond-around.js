// Explore: the Hall of Heroes in Neomuna, all round the Pouka Pond, as it is in the
// game: the pond is one end of one big indoor hall.
//
// Behind the pond's seat lies a round wooden floor with a tree in a black pot. On the
// right an eight-sided doorway leads to the huge memorial room, on the left a teal
// passage leads out to a landing deck. Behind the ring are a round nook with an orange
// ring lamp and a warm lounge. Daylight falls through a long skylight in the roof, and
// over that stand the towers of Neomuna under Neptune's sky.
//
//   neomuna-pouka-pond-around-plan.js      where everything stands
//   neomuna-pouka-pond-around-shapes.js    the tools for solid pieces
//   neomuna-pouka-pond-around-look.js      pictures, light and materials
//   neomuna-pouka-pond-around-hall.js      floor, walls, ceiling, doorway
//   neomuna-pouka-pond-around-corners.js   the nook and the lounge
//   neomuna-pouka-pond-around-beyond.js    the memorial room and the passage
//   neomuna-pouka-pond-around-plants.js    the pot's tree and the beds
//   neomuna-pouka-pond-around-outside.js   roofs, deck, city and sky
//   neomuna-pouka-pond-around-ground.js    what an orb can rest on
//
// It is indoors, so no weather comes in.

import { edgePlaces, floorBackAt } from "../../fishing/ponds/neomuna-pouka-pond-rim.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { paintCloudCover } from "./nessus-around-clouds.js";
import { addBeyond } from "./neomuna-pouka-pond-around-beyond.js";
import { addCorners } from "./neomuna-pouka-pond-around-corners.js";
import { makeHallGround } from "./neomuna-pouka-pond-around-ground.js";
import { addHall } from "./neomuna-pouka-pond-around-hall.js";
import { makeHallMaterial, makeVeilMaterial, makeVeils } from "./neomuna-pouka-pond-around-look.js";
import { addOutside, makeSkyMaterial } from "./neomuna-pouka-pond-around-outside.js";
import { makePlants } from "./neomuna-pouka-pond-around-plants.js";
import { HALL } from "./neomuna-pouka-pond-around-plan.js";
import { makeWorks } from "./neomuna-pouka-pond-around-shapes.js";

const SEED = 7741;
// The haze that Neomuna's towers rise out of lies this far below the hall.
export const MIST_SEA = { level: 104, halfWidth: 90, halfDepth: 74, middleZ: 4, white: "#b9c0e8", gap: "#9ca4d2", paintClouds: paintCloudCover };
// The colour of the air between the towers, far bluer than the haze in the hall.
const EVENING_AIR = "#6f76a0";
// The pond's water reaches no further than its own basin.
const BASIN = { halfWidth: 15.2, farZ: -27.1, nearZ: -4.6 };

// Where the pond's painted side walls end and the solid ones begin (z).
const PAINTED_WALL = { left: -16.1, right: -16.8 };

// The mesh of the pond with this name, or null.
function partOf(pond, name) {
  let found = null;
  pond.group.traverse((object) => {
    if (object.isMesh === true && object.name === name) {
      found = object;
    }
  });
  return found;
}

// Cuts the painted side walls off where the solid ones start: else their painted slot
// would show inside the real one. They are single sheets from the back wall forward.
function trimSideWalls(THREE, pond) {
  const box = new THREE.Box3();
  pond.group.traverse((object) => {
    if (object.isMesh !== true || object.geometry.getAttribute("position").count !== 4) {
      return;
    }
    box.setFromObject(object);
    const isSideWall = Math.abs(Math.abs(box.min.x) - 16) < 0.01 && box.max.x - box.min.x < 0.01 && box.max.z - box.min.z > 20;
    if (!isSideWall) {
      return;
    }
    let nearest = PAINTED_WALL.right;
    if (box.min.x < 0) {
      nearest = PAINTED_WALL.left;
    }
    const positions = object.geometry.getAttribute("position");
    const spots = object.geometry.getAttribute("uv");
    const share = (nearest - box.min.z) / (box.max.z - box.min.z);
    for (let index = 0; index < 4; index += 1) {
      if (positions.getZ(index) > nearest) {
        positions.setZ(index, nearest);
        spots.setX(index, spots.getX(index) * share);
      }
    }
    positions.needsUpdate = true;
    spots.needsUpdate = true;
    object.geometry.computeBoundingSphere();
  });
}

// Pushes back whatever of the pond's stone and plants would stick out of the hall's side
// walls: seen from the shore that never showed, from outside it would.
function keepInHall(pond) {
  for (const name of ["stone", "garden"]) {
    const mesh = partOf(pond, name);
    if (mesh === null) {
      continue;
    }
    const positions = mesh.geometry.getAttribute("position");
    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      if (Math.abs(x) > HALL.sideX + 0.1 && positions.getY(index) > 0.4) {
        positions.setX(index, Math.sign(x) * (HALL.sideX + 0.1));
      }
    }
    positions.needsUpdate = true;
  }
}

// Puts away what was only painted and now stands there as a solid thing: the strip of
// floor behind the rim, and the dark hills at the foot of the panel.
function putAwayPaintings(THREE, pond) {
  const floor = partOf(pond, "near-floor");
  if (floor !== null) {
    floor.visible = false;
  }
  const box = new THREE.Box3();
  pond.group.traverse((object) => {
    if (object.isMesh !== true || object.renderOrder !== 0.7) {
      return;
    }
    box.setFromObject(object);
    if (box.max.y < 5 && box.max.z - box.min.z < 0.1) {
      object.visible = false;
    }
  });
}

// Draws the pond's water in to its basin: it is made for a lake, and would else lie under
// the whole hall and out over the city. It is made anew when the quality changes.
function keepWaterIn(scene) {
  if (scene === null) {
    return;
  }
  const mesh = scene.getObjectByName("water-surface");
  if (mesh === undefined || mesh.geometry.userData.isKeptIn === true) {
    return;
  }
  const positions = mesh.geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index) + mesh.position.x;
    const z = positions.getZ(index) + mesh.position.z;
    positions.setX(index, Math.max(-BASIN.halfWidth, Math.min(BASIN.halfWidth, x)) - mesh.position.x);
    positions.setZ(index, Math.max(BASIN.farZ, Math.min(BASIN.nearZ, z)) - mesh.position.z);
  }
  positions.needsUpdate = true;
  mesh.geometry.userData.isKeptIn = true;
}

// Builds the hall and its surroundings (see KIT.md for `options` and what comes back).
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  const detail = countFor(quality, 2, 1, 0);
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  let isStill = options.isMotionReduced === true;
  const group = new THREE.Group();
  group.name = "around-neomuna-pouka-pond";
  const time = { value: 0 };

  putAwayPaintings(THREE, pond);
  trimSideWalls(THREE, pond);
  keepInHall(pond);
  const look = await makeHallMaterial(THREE, random, quality, breathe);
  look.material.userData.surfaces = look.textures;
  onProgress(0.25);
  const works = makeWorks(THREE, random, detail);
  const veils = makeVeils(THREE);
  const edge = edgePlaces(THREE, 400);
  await addHall(works, (x) => { return floorBackAt(edge, x); }, breathe);
  onProgress(0.4);
  await addCorners(works, breathe);
  await addBeyond(works, veils, breathe);
  onProgress(0.6);
  await addOutside(works, veils, breathe);
  onProgress(0.75);
  for (const mesh of works.build(look.material)) {
    group.add(mesh);
  }
  await breathe();
  group.add(veils.build(makeVeilMaterial(THREE, time), "hall-veils"));
  const garden = partOf(pond, "garden");
  const kept = [];
  if (garden !== null) {
    kept.push(garden.material);
    for (const mesh of makePlants(THREE, random, detail, garden.material)) {
      group.add(mesh);
    }
  }
  await breathe();

  // Neptune's sky takes the place of the pond's plain haze.
  const oldSky = pond.sky.mesh.material;
  const newSky = makeSkyMaterial(THREE, time);
  pond.sky.mesh.material = newSky;
  onProgress(1);

  return {
    group,
    sheets: [],
    groundAt: makeHallGround(edge),
    // From the map's centre to the furthest corner that can be stood on.
    groundReach: 110,
    // Moves the falls, the pools and the sky. There is no weather in here.
    update(seconds) {
      keepWaterIn(group.parent);
      pond.fog.color.set(EVENING_AIR);
      look.follow(pond.fog);
      time.value = seconds;
      if (isStill) {
        time.value = 0;
      }
    },
    // Everything is one mesh for each room, so there is nothing to thin out.
    setQuality() {},
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      pond.sky.mesh.material = oldSky;
      newSky.dispose();
      disposeAround(group, kept);
    },
  };
}
