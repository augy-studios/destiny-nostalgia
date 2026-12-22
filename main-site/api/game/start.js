// POST /api/game/start  { client_key, game, rules?, seed?, seconds? }
//   -> { game_id, seed, context, started_at, ranked, day?, seconds? }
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
// Such a game may also offer a choice of time a turn (turnSecondsChoices:
// Destinillion's Unlimited offers 25 or 60 seconds a prompt, or 0 for no limit). The
// browser sends the player's choice as `seconds`; it is stored in the set
// (issuedContext({ seconds })), the server holds the run to it from then on
// (the turn endpoint and finish.js), and the reply repeats it. Left out, the
// first choice is used; a number that is not offered is 400 bad_seconds. Any
// other start ignores `seconds`.
//
// The browser sends the rules version its page plays (`rules`, the
// definition's rulesVersion). A page the service worker kept from before a
// rules change plays the old rules, which the turn endpoint and finish.js
// would refuse move by move, so its start is refused first with 409
// client_outdated ("reload the page"), before any row or daily run is
// claimed: always when the version it sends is not the server's, and when
// it sends none for a game whose definition says needsClientRulesVersion
// (Destinillion: its rules version 1 pages sent none). Other games still
// accept a start with no version, from pages older than this check.
//
// The stored context is the full one; the browser gets
// definition.clientContext(context) when the game has that hook (a daily set,
// or an Unlimited set the server picked, without its answers or rarities),
// otherwise the same context.
//
// Pictures in the context (Close Up, Flavour Text) are stored as raw paths,
// which the server judges with, but the browser gets picture tokens instead
// (api/_lib/picture-token.js contextForBrowser): it never learns a picture's
// address, and /api/image turns a token back into the picture.
//
// The new game row is tied to the browser's client_key, which is what later
// lets only that browser finish and submit it.

import { endpoint, HttpError, clientKey, limit, maybePrune } from "../_lib/http.js";
import { rest } from "../_lib/supabase.js";
import { dayOf } from "../_lib/daily.js";
import { addressPlayedError, browserPlayedError, hasAddressPlayed, hasPlayedRow } from "../_lib/daily-plays.js";
import { cleanContext, gameOf, seedFor } from "../_lib/verify.js";
import { contextForBrowser } from "../_lib/picture-token.js";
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

// Refuses with 409 client_outdated a start from a page that plays other
// rules than the server's: a rules version that is not the definition's,
// or none at all for a game that needs one (needsClientRulesVersion).
function refuseOutdatedPage(gameDefinition, value) {
  const isMissing = value === null || value === undefined || value === "";
  if (isMissing && !gameDefinition.needsClientRulesVersion) {
    return;
  }
  if (!isMissing && Number(value) === gameDefinition.rulesVersion) {
    return;
  }
  throw new HttpError(409, "client_outdated", "This game was updated. Reload the page to play the new version.");
}

// The seconds a turn the player chose for a game that offers a choice
// (definition.turnSecondsChoices), checked: the first choice when the
// request leaves it out, 400 bad_seconds for a value that is not offered. One
// that was offered once (retiredTurnSecondsChoices) is still taken.
function chosenSeconds(gameDefinition, value) {
  const choices = gameDefinition.turnSecondsChoices;
  if (value === null || value === undefined || value === "") {
    return choices[0];
  }
  const seconds = Number(value);
  const retiredChoices = gameDefinition.retiredTurnSecondsChoices;
  if (Array.isArray(retiredChoices) && retiredChoices.includes(seconds)) {
    return seconds;
  }
  if (typeof value === "boolean" || Array.isArray(value) || !choices.includes(seconds)) {
    const listed = `${choices.slice(0, -1).join(", ")} or ${choices[choices.length - 1]}`;
    let turnName = "question";
    if (typeof gameDefinition.turnName === "string" && gameDefinition.turnName !== "") {
      turnName = gameDefinition.turnName;
    }
    throw new HttpError(400, "bad_seconds", `Pick ${listed} seconds per ${turnName}.`);
  }
  return seconds;
}

// The day's shared set for a daily game: { seed, context }, from
// api/_lib/destinillion.js. Imported only when a daily game starts, so the
// other games never load it.
async function dailySet(gameDefinition, day) {
  const { dailyRun } = await import("../_lib/destinillion.js");
  const run = await dailyRun(gameDefinition, day);
  if (!run || !run.seed || !run.context) {
    throw new HttpError(503, "no_set", "Today's set isn't ready yet. Try again in a minute.");
  }
  // The seed comes back parsed; seed text is read (and checked) here too.
  let seed = run.seed;
  if (typeof seed === "string") {
    seed = seedFor(gameDefinition, seed);
  }
  if (seed.code !== gameDefinition.code) {
    throw new HttpError(503, "no_set", "Today's set isn't ready yet. Try again in a minute.");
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
  refuseOutdatedPage(gameDefinition, body.rules);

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
  let seconds = null;
  if (isDailySet) {
    day = dayOf();
    await refuseSecondDailyStart(gameDefinition, key, day, request);
    await limit(request, `${gameDefinition.code.toLowerCase()}-daily`, SECONDS_PER_DAY, DAILY_STARTS_PER_ADDRESS);
    const run = await dailySet(gameDefinition, day);
    seed = run.seed;
    rawContext = run.context;
  } else if (!isCustomSeed && typeof gameDefinition.issuedContext === "function") {
    // A set the server picks for this run (Destinillion's online Unlimited),
    // which need not be the one serverContext(seed) would build, with the
    // time a turn the player chose when the game offers a choice.
    const issueOptions = {};
    if (Array.isArray(gameDefinition.turnSecondsChoices) && gameDefinition.turnSecondsChoices.length > 0) {
      seconds = chosenSeconds(gameDefinition, body.seconds);
      issueOptions.seconds = seconds;
    }
    rawContext = await gameDefinition.issuedContext(issueOptions);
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
  clientContext = contextForBrowser(gameDefinition, clientContext);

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
  if (seconds !== null) {
    reply.seconds = seconds;
  }
  return reply;
});
