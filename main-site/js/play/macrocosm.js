// Macrocosm's play screen. It draws only from the "view" that viewFor() in
// js/games/macrocosm-view.js gives for one player, so nobody is shown what they may not
// see. The panel of real buttons plays the whole game. A 3D room
// (js/play/macrocosm-scene.js) goes above it when there is one: it is only a second way
// to press the same things, and a missing or broken room just leaves the panel.
//
// Where views come from:
// - Alone, or as a party's host: viewFor(session.state, seat, session.elapsed()) every
//   200 ms and after every change. The same loop asks autoAction() whether time has
//   moved the game on. Moves are stamped with the game time and the seat.
// - As a party's guest: run.coop.onView() delivers views, and moves go to
//   run.coop.sendIntent() without a time or a seat (the host stamps them).
//
// In moves and views "L" is Light and "D" is Dark. Triangles go left near, right near,
// left far, right far, and the plates left, front, right.
//
// Test hooks: data-act (go, centurion, lieutenant, take, send, shard, call, done; a press on the planet you hold puts it back), data-n, data-place, data-holding, data-status, data-timer, data-role.

import { hydrateIcons, isInSight } from "../ui.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { autoAction, CENTRE_PLACE, placeName, TRIANGLE_NAMES, viewFor } from "../games/macrocosm.js";
import {
  CENTRE_POINTS, CENTRE_STATION, facingTriangle, isPlatePlace, LEVELS, PAIR_POINTS, SLIP_COST, triangleOf, trianglesBeside,
} from "../games/macrocosm-ops.js";
import { pictureHtml, spriteHtml, PLANET_NAMES } from "./macrocosm-art.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const SOUND_FOLDER = "/sounds/macrocosm";
const SOUND_LEVELS = {
  shot: 0.3,
  reveal: 0.6,
  pickup: 0.6,
  deposit: 0.6,
  shift: 0.7,
  wipe: 0.8,
  tick: 0.4,
  wrong: 0.5,
  complete: 0.7,
  "activity-complete": 0.8,
};

const TICK_MILLISECONDS = 200;
// How often a waiting press or a held key is tried.
const PUMP_MILLISECONDS = 50;
const MESSAGE_MILLISECONDS = 4500;
const CALL_BUBBLE_MILLISECONDS = 8000;
const LONG_PRESS_MILLISECONDS = 550;
const LOW_SECONDS = 10;
// Quick taps on the board must not land on the card that takes its place.
const SETTLE_MILLISECONDS = 700;
const FLIGHT_MILLISECONDS = 1100;
// When a round ends the room shows what became of the planets. They need this long to reach
// the middle, which is when the fanfare plays, and this long until the plates are lit too.
// The card gives only its title until then, so that it doesn't tell the end before the room.
const LANDING_MILLISECONDS = 1000;
const RESULT_MILLISECONDS = 1700;
// After the last round's win the curtain at the back opens as well, and the card lets it.
const CURTAIN_MILLISECONDS = 3000;
// A second tap this soon after picking a planet up is a slip of the finger, not a wish to
// put it back.
const DOUBLE_TAP_MILLISECONDS = 450;
// How long a guest waits for the host's answer to a move before trying the next one.
const ANSWER_MILLISECONDS = 2000;
// At most this many early presses wait for their turn: a send, the next take and its send.
const MAX_WAITING_MOVES = 3;
const HINTS_KEY = "destinycorridors.macrocosm.hints";

const KIND_WORDS = { L: "Light", D: "Dark" };
const KIND_PICTURES = { L: "light", D: "dark" };
const SOCKET_WORDS = ["Left", "Front", "Right"];
// The keys for the Lieutenants, by triangle: left near, right near, left far, right far.
const LIEUTENANT_KEYS = ["A", "D", "Q", "E"];
// The triangles in the order they are drawn: the far ones on top.
const RING_ORDER = [2, 3, 0, 1];
const ARROW_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const HINT_LINES = {
  start: "Have a look round, then start when you're ready.",
  centurions: "Shoot both Centurions to bring the Lieutenants in.",
  lieutenants: "Shoot a Lieutenant twice to see Light and Dark on his whole side for a moment.",
  swap: "Tap a planet that's on the wrong side to pick it up.",
  send: "Now tap the odd one straight across.",
  shard: "Shoot the Planetary Shard to move them now, or swap some more first.",
  readCentre: "Shoot any Lieutenant twice to see what the three plates want.",
  bring: "Bring each plate its kind. Light planets are in the left triangles, Dark ones in the right.",
  plate: "Now tap the plate it's for.",
  rest: "Catch your breath. The next round starts by itself.",
};

const LIT_HINT = "Light belongs on the left, Dark on the right. Remember the odd one on each triangle!";
// Instead of the lines above: one side has been read, or both have and there's still
// somebody left to shoot for another look.
const OTHER_SIDE_HINT = "That's one side. Now shoot a Lieutenant on the other side.";
const SWAP_OR_LOOK_HINT = "Tap a planet that's on the wrong side to pick it up. Forgot one? Shoot another Lieutenant.";

/* The start page. */

export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "Every triangle has one planet that's on the wrong side. <strong>Light</strong> goes left, <strong>Dark</strong> goes right.",
        "Drop the Centurions, then a Lieutenant. Every planet on his side, near and far, shows what it is for a moment.",
        "Do that once on each side and remember the odd ones. Forgot one? Shoot another Lieutenant for one more look.",
        "Swap each odd one with the odd one straight across. Near goes with near, far goes with far.",
        "There are three rounds, and you get a shorter look in each.",
      ],
    },
    {
      title: "The middle",
      points: [
        "Do it again to see the three middle planets. Bring each plate a planet of the same kind.",
        "Get all three right and the planets line up. That's the round won!",
        "Get one wrong and the planets collide. That's the round over, but you'll keep your points.",
        `Each pair of triangles is worth ${PAIR_POINTS} and the middle ${CENTRE_POINTS}. A shift that goes wrong costs you ${SLIP_COST}.`,
      ],
    },
    {
      title: "With friends",
      points: ["You only see what your own kills show you, so shout it out.", "Don't hang on to a planet for too long, or you'll drop it and somebody else can take it.", "Up to four can play. Bots fill any empty seats."],
    },
    {
      title: "Keys",
      points: ["<kbd>C</kbd> Centurions, <kbd>Q</kbd> <kbd>E</kbd> <kbd>A</kbd> <kbd>D</kbd> Lieutenants, <kbd>S</kbd> shard.", "Arrows and <kbd>Enter</kbd> for planets, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> plates."],
    },
  ]);
}

// The sound control under the start panel.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "mc-intro";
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

// What became of a round, in a few words.
function outcomeText(result) {
  if (result === null || result === undefined) {
    return "Not played";
  }
  if (result.outcome === "won") {
    return "Cleared";
  }
  if (result.reason === "time") {
    return "Out of time";
  }
  return "Wrong planet, they collided";
}

// Whether the three middle planets of a finished round were put right.
function middleText(result) {
  if (result.outcome === "won") {
    return "Done";
  }
  return "Not done";
}

// What the shifts gone wrong took off a round's points: a round never drops below zero.
function slipCost(result) {
  let earned = result.pairs * PAIR_POINTS;
  if (result.outcome === "won") {
    earned += CENTRE_POINTS;
  }
  return earned - result.base;
}

// How many rounds of a list of results were won.
function countWon(results) {
  return results.filter((result) => {
    return result !== null && result.outcome === "won";
  }).length;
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

// The look back on the score page: how often the planets lined up, and a row per round.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finalView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  const rows = view.results.map((result, round) => {
    if (result === null) {
      return `<tr><td>Round ${round + 1}</td><td>Not played</td><td>0 of 4</td><td>Not done</td><td class="num">0</td></tr>`;
    }
    return `<tr><td>Round ${round + 1}</td><td>${outcomeText(result)}</td><td>${result.pairs * 2} of 4</td><td>${middleText(result)}</td><td class="num">${result.base}</td></tr>`;
  }).join("");
  let heading = "How your rounds went";
  if (isShared) {
    heading = "How the rounds went";
  }
  const won = countWon(view.results);
  let ending = "The planets wouldn't line up this time. Have another go!";
  if (won === view.results.length) {
    ending = "The planets lined up every time. Lovely work, Guardian!";
  } else if (won > 0) {
    ending = `The planets lined up in ${won} of ${view.results.length} rounds.`;
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <p>${ending}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Every round"><table class="data-table play-table">
          <thead><tr><th>Round</th><th>What happened</th><th>Triangles right</th><th>The middle</th><th class="num">Base points</th></tr></thead>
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

// The short name of a place: "L3", or "Front" for a spot.
function shortPlaceName(place) {
  if (isPlatePlace(place)) {
    return SOCKET_WORDS[place - CENTRE_PLACE];
  }
  return placeName(place);
}

// Where a player has to be for a move, or null when it works from anywhere. The rules
// in macrocosm-ops.js decide; this only says when a press is worth sending.
function stationFor(action) {
  if (action.k === "centurion") {
    return CENTRE_STATION;
  }
  if (action.k === "lieutenant") {
    return action.n;
  }
  if (action.k === "take" || action.k === "send") {
    if (isPlatePlace(action.p)) {
      return CENTRE_STATION;
    }
    return triangleOf(action.p);
  }
  return null;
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

function ringHtml(triangle) {
  const side = ["Light", "Dark"][triangle % 2];
  let planets = "";
  for (let corner = 0; corner < 3; corner += 1) {
    const place = triangle * 3 + corner;
    planets += `<button type="button" class="mc-spot mc-planet mc-corner-${corner}" data-act="take" data-place="${place}"><span class="mc-art"></span><span class="mc-tag"></span><span class="mc-note" hidden></span></button>`;
  }
  return `
    <section class="mc-ring mc-ring-${triangle}" aria-label="${capitalised(TRIANGLE_NAMES[triangle])} triangle, ${side} side">
      <p class="mc-ring-name" aria-hidden="true"><b>${capitalised(TRIANGLE_NAMES[triangle])}</b><span class="mc-ring-yours" hidden>yours</span></p>
      <div class="mc-ring-face">
        ${planets}
        <button type="button" class="mc-spot mc-lieutenant" data-act="lieutenant" data-n="${triangle}"><span class="mc-art"></span><span class="mc-tag"></span></button>
      </div>
    </section>`;
}

function plateHtml(plate) {
  return `<button type="button" class="mc-plate" data-act="send" data-place="${CENTRE_PLACE + plate}"><span class="mc-art"></span><span class="mc-plate-name">${SOCKET_WORDS[plate]}</span><span class="mc-plate-state"></span></button>`;
}

function centurionHtml(index) {
  return `<button type="button" class="mc-tool mc-centurion" data-act="centurion" data-n="${index}"><span class="mc-art">${pictureHtml("centurion")}</span><span class="mc-tool-name"></span></button>`;
}

function screenHtml() {
  return `
    ${spriteHtml()}
    <div class="mc-bar panel">
      <div class="mc-bar-round"><b data-round>Round 1 of 3</b><span class="mc-role" data-role hidden></span></div>
      <div class="mc-clocks">
        <span class="mc-clock" data-timer-box hidden><span class="mc-clock-label">Time<span class="mc-wide"> left</span></span> <b data-timer></b></span>
        <span class="mc-clock mc-clock-shift" data-shift-box hidden><span class="mc-clock-label">Shift<span class="mc-wide"> in</span></span> <b data-shift></b></span>
      </div>
    </div>
    <div class="mc-play">
      <div class="mc-room" data-room hidden></div>
      <div class="mc-side">
        <div class="mc-says"><p class="mc-status" data-status role="status" aria-live="polite"></p><p class="mc-hint" data-hint></p><p class="visually-hidden" data-spoken aria-live="polite"></p></div>
        <div class="mc-table" data-panel>
          <section class="mc-part mc-card" data-part="start">
            <div class="mc-start-art" aria-hidden="true">${pictureHtml("planet-7", "mc-big mc-big-1")}${pictureHtml("light", "mc-big mc-big-2")}${pictureHtml("planet-13", "mc-big mc-big-3")}${pictureHtml("dark", "mc-big mc-big-4")}${pictureHtml("planet-0", "mc-big mc-big-5")}</div>
            <p class="mc-card-text">The planets are all mixed up. Put them right before they collide!</p>
            <button type="button" class="btn btn-primary mc-main-button" data-act="go">Start</button>
          </section>
          <div class="mc-part mc-board" data-part="board" hidden>
            <svg class="mc-lines" aria-hidden="true" focusable="false"></svg>
            ${RING_ORDER.slice(0, 2).map(ringHtml).join("")}
            <section class="mc-middle" aria-label="The middle">
              <div class="mc-plates">${[0, 1, 2].map(plateHtml).join("")}</div>
              <div class="mc-tools">${centurionHtml(0)}<button type="button" class="mc-tool mc-shard" data-act="shard"><span class="mc-art">${pictureHtml("shard")}</span><span class="mc-tool-name"></span></button>${centurionHtml(1)}</div>
            </section>
            ${RING_ORDER.slice(2).map(ringHtml).join("")}
          </div>
          <section class="mc-part mc-card" data-part="rest" hidden>
            <h3 class="mc-card-title" data-rest-title tabindex="-1"></h3>
            <div class="mc-lineup" data-rest-lineup aria-hidden="true" hidden></div>
            <p class="mc-card-text" data-rest-text></p>
            <ul class="mc-tally" data-rest-tally></ul>
            <p class="mc-points" data-rest-points></p>
            <p class="mc-next" data-rest-next></p>
            <button type="button" class="btn btn-primary mc-main-button" data-act="go" data-rest-go hidden>Next round</button>
            <button type="button" class="btn btn-primary mc-main-button" data-act="done" hidden>See your score</button>
          </section>
        </div>
      </div>
      <div class="mc-extras">
        <div class="mc-hand" data-hand-row><span class="mc-hand-chip" data-holding=""></span><button type="button" class="btn mc-call-toggle" data-call-toggle aria-pressed="false" hidden>Call out</button></div>
        <div class="mc-call-plates" data-call-plates hidden></div>
        <div class="mc-lower" data-lower hidden>
      <section class="panel mc-lower-card"><h3>Your team</h3><ul class="mc-team" data-team></ul></section>
      <section class="panel mc-lower-card"><h3>Called out</h3><p class="muted" data-no-calls>Nothing yet.</p><ol class="mc-calls" data-calls hidden></ol></section>
        </div>
        <div class="mc-bar-tools"><button type="button" class="btn btn-quiet mc-hints-toggle" role="switch" data-hints-toggle>Hints <span aria-hidden="true" data-hints-state></span></button></div>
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
  root.className = "mc";
  root.innerHTML = screenHtml();
  element.appendChild(root);
  hydrateIcons(root);

  function find(selector) {
    return root.querySelector(selector);
  }
  const statusElement = find("[data-status]");
  const hintElement = find("[data-hint]");
  const panelElement = find("[data-panel]");
  const boardElement = find('[data-part="board"]');
  const linesElement = find(".mc-lines");
  const roomElement = find("[data-room]");
  const holdingElement = find("[data-holding]");
  const callToggle = find("[data-call-toggle]");
  const callPlatesElement = find("[data-call-plates]");
  const hintsToggle = find("[data-hints-toggle]");
  const planetButtons = Array.from(root.querySelectorAll(".mc-planet")).sort((first, second) => {
    return Number(first.dataset.place) - Number(second.dataset.place);
  });
  const lieutenantButtons = [0, 1, 2, 3].map((triangle) => {
    return find(`.mc-lieutenant[data-n="${triangle}"]`);
  });
  const centurionButtons = Array.from(root.querySelectorAll(".mc-centurion"));
  const shardButton = find(".mc-shard");
  const boardPlates = Array.from(boardElement.querySelectorAll(".mc-plate"));

  /* What the screen remembers. */

  let view = null;
  let previousView = null;
  // Calls made up to this time have been read out.
  let callsHeardUntil = 0;
  let viewArrivedAt = performance.now();
  let message = { text: "", until: 0 };
  let hasHints = readHintsChoice();
  let isCalling = false;
  let waitingMoves = [];
  let shownPart = "start";
  let restShownAt = -Infinity;
  let fanfareTimer = null;
  // While the room shows how a round ended, the card keeps the result back: the timer that
  // brings it out, or null.
  let resultTimer = null;
  // A guest's last move until the host's answer to it comes, { action, sentAt, readyAt }, or
  // null. readyAt is what the view said when it went out: a new one is the answer.
  let inFlight = null;
  let takenAt = -Infinity;
  let lastTickSecond = -1;
  let isOverReported = false;
  let isDestroyed = false;
  let shownLinesKey = "";
  let longPressTimer = 0;
  let isClickSpent = false;
  // The last text or HTML put into each element, so that nothing is redrawn for nothing.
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
  find(".mc-bar-tools").appendChild(soundToggle.element);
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

  // Says something in the status line for a while, or until a given game time.
  function say(text, untilTime = nowTime() + MESSAGE_MILLISECONDS) {
    message = { text, until: untilTime };
    drawWords();
  }

  /* Reading the view. */

  function me() {
    return view.seats[view.you];
  }

  // The place a planet hangs over. It stays there until they shift.
  function placeOfPlanet(planet) {
    for (const triangle of view.triangles) {
      for (const spot of triangle.places) {
        if (spot.planet === planet) {
          return spot.place;
        }
      }
    }
    return null;
  }

  function planetAt(place) {
    return view.triangles[triangleOf(place)].places[place % 3].planet;
  }

  // The place of the planet you hold, counting moves that are still on their way or waiting.
  function heldPlace() {
    let place = null;
    if (me().holding !== null) {
      place = placeOfPlanet(me().holding);
    }
    const moves = waitingMoves.slice();
    if (inFlight !== null) {
      moves.unshift(inFlight.action);
    }
    for (const move of moves) {
      if (move.k === "take") {
        place = move.p;
      } else if (move.k === "send" || move.k === "drop") {
        place = null;
      }
    }
    return place;
  }

  // The seat that holds the planet over a place, or null.
  function holderOf(place) {
    const planet = planetAt(place);
    const seat = view.seats.findIndex((entry) => {
      return entry.holding === planet;
    });
    if (seat === -1) {
      return null;
    }
    return seat;
  }

  function shiftMoves() {
    if (view.shift === null) {
      return [];
    }
    return view.shift.moves;
  }

  function moveFrom(place) {
    const move = shiftMoves().find((entry) => {
      return entry.from === place;
    });
    if (move === undefined) {
      return null;
    }
    return move;
  }

  function isHeadedFor(place) {
    return shiftMoves().some((move) => {
      return move.to === place;
    });
  }

  // What your own Lieutenant shows at a place right now, "L" or "D", or null.
  function litKind(place) {
    if (view.insight === null || nowTime() >= view.insight.endsAt) {
      return null;
    }
    const light = view.insight.lights.find((entry) => {
      return entry.place === place;
    });
    if (light === undefined) {
      return null;
    }
    return light.kind;
  }

  function isBoardPhase() {
    return view.phase === "align" || view.phase === "centre";
  }

  /* Moves. */

  // Why a move can't be made, as a friendly line, or null when it looks fine.
  function refusalFor(action) {
    if (action.k === "centurion" && view.centurions === 0) {
      return "Both Centurions are down. More turn up once the Lieutenants are gone.";
    }
    if (action.k === "lieutenant" && view.triangles[action.n].lieutenant === 0) {
      if (view.centurions > 0) {
        return "The Lieutenants aren't here yet. Shoot the two Centurions first.";
      }
      return "That Lieutenant's down. Another one comes after the next Centurions.";
    }
    if (action.k === "take") {
      const holder = holderOf(action.p);
      if (holder !== null && holder !== view.you) {
        return `${view.seats[holder].name} has got that one.`;
      }
    }
    if (action.k === "send" && isHeadedFor(action.p)) {
      return `There's already a planet on its way to ${shortPlaceName(action.p)}.`;
    }
    if (action.k === "shard" && (view.shift === null || !view.shift.isShardUp)) {
      if (view.phase === "centre") {
        return "The shard isn't here until all three plates have a planet coming.";
      }
      return "The shard isn't here until two planets are on their way.";
    }
    return null;
  }

  // Whether a move may go out now. A guest makes one move at a time: until the host has
  // answered, the view doesn't know when the next one is allowed, and one that arrives too
  // soon is lost. A guest's clock is always a little behind the host's, so that is safe.
  function canSend(action) {
    if (inFlight !== null) {
      return false;
    }
    const station = stationFor(action);
    if (station !== null && station !== me().station) {
      return nowTime() >= view.readyAwayAt;
    }
    return nowTime() >= view.readyAt;
  }

  // Makes a move now, or keeps it until it is allowed.
  function perform(action) {
    if (view === null || isDestroyed) {
      return;
    }
    unlockSound();
    const refusal = refusalFor(action);
    if (refusal !== null) {
      player.play("wrong");
      say(refusal);
      return;
    }
    if (waitingMoves.length === 0 && canSend(action)) {
      sendMove(action);
      return;
    }
    // A newer press takes the place of the last one waiting, unless it carries on from it:
    // a send after a take, or anything new after a send, which must never be lost.
    const last = waitingMoves[waitingMoves.length - 1];
    const isAfterTake = last !== undefined && last.k === "take" && action.k === "send";
    const isAfterSend = last !== undefined && last.k === "send" && action.k !== "send";
    if (isAfterTake || isAfterSend) {
      if (waitingMoves.length >= MAX_WAITING_MOVES) {
        say("Steady on! Give the last planets a moment to leave.");
        return;
      }
    } else {
      waitingMoves.pop();
    }
    waitingMoves.push(action);
    draw();
  }

  // Gives a move to the game: straight to the session, or to the host.
  function sendMove(action) {
    const wasCalling = action.k === "call";
    if (isGuest) {
      coop.sendIntent(action);
      // Starting a round and calling out don't change when your next move is allowed.
      if (action.k !== "go" && !wasCalling) {
        inFlight = { action, sentAt: performance.now(), readyAt: view.readyAt };
      }
    } else {
      stepClock();
      if (!session.act({ ...action, t: session.elapsed(), g: mySeat })) {
        waitingMoves = [];
        player.play("wrong");
        refresh();
        return;
      }
    }
    const sounds = { centurion: "shot", lieutenant: "shot", take: "pickup", send: "deposit", drop: "deposit", call: "pickup" };
    if (Object.hasOwn(sounds, action.k)) {
      player.play(sounds[action.k]);
    }
    if (wasCalling) {
      setCalling(false);
    }
    // On a small screen, starting brings the whole table into view.
    if (action.k === "go" && root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
    if (isGuest) {
      draw();
    } else {
      refresh();
    }
  }

  // Sends the next waiting move once it is allowed.
  function pump() {
    if (view === null || isDestroyed) {
      return;
    }
    if (inFlight !== null && performance.now() - inFlight.sentAt > ANSWER_MILLISECONDS) {
      // Somebody was quicker, or the line dropped it. What was to follow makes no sense now.
      inFlight = null;
      waitingMoves = [];
      say("That one didn't go through. Have another go.");
      draw();
    }
    if (waitingMoves.length === 0) {
      return;
    }
    const next = waitingMoves[0];
    if (canSend(next)) {
      waitingMoves.shift();
      if (refusalFor(next) === null) {
        sendMove(next);
      }
    }
  }

  function stepClock() {
    const due = autoAction(session.state, session.elapsed());
    if (due !== null) {
      session.act(due);
    }
  }

  // Somebody chose a planet: call it out, send the one you hold there, or pick it up.
  function pressPlanet(place) {
    if (!isBoardPhase()) {
      return;
    }
    if (isCalling && view.phase === "align") {
      perform({ k: "call", p: place });
      return;
    }
    const held = heldPlace();
    if (held === place) {
      if (performance.now() - takenAt > DOUBLE_TAP_MILLISECONDS) {
        perform({ k: "drop" });
      } else if (view.phase === "centre") {
        say("You've got that one. Now tap a plate.");
      } else {
        say(`You've got that one. Now tap a planet on the ${TRIANGLE_NAMES[facingTriangle(triangleOf(place))]} triangle.`);
      }
      return;
    }
    if (held !== null && view.phase === "align" && triangleOf(place) === facingTriangle(triangleOf(held))) {
      perform({ k: "send", p: place });
      return;
    }
    takenAt = performance.now();
    perform({ k: "take", p: place });
  }

  // Somebody chose a plate: send the planet they hold to it.
  function pressPlate(place) {
    if (view.phase !== "centre") {
      say("The plates wake up once all four triangles are right.");
      return;
    }
    if (heldPlace() === null) {
      say("Pick up a planet first, then tap the plate it's for.");
      return;
    }
    perform({ k: "send", p: place });
  }

  // A press on any control, from the panel, the keyboard or the room.
  function press(kind, number) {
    if (view === null) {
      return;
    }
    if (kind === "take" || kind === "send") {
      if (isPlatePlace(number)) {
        pressPlate(number);
      } else {
        pressPlanet(number);
      }
    } else if (kind === "lieutenant") {
      perform({ k: kind, n: number });
    } else {
      perform({ k: kind });
    }
  }

  /* Calling out (in a party). */

  function setCalling(isOn) {
    isCalling = isOn;
    callToggle.setAttribute("aria-pressed", String(isOn));
    root.classList.toggle("is-calling", isOn);
    if (isOn) {
      if (view.phase === "centre") {
        say("Which plate wants what? Tap it below.");
      } else {
        say("Tap the planet that's on the wrong side to call it out.");
      }
    }
    draw();
  }

  function calloutText(callout) {
    let who = view.seats[callout.from].name;
    if (callout.from === view.you) {
      who = "You";
    }
    if (callout.kind === null) {
      return `${who}: the odd one is ${placeName(callout.place)}`;
    }
    return `${who}: the ${placeName(callout.place)} wants ${KIND_WORDS[callout.kind]}`;
  }

  /* What is new since the last view. */

  function announceChanges() {
    if (previousView === null) {
      callsHeardUntil = view.t;
      return;
    }
    announceMoments();
    const hasShifted = view.lastShift !== null && (previousView.lastShift === null || previousView.lastShift.at !== view.lastShift.at);
    if (hasShifted) {
      player.play("shift");
      showShift();
    } else if (view.phase === previousView.phase && hasLetGo()) {
      say("You've let go of that one. It's back in its place.");
    }
    if (view.insight !== null && (previousView.insight === null || previousView.insight.endsAt !== view.insight.endsAt)) {
      player.play("reveal");
      say(insightText(view.insight.lights), view.insight.endsAt);
    } else if (view.insight === null && previousView.insight !== null) {
      message.until = 0;
    }
    announceCalls();
  }

  // Says what the others called out since you last heard them, all in one go. While your own
  // Insight lasts its lights have the status line, so the calls wait until it's over.
  // Calls from before a new phase or a round's end are old news by then, so they're left out.
  function announceCalls() {
    if (view.insight !== null) {
      return;
    }
    const newCalls = view.callouts.filter((callout) => {
      return callout.from !== view.you && callout.at > callsHeardUntil;
    });
    callsHeardUntil = view.t;
    if (newCalls.length > 0 && view.phase === previousView.phase) {
      say(newCallsText(newCalls));
    }
  }

  // Several calls as one text, a sentence for each caller: a bot calls everything it saw at
  // once. "Rex: the odd ones are R1 and R5." or "Wren: Left Light, Front Dark, Right Dark."
  function newCallsText(newCalls) {
    const sentences = [];
    for (let seat = 0; seat < view.seats.length; seat += 1) {
      const calls = newCalls.filter((callout) => {
        return callout.from === seat;
      });
      const oddPlaces = calls.filter((callout) => {
        return callout.kind === null;
      }).map((callout) => {
        return placeName(callout.place);
      });
      const plateCalls = calls.filter((callout) => {
        return callout.kind !== null;
      });
      const name = view.seats[seat].name;
      if (oddPlaces.length > 1) {
        const lastPlace = oddPlaces.pop();
        sentences.push(`${name}: the odd ones are ${oddPlaces.join(", ")} and ${lastPlace}.`);
      } else if (oddPlaces.length === 1) {
        sentences.push(`${name}: the odd one is ${oddPlaces[0]}.`);
      }
      if (plateCalls.length > 1) {
        const words = plateCalls.map((callout) => {
          return `${shortPlaceName(callout.place)} ${KIND_WORDS[callout.kind]}`;
        });
        sentences.push(`${name}: ${words.join(", ")}.`);
      } else if (plateCalls.length === 1) {
        sentences.push(`${calloutText(plateCalls[0])}.`);
      }
    }
    return sentences.join(" ");
  }

  // What your kill shows, for the status line and screen readers. The six planets of a side go
  // by kind, which is quicker to hear than six pairs of words: "Light: L1, L3. Dark: L2."
  function insightText(lights) {
    if (isPlatePlace(lights[0].place)) {
      const words = lights.map((light) => {
        return `${shortPlaceName(light.place)} ${KIND_WORDS[light.kind]}`;
      });
      return `${words.join(", ")}.`;
    }
    const parts = [];
    for (const kind of ["L", "D"]) {
      const names = lights.filter((light) => {
        return light.kind === kind;
      }).map((light) => {
        return placeName(light.place);
      });
      if (names.length > 0) {
        parts.push(`${KIND_WORDS[kind]}: ${names.join(", ")}.`);
      }
    }
    return parts.join(" ");
  }

  // Whether the planet you held is back in its place: you put it back, or held it too long.
  function hasLetGo() {
    const planet = previousView.seats[view.you].holding;
    return planet !== null && me().holding === null && !shiftMoves().some((move) => {
      return move.planet === planet;
    });
  }

  // The big moments: a phase or a round starting or ending, and new Centurions.
  function announceMoments() {
    if (view.phase !== previousView.phase) {
      waitingMoves = [];
      inFlight = null;
      if (view.phase === "align") {
        say(`Round ${view.round + 1}. What a mix-up!`);
      } else if (view.phase === "centre") {
        say("Triangles done! Now the middle.");
      } else if (view.phase === "break" || view.phase === "done") {
        announceRoundEnd();
      }
      return;
    }
    if (isBoardPhase() && view.centurions > 0 && previousView.nextWaveAt !== null && view.nextWaveAt === null) {
      say("Two more Centurions are here.");
    }
  }

  function lastResult() {
    if (view.phase === "done") {
      return view.results[view.results.length - 1];
    }
    if (view.phase === "break") {
      return view.results[view.round - 1];
    }
    return null;
  }

  // Whether the room is showing how the round ended, so that the card has to wait for it.
  function isShowOn() {
    return room !== null && !isMotionReduced();
  }

  // The end of a round. The status line only says that it's over; screen readers hear the
  // rest from tellResult() together with the card.
  function announceRoundEnd() {
    const result = lastResult();
    if (result === null) {
      return;
    }
    const round = view.results.indexOf(result) + 1;
    if (result.outcome !== "won") {
      player.play("wipe");
      say(`Round ${round} over.`);
      return;
    }
    say(`Round ${round} done.`);
    let wait = 0;
    if (isShowOn()) {
      wait = LANDING_MILLISECONDS;
    }
    fanfareTimer = window.setTimeout(playFanfare, wait);
  }

  function playFanfare() {
    clearTimeout(fanfareTimer);
    fanfareTimer = null;
    let sound = "complete";
    if (view.phase === "done") {
      sound = "activity-complete";
    }
    player.play(sound);
  }

  // Tells a screen reader the whole result.
  function tellResult() {
    const result = lastResult();
    let text = outcomeText(result);
    if (view.aligned !== null) {
      const words = view.aligned.plates.map((kind) => {
        return KIND_WORDS[kind];
      });
      text = `The planets align: ${words.join(", ")}`;
    }
    setText(find("[data-spoken]"), `${text}. ${result.base} points.`);
  }

  // Brings out the rest of the card between rounds: the result, the points and the button.
  function showResult() {
    clearTimeout(resultTimer);
    resultTimer = null;
    find('[data-part="rest"]').classList.remove("is-waiting");
    if (fanfareTimer !== null) {
      playFanfare();
    }
    tellResult();
    const button = find('[data-part="rest"] button:not([hidden])');
    if (document.activeElement === find("[data-rest-title]") && button !== null) {
      button.focus({ preventScroll: true });
    }
  }

  // Somebody taps or presses Enter to see the result now. The button that comes out must
  // not be pressed by the same tap.
  function hurryResult() {
    restShownAt = performance.now();
    showResult();
  }

  // Forgets what was still to come from the end of the last round.
  function clearRoundEnd() {
    clearTimeout(resultTimer);
    clearTimeout(fanfareTimer);
    resultTimer = null;
    fanfareTimer = null;
    find('[data-part="rest"]').classList.remove("is-waiting");
    setText(find("[data-spoken]"), "");
  }

  // The planets shift: they float to their new places, and the ones with nowhere to go shake.
  function showShift() {
    const shift = view.lastShift;
    if (view.phase === "align") {
      if (shift.returned.length > 0) {
        say(`Some planets had nowhere to go, so they floated back. That's ${SLIP_COST} points off.`);
      } else {
        say("The planets have moved, but something's still mixed up.");
      }
    } else if (view.phase === "centre" && previousView.phase === "centre") {
      say(`Not every plate had a planet, so they all floated home. That's ${SLIP_COST} points off.`);
    }
    if (!isBoardPhase()) {
      return;
    }
    const oldPlaces = new Map();
    for (const triangle of previousView.triangles) {
      for (const spot of triangle.places) {
        oldPlaces.set(spot.planet, spot.place);
      }
    }
    // Drawn first, so that every planet is already where it is going to land.
    drawBoard();
    for (const place of shift.moved) {
      if (!isPlatePlace(place)) {
        flyPlanet(planetButtons[oldPlaces.get(planetAt(place))], planetButtons[place]);
      }
    }
    for (const place of shift.returned) {
      shakePlanet(planetButtons[place]);
    }
  }

  function flyPlanet(fromButton, toButton) {
    const art = toButton.querySelector(".mc-art");
    if (isMotionReduced()) {
      art.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
      return;
    }
    const from = fromButton.getBoundingClientRect();
    const to = toButton.getBoundingClientRect();
    const across = from.left - to.left;
    const down = from.top - to.top;
    toButton.classList.add("is-flying");
    const flight = art.animate([
      { transform: `translate(${across}px, ${down}px)` },
      { transform: `translate(${across / 2}px, ${down / 2 - 26}px) scale(1.3)` },
      { transform: "none" },
    ], { duration: FLIGHT_MILLISECONDS, easing: "ease-in-out" });
    flight.onfinish = () => {
      toButton.classList.remove("is-flying");
    };
  }

  function shakePlanet(button) {
    if (isMotionReduced()) {
      return;
    }
    button.querySelector(".mc-art").animate([
      { transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "none" },
    ], { duration: 450 });
  }

  /* Drawing. */

  function draw() {
    if (view === null || isDestroyed) {
      return;
    }
    showPart();
    drawBar();
    if (shownPart === "board") {
      drawBoard();
    } else if (shownPart === "rest") {
      drawRest();
    }
    drawHand();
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
    } else if (view.phase === "break" || view.phase === "done") {
      part = "rest";
    }
    find('[data-act="done"]').hidden = view.phase !== "done";
    // Alone nobody has to wait for the next round.
    find("[data-rest-go]").hidden = view.phase !== "break" || view.isParty;
    root.classList.toggle("is-ended", view.phase === "done");
    if (part === shownPart) {
      return;
    }
    const hadFocus = panelElement.contains(document.activeElement) || document.activeElement === document.body;
    // The table keeps the board's height, so that the page doesn't jump between parts.
    if (shownPart === "board") {
      panelElement.style.minHeight = `${panelElement.offsetHeight}px`;
    } else if (part === "board") {
      panelElement.style.minHeight = "";
    }
    clearRoundEnd();
    if (part === "rest") {
      restShownAt = performance.now();
      startResultTimer();
    }
    shownPart = part;
    root.setAttribute("data-shown", part);
    for (const partElement of panelElement.children) {
      partElement.hidden = partElement.dataset.part !== part;
    }
    if (hadFocus) {
      const targets = { start: '[data-act="go"]', board: ".mc-centurion", rest: "[data-rest-title]" };
      find(targets[part]).focus({ preventScroll: true });
    }
  }

  // Keeps the result back while the room shows how the round ended. Without a show it is
  // there at once, and only the button gets the focus a moment later, so that one tap on
  // Enter too many doesn't press it.
  function startResultTimer() {
    let wait = SETTLE_MILLISECONDS;
    if (isShowOn() && previousView !== null) {
      wait = RESULT_MILLISECONDS;
      if (view.phase === "done" && view.aligned !== null) {
        wait = CURTAIN_MILLISECONDS;
      }
      find('[data-part="rest"]').classList.add("is-waiting");
    }
    resultTimer = window.setTimeout(showResult, wait);
  }

  function drawBar() {
    // In a break the view already counts the round that is about to start.
    let round = view.round + 1;
    if (view.phase === "break") {
      round = view.round;
    }
    setText(find("[data-round]"), `Round ${Math.min(round, view.rounds)} of ${view.rounds}`);
    const roleElement = find("[data-role]");
    roleElement.hidden = !view.isParty;
    if (view.isParty) {
      setText(roleElement, `Your triangle: ${TRIANGLE_NAMES[view.you]}`);
    }
    const timerBox = find("[data-timer-box]");
    timerBox.hidden = view.timer === null;
    if (view.timer !== null) {
      const left = view.timer.endsAt - nowTime();
      setText(find("[data-timer]"), clockText(left));
      const second = Math.ceil(left / 1000);
      timerBox.classList.toggle("is-low", second <= LOW_SECONDS);
      if (second <= LOW_SECONDS && second > 0 && second !== lastTickSecond) {
        lastTickSecond = second;
        player.play("tick");
      }
    }
    find("[data-shift-box]").hidden = view.shift === null;
    if (view.shift !== null) {
      setText(find("[data-shift]"), clockText(view.shift.endsAt - nowTime()));
    }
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
    setText(statusElement, text);
    let hint = "";
    if (hasHints) {
      hint = hintText();
    }
    setText(hintElement, hint);
    hintElement.hidden = !hasHints;
    setAttribute(hintsToggle, "aria-checked", String(hasHints));
    let stateWord = "Off";
    if (hasHints) {
      stateWord = "On";
    }
    setText(find("[data-hints-state]"), stateWord);
  }

  // The line for the view's hint, or "".
  function hintText() {
    if (!Object.hasOwn(HINT_LINES, view.hint)) {
      return "";
    }
    if (view.insight !== null && view.phase === "align" && heldPlace() === null) {
      return LIT_HINT;
    }
    const isWaveUp = view.triangles.some((triangle) => {
      return triangle.lieutenant > 0;
    });
    const isOneDown = view.triangles.some((triangle) => {
      return triangle.lieutenant === 0;
    });
    if (view.hint === "lieutenants" && isOneDown) {
      return OTHER_SIDE_HINT;
    }
    if (view.hint === "swap" && isWaveUp && isOneDown) {
      return SWAP_OR_LOOK_HINT;
    }
    return HINT_LINES[view.hint];
  }

  // What the status line says when nothing has just happened.
  function quietText() {
    if (view.phase === "intro") {
      return "Ready when you are.";
    }
    if (view.phase === "align") {
      return "Every triangle has an odd one.";
    }
    if (view.phase === "centre") {
      return "Each plate wants a match.";
    }
    if (view.phase === "break") {
      return "Nice work so far.";
    }
    return "That's the lot!";
  }

  function drawBoard() {
    const held = heldPlace();
    for (let place = 0; place < CENTRE_PLACE; place += 1) {
      drawPlanet(place, held);
    }
    for (const triangle of view.triangles) {
      drawLieutenant(triangle.triangle, triangle.lieutenant);
      find(`.mc-ring-${triangle.triangle} .mc-ring-yours`).hidden = !view.isParty || triangle.triangle !== view.you;
    }
    centurionButtons.forEach((button, index) => {
      const isUp = index < view.centurions;
      button.classList.toggle("is-gone", !isUp);
      button.classList.toggle("is-hinted", hasHints && isUp && view.hint === "centurions");
      let word = "Down";
      let label = "Centurion, down";
      if (isUp) {
        word = "Shoot!";
        label = `Shoot a Centurion, ${view.centurions} left`;
      } else if (view.nextWaveAt !== null) {
        word = `Back in ${clockText(view.nextWaveAt - nowTime())}`;
      }
      setText(button.querySelector(".mc-tool-name"), word);
      setButton(button, label, isUp);
    });
    const isShardHere = view.shift !== null && view.shift.isShardUp;
    shardButton.classList.toggle("is-hinted", hasHints && view.hint === "shard");
    let shardWord = "Not here";
    let shardLabel = "Planetary Shard, not here yet";
    if (isShardHere) {
      shardWord = "Shoot!";
      shardLabel = "Shoot the Planetary Shard, the planets move now";
    }
    setText(shardButton.querySelector(".mc-tool-name"), shardWord);
    setButton(shardButton, shardLabel, isShardHere);
    boardPlates.forEach((button, plate) => {
      drawBoardPlate(button, plate, held);
    });
    drawLines();
  }

  function drawPlanet(place, held) {
    const button = planetButtons[place];
    const planet = planetAt(place);
    const name = placeName(place);
    const fullName = `${name}, ${PLANET_NAMES[planet]}`;
    const kind = litKind(place);
    const move = moveFrom(place);
    const holder = holderOf(place);
    const isYours = held === place;
    const isTarget = held !== null && !isYours && view.phase === "align" && triangleOf(place) === facingTriangle(triangleOf(held));
    let picture = `planet-${planet}`;
    let tag = name;
    let label = `Take ${fullName}`;
    if (kind !== null) {
      picture = KIND_PICTURES[kind];
      tag = `${name} ${KIND_WORDS[kind]}`;
      label = `${label}. It's ${KIND_WORDS[kind]}`;
    }
    let note = "";
    if (move !== null) {
      note = `to ${shortPlaceName(move.to)}`;
      label = `${fullName}, on its way to ${shortPlaceName(move.to)}. Take it back`;
    }
    if (isYours) {
      note = "Yours";
      label = `${fullName}, you've got it. Put it back`;
    } else if (holder !== null && holder !== view.you) {
      note = view.seats[holder].name;
      label = `${fullName}, ${note} has it`;
    }
    if (isTarget) {
      label = `Send it to ${fullName}`;
      if (isHeadedFor(place)) {
        label = `${fullName}, a planet is already on its way here`;
      }
    }
    if (isCalling && view.phase === "align") {
      label = `Call out: the odd one is ${fullName}`;
    }
    const bubble = view.callouts.filter((callout) => {
      return callout.place === place && nowTime() - callout.at < CALL_BUBBLE_MILLISECONDS;
    }).pop();
    if (bubble !== undefined && note === "") {
      note = `${view.seats[bubble.from].name}: odd!`;
    }
    setHtml(button.querySelector(".mc-art"), pictureHtml(picture));
    setText(button.querySelector(".mc-tag"), tag);
    const noteElement = button.querySelector(".mc-note");
    noteElement.hidden = note === "";
    setText(noteElement, note);
    setAttribute(button, "aria-label", label);
    let act = "take";
    if (isTarget) {
      act = "send";
    }
    setAttribute(button, "data-act", act);
    button.classList.toggle("is-light", kind === "L");
    button.classList.toggle("is-dark", kind === "D");
    button.classList.toggle("is-held", isYours);
    button.classList.toggle("is-away", move !== null);
    button.classList.toggle("is-target", isTarget && !isHeadedFor(place));
    button.classList.toggle("is-called", bubble !== undefined);
  }

  // Whether the hints point at this Lieutenant: any of them for the middle, but on the sides
  // only one whose side nobody has read in this wave.
  function isWorthShooting(triangle) {
    if (view.hint === "lieutenants") {
      return trianglesBeside(triangle).every((beside) => {
        return view.triangles[beside].lieutenant > 0;
      });
    }
    return view.hint === "readCentre";
  }

  function drawLieutenant(triangle, turnsLeft) {
    const button = lieutenantButtons[triangle];
    const isUp = turnsLeft > 0;
    let picture = "lieutenant-away";
    let tag = "Away";
    let label = `${capitalised(TRIANGLE_NAMES[triangle])} Lieutenant, not here`;
    if (isUp) {
      picture = "lieutenant";
      tag = `Shoot ${turnsLeft}`;
      label = `Shoot the ${TRIANGLE_NAMES[triangle]} Lieutenant, ${turnsLeft} left`;
    }
    setHtml(button.querySelector(".mc-art"), pictureHtml(picture));
    setText(button.querySelector(".mc-tag"), tag);
    setButton(button, label, isUp);
    button.classList.toggle("is-out", !isUp);
    button.classList.toggle("is-hinted", hasHints && isUp && isWorthShooting(triangle));
  }

  // A plate on the board: locked while the triangles are sorted, then waiting for its planet.
  function drawBoardPlate(button, plate, held) {
    const place = CENTRE_PLACE + plate;
    const name = SOCKET_WORDS[plate];
    const isAwake = view.phase === "centre";
    const kind = litKind(place);
    const coming = shiftMoves().find((move) => {
      return move.to === place;
    });
    let picture = "";
    let state = "Not yet";
    let label = `${name} plate, locked until the triangles are right`;
    if (isAwake) {
      picture = pictureHtml(`planet-${CENTRE_PLACE + plate}`);
      state = "Empty";
      label = `${name} plate, empty`;
      if (held !== null) {
        state = "Send";
        label = `Send it to the ${name.toLowerCase()} plate`;
      }
      if (coming !== undefined) {
        picture = pictureHtml(`planet-${coming.planet}`);
        state = "Coming";
        label = `${name} plate, ${PLANET_NAMES[coming.planet]} is on its way`;
      }
    }
    if (kind !== null) {
      picture = pictureHtml(KIND_PICTURES[kind]);
      state = KIND_WORDS[kind];
      label = `${label}. It wants ${state}`;
      // The tick means a planet is on its way; there is no room for the word.
      if (coming !== undefined) {
        state += " \u2713";
      }
    }
    setHtml(button.querySelector(".mc-art"), picture);
    setText(button.querySelector(".mc-plate-state"), state);
    setButton(button, label, isAwake);
    button.classList.toggle("is-locked", !isAwake);
    button.classList.toggle("is-target", isAwake && held !== null && coming === undefined);
    button.classList.toggle("is-light", kind === "L");
    button.classList.toggle("is-dark", kind === "D");
  }

  // The dashed lines from every planet on its way to the place it is going to. They run behind
  // the buttons, so that they never cross out a word, and start at the planet's edge.
  function drawLines() {
    const box = boardElement.getBoundingClientRect();
    const moves = shiftMoves();
    const key = JSON.stringify([moves, Math.round(box.width), Math.round(box.height)]);
    if (key === shownLinesKey) {
      return;
    }
    shownLinesKey = key;
    linesElement.setAttribute("viewBox", `0 0 ${Math.max(1, box.width)} ${Math.max(1, box.height)}`);
    // The middle of a button, measured from the board's corner, and its size from there to its edge.
    function middleOf(button) {
      const spot = button.getBoundingClientRect();
      return { x: spot.left - box.left + spot.width / 2, y: spot.top - box.top + spot.height / 2, reach: spot.width / 2 };
    }
    // Moves a point from the middle of a planet to its edge, on the way to `bend`.
    function edgeOf(middle, bend) {
      const share = Math.min(0.9, middle.reach / Math.max(1, Math.hypot(bend.x - middle.x, bend.y - middle.y)));
      return { x: middle.x + (bend.x - middle.x) * share, y: middle.y + (bend.y - middle.y) * share };
    }
    linesElement.innerHTML = moves.map((move) => {
      let target = null;
      if (isPlatePlace(move.to)) {
        target = boardPlates[move.to - CENTRE_PLACE];
      } else {
        target = planetButtons[move.to];
      }
      const start = middleOf(planetButtons[move.from]);
      let to = middleOf(target);
      const bend = { x: (start.x + to.x) / 2, y: (start.y + to.y) / 2 - 24 };
      const from = edgeOf(start, bend);
      // A plate covers the end of its line by itself.
      if (!isPlatePlace(move.to)) {
        to = edgeOf(to, bend);
      }
      return `<path d="M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${bend.x.toFixed(1)} ${bend.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}"/>`;
    }).join("");
  }

  // The card between rounds and at the end.
  function drawRest() {
    const result = lastResult();
    if (result === null) {
      return;
    }
    const round = view.results.indexOf(result) + 1;
    let title = "The planets align";
    let text = `Round ${round} done. Nice one!`;
    if (result.reason === "time") {
      title = "Out of time";
      text = "The planets collided. You keep the points you'd earned.";
    } else if (result.reason === "collision") {
      title = "The planets collided";
      text = "One went to the wrong plate. You keep the points you'd earned.";
    } else if (view.phase === "done") {
      text = "That's the last round done. Nice one!";
      if (countWon(view.results) === view.results.length) {
        text = "Every planet's back where it belongs. Lovely work, Guardian!";
      }
    }
    setText(find("[data-rest-title]"), title);
    setText(find("[data-rest-text]"), text);
    const lineup = find("[data-rest-lineup]");
    lineup.hidden = view.aligned === null;
    if (view.aligned !== null) {
      setHtml(lineup, view.aligned.plates.map((kind) => {
        return `<span class="mc-lined">${pictureHtml(KIND_PICTURES[kind])}<b>${KIND_WORDS[kind]}</b></span>`;
      }).join(""));
    }
    let tally = `<li><span>Triangles put right</span><b>${result.pairs * 2} of 4</b></li><li><span>The middle</span><b>${middleText(result)}</b></li>`;
    if (result.slips > 0) {
      tally += `<li><span>Slip-ups</span><b>${result.slips}, ${slipCost(result)} points off</b></li>`;
    }
    setHtml(find("[data-rest-tally]"), tally);
    setText(find("[data-rest-points]"), `${result.base} points`);
    let next = "";
    if (view.phase === "break") {
      const seconds = LEVELS[view.round].sideInsightMilliseconds / 1000;
      next = `Next round in ${clockText(view.startsAt - nowTime())}. Each side stays lit for ${seconds} seconds.`;
    }
    setText(find("[data-rest-next]"), next);
  }

  // The chip that says what you hold, and the Call out button in a party.
  function drawHand() {
    const isShown = isBoardPhase();
    find("[data-hand-row]").hidden = !isShown;
    if (!isShown && isCalling) {
      isCalling = false;
      callToggle.setAttribute("aria-pressed", "false");
      root.classList.remove("is-calling");
    }
    callPlatesElement.hidden = !(isCalling && view.phase === "centre");
    if (!isShown) {
      return;
    }
    const held = heldPlace();
    let text = "Your hands are empty";
    let heldName = "";
    if (held !== null) {
      heldName = placeName(held);
      text = `You've got ${PLANET_NAMES[planetAt(held)]} from ${heldName}`;
    }
    setText(holdingElement, text);
    setAttribute(holdingElement, "data-holding", heldName);
    callToggle.hidden = !view.isParty;
    if (!callPlatesElement.hidden) {
      setHtml(callPlatesElement, SOCKET_WORDS.map((name, plate) => {
        const buttons = ["L", "D"].map((kind) => {
          return `<button type="button" class="btn" data-act="call" data-place="${CENTRE_PLACE + plate}" data-kind="${kind}" aria-label="Call out: the ${name.toLowerCase()} plate wants ${KIND_WORDS[kind]}">${pictureHtml(KIND_PICTURES[kind])}${KIND_WORDS[kind]}</button>`;
        }).join("");
        return `<div class="mc-call-plate"><b>${name}</b>${buttons}</div>`;
      }).join(""));
    }
  }

  // The team and what was called out, only in a party.
  function drawTeam() {
    find("[data-lower]").hidden = !view.isParty;
    if (!view.isParty) {
      return;
    }
    setHtml(find("[data-team]"), view.seats.map((seat, index) => {
      let who = safeText(seat.name);
      if (seat.isYou) {
        who += " (you)";
      } else if (!seat.isHuman) {
        who += " (bot)";
      }
      let doing = capitalised(TRIANGLE_NAMES[index]);
      if (seat.holding !== null) {
        doing = `Has ${PLANET_NAMES[seat.holding]}`;
      }
      let className = "";
      if (seat.isYou) {
        className = "is-you";
      }
      return `<li class="${className}"><b>${who}</b><span>${doing}</span></li>`;
    }).join(""));
    const callsElement = find("[data-calls]");
    callsElement.hidden = view.callouts.length === 0;
    find("[data-no-calls]").hidden = view.callouts.length > 0;
    setHtml(callsElement, view.callouts.slice().reverse().map((callout) => {
      return `<li>${safeText(calloutText(callout))}</li>`;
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
    if (inFlight !== null && view.readyAt !== inFlight.readyAt) {
      inFlight = null;
    }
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
      console.info("[macrocosm] playing without the 3D room", error);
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
    roomElement.replaceChildren();
  }
  // At the very end the last card lies over the right of the room. This is how much of the
  // room's width it takes, or 0 while they stand apart.
  function coveredShare() {
    const picture = roomElement.getBoundingClientRect();
    const card = panelElement.getBoundingClientRect();
    if (picture.width === 0 || card.left >= picture.right || card.top >= picture.bottom) {
      return 0;
    }
    return (picture.right - card.left) / picture.width;
  }
  function updateRoom() {
    if (room === null) {
      return;
    }
    try {
      room.setCovered(coveredShare());
      room.update(view, nowTime());
    } catch (error) {
      dropRoom(error);
    }
  }
  // Takes a tap in the room as a press of the same control in the panel.
  function onRoomPress(target) {
    if (target.k === "lieutenant") {
      press(target.k, target.n);
    } else {
      press(target.k, target.p);
    }
  }
  async function openRoom() {
    try {
      const sceneModule = await import("./macrocosm-scene.js");
      if (isDestroyed) {
        return;
      }
      roomElement.hidden = false;
      root.classList.add("has-room");
      const made = await sceneModule.createRoom(roomElement, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onRoomPress });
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
    if (view !== null && shownPart === "board") {
      drawLines();
    }
    if (room !== null) {
      room.resize();
    }
  });
  sizeWatcher.observe(boardElement);
  sizeWatcher.observe(roomElement);
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function onMotionChange() {
    if (room !== null) {
      room.setMotionReduced(isMotionReduced());
    }
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  /* Presses. */

  function onClick(event) {
    if (isResultWaiting() && event.target.closest(".mc-room, .mc-table") !== null) {
      hurryResult();
      return;
    }
    const button = event.target.closest("button");
    if (button === null || view === null) {
      return;
    }
    if (isClickSpent) {
      isClickSpent = false;
      return;
    }
    if (button === hintsToggle) {
      hasHints = !hasHints;
      rememberHintsChoice(hasHints);
      draw();
      return;
    }
    if (button === callToggle) {
      setCalling(!isCalling);
      return;
    }
    const act = button.dataset.act;
    if (act === undefined) {
      return;
    }
    if (act === "done") {
      done();
    } else if (act === "call") {
      perform({ k: "call", p: Number(button.dataset.place), v: button.dataset.kind });
    } else if (button.dataset.place !== undefined) {
      press(act, Number(button.dataset.place));
    } else {
      press(act, Number(button.dataset.n));
    }
  }

  function isResultWaiting() {
    return find('[data-part="rest"]').classList.contains("is-waiting");
  }

  // Drops the last quick taps meant for the board, whatever they land on now.
  function dropStrayTap(event) {
    if (event.detail > 0 && performance.now() - restShownAt < SETTLE_MILLISECONDS) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  // The same for the keyboard: a last tap on Space or Enter presses nothing.
  function isStrayKey(event) {
    return (event.key === " " || event.key === "Enter") && performance.now() - restShownAt < SETTLE_MILLISECONDS;
  }

  // Holding a planet calls it out in a party.
  function onPointerDown(event) {
    isClickSpent = false;
    const button = event.target.closest("button");
    if (button === null || view === null || event.button !== 0) {
      return;
    }
    if (view.isParty && view.phase === "align" && button.classList.contains("mc-planet")) {
      longPressTimer = window.setTimeout(() => {
        isClickSpent = true;
        perform({ k: "call", p: Number(button.dataset.place) });
      }, LONG_PRESS_MILLISECONDS);
    }
  }
  function onPointerEnd() {
    clearTimeout(longPressTimer);
  }
  function onContextMenu(event) {
    if (event.target.closest(".mc-planet") !== null) {
      event.preventDefault();
    }
  }

  // The arrow keys go to the nearest control in that direction.
  function moveFocus(across, down) {
    const partElement = find(`[data-part="${shownPart}"]`);
    const buttons = Array.from(partElement.querySelectorAll("button")).filter((button) => {
      return button.offsetParent !== null;
    });
    if (!partElement.contains(document.activeElement)) {
      if (buttons.length > 0) {
        buttons[0].focus();
      }
      return;
    }
    const from = document.activeElement.getBoundingClientRect();
    let best = null;
    let bestCost = Infinity;
    for (const button of buttons) {
      const spot = button.getBoundingClientRect();
      const x = spot.left + spot.width / 2 - from.left - from.width / 2;
      const y = spot.top + spot.height / 2 - from.top - from.height / 2;
      const ahead = x * across + y * down;
      const aside = Math.abs(x * down) + Math.abs(y * across);
      const cost = ahead + aside * 2;
      if (button !== document.activeElement && ahead > 4 && cost < bestCost) {
        best = button;
        bestCost = cost;
      }
    }
    if (best !== null) {
      best.focus();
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
    if (isStrayKey(event)) {
      event.preventDefault();
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && isResultWaiting()) {
      event.preventDefault();
      hurryResult();
      return;
    }
    if (Object.hasOwn(ARROW_KEYS, event.key)) {
      event.preventDefault();
      moveFocus(ARROW_KEYS[event.key][0], ARROW_KEYS[event.key][1]);
      return;
    }
    if (event.repeat) {
      return;
    }
    const key = event.key.toUpperCase();
    if (!isBoardPhase()) {
      return;
    }
    if (["1", "2", "3"].includes(key)) {
      press("send", CENTRE_PLACE + Number(key) - 1);
    } else if (key === "C") {
      press("centurion");
    } else if (key === "S") {
      press("shard");
    } else if (key === "V" && view.isParty) {
      setCalling(!isCalling);
    } else if (LIEUTENANT_KEYS.includes(key)) {
      press("lieutenant", LIEUTENANT_KEYS.indexOf(key));
    }
  }
  function onKeyUp(event) {
    if (isStrayKey(event) && isKeyForGame(event)) {
      event.preventDefault();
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
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  window.addEventListener("blur", onPointerEnd);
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
      clearTimeout(longPressTimer);
      clearTimeout(focusTimer);
      clearRoundEnd();
      if (typeof stopListening === "function") {
        stopListening();
      }
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", onPointerEnd);
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      sizeWatcher.disconnect();
      stopFollowingSettings();
      soundToggle.destroy();
      player.dispose();
      dropRoom();
      root.remove();
    },
  };
}
