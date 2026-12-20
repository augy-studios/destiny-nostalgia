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

// Starts a game and returns a run:
// { definition, seed, custom, context, ticket, session, ranked, online, note }
// where `definition` is the game's definition, `seed` is "{ text, code, number }",
// `custom` says the seed was pasted, `ticket` is { game_id, started_at } from
// the server (null when offline), and `note` is a message for the player, if
// any. A pasted seed makes a custom, never ranked game. The server is asked
// first; if it cannot be reached the game is started locally, unranked.
export async function startGame(gameId, seedInput) {
  const definition = getGame(gameId);
  if (!definition) {
    throw new ApiError(400, "unknown_game", "That game does not exist.");
  }

  const isCustomSeed = seedInput !== null && seedInput !== undefined && seedInput !== "";
  let seed = null;
  if (isCustomSeed) {
    seed = parseSeed(String(seedInput));
    if (!seed || seed.code !== definition.code) {
      throw new ApiError(400, "bad_seed", "That seed is not for this game.");
    }
  }

  let ticket = null;
  let context = null;
  let note = null;
  try {
    let requestedSeedText;
    if (seed !== null && seed !== undefined) {
      requestedSeedText = seed.text;
    }
    const data = await call("POST", "/api/game/start", { client_key: clientKey(), game: definition.id, seed: requestedSeedText }, { timeout: 8000 });
    ticket = { game_id: data.game_id, started_at: data.started_at };
    context = data.context;
    if (context === null || context === undefined) {
      context = {};
    }
    seed = parseSeed(data.seed);
  } catch (error) {
    // A refusal that is about the request itself is the player's to fix.
    if (error.status >= 400 && error.status < 500 && error.status !== 429) {
      throw error;
    }
    if (error.code === "offline") {
      note = "You are offline. This game will not be ranked.";
    } else {
      note = `${errorText(error)} This game will not be ranked.`;
    }
  }

  if (!ticket) {
    if (seed === null || seed === undefined) {
      seed = newSeed(definition.code);
    }
    if (typeof definition.localContext === "function") {
      context = await definition.localContext(seed);
    } else {
      context = {};
    }
  }

  let gameContext = context;
  if (gameContext === null || gameContext === undefined) {
    gameContext = {};
  }
  let runNote = note;
  if (isCustomSeed) {
    runNote = "This game uses a pasted seed, so it will not be ranked.";
  }

  return {
    definition,
    seed,
    custom: isCustomSeed,
    context: gameContext,
    ticket,
    session: new GameSession(definition, seed, gameContext),
    ranked: Boolean(ticket) && !isCustomSeed,
    online: Boolean(ticket),
    note: runNote,
  };
}

// Ends a run. Returns { score, breakdown, ranked, verified, log, packed, note,
// submitted?, submitError? }. The server's score wins when it answers; the
// local one stands otherwise. With autoSubmit and a saved name, a ranked game
// goes onto the board straight away.
export async function finishGame(run, { autoSubmit = false } = {}) {
  const log = run.session.finish();
  const localResult = run.session.localResult();
  const packed = await packLog(log);
  let localScore = 0;
  if (localResult !== null && localResult !== undefined) {
    if (localResult.score !== null && localResult.score !== undefined) {
      localScore = localResult.score;
    }
  }
  const outcome = {
    score: localScore,
    breakdown: localResult,
    ranked: false,
    verified: false,
    log,
    packed,
    note: run.note,
  };

  if (!run.ticket) {
    return outcome;
  }
  try {
    const data = await call("POST", "/api/game/finish", { game_id: run.ticket.game_id, client_key: clientKey(), log: packed }, { timeout: 15000 });
    Object.assign(outcome, { score: data.score, breakdown: data.breakdown, ranked: Boolean(data.ranked), verified: true });
  } catch (error) {
    outcome.note = `${errorText(error, "You went offline, so this score is not ranked.")} This score is not ranked.`;
    return outcome;
  }

  const savedName = getSettings().name;
  if (autoSubmit && outcome.ranked && savedName) {
    try {
      outcome.submitted = await submitScore(run, savedName);
    } catch (error) {
      outcome.submitError = errorText(error);
    }
  }
  return outcome;
}

// Puts a finished, verified run on the leaderboard under a name (the saved
// one by default). Throws ApiError with a message fit to show.
export function submitScore(run, name = getSettings().name) {
  if (!run.ticket) {
    throw new ApiError(0, "not_ranked", "This game was played offline, so it cannot be ranked.");
  }
  if (run.custom) {
    throw new ApiError(409, "custom_seed", "Games played from a pasted seed are not ranked.");
  }
  if (!name) {
    throw new ApiError(400, "empty_name", "Save a name in the settings first.");
  }
  return call("POST", "/api/leaderboard/submit", { game_id: run.ticket.game_id, client_key: clientKey(), name });
}

// What a party game needs to be set up, for a seed: from the server when it
// answers (GET /api/game/context, nothing stored, never ranked), otherwise
// from the game's offline source. Throws ApiError with a message fit to show.
export async function partyContext(definition, seed) {
  if (typeof definition.serverContext !== "function" && typeof definition.localContext !== "function") {
    return {};
  }
  if (typeof definition.serverContext === "function") {
    try {
      const queryParameters = new URLSearchParams({ game: definition.id, seed: seed.text });
      const data = await call("GET", `/api/game/context?${queryParameters}`, undefined, { timeout: 10000 });
      if (data !== null && data !== undefined && data.context && typeof data.context === "object") {
        return data.context;
      }
    } catch (error) {
      if (error.status >= 400 && error.status < 500 && error.status !== 429) {
        throw error;
      }
      if (typeof definition.localContext !== "function") {
        throw error;
      }
    }
  }
  return definition.localContext(seed);
}
