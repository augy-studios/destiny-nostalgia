// POST /api/leaderboard/submit  { game_id, client_key, name }
//   -> { name, score, turns, duration_ms, rank, best_score, total, games, total_rank }
// Puts a game the server has already verified (api/game/finish) on the board.
// The score comes from the stored row, never from the request. Whether the
// game may be ranked at all, and the overlap check, live in the SQL function,
// which also refuses a client_key that did not start the game. The game row
// is read only with the matching client_key, so nobody else's score is seen.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { cleanName } from "../_lib/names.js";
import { rest, callRemoteProcedure } from "../_lib/supabase.js";

// Each refusal the SQL function can give: [HTTP status, message].
const REFUSALS = {
  not_found: [404, "That game does not exist."],
  not_yours: [403, "That game was started in a different browser."],
  unfinished: [409, "That game has not been finished and checked yet."],
  custom_seed: [409, "Games played from a pasted seed are not ranked."],
  already_submitted: [409, "That game is already on the leaderboard."],
  expired: [410, "That game finished more than an hour ago. Play again to rank a score."],
  overlap: [409, "That game was played at the same time as another one already on the leaderboard under this name."],
};

// The value, or null when it is missing.
function valueOrNull(value) {
  if (value === null || value === undefined) {
    return null;
  }
  return value;
}

export default endpoint("POST", async ({ request, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);
  const name = cleanName(body.name);

  await limit(request, "submit", 600, 30);

  // Only this browser's own game (matching client_key) can be read.
  const gameRows = await rest(
    `destinycorridors_games?id=eq.${id}&client_key=eq.${key}&select=score,turns,duration_ms`,
  );
  let game;
  if (gameRows) {
    game = gameRows[0];
  }
  const submitRows = await callRemoteProcedure("destinycorridors_submit", { p_game_id: id, p_client_key: key, p_name: name });
  let row;
  if (submitRows) {
    row = submitRows[0];
  }
  let status;
  if (row) {
    status = row.status;
  }
  if (status !== "ok") {
    const knownRefusal = REFUSALS[status];
    if (knownRefusal) {
      throw new HttpError(knownRefusal[0], status, knownRefusal[1]);
    }
    throw new HttpError(500, "server", "Could not submit.");
  }

  let score = null;
  let turns = null;
  let durationMilliseconds = null;
  if (game) {
    score = valueOrNull(game.score);
    turns = valueOrNull(game.turns);
    durationMilliseconds = valueOrNull(game.duration_ms);
  }
  return {
    name,
    score,
    turns,
    duration_ms: durationMilliseconds,
    rank: Number(row.rank),
    best_score: row.best_score,
    total: Number(row.total),
    games: row.games,
    total_rank: Number(row.total_rank),
  };
});
