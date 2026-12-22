// Fishing: the player's gear in the 3D scene: rod, line and bobber.
//
// The rod is fixed to the camera (it follows the view, held at the lower
// right). The line and bobber live in the world; the bobber rides the
// water's waves. Splashes and ripple rings belong to the water
// (scene-water.js): the gear only says when and where, and names the moment
// (lure-lands, bobber-bob, bite, hooked, fish-leaves-water) so the sound
// layer can hear it. Nothing here decides anything: the session owns the
// timing, and this file only animates to the same numbers. Every animation
// is a plain function of the seconds since it started, so a hidden tab can
// jump straight to the end state with settle().
//
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md).

import { disposeObjectTree } from "./fish-models.js";

const LINE_POINTS = 28;
// While the bobber rests it sends out a faint ring every so often, as it
// dips on the swell (seconds between rings, and the random spread).
const BOB_RING_SECONDS = 2.2;
const BOB_RING_SPREAD = 0.8;
// A wake of faint rings behind the bobber as it is wound in.
const WAKE_RING_SECONDS = 0.15;
const CAST_FLIGHT_FRACTION = 0.72;
const ROD_LENGTH = 1.7;
// How far the strongest wind bellies the line out sideways (metres).
const LINE_BOW = 1.3;
const ROD_SECTIONS = 4;

// Straight-line mix of two numbers; `blend` 0 is `from`, 1 is `to`.
function lerp(from, to, blend) {
  return from + (to - from) * blend;
}

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  if (value < low) {
    return low;
  }
  if (value > high) {
    return high;
  }
  return value;
}

// Eases out: quick start, slow finish.
function easeOutCubic(progress) {
  return 1 - Math.pow(1 - progress, 3);
}

// The upward bobber-pull animation value: 0 resting, 1 fully under.
function smoothTowards(current, target, rate, deltaSeconds) {
  const blend = 1 - Math.exp(-rate * deltaSeconds);
  return current + (target - current) * blend;
}

// Creates the gear. Returns an object with the world `group` to add to the
// scene, plus the methods the scene calls (see the list at the return).
// options: { quality, waterLevel, water } where water is the pond water from
// scene-water.js (splashes, rings and the wave height); without it the gear
// still works, with flat water and no splashes. For another player's gear
// (scene-anglers.js): isSimple leaves the rod's small parts out, and
// reelEndMetres is how far in front of the holder the line is wound in to
// (3 without it).
export function createGear(THREE, options) {
  let settings = options;
  if (settings === undefined || settings === null) {
    settings = {};
  }
  let waterLevel = -0.2;
  if (settings.waterLevel !== undefined) {
    waterLevel = settings.waterLevel;
  }
  let water = null;
  if (settings.water !== undefined && settings.water !== null) {
    water = settings.water;
  }
  let reelEndMetres = 3;
  if (settings.reelEndMetres !== undefined) {
    reelEndMetres = settings.reelEndMetres;
  }
  const group = new THREE.Group();
  group.name = "fishing-gear";
  const state = {
    isReduced: false,
    elapsed: 0,
    chargeTarget: 0,
    chargeValue: 0,
    castTime: -1,
    castDuration: 1,
    driftX: 0,
    driftZ: 0,
    windX: 0,
    windZ: 0,
    castFrom: new THREE.Vector3(),
    castTo: new THREE.Vector3(),
    jerkTime: -1,
    jerkQuality: "normal",
    liftTime: -1,
    bobberVisible: false,
    bobberFlying: false,
    bobberPosition: new THREE.Vector3(0, waterLevel, -9),
    dipTarget: 0,
    dipValue: 0,
    slackTarget: 0.35,
    slackValue: 0.35,
    lineFlash: 0,
    lineVisible: false,
    reelTime: -1,
    reelDuration: 0.7,
    reelFrom: new THREE.Vector3(),
    viewHalfWidth: 0.2,
    viewAspect: 1,
    pixelHeight: 800,
    pixelAtMetre: 0.0015,
    landedCallbackTime: -1,
    nextBobRing: BOB_RING_SECONDS,
    nextWakeRing: 0,
  };
  // Whoever holds the rod: the camera, or another player.
  const holderPosition = new THREE.Vector3();
  const holderQuaternion = new THREE.Quaternion();
  const cameraPosition = new THREE.Vector3();
  const cameraQuaternion = new THREE.Quaternion();
  const lineTangent = new THREE.Vector3();
  const lineToCamera = new THREE.Vector3();
  const lineSide = new THREE.Vector3();
  const tipWorld = new THREE.Vector3();
  const scratch = new THREE.Vector3();

  /* The rod. */

  const rodMount = new THREE.Group();
  const rodPivot = new THREE.Group();
  const rodAxis = new THREE.Group();
  rodAxis.rotation.x = -Math.PI / 2;
  rodAxis.scale.set(1.5, 1, 1.5);
  rodPivot.add(rodAxis);
  rodMount.add(rodPivot);
  group.add(rodMount);
  const sections = buildRod(THREE, rodAxis, settings.isSimple === true);
  const tipAnchor = sections.tipAnchor;

  /* The line: a flat ribbon that always faces the camera. */

  const lineGeometry = new THREE.BufferGeometry();
  const linePositions = new Float32Array(LINE_POINTS * 2 * 3);
  lineGeometry.setAttribute("position", new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
  const lineIndices = [];
  for (let index = 0; index < LINE_POINTS - 1; index += 1) {
    const first = index * 2;
    lineIndices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  lineGeometry.setIndex(lineIndices);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: "#e9eef0", transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
  const lineMesh = new THREE.Mesh(lineGeometry, lineMaterial);
  lineMesh.frustumCulled = false;
  lineMesh.visible = false;
  lineMesh.renderOrder = 4;
  group.add(lineMesh);
  const lineBaseColour = new THREE.Color("#e9eef0");
  const lineFlashColour = new THREE.Color("#fff3a6");

  /* The bobber: red top, white bottom, a small glowing tip. */

  const bobber = new THREE.Group();
  const bobberTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#d8281e", roughness: 0.4 }),
  );
  const bobberBottom = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#f3f3ee", roughness: 0.4 }),
  );
  const bobberStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.016, 0.2, 6),
    new THREE.MeshStandardMaterial({ color: "#f3f3ee", roughness: 0.5 }),
  );
  bobberStick.position.y = 0.2;
  const bobberTipMaterial = new THREE.MeshBasicMaterial({ color: "#ffb347" });
  const bobberTip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), bobberTipMaterial);
  bobberTip.position.y = 0.31;
  bobber.add(bobberTop, bobberBottom, bobberStick, bobberTip);
  // A touch bigger than life, so the float still stands out on bright water.
  bobber.scale.setScalar(1.35);
  bobber.visible = false;
  group.add(bobber);

  /* The water: rings, splashes and the wave height. */

  // Starts a ring on the water at `position` (x and z are used). `kind` is
  // a strength number, a name from scene-water.js's RIPPLE_KINDS, or
  // { strength, size }.
  function addRipple(position, kind) {
    if (water !== null) {
      water.ripple(position, kind);
    }
  }

  // Throws a splash at `position`: `kind` names one of scene-water.js's
  // SPLASH_KINDS, and `extra` may name the moment ({ eventName, isPerfect,
  // sizeScale }) so the sound layer hears it.
  function addSplash(position, kind, extra) {
    if (water !== null) {
      water.splash(position, kind, extra);
    }
  }

  // The water's height at (x, z) right now, waves and all.
  function waterHeightAt(pointX, pointZ) {
    if (water === null) {
      return waterLevel;
    }
    return water.heightAt(pointX, pointZ);
  }

  /* Views and layout. */

  // Tells the gear what the camera sees, so the rod sits at the lower right
  // of the screen on both a phone and a wide window.
  function setView(view) {
    state.viewAspect = view.aspect;
    const halfHeight = Math.tan((view.fovDegrees * Math.PI) / 360);
    state.viewHalfWidth = halfHeight * view.aspect;
    state.pixelHeight = view.pixelHeight;
    // How tall one device pixel is a metre from the camera.
    state.pixelAtMetre = (2 * halfHeight) / Math.max(1, view.pixelHeight);
    layoutRod();
  }

  // Puts the rod handle low and to the right and points the tip a little inward.
  function layoutRod() {
    const handleDepth = 0.55;
    const handleX = state.viewHalfWidth * handleDepth * 0.72;
    rodPivot.position.set(handleX, -0.5, -handleDepth);
    const tipDepth = 1.9;
    const tipX = state.viewHalfWidth * tipDepth * 0.42;
    const sideways = (tipX - handleX) / ROD_LENGTH;
    rodPivot.userData.baseYaw = -Math.asin(clamp(sideways, -0.8, 0.8));
  }
  layoutRod();

  /* Per-frame animation. */

  // The rod's pitch for this moment: rest, drawn back, whipped, jerked.
  function rodPitchNow() {
    let pitch = 0.4;
    pitch = pitch + state.chargeValue * 0.5;
    if (state.castTime >= 0) {
      const flick = state.castTime;
      if (flick < 0.14) {
        pitch = pitch - 0.62 * Math.pow(flick / 0.14, 2);
      } else {
        const after = flick - 0.14;
        pitch = pitch - 0.62 * Math.exp(-after * 5.5) * Math.cos(after * 13);
      }
    }
    if (state.jerkTime >= 0) {
      const jerk = state.jerkTime;
      pitch = pitch + 0.5 * Math.exp(-jerk * 7) * Math.sin(Math.min(jerk * 22, Math.PI)) + 0.2 * Math.exp(-jerk * 5) * (1 - Math.min(jerk * 8, 1));
    }
    if (state.liftTime >= 0) {
      pitch = pitch + 0.25 * Math.exp(-state.liftTime * 3);
    }
    if (!state.isReduced) {
      pitch = pitch + Math.sin(state.elapsed * 0.9) * 0.012;
    }
    return pitch;
  }

  // How much the rod flexes right now (negative bends the tip down).
  function rodBendNow() {
    let bend = state.chargeValue * 0.55;
    if (state.castTime >= 0) {
      bend = bend - 0.9 * Math.exp(-state.castTime * 6) * Math.cos(state.castTime * 15);
    }
    if (state.jerkTime >= 0) {
      bend = bend - 0.7 * Math.exp(-state.jerkTime * 5) * Math.cos(state.jerkTime * 18);
    }
    if (state.lineFlash > 0) {
      bend = bend - 0.28 * state.lineFlash;
    }
    if (state.liftTime >= 0) {
      bend = bend - 0.5 * Math.exp(-state.liftTime * 2.5);
    }
    return bend;
  }

  // Moves the bobber, line and its rings forward by `deltaSeconds`
  // and follows `holder` with the rod. The holder is the camera, unless the
  // rod is another player's: then `camera` says who is looking.
  function update(deltaSeconds, holder, camera) {
    state.elapsed = state.elapsed + deltaSeconds;
    state.chargeValue = smoothTowards(state.chargeValue, state.chargeTarget, 14, deltaSeconds);
    state.slackValue = smoothTowards(state.slackValue, state.slackTarget, 5, deltaSeconds);
    state.dipValue = smoothTowards(state.dipValue, state.dipTarget, 16, deltaSeconds);
    if (state.lineFlash > 0) {
      state.lineFlash = Math.max(0, state.lineFlash - deltaSeconds * 2.4);
    }
    if (state.castTime >= 0) {
      state.castTime = state.castTime + deltaSeconds;
      advanceCast();
    }
    if (state.jerkTime >= 0) {
      state.jerkTime = state.jerkTime + deltaSeconds;
      if (state.jerkTime > 1.5) {
        state.jerkTime = -1;
      }
    }
    if (state.liftTime >= 0) {
      state.liftTime = state.liftTime + deltaSeconds;
      if (state.liftTime > 2.5) {
        state.liftTime = -1;
      }
    }
    if (state.reelTime >= 0) {
      advanceReel(deltaSeconds);
    }
    advanceBobRings(deltaSeconds);
    holder.updateMatrixWorld(true);
    holder.getWorldPosition(holderPosition);
    holder.getWorldQuaternion(holderQuaternion);
    let viewer = holder;
    if (camera !== undefined) {
      viewer = camera;
    }
    viewer.getWorldPosition(cameraPosition);
    viewer.getWorldQuaternion(cameraQuaternion);
    rodMount.position.copy(holderPosition);
    rodMount.quaternion.copy(holderQuaternion);
    rodPivot.rotation.set(rodPitchNow(), rodPivot.userData.baseYaw, 0, "YXZ");
    const bend = rodBendNow();
    for (const section of sections.joints) {
      section.rotation.x = bend / ROD_SECTIONS;
    }
    rodMount.updateMatrixWorld(true);
    tipAnchor.getWorldPosition(tipWorld);
    placeBobber();
    updateLine();
  }

  // Moves the bobber along its flight, then drops it onto the water.
  function advanceCast() {
    const flightSeconds = (state.castDuration * CAST_FLIGHT_FRACTION);
    if (state.bobberFlying && state.castTime >= 0.1) {
      state.bobberVisible = true;
    }
    if (state.bobberFlying) {
      const progress = clamp((state.castTime - 0.12) / (flightSeconds - 0.12), 0, 1);
      const eased = progress;
      state.bobberPosition.lerpVectors(state.castFrom, state.castTo, eased);
      const blown = progress * progress - progress;
      state.bobberPosition.x = state.bobberPosition.x + state.driftX * blown;
      state.bobberPosition.z = state.bobberPosition.z + state.driftZ * blown;
      const arc = Math.sin(progress * Math.PI) * 2.4;
      state.bobberPosition.y = lerp(state.castFrom.y, state.castTo.y, eased) + arc;
      if (progress >= 1) {
        landBobber();
      }
    }
    if (state.castTime >= state.castDuration) {
      state.castTime = -1;
    }
  }

  // The bobber has reached the water: it plunges and pops back up inside a
  // tiny crown of water, and a ring spreads. `isQuiet` (the tab was hidden)
  // leaves just the ring, with no splash and no sound.
  function landBobber(isQuiet) {
    state.bobberFlying = false;
    // A very slow device can land it before a frame has shown it at all.
    state.bobberVisible = true;
    state.bobberPosition.copy(state.castTo);
    state.bobberPosition.y = waterHeightAt(state.castTo.x, state.castTo.z);
    state.slackTarget = 0.3;
    state.nextBobRing = BOB_RING_SECONDS + Math.random() * BOB_RING_SPREAD;
    if (isQuiet === true) {
      addRipple(state.bobberPosition, { strength: 1, size: 0.8 });
    } else {
      addSplash(state.bobberPosition, "lure", { eventName: "lure-lands" });
      if (!state.isReduced) {
        state.dipValue = 0.55;
      }
    }
    state.landedCallbackTime = state.elapsed;
  }

  // While the bobber rests on the water, a faint ring now and then as it
  // dips on the swell; while it is wound in, a wake of faint rings.
  function advanceBobRings(deltaSeconds) {
    if (!state.bobberVisible || state.bobberFlying || state.isReduced) {
      return;
    }
    if (state.reelTime >= 0) {
      state.nextWakeRing = state.nextWakeRing - deltaSeconds;
      if (state.nextWakeRing <= 0) {
        state.nextWakeRing = WAKE_RING_SECONDS;
        addRipple(state.bobberPosition, "wake");
      }
      return;
    }
    if (state.dipTarget > 0 || state.castTime >= 0) {
      return;
    }
    state.nextBobRing = state.nextBobRing - deltaSeconds;
    if (state.nextBobRing > 0) {
      return;
    }
    state.nextBobRing = BOB_RING_SECONDS + Math.random() * BOB_RING_SPREAD;
    addRipple(state.bobberPosition, "bobber-bob");
    if (water !== null) {
      water.emitEvent("bobber-bob", state.bobberPosition, { strength: 0.15, size: 0.05 });
    }
  }

  // Winds the bobber in toward the player over the water.
  function advanceReel(deltaSeconds) {
    state.reelTime = state.reelTime + deltaSeconds;
    const progress = clamp(state.reelTime / state.reelDuration, 0, 1);
    const eased = easeOutCubic(progress);
    const pointX = lerp(state.reelFrom.x, lerp(holderPosition.x, state.reelFrom.x, 0.1), eased);
    const pointZ = lerp(state.reelFrom.z, holderPosition.z - reelEndMetres, eased);
    state.bobberPosition.set(pointX, waterHeightAt(pointX, pointZ), pointZ);
    if (progress >= 1) {
      state.reelTime = -1;
      state.bobberVisible = false;
      state.lineVisible = false;
    }
  }

  // Positions and animates the bobber mesh from the state.
  function placeBobber() {
    bobber.visible = state.bobberVisible;
    if (!state.bobberVisible) {
      return;
    }
    bobber.position.copy(state.bobberPosition);
    if (!state.bobberFlying) {
      // It rides the waves, with a little bob of its own on top.
      let bob = 0;
      if (!state.isReduced && state.reelTime < 0) {
        bob = Math.sin(state.elapsed * 2.1) * 0.007 + Math.sin(state.elapsed * 3.3 + 1) * 0.004;
      }
      const surface = waterHeightAt(state.bobberPosition.x, state.bobberPosition.z);
      bobber.position.y = surface + 0.03 + bob - state.dipValue * 0.19;
      bobber.rotation.z = Math.sin(state.elapsed * 1.7) * 0.05 * (1 - state.dipValue);
    } else {
      bobber.rotation.z = state.elapsed * 6;
    }
    bobberTipMaterial.color.setRGB(1, 0.66 + state.lineFlash * 0.3, 0.28 + state.lineFlash * 0.4);
  }

  // Rebuilds the line ribbon from the rod tip to the bobber, with some sag.
  // The ribbon is widened across the line as the camera sees it (square to
  // both the line and the way to the camera), so it keeps its width however
  // the line lies on screen.
  function updateLine() {
    const isShown = state.lineVisible && state.bobberVisible;
    lineMesh.visible = isShown;
    if (!isShown) {
      return;
    }
    let sag = state.slackValue;
    // The wind blows the line out sideways, most while it is in the air.
    let bow = LINE_BOW * (0.35 + sag);
    if (state.bobberFlying) {
      sag = 0.08;
      bow = LINE_BOW;
    }
    const bowX = state.windX * bow;
    const bowZ = state.windZ * bow;
    const endX = bobber.position.x;
    const endY = bobber.position.y + 0.32 - state.dipValue * 0.12;
    const endZ = bobber.position.z;
    for (let index = 0; index < LINE_POINTS; index += 1) {
      const fraction = index / (LINE_POINTS - 1);
      const belly = 4 * fraction * (1 - fraction);
      const pointX = lerp(tipWorld.x, endX, fraction) + belly * bowX;
      const pointZ = lerp(tipWorld.z, endZ, fraction) + belly * bowZ;
      const droop = 4 * fraction * (1 - fraction) * sag * 2.2;
      const pointY = lerp(tipWorld.y, endY, fraction) - droop;
      // Never thinner than about 1.5 device pixels, or (with no
      // antialiasing on the low tier) the line breaks up into dots.
      const distance = Math.hypot(pointX - cameraPosition.x, pointY - cameraPosition.y, pointZ - cameraPosition.z);
      const width = Math.max(lerp(0.014, 0.01, fraction) * 0.5, distance * state.pixelAtMetre * 0.75);
      // The line's direction here: the straight run plus the sag's slope.
      const bellySlope = 4 * (1 - 2 * fraction);
      const droopSlope = bellySlope * sag * 2.2;
      lineTangent.set(endX - tipWorld.x + bellySlope * bowX, endY - tipWorld.y - droopSlope, endZ - tipWorld.z + bellySlope * bowZ);
      lineToCamera.set(cameraPosition.x - pointX, cameraPosition.y - pointY, cameraPosition.z - pointZ);
      lineSide.crossVectors(lineTangent, lineToCamera);
      if (lineSide.lengthSq() < 1e-10) {
        lineSide.set(1, 0, 0).applyQuaternion(cameraQuaternion);
      }
      lineSide.normalize().multiplyScalar(width);
      const base = index * 6;
      linePositions[base] = pointX - lineSide.x;
      linePositions[base + 1] = pointY - lineSide.y;
      linePositions[base + 2] = pointZ - lineSide.z;
      linePositions[base + 3] = pointX + lineSide.x;
      linePositions[base + 4] = pointY + lineSide.y;
      linePositions[base + 5] = pointZ + lineSide.z;
    }
    lineGeometry.getAttribute("position").needsUpdate = true;
    lineMaterial.color.copy(lineBaseColour).lerp(lineFlashColour, state.lineFlash);
    lineMaterial.opacity = 0.75 + state.lineFlash * 0.25;
  }

  /* Actions the scene calls. */

  // Jumps every running animation to its end state (used when the tab was hidden).
  function settle() {
    state.castTime = -1;
    state.jerkTime = -1;
    state.liftTime = -1;
    state.lineFlash = 0;
    state.chargeValue = state.chargeTarget;
    if (state.bobberFlying) {
      landBobber(true);
    }
    if (state.reelTime >= 0) {
      state.reelTime = -1;
      state.bobberVisible = false;
      state.lineVisible = false;
    }
    state.dipValue = state.dipTarget;
    state.slackValue = state.slackTarget;
  }

  return {
    group,
    rod: rodMount,
    // Draws the rod back: `progress` runs 0 to 1 while the player holds the button.
    setCharge(progress) {
      state.chargeTarget = clamp(progress, 0, 1);
    },
    // Lands the bobber now if it is still in the air (the cast's time is up).
    finishCast() {
      if (state.bobberFlying) {
        landBobber();
      }
    },
    // Whips the rod and sends the bobber to `target` over `milliseconds`.
    // `drift` ({ x, z }, metres) is the part of the way the wind carries it:
    // it sets off for where it was aimed and is blown round to the target.
    playCast(target, milliseconds, drift) {
      state.driftX = drift.x;
      state.driftZ = drift.z;
      state.chargeTarget = 0;
      state.castDuration = milliseconds / 1000;
      state.dipTarget = 0;
      state.dipValue = 0;
      state.reelTime = -1;
      state.lineVisible = true;
      state.castTo.copy(target);
      state.castTo.y = waterLevel;
      if (state.isReduced) {
        state.castTime = -1;
        state.bobberVisible = true;
        state.bobberFlying = false;
        state.bobberPosition.copy(state.castTo);
        state.slackTarget = 0.3;
        addSplash(state.bobberPosition, "lure", { eventName: "lure-lands" });
        return;
      }
      state.castTime = 0;
      state.bobberVisible = false;
      state.bobberFlying = true;
      rodMount.updateMatrixWorld(true);
      tipAnchor.getWorldPosition(state.castFrom);
      state.bobberPosition.copy(state.castFrom);
      state.slackTarget = 0.1;
    },
    // The wind now, as { x, z } from 0 (still) to 1 (the strongest): the line
    // bellies out the way it blows.
    setWind(wind) {
      state.windX = wind.x;
      state.windZ = wind.z;
    },
    // Puts the bobber straight onto the water at `position` and shows the line.
    setBobber(position) {
      state.bobberPosition.set(position.x, waterLevel, position.z);
      state.bobberVisible = true;
      state.bobberFlying = false;
      state.lineVisible = true;
      state.reelTime = -1;
    },
    // Copies where the bobber is now into `target` and returns it.
    getBobberPosition(target) {
      target.copy(state.bobberPosition);
      return target;
    },
    // Pulls the bobber under and brightens the line once.
    dipBobber() {
      state.dipTarget = 1;
      state.lineFlash = 1;
      state.slackTarget = 0.03;
      addSplash(state.bobberPosition, "bite", { eventName: "bite" });
    },
    // Lets the bobber bob back up (a small ring as it pops up) and the line go slack.
    raiseBobber() {
      state.dipTarget = 0;
      state.slackTarget = 0.5;
      state.lineFlash = 0;
      if (state.bobberVisible) {
        addRipple(state.bobberPosition, "raise");
      }
    },
    // Jerks the rod up. A "perfect" hook adds a brighter, golden splash.
    jerk(hookQuality) {
      state.jerkTime = 0;
      state.jerkQuality = hookQuality;
      state.lineFlash = 0;
      if (hookQuality === "perfect") {
        addSplash(state.bobberPosition, "hook-perfect", { eventName: "hooked", isPerfect: true });
      } else {
        addSplash(state.bobberPosition, "hook", { eventName: "hooked" });
      }
    },
    // A fish leaving the water: a big crown, drops and rings, and the rod
    // bends. `sizeScale` is the fish's length in metres (about 0.3 to 1.2).
    bigSplash(position, sizeScale) {
      let scale = 1;
      if (typeof sizeScale === "number") {
        scale = sizeScale;
      }
      addSplash(position, "fish", { eventName: "fish-leaves-water", sizeScale: scale });
      state.liftTime = 0;
    },
    addRipple,
    addSplash,
    // Winds the bobber and line in quietly over `milliseconds`.
    reelIn(milliseconds) {
      if (!state.bobberVisible) {
        return;
      }
      state.dipTarget = 0;
      state.reelFrom.copy(state.bobberPosition);
      state.reelDuration = milliseconds / 1000;
      state.slackTarget = 0.2;
      if (state.isReduced) {
        state.reelTime = -1;
        state.bobberVisible = false;
        state.lineVisible = false;
        return;
      }
      state.reelTime = 0;
    },
    // Hides the bobber and line at once.
    hideBobber() {
      state.bobberVisible = false;
      state.lineVisible = false;
      state.bobberFlying = false;
      state.reelTime = -1;
      state.castTime = -1;
      state.dipTarget = 0;
      state.dipValue = 0;
    },
    // True while the bobber is out (flying or on the water).
    isBobberVisible() {
      return state.bobberVisible;
    },
    settle,
    setView,
    update,
    // Turns reduced motion on or off; on, everything moving settles at once.
    setReducedMotion(flag) {
      state.isReduced = flag;
      if (flag) {
        settle();
      }
    },
    // Seconds of gear time so far.
    getElapsed() {
      return state.elapsed;
    },
    // Where the rod tip is in the world, for the scene's use.
    getTipPosition(target) {
      target.copy(tipWorld);
      return target;
    },
    // Frees the rod, line and bobber (the water frees its own splashes).
    dispose() {
      disposeObjectTree(group);
    },
  };
}

// Builds the rod blank (four bending sections), grip, reel and guides under
// `rodAxis`, which points along +y. isSimple leaves out what can't be seen
// from a few metres off. Returns { joints, tipAnchor }.
function buildRod(THREE, rodAxis, isSimple) {
  const blankMaterial = new THREE.MeshStandardMaterial({ color: "#2c3338", roughness: 0.45, metalness: 0.2 });
  const wrapMaterial = new THREE.MeshStandardMaterial({ color: "#b3261e", roughness: 0.5 });
  const gripMaterial = new THREE.MeshStandardMaterial({ color: "#b88a5a", roughness: 0.85 });
  const metalMaterial = new THREE.MeshStandardMaterial({ color: "#c9d0d4", roughness: 0.3, metalness: 0.7 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.32, 10), gripMaterial);
  grip.position.y = -0.16;
  rodAxis.add(grip);
  const reelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 14), metalMaterial);
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(0.04, 0.08, 0);
  rodAxis.add(reelBody);
  if (!isSimple) {
    addSmallParts();
  }

  // The end of the grip and the reel's handle.
  function addSmallParts() {
    const butt = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), blankMaterial);
    butt.position.y = -0.32;
    rodAxis.add(butt);
    const reelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), metalMaterial);
    reelHandle.position.set(0.075, 0.08, 0.03);
    reelHandle.rotation.x = Math.PI / 2;
    rodAxis.add(reelHandle);
    const reelKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), gripMaterial);
    reelKnob.position.set(0.075, 0.08, 0.065);
    rodAxis.add(reelKnob);
  }
  const joints = [];
  const sectionLength = ROD_LENGTH / ROD_SECTIONS;
  let parent = rodAxis;
  const radii = [0.0135, 0.0105, 0.0075, 0.0048, 0.0028];
  for (let index = 0; index < ROD_SECTIONS; index += 1) {
    const joint = new THREE.Group();
    joint.position.y = 0;
    if (index > 0) {
      joint.position.y = sectionLength;
    }
    parent.add(joint);
    const geometry = new THREE.CylinderGeometry(radii[index + 1], radii[index], sectionLength, 8);
    geometry.translate(0, sectionLength * 0.5, 0);
    joint.add(new THREE.Mesh(geometry, blankMaterial));
    joints.push(joint);
    parent = joint;
    if (isSimple) {
      continue;
    }
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(radii[index] * 0.97, radii[index] * 1.12, 0.03, 8), wrapMaterial);
    wrap.position.y = 0.015;
    joint.add(wrap);
    const guide = new THREE.Mesh(new THREE.TorusGeometry(0.012 - index * 0.002, 0.0016, 5, 10), metalMaterial);
    guide.position.set(0, sectionLength * 0.7, 0.012 + radii[index + 1]);
    guide.rotation.y = Math.PI / 2;
    joint.add(guide);
  }
  const tipAnchor = new THREE.Group();
  tipAnchor.position.y = sectionLength;
  parent.add(tipAnchor);
  const tipRing = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 5), metalMaterial);
  tipAnchor.add(tipRing);
  return { joints, tipAnchor };
}
