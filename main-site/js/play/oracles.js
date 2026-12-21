// The Oracles play screen (Vault of Glass), for Oracles: Ranked and Practice.
// Seven oracles stand in a ring (js/play/oracles-scene.js draws them with
// Three.js, or as a still CSS view). Each wave shows its order twice, with
// the real tones, then the oracles appear and the player shoots them in the
// same order. The rules are in js/games/oracles.js; this file only draws and
// feeds actions in.
//
// Everything the ring can do also has a button in the control panel below it
// (keyboard reachable), and the keys 1 to 7 shoot too. Test hooks: buttons
// carry data-act="go" (Start), "s" (a spot: data-n="0" to "6" and
// data-spot="L1" to "R3"), "q" (Give up, practice only) and "done" (See your
// score); [data-status] is the live status line, [data-timer] the timer text,
// [data-wave] the wave line and [data-marks] the Marked for Negation count.
//
// Times: every action is stamped with `t`, the game time in milliseconds
// (session.elapsed() read just before acting). A 50 ms loop plays the preview
// on time and, every 200 ms, asks autoAction() whether a timeout, an
// "oracles appear" or a next wave is due, and acts what it returns.

import { escapeHtml, hydrateIcons } from "../ui.js";
import { getSettings, onSettingsChange } from "../settings.js";
import { createSoundPlayer } from "../sound.js";
import { createSoundToggle } from "../sound-toggle.js";
import { showPictures } from "../image-blob.js";
import { warmDestinillionAssets } from "../offline-warm.js";
import { SPOTS, SPOT_NAMES, WAVE_SIZES, WINDOW_MILLISECONDS, FLASH_MILLISECONDS, autoAction, liveSpots, oracleStatus, previewSchedule } from "../games/oracles.js";

// The folder with the oracle tones and effects.
const SOUND_FOLDER = "/sounds/oracles";

// The sounds and how loud each plays (0 to 1) before the master volume.
const SOUND_LEVELS = {
  "oracle-L1": 0.9,
  "oracle-L2": 0.9,
  "oracle-L3": 0.9,
  "oracle-M": 0.9,
  "oracle-R1": 0.9,
  "oracle-R2": 0.9,
  "oracle-R3": 0.9,
  song: 0.8,
  shatter: 0.7,
  complete: 0.7,
  "marked-for-negation": 0.8,
  "ritual-of-negation": 0.8,
  "team-wipe": 0.7,
};

// The Vault of Glass picture behind the ring, and a smaller one for narrow screens.
const BACKDROP_PATH = "/images/oracles/vog-bg.webp";
const SMALL_BACKDROP_PATH = "/images/oracles/vog-bg-640.webp";
const WIDE_SCREEN_QUERY = "(min-width: 700px)";

// The backdrop picture that suits this screen's width.
function backdropPath() {
  if (typeof window.matchMedia === "function" && window.matchMedia(WIDE_SCREEN_QUERY).matches) {
    return BACKDROP_PATH;
  }
  return SMALL_BACKDROP_PATH;
}

// How often the screen looks at the clock, and how often it asks autoAction.
const TICK_MILLISECONDS = 50;
const AUTO_ACTION_MILLISECONDS = 200;
// A flash that is this late (a busy or hidden tab) is skipped, not played.
const LATE_FLASH_MILLISECONDS = 450;
// In Ranked, the Ritual of Negation lands when the wave's time would have run
// out, as in the raid, but never sooner than this after the mark (so the two
// sounds don't overlap), and the team wipe follows the boom by this much.
const RITUAL_AFTER_MARK_MILLISECONDS = 1800;
const WIPE_AFTER_RITUAL_MILLISECONDS = 1500;
// How long the "Listen to the song" demo plays (the file is 9.9 s).
const SONG_MILLISECONDS = 10000;

// The "How to play" text for the game's start page. It covers both choices,
// since the start page is the base game's.
export function rulesHtml(gameDefinition) {
  const windowSeconds = Math.round(WINDOW_MILLISECONDS / 1000);
  const sizeText = WAVE_SIZES.join(", ");
  return `
    <p>Seven oracles stand in a ring. Each wave, some of them flash and sing in a certain order. You see and hear that order twice. Then the oracles appear and you shoot them in the same order.</p>
    <ul class="play-list">
      <li><strong>Five waves.</strong> They have ${escapeHtml(sizeText)} oracles.</li>
      <li><strong>${windowSeconds} seconds.</strong> That's how long you get to shoot a whole wave once the oracles appear.</li>
      <li><strong>Ranked.</strong> One mistake or running out of time ends the run. Your score is the waves you cleared, plus a bonus for speed.</li>
      <li><strong>Practice.</strong> A mistake marks you for Negation and the same wave comes back, with the same order. Practice isn't ranked and has no board.</li>
    </ul>
    <p>Click or tap an oracle, use the seven buttons under the ring, or press the keys 1 to 7. They follow the ring: 1 Left 1, 2 Left 2, 3 Left 3, 4 Middle, 5 Right 1, 6 Right 2, 7 Right 3.</p>
    <p>Sound helps a lot, so turn it on. Every flash also shows its name on screen, so you can play without it too. The sounds are from Destiny 2, by Bungie.</p>`;
}

// The spots of a wave, from its preview flashes (the first pass lists each once).
function spotsOfWave(flashes) {
  const spots = [];
  for (const flash of flashes) {
    if (!spots.includes(flash.spot)) {
      spots.push(flash.spot);
    }
  }
  return spots;
}

// Turns a number of milliseconds into seconds with two decimals ("1.25 s").
function formatSeconds(milliseconds) {
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

// Works through the log of a finished game and gives, for each correct shot,
// how long it took: from the oracles appearing (or the shot before it) to
// the shot. Returns the list of times in milliseconds.
function shotTimes(run) {
  const session = run.session;
  const times = [];
  let lastMark = 0;
  for (let index = 0; index < session.log.length; index += 1) {
    const entry = session.log[index];
    if (entry[1] !== "a") {
      continue;
    }
    const action = entry[2];
    if (action.k === "r") {
      lastMark = action.t;
      continue;
    }
    if (action.k !== "s") {
      continue;
    }
    const before = session.path[index].state;
    const after = session.path[index + 1].state;
    const statusBefore = oracleStatus(before, action.t);
    const statusAfter = oracleStatus(after, action.t);
    let isCorrect = false;
    if (statusBefore.phase === "active") {
      if (statusAfter.hits > statusBefore.hits || statusAfter.wave > statusBefore.wave || statusAfter.endReason === "won") {
        isCorrect = true;
      }
    }
    if (isCorrect) {
      times.push(action.t - lastMark);
      lastMark = action.t;
    }
  }
  return times;
}

// The look back on the score page: how each wave went, the Marked for
// Negation count in practice and the fastest shot.
export function summaryHtml(run) {
  const state = run.session.state;
  const status = oracleStatus(state, run.session.elapsed());
  const isPractice = run.definition.unranked === true;
  const rows = [];
  let clearedCount = 0;
  for (let wave = 0; wave < WAVE_SIZES.length; wave += 1) {
    let result = "Not reached";
    if (state.cleared[wave]) {
      result = "Cleared";
      clearedCount = clearedCount + 1;
    } else if (wave === status.wave && status.phase === "done") {
      result = "Missed";
    }
    let marksCell = "";
    if (isPractice) {
      marksCell = `<td class="num">${state.fails[wave]}</td>`;
    }
    rows.push(`<tr><td>${wave + 1}</td><td>${WAVE_SIZES[wave]} oracles</td><td>${result}</td>${marksCell}</tr>`);
  }
  let marksHead = "";
  if (isPractice) {
    marksHead = `<th class="num">Marks</th>`;
  }
  const times = shotTimes(run);
  let fastestText = "No correct shots this time.";
  if (times.length > 0) {
    fastestText = `Your fastest shot took ${formatSeconds(Math.min(...times))}.`;
  }
  let marksLine = "";
  if (isPractice) {
    marksLine = `<p>You were Marked for Negation ${state.marks} ${markWord(state.marks)}.</p>`;
  }
  return `
    <section class="panel">
      <h2 class="panel-head">The waves</h2>
      <div class="panel-body">
        <p>You cleared ${clearedCount} of ${WAVE_SIZES.length} waves. ${fastestText}</p>
        ${marksLine}
        <div class="table-wrap"><table class="data-table or-summary">
          <thead><tr><th>#</th><th>Size</th><th>Result</th>${marksHead}</tr></thead>
          <tbody>${rows.join("")}</tbody>
        </table></div>
      </div>
    </section>`;
}

// "time" or "times", for the Marked for Negation count.
function markWord(count) {
  if (count === 1) {
    return "time";
  }
  return "times";
}

// ---------------------------------------------------------------------------
// The start page extras
// ---------------------------------------------------------------------------

// Optional host.js hook: the sound switch and a "Listen to the song" button
// under the start panel. Returns { destroy }.
export function mountIntro(element, gameDefinition) {
  element.innerHTML = `
    <section class="panel or-intro">
      <div class="panel-body stack">
        <p class="muted">Each oracle has its own tone, and the order matters. Want to hear what a wave sounds like first?</p>
        <div class="or-intro-row">
          <button class="btn btn-outline" type="button" data-or-listen><span data-icon="volume" aria-hidden="true"></span><span class="or-listen-text">Listen to the song</span></button>
          <div class="or-intro-sound"></div>
        </div>
        <p class="muted or-intro-note">Sound is off until you turn it on. The song button plays anyway, because you asked.</p>
      </div>
    </section>`;
  hydrateIcons(element);
  const listenButton = element.querySelector("[data-or-listen]");
  const listenText = element.querySelector(".or-listen-text");
  const soundToggle = createSoundToggle({ hasVolume: true });
  element.querySelector(".or-intro-sound").append(soundToggle.element);
  // A player of its own for the demo, always on: the player asked for it.
  const songPlayer = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: { song: SOUND_LEVELS.song }, enabled: true, volume: getSettings().game_volume });
  let isPlaying = false;
  let songTimer = 0;

  // Puts the button back to "Listen".
  function showListen() {
    isPlaying = false;
    listenText.textContent = "Listen to the song";
    listenButton.setAttribute("aria-pressed", "false");
  }

  // Starts the demo, or stops it when it is already playing.
  function onListen() {
    window.clearTimeout(songTimer);
    if (isPlaying) {
      songPlayer.setEnabled(false);
      songPlayer.setEnabled(true);
      showListen();
      return;
    }
    songPlayer.setVolume(getSettings().game_volume);
    songPlayer.play("song");
    isPlaying = true;
    listenText.textContent = "Stop the song";
    listenButton.setAttribute("aria-pressed", "true");
    songTimer = window.setTimeout(showListen, SONG_MILLISECONDS);
  }
  listenButton.addEventListener("click", onListen);
  listenButton.setAttribute("aria-pressed", "false");
  // The game's screen starts loading now, so it opens quickly.
  import("./oracles-scene.js").catch(() => {
    // The game screen tries again, and falls back to the still view.
  });

  return {
    destroy() {
      window.clearTimeout(songTimer);
      listenButton.removeEventListener("click", onListen);
      songPlayer.dispose();
      soundToggle.destroy();
    },
  };
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

// Whether motion should be kept still: the system setting, or the site's
// background setting "off" (html[data-motion="off"], js/settings.js).
function isMotionReduced() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return document.documentElement.getAttribute("data-motion") === "off";
}

// The HTML of the seven spot buttons, laid out like the ring: the left
// column runs L3, L2, L1 from top to bottom, the right column R3, R2, R1, and
// the middle one sits at the front, bottom centre. The Start, Give up and
// See your score buttons share the empty middle cells.
function controlsHtml(isPractice) {
  const buttons = SPOTS.map((spot, index) => {
    return `<button class="btn btn-outline or-spot" type="button" data-act="s" data-n="${index}" data-spot="${spot}" aria-keyshortcuts="${index + 1}" disabled>
        <span class="or-key" aria-hidden="true">${index + 1}</span>
        <span class="or-spot-name">${escapeHtml(SPOT_NAMES[index])}</span>
        <span class="or-spot-code" aria-hidden="true">${spot}</span>
      </button>`;
  });
  let giveUpButton = "";
  if (isPractice) {
    giveUpButton = `<button class="btn btn-outline or-action" type="button" data-act="q" hidden>Give up</button>`;
  }
  return `
    <div class="or-spots" role="group" aria-label="The oracles, laid out like the ring">
      ${buttons.join("")}
      <div class="or-actions">
        <button class="btn btn-primary or-action" type="button" data-act="go">Start</button>
        ${giveUpButton}
        <button class="btn btn-primary or-action" type="button" data-act="done" hidden>See your score</button>
      </div>
    </div>`;
}

// Draws the Oracles screen into an element and runs it. over() is called the
// moment the game is over; done() when the player asks for the score.
// Returns { destroy }, which takes the screen down and stops its timers.
export function play(element, run, { over, done }) {
  const session = run.session;
  const isPractice = run.definition.unranked === true;
  const showTimer = getSettings().show_timer !== false;
  let marksHiddenAttribute = " hidden";
  if (isPractice) {
    marksHiddenAttribute = "";
  }
  let timerTrackHiddenAttribute = " hidden";
  if (showTimer) {
    timerTrackHiddenAttribute = "";
  }
  element.innerHTML = `
    <div class="or">
      <div class="or-bar panel">
        <div class="or-wave-block">
          <strong class="or-wave" data-wave>Wave 1 of ${WAVE_SIZES.length}</strong>
          <span class="or-pips" aria-hidden="true">${WAVE_SIZES.map(() => {
            return `<span class="or-pip"></span>`;
          }).join("")}</span>
        </div>
        <span class="or-marks"${marksHiddenAttribute}>Marked for Negation: <strong data-marks>0</strong></span>
        <div class="or-timer">
          <span class="or-timer-text" data-timer>Ready when you are</span>
          <span class="or-timer-track" aria-hidden="true"${timerTrackHiddenAttribute}><span class="or-timer-fill"></span></span>
        </div>
      </div>
      <div class="or-stage"><img class="or-stage-bg" data-picture="${backdropPath()}" alt="" decoding="async"></div>
      <div class="or-panel panel">
        <p class="or-pass" aria-hidden="true"></p>
        <p class="or-status" data-status role="status" aria-live="polite" tabindex="-1"></p>
        ${controlsHtml(isPractice)}
        <p class="or-hint muted">Click an oracle, use the buttons or press 1 to 7.</p>
      </div>
    </div>`;
  hydrateIcons(element);
  const rootElement = element.querySelector(".or");
  const stage = element.querySelector(".or-stage");
  showPictures(stage);
  const waveElement = element.querySelector("[data-wave]");
  const marksElement = element.querySelector("[data-marks]");
  const timerElement = element.querySelector("[data-timer]");
  const timerFill = element.querySelector(".or-timer-fill");
  const statusElement = element.querySelector("[data-status]");
  const passElement = element.querySelector(".or-pass");
  const pipElements = element.querySelectorAll(".or-pip");
  const spotButtons = element.querySelectorAll(".or-spot");
  const startButton = element.querySelector('[data-act="go"]');
  const giveUpButton = element.querySelector('[data-act="q"]');
  const scoreButton = element.querySelector('[data-act="done"]');

  // ---- Sound ----

  const startSettings = getSettings();
  const player = createSoundPlayer({ baseUrl: SOUND_FOLDER, levels: SOUND_LEVELS, enabled: startSettings.game_sound === true, volume: startSettings.game_volume });
  let isSoundUnlocked = false;
  // Loads the sounds inside a press or tap, once sound is on, so the browser lets them play.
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
  const soundToggle = createSoundToggle({ hasVolume: false });
  element.querySelector(".or-bar").append(soundToggle.element);
  const stopFollowingSettings = onSettingsChange(applySoundSettings);
  unlockSound();

  // ---- Reduced motion, followed live ----

  let isReduced = isMotionReduced();
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Re-reads the motion setting and tells the page and the scene.
  function onMotionChange() {
    isReduced = isMotionReduced();
    rootElement.classList.toggle("is-reduced", isReduced);
    if (scene !== null) {
      scene.setReducedMotion(isReduced);
    }
  }
  motionQuery.addEventListener("change", onMotionChange);
  const motionWatcher = new MutationObserver(onMotionChange);
  motionWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  rootElement.classList.toggle("is-reduced", isReduced);

  // ---- The scene (js/play/oracles-scene.js) ----

  // The scene once it is up, else null (the panel works without it).
  let scene = null;
  let isGone = false;
  const scenePromise = import("./oracles-scene.js")
    .then((sceneModule) => {
      warmDestinillionAssets(sceneModule.offlineFiles());
      return sceneModule.createOracleScene(stage, { reducedMotion: isReduced, onPick: shoot });
    })
    .then((createdScene) => {
      if (isGone) {
        createdScene.dispose();
        return null;
      }
      scene = createdScene;
      rootElement.classList.toggle("is-still-view", !scene.isWebGl());
      showStateInScene();
      return scene;
    })
    .catch((error) => {
      console.warn("[oracles] the ring could not load; the buttons still work", error);
      stage.classList.add("is-empty");
      return null;
    });

  // ---- State ----

  let hasStarted = false;
  let previewFlashes = [];
  let nextFlashIndex = 0;
  let previewAppearAt = 0;
  let secondPassNumber = 0;
  let lastAutoActionTime = 0;
  let previous = oracleStatus(session.state, session.elapsed());
  let previousLive = liveSpots(session.state);
  let flashTimers = [];
  let lastTimerText = "";

  // Writes the status line (the live region).
  function setStatus(text) {
    statusElement.textContent = text;
  }

  // Brings a scene that arrived late up to date with the game.
  function showStateInScene() {
    if (scene === null) {
      return;
    }
    const status = oracleStatus(session.state, session.elapsed());
    if (status.phase === "preview") {
      scene.setWave(spotsOfWave(previewSchedule(session.state).flashes));
    } else if (status.phase === "active") {
      const spots = liveSpots(session.state);
      scene.setWave(spots);
      scene.showActive(spots);
    } else {
      scene.setWave([]);
    }
  }

  // Shows one oracle's flash: the ring, the tone, the matching button and the name.
  function showFlash(spot) {
    if (scene !== null) {
      scene.flash(spot);
    }
    player.play(`oracle-${SPOTS[spot]}`);
    setStatus(SPOT_NAMES[spot]);
    const button = spotButtons[spot];
    button.classList.add("is-flash");
    const handle = window.setTimeout(() => {
      button.classList.remove("is-flash");
      flashTimers = flashTimers.filter((other) => {
        return other !== handle;
      });
    }, FLASH_MILLISECONDS);
    flashTimers.push(handle);
  }

  // Starts a wave's preview: the schedule is read once, then the loop plays it.
  function beginPreview() {
    const schedule = previewSchedule(session.state);
    previewFlashes = schedule.flashes;
    previewAppearAt = schedule.appearAt;
    nextFlashIndex = 0;
    secondPassNumber = 0;
    for (const flash of previewFlashes) {
      if (flash.pass > secondPassNumber) {
        secondPassNumber = flash.pass;
      }
    }
    if (scene !== null) {
      scene.setWave(spotsOfWave(previewFlashes));
    }
    setStatus("Watch and listen.");
    passElement.textContent = "";
  }

  // Plays the flashes that are due and updates the "first look / once more" line.
  function runPreview(time) {
    while (nextFlashIndex < previewFlashes.length && time >= previewFlashes[nextFlashIndex].at) {
      const flash = previewFlashes[nextFlashIndex];
      nextFlashIndex = nextFlashIndex + 1;
      if (time - flash.at > LATE_FLASH_MILLISECONDS) {
        continue;
      }
      if (flash.pass === secondPassNumber && secondPassNumber !== 0) {
        passElement.textContent = "Once more";
      } else {
        passElement.textContent = "First look";
      }
      showFlash(flash.spot);
    }
    if (nextFlashIndex >= previewFlashes.length && previewFlashes.length > 0) {
      passElement.textContent = "Get ready";
    }
  }

  // Looks at the last logged action (the one that just changed the state).
  function lastAction() {
    const lastEntry = session.log[session.log.length - 1];
    if (lastEntry === undefined || lastEntry[1] !== "a") {
      return null;
    }
    return lastEntry[2];
  }

  // Finds the spot that was shot to cause a change: the action's own spot.
  function shotSpot(action) {
    if (action !== null && action.k === "s") {
      return action.n;
    }
    return -1;
  }

  // Reacts to a state change: starts previews, shows shots, clears, fails
  // and the end. Compares the status before with the status now.
  function onChange() {
    const time = session.elapsed();
    const current = oracleStatus(session.state, time);
    const before = previous;
    const liveBefore = previousLive;
    const action = lastAction();
    previous = current;
    previousLive = liveSpots(session.state);

    if (current.phase === "preview" && before.phase !== "preview") {
      beginPreview();
    }
    if (current.phase === "active" && before.phase === "preview") {
      passElement.textContent = "";
      setStatus("They're here! Shoot them in the same order.");
      if (scene !== null) {
        scene.showActive(previousLive);
      }
    }
    if (before.phase === "active") {
      if (current.phase === "active" && current.hits > before.hits) {
        const spot = shotSpot(action);
        if (spot >= 0 && scene !== null) {
          scene.shatter(spot);
        }
        player.play("shatter");
        setStatus(`Nice. ${current.hits} of ${current.size}.`);
      } else if (current.phase !== "active") {
        reactToWaveEnd(before, current, liveBefore, action);
      }
    }
    paint(current, time);
    if (current.phase === "done" && before.phase !== "done") {
      showFinished(current);
    }
  }

  // The wave stopped being active: it was cleared, it failed or the player gave up.
  function reactToWaveEnd(before, current, liveBefore, action) {
    const isWon = current.phase === "done" && current.endReason === "won";
    const isCleared = current.wave > before.wave || isWon;
    if (isCleared) {
      let spot = shotSpot(action);
      if (spot < 0 && liveBefore.length === 1) {
        spot = liveBefore[0];
      }
      if (spot >= 0 && scene !== null) {
        scene.shatter(spot);
      }
      player.play("shatter");
      player.play("complete");
      if (scene !== null) {
        window.setTimeout(() => {
          if (!isGone && scene !== null) {
            scene.clear();
          }
        }, 300);
      }
      if (isWon) {
        setStatus(`All ${WAVE_SIZES.length} waves cleared. Well done!`);
      } else {
        setStatus(`Wave ${before.wave + 1} cleared. The next one is coming.`);
      }
      return;
    }
    const wasQuit = current.endReason === "quit";
    if (wasQuit) {
      setStatus("You gave up this run.");
      return;
    }
    const wasTooSlow = action !== null && action.k === "x";
    if (scene !== null) {
      scene.fail();
    }
    playFailSounds(before, wasTooSlow);
    if (isPractice) {
      if (wasTooSlow) {
        setStatus("Out of time. You're Marked for Negation. The same wave is coming back.");
      } else {
        setStatus("Wrong one. You're Marked for Negation. The same wave is coming back.");
      }
      return;
    }
    if (wasTooSlow) {
      setStatus("Out of time. That's the end of this run.");
    } else {
      setStatus("That wasn't the next one. That's the end of this run.");
    }
  }

  // Plays a sound a little later, unless the screen has gone by then.
  function playLater(name, delay) {
    const handle = window.setTimeout(() => {
      flashTimers = flashTimers.filter((other) => {
        return other !== handle;
      });
      if (!isGone) {
        player.play(name);
      }
    }, delay);
    flashTimers.push(handle);
  }

  // The sounds of a failed wave. In Practice you're just marked for Negation.
  // In Ranked a wrong shot marks you, the Ritual of Negation hits when the
  // wave's time would have run out (straight away when it just did), and then
  // the team wipes.
  function playFailSounds(before, wasTooSlow) {
    if (isPractice) {
      player.play("marked-for-negation");
      return;
    }
    let ritualDelay = 0;
    if (!wasTooSlow) {
      player.play("marked-for-negation");
      ritualDelay = RITUAL_AFTER_MARK_MILLISECONDS;
      if (before.windowEndsAt !== null) {
        ritualDelay = Math.max(ritualDelay, before.windowEndsAt - session.elapsed());
      }
    }
    if (ritualDelay === 0) {
      player.play("ritual-of-negation");
    } else {
      playLater("ritual-of-negation", ritualDelay);
    }
    playLater("team-wipe", ritualDelay + WIPE_AFTER_RITUAL_MILLISECONDS);
  }

  // Updates the bar, the pips, the spot buttons and the action buttons for the current status.
  function paint(status, time) {
    let waveNumber = status.wave + 1;
    if (waveNumber > WAVE_SIZES.length) {
      waveNumber = WAVE_SIZES.length;
    }
    waveElement.textContent = `Wave ${waveNumber} of ${WAVE_SIZES.length}`;
    for (let wave = 0; wave < pipElements.length; wave += 1) {
      pipElements[wave].classList.toggle("is-cleared", Boolean(session.state.cleared[wave]));
      pipElements[wave].classList.toggle("is-current", wave === status.wave && status.phase !== "done");
    }
    marksElement.textContent = String(status.marks);
    const liveNow = liveSpots(session.state);
    for (let index = 0; index < spotButtons.length; index += 1) {
      const isLive = status.phase === "active" && liveNow.includes(index);
      spotButtons[index].disabled = !isLive;
    }
    const isFirstIntro = status.phase === "intro" && !hasStarted;
    startButton.hidden = !isFirstIntro;
    if (giveUpButton !== null) {
      giveUpButton.hidden = !(hasStarted && status.phase !== "done");
    }
    scoreButton.hidden = status.phase !== "done";
    paintTimer(status, time);
  }

  // Updates the timer text and bar. Only writes when something changed.
  function paintTimer(status, time) {
    let text = "";
    let fraction = 0;
    if (status.phase === "active" && status.windowEndsAt !== null) {
      const remaining = Math.max(0, status.windowEndsAt - time);
      fraction = remaining / WINDOW_MILLISECONDS;
      if (showTimer) {
        text = `${Math.ceil(remaining / 1000)} s left`;
      } else {
        text = "Shoot them in order";
      }
    } else if (status.phase === "preview") {
      text = "Watch and listen";
    } else if (status.phase === "intro" && !hasStarted) {
      text = "Ready when you are";
    } else if (status.phase === "intro") {
      let secondsLeft = 0;
      if (status.waitEndsAt !== null) {
        secondsLeft = Math.max(0, Math.ceil((status.waitEndsAt - time) / 1000));
      }
      if (showTimer && secondsLeft > 0) {
        text = `Next try in ${secondsLeft} s`;
      } else {
        text = "Next wave coming";
      }
    } else {
      text = "Finished";
    }
    if (text !== lastTimerText) {
      lastTimerText = text;
      timerElement.textContent = text;
    }
    timerFill.style.transform = `scaleX(${fraction.toFixed(3)})`;
  }

  // The game is over: show the score button and move focus to it.
  function showFinished(status) {
    passElement.textContent = "";
    scoreButton.hidden = false;
    scoreButton.focus();
  }

  // ---- Acting ----

  // Asks autoAction whether something is due (a timeout, the oracles
  // appearing, the next wave) and acts it. Returns whether it acted.
  function runAutoAction() {
    if (session.over) {
      return false;
    }
    const time = session.elapsed();
    const action = autoAction(session.state, time);
    if (action === null || action === undefined) {
      return false;
    }
    return session.act(action);
  }

  // Shoots a spot (a press, a tap, a key). Anything that is not a live
  // oracle right now is simply not a move.
  function shoot(spot) {
    if (isGone || session.over) {
      return;
    }
    runAutoAction();
    if (session.over) {
      return;
    }
    const status = oracleStatus(session.state, session.elapsed());
    if (status.phase !== "active") {
      return;
    }
    unlockSound();
    session.act({ k: "s", n: spot, t: session.elapsed() });
  }

  // The Start button: the very first wave begins.
  function onStart() {
    unlockSound();
    hasStarted = true;
    session.act({ k: "go", t: session.elapsed() });
    statusElement.focus();
  }

  // The Give up button (practice only).
  function onGiveUp() {
    session.act({ k: "q", t: session.elapsed() });
  }

  // The keys 1 to 7 shoot the matching oracle.
  function onKeyDown(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) {
      return;
    }
    const target = event.target;
    if (target !== null && target.tagName !== undefined) {
      const tag = target.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") {
        return;
      }
    }
    if (event.key.length === 1 && event.key >= "1" && event.key <= String(SPOTS.length)) {
      event.preventDefault();
      shoot(Number(event.key) - 1);
    }
  }

  for (const button of spotButtons) {
    button.addEventListener("click", () => {
      shoot(Number(button.dataset.n));
    });
  }
  startButton.addEventListener("click", onStart);
  if (giveUpButton !== null) {
    giveUpButton.addEventListener("click", onGiveUp);
  }
  scoreButton.addEventListener("click", () => {
    done();
  });
  document.addEventListener("keydown", onKeyDown);

  const stopListeningToChange = session.on("change", onChange);
  const stopListeningToOver = session.on("over", () => {
    over();
  });

  // The clock: plays the preview on time, paints the timer and asks autoAction.
  const tickHandle = window.setInterval(() => {
    if (isGone || session.over) {
      return;
    }
    const time = session.elapsed();
    const status = oracleStatus(session.state, time);
    if (status.phase === "preview") {
      runPreview(time);
    }
    if (time - lastAutoActionTime >= AUTO_ACTION_MILLISECONDS) {
      lastAutoActionTime = time;
      runAutoAction();
    }
    paintTimer(oracleStatus(session.state, session.elapsed()), session.elapsed());
  }, TICK_MILLISECONDS);

  // The first picture.
  setStatus("Press Start when you're ready. Watch and listen to the oracles, then shoot them in the same order.");
  paint(previous, session.elapsed());
  // A game that was already going (it should not be) is brought up to date.
  if (previous.phase === "preview") {
    hasStarted = true;
    beginPreview();
  } else if (previous.phase !== "intro") {
    hasStarted = true;
  }

  return {
    destroy() {
      if (isGone) {
        return;
      }
      isGone = true;
      window.clearInterval(tickHandle);
      for (const handle of flashTimers) {
        window.clearTimeout(handle);
      }
      flashTimers = [];
      document.removeEventListener("keydown", onKeyDown);
      stopListeningToChange();
      stopListeningToOver();
      stopFollowingSettings();
      motionQuery.removeEventListener("change", onMotionChange);
      motionWatcher.disconnect();
      soundToggle.destroy();
      player.dispose();
      if (scene !== null) {
        scene.dispose();
        scene = null;
      }
      scenePromise.then((createdScene) => {
        if (createdScene !== null) {
          createdScene.dispose();
        }
      });
      element.innerHTML = "";
    },
  };
}
