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
import { evaluate } from "./rules.js";
import { GameSession } from "./session.js";
import { newSeed, parseSeed } from "./seed.js";

// The message for a daily game that cannot reach the server: "The daily set
// needs a connection.", plus " Unlimited works offline." when the game has a
// choice that is never ranked and can be set up offline.
function dailyOfflineText(definition) {
  let text = "The daily set needs a connection.";
  let variantIds = [];
  if (Array.isArray(definition.variants)) {
    variantIds = definition.variants;
  }
  for (const variantId of variantIds) {
    const variant = getGame(variantId);
    const isOfflineChoice = Boolean(variant) && variant.id !== definition.id && variant.unranked && typeof variant.localContext === "function";
    if (isOfflineChoice && variant.variantLabel) {
      text = `${text} ${variant.variantLabel} works offline.`;
      break;
    }
  }
  return text;
}

// Starts a game and returns a run:
// { definition, seed, custom, context, ticket, session, ranked, online, note, day }
// where `definition` is the game's definition, `seed` is "{ text, code, number }",
// `custom` says the seed was pasted, `ticket` is { game_id, started_at } from
// the server (null when offline), `note` is a message for the player, if
// any, and `day` is the daily set's day ("YYYY-MM-DD") or null. A pasted seed
// makes a custom, never ranked game, and so does a game whose definition says
// unranked. When the server answers, its `ranked` decides. The server is
// asked first; if it cannot be reached the game is started locally,
// unranked, except a daily game (definition.daily), whose set only the
// server knows: then the error is thrown, with a message fit to show.
// Refusals such as 409 played_today are thrown unchanged.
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
  let serverRanked = null;
  let day = null;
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
    if (typeof data.ranked === "boolean") {
      serverRanked = data.ranked;
    }
    if (typeof data.day === "string") {
      day = data.day;
    }
  } catch (error) {
    // A refusal that is about the request itself is the player's to fix.
    if (error.status >= 400 && error.status < 500 && error.status !== 429) {
      throw error;
    }
    // A daily set exists only on the server, so there is nothing to play
    // without it: offline says so, and a server failure keeps its own words.
    if (definition.daily) {
      if (error.code === "offline") {
        throw new ApiError(error.status, error.code, dailyOfflineText(definition));
      }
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
  } else if (definition.unranked) {
    let practiceName = "These games";
    if (definition.variantLabel) {
      practiceName = `${definition.variantLabel} sets`;
    }
    runNote = `${practiceName} are practice: they aren't ranked.`;
  }

  // The server's word on ranking wins when it gave one; a pasted seed or an
  // unranked game is never ranked either way.
  let isRanked = Boolean(ticket) && !isCustomSeed && !definition.unranked;
  if (serverRanked === false) {
    isRanked = false;
  }

  return {
    definition,
    seed,
    custom: isCustomSeed,
    context: gameContext,
    ticket,
    session: new GameSession(definition, seed, gameContext),
    ranked: isRanked,
    online: Boolean(ticket),
    note: runNote,
    day,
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
  if (run.definition.unranked) {
    throw new ApiError(409, "unranked", "These games are practice: they aren't ranked.");
  }
  if (!name) {
    throw new ApiError(400, "empty_name", "Save a name in the settings first.");
  }
  return call("POST", "/api/leaderboard/submit", { game_id: run.ticket.game_id, client_key: clientKey(), name });
}

// The context a finished run's replay needs. Most games already hold it
// (run.context). A game with a clientContext hook played from a redacted
// one (no prompts, so a replay of it would score 0), so its full context is
// fetched from GET /api/game/context, which gives a past day's stored set or
// rebuilds a practice set, and today's set is refused there (403). The
// fetched context must give the run's own score for the run's log; if it does
// not (the set has changed since), it is not used. Throws ApiError with a
// message fit to show.
export async function replayContext(run, result) {
  if (typeof run.definition.clientContext !== "function") {
    return run.context;
  }
  const queryParameters = new URLSearchParams({ game: run.definition.id, seed: run.seed.text });
  let data;
  try {
    data = await call("GET", `/api/game/context?${queryParameters}`, undefined, { timeout: 10000 });
  } catch (error) {
    if (error.status === 403) {
      throw new ApiError(403, "daily_locked", "Today's set can be replayed once the day is over.");
    }
    throw error;
  }
  const mismatch = new ApiError(409, "replay_changed", "This set has changed since you played it, so its replay can't be shown.");
  if (data === null || data === undefined || data.context === null || typeof data.context !== "object") {
    throw mismatch;
  }
  let replayScore = null;
  try {
    const evaluated = evaluate(run.definition, run.seed, data.context, result.log);
    if (evaluated.result !== null) {
      replayScore = evaluated.result.score;
    }
  } catch {
    throw mismatch;
  }
  if (replayScore !== Number(result.score)) {
    throw mismatch;
  }
  return data.context;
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
