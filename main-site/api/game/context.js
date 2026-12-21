// GET /api/game/context?game=<id>&seed=<seed> -> { seed, context }
// What a game needs to be set up (its questions, say), for a seed, without a
// start ticket: the party lobby's host fetches it and hands it to every
// player. Nothing is stored, and a game started this way is never ranked.
// It belongs to no one: it is built from the seed and public game data.
// Pictures in it are picture tokens, never raw addresses (picture-token.js);
// tokens are the same every time, so the edge cache stays valid.

import { endpoint, limit } from "../_lib/http.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";
import { contextForBrowser } from "../_lib/picture-token.js";

export default endpoint("GET", async ({ request, response, query }) => {
  const gameDefinition = gameOf(query.game);
  let seedText = "";
  if (query.seed !== null && query.seed !== undefined) {
    seedText = String(query.seed);
  }
  const seed = seedFor(gameDefinition, seedText);
  await limit(request, "context", 60, 60);
  let rawContext = {};
  if (typeof gameDefinition.serverContext === "function") {
    rawContext = await gameDefinition.serverContext(seed);
  }
  const context = cleanContext(rawContext);
  response.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return { seed: seed.text, context: contextForBrowser(gameDefinition, context) };
});
