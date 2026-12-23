// The Shuro Chi play screen, after the encounter in the raid Last Wish. It draws only
// from the plain "view" that viewFor() in js/games/shuro-chi-view.js gives for one
// player, so nobody is ever shown what the rules keep to themselves.
//
// The panel's buttons can play the whole game. Above them is the stage: the 3D rooms
// from shuro-chi-scene.js, or a still picture while those load, and for good if there's
// no WebGL. Pressing a thing in the rooms makes the same move as its button.
//
// Where views come from:
// - Alone, or the co-op host: viewFor(session.state, mySeat, session.elapsed()) every
//   200 ms and after every change. The same loop asks autoAction() whether the clock
//   moves the game on, and acts what it returns.
// - A co-op guest: no session. run.coop.onView() delivers each view, and moves go to
//   run.coop.sendIntent() without a time or a seat (the host stamps them).
//
// Alone one player moves all four Guardians. In a party everybody has their own.
//
// Test hooks: data-act on every button, with data-n (a foe, or a way to shoot),
// data-prism, data-plate and data-guardian. data-phase and data-floor on the root,
// data-status, data-hint, data-timer. A button that can't be used now has
// aria-disabled="true".

import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { autoAction, plateName, prismOnTheRight, viewFor } from "../games/shuro-chi.js";
import { ATTACK_MILLISECONDS, INTERRUPT_MILLISECONDS, LEVELS } from "../games/shuro-chi-ops.js";
import { SYMBOL_NAMES } from "../games/the-vault-symbols.js";
import { paintDisc } from "./last-wish-symbols.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";

// The sounds and how loud each one plays (0 to 1) before the master volume.
const SOUND_FOLDER = "/sounds/shuro-chi";
const SOUND_LEVELS = {
  shot: 0.35,
  crystal: 0.6,
  beam: 0.55,
  shield: 0.65,
  stand: 0.5,
  piece: 0.5,
  picture: 0.6,
  wrong: 0.6,
  wipe: 0.7,
  complete: 0.6,
  "activity-complete": 0.7,
  tick: 0.5,
};

// How often the screen asks autoAction and refreshes the view.
const TICK_MILLISECONDS = 200;
// How often a held Shoot button looks whether the next shot can go, and the time between two.
const HOLD_CHECK_MILLISECONDS = 40;
const SHOT_MILLISECONDS = 262;
// A guest's shots travel to the host, so they are spaced a little wider.
const GUEST_EXTRA_MILLISECONDS = 45;
// A press made before the seat's next move is allowed is kept this long, and no more than
// this many are kept, one for each Guardian. They go one after the other.
const KEPT_PRESS_MILLISECONDS = 500;
const KEPT_PRESS_COUNT = 4;
// A press on a plate this soon after a new picture came up was still meant for the last one.
const STALE_PRESS_MILLISECONDS = 450;
// The last seconds of the song that tick and are drawn in the warning colour.
const LOW_SECONDS = 10;

const LIVE_PHASES = ["adds", "prisms", "damage", "puzzle"];
const GUARDIAN_COUNT = 4;
const FOE_COUNT = 6;
const PLATE_COUNT = 9;
const PLATE_KEYS = ["Q", "W", "E", "A", "S", "D", "Z", "X", "C"];
const WALL_WORDS = ["left", "middle", "right"];
const PRISM_LABELS = ["Left", "Back", "Right"];
const PIECE_WORDS = ["top left", "top middle", "top right", "middle left", "centre", "middle right", "bottom left", "bottom middle", "bottom right"];

// The small Taken of each floor, all together. More than one Thrall are still Thrall.
const FOE_PLURALS = ["Thrall", "Psions", "Acolytes"];

const PANEL_TITLES = {
  intro: "Ready?",
  adds: "Clear the Taken",
  prisms: "Break her shield",
  damage: "Shoot her!",
  puzzle: "The puzzle room",
  break: "Catch your breath",
  done: "That's the run",
};

// One friendly line for each hint: for somebody alone, and in a party where it differs.
const HINT_LINES = {
  start: "The song starts when you do.",
  taken: "Shoot all of them. The Eye of Riven leaves the Taken Essence behind.",
  crystal: "Get a Guardian onto every crystal plate.",
  beam: "Shoot the Guardian on your right. All three, the same way round.",
  wait: "Give your team a second.",
  fire: "Keep shooting! She wipes you if this bar doesn't go.",
  essence: "She's nearly done. Use the Taken Essence!",
  read: "Find the four missing pieces, then stand on their plates.",
  stand: "Good, that's right. Now the next one.",
  hold: "Stay right there.",
  move: "Somebody's on the wrong plate. Move them.",
  swap: "Right plates, wrong Guardians. Swap somebody round.",
  phalanx: "Phalanx! Shoot it before it slams.",
  rest: "The next floor starts by itself.",
};
const PARTY_HINT_LINES = {
  crystal: "Get onto a free crystal plate.",
  read: "Find a missing piece, then stand on its plate.",
  move: "You're on the wrong plate. Move.",
  swap: "Right plate, but nobody else can do the rest. Swap with someone.",
};

// What went wrong, in words, for each kind of event.
const EVENT_LINES = {
  crossed: "The beams crossed. Everyone shoots the same way round.",
  burnt: "{who} burned up. Don't stand there too long.",
  wrong: "That plate's not in this picture.",
  reused: "{who} already used that plate. Someone else has to take it.",
  pushed: "The Phalanx knocked {who} off.",
};

const LOSS_LINES = {
  song: "Shuro Chi finished her song.",
  attack: "Her attack hit and wiped you.",
};

/* The start page. */

// The "How to play" text for the game's start page.
export function rulesHtml() {
  const sections = rulesSectionsHtml([
    {
      points: [
        "There are three floors. Shuro Chi sings on each one, and if she finishes her song you lose that floor.",
        "Clear the Taken, then get a Guardian onto each of the three crystals.",
        "Each of them shoots the Guardian on their right. A full triangle breaks her shield.",
        "Now shoot her, fast! She wipes everyone unless a health bar goes down in time.",
      ],
    },
    {
      title: "The puzzle room",
      points: [
        "The picture on the wall has four pieces missing. Stand on the four plates that match.",
        "Pretend you're facing that wall. The plates nearest to it are the picture's top row.",
        "Nobody can use the same plate twice, so swap your Guardians around.",
      ],
    },
    {
      title: "With friends",
      points: ["Everyone plays one Guardian. Bots fill any empty seats."],
    },
  ]);
  return `${sections}<p class="muted play-rules-credit">You can play with buttons, by tapping the picture or with the keyboard.<br>Based on the Last Wish raid in Destiny 2.</p>`;
}

// Extras under the start panel: the sound control.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "sc-intro";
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
  let seat = 0;
  if (hasCoop && Number.isInteger(run.coop.guardian)) {
    seat = run.coop.guardian;
  }
  try {
    return viewFor(run.session.state, seat, run.session.elapsed());
  } catch (error) {
    return null;
  }
}

// "1 bar" or "2 bars".
function countText(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

// What happened on a floor, in one line.
function floorLine(result) {
  if (result === null || result === undefined) {
    return "Not played";
  }
  if (result.outcome === "won") {
    return "Cleared";
  }
  if (Object.hasOwn(LOSS_LINES, result.reason)) {
    return LOSS_LINES[result.reason];
  }
  return "Wiped";
}

// The look back on the score page: a row for every floor. On the page behind a shared
// score link (isShared) it doesn't say "your".
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finishedView(run);
  if (view === null || !Array.isArray(view.results)) {
    return "";
  }
  const rows = view.results.map((result, floor) => {
    let bars = 0;
    let pictures = 0;
    let slips = 0;
    let base = 0;
    if (result !== null && result !== undefined) {
      bars = result.bars;
      pictures = result.pictures;
      slips = result.slips;
      base = result.base;
    }
    return `<tr><td>Floor ${floor + 1}</td><td>${floorLine(result)}</td><td class="num">${bars}</td><td class="num">${pictures}</td><td class="num">${slips}</td><td class="num">${base}</td></tr>`;
  }).join("");
  let headingText = "How your floors went";
  if (isShared) {
    headingText = "How the floors went";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${headingText}</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table play-table">
          <thead><tr><th>Floor</th><th>What happened</th><th class="num">Health bars</th><th class="num">Pictures</th><th class="num">Slips</th><th class="num">Base points</th></tr></thead>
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

// "1:07" for a number of milliseconds (never negative).
function clockText(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// "7 s" for a number of milliseconds.
function secondsText(milliseconds) {
  return `${Math.max(0, Math.ceil(milliseconds / 1000))} s`;
}

// Changes an element's words only when they are different, so a screen reader isn't
// told the same thing twice.
function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

function capitalised(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Where the wall picture hangs, in words: "on the left wall".
function wallText(picture) {
  return `on the ${WALL_WORDS[picture]} wall`;
}

// "Eight snake on the left wall. Missing: top left, centre."
function pictureText(puzzle) {
  const missing = puzzle.missing.map((piece) => {
    return PIECE_WORDS[piece];
  });
  return `${SYMBOL_NAMES[puzzle.symbol]} ${wallText(puzzle.picture)}. Missing: ${missing.join(", ")}.`;
}

// One action button. `data` holds its data attributes, and the key is the small letter
// shown on a computer.
function buttonHtml(act, label, { data = {}, key = "", className = "" } = {}) {
  const attributes = Object.keys(data).map((name) => {
    return ` data-${name}="${data[name]}"`;
  }).join("");
  let keyHtml = "";
  if (key !== "") {
    keyHtml = `<kbd class="sc-key" aria-hidden="true">${key}</kbd>`;
  }
  return `<button class="btn sc-btn ${className}" type="button" data-act="${act}"${attributes}><span class="sc-btn-text">${label}</span>${keyHtml}</button>`;
}

/* The panels, one for each phase. They are built once when the phase starts and only
   touched up after that, so a held button is never swapped away under a thumb and the
   keyboard focus stays where it is. */

function introPanelHtml() {
  return `
    <ol class="sc-brief">
      <li><b>Clear</b> the Taken.</li>
      <li><b>Crystals:</b> grab all three and shoot to your right.</li>
      <li><b>Shoot her</b> until a health bar's gone. Do that twice.</li>
      <li><b>Puzzle room:</b> stand on the plates that match the missing pieces.</li>
    </ol>
    ${buttonHtml("go", "Start", { key: "Enter", className: "btn-primary sc-wide" })}`;
}

function foesPanelHtml() {
  let html = `<div class="sc-row sc-foes">`;
  for (let foe = 0; foe < FOE_COUNT; foe += 1) {
    html += buttonHtml("shoot", "", { data: { n: foe }, key: String(foe + 1), className: "sc-foe" });
  }
  return `${html}</div><p class="sc-small">The number's how many shots it takes.</p>`;
}

// Three columns, one for each crystal: the crystal, then the two ways its holder can shoot.
function crystalPanelHtml() {
  let html = `<div class="sc-row">`;
  for (let prism = 0; prism < 3; prism += 1) {
    html += `<div class="sc-prism" role="group" aria-label="${PRISM_LABELS[prism]} crystal" data-group="${prism}">
      ${buttonHtml("prism", "", { data: { prism }, key: String(prism + 1), className: "sc-crystal" })}
      ${buttonHtml("beam", "Shoot left", { data: { prism, n: "left" } })}
      ${buttonHtml("beam", "Shoot right", { data: { prism, n: "right" } })}
      <p class="sc-small" data-beam></p>
    </div>`;
  }
  return `${html}</div><p class="sc-small">Left and right are as that Guardian sees it, facing her.</p>`;
}

function damagePanelHtml() {
  return `
    <div class="sc-meter-line"><span>This health bar</span><b data-hits></b></div>
    <div class="sc-meter" role="meter" aria-label="Shots landed on this health bar" aria-valuemin="0" data-hits-meter><i></i></div>
    <div class="sc-meter-line"><span>Her attack</span><b data-attack></b></div>
    <div class="sc-meter is-attack" aria-hidden="true" data-attack-meter><i></i></div>
    ${buttonHtml("fire", "Hold to shoot", { key: "Space", className: "btn-primary sc-wide sc-shoot" })}
    ${buttonHtml("super", "Taken Essence", { key: "E", className: "sc-wide sc-essence" })}`;
}

// The picture, the four Guardians and the nine plates. The plates are always as in the
// room facing the middle picture. Which wall the picture hangs on is marked at that edge.
function puzzlePanelHtml(isParty) {
  let chips = "";
  for (let guardian = 0; guardian < GUARDIAN_COUNT; guardian += 1) {
    let key = String(guardian + 1);
    if (isParty) {
      key = "";
    }
    chips += `<button class="btn sc-btn sc-chip is-coat-${guardian}" type="button" data-act="pick" data-guardian="${guardian}">
      <span class="sc-coat" aria-hidden="true">${guardian + 1}</span><span class="sc-chip-name"></span><small></small><kbd class="sc-key" aria-hidden="true">${key}</kbd></button>`;
  }
  let plates = "";
  for (let plate = 0; plate < PLATE_COUNT; plate += 1) {
    plates += `<button class="sc-plate" type="button" data-act="step" data-plate="${plate}"><span class="sc-plate-who" aria-hidden="true"></span><kbd class="sc-key" aria-hidden="true">${PLATE_KEYS[plate]}</kbd></button>`;
  }
  return `
    <div class="sc-puzzle">
      <figure class="sc-disc"><canvas width="330" height="330" role="img" data-disc></canvas><figcaption data-wall></figcaption></figure>
      <div class="sc-grid" data-grid role="group" aria-label="Plates, as you face the middle wall">${plates}</div>
    </div>
    <div class="sc-chips" role="group" aria-label="Guardians">${chips}</div>
    <div class="sc-row sc-row-two">
      ${buttonHtml("phalanx", "Shoot the Phalanx", { key: "F", className: "sc-phalanx" })}
      ${buttonHtml("off", "Step down", { key: "R" })}
    </div>`;
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done }) {
  const session = run.session;
  const coop = run.coop;
  const hasCoop = coop !== null && coop !== undefined;
  const isGuest = hasCoop && coop.isHost === false;
  // The seat this screen is for: 0 alone, the seat in a party, and for a guest whatever
  // the first view says.
  let mySeat = 0;
  if (hasCoop && Number.isInteger(coop.guardian)) {
    mySeat = coop.guardian;
  }

  const root = document.createElement("div");
  root.className = "sc";
  root.innerHTML = `
    <div class="sc-bar">
      <b class="sc-floor" data-floor-text></b>
      <div class="sc-boss"><span>Shuro Chi</span><ul class="sc-bars" role="img" data-bars>${"<li></li>".repeat(6)}</ul></div>
      <p class="sc-clock"><span data-timer-label></span> <b data-timer></b></p>
      <div class="sc-sound"></div>
    </div>
    <div class="sc-main">
      <div class="sc-left">
        <div class="sc-stage" data-stage><p class="sc-still" data-still></p></div>
        <div class="sc-lines">
          <p class="sc-status" data-status role="status"></p>
          <p class="sc-hint" data-hint aria-live="polite"></p>
        </div>
      </div>
      <div class="sc-right">
        <section class="sc-panel" aria-labelledby="scPanelTitle">
          <h2 class="sc-panel-title" id="scPanelTitle" data-panel-title tabindex="-1"></h2>
          <div class="sc-panel-body" data-panel></div>
        </section>
        <section class="sc-card" data-team-card hidden><h3>Your team</h3><ul class="sc-team" data-team></ul></section>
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

  /* Sound. */

  const startSettings = getSettings();
  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: SOUND_LEVELS, enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  // Whether the game can be seen. When you go to another page of the site in the middle of
  // a run, the game stays in the page out of sight, and mustn't be heard or take any keys.
  function isOnScreen() {
    return root.getClientRects().length > 0;
  }

  function playSound(name) {
    if (isOnScreen()) {
      player.play(name);
    }
  }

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
  root.querySelector(".sc-sound").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    unlockSound();
  });
  unlockSound();

  /* State of the screen. */

  let view = null;
  let viewArrivedAt = performance.now();
  let statusMessage = "She's waiting for you.";
  let isDestroyed = false;
  let isOverReported = false;
  let drawnPhase = null;
  let drawnDiscKey = "";
  let drawnTeamKey = "";
  let lastTick = 0;
  // Whether Shoot is held down, and when the last shot went.
  let heldBy = null;
  // Whether the space bar has been down since it started shooting.
  let isSpaceDown = false;
  let lastShotAt = -10000;
  // Presses made a moment too early, in order: { action, notBefore (the game's time), until (the browser's) }.
  let keptPresses = [];
  // When the wall picture in play came up, in the browser's time.
  let pictureShownAt = -10000;
  // When a guest's next move may go, in the browser's time: their view is always a little old.
  let guestFreeAt = 0;
  // The phase the current press began in. A thumb that comes off Shoot just as the panel
  // changes mustn't press whatever has turned up under it.
  let pressPhase = null;
  // The Guardian picked for the next plate, alone. Null sends the next free one.
  let pickedGuardian = null;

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

  /* The stage: a still picture, then the 3D rooms in its place. */

  // Somebody pressed a thing on the stage.
  function onStagePress(target) {
    if (view === null || target === null || typeof target !== "object") {
      return;
    }
    if (target.k === "step") {
      pressPlate(target.p);
      return;
    }
    if (target.k === "beam") {
      pressHolder(target.q);
      return;
    }
    if (target.k === "fire") {
      shootIfReady();
      return;
    }
    submit(target);
  }

  let stage = null;

  // Loads the 3D rooms. Anything that goes wrong leaves the still picture.
  async function loadRoom() {
    let room = null;
    const host = document.createElement("div");
    host.className = "sc-room";
    try {
      const module = await import("./shuro-chi-scene.js");
      if (isDestroyed) {
        return;
      }
      stageElement.append(host);
      room = await module.createRoom(host, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onStagePress });
      if (!isDestroyed && room.isWebGl()) {
        stage = room;
        stage.setMotionReduced(isMotionReduced());
        if (view !== null) {
          stage.update(view, nowTime(), guardianUpNext());
        }
        root.classList.add("has-room");
        warmDestinillionAssets([THREE_URL]);
        return;
      }
    } catch (error) {
      console.warn("[shuro-chi] the 3D rooms could not start, so the still picture stays", error);
    }
    if (room !== null) {
      room.destroy();
    }
    host.remove();
    find("still").textContent = "The 3D rooms can't run here. The buttons do everything.";
  }
  loadRoom();

  const resizeWatcher = new ResizeObserver(() => {
    if (stage !== null) {
      stage.resize();
    }
  });
  resizeWatcher.observe(stageElement);

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Re-reads the motion setting and tells the page and the stage.
  function onMotionChange() {
    const isReduced = isMotionReduced();
    root.classList.toggle("is-reduced", isReduced);
    if (stage !== null) {
      stage.setMotionReduced(isReduced);
    }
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

  // Sends one move. Alone and as the host: stamp it and act it. As a guest: ask the host.
  // Returns whether it was taken (a guest only finds out from the next view).
  function send(action) {
    if (view === null || isDestroyed) {
      return false;
    }
    unlockSound();
    if (isGuest) {
      coop.sendIntent(action);
      guestFreeAt = performance.now() + SHOT_MILLISECONDS + GUEST_EXTRA_MILLISECONDS;
      return true;
    }
    stepClock();
    const isTaken = session.act({ ...action, t: session.elapsed(), g: mySeat });
    if (isTaken) {
      refresh();
    }
    return isTaken;
  }

  // Sends a move, or keeps it for a moment when this seat's next one isn't due yet.
  function submit(action) {
    if (view === null) {
      return;
    }
    if (isBusy() || keptPresses.length > 0) {
      keepPress(action, view.readyAt);
      return;
    }
    sendAndPlay(action);
  }

  // Whether this seat has only just made a move, so that the next one has to wait.
  function isBusy() {
    return nowTime() < view.readyAt || performance.now() < guestFreeAt;
  }

  // Keeps a press until the game's time `notBefore`, behind the ones that already wait. The
  // same press isn't kept twice.
  function keepPress(action, notBefore) {
    const isKnown = keptPresses.some((kept) => {
      return JSON.stringify(kept.action) === JSON.stringify(action);
    });
    if (isKnown || keptPresses.length >= KEPT_PRESS_COUNT) {
      return;
    }
    const wait = Math.max(0, notBefore - nowTime()) + keptPresses.length * SHOT_MILLISECONDS;
    keptPresses.push({ action, notBefore, until: performance.now() + wait + KEPT_PRESS_MILLISECONDS });
  }

  // Sends a move and plays its sound if it was taken.
  function sendAndPlay(action) {
    if (!send(action)) {
      return;
    }
    if (action.k === "shoot" || action.k === "phalanx") {
      playSound("shot");
    } else if (action.k === "prism") {
      playSound("crystal");
    } else if (action.k === "beam") {
      playSound("beam");
    } else if (action.k === "step") {
      playSound("stand");
    }
  }

  // Sends the first kept press once the seat is free and whatever it waits for is open, and
  // forgets it when it's too old.
  function tryKeptPress() {
    if (keptPresses.length === 0 || view === null || isBusy() || nowTime() < keptPresses[0].notBefore) {
      return;
    }
    const kept = keptPresses.shift();
    if (performance.now() <= kept.until) {
      sendAndPlay(kept.action);
    }
  }

  // Whether a kept press already sends somebody to this plate.
  function isPlateKept(plate) {
    return keptPresses.some((kept) => {
      return kept.action.k === "step" && kept.action.p === plate;
    });
  }

  // Whether a kept press already sends this Guardian somewhere.
  function isGuardianKept(guardian) {
    return keptPresses.some((kept) => {
      return kept.action.k === "step" && kept.action.h === guardian;
    });
  }

  // Fires the next shot of a held button if enough time has gone by.
  function shootIfReady() {
    if (view === null || isDestroyed || view.phase !== "damage") {
      return;
    }
    let gap = SHOT_MILLISECONDS;
    if (isGuest) {
      gap += GUEST_EXTRA_MILLISECONDS;
    }
    const now = performance.now();
    if (now - lastShotAt < gap) {
      return;
    }
    if (send({ k: "fire" })) {
      lastShotAt = now;
      playSound("shot");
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
    tryKeptPress();
  }, HOLD_CHECK_MILLISECONDS);

  /* Guardians and plates. */

  function isDazed(guardian) {
    return view.guardians[guardian].dazedUntil > nowTime();
  }

  // Whether everybody may know that this Guardian has used this plate.
  function hasUsed(guardian, plate) {
    const used = view.guardians[guardian].used;
    return used !== null && used.includes(plate);
  }

  // The Guardian that a press on `plate` would send. plate null asks who's next anyway.
  function nextGuardian(plate) {
    if (view.isParty) {
      return view.you;
    }
    if (pickedGuardian !== null) {
      return pickedGuardian;
    }
    const free = view.guardians.filter((entry) => {
      return entry.plate === null && !isDazed(entry.guardian) && !isGuardianKept(entry.guardian);
    });
    const fitting = free.find((entry) => {
      return plate === null || !hasUsed(entry.guardian, plate);
    });
    if (fitting !== undefined) {
      return fitting.guardian;
    }
    return null;
  }

  // Whose used plates the room dims: the same Guardian as on the panel's buttons. null outside
  // the puzzle room.
  function guardianUpNext() {
    if (view.phase !== "puzzle") {
      return null;
    }
    return nextGuardian(null);
  }

  // Picks a Guardian for the next plate, or lets them go again.
  function pickGuardian(guardian) {
    if (view.isParty) {
      return;
    }
    if (pickedGuardian === guardian) {
      pickedGuardian = null;
    } else {
      pickedGuardian = guardian;
    }
    draw();
  }

  // A press on a plate: it sends the picked Guardian or the next free one there. A plate
  // with your own Guardian on it picks that Guardian instead.
  function pressPlate(plate) {
    if (view.puzzle === null || performance.now() - pictureShownAt < STALE_PRESS_MILLISECONDS) {
      return;
    }
    const standing = view.guardians.find((entry) => {
      return entry.plate === plate;
    });
    if (standing !== undefined) {
      if (standing.isYours && !view.isParty) {
        pickGuardian(standing.guardian);
      } else if (!standing.isYours) {
        say(`${standing.name}'s already on that plate.`);
      }
      return;
    }
    if (isPlateKept(plate)) {
      return;
    }
    const guardian = nextGuardian(plate);
    if (guardian === null) {
      say("Nobody's free for that plate. Pick a Guardian first.");
      return;
    }
    if (isDazed(guardian)) {
      let line = `${guardianName(guardian)} needs a second to get up.`;
      if (view.isParty) {
        line = "You need a second to get up.";
      }
      say(line);
      return;
    }
    pickedGuardian = null;
    const action = { k: "step", h: guardian, p: plate };
    if (view.puzzle.openAt > nowTime()) {
      // The next picture is still coming up, so the press waits for it however long that takes.
      keepPress(action, view.puzzle.openAt);
      draw();
      return;
    }
    submit(action);
  }

  // The Guardian who steps down when "Step down" is pressed.
  function steppingDown() {
    if (view.isParty) {
      if (view.guardians[view.you].plate === null) {
        return null;
      }
      return view.you;
    }
    if (pickedGuardian !== null && view.guardians[pickedGuardian].plate !== null) {
      return pickedGuardian;
    }
    return null;
  }

  // The crystal plate that somebody on `prism` shoots at to their "left" or "right".
  function beamTarget(prism, way) {
    const right = prismOnTheRight(prism);
    if (way === "right") {
      return right;
    }
    return prismOnTheRight(right);
  }

  // A press on a Guardian holding a crystal, in the room: whoever of yours hasn't shot yet
  // and has them on the right shoots them, else anybody of yours who hasn't.
  function pressHolder(target) {
    const ready = view.prisms.filter((entry) => {
      return entry.isYours && entry.guardian !== null && entry.target === null && entry.prism !== target;
    });
    if (ready.length === 0) {
      return;
    }
    const usual = ready.find((entry) => {
      return prismOnTheRight(entry.prism) === target;
    });
    let shooter = ready[0];
    if (usual !== undefined) {
      shooter = usual;
    }
    submit({ k: "beam", p: shooter.prism, q: target });
  }

  /* What gets said. */

  // Puts a line in the status, where a screen reader hears it.
  function say(text) {
    statusMessage = text;
    setText(statusElement, text);
  }

  // "You", a player's name, or "Guardian 2".
  function guardianName(guardian) {
    if (view.isParty && guardian === view.you) {
      return "You";
    }
    return view.guardians[guardian].name;
  }

  // A Guardian's name in the middle of a sentence, "Guardian 2" or "you".
  function guardianNameInside(guardian) {
    if (view.isParty && guardian === view.you) {
      return "you";
    }
    return view.guardians[guardian].name;
  }

  // The line for a mistake or a push.
  function eventLine(event) {
    let line = EVENT_LINES[event.kind];
    if (event.guardian === null || event.guardian === undefined) {
      return line.replace("{who}", "Someone");
    }
    if (line.startsWith("{who}")) {
      line = line.replace("{who}", guardianName(event.guardian));
    }
    return line.replace("{who}", guardianNameInside(event.guardian));
  }

  // Says and plays what changed between two views.
  function announce(before, next) {
    if (next.lastEvent !== null && (before.lastEvent === null || before.lastEvent.at !== next.lastEvent.at || before.lastEvent.kind !== next.lastEvent.kind)) {
      playSound("wrong");
      say(eventLine(next.lastEvent));
    }
    if (next.phase !== before.phase) {
      announcePhase(before, next);
      return;
    }
    announceAway(before, next);
    if (next.phase === "damage" && next.damage.isInterrupted && !before.damage.isInterrupted) {
      playSound("shield");
      say("Interrupted! That buys you a few more seconds.");
    }
    if (next.phase === "puzzle") {
      if (next.puzzle.picture !== before.puzzle.picture) {
        playSound("picture");
        say(`That's it! ${pictureText(next.puzzle)}`);
      } else if (next.puzzle.filled.length > before.puzzle.filled.length) {
        playSound("piece");
      }
      if (next.puzzle.phalanx !== null && before.puzzle.phalanx === null) {
        say("A Phalanx just walked in!");
      }
    }
  }

  // Says when a bot starts to stand in for somebody who doesn't move, and when you're back.
  function announceAway(before, next) {
    next.seats.forEach((seat, index) => {
      if (seat.isAway === before.seats[index].isAway) {
        return;
      }
      if (seat.isYou && seat.isAway) {
        say("Still there? A bot's playing for you until you make a move.");
      } else if (seat.isYou) {
        say("Welcome back! Your Guardian's yours again.");
      } else if (seat.isAway) {
        say(`${seat.name} isn't moving, so a bot's standing in.`);
      }
    });
  }

  function announcePhase(before, next) {
    if (next.phase === "adds") {
      if (before.phase === "damage") {
        playSound("complete");
        say("There goes a health bar! She's calling more Taken.");
        return;
      }
      say(`Floor ${next.floor + 1}. ${FOE_PLURALS[next.floor]}, and a Knight behind them.`);
      return;
    }
    if (next.phase === "prisms") {
      say("Shuro's tempo quickens! Grab the crystals.");
      return;
    }
    if (next.phase === "damage") {
      playSound("shield");
      say("Her shield's down!");
      return;
    }
    if (next.phase === "puzzle") {
      playSound("complete");
      say(pictureText(next.puzzle));
      return;
    }
    const finished = next.results.findLast((result) => {
      return result !== null;
    });
    if (finished === undefined) {
      return;
    }
    if (finished.outcome !== "won") {
      playSound("wipe");
    } else if (next.phase === "done") {
      playSound("activity-complete");
    } else {
      playSound("complete");
    }
    say(endLine(next, finished));
  }

  // The line at the end of a floor or of the run.
  function endLine(next, finished) {
    if (finished.outcome !== "won") {
      return floorLine(finished);
    }
    if (next.phase !== "done") {
      return "Floor cleared!";
    }
    if (next.isFreed) {
      return "The song's over. Shuro Chi is free.";
    }
    return "You held out to the end.";
  }

  /* Drawing. */

  // Reads the newest view (alone and host), then draws it.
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

  // Takes a new view: says what changed and draws it.
  function acceptView(next) {
    if (isDestroyed || next === null || next === undefined) {
      return;
    }
    const before = view;
    view = next;
    viewArrivedAt = performance.now();
    mySeat = view.you;
    if (before !== null) {
      announce(before, view);
      if (before.phase === "puzzle" && (view.phase !== "puzzle" || view.puzzle.picture !== before.puzzle.picture)) {
        pickedGuardian = null;
        keptPresses = [];
        pictureShownAt = performance.now();
      }
      if (before.phase !== "puzzle" && view.phase === "puzzle") {
        pictureShownAt = performance.now();
      }
      if (before.phase !== view.phase || before.floor !== view.floor || before.fight !== view.fight) {
        keptPresses = [];
      }
    }
    draw();
  }

  // Draws the whole screen from `view`.
  function draw() {
    if (view === null) {
      return;
    }
    root.setAttribute("data-phase", view.phase);
    root.setAttribute("data-floor", String(view.floor));
    if (stage !== null) {
      stage.update(view, nowTime(), guardianUpNext());
    }
    drawBar();
    drawPanel();
    drawTeam();
    setText(statusElement, statusMessage);
    setText(hintElement, hintText());
    reportOver();
  }

  // The hint for now.
  function hintText() {
    if (view.hint === null) {
      return "";
    }
    if (view.isParty && Object.hasOwn(PARTY_HINT_LINES, view.hint)) {
      return PARTY_HINT_LINES[view.hint];
    }
    if (Object.hasOwn(HINT_LINES, view.hint)) {
      return HINT_LINES[view.hint];
    }
    return "";
  }

  // The floor, her health bars and the song.
  function drawBar() {
    setText(find("floor-text"), `Floor ${view.floor + 1} of ${view.floors}`);
    const bars = find("bars");
    Array.from(bars.children).forEach((item, index) => {
      item.classList.toggle("is-gone", index >= view.bars.left);
    });
    bars.setAttribute("aria-label", `${view.bars.left} of ${view.bars.full} health bars left`);
    let text = "";
    let label = "";
    let isLow = false;
    let isQuick = false;
    if (view.song !== null) {
      let rate = 1;
      isQuick = view.song.isQuick;
      label = "Her song";
      if (isQuick) {
        rate = 2;
        label = "Song, 2× speed";
      }
      const left = Math.max(0, view.song.left - (nowTime() - view.t) * rate);
      text = clockText(left);
      isLow = left <= LOW_SECONDS * 1000;
      const second = Math.ceil(left / 1000);
      if (isLow && second >= 1 && second !== lastTick) {
        lastTick = second;
        playSound("tick");
      }
    } else if (view.phase === "break") {
      label = "Next floor";
      text = clockText(view.startsAt - nowTime());
    }
    timerElement.classList.toggle("is-low", isLow || isQuick);
    timerElement.classList.toggle("is-ending", isLow);
    setText(timerElement, text);
    setText(timerLabelElement, label);
  }

  // Changes one button's words and whether it can be used. A button that can't be used
  // keeps the focus, so it's marked and not switched off.
  function setButton(button, label, isUsable) {
    setText(button.querySelector(".sc-btn-text"), label);
    button.setAttribute("aria-disabled", String(!isUsable));
  }

  // Builds the panel when a new phase starts, then brings it up to date.
  function drawPanel() {
    if (view.phase !== drawnPhase) {
      buildPanel();
    }
    if (view.phase === "adds") {
      updateFoes();
    } else if (view.phase === "prisms") {
      updateCrystals();
    } else if (view.phase === "damage") {
      updateDamage();
    } else if (view.phase === "puzzle") {
      updatePuzzle();
    }
  }

  // Puts the new phase's panel in place. The keyboard focus moves to the panel's heading
  // if it was in the old panel or nowhere, or straight to Start or the score.
  function buildPanel() {
    drawnPhase = view.phase;
    drawnDiscKey = "";
    const focused = document.activeElement;
    const isFocusHere = panelElement.contains(focused) || focused === panelTitleElement;
    // The name window that opened the game still has the focus when it has just closed.
    const isFocusNowhere = focused === null || focused === document.body || focused.closest(".modal-backdrop") !== null;
    setText(panelTitleElement, PANEL_TITLES[view.phase]);
    if (view.phase === "intro") {
      panelElement.innerHTML = introPanelHtml();
    } else if (view.phase === "adds") {
      panelElement.innerHTML = foesPanelHtml();
    } else if (view.phase === "prisms") {
      panelElement.innerHTML = crystalPanelHtml();
    } else if (view.phase === "damage") {
      panelElement.innerHTML = damagePanelHtml();
    } else if (view.phase === "puzzle") {
      panelElement.innerHTML = puzzlePanelHtml(view.isParty);
    } else {
      panelElement.innerHTML = endPanelHtml();
    }
    if (view.phase !== "damage") {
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

  // A finished floor's points, in the break and at the end.
  function endPanelHtml() {
    const played = view.results.map((result, floor) => {
      return { result, floor };
    }).filter((entry) => {
      return entry.result !== null;
    });
    const items = played.map(({ result, floor }) => {
      const parts = [countText(result.bars, "health bar")];
      if (floor < view.floors - 1) {
        parts.push(countText(result.pictures, "picture"));
      }
      parts.push(countText(result.slips, "slip"));
      return `<li><b>Floor ${floor + 1}: ${floorLine(result)}</b><span>${parts.join(", ")}</span><strong>${result.base} points</strong></li>`;
    }).join("");
    let button = "";
    if (view.phase === "done") {
      button = buttonHtml("done", "See your score", { key: "Enter", className: "btn-primary sc-wide" });
    }
    return `<ul class="sc-floors">${items}</ul>${button}`;
  }

  function updateFoes() {
    for (const button of panelElement.querySelectorAll('[data-act="shoot"]')) {
      const foe = view.foes[Number(button.getAttribute("data-n"))];
      let label = foe.name;
      let spoken = `${foe.name}, ${countText(foe.hitsLeft, "shot")} to go`;
      if (foe.hitsLeft === 0) {
        spoken = `${foe.name}, down`;
      } else if (foe.hitsLeft > 1) {
        label += ` ${foe.hitsLeft}`;
      }
      button.classList.toggle("is-down", foe.hitsLeft === 0);
      setButton(button, label, foe.hitsLeft > 0);
      button.setAttribute("aria-label", spoken);
    }
  }

  function updateCrystals() {
    const now = nowTime();
    const burnTime = LEVELS[view.floor].prismBurnMilliseconds;
    const isEveryPlateHeld = view.prisms.every((entry) => {
      return entry.guardian !== null;
    });
    const isHoldingOne = view.prisms.some((entry) => {
      return entry.isYours;
    });
    for (const group of panelElement.querySelectorAll("[data-group]")) {
      const prism = Number(group.getAttribute("data-group"));
      const entry = view.prisms[prism];
      const crystalButton = group.querySelector('[data-act="prism"]');
      let label = `${PRISM_LABELS[prism]} crystal`;
      let beamText = "";
      if (entry.guardian !== null) {
        const left = entry.burnsAt - now;
        label = `${guardianName(entry.guardian)}, ${secondsText(left)}`;
        crystalButton.style.setProperty("--sc-burn", String(Math.max(0, Math.min(1, left / burnTime))));
      }
      if (entry.target !== null) {
        let way = "left";
        if (prismOnTheRight(prism) === entry.target) {
          way = "right";
        }
        beamText = `Shot ${way}`;
      }
      group.classList.toggle("is-held", entry.guardian !== null);
      group.classList.toggle("is-yours", entry.isYours);
      setButton(crystalButton, label, entry.guardian === null && (!view.isParty || !isHoldingOne));
      const isReady = entry.isYours && isEveryPlateHeld && entry.target === null;
      for (const button of group.querySelectorAll('[data-act="beam"]')) {
        button.setAttribute("aria-disabled", String(!isReady));
      }
      setText(group.querySelector("[data-beam]"), beamText);
    }
  }

  function updateDamage() {
    const damage = view.damage;
    const left = Math.max(0, damage.endsAt - nowTime());
    setText(find("hits"), `${damage.hits} of ${damage.mostHits} shots`);
    const meter = find("hits-meter");
    meter.setAttribute("aria-valuemax", String(damage.mostHits));
    meter.setAttribute("aria-valuenow", String(damage.hits));
    meter.firstElementChild.style.width = `${100 - (damage.hits / damage.mostHits) * 100}%`;
    setText(find("attack"), `lands in ${secondsText(left)}`);
    let attackTime = ATTACK_MILLISECONDS;
    if (damage.isInterrupted) {
      attackTime += INTERRUPT_MILLISECONDS;
    }
    find("attack-meter").firstElementChild.style.width = `${Math.max(0, Math.min(100, (1 - left / attackTime) * 100))}%`;
    find("attack-meter").classList.toggle("is-near", left < 3500);
    panelElement.querySelector(".sc-shoot").setAttribute("aria-disabled", "false");
    const essence = panelElement.querySelector(".sc-essence");
    let label = "Use the Taken Essence";
    if (!damage.canUseEssence) {
      label = "The Essence is used up";
      if (view.isParty && !damage.isInterrupted && view.essenceAt > nowTime()) {
        label = `You can't use another for ${secondsText(view.essenceAt - nowTime())}`;
      }
    }
    essence.classList.toggle("is-ready", damage.canUseEssence);
    setButton(essence, label, damage.canUseEssence);
  }

  // Repaints the wall picture when it, or a filled piece, has changed.
  function updateDisc() {
    const puzzle = view.puzzle;
    const key = `${view.floor}:${puzzle.picture}:${puzzle.filled.join(",")}`;
    if (key === drawnDiscKey) {
      return;
    }
    drawnDiscKey = key;
    const canvas = find("disc");
    paintDisc(canvas, puzzle);
    const open = puzzle.missing.filter((piece) => {
      return !puzzle.filled.includes(piece);
    });
    let spoken = pictureText(puzzle);
    if (open.length < puzzle.missing.length) {
      spoken = `${SYMBOL_NAMES[puzzle.symbol]} ${wallText(puzzle.picture)}. Still missing: ${open.map((piece) => {
        return PIECE_WORDS[piece];
      }).join(", ")}.`;
    }
    canvas.setAttribute("aria-label", spoken);
    find("wall").innerHTML = `<b>${capitalised(WALL_WORDS[puzzle.picture])} wall</b> ${puzzle.picture + 1} of ${puzzle.pictures}`;
    find("grid").setAttribute("data-wall-side", WALL_WORDS[puzzle.picture]);
  }

  // What a Guardian is up to, in a word or two, for their chip.
  function chipNote(entry, isNext) {
    if (isDazed(entry.guardian)) {
      return "Dazed";
    }
    if (entry.plate !== null) {
      return secondsText(entry.burnsAt - nowTime());
    }
    if (isNext && !view.isParty) {
      return "Next";
    }
    return "Free";
  }

  function updatePuzzle() {
    updateDisc();
    const next = nextGuardian(null);
    for (const chip of panelElement.querySelectorAll('[data-act="pick"]')) {
      const guardian = Number(chip.getAttribute("data-guardian"));
      const entry = view.guardians[guardian];
      const isPicked = !view.isParty && pickedGuardian === guardian;
      const isNext = guardian === next && !isPicked;
      chip.classList.toggle("is-picked", isPicked);
      chip.classList.toggle("is-next", isNext);
      chip.classList.toggle("is-dazed", isDazed(guardian));
      chip.classList.toggle("is-standing", entry.plate !== null);
      chip.setAttribute("aria-pressed", String(isPicked));
      chip.setAttribute("aria-disabled", String(view.isParty));
      const note = chipNote(entry, isNext);
      setText(chip.querySelector(".sc-chip-name"), guardianName(guardian));
      setText(chip.querySelector("small"), note);
      let spoken = `${guardianName(guardian)}, ${note.toLowerCase()}`;
      if (entry.plate !== null) {
        const left = Math.max(0, entry.burnsAt - nowTime());
        chip.style.setProperty("--sc-burn", String(Math.min(1, left / LEVELS[view.floor].plateBurnMilliseconds)));
        spoken = `${guardianName(guardian)}, on the ${plateName(entry.plate)} plate`;
      }
      if (entry.used !== null && entry.used.length > 0) {
        spoken += `. Used: ${entry.used.map(plateName).join(", ")}`;
      }
      chip.setAttribute("aria-label", spoken);
    }
    updatePlates(next);
    const phalanx = panelElement.querySelector('[data-act="phalanx"]');
    const hasPhalanx = view.puzzle.phalanx !== null;
    let phalanxLabel = "No Phalanx";
    if (hasPhalanx) {
      phalanxLabel = `Shoot the Phalanx, ${secondsText(view.puzzle.phalanx.slamsAt - nowTime())}`;
    }
    phalanx.classList.toggle("is-ready", hasPhalanx);
    setButton(phalanx, phalanxLabel, hasPhalanx);
    setButton(panelElement.querySelector('[data-act="off"]'), "Step down", steppingDown() !== null);
  }

  // The nine plates: who stands where, and which ones the Guardian up next can't use.
  function updatePlates(next) {
    for (const button of panelElement.querySelectorAll('[data-act="step"]')) {
      const plate = Number(button.getAttribute("data-plate"));
      const standing = view.guardians.find((entry) => {
        return entry.plate === plate;
      });
      let spoken = capitalised(plateName(plate));
      let who = "";
      let className = "sc-plate";
      if (standing !== undefined) {
        who = String(standing.guardian + 1);
        spoken += `, ${guardianNameInside(standing.guardian)}`;
        className += ` is-held is-coat-${standing.guardian}`;
        if (standing.isRight) {
          spoken += ", right plate";
          className += " is-right";
        } else {
          spoken += ", wrong plate";
          className += " is-wrong";
        }
      } else if (next !== null && hasUsed(next, plate)) {
        spoken += `, used by ${guardianNameInside(next)}`;
        className += " is-used";
      }
      if (button.className !== className) {
        button.className = className;
      }
      setText(button.querySelector(".sc-plate-who"), who);
      button.setAttribute("aria-label", spoken);
    }
  }

  // Who's who in a party. Only redrawn when it changed.
  function drawTeam() {
    const card = find("team-card");
    card.hidden = !view.isParty;
    if (!view.isParty) {
      return;
    }
    const key = JSON.stringify(view.seats);
    if (key === drawnTeamKey) {
      return;
    }
    drawnTeamKey = key;
    find("team").innerHTML = view.seats.map((seat, index) => {
      let tag = "";
      if (seat.isYou) {
        tag = " (you)";
      } else if (!seat.isHuman) {
        tag = " (bot)";
      }
      if (seat.isAway) {
        tag += " (away)";
      }
      return `<li class="is-coat-${index}"><span class="sc-coat" aria-hidden="true">${index + 1}</span><span><b>${escapeHtml(seat.name)}</b>${tag}</span></li>`;
    }).join("");
  }

  // Tells the host once that the game is over (so the score is sent and the server's
  // clock stops).
  function reportOver() {
    if (isOverReported || view.phase !== "done") {
      return;
    }
    isOverReported = true;
    stopHold();
    over();
  }

  /* Buttons. */

  // The panel's button under an event.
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
    if (button === null || event.button !== 0 || !button.classList.contains("sc-shoot")) {
      return;
    }
    startHold("pointer");
  }
  function onPointerEnd() {
    if (heldBy === "pointer") {
      stopHold();
    }
  }
  // A mouse press doesn't take the focus, so Space still shoots afterwards and doesn't
  // press the last button again.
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

  // The move a button stands for, or null when it does something else or nothing now.
  function moveOf(button) {
    const act = button.getAttribute("data-act");
    if (act === "shoot") {
      return { k: "shoot", n: Number(button.getAttribute("data-n")) };
    }
    if (act === "prism") {
      return { k: "prism", p: Number(button.getAttribute("data-prism")) };
    }
    if (act === "beam") {
      const prism = Number(button.getAttribute("data-prism"));
      return { k: "beam", p: prism, q: beamTarget(prism, button.getAttribute("data-n")) };
    }
    if (act === "off") {
      const guardian = steppingDown();
      pickedGuardian = null;
      return { k: "off", h: guardian };
    }
    return { k: act };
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
    if (act === "fire") {
      // A pointer has already shot on the way down. A click with no pointer behind it
      // comes from the keyboard or a screen reader.
      if (!isFromPointer) {
        shootIfReady();
      }
      return;
    }
    if (button.getAttribute("aria-disabled") === "true") {
      return;
    }
    if (act === "step") {
      pressPlate(Number(button.getAttribute("data-plate")));
    } else if (act === "pick") {
      pickGuardian(Number(button.getAttribute("data-guardian")));
    } else {
      submit(moveOf(button));
    }
  }
  panelElement.addEventListener("pointerdown", onPointerDown);
  panelElement.addEventListener("mousedown", onMouseDown);
  panelElement.addEventListener("contextmenu", onContextMenu);
  panelElement.addEventListener("click", onClick);
  window.addEventListener("pointerdown", rememberPressPhase, true);
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  window.addEventListener("blur", onBlur);

  /* Keys. */

  // Whether the keyboard belongs to something else now: another page, a text field, a
  // shortcut or an open window.
  function isKeyForSomethingElse(event) {
    if (!isOnScreen() || event.ctrlKey || event.altKey || event.metaKey) {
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
    return control !== null && !control.classList.contains("sc-shoot");
  }

  // The crystal holder an arrow key shoots for: the one whose column has the focus, else
  // the first of yours who hasn't shot.
  function arrowShooter() {
    const ready = view.prisms.filter((entry) => {
      return entry.isYours && entry.target === null;
    });
    const focused = document.activeElement;
    if (focused !== null) {
      const group = focused.closest("[data-group]");
      if (group !== null) {
        const prism = Number(group.getAttribute("data-group"));
        const isReady = ready.some((entry) => {
          return entry.prism === prism;
        });
        if (isReady) {
          return prism;
        }
      }
    }
    if (ready.length === 0) {
      return null;
    }
    return ready[0].prism;
  }

  // Does what a key stands for in this phase. Returns whether it stood for anything.
  function pressKey(key) {
    const number = Number(key);
    const isNumber = Number.isInteger(number) && key !== " ";
    if (view.phase === "adds" && isNumber && number >= 1 && number <= FOE_COUNT) {
      if (view.foes[number - 1].hitsLeft > 0) {
        submit({ k: "shoot", n: number - 1 });
      }
      return true;
    }
    if (view.phase === "prisms") {
      if (isNumber && number >= 1 && number <= 3) {
        submit({ k: "prism", p: number - 1 });
        return true;
      }
      if (key === "ArrowLeft" || key === "ArrowRight") {
        const prism = arrowShooter();
        if (prism !== null) {
          submit({ k: "beam", p: prism, q: beamTarget(prism, key.slice(5).toLowerCase()) });
        }
        return true;
      }
    }
    if (view.phase === "damage" && key.toLowerCase() === "e") {
      if (view.damage.canUseEssence) {
        submit({ k: "super" });
      }
      return true;
    }
    if (view.phase === "puzzle") {
      return pressPuzzleKey(key, number, isNumber);
    }
    return false;
  }

  function pressPuzzleKey(key, number, isNumber) {
    if (isNumber && number >= 1 && number <= GUARDIAN_COUNT) {
      pickGuardian(number - 1);
      return true;
    }
    const plate = PLATE_KEYS.indexOf(key.toUpperCase());
    if (plate !== -1) {
      pressPlate(plate);
      return true;
    }
    if (key.toLowerCase() === "f") {
      if (view.puzzle.phalanx !== null) {
        submit({ k: "phalanx" });
      }
      return true;
    }
    if (key.toLowerCase() === "r") {
      const guardian = steppingDown();
      if (guardian !== null) {
        pickedGuardian = null;
        submit({ k: "off", h: guardian });
      }
      return true;
    }
    return false;
  }

  function onKeyDown(event) {
    if (view === null || isKeyForSomethingElse(event)) {
      return;
    }
    // Space that was held down to shoot does nothing else until it comes up again, even when
    // the next phase starts under it. Otherwise it would scroll the page or press a new button.
    if (event.key === " " && isSpaceDown) {
      event.preventDefault();
      return;
    }
    if (event.key === " " && LIVE_PHASES.includes(view.phase) && !isOnOtherControl(event)) {
      event.preventDefault();
      if (view.phase === "damage" && !event.repeat) {
        isSpaceDown = true;
        startHold("space");
      }
      return;
    }
    if (event.key === "Enter" && !isOnOtherControl(event) && !event.repeat) {
      if (view.phase === "intro") {
        event.preventDefault();
        submit({ k: "go" });
      } else if (view.phase === "done") {
        event.preventDefault();
        done();
      }
      return;
    }
    if (event.key.length > 1 && !event.key.startsWith("Arrow")) {
      return;
    }
    if (!event.repeat && pressKey(event.key)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    if (event.key !== " " || !isSpaceDown) {
      return;
    }
    // Without this the browser would also click Shoot when it has the focus.
    event.preventDefault();
    isSpaceDown = false;
    if (heldBy === "space") {
      stopHold();
    }
  }
  // Another window has taken over, so nobody will hear the key or the finger come up.
  function onBlur() {
    isSpaceDown = false;
    stopHold();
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
        acceptView(viewFor(session.state, mySeat, session.elapsed()));
      }
    });
    refresh();
  }
  const tickTimer = window.setInterval(refresh, TICK_MILLISECONDS);

  // Play is often pressed far down the page. When the game doesn't fit where it is now, it
  // moves to the top of the screen.
  const placeAtStart = root.getBoundingClientRect();
  if (placeAtStart.top < 0 || placeAtStart.bottom > window.innerHeight) {
    root.scrollIntoView({ block: "start", behavior: "instant" });
  }

  return {
    // Stops the timers and listeners and takes the screen away.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      window.clearInterval(tickTimer);
      window.clearInterval(holdTimer);
      if (typeof stopListening === "function") {
        stopListening();
      }
      window.removeEventListener("pointerdown", rememberPressPhase, true);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      resizeWatcher.disconnect();
      stopFollowingSettings();
      soundToggle.destroy();
      player.dispose();
      if (stage !== null) {
        stage.destroy();
        stage = null;
      }
      root.remove();
    },
  };
}
