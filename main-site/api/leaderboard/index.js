// GET /api/leaderboard?game=<id>&board=best|total|daily[&day=YYYY-MM-DD]
//   best  (default) -> { game, board, entries: [{ rank, name, score, turns, duration_ms }] }
//   total           -> { game, board, entries: [{ rank, name, total, games, best }] }
//   daily           -> { game, board, day, entries: [{ rank, name, score, turns, duration_ms }] }
// Public, no login, one row per name, the top 100, cached briefly at the edge.
// Only display names and scores are returned: no game ids, client keys or
// addresses are ever selected.
//
// The daily board is only for games with one shared set a day (DAILY_GAMES
// in api/_lib/daily.js): the games started in that day (17:00 UTC to 17:00
// UTC), each name's first entry of the day only, best score first. day is
// today when left out, and may go back BOARD_DAYS_BACK days. For a daily
// game the best board is each name's best single day and the total board
// adds up every day, because a name has one entry a day.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { BOARD_DAYS_BACK, dayOf, dayWindow, isDailyGame, shiftDay } from "../_lib/daily.js";

const ENTRY_LIMIT = 100;

// The most entries one day's board reads before it keeps each name's first.
const DAILY_ROWS_LIMIT = 5000;

// Each board: the database view to read, the query that picks its columns
// and order, and how one row becomes one entry.
const BOARDS = {
  best: {
    view: "destinycorridors_leaderboard_best",
    query: `select=name,score,turns,duration_ms&order=score.desc,created_at.asc&limit=${ENTRY_LIMIT}`,
    toEntry(row) {
      return { name: row.name, score: row.score, turns: row.turns, duration_ms: row.duration_ms };
    },
  },
  total: {
    view: "destinycorridors_leaderboard_total",
    query: `select=name,total,games,best&order=total.desc,games.asc,last_at.asc&limit=${ENTRY_LIMIT}`,
    toEntry(row) {
      // bigint sums arrive as numbers well within range.
      return { name: row.name, total: Number(row.total), games: row.games, best: row.best };
    },
  },
};

// The day a daily board asks for: "YYYY-MM-DD", today when left out, and
// from BOARD_DAYS_BACK days ago to today. Throws 400 bad_day otherwise.
function boardDay(value) {
  const today = dayOf();
  if (value === null || value === undefined || value === "") {
    return today;
  }
  const day = String(value);
  let isRealDay = true;
  try {
    dayWindow(day);
  } catch (error) {
    isRealDay = false;
  }
  if (!isRealDay || day > today || day < shiftDay(today, -BOARD_DAYS_BACK)) {
    throw new HttpError(400, "bad_day", `day is YYYY-MM-DD, from ${BOARD_DAYS_BACK} days ago to today.`);
  }
  return day;
}

// One day's board for a daily game: the entries of games started that day,
// each name's first entry only (lower case decides what is the same name),
// best score first and the earlier entry first on a tie, the top
// ENTRY_LIMIT. created_at decides order only and is never sent.
async function dailyEntries(game, day) {
  const dayTimes = dayWindow(day);
  let rows = await rest(
    `destinycorridors_leaderboard?game=eq.${game}` +
      `&started_at=gte.${dayTimes.start.toISOString()}&started_at=lt.${dayTimes.end.toISOString()}` +
      `&select=name,score,turns,duration_ms,created_at&order=created_at.asc,id.asc&limit=${DAILY_ROWS_LIMIT}`,
  );
  if (!Array.isArray(rows)) {
    rows = [];
  }
  const seenNames = new Set();
  const firstEntries = [];
  for (const row of rows) {
    const nameKey = String(row.name).toLowerCase();
    if (seenNames.has(nameKey)) {
      continue;
    }
    seenNames.add(nameKey);
    firstEntries.push(row);
  }
  firstEntries.sort((first, second) => {
    if (first.score !== second.score) {
      return second.score - first.score;
    }
    return Date.parse(first.created_at) - Date.parse(second.created_at);
  });
  return firstEntries.slice(0, ENTRY_LIMIT).map((row, index) => {
    return { rank: index + 1, name: row.name, score: row.score, turns: row.turns, duration_ms: row.duration_ms };
  });
}

export default endpoint("GET", async ({ response, query }) => {
  let game = "";
  if (query.game !== null && query.game !== undefined) {
    game = String(query.game);
  }
  if (!/^[a-z0-9-]{2,40}$/.test(game)) {
    throw new HttpError(400, "bad_game", "Pick a game.");
  }
  let board = query.board;
  if (board === null || board === undefined) {
    board = "best";
  }
  if (board === "daily") {
    if (!isDailyGame(game)) {
      throw new HttpError(400, "bad_board", "That game has no daily board.");
    }
    const day = boardDay(query.day);
    const dailyBoardEntries = await dailyEntries(game, day);
    response.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
    return { game, board, day, entries: dailyBoardEntries };
  }
  if (!Object.hasOwn(BOARDS, board)) {
    throw new HttpError(400, "bad_board", "board is best, total or daily.");
  }
  const boardSpec = BOARDS[board];

  let rows = await rest(`${boardSpec.view}?game=eq.${game}&${boardSpec.query}`);
  if (rows === null || rows === undefined) {
    rows = [];
  }
  response.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
  const entries = rows.map((row, index) => {
    return { rank: index + 1, ...boardSpec.toEntry(row) };
  });
  return { game, board, entries };
});
