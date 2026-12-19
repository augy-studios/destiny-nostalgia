// POST /api/leaderboard/submit  { game_id, client_key, name }
//   -> { name, score, turns, duration_ms, rank, best_score, total, games, total_rank }
// Puts a game the server has already verified (api/game/finish) on the board.
// The score comes from the stored row, never from the request. Whether the
// game may be ranked at all, and the overlap check, live in the SQL function.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { cleanName } from "../_lib/names.js";
import { rest, rpc } from "../_lib/supabase.js";

const REFUSALS = {
  not_found: [404, "That game does not exist."],
  not_yours: [403, "That game was started in a different browser."],
  unfinished: [409, "That game has not been finished and checked yet."],
  custom_seed: [409, "Games played from a pasted seed are not ranked."],
  already_submitted: [409, "That game is already on the leaderboard."],
  expired: [410, "That game finished more than an hour ago. Play again to rank a score."],
  overlap: [409, "That game was played at the same time as another one already on the leaderboard under this name."],
};

export default endpoint("POST", async ({ req, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);
  const name = cleanName(body.name);

  await limit(req, "submit", 600, 30);

  const [game] = (await rest(`destinycorridors_games?id=eq.${id}&select=score,turns,duration_ms`)) ?? [];
  const [row] = (await rpc("destinycorridors_submit", { p_game_id: id, p_client_key: key, p_name: name })) ?? [];
  if (row?.status !== "ok") {
    const known = REFUSALS[row?.status];
    throw new HttpError(known ? known[0] : 500, known ? row.status : "server", known ? known[1] : "Could not submit.");
  }

  return {
    name,
    score: game?.score ?? null,
    turns: game?.turns ?? null,
    duration_ms: game?.duration_ms ?? null,
    rank: Number(row.rank),
    best_score: row.best_score,
    total: Number(row.total),
    games: row.games,
    total_rank: Number(row.total_rank),
  };
});
