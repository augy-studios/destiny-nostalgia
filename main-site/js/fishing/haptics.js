// Short vibrations for Fishing: a tick for every press, a double buzz when
// there is a fish to hook, and a longer one the rarer the catch. Android
// browsers can do this. Safari can't, so on an iPhone nothing happens, and
// everything a vibration says is also on screen.
//
// The player can turn it off in the pond menu (`vibration` in options.js).

import { fishingOptions } from "./options.js";

// Milliseconds: on, off, on and so on. Under about 10 many phones do nothing.
export const PATTERNS = {
  tap: [12],
  cast: [22],
  bite: [70, 50, 70],
  hook: [32],
  perfect: [25, 40, 50],
  miss: [18, 60, 18],
  pickup: [18],
  "catch-uncommon": [45],
  "catch-rare": [40, 45, 40],
  "catch-legendary": [40, 45, 40, 45, 70],
  "catch-exotic": [45, 40, 45, 40, 45, 40, 140],
};

// True on a device that can vibrate and is used by touch. Desktop Chrome has
// the function too, but nothing to shake.
export function canVibrate() {
  return typeof navigator.vibrate === "function" && window.matchMedia("(any-pointer: coarse)").matches;
}

// Plays one of PATTERNS, in place of one that is still going.
export function vibrate(name) {
  if (!canVibrate() || !fishingOptions.get().vibration) {
    return;
  }
  try {
    navigator.vibrate(PATTERNS[name]);
  } catch (error) {
    // Blocked by the browser or the page it is in: the game goes on without.
  }
}

// Gives every button, link and choice inside `element` a tick when it is
// used. Whatever matches `ownFeel` has a vibration of its own and is left
// alone. Returns a function that stops it.
export function tickOnClicks(element, ownFeel) {
  // Runs first (capture), so a switch that turns vibration off still ticks.
  function handleClick(event) {
    const control = event.target.closest("button, a, input, select, summary, [role='switch']");
    if (control !== null && !control.matches(ownFeel)) {
      vibrate("tap");
    }
  }
  element.addEventListener("click", handleClick, true);
  return function stopTicking() {
    element.removeEventListener("click", handleClick, true);
  };
}
