// GET /api/score?id=<id> -> a kept score page (see api/_lib/score-reply.js)
// The page "Share my score" made, public by id: anyone with the short link
// may open it, and it holds nothing about who played. A Destinillion Daily's
// prompts and answers are left out of the reply until the 17:00 UTC reset of
// that day, decided here on the server's clock, and the cache rules follow
// (scoreCacheHeader). A kept page's context holds raw picture paths, as every
// stored context does; the reply carries picture tokens instead, as
// GET /api/replay does, so no Bungie or wiki address ever reaches the page.

import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { scoreCacheHeader, scorePageReply } from "../_lib/score-reply.js";
import { contextForBrowser } from "../_lib/picture-token.js";
import { getGame } from "../../js/games/index.js";

// The context a plain score page's reply carries: every picture path turned
// into a token by the game's own mapPictures hook. A game this build does not
// have any more cannot say where its pictures are, so its context is left out
// (the page says it doesn't know the game anyway).
function browserContext(gameId, context) {
  const definition = getGame(gameId);
  if (definition === null || definition === undefined) {
    return {};
  }
  if (context === null || context === undefined) {
    return {};
  }
  return contextForBrowser(definition, context);
}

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
  if (reply.kind === "engine") {
    reply.context = browserContext(reply.game, reply.context);
  }
  response.setHeader("Cache-Control", scoreCacheHeader(reply, nowMilliseconds));
  return reply;
});
