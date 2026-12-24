// Reestablish Power's play screen. It draws only from the "view" that viewFor() in
// js/games/reestablish-power-view.js gives for one player, so nobody is shown what they may
// not see. The panel of real buttons (what's here, the cables, the ways and a map) plays the
// whole game. A 3D town (js/play/reestablish-power-scene.js) goes above it when there is one:
// it is only a second way to press the same things, and a missing or broken one just leaves
// the panel.
//
// Where views come from:
// - Alone, or as a party's host: viewFor(session.state, seat, session.elapsed()) every
//   200 ms and after every change. The same loop asks autoAction() whether time has moved
//   the game on. Moves are stamped with the game time and the seat.
// - As a party's guest: run.coop.onView() delivers views, and moves go to
//   run.coop.sendIntent() without a time or a seat (the host stamps them).
//
// Test hooks: data-act (go, walk, node, pool, shoot, hint, done), data-n (who is shot), data-spot,
// data-node, data-circuit, data-status, data-hint, data-timer.

import { hydrateIcons, isInSight } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { autoAction, CIRCUITS, SPOTS, viewFor } from "../games/reestablish-power.js";
import { nextSpot } from "../games/reestablish-power-map.js";
import { NODE_SHOT_MILLISECONDS, POOL_STEP_MILLISECONDS, SHOT_MILLISECONDS, TOWN_MILLISECONDS } from "../games/reestablish-power-ops.js";
import { badgeHtml, MAP_HEIGHT, MAP_PLACES, mapHtml, MAP_WIDTH } from "./reestablish-power-art.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const SOUND_FOLDER = "/sounds/reestablish-power";
const SOUND_LEVELS = {
  shot: 0.3,
  charged: 0.7,
  powered: 0.65,
  complete: 0.75,
  supplicants: 0.6,
  blast: 0.6,
  pool: 0.55,
  tick: 0.4,
  hatch: 0.8,
  refused: 0.45,
};

const TICK_MILLISECONDS = 200;
// How often a waiting press or a held button is tried.
const PUMP_MILLISECONDS = 50;
const MESSAGE_MILLISECONDS = 5000;
// Text that is said twice in a row is taken away for this long, so that it is noticed again.
const BLANK_MILLISECONDS = 120;
const BLANK_TEXT = "\u00a0";
// Arctrician is nearly out below this, and ticks in its last seconds.
const LOW_SECONDS = 8;
const TICKING_SECONDS = 5;
// A screen reader hears how much Arctrician is left only at these moments.
const SPOKEN_SECONDS = [15, 8, 3];
// A node you shot is heard this long after the shot.
const POWERED_AFTER_SHOT_MILLISECONDS = 60;
// The clock of the whole run counts up, and turns into a warning for its last minutes.
const LATE_MILLISECONDS = 120000;
// How much a message matters. A smaller one never takes the place of a bigger one.
const RANKS = { small: 0, news: 1, danger: 2 };
// Quick taps at the end of the game must not land on the button that takes their place.
const CALM_MILLISECONDS = 700;
// Quick taps on a foe go on for a moment after it's gone. Taps this soon after the last one, and this
// near it, still count as meant for the foe.
const TAP_STREAK_MILLISECONDS = 600;
const TAP_STREAK_PIXELS = 48;
// A guest's moves are spaced a little further apart than the rules ask, because they don't
// all take equally long to reach the host. Every move that gets lost widens the space.
const GUEST_MARGIN_MILLISECONDS = 40;
const GUEST_MARGIN_STEP_MILLISECONDS = 30;
const GUEST_MOST_MARGIN_MILLISECONDS = 160;
// How long a guest waits to see what a move did before it counts as lost: at the least, at the
// most, and as long as nobody knows yet how slow the connection is.
const ANSWER_MILLISECONDS = 800;
const MOST_ANSWER_MILLISECONDS = 6000;
const FIRST_ANSWER_MILLISECONDS = 2000;
const HINTS_KEY = "destinycorridors.reestablish-power.hints";

const MINOTAUR = 0;
const SUPPLICANTS = 1;
// The keys that shoot the nodes here, in the order they're shown.
const NODE_KEYS = ["Q", "W", "E", "R", "T", "Y"];

/* The start page. */

export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "Four cables run from the hatch in the middle of town. Follow one back to its start.",
        "Beat a <strong>Minotaur</strong> and step into the light it leaves. You're an <strong>Arctrician</strong> for 30 seconds!",
        "Shoot the start node, then every node along the cable, in order. Each one gives you 5 more seconds.",
        "Light up all four and the hatch opens.",
      ],
    },
    {
      title: "Good to know",
      points: [
        "Run out? No worries. What you've lit stays lit, so grab a new charge and carry on.",
        "Shoot a node too early and it shuts again. That costs you points.",
        "Finish a circuit and Supplicants come for you. Shoot them, or get out before they blow.",
        "Learn the way first, then charge up. You'll score more if one charge does a whole circuit.",
      ],
    },
    {
      title: "With friends",
      points: [
        "Up to four of you, one cable each. Or hand over halfway.",
        "Bots fill any empty seats, and they'll leave the last shot to you.",
      ],
    },
    {
      title: "Keys",
      points: [
        "<kbd>1</kbd> to <kbd>8</kbd> walk. <kbd>B</kbd> goes back along a cable and <kbd>N</kbd> goes on. <kbd>G</kbd> does what the hint says.",
        "<kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> shoot the nodes, <kbd>F</kbd> steps into the light and <kbd>Space</kbd> shoots a foe. The arrows look round.",
      ],
    },
  ]);
}

// The sound control under the start panel.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "rp-intro";
  holder.innerHTML = '<p class="muted">Game sounds are off until you turn them on.</p>';
  const toggle = createSoundToggle({ hasVolume: true });
  holder.appendChild(toggle.element);
  element.appendChild(holder);
  return {
    destroy() {
      toggle.destroy();
      holder.remove();
    },
  };
}

// The last view of a finished run, or null.
function finalView(run) {
  const hasCoop = run.coop !== null && run.coop !== undefined;
  if (run.session === null || run.session === undefined) {
    if (!hasCoop || typeof run.coop.latestView !== "function") {
      return null;
    }
    return run.coop.latestView();
  }
  let seat = 0;
  if (hasCoop && Number.isInteger(run.coop.guardian)) {
    seat = run.coop.guardian;
  }
  try {
    return viewFor(run.session.state, seat, run.session.elapsed());
  } catch {
    return null;
  }
}

function yesNo(isTrue) {
  if (isTrue) {
    return "Yes";
  }
  return "No";
}

// The look back on the score page: how it ended, and a row per circuit in the order they were done.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finalView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  let litCount = 0;
  const rows = view.results.map((result) => {
    if (result === null || result.outcome !== "won") {
      return '<tr><td>Not finished</td><td></td><td></td><td></td><td></td><td class="num">0</td></tr>';
    }
    litCount += 1;
    return `<tr><td>${CIRCUITS[result.circuit].name}</td><td>${yesNo(result.isInOneGo)}</td><td>${result.secondsLeft} s</td><td>${result.wrongs}</td><td>${result.slips}</td><td class="num">${result.base}</td></tr>`;
  }).join("");
  let heading = "How your circuits went";
  if (isShared) {
    heading = "How the circuits went";
  }
  let ending = `${litCount} of ${view.results.length} circuits got their power back.`;
  if (view.isWon) {
    ending = "Every circuit's lit and the hatch is open. Down you go, Guardian!";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <p>${ending}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Every circuit"><table class="data-table play-table">
          <thead><tr><th>Circuit</th><th>On one charge</th><th>Arctrician left</th><th>Shot too early</th><th>Blasts</th><th class="num">Base points</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

/* Small helpers. */

function safeText(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// "1:05" for a number of seconds, never below zero.
function clockText(seconds) {
  const whole = Math.max(0, seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function capitalised(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "1 hit", "3 hits".
function countText(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

function placeName(spot) {
  return SPOTS[spot].name;
}

function readHintsChoice() {
  try {
    return localStorage.getItem(HINTS_KEY) !== "off";
  } catch {
    return true;
  }
}

function rememberHintsChoice(isOn) {
  let word = "off";
  if (isOn) {
    word = "on";
  }
  try {
    localStorage.setItem(HINTS_KEY, word);
  } catch {
    // Storage is off: the choice lasts for this game only.
  }
}

// "Top left, 3 of 6" for a node of the view.
function nodeName(node) {
  return `${CIRCUITS[node.circuit].name}, ${node.order + 1} of ${CIRCUITS[node.circuit].nodes.length}`;
}

/* The screen's HTML. */

function keyHtml(key) {
  return `<kbd class="rp-key" aria-hidden="true">${key}</kbd>`;
}

function mapButtonHtml({ spot, name, at, layer }) {
  const left = ((at[0] / MAP_WIDTH) * 100).toFixed(2);
  const top = ((at[1] / MAP_HEIGHT) * 100).toFixed(2);
  return `<button type="button" class="rp-place rp-place-${layer}" data-act="walk" data-spot="${spot}" style="left:${left}%;top:${top}%"><span class="rp-place-dot" aria-hidden="true"></span><span class="rp-place-name">${name}</span></button>`;
}

function foeHtml(target, name) {
  return `<button type="button" class="rp-foe rp-foe-${target}" data-act="shoot" data-n="${target}" hidden>
    <span class="rp-foe-words"><b>Shoot ${name}</b><span class="rp-foe-hits"></span></span>
    <span class="rp-health" aria-hidden="true"><span></span></span>${keyHtml("Space")}
  </button>`;
}

function screenHtml() {
  return `
    <div class="rp-bar panel">
      <div class="rp-charge" data-charge-box>${badgeHtml()}<span class="rp-charge-words"><span class="rp-charge-name">Arctrician</span><b data-charge></b></span><span class="rp-charge-note" data-charge-note></span></div>
      <div class="rp-count"><span class="rp-bar-label">Circuits</span> <b data-count></b></div>
      <div class="rp-clock" data-timer-box><span class="rp-bar-label" data-timer-label>Time</span> <b data-timer></b></div>
    </div>
    <ul class="rp-circuits" data-circuits aria-label="The four circuits"></ul>
    <div class="rp-play">
      <div class="rp-room" data-room-box hidden><div class="rp-room-view" data-room-view></div></div>
      <div class="rp-says">
        <div class="rp-says-words"><p class="rp-status" data-status role="status" aria-live="polite"></p><p class="rp-hint" data-hint></p></div>
        <button type="button" class="rp-go" data-act="hint" hidden><span data-go-words></span>${keyHtml("G")}</button>
      </div>
      <p class="visually-hidden" data-arrival aria-live="polite"></p>
      <p class="visually-hidden" data-spoken-charge aria-live="assertive"></p>
      <div class="rp-panel" data-panel>
        <section class="rp-part rp-card" data-part="start">
          <img class="rp-start-art" data-picture="/images/games/reestablish-power.webp" width="960" height="540" alt="">
          <p class="rp-card-text">The town's gone dark. Four cables, four circuits, one hatch.</p>
          <button type="button" class="btn btn-primary rp-main-button" data-act="go">Start</button>
        </section>
        <div class="rp-part rp-board" data-part="board" hidden>
          <div class="rp-tabs" role="group" aria-label="What to show">
            <button type="button" class="rp-tab" data-tab="here" aria-pressed="true">Here</button>
            <button type="button" class="rp-tab" data-tab="map" aria-pressed="false">Map</button>
          </div>
          <section class="rp-here" aria-label="What's here" data-here>
            <h3 class="rp-title" data-here-title></h3>
            <div class="rp-foes"><button type="button" class="rp-foe rp-pool" data-act="pool" hidden><span class="rp-foe-words"><b>Step into the light</b><span class="rp-foe-hits" data-pool-note></span></span>${keyHtml("F")}</button>${foeHtml(SUPPLICANTS, "a Supplicant")}${foeHtml(MINOTAUR, "the Minotaur")}</div>
            <div class="rp-nodes" data-nodes></div>
          </section>
          <section class="rp-cables" aria-label="The cables here"><h3 class="rp-title">Cables here</h3><ul class="rp-cable-list" data-cables></ul></section>
          <section class="rp-ways" aria-label="Where to go"><h3 class="rp-title">Where to go</h3><div class="rp-way-list" data-ways></div></section>
          <section class="rp-map" aria-label="The town"><div class="rp-map-holder" data-map></div>${MAP_PLACES.map(mapButtonHtml).join("")}</section>
        </div>
        <section class="rp-part rp-card" data-part="rest" hidden>
          <h3 class="rp-card-title" data-rest-title tabindex="-1"></h3>
          <p class="rp-card-text" data-rest-text></p>
          <ul class="rp-tally" data-rest-tally></ul>
          <button type="button" class="btn btn-primary rp-main-button" data-act="done">See your score</button>
        </section>
      </div>
      <div class="rp-extras">
        <section class="panel rp-team-card" data-team-card hidden><h3>Your team</h3><ul class="rp-team" data-team></ul></section>
        <div class="rp-tools"><button type="button" class="btn btn-quiet rp-hints-toggle" role="switch" data-hints-toggle>Hints <span aria-hidden="true" data-hints-state></span></button></div>
      </div>
    </div>`;
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done }) {
  const session = run.session;
  const coop = run.coop;
  const hasCoop = coop !== null && coop !== undefined;
  const isGuest = hasCoop && coop.isHost === false;
  let mySeat = 0;
  if (hasCoop && Number.isInteger(coop.guardian)) {
    mySeat = coop.guardian;
  }

  const root = document.createElement("div");
  root.className = "rp";
  root.setAttribute("data-shown", "start");
  root.setAttribute("data-shown-tab", "here");
  root.innerHTML = screenHtml();
  element.appendChild(root);
  hydrateIcons(root);
  showPictures(root);

  function find(selector) {
    return root.querySelector(selector);
  }
  function findAll(selector) {
    return Array.from(root.querySelectorAll(selector));
  }
  const statusElement = find("[data-status]");
  const hintElement = find("[data-hint]");
  const goButton = find('[data-act="hint"]');
  const panelElement = find("[data-panel]");
  const mapElement = find("[data-map]");
  const roomElement = find("[data-room-box]");
  const roomViewElement = find("[data-room-view]");
  const hintsToggle = find("[data-hints-toggle]");
  const mapButtons = findAll(".rp-place");
  const foeButtons = findAll(".rp-foe[data-n]");
  const poolButton = find(".rp-pool");
  const tabButtons = findAll("[data-tab]");

  /* What the screen remembers. */

  let view = null;
  let previousView = null;
  let viewArrivedAt = performance.now();
  let message = noMessage();
  // The status line stays empty until then, while a repeated message is taken away.
  let blankUntil = -Infinity;
  let blankTimer = null;
  let hasHints = readHintsChoice();
  // The newest event that has been told: every one is told once.
  let toldEvent = 0;
  // The one early press that waits for its turn, or null.
  let waitingMove = null;
  // Who is shot again and again while a button or the space bar is held, or null.
  let heldShot = null;
  // The last tap on a foe or the light, and the taps that followed it: { x, y, at }, or null.
  let tapStreak = null;
  // The circuit whose cable the 3D town shows off, because its line has the focus or the mouse.
  let pickedCircuit = null;
  let shownPart = "start";
  let playEndedAt = -Infinity;
  let doneTimer = null;
  // A guest's moves, by this device's own clock: when the next one may go, the ones the
  // views haven't shown the effect of yet, and how long the host's answers take.
  let guestFreeAt = -Infinity;
  let guestMargin = GUEST_MARGIN_MILLISECONDS;
  let unansweredMoves = [];
  // 0 until the first answer.
  let answerDelay = 0;
  let lastTickSecond = -1;
  let spokenSecond = Infinity;
  let isOverReported = false;
  let isDestroyed = false;
  // The last HTML put into each element, so that nothing is redrawn for nothing.
  const shownHtml = new WeakMap();

  // Where the game clock is now.
  function nowTime() {
    if (!isGuest) {
      return session.elapsed();
    }
    if (view === null) {
      return 0;
    }
    return view.t + (performance.now() - viewArrivedAt);
  }

  function isMotionReduced() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-motion") === "off";
  }

  /* Sound. */

  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: SOUND_LEVELS, enabled: getSettings().game_sound === true, volume: getSettings().game_volume });
  // Plays a sound, unless the game has been left for another page of the site.
  function playSound(name) {
    if (isInSight(root)) {
      player.play(name);
    }
  }
  let isSoundLoaded = false;
  // Loads the sounds inside a press, once sound is on, so that the browser lets them play.
  function unlockSound() {
    if (!isSoundLoaded && getSettings().game_sound === true) {
      isSoundLoaded = true;
      player.preload();
    }
  }
  const soundToggle = createSoundToggle({ hasVolume: true });
  find(".rp-tools").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    unlockSound();
  });
  unlockSound();

  /* Small drawing helpers: each changes the page only when something is new. */

  // Puts HTML into an element. A button in it that had the focus gets it back, by its data-key.
  function setHtml(target, html) {
    if (shownHtml.get(target) === html) {
      return;
    }
    shownHtml.set(target, html);
    const focused = document.activeElement;
    let focusedKey = null;
    if (focused !== null && target.contains(focused)) {
      focusedKey = focused.dataset.key;
    }
    target.innerHTML = html;
    if (focusedKey === null || focusedKey === undefined) {
      return;
    }
    let next = target.querySelector(`[data-key="${focusedKey}"]`);
    if (next === null) {
      next = target.querySelector("button");
    }
    if (next === null) {
      next = goButton;
    }
    next.focus({ preventScroll: true });
  }
  function setText(target, text) {
    if (target.textContent !== text) {
      target.textContent = text;
    }
  }
  function setAttribute(target, name, value) {
    if (target.getAttribute(name) !== value) {
      target.setAttribute(name, value);
    }
  }
  // A button that can't be used now stays in the tab order (so the focus is never lost)
  // and says why when it is pressed.
  function setButton(button, label, isUsable) {
    setAttribute(button, "aria-label", label);
    if (isUsable) {
      button.removeAttribute("aria-disabled");
    } else {
      setAttribute(button, "aria-disabled", "true");
    }
  }

  function noMessage() {
    return { text: "", rank: RANKS.small, until: -Infinity };
  }

  // Says something in the status line for a while, unless something that matters more is
  // there. The same text twice in a row goes away for a moment first: a screen reader only
  // reads what changes.
  function say(text, rank = RANKS.news) {
    const now = nowTime();
    if (now < message.until && rank < message.rank) {
      return;
    }
    message = { text, rank, until: now + MESSAGE_MILLISECONDS };
    if (statusElement.textContent === text) {
      blankUntil = performance.now() + BLANK_MILLISECONDS;
      clearTimeout(blankTimer);
      blankTimer = window.setTimeout(drawWords, BLANK_MILLISECONDS + 10);
    }
    drawWords();
  }

  // Says why a press did nothing. Pressing again gives the line a nudge and a soft sound.
  function refuse(text) {
    const isRepeated = message.text === text && nowTime() < message.until;
    if (isRepeated) {
      playSound("refused");
      statusElement.classList.remove("is-nudged");
      // Asking for the size makes the browser notice, so that the nudge starts again.
      statusElement.getBoundingClientRect();
      statusElement.classList.add("is-nudged");
    }
    say(text);
  }

  /* Reading the view. */

  function me() {
    return view.seats[view.you];
  }

  // Whether a bot has this player's seat, because they were away too long: they only watch.
  function isWatching() {
    return !me().isHuman;
  }

  function isPlaying() {
    return view.phase === "town";
  }

  function isWalking() {
    return me().walk !== null;
  }

  // How long your Arctrician still lasts, or null when you have none.
  function chargeLeft() {
    if (view.chargedUntil === null || view.chargedUntil <= nowTime()) {
      return null;
    }
    return view.chargedUntil - nowTime();
  }

  function foeHere(target) {
    const foe = view.foes.find((candidate) => {
      return candidate.target === target;
    });
    if (foe === undefined) {
      return null;
    }
    return foe;
  }

  // The nodes of this place in the order of their cards and keys: the hatch's own come last.
  function nodesHere() {
    const nodes = view.nodes.filter((node) => {
      return node.isHere;
    });
    return nodes.sort((first, second) => {
      return Number(first.isLast) - Number(second.isLast);
    });
  }

  function nodeState(node) {
    if (node.hasPower) {
      return "has power";
    }
    if (node.openUntil !== null) {
      return "open, shutting";
    }
    return "dark";
  }

  // Whether the cable that comes into one step of a circuit's way is lit.
  function isStepLit(circuit, step) {
    const next = CIRCUITS[circuit].path.slice(step).find((later) => {
      return later.node !== null;
    });
    return view.circuits[circuit].powered >= Math.max(2, next.node + 1);
  }

  // What stands at a place that matters now: "Minotaur", "light", "Supplicants".
  function warningsAt(spot) {
    const words = [];
    const hasMinotaur = view.minotaurs.some((minotaur) => {
      return minotaur.spot === spot;
    });
    const hasPool = view.pools.some((pool) => {
      return pool.spot === spot && pool.isForYou && pool.until > nowTime();
    });
    const hasSwarm = view.swarms.some((swarm) => {
      return swarm.spot === spot;
    });
    if (hasPool) {
      words.push("Light");
    }
    if (hasMinotaur) {
      words.push("Minotaur");
    }
    if (hasSwarm) {
      words.push("Supplicants");
    }
    return words;
  }

  /* Moves. */

  // Why a move can't be made, in words, or null when it looks fine.
  function refusalFor(action) {
    if (isWatching()) {
      return "A bot has your seat now, so you're just watching.";
    }
    if (action.k === "go") {
      return null;
    }
    if (!isPlaying()) {
      return "Press Start first.";
    }
    if (action.k === "walk") {
      if (!isWalking() && action.a === view.spot) {
        return "You're there already.";
      }
      return null;
    }
    if (isWalking()) {
      // Kept for the place you're getting to.
      return null;
    }
    if (action.k === "shoot") {
      if (foeHere(action.n) === null) {
        return "Nobody to shoot here.";
      }
      return null;
    }
    if (action.k === "pool") {
      return poolRefusal();
    }
    return nodeRefusal(action.n);
  }

  function poolRefusal() {
    if (view.canPool) {
      return null;
    }
    const isUsed = view.pools.some((pool) => {
      return pool.isHere && !pool.isForYou;
    });
    if (isUsed) {
      return "You've had your charge from this one.";
    }
    return "There's no light here. Beat a Minotaur and it'll leave some.";
  }

  function nodeRefusal(index) {
    const node = view.nodes[index];
    if (!node.isHere) {
      return "You can't see that one from here.";
    }
    if (node.hasPower) {
      return "That one's got power already.";
    }
    if (chargeLeft() === null) {
      return "You need Arctrician for that. Beat a Minotaur and step into its light.";
    }
    if (node.openUntil !== null) {
      return "It's open already. Give it a moment.";
    }
    return null;
  }

  // Whether the next move may go now. A guest counts from its own last move, because the
  // host's answer to it takes a while. A walk may change its goal on the way.
  function canMoveNow(action) {
    let isFree = nowTime() >= view.readyAt;
    if (isGuest) {
      isFree = performance.now() >= guestFreeAt && nowTime() >= me().dazedUntil;
    }
    return isFree && (!isWalking() || action.k === "walk");
  }

  // Makes a move now, or keeps it until it is allowed. A newer press takes over from an older.
  function perform(action) {
    if (view === null || isDestroyed) {
      return;
    }
    unlockSound();
    const refusal = refusalFor(action);
    if (refusal !== null) {
      refuse(refusal);
      return;
    }
    if (canMoveNow(action)) {
      waitingMove = null;
      sendMove(action);
      return;
    }
    waitingMove = action;
  }

  // Gives a move to the game: straight to the session, or to the host.
  function sendMove(action) {
    if (isGuest) {
      sendToHost(action, false);
    } else {
      stepClock();
      if (!session.act({ ...action, t: session.elapsed(), g: mySeat })) {
        refresh();
        return;
      }
    }
    if (action.k === "shoot" || action.k === "node") {
      playSound("shot");
    }
    if (!isGuest) {
      refresh();
    }
  }

  /* A guest's moves. The host says nothing when it refuses one, so the views tell. */

  // Sends a guest's move and remembers it until a view shows what it did.
  function sendToHost(action, isSecondTry, firstSentAt = performance.now()) {
    coop.sendIntent(action);
    const now = performance.now();
    let pause = SHOT_MILLISECONDS;
    if (action.k === "node") {
      pause = NODE_SHOT_MILLISECONDS;
    } else if (action.k === "pool") {
      pause = POOL_STEP_MILLISECONDS;
    } else if (action.k === "go" || action.k === "walk") {
      pause = 0;
    }
    guestFreeAt = now + pause + guestMargin;
    unansweredMoves.push({ action, isSecondTry, readyBefore: view.readyAt, chargeBefore: view.chargedUntil, isHeld: heldShot !== null, sentAt: now, firstSentAt });
  }

  // Whether the newest view shows what a move was for.
  function hasWorked({ action, readyBefore, chargeBefore }) {
    if (action.k === "go") {
      return view.phase !== "intro";
    }
    if (action.k === "walk") {
      return view.spot === action.a || (isWalking() && me().walk.to === action.a);
    }
    if (action.k === "node") {
      return view.nodes[action.n].hasPower || view.nodes[action.n].openUntil !== null;
    }
    if (action.k === "pool") {
      return view.chargedUntil !== null && view.chargedUntil !== chargeBefore;
    }
    // The host's readyAt moves on with every shot it takes.
    return view.readyAt > readyBefore;
  }

  // Takes the moves off the list that a new view answers.
  function noteAnswers() {
    if (previousView === null || unansweredMoves.length === 0) {
      return;
    }
    if (view.phase === "done" || isWatching() || me().dazedUntil > previousView.seats[previousView.you].dazedUntil) {
      unansweredMoves = [];
      return;
    }
    const answered = unansweredMoves.filter(hasWorked);
    if (answered.length === 0) {
      return;
    }
    answerDelay = Math.max(...answered.map((move) => {
      return performance.now() - move.firstSentAt;
    }));
    unansweredMoves = unansweredMoves.filter((move) => {
      return !answered.includes(move);
    });
  }

  // Looks for a move that never got an answer. A walk or a step into the light is sent once
  // more, because doing it twice does no harm. For the others you're told, and can press again.
  function chaseLostMove() {
    const now = performance.now();
    let patience = FIRST_ANSWER_MILLISECONDS;
    if (answerDelay > 0) {
      patience = Math.min(MOST_ANSWER_MILLISECONDS, Math.max(ANSWER_MILLISECONDS, answerDelay * 1.5 + 200));
    }
    const lost = unansweredMoves.find((move) => {
      return now - move.sentAt >= patience;
    });
    if (lost === undefined) {
      return;
    }
    unansweredMoves = unansweredMoves.filter((move) => {
      return move !== lost;
    });
    // A newer walk has taken over from this one.
    const isOvertaken = lost.action.k === "walk" && unansweredMoves.some((move) => {
      return move.action.k === "walk";
    });
    if (isOvertaken || refusalFor(lost.action) !== null) {
      return;
    }
    if (["walk", "pool", "go"].includes(lost.action.k) && !lost.isSecondTry && waitingMove === null) {
      sendToHost(lost.action, true, lost.firstSentAt);
      return;
    }
    guestMargin = Math.min(GUEST_MOST_MARGIN_MILLISECONDS, guestMargin + GUEST_MARGIN_STEP_MILLISECONDS);
    if (!lost.isHeld && waitingMove === null) {
      refuse("That didn't get through. Try again.");
    }
  }

  // Sends the waiting move once it is allowed, and keeps shooting while held.
  function pump() {
    if (view === null || isDestroyed) {
      return;
    }
    if (isGuest) {
      chaseLostMove();
    }
    if (!isInSight(root)) {
      waitingMove = null;
      heldShot = null;
    }
    if (waitingMove !== null) {
      if (!canMoveNow(waitingMove)) {
        return;
      }
      const next = waitingMove;
      waitingMove = null;
      // It was pressed for the place it was shown in, which may be another one by now.
      const refusal = refusalFor(next);
      if (refusal === null) {
        sendMove(next);
      } else {
        say(refusal);
      }
      return;
    }
    const shot = { k: "shoot", n: heldShot };
    if (heldShot !== null && !isWatching() && isPlaying() && canMoveNow(shot) && foeHere(heldShot) !== null) {
      sendMove(shot);
    }
  }

  function stepClock() {
    const due = autoAction(session.state, session.elapsed());
    if (due !== null) {
      session.act(due);
    }
  }

  /* What is new since the last view. */

  function announceChanges() {
    if (previousView === null) {
      // Somebody who joins late isn't told everything that happened before.
      if (view.lastEvent !== null) {
        toldEvent = view.lastEvent.id;
      }
      return;
    }
    const wasHuman = previousView.seats[previousView.you].isHuman;
    if (view.phase !== previousView.phase || (isWatching() && wasHuman)) {
      waitingMove = null;
      heldShot = null;
    }
    if (view.phase === "town" && previousView.phase === "intro") {
      const [minotaur] = view.minotaurs;
      say(`Here we go! There's a Minotaur at ${placeName(minotaur.spot)}.`);
    }
    if (view.spot !== previousView.spot) {
      announceArrival();
    }
    const fresh = view.events.filter((event) => {
      return event.id > toldEvent;
    });
    if (fresh.length > 0) {
      toldEvent = fresh[fresh.length - 1].id;
      announceEvents(fresh);
    }
  }

  // Who did something, for the start of a sentence: "You've", "Otto has".
  function whoHas(seat) {
    if (seat !== view.you) {
      return `${view.seats[seat].name} has`;
    }
    if (isWatching()) {
      return "The bot in your seat has";
    }
    return "You've";
  }

  // For a screen reader: the place you've come to, its nodes and its cables.
  function announceArrival() {
    if (isWalking()) {
      return;
    }
    const nodes = nodesHere();
    const parts = [`${capitalised(placeName(view.spot))}. ${view.about}`];
    if (nodes.length > 0) {
      const list = nodes.map((node) => {
        return `${nodeName(node)}, ${nodeState(node)}`;
      }).join(". ");
      parts.push(`${countText(nodes.length, "node")} here: ${list}.`);
    }
    for (const cable of view.cables) {
      parts.push(`Cable, ${cable.name}: ${litWord(cable.isLit)}. ${cable.about}`);
    }
    for (const foe of view.foes) {
      parts.push(`${capitalised(foe.kind)} here!`);
    }
    if (view.canPool) {
      parts.push("There's a pool of light to step into.");
    }
    setText(find("[data-arrival]"), parts.join(" "));
  }

  function litWord(isLit) {
    if (isLit) {
      return "lit";
    }
    return "dark";
  }

  // Tells the things the rules think worth telling. What happened in the same moment goes into
  // one line: the circuit that's done says more than its last node.
  function announceEvents(events) {
    const kinds = events.map((event) => {
      return event.kind;
    });
    const texts = [];
    let rank = RANKS.small;
    for (const event of events) {
      const isCovered = event.kind === "powered" && kinds.includes("complete") || event.kind === "complete" && kinds.includes("hatch");
      const told = tellEvent(event);
      if (told === null || isCovered) {
        continue;
      }
      if (told.sound !== undefined) {
        if (told.sound === "powered" && event.seat === view.you && !isWatching()) {
          // Your own shot is heard first, and the node lights up right behind it.
          window.setTimeout(() => {
            playSound("powered");
          }, POWERED_AFTER_SHOT_MILLISECONDS);
        } else {
          playSound(told.sound);
        }
      }
      if (told.text !== "") {
        // What matters less gives way, so that the line stays short.
        if (told.rank > rank) {
          texts.length = 0;
          rank = told.rank;
        }
        if (told.rank === rank) {
          texts.push(told.text);
        }
      }
    }
    if (texts.length > 0) {
      say(texts.slice(-2).join(" "), rank);
    }
  }

  // What to say and play for one event: { text, sound, rank }, or null for nothing.
  function tellEvent(event) {
    const isMine = event.seat === view.you && !isWatching();
    const who = whoHas(event.seat);
    const news = RANKS.news;
    if (event.kind === "pool") {
      if (event.spot === view.spot) {
        return { text: "The Minotaur's down. Step into the light!", sound: "pool", rank: news };
      }
      return { text: `A Minotaur's down. The light's at ${placeName(event.spot)}.`, rank: RANKS.small };
    }
    if (event.kind === "minotaur") {
      return { text: `Another Minotaur's at ${placeName(event.spot)}.`, rank: RANKS.small };
    }
    if (event.kind === "charged") {
      if (isMine) {
        return { text: "You're an Arctrician! Go, go, go!", sound: "charged", rank: news };
      }
      return { text: `${who} got Arctrician.`, rank: RANKS.small };
    }
    if (event.kind === "expired") {
      if (isMine) {
        return { text: "Your Arctrician's run out. What you've lit stays lit.", rank: news };
      }
      return null;
    }
    if (event.kind === "powered") {
      const { name, count, powered } = view.circuits[event.circuit];
      return { text: `Power! ${name} has ${powered} of ${count}.`, sound: "powered", rank: news };
    }
    if (event.kind === "opened" && isMine) {
      return { text: "Too early. The one before it has no power yet.", rank: news };
    }
    if (event.kind === "shut" && isMine) {
      return { text: "It's shut again. That's 100 points off this circuit.", rank: news };
    }
    return tellBigEvent(event, isMine, who);
  }

  // The rest of tellEvent: circuits, Supplicants and the hatch.
  function tellBigEvent(event, isMine, who) {
    if (event.kind === "complete") {
      return { text: `Arc node circuit completed! ${view.circuits[event.circuit].name}.`, sound: "complete", rank: RANKS.news };
    }
    if (event.kind === "supplicants") {
      return { text: `Supplicants at ${placeName(event.spot)}!`, sound: "supplicants", rank: RANKS.news };
    }
    if (event.kind === "cleared") {
      if (isMine) {
        return { text: "That's the last of them.", rank: RANKS.news };
      }
      return { text: `${who} dealt with the Supplicants.`, rank: RANKS.small };
    }
    if (event.kind === "blast") {
      if (isMine) {
        return { text: "They blew up on you! Give yourself a moment.", sound: "blast", rank: RANKS.danger };
      }
      return { text: `${view.seats[event.seat].name} got caught by the Supplicants.`, rank: RANKS.small };
    }
    if (event.kind === "ready") {
      return { text: `${view.seats[event.seat].name} says “${view.circuits[event.circuit].name} is ready, shoot the last one!”`, rank: RANKS.news };
    }
    if (event.kind === "hatch") {
      return { text: "All Arc node circuits completed! The hatch is opening.", sound: "hatch", rank: RANKS.danger };
    }
    if (event.kind === "late") {
      return { text: "Time's up! You keep everything you scored.", rank: RANKS.danger };
    }
    return null;
  }

  // Arctrician running down: ticks at the end, and a few words for a screen reader.
  function announceCharge() {
    const left = chargeLeft();
    if (left === null || !isPlaying()) {
      spokenSecond = Infinity;
      return;
    }
    const second = Math.ceil(left / 1000);
    if (second <= TICKING_SECONDS && second !== lastTickSecond) {
      playSound("tick");
    }
    lastTickSecond = second;
    if (second > spokenSecond) {
      // A node gave you more time.
      spokenSecond = Infinity;
    }
    const due = SPOKEN_SECONDS.filter((moment) => {
      return second <= moment && moment < spokenSecond;
    });
    if (due.length > 0) {
      spokenSecond = due[due.length - 1];
      setText(find("[data-spoken-charge]"), `${second} seconds of Arctrician left`);
    }
  }

  /* Drawing. */

  function draw() {
    if (view === null || isDestroyed) {
      return;
    }
    if (!isInSight(root)) {
      // Left for another page of the site: the run goes on, and the next tick draws it once it's back.
      reportOver();
      return;
    }
    showPart();
    drawBar();
    drawCircuits();
    if (shownPart === "board") {
      announceCharge();
      drawBoard();
    } else if (shownPart === "rest") {
      drawRest();
    }
    drawTeam();
    drawWords();
    updateRoom();
    reportOver();
  }

  // Shows the part of the panel that belongs to this phase. If the focus was in the old
  // part, it moves to the first useful thing in the new one.
  function showPart() {
    let part = "board";
    if (view.phase === "intro") {
      part = "start";
    } else if (view.phase === "done") {
      part = "rest";
    }
    if (part === shownPart) {
      return;
    }
    const focused = document.activeElement;
    const hadFocus = panelElement.contains(focused) || focused === goButton || focused === document.body;
    // The panel keeps the board's height, so that the page doesn't jump.
    if (shownPart === "board") {
      panelElement.style.minHeight = `${Math.min(panelElement.offsetHeight, 420)}px`;
      playEndedAt = performance.now();
    }
    shownPart = part;
    root.setAttribute("data-shown", part);
    for (const partElement of panelElement.children) {
      partElement.hidden = partElement.dataset.part !== part;
    }
    // On a small screen, starting brings the whole game into view.
    if (part === "board" && root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
    if (!hadFocus) {
      return;
    }
    if (part === "rest") {
      find("[data-rest-title]").focus({ preventScroll: true });
      // A moment later, so that a last tap on a key doesn't press it.
      doneTimer = window.setTimeout(() => {
        if (document.activeElement === find("[data-rest-title]")) {
          find('[data-act="done"]').focus({ preventScroll: true });
        }
      }, CALM_MILLISECONDS);
    } else if (part === "start") {
      find('[data-act="go"]').focus({ preventScroll: true });
    } else {
      drawBoard();
      drawWords();
      if (goButton.hidden) {
        find("[data-ways] button").focus({ preventScroll: true });
      } else {
        goButton.focus({ preventScroll: true });
      }
    }
  }

  function drawBar() {
    const left = chargeLeft();
    const chargeBox = find("[data-charge-box]");
    let clock = "None";
    let note = "";
    if (left !== null) {
      const second = Math.ceil(left / 1000);
      clock = clockText(second);
      if (second <= LOW_SECONDS) {
        note = "nearly out";
      }
    }
    setText(find("[data-charge]"), clock);
    setText(find("[data-charge-note]"), note);
    chargeBox.classList.toggle("is-charged", left !== null);
    chargeBox.classList.toggle("is-low", note !== "");
    const doneCount = view.circuits.filter((circuit) => {
      return circuit.isDone;
    }).length;
    setText(find("[data-count]"), `${doneCount} of ${view.circuits.length}`);
    const timerBox = find("[data-timer-box]");
    timerBox.hidden = !isPlaying();
    if (!isPlaying()) {
      return;
    }
    const townLeft = view.endsAt - nowTime();
    const isLate = townLeft < LATE_MILLISECONDS;
    let label = "Time";
    let shownSeconds = Math.floor((TOWN_MILLISECONDS - townLeft) / 1000);
    if (isLate) {
      label = "Time left";
      shownSeconds = Math.ceil(townLeft / 1000);
    }
    setText(find("[data-timer-label]"), label);
    setText(find("[data-timer]"), clockText(shownSeconds));
    timerBox.classList.toggle("is-low", isLate);
  }

  // The four circuits: a dot for every node, filled once it has power.
  function drawCircuits() {
    setHtml(find("[data-circuits]"), view.circuits.map((circuit, index) => {
      let dots = "";
      for (let order = 0; order < circuit.count; order += 1) {
        let dotClass = "";
        if (order < circuit.powered) {
          dotClass = ' class="is-lit"';
        }
        dots += `<i${dotClass}></i>`;
      }
      let className = "rp-circuit";
      let spoken = `${circuit.powered} of ${circuit.count} nodes have power`;
      let words = `${circuit.powered}/${circuit.count}`;
      if (circuit.isDone) {
        className += " is-done";
        spoken = "done";
        words = "Done \u2713";
      } else if (circuit.calledAt !== null) {
        className += " is-called";
        words = "Last one!";
        spoken += ". Only the last one's missing";
      }
      return `<li class="${className}" data-circuit="${index}"><b>${circuit.name}</b><span class="rp-dots" aria-hidden="true">${dots}</span><span class="rp-circuit-words" aria-hidden="true">${words}</span><span class="visually-hidden">${spoken}</span></li>`;
    }).join(""));
  }

  // The status line (what just happened) and the hint under it (what to do next).
  function drawWords() {
    if (view === null) {
      return;
    }
    let text = message.text;
    if (nowTime() >= message.until) {
      text = quietText();
    }
    if (performance.now() < blankUntil) {
      text = BLANK_TEXT;
    }
    setText(statusElement, text);
    const isWatchingNow = isWatching() && view.phase !== "done";
    let hint = "";
    if (isWatchingNow) {
      hint = "A bot has your seat now, so you're just watching.";
    } else if (hasHints) {
      hint = hintText(hintGoal() !== null);
    }
    setText(hintElement, hint);
    drawGoButton();
    setAttribute(hintsToggle, "aria-checked", String(hasHints));
    let stateWord = "Off";
    if (hasHints) {
      stateWord = "On";
    }
    setText(find("[data-hints-state]"), stateWord);
  }

  // What the status line says when nothing has just happened.
  function quietText() {
    if (view.phase === "intro") {
      return "Ready when you are.";
    }
    if (view.phase === "done") {
      return "That's the lot!";
    }
    if (isWalking()) {
      return `On your way to ${placeName(me().walk.to)}.`;
    }
    return `You're at ${placeName(view.spot)}.`;
  }

  // Where the hint sends you: only one place on while you're learning a cable, or else all the
  // way, because Arctrician runs down meanwhile. Null when you're there or already going.
  function hintGoal() {
    const { hint } = view;
    if (!hasHints || !isPlaying() || isWatching() || hint === null || hint.way === null) {
      return null;
    }
    let goal = hint.spot;
    if (hint.code === "follow") {
      goal = hint.way;
    }
    if (goal === null || (isWalking() && me().walk.to === goal) || (!isWalking() && view.spot === goal)) {
      return null;
    }
    return goal;
  }

  function drawGoButton() {
    const goal = hintGoal();
    const hadFocus = document.activeElement === goButton;
    goButton.hidden = goal === null;
    if (goal !== null) {
      setText(find("[data-go-words]"), `Go to ${placeName(goal)}`);
    } else if (hadFocus && isPlaying()) {
      moveFocusOn();
    }
  }

  // The button with the focus is gone: the next useful one gets it.
  function moveFocusOn() {
    const next = Array.from(panelElement.querySelectorAll(".rp-here button, .rp-ways button")).find((button) => {
      return button.closest("[hidden]") === null;
    });
    if (next !== undefined) {
      next.focus({ preventScroll: true });
    }
  }

  // The line of advice for the view's hint. It leaves out where to go when the button beside it
  // says that.
  function hintText(hasGoButton = false) {
    const { hint } = view;
    if (hint === null) {
      return "";
    }
    const isThere = hint.way === null;
    if (hint.code === "start") {
      return "Press Start when you're ready.";
    }
    if (hint.code === "follow") {
      let advice = `Follow the ${CIRCUITS[hint.circuit].name} cable back to its start.`;
      if (view.circuits[hint.circuit].powered > 0) {
        advice = `Follow the ${CIRCUITS[hint.circuit].name} cable on to its next node.`;
      }
      if (isThere || hasGoButton) {
        return advice;
      }
      return `${advice} Next: ${placeName(hint.way)}.`;
    }
    if (hint.code === "minotaur") {
      if (isThere) {
        return "Shoot the Minotaur till it drops.";
      }
      return `There's a Minotaur at ${placeName(hint.spot)}.`;
    }
    if (hint.code === "pool") {
      if (isThere) {
        return "Step into the light.";
      }
      return `The light's at ${placeName(hint.spot)}. Hurry, it won't last.`;
    }
    if (hint.code === "node") {
      const node = view.nodes[hint.node];
      if (isThere) {
        return `Shoot the node ${node.place}.`;
      }
      if (hasGoButton) {
        return `The next node's ${node.place}.`;
      }
      return `The next node's ${node.place}. Go to ${placeName(hint.spot)}.`;
    }
    if (hint.code === "supplicants") {
      return "Supplicants! Shoot them before they blow.";
    }
    return "Another Minotaur's on its way.";
  }

  function isHinted(code) {
    return hasHints && !isWatching() && isPlaying() && view.hint !== null && view.hint.code === code && view.hint.way === null;
  }

  function drawBoard() {
    let title = `You're at ${placeName(view.spot)}`;
    if (isWatching()) {
      title = `The bot's at ${placeName(view.spot)}`;
    }
    if (isWalking()) {
      title = `Off to ${placeName(me().walk.to)}`;
    }
    setText(find("[data-here-title]"), title);
    drawFoes();
    drawNodes();
    drawCables();
    drawWays();
    drawMap();
  }

  function drawFoes() {
    for (const button of foeButtons) {
      const target = Number(button.dataset.n);
      const foe = foeHere(target);
      hideButton(button, foe === null);
      if (foe === null) {
        continue;
      }
      let name = "Minotaur";
      let words = `${countText(foe.left, "hit")} left`;
      let code = "minotaur";
      if (target === SUPPLICANTS) {
        name = "Supplicants";
        words = `${foe.left} here`;
        code = "supplicants";
        const swarm = view.swarms.find((candidate) => {
          return candidate.isHere && candidate.blowAt !== null;
        });
        if (swarm !== undefined) {
          words += ", about to blow!";
        }
      }
      setText(button.querySelector(".rp-foe-hits"), words);
      button.querySelector(".rp-health span").style.width = `${Math.round((foe.left / foe.most) * 100)}%`;
      setButton(button, `Shoot. ${name}, ${words}`, !isWatching());
      button.classList.toggle("is-hinted", isHinted(code));
    }
    const poolHere = view.pools.find((pool) => {
      return pool.isHere && pool.isForYou && pool.until > nowTime();
    });
    hideButton(poolButton, poolHere === undefined || isWalking());
    if (poolHere !== undefined) {
      setText(find("[data-pool-note]"), `Gone in ${Math.ceil((poolHere.until - nowTime()) / 1000)} s`);
      setButton(poolButton, "Step into the light", view.canPool && !isWatching());
      poolButton.classList.toggle("is-hinted", isHinted("pool"));
    }
  }

  // Hides a button, and hands its focus on.
  function hideButton(button, isHidden) {
    if (button.hidden === isHidden) {
      return;
    }
    const hadFocus = document.activeElement === button;
    button.hidden = isHidden;
    if (isHidden && hadFocus) {
      moveFocusOn();
    }
  }

  // A card for every node you see from here. The four on the hatch stand as they do there.
  function drawNodes() {
    const nodes = nodesHere();
    const cards = nodes.map((node, index) => {
      return { node, html: nodeHtml(node, NODE_KEYS[index]) };
    });
    const onHatch = cards.filter((card) => {
      return card.node.isLast;
    });
    const others = cards.filter((card) => {
      return !card.node.isLast;
    });
    function join(list) {
      return list.map((card) => {
        return card.html;
      }).join("");
    }
    let html = join(others);
    if (onHatch.length > 0) {
      html += `<div class="rp-hatch" role="group" aria-label="The four nodes on the hatch">${join(onHatch)}</div>`;
    }
    setHtml(find("[data-nodes]"), html);
  }

  function nodeHtml(node, key) {
    const state = nodeState(node);
    const isCharged = chargeLeft() !== null;
    const isUsable = isCharged && node.canShoot && !isWatching();
    let word = "Shoot";
    if (node.hasPower) {
      word = "Lit";
    } else if (!isCharged) {
      word = "Needs Arctrician";
    }
    let place = node.place;
    if (node.isLast) {
      place = "";
    }
    let className = "rp-node";
    if (node.hasPower) {
      className += " is-lit";
    }
    if (node.openUntil !== null) {
      className += " is-open";
    }
    if (isHinted("node") && view.hint.node === node.index) {
      className += " is-hinted";
    }
    let disabled = "";
    if (!isUsable) {
      disabled = ' aria-disabled="true"';
    }
    let placeHtml = "";
    if (place !== "") {
      placeHtml = `<span class="rp-node-place">${capitalised(place)}</span>`;
    }
    const label = `${word} ${nodeName(node)}, ${node.place}. ${capitalised(state)}`;
    return `<button type="button" class="${className}" data-act="node" data-node="${node.index}" data-key="node-${node.index}" aria-label="${label}"${disabled}><span class="rp-diamond" aria-hidden="true"></span><span class="rp-node-words"><b>${nodeName(node)}</b><span class="rp-node-state">${capitalised(state)}</span>${placeHtml}</span><span class="rp-node-do">${word}</span>${keyHtml(key)}</button>`;
  }

  // A line for every cable that runs through this place, with a button for each way along it.
  function drawCables() {
    let html = view.cables.map((cable) => {
      const word = litWord(cable.isLit);
      return `<li class="rp-cable is-${word}" data-circuit="${cable.circuit}"><p><span class="rp-stroke" aria-hidden="true"></span><b>${cable.name}</b> <span class="rp-cable-state">${word}</span> <span class="rp-cable-about">${cable.about}</span></p><span class="rp-cable-ways">${cableWayHtml(cable, "back", "Back to")}${cableWayHtml(cable, "on", "On to")}</span></li>`;
    }).join("");
    if (html === "") {
      html = '<li class="rp-none">No cable runs through here.</li>';
      if (isWalking()) {
        html = '<li class="rp-none">You\'re on the move.</li>';
      }
    }
    setHtml(find("[data-cables]"), html);
  }

  function cableWayHtml(cable, direction, words) {
    const goal = cable[direction];
    if (goal === null) {
      return "";
    }
    return `<button type="button" class="rp-button" data-act="walk" data-spot="${goal.spot}" data-key="${direction}-${cable.circuit}-${cable.step}" aria-label="${cable.name} cable, ${words.toLowerCase()} ${goal.name}">${words} ${goal.name}</button>`;
  }

  function drawWays() {
    const goal = hintGoal();
    setHtml(find("[data-ways]"), view.ways.map((way, index) => {
      const warnings = warningsAt(way.spot);
      let note = "";
      if (warnings.length > 0) {
        note = `<span class="rp-way-note">${warnings.join(", ")}</span>`;
      }
      let className = "rp-button rp-way";
      const isOnTheWay = goal !== null && !isWalking() && nextSpot(view.spot, goal) === way.spot;
      if (isOnTheWay) {
        className += " is-hinted";
      }
      return `<button type="button" class="${className}" data-act="walk" data-spot="${way.spot}" data-key="way-${way.spot}">${keyHtml(index + 1)}<span>${capitalised(way.name)}</span>${note}</button>`;
    }).join(""));
  }

  function drawMap() {
    let walkTo = null;
    if (isWalking()) {
      walkTo = me().walk.to;
    }
    setHtml(mapElement, mapHtml(view, isStepLit, walkTo));
    const goal = hintGoal();
    for (const button of mapButtons) {
      const spot = Number(button.dataset.spot);
      const isHere = view.spot === spot && !isWalking();
      const warnings = warningsAt(spot);
      let label = `Go to ${placeName(spot)}`;
      if (isHere) {
        label = `${capitalised(placeName(spot))}. You're here`;
        setAttribute(button, "aria-current", "location");
      } else {
        button.removeAttribute("aria-current");
      }
      if (warnings.length > 0) {
        label += `. ${warnings.join(" and ")} there`;
      }
      const friends = view.seats.filter((seat) => {
        return !seat.isYou && seat.spot === spot;
      }).map((seat) => {
        return seat.name;
      });
      if (friends.length > 0) {
        label += `. ${friends.join(" and ")} there`;
      }
      setButton(button, label, !isWatching());
      let marks = warnings.map((word) => {
        return `<i class="rp-mark rp-mark-${word.toLowerCase()}">${word.charAt(0)}</i>`;
      }).join("");
      if (friends.length > 0) {
        marks += `<i class="rp-mark rp-mark-friend">${friends.length}</i>`;
      }
      setHtml(button.querySelector(".rp-place-dot"), marks);
      button.classList.toggle("is-here", isHere);
      button.classList.toggle("is-seen", view.visited.includes(spot));
      button.classList.toggle("is-goal", walkTo === spot);
      button.classList.toggle("is-hinted", goal === spot);
    }
  }

  // The card at the end.
  function drawRest() {
    let points = 0;
    let wrongs = 0;
    let slips = 0;
    let oneChargeCount = 0;
    let litCount = 0;
    for (const result of view.results) {
      points += result.base;
      wrongs += result.wrongs;
      slips += result.slips;
      if (result.outcome === "won") {
        litCount += 1;
      }
      if (result.isInOneGo) {
        oneChargeCount += 1;
      }
    }
    let title = "That's time";
    let text = "The town stays dark for now. You keep everything you scored.";
    if (view.isWon) {
      title = "The hatch is open!";
      text = "All four circuits have their power back. Lovely work, Guardian!";
    }
    setText(find("[data-rest-title]"), title);
    setText(find("[data-rest-text]"), text);
    setHtml(find("[data-rest-tally]"), `<li><span>Circuits lit</span><b>${litCount} of ${view.rounds}</b></li><li><span>Done on one charge</span><b>${oneChargeCount}</b></li><li><span>Shot too early</span><b>${wrongs}</b></li><li><span>Blasts</span><b>${slips}</b></li><li><span>Points</span><b>${points.toLocaleString("en-GB")}</b></li>`);
  }

  // Who is where and what they're doing, only in a party.
  function drawTeam() {
    find("[data-team-card]").hidden = !view.isParty;
    if (!view.isParty) {
      return;
    }
    setHtml(find("[data-team]"), view.seats.map((seat) => {
      let who = safeText(seat.name);
      let className = "";
      if (seat.isYou && !seat.isHuman) {
        who += " (a bot, for you)";
        className = "is-you";
      } else if (seat.isYou) {
        who += " (you)";
        className = "is-you";
      } else if (!seat.isHuman) {
        who += " (bot)";
      }
      let place = capitalised(placeName(seat.spot));
      if (seat.walk !== null) {
        place = `Off to ${placeName(seat.walk.to)}`;
      }
      const jobs = [];
      if (seat.focus !== null && !view.circuits[seat.focus].isDone) {
        jobs.push(view.circuits[seat.focus].name);
      }
      if (seat.chargedUntil !== null && seat.chargedUntil > nowTime()) {
        jobs.push("Arctrician");
      }
      return `<li class="${className}"><b>${who}</b><span>${place}</span><span>${jobs.join(", ")}</span></li>`;
    }).join(""));
  }

  // Tells the page once that the run is over, so that the score is sent.
  function reportOver() {
    if (isOverReported) {
      return;
    }
    let isFinished = view.phase === "done";
    if (!isGuest) {
      isFinished = session.over;
    }
    if (isFinished) {
      isOverReported = true;
      over();
    }
  }

  /* Views coming in. */

  function acceptView(next) {
    previousView = view;
    view = next;
    viewArrivedAt = performance.now();
    if (isGuest && Number.isInteger(view.you)) {
      mySeat = view.you;
    }
    noteAnswers();
    showPart();
    announceChanges();
    draw();
  }

  function refresh() {
    if (isDestroyed) {
      return;
    }
    if (isGuest) {
      draw();
      return;
    }
    stepClock();
    acceptView(viewFor(session.state, mySeat, session.elapsed()));
  }

  /* The 3D town, when there is one. */

  let room = null;
  // Anything that goes wrong in the town takes only the picture away.
  function dropRoom(error) {
    if (error !== undefined) {
      console.info("[reestablish-power] playing without the 3D town", error);
    }
    const oldRoom = room;
    room = null;
    roomElement.hidden = true;
    root.classList.remove("has-room");
    if (oldRoom !== null) {
      try {
        oldRoom.destroy();
      } catch {
        // It was already broken.
      }
    }
    roomViewElement.replaceChildren();
  }
  // Asks something of the room, when there is one.
  function callRoom(ask) {
    if (room === null) {
      return;
    }
    try {
      ask(room);
    } catch (error) {
      dropRoom(error);
    }
  }
  function updateRoom() {
    callRoom((madeRoom) => {
      madeRoom.update(view, nowTime());
      madeRoom.showCable(circuitToShow());
    });
  }
  // The cable that shimmers in the town: the one you point at in the panel, or the one the hint
  // wants you to follow. Null for none.
  function circuitToShow() {
    if (pickedCircuit !== null) {
      return pickedCircuit;
    }
    if (hasHints && isPlaying() && view.hint !== null && ["follow", "node"].includes(view.hint.code)) {
      return view.hint.circuit;
    }
    return null;
  }
  // Takes a tap in the town as a press of the same control in the panel.
  function onRoomPress(target, point) {
    if (view === null) {
      return;
    }
    if (target.k === "shoot" || target.k === "pool") {
      noteFoeTap(point);
    } else if (isStrayTap(point)) {
      return;
    }
    perform(target);
  }
  async function openRoom() {
    try {
      const sceneModule = await import("./reestablish-power-scene.js");
      if (isDestroyed) {
        return;
      }
      roomElement.hidden = false;
      root.classList.add("has-room");
      const made = await sceneModule.createRoom(roomViewElement, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onRoomPress });
      room = made;
      if (isDestroyed || !made.isWebGl()) {
        dropRoom();
        return;
      }
      updateRoom();
    } catch (error) {
      dropRoom(error);
    }
  }

  const sizeWatcher = new ResizeObserver(() => {
    callRoom((madeRoom) => {
      madeRoom.resize();
    });
  });
  sizeWatcher.observe(roomElement);
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function onMotionChange() {
    callRoom((madeRoom) => {
      madeRoom.setMotionReduced(isMotionReduced());
    });
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  /* Presses. */

  function onClick(event) {
    const button = event.target.closest("button");
    if (button === null || view === null) {
      return;
    }
    if (button === hintsToggle) {
      hasHints = !hasHints;
      rememberHintsChoice(hasHints);
      draw();
      return;
    }
    if (button.dataset.tab !== undefined) {
      showTab(button.dataset.tab);
      return;
    }
    const act = button.dataset.act;
    const isPointer = event.detail > 0;
    const point = { x: event.clientX, y: event.clientY };
    if (isPointer && ["node", "walk"].includes(act) && isStrayTap(point)) {
      return;
    }
    if (isPointer && act === "pool") {
      noteFoeTap(point);
    }
    if (act === "done") {
      done();
    } else if (act === "go" || act === "pool") {
      perform({ k: act });
    } else if (act === "hint") {
      followHint();
    } else if (act === "walk") {
      perform({ k: "walk", a: Number(button.dataset.spot) });
    } else if (act === "node") {
      perform({ k: "node", n: Number(button.dataset.node) });
    } else if (act === "shoot" && event.detail === 0) {
      // A finger or a mouse already shot on the way down.
      perform({ k: "shoot", n: Number(button.dataset.n) });
    }
  }

  // Phones show either what's here or the map.
  function showTab(tab) {
    root.setAttribute("data-shown-tab", tab);
    for (const button of tabButtons) {
      setAttribute(button, "aria-pressed", String(button.dataset.tab === tab));
    }
  }

  // Does what the hint says: walks there, or presses the thing it's about.
  function followHint() {
    const goal = hintGoal();
    if (goal !== null) {
      perform({ k: "walk", a: goal });
      return;
    }
    if (!hasHints || !isPlaying() || view.hint === null || view.hint.way !== null) {
      say(quietText());
      return;
    }
    const { code, node } = view.hint;
    if (code === "minotaur") {
      perform({ k: "shoot", n: MINOTAUR });
    } else if (code === "supplicants") {
      perform({ k: "shoot", n: SUPPLICANTS });
    } else if (code === "pool") {
      perform({ k: "pool" });
    } else if (code === "node") {
      perform({ k: "node", n: node });
    }
  }

  // Drops the last quick taps of the game, whatever they land on now.
  function dropStrayTap(event) {
    if (event.detail > 0 && performance.now() - playEndedAt < CALM_MILLISECONDS) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  function noteFoeTap({ x, y }) {
    tapStreak = { x, y, at: performance.now() };
  }

  // Whether a tap is one more of a quick row of taps on a foe that's gone by now, so that whatever
  // took its place under the finger isn't pressed by mistake. The row ends with a short pause.
  function isStrayTap({ x, y }) {
    if (tapStreak === null || performance.now() - tapStreak.at > TAP_STREAK_MILLISECONDS || Math.hypot(x - tapStreak.x, y - tapStreak.y) > TAP_STREAK_PIXELS) {
      return false;
    }
    tapStreak.at = performance.now();
    return true;
  }

  // Shoots once, and keeps shooting until the button or key is let go.
  function startShooting(target) {
    heldShot = target;
    perform({ k: "shoot", n: target });
  }

  function onPointerDown(event) {
    const button = event.target.closest(".rp-foe[data-n]");
    if (button === null || view === null || event.button !== 0) {
      return;
    }
    noteFoeTap({ x: event.clientX, y: event.clientY });
    startShooting(Number(button.dataset.n));
  }
  function stopShooting() {
    if (heldShot !== null && tapStreak !== null) {
      tapStreak.at = performance.now();
    }
    heldShot = null;
  }
  function onContextMenu(event) {
    if (event.target.closest(".rp-foe, .rp-map, .rp-room") !== null) {
      event.preventDefault();
    }
  }
  // The town shows off the cable whose line has the focus or the mouse.
  function onCablePicked(event) {
    const line = event.target.closest("[data-circuit]");
    pickedCircuit = null;
    if (line !== null) {
      pickedCircuit = Number(line.dataset.circuit);
    }
    callRoom((madeRoom) => {
      madeRoom.showCable(circuitToShow());
    });
  }
  function onCableLeft() {
    pickedCircuit = null;
  }

  // Whether the keys belong to the game: it's on show, the focus is in it, or nowhere, and no window
  // is open.
  function isKeyForGame(event) {
    if (view === null || !isInSight(root) || event.ctrlKey || event.metaKey || event.altKey || document.body.classList.contains("modal-open")) {
      return false;
    }
    const focused = document.activeElement;
    if (focused !== null && focused.matches("input, textarea, select")) {
      return false;
    }
    return focused === null || focused === document.body || root.contains(focused);
  }

  function onKeyDown(event) {
    if (!isKeyForGame(event)) {
      return;
    }
    if ((event.key === " " || event.key === "Enter") && performance.now() - playEndedAt < CALM_MILLISECONDS) {
      event.preventDefault();
      return;
    }
    if (!isPlaying()) {
      return;
    }
    if (event.key === " ") {
      onSpaceKey(event);
      return;
    }
    if (room !== null && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      callRoom((madeRoom) => {
        madeRoom.lookBy(event.key);
      });
      return;
    }
    if (!event.repeat) {
      onLetterKey(event.key.toUpperCase());
    }
  }

  function onLetterKey(key) {
    const nodes = nodesHere();
    if (/^[1-8]$/.test(key)) {
      const way = view.ways[Number(key) - 1];
      if (way !== undefined) {
        perform({ k: "walk", a: way.spot });
      }
    } else if (NODE_KEYS.includes(key)) {
      const node = nodes[NODE_KEYS.indexOf(key)];
      if (node !== undefined) {
        perform({ k: "node", n: node.index });
      }
    } else if (key === "F") {
      perform({ k: "pool" });
    } else if (key === "G") {
      followHint();
    } else if (key === "H") {
      if (hasHints) {
        say(hintText());
      } else {
        say("Hints are off. You can switch them on under the town.");
      }
    } else if (key === "B" || key === "N") {
      walkAlongCable(key);
    }
  }

  // B goes back and N goes on, along the first dark cable here (or the first one, when all are lit).
  function walkAlongCable(key) {
    let direction = "back";
    if (key === "N") {
      direction = "on";
    }
    const candidates = view.cables.filter((cable) => {
      return cable[direction] !== null;
    });
    let cable = candidates.find((candidate) => {
      return !candidate.isLit;
    });
    if (cable === undefined) {
      [cable] = candidates;
    }
    if (cable === undefined) {
      refuse("No cable goes that way from here.");
      return;
    }
    perform({ k: "walk", a: cable[direction].spot });
  }

  // The space bar shoots whenever somebody is there to shoot, Supplicants first. Otherwise it
  // presses the button with the focus, as on any page.
  function onSpaceKey(event) {
    const target = [SUPPLICANTS, MINOTAUR].find((candidate) => {
      return foeHere(candidate) !== null;
    });
    if (target === undefined && heldShot === null) {
      return;
    }
    event.preventDefault();
    if (!event.repeat && target !== undefined) {
      startShooting(target);
    }
  }

  function onKeyUp(event) {
    if (event.key === " " && heldShot !== null) {
      event.preventDefault();
      heldShot = null;
    }
  }

  // A height kept from before the screen was turned would be wrong.
  function onWindowResize() {
    panelElement.style.minHeight = "";
  }

  window.addEventListener("resize", onWindowResize);
  root.addEventListener("click", dropStrayTap, true);
  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("contextmenu", onContextMenu);
  const cablesElement = find("[data-cables]");
  cablesElement.addEventListener("focusin", onCablePicked);
  cablesElement.addEventListener("pointerover", onCablePicked);
  cablesElement.addEventListener("focusout", onCableLeft);
  cablesElement.addEventListener("pointerleave", onCableLeft);
  window.addEventListener("pointerup", stopShooting);
  window.addEventListener("pointercancel", stopShooting);
  window.addEventListener("blur", stopShooting);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);

  /* Start. */

  let stopListening = null;
  if (isGuest) {
    stopListening = coop.onView(acceptView);
  } else {
    stopListening = session.on("change", refresh);
    refresh();
  }
  const tickTimer = window.setInterval(refresh, TICK_MILLISECONDS);
  const pumpTimer = window.setInterval(pump, PUMP_MILLISECONDS);
  // Start is ready to press. The page's name window hands the focus back when it closes,
  // which can be a moment after this, so it is asked for again.
  const startButton = find('[data-act="go"]');
  startButton.focus({ preventScroll: true });
  const focusTimer = window.setTimeout(() => {
    if (shownPart === "start" && !root.contains(document.activeElement)) {
      startButton.focus({ preventScroll: true });
    }
  }, 300);
  openRoom();

  return {
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      clearInterval(tickTimer);
      clearInterval(pumpTimer);
      clearTimeout(focusTimer);
      clearTimeout(doneTimer);
      clearTimeout(blankTimer);
      if (typeof stopListening === "function") {
        stopListening();
      }
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("pointerup", stopShooting);
      window.removeEventListener("pointercancel", stopShooting);
      window.removeEventListener("blur", stopShooting);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      sizeWatcher.disconnect();
      stopFollowingSettings();
      soundToggle.destroy();
      player.dispose();
      dropRoom();
      releasePictures(root);
      root.remove();
    },
  };
}
