// The Verity play screen, for all four Verity games (Dissect, Inside, Ghosts
// and the Full encounter). It draws only from the plain "view" that
// viewFor() in js/games/verity.js gives for one guardian, so a player is
// never shown what their role may not see. Each view is drawn two ways at
// once: a 3D scene (verity-scene-inside.js for a room, verity-scene-hall.js
// for the outside hall and the Ghost pedestals, with a plain HTML still view
// when WebGL is missing) and a control panel of real buttons that can do
// everything the scene can. The panel is the main way in; the scene is an
// extra way to click.
//
// Where views come from:
// - Solo, or the co-op host: viewFor(session.state, myGuardian, session.elapsed())
//   every 200 ms and after every change. Actions are stamped with the game
//   time and the guardian and given to session.act. The same 200 ms loop
//   asks autoAction() whether the clock moves the game on (a timer, a phase)
//   and acts what it returns.
// - A co-op guest: no session. run.coop.onView() delivers each view; actions go
//   to run.coop.sendIntent() without a time or a guardian (the host stamps them).
//
// Test hooks (stable, the end-to-end runs depend on them): every action button
// carries data-act and, when it has an index, data-n. The acts are go, take,
// send, drop, exit, key, dis, kill, ogre, pick, dump, carry, dep, call, done.
// Outside statues are [data-statue="<i>"] with data-solid (and data-target once
// the key is known), the known key is [data-key] ("CST"), each inside holding is
// [data-holding="<n>"] with data-shape, the hand is [data-hand], a dead player's
// sight is [data-sees] with data-h and data-p, the role is [data-role], the live
// status line is [data-status] and the timer is [data-timer].
//
// Stored action keys (see js/games/verity.js): k kind, t time ms, n index,
// s statue or room index, h guardian index, p pedestal index (0 to 5), c a
// callout text, g the acting guardian.

import { hydrateIcons } from "../ui.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { releasePictures, showPictures } from "../image-blob.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { autoAction, CURRENT_RULES, viewFor } from "../games/verity.js";
import { iconUrl } from "../games/verity-looks.js";
import { createInsideScene } from "./verity-scene-inside.js";
import { createHallScene, guardianChipHtml } from "./verity-scene-hall.js";
import { SHAPE_WORDS, THREE_URL, safeText, shapePictureHtml } from "./verity-scene-common.js";

// The folder with the sound files, and how loud each plays (0 to 1) before the master volume.
const SOUND_FOLDER = "/sounds/verity";
const SOUND_LEVELS = {
  pickup: 0.6,
  deposit: 0.7,
  fuse: 0.7,
  "statue-change": 0.7,
  wrong: 0.7,
  wipe: 0.8,
  ghost: 0.8,
  "respawn-restricted": 0.6,
  complete: 0.8,
  "activity-complete": 0.8,
  tick: 0.4,
  leave: 0.7,
};

// The pictures behind the scene: the Salvation's Edge banner for the hall (a
// smaller one on narrow screens) and the Verity room for the inside rooms.
const HALL_BACKDROP_PATH = "/images/verity/se-bg.webp";
const SMALL_HALL_BACKDROP_PATH = "/images/verity/se-bg-640.webp";
const ROOM_BACKDROP_PATH = "/images/verity/verity-statues-1280.webp";
const WIDE_SCREEN_QUERY = "(min-width: 640px)";

// The hall picture that suits this screen's width.
function hallBackdropPath() {
  if (typeof window.matchMedia === "function" && window.matchMedia(WIDE_SCREEN_QUERY).matches) {
    return HALL_BACKDROP_PATH;
  }
  return SMALL_HALL_BACKDROP_PATH;
}

// How often the screen asks autoAction and refreshes the view (milliseconds).
const TICK_MILLISECONDS = 200;

// The last seconds of a timer that tick.
const TICK_SECONDS = 10;

// The words for the three room and statue places, in order.
const PLACE_NAMES = ["Left", "Middle", "Right"];

// Where the two ogres stand.
const OGRE_PLACES = ["left", "right"];

// The three flat shapes, in the order the pickers show them.
const FLAT_SHAPES = ["C", "S", "T"];

// One friendly line for each hint the view can carry. A code that is not here
// (the rules may add some later) gets the plain fallback below.
const HINT_LINES = {
  readStatues: "Have a look at the statues, then start when you're ready.",
  gatherToOwner: "Got a shape that belongs to someone else? Send it to their room.",
  giveOwn: "Send your own shape to a room that needs one from you.",
  collect: "You have both shapes you need. Pick them up from your wall.",
  leave: "You've got everything. Head for the glass.",
  dropHand: "That's not quite right. Put those shapes back on your wall for now.",
  waitReceive: "That's the right shape, but both halves have to come from your team. Put it back for now.",
  waitTeam: "You're done here. Wait for your team.",
  waitPairs: "You've got your two shapes. Hang on until everyone else has theirs.",
  sendRound: "The shape you need to pass on is stuck behind the others. Send one of them on for now. It'll come back to you.",
  leaveShape: "The shape you need to pass on comes with the next knights. Take this one down, leave its shape, then beat the ogres.",
  sendBack: "Two shapes can't be sent. Put them into any statue and your knights come back with them.",
  waitShapes: "Nothing to send right now. Your team is passing you the shapes you need.",
  waitEvent: "Hang on. You can't leave until the first Ghost event has happened.",
  waitOutside: "Hang on while the outside team sorts out your statue.",
  waitKey: "Waiting for the inside team to call the key.",
  findKnight: "Take down a knight to get a shape.",
  hitOgre: "Take down both ogres and the knights come back.",
  pickShape: "Pick up a shape from the floor.",
  dissect: "Dissect a statue to swap its shape.",
  dump: "You're holding two shapes. Dump them and pick up just one.",
  carry: "Pick up a Ghost and carry it to its pedestal.",
  deposit: "Put the Ghost on the pedestal where its guardian stood.",
  callOut: "Call out the statue you can see.",
  waitRevive: "You've called it. Hang tight while your team brings you back.",
  waitCall: "Hold on to that Ghost until someone calls out where it goes.",
};
const HINT_FALLBACK = "Keep going. You've got this.";

// One friendly line for each reason an exit can be refused.
const EXIT_LINES = {
  needReceive: "You can't leave yet: your team still has to send you a shape you need.",
  waitPairs: "You can't leave yet: nobody can until everyone has their two shapes.",
  needCollect: "You can't leave yet: pick up both shapes you were sent.",
  needClear: "You can't leave yet: there's still a shape left on your wall.",
  waitEvent: "You can't leave yet: wait for the Ghost event first.",
  waitOutside: "You can't leave yet: the outside team hasn't finished your statue.",
};
const EXIT_FALLBACK = "You can't leave yet.";

// What each role is called on screen.
const ROLE_WORDS = {
  outside: "Outside",
  inside: "Inside",
  survivor: "Survivor",
  dead: "Down",
  carrier: "Carrier",
  waiting: "Waiting",
};

/* The start page parts. */

// The "How to play" text for the game's start page. It covers all four choices,
// since the start page is the base game's.
export function rulesHtml(gameDefinition) {
  const roundSeconds = 210;
  const minutes = Math.floor(roundSeconds / 60);
  const rest = String(roundSeconds % 60).padStart(2, "0");
  return `
    <p>Three small puzzle rooms, one big team job. There are three flat shapes (Circle, Square, Triangle) and six solids made from pairs of them: Sphere (two Circles), Cube (two Squares), Pyramid (two Triangles), Cylinder (Circle and Square), Cone (Circle and Triangle) and Prism (Square and Triangle). A game is three rounds. Each round gets ${minutes}:${rest}, except Ghosts, which gets one minute.</p>
    <ul class="play-list">
      <li><strong>Dissect</strong> (outside): three statues each hold a solid. The inside team calls the key, like Circle Square Triangle. Each statue needs the solid made of the two shapes its key shape is not: key Circle needs a Prism, key Square a Cone, key Triangle a Cylinder. Take down the knights for flat shapes, then dissect: use a flat shape on a statue that holds it to start a swap, then another on a second statue to finish it. Out of knights? Two ogres turn up. Take them both down and three more knights come. Anyone outside can dissect, and two people can do half a swap each. Fewer swaps score more.</li>
      <li><strong>Inside</strong>: you are in one room. Your wall shows the shapes your room holds. Two knights drop your shapes, in the order you got them. Take one shape at a time and put it into a statue to send it to that room. With both knights down, two ogres turn up: take them both down and the knights come back. Don't want a shape yet? Leave it, and it comes back with the next knights. Picked up two shapes by mistake? Put them into any statue. Nobody gets them, and your knights come back with both. Your own statue's shape is the one you must not end up with. You need the two other shapes.</li>
      <li><strong>Ghosts</strong>: most of the team has just "died". Each fallen guardian can see one statue and calls it out. The survivor carries Ghosts to pedestals. Put a Ghost on the wrong pedestal and the round is over straight away. Sometimes you're the survivor, sometimes you're one of the fallen.</li>
      <li><strong>Full encounter</strong>: all of it. Each cycle has the rooms, a Ghost event partway through, the dissecting, and then the big Ghost event. A wipe ends the run.</li>
    </ul>
    <p><strong>Leaving a room:</strong> you can only leave once you have <em>received</em> both of the shapes that aren't your own, and you've <em>collected</em> them both in your hand as the solid. Nothing else should be left on your wall. Nobody can leave until all three rooms have their two shapes, so keep passing them round. If you try the door too early, it costs you a little.</p>
    <p>Everything the 3D view shows is also in the buttons underneath it, so you can play with a keyboard or a screen reader. Sounds are optional and everything they tell you is also on screen.</p>
    <p class="muted">Shape pictures by ChiriVulpes (verity.deepsight.gg). The rooms and figures are drawn for this game. Based on the Salvation's Edge raid in Destiny 2.</p>`;
}

// Extras under the start panel: the sound control.
export function mountIntro(element, gameDefinition) {
  const holder = document.createElement("div");
  holder.className = "vy-intro";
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

// The look back on the score page: one row per round, with what happened.
// On the page behind a shared score link (options.isShared) the heading is
// "How the rounds went" instead of "How your rounds went".
export function summaryHtml(run, { isShared = false } = {}) {
  const hasCoop = run.coop !== null && run.coop !== undefined;
  let view = null;
  if (run.session === null || run.session === undefined) {
    // A co-op guest has no session, only the last view the host sent.
    if (!hasCoop || typeof run.coop.latestView !== "function") {
      return "";
    }
    view = run.coop.latestView();
  } else {
    let guardian = 0;
    if (hasCoop && Number.isInteger(run.coop.guardian)) {
      guardian = run.coop.guardian;
    }
    try {
      view = viewFor(run.session.state, guardian, run.session.elapsed());
    } catch (error) {
      return "";
    }
  }
  if (view === null || view.result === null || view.result === undefined) {
    return "";
  }
  let rows = "";
  for (let index = 0; index < view.result.rounds.length; index = index + 1) {
    const entry = view.result.rounds[index];
    let outcome = "Not played";
    if (entry.outcome === "won") {
      outcome = "Cleared";
    } else if (entry.outcome === "wipe") {
      outcome = "The team wiped";
    }
    rows = rows + `<tr><td>Round ${index + 1}</td><td>${outcome}</td><td class="num">${entry.base}</td></tr>`;
  }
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

/* Small text helpers. */

// "m:ss" for a number of milliseconds (never negative).
function clockText(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

// The plain word for a code such as "C" or "CT".
function wordFor(code) {
  const sorted = String(code).split("").sort().join("");
  const word = SHAPE_WORDS[sorted];
  if (word === undefined) {
    return String(code);
  }
  return word;
}

// The name of a guardian in a view, or "Someone" for an index that is not there.
function nameOf(view, guardian) {
  const entry = view.guardians[guardian];
  if (entry === undefined) {
    return "Someone";
  }
  return entry.name;
}

// The friendly line for a hint code.
function hintText(code) {
  if (code === null || code === undefined) {
    return "";
  }
  if (Object.hasOwn(HINT_LINES, code)) {
    return HINT_LINES[code];
  }
  return HINT_FALLBACK;
}

// The friendly line for an exit-refused code.
function exitText(code) {
  if (code === null || code === undefined) {
    return "";
  }
  if (Object.hasOwn(EXIT_LINES, code)) {
    return EXIT_LINES[code];
  }
  return EXIT_FALLBACK;
}

// A guardian's name with an "'s" after it, or "your" when it is the player themselves.
function possessiveOf(view, guardian) {
  const entry = view.guardians[guardian];
  if (entry !== undefined && entry.isYou) {
    return "your";
  }
  return nameOf(view, guardian) + "'s";
}

// A shape picture for use inside a button whose text already names the shape,
// so a screen reader does not say it twice.
function decorativeShapeHtml(code) {
  return shapePictureHtml(code).replace(/alt="[^"]*"/, 'alt=""');
}

// The text of one callout in the bar.
function calloutText(view, callout) {
  const who = nameOf(view, callout.from);
  if (callout.kind === "key") {
    const letters = String(callout.shapes).split("");
    const words = letters.map((letter) => {
      return SHAPE_WORDS[letter];
    });
    const caller = view.guardians[callout.from];
    if (caller !== undefined && caller.isYou) {
      return `You called ${letters.join(" ")} (${words.join(", ")})`;
    }
    return `${who} says ${letters.join(" ")} (${words.join(", ")})`;
  }
  const target = view.guardians[callout.h];
  if (target !== undefined && target.isYou) {
    return `${who}: you're on ${callout.p + 1}`;
  }
  return `${who}: ${nameOf(view, callout.h)} is on ${callout.p + 1}`;
}

// What to say when the team goes down in a Ghost event, from this player's side of it.
function teamDownMessage(view) {
  const me = view.guardians[view.you];
  if (me !== undefined && !me.isAlive) {
    return "You're down. Call out the statue you can see.";
  }
  if (view.role === "survivor" || view.role === "carrier") {
    return "Your team went down. You're carrying the Ghosts now.";
  }
  return "Your team went down. Their Ghosts need carrying back.";
}

/* The play screen. */

// Draws and runs the game inside `element`. Returns { destroy }.
export function play(element, run, { over, done, leave }) {
  const session = run.session;
  const coop = run.coop;
  let isGuest = false;
  if (coop !== null && coop !== undefined && coop.isHost === false) {
    isGuest = true;
  }
  // The guardian this screen plays: 0 solo, the roster seat in co-op, and (for
  // a guest) whatever the first view says.
  let myGuardian = 0;
  if (coop !== null && coop !== undefined && Number.isInteger(coop.guardian)) {
    myGuardian = coop.guardian;
  }

  warmDestinillionAssets([THREE_URL]);

  const root = document.createElement("div");
  root.className = "vy";
  root.innerHTML = `
    <div class="vy-bar">
      <div class="vy-bar-info">
        <span class="vy-round" data-round>Round 1 of 3</span>
        <span class="vy-role">Role: <b data-role></b></span>
      </div>
      <div class="vy-bar-timer"><span class="vy-timer-label" data-timer-label></span> <b class="vy-timer" data-timer></b></div>
      <div class="vy-bar-sound"></div>
    </div>
    <div class="vy-scene" data-scene>
      <img class="vy-scene-bg vy-scene-bg-hall" data-picture="${hallBackdropPath()}" alt="" decoding="async">
      <img class="vy-scene-bg vy-scene-bg-room" data-picture="${ROOM_BACKDROP_PATH}" alt="" decoding="async">
    </div>
    <p class="vy-status" data-status role="status" aria-live="polite"></p>
    <div class="vy-panel" data-panel></div>
    <div class="vy-lower">
      <section class="vy-card"><h3>Callouts</h3><p class="vy-callout-empty muted" data-callouts-empty>No callouts yet.</p><ol class="vy-callouts" data-callouts hidden></ol></section>
      <section class="vy-card"><h3>Your team</h3><ul class="vy-roster" data-roster></ul></section>
    </div>`;
  element.appendChild(root);
  hydrateIcons(root);

  const roundElement = root.querySelector("[data-round]");
  const roleElement = root.querySelector("[data-role]");
  const timerElement = root.querySelector("[data-timer]");
  const timerLabelElement = root.querySelector("[data-timer-label]");
  const sceneElement = root.querySelector("[data-scene]");
  const statusElement = root.querySelector("[data-status]");
  const panelElement = root.querySelector("[data-panel]");
  const calloutsElement = root.querySelector("[data-callouts]");
  const calloutsEmptyElement = root.querySelector("[data-callouts-empty]");
  const rosterElement = root.querySelector("[data-roster]");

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
  // Follows the sound switch here and in the settings window.
  function applySoundSettings(settings) {
    player.setEnabled(settings.game_sound === true);
    player.setVolume(settings.game_volume);
    if (settings.game_sound === true) {
      isSoundUnlocked = false;
      unlockSound();
    }
  }
  const soundToggle = createSoundToggle({ hasVolume: true });
  root.querySelector(".vy-bar-sound").appendChild(soundToggle.element);
  const stopFollowingSettings = onSettingsChange(applySoundSettings);
  unlockSound();

  /* State of the screen. */

  let view = null;
  let viewArrivedAt = performance.now();
  let previousView = null;
  let statusMessage = "";
  let isOverReported = false;
  let isDestroyed = false;
  let lastPanelKey = "";
  // The phase the panel was last drawn for (null before the first draw).
  let lastPanelPhase = null;
  let lastMetaKey = "";
  let lastTickSecond = -1;
  // The key picks the player has made in the pickers, kept across redraws.
  let keyPicks = ["C", "S", "T"];
  let lastKeyStatues = "";
  // The ghost call picks: guardian and pedestal.
  let callPicks = { h: 0, p: 0 };
  let lastSeesKey = "";

  // Where the game clock is now, in game milliseconds.
  function nowTime() {
    if (isGuest) {
      let base = 0;
      if (view !== null) {
        base = view.t;
      }
      return base + (performance.now() - viewArrivedAt);
    }
    return session.elapsed();
  }

  /* The scenes. */

  let scene = null;
  let sceneKind = "";
  let sceneToken = 0;
  let isReducedSetting = false;
  if (startSettings.moving_background === "off") {
    isReducedSetting = true;
  }

  // Turns a scene click into the same action the panel button would take.
  function onScenePick(pick) {
    submit(actionFor(pick.act, pick.n), pick.act, pick.n);
  }

  // Makes sure the right scene is showing for this view: the room for an inside
  // view, the hall for outside and Ghost views. Switching builds the new scene
  // and drops the old one.
  function ensureScene() {
    let wanted = "";
    if (view.inside !== null) {
      wanted = "inside";
    } else if (view.outside !== null || view.ghosts !== null) {
      wanted = "hall";
    }
    if (wanted === sceneKind) {
      return;
    }
    sceneKind = wanted;
    sceneElement.classList.toggle("is-room", wanted === "inside");
    sceneToken = sceneToken + 1;
    const token = sceneToken;
    if (scene !== null) {
      scene.dispose();
      scene = null;
    }
    if (wanted === "") {
      return;
    }
    const options = { reducedMotion: isReducedSetting, onPick: onScenePick, iconUrl: iconUrl };
    let making = null;
    if (wanted === "inside") {
      making = createInsideScene(sceneElement, options);
    } else {
      making = createHallScene(sceneElement, options);
    }
    making.then((made) => {
      if (isDestroyed || token !== sceneToken) {
        made.dispose();
        return;
      }
      scene = made;
      root.classList.toggle("is-still-view", !scene.isWebGl());
      scene.update(view);
    });
  }

  /* Actions. */

  // Builds the action object for a button or a scene click.
  function actionFor(act, index) {
    if (act === "go") {
      return { k: act, v: CURRENT_RULES };
    }
    if (act === "take" || act === "kill" || act === "ogre" || act === "pick") {
      return { k: act, n: index };
    }
    if (act === "send" || act === "dis") {
      return { k: act, s: index };
    }
    if (act === "carry") {
      return { k: "carry", h: index };
    }
    if (act === "dep") {
      return { k: "dep", p: index };
    }
    return { k: act };
  }

  // Asks the game to move on with the clock if a timer or phase is due.
  function stepClock() {
    if (isGuest) {
      return;
    }
    const due = autoAction(session.state, session.elapsed());
    if (due !== null && due !== undefined) {
      session.act(due);
    }
  }

  // Sends one action. Solo and host: stamp it and act it. Guest: send the host
  // an intent. `act` and `index` only say which sound and effect to use.
  function submit(action, act, index) {
    if (view === null || isDestroyed) {
      return false;
    }
    unlockSound();
    statusMessage = "";
    if (act === "exit" && view.inside !== null && !view.inside.canExit) {
      statusMessage = exitText(view.inside.exitBlock);
      player.play("wrong");
    }
    let handBefore = null;
    if (view.inside !== null) {
      handBefore = view.inside.hand;
    }
    let outsideHandBefore = null;
    let wasHalfStaged = false;
    if (view.outside !== null) {
      outsideHandBefore = view.outside.hand;
      for (const statue of view.outside.statues) {
        if (statue.stagedShape !== null) {
          wasHalfStaged = true;
        }
      }
    }
    let carriedColour = null;
    if (view.ghosts !== null && view.ghosts.carrying !== null) {
      carriedColour = view.guardians[view.ghosts.carrying].colour;
    }
    let isTaken = true;
    if (isGuest) {
      coop.sendIntent(action);
    } else {
      stepClock();
      const stamped = { ...action, t: session.elapsed(), g: myGuardian };
      isTaken = session.act(stamped);
    }
    if (!isTaken) {
      player.play("wrong");
      return false;
    }
    playActionSound(act, { handBefore, outsideHandBefore, wasHalfStaged });
    if (scene !== null) {
      if (act === "send" && handBefore !== null) {
        scene.notify({ kind: "send", n: index, shape: handBefore });
      }
      if (act === "dep" && carriedColour !== null) {
        scene.notify({ kind: "dep", n: index, colour: carriedColour });
      }
    }
    if (!isGuest) {
      refresh();
    }
    return true;
  }

  // The sound that goes with an accepted action. `before` holds the hands and
  // whether half a dissection was waiting, from just before the action.
  // Picking up a flat shape while you already hold one fuses the two. The
  // first half of a dissection is a deposit; the second half changes two
  // statues, and announceChanges plays that (it hears teammates and bots too).
  function playActionSound(act, before) {
    if (act === "take" || act === "pick") {
      let held = before.outsideHandBefore;
      if (act === "take") {
        held = before.handBefore;
      }
      if (held !== null && held.length === 1) {
        player.play("fuse");
      } else {
        player.play("pickup");
      }
    } else if (act === "carry") {
      player.play("pickup");
    } else if (act === "send" || act === "dep") {
      player.play("deposit");
    } else if (act === "dis") {
      if (!before.wasHalfStaged) {
        player.play("deposit");
      }
    } else if (act === "exit") {
      if (view.inside !== null && view.inside.canExit) {
        player.play("leave");
      }
    }
  }

  /* Drawing. */

  // Reads the newest view into `view` (solo and host), then draws it.
  function refresh() {
    if (isDestroyed) {
      return;
    }
    if (!isGuest) {
      stepClock();
      let next = null;
      try {
        next = viewFor(session.state, myGuardian, session.elapsed());
      } catch (error) {
        console.warn("[verity] could not build the view", error);
        return;
      }
      acceptView(next);
    } else {
      draw();
    }
  }

  // Takes a new view: remembers it, announces what changed and draws it.
  function acceptView(next) {
    previousView = view;
    view = next;
    viewArrivedAt = performance.now();
    if (isGuest && Number.isInteger(view.you)) {
      myGuardian = view.you;
    }
    announceChanges();
    draw();
  }

  // Works out what is new since the last view and says it in the status line,
  // and plays the sounds that belong to it (a wipe, a revive).
  function announceChanges() {
    if (previousView === null) {
      return;
    }
    if (view.round !== previousView.round && view.phase !== "done") {
      statusMessage = `Round ${view.round + 1} of ${view.rounds}.`;
    }
    let isWiping = false;
    if (view.outcome !== previousView.outcome && view.outcome !== null) {
      if (view.outcome === "won") {
        statusMessage = "Nice one! Round cleared.";
        if (view.phase === "done") {
          player.play("activity-complete");
        } else {
          player.play("complete");
        }
      } else {
        statusMessage = "The team wiped. That's the run.";
        player.play("wipe");
        isWiping = true;
      }
    }
    if (view.outside !== null && previousView.outside !== null && view.outside.swaps > previousView.outside.swaps) {
      player.play("statue-change");
    }
    let aliveBefore = 0;
    for (const entry of previousView.guardians) {
      if (entry.isAlive) {
        aliveBefore = aliveBefore + 1;
      }
    }
    let aliveNow = 0;
    for (const entry of view.guardians) {
      if (entry.isAlive) {
        aliveNow = aliveNow + 1;
      }
    }
    if (aliveNow > aliveBefore) {
      player.play("ghost");
      statusMessage = "A Ghost brought someone back.";
    }
    if (aliveNow < aliveBefore && !isWiping) {
      player.play("respawn-restricted");
      statusMessage = teamDownMessage(view);
    }
    if (view.callouts.length > previousView.callouts.length) {
      const newest = view.callouts[view.callouts.length - 1];
      statusMessage = calloutText(view, newest) + ".";
    }
  }

  // Draws the whole screen from `view`: the always-present bits every tick, the
  // panel and lists only when they changed.
  function draw() {
    if (view === null) {
      return;
    }
    ensureScene();
    if (scene !== null) {
      scene.update(view);
    }
    drawBar();
    const metaKey = JSON.stringify([view.guardians, view.callouts]);
    if (metaKey !== lastMetaKey) {
      lastMetaKey = metaKey;
      drawRoster();
      drawCallouts();
    }
    drawPanelIfChanged();
    drawStatus();
    reportOver();
  }

  // The round, role and timer in the bar. Runs every tick.
  function drawBar() {
    const roundNumber = Math.min(view.rounds, view.round + 1);
    let roundText = `Round ${roundNumber} of ${view.rounds}`;
    if (view.mode === "verity-full" || view.mode === "full") {
      roundText = `Cycle ${roundNumber} of ${view.rounds}`;
    }
    if (roundElement.textContent !== roundText) {
      roundElement.textContent = roundText;
    }
    let roleText = ROLE_WORDS[view.role];
    if (roleText === undefined) {
      roleText = "Playing";
    }
    if (roleElement.textContent !== roleText) {
      roleElement.textContent = roleText;
    }
    roleElement.setAttribute("data-role", view.role);
    const roleItem = roleElement.parentElement;
    if (view.phase === "done") {
      roleItem.hidden = true;
      roundElement.hidden = true;
    } else {
      roleItem.hidden = false;
      roundElement.hidden = false;
    }
    let timerText = "";
    let labelText = "";
    if (view.timer !== null) {
      const left = view.timer.endsAt - nowTime();
      timerText = clockText(left);
      labelText = "Time left";
      if (view.timer.kind === "revive") {
        labelText = "Ghosts need to be back in";
      }
      const second = Math.ceil(left / 1000);
      if (second <= TICK_SECONDS && second > 0 && second !== lastTickSecond) {
        lastTickSecond = second;
        player.play("tick");
      }
      timerElement.classList.toggle("is-low", left <= TICK_SECONDS * 1000);
    } else {
      timerElement.classList.remove("is-low");
    }
    if (timerElement.textContent !== timerText) {
      timerElement.textContent = timerText;
    }
    if (timerLabelElement.textContent !== labelText) {
      timerLabelElement.textContent = labelText;
    }
  }

  // The status line: the latest thing that happened, else the hint, else the exit reason.
  function drawStatus() {
    let text = statusMessage;
    if (text === "") {
      text = hintText(view.hint);
    }
    if (view.phase === "intro") {
      text = "Ready when you are.";
      if (view.round > 0) {
        text = "Next round. Ready when you are.";
      }
    }
    if (view.phase === "done") {
      text = "That's the game.";
      if (view.outcome === "wipe") {
        text = "The team wiped. That's the run.";
      }
    }
    if (statusElement.textContent !== text) {
      statusElement.textContent = text;
    }
  }

  // The roster card: every guardian with name, helmet and shell.
  function drawRoster() {
    let html = "";
    for (let index = 0; index < view.guardians.length; index = index + 1) {
      const entry = view.guardians[index];
      let className = "vy-roster-item";
      let note = "";
      if (entry.isYou) {
        className = className + " is-you";
        note = " (you)";
      }
      if (!entry.isAlive) {
        className = className + " is-down";
        note = note + " (down)";
      }
      if (!entry.isHuman) {
        note = note + " (bot)";
      }
      html = html + `<li class="${className}" style="--vy-colour:${safeText(entry.colour)}">${guardianChipHtml(entry, "helmet", iconUrl)}<span class="vy-roster-shell">${guardianShellHtml(entry)}</span><span class="vy-roster-note">${safeText(note)}</span></li>`;
    }
    rosterElement.innerHTML = html;
  }

  // The shell picture and name of a guardian, for the roster.
  function guardianShellHtml(entry) {
    let address = "";
    if (entry.shell !== null && entry.shell !== undefined && entry.shell.icon) {
      address = iconUrl(entry.shell.icon);
    }
    let shellName = "";
    if (entry.shell !== null && entry.shell !== undefined) {
      shellName = entry.shell.name;
    }
    let pictureHtml = "";
    if (address !== "") {
      pictureHtml = `<img class="vy-chip-icon" data-picture="${safeText(address)}" alt="" width="28" height="28" decoding="async" data-fallback="" data-colour="${safeText(entry.colour)}">`;
    }
    return `${pictureHtml}<small>${safeText(shellName)}</small>`;
  }

  // The callouts bar, newest first.
  function drawCallouts() {
    if (view.callouts.length === 0) {
      calloutsElement.innerHTML = "";
      calloutsElement.hidden = true;
      calloutsEmptyElement.hidden = false;
      return;
    }
    calloutsElement.hidden = false;
    calloutsEmptyElement.hidden = true;
    let html = "";
    for (let index = view.callouts.length - 1; index >= 0; index = index - 1) {
      html = html + `<li>${safeText(calloutText(view, view.callouts[index]))}</li>`;
    }
    calloutsElement.innerHTML = html;
  }

  // A button for the panel.
  function buttonHtml(act, index, label, isEnabled, extra) {
    let indexAttribute = "";
    if (index !== null) {
      indexAttribute = ` data-n="${index}"`;
    }
    let disabledAttribute = "";
    if (!isEnabled) {
      disabledAttribute = " disabled";
    }
    return `<button type="button" class="btn vy-btn" data-act="${act}"${indexAttribute}${extra}${disabledAttribute}>${label}</button>`;
  }

  // The panel for an inside view: wall, knights and ogres, hand, send, exit and the key.
  function insidePanelHtml(inside) {
    let html = `<section class="vy-group"><h3>Your wall</h3>`;
    if (inside.holdings.length === 0) {
      html = html + `<p class="muted">Nothing left on your wall. New shapes show up here when your team sends them.</p>`;
    } else {
      html = html + `<p class="vy-wall" data-wall="${inside.holdings.join("")}">${safeText(inside.holdings.map(wordFor).join(", then "))}</p>`;
    }
    html = html + `</section><section class="vy-group"><h3>Knights and ogres</h3><div class="vy-row">`;
    for (let index = 0; index < inside.knights.length; index = index + 1) {
      const code = inside.knights[index].shape;
      let label = "Knight down";
      let extra = "";
      if (code !== null) {
        label = `${decorativeShapeHtml(code)}<span>Take ${safeText(wordFor(code))}</span>`;
        extra = ` data-holding="${index}" data-shape="${code}"`;
      } else if (!inside.knights[index].isDown) {
        label = "Knight waiting for a shape";
      }
      html = html + buttonHtml("take", index, label, inside.canTake[index], extra);
    }
    for (let index = 0; index < inside.knights.length; index = index + 1) {
      if (inside.canLeave[index]) {
        const shapeText = safeText(wordFor(inside.knights[index].shape));
        html = html + buttonHtml("kill", index, `Leave ${shapeText} for later`, true, "");
      }
    }
    for (let index = 0; index < inside.ogres.length; index = index + 1) {
      if (inside.ogres[index].isUp || inside.ogres[index].isDown) {
        let label = `Take down the ${OGRE_PLACES[index]} ogre`;
        if (inside.ogres[index].isDown) {
          label = "Ogre down";
        }
        html = html + buttonHtml("ogre", index, label, inside.canHitOgre[index], "");
      }
    }
    html = html + `</div></section>`;
    let handText = "Empty";
    let handCode = "";
    if (inside.hand !== null) {
      handText = wordFor(inside.hand);
      handCode = inside.hand;
    }
    html = html + `<section class="vy-group"><h3>In your hand</h3><p class="vy-hand" data-hand="${handCode}">${safeText(handText)}</p>`;
    html = html + `<div class="vy-row">`;
    for (let room = 0; room < 3; room = room + 1) {
      let label = `Send to ${PLACE_NAMES[room]}`;
      if (inside.hand !== null && inside.hand.length === 1) {
        label = `Send ${wordFor(inside.hand)} to ${PLACE_NAMES[room]}`;
      } else if (inside.hand !== null) {
        label = `Put ${wordFor(inside.hand)} into ${PLACE_NAMES[room]}`;
      }
      html = html + buttonHtml("send", room, safeText(label), inside.canSend[room], "");
    }
    html = html + `</div>`;
    if (inside.hand !== null && inside.hand.length === 2) {
      html = html + `<p class="vy-why">Two shapes in a statue go to nobody. They come back with your knights.</p>`;
    }
    html = html + `</section>`;
    html = html + `<section class="vy-group"><h3>Leaving</h3>`;
    html = html + `<p class="vy-received">You've received: ${receivedText(inside)}</p>`;
    if (inside.isExited) {
      html = html + `<p class="vy-ok">You're out. Wait for the rest of the team.</p>`;
    } else {
      html = html + buttonHtml("exit", null, "Leave through the glass", true, "");
      if (!inside.canExit) {
        html = html + `<p class="vy-why" data-exit-block="${safeText(inside.exitBlock)}">${safeText(exitText(inside.exitBlock))}</p>`;
      }
    }
    html = html + `</section>`;
    html = html + keyPickerHtml(inside);
    return html;
  }

  // What the room has been sent, in words.
  function receivedText(inside) {
    if (inside.received.length === 0) {
      return "nothing yet.";
    }
    const words = [];
    for (const code of inside.received) {
      words.push(wordFor(code));
    }
    return words.join(" and ") + ".";
  }

  // The three pickers for the key callout and its button. Pre-filled from the
  // statues this player can see, so calling the key is one press.
  function keyPickerHtml(inside) {
    const statueShapes = inside.statues.map((entry) => {
      return entry.shape;
    });
    const statueKey = statueShapes.join("");
    if (statueKey !== lastKeyStatues) {
      lastKeyStatues = statueKey;
      keyPicks = statueShapes;
    }
    let html = `<section class="vy-group"><h3>Call the key</h3><div class="vy-row">`;
    for (let place = 0; place < 3; place = place + 1) {
      let options = "";
      for (const shape of FLAT_SHAPES) {
        let selected = "";
        if (keyPicks[place] === shape) {
          selected = " selected";
        }
        options = options + `<option value="${shape}"${selected}>${wordFor(shape)}</option>`;
      }
      html = html + `<label class="vy-pick">${PLACE_NAMES[place]}<select data-key-pick="${place}">${options}</select></label>`;
    }
    html = html + buttonHtml("key", null, "Call it", true, "");
    html = html + `</div></section>`;
    return html;
  }

  // The panel for an outside view: key, statues, knights, ogres, floor, hand.
  function outsidePanelHtml(outside) {
    let html = `<section class="vy-group"><h3>The key</h3>`;
    if (outside.key === null) {
      html = html + `<p class="muted">Waiting for the inside team to call it.</p>`;
    } else {
      html = html + `<p class="vy-key-line"><span class="vy-key" data-key>${safeText(outside.key)}</span><span class="vy-key-words">${safeText(outside.key.split("").map(wordFor).join(", "))}</span></p>`;
    }
    html = html + `</section>`;
    let handText = "Empty";
    let handCode = "";
    if (outside.hand !== null) {
      handText = wordFor(outside.hand);
      handCode = outside.hand;
    }
    html = html + `<section class="vy-group"><h3>Statues</h3><div class="vy-row">`;
    for (let index = 0; index < outside.statues.length; index = index + 1) {
      const entry = outside.statues[index];
      let targetAttribute = "";
      let note = "";
      if (entry.target) {
        targetAttribute = ` data-target="${entry.target}"`;
        note = ` (needs ${safeText(wordFor(entry.target))})`;
        if (entry.solid === entry.target) {
          note = " (that's the one)";
        }
      }
      let staged = "";
      if (entry.stagedShape !== null) {
        staged = ` Half out: ${safeText(wordFor(entry.stagedShape))}.`;
      }
      const label = `${decorativeShapeHtml(entry.solid)}<span>${PLACE_NAMES[index]} statue: ${safeText(wordFor(entry.solid))}${note}.${staged}</span>`;
      html = html + buttonHtml("dis", index, label, outside.canDissect[index], ` data-statue="${index}" data-solid="${entry.solid}"${targetAttribute}`);
    }
    html = html + `</div><p class="vy-swaps">Swaps so far: ${outside.swaps}</p></section>`;
    html = html + `<section class="vy-group"><h3>Knights and ogres</h3><div class="vy-row">`;
    for (let index = 0; index < outside.knights.length; index = index + 1) {
      const entry = outside.knights[index];
      let label = "Knight down";
      if (entry.isAlive) {
        label = `Take down the knight with ${safeText(wordFor(entry.shape))}`;
      }
      html = html + buttonHtml("kill", index, label, outside.canKill[index], "");
    }
    for (let index = 0; index < outside.ogres.length; index = index + 1) {
      let label = `Take down the ${OGRE_PLACES[index]} ogre`;
      if (outside.ogres[index].isDown) {
        label = "Ogre down";
      }
      html = html + buttonHtml("ogre", index, label, outside.canHitOgre[index], "");
    }
    html = html + `</div></section>`;
    html = html + `<section class="vy-group"><h3>On the floor</h3><div class="vy-row">`;
    if (outside.floor.length === 0) {
      html = html + "<span class='muted'>Nothing on the floor.</span>";
    }
    for (let index = 0; index < outside.floor.length; index = index + 1) {
      const item = outside.floor[index];
      const label = `${decorativeShapeHtml(item.shape)}<span>Pick up ${safeText(wordFor(item.shape))}</span>`;
      html = html + buttonHtml("pick", item.n, label, outside.canPick[index], ` data-shape="${item.shape}"`);
    }
    html = html + `</div></section>`;
    html = html + `<section class="vy-group"><h3>In your hand</h3><p class="vy-hand" data-hand="${handCode}">${safeText(handText)}</p>`;
    html = html + buttonHtml("dump", null, "Drop the fused shape", outside.canDump, "");
    html = html + `</section>`;
    return html;
  }

  // The panel for a Ghost view: sight, carry, pedestals and the callout.
  function ghostsPanelHtml(ghosts) {
    let html = "";
    if (ghosts.sees !== null) {
      html = html + `<section class="vy-group"><h3>What you can see</h3><p class="vy-sees" data-sees data-h="${ghosts.sees.h}" data-p="${ghosts.sees.p}">${safeText(possessiveOf(view, ghosts.sees.h))} statue, on pedestal ${ghosts.sees.p + 1}.</p></section>`;
    }
    if (ghosts.sees !== null) {
      const seesKey = ghosts.sees.h + "," + ghosts.sees.p;
      if (seesKey !== lastSeesKey) {
        lastSeesKey = seesKey;
        callPicks = { h: ghosts.sees.h, p: ghosts.sees.p };
      }
    }
    html = html + `<section class="vy-group"><h3>Ghosts in the hall</h3><div class="vy-row">`;
    if (ghosts.lying.length === 0) {
      html = html + "<span class='muted'>No Ghosts lying about right now.</span>";
    }
    for (const holder of ghosts.lying) {
      const isAble = ghosts.canCarry.indexOf(holder) !== -1;
      html = html + buttonHtml("carry", holder, `Pick up ${safeText(possessiveOf(view, holder))} Ghost`, isAble, "");
    }
    html = html + `</div>`;
    if (ghosts.carrying !== null) {
      html = html + `<p class="vy-hand" data-hand="ghost">Carrying ${safeText(possessiveOf(view, ghosts.carrying))} Ghost.</p>`;
    }
    html = html + `</section>`;
    html = html + `<section class="vy-group"><h3>Pedestals</h3><div class="vy-row">`;
    for (let pedestal = 0; pedestal < 6; pedestal = pedestal + 1) {
      html = html + buttonHtml("dep", pedestal, `Pedestal ${pedestal + 1}`, ghosts.canDeposit[pedestal], "");
    }
    html = html + `</div></section>`;
    if (view.role === "dead" || ghosts.sees !== null) {
      html = html + callPickerHtml(ghosts);
    }
    return html;
  }

  // The pickers for a Ghost callout: which guardian, which pedestal.
  function callPickerHtml(ghosts) {
    let guardianOptions = "";
    for (let index = 0; index < view.guardians.length; index = index + 1) {
      let selected = "";
      if (callPicks.h === index) {
        selected = " selected";
      }
      guardianOptions = guardianOptions + `<option value="${index}"${selected}>${safeText(view.guardians[index].name)}</option>`;
    }
    let pedestalOptions = "";
    for (let pedestal = 0; pedestal < 6; pedestal = pedestal + 1) {
      let selected = "";
      if (callPicks.p === pedestal) {
        selected = " selected";
      }
      pedestalOptions = pedestalOptions + `<option value="${pedestal}"${selected}>Pedestal ${pedestal + 1}</option>`;
    }
    let html = `<section class="vy-group"><h3>Call it out</h3><div class="vy-row">`;
    html = html + `<label class="vy-pick">Who<select data-call-pick="h">${guardianOptions}</select></label>`;
    html = html + `<label class="vy-pick">Where<select data-call-pick="p">${pedestalOptions}</select></label>`;
    html = html + buttonHtml("call", null, "Call it", !ghosts.hasCalled, "");
    html = html + `</div></section>`;
    return html;
  }

  // The panel when the round has not started or the game is over.
  function bannerPanelHtml() {
    if (view.phase === "intro") {
      let label = "Start";
      if (view.round > 0) {
        label = "Start the next round";
      }
      let waiting = "";
      if (isGuest) {
        waiting = "<p class='muted'>Anyone on the team can start it.</p>";
      }
      return `<section class="vy-group"><div class="vy-row">${buttonHtml("go", null, label, true, "")}</div>${waiting}</section>`;
    }
    let html = "";
    if (view.result !== null) {
      html = html + `<section class="vy-group"><h3>Done</h3><p class="vy-total">Your score: <b>${view.result.score}</b></p>`;
      html = html + `<div class="vy-row">${buttonHtml("done", null, "See your score", true, "")}</div></section>`;
    } else {
      html = html + `<section class="vy-group"><div class="vy-row">${buttonHtml("done", null, "See your score", true, "")}</div></section>`;
    }
    return html;
  }

  // Redraws the control panel, but only when what it shows has changed (a
  // redraw every tick would steal the keyboard focus). The focused control is
  // found again afterwards.
  function drawPanelIfChanged() {
    const key = JSON.stringify([view.phase, view.round, view.role, view.inside, view.outside, view.ghosts, view.result, view.guardians.map((entry) => {
      return entry.name;
    })]);
    if (key === lastPanelKey) {
      return;
    }
    lastPanelKey = key;
    let focusAct = null;
    let focusIndex = null;
    let focusId = null;
    const focused = document.activeElement;
    if (focused !== null && panelElement.contains(focused)) {
      focusAct = focused.getAttribute("data-act");
      focusIndex = focused.getAttribute("data-n");
      focusId = focused.getAttribute("data-key-pick");
      if (focusId === null) {
        focusId = focused.getAttribute("data-call-pick");
      }
    }
    let html = "";
    if (view.phase === "intro" || view.phase === "done") {
      html = bannerPanelHtml();
    } else {
      if (view.inside !== null) {
        html = html + insidePanelHtml(view.inside);
      }
      if (view.outside !== null) {
        html = html + outsidePanelHtml(view.outside);
      }
      if (view.ghosts !== null) {
        html = html + ghostsPanelHtml(view.ghosts);
      }
      if (html === "") {
        html = `<section class="vy-group"><p class="muted">Nothing to do right now. Hang tight.</p></section>`;
      }
    }
    panelElement.innerHTML = html;
    if (focusAct !== null) {
      let selector = `[data-act="${focusAct}"]`;
      if (focusIndex !== null) {
        selector = selector + `[data-n="${focusIndex}"]`;
      }
      const again = panelElement.querySelector(selector);
      if (again !== null && !again.disabled) {
        again.focus({ preventScroll: true });
      } else {
        focusFallback();
      }
    } else if (focusId !== null) {
      const again = panelElement.querySelector(`[data-key-pick="${focusId}"], [data-call-pick="${focusId}"]`);
      if (again !== null) {
        again.focus({ preventScroll: true });
      }
    }
    const isFirstDraw = lastPanelPhase === null;
    const hasPhaseChanged = view.phase !== lastPanelPhase;
    lastPanelPhase = view.phase;
    if (hasPhaseChanged && (view.phase === "intro" || view.phase === "done")) {
      focusBannerButton(isFirstDraw);
    }
  }

  // When the panel turns into the start or the score banner, its button gets the focus, as
  // long as the focus was in the panel or on the status line (or nowhere yet, on the first
  // draw). So Start is ready to press when the game opens, and "See your score" at the end.
  function focusBannerButton(isFirstDraw) {
    const focused = document.activeElement;
    const isNowhere = focused === null || focused === document.body;
    const isNearby = focused === statusElement || panelElement.contains(focused);
    if (!isNearby && !(isFirstDraw && isNowhere)) {
      return;
    }
    const bannerButton = panelElement.querySelector('[data-act="done"], [data-act="go"]');
    if (bannerButton !== null && !bannerButton.disabled) {
      bannerButton.focus({ preventScroll: true });
    }
  }

  // Puts the keyboard focus somewhere sensible when the control that had it is
  // gone: the first enabled button in the panel, or else the status line.
  function focusFallback() {
    const firstButton = panelElement.querySelector("button:not([disabled])");
    if (firstButton !== null) {
      firstButton.focus({ preventScroll: true });
      return;
    }
    statusElement.setAttribute("tabindex", "-1");
    statusElement.focus({ preventScroll: true });
  }

  // Tells the host once that the game is over (so the score is sent and the
  // server's clock stops).
  function reportOver() {
    if (isOverReported) {
      return;
    }
    let isFinished = false;
    if (isGuest) {
      isFinished = view.phase === "done";
    } else {
      isFinished = session.over;
    }
    if (isFinished) {
      isOverReported = true;
      over();
    }
  }

  /* Events from the panel. */

  // A press on any panel button.
  function onPanelClick(event) {
    const button = event.target.closest("[data-act]");
    if (button === null || button.disabled || !panelElement.contains(button)) {
      return;
    }
    const act = button.getAttribute("data-act");
    if (act === "done") {
      done();
      return;
    }
    let index = null;
    if (button.hasAttribute("data-n")) {
      index = Number(button.getAttribute("data-n"));
    }
    if (act === "key") {
      callKey();
      return;
    }
    if (act === "call") {
      callGhost();
      return;
    }
    submit(actionFor(act, index), act, index);
  }
  panelElement.addEventListener("click", onPanelClick);

  // A change in one of the pickers is remembered across redraws.
  function onPanelChange(event) {
    const target = event.target;
    if (target.hasAttribute("data-key-pick")) {
      keyPicks[Number(target.getAttribute("data-key-pick"))] = target.value;
    } else if (target.hasAttribute("data-call-pick")) {
      callPicks[target.getAttribute("data-call-pick")] = Number(target.value);
    }
  }
  panelElement.addEventListener("change", onPanelChange);

  // Calls the key the pickers show, if it is three different shapes.
  function callKey() {
    const text = keyPicks.join("");
    const isPermutation = new Set(keyPicks).size === 3;
    if (!isPermutation) {
      statusMessage = "Pick three different shapes for the key.";
      drawStatus();
      player.play("wrong");
      return;
    }
    submit({ k: "key", c: text }, "key", null);
  }

  // Calls out the Ghost the pickers show.
  function callGhost() {
    submit({ k: "call", h: callPicks.h, p: callPicks.p }, "call", null);
  }

  // A guardian's picture that cannot load (offline, say) turns into the
  // guardian's colour and first letter.
  function onImageError(event) {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.hasAttribute("data-colour")) {
      return;
    }
    const replacement = document.createElement("span");
    replacement.className = "vy-chip-initial";
    replacement.style.background = image.getAttribute("data-colour");
    replacement.textContent = image.getAttribute("data-fallback");
    image.replaceWith(replacement);
  }
  root.addEventListener("error", onImageError, true);
  root.addEventListener("picture-error", onImageError);

  // Every picture on this screen asks for its file with data-picture; this
  // shows each new one as a blob: picture as soon as it is drawn.
  const pictureWatcher = new MutationObserver(() => {
    showPictures(root);
  });
  pictureWatcher.observe(root, { childList: true, subtree: true });
  showPictures(root);

  /* Start. */

  let stopSession = null;
  let stopCoop = null;
  let tickTimer = 0;
  if (isGuest) {
    stopCoop = coop.onView((nextView) => {
      acceptView(nextView);
    });
  } else {
    stopSession = session.on("change", () => {
      refresh();
    });
    refresh();
  }
  tickTimer = window.setInterval(() => {
    refresh();
  }, TICK_MILLISECONDS);

  return {
    // Stops the timers and listeners and takes the screen away.
    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      window.clearInterval(tickTimer);
      if (stopSession !== null) {
        stopSession();
      }
      if (stopCoop !== null && typeof stopCoop === "function") {
        stopCoop();
      }
      panelElement.removeEventListener("click", onPanelClick);
      panelElement.removeEventListener("change", onPanelChange);
      root.removeEventListener("error", onImageError, true);
      root.removeEventListener("picture-error", onImageError);
      pictureWatcher.disconnect();
      releasePictures(root);
      stopFollowingSettings();
      soundToggle.destroy();
      player.dispose();
      sceneToken = sceneToken + 1;
      if (scene !== null) {
        scene.dispose();
        scene = null;
      }
      root.remove();
    },
  };
}
