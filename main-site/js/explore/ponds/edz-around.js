// Explore: what lies round The Outskirts' lake where Fishing never looked.
//
// It follows the game's own Trostland. On the right stands the hotel with its
// name on the roof, and past it the dam with its falls, the torn-open round
// hall and the blue-green water below. On the left the pine forest falls away
// into the mist. Behind the start lie the town's roofs and, to the left of
// them, the square with the round fountain and three stone figures. Snowy
// mountains close the view all round. The gorge, the cliff and the knob are
// smaller than in the game, and nearer.
//
//   edz-around-ground.js   the lie of the land, the mountains, still water
//   edz-around-town.js     where the houses stand, the hotel
//   edz-around-houses.js   how a house is built
//   edz-around-backs.js    the far sides of the church and the flats
//   edz-around-square.js   the fountain, the figures, the terrace
//   edz-around-dam.js      the dam
//   edz-around-plants.js   woods, grass and ivy
//   edz-around-look.js     what it is all painted with
//   edz-around-build.js    walls and roofs to one mesh
//   edz-around-save.js     leaves out what is too far off to be seen

import { countFor } from "../../fishing/scene-parts.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { createTextureKit } from "../../fishing/textures.js";
import { contentQualityFor, disposeAround, findGround, findSheets, makeGroundAt, makeLand, makePacer, settleOnSunkEdge, showBothSides, sinkAtEdge } from "./around-kit.js";
import { addChurchBacks } from "./edz-around-backs.js";
import { makeBuilder } from "./edz-around-build.js";
import { addDam, makeFalls } from "./edz-around-dam.js";
import { BASIN, DAM, FOREST_TRACK, RESERVOIR, SEED, STREETS, basinShare, floorTint, landHeight, landTint, makeMountains, makeOuterLand, makePools, makeRockyMaterial, readHillTop } from "./edz-around-ground.js";
import { makeTownMaterial, paintSurfaces } from "./edz-around-look.js";
import { addPlants } from "./edz-around-plants.js";
import { createSavings } from "./edz-around-save.js";
import { FOUNTAIN_WATER, addCobbles, addRoadSlabs, addSquare, addStreet, addTownFloor, squarePlace } from "./edz-around-square.js";
import { addCrowd, addDeadTrunks, addFarTown, addHotel, addHouseBacks, addLooseStones, addLowWall, addRuins, addShoreRocks, addTown, darkenTown } from "./edz-around-town.js";

// Low brick walls between the lake and the town.
const LOW_WALLS = [
  [[1, 11], [4.4, 20], [5, 24]],
  [[11.4, 12], [13.4, 19], [27, 17.4]],
  [[-4, 20], [-16, 21.5], [-24, 26]],
  [[34, 17], [46, 9.6]],
  [[60, -6], [60.4, 4]],
];

// True for the lightning round the Shard's torn tip (edz-backdrop.js).
function isShardBolt(mesh, box) {
  return box.max.z < -205 && mesh.material.isMeshBasicMaterial === true && mesh.material.transparent && mesh.material.vertexColors;
}

// True for the painted sheets behind the lake: the two ridges and what hangs
// in the sky over them, all of them made to be seen from the start only. The
// lightning isn't one of them: it comes and goes with the Shard. Neither is the
// Shard: it has depth, and stays when somebody flies all the way up to it.
function isBackdropSheet(mesh, box) {
  return box.max.z < -205 && !isShardBolt(mesh, box) && !isShardPart(box);
}

// True for the Shard's shell and the dim body behind it, by where they hang.
function isShardPart(box) {
  return box.max.z < -205 && box.max.y > 100 && box.max.x < 60;
}

// Finds the Shard's shell and its lightning: { shell, bolts }. The shell is null
// when it isn't there.
function findShard(THREE, pond) {
  const found = { shell: null, bolts: [] };
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true || Array.isArray(object.material)) {
      return;
    }
    const box = new THREE.Box3().setFromObject(object);
    if (isShardBolt(object, box)) {
      found.bolts.push(object);
    } else if (box.max.z < -205 && box.max.y > 100 && !object.material.transparent) {
      found.shell = object;
    }
  });
  return found;
}

// Folds away the two painted ridges behind the old hill: real mountains stand
// there now, and from the side the ridges were flat boards.
function hideOldRidges(THREE, pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true) {
      return;
    }
    const box = new THREE.Box3().setFromObject(object);
    if (box.max.z < -205 && box.max.x - box.min.x > 520 && box.max.y < 90) {
      object.scale.setScalar(0);
      object.updateMatrixWorld();
    }
  });
}

// The old ground was a meadow wherever nobody could see it from the shore. In the
// game that is forest floor and rubble: brown and dark. What one sees from the
// start keeps a little more of its green.
function darkenOldGround(pond) {
  const ground = findGround(pond);
  if (ground === null) {
    return;
  }
  const places = ground.geometry.getAttribute("position");
  const colours = ground.geometry.getAttribute("color");
  for (let index = 0; index < places.count; index += 1) {
    const pointX = places.getX(index);
    const pointZ = places.getZ(index);
    // How far past the edge of the start's view this is, in metres.
    const aside = Math.abs(pointX) - (6 - pointZ) * 1.15;
    const share = Math.max(0.72, smoothStep(0, 16, aside), smoothStep(-82, -96, pointZ)) * smoothStep(4, 14, pond.shoreDistance(pointX, pointZ));
    if (share <= 0) {
      continue;
    }
    const tint = floorTint(pointX, pointZ);
    colours.setXYZ(index, colours.getX(index) * (1 + (tint[0] - 1) * share), colours.getY(index) * (1 + (tint[1] - 1) * share), colours.getZ(index) * (1 + (tint[2] - 1) * share));
  }
  colours.needsUpdate = true;
}

// The still water past the lake: under the dam, behind it, and in the fountain.
function poolRows(quality) {
  const steps = countFor(quality, 48, 36, 20);
  return [
    { x: BASIN.x, z: BASIN.z, height: BASIN.height, radiusX: BASIN.radiusX * 1.3, radiusZ: BASIN.radiusZ * 1.25, colour: "#1f7488", steps },
    { x: DAM.x + 38, z: -4, height: RESERVOIR.height, radiusX: 40, radiusZ: 60, colour: "#3d6f8c", steps },
    Object.assign({}, FOUNTAIN_WATER, { steps }),
  ];
}

// Lays the streets, the square's paving and the loose slabs of the old road.
function addPaving(builder, random, quality, heightAt) {
  const step = countFor(quality, 2.2, 3.4, 6);
  for (const street of STREETS) {
    // The forest track is bare earth, which the ground itself shows.
    if (street !== FOREST_TRACK) {
      addStreet(builder, street, 3.1, heightAt, step);
    }
  }
  addTownFloor(builder, heightAt, quality);
  addCobbles(builder, heightAt, quality);
  const spots = [];
  const onSquare = countFor(quality, 54, 12, 6);
  for (let index = 0; index < onSquare; index += 1) {
    // Mostly small ones, in groups, as if one big slab had broken up.
    const angle = 0.4 + (Math.floor(index / 3) / Math.ceil(onSquare / 3)) * Math.PI * 2;
    const [pointX, pointZ] = squarePlace(angle + (random() - 0.5) * 0.2, 13 + ((index * 7) % 11) + random() * 2);
    spots.push([pointX, pointZ, 0.45 + random() * random() * 2]);
  }
  if (quality === "low") {
    addRoadSlabs(builder, random, heightAt, spots);
    return;
  }
  for (const spot of [[8.6, 25, 1.6], [10.6, 36, 1.9], [11.4, 52, 1.7], [12, 74, 1.8], [36, 18.6, 1.6], [54.6, -9, 1.8], [54.2, -38, 1.9], [44, 65.6, 1.8], [-8, 62, 1.7]]) {
    spots.push(spot);
  }
  addRoadSlabs(builder, random, heightAt, spots);
}

// Builds the scenery round The Outskirts. `options`: { pond (from buildPond),
// quality, isMotionReduced, random (seeded), rest (async, a break for the
// page), onProgress(share) }. Returns { group, sheets, groundAt, groundReach,
// update(seconds, weather), setQuality(quality), dispose() }, as SPEC.md
// section 9 wants it. Add the group to the scene, not to the pond's own group.
export async function buildAround(THREE, options) {
  const { pond, random, rest } = options;
  const quality = contentQualityFor(options.quality);
  let onProgress = function ignore() {};
  if (options.onProgress !== undefined) {
    onProgress = options.onProgress;
  }
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(rest);
  const group = new THREE.Group();
  group.name = "around-edz";
  const wetness = { value: 0 };
  const time = { value: 0 };
  const sway = makeSwayUniforms();

  // What is there already: its edge, its one-sided walls, its flat sheets.
  settleOnSunkEdge(THREE, pond);
  const sheets = findSheets(THREE, pond, "edz-sheet", isBackdropSheet);
  const shard = findShard(THREE, pond);
  showBothSides(THREE, pond, function isTown(mesh) {
    if (mesh.geometry.boundingBox === null) {
      mesh.geometry.computeBoundingBox();
    }
    const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    return mesh.isInstancedMesh !== true && box.max.z < -40 && box.min.z > -130 && box.max.x - box.min.x < 220;
  });
  hideOldRidges(THREE, pond);
  darkenOldGround(pond);
  await breathe();
  onProgress(0.08);

  const land = await makeLand(THREE, { pond, quality, seed: SEED, blend: 4, heightAt: landHeight, tintAt: landTint, breathe });
  group.add(land.mesh);
  const outer = await makeOuterLand(THREE, { pond, inner: land, material: makeRockyMaterial(land.mesh.material), quality, breathe });
  outer.mesh.receiveShadow = false;
  group.add(outer.mesh);
  onProgress(0.25);

  // The height of whatever land is on top at a place.
  function ground(pointX, pointZ) {
    let height = -4;
    if (land.isInside(pointX, pointZ)) {
      height = land.heightAt(pointX, pointZ);
    } else if (pointZ < 3 && pointZ > -200 && Math.abs(pointX) < 130) {
      height = sinkAtEdge(pointX, pointZ, pond.heightAt(pointX, pointZ));
    }
    const further = outer.heightAt(pointX, pointZ);
    if (further !== null && further > height) {
      height = further;
    }
    return height;
  }
  // Puts shade on whatever land is there.
  function darken(pointX, pointZ, radius, strength) {
    if (land.isInside(pointX, pointZ)) {
      land.darken(pointX, pointZ, radius, strength);
    }
    outer.darken(pointX, pointZ, radius, strength);
  }

  const mountains = makeMountains(THREE, quality, wetness);
  group.add(mountains);
  await breathe();
  const surfaces = await paintSurfaces(THREE, quality, random, breathe);
  onProgress(0.45);

  // Everything built. On low it all goes into one draw call.
  const townMaterial = makeTownMaterial(THREE, { surfaces, quality, wetness });
  const builder = makeBuilder(quality !== "high");
  const level = countFor(quality, 2, 1, 0);
  // Closes the pieces drawn so far into one mesh.
  function finishPart(name, castsShadow) {
    if (quality === "low" && name !== "around-town") {
      return;
    }
    const mesh = builder.build(THREE, townMaterial, name);
    mesh.castShadow = castsShadow && quality !== "low";
    group.add(mesh);
  }
  addDam(builder, random, quality);
  await breathe();
  addShoreRocks(builder, random, ground, BASIN, countFor(quality, 40, 22, 5));
  await addFarTown(builder, random, ground, breathe, level);
  await addCrowd(builder, random, level, ground, breathe);
  finishPart("around-far", false);
  onProgress(0.58);
  await addHotel(builder, random, level, ground, breathe);
  finishPart("around-hotel", false);
  onProgress(0.66);
  addPaving(builder, random, quality, ground);
  await breathe();
  addSquare(builder, random, quality, ground);
  await breathe();
  finishPart("around-square", false);
  if (quality !== "low") {
    for (const path of LOW_WALLS) {
      addLowWall(builder, random, path, ground, countFor(quality, 2.4, 4.2, 6));
    }
  }
  addRuins(builder, random, ground, countFor(quality, 60, 10, 0));
  await addTown(builder, random, level, ground, breathe);
  if (quality === "high") {
    // Two halves, so that only the one before the eye is drawn.
    finishPart("around-town", true);
  }
  addHouseBacks(builder, random, pond);
  addChurchBacks(builder, random, pond, level);
  addLooseStones(builder, random, ground, countFor(quality, 150, 32, 0));
  addDeadTrunks(builder, random, ground, countFor(quality, 40, 8, 0));
  let lastPart = "around-town";
  if (quality === "high") {
    lastPart = "around-old-town";
  }
  finishPart(lastPart, true);
  darkenTown(land);
  await breathe();
  onProgress(0.8);

  const pools = makePools(THREE, poolRows(quality), time, wetness);
  group.add(pools);
  group.add(makeFalls(THREE, time, wetness, quality));
  const kit = createTextureKit(THREE, options.quality, 4);
  const tufts = await addPlants(THREE, { group, random, quality, pond, land, ground, darken, sway, rain: wetness, kit, breathe });
  land.finish();
  outer.finish();
  const savings = createSavings(THREE, { pond, group, land: land.mesh, tufts, quality });
  onProgress(1);

  // Still water one can glide over.
  function poolTop(pointX, pointZ) {
    if (pointX < DAM.x - 6 && basinShare(pointX, pointZ) < 1.15) {
      return BASIN.height;
    }
    if (pointX > DAM.x + 6 && Math.hypot(pointX - DAM.x - 62, pointZ + 2) < 60) {
      return RESERVOIR.height;
    }
    return null;
  }

  // The green hill behind the church is a shell of its own over the ground.
  const hillTop = readHillTop(THREE, pond);
  let hasMatchedEdge = false;
  return {
    group,
    sheets,
    groundAt: makeGroundAt(pond, land, [outer.heightAt, poolTop, hillTop]),
    // From the map's centre to the furthest corner of the land.
    groundReach: 390,
    // Moves the leaves and the water and wets the walls. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      if (!hasMatchedEdge) {
        // By now whoever owns the pond has sunk its old border.
        hasMatchedEdge = true;
        land.matchEdge();
      }
      // The pond has just picked the bolts that strike. None do without a Shard.
      if (shard.shell !== null && !shard.shell.visible) {
        for (const bolt of shard.bolts) {
          bolt.visible = false;
        }
      }
      sway.swayTime.value = seconds;
      time.value = seconds % 3600;
      if (isStill) {
        sway.swayTime.value = 0;
        time.value = 0;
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
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
      savings.update();
    },
    // Thins the grass and the far woods out on a device that turns out to be
    // slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      savings.thinOut();
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      disposeAround(group, [land.mesh.material]);
      kit.dispose();
    },
  };
}
