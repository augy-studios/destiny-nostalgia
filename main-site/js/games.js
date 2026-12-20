// The games view (#view-games): /games is a gallery of every game in the
// registry (js/games/index.js), one card each, with the ways to play it;
// /games/<id> is that game's page (js/play/host.js). Until the first game is
// added it says they are being built.

import { escapeHtml, hydrateIcons } from "./ui.js";
import { navigate, onRoute, routeParts } from "./router.js";
import { getGame, listGames } from "./games/index.js";
import { hasPlayPage, mountPlay } from "./play/host.js";

let root = null;
let page = null; // { id, ctl } while a game's page is open

function cardHtml(g) {
  return `
    <article class="card glass games-card">
      <div class="games-art${g.art ? " has-art" : ""}" aria-hidden="true">${g.art ? `<img src="${escapeHtml(g.art)}" alt="" width="960" height="540" loading="lazy" decoding="async">` : `<span data-icon="gamepad"></span>`}<span class="games-code">${escapeHtml(g.code ?? "")}</span></div>
      <div class="games-body">
        <h2 class="games-name">${escapeHtml(g.title)}</h2>
        ${g.blurb ? `<p class="games-blurb">${escapeHtml(g.blurb)}</p>` : ""}
        <div class="games-actions">
          ${hasPlayPage(g.id) ? `<a class="btn btn-primary small" href="/games/${escapeHtml(g.id)}"><span data-icon="play"></span><span>Play</span></a>` : ""}
          <a class="btn btn-outline small" href="/boards"><span data-icon="trophy"></span><span>Leaderboard</span></a>
          <a class="btn btn-outline small" href="/party"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

function closePage() {
  page?.ctl?.destroy();
  page = null;
}

async function openPage(def) {
  if (page?.id === def.id) return;
  closePage();
  const mine = { id: def.id, ctl: null };
  page = mine;
  root.innerHTML = `<div class="card glass"><p class="muted"><span class="spinner"></span> Loading ${escapeHtml(def.title)}</p></div>`;
  try {
    const ctl = await mountPlay(root, def);
    if (page === mine) mine.ctl = ctl;
    else ctl.destroy();
  } catch (err) {
    console.warn("game page failed:", err);
    if (page === mine) root.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This game could not load. Check your connection and reload the page.</span></div>`;
    hydrateIcons(root);
  }
}

function render() {
  if (!root) return;
  const [view, id] = routeParts();
  const def = view === "games" && id ? getGame(id) : null;
  if (def && hasPlayPage(def.id)) return void openPage(def);
  closePage();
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
  // Moving between /games and /games/<id> stays in this view, so app.js
  // does not call show(): follow the address here.
  onRoute(() => {
    if (routeParts()[0] === "games") render();
  });
}

export function show() {
  render();
}
