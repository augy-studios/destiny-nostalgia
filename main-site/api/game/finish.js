// POST /api/game/finish  { game_id, client_key, log }
//   -> { score, breakdown, ranked, seed?, counting? }
// Sent the moment a game ends, so the clock stops then and not whenever the
// player gets round to submitting. The server replays the log, checks it, and
// stores the score it worked out itself; the browser's own figure is never
// asked for. log is the packed text from js/engine/record.js (an array of
// entries is accepted too).
//
// Only the browser that started the game (same client_key) may finish it.
// Only the columns needed to check the game are read, and the reply carries
// only the score and the working the score page shows.
//
// A game whose turns the server timed (definition.serverTurns) must, when it
// is ranked, carry on from the turn checkpoint its turn endpoint kept in the
// row's log column, and that checkpoint must cover every turn: otherwise
// 409 turns_unchecked. When it is a daily run (its context has a day, by
// the definition's contextDay), every lock must also have been accepted
// before that day ended (409 day_over: after the reset the day's set is
// public), and this browser may have no other row of that day that was shown
// a prompt (409 played_today: one ranked run a day, api/_lib/daily-plays.js).
// A turn whose lock the server took late (after its limit and the slack,
// see isLateTurn) must hold no move but that lock, so it scored 0 (409
// too_slow otherwise; the turn endpoint already refuses it).
//
// Such a game's clock stopped when the server took its last lock, so its
// log is held to that moment rather than to when the finish arrived: a
// finish sent again after a reload, or after a phone woke up, still counts.
// After a ranked finish is stored, the game's afterFinish hook runs
// (Destinillion counts the answers there); a failure in it is logged and
// never fails the finish.
//
// A game whose turn limit depends on the run (a turnMillisecondsOf hook:
// Destinillion's online Unlimited, held to the 25, 60 or 250 seconds a
// prompt chosen at its start) is judged by that limit
// (api/_lib/turn-checkpoint.js timedDefinition): an answer after it, by the
// log's clock, is 409 too_slow, and so is a turn the server locked late with
// more than its lock in it, as for the Daily set.
//
// An unranked practice run whose set the server picked for it (the game's
// issuedSeed hook gives the seed that set was built from: Destinillion's
// online Unlimited) is held to its own chosen limit only (above), but it
// counts toward the answer percentages only when every turn was handed out
// and locked
// through the turn endpoint (the checkpoint covers every turn and the log
// carries on from it), every lock came within countedTurnMilliseconds +
// TURN_SLACK_MILLISECONDS of its hand-out on the server's clock, and every
// answer within countedTurnMilliseconds + 2.5 s of its turn opening by the
// log's clock (the Daily set's own limits: 25 + 5 and 25 + 2.5 seconds for
// Destinillion, whatever time the player chose). Then the game's
// afterPracticeFinish hook counts it, once (migration 011; there is no daily
// cap per address, by choice). The reply adds:
//   seed      the seed the set was built from (until now only the server had
//             it), so the score page can share and replay the same set
//   counting  "counted", or why not: "late" (an answer came after the time),
//             "unchecked" (a turn was not timed by the server) or
//             "unavailable" (counting is off, failed, or the game was
//             already counted)
// Party, offline and pasted-seed runs get neither.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { dayWindow } from "../_lib/daily.js";
import { browserPlayedError, hasPlayedRow } from "../_lib/daily-plays.js";
import { isLateTurn, logStartsWith, readCheckpoint, timedDefinition, TURN_SLACK_MILLISECONDS } from "../_lib/turn-checkpoint.js";
import { checkTurnDeadlines, gameOf, judge, readLog, replayLog, seedFor } from "../_lib/verify.js";
import { unpackLog } from "../../js/engine/record.js";
import { turnsDone } from "../../js/engine/rules.js";

const EXPIRES_MILLISECONDS = 6 * 60 * 60 * 1000;

// The score working the page shows: totals, and for each turn only the
// points table's columns. Undo counts and other internals stay on the server.
// `ms` and `durationMs` keep their short names: they are JSON fields the
// browser reads (older cached pages too), so they must not change.
function presentBreakdown(result) {
  const turns = result.turns.map((turn) => {
    return {
      turn: turn.turn,
      base: turn.base,
      ms: turn.ms,
      progress: turn.progress,
      speed: turn.speed,
      points: turn.points,
    };
  });
  return {
    score: result.score,
    sum: result.sum,
    length: result.length,
    pace: result.pace,
    turns,
    durationMs: result.durationMs,
    turnCount: result.turnCount,
  };
}

// For a ranked game whose turns the server timed: throws 409 turns_unchecked
// unless the row's turn checkpoint saw every turn handed out and locked in
// time, and the finished log carries on from the checkpoint's log entry for
// entry (so no turn was replayed differently after the server checked it).
// Returns the checkpoint.
async function checkServerTurns(storedLog, log, turnCount) {
  const refusal = new HttpError(409, "turns_unchecked", "We couldn't time every answer in that game, so it can't be ranked.");
  const checkpoint = readCheckpoint(storedLog);
  if (!checkpoint) {
    throw refusal;
  }
  if (checkpoint.openedOffsets.length < turnCount || checkpoint.closedOffsets.length < turnCount) {
    throw refusal;
  }
  let prefixLog = [];
  if (checkpoint.packedPrefix !== "") {
    prefixLog = await unpackLog(checkpoint.packedPrefix);
  }
  if (!prefixLog || !logStartsWith(log, prefixLog)) {
    throw refusal;
  }
  return checkpoint;
}

// For a game whose turns the server timed: the milliseconds after started_at
// when the server took the game's last lock, when the row's checkpoint saw
// every turn of this log handed out and locked; otherwise null. The game was
// over then on the server's clock, so judge() holds the log to that moment
// rather than to when the finish arrived.
function serverEndOffset(gameDefinition, seed, game, log) {
  const checkpoint = readCheckpoint(game.log);
  if (checkpoint === null || checkpoint.closedOffsets.length === 0) {
    return null;
  }
  const { result } = replayLog(gameDefinition, seed, game.context, log);
  if (!result || checkpoint.closedOffsets.length < result.turnCount || checkpoint.openedOffsets.length < result.turnCount) {
    return null;
  }
  return checkpoint.closedOffsets[checkpoint.closedOffsets.length - 1];
}

// How many moves each turn had while it was open, along a judged game's
// trace: a move counts for the turn that was open just before it.
function movesPerTurn(gameDefinition, traceResult) {
  const moveCounts = [];
  const frames = traceResult.frames;
  for (let frameIndex = 1; frameIndex < frames.length; frameIndex += 1) {
    const previousState = frames[frameIndex - 1].state;
    let isOpen = !gameDefinition.isOver(previousState);
    if (isOpen && typeof gameDefinition.isTurnOpen === "function") {
      isOpen = Boolean(gameDefinition.isTurnOpen(previousState));
    }
    if (frames[frameIndex].kind === "a" && isOpen) {
      const turnIndex = turnsDone(gameDefinition, previousState);
      let movesSoFar = 0;
      if (Number.isInteger(moveCounts[turnIndex])) {
        movesSoFar = moveCounts[turnIndex];
      }
      moveCounts[turnIndex] = movesSoFar + 1;
    }
  }
  return moveCounts;
}

// 409 too_slow unless every turn the server locked late (isLateTurn) had
// its lock as its only move: time ran out, so nothing sent in it may count.
function checkLateTurns(gameDefinition, checkpoint, traceResult) {
  const moveCounts = movesPerTurn(gameDefinition, traceResult);
  checkpoint.closedOffsets.forEach((closedOffset, turnIndex) => {
    if (isLateTurn(gameDefinition, checkpoint.openedOffsets[turnIndex], closedOffset) && moveCounts[turnIndex] !== 1) {
      throw new HttpError(409, "too_slow", "An answer came in after time ran out.");
    }
  });
}

// The day of a ranked game's set ("YYYY-MM-DD") when the game has days and
// its context names one, otherwise null.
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

// For a ranked daily run whose turns the server timed: 409 day_over unless
// every lock the server accepted came before the day ended (the turn
// endpoint refuses later ones, so this only holds the line), and 409
// played_today when this browser has another row of the day that was shown a
// prompt (two tickets taken before either was played: only one may count).
async function checkDailyRun(gameDefinition, game, gameId, key, day, checkpoint) {
  const dayEnd = dayWindow(day).end.getTime();
  const startedAt = Date.parse(game.started_at);
  for (const closedOffset of checkpoint.closedOffsets) {
    if (startedAt + closedOffset >= dayEnd) {
      throw new HttpError(409, "day_over", "That set ended before this run was over, so it can't be scored.");
    }
  }
  if (await hasPlayedRow(gameDefinition, key, day, gameId)) {
    throw browserPlayedError(gameDefinition, day);
  }
}

// The seed of a practice run's set when the server picked that set for the
// run (the game's issuedSeed hook), or null for every other game: a ranked
// one, a pasted seed, a game without the hook.
function issuedSeedOf(gameDefinition, game) {
  if (!game.custom_seed || typeof gameDefinition.issuedSeed !== "function") {
    return null;
  }
  const issuedSeedText = gameDefinition.issuedSeed(game.context);
  if (typeof issuedSeedText !== "string") {
    return null;
  }
  return issuedSeedText;
}

// For a practice run whose set the server picked: 409 too_slow when a turn
// the server locked late (after its chosen limit and the slack) held more
// than its lock, as for a ranked run. The turn endpoint already refuses such
// a lock; this holds the line. A run whose turns were not all timed by the
// server is left alone here (it just never counts).
async function checkPracticeLateTurns(gameDefinition, storedLog, log, traceResult, turnCount) {
  let checkpoint;
  try {
    checkpoint = await checkServerTurns(storedLog, log, turnCount);
  } catch (error) {
    if (error instanceof HttpError && error.code === "turns_unchecked") {
      return;
    }
    throw error;
  }
  checkLateTurns(gameDefinition, checkpoint, traceResult);
}

// Whether a practice run whose set the server picked kept to the counted
// time on every turn (see the top of this file). Returns "ok", "unchecked"
// (the turns were not all timed by the server, or the game sets no counted
// time) or "late". storedLog is the row's log column (the checkpoint) before
// the finish, log the finished log, traceResult its replay's trace.
async function practiceTiming(gameDefinition, storedLog, log, traceResult, turnCount) {
  const countedMilliseconds = gameDefinition.countedTurnMilliseconds;
  if (!Number.isFinite(countedMilliseconds) || countedMilliseconds <= 0) {
    return "unchecked";
  }
  let checkpoint;
  try {
    checkpoint = await checkServerTurns(storedLog, log, turnCount);
  } catch (error) {
    if (error instanceof HttpError && error.code === "turns_unchecked") {
      return "unchecked";
    }
    throw error;
  }
  // The server's clock: each lock after its own hand-out.
  for (let turnIndex = 0; turnIndex < turnCount; turnIndex += 1) {
    const turnMilliseconds = checkpoint.closedOffsets[turnIndex] - checkpoint.openedOffsets[turnIndex];
    if (turnMilliseconds > countedMilliseconds + TURN_SLACK_MILLISECONDS) {
      return "late";
    }
  }
  // The log's clock: every answer within the time, as the judge holds the
  // Daily set to it.
  try {
    checkTurnDeadlines({ ...gameDefinition, maxTurnMilliseconds: countedMilliseconds }, traceResult);
  } catch (error) {
    if (error instanceof HttpError && error.code === "too_slow") {
      return "late";
    }
    throw error;
  }
  return "ok";
}

// Counts a finished practice run that kept to the time, through the game's
// afterPracticeFinish hook (told { gameId, context, state, request }).
// Returns "counted" when the hook says "ok" and "unavailable" otherwise
// (counting is off, or it failed: that is logged and never fails the
// finish).
async function countPracticeRun(gameDefinition, information) {
  if (typeof gameDefinition.afterPracticeFinish !== "function") {
    return "unavailable";
  }
  try {
    const status = await gameDefinition.afterPracticeFinish(information);
    if (status === "ok") {
      return "counted";
    }
  } catch (error) {
    console.error(error);
  }
  return "unavailable";
}

// Runs the game's afterFinish hook for a ranked finish that is now stored.
// It is told { gameId, seed, context, state, request }; anything it throws is
// logged, because the finish itself has already succeeded.
async function runAfterFinish(gameDefinition, information) {
  if (typeof gameDefinition.afterFinish !== "function") {
    return;
  }
  try {
    await gameDefinition.afterFinish(information);
  } catch (error) {
    console.error(error);
  }
}

export default endpoint("POST", async ({ request, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);

  await limit(request, "finish", 600, 60);

  const games = await rest(
    `destinycorridors_games?id=eq.${id}` +
      "&select=client_key,finished_at,started_at,game,rules_version,seed,context,custom_seed,log",
  );
  let game;
  if (games) {
    game = games[0];
  }
  if (!game) {
    throw new HttpError(404, "not_found", "We can't find that game.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  }
  if (game.finished_at) {
    throw new HttpError(409, "already_finished", "That game is already over.");
  }
  const elapsedMilliseconds = Date.now() - Date.parse(game.started_at);
  if (elapsedMilliseconds > EXPIRES_MILLISECONDS) {
    throw new HttpError(410, "expired", "That game started more than 6 hours ago, so it's timed out.");
  }

  const storedGameDefinition = gameOf(game.game);
  if (storedGameDefinition.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game got an update while you were playing. Start a new one.");
  }
  // The game's definition with this run's turn limit (see the top of this
  // file).
  const gameDefinition = timedDefinition(storedGameDefinition, game.context);
  const seed = seedFor(gameDefinition, game.seed);
  const { log, packed } = await readLog(body.log);
  let judgedMilliseconds = elapsedMilliseconds;
  if (gameDefinition.serverTurns) {
    // Never earlier than the log's own end, so a log that is ahead of the
    // server's times is judged exactly as before; only a finish that came
    // long after the last lock is held to that lock instead.
    const endOffset = serverEndOffset(gameDefinition, seed, game, log);
    if (endOffset !== null && log.length > 0) {
      const logEnd = Number(log[log.length - 1][0]);
      judgedMilliseconds = Math.min(elapsedMilliseconds, Math.max(endOffset, logEnd));
    }
  }
  const { summary, result, state, traceResult } = judge(gameDefinition, seed, game.context, log, judgedMilliseconds);
  if (gameDefinition.serverTurns && !game.custom_seed) {
    const checkpoint = await checkServerTurns(game.log, log, result.turnCount);
    const day = rankedDayOf(gameDefinition, game);
    if (day !== null) {
      await checkDailyRun(gameDefinition, game, id, key, day, checkpoint);
    }
    checkLateTurns(gameDefinition, checkpoint, traceResult);
  }
  // A practice run whose set the server picked: held to its chosen limit on
  // the server's clock as well, and whether it may count. Read before the
  // finish overwrites the checkpoint in the log column.
  const issuedSeedText = issuedSeedOf(gameDefinition, game);
  let timing = null;
  if (issuedSeedText !== null) {
    await checkPracticeLateTurns(gameDefinition, game.log, log, traceResult, result.turnCount);
    timing = await practiceTiming(gameDefinition, game.log, log, traceResult, result.turnCount);
  }

  // Only the first finish counts: the row must still be unfinished, and it
  // must still belong to this browser. Only the id is asked back, never the
  // stored row.
  const updatedRows = await rest(`destinycorridors_games?id=eq.${id}&client_key=eq.${key}&finished_at=is.null&select=id`, {
    method: "PATCH",
    prefer: "return=representation",
    body: {
      finished_at: new Date().toISOString(),
      log: packed,
      score: result.score,
      turns: result.turnCount,
      duration_ms: summary.durationMilliseconds,
      undos: summary.undos,
      verified: true,
    },
  });
  if (!updatedRows || !updatedRows.length) {
    throw new HttpError(409, "already_finished", "That game is already over.");
  }

  if (!game.custom_seed) {
    await runAfterFinish(gameDefinition, { gameId: id, seed, context: game.context, state, request });
  }

  const reply = { score: result.score, breakdown: presentBreakdown(result), ranked: !game.custom_seed };
  if (issuedSeedText !== null) {
    let counting = timing;
    if (timing === "ok") {
      counting = await countPracticeRun(gameDefinition, { gameId: id, context: game.context, state, request });
    }
    reply.seed = issuedSeedText;
    reply.counting = counting;
  }
  return reply;
});
