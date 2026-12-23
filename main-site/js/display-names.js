// What a leaderboard name may be, for the server (api/_lib/names.js, which has
// the last word) and for names that come straight from another player's
// browser (js/fishing/live-pond.js).

import { hasRudeWord } from "./word-filter.js";

const MAX_LENGTH = 20;

// Letters in any script (CJK included), with at most two combining marks
// each so Tamil and other Indic names work but stacked marks do not; digits,
// spaces, hyphens and underscores.
const ALLOWED = /^(?:[\p{L}\p{N}]\p{M}{0,2}|[ _-])+$/u;

// Reads a display name: trimmed, whitespace collapsed and cut to MAX_LENGTH.
// Returns { name, problem }, where problem is null for a good name, else
// "empty_name", "bad_name" or "rude_name".
export function readDisplayName(value) {
  let name = "";
  if (typeof value === "string") {
    // Nobody types this much: no need to work through all of it.
    name = value.slice(0, 400).normalize("NFKC");
  }
  name = name.replace(/\s+/gu, " ").trim();
  name = Array.from(name).slice(0, MAX_LENGTH).join("").trim();
  if (!name) {
    return { name, problem: "empty_name" };
  }
  // Letters that show as nothing (Hangul fillers) are out too.
  if (/\p{Default_Ignorable_Code_Point}/u.test(name) || !ALLOWED.test(name) || !/[\p{L}\p{N}]/u.test(name)) {
    return { name, problem: "bad_name" };
  }
  if (hasRudeWord(name)) {
    return { name, problem: "rude_name" };
  }
  return { name, problem: null };
}
