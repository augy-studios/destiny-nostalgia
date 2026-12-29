// The Warpriest play screen, after the encounter in the raid King's Fall. It
// draws only from the plain "view" that viewFor() in js/games/warpriest-view.js
// gives for one player, so nobody is ever shown what they couldn't see from
// where they stand.
//
// The panel's buttons can play the whole game. Above them is the stage: the 3D
// hall from warpriest-scene.js, or the drawn one from warpriest-picture.js
// while that loads, and for good if it fails or there's no WebGL. Both take
// the same presses.
//
// Where views come from:
// - Solo, or the co-op host: viewFor(session.state, myGuardian, session.elapsed())
//   every 200 ms and after every change. The same loop asks autoAction()
//   whether the clock moves the game on, and acts what it returns.
// - A co-op guest: no session. run.coop.onView() delivers each view, and moves go
//   to run.coop.sendIntent() without a time or a guardian (the host stamps them).
//
// Test hooks: data-act and data-n on every button, data-phase on the root,
// data-status, data-hint, data-timer, data-sees ("left:1,right:0"), data-side,
// data-spent. A button that can't be used now has aria-disabled="true".

import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { escapeHtml, hydrateIcons, isInSight } from "../ui.js";
import { autoAction, RULES_VERSION, viewFor } from "../games/warpriest.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";
import { createPicture } from "./warpriest-picture.js";

// The sounds and how loud each one plays (0 to 1) before the master volume. The files are
// in sounds/warpriest, with where each came from in CREDITS.md there.
const SOUND_FOLDER = "/sounds/warpriest";
const SOUND_LEVELS = {
  deposit: 0.5,
  wrong: 0.6,
  fuse: 0.6,
  pickup: 0.6,
  leave: 0.6,
  tick: 0.5,
  complete: 0.6,
  "activity-complete": 0.7,
  wipe: 0.7,
  blast: 0.55,
};

// How often the screen asks autoAction and refreshes the view.
const TICK_MILLISECONDS = 200;
// How often a held Shoot button looks whether the next shot can go.
const HOLD_CHECK_MILLISECONDS = 60;
// The time between two shots of a held button, a little over what the rules ask for.
const BOSS_SHOT_MILLISECONDS = 720;
const SMALL_SHOT_MILLISECONDS = 240;
// A guest's shots travel to the host, so they are spaced a little wider.
const GUEST_EXTRA_MILLISECONDS = 50;
// A press while running is kept this long and tried on arrival.
const KEPT_PRESS_MILLISECONDS = 400;
// The last seconds of a timer that are drawn in the warning colour.
const LOW_SECONDS = 5;

const SIDE_WORDS = ["left", "middle", "right"];
const SIDE_LABELS = ["Left", "Middle", "Right"];
const SIDE_PLACES = ["on the left", "in the middle", "on the right"];

// The phases as the player reads them, in order, for the steps in the bar.
const PHASE_STEPS = [
  { phase: "clear", word: "Clear" },
  { phase: "read", word: "Read" },
  { phase: "damage", word: "Brand" },
  { phase: "oculus", word: "Hide" },
];

const PANEL_TITLES = {
  intro: "Ready?",
  clear: "Clear the room",
  read: "Read the plates",
  damage: "Keep the Brand going",
  oculus: "Hide from the Oculus",
  break: "Catch your breath",
  done: "That's the run",
};

const TIMER_WORDS = {
  clear: "To clear",
  read: "To read",
  oculus: "Until the Oculus",
  break: "Next round",
  brand: "Your Brand",
};

// One friendly line for each hint. "{side}" ("left") and "{place}" ("on the left")
// are filled in from the view.
const HINT_LINES = {
  start: "Ready? You're on the {side} plate.",
  shootFoes: "Drop the Wizards and the Knight on your side. Then help the others.",
  readMiddle: "Step on your plate and look at the other two monoliths.",
  waitForReader: "Hang on. The middle has to look first.",
  callIt: "What's lit? Call it out. If it's neither, say so.",
  stepOff: "Nice. Step off, or nobody else can step on.",
  workItOut: "Listen to the calls. Is it your plate?",
  holdPlate: "You're holding this one. Leave the rest to the team.",
  waitForPlates: "Give it a second.",
  lastPlate: "Two down. Only yours is left.",
  holdBrand: "You've got the Brand. Keep shooting while a teammate fetches a Claimer.",
  claimerComing: "{carrier}'s bringing a Claimer. Stay put and keep shooting.",
  holdStill: "{carrier}'s here with a Claimer. Stay put and keep shooting, they'll take the Brand from you.",
  lastBrand: "You've got the last Brand of the round. Keep shooting!",
  goToGuard: "There's a Blightguard {place}. Get its Claimer and you can take the Brand.",
  shootGuard: "Take the Blightguard down.",
  grabClaimer: "Grab the Brand Claimer.",
  bringClaimer: "Run to {holder} {holderPlace} and take the Brand.",
  takeBrand: "Take the Brand from {holder}!",
  backToAura: "You can't hurt him from here. Get back to the Brand.",
  shootBoss: "Shoot him!",
  running: "On your way.",
  hide: "Oculus! Get behind a monolith.",
  stayHidden: "Stay there.",
  noCover: "Nothing left to hide behind.",
  down: "You're down. Your team can still make it.",
  nextRound: "Catch your breath. You're on the {side} plate next.",
};
const HINT_FALLBACK = "Keep going. You've got this.";

// Why a plate can't be stepped on.
const PLATE_BLOCK_LINES = {
  notNow: "The plates aren't awake yet.",
  wait: "Give it a second.",
  alreadyOn: "You're already on it.",
  middleFirst: "The middle has to look first.",
  readerOn: "Someone's still looking from the middle plate.",
};

// How a run can end badly.
const LOSS_LINES = {
  slowClear: "You took too long over the Knights and Wizards.",
  slowRead: "You ran out of time at the plates.",
  badRead: "That's three wrong readings.",
  brand: "The Brand ran out on you.",
  oculus: "The Oculus caught you in the open.",
  lastStand: "Nowhere left to hide. So close.",
};

const CALL_WORDS = ["Left", "Middle", "Right", "Nothing lit", "Ten seconds", "Five seconds"];

/* The start page. */

// The "How to play" text for the game's start page.
export function rulesHtml() {
  const sections = rulesSectionsHtml([
    {
      title: "What you're doing",
      points: [
        "You're three guardians against the Warpriest. Bots play whoever's missing.",
        "There are three tall stones, the monoliths, and a plate in front of each. You've got four rounds to beat him.",
      ],
    },
    {
      title: "1. Read the plates",
      points: [
        "Shoot the Wizards and Knights first. Then the monoliths light up, one at a time, and only on the back.",
        "Whoever's on the middle plate looks first. They can see left and right. If neither's lit, it's the middle one.",
        "Call it out and step off. Then step on the plates in the order they light up.",
        "Get it wrong three times and it's a wipe.",
      ],
    },
    {
      title: "2. Keep the Brand going",
      points: [
        "Last one on a plate gets the Brand. You can only hurt him if you're next to it, so stick close.",
        "It runs out after 20 seconds and kills whoever's got it. So somebody has to take it off them in time.",
        "Shoot the Blightguard, grab the Brand Claimer it drops, run to whoever's got the Brand and take it from them. That works twice a round.",
        "Got the Brand yourself? You can't give it away. Stay put, and whoever's got the Claimer takes it from you.",
        "Don't sit on a Claimer. After 8 seconds it's back on the floor.",
        "On your own? The bots leave the Claimer to you when you're free. When you've got the Brand, a bot comes and takes it.",
      ],
    },
    {
      title: "3. Hide",
      points: [
        "When he calls the Oculus, get behind a monolith. All of you behind the same one, because each only works once.",
        "That's three hides for four rounds. Once they're gone, it's him or you.",
      ],
    },
    {
      title: "Score",
      points: ["Clean rounds and quick ones score best, and later rounds are worth more."],
    },
  ]);
  return `${sections}<p class="muted play-rules-credit">You can play with buttons, by tapping the picture or with the keyboard.<br>Based on the King's Fall raid in Destiny 2.</p>`;
}

// Extras under the start panel: the sound control.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "wp-intro";
  const label = document.createElement("p");
  label.className = "muted";
  label.textContent = "Game sounds are off until you turn them on.";
  holder.appendChild(label);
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

// The last view of a finished run, or null when there is none to be had.
function finishedView(run) {
  const hasCoop = run.coop !== null && run.coop !== undefined;
  if (run.session === null || run.session === undefined) {
    if (!hasCoop || typeof run.coop.latestView !== "function") {
      return null;
    }
    return run.coop.latestView();
  }
  let guardian = 0;
  if (hasCoop && Number.isInteger(run.coop.guardian)) {
    guardian = run.coop.guardian;
  }
  try {
    return viewFor(run.session.state, guardian, run.session.elapsed());
  } catch (error) {
    return null;
  }
}

// The look back on the score page: a row for every round. On the page behind
// a shared score link (isShared) it doesn't say "your".
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finishedView(run);
  if (view === null || view.result === null || view.result === undefined) {
    return "";
  }
  const lastWon = view.result.rounds.findLastIndex((entry) => {
    return entry.outcome === "won";
  });
  const rows = view.result.rounds
    .map((entry, index) => {
      let outcome = "Not played";
      if (entry.outcome === "won") {
        outcome = "Made it through";
        if (view.result.isWon && index === lastWon) {
          outcome = "Beat the Warpriest";
        }
      } else if (entry.outcome === "wipe") {
        outcome = "The whole team went down";
        if (Object.hasOwn(LOSS_LINES, entry.reason)) {
          outcome = LOSS_LINES[entry.reason];
        }
      }
      return `<tr><td>Round ${index + 1}</td><td>${outcome}</td><td class="num">${entry.base}</td></tr>`;
    })
    .join("");
  let headingText = "How your rounds went";
  if (isShared) {
    headingText = "How the rounds went";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${headingText}</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table play-table">
          <thead><tr><th>Round</th><th>What happened</th><th class="num">Base points</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    </section>`;
}

/* Small helpers. */

// Whether motion should be kept still: the system setting, or the site's own.
function isMotionReduced() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return document.documentElement.getAttribute("data-motion") === "off";
}

// "0:07" for a number of milliseconds (never negative).
function clockText(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// Changes an element's words only when they are different, so a screen reader
// isn't told the same thing twice.
function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

// "left", "left and right", "left, middle and right".
function listOfSides(sides) {
  const words = sides.map((side) => {
    return SIDE_WORDS[side];
  });
  if (words.length < 2) {
    return words.join("");
  }
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

// The sides whose monolith still stands.
function monolithsLeft(view) {
  return [0, 1, 2].filter((side) => {
    return !view.monoliths[side].isSpent;
  });
}

// One action button. The key is the small letter shown on a computer.
function buttonHtml(act, number, label, { key = "", className = "" } = {}) {
  let numberAttribute = "";
  if (number !== null) {
    numberAttribute = ` data-n="${number}"`;
  }
  let keyHtml = "";
  if (key !== "") {
    keyHtml = `<kbd class="wp-key" aria-hidden="true">${key}</kbd>`;
  }
  return `<button class="btn wp-btn ${className}" type="button" data-act="${act}"${numberAttribute}><span class="wp-btn-text">${label}</span>${keyHtml}</button>`;
}

/* The panels, one for each phase. They are built once when the phase starts
   and only touched up after that, so a held button is never swapped away under
   a thumb and the keyboard focus stays where it is. */

// The round in four short lines, to read before the first one starts.
function introStepsHtml() {
  return `
    <ol class="wp-brief">
      <li><b>Clear</b> the Knights and Wizards.</li>
      <li><b>Read</b> which tall stone glows, and call it out.</li>
      <li><b>Brand:</b> stand by whoever's got it and shoot the Warpriest.</li>
      <li><b>Hide</b> behind a monolith when he calls the Oculus.</li>
    </ol>`;
}

// Three sides with two Wizards and a Knight each.
function clearPanelHtml() {
  let html = `<div class="wp-sides">`;
  for (let side = 0; side < 3; side += 1) {
    html += `<div class="wp-side" role="group" aria-label="${SIDE_LABELS[side]}" data-group="${side}"><p class="wp-side-name"><span>${SIDE_LABELS[side]}</span><b data-yours></b></p>`;
    for (let place = 0; place < 3; place += 1) {
      let className = "wp-foe-btn";
      if (place === 2) {
        className = "wp-foe-btn is-big";
      }
      html += buttonHtml("foe", side * 3 + place, "", { key: String(side * 3 + place + 1), className });
    }
    html += `</div>`;
  }
  return `${html}</div><p class="wp-tries">The number's how many shots it takes.</p>`;
}

// Stepping on and off, what can be seen, and the calls.
function readPanelHtml() {
  let calls = "";
  const keys = ["A", "S", "D", "F"];
  for (let words = 0; words < 4; words += 1) {
    calls += buttonHtml("call", words, CALL_WORDS[words], { key: keys[words] });
  }
  return `
    <p class="wp-sees" data-sees></p>
    ${buttonHtml("on", null, "Step on", { key: "E", className: "btn-primary wp-wide" })}
    <p class="wp-row-name" id="wpCallName">Call out what's lit</p>
    <div class="wp-row wp-row-four" role="group" aria-labelledby="wpCallName">${calls}</div>
    <p class="wp-tries" data-tries></p>`;
}

// Shooting, the Claimer and the Brand, running and the countdown calls.
function damagePanelHtml() {
  let runs = "";
  for (let side = 0; side < 3; side += 1) {
    runs += buttonHtml("run", side, SIDE_LABELS[side], { key: String(side + 1) });
  }
  return `
    <p class="wp-sees" data-carrier></p>
    ${buttonHtml("boss", null, "Hold to shoot", { key: "Space", className: "btn-primary wp-wide wp-shoot" })}
    ${buttonHtml("grab", null, "Pick up the Claimer", { key: "E", className: "wp-wide wp-hands" })}
    <p class="wp-row-name" id="wpRunName">Run to</p>
    <div class="wp-row" role="group" aria-labelledby="wpRunName">${runs}</div>
    <div class="wp-row wp-row-two" role="group" aria-label="Tell your team how long the Brand has">${buttonHtml("call", 4, "Ten seconds", { key: "T" })}${buttonHtml("call", 5, "Five seconds", { key: "G" })}</div>`;
}

// The three monoliths to hide behind.
function hidePanelHtml() {
  let hides = "";
  for (let side = 0; side < 3; side += 1) {
    hides += buttonHtml("hide", side, "", { key: String(side + 1), className: "wp-hide" });
  }
  return `<p class="wp-sees" data-cover></p><div class="wp-row wp-hides">${hides}</div>`;
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done }) {
  const session = run.session;
  const coop = run.coop;
  const hasCoop = coop !== null && coop !== undefined;
  const isGuest = hasCoop && coop.isHost === false;
  // The player this screen is for: 0 solo, the seat in a party, and for a
  // guest whatever the first view says.
  let myGuardian = 0;
  if (hasCoop && Number.isInteger(coop.guardian)) {
    myGuardian = coop.guardian;
  }

  const root = document.createElement("div");
  root.className = "wp";
  const stepsHtml = PHASE_STEPS.map((step) => {
    return `<li data-step="${step.phase}">${step.word}</li>`;
  }).join("");
  root.innerHTML = `
    <div class="wp-bar">
      <b class="wp-round" data-round></b>
      <ol class="wp-steps" aria-label="Parts of a round">${stepsHtml}</ol>
      <p class="wp-clock"><span data-timer-label></span> <b data-timer></b></p>
      <div class="wp-sound"></div>
    </div>
    <div class="wp-main">
      <div class="wp-left">
        <div class="wp-stage" data-stage>
          <div class="wp-ring" data-ring hidden><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="44" pathLength="100" data-ring-line/></svg><b data-ring-text aria-hidden="true"></b></div>
          <div class="wp-boss">
            <div class="wp-boss-line"><b>Warpriest</b><ul class="wp-stones" data-spent aria-label="Monoliths">${"<li></li>".repeat(3)}</ul></div>
            <div class="wp-health" role="meter" aria-label="The Warpriest's health" aria-valuemin="0" aria-valuemax="100" data-health><i data-health-fill></i><span data-health-gate></span></div>
          </div>
        </div>
        <div class="wp-lines">
          <p class="wp-status" data-status role="status"></p>
          <p class="wp-hint" data-hint aria-live="polite"></p>
        </div>
      </div>
      <div class="wp-right">
        <section class="wp-panel" aria-labelledby="wpPanelTitle">
          <h2 class="wp-panel-title" id="wpPanelTitle" data-panel-title tabindex="-1"></h2>
          <div class="wp-panel-body" data-panel></div>
        </section>
        <div class="wp-lower">
          <section class="wp-card"><h3>Calls</h3><ol class="wp-calls" data-calls></ol></section>
          <section class="wp-card"><h3>Your team</h3><ul class="wp-team" data-team></ul></section>
        </div>
      </div>
    </div>`;
  element.appendChild(root);
  hydrateIcons(root);

  const find = (name) => {
    return root.querySelector(`[data-${name}]`);
  };
  const stageElement = find("stage");
  const statusElement = find("status");
  const hintElement = find("hint");
  const panelElement = find("panel");
  const panelTitleElement = find("panel-title");
  const timerElement = find("timer");
  const timerLabelElement = find("timer-label");
  const ringElement = find("ring");

  /* Sound. */

  const startSettings = getSettings();
  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: SOUND_LEVELS, enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  let isSoundUnlocked = false;
  // Loads the sounds inside a press, once sound is on, so the browser lets them play.
  function unlockSound() {
    if (isSoundUnlocked || getSettings().game_sound !== true) {
      return;
    }
    isSoundUnlocked = true;
    player.preload();
  }
  const soundToggle = createSoundToggle({ hasVolume: false });
  root.querySelector(".wp-sound").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    unlockSound();
  });
  unlockSound();

  /* State of the screen. */

  let view = null;
  let viewArrivedAt = performance.now();
  let statusMessage = "The Warpriest is waiting.";
  let isDestroyed = false;
  let isOverReported = false;
  let drawnPhase = null;
  let drawnListsKey = "";
  // Which news has been said already: each one's code and time.
  let saidNews = new Set();
  // The Brand's countdown words that have been said for the Brand that ends at saidFor.
  let saidFor = null;
  let saidSeconds = new Set();
  // Whether Shoot is held down, and since when the last shot has been gone.
  let heldBy = null;
  // Whether the space bar that is down now went down to shoot.
  let isSpaceForShooting = false;
  let lastShotAt = -10000;
  // A press made while running: { action, until }.
  let keptPress = null;
  // The phase the current press began in. A thumb that comes off Shoot just as the
  // panel changes mustn't press whatever has turned up under it.
  let pressPhase = null;
  let arrivalTimer = 0;

  // Where the game clock is now, in game milliseconds.
  function nowTime() {
    if (!isGuest) {
      return session.elapsed();
    }
    if (view === null) {
      return 0;
    }
    return view.t + (performance.now() - viewArrivedAt);
  }

  // This player's own entry in the view.
  function me() {
    return view.guardians[view.you];
  }

  /* The stage: the drawn picture, then the 3D room in its place. */

  // Somebody pressed a thing on the stage.
  function onStagePress(target) {
    if (target === null || typeof target !== "object" || typeof target.k !== "string") {
      return;
    }
    submit(target);
  }

  let stage = createPicture(stageElement, { isMotionReduced: isMotionReduced(), onPress: onStagePress });

  // Loads the 3D room and swaps it in. Anything that goes wrong leaves the picture.
  async function loadRoom() {
    let room = null;
    const host = document.createElement("div");
    host.className = "wp-room";
    try {
      const module = await import("./warpriest-scene.js");
      if (isDestroyed) {
        return;
      }
      stageElement.prepend(host);
      const quality = roomDetail();
      room = await module.createRoom(host, { quality, isMotionReduced: isMotionReduced(), onPress: onStagePress });
      if (!isDestroyed && room.isWebGl()) {
        if (view !== null) {
          room.update(view, nowTime());
        }
        stage.destroy();
        stage = room;
        stage.setMotionReduced(isMotionReduced());
        warmDestinillionAssets(module.roomFiles(quality));
        return;
      }
    } catch (error) {
      console.warn("[warpriest] the 3D room could not start, so the drawn one stays", error);
    }
    if (room !== null) {
      room.destroy();
    }
    host.remove();
  }
  loadRoom();

  // The 3D room has to know when its box changes size. The drawn one fits itself.
  const resizeWatcher = new ResizeObserver(() => {
    if (typeof stage.resize === "function") {
      stage.resize();
    }
  });
  resizeWatcher.observe(stageElement);

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Re-reads the motion setting and tells the page and the stage.
  function onMotionChange() {
    const isReduced = isMotionReduced();
    root.classList.toggle("is-reduced", isReduced);
    stage.setMotionReduced(isReduced);
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  onMotionChange();

  /* Moves. */

  // Asks the game to move on with the clock if a timer or phase is due.
  function stepClock() {
    if (isGuest) {
      return;
    }
    const due = autoAction(session.state, session.elapsed());
    if (due !== null) {
      session.act(due);
    }
  }

  // Sends one move. Solo and host: stamp it and act it. Guest: ask the host.
  // Returns whether it was taken (a guest only finds out from the next view).
  function send(action) {
    if (view === null || isDestroyed) {
      return false;
    }
    unlockSound();
    if (isGuest) {
      coop.sendIntent(action);
      return true;
    }
    stepClock();
    const isTaken = session.act({ ...action, t: session.elapsed(), g: myGuardian });
    if (isTaken) {
      refresh();
    }
    return isTaken;
  }

  // A press on a button, a key or the stage. One made while running is kept
  // for a moment; one that isn't allowed says why, if there is a why.
  function submit(action) {
    if (view === null) {
      return;
    }
    const waitsForArrival = view.phase === "damage" && action.k !== "call" && me().arriveAt !== null;
    if (waitsForArrival) {
      keptPress = { action, until: nowTime() + KEPT_PRESS_MILLISECONDS };
      return;
    }
    if (action.k === "on" && view.read !== null && view.read.plateBlock !== null) {
      say(PLATE_BLOCK_LINES[view.read.plateBlock]);
      return;
    }
    if (action.k === "boss" && view.damage !== null && !view.damage.isInAura) {
      say("You can only hurt him next to the Brand.");
      return;
    }
    if (action.k === "hide" && view.monoliths[action.n].isSpent) {
      say(`The ${SIDE_WORDS[action.n]} monolith's gone.`);
      return;
    }
    if (send(action)) {
      if (action.k === "foe" || action.k === "guard" || action.k === "boss") {
        lastShotAt = performance.now();
      }
      if (action.k === "on" || action.k === "off" || action.k === "grab") {
        player.play("deposit");
      }
    }
  }

  // Tries a kept press once the player has arrived, and forgets it when it's too old.
  function tryKeptPress() {
    if (keptPress === null || me().arriveAt !== null) {
      return;
    }
    const kept = keptPress;
    keptPress = null;
    if (nowTime() <= kept.until) {
      submit(kept.action);
    }
  }

  // What Shoot does now: { action, gap } or null when there's nothing to shoot.
  // It goes for the nearest foe, the Blightguard on your own side, or the Warpriest.
  function shotNow() {
    if (view.phase === "clear") {
      const own = me().side;
      const standing = view.foes.filter((foe) => {
        return foe.hits > 0;
      });
      standing.sort((first, second) => {
        const nearer = Math.abs(first.side - own) - Math.abs(second.side - own);
        if (nearer !== 0) {
          return nearer;
        }
        return first.index - second.index;
      });
      if (standing.length === 0) {
        return null;
      }
      return { action: { k: "foe", n: standing[0].index }, gap: SMALL_SHOT_MILLISECONDS };
    }
    if (view.damage === null || !me().isAlive || me().arriveAt !== null) {
      return null;
    }
    const isGuardHere = view.damage.guard !== null && view.damage.guard.side === me().side;
    if (isGuardHere && !me().hasBrand) {
      return { action: { k: "guard" }, gap: SMALL_SHOT_MILLISECONDS };
    }
    if (view.damage.isInAura) {
      return { action: { k: "boss" }, gap: BOSS_SHOT_MILLISECONDS };
    }
    return null;
  }

  // Fires the next shot of a held button if enough time has gone by.
  function shootIfReady() {
    if (view === null || isDestroyed) {
      return;
    }
    const shot = shotNow();
    if (shot === null) {
      return;
    }
    let gap = shot.gap;
    if (isGuest) {
      gap += GUEST_EXTRA_MILLISECONDS;
    }
    const now = performance.now();
    if (now - lastShotAt < gap) {
      return;
    }
    if (send(shot.action)) {
      lastShotAt = now;
    }
  }

  // Starts shooting for as long as a pointer or the space bar is held.
  function startHold(source) {
    heldBy = source;
    root.classList.add("is-shooting");
    shootIfReady();
  }
  function stopHold() {
    heldBy = null;
    root.classList.remove("is-shooting");
  }
  const holdTimer = window.setInterval(() => {
    if (heldBy !== null) {
      shootIfReady();
    }
  }, HOLD_CHECK_MILLISECONDS);

  // What the one "hands" button does now: pick up the Claimer or take the Brand with it. Null for nothing.
  function handsAct() {
    if (view.damage === null || !me().isAlive) {
      return null;
    }
    if (view.damage.canTake) {
      return "take";
    }
    if (view.damage.claimerAt === me().side && me().arriveAt === null && !me().hasBrand) {
      return "grab";
    }
    return null;
  }

  // Whether this player stands on the middle plate only to look.
  function isLooking() {
    return view.read !== null && me().isOnPlate && !view.read.heldSides.includes(me().side);
  }

  /* What gets said. */

  // Puts a line in the status, where a screen reader hears it.
  function say(text) {
    statusMessage = text;
    setText(statusElement, text);
  }

  // The name of a player, and whether it is this one.
  function nameOf(guardian) {
    const entry = view.guardians[guardian];
    if (entry === undefined) {
      return "Someone";
    }
    return entry.name;
  }

  // What a line calls a player in the middle of a sentence: "you" or their name.
  function whoIs(guardian) {
    if (guardian === view.you) {
      return "you";
    }
    return nameOf(guardian);
  }

  // "You've got the Brand" or "Ana's got the Brand".
  function hasGotLine(guardian, thing) {
    if (guardian === view.you) {
      return `You've got ${thing}.`;
    }
    return `${nameOf(guardian)}'s got ${thing}.`;
  }

  // The reason the run was lost, in words.
  function lossLine() {
    let line = "The whole team went down.";
    if (view.result !== null) {
      for (const entry of view.result.rounds) {
        if (entry.outcome === "wipe" && Object.hasOwn(LOSS_LINES, entry.reason)) {
          line = LOSS_LINES[entry.reason];
        }
      }
    }
    return line;
  }

  // The line for one piece of news.
  function newsLine(entry) {
    const sideWord = SIDE_WORDS[entry.side];
    const lines = {
      roundStarted: `Round ${view.round + 1}. Here they come.`,
      readingOpen: "All clear. The plates are awake.",
      sequenceStarted: "Glyph sequence started.",
      plateHeld: `Good. The ${sideWord} plate's held.`,
      readingFailed: "Wrong plate. Start again.",
      worthy: `The Warpriest deems you worthy. ${hasGotLine(entry.guardian, "the Brand")}`,
      guard: `Blightguard ${SIDE_PLACES[entry.side]}!`,
      claimerDropped: `Claimer down ${SIDE_PLACES[entry.side]}.`,
      claimerTaken: hasGotLine(entry.guardian, "a Claimer"),
      claimSoon: `${nameOf(entry.guardian)}'s about to take the Brand from ${whoIs(entry.from)}.`,
      brandTaken: `${nameOf(entry.guardian)} took the Brand from ${whoIs(entry.from)}.`,
      brandBurnt: `The Brand ran out on ${nameOf(entry.guardian)}.`,
      oculus: "The Warpriest calls upon the Oculus!",
      survived: "You made it through.",
      defeated: "The Warpriest's down. You did it!",
      wiped: lossLine(),
    };
    if (entry.guardian === view.you) {
      lines.sequenceStarted = "Glyph sequence started. Have a look.";
      lines.brandBurnt = "The Brand ran out on you.";
      lines.claimerTaken = "You've got the Claimer. Go and take the Brand!";
      lines.brandTaken = `You took the Brand from ${whoIs(entry.from)}.`;
    }
    if (entry.code === "claimSoon" && entry.from === view.you) {
      lines.claimSoon = `${nameOf(entry.guardian)}'s about to take the Brand from you. Stay put!`;
    }
    if (entry.code === "oculus") {
      const left = monolithsLeft(view);
      if (left.length === 1) {
        lines.oculus = `The Warpriest calls upon the Oculus! Only the ${listOfSides(left)} monolith's left.`;
      } else if (left.length > 1) {
        lines.oculus = `The Warpriest calls upon the Oculus! Still up: ${listOfSides(left)}.`;
      }
    }
    return lines[entry.code];
  }

  const NEWS_SOUNDS = {
    plateHeld: "deposit",
    readingFailed: "wrong",
    worthy: "fuse",
    claimerDropped: "leave",
    claimerTaken: "pickup",
    claimSoon: "tick",
    brandTaken: "fuse",
    oculus: "blast",
    survived: "complete",
    defeated: "activity-complete",
    wiped: "wipe",
  };

  // Says everything that is new since the last view.
  function announceNews() {
    const known = new Set();
    for (const entry of view.news) {
      const key = `${entry.code}:${entry.at}`;
      known.add(key);
      if (saidNews.has(key)) {
        continue;
      }
      const line = newsLine(entry);
      if (line !== undefined) {
        say(line);
      }
      if (Object.hasOwn(NEWS_SOUNDS, entry.code)) {
        player.play(NEWS_SOUNDS[entry.code]);
      }
    }
    saidNews = known;
  }

  // Says when a bot starts to stand in for somebody who does nothing, and when you're back.
  function announceAway(before, next) {
    if (before === null) {
      return;
    }
    next.guardians.forEach((member, index) => {
      if (member.isAway === before.guardians[index].isAway || next.phase === "done") {
        return;
      }
      if (member.isYou && member.isAway) {
        say("Still there? A bot's playing for you until you make a move.");
      } else if (member.isYou) {
        say("Welcome back! Your guardian's yours again.");
      } else if (member.isAway) {
        say(`${member.name} isn't moving, so a bot's standing in.`);
      }
    });
  }

  // Tells the Brand's holder, once each, that ten and five seconds are left.
  function announceBrand(left) {
    if (view.timer.endsAt !== saidFor) {
      saidFor = view.timer.endsAt;
      saidSeconds = new Set();
    }
    for (const [seconds, line] of [[10, "Ten seconds left on your Brand."], [5, "Five seconds!"]]) {
      if (left <= seconds * 1000 && left > (seconds - 2) * 1000 && !saidSeconds.has(seconds)) {
        saidSeconds.add(seconds);
        // Somebody is about to take it, and that has just been said. It matters more.
        if (!view.damage.isClaimCalled) {
          say(line);
        }
      }
    }
    // One tick for each of the last seconds.
    const second = Math.ceil(left / 1000);
    if (second >= 1 && second <= LOW_SECONDS && !saidSeconds.has(`tick ${second}`)) {
      saidSeconds.add(`tick ${second}`);
      player.play("tick");
    }
  }

  /* Drawing. */

  // Reads the newest view (solo and host), then draws it.
  function refresh() {
    if (isDestroyed) {
      return;
    }
    if (isGuest) {
      draw();
      return;
    }
    stepClock();
    acceptView(viewFor(session.state, myGuardian, session.elapsed()));
  }

  // Takes a new view: says what changed, draws it and books a look at the
  // moment the player stops running.
  function acceptView(next) {
    if (isDestroyed || next === null || next === undefined) {
      return;
    }
    const before = view;
    view = next;
    viewArrivedAt = performance.now();
    myGuardian = view.you;
    announceNews();
    announceAway(before, view);
    draw();
    clearTimeout(arrivalTimer);
    if (me().arriveAt !== null) {
      arrivalTimer = window.setTimeout(refresh, Math.max(0, me().arriveAt - nowTime()) + 10);
    }
    tryKeptPress();
  }

  // Draws the whole screen from `view`.
  function draw() {
    if (view === null) {
      return;
    }
    root.setAttribute("data-phase", view.phase);
    root.setAttribute("data-side", SIDE_WORDS[me().side]);
    stage.update(view, nowTime());
    drawBar();
    drawBoss();
    drawPanel();
    drawLists();
    setText(statusElement, statusMessage);
    setText(hintElement, hintText());
    reportOver();
  }

  // The hint for now, with its side filled in.
  function hintText() {
    if (view.hint === null) {
      return "";
    }
    let line = HINT_FALLBACK;
    if (Object.hasOwn(HINT_LINES, view.hint)) {
      line = HINT_LINES[view.hint];
    }
    // The rules already count a runner as hiding. The player isn't there yet.
    if (view.hint === "stayHidden" && me().hiddenAt === null) {
      line = HINT_LINES.running;
    }
    let side = me().side;
    if (view.hint === "goToGuard" && view.damage !== null) {
      side = view.damage.claimerAt;
      if (view.damage.guard !== null) {
        side = view.damage.guard.side;
      } else {
        line = "There's a Brand Claimer {place}. Grab it and you can take the Brand.";
      }
    }
    if (view.damage !== null) {
      const holder = view.guardians[view.damage.holder];
      let holderSide = holder.side;
      if (holder.to !== null) {
        holderSide = holder.to;
      }
      const carrier = view.guardians.findIndex((member) => {
        return member.hasClaimer;
      });
      line = line.replace("{holder}", () => {
        return holder.name;
      }).replace("{holderPlace}", SIDE_PLACES[holderSide]).replace("{carrier}", () => {
        return nameOf(carrier);
      });
    }
    return line.replace("{side}", SIDE_WORDS[side]).replace("{place}", SIDE_PLACES[side]);
  }

  // The round, the steps, the timer and the Brand's ring.
  function drawBar() {
    setText(find("round"), `Round ${view.round + 1} of ${view.rounds}`);
    for (const step of root.querySelectorAll("[data-step]")) {
      if (step.getAttribute("data-step") === view.phase) {
        step.setAttribute("aria-current", "step");
      } else {
        step.removeAttribute("aria-current");
      }
    }
    let timerText = "";
    let label = "";
    let isLow = false;
    let isMyBrand = false;
    if (view.timer !== null) {
      const left = view.timer.endsAt - nowTime();
      timerText = clockText(left);
      label = TIMER_WORDS[view.timer.kind];
      isLow = left <= LOW_SECONDS * 1000 && view.timer.kind !== "break";
      if (view.timer.kind === "brand") {
        isMyBrand = true;
        announceBrand(left);
        find("ring-line").style.strokeDashoffset = String(100 - Math.max(0, Math.min(100, left / 200)));
        setText(find("ring-text"), String(Math.max(0, Math.ceil(left / 1000))));
      }
    }
    ringElement.hidden = !isMyBrand;
    ringElement.classList.toggle("is-low", isLow);
    timerElement.classList.toggle("is-low", isLow);
    setText(timerElement, timerText);
    setText(timerLabelElement, label);
  }

  // The Warpriest's health, the mark he can't drop below this round, and the monoliths.
  function drawBoss() {
    const share = (view.boss.health / view.boss.fullHealth) * 100;
    const healthElement = find("health");
    healthElement.setAttribute("aria-valuenow", String(Math.round(share)));
    find("health-fill").style.width = `${share}%`;
    const gateElement = find("health-gate");
    gateElement.hidden = view.boss.gate === 0;
    gateElement.style.left = `${(view.boss.gate / view.boss.fullHealth) * 100}%`;
    const list = find("spent");
    const spent = [];
    Array.from(list.children).forEach((item, side) => {
      const isSpent = view.monoliths[side].isSpent;
      let word = "standing";
      if (isSpent) {
        word = "gone";
        spent.push(SIDE_WORDS[side]);
      }
      item.classList.toggle("is-spent", isSpent);
      item.setAttribute("aria-label", `${SIDE_LABELS[side]} monolith, ${word}`);
    });
    list.setAttribute("data-spent", spent.join(","));
  }

  // Changes one button's words and whether it can be used. A button that can't
  // be used keeps the focus, so it's marked and not switched off.
  function setButton(button, label, isUsable) {
    setText(button.querySelector(".wp-btn-text"), label);
    button.setAttribute("aria-disabled", String(!isUsable));
  }

  // Builds the panel when a new phase starts, then brings it up to date.
  function drawPanel() {
    if (view.phase !== drawnPhase) {
      buildPanel();
    }
    if (view.phase === "clear") {
      updateClearPanel();
    } else if (view.phase === "read") {
      updateReadPanel();
    } else if (view.phase === "damage") {
      updateDamagePanel();
    } else if (view.phase === "oculus") {
      updateHidePanel();
    }
  }

  // Puts the new phase's panel in place. The keyboard focus moves to the
  // panel's heading if it was in the old panel or nowhere, or straight to Start or the score.
  function buildPanel() {
    drawnPhase = view.phase;
    const focused = document.activeElement;
    const isFocusHere = panelElement.contains(focused) || focused === panelTitleElement;
    // The name window that opened the game still has the focus when it has just closed.
    const isFocusNowhere = focused === null || focused === document.body || focused.closest(".modal-backdrop") !== null;
    setText(panelTitleElement, PANEL_TITLES[view.phase]);
    if (view.phase === "intro") {
      panelElement.innerHTML = `<p class="wp-lead">Three plates, one Brand and a Warpriest who doesn't like visitors.</p>${introStepsHtml()}${buttonHtml("go", RULES_VERSION, "Start", { key: "Enter", className: "btn-primary wp-wide" })}`;
    } else if (view.phase === "clear") {
      panelElement.innerHTML = clearPanelHtml();
    } else if (view.phase === "read") {
      panelElement.innerHTML = readPanelHtml();
    } else if (view.phase === "damage") {
      panelElement.innerHTML = damagePanelHtml();
    } else if (view.phase === "oculus") {
      panelElement.innerHTML = hidePanelHtml();
    } else if (view.phase === "break") {
      const left = monolithsLeft(view).length;
      let lead = `Monoliths left to hide behind: ${left}.`;
      if (left === 0) {
        lead = "No monoliths left. It's him or you now.";
      }
      panelElement.innerHTML = `<p class="wp-lead">${lead}</p>`;
    } else {
      let lead = lossLine();
      if (view.result.isWon) {
        lead = "The Warpriest's down, and the way out is open.";
        setText(panelTitleElement, "You did it!");
      }
      panelElement.innerHTML = `<p class="wp-lead">${lead}</p>${buttonHtml("done", null, "See your score", { className: "btn-primary wp-wide" })}`;
    }
    if (view.phase !== "clear" && view.phase !== "damage") {
      stopHold();
    }
    if (!isFocusHere && !isFocusNowhere) {
      return;
    }
    const mainButton = panelElement.querySelector('[data-act="go"], [data-act="done"]');
    if (mainButton !== null) {
      mainButton.focus({ preventScroll: true });
    } else {
      panelTitleElement.focus({ preventScroll: true });
    }
  }

  function updateClearPanel() {
    for (const group of panelElement.querySelectorAll("[data-group]")) {
      const isYours = Number(group.getAttribute("data-group")) === me().side;
      group.classList.toggle("is-yours", isYours);
      let word = "";
      if (isYours) {
        word = "you";
      }
      setText(group.querySelector("[data-yours]"), word);
    }
    for (const button of panelElement.querySelectorAll('[data-act="foe"]')) {
      const foe = view.foes[Number(button.getAttribute("data-n"))];
      let label = "Wizard";
      if (foe.kind === "knight") {
        label = "Knight";
      }
      if (foe.hits > 0) {
        label += ` ${foe.hits}`;
      }
      button.classList.toggle("is-down", foe.hits === 0);
      setButton(button, label, foe.hits > 0);
      let spoken = `${label}, ${SIDE_WORDS[foe.side]}, hits left ${foe.hits}`;
      if (foe.hits === 0) {
        spoken = `${label}, ${SIDE_WORDS[foe.side]}, down`;
      }
      button.setAttribute("aria-label", spoken);
    }
  }

  // What this player can see from the plate they stand on, in words.
  function seesText() {
    const sees = view.read.sees;
    if (sees === null) {
      if (view.read.plateBlock === null && me().side === 1 && !view.read.isStarted) {
        return "You can't see any backs from here. Step on to look.";
      }
      return "You're off your plate, so you can't see any glow.";
    }
    const seen = sees.map((entry) => {
      return entry.side;
    });
    const lit = sees.find((entry) => {
      return entry.isLit;
    });
    let ending = "Nothing's lit.";
    if (lit !== undefined) {
      ending = `${SIDE_LABELS[lit.side]} is lit.`;
      if (view.monoliths[lit.side].isSpent) {
        ending = `${SIDE_LABELS[lit.side]} is lit, though that monolith's gone.`;
      }
    }
    let noun = "monolith";
    if (seen.length > 1) {
      noun = "monoliths";
    }
    return `You can see the ${listOfSides(seen)} ${noun}. ${ending}`;
  }

  function updateReadPanel() {
    const seesElement = find("sees");
    setText(seesElement, seesText());
    let seesCode = "";
    if (view.read.sees !== null) {
      seesCode = view.read.sees.map((entry) => {
        return `${SIDE_WORDS[entry.side]}:${Number(entry.isLit)}`;
      }).join(",");
    }
    seesElement.setAttribute("data-sees", seesCode);
    const stepButton = panelElement.querySelector('[data-act="on"], [data-act="off"]');
    if (isLooking()) {
      stepButton.setAttribute("data-act", "off");
      setButton(stepButton, "Step off", true);
    } else {
      stepButton.setAttribute("data-act", "on");
      let label = `Step on the ${SIDE_WORDS[me().side]} plate`;
      if (me().isOnPlate) {
        label = `Holding the ${SIDE_WORDS[me().side]} plate`;
      }
      setButton(stepButton, label, view.read.plateBlock === null);
    }
    for (const button of panelElement.querySelectorAll('[data-act="call"]')) {
      button.setAttribute("aria-disabled", String(!me().isAlive));
    }
    let word = "tries";
    if (view.read.failsLeft === 1) {
      word = "try";
    }
    let heldText = "No plates held yet.";
    if (view.read.heldSides.length > 0) {
      heldText = `Held: ${view.read.heldSides.map((side) => {
        return SIDE_WORDS[side];
      }).join(", then ")}.`;
    }
    setText(find("tries"), `${heldText} ${view.read.failsLeft} ${word} left.`);
  }

  // Where this player should run to next, and the word for it on that button: { side, word }, or
  // null. With the Claimer that's the Brand, and without it the Blightguard or the Claimer.
  function runGoal() {
    const damage = view.damage;
    if (!me().isAlive || me().hasBrand) {
      return null;
    }
    if (me().hasClaimer) {
      return { side: view.guardians[damage.holder].side, word: "Brand" };
    }
    if (damage.guard !== null) {
      return { side: damage.guard.side, word: "Guard" };
    }
    if (damage.claimerAt !== null) {
      return { side: damage.claimerAt, word: "Claimer" };
    }
    return null;
  }

  function updateDamagePanel() {
    const damage = view.damage;
    let carrierText = `${nameOf(damage.holder)}'s got the Brand ${SIDE_PLACES[view.guardians[damage.holder].side]}. Claimers left: ${damage.claimsLeft}.`;
    if (damage.holder === view.you) {
      carrierText = `You've got the Brand. Claimers left: ${damage.claimsLeft}.`;
    }
    setText(find("carrier"), carrierText);
    const shot = shotNow();
    let label = "Too far from the Brand";
    if (me().arriveAt !== null) {
      label = "Running";
    } else if (shot !== null) {
      label = "Hold to shoot the Warpriest";
      if (shot.action.k === "guard") {
        label = "Hold to shoot the Blightguard";
      }
    }
    setButton(panelElement.querySelector(".wp-shoot"), label, shot !== null);
    const handsButton = panelElement.querySelector(".wp-hands");
    const act = handsAct();
    const words = { take: `Take the Brand from ${nameOf(damage.holder)}`, grab: "Pick up the Claimer" };
    if (act === null) {
      let idle = "Nothing to pick up yet";
      if (me().hasClaimer) {
        idle = `Run to ${nameOf(damage.holder)} first`;
      }
      if (me().hasBrand) {
        idle = "A Claimer has to take it from you";
        if (damage.claimsLeft === 0) {
          idle = "No more Claimers this round";
        }
      }
      setButton(handsButton, idle, false);
    } else {
      handsButton.setAttribute("data-act", act);
      setButton(handsButton, words[act], true);
    }
    handsButton.classList.toggle("is-ready", act !== null);
    const goal = runGoal();
    for (const button of panelElement.querySelectorAll('[data-act="run"]')) {
      const side = Number(button.getAttribute("data-n"));
      let runLabel = SIDE_LABELS[side];
      if (side === me().side && me().arriveAt === null) {
        runLabel += " (here)";
      } else if (goal !== null && side === goal.side) {
        runLabel += ` (${goal.word})`;
      }
      button.classList.toggle("is-goal", goal !== null && side === goal.side && me().arriveAt === null && side !== me().side);
      setButton(button, runLabel, me().isAlive && me().arriveAt === null && side !== me().side);
    }
    for (const button of panelElement.querySelectorAll('[data-act="call"]')) {
      button.setAttribute("aria-disabled", String(!me().hasBrand));
    }
  }

  function updateHidePanel() {
    const left = monolithsLeft(view);
    let coverText = "Pick the same monolith as your team. Each one only works once.";
    if (left.length === 0) {
      coverText = "Every monolith's gone.";
    }
    setText(find("cover"), coverText);
    for (const button of panelElement.querySelectorAll('[data-act="hide"]')) {
      const side = Number(button.getAttribute("data-n"));
      const isSpent = view.monoliths[side].isSpent;
      const isMine = me().hiddenAt === side || (me().to === side && me().arriveAt !== null);
      const others = view.guardians.filter((member) => {
        return !member.isYou && member.isAlive && (member.hiddenAt === side || member.to === side);
      }).length;
      let label = `Hide ${SIDE_WORDS[side]}`;
      if (isSpent) {
        label = `${SIDE_LABELS[side]}, gone`;
      } else if (me().hiddenAt === side) {
        label = "Hidden";
      } else if (isMine) {
        label = "Running";
      }
      if (others > 0) {
        label += `, ${others} there`;
      }
      button.classList.toggle("is-spent", isSpent);
      button.classList.toggle("is-mine", isMine);
      setButton(button, label, !isSpent && !isMine && me().isAlive);
    }
  }

  // The calls, newest first, and the team. Only redrawn when they changed.
  function drawLists() {
    const key = JSON.stringify([view.calls, view.guardians, view.phase]);
    if (key === drawnListsKey) {
      return;
    }
    drawnListsKey = key;
    let callsHtml = `<li class="muted">Nobody's said anything yet.</li>`;
    if (view.calls.length > 0) {
      callsHtml = view.calls.slice(-4).reverse().map((call) => {
        let who = nameOf(call.from);
        if (call.from === view.you) {
          who = "You";
        }
        return `<li><span>${escapeHtml(who)}</span> <b>${CALL_WORDS[call.words]}</b></li>`;
      }).join("");
    }
    find("calls").innerHTML = callsHtml;
    find("team").innerHTML = view.guardians.map((member, index) => {
      let where = SIDE_LABELS[member.side];
      if (member.to !== null) {
        where = `Off to the ${SIDE_WORDS[member.to]}`;
      }
      const notes = [where];
      if (!member.isAlive) {
        notes[0] = "Down";
      }
      if (member.hasBrand) {
        notes.push("Brand");
      }
      if (member.hasClaimer) {
        notes.push("Claimer");
      }
      let tag = "";
      if (member.isYou) {
        if (member.name !== "You") {
          tag = " (you)";
        }
      } else if (!member.isHuman) {
        tag = " (bot)";
      }
      if (member.isAway) {
        tag += " (away)";
      }
      let className = `wp-mate-row is-coat-${index}`;
      if (!member.isAlive) {
        className += " is-down";
      }
      return `<li class="${className}"><span class="wp-coat" aria-hidden="true">${index + 1}</span><span><b>${escapeHtml(member.name)}</b>${tag}<small>${notes.join(", ")}</small></span></li>`;
    }).join("");
    announceCalls();
  }

  // Reads a teammate's newest call out to a screen reader, once.
  let lastCallKey = "";
  function announceCalls() {
    const newest = view.calls[view.calls.length - 1];
    if (newest === undefined) {
      return;
    }
    const key = `${newest.from}:${newest.at}`;
    if (key === lastCallKey) {
      return;
    }
    lastCallKey = key;
    if (newest.from !== view.you) {
      say(`${nameOf(newest.from)}: ${CALL_WORDS[newest.words].toLowerCase()}!`);
    }
  }

  // Tells the host once that the game is over (so the score is sent and the
  // server's clock stops).
  function reportOver() {
    if (isOverReported || view.phase !== "done") {
      return;
    }
    isOverReported = true;
    stopHold();
    over();
  }

  /* Buttons. */

  // The button under an event, if it can be used.
  function buttonOf(event) {
    const button = event.target.closest("[data-act]");
    if (button === null || !panelElement.contains(button)) {
      return null;
    }
    return button;
  }

  function rememberPressPhase() {
    if (view !== null) {
      pressPhase = view.phase;
    }
  }
  // Shoot starts on the way down, so holding it keeps shooting.
  function onPointerDown(event) {
    const button = buttonOf(event);
    if (button === null || event.button !== 0 || !button.classList.contains("wp-shoot")) {
      return;
    }
    startHold("pointer");
  }
  function onPointerEnd() {
    if (heldBy === "pointer") {
      stopHold();
    }
  }
  // A mouse press doesn't take the focus, so Space still shoots afterwards
  // and doesn't press the last button again.
  function onMouseDown(event) {
    if (buttonOf(event) !== null) {
      event.preventDefault();
    }
  }
  // Holding a button on a phone would open the browser's own menu.
  function onContextMenu(event) {
    if (buttonOf(event) !== null) {
      event.preventDefault();
    }
  }
  function onClick(event) {
    const button = buttonOf(event);
    if (button === null) {
      return;
    }
    const isFromPointer = event.detail > 0;
    if (isFromPointer && pressPhase !== view.phase) {
      return;
    }
    const act = button.getAttribute("data-act");
    if (act === "done") {
      done();
      return;
    }
    if (button.classList.contains("wp-shoot")) {
      // A pointer has already shot on the way down. A click with no pointer
      // behind it comes from the keyboard or a screen reader.
      if (!isFromPointer) {
        shootIfReady();
      }
      return;
    }
    const isBlocked = button.getAttribute("aria-disabled") === "true";
    if (isBlocked && act !== "on" && act !== "run") {
      return;
    }
    const action = { k: act };
    if (button.hasAttribute("data-n")) {
      action.n = Number(button.getAttribute("data-n"));
    }
    submit(action);
  }
  panelElement.addEventListener("pointerdown", onPointerDown);
  panelElement.addEventListener("mousedown", onMouseDown);
  panelElement.addEventListener("contextmenu", onContextMenu);
  panelElement.addEventListener("click", onClick);
  window.addEventListener("pointerdown", rememberPressPhase, true);
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  window.addEventListener("blur", stopHold);

  /* Keys. */

  // Whether the keyboard belongs to something else now: a text field, a
  // shortcut, an open window, or another page of the site.
  function isKeyForSomethingElse(event) {
    if (!isInSight(root) || event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    if (document.querySelector(".modal-backdrop:not(.hidden)") !== null) {
      return true;
    }
    return event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]") !== null;
  }

  // Whether Space or Enter should press the focused control as usual. Shoot is
  // the exception, since holding it has to work.
  function isOnOtherControl(event) {
    if (!(event.target instanceof Element)) {
      return false;
    }
    const control = event.target.closest("button, a, summary, [role=switch]");
    return control !== null && !control.classList.contains("wp-shoot");
  }

  // The move a number key makes in this phase, or null.
  function numberKeyAction(number) {
    if (view.phase === "clear" && number >= 1 && number <= 9) {
      return { k: "foe", n: number - 1 };
    }
    if (number >= 1 && number <= 3) {
      if (view.phase === "damage") {
        return { k: "run", n: number - 1 };
      }
      if (view.phase === "oculus") {
        return { k: "hide", n: number - 1 };
      }
    }
    return null;
  }

  // The move a letter key makes in this phase, or null.
  function letterKeyAction(letter) {
    if (view.phase === "read") {
      if (letter === "e") {
        if (isLooking()) {
          return { k: "off" };
        }
        return { k: "on" };
      }
      const words = ["a", "s", "d", "f"].indexOf(letter);
      if (words >= 0) {
        return { k: "call", n: words };
      }
    }
    if (view.phase === "damage") {
      if (letter === "e" && handsAct() !== null) {
        return { k: handsAct() };
      }
      if (letter === "t" && me().hasBrand) {
        return { k: "call", n: 4 };
      }
      if (letter === "g" && me().hasBrand) {
        return { k: "call", n: 5 };
      }
    }
    return null;
  }

  function onKeyDown(event) {
    if (view === null || isKeyForSomethingElse(event)) {
      return;
    }
    if (event.key === " ") {
      // Space still down from shooting mustn't press what the focus has moved to since.
      if (event.repeat && isSpaceForShooting) {
        event.preventDefault();
        return;
      }
      if (isOnOtherControl(event) || (view.phase !== "clear" && view.phase !== "damage")) {
        return;
      }
      event.preventDefault();
      if (!event.repeat && heldBy === null) {
        isSpaceForShooting = true;
        startHold("key");
      }
      return;
    }
    if (event.repeat) {
      return;
    }
    if (event.key === "Enter") {
      if (view.phase === "intro" && !isOnOtherControl(event)) {
        event.preventDefault();
        submit({ k: "go", n: RULES_VERSION });
      }
      return;
    }
    let action = letterKeyAction(event.key.toLowerCase());
    if (/^[1-9]$/.test(event.key)) {
      action = numberKeyAction(Number(event.key));
    }
    if (action !== null) {
      event.preventDefault();
      submit(action);
    }
  }
  function onKeyUp(event) {
    if (event.key === " " && isSpaceForShooting) {
      isSpaceForShooting = false;
      event.preventDefault();
      if (heldBy === "key") {
        stopHold();
      }
    }
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  /* Start. */

  let stopListening = null;
  if (isGuest) {
    stopListening = coop.onView(acceptView);
  } else {
    // A guest's move, taken by the host, shows here straight away too.
    stopListening = session.on("change", () => {
      if (!isDestroyed) {
        acceptView(viewFor(session.state, myGuardian, session.elapsed()));
      }
    });
    refresh();
  }
  const tickTimer = window.setInterval(refresh, TICK_MILLISECONDS);

  return {
    // Stops the timers and listeners and takes the screen away.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      window.clearInterval(tickTimer);
      window.clearInterval(holdTimer);
      clearTimeout(arrivalTimer);
      if (typeof stopListening === "function") {
        stopListening();
      }
      window.removeEventListener("pointerdown", rememberPressPhase, true);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", stopHold);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      resizeWatcher.disconnect();
      stopFollowingSettings();
      soundToggle.destroy();
      player.dispose();
      stage.destroy();
      root.remove();
    },
  };
}
