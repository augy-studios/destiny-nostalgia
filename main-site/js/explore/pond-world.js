// Explore: a pond of Fishing as a place to fly round in.
//
// createPondWorld() builds the pond from Fishing's own parts (the scenery, the
// water, the weather and the finishing of the picture) and puts a free camera
// in it. It is the world of world.js for every map of kind "pond"; the order of
// the work follows js/fishing/scene.js, which is made for somebody who stands
// still on the shore. The frames, the camera and the orbs are the stage's
// (world.js); what a pond needs for a free camera is done here: the sky,
// the rain and the lightning go along with the eye, the air gets thinner far
// away, flat pictures are put away before you see their edge, and the pond lies
// in a sea of mist (mist-sea.js). Nothing of Fishing is changed.

import { disposeObjectTree, seededRandom } from "../fishing/fish-models.js";
import { hasVexWeather, isUndergroundPond } from "../fishing/fish-data.js";
import { buildPond, WATER_LEVEL } from "../fishing/scene-ponds.js";
import { pondColourFor, supportsPostProcessing } from "../fishing/scene-post.js";
import { createWater } from "../fishing/scene-water.js";
import { applyWeatherToPond, createSceneWeather } from "../fishing/scene-weather.js";
import { judgeFrames, newAdaptation, pixelRatioFor, THREE_URL } from "../fishing/scene.js";
import { FLASH_MILLISECONDS } from "../fishing/weather.js";
import { IN_WATER_HEIGHT, RAIN_CEILING } from "./limits.js";
import { createFinish } from "./finish.js";
import { finishLookFor } from "./finish-looks.js";
import { createMistSea } from "./mist-sea.js";
import { lendWakes } from "./pond-wake.js";
import { findGround, settleOnSunkEdge, sinkAtEdge } from "./ponds/around-kit.js";
import { readSolidTops } from "./ponds/solid-tops.js";
import { createFrameCheck, forgetLevel, isGlowTooMuch, lowerQuality, rememberLevel, startingGlow, startingQuality, startingSharpness } from "./slow-device.js";
import { farView } from "./view-far.js";
import { createStage } from "./world.js";

const CONTEXT_GIVE_UP_MILLISECONDS = 3000;
// The pond's own flat mist is whole up to this height, and gone at that one.
const FLAT_MIST_WHOLE = 3;
const FLAT_MIST_GONE = 14;
// The old ground: it ends in a straight line behind the shore.
const OLD_GROUND = { halfWidth: 130, nearZ: 3, farZ: -200 };
// Land stands at least this much out of the water.
const LAND_LEAST = 0.05;
// Fog lets this much of the middle of the map through from any distance: the
// thickness of the fog times the way through it is never more than this.
const HAZE_FROM_OUTSIDE = 0.62;
// The rain fades out over this many metres under RAIN_CEILING.
const RAIN_FADE = 15;
// Fishing's rain falls in a box this far along -z of the camera it is given.
const RAIN_AHEAD = 8;
// Drops on the view only this close to the wall the waves hit (metres).
const WET_VIEW_DISTANCE = 4;
const WET_VIEW_ORDER = 60;
// A flat picture is seen whole from this angle to it on (sines), and not at all
// from below the first.
const SHEET_GONE = Math.sin((25 * Math.PI) / 180);
const SHEET_WHOLE = Math.sin((34 * Math.PI) / 180);

// The options with the level to start at: the player's, or what this device
// came down to from it (slow-device.js).
function withStartingQuality(options) {
  return Object.assign({}, options, { quality: startingQuality(options.quality) });
}

// Tidies up behind a part of the scenery that failed, whatever state it is in.
function putAway(tidy) {
  try {
    tidy();
  } catch (error) {
    console.warn("[explore] half-built scenery stayed behind", error);
  }
}

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// 0 up to `from`, 1 from `to` on, and soft between them.
function smoothStep(from, to, value) {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}

// What this browser's WebGL can do. The test context is handed back at once.
function testWebGl() {
  const answer = { hasWebGl2: false, hasPostProcessing: false };
  const context = document.createElement("canvas").getContext("webgl2");
  if (context === null) {
    return answer;
  }
  answer.hasWebGl2 = true;
  answer.hasPostProcessing = supportsPostProcessing(context);
  const loseExtension = context.getExtension("WEBGL_lose_context");
  if (loseExtension !== null) {
    loseExtension.loseContext();
  }
  return answer;
}

// Lets the browser show what has changed: resolves after the next frame, or
// soon in a hidden tab, which has no frames.
function nextFrame() {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 120);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(resolve, 0);
    });
  });
}

// A whole number from a map's id, for a run of random numbers of its own.
function seedFrom(text) {
  let seed = 7;
  for (const letter of text) {
    seed = (seed * 31 + letter.charCodeAt(0)) % 2147483647;
  }
  return seed;
}

// The new scenery round a pond, or null where there is none (yet).
async function loadAround(pondId) {
  try {
    return await import("./ponds/" + pondId + "-around.js");
  } catch (error) {
    console.warn("[explore] nothing stands round " + pondId, error);
    return null;
  }
}

// Builds the world for `map` (places.js) in `host`. The options are those of
// createWorld (world.js), and so is the result. Resolves to null when `signal`
// was aborted, and throws when the pond can't be shown at all.
export async function createPondWorld(host, wantedOptions) {
  const options = withStartingQuality(wantedOptions);
  const { map, signal } = options;
  let onProgress = options.onProgress;
  if (typeof onProgress !== "function") {
    onProgress = function ignoreProgress() {};
  }
  // Undone in reverse order by dispose(), and when building stops half way.
  const cleanups = [];
  let isDisposed = false;

  function cleanUp() {
    isDisposed = true;
    for (const cleanup of cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch (error) {
        console.warn("[explore] a clean-up failed", error);
      }
    }
  }

  function isStopped() {
    return Boolean(signal) && signal.aborted;
  }

  try {
    const engine = await buildEngine({ host, map, options, onProgress, cleanups, cleanUp, isStopped, isGone: () => { return isDisposed; }, chosenQuality: wantedOptions.quality });
    if (engine === null) {
      cleanUp();
      return null;
    }
    const world = createStage(host, engine, options);
    cleanups.push(world.dispose);
    await engine.makeReady(world);
    if (isStopped() || isDisposed) {
      world.dispose();
      return null;
    }
    onProgress(1, "light");
    return world;
  } catch (error) {
    cleanUp();
    throw error;
  }
}

// Builds the pond as an engine for the stage of world.js. Everything it makes
// puts its undoing on `cleanups`. Resolves to null when it was stopped.
async function buildEngine({ host, map, options, onProgress, cleanups, cleanUp, isStopped, isGone, chosenQuality }) {
  const pondId = map.sceneId;
  onProgress(0, "fetch");
  const abilities = testWebGl();
  if (!abilities.hasWebGl2) {
    throw new Error("This browser has no WebGL 2.");
  }
  const [THREE, aroundModule] = await Promise.all([import(THREE_URL), loadAround(pondId)]);
  if (isStopped()) {
    return null;
  }
  onProgress(0.3, "ground");
  await nextFrame();

  const state = {
    quality: options.quality,
    chosenQuality,
    isReduced: options.isMotionReduced === true,
    isContextLost: false,
    // The stage's world, once there is one.
    world: null,
    isLowering: false,
    // True once the scenery failed to move (see animate).
    isAroundStill: false,
    drawnRatio: 0,
    seconds: 0,
    width: 1,
    height: 1,
    pixelRatio: 1,
  };

  /* The renderer and Fishing's own parts. */

  const wrapper = document.createElement("div");
  wrapper.className = "fishing-scene fishing-scene-webgl";
  host.appendChild(wrapper);
  cleanups.push(() => { wrapper.remove(); });
  const renderer = new THREE.WebGLRenderer({ antialias: !abilities.hasPostProcessing, alpha: false, powerPreference: "high-performance" });
  cleanups.push(() => {
    renderer.renderLists.dispose();
    renderer.dispose();
    // Browsers allow only a few contexts, so it is handed back at once.
    renderer.forceContextLoss();
  });
  renderer.info.autoReset = false;
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.domElement.className = "fishing-canvas";
  wrapper.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  cleanups.push(() => { disposeObjectTree(scene); });
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  scene.add(camera);
  // The finishing touches on each picture (finish.js).
  let post = null;
  let sceneColourFor = null;
  if (abilities.hasPostProcessing) {
    // Fog and haze are picked as they look on the screen (js/fishing/scene.js).
    sceneColourFor = pondColourFor;
  }
  const water = createWater(THREE, scene, { pondId, quality: state.quality, camera, waterLevel: WATER_LEVEL });
  cleanups.push(() => { water.dispose(); });
  water.setReducedMotion(state.isReduced);
  const wakes = lendWakes(water);
  cleanups.push(() => { wakes.dispose(); });
  wakes.setReducedMotion(state.isReduced);
  const weatherLayer = createSceneWeather(THREE, scene, { quality: state.quality, waterLevel: WATER_LEVEL, surface: water.getSurfaceShader() });
  cleanups.push(() => { weatherLayer.dispose(); });
  weatherLayer.setReducedMotion(state.isReduced);

  onProgress(0.36, "place");
  // Two frames, so that the step is on the screen before the long block.
  await nextFrame();
  await nextFrame();
  if (isStopped()) {
    return null;
  }

  /* The pond. */

  const pond = buildPond(THREE, pondId, { quality: state.quality, isReducedMotion: state.isReduced, maximumAnisotropy: renderer.capabilities.getMaxAnisotropy(), sceneColourFor });
  cleanups.push(() => {
    scene.remove(pond.group);
    pond.dispose();
  });
  scene.add(pond.group);
  scene.fog = pond.fog;
  scene.background = new THREE.Color(pond.skyColour);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = pond.renderLook.toneMapping;
  renderer.toneMappingExposure = pond.renderLook.exposure;
  renderer.shadowMap.enabled = pond.renderLook.hasShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Nothing that casts a shadow moves, so they are drawn once.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  if (abilities.hasPostProcessing) {
    post = createFinish(THREE, renderer, {
      quality: state.quality, look: finishLookFor(map, pond.waterLook.sunDirection), isFilm: false, exposure: pond.renderLook.exposure, hasGlow: startingGlow(chosenQuality),
    });
    cleanups.push(() => { post.dispose(); });
  }
  // The pond brings an old sheet of water along; scene-water.js draws ours.
  pond.water.mesh.visible = false;
  water.setPondLook(Object.assign({}, pond.waterLook, { pondId }));
  water.lendWallWaves(pond.group);
  water.settle();
  weatherLayer.setShoreSeed(pond.shoreSeed);
  weatherLayer.setDeck(pond.deck);
  weatherLayer.setVexWeather(hasVexWeather(pondId));
  weatherLayer.setRoof(isUndergroundPond(pondId));
  hideMirrors();
  const oldGround = sinkOldGround();
  // What stands on that rim goes down with it.
  if (oldGround !== null) {
    settleOnSunkEdge(THREE, pond);
  }
  onProgress(0.6, "place");
  await nextFrame();
  if (isStopped()) {
    return null;
  }

  // A place on cliffs above the clouds says how far below it they lie.
  let sea = null;
  if (aroundModule !== null && aroundModule.MIST_SEA !== undefined) {
    sea = aroundModule.MIST_SEA;
  }
  let mist = null;
  try {
    mist = createMistSea(THREE, { map, fog: pond.fog, quality: state.quality, sea });
    cleanups.push(() => { mist.dispose(); });
    scene.add(mist.group);
  } catch (error) {
    // The sky goes on down to the bottom then, which is no reason to stay out.
    console.warn("[explore] the sea of mist failed", error);
    mist = null;
  }

  /* What stands round it. */

  let around = null;
  if (aroundModule !== null) {
    around = await buildScenery();
  }
  if (isStopped()) {
    return null;
  }
  const sheets = findSheets();
  const solidTopAt = await readTops();
  if (isStopped()) {
    return null;
  }

  // Builds the scenery round the pond. When it fails, the pond is there all the
  // same, so that comes back as null and you fly round the pond alone.
  async function buildScenery() {
    let built = null;
    try {
      built = await aroundModule.buildAround(THREE, {
        pond,
        quality: state.quality,
        isMotionReduced: state.isReduced,
        random: seededRandom(seedFrom(map.id)),
        rest: nextFrame,
        onProgress(share) {
          onProgress(0.6 + 0.25 * clamp(share, 0, 1), "place");
        },
      });
      if (built !== null) {
        scene.add(built.group);
        // One turn now, so that what would fail in the first picture fails here.
        built.update(0, null);
        cleanups.push(() => {
          scene.remove(built.group);
          built.dispose();
        });
        renderer.shadowMap.needsUpdate = true;
      }
      return built;
    } catch (error) {
      console.warn("[explore] the scenery round " + pondId + " failed", error);
      if (built !== null) {
        putAway(() => {
          scene.remove(built.group);
          built.dispose();
        });
      }
      return null;
    }
  }

  // Reads the raft, dock and blocks an orb can rest on, or null without them.
  async function readTops() {
    try {
      return await readSolidTops(THREE, pondId, pond.group, nextFrame);
    } catch (error) {
      console.warn("[explore] the raft can't be stood on", error);
      return null;
    }
  }

  // The mirrors of some ponds (js/fishing/scene-mirror.js) are only right from
  // the shore, and cover the rings. The water mirrors the sky by itself.
  function hideMirrors() {
    pond.group.traverse((object) => {
      const uniforms = materialsOf(object).map((material) => { return material.uniforms; });
      if (uniforms.some((set) => { return set !== undefined && set.picture !== undefined && set.rough !== undefined; })) {
        object.visible = false;
      }
    });
  }

  function materialsOf(object) {
    if (object.material === undefined) {
      return [];
    }
    if (Array.isArray(object.material)) {
      return object.material;
    }
    return [object.material];
  }

  // Lets the rim of the pond's ground go under the mist, so that its straight
  // edge is never seen. Returns the mesh, or null where the pond hides it.
  function sinkOldGround() {
    const ground = findGround(pond);
    if (ground === null || !ground.visible) {
      return null;
    }
    const positions = ground.geometry.getAttribute("position");
    for (let index = 0; index < positions.count; index += 1) {
      positions.setY(index, sinkAtEdge(positions.getX(index), positions.getZ(index), positions.getY(index)));
    }
    positions.needsUpdate = true;
    ground.geometry.computeVertexNormals();
    ground.geometry.computeBoundingSphere();
    return ground;
  }

  // The flat pictures that the pond's -around.js names, with the way each one
  // faces.
  function findSheets() {
    const found = [];
    if (around === null) {
      return found;
    }
    for (const root of [pond.group, around.group]) {
      root.traverse((object) => {
        if (object.isMesh !== true || !around.sheets.includes(object.name)) {
          return;
        }
        object.updateWorldMatrix(true, false);
        object.geometry.computeBoundingBox();
        const centre = object.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(object.matrixWorld);
        found.push({ object, centre, normal: facingOf(object), materials: materialsOf(object), opacities: materialsOf(object).map((material) => { return material.opacity; }), isSeeThrough: materialsOf(object).every((material) => { return material.transparent; }), share: 1 });
      });
    }
    return found;
  }

  // The way a flat picture faces, by the middle of all its triangles.
  function facingOf(object) {
    const geometry = object.geometry;
    const positions = geometry.getAttribute("position");
    const index = geometry.getIndex();
    let cornerCount = positions.count;
    if (index !== null) {
      cornerCount = index.count;
    }
    const total = new THREE.Vector3();
    const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let corner = 0; corner + 2 < cornerCount; corner += 3) {
      for (let step = 0; step < 3; step += 1) {
        let vertex = corner + step;
        if (index !== null) {
          vertex = index.getX(corner + step);
        }
        corners[step].fromBufferAttribute(positions, vertex);
      }
      total.add(corners[1].sub(corners[0]).cross(corners[2].sub(corners[0])));
    }
    return total.transformDirection(object.matrixWorld);
  }

  /* What is under a place. */

  const floor = { height: 0, kind: "none", still: WATER_LEVEL };

  // What holds an orb up at a place: the raft or a block of the pond, or else the
  // ground or the water. flight.js asks this every frame, so it fills in the same
  // object each time.
  function groundAt(pointX, pointZ, nearY) {
    const found = landAt(pointX, pointZ, nearY);
    if (solidTopAt === null) {
      return found;
    }
    const top = solidTopAt(pointX, pointZ, nearY);
    if (top === null || (found.kind === "land" && found.height >= top)) {
      return found;
    }
    floor.kind = "land";
    floor.height = top;
    return floor;
  }

  // The ground or the water at a place, without the pond's own things on it.
  function landAt(pointX, pointZ, nearY) {
    if (around !== null && around.groundAt !== null) {
      const found = around.groundAt(pointX, pointZ, nearY);
      if (found.kind === "water") {
        return waterAt(pointX, pointZ);
      }
      return found;
    }
    floor.kind = "none";
    if (oldGround === null || pointZ > OLD_GROUND.nearZ || pointZ < OLD_GROUND.farZ || Math.abs(pointX) > OLD_GROUND.halfWidth) {
      return floor;
    }
    const height = pond.heightAt(pointX, pointZ);
    if (height <= WATER_LEVEL + LAND_LEAST) {
      return waterAt(pointX, pointZ);
    }
    const sunk = sinkAtEdge(pointX, pointZ, height);
    if (sunk > WATER_LEVEL + LAND_LEAST) {
      floor.kind = "land";
      floor.height = sunk;
    }
    return floor;
  }

  // The water at a place, as it stands now.
  function waterAt(pointX, pointZ) {
    floor.kind = "water";
    floor.height = water.heightAt(pointX, pointZ);
    floor.still = WATER_LEVEL;
    return floor;
  }

  /* The orbs in the water. */

  const wakeList = [];
  const wakeRows = [];
  const wakeMoment = { deltaSeconds: 0, eye: camera.position, quality: state.quality };

  // How deep an orb at this height is in the water, 0 to 1.
  function depthAt(place) {
    const ground = groundAt(place.x, place.z, place.y);
    if (ground.kind !== "water") {
      return 0;
    }
    const above = place.y - ground.height;
    if (above < -1) {
      return 0;
    }
    return 1 - smoothStep(0.06, IN_WATER_HEIGHT, above);
  }

  // This frame's orbs, your own first (see world.js).
  function moveOrbs(records, count) {
    wakeList.length = 0;
    for (let index = 0; index < count; index += 1) {
      if (wakeRows[index] === undefined) {
        wakeRows.push({ id: "", x: 0, y: 0, z: 0, depth: 0, isOwn: false });
      }
      const row = wakeRows[index];
      const record = records[index];
      row.id = record.id;
      row.x = record.x;
      row.y = record.y;
      row.z = record.z;
      row.depth = depthAt(record);
      row.isOwn = record.isOwn;
      wakeList.push(row);
    }
  }

  /* The camera, and what goes along with it. */

  let view = farView(camera.position, map);
  const toEye = new THREE.Vector3();
  const wetView = water.group.children.find((child) => { return child.renderOrder === WET_VIEW_ORDER; });

  // Fits the sky to how far the eye sees now. The camera already stands.
  function applyFar(nextView) {
    view = nextView;
    pond.sky.mesh.position.copy(camera.position);
    pond.sky.mesh.scale.setScalar(view.skyScale);
  }

  // Puts a flat picture away while it is seen from behind, from the side, or
  // from far outside.
  function fadeSheets() {
    const nearShare = 1 - smoothStep(0.3 * map.reach, 0.5 * map.reach, view.gap);
    for (const sheet of sheets) {
      toEye.copy(camera.position).sub(sheet.centre).normalize();
      const share = nearShare * smoothStep(SHEET_GONE, SHEET_WHOLE, toEye.dot(sheet.normal));
      if (Math.abs(share - sheet.share) < 0.004 && share !== 0 && share !== 1) {
        continue;
      }
      sheet.share = share;
      if (!sheet.isSeeThrough) {
        sheet.object.visible = share > 0.5;
        continue;
      }
      sheet.object.visible = share > 0;
      sheet.materials.forEach((material, index) => {
        material.opacity = sheet.opacities[index] * share;
      });
    }
  }

  // The pond's own mist lies in flat, straight-edged strips over the water. From
  // the shore that is haze; from above it is a strip, so it goes as you rise.
  const flatMists = [];
  pond.group.traverse((object) => {
    if (object.isMesh === true && object.renderOrder === 2 && object.rotation.x === -Math.PI / 2 && object.material.transparent === true && object.material.vertexColors === true) {
      flatMists.push(object);
    }
  });

  // Comes after the weather, which sets how thick the mist is every frame.
  function liftFlatMist() {
    const above = Math.abs(camera.position.y - WATER_LEVEL);
    const share = 1 - smoothStep(FLAT_MIST_WHOLE, FLAT_MIST_GONE, above);
    for (const mesh of flatMists) {
      mesh.visible = share > 0;
      mesh.material.opacity *= share;
    }
  }

  /* The weather. */

  let weather = null;
  let weatherStops = [];
  let lastCloudiness = 0;
  let lastWetness = 0;
  // Fishing's rain and lightning are made for a camera that looks along -z.
  const rainCamera = { position: new THREE.Vector3(), rotation: { x: -0.1, y: 0, z: 0 }, fov: 62, aspect: 1 };
  const layerFrame = { snapshot: null, clock: 0, deltaSeconds: 0, camera: rainCamera, pixelHeight: 1, horizonColour: pond.fog.color, water };
  const strikeDirection = new THREE.Vector3(0, 0.3, -1).normalize();
  const layerResult = { flash: 0, lightningGlow: 0, lightningDirection: strikeDirection, isRaining: false };
  const wind = { x: 0, z: 0 };
  const litColour = new THREE.Color();

  // Follows a live weather (js/fishing/weather.js), or none.
  function setWeather(nextWeather) {
    for (const stop of weatherStops) {
      stop();
    }
    weatherStops = [];
    weather = null;
    if (nextWeather !== null && nextWeather !== undefined) {
      weather = nextWeather;
      weatherStops.push(weather.on("strike", () => {
        wake();
      }));
      weatherStops.push(weather.on("change", (snapshot) => {
        if (Math.abs(snapshot.cloudiness - lastCloudiness) > 0.02 || Math.abs(snapshot.wetness - lastWetness) > 0.02) {
          lastCloudiness = snapshot.cloudiness;
          lastWetness = snapshot.wetness;
          wake();
        }
      }));
    }
    wake();
  }
  cleanups.push(() => { setWeather(null); });

  // The weather to draw round the eye: no rain above the clouds or off the map.
  function weatherRoundEye(snapshot) {
    if (snapshot === null || snapshot.wetness <= 0) {
      return snapshot;
    }
    let share = 1 - smoothStep(RAIN_CEILING - RAIN_FADE, RAIN_CEILING, camera.position.y);
    if (view.isOutside || camera.position.y < WATER_LEVEL - 1) {
      share = 0;
    }
    // Where what falls is a cavern's dripping, there is none of it in the open.
    if (around !== null && typeof around.drynessAt === "function") {
      share *= 1 - around.drynessAt(camera.position);
    }
    if (share === 1) {
      return snapshot;
    }
    return Object.assign({}, snapshot, { wetness: snapshot.wetness * share });
  }

  // Turns a strike round the map, the same way for everybody, or it would
  // always come down in the same quarter. From outside it strikes the map.
  function turnBolt(strike) {
    const bolt = weatherLayer.bolt;
    if (!bolt.visible) {
      return;
    }
    const offsetX = bolt.position.x - rainCamera.position.x;
    const offsetZ = bolt.position.z - rainCamera.position.z;
    const angle = ((strike.seed * 2.399963) % (Math.PI * 2));
    const turnedX = offsetX * Math.cos(angle) + offsetZ * Math.sin(angle);
    const turnedZ = -offsetX * Math.sin(angle) + offsetZ * Math.cos(angle);
    let fromX = camera.position.x;
    let fromZ = camera.position.z;
    if (view.isOutside) {
      fromX = map.centre[0];
      fromZ = map.centre[2];
    }
    bolt.position.set(fromX + turnedX, bolt.position.y, fromZ + turnedZ);
    bolt.lookAt(camera.position.x, bolt.position.y, camera.position.z);
    const awayX = bolt.position.x - camera.position.x;
    const awayZ = bolt.position.z - camera.position.z;
    strikeDirection.set(awayX, Math.hypot(awayX, awayZ) * 0.3, awayZ).normalize();
  }

  // Draws this moment's weather and lights the pond by it.
  function advanceWeather(deltaSeconds) {
    let snapshot = null;
    if (weather !== null) {
      snapshot = weather.currentState();
    }
    const eye = camera.position;
    const yaw = camera.rotation.y;
    rainCamera.position.set(eye.x - Math.sin(yaw) * RAIN_AHEAD, eye.y, eye.z - Math.cos(yaw) * RAIN_AHEAD + RAIN_AHEAD);
    rainCamera.fov = camera.fov;
    rainCamera.aspect = camera.aspect;
    layerFrame.snapshot = weatherRoundEye(snapshot);
    layerFrame.clock = state.seconds;
    layerFrame.deltaSeconds = deltaSeconds;
    layerFrame.pixelHeight = renderer.domElement.height;
    const drawn = weatherLayer.update(layerFrame);
    layerResult.flash = drawn.flash;
    layerResult.lightningGlow = drawn.lightningGlow;
    layerResult.isRaining = drawn.isRaining;
    if (snapshot !== null && snapshot.strike) {
      turnBolt(snapshot.strike);
    }
    applyWeatherToPond({ pond, water, snapshot, layerResult });
    thinTheAir();
    liftFlatMist();
    let windX = 0;
    let windZ = 0;
    let cloudiness = 0;
    if (snapshot !== null) {
      cloudiness = snapshot.cloudiness;
      windX = Math.cos(snapshot.wind.angle) * snapshot.wind.strength;
      windZ = Math.sin(snapshot.wind.angle) * snapshot.wind.strength;
    }
    const share = 1 - Math.exp(-deltaSeconds * 2.5);
    wind.x += (windX - wind.x) * share;
    wind.z += (windZ - wind.z) * share;
    // 5 m/s is the strongest wind, as in js/fishing/scene.js.
    water.setWind(wind.x * 5, wind.z * 5);
    if (post !== null) {
      post.setWeather({ cloudiness, flash: layerResult.flash });
    }
    return snapshot;
  }

  // The pond has just set its fog for the weather. From outside it is thinner,
  // or the map would be lost in it.
  function thinTheAir() {
    const thinned = pond.fog.density * view.airShare;
    const clearest = HAZE_FROM_OUTSIDE / (map.reach + view.gap);
    const share = smoothStep(0, 0.35 * map.reach, view.gap + Math.max(0, camera.position.y - map.reach * 0.35));
    pond.fog.density = thinned + (Math.min(thinned, clearest) - thinned) * share;
  }

  // Drops on the view belong to somebody who stands at the wall.
  function dryTheView() {
    if (wetView === undefined || !wetView.visible) {
      return;
    }
    if (Math.abs(pond.shoreDistance(camera.position.x, camera.position.z)) > WET_VIEW_DISTANCE || camera.position.y > WATER_LEVEL + WET_VIEW_DISTANCE) {
      wetView.visible = false;
    }
  }

  /* Frames. */

  // Moves the weather, the water and the scenery on by `deltaSeconds`.
  function animate(seconds, deltaSeconds) {
    workStart = performance.now();
    state.seconds = seconds;
    wakeMoment.deltaSeconds = deltaSeconds;
    wakeMoment.quality = state.quality;
    wakes.setOrbs(wakeList, wakeMoment);
    const snapshot = advanceWeather(deltaSeconds);
    water.update(seconds, deltaSeconds);
    dryTheView();
    pond.update(seconds);
    if (around !== null && !state.isAroundStill) {
      try {
        around.update(seconds, snapshot);
      } catch (error) {
        // It stays as it stands, rather than stopping every picture after it.
        console.warn("[explore] the scenery stopped moving", error);
        state.isAroundStill = true;
      }
    }
    let mistSeconds = state.seconds;
    if (state.isReduced) {
      mistSeconds = 0;
    }
    litColour.copy(pond.sky.uniforms.cloudLit.value).lerp(pond.fog.color, 0.35);
    if (mist !== null) {
      mist.update(mistSeconds, litColour);
    }
    fadeSheets();
  }

  function draw() {
    if (state.isContextLost || isGone()) {
      return;
    }
    renderer.info.reset();
    if (post !== null) {
      post.render(scene, camera);
    } else {
      renderer.render(scene, camera);
    }
  }

  // A picture is due, also where reduced motion would rest.
  function wake() {
    if (state.world !== null) {
      state.world.requestFrame();
    }
  }

  // A picture was drawn, this many milliseconds after the last one.
  function afterDraw(milliseconds) {
    adapt(milliseconds, performance.now() - workStart);
  }

  /* Size and quality. */

  let adaptation = newAdaptation();
  adaptation.renderScale = startingSharpness(chosenQuality);
  const frameCheck = createFrameCheck();
  // When this picture's work began.
  let workStart = 0;

  function forgetFrames() {
    frameCheck.forget();
  }

  // Lowers the sharpness, then the quality, when frames come too slowly, and
  // sharpens again when they keep up. The pond itself is never built again.
  function adapt(gapMilliseconds, workMilliseconds) {
    if (state.isReduced || gapMilliseconds <= 0) {
      return;
    }
    const sample = frameCheck.add(gapMilliseconds, workMilliseconds, performance.now());
    if (sample === null) {
      return;
    }
    const action = judgeFrames(adaptation, Object.assign(sample, { quality: state.quality }));
    if (action === "downgrade") {
      // Through the stage, so that the orbs hear of it too.
      state.isLowering = true;
      state.world.setQuality(lowerQuality(state.quality));
      state.isLowering = false;
    } else if (action === "resize") {
      if (post !== null && post.hasGlow && isGlowTooMuch(state.quality, adaptation.renderScale)) {
        post.setGlow(false);
        // The orbs hear of it too, and draw their own halos again.
        state.isLowering = true;
        state.world.setQuality(state.quality);
        state.isLowering = false;
      } else {
        state.world.resize();
      }
    }
    if (action !== null) {
      rememberLevel(state.chosenQuality, state.quality, adaptation.renderScale, post === null || post.hasGlow);
    }
  }

  // Hands a quality to everything that has one. One picked in Settings is judged
  // afresh. The stage calls resize() after it.
  function setQuality(quality) {
    if (!state.isLowering) {
      state.chosenQuality = quality;
      forgetLevel();
      adaptation = newAdaptation();
      forgetFrames();
      if (post !== null) {
        post.setGlow(true);
      }
    }
    if (quality === state.quality) {
      return;
    }
    state.quality = quality;
    for (const part of [water, post, weatherLayer, pond, around, mist]) {
      if (part !== null && typeof part.setQuality === "function") {
        part.setQuality(quality);
      }
    }
  }

  // Draws with `ratio` pixels for each CSS pixel (see js/fishing/scene.js).
  function setDrawingRatio(ratio) {
    state.drawnRatio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(state.width, state.height, false);
    if (post !== null) {
      post.setSize(renderer.domElement.width, renderer.domElement.height);
    }
  }

  // Fits the picture to `width` by `height` CSS pixels. Setting a canvas' size
  // wipes it, so nothing is done when it fits already.
  function resize(width, height) {
    const ratio = pixelRatioFor(state.quality, window.devicePixelRatio, width, height, adaptation.renderScale, adaptation.isBlockyAllowed);
    if (width === state.width && height === state.height && ratio === state.drawnRatio) {
      return;
    }
    state.width = width;
    state.height = height;
    state.pixelRatio = ratio;
    setDrawingRatio(ratio);
    water.setView({ fovDegrees: camera.fov, pixelHeight: height * ratio });
  }

  /* The screenshot. */

  // True when the graphics memory has run out since this was last asked.
  function hasRunOutOfMemory(context) {
    let hasRunOut = context.isContextLost();
    let mistake = context.getError();
    while (mistake !== context.NO_ERROR) {
      if (mistake === context.OUT_OF_MEMORY) {
        hasRunOut = true;
      }
      mistake = context.getError();
    }
    return hasRunOut;
  }

  // Draws this moment with `ratio` pixels for each CSS pixel, everything on the
  // screen framed above the band along the foot. Returns a canvas or null.
  function drawPicture(ratio, bandHeightFor) {
    const context = renderer.getContext();
    const source = renderer.domElement;
    hasRunOutOfMemory(context);
    setDrawingRatio(ratio);
    const tall = state.height / (1 - bandHeightFor(source.width, source.height) / source.height);
    const wide = (tall * state.width) / state.height;
    camera.setViewOffset(state.width, state.height, (state.width - wide) / 2, 0, wide, tall);
    draw();
    if (hasRunOutOfMemory(context)) {
      return null;
    }
    const picture = document.createElement("canvas");
    picture.width = source.width;
    picture.height = source.height;
    picture.getContext("2d").drawImage(source, 0, 0);
    return picture;
  }

  // Takes a picture for js/fishing/screenshot.js: the same as capture() of
  // js/fishing/scene.js. Returns a canvas, or null.
  function capture({ longestSide, mostPixels }, bandHeightFor) {
    if (state.isContextLost || isGone()) {
      return null;
    }
    const context = renderer.getContext();
    const mostAcross = Math.min(context.getParameter(context.MAX_TEXTURE_SIZE), context.getParameter(context.MAX_RENDERBUFFER_SIZE), ...context.getParameter(context.MAX_VIEWPORT_DIMS));
    const side = Math.max(state.width, state.height);
    let picture = null;
    try {
      for (const share of [1, 0.5]) {
        if (picture === null && !context.isContextLost()) {
          // The hundredth of a pixel keeps rounding from losing a whole one.
          const wanted = Math.min((Math.min(longestSide, mostAcross) + 0.01) / side, Math.sqrt((mostPixels * share) / (state.width * state.height)));
          picture = drawPicture(Math.max(wanted, state.pixelRatio), bandHeightFor);
        }
      }
    } finally {
      camera.clearViewOffset();
      setDrawingRatio(state.pixelRatio);
      draw();
      forgetFrames();
      wake();
    }
    return picture;
  }

  /* A hidden tab, and a lost context. */

  function onVisibilityChange() {
    forgetFrames();
    if (document.visibilityState === "hidden") {
      water.settle();
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  cleanups.push(() => { document.removeEventListener("visibilitychange", onVisibilityChange); });

  let giveUpTimer = 0;
  function onContextLost(event) {
    event.preventDefault();
    state.isContextLost = true;
    clearTimeout(giveUpTimer);
    giveUpTimer = setTimeout(() => {
      if (state.isContextLost && !isGone() && typeof options.onLost === "function") {
        options.onLost();
      }
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }
  function onContextRestored() {
    clearTimeout(giveUpTimer);
    state.isContextLost = false;
    renderer.shadowMap.needsUpdate = true;
    wake();
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);
  cleanups.push(() => {
    clearTimeout(giveUpTimer);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
  });

  /* The first picture. */

  // Gets the shaders ready and draws the first picture of the stage's `world`.
  async function makeReady(world) {
    state.world = world;
    onProgress(0.86, "light");
    await nextFrame();
    if (isStopped() || isGone()) {
      return;
    }
    world.advance(0, 0);
    try {
      if (post !== null) {
        await post.warmUp(scene, camera);
      } else {
        await renderer.compileAsync(scene, camera);
      }
    } catch (error) {
      console.warn("[explore] the shaders weren't ready in time", error);
    }
    if (isStopped() || isGone()) {
      return;
    }
    onProgress(0.95, "light");
    await nextFrame();
    if (isStopped() || isGone()) {
      return;
    }
    world.drawOnce();
  }

  return {
    THREE,
    scene,
    camera,
    get hasGlowPass() {
      return post !== null && post.hasGlow;
    },
    makeReady,
    groundAt,
    applyFar,
    moveOrbs,
    animate,
    draw,
    afterDraw,
    resize,
    capture,
    setWeather,
    setQuality,
    ripple(x, z, strength) {
      water.ripple({ x, y: WATER_LEVEL, z }, { strength, size: 1 });
    },
    setMotionReduced(flag) {
      state.isReduced = flag;
      for (const part of [water, wakes, weatherLayer, pond]) {
        part.setReducedMotion(flag);
      }
      if (around !== null && typeof around.setMotionReduced === "function") {
        around.setMotionReduced(flag);
      }
    },
    setPaused(isPaused) {
      forgetFrames();
      if (isPaused) {
        water.settle();
      }
    },
    getStats() {
      return {
        quality: state.quality,
        renderScale: adaptation.renderScale,
        triangles: renderer.info.render.triangles,
        drawCalls: renderer.info.render.calls,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
      };
    },
    // The stage's dispose() comes here; what is cleaned up twice, doesn't mind.
    dispose() {
      if (!isGone()) {
        cleanUp();
      }
    },
  };
}
