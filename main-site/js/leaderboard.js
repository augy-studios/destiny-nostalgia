// The boards view (#view-boards): one tab per game from the registry, then
// "Best" (each name's single best game) or "Total" (every game added up).
// Names are one row each; the name saved in the settings is highlighted.

import { call, errorText } from "./api.js";
import { getSettings, onSettingsChange } from "./settings.js";
import { escapeHtml, formatMs, hydrateIcons } from "./ui.js";
import { listGames } from "./games/index.js";

const BOARDS = {
  best: {
    label: "Best",
    about: "Each name's single best game.",
    head: ["#", "Name", "Score", "Turns", "Time"],
    row: (e) => [e.rank, e.name, e.score.toLocaleString(), e.turns, formatMs(e.duration_ms)],
  },
  total: {
    label: "Total",
    about: "Every ranked game added up under a name.",
    head: ["#", "Name", "Total", "Games", "Best"],
    row: (e) => [e.rank, e.name, e.total.toLocaleString(), e.games, e.best.toLocaleString()],
  },
};

let root = null;
let game = null;
let board = "best";
let loading = 0;

const isYou = (name) => {
  const mine = getSettings().name;
  return Boolean(mine) && String(name).toLowerCase() === mine.toLowerCase();
};

function frame() {
  const games = listGames();
  if (!games.some((g) => g.id === game)) game = games[0]?.id ?? null;

  if (!games.length) {
    root.innerHTML = `
      <div class="boards">
        <header class="page-head"><div><p class="section-label">Leaderboards</p><h1 class="page-title">Leaderboards</h1></div></header>
        <p class="page-sub">Who knows the most about Destiny. Scores arrive with the first game.</p>
        <div class="empty panel"><p>No scores yet.</p><p class="muted">Games are on their way. Scores will show up here once the first one is out.</p></div>
      </div>`;
    return false;
  }

  root.innerHTML = `
    <div class="boards stack">
      <header class="page-head"><div><p class="section-label">Leaderboards</p><h1 class="page-title">Leaderboards</h1></div></header>
      <p class="page-sub">Who knows the most about Destiny. Scores arrive with the first game.</p>
      <div class="boards-controls">
      ${games.length > 1 ? `<div class="segmented" id="boardGames" role="tablist" aria-label="Game">${games
        .map((g) => `<button class="mode-btn" type="button" role="tab" data-game="${escapeHtml(g.id)}">${escapeHtml(g.title)}</button>`)
        .join("")}</div>` : `<h2 class="boards-title">${escapeHtml(games[0].title)}</h2>`}
      <div class="segmented" id="boardKinds" role="tablist" aria-label="Board">${Object.entries(BOARDS)
        .map(([k, b]) => `<button class="mode-btn" type="button" role="tab" data-board="${k}">${b.label}</button>`)
        .join("")}</div>
      </div>
      <section class="panel">
        <h2 class="panel-head">Scores <span class="muted" id="boardNote"></span></h2>
        <div class="boards-body" id="boardBody" aria-live="polite"></div>
      </section>
    </div>`;
  hydrateIcons(root);
  return true;
}

function paintTabs() {
  root.querySelectorAll("[data-game]").forEach((b) => {
    const on = b.dataset.game === game;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
  root.querySelectorAll("[data-board]").forEach((b) => {
    const on = b.dataset.board === board;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", String(on));
  });
}

function table(spec, entries) {
  return `<div class="table-wrap"><table class="data-table board-table">
    <thead><tr>${spec.head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${entries
      .map((e) => `<tr${isYou(e.name) ? ' class="is-you" aria-label="Your name"' : ""}>${spec.row(e)
        .map((v) => `<td>${escapeHtml(v)}</td>`)
        .join("")}</tr>`)
      .join("")}</tbody>
  </table></div>`;
}

let lastEntries = null;

async function load() {
  if (!root || !game) return;
  paintTabs();
  const body = root.querySelector("#boardBody");
  const spec = BOARDS[board];
  root.querySelector("#boardNote").textContent = spec.about;
  const ticket = ++loading;
  body.setAttribute("aria-busy", "true");
  body.innerHTML = `<p class="muted"><span class="spinner"></span> Loading</p>`;

  try {
    const data = await call("GET", `/api/leaderboard?game=${encodeURIComponent(game)}&board=${board}`);
    if (ticket !== loading) return;
    lastEntries = data.entries ?? [];
    body.innerHTML = lastEntries.length
      ? table(spec, lastEntries)
      : `<div class="empty"><p>No scores yet.</p><p class="muted">Games are on their way. Finish a ranked game and yours will be the first.</p></div>`;
  } catch (err) {
    if (ticket !== loading) return;
    lastEntries = null;
    body.innerHTML = `<div class="empty"><p>${escapeHtml(
      err.code === "offline" ? "The leaderboards need a connection." : errorText(err, "The leaderboards need a connection."),
    )}</p><button class="btn btn-quiet small" type="button" data-retry><span data-icon="refresh"></span>Try again</button></div>`;
    hydrateIcons(body);
  } finally {
    if (ticket === loading) body.removeAttribute("aria-busy");
  }
}

export function mount(el) {
  root = el;
  el.addEventListener("click", (e) => {
    const g = e.target.closest("[data-game]");
    const b = e.target.closest("[data-board]");
    if (g && g.dataset.game !== game) {
      game = g.dataset.game;
      load();
    } else if (b && b.dataset.board !== board) {
      board = b.dataset.board;
      load();
    } else if (e.target.closest("[data-retry]")) load();
  });
  // A new saved name moves the highlight without another request.
  onSettingsChange(() => {
    if (!lastEntries || !root.isConnected) return;
    const body = root.querySelector("#boardBody");
    if (body && lastEntries.length) body.innerHTML = table(BOARDS[board], lastEntries);
  });
  frame();
}

export function show() {
  if (!root) return;
  if (frame()) load();
}
