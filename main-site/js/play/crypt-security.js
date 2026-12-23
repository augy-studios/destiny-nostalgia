// The Crypt Security play screen, after the first encounter of the raid Deep Stone Crypt. It draws
// only from the plain "view" that viewFor() in js/games/crypt-security-view.js gives for one
// player, so nobody is ever shown what they couldn't see from where they stand.
//
// The panel's buttons can play the whole game. Above them is the stage: the 3D rooms from
// crypt-security-scene.js, or the still map from crypt-security-map.js while those load, and for
// good if they fail or there's no WebGL. Both take the same presses.
//
// Where views come from:
// - Alone, or the co-op host: viewFor(session.state, myGuardian, session.elapsed()) every 200 ms
//   and after every change. The same loop asks autoAction() whether the clock moves the game on.
// - A co-op guest: no session. run.coop.onView() delivers each view, and moves go to
//   run.coop.sendIntent() without a time or a guardian (the host stamps them).
//
// Alone, remembering the keypads is the game. So nothing here may keep a list of what glowed:
// a window's glow is told once, while you stand at it, and forgotten when you walk away.
//
// Test hooks: data-act and data-n on every button, data-place, data-phase and data-hint on the
// root, data-status, data-timer, data-sees (the window's glowing keypads, now). A button that
// can't be used now has aria-disabled="true".

import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { escapeHtml, hydrateIcons, isInSight } from "../ui.js";
import {
  autoAction, BASEMENT, DARK, FUSE_GOALS, FUSE_HITS, FUSE_NAMES, LIGHT, MOVE_MILLISECONDS, PANEL_NAMES, viewFor, WINDOW_PANELS, WRONG_FUSE_LIMIT,
} from "../games/crypt-security.js";
import { AUGMENT_ART, createMap } from "./crypt-security-map.js";
import { roomDetail } from "./room-detail.js";
import { rulesSectionsHtml } from "./rules-html.js";

const THREE_URL = "/vendor/three/three.site.r187b.min.js";

// The sounds and how loud each one plays (0 to 1) before the master volume.
const SOUND_FOLDER = "/sounds/crypt-security";
const SOUND_LEVELS = {
  "augment-pickup": 0.6,
  "terminal-put": 0.55,
  "keypad-right": 0.6,
  "keypad-wrong": 0.65,
  "fire-loop": 0.4,
  "shields-down": 0.6,
  shot: 0.35,
  "fuse-shut": 0.65,
  "fuse-wrong": 0.65,
  "servitor-in": 0.6,
  "servitor-dead": 0.55,
  "vandal-dead": 0.5,
  door: 0.55,
  tick: 0.45,
  wipe: 0.7,
  complete: 0.6,
  "activity-complete": 0.7,
};

// How often the screen asks autoAction and refreshes the view.
const TICK_MILLISECONDS = 200;
// The time between two shots of a held button (the rules want 250), and how often it's checked.
const SHOT_MILLISECONDS = 260;
const HOLD_CHECK_MILLISECONDS = 40;
// A guest's shots travel to the host, so they are spaced a little wider.
const GUEST_EXTRA_MILLISECONDS = 60;
// A press made while walking to another room is kept, and tried when you get there.
const KEPT_PRESS_MILLISECONDS = MOVE_MILLISECONDS + 400;
// How long the crackle of the fire lasts before it plays again.
const FIRE_SOUND_MILLISECONDS = 2300;
// The last seconds of a timer that are drawn as a warning.
const LOW_SECONDS = 10;

const PLACE_LABELS = ["Basement", "Dark", "Light"];
const PLACE_KEYS = ["S", "Q", "E"];
const PLACE_LINES = ["You're by the basement.", "You're in the dark room.", "You're in the light room."];
const AUGMENT_NAMES = { o: "Operator", s: "Scanner" };
const CYCLE_COUNT = FUSE_GOALS.length;
const SIDE_WORDS = ["Left", "Middle", "Right"];

const TIMER_WORDS = { shields: "Shields", window: "Shields back in", escape: "Get out", break: "Next cycle", burn: "Fire" };

// One friendly line for each hint a view can carry.
export const HINT_LINES = {
  start: "Ready when you are. The clock starts when you do.",
  servitor: "A Sentinel Servitor's shut the terminals. Shoot it.",
  servitorElsewhere: "The terminals are down. There's a Servitor in one of the rooms.",
  vandal: "That Vandal's got Scanner. Take it off him.",
  look: "Look through the glass in the floor. Two keypads glow on this side.",
  callPanels: "Call out the keypads you saw.",
  sendScanner: "You're done with Scanner here. Leave it in the terminal.",
  takeScanner: "Scanner's in the terminal. Grab it.",
  enter: "Know all four? Shoot the red panel and head down. The clock starts then.",
  shootPanels: "Shoot the four that were glowing.",
  waitPanels: "Your side's done. The keypads are next.",
  waitScanner: "You need Scanner here. It isn't in the terminal yet.",
  sendOperator: "Leave Operator in the terminal. It's needed somewhere else.",
  readLights: "One light's on. Remember which room and which side, then go and shoot it.",
  callFuse: "One light's on. Call that fuse.",
  shootFuse: "Shoot the open fuse, and only that one. The lights in the basement show which it is.",
  takeOperator: "Operator's in the terminal. Take it.",
  free: "Open the basement door, quick!",
  waitFree: "You're locked in. Somebody upstairs has to open the door.",
  waitTeam: "Hang on. Your team's got this bit.",
  break: "Take a breath. The next cycle's coming.",
  vandalElsewhere: "The Hacker Vandal's in the other room, and he's got Scanner.",
  scannerElsewhere: "You left Scanner in another room. Go back and put it in the terminal.",
  operatorElsewhere: "You left Operator somewhere else. Go back and put it in the terminal.",
  goOtherRoom: "That's both on this side. Now check the other room.",
  goBasement: "That's all four. Head for the basement before you forget them.",
  goFree: "You're locked in. Go upstairs, take Operator and open the door.",
};
// The seconds left that get said out loud.
const TIMER_MARKS = [60, 30, 10];
const HINT_FALLBACK = "Keep going. You've got this.";

// How a cycle can end.
const END_LINES = {
  shields: "You took too long, and the shields never came down.",
  burnt: "The basement burned with you in it.",
  fuse: "Too many shots into the wrong fuse. The core blew.",
  cores: "The shields came back with fuses still open. The cores blew.",
  short: "The shields came back up. The fuses you missed are still waiting.",
  won: "All six fuses are shut. Crypt Security's down.",
};
// The same for somebody it didn't happen to: the team upstairs, or a friend with the shared link.
const NEUTRAL_END_LINES = {
  ...END_LINES,
  shields: "It took too long, and the shields never came down.",
  burnt: "The basement burned with somebody still in it.",
};

/* The start page. */

// The "How to play" text for the game's start page.
export function rulesHtml() {
  const sections = rulesSectionsHtml([
    {
      points: [
        "Shut all six fuses. You're the whole team, so hop between the dark room, the light room and the basement.",
        "Take down the Hacker Vandal to get Scanner. It lets you see which keypads glow under the glass in the floor.",
        "Two keypads glow on each side. Remember all four, because you won't see the glow down in the basement.",
        "Leave Scanner in the terminal. Operator's waiting by the basement, so head there and shoot those four keypads.",
        "That drops the fuses' shields. Swap to Scanner at the terminal down there, see which light's on, then go up and shoot that fuse.",
        "The basement door locks after that. Grab Operator from a terminal upstairs and open it.",
      ],
    },
    {
      title: "Good to know",
      points: [
        `There are ${CYCLE_COUNT} cycles. You shut one fuse, then two, then the last three.`,
        "Left and right are how you see them from that room, so they flip on the other side.",
        "Get a keypad wrong and the basement catches fire, so be quick with the rest.",
        "Scanner and Operator are augments. You can only carry one at a time, and a terminal only holds one too.",
        "Terminals dead? There's a Sentinel Servitor about. Shoot it.",
        `Get ${WRONG_FUSE_LIMIT} shots into the wrong fuse and it's all over.`,
      ],
    },
    {
      title: "With friends",
      points: [
        "Up to three of you can play as one team, and bots fill any empty spots.",
        "Call out what you see. The bots only know what you've called with the buttons.",
        "If somebody wanders off, a bot plays for them until they're back.",
        "You all swap jobs each cycle, so everyone gets a go in the basement.",
      ],
    },
    {
      title: "Controls",
      points: [
        "Tap things in the picture, or use the buttons under it. Hold to keep shooting.",
        "On a keyboard, use Q, E and S to move, the numbers to pick, F to shoot and T for the terminal.",
      ],
    },
  ]);
  return `${sections}<p class="muted play-rules-credit">Deep Stone Crypt and most of the sounds are from Destiny 2, by Bungie.</p>`;
}

// Extras under the start panel: the sound control.
export function mountIntro(element) {
  const holder = document.createElement("div");
  holder.className = "cs-intro";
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

// The look back on the score page: a row for every cycle. On the page behind a shared score link
// (isShared) it doesn't say "your".
export function summaryHtml(run, { isShared = false } = {}) {
  const view = finishedView(run);
  if (view === null || view.results === null || view.results === undefined) {
    return "";
  }
  let endLines = END_LINES;
  if (isShared) {
    endLines = NEUTRAL_END_LINES;
  }
  const rows = view.results
    .map((result, index) => {
      let outcome = "Not played";
      if (result.outcome === "won") {
        outcome = "Fuses shut, and everybody out";
        if (index === view.results.length - 1) {
          outcome = endLines.won;
        }
      } else if (result.outcome === "short") {
        outcome = "The shields came back early";
      } else if (result.outcome === "wipe") {
        outcome = endLines[result.reason];
      }
      return `<tr><td>Cycle ${index + 1}</td><td>${outcome}</td><td class="num">${result.base}</td></tr>`;
    })
    .join("");
  let headingText = "How your cycles went";
  if (isShared) {
    headingText = "How the cycles went";
  }
  return `
    <section class="panel">
      <h2 class="panel-head">${headingText}</h2>
      <div class="panel-body">
        <div class="table-wrap"><table class="data-table play-table">
          <thead><tr><th>Cycle</th><th>What happened</th><th class="num">Base points</th></tr></thead>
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

// Changes an element's words only when they are different, so a screen reader isn't told the
// same thing twice.
function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

// "dark left" for a fuse number.
function fuseWords(fuse) {
  return FUSE_NAMES[fuse].toLowerCase();
}

// "D1", "D1 and D4" for keypad numbers.
function panelWords(panels, joiner) {
  return panels.map((panel) => {
    return PANEL_NAMES[panel];
  }).join(` ${joiner} `);
}

// One action button. The key is the small letter shown on a computer.
function buttonHtml(act, number, label, { key = "", className = "", extra = "" } = {}) {
  let numberAttribute = "";
  if (number !== null) {
    numberAttribute = ` data-n="${number}"`;
  }
  let keyHtml = "";
  if (key !== "") {
    keyHtml = `<kbd class="cs-key" aria-hidden="true">${key}</kbd>`;
  }
  return `<button class="btn cs-btn ${className}" type="button" data-act="${act}"${numberAttribute}${extra}><span class="cs-btn-text">${label}</span>${keyHtml}</button>`;
}

/* The panels. Each is built when you get to a place or a new part begins and only touched up after
   that, so a held button is never swapped away under a thumb and the focus stays where it is. */

// Upstairs before the shields drop: the four glass floors.
function windowsPanelHtml(place, isSolo) {
  let html = `<p class="cs-row-name" id="csRowName">Look through the floor</p><div class="cs-row cs-row-four" role="group" aria-labelledby="csRowName">`;
  WINDOW_PANELS[place].forEach((panels, index) => {
    html += buttonHtml("look", index, `<b>${index + 1}</b> <small>${panelWords(panels, "+")}</small>`, { key: String(index + 1) });
  });
  html += `</div><p class="cs-sees" data-sees=""></p>`;
  if (!isSolo) {
    html += `<p class="cs-row-name" id="csCallName">Call a keypad</p><div class="cs-row cs-row-five" role="group" aria-labelledby="csCallName">`;
    const first = (place - DARK) * 5;
    for (let offset = 0; offset < 5; offset += 1) {
      html += buttonHtml("call", first + offset, PANEL_NAMES[first + offset], { className: "cs-call" });
    }
    html += `</div>`;
  }
  return html;
}

// Upstairs with the shields down: this room's three fuses.
function fusesPanelHtml(place) {
  let html = `<p class="cs-row-name" id="csRowName">Hold to shoot a fuse</p><div class="cs-row cs-row-three" role="group" aria-labelledby="csRowName">`;
  for (let offset = 0; offset < 3; offset += 1) {
    html += buttonHtml("fire", (place - DARK) * 3 + offset, SIDE_WORDS[offset], { key: String(offset + 1), className: "cs-fuse" });
  }
  return `${html}</div><p class="cs-sees" data-strikes></p>`;
}

// The basement while the keypads count.
function keypadsPanelHtml() {
  let html = "";
  for (const side of [0, 1]) {
    html += `<p class="cs-row-name" id="csRowName${side}">${PLACE_LABELS[side + 1]} side</p><div class="cs-row cs-row-five" role="group" aria-labelledby="csRowName${side}">`;
    for (let offset = 0; offset < 5; offset += 1) {
      const panel = side * 5 + offset;
      html += buttonHtml("shoot", panel, PANEL_NAMES[panel], { key: String((panel + 1) % 10), className: "cs-pad" });
    }
    html += `</div>`;
  }
  return html;
}

// The basement once the shields are down: the six lights. In co-op they are the calls too.
function lightsPanelHtml(isSolo) {
  let html = "";
  for (const side of [0, 1]) {
    html += `<div class="cs-lamps" role="group" aria-label="${PLACE_LABELS[side + 1]} side"><p class="cs-row-name">${PLACE_LABELS[side + 1]}</p><div class="cs-row cs-row-three">`;
    for (let offset = 0; offset < 3; offset += 1) {
      const fuse = side * 3 + offset;
      if (isSolo) {
        html += `<div class="cs-lamp" role="img" data-lamp="${fuse}"><i></i><span>${SIDE_WORDS[offset]}</span></div>`;
      } else {
        html += buttonHtml("lamp", fuse, `<i></i>${SIDE_WORDS[offset]}`, { key: String(fuse + 1), className: "cs-lamp", extra: ` data-lamp="${fuse}"` });
      }
    }
    html += `</div></div>`;
  }
  let className = "cs-lamp-halves";
  if (!isSolo) {
    className += " is-calls";
  }
  return `<div class="${className}">${html}</div>`;
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done }) {
  const session = run.session;
  const coop = run.coop;
  const hasCoop = coop !== null && coop !== undefined;
  const isGuest = hasCoop && coop.isHost === false;
  // The player this screen is for: 0 alone, the seat in a party, and for a guest whatever the
  // first view says.
  let myGuardian = 0;
  if (hasCoop && Number.isInteger(coop.guardian)) {
    myGuardian = coop.guardian;
  }

  const root = document.createElement("div");
  root.className = "cs";
  if (hasCoop) {
    root.classList.add("is-team");
  }
  const tabsHtml = [DARK, LIGHT, BASEMENT].map((place) => {
    return `<button class="btn cs-tab" type="button" data-act="move" data-n="${place}"><span class="cs-tab-name">${PLACE_LABELS[place]} <kbd class="cs-key" aria-hidden="true">${PLACE_KEYS[place]}</kbd></span><span class="cs-tab-note" data-tab-note></span></button>`;
  }).join("");
  root.innerHTML = `
    <div class="cs-bar">
      <b class="cs-round" data-round></b>
      <div class="cs-boss" role="meter" aria-label="Crypt Security" aria-valuemin="0" data-boss><span class="cs-boss-name" aria-hidden="true">Crypt Security</span><i class="cs-boss-track"><i data-boss-fill></i></i></div>
      <p class="cs-clock"><span data-timer-label></span> <b data-timer></b></p>
      <div class="cs-sound"></div>
    </div>
    <div class="cs-main">
      <div class="cs-stage" data-stage tabindex="0" role="application" aria-label="The room. The arrow keys look around.">
        <button class="btn cs-turn" type="button" data-turn hidden>Turn round</button>
        <div class="cs-carry" data-carry aria-hidden="true"></div>
        <div class="cs-fire" data-fire hidden></div>
      </div>
      <div class="cs-side">
        <div class="cs-top">
          <p class="cs-hand" data-hand><span data-hand-art></span><span data-hand-name></span></p>
          <div class="cs-tabs" role="group" aria-label="Places" data-tabs>${tabsHtml}</div>
        </div>
        <section class="cs-panel" aria-labelledby="csPanelTitle">
          <h2 class="cs-panel-title" id="csPanelTitle" data-panel-title tabindex="-1"></h2>
          <div class="cs-fight" data-fight></div>
          <div class="cs-panel-body" data-panel></div>
          <div class="cs-terminal" data-terminal role="group" aria-label="Terminal"></div>
        </section>
        <div class="cs-lines">
          <p class="cs-status" data-status role="status"></p>
          <p class="cs-hint" data-hint-line aria-live="polite"></p>
        </div>
        <section class="cs-calls-card" data-calls-card hidden><h3>Calls</h3><ol class="cs-calls" data-calls></ol></section>
      </div>
    </div>`;
  element.appendChild(root);
  hydrateIcons(root);

  const find = (name) => {
    return root.querySelector(`[data-${name}]`);
  };
  const stageElement = find("stage");
  const statusElement = find("status");
  const hintElement = find("hint-line");
  const panelElement = find("panel");
  const panelTitleElement = find("panel-title");
  const fightElement = find("fight");
  const terminalElement = find("terminal");
  const timerElement = find("timer");
  const fireElement = find("fire");
  const turnButton = find("turn");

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
  root.querySelector(".cs-sound").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange((settings) => {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    unlockSound();
  });
  unlockSound();

  /* State of the screen. */

  let view = null;
  let viewArrivedAt = performance.now();
  let statusMessage = "Six fuses. Let's shut them all.";
  let isDestroyed = false;
  let isOverReported = false;
  // What the panel was last built for, so it's only rebuilt when that changes.
  let drawnPanelKey = "";
  let drawnTerminalKey = "";
  let drawnCallsKey = "";
  // Which seconds of the running timer have been said or ticked, and for which timer.
  let saidFor = null;
  let saidSeconds = new Set();
  // The shot a held button, key or thing repeats: { action, source, place } or null.
  let held = null;
  let lastShotAt = -10000;
  // A press made while walking: { action, until }.
  let keptPress = null;
  let movedAt = -10000;
  let lastFireSoundAt = -10000;
  // What the current press began on. A thumb that comes off a button just as the panel changes
  // mustn't press whatever has turned up under it.
  let pressKey = "";
  let pressPanelKey = "";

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

  function isInside() {
    return view.basement !== null && view.basement.isInside;
  }

  /* The stage: the still map, then the 3D rooms in its place. */

  // Somebody pressed a thing on the stage. Things that take many shots are held.
  function onStagePress(target) {
    if (view === null || target === null || typeof target !== "object") {
      return;
    }
    const action = { ...target };
    if (action.k === "terminal") {
      useTerminal();
      return;
    }
    if (action.k === "fire" || action.k === "serv" || action.k === "vandal") {
      startHold(action, "pointer");
      return;
    }
    submit(action);
  }

  // The 3D rooms went blank and didn't come back (a phone short of memory does that), so the
  // still map takes over for the rest of the run.
  function onRoomLost() {
    if (isDestroyed || !stage.isWebGl()) {
      return;
    }
    stage.destroy();
    root.querySelector(".cs-room").remove();
    stage = createMap(stageElement, { onPress: onStagePress });
    if (view !== null) {
      stage.update(view, nowTime());
      drawStageParts();
    }
  }

  let shownRound = null;
  let stage = createMap(stageElement, { onPress: onStagePress });

  // Loads the 3D rooms and swaps them in. Anything that goes wrong leaves the map.
  async function loadRoom() {
    let room = null;
    const host = document.createElement("div");
    host.className = "cs-room";
    try {
      const module = await import("./crypt-security-scene.js");
      if (isDestroyed) {
        return;
      }
      stageElement.prepend(host);
      room = await module.createRoom(host, { quality: roomDetail(), isMotionReduced: isMotionReduced(), onPress: onStagePress, onLost: onRoomLost });
      if (!isDestroyed && room.isWebGl()) {
        if (view !== null) {
          room.update(view, nowTime());
        }
        stage.destroy();
        stage = room;
        stage.setMotionReduced(isMotionReduced());
        warmDestinillionAssets([THREE_URL]);
        if (view !== null) {
          drawStageParts();
        }
        return;
      }
    } catch (error) {
      console.warn("[crypt-security] the 3D rooms could not start, so the map stays", error);
    }
    if (room !== null) {
      room.destroy();
    }
    host.remove();
  }
  loadRoom();

  const resizeWatcher = new ResizeObserver(() => {
    stage.resize();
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

  // Sends one move. Alone and host: stamp it and act it. Guest: ask the host. Returns whether it
  // was taken (a guest only finds out from the next view).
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

  // Whether you're still on the way to another room.
  function isWalking() {
    return view.isSolo && performance.now() - movedAt < MOVE_MILLISECONDS + 30;
  }

  // A press on a button, a key or the stage. One made while walking is kept for a moment.
  function submit(action) {
    if (view === null) {
      return;
    }
    if (action.k === "move") {
      if (!view.isSolo || action.p === view.place) {
        return;
      }
      stopHold();
      keptPress = null;
      if (send(action)) {
        movedAt = performance.now();
      }
      return;
    }
    // On a small screen, starting brings the clock and the picture into view.
    if (action.k === "go" && root.getBoundingClientRect().height > window.innerHeight * 0.8) {
      root.scrollIntoView({ block: "start" });
    }
    if (isWalking() && action.k !== "go") {
      keptPress = { action, until: performance.now() + KEPT_PRESS_MILLISECONDS };
      return;
    }
    if (action.k === "shoot") {
      stage.lookAt(action);
      // Shots come one every quarter of a second, so a quick second press waits its turn.
      if (performance.now() - lastShotAt < shotGap()) {
        keptPress = { action, until: performance.now() + shotGap() * 2 };
        return;
      }
    }
    if (send(action)) {
      noteShot(action);
    }
  }

  // The time that has to pass between two shots.
  function shotGap() {
    if (isGuest) {
      return SHOT_MILLISECONDS + GUEST_EXTRA_MILLISECONDS;
    }
    return SHOT_MILLISECONDS;
  }

  // Remembers when the last shot went, and lets it be seen and heard.
  function noteShot(action) {
    stage.noteShot(action);
    if (["shoot", "fire", "vandal", "serv"].includes(action.k)) {
      lastShotAt = performance.now();
      if (action.k !== "shoot") {
        player.play("shot");
      }
    }
  }

  // Tries a kept press once it can go, and forgets it when it's too old.
  function tryKeptPress() {
    if (keptPress === null || view === null || isWalking() || performance.now() - lastShotAt < shotGap()) {
      return;
    }
    const kept = keptPress;
    keptPress = null;
    if (performance.now() <= kept.until) {
      submit(kept.action);
    }
  }

  // Leaves or takes an augment: what the T key and a tap on the terminal do. With two waiting it
  // asks which one.
  function useTerminal() {
    if (view === null || view.terminal === null) {
      return;
    }
    if (view.terminal.isBlocked) {
      say("The terminals are down. Shoot the Servitor first.");
      return;
    }
    if (view.terminal.canPut) {
      submit({ k: "put" });
    } else if (view.terminal.canGet.length === 1) {
      submit({ k: "get", a: view.terminal.canGet[0] });
    } else if (view.terminal.canGet.length > 1) {
      say("Both are in there. Pick Operator or Scanner.");
    } else if (view.place === BASEMENT && !isInside()) {
      say("The terminal's inside. Shoot the red panel first.");
    } else {
      say("There's nothing in the terminal for you.");
    }
  }

  // Whether the thing a held press shoots at is still there to be shot.
  function canStillShoot(action) {
    if (view.room === null) {
      return false;
    }
    if (action.k === "vandal") {
      return view.room.hasVandal && view.hand === null;
    }
    if (action.k === "serv") {
      return view.room.hasServitor;
    }
    const fuse = view.room.fuses.find((entry) => {
      return entry.n === action.n;
    });
    return view.phase === "fuses" && fuse !== undefined && !fuse.isShut;
  }

  // Fires the next shot of a held button if enough time has gone by.
  function shootIfReady() {
    if (held === null || view === null || isDestroyed) {
      return;
    }
    if (held.place !== view.place || !canStillShoot(held.action)) {
      stopHold();
      return;
    }
    if (isWalking() || performance.now() - lastShotAt < shotGap()) {
      return;
    }
    const { action } = held;
    if (send(action)) {
      noteShot(action);
    }
  }

  // Starts shooting for as long as a pointer or a key is held.
  function startHold(action, source) {
    if (view === null) {
      return;
    }
    if (action.k === "vandal" && view.room !== null && view.room.hasVandal && view.hand !== null) {
      say("Your hands are full. Leave your augment in the terminal first.");
      return;
    }
    if (action.k === "fire" && view.phase !== "fuses") {
      say("The shields are still up. The fuses can't be hurt yet.");
      return;
    }
    if (!canStillShoot(action)) {
      return;
    }
    held = { action, source, place: view.place };
    root.classList.add("is-shooting");
    shootIfReady();
  }
  function stopHold() {
    held = null;
    root.classList.remove("is-shooting");
  }
  const holdTimer = window.setInterval(() => {
    shootIfReady();
    tryKeptPress();
  }, HOLD_CHECK_MILLISECONDS);

  /* What gets said and heard. */

  // Puts a line in the status, where a screen reader hears it.
  function say(text) {
    statusMessage = text;
    setText(statusElement, text);
  }

  function nameOf(guardian) {
    const entry = view.guardians[guardian];
    if (entry === undefined || view.isSolo) {
      return "Someone";
    }
    return entry.name;
  }

  // What the window you stand at shows, in words.
  function windowLine() {
    const { window: glass, glows, windows } = view.room;
    if (view.hand !== "s") {
      return `Window ${glass.n + 1}. You can't see any glow without Scanner.`;
    }
    if (glows.length === 0) {
      return `Window ${glass.n + 1}. Nothing glowing on ${panelWords(windows[glass.n].panels, "or")}.`;
    }
    let verb = "is";
    let noun = "Keypad";
    if (glows.length > 1) {
      verb = "are";
      noun = "Keypads";
    }
    return `Window ${glass.n + 1}. ${noun} ${panelWords(glows, "and")} ${verb} glowing.`;
  }

  // Says what a new cycle, a break or the end means.
  function announcePhase(before) {
    if (view.phase === "scan") {
      say(`Cycle ${view.round + 1}. ${PLACE_LINES[view.place]}`);
    } else if (view.phase === "fuses") {
      say("Shields are down! The fuses are open.");
      player.play("shields-down");
    } else if (view.phase === "escape") {
      if (view.shutCount < view.goal) {
        say("The shields are back up, and the basement door's shut!");
      } else {
        say("That's the last one for now. The basement door's shut!");
      }
    } else if (view.phase === "break") {
      say(breakLine());
      player.play("complete");
    } else if (view.phase === "done") {
      say(endLine());
      if (view.outcome === "won") {
        player.play("activity-complete");
      } else {
        player.play("wipe");
      }
    }
    if (before.phase === "escape" && view.phase === "break") {
      player.play("door");
    }
  }

  function breakLine() {
    if (view.outcome === "short") {
      return END_LINES.short;
    }
    return `Door's open, and everyone's out. ${view.shutCount} of 6 fuses shut.`;
  }

  // How the run ended, in words.
  function endLine() {
    if (view.outcome === "won") {
      return END_LINES.won;
    }
    for (const result of view.results) {
      if (result.outcome === "wipe") {
        if (result.reason === "burnt" && !view.isSolo && view.place !== BASEMENT) {
          return NEUTRAL_END_LINES.burnt;
        }
        return END_LINES[result.reason];
      }
    }
    return END_LINES.short;
  }

  // Compares two views and says everything that is new. It works from views alone, because a
  // co-op guest gets nothing else.
  function noteChanges(before) {
    if (before === null) {
      return;
    }
    if (before.phase !== view.phase || before.round !== view.round) {
      announcePhase(before);
    } else if (before.place !== view.place) {
      say(PLACE_LINES[view.place]);
    }
    if (before.place === view.place && before.phase !== "break" && before.hand !== view.hand) {
      if (view.hand !== null) {
        player.play("augment-pickup");
        if (before.room !== null && before.room.hasVandal) {
          player.play("vandal-dead");
          say("He's down, and you've got Scanner.");
        } else {
          say(`You've got ${AUGMENT_NAMES[view.hand]}.`);
        }
      } else if (view.phase !== "break" && view.phase !== "done") {
        player.play("terminal-put");
        say(`${AUGMENT_NAMES[before.hand]}'s in the terminal.`);
      }
    }
    noteAway(before);
    noteTerminal(before);
    noteRoom(before);
    noteBasement(before);
    if (view.shutCount > before.shutCount) {
      player.play("fuse-shut");
      if (view.phase === "fuses") {
        say(`Fuse shut. ${view.goal - view.shutCount} to go this cycle, and the next light's on below.`);
      }
    }
    if (view.strikes > before.strikes) {
      // One slip should cost one shot, not the run, so holding stops here.
      stopHold();
      player.play("fuse-wrong");
      say(`Wrong fuse! ${view.strikeLimit - view.strikes} more and it blows.`);
    }
  }

  // Says when a bot stands in for somebody who does nothing, and when you're back yourself.
  function noteAway(before) {
    view.guardians.forEach((member, index) => {
      const earlier = before.guardians[index];
      if (earlier === undefined || member.isAway === earlier.isAway || view.phase === "done") {
        return;
      }
      if (member.isYou && member.isAway) {
        say("Still there? A bot's playing for you until you make a move.");
      } else if (member.isYou) {
        say("Welcome back! You're in charge again.");
      } else if (member.isAway) {
        say(`${member.name} isn't doing anything, so a bot's standing in.`);
      }
    });
  }

  function noteTerminal(before) {
    if (view.terminal === null || before.terminal === null || view.terminal.isBlocked === before.terminal.isBlocked) {
      return;
    }
    if (view.terminal.isBlocked) {
      player.play("servitor-in");
      say("Sentinel Servitor! The terminals are down.");
    } else if (view.phase !== "break") {
      player.play("servitor-dead");
      say("Servitor's down. The terminals are back.");
    }
  }

  function noteRoom(before) {
    if (view.room === null || view.room.window === null || !view.room.window.isClear || view.phase !== "scan") {
      return;
    }
    const wasClear = before.room !== null && before.place === view.place && before.room.window !== null && before.room.window.isClear && before.room.window.n === view.room.window.n;
    if (!wasClear) {
      say(windowLine());
    }
  }

  function noteBasement(before) {
    if (!isInside()) {
      return;
    }
    if (before.basement !== null && !before.basement.isInside && before.phase === view.phase) {
      player.play("door");
      say("You're in. Shoot the four you remember.");
      return;
    }
    if (before.basement !== null && before.basement.panels !== null) {
      view.basement.panels.forEach((panel, index) => {
        const earlier = before.basement.panels[index];
        if (panel.isDone && !earlier.isDone) {
          player.play("keypad-right");
          if (view.phase === "scan") {
            say(`${PANEL_NAMES[index]} was right.`);
          }
        }
        if (panel.isWrong && !earlier.isWrong) {
          player.play("keypad-wrong");
          say(`${PANEL_NAMES[index]} was wrong. The basement's on fire!`);
        }
      });
    }
    let litBefore = null;
    if (before.basement !== null) {
      litBefore = before.basement.lights;
    }
    if (view.basement.lights !== null && view.basement.lights !== litBefore) {
      say(`The ${fuseWords(view.basement.lights)} light's on.`);
    }
  }

  // The timer that counts now: the fire when there is one, or the phase's own.
  function timerNow() {
    if (view.burnsAt !== null) {
      return { endsAt: view.burnsAt, kind: "burn" };
    }
    return view.timer;
  }

  // Says 60, 30 and 10 seconds, and ticks the last ten.
  function announceTimer(timer, left) {
    const second = Math.ceil(left / 1000);
    const key = `${timer.kind} ${timer.endsAt}`;
    if (key !== saidFor) {
      saidFor = key;
      // A timer that starts at 60 seconds doesn't say so: that would wipe out the line that
      // tells you what has just begun.
      saidSeconds = new Set(TIMER_MARKS.filter((mark) => {
        return mark >= second;
      }));
    }
    if (timer.kind === "break") {
      return;
    }
    for (const mark of TIMER_MARKS) {
      if (second === mark && !saidSeconds.has(mark)) {
        saidSeconds.add(mark);
        say(`${mark} seconds left.`);
      }
    }
    if (second >= 1 && second < LOW_SECONDS && !saidSeconds.has(second)) {
      saidSeconds.add(second);
      player.play("tick");
    }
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
    acceptView(viewFor(session.state, myGuardian, session.elapsed()));
  }

  // Takes a new view: says what changed and draws it.
  function acceptView(next) {
    if (isDestroyed || next === null || next === undefined) {
      return;
    }
    const before = view;
    view = next;
    viewArrivedAt = performance.now();
    myGuardian = view.you;
    noteChanges(before);
    draw();
  }

  // Draws the whole screen from `view`.
  function draw() {
    if (view === null) {
      return;
    }
    root.setAttribute("data-phase", view.phase);
    root.setAttribute("data-place", String(view.place));
    let hint = "";
    let hintText = "";
    if (view.hint !== null) {
      hint = view.hint;
      hintText = HINT_FALLBACK;
      if (Object.hasOwn(HINT_LINES, hint)) {
        hintText = HINT_LINES[hint];
      }
    }
    root.setAttribute("data-hint", hint);
    stage.update(view, nowTime());
    drawStageParts();
    drawBar();
    drawHand();
    drawTabs();
    drawPanel();
    drawTerminal();
    drawCalls();
    setText(statusElement, statusMessage);
    setText(hintElement, hintText);
    if (view.isBurning && isInside() && performance.now() - lastFireSoundAt > FIRE_SOUND_MILLISECONDS) {
      lastFireSoundAt = performance.now();
      player.play("fire-loop");
    }
    reportOver();
  }

  // The things laid over the stage: the turn button and the edge of the fire.
  function drawStageParts() {
    turnButton.hidden = !(isInside() && view.phase === "scan" && stage.isWebGl());
    fireElement.hidden = !(view.isBurning && isInside());
    if (!fireElement.hidden) {
      fireElement.style.opacity = String(Math.max(0.25, Math.min(1, 1 - (view.burnsAt - nowTime()) / 22000)));
    }
    const carryElement = find("carry");
    if (carryElement.getAttribute("data-carry") !== String(view.hand)) {
      carryElement.setAttribute("data-carry", String(view.hand));
      carryElement.innerHTML = "";
      if (view.hand !== null) {
        carryElement.innerHTML = AUGMENT_ART[view.hand];
      }
    }
  }

  // The cycle, the boss bar and the timer.
  function drawBar() {
    // A run that ends early still counts to the last cycle, so the bar keeps the one you got to.
    if (view.phase !== "done" || shownRound === null) {
      shownRound = view.round;
    }
    setText(find("round"), `Cycle ${shownRound + 1} of ${view.rounds}`);
    const left = 1 - view.security.hits / view.security.total;
    find("boss-fill").style.width = `${left * 100}%`;
    const bossElement = find("boss");
    bossElement.setAttribute("aria-valuemax", "6");
    bossElement.setAttribute("aria-valuenow", String(6 - view.shutCount));
    bossElement.setAttribute("aria-valuetext", `${view.shutCount} of 6 fuses shut`);
    const timer = timerNow();
    let text = "";
    let label = "";
    let isLow = false;
    let isBurn = false;
    if (timer !== null) {
      const milliseconds = timer.endsAt - nowTime();
      text = clockText(milliseconds);
      label = TIMER_WORDS[timer.kind];
      isBurn = timer.kind === "burn";
      if (isBurn && !view.isBurning) {
        label = "Time below";
      }
      isLow = milliseconds <= LOW_SECONDS * 1000 && timer.kind !== "break";
      announceTimer(timer, milliseconds);
    }
    timerElement.classList.toggle("is-low", isLow);
    timerElement.classList.toggle("is-burn", isBurn);
    setText(timerElement, text);
    setText(find("timer-label"), label);
  }

  function drawHand() {
    const handElement = find("hand");
    const key = String(view.hand);
    if (handElement.getAttribute("data-hand") === key) {
      return;
    }
    handElement.setAttribute("data-hand", key);
    let art = "";
    let name = "Empty hands";
    if (view.hand !== null) {
      art = AUGMENT_ART[view.hand];
      name = AUGMENT_NAMES[view.hand];
    }
    find("hand-art").innerHTML = art;
    setText(find("hand-name"), name);
  }

  // The three places. Alone they take you there; in co-op they show who is where.
  function drawTabs() {
    for (const tab of root.querySelectorAll(".cs-tab")) {
      const place = Number(tab.getAttribute("data-n"));
      const isHere = place === view.place;
      if (isHere) {
        tab.setAttribute("aria-current", "location");
      } else {
        tab.removeAttribute("aria-current");
      }
      const notes = [];
      if (view.isSolo) {
        const isPlaying = view.solo !== null;
        tab.setAttribute("aria-disabled", String(!isPlaying || isHere));
        if (isPlaying) {
          if (view.solo.hands[place] !== null) {
            notes.push(AUGMENT_NAMES[view.solo.hands[place]]);
          }
          if (view.solo.vandalSide === place) {
            notes.push("Vandal");
          }
          if (view.solo.servitorSides.includes(place)) {
            notes.push("Servitor");
          }
        }
      } else {
        tab.setAttribute("aria-disabled", "true");
        const member = view.guardians.find((entry) => {
          return entry.place === place;
        });
        if (member !== undefined) {
          let note = member.name;
          if (member.isYou) {
            note = "You";
          } else if (!member.isHuman) {
            note += " (bot)";
          } else if (member.isAway) {
            note += " (away)";
          }
          notes.push(note);
        }
      }
      setText(tab.querySelector("[data-tab-note]"), notes.join(", "));
    }
  }

  // What the panel is about now. Another key means another panel.
  function panelKey() {
    if (view.phase === "intro" || view.phase === "break" || view.phase === "done") {
      return view.phase + view.round;
    }
    let part = "windows";
    if (view.place === BASEMENT) {
      part = "door";
      if (view.basement.isInside) {
        part = "keypads";
        if (view.phase !== "scan") {
          part = "lights";
        }
      }
    } else if (view.phase === "fuses") {
      part = "fuses";
    } else if (view.phase === "escape") {
      part = "escape";
    }
    return `${part} ${view.place} ${view.round}`;
  }

  // Changes one button's words and whether it can be used. A button that can't be used keeps the
  // focus, so it's marked and not switched off.
  function setButton(button, label, isUsable, spoken) {
    if (label !== null) {
      setText(button.querySelector(".cs-btn-text"), label);
    }
    button.setAttribute("aria-disabled", String(!isUsable));
    if (spoken !== undefined && button.getAttribute("aria-label") !== spoken) {
      button.setAttribute("aria-label", spoken);
    }
  }

  function drawPanel() {
    const key = panelKey();
    if (key !== drawnPanelKey) {
      buildPanel(key);
    }
    drawFight();
    const part = key.split(" ")[0];
    if (part === "windows") {
      updateWindows();
    } else if (part === "fuses") {
      updateFuses();
    } else if (part === "keypads") {
      updateKeypads();
    } else if (part === "lights") {
      updateLights();
    } else if (part === "escape" || part === "door") {
      updateDoor();
    }
  }

  // Puts a new panel in place. The keyboard focus moves to the panel's heading if it was in the
  // old panel or nowhere, or straight to Start or the score.
  function buildPanel(key) {
    drawnPanelKey = key;
    const focused = document.activeElement;
    const isFocusHere = panelElement.contains(focused) || focused === panelTitleElement;
    // The name window that opened the game still has the focus when it has just closed.
    const isFocusNowhere = focused === null || focused === document.body || focused.closest(".modal-backdrop") !== null;
    const part = key.split(" ")[0];
    let title = PLACE_LABELS[view.place];
    if (view.place !== BASEMENT) {
      title += " room";
    }
    let html = "";
    if (part === "windows") {
      html = windowsPanelHtml(view.place, view.isSolo);
    } else if (part === "fuses") {
      html = fusesPanelHtml(view.place);
    } else if (part === "keypads") {
      html = keypadsPanelHtml();
    } else if (part === "lights") {
      html = lightsPanelHtml(view.isSolo);
    } else if (part === "door") {
      html = `<p class="cs-lead">The door's shut. The red panel beside it opens it, if you've got Operator.</p>${buttonHtml("enter", null, "Shoot the red panel", { key: "F", className: "btn-primary cs-wide" })}`;
    } else if (part === "escape") {
      html = `<p class="cs-lead" data-door-line></p>${buttonHtml("free", null, "Open the basement door", { key: "F", className: "btn-primary cs-wide" })}`;
    } else if (view.phase === "intro") {
      title = "Ready?";
      html = `<ol class="cs-brief"><li><b>Look:</b> find the four glowing keypads.</li><li><b>Shoot:</b> hit those four in the basement.</li><li><b>Read:</b> see which fuse light's on.</li><li><b>Shut it</b>, then let yourself out.</li></ol>${buttonHtml("go", null, "Start", { key: "Enter", className: "btn-primary cs-wide" })}`;
      if (!view.isSolo) {
        html = html.replace("let yourself out", "let the runner out");
      }
    } else if (view.phase === "break") {
      title = `Cycle ${view.round + 1} of ${view.rounds}`;
      let next = "Same again, with more fuses this time.";
      if (!view.isSolo) {
        next = nextRunnerLine();
      }
      html = `<p class="cs-lead">${breakLine()}</p><p class="cs-lead">${escapeHtml(next)}</p>`;
    } else {
      title = "That's the run";
      if (view.outcome === "won") {
        title = "You did it!";
      }
      html = `<p class="cs-lead">${endLine()}</p>${buttonHtml("done", null, "See your score", { className: "btn-primary cs-wide" })}`;
    }
    setText(panelTitleElement, title);
    panelElement.innerHTML = html;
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

  // Who goes below next. In the break the places are already the next cycle's.
  function nextRunnerLine() {
    const runner = view.guardians.find((member) => {
      return member.place === BASEMENT;
    });
    if (runner.isYou) {
      return "You're going below next.";
    }
    return `${runner.name}'s going below next.`;
  }

  // The Vandal and the Servitor, when one is in this room. Upstairs they always have a line of
  // their own, so the buttons under it don't move when one turns up or falls.
  function drawFight() {
    let wanted = "off";
    if (view.room !== null && ["scan", "fuses", "escape"].includes(view.phase)) {
      wanted = "";
      if (view.room.hasVandal) {
        wanted += "vandal ";
      }
      if (view.room.hasServitor) {
        wanted += "serv";
      }
    }
    if (fightElement.getAttribute("data-fight") !== wanted) {
      fightElement.setAttribute("data-fight", wanted);
      let html = "";
      if (wanted === "") {
        html = `<p class="cs-quiet">All quiet in here.</p>`;
      }
      if (wanted.includes("vandal")) {
        html += buttonHtml("vandal", null, "Hacker Vandal: hold to shoot", { key: "F", className: "cs-foe" });
      }
      if (wanted.includes("serv")) {
        html += buttonHtml("serv", null, "Sentinel Servitor: hold to shoot", { key: "F", className: "cs-foe" });
      }
      const hadFocus = fightElement.contains(document.activeElement);
      fightElement.innerHTML = html;
      // The enemy whose button had the keyboard focus is gone, so the panel's heading takes it.
      if (hadFocus) {
        panelTitleElement.focus({ preventScroll: true });
      }
    }
    const vandalButton = fightElement.querySelector('[data-act="vandal"]');
    if (vandalButton !== null) {
      vandalButton.setAttribute("aria-disabled", String(view.hand !== null));
    }
  }

  function updateWindows() {
    const { window: glass, glows, seen } = view.room;
    for (const button of panelElement.querySelectorAll('[data-act="look"]')) {
      const index = Number(button.getAttribute("data-n"));
      const isHere = glass !== null && glass.n === index;
      const isSeen = seen.includes(index);
      button.classList.toggle("is-here", isHere);
      button.classList.toggle("is-seen", isSeen);
      let spoken = `Window ${index + 1}, over ${panelWords(WINDOW_PANELS[view.place][index], "and")}`;
      if (isHere) {
        spoken += ", you're here";
      } else if (isSeen) {
        spoken += ", already looked";
      }
      setButton(button, null, !isHere, spoken);
    }
    const seesElement = find("sees");
    let text = "Pick a window to walk over to it.";
    let sees = "";
    if (glass !== null) {
      text = "Walking over.";
      if (glass.isClear) {
        text = windowLine();
        sees = panelWords(glows, ",").replaceAll(" ", "");
        if (sees === "") {
          sees = "none";
        }
      }
    }
    setText(seesElement, text);
    seesElement.setAttribute("data-sees", sees);
    for (const button of panelElement.querySelectorAll('[data-act="call"]')) {
      const panel = Number(button.getAttribute("data-n"));
      const isCalled = view.calls.some((call) => {
        return call.kind === "panel" && call.n === panel;
      });
      let spoken = `Call keypad ${PANEL_NAMES[panel]}`;
      if (isCalled) {
        spoken = `Keypad ${PANEL_NAMES[panel]}, called`;
      }
      button.classList.toggle("is-called", isCalled);
      setButton(button, null, !isCalled, spoken);
    }
  }

  function updateFuses() {
    for (const button of panelElement.querySelectorAll('[data-act="fire"]')) {
      const number = Number(button.getAttribute("data-n"));
      const fuse = view.room.fuses.find((entry) => {
        return entry.n === number;
      });
      const word = SIDE_WORDS[number % 3];
      let label = word;
      let spoken = `${word} fuse, ${PLACE_LABELS[view.place].toLowerCase()} room, hold to shoot`;
      if (fuse.isShut) {
        label = `${word}, shut`;
        spoken = `${word} fuse, ${PLACE_LABELS[view.place].toLowerCase()} room, shut`;
      } else if (fuse.hits > 0) {
        label = `${word} ${fuse.hits}/${FUSE_HITS}`;
      } else if (fuse.isStruck) {
        label = `${word}, wrong`;
      }
      button.classList.toggle("is-shut", fuse.isShut);
      button.classList.toggle("is-struck", fuse.isStruck);
      button.classList.toggle("is-hurt", fuse.hits > 0);
      setButton(button, label, !fuse.isShut, spoken);
    }
    const left = view.strikeLimit - view.strikes;
    let text = `${view.goal - view.shutCount} to shut this cycle. ${left} wrong shots and it blows.`;
    if (left === 1) {
      text = `${view.goal - view.shutCount} to shut this cycle. One more wrong shot and it blows.`;
    }
    setText(find("strikes"), text);
  }

  function updateKeypads() {
    for (const button of panelElement.querySelectorAll('[data-act="shoot"]')) {
      const index = Number(button.getAttribute("data-n"));
      const panel = view.basement.panels[index];
      const isCalled = view.calls.some((call) => {
        return call.kind === "panel" && call.n === index;
      });
      let label = PANEL_NAMES[index];
      let state = "not shot yet";
      if (isCalled) {
        state = "called, not shot yet";
      }
      if (panel.isDone) {
        label += " ✓";
        state = "right, done";
      } else if (panel.isWrong) {
        label += " ✕";
        state = "wrong";
      }
      button.classList.toggle("is-done", panel.isDone);
      button.classList.toggle("is-wrong", panel.isWrong);
      button.classList.toggle("is-called", isCalled && !panel.isDone && !panel.isWrong);
      setButton(button, label, !panel.isDone && !panel.isWrong && view.hand === "o", `Keypad ${PANEL_NAMES[index]}, ${state}`);
    }
  }

  function updateLights() {
    for (const lamp of panelElement.querySelectorAll("[data-lamp]")) {
      const fuse = Number(lamp.getAttribute("data-lamp"));
      const isLit = view.basement.lights === fuse;
      lamp.classList.toggle("is-lit", isLit);
      let spoken = `${FUSE_NAMES[fuse]} light, off`;
      if (view.basement.lights === null) {
        spoken = `${FUSE_NAMES[fuse]} light`;
      }
      if (isLit) {
        spoken = `${FUSE_NAMES[fuse]} light, on`;
      }
      if (lamp.tagName === "BUTTON") {
        setButton(lamp, null, view.phase === "fuses", `Call ${spoken}`);
      } else if (lamp.getAttribute("aria-label") !== spoken) {
        lamp.setAttribute("aria-label", spoken);
      }
    }
  }

  function updateDoor() {
    const button = panelElement.querySelector('[data-act="enter"], [data-act="free"]');
    if (button === null) {
      return;
    }
    button.setAttribute("aria-disabled", String(view.hand !== "o"));
    const line = find("door-line");
    if (line !== null) {
      let text = "The door only opens for Operator. Get it from the terminal.";
      if (view.hand === "o") {
        text = "You've got Operator. Shoot the red panel by the door.";
      } else if (view.terminal.augments.length === 0) {
        text = "The door only opens for Operator, and it isn't in the terminal yet.";
      }
      setText(line, text);
    }
  }

  // The terminal's buttons, always in the same spot at the foot of the panel.
  function drawTerminal() {
    let key = "none";
    if (view.terminal !== null && (view.place !== BASEMENT || isInside())) {
      key = `${view.terminal.isBlocked} ${view.terminal.canPut} ${view.hand} ${view.terminal.canGet.join("")} ${view.terminal.augments.join("")}`;
    }
    if (key === drawnTerminalKey) {
      return;
    }
    drawnTerminalKey = key;
    const hadFocus = terminalElement.contains(document.activeElement);
    let html = "";
    if (key !== "none") {
      if (view.terminal.isBlocked) {
        html = buttonHtml("blocked", null, "Terminals are down", { key: "T" });
      } else if (view.terminal.canPut) {
        html = buttonHtml("put", null, `Leave ${AUGMENT_NAMES[view.hand]} here`, { key: "T", className: `is-${view.hand}` });
      } else if (view.terminal.canGet.length > 0) {
        const keys = { o: "O", s: "C" };
        for (const augment of view.terminal.canGet) {
          let shownKey = "T";
          if (view.terminal.canGet.length > 1) {
            shownKey = keys[augment];
          }
          html += buttonHtml("get", null, `Take ${AUGMENT_NAMES[augment]}`, { key: shownKey, className: `is-${augment}`, extra: ` data-a="${augment}"` });
        }
      } else if (view.terminal.augments.length > 0) {
        html = buttonHtml("empty", null, `${AUGMENT_NAMES[view.terminal.augments[0]]}'s in here, but not for now`, { key: "T" });
      } else {
        html = buttonHtml("empty", null, "Terminal's empty", { key: "T" });
      }
    }
    terminalElement.innerHTML = html;
    for (const button of terminalElement.querySelectorAll('[data-act="blocked"], [data-act="empty"]')) {
      button.setAttribute("aria-disabled", "true");
    }
    if (hadFocus) {
      const first = terminalElement.querySelector("button");
      if (first !== null) {
        first.focus({ preventScroll: true });
      }
    }
  }

  // What the team has called this cycle, newest first. Co-op only.
  function drawCalls() {
    find("calls-card").hidden = view.isSolo;
    const key = JSON.stringify([view.calls, view.round]);
    if (view.isSolo || key === drawnCallsKey) {
      return;
    }
    const isFirstTime = drawnCallsKey === "";
    drawnCallsKey = key;
    let html = `<li class="muted">Nobody's called anything yet.</li>`;
    if (view.calls.length > 0) {
      html = view.calls.slice(-6).reverse().map((call) => {
        let who = nameOf(call.from);
        if (call.from === view.you) {
          who = "You";
        }
        return `<li><span>${escapeHtml(who)}</span> <b>${callWords(call)}</b></li>`;
      }).join("");
      const newest = view.calls[view.calls.length - 1];
      if (!isFirstTime && newest.from !== view.you) {
        say(`${nameOf(newest.from)}: ${callWords(newest)}!`);
      }
    }
    find("calls").innerHTML = html;
  }

  function callWords(call) {
    if (call.kind === "panel") {
      return PANEL_NAMES[call.n];
    }
    return FUSE_NAMES[call.n];
  }

  // Tells the host once that the game is over (so the score is sent and the server's clock stops).
  function reportOver() {
    if (isOverReported || view.phase !== "done") {
      return;
    }
    isOverReported = true;
    stopHold();
    over();
  }

  /* Buttons. */

  // The action button under an event, or null.
  function buttonOf(event) {
    if (!(event.target instanceof Element)) {
      return null;
    }
    const button = event.target.closest("[data-act]");
    if (button === null || !root.contains(button)) {
      return null;
    }
    return button;
  }

  function isHoldAct(act) {
    return act === "fire" || act === "serv" || act === "vandal";
  }

  // The move a button stands for.
  function actionOf(button) {
    const act = button.getAttribute("data-act");
    const action = { k: act };
    if (act === "move") {
      action.p = Number(button.getAttribute("data-n"));
    } else if (button.hasAttribute("data-n")) {
      action.n = Number(button.getAttribute("data-n"));
    }
    if (act === "get") {
      action.a = button.getAttribute("data-a");
    }
    return action;
  }

  function rememberPress() {
    pressKey = `${drawnPanelKey} ${drawnTerminalKey}`;
    pressPanelKey = drawnPanelKey;
  }
  // Whether the part of the screen this button is in has changed since the press began.
  function hasChangedUnderPress(button) {
    if (terminalElement.contains(button)) {
      return pressKey !== `${drawnPanelKey} ${drawnTerminalKey}`;
    }
    return pressPanelKey !== drawnPanelKey;
  }
  // Shooting starts on the way down, so holding a button keeps shooting.
  function onPointerDown(event) {
    const button = buttonOf(event);
    if (button === null || event.button !== 0 || !isHoldAct(button.getAttribute("data-act"))) {
      return;
    }
    startHold(actionOf(button), "pointer");
  }
  function onPointerEnd() {
    if (held !== null && held.source === "pointer") {
      stopHold();
    }
  }
  // A mouse press doesn't take the focus, so the keys still work afterwards.
  function onMouseDown(event) {
    if (buttonOf(event) !== null) {
      event.preventDefault();
    }
  }
  // Holding a button on a phone would open the browser's own menu.
  function onContextMenu(event) {
    if (buttonOf(event) !== null || stageElement.contains(event.target)) {
      event.preventDefault();
    }
  }
  function onClick(event) {
    if (event.target instanceof Element && event.target.closest("[data-turn]") !== null) {
      stage.turnRound();
      return;
    }
    const button = buttonOf(event);
    if (button === null || view === null) {
      return;
    }
    const act = button.getAttribute("data-act");
    const isFromPointer = event.detail > 0;
    if (isFromPointer && act !== "move" && hasChangedUnderPress(button)) {
      return;
    }
    if (act === "done") {
      done();
      return;
    }
    if (isHoldAct(act)) {
      // A pointer has already shot on the way down. A click with no pointer behind it comes from
      // the keyboard or a screen reader, and is worth one shot.
      if (!isFromPointer) {
        startHold(actionOf(button), "click");
        stopHold();
      }
      return;
    }
    if (button.getAttribute("aria-disabled") === "true") {
      if ((act === "enter" || act === "free") && view.hand !== "o") {
        say("You need Operator for that.");
      } else if (act === "shoot" && view.hand !== "o") {
        say("Only Operator can shoot the keypads.");
      }
      return;
    }
    submit(actionOf(button));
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

  // Whether the keyboard belongs to something else now: a text field, a shortcut or an open window.
  function isKeyForSomethingElse(event) {
    if (!isInSight(root) || event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    if (document.querySelector(".modal-backdrop:not(.hidden)") !== null) {
      return true;
    }
    return event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]") !== null;
  }

  // The move a number key makes here, or null. `number` is 1 to 10, where 10 is the 0 key.
  function numberKeyAction(number, hasShift) {
    if (view.place === BASEMENT) {
      if (!isInside()) {
        return null;
      }
      if (view.phase === "scan") {
        return { k: "shoot", n: number - 1 };
      }
      if (!view.isSolo && number <= 6) {
        return { k: "lamp", n: number - 1 };
      }
      return null;
    }
    if (view.phase === "scan") {
      if (hasShift) {
        if (!view.isSolo && number <= 5) {
          return { k: "call", n: (view.place - DARK) * 5 + number - 1 };
        }
        return null;
      }
      if (number <= 4) {
        return { k: "look", n: number - 1 };
      }
    }
    if (view.phase === "fuses" && number <= 3) {
      return { k: "fire", n: (view.place - DARK) * 3 + number - 1 };
    }
    return null;
  }

  // What F does here, or null.
  function shootKeyAction() {
    if (view.room !== null && view.room.hasServitor) {
      return { k: "serv" };
    }
    if (view.room !== null && view.room.hasVandal) {
      return { k: "vandal" };
    }
    if (view.phase === "escape" && view.room !== null) {
      return { k: "free" };
    }
    if (view.place === BASEMENT && view.phase === "scan" && !isInside()) {
      return { k: "enter" };
    }
    return null;
  }

  // Turns the picture with the arrow keys. Up and down only do so on the stage itself, since they
  // scroll the page everywhere else. Returns whether the key was used.
  function turnWithKey(key) {
    if (key === "ArrowLeft" || key === "ArrowRight") {
      let way = 1;
      if (key === "ArrowLeft") {
        way = -1;
      }
      stage.turnBy(way * 0.12, 0);
      return true;
    }
    if (document.activeElement !== stageElement) {
      return false;
    }
    if (key === "ArrowUp") {
      stage.turnBy(0, 0.08);
      return true;
    }
    if (key === "ArrowDown") {
      stage.turnBy(0, -0.08);
      return true;
    }
    return false;
  }

  // The button a press of Enter or Space would hold, or null.
  function heldButtonOf(event) {
    if (event.key !== "Enter" && event.key !== " ") {
      return null;
    }
    const button = buttonOf(event);
    if (button === null || !isHoldAct(button.getAttribute("data-act"))) {
      return null;
    }
    return button;
  }

  function onKeyDown(event) {
    if (view === null || isKeyForSomethingElse(event)) {
      return;
    }
    if (turnWithKey(event.key)) {
      event.preventDefault();
      return;
    }
    // Enter and Space on a button you hold are a real hold, let go in onKeyUp. Left alone, the
    // browser would click again and again, and a wrong fuse would take every one of those shots.
    const holdButton = heldButtonOf(event);
    if (holdButton !== null) {
      event.preventDefault();
      if (!event.repeat) {
        startHold(actionOf(holdButton), event.code);
      }
      return;
    }
    if (event.repeat) {
      return;
    }
    const isOnButton = event.target instanceof Element && event.target.closest("button, a, summary, [role=switch]") !== null;
    if (event.key === "Enter") {
      if (view.phase === "intro" && !isOnButton) {
        event.preventDefault();
        submit({ k: "go" });
      }
      return;
    }
    if (view.phase === "intro" || view.phase === "break" || view.phase === "done") {
      return;
    }
    let action = null;
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
    if (digit !== null) {
      let number = Number(digit[1]);
      if (number === 0) {
        number = 10;
      }
      action = numberKeyAction(number, event.shiftKey);
    }
    const letter = event.key.toLowerCase();
    if (letter === "f") {
      action = shootKeyAction();
    } else if (letter === "q") {
      action = { k: "move", p: DARK };
    } else if (letter === "e") {
      action = { k: "move", p: LIGHT };
    } else if (letter === "s") {
      action = { k: "move", p: BASEMENT };
    } else if (letter === "o") {
      action = { k: "get", a: "o" };
    } else if (letter === "c") {
      action = { k: "get", a: "s" };
    } else if (letter === "t") {
      event.preventDefault();
      useTerminal();
      return;
    }
    if (action === null) {
      return;
    }
    event.preventDefault();
    if (isHoldAct(action.k)) {
      startHold(action, event.code);
    } else {
      if ((action.k === "enter" || action.k === "free" || action.k === "shoot") && view.hand !== "o") {
        say("You need Operator for that.");
      }
      submit(action);
    }
  }
  function onKeyUp(event) {
    // Space clicks when it comes up again; its shots have already been fired.
    if (view !== null && heldButtonOf(event) !== null) {
      event.preventDefault();
    }
    if (held !== null && held.source === event.code) {
      stopHold();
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
      stage.destroy();
      root.remove();
    },
  };
}
