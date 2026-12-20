// POST /api/destinillion/turn  { game_id, client_key, log }
//   -> { phase: "open", prompt: PromptView, seconds: 20 }
//   or { phase: "reveal", reveal: RevealView, isOver: boolean }
// Hands out a Daily game's prompts one at a time and checks each locked turn
// on the server's own clock (critique A1 and A2). The browser holds only a
// redacted context, so it learns a prompt when it is handed out here, and an
// answer's rarity once its turn is locked.
//
// log is the packed log so far (or an array of entries; empty or missing for
// the first call). The server replays it against the stored, full context
// and compares it with the checkpoint kept in the unfinished row's `log`
// column (api/_lib/turn-checkpoint.js: the log as of the last accepted call,
// and when each turn was handed out and locked, in milliseconds after
// started_at). The log must always carry on from the checkpoint's log.
//   - A turn is open and was not handed out yet (the log is empty, or its
//     last action is { next: true }), and nothing was played in it: record
//     the hand-out time and reply "open" with the prompt.
//   - A turn is open and was handed out: reply "open" again with the seconds
//     left (a reload can carry on); nothing is stored.
//   - The last action locked a turn that was handed out and not yet locked:
//     refuse 409 too_slow when more than maxTurnMilliseconds +
//     TURN_SLACK_MILLISECONDS have passed on the server's clock since it was
//     handed out; otherwise record the lock time and reply "reveal" (isOver
//     after the last prompt).
//   - The last action locked a turn whose lock was already recorded: reply
//     "reveal" again; nothing is stored.
//   - Anything else (a turn played before it was handed out, a lock that
//     skipped this endpoint): 409 bad_turn.
// finish.js later refuses a serverTurns game unless every turn's lock was
// recorded here and its final log carries on from the checkpoint.
//
// Each write is a compare and swap on the checkpoint that was read
// (api/_lib/turn-checkpoint.js checkpointMatchFilter): two calls that read
// the same checkpoint at once cannot both be accepted. The one that loses
// gets the winner's reply when it sent the same log (a repeated request),
// and 409 bad_turn otherwise, so one turn can never be locked with two
// answers and two reveals.
//
// A ranked daily row (not a pasted seed, a context with a day) has two more
// rules:
//   - Nothing new is handed out or locked once its day is over (409
//     day_over): after the 17:00 UTC reset the day's whole set is public
//     (GET /api/game/context with the day's seed). Asking again for a turn
//     that was already handed out or locked is still answered.
//   - Its first prompt is handed out only when this browser has no other
//     row of that day that was shown a prompt, and this address has not had
//     its ranked run of the day (api/_lib/daily-plays.js): 409 played_today.
//
// Only the browser that started the game (same client_key) may call it, only
// while the row is unfinished, only for games with serverTurns. Errors:
// 400 bad_log / bad_action / unknown_game, 403 not_yours, 404 not_found,
// 409 already_finished / rules_changed / too_slow / bad_turn / day_over /
// played_today, 410 expired,
// 413 log_too_big, 429 slow_down. Only the prompt's or reveal's own fields
// are sent, never the context.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { dayOf, RESET_HOUR_UTC } from "../_lib/daily.js";
import { addressPlayedError, browserPlayedError, claimAddressPlay, hasPlayedRow } from "../_lib/daily-plays.js";
import { readLog, replayLog, seedFor } from "../_lib/verify.js";
import {
  checkpointMatchFilter,
  checkpointText,
  logStartsWith,
  readCheckpoint,
  TURN_SLACK_MILLISECONDS,
} from "../_lib/turn-checkpoint.js";
import { turnsDone } from "../../js/engine/rules.js";
import { unpackLog } from "../../js/engine/record.js";
import { getGame } from "../../js/games/index.js";
import { promptView, revealView } from "../../js/games/destinillion.js";

// The same limit as finish.js: a game older than this cannot be played on.
const EXPIRES_MILLISECONDS = 6 * 60 * 60 * 1000;

// Turn calls allowed per address per ten minutes: a set is 16 calls at most
// (an open and a lock for each of 8 prompts), so this is a dozen sets.
const TURN_CALLS_PER_WINDOW = 200;

// The game definition for a stored game id, from the registry. Only games
// with serverTurns may use this endpoint.
function turnGameOf(gameId) {
  const gameDefinition = getGame(gameId);
  if (gameDefinition === null || !gameDefinition.serverTurns) {
    throw new HttpError(400, "unknown_game", "That game does not hand out its turns here.");
  }
  return gameDefinition;
}

// Whether a value is an empty log as the first call may send it: missing,
// empty text or an empty list.
function isEmptyLog(value) {
  if (value === null || value === undefined || value === "") {
    return true;
  }
  return Array.isArray(value) && value.length === 0;
}

// The log from the request as { log, packed }; an empty log is [] with
// packed "" (the checkpoint's "nothing yet").
async function requestLog(value) {
  if (isEmptyLog(value)) {
    return { log: [], packed: "" };
  }
  return readLog(value);
}

// The log stored in a checkpoint, unpacked ([] for "").
async function checkpointLog(checkpoint) {
  if (checkpoint.packedPrefix === "") {
    return [];
  }
  const log = await unpackLog(checkpoint.packedPrefix);
  if (!log) {
    throw new HttpError(409, "bad_turn", "That game's turns could not be read. Start a new one.");
  }
  return log;
}

// Whether a state's turn is open: not over, and open by the game's own rule
// (a game without isTurnOpen is always open).
function isStateOpen(gameDefinition, state) {
  if (gameDefinition.isOver(state)) {
    return false;
  }
  if (typeof gameDefinition.isTurnOpen !== "function") {
    return true;
  }
  return Boolean(gameDefinition.isTurnOpen(state));
}

// How many states along the trace had turn `turnIndex` open. A turn that is
// being handed out must have been open in exactly one: the last one (nothing
// was played in it yet).
function openFramesOfTurn(gameDefinition, traceResult, turnIndex) {
  let openFrameCount = 0;
  for (const frame of traceResult.frames) {
    if (isStateOpen(gameDefinition, frame.state) && turnsDone(gameDefinition, frame.state) === turnIndex) {
      openFrameCount += 1;
    }
  }
  return openFrameCount;
}

// The 409 for a call that does not follow the turns as handed out.
function badTurnError() {
  return new HttpError(409, "bad_turn", "That turn was not handed out by the server. Start a new game.");
}

// The whole seconds left on an open turn, or null for a game with no turn
// limit.
function secondsLeft(gameDefinition, openedOffset, nowOffset) {
  const maximumMilliseconds = gameDefinition.maxTurnMilliseconds;
  if (!Number.isFinite(maximumMilliseconds) || maximumMilliseconds <= 0) {
    return null;
  }
  return Math.max(0, Math.ceil((maximumMilliseconds - (nowOffset - openedOffset)) / 1000));
}

// Stores a new checkpoint in the unfinished row, still only for this browser,
// and only while the row still holds `storedText` (the log column as it was
// read). Returns true when it was stored, false when the row was finished or
// another request stored a checkpoint first.
async function storeCheckpoint(gameId, key, storedText, checkpoint) {
  const matchFilter = checkpointMatchFilter(storedText);
  if (matchFilter === null) {
    return false;
  }
  const updatedRows = await rest(
    `destinycorridors_games?id=eq.${gameId}&client_key=eq.${key}&finished_at=is.null&log=${matchFilter}&select=id`,
    { method: "PATCH", prefer: "return=representation", body: { log: checkpointText(checkpoint) } },
  );
  return Array.isArray(updatedRows) && updatedRows.length > 0;
}

// The row's checkpoint as it is now, or null when the row is finished, gone
// or holds no checkpoint. Read after a write lost its compare and swap.
async function checkpointNow(gameId, key) {
  const rows = await rest(`destinycorridors_games?id=eq.${gameId}&client_key=eq.${key}&finished_at=is.null&select=log`);
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  return readCheckpoint(rows[0].log);
}

// Whether a checkpoint is the one this call meant to store: the same log,
// and as many turns handed out and locked (only the server times differ).
// A repeated request that lost the race to its twin is answered as if it
// had won.
function isSameProgress(stored, intended) {
  if (stored === null) {
    return false;
  }
  return (
    stored.packedPrefix === intended.packedPrefix &&
    stored.openedOffsets.length === intended.openedOffsets.length &&
    stored.closedOffsets.length === intended.closedOffsets.length
  );
}

// Stores a checkpoint (see storeCheckpoint). When another request got there
// first, returns that request's checkpoint if it carries the same progress,
// and throws 409 bad_turn (or already_finished) otherwise. Returns the
// checkpoint that stands.
async function storeOrMatch(gameId, key, storedText, intended) {
  if (await storeCheckpoint(gameId, key, storedText, intended)) {
    return intended;
  }
  const standing = await checkpointNow(gameId, key);
  if (standing === null) {
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }
  if (!isSameProgress(standing, intended)) {
    throw badTurnError();
  }
  return standing;
}

// The 409 for a ranked daily run whose day ended before this call.
function dayOverError() {
  return new HttpError(
    409,
    "day_over",
    `That set ended at the ${RESET_HOUR_UTC}:00 UTC reset, so this run can't go on. Today's new set is ready.`,
  );
}

// The day a ranked daily row's set belongs to ("YYYY-MM-DD"), or null for
// any other row: a pasted seed, a game without days, a context with no day.
function rankedDayOf(gameDefinition, game) {
  if (game.custom_seed || typeof gameDefinition.contextDay !== "function") {
    return null;
  }
  const day = gameDefinition.contextDay(game.context);
  if (typeof day !== "string") {
    return null;
  }
  return day;
}

// Before a ranked daily run's first prompt is handed out: 409 played_today
// when this browser already has another row of the day that was shown a
// prompt, or this address has had its ranked run of the day. Uses up the
// address's run otherwise. A twin request of this same hand-out that got the
// address's run first is let through when the row shows it was handed out.
async function claimFirstPrompt(gameDefinition, gameId, key, day, request, packed) {
  if (await hasPlayedRow(gameDefinition, key, day, gameId)) {
    throw browserPlayedError(gameDefinition, day);
  }
  if (await claimAddressPlay(gameDefinition, day, request)) {
    return;
  }
  const standing = await checkpointNow(gameId, key);
  if (standing !== null && standing.openedOffsets.length > 0 && standing.packedPrefix === packed) {
    return;
  }
  throw addressPlayedError(gameDefinition, day);
}

export default endpoint("POST", async ({ request, body }) => {
  const gameId = uuid(body.game_id);
  const key = clientKey(body.client_key);

  await limit(request, "dn-turn", 600, TURN_CALLS_PER_WINDOW);

  const games = await rest(
    `destinycorridors_games?id=eq.${gameId}` +
      "&select=client_key,finished_at,started_at,game,rules_version,seed,context,custom_seed,log",
  );
  let game = null;
  if (Array.isArray(games) && games.length > 0) {
    game = games[0];
  }
  if (game === null) {
    throw new HttpError(404, "not_found", "That game does not exist.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  }
  if (game.finished_at) {
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }
  // Milliseconds since the server started the game (never below 0, should
  // the database's clock be a little ahead of this one).
  const nowOffset = Math.max(0, Date.now() - Date.parse(game.started_at));
  if (nowOffset > EXPIRES_MILLISECONDS) {
    throw new HttpError(410, "expired", "That game started more than 6 hours ago.");
  }

  const gameDefinition = turnGameOf(game.game);
  if (gameDefinition.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game was updated while you played. Start a new one.");
  }
  const seed = seedFor(gameDefinition, game.seed);
  const { log, packed } = await requestLog(body.log);
  // A ranked daily run's day, and whether it has ended (then only turns the
  // server already handed out or locked are answered again).
  const rankedDay = rankedDayOf(gameDefinition, game);
  const isDayOver = rankedDay !== null && dayOf() > rankedDay;

  // The first call finds no checkpoint (the log column is still empty).
  let checkpoint = readCheckpoint(game.log);
  if (checkpoint === null) {
    if (game.log !== null && game.log !== undefined && game.log !== "") {
      throw badTurnError();
    }
    checkpoint = { packedPrefix: "", openedOffsets: [], closedOffsets: [] };
  }
  if (!logStartsWith(log, await checkpointLog(checkpoint))) {
    throw badTurnError();
  }

  const { state, traceResult } = replayLog(gameDefinition, seed, game.context, log);
  const lockedCount = turnsDone(gameDefinition, state);
  const openedOffsets = checkpoint.openedOffsets;
  const closedOffsets = checkpoint.closedOffsets;

  if (isStateOpen(gameDefinition, state)) {
    const openTurn = lockedCount;
    if (closedOffsets.length !== openTurn) {
      throw badTurnError();
    }
    // Handed out already: say so again, with the time left.
    if (openedOffsets.length === openTurn + 1) {
      return {
        phase: "open",
        prompt: promptView(game.context, openTurn),
        seconds: secondsLeft(gameDefinition, openedOffsets[openTurn], nowOffset),
      };
    }
    // Hand it out now, if nothing was played in it before.
    if (openedOffsets.length !== openTurn || openFramesOfTurn(gameDefinition, traceResult, openTurn) !== 1) {
      throw badTurnError();
    }
    if (isDayOver) {
      throw dayOverError();
    }
    if (rankedDay !== null && openTurn === 0) {
      await claimFirstPrompt(gameDefinition, gameId, key, rankedDay, request, packed);
    }
    const handedOut = await storeOrMatch(gameId, key, game.log, {
      packedPrefix: packed,
      openedOffsets: [...openedOffsets, nowOffset],
      closedOffsets,
    });
    return {
      phase: "open",
      prompt: promptView(game.context, openTurn),
      seconds: secondsLeft(gameDefinition, handedOut.openedOffsets[openTurn], nowOffset),
    };
  }

  // The last action locked a turn.
  if (lockedCount === 0) {
    throw badTurnError();
  }
  const lockedTurn = lockedCount - 1;
  const isOver = Boolean(gameDefinition.isOver(state));
  if (closedOffsets.length === lockedCount && openedOffsets.length === lockedCount) {
    // Already recorded: the same reveal again.
    return { phase: "reveal", reveal: revealView(game.context, state, lockedTurn), isOver };
  }
  if (closedOffsets.length !== lockedTurn || openedOffsets.length !== lockedCount) {
    throw badTurnError();
  }
  const maximumMilliseconds = gameDefinition.maxTurnMilliseconds;
  const isLimited = Number.isFinite(maximumMilliseconds) && maximumMilliseconds > 0;
  if (isLimited && nowOffset - openedOffsets[lockedTurn] > maximumMilliseconds + TURN_SLACK_MILLISECONDS) {
    throw new HttpError(409, "too_slow", "That answer came after time ran out.");
  }
  if (isDayOver) {
    throw dayOverError();
  }
  await storeOrMatch(gameId, key, game.log, {
    packedPrefix: packed,
    openedOffsets,
    closedOffsets: [...closedOffsets, nowOffset],
  });
  return { phase: "reveal", reveal: revealView(game.context, state, lockedTurn), isOver };
});
