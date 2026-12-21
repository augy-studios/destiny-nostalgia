// The two checks a replay link and a score link share before they keep a
// finished game: today's Daily set stays secret until its day is over, so
// the seed decides, never the context a browser sends (which it could
// relabel). api/replay/save.js and api/score/save.js both use these.

import { HttpError } from "./http.js";
import { dayOf, isDailyGame, RESET_HOUR_UTC } from "./daily.js";
import { cleanContext } from "./verify.js";

// Throws 403 daily_locked when the context is a daily set whose day has not
// ended yet ("YYYY-MM-DD" text compares in date order). Games without a
// contextDay hook, and contexts it gives no day for, are never refused.
export function refuseTodaysSet(gameDefinition, context) {
  if (typeof gameDefinition.contextDay !== "function") {
    return;
  }
  let day;
  try {
    day = gameDefinition.contextDay(context);
  } catch (error) {
    // A context the game cannot read is as unusable as a bad log.
    throw new HttpError(400, "bad_replay", "Couldn't read that replay.");
  }
  if (typeof day === "string" && day >= dayOf()) {
    throw new HttpError(403, "daily_locked", `You can share today's set after the ${RESET_HOUR_UTC}:00 UTC reset.`);
  }
}

// The context a replay of this seed is kept with. For a daily game: today's
// (or a later day's) daily seed throws 403 daily_locked, and an earlier day's
// daily seed gives that day's set as the server stored it. Any other seed
// (and any other game) keeps the context the browser sent.
export async function contextForSeed(gameDefinition, seed, sentContext) {
  const found = await contextWithSource(gameDefinition, seed, sentContext);
  return found.context;
}

// Like contextForSeed, but also says whether the context is the server's own
// stored set (isStored true) or just what the browser sent.
export async function contextWithSource(gameDefinition, seed, sentContext) {
  if (!isDailyGame(gameDefinition.id)) {
    return { context: sentContext, isStored: false };
  }
  const { pastDailyContext } = await import("./destinillion.js");
  const storedContext = await pastDailyContext(gameDefinition, seed);
  if (storedContext === null || storedContext === undefined) {
    return { context: sentContext, isStored: false };
  }
  return { context: cleanContext(storedContext), isStored: true };
}
