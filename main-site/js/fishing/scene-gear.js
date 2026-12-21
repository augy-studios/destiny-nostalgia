// Fishing: the player's gear in the 3D scene: rod, line, bobber, ripples and splashes.
//
// The rod is fixed to the camera (it follows the view, held at the lower
// right). The line, bobber, ripples and droplets live in the world. Nothing
// here decides anything: the session owns the timing, and this file only
// animates to the same numbers. Every animation is a plain function of the
// seconds since it started, so a hidden tab can jump straight to the end
// state with settle().
//
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md).

import { disposeObjectTree } from "./fish-models.js";

const LINE_POINTS = 28;
const DROPLET_COUNT = 110;
const RIPPLE_COUNT = 10;
const CAST_FLIGHT_FRACTION = 0.72;
const ROD_LENGTH = 1.7;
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
export function createGear(THREE, options) {
  let settings = options;
  if (settings === undefined || settings === null) {
    settings = {};
  }
  let waterLevel = -0.2;
  if (settings.waterLevel !== undefined) {
    waterLevel = settings.waterLevel;
  }
  let quality = "medium";
  if (settings.quality !== undefined) {
    quality = settings.quality;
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
    landedCallbackTime: -1,
  };
  const cameraPosition = new THREE.Vector3();
  const cameraQuaternion = new THREE.Quaternion();
  const cameraRight = new THREE.Vector3();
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
  const sections = buildRod(THREE, rodAxis);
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

  /* Droplets (a ring buffer of tiny points). */

  const droplets = buildDroplets(THREE);
  group.add(droplets.points);

  /* Ripples: the water shader draws them from this list. */

  const ripples = [];
  for (let index = 0; index < RIPPLE_COUNT; index += 1) {
    ripples.push({ x: 0, z: 0, age: 99, strength: 0, isStatic: false, startedAt: -99 });
  }
  let nextRipple = 0;

  // Starts a ring on the water at `position` (x and z are used).
  function addRipple(position, strength) {
    const ripple = ripples[nextRipple];
    nextRipple = (nextRipple + 1) % RIPPLE_COUNT;
    ripple.x = position.x;
    ripple.z = position.z;
    ripple.strength = strength;
    ripple.startedAt = state.elapsed;
    ripple.isStatic = state.isReduced;
  }

  // Throws a burst of droplets from `position`. `strength` is about 0.5 (a
  // plop) to 2 (a fish leaving the water).
  function addSplash(position, colour, strength) {
    let splashStrength = strength;
    if (splashStrength === undefined) {
      splashStrength = 1;
    }
    if (state.isReduced) {
      return;
    }
    const count = Math.round(14 * splashStrength + 6);
    droplets.burst(THREE, position, colour, count, splashStrength);
  }

  /* Views and layout. */

  // Tells the gear what the camera sees, so the rod sits at the lower right
  // of the screen on both a phone and a wide window.
  function setView(view) {
    state.viewAspect = view.aspect;
    const halfHeight = Math.tan((view.fovDegrees * Math.PI) / 360);
    state.viewHalfWidth = halfHeight * view.aspect;
    state.pixelHeight = view.pixelHeight;
    droplets.setPixelHeight(view.pixelHeight);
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

  // Moves the bobber, line, ripples and droplets forward by `deltaSeconds`
  // and follows `camera` with the rod.
  function update(deltaSeconds, camera) {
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
    droplets.update(deltaSeconds);
    camera.updateMatrixWorld(true);
    camera.getWorldPosition(cameraPosition);
    camera.getWorldQuaternion(cameraQuaternion);
    rodMount.position.copy(cameraPosition);
    rodMount.quaternion.copy(cameraQuaternion);
    rodPivot.rotation.set(rodPitchNow(), rodPivot.userData.baseYaw, 0, "YXZ");
    const bend = rodBendNow();
    for (const section of sections.joints) {
      section.rotation.x = bend / ROD_SECTIONS;
    }
    rodMount.updateMatrixWorld(true);
    tipAnchor.getWorldPosition(tipWorld);
    placeBobber();
    updateLine(camera);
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

  // The bobber has reached the water: plop, rings, a small splash.
  function landBobber() {
    state.bobberFlying = false;
    state.bobberPosition.copy(state.castTo);
    state.bobberPosition.y = waterLevel;
    state.slackTarget = 0.3;
    addRipple(state.bobberPosition, 1);
    addSplash(state.bobberPosition, "#ffffff", 0.7);
    state.landedCallbackTime = state.elapsed;
  }

  // Winds the bobber in toward the player over the water.
  function advanceReel(deltaSeconds) {
    state.reelTime = state.reelTime + deltaSeconds;
    const progress = clamp(state.reelTime / state.reelDuration, 0, 1);
    const eased = easeOutCubic(progress);
    state.bobberPosition.set(
      lerp(state.reelFrom.x, state.reelFrom.x * 0.1, eased),
      waterLevel,
      lerp(state.reelFrom.z, -2.8, eased),
    );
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
      let bob = 0;
      if (!state.isReduced && state.reelTime < 0) {
        bob = Math.sin(state.elapsed * 2.1) * 0.014 + Math.sin(state.elapsed * 3.3 + 1) * 0.008;
      }
      bobber.position.y = waterLevel + 0.03 + bob - state.dipValue * 0.19;
      bobber.rotation.z = Math.sin(state.elapsed * 1.7) * 0.05 * (1 - state.dipValue);
    } else {
      bobber.rotation.z = state.elapsed * 6;
    }
    bobberTipMaterial.color.setRGB(1, 0.66 + state.lineFlash * 0.3, 0.28 + state.lineFlash * 0.4);
  }

  // Rebuilds the line ribbon from the rod tip to the bobber, with some sag.
  function updateLine(camera) {
    const isShown = state.lineVisible && state.bobberVisible;
    lineMesh.visible = isShown;
    if (!isShown) {
      return;
    }
    cameraRight.set(1, 0, 0).applyQuaternion(cameraQuaternion);
    let sag = state.slackValue;
    if (state.bobberFlying) {
      sag = 0.08;
    }
    const endX = bobber.position.x;
    const endY = bobber.position.y + 0.32 - state.dipValue * 0.12;
    const endZ = bobber.position.z;
    for (let index = 0; index < LINE_POINTS; index += 1) {
      const fraction = index / (LINE_POINTS - 1);
      const pointX = lerp(tipWorld.x, endX, fraction);
      const pointZ = lerp(tipWorld.z, endZ, fraction);
      const droop = 4 * fraction * (1 - fraction) * sag * 2.2;
      const pointY = lerp(tipWorld.y, endY, fraction) - droop;
      const width = lerp(0.014, 0.01, fraction) * 0.5;
      const base = index * 6;
      linePositions[base] = pointX - cameraRight.x * width;
      linePositions[base + 1] = pointY - cameraRight.y * width;
      linePositions[base + 2] = pointZ - cameraRight.z * width;
      linePositions[base + 3] = pointX + cameraRight.x * width;
      linePositions[base + 4] = pointY + cameraRight.y * width;
      linePositions[base + 5] = pointZ + cameraRight.z * width;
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
      landBobber();
    }
    if (state.reelTime >= 0) {
      state.reelTime = -1;
      state.bobberVisible = false;
      state.lineVisible = false;
    }
    state.dipValue = state.dipTarget;
    state.slackValue = state.slackTarget;
    droplets.clear();
  }

  return {
    group,
    rod: rodMount,
    // Draws the rod back: `progress` runs 0 to 1 while the player holds the button.
    setCharge(progress) {
      state.chargeTarget = clamp(progress, 0, 1);
    },
    // Whips the rod and sends the bobber to `target` over `milliseconds`.
    playCast(target, milliseconds) {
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
        addRipple(state.bobberPosition, 1);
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
      addRipple(state.bobberPosition, 0.7);
      addSplash(state.bobberPosition, "#ffffff", 0.45);
    },
    // Lets the bobber bob back up and the line go slack.
    raiseBobber() {
      state.dipTarget = 0;
      state.slackTarget = 0.5;
      state.lineFlash = 0;
    },
    // Jerks the rod up. A "perfect" hook adds a brighter, golden splash.
    jerk(hookQuality) {
      state.jerkTime = 0;
      state.jerkQuality = hookQuality;
      state.lineFlash = 0;
      if (hookQuality === "perfect") {
        addSplash(state.bobberPosition, "#ffe27a", 1.6);
        addRipple(state.bobberPosition, 1.5);
      } else {
        addSplash(state.bobberPosition, "#ffffff", 0.9);
        addRipple(state.bobberPosition, 1);
      }
    },
    // A fish leaving the water: a bigger splash and rings, and the rod bends.
    bigSplash(position, colour) {
      addSplash(position, colour, 2);
      addRipple(position, 1.6);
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
    // The current ripples as plain rows [x, z, age, strength] for the water shader.
    // Moving ripples grow with time; static ones stay a fixed ring and fade.
    getRippleRows(rows) {
      for (let index = 0; index < RIPPLE_COUNT; index += 1) {
        const ripple = ripples[index];
        const realAge = state.elapsed - ripple.startedAt;
        const row = rows[index];
        row.x = ripple.x;
        row.y = ripple.z;
        if (ripple.isStatic) {
          row.z = 0.9;
          row.w = ripple.strength * clamp(1 - realAge / 1.6, 0, 1);
        } else {
          row.z = realAge;
          row.w = ripple.strength;
        }
        if (realAge > 3.2) {
          row.w = 0;
        }
      }
    },
    // Seconds of gear time so far (the clock the ripples use).
    getElapsed() {
      return state.elapsed;
    },
    // Where the rod tip is in the world, for the scene's use.
    getTipPosition(target) {
      target.copy(tipWorld);
      return target;
    },
    rippleCount: RIPPLE_COUNT,
    // Frees the rod, line, bobber and droplets.
    dispose() {
      disposeObjectTree(group);
      droplets.dispose();
    },
  };
}

// Builds the rod blank (four bending sections), grip, reel and guides under
// `rodAxis`, which points along +y. Returns { joints, tipAnchor }.
function buildRod(THREE, rodAxis) {
  const blankMaterial = new THREE.MeshStandardMaterial({ color: "#2c3338", roughness: 0.45, metalness: 0.2 });
  const wrapMaterial = new THREE.MeshStandardMaterial({ color: "#b3261e", roughness: 0.5 });
  const gripMaterial = new THREE.MeshStandardMaterial({ color: "#b88a5a", roughness: 0.85 });
  const metalMaterial = new THREE.MeshStandardMaterial({ color: "#c9d0d4", roughness: 0.3, metalness: 0.7 });
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.32, 10), gripMaterial);
  grip.position.y = -0.16;
  rodAxis.add(grip);
  const butt = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), blankMaterial);
  butt.position.y = -0.32;
  rodAxis.add(butt);
  const reelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 14), metalMaterial);
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(0.04, 0.08, 0);
  rodAxis.add(reelBody);
  const reelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), metalMaterial);
  reelHandle.position.set(0.075, 0.08, 0.03);
  reelHandle.rotation.x = Math.PI / 2;
  rodAxis.add(reelHandle);
  const reelKnob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), gripMaterial);
  reelKnob.position.set(0.075, 0.08, 0.065);
  rodAxis.add(reelKnob);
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
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(radii[index] * 0.97, radii[index] * 1.12, 0.03, 8), wrapMaterial);
    wrap.position.y = 0.015;
    joint.add(wrap);
    const guide = new THREE.Mesh(new THREE.TorusGeometry(0.012 - index * 0.002, 0.0016, 5, 10), metalMaterial);
    guide.position.set(0, sectionLength * 0.7, 0.012 + radii[index + 1]);
    guide.rotation.y = Math.PI / 2;
    joint.add(guide);
    joints.push(joint);
    parent = joint;
  }
  const tipAnchor = new THREE.Group();
  tipAnchor.position.y = sectionLength;
  parent.add(tipAnchor);
  const tipRing = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 5), metalMaterial);
  tipAnchor.add(tipRing);
  return { joints, tipAnchor };
}

// Builds the ring buffer of tiny droplets and the small shader that draws them.
function buildDroplets(THREE) {
  const positions = new Float32Array(DROPLET_COUNT * 3);
  const sizes = new Float32Array(DROPLET_COUNT);
  const alphas = new Float32Array(DROPLET_COUNT);
  const colours = new Float32Array(DROPLET_COUNT * 3);
  const velocities = new Float32Array(DROPLET_COUNT * 3);
  const lives = new Float32Array(DROPLET_COUNT);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("alpha", new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("tint", new THREE.BufferAttribute(colours, 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    uniforms: { pixelScale: { value: 400 } },
    vertexShader: "attribute float size; attribute float alpha; attribute vec3 tint; varying float vAlpha; varying vec3 vTint; uniform float pixelScale; void main() { vAlpha = alpha; vTint = tint; vec4 viewPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(size * pixelScale / max(-viewPosition.z, 0.5), 1.5); gl_Position = projectionMatrix * viewPosition; }",
    fragmentShader: "varying float vAlpha; varying vec3 vTint; void main() { float distanceFromCentre = length(gl_PointCoord - vec2(0.5)); if (distanceFromCentre > 0.5) { discard; } float soft = 1.0 - distanceFromCentre * 2.0; gl_FragColor = vec4(vTint, vAlpha * soft); }",
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  for (let index = 0; index < DROPLET_COUNT; index += 1) {
    positions[index * 3 + 1] = -50;
  }
  let next = 0;
  const tint = new THREE.Color();
  return {
    points,
    // Scales the point size with the screen so droplets look right at any size.
    setPixelHeight(pixelHeight) {
      material.uniforms.pixelScale.value = pixelHeight * 0.35;
    },
    // Throws `count` droplets up and out from `origin`.
    burst(threeLibrary, origin, colour, count, strength) {
      tint.set(colour);
      for (let step = 0; step < count; step += 1) {
        const index = next;
        next = (next + 1) % DROPLET_COUNT;
        const angle = Math.random() * Math.PI * 2;
        const spread = (0.25 + Math.random() * 0.9) * strength;
        positions[index * 3] = origin.x;
        positions[index * 3 + 1] = origin.y + 0.05;
        positions[index * 3 + 2] = origin.z;
        velocities[index * 3] = Math.cos(angle) * spread * 0.9;
        velocities[index * 3 + 1] = (1.4 + Math.random() * 1.6) * (0.6 + strength * 0.4);
        velocities[index * 3 + 2] = Math.sin(angle) * spread * 0.9;
        sizes[index] = 0.05 + Math.random() * 0.05;
        alphas[index] = 0.9;
        colours[index * 3] = tint.r;
        colours[index * 3 + 1] = tint.g;
        colours[index * 3 + 2] = tint.b;
        lives[index] = 0.7 + Math.random() * 0.5;
      }
    },
    // Moves every live droplet by gravity and fades it out.
    update(deltaSeconds) {
      for (let index = 0; index < DROPLET_COUNT; index += 1) {
        if (lives[index] <= 0) {
          continue;
        }
        lives[index] = lives[index] - deltaSeconds;
        velocities[index * 3 + 1] = velocities[index * 3 + 1] - 9 * deltaSeconds;
        positions[index * 3] = positions[index * 3] + velocities[index * 3] * deltaSeconds;
        positions[index * 3 + 1] = positions[index * 3 + 1] + velocities[index * 3 + 1] * deltaSeconds;
        positions[index * 3 + 2] = positions[index * 3 + 2] + velocities[index * 3 + 2] * deltaSeconds;
        alphas[index] = Math.max(0, Math.min(lives[index] * 1.6, 0.9));
        if (lives[index] <= 0) {
          alphas[index] = 0;
          positions[index * 3 + 1] = -50;
        }
      }
      geometry.getAttribute("position").needsUpdate = true;
      geometry.getAttribute("alpha").needsUpdate = true;
      geometry.getAttribute("size").needsUpdate = true;
      geometry.getAttribute("tint").needsUpdate = true;
    },
    // Removes every droplet at once.
    clear() {
      for (let index = 0; index < DROPLET_COUNT; index += 1) {
        lives[index] = 0;
        alphas[index] = 0;
        positions[index * 3 + 1] = -50;
      }
      geometry.getAttribute("position").needsUpdate = true;
      geometry.getAttribute("alpha").needsUpdate = true;
    },
    // Frees the droplet geometry and material.
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
