// A game's page, /games/<id>: how to play and the start panel, then the game,
// then the score. Party games (js/play/party-play.js) use the same game and
// score screens, inside the party view, with the party's standings. Every
// game goes through here; what a game looks like while it is played comes
// from its own play module, js/play/<id>.js:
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
import { GameSession } from "../engine/session.js";
import { parseSeed } from "../engine/seed.js";
import { turnsDone } from "../engine/rules.js";
import { mountStartPanel } from "../engine/start-panel.js";
import { openReplay } from "../engine/replay-view.js";
import { copySeed, shareReplay } from "../engine/share.js";

const PLAY_MODULES = {
  "flavour-text": () => import("./flavour-text.js"),
  "close-up": () => import("./close-up.js"),
};

export const hasPlayPage = (id) => Object.hasOwn(PLAY_MODULES, id);

// What a game calls one turn: def.turnName ("picture"), else "line".
export function turnWord(def, capital = false, count = 1) {
  const word = `${def?.turnName ?? "line"}${count === 1 ? "" : "s"}`;
  return capital ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

const times = (permille) => `×${(permille / 1000).toFixed(2)}`;

const banner = (text, kind = "warn") =>
  text ? `<div class="banner ${kind}"><span class="banner-icon" data-icon="info"></span><span>${escapeHtml(text)}</span></div>` : "";

// Runs a game in el until the player asks for the score, then shows it.
// Returns { destroy }. onOver(result) hears the finished game's result.
function playRun(el, ui, run, { top = "", bottom = "", onOver, onResults }) {
  el.innerHTML = `<div class="play play-live">${top}${banner(run.note)}<div class="play-stage"></div>${bottom}</div>`;
  hydrateIcons(el);
  let finishing = null;
  const finish = () => {
    if (!finishing) {
      finishing = finishGame(run, { autoSubmit: !run.party && getSettings().auto_submit });
      finishing.then((result) => onOver?.(result), () => {});
    }
    return finishing;
  };
  const game = ui.play(el.querySelector(".play-stage"), run, {
    over: () => void finish(),
    done: async () => onResults(await finish()),
  });
  return game;
}

// The score page. party: { standingsHtml, onLobby } in place of the
// leaderboard and Play again.
function showResults(el, def, ui, run, result, { onAgain, party = null }) {
  const b = result.breakdown;
  const ranked = result.ranked && !run.custom;
  const status = party
    ? `<span class="badge">Party game, not ranked</span>`
    : result.submitted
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
      ${party ? "" : `<header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(def.title)}</h1></div></header>`}
      <section class="panel play-score">
        <h2 class="panel-head">Your score ${status}</h2>
        <div class="panel-body">
          <p class="play-total"><strong>${Number(result.score).toLocaleString()}</strong> points</p>
          ${!party && result.note ? `<p class="muted">${escapeHtml(result.note)}</p>` : ""}
          ${result.submitError ? `<p class="start-error">${escapeHtml(result.submitError)}</p>` : ""}
          <div class="row play-actions">
            ${party ? `<button class="btn btn-primary" type="button" data-lobby><span data-icon="users"></span>Back to the lobby</button>` : ""}
            ${!party && ranked && !result.submitted ? `<button class="btn btn-primary" type="button" data-submit><span data-icon="trophy"></span>Add to the leaderboard</button>` : ""}
            ${!party && result.submitted ? `<a class="btn btn-outline" href="/boards"><span data-icon="trophy"></span><span>See the leaderboard</span></a>` : ""}
            ${party ? "" : `<button class="btn ${ranked && !result.submitted ? "btn-quiet" : "btn-primary"}" type="button" data-again><span data-icon="refresh"></span>Play again</button>`}
            <button class="btn btn-quiet" type="button" data-replay><span data-icon="replay"></span>Watch the replay</button>
            <button class="btn btn-quiet" type="button" data-share><span data-icon="share"></span>Share the replay</button>
            <button class="btn btn-quiet" type="button" data-seed><span data-icon="seed"></span>Copy seed</button>
          </div>
          <p class="play-submit-msg muted" role="status"></p>
        </div>
      </section>
      ${party ? `<div class="play-standings">${party.standingsHtml()}</div>` : ""}
      ${typeof ui.summaryHtml === "function" ? ui.summaryHtml(run) : ""}
      ${b ? `
      <section class="panel play-working">
        <h2 class="panel-head">How it adds up</h2>
        <div class="panel-body">
          <div class="table-wrap"><table class="data-table play-table">
            <thead><tr><th>${turnWord(def, true)}</th><th class="num">Base</th><th class="num">Time</th><th class="num">Speed</th><th class="num">Progress</th><th class="num">Points</th></tr></thead>
            <tbody>${rows}</tbody>
          </table></div>
          <p class="muted">${b.sum.toLocaleString()} points, ${times(b.length)} for ${b.turnCount} ${turnWord(def, false, b.turnCount)}, ${times(b.pace)} for your pace${b.durationMs != null ? ` (${formatMs(b.turns.reduce((a, t) => a + (t.ms ?? 0), 0))} thinking)` : ""}: <strong>${Number(b.score).toLocaleString()}</strong>.</p>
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
  el.querySelector("[data-again]")?.addEventListener("click", onAgain);
  el.querySelector("[data-lobby]")?.addEventListener("click", () => party.onLobby());
  const replay = { game: def.id, seed: run.seed.text, context: run.context, log: result.log };
  el.querySelector("[data-replay]").addEventListener("click", () =>
    openReplay({ ...replay, meta: { title: def.title, score: result.score, name: getSettings().name } }),
  );
  el.querySelector("[data-share]").addEventListener("click", () => shareReplay({ ...replay, title: def.title }));
  el.querySelector("[data-seed]").addEventListener("click", () => copySeed(run.seed));
  el.querySelector(".play-total").scrollIntoView({ block: "nearest" });
}

export async function mountPlay(el, def) {
  const ui = await PLAY_MODULES[def.id]();
  let current = null; // what is on the page: { destroy }
  let alive = true;

  const clear = () => {
    current?.destroy?.();
    current = null;
  };

  function intro() {
    clear();
    el.innerHTML = `
      <div class="play stack">
        <header class="page-head"><div><p class="section-label"><a href="/games">Games</a></p><h1 class="page-title">${escapeHtml(def.title)}</h1></div></header>
        ${def.blurb ? `<p class="page-sub">${escapeHtml(def.blurb)}</p>` : ""}
        <div class="play-intro">
          <section class="panel play-rules"><h2 class="panel-head">How to play</h2><div class="panel-body">${ui.rulesHtml(def)}</div></section>
          <div class="play-start stack">
            <div></div>
            <a class="btn btn-outline play-party-link" href="/party"><span data-icon="users"></span><span>Play it with friends in a party</span></a>
          </div>
        </div>
      </div>`;
    hydrateIcons(el);
    const panel = mountStartPanel(el.querySelector(".play-start > div"), { game: def.id, onStart: start });
    current = { destroy: () => panel.destroy() };
  }

  function start(run) {
    clear();
    if (!alive) return;
    current = playRun(el, ui, run, {
      onResults: (result) => {
        if (!alive) return;
        clear();
        showResults(el, def, ui, run, result, { onAgain: intro });
      },
    });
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

// A party game: every player plays the same seed and context on their own
// device, at their own pace. Never ranked.
//   onProgress({ done, of, score })   after each finished turn; score is set
//                                     once the game is over
//   standingsHtml()                   the party's table, redrawn on demand
//   onLobby()                         the player wants the lobby back
// Returns { destroy, refreshStandings }.
export async function mountPartyGame(el, def, { seed, context, top = "", onProgress, standingsHtml, onLobby }) {
  const ui = await PLAY_MODULES[def.id]();
  const parsed = parseSeed(seed);
  const run = {
    def,
    seed: parsed,
    custom: true,
    party: true,
    context,
    ticket: null,
    session: new GameSession(def, parsed, context),
    ranked: false,
    online: false,
    note: null,
  };
  let alive = true;
  let onScore = false;
  const of = run.session.turnCount;
  const offTurn = run.session.on("turn", () => {
    if (!run.session.over) onProgress({ done: turnsDone(def, run.session.state), of, score: null });
  });
  const game = playRun(el, ui, run, {
    top,
    bottom: `<div class="play-standings play-standings-live">${standingsHtml()}</div>`,
    onOver: (result) => onProgress({ done: of, of, score: result.score }),
    onResults: (result) => {
      if (!alive) return;
      game.destroy();
      onScore = true;
      showResults(el, def, ui, run, result, { party: { standingsHtml, onLobby } });
    },
  });
  onProgress({ done: 0, of, score: null });

  return {
    refreshStandings() {
      const slot = el.querySelector(".play-standings");
      if (!slot) return;
      slot.innerHTML = standingsHtml();
      hydrateIcons(slot);
    },
    destroy() {
      alive = false;
      offTurn();
      if (!onScore) game.destroy();
      el.innerHTML = "";
    },
  };
}
