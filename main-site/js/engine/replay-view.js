// The replay viewer, drawn into <section id="view-replay">. It takes the page
// over while open (the views that were showing are hidden and come back on
// Done). Controls: back a step, play or pause, forward a step, a scrub bar,
// speeds 0.5, 1, 2 and 4 (remembered), Done. Keys: Space, Left, Right, Esc.
//
// A game draws its own frames with definition.render(element, state, info); without one
// the viewer lists every step of the game and highlights the current one.

import { getSettings } from "../settings.js";
import { escapeHtml, formatMilliseconds, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { ReplayController, SPEEDS, describeFrame } from "./replay.js";
import { copySeed, readReplayLink, resolveReplayLink, shareReplay } from "./share.js";
import { navigate } from "../router.js";

const UNKNOWN_GAME = "This replay is for a game this version of the site doesn't have.";

let replayController = null;
let hiddenSections = [];
let removeKeyListener = null;
let isOpenedFromLink = false;

// The <section id="view-replay"> the viewer is drawn into. It is created on
// first use and added to the main area (or the page body).
function section() {
  let replayElement = document.getElementById("view-replay");
  if (!replayElement) {
    replayElement = document.createElement("section");
    replayElement.id = "view-replay";
    replayElement.hidden = true;
    let parent = document.getElementById("main");
    if (parent === null || parent === undefined) {
      parent = document.body;
    }
    parent.append(replayElement);
  }
  return replayElement;
}

// Shows the replay section and hides the views that were showing, remembering
// them so closeReplay can bring them back.
function takeOver(replayElement) {
  if (!hiddenSections.length) {
    hiddenSections = [...document.querySelectorAll("#main > section")].filter((candidate) => {
      return candidate !== replayElement && !candidate.hidden;
    });
    for (const hiddenSection of hiddenSections) {
      hiddenSection.hidden = true;
    }
  }
  replayElement.hidden = false;
  document.body.classList.add("replaying");
}

// Stops the current replay and its keyboard listener.
function teardown() {
  if (replayController) {
    replayController.destroy();
  }
  replayController = null;
  if (removeKeyListener) {
    removeKeyListener();
  }
  removeKeyListener = null;
}

// Closes the viewer and puts the page back as it was before it opened.
export function closeReplay() {
  const replayElement = section();
  teardown();
  replayElement.hidden = true;
  replayElement.innerHTML = "";
  document.body.classList.remove("replaying");
  const sectionsToRestore = hiddenSections;
  hiddenSections = [];
  for (const restoredSection of sectionsToRestore) {
    restoredSection.hidden = false;
  }
  if (isOpenedFromLink) {
    isOpenedFromLink = false;
    history.replaceState(null, "", location.pathname);
  }
  if (!sectionsToRestore.length) {
    navigate("/");
  }
  document.dispatchEvent(new CustomEvent("dct:replay-closed"));
}

// Shows a problem in place of the replay, with a Done button.
function message(replayElement, text) {
  teardown();
  takeOver(replayElement);
  replayElement.innerHTML = `<div class="replay-view">
    <section class="panel"><h2 class="panel-head">Replay</h2><div class="panel-body">
    <p class="replay-problem" role="alert">${escapeHtml(text)}</p>
    <div class="row"><button class="btn btn-primary" type="button" data-done><span data-icon="close"></span>Done</button></div></div></section></div>`;
  hydrateIcons(replayElement);
  replayElement.querySelector("[data-done]").addEventListener("click", closeReplay);
  replayElement.querySelector("[data-done]").focus();
}

// For a game with no drawing of its own: a list of every step, one per frame
// after the start. Undo steps are marked with the "is-undo" class.
function genericStage(stage, controller, definition) {
  const items = [];
  for (let frameIndex = 1; frameIndex < controller.frames.length; frameIndex += 1) {
    let itemClass = "";
    if (controller.frames[frameIndex].kind === "u") {
      itemClass = "is-undo";
    }
    const description = escapeHtml(describeFrame(definition, controller.frames, frameIndex));
    items.push(`<li data-i="${frameIndex}" class="${itemClass}">${description}</li>`);
  }
  stage.innerHTML = `<p class="replay-turn muted"></p><ol class="replay-steplist">${items.join("")}</ol>`;
}

// Updates the generic step list: the turn heading, which steps are done, and
// which one is the current step.
function paintGeneric(stage, controller) {
  const turnNumber = Math.min(controller.turnCount, controller.frame.turn + 1);
  stage.querySelector(".replay-turn").textContent = `Turn ${turnNumber} of ${controller.turnCount}`;
  stage.querySelectorAll("li").forEach((listItem) => {
    const frameIndex = Number(listItem.dataset.i);
    listItem.classList.toggle("is-done", frameIndex <= controller.index);
    if (frameIndex === controller.index) {
      listItem.setAttribute("aria-current", "step");
      listItem.scrollIntoView({ block: "nearest" });
    } else {
      listItem.removeAttribute("aria-current");
    }
  });
}

// Shows a replay. game is a game id; log is the raw log array. meta may carry
// { title, score, name } for the heading. Builds the whole viewer, wires the
// buttons, scrub bar and keys, and starts playing if the setting asks for it.
export function openReplay({ game, seed, context = {}, log, meta = {} }) {
  const replayElement = section();
  const definition = getGame(game);
  if (!definition) {
    return message(replayElement, UNKNOWN_GAME);
  }

  let controller;
  try {
    controller = new ReplayController({ definition, seed, context, log });
  } catch {
    return message(replayElement, "We couldn't read that replay. It might be from an older version of the game.");
  }
  teardown();
  replayController = controller;
  takeOver(replayElement);

  let seedText = seed;
  if (typeof seed !== "string") {
    seedText = seed.text;
  }
  // "1,234 points", or for a game that names its score (definition.scoreLabel,
  // such as Destinillion's "Distance") "Flew 3,550 million km".
  let scoreText = null;
  if (meta.score !== null && meta.score !== undefined) {
    scoreText = `${Number(meta.score).toLocaleString()} points`;
    if (definition.scoreLabel === "Distance") {
      scoreText = `Flew ${Number(meta.score).toLocaleString()} ${definition.scoreUnit}`;
    }
  }
  // "Augy, 1,234 points", or "Augy flew 3,550" for a game that names its
  // score ("Flew 3,550" alone when there is no name).
  let subtitle = [meta.name, scoreText].filter(Boolean).join(", ");
  if (definition.scoreLabel === "Distance" && meta.name && scoreText !== null) {
    subtitle = `${meta.name} flew ${Number(meta.score).toLocaleString()} ${definition.scoreUnit}`;
  }
  let subtitleSeparator = "";
  if (subtitle) {
    subtitleSeparator = ", ";
  }
  let replayTitle = meta.title;
  if (replayTitle === null || replayTitle === undefined) {
    replayTitle = definition.title;
  }
  const speedButtonsHtml = SPEEDS.map((speedOption) => {
    return `<button class="mode-btn" type="button" role="radio" data-speed="${speedOption}">${speedOption}x</button>`;
  }).join("");
  replayElement.innerHTML = `
    <div class="replay-view">
      <header class="replay-top">
        <div class="page-head"><div><p class="section-label">Replay</p><h1 class="page-title">Replay</h1></div></div>
        <p class="page-sub replay-title">${escapeHtml(replayTitle)}</p>
        <p class="muted replay-sub">${escapeHtml(subtitle)}${subtitleSeparator}seed <span class="replay-seed">${escapeHtml(seedText)}</span></p>
        <div class="row replay-actions">
          <button class="btn btn-quiet small" type="button" data-copy-seed><span data-icon="seed"></span>Copy seed</button>
          <button class="btn btn-quiet small" type="button" data-share><span data-icon="share"></span>Share replay</button>
        </div>
      </header>
      <div class="panel replay-stage" id="replayStage"></div>
      <section class="replay-bar panel" aria-label="Replay controls">
        <div class="replay-head">
          <p class="replay-caption" id="replayCaption" aria-live="polite"></p>
          <span class="replay-time" id="replayTime"></span>
        </div>
        <div class="replay-track">
          <div class="replay-marks" id="replayMarks" aria-hidden="true"><span class="replay-played" id="replayPlayed"></span></div>
          <input class="replay-seek" id="replaySeek" type="range" min="0" max="${controller.steps}" step="1" value="0" aria-label="Replay position">
        </div>
        <div class="replay-controls">
          <div class="segmented replay-speed" id="replaySpeed" role="radiogroup" aria-label="Replay speed">
            ${speedButtonsHtml}
          </div>
          <div class="replay-steps">
            <button class="btn btn-quiet replay-btn" id="replayBack" type="button" aria-label="Back a step" aria-keyshortcuts="ArrowLeft"><span data-icon="stepBack"></span></button>
            <button class="btn btn-primary replay-btn" id="replayPlay" type="button" aria-keyshortcuts="Space"></button>
            <button class="btn btn-quiet replay-btn" id="replayForward" type="button" aria-label="Forward a step" aria-keyshortcuts="ArrowRight"><span data-icon="stepForward"></span></button>
          </div>
          <button class="btn btn-quiet replay-close" id="replayClose" type="button" aria-keyshortcuts="Escape"><span data-icon="close"></span>Done</button>
        </div>
        <p class="replay-keys muted">Press <kbd>Space</kbd> to play or pause, <kbd>Left</kbd> and <kbd>Right</kbd> to step, and <kbd>Esc</kbd> to close.</p>
      </section>
    </div>`;
  hydrateIcons(replayElement);

  const stage = replayElement.querySelector("#replayStage");
  const isGeneric = typeof definition.render !== "function";
  if (isGeneric) {
    genericStage(stage, controller, definition);
  }

  // A tick on the scrub bar for every undo.
  const marks = replayElement.querySelector("#replayMarks");
  for (let frameIndex = 0; frameIndex < controller.frames.length; frameIndex += 1) {
    const frame = controller.frames[frameIndex];
    if (frame.kind !== "u" || !controller.steps) {
      continue;
    }
    const tick = document.createElement("span");
    tick.className = "replay-tick";
    const tickPercent = (frameIndex / controller.steps) * 100;
    tick.style.left = `${tickPercent}%`;
    marks.append(tick);
  }

  const seekBar = replayElement.querySelector("#replaySeek");
  const playButton = replayElement.querySelector("#replayPlay");

  // Shows a pause icon while playing and a play icon otherwise.
  const paintPlay = () => {
    let iconName = "play";
    let playLabel = "Play replay";
    if (controller.playing) {
      iconName = "pause";
      playLabel = "Pause replay";
    }
    playButton.innerHTML = `<span data-icon="${iconName}"></span>`;
    playButton.setAttribute("aria-label", playLabel);
    hydrateIcons(playButton);
  };
  // Marks the speed button that is in use.
  const paintSpeed = () => {
    replayElement.querySelectorAll("[data-speed]").forEach((speedButton) => {
      const isCurrentSpeed = Number(speedButton.dataset.speed) === controller.speed;
      speedButton.classList.toggle("active", isCurrentSpeed);
      speedButton.setAttribute("aria-checked", String(isCurrentSpeed));
    });
  };
  // Redraws everything that depends on the current frame: the scrub bar, the
  // caption, the clock, the buttons and the game's own picture.
  const paintFrame = () => {
    seekBar.value = String(controller.index);
    let playedWidth = "0";
    if (controller.steps) {
      playedWidth = `${(controller.index / controller.steps) * 100}%`;
    }
    replayElement.querySelector("#replayPlayed").style.width = playedWidth;
    replayElement.querySelector("#replayCaption").textContent = `Step ${controller.index} of ${controller.steps}. ${controller.caption()}`;
    replayElement.querySelector("#replayTime").textContent = `${formatMilliseconds(controller.frame.time)} / ${formatMilliseconds(controller.endTime)}`;
    replayElement.querySelector("#replayBack").disabled = controller.index === 0;
    replayElement.querySelector("#replayForward").disabled = controller.index === controller.steps;
    if (isGeneric) {
      paintGeneric(stage, controller);
    } else {
      definition.render(stage, controller.frame.state, { replay: true, index: controller.index, steps: controller.steps, entry: controller.frame.entry });
    }
  };

  controller.on((type) => {
    if (type === "frame") {
      paintFrame();
    } else if (type === "play") {
      paintPlay();
    } else if (type === "speed") {
      paintSpeed();
    }
  });

  seekBar.addEventListener("input", () => {
    controller.seek(Number(seekBar.value));
  });
  replayElement.querySelector("#replayBack").addEventListener("click", () => {
    controller.step(-1);
  });
  replayElement.querySelector("#replayForward").addEventListener("click", () => {
    controller.step(1);
  });
  playButton.addEventListener("click", () => {
    controller.toggle();
  });
  replayElement.querySelector("#replaySpeed").addEventListener("click", (event) => {
    const speedButton = event.target.closest("[data-speed]");
    if (speedButton) {
      controller.setSpeed(Number(speedButton.dataset.speed));
    }
  });
  replayElement.querySelector("#replayClose").addEventListener("click", closeReplay);
  replayElement.querySelector("[data-copy-seed]").addEventListener("click", () => {
    copySeed(seedText);
  });
  replayElement.querySelector("[data-share]").addEventListener("click", () => {
    shareReplay({ game, seed: seedText, context, log, title: definition.title });
  });

  // Keyboard shortcuts: Esc closes, Space plays or pauses, Left and Right step.
  const onKey = (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target;
    const isTyping = target instanceof HTMLElement && (target.matches("input:not([type=range]), textarea, select") || target.isContentEditable);
    if (isTyping) {
      return;
    }
    if (event.key === "Escape") {
      // A modal on top takes Esc first.
      if (document.querySelector(".modal-backdrop:not(.hidden)")) {
        return;
      }
      event.preventDefault();
      closeReplay();
    } else if (event.key === " " || event.code === "Space") {
      // On a focused button Space already clicks it.
      if (target instanceof HTMLElement && target.matches("button, a, [role=radio]")) {
        return;
      }
      event.preventDefault();
      controller.toggle();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (target instanceof HTMLInputElement && target.type === "range") {
        return;
      }
      event.preventDefault();
      if (event.key === "ArrowLeft") {
        controller.step(-1);
      } else {
        controller.step(1);
      }
    }
  };
  document.addEventListener("keydown", onKey);
  removeKeyListener = () => {
    document.removeEventListener("keydown", onKey);
  };

  paintSpeed();
  paintPlay();
  paintFrame();
  playButton.focus({ preventScroll: true });
  if (getSettings().auto_replay) {
    controller.play();
  }
}

// Opens what readReplayLink found in the address. Also usable with a plain
// URLSearchParams: it is read first. Returns whether a replay was opened.
export async function openReplayLink(link) {
  let found = link;
  if (link instanceof URLSearchParams) {
    found = readReplayLink(link);
  }
  if (!found) {
    return false;
  }
  isOpenedFromLink = true;
  const replayElement = section();
  takeOver(replayElement);
  replayElement.innerHTML = `<div class="replay-view"><div class="card glass"><p class="muted"><span class="spinner"></span> Loading the replay</p></div></div>`;
  const data = await resolveReplayLink(found);
  if (data.error) {
    message(replayElement, data.error);
    return false;
  }
  if (!getGame(data.game)) {
    message(replayElement, UNKNOWN_GAME);
    return false;
  }
  openReplay(data);
  return true;
}
