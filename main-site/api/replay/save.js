// POST /api/replay/save  { game, seed, context, packed } -> { id }
// Keeps a finished game's replay behind a short link, /?r=<id>. packed is the
// log as js/engine/record.js packs it for the long link. It is played through
// the rules before it is kept, so only a legal, finished game is stored. The
// same game shared twice gets the same id.

import { randomInt } from "node:crypto";
import { endpoint, HttpError, limit } from "../_lib/http.js";
import { rpc } from "../_lib/supabase.js";
import { cleanContext, gameOf, readLog, replayLog, seedFor } from "../_lib/verify.js";

const ID_ALPHABET = "ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const ID_LENGTH = 7;

const newId = () => Array.from({ length: ID_LENGTH }, () => ID_ALPHABET[randomInt(ID_ALPHABET.length)]).join("");

export default endpoint("POST", async ({ req, body }) => {
  const def = gameOf(body.game);
  const seed = seedFor(def, body.seed);
  const context = cleanContext(body.context, 8000);
  if (typeof body.packed !== "string") throw new HttpError(400, "bad_replay", "Only a finished game can be shared.");
  const { log, packed } = await readLog(body.packed);

  let over;
  try {
    over = replayLog(def, seed, context, log).summary.over;
  } catch (err) {
    // A context the game cannot set up from is as unusable as a bad log.
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "bad_replay", "That replay could not be read.");
  }
  if (!over) throw new HttpError(400, "bad_replay", "Only a finished game can be shared.");

  await limit(req, "replay", 600, 30);

  // A clash with another replay's id is all but impossible at 57^7, and is
  // simply tried again.
  for (let tries = 0; tries < 3; tries++) {
    const id = await rpc("destinycorridors_save_replay", {
      p_id: newId(),
      p_game: def.id,
      p_seed: seed.text,
      p_context: context,
      p_packed: packed,
    });
    if (typeof id === "string") return { id };
  }
  throw new HttpError(500, "server");
});
