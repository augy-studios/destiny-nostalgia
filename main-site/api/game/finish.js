// POST /api/game/finish  { game_id, client_key, log }
//   -> { score, breakdown, ranked }
// Sent the moment a game ends, so the clock stops then and not whenever the
// player gets round to submitting. The server replays the log, checks it, and
// stores the score it worked out itself; the browser's own figure is never
// asked for. log is the packed text from js/engine/record.js (an array of
// entries is accepted too).
//
// Only the browser that started the game (same client_key) may finish it.
// Only the columns needed to check the game are read, and the reply carries
// only the score and the working the score page shows.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { gameOf, judge, readLog, seedFor } from "../_lib/verify.js";

const EXPIRES_MILLISECONDS = 6 * 60 * 60 * 1000;

// The score working the page shows: totals, and for each turn only the
// points table's columns. Undo counts and other internals stay on the server.
// `ms` and `durationMs` keep their short names: they are JSON fields the
// browser reads (older cached pages too), so they must not change.
function presentBreakdown(result) {
  const turns = result.turns.map((turn) => {
    return {
      turn: turn.turn,
      base: turn.base,
      ms: turn.ms,
      progress: turn.progress,
      speed: turn.speed,
      points: turn.points,
    };
  });
  return {
    score: result.score,
    sum: result.sum,
    length: result.length,
    pace: result.pace,
    turns,
    durationMs: result.durationMs,
    turnCount: result.turnCount,
  };
}

export default endpoint("POST", async ({ request, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);

  await limit(request, "finish", 600, 60);

  const games = await rest(
    `destinycorridors_games?id=eq.${id}` +
      "&select=client_key,finished_at,started_at,game,rules_version,seed,context,custom_seed",
  );
  let game;
  if (games) {
    game = games[0];
  }
  if (!game) {
    throw new HttpError(404, "not_found", "That game does not exist.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  }
  if (game.finished_at) {
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }
  const elapsedMilliseconds = Date.now() - Date.parse(game.started_at);
  if (elapsedMilliseconds > EXPIRES_MILLISECONDS) {
    throw new HttpError(410, "expired", "That game started more than 6 hours ago.");
  }

  const gameDefinition = gameOf(game.game);
  if (gameDefinition.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game was updated while you played. Start a new one.");
  }
  const seed = seedFor(gameDefinition, game.seed);
  const { log, packed } = await readLog(body.log);
  const { summary, result } = judge(gameDefinition, seed, game.context, log, elapsedMilliseconds);

  // Only the first finish counts: the row must still be unfinished, and it
  // must still belong to this browser. Only the id is asked back, never the
  // stored row.
  const updatedRows = await rest(`destinycorridors_games?id=eq.${id}&client_key=eq.${key}&finished_at=is.null&select=id`, {
    method: "PATCH",
    prefer: "return=representation",
    body: {
      finished_at: new Date().toISOString(),
      log: packed,
      score: result.score,
      turns: result.turnCount,
      duration_ms: summary.durationMilliseconds,
      undos: summary.undos,
      verified: true,
    },
  });
  if (!updatedRows || !updatedRows.length) {
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }

  return { score: result.score, breakdown: presentBreakdown(result), ranked: !game.custom_seed };
});
