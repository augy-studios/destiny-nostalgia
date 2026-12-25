// The Vault's room in 3D: the security mechanism of the raid Last Wish, modelled and painted
// by our own code after screenshots. The rules it shows are in js/games/the-vault*.js.
//
//   const room = await createRoom(host, { quality, isMotionReduced, onPress });
//   room.update(view, time);   // often; the view from viewFor(...) and the game's clock
//   room.setFacing("lock");    // the machine over your plate, or "door": the doorway behind it
//   room.showShot(0);          // you hit the Eye (0) or a knight (its number)
//   room.destroy();
//
// onPress(target) hears a tap or a swipe: { k: "hit", n }, { k: "take" }, { k: "move", p },
// { k: "drag", isOn } and { k: "turn" }. Everything can be done from the panel too, so the
// canvas is hidden from screen readers.
//
// The room draws only from the view, and starts its animations when a view differs from the
// last. The symbols are painted on the window over your own plate and on no other. With
// reduced motion the picture simply changes, and one still picture is drawn after each
// change. Without WebGL 2 isWebGl() is false.
//
// Files: the-vault-scene-paint.js (painted surfaces and the lock), -light.js (the globe's
// light, its shadows and the haze), -shapes.js (modelling tools), -machine.js, -room.js,
// -figures.js (everybody and everything that moves) and -glow.js (the finish of each frame).

import { createSharpness } from "./room-detail.js";
import { createFigures, makeBarrier, makeBeam, makeDust, makeFlames, makeOrb, makePlate, makeWave } from "./the-vault-scene-figures.js";
import { createGlow } from "./the-vault-scene-glow.js";
import { createLight, GLOBE_HEIGHT } from "./the-vault-scene-light.js";
import { createMachine, PLATE_DEGREES, SHAPE_DETAILS } from "./the-vault-scene-machine.js";
import { createPictures } from "./the-vault-scene-paint.js";
import { createShell, DOOR_HEIGHT, DOOR_RADIUS, DOOR_WIDTH, PLATE_RADIUS } from "./the-vault-scene-room.js";
import { around } from "./the-vault-scene-shapes.js";
import { canUseWebGl2, loadThree } from "./verity-scene-common.js";

const PAINT_DETAILS = { high: 1, medium: 1, low: 0.5 };
const DUST_COUNTS = { high: 260, medium: 170, low: 70 };
const SWIPE_PIXELS = 44;
const KNIGHT_COUNT = 3;
const GUARDIAN_COUNT = 5;
// Where the Eye stands, and how far to each side it blinks.
const EYE_RADIUS = 13.5;
const EYE_STEP = 0.9;
const ORB_RADIUS = 12.2;
// Where knights stand at a plate, in metres to the side of its middle, in the order they come.
const KNIGHT_SPOTS = [-0.8, 0.75, -2.35];
const DEGREE = Math.PI / 180;

// A room that draws nothing, for devices without WebGL 2.
function emptyRoom() {
  return {
    update() {},
    setFacing() {},
    showShot() {},
    setMotionReduced() {},
    resize() {},
    destroy() {},
    isWebGl() {
      return false;
    },
  };
}

function mix(first, second, share) {
  return first + (second - first) * share;
}

function clamp(value) {
  return Math.min(1, Math.max(0, value));
}

function smoothStep(low, high, value) {
  const share = clamp((value - low) / (high - low));
  return share * share * (3 - 2 * share);
}

// Brings a value closer to its target; a big `delta` lands on it.
function ease(value, target, delta, speed) {
  return target + (value - target) * Math.exp(-delta * speed);
}

// The short way round from one place to another, in degrees.
function wayBetween(from, to) {
  return ((((PLATE_DEGREES[to] - PLATE_DEGREES[from]) % 360) + 540) % 360) - 180;
}

// `explorer` is only given by Explore (js/explore/room-world.js), never by the game: { onReady, beforeDraw, createFinish }.
// The room then has no camera, labels, taps or frame loop of its own, and gives `explorerTools` as well.
export async function createRoom(host, { quality = "medium", isMotionReduced = false, onPress = null, explorer = null }) {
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
  try {
    return await buildRoom(THREE, renderer, host, { quality, isMotionReduced, onPress, explorer });
  } catch (error) {
    // A half built room must not keep the graphics card's memory. The screen shows its still
    // picture instead.
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
    throw error;
  }
}

// Builds everything in the room with a renderer that works, and returns the room.
async function buildRoom(THREE, renderer, host, { quality, isMotionReduced, onPress, explorer }) {
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const sharpness = createSharpness(renderer, resize);
  // Counted over all the passes of a frame, not only the last.
  renderer.info.autoReset = false;

  // Gives the page a moment between two pieces of work, for Explore's loading screen.
  async function restForExplorer() {
    if (explorer !== null) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.012, 0.012, 0.009);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.12, 110);
  const pictures = createPictures(THREE, { detail: PAINT_DETAILS[quality] });
  await restForExplorer();
  const light = createLight(THREE, { noise: pictures.noise, lace: pictures.lace, quality });
  const machine = createMachine(THREE, { light, pictures, quality });
  await restForExplorer();
  const shell = createShell(THREE, { light, pictures, quality });
  await restForExplorer();
  scene.add(shell.group, machine.group);
  light.castShadows(renderer, [machine.mesh, ...shell.casters]);
  // Explore has finishing touches of its own (js/explore/finish.js).
  let glow = null;
  if (explorer === null) {
    glow = createGlow(THREE, renderer, { quality, exposure: 1 });
  } else {
    glow = explorer.createFinish(THREE, renderer, { exposure: 1 });
  }

  /* Everything that moves or changes. */

  const plates = PLATE_DEGREES.map((degrees, index) => {
    const plate = makePlate(THREE, light, 1.8);
    plate.mesh.position.set(...around(degrees, PLATE_RADIUS, 0.03));
    plate.uniforms.uSeed.value = index;
    scene.add(plate.mesh);
    return plate;
  });
  // The rings that are lit on top of the drum.
  const drumTop = makePlate(THREE, light, 1.75);
  drumTop.mesh.position.y = 2.15;
  drumTop.uniforms.uSeed.value = 5;
  drumTop.uniforms.uLit.value = 0.75;
  scene.add(drumTop.mesh);

  const barriers = PLATE_DEGREES.map((degrees, index) => {
    const barrier = makeBarrier(THREE, light, { wide: DOOR_WIDTH, tall: DOOR_HEIGHT });
    barrier.position.set(...around(degrees, DOOR_RADIUS));
    barrier.rotation.y = (degrees + 180) * DEGREE;
    barrier.material.uniforms.uSeed.value = index;
    scene.add(barrier);
    return barrier;
  });

  const figures = createFigures(THREE, light, SHAPE_DETAILS[quality]);
  const makeFigure = (kind) => {
    const figure = figures.make(kind);
    scene.add(figure.mesh);
    return figure;
  };
  // A Captain stands head and shoulders over a Guardian.
  const eye = { ...makeFigure("captain"), key: "", side: 1, gather: 1, flash: 0, place: 0 };
  eye.mesh.scale.setScalar(1.18);
  const knights = Array.from({ length: KNIGHT_COUNT }, () => {
    const wing = makeFlames(THREE, light, { wide: 3.3, tall: 2.7, colour: [1.12, 1.03, 0.82], lean: [0.75, 0.66] });
    const crown = makeFlames(THREE, light, { wide: 1.25, tall: 1.5, colour: [1.12, 1.03, 0.82] });
    scene.add(wing, crown);
    return { ...makeFigure("knight"), wing, crown, id: null, gather: 1, flash: 0, roll: 0, place: 0, share: 0, lane: 0, spot: null, beside: 0 };
  });
  const others = Array.from({ length: GUARDIAN_COUNT }, () => { return { ...makeFigure("guardian"), taken: 0 }; });
  const self = makeFigure("guardian");
  const orb = makeOrb(THREE, light);
  const burst = makeFlames(THREE, light, { wide: 4.2, tall: 4.6, colour: [0.9, 1.0, 1.15] });
  const wave = makeWave(THREE);
  const beam = makeBeam(THREE, light, [0, GLOBE_HEIGHT, 0], [0, 8.6, -27.4]);
  const dust = makeDust(THREE, light, DUST_COUNTS[quality]);
  scene.add(orb, burst, wave, beam, dust);

  const shown = {
    view: null, gameTime: 0, gameTimeAt: 0, facing: "lock", turn: 0, walk: null, grey: 0, dip: 0, kick: 0, sword: 0,
    burstAt: -100, waveAt: -100, isDarkWave: false, beamAt: -100, clock: 0, disc: 0, orb: 0, orbPlace: 0,
  };
  let isReduced = Boolean(isMotionReduced);
  let isDestroyed = false;
  // The browser has taken the graphics away for now, so the still picture shows instead.
  let isLost = false;
  let frameRequest = null;
  let stillTimer = null;
  let previousFrameAt = performance.now();
  let width = 1;
  let height = 1;
  const scratch = new THREE.Vector3();

  // The game's clock now, carried on from the last view.
  function gameNow() {
    return shown.gameTime + (performance.now() - shown.gameTimeAt);
  }

  /* What a new view starts. */

  function noticeChanges(previous, view) {
    if (previous === null) {
      return;
    }
    view.cleansed.forEach((isCleansed, place) => {
      if (isCleansed && !previous.cleansed[place] && previous.round === view.round) {
        startWave(place, false);
      }
      if (view.blown[place] !== null && previous.blown[place] === null) {
        startWave(place, true);
        shown.burstAt = shown.clock;
        burst.position.set(...around(PLATE_DEGREES[place], 5.2, 1.7));
      }
    });
    if (view.beams > previous.beams || (view.outcome === "won" && previous.outcome === null)) {
      shown.beamAt = shown.clock;
    }
    // The Eye blinks aside when it's hit.
    const eyeBefore = eyeIn(previous);
    const eyeNow = eyeIn(view);
    if (eyeBefore !== null && eyeNow !== null && eyeNow.hits < eyeBefore.hits) {
      eye.flash = 1;
      if ((eyeNow.mostHits - eyeNow.hits) % 3 === 0) {
        eye.side *= -1;
      }
    }
    for (const knight of knightsIn(view)) {
      const before = knightsIn(previous).find((one) => { return one.id === knight.id; });
      if (before !== undefined && knight.hits < before.hits) {
        flashFoe(knight.id);
      }
    }
  }

  function startWave(place, isDark) {
    shown.waveAt = shown.clock;
    shown.isDarkWave = isDark;
    wave.position.set(...around(PLATE_DEGREES[place], PLATE_RADIUS, 0.07));
  }

  // The Eye in a view with its place, or null.
  function eyeIn(view) {
    const place = view.places.findIndex((one) => { return one !== null && one.eye !== null; });
    if (place === -1) {
      return null;
    }
    return { ...view.places[place].eye, place };
  }

  // Every knight in a view, with its place.
  function knightsIn(view) {
    return view.places.flatMap((one, place) => {
      if (one === null) {
        return [];
      }
      return one.knights.map((knight) => { return { ...knight, place }; });
    });
  }

  function flashFoe(number) {
    if (number === 0) {
      eye.flash = 1;
      return;
    }
    const knight = knights.find((one) => { return one.id === number; });
    if (knight !== undefined) {
      knight.flash = 1;
    }
  }

  /* The camera. */

  // Where you are on the ring: { degrees, way (1 or -1 while running), share }.
  function whereNow(view, now) {
    const { at, to, arriveAt, walkMilliseconds } = view.place;
    if (to === null || isReduced) {
      let place = at;
      if (to !== null) {
        place = to;
      }
      return { degrees: PLATE_DEGREES[place], way: 0, share: 0 };
    }
    const share = clamp(1 - (arriveAt - now) / walkMilliseconds);
    const turn = wayBetween(at, to);
    return { degrees: PLATE_DEGREES[at] + turn * mix(share, smoothStep(0, 1, share), 0.45), way: Math.sign(turn), share };
  }

  // Sets the opening so that at least `half` degrees show to each side of the middle.
  function openTo(least, half) {
    const needed = (2 * Math.atan(Math.tan(half * DEGREE) / camera.aspect)) / DEGREE;
    return Math.min(84, Math.max(least, needed));
  }

  function lookFrom(from, to) {
    camera.position.set(...from);
    camera.up.set(0, 1, 0);
    camera.lookAt(...to);
  }

  function updateCamera(view, delta, now) {
    let turned = 0;
    if (shown.facing === "door") {
      turned = 1;
    }
    shown.turn = ease(shown.turn, turned, delta, 7);
    let opening = 62;
    const sway = Math.sin(shown.clock * 0.5) * 0.012 * Number(!isReduced);
    const sinceBeam = shown.clock - shown.beamAt;
    const isWatchingBeam = view.outcome === "won" || (view.phase === "intro" && view.beams > 0 && sinceBeam < 6);
    if (isWatchingBeam) {
      // Up along the beam, past the globe to the sun disc.
      lookFrom([10, 1.7, 10.5], [-1.5, 8.0, -14]);
      opening = openTo(66, 20);
    } else if (view.phase === "intro") {
      // Over the whole room, from the edge.
      const drift = Math.sin(shown.clock * 0.09) * 5 * Number(!isReduced);
      const [x, , z] = around(81 + drift, 20);
      lookFrom([x, 6.8, z], [0.5, 4.2, -2.3]);
      opening = openTo(61, 24);
    } else {
      const { degrees, way, share } = whereNow(view, now);
      const running = smoothStep(0, 0.10, share) * smoothStep(1, 0.90, share);
      const isBehind = way !== 0 && view.carrying !== null;
      const door = smoothStep(0, 1, shown.turn);
      // Turning on the spot swings the eye round by the side the run comes from.
      const swing = Math.sin(door * Math.PI) * 1.6;
      const [x, , z] = around(degrees, mix(mix(9.55, 6.5, door), 10.7, running));
      const [sideX, , sideZ] = around(degrees + 90, swing * (1 - running));
      let bearing = degrees + 180 * (1 - door);
      const heading = degrees + way * 106;
      if (way < 0) {
        bearing = degrees - 180 * (1 - door);
      }
      bearing = mix(bearing, heading, running);
      const step = Math.sin(now * 0.0125) * running * Number(!isReduced);
      const from = [x + sideX, mix(1.78, 1.9, door) + step * 0.045 + sway, z + sideZ];
      // With a sword in your plate you look down at it.
      const isSwordHere = way === 0 && view.stabs[view.place.at] !== null;
      shown.sword = ease(shown.sword, Number(isSwordHere), delta, 5);
      let climb = mix(mix(15.2, 1.2 - shown.sword * 11, door), -2, running);
      if (isBehind) {
        const [backX, , backZ] = around(heading, 3.1 * running);
        from[0] -= backX;
        from[1] += 0.55 * running;
        from[2] -= backZ;
        climb -= 5 * running;
      }
      const [aheadX, , aheadZ] = around(bearing, Math.cos(climb * DEGREE));
      shown.dip = ease(shown.dip, Number(view.place.backAt !== null || view.outcome === "wipe"), delta, 4);
      from[1] = mix(from[1], 0.55, shown.dip);
      shown.kick = ease(shown.kick, 0, delta, 14);
      const up = Math.sin((climb + shown.kick * 0.5 + shown.dip * 9) * DEGREE);
      lookFrom(from, [from[0] + aheadX, from[1] + up, from[2] + aheadZ]);
      camera.rotateZ(shown.dip * 0.3 + Math.sin(now * 0.00625) * 0.006 * running);
      opening = mix(mix(openTo(56, 20), openTo(62, 22), door), 68, running);
      showSelf(isBehind && running > 0.35, degrees, heading, now);
    }
    if (isWatchingBeam || view.phase === "intro") {
      showSelf(false, 0, 0, now);
    }
    if (Math.abs(camera.fov - opening) > 0.01) {
      camera.fov = opening;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  // You, seen from behind, on a run with the essence.
  function showSelf(isShown, degrees, heading, now) {
    self.mesh.visible = isShown;
    if (isShown) {
      self.mesh.position.set(...around(degrees, 10.7, 0));
      self.mesh.rotation.y = heading * DEGREE;
      self.uniforms.uStride.value = now * 0.0125;
      self.uniforms.uSwing.value = 0.75;
      self.uniforms.uTaken.value = 1;
    }
  }

  /* The parts of the room. */

  function updateMachine(view, delta) {
    machine.windows.forEach((mesh, place) => {
      const { uGlow, uDim } = mesh.material.uniforms;
      const isYours = view.lock !== null && view.place.at === place;
      if (isYours) {
        pictures.showLock(place, view.lock);
      }
      uGlow.value = ease(uGlow.value, Number(isYours), delta, 5);
      if (isYours && uGlow.value > 0.995) {
        uGlow.value = 1;
      }
      // Nobody can read a window from another plate, so its symbols are wiped.
      if (!isYours && uGlow.value < 0.02) {
        uGlow.value = 0;
        pictures.showLock(place, null);
      }
      uDim.value = ease(uDim.value, Number(view.cleansed[place]) * 0.8, delta, 3);
    });
    const sinceBeam = shown.clock - shown.beamAt;
    const isLast = view.outcome === "won";
    let beamShare = smoothStep(0, 0.3, sinceBeam) * smoothStep(2.8, 2.0, sinceBeam);
    if (isLast) {
      beamShare = smoothStep(0, 0.3, sinceBeam);
    }
    if (isReduced) {
      beamShare = Number(isLast || (view.phase === "intro" && view.beams > 0));
    }
    beam.visible = beamShare > 0.01;
    beam.material.uniforms.uShare.value = beamShare;
    beam.material.uniforms.uReach.value = 1.05;
    if (!isReduced) {
      beam.material.uniforms.uReach.value = smoothStep(0, 0.7, sinceBeam) * 1.05;
    }
    shown.disc = ease(shown.disc, view.beams * 0.12 + beamShare * 0.7 + Number(isLast) * 0.7, delta, 3);
    shell.disc.material.uniforms.uGlow.value = shown.disc;
    machine.flame.material.uniforms.uBoost.value = beamShare * 0.6;
    drumTop.uniforms.uTurn.value = shown.clock * 0.10;
  }

  function updatePlates(view, delta) {
    plates.forEach(({ uniforms }, place) => {
      const isStood = view.guardians.some((guardian) => { return !guardian.isDown && guardian.to === null && guardian.at === place; });
      uniforms.uStood.value = ease(uniforms.uStood.value, Number(isStood), delta, 4);
      uniforms.uPale.value = ease(uniforms.uPale.value, Number(view.cleansed[place]), delta, 3);
      uniforms.uRed.value = ease(uniforms.uRed.value, Number(view.stabs[place] !== null), delta, 4);
      uniforms.uTurn.value += delta * Number(!isReduced) * (0.14 + uniforms.uStood.value * 0.3) * (1 - uniforms.uPale.value);
      // The barrier is up unless there is something to fight there.
      let isOpen = view.radar[place];
      if (view.places[place] !== null) {
        isOpen = view.places[place].isOpen;
      }
      const { uShare } = barriers[place].material.uniforms;
      uShare.value = ease(uShare.value, Number(!isOpen), delta, 5);
      if (Math.abs(uShare.value - Number(!isOpen)) < 0.004) {
        uShare.value = Number(!isOpen);
      }
      barriers[place].visible = uShare.value > 0;
    });
  }

  // Points a figure at the machine, or out of the room.
  function standAt(mesh, degrees, radius, beside, turned) {
    const [x, , z] = around(degrees, radius);
    const [sideX, , sideZ] = around(degrees + 90, beside);
    mesh.position.set(x + sideX, 0, z + sideZ);
    mesh.rotation.y = (degrees + turned) * DEGREE;
  }

  function updateEye(view, delta) {
    const now = eyeIn(view);
    if (now !== null) {
      if (eye.key !== `${now.place}/${now.upAt}`) {
        eye.key = `${now.place}/${now.upAt}`;
        eye.gather = 1;
        eye.side = 1;
        eye.beside = EYE_STEP;
        eye.place = now.place;
      }
      eye.gather = ease(eye.gather, 0, delta, 6);
    } else {
      eye.gather = ease(eye.gather, 1, delta, 7);
    }
    eye.flash = ease(eye.flash, 0, delta, 11);
    eye.beside = ease(eye.beside, eye.side * EYE_STEP, delta, 16);
    // Gone from another place at once: nobody is there to see it.
    eye.mesh.visible = eye.gather < 0.97;
    const { uniforms } = eye;
    standAt(eye.mesh, PLATE_DEGREES[eye.place], EYE_RADIUS, eye.beside, 180 - eye.side * 4);
    // A blink: it's stretched thin on its way across.
    uniforms.uGather.value = Math.max(eye.gather, Math.min(0.75, Math.abs(eye.beside - eye.side * EYE_STEP) * 0.7));
    uniforms.uFlash.value = eye.flash * 0.7;
    uniforms.uSwing.value = 0.08;
    uniforms.uStride.value = shown.clock * 1.4;
    uniforms.uCrouch.value = 0.12 + eye.flash * 0.12;
  }

  // The first spot at a plate that no other knight has taken.
  function freeSpot(place) {
    const free = KNIGHT_SPOTS.find((spot) => {
      return !knights.some((knight) => { return knight.id !== null && knight.place === place && knight.spot === spot; });
    });
    if (free === undefined) {
      return KNIGHT_SPOTS[0];
    }
    return free;
  }

  function updateKnights(view, delta, now) {
    const present = knightsIn(view);
    for (const knight of knights) {
      if (knight.id !== null && !present.some((one) => { return one.id === knight.id; })) {
        knight.gather = ease(knight.gather, 1, delta, 6);
        if (knight.gather > 0.97) {
          knight.id = null;
        }
      }
    }
    for (const one of present) {
      let knight = knights.find((figure) => { return figure.id === one.id; });
      if (knight === undefined) {
        knight = knights.find((figure) => { return figure.id === null; });
      }
      if (knight !== undefined) {
        if (knight.id !== one.id) {
          knight.id = one.id;
          knight.gather = 1;
          knight.spot = null;
          knight.lane = [0, 1.9, -1.9][one.id % 3];
          knight.beside = knight.lane;
        }
        knight.gather = ease(knight.gather, 0, delta, 5);
        knight.place = one.place;
        knight.share = clamp((now - one.spawnAt) / Math.max(1, one.arriveAt - one.spawnAt));
        knight.hasStabbed = one.hasStabbed;
      }
    }
    for (const knight of knights) {
      const { uniforms, mesh, wing, crown } = knight;
      mesh.visible = knight.id !== null;
      wing.visible = mesh.visible;
      crown.visible = mesh.visible;
      if (mesh.visible) {
        const isThere = knight.share >= 1;
        // They walk apart, but all end up at the plate, side by side, each with its sword arm
        // over it.
        const arrived = smoothStep(0.6, 0.95, knight.share);
        if (knight.share > 0.6 && knight.spot === null) {
          knight.spot = freeSpot(knight.place);
        }
        let aim = knight.lane;
        if (knight.spot !== null) {
          aim = mix(knight.lane, knight.spot, arrived);
        }
        knight.beside = ease(knight.beside, aim, delta, 6);
        standAt(mesh, PLATE_DEGREES[knight.place], mix(15.9, 10.95, knight.share), knight.beside, 180);
        knight.flash = ease(knight.flash, 0, delta, 10);
        uniforms.uFlash.value = knight.flash * 0.6;
        uniforms.uGather.value = knight.gather;
        uniforms.uSwing.value = ease(uniforms.uSwing.value, 0.42 * Number(!isThere), delta, 5);
        uniforms.uStride.value = knight.share * 24 + knight.id;
        // Up goes the cleaver on the last steps, and then down into the plate.
        let roll = -1.35 * smoothStep(0.93, 0.99, knight.share);
        let reach = 0;
        if (knight.hasStabbed) {
          roll = 1.15;
          reach = -0.34;
        }
        uniforms.uRoll.value = ease(uniforms.uRoll.value, roll, delta, 9);
        uniforms.uArms.value.y = ease(uniforms.uArms.value.y, reach, delta, 9);
        uniforms.uCrouch.value = ease(uniforms.uCrouch.value, Number(knight.hasStabbed) * 0.4, delta, 8);
        const here = 1 - knight.gather;
        const { x, z } = mesh.position;
        // The fire streams off the shoulder away from the sword.
        const [sideX, , sideZ] = around(PLATE_DEGREES[knight.place] - 90, 0.95);
        const [outX, , outZ] = around(PLATE_DEGREES[knight.place], 0.5);
        wing.position.set(x + sideX + outX, 1.95 - uniforms.uCrouch.value * 0.4, z + sideZ + outZ);
        wing.material.uniforms.uShare.value = here * 0.85;
        wing.material.uniforms.uSeed.value = knight.id;
        crown.position.set(x, 2.55 - uniforms.uCrouch.value * 0.4, z);
        crown.material.uniforms.uShare.value = here * 0.8;
        crown.material.uniforms.uSeed.value = knight.id + 3;
      }
    }
  }

  function updateGuardians(view, delta, now) {
    const seen = view.guardians.filter((guardian) => { return !guardian.isYou; });
    const crowd = [0, 0, 0];
    others.forEach((figure, index) => {
      const guardian = seen[index];
      figure.mesh.visible = guardian !== undefined && view.phase === "play";
      if (!figure.mesh.visible) {
        return;
      }
      const { uniforms, mesh } = figure;
      let swing = 0;
      let crouch = 0;
      if (guardian.to !== null && !isReduced) {
        const share = clamp(1 - (guardian.arriveAt - now) / view.place.walkMilliseconds);
        const turn = wayBetween(guardian.at, guardian.to);
        const degrees = PLATE_DEGREES[guardian.at] + turn * mix(share, smoothStep(0, 1, share), 0.45);
        standAt(mesh, degrees, 10.2 - index * 0.35, 0, Math.sign(turn) * 92);
        swing = 0.75;
      } else {
        // Side by side on the plate, a little behind its middle.
        const beside = [1.5, -1.5, 2.6][crowd[guardian.at] % 3];
        crowd[guardian.at] += 1;
        standAt(mesh, PLATE_DEGREES[guardian.at], PLATE_RADIUS + 0.35, beside, 180 - beside * 9);
        if (guardian.isDown) {
          crouch = 1;
        }
      }
      figure.taken = ease(figure.taken, Number(guardian.isCarrying), delta, 5);
      uniforms.uTaken.value = figure.taken;
      uniforms.uFire.value = 0.3;
      uniforms.uSwing.value = ease(uniforms.uSwing.value, swing, delta, 8);
      uniforms.uCrouch.value = ease(uniforms.uCrouch.value, crouch, delta, 6);
      uniforms.uStride.value = now * 0.0125 + index;
    });
  }

  function updateEssence(view, delta, seconds) {
    let place = view.places.findIndex((one) => { return one !== null && one.hasEssence; });
    if (place === -1 && view.essenceAt !== null) {
      place = view.essenceAt;
    }
    if (place !== -1) {
      shown.orbPlace = place;
    }
    shown.orb = ease(shown.orb, Number(place !== -1), delta, 6);
    orb.visible = shown.orb > 0.02;
    orb.position.set(...around(PLATE_DEGREES[shown.orbPlace], ORB_RADIUS, 0.85 + Math.sin(seconds * 1.6) * 0.07));
    orb.material.uniforms.uShare.value = shown.orb;
    orb.scale.setScalar(0.4 + shown.orb * 0.6);
    const sinceWave = shown.clock - shown.waveAt;
    wave.visible = sinceWave < 1.1 && !isReduced;
    const waveShare = clamp(sinceWave / 1.1);
    wave.material.uniforms.uShare.value = waveShare;
    wave.material.uniforms.uDark.value = Number(shown.isDarkWave);
    wave.scale.setScalar(1.6 + 9 * waveShare ** 0.6);
    const sinceBurst = shown.clock - shown.burstAt;
    burst.visible = sinceBurst < 0.9 && !isReduced;
    burst.material.uniforms.uShare.value = 0.75 * smoothStep(0.9, 0.05, sinceBurst);
    burst.scale.setScalar(0.5 + sinceBurst);
  }

  // The dark spots under everybody who stands on the floor.
  function updateShade() {
    const standing = [self, eye, ...knights, ...others].filter((figure) => { return figure.mesh.visible; });
    const spots = light.uniforms.uEnemy.value;
    for (let index = 0; index < 4; index += 1) {
      const figure = standing[index];
      let spot = [0, 0, 1, 0];
      if (figure !== undefined) {
        spot = [figure.mesh.position.x, figure.mesh.position.z, 0.95, 1 - figure.uniforms.uGather.value];
      }
      spot.forEach((value, part) => {
        spots[index * 4 + part] = value;
      });
    }
  }

  // Draws one frame, `delta` seconds after the last.
  function draw(delta) {
    const { view } = shown;
    if (view === null || isDestroyed) {
      return;
    }
    shown.clock += Math.min(delta, 1);
    let seconds = shown.clock % 3600;
    if (isReduced) {
      seconds = 4.2;
    }
    light.uniforms.uSeconds.value = seconds;
    const now = gameNow();
    if (explorer === null) {
      updateCamera(view, delta, now);
    } else {
      showSelf(false, 0, 0, now);
      explorer.beforeDraw({ seconds, delta });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    updateMachine(view, delta);
    updatePlates(view, delta);
    updateEye(view, delta);
    updateKnights(view, delta, now);
    updateGuardians(view, delta, now);
    updateEssence(view, delta, seconds);
    updateShade();
    dust.visible = !isReduced;
    shown.grey = ease(shown.grey, Number(view.place.backAt !== null) * 0.75 + Number(view.outcome === "wipe") * 0.95, delta, 3);
    glow.setGrey(shown.grey);
    renderer.info.reset();
    glow.render(scene, camera);
    // Now the still picture behind the room can go (css/the-vault.css).
    if (!isLost) {
      host.classList.add("is-drawn");
    }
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
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => {
      if (isReduced && explorer === null) {
        draw(20);
      }
    }, 30);
  }

  /* Taps and swipes. */

  // Everything that can be tapped now: { target, position, radius in metres }.
  function tapSpots(view) {
    const spots = [];
    if (view.phase !== "play") {
      return spots;
    }
    if (eye.mesh.visible && eyeIn(view) !== null) {
      const { x, z } = eye.mesh.position;
      spots.push({ target: { k: "hit", n: 0 }, position: [x, 1.6, z], radius: 1.5 });
    }
    for (const knight of knights) {
      if (knight.mesh.visible && knight.gather < 0.5) {
        const { x, z } = knight.mesh.position;
        spots.push({ target: { k: "hit", n: knight.id }, position: [x, 1.7, z], radius: 1.8 });
      }
    }
    if (orb.visible && view.canCarry) {
      const { x, y, z } = orb.position;
      spots.push({ target: { k: "take" }, position: [x, y, z], radius: 0.9 });
    }
    PLATE_DEGREES.forEach((degrees, place) => {
      if (place !== view.place.at) {
        spots.push({ target: { k: "move", p: place }, position: around(degrees, PLATE_RADIUS, 0), radius: 1.7 });
      }
    });
    return spots;
  }

  // The thing under a point of the screen, or null. The closest fit wins, and small things
  // are never harder to hit than a 44 pixel button.
  function targetAt(clientX, clientY) {
    if (shown.view === null) {
      return null;
    }
    const box = canvas.getBoundingClientRect();
    const pixelsPerMetre = height / (2 * Math.tan((camera.fov * DEGREE) / 2));
    let best = null;
    let bestShare = 1;
    for (const { target, position, radius } of tapSpots(shown.view)) {
      const distance = scratch.set(...position).distanceTo(camera.position);
      scratch.project(camera);
      if (scratch.z <= 1) {
        const reach = Math.max(22, (radius / distance) * pixelsPerMetre);
        const across = (scratch.x * 0.5 + 0.5) * width - (clientX - box.left);
        const down = (0.5 - scratch.y * 0.5) * height - (clientY - box.top);
        const share = Math.hypot(across, down) / reach;
        if (share < bestShare) {
          best = target;
          bestShare = share;
        }
      }
    }
    return best;
  }

  let press = null;

  function tell(target) {
    if (onPress !== null) {
      onPress(target);
    }
  }

  function onPointerDown(event) {
    if (event.isPrimary) {
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, isSwipe: false };
      // So that letting go is heard here too when the pointer has left the room by then.
      canvas.setPointerCapture(event.pointerId);
    }
  }

  function onPointerMove(event) {
    // A mouse with no button held has let go somewhere else.
    if (press !== null && event.pointerType === "mouse" && event.buttons === 0) {
      if (press.isSwipe) {
        tell({ k: "drag", isOn: false });
      }
      press = null;
      return;
    }
    if (press === null) {
      if (event.pointerType === "mouse") {
        canvas.style.cursor = "grab";
        if (targetAt(event.clientX, event.clientY) !== null) {
          canvas.style.cursor = "pointer";
        }
      }
      return;
    }
    // A pull sideways turns you round, once for each pull.
    if (event.pointerId === press.id && !press.isSwipe && Math.abs(event.clientX - press.x) > SWIPE_PIXELS) {
      press.isSwipe = true;
      tell({ k: "drag", isOn: true });
      tell({ k: "turn" });
    }
  }

  function onPointerUp(event) {
    if (press === null || event.pointerId !== press.id) {
      return;
    }
    const { isSwipe, x, y } = press;
    press = null;
    if (isSwipe) {
      tell({ k: "drag", isOn: false });
    } else if (event.type === "pointerup" && Math.hypot(event.clientX - x, event.clientY - y) < 12) {
      const target = targetAt(event.clientX, event.clientY);
      if (target !== null) {
        tell(target);
      }
    }
  }

  /* The page round it. */

  function onVisibilityChange() {
    previousFrameAt = performance.now();
    askForFrame();
  }

  // The browser took the graphics away; it can hand them back later.
  function onContextLost(event) {
    event.preventDefault();
    isLost = true;
    host.classList.remove("is-drawn");
  }

  function onContextRestored() {
    isLost = false;
    light.castShadows(renderer, [machine.mesh, ...shell.casters]);
    if (isReduced) {
      drawStill();
    }
  }

  function resize() {
    if (isDestroyed) {
      return;
    }
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    glow.setSize(canvas.width, canvas.height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (isReduced) {
      drawStill();
    }
  }

  if (explorer !== null) {
    explorer.onReady({ THREE, scene, camera, renderer });
  }
  resize();
  if (explorer === null) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  document.addEventListener("visibilitychange", onVisibilityChange);

  // What Explore needs besides the camera.
  const explorerTools = {
    drawNow(delta) {
      draw(delta);
    },
    setPixelRatio(ratio) {
      renderer.setPixelRatio(ratio);
      resize();
    },
  };

  // Frees everything the room made: models, materials, pictures and the canvas.
  function destroy() {
    if (isDestroyed) {
      return;
    }
    isDestroyed = true;
    clearTimeout(stillTimer);
    if (frameRequest !== null) {
      cancelAnimationFrame(frameRequest);
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    scene.traverse((item) => {
      if (item.isMesh) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    figures.dispose();
    light.dispose();
    pictures.dispose();
    glow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  const room = {
    update(view, time) {
      noticeChanges(shown.view, view);
      shown.gameTime = time;
      shown.gameTimeAt = performance.now();
      shown.view = view;
      if (isReduced) {
        drawStill();
      }
      askForFrame();
    },
    setFacing(facing) {
      shown.facing = facing;
      if (isReduced) {
        drawStill();
      }
    },
    showShot(number) {
      flashFoe(number);
      shown.kick = Number(!isReduced);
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
    // For the test page: what the last picture cost.
    drawnCounts() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    },
  };
  if (explorer !== null) {
    room.explorerTools = explorerTools;
  }
  return room;
}
