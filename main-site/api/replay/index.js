// GET /api/replay?id=<id> -> { game, seed, context, packed }
// A replay kept by /api/replay/save. Public by id: anyone with the short link
// may watch it, and it holds nothing about who played. Kept replays never
// change, so the answer is cached at the edge for a long time. A stored
// context holds raw picture paths; the reply carries picture tokens instead.

import { endpoint, HttpError } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { gameOf } from "../_lib/verify.js";
import { contextForBrowser } from "../_lib/picture-token.js";

export default endpoint("GET", async ({ response, query }) => {
  let id = "";
  if (query.id !== null && query.id !== undefined) {
    id = String(query.id);
  }
  if (!/^[A-Za-z0-9]{7}$/.test(id)) {
    throw new HttpError(400, "bad_id");
  }

  const rows = await rest(`destinycorridors_replays?id=eq.${id}&select=game,seed,context,packed`);
  let row;
  if (rows) {
    row = rows[0];
  }
  if (!row) {
    throw new HttpError(404, "not_found", "Couldn't find that replay.");
  }

  response.setHeader("Cache-Control", "public, max-age=3600, s-maxage=31536000, immutable");
  let context = row.context;
  if (context === null || context === undefined) {
    context = {};
  }
  return { game: row.game, seed: row.seed, context: contextForBrowser(gameOf(row.game), context), packed: row.packed };
});
