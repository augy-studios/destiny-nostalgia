// The games view (#view-games): /games is a gallery of every game in the
// registry (js/games/index.js), one card each, with the ways to play it;
// /games/<id> is that game's page (js/play/host.js). Until the first game is
// added it says they are being built.

import { escapeHtml, hydrateIcons } from "./ui.js";
import { showPictures } from "./image-blob.js";
import { navigate, onRoute, routeParts } from "./router.js";
import { getGame, listGames } from "./games/index.js";
import { hasPlayPage, mountPlay } from "./play/host.js";

// The section element this view draws into; set by mount().
let root = null;
// The game page that is open right now, as { id, variantId, ctl }, or null
// when the gallery is showing. `variantId` is the choice asked for in the
// address (or null) and `ctl` is the controller returned by mountPlay.
let page = null;

// Whether a game belongs in the gallery. A choice of another game (such as
// Close Up: Legendary) is not a card of its own: its base game's page offers it.
function isListedGame(game) {
  return !game.variantOf;
}

// Builds the HTML of one game's card in the gallery: its art (or a gamepad
// icon), its name and blurb, and the Play, Leaderboard and Play together
// buttons. The Play button only appears when the game has a play page.
function cardHtml(game) {
  let artClass = "";
  let artMarkup = `<span data-icon="gamepad"></span>`;
  if (game.art) {
    artClass = " has-art";
    artMarkup = `<img data-picture="${escapeHtml(game.art)}" alt="" width="960" height="540" decoding="async">`;
  }
  const codeText = escapeHtml(game.code);
  let blurbMarkup = "";
  if (game.blurb) {
    blurbMarkup = `<p class="games-blurb">${escapeHtml(game.blurb)}</p>`;
  }
  let playButtonMarkup = "";
  if (hasPlayPage(game.id)) {
    playButtonMarkup = `<a class="btn btn-primary small" href="/games/${escapeHtml(game.id)}"><span data-icon="play"></span><span>Play</span></a>`;
  }
  return `
    <article class="card glass games-card">
      <div class="games-art${artClass}" aria-hidden="true">${artMarkup}<span class="games-code">${codeText}</span></div>
      <div class="games-body">
        <h2 class="games-name">${escapeHtml(game.title)}</h2>
        ${blurbMarkup}
        <div class="games-actions">
          ${playButtonMarkup}
          <a class="btn btn-outline small" href="/boards"><span data-icon="trophy"></span><span>Leaderboard</span></a>
          <a class="btn btn-outline small" href="/party"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

// Closes the open game page, if there is one, and lets it clean up.
function closePage() {
  if (page !== null && page !== undefined) {
    if (page.controller !== null && page.controller !== undefined) {
      page.controller.destroy();
    }
  }
  page = null;
}

// Opens one game's page in place of the gallery. Shows a loading message
// while the game's code loads, and an error banner if that fails. If the
// player moves on while it loads, the late result is destroyed.
async function openPage(gameDefinition, variantId) {
  if (page !== null && page !== undefined && page.id === gameDefinition.id && page.variantId === variantId) {
    return;
  }
  closePage();
  const thisPage = { id: gameDefinition.id, variantId, controller: null };
  page = thisPage;
  root.innerHTML = `<div class="card glass"><p class="muted"><span class="spinner"></span> Loading ${escapeHtml(gameDefinition.title)}</p></div>`;
  try {
    const controller = await mountPlay(root, gameDefinition, { initialVariant: variantId });
    if (page === thisPage) {
      thisPage.controller = controller;
    } else {
      controller.destroy();
    }
  } catch (error) {
    console.warn("game page failed:", error);
    if (page === thisPage) {
      root.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>This game wouldn't load. Check your connection and reload the page.</span></div>`;
    }
    hydrateIcons(root);
  }
}

// Draws whatever the address asks for: a game's page for /games/<id>, or
// the gallery of every game for /games.
function render() {
  if (!root) {
    return;
  }
  const [viewName, gameId] = routeParts();
  let gameDefinition = null;
  if (viewName === "games" && gameId) {
    gameDefinition = getGame(gameId);
  }
  // /games/<variant id> opens the base game's page with that choice selected.
  let variantId = null;
  if (gameDefinition && gameDefinition.variantOf) {
    variantId = gameDefinition.id;
    gameDefinition = getGame(gameDefinition.variantOf);
  }
  if (gameDefinition && hasPlayPage(gameDefinition.id)) {
    openPage(gameDefinition, variantId);
    return;
  }
  closePage();
  const games = listGames().filter(isListedGame);
  let galleryMarkup = `<div class="empty panel games-empty">
            <span class="games-empty-icon" data-icon="gamepad" aria-hidden="true"></span>
            <p><strong>The first games are being built.</strong></p>
            <p class="muted">They'll show up here as soon as they're ready. Write a question now and it might end up in one.</p>
            <div class="row games-empty-actions">
              <a class="btn btn-primary" href="/account"><span data-icon="edit"></span><span>Write a question</span></a>
              <a class="btn btn-outline" href="/infobase"><span data-icon="book"></span><span>Brush up in the info base</span></a>
            </div>
          </div>`;
  if (games.length) {
    galleryMarkup = `<div class="games-grid">${games.map(cardHtml).join("")}</div>`;
  }
  root.innerHTML = `
    <div class="games stack">
      <header class="page-head"><div><p class="section-label">Games</p><h1 class="page-title">Game gallery</h1></div></header>
      <p class="page-sub">Fan-made Destiny trivia games. Play on your own for the leaderboards, or host a party and play with friends.</p>
      ${galleryMarkup}
    </div>`;
  hydrateIcons(root);
  // The art loads as the cards come near the screen.
  showPictures(root, { lazy: true });
  root.querySelectorAll("a[href^='/']").forEach((linkElement) => {
    linkElement.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      navigate(linkElement.getAttribute("href"));
    });
  });
}

// Called once by app.js when the view is first needed: remembers the
// section element and draws into it.
export function mount(sectionElement) {
  root = sectionElement;
  render();
  // Moving between /games and /games/<id> stays in this view, so app.js
  // does not call show(): follow the address here.
  onRoute(() => {
    if (routeParts()[0] === "games") {
      render();
    }
  });
}

// Called by app.js each time the view is shown: redraws it.
export function show() {
  render();
}
