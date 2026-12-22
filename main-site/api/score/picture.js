// GET /api/score/picture?id=<score page id>: the picture a shared Soundtrack
// score shows in a chat or a social post (api/_lib/score-picture.js), drawn
// from the game that was kept. api/page.js puts its address in the page.
//
// A kept score never changes, so a picture is kept at the edge for a year;
// `v` only changes the address when the picture's look does. When a picture
// can't be drawn, the reply sends the reader on to the game's usual one, so a
// shared link never shows a broken picture. Errors are JSON: 405 for any
// method but GET or HEAD, 400 for a bad id, 404 for a score that isn't there
// or a game that has no such picture.

import { configured, rest } from "../_lib/supabase.js";
import { gameOf, readLog, replayLog, seedFor } from "../_lib/verify.js";
import { pictureBytes, pictureFacts } from "../_lib/score-picture.js";

const SHORT_CACHE = "public, s-maxage=300";
const LONG_CACHE = "public, max-age=86400, s-maxage=31536000, immutable";
const PICTURE_GAME = "soundtrack";

// Sends a JSON error with the given status and cache rule.
function sendError(response, status, code, cacheRule) {
  response.setHeader("Cache-Control", cacheRule);
  response.status(status).json({ error: code });
}

// Plays a kept game again and draws its card.
async function drawScore(definition, summary) {
  const { log } = await readLog(summary.packed);
  const { result, state } = replayLog(definition, seedFor(definition, summary.seed), summary.context, log);
  if (result === null) {
    throw new Error("score picture: the kept game is not finished");
  }
  return pictureBytes(pictureFacts(summary, state));
}

export default async function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendError(response, 405, "method_not_allowed", "no-store");
    return;
  }
  if (!configured()) {
    sendError(response, 503, "not_configured", "no-store");
    return;
  }
  let id = "";
  if (request.query && typeof request.query.id === "string") {
    id = request.query.id;
  }
  if (!/^[A-Za-z0-9]{7}$/.test(id)) {
    sendError(response, 400, "bad_id", SHORT_CACHE);
    return;
  }

  const definition = gameOf(PICTURE_GAME);
  try {
    const rows = await rest(`destinycorridors_score_links?id=eq.${id}&game=eq.${PICTURE_GAME}&select=summary&limit=1`);
    if (!Array.isArray(rows) || rows.length === 0) {
      sendError(response, 404, "not_found", SHORT_CACHE);
      return;
    }
    const bytes = await drawScore(definition, rows[0].summary);
    response.setHeader("Content-Type", "image/png");
    response.setHeader("Content-Length", String(bytes.length));
    response.setHeader("Cache-Control", LONG_CACHE);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.status(200).send(bytes);
  } catch (error) {
    console.error(error);
    response.setHeader("Cache-Control", SHORT_CACHE);
    response.redirect(302, definition.art);
  }
}
