// What GET /api/score sends for a kept score page, and how long it may be
// cached. Pure and free of game modules, so reading a page stays light.
//
// The reply is built field by field from fixed lists, never by spreading a
// row, so nothing else that is stored can ever slip into it. While a page's
// hidden parts are held back (today's Destinillion Daily prompts and answers
// until the 17:00 UTC reset), they are simply never put in the reply.

// The fields every flight log turn shows to anyone, and the ones held back
// until hidden_until has passed.
const PUBLIC_TURN_FIELDS = ["isBonus", "isRight", "tier", "tierLabel", "distance"];
const HIDDEN_TURN_FIELDS = [
  "prompt",
  "kind",
  "answer",
  "ending",
  "shareBasisPoints",
  "count",
  "players",
  "validCount",
  "commonIds",
  "rarerIds",
  "exampleIds",
  "rightAnswer",
  "explanation",
];

// The cache rules for a page that never changes again, and for one that is
// held back until a time.
const FOREVER_CACHE = "public, max-age=3600, s-maxage=31536000, immutable";
const NO_CACHE = "no-store";

// A copy of an object with only the listed fields (missing ones are null).
function pickFields(source, fieldNames) {
  const picked = {};
  for (const fieldName of fieldNames) {
    let value = null;
    if (source !== null && typeof source === "object" && source[fieldName] !== undefined) {
      value = source[fieldName];
    }
    picked[fieldName] = value;
  }
  return picked;
}

// Whether a row's hidden parts are still held back at a time (milliseconds):
// it has a hidden_until and that moment has not come. The server's clock
// decides, as the turn endpoint does for day_over.
function isHeldBack(row, nowMilliseconds) {
  if (row.hidden_until === null || row.hidden_until === undefined) {
    return false;
  }
  return Date.parse(row.hidden_until) > nowMilliseconds;
}

// The flight log's reply: the public fields of every turn, plus the hidden
// ones only once the reset has passed.
function flightReply(row, isHidden) {
  const summary = row.summary;
  let hiddenTurns = [];
  if (!isHidden && row.hidden_parts !== null && row.hidden_parts !== undefined && Array.isArray(row.hidden_parts.turns)) {
    hiddenTurns = row.hidden_parts.turns;
  }
  const turns = summary.turns.map((turn, turnIndex) => {
    const shown = pickFields(turn, PUBLIC_TURN_FIELDS);
    if (!isHidden) {
      Object.assign(shown, pickFields(hiddenTurns[turnIndex], HIDDEN_TURN_FIELDS));
    }
    return shown;
  });
  let revealsAt = null;
  if (isHidden) {
    revealsAt = new Date(row.hidden_until).toISOString();
  }
  return {
    game: row.game,
    kind: "flight",
    mode: summary.mode,
    day: summary.day,
    score: summary.score,
    ranked: summary.ranked,
    checked: summary.checked,
    total: summary.total,
    set: summary.set,
    isHidden,
    revealsAt,
    turns,
  };
}

// The reply for a plain score page: the working and what the browser needs to
// rebuild the finished game with the rules it plays by. The context is the
// stored one, with raw picture paths: api/score/index.js turns them into
// picture tokens before the reply goes out.
function engineReply(row) {
  const summary = row.summary;
  return {
    game: row.game,
    kind: "engine",
    score: summary.score,
    ranked: summary.ranked,
    checked: summary.checked,
    breakdown: summary.breakdown,
    seed: summary.seed,
    context: summary.context,
    packed: summary.packed,
    isHidden: false,
    revealsAt: null,
  };
}

// The reply for a stored score page (a row of destinycorridors_score_links
// with game, summary, hidden_parts and hidden_until) at a time in
// milliseconds. Returns null for a row of a kind this build does not know.
export function scorePageReply(row, nowMilliseconds) {
  if (row.summary === null || typeof row.summary !== "object") {
    return null;
  }
  if (row.summary.kind === "flight") {
    return flightReply(row, isHeldBack(row, nowMilliseconds));
  }
  if (row.summary.kind === "engine") {
    return engineReply(row);
  }
  // A fishing trip is all in its code (js/fishing/trip.js).
  if (row.summary.kind === "trip") {
    return { game: row.game, kind: "trip", trip: row.summary.trip, isHidden: false, revealsAt: null };
  }
  return null;
}

// The Cache-Control for a reply at a time in milliseconds. A page with
// nothing held back never changes again. A held-back one may be cached only
// until the reset (and no longer than a minute in a browser, an hour at the
// edge), with no immutable and no stale-while-revalidate, so no cache keeps
// the hidden version past the reset. With less than a second left it is not
// cached at all.
export function scoreCacheHeader(reply, nowMilliseconds) {
  if (!reply.isHidden) {
    return FOREVER_CACHE;
  }
  const secondsLeft = Math.floor((Date.parse(reply.revealsAt) - nowMilliseconds) / 1000);
  if (!(secondsLeft >= 1)) {
    return NO_CACHE;
  }
  return `public, max-age=${Math.min(60, secondsLeft)}, s-maxage=${Math.min(3600, secondsLeft)}`;
}
