// Explore: all round the Boundless Horizon, the pool under the falls in the
// Garden of Salvation. In front the splintered cliff with its three steps of
// white milk, on the left great roots and a blossom tree, on the right a mossy
// slope under a dark wall with glowing cracks and a hidden second basin. Behind
// the pale terrace the ground drops to a lawn and then to a canyon of sheer
// pale walls with flowers on top, and far beyond it lies a giant flat mountain.
//
// The parts: -cliffs (rock and banks), -terrace (what is behind you), -plants
// and -look (materials, sky, mountain, falls). Fishing's painted cliffs are
// right from the rim only: they go as you fly off, and the solid ones stay.

import { seededRandom } from "../../fishing/fish-models.js";
import { keepCardNormals } from "../../fishing/ponds/edz-backdrop.js";
import { makeDay, makeShownMaterial } from "../../fishing/scene-paintings.js";
import { countFor } from "../../fishing/scene-parts.js";
import { addSway, makeSwayUniforms, placeMany } from "../../fishing/scene-plants.js";
import { WATER_LEVEL, smoothStep } from "../../fishing/scene-terrain.js";
import { contentQualityFor, disposeAround, findGround, findSheets, makeHills, makePacer } from "./around-kit.js";
import { makeShardMaterial, paintLeaves, paintSurfaces } from "./sanctified-mind-around-look.js";
import { makeBladeTuft, makeHeap } from "./sanctified-mind-around-shapes.js";
import { MIST_SEA, RIM_EYE, makeHorizonMaterial, makeMountain, makeSteppedFalls, paintBlossom, paintHangingMoss, placeMountain, paintBrightSky } from "./boundless-horizon-around-look.js";
import { addFrontCliff, addLeftBank, addRightSide, addVeins, makeFinder } from "./boundless-horizon-around-cliffs.js";
import { addCanyon, addLawn, addTerrace, lawnHeightAt, stoneTopAt } from "./boundless-horizon-around-terrace.js";
import { addFlowerBeds, addHangings, addReedsAndFans, addStatues, addTrees, findStones, pickGrass } from "./boundless-horizon-around-plants.js";

export { MIST_SEA };

const SEED = 7741;
// The painted sheets are whole this close to the angler's eye, and gone at the
// second distance (metres).
const SHEET_NEAR = 3.5;
const SHEET_FAR = 15;
// The pool's milk is cut off inside the rock, this far to the left and right.
const MILK_LEFT = -58;
const MILK_RIGHT = 64;
// An orb may be this much under a top and still be lifted onto it.
const CLIMB = 1.1;

/* ------------------------------------------------------------------ */
/* The pond's own things                                                */
/* ------------------------------------------------------------------ */

// Whether a mesh of the pond is one of its two big painted sheets.
function isPaintedSheet(object, box) {
  return object.material.isMeshBasicMaterial === true && object.material.transparent === true && object.material.map !== null && box.max.x - box.min.x > 100 && box.max.z < -40;
}

// The mesh of the pond's falls, or null.
function findFalls(pond) {
  let found = null;
  pond.group.traverse((object) => {
    if (object.isMesh === true && object.geometry.getAttribute("lag") !== undefined) {
      found = object;
    }
  });
  return found;
}

// The material of the pond's flowers, or null.
function findFlowerMaterial(pond) {
  let found = null;
  pond.group.traverse((object) => {
    if (object.isMesh === true && object.material.isMeshBasicMaterial === true && object.material.alphaTest === 0.4 && object.material.vertexColors === true) {
      found = object.material;
    }
  });
  return found;
}

// Lets the painted sheets go as the eye leaves the rim, on top of what
// pond-world.js does. `gone` is { value: 0 to 1 }.
function fadeWithDistance(pond, names, gone) {
  pond.group.traverse((sheet) => {
    if (!names.includes(sheet.name)) {
      return;
    }
    let ownOpacity = 1;
    sheet.onBeforeRender = function thin() {
      ownOpacity = sheet.material.opacity;
      sheet.material.opacity = ownOpacity * (1 - gone.value);
    };
    sheet.onAfterRender = function thicken() {
      sheet.material.opacity = ownOpacity;
    };
  });
}

/* ------------------------------------------------------------------ */
/* The milk                                                             */
/* ------------------------------------------------------------------ */

// More milk behind the pool's own: under the falls, and the second basin round
// the corner. It wears the pool's own material.
function makeFarMilk(THREE, material, quality) {
  const columns = countFor(quality, 56, 34, 16);
  const rows = countFor(quality, 18, 12, 6);
  const box = [-26, 70, -100, -59.4];
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const x = box[0] + ((box[1] - box[0]) * column) / columns;
      const back = backOfMilk(x);
      positions.push(x, 0, back + ((box[3] - back) * row) / rows);
      if (row > 0 && column > 0) {
        const corner = positions.length / 3 - 1;
        const above = corner - columns - 1;
        indices.push(above - 1, corner - 1, corner, above - 1, corner, above);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-milk";
  mesh.position.y = WATER_LEVEL - 0.012;
  mesh.frustumCulled = false;
  mesh.renderOrder = -19;
  return mesh;
}

// Cuts Fishing's flower banks off inside the rock: from the rim their far ends
// were never seen. Each corner that lies too far out comes in to the line. Returns the
// topAt functions of the ground in them.
function trimBanks(pond, flowerMaterial) {
  const tops = [];
  pond.group.traverse((object) => {
    if (object.isMesh !== true || object.material.isMeshBasicMaterial !== true || object.material.transparent === true) {
      return;
    }
    const isGround = object.material.vertexColors === false && object.material.map !== null;
    if (!isGround && object.material !== flowerMaterial) {
      return;
    }
    const places = object.geometry.getAttribute("position");
    for (let index = 0; index < places.count; index += 1) {
      places.setX(index, Math.min(MILK_RIGHT, Math.max(MILK_LEFT, places.getX(index))));
    }
    places.needsUpdate = true;
    object.geometry.computeBoundingSphere();
    if (isGround) {
      tops.push(findBedTops(object));
    }
  });
  return tops;
}

// topAt(x, z, ceiling) for a mesh of the pond: only what stands out of the milk.
function findBedTops(mesh) {
  const places = mesh.geometry.getAttribute("position");
  const order = mesh.geometry.getIndex();
  let count = places.count;
  if (order !== null) {
    count = order.count;
  }
  // The number of a corner in the list of places.
  function cornerAt(spot) {
    if (order === null) {
      return spot;
    }
    return order.getX(spot);
  }
  const quads = [];
  for (let start = 0; start + 2 < count; start += 3) {
    const corners = [cornerAt(start), cornerAt(start + 1), cornerAt(start + 2)];
    if (corners.some((corner) => { return places.getY(corner) + mesh.position.y > WATER_LEVEL; })) {
      quads.push([corners[0], corners[1], corners[2], corners[2]]);
    }
  }
  return makeFinder((corner) => { return [places.getX(corner) + mesh.position.x, places.getY(corner) + mesh.position.y, places.getZ(corner) + mesh.position.z]; }, quads);
}

// How far back the milk reaches at `x`: into the foot of the rock behind it.
function backOfMilk(x) {
  return -78 - 19 * smoothStep(12, 34, x) + 12 * smoothStep(56, 70, x);
}

// Draws the ends of the pool's sheet together, inside the rock.
function trimPool(sheet) {
  const places = sheet.geometry.getAttribute("position");
  for (let index = 0; index < places.count; index += 1) {
    const x = Math.min(MILK_RIGHT, Math.max(MILK_LEFT, places.getX(index) + sheet.position.x));
    // Left of the falls the rock comes forward.
    const back = Math.max(backOfMilk(x), -78 + 26 * smoothStep(-40, MILK_LEFT, x));
    places.setX(index, x - sheet.position.x);
    places.setZ(index, Math.max(back, places.getZ(index) + sheet.position.z) - sheet.position.z);
  }
  places.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* All of it                                                            */
/* ------------------------------------------------------------------ */

// Takes the hills in front and on the left down to a dark green under the dark
// sky (02); behind you they stay pale in the haze (09).
function shadeHills(geometry) {
  const places = geometry.getAttribute("position");
  const colours = geometry.getAttribute("color");
  for (let index = 0; index < places.count; index += 1) {
    const x = places.getX(index);
    const z = places.getZ(index);
    const behind = smoothStep(-0.35, 0.75, z / Math.hypot(x, z));
    // Paler toward the foot, where the mist stands.
    const low = smoothStep(46, -10, places.getY(index));
    const light = 0.27 + 0.55 * behind + 0.16 * low;
    colours.setXYZ(index, colours.getX(index) * light * (0.84 + 0.2 * behind), colours.getY(index) * light, colours.getZ(index) * light * (1.04 - 0.08 * behind));
  }
}

// Low hills in the haze where the cliff ends on the left, and behind it (02).
function addHills(THREE, group, quality, material) {
  const random = seededRandom(3391);
  const hills = [];
  for (let hill = 0; hill < 22; hill += 1) {
    // All round but where the flat mountain stands.
    const turn = 3.5 + (hill / 22) * 3.7 + random() * 0.16;
    const away = 470 + random() * 420;
    hills.push({ x: -Math.sin(turn) * away, z: -Math.cos(turn) * away, radiusX: 110 + random() * 150, radiusZ: 80 + random() * 80, height: 28 + random() * 62, turn: random() * 3 });
  }
  const geometry = makeHills(THREE, hills, { foot: -34, seed: 61, rings: countFor(quality, 4, 3, 2), spokes: countFor(quality, 15, 12, 9), lowColour: "#5f9a78", highColour: "#4c805e", treeHeight: 7 });
  shadeHills(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-hills";
  group.add(mesh);
}

// Called by pond-world.js; see around-kit.js for what goes in and comes out.
export async function buildAround(THREE, options) {
  const { pond, onProgress } = options;
  const quality = contentQualityFor(options.quality);
  const breathe = makePacer(options.rest);
  const random = seededRandom(SEED);
  let isStill = options.isMotionReduced === true;
  const group = new THREE.Group();
  group.name = "around-boundless-horizon";

  /* What the pond has already. */

  const gone = { value: 0 };
  const sheets = findSheets(THREE, pond, "boundless-sheet", isPaintedSheet);
  fadeWithDistance(pond, sheets, gone);
  const oldGround = findGround(pond);
  if (oldGround !== null) {
    oldGround.visible = false;
  }
  paintBrightSky(pond);
  const kept = [];

  /* The solid land. */

  const wetness = { value: 0 };
  const clock = { value: 0 };
  const sway = makeSwayUniforms();
  const surfaces = await paintSurfaces(THREE, quality, random, breathe);
  onProgress(0.25);
  const rock = makeHorizonMaterial(THREE, { surfaces, quality, wetness });
  const heap = makeHeap(THREE, "surface", 4);
  const shards = makeHeap(THREE, "phase", 1);
  const leaves = makeHeap(THREE, "uv", 2);

  // Closes the heap as one mesh; low keeps to fewer, larger ones.
  async function closeHeap(name, isLast) {
    if (quality !== "low" || isLast) {
      group.add(heap.build(rock, name));
    }
    await breathe();
  }

  const tops = addFrontCliff(heap, random, quality);
  await closeHeap("around-front-cliff", false);
  tops.push(...addLeftBank(heap, random, quality));
  addTrees(THREE, heap, leaves, random, quality);
  await closeHeap("around-left-bank", true);
  tops.push(...addRightSide(THREE, heap, shards, random, quality));
  await closeHeap("around-right-side", false);
  onProgress(0.5);
  addTerrace(THREE, heap, random, quality);
  const lawnAt = addLawn(heap, quality);
  await closeHeap("around-terrace", false);
  addCanyon(heap, quality);
  await closeHeap("around-canyon", true);
  addVeins(THREE, shards, random, countFor(quality, 26, 18, 9));
  group.add(shards.build(makeShardMaterial(THREE, clock), "around-cracks"));
  onProgress(0.62);

  /* The far horizon and the falls. */

  const day = makeDay(THREE, "#4d6a58");
  // A material that shows a picture just as it is painted.
  function shown(look) {
    return makeShownMaterial(THREE, { exposure: pond.renderLook.exposure }, day, 0.85, look);
  }
  const mountain = await makeMountain(THREE, quality, shown, breathe);
  group.add(mountain);
  addHills(THREE, group, quality, shown({ vertexColors: true }));
  await breathe();
  let falls = null;
  const pondFalls = findFalls(pond);
  if (pondFalls !== null) {
    falls = makeSteppedFalls(THREE, pondFalls, [
      // The two small falls into the hidden basin (10).
      { from: [22.4, 10, -79.4], to: [25.4, -0.1, -74.6], wide: 1.3, lag: 0.22 },
      { from: [32.4, 9.7, -84.6], to: [33.8, -0.1, -79], wide: 1.7, lag: 0.62 },
      { from: [28.6, 47, -92.6], to: [29.2, 9.4, -89], wide: 4.4, lag: 0.5 },
    ]);
    group.add(falls.mesh);
  }
  onProgress(0.78);

  /* What grows there. */

  addHangings(THREE, leaves, random, quality, tops);
  const leafMaterial = keepCardNormals(new THREE.MeshLambertMaterial({ map: paintHangingMoss(paintBlossom(paintLeaves(THREE, quality, random), random), random), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }));
  group.add(leaves.build(leafMaterial, "around-leaves"));
  await breathe();
  const stones = findStones(pond);
  if (stones !== null) {
    addStatues(THREE, group, stones, quality);
    kept.push(stones.material);
  }
  await breathe();
  const flowerMaterial = findFlowerMaterial(pond);
  tops.push(...trimBanks(pond, flowerMaterial));
  if (flowerMaterial !== null) {
    addFlowerBeds(THREE, group, flowerMaterial, random, quality);
    kept.push(flowerMaterial);
  }
  await breathe();
  const bladeMaterial = keepCardNormals(addSway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), sway, 0.07, "boundless-blades"));
  const thinned = addReedsAndFans(THREE, group, bladeMaterial, random, quality);
  const grass = placeMany(THREE, group, makeBladeTuft(THREE, random, countFor(quality, 9, 5, 4)), bladeMaterial, pickGrass(random, quality));
  grass.name = "around-grass";
  thinned.push(grass);
  onProgress(0.95);
  await breathe();

  /* The milk goes on round the corner. */

  let poolSheet = null;
  let trimmed = null;
  // Finds the pool's sheet once this stands in the scene, and trims it again
  // when another quality has given it a new shape.
  function joinTheMilk() {
    if (poolSheet === null && group.parent !== null) {
      poolSheet = group.parent.getObjectByName("water-surface");
      if (poolSheet === undefined) {
        poolSheet = null;
        return;
      }
      group.add(makeFarMilk(THREE, poolSheet.material[0], quality));
      kept.push(poolSheet.material[0]);
    }
    if (poolSheet !== null && poolSheet.geometry !== trimmed) {
      trimmed = poolSheet.geometry;
      trimPool(poolSheet);
    }
  }
  onProgress(1);

  /* What is under a place. */

  const answer = { height: 0, kind: "none", still: undefined };
  // The lowest ground there is at a place: the lawn, the rim, the milk, or far
  // down. The banks and all that stands on them are in `tops`.
  function bareHeightAt(x, z) {
    if (z > 1.2 && Math.abs(x) < 37 && z < 34) {
      if (Math.abs(x) < 12.6 && z < 13.4) {
        // The terrace; nobody falls into its joints.
        return 0;
      }
      const lawn = lawnAt(x, z, Infinity);
      if (lawn !== null) {
        return lawn;
      }
      return lawnHeightAt(x, z);
    }
    if (z > -5 && z <= 1.4 && Math.abs(x) < 19) {
      if (Math.abs(x) > 7.6) {
        return 0.5;
      }
      if (z < -3.05) {
        return 0.16;
      }
      return 0;
    }
    let height = -99;
    if (pond.isDryAt !== undefined && z < 1.4 && z > -70) {
      height = Math.max(height, WATER_LEVEL);
    }
    return height;
  }
  // What a player glides over at a place, no higher than one can climb to.
  function groundAt(x, z, nearY) {
    let ceiling = Infinity;
    if (Number.isFinite(nearY)) {
      ceiling = nearY + CLIMB;
    }
    let height = bareHeightAt(x, z);
    const stone = stoneTopAt(x, z);
    if (stone !== null && stone <= ceiling && stone > height) {
      height = stone;
    }
    for (const topAt of tops) {
      const top = topAt(x, z, ceiling);
      if (top !== null && top > height && top <= ceiling) {
        height = top;
      }
    }
    answer.still = undefined;
    answer.height = height;
    answer.kind = "land";
    if (height < WATER_LEVEL + 0.06 && z < 1.4 && z > -100 && x > MILK_LEFT && x < 72) {
      answer.kind = "water";
      answer.height = WATER_LEVEL;
      answer.still = WATER_LEVEL;
    } else if (height < -20) {
      answer.kind = "none";
      answer.height = -60;
    }
    return answer;
  }

  // The painted sheets go with the way the eye is from the angler's.
  const eye = new THREE.Vector3();
  let camera = null;
  // Works out how far the eye has left the rim.
  function followEye() {
    findCamera();
    if (camera === null) {
      return;
    }
    camera.getWorldPosition(eye);
    const away = Math.hypot((eye.x - RIM_EYE[0]) * 0.8, (eye.y - RIM_EYE[1]) * 1.5, eye.z - RIM_EYE[2]);
    gone.value = smoothStep(SHEET_NEAR, SHEET_FAR, away);
    placeMountain(mountain, eye);
    if (falls !== null) {
      falls.follow(gone.value);
    }
  }
  // Looks up the scene's camera, which pond-world.js puts beside this group.
  function findCamera() {
    if (camera !== null || group.parent === null) {
      return;
    }
    const found = group.parent.children.find((child) => { return child.isPerspectiveCamera === true; });
    if (found !== undefined) {
      camera = found;
    }
  }

  return {
    group,
    sheets,
    groundAt,
    // From the map's centre to the furthest corner of the solid land.
    groundReach: 160,
    // Moves the milk and the leaves and wets the stone. `weather` is
    // weather.js's snapshot, or null for a clear day.
    update(seconds, weather) {
      joinTheMilk();
      followEye();
      let rain = 0;
      let gust = 0;
      let cloudiness = 0;
      let storm = 0;
      let glow = 0;
      if (weather !== null && weather !== undefined) {
        rain = numberOr(weather.wetness);
        cloudiness = numberOr(weather.cloudiness);
        storm = numberOr(weather.storminess);
        glow = numberOr(weather.lightningGlow);
        if (weather.wind !== undefined) {
          gust = numberOr(weather.wind.gust);
        }
      }
      // As Fishing's pond does for its own painted things.
      day.dayLight.value = 1 - 0.36 * cloudiness - 0.08 * storm;
      day.dayHaze.value = 0.46 * cloudiness + 0.12 * storm;
      day.dayFlash.value = glow;
      wetness.value = rain;
      sway.swayRain.value = rain;
      sway.swayGust.value = gust;
      if (!isStill) {
        clock.value = seconds;
        sway.swayTime.value = seconds;
      }
    },
    // Thins the grass out when the page asks for less.
    setQuality(wanted) {
      const share = countFor(contentQualityFor(wanted), 1, 0.7, 0.35);
      for (const mesh of thinned) {
        if (mesh.userData.all === undefined) {
          mesh.userData.all = mesh.count;
        }
        mesh.count = Math.round(mesh.userData.all * share);
      }
    },
    setMotionReduced(flag) {
      isStill = flag === true;
      if (isStill) {
        clock.value = 0;
        sway.swayTime.value = 0;
      }
    },
    dispose() {
      disposeAround(group, kept);
      for (const texture of surfaces) {
        texture.dispose();
      }
    },
  };
}

// A number of the weather, or 0 where it has none.
function numberOr(value) {
  if (Number.isFinite(value)) {
    return value;
  }
  return 0;
}
