// POST /api/game/start  { client_key, game, seed? }
//   -> { game_id, seed, custom_seed, context, started_at }
// The start ticket. A game can only go on the leaderboard if it began here,
// which gives it a start time no browser can move. With no seed the server
// picks one; a pasted seed is playable but never ranked. Games started
// offline play the same, they just have no ticket.

import { endpoint, HttpError, clientKey, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";
import { newSeed } from "../../js/engine/seed.js";

export default endpoint("POST", async ({ req, body }) => {
  const key = clientKey(body.client_key);
  const def = gameOf(body.game);

  const custom = body.seed != null && body.seed !== "";
  const seed = custom ? seedFor(def, body.seed) : newSeed(def.code);

  await limit(req, "start", 600, 60);

  // What the game needs from the server to be set up, e.g. which questions.
  const context = cleanContext(typeof def.serverContext === "function" ? await def.serverContext(seed) : {});

  const [row] =
    (await rest("destinycorridors_games", {
      method: "POST",
      prefer: "return=representation",
      body: {
        game: def.id,
        rules_version: def.rulesVersion,
        seed: seed.text,
        custom_seed: custom,
        context,
        client_key: key,
      },
    })) ?? [];
  if (!row) throw new HttpError(502, "upstream");

  maybePrune();
  return { game_id: row.id, seed: seed.text, custom_seed: custom, context, started_at: row.started_at };
});
