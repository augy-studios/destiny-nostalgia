// What a leaderboard name may be, for the server (api/_lib/names.js, which has
// the last word) and for names that come straight from another player's
// browser (js/fishing/live-pond.js).

const MAX_LENGTH = 20;

// Letters in any script (CJK included), with at most two combining marks
// each so Tamil and other Indic names work but stacked marks do not; digits,
// spaces, hyphens and underscores.
const ALLOWED = /^(?:[\p{L}\p{N}]\p{M}{0,2}|[ _-])+$/u;

// Matched anywhere in the squashed name. Long or unambiguous only, so an
// ordinary word does not trip it.
const ANYWHERE = [
  "fuck", "fck", "shit", "cunt", "bitch", "nigger", "nigga", "faggot", "asshole", "bastard",
  "wanker", "whore", "pussy", "penis", "vagina", "porn", "retard", "twat", "dildo", "blowjob",
  "motherf", "hitler", "cocksuck", "jerkoff",
  // Singlish, Hokkien and Malay.
  "lanjiao", "lanjio", "chibai", "cheebye", "cheebai", "pukimak", "kanina", "kannina", "nabeh",
  "knnbccb",
  // Chinese.
  "操你", "肏", "屄", "屌", "妈的", "他妈", "傻逼", "傻屄", "煞笔", "贱人", "婊子", "鸡巴", "狗日",
  "草泥马", "王八蛋", "日你", "干你", "你妈", "去死", "滚蛋", "强奸",
];

// Matched only as a whole word, since each is also part of harmless words:
// "assist", "cocktail", "grape", "Dickson", "therapist", "torpedo".
const WHOLE_WORD = new Set([
  "ass", "cock", "dick", "rape", "rapist", "fag", "slut", "tits", "cum", "sex", "nazi", "pedo",
  "knn", "ccb", "cb", "puki", "kkb", "wtf", "stfu",
]);

const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b", 9: "g" };

// Swaps look-alike digits for letters, so "sh1t" is read as "shit".
function unleet(text) {
  return text.replace(/[0-9]/g, (digit) => {
    const letter = LEET[digit];
    if (letter === null || letter === undefined) {
      return digit;
    }
    return letter;
  });
}

// True when the name contains a blocked word, as described above. Spaces,
// underscores and hyphens are squashed out for the "anywhere" list, so
// "f u c k" is caught too.
function isProfane(name) {
  const lowerCaseName = name.toLowerCase();
  const squashedName = unleet(lowerCaseName.replace(/[\s_-]+/g, ""));
  if (ANYWHERE.some((blockedWord) => { return squashedName.includes(blockedWord); })) {
    return true;
  }
  const words = lowerCaseName.split(/[\s_-]+/).map(unleet);
  return words.some((word) => { return WHOLE_WORD.has(word); });
}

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
  if (!ALLOWED.test(name) || !/[\p{L}\p{N}]/u.test(name)) {
    return { name, problem: "bad_name" };
  }
  if (isProfane(name)) {
    return { name, problem: "rude_name" };
  }
  return { name, problem: null };
}
