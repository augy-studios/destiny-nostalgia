// Remembers when Destinillion's 3D journey was too much for this device, so
// that the next game starts with a lighter one. Used by the loading screen, the
// play screen and the 3D view.
//
// What the game uses:
//   checkLastVisit()          before a game loads: works out whether the last
//                             visit ended in a crash
//   wantedClass()             the device class the journey should start in
//   startWatching(className)  the journey is loading or being played
//   stopWatching()            it is over, or the player left
//   noteTrouble(kind)         "crash" (this file only) or "slow" (the play
//                             screen: a run that stayed slow at half sharpness)
//   currentTrouble()          { steps }: how many classes lighter to go
//
// A crashed tab can say nothing, so a marker is left in the browser while the
// journey runs and taken away whenever it ends or goes out of sight (a phone
// that closes a hidden tab has not crashed). A marker still there next time
// means a crash, unless another open tab holds the Web Lock of the same name.
//
// Browser storage (localStorage), written and read only here:
//   destinycorridors.destinillion.flying   the marker: { [tab id]: { className } },
//       one entry for each tab with a journey on, so that none removes another's
//   destinycorridors.destinillion.lighter  { steps, crashes, until, quality }:
//       how many classes lighter to go, the crashes counted toward the next
//       step, when to try one class up again (ms), and the graphics quality it
//       was noted at (picking another quality starts afresh)

import { graphicsQuality } from "../graphics-quality.js";
import { classFor, lighterClass, readDeviceFacts } from "./space/device.js";

const FLYING_KEY = "destinycorridors.destinillion.flying";
const LIGHTER_KEY = "destinycorridors.destinillion.lighter";
// How long a device stays a class lighter before the next one up is tried.
const LIGHTER_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;
// Crashes before going a class lighter. A computer's tab can crash for many
// reasons, so there one is not enough.
const CRASHES_ON_TOUCH = 1;
const CRASHES_ON_COMPUTER = 2;
// The class that draws nothing in 3D, so nothing there can crash.
const STILL_CLASS = "still";

// What this tab's entry in the marker is called.
const TAB_ID = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// The class being watched, or null while no journey is on.
let watchedClass = null;
// Whether this journey was already noted as slow (it counts once).
let isSlowNoted = false;
// Lets go of the Web Lock held while watching.
let releaseLock = null;
// The check of the last visit that is running, or null.
let checking = null;

// Reads a JSON object from localStorage, or null when there is none or the
// browser will not let the page read its storage.
function readStored(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (typeof value === "object") {
      return value;
    }
  } catch {
    // Nothing usable there.
  }
  return null;
}

// Saves an object in localStorage, or removes the entry when it is null. A
// browser that refuses storage just forgets.
function writeStored(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Nothing to do.
  }
}

// The device class the journey should start in now: the device's own, or a
// lighter one after trouble.
export function wantedClass() {
  return classFor({ trouble: currentTrouble() });
}

// The kept trouble, tidied: { steps, crashes, until, quality }. After its 30
// days one step is taken back, and the 30 days start again.
function readLighter() {
  const nothing = { steps: 0, crashes: 0, until: 0, quality: graphicsQuality() };
  const stored = readStored(LIGHTER_KEY);
  if (stored === null) {
    return nothing;
  }
  const isWellFormed = Number.isInteger(stored.steps) && stored.steps >= 0 && Number.isInteger(stored.crashes) && Number.isFinite(stored.until);
  if (!isWellFormed || stored.quality !== graphicsQuality()) {
    writeStored(LIGHTER_KEY, null);
    return nothing;
  }
  if (Date.now() < stored.until) {
    return stored;
  }
  if (stored.steps <= 1) {
    writeStored(LIGHTER_KEY, null);
    return nothing;
  }
  const lessTrouble = { ...stored, steps: stored.steps - 1, crashes: 0, until: Date.now() + LIGHTER_MILLISECONDS };
  writeStored(LIGHTER_KEY, lessTrouble);
  return lessTrouble;
}

// How many classes lighter this device should go: { steps }, 0 for none.
export function currentTrouble() {
  return { steps: readLighter().steps };
}

// Notes one crash, and goes a class lighter once there were enough of them.
function noteCrash() {
  const trouble = readLighter();
  let crashesNeeded = CRASHES_ON_COMPUTER;
  if (readDeviceFacts(null).isTouch) {
    crashesNeeded = CRASHES_ON_TOUCH;
  }
  let steps = trouble.steps;
  let crashes = trouble.crashes + 1;
  if (crashes >= crashesNeeded) {
    steps = steps + 1;
    crashes = 0;
  }
  writeStored(LIGHTER_KEY, { steps, crashes, until: Date.now() + LIGHTER_MILLISECONDS, quality: trouble.quality });
}

// Notes that this journey stayed slow. It counts once, and never leads to the
// still view: slow is still playable.
function noteSlow() {
  if (watchedClass === null || isSlowNoted || lighterClass(watchedClass) === STILL_CLASS) {
    return;
  }
  isSlowNoted = true;
  const trouble = readLighter();
  writeStored(LIGHTER_KEY, { steps: trouble.steps + 1, crashes: 0, until: Date.now() + LIGHTER_MILLISECONDS, quality: trouble.quality });
}

// Notes trouble of a kind, "crash" or "slow", for the next game.
export function noteTrouble(kind) {
  if (kind === "crash") {
    noteCrash();
  } else if (kind === "slow") {
    noteSlow();
  }
}

// Whether another open tab is playing now (it holds the lock). A browser
// without Web Locks cannot say, which counts as no.
async function isPlayedInAnotherTab() {
  if (typeof navigator === "undefined" || navigator.locks === undefined) {
    return false;
  }
  try {
    const locks = await navigator.locks.query();
    return locks.held.some((lock) => {
      return lock.name === FLYING_KEY;
    });
  } catch {
    return false;
  }
}

// The entries of the marker, { [tab id]: { className } }.
function readMarker() {
  const marker = readStored(FLYING_KEY);
  if (marker === null) {
    return {};
  }
  return marker;
}

// Puts this tab's entry in the marker, or takes it out when it is null. The
// entries of other tabs stay.
function writeOwnEntry(entry) {
  const marker = readMarker();
  delete marker[TAB_ID];
  if (entry !== null) {
    marker[TAB_ID] = entry;
  }
  if (Object.keys(marker).length === 0) {
    writeStored(FLYING_KEY, null);
  } else {
    writeStored(FLYING_KEY, marker);
  }
}

// Looks for the marker of a visit that crashed, notes the crash and takes the
// marker away. Entries another tab left count only once no tab is playing: they
// may be that tab's own.
async function lookForCrash() {
  if (watchedClass !== null || Object.keys(readMarker()).length === 0) {
    return;
  }
  if (await isPlayedInAnotherTab()) {
    return;
  }
  // This tab may have started a journey meanwhile: the marker is then its own.
  if (watchedClass === null) {
    writeStored(FLYING_KEY, null);
    noteTrouble("crash");
  }
}

// Call before choosing a class (wantedClass): resolves once the last visit has
// been looked at. Calls at the same time share one look.
export function checkLastVisit() {
  if (checking === null) {
    checking = lookForCrash().finally(() => {
      checking = null;
    });
  }
  return checking;
}

// Leaves the marker while the page is in sight, and takes it away while it is not.
function markWhileVisible() {
  if (document.hidden) {
    writeOwnEntry(null);
  } else {
    writeOwnEntry({ className: watchedClass });
  }
}

// The page is being left (or put away by the browser): not a crash.
function unmark() {
  writeOwnEntry(null);
}

// Holds the lock that tells other tabs this one is playing, until releaseLock().
function holdLock() {
  if (navigator.locks === undefined) {
    return;
  }
  const whenReleased = new Promise((resolve) => {
    releaseLock = resolve;
  });
  navigator.locks
    .request(FLYING_KEY, { mode: "shared" }, () => {
      return whenReleased;
    })
    .catch(() => {
      // No lock: a second tab may then count a crash that was none.
    });
}

// The journey starts loading or playing in a class. Calling it again while it
// is on (the game after its loading screen) only takes over the class.
export function startWatching(className) {
  if (className === STILL_CLASS) {
    stopWatching();
    return;
  }
  const isNew = watchedClass === null;
  watchedClass = className;
  if (isNew) {
    isSlowNoted = false;
    document.addEventListener("visibilitychange", markWhileVisible);
    window.addEventListener("pagehide", unmark);
    window.addEventListener("pageshow", markWhileVisible);
    holdLock();
  }
  markWhileVisible();
}

// The journey is over, or the player left it.
export function stopWatching() {
  if (watchedClass === null) {
    return;
  }
  watchedClass = null;
  document.removeEventListener("visibilitychange", markWhileVisible);
  window.removeEventListener("pagehide", unmark);
  window.removeEventListener("pageshow", markWhileVisible);
  if (releaseLock !== null) {
    releaseLock();
    releaseLock = null;
  }
  unmark();
}
