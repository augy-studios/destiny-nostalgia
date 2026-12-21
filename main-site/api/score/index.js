// GET /api/score?id=<id> -> a kept score page (see api/_lib/score-reply.js)
// The page "Share my score" made, public by id: anyone with the short link
// may open it, and it holds nothing about who played. Imports no game
// modules. A Destinillion Daily's prompts and answers are left out of the
// reply until the 17:00 UTC reset of that day, decided here on the server's
// clock, and the cache rules follow (scoreCacheHeader).

import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { scoreCacheHeader, scorePageReply } from "../_lib/score-reply.js";

export default endpoint("GET", async ({ request, response, query }) => {
  let id = "";
  if (query.id !== null && query.id !== undefined) {
    id = String(query.id);
  }
  if (!/^[A-Za-z0-9]{7}$/.test(id)) {
    throw new HttpError(400, "bad_id");
  }

  await limit(request, "score-read", 60, 120);

  const rows = await rest(`destinycorridors_score_links?id=eq.${id}&select=game,summary,hidden_parts,hidden_until`);
  let row;
  if (rows) {
    row = rows[0];
  }
  if (!row) {
    throw new HttpError(404, "not_found", "We couldn't find that score.");
  }

  const nowMilliseconds = Date.now();
  const reply = scorePageReply(row, nowMilliseconds);
  if (reply === null) {
    throw new HttpError(404, "not_found", "We couldn't find that score.");
  }
  response.setHeader("Cache-Control", scoreCacheHeader(reply, nowMilliseconds));
  return reply;
});
