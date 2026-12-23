// Hexahedron's play screen. It draws only from the "view" that viewFor() in
// js/games/hexahedron-view.js gives for one player, so nobody is shown what they may not
// see. The panel of real buttons plays the whole game. A 3D room
// (js/play/hexahedron-scene.js) goes above it when there is one: it is only a second way
// to press the same things, and a missing or broken room just leaves the panel.
//
// Where views come from:
// - Alone, or as a party's host: viewFor(session.state, seat, session.elapsed()) every
//   200 ms and after every change. The same loop asks autoAction() whether time has
//   moved the game on. Moves are stamped with the game time and the seat.
// - As a party's guest: run.coop.onView() delivers views, and moves go to
//   run.coop.sendIntent() without a time or a seat (the host stamps them).
//
// In moves and views "L" is Light (white smoke, lit floor) and "D" is Dark (black smoke,
// shadow). The six places go round: front left, front right, right, back right, back left,
// left. The walls are front, right, back, left.
//
// Test hooks: data-act (go, shoot, walk, cleanse, middle, look, done), data-n, data-place,
// data-wall, data-status, data-timer, data-motes.

import { hydrateIcons, isInSight } from "../ui.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { autoAction, SPOT_COUNT, SPOT_NAMES, viewFor, WALLS } from "../games/hexahedron.js";
import { ECHOES_MILLISECONDS, KNIGHT_HITS, MOTE_MILLISECONDS, MOTES_PER_KNIGHT, SHOT_MILLISECONDS, SIDE_COUNT, SIDE_MILLISECONDS, WALK_MILLISECONDS } from "../games/hexahedron-ops.js";
import { pictureHtml, spriteHtml, startPictureHtml } from "./hexahedron-art.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const SOUND_FOLDER = "/sounds/hexahedron";
const SOUND_LEVELS = {
  shot: 0.3,
  knight: 0.45,
  motes: 0.6,
  mixed: 0.6,
  cleanse: 0.6,
  turn: 0.75,
  lit: 0.6,
  blast: 0.5,
  late: 0.7,
  won: 0.8,
  wrong: 0.5,
  tick: 0.4,
  warning: 0.6,
};

const TICK_MILLISECONDS = 200;
// How often a waiting press or a held button is tried.
const PUMP_MILLISECONDS = 50;
const MESSAGE_MILLISECONDS = 4000;
// A warning about time lets the news before it be read for this long.
const READING_MILLISECONDS = 2000;
// Text that is said twice in a row is taken away for this long, so that it is noticed again.
const BLANK_MILLISECONDS = 120;
const WATCHING_TEXT = "A bot has your seat now, so you're just watching.";
const BLANK_TEXT = "\u00a0";
const LOW_SECONDS = 10;
// How much a message matters. A smaller one never takes the place of a bigger one.
const RANKS = { small: 0, news: 1, danger: 2 };
// Quick taps on a Centurion must not land on the button that takes its place.
const SETTLE_MILLISECONDS = 700;
// A guest's moves are spaced a little further apart than the rules ask, because they don't
// all take equally long to reach the host. Every move that gets lost widens the space.
const GUEST_MARGIN_MILLISECONDS = 40;
const GUEST_MARGIN_STEP_MILLISECONDS = 30;
const GUEST_MOST_MARGIN_MILLISECONDS = 160;
// How long a guest waits to see what a move did, at the least, before it counts as lost.
const ANSWER_MILLISECONDS = 700;
// A lost shot is only told about when no other shot has counted for this long.
const STEADY_FIRE_MILLISECONDS = 1500;
// Cleansing a wall the orb isn't at takes a second tap: not sooner than this (so a double
// tap doesn't do it) and not later than that.
const SECOND_TAP_FROM_MILLISECONDS = 500;
const SECOND_TAP_UNTIL_MILLISECONDS = 6000;
// At most this many early presses wait for their turn.
const MAX_WAITING_MOVES = 3;
// A press this long before the room stops turning is kept; an earlier one is refused.
const EARLY_PRESS_MILLISECONDS = 500;
// How far a finger or the mouse moves over the room before it isn't a tap any more, and how
// far it has to go to look up or down.
const DRAG_START_PIXELS = 10;
const DRAG_UP_PIXELS = 40;
// Pulling the picture this far across looks a quarter turn round. A short pull is enough.
const QUARTER_TURN_PIXELS = 285;
const SHORT_PULL = 0.28;
const HINTS_KEY = "destinycorridors.hexahedron.hints";

const KIND_WORDS = { L: "Light", D: "Dark" };
const SMOKE_WORDS = { L: "White smoke", D: "Black smoke" };
const FLOOR_WORDS = { L: "light", D: "shadow" };
const MOTE_PICTURES = { L: "mote-light", D: "mote-dark" };
const SMOKE_PICTURES = { L: "smoke-white", D: "smoke-black" };
const FOE_NAMES = { sniper: "Hobgoblin", knight: "Knight Echo" };
const SHOOT_KEYS = ["Q", "E"];
// The keys that cleanse, in the order of WALLS: front, right, back, left.
const WALL_KEYS = ["W", "D", "S", "A"];
const PLACE_KEYS = ["1", "2", "3", "4", "5", "6"];

/* The start page. */

export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "Find the orb of light. That's the wall to cleanse.",
        "White smoke wants <strong>Light Motes</strong>, black smoke wants <strong>Dark</strong> ones.",
        "Shoot a Hobgoblin and a Knight comes out. Beat it while you're standing in the light for Light Motes, or in the shadow for Dark ones.",
        "Bring five motes to the wall, then step on the middle plate. The whole room turns!",
      ],
    },
    {
      title: "Good to know",
      points: [
        "Don't mix your motes, or you'll lose the ones you have.",
        "Orb on the ceiling? Cleanse any other wall first to bring it down.",
        "Light all six sides, then beat the two Centurions.",
      ],
    },
    {
      title: "With friends",
      points: ["Up to three of you share the room. Bots fill any empty seats."],
    },
    {
      title: "Keys",
      points: [
        "<kbd>1</kbd> to <kbd>6</kbd> go to a place, <kbd>0</kbd> the middle. <kbd>Q</kbd> and <kbd>E</kbd> shoot.",
        "<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> cleanse a wall. The arrows look round.",
      ],
    },
  ]);
}

// The sound control under the start panel.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "hx-intro";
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

// What became of a round, in a few words. The last round is the Centurions.
function outcomeText(result, round) {
  if (result === null) {
    return "Not played";
  }
  if (round === SIDE_COUNT) {
    if (result.outcome === "won") {
      return "Both down";
    }
    return `Got away (${result.hits} of ${result.mostHits} hits)`;
  }
  if (result.outcome === "won") {
    return "Lit";
  }
  return "Out of time";
}

// The look back on the score page: how it ended, and a row per side.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finalView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  const rows = view.results.map((result, round) => {
    let name = `Side ${round + 1}`;
    let turns = "";
    let slips = "";
    let base = 0;
    if (result !== null) {
      ({ flips: turns, slips, base } = result);
    }
    if (round === SIDE_COUNT) {
      name = "The Centurions";
      turns = "";
    }
    return `<tr><td>${name}</td><td>${outcomeText(result, round)}</td><td>${turns}</td><td>${slips}</td><td class="num">${base}</td></tr>`;
  }).join("");
  let heading = "How your sides went";
  if (isShared) {
    heading = "How the sides went";
  }
  let ending = "The Centurions got away this time. You'll get them next time!";
  if (view.isWon) {
    ending = "Both Centurions are down. Lovely work, Guardian!";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <p>${ending}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Every side"><table class="data-table play-table">
          <thead><tr><th>Side</th><th>What happened</th><th>Turns of the room</th><th>Slip-ups</th><th class="num">Base points</th></tr></thead>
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

// The kind of mote a Knight drops for somebody on this spot of the view.
function kindOfSpot(spot) {
  if (spot.isLit) {
    return "L";
  }
  return "D";
}

// Whether two moves without a time are the same move.
function isSameMove(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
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

function wallHtml(wall, index) {
  return `<button type="button" class="hx-wall hx-wall-${wall}" data-act="cleanse" data-wall="${wall}">
    <span class="hx-wall-art"></span>
    <span class="hx-wall-words"><b>${capitalised(wall)}</b><span class="hx-wall-state"></span></span>
    <span class="hx-orb-tag" hidden>${pictureHtml("orb")}Orb</span><kbd class="hx-key" aria-hidden="true">${WALL_KEYS[index]}</kbd>
  </button>`;
}

function spotHtml(spot) {
  return `<button type="button" class="hx-spot hx-spot-${spot}" data-act="walk" data-place="${spot}">
    <span class="hx-spot-art"></span><span class="hx-note" hidden></span><span class="hx-spot-word"></span><kbd class="hx-key" aria-hidden="true">${spot + 1}</kbd>
  </button>`;
}

function foeHtml(index) {
  return `<button type="button" class="hx-foe" data-act="shoot" data-n="${index}">
    <span class="hx-foe-art"></span>
    <span class="hx-foe-words"><b class="hx-foe-name"></b><span class="hx-foe-where"></span><span class="hx-foe-hits"></span></span>
    <kbd class="hx-key" aria-hidden="true">${SHOOT_KEYS[index]}</kbd>
  </button>`;
}

function screenHtml() {
  return `
    ${spriteHtml()}
    <div class="hx-bar panel">
      <div class="hx-bar-round"><b data-round>Side 1 of 6</b><span class="hx-faces" data-faces role="img"></span></div>
      <span class="hx-clock" data-timer-box hidden><span class="hx-clock-label">Time<span class="hx-wide"> left</span></span> <b data-timer></b></span>
    </div>
    <div class="hx-play">
      <div class="hx-room" data-room hidden>
        <div class="hx-room-view" data-room-view></div>
        <button type="button" class="hx-arrow" data-act="look" hidden><span class="hx-arrow-point" aria-hidden="true"></span><span data-arrow-text></span></button>
      </div>
      <div class="hx-side">
        <div class="hx-says"><p class="hx-status" data-status role="status" aria-live="polite"></p><p class="hx-hint" data-hint></p></div>
        <div class="hx-table" data-panel>
          <section class="hx-part hx-card" data-part="start">
            ${startPictureHtml()}
            <p class="hx-card-text">Six sides, six lights to wake. This realm responds to your actions.</p>
            <button type="button" class="btn btn-primary hx-main-button" data-act="go">Start</button>
          </section>
          <div class="hx-part hx-board" data-part="board" hidden>
            <div class="hx-motes" data-motes=""><span class="hx-motes-inner"><span class="hx-motes-row" aria-hidden="true"></span><span class="hx-motes-text"></span></span></div>
            <div class="hx-map" data-map>
              <svg class="hx-corners" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 0L100 100M100 0L0 100" vector-effect="non-scaling-stroke"/></svg>
              <p class="hx-light-clock" data-light-clock hidden></p>
              ${WALLS.map(wallHtml).join("")}
              <button type="button" class="hx-wall hx-ceiling" data-act="look" data-wall="ceiling"><span class="hx-wall-words"><b>Ceiling</b></span><span class="hx-orb-tag" hidden>${pictureHtml("orb")}Orb</span></button>
              <section class="hx-floor" aria-label="The floor">
                ${[...Array(SPOT_COUNT).keys()].map(spotHtml).join("")}
                <button type="button" class="hx-middle" data-act="middle"><span class="hx-note" hidden></span><span class="hx-middle-word">Middle</span><kbd class="hx-key" aria-hidden="true">0</kbd></button>
              </section>
              <p class="hx-turning" data-turning hidden>${pictureHtml("cube")}<b>Hold on tight!</b></p>
            </div>
            <div class="hx-foes">${foeHtml(0)}${foeHtml(1)}</div>
          </div>
          <section class="hx-part hx-card" data-part="rest" hidden>
            <h3 class="hx-card-title" data-rest-title tabindex="-1"></h3>
            <p class="hx-card-text" data-rest-text></p>
            <ul class="hx-tally" data-rest-tally></ul>
            <button type="button" class="btn btn-primary hx-main-button" data-act="done">See your score</button>
          </section>
        </div>
      </div>
      <div class="hx-extras">
        <section class="panel hx-team-card" data-team-card hidden><h3>Your team</h3><ul class="hx-team" data-team></ul></section>
        <div class="hx-bar-tools"><button type="button" class="btn btn-quiet hx-hints-toggle" role="switch" data-hints-toggle>Hints <span aria-hidden="true" data-hints-state></span></button></div>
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
  root.className = "hx";
  root.innerHTML = screenHtml();
  element.appendChild(root);
  hydrateIcons(root);

  function find(selector) {
    return root.querySelector(selector);
  }
  const statusElement = find("[data-status]");
  const hintElement = find("[data-hint]");
  const saysElement = find(".hx-says");
  const panelElement = find("[data-panel]");
  const mapElement = find("[data-map]");
  const roomElement = find("[data-room]");
  const roomViewElement = find("[data-room-view]");
  const arrowButton = find(".hx-arrow");
  const motesElement = find("[data-motes]");
  const middleButton = find('[data-act="middle"]');
  const ceilingButton = find(".hx-ceiling");
  const hintsToggle = find("[data-hints-toggle]");
  const spotButtons = Array.from(root.querySelectorAll(".hx-spot"));
  const foeButtons = Array.from(root.querySelectorAll(".hx-foe"));
  const wallButtons = WALLS.map((wall) => {
    return find(`.hx-wall-${wall}`);
  });

  /* What the screen remembers. */

  let view = null;
  let previousView = null;
  let viewArrivedAt = performance.now();
  let message = noMessage();
  // The status line stays empty until then, while a repeated message is taken away.
  let blankUntil = -Infinity;
  let blankTimer = null;
  // The words and the width that fitWords() last looked at.
  let fittedWords = "";
  let hasHints = readHintsChoice();
  let waitingMoves = [];
  // The Centurion that is shot again and again while its button or key is held, or null.
  let heldShot = null;
  let shownPart = "start";
  let fightEndedAt = -Infinity;
  let doneTimer = null;
  // A guest's moves, by this device's own clock: when the next one may go, the ones the
  // views haven't shown the effect of yet, and how long the host's answers take.
  let guestFreeAt = -Infinity;
  let guestMargin = GUEST_MARGIN_MILLISECONDS;
  let unansweredMoves = [];
  let answerDelay = 0;
  let lastCountedShotAt = -Infinity;
  // The wall without the orb that was tapped once: { index, orb, at }, or null.
  let askedWall = null;
  // What was warned about already, so that each warning comes once.
  let hasWarnedOfMotes = false;
  let hasWarnedOfTime = false;
  let wasTurning = false;
  let lastTickSecond = -1;
  let isOverReported = false;
  let isDestroyed = false;
  // Where the picture looks: one of WALLS, or "ceiling".
  let facing = "front";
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
  find(".hx-bar-tools").appendChild(soundToggle.element);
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
  // Shows a small note on a button, or hides it when there is nothing to say.
  function setNote(button, text) {
    const note = button.querySelector(".hx-note");
    note.hidden = text === "";
    setText(note, text);
  }

  function noMessage() {
    return { text: "", rank: RANKS.small, at: -Infinity, until: -Infinity };
  }

  // Says something in the status line for a while, unless something that matters more is
  // there. The same text twice in a row goes away for a moment first: a screen reader only
  // reads what changes.
  function say(text, rank = RANKS.news) {
    const now = nowTime();
    if (now < message.until && rank < message.rank) {
      return;
    }
    message = { text, rank, at: now, until: now + MESSAGE_MILLISECONDS };
    if (statusElement.textContent === text) {
      blankUntil = performance.now() + BLANK_MILLISECONDS;
      clearTimeout(blankTimer);
      blankTimer = window.setTimeout(drawWords, BLANK_MILLISECONDS + 10);
    }
    drawWords();
  }

  // Says why a press did nothing. Pressing again gives the line a nudge and a soft sound.
  function refuse({ text, isQuiet }) {
    const isRepeated = message.text === text && nowTime() < message.until;
    if (!isQuiet || isRepeated) {
      player.play("wrong");
    }
    if (isRepeated) {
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

  function isTurning() {
    return isPlaying() && nowTime() < view.openAt;
  }

  function isPlaying() {
    return view.phase === "side" || view.phase === "echoes";
  }

  function wallOf(name) {
    return view.walls[WALLS.indexOf(name)];
  }

  // The kind of mote to gather, or null. With the orb overhead any wall will do: the kind
  // you carry already if a wall needs it, and otherwise the front wall's (as the hints say).
  function wantedKind() {
    if (view.phase !== "side" || view.orb === null) {
      return null;
    }
    if (view.orb !== "ceiling") {
      return wallOf(view.orb).pillar;
    }
    const carried = me().carried;
    if (carried !== null) {
      const isNeeded = view.walls.some((wall) => {
        return wall.pillar === carried.kind;
      });
      if (isNeeded) {
        return carried.kind;
      }
    }
    return wallOf("front").pillar;
  }

  // "the left wall", or "the ceiling".
  function orbPlaceText() {
    if (view.orb === "ceiling") {
      return "the ceiling";
    }
    return `the ${view.orb} wall`;
  }

  // Whether a blast is on its way to where this player stands, in a view.
  function isAimedAtMe(someView) {
    const spot = someView.seats[someView.you].spot;
    if (spot === null) {
      return someView.middleBlastAt !== null;
    }
    return someView.spots[spot].isAimedAt;
  }

  // Whether cleansing this wall helps now: the orb is there, or it's overhead, when any wall
  // that turns the room brings it down.
  function isUsefulWall(wall) {
    return view.orb === "ceiling" || wall.hasOrb;
  }

  // Whether your motes are ready for the orb, or the room is ready to turn. The light and the
  // motes on the floor don't matter then.
  function isReadyToCleanse() {
    return view.primed !== null || view.walls.some((wall) => {
      return wall.canCleanse && isUsefulWall(wall);
    });
  }

  // Where one of the Taken stands: "front right, in the shadow".
  function foePlaceText(spot) {
    return `${SPOT_NAMES[spot.spot]}, in the ${FLOOR_WORDS[kindOfSpot(spot)]}`;
  }

  // The Taken in one of the two places, as the spot it stands on, or null.
  function spotOfFoe(someView, index) {
    const spot = someView.spots.find((candidate) => {
      return candidate.foe !== null && candidate.foe.index === index;
    });
    if (spot === undefined) {
      return null;
    }
    return spot;
  }

  /* Moves. */

  // Why a move can't be made, as { text, isQuiet }, or null when it looks fine. A quiet
  // one only explains something and makes no sound.
  function refusalFor(action) {
    if (isWatching()) {
      return { text: WATCHING_TEXT, isQuiet: true };
    }
    if (action.k === "go") {
      return null;
    }
    if (!isPlaying()) {
      return { text: "Press Start first.", isQuiet: true };
    }
    if (view.openAt - nowTime() > EARLY_PRESS_MILLISECONDS) {
      return { text: "Hold on, the room's still turning.", isQuiet: true };
    }
    if (action.k === "shoot") {
      return shootRefusal(action.n);
    }
    if (action.k === "walk" && me().spot === action.p && view.spots[action.p].motes.length === 0) {
      return { text: "You're already standing there.", isQuiet: true };
    }
    if (action.k === "cleanse") {
      return cleanseRefusal(action.w);
    }
    if (action.k === "middle" && me().spot === null && view.primed === null) {
      if (view.phase === "echoes") {
        return { text: "You're already in the middle.", isQuiet: true };
      }
      return { text: "You're already in the middle. It won't lift you until a wall's cleansed.", isQuiet: true };
    }
    return null;
  }

  function shootRefusal(index) {
    if (view.phase === "echoes") {
      if (view.echoes[index].hits === 0) {
        return { text: "That one's down. Get the other one!", isQuiet: true };
      }
      return null;
    }
    const spot = spotOfFoe(view, index);
    if (spot === null) {
      return { text: "Nobody's there yet. Another one's coming.", isQuiet: true };
    }
    if (spot.foe.kind === "knight" && me().spot === null && !isWalkWaiting()) {
      return { text: "You can't hurt a Knight from the middle. Step into the light or the shadow first.", isQuiet: false };
    }
    return null;
  }

  function isWalkWaiting() {
    return waitingMoves.some((move) => {
      return move.k === "walk";
    });
  }

  // Why a wall can't be cleansed. Tapping a wall is also how you look at it, so this
  // always tells what its smoke wants.
  function cleanseRefusal(index) {
    const wall = view.walls[index];
    if (view.phase === "echoes") {
      return { text: "All six sides are done. Get those Centurions!", isQuiet: true };
    }
    if (view.primed !== null) {
      return { text: "A wall's cleansed already. Press the middle plate!", isQuiet: true };
    }
    if (wall.canCleanse) {
      return null;
    }
    const word = KIND_WORDS[wall.pillar];
    const start = `${capitalised(wall.wall)} wall: ${SMOKE_WORDS[wall.pillar].toLowerCase()}.`;
    const carried = me().carried;
    if (carried === null) {
      return { text: `${start} It wants ${view.motesNeeded} ${word} Motes.`, isQuiet: true };
    }
    if (carried.kind !== wall.pillar) {
      return { text: `${start} It wants ${word} Motes, and yours are ${KIND_WORDS[carried.kind]}.`, isQuiet: true };
    }
    return { text: `${start} You've got ${carried.count} of the ${view.motesNeeded} ${word} Motes it wants.`, isQuiet: true };
  }

  // Whether the next move may go now. A guest counts from its own last move, because the
  // host's answer to it takes a while. The host's times matter to it only for what it didn't
  // do itself: the room turning and being knocked down.
  function canMoveNow() {
    if (isGuest) {
      return performance.now() >= guestFreeAt && nowTime() >= Math.max(view.openAt, me().dazedUntil);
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
      refuse(refusal);
      return;
    }
    if (waitingMoves.length === 0 && canMoveNow()) {
      sendMove(action);
      return;
    }
    const last = waitingMoves[waitingMoves.length - 1];
    if (last !== undefined && action.k !== "shoot" && isSameMove(last, action)) {
      return;
    }
    // A newer place to walk to takes over from the last one waiting.
    if (last !== undefined && last.k === "walk" && action.k === "walk") {
      waitingMoves.pop();
    }
    if (waitingMoves.length < MAX_WAITING_MOVES) {
      waitingMoves.push(action);
    }
  }

  // Gives a move to the game: straight to the session, or to the host.
  function sendMove(action) {
    if (isGuest) {
      sendToHost(action, false);
    } else {
      stepClock();
      if (!session.act({ ...action, t: session.elapsed(), g: mySeat })) {
        waitingMoves = [];
        refresh();
        return;
      }
    }
    if (action.k === "shoot") {
      player.play("shot");
    }
    if (!isGuest) {
      refresh();
    }
  }

  /* A guest's moves. The host says nothing when it refuses one, so the views tell. */

  // Sends a guest's move and remembers it until a view shows what it did.
  function sendToHost(action, isSecondTry) {
    coop.sendIntent(action);
    const now = performance.now();
    let pause = WALK_MILLISECONDS;
    if (action.k === "shoot") {
      pause = SHOT_MILLISECONDS;
    } else {
      // Only the last walk, cleanse or step to the middle still matters.
      unansweredMoves = unansweredMoves.filter((move) => {
        return move.action.k === "shoot";
      });
    }
    guestFreeAt = now + pause + guestMargin;
    // Walking to where you stand already is only for the motes at your feet.
    let motesAtFeet = 0;
    if (action.k === "walk" && me().spot === action.p) {
      motesAtFeet = view.spots[action.p].motes.length;
    }
    const isHeld = heldShot !== null && view.phase === "echoes";
    unansweredMoves.push({ action, isSecondTry, motesAtFeet, wasPrimed: view.primed !== null, isHeld, sentAt: now });
  }

  // Whether the newest view shows what a move was for.
  // (The turn that a step on the ready plate brings is seen in noteAnswers.)
  function hasWorked({ action, motesAtFeet, wasPrimed }) {
    if (action.k === "go") {
      return view.phase !== "intro";
    }
    if (action.k === "walk") {
      return me().spot === action.p && (motesAtFeet === 0 || view.spots[action.p].motes.length < motesAtFeet);
    }
    if (action.k === "cleanse") {
      return view.primed !== null;
    }
    return me().spot === null && !wasPrimed;
  }

  // Takes the moves off the list that a new view answers. The host's readyAt moves on with
  // every move it takes, so a change that no other move explains is a shot that counted.
  function noteAnswers() {
    if (previousView === null || unansweredMoves.length === 0) {
      return;
    }
    const isNewStart = view.sides.floor !== previousView.sides.floor || view.phase !== previousView.phase || view.openAt !== previousView.openAt;
    if (isNewStart || isWatching() || me().dazedUntil > previousView.seats[previousView.you].dazedUntil) {
      unansweredMoves = [];
      return;
    }
    let answered = unansweredMoves.filter((move) => {
      return move.action.k !== "shoot" && hasWorked(move);
    });
    if (answered.length === 0 && view.readyAt !== previousView.readyAt) {
      answered = unansweredMoves.filter((move) => {
        return move.action.k === "shoot";
      }).slice(0, 1);
    }
    for (const move of answered) {
      answerDelay = performance.now() - move.sentAt;
      if (move.action.k === "shoot") {
        lastCountedShotAt = performance.now();
      }
    }
    unansweredMoves = unansweredMoves.filter((move) => {
      return !answered.includes(move);
    });
  }

  // Looks for a move that never got an answer. A shot is only told about (the next one is a
  // tap away, and a held button shoots on by itself); anything else is sent once more.
  function chaseLostMove() {
    const now = performance.now();
    const patience = Math.max(ANSWER_MILLISECONDS, answerDelay * 1.5 + 200);
    const lost = unansweredMoves.find((move) => {
      return now - move.sentAt >= patience;
    });
    if (lost === undefined) {
      return;
    }
    const isShot = lost.action.k === "shoot";
    // A step to the middle must not turn a room that has become ready to turn meanwhile.
    const isSamePlate = lost.action.k !== "middle" || lost.wasPrimed === (view.primed !== null);
    const isStillAllowed = isSamePlate && refusalFor(lost.action) === null;
    if (!isShot && isStillAllowed && !lost.isSecondTry && waitingMoves.length === 0) {
      if (canMoveNow()) {
        sendToHost(lost.action, true);
      }
      return;
    }
    unansweredMoves = unansweredMoves.filter((move) => {
      return move !== lost;
    });
    if (!isStillAllowed) {
      return;
    }
    guestMargin = Math.min(GUEST_MOST_MARGIN_MILLISECONDS, guestMargin + GUEST_MARGIN_STEP_MILLISECONDS);
    // One shot missing among many that counted isn't worth a word.
    const isAmongOthers = isShot && (lost.isHeld || now - lastCountedShotAt < STEADY_FIRE_MILLISECONDS);
    if (!isAmongOthers && waitingMoves.length === 0) {
      refuse({ text: "That didn't get through. Try again.", isQuiet: false });
    }
  }

  // Sends the next waiting move once it is allowed, and keeps shooting while held.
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
    if (waitingMoves.length > 0) {
      const next = waitingMoves.shift();
      if (refusalFor(next) === null) {
        sendMove(next);
      }
      return;
    }
    if (heldShot !== null && !isWatching() && view.phase === "echoes" && !isTurning() && view.echoes[heldShot].hits > 0) {
      sendMove({ k: "shoot", n: heldShot });
    }
  }

  function stepClock() {
    const due = autoAction(session.state, session.elapsed());
    if (due !== null) {
      session.act(due);
    }
  }

  // Somebody chose a wall: the picture looks at it, and it is cleansed if that's possible.
  // A tap is also how you look round, so a wall the orb isn't at takes a second one.
  function pressWall(index) {
    lookAt(WALLS[index]);
    const action = { k: "cleanse", w: index };
    if (refusalFor(action) !== null || isUsefulWall(view.walls[index])) {
      askedWall = null;
      perform(action);
      return;
    }
    const now = performance.now();
    const isAskedAlready = askedWall !== null && askedWall.index === index && askedWall.orb === view.orb && now - askedWall.at < SECOND_TAP_UNTIL_MILLISECONDS;
    if (isAskedAlready && now - askedWall.at >= SECOND_TAP_FROM_MILLISECONDS) {
      askedWall = null;
      perform(action);
      return;
    }
    if (!isAskedAlready) {
      askedWall = { index, orb: view.orb, at: now };
      say(`The orb isn't here, it's on ${orbPlaceText()}. Tap again to cleanse this one anyway (it costs 200 points).`);
      message.until = nowTime() + SECOND_TAP_UNTIL_MILLISECONDS;
    }
  }

  function pressCeiling() {
    lookAt("ceiling");
    if (isTurning()) {
      refuse({ text: "Hold on, the room's still turning.", isQuiet: true });
    } else if (view.phase === "echoes") {
      refuse({ text: "Nothing up there now. Get those Centurions!", isQuiet: true });
    } else if (view.orb === "ceiling") {
      refuse({ text: "The orb's up there. Cleanse any wall and turn the room to bring it down.", isQuiet: true });
    } else {
      refuse({ text: "Nothing to do up there. The orb's lower down.", isQuiet: true });
    }
  }

  /* What is new since the last view. */

  function announceChanges() {
    if (previousView === null) {
      return;
    }
    if (isWatching() && previousView.seats[previousView.you].isHuman) {
      waitingMoves = [];
      heldShot = null;
    }
    if (view.phase === "done" && previousView.phase !== "done") {
      waitingMoves = [];
      heldShot = null;
      message = noMessage();
      announceEnd();
      return;
    }
    if (view.sides.floor !== previousView.sides.floor) {
      waitingMoves = [];
      heldShot = null;
      askedWall = null;
      message = noMessage();
      player.play("turn");
      facing = "front";
      // The map tips over the way the room does: this is the wall that becomes the floor.
      const newFloor = Object.keys(previousView.sides).find((place) => {
        return previousView.sides[place] === view.sides.floor;
      });
      mapElement.setAttribute("data-turn", newFloor);
    } else {
      announceFadedHeaps();
      announceFoes();
      announceMotes();
      announceLight();
      if (view.primed !== null && previousView.primed === null) {
        announceCleansed();
      }
      announceBlast();
    }
    const event = view.lastEvent;
    const before = previousView.lastEvent;
    if (event !== null && (before === null || before.at !== event.at || before.kind !== event.kind || before.seat !== event.seat)) {
      announceEvent(event);
    }
    if (!isWatching() && me().dazedUntil > previousView.seats[previousView.you].dazedUntil) {
      waitingMoves = [];
      player.play("blast");
      say("That blast got you! Step away from the ring next time.");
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

  // Somebody cleansed a wall. If it isn't the orb's, turning the room now costs points.
  function announceCleansed() {
    player.play("cleanse");
    const { wall, seat } = view.primed;
    if (isWatching()) {
      say(`${whoHas(seat)} cleansed the ${wall} wall.`);
    } else if (isUsefulWall(wallOf(wall))) {
      say(`${whoHas(seat)} cleansed the ${wall} wall! Press the middle plate to turn the room.`);
    } else {
      say(`${whoHas(seat)} cleansed the ${wall} wall, but the orb's on the ${view.orb} one. Turning now costs 200 points.`);
    }
  }

  // A blast is coming where you stand. This is said with the hints on or off, and goes away
  // as soon as you've moved.
  function announceBlast() {
    if (isWatching() || view.phase !== "echoes") {
      return;
    }
    const isAimedNow = isAimedAtMe(view);
    if (isAimedNow && !isAimedAtMe(previousView)) {
      player.play("warning");
      say("Move! A blast's coming where you are.", RANKS.danger);
    } else if (!isAimedNow && message.rank === RANKS.danger) {
      message = noMessage();
    }
  }

  // Time that's running out: your motes', and the side's. Each is said once, and lets the
  // news before it be read first.
  function announceTime() {
    if (!isPlaying() || isTurning()) {
      return;
    }
    const lowMilliseconds = LOW_SECONDS * 1000;
    const left = view.endsAt - nowTime();
    let motesLeft = Infinity;
    if (me().carried !== null && view.phase === "side" && !isWatching()) {
      motesLeft = me().carried.until - nowTime();
    }
    if (left > lowMilliseconds) {
      hasWarnedOfTime = false;
    }
    if (motesLeft > lowMilliseconds) {
      hasWarnedOfMotes = false;
    }
    const isLineBusy = nowTime() < message.until && (message.rank > RANKS.news || (message.rank === RANKS.news && nowTime() - message.at < READING_MILLISECONDS));
    if (isLineBusy) {
      return;
    }
    if (!hasWarnedOfTime && left <= lowMilliseconds && left > 1000) {
      hasWarnedOfTime = true;
      say(`${Math.ceil(left / 1000)} seconds left!`);
    } else if (!hasWarnedOfMotes && motesLeft <= lowMilliseconds && motesLeft > 1000) {
      hasWarnedOfMotes = true;
      say(`Your motes fade in ${Math.ceil(motesLeft / 1000)} seconds.`);
    }
  }

  // The kinds of motes that went from the floor since the last view without anybody taking
  // them, as a list without doubles.
  function fadedKinds() {
    const faded = new Set();
    for (const spot of view.spots) {
      const before = previousView.spots[spot.spot].motes;
      const isTaken = view.seats.some((seat, index) => {
        const carriedBefore = previousView.seats[index].carried;
        return seat.carried !== null && (carriedBefore === null || carriedBefore.until !== seat.carried.until) && seat.spot === spot.spot;
      });
      if (isTaken) {
        continue;
      }
      for (const kind of ["L", "D"]) {
        const isThisKind = (mote) => {
          return mote === kind;
        };
        if (spot.motes.filter(isThisKind).length < before.filter(isThisKind).length) {
          faded.add(kind);
        }
      }
    }
    return Array.from(faded);
  }

  // Motes on the floor ran out before anybody picked them up.
  function announceFadedHeaps() {
    if (view.phase !== "side" || isReadyToCleanse()) {
      return;
    }
    const kinds = fadedKinds();
    if (kinds.length === 2) {
      say("The motes on the floor have faded.", RANKS.small);
    } else if (kinds.length === 1) {
      say(`The ${KIND_WORDS[kinds[0]]} Motes on the floor have faded.`, RANKS.small);
    }
  }

  // A Hobgoblin gave way to a Knight, or a Knight dropped its motes.
  function announceFoes() {
    if (view.phase !== "side" || previousView.phase !== "side") {
      return;
    }
    for (const index of [0, 1]) {
      const before = spotOfFoe(previousView, index);
      const after = spotOfFoe(view, index);
      const wasKnight = before !== null && before.foe.kind === "knight";
      if (!wasKnight && after !== null && after.foe.kind === "knight") {
        sayUnlessReady(`A Knight Echo steps out, ${foePlaceText(after)}.`);
      } else if (wasKnight && (after === null || after.foe.kind !== "knight")) {
        player.play("knight");
      }
    }
    for (const spot of view.spots) {
      const before = previousView.spots[spot.spot].motes.length;
      if (spot.motes.length > before) {
        const kind = spot.motes[spot.motes.length - 1];
        const where = `on the floor, ${SPOT_NAMES[spot.spot]}`;
        const wanted = wantedKind();
        if (isWatching()) {
          say(`${KIND_WORDS[kind]} Motes ${where}.`);
        } else if (new Set(spot.motes).size > 1) {
          sayUnlessReady(`Both kinds of motes ${where}. Taking them mixes yours.`);
        } else if (wanted !== null && wanted !== kind) {
          sayUnlessReady(`${KIND_WORDS[kind]} Motes ${where}. You need ${KIND_WORDS[wanted]} ones, so leave them.`);
        } else {
          sayUnlessReady(`${KIND_WORDS[kind]} Motes ${where}. Go and grab them!`);
        }
      }
    }
  }

  // News about the Taken and the motes on the floor, which don't matter any more once your own
  // motes are ready for the orb.
  function sayUnlessReady(text) {
    if (!isReadyToCleanse()) {
      say(text);
    }
  }

  // You picked up motes.
  function announceMotes() {
    if (isWatching()) {
      return;
    }
    const before = previousView.seats[previousView.you].carried;
    const after = me().carried;
    if (after === null || (before !== null && before.kind === after.kind && before.until === after.until)) {
      return;
    }
    player.play("motes");
    const word = KIND_WORDS[after.kind];
    const wanted = wantedKind();
    if (wanted !== null && wanted !== after.kind) {
      say(`You've got ${after.count} ${word} Motes, but you need ${KIND_WORDS[wanted]} ones.`);
    } else if (after.count < view.motesNeeded) {
      say(`You've got ${after.count} ${word} Motes. One more Knight should do it.`);
    } else if (view.orb === "ceiling") {
      say(`That's all ${after.count} ${word} Motes! Take them to a wall that wants them.`);
    } else {
      say(`That's all ${after.count} ${word} Motes! Take them to ${orbPlaceText()}.`);
    }
  }

  // The light moved on and left you in the shadow, or found you. That's small news, and none
  // at all once there's nothing left to gather.
  function announceLight() {
    const spot = me().spot;
    if (isWatching() || isReadyToCleanse() || view.phase !== "side" || previousView.phase !== "side" || spot === null || previousView.seats[previousView.you].spot !== spot) {
      return;
    }
    if (view.spots[spot].isLit !== previousView.spots[spot].isLit) {
      say(`The light's moved. You're in the ${FLOOR_WORDS[kindOfSpot(view.spots[spot])]} now.`, RANKS.small);
    }
  }

  // The things the rules think worth telling.
  function announceEvent(event) {
    const isMine = event.seat === view.you && !isWatching();
    let who = "You";
    if (event.seat !== view.you) {
      who = view.seats[event.seat].name;
    } else if (!isMine) {
      who = "The bot in your seat";
    }
    if (event.kind === "mixed" && isMine) {
      player.play("mixed");
      say(`You mixed your motes, so the old ones are gone. You've got ${MOTES_PER_KNIGHT} ${KIND_WORDS[me().carried.kind]} ones now.`);
    } else if (event.kind === "faded" && isMine) {
      player.play("mixed");
      say("Your motes faded away. You'll have to gather some fresh ones.");
    } else if (event.kind === "lit") {
      player.play("lit");
      // The view already counts the next round, even while the room turns.
      const result = view.results[view.round - 1];
      say(`${who} lit side ${view.round}! That's ${result.base} points.`);
    } else if (event.kind === "detour") {
      say("That's the way! The orb's coming down from the ceiling.");
    } else if (event.kind === "turned") {
      say("That wasn't the orb's wall. The room's turning, but it costs you 200 points.");
    } else if (event.kind === "late") {
      player.play("late");
      say("Out of time! The room turns without you, and that side scores nothing.");
    }
  }

  function announceEnd() {
    const result = view.results[SIDE_COUNT];
    if (result.outcome === "won") {
      player.play("won");
      say(`Both Centurions are down! ${result.base} points.`);
    } else if (result.base === 0) {
      player.play("late");
      say("Out of time! The Centurions got away.");
    } else {
      player.play("late");
      say(`Out of time! You still get ${result.base} points for your hits.`);
    }
  }

  // The room has stopped turning: now you can see where the orb went.
  function land() {
    message = noMessage();
    if (view.phase === "echoes") {
      say("That's all six sides. Here come two Centurion Echoes!");
    }
    callRoom((madeRoom) => {
      madeRoom.lookAt(facing);
    });
  }

  /* Drawing. */

  function draw() {
    if (view === null || isDestroyed) {
      return;
    }
    const isTurningNow = isTurning();
    if (wasTurning && !isTurningNow && isPlaying()) {
      land();
    }
    wasTurning = isTurningNow;
    announceTime();
    showPart();
    drawBar();
    if (shownPart === "board") {
      drawBoard();
    } else if (shownPart === "rest") {
      drawRest();
    }
    drawTeam();
    drawWords();
    drawArrow();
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
    const hadFocus = panelElement.contains(document.activeElement) || document.activeElement === document.body;
    // The table keeps the board's height, so that the page doesn't jump.
    if (shownPart === "board") {
      panelElement.style.minHeight = `${panelElement.offsetHeight}px`;
      fightEndedAt = performance.now();
    }
    shownPart = part;
    root.setAttribute("data-shown", part);
    for (const partElement of panelElement.children) {
      partElement.hidden = partElement.dataset.part !== part;
    }
    // On a small screen, starting brings the whole table into view.
    if (part === "board" && root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
    if (!hadFocus) {
      return;
    }
    const targets = { start: '[data-act="go"]', board: ".hx-foe", rest: "[data-rest-title]" };
    find(targets[part]).focus({ preventScroll: true });
    if (part === "rest") {
      // A moment later, so that a last tap on a key doesn't press it.
      doneTimer = window.setTimeout(() => {
        if (document.activeElement === find("[data-rest-title]")) {
          find('[data-act="done"]').focus({ preventScroll: true });
        }
      }, SETTLE_MILLISECONDS);
    }
  }

  function drawBar() {
    let title = `Side ${view.round + 1} of ${SIDE_COUNT}`;
    if (view.round >= SIDE_COUNT) {
      title = "Centurions";
    }
    setText(find("[data-round]"), title);
    drawFaces();
    const timerBox = find("[data-timer-box]");
    timerBox.hidden = !isPlaying();
    if (!isPlaying()) {
      return;
    }
    // While the room turns to a new side, its clock hasn't started yet.
    let longest = SIDE_MILLISECONDS;
    if (view.phase === "echoes") {
      longest = ECHOES_MILLISECONDS;
    }
    const left = Math.min(longest, view.endsAt - nowTime());
    setText(find("[data-timer]"), clockText(left));
    const second = Math.ceil(left / 1000);
    timerBox.classList.toggle("is-low", second <= LOW_SECONDS);
    if (second <= LOW_SECONDS && second > 0 && second !== lastTickSecond) {
      lastTickSecond = second;
      player.play("tick");
    }
  }

  // Six small faces of the cube: lit, missed, or still to come.
  function drawFaces() {
    const facesElement = find("[data-faces]");
    let litCount = 0;
    const html = view.results.slice(0, SIDE_COUNT).map((result, side) => {
      let picture = "face";
      if (result !== null && result.outcome === "won") {
        picture = "face-lit";
        litCount += 1;
      } else if (result !== null) {
        picture = "face-missed";
      }
      let className = "hx-face";
      if (side === view.round) {
        className += " is-now";
      }
      return pictureHtml(picture, className);
    }).join("");
    setHtml(facesElement, html);
    setAttribute(facesElement, "aria-label", `${litCount} of ${SIDE_COUNT} sides lit`);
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
      // Not twice, when the line above already says it.
      if (text !== WATCHING_TEXT) {
        hint = WATCHING_TEXT;
      }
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
    fitWords();
  }

  // The box with the words keeps its height, so that the buttons under it never move.
  // Words that don't fit get smaller letters.
  function fitWords() {
    const key = `${statusElement.textContent}|${hintElement.textContent}|${saysElement.clientWidth}`;
    if (key === fittedWords) {
      return;
    }
    fittedWords = key;
    saysElement.classList.remove("is-long");
    if (saysElement.scrollHeight > saysElement.clientHeight) {
      saysElement.classList.add("is-long");
    }
  }

  // What the status line says when nothing has just happened.
  function quietText() {
    if (view.phase === "intro") {
      return "Ready when you are.";
    }
    if (view.phase === "done") {
      return "That's the lot!";
    }
    if (isTurning()) {
      return "The whole room's turning!";
    }
    if (view.phase === "echoes") {
      return "Take both Centurions down.";
    }
    if (view.primed !== null) {
      if (!isUsefulWall(wallOf(view.primed.wall))) {
        return `The ${view.primed.wall} wall's cleansed, but that's not the orb's. Turning now costs 200 points.`;
      }
      return `The ${view.primed.wall} wall's cleansed.`;
    }
    if (view.orb === "ceiling") {
      return "The orb's on the ceiling, out of reach.";
    }
    const kind = wallOf(view.orb).pillar;
    return `The orb's on ${orbPlaceText()}. ${SMOKE_WORDS[kind]}: it needs ${KIND_WORDS[kind]} Motes.`;
  }

  // The line of advice for the view's hint code.
  function hintText() {
    const wanted = wantedKind();
    const word = KIND_WORDS[wanted];
    if (view.hint === "sniper" && view.orb === "ceiling" && me().carried === null) {
      return `Any wall will bring it down. Start with ${word} Motes.`;
    }
    if (view.hint === "turning" && view.phase === "echoes") {
      return "Something's coming. Get ready!";
    }
    if (view.hint === "middle" && !isUsefulWall(wallOf(view.primed.wall))) {
      return "No going back now, so press the middle.";
    }
    if (view.hint === "motes" && !hasCleanHeap(wanted)) {
      return "Both kinds are lying there, and taking them mixes your motes. Try another Knight.";
    }
    const lines = {
      start: "Find the orb once the clock starts.",
      turning: "Watch where the orb ends up.",
      sniper: "Shoot a Hobgoblin and a Knight Echo comes out.",
      light: "Shoot the Knight from the light for Light Motes.",
      shadow: "Shoot the Knight from the shadow for Dark Motes.",
      knight: "You're in the right place. Shoot that Knight!",
      motes: `Go and pick up the ${word} Motes before they fade.`,
      cleanse: `Take your motes to ${orbPlaceText()}.`,
      ceiling: "Any wall that wants your motes will do.",
      middle: "It lifts you up, and the whole room turns.",
      dodge: "Press any place without a ring round it.",
      echoes: "Shoot them both. Hold the button to keep firing.",
    };
    if (view.hint === null || !Object.hasOwn(lines, view.hint)) {
      return "";
    }
    return lines[view.hint];
  }

  // Whether motes of one kind lie on the floor without the other kind among them.
  function hasCleanHeap(kind) {
    return view.spots.some((spot) => {
      return isCleanHeap(spot, kind);
    });
  }

  function isCleanHeap(spot, kind) {
    return spot.motes.length > 0 && spot.motes.every((mote) => {
      return mote === kind;
    });
  }

  function isHinted(code) {
    return hasHints && !isWatching() && view.hint === code && !isTurning();
  }

  function drawBoard() {
    const isTurningNow = isTurning();
    mapElement.classList.toggle("is-turning", isTurningNow);
    root.classList.toggle("is-watching", isWatching());
    root.classList.toggle("is-echoes", view.phase === "echoes");
    find("[data-turning]").hidden = !isTurningNow;
    drawMotes();
    view.walls.forEach((wall, index) => {
      drawWall(wallButtons[index], wall, isTurningNow);
    });
    drawCeiling(isTurningNow);
    view.spots.forEach((spot) => {
      drawSpot(spotButtons[spot.spot], spot);
    });
    drawMiddle();
    foeButtons.forEach((button, index) => {
      if (view.phase === "echoes") {
        drawEcho(button, index);
      } else {
        drawFoe(button, index);
      }
    });
    const lightClock = find("[data-light-clock]");
    lightClock.hidden = view.nextLightAt === null || isTurningNow;
    if (view.nextLightAt !== null) {
      setText(lightClock, `Light moves in\u00a0${Math.max(0, Math.ceil((view.nextLightAt - nowTime()) / 1000))}\u00a0s`);
    }
  }

  // Your motes as five triangles, with the time they have left running round them.
  function drawMotes() {
    const carried = me().carried;
    let count = 0;
    let picture = "mote-none";
    let text = `No motes yet. You need ${view.motesNeeded}.`;
    if (isWatching()) {
      text = "The bot has no motes yet";
    }
    // The row stays at the Centurions, so that the buttons under it don't move.
    if (view.phase === "echoes") {
      text = "No motes needed now";
    }
    let share = 0;
    let hook = "";
    if (carried !== null) {
      count = carried.count;
      picture = MOTE_PICTURES[carried.kind];
      const left = Math.max(0, carried.until - nowTime());
      share = Math.min(1, left / MOTE_MILLISECONDS);
      text = `${count} ${KIND_WORDS[carried.kind]} Motes, ${Math.ceil(left / 1000)} s left`;
      if (isWatching()) {
        text = `The bot has ${count} ${KIND_WORDS[carried.kind]} Motes`;
      }
      hook = `${carried.kind}${count}`;
      motesElement.classList.toggle("is-low", left < LOW_SECONDS * 1000);
    }
    let row = "";
    let shapeCount = view.motesNeeded;
    if (view.phase === "echoes") {
      shapeCount = 0;
    }
    for (let index = 0; index < shapeCount; index += 1) {
      if (index < count) {
        row += pictureHtml(picture);
      } else {
        row += pictureHtml("mote-none");
      }
    }
    setHtml(find(".hx-motes-row"), row);
    setText(find(".hx-motes-text"), text);
    motesElement.style.setProperty("--hx-share", share.toFixed(3));
    setAttribute(motesElement, "data-motes", hook);
  }

  function drawWall(button, wall, isTurningNow) {
    const name = capitalised(wall.wall);
    let picture = "disc";
    if (wall.isLit) {
      picture = "disc-lit";
    }
    let state = "Quiet";
    let label = `${name} wall`;
    if (wall.isLit) {
      state = "Lit";
      label = `${name} wall, lit`;
    }
    const hasOrb = wall.hasOrb && !isTurningNow;
    // Only a wall that helps invites you: the orb's, or any that fits when it's overhead.
    const isReady = wall.canCleanse && isUsefulWall(wall) && !isTurningNow && !isWatching();
    if (wall.pillar !== null && !isTurningNow) {
      picture = SMOKE_PICTURES[wall.pillar];
      state = SMOKE_WORDS[wall.pillar].split(" ")[0];
      label += `. ${SMOKE_WORDS[wall.pillar]}, it needs ${KIND_WORDS[wall.pillar]} Motes`;
      if (hasOrb) {
        label += ". The orb is here";
      }
      if (wall.isPrimed) {
        state = "Cleansed";
        label = `${name} wall, cleansed`;
      } else if (isReady) {
        state = "Cleanse!";
        label = `Cleanse the ${wall.wall} wall${label.slice(`${name} wall`.length)}`;
      } else if (wall.canCleanse) {
        label += ". The orb isn't here";
      }
    }
    setHtml(button.querySelector(".hx-wall-art"), pictureHtml(picture));
    setText(button.querySelector(".hx-wall-state"), state);
    button.querySelector(".hx-orb-tag").hidden = !hasOrb;
    setButton(button, label, !isWatching());
    button.classList.toggle("has-orb", hasOrb);
    button.classList.toggle("is-ready", isReady);
    button.classList.toggle("is-primed", wall.isPrimed);
    button.classList.toggle("is-hinted", (hasOrb && isHinted("cleanse")) || (isReady && isHinted("ceiling")));
  }

  function drawCeiling(isTurningNow) {
    const hasOrb = view.orb === "ceiling" && !isTurningNow;
    let label = "Look at the ceiling";
    if (hasOrb) {
      label = "Look at the ceiling. The orb is up there";
    }
    setAttribute(ceilingButton, "aria-label", label);
    ceilingButton.classList.toggle("has-orb", hasOrb);
    ceilingButton.querySelector(".hx-orb-tag").hidden = !hasOrb;
  }

  // The names of the others who stand on a place (null is the middle).
  function othersOn(place) {
    return view.seats.filter((seat) => {
      return !seat.isYou && seat.spot === place;
    }).map((seat) => {
      return seat.name;
    });
  }

  function drawSpot(button, spot) {
    const name = capitalised(SPOT_NAMES[spot.spot]);
    const kind = kindOfSpot(spot);
    const isYours = me().spot === spot.spot;
    const others = othersOn(spot.spot);
    let label = `Go to the ${SPOT_NAMES[spot.spot]}, in the ${FLOOR_WORDS[kind]}`;
    if (isYours) {
      label = `${name}, in the ${FLOOR_WORDS[kind]}. ${yourPlaceText()}`;
    }
    let art = "";
    if (spot.foe !== null) {
      art += pictureHtml(spot.foe.kind);
      label += `. A ${FOE_NAMES[spot.foe.kind]} is here`;
    }
    let note = "";
    if (others.length > 0) {
      note = others[0];
      label += `. ${others.join(" and ")} here`;
    }
    if (isYours) {
      note = yourTag();
    }
    if (spot.motes.length > 0) {
      const kinds = ["L", "D"].filter((moteKind) => {
        return spot.motes.includes(moteKind);
      });
      art += kinds.map((moteKind) => {
        return pictureHtml(MOTE_PICTURES[moteKind]);
      }).join("");
      const words = kinds.map((moteKind) => {
        return KIND_WORDS[moteKind];
      });
      note = `${words[0]} Motes`;
      label += `. ${words.join(" and ")} Motes to pick up`;
      if (kinds.length > 1) {
        note = "Both kinds";
        label += ". Taking them mixes your motes";
      }
    }
    if (view.echoes !== null) {
      for (const echo of view.echoes) {
        if (echo.spot === spot.spot && echo.hits > 0) {
          art += pictureHtml("centurion");
        }
      }
    }
    if (spot.isAimedAt) {
      note = "Blast!";
      label += ". A blast is coming here";
    }
    let word = "Shadow";
    if (spot.isLit) {
      word = "Light";
    }
    // At the Centurions the whole room burns blue and the light no longer matters.
    if (view.phase === "echoes") {
      word = "";
      label = label.replace(/, in the (light|shadow)/, "");
    }
    setHtml(button.querySelector(".hx-spot-art"), art);
    setText(button.querySelector(".hx-spot-word"), word);
    setNote(button, note);
    setButton(button, label, !isWatching());
    button.classList.toggle("is-lit", spot.isLit && view.phase === "side");
    button.classList.toggle("is-yours", isYours);
    button.classList.toggle("is-aimed", spot.isAimedAt);
    const wanted = wantedKind();
    const isWantedHeap = isHinted("motes") && isCleanHeap(spot, wanted);
    // Not a place where the wrong motes lie: going there would mix yours.
    const isSafe = spot.motes.every((mote) => {
      return mote === wanted;
    });
    const isWantedFloor = isSafe && ((isHinted("light") && spot.isLit) || (isHinted("shadow") && !spot.isLit));
    button.classList.toggle("is-hinted", isWantedHeap || isWantedFloor);
  }

  // Who stands on your place: you, or the bot that has your seat.
  function yourTag() {
    if (isWatching()) {
      return "Bot";
    }
    return "You";
  }
  function yourPlaceText() {
    if (isWatching()) {
      return "The bot in your seat is here";
    }
    return "You're here";
  }

  function drawMiddle() {
    const isYours = me().spot === null;
    const isReady = view.primed !== null && !isTurning();
    const others = othersOn(null);
    let word = "Middle";
    let label = "Go to the middle plate";
    let note = "";
    if (others.length > 0) {
      note = others[0];
    }
    if (isYours) {
      note = yourTag();
      label = `The middle plate. ${yourPlaceText()}`;
    }
    // Cleansing puts you back on the plate, so a tag there would hide that it wants a press.
    if (isReady) {
      word = "Turn!";
      note = "";
      label = `Turn the room. The ${view.primed.wall} wall's cleansed`;
      if (!isUsefulWall(wallOf(view.primed.wall))) {
        label += ", but it isn't the orb's";
      }
    }
    if (view.middleBlastAt !== null) {
      note = "Blast!";
      label += ". A blast is coming here";
    }
    setText(middleButton.querySelector(".hx-middle-word"), word);
    setNote(middleButton, note);
    setButton(middleButton, label, !isWatching());
    middleButton.classList.toggle("is-ready", isReady);
    middleButton.classList.toggle("is-yours", isYours && !isReady);
    middleButton.classList.toggle("is-aimed", view.middleBlastAt !== null);
    middleButton.classList.toggle("is-hinted", isHinted("middle"));
  }

  // The button for a Hobgoblin or a Knight Echo.
  function drawFoe(button, index) {
    const spot = spotOfFoe(view, index);
    let art = "";
    let name = "Nobody yet";
    let where = "One's on its way";
    let hits = "";
    let label = "Nobody to shoot here yet";
    if (spot !== null) {
      art = pictureHtml(spot.foe.kind);
      name = FOE_NAMES[spot.foe.kind];
      where = capitalised(SPOT_NAMES[spot.spot]);
      label = `Shoot the ${name}, ${foePlaceText(spot)}`;
      if (spot.foe.kind === "knight") {
        hits = hitsHtml(spot.foe.hits, KNIGHT_HITS);
        label += `, ${hitsText(spot.foe.hits)} left`;
      }
    }
    drawFoeWords(button, { art, name, where, hits, label, isUp: spot !== null });
    const isKnight = spot !== null && spot.foe.kind === "knight";
    button.classList.toggle("is-hinted", (isKnight && isHinted("knight")) || (spot !== null && !isKnight && isHinted("sniper")));
  }

  // The button for a Centurion Echo.
  function drawEcho(button, index) {
    const echo = view.echoes[index];
    const isUp = echo.hits > 0;
    let where = "Down";
    let label = `Centurion ${index + 1}, down`;
    if (isUp) {
      where = `${hitsText(echo.hits)} left`;
      label = `Shoot Centurion ${index + 1}, ${SPOT_NAMES[echo.spot]}, ${where}`;
    }
    const share = Math.round((echo.hits / echo.mostHits) * 100);
    const hits = `<span class="hx-health"><span style="width:${share}%"></span></span>`;
    drawFoeWords(button, { art: pictureHtml("centurion"), name: `Centurion ${index + 1}`, where, hits, label, isUp });
    button.classList.toggle("is-hinted", isUp && isHinted("echoes"));
  }

  function drawFoeWords(button, { art, name, where, hits, label, isUp }) {
    setHtml(button.querySelector(".hx-foe-art"), art);
    setText(button.querySelector(".hx-foe-name"), name);
    setText(button.querySelector(".hx-foe-where"), where);
    setHtml(button.querySelector(".hx-foe-hits"), hits);
    setButton(button, label, isUp && !isTurning() && !isWatching());
    button.classList.toggle("is-gone", !isUp);
  }

  function hitsText(count) {
    if (count === 1) {
      return "1 hit";
    }
    return `${count} hits`;
  }

  // One small block for each hit a Knight still takes.
  function hitsHtml(left, most) {
    let html = "";
    for (let index = 0; index < most; index += 1) {
      if (index < left) {
        html += '<span class="hx-hit is-left"></span>';
      } else {
        html += '<span class="hx-hit"></span>';
      }
    }
    return html;
  }

  // The card at the end.
  function drawRest() {
    let title = "The Centurions got away";
    let text = "You'll get them next time. You keep everything you scored.";
    if (view.isWon) {
      title = "Both Centurions are down";
      text = "The cube's quiet again. Lovely work, Guardian!";
    }
    setText(find("[data-rest-title]"), title);
    setText(find("[data-rest-text]"), text);
    let litCount = 0;
    let slips = 0;
    let points = 0;
    view.results.forEach((result, round) => {
      slips += result.slips;
      points += result.base;
      if (round < SIDE_COUNT && result.outcome === "won") {
        litCount += 1;
      }
    });
    const last = view.results[SIDE_COUNT];
    setHtml(find("[data-rest-tally]"), `<li><span>Sides lit</span><b>${litCount} of ${SIDE_COUNT}</b></li><li><span>Hits on the Centurions</span><b>${last.hits} of ${last.mostHits}</b></li><li><span>Slip-ups</span><b>${slips}</b></li><li><span>Points before the speed bonus</span><b>${points.toLocaleString("en-GB")}</b></li>`);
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
        who = "Your bot";
        className = "is-you";
      } else if (seat.isYou) {
        who += " (you)";
        className = "is-you";
      } else if (!seat.isHuman) {
        who += " (bot)";
      }
      let doing = "In the middle";
      if (seat.spot !== null) {
        doing = capitalised(SPOT_NAMES[seat.spot]);
      }
      let motes = "No motes";
      if (seat.carried !== null) {
        motes = `${pictureHtml(MOTE_PICTURES[seat.carried.kind])}${seat.carried.count} ${KIND_WORDS[seat.carried.kind]}`;
      }
      return `<li class="${className}"><b>${who}</b><span>${doing}</span><span class="hx-team-motes">${motes}</span></li>`;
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
    // Turning has to be known before anything is said, so that landing comes after it.
    if (previousView !== null && view.sides.floor !== previousView.sides.floor && isTurning()) {
      wasTurning = true;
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
      console.info("[hexahedron] playing without the 3D room", error);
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
    // A weak device can take the graphics away for good. The panel plays on without them.
    if (room !== null && !room.isWebGl()) {
      dropRoom();
      drawArrow();
    }
  }
  // Takes a tap in the room as a press of the same control in the panel.
  function onRoomPress(target) {
    if (view === null || (drag !== null && drag.isMoved)) {
      return;
    }
    if (target.k === "cleanse") {
      pressWall(target.w);
    } else {
      perform(target);
    }
  }
  async function openRoom() {
    try {
      const sceneModule = await import("./hexahedron-scene.js");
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
      drawArrow();
    } catch (error) {
      dropRoom(error);
    }
  }

  /* Looking round. */

  function lookAt(place) {
    facing = place;
    callRoom((madeRoom) => {
      madeRoom.lookAt(place);
    });
    drawArrow();
  }

  // Looks a quarter turn to the right (1) or to the left (-1).
  function lookBy(steps) {
    if (room === null || isTurning()) {
      return;
    }
    if (facing === "ceiling") {
      lookAt("front");
      return;
    }
    facing = WALLS[(WALLS.indexOf(facing) + steps + WALLS.length) % WALLS.length];
    callRoom((madeRoom) => {
      madeRoom.lookBy(steps);
    });
    drawArrow();
  }

  // The arrow at the edge of the picture that points to the orb while it's out of sight.
  function drawArrow() {
    const isAway = view !== null && view.phase === "side" && !isTurning() && view.orb !== facing;
    const isShown = isAway && room !== null;
    arrowButton.hidden = !isShown;
    if (!isShown) {
      return;
    }
    let direction = "up";
    let text = "Orb above you";
    if (view.orb !== "ceiling") {
      const steps = (WALLS.indexOf(view.orb) - WALLS.indexOf(facing) + WALLS.length) % WALLS.length;
      direction = ["down", "right", "down", "left"][steps];
      text = "Orb";
      if (facing === "ceiling") {
        direction = "down";
        text = "Orb below";
      } else if (steps === 2) {
        text = "Orb behind you";
      }
    }
    setAttribute(arrowButton, "data-direction", direction);
    setAttribute(arrowButton, "aria-label", `Look at the orb, on ${orbPlaceText()}`);
    setText(find("[data-arrow-text]"), text);
  }

  // Dragging over the picture looks round. The room follows the finger by itself; when it
  // lets go, this works out the wall it settles on, so that the arrow and the room agree.
  // Pulling down looks at the ceiling and pulling up comes back (with a mouse or a pen: a
  // finger scrolls the page that way).
  let drag = null;
  function onRoomPointerDown(event) {
    if (event.isPrimary) {
      drag = { x: event.clientX, y: event.clientY, isMoved: false };
    }
  }
  function onRoomPointerMove(event) {
    if (drag !== null && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_START_PIXELS) {
      drag.isMoved = true;
    }
  }
  function onRoomPointerUp(event) {
    if (drag === null) {
      return;
    }
    const { x, y, isMoved } = drag;
    drag = null;
    if (!isMoved || isTurning()) {
      return;
    }
    const across = event.clientX - x;
    const down = event.clientY - y;
    if (Math.abs(across) >= Math.abs(down)) {
      const pull = -across / QUARTER_TURN_PIXELS;
      const steps = Math.round(pull + Math.sign(pull) * SHORT_PULL);
      const start = Math.max(0, WALLS.indexOf(facing));
      lookAt(WALLS[(((start + steps) % WALLS.length) + WALLS.length) % WALLS.length]);
    } else if (down > DRAG_UP_PIXELS) {
      lookAt("ceiling");
    } else if (facing === "ceiling" && down < -DRAG_UP_PIXELS) {
      lookAt("front");
    } else {
      // The room may have gone round a little with a slanted pull: back to where it was.
      lookAt(facing);
    }
  }
  roomViewElement.addEventListener("pointerdown", onRoomPointerDown, true);
  roomViewElement.addEventListener("pointermove", onRoomPointerMove, true);
  roomViewElement.addEventListener("pointerup", onRoomPointerUp);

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
    const act = button.dataset.act;
    if (act === "done") {
      done();
    } else if (act === "go" || act === "middle") {
      perform({ k: act });
    } else if (act === "walk") {
      perform({ k: "walk", p: Number(button.dataset.place) });
    } else if (act === "cleanse") {
      pressWall(WALLS.indexOf(button.dataset.wall));
    } else if (act === "look" && button === ceilingButton) {
      pressCeiling();
    } else if (act === "look" && view.orb !== null) {
      lookAt(view.orb);
    } else if (act === "shoot" && event.detail === 0) {
      // A finger or a mouse already shot on the way down.
      perform({ k: "shoot", n: Number(button.dataset.n) });
    }
  }

  // Drops the last quick taps meant for a Centurion, whatever they land on now.
  function dropStrayTap(event) {
    if (event.detail > 0 && performance.now() - fightEndedAt < SETTLE_MILLISECONDS) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  // Shoots once, and at the Centurions keeps shooting until the button or key is let go.
  function startShooting(index) {
    heldShot = index;
    perform({ k: "shoot", n: index });
  }

  function onPointerDown(event) {
    const button = event.target.closest(".hx-foe");
    if (button === null || view === null || event.button !== 0) {
      return;
    }
    startShooting(Number(button.dataset.n));
  }
  function stopShooting() {
    heldShot = null;
  }
  function onPointerCancel() {
    heldShot = null;
    drag = null;
  }
  function onContextMenu(event) {
    if (event.target.closest(".hx-foe, .hx-spot, .hx-room") !== null) {
      event.preventDefault();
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
    if ((event.key === " " || event.key === "Enter") && performance.now() - fightEndedAt < SETTLE_MILLISECONDS) {
      event.preventDefault();
      return;
    }
    if (event.repeat || !isPlaying()) {
      return;
    }
    if (onLookKey(event)) {
      event.preventDefault();
      return;
    }
    const key = event.key.toUpperCase();
    if (PLACE_KEYS.includes(key)) {
      perform({ k: "walk", p: PLACE_KEYS.indexOf(key) });
    } else if (key === "0") {
      perform({ k: "middle" });
    } else if (SHOOT_KEYS.includes(key)) {
      startShooting(SHOOT_KEYS.indexOf(key));
    } else if (WALL_KEYS.includes(key)) {
      pressWall(WALL_KEYS.indexOf(key));
    }
  }

  // The arrow keys look round. Without the room there is nothing to look at, and the page
  // scrolls as usual. Returns whether the key was one of them.
  function onLookKey(event) {
    if (room === null) {
      return false;
    }
    if (event.key === "ArrowLeft") {
      lookBy(-1);
    } else if (event.key === "ArrowRight") {
      lookBy(1);
    } else if (event.key === "ArrowUp") {
      lookAt("ceiling");
    } else if (event.key === "ArrowDown") {
      lookAt("front");
    } else {
      return false;
    }
    return true;
  }

  function onKeyUp(event) {
    if (SHOOT_KEYS.includes(event.key.toUpperCase())) {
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
  window.addEventListener("pointerup", stopShooting);
  window.addEventListener("pointercancel", onPointerCancel);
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
      window.removeEventListener("pointercancel", onPointerCancel);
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
      root.remove();
    },
  };
}
