// The 3D cave of Iatros, "The Chambers", modelled after pictures of the real one: the floating
// ring over its hourglass, three areas round a bottomless blue drop, the great arch, and the light
// that falls through a hole in the roof. Everything is made in code; nothing is loaded but Three.js.
//
//   const room = await createRoom(host, { quality, isMotionReduced, onPress });
//   room.update(view, time);   // the view of js/games/iatros-view.js and the game's time
//   room.noteFour();           // the count is on four: everybody is thrown up a little
//   room.shoot(what);          // "minotaur", "imps", "fire" or "cube": a shot of the player's
//   room.setMotionReduced(flag); room.resize(); room.destroy(); room.isWebGl();
//
// onPress(target, event) hears of taps on things, as { k, ... } like a move of the rules. A tap on a
// cube or a platform counts from the moment the finger comes down, because it's judged by the beat.
//
// The count never waits for this room: it only reads what it's given and draws when it can.
//
// Helpers: -scene-paint (the surfaces' pictures), -scene-shade (light, shadow and air), -scene-build
// (the builder and the noise), -scene-cave, -scene-machine, -scene-figures, -scene-light (everything
// that glows), -scene-solids (what stands in the camera's way) and -scene-glow (the finish of each
// frame).

import { createSharpness } from "./room-detail.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";
import { createBuilder, seededRandom } from "./iatros-scene-build.js";
import { AREAS, buildCave, PLATES } from "./iatros-scene-cave.js";
import { createFigures } from "./iatros-scene-figures.js";
import { createGlow } from "./iatros-scene-glow.js";
import { createLights, diamondLines, fallGeometry, lineGeometry, RING_LOOKS, shaftGeometry, speckGeometry } from "./iatros-scene-light.js";
import { buildHoop, buildMachine, buildPlatform, climbPath, CRYSTAL, GAP_RISE, PILLARS, POT, RING, ringLightGeometry, wireCubeGeometry } from "./iatros-scene-machine.js";
import { createPictures } from "./iatros-scene-paint.js";
import { createShade, HOLE } from "./iatros-scene-shade.js";
import { createSolids } from "./iatros-scene-solids.js";

const DETAIL = { high: 1, medium: 0.55, low: 0.27 };
const SHAFT_COUNTS = { high: 26, medium: 20, low: 12 };
const SPECK_SHARES = { high: 1, medium: 0.7, low: 0.4 };
const EXPOSURE = 1.04;
// With reduced motion a slow device rests this many times as long as its last picture took, so
// that the pictures never hold up the beat.
const STILL_REST_SHARE = 4;
const MOST_STILL_REST = 6000;
const VIEW_ANGLE = 60;
const NARROW_VIEW_ANGLE = 74;
// Closer up on the pillar while you wait for its cube, so that it fills more than half the picture.
const PILLAR_VIEW_ANGLE = 40;
const NARROW_WIDTH = 520;
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;

// Where the player stands and looks while things are gathered, in each area. The ring and its
// hourglass are always in the picture.
const STANDS = [
  { eye: [10, 10.4, 27.5], look: [4.4, 4.6, 0] },
  { eye: [12, 7.2, -37.4], look: [2.8, 4, -4] },
  { eye: [-42.5, -2.2, -1], look: [-4, 4.4, -1.6] },
];
// Where the player stands to shoot at the pillar of their area.
const BUILD_EYES = [[16, 9.4, 21.5], [8.5, 5.6, -30.5], [-29, -2.6, -7]];
// Near enough in the fight that Iatros fills the picture, and low, so that he towers over you.
const DAMAGE_EYES = [[13.2, 8.6, 21.4], [14.4, 4.3, -30.4], [-36, -3.2, 1.2]];
// How far the platforms you aren't standing on tip over, as angles, and how quickly they level out.
const PLATFORM_TILTS = [[0.44, 0.3], [-0.36, 0.42], [0.3, -0.5], [-0.48, -0.26], [0.52, -0.2]];
const LEVEL_OUT_SPEED = 9;
const GLIDE_MILLISECONDS = 300;
// Half a platform's height.
const PLATFORM_HALF = 1.25;
const THROW_MILLISECONDS = 620;
const RING_JUMP_MILLISECONDS = 1000;
const SHOT_MILLISECONDS = 170;
const BURST_MILLISECONDS = 620;
const FORM_MILLISECONDS = 300;
const RED_GLOW_MILLISECONDS = 500;
const TAP_REACH_PIXELS = 24;
const DRAG_PIXELS = 12;

function mixed(from, to, share) {
  return from + (to - from) * share;
}
function smooth(share) {
  const held = Math.min(1, Math.max(0, share));
  return held * held * (3 - 2 * held);
}

// Builds the room inside `host`. Throws when there's no WebGL 2 or no Three.js, and then the
// screen plays without a room.
// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, labels, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = null, explorer = null } = {}) {
  if (!canUseWebGl2()) {
    throw new Error("no WebGL 2");
  }
  const THREE = await loadThree();
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:absolute;inset:0;";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  // It shows itself with its first picture, not as a black box while the room is built.
  canvas.style.visibility = "hidden";
  wrapper.append(canvas);
  const tagLayer = document.createElement("div");
  tagLayer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;";
  wrapper.append(tagLayer);
  host.append(wrapper);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false;
  renderer.setClearColor(0x02040c, 1);
  const sharpness = createSharpness(renderer, () => {
    applySize();
  });

  let width = 1;
  let height = 1;
  let isReduced = Boolean(isMotionReduced);
  let isDestroyed = false;
  // On another page of the site the room has no size, and nothing is drawn.
  let isOutOfSight = false;
  let frameRequest = null;
  let stillTimer = null;
  // How long to wait before the next still picture, in milliseconds.
  let stillRest = 0;
  let previousFrameAt = performance.now();
  let testCamera = null;

  // What is shown, and the things that run by themselves for a moment.
  const shown = {
    view: null,
    gameTime: 0,
    gameTimeAt: performance.now(),
    // The sides of every platform since the round began.
    lanes: [],
    lanesRound: -1,
    formedAt: -Infinity,
    fourAt: -Infinity,
    shotAt: -Infinity,
    shotTo: null,
    ringJumpAt: -Infinity,
    // When each pillar's cube burst, and when the pillars glowed red.
    burstAt: [-Infinity, -Infinity, -Infinity],
    redAt: -Infinity,
    // Where the climber glides from.
    glideFrom: null,
    glideAt: -Infinity,
    stood: null,
  };

  const random = seededRandom(20251);
  const pictures = createPictures(THREE, renderer, quality);
  const shade = createShade(THREE, { renderer, pictures, quality });
  const { uniforms } = shade;
  const lights = createLights(THREE, uniforms);
  // Explore has finishing touches of its own (js/explore/finish.js).
  let glow = null;
  if (explorer === null) {
    glow = createGlow(THREE, renderer, { quality, exposure: EXPOSURE });
  } else {
    glow = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VIEW_ANGLE, 1, 0.1, 260);

  function addPieces(parent, builder) {
    return builder.finish().map(({ surface, geometry }) => {
      const mesh = new THREE.Mesh(geometry, shade.get(surface));
      parent.add(mesh);
      return mesh;
    });
  }
  function addLight(parent, geometry, material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    parent.add(mesh);
    return mesh;
  }

  /* What stands still. */

  // Gives the page a moment between two pieces of work, for Explore's loading screen.
  async function restForExplorer() {
    if (explorer !== null) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }
  await restForExplorer();
  const builder = createBuilder(THREE, random, DETAIL[quality]);
  const { lamps } = buildCave(THREE, builder, random);
  await restForExplorer();
  lamps.push(...buildMachine(THREE, builder, random));
  await restForExplorer();
  const solids = createSolids();
  for (const { geometry } of addPieces(scene, builder)) {
    solids.add(geometry.getAttribute("position").array);
  }

  const ring = new THREE.Group();
  ring.position.set(...RING.at);
  ring.rotation.set(0.05, RING.turn, 0.03);
  buildHoop(THREE, builder, random);
  addPieces(ring, builder);
  scene.add(ring);
  shade.drawShadows(scene);
  await restForExplorer();

  /* The ring's light. */

  const strips = lights.plain([1, 1, 1]);
  addLight(ring, ringLightGeometry(THREE, random), strips);
  const veilValues = { uColour: { value: new THREE.Vector3() }, uStrength: { value: 1 }, uAbove: { value: 0 }, uCover: { value: 0.5 } };
  // Smoke goes behind the other lights, so that it doesn't hide the strips and the sparks.
  function addVeil(parent, geometry, kind) {
    const mesh = addLight(parent, geometry, lights.veil(kind, veilValues));
    mesh.renderOrder = 4;
    return mesh;
  }
  const film = new THREE.CircleGeometry(RING.radius - 0.1, 48);
  addVeil(ring, film, 0);
  const haze = addVeil(ring, new THREE.CircleGeometry(RING.radius * 1.5, 40), 3);
  haze.position.set(0, -3.2, 0);
  // It pours on for more than five metres under the hoop, right through the collar.
  const fallMesh = addVeil(scene, fallGeometry(THREE, { radius: RING.radius * 0.84, height: 8, footRadius: 3.7, depth: 0.7, waist: 0.2 }), 1);
  fallMesh.position.set(0, -1.1, 0);
  fallMesh.rotation.y = RING.turn;
  const riseMesh = addVeil(scene, fallGeometry(THREE, { radius: RING.radius * 0.6, height: 15, footRadius: RING.radius * 0.9, depth: 0.3 }), 2);
  riseMesh.position.set(...RING.at);
  riseMesh.rotation.y = RING.turn;
  riseMesh.scale.z = 0.16;
  const potSurface = addLight(scene, new THREE.CircleGeometry(POT.radius - 0.4, 40), lights.plain([0.1, 0.75, 0.85]));
  potSurface.rotation.x = -Math.PI / 2;

  /* The light through the roof, dust, sparks and sand. */

  const sky = addLight(scene, new THREE.CircleGeometry(34, 40), lights.plain([0.36, 0.95, 1.4]));
  sky.position.set(HOLE[0], HOLE[1] + 4.5, HOLE[2]);
  sky.rotation.x = Math.PI / 2;
  addLight(scene, shaftGeometry(THREE, random, SHAFT_COUNTS[quality]), lights.shafts());
  const speckScale = { value: 1 };
  function addSpecks(count, make) {
    const list = Array.from({ length: Math.round(count * SPECK_SHARES[quality]) }, make);
    const points = new THREE.Points(speckGeometry(THREE, random, list), lights.specks(speckScale));
    points.frustumCulled = false;
    points.renderOrder = 6;
    scene.add(points);
    return points;
  }
  // Gold sparks in the veil.
  addSpecks(300, () => {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * RING.radius * 1.02;
    const x = Math.cos(angle) * far;
    return {
      at: [x * Math.cos(RING.turn), RING.at[1] + Math.sin(angle) * far * 0.9 + 0.6, -x * Math.sin(RING.turn)],
      way: [(random() - 0.5) * 2, -4 - random() * 6, (random() - 0.5) * 2],
      size: 0.06 + random() * 0.12,
      speed: 0.07 + random() * 0.1,
      sway: 0.25,
      colour: [2.1, 0.95 + random() * 0.4, 0.16],
    };
  });
  // Grains of sand that run from the collar into the pot.
  const sand = addSpecks(170, () => {
    const angle = random() * Math.PI * 2;
    const far = random() * 0.34;
    return { at: [Math.cos(angle) * far, 1.5, Math.sin(angle) * far], way: [0, POT.at[1] - 0.8, 0], size: 0.04 + random() * 0.05, speed: 0.55 + random() * 0.4, colour: [2.2, 1.45, 0.6] };
  });
  // Dust and grey flakes everywhere.
  addSpecks(420, () => {
    const bright = 0.12 + random() * random() * 0.6;
    return { at: [(random() - 0.5) * 96, random() * 40 - 9, (random() - 0.5) * 96 - 6], way: [(random() - 0.5) * 7, -3 - random() * 4, (random() - 0.5) * 7], size: 0.045 + random() * 0.1, speed: 0.016 + random() * 0.03, sway: 0.6, colour: [bright * 0.7, bright * 0.95, bright * 1.2] };
  });

  // Tiny lamps on the machines: most turquoise, some red.
  for (const [colour, wanted] of [[[0.35, 1.9, 1.9], 0], [[2.4, 0.2, 0.2], 1]]) {
    const spots = lamps.filter((spot, index) => {
      return Number(index % 3 === 0) === wanted;
    });
    addLight(scene, lineGeometry(THREE, spots.map(([x, y, z]) => { return [[x, y - 0.09, z], [x, y + 0.09, z], 0.09]; })), lights.plain(colour));
  }
  // The red strip of light over the hanging cage.
  addLight(scene, lineGeometry(THREE, [[[-36, 22.6, -24], [-33, 23.2, -23], 0.2], [[-33, 23.2, -23], [-30, 22.7, -24], 0.2]]), lights.plain([2.2, 0.35, 0.25]));

  /* What the game moves. */

  // The figure over the lit plate.
  const diamond = addLight(scene, lineGeometry(THREE, diamondLines()), lights.plain([1.5, 1.7, 2]));
  // The crystal under the pot.
  const crystalMaterial = lights.plain([1, 1, 1]);
  const crystal = addLight(scene, new THREE.IcosahedronGeometry(0.62, 0), crystalMaterial);
  crystal.position.set(...CRYSTAL);
  crystal.scale.set(0.8, 1.25, 0.8);

  // Nine cubes of light in the pillars' gaps. They share a shape, and each area its own colour.
  const wireGeometry = wireCubeGeometry(THREE, random);
  const cubes = PILLARS.map((pillar) => {
    const material = lights.plain([1.4, 1.55, 1.8]);
    return [0, 1, 2].map((level) => {
      const mesh = addLight(scene, wireGeometry, material);
      mesh.position.set(pillar.at[0], pillar.at[1] + level * GAP_RISE, pillar.at[2]);
      mesh.rotation.y = pillar.turn + 0.5 + level * 0.2;
      return mesh;
    });
  });
  function cubePlace(area, level) {
    const [x, y, z] = PILLARS[area].at;
    return [x, y + level * GAP_RISE, z];
  }

  // The platforms: the last one they stand on and three new ones.
  buildPlatform(builder, random);
  const [{ geometry: platformGeometry }] = builder.finish();
  const platforms = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(platformGeometry, shade.get("circuit"));
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  // The frame round the next platform.
  const nextMaterial = lights.plain([1.6, 1.2, 0.4]);
  const nextFrame = addLight(scene, lineGeometry(THREE, [[-1.75, -1.75], [1.75, -1.75], [1.75, 1.75], [-1.75, 1.75]].map(([x, z], index, all) => {
    const [nextX, nextZ] = all[(index + 1) % 4];
    return [[x, PLATFORM_HALF + 0.12, z], [nextX, PLATFORM_HALF + 0.12, nextZ], 0.09];
  })), nextMaterial);

  // The white cube on the third platform, in thin upright lines.
  const whiteCube = new THREE.Group();
  scene.add(whiteCube);
  const whiteMaterial = lights.plain([1.1, 1.25, 1.4]);
  addLight(whiteCube, new THREE.BoxGeometry(0.62, 0.62, 0.62), lights.plain([0.34, 0.4, 0.46]));
  addLight(whiteCube, wireCubeGeometry(THREE, random, { size: 0.78, thick: 0.035 }), whiteMaterial);
  const uprights = addLight(whiteCube, lineGeometry(THREE, Array.from({ length: 15 }, () => {
    const x = (random() - 0.5) * 1.7;
    const z = (random() - 0.5) * 1.7;
    const high = 0.6 + random() * 2.2;
    const low = (random() - 0.7) * 0.9;
    return [[x, low, z], [x, low + high, z], 0.022 + random() * 0.02];
  })), whiteMaterial);

  const figures = createFigures(THREE, { scene, shade, lights, random, detail: DETAIL[quality], quality });

  // A shot: one thin streak, and white sparks where it hits.
  const streakMaterial = lights.plain([1.6, 1.5, 1.2]);
  const streak = addLight(scene, new THREE.BoxGeometry(1, 1, 1), streakMaterial);
  streak.visible = false;
  const spark = addLight(scene, lineGeometry(THREE, Array.from({ length: 11 }, () => {
    const way = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return [way.clone().multiplyScalar(0.1 + random() * 0.2).toArray(), way.clone().multiplyScalar(0.4 + random() * 0.7).toArray(), 0.03];
  })), streakMaterial);
  spark.visible = false;
  // The ring of dust and light on the ground after a slam.
  const wave = addLight(scene, new THREE.RingGeometry(0.9, 1, 56), lights.plain([0.4, 1.4, 1.5]));
  wave.rotation.x = -Math.PI / 2;
  wave.visible = false;

  /* Time and places. */

  function gameNow() {
    return shown.gameTime + performance.now() - shown.gameTimeAt;
  }
  // How far something that began at `since` and takes `length` has got, from 0 to 1.
  function shareSince(since, length) {
    return Math.min(1, Math.max(0, (performance.now() - since) / length));
  }

  // The platforms that hang there: which one is stood on, and where the next ones are. Every one is
  // { spot, on, right }, with the way its climb goes.
  function climbPlaces(view) {
    if (view.lit === null) {
      return { path: [], first: 0, standing: -1 };
    }
    const path = climbPath(view.lit, shown.lanes);
    const first = Math.max(0, shown.lanes.length - 3);
    let standing = first - 1;
    if (view.platforms !== null) {
      standing += view.step;
      if (view.areOldPlatforms) {
        standing = path.length - 1;
      }
    }
    return { path, first, standing };
  }
  function plateSpot(area) {
    return PLATES[area].at;
  }
  // Where the climber's feet are.
  function climberSpot(view) {
    const { path, standing } = climbPlaces(view);
    if (standing < 0 || path[standing] === undefined) {
      return plateSpot(view.lit);
    }
    return path[standing].spot;
  }
  // Where the climber is on the way from one platform to the next.
  function climberNow(view) {
    const target = climberSpot(view);
    if (shown.glideFrom === null || isReduced) {
      return target;
    }
    const share = shareSince(shown.glideAt, GLIDE_MILLISECONDS);
    const hop = Math.sin(share * Math.PI) * 1.1;
    return target.map((value, axis) => {
      return mixed(shown.glideFrom[axis], value, smooth(share)) + hop * Number(axis === 1);
    });
  }

  function isUpThere(view) {
    return view.phase === "climb" && view.area === view.lit && (view.role === "all" || view.role === "climber") && view.hasBuff && shown.lanes.length > 0;
  }

  /* What is new since the last view. */

  function noticeChanges(previous, view) {
    if (view.round !== shown.lanesRound || view.phase !== "climb") {
      shown.lanes = [];
      shown.lanesRound = view.round;
      shown.stood = null;
      shown.glideFrom = null;
    }
    if (view.platforms !== null) {
      const lanes = view.platforms.map(({ lane }) => { return lane; });
      let level = view.level;
      if (view.areOldPlatforms) {
        level -= 1;
      }
      while (shown.lanes.length < level * 3) {
        shown.lanes.push(1);
      }
      const isNew = shown.lanes.length <= level * 3;
      shown.lanes = shown.lanes.slice(0, level * 3).concat(lanes);
      if (isNew) {
        shown.formedAt = performance.now();
      }
    }
    if (view.phase === "climb") {
      const spot = climberSpot(view);
      const key = spot.join(" ");
      if (shown.stood !== null && shown.stood.key !== key) {
        shown.glideFrom = shown.stood.spot;
        shown.glideAt = performance.now();
      }
      shown.stood = { key, spot };
    }
    if (previous === null) {
      return;
    }
    view.pillars.forEach((pillar, index) => {
      const before = previous.pillars[index];
      if (before !== undefined && (pillar.broken > before.broken || (pillar.hasShot && !before.hasShot))) {
        shown.burstAt[pillar.pillar] = performance.now();
      }
    });
    const event = view.lastEvent;
    const old = previous.lastEvent;
    if (event !== null && (old === null || old.at !== event.at || old.kind !== event.kind || old.seat !== event.seat)) {
      if (event.kind === "poured" && event.seat === view.you) {
        shown.ringJumpAt = performance.now();
      } else if (["tooEarly", "tooLate", "missing"].includes(event.kind)) {
        shown.redAt = performance.now();
      }
      figures.noteEvent(event, view);
    }
  }

  /* Drawing. */

  const eye = new THREE.Vector3(...STANDS[0].eye);
  const look = new THREE.Vector3(...STANDS[0].look);
  const wantedEye = new THREE.Vector3();
  const wantedLook = new THREE.Vector3();
  let isPlaced = false;

  let wantedAngle = VIEW_ANGLE;

  // Where the camera wants to be, by what the player does.
  function aimCamera(view) {
    wantedAngle = wideAngle();
    const stand = STANDS[view.area];
    wantedEye.set(...stand.eye);
    wantedLook.set(...stand.look);
    if (view.phase === "damage" && view.boss !== null) {
      wantedEye.set(...DAMAGE_EYES[view.area]);
      const boss = figures.bossPlace();
      wantedLook.set(mixed(boss[0], stand.look[0], 0.12), boss[1] + 3.4, mixed(boss[2], stand.look[2], 0.12));
      return;
    }
    if (view.phase === "done" && view.isBossDown && figures.bossArea() !== null) {
      // One last look at him where he fell.
      const boss = figures.bossPlace();
      wantedEye.set(...DAMAGE_EYES[figures.bossArea()]);
      wantedLook.set(boss[0], boss[1] + 1.8, boss[2]);
      return;
    }
    if (view.phase !== "climb") {
      return;
    }
    const isBuilding = view.role === "builder" && view.area === view.pillar;
    if (isBuilding) {
      const { broken } = view.pillars.find(({ pillar }) => { return pillar === view.pillar; });
      wantedEye.set(...BUILD_EYES[view.area]);
      const cube = cubePlace(view.area, Math.min(2, broken));
      wantedLook.set(cube[0], mixed(cube[1], PILLARS[view.area].at[1] + GAP_RISE * 0.8, 0.5), cube[2]);
      return;
    }
    if (view.role !== "all" && view.role !== "climber") {
      return;
    }
    if (view.area !== view.lit) {
      return;
    }
    const isWaitingForCubes = view.hasBuff && (view.platforms === null || view.areOldPlatforms);
    if (isWaitingForCubes) {
      // Turn to the pillar: a step back on the plate, so that both show, but at the edge of a platform,
      // which would hide the lower cubes.
      const feet = climberNow(view);
      const cube = cubePlace(view.lit, Math.min(2, view.level));
      const way = new THREE.Vector3(feet[0] - cube[0], 0, feet[2] - cube[2]).normalize();
      let back = 5.6;
      let up = 3.4;
      if (view.areOldPlatforms) {
        back = -0.5;
        up = 2.7;
      }
      wantedEye.set(feet[0] + way.x * back, feet[1] + up, feet[2] + way.z * back);
      const middle = PILLARS[view.lit].at[1] + GAP_RISE;
      wantedLook.set(cube[0], mixed(middle, cube[1], 0.3) - 0.8, cube[2]);
      wantedAngle = PILLAR_VIEW_ANGLE;
      keepClear(feet);
      return;
    }
    if (isUpThere(view)) {
      const feet = climberNow(view);
      const { path, standing } = climbPlaces(view);
      const { spot: next, on } = path[Math.min(path.length - 1, standing + 1)];
      wantedEye.set(feet[0] - on[0] * 6, feet[1] + 4, feet[2] - on[2] * 6);
      wantedLook.set(mixed(feet[0], next[0], 0.75), mixed(feet[1], next[1], 0.6) + 0.6, mixed(feet[2], next[2], 0.75));
      keepClear(feet);
      return;
    }
    // Run to the plate.
    const plate = plateSpot(view.lit);
    wantedLook.set(mixed(plate[0], stand.look[0], 0.35), plate[1] + 2.2, mixed(plate[2], stand.look[2], 0.35));
  }

  // How wide the picture is taken when nothing asks for a closer look.
  function wideAngle() {
    if (width < NARROW_WIDTH) {
      return NARROW_VIEW_ANGLE;
    }
    return VIEW_ANGLE;
  }
  // Pulls the camera in towards the climber when rock or a machine stands between them.
  function keepClear(feet) {
    const head = [feet[0], feet[1] + 2, feet[2]];
    const free = solids.freeShare(head, wantedEye.toArray());
    wantedEye.set(mixed(head[0], wantedEye.x, free), mixed(head[1], wantedEye.y, free), mixed(head[2], wantedEye.z, free));
  }

  function setAngle(angle) {
    if (Math.abs(camera.fov - angle) > 0.01) {
      camera.fov = angle;
      camera.updateProjectionMatrix();
      speckScale.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
  }

  function moveCamera(view, delta) {
    aimCamera(view);
    if (!isPlaced || isReduced) {
      eye.copy(wantedEye);
      look.copy(wantedLook);
      setAngle(wantedAngle);
      isPlaced = true;
    } else {
      const share = 1 - Math.exp(-delta * 5.5);
      eye.lerp(wantedEye, share);
      look.lerp(wantedLook, share);
      setAngle(mixed(camera.fov, wantedAngle, share));
    }
    camera.position.copy(eye);
    const aim = look.clone();
    if (!isReduced) {
      // Through the ring and out again.
      const jump = shareSince(shown.ringJumpAt, RING_JUMP_MILLISECONDS);
      if (jump < 1) {
        const near = Math.sin(jump * Math.PI);
        camera.position.lerp(new THREE.Vector3(...RING.at), near * 0.93);
        aim.lerp(new THREE.Vector3(RING.at[0] - eye.x * 0.6, RING.at[1] - 3, RING.at[2] - eye.z * 0.6), near);
      }
      // Diastole throws everybody up on four.
      let throwHeight = 0;
      if (view.phase === "climb" && view.isParty === false) {
        throwHeight = 0.3;
      }
      if (view.phase === "climb" && isUpThere(view)) {
        throwHeight = 0.7;
      }
      const thrown = Math.sin(shareSince(shown.fourAt, THROW_MILLISECONDS) * Math.PI) * throwHeight;
      const breath = Math.sin(uniforms.uSeconds.value * 0.7) * 0.05;
      camera.position.y += thrown + breath;
      aim.y += thrown * 0.6 + breath * 0.5;
    }
    camera.lookAt(aim);
    if (testCamera !== null) {
      setAngle(testCamera.angle);
      camera.position.set(...testCamera.eye);
      camera.lookAt(new THREE.Vector3(...testCamera.look));
    }
    camera.updateMatrixWorld();
  }

  function setLamp(index, place, colour, reach) {
    if (index >= uniforms.uLampPlace.value.length) {
      return;
    }
    uniforms.uLampPlace.value[index].set(...place);
    uniforms.uLampColour.value.set([...colour, reach], index * 4);
  }

  const veilNow = new THREE.Vector3(...RING_LOOKS.red.veil);
  const stripNow = new THREE.Vector3(...RING_LOOKS.red.strip);
  const lampNow = new THREE.Vector3(...RING_LOOKS.red.lamp);

  // The ring's colour, the glass, the sand and the crystal.
  function showRing(view, delta) {
    let colour = "red";
    if (view.colour !== null) {
      ({ colour } = view);
    }
    const wanted = RING_LOOKS[colour];
    let share = 1 - Math.exp(-delta * 3);
    if (isReduced) {
      share = 1;
    }
    veilNow.lerp(new THREE.Vector3(...wanted.veil), share);
    stripNow.lerp(new THREE.Vector3(...wanted.strip), share);
    lampNow.lerp(new THREE.Vector3(...wanted.lamp), share);
    let fullness = view.sand.poured / view.sand.needed;
    if (view.sand.endsAt !== null) {
      fullness = Math.max(0, view.sand.endsAt - gameNow()) / view.sand.fullMilliseconds;
    } else if (view.phase === "intro" || view.phase === "done") {
      fullness = 1;
    }
    fullness = Math.min(1, fullness);
    const lift = 1 + uniforms.uPulse.value * 0.35;
    veilValues.uColour.value.copy(veilNow);
    veilValues.uStrength.value = (0.95 + fullness * 0.75) * lift;
    veilValues.uAbove.value = mixed(veilValues.uAbove.value, wanted.above, share);
    veilValues.uCover.value = mixed(veilValues.uCover.value, wanted.cover, share);
    strips.uniforms.uColour.value.copy(stripNow).multiplyScalar(lift);
    potSurface.position.set(POT.at[0], POT.at[1] + 0.24 + fullness * 0.42, POT.at[2]);
    potSurface.material.uniforms.uColour.value.set(0.07, 0.62, 0.72).multiplyScalar(0.35 + fullness * 0.75);
    sand.visible = view.sand.endsAt !== null || fullness > 0;
    const isCrystalReady = view.phase === "gather" && view.sand.poured >= view.sand.needed;
    let bright = 0.35;
    if (isCrystalReady) {
      bright = 1.5 + Math.sin(uniforms.uSeconds.value * 3) * 0.2;
    }
    crystal.visible = view.phase !== "climb" && view.phase !== "damage";
    crystalMaterial.uniforms.uColour.value.set(bright, bright * 1.08, bright * 1.2);
    crystal.rotation.y = uniforms.uSeconds.value * 0.3;
    setLamp(0, [RING.at[0], RING.at[1] - 2.5, RING.at[2]], lampNow.toArray(), 15);
    setLamp(1, [POT.at[0], POT.at[1] + 1.6, POT.at[2]], [0.1, 0.9, 1], 6);
  }

  function showPlates(view) {
    const isLit = view.phase === "climb";
    diamond.visible = isLit && (view.isPlateLit || !view.hasBuff);
    let bright = 0;
    if (isLit) {
      const [x, y, z] = plateSpot(view.lit);
      diamond.position.set(x, y, z);
      diamond.rotation.y = uniforms.uSeconds.value * 0.35;
      bright = 0.7;
      if (diamond.visible) {
        bright = 1.5;
      }
      setLamp(2, [x, y + 1.8, z], [0.75 * bright, 0.85 * bright, 1 * bright], 8);
    } else {
      setLamp(2, [0, -900, 0], [0, 0, 0], 1);
    }
    uniforms.uGlowColour.value.set(0.35 + bright, 0.4 + bright, 0.5 + bright);
  }

  // The cubes in the pillars, the burst of one that was shot, and the red glow of a miss.
  function showCubes(view, seconds) {
    const red = 1 - shareSince(shown.redAt, RED_GLOW_MILLISECONDS);
    cubes.forEach((levels, area) => {
      const pillar = view.pillars.find((one) => { return one.pillar === area; });
      const burst = shareSince(shown.burstAt[area], BURST_MILLISECONDS);
      let broken = 0;
      let hasShot = false;
      if (pillar !== undefined) {
        ({ broken, hasShot } = pillar);
      }
      if (view.phase === "damage") {
        broken = 3;
      }
      levels.forEach((mesh, level) => {
        const isBursting = burst < 1 && (level === broken - 1 || (hasShot && level === broken)) && !isReduced;
        mesh.visible = (level >= broken && !(hasShot && level === broken)) || isBursting;
        let size = 1 + Math.sin(seconds * 1.6 + level * 2 + area) * 0.02;
        if (isBursting) {
          size = 1 + burst * 2.4;
        }
        mesh.scale.setScalar(size);
      });
      const colour = levels[0].material.uniforms.uColour.value;
      let bright = 1 + uniforms.uPulse.value * 0.9;
      if (burst < 1) {
        bright = 1.7 * (1 - burst) + 0.3;
      }
      colour.set(1.4 * bright, 1.55 * bright * (1 - red * 0.8), 1.8 * bright * (1 - red * 0.8));
      const place = cubePlace(area, Math.min(2, broken));
      let strength = 1.1 * bright;
      if (broken > 2) {
        strength = 0;
      }
      setLamp(3 + area, place, [strength, strength * 1.1 * (1 - red), strength * 1.25 * (1 - red)], 8);
    });
  }

  // The blocks in the air: small cubes that fly together, hang and come apart.
  // They tip over on a corner, and level out under whoever lands on them.
  const levelShares = platforms.map(() => { return 0; });
  let levelNumbers = platforms.map(() => { return -1; });
  function showPlatforms(view, seconds, delta) {
    const { path, first, standing } = climbPlaces(view);
    const age = shareSince(shown.formedAt, FORM_MILLISECONDS);
    platforms.forEach((mesh, index) => {
      const number = first - 1 + index;
      mesh.visible = view.phase === "climb" && path[number] !== undefined && number >= 0;
      if (!mesh.visible) {
        levelNumbers[index] = -1;
        return;
      }
      const { spot } = path[number];
      const wanted = Number(number === standing);
      if (isReduced || levelNumbers[index] !== number) {
        levelShares[index] = wanted;
      }
      levelNumbers[index] = number;
      levelShares[index] = mixed(levelShares[index], wanted, 1 - Math.exp(-delta * LEVEL_OUT_SPEED));
      const [tiltX, tiltZ] = PLATFORM_TILTS[number % PLATFORM_TILTS.length];
      const tip = 1 - levelShares[index] * 0.94;
      let size = 1;
      if (index > 0 && !isReduced) {
        size = smooth(age);
      }
      mesh.scale.setScalar(Math.max(0.02, size));
      mesh.position.set(spot[0], spot[1] - PLATFORM_HALF - 0.05 + Math.sin(seconds * 0.6 + number * 1.7) * 0.05, spot[2]);
      mesh.rotation.set(tiltX * tip + Math.sin(seconds * 0.4 + number) * 0.02, number * 1.9 + (1 - size) * 1.4, tiltZ * tip);
    });
    const next = path[standing + 1];
    nextFrame.visible = view.can.jump && next !== undefined && !view.areOldPlatforms;
    if (nextFrame.visible) {
      const mesh = platforms[standing + 2 - first];
      nextFrame.position.copy(mesh.position);
      nextFrame.rotation.copy(mesh.rotation);
      nextFrame.scale.copy(mesh.scale);
      const bright = 0.7 + uniforms.uPulse.value * 0.8;
      nextMaterial.uniforms.uColour.value.set(1.7 * bright, 1.25 * bright, 0.42 * bright);
    }
    let top;
    if (path.length > 0) {
      top = path[path.length - 1].spot;
    }
    whiteCube.visible = view.phase === "climb" && view.platforms !== null && !view.areOldPlatforms && top !== undefined;
    if (whiteCube.visible) {
      whiteCube.position.set(top[0], top[1] + 1.15, top[2]);
      whiteCube.rotation.y = seconds * 0.24;
      let held = 0;
      if (view.grabUntil !== null) {
        held = 1 - Math.min(1, Math.max(0, (view.grabUntil - gameNow()) / 1500));
      }
      // The lines close in while the cube is held.
      uprights.scale.set(1 - held * 0.85, 1 + held * 0.6, 1 - held * 0.85);
      whiteMaterial.uniforms.uColour.value.set(0.8, 0.92, 1.05).multiplyScalar(0.9 + held * 1.2 + uniforms.uPulse.value * 0.3);
    }
    return top;
  }

  // The player's own shot: a streak from below the picture to what it hits.
  function showShot() {
    const share = shareSince(shown.shotAt, SHOT_MILLISECONDS);
    const isShown = share < 1 && shown.shotTo !== null && !isReduced;
    streak.visible = isShown;
    spark.visible = isShown;
    if (!isShown) {
      return;
    }
    const target = new THREE.Vector3(...shown.shotTo);
    const muzzle = new THREE.Vector3(0.5, -0.42, -1.2).applyMatrix4(camera.matrixWorld);
    const length = muzzle.distanceTo(target);
    streak.position.copy(muzzle).lerp(target, 0.5);
    streak.lookAt(target);
    streak.scale.set(0.022, 0.022, length * 0.96);
    streakMaterial.uniforms.uColour.value.set(1.6, 1.5, 1.2).multiplyScalar(1 - share);
    spark.position.copy(target);
    spark.scale.setScalar(0.7 + share * 1.6);
  }

  function showWave() {
    const { place, share } = figures.waveNow();
    wave.visible = share < 1 && !isReduced;
    if (wave.visible) {
      wave.position.set(place[0], place[1] + 0.25, place[2]);
      wave.scale.setScalar(2 + share * 10);
      wave.material.uniforms.uColour.value.set(0.4, 1.4, 1.5).multiplyScalar(1 - share);
    }
  }

  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed || isOutOfSight) {
      return;
    }
    let seconds = (performance.now() / 1000) % 3600;
    if (isReduced) {
      seconds = 7.4;
    }
    uniforms.uSeconds.value = seconds;
    let pulse = 0;
    if (!isReduced) {
      pulse = (1 - shareSince(shown.fourAt, 420)) ** 2;
    }
    uniforms.uPulse.value = pulse;
    showRing(view, delta);
    showPlates(view);
    showCubes(view, seconds);
    const top = showPlatforms(view, seconds, delta);
    figures.update(view, { time: gameNow(), seconds, delta, isReduced, top, setLamp });
    if (explorer === null) {
      moveCamera(view, delta);
    } else {
      explorer.beforeDraw({ seconds, delta });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      speckScale.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    showShot();
    showWave();
    if (explorer === null) {
      updateTags(view);
    }
    renderer.info.reset();
    glow.render(scene, camera);
    if (canvas.style.visibility !== "") {
      canvas.style.visibility = "";
    }
  }

  /* Names over things. */

  const tags = new Map();
  const projected = new THREE.Vector3();
  // The spot of the picture where a place shows, with how far it is, or null behind the camera.
  function onScreen(place) {
    projected.set(...place);
    const far = projected.distanceTo(camera.position);
    projected.project(camera);
    if (projected.z > 1 || Math.abs(projected.x) > 1.02 || Math.abs(projected.y) > 1.02) {
      return null;
    }
    return { x: ((projected.x + 1) / 2) * width, y: ((1 - projected.y) / 2) * height, far };
  }

  function wantedTags(view) {
    const list = [];
    if (view.phase === "intro" || view.phase === "done") {
      return list;
    }
    if (view.phase === "gather" && view.can.crystal) {
      list.push({ key: "crystal", place: [CRYSTAL[0], CRYSTAL[1] - 1.4, CRYSTAL[2]], text: "Shoot this", isAction: true });
    }
    const nearest = view.minotaurs.find((minotaur) => { return minotaur.isHere; });
    if (nearest !== undefined && view.can.fire !== true) {
      const [x, y, z] = figures.minotaurPlace(nearest);
      list.push({ key: "minotaur", place: [x, y + 2.9, z], text: "Time's Burden", isAction: false });
    }
    for (const seat of view.seats) {
      if (seat.isYou) {
        continue;
      }
      let place = [AREAS[seat.area].at[0] + (view.seats.indexOf(seat) - 1.5) * 2.4, AREAS[seat.area].at[1] + 2.2, AREAS[seat.area].at[2]];
      if (seat.isClimbing && view.phase === "climb") {
        const [x, y, z] = climberSpot(view);
        place = [x, y + 2.2, z];
      }
      list.push({ key: `seat ${seat.name}`, place, text: seat.name, isAction: false });
    }
    return list;
  }

  function updateTags(view) {
    const used = new Set();
    for (const { key, place, text, isAction } of wantedTags(view)) {
      const point = onScreen(place);
      if (point === null) {
        continue;
      }
      used.add(key);
      let tag = tags.get(key);
      if (tag === undefined) {
        tag = document.createElement("span");
        tag.className = "it-tag";
        tag.classList.toggle("is-action", isAction);
        tag.textContent = text;
        tags.set(key, tag);
        tagLayer.append(tag);
      }
      const half = text.length * 3.8 + 9;
      const x = Math.min(Math.max(point.x, half + 2), width - half - 2);
      const y = Math.min(Math.max(point.y, 14), height - 14);
      tag.style.transform = `translate(-50%, -50%) translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
    for (const [key, tag] of tags) {
      if (!used.has(key)) {
        tag.remove();
        tags.delete(key);
      }
    }
  }

  /* The loop. */

  function frame() {
    frameRequest = null;
    if (isDestroyed) {
      return;
    }
    const time = performance.now();
    sharpness.noteFrame(time - previousFrameAt);
    const delta = Math.min(0.25, (time - previousFrameAt) / 1000);
    previousFrameAt = time;
    // Asked for first, so that one picture that goes wrong doesn't stop the rest.
    askForFrame();
    draw(delta);
  }
  // Keeps the loop going, but not while the page is hidden or motion is reduced.
  function askForFrame() {
    if (explorer === null && frameRequest === null && !isDestroyed && !isReduced && !isOutOfSight && !document.hidden) {
      frameRequest = requestAnimationFrame(frame);
    }
  }
  // With reduced motion: one picture of how things are, soon after a change.
  function drawStill() {
    if (stillTimer !== null || isOutOfSight || explorer !== null) {
      return;
    }
    stillTimer = setTimeout(() => {
      stillTimer = null;
      if (isReduced && !isDestroyed) {
        const startedAt = performance.now();
        draw(10);
        // The time until the next frame tells what the picture cost the device.
        requestAnimationFrame(() => {
          stillRest = Math.min(MOST_STILL_REST, (performance.now() - startedAt) * STILL_REST_SHARE);
        });
      }
    }, Math.max(30, stillRest));
  }
  // What a still picture depends on, so that one is only drawn when something is new.
  let stillKey = "";
  function stillKeyFor(view) {
    const { t, readyAt, hint, lastEvent, ...rest } = view;
    return JSON.stringify(rest);
  }

  /* Tapping things. */

  // Everything that can be tapped now: { target, place, radius in metres, rank }. A smaller rank
  // wins over the big things behind it.
  function tapSpots(view) {
    const spots = [];
    const { can } = view;
    if (view.phase === "intro") {
      return spots;
    }
    let count = 0;
    for (const minotaur of view.minotaurs) {
      if (minotaur.isHere) {
        const [x, y, z] = figures.minotaurPlace(minotaur, count);
        spots.push({ target: { k: "minotaur", n: minotaur.index }, place: [x, y + 1.5, z], radius: 1.7, rank: 0.6 });
        count += 1;
      }
    }
    if (can.take) {
      const [x, y, z] = figures.dropPlace(view.area);
      spots.push({ target: { k: "take" }, place: [x, y + 0.4, z], radius: 1, rank: 0.4 });
    }
    if (can.ring) {
      spots.push({ target: { k: "ring" }, place: RING.at, radius: 4.6, rank: 1 });
    }
    if (can.crystal) {
      spots.push({ target: { k: "crystal" }, place: CRYSTAL, radius: 1.6, rank: 0.5 });
    }
    if (can.plate) {
      const [x, y, z] = plateSpot(view.lit);
      spots.push({ target: { k: "plate" }, place: [x, y + 1.4, z], radius: 3.6, rank: 0.9 });
    }
    if (can.cube) {
      let area = view.lit;
      if (view.pillar !== null) {
        area = view.pillar;
      }
      const pillar = view.pillars.find((one) => { return one.pillar === area; });
      let level = view.level;
      if (pillar !== undefined) {
        level = pillar.broken;
      }
      spots.push({ target: { k: "cube" }, place: cubePlace(area, Math.min(2, level)), radius: 2.6, rank: 0.7 });
    }
    if (can.jump) {
      const { path, standing } = climbPlaces(view);
      const next = path[standing + 1];
      if (next !== undefined) {
        spots.push({ target: { k: "jump", l: shown.lanes[standing + 1] }, place: next.spot, radius: 2.4, rank: 0.8 });
      }
    }
    if (can.imps) {
      spots.push({ target: { k: "imps" }, place: figures.swarmPlace(), radius: 2.2, rank: 0.7 });
    }
    if (can.grab) {
      spots.push({ target: { k: "grab" }, place: whiteCube.position.toArray(), radius: 1.1, rank: 0.4 });
    }
    if (can.fire && view.boss.isHere) {
      const [x, y, z] = figures.bossPlace();
      spots.push({ target: { k: "fire" }, place: [x, y + 3.4, z], radius: 3.4, rank: 1 });
    }
    return spots;
  }

  // The thing under a point of the screen, or null. Small things are never harder to hit than a
  // 48 pixel button.
  function targetAt(event) {
    if (shown.view === null) {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    const pixelsPerMetre = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    let best = null;
    let bestShare = 1;
    for (const { target, place, radius, rank } of tapSpots(shown.view)) {
      const point = onScreen(place);
      if (point === null) {
        continue;
      }
      const reach = Math.max(TAP_REACH_PIXELS, (radius / point.far) * pixelsPerMetre);
      const share = Math.hypot(point.x - (event.clientX - box.left), point.y - (event.clientY - box.top)) / reach;
      if (share < 1 && share * rank < bestShare) {
        best = target;
        bestShare = share * rank;
      }
    }
    return best;
  }

  let press = null;
  function onPointerDown(event) {
    if (!event.isPrimary || event.button !== 0 || onPress === null) {
      return;
    }
    const target = targetAt(event);
    press = null;
    if (target !== null && (target.k === "cube" || target.k === "jump")) {
      onPress(target, event);
    } else {
      press = { x: event.clientX, y: event.clientY };
    }
  }
  function onPointerUp(event) {
    if (press === null) {
      return;
    }
    const isStill = Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_PIXELS;
    press = null;
    const target = targetAt(event);
    if (isStill && target !== null && target.k !== "cube" && target.k !== "jump") {
      onPress(target, event);
    }
  }
  function onPointerMove(event) {
    if (event.pointerType === "mouse") {
      canvas.style.cursor = "";
      if (targetAt(event) !== null) {
        canvas.style.cursor = "pointer";
      }
    }
  }
  function onPointerCancel() {
    press = null;
  }

  function onVisibilityChange() {
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away. It mostly hands them back soon; if it doesn't, the
  // picture goes and the panel plays on.
  let lostTimer = null;
  let isLost = false;
  function onContextLost(event) {
    event.preventDefault();
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => {
      isLost = true;
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }
  function onContextRestored() {
    clearTimeout(lostTimer);
    // The painted pictures and the shadows went with it, and only a new room has new ones.
    isLost = true;
  }

  function resize() {
    const nextWidth = wrapper.clientWidth;
    const nextHeight = wrapper.clientHeight;
    const wasOutOfSight = isOutOfSight;
    isOutOfSight = nextWidth === 0 || nextHeight === 0;
    if (isOutOfSight) {
      return;
    }
    if (wasOutOfSight) {
      previousFrameAt = performance.now();
      if (isReduced) {
        drawStill();
      }
      askForFrame();
    }
    if (nextWidth !== width || nextHeight !== height) {
      width = nextWidth;
      height = nextHeight;
      applySize();
    }
  }
  // Gives the canvas its size and sharpness.
  function applySize() {
    renderer.setSize(width, height, false);
    glow.setSize(canvas.width, canvas.height);
    camera.fov = wantedAngle;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    speckScale.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    // A new size empties the canvas, so it's drawn again at once.
    if (shown.view !== null) {
      draw(0);
    }
  }

  if (explorer === null) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerCancel);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (explorer !== null) {
    explorer.onReady({ THREE, scene, camera, renderer });
  }
  resize();

  // What Explore needs besides the camera.
  const explorerTools = {
    drawNow(delta) {
      draw(delta);
    },
    setPixelRatio(ratio) {
      renderer.setPixelRatio(ratio);
      applySize();
    },
    isBlockedAt(x, y, z) {
      return solids.isSolid(x, y, z);
    },
  };

  // Where a shot of the player's goes.
  function shotPlace(what, view) {
    if (what === "minotaur") {
      const target = view.minotaurs.filter(({ isHere }) => { return isHere; }).sort((first, second) => { return first.hits - second.hits; })[0];
      if (target === undefined) {
        return null;
      }
      const [x, y, z] = figures.minotaurPlace(target, view.minotaurs.filter(({ isHere }) => { return isHere; }).indexOf(target));
      return [x, y + 1.6, z];
    }
    if (what === "imps") {
      return figures.swarmPlace();
    }
    if (what === "fire") {
      const [x, y, z] = figures.bossPlace();
      return [x + (Math.random() - 0.5) * 1.4, y + 3.2 + (Math.random() - 0.5) * 1.6, z + (Math.random() - 0.5) * 1.4];
    }
    let area = view.lit;
    if (view.pillar !== null) {
      area = view.pillar;
    }
    return cubePlace(area, Math.min(2, view.level));
  }

  const room = {
    update(view, time) {
      if (isLost) {
        throw new Error("the graphics were lost");
      }
      const previous = shown.view;
      shown.gameTime = time;
      shown.gameTimeAt = performance.now();
      shown.view = view;
      noticeChanges(previous, view);
      if (isReduced) {
        const key = stillKeyFor(view);
        if (key !== stillKey) {
          stillKey = key;
          drawStill();
        }
      }
      askForFrame();
    },
    noteFour() {
      shown.fourAt = performance.now();
    },
    shoot(what) {
      if (shown.view !== null) {
        shown.shotTo = shotPlace(what, shown.view);
        shown.shotAt = performance.now();
      }
    },
    setMotionReduced(flag) {
      isReduced = Boolean(flag);
      previousFrameAt = performance.now();
      if (isReduced) {
        drawStill();
      }
      askForFrame();
    },
    resize,
    // Frees everything the room made: models, materials, pictures and the canvas.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      clearTimeout(stillTimer);
      clearTimeout(lostTimer);
      if (frameRequest !== null) {
        cancelAnimationFrame(frameRequest);
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      scene.traverse((item) => {
        if (item.geometry !== undefined) {
          item.geometry.dispose();
        }
      });
      platformGeometry.dispose();
      figures.dispose();
      lights.dispose();
      shade.dispose();
      pictures.dispose();
      glow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      wrapper.remove();
    },
    isWebGl() {
      return !isDestroyed;
    },
    // For the test page: looks from anywhere, and tells what the last picture cost.
    setCamera(from) {
      testCamera = null;
      if (from !== null) {
        testCamera = { angle: VIEW_ANGLE, ...from };
      }
    },
    // Whether something solid stands at a place, and the way of a climb: for the camera's own test.
    isBlockedAt(place) {
      return solids.isSolid(...place);
    },
    climbPath,
    drawnCounts() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
  if (explorer !== null) {
    room.explorerTools = explorerTools;
  }
  return room;
}
