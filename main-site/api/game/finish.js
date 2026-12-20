// POST /api/game/finish  { game_id, client_key, log }
//   -> { score, breakdown, ranked }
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
// After a ranked finish is stored, the game's afterFinish hook runs
// (Destinillion counts the answers there); a failure in it is logged and
// never fails the finish.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { dayWindow } from "../_lib/daily.js";
import { browserPlayedError, hasPlayedRow } from "../_lib/daily-plays.js";
import { readCheckpoint, logStartsWith } from "../_lib/turn-checkpoint.js";
import { gameOf, judge, readLog, seedFor } from "../_lib/verify.js";
import { unpackLog } from "../../js/engine/record.js";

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
  const refusal = new HttpError(409, "turns_unchecked", "That game's turns were not timed by the server.");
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
    throw new HttpError(404, "not_found", "That game does not exist.");
  }
  if (game.client_key !== key) {
    throw new HttpError(403, "not_yours", "That game was started in a different browser.");
  }
  if (game.finished_at) {
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }
  const elapsedMilliseconds = Date.now() - Date.parse(game.started_at);
  if (elapsedMilliseconds > EXPIRES_MILLISECONDS) {
    throw new HttpError(410, "expired", "That game started more than 6 hours ago.");
  }

  const gameDefinition = gameOf(game.game);
  if (gameDefinition.rulesVersion !== game.rules_version) {
    throw new HttpError(409, "rules_changed", "The game was updated while you played. Start a new one.");
  }
  const seed = seedFor(gameDefinition, game.seed);
  const { log, packed } = await readLog(body.log);
  const { summary, result, state } = judge(gameDefinition, seed, game.context, log, elapsedMilliseconds);
  if (gameDefinition.serverTurns && !game.custom_seed) {
    const checkpoint = await checkServerTurns(game.log, log, result.turnCount);
    const day = rankedDayOf(gameDefinition, game);
    if (day !== null) {
      await checkDailyRun(gameDefinition, game, id, key, day, checkpoint);
    }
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
    throw new HttpError(409, "already_finished", "That game is already finished.");
  }

  if (!game.custom_seed) {
    await runAfterFinish(gameDefinition, { gameId: id, seed, context: game.context, state, request });
  }

  return { score: result.score, breakdown: presentBreakdown(result), ranked: !game.custom_seed };
});
