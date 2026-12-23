// The 3D rooms of Shuro Chi, from the raid Last Wish. This file runs them: the lamps, the camera, the
// frame loop, pressing on things, and turning a view (js/games/shuro-chi-view.js) into who stands
// where. What things look like is in
//   shuro-chi-scene-paint.js     painted surfaces
//   shuro-chi-scene-shapes.js    turned stone, limbs, armour, cloth
//   shuro-chi-scene-kit.js       materials, batches, jointed figures
//   shuro-chi-scene-plates.js    the round plates of both rooms
//   shuro-chi-scene-pergola.js   her pergola on the terrace
//   shuro-chi-scene-hall.js      the puzzle room
//   shuro-chi-scene-figures.js   Guardians and the Knight
//   shuro-chi-scene-taken.js     Shuro Chi and the Taken
//   shuro-chi-scene-effects.js   crystals, beams, shield, rift, sparks, shots, dust
//
// Both rooms are built once and only one is shown at a time. The panel in js/play/shuro-chi.js plays the whole
// game without this file, so everything here only shows what the view says.

import { makeRandom, smoothStep, clamp } from "./shuro-chi-scene-paint.js";
import { createKit } from "./shuro-chi-scene-kit.js";
import { buildPergola, DAIS_HEIGHT, PRISM_PLACES, SUN_FROM } from "./shuro-chi-scene-pergola.js";
import { buildHall, DISC_HEIGHT, PLATE_PLACES, WALLS } from "./shuro-chi-scene-hall.js";
import { PLATE_TOP } from "./shuro-chi-scene-plates.js";
import { makeGuardian, makeKnight, makeKnightShape } from "./shuro-chi-scene-figures.js";
import { makeShuro, makeTaken, makeTakenShape } from "./shuro-chi-scene-taken.js";
import { createEffects, ease } from "./shuro-chi-scene-effects.js";
import { createSharpness } from "./room-detail.js";
import { PHALANX_SLAM_MILLISECONDS } from "../games/shuro-chi-ops.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";
const TEAM_COLOURS = ["#f0b24a", "#7ccf6e", "#b9a2ff", "#ff9fa8"];
const SHADOW_SIZES = { high: 2048, medium: 1536, low: 1024 };
// How far a finger may slip and still count as a press.
const PRESS_SLACK = 9;
const DEATH_SECONDS = 0.8;
// How long a room takes to go dark before the other one comes.
const FADE_SECONDS = 0.35;
const TRIANGLE_MILLISECONDS = 1100;
// How long a view that somebody dragged stays where they left it.
const RECENTRE_MILLISECONDS = 3500;
const SHURO_SIZE = 2.15;
const SHURO_HEIGHT = 3.7;

// The small Taken of each floor, then the Knight or Ogre and the Eye of Riven of its second fight.
const SMALL_TAKEN = ["Thrall", "Psion", "Acolyte"];
const FOE_PLACES = [[-6.6, 0, 1.6], [-2.6, DAIS_HEIGHT, 3.1], [2.9, DAIS_HEIGHT, 2.7], [6.4, 0, 0.8], [-4.3, DAIS_HEIGHT, -0.4], [4.4, DAIS_HEIGHT, -0.8]];
// Where each Guardian waits: among the pillars at the front, and on both sides of the nine plates.
const PERGOLA_HOMES = [[-4.8, 0, 8.9], [-2.3, 0, 10], [4.3, 0, 9.7], [6.7, 0, 8]];
const HALL_HOMES = [[-7.3, 0, 5.4], [-9, 0, 2.9], [9, 0, 2.9], [7.3, 0, 5.4]];
const PHALANX_FROM = [-9.6, 0, -9.2];
const PHALANX_TO = [-7.6, 0, -2.4];

// Seconds since `moment` (null for never).
function secondsSince(moment, seconds) {
  if (moment === null) {
    return 0;
  }
  return seconds - moment;
}

// Builds the rooms in `host`. onPress(target) gets what was pressed: { k: "shoot", n }, { k: "prism", p },
// { k: "beam", q }, { k: "fire" }, { k: "step", p } or { k: "phalanx" }. Returns { update, setMotionReduced, resize,
// destroy, isWebGl, drawn }; without WebGL they do nothing and isWebGl() is false.
export async function createRoom(host, { quality, isMotionReduced, onPress }) {
  let THREE = null;
  let renderer = null;
  try {
    THREE = await import(THREE_URL);
    renderer = new THREE.WebGLRenderer({ antialias: quality !== "low", powerPreference: "high-performance" });
  } catch (error) {
    console.warn("[shuro-chi] the rooms could not start; the panel still works", error);
    return { update() {}, setMotionReduced() {}, resize() {}, destroy() {}, isWebGl() { return false; } };
  }

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;background:#0c0a14";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  // However sharply it is drawn, the picture fills the room's place on the page.
  canvas.style.cssText = "display:block;width:100%;height:100%";
  // Goes dark between the two rooms.
  const curtain = document.createElement("div");
  curtain.style.cssText = "position:absolute;inset:0;pointer-events:none;background:#07060d;opacity:0";
  const labelLayer = document.createElement("div");
  labelLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  wrapper.append(canvas, curtain, labelLayer);
  host.appendChild(wrapper);

  const sharpness = createSharpness(renderer, resize);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Only the rooms throw hard shadows, and they stand still, so the picture is drawn once per room.
  renderer.shadowMap.autoUpdate = false;
  // Counted over all the drawings of one frame, not only the last.
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  // The vendored build has no fog class, and the renderer only needs these fields.
  scene.fog = { isFogExp2: true, color: new THREE.Color(0x7fa3a3), density: 0.012, name: "" };
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 300);
  const kit = createKit(THREE, quality);
  const clock = { value: 0 };
  const pergola = buildPergola(kit, clock);
  const hall = buildHall(kit, clock);
  scene.add(pergola.group, hall.group);
  const effects = createEffects(kit, scene, pergola.group, clock);

  /* The lamps: the sky, one sun or moon, and three small ones that the rooms share. */

  const sky = new THREE.HemisphereLight(0xffffff, 0x806a50, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZES[quality], SHADOW_SIZES[quality]);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  scene.add(sky, sun, sun.target);
  const lamps = [0, 1, 2].map(() => {
    const lamp = new THREE.PointLight(0xffffff, 0, 26, 1.7);
    scene.add(lamp);
    return lamp;
  });

  // The light of each mood. `sun` is where it comes from.
  const MOODS = {
    day: { sky: 0xb4bcae, ground: 0xd8985a, skyPower: 1.7, sunColour: 0xffc478, sunPower: 9.5, sun: SUN_FROM, fog: 0xa9cdcb, density: 0.0125, exposure: 1 },
    dusk: { sky: 0xc06a42, ground: 0x7a3c1c, skyPower: 1.7, sunColour: 0xffa658, sunPower: 7, sun: SUN_FROM, fog: 0xa8431c, density: 0.033, exposure: 1 },
    hall: { sky: 0x9292a8, ground: 0x514866, skyPower: 2.1, sunColour: 0xe9e6d0, sunPower: 3, sun: [5, 40, 7], fog: 0x23262f, density: 0.02, exposure: 1.1 },
  };
  const light = { sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), fog: new THREE.Color() };
  const mixed = new THREE.Color();

  /* Everybody who can turn up. */

  const boss = makeShuro(kit);
  boss.figure.mesh.scale.setScalar(SHURO_SIZE);
  pergola.group.add(boss.figure.mesh);
  const knightShape = makeKnightShape(kit);
  // One actor for a Taken at one of the six places. They're made when a floor first needs them.
  const shapes = new Map();
  function makeFoe(name) {
    if (name === "Knight") {
      const knight = makeKnight(kit, knightShape);
      knight.figure.uniforms.ink.value = 1;
      knight.figure.mesh.scale.setScalar(1.5);
      return { ...knight, high: 3 };
    }
    if (!shapes.has(name)) {
      shapes.set(name, makeTakenShape(kit, name));
    }
    return makeTaken(kit, name, shapes.get(name));
  }
  const troupe = new Map();
  function foeActor(name, place) {
    const key = `${name}:${place}`;
    if (!troupe.has(key)) {
      const actor = makeFoe(name);
      actor.figure.mesh.visible = false;
      pergola.group.add(actor.figure.mesh);
      troupe.set(key, actor);
    }
    return troupe.get(key);
  }
  for (let place = 0; place < 4; place += 1) {
    foeActor(SMALL_TAKEN[0], place);
  }
  const foes = FOE_PLACES.map((place) => {
    return { place, actor: null, name: "", hits: 0, bornAt: 0, diedAt: null, flash: 0 };
  });
  const phalanx = { actor: makeFoe("Phalanx"), isUp: false, bornAt: 0, diedAt: null, flash: 0 };
  hall.group.add(phalanx.actor.figure.mesh);
  let bodies = [];
  const random = makeRandom(99);

  const state = {
    view: null,
    viewStamp: 0,
    // The Guardian who's next when you play alone, or null.
    picked: null,
    isReduced: Boolean(isMotionReduced),
    isDestroyed: false,
    isLost: false,
    frameHandle: 0,
    lastFrame: 0,
    seconds: 0,
    width: 0,
    height: 0,
    // Which room is shown, and how dark the curtain between them is (0 to 1).
    room: "",
    dark: 0,
    haze: 0,
    bossPain: 0,
    bossFree: 0,
    charge: 0,
    // When the beams of the closed triangle go out, by the browser's clock: it runs on when motion is reduced.
    triangleUntil: 0,
    shake: 0,
    turn: 0,
    tilt: 0,
    // True while a view somebody dragged around swings back to straight ahead.
    isRecentring: false,
    // When a dragged view starts to swing back by itself, by the browser's clock.
    recentreAt: Infinity,
    hasCamera: false,
    picks: [],
  };
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  let wideness = 60;
  let drag = null;
  let lastTapAt = 0;
  const labels = new Map();

  // The game's time now: the last view's, plus how long ago that came.
  function gameTime() {
    return state.view.t + Math.min(1500, performance.now() - state.viewStamp);
  }

  function roomOf(view) {
    if (view.phase === "puzzle") {
      return "hall";
    }
    return "pergola";
  }

  /* ---------------------------------------------------------------- */
  /* Taking in a view                                                   */
  /* ---------------------------------------------------------------- */

  function isBetween(view) {
    return view.phase === "intro" || view.phase === "break" || view.phase === "done";
  }

  // Which crystal plate a Guardian holds, or null.
  function prismOf(view, guardian) {
    const held = view.prisms.find((entry) => {
      return entry.guardian === guardian;
    });
    if (held === undefined || view.phase !== "prisms") {
      return null;
    }
    return held.prism;
  }

  // Where a Guardian should be right now.
  function placeOf(view, guardian) {
    if (roomOf(view) === "hall") {
      const { plate } = view.guardians[guardian];
      if (plate !== null) {
        const [x, , z] = PLATE_PLACES[plate];
        return [x, PLATE_TOP * 0.86, z];
      }
      return HALL_HOMES[guardian];
    }
    const prism = prismOf(view, guardian);
    if (prism !== null) {
      const [x, , z] = PRISM_PLACES[prism];
      return [x, PLATE_TOP, z];
    }
    return PERGOLA_HOMES[guardian];
  }

  function dressGuardians(view) {
    if (bodies.length > 0) {
      return;
    }
    bodies = view.guardians.map((member, guardian) => {
      const actor = makeGuardian(kit, TEAM_COLOURS[guardian % TEAM_COLOURS.length], guardian);
      actor.figure.mesh.scale.setScalar(1.12);
      scene.add(actor.figure.mesh);
      return { actor, place: null, facing: Math.PI, run: 0, aim: 0, kick: 0, crouch: 0, fall: 0, glow: 0 };
    });
  }

  function scatter(place, count, colour, speed) {
    for (let index = 0; index < count; index += 1) {
      effects.spark(place, [(random() - 0.5) * speed, random() * speed * 0.6, (random() - 0.5) * speed], colour, 0.5 + random() * 0.7, 0.14 + random() * 0.18);
    }
  }

  // One shot from a Guardian of yours (or anybody's) at a place.
  function fireAt(view, place) {
    if (state.isReduced) {
      return;
    }
    const able = [];
    bodies.forEach((body, guardian) => {
      if (body.place !== null && view.guardians[guardian].plate === null) {
        able.push(guardian);
      }
    });
    if (able.length === 0) {
      return;
    }
    let shooter = able[Math.floor(random() * able.length)];
    if (!view.isParty && able.includes(state.picked)) {
      shooter = state.picked;
    }
    const body = bodies[shooter];
    body.kick = 1;
    const ahead = Math.atan2(place[0] - body.place[0], place[2] - body.place[2]);
    effects.shoot([body.place[0] + Math.sin(ahead) * 0.95, body.place[1] + 1.55, body.place[2] + Math.cos(ahead) * 0.95], place);
  }

  // Takes in the Taken of this view: who came, who was hit, who fell.
  function noteFoes(view, before) {
    foes.forEach((foe, index) => {
      const seen = view.foes.find((entry) => {
        return entry.foe === index;
      });
      let hits = 0;
      if (seen !== undefined) {
        hits = seen.hitsLeft;
      }
      if (hits > 0 && (foe.hits === 0 || before === null || before.floor !== view.floor)) {
        let name = SMALL_TAKEN[view.floor % SMALL_TAKEN.length];
        if (index === 5) {
          name = "Eye of Riven";
        } else if (index === 4) {
          name = "Knight";
          if (seen.name.includes("Ogre")) {
            name = "Ogre";
          }
        }
        if (foe.actor !== null) {
          foe.actor.figure.mesh.visible = false;
        }
        foe.actor = foeActor(name, index);
        foe.name = seen.name;
        foe.bornAt = state.seconds + (index % 4) * 0.12;
        foe.diedAt = null;
      } else if (hits < foe.hits) {
        const middle = [foe.place[0], foe.place[1] + foe.actor.high * 0.55, foe.place[2]];
        foe.flash = 1;
        fireAt(view, middle);
        scatter(middle, 9, 0xb8fff2, 5);
        if (hits === 0) {
          foe.diedAt = state.seconds;
          scatter(middle, 16, 0x9fe8ff, 7);
        }
      }
      foe.hits = hits;
    });
  }

  function notePhalanx(view) {
    const isUp = view.puzzle !== null && view.puzzle.phalanx !== null;
    if (isUp && !phalanx.isUp) {
      phalanx.bornAt = state.seconds;
      phalanx.diedAt = null;
    } else if (!isUp && phalanx.isUp) {
      phalanx.diedAt = state.seconds;
      if (view.lastEvent !== null && view.lastEvent.kind === "pushed" && view.t - view.lastEvent.at < 600) {
        state.shake = 1;
        scatter([PHALANX_TO[0] + 1, 0.4, PHALANX_TO[2]], 24, 0xffa070, 9);
      } else {
        fireAt(view, [PHALANX_TO[0], 1.6, PHALANX_TO[2]]);
        scatter([PHALANX_TO[0], 1.6, PHALANX_TO[2]], 18, 0x9fe8ff, 6);
      }
    }
    phalanx.isUp = isUp;
  }

  // Takes in the crystals, beams, her shield and her health.
  function notePergola(view, before) {
    const isCrystals = view.phase === "prisms";
    PRISM_PLACES.forEach((place, prism) => {
      const holder = view.prisms[prism];
      const isHeld = isCrystals && holder !== undefined && holder.guardian !== null;
      effects.setCrystal(prism, isCrystals && !isHeld);
      let awake = 0.2;
      if (isHeld) {
        awake = 1.7;
      } else if (isCrystals) {
        awake = 1;
      }
      pergola.plates.set(prism, awake);
    });
    if (before !== null && before.phase === "prisms" && view.phase === "damage") {
      state.triangleUntil = performance.now() + TRIANGLE_MILLISECONDS;
      state.shake = Math.max(state.shake, 0.7);
      effects.flare();
      scatter([0, SHURO_HEIGHT, 0], 46, 0xc8fff8, 11);
    }
    if (view.damage !== null && before !== null && before.damage !== null) {
      if (view.damage.hits > before.damage.hits) {
        state.bossPain = 1;
        const spot = [(random() - 0.5) * 0.7, SHURO_HEIGHT + random() * 1.1, 0.3];
        fireAt(view, spot);
        scatter(spot, 7, 0xffc08a, 5);
      }
      if (view.damage.isInterrupted && !before.damage.isInterrupted) {
        state.bossPain = 1.6;
        effects.flare();
        scatter([0, SHURO_HEIGHT + 0.4, 0.5], 40, 0xd9b6ff, 10);
      }
    }
  }

  // Shows a new mistake where it happened.
  function noteEvents(view, before) {
    if (view.lastEvent === null || before === null || (before.lastEvent !== null && before.lastEvent.at === view.lastEvent.at)) {
      return;
    }
    const body = bodies[view.lastEvent.guardian];
    if (body !== undefined && body.place !== null) {
      scatter([body.place[0], body.place[1] + 1, body.place[2]], 18, 0xff9a60, 5);
    }
  }

  // Shows a new view. `time` is the game's time, `picked` the Guardian the next plate would go to when you play
  // alone, whose used plates are dimmed, or null for nobody.
  function update(view, time, picked = null) {
    if (state.isDestroyed || view === null) {
      return;
    }
    const before = state.view;
    dressGuardians(view);
    state.view = view;
    state.viewStamp = performance.now() - Math.max(0, time - view.t);
    state.picked = picked;
    if (before !== null && (before.phase !== view.phase || (view.puzzle !== null && before.puzzle !== null && before.puzzle.picture !== view.puzzle.picture))) {
      state.isRecentring = true;
    }
    noteFoes(view, before);
    notePhalanx(view);
    notePergola(view, before);
    noteEvents(view, before);
    if (view.puzzle !== null) {
      hall.setPictures(view.puzzle);
    } else if (roomOf(view) !== state.room) {
      hall.setPictures(null);
    }
    askForFrame();
  }

  /* ---------------------------------------------------------------- */
  /* Moving everybody                                                   */
  /* ---------------------------------------------------------------- */

  function animateGuardians(delta, shadows) {
    const { view, seconds } = state;
    const now = gameTime();
    bodies.forEach((body, guardian) => {
      const member = view.guardians[guardian];
      const mesh = body.actor.figure.mesh;
      const wanted = placeOf(view, guardian);
      if (body.place === null || state.isReduced) {
        body.place = wanted.slice();
      }
      const awayX = wanted[0] - body.place[0];
      const awayZ = wanted[2] - body.place[2];
      const away = Math.hypot(awayX, awayZ);
      const reach = Math.min(1, (delta * 9 + away * delta * 3) / Math.max(0.001, away));
      body.place[0] += awayX * reach;
      body.place[2] += awayZ * reach;
      body.place[1] = ease(body.place[1], wanted[1], 14, delta);
      // Nobody runs through her dais: they climb it.
      const inwards = Math.hypot(body.place[0], body.place[2]);
      if (roomOf(view) === "pergola" && inwards < 5.95) {
        body.place[1] = Math.max(body.place[1], DAIS_HEIGHT);
      }
      const prism = prismOf(view, guardian);
      const isRunning = away > 0.14;
      let run = 0;
      let facing = Math.PI;
      if (roomOf(view) === "pergola") {
        facing = Math.atan2(-body.place[0], -body.place[2]);
        if (prism !== null && view.prisms[prism].target !== null) {
          const to = PRISM_PLACES[view.prisms[prism].target];
          facing = Math.atan2(to[0] - body.place[0], to[2] - body.place[2]);
        }
      } else if (view.puzzle !== null) {
        const wall = WALLS[view.puzzle.picture].at;
        facing = Math.atan2(wall[0] - body.place[0], wall[1] - body.place[2]);
      }
      if (isRunning) {
        run = 1;
        facing = Math.atan2(awayX, awayZ);
      }
      let turnBy = facing - body.facing;
      turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
      body.facing += turnBy * (1 - Math.exp(-10 * delta));
      let aimShare = 0;
      if (!isRunning && (view.phase === "adds" || view.phase === "damage" || (view.puzzle !== null && view.puzzle.phalanx !== null && member.plate === null))) {
        aimShare = 1;
      }
      let fall = 0;
      if (member.dazedUntil > now) {
        fall = 0.85;
      }
      let glow = 0;
      if (prism !== null) {
        glow = 0.75;
      } else if (member.plate !== null && member.burnsAt !== null) {
        // The plate heats up under whoever stands on it too long.
        glow = 0.08 + 0.7 * smoothStep(3500, 0, member.burnsAt - now);
      }
      body.run = ease(body.run, run, 12, delta);
      body.aim = ease(body.aim, aimShare, 9, delta);
      body.fall = ease(body.fall, fall, 7, delta);
      body.glow = ease(body.glow, glow, 6, delta);
      body.kick = Math.max(0, body.kick - delta * 6);
      body.actor.figure.uniforms.whiteness.value = body.glow * (0.88 + 0.12 * Math.sin(seconds * 9 + guardian));
      body.actor.animate(seconds, { run: body.run, aim: body.aim, kick: body.kick, crouch: 0, fall: body.fall, offset: guardian * 1.7 });
      mesh.position.set(...body.place);
      mesh.rotation.y = body.facing;
      shadows.push({ place: [body.place[0], body.place[1], body.place[2]], size: 1.9 });
    });
  }

  function animateFoes(delta, shadows) {
    const { seconds } = state;
    foes.forEach((foe, index) => {
      if (foe.actor === null) {
        return;
      }
      const { figure } = foe.actor;
      const deadFor = secondsSince(foe.diedAt, seconds);
      figure.mesh.visible = state.room === "pergola" && (foe.hits > 0 || (foe.diedAt !== null && deadFor < DEATH_SECONDS && !state.isReduced));
      if (!figure.mesh.visible) {
        return;
      }
      let arrived = smoothStep(0, 1.1, seconds - foe.bornAt);
      if (state.isReduced) {
        arrived = 1;
      }
      foe.flash = Math.max(0, foe.flash - delta * 8);
      figure.uniforms.flash.value = foe.flash * 0.6;
      // They come out of nothing and go back into it.
      figure.uniforms.crumble.value = clamp(Math.max(deadFor / DEATH_SECONDS, 1 - arrived), 0, 1);
      foe.actor.animate(seconds, { walk: 0.25 * (1 - arrived), offset: index * 1.37, slam: 0 });
      const sway = Math.sin(seconds * 0.7 + index * 2) * 0.3;
      figure.mesh.position.set(foe.place[0] + sway, foe.place[1], foe.place[2]);
      figure.mesh.rotation.y = Math.atan2(0.5 - foe.place[0], 11 - foe.place[2]) + Math.sin(seconds * 0.5 + index) * 0.2;
      shadows.push({ place: [foe.place[0] + sway, foe.place[1], foe.place[2]], size: foe.actor.high * 1.15 });
    });
  }

  function animatePhalanx(shadows) {
    const { view, seconds } = state;
    const { figure } = phalanx.actor;
    const deadFor = secondsSince(phalanx.diedAt, seconds);
    figure.mesh.visible = state.room === "hall" && (phalanx.isUp || (phalanx.diedAt !== null && deadFor < DEATH_SECONDS && !state.isReduced));
    if (!figure.mesh.visible || view.puzzle === null) {
      effects.setSlam(null, 0);
      return;
    }
    let share = 1;
    if (phalanx.isUp) {
      share = 1 - clamp((view.puzzle.phalanx.slamsAt - gameTime()) / PHALANX_SLAM_MILLISECONDS, 0, 1);
      effects.setSlam(PHALANX_TO, share);
    } else {
      effects.setSlam(null, 0);
    }
    const walked = smoothStep(0, 0.5, share);
    const place = [0, 1, 2].map((axis) => {
      return PHALANX_FROM[axis] + (PHALANX_TO[axis] - PHALANX_FROM[axis]) * walked;
    });
    let walk = 0;
    if (walked < 0.98) {
      walk = 0.8;
    }
    figure.uniforms.crumble.value = clamp(deadFor / DEATH_SECONDS, 0, 1);
    phalanx.actor.animate(seconds, { walk, offset: 0.4, slam: smoothStep(0.75, 1, share) });
    figure.mesh.position.set(...place);
    figure.mesh.rotation.y = Math.atan2(2 - place[0], 5 - place[2]);
    shadows.push({ place, size: 3.4 });
  }

  const hands = new THREE.Vector3();
  function animateBoss(delta) {
    const { view, seconds } = state;
    const mesh = boss.figure.mesh;
    state.bossPain = Math.max(0, state.bossPain - delta * 3.4);
    let free = 0;
    if (view.phase === "done" && view.isFreed) {
      free = 1;
    }
    state.bossFree = ease(state.bossFree, free, 1.4, delta);
    let charge = 0;
    if (view.phase === "damage") {
      charge = 0.3 + 0.7 * clamp(1 - (view.damage.endsAt - gameTime()) / 9000, 0, 1);
    }
    state.charge = ease(state.charge, charge, 3, delta);
    boss.animate(seconds, { charge: Math.min(1, state.charge * 1.4), pain: Math.min(1, state.bossPain), free: state.bossFree });
    // She never quite faces you.
    mesh.rotation.y = 0.5 * (1 - state.bossFree) + Math.sin(seconds * 0.23) * 0.12;
    mesh.position.set(Math.sin(seconds * 0.37) * 0.22, SHURO_HEIGHT + Math.sin(seconds * 0.8) * 0.12 - state.bossFree * 0.55, 0);
    boss.figure.uniforms.flash.value = Math.min(1, state.bossPain) * 0.3;
    hands.copy(boss.betweenHands());
    // Between floors there's only a little of her light. While the crystals are out the cracks draw in, so that
    // the crystal at the back shows.
    let rift = 0.3;
    let spread = 1;
    let shield = 0;
    if (!isBetween(view)) {
      rift = 1;
      shield = 1;
    }
    if (view.phase === "prisms") {
      spread = 0.78;
    }
    pergola.frontMesh.visible = view.phase !== "prisms";
    if (view.phase === "damage" || view.phase === "done") {
      shield = 0;
    }
    if (free === 1) {
      rift = 0;
    }
    effects.setPowers({ rift, spread, shield, charge: Math.max(0, charge - 0.1) });
    effects.follow(mesh.position, hands, camera);
    if (!state.isReduced && rift > 0.3 && random() < delta * 80) {
      // Embers round her: some orange, some white, a few as large as a hand.
      const angle = random() * Math.PI * 2;
      const colours = [0xeafff6, 0x9ff0dc, 0xff7a2c, 0xff5418];
      const reach = 0.9 + random() * 2.2;
      effects.spark([mesh.position.x + Math.cos(angle) * reach, mesh.position.y - 2.4 + random() * 4.2, -0.8 + random()], [Math.cos(angle) * 0.8, 0.9 + random() * 1.2, 0.2], colours[Math.floor(random() * 4)], 1.9, 0.12 + random() ** 3 * 0.34);
    }
  }

  function animateBeams() {
    const { view } = state;
    const isFlaring = view.phase === "damage" && !state.isReduced && performance.now() < state.triangleUntil;
    for (let prism = 0; prism < 3; prism += 1) {
      let target = null;
      if (view.phase === "prisms") {
        target = view.prisms[prism].target;
      } else if (isFlaring) {
        target = (prism + 2) % 3;
      }
      if (target === null) {
        effects.setBeam(prism, null, null);
      } else {
        const from = PRISM_PLACES[prism];
        const to = PRISM_PLACES[target];
        effects.setBeam(prism, [from[0], 1.65, from[2]], [to[0], 1.65, to[2]]);
      }
    }
  }

  // Shows on the nine plates who stands where: a plate glows in its Guardian's colour.
  function animatePlates() {
    const { view } = state;
    if (view.puzzle === null) {
      return;
    }
    let picked = null;
    if (!view.isParty && state.picked !== null) {
      picked = view.guardians[state.picked];
    }
    for (let plate = 0; plate < PLATE_PLACES.length; plate += 1) {
      const standing = view.guardians.findIndex((member) => {
        return member.plate === plate;
      });
      if (standing !== -1) {
        hall.plates.set(plate, 1.7, TEAM_COLOURS[standing % TEAM_COLOURS.length]);
      } else if (picked !== null && picked.used !== null && picked.used.includes(plate)) {
        hall.plates.set(plate, 0.22);
      } else {
        hall.plates.set(plate, 0.85);
      }
    }
  }

  // Moves the light of the room towards its mood, and lets the small lamps follow what shines.
  function animateLight(delta) {
    const { view, seconds } = state;
    let wanted = 0;
    if (!isBetween(view)) {
      wanted = 1;
    }
    state.haze = ease(state.haze, wanted, 1.6, delta);
    let first = MOODS.day;
    let second = MOODS.dusk;
    let share = state.haze;
    if (state.room === "hall") {
      first = MOODS.hall;
      second = MOODS.hall;
      share = 0;
    }
    function between(key) {
      return first[key] + (second[key] - first[key]) * share;
    }
    function tint(target, key) {
      target.set(first[key]).lerp(mixed.set(second[key]), share);
    }
    tint(light.sky, "sky");
    tint(light.ground, "ground");
    tint(light.sun, "sunColour");
    tint(light.fog, "fog");
    sky.color.copy(light.sky);
    sky.groundColor.copy(light.ground);
    sky.intensity = between("skyPower");
    sun.color.copy(light.sun);
    sun.intensity = between("sunPower");
    scene.fog.color.copy(light.fog);
    scene.fog.density = between("density");
    renderer.toneMappingExposure = between("exposure");
    pergola.setMood(state.haze);
    const flicker = 0.92 + 0.08 * Math.sin(seconds * 3.1);
    if (state.room === "hall") {
      WALLS.forEach(({ at }, index) => {
        lamps[index].color.set(0x86d8d6);
        lamps[index].position.set(at[0] * 0.82, DISC_HEIGHT, at[1] * 0.82);
        lamps[index].intensity = (4 + 15 * hall.discLight(index)) * flicker;
      });
      return;
    }
    // Her own pale light, a warm one low in front of the dais, and the flash of the triangle.
    lamps[0].color.set(0xa8e6e0);
    lamps[0].position.set(0.6, SHURO_HEIGHT - 1.6, 2.6);
    lamps[0].intensity = (12 + state.haze * 10 + state.charge * 26) * flicker;
    lamps[1].color.set(0xffb27a);
    lamps[1].position.set(-7.5, 5.6, 9.5);
    lamps[1].intensity = 40 + state.haze * 50;
    lamps[2].color.set(0x9ff0ff);
    lamps[2].position.set(6.8, 2.6, 3);
    let blaze = 0;
    const blazeLeft = (state.triangleUntil - performance.now()) / 1000;
    if (blazeLeft > 0 && !state.isReduced) {
      blaze = blazeLeft * 120;
    }
    lamps[2].intensity = 8 + state.haze * 10 + blaze;
  }

  // Changes rooms behind a dark curtain.
  function animateCurtain(delta) {
    const wanted = roomOf(state.view);
    if (state.room !== wanted) {
      state.dark = Math.min(1, state.dark + delta / FADE_SECONDS);
      if (state.dark < 1 && state.room !== "") {
        curtain.style.opacity = state.dark.toFixed(2);
        return;
      }
      state.room = wanted;
      state.hasCamera = false;
      state.turn = 0;
      state.tilt = 0;
      pergola.group.visible = wanted === "pergola";
      hall.group.visible = wanted === "hall";
      let mood = MOODS.day;
      let dust = 0xd8a878;
      if (wanted === "hall") {
        mood = MOODS.hall;
        dust = 0x9aa4e8;
      }
      effects.setDustColour(dust);
      sun.position.set(...mood.sun);
      renderer.shadowMap.needsUpdate = true;
      for (const body of bodies) {
        body.place = null;
      }
    }
    state.dark = Math.max(0, state.dark - delta / FADE_SECONDS);
    if (state.isReduced) {
      state.dark = 0;
    }
    curtain.style.opacity = state.dark.toFixed(2);
  }

  /* ---------------------------------------------------------------- */
  /* The camera                                                         */
  /* ---------------------------------------------------------------- */

  // Where to look from: { eye, aim, wide (degrees from side to side) }.
  function shotFor(view) {
    if (state.room === "hall") {
      let lean = 0;
      if (view.puzzle !== null) {
        lean = view.puzzle.picture - 1;
      }
      return { eye: [-lean * 2.6, 8.6, 16.6], aim: [lean * 3.4, 4.6, -4], wide: 88 };
    }
    if (view.phase === "adds") {
      return { eye: [1.6, 3.3, 14.6], aim: [-0.1, 2.9, 0], wide: 74 };
    }
    if (view.phase === "prisms") {
      // From the side, so that the crystal at the back stands clear of her.
      return { eye: [10.8, 7.5, 14.8], aim: [-1.2, 2.4, -1.4], wide: 80 };
    }
    if (view.phase === "damage") {
      return { eye: [1.9, 2.5, 13.4], aim: [0, 3.4, 0], wide: 62 };
    }
    // Between floors you stand outside, and see the whole pergola on its terrace.
    return { eye: [-3.4, 3.1, 21.6], aim: [0.9, 5.4, -1], wide: 88 };
  }

  const wantedEye = new THREE.Vector3();
  const wantedAim = new THREE.Vector3();
  const heading = new THREE.Vector3();

  function moveCamera(delta) {
    const shot = shotFor(state.view);
    wantedEye.set(...shot.eye);
    wantedAim.set(...shot.aim);
    if (!state.hasCamera || state.isReduced) {
      eye.copy(wantedEye);
      aim.copy(wantedAim);
      wideness = shot.wide;
      state.hasCamera = true;
    }
    const share = 1 - Math.exp(-3.4 * delta);
    eye.lerp(wantedEye, share);
    aim.lerp(wantedAim, share);
    wideness += (shot.wide - wideness) * share;
    if (drag === null && performance.now() > state.recentreAt) {
      state.isRecentring = true;
      state.recentreAt = Infinity;
    }
    if (state.isRecentring) {
      state.turn -= state.turn * share;
      state.tilt -= state.tilt * share;
      if (Math.abs(state.turn) + Math.abs(state.tilt) < 0.002) {
        state.turn = 0;
        state.tilt = 0;
        state.isRecentring = false;
      }
    }
    camera.position.copy(eye);
    if (!state.isReduced) {
      camera.position.x += Math.sin(state.seconds * 0.31) * 0.12;
      camera.position.y += Math.sin(state.seconds * 0.43) * 0.07;
      state.shake = Math.max(0, state.shake - delta * 0.9);
      const jolt = state.shake * state.shake * 0.16;
      camera.position.x += Math.sin(state.seconds * 61) * jolt;
      camera.position.y += Math.sin(state.seconds * 73) * jolt;
    }
    heading.copy(aim).sub(eye);
    const flat = Math.hypot(heading.x, heading.z);
    const turn = Math.atan2(heading.x, -heading.z) + state.turn;
    const tilt = clamp(Math.atan2(heading.y, flat) + state.tilt, -1.2, 1.2);
    camera.rotation.set(tilt, -turn, 0, "YXZ");
    // The view is always at least this wide, so tall phones see both sides of the room too.
    const aspect = state.width / Math.max(1, state.height);
    const tallness = (Math.atan(Math.tan((wideness * Math.PI) / 360) / aspect) * 360) / Math.PI;
    camera.fov = clamp(tallness, 32, 84);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    effects.pointScale.value = (state.height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }

  /* ---------------------------------------------------------------- */
  /* Names over things, and pressing on them                            */
  /* ---------------------------------------------------------------- */

  const projected = new THREE.Vector3();

  // Where a place in the room is on the screen, in pixels, or null behind the camera.
  function onScreen(place) {
    projected.set(...place).project(camera);
    if (projected.z > 1) {
      return null;
    }
    return { x: ((projected.x + 1) / 2) * state.width, y: ((1 - projected.y) / 2) * state.height };
  }

  // Shows the labels in `list` ([{ key, words, place, isMark }]) and drops the rest.
  function showLabels(list) {
    const kept = new Set();
    for (const label of list) {
      kept.add(label.key);
      let element = labels.get(label.key);
      if (element === undefined) {
        element = document.createElement("span");
        element.className = "sc-tag";
        element.classList.toggle("is-mark", label.isMark);
        labelLayer.appendChild(element);
        labels.set(label.key, element);
      }
      if (element.textContent !== label.words) {
        element.textContent = label.words;
      }
      const spot = onScreen(label.place);
      if (spot === null || spot.x < -20 || spot.x > state.width + 20 || spot.y > state.height + 30) {
        element.style.display = "none";
      } else {
        const half = element.offsetWidth / 2 + 4;
        const x = clamp(spot.x, half, Math.max(half, state.width - half));
        const y = clamp(spot.y, 26, state.height - 4);
        element.style.display = "";
        element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
    for (const [key, element] of labels) {
      if (!kept.has(key)) {
        element.remove();
        labels.delete(key);
      }
    }
  }

  function labelsFor(view) {
    const list = [];
    if (state.dark > 0.5) {
      return list;
    }
    bodies.forEach((body, guardian) => {
      if (body.place === null) {
        return;
      }
      const member = view.guardians[guardian];
      let words = String(guardian + 1);
      if (view.isParty) {
        words = member.name;
        if (guardian === view.you) {
          words = "You";
        }
      }
      list.push({ key: "name" + guardian, words, isMark: false, place: [body.place[0], body.place[1] + 2.5, body.place[2]] });
    });
    if (view.phase === "prisms") {
      view.prisms.forEach((entry) => {
        if (entry.guardian === null) {
          const [x, y, z] = PRISM_PLACES[entry.prism];
          list.push({ key: "crystal" + entry.prism, words: "Crystal", isMark: true, place: [x, y + 2.5, z] });
        }
      });
    }
    if (phalanx.isUp && state.room === "hall") {
      const { x, z } = phalanx.actor.figure.mesh.position;
      list.push({ key: "phalanx", words: "Phalanx", isMark: true, place: [x, 3.2, z] });
    }
    return list;
  }

  // Everything that can be pressed now: [{ target, place, radius (metres) }].
  function picksFor(view) {
    const picks = [];
    if (state.dark > 0.5 || roomOf(view) !== state.room) {
      return picks;
    }
    if (view.phase === "adds") {
      foes.forEach((foe, index) => {
        if (foe.hits > 0) {
          const { x, y, z } = foe.actor.figure.mesh.position;
          picks.push({ target: { k: "shoot", n: index }, place: [x, y + foe.actor.high * 0.5, z], radius: foe.actor.high * 0.55 });
        }
      });
    } else if (view.phase === "prisms") {
      view.prisms.forEach((entry) => {
        const [x, y, z] = PRISM_PLACES[entry.prism];
        if (entry.guardian === null) {
          picks.push({ target: { k: "prism", p: entry.prism }, place: [x, y + 1.3, z], radius: 1.9 });
        } else {
          picks.push({ target: { k: "beam", q: entry.prism }, place: [x, y + 1.3, z], radius: 1.7 });
        }
      });
    } else if (view.phase === "damage") {
      picks.push({ target: { k: "fire" }, place: [0, SHURO_HEIGHT, 0], radius: 3 });
    } else if (view.phase === "puzzle") {
      if (phalanx.isUp) {
        const { x, z } = phalanx.actor.figure.mesh.position;
        picks.push({ target: { k: "phalanx" }, place: [x, 1.4, z], radius: 1.7 });
      }
      PLATE_PLACES.forEach(([x, , z], plate) => {
        picks.push({ target: { k: "step", p: plate }, place: [x, 0.3, z], radius: 2.1 });
      });
    }
    return picks;
  }

  // The nearest thing under a finger, or null. Small things win over big ones behind them.
  function pickAt(x, y) {
    let best = null;
    let bestShare = 1;
    for (const pick of state.picks) {
      const spot = onScreen(pick.place);
      if (spot === null) {
        continue;
      }
      const distance = camera.position.distanceTo(projected.set(...pick.place));
      const metre = state.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * distance);
      const radius = Math.max(26, pick.radius * metre);
      const share = Math.hypot(spot.x - x, spot.y - y) / radius;
      if (share < bestShare) {
        best = pick;
        bestShare = share;
      }
    }
    return best;
  }

  function placeInWrapper(event) {
    const box = wrapper.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function onPointerDown(event) {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    state.isRecentring = false;
    state.recentreAt = Infinity;
    drag = { x: event.clientX, y: event.clientY, turn: state.turn, tilt: state.tilt, hasMoved: false, id: event.pointerId };
  }

  function onPointerMove(event) {
    if (drag === null || drag.id !== event.pointerId) {
      let cursor = "grab";
      const spot = placeInWrapper(event);
      if (state.view !== null && pickAt(spot.x, spot.y) !== null) {
        cursor = "pointer";
      }
      wrapper.style.cursor = cursor;
      return;
    }
    const movedX = event.clientX - drag.x;
    const movedY = event.clientY - drag.y;
    if (!drag.hasMoved && Math.hypot(movedX, movedY) > PRESS_SLACK) {
      drag.hasMoved = true;
      wrapper.setPointerCapture(event.pointerId);
    }
    if (drag.hasMoved) {
      state.isRecentring = false;
      state.turn = clamp(drag.turn - movedX * 0.0042, -1.05, 1.05);
      if (event.pointerType === "mouse") {
        state.tilt = clamp(drag.tilt + movedY * 0.003, -0.4, 0.5);
      }
      askForFrame();
    }
  }

  function onPointerUp(event) {
    if (drag === null || drag.id !== event.pointerId) {
      return;
    }
    const wasDrag = drag.hasMoved;
    endDrag();
    if (wasDrag || state.view === null) {
      return;
    }
    const spot = placeInWrapper(event);
    const found = pickAt(spot.x, spot.y);
    if (found !== null) {
      lastTapAt = 0;
      onPress(found.target);
      return;
    }
    // Two quick taps on nothing look straight ahead again.
    const now = performance.now();
    if (now - lastTapAt < 350) {
      state.turn = 0;
      state.tilt = 0;
      askForFrame();
    }
    lastTapAt = now;
  }

  function onPointerCancel() {
    endDrag();
  }

  // Lets go of the view. A moment later it looks straight ahead again, unless it's dragged once more.
  function endDrag() {
    drag = null;
    if (state.turn !== 0 || state.tilt !== 0) {
      state.recentreAt = performance.now() + RECENTRE_MILLISECONDS;
    }
  }

  /* ---------------------------------------------------------------- */
  /* The frame loop                                                     */
  /* ---------------------------------------------------------------- */

  function frame(now) {
    state.frameHandle = 0;
    if (state.isDestroyed || state.isLost || document.hidden) {
      return;
    }
    // Somebody has gone to another page of the site, which keeps this one out of sight.
    // resize() asks for a frame again when it comes back.
    if (wrapper.clientWidth === 0) {
      return;
    }
    // A slow device skips ahead rather than fall behind the game.
    let delta = clamp((now - state.lastFrame) / 1000, 0, 0.6);
    if (!state.isReduced) {
      sharpness.noteFrame(now - state.lastFrame);
    }
    state.lastFrame = now;
    if (state.isReduced) {
      // Everything jumps to where it belongs, and the swaying stands still.
      delta = 100;
    } else {
      state.seconds += delta;
    }
    if (state.view !== null && state.width > 0) {
      const shadows = [];
      animateCurtain(delta);
      animateGuardians(delta, shadows);
      if (state.room === "pergola") {
        animateBoss(delta);
        animateBeams();
        pergola.animate(state.seconds, delta);
      } else {
        animatePlates();
        hall.animate(state.seconds, delta);
      }
      animateFoes(delta, shadows);
      animatePhalanx(shadows);
      animateLight(delta);
      effects.setShadows(shadows);
      effects.animate(state.seconds, delta);
      moveCamera(delta);
      renderer.info.reset();
      renderer.render(scene, camera);
      showLabels(labelsFor(state.view));
      state.picks = picksFor(state.view);
    }
    if (!state.isReduced) {
      askForFrame();
    }
  }

  function askForFrame() {
    if (state.frameHandle === 0 && !state.isDestroyed) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  function resize() {
    if (state.isDestroyed) {
      return;
    }
    const width = Math.round(wrapper.clientWidth);
    const height = Math.round(wrapper.clientHeight);
    if (width === 0 || height === 0) {
      return;
    }
    state.width = width;
    state.height = height;
    renderer.setSize(width, height, false);
    askForFrame();
  }

  function onVisibilityChange() {
    if (!document.hidden) {
      askForFrame();
    }
  }

  function onContextLost(event) {
    event.preventDefault();
    state.isLost = true;
    // The still picture behind the room shows until the device gives the drawing back.
    wrapper.style.visibility = "hidden";
  }

  function onContextRestored() {
    state.isLost = false;
    wrapper.style.visibility = "";
    // The picture of the shadows went with everything else.
    renderer.shadowMap.needsUpdate = true;
    askForFrame();
  }

  wrapper.addEventListener("pointerdown", onPointerDown);
  wrapper.addEventListener("pointermove", onPointerMove);
  wrapper.addEventListener("pointerup", onPointerUp);
  wrapper.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibilityChange);
  const watcher = new ResizeObserver(resize);
  watcher.observe(wrapper);
  resize();

  return {
    update,
    setMotionReduced(isReduced) {
      state.isReduced = Boolean(isReduced);
      askForFrame();
    },
    resize,
    isWebGl() {
      return true;
    },
    // How much the last frame drew: { triangles, calls }. For tests.
    drawn() {
      return { triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
    },
    // Frees the loop, the listeners, the GPU memory and the elements. Safe to call twice.
    destroy() {
      if (state.isDestroyed) {
        return;
      }
      state.isDestroyed = true;
      cancelAnimationFrame(state.frameHandle);
      watcher.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      kit.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      wrapper.remove();
    },
  };
}
