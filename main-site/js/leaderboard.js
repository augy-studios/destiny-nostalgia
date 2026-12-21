// The boards view (#view-boards): one tab per ranked game from the registry
// (games marked `unranked` have no board), then that game's board tabs:
// "Best" (each name's single best game) and "Total" (every game added up),
// and, for a game with a daily set (its `boards` list holds "daily"),
// "Today" and "Yesterday" first (each name's first run of that day's set).
// Names are one row each; the name saved in the settings is highlighted.
// The address can ask for a game and a board: /boards?game=<id>&board=daily.

import { call, errorText } from "./api.js";
import { getSettings, onSettingsChange } from "./settings.js";
import { escapeHtml, formatDay, formatMilliseconds, hydrateIcons } from "./ui.js";
import { listGames } from "./games/index.js";

// The board tabs. `board` is the API's board name (and `daysBack` the day
// asked for: 0 today, 1 yesterday), `head` is the column titles, and `row`
// turns one entry from the API into the cell values for its table row. The
// entry fields (rank, name, score, turns, duration_ms, total, games, best)
// are the names the API sends, so they are kept as they are. `dailyAbout` is
// the note for a game with a daily set, where each game is one day's run.
const BOARDS = {
  today: {
    label: "Today",
    board: "daily",
    daysBack: 0,
    about: "Each name's first run today.",
    head: ["#", "Name", "Score", "Turns", "Time"],
    row: (entry) => {
      return [entry.rank, entry.name, entry.score.toLocaleString(), entry.turns, formatMilliseconds(entry.duration_ms)];
    },
  },
  yesterday: {
    label: "Yesterday",
    board: "daily",
    daysBack: 1,
    about: "Each name's first run yesterday.",
    head: ["#", "Name", "Score", "Turns", "Time"],
    row: (entry) => {
      return [entry.rank, entry.name, entry.score.toLocaleString(), entry.turns, formatMilliseconds(entry.duration_ms)];
    },
  },
  best: {
    label: "Best",
    board: "best",
    about: "Each name's best game.",
    dailyAbout: "Each name's best day.",
    head: ["#", "Name", "Score", "Turns", "Time"],
    row: (entry) => {
      return [entry.rank, entry.name, entry.score.toLocaleString(), entry.turns, formatMilliseconds(entry.duration_ms)];
    },
  },
  total: {
    label: "Total",
    board: "total",
    about: "All of a name's ranked games added together.",
    dailyAbout: "All of a name's daily runs added together.",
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
// The key of the board tab showing: a key of BOARDS.
let selectedBoardKey = "best";
// The board the address last asked for (/boards?board=daily), applied once.
let lastRequestedBoard = null;
// Today's daily set as the API last named it ("YYYY-MM-DD"), or null, and
// when that was (milliseconds), so a page left open over a reset asks again.
let knownToday = null;
let knownTodayTime = 0;
// How long a known "today" is trusted.
const KNOWN_TODAY_MILLISECONDS = 10 * 60 * 1000;

// Remembers the day the API named as today's.
function rememberToday(day) {
  knownToday = day;
  knownTodayTime = Date.now();
}
// Counts loads, so a slow answer from an older load can be ignored.
let loadCounter = 0;

// The games that have boards: every game but the never-ranked ones.
function rankedGames() {
  return listGames().filter((game) => {
    return !game.unranked;
  });
}

// The board tabs a game offers, as keys of BOARDS. A game lists its boards
// (`boards: ["daily", "best", "total"]`); "daily" is the Today and Yesterday
// tabs. The default is Best and Total.
function boardKeysFor(game) {
  let boardNames = ["best", "total"];
  if (game && Array.isArray(game.boards) && game.boards.length > 0) {
    boardNames = game.boards;
  }
  const keys = [];
  for (const boardName of boardNames) {
    if (boardName === "daily") {
      keys.push("today", "yesterday");
    } else if (Object.hasOwn(BOARDS, boardName)) {
      keys.push(boardName);
    }
  }
  return keys;
}

// The game whose board is showing, or null.
function selectedGame() {
  const found = rankedGames().find((game) => {
    return game.id === selectedGameId;
  });
  if (found === undefined) {
    return null;
  }
  return found;
}

// Keeps the selected board tab one the selected game offers, falling back to
// the game's first tab (Today, for a game with a daily set).
function settleBoardKey() {
  const keys = boardKeysFor(selectedGame());
  if (!keys.includes(selectedBoardKey) && keys.length > 0) {
    selectedBoardKey = keys[0];
  }
}

// The day before a day: "2026-12-19" for "2026-12-20".
function previousDay(day) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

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
  const games = rankedGames();
  const addressParameters = new URLSearchParams(location.search);
  const requestedGameId = addressParameters.get("game");
  const requestedBoard = addressParameters.get("board");
  if (requestedGameId !== lastRequestedGameId || requestedBoard !== lastRequestedBoard) {
    lastRequestedGameId = requestedGameId;
    lastRequestedBoard = requestedBoard;
    const isKnownGame = games.some((game) => {
      return game.id === requestedGameId;
    });
    if (isKnownGame) {
      selectedGameId = requestedGameId;
      // A game asked for opens on its first board, unless a board is asked for too.
      selectedBoardKey = "";
      if (requestedBoard === "daily") {
        selectedBoardKey = "today";
      } else if (requestedBoard !== null && Object.hasOwn(BOARDS, requestedBoard)) {
        selectedBoardKey = requestedBoard;
      }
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
        <p class="page-sub">See who knows Destiny best.</p>
        <div class="empty panel"><p>No scores yet.</p><p class="muted">Games are on their way, and scores will show up here once the first one's out.</p></div>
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
  settleBoardKey();
  const boardButtonsMarkup = boardKeysFor(selectedGame())
    .map((boardKey) => {
      return `<button class="mode-btn" type="button" role="tab" data-board="${boardKey}">${BOARDS[boardKey].label}</button>`;
    })
    .join("");

  root.innerHTML = `
    <div class="boards stack">
      <header class="page-head"><div><p class="section-label">Leaderboards</p><h1 class="page-title">Leaderboards</h1></div></header>
      <p class="page-sub">See who knows Destiny best.</p>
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

// Redraws the board tabs for the selected game (games offer different tabs).
function paintBoardTabs() {
  const boardTabs = root.querySelector("#boardKinds");
  if (!boardTabs) {
    return;
  }
  settleBoardKey();
  boardTabs.innerHTML = boardKeysFor(selectedGame())
    .map((boardKey) => {
      return `<button class="mode-btn" type="button" role="tab" data-board="${boardKey}">${BOARDS[boardKey].label}</button>`;
    })
    .join("");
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

// A board's column titles for a game: a game that names its score
// (definition.scoreLabel, such as Destinillion's "Distance") shows that name
// for "Score", and "Total distance" for "Total" (from scoreNoun). A game with
// a unit (definition.scoreUnit, Destinillion's "million km") puts it in the
// heading of every score column, so the cells keep bare numbers.
function headFor(boardSpec, game) {
  let scoreLabel = "Score";
  let totalLabel = "Total";
  let bestLabel = "Best";
  if (game && typeof game.scoreLabel === "string" && game.scoreLabel !== "") {
    scoreLabel = game.scoreLabel;
  }
  if (game && typeof game.scoreNoun === "string" && game.scoreNoun !== "") {
    totalLabel = `Total ${game.scoreNoun}`;
  }
  if (game && typeof game.scoreUnit === "string" && game.scoreUnit !== "") {
    scoreLabel = `${scoreLabel} (${game.scoreUnit})`;
    totalLabel = `${totalLabel} (${game.scoreUnit})`;
    bestLabel = `${bestLabel} (${game.scoreUnit})`;
  }
  return boardSpec.head.map((headingText) => {
    if (headingText === "Score") {
      return scoreLabel;
    }
    if (headingText === "Total") {
      return totalLabel;
    }
    if (headingText === "Best") {
      return bestLabel;
    }
    return headingText;
  });
}

// Builds the HTML table for a board kind (boardSpec) and its entries, for
// the game the board belongs to. The row for the player's own saved name is
// highlighted.
function table(boardSpec, entries, game) {
  const headerCellsMarkup = headFor(boardSpec, game)
    .map((headingText) => {
      return `<th scope="col">${escapeHtml(headingText)}</th>`;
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

// The API address for a board tab of a game. A past day's board needs the
// day, worked out from today's (which the API names in its answer, so it is
// fetched first when not yet known).
async function boardPath(gameId, boardSpec) {
  let path = `/api/leaderboard?game=${encodeURIComponent(gameId)}&board=${boardSpec.board}`;
  if (boardSpec.board !== "daily" || !boardSpec.daysBack) {
    return path;
  }
  if (knownToday === null || Date.now() - knownTodayTime > KNOWN_TODAY_MILLISECONDS) {
    const todayData = await call("GET", path);
    if (todayData && typeof todayData.day === "string") {
      rememberToday(todayData.day);
    }
  }
  if (knownToday === null) {
    return path;
  }
  let day = knownToday;
  for (let step = 0; step < boardSpec.daysBack; step += 1) {
    day = previousDay(day);
  }
  path = `${path}&day=${encodeURIComponent(day)}`;
  return path;
}

// The note beside "Scores" (inside its heading, so kept to one short
// phrase): what the board counts, and for a daily board, which day's set it
// is.
function boardNote(boardSpec, game, day) {
  let note = boardSpec.about;
  if (game && game.daily && boardSpec.dailyAbout) {
    note = boardSpec.dailyAbout;
  }
  if (boardSpec.board === "daily" && typeof day === "string") {
    note = `Each name's first run on the ${formatDay(day)} set.`;
  }
  return note;
}

// Fetches the selected game's board from the API and shows it, with a
// loading message first and a "try again" button if the request fails. If
// the player picks another tab while it loads, the older answer is ignored.
async function load() {
  if (!root || !selectedGameId) {
    return;
  }
  settleBoardKey();
  paintTabs();
  const bodyElement = root.querySelector("#boardBody");
  const boardSpec = BOARDS[selectedBoardKey];
  const game = selectedGame();
  const noteElement = root.querySelector("#boardNote");
  noteElement.textContent = boardNote(boardSpec, game, null);
  loadCounter += 1;
  const thisLoad = loadCounter;
  bodyElement.setAttribute("aria-busy", "true");
  bodyElement.innerHTML = `<p class="muted"><span class="spinner"></span> Loading</p>`;

  try {
    const path = await boardPath(selectedGameId, boardSpec);
    if (thisLoad !== loadCounter) {
      return;
    }
    const data = await call("GET", path);
    if (thisLoad !== loadCounter) {
      return;
    }
    if (boardSpec.board === "daily" && data && typeof data.day === "string") {
      if (!boardSpec.daysBack) {
        rememberToday(data.day);
      }
      noteElement.textContent = boardNote(boardSpec, game, data.day);
    }
    lastEntries = data.entries;
    if (lastEntries === null || lastEntries === undefined) {
      lastEntries = [];
    }
    if (lastEntries.length) {
      bodyElement.innerHTML = table(boardSpec, lastEntries, game);
    } else if (boardSpec.board === "daily") {
      bodyElement.innerHTML = `<div class="empty"><p>No scores for this set yet.</p><p class="muted">Play the day's set and add your score to be the first.</p></div>`;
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
      errorMessage = "You need a connection to see the leaderboards.";
    } else {
      errorMessage = errorText(error, "You need a connection to see the leaderboards.");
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
      paintBoardTabs();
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
      bodyElement.innerHTML = table(BOARDS[selectedBoardKey], lastEntries, selectedGame());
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
