// POST /api/game/start  { client_key, game, seed? }
//   -> { game_id, seed, context, started_at, ranked, day? }
// The start ticket. A game can only go on the leaderboard if it began here,
// which gives it a start time no browser can move. With no seed the server
// picks one; a pasted seed is playable but never ranked. Games started
// offline play the same, they just have no ticket.
//
// `ranked` says whether the game can go on the board: not for a pasted seed,
// and never for a game whose definition says unranked (Destinillion's
// Unlimited), which is stored as a custom seed for that reason.
//
// A daily game (definition.daily) started with no seed plays the day's one
// shared set (api/_lib/destinillion.js dailyRun), never a random one, and
// the reply carries the day ("YYYY-MM-DD"). The day is the one the stored
// row's started_at falls in (the database's clock at the insert), because
// every later check (a second start, the daily board, the one entry per
// name) reads started_at: a start whose request crosses the 17:00 UTC reset
// is moved to the new day's set before it is answered.
//
// One ranked go a day (api/_lib/daily-plays.js): a start is refused with 409
// played_today when this browser already has a row of the day that was shown
// a prompt (its log holds a turn checkpoint or a finished log), or when this
// address's ranked run of the day was already handed out. A start that was
// never shown anything may be made again, so a reload before the first
// prompt does not lock anyone out.
//
// The daily seed in the reply gives nothing away: every random choice of
// the day's set is drawn from a stream of HMACs under a key only the server
// holds (api/_lib/destinillion.js dailyRandomSources), so neither the seed
// nor the day's first prompts can rebuild the rest of the set.
//
// A game with an issuedContext hook (Destinillion's Unlimited) takes the set
// from it when no seed was pasted: the server picks the set for this run,
// from a seed of its own that the reply does not carry, so the ticket's seed
// cannot rebuild it (finish.js tells the browser that seed once the run is
// over). Only such a run's answers may count toward Destinillion's answer
// percentages; a pasted seed's never do.
//
// The stored context is the full one; the browser gets
// definition.clientContext(context) when the game has that hook (a daily set,
// or an Unlimited set the server picked, without its answers or rarities),
// otherwise the same context.
//
// The new game row is tied to the browser's client_key, which is what later
// lets only that browser finish and submit it.

import { endpoint, HttpError, clientKey, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { dayOf } from "../_lib/daily.js";
import { addressPlayedError, browserPlayedError, hasAddressPlayed, hasPlayedRow } from "../_lib/daily-plays.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";
import { newSeed } from "../../js/engine/seed.js";

// Daily starts allowed per address per day. A start that is never shown a
// prompt uses up nothing else, so this only bounds how many tickets a
// reload or two can take; the one ranked run per address is held by the turn
// endpoint when the first prompt is handed out (api/_lib/daily-plays.js).
const DAILY_STARTS_PER_ADDRESS = 3;
const SECONDS_PER_DAY = 24 * 60 * 60;

// Refuses a daily start with 409 played_today when this browser already has
// a row of that day's set (not a pasted seed) that was shown a prompt, or
// when this address's ranked run of that day was already handed out (to
// any browser). The reply says when the next set comes.
async function refuseSecondDailyStart(gameDefinition, key, day, request) {
  if (await hasPlayedRow(gameDefinition, key, day, null)) {
    throw browserPlayedError(gameDefinition, day);
  }
  if (await hasAddressPlayed(gameDefinition, day, request)) {
    throw addressPlayedError(gameDefinition, day);
  }
}

// The day's shared set for a daily game: { seed, context }, from
// api/_lib/destinillion.js. Imported only when a daily game starts, so the
// other games never load it.
async function dailySet(gameDefinition, day) {
  const { dailyRun } = await import("../_lib/destinillion.js");
  const run = await dailyRun(gameDefinition, day);
  if (!run || !run.seed || !run.context) {
    throw new HttpError(503, "no_set", "Today's set is not ready. Try again in a minute.");
  }
  // The seed comes back parsed; seed text is read (and checked) here too.
  let seed = run.seed;
  if (typeof seed === "string") {
    seed = seedFor(gameDefinition, seed);
  }
  if (seed.code !== gameDefinition.code) {
    throw new HttpError(503, "no_set", "Today's set is not ready. Try again in a minute.");
  }
  return { seed, context: run.context };
}

// Moves a just-stored daily row to the day its started_at falls in, when
// that is not the day its set was picked for (the request crossed the
// reset): the second-start checks run again for that day, and the row's
// context becomes that day's set (only while it has no log, so a row that
// was already played is never changed). A refused row is deleted, since it
// was never shown anything. Returns { day, seed, context } for the reply.
async function moveToRowDay(gameDefinition, key, request, row) {
  const rowDay = dayOf(Date.parse(row.started_at));
  try {
    await refuseSecondDailyStart(gameDefinition, key, rowDay, request);
  } catch (error) {
    await rest(`destinycorridors_games?id=eq.${row.id}&client_key=eq.${key}&log=is.null`, { method: "DELETE" });
    throw error;
  }
  const run = await dailySet(gameDefinition, rowDay);
  const context = cleanContext(run.context);
  const movedRows = await rest(`destinycorridors_games?id=eq.${row.id}&client_key=eq.${key}&log=is.null&select=id`, {
    method: "PATCH",
    prefer: "return=representation",
    body: { seed: run.seed.text, context },
  });
  if (!Array.isArray(movedRows) || movedRows.length === 0) {
    throw new HttpError(502, "upstream");
  }
  return { day: rowDay, seed: run.seed, context };
}

export default endpoint("POST", async ({ request, body }) => {
  const key = clientKey(body.client_key);
  const gameDefinition = gameOf(body.game);

  const isCustomSeed = body.seed !== null && body.seed !== undefined && body.seed !== "";
  const isDailySet = Boolean(gameDefinition.daily) && !isCustomSeed;
  let seed = null;
  if (isCustomSeed) {
    seed = seedFor(gameDefinition, body.seed);
  } else if (!isDailySet) {
    seed = newSeed(gameDefinition.code);
  }

  await limit(request, "start", 600, 60);

  // What the game needs from the server to be set up, e.g. which questions.
  // A daily game with no pasted seed takes the day's set and never a random
  // one; a pasted daily seed of today or later is refused by the game's own
  // serverContext (403 daily_locked).
  let rawContext = {};
  let day = null;
  if (isDailySet) {
    day = dayOf();
    await refuseSecondDailyStart(gameDefinition, key, day, request);
    await limit(request, `${gameDefinition.code.toLowerCase()}-daily`, SECONDS_PER_DAY, DAILY_STARTS_PER_ADDRESS);
    const run = await dailySet(gameDefinition, day);
    seed = run.seed;
    rawContext = run.context;
  } else if (!isCustomSeed && typeof gameDefinition.issuedContext === "function") {
    // A set the server picks for this run (Destinillion's online Unlimited),
    // which need not be the one serverContext(seed) would build.
    rawContext = await gameDefinition.issuedContext();
  } else if (typeof gameDefinition.serverContext === "function") {
    rawContext = await gameDefinition.serverContext(seed);
  }
  let context = cleanContext(rawContext);

  // An unranked game is stored as a custom seed, so nothing downstream (the
  // board, counting) ever treats it as ranked.
  const isStoredAsCustom = isCustomSeed || Boolean(gameDefinition.unranked);

  // Only the id and start time are asked back from the new row.
  const createdRows = await rest("destinycorridors_games?select=id,started_at", {
    method: "POST",
    prefer: "return=representation",
    body: {
      game: gameDefinition.id,
      rules_version: gameDefinition.rulesVersion,
      seed: seed.text,
      custom_seed: isStoredAsCustom,
      context,
      client_key: key,
    },
  });
  let row;
  if (createdRows) {
    row = createdRows[0];
  }
  if (!row) {
    throw new HttpError(502, "upstream");
  }

  // The row's own start time decides its day (see the top of this file).
  if (isDailySet && dayOf(Date.parse(row.started_at)) !== day) {
    const moved = await moveToRowDay(gameDefinition, key, request, row);
    day = moved.day;
    seed = moved.seed;
    context = moved.context;
  }

  // The browser gets only what it may see before playing.
  let clientContext = context;
  if (typeof gameDefinition.clientContext === "function") {
    clientContext = cleanContext(gameDefinition.clientContext(context));
  }

  maybePrune();
  const reply = {
    game_id: row.id,
    seed: seed.text,
    context: clientContext,
    started_at: row.started_at,
    ranked: !isStoredAsCustom,
  };
  if (day !== null) {
    reply.day = day;
  }
  return reply;
});
