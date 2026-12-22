// POST /api/score/save -> { id }
// Keeps a finished game's score page behind a short link, /s/<id>, for
// "Share my score". The page is worked out here, from the server's own replay
// of the game, so nothing the browser says about the score is kept. Nothing
// about who played is kept either. The same finished game shared twice gets
// the same id, through a digest: an HMAC-SHA256 under a key made from
// SUPABASE_SERVICE_KEY (HMAC-SHA256 of DIGEST_KEY_LABEL), so somebody with
// only the database can't work a link back to its game. A new service key
// only means a game shared again gets a new id; old links keep working.
//
// Three kinds of request:
//   A. A game the server finished (it had a ticket and /api/game/finish took
//      it): { game_id, client_key }. Everything comes from the game's row; the
//      browser sends nothing about the game itself. Only the browser that
//      played it may share it.
//   B. A game the server never saw (offline, or a party game):
//      { game, seed, context, packed }, the same body and the same checks as
//      POST /api/replay/save. It is kept as not checked. The context's picture
//      tokens are turned back into stored paths first (contextFromBrowser).
//   C. A fishing trip: { trip: <code> } (js/fishing/trip.js). Fishing has no
//      score and nothing to check, so only the code is kept, once it reads as
//      a trip: it can hold known fish, ponds and numbers and nothing else.
//
// A Destinillion Daily's set stays secret until its day is over:
//   - for A, the row only exists after finish.js took every lock before the
//     reset; the prompts and answers go to the database as hidden parts and
//     are never in this reply or in any reply before the reset (see
//     api/score/index.js);
//   - for B, every replay rule holds: today's daily seed, and any context that
//     names today or later, is refused with 403 daily_locked, and an earlier
//     day's seed is kept with that day's stored set, never the browser's.

import { createHmac, randomInt } from "node:crypto";
import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { callRemoteProcedure, rest } from "../_lib/supabase.js";
import { cleanContext, gameOf, readLog, replayLog, seedFor } from "../_lib/verify.js";
import { sharedContext } from "../../js/games/index.js";
import { contextWithSource, refuseTodaysSet } from "../_lib/replay-context.js";
import { buildSummary, FLIGHT_GAMES } from "../_lib/score-summary.js";
import { contextFromBrowser } from "../_lib/picture-token.js";
import { readTrip } from "../../js/fishing/trip.js";

const ID_ALPHABET = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const ID_LENGTH = 7;

// The most characters a kept summary (and its hidden parts) may have; the
// table's own checks are a little higher.
const MAX_SUMMARY_CHARACTERS = 120000;
const MAX_HIDDEN_CHARACTERS = 60000;

// The fixed label the digest key is made from under the service key.
const DIGEST_KEY_LABEL = "destinycorridors score link digest v1";

// The digest key once made, with the service key it was made from.
let keptDigestKey = null;

// A random short id, ID_LENGTH characters from ID_ALPHABET.
function newId() {
  let id = "";
  for (let position = 0; position < ID_LENGTH; position += 1) {
    id += ID_ALPHABET[randomInt(ID_ALPHABET.length)];
  }
  return id;
}

// The key digests are made with: HMAC-SHA256 of DIGEST_KEY_LABEL under the
// service key. Made once per service key value.
function digestKey() {
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  if (!serviceKey) {
    throw new Error("Score links: SUPABASE_SERVICE_KEY is needed for the digest.");
  }
  if (keptDigestKey === null || keptDigestKey.serviceKey !== serviceKey) {
    const key = createHmac("sha256", serviceKey).update(DIGEST_KEY_LABEL).digest();
    keptDigestKey = { serviceKey, key };
  }
  return keptDigestKey.key;
}

// The HMAC-SHA256 of some text under digestKey(), in hex. The digest is what
// makes the same game shared twice give the same id, and without the
// service key nobody can make one from a game id.
function digestOf(text) {
  return createHmac("sha256", digestKey()).update(text).digest("hex");
}

// A game the server finished (kind A). Returns what the summary is built
// from: { definition, seed, context, replay, ranked, checked, packed, digest }.
async function finishedGame(request, body) {
  const gameId = uuid(body.game_id);
  const key = clientKey(body.client_key);
  await limit(request, "score-link", 600, 30);

  const games = await rest(
    `destinycorridors_games?id=eq.${gameId}` + "&select=client_key,game,seed,context,custom_seed,log,score,finished_at,verified",
  );
  let game;
  if (games) {
    game = games[0];
  }
  if (!game) {
    throw new HttpError(404, "not_found", "We can't find that game.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was played in a different browser.");
  }
  if (!game.finished_at || game.verified !== true || typeof game.log !== "string" || game.log === "") {
    throw new HttpError(409, "not_finished", "Finish the game first, then you can share it.");
  }

  const definition = gameOf(game.game);
  const seed = seedFor(definition, game.seed);
  const { log, packed } = await readLog(game.log);
  let context = game.context;
  if (context === null || context === undefined) {
    context = {};
  }
  // Not strict, so a game finished just before a rules change still reads;
  // a score that no longer matches means the rules did change.
  const replay = replayLog(definition, seed, context, log);
  if (replay.result === null || replay.result.score !== game.score) {
    throw new HttpError(409, "rules_changed", "This game was played on an older version, so we can't make a link for it.");
  }
  // Only the flight log knows how to hold parts back, so any other game with
  // a day is shared once its day is over.
  if (!FLIGHT_GAMES.has(definition.id)) {
    refuseTodaysSet(definition, context);
  }
  return {
    definition,
    seed,
    context,
    replay,
    ranked: !game.custom_seed,
    checked: true,
    packed,
    digest: digestOf(`game|${gameId}`),
  };
}

// A game the server never saw (kind B), checked as POST /api/replay/save
// checks a replay. Returns the same pieces as finishedGame.
async function unseenGame(request, body) {
  const definition = gameOf(body.game);
  const seed = seedFor(definition, body.seed);
  // The page sends picture tokens (pages cached from before may still send
  // raw paths); they are turned back into paths before anything is judged or
  // kept, as POST /api/replay/save does, so a kept score page holds paths
  // like every other stored context. The incoming context may be longer than
  // the stored one (tokens are longer).
  // A co-op party's names are dropped too (sharedContext), so nothing
  // about who played is kept even when the page sent them.
  const incomingContext = cleanContext(body.context, 12000);
  const sentContext = cleanContext(sharedContext(definition, contextFromBrowser(definition, incomingContext)), 8000);
  refuseTodaysSet(definition, sentContext);
  if (typeof body.packed !== "string") {
    throw new HttpError(400, "bad_replay", "You can only share a finished game.");
  }
  const { log, packed } = await readLog(body.packed);

  await limit(request, "score-link", 600, 30);

  const found = await contextWithSource(definition, seed, sentContext);
  let context = found.context;
  // A Destinillion context the server did not store itself is never shown
  // under the Daily label, nor with a made-up set name: it is kept as a plain
  // flight over the pasted seed.
  if (FLIGHT_GAMES.has(definition.id) && !found.isStored) {
    context = { ...context, m: "u" };
    delete context.d;
    delete context.s;
    delete context.t;
  }
  let replay;
  try {
    replay = replayLog(definition, seed, context, log);
  } catch (error) {
    // A context the game cannot set up from is as unusable as a bad log.
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(400, "bad_replay", "Couldn't read that replay.");
  }
  if (replay.result === null) {
    throw new HttpError(400, "bad_replay", "You can only share a finished game.");
  }
  return {
    definition,
    seed,
    context,
    replay,
    ranked: false,
    checked: false,
    packed,
    digest: digestOf(`log|${definition.id}|${seed.text}|${JSON.stringify(context)}|${packed}`),
  };
}

// Keeps a page and returns its id: { id }. The same digest keeps its id.
async function keepPage(gameId, digest, summary, hiddenParts, hiddenUntil) {
  // A clash with another page's id is all but impossible at 57^7, and is
  // simply tried again. Without migration 015 the call fails and the reply is
  // a 502, which the browser tells the player as "couldn't make the link".
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = await callRemoteProcedure("destinycorridors_save_score_link", {
      p_id: newId(),
      p_game: gameId,
      p_digest: digest,
      p_summary: summary,
      p_hidden_parts: hiddenParts,
      p_hidden_until: hiddenUntil,
    });
    if (typeof id === "string") {
      return { id };
    }
  }
  throw new HttpError(500, "server");
}

export default endpoint("POST", async ({ request, body }) => {
  if (body.trip !== undefined && body.trip !== null) {
    if (readTrip(body.trip) === null) {
      throw new HttpError(400, "bad_trip", "We can't make a link for that trip.");
    }
    await limit(request, "score-link", 600, 30);
    return keepPage("fishing", digestOf(`trip|${body.trip}`), { kind: "trip", trip: body.trip }, null, null);
  }

  let game;
  if (body.game_id !== undefined && body.game_id !== null) {
    game = await finishedGame(request, body);
  } else {
    game = await unseenGame(request, body);
  }

  const built = buildSummary(game.definition, game.seed, game.context, game.replay, {
    ranked: game.ranked,
    checked: game.checked,
    packed: game.packed,
  });
  if (built === null) {
    throw new HttpError(400, "bad_replay", "We can't make a link for this game.");
  }
  if (JSON.stringify(built.summary).length > MAX_SUMMARY_CHARACTERS) {
    throw new HttpError(413, "too_big", "That game's score page is too big to share.");
  }
  if (built.hiddenParts !== null && JSON.stringify(built.hiddenParts).length > MAX_HIDDEN_CHARACTERS) {
    throw new HttpError(413, "too_big", "That game's score page is too big to share.");
  }

  return keepPage(game.definition.id, game.digest, built.summary, built.hiddenParts, built.hiddenUntil);
});
