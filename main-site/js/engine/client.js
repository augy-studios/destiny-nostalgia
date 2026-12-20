// The browser's side of playing a game: ask the server for a ticket, run the
// session, tell the server when it ends, put the score on the board.
//
// Online, a game has a ticket and can be ranked. Offline (or when the server
// will not answer) it is a local game: it plays and scores the same, with the
// score worked out here, but it is unranked and has no ticket.

import { ApiError, call, clientKey, errorText } from "../api.js";
import { getSettings } from "../settings.js";
import { getGame } from "../games/index.js";
import { packLog } from "./record.js";
import { GameSession } from "./session.js";
import { newSeed, parseSeed } from "./seed.js";

// A run: { def, seed, custom, context, ticket, session, ranked, online, note }
// seed is "{ text, code, number }". A pasted seed makes a custom, never ranked game.
export async function startGame(gameId, seedInput) {
  const def = getGame(gameId);
  if (!def) throw new ApiError(400, "unknown_game", "That game does not exist.");

  const custom = seedInput != null && seedInput !== "";
  let seed = null;
  if (custom) {
    seed = parseSeed(String(seedInput));
    if (!seed || seed.code !== def.code) throw new ApiError(400, "bad_seed", "That seed is not for this game.");
  }

  let ticket = null;
  let context = null;
  let note = null;
  try {
    const data = await call("POST", "/api/game/start", { client_key: clientKey(), game: def.id, seed: seed?.text }, { timeout: 8000 });
    ticket = { game_id: data.game_id, started_at: data.started_at };
    context = data.context ?? {};
    seed = parseSeed(data.seed);
  } catch (err) {
    // A refusal that is about the request itself is the player's to fix.
    if (err.status >= 400 && err.status < 500 && err.status !== 429) throw err;
    note = err.code === "offline" ? "You are offline. This game will not be ranked." : `${errorText(err)} This game will not be ranked.`;
  }

  if (!ticket) {
    seed ??= newSeed(def.code);
    context = typeof def.localContext === "function" ? await def.localContext(seed) : {};
  }

  return {
    def,
    seed,
    custom,
    context: context ?? {},
    ticket,
    session: new GameSession(def, seed, context ?? {}),
    ranked: Boolean(ticket) && !custom,
    online: Boolean(ticket),
    note: custom ? "This game uses a pasted seed, so it will not be ranked." : note,
  };
}

// Ends a run. Returns { score, breakdown, ranked, verified, log, packed, note,
// submitted?, submitError? }. The server's score wins when it answers; the
// local one stands otherwise. With autoSubmit and a saved name, a ranked game
// goes onto the board straight away.
export async function finishGame(run, { autoSubmit = false } = {}) {
  const log = run.session.finish();
  const local = run.session.localResult();
  const packed = await packLog(log);
  const out = {
    score: local?.score ?? 0,
    breakdown: local,
    ranked: false,
    verified: false,
    log,
    packed,
    note: run.note,
  };

  if (!run.ticket) return out;
  try {
    const data = await call("POST", "/api/game/finish", { game_id: run.ticket.game_id, client_key: clientKey(), log: packed }, { timeout: 15000 });
    Object.assign(out, { score: data.score, breakdown: data.breakdown, ranked: Boolean(data.ranked), verified: true });
  } catch (err) {
    out.note = `${errorText(err, "You went offline, so this score is not ranked.")} This score is not ranked.`;
    return out;
  }

  const name = getSettings().name;
  if (autoSubmit && out.ranked && name) {
    try {
      out.submitted = await submitScore(run, name);
    } catch (err) {
      out.submitError = errorText(err);
    }
  }
  return out;
}

// Puts a finished, verified run on the leaderboard under a name (the saved
// one by default). Throws ApiError with a message fit to show.
export function submitScore(run, name = getSettings().name) {
  if (!run.ticket) throw new ApiError(0, "not_ranked", "This game was played offline, so it cannot be ranked.");
  if (run.custom) throw new ApiError(409, "custom_seed", "Games played from a pasted seed are not ranked.");
  if (!name) throw new ApiError(400, "empty_name", "Save a name in the settings first.");
  return call("POST", "/api/leaderboard/submit", { game_id: run.ticket.game_id, client_key: clientKey(), name });
}

// What a party game needs to be set up, for a seed: from the server when it
// answers (GET /api/game/context, nothing stored, never ranked), otherwise
// from the game's offline source. Throws ApiError with a message fit to show.
export async function partyContext(def, seed) {
  if (typeof def.serverContext !== "function" && typeof def.localContext !== "function") return {};
  if (typeof def.serverContext === "function") {
    try {
      const q = new URLSearchParams({ game: def.id, seed: seed.text });
      const data = await call("GET", `/api/game/context?${q}`, undefined, { timeout: 10000 });
      if (data?.context && typeof data.context === "object") return data.context;
    } catch (err) {
      if (err.status >= 400 && err.status < 500 && err.status !== 429) throw err;
      if (typeof def.localContext !== "function") throw err;
    }
  }
  return def.localContext(seed);
}
