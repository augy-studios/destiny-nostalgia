// The rooms of Solve the Riddle in 3D: the first encounter of the dungeon Sundered Doctrine,
// modelled and painted by our own code after screenshots. The rules they show are in
// js/games/solve-the-riddle*.js.
//
//   const room = await createRoom(host, { quality, isMotionReduced, onPress, onLost });
//   room.update(view, time);     // often; the view from viewFor(...)
//   room.lookBy("ArrowLeft");    // looks round a little
//   room.skip();                 // ends the picture that plays by itself early
//   room.destroy();
//
// onPress(target) hears a tap on something: { k: "turn" | "light" | "place" | "shoot", n },
// { k: "take" } or { k: "walk", a }. Dragging looks round. Everything can be done from the panel
// too, so the picture is hidden from screen readers.
//
// The room draws only from the view and starts its animations when a view differs from the last.
// You see the area you're in. When the light reaches a wheel, the camera goes along with it from
// area to area. It stays on after that: a locked light shines on through every room, its lenses wear
// a glowing ring, and its wheel blazes. At the start and when a truth is whole all three main lenses
// shine on the great wheel. With reduced motion everything simply changes. Without WebGL 2 isWebGl() is false.
//
// Files: -places.js (where everything stands), -halls.js (walls, floors and lamps), -things.js
// (lenses, light, wheels, dust), -figures.js (foes and friends), -stone.js (the shader and the
// blocks), -paint.js (painted surfaces) and -glow.js (the finishing touches on each frame).

import { AREA_NAMES, CENTRE, MAIN_COUNT, nextArea, NODES } from "../games/solve-the-riddle-map.js";
import { STEP_MILLISECONDS } from "../games/solve-the-riddle-ops.js";
import { findRightWay, findWay, nodeMark, nodeName } from "./solve-the-riddle-plan.js";
import { createFigures } from "./solve-the-riddle-scene-figures.js";
import { createSharpness } from "./room-detail.js";
import { createGlow } from "./solve-the-riddle-scene-glow.js";
import { buildArea } from "./solve-the-riddle-scene-halls.js";
import { createPictures, seededRandom } from "./solve-the-riddle-scene-paint.js";
import { headingOf, layOut, LENS_HEIGHT, PLACES } from "./solve-the-riddle-scene-places.js";
import { createMason, createSharedUniforms, createSurfaces, MOST_BEAMS } from "./solve-the-riddle-scene-stone.js";
import { createBeam, createLenses, createMotes, createSpark, createSymbol, createWheels } from "./solve-the-riddle-scene-things.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";

const PAINT_DETAILS = { high: 1, medium: 1, low: 0.5 };
const MOTE_COUNTS = { high: 420, medium: 260, low: 110 };
const ROUNDNESS = { high: 1, medium: 1, low: 0.46 };
const EXPOSURE = 1.08;
// How fast light runs through the rooms, in metres a second.
const LIGHT_SPEED = 60;
const JOURNEY_MILLISECONDS = 1250;
const WRONG_JOURNEY_MILLISECONDS = 1000;
// How long the light rests on a wheel at the end of its journey.
const BLAZE_MILLISECONDS = 420;
// The tap that starts a picture must not skip it too.
const SKIP_CALM_MILLISECONDS = 300;
const RAISE_MILLISECONDS = 2200;
// How long the graphics may stay away before the room gives up.
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;
const DRAG_START_PIXELS = 10;
const RADIANS_PER_PIXEL = 0.0045;
const MOST_TILT = 0.75;
const KEY_TURN = 0.4;
const BURST_COUNT = 5;
// The places of the three symbols on the great wheel, from its top clockwise: 6, 0 and 1.
const GREAT_SLOTS = [6, 0, 1];
// Where you watch the three lights meet, and where you see a symbol burn into the great wheel.
const MEETING_CAMERA = { from: [5, 1.3, 13.2], to: [-8.6, 7.4, -13.2] };
const WHEEL_CAMERA = { from: [-2.4, 2.6, 4], to: [0, 10, -20] };
const FOE_NAMES = ["Truthspeaker", "Lens Bearer", "Tormentor"];
const BIG_FLASH = [3.4, 2, 0.7];
// How a wheel blazes while a locked light rests on it, next to 1 when the light has just come.
const LIT_WHEEL_BLAZE = 0.5;
// The ring round the pedestal of a locked lens: its colour, its size in metres and its height.
const LOCK_RING = { colour: [1.15, 0.56, 0.15], radius: 1.6, thickness: 0.04, height: 1.46 };

// What createRoom gives back when there is no WebGL: the same calls, doing nothing.
function emptyRoom() {
  return {
    update() {},
    lookBy() {},
    skip() {},
    setMotionReduced() {},
    resize() {},
    destroy() {},
    isWebGl() {
      return false;
    },
  };
}

function clamp(value) {
  return Math.min(Math.max(value, 0), 1);
}

function smoothStep(low, high, value) {
  const share = clamp((value - low) / (high - low));
  return share * share * (3 - 2 * share);
}

function mix(first, second, amount) {
  return first + (second - first) * amount;
}

function mixPlaces(first, second, amount) {
  return first.map((value, axis) => {
    return mix(value, second[axis], amount);
  });
}

// Moves `value` towards `target`, by a share that depends on the time passed.
function ease(value, target, delta, speed) {
  return value + (target - value) * (1 - Math.exp(-delta * speed));
}

// The same for an angle, the short way round.
function easeAngle(value, target, delta, speed) {
  const way = ((((target - value + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return value + way * (1 - Math.exp(-delta * speed));
}

function distanceBetween(first, second) {
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

// onLost() is called when the browser took the graphics away and doesn't give them back.
// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, labels, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = null, onLost = null, explorer = null }) {
  if (!canUseWebGl2()) {
    return emptyRoom();
  }
  let THREE = null;
  let renderer = null;
  try {
    THREE = await loadThree();
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  } catch (error) {
    return emptyRoom();
  }
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  const tagLayer = document.createElement("div");
  tagLayer.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none";
  wrapper.append(canvas, tagLayer);
  host.append(wrapper);

  const sharpness = createSharpness(renderer, applySize);
  // Counted over all the passes of a frame, not only the last.
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 140);
  const random = seededRandom(20250207);
  const pictures = createPictures(THREE, { detail: PAINT_DETAILS[quality], anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const uniforms = createSharedUniforms(THREE, { pictures, quality });
  const surfaces = createSurfaces(THREE, { uniforms, pictures, quality });
  // Explore has finishing touches of its own (js/explore/finish.js).
  let glow = null;
  if (explorer === null) {
    glow = createGlow(THREE, renderer, { quality, exposure: EXPOSURE });
  } else {
    glow = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  }
  // Collects blocks and round things, with fewer sides at the low quality.
  function makeMason() {
    return createMason(THREE, random, ROUNDNESS[quality]);
  }

  const lenses = createLenses(THREE, { uniforms, surfaces, createMason: makeMason, random });
  const wheels = createWheels(THREE, { uniforms, surfaces, sheet: pictures.get("symbols"), createMason: makeMason, random });
  const figures = createFigures(THREE, { surfaces, createMason: makeMason, random });
  scene.add(figures.speaker, figures.bearer, figures.tormentor, ...figures.friends);
  figures.speaker.scale.setScalar(1.15);
  figures.tormentor.scale.setScalar(1.12);

  /* The things that go from area to area with you. */

  const beams = Array.from({ length: MOST_BEAMS }, () => {
    const beam = createBeam(THREE, uniforms);
    scene.add(beam.mesh);
    return { beam, key: null, from: [0, 0, 0], to: [0, 0, 1], share: 0, front: 0 };
  });
  scene.add(createMotes(THREE, uniforms, MOTE_COUNTS[quality], random));
  const givenSymbol = createSymbol(THREE, uniforms, pictures.get("symbols"), { size: 1.2, isSmoking: true });
  scene.add(givenSymbol.mesh);
  const droppedLens = lenses.make(false, 4);
  droppedLens.group.children[0].visible = false;
  droppedLens.group.scale.setScalar(0.5);
  droppedLens.show(true, 0.16);
  scene.add(droppedLens.group);
  const bursts = Array.from({ length: BURST_COUNT }, () => {
    const spark = createSpark(THREE, uniforms, 0.5);
    scene.add(spark.mesh);
    return { spark, age: null, size: 1 };
  });
  // The small black diamonds over the main lenses.
  const diamondMason = makeMason();
  for (let side = 0; side < 4; side += 1) {
    const angle = (side * Math.PI) / 2;
    const next = angle + Math.PI / 2;
    for (const tip of [0.42, -0.32]) {
      const corners = [[Math.sin(angle) * 0.2, 0, Math.cos(angle) * 0.2], [Math.sin(next) * 0.2, 0, Math.cos(next) * 0.2], [0, tip, 0], [0, tip + 0.001, 0]];
      diamondMason.quad("metal", corners, { size: [0.3, 0.4], tint: [2.2, 2.1, 2.4, 0.5] });
    }
  }
  const [{ geometry: diamondGeometry }] = diamondMason.finish();
  const lockGeometry = new THREE.TorusGeometry(LOCK_RING.radius, LOCK_RING.thickness, 8, 40);
  lockGeometry.rotateX(Math.PI / 2);
  const lockMaterial = new THREE.MeshBasicMaterial({ toneMapped: false });

  /* The areas, each built when it's needed first. */

  const sets = new Map();

  function setOf(area) {
    if (!sets.has(area)) {
      sets.set(area, makeSet(area));
    }
    return sets.get(area);
  }

  function makeSet(area) {
    const place = PLACES[area];
    const layout = layOut(area);
    const mason = makeMason();
    const air = buildArea(mason, area, layout, quality);
    const group = new THREE.Group();
    const geometries = [];
    for (const { surface, geometry } of mason.finish()) {
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, surfaces.get(surface));
      if (surface === "wash") {
        mesh.renderOrder = 3;
      }
      group.add(mesh);
    }
    const heads = new Map();
    for (const [node, { x, y, z, isOwn }] of layout.nodes) {
      const head = lenses.make(NODES[node].kind === "fixed", node);
      const heading = headingOf(layout, node, 0);
      head.group.position.set(x, y, z);
      head.group.rotation.y = heading;
      const spark = createSpark(THREE, uniforms, 1);
      spark.mesh.position.set(0, LENS_HEIGHT, 0.8);
      head.group.add(spark.mesh);
      group.add(head.group);
      let diamond = null;
      if (node < MAIN_COUNT && isOwn) {
        diamond = new THREE.Mesh(diamondGeometry, surfaces.get("metal"));
        diamond.position.set(x, y + LENS_HEIGHT + 1.85, z);
        group.add(diamond);
      }
      let ring = null;
      if (NODES[node].kind !== "fixed") {
        ring = new THREE.Mesh(lockGeometry, lockMaterial);
        ring.position.set(x, y + LOCK_RING.height, z);
        ring.visible = false;
        group.add(ring);
      }
      heads.set(node, { ...head, spark, diamond, ring, heading, light: 0 });
    }
    let wheel = null;
    if (place.wheel !== null) {
      let slots = [0];
      if (area === CENTRE) {
        slots = GREAT_SLOTS;
      }
      wheel = { ...wheels.make(place.wheel, slots), blaze: 0 };
      group.add(wheel.group);
    }
    group.visible = false;
    scene.add(group);
    if (explorer !== null) {
      explorer.onPart(group);
    }
    return { area, place, layout, air, group, geometries, heads, wheel, isFresh: true };
  }

  // The areas nobody has seen yet are built one by one while there's nothing else to do.
  let idleTimer = null;
  function buildAhead() {
    idleTimer = null;
    const missing = Object.keys(PLACES).map(Number).find((area) => {
      return !sets.has(area);
    });
    if (missing !== undefined && !isDestroyed) {
      setOf(missing);
      idleTimer = setTimeout(buildAhead, 350);
    }
  }

  /* What is being shown right now. */

  const shown = {
    view: null,
    gameTime: 0,
    gameTimeAt: 0,
    set: null,
    // How the camera is turned away from its usual look, by dragging or with the arrows.
    turn: 0,
    tilt: 0,
    // 1 when an area has just come into view after a walk, falling to 0.
    arrival: 0,
    // The door you came in by, as [x, z], or null.
    cameBy: null,
    // Where the symbol floats that the Truthspeaker gave away, or null.
    givenAt: null,
    // The pictures that play by themselves: { steps, startedAt }, or null.
    story: null,
    scythe: 0,
  };
  let isReduced = isMotionReduced;
  let frameRequest = null;
  let stillTimer = null;
  let previousFrameAt = performance.now();
  let isDestroyed = false;
  let width = 1;
  let height = 1;
  const scratch = new THREE.Vector3();
  const lookPlace = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  // The game's clock now: the last time given, plus what has passed since.
  function gameNow() {
    return shown.gameTime + (performance.now() - shown.gameTimeAt);
  }

  function you(view) {
    return view.seats[view.you];
  }

  // Brings another area into view: its walls, its lamps and its air.
  function showArea(area) {
    if (shown.set !== null && shown.set.area === area) {
      return;
    }
    if (shown.set !== null) {
      shown.set.group.visible = false;
    }
    const set = setOf(area);
    shown.set = set;
    set.group.visible = true;
    // Its lenses may have been turned since you last saw them.
    set.isFresh = true;
    const { air } = set;
    uniforms.uAmbientUp.value.set(...air.up);
    uniforms.uAmbientDown.value.set(...air.down);
    uniforms.uFogColour.value.set(...air.fog);
    uniforms.uFogDensity.value = air.density;
    uniforms.uMist.value.set(...air.mist);
    const colours = uniforms.uLightColour.value;
    uniforms.uLightPlace.value.forEach((place, index) => {
      let light = [0, 0, 0, 0.01, 0, 0, 0];
      if (air.lights[index] !== undefined) {
        light = air.lights[index];
      }
      const [x, y, z, reach, red, green, blue] = light;
      place.set(x, y, z);
      colours.set([red, green, blue, reach], index * 4);
    });
    const feet = [...set.layout.nodes.entries()].filter(([node]) => {
      return NODES[node].kind !== "fixed";
    }).map(([, node]) => {
      return node;
    });
    uniforms.uFeet.value.forEach((foot, index) => {
      foot.set(0, -999, 0.01);
      if (feet[index] !== undefined) {
        foot.set(feet[index].x, feet[index].z, 1.9);
      }
    });
    for (const one of beams) {
      one.key = null;
      one.share = 0;
      one.beam.mesh.visible = false;
    }
  }

  /* The pictures that play by themselves. */

  // The light's way to a wheel, cut into the areas it goes through. Each step holds the area,
  // the hops of light in it and when each one starts, in metres from its first. `view` holds how
  // everything stood before the light ran: the other lights shine on as they did there. A way
  // that knows its own `turns` goes by them.
  function journeySteps(way, view, milliseconds, symbol) {
    const hops = way.path.map((node, index) => {
      let turn = view.nodes[node].turn;
      if (way.turns !== undefined) {
        return { node, turn: way.turns[index] };
      }
      const next = way.path[index + 1];
      NODES[node].exits.forEach((exit, number) => {
        const isNext = next !== undefined && exit === next;
        const isWheel = next === undefined && exit !== null && typeof exit === "object" && exit.room === way.room;
        if (isNext || isWheel) {
          turn = number;
        }
      });
      return { node, turn };
    });
    const steps = [];
    hops.forEach((hop, index) => {
      const { area } = NODES[hop.node];
      let step = steps[steps.length - 1];
      if (step === undefined || step.area !== area) {
        step = { kind: "journey", area, hops: [], symbol, before: view };
        if (index > 0) {
          step.hops.push(hops[index - 1]);
        }
        steps.push(step);
      }
      step.hops.push(hop);
    });
    const running = milliseconds - BLAZE_MILLISECONDS;
    for (const step of steps) {
      step.milliseconds = Math.max(160, (running * step.hops.length) / steps.reduce((sum, one) => { return sum + one.hops.length; }, 0));
      step.isLast = false;
    }
    const last = steps[steps.length - 1];
    last.isLast = true;
    last.running = last.milliseconds;
    last.milliseconds += BLAZE_MILLISECONDS;
    return steps;
  }

  function play(steps) {
    shown.story = { steps, startedAt: performance.now() };
  }

  // The step of the story that runs now, with its age in milliseconds, or null.
  function storyNow() {
    if (shown.story === null) {
      return null;
    }
    let age = performance.now() - shown.story.startedAt;
    for (const step of shown.story.steps) {
      if (age < step.milliseconds) {
        return { ...step, age };
      }
      age -= step.milliseconds;
    }
    shown.story = null;
    return null;
  }

  /* What leads from the last view to this one. */

  function noticeChanges(previous, view, time) {
    if (previous === null) {
      return;
    }
    if (view.round !== previous.round || view.phase !== previous.phase) {
      shown.givenAt = null;
    }
    if (view.phase === "beam" && previous.phase === "intro") {
      play([{ kind: "opening", area: CENTRE, milliseconds: Math.max(400, view.openAt - time) }]);
    }
    const event = view.lastEvent;
    const before = previous.lastEvent;
    if (event !== null && (before === null || before.at !== event.at || before.kind !== event.kind || before.seat !== event.seat)) {
      noticeEvent(event, previous, view, time);
    }
    if (view.area !== previous.area && shown.story === null) {
      shown.arrival = 1;
      const door = PLACES[view.area].doors.find(({ to }) => {
        return to === previous.area;
      });
      shown.cameBy = null;
      if (door !== undefined) {
        shown.cameBy = door.at;
      }
      shown.turn = 0;
      shown.tilt = 0;
    }
    noticeHits(previous, view);
  }

  function noticeEvent(event, previous, view, time) {
    if (event.kind === "revealed") {
      const { area } = view.seats[event.seat];
      shown.givenAt = { area, symbol: view.revealed };
    } else if (event.kind === "right" || event.kind === "truth") {
      let steps = [];
      let way = null;
      let symbol = null;
      if (view.filled !== null) {
        symbol = view.filled.symbols[view.filled.slot];
        way = findRightWay(previous, view);
      } else if (view.phase !== "done") {
        // Somebody who missed some views gets here when the wheels have stopped again.
        return;
      }
      if (way !== null) {
        steps = journeySteps(way, previous, JOURNEY_MILLISECONDS, symbol);
      }
      const spent = steps.reduce((sum, step) => {
        return sum + step.milliseconds;
      }, 0);
      const left = Math.max(700, view.openAt - time - spent);
      if (view.phase === "done") {
        steps.push({ kind: "end", area: CENTRE, milliseconds: Infinity });
      } else {
        steps.push({ kind: event.kind, area: CENTRE, milliseconds: left });
      }
      play(steps);
    } else if (event.kind === "wrong") {
      const way = findWay(previous, null);
      if (way !== null) {
        play(journeySteps(way, previous, WRONG_JOURNEY_MILLISECONDS, null));
      }
    } else if (event.kind === "struck" && view.seats[event.seat].area === view.area) {
      burst([PLACES[view.area].camera.from[0], 1.4, PLACES[view.area].camera.from[2] - 1], 5, [1.6, 0.5, 2]);
    }
  }

  // Flashes for hits and for foes that fell.
  function noticeHits(previous, view) {
    if (previous.area !== view.area || shown.story !== null) {
      return;
    }
    for (const foe of previous.foes) {
      const now = view.foes.find((candidate) => {
        return candidate.target === foe.target;
      });
      const place = foePlace(foe.target);
      if (now === undefined) {
        if (foe.target !== 2 || view.tormentor === null) {
          burst(place, 7, BIG_FLASH);
        }
      } else if (now.hits < foe.hits) {
        burst([place[0] + (random() - 0.5) * 0.7, place[1] + (random() - 0.5) * 0.7, place[2] + 0.4], 2.4, [1.7, 1.5, 1.1]);
      }
    }
  }

  // About the middle of a foe where you are.
  function foePlace(target) {
    const [x, y, z] = PLACES[shown.view.area].foes[target];
    return [x, y + [0, 1.5, 2.2][target], z];
  }

  // A flash of light that spreads and fades.
  function burst(place, size, colour) {
    if (isReduced) {
      return;
    }
    let free = bursts.find((one) => {
      return one.age === null;
    });
    if (free === undefined) {
      [free] = bursts;
    }
    free.age = 0;
    free.size = size;
    free.colour = colour;
    free.spark.mesh.position.set(...place);
  }

  /* Each frame. */

  // A camera of the test page's own, { from, to }, or null.
  let testCamera = null;

  // The camera of an area at rest: where it stands and what it looks at.
  function cameraFor(view, step, now) {
    const { place } = shown.set;
    if (testCamera !== null) {
      return testCamera;
    }
    let { from, to } = place.camera;
    if (step !== null) {
      if (step.kind === "journey") {
        return { from, to: mixPlaces(to, lightFront(step), 0.72) };
      }
      if (step.kind === "right") {
        return WHEEL_CAMERA;
      }
      return MEETING_CAMERA;
    }
    if (isReduced) {
      return { from, to };
    }
    const { walk } = you(view);
    if (walk !== null && walk.to !== view.area) {
      const progress = clamp(1 - (walk.at - now) / STEP_MILLISECONDS);
      const next = nextArea(view.area, walk.to);
      const door = place.doors.find((candidate) => {
        return candidate.to === next;
      });
      const target = [door.at[0], from[1] + 0.6, door.at[1]];
      const share = smoothStep(0, 1, progress);
      const bob = Math.sin(progress * Math.PI * 4) * 0.05;
      from = mixPlaces(from, target, share * 0.5);
      from[1] += bob;
      to = mixPlaces(to, target, smoothStep(0, 0.6, progress));
    } else if (shown.arrival > 0.001 && shown.cameBy !== null) {
      const door = [shown.cameBy[0], from[1], shown.cameBy[1]];
      from = mixPlaces(from, door, shown.arrival * 0.15);
    }
    return { from, to };
  }

  function updateCamera(view, step, now, delta) {
    const { from, to } = cameraFor(view, step, now);
    camera.position.set(...from);
    ahead.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    let heading = Math.atan2(ahead.x, ahead.z);
    let climb = Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z));
    if (step === null) {
      heading -= shown.turn;
      climb = Math.min(Math.max(climb + shown.tilt, -1.2), 1.35);
    }
    lookPlace.set(from[0] + Math.sin(heading) * Math.cos(climb), from[1] + Math.sin(climb), from[2] + Math.cos(heading) * Math.cos(climb));
    camera.lookAt(lookPlace);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.fov = mix(74, 60, clamp((aspect - 1.3) / 0.45));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Explore flies the camera itself. It says how thin the air is, how bright the picture is and
  // how much light there is in the corners.
  const explorerLook = { airShare: 1, brightness: 1, ambient: 1 };
  function lookAsExplorer(seconds, delta) {
    explorer.beforeDraw({ seconds, delta });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const { air } = shown.set;
    uniforms.uFogDensity.value = air.density * explorerLook.airShare;
    uniforms.uDark.value = explorerLook.brightness;
    uniforms.uAmbientUp.value.set(...air.up).multiplyScalar(explorerLook.ambient);
    uniforms.uAmbientDown.value.set(...air.down).multiplyScalar(explorerLook.ambient);
  }

  // How bright the picture is: it goes dark for a moment between two areas.
  function updateDark(view, step, now) {
    let dark = 1;
    if (!isReduced) {
      if (step === null) {
        const { walk } = you(view);
        if (walk !== null && walk.to !== view.area) {
          dark = smoothStep(0, 110, walk.at - now);
        }
        dark = Math.min(dark, 1 - smoothStep(0.35, 1, shown.arrival));
      } else {
        dark = Math.min(smoothStep(-40, 90, step.age), smoothStep(0, 60, step.milliseconds - step.age));
      }
    }
    uniforms.uDark.value = Math.max(dark, 0.02);
  }

  // The hops of light in a step of the journey, each with how far it has come.
  function hopsNow(step) {
    const { layout } = shown.set;
    const segments = step.hops.map(({ node, turn }) => {
      const segment = layout.segment(node, turn);
      if (segment === null) {
        return null;
      }
      return { ...segment, node, turn, length: distanceBetween(segment.from, segment.to) };
    }).filter((segment) => {
      return segment !== null;
    });
    const total = segments.reduce((sum, segment) => {
      return sum + segment.length;
    }, 0);
    let running = step.milliseconds;
    if (step.isLast) {
      ({ running } = step);
    }
    let front = total * clamp(step.age / running) + 0.01;
    if (isReduced) {
      front = total;
    }
    return segments.map((segment) => {
      const own = Math.min(Math.max(front, 0), segment.length + 2);
      front -= segment.length;
      return { ...segment, front: own };
    });
  }

  // Where the light has got to in a step of the journey.
  function lightFront(step) {
    const hops = hopsNow(step);
    let place = shown.set.place.camera.to;
    for (const { from, to, front, length } of hops) {
      if (front > 0) {
        place = mixPlaces(from, to, clamp(front / length));
      }
    }
    return place;
  }

  // The rolls of light along a path that can be seen from the area shown.
  function rollsAlong(path, view) {
    const { layout } = shown.set;
    const rolls = [];
    path.forEach((node, index) => {
      const { turn } = view.nodes[node];
      const segment = layout.segment(node, turn);
      const next = path[index + 1];
      const isOwn = layout.nodes.has(node) && layout.nodes.get(node).isOwn;
      const isOwnNext = next !== undefined && layout.nodes.has(next) && layout.nodes.get(next).isOwn;
      if (segment !== null && (isOwn || isOwnNext)) {
        rolls.push({ key: `${node} ${turn}`, ...segment, front: null });
      }
    });
    return rolls;
  }

  // The rolls of every locked light in a view. They shine all the time, so they're simply there
  // when you come into a room.
  function lockedRolls(view) {
    return view.locks.flatMap((lock) => {
      return rollsAlong(lock.path, view);
    }).map((roll) => {
      return { ...roll, isSteady: true };
    });
  }

  // Every roll of light to be seen now: { key, from, to, front } (front null: it runs by itself).
  function wantedBeams(view, step) {
    const { layout, place } = shown.set;
    if (step !== null) {
      if (step.kind === "journey") {
        const running = hopsNow(step).filter(({ front }) => {
          return front > 0;
        }).map((hop) => {
          return { ...hop, key: `${hop.node} ${hop.turn}` };
        });
        return [...lockedRolls(step.before), ...running];
      }
      if (step.kind === "right") {
        return lockedRolls(view);
      }
      return [0, 1, 2].map((node) => {
        const { x, z } = layout.nodes.get(node);
        const [hubX, hubY, hubZ] = place.wheel.at;
        return { key: `meeting ${node}`, from: [x, LENS_HEIGHT, z], to: [hubX, hubY, hubZ + 0.8], front: null };
      });
    }
    const wanted = lockedRolls(view);
    if (view.beam !== null) {
      wanted.push(...rollsAlong(view.beam.path, view));
    }
    return wanted;
  }

  function updateBeams(view, step, delta) {
    const wanted = wantedBeams(view, step).slice(-MOST_BEAMS);
    for (const one of beams) {
      const isWanted = wanted.some(({ key }) => {
        return key === one.key;
      });
      if (!isWanted) {
        one.share = ease(one.share, 0, delta, 9);
        if (one.share < 0.02 || isReduced) {
          one.share = 0;
          one.key = null;
        }
      }
    }
    for (const { key, from, to, front, isSteady } of wanted) {
      let one = beams.find((candidate) => {
        return candidate.key === key;
      });
      if (one === undefined) {
        one = beams.find((candidate) => {
          return candidate.key === null;
        });
        if (one === undefined) {
          // Every roll is still fading: the faintest gives way.
          one = beams.reduce((best, candidate) => {
            if (candidate.share < best.share) {
              return candidate;
            }
            return best;
          });
        }
        one.key = key;
        one.front = 0;
        one.share = 0.4;
        if (isSteady) {
          one.front = 999;
          one.share = 1;
        }
      }
      one.from = from;
      one.to = to;
      one.share = ease(one.share, 1, delta, 14);
      if (front === null) {
        one.front += delta * LIGHT_SPEED;
      } else {
        one.front = front;
      }
      if (isReduced) {
        one.share = 1;
        one.front = 999;
      }
    }
    // Three lights at once don't make the air three times as bright.
    const strength = 0.5 / Math.sqrt(Math.max(wanted.length, 1)) ** 1.3;
    beams.forEach((one, index) => {
      one.beam.set(one);
      const reach = clamp(one.front / distanceBetween(one.from, one.to));
      uniforms.uBeamFrom.value[index].set(...one.from);
      uniforms.uBeamTo.value[index].set(...mixPlaces(one.from, one.to, Math.max(reach, 0.02)));
      uniforms.uBeamGlow.value[index] = one.share * strength;
    });
  }

  // How brightly a lens shines, and which way it looks.
  function updateLenses(view, step, delta) {
    const { heads, layout, place } = shown.set;
    const reached = new Set();
    if (step !== null && step.kind === "journey") {
      for (const { node, front } of hopsNow(step)) {
        if (front > 0) {
          reached.add(node);
        }
      }
    }
    const isMeeting = step !== null && ["opening", "truth", "end"].includes(step.kind);
    // While a light runs to its wheel, everything else is as it was before.
    let { nodes } = view;
    if (step !== null && step.kind === "journey") {
      ({ nodes } = step.before);
    }
    const lockShine = uniforms.uDark.value * (1 + Math.sin(uniforms.uSeconds.value * 2.2) * 0.12);
    lockMaterial.color.setRGB(...LOCK_RING.colour.map((part) => {
      return part * lockShine;
    }));
    for (const [node, head] of heads) {
      const now = nodes[node];
      let wantedLight = Number(now.isInBeam);
      let { hasLens } = now;
      let wantedHeading = headingOf(layout, node, now.turn);
      if (step !== null && step.kind === "journey") {
        const hop = step.hops.find((candidate) => {
          return candidate.node === node;
        });
        wantedLight = Number(reached.has(node) || now.isLocked);
        if (hop !== undefined) {
          hasLens = true;
          wantedHeading = headingOf(layout, node, hop.turn);
        }
      } else if (isMeeting && node < MAIN_COUNT) {
        wantedLight = 1;
        const [hubX, , hubZ] = place.wheel.at;
        const { x, z } = layout.nodes.get(node);
        wantedHeading = Math.atan2(hubX - x, hubZ - z);
      }
      if (isReduced || shown.set.isFresh) {
        head.heading = wantedHeading;
        head.light = wantedLight;
      } else {
        head.heading = easeAngle(head.heading, wantedHeading, delta, 9);
        head.light = ease(head.light, wantedLight, delta, 12);
      }
      head.group.rotation.y = head.heading;
      head.show(hasLens, head.light);
      if (head.ring !== null) {
        head.ring.visible = Boolean(now.isLocked) && !isMeeting;
      }
      // The glare is strongest when the lens looks at you.
      scratch.copy(camera.position).sub(head.group.position).setY(0).normalize();
      const facing = scratch.x * Math.sin(head.heading) + scratch.z * Math.cos(head.heading);
      let glare = 0;
      if (hasLens && head.light > 0.02) {
        glare = head.light * mix(1.8, 6, clamp(facing)) * Math.min(1, camera.position.distanceTo(head.group.position) / 16);
      }
      head.spark.set(glare, [1.5, 0.86, 0.32]);
      if (head.diamond !== null) {
        head.diamond.rotation.y = uniforms.uSeconds.value * 0.5 + node;
        head.diamond.position.y = LENS_HEIGHT + 1.85 + Math.sin(uniforms.uSeconds.value * 1.4 + node * 2) * 0.07;
      }
    }
    shown.set.isFresh = false;
  }

  function updateWheel(view, step, delta) {
    const { wheel, area } = shown.set;
    if (wheel === null) {
      return;
    }
    if (area === CENTRE) {
      updateGreatWheel(view, step, wheel);
      return;
    }
    let { rooms } = view;
    if (step !== null && step.kind === "journey") {
      ({ rooms } = step.before);
    }
    const { symbol: shownSymbol, isLit } = rooms.find((room) => {
      return room.area === area;
    });
    let symbol = shownSymbol;
    let blaze = 0;
    if (isLit) {
      blaze = LIT_WHEEL_BLAZE;
    }
    if (step !== null && step.kind === "journey") {
      if (step.symbol !== null) {
        ({ symbol } = step);
      }
      if (step.isLast && !isReduced) {
        blaze = smoothStep(step.running * 0.94, step.running + 90, step.age);
      }
      if (step.isLast && isReduced) {
        blaze = 1;
      }
    }
    wheel.blaze = blaze;
    wheel.symbols[0].set({ symbol, share: 1 + blaze * 0.6 });
    wheel.spark.set(blaze * 7, [2, 1.2, 0.42]);
  }

  // The great wheel: the truth with its gaps, the red blaze when the three lights meet, and the
  // symbols that burn themselves in or break up into gold dust.
  function updateGreatWheel(view, step, wheel) {
    let truth = view.truth;
    if (view.filled !== null) {
      truth = view.filled;
    }
    let dust = 0;
    let blaze = 0;
    let burn = 1;
    if (step !== null && step.kind !== "journey") {
      const progress = clamp(step.age / step.milliseconds);
      if (step.kind === "right") {
        burn = smoothStep(0.05, 0.55, progress);
      } else if (step.kind === "end") {
        burn = smoothStep(0, 500, step.age);
        blaze = smoothStep(200, 700, step.age);
      } else {
        burn = smoothStep(0, 0.2, progress);
        blaze = smoothStep(0.12, 0.3, progress) * smoothStep(1, 0.88, progress);
        dust = smoothStep(0.36, 0.96, progress);
      }
      if (step.kind === "opening") {
        burn = 1;
      }
      if (isReduced) {
        burn = 1;
        dust = 0;
      }
    }
    truth.symbols.forEach((symbol, slot) => {
      let share = 1;
      let gone = dust;
      if (truth === view.filled && slot === truth.slot) {
        // Freshly burnt in: too bright at first.
        share = burn * (1 + (1 - burn) * 2.5);
        gone = Math.max(dust, (1 - burn) * 0.8);
      }
      wheel.symbols[slot].set({ symbol, share, dust: gone });
    });
    wheel.setDust(dust);
    const flicker = 1 + Math.sin(uniforms.uSeconds.value * 9) * 0.06;
    wheel.spark.set(blaze * 4.4 * flicker, [2.3, 0.27, 0.07]);
  }

  // Stands somebody in the room, facing the camera, or takes them away.
  function stand(figure, place, isThere) {
    figure.visible = isThere;
    if (isThere) {
      figure.position.set(...place);
      const { from } = shown.set.place.camera;
      figure.rotation.y = Math.atan2(from[0] - place[0], from[2] - place[2]);
    }
  }

  function updateFigures(view, step, now, delta) {
    const { area, place } = shown.set;
    const seconds = uniforms.uSeconds.value;
    const isJourney = step !== null;
    const room = view.rooms.find((candidate) => {
      return candidate.area === area;
    });
    const hasSpeaker = view.area === area && view.foes.some((foe) => {
      return foe.kind === "speaker";
    });
    stand(figures.speaker, place.foes[0], hasSpeaker && !isJourney);
    figures.speaker.position.y += Math.sin(seconds * 1.6) * 0.22;
    figures.speaker.rotation.z = Math.sin(seconds * 0.9) * 0.08;
    figures.speaker.scale.set(1.2 + Math.sin(seconds * 3.2) * 0.07, 1.2, 1.2);
    stand(figures.bearer, place.foes[1], room !== undefined && room.hasBearer && view.phase !== "done");
    figures.bearer.rotation.z = Math.sin(seconds * 1.1) * 0.015;
    const isTormentorHere = view.tormentor !== null && view.tormentor.area === area;
    stand(figures.tormentor, place.foes[2], isTormentorHere);
    figures.tormentor.position.y = Math.sin(seconds * 1.7) * 0.03;
    let raised = 0;
    if (isTormentorHere && view.tormentor.strikeAt !== null) {
      raised = smoothStep(0, 1, 1 - (view.tormentor.strikeAt - now) / RAISE_MILLISECONDS);
      if (isReduced) {
        // The still picture isn't drawn again before the blow.
        raised = 1;
      }
    }
    let speed = 14;
    if (isReduced) {
      speed = 1000;
    }
    shown.scythe = ease(shown.scythe, raised, delta, speed);
    figures.scythe.rotation.x = 0.15 - shown.scythe * 2.3;
    const others = view.seats.filter((seat) => {
      return !seat.isYou;
    });
    figures.friends.forEach((friend, index) => {
      const seat = others[index];
      const isHere = seat !== undefined && seat.area === area && !isJourney;
      stand(friend, place.friends[index], isHere);
      // They look where you look.
      friend.rotation.y += Math.PI + 0.4 * (index * 2 - 1);
    });
    // What was dropped here.
    const [dropX, dropY, dropZ] = place.drop;
    const hasLens = room !== undefined && room.hasLens && !isJourney;
    droppedLens.group.visible = hasLens;
    droppedLens.group.position.set(dropX, dropY - 2.1 + Math.sin(seconds * 1.8) * 0.08, dropZ);
    droppedLens.group.rotation.y = seconds * 0.7;
    const isGivenHere = shown.givenAt !== null && shown.givenAt.area === area && !isJourney;
    let symbol = null;
    if (isGivenHere) {
      ({ symbol } = shown.givenAt);
    }
    givenSymbol.set({ symbol, share: Number(isGivenHere) });
    // Beside the lens that may lie here too, a little higher.
    givenSymbol.mesh.position.set(place.drop[0], 3.1 + Math.sin(seconds * 1.3) * 0.08, place.drop[2]);
    givenSymbol.mesh.quaternion.copy(camera.quaternion);
    for (const one of bursts) {
      if (one.age !== null) {
        one.age += delta / 0.45;
        if (one.age >= 1) {
          one.age = null;
          one.spark.set(0, [0, 0, 0]);
        } else {
          one.spark.set(one.size * (0.35 + 0.65 * Math.sqrt(one.age)), one.colour.map((part) => {
            return part * (1 - one.age);
          }));
        }
      }
    }
  }

  /* The words over things. */

  const tags = new Map();

  // Where a point of the room is in the picture: { x, y, far } in pixels, or null.
  function onScreen(place) {
    scratch.set(...place).project(camera);
    if (scratch.z > 1 || Math.abs(scratch.x) > 1.05 || Math.abs(scratch.y) > 1.05) {
      return null;
    }
    const point = { x: (scratch.x * 0.5 + 0.5) * width, y: (0.5 - scratch.y * 0.5) * height };
    return { ...point, far: camera.position.distanceTo(scratch.set(...place)) };
  }

  function areaTitle(area) {
    const name = AREA_NAMES[area].replace(/^the /, "");
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  // Everything with words, most important first: { key, place, text, className, health }.
  function wantedTags(view) {
    const { place, layout } = shown.set;
    const isNarrow = width < 520;
    const list = [];
    for (const foe of view.foes) {
      const [x, y, z] = place.foes[foe.target];
      list.push({ key: `foe ${foe.target}`, place: [x, y + [1.95, 3.5, 4.3][foe.target], z], text: FOE_NAMES[foe.target], className: "is-foe", health: foe.hits / foe.mostHits });
    }
    if (view.canTake) {
      list.push({ key: "take", place: [place.drop[0], place.drop[1] + 0.9, place.drop[2]], text: "Pick up the lens", className: "is-action" });
    }
    for (const [node, { x, y, z, isOwn }] of layout.nodes) {
      if (!isOwn) {
        continue;
      }
      let text = nodeName(node);
      let className = "";
      if (isNarrow || NODES[node].kind === "fixed") {
        text = nodeMark(node);
      }
      if (view.nodes[node].canPlace) {
        text = `Place lens: ${nodeMark(node)}`;
        className = "is-action";
      }
      if (view.nodes[node].isLocked) {
        text = `${text}: locked`;
        if (isNarrow) {
          text = nodeMark(node);
        }
        className = "is-locked";
      }
      if (view.phase === "intro") {
        text = "Turn";
        className = "is-action";
      }
      list.push({ key: `node ${node}`, place: [x, y + 1.25, z], text, className });
    }
    if (view.phase === "beam") {
      for (const { to, at } of place.doors) {
        list.push({ key: `door ${to}`, place: [at[0], 7, at[1]], text: areaTitle(to), className: "is-door" });
      }
    }
    const others = view.seats.filter((seat) => {
      return !seat.isYou;
    });
    others.forEach((seat, index) => {
      if (seat.area === view.area && place.friends[index] !== undefined) {
        const [x, , z] = place.friends[index];
        list.push({ key: `friend ${index}`, place: [x, 2.1, z], text: seat.name, className: "is-door" });
      }
    });
    return list;
  }

  function updateTags(view, step) {
    let wanted = [];
    if (step === null && uniforms.uDark.value > 0.6 && view.phase !== "done") {
      wanted = wantedTags(view);
    }
    const taken = [];
    const used = new Set();
    for (const { key, place, text, className, health } of wanted) {
      const point = onScreen(place);
      if (point === null) {
        continue;
      }
      const half = text.length * 3.7 + 9;
      const x = Math.min(Math.max(point.x, half + 2), width - half - 2);
      const y = Math.min(Math.max(point.y, 14), height - 16);
      const isCovered = taken.some((other) => {
        return Math.abs(other.x - x) < other.half + half && Math.abs(other.y - y) < 25;
      });
      if (isCovered) {
        continue;
      }
      taken.push({ x, y, half });
      used.add(key);
      let tag = tags.get(key);
      if (tag === undefined) {
        tag = document.createElement("span");
        tags.set(key, tag);
        tagLayer.append(tag);
      }
      tag.className = `rd-tag ${className}`;
      if (tag.dataset.text !== `${text} ${health}`) {
        tag.dataset.text = `${text} ${health}`;
        tag.textContent = text;
        if (health !== undefined) {
          const bar = document.createElement("span");
          bar.className = "rd-tag-health";
          const left = document.createElement("span");
          left.style.width = `${Math.round(health * 100)}%`;
          bar.append(left);
          tag.append(bar);
        }
      }
      tag.style.transform = `translate(-50%, -50%) translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
    for (const [key, tag] of tags) {
      if (!used.has(key)) {
        tag.remove();
        tags.delete(key);
      }
    }
  }

  // Moves everything on by `delta` seconds and draws the picture.
  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed) {
      return;
    }
    let seconds = (performance.now() / 1000) % 3600;
    if (isReduced) {
      seconds = 5.2;
    }
    uniforms.uSeconds.value = seconds;
    const now = gameNow();
    const step = storyNow();
    let { area } = view;
    if (step !== null) {
      ({ area } = step);
    }
    showArea(area);
    shown.arrival = ease(shown.arrival, 0, delta, 7);
    if (explorer === null) {
      updateDark(view, step, now);
      updateCamera(view, step, now, delta);
    } else {
      lookAsExplorer(seconds, delta);
    }
    updateBeams(view, step, delta);
    updateLenses(view, step, delta);
    updateWheel(view, step, delta);
    updateFigures(view, step, now, delta);
    if (explorer === null) {
      updateTags(view, step);
    }
    renderer.info.reset();
    glow.render(scene, camera);
  }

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

  // Keeps the loop going, but not while the page is hidden or motion is reduced.
  function askForFrame() {
    if (explorer === null && frameRequest === null && !isDestroyed && !isReduced && !document.hidden) {
      frameRequest = requestAnimationFrame(frame);
    }
  }

  // With reduced motion: one picture of how things are, soon after a change.
  function drawStill() {
    if (stillTimer !== null) {
      return;
    }
    stillTimer = setTimeout(() => {
      stillTimer = null;
      if (isReduced && explorer === null) {
        shown.arrival = 0;
        draw(10);
      }
    }, 30);
  }

  // What a still picture depends on, so that one is only drawn when something is new.
  let stillKey = "";
  function stillKeyFor(view) {
    const step = storyNow();
    let stepName = "none";
    if (step !== null) {
      stepName = `${step.kind} ${step.area}`;
    }
    const { t, readyAt, hint, ...rest } = view;
    return `${stepName} ${JSON.stringify(rest)}`;
  }

  /* Tapping things and looking round. */

  // Everything that can be tapped now: { target, place, radius in metres, rank }. A smaller
  // rank wins over the big things behind it.
  function tapSpots(view) {
    const { place, layout } = shown.set;
    const spots = [];
    for (const foe of view.foes) {
      spots.push({ target: { k: "shoot", n: foe.target }, place: foePlace(foe.target), radius: [1.5, 1.1, 1.5][foe.target], rank: 0.6 });
    }
    if (view.canTake) {
      spots.push({ target: { k: "take" }, place: place.drop, radius: 0.8, rank: 0.4 });
    }
    for (const [node, { x, y, z, isOwn }] of layout.nodes) {
      if (!isOwn || NODES[node].kind === "fixed") {
        continue;
      }
      let target = { k: "turn", n: node };
      if (view.nodes[node].canPlace) {
        target = { k: "place", n: node };
      }
      spots.push({ target, place: [x, y + LENS_HEIGHT - 0.6, z], radius: 1.7, rank: 0.8 });
      // Its name, on the pedestal.
      spots.push({ target, place: [x, y + 1.25, z], radius: 1.2, rank: 0.8 });
      if (node < MAIN_COUNT) {
        spots.push({ target: { k: "light", n: node }, place: [x, y + LENS_HEIGHT + 1.85, z], radius: 0.6, rank: 0.7 });
      }
    }
    for (const { to, at } of place.doors) {
      spots.push({ target: { k: "walk", a: to }, place: [at[0], 2.8, at[1]], radius: 2.4, rank: 1 }, { target: { k: "walk", a: to }, place: [at[0], 7, at[1]], radius: 1.4, rank: 1 });
    }
    return spots;
  }

  // The thing under a point of the screen, or null. The closest fit wins, and small things are
  // never harder to hit than a 44 pixel button.
  function targetAt(clientX, clientY) {
    if (shown.view === null || shown.set === null || storyNow() !== null) {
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
      const reach = Math.max(22, (radius / point.far) * pixelsPerMetre);
      const share = Math.hypot(point.x - (clientX - box.left), point.y - (clientY - box.top)) / reach;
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
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, turn: shown.turn, tilt: shown.tilt, isLooking: false };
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
    if (!drag.isLooking && Math.abs(across) > DRAG_START_PIXELS) {
      drag.isLooking = true;
      canvas.setPointerCapture(event.pointerId);
    }
    if (drag.isLooking) {
      shown.turn = drag.turn - across * RADIANS_PER_PIXEL;
      tiltTo(drag.tilt + (event.clientY - drag.y) * RADIANS_PER_PIXEL);
      if (isReduced) {
        drawStill();
      }
    }
  }

  function tiltTo(tilt) {
    shown.tilt = Math.min(Math.max(tilt, -MOST_TILT), MOST_TILT);
  }

  function onPointerUp(event) {
    if (drag === null || event.pointerId !== drag.id) {
      return;
    }
    if (!drag.isLooking && event.type === "pointerup" && onPress !== null) {
      const target = targetAt(event.clientX, event.clientY);
      if (target !== null) {
        onPress(target);
      }
    }
    drag = null;
  }

  function onVisibilityChange() {
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away. It mostly hands them back soon; if it doesn't, the
  // room says so. A page in the background waits until somebody looks at it again.
  let lostTimer = null;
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
    } else if (onLost !== null) {
      onLost();
    }
  }

  function onContextRestored() {
    clearTimeout(lostTimer);
    if (isReduced) {
      drawStill();
    }
  }

  function resize() {
    const nextWidth = Math.max(1, wrapper.clientWidth);
    const nextHeight = Math.max(1, wrapper.clientHeight);
    if (nextWidth === width && nextHeight === height) {
      return;
    }
    width = nextWidth;
    height = nextHeight;
    applySize();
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
  const observer = new ResizeObserver(resize);
  observer.observe(wrapper);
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
    setAirShare(share) {
      explorerLook.airShare = share;
    },
    // 1 is the room's own light; 0 is black, for the moment between two halls.
    setBrightness(brightness) {
      explorerLook.brightness = brightness;
    },
    setAmbient(ambient) {
      explorerLook.ambient = ambient;
    },
    readArea() {
      return shown.view.area;
    },
    setArea(area) {
      if (shown.view === null) {
        return;
      }
      shown.view = { ...shown.view, area, seats: shown.view.seats.map((seat) => { return { ...seat, area }; }) };
      showArea(area);
    },
  };

  // Frees everything the room made: models, materials, pictures and the canvas.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    isDestroyed = true;
    clearTimeout(stillTimer);
    clearTimeout(lostTimer);
    clearTimeout(idleTimer);
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
    }
    observer.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    scene.traverse((item) => {
      if (item.isMesh) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    diamondGeometry.dispose();
    lockGeometry.dispose();
    lockMaterial.dispose();
    lenses.dispose();
    wheels.dispose();
    figures.dispose();
    surfaces.dispose();
    pictures.dispose();
    glow.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) {
      renderer.forceContextLoss();
    }
    wrapper.remove();
  }

  const room = {
    update(view, time) {
      const previous = shown.view;
      shown.gameTime = time;
      shown.gameTimeAt = performance.now();
      shown.view = view;
      noticeChanges(previous, view, time);
      if (isReduced) {
        const key = stillKeyFor(view);
        if (key !== stillKey) {
          stillKey = key;
          drawStill();
        }
      }
      askForFrame();
      if (previous === null) {
        idleTimer = setTimeout(buildAhead, 900);
      }
    },
    // Looks a little further round. `key` is the name of an arrow key.
    lookBy(key) {
      if (key === "ArrowLeft") {
        shown.turn -= KEY_TURN;
      } else if (key === "ArrowRight") {
        shown.turn += KEY_TURN;
      } else if (key === "ArrowUp") {
        tiltTo(shown.tilt + KEY_TURN / 2);
      } else if (key === "ArrowDown") {
        tiltTo(shown.tilt - KEY_TURN / 2);
      }
      if (isReduced) {
        drawStill();
      }
    },
    // Ends the picture that plays now. After the light's journey the great wheel still shows.
    skip() {
      if (shown.story === null) {
        return;
      }
      const step = storyNow();
      if (step === null || step.kind === "end" || performance.now() - shown.story.startedAt < SKIP_CALM_MILLISECONDS) {
        return;
      }
      let rest = [];
      if (step.kind === "journey") {
        rest = shown.story.steps.filter(({ kind }) => {
          return kind !== "journey";
        });
      }
      shown.story = null;
      if (rest.length > 0) {
        play(rest);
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
      return !isDestroyed;
    },
    // For the test page: looks from anywhere, and tells what the last picture cost.
    setCamera(from) {
      testCamera = from;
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
