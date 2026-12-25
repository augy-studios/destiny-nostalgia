// Explore: all round the Sanctified Mind, as it is in the Garden of Salvation. A
// fan of pale slabs with beds of grass stands in Vex milk on every side, with
// leaning stones round its edge and a block as big as a house floating over one
// corner. On the right a huge dark grooved wall; in front of it mossy cliffs and
// ruins; on the left islands with pale trees; behind you black spikes, loose
// spires and a bright cloud sky.
//
// The parts: -arena.js (the floor and what stands on it), -far.js (all the
// rest), -shapes.js (how they are cut) and -look.js (what they are painted with,
// the sky and the milk). The front, with the Mind itself, is Fishing's.

import { addSway, makeSwayUniforms, placeMany } from "../../fishing/scene-plants.js";
import { WATER_LEVEL, fractalNoise } from "../../fishing/scene-terrain.js";
import { keepCardNormals } from "../../fishing/ponds/edz-backdrop.js";
import { contentQualityFor, disposeAround, findSheets, makePacer } from "./around-kit.js";
import { FAN, addBeds, addFloatingBlock, addLedge, addStones, floorTopAt, grassAt, makeSlabs, pickIvy } from "./sanctified-mind-around-arena.js";
import { addBehind, addDarkWall, addIslandLeaves, addLeftSide, addMossyCliff, addRails } from "./sanctified-mind-around-far.js";
import { makeDripMaterial, makeGardenMaterial, makeShardMaterial, openTheMilk, paintDrips, paintGrass, paintLeaves, paintSkyBehind, paintSurfaces } from "./sanctified-mind-around-look.js";
import { makeBladeTuft, makeBroadPlant, makeHeap, makeIvyLeaf } from "./sanctified-mind-around-shapes.js";

// How many metres one picture of the pond's slabs covers.
const SLAB_TILE = 4;
// The milk behind the lake: half as wide as, and as far back as, the mist lets
// anything be seen, and a little under the
// end of Fishing's own sheet of it, so that no gap opens between the two.
const MILK = { halfWidth: 150, farZ: 142, nearZ: -2.6, lakeHalfWidth: 112, lakeFarZ: -158 };
// How far from an island's rim (metres) grass starts.
const RIM = 1.1;
// Anything this much higher than an orb is a wall to fly past, not ground.
const CLIMB = 5;

// One of three numbers, by quality.
function countFor(quality, high, medium, low) {
  if (quality === "high") {
    return high;
  }
  if (quality === "medium") {
    return medium;
  }
  return low;
}

// True for the pond's flat pictures: the two cliffs behind the lake and the
// upright banks of haze.
function isFlatPicture(mesh, box) {
  return isPaintedCliff(box) || mesh.name === "haze-banks";
}

// True for the size and place of one of the pond's two painted cliffs.
function isPaintedCliff(box) {
  return box.max.z < -90 && box.max.z - box.min.z < 8 && box.max.x - box.min.x > 30;
}

// Takes out of this world's copy of the pond what only works from the angler's
// place: the two painted cliffs, where real ones stand here, and the upright
// sheets of rust-coloured haze, which would cut across the milk.
function clearFlatPictures(THREE, pond) {
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true) {
      return;
    }
    if (object.name === "haze-banks") {
      const places = object.geometry.getAttribute("position");
      const colours = object.geometry.getAttribute("color");
      for (let index = 0; index < places.count; index += 1) {
        if (places.getZ(index) > -85) {
          colours.setW(index, 0);
        }
      }
    } else if (isPaintedCliff(new THREE.Box3().setFromObject(object))) {
      object.geometry.setDrawRange(0, 0);
    }
  });
}

// Lays the joints of the pond's own slabs out as a fan and lights them evenly:
// Fishing dims the stones at the angler's feet. Only this world's copy of the
// material changes.
function fanTheSlabs(material) {
  const earlier = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey();
  material.onBeforeCompile = function addFan(shader, renderer) {
    earlier.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace("vec2 slabJoint(vec2 point) {", [
        "vec2 slabJoint(vec2 worldPoint) {",
        "  vec2 fromMind = worldPoint - vec2(0.0, " + FAN.z.toFixed(1) + ");",
        "  vec2 point = vec2(atan(fromMind.x, fromMind.y) * " + FAN.radius.toFixed(1) + " + 0.35, length(fromMind) - " + FAN.radius.toFixed(1) + ");",
      ].join("\n"))
      .replace("float slabFeet = mix(1.0, 0.55, smoothstep(-2.5, -1.55, slabWorld.z));", "float slabFeet = 1.0;\nslabStone *= mix(vec3(1.0), vec3(0.8, 0.9, 0.86), smoothstep(-3.0, 9.0, slabWorld.z));")
      .replace("slabStone * vec3(0.34, 0.62, 0.6), slabStain * 0.7", "slabStone * vec3(0.46, 0.66, 0.6), slabStain * 0.62");
  };
  material.customProgramCacheKey = function cacheKey() {
    return "around-fan-" + earlierKey;
  };
  material.needsUpdate = true;
}

// The milk past the lake's own sheet: behind the floor, and out to both sides.
function makeMilk(THREE, material, quality) {
  const positions = [];
  const indices = [];
  // One flat piece, cut into `columns` by `rows`.
  function addPiece(left, right, far, near, columns, rows) {
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const pointX = left + ((right - left) * column) / columns;
        const pointZ = far + ((near - far) * row) / rows;
        positions.push(pointX, -milkDip(pointX, pointZ), pointZ);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const corner = first + row * (columns + 1) + column;
        indices.push(corner, corner + columns + 1, corner + 1, corner + 1, corner + columns + 1, corner + columns + 2);
      }
    }
  }
  const finer = countFor(quality, 2, 1, 1);
  addPiece(-MILK.halfWidth, MILK.halfWidth, MILK.nearZ, MILK.farZ, 24 * finer, 12 * finer);
  addPiece(-MILK.halfWidth, -MILK.lakeHalfWidth + 0.5, MILK.lakeFarZ, MILK.nearZ, 6, 24);
  addPiece(MILK.lakeHalfWidth - 0.5, MILK.halfWidth, MILK.lakeFarZ, MILK.nearZ, 6, 24);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-milk";
  // Just under the lake's own, so that where both lie neither flickers.
  mesh.position.y = WATER_LEVEL - 0.004;
  mesh.frustumCulled = false;
  mesh.renderOrder = -19;
  return mesh;
}

// How far (metres) the milk lies under its own level near the edge of the map:
// it goes down under the sea of mist along a wandering line, not a ruled one.
function milkDip(pointX, pointZ) {
  const across = Math.max(0, Math.abs(pointX) - 92) / 34;
  const along = Math.max(0, Math.abs(pointZ + 24) - 104) / 27;
  const wander = fractalNoise(pointX * 0.045, pointZ * 0.045, 91, 2) - 0.5;
  const share = Math.hypot(across, along) + wander * 0.9 * Math.min(1, across + along);
  return Math.max(0, share - 0.35) * 0.95;
}

// Picks where grass and flowers stand: `floorCount` on the beds, the rest on the
// ledge and the islands. Each list is one mesh, so what is behind you isn't
// drawn.
function pickTufts(random, counts, ledgeTops, islandTops) {
  // Looks for `count` good places in a box.
  function search(count, box, tall, placeAt) {
    const tufts = [];
    for (let tries = 0; tries < count * 8 && tufts.length < count; tries += 1) {
      const pointX = box[0] + random() * (box[1] - box[0]);
      const pointZ = box[2] + random() * (box[3] - box[2]);
      const height = placeAt(pointX, pointZ);
      if (height === null || random() > 0.25 + 1.2 * fractalNoise(pointX * 0.3, pointZ * 0.3, 77, 2)) {
        continue;
      }
      const size = tall * (0.34 + random() * 0.42);
      const light = 0.52 + 0.44 * random();
      tufts.push({ x: pointX, y: height - 0.05, z: pointZ, sx: size * 1.15, sy: size * (0.75 + random() * 0.6), sz: size * 1.15, rotation: random() * 6.28, tiltX: (random() - 0.5) * 0.3, tiltZ: (random() - 0.5) * 0.3, colour: [light * 1.85, light, light * 0.98] });
    }
    return tufts;
  }
  // The highest of some tops, or null.
  function highest(tops, pointX, pointZ) {
    let best = null;
    for (const topAt of tops) {
      const top = topAt(pointX, pointZ);
      if (top !== null && (best === null || top > best)) {
        best = top;
      }
    }
    return best;
  }
  // The same, but null near the rim, where tufts would stand over the edge.
  function wellInside(tops, pointX, pointZ) {
    const height = highest(tops, pointX, pointZ);
    if (height === null) {
      return null;
    }
    for (const [stepX, stepZ] of [[RIM, 0], [-RIM, 0], [0, RIM], [0, -RIM]]) {
      const beside = highest(tops, pointX + stepX, pointZ + stepZ);
      if (beside === null || Math.abs(beside - height) > RIM) {
        return null;
      }
    }
    return height;
  }
  // The same for the ledge you come in by, whose rim carries grass too.
  function onLedge(pointX, pointZ) {
    return highest(ledgeTops, pointX, pointZ);
  }
  const floor = search(counts.floor, [-26, 26, -1.4, 17], 1.05, function onBed(pointX, pointZ) {
    if (grassAt(pointX, pointZ) < 0.45) {
      return null;
    }
    return floorTopAt(pointX, pointZ);
  });
  // Thickest where you come in.
  const ledge = search(Math.round(counts.ledge * 0.8), [2.4, 26, 26.2, 36.8], 1.45, onLedge);
  ledge.push(...search(Math.round(counts.ledge * 0.2), [-8, 34, 34, 80], 1.3, onLedge));
  const left = search(counts.islands, [-90, -48, -76, -4], 1.5, function onIsland(pointX, pointZ) {
    return wellInside(islandTops, pointX, pointZ);
  });
  const right = search(Math.round(counts.islands * 0.5), [44, 73, -61, -10], 1.3, function onIsland(pointX, pointZ) {
    return wellInside(islandTops, pointX, pointZ);
  });
  return { floor, ledge, left, right };
}

// A tuft of grass: `count` pictures of it, crossed, 1 m high. All are lit from
// above, like the ground they stand on.
function makeTuftCards(THREE, count) {
  const heap = makeHeap(THREE, "uv", 2);
  const white = [1, 1, 1];
  const facing = [0, 0.9, 0.44];
  for (let card = 0; card < count; card += 1) {
    const turn = (card / count) * Math.PI;
    const x = Math.cos(turn);
    const z = Math.sin(turn);
    const net = [heap.corner(-x, 0, -z, white, [0, 0], facing), heap.corner(x, 0, z, white, [1, 0], facing), heap.corner(x, 1, z, white, [1, 1], facing), heap.corner(-x, 1, -z, white, [0, 1], facing)];
    heap.quad(net[0], net[1], net[2], net[3]);
  }
  return heap.build(null, "tuft").geometry;
}

// White lilies with pointed petals, on their stalks.
function makeLilies(THREE) {
  const heap = makeHeap(THREE, "uv", 2);
  const none = [0, 0];
  for (let flower = 0; flower < 3; flower += 1) {
    const x = Math.cos(flower * 2.1) * 0.22;
    const z = Math.sin(flower * 2.1) * 0.22;
    const high = 0.5 + flower * 0.14;
    const stalk = [heap.corner(x * 0.3 - 0.01, 0, z * 0.3, [0.05, 0.12, 0.03], none), heap.corner(x * 0.3 + 0.01, 0, z * 0.3, [0.05, 0.12, 0.03], none), heap.corner(x, high, z, [0.16, 0.26, 0.12], none)];
    heap.triangle(stalk[0], stalk[1], stalk[2]);
    for (let petal = 0; petal < 6; petal += 1) {
      const turn = petal * 1.047 + flower;
      const middle = heap.corner(x, high, z, [0.5, 0.58, 0.42], none);
      const left = heap.corner(x + Math.cos(turn - 0.28) * 0.09, high + 0.06, z + Math.sin(turn - 0.28) * 0.09, [0.75, 0.82, 0.88], none);
      const right = heap.corner(x + Math.cos(turn + 0.28) * 0.09, high + 0.06, z + Math.sin(turn + 0.28) * 0.09, [0.75, 0.82, 0.88], none);
      const tip = heap.corner(x + Math.cos(turn) * 0.19, high + 0.03, z + Math.sin(turn) * 0.19, [0.86, 0.92, 1], none);
      heap.triangle(middle, right, left);
      heap.triangle(left, right, tip);
    }
  }
  const mesh = heap.build(null, "lilies");
  return mesh.geometry;
}

// Builds the arena round the lake. `options`: { pond (from buildPond), quality,
// isMotionReduced, random (seeded), rest (async, a break for the page),
// onProgress(share) }. Returns { group, sheets, groundAt, groundReach,
// update(seconds, weather), setQuality(quality), setMotionReduced(flag),
// dispose() }, as SPEC.md section 9 wants it.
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
  group.name = "around-sanctified-mind";
  const wetness = { value: 0 };
  const clock = { value: 0 };
  const sway = makeSwayUniforms();
  const sheets = findSheets(THREE, pond, "sanctified-sheet", isFlatPicture);
  clearFlatPictures(THREE, pond);
  paintSkyBehind(pond);

  const surfaces = await paintSurfaces(THREE, quality, random, breathe);
  onProgress(0.3);
  const garden = makeGardenMaterial(THREE, { surfaces, quality, wetness, isBroken: false });
  const brokenStone = makeGardenMaterial(THREE, { surfaces, quality, wetness, isBroken: true });
  const shardMaterial = makeShardMaterial(THREE, clock);
  const heap = makeHeap(THREE, "surface", 4);
  const broken = makeHeap(THREE, "surface", 4);
  const drips = makeHeap(THREE, "uv", 2);
  const shards = makeHeap(THREE, "phase", 1);
  const leaves = makeHeap(THREE, "uv", 2);

  // Closes the heap as one mesh, so that what is out of sight isn't drawn. Low
  // keeps to few, larger ones.
  function closeHeap(name, isLast) {
    if (quality !== "low" || isLast) {
      group.add(heap.build(garden, name));
    }
  }

  /* The floor and what stands on it. */

  const paleStone = pond.group.getObjectByName("pale-stone");
  const kept = [];
  if (paleStone !== undefined) {
    fanTheSlabs(paleStone.material);
    const slabs = new THREE.Mesh(makeSlabs(THREE, random, SLAB_TILE, quality === "low"), paleStone.material);
    slabs.name = "around-slabs";
    slabs.receiveShadow = true;
    group.add(slabs);
    kept.push(paleStone.material);
  }
  await breathe();
  addBeds(heap, countFor(quality, 0.66, 1.05, 2.1));
  await breathe();
  addStones(THREE, heap, broken, shards, drips, random, quality);
  await breathe();
  addFloatingBlock(THREE, heap, broken, drips, random, quality);
  group.add(broken.build(brokenStone, "around-broken-stone"));
  await breathe();
  const ledgeTops = addLedge(THREE, heap, random, quality);
  closeHeap("around-floor", false);
  await breathe();
  onProgress(0.45);

  /* All round it. */

  const tops = ledgeTops.slice();
  tops.push(...addBehind(THREE, heap, random, quality));
  closeHeap("around-behind", true);
  await breathe();
  tops.push(...addDarkWall(heap, random, quality));
  closeHeap("around-dark-wall", false);
  await breathe();
  const rightTops = addMossyCliff(THREE, heap, shards, drips, random, quality);
  tops.push(...rightTops);
  closeHeap("around-mossy-cliff", false);
  await breathe();
  onProgress(0.6);
  const left = addLeftSide(THREE, heap, shards, drips, leaves, random, quality);
  tops.push(...left.tops);
  await breathe();
  addRails(THREE, heap, random, quality);
  closeHeap("around-left-side", true);
  await breathe();
  const shardMesh = shards.build(shardMaterial, "around-shards");
  group.add(shardMesh);
  group.add(drips.build(makeDripMaterial(THREE, paintDrips(THREE, quality, random)), "around-drips"));
  onProgress(0.72);

  /* What grows there. */

  const islandTops = left.islands.concat(rightTops.slice(2));
  addIslandLeaves(THREE, leaves, random, islandTops, countFor(quality, 90, 50, 12));
  const leafPicture = paintLeaves(THREE, quality, random);
  const leafMaterial = keepCardNormals(new THREE.MeshLambertMaterial({ map: leafPicture, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }));
  const leafMesh = leaves.build(leafMaterial, "around-leaves");
  group.add(leafMesh);
  await breathe();
  const tufts = pickTufts(random, { floor: countFor(quality, 800, 560, 300), ledge: countFor(quality, 1400, 1000, 480), islands: countFor(quality, 900, 440, 100) }, ledgeTops, islandTops);
  await breathe();
  const tuftGeometry = makeTuftCards(THREE, countFor(quality, 3, 2, 2));
  const grassPicture = paintGrass(THREE, quality, random);
  const grassMaterial = keepCardNormals(addSway(new THREE.MeshLambertMaterial({ map: grassPicture, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }), sway, 0.09, "garden-grass"));
  const grasses = [];
  if (quality === "low") {
    grasses.push(placeMany(THREE, group, tuftGeometry, grassMaterial, tufts.left.concat(tufts.right)));
  } else {
    for (const list of [tufts.left, tufts.right]) {
      grasses.push(placeMany(THREE, group, tuftGeometry, grassMaterial, list));
      await breathe();
    }
    // Lilies on the left island.
    const lilies = tufts.left.slice(0, countFor(quality, 80, 22, 0)).map((tuft) => { return Object.assign({}, tuft, { sx: 1, sy: 1, sz: 1, colour: "#ffffff" }); });
    const lilyMaterial = addSway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#141a22" }), sway, 0.1, "garden-lilies");
    placeMany(THREE, group, makeLilies(THREE), lilyMaterial, lilies);
  }
  await breathe();
  // Real blades where you can come close: long ones on the ledge, short yellowish
  // sprigs on the floor's beds.
  const bladeMaterial = keepCardNormals(addSway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), sway, 0.07, "garden-blades"));
  const ledgeGrass = placeMany(THREE, group, makeBladeTuft(THREE, random, countFor(quality, 10, 8, 6)), bladeMaterial, tufts.ledge.map(function longBlades(tuft) {
    let colour = [tuft.colour[1] * 1.2, tuft.colour[1] * 0.82, tuft.colour[1] * 0.85];
    if (random() < 0.05) {
      // A few have gone white.
      colour = [4.4, 2.6, 7];
    }
    return Object.assign({}, tuft, { sx: tuft.sy * 1.1, sz: tuft.sy * 1.1, sy: tuft.sy * 1.15, colour });
  }));
  ledgeGrass.name = "around-ledge-grass";
  const sprigs = placeMany(THREE, group, makeBladeTuft(THREE, random, countFor(quality, 6, 5, 5)), bladeMaterial, tufts.floor.map(function sprig(tuft) {
    return Object.assign({}, tuft, { sx: tuft.sy, sz: tuft.sy, colour: [tuft.colour[1] * 3.4, tuft.colour[1] * 2.1, tuft.colour[1] * 1.3] });
  }));
  sprigs.name = "around-sprigs";
  grasses.push(ledgeGrass, sprigs);
  await breathe();
  // Ivy over the ledge's rim, and broad plants among its grass.
  const ivyMaterial = keepCardNormals(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const ivy = placeMany(THREE, group, makeIvyLeaf(THREE), ivyMaterial, pickIvy(random, countFor(quality, 1200, 620, 330)));
  ivy.name = "around-ivy";
  const broad = tufts.ledge.filter(function someTufts(tuft, index) { return index % 9 === 0; }).map(function plant(tuft) {
    return { x: tuft.x + 0.4, y: tuft.y + 0.02, z: tuft.z + 0.2, scale: 0.5 + tuft.sy * 0.5, rotation: tuft.rotation, colour: [0.8, 0.8, 0.8] };
  });
  placeMany(THREE, group, makeBroadPlant(THREE), ivyMaterial, broad).name = "around-broad-plants";
  onProgress(0.92);
  await breathe();

  /* The milk goes all the way round. */

  let milk = null;
  let lakeSheet = null;
  let sunkShape = null;
  // Sends the rim of the lake's own sheet down as well. Another quality gives
  // the lake a new shape, so this looks again every frame.
  function sinkLakeRim() {
    if (lakeSheet === null || lakeSheet.geometry === sunkShape) {
      return;
    }
    sunkShape = lakeSheet.geometry;
    const places = sunkShape.getAttribute("position");
    for (let index = 0; index < places.count; index += 1) {
      places.setY(index, places.getY(index) - milkDip(places.getX(index) + lakeSheet.position.x, places.getZ(index) + lakeSheet.position.z));
    }
    places.needsUpdate = true;
  }

  // The lake's own sheet is found from the scene, once this stands in it.
  function joinTheMilk() {
    if (milk !== null || group.parent === null) {
      return;
    }
    group.parent.traverse(function look(object) {
      if (milk === null && object.isMesh === true && object.name === "water-surface") {
        openTheMilk(object);
        lakeSheet = object;
        milk = makeMilk(THREE, object.material[0], quality);
        kept.push(object.material[0]);
      }
    });
    if (milk !== null) {
      group.add(milk);
    }
  }
  onProgress(1);

  /* What is under a place. */

  const answer = { height: 0, kind: "none", still: undefined };
  function groundAt(pointX, pointZ, nearY) {
    let height = WATER_LEVEL;
    const floor = floorTopAt(pointX, pointZ);
    if (floor !== null) {
      height = floor;
    }
    for (const topAt of tops) {
      const top = topAt(pointX, pointZ);
      if (top !== null && top > height && (nearY === undefined || top < nearY + CLIMB)) {
        height = top;
      }
    }
    answer.height = height;
    answer.kind = "land";
    answer.still = undefined;
    if (height < WATER_LEVEL + 0.05) {
      answer.height = WATER_LEVEL;
      answer.still = WATER_LEVEL;
      answer.kind = "water";
    }
    return answer;
  }

  return {
    group,
    sheets,
    groundAt,
    // From the map's centre to the furthest corner of what stands here.
    groundReach: 200,
    // Moves the leaves and the lights, and wets the stone. `weather` is
    // weather.js's snapshot, or null for a clear night.
    update(seconds, weather) {
      joinTheMilk();
      sinkLakeRim();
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
      if (!isStill) {
        clock.value = seconds;
        sway.swayTime.value = seconds;
      }
    },
    // Thins the grass out when the page asks for less.
    setQuality(wanted) {
      const share = countFor(contentQualityFor(wanted), 1, 0.7, 0.35);
      for (const grass of grasses) {
        if (grass.userData.all === undefined) {
          grass.userData.all = grass.count;
        }
        grass.count = Math.round(grass.userData.all * share);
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
