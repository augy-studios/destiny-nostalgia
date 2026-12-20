// A game's page, /games/<id>: how to play and the start panel, then the game,
// then the score. Every game goes through here; what a game looks like
// while it is played comes from its own play module, js/play/<id>.js:
//
//   export function rulesHtml(def) -> HTML text for "How to play"
//   export function play(el, run, { over, done }) -> { destroy }
//       draws the game into el and runs it. Calls over() the moment the
//       session is over (the score is sent then, so the server's clock
//       stops), and done() when the player asks for the score.
//   export function summaryHtml(run) -> HTML text, optional: the game's own
//       look back over the finished game, shown above the score's working.

import { getSettings, openSettings } from "../settings.js";
import { errorText } from "../api.js";
import { escapeHtml, formatMs, hydrateIcons, toast } from "../ui.js";
import { finishGame, submitScore } from "../engine/client.js";
import { mountStartPanel } from "../engine/start-panel.js";
import { openReplay } from "../engine/replay-view.js";
import { copySeed, shareReplay } from "../engine/share.js";

const PLAY_MODULES = {
  "flavour-text": () => import("./flavour-text.js"),
};

export const hasPlayPage = (id) => Object.hasOwn(PLAY_MODULES, id);

const times = (permille) => `×${(permille / 1000).toFixed(2)}`;

export async function mountPlay(el, def) {
  const ui = await PLAY_MODULES[def.id]();
  let current = null; // what is on the page: { destroy }
  let alive = true;

  const clear = () => {
    current?.destroy?.();
    current = null;
  };

  function intro(note) {
    clear();
    el.innerHTML = `
      <div class="play stack">
        <header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(def.title)}</h1></div></header>
        ${def.blurb ? `<p class="page-sub">${escapeHtml(def.blurb)}</p>` : ""}
        ${note ? `<div class="banner warn"><span class="banner-icon" data-icon="info"></span><span>${escapeHtml(note)}</span></div>` : ""}
        <div class="play-intro">
          <section class="panel play-rules"><h2 class="panel-head">How to play</h2><div class="panel-body">${ui.rulesHtml(def)}</div></section>
          <div class="play-start"></div>
        </div>
      </div>`;
    hydrateIcons(el);
    const panel = mountStartPanel(el.querySelector(".play-start"), { game: def.id, onStart: start });
    current = { destroy: () => panel.destroy() };
  }

  async function start(run) {
    clear();
    if (!alive) return;
    el.innerHTML = `<div class="play play-live">${run.note ? `<div class="banner warn"><span class="banner-icon" data-icon="info"></span><span>${escapeHtml(run.note)}</span></div>` : ""}<div class="play-stage"></div></div>`;
    hydrateIcons(el);
    let finishing = null;
    const game = ui.play(el.querySelector(".play-stage"), run, {
      over: () => {
        finishing ??= finishGame(run, { autoSubmit: getSettings().auto_submit });
      },
      done: async () => {
        finishing ??= finishGame(run, { autoSubmit: getSettings().auto_submit });
        const result = await finishing;
        if (alive) results(run, result);
      },
    });
    current = game;
  }

  function results(run, result) {
    clear();
    const b = result.breakdown;
    const ranked = result.ranked && !run.custom;
    const status = result.submitted
      ? `<span class="badge ok">On the leaderboard</span>`
      : ranked
        ? `<span class="badge ok">Ranked</span>`
        : `<span class="badge">Not ranked</span>`;
    const rows = (b?.turns ?? [])
      .map(
        (t) => `<tr><td>${t.turn}</td><td class="num">${t.base}</td><td class="num">${t.ms == null ? "" : formatMs(t.ms)}</td><td class="num">${times(t.speed)}</td><td class="num">${times(t.progress)}</td><td class="num"><strong>${t.points.toLocaleString()}</strong></td></tr>`,
      )
      .join("");
    el.innerHTML = `
      <div class="play stack">
        <header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(def.title)}</h1></div></header>
        <section class="panel play-score">
          <h2 class="panel-head">Your score ${status}</h2>
          <div class="panel-body">
            <p class="play-total"><strong>${Number(result.score).toLocaleString()}</strong> points</p>
            ${result.note ? `<p class="muted">${escapeHtml(result.note)}</p>` : ""}
            ${result.submitError ? `<p class="start-error">${escapeHtml(result.submitError)}</p>` : ""}
            <div class="row play-actions">
              ${ranked && !result.submitted ? `<button class="btn btn-primary" type="button" data-submit><span data-icon="trophy"></span>Add to the leaderboard</button>` : ""}
              ${result.submitted ? `<a class="btn btn-outline" href="/boards"><span data-icon="trophy"></span><span>See the leaderboard</span></a>` : ""}
              <button class="btn ${ranked && !result.submitted ? "btn-quiet" : "btn-primary"}" type="button" data-again><span data-icon="refresh"></span>Play again</button>
              <button class="btn btn-quiet" type="button" data-replay><span data-icon="replay"></span>Watch the replay</button>
              <button class="btn btn-quiet" type="button" data-share><span data-icon="share"></span>Share the replay</button>
              <button class="btn btn-quiet" type="button" data-seed><span data-icon="seed"></span>Copy seed</button>
            </div>
            <p class="play-submit-msg muted" role="status"></p>
          </div>
        </section>
        ${typeof ui.summaryHtml === "function" ? ui.summaryHtml(run) : ""}
        ${b ? `
        <section class="panel play-working">
          <h2 class="panel-head">How it adds up</h2>
          <div class="panel-body">
            <div class="table-wrap"><table class="data-table play-table">
              <thead><tr><th>Line</th><th class="num">Base</th><th class="num">Time</th><th class="num">Speed</th><th class="num">Progress</th><th class="num">Points</th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>
            <p class="muted">${b.sum.toLocaleString()} points, ${times(b.length)} for ${b.turnCount} lines, ${times(b.pace)} for your pace${b.durationMs != null ? ` (${formatMs(b.turns.reduce((a, t) => a + (t.ms ?? 0), 0))} thinking)` : ""}: <strong>${Number(b.score).toLocaleString()}</strong>.</p>
          </div>
        </section>` : ""}
      </div>`;
    hydrateIcons(el);

    const msg = el.querySelector(".play-submit-msg");
    el.querySelector("[data-submit]")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      if (!getSettings().name) {
        msg.textContent = "Save a name in the settings first, then add your score.";
        openSettings();
        return;
      }
      btn.disabled = true;
      try {
        await submitScore(run);
        msg.textContent = `Added under ${getSettings().name}.`;
        btn.remove();
        toast("Your score is on the leaderboard.", { kind: "ok" });
      } catch (err) {
        msg.textContent = errorText(err);
        btn.disabled = false;
      }
    });
    el.querySelector("[data-again]").addEventListener("click", () => intro());
    const replay = { game: def.id, seed: run.seed.text, context: run.context, log: result.log };
    el.querySelector("[data-replay]").addEventListener("click", () =>
      openReplay({ ...replay, meta: { title: def.title, score: result.score, name: getSettings().name } }),
    );
    el.querySelector("[data-share]").addEventListener("click", () => shareReplay({ ...replay, title: def.title }));
    el.querySelector("[data-seed]").addEventListener("click", () => copySeed(run.seed));
    el.querySelector(".play-total").scrollIntoView({ block: "nearest" });
  }

  intro();
  return {
    destroy() {
      alive = false;
      clear();
      el.innerHTML = "";
    },
  };
}
