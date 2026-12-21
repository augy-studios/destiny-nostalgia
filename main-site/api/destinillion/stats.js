// POST /api/destinillion/stats  { game_id, client_key }
//   -> { prompts: [{ template: "wx-hand-cannon", players: 412, count: 128 }],
//        run: { players: 1204, behind: 758 } }
// Live numbers for the score page of a finished ranked Daily run: for each
// rarity prompt of the run's stored set, in order, how many counted players
// gave a valid answer to it ("*", the same meaning as the context's n and the
// reveal's players) and how many gave the player's own answer.
//
// `run` is for "Further than X% of N players so far today": how many other
// finished, verified, ranked Daily runs of the same rules version started in
// the same day's window (players) and how many of them flew less far than
// this run (behind: a lower score; the score is the distance). Two counts
// only, never a row; a later finish may change them ("so far"). Left out
// when the counts cannot be read.
//
// Everything is worked out from the stored row, never from the request: the
// prompts are the stored set's, and the player's own answers come from
// replaying the stored finished log (recordedAnswers in
// js/games/destinillion.js, the same answers finish.js counted). So a browser
// can only ever see the counts of the seven prompts it has just played, for
// the answers it actually gave. An older browser may still send `answers`;
// it is ignored.
//
// Counts are given only for:
//   - this browser's own game (same client_key; any other game is 404),
//   - a Daily run that was started as the day's ranked set (game
//     "destinillion", not a pasted seed, its context names a day), and
//   - only once it is finished (409 unfinished before that), so a day's
//     shares are never seen before playing it.
// Anything else (Unlimited, a practice or past-day set, a game from another
// rules version) answers { prompts: [] } with no run; without 007 a Daily
// run gets { prompts: [] } and its run. Those other sets reach the
// browser whole or can be started by anyone, so live counts for them would
// hand out the rarity table of a template before it is played in a Daily.
// The counts are every counted player so far (Daily runs and counted online
// Unlimited runs), not just today's. Aggregates
// only (no names, keys or addresses).
// Rate limit: limit(request, "stats", 600, 60). Not cached.

import { endpoint, HttpError, clientKey, limit, uuid } from "../_lib/http.js";
import { rest, restCounted } from "../_lib/supabase.js";
import { dayWindow } from "../_lib/daily.js";
import { readCounts } from "../_lib/destinillion.js";
import { replayLog, seedFor } from "../_lib/verify.js";
import { unpackLog } from "../../js/engine/record.js";
import { getGame } from "../../js/games/index.js";
import { contextDay, recordedAnswers } from "../../js/games/destinillion.js";

// The one game whose finished runs get live counts: the ranked Daily.
const DAILY_GAME_ID = "destinillion";

// A set holds at most this many rarity prompts.
const MAX_PROMPTS = 7;

// The reply for a game that gets no live counts.
function noCounts() {
  return { prompts: [] };
}

// Whether a stored game row is a finished, ranked Daily run of the day's
// set: the Daily game, not a pasted seed, finished and checked by finish.js,
// from the rules version running now, with a context that names its day.
function isFinishedDailyRun(game, gameDefinition) {
  if (game.game !== DAILY_GAME_ID || gameDefinition === null || gameDefinition === undefined) {
    return false;
  }
  if (game.custom_seed !== false || game.verified !== true || !game.finished_at) {
    return false;
  }
  if (game.rules_version !== gameDefinition.rulesVersion) {
    return false;
  }
  return contextDay(game.context) !== null;
}

// The run's own answers from its stored finished log:
// { prompts: ["wx-hand-cannon", ...], answers: ["1k9xq2a" | "", ...] }, or
// null when the log cannot be replayed (the run then gets no counts).
async function storedAnswersOf(game, gameDefinition) {
  if (typeof game.log !== "string" || game.log === "") {
    return null;
  }
  try {
    const log = await unpackLog(game.log);
    if (!log) {
      return null;
    }
    const seed = seedFor(gameDefinition, game.seed);
    const { result, state } = replayLog(gameDefinition, seed, game.context, log);
    if (!result) {
      return null;
    }
    return recordedAnswers(game.context, state);
  } catch (error) {
    return null;
  }
}

// { players, behind } for a finished ranked Daily run (see the top of this
// file): the other finished, verified, ranked Daily runs of this rules
// version that started in the run's day window, and how many of them scored
// less. Counts only (HEAD requests), nothing else is read. null when the
// day or the score cannot be read, or a count fails.
async function runStanding(game, gameId, gameDefinition) {
  const day = contextDay(game.context);
  if (day === null || !Number.isSafeInteger(game.score)) {
    return null;
  }
  let window;
  try {
    window = dayWindow(day);
  } catch (error) {
    return null;
  }
  const others =
    `destinycorridors_games?game=eq.${DAILY_GAME_ID}&custom_seed=is.false&verified=is.true` +
    `&finished_at=not.is.null&rules_version=eq.${gameDefinition.rulesVersion}` +
    `&started_at=gte.${encodeURIComponent(window.start.toISOString())}` +
    `&started_at=lt.${encodeURIComponent(window.end.toISOString())}&id=neq.${gameId}`;
  try {
    const everyone = await restCounted(`${others}&select=id`, { head: true });
    const behind = await restCounted(`${others}&score=lt.${game.score}&select=id`, { head: true });
    return { players: everyone.total, behind: behind.total };
  } catch (error) {
    console.error("Destinillion: the run's standing could not be counted.", error);
    return null;
  }
}

// The reply for a finished ranked Daily run: the prompts' numbers, and the
// run's standing (runStanding) when it could be counted.
function countsReply(prompts, standing) {
  const reply = { prompts };
  if (standing !== null) {
    reply.run = standing;
  }
  return reply;
}

// The stored answer entry of a prompt whose own id is `answerId`, or null.
// A stored answer entry is [answerId, shareBasisPoints, count, ...aliasIds].
function entryOf(storedPrompt, answerId) {
  if (answerId === "" || !Array.isArray(storedPrompt.a)) {
    return null;
  }
  for (const entry of storedPrompt.a) {
    if (Array.isArray(entry) && entry[0] === answerId) {
      return entry;
    }
  }
  return null;
}

// How many counted players gave the answer whose entry this is: the counts
// of its own id and every alias id, 0 for no entry.
function countOfEntry(entry, templateCounts) {
  if (entry === null) {
    return 0;
  }
  const ids = [entry[0]];
  for (const aliasId of entry.slice(3)) {
    if (typeof aliasId === "string") {
      ids.push(aliasId);
    }
  }
  let total = 0;
  for (const id of ids) {
    const playerCount = templateCounts[id];
    if (Number.isSafeInteger(playerCount)) {
      total += playerCount;
    }
  }
  return total;
}

export default endpoint("POST", async ({ request, body }) => {
  const gameId = uuid(body.game_id);
  const key = clientKey(body.client_key);

  await limit(request, "stats", 600, 60);

  // Only this browser's own game can be read, and only the columns needed to
  // replay it.
  const games = await rest(
    `destinycorridors_games?id=eq.${gameId}&client_key=eq.${key}` +
      "&select=game,rules_version,seed,custom_seed,verified,finished_at,score,context,log",
  );
  let game = null;
  if (Array.isArray(games) && games.length > 0) {
    game = games[0];
  }
  if (game === null) {
    throw new HttpError(404, "not_found", "We couldn't find that game.");
  }
  if (!game.finished_at) {
    throw new HttpError(409, "unfinished", "Finish the game to see how everyone else answered.");
  }
  const gameDefinition = getGame(game.game);
  if (!isFinishedDailyRun(game, gameDefinition)) {
    return noCounts();
  }

  // How far this run flew against the day's other runs.
  const standing = await runStanding(game, gameId, gameDefinition);

  const recorded = await storedAnswersOf(game, gameDefinition);
  if (recorded === null || recorded.prompts.length === 0 || recorded.prompts.length > MAX_PROMPTS) {
    return countsReply([], standing);
  }
  const counts = await readCounts(recorded.prompts);
  if (counts === null) {
    return countsReply([], standing);
  }

  const storedPrompts = game.context.q;
  const prompts = recorded.prompts.map((templateId, index) => {
    let templateCounts = counts[templateId];
    if (templateCounts === null || templateCounts === undefined) {
      templateCounts = {};
    }
    let players = templateCounts["*"];
    if (!Number.isSafeInteger(players)) {
      players = 0;
    }
    const entry = entryOf(storedPrompts[index], recorded.answers[index]);
    return { template: templateId, players, count: countOfEntry(entry, templateCounts) };
  });
  return countsReply(prompts, standing);
});
