// POST /api/replay/save  { game, seed, context, packed } -> { id }
// Keeps a finished game's replay behind a short link, /?r=<id>. packed is the
// log as js/engine/record.js packs it for the long link. It is played through
// the rules before it is kept, so only a legal, finished game is stored. The
// same game shared twice gets the same id. Nothing about who played is kept.

import { randomInt } from "node:crypto";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { callRemoteProcedure } from "../_lib/supabase.js";
import { cleanContext, gameOf, readLog, replayLog, seedFor } from "../_lib/verify.js";

const ID_ALPHABET = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const ID_LENGTH = 7;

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
  const context = cleanContext(body.context, 8000);
  if (typeof body.packed !== "string") {
    throw new HttpError(400, "bad_replay", "Only a finished game can be shared.");
  }
  const { log, packed } = await readLog(body.packed);

  let isOver;
  try {
    isOver = replayLog(gameDefinition, seed, context, log).summary.over;
  } catch (error) {
    // A context the game cannot set up from is as unusable as a bad log.
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(400, "bad_replay", "That replay could not be read.");
  }
  if (!isOver) {
    throw new HttpError(400, "bad_replay", "Only a finished game can be shared.");
  }

  await limit(request, "replay", 600, 30);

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
