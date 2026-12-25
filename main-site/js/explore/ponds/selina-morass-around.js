// Explore: the whole of the Dwelling in the Selina Morass round its fishing spot,
// as it is in the game: a round metal hut under the roots of a huge tree, warm
// light in its door, black still water before it, roots that arch over the path,
// a dark ledge on the right and a mossy cliff on the left, all in teal mist.
// Behind you a thin fall comes over the rock, as it does on the way in, and the
// treetops go on until the mist has them.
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
import { HUT, LAND, WATER, heightAt, hutRadiusAt, wallAt } from "./selina-morass-around-plan.js";
import { addPalms, hangFromRock, plantForest, plantSmall } from "./selina-morass-around-plants.js";
import { addStones, addWall } from "./selina-morass-around-rock.js";
import { makeShade } from "./selina-morass-around-shade.js";
import { makeHeap } from "./selina-morass-around-solid.js";
import { MIRROR_LAYER, makeFall, makeMorassWater } from "./selina-morass-around-water.js";
import { addArches, addHullTree, addHutTree } from "./selina-morass-around-wood.js";

const SEED = 118;
// The wall of rock is built in stretches, so that those out of sight cost
// nothing.
const WALL_STRETCHES = 4;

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
  const spokes = countFor(quality, 168, 128, 84);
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
    const height = heightAt(pointX, pointZ);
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

// Finds the falling rain, which must not fall in the hut.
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
    trunkSteps: countFor(quality, 30, 20, 11), trunkSides: countFor(quality, 40, 28, 14), rootSteps: countFor(quality, 22, 15, 8), rootSides: countFor(quality, 10, 7, 5),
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
  addPalms(archWood, hullCards, random);
  onProgress(0.4);

  /* The rock. */

  const rocks = [];
  for (let stretch = 0; stretch < WALL_STRETCHES; stretch += 1) {
    const wall = makeHeap();
    addWall(wall, stretch / WALL_STRETCHES, (stretch + 1) / WALL_STRETCHES, countFor(quality, 0.72, 1.05, 1.9));
    rocks.push(wall);
    await breathe();
  }
  const stones = makeHeap();
  addStones(stones, random, countFor(quality, 9, 7, 5), countFor(quality, 110, 70, 34));
  rocks.push(stones);
  const topAt = makeTops([...rocks, hutTops, small]);
  await breathe();
  // Vines hang wherever the rock's edge is: corners high on the face.
  const lips = [];
  const lipWall = { behind: 0, height: 0 };
  for (const wall of rocks.slice(0, WALL_STRETCHES)) {
    for (let corner = 0; corner < wall.positions.length; corner += 3) {
      const height = wall.positions[corner + 1];
      if (height > 8.4 && random() < countFor(quality, 0.022, 0.03, 0.05)) {
        // Not on the flat top, where they'd stand in the moss.
        wallAt(wall.positions[corner], wall.positions[corner + 2], lipWall);
        if (lipWall.behind < 0.5) {
          lips.push([wall.positions[corner], height - 0.1, wall.positions[corner + 2], random() * 3.1]);
        }
      }
    }
  }
  hangFromRock(hullCards, random, lips.slice(0, countFor(quality, 260, 150, 60)));
  onProgress(0.5);

  const land = new THREE.Mesh(await makeGround(THREE, quality, breathe), materials.solid);
  land.name = "around-land";
  group.add(land);
  onProgress(0.6);

  /* The forest, and the shade under it all. */

  const clumps = await plantForest(THREE, { group, random, quality, materials, breathe });
  onProgress(0.75);
  for (const spot of [...clumps, ...onHut.clumps, ...onHull.clumps]) {
    shade.addCrown(spot[0], spot[2], spot[3], 1);
  }
  await breathe();
  for (const line of [...onHut.roots, ...onHull.roots, ...arches.roots]) {
    shade.addRoot(line);
  }
  shade.addBlob(HUT.x, HUT.z, HUT.radius + 4.5, 0.86, 0.3);
  shared.shadeMap.value = shade.finish();
  keep(hut, "hut", materials.solid, true);
  keep(hutWood, "hut-roots", materials.solid, true);
  keep(hullWood, "hull-tree", materials.solid, true);
  keep(archWood, "arches", materials.solid, false);
  keep(small, "small-things", materials.solid, false);
  const inside = keep(room, "room", materials.solid, false);
  rocks.forEach((heap, index) => {
    keep(heap, "rock-" + index, materials.solid, index === 0);
  });
  keep(cards, "hut-leaves", materials.leaf, false);
  keep(hullCards, "leaves", materials.leaf, false);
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
    const isInside = fromHut < HUT.roomRadius + 0.3 && eye.y < HUT.floor + HUT.roomTop;
    for (const object of rain) {
      if (isInside) {
        object.layers.disable(0);
      } else {
        object.layers.enable(0);
      }
    }
    inside.visible = fromHut < 9.5 && eye.y < 8;
  });
  group.add(makeFall(THREE, shared, pond.fog));
  // Says whether no rock stands at a place.
  function isFree(pointX, pointZ) {
    return topAt(pointX, pointZ) < heightAt(pointX, pointZ) + 0.15;
  }
  const plants = await plantSmall(THREE, { group, random, quality, materials, isFree, perches: arches.perches, breathe });
  onProgress(1);

  // Hands the pond's light on to the shaders.
  function passLight() {
    shared.sunLight.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity * 0.85);
    shared.skyLight.value.copy(lights.sky.color).multiplyScalar(lights.sky.intensity * 0.8);
    shared.earthLight.value.copy(lights.sky.groundColor).multiplyScalar(lights.sky.intensity * 0.8);
  }
  passLight();

  // The mist is paler here than in the fishing scene, and so is the sky that
  // shows through it. The pond sets these colours anew in every picture; one that
  // still has what was written here last time is left alone.
  const pale = [
    { colour: pond.fog.color, gain: [1.62, 1.72, 1.44], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.hazeColour.value, gain: [1.62, 1.72, 1.44], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.horizonColour.value, gain: [2.2, 1.64, 1.5], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.zenithColour.value, gain: [2.6, 1.66, 1.55], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.cloudLit.value, gain: [2.0, 1.64, 1.5], written: new THREE.Color(-1, 0, 0) },
    { colour: pond.sky.uniforms.cloudShade.value, gain: [2.8, 2.08, 1.82], written: new THREE.Color(-1, 0, 0) },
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
      for (const picture of [pictures.grain, pictures.leaves, shared.shadeMap.value, shared.cornerNumbers.value]) {
        picture.dispose();
      }
      disposeAround(group);
    },
  };
}
