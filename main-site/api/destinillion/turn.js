// POST /api/destinillion/turn  { game_id, client_key, log }
//   -> { phase: "open", prompt: PromptView, seconds: 25, milliseconds: 25000,
//        isLate: false, accepts: ["0a1b2c", ...] }
//   or { phase: "reveal", reveal: RevealView, isOver: boolean, isLate: boolean }
// Hands out a Daily game's prompts one at a time and checks each locked turn
// on the server's own clock, so nobody can see a prompt early or take longer
// than everyone else. The browser holds only a redacted context, so it
// learns which names fit a prompt when the prompt is handed out here
// (`accepts`, the sorted answer and alias ids from acceptsOf in
// js/games/destinillion.js: no shares, counts or order, never for the bonus
// prompt, which has one try and is judged here), and their rarity only once
// its turn is locked. The browser judges every try at once from `accepts`
// (no request per wrong name) and locks right after the first name that
// fits; the replay here holds the log to the rules (a send after a fitting
// send, a 21st send or a second send on the bonus is 400 bad_action).
//
// The 25 seconds of a prompt start at its hand-out, on the server's clock.
// The flight after a lock is free time: the next prompt is handed out, and
// its clock starts, only when the browser asks with a log ending in
// { next: true }.
//
// An online Unlimited run whose set the server picked plays the same way
// (its definition has serverTurns, and start.js sent it a redacted context),
// held to the seconds a prompt the player chose at the start (25, 60 or no limit,
// stored in its context; api/_lib/turn-checkpoint.js timedDefinition), with
// the same late rules as the Daily set and no day rules. finish.js counts
// such a run toward the answer percentages only when every lock came within
// the Daily set's time.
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
//   - A turn is open and was handed out: reply "open" again with the time
//     left (a reload, or a tab that comes back into view, can carry on);
//     nothing is stored. isLate says its time ran out on the server's clock
//     (see below), so only a lock with no answer is taken now.
//   - The last action locked a turn that was handed out and not yet locked:
//     when more than maxTurnMilliseconds + TURN_SLACK_MILLISECONDS have
//     passed on the server's clock since it was handed out, the turn is late.
//     A late lock is taken only when it is the turn's one move (no answer
//     was sent in it, so it scores 0: "Time ran out"); a late lock with an
//     answer is refused 409 too_slow, and the browser sends the lock again
//     without the answer. The same 409 comes when a send in the log is
//     late by the log's own clock (more than the limit and 2.5 s after its
//     turn opened, verify.js checkTurnDeadlines), which finish.js would
//     refuse. Otherwise (or then) record the lock time and reply
//     "reveal" (isOver after the last prompt, isLate for a late lock). A
//     hidden tab, a phone that switched apps or a slow network so costs one
//     prompt, never the whole run, and being late gains nothing: the late
//     prompt scores 0, and the next one is handed out only after its { next },
//     on the server's clock as always.
//   - The last action locked a turn whose lock was already recorded: reply
//     "reveal" again (isLate from the recorded times); nothing is stored.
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
import { checkTurnDeadlines, readLog, replayLog, seedFor } from "../_lib/verify.js";
import { checkpointMatchFilter, checkpointText, isLateTurn, logStartsWith, readCheckpoint, timedDefinition } from "../_lib/turn-checkpoint.js";
import { turnsDone } from "../../js/engine/rules.js";
import { unpackLog } from "../../js/engine/record.js";
import { getGame } from "../../js/games/index.js";
import { acceptsOf, promptView, revealView } from "../../js/games/destinillion.js";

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
    throw new HttpError(400, "unknown_game", "That game can't be played here. Start it from the games page.");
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
    throw new HttpError(409, "bad_turn", "We couldn't read that game. Start a new one.");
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
  return new HttpError(409, "bad_turn", "We can't check that answer. Start a new game.");
}

// The game's turn limit in milliseconds, or null for a game with none.
function turnLimitOf(gameDefinition) {
  const maximumMilliseconds = gameDefinition.maxTurnMilliseconds;
  if (!Number.isFinite(maximumMilliseconds) || maximumMilliseconds <= 0) {
    return null;
  }
  return maximumMilliseconds;
}

// The "open" reply for a turn handed out at openedOffset: the prompt, and
// the time left on the server's clock as whole seconds (rounded up, for the
// screen) and as milliseconds (for the browser's own deadline), both null for
// a game with no limit and never below 0. isLate: the time and the slack have
// run out (isLateTurn in api/_lib/turn-checkpoint.js). accepts: the ids that
// fit a rarity prompt (acceptsOf), left out for the bonus prompt.
// gameDefinition is the run's timed definition (timedDefinition).
function openReply(gameDefinition, context, turnIndex, openedOffset, nowOffset) {
  const maximumMilliseconds = turnLimitOf(gameDefinition);
  let seconds = null;
  let milliseconds = null;
  if (maximumMilliseconds !== null) {
    milliseconds = Math.max(0, maximumMilliseconds - (nowOffset - openedOffset));
    seconds = Math.ceil(milliseconds / 1000);
  }
  const reply = {
    phase: "open",
    prompt: promptView(context, turnIndex),
    seconds,
    milliseconds,
    isLate: isLateTurn(gameDefinition, openedOffset, nowOffset),
  };
  const accepts = acceptsOf(context, turnIndex);
  if (accepts !== null) {
    reply.accepts = accepts;
  }
  return reply;
}

// Whether the last action of `log` is a lock the game allows late
// (lateActionAllowed), and the only move after the checkpoint's log, which
// ends where the turn was handed out: nothing was sent in the turn.
function isLoneLock(gameDefinition, log, checkpointLength) {
  if (log.length !== checkpointLength + 1 || typeof gameDefinition.lateActionAllowed !== "function") {
    return false;
  }
  const lastEntry = log[log.length - 1];
  return lastEntry[1] === "a" && Boolean(gameDefinition.lateActionAllowed(lastEntry[2]));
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
    throw new HttpError(409, "already_finished", "That game is already over.");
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
    `That set ended at the ${RESET_HOUR_UTC}:00 UTC reset, so you can't carry on with this run. Today's new set is ready.`,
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
    throw new HttpError(404, "not_found", "We couldn't find that game.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  }
  if (game.finished_at) {
    throw new HttpError(409, "already_finished", "That game is already over.");
  }
  // Milliseconds since the server started the game (never below 0, should
  // the database's clock be a little ahead of this one).
  const nowOffset = Math.max(0, Date.now() - Date.parse(game.started_at));
  if (nowOffset > EXPIRES_MILLISECONDS) {
    throw new HttpError(410, "expired", "That game started more than 6 hours ago, so it's timed out.");
  }

  const storedGameDefinition = turnGameOf(game.game);
  if (storedGameDefinition.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game got an update while you were playing. Start a new one.");
  }
  // The game's definition with this run's turn limit (the Daily's 25
  // seconds, or the time an online Unlimited run chose at its start).
  const gameDefinition = timedDefinition(storedGameDefinition, game.context);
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
  const storedLog = await checkpointLog(checkpoint);
  if (!logStartsWith(log, storedLog)) {
    throw badTurnError();
  }

  const { state, traceResult } = replayLog(gameDefinition, seed, game.context, log, { isStrict: true });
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
      return openReply(gameDefinition, game.context, openTurn, openedOffsets[openTurn], nowOffset);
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
    return openReply(gameDefinition, game.context, openTurn, handedOut.openedOffsets[openTurn], nowOffset);
  }

  // The last action locked a turn.
  if (lockedCount === 0) {
    throw badTurnError();
  }
  const lockedTurn = lockedCount - 1;
  const isOver = Boolean(gameDefinition.isOver(state));
  if (closedOffsets.length === lockedCount && openedOffsets.length === lockedCount) {
    // Already recorded: the same reveal again.
    const wasLate = isLateTurn(gameDefinition, openedOffsets[lockedTurn], closedOffsets[lockedTurn]);
    return { phase: "reveal", reveal: revealView(game.context, state, lockedTurn), isOver, isLate: wasLate };
  }
  if (closedOffsets.length !== lockedTurn || openedOffsets.length !== lockedCount) {
    throw badTurnError();
  }
  // Time ran out on the server's clock: only a lock with no answer is taken
  // (the turn scores 0). The browser sends it again without the answer.
  const isLate = isLateTurn(gameDefinition, openedOffsets[lockedTurn], nowOffset);
  if (isLate && !isLoneLock(gameDefinition, log, storedLog.length)) {
    throw new HttpError(409, "too_slow", "Time ran out before your answer got through, so that prompt scores 0.");
  }
  // The log's own clock too, as finish.js's judge will hold it: a send more
  // than the limit and 2.5 s after its turn opened is refused now (409
  // too_slow, and the browser sends the lock again alone), rather than
  // costing the whole run at the finish.
  checkTurnDeadlines(gameDefinition, traceResult);
  if (isDayOver) {
    throw dayOverError();
  }
  await storeOrMatch(gameId, key, game.log, {
    packedPrefix: packed,
    openedOffsets,
    closedOffsets: [...closedOffsets, nowOffset],
  });
  return { phase: "reveal", reveal: revealView(game.context, state, lockedTurn), isOver, isLate };
});
