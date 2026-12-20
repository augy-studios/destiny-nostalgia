// POST /api/leaderboard/submit  { game_id, client_key, name }
//   -> { name, score, turns, duration_ms, rank, best_score, total, games, total_rank }
// Puts a game the server has already verified (api/game/finish) on the board.
// The score comes from the stored row, never from the request. Whether the
// game may be ranked at all, and the overlap check, live in the SQL function,
// which also refuses a client_key that did not start the game. The game row
// is read only with the matching client_key, so nobody else's score is seen.
//
// A daily game (DAILY_GAMES in api/_lib/daily.js) has one more rule: a name
// may be on its board once per day (the day the game started in), refused
// with 409 already_today. With migration 007 the check runs inside the SQL
// function destinycorridors_destinillion_submit, under the same per-name
// lock as the rest of the submit, so it cannot race. Without 007 it is
// checked here first, which leaves a tiny race; the daily board keeps each
// name's first entry anyway.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { cleanName } from "../_lib/names.js";
import { rest, callRemoteProcedure } from "../_lib/supabase.js";
import { dayOf, dayWindow, isDailyGame } from "../_lib/daily.js";

// The replies that mean "migration 007 is not applied" (the same test as
// api/_lib/destinillion.js, kept here so this endpoint needs no game code).
const MISSING_OBJECT_PATTERN = /PGRST202|PGRST205|42P01|42883|\b404\b|does not exist|Could not find/;

// Whether 007's submit function answered last time. True until a call finds
// it missing; then false until the instance restarts.
let isDailySubmitReady = true;

// Each refusal the SQL function can give: [HTTP status, message].
const REFUSALS = {
  not_found: [404, "That game does not exist."],
  not_yours: [403, "That game was started in a different browser."],
  unfinished: [409, "That game has not been finished and checked yet."],
  custom_seed: [409, "Games played from a pasted seed are not ranked."],
  already_submitted: [409, "That game is already on the leaderboard."],
  expired: [410, "That game finished more than an hour ago. Play again to rank a score."],
  overlap: [409, "That game was played at the same time as another one already on the leaderboard under this name."],
  already_today: [409, "That name is already on today's board."],
};

// The value, or null when it is missing.
function valueOrNull(value) {
  if (value === null || value === undefined) {
    return null;
  }
  return value;
}

// The text of any thrown value.
function messageOf(error) {
  if (error === null || error === undefined) {
    return "";
  }
  if (typeof error.message === "string") {
    return error.message;
  }
  return String(error);
}

// A name as an ilike pattern that matches only itself (any case): the
// characters LIKE treats as wildcards (% and _), PostgREST's * and the
// escape character are escaped with a backslash.
function exactNamePattern(name) {
  return name.replace(/[\\%_*]/g, (character) => {
    return `\\${character}`;
  });
}

// Without 007: whether the name already has another entry on this daily
// game's board for the day the game started in.
async function isNameOnDayBoard(game, gameId, name) {
  const dayTimes = dayWindow(dayOf(Date.parse(game.started_at)));
  const rows = await rest(
    `destinycorridors_leaderboard?game=eq.${game.game}` +
      `&name=ilike.${encodeURIComponent(exactNamePattern(name))}` +
      `&started_at=gte.${dayTimes.start.toISOString()}&started_at=lt.${dayTimes.end.toISOString()}` +
      `&game_id=neq.${gameId}&select=id&limit=1`,
  );
  return Array.isArray(rows) && rows.length > 0;
}

// Submits a daily game: through 007's function, or, without it, the check
// here and then the ordinary submit. Returns the function's rows.
async function submitDailyGame(game, gameId, key, name) {
  const submitArguments = { p_game_id: gameId, p_client_key: key, p_name: name };
  if (isDailySubmitReady) {
    try {
      return await callRemoteProcedure("destinycorridors_destinillion_submit", submitArguments);
    } catch (error) {
      if (!MISSING_OBJECT_PATTERN.test(messageOf(error))) {
        throw error;
      }
      isDailySubmitReady = false;
    }
  }
  if (await isNameOnDayBoard(game, gameId, name)) {
    return [{ status: "already_today" }];
  }
  return callRemoteProcedure("destinycorridors_submit", submitArguments);
}

export default endpoint("POST", async ({ request, body }) => {
  const id = uuid(body.game_id);
  const key = clientKey(body.client_key);
  const name = cleanName(body.name);

  await limit(request, "submit", 600, 30);

  // Only this browser's own game (matching client_key) can be read.
  const gameRows = await rest(
    `destinycorridors_games?id=eq.${id}&client_key=eq.${key}&select=game,started_at,score,turns,duration_ms`,
  );
  let game;
  if (gameRows) {
    game = gameRows[0];
  }
  let submitRows;
  if (game && isDailyGame(game.game)) {
    submitRows = await submitDailyGame(game, id, key, name);
  } else {
    submitRows = await callRemoteProcedure("destinycorridors_submit", { p_game_id: id, p_client_key: key, p_name: name });
  }
  let row;
  if (submitRows) {
    row = submitRows[0];
  }
  let status;
  if (row) {
    status = row.status;
  }
  if (status !== "ok") {
    const knownRefusal = REFUSALS[status];
    if (knownRefusal) {
      throw new HttpError(knownRefusal[0], status, knownRefusal[1]);
    }
    throw new HttpError(500, "server", "Could not submit.");
  }

  let score = null;
  let turns = null;
  let durationMilliseconds = null;
  if (game) {
    score = valueOrNull(game.score);
    turns = valueOrNull(game.turns);
    durationMilliseconds = valueOrNull(game.duration_ms);
  }
  return {
    name,
    score,
    turns,
    duration_ms: durationMilliseconds,
    rank: Number(row.rank),
    best_score: row.best_score,
    total: Number(row.total),
    games: row.games,
    total_rank: Number(row.total_rank),
  };
});
