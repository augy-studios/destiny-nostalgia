// The 3D room of Warpriest, from the raid King's Fall. This file runs it all: the camera, the
// frame loop, pressing on things, and turning a view (js/games/warpriest-view.js) into who stands
// where. What things look like is in
//   warpriest-scene-surfaces.js  painted surfaces, made by the graphics card
//   warpriest-scene-clay.js      bones and rocks that were modelled beforehand, from a file
//   warpriest-scene-paint.js     numbers, noise and the marks on the monoliths
//   warpriest-scene-shapes.js    chiselled rock, limbs, armour, cloth
//   warpriest-scene-light.js     the three lamps and their hard shadows
//   warpriest-scene-kit.js       batches, jointed figures, materials
//   warpriest-scene-hall.js      the hall and its monoliths
//   warpriest-scene-boss.js      the Warpriest
//   warpriest-scene-sculpt.js    the tools he is modelled with
//   warpriest-scene-armour.js    what is carved into his armour, his muscle and his cloth
//   warpriest-scene-gun.js       his gun
//   warpriest-scene-figures.js   the Knights and Wizards
//   warpriest-scene-guardians.js the players
//   warpriest-scene-effects.js   light, sparks and breaking things

import { createSharpness } from "./room-detail.js";
import { clayAddress, loadClay } from "./warpriest-scene-clay.js";
import { createKit } from "./warpriest-scene-kit.js";
import { clamp, smoothStep } from "./warpriest-scene-paint.js";
import { makeGuardian } from "./warpriest-scene-guardians.js";
import { buildHall, MONOLITH_HEIGHTS, MONOLITHS, PLATE_TOP, PLATES } from "./warpriest-scene-hall.js";
import { makeWarpriest } from "./warpriest-scene-boss.js";
import { makeKnight, makeKnightShape, makeWizard, makeWizardShape } from "./warpriest-scene-figures.js";
import { createEffects, ease } from "./warpriest-scene-effects.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";
const RUN_MILLISECONDS = [1200, 2400, 3600];
const FOE_COUNT = 9;
const KNIGHT_PLACE = 2;
const DEATH_SECONDS = 0.75;
// The Warpriest walks up and down this line on his ledge, and this big he is next to a guardian.
const BOSS_LINE = -15.2;
const BOSS_FLOOR = 7.5;
const BOSS_SIZE = 2.85;
// The longest wait for the graphics card before the work goes on all the same.
const LONGEST_WAIT_MILLISECONDS = 20000;
// The team's colours, by guardian: the same ones the panel and the drawn picture use.
const TEAM_COLOURS = ["#e8794a", "#5fc7ae", "#a48cf2"];
// How long the page may be kept busy in one go while the room is built, in milliseconds.
const WORK_MILLISECONDS = 14;
// Where the camera is before the fight: the very spot the best picture of the room was taken from.
const ENTRANCE = { eye: [1.5, 9.6, 24.3], aim: [0.7, 9.8, -10], wide: 90 };
// How far a finger may move and still count as a press, in pixels.
const PRESS_SLACK = 9;
// How much of the picture's foot the Warpriest's health covers, in pixels.
const HEALTH_BAR_PIXELS = 34;
// How much light the picture lets in.
const EXPOSURE = 1.2;

// The big files the room of this quality needs, for the service worker to keep.
export function roomFiles(quality) {
  return [THREE_URL, clayAddress(quality)];
}

// How high the ground is at a place in the room.
function groundAt(x, z) {
  if (Math.hypot(x + 17, z - 5) < 6.4) {
    return 13;
  }
  if (Math.hypot(x - 19.6, z - 7) < 6.3) {
    return 5;
  }
  return 0;
}

// Whether one of the two raised floors lies between the camera and a place, so that a name
// doesn't float over ground nobody is standing on.
function isUnderFloor(eye, place) {
  return [[-17, 13, 5, 6.4], [19.6, 5, 7, 6.3]].some(([x, y, z, radius]) => {
    if (eye.y <= y || place[1] >= y - 0.5) {
      return false;
    }
    const share = (eye.y - y) / (eye.y - place[1]);
    return Math.hypot(eye.x + (place[0] - eye.x) * share - x, eye.z + (place[2] - eye.z) * share - z) < radius;
  });
}

// A place with the ground's own height.
function onGround(x, z) {
  return [x, groundAt(x, z), z];
}

// The middle of a plate, on top of its disc.
function onPlate(side) {
  return [PLATES[side][0], PLATES[side][1] + PLATE_TOP, PLATES[side][2]];
}

// Where somebody waits, stands or hides, for each guardian number so nobody overlaps.
function besidePlate(side, guardian) {
  const plate = PLATES[side];
  return onGround(plate[0] + [2.6, 3.4, 3.6][side] - guardian * 0.5, plate[2] + [2.9, 2.4, 1.6][side] + guardian * 0.3);
}

// Behind a monolith is on the entrance side of it, because the Oculus is at the back.
function hidingSpot(side, guardian) {
  const base = MONOLITHS[side];
  const spread = (guardian - 1) * 1.05;
  return [
    [base[0] - 1.2 + spread, 13, base[2] + 3.4],
    [base[0] + spread, 0, base[2] + 4.4],
    [base[0] + 2.6 + spread, 5, base[2] + 5],
  ][side];
}

function fightingSpot(side, guardian, holder) {
  const [x, y, z] = onPlate(side);
  if (guardian === holder) {
    return [x, y, z];
  }
  let offset = 1.45;
  if (guardian === (holder + 1) % 3) {
    offset = -1.45;
  }
  return [x + offset, y, z + 0.6];
}

// Where a Blightguard comes: on the ground of its own side.
function guardSpot(side) {
  return [[-20.4, 13, 1.6], [6.4, 0, -1.8], [21.6, 5, 2.4]][side];
}

// Where each of the nine foes stands, or over which spot it floats.
const FOE_SPOTS = [
  [-21.2, 15.6, 3], [-13.2, 16.4, 0.8], [-17.6, 13, 0.2],
  [-5.4, 3.2, -4.6], [5.8, 3.4, -4.4], [-4.1, 0, -2.9],
  [13.4, 7.8, 3.6], [22.4, 8, 3.8], [18.6, 5, 1.4],
];
function foeSpot(index) {
  return FOE_SPOTS[index];
}

// How long ago something died, in seconds, or 0 while it's up.
function secondsSince(moment, seconds) {
  if (moment === null) {
    return 0;
  }
  return seconds - moment;
}

// Splits the building of the room into short pieces. Returns rest(), which gives the page a turn when it has waited long
// enough, and stops the work when the game has been left in the meantime.
function createRest(host) {
  let startedAt = performance.now();
  return async function rest() {
    if (performance.now() - startedAt < WORK_MILLISECONDS) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    if (!host.isConnected) {
      throw new Error("the game was left before its room was ready");
    }
    startedAt = performance.now();
  };
}

// Waits until the graphics card has done all it was told, without holding up the page. Asking it for anything sooner would
// make the page wait, which can take long on a slow device.
async function waitForCard(renderer) {
  const card = renderer.getContext();
  const mark = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0);
  card.flush();
  const askedAt = performance.now();
  while (mark !== null && performance.now() - askedAt < LONGEST_WAIT_MILLISECONDS) {
    await new Promise((resolve) => {
      setTimeout(resolve, 4);
    });
    if (card.getSyncParameter(mark, card.SYNC_STATUS) !== card.UNSIGNALED) {
      break;
    }
  }
  card.deleteSync(mark);
}

// Makes the hall with nobody in it, for Explore. Returns { hall, effects }.
async function fillEmptyRoom({ kit, renderer, scene, clock, rest }) {
  // Gives the page a turn, and lets the graphics card catch up.
  async function restCard() {
    await waitForCard(renderer);
    await rest();
  }
  const painted = kit.painter.paintAll(restCard);
  // Whatever goes wrong with it is dealt with below, where it is waited for.
  painted.catch(() => {
    return null;
  });
  const hall = await buildHall(kit, scene, clock, rest, true);
  const effects = await createEffects(kit, scene, hall, clock, rest);
  await painted;
  await rest();
  return { hall, effects };
}

// The glows of the kit are made for the screen itself. Explore draws off screen first and squeezes the light at the end, so
// there they are turned back into light.
function giveGlowsLight(kit) {
  const { glowMaterial } = kit;
  kit.glowMaterial = (uniforms, names, fragment, options) => {
    const material = glowMaterial(uniforms, names, fragment, options);
    let light = "result.rgb = result.rgb * 0.2 + pow(max(result.rgb, 0.0), vec3(2.2)) * 0.9;";
    if (options.transparent === false) {
      light = "result.rgb = pow(max(result.rgb, 0.0), vec3(2.2)) * (0.75 + 2.4 * result.rgb * result.rgb);";
    }
    material.fragmentShader = material.fragmentShader.replace("gl_FragColor = result;", light + " gl_FragColor = result;");
    return material;
  };
}

// The empty hall as Explore needs it (js/explore/room-world.js): no camera, labels, taps or frame loop of its own.
function createEmptyRoom({ THREE, kit, scene, camera, renderer, wrapper, clock, parts, explorer }) {
  const { hall, effects } = parts;
  const canvas = renderer.domElement;
  const finish = explorer.createFinish(THREE, renderer, { exposure: EXPOSURE });
  let isDestroyed = false;
  let isLost = false;
  let isReduced = false;
  let seconds = 0;

  // Lets every lamp look at the hall again: at the start, and once more scenery stands in it.
  function drawLamps() {
    for (let lamp = 0; lamp < kit.lamps.count; lamp += 1) {
      kit.lamps.drawStill(renderer, lamp);
    }
  }

  function draw(delta) {
    if (isDestroyed || isLost) {
      return;
    }
    if (!isReduced) {
      seconds += delta;
    }
    explorer.beforeDraw({ seconds, delta });
    camera.updateMatrixWorld();
    effects.pointScale.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    effects.animate(seconds, delta);
    effects.faceCamera(camera);
    renderer.info.reset();
    finish.render(scene, camera);
  }

  function resize() {
    const width = Math.round(wrapper.clientWidth);
    const height = Math.round(wrapper.clientHeight);
    if (!isDestroyed && width > 0 && height > 0) {
      renderer.setSize(width, height, false);
      finish.setSize(canvas.width, canvas.height);
    }
  }

  function onContextLost(event) {
    event.preventDefault();
    isLost = true;
  }

  // Everything the graphics card had painted is gone with it.
  function onContextRestored() {
    kit.painter.paintAll(() => { return waitForCard(renderer); }).then(() => {
      if (!isDestroyed) {
        drawLamps();
        isLost = false;
        draw(0);
      }
    }).catch((error) => {
      console.warn("[warpriest] the room could not be painted again", error);
    });
  }

  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  PLATES.forEach((plate, side) => {
    effects.setRing(side, 0.6);
  });
  effects.setCannon(new THREE.Vector3(0, -60, 0), 0, 0, camera);
  effects.setShadows([]);
  // The way out stands open.
  effects.setWon(true);
  effects.animate(0, 100);
  drawLamps();
  explorer.onReady({ THREE, scene, camera, renderer });
  resize();

  return {
    update() {},
    setMotionReduced(flag) {
      isReduced = Boolean(flag);
    },
    resize,
    isWebGl() {
      return true;
    },
    // Frees the GPU memory and the elements. Safe to call twice.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      finish.dispose();
      kit.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      wrapper.remove();
    },
    // `kit`, `hall`, `effects` and `clock` are for the scenery that Explore adds, which calls drawLamps() when it is done.
    explorerTools: {
      kit,
      hall,
      effects,
      clock,
      drawLamps,
      drawNow: draw,
      setPixelRatio(ratio) {
        renderer.setPixelRatio(ratio);
        resize();
      },
    },
  };
}

// Makes everything that is in the room and puts it there, a piece at a time. Returns { effects, boss, foes, guard, bodies }.
async function fillRoom({ kit, renderer, scene, camera, clock, rest }) {
  const { THREE } = kit;
  // Gives the page a turn, and lets the graphics card catch up.
  async function restCard() {
    await waitForCard(renderer);
    await rest();
  }
  const painted = kit.painter.paintAll(restCard);
  // Whatever goes wrong with it is dealt with below, where it is waited for.
  painted.catch(() => {
    return null;
  });
  const hall = await buildHall(kit, scene, clock, rest);
  const effects = await createEffects(kit, scene, hall, clock, rest);
  await rest();

  const boss = await makeWarpriest(kit, rest);
  boss.figure.mesh.scale.setScalar(BOSS_SIZE);
  scene.add(boss.figure.mesh);
  await rest();
  const knightShape = makeKnightShape(kit);
  await rest();
  const wizardShape = makeWizardShape(kit);
  await rest();
  const foes = [];
  for (let index = 0; index < FOE_COUNT; index += 1) {
    let actor = null;
    if (index % 3 === KNIGHT_PLACE) {
      actor = makeKnight(kit, knightShape);
      actor.figure.mesh.scale.setScalar(1.6);
    } else {
      actor = makeWizard(kit, wizardShape);
      actor.figure.mesh.scale.setScalar(1.55);
    }
    actor.figure.mesh.visible = false;
    scene.add(actor.figure.mesh);
    foes.push({ actor, hits: 0, bornAt: 0, diedAt: null, flash: 0 });
    await rest();
  }
  // The Blightguard is a Knight that has been Taken.
  const guard = { actor: makeKnight(kit, knightShape), side: 0, hits: 0, bornAt: 0, diedAt: null, flash: 0, isUp: false };
  guard.actor.figure.mesh.visible = false;
  guard.actor.figure.uniforms.ink.value = 1;
  scene.add(guard.actor.figure.mesh);
  const bodies = [];
  for (let guardian = 0; guardian < TEAM_COLOURS.length; guardian += 1) {
    await rest();
    const actor = makeGuardian(kit, new THREE.Color(TEAM_COLOURS[guardian]).getHex(), guardian);
    actor.figure.mesh.scale.setScalar(1.12);
    scene.add(actor.figure.mesh);
    bodies.push({ actor, place: null, facing: Math.PI, run: 0, aim: 0, kick: 0, crouch: 0, fall: 0 });
  }
  await painted;
  await rest();
  // The graphics card gets all the materials ready while the page goes on.
  await Promise.all([renderer.compileAsync(scene, camera), kit.lamps.makeReady(renderer)]);
  for (let lamp = 0; lamp < kit.lamps.count; lamp += 1) {
    await restCard();
    kit.lamps.drawStill(renderer, lamp);
  }
  // A first look at the room while nobody sees it, small, because the first time is always slow.
  await restCard();
  kit.lamps.drawPeople(renderer, new THREE.Vector3(...PLATES[1]));
  await restCard();
  renderer.render(scene, camera);
  await restCard();
  return { effects, boss, foes, guard, bodies };
}

// Builds the room inside `host`. options: { quality ("high", "medium" or "low"), isMotionReduced,
// onPress(target) }. A target looks like the move it stands for in warpriest-rules.js, without its
// time and guardian: { k: "foe", n: 3 }.
// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The hall then has nobody in it and gives `explorerTools` as well.
export async function createRoom(host, { quality, isMotionReduced, onPress, explorer = null }) {
  let THREE = null;
  let renderer = null;
  let clay = null;
  try {
    THREE = await import(THREE_URL);
    clay = await loadClay(THREE, quality);
    renderer = new THREE.WebGLRenderer({ antialias: quality !== "low" && explorer === null, powerPreference: "high-performance" });
  } catch (error) {
    console.warn("[warpriest] the room could not start; the panel still works", error);
    return { update() {}, setMotionReduced() {}, resize() {}, destroy() {}, isWebGl() { return false; } };
  }
  const rest = createRest(host);

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;background:#04211d";
  wrapper.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%";
  const glare = document.createElement("div");
  glare.style.cssText = "position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse 36% 64% at 50% 46%, rgba(255,250,236,0.12) 0%, rgba(255,250,236,0.55) 58%, #fffaf0 100%)";
  const labelLayer = document.createElement("div");
  labelLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;font:600 13px/1.2 system-ui,sans-serif;color:#fff";
  wrapper.append(canvas, glare, labelLayer);
  if (getComputedStyle(host).position === "static") {
    host.style.position = "relative";
  }
  host.appendChild(wrapper);

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  // Counted over all the drawings of one frame, not only the last.
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x031d1c);
  // The vendored build has no fog class, and the renderer only needs these fields.
  scene.fog = { isFogExp2: true, color: new THREE.Color(0x083a37), density: 0.0165, name: "" };
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 260);
  camera.position.set(...ENTRANCE.eye);
  camera.lookAt(new THREE.Vector3(...ENTRANCE.aim));
  const kit = createKit(THREE, quality, renderer, clay);
  const clock = { value: 0 };
  let parts = null;
  try {
    if (explorer === null) {
      parts = await fillRoom({ kit, renderer, scene, camera, clock, rest });
    } else {
      giveGlowsLight(kit);
      parts = await fillEmptyRoom({ kit, renderer, scene, clock, rest });
    }
  } catch (error) {
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    wrapper.remove();
    throw error;
  }
  if (explorer !== null) {
    glare.remove();
    labelLayer.remove();
    return createEmptyRoom({ THREE, kit, scene, camera, renderer, wrapper, clock, parts, explorer });
  }
  const { effects, boss, foes, guard, bodies } = parts;

  const state = {
    view: null,
    viewStamp: 0,
    isReduced: Boolean(isMotionReduced),
    isDestroyed: false,
    isLost: false,
    isOutOfSight: false,
    frameHandle: 0,
    lastFrame: 0,
    seconds: 0,
    width: 0,
    height: 0,
    bossX: 6.5,
    bossFlash: 0,
    bossAim: 0,
    bossRise: 0,
    bossFall: 0,
    lastFailAt: -1,
    shake: 0,
    turn: 0,
    tilt: 0,
    // True while a view somebody dragged around swings back to straight ahead.
    isRecentring: false,
    hasCamera: false,
    picks: [],
    // How many lamps still have to look at the hall again since a stone fell.
    staleLamps: 0,
  };
  const sharpness = createSharpness(renderer, setSize);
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

  /* ---------------------------------------------------------------- */
  /* Taking in a view                                                   */
  /* ---------------------------------------------------------------- */

  // Where a guardian should be right now: { place, isRunning, isHiding }.
  function placeOf(view, guardian) {
    const member = view.guardians[guardian];
    let holder = guardian;
    if (view.damage !== null) {
      holder = view.damage.holder;
    }
    function standing(side) {
      if (view.phase === "damage" || view.phase === "oculus") {
        return fightingSpot(side, guardian, holder);
      }
      if (member.isOnPlate) {
        return onPlate(side);
      }
      return besidePlate(side, guardian);
    }
    if (member.arriveAt !== null) {
      let goal = null;
      if (view.phase === "oculus") {
        goal = hidingSpot(member.to, guardian);
      } else {
        goal = standing(member.to);
      }
      const from = standing(member.side);
      const span = RUN_MILLISECONDS[Math.abs(member.to - member.side)];
      const share = clamp(1 - (member.arriveAt - gameTime()) / span, 0, 1);
      const x = from[0] + (goal[0] - from[0]) * share;
      // Round the front of the middle plate on the left, and behind the great pillar on the right.
      let bow = 1.2;
      if (member.to === 2 || member.side === 2) {
        bow = -3.4;
      }
      const z = from[2] + (goal[2] - from[2]) * share + Math.sin(share * Math.PI) * bow;
      // Going up is one long jump that clears the edge early. Going down is a drop near the end.
      let climb = smoothStep(0.12, 0.62, share);
      if (goal[1] < from[1]) {
        climb = smoothStep(0.38, 0.92, share);
      }
      const y = from[1] + (goal[1] - from[1]) * climb + Math.sin(share * Math.PI) * Math.min(3.5, Math.abs(goal[1] - from[1]) * 0.3);
      return { place: [x, y, z], isRunning: true, isHiding: false, goal };
    }
    if (member.hiddenAt !== null) {
      return { place: hidingSpot(member.hiddenAt, guardian), isRunning: false, isHiding: true, goal: null };
    }
    return { place: standing(member.side), isRunning: false, isHiding: false, goal: null };
  }

  // Where a guardian's rifle is, roughly.
  function muzzleOf(guardian) {
    const { place, facing } = bodies[guardian];
    return [place[0] + Math.sin(facing) * 0.9, place[1] + 1.55, place[2] + Math.cos(facing) * 0.9];
  }

  // Lets somebody who could have fired it send a shot to `target`. The view doesn't say who shot.
  function showShot(view, isAble, target) {
    if (state.isReduced) {
      return;
    }
    const able = [];
    view.guardians.forEach((member, guardian) => {
      if (member.isAlive && member.arriveAt === null && bodies[guardian].place !== null && isAble(member, guardian)) {
        able.push(guardian);
      }
    });
    if (able.length === 0) {
      return;
    }
    const shooter = able[Math.floor(state.seconds * 7) % able.length];
    bodies[shooter].kick = 1;
    effects.shoot(muzzleOf(shooter), target);
  }

  function noteFoes(view, before) {
    const hadFoes = before !== null && before.foes !== null;
    foes.forEach((foe, index) => {
      let hits = 0;
      if (view.foes !== null) {
        hits = view.foes[index].hits;
      }
      if (hits > 0 && foe.hits === 0) {
        foe.bornAt = state.seconds;
        foe.diedAt = null;
      } else if (hits < foe.hits) {
        foe.flash = 1;
        const spot = foeSpot(index);
        let lift = 1.4;
        if (index % 3 === KNIGHT_PLACE) {
          lift = 1.9;
        }
        if (hadFoes) {
          showShot(view, (member) => {
            return member.side === Math.floor(index / 3) || member.isYou;
          }, [spot[0], spot[1] + lift, spot[2]]);
        }
        if (hits === 0) {
          foe.diedAt = state.seconds;
          scatter([spot[0], spot[1] + lift * 0.6, spot[2]], 16, 0xff9a60);
        }
      }
      foe.hits = hits;
    });
  }

  function noteGuard(view) {
    let shown = null;
    if (view.damage !== null) {
      shown = view.damage.guard;
    }
    if (shown === null) {
      if (guard.isUp) {
        guard.isUp = false;
        guard.diedAt = state.seconds;
        const spot = guardSpot(guard.side);
        scatter([spot[0], spot[1] + 1.6, spot[2]], 30, 0xbcd8ff);
      }
      return;
    }
    if (!guard.isUp) {
      guard.isUp = true;
      guard.side = shown.side;
      guard.bornAt = state.seconds;
      guard.diedAt = null;
    } else if (shown.hits < guard.hits) {
      guard.flash = 1;
      const spot = guardSpot(shown.side);
      showShot(view, (member) => {
        return member.side === shown.side;
      }, [spot[0], spot[1] + 1.8, spot[2]]);
    }
    guard.hits = shown.hits;
  }

  // A burst of sparks at a place.
  function scatter(place, count, colour) {
    if (state.isReduced) {
      return;
    }
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.8 + Math.random() * 3.4;
      effects.spark([place[0], place[1] + (Math.random() - 0.5), place[2]], [Math.cos(angle) * speed, 0.6 + Math.random() * 3, Math.sin(angle) * speed], colour, 0.6 + Math.random() * 0.7, 0.2);
    }
  }

  function noteBoss(view, before) {
    if (before === null || view.boss.health >= before.boss.health) {
      return;
    }
    state.bossFlash = 1;
    let holder = -1;
    if (before.damage !== null) {
      holder = before.damage.holder;
    }
    const target = [state.bossX + (Math.random() - 0.5) * 1.4, BOSS_FLOOR + 2.6 + Math.random() * 1.8, BOSS_LINE + 0.8];
    showShot(view, (member, guardian) => {
      return holder >= 0 && (guardian === holder || member.side === view.guardians[holder].side);
    }, target);
  }

  // Sets the rings, glows, monoliths and lights to what the view says.
  function noteRoom(view, before) {
    view.monoliths.forEach((stone, side) => {
      effects.setSpent(side, stone.isSpent, before !== null && !state.isReduced);
      let ring = 0.4;
      if (view.phase === "read" && gameTime() >= view.read.opensAt) {
        ring = 0.5;
        const isStoodOn = view.guardians.some((member) => {
          return member.isOnPlate && member.side === side;
        });
        if (isStoodOn || view.read.heldSides.includes(side)) {
          ring = 1;
        }
      } else if (view.phase === "read") {
        ring = 0;
      }
      effects.setRing(side, ring);
      let isLit = false;
      if (view.read !== null && view.read.sees !== null) {
        isLit = view.read.sees.some((seen) => {
          return seen.side === side && seen.isLit;
        });
      }
      effects.setGlow(side, isLit);
    });
    for (const entry of view.news) {
      if (entry.code === "readingFailed" && entry.at > state.lastFailAt) {
        state.lastFailAt = entry.at;
        if (before !== null) {
          effects.alarmRings();
          state.shake = 0.5;
        }
      }
    }
    // The Oculus fires as its phase ends, whether anybody lived through it or not.
    const hasFired = before !== null && before.phase === "oculus" && view.phase !== "oculus";
    if (hasFired) {
      effects.fireOculus();
      state.shake = 1;
    }
    effects.setWon(view.result !== null && view.result.isWon);
    if (before !== null && before.damage !== null && view.damage !== null && before.damage.holder !== view.damage.holder && !state.isReduced) {
      const from = bodies[before.damage.holder].place;
      const to = bodies[view.damage.holder].place;
      for (let index = 0; index < 34; index += 1) {
        const share = index / 33;
        effects.spark([from[0] + (to[0] - from[0]) * share, from[1] + 1.2 + Math.sin(share * Math.PI) * 1.1 + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share], [0, 0.4, 0], 0xc8e04a, 0.35 + share * 0.4, 0.4);
      }
    }
  }

  // Takes a new view. `time` is the game's time it was made for.
  function update(view, time) {
    if (state.isDestroyed) {
      return;
    }
    const before = state.view;
    state.view = view;
    state.viewStamp = performance.now();
    if (Number.isFinite(time)) {
      state.viewStamp -= clamp(time - view.t, 0, 1000);
    }
    // A new phase has new things to look at, so a view that was dragged away comes back.
    if (before !== null && before.phase !== view.phase) {
      drag = null;
      state.isRecentring = true;
    }
    noteFoes(view, before);
    noteGuard(view);
    noteBoss(view, before);
    noteRoom(view, before);
    if (state.isReduced) {
      askForFrame();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Moving everybody                                                   */
  /* ---------------------------------------------------------------- */

  function animateGuardians(delta, shadows) {
    const { view, seconds } = state;
    bodies.forEach((body, guardian) => {
      const member = view.guardians[guardian];
      const wanted = placeOf(view, guardian);
      if (body.place === null || state.isReduced) {
        body.place = wanted.place.slice();
      }
      const away = Math.hypot(wanted.place[0] - body.place[0], wanted.place[2] - body.place[2]);
      const reach = Math.min(1, (delta * 8.5 + away * delta * 3) / Math.max(0.001, away));
      const stepX = (wanted.place[0] - body.place[0]) * reach;
      const stepZ = (wanted.place[2] - body.place[2]) * reach;
      body.place[0] += stepX;
      body.place[2] += stepZ;
      body.place[1] = ease(body.place[1], wanted.place[1], 14, delta);
      const isMoving = away > 0.12 || wanted.isRunning;
      let run = 0;
      let facing = Math.PI;
      if (isMoving && member.isAlive) {
        run = 1;
        if (away > 0.02) {
          facing = Math.atan2(stepX, stepZ);
        }
      } else if (view.phase === "damage") {
        facing = Math.atan2(state.bossX - body.place[0], BOSS_LINE - body.place[2]);
        if (view.damage.guard !== null && view.damage.guard.side === member.side) {
          const spot = guardSpot(view.damage.guard.side);
          facing = Math.atan2(spot[0] - body.place[0], spot[2] - body.place[2]);
        }
      } else if (view.phase === "read" && member.isOnPlate && member.side !== 1) {
        facing = Math.atan2(-body.place[0], -3);
      }
      let turnBy = facing - body.facing;
      turnBy = Math.atan2(Math.sin(turnBy), Math.cos(turnBy));
      body.facing += turnBy * (1 - Math.exp(-10 * delta));
      let aimShare = 0;
      if ((view.phase === "clear" || view.phase === "damage") && !isMoving) {
        aimShare = 1;
      }
      let crouch = 0;
      if (wanted.isHiding) {
        crouch = 1;
      }
      let fall = 0;
      if (!member.isAlive) {
        fall = 1;
      }
      body.run = ease(body.run, run, 12, delta);
      body.aim = ease(body.aim, aimShare, 9, delta);
      body.crouch = ease(body.crouch, crouch, 8, delta);
      body.fall = ease(body.fall, fall, 6, delta);
      body.kick = Math.max(0, body.kick - delta * 6);
      body.actor.animate(seconds, { run: body.run, aim: body.aim, kick: body.kick, crouch: body.crouch, fall: body.fall, offset: guardian * 1.7 });
      const mesh = body.actor.figure.mesh;
      mesh.position.set(body.place[0], body.place[1], body.place[2]);
      mesh.rotation.y = body.facing;
      shadows.push({ place: [body.place[0], body.place[1] - PLATE_TOP, body.place[2]], size: 1.7 });
    });
  }

  function animateFoes(delta, shadows) {
    const { view, seconds } = state;
    foes.forEach((foe, index) => {
      const { figure } = foe.actor;
      const deadFor = secondsSince(foe.diedAt, seconds);
      const isShown = foe.hits > 0 || (foe.diedAt !== null && deadFor < DEATH_SECONDS && !state.isReduced);
      figure.mesh.visible = isShown;
      if (!isShown) {
        return;
      }
      const spot = foeSpot(index);
      const isKnight = index % 3 === KNIGHT_PLACE;
      const age = seconds - foe.bornAt;
      let arrived = smoothStep(0, 1.4, age - (index % 3) * 0.12);
      if (state.isReduced) {
        arrived = 1;
      }
      foe.flash = Math.max(0, foe.flash - delta * 9);
      figure.uniforms.flash.value = foe.flash * 0.7;
      figure.uniforms.crumble.value = clamp(deadFor / DEATH_SECONDS, 0, 1);
      // From the third round on he's under half his health, and they come Taken.
      figure.uniforms.ink.value = 0;
      if (view.round >= 2) {
        figure.uniforms.ink.value = 1;
      }
      if (isKnight) {
        foe.actor.animate(seconds, { walk: 1 - arrived, offset: index * 1.3 });
        figure.mesh.position.set(spot[0], spot[1], spot[2] - (1 - arrived) * 1.8);
        figure.mesh.rotation.y = Math.sin(seconds * 0.4 + index) * 0.2 - spot[0] * 0.015;
        shadows.push({ place: [spot[0], spot[1] - 0.3, spot[2]], size: 3.2 });
      } else {
        foe.actor.animate(seconds, { offset: index * 0.9 });
        figure.mesh.position.set(spot[0], spot[1] - 1.8 + (1 - arrived) * 3 + Math.sin(seconds * 1.3 + index * 1.9) * 0.3, spot[2]);
        figure.mesh.rotation.y = Math.sin(seconds * 0.5 + index * 1.7) * 0.35 - spot[0] * 0.015;
      }
    });
  }

  function animateGuard(delta, shadows) {
    const { seconds } = state;
    const { figure } = guard.actor;
    const deadFor = secondsSince(guard.diedAt, seconds);
    const isShown = guard.isUp || (guard.diedAt !== null && deadFor < DEATH_SECONDS && !state.isReduced);
    figure.mesh.visible = isShown;
    if (!isShown) {
      effects.setBlight([0, -50, 0], 0.01, 0);
      return;
    }
    const spot = guardSpot(guard.side);
    let age = seconds - guard.bornAt;
    if (state.isReduced) {
      age = 9;
    }
    const grown = smoothStep(0.2, 0.85, age);
    guard.flash = Math.max(0, guard.flash - delta * 9);
    figure.uniforms.flash.value = guard.flash * 0.7;
    figure.uniforms.crumble.value = clamp(deadFor / DEATH_SECONDS, 0, 1);
    guard.actor.animate(seconds, { offset: 0.4, walk: 0 });
    figure.mesh.scale.setScalar(1.75 * Math.max(0.02, grown));
    figure.mesh.position.set(spot[0], spot[1], spot[2]);
    figure.mesh.rotation.y = -spot[0] * 0.02;
    const burst = smoothStep(0, 0.3, age) * (1 - smoothStep(0.55, 1.1, age));
    effects.setBlight([spot[0], spot[1] + 1.4, spot[2]], 0.4 + burst * 2, burst);
    shadows.push({ place: spot, size: 3.4 * grown });
  }

  // The Warpriest: he walks his ledge, fires his cannon now and then for show, goes up into the light
  // for the Oculus, and falls once he's beaten.
  function animateBoss(delta) {
    const { view, seconds } = state;
    const you = view.guardians[view.you];
    // In a fight he keeps to where the player can see him past the monoliths. Otherwise he paces.
    let goal = 9;
    if (view.phase === "damage") {
      goal = [-3.6, -7.4, 3][you.side];
    } else if (view.phase === "oculus") {
      goal = 5.5;
    } else if (Math.sin(seconds * 0.16 + 1.2) < 0) {
      goal = -5;
    }
    let falling = 0;
    if (view.result !== null && view.result.isWon) {
      falling = 1;
      goal = state.bossX;
      // Whoever has just won gets to see it: he falls to the left of the way out.
      if (state.bossX > -2.5) {
        goal = -4;
      }
    }
    const away = goal - state.bossX;
    let walk = 0;
    if (state.isReduced) {
      state.bossX = goal;
    } else if (Math.abs(away) > 0.05) {
      state.bossX += Math.sign(away) * Math.min(Math.abs(away), delta * 2.6);
      walk = 1;
    }
    let rise = 0;
    if (view.phase === "oculus" || effects.blastLeft() > 0.3) {
      rise = 1;
    }
    let aim = 0;
    let kick = 0;
    if (view.phase === "damage" || view.phase === "clear") {
      aim = 1 - walk;
      const beat = (seconds * 0.45) % 1;
      if (!state.isReduced && walk === 0) {
        kick = Math.max(0, 1 - beat * 7);
      }
    }
    state.bossAim = ease(state.bossAim, aim, 4, delta);
    state.bossRise = ease(state.bossRise, rise, 2.2, delta);
    if (state.isReduced) {
      state.bossFall = falling;
    } else {
      state.bossFall = clamp(state.bossFall + (falling * 2 - 1) * delta * 0.55, 0, 1);
    }
    state.bossFlash = Math.max(0, state.bossFlash - delta * 5);
    const { figure } = boss;
    figure.uniforms.flash.value = state.bossFlash * 0.22;
    boss.animate(seconds, { walk, aim: state.bossAim, rise: state.bossRise, fall: smoothStep(0, 1, state.bossFall), kick, startle: state.bossFlash });
    let facing = Math.atan2(PLATES[you.side][0] - state.bossX, PLATES[you.side][2] - BOSS_LINE) * 0.9;
    if (walk > 0) {
      facing = Math.sign(away) * 1.3;
    }
    if (falling > 0 && walk === 0) {
      // He falls across the picture, so that his cape and his cannon are seen.
      facing = 0.87;
    }
    figure.mesh.rotation.y = ease(figure.mesh.rotation.y, facing * (1 - state.bossRise), 4, delta);
    figure.mesh.position.set(state.bossX, BOSS_FLOOR + state.bossRise * (3.6 + Math.sin(seconds * 1.1) * 0.25), BOSS_LINE - state.bossFall * 2.4);
    effects.setCannon(boss.lightPlace(), 1 - Math.min(1, state.bossFall * 1.6), kick, camera);
  }

  // Whether the Brand's holder is marked: for the player who carries the Claimer, so that they can
  // see where to take it, and for everybody once a bot has said that it's about to take the Brand.
  function isClaimMarked(view) {
    return view.damage !== null && (view.guardians[view.you].hasClaimer || view.damage.isClaimCalled);
  }

  // The Brand's aura, and the Brand Claimer on the floor or beside whoever carries it.
  function animateBrand() {
    const { view, seconds } = state;
    if (view.damage === null) {
      effects.setBrand(null, 1);
      effects.setClaimer(null);
      effects.setClaimMark(null, false);
      return;
    }
    let beats = 1;
    if (view.damage.endsAt !== null && view.damage.endsAt - gameTime() < 5000) {
      beats = 4;
    }
    const holder = bodies[view.damage.holder];
    effects.setBrand([holder.place[0], holder.place[1] - PLATE_TOP, holder.place[2]], beats);
    const carrier = view.guardians.findIndex((member) => {
      return member.hasClaimer;
    });
    if (isClaimMarked(view)) {
      const here = view.guardians[view.you].side;
      effects.setClaimMark(holder.place, here !== view.guardians[view.damage.holder].side);
    } else {
      effects.setClaimMark(null, false);
    }
    const bob = Math.sin(seconds * 2) * 0.09;
    if (view.damage.claimerAt !== null) {
      const spot = guardSpot(view.damage.claimerAt);
      effects.setClaimer([spot[0], spot[1] + 1.1 + bob, spot[2]]);
    } else if (carrier >= 0) {
      const { place, facing } = bodies[carrier];
      effects.setClaimer([place[0] - Math.cos(facing) * 0.75, place[1] + 1.5 + bob, place[2] + Math.sin(facing) * 0.75]);
    } else {
      effects.setClaimer(null);
    }
  }

  /* ---------------------------------------------------------------- */
  /* The camera                                                         */
  /* ---------------------------------------------------------------- */

  // Where the camera should be for this view: { eye, aim, wide (degrees across) }.
  function shotFor(view) {
    const you = view.guardians[view.you];
    if (view.phase === "clear") {
      return [
        { eye: [-15.5, 18.4, 16.5], aim: [-15.4, 13.6, -2], wide: 78 },
        { eye: [0.6, 5, 13.5], aim: [0.2, 4.2, -5], wide: 76 },
        { eye: [21.4, 9.8, 17], aim: [17.6, 6.9, -1], wide: 70 },
      ][you.side];
    }
    if (view.phase === "read") {
      if (you.isOnPlate) {
        // The middle sees both outer backs edge-on. From the outer plates only the far one's shows.
        return [
          { eye: [-22.6, 16.2, 9.6], aim: [-2, 14.4, -2.4], wide: 74 },
          { eye: [0.9, 5.2, 12.4], aim: [1.0, 8.8, -6], wide: 96 },
          { eye: [19.4, 9, 3.4], aim: [3.4, 12.2, -2.6], wide: 74 },
        ][you.side];
      }
      return [
        { eye: [-20.4, 15.9, 12.4], aim: [-13.6, 16.4, -5], wide: 80 },
        { eye: [1.4, 5.4, 15], aim: [0.8, 6.6, -8], wide: 78 },
        { eye: [24.2, 8, 15.4], aim: [14.6, 9.2, -1], wide: 80 },
      ][you.side];
    }
    if (view.phase === "damage") {
      const place = bodies[view.you].place;
      // With the Blightguard or its Claimer here, look at that. Only whoever has the Brand keeps
      // their eyes on the Warpriest.
      const isGuardHere = view.damage.guard !== null && view.damage.guard.side === you.side;
      if (!you.hasBrand && (isGuardHere || view.damage.claimerAt === you.side)) {
        const spot = guardSpot(you.side);
        return { eye: [spot[0] + [4.6, -3.6, 3.4][you.side], spot[1] + 3.8, spot[2] + [10.2, 10.2, 9][you.side]], aim: [spot[0] + [1.8, -1.2, -1.4][you.side], spot[1] + 2.6, spot[2] - 3], wide: 66 };
      }
      if (you.hasClaimer && !view.damage.canTake) {
        // From behind you, turned towards whoever has the Brand. The eye is where it always is on
        // this side, because nothing stands in its way there.
        const goal = bodies[view.damage.holder].place;
        return { eye: [place[0] + [-1.6, 2.6, 2.6][you.side], place[1] + [3.9, 5.6, 3.4][you.side], place[2] + [7.4, 11.6, 7.4][you.side]], aim: [goal[0] * 0.8 + place[0] * 0.2, goal[1] + 2.4, goal[2] * 0.8 + place[2] * 0.2], wide: 72 };
      }
      if (you.side === 1) {
        // From above and behind, so that the Brand's light on the floor is in the picture.
        return { eye: [place[0] + 2.6, place[1] + 5.6, place[2] + 11.6], aim: [place[0] * 0.36 + state.bossX * 0.52, 3.5, -9], wide: 74 };
      }
      return { eye: [place[0] + [-1.6, 0, 2.6][you.side], place[1] + [3.9, 0, 3.4][you.side], place[2] + 7.4], aim: [place[0] * 0.36 + state.bossX * 0.64, place[1] * 0.3 + 6.6, -9], wide: 62 };
    }
    if (view.phase === "oculus") {
      if (you.hiddenAt !== null) {
        // Low behind the monolith, with the light coming past both sides of it.
        const spot = hidingSpot(you.hiddenAt, 1);
        return { eye: [spot[0] + [-1.4, -0.4, 1.4][you.hiddenAt], spot[1] + 3.1, spot[2] + 7], aim: [MONOLITHS[you.hiddenAt][0] + 0.4, spot[1] + 4.2, MONOLITHS[you.hiddenAt][2]], wide: 80 };
      }
      return { eye: [-9, 10.8, 13.5], aim: [1.4, 11.4, -10], wide: 98 };
    }
    if (view.result !== null && view.result.isWon) {
      return { eye: [-1.6, 11.9, 0.4], aim: [0.6, 11.4, -22], wide: 70 };
    }
    return ENTRANCE;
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
    if (state.isRecentring) {
      state.turn -= state.turn * share;
      state.tilt -= state.tilt * share;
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
    camera.fov = clamp(tallness, 36, 78);
    camera.aspect = aspect;
    // The Warpriest's health lies over the foot of the picture, so everything sits a little higher.
    const lift = Math.min(0.1, HEALTH_BAR_PIXELS / Math.max(1, state.height));
    camera.setViewOffset(state.width, state.height, 0, lift * state.height, state.width, state.height);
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

  // Where a label goes and what it says: { spot, words }.
  function placeLabel(label) {
    const spot = onScreen(label.place);
    if (label.isPointer !== true) {
      return { spot, words: label.words };
    }
    let x = null;
    if (spot !== null) {
      x = spot.x;
    } else {
      // Behind the camera everything comes out mirrored.
      x = state.width;
      if (projected.x > 0) {
        x = 0;
      }
    }
    if (x <= 0) {
      return { spot: { x: 0, y: state.height * 0.45 }, words: `\u25c0 ${label.words}` };
    }
    if (x >= state.width) {
      return { spot: { x: state.width, y: state.height * 0.45 }, words: `${label.words} \u25b6` };
    }
    return { spot, words: `${label.words} \u25bc` };
  }

  // Shows the labels in `list` ([{ key, words, colour, place, isPointer }]) and drops the rest. A
  // pointer never goes away: with its place out of the picture it waits at the edge on that side,
  // with an arrow that says which way to look.
  function showLabels(list) {
    const kept = new Set();
    // The boxes that already have their place, so that no label covers another.
    const taken = [];
    for (const label of list) {
      kept.add(label.key);
      let element = labels.get(label.key);
      if (element === undefined) {
        element = document.createElement("div");
        element.style.cssText = "position:absolute;left:0;top:0;padding:2px 8px;border-radius:9px;background:rgba(16,12,28,0.72);white-space:nowrap;border-bottom:2px solid transparent";
        labelLayer.appendChild(element);
        labels.set(label.key, element);
      }
      const { spot, words } = placeLabel(label);
      if (element.textContent !== words) {
        element.textContent = words;
      }
      element.style.borderBottomColor = label.colour;
      if (spot === null || spot.x < -20 || spot.x > state.width + 20) {
        element.style.display = "none";
      } else {
        element.style.display = "";
        const half = element.offsetWidth / 2 + 4;
        const x = clamp(spot.x, half, Math.max(half, state.width - half));
        const high = element.offsetHeight;
        let y = clamp(spot.y, 26, state.height - 6);
        // It makes room upwards, and downwards once there is no more room above.
        let course = -1;
        for (let look = 0; look < list.length; look += 1) {
          const other = taken.find((box) => {
            return Math.abs(box.x - x) < box.half + half - 4 && Math.abs(box.y - y) < high + 2;
          });
          if (other === undefined) {
            break;
          }
          if (other.y - high - 2 < 26) {
            course = 1;
          }
          y = other.y + course * (high + 2);
        }
        taken.push({ x, y, half });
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
    view.guardians.forEach((member, guardian) => {
      if (member.isYou || bodies[guardian].place === null) {
        return;
      }
      const { place } = bodies[guardian];
      const isGoal = view.damage !== null && member.hasBrand && view.guardians[view.you].hasClaimer;
      if (!isGoal && isUnderFloor(camera.position, place)) {
        return;
      }
      let words = member.name;
      if (!member.isAlive) {
        words += " (down)";
      }
      let isPointer = false;
      if (isGoal) {
        words = `Take the Brand from ${member.name}`;
        isPointer = true;
      } else if (view.damage !== null && member.hasClaimer && view.damage.isClaimCalled) {
        words = `${member.name}'s about to take the Brand`;
      }
      list.push({ key: "name" + guardian, words, isPointer, colour: TEAM_COLOURS[guardian % TEAM_COLOURS.length], place: [place[0], place[1] + 2.55, place[2]] });
    });
    if (view.read !== null && view.read.sees !== null) {
      for (const seen of view.read.sees) {
        const base = MONOLITHS[seen.side];
        let words = "Dark";
        let colour = "#7fa596";
        if (seen.isLit) {
          words = "Lit";
          colour = "#ffffff";
        }
        if (view.monoliths[seen.side].isSpent) {
          words += " (gone)";
        }
        list.push({ key: "lit" + seen.side, words, colour, place: [base[0], base[1] + MONOLITH_HEIGHTS[seen.side] * 0.42, base[2]] });
      }
    }
    return list;
  }

  // Everything that can be pressed now: [{ target, place, radius (metres) }].
  function picksFor(view) {
    const picks = [];
    const you = view.guardians[view.you];
    if (view.phase === "clear") {
      foes.forEach((foe, index) => {
        if (foe.hits > 0) {
          const { x, y, z } = foe.actor.figure.mesh.position;
          let lift = 2.6;
          if (index % 3 === KNIGHT_PLACE) {
            lift = 1.7;
          }
          picks.push({ target: { k: "foe", n: index }, place: [x, y + lift, z], radius: 1.7 });
        }
      });
    } else if (view.phase === "read") {
      let kind = "on";
      if (you.isOnPlate) {
        kind = "off";
      }
      const plate = PLATES[you.side];
      picks.push({ target: { k: kind }, place: [plate[0], plate[1] + 0.6, plate[2]], radius: 3 });
    } else if (view.phase === "damage") {
      picks.push({ target: { k: "boss" }, place: [state.bossX, BOSS_FLOOR + 3, BOSS_LINE], radius: 4 });
      if (view.damage.guard !== null) {
        const spot = guardSpot(view.damage.guard.side);
        if (view.damage.guard.side === you.side) {
          picks.push({ target: { k: "guard" }, place: [spot[0], spot[1] + 1.5, spot[2]], radius: 1.8 });
        }
      }
      if (view.damage.claimerAt === you.side) {
        const spot = guardSpot(you.side);
        picks.push({ target: { k: "grab" }, place: [spot[0], spot[1] + 1.1, spot[2]], radius: 1.4 });
      }
      if (view.damage.canTake) {
        const { place } = bodies[view.damage.holder];
        picks.push({ target: { k: "take" }, place: [place[0], place[1] + 1.2, place[2]], radius: 1.3 });
      }
      const holderSide = view.guardians[view.damage.holder].side;
      if (you.hasClaimer && holderSide !== you.side) {
        // With the Claimer in hand, pressing whoever has the Brand runs to them.
        const { place } = bodies[view.damage.holder];
        picks.push({ target: { k: "run", n: holderSide }, place: [place[0], place[1] + 1.8, place[2]], radius: 2.4 });
      }
      PLATES.forEach((plate, side) => {
        if (side !== you.side) {
          picks.push({ target: { k: "run", n: side }, place: [plate[0], plate[1] + 0.8, plate[2]], radius: 3 });
          // The other plates are often out of the picture, but their monoliths stand tall.
          const base = MONOLITHS[side];
          picks.push({ target: { k: "run", n: side }, place: [base[0], base[1] + MONOLITH_HEIGHTS[side] * 0.4, base[2]], radius: 4 });
        }
      });
    } else if (view.phase === "oculus") {
      MONOLITHS.forEach((base, side) => {
        if (!view.monoliths[side].isSpent) {
          picks.push({ target: { k: "hide", n: side }, place: [base[0], base[1] + MONOLITH_HEIGHTS[side] * 0.42, base[2]], radius: 6 });
        }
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
    drag = null;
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
    drag = null;
  }

  /* ---------------------------------------------------------------- */
  /* The frame loop                                                     */
  /* ---------------------------------------------------------------- */

  function animateGlare() {
    const { view } = state;
    const you = view.guardians[view.you];
    const blast = effects.blastLeft();
    let light = smoothStep(0, 0.45, blast) * 0.95;
    // With reduced motion the light is a calm fade, never a flash.
    let transition = "none";
    if (state.isReduced) {
      transition = "opacity 0.8s";
      light = 0;
      if (view.phase === "oculus") {
        light = 0.22;
      }
    }
    glare.style.transition = transition;
    glare.style.opacity = light.toFixed(3);
    let charge = 0;
    if (view.phase === "oculus" && view.timer !== null) {
      charge = 0.35 + 0.65 * clamp(1 - (view.timer.endsAt - gameTime()) / 6500, 0, 1);
    }
    let hidingSide = -1;
    if (view.phase === "oculus" && you.hiddenAt !== null) {
      hidingSide = you.hiddenAt;
    }
    effects.setCharge(charge, hidingSide);
  }

  function frame(now) {
    state.frameHandle = 0;
    if (state.isDestroyed || state.isLost || state.isOutOfSight || document.hidden) {
      return;
    }
    if (!state.isReduced) {
      sharpness.noteFrame(now - state.lastFrame);
    }
    let delta = clamp((now - state.lastFrame) / 1000, 0, 0.1);
    state.lastFrame = now;
    if (state.isReduced) {
      // Everything jumps to where it belongs, and the swaying stands still.
      delta = 100;
    } else {
      state.seconds += delta;
    }
    if (state.view !== null && state.width > 0) {
      const shadows = [];
      animateBoss(delta);
      animateGuardians(delta, shadows);
      animateFoes(delta, shadows);
      animateGuard(delta, shadows);
      animateBrand();
      animateGlare();
      effects.setShadows(shadows);
      effects.faceCamera(camera);
      if (effects.animate(state.seconds, delta)) {
        state.staleLamps = kit.lamps.count;
      }
      moveCamera(delta);
      renderer.info.reset();
      // One lamp a frame, so that no frame is much longer than the rest. Without motion there may be no
      // next frame, so then all of them.
      while (state.staleLamps > 0) {
        state.staleLamps -= 1;
        kit.lamps.drawStill(renderer, state.staleLamps);
        if (!state.isReduced) {
          break;
        }
      }
      kit.lamps.drawPeople(renderer, crowdCentre());
      showLabels(labelsFor(state.view));
      state.picks = picksFor(state.view);
      renderer.render(scene, camera);
    }
    if (!state.isReduced) {
      askForFrame();
    }
  }

  // The place the small shadow picture is about: whoever is looking, or what they look at.
  const crowdPlace = new THREE.Vector3();
  function crowdCentre() {
    const { place } = bodies[state.view.you];
    crowdPlace.set(place[0], place[1] + 0.6, place[2] - 1.6);
    return crowdPlace;
  }

  function askForFrame() {
    if (state.frameHandle === 0 && !state.isDestroyed) {
      state.frameHandle = requestAnimationFrame(frame);
    }
  }

  // Gives the canvas its size again, which it also needs when it is drawn less sharply than before.
  function setSize() {
    renderer.setSize(state.width, state.height, false);
    askForFrame();
  }

  function resize() {
    if (state.isDestroyed) {
      return;
    }
    const width = Math.round(wrapper.clientWidth);
    const height = Math.round(wrapper.clientHeight);
    // Somebody who has gone to another page of the site leaves a room with no size. It isn't drawn until they're back.
    const wasOutOfSight = state.isOutOfSight;
    state.isOutOfSight = width === 0 || height === 0;
    if (wasOutOfSight && !state.isOutOfSight) {
      askForFrame();
    }
    if (state.isOutOfSight || (width === state.width && height === state.height)) {
      return;
    }
    state.width = width;
    state.height = height;
    setSize();
  }

  function onVisibilityChange() {
    if (!document.hidden) {
      askForFrame();
    }
  }

  function onContextLost(event) {
    event.preventDefault();
    state.isLost = true;
  }

  function onContextRestored() {
    // The painted surfaces were lost with everything else on the graphics card, and so was what the lamps saw of the hall.
    kit.painter.paintAll(() => { return waitForCard(renderer); }).then(async () => {
      // The room stays dark until every lamp has looked at the hall again, so that comes before it is shown.
      for (let lamp = 0; lamp < kit.lamps.count && !state.isDestroyed; lamp += 1) {
        kit.lamps.drawStill(renderer, lamp);
        await waitForCard(renderer);
      }
      if (state.isDestroyed) {
        return;
      }
      state.isLost = false;
      state.staleLamps = 0;
      askForFrame();
    }).catch((error) => {
      console.warn("[warpriest] the room could not be painted again", error);
    });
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
