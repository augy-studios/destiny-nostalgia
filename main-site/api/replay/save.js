// POST /api/replay/save  { game, seed, context, packed } -> { id }
// Keeps a finished game's replay behind a short link, /?r=<id>. packed is the
// log as js/engine/record.js packs it for the long link. It is played through
// the rules before it is kept, so only a legal, finished game is stored. The
// same game shared twice gets the same id. Nothing about who played is kept.
//
// A daily game's set stays secret until its day is over, so the seed decides,
// never the context the browser sends (which it could relabel):
//   - a daily game's seed that is today's (or a later day's) daily seed is
//     refused with 403 daily_locked (api/_lib/destinillion.js
//     pastDailyContext, the same check as GET /api/game/context);
//   - an earlier day's daily seed is kept with that day's stored set, not
//     the browser's context;
//   - a context that names today's (or a later) day, by the game's
//     contextDay hook, is refused too, whatever its seed.

import { randomInt } from "node:crypto";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { callRemoteProcedure } from "../_lib/supabase.js";
import { dayOf, isDailyGame, RESET_HOUR_UTC } from "../_lib/daily.js";
import { cleanContext, gameOf, readLog, replayLog, seedFor } from "../_lib/verify.js";
import { contextFromBrowser } from "../_lib/picture-token.js";

const ID_ALPHABET = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const ID_LENGTH = 7;

// Throws 403 daily_locked when the context is a daily set whose day has not
// ended yet ("YYYY-MM-DD" text compares in date order). Games without a
// contextDay hook, and contexts it gives no day for, are never refused.
function refuseTodaysSet(gameDefinition, context) {
  if (typeof gameDefinition.contextDay !== "function") {
    return;
  }
  let day;
  try {
    day = gameDefinition.contextDay(context);
  } catch (error) {
    // A context the game cannot read is as unusable as a bad log.
    throw new HttpError(400, "bad_replay", "Couldn't read that replay.");
  }
  if (typeof day === "string" && day >= dayOf()) {
    throw new HttpError(403, "daily_locked", `You can share today's set after the ${RESET_HOUR_UTC}:00 UTC reset.`);
  }
}

// The context a replay of this seed is kept with. For a daily game: today's
// (or a later day's) daily seed throws 403 daily_locked, and an earlier day's
// daily seed gives that day's set as the server stored it. Any other seed
// (and any other game) keeps the context the browser sent.
async function contextForSeed(gameDefinition, seed, sentContext) {
  if (!isDailyGame(gameDefinition.id)) {
    return sentContext;
  }
  const { pastDailyContext } = await import("../_lib/destinillion.js");
  const storedContext = await pastDailyContext(gameDefinition, seed);
  if (storedContext === null || storedContext === undefined) {
    return sentContext;
  }
  return cleanContext(storedContext);
}

// A random short id, ID_LENGTH characters from ID_ALPHABET.
function newId() {
  let id = "";
  for (let position = 0; position < ID_LENGTH; position += 1) {
    id += ID_ALPHABET[randomInt(ID_ALPHABET.length)];
  }
  return id;
}

export default endpoint("POST", async ({ request, body }) => {
  const gameDefinition = gameOf(body.game);
  const seed = seedFor(gameDefinition, body.seed);
  // The page sends picture tokens (pages cached from before may still send
  // raw paths); they are turned back into paths before anything is judged or
  // kept, so stored replays hold paths like every other stored context. The
  // incoming context may be longer than the stored one (tokens are longer).
  const incomingContext = cleanContext(body.context, 12000);
  const sentContext = cleanContext(contextFromBrowser(gameDefinition, incomingContext), 8000);
  refuseTodaysSet(gameDefinition, sentContext);
  if (typeof body.packed !== "string") {
    throw new HttpError(400, "bad_replay", "You can only share a finished game.");
  }
  const { log, packed } = await readLog(body.packed);

  await limit(request, "replay", 600, 30);

  const context = await contextForSeed(gameDefinition, seed, sentContext);
  let isOver;
  try {
    isOver = replayLog(gameDefinition, seed, context, log).summary.over;
  } catch (error) {
    // A context the game cannot set up from is as unusable as a bad log.
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(400, "bad_replay", "Couldn't read that replay.");
  }
  if (!isOver) {
    throw new HttpError(400, "bad_replay", "You can only share a finished game.");
  }

  // A clash with another replay's id is all but impossible at 57^7, and is
  // simply tried again.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = await callRemoteProcedure("destinycorridors_save_replay", {
      p_id: newId(),
      p_game: gameDefinition.id,
      p_seed: seed.text,
      p_context: context,
      p_packed: packed,
    });
    if (typeof id === "string") {
      return { id };
    }
  }
  throw new HttpError(500, "server");
});
