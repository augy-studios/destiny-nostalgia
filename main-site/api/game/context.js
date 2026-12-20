// GET /api/game/context?game=<id>&seed=<seed> -> { seed, context }
// What a game needs to be set up (its questions, say), for a seed, without a
// start ticket: the party lobby's host fetches it and hands it to every
// player. Nothing is stored, and a game started this way is never ranked.

import { endpoint, limit } from "../_lib/http.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";

export default endpoint("GET", async ({ req, res, query }) => {
  const def = gameOf(query.game);
  const seed = seedFor(def, String(query.seed ?? ""));
  await limit(req, "context", 60, 60);
  const context = cleanContext(typeof def.serverContext === "function" ? await def.serverContext(seed) : {});
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return { seed: seed.text, context };
});
