// Days for daily games and the weekly reset: a day starts at 17:00 UTC, so
// "2026-12-20" runs from 17:00 UTC on 20 December to 17:00 UTC on the 21st.
// Imports nothing from js/games, so any endpoint can use it without bundling
// the game modules (critique 13). The browser has its own copy of dayOf and
// dayWindow in js/games/destinillion.js (for the countdown), and a test
// checks the two agree.

// The hour (UTC) a new day begins.
export const RESET_HOUR_UTC = 17;

// The ids of the games that have one shared set a day and a daily board.
// Listed here rather than read from the registry, so the leaderboard
// endpoints need no game modules.
export const DAILY_GAMES = new Set(["destinillion"]);

// How many days back the daily board can be read (today plus this many).
export const BOARD_DAYS_BACK = 30;

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

// Writes a whole number with a leading zero when it has one digit.
function twoDigits(number) {
  return String(number).padStart(2, "0");
}

// "YYYY-MM-DD" for the UTC calendar date of a time in milliseconds.
function utcDateText(time) {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${twoDigits(date.getUTCMonth() + 1)}-${twoDigits(date.getUTCDate())}`;
}

// "YYYY-MM-DD": the date of the most recent 17:00 UTC reset at `time`
// (milliseconds; Date.now() when left out). 16:59:59Z on the 21st gives
// "2026-12-20"; 17:00:00Z on the 21st gives "2026-12-21". Moving the time
// back by the reset hour turns "since the last reset" into a plain UTC date.
export function dayOf(time) {
  let momentMilliseconds = time;
  if (momentMilliseconds === null || momentMilliseconds === undefined) {
    momentMilliseconds = Date.now();
  }
  if (!Number.isFinite(momentMilliseconds)) {
    throw new RangeError("dayOf needs a time in milliseconds.");
  }
  return utcDateText(momentMilliseconds - RESET_HOUR_UTC * MILLISECONDS_PER_HOUR);
}

// The start of a day "YYYY-MM-DD" in milliseconds (17:00 UTC on that date).
// Throws a RangeError for text that is not a real date in that shape, so
// "2026-02-30" and "2026-1-5" are refused.
function dayStartMilliseconds(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day));
  if (!match) {
    throw new RangeError("A day is written YYYY-MM-DD.");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayOfMonth = Number(match[3]);
  const midnight = Date.UTC(year, month - 1, dayOfMonth);
  // Date.UTC rolls an impossible date over into the next month; writing it
  // back out shows whether it was real.
  if (utcDateText(midnight) !== day) {
    throw new RangeError("That day is not a real date.");
  }
  return midnight + RESET_HOUR_UTC * MILLISECONDS_PER_HOUR;
}

// { start: Date, end: Date } for a day "YYYY-MM-DD": 17:00 UTC on that date,
// and 24 hours later. A time belongs to the day when start <= time < end.
// Throws a RangeError for text that is not a date.
export function dayWindow(day) {
  const startMilliseconds = dayStartMilliseconds(day);
  return { start: new Date(startMilliseconds), end: new Date(startMilliseconds + MILLISECONDS_PER_DAY) };
}

// The day `dayCount` days after `day` (negative goes back):
// shiftDay("2026-12-20", -1) is "2026-12-19". Throws a RangeError for text
// that is not a date or a count that is not a whole number.
export function shiftDay(day, dayCount) {
  if (!Number.isInteger(dayCount)) {
    throw new RangeError("shiftDay needs a whole number of days.");
  }
  const startMilliseconds = dayStartMilliseconds(day);
  return dayOf(startMilliseconds + dayCount * MILLISECONDS_PER_DAY);
}

// Whether a game id has a daily set and board.
export function isDailyGame(gameId) {
  return DAILY_GAMES.has(gameId);
}
