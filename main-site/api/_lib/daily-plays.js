// One ranked run a day for daily games (definition.daily, DAILY_GAMES in
// api/_lib/daily.js), checked on the server. start.js, the turn endpoint
// (api/destinillion/turn.js) and finish.js share these checks:
//   - one browser (client_key): no second ranked row of the day may be shown
//     a prompt once one has been (the row's log column holds a turn
//     checkpoint or a finished log);
//   - one address: the first prompt of a ranked daily run is handed out to
//     at most DAILY_RUNS_PER_ADDRESS runs a day, so fresh client keys cannot
//     buy a scouting run before the real one. The count is kept in the
//     existing rate limit table under a bucket named after the game and the
//     day, with the hashed address (as every rate limit is), so it needs no
//     migration and is pruned a day later like every other bucket.
// A start that never gets a prompt uses up nothing, so a reload before the
// first prompt never locks anyone out.

import { addressHash, HttpError } from "./http.js";
import { callRemoteProcedure, rest } from "./supabase.js";
import { dayWindow, RESET_HOUR_UTC } from "./daily.js";
import { getGame } from "../../js/games/index.js";

// Ranked daily runs a day per address. One: a household or office sharing
// an address shares one ranked run a day, and plays Unlimited after it;
// anything more would let one person scout the day's answers with one run
// and use them in the next.
export const DAILY_RUNS_PER_ADDRESS = 1;

// The window the per-address bucket is counted over: a whole day. The
// bucket's name holds the day too, so the next day starts a new bucket.
const SECONDS_PER_DAY = 24 * 60 * 60;

// "3 h 12 min", "12 min" or "1 min": how long until a time, rounded up to the
// minute, for the played_today message.
function timeUntilText(targetMilliseconds, nowMilliseconds) {
  const minutesLeft = Math.max(1, Math.ceil((targetMilliseconds - nowMilliseconds) / 60000));
  const hours = Math.floor(minutesLeft / 60);
  const minutes = minutesLeft % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours} h`;
  }
  return `${hours} h ${minutes} min`;
}

// " Try Unlimited." when the daily game has a choice that is never ranked and
// so can always be played instead; "" when it has none.
function otherChoiceText(gameDefinition) {
  let variantIds = [];
  if (Array.isArray(gameDefinition.variants)) {
    variantIds = gameDefinition.variants;
  }
  for (const variantId of variantIds) {
    const variant = getGame(variantId);
    if (variant && variant.id !== gameDefinition.id && variant.unranked && variant.variantLabel) {
      return ` Try ${variant.variantLabel}.`;
    }
  }
  return "";
}

// The 409 played_today for a day: `firstSentence` says why, and the rest when
// the next set comes and what can be played meanwhile. Carries next_reset
// (an ISO time) for the page's countdown.
export function playedTodayError(gameDefinition, day, firstSentence) {
  const dayTimes = dayWindow(day);
  const resetText = timeUntilText(dayTimes.end.getTime(), Date.now());
  return new HttpError(
    409,
    "played_today",
    `${firstSentence} The next one arrives at ${RESET_HOUR_UTC}:00 UTC, in ${resetText}.${otherChoiceText(gameDefinition)}`,
    { next_reset: dayTimes.end.toISOString() },
  );
}

// The played_today error for a browser that already played the day's set.
export function browserPlayedError(gameDefinition, day) {
  return playedTodayError(gameDefinition, day, "You've played today's set.");
}

// The played_today error for an address whose ranked run of the day is used.
export function addressPlayedError(gameDefinition, day) {
  return playedTodayError(gameDefinition, day, "Someone on this network has already played today's ranked set.");
}

// The rate limit bucket that counts an address's ranked runs of a day, e.g.
// "dn-play-2026-12-20:<hashed address>".
function playBucket(gameDefinition, day, request) {
  return `${gameDefinition.code.toLowerCase()}-play-${day}:${addressHash(request)}`;
}

// Whether this address has already been handed the first prompt of a ranked
// run of that day (reads the bucket without adding to it).
export async function hasAddressPlayed(gameDefinition, day, request) {
  const rows = await rest(
    `destinycorridors_rate_limits?bucket=eq.${encodeURIComponent(playBucket(gameDefinition, day, request))}&select=hits&limit=1`,
  );
  if (!Array.isArray(rows) || rows.length === 0) {
    return false;
  }
  return Number(rows[0].hits) >= DAILY_RUNS_PER_ADDRESS;
}

// Uses up one of this address's ranked runs of that day. Returns false when
// they were all used already (the hit is still counted, as in every limit).
export async function claimAddressPlay(gameDefinition, day, request) {
  const isAllowed = await callRemoteProcedure("destinycorridors_hit", {
    p_bucket: playBucket(gameDefinition, day, request),
    p_window_seconds: SECONDS_PER_DAY,
    p_max: DAILY_RUNS_PER_ADDRESS,
  });
  return isAllowed !== false;
}

// Whether this browser has a ranked (not custom) row of this game started
// in that day that was shown at least one prompt (its log is not empty),
// other than the row `exceptGameId` (null to look at every row).
export async function hasPlayedRow(gameDefinition, key, day, exceptGameId) {
  const dayTimes = dayWindow(day);
  let exceptFilter = "";
  if (typeof exceptGameId === "string" && exceptGameId !== "") {
    exceptFilter = `&id=neq.${exceptGameId}`;
  }
  const rows = await rest(
    `destinycorridors_games?game=eq.${gameDefinition.id}&client_key=eq.${key}` +
      "&custom_seed=is.false&log=not.is.null" +
      `&started_at=gte.${dayTimes.start.toISOString()}&started_at=lt.${dayTimes.end.toISOString()}` +
      `${exceptFilter}&select=id&limit=1`,
  );
  return Array.isArray(rows) && rows.length > 0;
}
