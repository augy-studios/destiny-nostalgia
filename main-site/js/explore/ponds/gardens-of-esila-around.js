// Explore: the whole of the Gardens of Esila round its lily pond, as it is in the
// game: a terrace of white walks and gold moss high over the clouds, a tree on a
// white saucer that hangs over the pond on its own roots, a carved deck that
// leads from it to a dome of leafy ribs under a white ring in the sky, a pool of
// banded marble, two leafy harps before a gorge, and past the edge a small island
// with a still pool and blades of star glass.
//
// The pond (js/fishing/ponds/gardens-of-esila.js) paints all this on sheets for
// one who stands at its kerb. Here only its water, its sky and its light stay;
// everything else is built again in its true size, at places that give the same
// view from the shore.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addCrescent, addDecks, addDome, addDomeFloor, addDomeThings, addDoor, addKeels, addRoots, addSaucer, addSaucerSoil, dressDome, dressSaucer } from "./gardens-of-esila-around-dome.js";
import { addGate, addMountains, addPalace } from "./gardens-of-esila-around-far.js";
import { hangCliffVines, plantLawns, plantTrees } from "./gardens-of-esila-around-grove.js";
import { addBasinStones, addCrags, addIslands, addPads, addRidge, addStones, makeGround } from "./gardens-of-esila-around-land.js";
import { makeMist } from "./gardens-of-esila-around-mist.js";
import { makeGardenMaterial, makeShared, paintGarden } from "./gardens-of-esila-around-look.js";
import { BASIN, DECK, DOME, SAUCER, SHORE, STAIR, WATER, distanceToLoop, groundHeight, insideTerrace } from "./gardens-of-esila-around-plan.js";
import { makeLeaves } from "./gardens-of-esila-around-plants.js";
import { NOTHING, makeShade } from "./gardens-of-esila-around-shade.js";
import { makeHeap } from "./gardens-of-esila-around-shapes.js";
import { openSky } from "./gardens-of-esila-around-sky.js";
import { addCliffDoor, addGlassPool, addHarp, addKerbs, addLamps, addOnyxPool, addRightPools, addRim, addRoundPlanters, addUrns, dressHarp, dressPlanters, dressRim, dressUrns } from "./gardens-of-esila-around-terrace.js";
import { MIRROR_LAYER, makeFalls, makeGardenWater } from "./gardens-of-esila-around-water.js";

// The garden stands high over the clouds. The sea of mist-sea.js makes way for the
// garden's own (see the mist file), so its picture is one plain dot.
export const MIST_SEA = { level: 24, halfWidth: 200, halfDepth: 220, middleZ: 0, white: "#f0ecfa", gap: "#a6acd2", paintClouds: paintPlainCloud };

// A plain dot for the sea that nobody sees.
function paintPlainCloud(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "rgb(128, 128, 0)";
  pen.fillRect(0, 0, 2, 2);
  return new THREE.CanvasTexture(canvas);
}

const SEED = 4711;
// The cliffs are built in stretches, so that those out of sight cost nothing.
const RIDGE_STRETCHES = [0, 0.25, 0.5, 0.75, 1];

// Puts away what the pond painted for one point of view.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh === true || object.isPoints === true || object.isSprite === true) {
      if (object !== pond.sky.mesh) {
        object.visible = false;
      }
    }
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

// The underside of the saucer and the decks at a place where they lie overhead,
// `top` metres high there.
function undersideOf(pointX, pointZ, top) {
  const reach = Math.hypot(pointX - SAUCER.x, pointZ - SAUCER.z) / SAUCER.radius;
  if (reach < 1.05) {
    return SAUCER.top - 0.4 - 2.3 * Math.sqrt(Math.max(0, 1 - reach * reach));
  }
  return top - 2.4;
}

// Makes groundAt(x, z, nearY).
function makeGroundAt(shade) {
  const answer = { height: 0, kind: "none", still: undefined, ceiling: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    answer.ceiling = undefined;
    answer.kind = "land";
    answer.height = NOTHING;
    if (insideTerrace(pointX, pointZ) > 0.5) {
      answer.height = groundHeight(pointX, pointZ);
    }
    // Rock is solid: whoever comes at it from the side rises over it.
    const rock = shade.topAt(pointX, pointZ, "rests");
    if (rock > answer.height) {
      answer.height = rock;
    }
    if (answer.height < WATER + 0.05 && answer.height > -6 && distanceToLoop(SHORE, pointX, pointZ) < 0.6) {
      answer.kind = "water";
      answer.height = WATER;
    }
    const deck = shade.topAt(pointX, pointZ, "decks");
    if (deck > answer.height) {
      if (eyeHeight > deck - 0.8) {
        answer.height = deck;
        answer.kind = "land";
      } else {
        answer.ceiling = Math.max(answer.height + 0.9, undersideOf(pointX, pointZ, deck));
      }
    }
    if (answer.height < -12) {
      answer.kind = "none";
      answer.height = -60;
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
  group.name = "around-gardens-of-esila";
  clearPond(pond);
  const lights = findLights(pond);
  // How finely round things are cut.
  const fine = countFor(quality, 1.35, 1, 0.66);

  const pictures = await paintGarden(THREE, quality, { paving: countFor(quality, 1024, 768, 512), leaf: countFor(quality, 320, 224, 128), plan: countFor(quality, 2048, 1024, 768) }, breathe);
  const shared = makeShared(THREE, pictures);
  const stormy = openSky(THREE, pond, shared);
  const materials = {};
  for (const kind of ["solid", "land", "leaf"]) {
    materials[kind] = makeGardenMaterial(THREE, kind, shared);
  }
  onProgress(0.2);

  /* The rock and the ground. */

  const shade = makeShade(THREE, countFor(quality, 768, 512, 384));
  const solids = [];
  // Builds one heap. Every part is a row [function, use], where `use` says what
  // it is to the light and to an orb: "floor", "deck", "shadow" or "none".
  async function build(name, parts, isMirrored) {
    const heap = makeHeap();
    for (const [part, use] of parts) {
      const start = heap.mark();
      part(heap);
      if (use !== "none") {
        shade.addSolid(heap.since(start), use);
      }
      await breathe();
    }
    solids.push({ heap, name, isMirrored });
    return heap;
  }
  const ground = await makeGround(THREE, countFor(quality, 0.8, 1.2, 1.8), breathe);
  shade.addSolid(ground.body, "shadow");
  for (let index = 1; index < RIDGE_STRETCHES.length; index += 1) {
    await build("around-cliff", [[(heap) => { addRidge(heap, RIDGE_STRETCHES[index - 1], RIDGE_STRETCHES[index], { cell: countFor(quality, 1.5, 2.1, 3.4), face: countFor(quality, 20, 13, 8), top: countFor(quality, 8, 5, 4), back: countFor(quality, 16, 8, 6) }); }, "floor"]], false);
  }
  await build("around-crags", [[(heap) => { addCrags(heap, fine, true); }, "floor"]], true);
  await build("around-crags", [[(heap) => { addCrags(heap, fine, false); }, "floor"]], false);
  await build("around-stones", [
    [(heap) => { addStones(heap, random, countFor(quality, 22, 13, 10), Math.round(44 * fine)); }, "floor"],
    [(heap) => { addPads(heap, random, countFor(quality, 400, 190, 100)); }, "none"],
    [(heap) => { addBasinStones(heap, random, BASIN, countFor(quality, 130, 80, 34)); }, "none"],
  ], false);
  onProgress(0.4);

  /* What was built. */

  const deckSteps = countFor(quality, 9, 6, 3);
  await build("around-over", [
    [(heap) => { addSaucer(heap, fine); }, "shadow"],
    [(heap) => { addSaucerSoil(heap, fine); }, "deck"],
    [(heap) => { addRoots(heap, Math.round(7 * fine), countFor(quality, 4, 3, 2)); }, "shadow"],
    [(heap) => { addDecks(heap, deckSteps); }, "deck"],
    [(heap) => { addKeels(heap, deckSteps); }, "shadow"],
    [(heap) => { addDome(heap, Math.round(7 * fine), countFor(quality, 22, 15, 10)); }, "shadow"],
    [(heap) => { addDoor(heap, fine); }, "shadow"],
    [(heap) => { addCrescent(heap, Math.round(30 * fine), fine); }, "shadow"],
  ], true);
  await build("around-in-dome", [
    [(heap) => { addDomeFloor(heap, Math.round(40 * fine)); }, "floor"],
    [(heap) => { addDomeThings(heap, fine); }, "shadow"],
  ], false);
  let rim = [];
  await build("around-terrace", [
    [(heap) => { rim = addRim(heap); }, "shadow"],
    [(heap) => { addKerbs(heap); }, "shadow"],
    [(heap) => { addUrns(heap, fine); }, "shadow"],
    [(heap) => { addLamps(heap, fine); }, "none"],
    [(heap) => { addRoundPlanters(heap, fine); }, "floor"],
    [(heap) => { addOnyxPool(heap, fine); }, "shadow"],
    [(heap) => { addRightPools(heap, fine); }, "floor"],
    [(heap) => { addHarp(heap, fine); }, "shadow"],
    [(heap) => { addCliffDoor(heap, fine); }, "none"],
  ], false);
  await build("around-glass-pool", [[(heap) => { addGlassPool(heap, fine); }, "floor"]], false);
  onProgress(0.55);

  /* The trees and the plants. */

  const zones = {};
  for (const name of ["over", "north", "middle", "east", "south", "west", "far"]) {
    zones[name] = { wood: makeHeap(), leaves: makeLeaves() };
  }
  addIslands(zones.far.wood, fine);
  addGate(zones.far.wood, fine);
  addPalace(zones.far.wood, fine);
  addMountains(zones.far.wood, fine);
  await breathe();
  // The top of the rock, or the ground where there is none.
  function topOf(pointX, pointZ) {
    let height = NOTHING;
    if (insideTerrace(pointX, pointZ) > 0) {
      height = groundHeight(pointX, pointZ);
    }
    return Math.max(height, shade.topAt(pointX, pointZ, "rests"));
  }
  await plantTrees({ zones, random, cards: countFor(quality, 18, 11, 8), around: countFor(quality, 8, 6, 4), topOf, breathe });
  onProgress(0.65);
  const share = countFor(quality, 1.4, 0.8, 0.35);
  hangCliffVines({ zones, random, count: countFor(quality, 400, 180, 80), topOf });
  plantLawns({ zones, random, count: countFor(quality, 2200, 950, 330) });
  await breathe();
  dressDome(zones.over.leaves, random, countFor(quality, 800, 300, 160), countFor(quality, 480, 230, 84));
  dressSaucer(zones.over.leaves, random, share);
  dressPlanters(zones.south.leaves, random, share);
  dressUrns(zones.south.leaves, random, share);
  dressRim(zones.middle.leaves, random, rim, countFor(quality, 1, 2, 4));
  dressHarp(zones.south.leaves, random, countFor(quality, 260, 170, 70));
  await breathe();
  onProgress(0.75);

  /* The light, and the meshes. */

  for (const name of Object.keys(zones)) {
    const { wood, leaves } = zones[name];
    if (name !== "far") {
      for (const crown of leaves.crowns) {
        shade.addCrown(crown[0], crown[1], crown[2], crown[3]);
      }
      shade.addSolid(wood.since(0), "shadow");
    }
    if (wood.triangles() > 0) {
      solids.push({ heap: wood, name: "around-wood-" + name, isMirrored: name === "over" });
    }
    await breathe();
  }
  shared.shadeMap.value = shade.finish();
  await breathe();
  const land = new THREE.Mesh(ground.geometry, materials.land);
  land.name = "around-land";
  group.add(land);
  for (const { heap, name, isMirrored } of solids) {
    const mesh = new THREE.Mesh(heap.finish(THREE), materials.solid);
    mesh.name = name;
    if (isMirrored) {
      mesh.layers.enable(MIRROR_LAYER);
    }
    group.add(mesh);
    await breathe();
  }
  for (const name of Object.keys(zones)) {
    const geometry = zones[name].leaves.finish(THREE);
    if (geometry !== null) {
      const mesh = new THREE.Mesh(geometry, materials.leaf);
      mesh.name = "around-leaves";
      if (name === "over" || name === "north") {
        mesh.layers.enable(MIRROR_LAYER);
      }
      group.add(mesh);
    }
    await breathe();
  }
  onProgress(0.9);

  /* Water. */

  const water = makeGardenWater(THREE, { cell: countFor(quality, 1, 1.5, 2.6), mirrorSize: countFor(quality, 1024, 640, 0), shared });
  group.add(water.mesh);
  water.follow(pond.group.parent);
  const falls = makeFalls(THREE, random, quality);
  falls.uniforms.cornerNumbers.value = shared.cornerNumbers.value;
  group.add(falls.mesh);
  const mist = makeMist(THREE, random, quality, shared);
  for (const mesh of mist.meshes) {
    group.add(mesh);
  }
  const inDome = group.getObjectByName("around-in-dome");
  water.onEye(function hideInside(eye) {
    // Little of what stands in the dome shows from far off.
    inDome.visible = Math.hypot(eye.x - DOME.x, eye.z - DOME.z) < 150;
  });
  onProgress(1);

  const white = new THREE.Color("#ffffff");
  // Hands the pond's light on to the shaders. The numbers bring the stone to the
  // colours of the pictures.
  function passLight(rain, storm) {
    shared.sunLight.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity * 1.12);
    shared.skyLight.value.copy(lights.sky.color).multiplyScalar(lights.sky.intensity * 0.5);
    shared.earthLight.value.copy(lights.sky.groundColor).multiplyScalar(lights.sky.intensity * 0.26);
    const uniforms = pond.sky.uniforms;
    shared.skyLow.value.copy(uniforms.horizonColour.value).multiplyScalar(0.95);
    shared.skyHigh.value.copy(uniforms.zenithColour.value).multiplyScalar(1.1);
    falls.uniforms.waterLight.value.copy(lights.sky.color).lerp(white, 0.5).multiplyScalar(0.34 * lights.sky.intensity + 0.16 * lights.sun.intensity);
    stormy.value = storm;
    const { parent } = group;
    if (parent !== null && parent.fog !== null && parent.fog !== undefined) {
      falls.uniforms.fogColour.value.copy(parent.fog.color);
      falls.uniforms.fogDensity.value = parent.fog.density;
      mist.light(parent.fog.color, storm);
    }
  }
  passLight(0, 0);

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(shade),
    groundReach: 130,
    // Moves the leaves and the water and follows the weather's light. `weather`
    // is weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      water.follow(group.parent);
      let now = seconds;
      if (isStill) {
        now = 0;
      }
      let rain = 0;
      let gust = 0;
      let storm = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          rain = weather.wetness;
        }
        if (Number.isFinite(weather.storminess)) {
          storm = weather.storminess;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      passLight(rain, storm);
      shared.wind.value.setRGB(now, gust, rain);
      falls.uniforms.seconds.value = now;
      mist.update(now, group.parent);
    },
    // Thins the leaves and drops the mirror on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      water.dropMirror();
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
      for (const picture of [pictures.rock, pictures.mud, pictures.bark, pictures.plates, pictures.paving, pictures.leaves, pictures.plan, shared.shadeMap.value, shared.cornerNumbers.value]) {
        picture.dispose();
      }
      disposeAround(group);
    },
  };
}
