// The home view. The site is for playing fan-made Destiny trivia, so it leads
// with the games: a nostalgic hero, a band with the games from the registry
// (or word that they are being built), then what you can do today, with the
// info base last as the place to brush up. Lore of the day and the info base
// counts fill in after the page is up.

import { hydrateIcons, escapeHtml } from "./ui.js";
import { navigate } from "./router.js";
import { showPictures } from "./image-blob.js";
import { listGames } from "./games/index.js";
import { loadWeekly, renderHomeWeek, homeWeekSkeletonHtml } from "./weekly.js";

// The icon arrives as a picture token (see js/image-blob.js); anything else
// is not shown.
const PICTURE_TOKEN = /^~[A-Za-z0-9_-]{40,400}$/;

// The feature cards in the middle of the page.
const CARDS = [
  { href: "/party", icon: "users", title: "Play together", text: "Host a room and share a code, link or QR code so friends on the same network can jump in." },
  { href: "/boards", icon: "trophy", title: "Leaderboards", text: "The server checks every ranked game, so every score on the boards was really played." },
  { href: "/account", icon: "user", title: "Write questions", text: "Make an account and add your own trivia. Once an admin approves your questions, they turn up in the games." },
  { href: "/infobase", icon: "book", title: "Brush up", text: "Lore, weapons, armour, vendors and places from Destiny 1 and 2, pulled straight from Bungie's game files." },
];

// The info base counts to show: [key in the API response, label shown].
const COUNT_LABELS = [
  ["items", "Items"],
  ["lore", "Lore"],
  ["activities", "Activities"],
  ["vendors", "Vendors"],
  ["places", "Places"],
  ["destinations", "Destinations"],
];

// Formats a number with thousands separators the English way (12,345).
function formatNumber(value) {
  return Number(value).toLocaleString("en");
}

// Fetches a URL and returns its parsed JSON. Throws an error carrying the
// HTTP status code when the response is not a success.
async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(String(response.status));
  }
  return response.json();
}

// A number that goes up by one every day (days since 1 January 1970, using
// the visitor's local date). Used to pick the same lore entry all day.
function dayNumber() {
  const today = new Date();
  return Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
}

// True when a click is the kind the browser handles itself (a middle click,
// or one held with Ctrl, Cmd, Shift or Alt, such as "open in new tab"). We
// only take over plain left clicks, to navigate inside the app.
function isBrowserHandledClick(event) {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

// Draws the home view into the given container element, then starts
// loading the live parts (lore of the day and the info base counts).
export function mount(container) {
  // A choice of another game (Close Up: Legendary) is reached from its base
  // game's page, so it gets no chip of its own.
  const games = listGames().filter((game) => {
    return !game.variantOf;
  });

  // The hero's first button goes to the games. While there are none yet, a
  // band under the hero says so and asks for questions instead.
  let playButtonHtml = "";
  let gamesBandHtml = "";
  if (games.length) {
    playButtonHtml = `<a class="btn btn-primary home-chip" href="/games"><span data-icon="gamepad"></span><span>Play the games</span></a>`;
  } else {
    gamesBandHtml = `
      <div class="home-band">
        <p>The first games are still being built. Write a question now and it might end up in one.</p>
        <a class="btn btn-outline home-chip" href="/account"><span>Write a question</span><span data-icon="chevronRight"></span></a>
      </div>`;
  }
  let partyButtonClass = "btn btn-outline home-chip";
  if (!games.length) {
    partyButtonClass = "btn btn-primary home-chip";
  }

  // One feature card for each entry in CARDS.
  const featureCardsHtml = CARDS.map((card) => {
    return `
          <a class="home-feature home-chip" href="${card.href}">
            <span class="home-feature-icon" data-icon="${card.icon}"></span>
            <span class="home-feature-title">${card.title}</span>
            <span class="home-feature-text">${card.text}</span>
          </a>`;
  }).join("");

  // Grey placeholder boxes shown in place of the counts until they load.
  const skeletonStatsHtml = COUNT_LABELS.map(() => {
    return `<span class="home-skel home-skel-stat"></span>`;
  }).join("");

  container.innerHTML = `
    <div class="home">
      <section class="home-hero" aria-labelledby="homeTitle">
        <div class="home-hero-body">
          <p class="section-label home-kicker">Fan-made Destiny trivia</p>
          <h2 class="page-title home-title" id="homeTitle">How much Destiny do you remember?</h2>
          <p class="page-sub home-lede">Quizzes and trivia about Destiny 1 and 2, from the Tower to the Corridors of Time. Play on your own, or host a party and play with your friends.</p>
          <div class="home-actions">
            ${playButtonHtml}
            <a class="${partyButtonClass}" href="/party"><span data-icon="users"></span><span>Host a party</span></a>
            <a class="btn btn-quiet home-chip" href="/boards"><span data-icon="trophy"></span><span>Leaderboards</span></a>
          </div>
        </div>
        <img class="home-ghost" data-picture="/images/ghost.png" alt="" width="280" height="280" />
      </section>

      ${gamesBandHtml}

      <div class="home-index">
        <div class="home-features">
          ${featureCardsHtml}
        </div>
        <div class="home-about">
          <h3 class="page-title home-about-title">Destiny Corridors</h3>
          <p>A place to get nostalgic about Destiny. These fan-made quizzes and trivia games test how well you remember both games, their worlds, their weapons and their stories.</p>
          <p>It's a non-commercial fan project, made by a player and not affiliated with Bungie. More games are on the way. You can also write your own questions and read up in the info base.</p>
        </div>
      </div>

      <div class="home-live" id="homeLive">
        <header class="page-head home-live-head"><h3 class="page-title home-live-title">Today in the archive</h3></header>
        <div class="home-live-grid">
          <section class="home-block">
            <h4 class="section-label home-label-lore">Lore of the day</h4>
            <div id="homeLore">
              <span class="home-skel" style="width:55%"></span>
              <span class="home-skel"></span><span class="home-skel"></span><span class="home-skel" style="width:80%"></span>
            </div>
          </section>
          <section class="home-block">
            <h4 class="section-label home-label-infobase">In the info base</h4>
            <div id="homeStats">
              <div class="home-stats">${skeletonStatsHtml}</div>
            </div>
          </section>
          <section class="home-block home-block-week" id="homeWeekBlock" aria-labelledby="homeWeekTitle">
            <h4 class="section-label home-label-week" id="homeWeekTitle">This week in Destiny</h4>
            <div id="homeWeek">${homeWeekSkeletonHtml()}</div>
          </section>
        </div>
      </div>
    </div>`;
  hydrateIcons(container);
  showPictures(container);

  // Plain left clicks on the chips move around inside the app without a
  // page reload; every other kind of click is left to the browser.
  container.querySelectorAll(".home-chip").forEach((chipLink) => {
    chipLink.addEventListener("click", (event) => {
      if (isBrowserHandledClick(event)) {
        return;
      }
      event.preventDefault();
      navigate(chipLink.getAttribute("href"));
    });
  });

  loadLive(container);
}

// Fills in the "Today in the archive" section. If every part fails (for
// example offline) the whole section is hidden rather than left empty.
async function loadLive(container) {
  const liveSection = container.querySelector("#homeLive");
  const results = await Promise.allSettled([loadStats(container), loadLore(container), loadWeek(container)]);
  const hasAnyPart = results.some((result) => {
    return result.status === "fulfilled";
  });
  if (!hasAnyPart) {
    liveSection.hidden = true;
  }
}

// Loads this week's schedule into its block. On failure the block is hidden
// (the other blocks stay) and the error is rethrown so loadLive knows.
async function loadWeek(container) {
  const weekBlock = container.querySelector("#homeWeekBlock");
  try {
    const schedule = await loadWeekly();
    renderHomeWeek(container.querySelector("#homeWeek"), schedule);
    // The card's link goes to the full page without a reload, like the chips.
    container.querySelectorAll("#homeWeek .home-chip").forEach((chipLink) => {
      chipLink.addEventListener("click", (event) => {
        if (isBrowserHandledClick(event)) {
          return;
        }
        event.preventDefault();
        navigate(chipLink.getAttribute("href"));
      });
    });
  } catch (error) {
    weekBlock.hidden = true;
    throw error;
  }
}

// Loads the info base counts and shows them as links to each section. On
// failure it shows a short note and rethrows so loadLive knows it failed.
async function loadStats(container) {
  const statsSlot = container.querySelector("#homeStats");
  try {
    const { counts } = await getJson("/api/infobase?bungie=all&counts=1");
    let countsByName = counts;
    if (countsByName === null || countsByName === undefined) {
      countsByName = {};
    }
    const total = Object.values(countsByName).reduce((runningTotal, countValue) => {
      let countNumber = Number(countValue);
      if (!countNumber) {
        countNumber = 0;
      }
      return runningTotal + countNumber;
    }, 0);
    if (!total) {
      throw new Error("empty");
    }
    const statLinksHtml = COUNT_LABELS.filter(([countKey]) => {
      return countsByName[countKey];
    })
      .map(([countKey, label]) => {
        return `<a class="home-stat" href="/infobase/bungie/${countKey}"><span class="home-stat-n">${formatNumber(counts[countKey])}</span><span class="home-stat-l">${label}</span></a>`;
      })
      .join("");
    statsSlot.innerHTML = `<div class="home-stats">${statLinksHtml}</div>`;
    statsSlot.querySelectorAll("a").forEach((statLink) => {
      statLink.addEventListener("click", (event) => {
        if (isBrowserHandledClick(event)) {
          return;
        }
        event.preventDefault();
        navigate(statLink.getAttribute("href"));
      });
    });
  } catch (error) {
    statsSlot.innerHTML = `<p class="muted">Can't load the counts right now.</p>`;
    throw error;
  }
}

// Picks one lore entry for today (the same one all day, cycling through all
// of them day by day) and shows it with a link to read it in full. On
// failure it shows a short note and rethrows so loadLive knows it failed.
async function loadLore(container) {
  const loreSlot = container.querySelector("#homeLore");
  try {
    const pageSize = 10;
    const firstPage = await getJson(`/api/infobase?bungie=lore&game=all&size=${pageSize}&page=0`);
    let total = Number(firstPage.total);
    if (!total) {
      total = 0;
    }
    if (!total) {
      throw new Error("empty");
    }
    const entryIndex = dayNumber() % total;
    const pageNumber = Math.floor(entryIndex / pageSize);
    let pageData = firstPage;
    if (pageNumber !== 0) {
      pageData = await getJson(`/api/infobase?bungie=lore&game=all&size=${pageSize}&page=${pageNumber}`);
    }
    let row = undefined;
    if (pageData.rows !== null && pageData.rows !== undefined) {
      row = pageData.rows[entryIndex - pageNumber * pageSize];
    }
    if (!row) {
      throw new Error("missing");
    }
    const path = `/infobase/bungie/lore/${row.game}-lore-${row.hash}`;
    let iconHtml = "";
    if (typeof row.icon === "string" && PICTURE_TOKEN.test(row.icon)) {
      iconHtml = `<img class="home-lore-img" data-picture="${row.icon}" alt="" decoding="async">`;
    }
    let gameBadge = "D2";
    if (row.game === "d1") {
      gameBadge = "D1";
    }
    let descriptionHtml = "";
    if (row.description) {
      descriptionHtml = `<p class="home-lore-text">${escapeHtml(row.description)}</p>`;
    }
    loreSlot.innerHTML = `
      <div class="home-lore-head">${iconHtml}<h4 class="home-lore-name">${escapeHtml(row.name)}</h4><span class="badge">${gameBadge}</span></div>
      ${descriptionHtml}
      <a class="btn btn-outline home-lore-go" href="${path}"><span>Read it</span><span data-icon="chevronRight"></span></a>`;
    loreSlot.querySelector("a").addEventListener("click", (event) => {
      if (isBrowserHandledClick(event)) {
        return;
      }
      event.preventDefault();
      navigate(path);
    });
    hydrateIcons(loreSlot);
    showPictures(loreSlot);
    loreSlot.addEventListener("picture-error", (event) => {
      event.target.remove();
    });
  } catch (error) {
    loreSlot.innerHTML = `<p class="muted">Can't load today's lore right now.</p>`;
    throw error;
  }
}

// Called by the router each time the home view is shown again. The home
// view has nothing to refresh, so this does nothing.
export function show() {}
