// Iatros's play screen. It draws only from the "view" that viewFor() in js/games/iatros-view.js
// gives for one player. The panel of real buttons plays the whole game: three areas, a row for
// Chronons, the count of four, and one big row for the job at hand. A 3D room
// (js/play/iatros-scene.js) goes beside it when there is one: only a second way to press the same
// things, and a missing or broken room just leaves the panel.
//
// Where views come from:
// - Alone, or as a party's host: viewFor(session.state, seat, session.elapsed()) every 200 ms and
//   after every change. The same loop asks autoAction() whether time has moved the game on.
// - As a party's guest: run.coop.onView() delivers views, and moves go to run.coop.sendIntent()
//   without a time or a seat (the host stamps them).
//
// THE BEAT. A shot at a cube and a jump are judged by the moment of the press: the time the browser
// put on the event, not the moment this code heard of it. Alone that goes into the move's `t`, up to
// BEAT_SKEW_MILLISECONDS before the log time. In a party it goes into `b`, counted from the first
// beat. The count itself runs in iatros-pulse.js, which nothing here can hold up.
//
// Files: iatros-pulse.js (the count), iatros-lag.js (the lag test and what is remembered),
// iatros-jobs.js (which buttons the job needs) and iatros-words.js (everything that is said).
//
// Test hooks: data-act, data-n, data-area, data-lane, data-room, data-status, data-hint, data-timer,
// and data-beat with the number of the count that shows now.

import { hydrateIcons, isInSight } from "../ui.js";
import { releasePictures, showPictures } from "../image-blob.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { autoAction, BEAT_SKEW_MILLISECONDS, beatTime, gradeOf, isFour, JUMP_WINDOW_MILLISECONDS, nearestBeat, nearestFour, SHOT_WINDOW_MILLISECONDS, viewFor } from "../games/iatros.js";
import { jobsFor, minotaurHere } from "./iatros-jobs.js";
import { isClickWanted, isStillWanted, lagText, mountCountSwitches, mountLagCard, readCountSettings, saveCountSettings } from "./iatros-lag.js";
import { countHtml, createPulse } from "./iatros-pulse.js";
import { AREA_WORDS, areaText, COLOUR_WORDS, countText, eventText, GRADE_WORDS, hintText, roundText } from "./iatros-words.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const SOUND_FOLDER = "/sounds/iatros";
const SOUND_LEVELS = {
  shot: 0.25,
  take: 0.55,
  poured: 0.6,
  crystal: 0.6,
  buff: 0.6,
  formed: 0.6,
  jump: 0.3,
  cube: 0.7,
  wrong: 0.6,
  alarm: 0.65,
  slam: 0.6,
  tick: 0.4,
  lost: 0.7,
  closed: 0.65,
  won: 0.8,
  refused: 0.4,
};
// The sound of each event. Those left out make none of their own.
const EVENT_SOUNDS = {
  poured: "poured",
  started: "crystal",
  buff: "buff",
  formed: "formed",
  tooEarly: "wrong",
  tooLate: "wrong",
  missing: "wrong",
  fell: "wrong",
  stung: "wrong",
  swarm: "take",
  cube: "cube",
  neomutation: "alarm",
  slam: "slam",
  down: "won",
};

const TICK_MILLISECONDS = 200;
// How often a waiting press, a held button and the number of the beat are looked at.
const PUMP_MILLISECONDS = 25;
const MESSAGE_MILLISECONDS = 4500;
// Text that is said twice in a row is taken away for this long, so that it is noticed again.
const BLANK_MILLISECONDS = 120;
const BLANK_TEXT = "\u00a0";
const RANKS = { small: 0, news: 1, danger: 2 };
const LOW_SAND_SECONDS = 15;
const TICKING_SECONDS = 10;
// Quick taps at the end of the game must not land on the button that takes their place.
const CALM_MILLISECONDS = 700;
// A plain press this long before your hands are free is kept; an earlier one is refused.
const EARLY_PRESS_MILLISECONDS = 1300;
// The log gets its own time a moment after the move was stamped, so not all of the room the rules
// leave for a stamp is used.
const STAMP_MARGIN_MILLISECONDS = 8;
// An event's own time older than this can't be true.
const OLDEST_STAMP_MILLISECONDS = 1000;
// A held button repeats a plain shot this often, and a guest leaves some more for the way.
const REPEAT_MILLISECONDS = 250;
const GUEST_MARGIN_MILLISECONDS = 60;
// A white cube that is still held after a sting is taken again after this long.
const HOLD_AGAIN_MILLISECONDS = 500;
const GRADE_MILLISECONDS = 900;
// So many presses in a row on the same side of the beat, by at least this much, earn advice.
const ONE_SIDED_PRESSES = 8;
const ONE_SIDED_MILLISECONDS = 60;
// How fast a guest's clock may slide, in milliseconds a second, while a count runs.
const GUEST_SLIDE = 20;
const HELD_ACTS = ["minotaur", "imps", "fire"];
const BEAT_ACTS = ["cube", "jump"];
const PIP_WORDS = { won: "won", lost: "lost" };

/* The start page. */

export function rulesHtml() {
  return rulesSectionsHtml([
    {
      points: [
        "Shoot Minotaurs, grab their Chronons and jump through the ring to fill the hourglass.",
        "Shoot the crystal and the count starts: one, two, three, <strong>FOUR</strong>.",
        "Step on the glowing plate, then shoot the cubes right on four. Platforms pop up.",
        "Jump up on the beat and hold the white cube. Do that three times and Iatros is open.",
      ],
    },
    {
      title: "Good to know",
      points: [
        "Miss the four and you'll lose sand. If the glass runs out, you've got 12 seconds to pour some in.",
        "Shoot the Imps before you hold the cube.",
        "Once he's open, follow Iatros about and step back when he lifts a foot.",
        "Got wireless headphones? Do the quick lag test first.",
        "No sound? No problem. You can see the count, and most phones can buzz it too.",
      ],
    },
    {
      title: "With friends",
      points: ["Up to four of you take turns building, climbing and running. Bots do the rest."],
    },
    {
      title: "Keys",
      points: [
        "<kbd>Space</kbd> does the job at hand. <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> run to an area.",
        "<kbd>&larr;</kbd> <kbd>&uarr;</kbd> <kbd>&rarr;</kbd> jump, <kbd>&darr;</kbd> steps back, <kbd>F</kbd> holds the cube.",
        "<kbd>M</kbd> shoots a Minotaur, <kbd>C</kbd> picks Chronons up, <kbd>R</kbd> jumps through the ring.",
      ],
    },
  ]);
}

// The sound, the count and the lag test under the start panel.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "it-intro";
  element.appendChild(holder);
  const toggle = createSoundToggle({ hasVolume: true });
  holder.appendChild(toggle.element);
  const switches = mountCountSwitches(holder);
  const lagCard = mountLagCard(holder);
  const stopFollowingSettings = onSettingsChange(() => {
    switches.show();
  });
  return {
    destroy() {
      stopFollowingSettings();
      lagCard.destroy();
      switches.destroy();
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

// The look back on the score page: how it ended, and a row per round.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finalView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  const rows = view.results.map((result, round) => {
    if (result === null) {
      return `<tr><td>Round ${round + 1}</td><td>Not played</td><td class="num"></td><td class="num"></td><td class="num"></td><td class="num"></td><td class="num">0</td></tr>`;
    }
    let outcome = "Held all three cubes";
    if (result.outcome === "lost") {
      outcome = `Lost, with ${countText(result.cubes, "cube")} held`;
    }
    return `<tr><td>Round ${round + 1}</td><td>${outcome}</td><td class="num">${result.beat}</td><td class="num">${result.climb}</td><td class="num">${result.sand}</td><td class="num">${result.damage}</td><td class="num">${result.base}</td></tr>`;
  }).join("");
  let heading = "How your rounds went";
  if (isShared) {
    heading = "How the rounds went";
  }
  const left = Math.ceil((view.health.left / view.health.whole) * 100);
  let ending = `Iatros got away with ${left}% of his health.`;
  if (view.isBossDown) {
    ending = "Iatros is down. The rhythm's all yours, Guardian!";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <p>${ending}</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Every round"><table class="data-table play-table">
          <thead><tr><th>Round</th><th>What happened</th><th class="num">Beat</th><th class="num">Climbs</th><th class="num">Sand</th><th class="num">Damage</th><th class="num">Base points</th></tr></thead>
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

/* The screen's HTML. */

const ARROWS = [
  "M15 5 L7 12 L15 19 M8 12 H20",
  "M5 13 L12 5 L19 13 M12 6 V20",
  "M9 5 L17 12 L9 19 M16 12 H4",
];

function areaHtml(area) {
  return `<button type="button" class="it-area it-area-${area}" data-act="walk" data-area="${area}">
    <span class="it-area-name"><kbd class="it-key" aria-hidden="true">${area + 1}</kbd>${AREA_WORDS[area]}</span>
    <span class="it-chips" data-chips></span>
  </button>`;
}

function handHtml(act, label, key) {
  return `<button type="button" class="it-hand" data-act="${act}"><kbd class="it-key" aria-hidden="true">${key}</kbd><span>${label}</span></button>`;
}

function jobHtml(index) {
  return `<button type="button" class="it-job" data-job="${index}"><span class="it-fill" data-fill hidden></span>
    <svg class="it-arrow" viewBox="0 0 24 24" aria-hidden="true" hidden><path/></svg>
    <b class="it-job-label"></b><span class="it-job-note"></span><kbd class="it-key" aria-hidden="true"></kbd></button>`;
}

function screenHtml() {
  return `
    <div class="it-bar panel">
      <div class="it-round"><b data-round>Round 1 of 3</b><span class="it-pips" data-pips role="img"></span></div>
      <span class="it-ring" data-ring hidden><i class="it-dot" aria-hidden="true"></i><span data-ring-word></span></span>
      <div class="it-glass" data-glass role="img">
        <svg viewBox="0 0 30 40" aria-hidden="true"><path class="it-glass-back" d="M4 3 H26 C26 13 17 16 17 20 C17 24 26 27 26 37 H4 C4 27 13 24 13 20 C13 16 4 13 4 3 Z"/>
          <clipPath id="itSand"><path d="M5.5 4 H24.5 C24 13 16 16 16 20 C16 24 24 27 24.5 36 H5.5 C6 27 14 24 14 20 C14 16 6 13 5.5 4 Z"/></clipPath>
          <g clip-path="url(#itSand)"><rect class="it-sand" data-sand-top x="3" y="4" width="24" height="16"/><rect class="it-sand" data-sand-low x="3" y="20" width="24" height="16"/></g></svg>
        <b data-sand></b>
      </div>
      <span class="it-clock" data-timer-box hidden><span class="it-clock-label" data-timer-label></span> <b data-timer></b></span>
    </div>
    <div class="it-play">
      <div class="it-room" data-room hidden><div class="it-room-view" data-room-view></div><div class="it-lift" data-flash aria-hidden="true"></div></div>
      <div class="it-side">
        <div class="it-says"><p class="it-status" data-status role="status" aria-live="polite"></p><p class="it-hint" data-hint></p><b class="it-wipe" data-wipe hidden></b></div>
        <div class="it-table" data-panel>
          <section class="it-part it-card" data-part="start">
            <img class="it-start-art" data-picture="/images/games/iatros.webp" width="960" height="540" alt="">
            <p class="it-card-text">Iatros keeps time. Shoot, jump and climb to his count of four.</p>
            <button type="button" class="btn btn-primary it-main-button" data-act="go">Start</button>
            <div class="it-setup" data-setup></div>
          </section>
          <div class="it-part it-board" data-part="board" hidden>
            <div class="it-areas" role="group" aria-label="The three areas">${[0, 1, 2].map(areaHtml).join("")}</div>
            <div class="it-hands" role="group" aria-label="Chronons">${handHtml("minotaur", "Shoot a Minotaur", "M")}${handHtml("take", "Pick up", "C")}${handHtml("ring", "Through the ring", "R")}</div>
            <div class="it-beat">${countHtml()}<span class="it-grade" data-grade aria-hidden="true"></span><span class="it-go" data-go></span></div>
            <div class="it-jobs" data-jobs role="group" aria-label="The job at hand"><span class="it-frame" data-flash aria-hidden="true"></span>${[0, 1, 2].map(jobHtml).join("")}</div>
          </div>
          <section class="it-part it-card" data-part="rest" hidden>
            <h3 class="it-card-title" data-rest-title tabindex="-1"></h3>
            <p class="it-card-text" data-rest-text></p>
            <ul class="it-tally" data-rest-tally></ul>
            <button type="button" class="btn btn-primary it-main-button" data-act="done">See your score</button>
            <button type="button" class="btn it-lag-button" data-act="lag" hidden>Lag test</button>
            <div class="it-setup" data-rest-lag hidden></div>
          </section>
        </div>
      </div>
      <div class="it-extras">
        <section class="panel it-team-card" data-team-card hidden><h3>Your team</h3><ul class="it-team" data-team></ul></section>
        <div class="it-tools" data-tools>
          <button type="button" class="btn btn-quiet" role="switch" data-hints-toggle>Hints <span aria-hidden="true"></span></button>
          <button type="button" class="btn btn-quiet" role="switch" data-hold-toggle>Tap once to hold <span aria-hidden="true"></span></button>
        </div>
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
  root.className = "it";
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
  const roomElement = find("[data-room]");
  const roomViewElement = find("[data-room-view]");
  const jobsElement = find("[data-jobs]");
  const jobButtons = findAll("[data-job]");
  const handButtons = findAll(".it-hand");
  const areaButtons = findAll(".it-area");
  const gradeElement = find("[data-grade]");
  const goElement = find("[data-go]");
  const hintsToggle = find("[data-hints-toggle]");
  const holdToggle = find("[data-hold-toggle]");

  /* What the screen remembers. */

  let view = null;
  let previousView = null;
  // performance.now() less the game time. A guest works it out from the views that came quickest.
  let clockOffset = null;
  let quickestOffset = Infinity;
  let slidAt = performance.now();
  let count = readCountSettings();
  let message = noMessage();
  // The status line stays empty until then, while a repeated message is taken away.
  let blankUntil = -Infinity;
  let blankTimer = null;
  // The one early plain press that waits for its turn, or null.
  let waitingMove = null;
  // What a button or the space bar is held for, or null: { act, pointerId }. The number tells one
  // finger from another, and is null for a key.
  let held = null;
  let isHoldingCube = false;
  // The finger that holds the white cube, or null when letting go changes nothing.
  let cubePointer = null;
  // Whether the white cube was asked for. A guest hears the answer a while later, and may have let go by then.
  let isGrabSent = false;
  let heldCubeAt = -Infinity;
  let guestFreeAt = -Infinity;
  let jobs = [];
  let lastPress = { button: null, at: -Infinity };
  // The fingers that came down on the big row, and when the last of them was lifted.
  const rowPointers = new Set();
  let rowReleasedAt = -Infinity;
  let gradeUntil = -Infinity;
  // How far every press was from its beat, in milliseconds.
  const pressErrors = [];
  let shownBeat = "";
  let shownPart = "start";
  let playEndedAt = -Infinity;
  let doneTimer = null;
  let hasWarnedOfSand = false;
  let lastTickSecond = -1;
  let isOverReported = false;
  let isLagOpen = false;
  let isDestroyed = false;
  // The last HTML put into each element, and the last strip on each button.
  const shownHtml = new WeakMap();
  const shownFills = new WeakMap();

  function noMessage() {
    return { text: "", rank: RANKS.small, until: -Infinity };
  }

  /* The clock. */

  // The game time at a moment of performance.now().
  function gameTimeAt(moment) {
    if (isGuest) {
      if (clockOffset === null) {
        return 0;
      }
      return moment - clockOffset;
    }
    return session.elapsed() + moment - performance.now();
  }
  function nowTime() {
    if (isGuest) {
      return gameTimeAt(performance.now());
    }
    return session.elapsed();
  }

  // Every view comes a little late, so the one that seems least late is nearest to the truth. A
  // running count must not jump, so then the clock slides over.
  function followHostClock() {
    const now = performance.now();
    const sample = now - view.t;
    quickestOffset = Math.min(quickestOffset, sample);
    if (clockOffset === null || view.beat === null) {
      clockOffset = quickestOffset;
    } else {
      const most = ((now - slidAt) / 1000) * GUEST_SLIDE;
      clockOffset += Math.max(-most, Math.min(most, quickestOffset - clockOffset));
    }
    slidAt = now;
  }

  // When the browser says a press was made, on the scale of performance.now().
  function pressMoment(event) {
    const now = performance.now();
    if (event.timeStamp > now || now - event.timeStamp > OLDEST_STAMP_MILLISECONDS) {
      return now;
    }
    return event.timeStamp;
  }

  // The lag the presses are judged with: alone the one the game began with.
  function lagNow() {
    if (view.isParty || view.phase === "intro") {
      return count.lag;
    }
    return view.lag;
  }

  /* Sound and the count. */

  const pulse = createPulse();
  pulse.attach(root);
  pulse.setMotionReduced(isStillWanted());
  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: SOUND_LEVELS, enabled: getSettings().game_sound === true, volume: getSettings().game_volume });
  // When you go to another page of the site in the middle of a run, the game stays in the page out of
  // sight, and mustn't be heard there.
  function playSound(name) {
    if (isInSight(root)) {
      player.play(name);
    }
  }
  let isSoundLoaded = false;
  // Wakes the sound inside a press, so that the browser lets it play.
  function unlockSound() {
    pulse.unlock();
    if (!isSoundLoaded && getSettings().game_sound === true) {
      isSoundLoaded = true;
      player.preload();
    }
  }
  function followCount() {
    count = readCountSettings();
    pulse.setClick(isClickWanted(), count.volume);
    pulse.setBuzz(count.isBuzzOn);
  }
  function onCountChange() {
    followCount();
    unlockSound();
  }
  followCount();
  const lagCard = mountLagCard(find("[data-setup]"), { onChange: onCountChange });
  let partyLagCard = null;
  const soundToggle = createSoundToggle({ hasVolume: true });
  const toolsElement = find("[data-tools]");
  toolsElement.appendChild(soundToggle.element);
  const switches = mountCountSwitches(toolsElement, { onChange: onCountChange });
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    switches.show();
    onCountChange();
  });

  // Hands the count of the view to the pulse, on the page's own clock.
  function followBeat() {
    if (view.beat === null || view.phase === "done") {
      pulse.setBeat(null);
      return;
    }
    const { startAt, milliseconds, count: beats } = view.beat;
    pulse.setBeat({ startAt: performance.now() + startAt - gameTimeAt(performance.now()), milliseconds, count: beats });
  }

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
  function setSwitch(button, isOn) {
    setAttribute(button, "aria-checked", String(isOn));
    let word = "Off";
    if (isOn) {
      word = "On";
    }
    setText(button.querySelector("span"), word);
  }

  // Says something in the status line for a while, unless something that matters more is there.
  function say(text, rank = RANKS.news) {
    const now = performance.now();
    if (now < message.until && rank < message.rank) {
      return;
    }
    message = { text, rank, until: now + MESSAGE_MILLISECONDS };
    if (statusElement.textContent === text) {
      blankUntil = now + BLANK_MILLISECONDS;
      clearTimeout(blankTimer);
      blankTimer = window.setTimeout(drawWords, BLANK_MILLISECONDS + 10);
    }
    drawWords();
  }

  // Says why a press did nothing. Pressing again gives the line a nudge and a soft sound.
  function refuse(text) {
    if (message.text === text && performance.now() < message.until) {
      playSound("refused");
      statusElement.classList.remove("is-nudged");
      // Asking for the size makes the browser notice, so that the nudge starts again.
      statusElement.getBoundingClientRect();
      statusElement.classList.add("is-nudged");
    }
    say(text, RANKS.small);
  }

  // The word for a press, with an arrow to the side it was off to.
  function showGrade(word, error) {
    let text = word;
    if (error < 0) {
      text = `\u25c0 ${word}`;
    } else if (error > 0) {
      text = `${word} \u25b6`;
    }
    setText(gradeElement, text);
    gradeUntil = performance.now() + GRADE_MILLISECONDS;
  }

  /* Reading the view. */

  // Whether a bot took this player's seat for good, because they had left: they only watch.
  function isWatching() {
    return !view.seats[view.you].isHuman;
  }
  function isPlaying() {
    return view.phase === "gather" || view.phase === "climb" || view.phase === "damage";
  }
  function isSettling() {
    return isPlaying() && nowTime() < view.openAt;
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
    if (view.openAt - nowTime() > EARLY_PRESS_MILLISECONDS) {
      return "Hold on, the next round's nearly here.";
    }
    switch (action.k) {
      case "walk":
        if (action.a === view.area) {
          return `You're already in ${areaText(action.a)}.`;
        }
        return null;
      case "minotaur":
        if (action.n === null) {
          return "No Minotaur here. Try another area.";
        }
        return null;
      case "take":
        if (view.can.take) {
          return null;
        }
        if (view.drops[view.area] > 0) {
          return "Your hands are full. Jump through the ring.";
        }
        return "No Chronons lying here.";
      case "ring":
        if (view.can.ring) {
          return null;
        }
        return "You've nothing to pour in. Get a Chronon first.";
      case "imps":
        if (view.can.imps) {
          return null;
        }
        return "No Imps about.";
      case "dodge":
        if (view.can.dodge) {
          return null;
        }
        return "Wait till he lifts a foot.";
      default:
        return null;
    }
  }

  // Whether your hands are free. A guest counts from its own last move, because the host's answer to
  // it takes a while.
  function canMoveNow() {
    if (isGuest && performance.now() < guestFreeAt) {
      return false;
    }
    return nowTime() >= view.readyAt;
  }

  // Makes a plain move now, or keeps it until it is allowed. A newer press takes over from an older.
  function perform(action) {
    if (view === null || isDestroyed) {
      return;
    }
    unlockSound();
    if (view.isAway && action.k !== "back") {
      perform({ k: "back" });
      return;
    }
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

  // The move as the rules want it.
  function withDetails(action) {
    if (action.k === "go") {
      return { k: "go", o: count.lag };
    }
    return action;
  }

  // Gives a plain move to the game: straight to the session, or to the host. Returns whether it
  // was taken, as far as anybody can tell.
  function sendMove(action) {
    const move = withDetails(action);
    if (isGuest) {
      coop.sendIntent(move);
      let pause = REPEAT_MILLISECONDS;
      if (action.k === "walk" || action.k === "ring") {
        pause = 1200;
      } else if (action.k === "grab" || action.k === "drop") {
        pause = 0;
      }
      guestFreeAt = performance.now() + pause + GUEST_MARGIN_MILLISECONDS;
    } else {
      stepClock();
      if (!session.act({ ...move, t: session.elapsed(), g: mySeat })) {
        refresh();
        return false;
      }
    }
    if (HELD_ACTS.includes(action.k)) {
      playSound("shot");
      callRoom((madeRoom) => {
        madeRoom.shoot(action.k);
      });
    } else if (action.k === "take") {
      playSound("take");
    }
    return true;
  }

  // A press on the beat: a shot at the cube or a jump. It is made at once or not at all, because a
  // kept one would arrive off the beat. `moment` is when the finger came down.
  function pressOnBeat(action, moment) {
    unlockSound();
    if (view === null || isWatching()) {
      return;
    }
    if (view.isAway) {
      perform({ k: "back" });
      return;
    }
    if (view.beat === null || view.phase !== "climb") {
      refuse("There's no count to follow yet.");
      return;
    }
    if (!view.can[action.k]) {
      refuse(hintText(view));
      return;
    }
    const pressedAt = gameTimeAt(moment);
    let error = 0;
    let isTaken = true;
    if (view.isParty) {
      const sinceStart = Math.round(pressedAt - lagNow() - view.beat.startAt);
      error = errorOf(action, sinceStart + view.beat.startAt);
      const move = { ...action, b: sinceStart };
      if (isGuest) {
        coop.sendIntent(move);
      } else {
        stepClock();
        isTaken = session.act({ ...move, t: session.elapsed(), g: mySeat });
      }
    } else {
      stepClock();
      const now = session.elapsed();
      // As early as the finger, but never earlier than the rules allow.
      const stamp = Math.min(now, Math.max(Math.round(pressedAt), now - BEAT_SKEW_MILLISECONDS + STAMP_MARGIN_MILLISECONDS, session.state.t));
      error = errorOf(action, stamp - lagNow());
      isTaken = session.act({ ...action, t: stamp, g: mySeat });
    }
    if (!isTaken) {
      refresh();
      return;
    }
    noteGrade(action, error);
  }

  // How far a press was from the beat it was meant for.
  function errorOf(action, when) {
    let beat = nearestBeat(view.beat.startAt, when);
    if (action.k === "cube") {
      beat = nearestFour(view.beat.startAt, when);
    }
    return when - beatTime(view.beat.startAt, beat);
  }

  function noteGrade(action, error) {
    let window = JUMP_WINDOW_MILLISECONDS;
    if (action.k === "cube") {
      window = SHOT_WINDOW_MILLISECONDS;
      callRoom((madeRoom) => {
        madeRoom.shoot("cube");
      });
    }
    pressErrors.push(error);
    const grade = gradeOf(error, window);
    if (grade === "off") {
      let word = "Too late";
      if (error < 0) {
        word = "Too early";
      }
      showGrade(word, error);
    } else if (grade === "perfect") {
      showGrade(GRADE_WORDS.perfect, 0);
    } else {
      showGrade(GRADE_WORDS[grade], error);
    }
    playSound("jump");
  }

  // Whether the presses were mostly to one side: "early", "late" or null.
  function mostlyOff() {
    let side = 0;
    let row = 0;
    for (const error of pressErrors) {
      let next = 0;
      if (Math.abs(error) >= ONE_SIDED_MILLISECONDS) {
        next = Math.sign(error);
      }
      if (next !== side) {
        side = next;
        row = 0;
      }
      row += 1;
      if (side !== 0 && row >= ONE_SIDED_PRESSES) {
        if (side < 0) {
          return "early";
        }
        return "late";
      }
    }
    return null;
  }

  // Takes hold of the white cube, or lets go.
  function reachForCube() {
    heldCubeAt = performance.now();
    if (view.can.grab && canMoveNow()) {
      isGrabSent = true;
      sendMove({ k: "grab" });
    }
  }
  function letGo() {
    const isAsked = isGuest && isGrabSent;
    if (isHoldingCube && view !== null && (view.grabUntil !== null || isAsked)) {
      sendMove({ k: "drop" });
    }
    forgetCube();
  }
  // From here on nothing holds the cube, and the next one needs a press of its own.
  function forgetCube() {
    isHoldingCube = false;
    isGrabSent = false;
    cubePointer = null;
  }

  // Sends the waiting move once it is allowed, repeats what is held, and shows the beat's number.
  function pump() {
    if (view === null || isDestroyed) {
      return;
    }
    drawBeat();
    if (!isInSight(root)) {
      // Nothing may go on by itself for somebody who went to another page.
      waitingMove = null;
      stopHolding();
      return;
    }
    if (view.thrownUntil !== null && nowTime() >= view.thrownUntil && !isGuest) {
      refresh();
    }
    if (!canMoveNow() || isWatching()) {
      return;
    }
    if (waitingMove !== null) {
      const next = waitingMove;
      waitingMove = null;
      // It was pressed for what was shown then, which may be gone by now.
      if (refusalFor(next) === null) {
        sendMove(next);
      }
      return;
    }
    if (isHoldingCube && view.can.grab && view.hint !== "imps" && performance.now() - heldCubeAt > HOLD_AGAIN_MILLISECONDS) {
      reachForCube();
      return;
    }
    if (held !== null) {
      repeatHeld();
    }
  }

  function repeatHeld() {
    if (held.act === "minotaur" && minotaurHere(view) !== null) {
      sendMove({ k: "minotaur", n: minotaurHere(view) });
    } else if (held.act === "imps" && view.can.imps) {
      sendMove({ k: "imps" });
    } else if (held.act === "fire" && view.can.fire && !view.can.dodge) {
      sendMove({ k: "fire" });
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
    if (view.phase !== previousView.phase || view.round !== previousView.round) {
      waitingMove = null;
      held = null;
      forgetCube();
      message = noMessage();
    }
    if (view.level !== previousView.level || view.step < previousView.step) {
      // This cube is done, or left behind.
      forgetCube();
    }
    if (view.isAway !== previousView.isAway) {
      if (view.isAway) {
        say("You went quiet, so a bot's covering for you. Press anything to take over.", RANKS.danger);
      } else {
        say("A bot's been covering for you. Welcome back!");
      }
    }
    if (view.phase === "gather" && previousView.phase === "intro") {
      say(`Off you go! The ring's ${view.colour}, so it'll be the ${AREA_WORDS[view.lit].toLowerCase()} plate.`);
    }
    announceRound();
    const event = view.lastEvent;
    const before = previousView.lastEvent;
    if (event !== null && (before === null || before.at !== event.at || before.kind !== event.kind || before.seat !== event.seat)) {
      announceEvent(event);
    }
    if (view.boss !== null && view.boss.slam !== null && !view.boss.slam.isClear && previousView.boss !== null && previousView.boss.slam === null) {
      say("His foot's up. Step back!", RANKS.danger);
    } else if (view.boss !== null && previousView.boss !== null && view.boss.area !== previousView.boss.area) {
      say(`He's walking to ${areaText(view.boss.area)}. After him!`);
    }
  }

  // The round before this one is over: how it went, unless he fell (his event says so).
  function announceRound() {
    const round = view.results.findIndex((result, index) => {
      return result !== null && previousView.results[index] === null;
    });
    if (round === -1 || view.isBossDown) {
      return;
    }
    const result = view.results[round];
    if (result.outcome === "won") {
      playSound("closed");
    } else {
      playSound("lost");
    }
    say(`Round ${round + 1} done. ${roundText(result)}`, RANKS.danger);
  }

  function announceEvent(event) {
    const line = eventText(event, view, previousView);
    const isMine = event.seat === view.you;
    const isOwnSlip = ["fell", "stung", "stumble"].includes(event.kind);
    if (Object.hasOwn(EVENT_SOUNDS, event.kind) && (isMine || !isOwnSlip)) {
      playSound(EVENT_SOUNDS[event.kind]);
    }
    if (isMine && event.kind === "fell") {
      showGrade("Wrong side", 0);
    }
    if (line === null) {
      return;
    }
    let rank = RANKS.news;
    if (line.isDanger) {
      rank = RANKS.danger;
    } else if (line.isSmall) {
      rank = RANKS.small;
    } else if (["formed", "cube", "buff", "started", "swarm"].includes(event.kind)) {
      // These take over from an older warning.
      message = noMessage();
    }
    say(line.text, rank);
  }

  // Said once when the sand runs low, and a tick for each of the last seconds.
  function announceSand() {
    if (view.sand.endsAt === null || view.wipeAt !== null) {
      lastTickSecond = -1;
      return;
    }
    const left = Math.ceil((view.sand.endsAt - nowTime()) / 1000);
    if (left > LOW_SAND_SECONDS) {
      hasWarnedOfSand = false;
    } else if (!hasWarnedOfSand && left > 1) {
      hasWarnedOfSand = true;
      say(`${left} seconds of sand left.`);
    }
    if (left <= TICKING_SECONDS && left > 0 && left !== lastTickSecond) {
      lastTickSecond = left;
      playSound("tick");
    }
  }

  /* Drawing. */

  function draw() {
    if (view === null || isDestroyed) {
      return;
    }
    announceSand();
    showPart();
    drawBar();
    if (shownPart === "board") {
      drawBoard();
    } else if (shownPart === "rest") {
      drawRest();
    }
    drawTeam();
    drawWords();
    setSwitch(hintsToggle, count.hasHints);
    setSwitch(holdToggle, count.isTapHold);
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
      playEndedAt = performance.now();
    }
    lagCard.stop();
    shownPart = part;
    root.setAttribute("data-shown", part);
    for (const partElement of panelElement.children) {
      partElement.hidden = partElement.dataset.part !== part;
    }
    // In a party everybody may set their own lag at any time.
    if (view.isParty && part === "board" && partyLagCard === null) {
      partyLagCard = mountLagCard(find(".it-extras"), { onChange: onCountChange });
    }
    if (part === "board" && root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
    if (!hadFocus) {
      return;
    }
    if (part === "board") {
      jobButtons[0].focus({ preventScroll: true });
    } else if (part === "rest") {
      find("[data-rest-title]").focus({ preventScroll: true });
      // A moment later, so that a last tap on a key doesn't press it.
      doneTimer = window.setTimeout(() => {
        if (document.activeElement === find("[data-rest-title]")) {
          find('[data-act="done"]').focus({ preventScroll: true });
        }
      }, CALM_MILLISECONDS);
    }
  }

  function drawBar() {
    setText(find("[data-round]"), `Round ${view.round + 1} of ${view.rounds}`);
    const words = [];
    setHtml(find("[data-pips]"), view.results.map((result, round) => {
      let className = "it-pip";
      if (result !== null) {
        className += ` is-${result.outcome}`;
        words.push(PIP_WORDS[result.outcome]);
      } else if (round === view.round) {
        className += " is-now";
      }
      return `<i class="${className}"></i>`;
    }).join(""));
    if (words.length === 0) {
      words.push("none");
    }
    setAttribute(find("[data-pips]"), "aria-label", `Rounds so far: ${words.join(", ")}`);
    const ring = find("[data-ring]");
    ring.hidden = view.colour === null;
    if (view.colour !== null) {
      setAttribute(ring, "data-colour", view.colour);
      setText(find("[data-ring-word]"), `${COLOUR_WORDS[view.colour]} ring`);
    }
    drawGlass();
    drawClock();
  }

  // The hourglass: Chronons before the count, and then the seconds of sand that are left.
  function drawGlass() {
    const glass = find("[data-glass]");
    const { poured, needed, endsAt, fullMilliseconds } = view.sand;
    let share = poured / needed;
    let text = `${poured}/${needed}`;
    let label = `The hourglass has ${poured} of ${needed} Chronons`;
    let isLow = false;
    if (endsAt !== null) {
      const left = Math.max(0, endsAt - nowTime());
      share = left / fullMilliseconds;
      text = `${Math.ceil(left / 1000)} s`;
      label = `${countText(Math.ceil(left / 1000), "second")} of sand`;
      isLow = left <= LOW_SAND_SECONDS * 1000;
    }
    glass.hidden = view.phase === "intro" || view.phase === "done";
    setText(find("[data-sand]"), text);
    setAttribute(glass, "aria-label", label);
    glass.classList.toggle("is-low", isLow);
    const top = find("[data-sand-top]");
    const low = find("[data-sand-low]");
    // Filling up it grows from the bottom; once it runs, the upper half sinks into the lower one.
    let upper = share;
    let lower = 1 - share;
    if (endsAt === null) {
      upper = Math.max(0, share * 2 - 1);
      lower = Math.min(1, share * 2);
    }
    setAttribute(top, "y", (20 - 16 * upper).toFixed(1));
    setAttribute(low, "y", (36 - 16 * lower).toFixed(1));
    const wipe = find("[data-wipe]");
    wipe.hidden = view.wipeAt === null;
    if (view.wipeAt !== null) {
      setText(wipe, String(Math.max(0, Math.ceil((view.wipeAt - nowTime()) / 1000))));
    }
    root.classList.toggle("is-wiping", view.wipeAt !== null);
  }

  // The clock that matters now, with its name.
  function drawClock() {
    let until = null;
    let label = "";
    if (view.phase === "gather") {
      until = view.gatherEndsAt;
      label = "Fill it in";
    } else if (view.phase === "climb") {
      until = view.limitAt;
      label = "Get to the plate";
      if (view.hasBuff) {
        label = "Absolute Temporality";
      }
    } else if (view.phase === "damage") {
      until = view.boss.endsAt;
      label = "Open for";
    }
    find("[data-timer-box]").hidden = until === null || isSettling();
    if (until !== null) {
      setText(find("[data-timer]"), clockText(until - nowTime()));
      setText(find("[data-timer-label]"), label);
    }
  }

  // The status line (what just happened) and the hint under it (what to do next).
  function drawWords() {
    if (view === null) {
      return;
    }
    let text = message.text;
    if (performance.now() >= message.until) {
      text = quietText();
    }
    if (performance.now() < blankUntil) {
      text = BLANK_TEXT;
    }
    setText(statusElement, text);
    statusElement.classList.toggle("is-danger", message.rank === RANKS.danger && performance.now() < message.until);
    let hint = "";
    if (isWatching() && view.phase !== "done") {
      hint = "A bot has your seat now, so you're just watching.";
    } else if (count.hasHints) {
      hint = hintText(view);
    }
    setText(hintElement, hint);
    hintElement.hidden = hint === "";
  }

  // What the status line says when nothing has just happened.
  function quietText() {
    if (view.phase === "intro") {
      return "Ready when you are.";
    }
    if (view.phase === "done") {
      return "That's the lot!";
    }
    if (view.wipeAt !== null) {
      return "Neomutation! Pour in a Chronon!";
    }
    if (isSettling()) {
      return "The Minotaurs are on their way.";
    }
    const { role, pillar } = view;
    if (role === "climber") {
      return "You're climbing this round.";
    }
    if (role === "builder") {
      return `You're building this round, at the ${AREA_WORDS[pillar].toLowerCase()} pillar.`;
    }
    if (role === "runner") {
      return "You're running this round. Keep the sand coming.";
    }
    if (view.phase === "gather") {
      return `The ring's ${view.colour}. It'll be the ${AREA_WORDS[view.lit].toLowerCase()} plate.`;
    }
    if (view.phase === "damage") {
      return `Iatros is in ${areaText(view.boss.area)}.`;
    }
    return `Climb ${Math.min(view.level + 1, view.levels)} of ${view.levels}, over the ${AREA_WORDS[view.lit].toLowerCase()} plate.`;
  }

  function isHinted(code) {
    return count.hasHints && view.hint === code && !isSettling() && !isWatching();
  }

  function drawBoard() {
    root.classList.toggle("is-knocked", view.knockedUntil !== null);
    areaButtons.forEach(drawArea);
    drawHands();
    drawJobs();
    drawGo();
  }

  // One area: what stands and lies there.
  function drawArea(button, area) {
    const isHere = view.area === area;
    const isLit = view.lit === area && view.phase !== "gather";
    const chips = [];
    const words = [];
    function chip(name, text, spoken = text) {
      chips.push(`<span class="it-chip it-chip-${name}">${text}</span>`);
      words.push(spoken);
    }
    const minotaurs = view.minotaurs.filter((minotaur) => {
      return minotaur.area === area;
    }).length;
    if (view.boss !== null && view.boss.area === area) {
      chip("boss", "Iatros");
    }
    if (isLit && view.isPlateLit) {
      chip("plate", "Plate lit", "The plate's lit");
    } else if (isLit && view.phase === "climb") {
      chip("plate", "Climb", "The climb is here");
    }
    if (minotaurs > 0) {
      chip("minotaur", `Minotaur \u00d7${minotaurs}`, countText(minotaurs, "Minotaur"));
    }
    if (view.drops[area] > 0) {
      chip("chronon", `Chronon \u00d7${view.drops[area]}`, `${countText(view.drops[area], "Chronon")} lying there`);
    }
    if (view.pillar === area) {
      chip("pillar", "Your pillar");
    }
    let label = `Run to ${areaText(area)}`;
    if (isHere) {
      label = `${AREA_WORDS[area]} area. You're here`;
      setAttribute(button, "aria-current", "location");
    } else {
      button.removeAttribute("aria-current");
    }
    if (words.length > 0) {
      label += `. ${words.join(", ")}`;
    }
    setButton(button, label, !isWatching());
    setHtml(button.querySelector("[data-chips]"), chips.join(""));
    button.classList.toggle("is-here", isHere);
    button.classList.toggle("is-hinted", isHinted("run") && view.hintArea === area);
    if (isLit) {
      setAttribute(button, "data-colour", view.colour);
    } else {
      button.removeAttribute("data-colour");
    }
  }

  // The row for Chronons, which stays where it is all the time.
  function drawHands() {
    const target = minotaurHere(view);
    for (const button of handButtons) {
      const { act } = button.dataset;
      let isUsable = view.can[act];
      let label = "Pick up Chronons";
      if (act === "minotaur") {
        isUsable = target !== null;
        label = "Shoot a Minotaur";
        if (target !== null) {
          setAttribute(button, "data-n", String(target));
          label = `Shoot the Minotaur. ${countText(view.minotaurs[target].hits, "hit")} left`;
        }
      } else if (act === "ring") {
        label = `Jump through the ring. You carry ${countText(view.carried, "Chronon")}`;
        setText(button.querySelector("span"), `Through the ring ${view.carried}/${view.mostCarried}`);
      }
      setButton(button, label, isUsable && !isSettling() && !isWatching());
      button.classList.toggle("is-hinted", isHinted(act));
    }
  }

  // The big row. The same three buttons serve for every job, so that a held one is never lost.
  function drawJobs() {
    jobs = jobsFor(view, isSettling());
    setAttribute(jobsElement, "data-count", String(jobs.length));
    jobButtons.forEach((button, index) => {
      const job = jobs[index];
      button.hidden = job === undefined;
      if (job === undefined) {
        if (document.activeElement === button) {
          jobButtons[0].focus({ preventScroll: true });
        }
        return;
      }
      drawJob(button, job);
    });
  }

  // Whether the hint speaks of this job, so that only one thing glows at a time.
  function isWanted(act) {
    let code = act;
    if (act === "walk") {
      code = "run";
    } else if (act === "grab" && view.hint === "holding") {
      code = "holding";
    }
    return isHinted(code);
  }

  function drawJob(button, job) {
    const { act, value, label, note, key, isUsable, isMain } = job;
    setAttribute(button, "data-act", act);
    setAttribute(button, "data-main", String(isMain));
    for (const [name, wanted] of [["data-n", "minotaur"], ["data-area", "walk"], ["data-lane", "jump"]]) {
      if (act === wanted && value !== null) {
        setAttribute(button, name, String(value));
      } else {
        button.removeAttribute(name);
      }
    }
    setText(button.querySelector(".it-job-label"), label);
    setText(button.querySelector(".it-job-note"), note);
    setText(button.querySelector(".it-key"), key);
    const arrow = button.querySelector(".it-arrow");
    arrow.toggleAttribute("hidden", act !== "jump");
    if (act === "jump") {
      setAttribute(arrow.firstElementChild, "d", ARROWS[value]);
    }
    let spoken = label;
    if (act === "jump") {
      spoken = `Jump ${label.toLowerCase()}`;
    }
    if (note !== "") {
      spoken += `. ${note}`;
    }
    setButton(button, spoken, isUsable && !isWatching());
    button.classList.toggle("is-next", act === "jump" && isMain && isUsable);
    button.classList.toggle("is-hinted", isUsable && isMain && isWanted(act));
    drawFill(button, job.fill);
  }

  // The strip on a button that fills up while you hold, or runs out until you land.
  function drawFill(button, fill) {
    const strip = button.querySelector("[data-fill]");
    strip.hidden = fill === null;
    let key = "";
    if (fill !== null && fill.kind === "share") {
      key = "share";
      strip.style.transform = `scaleX(${Math.min(1, fill.share)})`;
    } else if (fill !== null) {
      key = `${fill.kind} ${fill.until}`;
    }
    if (shownFills.get(button) === key) {
      return;
    }
    shownFills.set(button, key);
    strip.getAnimations().forEach((animation) => {
      animation.cancel();
    });
    if (key === "" || key === "share") {
      return;
    }
    const frames = [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }];
    if (fill.kind === "hold") {
      frames.reverse();
    }
    strip.animate(frames, { duration: Math.max(1, fill.until - nowTime()), fill: "forwards" });
  }

  // "Next four!" on the count everybody shoots on.
  function drawGo() {
    let text = "";
    if (view.volley.isOpen && view.volley.goBeat !== null && view.can.cube) {
      const now = pulse.beatNow();
      if (now !== null && now >= view.volley.goBeat - 3) {
        text = "This four!";
      } else {
        text = "Next four!";
      }
    }
    setText(goElement, text);
  }

  // The number of the count that shows now, for tests, and the end of a grade's time.
  function drawBeat() {
    const beat = pulse.beatNow();
    let shown = "";
    if (beat !== null && beat >= 0) {
      shown = String((beat % view.beat.count) + 1);
    }
    if (shown !== shownBeat) {
      shownBeat = shown;
      root.setAttribute("data-beat", shown);
      if (shownPart === "board") {
        drawGo();
      }
      if (beat !== null && isFour(beat)) {
        callRoom((madeRoom) => {
          madeRoom.noteFour();
        });
      }
    }
    if (performance.now() > gradeUntil && gradeElement.textContent !== "") {
      gradeElement.textContent = "";
    }
  }

  // The card at the end.
  function drawRest() {
    let cubes = 0;
    let points = 0;
    let misses = 0;
    for (const result of view.results) {
      cubes += result.cubes;
      points += result.base;
      misses += result.misses;
    }
    let title = "He slips away";
    let text = `Iatros still has ${Math.ceil((view.health.left / view.health.whole) * 100)}% of his health. You keep everything you scored.`;
    if (view.isBossDown) {
      title = "Iatros is down!";
      text = "You kept the beat better than he did. Lovely work, Guardian!";
    }
    const side = mostlyOff();
    if (side !== null) {
      text += ` You were mostly a bit ${side}. Want to try the lag test?`;
    }
    find("[data-act=\"lag\"]").hidden = side === null || isLagOpen;
    setText(find("[data-rest-title]"), title);
    setText(find("[data-rest-text]"), text);
    setHtml(find("[data-rest-tally]"), `<li><span>White cubes held</span><b>${cubes} of ${view.rounds * view.levels}</b></li><li><span>Missed fours</span><b>${misses}</b></li><li><span>Lag set</span><b>${lagText(lagNow())}</b></li><li><span>Points before the speed bonus</span><b>${points.toLocaleString("en-GB")}</b></li>`);
  }

  // Opens the lag test on the end card. A party's own card is under the table already.
  function openLagCard() {
    isLagOpen = true;
    find("[data-act=\"lag\"]").hidden = true;
    const holder = find("[data-rest-lag]");
    holder.hidden = false;
    let element = holder;
    if (partyLagCard === null) {
      holder.appendChild(find("[data-setup]"));
    } else {
      holder.hidden = true;
      element = find(".it-extras");
    }
    const start = element.querySelector("[data-lag-start]");
    start.scrollIntoView({ block: "nearest" });
    start.focus({ preventScroll: true });
  }

  // Who does what and where, only in a party.
  function drawTeam() {
    find("[data-team-card]").hidden = !view.isParty;
    if (!view.isParty) {
      return;
    }
    setHtml(find("[data-team]"), view.seats.map((seat) => {
      let who = safeText(seat.name);
      let className = "";
      if (seat.isYou) {
        who += " (you)";
        className = "is-you";
      } else if (!seat.isHuman) {
        who += " (bot)";
      }
      if (seat.isAway) {
        who += " (away)";
      }
      let job = `${seat.role.charAt(0).toUpperCase()}${seat.role.slice(1)}`;
      if (seat.pillar !== null) {
        job += `, ${AREA_WORDS[seat.pillar].toLowerCase()} pillar`;
      }
      let place = `${AREA_WORDS[seat.area]} area`;
      if (seat.isClimbing) {
        place = "Up on the platforms";
      }
      if (seat.carried > 0) {
        place += ", has a Chronon";
      }
      return `<li class="${className}"><b>${who}</b><span>${job}</span><span>${place}</span></li>`;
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
    if (isGuest) {
      followHostClock();
      if (Number.isInteger(view.you)) {
        mySeat = view.you;
      }
    }
    followBeat();
    showPart();
    announceChanges();
    draw();
  }

  function refresh() {
    if (isDestroyed) {
      return;
    }
    if (isGuest) {
      if (view !== null) {
        draw();
      }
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
      console.info("[iatros] playing without the 3D room", error);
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
  // Takes a tap in the room as a press of the same control in the panel.
  function onRoomPress(target, event) {
    if (view === null) {
      return;
    }
    if (view.phase === "intro") {
      perform({ k: "go" });
    } else if (BEAT_ACTS.includes(target.k)) {
      pressOnBeat(target, pressMoment(event));
    } else if (target.k === "grab") {
      startHolding(null);
    } else {
      perform(target);
    }
  }
  async function openRoom() {
    try {
      const sceneModule = await import("./iatros-scene.js");
      if (isDestroyed) {
        return;
      }
      roomElement.hidden = false;
      root.classList.add("has-room");
      const made = await sceneModule.createRoom(roomViewElement, { quality: roomDetail(), isMotionReduced: isStillWanted(), onPress: onRoomPress });
      room = made;
      if (isDestroyed || !made.isWebGl()) {
        dropRoom();
        return;
      }
      if (view !== null) {
        updateRoom();
      }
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
    pulse.setMotionReduced(isStillWanted());
    callRoom((madeRoom) => {
      madeRoom.setMotionReduced(isStillWanted());
    });
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });

  /* Presses. */

  // Starts to hold the white cube. `pointerId` is the finger that has to stay down, or null when one
  // press is enough and letting go does nothing.
  function startHolding(pointerId) {
    if (!view.can.grab && view.grabUntil === null && view.thrownUntil === null) {
      refuse(hintText(view));
      return;
    }
    isHoldingCube = true;
    cubePointer = pointerId;
    held = null;
    reachForCube();
  }

  // Does what a button of the panel stands for. `pointerId` is the finger on it, or null for a press
  // that can't be held: by a key or by a helper of the browser.
  function pressButton(button, moment, pointerId) {
    const { act } = button.dataset;
    if (view === null || act === undefined || act === "wait") {
      if (act === "wait" && !isSettling()) {
        refuse(hintText(view));
      }
      return;
    }
    if (act === "cube") {
      pressOnBeat({ k: "cube" }, moment);
    } else if (act === "jump") {
      pressOnBeat({ k: "jump", l: Number(button.dataset.lane) }, moment);
    } else if (act === "grab") {
      unlockSound();
      if (count.isTapHold) {
        startHolding(null);
      } else {
        startHolding(pointerId);
      }
    } else if (act === "walk") {
      perform({ k: "walk", a: Number(button.dataset.area) });
    } else if (act === "minotaur") {
      startShooting("minotaur", pointerId);
    } else if (act === "imps" || act === "fire") {
      startShooting(act, pointerId);
    } else {
      perform({ k: act });
    }
  }

  // Shoots once, and keeps shooting until the finger `pointerId` lets go. It is null for a single shot.
  function startShooting(act, pointerId) {
    if (pointerId !== null) {
      held = { act, pointerId };
    }
    if (act === "minotaur") {
      perform({ k: "minotaur", n: minotaurHere(view) });
    } else if (act === "fire" && !view.can.fire) {
      refuse(hintText(view));
    } else {
      perform({ k: act });
    }
  }

  function onPointerDown(event) {
    const button = event.target.closest(".it-job");
    if (button === null || event.button !== 0 || view === null) {
      return;
    }
    // A finger that slides off still lets go here.
    lastPress = { button, at: event.timeStamp };
    rowPointers.add(event.pointerId);
    pressButton(button, pressMoment(event), event.pointerId);
  }
  // Ends only what this very finger holds, because another one may still be down.
  function onPointerEnd(event) {
    if (rowPointers.delete(event.pointerId)) {
      rowReleasedAt = event.timeStamp;
    }
    if (cubePointer === event.pointerId) {
      letGo();
    }
    if (held !== null && held.pointerId === event.pointerId) {
      held = null;
    }
  }
  function stopHolding() {
    if (cubePointer !== null) {
      letGo();
    }
    held = null;
  }
  function onContextMenu(event) {
    if (event.target.closest(".it-board, .it-room") !== null) {
      event.preventDefault();
    }
  }

  function onClick(event) {
    unlockSound();
    const button = event.target.closest("button");
    if (button === null || view === null) {
      return;
    }
    if (button === hintsToggle) {
      saveCountSettings({ hasHints: !count.hasHints });
      followCount();
      draw();
      return;
    }
    if (button === holdToggle) {
      saveCountSettings({ isTapHold: !count.isTapHold });
      followCount();
      draw();
      return;
    }
    const { act } = button.dataset;
    if (act === "done") {
      done();
    } else if (act === "lag") {
      openLagCard();
    } else if (act === "go") {
      lagCard.stop();
      perform({ k: "go" });
    } else if (button.matches(".it-job")) {
      // A finger, a mouse or a key was already heard on its way down. This is for helpers that click.
      // The job may have changed under a finger that held on, so its click must not press the new one.
      if (event.timeStamp - rowReleasedAt < CALM_MILLISECONDS) {
        return;
      }
      if (lastPress.button !== button || event.timeStamp - lastPress.at > CALM_MILLISECONDS * 2) {
        pressButton(button, pressMoment(event), null);
      }
    } else if (button.matches(".it-area, .it-hand")) {
      pressButton(button, pressMoment(event), null);
    }
  }

  // Drops the last quick taps of the game, whatever they land on now.
  function dropStrayTap(event) {
    if (event.detail > 0 && performance.now() - playEndedAt < CALM_MILLISECONDS) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  // Whether the keys belong to the game: it can be seen, the focus is in it, or nowhere, and no
  // window is open.
  function isKeyForGame(event) {
    if (view === null || !isInSight(root) || event.ctrlKey || event.metaKey || event.altKey || document.body.classList.contains("modal-open")) {
      return false;
    }
    const focused = document.activeElement;
    if (focused !== null && (focused.matches("input, textarea, select") || focused.closest(".it-lag, .it-tools") !== null)) {
      return false;
    }
    return focused === null || focused === document.body || root.contains(focused);
  }

  const LANE_KEYS = { arrowleft: 0, a: 0, arrowup: 1, w: 1, arrowright: 2, d: 2 };
  const PLAIN_KEYS = { r: "ring", c: "take", e: "plate", s: "dodge", arrowdown: "dodge" };

  // Whether the button with the focus was reached by Tab or by a screen reader, and not by a click.
  // Then the space bar presses that button. After a click it still does the job at hand.
  let isPointerLast = false;
  let isKeyboardFocus = false;
  function onAnyPointerDown() {
    isPointerLast = true;
  }
  function onFocusIn() {
    isKeyboardFocus = !isPointerLast;
  }

  // The area you're already in has nothing to press, so there the space bar goes back to the job.
  function isFocusForSpace() {
    const button = document.activeElement;
    if (!isKeyboardFocus || !button.matches(".it-area, .it-hand")) {
      return false;
    }
    return !button.hasAttribute("aria-current") && button.getAttribute("aria-disabled") !== "true";
  }

  function onKeyDown(event) {
    if (event.key === "Tab" && !event.altKey) {
      isPointerLast = false;
    }
    if (!isKeyForGame(event)) {
      return;
    }
    const key = event.key.toLowerCase();
    if ((key === " " || key === "enter") && performance.now() - playEndedAt < CALM_MILLISECONDS) {
      event.preventDefault();
      return;
    }
    if (!isPlaying()) {
      return;
    }
    const moment = pressMoment(event);
    if (key === " ") {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (isFocusForSpace()) {
        pressButton(document.activeElement, moment, null);
      } else {
        pressMainJob(event, moment);
      }
      return;
    }
    if (key === "enter" && document.activeElement.matches(".it-job")) {
      event.preventDefault();
      if (!event.repeat) {
        pressButton(document.activeElement, moment, null);
      }
      return;
    }
    if (Object.hasOwn(LANE_KEYS, key)) {
      event.preventDefault();
      if (!event.repeat) {
        pressOnBeat({ k: "jump", l: LANE_KEYS[key] }, moment);
      }
      return;
    }
    if (event.repeat) {
      return;
    }
    if (/^[123]$/.test(key)) {
      perform({ k: "walk", a: Number(key) - 1 });
    } else if (key === "m") {
      startShooting("minotaur", null);
    } else if (key === "f") {
      startHolding(null);
    } else if (Object.hasOwn(PLAIN_KEYS, key)) {
      event.preventDefault();
      if (PLAIN_KEYS[key] === "plate" && !view.can.plate) {
        refuse(hintText(view));
      } else {
        perform({ k: PLAIN_KEYS[key] });
      }
    }
  }

  // The space bar does the job at hand, and keeps shooting while it's down.
  function pressMainJob(event, moment) {
    const index = jobs.findIndex(({ isMain }) => {
      return isMain;
    });
    if (index === -1) {
      return;
    }
    const button = jobButtons[index];
    lastPress = { button, at: event.timeStamp };
    pressButton(button, moment, null);
    if (HELD_ACTS.includes(jobs[index].act)) {
      held = { act: jobs[index].act, pointerId: null };
    }
  }

  function onKeyUp(event) {
    if (event.key === " ") {
      // Keeps a button with the focus from being pressed a second time.
      if (view !== null && isPlaying() && isKeyForGame(event)) {
        event.preventDefault();
      }
      if (held !== null && held.pointerId === null) {
        held = null;
      }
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
  root.addEventListener("pointerdown", onAnyPointerDown, true);
  root.addEventListener("focusin", onFocusIn);
  window.addEventListener("blur", stopHolding);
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
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", stopHolding);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      sizeWatcher.disconnect();
      stopFollowingSettings();
      lagCard.destroy();
      if (partyLagCard !== null) {
        partyLagCard.destroy();
      }
      switches.destroy();
      soundToggle.destroy();
      pulse.destroy();
      player.dispose();
      dropRoom();
      releasePictures(root);
      root.remove();
    },
  };
}
