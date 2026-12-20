// The games view (#view-games, /games): a gallery of every game in the
// registry (js/games/index.js), one card each, with the ways to play it.
// Until the first game is added it says they are being built.

import { escapeHtml, hydrateIcons } from "./ui.js";
import { navigate } from "./router.js";
import { listGames } from "./games/index.js";

let root = null;

function cardHtml(g) {
  return `
    <article class="card glass games-card">
      <div class="games-art" aria-hidden="true"><span data-icon="gamepad"></span><span class="games-code">${escapeHtml(g.code ?? "")}</span></div>
      <div class="games-body">
        <h2 class="games-name">${escapeHtml(g.title)}</h2>
        ${g.blurb ? `<p class="games-blurb">${escapeHtml(g.blurb)}</p>` : ""}
        <div class="games-actions">
          <a class="btn btn-outline small" href="/boards"><span data-icon="trophy"></span><span>Leaderboard</span></a>
          <a class="btn btn-outline small" href="/party"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

function render() {
  if (!root) return;
  const games = listGames();
  root.innerHTML = `
    <div class="games stack">
      <header class="page-head"><div><p class="section-label">Games</p><h1 class="page-title">Game gallery</h1></div></header>
      <p class="page-sub">Fan-made Destiny trivia games. Play on your own for the leaderboards, or host a party and play with friends.</p>
      ${games.length
        ? `<div class="games-grid">${games.map(cardHtml).join("")}</div>`
        : `<div class="empty panel games-empty">
            <span class="games-empty-icon" data-icon="gamepad" aria-hidden="true"></span>
            <p><strong>The first games are being built.</strong></p>
            <p class="muted">They will show up here as they are finished. Write a question now and it could turn up in one.</p>
            <div class="row games-empty-actions">
              <a class="btn btn-primary" href="/account"><span data-icon="edit"></span><span>Write a question</span></a>
              <a class="btn btn-outline" href="/infobase"><span data-icon="book"></span><span>Brush up in the info base</span></a>
            </div>
          </div>`}
    </div>`;
  hydrateIcons(root);
  root.querySelectorAll("a[href^='/']").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.getAttribute("href"));
    }),
  );
}

export function mount(el) {
  root = el;
  render();
}

export function show() {
  render();
}
