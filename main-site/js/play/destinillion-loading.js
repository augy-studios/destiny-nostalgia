// Destinillion's loading screen: it gets every planet, texture and effect of the
// route ready before the game begins, so nothing has to load during a flight.
// It comes before the ticket is asked for: no clock runs and today's go is not
// used while it shows.
//
//   shouldGoStraightOn(facts)   whether a game should start with no screen
//   canKeptRunWait(kept, total) whether a run carried on can wait for it
//   createProgress()            the bar's value, which never goes back
//   showLoading(options)        the screen itself
//
// The screen shows the real journey box (.dn-journey) with a dark layer over it
// while the 3D view draws its test pictures, and beside it (below it on a phone)
// a panel with a few tips and the buttons. The finished view goes to the
// hangar (destinillion-hangar.js), where the game picks it up.

import { graphicsQuality } from "../graphics-quality.js";
import { getSettings } from "../settings.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { layerFiles } from "./destinillion-audio.js";
import { SOUND_LEVELS } from "../sound.js";
import { connectShip, isShipReady, openShip, parkShip, prepareShip, releaseShip, scrapShip, takeShip, wakeShip } from "./destinillion-hangar.js";
import { startWatching, stopWatching, wantedClass } from "./destinillion-trouble.js";

// The screen stays away when loading is over this quickly, and once it shows
// it stays at least this long, so it never just flickers by.
const SHOW_AFTER_MILLISECONDS = 300;
const SHOW_AT_LEAST_MILLISECONDS = 500;
// "Start anyway" is offered after this long, or sooner when nothing moves.
const OFFER_AFTER_MILLISECONDS = 12000;
const OFFER_WHEN_STUCK_MILLISECONDS = 6000;
// How often that is looked at, and whether a dialog has opened or closed.
const CHECK_MILLISECONDS = 500;
// Loading that took longer than this ends with a Start button, in a party too,
// because the player may have looked away and the first prompt's clock starts at once.
const START_ALONE_WITHIN_MILLISECONDS = 4000;
// A kept run with less time than this left before the reset doesn't wait.
const KEPT_RUN_SPARE_MILLISECONDS = 10 * 60 * 1000;
// The sounds are small: they never hold the start up longer than this.
const SOUND_WAIT_MILLISECONDS = 3000;
// Where the short sounds are.
const SOUND_FOLDER = "/sounds/destinillion/";
// The share of the bar that stands for starting the 3D view itself, before it
// can say how far it is.
const OPENING_SHARE = 0.04;

const FIRST_LABEL = "Fetching the planets";
const LAST_LABEL = "All set";

// What the panel says once the wait is over: as it should be, with maps that did not
// load, and without a 3D view.
const READY_NOTE = "The planets are up and your ship's fuelled. Press Start when you're ready.";
const PLAIN_NOTE = "Some planets didn't load, so they'll look a bit plain. You can still play. Press Start when you're ready.";
const STILL_NOTE = "Your browser can't show the 3D planets right now, but the game plays just the same. Press Start when you're ready.";

// Any dialog of the site that is open.
const OPEN_DIALOG = ".modal-backdrop:not(.hidden), dialog[open]";

// What to know before the first flight, while the planets load.
const TIPS = [
  "The rarer your answer, the further you fly.",
  "Wrong guess? Just try again until the clock runs out.",
  "Typos and nicknames are fine.",
];

// ---------------------------------------------------------------------------
// When to skip the screen
// ---------------------------------------------------------------------------

// Whether a kept Daily run can wait for the loading screen, or has to go on at
// once. kept is the stored run ({ log, extra, until }, js/engine/client.js) and
// promptTotal how many prompts it has. It cannot wait when
//   - its day is nearly over: after the reset it can't be carried on.
//   - a prompt is open: no { lock } since the last { next } (or the start). Its
//     time is running. A wrong name is logged too, so the last entry alone
//     does not tell.
//   - its last lock has no reveal kept: the lock may never have reached the
//     server, which refuses an answer that comes too late.
//   - every prompt is locked: the score still has to be sent before the reset.
export function canKeptRunWait(kept, promptTotal) {
  if (kept.until - Date.now() < KEPT_RUN_SPARE_MILLISECONDS) {
    return false;
  }
  let lockedCount = 0;
  let isPromptOpen = true;
  for (const entry of kept.log) {
    const action = entry[2];
    if (action !== null && typeof action === "object") {
      if (action.lock === true) {
        lockedCount += 1;
        isPromptOpen = false;
      } else if (action.next === true) {
        isPromptOpen = true;
      }
    }
  }
  if (isPromptOpen || lockedCount >= promptTotal) {
    return false;
  }
  if (kept.extra === null || typeof kept.extra !== "object" || !Array.isArray(kept.extra.reveals)) {
    return false;
  }
  return Boolean(kept.extra.reveals[lockedCount - 1]);
}

// Whether a game should start without the loading screen. facts:
//   isShipReady    a finished 3D view is waiting in the hangar
//   className      the device class; "still" draws nothing in 3D
//   isDaily        it is the Daily set, isOnline: the browser is online
//   isPlayedToday  this browser has already played today's set
//   keptRun        the kept run this start carries on, or null, and
//   promptTotal    how many prompts that run has
export function shouldGoStraightOn({ isShipReady, className, isDaily, isOnline, isPlayedToday, keptRun, promptTotal }) {
  if (isShipReady || className === "still") {
    return true;
  }
  if (isDaily && (!isOnline || isPlayedToday)) {
    return true;
  }
  return keptRun !== null && !canKeptRunWait(keptRun, promptTotal);
}

// ---------------------------------------------------------------------------
// The bar
// ---------------------------------------------------------------------------

// The bar's value, 0 to 1. take(share) moves it to how far the 3D view says it
// is and returns whether it moved; it never goes back, not even when the view
// starts again in a lighter class. finish() fills it.
export function createProgress() {
  let value = 0;
  // Moves the bar up to a value, never down.
  function raiseTo(newValue) {
    if (!Number.isFinite(newValue) || newValue <= value) {
      return false;
    }
    value = Math.min(1, newValue);
    return true;
  }
  return {
    value() {
      return value;
    },
    take(share) {
      return raiseTo(OPENING_SHARE + Math.min(1, share) * (1 - OPENING_SHARE));
    },
    finish() {
      raiseTo(1);
    },
  };
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// A Promise that resolves after a number of milliseconds.
function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// With sound on, fetches the flight's hum and the short sounds, so the first
// one is not late. Settles within SOUND_WAIT_MILLISECONDS, whatever happens.
function fetchSounds(signal) {
  if (getSettings().game_sound !== true) {
    return Promise.resolve();
  }
  const shortSounds = Object.keys(SOUND_LEVELS).map((name) => {
    return `${SOUND_FOLDER}${name}.mp3`;
  });
  const downloads = layerFiles()
    .concat(shortSounds)
    .map(async (path) => {
      const response = await fetch(path, { signal });
      await response.arrayBuffer();
    });
  return Promise.race([Promise.allSettled(downloads), wait(SOUND_WAIT_MILLISECONDS)]);
}

// The screen's HTML. title is the game's name, or "" in a party, which has its
// own head and way out (the Lobby button).
function screenHtml({ title, headingId }) {
  let headHtml = "";
  let backHtml = "";
  if (title !== "") {
    headHtml = `<header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(title)}</h1></div></header>`;
    backHtml = `<button class="btn btn-quiet" type="button" data-loading-back><span data-icon="chevronLeft"></span>Back</button>`;
  }
  const tipsHtml = TIPS.map((tip) => {
    return `<li>${escapeHtml(tip)}</li>`;
  }).join("");
  return `
    ${headHtml}
    <div class="dn dn-loading">
      <div class="dn-main">
        <div class="dn-journey">
          <div class="dn-scene" aria-hidden="true"></div>
          <div class="dn-loading-cover">
            <h2 class="dn-loading-heading" id="${headingId}" tabindex="-1">Getting the solar system ready</h2>
            <p class="dn-loading-label" aria-hidden="true">${FIRST_LABEL}</p>
            <div class="dn-loading-route">
              <div class="dn-loading-bar" role="progressbar" aria-labelledby="${headingId}" aria-valuemin="0" aria-valuemax="100"><span class="dn-loading-fill"></span></div>
              <span class="dn-loading-marker" aria-hidden="true"></span>
            </div>
            <p class="dn-loading-percent" aria-hidden="true"></p>
          </div>
        </div>
        <section class="dn-loading-side panel">
          <h2 class="panel-head dn-loading-side-heading">While you wait</h2>
          <div class="panel-body">
            <ul class="play-list dn-loading-tips">${tipsHtml}</ul>
            <p class="dn-loading-note" hidden></p>
            <div class="row dn-loading-actions">
              <button class="btn btn-primary" type="button" data-loading-start hidden><span data-icon="play"></span><span data-loading-start-text>Start</span></button>
              ${backHtml}
            </div>
          </div>
        </section>
      </div>
      <p class="visually-hidden" role="status" data-loading-status></p>
    </div>`;
}

// Shows the loading screen and gets the 3D view ready. options:
//   container       the element to draw it in (added at its end)
//   coveredPage     the start page to put away meanwhile, or null (a party)
//   title           the game's name for the page's head ("" in a party)
//   className       the device class (destinillion-trouble.js wantedClass)
//   startDistance   where the ship is (a run carried on starts further out)
//   isReduced       whether motion is reduced
//   signal          an AbortSignal: the page is being left
// Resolves to "cancelled" (Back, or the signal), with everything put back, or,
// when the game may begin, to { close }. The screen then still shows, without
// its buttons, while the ticket is asked for; close() takes it away and brings
// the start page back, and may be called whether or not the game started.
// It never resolves for a start while the player can't see it. Another graphics quality
// picked meanwhile in Settings has the view loaded again for that, on the same screen.
export function showLoading({ container, coveredPage, title, className, startDistance, isReduced, signal }) {
  return new Promise((resolve) => {
    const root = document.createElement("div");
    root.className = "play stack dn-loading-page is-waiting";
    const headingId = `dn-loading-${Math.random().toString(36).slice(2, 8)}`;
    root.innerHTML = screenHtml({ title, headingId });
    container.append(root);
    hydrateIcons(root);

    const loadingElement = root.querySelector(".dn-loading");
    const headingElement = root.querySelector(".dn-loading-heading");
    const labelElement = root.querySelector(".dn-loading-label");
    const barElement = root.querySelector(".dn-loading-bar");
    const fillElement = root.querySelector(".dn-loading-fill");
    const markerElement = root.querySelector(".dn-loading-marker");
    const percentElement = root.querySelector(".dn-loading-percent");
    const sideHeadingElement = root.querySelector(".dn-loading-side-heading");
    const noteElement = root.querySelector(".dn-loading-note");
    const startButton = root.querySelector("[data-loading-start]");
    const startTextElement = root.querySelector("[data-loading-start-text]");
    const backButton = root.querySelector("[data-loading-back]");
    const statusElement = root.querySelector("[data-loading-status]");
    const sceneSlot = root.querySelector(".dn-scene");
    const isParty = coveredPage === null;

    let progress = createProgress();
    const openedAt = performance.now();
    // When the screen came up, or null while it has not.
    let shownAt = null;
    let lastProgressAt = openedAt;
    // Whether the planets are all there (or as many as there will be).
    let isLoaded = false;
    // Counts the waits for the planets, so that one given up on says nothing more.
    let loadingRound = 0;
    // Whether the player has begun a game with this view before it was all there, and so
    // may do it again without being asked to wait.
    let hasStartedEarly = false;
    // Whether the player looked at something else at any time.
    let wasAway = false;
    // Whether this ended: the game may begin, or it was cancelled.
    let isOver = false;
    // The sounds being fetched.
    let sounds = null;
    let scrollBefore = 0;

    // The 3D view: one still loading from the last game, or a new one.
    let ship = takeShip(className);
    if (ship === null) {
      ship = openShip(sceneSlot, { className, startDistance, isReduced, waitsForWorlds: false });
    } else {
      hasStartedEarly = true;
      progress.take(ship.share);
      sceneSlot.replaceWith(ship.element);
      ship.element.removeAttribute("role");
      ship.element.removeAttribute("aria-label");
      ship.element.setAttribute("aria-hidden", "true");
      wakeShip(ship, { distance: startDistance, isReduced });
    }
    startWatching(className);

    // Whether the player can see the screen: the tab is in front, this page of the
    // site is the one that shows, and no dialog lies over it.
    function isSeen() {
      return !document.hidden && root.getClientRects().length > 0 && document.querySelector(OPEN_DIALOG) === null;
    }

    // The tab, the page or a dialog came or went.
    function onSeenChange() {
      if (!isSeen()) {
        wasAway = true;
      }
    }

    // Draws the bar and says what is being done.
    function paint(label) {
      const percent = Math.floor(progress.value() * 100);
      fillElement.style.transform = `scaleX(${progress.value()})`;
      markerElement.style.left = `${progress.value() * 100}%`;
      labelElement.textContent = label;
      percentElement.textContent = `${percent}%`;
      barElement.setAttribute("aria-valuenow", String(percent));
      barElement.setAttribute("aria-valuetext", `${percent} percent, ${label.charAt(0).toLowerCase()}${label.slice(1)}`);
    }

    // Puts the start page away and brings the screen up.
    function show() {
      if (isOver || shownAt !== null) {
        return;
      }
      shownAt = performance.now();
      if (coveredPage !== null) {
        scrollBefore = window.scrollY;
        coveredPage.inert = true;
        coveredPage.hidden = true;
      }
      root.classList.remove("is-waiting");
      if (!isParty) {
        window.scrollTo(0, 0);
      }
      // The focus has a screen reader say the heading, so nothing else needs to.
      if (document.querySelector(OPEN_DIALOG) === null) {
        headingElement.focus({ preventScroll: true });
      }
      if (hasStartedEarly && !isLoaded) {
        offerStart("The planets are still loading.");
      }
    }

    // Brings the buttons into sight on a low screen, without moving the page more than
    // it takes.
    function showButtons() {
      if (isSeen()) {
        startButton.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    }

    // Offers Start before everything is there. `reason` is for screen readers.
    function offerStart(reason) {
      startTextElement.textContent = "Start anyway";
      startButton.hidden = false;
      noteElement.textContent = "The planets will keep loading while you play, so things might stutter a bit at first.";
      noteElement.hidden = false;
      showButtons();
      statusElement.textContent = `${reason} You can start anyway, and the planets will keep loading while you play.`;
    }

    // Looks now and then whether it takes too long.
    function checkOffer() {
      const now = performance.now();
      const isLate = now - openedAt >= OFFER_AFTER_MILLISECONDS;
      const isStuck = now - lastProgressAt >= OFFER_WHEN_STUCK_MILLISECONDS;
      if (!isLoaded && shownAt !== null && startButton.hidden && (isLate || isStuck)) {
        offerStart("This is taking a while.");
      }
    }

    // Lifts the dark layer off the ship and waits for a press on Start.
    function offerReady() {
      let note = READY_NOTE;
      const hasPlanets = ship.view !== null && ship.view.isWebGl();
      if (!hasPlanets) {
        note = STILL_NOTE;
      } else if (ship.view.hasMissingMaps()) {
        note = PLAIN_NOTE;
      }
      loadingElement.classList.add("is-ready");
      loadingElement.classList.toggle("is-still-view", !hasPlanets);
      sideHeadingElement.textContent = LAST_LABEL;
      noteElement.textContent = note;
      noteElement.hidden = false;
      startTextElement.textContent = "Start";
      startButton.hidden = false;
      statusElement.textContent = `${LAST_LABEL}. ${note}`;
      showButtons();
      // Only when the player is still here, not in a dialog or another page.
      if (isSeen() && (root.contains(document.activeElement) || document.activeElement === document.body)) {
        startButton.focus({ preventScroll: true });
      }
    }

    // Stops everything this screen listens to.
    function stopListening() {
      isOver = true;
      clearTimeout(showTimer);
      clearInterval(checkTimer);
      seenWatcher.disconnect();
      document.removeEventListener("visibilitychange", onSeenChange);
      signal.removeEventListener("abort", cancel);
    }

    // Takes the screen away and brings the start page back. A view no game took
    // over waits in the hangar.
    function close() {
      if (releaseShip(ship)) {
        stopWatching();
      }
      root.remove();
      if (coveredPage !== null && coveredPage.hidden) {
        coveredPage.inert = false;
        coveredPage.hidden = false;
        window.scrollTo(0, scrollBefore);
      }
    }

    // Back, or the page is being left. A finished view waits for the next go;
    // one that is still loading is stopped and freed.
    function cancel() {
      if (isOver) {
        return;
      }
      stopListening();
      stopWatching();
      if (isShipReady(ship)) {
        parkShip(ship);
      } else {
        scrapShip(ship);
      }
      close();
      resolve("cancelled");
    }

    // The game may begin. The view (finished or not) goes to the hangar, held
    // for it, and the screen stays until the game takes its place.
    function begin() {
      if (isOver) {
        return;
      }
      const wasLoaded = isLoaded;
      if (followQuality() && wasLoaded) {
        return;
      }
      stopListening();
      parkShip(ship, { isHeld: true });
      startButton.hidden = true;
      if (backButton !== null) {
        backButton.hidden = true;
      }
      noteElement.textContent = "Off you go…";
      noteElement.hidden = false;
      headingElement.focus({ preventScroll: true });
      resolve({ close });
    }

    // Goes back from "All set" to loading: the 3D view was lost, or isn't the one that
    // is wanted any more. The bar begins again only then, when it was full.
    function goBackToLoading() {
      if (isLoaded) {
        isLoaded = false;
        progress = createProgress();
        loadingElement.classList.remove("is-ready", "is-still-view");
        sideHeadingElement.textContent = "While you wait";
        paint(FIRST_LABEL);
        if (shownAt !== null) {
          offerStart("The planets have to load again.");
        }
      }
      lastProgressAt = performance.now();
      loadPlanets();
    }

    // Has the view loaded again if another graphics quality was picked since it was made.
    // Returns whether it was.
    function followQuality() {
      if (isOver || ship.quality === graphicsQuality()) {
        return false;
      }
      const freshSlot = document.createElement("div");
      freshSlot.className = "dn-scene";
      freshSlot.setAttribute("aria-hidden", "true");
      ship.element.before(freshSlot);
      scrapShip(ship);
      // The class may be another one too: the quality forgets the trouble noted before.
      const freshClassName = wantedClass();
      ship = openShip(freshSlot, { className: freshClassName, startDistance, isReduced, waitsForWorlds: false });
      startWatching(freshClassName);
      goBackToLoading();
      return true;
    }

    // Looks now and then what has changed: a dialog, the graphics quality once Settings
    // has closed, and whether loading takes too long.
    function lookAgain() {
      onSeenChange();
      if (document.querySelector(OPEN_DIALOG) === null) {
        followQuality();
      }
      checkOffer();
    }

    // Everything is loaded, or as much of it as will be.
    async function onLoaded() {
      if (isOver || followQuality()) {
        return;
      }
      isLoaded = true;
      const thisRound = loadingRound;
      const loadedWithin = performance.now() - openedAt;
      progress.finish();
      paint(LAST_LABEL);
      if (shownAt !== null) {
        await wait(Math.max(0, SHOW_AT_LEAST_MILLISECONDS - (performance.now() - shownAt)));
      }
      if (isOver || thisRound !== loadingRound) {
        return;
      }
      if (!isSeen() || wasAway || loadedWithin >= START_ALONE_WITHIN_MILLISECONDS) {
        show();
        offerReady();
        return;
      }
      begin();
    }

    // Loads everything (or goes on with it), and then says so.
    function loadPlanets() {
      loadingRound += 1;
      const thisRound = loadingRound;

      // The end of this wait, unless another has taken its place.
      function onSettled() {
        if (thisRound === loadingRound) {
          onLoaded();
        }
      }

      connectShip(ship, {
        onViewChange: (isWebGl) => {
          // Before that the running job makes the new view by itself.
          if (!isWebGl && isLoaded && !isOver) {
            goBackToLoading();
          }
        },
      });
      const planets = prepareShip(ship, {
        isQuiet: false,
        onStep: ({ share, label }) => {
          if (isOver || isLoaded) {
            return;
          }
          if (progress.take(share)) {
            lastProgressAt = performance.now();
          }
          paint(label);
        },
      });
      Promise.all([planets, sounds]).then(onSettled, onSettled);
    }

    document.addEventListener("visibilitychange", onSeenChange);
    const seenWatcher = new ResizeObserver(() => {
      onSeenChange();
      if (ship.view !== null && !isOver) {
        ship.view.resize();
      }
    });
    seenWatcher.observe(root);
    signal.addEventListener("abort", cancel);
    startButton.addEventListener("click", begin);
    if (backButton !== null) {
      backButton.addEventListener("click", cancel);
    }
    const showTimer = setTimeout(show, SHOW_AFTER_MILLISECONDS);
    const checkTimer = setInterval(lookAgain, CHECK_MILLISECONDS);
    paint(FIRST_LABEL);
    onSeenChange();
    if (signal.aborted) {
      cancel();
      return;
    }

    sounds = fetchSounds(signal);
    loadPlanets();
  });
}
