// Explore: the whole of the Farm round its jetty, as it is in the game: the
// farmhouse with the radar's ball on its roof, its porch and garage, the rusty
// barn with the blue banner and the ship inside, the sunken garden with its
// fountain, the trader's shack with the water wheel, the ruined silos, the bridge,
// the field with its goals, the wind turbines behind it, the rock with the tall
// spruces, the headland, and the valley with the Shard under its lid of cloud, all
// on a bright day. The lake lies in front, the peak behind it.
//
//   the-farm-around-look.js      surfaces, plants, the air, the materials
//   the-farm-around-land.js      the lie of the land and its mesh
//   the-farm-around-far.js       sky, mountains, the Shard, the lake
//   the-farm-around-rock.js      the cliff, ledges and boulders
//   the-farm-around-trees.js     everything that grows
//   the-farm-around-parts.js     crates, plates, ivy cards and other small tools
//   the-farm-around-house.js     the farmhouse, its garage and the cables
//   the-farm-around-porch.js     the lake porch and the annex
//   the-farm-around-barn.js      the barn from outside, workshop and tanks
//   the-farm-around-badge.js     the badge on its banner, with the three classes' signs
//   the-farm-around-hangar.js    the ship and all else in the barn
//   the-farm-around-garden.js    the sunken garden with the fountain
//   the-farm-around-shack.js     the shack, the water wheel, the silos
//   the-farm-around-field.js     bridge, camp, goals, hovering ship, fence
//   the-farm-around-shore.js     rock, cage, deck and plates on the lawn
//   the-farm-around-yard.js      tractor, tents, poles, chickens
//   the-farm-around-turbines.js  the wind turbines
//
// The pond's own sky and mountains are pictures that are only right from the
// jetty and only stand in front of it, so they are put away here, and a sky and
// mountains that go all the way round take their place.

import { seededRandom } from "../../fishing/fish-models.js";
import { countFor } from "../../fishing/scene-parts.js";
import { makeSwayUniforms } from "../../fishing/scene-plants.js";
import { makeDay } from "../../fishing/scene-paintings.js";
import { createTextureKit } from "../../fishing/textures.js";
import { isOnJetty, jettyHeightAt } from "../../fishing/ponds/the-farm-jetty.js";
import { contentQualityFor, disposeAround, distanceToPath, makePacer, makePile } from "./around-kit.js";
import { paintBadge } from "./the-farm-around-badge.js";
import { addBarn } from "./the-farm-around-barn.js";
import { addFieldThings } from "./the-farm-around-field.js";
import { farWater, makeLake, makeMountains, makeSkyBall, makeUnderside } from "./the-farm-around-far.js";
import { FOUNTAIN, addGarden } from "./the-farm-around-garden.js";
import { addCables, addHouse } from "./the-farm-around-house.js";
import { addFarTufts, makeMeadow } from "./the-farm-around-grass.js";
import { DITCH, DITCH_HALF, DITCH_WATER, makeLand } from "./the-farm-around-land.js";
import { BARN, HOUSE, airCode, makeFarmMaterial, makePlantMaterial, paintCloudCover, paintPlants, paintSurfaces } from "./the-farm-around-look.js";
import { makeCards } from "./the-farm-around-parts.js";
import { addPorch } from "./the-farm-around-porch.js";
import { makeRegions, restSmallThings, restWater } from "./the-farm-around-regions.js";
import { addCliff, addRocks } from "./the-farm-around-rock.js";
import { SHACK, addShackAndSilos } from "./the-farm-around-shack.js";
import { addShoreRock, addShoreThings } from "./the-farm-around-shore.js";
import { addDeadPoles, addPlants, isBuiltOn } from "./the-farm-around-trees.js";
import { paintTurf } from "./the-farm-around-turf.js";
import { addTurbines, makeHeads } from "./the-farm-around-turbines.js";
import { addYardThings } from "./the-farm-around-yard.js";

const SEED = 1871;
const EXPOSURE = 1.05;
// The colours of the haze that rain and storms bring, as the pond has them.
const RAIN_HAZE = "#93a0a4";
const STORM_HAZE = "#565f69";

// The land ends in mist, and cloud lies under that.
export const MIST_SEA = { level: 34, halfWidth: 1500, halfDepth: 1500, middleZ: 0, white: "#c3d3d6", gap: "#9fb6bd", paintClouds: paintCloudCover };

// How finely the tops of solid things are kept (metres), and over which box.
const TOP_CELL = 0.5;
const TOP_BOX = { minimumX: -130, maximumX: 120, minimumZ: -52, maximumZ: 175 };
// An orb passes under what is more than this above its middle.
const HEAD_ROOM = 1.1;
const LEVELS = 6;
// What the sun's shadows cover: a square round the yard (metres).
const SHADOWS = { x: -42, z: 34, half: 84, away: 190 };

/* ------------------------------------------------------------------ */
/* What an orb can rest on                                              */
/* ------------------------------------------------------------------ */

// Keeps the tops of solid meshes in a grid: up to LEVELS heights a cell, for
// floors, lofts and roofs above each other.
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
        const fromColumn = Math.max(0, Math.floor((Math.min(firstX, firstX + acrossX, firstX + backX) - TOP_BOX.minimumX) / TOP_CELL));
        const toColumn = Math.min(columns - 1, Math.floor((Math.max(firstX, firstX + acrossX, firstX + backX) - TOP_BOX.minimumX) / TOP_CELL));
        const fromRow = Math.max(0, Math.floor((Math.min(firstZ, firstZ + acrossZ, firstZ + backZ) - TOP_BOX.minimumZ) / TOP_CELL));
        const toRow = Math.min(rows - 1, Math.floor((Math.max(firstZ, firstZ + acrossZ, firstZ + backZ) - TOP_BOX.minimumZ) / TOP_CELL));
        for (let row = fromRow; row <= toRow; row += 1) {
          for (let column = fromColumn; column <= toColumn; column += 1) {
            const pointX = TOP_BOX.minimumX + (column + 0.5) * TOP_CELL - firstX;
            const pointZ = TOP_BOX.minimumZ + (row + 0.5) * TOP_CELL - firstZ;
            const share = (backX * pointZ - backZ * pointX) / up;
            const other = (acrossZ * pointX - acrossX * pointZ) / up;
            if (share >= -0.02 && other >= -0.02 && share + other <= 1.02) {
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
function makeGroundAt(land, tops) {
  const found = { height: 0, kind: "land", still: -0.2 };
  return function groundAt(pointX, pointZ, nearY) {
    const ground = land.heightAt(pointX, pointZ);
    if (ground === null) {
      found.kind = "none";
      found.height = -100;
      return found;
    }
    found.kind = "land";
    found.height = ground;
    found.still = -0.2;
    if (pointZ < 1.4 && pointZ > -9.6 && isOnJetty(pointX, pointZ) && jettyHeightAt(pointX) < nearY + HEAD_ROOM) {
      found.height = Math.max(ground, jettyHeightAt(pointX));
      return found;
    }
    const top = tops.topAt(pointX, pointZ, nearY + HEAD_ROOM);
    if (Math.hypot(pointX - FOUNTAIN.x, pointZ - FOUNTAIN.z) < FOUNTAIN.radius - 0.3) {
      found.height = Math.max(top, FOUNTAIN.water);
      found.still = FOUNTAIN.water;
      return found;
    }
    if (top > ground) {
      found.height = top;
      if (top > -0.2) {
        return found;
      }
    }
    if (ground < -0.14) {
      found.kind = "water";
      found.height = -0.2;
      return found;
    }
    if (ground < DITCH_WATER && pointX < -8 && pointZ > 66 && pointZ < 112 && distanceToPath(DITCH, pointX, pointZ) < DITCH_HALF + 1) {
      found.height = DITCH_WATER;
      found.still = DITCH_WATER;
    }
    return found;
  };
}

/* ------------------------------------------------------------------ */
/* The pond's own things                                                */
/* ------------------------------------------------------------------ */

// Puts away the pond's pictures of sky and mountains, its dome, and its rocks,
// which only have a front; others stand in their place. Returns a function that
// brings them back.
function hidePictures(pond) {
  const hidden = [];
  pond.group.traverse(function look(object) {
    const isPicture = object.isMesh === true && object.name === "" && (object.renderOrder === -19 || object.renderOrder === 1.05);
    if ((isPicture || object.name === "rocks" || object === pond.sky.mesh) && object.visible) {
      hidden.push(object);
    }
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

// Lets the pond's sun throw the shadows of the farmyard too, where there are
// any. Its shadow picture is made finer, as it has more to cover.
function widenShadows(pond) {
  pond.group.traverse(function look(object) {
    if (object.isDirectionalLight === true && object.castShadow) {
      const camera = object.shadow.camera;
      const way = object.position.clone().sub(object.target.position).normalize();
      object.position.copy(way).multiplyScalar(SHADOWS.away);
      object.position.x += SHADOWS.x;
      object.position.z += SHADOWS.z;
      object.target.position.set(SHADOWS.x, 0, SHADOWS.z);
      camera.left = -SHADOWS.half;
      camera.right = SHADOWS.half;
      camera.top = SHADOWS.half;
      camera.bottom = -SHADOWS.half;
      camera.near = 1;
      camera.far = SHADOWS.away * 2;
      camera.updateProjectionMatrix();
      object.shadow.mapSize.set(4096, 4096);
      object.target.updateMatrixWorld();
    }
  });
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
  group.name = "around-the-farm";
  const bringBack = hidePictures(pond);
  widenShadows(pond);

  const surfaces = await paintSurfaces(THREE, quality, random, breathe);
  onProgress(0.2);
  const day = makeDay(THREE, RAIN_HAZE);
  const rainHaze = new THREE.Color(RAIN_HAZE);
  const stormHaze = new THREE.Color(STORM_HAZE);
  const time = { value: 0 };
  const wetness = { value: 0 };
  const air = { code: airCode(EXPOSURE), uniforms: Object.assign({ noiseMap: { value: surfaces.noise }, airTime: time }, day) };

  const painted = await paintTurf(THREE, quality, seededRandom(SEED + 1), breathe);
  const land = await makeLand(THREE, { pond, quality, air, painted, breathe });
  group.add(land.mesh);
  onProgress(0.35);

  // Two materials for all that was built, each with five surfaces.
  const farmLook = makeFarmMaterial(THREE, { surfaces: surfaces.farm, quality, wetness, air, name: "farm" });
  const madeLook = makeFarmMaterial(THREE, { surfaces: surfaces.ground, quality, wetness, air, name: "made" });
  let detail = { thinnest: countFor(quality, 0.03, 0.055, 0), smallest: countFor(quality, 0.12, 0.36, 0) };
  if (quality === "low") {
    detail = { thinnest: 0.08, smallest: 0.8 };
  }
  const tops = makeTops();
  // Puts up what was joined into one mesh, and notes its tops.
  async function putUp(mesh) {
    group.add(mesh);
    await breathe();
    await tops.read(mesh, breathe);
  }

  // The highest thing or ground at a place, for what stands on the rocks.
  function topAt(x, z) {
    return Math.max(land.heightAt(x, z), tops.topAt(x, z, 100));
  }

  // The great cliff throws no shadow of its own: the pictures for the shadows would
  // hold all of it, for a little shade at its foot that the ground is painted with.
  const cliff = makePile(THREE);
  await addCliff(THREE, cliff, { quality, heightAt: land.heightAt, breathe });
  const cliffMesh = cliff.build(madeLook, "around-cliff");
  cliffMesh.castShadow = false;
  await putUp(cliffMesh);
  const rock = makePile(THREE);
  await addRocks(THREE, rock, { quality, random, heightAt: land.heightAt, breathe });
  await putUp(rock.build(madeLook, "around-rock"));
  const shoreRock = makePile(THREE);
  addShoreRock(THREE, shoreRock, { quality, random, heightAt: land.heightAt });
  await putUp(shoreRock.build(madeLook, "around-shore-rock"));
  onProgress(0.5);

  const regions = makeRegions(THREE, detail, quality !== "high");
  const { farm, made } = regions;
  const cards = makeCards(THREE);
  const badge = makeCards(THREE);
  const things = { farm, made, cards, badge, random, quality, heightAt: land.heightAt, ground: land.heightAt(HOUSE.x - 7, HOUSE.z) };
  for (const [region, add] of [["house", addHouse], ["house", addPorch], ["barn", addBarn], ["garden", addGarden], ["garden", addShackAndSilos], ["field", addFieldThings], ["shore", addShoreThings]]) {
    regions.setRegion(region);
    add(THREE, things);
    await breathe();
  }
  const level = countFor(quality, 2, 1, 0);
  regions.setRegion("garden");
  // Thin bundles from the house's frame to the barn's post and to the shack's roof.
  addCables(made, [-34.2, 15.6, 37.4], [BARN.x + 13.2, 14, BARN.z - 8.7], { count: 3, sag: 2.2, pieces: 9 + level * 5, thickness: 0.085, spread: 0.13 });
  addCables(made, [-34.2, 15.2, 37.4], [-42.4, 11, 68], { count: 2 + level, sag: 1.9, pieces: 8 + level * 4, thickness: 0.09, spread: 0.2 });
  regions.setRegion("yard");
  await addYardThings(THREE, { farm, made, random, quality, heightAt: land.heightAt, topAt, breathe });
  regions.setRegion("far");
  addDeadPoles(farm, random, quality, land.heightAt);
  const heads = addTurbines(made, random, quality, land.heightAt);
  const built = farm.buildAll(farmLook, "around-farm").concat(made.buildAll(madeLook, "around-made"));
  for (const { mesh } of built) {
    await putUp(mesh);
  }
  onProgress(0.7);

  const kit = createTextureKit(THREE, quality, countFor(quality, 4, 2, 1));
  const sway = makeSwayUniforms();
  const plantPicture = paintPlants(THREE, quality, kit, random, surfaces.tile);
  const plantLook = makePlantMaterial(THREE, { picture: plantPicture, sway, air });
  kit.dispose();
  await breathe();
  await addPlants(THREE, { group, quality, random, heightAt: land.heightAt, darken: land.darken, material: plantLook, breathe });
  addFarTufts(THREE, { group, quality, random, heightAt: land.heightAt, isBuiltOn, material: plantLook, centre: [HOUSE.x - 18, HOUSE.z + 16] });
  const meadow = makeMeadow(THREE, { quality, heightAt: land.heightAt, isBuiltOn, material: makePlantMaterial(THREE, { picture: plantPicture, sway, air, isMeadow: true }), reach: countFor(quality, 24, 19, 15) });
  group.add(meadow.mesh);
  await breathe();
  for (const [x, z, reach] of [[HOUSE.x + 1, HOUSE.z - 5, 6], [HOUSE.x + 1, HOUSE.z + 4, 6], [SHACK.x, SHACK.z, 4.4], [-30.4, 82, 4], [-34.4, 90.6, 4], [FOUNTAIN.x, FOUNTAIN.z, 4.4], [-50.6, -2, 4]]) {
    land.darken(x, z, reach, 0.4);
  }
  land.finish();
  onProgress(0.85);

  group.add(makeHeads(THREE, { heads, quality, air, time }));
  const cardMesh = cards.build(plantLook);
  cardMesh.castShadow = quality === "high";
  group.add(cardMesh);
  // The banner's badge has a picture of its own, and soft edges.
  const badgeLook = makePlantMaterial(THREE, { picture: paintBadge(THREE, quality), sway, air });
  badgeLook.alphaTest = 0.02;
  badgeLook.transparent = true;
  badgeLook.depthWrite = false;
  badgeLook.polygonOffset = true;
  badgeLook.polygonOffsetFactor = -2;
  badgeLook.polygonOffsetUnits = -2;
  group.add(badge.build(badgeLook));
  group.add(await makeMountains(THREE, { quality, air, breathe }));
  const lake = makeLake(THREE, { quality, air });
  group.add(lake);
  // The meadow is always among what is drawn, so it is what looks at the camera. What it
  // changes counts for the next picture.
  const judgeWater = restWater(THREE, farWater(quality));
  const judgeSmallThings = restSmallThings(built, { small: countFor(quality, 56, 40, 28), tiny: countFor(quality, 24, 18, 14) });
  meadow.mesh.onBeforeRender = function look(renderer, scene, camera) {
    judgeWater(camera, scene);
    judgeSmallThings(camera);
    meadow.follow(camera);
  };
  group.add(makeUnderside(THREE, air));
  group.add(makeSkyBall(THREE, air));
  onProgress(1);

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(land, tops),
    groundReach: 1500,
    // Moves clouds, water, leaves and turbines, and follows the weather.
    // `weather` is weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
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
      day.dayHaze.value = 0.62 * weather.cloudiness + 0.24 * weather.storminess;
      day.dayFlash.value = pond.sky.uniforms.flash.value;
      day.hazeColour.value.copy(rainHaze).lerp(stormHaze, weather.storminess);
      wetness.value = weather.wetness;
      sway.swayRain.value = weather.wetness;
      sway.swayGust.value = weather.wind.gust;
    },
    // Thins the grass out on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      meadow.thinOut();
      group.traverse(function thinOut(object) {
        if (object.name === "around-grass" || object.name === "around-far-trees") {
          object.count = Math.ceil(object.count * 0.35);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      bringBack();
      lake.material.uniforms.topsMap.value.dispose();
      surfaces.dispose();
      painted.dispose();
      disposeAround(group);
    },
  };
}
