// The lag test of Iatros, and what this browser remembers for the count: how late presses
// arrive on this device, and whether the count clicks and buzzes. The rules take the lag once,
// at the start of a run (in a party every press goes out with its own already taken off).

import { getSettings } from "../settings.js";
import { BEAT_MILLISECONDS, BEATS_IN_COUNT, beatTime, cleanLag, lagFromTaps, LEAST_LAG_MILLISECONDS, MOST_LAG_MILLISECONDS, nearestBeat } from "../games/iatros.js";
import { canBuzz, countHtml, createPulse } from "./iatros-pulse.js";

const STORE_KEY = "destinycorridors.iatros.count";
const TAP_COUNT = 12;
// The first taps only find the beat.
const WARM_UP_TAPS = 4;
const SLIDER_STEP = 10;
// The dots of the last taps, and how far either side of the line they reach.
const DOT_COUNT = 8;
const DOT_REACH_MILLISECONDS = 250;
const TEST_START_MILLISECONDS = 900;

let cardCount = 0;

// What is remembered: { lag, isTested, isClickOn null|flag, volume, isBuzzOn, isTapHold, hasHints }.
export function readCountSettings() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE_KEY));
  } catch {
    // Storage is off, or holds something else: the usual settings do.
  }
  const settings = { lag: 0, isTested: false, isClickOn: null, volume: 0.8, isBuzzOn: true, isTapHold: false, hasHints: true };
  if (saved === null || typeof saved !== "object") {
    return settings;
  }
  settings.lag = cleanLag(saved.lag);
  if (Number.isFinite(saved.volume)) {
    settings.volume = Math.min(1, Math.max(0, saved.volume));
  }
  for (const key of ["isTested", "isClickOn", "isBuzzOn", "isTapHold", "hasHints"]) {
    if (typeof saved[key] === "boolean") {
      settings[key] = saved[key];
    }
  }
  return settings;
}

export function saveCountSettings(changes) {
  const settings = { ...readCountSettings(), ...changes };
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(settings));
  } catch {
    // Storage is off: the choice lasts as long as the page.
  }
  return settings;
}

// Whether the count clicks: as the player chose, and until then like the game's other sounds.
export function isClickWanted() {
  const { isClickOn } = readCountSettings();
  if (isClickOn === null) {
    return getSettings().game_sound === true;
  }
  return isClickOn;
}

export function isStillWanted() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-motion") === "off";
}

// "40 ms late", "20 ms early" or "no lag".
export function lagText(lag) {
  if (lag === 0) {
    return "0 ms";
  }
  if (lag < 0) {
    return `${-lag} ms early`;
  }
  return `${lag} ms late`;
}

function cardHtml(id) {
  return `
    <div class="it-lag-head"><b>Lag test</b><span data-lag-now></span></div>
    <p class="it-lag-text" data-lag-text role="status">Screens and headphones all lag a bit. Tap along so the count fits yours. Wireless headphones need their own go.</p>
    <div class="it-lag-play" data-lag-play hidden>
      ${countHtml()}
      <div class="it-dots" data-dots aria-hidden="true"></div>
      <button type="button" class="it-tap" data-lag-tap><b>Tap on every beat</b><span data-lag-left></span></button>
    </div>
    <div class="it-lag-row">
      <button type="button" class="btn btn-quiet" data-lag-start>Tap along with the beat</button>
      <button type="button" class="btn btn-quiet" data-lag-test aria-pressed="false">Try it out</button>
    </div>
    <label class="it-slider" for="${id}"><span>Set it by hand</span>
      <input type="range" id="${id}" min="${LEAST_LAG_MILLISECONDS}" max="${MOST_LAG_MILLISECONDS}" step="${SLIDER_STEP}" data-lag-slider></label>`;
}

// Puts the lag card into `element`. onChange(lag) hears of every new lag. Returns
// { stop(), destroy() }; stop() ends a test that is running.
export function mountLagCard(element, { onChange = () => {} } = {}) {
  cardCount += 1;
  const card = document.createElement("section");
  card.className = "it-lag";
  card.setAttribute("aria-label", "Lag test");
  card.innerHTML = cardHtml(`iatrosLag${cardCount}`);
  element.appendChild(card);
  function find(name) {
    return card.querySelector(`[data-${name}]`);
  }
  const pulse = createPulse();
  pulse.attach(card);
  const playElement = find("lag-play");
  const textElement = find("lag-text");
  const tapButton = find("lag-tap");
  const slider = find("lag-slider");
  let lag = readCountSettings().lag;
  // null, "tapping" (it measures) or "trying" (it only shows the taps).
  let mode = null;
  let startAt = 0;
  let errors = [];
  let lastPressAt = -Infinity;

  function showLag() {
    find("lag-now").textContent = lagText(lag);
    slider.value = String(lag);
    slider.setAttribute("aria-valuetext", lagText(lag));
  }

  function setLag(next, isTested) {
    lag = cleanLag(next);
    saveCountSettings({ lag, isTested });
    showLag();
    onChange(lag);
  }

  function begin(nextMode) {
    mode = nextMode;
    errors = [];
    startAt = performance.now() + TEST_START_MILLISECONDS;
    playElement.hidden = false;
    pulse.setMotionReduced(isStillWanted());
    pulse.setClick(isClickWanted(), readCountSettings().volume);
    pulse.setBuzz(readCountSettings().isBuzzOn);
    pulse.unlock();
    pulse.setBeat({ startAt, milliseconds: BEAT_MILLISECONDS, count: BEATS_IN_COUNT });
    find("lag-test").setAttribute("aria-pressed", String(mode === "trying"));
    if (mode === "trying") {
      textElement.textContent = "Tap away. The dots should sit round the line.";
    } else {
      textElement.textContent = `Tap ${TAP_COUNT} times, right on the beat. The first ${WARM_UP_TAPS} are just to warm up.`;
    }
    drawTaps();
    tapButton.focus({ preventScroll: true });
  }

  function stop() {
    if (mode === null) {
      return;
    }
    mode = null;
    playElement.hidden = true;
    pulse.setBeat(null);
    find("lag-test").setAttribute("aria-pressed", "false");
  }

  // The last taps as dots, left of the line for early and right of it for late.
  function drawTaps() {
    let shift = 0;
    if (mode === "trying") {
      shift = lag;
    }
    find("dots").innerHTML = errors.slice(-DOT_COUNT).map((error, index, shown) => {
      const place = Math.max(-1, Math.min(1, (error - shift) / DOT_REACH_MILLISECONDS));
      let className = "";
      if (index === shown.length - 1) {
        className = " class=\"is-new\"";
      }
      return `<i${className} style="left:${50 + place * 48}%"></i>`;
    }).join("");
    let left = "Early on the left, late on the right";
    if (mode === "tapping") {
      left = `${TAP_COUNT - errors.length} to go`;
    }
    find("lag-left").textContent = left;
  }

  function finish() {
    const measured = lagFromTaps(errors.slice(WARM_UP_TAPS));
    stop();
    if (measured === null) {
      textElement.textContent = "That was a bit all over the place. Have another go?";
    } else {
      setLag(measured, true);
      textElement.textContent = `Got it, ${lagText(measured)}. You're all set.`;
    }
    find("lag-start").focus({ preventScroll: true });
  }

  function tap(when) {
    if (mode === null || when < startAt - BEAT_MILLISECONDS / 2) {
      return;
    }
    errors.push(when - beatTime(startAt, nearestBeat(startAt, when)));
    drawTaps();
    if (mode === "tapping" && errors.length === TAP_COUNT) {
      finish();
    }
  }

  function onPointerDown(event) {
    if (event.button !== 0) {
      return;
    }
    lastPressAt = event.timeStamp;
    tap(event.timeStamp);
  }
  function onKeyDown(event) {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      lastPressAt = event.timeStamp;
      tap(event.timeStamp);
    }
    event.stopPropagation();
  }
  // Only for helpers that click without a finger or a key.
  function onTapClick(event) {
    if (event.timeStamp - lastPressAt > 700) {
      tap(event.timeStamp);
    }
  }
  function onClick(event) {
    const button = event.target.closest("button");
    if (button === null) {
      return;
    }
    pulse.unlock();
    if (button === find("lag-start")) {
      begin("tapping");
    } else if (button === find("lag-test") && mode === "trying") {
      stop();
    } else if (button === find("lag-test")) {
      begin("trying");
    }
  }
  function onSlide() {
    setLag(Number(slider.value), true);
    drawTaps();
  }
  tapButton.addEventListener("pointerdown", onPointerDown);
  tapButton.addEventListener("keydown", onKeyDown);
  tapButton.addEventListener("click", onTapClick);
  card.addEventListener("click", onClick);
  slider.addEventListener("input", onSlide);
  showLag();

  return {
    stop,
    destroy() {
      stop();
      pulse.destroy();
      card.remove();
    },
  };
}

// The switches of the count: its clicks with their own volume, and the buzz where there is one.
// onChange() is called after every change.
export function mountCountSwitches(element, { onChange = () => {} } = {}) {
  cardCount += 1;
  const id = `iatrosVolume${cardCount}`;
  const holder = document.createElement("div");
  holder.className = "it-switches";
  holder.innerHTML = `
    <button type="button" class="btn btn-quiet" role="switch" data-click-switch>Hear the count <span aria-hidden="true"></span></button>
    <label class="it-slider" for="${id}" data-click-volume><span>Count volume</span><input type="range" id="${id}" min="0" max="100" step="5"></label>
    <button type="button" class="btn btn-quiet" role="switch" data-buzz-switch>Feel the count <span aria-hidden="true"></span></button>`;
  element.appendChild(holder);
  const clickSwitch = holder.querySelector("[data-click-switch]");
  const buzzSwitch = holder.querySelector("[data-buzz-switch]");
  const volumeBox = holder.querySelector("[data-click-volume]");
  const volumeSlider = volumeBox.querySelector("input");
  buzzSwitch.hidden = !canBuzz();

  function setSwitch(button, isOn) {
    button.setAttribute("aria-checked", String(isOn));
    let word = "Off";
    if (isOn) {
      word = "On";
    }
    button.querySelector("span").textContent = word;
  }
  function show() {
    const settings = readCountSettings();
    setSwitch(clickSwitch, isClickWanted());
    setSwitch(buzzSwitch, settings.isBuzzOn);
    volumeBox.hidden = !isClickWanted();
    volumeSlider.value = String(Math.round(settings.volume * 100));
  }
  function onClick(event) {
    if (event.target.closest("[data-click-switch]") !== null) {
      saveCountSettings({ isClickOn: !isClickWanted() });
    } else if (event.target.closest("[data-buzz-switch]") !== null) {
      saveCountSettings({ isBuzzOn: !readCountSettings().isBuzzOn });
    } else {
      return;
    }
    show();
    onChange();
  }
  function onSlide() {
    saveCountSettings({ volume: Number(volumeSlider.value) / 100 });
    onChange();
  }
  holder.addEventListener("click", onClick);
  volumeSlider.addEventListener("input", onSlide);
  show();
  return {
    show,
    destroy() {
      holder.remove();
    },
  };
}
