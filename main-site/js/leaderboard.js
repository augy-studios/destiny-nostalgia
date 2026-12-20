// The boards view (#view-boards): one tab per game from the registry, then
// "Best" (each name's single best game) or "Total" (every game added up).
// Names are one row each; the name saved in the settings is highlighted.

import { call, errorText } from "./api.js";
import { getSettings, onSettingsChange } from "./settings.js";
import { escapeHtml, formatMilliseconds, hydrateIcons } from "./ui.js";
import { listGames } from "./games/index.js";

// The two kinds of board. `head` is the column titles, and `row` turns one
// entry from the API into the cell values for its table row. The entry
// fields (rank, name, score, turns, duration_ms, total, games, best) are the
// names the API sends, so they are kept as they are.
const BOARDS = {
  best: {
    label: "Best",
    about: "Each name's single best game.",
    head: ["#", "Name", "Score", "Turns", "Time"],
    row: (entry) => {
      return [entry.rank, entry.name, entry.score.toLocaleString(), entry.turns, formatMilliseconds(entry.duration_ms)];
    },
  },
  total: {
    label: "Total",
    about: "Every ranked game added up under a name.",
    head: ["#", "Name", "Total", "Games", "Best"],
    row: (entry) => {
      return [entry.rank, entry.name, entry.total.toLocaleString(), entry.games, entry.best.toLocaleString()];
    },
  },
};

// The section element this view draws into; set by mount().
let root = null;
// The id of the game whose board is showing.
let selectedGameId = null;
// The game the address last asked for (/boards?game=<id>), so that it is
// applied once and a tab the player clicks afterwards is not overridden.
let lastRequestedGameId = null;
// The key of the board kind showing: "best" or "total".
let selectedBoardKey = "best";
// Counts loads, so a slow answer from an older load can be ignored.
let loadCounter = 0;

// True when a leaderboard name is the name saved in this browser's settings
// (compared without regard to capital letters).
function isYou(name) {
  const savedName = getSettings().name;
  return Boolean(savedName) && String(name).toLowerCase() === savedName.toLowerCase();
}

// Draws the page frame: heading, game tabs, board tabs and an empty scores
// panel. Returns false when there are no games yet (so there is nothing to
// load), true otherwise.
function frame() {
  const games = listGames();
  const requestedGameId = new URLSearchParams(location.search).get("game");
  if (requestedGameId !== lastRequestedGameId) {
    lastRequestedGameId = requestedGameId;
    const isKnownGame = games.some((game) => {
      return game.id === requestedGameId;
    });
    if (isKnownGame) {
      selectedGameId = requestedGameId;
    }
  }
  if (!games.some((game) => {
    return game.id === selectedGameId;
  })) {
    const firstGame = games[0];
    selectedGameId = null;
    if (firstGame !== undefined && firstGame !== null) {
      if (firstGame.id !== undefined && firstGame.id !== null) {
        selectedGameId = firstGame.id;
      }
    }
  }

  if (!games.length) {
    root.innerHTML = `
      <div class="boards">
        <header class="page-head"><div><p class="section-label">Leaderboards</p><h1 class="page-title">Leaderboards</h1></div></header>
        <p class="page-sub">Who knows the most about Destiny. Scores arrive with the first game.</p>
        <div class="empty panel"><p>No scores yet.</p><p class="muted">Games are on their way. Scores will show up here once the first one is out.</p></div>
      </div>`;
    return false;
  }

  // One tab per game, or just the game's name when there is only one.
  let gameControlsMarkup = `<h2 class="boards-title">${escapeHtml(games[0].title)}</h2>`;
  if (games.length > 1) {
    const gameButtonsMarkup = games
      .map((game) => {
        return `<button class="mode-btn" type="button" role="tab" data-game="${escapeHtml(game.id)}">${escapeHtml(game.title)}</button>`;
      })
      .join("");
    gameControlsMarkup = `<div class="segmented" id="boardGames" role="tablist" aria-label="Game">${gameButtonsMarkup}</div>`;
  }
  const boardButtonsMarkup = Object.entries(BOARDS)
    .map(([boardKey, boardSpec]) => {
      return `<button class="mode-btn" type="button" role="tab" data-board="${boardKey}">${boardSpec.label}</button>`;
    })
    .join("");

  root.innerHTML = `
    <div class="boards stack">
      <header class="page-head"><div><p class="section-label">Leaderboards</p><h1 class="page-title">Leaderboards</h1></div></header>
      <p class="page-sub">Who knows the most about Destiny. Scores arrive with the first game.</p>
      <div class="boards-controls">
      ${gameControlsMarkup}
      <div class="segmented" id="boardKinds" role="tablist" aria-label="Board">${boardButtonsMarkup}</div>
      </div>
      <section class="panel">
        <h2 class="panel-head">Scores <span class="muted" id="boardNote"></span></h2>
        <div class="boards-body" id="boardBody" aria-live="polite"></div>
      </section>
    </div>`;
  hydrateIcons(root);
  return true;
}

// Marks the selected game tab and the selected board tab as active.
function paintTabs() {
  root.querySelectorAll("[data-game]").forEach((tabButton) => {
    const isSelected = tabButton.dataset.game === selectedGameId;
    tabButton.classList.toggle("active", isSelected);
    tabButton.setAttribute("aria-selected", String(isSelected));
  });
  root.querySelectorAll("[data-board]").forEach((tabButton) => {
    const isSelected = tabButton.dataset.board === selectedBoardKey;
    tabButton.classList.toggle("active", isSelected);
    tabButton.setAttribute("aria-selected", String(isSelected));
  });
}

// Builds the HTML table for a board kind (boardSpec) and its entries. The
// row for the player's own saved name is highlighted.
function table(boardSpec, entries) {
  const headerCellsMarkup = boardSpec.head
    .map((headingText) => {
      return `<th scope="col">${headingText}</th>`;
    })
    .join("");
  const bodyRowsMarkup = entries
    .map((entry) => {
      let rowAttributes = "";
      if (isYou(entry.name)) {
        rowAttributes = ' class="is-you" aria-label="Your name"';
      }
      const cellsMarkup = boardSpec
        .row(entry)
        .map((cellValue) => {
          return `<td>${escapeHtml(cellValue)}</td>`;
        })
        .join("");
      return `<tr${rowAttributes}>${cellsMarkup}</tr>`;
    })
    .join("");
  return `<div class="table-wrap"><table class="data-table board-table">
    <thead><tr>${headerCellsMarkup}</tr></thead>
    <tbody>${bodyRowsMarkup}</tbody>
  </table></div>`;
}

// The entries of the board last shown, kept so the highlight can move when
// the saved name changes without another request. null when there are none.
let lastEntries = null;

// Fetches the selected game's board from the API and shows it, with a
// loading message first and a "try again" button if the request fails. If
// the player picks another tab while it loads, the older answer is ignored.
async function load() {
  if (!root || !selectedGameId) {
    return;
  }
  paintTabs();
  const bodyElement = root.querySelector("#boardBody");
  const boardSpec = BOARDS[selectedBoardKey];
  root.querySelector("#boardNote").textContent = boardSpec.about;
  loadCounter += 1;
  const thisLoad = loadCounter;
  bodyElement.setAttribute("aria-busy", "true");
  bodyElement.innerHTML = `<p class="muted"><span class="spinner"></span> Loading</p>`;

  try {
    const data = await call("GET", `/api/leaderboard?game=${encodeURIComponent(selectedGameId)}&board=${selectedBoardKey}`);
    if (thisLoad !== loadCounter) {
      return;
    }
    lastEntries = data.entries;
    if (lastEntries === null || lastEntries === undefined) {
      lastEntries = [];
    }
    if (lastEntries.length) {
      bodyElement.innerHTML = table(boardSpec, lastEntries);
    } else {
      bodyElement.innerHTML = `<div class="empty"><p>No scores yet.</p><p class="muted">Games are on their way. Finish a ranked game and yours will be the first.</p></div>`;
    }
  } catch (error) {
    if (thisLoad !== loadCounter) {
      return;
    }
    lastEntries = null;
    let errorMessage = "";
    if (error.code === "offline") {
      errorMessage = "The leaderboards need a connection.";
    } else {
      errorMessage = errorText(error, "The leaderboards need a connection.");
    }
    bodyElement.innerHTML = `<div class="empty"><p>${escapeHtml(errorMessage)}</p><button class="btn btn-quiet small" type="button" data-retry><span data-icon="refresh"></span>Try again</button></div>`;
    hydrateIcons(bodyElement);
  } finally {
    if (thisLoad === loadCounter) {
      bodyElement.removeAttribute("aria-busy");
    }
  }
}

// Called once by app.js when the view is first needed: remembers the
// section element, listens for tab and retry clicks, and draws the frame.
export function mount(sectionElement) {
  root = sectionElement;
  sectionElement.addEventListener("click", (event) => {
    const gameTab = event.target.closest("[data-game]");
    const boardTab = event.target.closest("[data-board]");
    if (gameTab && gameTab.dataset.game !== selectedGameId) {
      selectedGameId = gameTab.dataset.game;
      load();
    } else if (boardTab && boardTab.dataset.board !== selectedBoardKey) {
      selectedBoardKey = boardTab.dataset.board;
      load();
    } else if (event.target.closest("[data-retry]")) {
      load();
    }
  });
  // A new saved name moves the highlight without another request.
  onSettingsChange(() => {
    if (!lastEntries || !root.isConnected) {
      return;
    }
    const bodyElement = root.querySelector("#boardBody");
    if (bodyElement && lastEntries.length) {
      bodyElement.innerHTML = table(BOARDS[selectedBoardKey], lastEntries);
    }
  });
  frame();
}

// Called by app.js each time the view is shown: redraws the frame and
// loads the board.
export function show() {
  if (!root) {
    return;
  }
  if (frame()) {
    load();
  }
}
