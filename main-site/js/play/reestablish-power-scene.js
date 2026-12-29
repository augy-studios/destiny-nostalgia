// The 3D town of Reestablish Power, modelled and painted in code after pictures of the real place in
// the dungeon Spire of the Watcher. Its helpers:
//   -paint     the paints          -shapes   the modelling tools   -surface  sun, shade, lamps, dust
//   -parts     crates, tanks, ...  -town     everything outside    -rooms    the insides, the ravine
//   -cables    cables and nodes    -figures  foes and lights       -cameras  views and ways
//   -glow      the finish of every frame        -walk     how the view moves
//
// createRoom(host, { quality, isMotionReduced, onPress }) gives { update(view, time), showCable(circuit),
// lookBy(key, isHeld), setMotionReduced(flag), resize(), destroy(), isWebGl() }. It draws only what viewFor()
// says. A tap gives onPress the same move as the panel's button, and where it was. The canvas is hidden from screen
// readers, because the panel says it all in words. With reduced motion it draws one still after a change.

import { CIRCUITS, SPOTS } from "../games/reestablish-power.js";
import { nextSpot } from "../games/reestablish-power-map.js";
import { buildCables, createPower, hatchLeaves, NODE_PLACES } from "./reestablish-power-scene-cables.js";
import { HATCH_VIEW, NODE_VIEWS, ONE_WAY_SIGNS, SEEN_ZONES, VIEWS, WAY_SIGNS } from "./reestablish-power-scene-cameras.js";
import { buildFigure, createLights } from "./reestablish-power-scene-figures.js";
import { createGlow } from "./reestablish-power-scene-glow.js";
import { paintTown } from "./reestablish-power-scene-paint.js";
import { buildRoom, buildShaft, ROOM_NAMES } from "./reestablish-power-scene-rooms.js";
import { add, createShaper, distance, joinPaints } from "./reestablish-power-scene-shapes.js";
import { createSurfaces, SUN } from "./reestablish-power-scene-surface.js";
import { buildTown, groundAt, ROOF } from "./reestablish-power-scene-town.js";
import { anglesOf, createEye, createWay, smooth } from "./reestablish-power-scene-walk.js";
import { createSharpness } from "./room-detail.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";

const DETAIL = { high: 1, medium: 0.5, low: 0.23 };
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;
const DRAG_START_PIXELS = 7;
// How far dragging turns the view. A thumb has less room than a mouse. Up and down is gentler, so that a
// quick swipe across stays level.
const MOUSE_RADIANS_PER_PIXEL = 0.0104;
const TOUCH_RADIANS_PER_PIXEL = 0.0135;
const DRAG_TILT_SHARE = 0.6;
// An arrow key turns the view by KEY_TURN, and one that's held down goes on at KEY_TURN_SPEED, in
// radians a second.
const KEY_TURN = 0.45;
const KEY_TURN_SPEED = 6.5;
const KEY_TILT_SHARE = 0.4;
// How soon the view follows a drag or a key, in seconds: just enough to round off the steps.
const LOOK_SECONDS = 0.045;
const MOST_TILT = 1.1;
// Half the height of a label, and of the smallest thing that's easy to tap, in pixels.
const LABEL_HALF_HEIGHT = 13;
const TAP_HALF_HEIGHT = 22;
const TRACER_MILLISECONDS = 130;
const HATCH_OPEN_MILLISECONDS = 3200;
const SUPPLICANT_PLACES = [[-1.5, 2.1, 0.2], [1.3, 1.7, -0.5], [0, 3, -1.4], [2.7, 2.7, -1.2], [-2.8, 2.9, -1]];

// The air and the lamps of every part of the town. Lamps: { at, reach, colour }.
const BLUE = [0.55, 1.15, 1.75];
const ZONES = {
  outside: {
    sun: 1, air: 0.0031, airColour: [0.92, 0.92, 0.92], skyLight: [0.225, 0.17, 0.215], groundLight: [0.17, 0.11, 0.105],
    lamps: [{ at: [-15.4, 2.9, 36], reach: 6, colour: BLUE }, { at: [-15.4, 2.9, 9], reach: 6, colour: BLUE }, { at: [15.4, 2.9, 31], reach: 6, colour: BLUE },
      // Warm light thrown back into the corner by the boxes (4-5).
      { at: [16.9, 2.6, 20.2], reach: 9, colour: [2.6, 1.35, 0.8] }],
  },
  far: { sun: 1, air: 0.0031, airColour: [0.92, 0.92, 0.92], skyLight: [0.27, 0.17, 0.155], groundLight: [0.19, 0.115, 0.1], cliff: [14, 26, 0.6], lamps: [] },
  hall: {
    sun: 0, air: 0.02, airColour: [0.05, 0.09, 0.115], skyLight: [0.055, 0.1, 0.135], groundLight: [0.04, 0.08, 0.1],
    lamps: [
      { at: [-18.6, 3.1, 36], reach: 14, colour: [1.7, 3.1, 4.2] }, { at: [-18.6, 3.1, 9], reach: 14, colour: [1.5, 2.9, 3.9] },
      { at: [-22.6, 2.7, 41.4], reach: 7, colour: [1.1, 1.2, 0.45] }, { at: [-25.4, 3, 30], reach: 9, colour: [1.5, 2.6, 1.7] },
      { at: [-23, 2.6, 6.8], reach: 6, colour: [0.35, 0.75, 1.3] }, { at: [-18.4, 3.3, 41], reach: 4.5, colour: [0.3, 0.7, 1.5] },
    ],
  },
  tunnel: {
    sun: 0, air: 0.02, airColour: [0.24, 0.12, 0.08], skyLight: [0.2, 0.12, 0.09], groundLight: [0.14, 0.07, 0.045],
    lamps: [{ at: [-42.5, 3, 12], reach: 13, colour: [3, 1.6, 0.95] }, { at: [-28.6, 2.4, 11.6], reach: 8, colour: [0.35, 0.7, 0.95] }],
  },
  ravine: {
    sun: 0.9, air: 0.012, airColour: [0.42, 0.34, 0.36], skyLight: [0.47, 0.38, 0.42], groundLight: [0.25, 0.18, 0.18], cliff: [22, 34, 1],
    // The second one stands for the sun on the cliff in the gap, thrown back at the tanks (09).
    lamps: [{ at: [-55.8, 4.2, 9.5], reach: 5, colour: [0.5, 0.45, 0.5] }, { at: [-66, 15, -9], reach: 20, colour: [16, 11, 6.6] }],
  },
  right: {
    sun: 0, air: 0.022, airColour: [0.07, 0.085, 0.08], skyLight: [0.07, 0.115, 0.115], groundLight: [0.05, 0.085, 0.08],
    lamps: [
      { at: [18.8, 3.1, 31], reach: 13, colour: [1.6, 2.8, 3.6] }, { at: [22, 3.8, 38.5], reach: 11, colour: [1.3, 2.5, 2.2] },
      { at: [25.6, 3.4, 29.6], reach: 10, colour: [2.6, 1.35, 0.75] }, { at: [25, 3.6, 44.4], reach: 9, colour: [0.45, 1.1, 1.3] },
      { at: [18.6, 2.8, 27.2], reach: 5, colour: [0.45, 1.1, 1.4] },
    ],
  },
  crawl: {
    sun: 0, air: 0.045, airColour: [0.012, 0.045, 0.075], skyLight: [0.028, 0.075, 0.115], groundLight: [0.02, 0.05, 0.08],
    lamps: [
      { at: [22.2, 0.2, 38.6], reach: 9, colour: [1.5, 2.5, 1.9] }, { at: [24.4, -1.6, 46.2], reach: 5.5, colour: [0.28, 0.8, 1.35] },
      { at: [21, -3.6, 41.4], reach: 6, colour: [0.12, 0.4, 0.6] },
    ],
  },
  small: {
    sun: 0, air: 0.012, airColour: [0.1, 0.08, 0.07], skyLight: [0.17, 0.17, 0.18], groundLight: [0.12, 0.09, 0.07],
    lamps: [{ at: [-20.4, 10.4, 58.4], reach: 12, colour: [2.6, 2.1, 1.7] }, { at: [-20.4, 9.3, 64.8], reach: 5, colour: [0.35, 0.6, 1.3] }],
  },
  top: {
    sun: 0, air: 0.012, airColour: [0.1, 0.08, 0.07], skyLight: [0.12, 0.11, 0.11], groundLight: [0.16, 0.1, 0.07],
    lamps: [{ at: [-24, 7.9, 8.2], reach: 11, colour: [1.15, 0.86, 0.62] }, { at: [-23.2, 9.6, 14.7], reach: 5, colour: [0.35, 0.6, 1.3] }],
  },
  lab: {
    sun: 0, air: 0.012, airColour: [0.1, 0.08, 0.07], skyLight: [0.12, 0.11, 0.11], groundLight: [0.16, 0.1, 0.07],
    lamps: [{ at: [23.8, 9.8, 7.6], reach: 11, colour: [1.1, 0.88, 0.68] }, { at: [23.6, 9.6, 14.8], reach: 5, colour: [0.35, 0.6, 1.3] }],
  },
  hut: { sun: 0, air: 0.01, airColour: [0.1, 0.08, 0.07], skyLight: [0.1, 0.11, 0.13], groundLight: [0.08, 0.07, 0.06], lamps: [{ at: [24.4, 8.8, 44.6], reach: 7, colour: [0.8, 0.75, 0.7] }] },
  shaft: { sun: 0.9, air: 0.01, airColour: [0.1, 0.05, 0.04], skyLight: [0.34, 0.24, 0.2], groundLight: [0.1, 0.06, 0.05], lamps: [{ at: [0, -5, 6.5], reach: 14, colour: [2.4, 0.9, 0.6] }] },
};

function mix(from, to, share) {
  return from.map((value, index) => {
    return value + (to[index] - value) * share;
  });
}
function capital(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
// A name of a place without its "the", for the words over the ways.
function shortName(spot) {
  return capital(SPOTS[spot].name.replace(/^the /, ""));
}
function between(table, first, second) {
  return table[`${Math.min(first, second)}-${Math.max(first, second)}`];
}

// Makes the town inside `host`. Throws when there's no WebGL 2; the play screen then does without.
// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, labels, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality, isMotionReduced, onPress, explorer = null }) {
  if (!canUseWebGl2()) {
    throw new Error("no WebGL 2");
  }
  const THREE = await loadThree();
  const detail = DETAIL[quality];
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:absolute;inset:0;overflow:hidden";
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y";
  const tagLayer = document.createElement("div");
  tagLayer.setAttribute("aria-hidden", "true");
  tagLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  wrapper.append(canvas, tagLayer);
  host.append(wrapper);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false;
  let isDestroyed = false;
  let isReduced = Boolean(isMotionReduced);
  // False while the site shows another page: the game goes on, but there's nothing to draw.
  let isOnShow = false;
  let width = 0;
  let height = 0;
  const sharpness = createSharpness(renderer, applySize);
  // Gives the page a moment between two pieces of work.
  function rest() {
    return new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  }
  const paints = await paintTown(THREE, { quality, anisotropy: Math.min({ high: 8, medium: 4, low: 1 }[quality], renderer.capabilities.getMaxAnisotropy()), rest });
  const clock = { value: 0 };
  const surfaces = createSurfaces(THREE, renderer, { quality, paints });
  for (const [name, look] of Object.entries(ZONES)) {
    surfaces.addZone(name, look);
  }
  const lights = createLights(THREE, { noise: paints.noise, clock });
  // Explore has finishing touches of its own (js/explore/finish.js).
  let glow = null;
  if (explorer === null) {
    glow = createGlow(THREE, renderer, { quality, exposure: 1 });
  } else {
    glow = explorer.createFinish(THREE, renderer, { exposure: 1 });
  }
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = true;
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.12, 900);
  const sky = surfaces.sky;
  scene.add(sky);

  /* The parts of the town, each a group that can be left out. */

  const groups = {};
  const materials = new Map();
  function materialFor(zone, paint) {
    const key = `${zone} ${paint}`;
    if (!materials.has(key)) {
      materials.set(key, surfaces.material(zone, paint));
    }
    return materials.get(key);
  }
  function groupFor(zone) {
    if (groups[zone] === undefined) {
      groups[zone] = new THREE.Group();
      scene.add(groups[zone]);
    }
    return groups[zone];
  }
  function addMesh(zone, geometry, material, castsShade = false) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.castsShade = castsShade;
    groupFor(zone).add(mesh);
    return mesh;
  }
  function addParts(zone, parts, castsShade) {
    for (const [paint, geometry] of joinPaints(THREE, parts)) {
      const mesh = addMesh(zone, geometry, materialFor(zone, paint), castsShade);
      mesh.userData.isPlant = paint === "plants";
    }
  }

  const town = buildTown(THREE, detail);
  addParts("far", town.far, false);
  await rest();
  // What the cables add to each part: node frames, clamps, arrow boxes.
  const extras = new Map();
  function shapers(zone) {
    if (!extras.has(zone)) {
      extras.set(zone, createShaper(THREE, detail));
    }
    return extras.get(zone);
  }
  const cables = buildCables(THREE, shapers, detail);
  const cableUniforms = { uFront: { value: new Array(16).fill(0) }, uPulse: { value: new Array(16).fill(0) }, uClock: clock, uDim: { value: 1 } };
  for (const [zone, geometry] of cables.cableParts) {
    addMesh(zone, geometry, surfaces.material(zone, "cable", cableUniforms), zone === "outside");
  }
  function extrasOf(zone) {
    const shaper = extras.get(zone);
    if (shaper === undefined) {
      return [];
    }
    return shaper.build();
  }
  addParts("outside", [...town.near, ...extrasOf("outside")], true);
  for (const name of ROOM_NAMES) {
    addParts(name, [...buildRoom(THREE, name, detail), ...extrasOf(name)], false);
    await rest();
  }
  const shaft = buildShaft(THREE, detail);
  addParts("shaft", shaft, false);
  const leaves = hatchLeaves(THREE).map(({ geometry, slide, far }) => {
    return { mesh: addMesh("outside", geometry, materialFor("outside", "hatch"), true), slide, far };
  });
  const power = createPower(THREE, {
    legs: cables.legs,
    cableUniforms,
    addMesh,
    makePlates(zone) {
      return surfaces.material(zone, "node");
    },
    makeBall(zone, at, size) {
      const ball = lights.ball(at, size);
      groupFor(zone).add(ball.mesh);
      return ball;
    },
  });
  await rest();

  /* Foes, pools, shots and dust. They use the air of the place they're in. */

  function makeFigure(shape) {
    const holder = new THREE.Group();
    const parts = shape.parts.map(([paint, geometry]) => {
      const mesh = new THREE.Mesh(geometry, materialFor("outside", paint));
      holder.add(mesh);
      return { mesh, paint };
    });
    // Its shadow: the same shape, pressed flat along the sun's way.
    const shade = new THREE.Group();
    const dark = new THREE.Mesh(shape.shade, shadeMaterial);
    dark.renderOrder = 2;
    shade.add(dark);
    shade.matrixAutoUpdate = false;
    const group = new THREE.Group();
    group.add(shade, holder);
    group.visible = false;
    scene.add(group);
    return { group, holder, shade, parts, zone: "outside", key: null, hitAt: -Infinity };
  }
  const shadeMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.17, 0.06, 0.045), side: THREE.DoubleSide });
  function dressFigure(figure, zone) {
    if (figure.zone === zone) {
      return;
    }
    figure.zone = zone;
    for (const { mesh, paint } of figure.parts) {
      mesh.material = materialFor(zone, paint);
    }
  }
  const minotaurShape = buildFigure(THREE, "minotaur", Math.min(0.8, detail));
  const minotaurs = [makeFigure(minotaurShape), makeFigure(minotaurShape)];

  // The Supplicants are drawn all at once: one mesh for every paint, with a place for each of them.
  function makeSwarm() {
    const shape = buildFigure(THREE, "supplicant", Math.min(0.8, detail));
    const group = new THREE.Group();
    function many(geometry, material) {
      const mesh = new THREE.InstancedMesh(geometry, material, SUPPLICANT_PLACES.length);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    }
    const parts = shape.parts.map(([paint, geometry]) => {
      return { mesh: many(geometry, materialFor("outside", paint)), paint };
    });
    const shade = many(shape.shade, shadeMaterial);
    shade.renderOrder = 2;
    group.visible = false;
    scene.add(group);
    return { group, parts, shade, zone: "outside" };
  }
  const supplicants = makeSwarm();
  const poolLight = lights.pool();
  poolLight.group.visible = false;
  scene.add(poolLight.group);
  const tracerMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.6, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const tracer = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 1, 5), tracerMaterial);
  tracer.geometry.rotateX(Math.PI / 2);
  tracer.visible = false;
  scene.add(tracer);
  const dustCount = { high: 170, medium: 90, low: 0 }[quality];
  const dust = lights.dust(dustCount);
  dust.mesh.visible = dustCount > 0;
  scene.add(dust.mesh);

  // The sun's shadows are drawn once: nothing that throws them moves, but for the hatch.
  function drawSunMaps() {
    for (const group of Object.values(groups)) {
      group.visible = true;
    }
    scene.updateMatrixWorld(true);
    surfaces.drawMaps(scene);
  }
  drawSunMaps();

  /* Where the eye is. */

  const shown = {
    view: null, time: 0, timeAt: 0, turn: 0, tilt: 0, goalTurn: 0, goalTilt: 0, keyAt: 0, openedAt: null, shotAt: -Infinity, shotAtPlace: null, focus: "", testCamera: null,
  };

  function gameNow() {
    if (isReduced) {
      return shown.time;
    }
    return shown.time + (performance.now() - shown.timeAt);
  }

  // How high the floor is under a place.
  function floorAt([x, y, z]) {
    if (y > 5) {
      return ROOF;
    }
    if (y < -1) {
      return -5;
    }
    return Math.max(groundAt(x, z), 0.02);
  }

  function foePlace(spot) {
    const [x, y, z] = VIEWS[spot].foe;
    return [x, floorAt([x, y, z]), z];
  }

  // The view of a place: what matters there now comes first. A Minotaur, then Supplicants, then the
  // light, then the node the hint is about.
  function viewOf(view, spot) {
    const base = VIEWS[spot];
    const place = foePlace(spot);
    const hasFoe = view.spot === spot && (view.foes.length > 0 || view.canPool);
    if (hasFoe) {
      if (view.foes.length === 0) {
        // From closer by and higher up, so that its rings lie open (04).
        let lift = 0.9;
        if (base.zone === "outside") {
          lift = 2.3;
        }
        const near = Math.min(0.5, Math.max(0, 1 - 7.4 / distance(base.from, place)));
        const from = mix(base.from, place, near);
        from[1] = base.from[1] + lift;
        return { ...base, from, to: add(place, [0, 0.3, 0]), key: "pool" };
      }
      return { ...base, to: add(place, [0, 1.9, 0]), key: `foe ${view.foes.length}` };
    }
    const { hint } = view;
    if (view.spot === spot && hint !== null && hint.node !== null && view.nodes[hint.node].isHere) {
      const special = NODE_VIEWS[spot];
      if (special !== undefined && special[hint.node] !== undefined) {
        return { ...base, ...special[hint.node], key: `node ${hint.node}` };
      }
      return { ...base, to: add(NODE_PLACES[hint.node].at, [0, -0.3, 0]), key: `node ${hint.node}` };
    }
    return { ...base, key: "place" };
  }

  // What you'll look at first in the place you're walking to: the node of the hint, when it's there.
  function aheadView(view, spot) {
    const { hint } = view;
    const base = VIEWS[spot];
    if (hint === null || hint.node === null || hint.spot !== spot) {
      return base;
    }
    if (NODE_VIEWS[spot] !== undefined && NODE_VIEWS[spot][hint.node] !== undefined) {
      return { ...base, ...NODE_VIEWS[spot][hint.node] };
    }
    return { ...base, to: add(NODE_PLACES[hint.node].at, [0, -0.3, 0]) };
  }

  const way = createWay();
  const { eye, ...mover } = createEye();

  // Where you should be and which way you should look now: { from, yaw, pitch, light, isWalk }.
  function wantedView(view, now) {
    const seat = view.seats[view.you];
    let wanted = null;
    if (view.phase === "done" && view.isWon) {
      wanted = { ...HATCH_VIEW, key: "hatch" };
    } else if (view.phase === "intro") {
      wanted = { ...VIEWS[0], key: "start" };
    } else if (seat.walk === null || isReduced) {
      wanted = viewOf(view, view.spot);
    } else {
      return { ...way.at(view.spot, seat.walk, now, aheadView(view, seat.walk.to)), key: "walk", isWalk: true };
    }
    return { ...wanted, ...anglesOf(wanted.from, wanted.to), isWalk: false };
  }

  // Ends looking round.
  function lookStraight() {
    Object.assign(shown, { turn: 0, tilt: 0, goalTurn: 0, goalTilt: 0 });
  }

  // Follows a drag or a key. With reduced motion `delta` is long, so it's there at once.
  function followLook(delta) {
    const share = 1 - Math.exp(-delta / LOOK_SECONDS);
    shown.turn += (shown.goalTurn - shown.turn) * share;
    shown.tilt += (shown.goalTilt - shown.tilt) * share;
  }

  // How the view gets there: softly, see reestablish-power-scene-walk.js.
  function updateCamera(view, now, delta) {
    const wanted = wantedView(view, now);
    if (wanted.key !== shown.focus) {
      shown.focus = wanted.key;
      shown.turnBack = true;
    }
    if (isReduced || mover.isFar(wanted)) {
      mover.jumpTo(wanted);
      if (shown.turnBack) {
        lookStraight();
      }
      shown.turnBack = false;
    } else {
      // Looking round ends when something new comes up or you walk on.
      if (shown.turnBack && drag === null) {
        mover.takeOver(shown.turn, shown.tilt);
        lookStraight();
        shown.turnBack = false;
      }
      mover.step(wanted, delta);
    }
    followLook(delta);
    let { from, yaw, pitch } = eye;
    if (shown.testCamera !== null) {
      ({ from } = shown.testCamera);
      ({ yaw, pitch } = anglesOf(from, shown.testCamera.to));
    }
    camera.position.set(...from);
    yaw += shown.turn;
    pitch = Math.min(1.45, Math.max(-1.45, pitch + shown.tilt));
    camera.lookAt(from[0] + Math.sin(yaw) * Math.cos(pitch), from[1] + Math.sin(pitch), from[2] + Math.cos(yaw) * Math.cos(pitch));
    const shape = width / height;
    let fov = 56;
    if (shape < 1.5) {
      fov = 66;
    }
    if (shown.testCamera !== null && shown.testCamera.fov !== undefined) {
      ({ fov } = shown.testCamera);
    }
    if (camera.fov !== fov || camera.aspect !== shape) {
      camera.fov = fov;
      camera.aspect = shape;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    glow.setExposure(eye.light * 0.92);
    // What glows stays as bright when the eye opens up in the dark.
    cableUniforms.uDim.value = 1 / eye.light;
    dust.uniforms.uEye.value.copy(camera.position);
  }

  // Shows the parts of the town that can be seen from here.
  function updateZones(view) {
    // Inside the rock, on the way to the ravine, the big cliff would stand in the tunnel.
    const isInRock = camera.position.x < -30 && camera.position.y < 5;
    const seen = new Set(SEEN_ZONES[view.spot]);
    const { walk } = view.seats[view.you];
    if (walk !== null) {
      for (const zone of SEEN_ZONES[walk.next]) {
        seen.add(zone);
      }
      // The view looks on ahead, to where the walk goes after that.
      for (const zone of SEEN_ZONES[nextSpot(walk.next, walk.to)]) {
        seen.add(zone);
      }
    }
    if (shown.testCamera !== null) {
      for (const name of Object.keys(ZONES)) {
        seen.add(name);
      }
      if (isInRock) {
        seen.delete("far");
      }
    }
    seen.delete("shaft");
    if (shown.openedAt !== null) {
      seen.add("shaft");
      seen.add("outside");
    }
    if (seen.has("outside") && !isInRock) {
      seen.add("far");
    }
    for (const [name, group] of Object.entries(groups)) {
      group.visible = seen.has(name);
    }
  }

  // Explore flies the camera itself, and says how far the eye opens up in the dark.
  let explorerLight = 1;
  function lookAsExplorer(delta) {
    explorer.beforeDraw({ seconds: clock.value, delta });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    glow.setExposure(explorerLight * 0.92);
    cableUniforms.uDim.value = 1 / explorerLight;
    dust.uniforms.uEye.value.copy(camera.position);
  }

  let isShaftLit = false;
  function updateHatch() {
    let share = 0;
    if (shown.openedAt !== null) {
      share = smooth((performance.now() - shown.openedAt) / HATCH_OPEN_MILLISECONDS);
      if (isReduced) {
        share = 1;
      }
    }
    for (const { mesh, slide, far } of leaves) {
      mesh.position.x = slide * share * far;
      mesh.position.y = share * -0.32;
    }
    if (share > 0.6 && !isShaftLit) {
      // Now the sun shines in.
      isShaftLit = true;
      drawSunMaps();
      updateZones(shown.view);
    }
  }

  /* Foes and light. */

  function standFigure(figure, at, scale = 1) {
    const [x, y, z] = at;
    figure.group.position.set(x, y, z);
    const yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
    figure.holder.rotation.y = yaw;
    figure.holder.scale.setScalar(scale);
    // The shadow lies the same way whichever way it faces: turned first, pressed after.
    const turned = new THREE.Matrix4().makeRotationY(yaw);
    turned.scale(new THREE.Vector3(scale, scale, scale));
    figure.shade.matrix.copy(pressedFlat().multiply(turned));
  }

  // What lays a thing flat on the ground, along the way the sun shines.
  function pressedFlat() {
    return new THREE.Matrix4().set(1, -SUN[0] / SUN[1], 0, 0, 0, 0, 0, 0.03, 0, -SUN[2] / SUN[1], 1, 0, 0, 0, 0, 1);
  }

  function updateFoes(view, now) {
    const seconds = clock.value;
    minotaurs.forEach((figure, index) => {
      const minotaur = view.minotaurs[index];
      const isThere = minotaur !== undefined && minotaur.hits > 0 && groups[VIEWS[minotaur.spot].zone].visible;
      figure.group.visible = isThere;
      if (!isThere) {
        return;
      }
      const place = foePlace(minotaur.spot);
      const { zone } = VIEWS[minotaur.spot];
      dressFigure(figure, zone);
      standFigure(figure, place);
      figure.shade.visible = zone === "outside";
      const since = performance.now() - figure.hitAt;
      const jolt = Math.max(0, 1 - since / 240);
      figure.holder.rotation.x = -0.12 * jolt;
      figure.holder.rotation.z = Math.sin(seconds * 1.3 + index) * 0.022 + jolt * 0.04;
      figure.holder.position.y = Math.sin(seconds * 2.1) * 0.02 - 0.02;
    });
    const swarm = view.swarms.find((candidate) => {
      return candidate.isHere;
    });
    const spot = view.spot;
    supplicants.group.visible = swarm !== undefined;
    let count = 0;
    if (swarm !== undefined) {
      count = Math.min(swarm.count, SUPPLICANT_PLACES.length);
      dressFigure(supplicants, VIEWS[spot].zone);
      supplicants.shade.visible = VIEWS[spot].zone === "outside";
    }
    for (const mesh of [...supplicants.parts.map((part) => { return part.mesh; }), supplicants.shade]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
    SUPPLICANT_PLACES.slice(0, count).forEach(([x, y, z], index) => {
      const foot = foePlace(spot);
      let near = 0;
      if (swarm.blowAt !== null) {
        near = smooth(1 - (swarm.blowAt - now) / 2600);
      }
      // They come at you as their fuse burns down.
      const eye = [camera.position.x, foot[1], camera.position.z];
      const start = add(foot, [x, 0, z]);
      const at = mix(start, eye, near * 0.62);
      const scale = 0.72 + near * 0.12;
      const lift = Math.min(y, 2.4) * (1 - near * 0.2) + Math.sin(seconds * 2.6 + index * 2) * 0.14;
      const yaw = Math.atan2(camera.position.x - at[0], camera.position.z - at[2]);
      const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, Math.sin(seconds * 1.9 + index) * 0.16));
      turned.scale(new THREE.Vector3(scale, scale, scale));
      const stand = turned.clone().setPosition(at[0], at[1] + lift, at[2]);
      for (const { mesh } of supplicants.parts) {
        mesh.setMatrixAt(index, stand);
      }
      // Its shadow falls as far off as it flies high.
      const flat = pressedFlat().multiply(turned);
      flat.setPosition(at[0] - lift * (SUN[0] / SUN[1]), at[1], at[2] - lift * (SUN[2] / SUN[1]));
      supplicants.shade.setMatrixAt(index, flat);
    });
    const pool = view.pools.find((candidate) => {
      return candidate.isForYou && candidate.until > now && (candidate.isHere || groups[VIEWS[candidate.spot].zone].visible);
    });
    poolLight.group.visible = pool !== undefined;
    if (pool !== undefined) {
      const place = foePlace(pool.spot);
      let top = place[1];
      for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        top = Math.max(top, floorAt([place[0] + x, VIEWS[pool.spot].foe[1], place[2] + z]));
      }
      poolLight.group.position.set(place[0], top + 0.06, place[2]);
      poolLight.setShare(Math.min(1, (pool.until - now) / 1200));
      surfaces.zones[VIEWS[pool.spot].zone].setLamp(5, [place[0], top + 1.3, place[2]], 9, [1.7, 1.7, 2.9]);
    } else {
      surfaces.zones.outside.setLamp(5, [0, 0, 0], 0, [0, 0, 0]);
    }
    const age = performance.now() - shown.shotAt;
    tracer.visible = age < TRACER_MILLISECONDS && shown.shotAtPlace !== null;
    if (tracer.visible) {
      const start = new THREE.Vector3(0.34, -0.3, -0.9).applyMatrix4(camera.matrixWorld);
      const end = new THREE.Vector3(...shown.shotAtPlace);
      tracer.position.copy(start).lerp(end, 0.5);
      tracer.scale.set(1, 1, start.distanceTo(end));
      tracer.lookAt(end);
      tracerMaterial.opacity = 1 - age / TRACER_MILLISECONDS;
    }
  }

  // Compares two views, for what only happens once: hits, shots, power, the hatch.
  let seenEvent = 0;
  function noticeChanges(before, view) {
    if (before === null || before.phase === "intro" && view.phase === "town" && view.round === 0 && view.lastEvent === null) {
      power.update(view, before === null);
    } else {
      power.update(view, false);
    }
    if (before === null) {
      if (view.lastEvent !== null) {
        seenEvent = view.lastEvent.id;
      }
      if (view.phase === "done" && view.isWon) {
        shown.openedAt = performance.now();
      }
      return;
    }
    view.minotaurs.forEach((minotaur, index) => {
      const old = before.minotaurs[index];
      if (old !== undefined && old.spot === minotaur.spot && minotaur.hits < old.hits) {
        minotaurs[index].hitAt = performance.now();
        if (minotaur.isHere) {
          shootAt(add(foePlace(minotaur.spot), [0, 2, 0]));
        }
      }
    });
    for (const event of view.events) {
      if (event.id <= seenEvent) {
        continue;
      }
      seenEvent = event.id;
      if (event.kind === "powered" && event.node !== null) {
        power.flash(event.node);
      }
      if ((event.kind === "powered" || event.kind === "opened") && event.seat === view.you && event.node !== null) {
        shootAt(NODE_PLACES[event.node].at);
      }
      if (event.kind === "hatch") {
        shown.openedAt = performance.now();
      }
    }
    const old = before.swarms.find((candidate) => { return candidate.isHere; });
    const swarm = view.swarms.find((candidate) => { return candidate.isHere; });
    if (old !== undefined && swarm !== undefined && swarm.count < old.count) {
      shootAt(add(foePlace(view.spot), SUPPLICANT_PLACES[swarm.count]));
    }
  }
  function shootAt(place) {
    shown.shotAt = performance.now();
    shown.shotAtPlace = place;
  }

  /* The words over things. */

  const tags = new Map();
  const scratch = new THREE.Vector3();

  // Where a place is in the picture: { x, y, far } in pixels, or null.
  function onScreen(place) {
    scratch.set(...place).project(camera);
    if (scratch.z > 1 || Math.abs(scratch.x) > 1.04 || Math.abs(scratch.y) > 1.04) {
      return null;
    }
    const point = { x: (scratch.x * 0.5 + 0.5) * width, y: (0.5 - scratch.y * 0.5) * height };
    return { ...point, far: camera.position.distanceTo(scratch.set(...place)) };
  }

  // Where the words of a way out hang.
  function signPlace(spot, next) {
    const oneWay = ONE_WAY_SIGNS[`${spot}>${next}`];
    if (oneWay !== undefined) {
      return oneWay;
    }
    const sign = between(WAY_SIGNS, spot, next);
    if (sign !== undefined && !(sign[1] > 5 && VIEWS[spot].from[1] > 5 && VIEWS[next].from[1] < 5)) {
      return sign;
    }
    return add(VIEWS[next].from, [0, 0.4, 0]);
  }

  // The labels in the last picture: { x, y, half (of its width), target }.
  let shownLabels = [];

  // Everything with words, most important first: { key, place, text, className, health, target }.
  // The target is what a tap on the words does.
  function wantedTags(view) {
    const list = [];
    for (const foe of view.foes) {
      const place = foePlace(view.spot);
      if (foe.target === 0) {
        list.push({ key: "foe 0", place: add(place, [0, 3.25, 0]), text: "Minotaur", className: "is-foe", health: foe.left / foe.most, target: { k: "shoot", n: 0 } });
      } else {
        list.push({ key: "foe 1", place: add(place, [0, 3.9, 0]), text: `Supplicants: ${foe.left}`, className: "is-foe", health: foe.left / foe.most, target: { k: "shoot", n: 1 } });
      }
    }
    if (view.canPool) {
      list.push({ key: "pool", place: add(foePlace(view.spot), [0, 1.2, 0]), text: "Step into the light", className: "is-action", target: { k: "pool" } });
    }
    for (const node of view.nodes) {
      if (!node.isHere) {
        continue;
      }
      const { at, size, isFlat } = NODE_PLACES[node.index];
      let text = `${CIRCUITS[node.circuit].name} ${node.order + 1}`;
      let className = "";
      if (node.hasPower) {
        text += ": lit";
        className = "is-lit";
      } else if (node.canShoot) {
        className = "is-action";
      }
      let lift = size + 0.42;
      if (node.index === 0) {
        // Its arrow boxes hang above it.
        lift = -1.35;
      }
      if (isFlat === true) {
        lift = 0.95;
      }
      list.push({ key: `node ${node.index}`, place: add(at, [0, lift, 0]), text, className, target: { k: "node", n: node.index } });
    }
    view.seats.forEach((seat, index) => {
      if (!seat.isYou && seat.spot === view.spot && seat.walk === null) {
        const place = mix(VIEWS[seat.spot].from, foePlace(seat.spot), 0.4 + index * 0.13);
        list.push({ key: `friend ${index}`, place: add([place[0], floorAt(place), place[2]], [index - 1.5, 1.7, 0]), text: seat.name, className: "is-friend" });
      }
    });
    if (view.seats[view.you].walk === null) {
      for (const way of view.ways) {
        list.push({ key: `way ${way.spot}`, place: signPlace(view.spot, way.spot), text: shortName(way.spot), className: "is-way", target: { k: "walk", a: way.spot } });
      }
    }
    return list;
  }

  function updateTags(view) {
    let wanted = [];
    if (view.phase === "town" && shown.testCamera === null) {
      wanted = wantedTags(view);
    }
    const taken = [];
    const used = new Set();
    for (const { key, place, text, className, health, target } of wanted) {
      const point = onScreen(place);
      if (point === null) {
        continue;
      }
      const half = text.length * 3.7 + 9;
      const x = Math.min(Math.max(point.x, half + 2), width - half - 2);
      const y = Math.min(Math.max(point.y, 14), height - 16);
      const isCovered = taken.some((other) => {
        return Math.abs(other.x - x) < other.half + half && Math.abs(other.y - y) < 24;
      });
      if (isCovered) {
        continue;
      }
      taken.push({ x, y, half, target });
      used.add(key);
      let tag = tags.get(key);
      if (tag === undefined) {
        tag = document.createElement("span");
        tags.set(key, tag);
        tagLayer.append(tag);
      }
      tag.className = `rp-tag ${className}`;
      if (tag.dataset.text !== `${text} ${health}`) {
        tag.dataset.text = `${text} ${health}`;
        tag.textContent = text;
        if (health !== undefined) {
          const bar = document.createElement("span");
          bar.className = "rp-tag-health";
          const left = document.createElement("span");
          left.style.width = `${Math.round(health * 100)}%`;
          bar.append(left);
          tag.append(bar);
        }
      }
      tag.style.transform = `translate(-50%, -50%) translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
    shownLabels = taken;
    for (const [key, tag] of tags) {
      if (!used.has(key)) {
        tag.remove();
        tags.delete(key);
      }
    }
  }

  /* Drawing. */

  // Moves everything on by `delta` seconds and draws the picture.
  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed || !isOnShow) {
      return;
    }
    clock.value = (performance.now() / 1000) % 3600;
    if (isReduced) {
      clock.value = 5.2;
    }
    const now = gameNow();
    if (explorer === null) {
      updateCamera(view, now, delta);
      updateZones(view);
    } else {
      lookAsExplorer(delta);
    }
    updateHatch();
    let step = delta * 1000;
    if (isReduced) {
      step = 100000;
    }
    power.step(step, isReduced, camera.position.toArray());
    updateFoes(view, now);
    if (explorer === null) {
      updateTags(view);
    }
    renderer.info.reset();
    glow.render(scene, camera);
  }

  let frameRequest = null;
  let previousFrameAt = performance.now();
  function frame() {
    frameRequest = null;
    if (isDestroyed) {
      return;
    }
    const time = performance.now();
    sharpness.noteFrame(time - previousFrameAt);
    const delta = Math.min(0.25, (time - previousFrameAt) / 1000);
    previousFrameAt = time;
    draw(delta);
    askForFrame();
  }

  // Keeps the loop going, but not while the page or the town is hidden or motion is reduced.
  function askForFrame() {
    if (explorer === null && frameRequest === null && !isDestroyed && !isReduced && !document.hidden && isOnShow) {
      frameRequest = requestAnimationFrame(frame);
    }
  }

  // With reduced motion: one picture of how things are, soon after a change.
  let stillTimer = null;
  function drawStill() {
    if (stillTimer !== null) {
      return;
    }
    stillTimer = setTimeout(() => {
      stillTimer = null;
      if (isReduced && explorer === null) {
        draw(10);
      }
    }, 30);
  }

  // What a still picture depends on, so that one is only drawn when something is new.
  let stillKey = "";
  function stillKeyFor(view) {
    const { t, readyAt, hint, events, visited, ...others } = view;
    return `${JSON.stringify(others)} ${JSON.stringify(hint)}`;
  }

  /* Tapping things and looking round. */

  // Everything that can be tapped now: { target, place, radius in metres, rank }. A smaller rank
  // wins over the big things behind it.
  function tapSpots(view) {
    const spots = [];
    if (view.phase !== "town") {
      return spots;
    }
    for (const foe of view.foes) {
      const place = foePlace(view.spot);
      if (foe.target === 0) {
        spots.push({ target: { k: "shoot", n: 0 }, place: add(place, [0, 1.7, 0]), radius: 1.6, rank: 0.6 });
      } else {
        SUPPLICANT_PLACES.slice(0, foe.left).forEach((shift) => {
          spots.push({ target: { k: "shoot", n: 1 }, place: add(place, shift), radius: 1.1, rank: 0.5 });
        });
      }
    }
    if (view.canPool) {
      spots.push({ target: { k: "pool" }, place: add(foePlace(view.spot), [0, 0.2, 0]), radius: 2.6, rank: 0.8 });
    }
    for (const node of view.nodes) {
      if (node.isHere) {
        const { at, size } = NODE_PLACES[node.index];
        spots.push({ target: { k: "node", n: node.index }, place: at, radius: size * 1.1, rank: 0.4 });
      }
    }
    if (view.seats[view.you].walk === null) {
      for (const way of view.ways) {
        spots.push({ target: { k: "walk", a: way.spot }, place: signPlace(view.spot, way.spot), radius: 1.6, rank: 1 });
      }
    }
    return spots;
  }

  // The label at a point of the picture, or null. `halfHeight` is how far above and below its
  // middle it can be hit.
  function labelAt(x, y, halfHeight) {
    let best = null;
    let bestAway = halfHeight;
    for (const label of shownLabels) {
      const away = Math.abs(label.y - y);
      if (label.target !== undefined && Math.abs(label.x - x) <= label.half && away <= bestAway) {
        best = label.target;
        bestAway = away;
      }
    }
    return best;
  }

  // The thing under a point of the screen, or null. Words do what they say. After them come foes,
  // the light and nodes, and the ways out only where there's nothing else.
  function targetAt(clientX, clientY) {
    if (shown.view === null || shown.view.phase !== "town") {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    const spots = tapSpots(shown.view);
    const things = spots.filter((spot) => {
      return spot.target.k !== "walk";
    });
    const ways = spots.filter((spot) => {
      return spot.target.k === "walk";
    });
    const candidates = [labelAt(x, y, LABEL_HALF_HEIGHT), closestSpot(things, x, y), labelAt(x, y, TAP_HALF_HEIGHT), closestSpot(ways, x, y)];
    const best = candidates.find((candidate) => {
      return candidate !== null;
    });
    if (best === undefined) {
      return null;
    }
    return best;
  }

  // The closest fit among `spots` for a point of the picture, or null. Small things are never harder
  // to hit than a 44 pixel button.
  function closestSpot(spots, x, y) {
    const pixelsPerMetre = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    let best = null;
    let bestShare = 1;
    for (const { target, place, radius, rank } of spots) {
      const point = onScreen(place);
      if (point === null) {
        continue;
      }
      const reach = Math.max(TAP_HALF_HEIGHT, (radius / point.far) * pixelsPerMetre);
      const share = Math.hypot(point.x - x, point.y - y) / reach;
      if (share < 1 && share * rank < bestShare) {
        best = target;
        bestShare = share * rank;
      }
    }
    return best;
  }

  let drag = null;

  function onPointerDown(event) {
    if (event.isPrimary) {
      let radiansPerPixel = TOUCH_RADIANS_PER_PIXEL;
      if (event.pointerType === "mouse") {
        radiansPerPixel = MOUSE_RADIANS_PER_PIXEL;
      }
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, radiansPerPixel, isLooking: false };
    }
  }

  function onPointerMove(event) {
    if (drag === null || event.pointerId !== drag.id) {
      if (event.pointerType === "mouse") {
        canvas.style.cursor = "grab";
        if (targetAt(event.clientX, event.clientY) !== null) {
          canvas.style.cursor = "pointer";
        }
      }
      return;
    }
    const across = event.clientX - drag.x;
    const down = event.clientY - drag.y;
    if (!drag.isLooking && Math.abs(across) > DRAG_START_PIXELS) {
      drag.isLooking = true;
      canvas.setPointerCapture(event.pointerId);
    }
    if (drag.isLooking) {
      shown.goalTurn += across * drag.radiansPerPixel;
      tiltTo(shown.goalTilt + down * drag.radiansPerPixel * DRAG_TILT_SHARE);
      drag.x = event.clientX;
      drag.y = event.clientY;
      shown.turnBack = false;
      if (isReduced) {
        drawStill();
      }
    }
  }

  function tiltTo(tilt) {
    shown.goalTilt = Math.min(Math.max(tilt, -MOST_TILT), MOST_TILT);
  }

  function onPointerUp(event) {
    if (drag === null || event.pointerId !== drag.id) {
      return;
    }
    if (!drag.isLooking && event.type === "pointerup") {
      const target = targetAt(event.clientX, event.clientY);
      if (target !== null) {
        onPress(target, { x: event.clientX, y: event.clientY });
      }
    }
    drag = null;
  }

  function onVisibilityChange() {
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away. It mostly hands them back soon; if it doesn't, the town
  // goes, and the panel plays on alone. A page in the background waits until somebody looks again.
  let lostTimer = null;
  let isLost = false;
  function onContextLost(event) {
    event.preventDefault();
    if (!isDestroyed) {
      clearTimeout(lostTimer);
      lostTimer = setTimeout(giveUp, CONTEXT_GIVE_UP_MILLISECONDS);
    }
  }
  function giveUp() {
    if (document.hidden) {
      lostTimer = setTimeout(giveUp, CONTEXT_GIVE_UP_MILLISECONDS);
    } else {
      isLost = true;
    }
  }
  function onContextRestored() {
    clearTimeout(lostTimer);
    // What was drawn into the maps is gone with the old context.
    drawSunMaps();
    if (isReduced) {
      drawStill();
    }
  }

  function resize() {
    const wasOnShow = isOnShow;
    isOnShow = wrapper.clientWidth > 0 && wrapper.clientHeight > 0;
    if (!isOnShow) {
      return;
    }
    // Two pixels at least: a blurred picture has fewer dots than the page.
    const nextWidth = Math.max(2, wrapper.clientWidth);
    const nextHeight = Math.max(2, wrapper.clientHeight);
    if (wasOnShow && nextWidth === width && nextHeight === height) {
      return;
    }
    width = nextWidth;
    height = nextHeight;
    applySize();
    if (!wasOnShow) {
      previousFrameAt = performance.now();
      askForFrame();
    }
  }

  // Gives the canvas its size and sharpness.
  function applySize() {
    renderer.setSize(width, height, false);
    glow.setSize(canvas.width, canvas.height);
    // A new size empties the canvas, so it's drawn again at once.
    if (shown.view !== null) {
      draw(0);
    }
  }

  if (explorer === null) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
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
    // From far off the air is thinned, so that the town stays as clear as from its edge.
    setAirShare(share) {
      for (const [name, look] of Object.entries(ZONES)) {
        surfaces.zones[name].uniforms.uAir.value = look.air * share;
      }
    },
    setZones(names) {
      for (const [name, group] of Object.entries(groups)) {
        group.visible = names.includes(name);
      }
    },
    setLight(light) {
      explorerLight = light;
    },
    // A surface of the town in the air of one of its parts, for what Explore builds on.
    materialFor,
  };

  // Frees everything the town made: models, materials, pictures and the canvas.
  function destroy() {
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
      if (item.isMesh) {
        item.geometry.dispose();
      }
    });
    power.dispose();
    lights.dispose();
    surfaces.dispose();
    shadeMaterial.dispose();
    tracerMaterial.dispose();
    paints.dispose();
    glow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    wrapper.remove();
  }

  const room = {
    update(view, time) {
      if (isLost) {
        throw new Error("the graphics are gone");
      }
      const before = shown.view;
      shown.time = time;
      shown.timeAt = performance.now();
      shown.view = view;
      noticeChanges(before, view);
      if (isReduced) {
        const key = stillKeyFor(view);
        if (key !== stillKey) {
          stillKey = key;
          drawStill();
        }
      }
      askForFrame();
    },
    // Makes one circuit's cable shimmer, or none with null.
    showCable(circuit) {
      power.showCable(circuit);
    },
    // Looks further round. `key` is the name of an arrow key. The keyboard repeats one that's held down
    // (`isHeld`), some quicker than others, so then the time since the last one says how far.
    lookBy(key, isHeld) {
      shown.turnBack = false;
      const now = performance.now();
      let turn = KEY_TURN;
      if (isHeld) {
        turn = Math.min(KEY_TURN, (KEY_TURN_SPEED * (now - shown.keyAt)) / 1000);
      }
      shown.keyAt = now;
      if (key === "ArrowLeft") {
        shown.goalTurn += turn;
      } else if (key === "ArrowRight") {
        shown.goalTurn -= turn;
      } else if (key === "ArrowUp") {
        tiltTo(shown.goalTilt + turn * KEY_TILT_SHARE);
      } else if (key === "ArrowDown") {
        tiltTo(shown.goalTilt - turn * KEY_TILT_SHARE);
      }
      if (isReduced) {
        drawStill();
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
    destroy,
    isWebGl() {
      return !isDestroyed && !isLost;
    },
    // For the test page: looks from anywhere, and tells what the last picture cost.
    setCamera(from) {
      shown.testCamera = from;
    },
    drawnCounts() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
  if (explorer !== null) {
    room.explorerTools = explorerTools;
  }
  return room;
}
