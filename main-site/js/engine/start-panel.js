// A reusable "start a game" panel, so every game starts the same way: a Play
// button, and an optional field to paste a seed. A pasted seed makes the game
// playable and replayable but never ranked, and the panel says so before the
// player commits.
//
//   const panel = mountStartPanel(el, { game: "location-finder", onStart: (run) => ... });
//   panel.destroy();
//
// onStart gets the run from startGame (see client.js): its session is ready
// and its clock is running.

import { errorText } from "../api.js";
import { escapeHtml, hydrateIcons } from "../ui.js";
import { getGame } from "../games/index.js";
import { startGame } from "./client.js";
import { readSeedInput } from "./share.js";

let counter = 0;

export function mountStartPanel(el, { game, onStart, label = "Play" }) {
  const def = getGame(game);
  const id = `startSeed${++counter}`;
  el.innerHTML = `
    <section class="start-panel panel">
      <h2 class="panel-head">${escapeHtml(def?.title ?? "Game")}</h2>
      <div class="panel-body">
      <div class="row">
        <button class="btn btn-primary" type="button" data-play><span data-icon="play"></span>${escapeHtml(label)}</button>
        <button class="btn btn-quiet" type="button" data-seed-toggle aria-expanded="false" aria-controls="${id}Box">
          <span data-icon="seed"></span>Paste a seed<span data-icon="chevronDown" class="start-chevron"></span>
        </button>
      </div>
      <div class="start-seed stack" id="${id}Box" hidden>
        <label class="field-label" for="${id}">Seed</label>
        <input class="field" id="${id}" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${escapeHtml(def?.code ?? "AB")}-XXXX-XXXX" aria-describedby="${id}Note">
        <p class="muted start-note" id="${id}Note">Games played from a pasted seed are not ranked. You can still play them and watch their replays.</p>
      </div>
      <p class="start-error" role="alert" hidden></p>
      </div>
    </section>`;
  hydrateIcons(el);

  const play = el.querySelector("[data-play]");
  const toggle = el.querySelector("[data-seed-toggle]");
  const box = el.querySelector(".start-seed");
  const input = el.querySelector("input");
  const error = el.querySelector(".start-error");

  const fail = (text) => {
    error.textContent = text;
    error.hidden = !text;
  };

  toggle.addEventListener("click", () => {
    const open = box.hidden;
    box.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    el.querySelector(".start-chevron").classList.toggle("is-open", open);
    if (open) input.focus();
    else input.value = "";
    fail("");
  });

  async function go() {
    fail("");
    let seed;
    if (!box.hidden && input.value.trim()) {
      const read = readSeedInput(input.value, def);
      if (!read.ok) return fail(read.message);
      seed = read.seed.text;
    }
    play.disabled = true;
    try {
      const run = await startGame(game, seed);
      await onStart(run);
    } catch (err) {
      fail(errorText(err));
    } finally {
      play.disabled = false;
    }
  }

  play.addEventListener("click", go);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      go();
    }
  });

  return {
    destroy() {
      el.innerHTML = "";
    },
  };
}
