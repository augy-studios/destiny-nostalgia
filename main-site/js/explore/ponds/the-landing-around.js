// Explore: the whole of the Landing round its fishing spot, as it is in the game:
// the garden with its mosaic paths, copper balls and the vine-hung pergola, the
// two Guardians on their pillars, the great wall with the red door and the little
// town on top, the house that has grown into the cliff, the mossy cliff with the
// low cave at the player's back, the gorge with the round tree platform, and over
// all of it the broken old Tower, with a storm on the other side of the sky.
//
// The pond (js/fishing/ponds/the-landing.js) paints everything but the nearest
// things on sheets. Its solid things stay (the copper woman, the tile wall, the
// drum, the banks and their plants); the sheets go and are built in full.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { makeCornerNumbers } from "../../fishing/corner-noise.js";
import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addBackWood, addEastWood, addStormLand, addTower, makeGlass } from "./the-landing-around-far.js";
import { addBuriedBalconies, addGarden, addTreeDeck } from "./the-landing-around-garden.js";
import { addBackBlocks, addBackCliff, addBoulders, addEastCliff, addEdgeRocks, addRims, addTownCliff, addWallRocks, makeLand } from "./the-landing-around-land.js";
import { makeMaterial, makeShared } from "./the-landing-around-look.js";
import { paintGrain, paintLeaves, paintPaths, paintTiles } from "./the-landing-around-paint.js";
import { CAVE, FOUNTAIN, LAGOON, PATHS, WATER, heightAt, lineDistance } from "./the-landing-around-plan.js";
import { strewPlants } from "./the-landing-around-plants.js";
import { KIND, makeHeap } from "./the-landing-around-shapes.js";
import { makeShade } from "./the-landing-around-shade.js";
import { openSky } from "./the-landing-around-sky.js";
import { addTerrace } from "./the-landing-around-terrace.js";
import { MIRROR_LAYER, addFalls, makePondWater } from "./the-landing-around-water.js";

const SEED = 8821;

// The pond's own things that stay, by name.
const KEPT = ["copper", "concrete", "carved bands", "carpet", "planter", "tiled wall", "spill", "grass, lilies and ivy", "bank across the pond", "stones", "teal plants", "drifting leaves"];

// Those of them that the water gives back.
const MIRRORED = ["copper", "concrete", "carved bands", "carpet", "planter", "tiled wall"];

// A plain picture for the cloud far below, which the lagoon hides.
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

// Where the sea of mist lies: just under the lagoon, wide enough that its banks
// are out of sight.
export const MIST_SEA = { level: -LAGOON + 26, halfWidth: 1500, halfDepth: 1500, middleZ: 0, white: "#9fb4c4", gap: "#8ba2b4", paintClouds: paintPlainCloud };

// Puts the pond's painted sheets away.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object === pond.sky.mesh) {
      return;
    }
    if (MIRRORED.includes(object.name)) {
      object.layers.enable(MIRROR_LAYER);
    }
    if (!KEPT.includes(object.name)) {
      object.visible = false;
    }
  });
}

// Gives the pond's own banks and their stones the look of the land round them, so
// that nobody sees from above where one ends and the other begins.
function joinBanks(THREE, pond, materials) {
  // Paints a whole mesh of the pond's with one of our materials.
  function dress(object, material, colour, mark) {
    const { count } = object.geometry.getAttribute("position");
    const tints = new Uint8Array(count * 3);
    const marks = new Uint8Array(count * 4);
    for (let corner = 0; corner < count; corner += 1) {
      tints.set(colour, corner * 3);
      marks.set(mark, corner * 4);
    }
    object.geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3, true));
    object.geometry.setAttribute("mark", new THREE.BufferAttribute(marks, 4, true));
    object.material = material;
  }
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object.name === "bank across the pond") {
      dress(object, materials.land, [255, 255, 255], [120, 0, 0, 0]);
    } else if (object.isMesh === true && object.name === "stones") {
      dress(object, materials.solid, [132, 128, 112], [KIND.rock * 16, 130, 0, 0]);
    }
  });
}

// The sea of mist lies under the lagoon, where nobody sees it: it needn't be
// drawn. By layers, as whoever made it switches `visible`.
function hideSea(scene) {
  scene.traverse(function look(object) {
    if (["mist-solid", "mist-under", "mist-bank"].includes(object.name)) {
      object.layers.disable(0);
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

// Whether a place lies on one of the mosaic paths.
function isOnPath(pointX, pointZ) {
  if (Math.hypot(pointX - FOUNTAIN.x, pointZ - FOUNTAIN.z) < 5.4) {
    return true;
  }
  return PATHS.some((path) => { return lineDistance(path.line, pointX, pointZ) < path.wide / 2 + 0.2; });
}

// Makes what all parts build with: heaps by what they are made of and where they
// stand, so that what is out of sight costs nothing.
function makeBuilder(quality, random) {
  const heaps = { solid: {}, tile: {}, leaf: {} };
  const floors = [];
  const crowns = [];
  // The heap of a kind for a part of the map.
  function heapFor(kind, sector) {
    if (heaps[kind][sector] === undefined) {
      heaps[kind][sector] = makeHeap(countFor(quality, 1, 0.58, 0.32));
    }
    return heaps[kind][sector];
  }
  // A share by quality.
  function share(high, medium, low) {
    return countFor(quality, high, medium, low);
  }
  return {
    heaps,
    floors,
    crowns,
    random,
    isOnPath,
    share,
    solid(sector) { return heapFor("solid", sector); },
    tile(sector) { return heapFor("tile", sector); },
    leaf(sector) { return heapFor("leaf", sector); },
    // How many of something: `most` at high, and a share of it below.
    count(most, medium, low) {
      return Math.max(3, Math.round(most * share(1, medium, low)));
    },
    // Whatever `build` adds to the sector's solid heap can be rested on. A deck
    // can also be flown under.
    floor(sector, build, isDeck = false) {
      const heap = heapFor("solid", sector);
      const from = heap.indices.length;
      build();
      floors.push({ heap, from, to: heap.indices.length, isDeck });
    },
    crown(pointX, top, pointZ, radius) {
      crowns.push([pointX, top, pointZ, radius]);
    },
  };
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
    const isOverCave = Math.abs(pointX - CAVE.x) < CAVE.halfWide + 2 && pointZ > CAVE.z - 1 && pointZ < 44;
    if (isOverCave && eyeHeight < 10) {
      answer.ceiling = CAVE.tall - 0.3;
    }
    const height = heightAt(pointX, pointZ, isOverCave && eyeHeight >= 10);
    const deck = shade.restAt(pointX, pointZ, true);
    if (deck > height && deck < eyeHeight + 0.9) {
      answer.height = deck;
      return answer;
    }
    // Rock is solid: whoever comes at it from the side rises over it.
    const top = shade.restAt(pointX, pointZ);
    if (!isOverCave && top > height && top > WATER && top < eyeHeight + 3.2) {
      answer.height = top;
      return answer;
    }
    answer.height = height;
    if (height < LAGOON) {
      answer.kind = "land";
      answer.still = undefined;
      answer.height = LAGOON;
      if (Math.hypot(pointX, pointZ + 30) > 300) {
        answer.kind = "none";
      }
    } else if (height <= WATER + 0.05 && pointZ < 44) {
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
  group.name = "around-the-landing";
  clearPond(pond);
  openSky(THREE, pond);
  const lights = findLights(pond);

  /* The pictures. */

  const pictures = {
    grain: await paintGrain(THREE, countFor(quality, 1024, 512, 512), breathe),
    tiles: await paintTiles(THREE, countFor(quality, 2048, 1024, 1024), breathe),
    leaves: await paintLeaves(THREE, countFor(quality, 2048, 1024, 1024), breathe),
    paths: await paintPaths(THREE, countFor(quality, 1024, 512, 512), breathe),
  };
  onProgress(0.25);
  const shared = makeShared(THREE, pictures, makeCornerNumbers(THREE));
  const materials = {};
  for (const kind of ["solid", "tile", "leaf", "land", "still", "fall"]) {
    materials[kind] = makeMaterial(THREE, kind, shared);
  }

  /* Rock, walls and trees. */

  const land = await makeLand(THREE, quality, breathe);
  onProgress(0.35);
  const builder = makeBuilder(quality, random);
  const falls = makeHeap();
  const still = makeHeap();
  const parts = [
    () => { addBackCliff(builder.solid("back"), quality); },
    () => { addRims(builder.solid("rim"), builder.solid("east"), quality); },
    () => { addEastCliff(builder.solid("east"), quality); },
    () => { addBackBlocks([builder.solid("cave-left"), builder.solid("cave")], quality); },
    () => { addEdgeRocks(builder.solid("rim"), builder.solid("east"), quality); },
    () => { addTownCliff(builder.solid("back"), quality); },
    () => { builder.floor("terrace", () => { addWallRocks(builder.solid("terrace"), quality); }); },
    () => { builder.floor("pond", () => { addBoulders(builder.solid("pond"), builder.solid("garden"), random, quality); }); },
    () => { addGarden(builder); },
    () => { addTerrace(builder); },
    () => { addTreeDeck(builder); },
    () => { addBuriedBalconies(builder); },
    () => { addBackWood(builder); },
    () => { addEastWood(builder); },
    () => { addTower(builder); },
    () => { addStormLand(builder, quality); },
    () => { addFalls(builder, falls, still); },
  ];
  for (const part of parts) {
    part();
    await breathe();
  }
  onProgress(0.6);

  /* Sun and shade, and what grows where nothing stands. */

  const shade = makeShade(THREE, countFor(quality, 768, 512, 384));
  shade.addSolid(land.positions, land.indices);
  for (const [sector, heap] of Object.entries(builder.heaps.solid)) {
    if (sector !== "tower" && !sector.startsWith("storm")) {
      shade.addSolid(heap.positions, heap.indices);
      await breathe();
    }
  }
  for (const floor of builder.floors) {
    shade.addFloor(floor.heap.positions, floor.heap.indices.slice(floor.from, floor.to), floor.isDeck);
  }
  strewPlants(builder, shade.restAt);
  for (const crown of builder.crowns) {
    shade.addCrown(crown[0], crown[1], crown[2], crown[3]);
  }
  await breathe();
  shared.shadeMap.value = shade.finish();
  onProgress(0.75);

  const mirroredMeshes = [];
  // Ends a geometry as a mesh of the group.
  function addMesh(geometry, kind, name, isMirrored) {
    const mesh = new THREE.Mesh(geometry, materials[kind]);
    mesh.name = name;
    if (isMirrored) {
      mesh.layers.enable(MIRROR_LAYER);
      mirroredMeshes.push(mesh);
    }
    group.add(mesh);
    return mesh;
  }
  addMesh(land.geometry, "land", "around-land", false);
  for (const kind of ["solid", "tile", "leaf"]) {
    for (const [sector, heap] of Object.entries(builder.heaps[kind])) {
      const isMirrored = sector === "pond" || (sector === "back" && kind === "solid");
      addMesh(heap.finish(THREE), kind, "around-" + kind + "-" + sector, isMirrored);
      await breathe();
    }
  }
  group.add(makeGlass(THREE));
  addMesh(still.finish(THREE), "still", "around-still", false);
  addMesh(falls.finish(THREE), "fall", "around-falls", false).renderOrder = 1100;
  joinBanks(THREE, pond, materials);
  onProgress(0.9);

  /* The pond's water. */

  const water = makePondWater(THREE, { cell: countFor(quality, 1.1, 1.5, 2.2), mirrorSize: countFor(quality, 1024, 640, 0), shared });
  group.add(water.mesh);
  water.follow(pond.group.parent);
  // The pond has set its fog by now, thinner for whoever looks from outside.
  let isSeaHidden = false;
  water.onEye(function followAir(eye, scene) {
    if (!isSeaHidden) {
      isSeaHidden = true;
      hideSea(scene);
    }
    shared.airLook.value.y = Math.min(1.35, Math.max(0.02, pond.fog.density / 0.001));
  });
  onProgress(1);

  // Hands the pond's light on to the shaders.
  function passLight() {
    shared.sunLight.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity * 0.60);
    shared.skyLight.value.copy(lights.sky.color).multiplyScalar(lights.sky.intensity * 0.82);
    shared.earthLight.value.copy(lights.sky.groundColor).multiplyScalar(lights.sky.intensity * 0.74);
  }
  passLight();

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(shade),
    groundReach: 300,
    // Moves the leaves and the water and follows the weather's light. `weather`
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
      // Rings of rain break the picture in the water, so rock and pillars needn't
      // be drawn into it then: that makes up for the drops.
      for (const mesh of mirroredMeshes) {
        if (rain > 0.35) {
          mesh.layers.disable(MIRROR_LAYER);
        } else {
          mesh.layers.enable(MIRROR_LAYER);
        }
      }
      shared.airLook.value.x = now;
      shared.airLook.value.z = rain;
      shared.gustLook.value.set(gust, 0);
    },
    // Drops the mirror and thins the leaves on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      water.dropMirror();
      group.traverse(function thin(object) {
        if (object.isMesh === true && object.material === materials.leaf && object.geometry.userData.isThin !== true) {
          object.geometry.userData.isThin = true;
          // Every third leaf goes; each is a card of two triangles. They move to
          // the end of the list, which is no longer drawn.
          const index = object.geometry.getIndex();
          const corners = Array.from(index.array);
          const kept = corners.filter((corner, place) => { return Math.floor(place / 6) % 3 !== 0; });
          const gone = corners.filter((corner, place) => { return Math.floor(place / 6) % 3 === 0; });
          index.array.set(kept.concat(gone));
          index.needsUpdate = true;
          object.geometry.setDrawRange(0, kept.length);
        }
      });
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      water.dispose();
      for (const picture of [pictures.grain, pictures.tiles, pictures.leaves, pictures.paths, shared.shadeMap.value, shared.cornerNumbers.value]) {
        picture.dispose();
      }
      disposeAround(group);
    },
  };
}
