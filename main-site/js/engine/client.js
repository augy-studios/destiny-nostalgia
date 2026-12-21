// The browser's side of playing a game: ask the server for a ticket, run the
// session, tell the server when it ends, put the score on the board.
//
// Online, a game has a ticket and can be ranked. Offline (or when the server
// will not answer) it is a local game: it plays and scores the same, with the
// score worked out here, but it is unranked and has no ticket.
//
// A ranked daily run whose turns the server times (definition.serverTurns,
// such as Destinillion's Daily) can be carried on after a reload, a crash or
// a closed tab: its play module keeps it in localStorage with
// saveUnfinishedRun, and startGame picks it up again instead of asking for a
// new ticket (the server would refuse one: one ranked run a day). Stored
// under destinycorridors.dailyRun, written and read only here:
//   { game: "destinillion",            // the game's id
//     gameId: "<uuid>",                 // the ticket's game_id
//     startedAt: "<ISO time>",          // the ticket's started_at
//     seed: "DN-XXXX-XXXX",             // the run's seed text
//     context: { ... },                 // the context start.js sent (redacted)
//     day: "2026-12-20",                // the daily set's day, or null
//     ranked: true,                     // whether the server ranks the run
//     until: 1766250000000,             // carry on only before this time (ms)
//     origin: 1766232000000,            // the wall-clock time (ms) of the log's 0
//     log: [[time, "a", action], ...],  // the log so far, as the session keeps it
//     extra: { ... } }                  // the play module's own (what was shown)
// Nothing in it is new to the server: the server keeps its own checkpoint of
// the run and answers only from that (api/destinillion/turn.js), so a stored
// run can neither reveal a prompt early nor add time.

import { ApiError, call, clientKey, errorText } from "../api.js";
import { getSettings } from "../settings.js";
import { getGame } from "../games/index.js";
import { packLog } from "./record.js";
import { evaluate } from "./rules.js";
import { GameSession } from "./session.js";
import { newSeed, parseSeed } from "./seed.js";
import { PICTURE_TOKEN } from "../games/weapons.js";

// Where an unfinished server-timed daily run is kept (see the top of the file).
const UNFINISHED_RUN_KEY = "destinycorridors.dailyRun";

// What a game's start page adds to its start request, by game id: a
// function returning { seconds } (Destinillion Unlimited's chosen time per
// prompt, sent as `seconds` when the game lists it in turnSecondsChoices).
// Set with setStartOptions by the game's play module.
const startOptionReaders = new Map();

// Lets a game's play module add the player's choices to its start request:
// readOptions() is called when a game of this id starts without a pasted
// seed, and returns { seconds }. Only a value the game offers
// (definition.turnSecondsChoices) is sent.
export function setStartOptions(gameId, readOptions) {
  if (typeof readOptions === "function") {
    startOptionReaders.set(gameId, readOptions);
  } else {
    startOptionReaders.delete(gameId);
  }
}

// The chosen seconds a prompt to send with a start request, or undefined
// when the game offers no choice or none was made.
function chosenStartSeconds(definition) {
  const readOptions = startOptionReaders.get(definition.id);
  if (readOptions === undefined || !Array.isArray(definition.turnSecondsChoices)) {
    return undefined;
  }
  let chosen = null;
  try {
    chosen = readOptions();
  } catch {
    return undefined;
  }
  if (chosen === null || typeof chosen !== "object") {
    return undefined;
  }
  if (!definition.turnSecondsChoices.includes(chosen.seconds)) {
    return undefined;
  }
  return chosen.seconds;
}

// The clock of a game whose turns the server times: the wall clock, which
// keeps running while a phone sleeps or a tab is frozen (the high resolution
// timer can stop then) and goes on across a reload, just like the server's.
function wallClock() {
  return Date.now();
}

// Whether a game keeps its log on the wall clock and can be carried on after
// a reload: a daily game whose turns the server times.
function isResumable(definition) {
  return Boolean(definition && definition.serverTurns && definition.daily);
}

// Reads the stored unfinished run, or null when there is none or storage is
// not allowed.
function readStoredRun() {
  try {
    const text = localStorage.getItem(UNFINISHED_RUN_KEY);
    if (text === null) {
      return null;
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Whether a stored value looks like an unfinished run (see the top of the file).
function isStoredRun(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const hasTexts = typeof value.game === "string" && typeof value.gameId === "string" && typeof value.startedAt === "string" && typeof value.seed === "string";
  const hasNumbers = Number.isFinite(value.until) && Number.isFinite(value.origin);
  return hasTexts && hasNumbers && Array.isArray(value.log) && value.context !== null && typeof value.context === "object";
}

// The unfinished run kept for a game, or null when there is none, it is for
// another game, or its time to carry on is over (then it is forgotten).
export function readUnfinishedRun(gameId) {
  const stored = readStoredRun();
  if (!isStoredRun(stored) || stored.game !== gameId) {
    return null;
  }
  if (Date.now() >= stored.until) {
    forgetUnfinishedRun(stored.gameId);
    return null;
  }
  return stored;
}

// Keeps a ranked server-timed run so it can be carried on (see the top of
// the file). until: the time (ms) after which it can no longer go on, such
// as the end of its day; extra: the play module's own record of what was
// shown. Only a run with a ticket, not from a pasted seed, of a resumable
// game is kept. A browser that refuses storage just cannot carry on.
export function saveUnfinishedRun(run, { until, extra = null }) {
  if (!run.ticket || run.custom || !isResumable(run.definition)) {
    return;
  }
  let day = null;
  if (typeof run.day === "string") {
    day = run.day;
  }
  const record = {
    game: run.definition.id,
    gameId: run.ticket.game_id,
    startedAt: run.ticket.started_at,
    seed: run.seed.text,
    context: run.context,
    day,
    ranked: Boolean(run.ranked),
    until,
    origin: Date.now() - run.session.elapsed(),
    log: run.session.log,
    extra,
  };
  try {
    localStorage.setItem(UNFINISHED_RUN_KEY, JSON.stringify(record));
  } catch {
    // Nothing to do.
  }
}

// Forgets the kept unfinished run, if it is the one with this ticket id
// (any kept run when no id is given).
export function forgetUnfinishedRun(ticketId) {
  const stored = readStoredRun();
  if (stored === null) {
    return;
  }
  if (ticketId !== undefined && ticketId !== null && isStoredRun(stored) && stored.gameId !== ticketId) {
    return;
  }
  try {
    localStorage.removeItem(UNFINISHED_RUN_KEY);
  } catch {
    // Nothing to do.
  }
}

// Builds the path of states for the first `entryCount` entries of a log
// from a session's first state, checking each move as the rules do. Throws
// an Error for a move that is not legal.
function pathForLog(session, log, entryCount) {
  const definition = session.definition;
  const path = [session.path[0]];
  for (let entryIndex = 0; entryIndex < entryCount; entryIndex += 1) {
    const [time, kind, action] = log[entryIndex];
    const topState = path[path.length - 1].state;
    if (kind === "a") {
      if (definition.isOver(topState) || !definition.validAction(topState, action)) {
        throw new Error("We couldn't read that run.");
      }
      path.push({ state: definition.apply(topState, action), time });
    } else if (kind === "u" && path.length > 1) {
      path.pop();
    } else {
      throw new Error("We couldn't read that run.");
    }
  }
  return path;
}

// Takes a session back to its first `entryCount` log entries, as if the
// later ones had never been played (for a server-timed turn whose time ran
// out: its answer is dropped so the turn can be locked with none). The clock
// is not turned back. Tells no listener: the play module redraws itself.
export function rewindSession(session, entryCount) {
  const keptCount = Math.max(0, Math.min(entryCount, session.log.length));
  session.path = pathForLog(session, session.log, keptCount);
  session.log = session.log.slice(0, keptCount);
}

// A session carried on from a stored log: the same states, the log with its
// own times, and the wall clock going on from the stored origin, so later
// moves are timed as if the page had never closed. Throws an Error for a log
// that does not replay.
function restoredSession(definition, seed, context, stored) {
  const session = new GameSession(definition, seed, context, { clock: wallClock });
  session.startTime = stored.origin;
  const log = stored.log.map((entry) => {
    return JSON.parse(JSON.stringify(entry));
  });
  session.path = pathForLog(session, log, log.length);
  session.log = log;
  if (log.length > 0) {
    session.lastElapsed = Math.max(0, Number(log[log.length - 1][0]));
  }
  return session;
}

// Whether a stored context still names a picture by its raw path. Runs kept
// in this browser before pictures were hidden do: the page can no longer show
// those, so such a run is let go rather than resumed with pictures that never
// load. Games with no pictures never ask the converter, so they are never
// flagged.
function hasRawPictureReference(definition, context) {
  if (typeof definition.mapPictures !== "function") {
    return false;
  }
  let isRaw = false;
  definition.mapPictures(context, (reference) => {
    if (!PICTURE_TOKEN.test(reference)) {
      isRaw = true;
    }
    return reference;
  });
  return isRaw;
}

// The run for a kept unfinished run, as startGame returns it, with
// `resumed` set to the play module's extra record (or {}). null when it
// cannot be read (then it is forgotten).
function resumedRun(definition, stored) {
  const seed = parseSeed(stored.seed);
  if (seed === null || seed.code !== definition.code) {
    forgetUnfinishedRun(stored.gameId);
    return null;
  }
  if (hasRawPictureReference(definition, stored.context)) {
    forgetUnfinishedRun(stored.gameId);
    return null;
  }
  let session;
  try {
    session = restoredSession(definition, seed, stored.context, stored);
  } catch {
    forgetUnfinishedRun(stored.gameId);
    return null;
  }
  let extra = stored.extra;
  if (extra === null || typeof extra !== "object") {
    extra = {};
  }
  let day = null;
  if (typeof stored.day === "string") {
    day = stored.day;
  }
  return {
    definition,
    seed,
    custom: false,
    context: stored.context,
    ticket: { game_id: stored.gameId, started_at: stored.startedAt },
    session,
    ranked: stored.ranked === true,
    online: true,
    note: null,
    day,
    resumed: extra,
  };
}

// The message for a daily game that cannot reach the server: "You need to
// be online for the Daily set.", plus " Unlimited works offline." when the game has a
// choice that is never ranked and can be set up offline.
function dailyOfflineText(definition) {
  let text = "You need to be online for the Daily set.";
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
//
// A resumable daily game (see isResumable) with a kept unfinished run, and
// no pasted seed, carries that run on instead: no new ticket is asked for,
// and the run has `resumed` (the play module's extra record). Its play
// module asks the server where the run stands before showing anything.
export async function startGame(gameId, seedInput) {
  const definition = getGame(gameId);
  if (!definition) {
    throw new ApiError(400, "unknown_game", "That game doesn't exist.");
  }

  const isCustomSeed = seedInput !== null && seedInput !== undefined && seedInput !== "";
  if (!isCustomSeed && isResumable(definition)) {
    const stored = readUnfinishedRun(definition.id);
    if (stored !== null) {
      const resumed = resumedRun(definition, stored);
      if (resumed !== null) {
        return resumed;
      }
    }
  }
  let seed = null;
  if (isCustomSeed) {
    seed = parseSeed(String(seedInput));
    if (!seed || seed.code !== definition.code) {
      throw new ApiError(400, "bad_seed", "That seed isn't for this game.");
    }
  }

  let ticket = null;
  let context = null;
  let note = null;
  let serverRanked = null;
  let day = null;
  let serverSeconds = null;
  try {
    let requestedSeedText;
    let requestedSeconds;
    if (seed !== null && seed !== undefined) {
      requestedSeedText = seed.text;
    } else {
      requestedSeconds = chosenStartSeconds(definition);
    }
    // `rules` tells the server which rules this page plays, so a page kept
    // from before a rules change is told to reload (409 client_outdated).
    const data = await call("POST", "/api/game/start", { client_key: clientKey(), game: definition.id, rules: definition.rulesVersion, seed: requestedSeedText, seconds: requestedSeconds }, { timeout: 8000 });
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
    if (typeof data.seconds === "number" && Number.isFinite(data.seconds)) {
      serverSeconds = data.seconds;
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
      note = "You're offline, so this game won't be ranked.";
    } else {
      note = `${errorText(error)} This game won't be ranked.`;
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
    runNote = "This game uses a pasted seed, so it won't be ranked.";
  } else if (definition.unranked) {
    let practiceName = "These games";
    if (definition.variantLabel) {
      practiceName = `${definition.variantLabel} sets`;
    }
    runNote = `${practiceName} are for practice, so they aren't ranked.`;
  }

  // The server's word on ranking wins when it gave one; a pasted seed or an
  // unranked game is never ranked either way.
  let isRanked = Boolean(ticket) && !isCustomSeed && !definition.unranked;
  if (serverRanked === false) {
    isRanked = false;
  }

  // A server-timed daily run keeps its log on the wall clock, like the
  // server, so it can be carried on after a reload (see wallClock).
  let sessionOptions = {};
  if (isResumable(definition)) {
    sessionOptions = { clock: wallClock };
  }

  return {
    definition,
    seed,
    custom: isCustomSeed,
    context: gameContext,
    ticket,
    session: new GameSession(definition, seed, gameContext, sessionOptions),
    ranked: isRanked,
    online: Boolean(ticket),
    note: runNote,
    day,
    // The seconds a prompt the server holds this run to, when the player
    // chose them (Destinillion's online Unlimited); null otherwise.
    seconds: serverSeconds,
  };
}

// Ends a run. Returns { score, breakdown, ranked, verified, log, packed, note,
// counting?, submitted?, submitError? }. The server's score wins when it
// answers; the local one stands otherwise. With autoSubmit and a saved name,
// a ranked game goes onto the board straight away.
//
// For a practice run whose set the server picked (Destinillion's online
// Unlimited), the server also says whether it counted toward the answer
// percentages (counting: "counted", "late", "unchecked" or "unavailable"),
// and gives the seed the set was really built from, which the run takes on
// from here (run.seed), so Copy seed and the replay give the set that was
// played.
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
    if (typeof data.counting === "string") {
      outcome.counting = data.counting;
    }
    if (typeof data.seed === "string") {
      const setSeed = parseSeed(data.seed);
      if (setSeed !== null && setSeed.code === run.definition.code) {
        run.seed = setSeed;
      }
    }
  } catch (error) {
    // A refusal is final; a run that could not reach the server stays kept,
    // so the start page can carry it on and send it again.
    const isRefused = error.status >= 400 && error.status < 500 && error.status !== 429;
    if (isRefused) {
      forgetUnfinishedRun(run.ticket.game_id);
    }
    const keptRun = readUnfinishedRun(run.definition.id);
    if (!isRefused && keptRun !== null && keptRun.gameId === run.ticket.game_id) {
      outcome.note = `${errorText(error, "You went offline.")} Your score hasn't been sent yet. Choose Continue today's run on the start page to send it again.`;
    } else {
      outcome.note = `${errorText(error, "You went offline.")} This score won't be ranked.`;
    }
    return outcome;
  }
  forgetUnfinishedRun(run.ticket.game_id);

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
    throw new ApiError(0, "not_ranked", "You played this one offline, so it can't be ranked.");
  }
  if (run.custom) {
    throw new ApiError(409, "custom_seed", "Games from a pasted seed aren't ranked.");
  }
  if (run.definition.unranked) {
    throw new ApiError(409, "unranked", "These are practice games, so they aren't ranked.");
  }
  if (!name) {
    throw new ApiError(400, "empty_name", "Save a name in Settings first.");
  }
  return call("POST", "/api/leaderboard/submit", { game_id: run.ticket.game_id, client_key: clientKey(), name });
}

// The context a finished run's replay needs. Most games already hold it
// (run.context), and so does any run set up in the browser (offline, or a
// party game: no ticket). A game with a clientContext hook may have been
// played from a redacted one (no prompts, so a replay of it would score 0),
// so its full context is fetched from GET /api/game/context for the run's
// seed (for an online Unlimited set, the seed finishGame was given), which
// gives a past day's stored set or rebuilds a practice set, and today's set
// is refused there (403). The fetched context must give the run's own score
// for the run's log; if it does not (the set has changed since), it is not
// used. Throws ApiError with a message fit to show.
export async function replayContext(run, result) {
  if (typeof run.definition.clientContext !== "function" || !run.ticket) {
    return run.context;
  }
  const queryParameters = new URLSearchParams({ game: run.definition.id, seed: run.seed.text });
  let data;
  try {
    data = await call("GET", `/api/game/context?${queryParameters}`, undefined, { timeout: 10000 });
  } catch (error) {
    if (error.status === 403) {
      throw new ApiError(403, "daily_locked", "You can watch the replay of today's set once the day is over.");
    }
    throw error;
  }
  const mismatch = new ApiError(409, "replay_changed", "This set has changed since you played it, so we can't show the replay.");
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
