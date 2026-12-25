// The games view (#view-games): /games is a gallery of every game in the
// registry (js/games/index.js), one card each, with the ways to play it;
// /games/<id> is that game's page (js/play/host.js). Fishing and Explore are
// casual extras that are not in the registry (no score, no leaderboard): their
// cards are added after the registry cards, and /games/fishing/... and
// /games/explore/... open screens of their own (js/fishing/screen.js and
// js/explore/screen.js).

import { escapeHtml, hydrateIcons } from "./ui.js";
import { showPictures } from "./image-blob.js";
import { navigate, onRoute, routeParts } from "./router.js";
import { getGame, listGames, pageTitleOf } from "./games/index.js";
import { hasPlayPage, mountPlay } from "./play/host.js";

// The section element this view draws into; set by mount().
let root = null;
// The game page that is open right now, as { id, variantId, ctl }, or null
// when the gallery is showing. `variantId` is the choice asked for in the
// address (or null) and `ctl` is the controller returned by mountPlay.
let page = null;
// The fishing screen that is open right now, as { controller, pendingParts },
// or null. `controller` stays null while the screen's code loads;
// `pendingParts` is the latest address (after /games/fishing) asked for.
let fishingPage = null;
// The same for the Explore screen: { controller, pendingParts }, or null.
let explorePage = null;

// The id of the fishing screen's address (/games/fishing).
const FISHING_ID = "fishing";
// The fishing card's words and picture. Fishing is not a registry game, so
// the card is described here.
const FISHING_CARD = {
  title: "Fishing",
  code: "CHILL",
  art: "/images/games/fishing.webp",
  blurb: "Kick back at a pond, from the EDZ to the Dreaming City, cast a line and fill your fish journal."
};

// The id of the Explore screen's address (/games/explore).
const EXPLORE_ID = "explore";
// The Explore card's words and picture. Explore isn't a registry game either.
const EXPLORE_CARD = {
  title: "Explore",
  code: "CHILL",
  art: "/images/games/explore.webp",
  blurb: "Float round some of Destiny's prettiest places as a tiny glowing orb, on your own or with friends."
};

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
        <h2 class="games-name">${escapeHtml(pageTitleOf(game))}</h2>
        ${blurbMarkup}
        <div class="games-actions">
          ${playButtonMarkup}
          <a class="btn btn-outline small" href="/boards"><span data-icon="trophy"></span><span>Leaderboard</span></a>
          <a class="btn btn-outline small" href="/party?game=${escapeHtml(game.id)}"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

// Builds the HTML of the fishing card: same look as the other cards, with
// Go fishing, Journal and Play together buttons and no Leaderboard.
function fishingCardHtml() {
  return `
    <article class="card glass games-card">
      <div class="games-art has-art" aria-hidden="true"><img data-picture="${escapeHtml(FISHING_CARD.art)}" alt="" width="960" height="540" decoding="async"><span class="games-code">${escapeHtml(FISHING_CARD.code)}</span></div>
      <div class="games-body">
        <h2 class="games-name">${escapeHtml(FISHING_CARD.title)}</h2>
        <p class="games-blurb">${escapeHtml(FISHING_CARD.blurb)}</p>
        <div class="games-actions">
          <a class="btn btn-primary small" href="/games/fishing"><span data-icon="play"></span><span>Go fishing</span></a>
          <a class="btn btn-outline small" href="/games/fishing/journal"><span data-icon="book"></span><span>Journal</span></a>
          <a class="btn btn-outline small" href="/party?game=fishing"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

// Builds the HTML of the Explore card: same look as the other cards, with
// Explore and Play together buttons and no Leaderboard.
function exploreCardHtml() {
  return `
    <article class="card glass games-card">
      <div class="games-art has-art" aria-hidden="true"><img data-picture="${escapeHtml(EXPLORE_CARD.art)}" alt="" width="960" height="540" decoding="async"><span class="games-code">${escapeHtml(EXPLORE_CARD.code)}</span></div>
      <div class="games-body">
        <h2 class="games-name">${escapeHtml(EXPLORE_CARD.title)}</h2>
        <p class="games-blurb">${escapeHtml(EXPLORE_CARD.blurb)}</p>
        <div class="games-actions">
          <a class="btn btn-primary small" href="/games/explore"><span data-icon="play"></span><span>Explore</span></a>
          <a class="btn btn-outline small" href="/party?game=explore"><span data-icon="users"></span><span>Play together</span></a>
        </div>
      </div>
    </article>`;
}

// Closes the open game page and the Fishing or Explore screen, if there are
// any, and lets them clean up.
function closePage() {
  if (fishingPage !== null) {
    if (fishingPage.controller !== null) {
      fishingPage.controller.destroy();
    }
    fishingPage = null;
  }
  if (explorePage !== null) {
    if (explorePage.controller !== null) {
      explorePage.controller.destroy();
    }
    explorePage = null;
  }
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
  root.innerHTML = `<div class="card glass"><p class="muted"><span class="spinner"></span> Loading ${escapeHtml(pageTitleOf(gameDefinition))}</p></div>`;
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

// Opens the fishing screen, or tells the open one to show another of its
// screens (the picker, a pond or the journal). `parts` is what follows
// /games/fishing in the address. While the screen's code loads, the latest
// address is remembered and applied when it is ready.
async function openFishing(parts) {
  if (fishingPage !== null) {
    if (fishingPage.controller !== null) {
      fishingPage.controller.showRoute(parts);
    } else {
      fishingPage.pendingParts = parts;
    }
    return;
  }
  closePage();
  const thisPage = { controller: null, pendingParts: parts };
  fishingPage = thisPage;
  root.innerHTML = `<div class="card glass"><p class="muted"><span class="spinner"></span> Loading Fishing</p></div>`;
  try {
    const fishingModule = await import("./fishing/screen.js");
    // The player may have moved on while the code loaded: then the screen
    // must never be drawn into `root`, which now holds another page.
    if (fishingPage !== thisPage) {
      return;
    }
    const controller = await fishingModule.mountFishing(root, {
      routeParts: parts,
      // Tells mountFishing, after its stylesheets load, whether to go on.
      isCurrent: function isCurrent() {
        return fishingPage === thisPage;
      },
    });
    if (controller === null) {
      return;
    }
    if (fishingPage === thisPage) {
      thisPage.controller = controller;
      if (thisPage.pendingParts !== parts) {
        controller.showRoute(thisPage.pendingParts);
      }
    } else {
      controller.destroy();
    }
  } catch (error) {
    console.warn("fishing failed:", error);
    if (fishingPage === thisPage) {
      fishingPage = null;
      root.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>Fishing wouldn't load. Check your connection and reload the page.</span></div>`;
    }
    hydrateIcons(root);
  }
}

// Opens the Explore screen, or tells the open one to show another of its
// screens (the picker or a map). `parts` is what follows /games/explore in the
// address. Works the same way as openFishing above.
async function openExplore(parts) {
  if (explorePage !== null) {
    if (explorePage.controller !== null) {
      explorePage.controller.showRoute(parts);
    } else {
      explorePage.pendingParts = parts;
    }
    return;
  }
  closePage();
  const thisPage = { controller: null, pendingParts: parts };
  explorePage = thisPage;
  root.innerHTML = `<div class="card glass"><p class="muted"><span class="spinner"></span> Loading Explore</p></div>`;
  try {
    const exploreModule = await import("./explore/screen.js");
    // The player may have moved on while the code loaded: then the screen
    // must never be drawn into `root`, which now holds another page.
    if (explorePage !== thisPage) {
      return;
    }
    const controller = await exploreModule.mountExplore(root, {
      routeParts: parts,
      // Tells mountExplore, after its stylesheets load, whether to go on.
      isCurrent: function isCurrent() {
        return explorePage === thisPage;
      },
    });
    if (controller === null) {
      return;
    }
    if (explorePage === thisPage) {
      thisPage.controller = controller;
      if (thisPage.pendingParts !== parts) {
        controller.showRoute(thisPage.pendingParts);
      }
    } else {
      controller.destroy();
    }
  } catch (error) {
    console.warn("explore failed:", error);
    if (explorePage === thisPage) {
      explorePage = null;
      root.innerHTML = `<div class="banner error" role="alert"><span class="banner-icon" data-icon="alert"></span><span>Explore wouldn't load. Check your connection and reload the page.</span></div>`;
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
  if (viewName === "games" && gameId === FISHING_ID) {
    openFishing(routeParts().slice(2));
    return;
  }
  if (viewName === "games" && gameId === EXPLORE_ID) {
    openExplore(routeParts().slice(2));
    return;
  }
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
  // The Fishing and Explore cards come after the registry cards, and show even
  // when the registry is empty.
  const galleryMarkup = `<div class="games-grid">${games.map(cardHtml).join("")}${fishingCardHtml()}${exploreCardHtml()}</div>`;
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
