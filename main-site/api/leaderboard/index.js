// GET /api/leaderboard?game=<id>&board=best|total
//   best  (default) -> { game, board, entries: [{ rank, name, score, turns, duration_ms }] }
//   total           -> { game, board, entries: [{ rank, name, total, games, best }] }
// Public, no login, one row per name, the top 100, cached briefly at the edge.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";

const LIMIT = 100;

const BOARDS = {
  best: {
    view: "destinycorridors_leaderboard_best",
    query: `select=name,score,turns,duration_ms&order=score.desc,created_at.asc&limit=${LIMIT}`,
    row: (r) => ({ name: r.name, score: r.score, turns: r.turns, duration_ms: r.duration_ms }),
  },
  total: {
    view: "destinycorridors_leaderboard_total",
    query: `select=name,total,games,best&order=total.desc,games.asc,last_at.asc&limit=${LIMIT}`,
    // bigint sums arrive as numbers well within range.
    row: (r) => ({ name: r.name, total: Number(r.total), games: r.games, best: r.best }),
  },
};

export default endpoint("GET", async ({ req, res }) => {
  const game = String(req.query?.game ?? "");
  if (!/^[a-z0-9-]{2,40}$/.test(game)) throw new HttpError(400, "bad_game", "Pick a game.");
  const board = req.query?.board ?? "best";
  const spec = BOARDS[board];
  if (!spec) throw new HttpError(400, "bad_board", "board is best or total.");

  const rows = await rest(`${spec.view}?game=eq.${game}&${spec.query}`);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=60");
  return { game, board, entries: (rows ?? []).map((r, i) => ({ rank: i + 1, ...spec.row(r) })) };
});
