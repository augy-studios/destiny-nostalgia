// The picture a shared link shows in a chat or a social post, drawn for that
// one game or fishing trip. api/page.js puts its address in the page.
//
//   GET /api/score/picture?id=<score page id>
//       A kept score, of any game (api/_lib/score-cards.js).
//   GET /api/score/picture?trip=<trip code>
//       A fishing trip. The code holds the whole trip (js/fishing/trip.js),
//       so nothing is read from the database.
//
// Neither ever changes, so a picture is kept at the edge for a year; `v` only
// changes the address when the pictures' look does. When one can't be drawn,
// the reply sends the reader on to the game's usual picture, so a shared link
// never shows a broken one. Errors are JSON: 405 for any method but GET or
// HEAD, 400 for a bad id or code, 404 for a score that isn't there.

import { configured, rest } from "../_lib/supabase.js";
import { readLog, replayLog, seedFor } from "../_lib/verify.js";
import { scoreCard, tripCard } from "../_lib/score-cards.js";
import { pictureBytes } from "../_lib/score-picture.js";
import { readTrip } from "../../js/fishing/trip.js";
import { getGame } from "../../js/games/index.js";

const SHORT_CACHE = "public, s-maxage=300";
const LONG_CACHE = "public, max-age=86400, s-maxage=31536000, immutable";
const FISHING_PICTURE = "/images/games/fishing.webp";
const SITE_PICTURE = "/DCT-main-v2.png";

// Sends a JSON error with the given status and cache rule.
function sendError(response, status, code, cacheRule) {
  response.setHeader("Cache-Control", cacheRule);
  response.status(status).json({ error: code });
}

// Draws the card makeCard gives and sends it, or sends the reader on to
// `usualPicture` when that fails.
async function sendCard(response, usualPicture, makeCard) {
  try {
    const card = await makeCard();
    if (card === null) {
      throw new Error("score picture: no card for this game");
    }
    const bytes = await pictureBytes(card);
    response.setHeader("Content-Type", "image/png");
    response.setHeader("Content-Length", String(bytes.length));
    response.setHeader("Cache-Control", LONG_CACHE);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.status(200).send(bytes);
  } catch (error) {
    console.error(error);
    response.setHeader("Cache-Control", SHORT_CACHE);
    response.redirect(302, usualPicture);
  }
}

// The card of a kept score. Every game but Destinillion is played through
// again from its log, to see what was answered.
async function cardOfScore(definition, summary) {
  if (summary.kind === "flight") {
    return scoreCard(definition, summary, null);
  }
  const { log } = await readLog(summary.packed);
  const { result, state, traceResult } = replayLog(definition, seedFor(definition, summary.seed), summary.context, log);
  if (result === null) {
    throw new Error("score picture: the kept game is not finished");
  }
  return scoreCard(definition, summary, { state, path: traceResult.path, log });
}

// The game's own picture, or the site's for a game without one.
function usualPictureOf(definition) {
  let shown = definition;
  if (definition.variantOf) {
    shown = getGame(definition.variantOf);
  }
  if (shown.art) {
    return shown.art;
  }
  return SITE_PICTURE;
}

export default async function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    sendError(response, 405, "method_not_allowed", "no-store");
    return;
  }
  let query = request.query;
  if (query === null || query === undefined) {
    query = {};
  }
  if (query.trip !== undefined) {
    const trip = readTrip(query.trip);
    if (trip === null) {
      sendError(response, 400, "bad_trip", SHORT_CACHE);
      return;
    }
    await sendCard(response, FISHING_PICTURE, () => {
      return tripCard(trip);
    });
    return;
  }

  if (typeof query.id !== "string" || !/^[A-Za-z0-9]{7}$/.test(query.id)) {
    sendError(response, 400, "bad_id", SHORT_CACHE);
    return;
  }
  if (!configured()) {
    sendError(response, 503, "not_configured", "no-store");
    return;
  }
  let rows;
  try {
    rows = await rest(`destinycorridors_score_links?id=eq.${query.id}&select=game,summary&limit=1`);
  } catch (error) {
    console.error(error);
    sendError(response, 502, "upstream", "no-store");
    return;
  }
  let definition = null;
  if (Array.isArray(rows) && rows.length > 0) {
    definition = getGame(rows[0].game);
  }
  if (definition === null) {
    sendError(response, 404, "not_found", SHORT_CACHE);
    return;
  }
  await sendCard(response, usualPictureOf(definition), () => {
    return cardOfScore(definition, rows[0].summary);
  });
}
