// Where Destinillion's 3D view waits between the loading screen, the game, the
// score page and the next game, so the planets are loaded only once.
//
// A "ship" here is one 3D view with everything around it:
//   { element, className, quality, view, viewPromise, job, isPrepared, ... }
// element is the .dn-scene it draws in, which moves from place to place with
// it; view is null until the view is there; job is the running preparing
// (view.prepareAll, see destinillion-journey.js), or null.
//
//   openShip(element, options)   makes one, drawing in an element on the page
//   prepareShip(ship, options)   loads every planet (never twice for one ship)
//   isShipReady(ship)            whether every planet is there at this moment
//   connectShip(ship, handlers)  who hears of stops passed and a lost 3D view
//   scrapShip(ship)              stops its loading and frees everything
//   parkShip(ship)               lets it wait here for the next screen
//   takeShip(className)          the waiting ship, or null; without a class name,
//                                whatever class it is
//   wakeShip(ship, options)      has a taken ship draw again, ready for a new run
//   holdReadyShip(className)     the waiting ship if it is finished, now held
//   releaseShip(ship)            a held ship was not picked up after all
//   emptyHangar()                frees the waiting ship, if there is one
//
// One ship waits at a time. It is freed after a few minutes, at once when a
// phone or tablet hides the page, and when the player leaves the game's page.
// A held ship (parkShip with isHeld) is on its way from the loading screen to
// the game: it stays on the page, and no clock runs on it.

import { graphicsQuality } from "../graphics-quality.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { readDeviceFacts } from "./space/device.js";

// How long a ship waits before it is freed: less on phones and tablets, where
// memory is short.
const WAIT_ON_COMPUTER_MILLISECONDS = 5 * 60 * 1000;
const WAIT_ON_TOUCH_MILLISECONDS = 2 * 60 * 1000;

// The waiting ship, whether it is held, and the timer that frees it.
let waitingShip = null;
let isWaitingShipHeld = false;
let waitingTimer = null;

// Makes a 3D view in `element`, an empty .dn-scene that is on the page.
// options: className (a device class), startDistance, isReduced, and
// isOverviewOnly for the score page's map alone (never kept). waitsForWorlds:
// false has the view there at once, black until prepareShip is through; else it
// comes with the worlds round the ship, for a game that starts on it. The ship's
// viewPromise resolves to the view, or to null when it could not be made or the
// ship was scrapped meanwhile; it never rejects.
export function openShip(element, { className, startDistance, isReduced, isOverviewOnly = false, waitsForWorlds = true }) {
  const ship = {
    element,
    className,
    quality: graphicsQuality(),
    isOverviewOnly,
    view: null,
    viewPromise: null,
    job: null,
    // How far the preparing has got, 0 to 1.
    share: 0,
    isPrepared: false,
    isQuiet: false,
    isResting: false,
    isScrapped: false,
    hasFailed: false,
    onStep: null,
    handlers: { onArrive: null, onViewChange: null },
    abortController: new AbortController(),
  };
  ship.viewPromise = import("./destinillion-journey.js")
    .then((journeyModule) => {
      return journeyModule.createJourneyScene(element, {
        deviceClass: className,
        reducedMotion: isReduced,
        startDistance,
        overviewOnly: isOverviewOnly,
        waitsForWorlds,
        onArrive: (stop) => {
          if (ship.handlers.onArrive !== null) {
            ship.handlers.onArrive(stop);
          }
        },
        onViewChange: (isWebGl) => {
          if (ship.handlers.onViewChange !== null) {
            ship.handlers.onViewChange(isWebGl);
          }
        },
      });
    })
    .then((view) => {
      if (ship.isScrapped) {
        view.dispose();
        return null;
      }
      ship.view = view;
      if (ship.isResting) {
        view.pause();
      }
      return view;
    })
    .catch((error) => {
      console.warn("[destinillion] the journey view could not start", error);
      ship.hasFailed = true;
      return null;
    });
  return ship;
}

// Loads and builds everything the ship's view will ever show, and then has the
// files kept for offline play (only then: the worker fetches for itself, and at
// the same time that would be every file twice). onStep({ share, label, done, total })
// hears how far it is, or null; isQuiet says a game is being played meanwhile, so the
// view works only while the ship rests. Called again for the same ship, the job
// that is running goes on with the new onStep and isQuiet. A view that lost its
// graphics loads everything over again, and a call then waits for that. The promise
// always settles; afterwards isShipReady(ship) says whether all is there.
export function prepareShip(ship, { isQuiet, onStep = null }) {
  ship.onStep = onStep;
  if (ship.job === null) {
    ship.isQuiet = isQuiet;
    if (isShipReady(ship)) {
      return Promise.resolve();
    }
    ship.isPrepared = false;
    ship.job = runJob(ship).finally(() => {
      ship.job = null;
    });
    return ship.job;
  }
  if (ship.isQuiet !== isQuiet) {
    ship.isQuiet = isQuiet;
    if (ship.view !== null) {
      askView(ship).catch(() => {
        // The first call's promise says how the job went.
      });
    }
  }
  return ship.job;
}

// Whether a ship's planets are all there now. The view is asked too: after it lost
// its graphics it has everything to load again, though the job was finished once.
export function isShipReady(ship) {
  return ship.view !== null && ship.isPrepared && ship.view.isPrepared();
}

// Asks the view to prepare everything, or tells a running job of a new isQuiet.
function askView(ship) {
  return ship.view.prepareAll({
    isQuiet: ship.isQuiet,
    signal: ship.abortController.signal,
    onStep: (step) => {
      ship.share = step.share;
      if (ship.onStep !== null) {
        ship.onStep(step);
      }
    },
  });
}

// The job of prepareShip, from waiting for the view to keeping the files.
async function runJob(ship) {
  const view = await ship.viewPromise;
  if (view === null) {
    return;
  }
  try {
    await askView(ship);
  } catch (error) {
    if (!ship.isScrapped) {
      console.warn("[destinillion] the planets could not all be loaded", error);
    }
  }
  if (ship.isScrapped) {
    return;
  }
  ship.isPrepared = view.isPrepared();
  const journeyModule = await import("./destinillion-journey.js");
  warmDestinillionAssets(journeyModule.offlineFiles(ship.className));
}

// Says who hears of the ship's news from now on: onArrive(stop) for each stop
// passed, and onViewChange(isWebGl) when the 3D view was lost or came back.
export function connectShip(ship, { onArrive = null, onViewChange = null }) {
  ship.handlers = { onArrive, onViewChange };
}

// Stops the ship's loading and frees everything it holds. Safe to call twice.
export function scrapShip(ship) {
  if (ship.isScrapped) {
    return;
  }
  ship.isScrapped = true;
  ship.onStep = null;
  connectShip(ship, {});
  ship.abortController.abort();
  if (ship.view !== null) {
    ship.view.dispose();
    ship.view = null;
  }
  // Something may hold on to this ship for a while yet (the page remembers the last
  // button pressed): it must not keep the whole view in memory with it.
  ship.viewPromise = Promise.resolve(null);
  ship.element.remove();
}

// Whether a ship can be kept at all: one that is not freed, and was not made for the
// score page's map alone.
function isKeepable(ship) {
  return !ship.isScrapped && !ship.isOverviewOnly;
}

// Whether a ship can be used for another game in a device class: one made for that
// class and the graphics quality of now, that has not lost its 3D view. One whose maps
// did not all load is given up as well, unless the browser is offline, where another
// try would find no more of them.
function isUsable(ship, className) {
  if (!isKeepable(ship) || ship.hasFailed) {
    return false;
  }
  if (ship.className !== className || ship.quality !== graphicsQuality()) {
    return false;
  }
  if (ship.view === null) {
    return true;
  }
  if (ship.view.isLost()) {
    return false;
  }
  return !ship.view.hasMissingMaps() || navigator.onLine === false;
}

// Whether the wait should be short and end when the page is hidden.
function isTouchDevice() {
  return readDeviceFacts(null).isTouch;
}

// A phone or tablet hid the page: a waiting ship is freed at once, before the
// browser closes the whole tab to get its memory.
function onVisibilityChange() {
  if (document.hidden && !isWaitingShipHeld && isTouchDevice()) {
    emptyHangar();
  }
}

// Takes the waiting ship off its spot, whatever comes next. Returns it or null.
function leaveSpot() {
  const ship = waitingShip;
  waitingShip = null;
  isWaitingShipHeld = false;
  if (waitingTimer !== null) {
    clearTimeout(waitingTimer);
    waitingTimer = null;
  }
  document.removeEventListener("visibilitychange", onVisibilityChange);
  return ship;
}

// Lets a ship wait for the next screen; one that waited before is freed. A
// held ship stays on the page and keeps drawing until it is taken or released;
// any other is paused and taken off the page (a paused view gives its drawing
// buffers back). A job that is still running goes on.
export function parkShip(ship, { isHeld = false } = {}) {
  const earlierShip = leaveSpot();
  if (earlierShip !== null && earlierShip !== ship) {
    scrapShip(earlierShip);
  }
  connectShip(ship, {});
  ship.onStep = null;
  // A held one goes on to its game whatever has happened: loading it anew would come
  // in the middle of the first prompt. One that lost its 3D view shows the still view
  // there, and another graphics quality counts from the next game on.
  let isWelcome = isUsable(ship, ship.className);
  if (isHeld) {
    isWelcome = isKeepable(ship);
  }
  if (!isWelcome) {
    scrapShip(ship);
    return;
  }
  waitingShip = ship;
  isWaitingShipHeld = isHeld;
  if (isHeld) {
    return;
  }
  ship.isResting = true;
  if (ship.view !== null) {
    ship.view.pause();
  }
  ship.element.remove();
  let waitMilliseconds = WAIT_ON_COMPUTER_MILLISECONDS;
  if (isTouchDevice()) {
    waitMilliseconds = WAIT_ON_TOUCH_MILLISECONDS;
  }
  waitingTimer = setTimeout(emptyHangar, waitMilliseconds);
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (document.hidden) {
    onVisibilityChange();
  }
}

// Hands over the waiting ship, or null when there is none for this device
// class (one that no longer fits is freed). The score page's map leaves the class
// out: after a run that stayed slow the next game wants a lighter ship, but this
// one can still draw the map. A held ship is handed over to its game even if it is of
// another class. Whoever takes it puts its element on the page and calls wakeShip.
export function takeShip(className = null) {
  const wasHeld = isWaitingShipHeld;
  const ship = leaveSpot();
  if (ship === null) {
    return null;
  }
  let wantedName = className;
  if (wantedName === null) {
    wantedName = ship.className;
  }
  let isWelcome = isUsable(ship, wantedName);
  if (wasHeld) {
    isWelcome = isKeepable(ship);
  }
  if (!isWelcome) {
    scrapShip(ship);
    return null;
  }
  return ship;
}

// Starts a taken ship drawing again, once its element is in its new place, as
// if its last run had never been: at `distance`, with nothing flown.
export function wakeShip(ship, { distance, isReduced }) {
  ship.isResting = false;
  if (ship.view === null) {
    return;
  }
  ship.view.setReducedMotion(isReduced);
  ship.view.resetRun();
  ship.view.jumpTo(distance);
  ship.view.resume();
  ship.view.resize();
}

// The waiting ship when it is finished and fits this device class, else null.
// It is held from here on, so it can't be freed while the game's ticket is
// asked for (see releaseShip).
export function holdReadyShip(className) {
  if (waitingShip === null || !isShipReady(waitingShip) || !isUsable(waitingShip, className)) {
    return null;
  }
  isWaitingShipHeld = true;
  if (waitingTimer !== null) {
    clearTimeout(waitingTimer);
    waitingTimer = null;
  }
  return waitingShip;
}

// The game a held ship was meant for did not start: it now waits like any
// other. Returns false, and does nothing, when it was taken.
export function releaseShip(ship) {
  if (waitingShip !== ship || !isWaitingShipHeld) {
    return false;
  }
  parkShip(ship);
  return true;
}

// Frees the waiting ship, if there is one.
export function emptyHangar() {
  const ship = leaveSpot();
  if (ship !== null) {
    scrapShip(ship);
  }
}
