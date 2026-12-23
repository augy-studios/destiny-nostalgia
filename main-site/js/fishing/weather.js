// Fishing weather: rain, thunderstorms and lightning that come and go by
// themselves while you fish. Destiny never had weather at its ponds, so this
// is our own addition.
//
// Everybody at a pond has the same weather at the same moment, down to each
// strike of lightning. Nothing is sent for it: the weather is worked out from
// the pond's id and the time alone (makePondWeatherPlan), so changing any
// number here changes the weather of everybody who has the new version.
//
// Water, splashes and water sounds adapted from uwuStack by Augy Studios.
// The lightning (how often it strikes, how far apart, how long the flash
// lasts, how long after it the thunder rolls, the gusts of wind) is copied
// from uwuStack's js/weather.js and js/rain.js. What is new here is the
// timeline: uwuStack picks one weather for a whole game, while a pond
// changes by itself, at random, from clear to rain (now and then a storm) and
// back, all day long.
//
// The file has two parts:
//   1. A pure timeline with no DOM and no timers: makePondWeatherPlan(pondId)
//      and weatherAt(plan, milliseconds), thunderBetween(), strikeAt(),
//      windAt() and flashOf(). The same plan always gives the same weather
//      at the same time, so the tests can check it in Node.
//   2. createWeather({ pondId, clock }), the live driver the screen uses: it
//      follows the time while the player is at the pond and the tab is
//      showing, with start / stop / pause / resume, currentState(), and
//      events for phase changes, lightning strikes and thunder.
//
// Debugging: set localStorage "destinycorridors.fishingWeatherDebug" to
//   "rain"   rain starts a few seconds into a visit (never a storm),
//   "storm"  a thunderstorm starts a few seconds into a visit,
//   "fast"   the normal weather, ten times faster,
// and reload the pond. That weather is this browser's own, made up anew for
// each visit. Remove the key to go back to the weather everybody has.

/* ------------------------------------------------------------------ */
/* The numbers                                                          */
/* ------------------------------------------------------------------ */

import { isActivePond } from "./activity.js";
import { hasVexWeather, isIndoorPond, isUndergroundPond } from "./fish-data.js";

// How the weather changes while you fish, in milliseconds.
export const WEATHER_TIMING = {
  // Every stretch of BLOCK_MILLISECONDS starts clear, for 1 to 3 minutes (and
  // so does a debug visit).
  firstClearShortestMilliseconds: 60000,
  firstClearLongestMilliseconds: 180000,
  // After that a clear spell lasts 2 to 6 minutes.
  clearShortestMilliseconds: 120000,
  clearLongestMilliseconds: 360000,
  // A rain spell lasts 1 to 4 minutes (from the first drop until the rain
  // starts to ease off). A rain that turns into a storm lasts at least 2.
  rainShortestMilliseconds: 60000,
  rainLongestMilliseconds: 240000,
  stormRainShortestMilliseconds: 120000,
  // One rain in this many turns into a thunderstorm.
  stormOneIn: 3,
  // The storm starts 25% to 40% of the way into the rain and lasts 40% to
  // 60% of what is left of it (at least stormShortestMilliseconds).
  stormStartsShareLowest: 0.25,
  stormStartsShareHighest: 0.4,
  stormLastsShareLowest: 0.4,
  stormLastsShareHighest: 0.6,
  stormShortestMilliseconds: 50000,
  // How long each change takes. Nothing ever snaps: the sky darkens before
  // the first drop, the rain fades in and out, the storm builds and eases.
  cloudsGatherMilliseconds: 40000,
  rainArrivesMilliseconds: 20000,
  stormBuildsMilliseconds: 15000,
  rainLeavesMilliseconds: 25000,
  cloudsPartMilliseconds: 40000,
};

// A pond with increased activity (activity.js) has rougher weather: shorter
// dry spells, longer rain, and half of it turns into a storm.
export const BUSY_WEATHER_CHANGES = {
  clearShortestMilliseconds: 60000,
  clearLongestMilliseconds: 180000,
  rainShortestMilliseconds: 90000,
  rainLongestMilliseconds: 270000,
  stormOneIn: 2,
};

// A pond's weather is planned in stretches this long, so the weather of any
// moment is found without going through all the weather before it. They start at
// 05:00, 11:00, 17:00 and 23:00 UTC, so the increased activity, which moves on
// at 17:00, is never at a pond for only part of a stretch. A stretch
// starts and ends clear, and its last rain is over at least
// BLOCK_CLEAR_END_MILLISECONDS before the end, so the seam never shows.
export const BLOCK_MILLISECONDS = 6 * 60 * 60 * 1000;
export const BLOCK_START_MILLISECONDS = 5 * 60 * 60 * 1000;
const BLOCK_CLEAR_END_MILLISECONDS = 60000;
// The wind may blow the other way in the next stretch: it turns this slowly,
// during the clear start.
const WIND_TURN_MILLISECONDS = 60000;

// How wet the picture is: 0 dry, RAIN_WETNESS in rain, STORM_WETNESS in a
// storm (uwuStack's numbers: rain is 60% of the drops, a storm all of them).
export const RAIN_WETNESS = 0.6;
export const STORM_WETNESS = 1;

// Lightning and thunder, exactly as uwuStack (js/weather.js). Thunder comes
// at most once a slot, at a time in it the seed picks, in that share of
// slots. A storm's slots are shorter. Plain rain has no lightning, only a
// distant roll of thunder now and then.
const SLOT_MILLISECONDS = { rain: 26000, storm: 12000 };
const SLOT_ODDS_PERCENT = { rain: 55, storm: 80 };
// Nothing in the first few seconds of a slot, and a gap before the next.
const QUIET_MILLISECONDS = 3500;
// How long a strike lights the scene. Its thunder follows it by
// THUNDER_DELAY_MILLISECONDS and up to THUNDER_DELAY_SPREAD_MILLISECONDS
// more the further off it is.
export const FLASH_MILLISECONDS = 650;
const THUNDER_DELAY_MILLISECONDS = 700;
const THUNDER_DELAY_SPREAD_MILLISECONDS = 2800;

// Gusts, as uwuStack: at most one a slot, in that share of slots, lasting
// GUST_MILLISECONDS and up to GUST_SPREAD_MILLISECONDS more, easing up and
// dying away. The wind makes no sound.
const GUST_SLOT_MILLISECONDS = 18000;
const GUST_ODDS_PERCENT = 60;
const GUST_MILLISECONDS = 4000;
const GUST_SPREAD_MILLISECONDS = 4000;
// The camera looks along -z, so a gust blowing along x slants the rain
// across the screen. Each gust turns up to this much either way.
const GUST_TURN_RADIANS = 0.35;

// The wind that always blows, as shares of the strongest: on a clear day,
// what a full sky of clouds adds, what a storm adds on top, and how much it
// comes and goes by itself. A gust takes it GUST_SHARE of the rest of the way
// to full. Its direction swings this far either way of the plan's own.
const BREEZE_STRENGTH = 0.2;
const CLOUD_WIND = 0.2;
const STORM_WIND = 0.35;
const BREEZE_WANDER = 0.1;
const GUST_SHARE = 0.8;
const BREEZE_TURN_RADIANS = 0.6;

// Salts that keep the different random draws of one spell apart.
const RAIN_EVENT_SALT = 0x7468756e;
const STORM_EVENT_SALT = 0x73746f72;
const GUST_SALT = 0x77696e64;
// And the draws that make a pond's plan.
const BLOCK_SALT = 0x626c6f63;
const WIND_SIDE_SALT = 0x73696465;
const WIND_PHASE_SALT = 0x70686173;

// Which weather a catch counts as: a storm once the storm has properly
// arrived, rain once the rain has, otherwise clear.
const CATCH_STORM_WETNESS = 0.8;
const CATCH_RAIN_WETNESS = 0.3;

// How often the live driver looks at the clock: often while it rains (so
// thunder and lightning land on time), less often while the sky is clear.
const TICK_WET_MILLISECONDS = 100;
const TICK_DRY_MILLISECONDS = 500;
// A debug visit's clock never moves on more than this at once: a device that
// slept without hiding the tab must not jump minutes ahead.
const LONGEST_STEP_MILLISECONDS = 1000;
// The time everybody shares does jump (a tab shown again, a device whose clock
// was wrong). After a jump longer than this, the lightning and thunder in
// between are skipped rather than played all at once.
const JUMP_MILLISECONDS = 1500;

export const WEATHER_DEBUG_STORAGE_KEY = "destinycorridors.fishingWeatherDebug";

// The debug timelines (see the file comment). Each one changes only the
// numbers it names; the lightning itself is never sped up.
const DEBUG_TIMING = {
  rain: {
    firstClearShortestMilliseconds: 3000,
    firstClearLongestMilliseconds: 3000,
    clearShortestMilliseconds: 20000,
    clearLongestMilliseconds: 30000,
    rainShortestMilliseconds: 90000,
    rainLongestMilliseconds: 120000,
    stormOneIn: 0,
    cloudsGatherMilliseconds: 4000,
    rainArrivesMilliseconds: 4000,
    rainLeavesMilliseconds: 6000,
    cloudsPartMilliseconds: 6000,
  },
  storm: {
    firstClearShortestMilliseconds: 3000,
    firstClearLongestMilliseconds: 3000,
    clearShortestMilliseconds: 20000,
    clearLongestMilliseconds: 30000,
    rainShortestMilliseconds: 150000,
    rainLongestMilliseconds: 180000,
    stormRainShortestMilliseconds: 150000,
    stormOneIn: 1,
    stormStartsShareLowest: 0.02,
    stormStartsShareHighest: 0.03,
    stormLastsShareLowest: 0.9,
    stormLastsShareHighest: 0.92,
    stormShortestMilliseconds: 20000,
    cloudsGatherMilliseconds: 4000,
    rainArrivesMilliseconds: 3000,
    stormBuildsMilliseconds: 4000,
    rainLeavesMilliseconds: 6000,
    cloudsPartMilliseconds: 6000,
  },
  fast: "scaled",
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

// Two numbers in, one well mixed unsigned 32-bit number out (murmur3's
// finaliser over a golden ratio step). The same as uwuStack's seed.js.
export function mix(first, second) {
  let hash = (first ^ Math.imul(second + 0x9e3779b9, 0x85ebca6b)) | 0;
  hash = hash ^ (hash >>> 16);
  hash = Math.imul(hash, 0x85ebca6b);
  hash = hash ^ (hash >>> 13);
  hash = Math.imul(hash, 0xc2b2ae35);
  hash = hash ^ (hash >>> 16);
  return hash >>> 0;
}

// A repeatable random sequence (0 <= x < 1) from a 32-bit seed, as uwuStack's rain.js.
export function seededSequence(seed) {
  let state = seed >>> 0;
  if (state === 0) {
    state = 1;
  }
  return function nextNumber() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// 0 below `low`, 1 above `high`, and a smooth S-curve between (the same
// curve as THREE.MathUtils.smoothstep and GLSL's smoothstep).
export function smoothStep(value, low, high) {
  if (value <= low) {
    return 0;
  }
  if (value >= high) {
    return 1;
  }
  const share = (value - low) / (high - low);
  return share * share * (3 - 2 * share);
}

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  if (value < low) {
    return low;
  }
  if (value > high) {
    return high;
  }
  return value;
}

// A whole number of milliseconds between `shortest` and `longest`.
function between(random, shortest, longest) {
  return Math.round(shortest + random() * (longest - shortest));
}

// 0 to 1 over `length` milliseconds from `start`, eased in and out.
function rampUp(time, start, length) {
  if (length <= 0) {
    if (time >= start) {
      return 1;
    }
    return 0;
  }
  return smoothStep(time, start, start + length);
}

// The timing to use for a debug mode (or the normal one).
export function weatherTimingFor(debugMode) {
  const timing = { ...WEATHER_TIMING };
  const preset = DEBUG_TIMING[debugMode];
  if (preset === undefined) {
    return timing;
  }
  if (preset === "scaled") {
    for (const key of Object.keys(timing)) {
      if (key.endsWith("Milliseconds")) {
        timing[key] = Math.round(timing[key] / 10);
      }
    }
    return timing;
  }
  return { ...timing, ...preset };
}

// The debug mode saved in this browser ("rain", "storm", "fast"), or null.
export function readWeatherDebug(storage) {
  let store = storage;
  try {
    if (store === undefined && typeof window !== "undefined") {
      store = window.localStorage;
    }
    if (store === undefined || store === null) {
      return null;
    }
    const value = store.getItem(WEATHER_DEBUG_STORAGE_KEY);
    if (value === "rain" || value === "storm" || value === "fast") {
      return value;
    }
  } catch (error) {
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* The plan: a list of clear and rain spells, made as time goes on       */
/* ------------------------------------------------------------------ */

// Makes a weather plan that starts at time 0. random is a function giving
// 0 <= x < 1; timing defaults to WEATHER_TIMING. The plan grows by itself as
// later times are asked for, for as long as anybody likes, or up to endsAt
// when that is given (makePondWeatherPlan's stretches).
//
// A clear spell is { kind: "clear", start, end }. A rain spell is
//   { kind: "rain", start, rainStart, leaveStart, partStart, end, storm, seed }
//   start       the clouds start to gather
//   rainStart   the first drops (the rain fades in from here)
//   leaveStart  the rain starts to ease off
//   partStart   the last drop has fallen; the clouds start to part
//   end         the sky is clear again
//   storm       null, or { start, end }: the stretch of the rain that is a
//               thunderstorm (it builds up from start and eases off by end)
//   seed        a 32-bit number the thunder, lightning and gusts come from
export function makeWeatherPlan(random, timing, endsAt) {
  let settings = timing;
  if (settings === undefined || settings === null) {
    settings = WEATHER_TIMING;
  }
  let planEnd = Infinity;
  if (endsAt !== undefined) {
    planEnd = endsAt;
  }
  let windBase = 0;
  if (random() < 0.5) {
    windBase = Math.PI;
  }
  const firstClear = between(random, settings.firstClearShortestMilliseconds, settings.firstClearLongestMilliseconds);
  return {
    random,
    timing: settings,
    endsAt: planEnd,
    // The way the wind blows, and the way it blew before the plan's start.
    windBase,
    windBefore: windBase,
    // Where the breeze is in its slow wander, and how far into that wander
    // the plan's start is (milliseconds).
    windPhase: random() * Math.PI * 2,
    windOffset: 0,
    spells: [{ kind: "clear", start: 0, end: firstClear }],
  };
}

// Makes the weather plan of a pond, the same for everybody. Its times are
// milliseconds since 1970. It is made of a plan for each BLOCK_MILLISECONDS
// (blockOf), whose random numbers come from the pond's id and which stretch of
// time it is.
export function makePondWeatherPlan(pondId, timing) {
  let settings = timing;
  if (settings === undefined || settings === null) {
    settings = WEATHER_TIMING;
  }
  let pondSeed = 0;
  for (const letter of pondId) {
    pondSeed = mix(pondSeed, letter.charCodeAt(0));
  }
  return { isPond: true, pondId, pondSeed, timing: settings, blocks: new Map() };
}

// Which stretch `time` falls in, and when a stretch starts.
function blockIndexAt(time) {
  return Math.floor((time - BLOCK_START_MILLISECONDS) / BLOCK_MILLISECONDS);
}
function blockStart(index) {
  return index * BLOCK_MILLISECONDS + BLOCK_START_MILLISECONDS;
}

// Which way the wind blows in stretch `index` of a pond's weather, in radians.
function windSideOf(pondSeed, index) {
  if (mix(mix(pondSeed, WIND_SIDE_SALT), index) % 2 === 0) {
    return 0;
  }
  return Math.PI;
}

// The stretch of a pond's weather that `time` falls in: { start, plan }, where
// the plan's own times count from start. Kept while it is near what is asked.
function blockOf(pondPlan, time) {
  const index = blockIndexAt(time);
  const known = pondPlan.blocks.get(index);
  if (known !== undefined) {
    return known;
  }
  const seed = mix(mix(pondPlan.pondSeed, BLOCK_SALT), index);
  const start = blockStart(index);
  let timing = pondPlan.timing;
  if (isActivePond(pondPlan.pondId, start)) {
    timing = { ...timing, ...BUSY_WEATHER_CHANGES };
  }
  let draws = 0;
  const plan = makeWeatherPlan(function nextNumber() {
    draws = draws + 1;
    return mix(seed, draws) / 4294967296;
  }, timing, BLOCK_MILLISECONDS);
  plan.windBase = windSideOf(pondPlan.pondSeed, index);
  plan.windBefore = windSideOf(pondPlan.pondSeed, index - 1);
  plan.windPhase = (mix(pondPlan.pondSeed, WIND_PHASE_SALT) / 4294967296) * Math.PI * 2;
  plan.windOffset = start;
  for (const otherIndex of pondPlan.blocks.keys()) {
    if (Math.abs(otherIndex - index) > 1) {
      pondPlan.blocks.delete(otherIndex);
    }
  }
  const block = { start, plan };
  pondPlan.blocks.set(index, block);
  return block;
}

// Calls each(block) for the stretches of a pond's weather that thunder or a
// strike between `from` and `to` could come from.
function blocksBetween(pondPlan, from, to, each) {
  const first = blockIndexAt(from - THUNDER_DELAY_MILLISECONDS - THUNDER_DELAY_SPREAD_MILLISECONDS);
  const last = blockIndexAt(to);
  for (let index = first; index <= last; index += 1) {
    each(blockOf(pondPlan, blockStart(index)));
  }
}

// One of a stretch's strikes or rolls of thunder, on the pond's own time.
function eventFrom(block, event) {
  return { ...event, at: event.at + block.start, thunder: event.thunder + block.start };
}

// Makes the rain spell that starts at `start`.
function makeRainSpell(plan, start) {
  const timing = plan.timing;
  const random = plan.random;
  let isStorm = false;
  if (timing.stormOneIn > 0) {
    isStorm = random() * timing.stormOneIn < 1;
  }
  let shortest = timing.rainShortestMilliseconds;
  if (isStorm && timing.stormRainShortestMilliseconds > shortest) {
    shortest = timing.stormRainShortestMilliseconds;
  }
  let longest = timing.rainLongestMilliseconds;
  if (longest < shortest) {
    longest = shortest;
  }
  const rainLength = between(random, shortest, longest);
  const rainStart = start + timing.cloudsGatherMilliseconds;
  const leaveStart = rainStart + rainLength;
  const partStart = leaveStart + timing.rainLeavesMilliseconds;
  const end = partStart + timing.cloudsPartMilliseconds;
  let storm = null;
  if (isStorm) {
    const startShare = timing.stormStartsShareLowest + random() * (timing.stormStartsShareHighest - timing.stormStartsShareLowest);
    const stormStart = rainStart + Math.max(timing.rainArrivesMilliseconds, Math.round(rainLength * startShare));
    // The storm is over a few seconds before the rain eases off.
    const latestEnd = leaveStart - 5000;
    const lengthShare = timing.stormLastsShareLowest + random() * (timing.stormLastsShareHighest - timing.stormLastsShareLowest);
    let stormLength = Math.max(timing.stormShortestMilliseconds, Math.round((latestEnd - stormStart) * lengthShare));
    if (stormStart + stormLength > latestEnd) {
      stormLength = latestEnd - stormStart;
    }
    // Too short to build up and ease off again: it stays plain rain.
    if (stormLength >= timing.stormBuildsMilliseconds * 2 + 5000) {
      storm = { start: stormStart, end: stormStart + stormLength };
    }
  }
  const seed = Math.floor(random() * 4294967296) >>> 0;
  return { kind: "rain", start, rainStart, leaveStart, partStart, end, storm, seed, events: null };
}

// Adds spells to the plan until it reaches `time`, or the plan's end.
function extendPlan(plan, time) {
  let last = plan.spells[plan.spells.length - 1];
  while (last.end <= time && last.end < plan.endsAt) {
    let next = null;
    if (last.kind === "clear") {
      next = makeRainSpell(plan, last.end);
      if (next.end > plan.endsAt - BLOCK_CLEAR_END_MILLISECONDS) {
        // No time left for another rain: it stays clear until the end.
        last.end = plan.endsAt;
        return;
      }
    } else {
      const length = between(plan.random, plan.timing.clearShortestMilliseconds, plan.timing.clearLongestMilliseconds);
      next = { kind: "clear", start: last.end, end: Math.min(last.end + length, plan.endsAt) };
    }
    plan.spells.push(next);
    last = next;
  }
}

// The spell going on at `time` (0 or later), in a plan from makeWeatherPlan.
export function spellAt(plan, time) {
  const moment = Math.max(0, time);
  extendPlan(plan, moment);
  for (let index = plan.spells.length - 1; index >= 0; index -= 1) {
    const spell = plan.spells[index];
    if (spell.start <= moment) {
      return spell;
    }
  }
  return plan.spells[0];
}

/* ------------------------------------------------------------------ */
/* Thunder and lightning, as uwuStack                                   */
/* ------------------------------------------------------------------ */

// The thunder in slot `slotIndex` of one kind ("rain" or "storm") of a
// spell, or null. Slots count from `origin`. As uwuStack's eventIn():
//   at        when the strike lights the sky (a storm's), or the roll starts
//   thunder   when the thunder starts
//   near      0 for far off, 1 for close by
//   side      -1 to 1, where across the sky it is
//   seed      a number for its shape
//   isFlash   true for a storm's strike (with a bolt and a flash)
function eventInSlot(seed, kind, origin, slotIndex) {
  const slot = SLOT_MILLISECONDS[kind];
  let salt = RAIN_EVENT_SALT;
  if (kind === "storm") {
    salt = STORM_EVENT_SALT;
  }
  const hash = mix(mix(seed, salt), slotIndex);
  if (hash % 100 >= SLOT_ODDS_PERCENT[kind]) {
    return null;
  }
  const secondHash = mix(hash, 1);
  const thirdHash = mix(hash, 2);
  const at = origin + slotIndex * slot + QUIET_MILLISECONDS + (secondHash % (slot - 2 * QUIET_MILLISECONDS));
  if (kind === "storm") {
    const near = (thirdHash % 1000) / 1000;
    const side = ((mix(hash, 3) % 2001) - 1000) / 1000;
    const thunder = at + THUNDER_DELAY_MILLISECONDS + Math.round((1 - near) * THUNDER_DELAY_SPREAD_MILLISECONDS);
    return { at, thunder, near, side, seed: mix(hash, 4), isFlash: true };
  }
  // Rain's thunder is always some way off.
  const near = (thirdHash % 350) / 1000;
  return { at, thunder: at, near, side: 0, seed: mix(hash, 4), isFlash: false };
}

// Every roll of thunder in a rain spell, in time order (worked out once and
// kept on the spell). Storm strikes only inside the storm stretch; plain
// rain's distant rolls only outside it, while the rain is falling.
function eventsOf(spell) {
  if (spell.events !== null) {
    return spell.events;
  }
  const events = [];
  const rainSlot = SLOT_MILLISECONDS.rain;
  for (let slotIndex = 0; spell.rainStart + slotIndex * rainSlot < spell.partStart; slotIndex += 1) {
    const event = eventInSlot(spell.seed, "rain", spell.rainStart, slotIndex);
    if (event === null || event.at >= spell.partStart) {
      continue;
    }
    if (spell.storm !== null && event.at >= spell.storm.start && event.at < spell.storm.end) {
      continue;
    }
    events.push(event);
  }
  if (spell.storm !== null) {
    const stormSlot = SLOT_MILLISECONDS.storm;
    for (let slotIndex = 0; spell.storm.start + slotIndex * stormSlot < spell.storm.end; slotIndex += 1) {
      const event = eventInSlot(spell.seed, "storm", spell.storm.start, slotIndex);
      // A strike's whole flash falls inside the storm.
      if (event === null || event.at + FLASH_MILLISECONDS >= spell.storm.end) {
        continue;
      }
      events.push(event);
    }
  }
  events.sort(function byTime(first, second) {
    return first.at - second.at;
  });
  spell.events = events;
  return events;
}

// The rain spells that could have thunder or a strike between `from` and `to`.
function rainSpellsBetween(plan, from, to) {
  extendPlan(plan, Math.max(0, to));
  const found = [];
  for (const spell of plan.spells) {
    if (spell.kind !== "rain") {
      continue;
    }
    if (spell.end + THUNDER_DELAY_MILLISECONDS + THUNDER_DELAY_SPREAD_MILLISECONDS < from || spell.start > to) {
      continue;
    }
    found.push(spell);
  }
  return found;
}

// Calls each(event) for every roll of thunder that starts after `from` and
// up to `to`, in time order.
export function thunderBetween(plan, from, to, each) {
  if (!(to > from)) {
    return;
  }
  if (plan.isPond === true) {
    blocksBetween(plan, from, to, function eachBlock(block) {
      thunderBetween(block.plan, from - block.start, to - block.start, function eachRoll(event) {
        each(eventFrom(block, event));
      });
    });
    return;
  }
  const found = [];
  for (const spell of rainSpellsBetween(plan, from, to)) {
    for (const event of eventsOf(spell)) {
      if (event.thunder > from && event.thunder <= to) {
        found.push(event);
      }
    }
  }
  found.sort(function byThunder(first, second) {
    return first.thunder - second.thunder;
  });
  for (const event of found) {
    each(event);
  }
}

// Calls each(event) for every lightning strike that lights the sky after
// `from` and up to `to`, in time order.
export function strikesBetween(plan, from, to, each) {
  if (!(to > from)) {
    return;
  }
  if (plan.isPond === true) {
    blocksBetween(plan, from, to, function eachBlock(block) {
      strikesBetween(block.plan, from - block.start, to - block.start, function eachStrike(event) {
        each(eventFrom(block, event));
      });
    });
    return;
  }
  for (const spell of rainSpellsBetween(plan, from, to)) {
    for (const event of eventsOf(spell)) {
      if (event.isFlash && event.at > from && event.at <= to) {
        each(event);
      }
    }
  }
}

// The strike lighting the sky at `time`, with its age in milliseconds, or null.
export function strikeAt(plan, time) {
  if (plan.isPond === true) {
    const block = blockOf(plan, time);
    const strike = strikeAt(block.plan, time - block.start);
    if (strike === null) {
      return null;
    }
    return eventFrom(block, strike);
  }
  const spell = spellAt(plan, time);
  if (spell.kind !== "rain" || spell.storm === null) {
    return null;
  }
  for (const event of eventsOf(spell)) {
    if (event.isFlash && time >= event.at && time < event.at + FLASH_MILLISECONDS) {
      return { ...event, age: time - event.at };
    }
  }
  return null;
}

// How bright a strike is, 0 to 1.4: its two to four return strokes, each a
// sharp flash that dies in a few tens of milliseconds, the later ones
// weaker, and the channel's faint glow between them. uwuStack's flashOf().
export function flashOf(strike) {
  if (strike === null || strike === undefined) {
    return 0;
  }
  const random = seededSequence(strike.seed);
  const strokes = 2 + Math.floor(random() * 3);
  let strokeAt = 0;
  let level = 1;
  let brightness = 0;
  for (let stroke = 0; stroke < strokes; stroke += 1) {
    const since = strike.age - strokeAt;
    if (since >= 0) {
      let fade = 40;
      if (stroke === 0) {
        fade = 55;
      }
      brightness = brightness + level * Math.exp(-since / fade);
    }
    strokeAt = strokeAt + 55 + random() * 110;
    level = level * (0.55 + random() * 0.35);
  }
  // The channel glows faintly between strokes, and fades out at the end.
  const fadeOut = 1 - smoothStep(strike.age, 420, 650);
  return Math.min(1.4, brightness + 0.12 * fadeOut) * fadeOut;
}

// The wind at `time`: { strength, angle, gust }. There is always a breeze; it
// freshens as the clouds gather (`cloudiness`) and blows hard in a storm
// (`storminess`), and gusts come on top of it in the rain. strength is all of
// it, 0 to 1; gust is only the gust's part, 0 when none blows. angle is where
// it blows to, in radians round from x (the player's right) towards z.
export function windAt(plan, time, { cloudiness, wetness, storminess }) {
  const gust = gustAt(plan, time, wetness);
  const seconds = (time + plan.windOffset) / 1000;
  const wander = Math.sin(seconds / 23 + plan.windPhase) * 0.6 + Math.sin(seconds / 9.7 + plan.windPhase * 2) * 0.4;
  const breeze = BREEZE_STRENGTH + CLOUD_WIND * cloudiness + STORM_WIND * storminess + BREEZE_WANDER * wander;
  const swing = Math.sin(seconds / 41 + plan.windPhase * 3) * BREEZE_TURN_RADIANS;
  const side = plan.windBefore + (plan.windBase - plan.windBefore) * smoothStep(time, 0, WIND_TURN_MILLISECONDS);
  return {
    strength: clamp(breeze + (1 - breeze) * gust.strength * GUST_SHARE, 0, 1),
    angle: side + swing + gust.turn,
    gust: gust.strength,
  };
}

// The gust blowing at `time`: { strength, turn }, strength 0 when none is, up
// to 1, and turn how far round from the breeze it pushes the wind. Two can
// overlap, and add up smoothly. Gusts only blow
// while it rains, and fade with the rain. As uwuStack's windAt(), on the time
// since the rain began.
function gustAt(plan, time, wetness) {
  const spell = spellAt(plan, time);
  const still = { strength: 0, turn: 0 };
  if (spell.kind !== "rain" || time < spell.rainStart || time >= spell.partStart) {
    return still;
  }
  const blowing = { strength: 0, turn: 0 };
  const since = time - spell.rainStart;
  const slotIndex = Math.floor(since / GUST_SLOT_MILLISECONDS);
  for (const index of [slotIndex, slotIndex - 1]) {
    if (index < 0) {
      continue;
    }
    const hash = mix(mix(spell.seed, GUST_SALT + 1), index);
    if (hash % 100 >= GUST_ODDS_PERCENT) {
      continue;
    }
    const length = GUST_MILLISECONDS + (mix(hash, 1) % GUST_SPREAD_MILLISECONDS);
    const at = index * GUST_SLOT_MILLISECONDS + 2000 + (mix(hash, 2) % (GUST_SLOT_MILLISECONDS - 4000));
    const share = (since - at) / length;
    if (share < 0 || share > 1) {
      continue;
    }
    const rise = Math.pow(Math.sin(Math.PI * share), 2);
    const rainShare = clamp(wetness / RAIN_WETNESS, 0, 1);
    const strength = (0.55 + (mix(hash, 3) % 450) / 1000) * rise * rainShare;
    const turn = ((mix(hash, 4) % 1001) / 1000 - 0.5) * 2 * GUST_TURN_RADIANS;
    blowing.strength = Math.max(blowing.strength, strength);
    blowing.turn = blowing.turn + turn * strength;
  }
  return blowing;
}

/* ------------------------------------------------------------------ */
/* The weather at a moment                                              */
/* ------------------------------------------------------------------ */

// The weather at `time` (milliseconds into the plan; for a pond's, since 1970):
//   elapsedMilliseconds   that time
//   phase          "clear", "clouding", "rain", "storm" or "clearing"
//   cloudiness     0 clear sky to 1 full rain clouds (it leads the rain, so
//                  the sky darkens before the first drop)
//   wetness        0 dry, 0.6 rain, 1 storm (how much rain is falling)
//   storminess     0 to 1, how far the storm has built up
//   isStorm        true during the storm stretch
//   catchWeather   "clear", "rain" or "storm": what a catch now counts as
//   strike         the lightning lighting the sky now, or null
//   flash          how bright that strike is now, 0 to 1.4
//   wind           { strength, angle, gust }, the wind now (windAt)
export function weatherAt(plan, time) {
  const moment = Math.max(0, time);
  if (plan.isPond === true) {
    const block = blockOf(plan, moment);
    const weather = weatherAt(block.plan, moment - block.start);
    let strike = null;
    if (weather.strike !== null) {
      strike = eventFrom(block, weather.strike);
    }
    return { ...weather, elapsedMilliseconds: moment, strike };
  }
  const spell = spellAt(plan, moment);
  const timing = plan.timing;
  if (spell.kind === "clear") {
    return { ...clearWeather(moment, plan.windBase), wind: windAt(plan, moment, { cloudiness: 0, wetness: 0, storminess: 0 }) };
  }
  let cloudiness = 1;
  if (moment < spell.rainStart) {
    cloudiness = rampUp(moment, spell.start, spell.rainStart - spell.start);
  } else if (moment >= spell.partStart) {
    cloudiness = 1 - rampUp(moment, spell.partStart, spell.end - spell.partStart);
  }
  let storminess = 0;
  if (spell.storm !== null) {
    const builds = timing.stormBuildsMilliseconds;
    storminess = rampUp(moment, spell.storm.start, builds) - rampUp(moment, spell.storm.end - builds, builds);
  }
  let wetness = 0;
  if (moment >= spell.rainStart && moment < spell.leaveStart) {
    wetness = RAIN_WETNESS * rampUp(moment, spell.rainStart, timing.rainArrivesMilliseconds);
    wetness = wetness + (STORM_WETNESS - RAIN_WETNESS) * storminess;
  } else if (moment >= spell.leaveStart && moment < spell.partStart) {
    wetness = RAIN_WETNESS * (1 - rampUp(moment, spell.leaveStart, spell.partStart - spell.leaveStart));
  }
  let phase = "rain";
  if (moment < spell.rainStart) {
    phase = "clouding";
  } else if (moment >= spell.partStart) {
    phase = "clearing";
  } else if (spell.storm !== null && moment >= spell.storm.start && moment < spell.storm.end) {
    phase = "storm";
  }
  const isStorm = phase === "storm";
  let catchWeather = "clear";
  if (isStorm && wetness >= CATCH_STORM_WETNESS) {
    catchWeather = "storm";
  } else if (wetness >= CATCH_RAIN_WETNESS) {
    catchWeather = "rain";
  }
  const strike = strikeAt(plan, moment);
  return {
    elapsedMilliseconds: moment,
    phase,
    cloudiness,
    wetness,
    storminess,
    isStorm,
    catchWeather,
    strike,
    flash: flashOf(strike),
    wind: windAt(plan, moment, { cloudiness, wetness, storminess }),
  };
}

// A clear, still sky (also what a stopped weather reads as).
export function clearWeather(time, windBase) {
  let moment = 0;
  if (Number.isFinite(time)) {
    moment = time;
  }
  let angle = 0;
  if (Number.isFinite(windBase)) {
    angle = windBase;
  }
  return {
    elapsedMilliseconds: moment,
    phase: "clear",
    cloudiness: 0,
    wetness: 0,
    storminess: 0,
    isStorm: false,
    catchWeather: "clear",
    strike: null,
    flash: 0,
    wind: { strength: 0, angle, gust: 0 },
  };
}

// What to tell screen readers when the weather changes from one phase to
// another, or null for a change not worth a word (the clouds gathering or
// parting). Friendly and short; never on every roll of thunder.
// At a pond with Vex weather (isVexWeather) milk drips instead of rain, from
// the roof if it has one (isUnderground), and storms are electric. In any other cave
// the rain and the storm are outside, and indoors (isIndoors) none of the rain gets in.
export function weatherAnnouncement(fromPhase, toPhase, isVexWeather, isUnderground, isIndoors) {
  if (isVexWeather === true) {
    if (toPhase === "storm") {
      return "Sparks are starting to fly.";
    }
    if (fromPhase === "storm" && toPhase === "rain") {
      return "The sparks are dying down. Just dripping milk now.";
    }
    if (toPhase === "rain") {
      if (isUnderground === true) {
        return "Vex milk's starting to drip from the roof.";
      }
      return "Vex milk's starting to drip from above.";
    }
    if ((toPhase === "clearing" || toPhase === "clear") && (fromPhase === "rain" || fromPhase === "storm")) {
      return "The dripping has stopped.";
    }
    return null;
  }
  if (isIndoors === true) {
    return indoorWeatherAnnouncement(fromPhase, toPhase);
  }
  if (isUnderground === true) {
    return caveWeatherAnnouncement(fromPhase, toPhase);
  }
  if (toPhase === "storm") {
    return "A storm is rolling in.";
  }
  if (fromPhase === "storm" && toPhase === "rain") {
    return "The storm's passing. Just rain now.";
  }
  if (toPhase === "rain") {
    return "It's starting to rain.";
  }
  // Straight to clear when the tab was hidden while the clouds parted.
  if ((toPhase === "clearing" || toPhase === "clear") && (fromPhase === "rain" || fromPhase === "storm")) {
    return "The rain has cleared.";
  }
  return null;
}

// weatherAnnouncement() for a cave with ordinary weather.
function caveWeatherAnnouncement(fromPhase, toPhase) {
  if (toPhase === "storm") {
    return "A storm is rolling in outside the cave.";
  }
  if (fromPhase === "storm" && toPhase === "rain") {
    return "The storm outside is passing. Just rain coming through the roof now.";
  }
  if (toPhase === "rain") {
    return "It's starting to rain outside, and some of it's coming through the roof.";
  }
  if ((toPhase === "clearing" || toPhase === "clear") && (fromPhase === "rain" || fromPhase === "storm")) {
    return "The rain outside has stopped.";
  }
  return null;
}

// weatherAnnouncement() for a room that keeps the weather out.
function indoorWeatherAnnouncement(fromPhase, toPhase) {
  if (toPhase === "storm") {
    return "A storm is rolling in outside.";
  }
  if (fromPhase === "storm" && toPhase === "rain") {
    return "The storm outside is passing. Just rain out there now.";
  }
  if (toPhase === "rain") {
    return "It's starting to rain outside.";
  }
  if ((toPhase === "clearing" || toPhase === "clear") && (fromPhase === "rain" || fromPhase === "storm")) {
    return "The rain outside has stopped.";
  }
  return null;
}

// What to tell screen readers about the weather somebody walks into at a
// pond, or null when it is dry. The last three are as in weatherAnnouncement().
export function arrivalAnnouncement(phase, isVexWeather, isUnderground, isIndoors) {
  if (isVexWeather === true) {
    if (phase === "storm") {
      return "Sparks are flying here right now.";
    }
    if (phase === "rain") {
      if (isUnderground === true) {
        return "Vex milk's dripping from the roof right now.";
      }
      return "Vex milk's dripping from above right now.";
    }
    return null;
  }
  if (isIndoors === true) {
    if (phase === "storm") {
      return "There's a storm outside right now.";
    }
    if (phase === "rain") {
      return "It's raining outside right now.";
    }
    return null;
  }
  if (isUnderground === true) {
    if (phase === "storm") {
      return "There's a storm outside the cave right now.";
    }
    if (phase === "rain") {
      return "It's raining outside right now, and some of it's coming through the roof.";
    }
    return null;
  }
  if (phase === "storm") {
    return "There's a storm here right now.";
  }
  if (phase === "rain") {
    return "It's raining here right now.";
  }
  return null;
}

// The levels the rain sounds follow: rainLevel 0 to 1 (1 is steady rain),
// storm 0 to 1 (how far a storm has built up) and gust 0 to 1 (a gust of
// wind drives the rain harder).
export function weatherSoundLevels(snapshot) {
  let gust = 0;
  if (snapshot.wind !== undefined && snapshot.wind !== null) {
    gust = clamp(snapshot.wind.gust, 0, 1);
  }
  return {
    rainLevel: clamp(snapshot.wetness / RAIN_WETNESS, 0, 1),
    storm: clamp(snapshot.storminess, 0, 1),
    gust,
  };
}

/* ------------------------------------------------------------------ */
/* The live driver                                                      */
/* ------------------------------------------------------------------ */

// The clock used when none is given: the browser's monotonic time and timers.
function createDefaultClock() {
  return {
    // The time now, in milliseconds.
    now() {
      return globalThis.performance.now();
    },
    // Runs `callback` once after `milliseconds`; returns its id.
    setTimeout(callback, milliseconds) {
      return globalThis.setTimeout(callback, milliseconds);
    },
    // Cancels a timer made by setTimeout above.
    clearTimeout(timerId) {
      globalThis.clearTimeout(timerId);
    },
  };
}

// Makes the live weather for one visit to a pond.
//   pondId    whose weather to follow, the same for everybody there. Then
//             clock.now() has to give the time since 1970 (shared-clock.js)
//   random    without a pondId: 0 <= x < 1 (defaults to Math.random), for a
//             weather of this visit's own, which starts clear and waits while
//             paused
//   onChange  optional, called with the snapshot on every tick while it runs
//   clock     optional { now, setTimeout, clearTimeout }; the timers are the
//             browser's when they are left out
//   debug     optional "rain", "storm" or "fast" (see the file comment); the
//             weather is then this visit's own, pondId or not
//   timing    optional, replaces WEATHER_TIMING
// Returns { start, stop, pause, resume, currentState, on, isRunning, getPlan }.
// Events (on(name, handler) returns a function that stops listening):
//   "change"   (snapshot) every tick, as onChange
//   "phase"    ({ from, to, announcement, snapshot }) when the phase changes
//   "strike"   (event) a lightning strike starts now: flash and bolt
//   "thunder"  (event) its thunder (or plain rain's distant roll) starts now:
//              { near 0 to 1, side -1 to 1, isFlash }
//   "stop"     () the weather stopped: silence the rain and the thunder
// Nothing runs until start(). stop() cancels every timer for good. pause()
// stops the timers and holds the weather (a hidden tab); resume() carries on,
// with whatever a pond's weather is by then.
export function createWeather({ pondId, random, onChange, clock, debug, timing } = {}) {
  let randomSource = random;
  if (typeof randomSource !== "function") {
    randomSource = Math.random;
  }
  const timer = { ...createDefaultClock(), ...clock };
  let settings = timing;
  if (!settings) {
    settings = weatherTimingFor(debug);
  }
  const isVexWeather = hasVexWeather(pondId);
  const isUnderground = isUndergroundPond(pondId);
  const isIndoors = isIndoorPond(pondId);
  const isShared = typeof pondId === "string" && !DEBUG_TIMING[debug];
  let plan = null;
  if (isShared) {
    plan = makePondWeatherPlan(pondId, settings);
  } else {
    plan = makeWeatherPlan(randomSource, settings);
  }
  const handlers = { change: [], phase: [], strike: [], thunder: [], stop: [] };
  if (typeof onChange === "function") {
    handlers.change.push(onChange);
  }
  let isStarted = false;
  let isStopped = false;
  let isPaused = false;
  // The first look at the weather is still to come.
  let isArriving = true;
  // Where in the plan we are: for a pond's, simply the time.
  let elapsed = 0;
  let lastNow = 0;
  let tickTimer = null;
  // Strikes and thunder already handed to a timer, up to this time.
  let scheduledUntil = 0;
  const eventTimers = new Set();
  let lastPhase = "clear";

  // Tells every handler of one event. One failing never stops the rest.
  function emit(eventName, payload) {
    for (const handler of handlers[eventName].slice()) {
      try {
        handler(payload);
      } catch (error) {
        console.error("Fishing weather handler failed for " + eventName, error);
      }
    }
  }

  // True while the clock is running.
  function isTicking() {
    return isStarted && !isStopped && !isPaused;
  }

  // Where in the plan this moment is.
  function planTimeNow() {
    if (isShared) {
      return timer.now();
    }
    return elapsed + clamp(timer.now() - lastNow, 0, LONGEST_STEP_MILLISECONDS);
  }

  // Moves on to now.
  function catchUp() {
    const before = elapsed;
    elapsed = planTimeNow();
    lastNow = timer.now();
    if (isShared && (elapsed < before || elapsed - before > JUMP_MILLISECONDS)) {
      clearEventTimers();
      scheduledUntil = elapsed;
    }
  }

  // Cancels the timers waiting to fire strikes and thunder.
  function clearEventTimers() {
    for (const timerId of eventTimers) {
      timer.clearTimeout(timerId);
    }
    eventTimers.clear();
  }

  // Sets a timer that fires one event at its own time.
  function scheduleEvent(eventName, event, when) {
    const delay = Math.max(0, when - elapsed);
    const timerId = timer.setTimeout(function fireWeatherEvent() {
      eventTimers.delete(timerId);
      if (isTicking()) {
        emit(eventName, event);
      }
    }, delay);
    eventTimers.add(timerId);
  }

  // Hands the strikes and thunder of the next little while to timers, so
  // each one fires on time rather than at the next tick.
  function scheduleAhead(until) {
    if (until <= scheduledUntil) {
      return;
    }
    strikesBetween(plan, scheduledUntil, until, function scheduleStrike(event) {
      scheduleEvent("strike", event, event.at);
    });
    thunderBetween(plan, scheduledUntil, until, function scheduleThunder(event) {
      scheduleEvent("thunder", event, event.thunder);
    });
    scheduledUntil = until;
  }

  // One look at the clock: tell everyone the weather, note a phase change,
  // line up the next strikes and thunder, and come back soon.
  function tick() {
    tickTimer = null;
    if (!isTicking()) {
      return;
    }
    catchUp();
    const snapshot = weatherAt(plan, elapsed);
    if (snapshot.phase !== lastPhase) {
      let announcement = weatherAnnouncement(lastPhase, snapshot.phase, isVexWeather, isUnderground, isIndoors);
      if (isArriving) {
        announcement = arrivalAnnouncement(snapshot.phase, isVexWeather, isUnderground, isIndoors);
      }
      const change = { from: lastPhase, to: snapshot.phase, announcement, snapshot };
      lastPhase = snapshot.phase;
      emit("phase", change);
    }
    isArriving = false;
    emit("change", snapshot);
    if (!isTicking()) {
      return;
    }
    let delay = TICK_DRY_MILLISECONDS;
    if (snapshot.cloudiness > 0 || snapshot.wetness > 0) {
      delay = TICK_WET_MILLISECONDS;
    }
    scheduleAhead(elapsed + delay);
    tickTimer = timer.setTimeout(tick, delay);
  }

  // Stops the tick and the event timers (the clock keeps its place).
  function halt() {
    if (tickTimer !== null) {
      timer.clearTimeout(tickTimer);
      tickTimer = null;
    }
    clearEventTimers();
    // Anything not yet fired is lined up again on the next tick.
    scheduledUntil = elapsed;
  }

  return {
    // Starts following the weather. Safe twice.
    start() {
      if (isStarted || isStopped) {
        return;
      }
      isStarted = true;
      lastNow = timer.now();
      tick();
    },
    // Ends the weather for good: every timer stops and it reads as clear.
    stop() {
      if (isStopped) {
        return;
      }
      if (isTicking()) {
        catchUp();
      }
      isStopped = true;
      halt();
      emit("stop", undefined);
      for (const name of Object.keys(handlers)) {
        handlers[name].length = 0;
      }
    },
    // Rests: no timers, and the weather reads as it is now (a hidden tab).
    pause() {
      if (!isTicking()) {
        return;
      }
      catchUp();
      isPaused = true;
      halt();
    },
    // Carries on: a pond's weather as it is by now, any other from where
    // pause() left it.
    resume() {
      if (!isPaused || isStopped) {
        return;
      }
      isPaused = false;
      if (!isStarted) {
        return;
      }
      lastNow = timer.now();
      tick();
    },
    // The weather right now (see weatherAt). Clear before start and after stop.
    currentState() {
      if (!isStarted || isStopped) {
        return clearWeather(elapsed, plan.windBase);
      }
      let moment = elapsed;
      if (!isPaused) {
        moment = planTimeNow();
      }
      return weatherAt(plan, moment);
    },
    // Listens for "change", "phase", "strike", "thunder" or "stop".
    on(eventName, handler) {
      const list = handlers[eventName];
      if (list === undefined || typeof handler !== "function") {
        return function stopListeningToNothing() {};
      }
      list.push(handler);
      return function stopListening() {
        const position = list.indexOf(handler);
        if (position >= 0) {
          list.splice(position, 1);
        }
      };
    },
    // True between start() and stop() (paused or not).
    isRunning() {
      return isStarted && !isStopped;
    },
    // The plan, for tests and a debug readout.
    getPlan() {
      return plan;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Wiring the weather to the rest of the game                           */
/* ------------------------------------------------------------------ */

// Connects a live weather to the parts of the game that follow it, so the
// screen needs one call per visit. Every part is optional and each call is
// skipped when that part does not have it:
//   session    session.setWeather(kind): what a fish hooked now is caught in
//   sounds     sounds.setWeatherSound({ rainLevel, storm }) every tick (the
//              rain loops fade with it) and sounds.playThunder({ near, side })
//              for each roll of thunder, at uwuStack's delay after its flash
//   pondView   pondView.announceWeather(text): polite screen-reader news
//   getScene   a function giving the scene in use now; its setWeather(weather)
//              is called once here (the screen calls it again when a new
//              scene loads), and setWeather(null) on disconnect
// Returns a function that disconnects everything and leaves the sky clear
// and the rain silent. It does not stop the weather itself.
export function connectWeather(weather, { session, sounds, pondView, getScene } = {}) {
  const unsubscribers = [];
  let lastSound = { rainLevel: -1, storm: -1, gust: -1 };

  // Sends the rain levels to the sounds when they have moved enough to hear.
  function updateSound(levels) {
    if (!sounds || typeof sounds.setWeatherSound !== "function") {
      return;
    }
    const isSame = Math.abs(levels.rainLevel - lastSound.rainLevel) < 0.005 && Math.abs(levels.storm - lastSound.storm) < 0.005 && Math.abs(levels.gust - lastSound.gust) < 0.01;
    if (isSame) {
      return;
    }
    lastSound = levels;
    sounds.setWeatherSound(levels);
  }

  // Calls a scene method, if there is a scene and it has that method.
  function callScene(methodName, argument) {
    if (typeof getScene !== "function") {
      return;
    }
    const scene = getScene();
    if (scene && typeof scene[methodName] === "function") {
      try {
        scene[methodName](argument);
      } catch (error) {
        console.warn("[fishing] scene " + methodName + " failed", error);
      }
    }
  }

  unsubscribers.push(weather.on("change", function onWeatherChange(snapshot) {
    if (session && typeof session.setWeather === "function") {
      session.setWeather(snapshot.catchWeather);
    }
    updateSound(weatherSoundLevels(snapshot));
  }));
  unsubscribers.push(weather.on("phase", function onWeatherPhase(change) {
    if (change.announcement !== null && pondView && typeof pondView.announceWeather === "function") {
      pondView.announceWeather(change.announcement);
    }
  }));
  unsubscribers.push(weather.on("thunder", function onThunder(event) {
    if (sounds && typeof sounds.playThunder === "function") {
      sounds.playThunder({ near: event.near, side: event.side });
    }
  }));
  unsubscribers.push(weather.on("stop", function onWeatherStop() {
    updateSound({ rainLevel: 0, storm: 0, gust: 0 });
  }));
  callScene("setWeather", weather);

  return function disconnectWeather() {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
    unsubscribers.length = 0;
    updateSound({ rainLevel: 0, storm: 0, gust: 0 });
    if (session && typeof session.setWeather === "function") {
      session.setWeather("clear");
    }
    callScene("setWeather", null);
  };
}
