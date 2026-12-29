// Solve the Riddle's play screen. It draws only from the "view" that viewFor() in
// js/games/solve-the-riddle-view.js gives for one player, so nobody is shown what they may
// not see. The panel of real buttons (a map, a card for every lens near you, and the foes)
// plays the whole game. A 3D room (js/play/solve-the-riddle-scene.js) goes above it when
// there is one: it is only a second way to press the same things, and a missing or broken
// room just leaves the panel.
//
// Where views come from:
// - Alone, or as a party's host: viewFor(session.state, seat, session.elapsed()) every
//   200 ms and after every change. The same loop asks autoAction() whether time has moved
//   the game on. Moves are stamped with the game time and the seat.
// - As a party's guest: run.coop.onView() delivers views, and moves go to
//   run.coop.sendIntent() without a time or a seat (the host stamps them).
//
// Test hooks: data-act (go, walk, turn, place, light, take, shoot, done), data-n (who is shot),
// data-area, data-node, data-room, data-symbol, data-status, data-hint, data-timer.

import { hydrateIcons, isInSight } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { AREA_NAMES, autoAction, NODES, ROOMS, stepsBetween, SYMBOL_NAMES, viewFor } from "../games/solve-the-riddle.js";
import { bestWay, CENTRE } from "../games/solve-the-riddle-map.js";
import { BEAM_MILLISECONDS, HAND_MILLISECONDS, isPossible, ROUND_COUNT, SHOT_MILLISECONDS, STEP_MILLISECONDS } from "../games/solve-the-riddle-ops.js";
import { dialHtml, mapHtml, spriteHtml, symbolHtml } from "./solve-the-riddle-art.js";
import { exitName, findRightWay, findWay, nodeName, nodeNameInside } from "./solve-the-riddle-plan.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";
import { canUseWebGl2 } from "./verity-scene-common.js";

const SOUND_FOLDER = "/sounds/solve-the-riddle";
const SOUND_LEVELS = {
  shot: 0.3,
  take: 0.6,
  place: 0.6,
  turn: 0.4,
  light: 0.6,
  revealed: 0.6,
  right: 0.7,
  truth: 0.75,
  wrong: 0.6,
  broke: 0.6,
  warning: 0.6,
  struck: 0.55,
  banished: 0.5,
  tick: 0.4,
  late: 0.7,
  won: 0.8,
  refused: 0.45,
};

const TICK_MILLISECONDS = 200;
// How often a waiting press or a held button is tried.
const PUMP_MILLISECONDS = 50;
const MESSAGE_MILLISECONDS = 5000;
// Text that is said twice in a row is taken away for this long, so that it is noticed again.
const BLANK_MILLISECONDS = 120;
const BLANK_TEXT = "\u00a0";
const LOW_SECONDS = 10;
// How much a message matters. A smaller one never takes the place of a bigger one.
const RANKS = { small: 0, news: 1, danger: 2 };
// Quick taps at the end of the game must not land on the button that takes their place.
const CALM_MILLISECONDS = 700;
// A press this long before the wheels stop turning is kept; an earlier one is refused.
const EARLY_PRESS_MILLISECONDS = 900;
const LOCKED_TEXT = "That one's locked. Its light stays on until the whole truth is filled in.";
// The map shows the way of the light this long after it reached a wrong wheel.
const WRONG_WAY_MILLISECONDS = 2200;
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
// A move that counts as lost is still watched for this long: its late answer tells how slow the
// connection is.
const LATE_ANSWER_MILLISECONDS = 8000;
const DRAG_START_PIXELS = 10;
const HINTS_KEY = "destinycorridors.solve-the-riddle.hints";

const LIGHT_NAMES = ["front", "left", "right"];
const SLOT_WORDS = ["first", "second", "third"];
const SPEAKER = 0;
const BEARER = 1;
const TORMENTOR = 2;
const FOE_NAMES = ["Truthspeaker", "Lens Bearer", "Tormentor"];
// Which foe the space bar shoots when there are more.
const SHOOT_ORDER = [TORMENTOR, SPEAKER, BEARER];
const CARD_COUNT = 4;
const TURN_KEYS = ["Q", "W", "E", "R"];
const SECOND_KEYS = ["A", "S", "D", "F"];

// The areas as buttons on the map, in the order of their keys 1 to 8 (from the top left to
// the bottom right): the area, its short name, and its box on the map in hundredths.
const AREA_BUTTONS = [
  { area: 5, name: "Upper left", box: [1.2, 2.5, 21.6, 46] },
  { area: 3, name: "Behind the wheel", box: [35, 10.5, 30.5, 22.5] },
  { area: 7, name: "Upper right", box: [77.3, 2.5, 21.6, 46] },
  { area: 1, name: "Left hall", box: [22.9, 33.8, 17.6, 59.5] },
  { area: 0, name: "Centre", box: [40.7, 34, 18.6, 65] },
  { area: 2, name: "Right hall", box: [59.5, 33.8, 17.6, 59.5] },
  { area: 4, name: "Lower left", box: [1.2, 50, 21.6, 43.3] },
  { area: 6, name: "Lower right", box: [77.3, 50, 21.6, 43.3] },
];

/* The start page. */

export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "The great wheel shows three symbols, and some are missing. You fill in six, one at a time.",
        "Find the <strong>Truthspeaker</strong> in a side room and shoot him. He'll show you the next symbol.",
        "Find the side room whose wheel has that symbol. That's where the light has to go.",
        "Shoot <strong>Lens Bearers</strong> for spare lenses, and set them in the empty sockets on the way.",
        "Turn each lens so it points to the next one, then switch on a light in the centre.",
        "A light that finds its wheel stays on. The next one starts from another lens in the centre, right beside it.",
      ],
    },
    {
      title: "Good to know",
      points: [
        "The wheels in the side rooms only change once the whole truth is filled in, so remember what you've seen.",
        "Lenses in a light that's stayed on are locked. You'll see a padlock on them, and nothing can move or break them.",
        "Line things up before you switch the light on. A lens in the light breaks on its third turn.",
        "Switch a light off before it's found its wheel and the lenses it shone through are gone.",
        "Wrong wheel? The lenses in that light break and a Tormentor turns up. Shoot him, or leave before his scythe falls.",
        "Know your lore? Then you don't always need the Truthspeaker.",
        "On the map, the gold Y is you and the purple diamonds are Lens Bearers.",
      ],
    },
    {
      title: "With friends",
      points: ["Up to three of you share the room. Bots fill any empty seats, and they'll leave the light to you."],
    },
    {
      title: "Keys",
      points: [
        "<kbd>1</kbd> to <kbd>8</kbd> walk. <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> turn a lens, and the key below it places one or switches its light.",
        "<kbd>T</kbd> picks a lens up and <kbd>Space</kbd> shoots. The arrows look round, and <kbd>Enter</kbd> skips a scene.",
      ],
    },
  ]);
}

// The sound control under the start panel.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "rd-intro";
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

// The look back on the score page: how it ended, and a row per beam.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finalView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  let rightCount = 0;
  const rows = view.results.map((result, round) => {
    if (result === null) {
      return `<tr><td>Beam ${round + 1}</td><td>Not played</td><td></td><td></td><td class="num">0</td></tr>`;
    }
    let outcome = "Out of time";
    if (result.outcome === "won") {
      outcome = "Right wheel";
      rightCount += 1;
    }
    return `<tr><td>Beam ${round + 1}</td><td>${outcome}</td><td>${result.wrongs}</td><td>${result.slips}</td><td class="num">${result.base}</td></tr>`;
  }).join("");
  let heading = "How your beams went";
  if (isShared) {
    heading = "How the beams went";
  }
  let ending = `${rightCount} of ${ROUND_COUNT} beams found the right wheel.`;
  if (view.isWon) {
    ending = "All six beams found their wheel. The riddle's solved, Guardian!";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <p>${ending}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Every beam"><table class="data-table play-table">
          <thead><tr><th>Beam</th><th>What happened</th><th>Wrong wheels</th><th>Slip-ups</th><th class="num">Base points</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

/* Small helpers. */

function safeText(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// "1:05" for a number of milliseconds, never below zero.
function clockText(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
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

function pointsText(points) {
  return `${points.toLocaleString("en-GB")} points`;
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

/* The screen's HTML. */

// "in the centre", or "behind the wheel".
function inArea(area) {
  if (AREA_NAMES[area].startsWith("behind")) {
    return AREA_NAMES[area];
  }
  return `in ${AREA_NAMES[area]}`;
}

// "to the centre", or "behind the wheel".
function toArea(area) {
  if (AREA_NAMES[area].startsWith("behind")) {
    return AREA_NAMES[area];
  }
  return `to ${AREA_NAMES[area]}`;
}

function areaHtml({ area, name, box }, index) {
  const [left, top, width, height] = box;
  return `<button type="button" class="rd-area" data-act="walk" data-area="${area}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%">
    <span class="rd-area-name"><kbd class="rd-key" aria-hidden="true">${index + 1}</kbd>${name}</span>
  </button>`;
}

function cardHtml(index) {
  return `<div class="rd-lens" role="group" data-card="${index}" hidden>
    <span class="rd-lens-words"><b class="rd-lens-name"></b> <span class="rd-lens-note"></span><span class="rd-lens-aim"></span></span>
    <span class="rd-lens-dial"></span>
    <span class="rd-lens-buttons">
      <button type="button" class="rd-button" data-act="turn"><kbd class="rd-key" aria-hidden="true">${TURN_KEYS[index]}</kbd>Turn</button>
      <button type="button" class="rd-button rd-second" data-act="place"><kbd class="rd-key" aria-hidden="true">${SECOND_KEYS[index]}</kbd><span class="rd-second-word"></span></button>
    </span>
  </div>`;
}

function foeHtml(target) {
  return `<button type="button" class="rd-foe rd-foe-${target}" data-act="shoot" data-n="${target}" hidden>
    <span class="rd-foe-words"><b>Shoot the <span class="rd-foe-name">${FOE_NAMES[target]}</span></b><span class="rd-foe-hits"></span></span>
    <span class="rd-health" aria-hidden="true"><span></span></span><kbd class="rd-key" aria-hidden="true">Space</kbd>
  </button>`;
}

function roomHtml(area) {
  const { name } = AREA_BUTTONS.find((button) => {
    return button.area === area;
  });
  return `<li class="rd-seen" data-room="${area}"><span class="rd-seen-art"></span><span class="rd-seen-words"><span>${name}<span class="rd-seen-lit" hidden> (lit)</span></span><b class="rd-seen-name"></b></span></li>`;
}

function screenHtml() {
  // The strip goes the way the map does: the upper rooms, then the lower ones.
  const strip = [ROOMS[1], ROOMS[3], ROOMS[0], ROOMS[2]];
  return `
    ${spriteHtml()}
    <div class="rd-bar panel">
      <div class="rd-bar-round"><b data-round>Beam 1 of ${ROUND_COUNT}</b><span class="rd-beams" data-beams role="img"></span></div>
      <div class="rd-truth" data-truth role="img"></div>
      <span class="rd-clock" data-timer-box hidden><span class="rd-clock-label">Time left</span> <b data-timer></b></span>
    </div>
    <div class="rd-play">
      <div class="rd-room" data-room-box hidden><div class="rd-room-view" data-room-view></div></div>
      <div class="rd-side">
        <div class="rd-says"><p class="rd-status" data-status role="status" aria-live="polite"></p><p class="rd-hint" data-hint></p></div>
        <div class="rd-table" data-panel>
          <section class="rd-part rd-card" data-part="start">
            <img class="rd-start-art" data-picture="/images/games/solve-the-riddle.webp" width="960" height="540" alt="">
            <p class="rd-card-text">The great wheel tells a truth. Fill in what's missing.</p>
            <button type="button" class="btn btn-primary rd-main-button" data-act="go">Turn a lens to start</button>
          </section>
          <div class="rd-part rd-board" data-part="board" hidden>
            <section class="rd-map" aria-label="The floor"><div class="rd-map-holder" data-map></div>${AREA_BUTTONS.map(areaHtml).join("")}</section>
            <ul class="rd-strip" aria-label="The wheels you've seen">${strip.map(roomHtml).join("")}</ul>
            <section class="rd-here" aria-label="What's here" data-here>
              <h3 class="rd-here-title" data-here-title></h3>
              <div class="rd-lenses">${[...Array(CARD_COUNT).keys()].map(cardHtml).join("")}</div>
              <div class="rd-foes" data-foes>${[BEARER, SPEAKER, TORMENTOR].map(foeHtml).join("")}<button type="button" class="rd-foe rd-take" data-act="take" hidden><span class="rd-foe-words"><b>Pick up the lens</b></span><kbd class="rd-key" aria-hidden="true">T</kbd></button></div>
            </section>
          </div>
          <section class="rd-part rd-card" data-part="rest" hidden>
            <h3 class="rd-card-title" data-rest-title tabindex="-1"></h3>
            <p class="rd-card-text" data-rest-text></p>
            <ul class="rd-tally" data-rest-tally></ul>
            <button type="button" class="btn btn-primary rd-main-button" data-act="done">See your score</button>
          </section>
        </div>
      </div>
      <div class="rd-extras">
        <section class="panel rd-team-card" data-team-card hidden><h3>Your team</h3><ul class="rd-team" data-team></ul></section>
        <div class="rd-bar-tools"><button type="button" class="btn btn-quiet rd-hints-toggle" role="switch" data-hints-toggle>Hints <span aria-hidden="true" data-hints-state></span></button></div>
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
  root.className = "rd";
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
  const panelElement = find("[data-panel]");
  const mapElement = find("[data-map]");
  const hereElement = find("[data-here]");
  const roomElement = find("[data-room-box]");
  const roomViewElement = find("[data-room-view]");
  const hintsToggle = find("[data-hints-toggle]");
  const areaButtons = findAll(".rd-area");
  const cards = findAll(".rd-lens");
  const foeButtons = findAll(".rd-foe[data-n]");
  const takeButton = find(".rd-take");

  /* What the screen remembers. */

  let view = null;
  let previousView = null;
  let viewArrivedAt = performance.now();
  let message = noMessage();
  // The status line stays empty until then, while a repeated message is taken away.
  let blankUntil = -Infinity;
  let blankTimer = null;
  let hasHints = readHintsChoice();
  // The one early press that waits for its turn, or null.
  let waitingMove = null;
  // Who is shot again and again while a button or the space bar is held, or null.
  let heldShot = null;
  // The lens whose possible ways the map shows, or null.
  let pickedNode = null;
  // The way the light went to a wheel, for the map: { path, room, before, until }, or null.
  let journey = null;
  let shownPart = "start";
  let playEndedAt = -Infinity;
  // Whether the table has just come up and may have to be scrolled to.
  let hasTableToShow = false;
  // The most pixels the table has needed so far.
  let keptHeight = 0;
  let doneTimer = null;
  // A guest's moves, by this device's own clock: when the next one may go, the ones the
  // views haven't shown the effect of yet, and how long the host's answers take.
  let guestFreeAt = -Infinity;
  let guestMargin = GUEST_MARGIN_MILLISECONDS;
  let unansweredMoves = [];
  let givenUpMoves = [];
  // 0 until the first answer.
  let answerDelay = 0;
  let hasWarnedOfTime = false;
  let lastTickSecond = -1;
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
  let isSoundLoaded = false;
  // Loads the sounds inside a press, once sound is on, so that the browser lets them play.
  function unlockSound() {
    if (!isSoundLoaded && getSettings().game_sound === true) {
      isSoundLoaded = true;
      player.preload();
    }
  }
  const soundToggle = createSoundToggle({ hasVolume: true });
  find(".rd-bar-tools").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    unlockSound();
  });
  unlockSound();

  /* Small drawing helpers: each changes the page only when something is new. */

  function setHtml(target, html) {
    if (shownHtml.get(target) !== html) {
      shownHtml.set(target, html);
      target.innerHTML = html;
    }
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
      player.play("refused");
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
    return view.phase === "beam";
  }

  // Whether the next beam hasn't opened yet (the wheels only turn when a new truth begins).
  function isSettling() {
    return isPlaying() && nowTime() < view.openAt;
  }

  // Whether the side rooms' wheels are turning too: only before the first beam of a truth.
  function areWheelsTurning() {
    return isSettling() && view.isNewTruth;
  }

  // Whether the beam before this one ran out of time, so that no light found its wheel.
  function isLastBeamLost() {
    return view.round > 0 && view.results[view.round - 1].outcome === "lost";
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

  // What the view says about a side room, or null for another area.
  function roomOf(area) {
    const room = view.rooms.find((candidate) => {
      return candidate.area === area;
    });
    if (room === undefined) {
      return null;
    }
    return room;
  }

  // The lenses and holders you can reach where you stand (never the fixed ones).
  function nodesHere() {
    return view.nodes.filter((node) => {
      return node.area === view.area && node.kind !== "fixed";
    });
  }

  // The way of the light the player should be building, as far as they can know: [{ node, turn }]
  // from the main lens on, or null. It only uses what the view shows.
  function advisedWay() {
    if (!isPlaying() || isSettling()) {
      return null;
    }
    const target = view.rooms.find((room) => {
      if (room.symbol === null) {
        return false;
      }
      if (view.revealed !== null) {
        return room.symbol === view.revealed;
      }
      const isAnythingShown = view.truth.symbols.some((symbol) => {
        return symbol !== null;
      });
      return isAnythingShown && isPossible(view.truth.symbols, view.truth.slot, room.symbol);
    });
    if (target === undefined) {
      return null;
    }
    const turns = view.nodes.map((node) => {
      return node.turn;
    });
    const way = bestWay(target.area, turns, (node) => {
      return view.nodes[node].hasLens;
    }, (node) => {
      return view.nodes[node].isLocked;
    });
    if (way.length === 0) {
      return null;
    }
    return way;
  }

  // The next thing to do on that way for a hint: the step { node, turn }, or null.
  function advisedStep() {
    const way = advisedWay();
    if (way === null) {
      return null;
    }
    let step;
    if (view.hint === "place") {
      const empty = way.filter((candidate) => {
        return !view.nodes[candidate.node].hasLens;
      });
      step = empty.find((candidate) => {
        return NODES[candidate.node].area === view.area;
      });
      if (step === undefined) {
        [step] = empty;
      }
    } else if (view.hint === "turn") {
      const crooked = way.filter((candidate) => {
        return view.nodes[candidate.node].turn !== candidate.turn;
      });
      step = crooked.find((candidate) => {
        return NODES[candidate.node].area === view.area;
      });
      if (step === undefined) {
        [step] = crooked;
      }
    } else if (view.hint === "light" && view.call === null) {
      [step] = way;
    }
    if (step === undefined) {
      return null;
    }
    return step;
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
      return "Turn a lens to start first.";
    }
    if (view.openAt - nowTime() > EARLY_PRESS_MILLISECONDS) {
      if (view.isNewTruth) {
        return "Hold on, the wheels are still turning.";
      }
      if (isLastBeamLost()) {
        return "Hold on, the next symbol's coming up.";
      }
      return "Hold on, the light's still on its way.";
    }
    if (action.k === "walk") {
      if (action.a === view.area && me().walk === null) {
        return `You're already ${inArea(action.a)}.`;
      }
      return null;
    }
    if (me().walk !== null) {
      // On a walk the next place is where the move will count.
      return null;
    }
    if (action.k === "shoot") {
      if (foeHere(action.n) === null) {
        return "Nobody to shoot here.";
      }
      return null;
    }
    if (action.k === "take") {
      if (me().isCarrying) {
        return "You can only carry one lens. Set yours in a socket first.";
      }
      if (!view.canTake) {
        return "There's no lens to pick up here.";
      }
      return null;
    }
    const node = view.nodes[action.n];
    if (node.area !== view.area) {
      return `You can't reach that from here. It's ${inArea(node.area)}.`;
    }
    if (node.isLocked) {
      return LOCKED_TEXT;
    }
    if (action.k === "place" && node.hasLens) {
      return "There's a lens in that one already.";
    }
    if (action.k === "place" && !me().isCarrying) {
      return "You haven't got a lens. Lens Bearers in the side rooms drop them.";
    }
    return null;
  }

  // Whether the next move may go now. A guest counts from its own last move, because the
  // host's answer to it takes a while.
  function canMoveNow() {
    if (isGuest) {
      return performance.now() >= guestFreeAt && nowTime() >= Math.max(view.openAt, me().dazedUntil) && me().walk === null;
    }
    return nowTime() >= view.readyAt;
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
    if (canMoveNow()) {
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
    if (action.k === "shoot") {
      player.play("shot");
    } else if (action.k === "turn") {
      player.play("turn");
      pickedNode = action.n;
    } else if (action.k === "light") {
      player.play("light");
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
    let pause = HAND_MILLISECONDS;
    if (action.k === "shoot") {
      pause = SHOT_MILLISECONDS;
    } else if (action.k === "walk") {
      pause = STEP_MILLISECONDS * stepsBetween(view.area, action.a);
    }
    guestFreeAt = now + pause + guestMargin;
    let turnBefore = null;
    if (action.k === "turn") {
      turnBefore = view.nodes[action.n].turn;
    }
    let litBefore = null;
    if (action.k === "light") {
      litBefore = view.nodes[action.n].isLit;
    }
    unansweredMoves.push({ action, isSecondTry, turnBefore, litBefore, isHeld: heldShot !== null, sentAt: now, firstSentAt });
  }

  // Whether the newest view shows what a move was for.
  function hasWorked({ action, turnBefore, litBefore }) {
    if (action.k === "go") {
      return view.phase !== "intro";
    }
    if (action.k === "walk") {
      return me().walk !== null || view.area === action.a;
    }
    if (action.k === "take") {
      return me().isCarrying;
    }
    if (action.k === "place") {
      return view.nodes[action.n].hasLens || !me().isCarrying;
    }
    if (action.k === "turn") {
      return view.nodes[action.n].turn !== turnBefore;
    }
    return action.k === "light" && view.nodes[action.n].isLit !== litBefore;
  }

  // Takes the moves off the list that a new view answers. The host's readyAt moves on with
  // every move it takes, so a change that no other move explains is a shot that counted.
  function noteAnswers() {
    if (previousView === null || unansweredMoves.length + givenUpMoves.length === 0) {
      return;
    }
    const isNewStart = view.round !== previousView.round || view.phase !== previousView.phase;
    if (isNewStart || isWatching() || me().dazedUntil > previousView.seats[previousView.you].dazedUntil || view.wrongs !== previousView.wrongs) {
      const start = unansweredMoves.find((move) => {
        return move.action.k === "go";
      });
      if (start !== undefined) {
        answerDelay = performance.now() - start.firstSentAt;
      }
      unansweredMoves = [];
      givenUpMoves = [];
      return;
    }
    const watched = [...givenUpMoves, ...unansweredMoves];
    let answered = watched.filter((move) => {
      return move.action.k !== "shoot" && hasWorked(move);
    });
    if (answered.length === 0 && view.readyAt !== previousView.readyAt) {
      answered = watched.filter((move) => {
        return move.action.k === "shoot";
      }).slice(0, 1);
    }
    if (answered.length > 0) {
      answerDelay = Math.max(...answered.map((move) => {
        return performance.now() - move.firstSentAt;
      }));
    }
    function isOpen(move) {
      return !answered.includes(move);
    }
    unansweredMoves = unansweredMoves.filter(isOpen);
    givenUpMoves = givenUpMoves.filter(isOpen);
  }

  // Looks for a move that never got an answer. A walk, a lens picked up or placed is sent once
  // more, because doing it twice does no harm. For the others you're told, and can press again.
  function chaseLostMove() {
    const now = performance.now();
    givenUpMoves = givenUpMoves.filter((move) => {
      return now - move.sentAt < LATE_ANSWER_MILLISECONDS;
    });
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
    const isStillAllowed = refusalFor(lost.action) === null;
    if (["walk", "take", "place"].includes(lost.action.k) && isStillAllowed && !lost.isSecondTry && waitingMove === null) {
      if (canMoveNow()) {
        unansweredMoves = unansweredMoves.filter((move) => {
          return move !== lost;
        });
        sendToHost(lost.action, true, lost.firstSentAt);
      }
      return;
    }
    unansweredMoves = unansweredMoves.filter((move) => {
      return move !== lost;
    });
    givenUpMoves.push(lost);
    if (!isStillAllowed) {
      return;
    }
    guestMargin = Math.min(GUEST_MOST_MARGIN_MILLISECONDS, guestMargin + GUEST_MARGIN_STEP_MILLISECONDS);
    if (lost.isHeld || waitingMove !== null) {
      return;
    }
    if (answerDelay > 0) {
      refuse("That didn't get through. Try again.");
    } else {
      // Perhaps the host is only slow, and pressing again would do it twice.
      say("No answer yet. Give it a moment before you press again.");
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
    if (!canMoveNow()) {
      return;
    }
    if (waitingMove !== null) {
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
    if (heldShot !== null && !isWatching() && isPlaying() && foeHere(heldShot) !== null) {
      sendMove({ k: "shoot", n: heldShot });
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
      return;
    }
    if (isWatching() && previousView.seats[previousView.you].isHuman) {
      waitingMove = null;
      heldShot = null;
    }
    if (view.phase !== previousView.phase || view.round !== previousView.round) {
      waitingMove = null;
      heldShot = null;
      pickedNode = null;
      message = noMessage();
    }
    if (view.phase === "beam" && previousView.phase === "intro") {
      player.play("light");
      say("The great wheel breaks its truth apart. Watch what's left!");
    }
    const hasJustSettled = isPlaying() && view.round === previousView.round && previousView.t < view.openAt && view.t >= view.openAt;
    if (view.area !== previousView.area) {
      pickedNode = null;
      announceArrival();
    } else if (hasJustSettled) {
      // You stood in a side room while its wheel turned.
      announceArrival();
    }
    announceHands();
    announceLight();
    announceTormentor();
    const event = view.lastEvent;
    const before = previousView.lastEvent;
    if (event !== null && (before === null || before.at !== event.at || before.kind !== event.kind || before.seat !== event.seat)) {
      announceEvent(event);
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

  // You came into another area: what its wheel shows, and whether the Truthspeaker is there.
  function announceArrival() {
    const room = roomOf(view.area);
    if (room === null || isSettling()) {
      return;
    }
    let text = "";
    if (room.symbol !== null) {
      text = `This wheel shows ${SYMBOL_NAMES[room.symbol]}.`;
    }
    if (room.isLit) {
      text += " It's lit already.";
    }
    if (view.revealed !== null && room.symbol === view.revealed) {
      text += " That's the one you want!";
    }
    if (foeHere(SPEAKER) !== null) {
      text += " And there's the Truthspeaker!";
    }
    // Only passing through is small news.
    let rank = RANKS.news;
    if (me().walk !== null) {
      rank = RANKS.small;
    }
    say(text, rank);
  }

  // Lenses you picked up or set, and lenses that others set.
  function announceHands() {
    const before = previousView.seats[previousView.you];
    if (!isWatching() && me().isCarrying && !before.isCarrying) {
      player.play("take");
      say("You've got a lens. Set it in an empty socket.");
    }
    if (view.round !== previousView.round) {
      return;
    }
    const placed = view.nodes.find((node) => {
      return node.hasLens && !previousView.nodes[node.index].hasLens;
    });
    if (placed !== undefined) {
      player.play("place");
      const isMine = before.isCarrying && !me().isCarrying && placed.area === view.area;
      let who = "Somebody's";
      if (isMine) {
        who = "You've";
      }
      say(`${who} set a lens in ${nodeNameInside(placed.index)}. It points to ${exitName(NODES[placed.index].exits[placed.turn])}.`);
    }
  }

  // The light came on, moved or went out, without reaching a wheel.
  function announceLight() {
    if (view.round !== previousView.round || view.wrongs !== previousView.wrongs) {
      return;
    }
    if (view.beam === null) {
      const isPutOut = previousView.beam !== null && (view.lastEvent === null || view.lastEvent.kind !== "wrong" || view.lastEvent.at < previousView.t);
      if (isPutOut) {
        say("The light's off, and the lenses it went through are gone.");
      }
      return;
    }
    if (previousView.beam === null || JSON.stringify(previousView.beam) !== JSON.stringify(view.beam)) {
      say(beamText());
    }
  }

  // Where the light stops now, in a few words. The map shows the way it takes.
  function beamText() {
    const { end } = view.beam;
    if (end.kind === "socket") {
      return `The light stops at ${nodeNameInside(end.node)}. It's empty.`;
    }
    if (end.kind === "wall") {
      return "The light ends at a wall.";
    }
    if (end.kind === "locked") {
      return `The light stops at ${nodeNameInside(end.node)}. That one's locked to another light.`;
    }
    if (end.kind === "wheel") {
      return "The light reaches a wheel that's lit already.";
    }
    return `The light runs back into ${nodeNameInside(end.node)}.`;
  }

  // Every locked light's way in words, for the map's label.
  function locksText() {
    return view.locks.map((lock) => {
      const names = lock.path.map(nodeNameInside);
      return `A locked light goes from ${names[0]} to ${names.slice(1).join(", then ")}, and on to the wheel in ${AREA_NAMES[lock.room]}. `;
    }).join("");
  }

  // The way of the light that isn't locked in words, for the map's label.
  function beamWayText() {
    if (view.beam === null && view.locks.length > 0) {
      return "No other light is on.";
    }
    if (view.beam === null) {
      return "The light's off.";
    }
    const { path, end } = view.beam;
    const names = path.map(nodeNameInside);
    let text = `The light goes from ${names[0]}`;
    if (names.length > 1) {
      text += ` to ${names.slice(1).join(", then ")}`;
    }
    if (end.kind === "socket") {
      return `${text}, and stops at ${nodeNameInside(end.node)}, which is empty.`;
    }
    if (end.kind === "wall") {
      return `${text}, and ends at a wall.`;
    }
    if (end.kind === "locked") {
      return `${text}, and stops at ${nodeNameInside(end.node)}, which is locked to another light.`;
    }
    if (end.kind === "wheel") {
      return `${text}, and reaches a wheel that's lit already.`;
    }
    return `${text}, and runs back into ${nodeNameInside(end.node)}.`;
  }

  // The Tormentor came to where you are, or lifts his scythe there. That is said with the
  // hints on or off, and goes away as soon as you've moved.
  function announceTormentor() {
    if (isWatching()) {
      return;
    }
    const isScytheUp = isScytheOverMe(view);
    if (isScytheUp && !isScytheOverMe(previousView)) {
      player.play("warning");
      say("The scythe's going up! Get out of here!", RANKS.danger);
    } else if (!isScytheUp && message.rank === RANKS.danger) {
      message = noMessage();
    }
  }

  function isScytheOverMe(someView) {
    return someView.tormentor !== null && someView.tormentor.strikeAt !== null && someView.tormentor.area === someView.area;
  }

  // The things the rules think worth telling.
  function announceEvent(event) {
    const isMine = event.seat === view.you && !isWatching();
    const who = whoHas(event.seat);
    if (event.kind === "revealed") {
      player.play("revealed");
      say(`${who} beaten the Truthspeaker. The next symbol is ${SYMBOL_NAMES[view.revealed]}!`);
    } else if (event.kind === "right" || event.kind === "truth") {
      announceRight(event.kind);
    } else if (event.kind === "late") {
      player.play("late");
      say("Out of time! The great wheel fills that symbol in by itself, and this beam scores nothing.");
    } else if (event.kind === "wrong") {
      player.play("wrong");
      showJourney(findWay(previousView, null), WRONG_WAY_MILLISECONDS);
      let text = "Wrong wheel! The lenses break, and a Tormentor rises in the centre.";
      if (view.locks.length > 0) {
        text = "Wrong wheel! That light's lenses break, and a Tormentor rises in the centre.";
      }
      say(text);
    } else if (event.kind === "broke") {
      player.play("broke");
      say(`${who} broken a lens. Three turns in the light is one too many.`);
    } else if (event.kind === "struck" && (isMine || previousView.area === view.area)) {
      player.play("struck");
      if (isMine) {
        say("The scythe got you! Give yourself a moment.");
      } else {
        say(`${view.seats[event.seat].name} got hit by the scythe.`);
      }
    } else if (event.kind === "banished") {
      player.play("banished");
      say("The Tormentor's gone. Back to the riddle.");
    } else if (event.kind === "ready" && view.call !== null) {
      say(`${view.seats[event.seat].name} says “Every lens is set. Switch on the ${LIGHT_NAMES[view.call.main]} light!”`);
    }
  }

  // The light found the right wheel. The view already counts the next round.
  function announceRight(kind) {
    let round = view.round - 1;
    if (view.phase === "done") {
      round = ROUND_COUNT - 1;
    }
    const { base } = view.results[round];
    if (view.filled === null) {
      // A guest who missed some views hears of it when the wheels have stopped again.
      player.play("right");
      say(`A wheel hums to life! ${pointsText(base)}.`);
      return;
    }
    const { symbols, slot } = view.filled;
    const way = findRightWay(previousView, view);
    showJourney(way, view.openAt - nowTime());
    if (view.phase === "done") {
      player.play("won");
      showJourney(way, CALM_MILLISECONDS);
      say(`A wheel hums to life! That's the last truth whole, for ${pointsText(base)}.`);
    } else if (kind === "truth") {
      player.play("truth");
      say(`A wheel hums to life! The truth's whole. ${pointsText(base)}.`);
    } else {
      player.play("right");
      let ending = "and its light stays on";
      if (view.locks.some((lock) => { return lock.round === round && lock.isMoved; })) {
        ending = "and its light takes a shorter way, clear of the next wheel";
      }
      say(`A wheel hums to life! ${SYMBOL_NAMES[symbols[slot]]} is in place, ${ending}. ${pointsText(base)}.`);
    }
  }

  // Shows the light's whole way on the map for a moment.
  function showJourney(way, milliseconds) {
    if (way !== null) {
      journey = { ...way, before: previousView, until: nowTime() + milliseconds };
    }
  }

  // Said once for each beam when its time runs low.
  function announceTime() {
    if (!isPlaying() || isSettling()) {
      return;
    }
    const left = view.endsAt - nowTime();
    if (left > LOW_SECONDS * 1000) {
      hasWarnedOfTime = false;
    } else if (!hasWarnedOfTime && left > 1000) {
      hasWarnedOfTime = true;
      say(`${Math.ceil(left / 1000)} seconds left for this beam!`);
    }
  }

  /* Drawing. */

  function draw() {
    if (view === null || isDestroyed) {
      return;
    }
    const focused = document.activeElement;
    const wasInHere = hereElement.contains(focused);
    announceTime();
    showPart();
    drawBar();
    if (shownPart === "board") {
      drawBoard();
      keepHeight();
      bringTableIntoView();
    } else if (shownPart === "rest") {
      drawRest();
    }
    drawTeam();
    drawWords();
    if (wasInHere && focused.closest("[hidden]") !== null) {
      moveFocusOn();
    }
    updateRoom();
    reportOver();
  }

  // The button with the focus is gone (a foe fell, or you walked on): the next useful one gets it.
  function moveFocusOn() {
    const next = [...foeButtons, takeButton, ...hereElement.querySelectorAll(".rd-lens button")].find((button) => {
      return button.closest("[hidden]") === null;
    });
    if (next !== undefined) {
      next.focus({ preventScroll: true });
    }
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
    const hadFocus = panelElement.contains(document.activeElement) || document.activeElement === document.body;
    if (shownPart === "board") {
      playEndedAt = performance.now();
    }
    shownPart = part;
    root.setAttribute("data-shown", part);
    for (const partElement of panelElement.children) {
      partElement.hidden = partElement.dataset.part !== part;
    }
    hasTableToShow = part === "board";
    if (!hadFocus) {
      return;
    }
    const targets = { start: '[data-act="go"]', board: `.rd-area[data-area="${CENTRE}"]`, rest: "[data-rest-title]" };
    find(targets[part]).focus({ preventScroll: true });
    if (part === "rest") {
      // A moment later, so that a last tap on a key doesn't press it.
      doneTimer = window.setTimeout(() => {
        if (document.activeElement === find("[data-rest-title]")) {
          find('[data-act="done"]').focus({ preventScroll: true });
        }
      }, CALM_MILLISECONDS);
    }
  }

  function drawBar() {
    setText(find("[data-round]"), `Beam ${view.round + 1} of ${view.rounds}`);
    let rightCount = 0;
    const beams = view.results.map((result, round) => {
      let className = "rd-beam-mark";
      if (result !== null && result.outcome === "won") {
        className += " is-right";
        rightCount += 1;
      } else if (result !== null) {
        className += " is-late";
      } else if (round === view.round) {
        className += " is-now";
      }
      return `<span class="${className}"></span>`;
    }).join("");
    setHtml(find("[data-beams]"), beams);
    setAttribute(find("[data-beams]"), "aria-label", `${rightCount} of ${view.rounds} beams right`);
    drawTruth();
    const timerBox = find("[data-timer-box]");
    timerBox.hidden = !isPlaying();
    if (!isPlaying()) {
      return;
    }
    // While the wheels turn, the clock hasn't started yet.
    const left = Math.min(BEAM_MILLISECONDS, view.endsAt - nowTime());
    setText(find("[data-timer]"), clockText(left));
    const second = Math.ceil(left / 1000);
    timerBox.classList.toggle("is-low", second <= LOW_SECONDS);
    if (second <= LOW_SECONDS && second > 0 && second !== lastTickSecond) {
      lastTickSecond = second;
      player.play("tick");
    }
  }

  // The truth on the great wheel: three tiles with their names. While the wheels turn it's the
  // one that has just been filled in.
  function drawTruth() {
    const isFilledShown = view.filled !== null;
    let truth = view.truth;
    if (isFilledShown) {
      truth = view.filled;
    }
    const spoken = [];
    const html = truth.symbols.map((symbol, slot) => {
      let shown = symbol;
      let name = "Missing";
      let className = "rd-slot";
      const isWanted = !isFilledShown && slot === truth.slot;
      if (isWanted) {
        className += " is-wanted";
        name = "Wanted";
        if (view.revealed !== null) {
          shown = view.revealed;
        }
      }
      if (shown !== null) {
        name = SYMBOL_NAMES[shown];
        className += " is-known";
      }
      if (symbol === null) {
        spoken.push("missing");
      } else {
        spoken.push(SYMBOL_NAMES[symbol]);
      }
      return `<span class="${className}" data-symbol="${shown}">${symbolHtml(shown)}<span class="rd-slot-name">${name}</span></span>`;
    }).join("");
    let label = `The truth reads ${spoken.join(", ")}.`;
    if (!isFilledShown && truth.slot !== null) {
      label += ` The ${SLOT_WORDS[truth.slot]} symbol is wanted.`;
      if (view.revealed !== null) {
        label += ` It's ${SYMBOL_NAMES[view.revealed]}.`;
      }
    }
    setHtml(find("[data-truth]"), html);
    setAttribute(find("[data-truth]"), "aria-label", label);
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
      hint = hintText();
    }
    setText(hintElement, hint);
    hintElement.hidden = !hasHints && !isWatchingNow;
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
    if (areWheelsTurning()) {
      return "The wheels are turning.";
    }
    if (isSettling() && isLastBeamLost()) {
      return "Here comes the next symbol.";
    }
    if (isSettling()) {
      return "That light stays on. Here comes the next one.";
    }
    if (me().walk !== null) {
      return `On your way ${toArea(me().walk.to)}.`;
    }
    if (view.beam !== null) {
      return beamText();
    }
    if (view.revealed !== null) {
      return `You need ${SYMBOL_NAMES[view.revealed]}.`;
    }
    return `The ${SLOT_WORDS[view.truth.slot]} symbol is missing.`;
  }

  // ", in the left hall" for a lens that isn't where you are.
  function whereText(node) {
    if (NODES[node].area === view.area) {
      return "";
    }
    return `, ${inArea(NODES[node].area)}`;
  }

  // The line of advice for the view's hint code.
  function hintText() {
    const step = advisedStep();
    if (view.hint === "riddle") {
      if (foeHere(SPEAKER) !== null) {
        return "That's him! Hold the button to keep shooting.";
      }
      const isAnythingShown = view.truth.symbols.some((symbol) => {
        return symbol !== null;
      });
      if (isAnythingShown) {
        return "Find the Truthspeaker in a side room, or go by your lore.";
      }
      return "Find the Truthspeaker in one of the side rooms.";
    }
    if (view.hint === "wheel") {
      return `Find the side room whose wheel shows ${SYMBOL_NAMES[view.revealed]}.`;
    }
    if (view.hint === "tormentor" && view.tormentor.strikeAt === null) {
      return "Hold the button to keep shooting him.";
    }
    if (view.hint === "lens") {
      if (foeHere(BEARER) !== null) {
        return "Shoot the Lens Bearer for a spare lens.";
      }
      return spareLensText();
    }
    if (step !== null) {
      return stepText(step);
    }
    if (view.hint === "light" && view.call !== null) {
      return `Switch on the ${LIGHT_NAMES[view.call.main]} light in the centre.`;
    }
    const lines = {
      start: "The first turn of a lens wakes the great wheel.",
      settling: "Watch the great wheel.",
      tormentor: "Shoot him, or go somewhere else before the scythe falls.",
      take: "Pick that lens up.",
      place: "Set your lens in an empty socket on the way.",
      turn: "Turn the lenses until each points to the next.",
      light: "Switch on a light in the centre.",
    };
    if (view.hint === "settling" && !view.isNewTruth) {
      return "The wheels stay as they are until this truth is whole.";
    }
    if (view.hint === null || !Object.hasOwn(lines, view.hint)) {
      return "";
    }
    return lines[view.hint];
  }

  // Where a spare lens is to be had. A side room whose lens was just picked up has none for a
  // few seconds.
  function spareLensText() {
    if (view.rooms.some(hasSpareLens)) {
      const here = roomOf(view.area);
      if (here !== null && !hasSpareLens(here)) {
        return "No spare lens here right now. Try another side room.";
      }
      return "You need a spare lens. Lens Bearers wait in the side rooms.";
    }
    return "You need a spare lens. The Lens Bearers will be back in a moment.";
  }

  function hasSpareLens(room) {
    return room.hasBearer || room.hasLens;
  }

  // What to do with one lens on the way.
  function stepText({ node, turn }) {
    const name = nodeNameInside(node);
    const aim = exitName(NODES[node].exits[turn]);
    if (view.hint === "light") {
      return `Switch on the ${LIGHT_NAMES[node]} light in the centre.`;
    }
    if (view.hint === "turn") {
      let where = whereText(node);
      if (where !== "") {
        where += ",";
      }
      return `Turn ${name}${where} until it points to ${aim}.`;
    }
    if (view.nodes[node].turn !== turn && NODES[node].area === view.area) {
      return `Turn ${name} until it points to ${aim}, then set your lens in it.`;
    }
    return `Your lens can go in ${name}${whereText(node)}.`;
  }

  function isHinted(code) {
    return hasHints && !isWatching() && view.hint === code && !isSettling();
  }

  function drawBoard() {
    if (journey !== null && nowTime() >= journey.until) {
      journey = null;
    }
    setHtml(mapElement, mapHtml(view, { picked: pickedNode, journey }));
    setAttribute(find(".rd-map"), "aria-label", `The floor. ${locksText()}${beamWayText()}`);
    root.classList.toggle("is-settling", isSettling());
    root.classList.toggle("is-turning", areWheelsTurning());
    const step = advisedStep();
    for (const button of areaButtons) {
      drawArea(button, step);
    }
    drawStrip();
    drawFoes();
    drawCards(step);
    let title = `You're ${inArea(view.area)}`;
    if (me().walk !== null) {
      title = `Off ${toArea(me().walk.to)}`;
    }
    if (me().isCarrying) {
      title += ", with a lens";
    }
    if (isWatching()) {
      title = title.replace("You're", "The bot is");
    }
    setText(find("[data-here-title]"), title);
  }

  // The table never gets shorter, so that what stands under it stays where it is.
  function keepHeight() {
    const height = panelElement.offsetHeight;
    if (height > keptHeight) {
      keptHeight = height;
      panelElement.style.minHeight = `${height}px`;
    }
  }

  // On a small screen, starting brings the whole table into view. This waits until the cards are
  // drawn, because the table is much shorter without them.
  function bringTableIntoView() {
    if (!hasTableToShow) {
      return;
    }
    hasTableToShow = false;
    if (root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
  }

  function drawArea(button, step) {
    const area = Number(button.dataset.area);
    const isHere = view.area === area;
    const isGoal = me().walk !== null && me().walk.to === area;
    let label = `Go ${toArea(area)}`;
    if (isHere) {
      label = `${capitalised(AREA_NAMES[area])}. You're here`;
    }
    const room = roomOf(area);
    if (room !== null && room.symbol !== null) {
      label += `. Its wheel shows ${SYMBOL_NAMES[room.symbol]}`;
      if (room.isLit) {
        label += " and is lit";
      }
    } else if (room !== null) {
      label += ". You haven't seen its wheel yet";
    }
    if (room !== null && room.hasLens) {
      label += ". A lens is lying there";
    }
    const others = view.seats.filter((seat) => {
      return !seat.isYou && seat.area === area;
    }).map((seat) => {
      return seat.name;
    });
    if (others.length > 0) {
      label += `. ${others.join(" and ")} here`;
    }
    const hasTormentor = view.tormentor !== null && view.tormentor.area === area;
    if (hasTormentor) {
      label += ". The Tormentor is here";
    }
    setButton(button, label, !isWatching());
    if (isHere) {
      setAttribute(button, "aria-current", "location");
    } else {
      button.removeAttribute("aria-current");
    }
    button.classList.toggle("is-here", isHere);
    button.classList.toggle("is-goal", isGoal);
    button.classList.toggle("is-danger", hasTormentor);
    let isAdvised = false;
    if (step !== null && !isHere) {
      isAdvised = NODES[step.node].area === area;
    } else if (view.call !== null && area === CENTRE && !isHere) {
      isAdvised = true;
    }
    button.classList.toggle("is-hinted", isAdvised && hasHints && !isWatching());
  }

  // What each side room's wheel shows, as far as you've seen.
  function drawStrip() {
    for (const item of findAll(".rd-seen")) {
      const { symbol, isLit } = roomOf(Number(item.dataset.room));
      let name = "Not seen yet";
      if (symbol !== null) {
        name = SYMBOL_NAMES[symbol];
      }
      setHtml(item.querySelector(".rd-seen-art"), symbolHtml(symbol));
      setText(item.querySelector(".rd-seen-name"), name);
      setAttribute(item, "data-symbol", String(symbol));
      item.classList.toggle("is-wanted", symbol !== null && symbol === view.revealed);
      item.classList.toggle("is-lit", isLit);
      item.querySelector(".rd-seen-lit").hidden = !isLit;
    }
  }

  // Everybody has a place of their own in the row, so that no button moves when another goes.
  // A dropped lens lies where its Lens Bearer was.
  function drawFoes() {
    const room = roomOf(view.area);
    find("[data-foes]").classList.toggle("is-side-room", room !== null);
    for (const button of foeButtons) {
      const target = Number(button.dataset.n);
      const foe = foeHere(target);
      button.hidden = foe === null || view.phase !== "beam";
      if (foe === null) {
        continue;
      }
      let hits = `${countText(foe.hits, "hit")} left`;
      let shownHits = hits;
      if (target === TORMENTOR && view.tormentor.strikeAt !== null) {
        hits += ". The scythe's up!";
        shownHits = "Scythe's up!";
      }
      setText(button.querySelector(".rd-foe-hits"), shownHits);
      button.querySelector(".rd-health span").style.width = `${Math.round((foe.hits / foe.mostHits) * 100)}%`;
      setButton(button, `Shoot the ${FOE_NAMES[target]}. ${hits}`, !isWatching());
      const code = ["riddle", "lens", "tormentor"][target];
      button.classList.toggle("is-hinted", isHinted(code));
      button.classList.toggle("is-danger", target === TORMENTOR);
    }
    takeButton.hidden = room === null || !room.hasLens;
    let takeLabel = "Pick up the lens";
    if (me().isCarrying) {
      takeLabel = "Pick up the lens. Set yours in a socket first";
    }
    setButton(takeButton, takeLabel, view.canTake && !isWatching());
    takeButton.classList.toggle("is-hinted", isHinted("take"));
  }

  function drawCards(step) {
    const nodes = nodesHere();
    cards.forEach((card, index) => {
      const node = nodes[index];
      card.hidden = node === undefined;
      if (node !== undefined) {
        drawCard(card, node, step);
      }
    });
  }

  function drawCard(card, node, step) {
    const name = nodeName(node.index);
    const { exits } = NODES[node.index];
    const aim = `Points to ${exitName(exits[node.turn])}`;
    card.dataset.node = node.index;
    setHtml(card.querySelector(".rd-lens-dial"), dialHtml(node.index, node.turn, node));
    setText(card.querySelector(".rd-lens-name"), name);
    setText(card.querySelector(".rd-lens-aim"), aim);
    let state = "Empty";
    // The words on the card stay short, so that it never gets taller. Its label says it all.
    let shownState = null;
    if (node.kind === "main") {
      state = "Light off";
      if (node.isLit) {
        state = "Light on";
      }
    } else if (node.hasLens) {
      state = "Has a lens";
    }
    if (node.isLocked) {
      state = "Locked. Its light stays on until the truth is whole";
      shownState = "Locked";
    } else if (node.isInBeam && node.kind === "socket") {
      // It breaks at the last of these turns.
      const safeTurns = node.liveTurnsLeft - 1;
      state = `In the light. ${capitalised(countText(safeTurns, "turn"))} left before it breaks`;
      if (safeTurns === 0) {
        state = "In the light. One more turn breaks it!";
        shownState = "No safe turns";
      } else {
        shownState = countText(safeTurns, "safe turn");
      }
    }
    if (shownState === null) {
      shownState = state;
    }
    setText(card.querySelector(".rd-lens-note"), shownState);
    const ways = exits.map(exitName).join(", ");
    setAttribute(card, "aria-label", `${name}, ${AREA_NAMES[node.area]}. ${state}. ${aim}. Ways: ${ways}.`);
    const isFree = !isWatching() && me().walk === null;
    const turnButton = card.querySelector('[data-act="turn"]');
    let turnLabel = `Turn ${nodeNameInside(node.index)}. ${aim}`;
    if (node.isLocked) {
      turnLabel = `${name} is locked and won't turn. ${aim}`;
    }
    setButton(turnButton, turnLabel, isFree && node.canTurn);
    const secondButton = card.querySelector(".rd-second");
    let act = "place";
    let word = "Place lens";
    let label = `Place your lens in ${nodeNameInside(node.index)}`;
    if (node.hasLens) {
      word = "Lens is in";
      label = `${name} has a lens already`;
    }
    if (node.kind === "main") {
      act = "light";
      word = "Switch on";
      label = `Switch on ${nodeNameInside(node.index)}'s light`;
      if (node.isLit) {
        word = "Switch off";
        label = `Switch off ${nodeNameInside(node.index)}'s light. The lenses it goes through will be gone`;
      }
    }
    if (node.isLocked) {
      word = "Locked";
      label = `${name} is locked. Its light stays on until the truth is whole`;
    }
    secondButton.dataset.act = act;
    setText(secondButton.querySelector(".rd-second-word"), word);
    setButton(secondButton, label, isFree && (node.canPlace || node.canSwitch));
    const isAdvised = step !== null && step.node === node.index;
    const isTurnAdvised = isAdvised && step.turn !== node.turn;
    let isSecondAdvised = isAdvised && !isTurnAdvised && (node.canPlace || node.canSwitch);
    if (view.call !== null && view.call.main === node.index) {
      isSecondAdvised = true;
    }
    turnButton.classList.toggle("is-hinted", isTurnAdvised && hasHints && !isWatching());
    secondButton.classList.toggle("is-hinted", isSecondAdvised && hasHints && !isWatching());
    card.classList.toggle("is-in-beam", node.isInBeam);
    card.classList.toggle("is-locked", node.isLocked);
  }

  // The card at the end.
  function drawRest() {
    let rightCount = 0;
    let wrongs = 0;
    let slips = 0;
    let points = 0;
    for (const result of view.results) {
      wrongs += result.wrongs;
      slips += result.slips;
      points += result.base;
      if (result.outcome === "won") {
        rightCount += 1;
      }
    }
    let title = "That's the end of the riddle";
    let text = "Time beat you on some of it. You keep everything you scored.";
    if (view.isWon) {
      title = "Riddle solved!";
      text = "Three whole truths, and every beam hit its wheel. Lovely work, Guardian!";
    }
    setText(find("[data-rest-title]"), title);
    setText(find("[data-rest-text]"), text);
    setHtml(find("[data-rest-tally]"), `<li><span>Right wheels</span><b>${rightCount} of ${view.rounds}</b></li><li><span>Wrong wheels</span><b>${wrongs}</b></li><li><span>Slip-ups</span><b>${slips}</b></li><li><span>Points before the speed bonus</span><b>${points.toLocaleString("en-GB")}</b></li>`);
  }

  // Who is where and with what, only in a party.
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
      let hands = "No lens";
      if (seat.isCarrying) {
        hands = "Has a lens";
      }
      return `<li class="${className}"><b>${who}</b><span>${capitalised(AREA_NAMES[seat.area])}</span><span>${hands}</span></li>`;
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

  /* The 3D room, when there is one. */

  let room = null;
  // Anything that goes wrong in the room takes only the room away.
  function dropRoom(error) {
    if (error !== undefined) {
      console.info("[solve-the-riddle] playing without the 3D room", error);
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
    });
  }
  // Takes a tap in the room as a press of the same control in the panel. Before the start any
  // main lens starts the game, as in the dungeon.
  function onRoomPress(target) {
    if (view === null) {
      return;
    }
    if (view.phase === "intro") {
      if (target.k === "turn" || target.k === "light") {
        perform({ k: "go" });
      }
      return;
    }
    perform(target);
  }
  // The room's place is kept from the start, so that the buttons under it don't move when it's
  // ready.
  async function openRoom() {
    if (!canUseWebGl2()) {
      return;
    }
    roomElement.hidden = false;
    root.classList.add("has-room");
    try {
      const sceneModule = await import("./solve-the-riddle-scene.js");
      if (isDestroyed) {
        return;
      }
      const made = await sceneModule.createRoom(roomViewElement, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onRoomPress, onLost: dropRoom });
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

  // A tap anywhere in the picture ends the one that plays by itself early. Dragging doesn't.
  let pressedAt = null;
  function onRoomPointerDown(event) {
    pressedAt = [event.clientX, event.clientY];
  }
  function onRoomPointerUp(event) {
    if (pressedAt !== null && Math.hypot(event.clientX - pressedAt[0], event.clientY - pressedAt[1]) < DRAG_START_PIXELS) {
      callRoom((madeRoom) => {
        madeRoom.skip();
      });
    }
    pressedAt = null;
  }
  roomViewElement.addEventListener("pointerdown", onRoomPointerDown);
  roomViewElement.addEventListener("pointerup", onRoomPointerUp);

  /* Presses. */

  // The lens a button's card stands for.
  function nodeOfButton(button) {
    return Number(button.closest(".rd-lens").dataset.node);
  }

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
    const act = button.dataset.act;
    if (act === "done") {
      done();
    } else if (act === "go" || act === "take") {
      perform({ k: act });
    } else if (act === "walk") {
      perform({ k: "walk", a: Number(button.dataset.area) });
    } else if (act === "turn" || act === "place" || act === "light") {
      perform({ k: act, n: nodeOfButton(button) });
    } else if (act === "shoot" && event.detail === 0) {
      // A finger or a mouse already shot on the way down.
      perform({ k: "shoot", n: Number(button.dataset.n) });
    }
  }

  // Drops the last quick taps of the game, whatever they land on now.
  function dropStrayTap(event) {
    if (event.detail > 0 && performance.now() - playEndedAt < CALM_MILLISECONDS) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  // Shoots once, and keeps shooting until the button or key is let go.
  function startShooting(target) {
    heldShot = target;
    perform({ k: "shoot", n: target });
  }

  function onPointerDown(event) {
    const button = event.target.closest(".rd-foe[data-n]");
    if (button === null || view === null || event.button !== 0) {
      return;
    }
    startShooting(Number(button.dataset.n));
  }
  function stopShooting() {
    heldShot = null;
  }
  function onContextMenu(event) {
    if (event.target.closest(".rd-foe, .rd-map, .rd-room") !== null) {
      event.preventDefault();
    }
  }
  // The map shows the ways of the lens whose card has the focus or the mouse.
  function onCardChosen(event) {
    const card = event.target.closest(".rd-lens");
    if (card !== null && view !== null && isPlaying()) {
      pickedNode = Number(card.dataset.node);
      setHtml(mapElement, mapHtml(view, { picked: pickedNode, journey }));
    }
  }

  // Whether the keys belong to the game: the focus is in it, or nowhere, and no window is open.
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
    // While the wheels turn, Enter and Escape skip the pictures that play in the room.
    const isTool = document.activeElement !== null && document.activeElement.closest(".rd-bar-tools") !== null;
    if (room !== null && isSettling() && !isTool && (event.key === "Enter" || event.key === "Escape")) {
      event.preventDefault();
      callRoom((madeRoom) => {
        madeRoom.skip();
      });
      return;
    }
    if (event.key === " ") {
      onSpaceKey(event);
      return;
    }
    if (event.repeat) {
      return;
    }
    if (room !== null && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      callRoom((madeRoom) => {
        madeRoom.lookBy(event.key);
      });
      return;
    }
    const key = event.key.toUpperCase();
    const nodes = nodesHere();
    if (/^[1-8]$/.test(key)) {
      perform({ k: "walk", a: AREA_BUTTONS[Number(key) - 1].area });
    } else if (key === "T") {
      perform({ k: "take" });
    } else if (TURN_KEYS.includes(key) && nodes[TURN_KEYS.indexOf(key)] !== undefined) {
      perform({ k: "turn", n: nodes[TURN_KEYS.indexOf(key)].index });
    } else if (SECOND_KEYS.includes(key) && nodes[SECOND_KEYS.indexOf(key)] !== undefined) {
      const node = nodes[SECOND_KEYS.indexOf(key)];
      if (node.kind === "main") {
        perform({ k: "light", n: node.index });
      } else {
        perform({ k: "place", n: node.index });
      }
    }
  }

  // The space bar shoots whenever somebody is there to shoot. Otherwise it presses the button
  // with the focus, as on any page.
  function onSpaceKey(event) {
    const target = SHOOT_ORDER.find((candidate) => {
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
    keptHeight = 0;
  }

  window.addEventListener("resize", onWindowResize);
  root.addEventListener("click", dropStrayTap, true);
  root.addEventListener("click", onClick);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("contextmenu", onContextMenu);
  hereElement.addEventListener("focusin", onCardChosen);
  hereElement.addEventListener("pointerover", onCardChosen);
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
