// The replay viewer, drawn into <section id="view-replay">. It takes the page
// over while open (the views that were showing are hidden and come back on
// Done). Controls: back a step, play or pause, forward a step, a scrub bar,
// speeds 0.5, 1, 2 and 4 (remembered), Done. Keys: Space, Left, Right, Esc.
//
// A game draws its own frames with def.render(el, state, info); without one
// the viewer lists every step of the game and highlights the current one.

import { getSettings } from "../settings.js";
import { escapeHtml, formatMs, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { ReplayController, SPEEDS, describeFrame } from "./replay.js";
import { copySeed, readReplayLink, resolveReplayLink, shareReplay } from "./share.js";
import { navigate } from "../router.js";

const UNKNOWN_GAME = "This replay is for a game this version does not have.";

let ctl = null;
let hidden = [];
let offKeys = null;
let fromLink = false;

function section() {
  let el = document.getElementById("view-replay");
  if (!el) {
    el = document.createElement("section");
    el.id = "view-replay";
    el.hidden = true;
    (document.getElementById("main") ?? document.body).append(el);
  }
  return el;
}

function takeOver(el) {
  if (!hidden.length) {
    hidden = [...document.querySelectorAll("#main > section")].filter((s) => s !== el && !s.hidden);
    hidden.forEach((s) => (s.hidden = true));
  }
  el.hidden = false;
  document.body.classList.add("replaying");
}

function teardown() {
  ctl?.destroy();
  ctl = null;
  offKeys?.();
  offKeys = null;
}

export function closeReplay() {
  const el = section();
  teardown();
  el.hidden = true;
  el.innerHTML = "";
  document.body.classList.remove("replaying");
  const back = hidden;
  hidden = [];
  back.forEach((s) => (s.hidden = false));
  if (fromLink) {
    fromLink = false;
    history.replaceState(null, "", location.pathname);
  }
  if (!back.length) navigate("/");
  document.dispatchEvent(new CustomEvent("dct:replay-closed"));
}

function message(el, text) {
  teardown();
  takeOver(el);
  el.innerHTML = `<div class="replay-view">
    <section class="panel"><h2 class="panel-head">Replay</h2><div class="panel-body">
    <p class="replay-problem" role="alert">${escapeHtml(text)}</p>
    <div class="row"><button class="btn btn-primary" type="button" data-done><span data-icon="close"></span>Done</button></div></div></section></div>`;
  hydrateIcons(el);
  el.querySelector("[data-done]").addEventListener("click", closeReplay);
  el.querySelector("[data-done]").focus();
}

function genericStage(stage, c, def) {
  const items = c.frames
    .map((f, i) => ({ f, i }))
    .slice(1)
    .map(({ i }) => `<li data-i="${i}" class="${c.frames[i].kind === "u" ? "is-undo" : ""}">${escapeHtml(describeFrame(def, c.frames, i))}</li>`);
  stage.innerHTML = `<p class="replay-turn muted"></p><ol class="replay-steplist">${items.join("")}</ol>`;
}

function paintGeneric(stage, c) {
  stage.querySelector(".replay-turn").textContent = `Turn ${Math.min(c.turnCount, c.frame.turn + 1)} of ${c.turnCount}`;
  stage.querySelectorAll("li").forEach((li) => {
    const i = Number(li.dataset.i);
    li.classList.toggle("is-done", i <= c.index);
    if (i === c.index) {
      li.setAttribute("aria-current", "step");
      li.scrollIntoView({ block: "nearest" });
    } else li.removeAttribute("aria-current");
  });
}

// Shows a replay. game is a game id; log is the raw log array. meta may carry
// { title, score, name } for the heading.
export function openReplay({ game, seed, context = {}, log, meta = {} }) {
  const el = section();
  const def = getGame(game);
  if (!def) return message(el, UNKNOWN_GAME);

  let c;
  try {
    c = new ReplayController({ def, seed, context, log });
  } catch {
    return message(el, "That replay could not be read. It may be from an older version of the game.");
  }
  teardown();
  ctl = c;
  takeOver(el);

  const seedText = typeof seed === "string" ? seed : seed.text;
  const sub = [meta.name, meta.score != null ? `${Number(meta.score).toLocaleString()} points` : null].filter(Boolean).join(", ");
  el.innerHTML = `
    <div class="replay-view">
      <header class="replay-top">
        <div class="page-head"><div><p class="section-label">Replay</p><h1 class="page-title">Replay</h1></div></div>
        <p class="page-sub replay-title">${escapeHtml(meta.title ?? def.title)}</p>
        <p class="muted replay-sub">${escapeHtml(sub)}${sub ? ", " : ""}seed <span class="replay-seed">${escapeHtml(seedText)}</span></p>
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
          <input class="replay-seek" id="replaySeek" type="range" min="0" max="${c.steps}" step="1" value="0" aria-label="Replay position">
        </div>
        <div class="replay-controls">
          <div class="segmented replay-speed" id="replaySpeed" role="radiogroup" aria-label="Replay speed">
            ${SPEEDS.map((s) => `<button class="mode-btn" type="button" role="radio" data-speed="${s}">${s}x</button>`).join("")}
          </div>
          <div class="replay-steps">
            <button class="btn btn-quiet replay-btn" id="replayBack" type="button" aria-label="Back a step" aria-keyshortcuts="ArrowLeft"><span data-icon="stepBack"></span></button>
            <button class="btn btn-primary replay-btn" id="replayPlay" type="button" aria-keyshortcuts="Space"></button>
            <button class="btn btn-quiet replay-btn" id="replayForward" type="button" aria-label="Forward a step" aria-keyshortcuts="ArrowRight"><span data-icon="stepForward"></span></button>
          </div>
          <button class="btn btn-quiet replay-close" id="replayClose" type="button" aria-keyshortcuts="Escape"><span data-icon="close"></span>Done</button>
        </div>
        <p class="replay-keys muted"><kbd>Space</kbd> play or pause, <kbd>Left</kbd> <kbd>Right</kbd> step, <kbd>Esc</kbd> done.</p>
      </section>
    </div>`;
  hydrateIcons(el);

  const stage = el.querySelector("#replayStage");
  const generic = typeof def.render !== "function";
  if (generic) genericStage(stage, c, def);

  // A tick on the scrub bar for every undo.
  const marks = el.querySelector("#replayMarks");
  c.frames.forEach((f, i) => {
    if (f.kind !== "u" || !c.steps) return;
    const tick = document.createElement("span");
    tick.className = "replay-tick";
    tick.style.left = `${(i / c.steps) * 100}%`;
    marks.append(tick);
  });

  const seek = el.querySelector("#replaySeek");
  const playBtn = el.querySelector("#replayPlay");

  const paintPlay = () => {
    playBtn.innerHTML = `<span data-icon="${c.playing ? "pause" : "play"}"></span>`;
    playBtn.setAttribute("aria-label", c.playing ? "Pause replay" : "Play replay");
    hydrateIcons(playBtn);
  };
  const paintSpeed = () => {
    el.querySelectorAll("[data-speed]").forEach((b) => {
      const on = Number(b.dataset.speed) === c.speed;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", String(on));
    });
  };
  const paintFrame = () => {
    seek.value = String(c.index);
    el.querySelector("#replayPlayed").style.width = c.steps ? `${(c.index / c.steps) * 100}%` : "0";
    el.querySelector("#replayCaption").textContent = `Step ${c.index} of ${c.steps}. ${c.caption()}`;
    el.querySelector("#replayTime").textContent = `${formatMs(c.frame.t)} / ${formatMs(c.endT)}`;
    el.querySelector("#replayBack").disabled = c.index === 0;
    el.querySelector("#replayForward").disabled = c.index === c.steps;
    if (generic) paintGeneric(stage, c);
    else def.render(stage, c.frame.state, { replay: true, index: c.index, steps: c.steps, entry: c.frame.entry });
  };

  c.on((type) => {
    if (type === "frame") paintFrame();
    else if (type === "play") paintPlay();
    else if (type === "speed") paintSpeed();
  });

  seek.addEventListener("input", () => c.seek(Number(seek.value)));
  el.querySelector("#replayBack").addEventListener("click", () => c.step(-1));
  el.querySelector("#replayForward").addEventListener("click", () => c.step(1));
  playBtn.addEventListener("click", () => c.toggle());
  el.querySelector("#replaySpeed").addEventListener("click", (e) => {
    const b = e.target.closest("[data-speed]");
    if (b) c.setSpeed(Number(b.dataset.speed));
  });
  el.querySelector("#replayClose").addEventListener("click", closeReplay);
  el.querySelector("[data-copy-seed]").addEventListener("click", () => copySeed(seedText));
  el.querySelector("[data-share]").addEventListener("click", () => shareReplay({ game, seed: seedText, context, log, title: def.title }));

  const onKey = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const typing = t instanceof HTMLElement && (t.matches("input:not([type=range]), textarea, select") || t.isContentEditable);
    if (typing) return;
    if (e.key === "Escape") {
      // A modal on top takes Esc first.
      if (document.querySelector(".modal-backdrop:not(.hidden)")) return;
      e.preventDefault();
      closeReplay();
    } else if (e.key === " " || e.code === "Space") {
      // On a focused button Space already clicks it.
      if (t instanceof HTMLElement && t.matches("button, a, [role=radio]")) return;
      e.preventDefault();
      c.toggle();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (t instanceof HTMLInputElement && t.type === "range") return;
      e.preventDefault();
      c.step(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  document.addEventListener("keydown", onKey);
  offKeys = () => document.removeEventListener("keydown", onKey);

  paintSpeed();
  paintPlay();
  paintFrame();
  playBtn.focus({ preventScroll: true });
  if (getSettings().auto_replay) c.play();
}

// Opens what readReplayLink found in the address. Also usable with a plain
// URLSearchParams: it is read first.
export async function openReplayLink(link) {
  const found = link instanceof URLSearchParams ? readReplayLink(link) : link;
  if (!found) return false;
  fromLink = true;
  const el = section();
  takeOver(el);
  el.innerHTML = `<div class="replay-view"><div class="card glass"><p class="muted"><span class="spinner"></span> Loading the replay</p></div></div>`;
  const data = await resolveReplayLink(found);
  if (data.error) {
    message(el, data.error);
    return false;
  }
  if (!getGame(data.game)) {
    message(el, UNKNOWN_GAME);
    return false;
  }
  openReplay(data);
  return true;
}
