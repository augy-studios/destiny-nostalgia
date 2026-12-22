// Destinillion: name anything that fits the prompt, and fly. Each answer that
// fits flies the ship on across the solar system, further the rarer it is;
// the score is the distance flown. Two games share this file: the Daily set
// ("destinillion", code DN, one ranked run a day, prompts handed out one at a
// time by /api/destinillion/turn) and Unlimited practice
// ("destinillion-unlimited", code DNU, never ranked). An online Unlimited run
// the server picked the set for gets its prompts one at a time from the turn
// endpoint too, and its answers then count toward the answer percentages;
// party, offline and pasted-seed Unlimited runs hold the whole context in the
// browser and never count.
//
// Rules version 2 (the journey):
//   - 25 seconds a prompt (Daily, party and Unlimited's default; online
//     Unlimited also offers 60 and no limit, chosen at the start and held by the
//     server, see TURN_SECONDS_CHOICES).
//   - The first name that fits is final: no send may follow a fitting send
//     on the same prompt, and the fitting send counts toward MAX_SENDS.
//   - The bonus prompt takes one send.
//   - Each answer's base is its distance (see RARITY_TIERS), and flatScoring
//     makes the score the plain sum of the distances.
// Replays of runs played under version 1 still play back (legacyValidAction).
// ---------------------------------------------------------------------------
// The context (stored in destinycorridors_games.context, the days table and
// replays). Its short keys are stored data and are never renamed:
//
//   { v: 1,                          // CONTEXT_VERSION
//     m: "d" | "u",                  // mode: daily, or unlimited/practice (display only)
//     d: "2026-12-20",               // daily only: the day (17:00 UTC reset)
//     q: [                           // the 7 rarity prompts, in order
//       { t: "wx-hand-cannon",       // template id (stored key)
//         p: "Name an Exotic hand cannon",   // wording when the set was built
//         k: "weapon",               // kind: the dropdown's list (names KINDS)
//         n: 412,                    // counted players who gave a valid answer
//                                    // (the "*" count) when the set was built
//         a: [["1k9xq2a", 3120, 128], ["z03kd", 45, 2, "8fj2k"]] }
//                                    // every valid answer:
//                                    // [answerId, shareBasisPoints, count, ...aliasIds]
//     ],
//     b: {                           // optional bonus community prompt (8th, last)
//       i: "3f2c...",                // question id (its uuid)
//       p: "Who ...?",               // prompt text
//       k: "character-or-boss",      // kind
//       a: ["4kd9s", "x81"],         // accepted ids (the answer's own and alias ids)
//       r: "Cayde-6",                // the right answer as written, for the reveal
//       u: "1",                      // optional: the question has a picture
//                                    // (a flag only: the picture itself is
//                                    // fetched by question id from /api/image)
//       c: "credit",                 // optional image credit
//       x: "explanation" },          // optional, at most 300 characters
//     s: "DNU-BXK4-M9TR"             // stored only, never sent before the run
//                                    // is finished: an online Unlimited set
//                                    // the server picked for this run, built
//                                    // from this seed (a second random seed,
//                                    // not the ticket's). Its finished, timed
//                                    // runs count toward the percentages
//     t: 60                          // stored only, with s: the seconds a
//                                    // prompt the player chose when the run
//                                    // started (TURN_SECONDS_CHOICES); the
//                                    // turn endpoint and finish.js hold the
//                                    // run to it. 0 is no limit. Missing:
//                                    // PROMPT_SECONDS
//   }
//   JSON.stringify(context).length is at most 6,500, and the 7 prompts hold
//   at most ANSWER_BUDGET answers in all, so it fits a replay (8,000).
//
// The client context (what start.js sends the browser for a Daily game, and
// for an online Unlimited set the server picked, from clientContext):
// { v: 1, m: "d", d: "2026-12-20", n: 8 } (Unlimited: { v: 1, m: "u", n: 7 })
//   n is how many prompts the run has, bonus included (7 or 8). No prompt
//   text, no answers, no shares: those come from /api/destinillion/turn one
//   prompt at a time. Party, offline and pasted-seed Unlimited games keep the
//   full context.
//
// Counts (from readCounts in api/_lib/destinillion.js):
//   { "wx-hand-cannon": { "1k9xq2a": 128, "z03kd": 2, "*": 412, "?": 430 } }
//   per template: answer id -> players, "*" = players with a valid answer,
//   "?" = players shown the prompt.
//
// Actions (stored in logs and replays; short keys never renamed). There is no
// typed-text field: raw typing is never stored, because it can hold
// anything a person typed and replays are public.
//   { a: "Thorn" }    while a prompt is open: the canonical name sent, or ""
//                     for nothing (at most 80 characters, at most MAX_SENDS
//                     per prompt; a later send replaces an earlier one).
//                     Rules version 2: never after a send that fits the
//                     prompt (with the full context; the browser's Daily
//                     engine cannot tell, so the play page holds to it from
//                     the hand-out's accepts list and the server refuses a
//                     log that breaks it), and only one on the bonus prompt
//   { lock: true }    while a prompt is open: closes it with the last send
//   { next: true }    while a prompt is closed and the run is not over: opens
//                     the next prompt
// Locking the last prompt ends the run (no { next } after it).
//
// The state (inside the engine only, never stored):
//   { prompts: q | null,   // the context's prompts; null for the Daily client context
//     bonus: b | null,
//     total: 7 | 8,        // prompts in the run, bonus included
//     results: [{ answer: "Thorn" | null,      // one per locked prompt
//                 tries: 3 }],                 // sends made on it
//     pending: "Thorn" | null,                 // the open prompt's last send
//     sends: 3,                                // sends on the open prompt
//     open: true }                             // whether a prompt is open
// ---------------------------------------------------------------------------

import { hashString, newSeed, parseSeed, randomInteger, randomSource, shuffle } from "../engine/seed.js";
import { KINDS, answerId, answerKey, entryIds, suggestionEntries } from "./destinillion-names.js";
import { BONUS_KIND_OF_CATEGORY, ENEMY_FACTIONS, GROUPS, MIN_ANSWERS, SMOOTHING_PLAYERS, blend, playableTemplates, priorShares } from "./destinillion-prompts.js";
import { DISTANCE_UNIT, ROUTE_END, describeDistance, distanceText } from "./destinillion-route.js";

// The version of the context's format and of how a set is chosen.
export const CONTEXT_VERSION = 1;
// Both definitions' rulesVersion. Raise it when the tier bands, the
// distances, BONUS_BASE, the time a prompt, validAction or turnOutcome
// change: the turn endpoint and finish.js then refuse games in flight.
// Version 2: the journey (distances, One in a Destinillion, 25 seconds, the
// first fitting answer is final, one try on the bonus, flatScoring).
export const RULES_VERSION = 2;
// Seven rarity prompts a set.
export const PROMPT_COUNT = 7;
// Seconds per prompt in the Daily game, party and Unlimited's default. An
// online Unlimited run counts toward the percentages only when every answer
// came within this long too.
export const PROMPT_SECONDS = 25;
// The seconds a prompt an online Unlimited run may choose at its start
// (start.js, the "seconds" field), held by the server: the default, more, and
// no limit at all (WCAG 2.2.1, Timing Adjustable), for people who are only
// here for the music.
export const NO_LIMIT_SECONDS = 0;
export const TURN_SECONDS_CHOICES = [PROMPT_SECONDS, 60, NO_LIMIT_SECONDS];
// A choice that was offered once. The server still takes it, from a page that
// was open or cached before it went.
const RETIRED_SECONDS_CHOICES = [250];
// Sends allowed per prompt, the fitting one included.
export const MAX_SENDS = 20;
// The longest name an action may carry.
export const MAX_ANSWER_LENGTH = 80;
// The bonus prompt's distance when it is right ("Bonus boost", no tier).
export const BONUS_BASE = 300;
// Below this many counted players a prompt's reveal says "Early days".
export const EARLY_PLAYERS = 50;
// The most answers the 7 prompts of a set may hold together.
export const ANSWER_BUDGET = 200;
// The longest a context may be, as JSON text (the replay cap is 8,000).
export const MAX_CONTEXT_CHARACTERS = 6500;
// Unlimited's game code (its seeds read "DNU-XXXX-XXXX").
const UNLIMITED_CODE = "DNU";
// The most enemy races one set may be about (the daily set aims for one; a
// second comes in only when nothing else fits), so no race crowds a set.
const MAX_ENEMY_RACES = 2;
// How many past daily sets recency looks back over at most.
const RECENT_DAYS = 21;
// The most rest a group of templates is counted as having (see groupRest).
const GROUP_REST_DAYS = 7;
// The longest bonus prompt and explanation kept in a context.
const MAX_BONUS_PROMPT_LENGTH = 300;
const MAX_EXPLANATION_LENGTH = 300;
// The hour (UTC) a new day begins: the same as api/_lib/daily.js.
const RESET_HOUR_UTC = 17;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

// The rarity tiers, rarest last. A share in basis points falls in the band
// [fromBasisPoints, toBasisPoints); the distance (the base) runs linearly
// from highBase at fromBasisPoints down to lowBase at toBasisPoints (Common:
// 300 at 15% down to 200 at 50% and above). The bands join with no gaps or
// jumps. A wrong or empty answer flies 0 and has no tier. Seven answers in
// the top tier fly 7 x 1,000 = 7,000, the end of the route (Kepler).
export const RARITY_TIERS = [
  { id: "common", label: "Common", fromBasisPoints: 1500, toBasisPoints: 5000, highBase: 300, lowBase: 200 },
  { id: "uncommon", label: "Uncommon", fromBasisPoints: 700, toBasisPoints: 1500, highBase: 450, lowBase: 300 },
  { id: "rare", label: "Rare", fromBasisPoints: 300, toBasisPoints: 700, highBase: 600, lowBase: 450 },
  { id: "legendary", label: "Legendary", fromBasisPoints: 100, toBasisPoints: 300, highBase: 750, lowBase: 600 },
  { id: "exotic", label: "Exotic", fromBasisPoints: 25, toBasisPoints: 100, highBase: 900, lowBase: 750 },
  { id: "destinillion", label: "One in a Destinillion", fromBasisPoints: 0, toBasisPoints: 25, highBase: 1000, lowBase: 1000 },
];

// The top tier (One in a Destinillion) needs real player counts: a prompt
// counted from fewer players than this (and so every Unlimited prompt, whose
// shares are the data guess alone and whose n is 0) tops out at the edge of
// the Exotic band, 900. It is the guess's own weight in players, so the
// counts carry at least half of every share.
export const TOP_TIER_MIN_PLAYERS = SMOOTHING_PLAYERS;

// The tier and distance (base) for a share in basis points:
// { tier: "legendary", label: "Legendary", base: 667 } for 210. Inside a
// band, base = lowBase + floor((highBase - lowBase) * (toBasisPoints - share)
// / (toBasisPoints - fromBasisPoints)). Whole numbers only. playerCount, when
// given, is the prompt's counted players (its n): below TOP_TIER_MIN_PLAYERS
// a share inside the top tier's band counts as that band's upper edge, so
// only counted players can make an answer One in a Destinillion. Leave it
// out for the bands alone.
export function rarityOf(shareBasisPoints, playerCount) {
  let share = Math.floor(Number(shareBasisPoints));
  if (!(share > 0)) {
    share = 0;
  }
  const topTier = RARITY_TIERS[RARITY_TIERS.length - 1];
  let isCounted = true;
  if (playerCount !== undefined) {
    isCounted = Number.isFinite(playerCount) && playerCount >= TOP_TIER_MIN_PLAYERS;
  }
  if (!isCounted && share < topTier.toBasisPoints) {
    share = topTier.toBasisPoints;
  }
  for (const band of RARITY_TIERS) {
    if (share >= band.fromBasisPoints) {
      const clampedShare = Math.min(share, band.toBasisPoints);
      const width = band.toBasisPoints - band.fromBasisPoints;
      const base = band.lowBase + Math.floor(((band.highBase - band.lowBase) * (band.toBasisPoints - clampedShare)) / width);
      return { tier: band.id, label: band.label, base };
    }
  }
  const rarest = RARITY_TIERS[RARITY_TIERS.length - 1];
  return { tier: rarest.id, label: rarest.label, base: rarest.highBase };
}

// ---------------------------------------------------------------------------
// Reading the stored context
// ---------------------------------------------------------------------------
// The context keeps its short keys (see the top of this file). The code
// below reads them here, once, into named fields, and writes them back only
// when it builds or changes a context.

// One stored answer [answerId, shareBasisPoints, count, ...aliasIds] as
// { id, shareBasisPoints, count, aliasIds }.
function readAnswer(storedAnswer) {
  return { id: storedAnswer[0], shareBasisPoints: storedAnswer[1], count: storedAnswer[2], aliasIds: storedAnswer.slice(3) };
}

// An answer from readAnswer, written back in its stored form.
function storedAnswerOf(answer) {
  return [answer.id, answer.shareBasisPoints, answer.count, ...answer.aliasIds];
}

// One stored prompt { t, p, k, n, a } as
// { templateId, text, kind, playerCount, answers: [readAnswer ...] }.
function readPrompt(storedPrompt) {
  return {
    templateId: storedPrompt.t,
    text: storedPrompt.p,
    kind: storedPrompt.k,
    playerCount: storedPrompt.n,
    answers: storedPrompt.a.map(readAnswer),
  };
}

// The stored bonus { i, p, k, a, r, u?, c?, x? } as
// { questionId, text, kind, acceptedIds, rightAnswer, hasImage, imageCredit,
// explanation }; the optional ones are null when missing or empty.
function readBonus(storedBonus) {
  // An optional text field, or null.
  function optionalText(value) {
    if (typeof value === "string" && value !== "") {
      return value;
    }
    return null;
  }
  return {
    questionId: storedBonus.i,
    text: storedBonus.p,
    kind: storedBonus.k,
    acceptedIds: storedBonus.a,
    rightAnswer: storedBonus.r,
    hasImage: optionalText(storedBonus.u) !== null,
    imageCredit: optionalText(storedBonus.c),
    explanation: optionalText(storedBonus.x),
  };
}

// The parts of a context: { version, mode, day, storedPrompts, storedBonus,
// promptTotal }. storedPrompts is the q list (null in the Daily client
// context), storedBonus the b object or null, day the d text or null, and
// promptTotal the client context's n (null in a full context).
function readContext(context) {
  let storedPrompts = null;
  if (Array.isArray(context.q)) {
    storedPrompts = context.q;
  }
  let storedBonus = null;
  if (context.b !== null && context.b !== undefined) {
    storedBonus = context.b;
  }
  let day = null;
  if (typeof context.d === "string") {
    day = context.d;
  }
  let promptTotal = null;
  if (context.n !== undefined) {
    promptTotal = context.n;
  }
  return { version: context.v, mode: context.m, day, storedPrompts, storedBonus, promptTotal };
}

// ---------------------------------------------------------------------------
// Choosing a set
// ---------------------------------------------------------------------------

// The topic groups a set should cover, when it can: one gear prompt, one
// about people, one about the world.
const COVERED_GROUPS = [
  ["weapons", "armour"],
  ["characters", "bosses", "factions"],
  ["activities", "destinations", "releases"],
];

// How many days ago each template was last in a daily set (0 = the newest
// set in recentSets), from recentSets (newest first). Templates never seen
// are left out of the map.
function lastUsedDays(recentSets) {
  const lastUsed = new Map();
  if (!Array.isArray(recentSets)) {
    return lastUsed;
  }
  recentSets.slice(0, RECENT_DAYS).forEach((templateIds, daysAgo) => {
    if (!Array.isArray(templateIds)) {
      return;
    }
    for (const templateId of templateIds) {
      if (!lastUsed.has(templateId)) {
        lastUsed.set(templateId, daysAgo);
      }
    }
  });
  return lastUsed;
}

// The days since a template was used, as a number to compare (never used
// counts as more than any real number of days).
function daysSince(lastUsed, templateId) {
  const daysAgo = lastUsed.get(templateId);
  if (daysAgo === undefined) {
    return RECENT_DAYS + 1;
  }
  return daysAgo;
}

// Leaves out templates used too recently, group by group (a single rule for
// every group would run small groups dry within days): in
// a group of N templates, one used within the last min(21, N - 1) days waits.
// A group where every template waits keeps those used longest ago.
function withoutRecent(playable, recentSets) {
  const lastUsed = lastUsedDays(recentSets);
  const kept = [];
  for (const group of GROUPS) {
    const inGroup = playable.filter((item) => {
      return item.template.group === group;
    });
    if (!inGroup.length) {
      continue;
    }
    const window = Math.min(RECENT_DAYS, inGroup.length - 1);
    let fresh = inGroup.filter((item) => {
      return daysSince(lastUsed, item.template.id) >= window;
    });
    if (!fresh.length) {
      let oldest = 0;
      for (const item of inGroup) {
        oldest = Math.max(oldest, daysSince(lastUsed, item.template.id));
      }
      fresh = inGroup.filter((item) => {
        return daysSince(lastUsed, item.template.id) === oldest;
      });
    }
    kept.push(...fresh);
  }
  return kept;
}

// The enemy race today's daily set may be about: of the races some playable
// template is about, the one seen longest ago in recentSets (ties settled by
// the random source). null when no template is about an enemy race.
function featuredFaction(playable, recentSets, randomNumberSource, templatesById) {
  const available = ENEMY_FACTIONS.filter((faction) => {
    return playable.some((item) => {
      return item.template.faction === faction;
    });
  });
  if (!available.length) {
    return null;
  }
  const lastSeen = new Map();
  if (Array.isArray(recentSets)) {
    recentSets.slice(0, RECENT_DAYS).forEach((templateIds, daysAgo) => {
      if (!Array.isArray(templateIds)) {
        return;
      }
      for (const templateId of templateIds) {
        const template = templatesById.get(templateId);
        if (template !== undefined && typeof template.faction === "string" && !lastSeen.has(template.faction)) {
          lastSeen.set(template.faction, daysAgo);
        }
      }
    });
  }
  const shuffled = shuffle(available, randomNumberSource);
  let best = shuffled[0];
  let bestDays = -1;
  for (const faction of shuffled) {
    let daysAgo = lastSeen.get(faction);
    if (daysAgo === undefined) {
      daysAgo = RECENT_DAYS + 1;
    }
    if (daysAgo > bestDays) {
      best = faction;
      bestDays = daysAgo;
    }
  }
  return best;
}

// How long each group has rested: for each group with candidates, the days
// since its least recently used candidate was in a daily set, counted no
// higher than GROUP_REST_DAYS. The daily set fills the most rested groups
// first, so a group with only one or two templates (which come back as soon
// as the recency rule lets them) sits out more often than a big group.
function groupRest(candidates, recentSets) {
  const lastUsed = lastUsedDays(recentSets);
  const rest = new Map();
  for (const item of candidates) {
    const group = item.template.group;
    const restDays = Math.min(GROUP_REST_DAYS, daysSince(lastUsed, item.template.id));
    if (!rest.has(group) || rest.get(group) < restDays) {
      rest.set(group, restDays);
    }
  }
  return rest;
}

// Keeps only the templates about no enemy race or about the featured one.
// With keepEveryGroup, a group left with nothing keeps what it had, so every
// group can still be asked about.
function onlyFeaturedFaction(candidates, faction, keepEveryGroup) {
  const keptGroups = new Set();
  const kept = candidates.filter((item) => {
    const templateFaction = item.template.faction;
    const isKept = !ENEMY_FACTIONS.includes(templateFaction) || templateFaction === faction;
    if (isKept) {
      keptGroups.add(item.template.group);
    }
    return isKept;
  });
  if (!keepEveryGroup) {
    return kept;
  }
  for (const item of candidates) {
    if (!keptGroups.has(item.template.group)) {
      kept.push(item);
    }
  }
  return kept;
}

// A group's rest in days, from groupRest's Map; fully rested when not in it.
function restOf(restByGroup, group) {
  if (restByGroup.has(group)) {
    return restByGroup.get(group);
  }
  return GROUP_REST_DAYS;
}

// Picks up to PROMPT_COUNT templates, at most one per group and one per
// faction, at most MAX_ENEMY_RACES enemy races, within the answer budget, covering COVERED_GROUPS first and then
// taking the most rested groups (restByGroup, a Map from groupRest; a group
// not in it counts as fully rested). Returns the picks in the order they
// were made.
function pickTemplates(candidates, randomNumberSource, restByGroup) {
  const byGroup = new Map();
  for (const item of candidates) {
    if (!byGroup.has(item.template.group)) {
      byGroup.set(item.template.group, []);
    }
    byGroup.get(item.template.group).push(item);
  }
  const groupsWithTemplates = GROUPS.filter((group) => {
    return byGroup.has(group);
  });
  const shuffledGroups = shuffle(groupsWithTemplates, randomNumberSource).sort((firstGroup, secondGroup) => {
    return restOf(restByGroup, secondGroup) - restOf(restByGroup, firstGroup);
  });
  const shuffledByGroup = new Map();
  for (const group of GROUPS) {
    if (byGroup.has(group)) {
      shuffledByGroup.set(group, shuffle(byGroup.get(group), randomNumberSource));
    }
  }

  // The covering groups come first, in the shuffled order.
  const groupOrder = [];
  for (const coveredGroups of COVERED_GROUPS) {
    const firstGroup = shuffledGroups.find((group) => {
      return coveredGroups.includes(group) && !groupOrder.includes(group);
    });
    if (firstGroup !== undefined) {
      groupOrder.push(firstGroup);
    }
  }
  for (const group of shuffledGroups) {
    if (!groupOrder.includes(group)) {
      groupOrder.push(group);
    }
  }

  // The fewest answers a prompt of each group can have, to keep room for
  // the groups still to come.
  const smallestByGroup = new Map();
  for (const [group, items] of byGroup) {
    let smallest = Infinity;
    for (const item of items) {
      smallest = Math.min(smallest, item.answers.length);
    }
    smallestByGroup.set(group, smallest);
  }

  const picks = [];
  const usedFactions = new Set();
  let usedEnemyRaces = 0;
  let usedAnswers = 0;
  groupOrder.forEach((group, groupIndex) => {
    if (picks.length >= PROMPT_COUNT) {
      return;
    }
    // Room kept for the rest of the set: the smallest prompts of the
    // cheapest groups still to come, one per slot left.
    const slotsAfter = PROMPT_COUNT - picks.length - 1;
    const laterSizes = groupOrder.slice(groupIndex + 1).map((laterGroup) => {
      return smallestByGroup.get(laterGroup);
    });
    laterSizes.sort((firstSize, secondSize) => {
      return firstSize - secondSize;
    });
    let reserve = 0;
    for (const size of laterSizes.slice(0, slotsAfter)) {
      reserve += size;
    }
    const pick = shuffledByGroup.get(group).find((item) => {
      const faction = item.template.faction;
      if (typeof faction === "string" && usedFactions.has(faction)) {
        return false;
      }
      if (ENEMY_FACTIONS.includes(faction) && usedEnemyRaces >= MAX_ENEMY_RACES) {
        return false;
      }
      return usedAnswers + item.answers.length + reserve <= ANSWER_BUDGET;
    });
    if (pick === undefined) {
      return;
    }
    picks.push(pick);
    usedAnswers += pick.answers.length;
    if (typeof pick.template.faction === "string") {
      usedFactions.add(pick.template.faction);
    }
    if (ENEMY_FACTIONS.includes(pick.template.faction)) {
      usedEnemyRaces += 1;
    }
  });
  return picks;
}

// One prompt of the context, shares from the data guess and no counts yet.
function promptFromTemplate(item) {
  const shares = priorShares(item.answers);
  const answers = item.answers.map((answer, answerIndex) => {
    const ids = entryIds(answer);
    return [ids[0], shares[answerIndex], 0, ...ids.slice(1)];
  });
  return { t: item.template.id, p: item.template.text, k: item.template.kind, n: 0, a: answers };
}

// The bonus prompt for one eligible question ({ id, category, prompt,
// answer, explanation, hasImage, imageCredit }), or null when its answer is
// not in its kind's list. The accepted ids are the matching entry's.
function bonusFromQuestion(question, data) {
  const kind = BONUS_KIND_OF_CATEGORY[question.category];
  if (kind === undefined || typeof question.answer !== "string" || typeof question.prompt !== "string") {
    return null;
  }
  const key = answerKey(question.answer);
  const entry = suggestionEntries(kind, data).find((candidate) => {
    return candidate.keys.includes(key);
  });
  if (entry === undefined) {
    return null;
  }
  const accepted = entryIds(entry);
  if (!accepted.includes(answerId(question.answer))) {
    accepted.push(answerId(question.answer));
  }
  const bonus = { i: question.id, p: question.prompt.slice(0, MAX_BONUS_PROMPT_LENGTH), k: kind, a: accepted, r: question.answer };
  if (question.hasImage === true) {
    bonus.u = "1";
  }
  if (typeof question.imageCredit === "string" && question.imageCredit !== "") {
    bonus.c = question.imageCredit;
  }
  if (typeof question.explanation === "string" && question.explanation !== "") {
    bonus.x = question.explanation.slice(0, MAX_EXPLANATION_LENGTH);
  }
  return bonus;
}

// The longest the context could grow to once counts are blended in: every
// share as 10000 and every count as six digits.
function worstCaseLength(context) {
  const grownPrompts = readContext(context).storedPrompts.map((storedPrompt) => {
    const grownAnswers = readPrompt(storedPrompt).answers.map((answer) => {
      return storedAnswerOf({ ...answer, shareBasisPoints: 10000, count: 999999 });
    });
    return { ...storedPrompt, n: 999999, a: grownAnswers };
  });
  return JSON.stringify({ ...context, q: grownPrompts }).length;
}

// Builds a set from the data, deterministically for (seed, gameId, options).
// Shares come from the data guess only (counts are added by withCounts).
// options:
//   mode        "d" (daily) or "u" (unlimited and practice)
//   day         "YYYY-MM-DD", daily only
//   recentSets  string[][]: template ids of earlier daily sets, newest first;
//               a template used within the last min(21, groupSize - 1) days
//               is avoided, falling back per group, and the
//               daily set is about at most one enemy race: the one seen
//               longest ago
//   exclude     string[]: template ids never to use
//   questions   eligible community questions (eligibleQuestions in
//               api/_lib/destinillion.js) for the bonus; daily always takes
//               one when there is any, unlimited one time in three. Questions
//               with a picture are left out (no text alternative yet)
//   randomSourceFor  optional function(attempt) -> a random number source
//               (a function giving unsigned 32 bit integers) for each try.
//               The server passes one for the daily set (dailyRandomSources
//               in api/_lib/destinillion.js: an HMAC stream under a secret
//               key), so the day's order cannot be brute-forced from its
//               first prompt. Without it each try's source is mulberry32
//               started from hashString(seed text, game, version, try), as
//               Unlimited and practice sets (public seeds) always are
// Rules: 7 prompts, at most one per group and one per faction, one gear,
// one people and one world prompt when there are any, at most ANSWER_BUDGET
// answers in all, JSON at most MAX_CONTEXT_CHARACTERS even once counts are
// in. Returns null when 7 prompts cannot be found.
export function buildContext(data, seed, gameId, options) {
  let settings = options;
  if (settings === null || settings === undefined) {
    settings = {};
  }
  let mode = "u";
  if (settings.mode === "d") {
    mode = "d";
  }
  let exclude = settings.exclude;
  if (!Array.isArray(exclude)) {
    exclude = [];
  }
  let questions = settings.questions;
  if (!Array.isArray(questions)) {
    questions = [];
  }
  // A question with a picture is left out: community questions have no text
  // alternative for their picture, and when the picture is the question
  // ("Who is this?") a screen reader user could not answer it.
  questions = questions.filter((question) => {
    if (question === null || typeof question !== "object") {
      return true;
    }
    if (question.hasImage === true) {
      return false;
    }
    return typeof question.imageUrl !== "string" || question.imageUrl === "";
  });
  const seedText = String(seed.text);
  const playableNow = playableTemplates(data);
  const templatesById = new Map();
  for (const item of playableNow) {
    templatesById.set(item.template.id, item.template);
  }

  // Templates left out after a try that came out too long.
  const tooLong = new Set();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let randomNumberSource = null;
    if (typeof settings.randomSourceFor === "function") {
      randomNumberSource = settings.randomSourceFor(attempt);
    } else {
      randomNumberSource = randomSource(hashString(`${seedText}|${gameId}|${CONTEXT_VERSION}|${attempt}`));
    }
    let candidates = playableNow.filter((item) => {
      return !exclude.includes(item.template.id) && !tooLong.has(item.template.id);
    });
    let restByGroup = new Map();
    if (mode === "d") {
      candidates = withoutRecent(candidates, settings.recentSets);
      restByGroup = groupRest(candidates, settings.recentSets);
      // One enemy race a day, the one seen longest ago. When that leaves
      // too few templates for a set, other races come back only in groups
      // with nothing else, and failing that everywhere.
      const faction = featuredFaction(candidates, settings.recentSets, randomNumberSource, templatesById);
      for (const keepEveryGroup of [false, true]) {
        const onlyFeatured = onlyFeaturedFaction(candidates, faction, keepEveryGroup);
        if (pickTemplates(onlyFeatured, randomSource(0), restByGroup).length >= PROMPT_COUNT) {
          candidates = onlyFeatured;
          break;
        }
      }
      // A group's rest counts only the templates still allowed today: a
      // template about another race, left out above, must not make its
      // group look rested and pull in the group's one other template day
      // after day.
      restByGroup = groupRest(candidates, settings.recentSets);
    }
    const picks = pickTemplates(candidates, randomNumberSource, restByGroup);
    if (picks.length < PROMPT_COUNT) {
      // This order did not fit; the next try shuffles again.
      continue;
    }
    const ordered = shuffle(picks, randomNumberSource);
    const context = { v: CONTEXT_VERSION, m: mode };
    if (mode === "d" && typeof settings.day === "string") {
      context.d = settings.day;
    }
    context.q = ordered.map(promptFromTemplate);

    // The bonus: always for the daily set when there is a question, one
    // time in three for the others.
    const sortedQuestions = questions.slice().sort((firstQuestion, secondQuestion) => {
      const firstId = String(firstQuestion.id);
      const secondId = String(secondQuestion.id);
      if (firstId < secondId) {
        return -1;
      }
      if (firstId > secondId) {
        return 1;
      }
      return 0;
    });
    if (sortedQuestions.length) {
      let isBonusShown = true;
      if (mode !== "d") {
        isBonusShown = randomInteger(randomNumberSource, 3) === 0;
      }
      const question = sortedQuestions[randomInteger(randomNumberSource, sortedQuestions.length)];
      if (isBonusShown) {
        const bonus = bonusFromQuestion(question, data);
        if (bonus !== null) {
          context.b = bonus;
        }
      }
    }

    if (worstCaseLength(context) <= MAX_CONTEXT_CHARACTERS) {
      return context;
    }
    // Too long: leave out the biggest prompt and choose again.
    let biggest = picks[0];
    for (const pick of picks) {
      if (pick.answers.length > biggest.answers.length) {
        biggest = pick;
      }
    }
    tooLong.add(biggest.template.id);
  }
  return null;
}

// The same context with each answer's share and count worked out from the
// counts (blend in destinillion-prompts.js) and each prompt's n set to the
// template's "*" count. Use it once, on a context straight from
// buildContext (whose shares are still the data guess). counts null leaves
// the context as it is.
export function withCounts(context, counts) {
  if (counts === null || counts === undefined || typeof counts !== "object") {
    return context;
  }
  const countedPrompts = readContext(context).storedPrompts.map((storedPrompt) => {
    const prompt = readPrompt(storedPrompt);
    const promptCounts = counts[prompt.templateId];
    if (promptCounts === null || promptCounts === undefined || typeof promptCounts !== "object") {
      return storedPrompt;
    }
    let validTotal = Math.floor(Number(promptCounts["*"]));
    if (!(validTotal > 0)) {
      validTotal = 0;
    }
    const countedAnswers = prompt.answers.map((answer) => {
      let count = 0;
      for (const id of [answer.id, ...answer.aliasIds]) {
        const idCount = Math.floor(Number(promptCounts[id]));
        if (idCount > 0) {
          count += idCount;
        }
      }
      return storedAnswerOf({ ...answer, shareBasisPoints: blend(answer.shareBasisPoints, count, validTotal), count });
    });
    return { ...storedPrompt, n: validTotal, a: countedAnswers };
  });
  return { ...context, q: countedPrompts };
}

// The template ids of a context's rarity prompts, in order.
export function templateIdsOf(context) {
  if (context === null || typeof context !== "object") {
    return [];
  }
  const storedPrompts = readContext(context).storedPrompts;
  if (storedPrompts === null) {
    return [];
  }
  return storedPrompts.map((storedPrompt) => {
    return readPrompt(storedPrompt).templateId;
  });
}

// What the browser is sent at the start of a Daily game:
// { v, m, d, n } and nothing else (see the top of this file). d is left out
// when the context has no day (a practice set).
export function redactContext(context) {
  const parts = readContext(context);
  let promptTotal = 0;
  if (parts.storedPrompts !== null) {
    promptTotal = parts.storedPrompts.length;
  }
  if (parts.storedBonus !== null) {
    promptTotal += 1;
  }
  const redacted = { v: parts.version, m: parts.mode };
  if (parts.day !== null) {
    redacted.d = parts.day;
  }
  redacted.n = promptTotal;
  return redacted;
}

// The day a context belongs to ("YYYY-MM-DD"), or null when it is not a
// daily context. replay/save.js uses it to refuse today's set.
export function contextDay(context) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const parts = readContext(context);
  if (parts.mode !== "d" || parts.day === null || !/^\d{4}-\d{2}-\d{2}$/.test(parts.day)) {
    return null;
  }
  return parts.day;
}

// The seed an online Unlimited set was built from, when the server picked
// the set for its run (the stored key s, see the top of this file): its seed
// text, such as "DNU-BXK4-M9TR". null for any other context: a pasted seed's
// set, a party or offline set, a Daily set, or a client context. finish.js
// counts such a run's answers and tells the browser this seed once the run
// is over.
export function issuedSeedOf(context) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const issuedSeedText = context.s;
  if (typeof issuedSeedText !== "string") {
    return null;
  }
  const issuedSeed = parseSeed(issuedSeedText);
  if (issuedSeed === null || issuedSeed.code !== UNLIMITED_CODE || issuedSeed.text !== issuedSeedText) {
    return null;
  }
  return issuedSeedText;
}

// How many prompts a full context has, bonus included.
function promptTotalOf(context) {
  const parts = readContext(context);
  let total = parts.storedPrompts.length;
  if (parts.storedBonus !== null) {
    total += 1;
  }
  return total;
}

// What the player is shown when prompt turnIndex opens (the turn endpoint
// sends this; Unlimited reads it straight from the context). Needs the full
// context; null for an index past the end:
// { index: 2, total: 8, text: "Name an Exotic hand cannon", kind: "weapon",
//   isBonus: false, imageQuestionId: null, imageCredit: null }
// A bonus question with a picture has imageQuestionId set to the question's
// id: the page fetches the picture by that id (js/image-blob.js), so no
// address is ever part of a view.
export function promptView(context, turnIndex) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const parts = readContext(context);
  if (parts.storedPrompts === null) {
    return null;
  }
  const total = promptTotalOf(context);
  if (!Number.isInteger(turnIndex) || turnIndex < 0 || turnIndex >= total) {
    return null;
  }
  if (turnIndex < parts.storedPrompts.length) {
    const prompt = readPrompt(parts.storedPrompts[turnIndex]);
    return { index: turnIndex, total, text: prompt.text, kind: prompt.kind, isBonus: false, imageQuestionId: null, imageCredit: null };
  }
  const bonus = readBonus(parts.storedBonus);
  let imageQuestionId = null;
  if (bonus.hasImage) {
    imageQuestionId = bonus.questionId;
  }
  return { index: turnIndex, total, text: bonus.text, kind: bonus.kind, isBonus: true, imageQuestionId: imageQuestionId, imageCredit: bonus.imageCredit };
}

// The answer of a prompt (from readPrompt) that a name matches, by its own
// id or an alias id, or null.
function matchingAnswer(prompt, name) {
  if (typeof name !== "string" || name === "") {
    return null;
  }
  const id = answerId(name);
  const found = prompt.answers.find((answer) => {
    return answer.id === id || answer.aliasIds.includes(id);
  });
  if (found === undefined) {
    return null;
  }
  return found;
}

// The ids that fit prompt turnIndex of a full context: every answer's own id
// and alias ids, each once, sorted as text (never in the context's order,
// which follows the shares, and with no shares or counts), for the turn
// endpoint's hand-out: the browser then tells at once whether a name fits
// (acceptsOf(context, index).includes(answerId(name)), the same rule as
// matchingAnswer) and learns the answer's rarity only from the reveal. null
// for the bonus prompt (one try, judged by the server), an index out of
// range, or a context without answers (the Daily client context).
export function acceptsOf(context, turnIndex) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const storedPrompts = readContext(context).storedPrompts;
  if (storedPrompts === null || !Number.isInteger(turnIndex) || turnIndex < 0 || turnIndex >= storedPrompts.length) {
    return null;
  }
  const ids = new Set();
  for (const answer of readPrompt(storedPrompts[turnIndex]).answers) {
    ids.add(answer.id);
    for (const aliasId of answer.aliasIds) {
      ids.add(aliasId);
    }
  }
  return Array.from(ids).sort((firstId, secondId) => {
    if (firstId < secondId) {
      return -1;
    }
    if (firstId > secondId) {
      return 1;
    }
    return 0;
  });
}

// Whether a name fits prompt turnIndex of a full context: "fits" when it
// matches one of the prompt's answers (by its own id or an alias id), "nope"
// when it does not. null for the bonus prompt, an index out of range, or a
// context without answers (the Daily client context).
export function sendVerdict(context, turnIndex, name) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const storedPrompts = readContext(context).storedPrompts;
  if (storedPrompts === null || !Number.isInteger(turnIndex) || turnIndex < 0 || turnIndex >= storedPrompts.length) {
    return null;
  }
  if (matchingAnswer(readPrompt(storedPrompts[turnIndex]), name) === null) {
    return "nope";
  }
  return "fits";
}

// Whether the open prompt of a state is the bonus prompt: the 8th of a run
// that has one. Works with the Daily client context too, which knows the
// run's length but not its prompts.
function isBonusOpen(state) {
  return state.total > PROMPT_COUNT && state.results.length >= PROMPT_COUNT;
}

// Whether the open prompt's last send fits it. Needs the full context;
// false without it (the Daily client context) or on the bonus prompt.
function isPendingFitting(state) {
  if (!Array.isArray(state.prompts) || state.results.length >= state.prompts.length) {
    return false;
  }
  return matchingAnswer(readPrompt(state.prompts[state.results.length]), state.pending) !== null;
}

// The answers of a prompt (from readPrompt), most often given first (higher
// share first, then the context's order).
function answersByShare(prompt) {
  return prompt.answers.slice().sort((firstAnswer, secondAnswer) => {
    return secondAnswer.shareBasisPoints - firstAnswer.shareBasisPoints;
  });
}

// The ids of some answers.
function idsOf(answers) {
  return answers.map((answer) => {
    return answer.id;
  });
}

// What the player is shown once prompt turnIndex is locked, from the full
// context and the state after the lock (the turn endpoint sends this;
// Unlimited works it out in the browser). null before that prompt is locked:
// { index: 2, total: 8, isBonus: false,
//   answer: "Thorn" | null,          // the name the player sent, null for none
//   tries: 3,                        // sends made on this prompt
//   isRight: true,
//   isTimedOut: false,               // no answer, or (on a rarity prompt) one
//                                    // that does not fit: the time ran out
//                                    // before a name fitted
//   tier: "legendary" | null,        // null when wrong, empty or the bonus
//   tierLabel: "Legendary" | null,
//   base: 667,                       // the distance flown (0 when not right)
//   distance: 667,                   // the same number, by its new name
//   shareBasisPoints: 210, count: 4, // this answer's share and count, as frozen (null when wrong)
//   players: 412,                    // the prompt's n
//   isEarly: true,                   // players < EARLY_PLAYERS
//   isFirstEver: false,              // One in a Destinillion or Exotic, count 0,
//                                    // players >= SMOOTHING_PLAYERS
//   validCount: 14,                  // how many right answers there are
//   commonIds: ["1k9xq2a", "...", "..."],   // the 3 most given answers
//   rarerIds: ["...", "..."],               // 2 Legendary or Exotic answers (not the player's)
//   exampleIds: ["...", "...", "..."],      // up to 3 other right answers, when
//                                           // wrong or empty: never ones already in
//                                           // commonIds or rarerIds
//   rightAnswer: "Cayde-6" | null,          // the bonus only
//   explanation: "..." | null }             // the bonus only
// The browser turns ids into names with idIndex(suggestionEntries(kind)).
export function revealView(context, state, turnIndex) {
  if (context === null || typeof context !== "object") {
    return null;
  }
  const parts = readContext(context);
  if (parts.storedPrompts === null) {
    return null;
  }
  if (state === null || typeof state !== "object" || !Array.isArray(state.results)) {
    return null;
  }
  if (!Number.isInteger(turnIndex) || turnIndex < 0 || turnIndex >= state.results.length) {
    return null;
  }
  const total = promptTotalOf(context);
  if (turnIndex >= total) {
    return null;
  }
  const result = state.results[turnIndex];
  let answer = result.answer;
  if (typeof answer !== "string" || answer === "") {
    answer = null;
  }
  let tries = 0;
  if (Number.isInteger(result.tries)) {
    tries = result.tries;
  }
  const view = {
    index: turnIndex,
    total,
    isBonus: false,
    answer,
    tries,
    isRight: false,
    isTimedOut: answer === null,
    tier: null,
    tierLabel: null,
    base: 0,
    distance: 0,
    shareBasisPoints: null,
    count: null,
    players: 0,
    isEarly: false,
    isFirstEver: false,
    validCount: 0,
    commonIds: [],
    rarerIds: [],
    exampleIds: [],
    rightAnswer: null,
    explanation: null,
  };

  // The bonus prompt.
  if (turnIndex >= parts.storedPrompts.length) {
    const bonus = readBonus(parts.storedBonus);
    view.isBonus = true;
    view.isRight = answer !== null && bonus.acceptedIds.includes(answerId(answer));
    if (view.isRight) {
      view.base = BONUS_BASE;
      view.distance = BONUS_BASE;
    }
    view.rightAnswer = bonus.rightAnswer;
    view.explanation = bonus.explanation;
    return view;
  }

  // A rarity prompt.
  const prompt = readPrompt(parts.storedPrompts[turnIndex]);
  const matched = matchingAnswer(prompt, answer);
  view.players = prompt.playerCount;
  view.isEarly = prompt.playerCount < EARLY_PLAYERS;
  view.validCount = prompt.answers.length;
  const sorted = answersByShare(prompt);
  const commonAnswers = sorted.slice(0, 3);
  const rarerAnswers = sorted
    .filter((candidate) => {
      return candidate.shareBasisPoints < 300 && candidate !== matched && !commonAnswers.includes(candidate);
    })
    .slice(0, 2);
  view.commonIds = idsOf(commonAnswers);
  view.rarerIds = idsOf(rarerAnswers);
  if (matched === null) {
    view.isTimedOut = true;
    // Examples the reveal has not named yet, from the middle of the list
    // (the most common ones are already under "Most common").
    const exampleAnswers = sorted
      .filter((candidate) => {
        return !commonAnswers.includes(candidate) && !rarerAnswers.includes(candidate);
      })
      .slice(0, 3);
    view.exampleIds = idsOf(exampleAnswers);
    return view;
  }
  const rarity = rarityOf(matched.shareBasisPoints, prompt.playerCount);
  view.isRight = true;
  view.tier = rarity.tier;
  view.tierLabel = rarity.label;
  view.base = rarity.base;
  view.distance = rarity.base;
  view.shareBasisPoints = matched.shareBasisPoints;
  view.count = matched.count;
  const isTopTiers = rarity.tier === "destinillion" || rarity.tier === "exotic";
  view.isFirstEver = isTopTiers && matched.count === 0 && prompt.playerCount >= SMOOTHING_PLAYERS;
  return view;
}

// The answers to count for a finished daily run: the 7 rarity prompts only,
// never the bonus. { prompts: ["wx-hand-cannon", ...], answers: ["1k9xq2a" | "", ...] }
// where each answer is the matched entry's own id (not an alias id).
export function recordedAnswers(context, state) {
  const prompts = templateIdsOf(context);
  const answers = prompts.map((templateId, promptIndex) => {
    if (!Array.isArray(state.results) || promptIndex >= state.results.length) {
      return "";
    }
    const storedPrompt = readContext(context).storedPrompts[promptIndex];
    const matched = matchingAnswer(readPrompt(storedPrompt), state.results[promptIndex].answer);
    if (matched === null) {
      return "";
    }
    return matched.id;
  });
  return { prompts, answers };
}

// ---------------------------------------------------------------------------
// HTML for replays
// ---------------------------------------------------------------------------

// Makes any value safe inside HTML text or an attribute.
function escapeHtml(value) {
  let text = "";
  if (value !== null && value !== undefined) {
    text = String(value);
  }
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// A replay frame as HTML text (no DOM), using the dn-* classes: the prompt
// being played (or the last one locked), what was sent and in how many
// tries, and, once locked, the tier with its word (never colour alone) and
// the distance it flew; then, with the full context, the distance flown so
// far and the stop reached. info is { replay: boolean, names: Map<id, name>
// | null }; names, when given, adds the most common answers.
export function boardHtml(state, info) {
  let names = null;
  if (info !== null && info !== undefined && info.names instanceof Map) {
    names = info.names;
  }
  const lockedCount = state.results.length;
  let promptIndex = lockedCount;
  const isShowingLocked = !state.open || lockedCount >= state.total;
  if (isShowingLocked) {
    promptIndex = Math.max(0, lockedCount - 1);
  }
  const hasContext = Array.isArray(state.prompts);
  const isBonus = promptIndex >= PROMPT_COUNT || (hasContext && promptIndex >= state.prompts.length);
  let label = `Prompt ${promptIndex + 1} of ${state.total}`;
  if (isBonus) {
    label = `Bonus boost (${promptIndex + 1} of ${state.total})`;
  }
  let promptText = "";
  if (hasContext) {
    const context = { q: state.prompts, b: state.bonus };
    const view = promptView(context, promptIndex);
    if (view !== null) {
      promptText = view.text;
    }
  }
  let questionHtml = "";
  if (promptText !== "") {
    questionHtml = `<p class="dn-reveal-prompt">${escapeHtml(promptText)}</p>`;
  }

  // Still open: what was sent so far, and how many tries it took.
  if (!isShowingLocked) {
    let sentHtml = `<p class="dn-reveal-sent muted">Nothing sent yet.</p>`;
    if (typeof state.pending === "string" && state.pending !== "") {
      sentHtml = `<p class="dn-reveal-sent">Sent <strong>${escapeHtml(state.pending)}</strong> (${triesText(state.sends)})</p>`;
    }
    return `<div class="dn-reveal"><h3 class="dn-reveal-heading" tabindex="-1">${escapeHtml(label)}</h3>${questionHtml}${sentHtml}${journeyHtml(state, lockedCount)}</div>`;
  }

  // Locked: the answer, its tries and, with the context, its tier and
  // distance.
  const lockedResult = state.results[promptIndex];
  let answer = lockedResult.answer;
  if (typeof answer !== "string") {
    answer = "";
  }
  let saidHtml = `<p>No answer. Time ran out.</p>`;
  if (answer !== "") {
    let triesNote = "";
    if (Number.isInteger(lockedResult.tries) && lockedResult.tries > 0) {
      triesNote = ` (${triesText(lockedResult.tries)})`;
    }
    saidHtml = `<p>Answered <strong>${escapeHtml(answer)}</strong>${triesNote}</p>`;
  }
  let resultHtml = "";
  let picksHtml = "";
  if (hasContext) {
    const reveal = revealView({ q: state.prompts, b: state.bonus }, state, promptIndex);
    if (reveal.isBonus) {
      let bonusWord = "Not quite.";
      if (reveal.isRight) {
        bonusWord = "Right!";
      }
      resultHtml = `<p class="dn-bonus">${bonusWord} It was <strong>${escapeHtml(reveal.rightAnswer)}</strong> (+${distanceText(reveal.distance)} boost)</p>`;
    } else if (reveal.isRight) {
      resultHtml = `<p><span class="dn-tier" data-tier="${escapeHtml(reveal.tier)}">${escapeHtml(reveal.tierLabel)}</span> answer, worth +${distanceText(reveal.distance)}</p>`;
    } else {
      resultHtml = `<p class="dn-callout">Nothing fit, so the ship stalled (+0)</p>`;
    }
    if (!reveal.isBonus && names !== null) {
      const commonNames = reveal.commonIds
        .map((id) => {
          return names.get(id);
        })
        .filter((name) => {
          return typeof name === "string";
        });
      if (commonNames.length) {
        picksHtml = `<p class="dn-picks">Most common: ${escapeHtml(commonNames.join(", "))}</p>`;
      }
    }
  }
  return `<div class="dn-reveal"><h3 class="dn-reveal-heading" tabindex="-1">${escapeHtml(label)}</h3>${questionHtml}${saidHtml}${resultHtml}${picksHtml}${journeyHtml(state, lockedCount)}</div>`;
}

// "1 try" or "4 tries".
function triesText(tryCount) {
  if (tryCount === 1) {
    return "1 try";
  }
  return `${tryCount} tries`;
}

// The distance flown over the first lockedCount prompts of a state, with
// the full context (the replay's); 0 without it.
function distanceFlown(state, lockedCount) {
  if (!Array.isArray(state.prompts)) {
    return 0;
  }
  const context = { q: state.prompts, b: state.bonus };
  let total = 0;
  for (let promptIndex = 0; promptIndex < lockedCount; promptIndex += 1) {
    const reveal = revealView(context, state, promptIndex);
    if (reveal !== null) {
      total += reveal.distance;
    }
  }
  return total;
}

// A replay frame's journey line: the distance flown so far and the last
// stop of the route it reached (js/games/destinillion-route.js), for a
// state with the full context; "" without it.
function journeyHtml(state, lockedCount) {
  if (!Array.isArray(state.prompts)) {
    return "";
  }
  const distance = distanceFlown(state, lockedCount);
  const reachedStop = describeDistance(distance).reachedStop;
  const flownText = distanceText(distance);
  let journeyText = `The ship has flown ${flownText} and reached ${reachedStop.title}.`;
  if (distance > ROUTE_END) {
    journeyText = `The ship has flown ${flownText}. That's ${distanceText(distance - ROUTE_END)} past ${reachedStop.title}, beyond the edge of the system.`;
  }
  return `<p class="dn-journey-line">${escapeHtml(journeyText)}</p>`;
}

// ---------------------------------------------------------------------------
// Days (the browser's copy of api/_lib/daily.js)
// ---------------------------------------------------------------------------

// "YYYY-MM-DD": the date of the most recent 17:00 UTC reset at `time`
// (milliseconds). Pure: the caller passes the time. Must agree with the
// server's copy (tested).
export function dayOf(time) {
  const shifted = new Date(Math.floor(Number(time)) - RESET_HOUR_UTC * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

// { start: milliseconds, end: milliseconds } for a day "YYYY-MM-DD": start is
// 17:00 UTC on that date, end 24 hours later. Throws a RangeError for text
// that is not a date.
export function dayWindow(day) {
  const dayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day));
  if (dayMatch === null) {
    throw new RangeError("A day is written YYYY-MM-DD.");
  }
  const year = Number(dayMatch[1]);
  const month = Number(dayMatch[2]);
  const date = Number(dayMatch[3]);
  const start = Date.UTC(year, month - 1, date, RESET_HOUR_UTC);
  const check = new Date(start);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    throw new RangeError("That day does not exist.");
  }
  return { start, end: start + DAY_MILLISECONDS };
}

// ---------------------------------------------------------------------------
// Browser only: the names and the offline data
// ---------------------------------------------------------------------------

// The curated tables, loaded once for the page (the info base's saved copy,
// else a fresh download). Holds the pending promise; cleared on failure so
// the next call tries again.
let curatedTablesPromise = null;

// Browser only: the info base's curated tables ({ characters, bosses, ... }).
function loadCuratedTables() {
  if (curatedTablesPromise === null) {
    curatedTablesPromise = import("../infobase.js")
      .then((infobaseModule) => {
        return infobaseModule.infobaseTables();
      })
      .catch((error) => {
        curatedTablesPromise = null;
        throw error;
      });
  }
  return curatedTablesPromise;
}

// The gear rows already worked out, per table ("weapons", "armor"),
// with { names: true } when they are names-only rows from the API.
const gearPromises = new Map();

// Browser only: the rows of one gear table. With isNamesEnough, a table that
// was never saved is made of names from /api/infobase?table=...&names=1
// ({ name } rows, enough for a dropdown). Resolves to rows, or [] when
// neither works (offline and never saved).
function loadGearRows(table, isNamesEnough) {
  const cacheKey = `${table}|${isNamesEnough}`;
  if (!gearPromises.has(cacheKey)) {
    const loading = import("../infobase.js")
      .then((infobaseModule) => {
        return infobaseModule.infobaseGearRows(table);
      })
      .catch(() => {
        return null;
      })
      .then(async (savedRows) => {
        if (Array.isArray(savedRows) && savedRows.length) {
          return savedRows;
        }
        if (!isNamesEnough) {
          return [];
        }
        const apiModule = await import("../api.js");
        const reply = await apiModule.call("GET", `/api/infobase?table=${table}&names=1`);
        if (reply === null || reply === undefined || !Array.isArray(reply.names)) {
          return [];
        }
        return reply.names.map((name) => {
          return { name };
        });
      })
      .catch(() => {
        gearPromises.delete(cacheKey);
        return [];
      });
    gearPromises.set(cacheKey, loading);
  }
  return gearPromises.get(cacheKey);
}

// The data object built for the dropdowns, per set of gear it holds, kept
// for the page's life so the kind lists are built once.
const dropdownData = new Map();

// Browser only: the data for building a set offline (Unlimited's
// localContext): the bundle's curated tables from IndexedDB (or a fresh
// download), plus the saved gear tables, or [] for a gear table that was
// never saved. Rejects when the curated tables cannot be had.
export async function loadLocalData() {
  const tables = await loadCuratedTables();
  const weapons = await loadGearRows("weapons", false);
  const armor = await loadGearRows("armor", false);
  return { ...tables, weapons, armor };
}

// Browser only: the suggestion list for a kind (suggestionEntries), loaded
// once and kept for the page's life. Weapon and armour names come from the
// saved gear, else /api/infobase?table=...&names=1.
export async function loadKindEntries(kind) {
  if (KINDS[kind] === undefined) {
    return [];
  }
  const tables = await loadCuratedTables();
  let weapons = [];
  let armor = [];
  if (kind === "weapon" || kind === "any") {
    weapons = await loadGearRows("weapons", true);
  }
  if (kind === "armour" || kind === "any") {
    armor = await loadGearRows("armor", true);
  }
  const dataKey = `${weapons.length}|${armor.length}`;
  let data = dropdownData.get(dataKey);
  if (data === undefined) {
    data = { ...tables, weapons, armor };
    dropdownData.set(dataKey, data);
  }
  return suggestionEntries(kind, data);
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

// The error for a context the rules cannot read.
function damagedError() {
  return new Error("Something's wrong with this Destinillion set.");
}

// Whether a value is a whole number from 0 up.
function isCount(value) {
  return Number.isInteger(value) && value >= 0;
}

// Whether a value is a short id (an answer id).
function isId(value) {
  return typeof value === "string" && /^[0-9a-z]{1,16}$/.test(value);
}

// Checks one stored prompt ({ t, p, k, n, a }) and returns it, or throws.
function checkedPrompt(storedPrompt) {
  if (storedPrompt === null || typeof storedPrompt !== "object" || Array.isArray(storedPrompt)) {
    throw damagedError();
  }
  const templateId = storedPrompt.t;
  const text = storedPrompt.p;
  const kind = storedPrompt.k;
  const playerCount = storedPrompt.n;
  const storedAnswers = storedPrompt.a;
  if (typeof templateId !== "string" || templateId === "" || templateId.length > 40) {
    throw damagedError();
  }
  if (typeof text !== "string" || text === "" || text.length > MAX_BONUS_PROMPT_LENGTH) {
    throw damagedError();
  }
  if (typeof kind !== "string" || KINDS[kind] === undefined || !isCount(playerCount)) {
    throw damagedError();
  }
  if (!Array.isArray(storedAnswers) || storedAnswers.length < 1 || storedAnswers.length > ANSWER_BUDGET) {
    throw damagedError();
  }
  for (const storedAnswer of storedAnswers) {
    if (!Array.isArray(storedAnswer) || storedAnswer.length < 3) {
      throw damagedError();
    }
    const answer = readAnswer(storedAnswer);
    const isWellFormed = isId(answer.id) && isCount(answer.shareBasisPoints) && answer.shareBasisPoints <= 10000 && isCount(answer.count);
    if (!isWellFormed || !answer.aliasIds.every(isId)) {
      throw damagedError();
    }
  }
  return storedPrompt;
}

// Checks the stored bonus ({ i, p, k, a, r, u?, c?, x? }) and returns it, or
// throws.
function checkedBonus(storedBonus) {
  if (storedBonus === null || typeof storedBonus !== "object" || Array.isArray(storedBonus)) {
    throw damagedError();
  }
  const bonus = readBonus(storedBonus);
  if (typeof bonus.text !== "string" || bonus.text === "" || bonus.text.length > MAX_BONUS_PROMPT_LENGTH) {
    throw damagedError();
  }
  if (typeof bonus.kind !== "string" || KINDS[bonus.kind] === undefined || typeof bonus.rightAnswer !== "string") {
    throw damagedError();
  }
  if (!Array.isArray(bonus.acceptedIds) || bonus.acceptedIds.length < 1 || !bonus.acceptedIds.every(isId)) {
    throw damagedError();
  }
  return storedBonus;
}

// Whether an action has the shape of a move rules version 1 allowed in this
// state: { a: name } and { lock: true } while a prompt is open (any number
// of sends up to MAX_SENDS), { next: true } while one is closed and more are
// to come. Nothing else, no extra keys.
function isVersionOneAction(state, action) {
  if (action === null || typeof action !== "object" || Array.isArray(action)) {
    return false;
  }
  const keys = Object.keys(action);
  if (keys.length !== 1 || state.results.length >= state.total) {
    return false;
  }
  if (keys[0] === "a") {
    const sentName = action.a;
    return state.open && typeof sentName === "string" && sentName.length <= MAX_ANSWER_LENGTH && state.sends < MAX_SENDS;
  }
  if (keys[0] === "lock") {
    return state.open && action.lock === true;
  }
  if (keys[0] === "next") {
    return !state.open && action.next === true;
  }
  return false;
}

// The rules both games share (setup, actions, scoring). turnOutcome reads
// the answers from the context when they are there; with the Daily client
// context (no answers) it gives base 0 and the browser shows the server's
// breakdown instead.
const sharedRules = {
  rulesVersion: RULES_VERSION,
  // Gives a context as the server sends it to the page: the bonus question's
  // picture flag "u" is always just "1" (older stored contexts kept an
  // address there), because the page fetches that picture by the question's
  // id. It never uses `convert`: there is no reference to turn. Returns a new
  // context, never changes the one passed in; a damaged one comes back as is.
  mapPictures(context, convert) {
    if (context === null || typeof context !== "object" || context.b === null || typeof context.b !== "object") {
      return context;
    }
    if (typeof context.b.u !== "string" || context.b.u === "") {
      return context;
    }
    return { ...context, b: { ...context.b, u: "1" } };
  },
  // A start must say which rules version its page plays
  // (api/game/start.js). Pages from before version 2, which the service
  // worker can keep serving until the player reloads, sent none; the server
  // could not replay their moves, so their starts are refused.
  needsClientRulesVersion: true,
  turnTargetMilliseconds: 0,
  minTurnMilliseconds: 600,
  turnName: "prompt",
  // The score is the distance flown: every turn's progress factor and the
  // length multiplier are 1000 (js/engine/rules.js scoreGame), and with no
  // turn target and no undo the speed, pace and undo factors are 1000 too.
  flatScoring: true,
  // What the score pages call the score.
  scoreLabel: "Distance",
  scoreNoun: "distance",
  // The unit shown after every distance (display only: the stored numbers
  // and the scores are the same as before).
  scoreUnit: DISTANCE_UNIT,

  // The state: every prompt's result so far and whether a prompt is open.
  // The first prompt is open from the start. The context is the full one
  // ({ v, m, d?, q, b? }) or the Daily client context ({ v, m, d, n }).
  setup(seed, context) {
    if (context === null || typeof context !== "object") {
      throw damagedError();
    }
    const parts = readContext(context);
    if (parts.version !== CONTEXT_VERSION) {
      throw damagedError();
    }
    let prompts = null;
    let bonus = null;
    let total = 0;
    if (parts.storedPrompts !== null) {
      if (parts.storedPrompts.length !== PROMPT_COUNT) {
        throw damagedError();
      }
      prompts = parts.storedPrompts.map(checkedPrompt);
      total = prompts.length;
      if (parts.storedBonus !== null) {
        bonus = checkedBonus(parts.storedBonus);
        total += 1;
      }
    } else {
      if (parts.promptTotal !== PROMPT_COUNT && parts.promptTotal !== PROMPT_COUNT + 1) {
        throw damagedError();
      }
      total = parts.promptTotal;
    }
    return { prompts, bonus, total, results: [], pending: null, sends: 0, open: true };
  },
  turnCount(state) {
    return state.total;
  },
  currentTurn(state) {
    return state.results.length;
  },

  // Rules version 2: { a: name } while a prompt is open, up to MAX_SENDS
  // sends (the fitting one included), never after a send that fits (with
  // the full context: the first fitting answer is final), and only one on
  // the bonus prompt; { lock: true } while a prompt is open; { next: true }
  // while one is closed and more are to come. Nothing else, no extra keys.
  validAction(state, action) {
    if (!isVersionOneAction(state, action)) {
      return false;
    }
    if (typeof action.a === "string") {
      if (isBonusOpen(state)) {
        return state.sends === 0;
      }
      return !isPendingFitting(state);
    }
    return true;
  },

  // Replays only (js/engine/rules.js trace, unless it is told to be
  // strict): the moves rules version 1 allowed, so a replay saved before
  // version 2 (where a later send could replace a fitting one, and the
  // bonus took several) still plays back. The server's checks are always
  // strict.
  legacyValidAction(state, action) {
    return isVersionOneAction(state, action);
  },

  // A send replaces the last one; a lock closes the prompt with it (and
  // keeps how many sends it took); next opens the following prompt.
  apply(state, action) {
    const sentName = action.a;
    if (typeof sentName === "string") {
      let pending = sentName;
      if (pending === "") {
        pending = null;
      }
      return { ...state, pending, sends: state.sends + 1 };
    }
    if (action.lock === true) {
      const result = { answer: state.pending, tries: state.sends };
      return { ...state, results: [...state.results, result], pending: null, sends: 0, open: false };
    }
    return { ...state, open: true };
  },

  // Rarity prompt: the matched answer's distance, rarityOf(share, n).base,
  // else 0. Bonus: BONUS_BASE when the answer's id is accepted, else 0.
  // Without the answers (the Daily client context) every turn is 0 here.
  turnOutcome(state, turnIndex) {
    if (!Array.isArray(state.prompts) || turnIndex >= state.results.length) {
      return { base: 0 };
    }
    const answer = state.results[turnIndex].answer;
    if (turnIndex < state.prompts.length) {
      const prompt = readPrompt(state.prompts[turnIndex]);
      const matched = matchingAnswer(prompt, answer);
      if (matched === null) {
        return { base: 0 };
      }
      return { base: rarityOf(matched.shareBasisPoints, prompt.playerCount).base };
    }
    if (state.bonus === null || typeof answer !== "string" || answer === "") {
      return { base: 0 };
    }
    if (readBonus(state.bonus).acceptedIds.includes(answerId(answer))) {
      return { base: BONUS_BASE };
    }
    return { base: 0 };
  },
  isOver(state) {
    return state.results.length >= state.total;
  },
  canUndo() {
    return false;
  },
  // The clock runs only while a prompt is open: the flight between a lock
  // and the next { next } is free time, so it never eats the next prompt's
  // seconds (the turn endpoint starts that clock only at the hand-out).
  isTurnOpen(state) {
    return state.open && state.results.length < state.total;
  },
  describeAction(action) {
    if (action !== null && typeof action === "object") {
      const sentName = action.a;
      if (typeof sentName === "string") {
        if (sentName === "") {
          return "sent nothing";
        }
        return `sent "${sentName}"`;
      }
      if (action.lock === true) {
        return "locked in";
      }
      if (action.next === true) {
        return "went to the next prompt";
      }
    }
    return "";
  },
  // Draws a replay frame into an element.
  render(element, state, info) {
    element.innerHTML = boardHtml(state, info);
  },
};

// The data, questions and helpers a server hook needs, from
// api/_lib/destinillion.js (server only).
async function serverLibrary() {
  return import("../../api/_lib/destinillion.js");
}

// Server only: the 503 error for "no set can be built from the data".
async function noSetError() {
  const { HttpError } = await import("../../api/_lib/http.js");
  return new HttpError(503, "no_set", "There aren't enough info base entries to build a Destinillion set right now.");
}

// Server only: a practice or Unlimited set for a seed: random templates,
// shares from the data guess alone. These contexts reach the browser whole
// (a pasted-seed start, GET /api/game/context for any seed, and a set the
// server picked for an Unlimited run once that run is over), so they carry no
// counts: the players' answers for a template are kept over all days, and a
// template comes back in later Daily sets, so live counts here would hand
// out the rarity table of a future Daily prompt. Nor do they depend on
// today's Daily set: leaving its templates out would let anyone work out
// which seven they are, from the templates that never turn up. Built from
// public data alone, a practice set tells nobody anything about the Daily.
async function practiceContext(seed, gameId) {
  const library = await serverLibrary();
  const data = await library.destinillionRows();
  const questions = await library.eligibleQuestions(data);
  const context = buildContext(data, seed, gameId, { mode: "u", questions });
  if (context === null) {
    throw await noSetError();
  }
  return context;
}

// Whether an action may come after a prompt's time is up: only { lock }
// (locking in an answer sent in time still counts; a late answer does not).
function isLateLock(action) {
  return action !== null && typeof action === "object" && action.lock === true;
}

// The Daily game: one shared set a day, ranked, prompts one at a time.
const destinillion = {
  ...sharedRules,
  id: "destinillion",
  code: "DN",
  title: "Destinillion",
  blurb: "Name anything that fits. The rarer your answer, the further your ship flies.",
  art: "/images/games/destinillion.webp",
  variants: ["destinillion", "destinillion-unlimited"],
  variantLegend: "Mode",
  variantLabel: "Daily",
  maxTurnMilliseconds: PROMPT_SECONDS * 1000,
  daily: true,
  serverTurns: true,
  party: false,
  boards: ["daily", "best", "total"],

  // A late { lock } is allowed (an answer sent in time still counts); a late
  // answer is not.
  lateActionAllowed: isLateLock,

  // Server only: the context for a pasted DN seed. Today's or a future day's
  // daily seed is refused (403 daily_locked, thrown by pastDailyContext); a
  // past day's daily seed gives that day's stored set; any other seed gives a
  // practice set (mode "u") built like Unlimited's.
  async serverContext(seed) {
    const library = await serverLibrary();
    const past = await library.pastDailyContext(destinillion, seed);
    if (past !== null && past !== undefined) {
      return past;
    }
    return practiceContext(seed, destinillion.id);
  },

  // Server only: the day's set, for dailyRun in api/_lib/destinillion.js.
  // options: { seed, recentSets, randomSourceFor }: randomSourceFor is the
  // day's secret random stream (dailyRandomSources in
  // api/_lib/destinillion.js), passed on to buildContext; the server always
  // gives it. Returns the full context (mode "d"), with counts blended in, or
  // null when no set can be built.
  async buildDaily(day, options) {
    let settings = options;
    if (settings === null || settings === undefined) {
      settings = {};
    }
    const library = await serverLibrary();
    const data = await library.destinillionRows();
    const questions = await library.eligibleQuestions(data);
    const context = buildContext(data, settings.seed, destinillion.id, {
      mode: "d",
      day,
      recentSets: settings.recentSets,
      questions,
      randomSourceFor: settings.randomSourceFor,
    });
    if (context === null) {
      return null;
    }
    return withCounts(context, await library.readCounts(templateIdsOf(context)));
  },

  // What start.js replies with in place of the stored context: always the
  // redacted one, so every DN game (the day's set, a past day's, a practice
  // set) gets its prompts from the turn endpoint.
  clientContext(context) {
    return redactContext(context);
  },

  // The day a stored context belongs to, or null (see contextDay).
  contextDay(context) {
    return contextDay(context);
  },

  // Server only, called by finish.js after a ranked (not custom) finish is
  // stored: counts the run's answers through recordGame in
  // api/_lib/destinillion.js. Only daily contexts count. info: { gameId,
  // seed, context, state, request }. Errors are caught and logged by the
  // caller.
  async afterFinish(info) {
    if (info === null || info === undefined || contextDay(info.context) === null) {
      return;
    }
    const library = await serverLibrary();
    const recorded = recordedAnswers(info.context, info.state);
    await library.recordGame({ gameId: info.gameId, prompts: recorded.prompts, answers: recorded.answers, request: info.request });
  },
};

// The seconds a prompt stored in an online Unlimited context (its t key,
// see the top of this file) as milliseconds: PROMPT_SECONDS when it is
// missing or not one of TURN_SECONDS_CHOICES. null for any other context
// (a pasted seed's, party, offline, the Daily's), which the server does
// not time, and for a run with no limit.
export function chosenTurnMilliseconds(context) {
  if (issuedSeedOf(context) === null) {
    return null;
  }
  const chosenSeconds = context.t;
  if (chosenSeconds === NO_LIMIT_SECONDS) {
    return null;
  }
  if (TURN_SECONDS_CHOICES.includes(chosenSeconds) || RETIRED_SECONDS_CHOICES.includes(chosenSeconds)) {
    return chosenSeconds * 1000;
  }
  return PROMPT_SECONDS * 1000;
}

// Unlimited: random sets, never ranked, unlimited to play. It has no fixed
// maxTurnMilliseconds: the player chooses 25 or 60 seconds a prompt, or no limit
// (TURN_SECONDS_CHOICES; WCAG 2.2.1, Timing Adjustable).
//   - Online, with no pasted seed: the server picks the set (issuedContext)
//     and hands its prompts out one at a time through the turn endpoint, like
//     the Daily set, and holds the run to the chosen time
//     (turnMillisecondsOf; a late lock is taken only as the turn's one move,
//     as in the Daily). Once finished, the run's answers count toward the
//     percentages, with the same weight as a Daily run's, when every turn
//     was timed by the server and every answer came within
//     countedTurnMilliseconds (finish.js, afterPracticeFinish); each game
//     counts once and there is no daily cap per address (migration 011).
//   - Party, offline and pasted-seed runs hold the whole context in the
//     browser, are timed by the browser alone and never count.
export const destinillionUnlimited = {
  ...sharedRules,
  id: "destinillion-unlimited",
  code: UNLIMITED_CODE,
  title: "Destinillion: Unlimited",
  variantOf: "destinillion",
  variantLabel: "Unlimited",
  unranked: true,
  serverTurns: true,
  countedTurnMilliseconds: PROMPT_SECONDS * 1000,
  turnSecondsChoices: TURN_SECONDS_CHOICES,
  retiredTurnSecondsChoices: RETIRED_SECONDS_CHOICES,
  lateActionAllowed: isLateLock,

  // Server only: the turn limit of a run, from its stored context, for a
  // game without a fixed maxTurnMilliseconds (api/_lib/turn-checkpoint.js
  // timedDefinition): the chosen seconds of a set the server picked, null
  // for any other run.
  turnMillisecondsOf(context) {
    return chosenTurnMilliseconds(context);
  },

  // Server only: a random set for this seed, from the data guess alone
  // (see practiceContext). For a pasted seed, a party (GET /api/game/context)
  // and replays.
  async serverContext(seed) {
    return practiceContext(seed, destinillionUnlimited.id);
  },

  // Server only, for start.js when no seed was pasted: a set the server picks
  // for this run. It is built from a second random seed, kept in the stored
  // context (key s) and never sent before the run is over, so the ticket's
  // seed in the start reply cannot rebuild the set: the prompts can only be
  // had one at a time from the turn endpoint. That stored seed is also what
  // marks the run as one that may count (issuedSeedOf). options: { seconds }
  // the seconds a prompt the player chose, already checked by start.js
  // against turnSecondsChoices (PROMPT_SECONDS when missing), kept as t.
  async issuedContext(options) {
    let seconds = PROMPT_SECONDS;
    if (options !== null && options !== undefined && (TURN_SECONDS_CHOICES.includes(options.seconds) || RETIRED_SECONDS_CHOICES.includes(options.seconds))) {
      seconds = options.seconds;
    }
    const setSeed = newSeed(UNLIMITED_CODE);
    const context = await practiceContext(setSeed, destinillionUnlimited.id);
    return { ...context, s: setSeed.text, t: seconds };
  },

  // What start.js sends the browser: a set the server picked for this run is
  // redacted like the Daily set's (its prompts come from the turn endpoint);
  // a pasted seed's set is sent whole, as before.
  clientContext(context) {
    if (issuedSeedOf(context) !== null) {
      return redactContext(context);
    }
    return context;
  },

  // Server only, for finish.js: the seed a set the server picked was built
  // from (shown to the player once the run is over), or null.
  issuedSeed(context) {
    return issuedSeedOf(context);
  },

  // Server only, called by finish.js after a finished run of a set the server
  // picked, once every turn was timed by the server and every answer came in
  // time: counts the run's answers through recordPracticeGame in
  // api/_lib/destinillion.js, into the same counts as the Daily set's (once per
  // game, no daily cap per address). info: { gameId, context, state,
  // request }. Returns the status ("ok" when counted), or null when it could
  // not be counted. Errors are caught by the caller.
  async afterPracticeFinish(info) {
    if (info === null || info === undefined || issuedSeedOf(info.context) === null) {
      return "not_issued";
    }
    const library = await serverLibrary();
    const recorded = recordedAnswers(info.context, info.state);
    return library.recordPracticeGame({ gameId: info.gameId, prompts: recorded.prompts, answers: recorded.answers, request: info.request });
  },

  // Browser only: the same from loadLocalData(), shares from the data guess.
  async localContext(seed) {
    let data;
    try {
      data = await loadLocalData();
    } catch {
      throw new Error("Unlimited needs the info base lists. Open the info base once while you're online and it'll work offline too.");
    }
    const context = buildContext(data, seed, destinillionUnlimited.id, { mode: "u", exclude: [], questions: [] });
    if (context === null) {
      throw new Error("There aren't enough saved info base entries to build a set offline.");
    }
    return context;
  },
};

export default destinillion;
