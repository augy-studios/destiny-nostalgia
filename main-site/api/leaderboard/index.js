// GET /api/leaderboard?game=<id>&board=best|total
//   best  (default) -> { game, board, entries: [{ rank, name, score, turns, duration_ms }] }
//   total           -> { game, board, entries: [{ rank, name, total, games, best }] }
// Public, no login, one row per name, the top 100, cached briefly at the edge.
// Only display names and scores are returned: no game ids, client keys or
// addresses are ever selected.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";

const ENTRY_LIMIT = 100;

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
  if (!Object.hasOwn(BOARDS, board)) {
    throw new HttpError(400, "bad_board", "board is best or total.");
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
