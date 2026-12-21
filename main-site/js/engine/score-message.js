// The words that go with a "Share my score" link, and the reader for the
// link itself (/s/<7 characters>). No page, no network: plain functions, so
// the tests can run them on their own.

import { distanceText, ROUTE_END } from "../games/destinillion-route.js";

// A shared score's id: 7 letters and digits, as a replay's.
const SCORE_ID_PATTERN = /^[A-Za-z0-9]{7}$/;

// Reads a page path for a shared score link. Returns null when the path is
// not one, { kind: "short", id } for /s/<7 characters> (a closing slash is
// fine), or { kind: "damaged" } for /s/ followed by anything else.
export function readScoreLinkPath(pathname) {
  let pathText = pathname;
  if (pathText === null || pathText === undefined) {
    pathText = "";
  }
  const match = /^\/s\/([^/]*)\/?$/.exec(String(pathText));
  if (match === null) {
    return null;
  }
  if (SCORE_ID_PATTERN.test(match[1])) {
    return { kind: "short", id: match[1] };
  }
  return { kind: "damaged" };
}

// "21 December 2026" for a day "2026-12-21".
function longDay(day) {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return String(day);
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// A score with thousands separators: 8420 becomes "8,420".
function scoreText(score) {
  let value = Math.round(Number(score));
  if (!Number.isFinite(value)) {
    value = 0;
  }
  return value.toLocaleString("en-GB");
}

// The words shared with a score link. definition is the game that was played
// (a variant's own definition); score its score; day the Daily set's day
// ("2026-12-21") or null; today the current Daily day. The link goes after
// these words (shareOrCopy puts a space between them).
//   "I flew 3,414 million km in today's Destinillion. See my flight log:"
//   "I flew 3,414 million km in Destinillion. See my flight log:"
//   "I scored 8,420 in Close Up: Exotic. See my game:"
export function scoreShareMessage({ definition, score, day, today }) {
  if (typeof definition.scoreUnit === "string" && definition.scoreUnit !== "") {
    const isDaily = Boolean(definition.daily);
    let place = "Destinillion";
    if (isDaily && day !== null && day !== undefined && day !== "") {
      if (day === today) {
        place = "today's Destinillion";
      } else {
        place = `the Destinillion Daily for ${longDay(day)}`;
      }
    } else if (isDaily) {
      place = "today's Destinillion";
    }
    const flown = Number(score);
    if (!(flown > 0)) {
      return `My ship stayed at the Tower in ${place}. See my flight log:`;
    }
    if (flown > ROUTE_END) {
      return `I flew ${distanceText(flown)} in ${place}, past the edge of the system. See my flight log:`;
    }
    return `I flew ${distanceText(flown)} in ${place}. See my flight log:`;
  }
  return `I scored ${scoreText(score)} in ${definition.title}. See my game:`;
}
