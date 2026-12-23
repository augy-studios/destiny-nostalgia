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

// Storms bring rarer fish. In rain, and more so in a thunderstorm, this
// much moves out of Uncommon into Rare and above (out of 10000, on top of
// Perfect and Focused Fishing). Each row adds up to 0, so the odds still
// add up to 10000. Clear weather has no row: its odds stay exactly as they
// were before there was weather. In numbers, for a normal catch with no
// focus: Rare or better is 45% when clear, 48% in rain and 51.5% in a
// storm; Exotic is 0.5%, 0.7% and 1.3%.
export const WEATHER_SHIFT = {
  rain: { uncommon: -300, rare: 200, legendary: 80, exotic: 20 },
  storm: { uncommon: -650, rare: 350, legendary: 220, exotic: 80 },
};

// A pond with increased activity (activity.js) also brings rarer fish: this
// moves out of Uncommon the same way, on top of everything above. For a
// normal catch in clear weather with no focus, Rare or better goes from 45%
// to 50% and Exotic from 0.5% to 1.1%.
export const ACTIVITY_SHIFT = { uncommon: -500, rare: 250, legendary: 190, exotic: 60 };

// While a pouka is close to the players at the Pouka Pond (pouka-visits.js), rarer fish
// turn up more often, as much as they do in a thunderstorm, which that pond never gets.
export const POUKA_SHIFT = WEATHER_SHIFT.storm;

// The more people fish at a pond, the rarer the fish: for each one besides the player,
// this moves out of Uncommon the same way, on top of everything above, up to a crowd of
// CROWD_MOST. Four at a pond bring about as much as a thunderstorm does, so a storm with a
// crowd is worth two. For a normal catch in clear weather with no focus, Exotic goes from
// 0.5% alone to 0.8% for two, 1.3% for four and 1.8% for six or more.
export const CROWD_SHIFT = { uncommon: -200, rare: 105, legendary: 70, exotic: 25 };
export const CROWD_MOST = 6;

// At a pond with increased activity the wait for a bite is this share of the usual one (2.4 to
// 8.4 seconds instead of 4 to 14), so more fish come out in the same time.
export const ACTIVITY_BITE_SCALE = 0.6;

const ODDS_TOTAL = 10000;

// How many people besides the player count towards rarer fish, from everybody at the
// pond with the player included. Anything that isn't a number counts as fishing alone.
export function crowdSteps(guardianCount) {
  if (!Number.isInteger(guardianCount)) {
    return 0;
  }
  return Math.max(0, Math.min(CROWD_MOST, guardianCount) - 1);
}

// The four rarity chances (out of 10000, adding up to 10000) for a catch that
// is Perfect or normal at a Focused Fishing tier, in some weather ("clear",
// "rain" or "storm"; anything else counts as clear). isActive is true at a
// pond with increased activity, isPoukaClose while a pouka is visiting, and
// guardianCount how many people fish at the pond, the player included.
export function rarityOdds({ isPerfect, focusTier, weather, isActive, isPoukaClose, guardianCount }) {
  let base = RARITY_ODDS.normal;
  if (isPerfect) {
    base = RARITY_ODDS.perfect;
  }
  let tier = 0;
  if (Number.isFinite(focusTier)) {
    tier = Math.max(0, Math.min(5, Math.floor(focusTier)));
  }
  let shift = { uncommon: 0, rare: 0, legendary: 0, exotic: 0 };
  if (weather === "rain" || weather === "storm") {
    shift = WEATHER_SHIFT[weather];
  }
  let activity = { uncommon: 0, rare: 0, legendary: 0, exotic: 0 };
  if (isActive === true) {
    activity = ACTIVITY_SHIFT;
  }
  let pouka = { uncommon: 0, rare: 0, legendary: 0, exotic: 0 };
  if (isPoukaClose === true) {
    pouka = POUKA_SHIFT;
  }
  const crowd = crowdSteps(guardianCount);
  return {
    uncommon: base.uncommon + FOCUS_TIER_SHIFT.uncommon * tier + shift.uncommon + activity.uncommon + pouka.uncommon + CROWD_SHIFT.uncommon * crowd,
    rare: base.rare + shift.rare + activity.rare + pouka.rare + CROWD_SHIFT.rare * crowd,
    legendary: base.legendary + FOCUS_TIER_SHIFT.legendary * tier + shift.legendary + activity.legendary + pouka.legendary + CROWD_SHIFT.legendary * crowd,
    exotic: base.exotic + FOCUS_TIER_SHIFT.exotic * tier + shift.exotic + activity.exotic + pouka.exotic + CROWD_SHIFT.exotic * crowd,
  };
}

// The weather a catch was made in, cleaned: "rain", "storm" or "clear".
export function cleanCatchWeather(weather) {
  if (weather === "rain" || weather === "storm") {
    return weather;
  }
  return "clear";
}

// Picks a rarity id with one integer draw over 10000.
export function rollRarity(random, { isPerfect, focusTier, weather, isActive, isPoukaClose, guardianCount }) {
  const odds = rarityOdds({ isPerfect, focusTier, weather, isActive, isPoukaClose, guardianCount });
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

// How often one of our own fish bites beside the others of ours, by its
// catchDifficulty (1 to 4).
const OWN_FISH_WEIGHTS = [0, 5, 4, 3, 2];

// How likely each of these fish is to bite, as weights in the same order. The
// fish from Destiny 2 all bite equally often. Ours together never bite more
// often than they do, however many there are, and the ones that are harder to
// catch in real life bite less often than the rest of ours.
export function biteWeights(choices) {
  let gameCount = 0;
  let ownCount = 0;
  let ownTotal = 0;
  for (const fish of choices) {
    if (fish.isFromGame) {
      gameCount += 1;
    } else {
      ownCount += 1;
      ownTotal += OWN_FISH_WEIGHTS[fish.catchDifficulty];
    }
  }
  let ownShare = ownCount;
  if (gameCount > 0) {
    ownShare = Math.min(gameCount, ownCount);
  }
  return choices.map((fish) => {
    if (fish.isFromGame) {
      return 1;
    }
    return (ownShare * OWN_FISH_WEIGHTS[fish.catchDifficulty]) / ownTotal;
  });
}

// Picks one fish id from the fish of that rarity found in that pond, by
// biteWeights(). Returns null when there is no such fish.
export function rollFish(random, pondId, rarityId) {
  const choices = fishForPondAndRarity(pondId, rarityId);
  if (choices.length === 0) {
    return null;
  }
  const weights = biteWeights(choices);
  let total = 0;
  for (const weight of weights) {
    total += weight;
  }
  const draw = random() * total;
  let running = 0;
  for (let index = 0; index < choices.length; index += 1) {
    running += weights[index];
    if (draw < running) {
      return choices[index].id;
    }
  }
  return choices[choices.length - 1].id;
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
// Shorter at a pond with increased activity (isActive true).
export function rollBiteDelay(random, isActive) {
  const minimum = TIMINGS.biteDelayMinimumMilliseconds;
  const maximum = TIMINGS.biteDelayMaximumMilliseconds;
  const delay = minimum + Math.floor(random() * (maximum - minimum + 1));
  if (isActive === true) {
    return Math.round(delay * ACTIVITY_BITE_SCALE);
  }
  return delay;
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

// Rolls a whole catch: rarity, then fish, then weight. weather ("clear",
// "rain" or "storm", clear when left out) is what the sky was doing when
// the fish was hooked, isActive whether the pond had increased activity,
// isPoukaClose whether a pouka was visiting, and guardianCount how many people were
// fishing there.
export function rollCatch(random, { pondId, isPerfect, focusTier, weather, isActive, isPoukaClose, guardianCount }) {
  const catchWeather = cleanCatchWeather(weather);
  const rarity = rollRarity(random, { isPerfect, focusTier, weather: catchWeather, isActive, isPoukaClose, guardianCount });
  const fishId = rollFish(random, pondId, rarity);
  const weightKilograms = rollWeight(random, isPerfect);
  return {
    fishId,
    pondId,
    rarity,
    weightKilograms,
    isLarge: isLargeWeight(weightKilograms),
    isPerfect: Boolean(isPerfect),
    weather: catchWeather,
  };
}
