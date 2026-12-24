// Checks what happens between pressing Play and the first prompt of
// Destinillion: when the loading screen is skipped, that its bar never goes back,
// how a crash or a slow run makes the next game lighter
// (js/play/destinillion-trouble.js), and that a party's clock may start again
// after loading, and which 3D views the next game may use (js/play/destinillion-hangar.js).
// The browser's parts are small stand-ins.
// Run: node scripts/test-destinillion-start.mjs

import assert from "node:assert/strict";

let passed = 0;

// Runs one named check; prints ok or FAIL and sets the exit code on failure.
async function check(name, checkFunction) {
  try {
    await checkFunction();
    passed += 1;
    console.log(`ok   ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}\n${error.stack}`);
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// A small browser
// ---------------------------------------------------------------------------

const stored = new Map();
globalThis.localStorage = {
  getItem(key) {
    if (stored.has(key)) {
      return stored.get(key);
    }
    return null;
  },
  setItem(key, value) {
    stored.set(key, String(value));
  },
  removeItem(key) {
    stored.delete(key);
  },
};

// Something that takes listeners and can call them.
function createListenerHolder(extra) {
  const listeners = new Map();
  return {
    ...extra,
    addEventListener(type, listener) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      if (listeners.has(type)) {
        listeners.get(type).delete(listener);
      }
    },
    fire(type) {
      if (listeners.has(type)) {
        for (const listener of listeners.get(type)) {
          listener();
        }
      }
    },
  };
}

// A WebGL 2 context good enough for space/device.js to read a strong device from.
const graphics = {
  MAX_TEXTURE_SIZE: 1,
  getParameter() {
    return 16384;
  },
  getExtension() {
    return null;
  },
};
globalThis.document = createListenerHolder({
  hidden: false,
  documentElement: {
    setAttribute() {},
    getAttribute() {
      return null;
    },
  },
  getElementById() {
    return null;
  },
  createElement() {
    return {
      getContext() {
        return graphics;
      },
    };
  },
});
globalThis.window = createListenerHolder({ devicePixelRatio: 2 });
globalThis.screen = { width: 390, height: 844 };
let isTouch = false;
globalThis.matchMedia = () => {
  return { matches: isTouch };
};
let isLockHeldElsewhere = false;
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: {
    platform: "Linux x86_64",
    userAgent: "Mozilla/5.0 (X11; Linux x86_64)",
    maxTouchPoints: 0,
    deviceMemory: 8,
    locks: {
      async query() {
        if (isLockHeldElsewhere) {
          return { held: [{ name: "destinycorridors.destinillion.flying" }] };
        }
        return { held: [] };
      },
      request(name, options, whenHeld) {
        return Promise.resolve(whenHeld());
      },
    },
  },
});

const { holdReadyShip, isShipReady, parkShip, prepareShip, scrapShip, takeShip } = await import("../main-site/js/play/destinillion-hangar.js");
const { canKeptRunWait, createProgress, shouldGoStraightOn } = await import("../main-site/js/play/destinillion-loading.js");
const { GameSession } = await import("../main-site/js/engine/session.js");
const { newSeed } = await import("../main-site/js/engine/seed.js");
const { getGame } = await import("../main-site/js/games/index.js");
const { getSettings, saveSettings } = await import("../main-site/js/settings.js");

// A copy of destinillion-trouble.js with nothing remembered, as after opening the
// page again. Its device facts are remembered by space/device.js, so the kind of
// device is changed through `isTouch` before the first copy that needs it.
let copyCount = 0;
function openTroubleAgain() {
  copyCount += 1;
  return import(`../main-site/js/play/destinillion-trouble.js?copy=${copyCount}`);
}

// ---------------------------------------------------------------------------
// When the loading screen is skipped
// ---------------------------------------------------------------------------

const PROMPT_TOTAL = 8;
const LOCK = [6000, "a", { lock: true }];
const NEXT = [9000, "a", { next: true }];
const NAME = [5000, "a", { a: "Thorn" }];
const REVEAL = { distance: 500 };
const HOUR_MILLISECONDS = 60 * 60 * 1000;
const LATER = Date.now() + 5 * HOUR_MILLISECONDS;

await check("a kept run with an open prompt can't wait", () => {
  assert.equal(canKeptRunWait({ log: [], extra: {} }, PROMPT_TOTAL), false, "nothing tried yet");
  assert.equal(canKeptRunWait({ log: [NAME], extra: { reveals: [] } }, PROMPT_TOTAL), false, "after a wrong name");
  assert.equal(canKeptRunWait({ log: [NAME, LOCK, NEXT], extra: { reveals: [REVEAL] } }, PROMPT_TOTAL), false, "a later prompt");
  assert.equal(canKeptRunWait({ log: [NAME, LOCK, NEXT, NAME], extra: { reveals: [REVEAL] } }, PROMPT_TOTAL), false, "a later prompt, after a wrong name");
});

await check("a kept run whose last lock has no reveal can't wait", () => {
  assert.equal(canKeptRunWait({ log: [NAME, LOCK], extra: { reveals: [] } }, PROMPT_TOTAL), false);
  assert.equal(canKeptRunWait({ log: [NAME, LOCK], extra: null }, PROMPT_TOTAL), false);
  assert.equal(canKeptRunWait({ log: [NAME, LOCK, NEXT, LOCK], extra: { reveals: [REVEAL] } }, PROMPT_TOTAL), false);
});

await check("a kept run between two prompts can wait", () => {
  assert.equal(canKeptRunWait({ log: [NAME, LOCK], extra: { reveals: [REVEAL] }, until: LATER }, PROMPT_TOTAL), true);
});

await check("a kept run can't wait shortly before the reset", () => {
  const kept = { log: [NAME, LOCK], extra: { reveals: [REVEAL] }, until: Date.now() + HOUR_MILLISECONDS / 12 };
  assert.equal(canKeptRunWait(kept, PROMPT_TOTAL), false);
});

await check("a kept run that is over can't wait", () => {
  assert.equal(canKeptRunWait({ log: [NAME, LOCK], extra: { reveals: [REVEAL] }, until: LATER }, 1), false);
});

await check("when a game goes straight on", () => {
  const ordinary = { isShipReady: false, className: "phone", isDaily: true, isOnline: true, isPlayedToday: false, keptRun: null, promptTotal: 0 };
  assert.equal(shouldGoStraightOn(ordinary), false, "an ordinary Daily gets the screen");
  assert.equal(shouldGoStraightOn({ ...ordinary, isShipReady: true }), true, "the view is ready");
  assert.equal(shouldGoStraightOn({ ...ordinary, className: "still" }), true, "nothing to draw");
  assert.equal(shouldGoStraightOn({ ...ordinary, isOnline: false }), true, "the Daily offline");
  assert.equal(shouldGoStraightOn({ ...ordinary, isPlayedToday: true }), true, "the Daily played already");
  assert.equal(shouldGoStraightOn({ ...ordinary, isDaily: false, isOnline: false, isPlayedToday: true }), false, "Unlimited offline");
  assert.equal(shouldGoStraightOn({ ...ordinary, keptRun: { log: [], extra: {} }, promptTotal: PROMPT_TOTAL }), true, "a kept run with its clock running");
  assert.equal(shouldGoStraightOn({ ...ordinary, keptRun: { log: [NAME, LOCK], extra: { reveals: [REVEAL] }, until: LATER }, promptTotal: PROMPT_TOTAL }), false, "a kept run that can wait");
});

// ---------------------------------------------------------------------------
// The bar
// ---------------------------------------------------------------------------

await check("the bar never goes back", () => {
  const progress = createProgress();
  assert.equal(progress.value(), 0);
  let highest = 0;
  // The second half is a view that started again in a lighter class.
  for (const share of [0.1, 0.4, 0.35, 0.7, 0, 0.2, NaN, 0.71, 2]) {
    progress.take(share);
    assert.ok(progress.value() >= highest, `went back at ${share}`);
    assert.ok(progress.value() <= 1);
    highest = progress.value();
  }
  progress.finish();
  assert.equal(progress.value(), 1);
  assert.equal(progress.take(0.5), false, "a late step moves nothing");
});

// ---------------------------------------------------------------------------
// Crashes and slow runs
// ---------------------------------------------------------------------------

const FLYING = "destinycorridors.destinillion.flying";
const LIGHTER = "destinycorridors.destinillion.lighter";

await check("a normal end, a hidden page and a closed page are no crash", async () => {
  const trouble = await openTroubleAgain();
  trouble.startWatching("computer");
  assert.ok(stored.has(FLYING), "the marker is there while playing");
  document.hidden = true;
  document.fire("visibilitychange");
  assert.ok(!stored.has(FLYING), "not while the page is hidden");
  document.hidden = false;
  document.fire("visibilitychange");
  assert.ok(stored.has(FLYING), "back in sight");
  window.fire("pagehide");
  assert.ok(!stored.has(FLYING), "not after leaving the page");
  trouble.startWatching("computer");
  trouble.stopWatching();
  assert.ok(!stored.has(FLYING), "not after the game");
  document.fire("visibilitychange");
  assert.ok(!stored.has(FLYING), "and nothing brings it back");
  assert.equal(trouble.currentTrouble().steps, 0);
});

await check("nothing is watched in the still view", async () => {
  const trouble = await openTroubleAgain();
  trouble.startWatching("still");
  assert.ok(!stored.has(FLYING));
});

await check("another tab that is playing is no crash", async () => {
  stored.set(FLYING, JSON.stringify({ "tab-other": { className: "computer" } }));
  isLockHeldElsewhere = true;
  const trouble = await openTroubleAgain();
  await trouble.checkLastVisit();
  assert.equal(trouble.currentTrouble().steps, 0);
  assert.ok(!stored.has(LIGHTER), "not even counted");
  assert.ok(stored.has(FLYING), "the other tab keeps its marker");
  // This tab starts and ends a journey too, while the other one is still flying.
  const before = stored.get(FLYING);
  trouble.startWatching("computer");
  assert.notEqual(stored.get(FLYING), before, "both tabs are marked");
  trouble.stopWatching();
  assert.equal(stored.get(FLYING), before, "only its own mark goes");
  isLockHeldElsewhere = false;
  stored.clear();
});

// Leaves the marker of a visit that crashed, and opens the page again.
async function crashOnce() {
  stored.set(FLYING, JSON.stringify({ "tab-crashed": { className: "computer" } }));
  const trouble = await openTroubleAgain();
  await Promise.all([trouble.checkLastVisit(), trouble.checkLastVisit()]);
  assert.ok(!stored.has(FLYING), "a crash is counted once");
  return trouble;
}

await check("two crashes on a computer mean one class lighter", async () => {
  let trouble = await crashOnce();
  assert.equal(trouble.currentTrouble().steps, 0);
  assert.equal(trouble.wantedClass(), "computer");
  trouble = await crashOnce();
  assert.equal(trouble.currentTrouble().steps, 1);
  assert.equal(trouble.wantedClass(), "modest");
});

await check("30 days later one class up is tried again", async () => {
  await crashOnce();
  let trouble = await crashOnce();
  assert.equal(trouble.currentTrouble().steps, 2);
  const realNow = Date.now;
  const dayMilliseconds = 24 * 60 * 60 * 1000;
  try {
    Date.now = () => {
      return realNow() + 29 * dayMilliseconds;
    };
    assert.equal(trouble.currentTrouble().steps, 2, "not yet");
    Date.now = () => {
      return realNow() + 31 * dayMilliseconds;
    };
    assert.equal(trouble.currentTrouble().steps, 1);
    assert.equal(trouble.currentTrouble().steps, 1, "one at a time");
    Date.now = () => {
      return realNow() + 62 * dayMilliseconds;
    };
    assert.equal(trouble.currentTrouble().steps, 0);
    assert.ok(!stored.has(LIGHTER));
  } finally {
    Date.now = realNow;
  }
});

await check("picking another quality forgets the trouble", async () => {
  await crashOnce();
  const trouble = await crashOnce();
  assert.equal(trouble.currentTrouble().steps, 1);
  saveSettings({ graphics_quality: "medium" });
  assert.equal(trouble.currentTrouble().steps, 0);
  saveSettings({ graphics_quality: "ultra" });
  assert.equal(trouble.currentTrouble().steps, 0, "for good");
});

await check("a slow run counts once, and never leads to the still view", async () => {
  const trouble = await openTroubleAgain();
  trouble.noteTrouble("slow");
  assert.equal(trouble.currentTrouble().steps, 0, "nothing is running");
  trouble.startWatching("computer");
  trouble.noteTrouble("slow");
  trouble.noteTrouble("slow");
  assert.equal(trouble.currentTrouble().steps, 1);
  trouble.stopWatching();
  trouble.startWatching("light");
  trouble.noteTrouble("slow");
  assert.equal(trouble.currentTrouble().steps, 1);
  trouble.stopWatching();
  stored.clear();
});

await check("on a phone every crash counts, down to the still view", async () => {
  isTouch = true;
  // A fresh copy of the facts, as the kind of device never changes by itself.
  const device = await import("../main-site/js/play/space/device.js");
  device.readDeviceFacts(null).isTouch = true;
  const classes = [];
  for (let crashIndex = 0; crashIndex < 4; crashIndex += 1) {
    const trouble = await crashOnce();
    classes.push(trouble.wantedClass());
  }
  assert.deepEqual(classes, ["phone", "light", "still", "still"]);
});

// ---------------------------------------------------------------------------
// Which 3D view the next game may use
// ---------------------------------------------------------------------------

// A ship with a pretended view, finished unless `state` is changed.
function createTestShip() {
  const state = { isPrepared: true, isLost: false, hasMissingMaps: false, askedFor: 0 };
  const view = {
    isPrepared() {
      return state.isPrepared;
    },
    isLost() {
      return state.isLost;
    },
    hasMissingMaps() {
      return state.hasMissingMaps;
    },
    async prepareAll() {
      state.askedFor += 1;
      state.isPrepared = true;
    },
    pause() {},
    dispose() {},
  };
  const ship = {
    element: { remove() {} },
    className: "computer",
    quality: getSettings().graphics_quality,
    isOverviewOnly: false,
    view,
    viewPromise: Promise.resolve(view),
    job: null,
    share: 1,
    isPrepared: true,
    isQuiet: false,
    isResting: false,
    isScrapped: false,
    hasFailed: false,
    onStep: null,
    handlers: {},
    abortController: new AbortController(),
  };
  return { ship, state };
}

await check("a view that is loading again after a loss is not ready", async () => {
  const { ship, state } = createTestShip();
  parkShip(ship);
  assert.equal(holdReadyShip("computer"), ship, "finished");
  assert.equal(takeShip("computer"), ship);
  state.isPrepared = false;
  parkShip(ship);
  assert.equal(isShipReady(ship), false);
  assert.equal(holdReadyShip("computer"), null, "the loading screen comes first");
  assert.equal(takeShip("computer"), ship, "but goes on with the same view");
  const steps = prepareShip(ship, { isQuiet: false });
  assert.equal(state.askedFor, 0, "it waits for the view first");
  await steps;
  assert.equal(state.askedFor, 1);
  assert.equal(isShipReady(ship), true);
  await prepareShip(ship, { isQuiet: true });
  assert.equal(state.askedFor, 1, "nothing is loaded twice");
  scrapShip(ship);
  assert.equal(await ship.viewPromise, null, "nobody can reach the freed view");
});

await check("a view with a lost picture or missing maps is not kept, but a held one goes to its game", () => {
  for (const name of ["isLost", "hasMissingMaps"]) {
    const { ship, state } = createTestShip();
    state[name] = true;
    parkShip(ship, { isHeld: true });
    assert.equal(takeShip("computer"), ship, `held, ${name}`);
    parkShip(ship);
    assert.equal(takeShip("computer"), null, `for the next game, ${name}`);
  }
  const { ship } = createTestShip();
  parkShip(ship, { isHeld: true });
  ship.quality = "another";
  assert.equal(takeShip("computer"), ship, "held, with another quality picked meanwhile");
  parkShip(ship);
  assert.equal(takeShip("computer"), null, "the new quality counts from the next game on");
});

// ---------------------------------------------------------------------------
// A party's clock
// ---------------------------------------------------------------------------

await check("a party's clock starts again after loading, and only before the first move", () => {
  const definition = getGame("destinillion-unlimited");
  const context = { v: 1, m: "u", n: 7, s: newSeed(definition.code).text, t: 25 };
  let now = 0;
  const session = new GameSession(definition, newSeed(definition.code), context, {
    clock: () => {
      return now;
    },
  });
  now = 40000;
  assert.equal(session.elapsed(), 40000);
  assert.equal(session.restartClock(), true);
  assert.equal(session.elapsed(), 0);
  now = 45000;
  assert.equal(session.act({ a: "Thorn" }), true);
  assert.equal(session.restartClock(), false, "its log has begun");
  assert.equal(session.elapsed(), 5000);
});

if (process.exitCode === undefined) {
  console.log(`\nall ${passed} checks passed`);
}
