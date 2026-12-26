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
//   edz-around-plan.js     where the square and the west lie, in numbers
//   edz-around-square.js   the fountain, the figures, the cobbles
//   edz-around-crescent.js the curved row of houses with its torn end
//   edz-around-arcade.js   the building with the arches under its bank
//   edz-around-street.js   the street from the lake to the square
//   edz-around-west.js     the old road, the stream, the bridge
//   edz-around-ruin.js     the house torn open over the road
//   edz-around-wrecks.js   lorries, buses and cars
//   edz-around-trees.js    the firs and the bare pines
//   edz-around-air.js      the pale sky and the haze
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
import { makeAir } from "./edz-around-air.js";
import { addArcade, bankPatches, bankTint } from "./edz-around-arcade.js";
import { addChurchBacks } from "./edz-around-backs.js";
import { makeBuilder } from "./edz-around-build.js";
import { addCrescent } from "./edz-around-crescent.js";
import { addDam, makeFalls } from "./edz-around-dam.js";
import { BASIN, DAM, FOREST_TRACK, RESERVOIR, SEED, STREETS, bankSurface, basinShare, fineWestHeight, floorTint, growOverRock, landHeight, landTint, makeFineLand, makeMountains, makeOuterLand, makePools, makeRockyMaterial, readHillTop } from "./edz-around-ground.js";
import { makeTownMaterial, paintSurfaces } from "./edz-around-look.js";
import { addPlants } from "./edz-around-plants.js";
import { ARCADE, STREAM_HEIGHT, WEST, insideWest, isInHalls, streamTop, westTint, westWaterDistance } from "./edz-around-plan.js";
import { addRuin, ruinTop } from "./edz-around-ruin.js";
import { createSavings } from "./edz-around-save.js";
import { addCobbles, addRoadSlabs, addSquare, addStreet, addTownFloor, fountainTop, squarePlace } from "./edz-around-square.js";
import { addStreetScene } from "./edz-around-street.js";
import { addCrowd, addDeadTrunks, addFarTown, addHotel, addHouseBacks, addLooseStones, addLowWall, addRuins, addShoreRocks, addTown, darkenTown } from "./edz-around-town.js";
import { addWest, bridgeTop } from "./edz-around-west.js";

// Low brick walls between the lake and the town.
const LOW_WALLS = [
  [[1, 11], [4.4, 20], [5, 24]],
  [[11.4, 12], [13.4, 19], [27, 17.4]],
  [[-4, 20], [-9, 20.6]],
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

// The still water past the lake: under the dam, behind it, and in the stream.
function poolRows(quality) {
  const steps = countFor(quality, 48, 36, 20);
  return [
    { x: BASIN.x, z: BASIN.z, height: BASIN.height, radiusX: BASIN.radiusX * 1.3, radiusZ: BASIN.radiusZ * 1.25, colour: "#1f7488", steps },
    { x: DAM.x + 38, z: -4, height: RESERVOIR.height, radiusX: 40, radiusZ: 60, colour: "#3d6f8c", steps },
    {
      left: -196, right: -84, far: 82, near: 218, cell: countFor(quality, 3, 4, 6.4), height: STREAM_HEIGHT, colour: "#34594c",
      isWet(pointX, pointZ) {
        return westWaterDistance(pointX, pointZ) < countFor(quality, 3, 4, 6);
      },
    },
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
  const onSquare = countFor(quality, 24, 8, 3);
  for (let index = 0; index < onSquare; index += 1) {
    // Mostly small ones, in groups, as if one big slab had broken up.
    const angle = 0.4 + (Math.floor(index / 3) / Math.ceil(onSquare / 3)) * Math.PI * 2;
    const [pointX, pointZ] = squarePlace(angle + (random() - 0.5) * 0.2, 18.6 + ((index * 7) % 6) + random() * 2);
    spots.push([pointX, pointZ, 0.45 + random() * random() * 2]);
  }
  if (quality === "low") {
    addRoadSlabs(builder, random, heightAt, spots);
    return;
  }
  for (const spot of [[8.6, 25, 1.6], [12, 74, 1.8], [36, 18.6, 1.6], [54.6, -9, 1.8], [54.2, -38, 1.9], [44, 65.6, 1.8], [-8, 62, 1.7]]) {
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

  // The west has a finer mesh of its own, and so has the bank over the halls.
  const west = await addFineWest();
  group.add(west.mesh);
  for (const patch of bankPatches(countFor(quality, 1.3, 2, 3.4))) {
    const bank = await makeFineLand(THREE, Object.assign(patch, {
      heightAt(pointX, pointZ) {
        const top = bankSurface(pointX, pointZ);
        if (top === null) {
          return -2;
        }
        return top;
      },
      tintAt: bankTint, material: land.mesh.material, name: "around-bank", breathe,
    }));
    // Grass covers its steep sides, not the ground's own rock.
    growOverRock(bank.mesh.geometry);
    bank.mesh.castShadow = quality === "high";
    group.add(bank.mesh);
  }

  // Lays the fine land of the west and gives it with the height it is drawn at.
  async function addFineWest() {
    const cell = countFor(quality, 1.7, 2.8, 5);
    const columns = Math.round((WEST.right - WEST.left) / cell);
    const rows = Math.round((WEST.near - WEST.far) / cell);
    const wide = (WEST.right - WEST.left) / columns;
    const deep = (WEST.near - WEST.far) / rows;
    const fine = await makeFineLand(THREE, {
      columns, rows, heightAt: fineWestHeight, tintAt: westTint, material: makeRockyMaterial(land.mesh.material), name: "around-west-land", breathe,
      placeAt(column, row) {
        return [WEST.left + column * wide, WEST.far + row * deep];
      },
    });
    const places = fine.mesh.geometry.getAttribute("position").array;
    // The height of the triangle drawn at a place, or null beside the mesh.
    fine.heightAt = function heightAt(pointX, pointZ) {
      if (insideWest(pointX, pointZ) <= 0.01) {
        return null;
      }
      const across = (pointX - WEST.left) / wide;
      const back = (pointZ - WEST.far) / deep;
      const column = Math.floor(across);
      const row = Math.floor(back);
      const first = row * (columns + 1) + column;
      const second = first + columns + 1;
      const shareX = across - column;
      const shareZ = back - row;
      if (shareX + shareZ <= 1) {
        return places[first * 3 + 1] + (places[first * 3 + 4] - places[first * 3 + 1]) * shareX + (places[second * 3 + 1] - places[first * 3 + 1]) * shareZ;
      }
      return places[second * 3 + 4] + (places[second * 3 + 1] - places[second * 3 + 4]) * (1 - shareX) + (places[first * 3 + 4] - places[second * 3 + 4]) * (1 - shareZ);
    };
    return fine;
  }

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
    const western = west.heightAt(pointX, pointZ);
    if (western !== null && western > height) {
      height = western;
    }
    return height;
  }
  // Puts shade on whatever land is there.
  function darken(pointX, pointZ, radius, strength) {
    if (land.isInside(pointX, pointZ)) {
      land.darken(pointX, pointZ, radius, strength);
    }
    outer.darken(pointX, pointZ, radius, strength);
    if (insideWest(pointX, pointZ) > -radius) {
      west.darken(pointX, pointZ, radius, strength);
    }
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
    // Low draws what is east of the crescent at once, and the west by itself.
    if (quality === "low" && name !== "around-town" && name !== "around-west") {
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
  addArcade(builder, random, level);
  await breathe();
  finishPart("around-square", true);
  await addCrescent(builder, random, level, breathe);
  finishPart("around-crescent", true);
  if (quality !== "low") {
    for (const path of LOW_WALLS) {
      addLowWall(builder, random, path, ground, countFor(quality, 2.4, 4.2, 6));
    }
  }
  addRuins(builder, random, ground, countFor(quality, 60, 10, 0));
  await addTown(builder, random, level, ground, breathe);
  addStreetScene(builder, random, level, ground);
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
  await addWest(builder, random, level, ground, breathe);
  addRuin(builder, random, level, ground);
  finishPart("around-west", true);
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
  west.mesh.geometry.getAttribute("color").needsUpdate = true;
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
    return streamTop(pointX, pointZ);
  }

  // How high whoever asks is, for floors that lie over one another.
  let askedFrom = 0;
  // The bank over the halls, for those above it; their floor for those inside.
  function hallOrBank(pointX, pointZ) {
    const top = bankSurface(pointX, pointZ);
    if (askedFrom < ARCADE.floor + ARCADE.height + 0.2 && isInHalls(pointX, pointZ)) {
      return ARCADE.floor;
    }
    return top;
  }
  // The bridges, the planks and the floors in the west.
  function westernFloors(pointX, pointZ) {
    if (pointX > -70) {
      return null;
    }
    const bridge = bridgeTop(pointX, pointZ, askedFrom, ground);
    if (bridge !== null) {
      return bridge;
    }
    return ruinTop(pointX, pointZ, askedFrom);
  }

  // The green hill behind the church is a shell of its own over the ground.
  const hillTop = readHillTop(THREE, pond);
  const standingOn = makeGroundAt(pond, land, [outer.heightAt, west.heightAt, poolTop, hillTop, fountainTop, hallOrBank, westernFloors]);
  const air = makeAir(THREE, pond);
  // The lake's flat mist reaches as far as the stream, where it would lie in the
  // air as bands with an edge: here it stays over the lake.
  pond.group.traverse(function shorten(object) {
    if (object.isMesh === true && object.renderOrder === 2 && object.rotation.x === -Math.PI / 2 && object.material.vertexColors === true) {
      object.geometry.computeBoundingBox();
      object.scale.x = Math.min(1, 120 / (object.geometry.boundingBox.max.x - object.geometry.boundingBox.min.x));
    }
  });
  // Further out the map lies in a sea of mist whose banks lap over the edge of the
  // land. This land goes on much further than the lake's own, so they stand back.
  let hasSea = false;
  function pushSeaBack() {
    if (hasSea || group.parent === null) {
      return;
    }
    const sea = group.parent.getObjectByName("mist-sea");
    if (sea === undefined) {
      return;
    }
    hasSea = true;
    for (const bank of sea.children) {
      if (bank.name === "mist-bank") {
        bank.scale.set(2.5, 1, 1.95);
        bank.position.z = 55;
      }
    }
  }
  let hasMatchedEdge = false;
  return {
    group,
    sheets,
    groundAt(pointX, pointZ, nearY) {
      askedFrom = 1000;
      if (Number.isFinite(nearY)) {
        askedFrom = nearY;
      }
      return standingOn(pointX, pointZ);
    },
    // From the map's centre to the furthest corner of the land.
    groundReach: 470,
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
      pushSeaBack();
      air.update(weather);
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
