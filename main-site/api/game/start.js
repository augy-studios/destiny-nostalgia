// POST /api/game/start  { client_key, game, seed? }
//   -> { game_id, seed, context, started_at }
// The start ticket. A game can only go on the leaderboard if it began here,
// which gives it a start time no browser can move. With no seed the server
// picks one; a pasted seed is playable but never ranked. Games started
// offline play the same, they just have no ticket.
//
// The new game row is tied to the browser's client_key, which is what later
// lets only that browser finish and submit it.

import { endpoint, HttpError, clientKey, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";
import { newSeed } from "../../js/engine/seed.js";

export default endpoint("POST", async ({ request, body }) => {
  const key = clientKey(body.client_key);
  const gameDefinition = gameOf(body.game);

  const isCustomSeed = body.seed !== null && body.seed !== undefined && body.seed !== "";
  let seed;
  if (isCustomSeed) {
    seed = seedFor(gameDefinition, body.seed);
  } else {
    seed = newSeed(gameDefinition.code);
  }

  await limit(request, "start", 600, 60);

  // What the game needs from the server to be set up, e.g. which questions.
  let rawContext = {};
  if (typeof gameDefinition.serverContext === "function") {
    rawContext = await gameDefinition.serverContext(seed);
  }
  const context = cleanContext(rawContext);

  // Only the id and start time are asked back from the new row.
  const createdRows = await rest("destinycorridors_games?select=id,started_at", {
    method: "POST",
    prefer: "return=representation",
    body: {
      game: gameDefinition.id,
      rules_version: gameDefinition.rulesVersion,
      seed: seed.text,
      custom_seed: isCustomSeed,
      context,
      client_key: key,
    },
  });
  let row;
  if (createdRows) {
    row = createdRows[0];
  }
  if (!row) {
    throw new HttpError(502, "upstream");
  }

  maybePrune();
  return { game_id: row.id, seed: seed.text, context, started_at: row.started_at };
});
