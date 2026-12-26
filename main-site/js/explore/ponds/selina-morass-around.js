// Explore: the whole of the Dwelling in the Selina Morass round its fishing spot,
// as it is in the game: a round metal hut under the roots of a huge tree, warm
// light in its door, a wide red-brown marsh with banks of grass before it, roots
// that arch over the path, small hulls with red lamps under the trees on both
// sides, and pale mist behind it all. North of the hut a grassy hill comes down
// past a lit building to the lane by its side; in the east the water runs out
// between two flat ledges; in the south the meadow is open to the mist, where a
// giant tree stands.
//
// The pond (js/fishing/ponds/selina-morass.js) is painted on flat sheets for one
// who stands still. Here only its water, its sky and its light stay; everything
// else is built again in its true size, at places that give the pictures' view.
//
// Called by pond-world.js; around-kit.js says what goes in and what comes out.

import { countFor } from "../../fishing/scene-parts.js";
import { seededRandom } from "../../fishing/fish-models.js";
import { contentQualityFor, disposeAround, makePacer } from "./around-kit.js";
import { addHut, addOutbuildings } from "./selina-morass-around-hut.js";
import { makeCards } from "./selina-morass-around-leaves.js";
import { KIND, makeMorassMaterial, makeShared } from "./selina-morass-around-look.js";
import { paintPictures } from "./selina-morass-around-paint.js";
import { addModule } from "./selina-morass-around-module.js";
import { DRUM, EAVE_CEILING, HULL, HUT, LAND, MEADOW, MODULE, MODULE_ROOM, POD, WALLS, WATER, heightAt, hutRadiusAt, isInModule, isUnderEave, moduleAt, wallAt } from "./selina-morass-around-plan.js";
import { addShrubs, hangFromRock, plantForest, plantSmall } from "./selina-morass-around-plants.js";
import { addStones, addWall } from "./selina-morass-around-rock.js";
import { makeShade } from "./selina-morass-around-shade.js";
import { makeHeap } from "./selina-morass-around-solid.js";
import { MIRROR_LAYER, makeMorassWater } from "./selina-morass-around-water.js";
import { addArches, addGiant, addHullTree, addHutTree, addPodTree } from "./selina-morass-around-wood.js";

const SEED = 118;
// The walls of rock are built in stretches, so that those out of sight cost
// nothing: which wall, from where to where (0 to 1).
const WALL_STRETCHES = [[0, 0, 0.42], [0, 0.42, 1], [1, 0, 1], [2, 0, 0.5], [2, 0.5, 1]];

// Where light falls through the crowns: x, z, how far, and how much of the shade
// it takes away. The meadow, the bank before the porch, the grass before the lit
// door, the wall with the sign, and the two small hulls.
const LIT_PLACES = [[MEADOW.x, MEADOW.z, 15, 0.72], [-3, -15.4, 7, 0.4], [3, -49, 9, 0.5], [-0.6, -43.6, 5, 0.55], [HULL.x - 1, HULL.z + 4, 7, 0.42], [POD.x + 3, POD.z, 6.5, 0.42]];

// Puts away what the pond only painted.
function clearPond(pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object !== pond.sky.mesh) {
      object.visible = false;
      // The flat strips of mist are shown again by whoever flies low.
      object.layers.mask = 0;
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

// The ground: rings of corners round the start, close together near it.
async function makeGround(THREE, quality, breathe) {
  const heap = makeHeap();
  const spokes = countFor(quality, 160, 120, 84);
  const rings = countFor(quality, 104, 78, 48);
  const farthest = LAND.radius + 42;
  const middle = [-2, -12];
  const heights = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const row = [];
    const away = farthest * Math.pow(ring / rings, 1.75);
    for (let spoke = 0; spoke <= spokes; spoke += 1) {
      const turn = -((spoke % spokes) / spokes) * Math.PI * 2;
      const pointX = middle[0] + Math.sin(turn) * away;
      const pointZ = middle[1] + Math.cos(turn) * away;
      row.push([pointX, heightAt(pointX, pointZ), pointZ]);
    }
    heights.push(row);
    await breathe();
  }
  const wall = { behind: 0, height: 0 };
  heap.grid(rings + 1, spokes + 1, KIND.land, function landCorner(row, column) {
    const point = heights[row][column];
    wallAt(point[0], point[2], wall);
    // Bare mud where the hut keeps the rain off.
    const fromHut = Math.hypot(point[0] - HUT.x, point[2] - HUT.z);
    let green = 1;
    if (fromHut < HUT.radius + 1.6) {
      green = 0.35;
    }
    return { point, across: point[0], along: point[2], tone: 1, moss: green, open: 1 };
  }, { isRound: true });
  return heap.finish(THREE);
}

// A map of how high the rock and the hut stand, from above, in squares of 1 m.
function makeTops(heaps) {
  const size = 200;
  const left = -100;
  const far = -130;
  const tops = new Float32Array(size * size).fill(-50);
  for (const { positions, indices } of heaps) {
    for (let index = 0; index < indices.length; index += 3) {
      const corners = [0, 1, 2].map((step) => {
        const place = indices[index + step] * 3;
        return [positions[place], positions[place + 1], positions[place + 2]];
      });
      const [a, b, c] = corners;
      const longest = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(c[0] - a[0], c[2] - a[2]));
      const steps = Math.min(12, Math.max(1, Math.ceil(longest * 1.6)));
      for (let first = 0; first <= steps; first += 1) {
        for (let second = 0; second <= steps - first; second += 1) {
          const shareB = first / steps;
          const shareC = second / steps;
          const shareA = 1 - shareB - shareC;
          const column = Math.floor(a[0] * shareA + b[0] * shareB + c[0] * shareC - left);
          const row = Math.floor(a[2] * shareA + b[2] * shareB + c[2] * shareC - far);
          if (column >= 0 && row >= 0 && column < size && row < size) {
            const place = row * size + column;
            tops[place] = Math.max(tops[place], a[1] * shareA + b[1] * shareB + c[1] * shareC);
          }
        }
      }
    }
  }
  return function topAt(pointX, pointZ) {
    const column = Math.floor(pointX - left);
    const row = Math.floor(pointZ - far);
    if (column < 0 || row < 0 || column >= size || row >= size) {
      return -50;
    }
    return tops[row * size + column];
  };
}

// Makes groundAt(x, z, nearY).
function makeGroundAt(topAt) {
  const answer = { height: 0, kind: "none", still: undefined, ceiling: undefined };
  return function groundAt(pointX, pointZ, nearY) {
    let eyeHeight = 400;
    if (Number.isFinite(nearY)) {
      eyeHeight = nearY;
    }
    answer.ceiling = undefined;
    answer.kind = "land";
    const fromHut = Math.hypot(pointX - HUT.x, pointZ - HUT.z);
    if (fromHut < HUT.roomRadius && eyeHeight < HUT.floor + HUT.roomTop) {
      answer.height = HUT.floor + 0.03;
      answer.ceiling = HUT.floor + HUT.roomTop - 0.3;
      return answer;
    }
    if (isInModule(pointX, pointZ, eyeHeight)) {
      answer.height = MODULE.floor + 0.055;
      answer.ceiling = MODULE.floor + MODULE_ROOM.top - 0.3;
      return answer;
    }
    const height = heightAt(pointX, pointZ);
    // Before the lit door the ledge overhead must not lift anyone onto it.
    if (isUnderEave(pointX, pointZ, eyeHeight)) {
      answer.height = height;
      answer.ceiling = EAVE_CEILING;
      return answer;
    }
    const top = topAt(pointX, pointZ);
    // Between the room and the roof there is nothing to see.
    if (eyeHeight >= HUT.floor + HUT.roomTop && fromHut < hutRadiusAt(eyeHeight - HUT.floor) - 0.6 && top > eyeHeight - 1) {
      answer.height = top;
      return answer;
    }
    // Rock is solid: whoever comes at it from the side rises over it.
    if (top > height && top > WATER && top < eyeHeight + 3.2) {
      answer.height = top;
      return answer;
    }
    if (height < -2.6) {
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

// Finds the falling rain, which must not fall in the hut or in the lit room.
function findRain(scene) {
  const rain = [];
  scene.traverse(function look(object) {
    if (object.isMesh === true && object.material.uniforms !== undefined && object.material.uniforms.uMilk !== undefined) {
      rain.push(object);
    }
  });
  return rain;
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  let isStill = options.isMotionReduced === true;
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  const group = new THREE.Group();
  group.name = "around-selina-morass";
  clearPond(pond);
  const lights = findLights(pond);

  const pictures = await paintPictures(THREE, quality, breathe);
  onProgress(0.2);
  const shared = makeShared(THREE, pictures);
  const shade = makeShade(THREE, quality);
  const materials = { solid: makeMorassMaterial(THREE, false, shared), leaf: makeMorassMaterial(THREE, true, shared) };

  // Ends a heap as a mesh of the group.
  function keep(heap, name, material, isMirrored) {
    const mesh = new THREE.Mesh(heap.finish(THREE), material);
    mesh.name = "around-" + name;
    if (isMirrored) {
      mesh.layers.enable(MIRROR_LAYER);
    }
    group.add(mesh);
    return mesh;
  }

  /* Wood, and what is built. */

  const fine = {
    trunkSteps: countFor(quality, 30, 20, 11), trunkSides: countFor(quality, 40, 24, 14), rootSteps: countFor(quality, 22, 13, 8), rootSides: countFor(quality, 10, 7, 5),
    limbSteps: countFor(quality, 9, 6, 4), creepers: countFor(quality, 22, 14, 6), clumpCards: countFor(quality, 22, 13, 7),
    skinRows: countFor(quality, 40, 28, 16), skinColumns: countFor(quality, 88, 60, 34), arcSteps: countFor(quality, 20, 14, 8), roomColumns: countFor(quality, 36, 24, 14),
  };
  const hut = makeHeap();
  const room = makeHeap();
  addHut(hut, room, random, fine);
  const hutTops = makeHeap();
  addHut(hutTops, makeHeap(), seededRandom(SEED), { ...fine, skinRows: 14, skinColumns: 30, arcSteps: 6, roomColumns: 6 });
  await breathe();
  const hutWood = makeHeap();
  const cards = makeCards();
  const onHut = addHutTree(hutWood, cards, random, fine);
  await breathe();
  const hullWood = makeHeap();
  const hullCards = makeCards();
  const onHull = addHullTree(hullWood, hullCards, random, fine);
  const archWood = makeHeap();
  const arches = addArches(archWood, hullCards, random, fine);
  await breathe();
  const small = makeHeap();
  addOutbuildings(small, random, fine);
  const module = makeHeap();
  const moduleWood = makeHeap();
  const moduleCards = makeCards();
  const onModule = addModule(module, moduleWood, moduleCards, random, fine);
  await breathe();
  const westWood = makeHeap();
  const westCards = makeCards();
  const onPod = addPodTree(westWood, westCards, random, fine);
  const southWood = makeHeap();
  const southCards = makeCards();
  const onGiant = addGiant(southWood, southCards, random, fine);
  onProgress(0.4);

  /* The rock. */

  const rocks = [];
  for (const [wall, from, to] of WALL_STRETCHES) {
    const heap = makeHeap();
    addWall(heap, WALLS[wall], wall * 210, from, to, countFor(quality, 0.74, 1.2, 1.8));
    rocks.push(heap);
    await breathe();
  }
  const stones = makeHeap();
  addStones(stones, random, countFor(quality, 8, 6, 5), countFor(quality, 90, 60, 32));
  rocks.push(stones);
  const topAt = makeTops([...rocks, hutTops, small, module]);
  await breathe();
  // Vines hang wherever the rock's edge is: corners high on the face.
  const lips = [];
  const lipWall = { behind: 0, height: 0 };
  for (const wall of rocks.slice(0, WALL_STRETCHES.length)) {
    for (let corner = 0; corner < wall.positions.length; corner += 3) {
      const height = wall.positions[corner + 1];
      if (height > 5.6 && random() < countFor(quality, 0.05, 0.08, 0.11)) {
        // Not on the flat top, where they'd stand in the moss.
        wallAt(wall.positions[corner], wall.positions[corner + 2], lipWall);
        if (lipWall.behind < 0.5 && height > lipWall.height * 0.84) {
          lips.push([wall.positions[corner], height - 0.1, wall.positions[corner + 2], random() * 3.1]);
        }
      }
    }
  }
  const share = Math.min(1, countFor(quality, 520, 300, 110) / Math.max(1, lips.length));
  hangFromRock(hullCards, random, lips.filter(() => { return random() < share; }));
  addShrubs(hullCards, random, countFor(quality, 12, 8, 5));
  onProgress(0.5);

  const land = new THREE.Mesh(await makeGround(THREE, quality, breathe), materials.solid);
  land.name = "around-land";
  group.add(land);
  onProgress(0.6);

  /* The forest, and the shade under it all. */

  const clumps = await plantForest(THREE, { group, random, quality, materials, breathe });
  onProgress(0.75);
  for (const spot of [...clumps, ...onHut.clumps, ...onHull.clumps, ...onModule.clumps, ...onPod.clumps, ...onGiant.clumps]) {
    shade.addCrown(spot[0], spot[2], spot[3], 1);
  }
  await breathe();
  for (const line of [...onHut.roots, ...onHull.roots, ...arches.roots, ...onModule.roots, ...onPod.roots, ...onGiant.roots]) {
    shade.addRoot(line);
  }
  shade.addBlob(HUT.x, HUT.z, HUT.radius + 4.5, 0.86, 0.3);
  shade.addBlob(DRUM.x, DRUM.z, DRUM.radius + 1.8, 0.7, 0.2);
  shade.addBlob(POD.x, POD.z, POD.radius + 3, 0.6, 0.35);
  for (const beside of [-2.2, 1.6, 5.4]) {
    const middle = moduleAt(beside, 0, -MODULE.deep / 2);
    shade.addBlob(middle[0], middle[2], 6.4, 0.72, 0.5);
  }
  // The film's clearings, where light comes down between the crowns.
  for (const [x, z, wide, share] of LIT_PLACES) {
    shade.addLight(x, z, wide, share);
  }
  shared.shadeMap.value = shade.finish();
  keep(hut, "hut", materials.solid, true);
  keep(hutWood, "hut-roots", materials.solid, true);
  keep(hullWood, "hull-tree", materials.solid, true);
  keep(archWood, "arches", materials.solid, false);
  keep(small, "small-things", materials.solid, false);
  keep(module, "module", materials.solid, false);
  keep(moduleWood, "vine-trunk", materials.solid, false);
  keep(westWood, "pod-tree", materials.solid, false);
  keep(southWood, "giant", materials.solid, false);
  const inside = keep(room, "room", materials.solid, false);
  rocks.forEach((heap, index) => {
    keep(heap, "rock-" + index, materials.solid, index === 0);
  });
  keep(cards, "hut-leaves", materials.leaf, false);
  keep(hullCards, "leaves", materials.leaf, false);
  keep(moduleCards, "module-leaves", materials.leaf, false);
  keep(westCards, "pod-leaves", materials.leaf, false);
  keep(southCards, "giant-leaves", materials.leaf, false);
  await breathe();
  onProgress(0.85);

  /* Water and small plants. */

  const water = makeMorassWater(THREE, { heightAt, cell: countFor(quality, 2, 2.8, 4), mirrorSize: countFor(quality, 896, 576, 0), shared, fog: pond.fog });
  group.add(water.mesh);
  water.follow(pond.group.parent);
  let rain = null;
  water.onEye(function hideOutdoors(eye, scene) {
    if (rain === null) {
      rain = findRain(scene);
    }
    const fromHut = Math.hypot(eye.x - HUT.x, eye.z - HUT.z);
    let isInside = fromHut < HUT.roomRadius + 0.3 && eye.y < HUT.floor + HUT.roomTop;
    if (isInModule(eye.x, eye.z, eye.y)) {
      isInside = true;
    }
    for (const object of rain) {
      if (isInside) {
        object.layers.disable(0);
      } else {
        object.layers.enable(0);
      }
    }
    inside.visible = fromHut < 9.5 && eye.y < 8;
  });
  // Says whether no rock stands at a place.
  function isFree(pointX, pointZ) {
    return topAt(pointX, pointZ) < heightAt(pointX, pointZ) + 0.15;
  }
  const plants = await plantSmall(THREE, { group, random, quality, materials, isFree, perches: arches.perches, breathe });
  onProgress(1);

  // Hands the pond's light on to the shaders.
  function passLight() {
    shared.sunLight.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity * 1.25);
    shared.skyLight.value.copy(lights.sky.color).multiplyScalar(lights.sky.intensity * 1.0);
    shared.earthLight.value.copy(lights.sky.groundColor).multiplyScalar(lights.sky.intensity * 1.05);
    // Mud looks the same brown under any sky, only darker or brighter.
    const bright = 0.4 * shared.sunLight.value.g + 0.6 * shared.skyLight.value.g;
    shared.marshLight.value.setRGB(bright, bright, bright);
  }
  passLight();

  // The mist is paler here than in the fishing scene, and so is the sky that
  // shows through it. The pond sets these colours anew in every picture; one that
  // still has what was written here last time is left alone.
  const pale = [
    { colour: pond.fog.color, gain: [1.62, 1.44, 1.35], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.hazeColour.value, gain: [1.62, 1.62, 1.50], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.horizonColour.value, gain: [1.56, 1.52, 1.32], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.zenithColour.value, gain: [1.20, 1.11, 0.98], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.cloudLit.value, gain: [1.80, 1.72, 1.66], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.cloudShade.value, gain: [1.24, 1.02, 0.97], written: new THREE.Color(-1, 0, 0) },
  ];
  function paleAir() {
    for (const row of pale) {
      if (!row.colour.equals(row.written)) {
        row.colour.setRGB(row.colour.r * row.gain[0], row.colour.g * row.gain[1], row.colour.b * row.gain[2]);
        row.written.copy(row.colour);
      }
    }
  }
  paleAir();
  // And the mist stands higher against it.
  pond.sky.uniforms.hazeFalloff.value = 2;

  return {
    group,
    sheets: [],
    groundAt: makeGroundAt(topAt),
    groundReach: LAND.radius + 30,
    // Moves leaves, mist and water, and follows the weather's light. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      water.follow(group.parent);
      passLight();
      paleAir();
      let now = seconds;
      if (isStill) {
        now = 0;
      }
      let wetness = 0;
      let gust = 0;
      if (weather !== null && weather !== undefined) {
        if (Number.isFinite(weather.wetness)) {
          wetness = weather.wetness;
        }
        if (weather.wind !== undefined && Number.isFinite(weather.wind.gust)) {
          gust = weather.wind.gust;
        }
      }
      shared.morassWind.value.setRGB(now, gust, wetness);
      shared.airTime.value = now;
    },
    // Thins the plants and drops the mirror on a device that turns out to be slow.
    setQuality(nextQuality) {
      if (nextQuality !== "low") {
        return;
      }
      water.dropMirror();
      for (const mesh of plants) {
        if (mesh.userData.isThin !== true) {
          mesh.userData.isThin = true;
          mesh.count = Math.ceil(mesh.count * 0.3);
        }
      }
    },
    setMotionReduced(flag) {
      isStill = flag;
    },
    dispose() {
      water.dispose();
      for (const picture of [pictures.grain, pictures.leaves, pictures.sign, shared.shadeMap.value, shared.cornerNumbers.value]) {
        picture.dispose();
      }
      disposeAround(group);
    },
  };
}
