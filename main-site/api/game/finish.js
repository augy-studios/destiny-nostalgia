// POST /api/game/finish  { game_id, client_key, log }
//   -> { score, breakdown, ranked }
// Sent the moment a game ends, so the clock stops then and not whenever the
// player gets round to submitting. The server replays the log, checks it, and
// stores the score it worked out itself; the browser's own figure is never
// asked for. log is the packed text from js/engine/record.js (an array of
// entries is accepted too).

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { gameOf, judge, readLog, seedFor } from "../_lib/verify.js";

const EXPIRES_MS = 6 * 60 * 60 * 1000;

export default endpoint("POST", async ({ req, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);

  await limit(req, "finish", 600, 60);

  const [game] = (await rest(`destinycorridors_games?id=eq.${id}&select=*`)) ?? [];
  if (!game) throw new HttpError(404, "not_found", "That game does not exist.");
  if (game.client_key !== key) throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  if (game.finished_at) throw new HttpError(409, "already_finished", "That game is already finished.");
  const elapsedMs = Date.now() - Date.parse(game.started_at);
  if (elapsedMs > EXPIRES_MS) throw new HttpError(410, "expired", "That game started more than 6 hours ago.");

  const def = gameOf(game.game);
  if (def.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game was updated while you played. Start a new one.");
  }
  const seed = seedFor(def, game.seed);
  const { log, packed } = await readLog(body.log);
  const { summary, result } = judge(def, seed, game.context, log, elapsedMs);

  // Only the first finish counts: the row must still be unfinished.
  const rows = await rest(`destinycorridors_games?id=eq.${id}&finished_at=is.null`, {
    method: "PATCH",
    prefer: "return=representation",
    body: {
      finished_at: new Date().toISOString(),
      log: packed,
      score: result.score,
      turns: result.turnCount,
      duration_ms: summary.durationMs,
      undos: summary.undos,
      verified: true,
    },
  });
  if (!rows?.length) throw new HttpError(409, "already_finished", "That game is already finished.");

  return { score: result.score, breakdown: result, ranked: !game.custom_seed };
});
