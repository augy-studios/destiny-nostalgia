// The play screen of The Vault, after the fourth encounter of the raid Last Wish. It draws
// only from the plain "view" that viewFor() in js/games/the-vault-view.js gives for one
// player, so nobody is ever shown what they couldn't see from where they stand.
//
// The panel's buttons can play the whole game. Above them is the stage: the 3D room from
// the-vault-scene.js, or a still picture with labelled chips when there's no WebGL.
//
// Where views come from:
// - Solo, or the co-op host: viewFor(session.state, myGuardian, session.elapsed())
//   every 200 ms and after every change. The same loop asks autoAction()
//   whether the clock moves the game on, and acts what it returns.
// - A co-op guest: no session. run.coop.onView() delivers each view, and moves go
//   to run.coop.sendIntent() without a time or a guardian (the host stamps them).
//
// Remembering the symbols is the game, so the screen never keeps one after you've left its
// plate. The Pen and Ant notes are the only notebook.
//
// The status line on the screen isn't read out by itself. What a screen reader hears goes to two
// hidden lines, one polite and one urgent, so that nothing is ever said twice.
//
// Test hooks: data-act on every button (with data-place, data-need, data-symbol or data-n),
// data-status, data-timer, data-essence ("P", "A" or empty), data-stacks, data-place-now,
// data-lock with data-left, data-middle and data-right, data-radar (0 to 2), data-tile (0 to 2)
// with data-mark, data-cleansed and data-blown. A button that can't be used now has
// aria-disabled="true".

import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundLoop } from "./sound-loop.js";
import { createSoundToggle } from "../sound-toggle.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { escapeHtml, hydrateIcons, isInSight } from "../ui.js";
import { ANTUMBRA, autoAction, ESSENCE_STACKS, PENUMBRA, PLACE_NAMES, SYMBOL_NAMES, viewFor } from "../games/the-vault.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";
import { symbolHtml } from "./the-vault-art.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";

// The sounds and how loud each one plays (0 to 1) before the master volume. They are
// stand-ins until the raid's own are picked (sounds/the-vault/CREDITS.md).
const SOUND_LEVELS = {
  "lock-start": 0.5,
  "eye-spawn": 0.35,
  shot: 0.35,
  hit: 0.3,
  "taken-death": 0.6,
  "essence-pickup": 0.6,
  "essence-stack": 0.6,
  barrier: 0.6,
  "knight-roar": 0.45,
  "sword-in": 0.8,
  "sword-hold": 0.5,
  cleanse: 0.6,
  "essence-explosion": 0.6,
  "light-fades": 0.5,
  beam: 0.6,
  "vault-open": 0.7,
  wipe: 0.7,
};

// The low knocking clock that runs through the whole encounter: which part of the file repeats, in seconds.
const CLOCK_SOUND = { file: "/sounds/the-vault/clock.mp3", level: 0.8, from: 0.25, to: 8.4706 };

// How often the screen asks autoAction and refreshes the view.
const TICK_MILLISECONDS = 200;
// How often a held Shoot looks whether the next shot can go, and the time between its shots.
const HOLD_CHECK_MILLISECONDS = 50;
const SHOT_MILLISECONDS = 300;
// A press while running is kept this long and tried on arrival.
const KEPT_PRESS_MILLISECONDS = 600;
// From this stack on, each one ticks and is drawn in the warning colour.
const WARNING_STACK = 7;
// The round's clock is said out loud when this many seconds are left.
const CLOCK_WARNINGS = [30, 10];
const LOW_SECONDS = 30;
// In a team: how long before you'd drop the essence for standing still the screen says so.
const DROP_WARNING_MILLISECONDS = 8000;
// A round's clock when it starts, in milliseconds.
const ROUND_MILLISECONDS = 180000;
// How long the hidden lines for screen readers keep their words. They're emptied after that, so
// that the same words count as news when they come again.
const POLITE_MILLISECONDS = 4000;
const URGENT_MILLISECONDS = 1000;

const ESSENCE_WORDS = { P: "Penumbra", A: "Antumbra" };
const PLACE_COUNT = 3;
const SYMBOL_COUNT = SYMBOL_NAMES.length;

// One friendly line for each hint. "{place}" is filled in from the view.
const HINT_LINES = {
  start: "Ready when you are.",
  getUp: "You're down. Back on your feet in a moment.",
  stopStab: "There's a sword in a plate! Get over there and kill that knight.",
  shootKnight: "Might of Riven! Shoot it before it reaches the plate.",
  chooseEssence: "Run it to a plate that needs it. Don't hang on till x10.",
  cleanse: "Your note says this is the one. Use it.",
  shootEye: "There's the Eye of Riven. Take it down.",
  takeEssence: "Grab the Taken Essence.",
  readPlates: "Go and read the other plates.",
  callMiddle: "Call out your middle symbol so the others can check theirs.",
  fetchEssence: "There's Taken Essence at {place}. Somebody go and grab it.",
  yourRun: "Everyone else has run. This one's yours.",
  goToRed: "Radar's red at {place}. Go and deal with it.",
  satOut: "You've done your run. Watch for knights.",
  markPlates: "Worked one out? Note it down so you don't forget.",
  watchRadar: "Nothing yet. Keep an eye on your radar.",
};
const HINT_FALLBACK = "Keep going. You've got this.";

const WIPE_LINES = {
  timer: "Out of time. The vault stays shut.",
  stab: "A knight got its sword in. Team wiped.",
};

/* The start page. */

// The "How to play" text for the game's start page.
export function rulesHtml() {
  const sections = rulesSectionsHtml([
    {
      points: [
        "Three plates lock the vault. Work out which essence each one needs: <b>Penumbra</b> or <b>Antumbra</b>.",
        "Every plate shows three symbols. The <b>middle</b> one is its own.",
        "One of the two beside it is another plate's middle symbol. That's your match.",
        "Match on the <b>left</b>? It needs <b>Penumbra</b>. On the <b>right</b>? <b>Antumbra</b>.",
        "The plates never all need the same one, so two alike gives you the third.",
        "Tap <b>Pen</b> or <b>Ant</b> under a plate's name to note it down.",
      ],
    },
    {
      title: "Then run it",
      points: [
        "Go where your radar's red, shoot the Eye of Riven and grab the Taken Essence.",
        "Check which one you got, run it to a plate that needs it and use it there.",
        "Be quick. At x10 the essence kills you, and the wrong plate blows up in your face.",
        "Three plates cleansed wins the round. Three rounds open the vault.",
      ],
    },
    {
      title: "Watch out",
      points: [
        "Every pick-up sends knights called Might of Riven to the plates. One, then two, then three.",
        "Shoot them. If one holds its sword in a plate too long, it's over.",
        "You get 3:00 a round.",
      ],
    },
    {
      title: "On your own",
      points: ["You read every plate and do every run."],
    },
    {
      title: "With friends (up to 3, bots fill in)",
      points: [
        "You only see the symbols on the plate you're standing on, so talk to each other.",
        "Once you've cleansed a plate, you sit out until the next round, unless an essence lies there for 20 seconds.",
        "Do nothing for 20 seconds with the essence in your hands and you'll drop it for the others.",
      ],
    },
  ]);
  return `${sections}<p class="muted play-rules-credit">Based on The Vault from the Last Wish raid in Destiny 2. Symbol names are the ones players use.</p>`;
}

// Extras under the start panel: the sound control.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "tv-intro";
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

// What a round cost, in a few words.
function slipsText(result) {
  const parts = [];
  for (const [count, one, many] of [[result.wrong, "wrong plate", "wrong plates"], [result.lost, "essence lost", "essences lost"], [result.stabs, "sword in a plate", "swords in plates"]]) {
    if (count === 1) {
      parts.push(`1 ${one}`);
    } else if (count > 1) {
      parts.push(`${count} ${many}`);
    }
  }
  if (parts.length === 0) {
    return "Clean";
  }
  return parts.join(", ");
}

// The last round's plates and what each one needed, after a wipe.
function answersHtml(answers) {
  const items = answers.map((answer, place) => {
    const match = { P: answer.left, A: answer.right }[answer.need];
    const side = { P: "left", A: "right" }[answer.need];
    return `<li><b>${PLACE_NAMES[place]} needed ${ESSENCE_WORDS[answer.need]}</b><span class="tv-answer-lock">${symbolHtml(answer.left)}${symbolHtml(answer.middle, "is-middle")}${symbolHtml(answer.right)}</span><small>${SYMBOL_NAMES[match]} was on the ${side}.</small></li>`;
  }).join("");
  return `<div class="tv-answers"><p>Here's what you needed:</p><ul>${items}</ul></div>`;
}

// The look back on the score page: a row for every round.
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finishedView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  const rows = view.results.map((result, index) => {
    let outcome = "Not played";
    let slips = "";
    let base = 0;
    if (result !== null) {
      base = result.base;
      slips = slipsText(result);
      outcome = "Won";
      if (result.outcome === "wipe") {
        outcome = WIPE_LINES[result.reason];
      }
    }
    return `<tr><td>Round ${index + 1}</td><td>${outcome}</td><td>${slips}</td><td class="num">${base}</td></tr>`;
  }).join("");
  let heading = "How your rounds went";
  if (isShared) {
    heading = "How the rounds went";
  }
  let answers = "";
  if (view.outcome === "wipe" && view.answers !== null) {
    answers = answersHtml(view.answers);
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${heading}</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table play-table">
          <thead><tr><th>Round</th><th>What happened</th><th>Slips</th><th class="num">Base points</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        ${answers}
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

// "Trees", "Stairs and Trees", "Stairs, Trees and Rocks".
function listOfPlaces(places) {
  const words = places.map((place) => {
    return PLACE_NAMES[place];
  });
  if (words.length < 2) {
    return words.join("");
  }
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

// The numbers 0 to 2 for which a test is true.
function placesWhere(isWanted) {
  return [0, 1, 2].filter(isWanted);
}

// How many plates are done.
function countDone(cleansed) {
  return cleansed.filter((isDone) => {
    return isDone;
  }).length;
}

function keyHtml(key) {
  if (key === "") {
    return "";
  }
  return `<kbd class="tv-key" aria-hidden="true">${key}</kbd>`;
}

// One plate's tile: run there, what's known about it, and the two notes.
function tileHtml(place) {
  const name = PLACE_NAMES[place];
  return `
    <section class="tv-tile" data-tile="${place}" aria-label="${name} plate">
      <button class="btn tv-btn tv-run" type="button" data-act="move" data-place="${place}"><span class="tv-btn-text">${name}</span>${keyHtml(String(place + 1))}</button>
      <p class="tv-tile-state" data-tile-state></p>
      <div class="tv-notes" role="group" aria-label="Your note for ${name}">
        <button class="btn tv-btn tv-note" type="button" data-act="mark" data-place="${place}" data-need="P" aria-pressed="false">Pen</button>
        <button class="btn tv-btn tv-note" type="button" data-act="mark" data-place="${place}" data-need="A" aria-pressed="false">Ant</button>
      </div>
    </section>`;
}

// The board of sixteen symbols, to call your middle one out to the team.
function callBoardHtml() {
  let buttons = "";
  for (let symbol = 0; symbol < SYMBOL_COUNT; symbol += 1) {
    buttons += `<button class="btn tv-btn tv-call" type="button" data-act="call" data-symbol="${symbol}" aria-pressed="false">${symbolHtml(symbol)}<span>${SYMBOL_NAMES[symbol]}</span></button>`;
  }
  return `<details class="tv-card tv-board" data-board><summary>Call out your middle symbol</summary><div class="tv-board-grid">${buttons}</div></details>`;
}

// The wedge of the radar that points at `angle` degrees (0 is straight ahead, clockwise).
function wedgePath(angle) {
  const spread = 38;
  const corner = (degrees, radius) => {
    const turn = ((degrees - 90) * Math.PI) / 180;
    return `${(50 + Math.cos(turn) * radius).toFixed(1)} ${(50 + Math.sin(turn) * radius).toFixed(1)}`;
  };
  return `M${corner(angle - spread, 18)}L${corner(angle - spread, 45)}A45 45 0 0 1 ${corner(angle + spread, 45)}L${corner(angle + spread, 18)}A18 18 0 0 0 ${corner(angle - spread, 18)}Z`;
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done }) {
  const session = run.session;
  const coop = run.coop;
  const hasCoop = coop !== null && coop !== undefined;
  const isGuest = hasCoop && coop.isHost === false;
  // The seat this screen is for: 0 solo, the seat in a party, and for a guest
  // whatever the first view says.
  let myGuardian = 0;
  if (hasCoop && Number.isInteger(coop.guardian)) {
    myGuardian = coop.guardian;
  }

  const root = document.createElement("div");
  root.className = "tv";
  root.innerHTML = `
    <div class="tv-bar">
      <b class="tv-round" data-round></b>
      <ul class="tv-beams" data-beams aria-label="Beams up"><li></li><li></li><li></li></ul>
      <p class="tv-place"><span class="tv-place-word">You're at</span> <b data-place-now></b></p>
      <div class="tv-sound"></div>
    </div>
    <div class="tv-main">
      <div class="tv-left">
        <div class="tv-stage" data-stage>
          <div class="tv-backdrop" data-backdrop></div>
          <div class="tv-taken" data-taken aria-hidden="true"></div>
          <div class="tv-faded" data-faded aria-hidden="true"></div>
          <div class="tv-radar" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="18"/><g data-wedges></g><path class="tv-radar-you" d="M50 42l6 15-6-4-6 4z"/><g data-mates></g></svg></div>
          <div class="tv-foe" data-foe hidden><b data-foe-name></b><i><span data-foe-fill></span></i></div>
          <p class="tv-warning" data-warning aria-hidden="true"></p>
          <div class="tv-timers">
            <p class="tv-buff" data-buff hidden><span class="tv-mark" aria-hidden="true"></span>Taken Essence <b data-essence=""></b> <b data-stacks></b> <span data-essence-left></span></p>
            <p><span class="tv-mark" aria-hidden="true"></span>Vault Security Mechanism <b data-timer>3:00</b></p>
          </div>
          <div class="tv-chips" data-chips aria-hidden="true"></div>
          <div class="tv-lock" data-lock role="group" aria-label="The lock" hidden></div>
          <div class="tv-walk" data-walk aria-hidden="true" hidden><span></span></div>
        </div>
        <div class="tv-lines">
          <p class="tv-status" data-status></p>
          <p class="tv-hint" data-hint aria-live="polite"></p>
        </div>
      </div>
      <div class="tv-right">
        <section class="tv-panel" aria-label="What you can do">
          <div class="tv-gate" data-gate></div>
          <div class="tv-controls" data-controls hidden>
            <div class="tv-hands">
              <button class="btn tv-btn" type="button" data-act="turn"><span class="tv-btn-text">Turn round</span>${keyHtml("A")}</button>
              <button class="btn btn-primary tv-btn tv-shoot" type="button" data-act="hit"><span class="tv-btn-text">Shoot</span>${keyHtml("Space")}</button>
              <button class="btn tv-btn tv-use" type="button" data-act="take"><span class="tv-btn-text"></span><kbd class="tv-key" aria-hidden="true" data-use-key>E</kbd></button>
            </div>
            <div class="tv-tiles">${tileHtml(0)}${tileHtml(1)}${tileHtml(2)}</div>
          </div>
        </section>
        <div data-team-parts></div>
      </div>
    </div>
    <p class="visually-hidden" data-spoken role="status"></p>
    <p class="visually-hidden" data-alarm role="alert"></p>`;
  element.appendChild(root);
  hydrateIcons(root);

  const find = (name) => {
    return root.querySelector(`[data-${name}]`);
  };
  const stageElement = find("stage");
  const statusElement = find("status");
  const spokenElement = find("spoken");
  const alarmElement = find("alarm");
  const gateElement = find("gate");
  const controlsElement = find("controls");
  const lockElement = find("lock");
  const shootButton = root.querySelector(".tv-shoot");
  const useButton = root.querySelector(".tv-use");
  const turnButton = root.querySelector('[data-act="turn"]');
  const tileElements = Array.from(root.querySelectorAll("[data-tile]"));

  /* Sound. */

  const startSettings = getSettings();
  const player = createSoundPlayer({ baseUrl: "/sounds/the-vault", levels: SOUND_LEVELS, enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  const clockSound = createSoundLoop({ ...CLOCK_SOUND, volume: startSettings.game_volume });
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
  root.querySelector(".tv-sound").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    clockSound.setVolume(settings.game_volume);
    drawClockSound();
    unlockSound();
  });
  unlockSound();

  // The clock ticks from the first round until the vault opens, also between two rounds.
  function drawClockSound() {
    const hasBegun = view !== null && (view.phase === "play" || (view.phase === "intro" && view.round > 0));
    clockSound.setPlaying(hasBegun && getSettings().game_sound === true && !document.hidden && isInSight(root));
  }

  /* State of the screen. */

  let view = null;
  let viewArrivedAt = performance.now();
  let statusMessage = "The vault's locked. Let's change that.";
  let isDestroyed = false;
  let isOverReported = false;
  let isTeamBuilt = false;
  // Which way you look: "lock" at the machine or "door" at the doorway behind your plate.
  let facing = "lock";
  let drawnGateKey = "";
  let drawnLockKey = "";
  let drawnRadarKey = "";
  let drawnTeamKey = "";
  let drawnChipsKey = "";
  // Whether Shoot is held, by what, and when the last shot went.
  let heldBy = null;
  let isSpaceForShooting = false;
  let lastShotAt = -10000;
  // A press made while running: { action, until }.
  let keptPress = null;
  // Whether the controls were up when the current press began, so a thumb that comes off
  // Shoot can't press a button that has just turned up under it.
  let pressGateKey = "";
  // The highest stack that has ticked, and the clock warnings said, both for this round.
  let saidStack = 0;
  let saidClock = new Set();
  let heldSwordFor = null;
  let arrivalTimer = 0;
  let politeTimer = 0;
  let urgentTimer = 0;
  // What the round's clock showed last, which stays up when the run is over.
  let lastTimeLeft = ROUND_MILLISECONDS;
  let room = null;
  let isDragging = false;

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

  // Where you stand now, or null while you run or lie down.
  function standingAt() {
    if (view.phase !== "play" || view.place.to !== null || view.place.backAt !== null) {
      return null;
    }
    return view.place.at;
  }

  /* The stage. */

  // Somebody pressed a thing in the room, or swiped it.
  function onStagePress(target) {
    if (view === null || target === null || typeof target !== "object") {
      return;
    }
    if (target.k === "turn") {
      turn();
      return;
    }
    if (target.k === "drag") {
      isDragging = target.isOn;
      return;
    }
    if (target.k === "hit") {
      shoot(target.n);
      return;
    }
    submit(target);
  }

  // Loads the 3D room. Anything that goes wrong leaves the still picture and the chips.
  async function loadRoom() {
    let created = null;
    const host = document.createElement("div");
    host.className = "tv-room";
    try {
      const module = await import("./the-vault-scene.js");
      if (isDestroyed) {
        return;
      }
      stageElement.prepend(host);
      created = await module.createRoom(host, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onStagePress });
      if (!isDestroyed && created.isWebGl()) {
        room = created;
        room.setMotionReduced(isMotionReduced());
        room.setFacing(facing);
        if (view !== null) {
          room.update(view, nowTime());
        }
        warmDestinillionAssets([THREE_URL]);
        return;
      }
    } catch (error) {
      console.warn("[the-vault] the 3D room could not start, so the still picture stays", error);
    }
    if (created !== null) {
      created.destroy();
    }
    host.remove();
  }
  loadRoom();

  const resizeWatcher = new ResizeObserver(() => {
    if (room !== null) {
      room.resize();
    }
  });
  resizeWatcher.observe(stageElement);

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Re-reads the motion setting and tells the page and the room.
  function onMotionChange() {
    const isReduced = isMotionReduced();
    root.classList.toggle("is-reduced", isReduced);
    if (room !== null) {
      room.setMotionReduced(isReduced);
    }
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  onMotionChange();

  // Looks at the machine or at the doorway. This is only on the screen, never in the log.
  function face(nextFacing) {
    if (facing === nextFacing) {
      return;
    }
    facing = nextFacing;
    root.setAttribute("data-facing", facing);
    if (room !== null) {
      room.setFacing(facing);
    }
  }

  function turn() {
    if (facing === "lock") {
      face("door");
    } else {
      face("lock");
    }
    draw();
  }

  /* Moves. */

  // Asks the game to move on with the clock if something is due.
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

  // A press on a button, a key or the room. One made while running is kept for a moment.
  function submit(action) {
    if (view === null) {
      return;
    }
    if (action.k === "move" && action.p === standingAt()) {
      face("lock");
      draw();
      return;
    }
    const needsFeet = action.k === "move" || action.k === "take" || action.k === "use";
    if (needsFeet && view.phase === "play" && view.place.to !== null) {
      keptPress = { action, until: nowTime() + KEPT_PRESS_MILLISECONDS };
      return;
    }
    send(action);
  }

  // Tries a kept press once you've arrived, and forgets it when it's too old.
  function tryKeptPress() {
    if (keptPress === null || view.place.to !== null) {
      return;
    }
    const kept = keptPress;
    keptPress = null;
    if (nowTime() <= kept.until) {
      submit(kept.action);
    }
  }

  // What Shoot goes for: a knight with its sword in, then the nearest knight, then the Eye.
  // The number it's known by, or null when there's nothing here.
  function targetNumber() {
    const here = standingAt();
    if (here === null || view.places[here] === null) {
      return null;
    }
    const seen = view.places[here];
    if (seen.knights.length > 0) {
      const knights = seen.knights.slice().sort((first, second) => {
        if (first.hasStabbed !== second.hasStabbed) {
          return Number(second.hasStabbed) - Number(first.hasStabbed);
        }
        return first.arriveAt - second.arriveAt;
      });
      return knights[0].id;
    }
    if (seen.eye !== null) {
      return 0;
    }
    return null;
  }

  // Fires at one enemy (its number), or at the best one, if enough time has gone by.
  function shoot(wanted) {
    if (view === null || isDestroyed) {
      return;
    }
    let number = wanted;
    if (number === undefined) {
      number = targetNumber();
    }
    const now = performance.now();
    if (number === null || standingAt() === null || now - lastShotAt < SHOT_MILLISECONDS) {
      return;
    }
    // You can't shoot what's behind you.
    face("door");
    lastShotAt = now;
    if (send({ k: "hit", n: number })) {
      player.play("shot");
      player.play("hit");
      if (room !== null) {
        room.showShot(number);
      }
    }
  }

  // Starts shooting for as long as a pointer or the space bar is held.
  function startHold(source) {
    heldBy = source;
    root.classList.add("is-shooting");
    shoot();
  }
  function stopHold() {
    heldBy = null;
    root.classList.remove("is-shooting");
  }
  const holdTimer = window.setInterval(() => {
    if (heldBy !== null) {
      shoot();
    }
  }, HOLD_CHECK_MILLISECONDS);

  // Presses Pen or Ant on a plate, or clears it when it's already that.
  function toggleMark(place, need) {
    if (view.marks[place] === need) {
      submit({ k: "mark", p: place, s: "N" });
    } else {
      submit({ k: "mark", p: place, s: need });
    }
  }

  // Goes round none, Pen, Ant for the keyboard.
  function cycleMark(place) {
    const next = { P: ANTUMBRA, A: "N" }[view.marks[place]];
    if (next === undefined) {
      submit({ k: "mark", p: place, s: PENUMBRA });
    } else {
      submit({ k: "mark", p: place, s: next });
    }
  }

  /* What gets said. */

  // Puts a line in the status on the screen.
  function show(text) {
    statusMessage = text;
    setText(statusElement, text);
  }

  // Shows a line, and has a screen reader say it when it's done with what it's saying.
  function say(text) {
    show(text);
    setText(spokenElement, text);
    clearTimeout(politeTimer);
    politeTimer = window.setTimeout(() => {
      setText(spokenElement, "");
    }, POLITE_MILLISECONDS);
  }

  // Shows a line that can't wait, and has a screen reader say it at once.
  function sayNow(text) {
    show(text);
    setText(alarmElement, text);
    clearTimeout(urgentTimer);
    urgentTimer = window.setTimeout(() => {
      setText(alarmElement, "");
    }, URGENT_MILLISECONDS);
  }

  // The lock in words, for the status and the lock's own label.
  function lockWords(place, lock) {
    return `${PLACE_NAMES[place]} plate. Left: ${SYMBOL_NAMES[lock.left]}. Middle, yours: ${SYMBOL_NAMES[lock.middle]}. Right: ${SYMBOL_NAMES[lock.right]}.`;
  }

  // Who did a thing, for the team's news.
  function nameOf(seat) {
    if (seat === view.you) {
      return "You";
    }
    return view.guardians[seat].name;
  }

  // Works out what changed between two views and says it, least important first, so that
  // the most important line is the one that stays.
  function announce(before) {
    if (before === null) {
      return;
    }
    if (before.phase !== "play" && view.phase === "play") {
      saidStack = 0;
      saidClock = new Set();
      heldSwordFor = null;
      player.play("lock-start");
      // A guest whose line dropped out may see the round only once they're already running.
      if (view.lock === null) {
        say(`Round ${view.round + 1}.`);
      } else {
        say(`Round ${view.round + 1}. ${lockWords(view.place.at, view.lock)}`);
      }
      return;
    }
    if (before.phase === "play" && view.phase !== "play") {
      announceRoundEnd();
      return;
    }
    if (view.phase !== "play") {
      return;
    }
    announceTeam(before);
    announceArrival(before);
    announceRadar(before);
    announceEssence(before);
    announcePlates(before);
    announceClock();
  }

  function announceRoundEnd() {
    stopHold();
    const isWon = view.outcome !== "wipe";
    if (!isWon) {
      player.play("wipe");
      let line = WIPE_LINES[view.wipeReason];
      if (view.wipeReason === "stab") {
        line = `Knight overloaded security mechanism! ${line}`;
      }
      sayNow(line);
      return;
    }
    if (view.phase === "done") {
      player.play("vault-open");
      say("That's three. The vault's open!");
      return;
    }
    player.play("beam");
    if (view.beams === 1) {
      say("One beam up. Two to go.");
    } else {
      say("Two beams up. One to go.");
    }
  }

  // Teammates' calls, pick-ups and falls.
  function announceTeam(before) {
    for (const call of view.calls) {
      const isNew = !before.calls.some((old) => {
        return old.from === call.from && old.at === call.at;
      });
      if (isNew && call.from !== view.you) {
        say(`${nameOf(call.from)}: ${PLACE_NAMES[call.plate]}'s middle is ${SYMBOL_NAMES[call.symbol]}.`);
      }
    }
    view.guardians.forEach((member, seat) => {
      if (member.isYou) {
        return;
      }
      const old = before.guardians[seat];
      if (member.isCarrying && !old.isCarrying) {
        say(`${member.name} has the Taken Essence.`);
      }
      if (member.isDown && !old.isDown) {
        say(`${member.name}'s down.`);
      }
    });
  }

  // You set off: the plate's symbols go from the status too, because remembering them is the game.
  // You got somewhere, or back on your feet: read the lock out.
  function announceArrival(before) {
    if (view.place.to !== null && before.place.to === null) {
      say(`Off to ${PLACE_NAMES[view.place.to]}.`);
    }
    if (view.lock !== null && (before.lock === null || before.place.at !== view.place.at)) {
      say(lockWords(view.place.at, view.lock));
    }
  }

  function announceRadar(before) {
    const fresh = placesWhere((place) => {
      return view.radar[place] && !before.radar[place];
    });
    if (fresh.length > 0) {
      const here = standingAt();
      const isEyeHere = here !== null && fresh.includes(here) && view.places[here].eye !== null;
      if (isEyeHere) {
        say("An Eye of Riven, right behind you.");
      } else {
        say(`Something's at ${listOfPlaces(fresh)}.`);
      }
      if (view.carrying === null && !view.guardians.some((member) => {
        return member.isCarrying;
      })) {
        player.play("eye-spawn");
      } else {
        player.play("knight-roar");
      }
    }
    const here = standingAt();
    if (here !== null && before.places[here] !== null) {
      const left = view.places[here].knights.length;
      const wereThere = before.places[here].knights.filter((knight) => {
        return !view.places[here].knights.some((other) => {
          return other.id === knight.id;
        });
      });
      const isEyeGone = before.places[here].eye !== null && view.places[here].eye === null;
      if (wereThere.length > 0 || isEyeGone) {
        player.play("taken-death");
      }
      if (wereThere.length > 0 && left === 0) {
        say("Knight down. Nice.");
      }
    }
  }

  function announceEssence(before) {
    if (view.essenceAt !== null && before.essenceAt === null) {
      if (view.isEssenceDropped) {
        announceDrop(before);
      } else if (view.essenceAt === standingAt()) {
        say("It's down. There's the Taken Essence.");
      } else {
        say(`Taken Essence at ${PLACE_NAMES[view.essenceAt]}.`);
      }
    }
    if (view.carrying !== null && before.carrying === null) {
      saidStack = 0;
      player.play("essence-pickup");
      if (before.isEssenceDropped) {
        say(`You've got Taken Essence ${ESSENCE_WORDS[view.carrying.kind]}.`);
      } else {
        player.play("barrier");
        say(`You've got Taken Essence ${ESSENCE_WORDS[view.carrying.kind]}. Knights are on their way.`);
      }
    }
    if (view.carrying !== null) {
      const stacks = stacksNow();
      if (stacks > saidStack) {
        saidStack = stacks;
        if (stacks >= WARNING_STACK) {
          player.play("essence-stack");
          if (stacks === WARNING_STACK + 1) {
            sayNow(`x${stacks}! Use it now.`);
          }
        }
      }
    }
    if (view.lostCount > before.lostCount) {
      if (before.carrying !== null && view.place.backAt !== null) {
        sayNow("You held on too long. You're down for a bit.");
      } else {
        say("That essence is gone. Another Eye's coming.");
      }
    }
  }

  // Somebody stood still for too long with the essence, and it's on the floor again.
  function announceDrop(before) {
    if (before.carrying !== null) {
      sayNow("You stood still too long and dropped the essence. Let somebody else take it.");
      return;
    }
    const dropper = before.guardians.find((member) => {
      return member.isCarrying;
    });
    if (dropper === undefined) {
      say(`Taken Essence at ${PLACE_NAMES[view.essenceAt]}.`);
    } else {
      say(`${dropper.name} dropped the essence at ${PLACE_NAMES[view.essenceAt]}. Go and grab it.`);
    }
  }

  function announcePlates(before) {
    for (let place = 0; place < PLACE_COUNT; place += 1) {
      if (view.cleansed[place] && !before.cleansed[place]) {
        player.play("cleanse");
        const left = PLACE_COUNT - countDone(view.cleansed);
        say(`${PLACE_NAMES[place]} is cleansed. ${left} to go.`);
      }
      if (view.stabs[place] !== null && before.stabs[place] === null) {
        player.play("sword-in");
        sayNow(`There's a sword in the ${PLACE_NAMES[place]} plate!`);
      }
      if (view.stabs[place] === null && before.stabs[place] !== null) {
        const next = earliestStab();
        if (next === null) {
          say(`You're safe. The ${PLACE_NAMES[place]} plate's clear.`);
        } else {
          say(`The ${PLACE_NAMES[place]} plate's clear. Now the sword at ${PLACE_NAMES[next.place]}!`);
        }
      }
    }
    if (view.wrongCount > before.wrongCount) {
      player.play("essence-explosion");
      if (view.place.backAt !== null && before.place.backAt === null) {
        sayNow("Wrong one. You're down for a bit.");
      } else {
        say("Wrong plate. That one blew up.");
      }
    }
    if (view.place.backAt !== null && before.place.backAt === null) {
      stopHold();
      player.play("light-fades");
    }
  }

  function announceClock() {
    const seconds = Math.ceil((view.endsAt - nowTime()) / 1000);
    for (const warning of CLOCK_WARNINGS) {
      if (seconds <= warning && seconds > warning - 3 && !saidClock.has(warning)) {
        saidClock.add(warning);
        sayNow(`${warning} seconds left!`);
      }
    }
    const nextStab = earliestStab();
    if (nextStab !== null && nextStab.wipeAt - nowTime() < 3000 && heldSwordFor !== nextStab.wipeAt) {
      heldSwordFor = nextStab.wipeAt;
      player.play("sword-hold");
    }
  }

  // The sword that has been in a plate the longest: { place, wipeAt }, or null.
  function earliestStab() {
    let first = null;
    view.stabs.forEach((wipeAt, place) => {
      if (wipeAt !== null && (first === null || wipeAt < first.wipeAt)) {
        first = { place, wipeAt };
      }
    });
    return first;
  }

  // How many stacks the essence you hold has now, from 0 to 10.
  function stacksNow() {
    const held = nowTime() - view.carrying.pickedAt;
    return Math.max(0, Math.min(ESSENCE_STACKS, Math.floor(held / view.carrying.stackMilliseconds)));
  }

  /* Drawing. */

  // Reads the newest view (solo and host), then draws it.
  function refresh() {
    if (isDestroyed) {
      return;
    }
    if (isGuest) {
      if (view !== null) {
        announceTimes();
        draw();
      }
      return;
    }
    stepClock();
    acceptView(viewFor(session.state, myGuardian, session.elapsed()));
  }

  // The warnings that depend on the clock alone, for a guest whose view hasn't changed.
  function announceTimes() {
    if (view.phase === "play") {
      announceEssence(view);
      announceClock();
    }
  }

  // Turns the camera to what matters: the doorway when an enemy is there, else the lock.
  function faceByItself(before) {
    const here = standingAt();
    if (here === null || isDragging) {
      return;
    }
    const isEnemyHere = view.places[here].eye !== null || view.places[here].knights.length > 0;
    let wasEnemyHere = false;
    let hasArrived = true;
    if (before !== null && before.phase === "play" && before.place.at === here && before.place.to === null && before.place.backAt === null) {
      hasArrived = false;
      wasEnemyHere = before.places[here] !== null && (before.places[here].eye !== null || before.places[here].knights.length > 0);
    }
    if (isEnemyHere && (hasArrived || !wasEnemyHere)) {
      face("door");
    } else if (hasArrived && view.places[here].hasEssence) {
      face("door");
    } else if (hasArrived) {
      face("lock");
    }
  }

  // Takes a new view: says what changed, draws it and books a look at the moment you
  // stop running.
  function acceptView(next) {
    if (isDestroyed || next === null || next === undefined) {
      return;
    }
    const before = view;
    view = next;
    viewArrivedAt = performance.now();
    myGuardian = view.you;
    faceByItself(before);
    announce(before);
    draw();
    clearTimeout(arrivalTimer);
    let nextMoment = view.place.arriveAt;
    if (nextMoment === null) {
      nextMoment = view.place.backAt;
    }
    if (nextMoment !== null && !isGuest) {
      arrivalTimer = window.setTimeout(refresh, Math.max(0, nextMoment - nowTime()) + 15);
    }
    tryKeptPress();
  }

  // Draws the whole screen from `view`.
  function draw() {
    drawClockSound();
    if (view === null) {
      return;
    }
    root.setAttribute("data-phase", view.phase);
    root.setAttribute("data-facing", facing);
    if (room !== null) {
      room.update(view, nowTime());
    }
    drawBar();
    drawRadar();
    drawTimers();
    drawFoe();
    drawLock();
    drawGate();
    drawControls();
    drawTiles();
    drawTeam();
    drawChips();
    setText(statusElement, statusMessage);
    setText(find("hint"), hintText());
    if (view.phase === "done" && !isOverReported) {
      isOverReported = true;
      stopHold();
      over();
    }
  }

  // The hint for now, with its place filled in.
  function hintText() {
    if (view.hint === null) {
      return "";
    }
    if (view.carrying !== null && view.carrying.dropsAt !== null && view.carrying.dropsAt - nowTime() < DROP_WARNING_MILLISECONDS) {
      return "Still there? Make a move or you'll drop the essence.";
    }
    let line = HINT_FALLBACK;
    if (Object.hasOwn(HINT_LINES, view.hint)) {
      line = HINT_LINES[view.hint];
    }
    let place = "";
    if (view.hint === "fetchEssence") {
      place = PLACE_NAMES[view.essenceAt];
      if (!view.isTeam) {
        line = "Your essence is still at {place}.";
      }
    } else if (view.hint === "goToRed") {
      place = listOfPlaces(placesWhere((number) => {
        return view.radar[number];
      }));
    }
    return line.replace("{place}", place);
  }

  function drawBar() {
    setText(find("round"), `Round ${view.round + 1} of ${view.rounds}`);
    Array.from(find("beams").children).forEach((item, index) => {
      const isUp = index < view.beams;
      item.classList.toggle("is-up", isUp);
      let words = `Beam ${index + 1}, not yet`;
      if (isUp) {
        words = `Beam ${index + 1}, up`;
      }
      item.setAttribute("aria-label", words);
    });
    let words = PLACE_NAMES[view.place.at];
    if (view.place.to !== null) {
      words = `${words}, off to ${PLACE_NAMES[view.place.to]}`;
    }
    if (view.place.backAt !== null) {
      words = `${words}, down for ${Math.max(1, Math.ceil((view.place.backAt - nowTime()) / 1000))}`;
    }
    setText(find("place-now"), words);
  }

  // Where a place lies on the radar, in degrees clockwise from straight ahead. The machine's
  // in the middle of the room, so the other two plates are past it on either side.
  function radarAngle(place) {
    let from = view.place.at;
    if (view.place.to !== null) {
      from = view.place.to;
    }
    let angle = 180;
    if (place === (from + 1) % PLACE_COUNT) {
      angle = -35;
    } else if (place === (from + 2) % PLACE_COUNT) {
      angle = 35;
    }
    if (facing === "door") {
      angle += 180;
    }
    return angle;
  }

  function drawRadar() {
    const mates = view.guardians.map((member) => {
      return [member.isYou, member.isDown, member.at, member.to];
    });
    const key = JSON.stringify([view.radar, view.place.at, view.place.to, facing, mates]);
    if (key === drawnRadarKey) {
      return;
    }
    drawnRadarKey = key;
    let wedges = "";
    for (let place = 0; place < PLACE_COUNT; place += 1) {
      const angle = radarAngle(place);
      const turned = ((angle - 90) * Math.PI) / 180;
      const x = (50 + Math.cos(turned) * 33).toFixed(1);
      const y = (50 + Math.sin(turned) * 33 + 4).toFixed(1);
      let className = "tv-wedge";
      let sign = PLACE_NAMES[place].charAt(0);
      if (view.radar[place]) {
        className += " is-red";
        sign += "!";
      }
      wedges += `<g class="${className}" data-radar="${place}" data-red="${Number(view.radar[place])}"><path d="${wedgePath(angle)}"/><text x="${x}" y="${y}">${sign}</text></g>`;
    }
    find("wedges").innerHTML = wedges;
    let dots = "";
    view.guardians.forEach((member, seat) => {
      if (member.isYou || member.isDown) {
        return;
      }
      let place = member.at;
      if (member.to !== null) {
        place = member.to;
      }
      const turned = ((radarAngle(place) - 90 + (seat - 1) * 16) * Math.PI) / 180;
      dots += `<circle class="tv-dot" cx="${(50 + Math.cos(turned) * 23).toFixed(1)}" cy="${(50 + Math.sin(turned) * 23).toFixed(1)}" r="3.6"/>`;
    });
    find("mates").innerHTML = dots;
  }

  // The two lines on the left, in the raid's own words and order, and the big warning.
  function drawTimers() {
    let left = ROUND_MILLISECONDS;
    if (view.endsAt !== null) {
      left = Math.max(0, view.endsAt - nowTime());
      lastTimeLeft = left;
    } else if (view.phase === "done" && view.wipeReason === "timer") {
      left = 0;
    } else if (view.phase === "done") {
      left = lastTimeLeft;
    }
    const timerElement = find("timer");
    setText(timerElement, clockText(left));
    timerElement.classList.toggle("is-low", left <= LOW_SECONDS * 1000);
    const buff = find("buff");
    const essence = find("essence");
    const stacks = find("stacks");
    buff.hidden = view.carrying === null;
    let level = 0;
    if (view.carrying === null) {
      essence.setAttribute("data-essence", "");
      setText(essence, "");
      setText(stacks, "");
    } else {
      level = stacksNow();
      essence.setAttribute("data-essence", view.carrying.kind);
      setText(essence, ESSENCE_WORDS[view.carrying.kind]);
      setText(stacks, `x${level}`);
      setText(find("essence-left"), clockText(view.carrying.diesAt - nowTime()));
    }
    root.classList.toggle("is-carrying", view.carrying !== null);
    root.classList.toggle("is-burning", level >= 8);
    find("taken").style.setProperty("--tv-level", String(level / ESSENCE_STACKS));
    root.classList.toggle("is-down", view.place.backAt !== null || (view.phase === "done" && view.outcome === "wipe"));
    const stab = earliestStab();
    let warning = "";
    if (stab !== null) {
      warning = `Sword in the ${PLACE_NAMES[stab.place]} plate ${clockText(stab.wipeAt - nowTime())}`;
    } else if (view.phase === "done" && view.wipeReason === "stab") {
      warning = "Knight overloaded security mechanism!";
    } else if (view.phase === "done" && view.wipeReason === "timer") {
      warning = "Your Light fades away";
    }
    setText(find("warning"), warning);
    const walk = find("walk");
    walk.hidden = view.place.to === null;
    if (view.place.to !== null) {
      const share = 1 - (view.place.arriveAt - nowTime()) / view.place.walkMilliseconds;
      walk.firstElementChild.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`;
    }
  }

  // The name and health of the enemy that Shoot would go for.
  function drawFoe() {
    const number = targetNumber();
    const foeElement = find("foe");
    foeElement.hidden = number === null;
    if (number === null) {
      return;
    }
    const seen = view.places[view.place.at];
    let foe = seen.eye;
    let name = "Eye of Riven";
    if (number !== 0) {
      name = "Might of Riven";
      foe = seen.knights.find((knight) => {
        return knight.id === number;
      });
    }
    setText(find("foe-name"), name);
    find("foe-fill").style.width = `${(foe.hits / foe.mostHits) * 100}%`;
  }

  // The flat copy of the lock, with the players' names for the symbols.
  function drawLock() {
    let key = "";
    if (view.lock !== null) {
      key = `${view.lock.left},${view.lock.middle},${view.lock.right},${view.place.at}`;
    }
    if (key === drawnLockKey) {
      return;
    }
    drawnLockKey = key;
    lockElement.hidden = view.lock === null;
    if (view.lock === null) {
      lockElement.innerHTML = "";
      for (const side of ["left", "middle", "right"]) {
        lockElement.removeAttribute(`data-${side}`);
      }
      return;
    }
    lockElement.setAttribute("aria-label", `The lock at ${PLACE_NAMES[view.place.at]}`);
    lockElement.innerHTML = [["left", "Left"], ["middle", "Middle, yours"], ["right", "Right"]].map(([side, words]) => {
      const symbol = view.lock[side];
      lockElement.setAttribute(`data-${side}`, String(symbol));
      return `<p class="tv-glasses is-${side}">${symbolHtml(symbol)}<span><small>${words}</small><b>${SYMBOL_NAMES[symbol]}</b></span></p>`;
    }).join("");
  }

  // The card with the Start button, before, between and after the rounds.
  function drawGate() {
    const isPlaying = view.phase === "play";
    let canStart = view.phase === "intro";
    if (canStart && view.canStartAt !== null && nowTime() < view.canStartAt) {
      canStart = false;
    }
    const key = `${view.phase}:${view.round}`;
    if (key !== drawnGateKey) {
      drawnGateKey = key;
      const focused = document.activeElement;
      const isFocusHere = root.contains(focused) && !isPlaying;
      const isFocusNowhere = focused === null || focused === document.body || focused.closest(".modal-backdrop") !== null;
      const isFocusInGate = gateElement.contains(focused);
      gateElement.hidden = isPlaying;
      controlsElement.hidden = !isPlaying;
      gateElement.innerHTML = gateHtml();
      const mainButton = gateElement.querySelector("button");
      if (mainButton !== null && (isFocusHere || isFocusNowhere)) {
        mainButton.focus({ preventScroll: true });
      } else if (isPlaying && (isFocusInGate || isFocusNowhere)) {
        shootButton.focus({ preventScroll: true });
      }
    }
    const goButton = gateElement.querySelector('[data-act="go"]');
    if (goButton !== null) {
      goButton.setAttribute("aria-disabled", String(!canStart));
      const countElement = gateElement.querySelector("[data-auto]");
      if (countElement !== null && view.autoStartAt !== null) {
        setText(countElement, `Starts by itself in ${Math.max(0, Math.ceil((view.autoStartAt - nowTime()) / 1000))}.`);
      }
    }
  }

  // What the card says in this phase.
  function gateHtml() {
    const goButton = (label) => {
      return `<button class="btn btn-primary tv-btn tv-wide" type="button" data-act="go"><span class="tv-btn-text">${label}</span>${keyHtml("Enter")}</button>`;
    };
    if (view.phase === "play") {
      return "";
    }
    if (view.phase === "intro" && view.round === 0) {
      let readLine = "<b>Read</b> all three plates.";
      if (view.isTeam) {
        readLine = "<b>Call out</b> your plate's middle symbol, and check the others' against your two side ones.";
      }
      return `
        <h2>Ready?</h2>
        <ol class="tv-brief">
          <li>${readLine}</li>
          <li><b>Kill</b> the Eye of Riven and grab the essence.</li>
          <li><b>Run</b> it to a plate that needs it. Match on the left is Penumbra, on the right Antumbra.</li>
          <li><b>Stop</b> the knights before they reach a plate.</li>
        </ol>
        ${goButton("Start")}`;
    }
    if (view.phase === "intro") {
      let heading = "One beam up. Two to go.";
      if (view.beams === 2) {
        heading = "Two beams up. One to go.";
      }
      return `<h2>${heading}</h2><p>New symbols and a fresh 3:00.</p>${goButton("Next round")}<p class="tv-small" data-auto></p>`;
    }
    const doneButton = `<button class="btn btn-primary tv-btn tv-wide" type="button" data-act="done"><span class="tv-btn-text">See your score</span></button>`;
    if (view.outcome === "wipe") {
      return `<h2>${WIPE_LINES[view.wipeReason]}</h2>${answersHtml(view.answers)}${doneButton}`;
    }
    return `<h2>That's three. The vault's open!</h2><p>Nicely done, Guardian.</p>${doneButton}`;
  }

  // Changes a button's words and whether it can be used. A button that can't be used keeps
  // the focus, so it's marked and not switched off.
  function setButton(button, label, isUsable) {
    setText(button.querySelector(".tv-btn-text"), label);
    button.setAttribute("aria-disabled", String(!isUsable));
  }

  // What the second hand does now: { act, key, label, isUsable }. isAgainstNote is there when
  // your own note says this plate needs the other essence, or this one blew up here before, so the button doesn't invite you.
  function handsNow() {
    const here = standingAt();
    if (view.carrying !== null) {
      const word = ESSENCE_WORDS[view.carrying.kind];
      if (here === null) {
        return { act: "use", key: "G", label: `Use ${word}`, isUsable: false };
      }
      if (view.cleansed[here]) {
        return { act: "use", key: "G", label: "This plate's done", isUsable: false };
      }
      const note = view.marks[here];
      if (note !== null && note !== view.carrying.kind) {
        return { act: "use", key: "G", label: `Use ${word}? You noted ${ESSENCE_WORDS[note]}`, isUsable: true, isAgainstNote: true };
      }
      if (view.blown[here] === view.carrying.kind) {
        return { act: "use", key: "G", label: `Use ${word}? It blew up here`, isUsable: true, isAgainstNote: true };
      }
      return { act: "use", key: "G", label: `Use ${word} here`, isUsable: true };
    }
    if (here !== null && view.places[here].hasEssence) {
      if (view.canCarry) {
        return { act: "take", key: "E", label: "Pick up the essence", isUsable: true };
      }
      return { act: "take", key: "E", label: "Leave it for the others", isUsable: false };
    }
    return { act: "take", key: "E", label: "No essence yet", isUsable: false };
  }

  function drawControls() {
    if (view.phase !== "play") {
      return;
    }
    const number = targetNumber();
    let label = "Nothing to shoot";
    if (number === 0) {
      label = "Shoot the Eye";
    } else if (number !== null) {
      label = "Shoot the knight";
    }
    setButton(shootButton, label, number !== null);
    shootButton.setAttribute("data-n", String(number));
    let turnLabel = "Look at the lock";
    if (facing === "lock") {
      turnLabel = "Turn round";
    }
    setButton(turnButton, turnLabel, true);
    const hands = handsNow();
    useButton.setAttribute("data-act", hands.act);
    setButton(useButton, hands.label, hands.isUsable);
    setText(find("use-key"), hands.key);
    useButton.classList.toggle("is-ready", hands.isUsable && hands.isAgainstNote !== true);
  }

  // What is known about a plate, in a few words. Knights and Eyes come to cleansed plates too,
  // and a sword in one still ends the run, so those come first.
  function tileState(place) {
    if (view.stabs[place] !== null) {
      return "⚔ Sword in!";
    }
    if (view.essenceAt === place) {
      return "○ Essence here";
    }
    if (view.cleansed[place]) {
      if (view.radar[place]) {
        return "✓ Done !\u00a0Enemy";
      }
      return "✓ Cleansed";
    }
    if (view.radar[place]) {
      return "! Enemy";
    }
    if (view.blown[place] !== null) {
      return `✕ Not ${ESSENCE_WORDS[view.blown[place]].slice(0, 3)}`;
    }
    const call = view.calls.find((entry) => {
      return entry.plate === place;
    });
    if (call !== undefined) {
      return SYMBOL_NAMES[call.symbol];
    }
    return "";
  }

  function drawTiles() {
    if (view.phase !== "play") {
      return;
    }
    const here = standingAt();
    tileElements.forEach((tile, place) => {
      let mark = "";
      if (view.marks[place] !== null) {
        mark = view.marks[place];
      }
      let blown = "";
      if (view.blown[place] !== null) {
        blown = view.blown[place];
      }
      tile.setAttribute("data-mark", mark);
      tile.setAttribute("data-cleansed", String(Number(view.cleansed[place])));
      tile.setAttribute("data-blown", blown);
      tile.classList.toggle("is-here", place === here);
      tile.classList.toggle("is-red", view.radar[place] || view.stabs[place] !== null);
      setText(tile.querySelector("[data-tile-state]"), tileState(place));
      const runButton = tile.querySelector('[data-act="move"]');
      let label = PLACE_NAMES[place];
      if (view.place.to === place) {
        label = `${label}...`;
      }
      setButton(runButton, label, place !== here && view.place.backAt === null && view.place.to === null);
      let spoken = `Run to ${PLACE_NAMES[place]}`;
      if (place === here) {
        spoken = `${PLACE_NAMES[place]}, you're here`;
      }
      runButton.setAttribute("aria-label", spoken);
      for (const noteButton of tile.querySelectorAll('[data-act="mark"]')) {
        const need = noteButton.getAttribute("data-need");
        const isOn = need === view.marks[place];
        noteButton.setAttribute("aria-pressed", String(isOn));
        let words = `${PLACE_NAMES[place]} needs ${ESSENCE_WORDS[need]}`;
        if (isOn) {
          words += ", noted";
        }
        noteButton.setAttribute("aria-label", words);
      }
    });
  }

  // The team and the board of symbols, in a party only.
  function drawTeam() {
    if (!view.isTeam) {
      return;
    }
    const holder = find("team-parts");
    if (!isTeamBuilt) {
      isTeamBuilt = true;
      holder.innerHTML = `${callBoardHtml()}<section class="tv-card"><h3>Your team</h3><ul class="tv-team" data-team></ul></section>`;
      holder.className = "tv-right";
      hydrateIcons(holder);
    }
    const key = JSON.stringify([view.guardians, view.calls, view.phase, view.round]);
    if (key === drawnTeamKey) {
      return;
    }
    drawnTeamKey = key;
    const ownCall = view.calls.find((call) => {
      return call.from === view.you;
    });
    for (const button of holder.querySelectorAll('[data-act="call"]')) {
      const isCalled = ownCall !== undefined && ownCall.symbol === Number(button.getAttribute("data-symbol"));
      button.setAttribute("aria-pressed", String(isCalled));
      button.setAttribute("aria-disabled", String(view.phase !== "play"));
    }
    find("team").innerHTML = view.guardians.map((member, seat) => {
      const notes = [PLACE_NAMES[member.at]];
      if (member.to !== null) {
        notes[0] = `Off to ${PLACE_NAMES[member.to]}`;
      }
      if (member.isDown) {
        notes[0] = "Down";
      }
      if (member.isCarrying) {
        notes.push("has the essence");
      }
      if (member.hasCleansed) {
        notes.push("has run");
      }
      const call = view.calls.find((entry) => {
        return entry.from === seat;
      });
      let callText = "";
      if (call !== undefined) {
        callText = `<small>${symbolHtml(call.symbol)}Middle: ${SYMBOL_NAMES[call.symbol]}</small>`;
      }
      let tag = "";
      if (member.isYou) {
        tag = " (you)";
      } else if (!member.isHuman) {
        tag = " (bot)";
      }
      return `<li><b>${escapeHtml(member.name)}</b>${tag}<small>${notes.join(", ")}</small>${callText}</li>`;
    }).join("");
  }

  // Without the 3D room: what's in front of you, as words on the still picture.
  function drawChips() {
    const words = [];
    const here = standingAt();
    if ((room === null || !room.isWebGl()) && here !== null) {
      const seen = view.places[here];
      if (seen.eye !== null) {
        words.push("Eye of Riven in the doorway");
      }
      for (const knight of seen.knights) {
        if (knight.hasStabbed) {
          words.push("Might of Riven, sword in the plate!");
        } else {
          words.push(`Might of Riven, ${Math.max(0, Math.ceil((knight.arriveAt - nowTime()) / 1000))} s away`);
        }
      }
      if (seen.hasEssence) {
        words.push("Taken Essence on the floor");
      }
    }
    const key = words.join("|");
    if (key === drawnChipsKey) {
      return;
    }
    drawnChipsKey = key;
    find("chips").innerHTML = words.map((text) => {
      return `<span>${text}</span>`;
    }).join("");
  }

  /* Buttons. */

  function buttonOf(event) {
    if (!(event.target instanceof Element)) {
      return null;
    }
    return event.target.closest("[data-act]");
  }

  function rememberPress() {
    pressGateKey = drawnGateKey;
  }
  // Shoot starts on the way down, so holding it keeps shooting.
  function onPointerDown(event) {
    const button = buttonOf(event);
    if (button === shootButton && event.button === 0 && view !== null) {
      startHold("pointer");
    }
  }
  function onPointerEnd() {
    if (heldBy === "pointer") {
      stopHold();
    }
  }
  // A mouse press doesn't take the focus, so Space still shoots afterwards.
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
    if (button === null || view === null) {
      return;
    }
    const isFromPointer = event.detail > 0;
    if (isFromPointer && pressGateKey !== drawnGateKey) {
      return;
    }
    const act = button.getAttribute("data-act");
    if (act === "done") {
      done();
      return;
    }
    if (act === "hit") {
      // A pointer has already shot on the way down. This is the keyboard or a screen reader.
      if (!isFromPointer) {
        shoot();
      }
      return;
    }
    if (act === "turn") {
      turn();
      return;
    }
    const place = Number(button.getAttribute("data-place"));
    if (act === "move") {
      submit({ k: "move", p: place });
      return;
    }
    if (act === "mark") {
      toggleMark(place, button.getAttribute("data-need"));
      return;
    }
    if (button.getAttribute("aria-disabled") === "true") {
      return;
    }
    if (act === "call") {
      submit({ k: "call", n: Number(button.getAttribute("data-symbol")) });
      find("board").open = false;
      return;
    }
    submit({ k: act });
  }
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("mousedown", onMouseDown);
  root.addEventListener("contextmenu", onContextMenu);
  root.addEventListener("click", onClick);
  window.addEventListener("pointerdown", rememberPress, true);
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  window.addEventListener("blur", stopHold);

  /* Keys. */

  // Whether the keyboard belongs to something else now: a text field, a shortcut or an
  // open window.
  function isKeyForSomethingElse(event) {
    if (!isInSight(root) || event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    if (document.querySelector(".modal-backdrop:not(.hidden)") !== null) {
      return true;
    }
    return event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]") !== null;
  }

  // Whether Space or Enter should press the focused control as usual. Shoot is the
  // exception, since holding it has to work.
  function isOnOtherControl(event) {
    if (!(event.target instanceof Element)) {
      return false;
    }
    const control = event.target.closest("button, a, summary, [role=switch]");
    return control !== null && control !== shootButton;
  }

  function onSpaceDown(event) {
    if (event.repeat && isSpaceForShooting) {
      event.preventDefault();
      return;
    }
    if (isOnOtherControl(event) || view.phase !== "play") {
      return;
    }
    event.preventDefault();
    if (!event.repeat && heldBy === null) {
      isSpaceForShooting = true;
      startHold("key");
    }
  }

  function onKeyDown(event) {
    if (view === null || isKeyForSomethingElse(event)) {
      return;
    }
    if (event.key === " ") {
      onSpaceDown(event);
      return;
    }
    if (event.repeat) {
      return;
    }
    if (event.key === "Enter") {
      if (view.phase === "intro" && !isOnOtherControl(event)) {
        event.preventDefault();
        submit({ k: "go" });
      }
      return;
    }
    if (view.phase !== "play") {
      return;
    }
    // The digit row by its place on the keyboard, because Shift changes what it types.
    const digit = /^(?:Digit|Numpad)([1-3])$/.exec(event.code);
    const key = event.key.toLowerCase();
    if (digit !== null) {
      event.preventDefault();
      const place = Number(digit[1]) - 1;
      if (event.shiftKey) {
        cycleMark(place);
      } else {
        submit({ k: "move", p: place });
      }
    } else if (["a", "d", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
      turn();
    } else if (key === "e") {
      event.preventDefault();
      submit({ k: "take" });
    } else if (key === "g") {
      event.preventDefault();
      submit({ k: "use" });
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
      clearTimeout(politeTimer);
      clearTimeout(urgentTimer);
      if (typeof stopListening === "function") {
        stopListening();
      }
      window.removeEventListener("pointerdown", rememberPress, true);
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
      clockSound.dispose();
      if (room !== null) {
        room.destroy();
      }
      root.remove();
    },
  };
}
