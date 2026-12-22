// The Oracles ring: the seven oracles of the Vault of Glass, drawn with
// Three.js on a transparent canvas over a CSS backdrop (css/oracles.css).
// When WebGL 2 or the Three.js file is not available, a plain CSS "still view"
// with seven glowing orbs in the same layout takes its place and answers to
// the same calls, so the game screen (js/play/oracles.js) never has to care.
//
// Both views are decoration for the eyes: the canvas is aria-hidden, and every
// action also has a button in the game's control panel. Clicking or tapping an
// oracle here is only an extra way to shoot it.
//
// This build of Three.js (vendor/three/three.site.r187b.min.js) holds only a
// list of classes (see vendor/three/README.md). It has no Raycaster, so
// picking is done by projecting each oracle onto the screen and taking the
// nearest one to the pointer.
//
//   const scene = await createOracleScene(container, { reducedMotion, onPick });
//   scene.setWave(spots)       a new wave: every oracle dim again, shards gone
//   scene.flash(spot)          one flash, as in the song (the tone is played by the caller)
//   scene.showActive(spots)    the oracles still standing glow steadily; shot ones stay gone
//   scene.shatter(spot)        a shot oracle bursts into shards
//   scene.fail()               one red wash, then everything dims
//   scene.clear()              a calm bright pulse for a cleared wave
//   scene.setReducedMotion(flag), scene.resize(), scene.pause(), scene.resume(),
//   scene.dispose(), scene.isWebGl()
// onPick(spotIndex) is called for every press on an oracle (spot index 0 to 6,
// the order of SPOTS); the game screen decides whether the shot counts.

import { SPOTS } from "../games/oracles.js";

// The vendored Three.js build, the one every 3D scene on the site shares
// (Destinillion, Verity and Fishing load the same file).
const THREE_URL = "/vendor/three/three.site.r187b.min.js";

// Where each oracle stands, in world units, in SPOTS order (L1 L2 L3 M R1 R2 R3).
const SPOT_POSITIONS = [
  [-3.2, 0, 1.6],
  [-3.7, 0, -1.4],
  [-3.1, 0, -4.4],
  [0, 0, 2.3],
  [3.2, 0, 1.6],
  [3.7, 0, -1.4],
  [3.1, 0, -4.4],
];

// How the camera looks at the ring.
const CAMERA_POSITION = [0, 3.4, 9.5];
const CAMERA_TARGET = [0, 0.8, -1.5];
// The vertical view angle on a wide screen, and the tangent of the half
// angle the width must always cover so narrow phones still see all seven.
const BASE_VERTICAL_FOV = 36;
const NEEDED_HALF_WIDTH_TANGENT = 0.58;

// A flash: it rises for 120 ms, holds, then falls for 400 ms (600 ms in all).
const FLASH_RISE_MILLISECONDS = 120;
const FLASH_HOLD_MILLISECONDS = 80;
const FLASH_FALL_MILLISECONDS = 400;
// With reduced motion a flash is a plain 150 ms fade each way.
const REDUCED_FADE_MILLISECONDS = 150;
const REDUCED_FLASH_MILLISECONDS = 600;
// A shot oracle bursts for this long.
const SHATTER_MILLISECONDS = 450;
const SHARD_COUNT = 10;
// The red wash after a mistake, and the calm pulse after a cleared wave.
const FAIL_MILLISECONDS = 700;
const CLEAR_MILLISECONDS = 800;
// How high above its floor marker an oracle floats, and how high a press is
// matched to it: just under the ball of light, so a press on the ball or on
// the flare under it both count.
const ORACLE_HEIGHT = 1.15;
const PICK_HEIGHT = 1.0;
// How long a lost WebGL context may take to come back before the still view takes over.
const CONTEXT_RESTORE_MILLISECONDS = 3000;

// Brightness (0 to 1) of an oracle that is waiting, and of one that is live.
const DIM_BRIGHTNESS = 0.2;
const LIVE_BRIGHTNESS = 0.62;

// The colours of the light: dull teal when dim, near white with a touch of
// cyan when bright (like the oracles in the raid), red when it goes wrong.
const COLOR_DIM = 0x1a5d6b;
const COLOR_BRIGHT = 0xbdf3ff;
const COLOR_WHITE = 0xffffff;
const COLOR_FAIL = 0xff3b3b;

// Whether the browser can make a WebGL 2 context. The test context is given
// back at once so it does not use up one of the page's few contexts.
function canUseWebGl2() {
  try {
    const testCanvas = document.createElement("canvas");
    const context = testCanvas.getContext("webgl2");
    if (context === null) {
      return false;
    }
    const loseExtension = context.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
    return true;
  } catch (error) {
    return false;
  }
}

// The files this scene needs for offline play: only Three.js (the pictures
// and sounds are in the service worker's own list).
export function offlineFiles() {
  return [THREE_URL];
}

// Gives the brightness (0 to 1) of a flash that started `age` milliseconds
// ago, or 0 once it is over. Reduced motion uses a plain fade in and out.
function flashBrightness(age, isReduced) {
  if (age < 0) {
    return 0;
  }
  if (isReduced) {
    if (age >= REDUCED_FLASH_MILLISECONDS) {
      return 0;
    }
    if (age < REDUCED_FADE_MILLISECONDS) {
      return age / REDUCED_FADE_MILLISECONDS;
    }
    if (age > REDUCED_FLASH_MILLISECONDS - REDUCED_FADE_MILLISECONDS) {
      return (REDUCED_FLASH_MILLISECONDS - age) / REDUCED_FADE_MILLISECONDS;
    }
    return 1;
  }
  if (age < FLASH_RISE_MILLISECONDS) {
    return age / FLASH_RISE_MILLISECONDS;
  }
  if (age < FLASH_RISE_MILLISECONDS + FLASH_HOLD_MILLISECONDS) {
    return 1;
  }
  const fallAge = age - FLASH_RISE_MILLISECONDS - FLASH_HOLD_MILLISECONDS;
  if (fallAge >= FLASH_FALL_MILLISECONDS) {
    return 0;
  }
  return 1 - fallAge / FLASH_FALL_MILLISECONDS;
}

// Works out the vertical view angle (degrees) that shows the whole ring for a
// canvas of this shape: the usual angle on wide screens, wider on tall ones.
function verticalFovFor(aspect) {
  const baseTangent = Math.tan((BASE_VERTICAL_FOV * Math.PI) / 360);
  const neededTangent = NEEDED_HALF_WIDTH_TANGENT / aspect;
  let tangent = baseTangent;
  if (neededTangent > tangent) {
    tangent = neededTangent;
  }
  return (Math.atan(tangent) * 360) / Math.PI;
}

// Makes the scene. container is an empty element that has a size (the
// stage). options: reducedMotion (start still), onPick(spotIndex).
// Returns a Promise of the scene object described at the top of this file.
// It never rejects: any failure ends in the still view.
export async function createOracleScene(container, options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  let isReduced = given.reducedMotion === true;
  let pickHandler = given.onPick;
  if (typeof pickHandler !== "function") {
    pickHandler = function ignorePick() {};
  }
  let waveSpots = [];
  let activeSpots = null;
  let isDisposed = false;
  let isPaused = false;
  let active = null;

  // The scene that answers the calls: the WebGL view or the still view.
  // The facade remembers the wave so a swap in mid-game (a lost WebGL
  // context) can bring the new view up to date.
  function swapToStill() {
    if (active === null || isDisposed) {
      return;
    }
    const old = active;
    active = createStillView(container, isReduced, pickHandler);
    old.dispose();
    active.setWave(waveSpots);
    if (activeSpots !== null) {
      active.showActive(activeSpots);
    }
  }

  if (canUseWebGl2()) {
    try {
      const THREE = await import(THREE_URL);
      active = createWebGlView(THREE, container, isReduced, pickHandler, swapToStill);
    } catch (error) {
      console.warn("[oracles] the 3D scene could not start; showing the still view", error);
      for (const leftover of container.querySelectorAll(".or-canvas")) {
        leftover.remove();
      }
      active = null;
    }
  }
  if (active === null) {
    active = createStillView(container, isReduced, pickHandler);
  }

  return {
    setWave(spots) {
      waveSpots = spots.slice();
      activeSpots = null;
      active.setWave(waveSpots);
    },
    flash(spot) {
      active.flash(spot);
    },
    showActive(spots) {
      activeSpots = spots.slice();
      active.showActive(activeSpots);
    },
    shatter(spot) {
      if (activeSpots !== null) {
        activeSpots = activeSpots.filter((other) => {
          return other !== spot;
        });
      }
      active.shatter(spot);
    },
    fail() {
      activeSpots = null;
      active.fail();
    },
    clear() {
      activeSpots = null;
      active.clear();
    },
    setReducedMotion(flag) {
      isReduced = flag === true;
      active.setReducedMotion(isReduced);
    },
    resize() {
      active.resize();
    },
    pause() {
      isPaused = true;
      active.pause();
    },
    resume() {
      isPaused = false;
      active.resume();
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      active.dispose();
    },
    isWebGl() {
      return active.isWebGl();
    },
  };
}

// ---------------------------------------------------------------------------
// The WebGL view
// ---------------------------------------------------------------------------

// Builds the Three.js view. Returns the same calls as the scene object.
// Throws when the renderer cannot be made (the caller then shows the still view).
function createWebGlView(THREE, container, startReduced, pickHandler, requestStill) {
  let isReduced = startReduced;
  let isDisposed = false;
  let isPaused = false;
  let isLoopRunning = false;
  let frameHandle = 0;
  let keepAnimatingUntil = 0;
  let lastFrameTime = 0;
  let contextTimer = 0;
  const disposables = [];

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.className = "or-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(BASE_VERTICAL_FOV, 1.6, 0.1, 60);
  camera.position.set(CAMERA_POSITION[0], CAMERA_POSITION[1], CAMERA_POSITION[2]);
  camera.lookAt(CAMERA_TARGET[0], CAMERA_TARGET[1], CAMERA_TARGET[2]);

  const hemisphereLight = new THREE.HemisphereLight(0x9fe8ff, 0x0a0f12, 2.2);
  scene.add(hemisphereLight);
  const keyLight = new THREE.PointLight(0x66e6ff, 60, 18, 2);
  keyLight.position.set(0, 5, 3);
  scene.add(keyLight);

  // Remembers something to free later and gives it back.
  function track(thing) {
    disposables.push(thing);
    return thing;
  }

  // A soft round glow, used for the halos.
  function makeGlowTexture() {
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = 128;
    glowCanvas.height = 128;
    const drawing = glowCanvas.getContext("2d");
    const gradient = drawing.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.35, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    drawing.fillStyle = gradient;
    drawing.fillRect(0, 0, 128, 128);
    return track(new THREE.CanvasTexture(glowCanvas));
  }

  // A long thin streak of light, bright in the middle and fading to both
  // ends and both sides. Used for the oracle's tall flare and its data lines.
  function makeStreakTexture() {
    const streakCanvas = document.createElement("canvas");
    streakCanvas.width = 32;
    streakCanvas.height = 256;
    const drawing = streakCanvas.getContext("2d");
    const across = drawing.createLinearGradient(0, 0, 32, 0);
    across.addColorStop(0, "rgba(255,255,255,0)");
    across.addColorStop(0.5, "rgba(255,255,255,1)");
    across.addColorStop(1, "rgba(255,255,255,0)");
    drawing.fillStyle = across;
    drawing.fillRect(0, 0, 32, 256);
    drawing.globalCompositeOperation = "destination-in";
    const along = drawing.createLinearGradient(0, 0, 0, 256);
    along.addColorStop(0, "rgba(255,255,255,0)");
    along.addColorStop(0.5, "rgba(255,255,255,1)");
    along.addColorStop(1, "rgba(255,255,255,0)");
    drawing.fillStyle = along;
    drawing.fillRect(0, 0, 32, 256);
    return track(new THREE.CanvasTexture(streakCanvas));
  }

  // A small dark label with the spot's code, for the edge of a floor marker.
  function makeLabelTexture(text) {
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 128;
    labelCanvas.height = 64;
    const drawing = labelCanvas.getContext("2d");
    drawing.fillStyle = "rgba(6, 14, 18, 0.92)";
    drawing.fillRect(4, 8, 120, 48);
    drawing.strokeStyle = "rgba(160, 235, 255, 0.7)";
    drawing.lineWidth = 3;
    drawing.strokeRect(4, 8, 120, 48);
    drawing.fillStyle = "#e6fbff";
    drawing.font = "bold 34px sans-serif";
    drawing.textAlign = "center";
    drawing.textBaseline = "middle";
    drawing.fillText(text, 64, 33);
    return track(new THREE.CanvasTexture(labelCanvas));
  }

  const glowTexture = makeGlowTexture();
  const streakTexture = makeStreakTexture();
  // An oracle, as in the raid: a ball of white light inside a faint glassy
  // shell, with a tall flare and thin lines of light flickering around it.
  const coreGeometry = track(new THREE.SphereGeometry(0.34, 28, 18));
  const shellGeometry = track(new THREE.IcosahedronGeometry(0.52, 1));
  const markerGeometry = track(new THREE.CylinderGeometry(0.62, 0.7, 0.07, 28));
  const baseRingGeometry = track(new THREE.RingGeometry(0.5, 0.58, 40));
  const shardGeometry = track(new THREE.IcosahedronGeometry(0.13, 0));
  const markerMaterial = track(new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.8, metalness: 0.2 }));

  // The floor: a faint glowing ring around the oracles.
  const floorGeometry = track(new THREE.RingGeometry(5.4, 5.55, 80));
  const floorMaterial = track(new THREE.MeshBasicMaterial({ color: COLOR_DIM, transparent: true, opacity: 0.35 }));
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, -1.2);
  scene.add(floor);

  const colorDim = new THREE.Color(COLOR_DIM);
  const colorBright = new THREE.Color(COLOR_BRIGHT);
  const colorFail = new THREE.Color(COLOR_FAIL);
  const colorWhite = new THREE.Color(COLOR_WHITE);
  const workColor = new THREE.Color();
  const workVector = new THREE.Vector3();

  // Where the thin lines of light stand around an oracle: x and y offsets
  // from its centre, and their height.
  const DATA_LINES = [
    [-0.42, 0.25, 1.1],
    [-0.22, -0.1, 1.5],
    [0.05, 0.35, 0.9],
    [0.24, 0.0, 1.4],
    [0.44, 0.3, 1.0],
    [-0.6, -0.2, 0.7],
  ];

  // One entry per oracle. mode: "dim" (waiting), "lit" (live, can be shot),
  // "absent" (not in this wave), "off" (shot) or "fading" (reduced motion
  // goodbye, 150 ms).
  const oracles = [];
  for (let index = 0; index < SPOTS.length; index += 1) {
    const position = SPOT_POSITIONS[index];
    const group = new THREE.Group();
    group.position.set(position[0], position[1], position[2]);
    scene.add(group);

    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    marker.position.y = 0.035;
    group.add(marker);

    const baseRingMaterial = track(new THREE.MeshBasicMaterial({ color: COLOR_DIM, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    const baseRing = new THREE.Mesh(baseRingGeometry, baseRingMaterial);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.075;
    group.add(baseRing);

    const coreMaterial = track(new THREE.MeshStandardMaterial({ color: 0xeafcff, emissive: COLOR_DIM, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0, transparent: true, opacity: 1 }));
    const core = new THREE.Mesh(coreGeometry, coreMaterial);
    core.position.y = ORACLE_HEIGHT;
    group.add(core);

    const shellMaterial = track(new THREE.MeshBasicMaterial({ color: COLOR_DIM, wireframe: true, transparent: true, opacity: 0.3, depthWrite: false }));
    const shell = new THREE.Mesh(shellGeometry, shellMaterial);
    shell.position.y = ORACLE_HEIGHT;
    group.add(shell);

    const haloMaterial = track(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: COLOR_DIM,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const halo = new THREE.Sprite(haloMaterial);
    halo.position.y = ORACLE_HEIGHT;
    group.add(halo);

    // The tall flare and a short level one across it.
    const flareMaterial = track(new THREE.SpriteMaterial({ map: streakTexture, color: COLOR_DIM, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    const flare = new THREE.Sprite(flareMaterial);
    flare.scale.set(0.42, 2.2, 1);
    flare.position.y = ORACLE_HEIGHT;
    group.add(flare);
    const crossFlareMaterial = track(new THREE.SpriteMaterial({ map: streakTexture, color: COLOR_DIM, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, rotation: Math.PI / 2 }));
    const crossFlare = new THREE.Sprite(crossFlareMaterial);
    crossFlare.scale.set(0.16, 2.4, 1);
    crossFlare.position.y = ORACLE_HEIGHT;
    group.add(crossFlare);

    // The flickering lines of light, which share one material per oracle.
    const lineMaterial = track(new THREE.SpriteMaterial({ map: streakTexture, color: COLOR_DIM, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    const dataLines = [];
    for (const line of DATA_LINES) {
      const sprite = new THREE.Sprite(lineMaterial);
      sprite.scale.set(0.05, line[2], 1);
      sprite.position.set(line[0], ORACLE_HEIGHT + line[1], 0.08);
      group.add(sprite);
      dataLines.push({ sprite: sprite, baseHeight: line[2], baseY: ORACLE_HEIGHT + line[1] });
    }

    // The callout is drawn last and over everything, so a nearer oracle's
    // light never hides it.
    const labelMaterial = track(new THREE.SpriteMaterial({ map: makeLabelTexture(SPOTS[index]), transparent: true, depthWrite: false, depthTest: false }));
    const label = new THREE.Sprite(labelMaterial);
    label.renderOrder = 10;
    label.scale.set(0.8, 0.4, 1);
    label.position.set(0, 0.3, 0.8);
    group.add(label);

    oracles.push({
      index: index,
      group: group,
      core: core,
      coreMaterial: coreMaterial,
      shell: shell,
      shellMaterial: shellMaterial,
      halo: halo,
      haloMaterial: haloMaterial,
      flare: flare,
      flareMaterial: flareMaterial,
      crossFlare: crossFlare,
      crossFlareMaterial: crossFlareMaterial,
      dataLines: dataLines,
      lineMaterial: lineMaterial,
      baseRingMaterial: baseRingMaterial,
      mode: "dim",
      wasInWave: false,
      modeStartedAt: 0,
      flashStartedAt: -100000,
      brightness: DIM_BRIGHTNESS,
    });
  }

  // Flying pieces of shot oracles: { mesh, material, velocity, startedAt }.
  let shards = [];
  let failStartedAt = -100000;
  let clearStartedAt = -100000;

  // Asks for animation frames for a while (a still scene with reduced
  // motion draws only while something is changing).
  function wake(extraMilliseconds) {
    keepAnimatingUntil = Math.max(keepAnimatingUntil, performance.now() + extraMilliseconds);
    startLoop();
  }

  // Starts the frame loop if it is not running.
  function startLoop() {
    if (isLoopRunning || isDisposed || isPaused) {
      return;
    }
    isLoopRunning = true;
    lastFrameTime = performance.now();
    frameHandle = requestAnimationFrame(drawFrame);
  }

  // Works out one oracle's look for this moment and puts it on the meshes.
  function paintOracle(oracle, now, seconds) {
    const mode = oracle.mode;
    // A waiting oracle is only seen while it flashes (or in the pulses after
    // a wave): they all appear together when the shooting starts.
    let isVisible = mode === "lit" || mode === "fading";
    const clearAge = now - clearStartedAt;
    const failAge = now - failStartedAt;
    if (mode === "dim") {
      if (flashBrightness(now - oracle.flashStartedAt, isReduced) > 0) {
        isVisible = true;
      }
      if (clearAge >= 0 && clearAge < CLEAR_MILLISECONDS && oracle.wasInWave) {
        isVisible = true;
      }
      if (failAge >= 0 && failAge < FAIL_MILLISECONDS && oracle.wasInWave) {
        isVisible = true;
      }
    }
    oracle.core.visible = isVisible;
    oracle.shell.visible = isVisible;
    oracle.halo.visible = isVisible;
    oracle.flare.visible = isVisible;
    oracle.crossFlare.visible = isVisible;
    for (const line of oracle.dataLines) {
      line.sprite.visible = isVisible;
    }
    oracle.baseRingMaterial.opacity = 0.8;
    if (mode === "absent") {
      oracle.baseRingMaterial.opacity = 0.25;
    }
    if (!isVisible) {
      oracle.baseRingMaterial.color.copy(colorDim);
      return;
    }

    let brightness = DIM_BRIGHTNESS;
    if (mode === "lit") {
      brightness = LIVE_BRIGHTNESS;
      if (!isReduced) {
        brightness = LIVE_BRIGHTNESS + 0.1 * Math.sin(now / 520 + oracle.index);
      }
    }
    brightness = Math.max(brightness, flashBrightness(now - oracle.flashStartedAt, isReduced));
    if (clearAge >= 0 && clearAge < CLEAR_MILLISECONDS) {
      brightness = Math.max(brightness, 0.9 * (1 - clearAge / CLEAR_MILLISECONDS));
    }
    let failAmount = 0;
    if (failAge >= 0 && failAge < FAIL_MILLISECONDS) {
      failAmount = 1 - failAge / FAIL_MILLISECONDS;
      brightness = Math.max(brightness, 0.6 * failAmount);
    }
    let fade = 1;
    if (mode === "fading") {
      fade = 1 - (now - oracle.modeStartedAt) / REDUCED_FADE_MILLISECONDS;
      if (fade <= 0) {
        oracle.mode = "off";
        fade = 0;
      }
    }

    workColor.copy(colorDim).lerp(colorBright, Math.min(1, brightness));
    const flashAmount = flashBrightness(now - oracle.flashStartedAt, isReduced);
    if (flashAmount > 0) {
      workColor.lerp(colorWhite, 0.45 * flashAmount);
    }
    if (failAmount > 0) {
      workColor.lerp(colorFail, failAmount);
    }
    oracle.coreMaterial.emissive.copy(workColor);
    oracle.coreMaterial.emissiveIntensity = 0.6 + 1.2 * brightness;
    oracle.coreMaterial.opacity = fade;
    oracle.shellMaterial.color.copy(workColor);
    oracle.shellMaterial.opacity = (0.04 + 0.12 * brightness) * fade;
    oracle.haloMaterial.color.copy(workColor);
    oracle.haloMaterial.opacity = (0.15 + 0.75 * brightness) * fade;
    oracle.flareMaterial.color.copy(workColor);
    oracle.flareMaterial.opacity = (0.2 + 0.8 * brightness) * fade;
    oracle.crossFlareMaterial.color.copy(workColor);
    oracle.crossFlareMaterial.opacity = (0.1 + 0.6 * brightness) * fade;
    oracle.lineMaterial.color.copy(workColor);
    oracle.lineMaterial.opacity = (0.15 + 0.6 * brightness) * fade;
    oracle.baseRingMaterial.color.copy(workColor);
    let haloSize = 2.4;
    let coreScale = 1;
    let bobHeight = 0;
    let flareHeight = 2.2;
    if (!isReduced) {
      haloSize = 1.9 + 1.8 * brightness;
      coreScale = 1 + 0.12 * brightness;
      bobHeight = 0.08 * Math.sin(now / 900 + oracle.index * 1.7);
      flareHeight = 1.7 + 0.7 * brightness;
      oracle.shell.rotation.y = seconds * 0.35 + oracle.index;
      oracle.shell.rotation.x = seconds * 0.2;
      // The lines of light drift up and down and flicker a little.
      for (let lineIndex = 0; lineIndex < oracle.dataLines.length; lineIndex += 1) {
        const line = oracle.dataLines[lineIndex];
        const drift = Math.sin(seconds * (1.3 + 0.4 * lineIndex) + oracle.index * 2.1 + lineIndex);
        line.sprite.position.y = line.baseY + bobHeight + 0.25 * drift;
        line.sprite.scale.y = line.baseHeight * (0.8 + 0.25 * drift);
      }
    } else {
      for (const line of oracle.dataLines) {
        line.sprite.position.y = line.baseY;
        line.sprite.scale.y = line.baseHeight;
      }
    }
    oracle.halo.scale.set(haloSize, haloSize, 1);
    oracle.flare.scale.set(0.42, flareHeight, 1);
    oracle.core.scale.set(coreScale, coreScale, coreScale);
    oracle.core.position.y = ORACLE_HEIGHT + bobHeight;
    oracle.shell.position.y = ORACLE_HEIGHT + bobHeight;
    oracle.halo.position.y = ORACLE_HEIGHT + bobHeight;
    oracle.flare.position.y = ORACLE_HEIGHT + bobHeight;
    oracle.crossFlare.position.y = ORACLE_HEIGHT + bobHeight;
  }

  // Moves the flying shards and removes the ones that are done.
  function moveShards(now) {
    const remaining = [];
    for (const shard of shards) {
      const age = now - shard.startedAt;
      if (age >= SHATTER_MILLISECONDS) {
        shard.mesh.parent.remove(shard.mesh);
        shard.material.dispose();
        continue;
      }
      const progress = age / SHATTER_MILLISECONDS;
      shard.mesh.position.set(
        shard.origin.x + shard.velocity.x * progress,
        shard.origin.y + shard.velocity.y * progress - 1.2 * progress * progress,
        shard.origin.z + shard.velocity.z * progress,
      );
      shard.mesh.rotation.x = progress * 6;
      shard.mesh.rotation.y = progress * 5;
      shard.material.opacity = 1 - progress;
      const size = 1 - 0.5 * progress;
      shard.mesh.scale.set(size, size, size);
      remaining.push(shard);
    }
    shards = remaining;
  }

  // Draws one frame, and asks for the next when something is still moving.
  function drawFrame() {
    isLoopRunning = false;
    if (isDisposed || isPaused) {
      return;
    }
    const now = performance.now();
    lastFrameTime = now;
    const seconds = now / 1000;
    for (const oracle of oracles) {
      paintOracle(oracle, now, seconds);
    }
    moveShards(now);
    renderer.render(scene, camera);
    if (!isReduced || now < keepAnimatingUntil || shards.length > 0) {
      isLoopRunning = true;
      frameHandle = requestAnimationFrame(drawFrame);
    }
  }

  // Sizes the canvas to its container and picks the view angle for its shape.
  function resize() {
    if (isDisposed) {
      return;
    }
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    camera.aspect = width / height;
    camera.fov = verticalFovFor(camera.aspect);
    camera.updateProjectionMatrix();
    wake(300);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  // Finds the oracle nearest to a press, if one is close enough, and tells the game.
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    camera.updateMatrixWorld();
    const pointerX = event.clientX - rect.left;
    const pointerY = event.clientY - rect.top;
    let reach = rect.height * 0.12;
    if (reach < 30) {
      reach = 30;
    }
    if (reach > 64) {
      reach = 64;
    }
    let nearestIndex = -1;
    let nearestDistance = reach;
    for (const oracle of oracles) {
      workVector.set(oracle.group.position.x, PICK_HEIGHT, oracle.group.position.z);
      workVector.project(camera);
      const screenX = (workVector.x * 0.5 + 0.5) * rect.width;
      const screenY = (-workVector.y * 0.5 + 0.5) * rect.height;
      const distance = Math.hypot(screenX - pointerX, screenY - pointerY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = oracle.index;
      }
    }
    if (nearestIndex >= 0) {
      pickHandler(nearestIndex);
    }
  }
  canvas.addEventListener("pointerdown", onPointerDown);

  // A lost context stops drawing; if it does not come back soon, the still view takes over.
  function onContextLost(event) {
    event.preventDefault();
    isPaused = true;
    window.clearTimeout(contextTimer);
    contextTimer = window.setTimeout(() => {
      requestStill();
    }, CONTEXT_RESTORE_MILLISECONDS);
  }
  // The graphics context is back: stop waiting for the still view, resume drawing and wake the scene.
  function onContextRestored() {
    window.clearTimeout(contextTimer);
    isPaused = false;
    wake(500);
  }
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  // Sets every oracle's mode at once.
  function setAllModes(mode, now) {
    for (const oracle of oracles) {
      oracle.mode = mode;
      oracle.modeStartedAt = now;
    }
  }

  // Removes every shard right away.
  function clearShards() {
    for (const shard of shards) {
      shard.mesh.parent.remove(shard.mesh);
      shard.material.dispose();
    }
    shards = [];
  }

  // Builds every shader now, while all the parts are still visible, so the
  // first flash of a wave doesn't stall the page while the light's shaders
  // are made (on a slow phone that would make the next flash late).
  try {
    renderer.compile(scene, camera);
  } catch (error) {
    // Not every build can compile ahead; the first frames then do it.
  }
  resize();
  wake(500);

  return {
    setWave(spots) {
      clearShards();
      failStartedAt = -100000;
      clearStartedAt = -100000;
      for (const oracle of oracles) {
        oracle.flashStartedAt = -100000;
      }
      setAllModes("dim", performance.now());
      for (const oracle of oracles) {
        oracle.wasInWave = spots.includes(oracle.index);
      }
      wake(300);
    },
    flash(spot) {
      const oracle = oracles[spot];
      if (oracle === undefined) {
        return;
      }
      const now = performance.now();
      oracle.flashStartedAt = now;
      wake(REDUCED_FLASH_MILLISECONDS + 100);
    },
    showActive(spots) {
      const now = performance.now();
      for (const oracle of oracles) {
        if (spots.includes(oracle.index)) {
          oracle.mode = "lit";
          oracle.wasInWave = true;
        } else if (oracle.mode === "lit" || oracle.mode === "dim") {
          oracle.mode = "absent";
        }
        oracle.modeStartedAt = now;
      }
      wake(300);
    },
    shatter(spot) {
      const oracle = oracles[spot];
      if (oracle === undefined) {
        return;
      }
      const now = performance.now();
      if (isReduced) {
        oracle.mode = "fading";
        oracle.modeStartedAt = now;
        wake(REDUCED_FADE_MILLISECONDS + 100);
        return;
      }
      oracle.mode = "off";
      oracle.modeStartedAt = now;
      for (let count = 0; count < SHARD_COUNT; count += 1) {
        const angle = (count / SHARD_COUNT) * Math.PI * 2 + oracle.index;
        const material = new THREE.MeshBasicMaterial({ color: COLOR_BRIGHT, transparent: true, opacity: 1 });
        const mesh = new THREE.Mesh(shardGeometry, material);
        const origin = new THREE.Vector3(oracle.group.position.x, ORACLE_HEIGHT, oracle.group.position.z);
        mesh.position.copy(origin);
        scene.add(mesh);
        shards.push({
          mesh: mesh,
          material: material,
          origin: origin,
          velocity: new THREE.Vector3(Math.cos(angle) * 1.9, 0.8 + (count % 3) * 0.5, Math.sin(angle) * 1.9),
          startedAt: now,
        });
      }
      wake(SHATTER_MILLISECONDS + 100);
    },
    fail() {
      const now = performance.now();
      failStartedAt = now;
      setAllModes("dim", now);
      wake(FAIL_MILLISECONDS + 100);
    },
    clear() {
      const now = performance.now();
      clearStartedAt = now;
      setAllModes("dim", now);
      wake(CLEAR_MILLISECONDS + 100);
    },
    setReducedMotion(flag) {
      isReduced = flag === true;
      wake(500);
    },
    resize: resize,
    pause() {
      isPaused = true;
      if (frameHandle !== 0) {
        cancelAnimationFrame(frameHandle);
      }
      isLoopRunning = false;
    },
    resume() {
      isPaused = false;
      wake(500);
    },
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      window.clearTimeout(contextTimer);
      if (frameHandle !== 0) {
        cancelAnimationFrame(frameHandle);
      }
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      clearShards();
      for (const thing of disposables) {
        thing.dispose();
      }
      disposables.length = 0;
      renderer.renderLists.dispose();
      renderer.dispose();
      // renderer.dispose() keeps the WebGL context alive, and a new game makes a new
      // renderer, so let the context go now (as the Verity scenes do).
      renderer.forceContextLoss();
      canvas.remove();
    },
    isWebGl() {
      return true;
    },
  };
}

// ---------------------------------------------------------------------------
// The still view (no WebGL): seven CSS orbs in the same layout
// ---------------------------------------------------------------------------

// Where an orb sits, as percentages of the stage: x from the ring's x, y from
// its depth (far oracles are higher up, near ones lower down).
function stillPosition(index) {
  const position = SPOT_POSITIONS[index];
  const left = 50 + position[0] * 11.5;
  const top = 60 + position[2] * 7.5;
  return { left: left, top: top };
}

// Builds the still view. Same calls as the scene object. Orbs are plain
// elements: a press on one calls the pick handler, as a press on a 3D oracle does.
function createStillView(container, startReduced, pickHandler) {
  let isReduced = startReduced;
  let isDisposed = false;
  const timers = new Set();
  const root = document.createElement("div");
  root.className = "or-still";
  root.setAttribute("aria-hidden", "true");
  if (isReduced) {
    root.classList.add("is-reduced");
  }
  const orbs = [];
  for (let index = 0; index < SPOTS.length; index += 1) {
    const orb = document.createElement("div");
    orb.className = "or-orb";
    orb.dataset.spot = SPOTS[index];
    const place = stillPosition(index);
    orb.style.left = place.left + "%";
    orb.style.top = place.top + "%";
    const glow = document.createElement("span");
    glow.className = "or-orb-glow";
    const label = document.createElement("span");
    label.className = "or-orb-label";
    label.textContent = SPOTS[index];
    orb.append(glow, label);
    orb.addEventListener("pointerdown", () => {
      pickHandler(index);
    });
    root.append(orb);
    orbs.push(orb);
  }
  container.append(root);

  // Runs a function later and remembers the timer so dispose can stop it.
  function later(milliseconds, action) {
    const handle = window.setTimeout(() => {
      timers.delete(handle);
      action();
    }, milliseconds);
    timers.add(handle);
  }

  // Clears every orb's state classes.
  function resetOrbs(className) {
    for (const orb of orbs) {
      orb.classList.remove("is-flash", "is-lit", "is-off", "is-absent", "is-shatter", "is-clear");
    }
    if (className !== undefined) {
      for (const orb of orbs) {
        orb.classList.add(className);
      }
    }
  }

  return {
    setWave(spots) {
      root.classList.remove("is-fail");
      resetOrbs();
    },
    flash(spot) {
      const orb = orbs[spot];
      if (orb === undefined) {
        return;
      }
      orb.classList.add("is-flash");
      later(REDUCED_FLASH_MILLISECONDS - 200, () => {
        orb.classList.remove("is-flash");
      });
    },
    showActive(spots) {
      for (const orb of orbs) {
        const index = orbs.indexOf(orb);
        orb.classList.remove("is-flash", "is-absent");
        if (spots.includes(index)) {
          orb.classList.add("is-lit");
        } else if (!orb.classList.contains("is-off")) {
          orb.classList.remove("is-lit");
          orb.classList.add("is-absent");
        }
      }
    },
    shatter(spot) {
      const orb = orbs[spot];
      if (orb === undefined) {
        return;
      }
      orb.classList.remove("is-lit", "is-flash");
      orb.classList.add("is-shatter");
      later(SHATTER_MILLISECONDS, () => {
        orb.classList.remove("is-shatter");
        orb.classList.add("is-off");
      });
    },
    fail() {
      resetOrbs();
      root.classList.add("is-fail");
      later(FAIL_MILLISECONDS, () => {
        root.classList.remove("is-fail");
      });
    },
    clear() {
      resetOrbs("is-clear");
      later(CLEAR_MILLISECONDS, () => {
        resetOrbs();
      });
    },
    setReducedMotion(flag) {
      isReduced = flag === true;
      root.classList.toggle("is-reduced", isReduced);
    },
    resize() {},
    pause() {},
    resume() {},
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      for (const handle of timers) {
        window.clearTimeout(handle);
      }
      timers.clear();
      root.remove();
    },
    isWebGl() {
      return false;
    },
  };
}
