// Fishing: the 3D pond scene and its controller.
//
// createPondScene(container, options) draws a first-person pond with Three.js
// (loaded on demand, the same vendored build Destinillion uses) and returns a
// controller the screen drives: charge, cast, bite, hook, land a fish, pick it
// up. The scene never decides anything. The session owns all timing, and the
// scene animates to the same TIMINGS numbers, so every Promise settles on its
// own timer even when the tab is hidden, the context is lost or the scene is
// disposed.
//
// If WebGL 2 is missing, Three.js fails to load, or the context is lost for
// good, a plain "still view" takes over: a painted gradient pond, a bobber dot, a
// ring for the bite and a coloured fish glyph. It has the same controller.
//
// Party hooks for later: showDistantSplash() (someone else's catch) and
// setFocusTier() (a shared Focused Fishing meter) already exist.

import { graphicsQuality } from "../graphics-quality.js";
import { TIMINGS } from "./rules.js";
import { hasVexWeather, isUndergroundPond, rarityById } from "./fish-data.js";
import { buildFishModel, disposeObjectTree } from "./fish-models.js";
import { buildPond, WATER_LEVEL } from "./scene-ponds.js";
import { createAnglers } from "./scene-anglers.js";
import { placeX } from "./shore-places.js";
import { createGear } from "./scene-gear.js";
import { createPostProcessing, pondColourFor, supportsPostProcessing } from "./scene-post.js";
import { nearLineAt } from "./scene-shore.js";
import { createWater } from "./scene-water.js";
import { applyWeatherToPond, createSceneWeather } from "./scene-weather.js";
import { createStillWeather } from "./still-weather.js";
import { FLASH_MILLISECONDS } from "./weather.js";

export const THREE_URL = "/vendor/three/three.site.r187b.min.js";

const DEFAULT_IMAGE_BASE = "/images/fishing/";
const CONTEXT_GIVE_UP_MILLISECONDS = 3000;
const PICKUP_MILLISECONDS = 300;
const REEL_MILLISECONDS = 700;
// How far the strongest wind carries a cast (metres), and the most of the
// half picture's width it may land out at, so the bobber stays in view.
const CAST_DRIFT = 2.6;
const CAST_PICTURE_SHARE = 0.8;
// With others at the pond, everybody aims this much closer to straight ahead,
// so fewer lines cross.
const COMPANY_CAST_SHARE = 0.4;
// How fast the player walks along the shore to a new place.
const STROLL_METRES_PER_SECOND = 1.3;
// The speed (metres a second) of the strongest wind, for the water a wave
// throws up at a wall.
const SPRAY_WIND = 5;
const CAMERA_HEIGHT = 1.7;
// How far the camera looks down (radians), unless the pond has its own.
const CAMERA_PITCH = -0.27;
// Sharpness. Each tier caps the device pixels drawn per CSS pixel, and the
// whole canvas is held to about this many device pixels, so a huge desktop
// window isn't drawn at a silly size.
const PIXEL_RATIO_CAPS = { ultra: 3, high: 3, medium: 2.5, low: 2 };
const PIXEL_BUDGETS = { ultra: 8300000, high: 5000000, medium: 3200000, low: 1800000 };
// Ultra draws an ordinary screen this much finer than it is, which smooths thin things.
const ULTRA_LEAST_RATIO = 1.5;
// The next tier down from each.
const LOWER_TIERS = { ultra: "high", high: "medium", medium: "low", low: "low" };
// On a sharp screen (two or more device pixels per CSS pixel) the picture is
// never drawn under this ratio, unless the low tier is still very slow.
const SHARP_SCREEN_RATIO = 2;
const SHARP_SCREEN_LOWEST_RATIO = 1.25;
// How far the render scale falls. Above the low tier it stops at the soft
// floor, and the tier's extras go before the picture gets any blockier. The
// last floor is only for a low tier that is still very slow.
const RENDER_SCALE_SOFT_FLOOR = 0.85;
const RENDER_SCALE_FLOOR = 0.7;
const RENDER_SCALE_LAST_FLOOR = 0.5;
// Adaptive quality: how often the frame times are judged (in real time,
// not frames, so a slow device is judged as quickly as a fast one), the
// frame times that count as slow, and how much longer than the display's own
// shortest frame a frame must be to count as slow at all (a screen held at
// 30 Hz, such as a phone in low-power mode, is not slow).
const QUALITY_CHECK_MILLISECONDS = 1500;
const QUALITY_CHECK_MINIMUM_FRAMES = 6;
const STALL_MILLISECONDS = 250;
const STALLS_THAT_COUNT = 3;
// A pond that has just loaded stutters while the phone gets its pictures and
// shaders ready, so this many checks pass before anything is judged.
const SETTLING_CHECKS = 2;
const SLOW_FRAME_MILLISECONDS = 26;
const TIER_SLOW_FRAME_MILLISECONDS = 30;
const VERY_SLOW_FRAME_MILLISECONDS = 50;
const DISPLAY_FRAME_ALLOWANCE = 1.5;
// The shortest gap seen only tells the display's rate when it is no longer
// than this (a display at 25 Hz or more); when every frame is slower, the
// device itself is slow and the plain limits apply.
const DISPLAY_FRAME_LONGEST = 40;
// The render scale climbs back while the average frame is within this much
// of the display's shortest, or under the fast limit. A raise followed by
// frames longer than the second figure times the display's shortest (or the
// fast limit, whichever is longer) is taken back, and that level isn't
// tried again this visit.
const KEEPING_UP_ALLOWANCE = 1.1;
const RAISE_FAILED_ALLOWANCE = 1.25;
const FAST_FRAME_MILLISECONDS = 18;

// The files a pond needs offline besides its own images (kept by the service worker).
export function offlineFiles() {
  return [THREE_URL];
}

// Returns `value`, or `fallback` when the value is undefined.
function valueOrDefault(value, fallback) {
  if (value === undefined) {
    return fallback;
  }
  return value;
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

// Straight-line mix of two numbers; `blend` 0 is `from`, 1 is `to`.
function lerp(from, to, blend) {
  return from + (to - from) * blend;
}

// The level a slow device came down to while this page is open, so the next visit
// starts there: { chosen, reached }, or null. A new choice in Settings forgets it.
let slowDevice = null;

// The quality to start at: the player's choice, or what this device came down from it.
function startingQuality() {
  const chosen = graphicsQuality();
  if (slowDevice !== null && slowDevice.chosen === chosen) {
    return slowDevice.reached;
  }
  return chosen;
}

// The pixel ratio to draw a `width` by `height` (CSS pixels) canvas at: the
// screen's own, capped by the tier and by its pixel budget (never below 1
// for that), then multiplied by the adaptive render scale. A sharp screen
// keeps at least SHARP_SCREEN_LOWEST_RATIO unless `isBlockyAllowed`.
export function pixelRatioFor(quality, devicePixelRatio, width, height, renderScale, isBlockyAllowed) {
  let ratio = Math.min(devicePixelRatio, PIXEL_RATIO_CAPS[quality]);
  if (quality === "ultra") {
    ratio = Math.max(ratio, ULTRA_LEAST_RATIO);
  }
  const budget = PIXEL_BUDGETS[quality];
  if (width * height * ratio * ratio > budget) {
    ratio = Math.max(Math.min(ratio, 1), Math.sqrt(budget / (width * height)));
  }
  ratio = ratio * renderScale;
  if (devicePixelRatio >= SHARP_SCREEN_RATIO && !isBlockyAllowed) {
    ratio = Math.max(ratio, SHARP_SCREEN_LOWEST_RATIO);
  }
  return ratio;
}

// A fresh record for the adaptive quality decisions of one visit.
export function newAdaptation() {
  return {
    renderScale: 1,
    // The render scale stays under this (a raise to it turned slow).
    scaleCeiling: 2,
    hasJustRaised: false,
    isBlockyAllowed: false,
    slowChecks: 0,
    verySlowChecks: 0,
    settlingChecks: SETTLING_CHECKS,
  };
}

// Judges one batch of frames and updates `adaptation`. `sample` is
// { quality, averageGap, averageWork, shortestFrame }, in milliseconds.
// Answers "downgrade" (drop a quality tier), "resize" (the render scale
// changed) or null (leave things as they are). A gap only counts as slow
// when it is clearly longer than the display's own shortest frame, so a
// screen held at 30 Hz is left alone, unless the work in the frame itself
// (moving and drawing) is that slow.
export function judgeFrames(adaptation, sample) {
  const isDisplayKnown = sample.shortestFrame <= DISPLAY_FRAME_LONGEST;
  let displayFloor = 0;
  if (isDisplayKnown) {
    displayFloor = sample.shortestFrame * DISPLAY_FRAME_ALLOWANCE;
  }
  // Judged on the gap, or on the work alone when that is slower.
  function isSlowerThan(limit) {
    if (sample.averageWork > limit) {
      return true;
    }
    return sample.averageGap > Math.max(limit, displayFloor);
  }
  if (adaptation.settlingChecks > 0) {
    adaptation.settlingChecks = adaptation.settlingChecks - 1;
    return null;
  }
  const hasJustRaised = adaptation.hasJustRaised;
  adaptation.hasJustRaised = false;
  // Very slow twice running: step the quality down at once, wherever the
  // render scale is. With nothing left to drop, let the picture get blockier.
  if (isSlowerThan(VERY_SLOW_FRAME_MILLISECONDS)) {
    adaptation.verySlowChecks = adaptation.verySlowChecks + 1;
    if (adaptation.verySlowChecks >= 2) {
      if (sample.quality !== "low") {
        adaptation.verySlowChecks = 0;
        adaptation.slowChecks = 0;
        return "downgrade";
      }
      if (adaptation.renderScale <= RENDER_SCALE_FLOOR) {
        adaptation.isBlockyAllowed = true;
      }
    }
  } else {
    adaptation.verySlowChecks = 0;
  }
  // The last raise didn't keep up: take it back for good.
  let isRaiseFailed = false;
  if (hasJustRaised) {
    let limit = FAST_FRAME_MILLISECONDS * RAISE_FAILED_ALLOWANCE;
    if (isDisplayKnown) {
      // Never stricter than the fast limit: one odd short gap says little.
      limit = Math.max(limit, sample.shortestFrame * RAISE_FAILED_ALLOWANCE);
    }
    isRaiseFailed = sample.averageGap > limit;
  }
  if (isRaiseFailed) {
    adaptation.scaleCeiling = adaptation.renderScale;
    adaptation.renderScale = roundScale(adaptation.renderScale - 0.05);
    return "resize";
  }
  let floor = RENDER_SCALE_SOFT_FLOOR;
  if (sample.quality === "low") {
    floor = RENDER_SCALE_FLOOR;
    if (adaptation.isBlockyAllowed) {
      floor = RENDER_SCALE_LAST_FLOOR;
    }
  }
  // Still slow at the floor for two checks in a row (three seconds): step
  // the quality down a tier. The tier never goes back up in the same visit,
  // so it can't flip-flop.
  if (sample.quality !== "low" && adaptation.renderScale <= floor && isSlowerThan(TIER_SLOW_FRAME_MILLISECONDS)) {
    adaptation.slowChecks = adaptation.slowChecks + 1;
    if (adaptation.slowChecks >= 2) {
      adaptation.slowChecks = 0;
      return "downgrade";
    }
    return null;
  }
  adaptation.slowChecks = 0;
  if (isSlowerThan(SLOW_FRAME_MILLISECONDS)) {
    if (adaptation.renderScale <= floor) {
      return null;
    }
    adaptation.renderScale = roundScale(Math.max(floor, adaptation.renderScale - 0.1));
    return "resize";
  }
  let isKeepingUp = sample.averageGap < FAST_FRAME_MILLISECONDS;
  if (isDisplayKnown && sample.averageGap <= sample.shortestFrame * KEEPING_UP_ALLOWANCE) {
    isKeepingUp = true;
  }
  const raised = roundScale(Math.min(1, adaptation.renderScale + 0.05));
  if (isKeepingUp && raised > adaptation.renderScale && raised < adaptation.scaleCeiling) {
    adaptation.renderScale = raised;
    adaptation.hasJustRaised = true;
    return "resize";
  }
  return null;
}

// Rounds a render scale to hundredths, so steps don't drift.
function roundScale(scale) {
  return Math.round(scale * 100) / 100;
}

// What this browser's WebGL can do: { hasWebGl2 (Three.js needs it),
// hasPostProcessing (scene-post.js) }. The test context is handed back at once.
function testWebGl() {
  const answer = { hasWebGl2: false, hasPostProcessing: false };
  try {
    const testCanvas = document.createElement("canvas");
    const context = testCanvas.getContext("webgl2");
    if (context === null) {
      return answer;
    }
    answer.hasWebGl2 = true;
    answer.hasPostProcessing = supportsPostProcessing(context);
    const loseExtension = context.getExtension("WEBGL_lose_context");
    if (loseExtension !== null) {
      loseExtension.loseContext();
    }
  } catch (error) {
    console.warn("[fishing] the WebGL test failed", error);
  }
  return answer;
}

// Works out whether motion should be reduced, live: the caller's own flag,
// prefers-reduced-motion, or the site's background setting "off"
// (html[data-motion="off"]).
function watchMotionPreference(explicitFlag) {
  let explicit = explicitFlag;
  const listeners = [];
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastValue = compute();

  // The combined answer.
  function compute() {
    const dataMotion = document.documentElement.getAttribute("data-motion");
    if (explicit || mediaQuery.matches || dataMotion === "off") {
      return true;
    }
    return false;
  }

  // Tells the listeners when the combined answer changes.
  function recheck() {
    const value = compute();
    if (value === lastValue) {
      return;
    }
    lastValue = value;
    for (const listener of listeners) {
      listener(value);
    }
  }

  mediaQuery.addEventListener("change", recheck);
  const observer = new MutationObserver(recheck);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return {
    // True when motion should be reduced right now.
    isReduced() {
      return lastValue;
    },
    // Forces reduced motion on (true) on top of the system and site settings.
    setExplicit(flag) {
      explicit = flag;
      recheck();
    },
    // Adds a listener called with the new value whenever it changes.
    onChange(listener) {
      listeners.push(listener);
    },
    // Stops watching the system and site motion settings.
    dispose() {
      mediaQuery.removeEventListener("change", recheck);
      observer.disconnect();
      listeners.length = 0;
    },
  };
}

// Reads the options with their defaults.
function readOptions(options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  const settings = {};
  settings.pondId = valueOrDefault(given.pondId, "edz");
  settings.reducedMotion = given.reducedMotion === true;
  settings.quality = valueOrDefault(given.quality, null);
  if (settings.quality === null) {
    settings.quality = startingQuality();
  }
  settings.threeUrl = valueOrDefault(given.threeUrl, THREE_URL);
  settings.imageBase = valueOrDefault(given.imageBase, DEFAULT_IMAGE_BASE);
  settings.onViewChange = null;
  if (typeof given.onViewChange === "function") {
    settings.onViewChange = given.onViewChange;
  }
  return settings;
}

// Creates the pond scene inside `container`. Resolves with the controller once
// the first frame is drawn (or the still view is up). See the file comment.
export async function createPondScene(container, options) {
  const settings = readOptions(options);
  const motion = watchMotionPreference(settings.reducedMotion);
  let active = null;
  let isDisposed = false;
  let currentPondId = settings.pondId;
  // Weather: the live weather (weather.js) both views follow, kept so the
  // still view can take it over.
  let currentWeather = null;

  // Swaps the 3D view for the still view (used when the context never comes back).
  function swapToStill() {
    if (isDisposed) {
      return;
    }
    if (active !== null) {
      active.dispose();
    }
    active = createStillView(container, settings, currentPondId);
    active.setWeather(currentWeather);
    if (settings.onViewChange !== null) {
      settings.onViewChange();
    }
  }

  const webGl = testWebGl();
  if (!webGl.hasWebGl2) {
    active = createStillView(container, settings, currentPondId);
  } else {
    try {
      const THREE = await import(settings.threeUrl);
      // A device that starts on the low tier skips the finishing touches.
      settings.hasPostProcessing = webGl.hasPostProcessing && settings.quality !== "low";
      active = await createWebGlView(THREE, container, settings, motion.isReduced(), swapToStill);
    } catch (error) {
      console.warn("[fishing] the 3D scene could not start; showing the still view", error);
      for (const leftover of container.querySelectorAll(".fishing-scene")) {
        leftover.remove();
      }
      active = createStillView(container, settings, currentPondId);
    }
  }
  motion.onChange((isReduced) => {
    if (active !== null) {
      active.setReducedMotion(isReduced);
    }
  });

  // Forwards a call to whichever view is active right now.
  function forward(name) {
    return function forwarded(...parameters) {
      return active[name](...parameters);
    };
  }

  return {
    startCharge: forward("startCharge"),
    cancelCharge: forward("cancelCharge"),
    cast: forward("cast"),
    bite: forward("bite"),
    hook: forward("hook"),
    emptyHook: forward("emptyHook"),
    reelIn: forward("reelIn"),
    landFish: forward("landFish"),
    pickUpFish: forward("pickUpFish"),
    fishScreenPoint: forward("fishScreenPoint"),
    setFocusTier: forward("setFocusTier"),
    showDistantSplash: forward("showDistantSplash"),
    refresh: forward("refresh"),
    getCastTarget: forward("getCastTarget"),
    setPlace: forward("setPlace"),
    setOthers: forward("setOthers"),
    playOther: forward("playOther"),
    resize: forward("resize"),
    capture: forward("capture"),
    pause: forward("pause"),
    resume: forward("resume"),
    setQuality: forward("setQuality"),
    isWebGl: forward("isWebGl"),
    getStats: forward("getStats"),
    // Swaps to another pond in the same renderer; resolves when it is drawn.
    setPond(pondId) {
      currentPondId = pondId;
      return active.setPond(pondId);
    },
    // Turns reduced motion on or off (on top of the system setting).
    setReducedMotion(flag) {
      motion.setExplicit(flag);
      active.setReducedMotion(motion.isReduced());
    },
    // Weather: follows a live weather (weather.js createWeather), or none
    // (null, clear skies): rain, wind and lightning in the 3D view, a light
    // tint, rain and flash in the still view.
    setWeather(weather) {
      currentWeather = weather;
      if (weather === undefined) {
        currentWeather = null;
      }
      active.setWeather(currentWeather);
    },
    // Frees everything: loop, timers, listeners, GPU memory and the canvas.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      motion.dispose();
      active.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Shared bits for both views                                           */
/* ------------------------------------------------------------------ */

// Makes a timer helper that remembers its timers so dispose can cancel them,
// and a Promise helper that always settles (even when disposed early).
function makeTimers() {
  const timers = new Set();
  const settlers = new Set();
  return {
    // Runs `callback` after `milliseconds`.
    start(callback, milliseconds) {
      const handle = setTimeout(() => {
        timers.delete(handle);
        callback();
      }, milliseconds);
      timers.add(handle);
      return handle;
    },
    // Stops one timer started with start().
    stop(handle) {
      clearTimeout(handle);
      timers.delete(handle);
    },
    // A Promise that resolves with `value` after `milliseconds`, or as soon as
    // settleNow() or cancelAll() runs.
    wait(milliseconds, value) {
      return new Promise((resolve) => {
        const entry = { resolve, value };
        settlers.add(entry);
        const handle = setTimeout(() => {
          timers.delete(handle);
          settlers.delete(entry);
          resolve(value);
        }, milliseconds);
        timers.add(handle);
        entry.handle = handle;
      });
    },
    // Resolves every waiting Promise now (and cancels their timers).
    settleNow() {
      for (const entry of settlers) {
        clearTimeout(entry.handle);
        timers.delete(entry.handle);
        entry.resolve(entry.value);
      }
      settlers.clear();
    },
    // Settles every waiting Promise and stops every timer (on dispose).
    cancelAll() {
      this.settleNow();
      for (const handle of timers) {
        clearTimeout(handle);
      }
      timers.clear();
    },
  };
}

// Weather: the seed that wobbles this pond's shore, so the rain knows where
// the water ends, or 0 before there is a pond.
function shoreSeedFor(pond) {
  if (pond && Number.isFinite(pond.shoreSeed)) {
    return pond.shoreSeed;
  }
  return 0;
}

// The size a fish lies at on the bank, from its weight, in metres.
function fishLengthFor(weightKilograms) {
  let weight = weightKilograms;
  if (weight === undefined) {
    weight = 8;
  }
  return 0.55 + (0.6 * weight) / 25;
}

/* ------------------------------------------------------------------ */
/* The 3D view                                                          */
/* ------------------------------------------------------------------ */

// Builds the WebGL view and resolves with its controller once the first
// frame is on screen. If start-up fails part-way, everything it set up is
// taken down again (observer, listeners, timers, GPU memory, and the WebGL
// context itself, since browsers allow only a few) before the error goes on.
async function createWebGlView(THREE, container, settings, startReduced, onGiveUp) {
  const wrapper = document.createElement("div");
  wrapper.className = "fishing-scene fishing-scene-webgl";
  container.appendChild(wrapper);
  const startUpCleanups = [];
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !settings.hasPostProcessing, alpha: false, powerPreference: "high-performance" });
    // A frame is several drawings with post-processing; draw() counts them.
    renderer.info.autoReset = false;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.className = "fishing-canvas";
    wrapper.appendChild(renderer.domElement);
    return await startWebGlView(THREE, container, settings, startReduced, onGiveUp, wrapper, renderer, startUpCleanups);
  } catch (error) {
    for (const cleanup of startUpCleanups.reverse()) {
      try {
        cleanup();
      } catch (cleanupError) {
        console.warn("[fishing] a start-up clean-up failed", cleanupError);
      }
    }
    if (renderer !== null) {
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
    wrapper.remove();
    throw error;
  }
}

// The body of createWebGlView, given its wrapper and renderer. Every
// resource it makes pushes a clean-up onto `startUpCleanups`, which
// createWebGlView runs only when start-up throws.
async function startWebGlView(THREE, container, settings, startReduced, onGiveUp, wrapper, renderer, startUpCleanups) {
  const timers = makeTimers();
  startUpCleanups.push(function cancelTimers() {
    timers.cancelAll();
  });
  const scene = new THREE.Scene();
  startUpCleanups.push(function freeScene() {
    disposeObjectTree(scene);
  });
  // Post-processing (scene-post.js), or null: each material then finishes
  // its own colours, straight to the screen.
  let post = null;
  if (settings.hasPostProcessing) {
    post = createPostProcessing(THREE, renderer, { quality: settings.quality });
    startUpCleanups.push(function freePost() {
      post.dispose();
    });
  }
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
  camera.position.set(0, CAMERA_HEIGHT, 0.2);
  camera.rotation.order = "YXZ";
  camera.rotation.x = CAMERA_PITCH;
  scene.add(camera);
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#444444", 1.2);
  scene.add(hemisphere);
  const sun = new THREE.PointLight("#ffffff", 2, 0, 0);
  scene.add(sun);
  // The water: waves, splashes and rings (scene-water.js). It stays across
  // pond changes; each pond hands it its own look.
  const water = createWater(THREE, scene, { pondId: settings.pondId, quality: settings.quality, camera, waterLevel: WATER_LEVEL });
  startUpCleanups.push(function freeWater() {
    water.dispose();
  });
  water.setReducedMotion(startReduced);
  const gear = createGear(THREE, { quality: settings.quality, waterLevel: WATER_LEVEL, water });
  startUpCleanups.push(function freeGear() {
    gear.dispose();
  });
  scene.add(gear.group);
  // The other players' rods and lines (scene-anglers.js).
  const anglers = createAnglers(THREE, {
    quality: settings.quality,
    waterLevel: WATER_LEVEL,
    water,
    fishLengthFor,
    groundAt(pointX, pointZ) {
      if (state.pond.bankHeightAt !== undefined) {
        return state.pond.bankHeightAt(pointX, pointZ);
      }
      return state.pond.heightAt(pointX, pointZ);
    },
    waterLineAt(pointX) {
      return nearLineAt(pointX, shoreSeedFor(state.pond));
    },
    fishBankZ() {
      return state.pond.bankArea.centreZ;
    },
  });
  startUpCleanups.push(function freeAnglers() {
    anglers.dispose();
  });
  anglers.setReducedMotion(startReduced);
  scene.add(anglers.group);
  // Weather: rain, wind and lightning (scene-weather.js), following the
  // live weather handed in by setWeather. The pond's own light is kept here
  // so the weather can dim it and the lightning light it each frame.
  let waterSurface = null;
  if (typeof water.getSurfaceShader === "function") {
    waterSurface = water.getSurfaceShader();
  }
  const weatherLayer = createSceneWeather(THREE, scene, { quality: settings.quality, waterLevel: WATER_LEVEL, surface: waterSurface });
  startUpCleanups.push(function freeWeather() {
    weatherLayer.dispose();
  });
  weatherLayer.setReducedMotion(startReduced);
  const weatherLight = {
    hemisphereBase: { colour: new THREE.Color(), intensity: 1 },
    sunBase: { intensity: 1 },
    source: null,
    unsubscribers: [],
    lastCloudiness: 0,
    lastWetness: 0,
  };
  const state = {
    pondId: settings.pondId,
    pond: null,
    isReduced: startReduced,
    isDisposed: false,
    isPaused: false,
    isVisible: document.visibilityState !== "hidden",
    isContextLost: false,
    frameHandle: 0,
    lastTime: 0,
    lastWorkMilliseconds: 0,
    totalSeconds: 0,
    awakeUntil: 0,
    adaptation: newAdaptation(),
    stallsInARow: 0,
    averageFrameMilliseconds: 16,
    checkStartedAt: 0,
    checkFrameSum: 0,
    checkWorkSum: 0,
    checkFrameCount: 0,
    shortestFrameMilliseconds: Infinity,
    isPondRebuildWanted: false,
    frameCount: 0,
    chargeStart: -1,
    // Where along the shore the player stands and should stand, in metres
    // from the middle, and where the last cast went ({ x, z }).
    shoreX: 0,
    shoreTargetX: 0,
    castTarget: null,
    fish: null,
    fishPhase: "none",
    fishTime: 0,
    fishGlow: 0,
    fishBase: new THREE.Vector3(),
    fishLength: 1,
    fishCentreOffset: 0,
    fishFrom: new THREE.Vector3(),
    fishTo: new THREE.Vector3(),
    fishDuration: 1,
    fishLandedAt: 0,
    hasTailSplashed: false,
    focusTier: 0,
    nextAmbientRipple: 4,
    giveUpTimer: null,
    width: 1,
    height: 1,
    pixelRatio: 1,
  };
  const scratchVector = new THREE.Vector3();
  const watchedSpot = new THREE.Vector3();
  const lineWind = { x: 0, z: 0 };
  startUpCleanups.push(function freeStartState() {
    state.isDisposed = true;
    cancelAnimationFrame(state.frameHandle);
    if (state.pond !== null) {
      state.pond.dispose();
    }
  });

  /* Sizing. */

  // Sets how many pixels the scene is drawn with, `ratio` for each CSS pixel. A picture
  // that is so many halvings bigger than the screen (`extraCopies`) gets that much more
  // glow, so it spreads as far across it.
  function setDrawingRatio(ratio, extraCopies) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(state.width, state.height, false);
    if (post !== null) {
      post.setSize(renderer.domElement.width, renderer.domElement.height, extraCopies);
    }
  }

  // Fits the canvas to the container and tells the camera and gear.
  function resize() {
    const box = container.getBoundingClientRect();
    const width = Math.max(Math.round(box.width), 1);
    const height = Math.max(Math.round(box.height), 1);
    state.width = width;
    state.height = height;
    const ratio = pixelRatioFor(settings.quality, window.devicePixelRatio, width, height, state.adaptation.renderScale, state.adaptation.isBlockyAllowed);
    state.pixelRatio = ratio;
    setDrawingRatio(ratio, 0);
    camera.aspect = width / height;
    let fieldOfView = 62;
    if (camera.aspect < 1) {
      fieldOfView = lerp(78, 62, clamp((camera.aspect - 0.45) / 0.55, 0, 1));
    }
    camera.fov = fieldOfView;
    camera.updateProjectionMatrix();
    gear.setView({ fovDegrees: fieldOfView, aspect: camera.aspect, pixelHeight: height * ratio });
    anglers.setView({ fovDegrees: fieldOfView, aspect: camera.aspect, pixelHeight: height * ratio });
    water.setView({ fovDegrees: fieldOfView, pixelHeight: height * ratio });
    wake(1);
  }
  const resizeObserver = new ResizeObserver(() => {
    resize();
  });
  resizeObserver.observe(container);
  startUpCleanups.push(function stopObserving() {
    resizeObserver.disconnect();
  });

  /* The pond. */

  // The pond's fog and haze colours are picked as they look on the screen.
  // Post-processing tone-maps the whole frame, fog and all, so they are
  // turned into the colours that come out of it looking the same.
  let sceneColourFor = null;
  if (post !== null) {
    sceneColourFor = pondColourFor;
  }

  // Builds `pondId` and swaps it in for the old one.
  function loadPond(pondId) {
    state.isPondRebuildWanted = false;
    if (state.pond !== null) {
      scene.remove(state.pond.group);
      state.pond.dispose();
    }
    state.pondId = pondId;
    state.adaptation.settlingChecks = SETTLING_CHECKS;
    state.adaptation.hasJustRaised = false;
    const pond = buildPond(THREE, pondId, { quality: settings.quality, imageBase: settings.imageBase, isReducedMotion: state.isReduced, maximumAnisotropy: renderer.capabilities.getMaxAnisotropy(), sceneColourFor });
    state.pond = pond;
    scene.add(pond.group);
    scene.fog = pond.fog;
    // Realistic look (scene-ponds.js pond.renderLook): the pond picks the
    // tone mapping and exposure, and whether the sun casts shadows. The
    // scenery never moves, so the shadow map is drawn once per pond (and
    // again only when asked). The pond brings its own sun and sky light, so
    // the two lights here are switched off for it.
    if (pond.renderLook !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = pond.renderLook.toneMapping;
      renderer.toneMappingExposure = pond.renderLook.exposure;
      renderer.shadowMap.enabled = pond.renderLook.hasShadows;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      hemisphere.visible = pond.renderLook.hasOwnLights !== true;
      sun.visible = pond.renderLook.hasOwnLights !== true;
    }
    if (post !== null) {
      post.setPond(pondId, { exposure: pond.renderLook.exposure, sunDirection: pond.waterLook.sunDirection });
    }
    // The water is scene-water.js's: the pond may hand over its own look
    // (pond.waterLook, any keys of WATER_LOOKS); an older pond's own water
    // mesh is kept hidden.
    if (pond.water !== undefined && pond.water !== null && pond.water.mesh !== undefined) {
      pond.water.mesh.visible = false;
    }
    let pondWaterLook = {};
    if (pond.waterLook !== undefined && pond.waterLook !== null) {
      pondWaterLook = pond.waterLook;
    }
    water.setPondLook(Object.assign({}, pondWaterLook, { pondId }));
    water.lendWallWaves(pond.group);
    water.settle();
    scene.background = new THREE.Color(pond.skyColour);
    hemisphere.color.set(pond.lighting.skyColour);
    hemisphere.groundColor.set(pond.lighting.groundColour);
    hemisphere.intensity = pond.lighting.intensity;
    sun.color.set(pond.lighting.sunColour);
    sun.position.set(pond.lighting.sunPosition[0], pond.lighting.sunPosition[1], pond.lighting.sunPosition[2]);
    sun.intensity = pond.lighting.sunIntensity;
    weatherLight.hemisphereBase.colour.copy(hemisphere.color);
    weatherLight.hemisphereBase.intensity = hemisphere.intensity;
    weatherLight.sunBase.intensity = sun.intensity;
    weatherLayer.setShoreSeed(shoreSeedFor(pond));
    weatherLayer.setDeck(pond.deck);
    weatherLayer.setVexWeather(hasVexWeather(pondId));
    weatherLayer.setRoof(isUndergroundPond(pondId));
    pond.setFocusTier(state.focusTier);
    pond.setReducedMotion(state.isReduced);
    removeFish();
    gear.hideBobber();
    wake(2);
  }

  // The wind now, as { x, z } from 0 (still) to 1 (the strongest).
  function windNow() {
    if (weatherLight.source === null) {
      return { x: 0, z: 0 };
    }
    const wind = weatherLight.source.currentState().wind;
    return { x: Math.cos(wind.angle) * wind.strength, z: Math.sin(wind.angle) * wind.strength };
  }

  // Keeps a cast's target ({ x, z }) in the open water between a pond's
  // `castLimits`, where it has them.
  function keepInOpenWater(target) {
    const limits = state.pond.castLimits;
    if (limits !== undefined) {
      target.x = clamp(target.x, limits[0], limits[1]);
    }
  }

  // How far the wind carries a cast to `target` ({ x, z }, metres), and moves
  // the target there: never off the sides of the picture, nor too near or far.
  function blowCast(target) {
    const wind = windNow();
    const aimedX = target.x;
    const aimedZ = target.z;
    const area = state.pond.bobberArea;
    const halfPicture = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * -area.centreZ * CAST_PICTURE_SHARE;
    const farthest = Math.max(area.halfWidth, Math.min(area.halfWidth + CAST_DRIFT, halfPicture));
    target.x = clamp(aimedX + wind.x * CAST_DRIFT, state.shoreX + area.centreX - farthest, state.shoreX + area.centreX + farthest);
    target.z = clamp(aimedZ + wind.z * CAST_DRIFT, -area.maximumDistance, -area.minimumDistance);
    keepInOpenWater(target);
    return { x: target.x - aimedX, z: target.z - aimedZ };
  }

  // A random spot in this pond's bobber area, 8 to 12 m out.
  function randomBobberTarget(target) {
    const area = state.pond.bobberArea;
    let halfWidth = area.halfWidth;
    if (anglers.count() > 0) {
      halfWidth = halfWidth * COMPANY_CAST_SHARE;
    }
    const pointX = state.shoreX + area.centreX + (Math.random() * 2 - 1) * halfWidth;
    const pointZ = area.centreZ + (Math.random() * 2 - 1) * area.halfDepth;
    target.set(pointX, WATER_LEVEL, pointZ);
    keepInOpenWater(target);
    return target;
  }

  /* Fish on the bank. */

  // Takes the landed fish out of the scene and frees it.
  function removeFish() {
    if (state.fish !== null) {
      scene.remove(state.fish.group);
      state.fish.dispose();
      state.fish = null;
    }
    state.fishPhase = "none";
  }

  // Where on the bank a fish of `length` metres should lie, so it fits the view.
  function bankSpotFor(length) {
    const area = state.pond.bankArea;
    const halfWidth = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 2.2;
    let spread = area.halfWidth;
    if (spread > halfWidth * 0.2) {
      spread = halfWidth * 0.2;
    }
    const pointX = state.shoreX + area.centreX + (Math.random() * 2 - 1) * spread;
    const pointZ = area.centreZ - area.halfDepth * 0.3 + Math.random() * area.halfDepth;
    return { x: pointX, z: pointZ };
  }

  // Draws the fish model in its resting pose on the bank.
  function placeFishOnBank(spot) {
    const yaw = state.fish.group.rotation.y;
    const centreShift = state.fishCentreOffset * state.fishLength * Math.cos(yaw);
    let bankHeight = 0;
    if (state.pond.bankHeightAt !== undefined) {
      bankHeight = state.pond.bankHeightAt(spot.x, spot.z);
    }
    state.fishBase.set(spot.x - centreShift, bankHeight + state.fish.restHeight * state.fishLength + 0.03, spot.z);
    state.fish.group.position.copy(state.fishBase);
  }

  /* Animation. */

  // Keeps drawing for `seconds` more (reduced motion only draws on change).
  function wake(seconds) {
    const until = performance.now() + seconds * 1000;
    if (until > state.awakeUntil) {
      state.awakeUntil = until;
    }
    scheduleFrame();
  }

  // Asks for the next frame if none is waiting and drawing is allowed.
  function scheduleFrame() {
    if (state.frameHandle !== 0 || state.isDisposed || state.isPaused || !state.isVisible || state.isContextLost) {
      return;
    }
    state.frameHandle = requestAnimationFrame(frame);
  }

  // One frame: advance everything, draw, and ask for the next one if needed.
  function frame(now) {
    state.frameHandle = 0;
    if (state.isDisposed) {
      return;
    }
    let deltaSeconds = (now - state.lastTime) / 1000;
    if (state.lastTime === 0 || deltaSeconds > 0.25) {
      deltaSeconds = 1 / 60;
    }
    let frameMilliseconds = -1;
    if (state.lastTime !== 0) {
      frameMilliseconds = now - state.lastTime;
    }
    state.lastTime = now;
    // A change of render size clears the canvas, so it is made before this
    // frame is drawn, never after (a slow frame would show blank).
    adaptResolution(frameMilliseconds);
    rebuildPondWhenIdle();
    const workStart = performance.now();
    advance(deltaSeconds);
    draw();
    state.lastWorkMilliseconds = performance.now() - workStart;
    if (!state.isReduced || performance.now() < state.awakeUntil || state.fishPhase !== "none" || state.chargeStart >= 0) {
      scheduleFrame();
    } else {
      state.lastTime = 0;
    }
  }

  // Moves the clock, gear, pond, fish and camera forward.
  function advance(deltaSeconds) {
    state.totalSeconds = state.totalSeconds + deltaSeconds;
    if (state.chargeStart >= 0) {
      const progress = (performance.now() - state.chargeStart) / TIMINGS.chargeMilliseconds;
      gear.setCharge(clamp(progress, 0, 1));
    }
    keepBobberInSight();
    water.update(state.totalSeconds, deltaSeconds);
    followWind(deltaSeconds);
    strollToPlace(deltaSeconds);
    gear.update(deltaSeconds, camera);
    anglers.update(deltaSeconds, camera);
    state.pond.update(state.totalSeconds);
    advanceFish(deltaSeconds);
    advanceAmbientRipples(deltaSeconds);
    if (!state.isReduced) {
      camera.rotation.y = Math.sin(state.totalSeconds * 0.21) * 0.004;
      camera.rotation.x = cameraPitchNow() + Math.sin(state.totalSeconds * 0.33) * 0.002;
    } else {
      camera.rotation.y = 0;
      camera.rotation.x = cameraPitchNow();
    }
    advanceWeather(deltaSeconds);
  }

  // While the bobber is out, the water a wave throws up at a wall stays low in
  // front of it, so a bite is never hidden.
  function keepBobberInSight() {
    if (gear.isBobberVisible()) {
      water.setWatched(gear.getBobberPosition(watchedSpot));
    } else {
      water.setWatched(null);
    }
  }

  // How far the camera looks down at this pond (radians).
  function cameraPitchNow() {
    if (state.pond !== null && state.pond.cameraPitch !== undefined) {
      return state.pond.cameraPitch;
    }
    return CAMERA_PITCH;
  }

  // Walks the player along the shore to their place, once their line is in and
  // no fish is on show.
  function strollToPlace(deltaSeconds) {
    if (state.shoreX === state.shoreTargetX || state.chargeStart >= 0 || state.fishPhase !== "none" || gear.isBobberVisible()) {
      return;
    }
    const away = state.shoreTargetX - state.shoreX;
    const step = STROLL_METRES_PER_SECOND * deltaSeconds;
    if (state.isReduced || Math.abs(away) <= step) {
      state.shoreX = state.shoreTargetX;
    } else {
      state.shoreX = state.shoreX + Math.sign(away) * step;
    }
    camera.position.x = state.shoreX;
    wake(0.5);
  }

  // Weather: tells the gear the wind, eased so the line never jumps.
  function followWind(deltaSeconds) {
    const wind = windNow();
    const share = 1 - Math.exp(-deltaSeconds * 2.5);
    lineWind.x = lerp(lineWind.x, wind.x, share);
    lineWind.z = lerp(lineWind.z, wind.z, share);
    gear.setWind(lineWind);
    water.setWind(lineWind.x * SPRAY_WIND, lineWind.z * SPRAY_WIND);
    anglers.setWind(lineWind);
  }

  // Weather: draws this moment's rain, wind and lightning, lights and dims
  // the pond's light, and hands the look to the pond and its water.
  function advanceWeather(deltaSeconds) {
    let snapshot = null;
    if (weatherLight.source !== null) {
      snapshot = weatherLight.source.currentState();
    }
    camera.updateMatrixWorld();
    let horizonColour = null;
    if (scene.fog && scene.fog.color) {
      horizonColour = scene.fog.color;
    }
    const layerResult = weatherLayer.update({
      snapshot,
      clock: state.totalSeconds,
      deltaSeconds,
      camera,
      pixelHeight: renderer.domElement.height,
      horizonColour,
      hemisphere,
      hemisphereBase: weatherLight.hemisphereBase,
      sun,
      sunBase: weatherLight.sunBase,
      water,
    });
    applyWeatherToPond({ pond: state.pond, water, snapshot, layerResult });
    if (post !== null) {
      let cloudiness = 0;
      if (snapshot !== null) {
        cloudiness = snapshot.cloudiness;
      }
      post.setWeather({ cloudiness, flash: layerResult.flash });
    }
  }

  // Weather: follows a live weather, or none. Under reduced motion the frame
  // loop rests, so a strike wakes it for its flash and the sky's slow
  // change wakes it now and then.
  function followWeather(weather) {
    for (const unsubscribe of weatherLight.unsubscribers) {
      unsubscribe();
    }
    weatherLight.unsubscribers = [];
    weatherLight.source = null;
    if (weather !== null && weather !== undefined && typeof weather.currentState === "function") {
      weatherLight.source = weather;
      weatherLight.unsubscribers.push(weather.on("strike", function wakeForStrike() {
        wake(FLASH_MILLISECONDS / 1000 + 0.1);
      }));
      weatherLight.unsubscribers.push(weather.on("change", function wakeForSky(snapshot) {
        const hasMoved = Math.abs(snapshot.cloudiness - weatherLight.lastCloudiness) > 0.02 || Math.abs(snapshot.wetness - weatherLight.lastWetness) > 0.02;
        if (hasMoved) {
          weatherLight.lastCloudiness = snapshot.cloudiness;
          weatherLight.lastWetness = snapshot.wetness;
          wake(0.2);
        }
      }));
    }
    wake(1);
  }

  // Now and then a ring appears on the water when the focus meter is up.
  function advanceAmbientRipples(deltaSeconds) {
    if (state.focusTier <= 0 || state.isReduced) {
      return;
    }
    state.nextAmbientRipple = state.nextAmbientRipple - deltaSeconds;
    if (state.nextAmbientRipple > 0) {
      return;
    }
    state.nextAmbientRipple = 3.4 - state.focusTier * 0.5 + Math.random() * 2;
    const area = state.pond.bobberArea;
    scratchVector.set(state.shoreX + area.centreX + (Math.random() * 2 - 1) * area.halfWidth * 2.2, WATER_LEVEL, area.centreZ + (Math.random() * 2 - 1) * 3);
    water.ripple(scratchVector, "rise");
  }

  // Moves the landed fish: the arc onto the bank, the flop, the pick-up.
  function advanceFish(deltaSeconds) {
    const fish = state.fish;
    if (fish === null) {
      return;
    }
    state.fishTime = state.fishTime + deltaSeconds;
    const base = state.fishLength;
    if (state.fishPhase === "arc") {
      const progress = clamp(state.fishTime / state.fishDuration, 0, 1);
      fish.group.position.lerpVectors(state.fishFrom, state.fishTo, progress);
      fish.group.position.y = lerp(state.fishFrom.y, state.fishTo.y, progress) + Math.sin(progress * Math.PI) * 2.0;
      fish.group.rotation.z = (1 - progress) * 5.5;
      fish.flop(state.fishTime * 1.4);
      // A second, smaller splash as its tail clears the surface.
      if (!state.hasTailSplashed && progress >= 0.08) {
        state.hasTailSplashed = true;
        water.splash(state.fishFrom, "fish-tail");
      }
      if (progress >= 1) {
        landFishNow(false);
      }
    } else if (state.fishPhase === "fade") {
      const progress = clamp(state.fishTime / state.fishDuration, 0, 1);
      fish.group.position.set(
        lerp(state.fishBase.x, state.shoreX, progress),
        state.fishBase.y + progress * 0.7,
        lerp(state.fishBase.z, 0.6, progress),
      );
      fish.group.scale.setScalar(base * (1 - progress * 0.75));
      fish.setGlow(state.fishGlow * (1 - progress));
    } else if (state.fishPhase === "landed") {
      const sinceLanding = state.fishTime;
      if (!state.isReduced) {
        fish.flop(sinceLanding);
      }
      state.fishGlow = clamp(state.fishGlow + deltaSeconds * 1.6, 0, 1);
      fish.setGlow(state.fishGlow);
    }
  }

  // The fish has touched down: rest pose, start the flop and the glow, and
  // it shakes a few drops off onto the bank. `isQuiet` (the tab was hidden)
  // skips the drops and their sound.
  function landFishNow(isQuiet) {
    const fish = state.fish;
    state.fishPhase = "landed";
    state.fishTime = 0;
    fish.group.position.copy(state.fishBase);
    fish.group.rotation.z = 0;
    fish.flop(0);
    if (isQuiet !== true) {
      scratchVector.copy(state.fishBase);
      scratchVector.y = Math.max(state.fishBase.y - 0.04, 0.02);
      water.splash(scratchVector, "fish-bank", { eventName: "fish-lands", sizeScale: state.fishLength });
    }
    if (state.isReduced) {
      state.fishGlow = 1;
      fish.setGlow(1);
    }
    wake(2);
  }

  // Draws one frame.
  function draw() {
    if (state.isContextLost) {
      return;
    }
    renderer.info.reset();
    if (post !== null) {
      post.render(scene, camera);
    } else {
      renderer.render(scene, camera);
    }
    state.frameCount = state.frameCount + 1;
  }

  // True when the graphics memory has run out since the last time this was asked.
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

  // Draws this moment once with `ratio` pixels for each CSS pixel and returns it on a
  // canvas of its own, or null when the graphics memory ran out. `bandHeightFor(width,
  // height)` is how much of the picture's foot will be covered: all that is on screen is
  // framed above that, with a little more of the scene round it.
  function drawPicture(ratio, bandHeightFor) {
    const context = renderer.getContext();
    const source = renderer.domElement;
    // Forgets anything older, so that only this drawing counts.
    hasRunOutOfMemory(context);
    setDrawingRatio(ratio, Math.max(0, Math.round(Math.log2(ratio / state.pixelRatio))));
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

  // Takes a picture of this moment for screenshot.js, bigger than the screen: `longestSide`
  // pixels along its longer side, but never more than `mostPixels` in all. If that is too
  // much for the device it tries half as many. All of it happens before the browser shows
  // another frame, so the player never sees the big one. Returns a canvas, or null.
  function capture({ longestSide, mostPixels }, bandHeightFor) {
    if (state.isContextLost || state.isDisposed) {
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
      setDrawingRatio(state.pixelRatio, 0);
      draw();
      // The time it took says nothing about how fast the device draws the pond.
      state.lastTime = 0;
      wake(1);
    }
    return picture;
  }

  // Lowers the render scale when frames are slow and raises it again when
  // they keep up with the display; when lowering it isn't enough, steps the
  // quality down a tier (judgeFrames). Frames are judged every
  // QUALITY_CHECK_MILLISECONDS on their average gap.
  // `frameMilliseconds` is the gap since the last frame, or -1 for the first.
  function adaptResolution(frameMilliseconds) {
    if (state.isReduced || frameMilliseconds <= 0) {
      return;
    }
    if (frameMilliseconds > 4 && frameMilliseconds < state.shortestFrameMilliseconds) {
      state.shortestFrameMilliseconds = frameMilliseconds;
    }
    state.averageFrameMilliseconds = state.averageFrameMilliseconds * 0.92 + frameMilliseconds * 0.08;
    // A gap over a quarter of a second is a stall (a shader compiling, the
    // tab coming back), not the frame rate, unless they keep on coming: then
    // the device really is that slow.
    if (frameMilliseconds < STALL_MILLISECONDS) {
      state.stallsInARow = 0;
    } else {
      state.stallsInARow = state.stallsInARow + 1;
    }
    if (state.stallsInARow === 0 || state.stallsInARow >= STALLS_THAT_COUNT) {
      state.checkFrameSum = state.checkFrameSum + frameMilliseconds;
      state.checkWorkSum = state.checkWorkSum + state.lastWorkMilliseconds;
      state.checkFrameCount = state.checkFrameCount + 1;
    }
    const now = performance.now();
    if (state.checkStartedAt === 0) {
      state.checkStartedAt = now;
      return;
    }
    if (now - state.checkStartedAt < QUALITY_CHECK_MILLISECONDS || state.checkFrameCount < QUALITY_CHECK_MINIMUM_FRAMES) {
      return;
    }
    const averageGap = state.checkFrameSum / state.checkFrameCount;
    const averageWork = state.checkWorkSum / state.checkFrameCount;
    state.checkStartedAt = now;
    state.checkFrameSum = 0;
    state.checkWorkSum = 0;
    state.checkFrameCount = 0;
    const action = judgeFrames(state.adaptation, { quality: settings.quality, averageGap, averageWork, shortestFrame: state.shortestFrameMilliseconds });
    if (action === "downgrade") {
      const nextQuality = LOWER_TIERS[settings.quality];
      slowDevice = { chosen: graphicsQuality(), reached: nextQuality };
      changeQuality(nextQuality);
    } else if (action === "resize") {
      resize();
    }
  }

  // Changes the quality tier of everything that has tiers: the water, the
  // weather and the pond, and the pixel ratio cap. The frame checks take it
  // down a tier at a time (LOWER_TIERS), and the player can pick any in Settings.
  // The water and weather switch at once and the pond thins its grass and
  // reeds at once; the pond itself is then rebuilt at the new tier (fewer
  // trees, a coarser ground, no shadows on low) at the next quiet moment,
  // when no line is out and no fish is on show. The render scale is kept,
  // and climbs back by itself if frames now keep up.
  function changeQuality(nextQuality) {
    if (nextQuality === settings.quality) {
      return;
    }
    settings.quality = nextQuality;
    water.setQuality(nextQuality);
    if (post !== null) {
      post.setQuality(nextQuality);
    }
    if (typeof weatherLayer.setQuality === "function") {
      weatherLayer.setQuality(nextQuality);
    }
    if (state.pond !== null && typeof state.pond.setQuality === "function") {
      state.pond.setQuality(nextQuality);
    }
    state.isPondRebuildWanted = true;
    state.averageFrameMilliseconds = 16;
    resize();
  }

  // Rebuilds the pond at the current quality, once one is wanted and the
  // pond is quiet (see changeQuality).
  function rebuildPondWhenIdle() {
    if (!state.isPondRebuildWanted || state.pond === null) {
      return;
    }
    if (state.fishPhase !== "none" || state.chargeStart >= 0 || gear.isBobberVisible()) {
      return;
    }
    state.isPondRebuildWanted = false;
    loadPond(state.pondId);
    // The rebuild itself is a stall; the next check starts afresh.
    state.adaptation.hasJustRaised = false;
    state.checkStartedAt = 0;
    state.checkFrameSum = 0;
    state.checkWorkSum = 0;
    state.checkFrameCount = 0;
  }

  /* Visibility and context loss. */

  // Jumps every animation to its end and resolves waiting Promises.
  function settleNow() {
    timers.settleNow();
    gear.settle();
    anglers.settle();
    water.settle();
    const fish = state.fish;
    if (fish !== null) {
      if (state.fishPhase === "arc") {
        landFishNow(true);
      } else if (state.fishPhase === "fade") {
        removeFish();
      }
    }
  }

  // A hidden tab stops drawing at once.
  function onVisibilityChange() {
    state.isVisible = document.visibilityState !== "hidden";
    if (!state.isVisible) {
      settleNow();
      return;
    }
    state.lastTime = 0;
    state.adaptation.hasJustRaised = false;
    state.checkStartedAt = 0;
    state.checkFrameSum = 0;
    state.checkWorkSum = 0;
    state.checkFrameCount = 0;
    wake(1);
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  startUpCleanups.push(function stopFollowingVisibility() {
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  // The GPU took the context away. Ask for it back; if it does not return in
  // 3 seconds, the still view takes over.
  function onContextLost(event) {
    event.preventDefault();
    state.isContextLost = true;
    settleNow();
    state.giveUpTimer = timers.start(() => {
      if (state.isContextLost && !state.isDisposed) {
        onGiveUp();
      }
    }, CONTEXT_GIVE_UP_MILLISECONDS);
  }

  // The context is back: draw again.
  function onContextRestored() {
    state.isContextLost = false;
    if (state.giveUpTimer !== null) {
      timers.stop(state.giveUpTimer);
      state.giveUpTimer = null;
    }
    wake(2);
  }
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);
  startUpCleanups.push(function stopFollowingContext() {
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
  });

  /* Start up. */

  loadPond(settings.pondId);
  resize();
  // A tiny, far-away fish is added for the first shader warm-up, so the first
  // real catch does not stall while its shaders compile.
  let warmUpFish = null;
  try {
    warmUpFish = buildFishModel(THREE, "vexing-placoderm", { quality: settings.quality, hasGlow: true, isToneMappedLater: post !== null });
    warmUpFish.group.scale.setScalar(0.01);
    warmUpFish.group.position.set(0, -80, 0);
    warmUpFish.setGlow(1);
    scene.add(warmUpFish.group);
  } catch (error) {
    warmUpFish = null;
  }
  try {
    if (post !== null) {
      await post.warmUp(scene, camera);
    } else {
      await renderer.compileAsync(scene, camera);
    }
  } catch (error) {
    console.warn("[fishing] shader warm-up failed", error);
  }
  if (warmUpFish !== null) {
    scene.remove(warmUpFish.group);
    warmUpFish.dispose();
  }
  if (!state.isDisposed) {
    advance(1 / 60);
    draw();
    scheduleFrame();
  }

  // What post-processing is doing, or null without it.
  function postStats() {
    if (post === null) {
      return null;
    }
    return post.getStats();
  }

  /* The controller. */

  return {
    // This is the 3D view.
    isWebGl() {
      return true;
    },
    // Swaps to another pond in this renderer and resolves when it is drawn.
    setPond(pondId) {
      anglers.clear();
      state.shoreX = 0;
      state.shoreTargetX = 0;
      camera.position.x = 0;
      loadPond(pondId);
      return new Promise((resolve) => {
        timers.start(resolve, 16);
        advance(1 / 60);
        draw();
      });
    },
    // The rod draws back while the player holds the button.
    startCharge() {
      state.chargeStart = performance.now();
      wake(1);
    },
    // The rod relaxes.
    cancelCharge() {
      state.chargeStart = -1;
      gear.setCharge(0);
      wake(1);
    },
    // Whips the rod and drops the bobber 8 to 12 m out. Resolves when it has settled.
    cast() {
      state.chargeStart = -1;
      const target = randomBobberTarget(new THREE.Vector3());
      const drift = blowCast(target);
      state.castTarget = { x: target.x, z: target.z };
      removeFish();
      gear.playCast(target, TIMINGS.castSettleMilliseconds, drift);
      wake(TIMINGS.castSettleMilliseconds / 1000 + 1);
      // On a very slow device the flight can lag behind the clock (long
      // frames are counted short): the bobber lands, with its crown and its
      // sound, when the cast's time is up, wherever the flight has got to.
      return timers.wait(TIMINGS.castSettleMilliseconds, undefined).then(function landIfStillFlying(value) {
        if (!state.isDisposed) {
          gear.finishCast();
          wake(1);
        }
        return value;
      });
    },
    // The bobber is pulled under and the line brightens once.
    bite() {
      gear.dipBobber();
      wake(2);
    },
    // The rod jerks up. "perfect" adds a brighter splash.
    hook(quality) {
      gear.jerk(quality);
      wake(2);
    },
    // Nothing on the hook: the bobber bobs up, the line goes slack, and winds in.
    emptyHook(reason) {
      gear.raiseBobber();
      wake(2);
      timers.start(() => {
        gear.reelIn(REEL_MILLISECONDS);
        wake(2);
      }, 500);
    },
    // A quiet wind-in with no splash.
    reelIn() {
      gear.reelIn(REEL_MILLISECONDS);
      wake(2);
    },
    // The fish jumps out at the bobber and lands on the bank. Resolves when it lands.
    landFish(catchRecord) {
      removeFish();
      let model = null;
      try {
        model = buildFishModel(THREE, catchRecord.fishId, { quality: settings.quality, hasGlow: true, isToneMappedLater: post !== null });
      } catch (error) {
        console.warn("[fishing] no model for " + catchRecord.fishId, error);
        return timers.wait(TIMINGS.landingMilliseconds, undefined);
      }
      state.fish = model;
      state.fishLength = fishLengthFor(catchRecord.weightKilograms);
      const halfWidth = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 2.2;
      model.group.updateMatrixWorld(true);
      const unitBox = new THREE.Box3().setFromObject(model.group);
      const unitExtent = Math.max(unitBox.max.x - unitBox.min.x, 0.5);
      state.fishCentreOffset = (unitBox.max.x + unitBox.min.x) * 0.5;
      state.fishLength = Math.max(Math.min(state.fishLength, (halfWidth * 2 * 0.82) / unitExtent), 0.3);
      model.group.scale.setScalar(state.fishLength);
      model.group.rotation.order = "YXZ";
      let heading = 0;
      if (Math.random() < 0.5) {
        heading = Math.PI;
      }
      model.lieDown(heading !== 0);
      model.group.rotation.y = heading + (Math.random() - 0.5) * 0.5;
      gear.getBobberPosition(state.fishFrom);
      state.fishFrom.y = WATER_LEVEL + 0.1;
      const spot = bankSpotFor(state.fishLength);
      placeFishOnBank(spot);
      state.fishTo.copy(state.fishBase);
      state.fishDuration = TIMINGS.landingMilliseconds / 1000;
      state.fishTime = 0;
      state.fishGlow = 0;
      model.setGlow(0);
      scene.add(model.group);
      state.hasTailSplashed = false;
      gear.bigSplash(state.fishFrom, state.fishLength);
      gear.hideBobber();
      if (state.isReduced) {
        landFishNow(false);
      } else {
        state.fishPhase = "arc";
        model.group.position.copy(state.fishFrom);
      }
      wake(TIMINGS.landingMilliseconds / 1000 + 2);
      return timers.wait(TIMINGS.landingMilliseconds, undefined);
    },
    // The fish lifts toward the camera and fades (about 300 ms).
    pickUpFish() {
      if (state.fish === null) {
        return Promise.resolve();
      }
      state.fishPhase = "fade";
      state.fishTime = 0;
      state.fishDuration = PICKUP_MILLISECONDS / 1000;
      wake(1);
      return timers.wait(PICKUP_MILLISECONDS, undefined).then(() => {
        if (state.fishPhase === "fade") {
          removeFish();
        }
      });
    },
    // Where the landed fish is on screen, in CSS pixels inside the container.
    // Null while it is still flying, so the Pick up button only shows once
    // the fish is lying on the bank.
    fishScreenPoint() {
      if (state.fish === null || state.fishPhase !== "landed") {
        return null;
      }
      camera.updateMatrixWorld(true);
      scratchVector.copy(state.fish.group.position);
      scratchVector.y = scratchVector.y + 0.12;
      scratchVector.project(camera);
      const pointX = ((scratchVector.x + 1) / 2) * state.width;
      const pointY = ((1 - scratchVector.y) / 2) * state.height;
      const isOnScreen = scratchVector.z < 1 && pointX >= 0 && pointX <= state.width && pointY >= 0 && pointY <= state.height;
      return { x: pointX, y: pointY, isOnScreen };
    },
    // More fish shadows and rings as the meter fills (0 to 5).
    setFocusTier(tier) {
      state.focusTier = clamp(tier, 0, 5);
      state.pond.setFocusTier(state.focusTier);
      state.nextAmbientRipple = 1;
      wake(1);
    },
    // Where the last cast lands ({ x, z }, metres), or null before the first.
    getCastTarget() {
      return state.castTarget;
    },
    // The player's place on the shore (live-pond.js), 0 being the middle: they
    // walk there as soon as their line is in.
    setPlace(place) {
      state.shoreTargetX = placeX(place);
      wake(1);
    },
    // Who else is at the pond: [{ id, place, bobber, hasJustCome }].
    setOthers(others) {
      anglers.setOthers(others);
      wake(4);
    },
    // Another player did something just now (a message of live-pond.js).
    playOther(id, message) {
      anglers.play(id, message);
      wake(3);
    },
    // Something in the pond has changed: with reduced motion it is only drawn when told so.
    refresh() {
      wake(0.2);
    },
    // Party hook: someone else's catch splashes somewhere far out on the pond.
    showDistantSplash() {
      const area = state.pond.bobberArea;
      // A few tries at a place that isn't dry land; with none, there is no splash.
      for (let attempt = 0; attempt < 8; attempt += 1) {
        scratchVector.set(state.shoreX + area.centreX + (Math.random() * 2 - 1) * 9, WATER_LEVEL, -14 - Math.random() * 8);
        if (state.pond.isDryAt === undefined || !state.pond.isDryAt(scratchVector.x, scratchVector.z)) {
          water.splash(scratchVector, "distant");
          wake(3);
          return;
        }
      }
    },
    // Turns reduced motion on or off for the gear, the pond and the camera.
    setReducedMotion(flag) {
      state.isReduced = flag;
      gear.setReducedMotion(flag);
      anglers.setReducedMotion(flag);
      water.setReducedMotion(flag);
      state.pond.setReducedMotion(flag);
      weatherLayer.setReducedMotion(flag);
      wake(1);
    },
    // Weather: follows a live weather (weather.js), or none (null).
    setWeather(weather) {
      followWeather(weather);
    },
    resize,
    capture,
    // Stops drawing (tab or view hidden); waiting Promises settle now.
    pause() {
      state.isPaused = true;
      settleNow();
    },
    // Starts drawing again after pause().
    resume() {
      state.isPaused = false;
      state.lastTime = 0;
      wake(1);
    },
    // Takes on the quality the player has just picked, and judges the frames afresh.
    setQuality(quality) {
      slowDevice = null;
      state.adaptation = newAdaptation();
      changeQuality(quality);
      resize();
    },
    // Counts for tests and a stats readout.
    getStats() {
      const information = renderer.info;
      return {
        isWebGl: true,
        quality: settings.quality,
        renderScale: state.adaptation.renderScale,
        triangles: information.render.triangles,
        drawCalls: information.render.calls,
        geometries: information.memory.geometries,
        textures: information.memory.textures,
        frames: state.frameCount,
        isReduced: state.isReduced,
        water: water.getStats(),
        post: postStats(),
      };
    },
    // Frees the frame loop, timers, listeners, GPU memory and the canvas. Safe twice.
    dispose() {
      if (state.isDisposed) {
        return;
      }
      timers.settleNow();
      state.isDisposed = true;
      timers.cancelAll();
      cancelAnimationFrame(state.frameHandle);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      removeFish();
      if (state.pond !== null) {
        scene.remove(state.pond.group);
        state.pond.dispose();
      }
      gear.dispose();
      water.dispose();
      followWeather(null);
      weatherLayer.dispose();
      if (post !== null) {
        post.dispose();
      }
      disposeObjectTree(scene);
      renderer.renderLists.dispose();
      renderer.dispose();
      // Hand the context back now: browsers allow only a few live WebGL contexts.
      renderer.forceContextLoss();
      wrapper.remove();
    },
  };
}

/* ------------------------------------------------------------------ */
/* The still view                                                       */
/* ------------------------------------------------------------------ */

// The plain fallback: a painted gradient pond, a bobber dot, a ring for the bite and
// a rarity-coloured fish glyph. Same controller as the 3D view; no WebGL.
function createStillView(container, settings, startPondId) {
  const timers = makeTimers();
  const wrapper = document.createElement("div");
  wrapper.className = "fishing-scene fishing-still";
  const bobber = document.createElement("div");
  bobber.className = "fishing-still-bobber";
  const ring = document.createElement("div");
  ring.className = "fishing-still-ring";
  const fish = document.createElement("div");
  fish.className = "fishing-still-fish";
  wrapper.appendChild(bobber);
  wrapper.appendChild(ring);
  wrapper.appendChild(fish);
  container.appendChild(wrapper);
  // Weather: a light tint, rain and flash over the still picture.
  const stillWeather = createStillWeather(wrapper);
  let isDisposed = false;
  let isReduced = settings.reducedMotion;
  let hasFish = false;
  // Where along the shore the player stands, for the others to see.
  let stillPlaceX = 0;

  // Marks which pond this is; the stylesheet paints a matching sky and water gradient.
  function showPond(pondId) {
    wrapper.setAttribute("data-pond", pondId);
  }
  showPond(startPondId);

  // Draws a simple fish glyph (inline SVG) in the rarity colour.
  function setFishGlyph(rarityId) {
    const rarity = rarityById(rarityId);
    let colour = "#9fd0ff";
    if (rarity !== null) {
      colour = rarity.glow;
    }
    fish.style.setProperty("--fishing-glow", colour);
    fish.innerHTML = "<svg viewBox=\"0 0 120 60\" width=\"120\" height=\"60\" aria-hidden=\"true\"><path d=\"M8 30 C30 6 72 4 96 30 C72 56 30 54 8 30 Z M96 30 L116 12 L110 30 L116 48 Z\" fill=\"" + colour + "\" stroke=\"#10161c\" stroke-width=\"3\" stroke-linejoin=\"round\"/><circle cx=\"28\" cy=\"26\" r=\"4\" fill=\"#10161c\"/></svg>";
  }

  // Clears the bobber, ring and fish.
  function clearAll() {
    bobber.classList.remove("is-visible", "is-dipped");
    ring.classList.remove("is-visible");
    fish.classList.remove("is-visible");
    hasFish = false;
  }

  return {
    // The still view looks the same at every quality.
    setQuality() {},
    // The still view is never 3D.
    isWebGl() {
      return false;
    },
    // Shows another pond's colours and clears the bobber and fish.
    setPond(pondId) {
      showPond(pondId);
      clearAll();
      return Promise.resolve();
    },
    // The still view has no rod to draw back, so charging shows nothing.
    startCharge() {},
    // Nothing to undo either.
    cancelCharge() {},
    // The bobber appears on the water; resolves when the line settles.
    cast() {
      clearAll();
      // The wind carries the cast across the picture (still-weather.js).
      const across = parseFloat(wrapper.style.getPropertyValue("--fishing-wind-across")) || 0;
      wrapper.style.setProperty("--fishing-cast-across", across.toFixed(3));
      bobber.classList.add("is-visible");
      return timers.wait(TIMINGS.castSettleMilliseconds, undefined);
    },
    // The bobber dips and a ring shows: a bite.
    bite() {
      bobber.classList.add("is-dipped");
      ring.classList.add("is-visible");
    },
    // Hooked: the ring goes.
    hook() {
      ring.classList.remove("is-visible");
    },
    // Nothing on the line: the bobber pops up, then goes.
    emptyHook() {
      bobber.classList.remove("is-dipped");
      ring.classList.remove("is-visible");
      timers.start(() => {
        bobber.classList.remove("is-visible");
      }, 600);
    },
    // Winds in quietly: the bobber and ring go.
    reelIn() {
      bobber.classList.remove("is-visible", "is-dipped");
      ring.classList.remove("is-visible");
    },
    // Shows the fish glyph in its rarity colour; resolves when it has landed.
    landFish(catchRecord) {
      let rarityId = catchRecord.rarity;
      if (rarityId === undefined) {
        rarityId = "uncommon";
      }
      setFishGlyph(rarityId);
      bobber.classList.remove("is-visible", "is-dipped");
      ring.classList.remove("is-visible");
      fish.classList.add("is-visible");
      hasFish = true;
      return timers.wait(TIMINGS.landingMilliseconds, undefined);
    },
    // Takes the fish away; resolves after the pick-up time.
    pickUpFish() {
      fish.classList.remove("is-visible");
      hasFish = false;
      return timers.wait(PICKUP_MILLISECONDS, undefined);
    },
    // Where the fish glyph's top is, so the Pick up button can sit just above it.
    fishScreenPoint() {
      if (!hasFish) {
        return null;
      }
      const box = wrapper.getBoundingClientRect();
      return { x: box.width * 0.5, y: box.height * 0.56 + 10, isOnScreen: true };
    },
    // No fish shadows in the still view.
    setFocusTier() {},
    // Nothing in the still view changes by itself.
    refresh() {},
    // No far-off splashes in the still view.
    showDistantSplash() {},
    // The still view shows nobody else, but the others can see this player:
    // their bobber lands somewhere straight ahead.
    getCastTarget() {
      return { x: stillPlaceX + (Math.random() * 2 - 1), z: -10 };
    },
    setPlace(place) {
      stillPlaceX = placeX(place);
    },
    setOthers() {},
    playOther() {},
    // Turns reduced motion on or off: the bobber stops bobbing.
    setReducedMotion(flag) {
      isReduced = flag;
      wrapper.classList.toggle("is-reduced", isReduced);
    },
    // Weather: follows a live weather (weather.js), or none (null).
    setWeather(weather) {
      stillWeather.setWeather(weather);
    },
    // The still view is plain CSS and fits itself.
    resize() {},
    // It isn't a canvas, so there is no picture to take.
    capture() {
      return null;
    },
    // Nothing animates in the still view; waiting Promises settle now.
    pause() {
      timers.settleNow();
    },
    // Nothing to restart.
    resume() {},
    // Counts for tests and a stats readout.
    getStats() {
      return { isWebGl: false, quality: "still", isReduced };
    },
    // Clears the timers and removes the still view. Safe twice.
    dispose() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      timers.cancelAll();
      stillWeather.dispose();
      wrapper.remove();
    },
  };
}
