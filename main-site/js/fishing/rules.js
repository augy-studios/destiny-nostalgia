// Fishing rules: the timings, the odds and the dice rolls. Everything here is
// pure: give it a random function (0 <= x < 1) and it gives the same answers
// every time, so the tests can check it and a later party layer can share it.

import { fishForPondAndRarity, RARITIES } from "./fish-data.js";

export const TIMINGS = {
  chargeMilliseconds: 600,
  castSettleMilliseconds: 1000,
  biteDelayMinimumMilliseconds: 4000,
  biteDelayMaximumMilliseconds: 14000,
  perfectWindowMilliseconds: 450,
  normalWindowMilliseconds: 1200,
  landingMilliseconds: 800,
  autoPickupMilliseconds: 5000,
};

export const WEIGHT = { minimumKilograms: 1, maximumKilograms: 25, largeKilograms: 18 };

// Chances out of 10000 for each rarity, before Focused Fishing.
export const RARITY_ODDS = {
  normal: { uncommon: 5500, rare: 3700, legendary: 750, exotic: 50 },
  perfect: { uncommon: 3500, rare: 4500, legendary: 1700, exotic: 300 },
};

// Each Focused Fishing tier (0 to 5) moves this much out of Uncommon.
export const FOCUS_TIER_SHIFT = { uncommon: -130, legendary: 100, exotic: 30 };

const ODDS_TOTAL = 10000;

// The four rarity chances (out of 10000, adding up to 10000) for a catch that
// is Perfect or normal at a Focused Fishing tier.
export function rarityOdds({ isPerfect, focusTier }) {
  let base = RARITY_ODDS.normal;
  if (isPerfect) {
    base = RARITY_ODDS.perfect;
  }
  let tier = 0;
  if (Number.isFinite(focusTier)) {
    tier = Math.max(0, Math.min(5, Math.floor(focusTier)));
  }
  return {
    uncommon: base.uncommon + FOCUS_TIER_SHIFT.uncommon * tier,
    rare: base.rare,
    legendary: base.legendary + FOCUS_TIER_SHIFT.legendary * tier,
    exotic: base.exotic + FOCUS_TIER_SHIFT.exotic * tier,
  };
}

// Picks a rarity id with one integer draw over 10000.
export function rollRarity(random, { isPerfect, focusTier }) {
  const odds = rarityOdds({ isPerfect, focusTier });
  const draw = Math.floor(random() * ODDS_TOTAL);
  let running = 0;
  for (const rarity of RARITIES) {
    running += odds[rarity.id];
    if (draw < running) {
      return rarity.id;
    }
  }
  return RARITIES[RARITIES.length - 1].id;
}

// Picks one fish id, evenly, from the fish of that rarity found in that pond.
// Returns null when there is no such fish.
export function rollFish(random, pondId, rarityId) {
  const choices = fishForPondAndRarity(pondId, rarityId);
  if (choices.length === 0) {
    return null;
  }
  const index = Math.min(choices.length - 1, Math.floor(random() * choices.length));
  return choices[index].id;
}

// A weight in kilograms with one decimal, 1.0 to 25.0. Perfect Catches lean
// heavier (a straight spread); normal catches lean lighter (squared).
export function rollWeight(random, isPerfect) {
  let exponent = 2;
  if (isPerfect) {
    exponent = 1;
  }
  const span = WEIGHT.maximumKilograms - WEIGHT.minimumKilograms;
  const raw = WEIGHT.minimumKilograms + span * Math.pow(random(), exponent);
  const rounded = Math.round(raw * 10) / 10;
  return Math.max(WEIGHT.minimumKilograms, Math.min(WEIGHT.maximumKilograms, rounded));
}

// True for a fish of 18 kg or more.
export function isLargeWeight(weightKilograms) {
  return weightKilograms >= WEIGHT.largeKilograms;
}

// How long the bobber waits before a bite, a whole number of milliseconds.
export function rollBiteDelay(random) {
  const minimum = TIMINGS.biteDelayMinimumMilliseconds;
  const maximum = TIMINGS.biteDelayMaximumMilliseconds;
  return minimum + Math.floor(random() * (maximum - minimum + 1));
}

// Judges a hook press by how long after the bite it came. The scale is 1 by
// default, or 2 for the "More time to hook" option.
export function judgeHook(elapsedMilliseconds, hookWindowScale) {
  let scale = 1;
  if (hookWindowScale === 2) {
    scale = 2;
  }
  if (elapsedMilliseconds < TIMINGS.perfectWindowMilliseconds * scale) {
    return "perfect";
  }
  if (elapsedMilliseconds < TIMINGS.normalWindowMilliseconds * scale) {
    return "normal";
  }
  return "empty";
}

// Rolls a whole catch: rarity, then fish, then weight.
export function rollCatch(random, { pondId, isPerfect, focusTier }) {
  const rarity = rollRarity(random, { isPerfect, focusTier });
  const fishId = rollFish(random, pondId, rarity);
  const weightKilograms = rollWeight(random, isPerfect);
  return {
    fishId,
    pondId,
    rarity,
    weightKilograms,
    isLarge: isLargeWeight(weightKilograms),
    isPerfect: Boolean(isPerfect),
  };
}
