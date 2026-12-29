// Tests for the fishing game's logic: data, odds, rules, the state machine,
// the focus meter, the journal, the party wire and some static code checks.
// Run: node scripts/test-fishing.mjs   (add --with-site to check sw.js too)
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomSource } from "../main-site/js/engine/seed.js";
import { bandWords, dayText, layOutBand, pictureFileName } from "../main-site/js/fishing/screenshot.js";
import { activePondIds, isActivePond, nextActivityChange } from "../main-site/js/fishing/activity.js";
import { FISH, canCatchFish, isOpenPond, openPonds, ownFishRarity, fishById, fishForPond, fishForPondAndRarity, hasVexWeather, isIndoorPond, isUndergroundPond, PONDS, pondById, RARITIES, rarityById } from "../main-site/js/fishing/fish-data.js";
import { FOCUS_GAIN, FOCUS_MAXIMUM, createFocusMeter } from "../main-site/js/fishing/focus-meter.js";
import { BADGES, JOURNAL_STORAGE_KEY, JOURNAL_WEATHER_STORAGE_KEY, createJournal } from "../main-site/js/fishing/journal.js";
import { VISIT_MILLISECONDS, poukaVisitAt } from "../main-site/js/fishing/pouka-visits.js";
import { biteWeights, ACTIVITY_BITE_SCALE, ACTIVITY_SHIFT, CROWD_MOST, CROWD_SHIFT, FOCUS_TIER_SHIFT, POUKA_SHIFT, RARITY_ODDS, TIMINGS, WEATHER_SHIFT, cleanCatchWeather, isLargeWeight, judgeHook, rarityOdds, rollBiteDelay, rollCatch, rollFish, rollRarity, rollWeight } from "../main-site/js/fishing/rules.js";
import { catchWeatherText } from "../main-site/js/fishing/pond-view.js";
import { firstWeatherText } from "../main-site/js/fishing/journal-view.js";
import { FishingSession, LATE_GRACE_MILLISECONDS } from "../main-site/js/fishing/session.js";
import { judgeFrames, newAdaptation, pixelRatioFor } from "../main-site/js/fishing/scene.js";
import { PLACE_LOOKS } from "../main-site/js/fishing/ponds/looks.js";
import { POST_LOOKS, pondColourFor } from "../main-site/js/fishing/scene-post.js";
import { BEACH_LENGTH, BEACH_RISE, SHELF_DROP, SHORE_GLSL, beachHeight, nearLineAt, shoreBeat, shoreCrestScale, shoreInward, shoreWaveSize, shoreWeatherScale } from "../main-site/js/fishing/scene-shore.js";
import { NEW_TRIP_AFTER_MILLISECONDS, createTripLog, readTrip, tripCode, tripFishCount, tripPlaceInSentence, tripPlaceText, tripText, tripTimeText } from "../main-site/js/fishing/trip.js";
import { WATER_LEVEL, makeHeightField } from "../main-site/js/fishing/scene-terrain.js";
import { WATER_EVENTS as SCENE_EVENTS, WATER_LOOKS, createWater, onWaterEvent, waterLookFor } from "../main-site/js/fishing/scene-water.js";
import { WALL_PERIOD, WALL_POINTS, wallBeat, wallDistance, wallRoughness, wallWaveHeight, wallWaves, wallWaveSize } from "../main-site/js/fishing/scene-wall.js";
import { placesAlong } from "../main-site/js/fishing/scene-wall-splash.js";
import { createSharedClock } from "../main-site/js/fishing/shared-clock.js";
import timeHandler from "../main-site/api/now.js";
import { BLOCK_MILLISECONDS, BLOCK_START_MILLISECONDS, FLASH_MILLISECONDS, RAIN_WETNESS, WEATHER_DEBUG_STORAGE_KEY, WEATHER_TIMING, arrivalAnnouncement, clearWeather, connectWeather, createWeather, flashOf, makePondWeatherPlan, makeWeatherPlan, readWeatherDebug, spellAt, strikesBetween, thunderBetween, weatherAnnouncement, weatherAt, weatherSoundLevels, weatherTimingFor } from "../main-site/js/fishing/weather.js";

const rootFolder = join(dirname(fileURLToPath(import.meta.url)), "..");
const siteFolder = join(rootFolder, "main-site");
const fishJson = JSON.parse(readFileSync(join(rootFolder, "assets-inbox/research/fishing/fish.json"), "utf8"));

// A seeded random function giving numbers from 0 up to (not including) 1.
function seeded(seedNumber) {
  const source = randomSource(seedNumber);
  return function nextNumber() {
    return source() / 4294967296;
  };
}

// A random function that returns the given numbers in turn, then the last one forever.
function scripted(numbers) {
  let position = 0;
  return function nextNumber() {
    const value = numbers[Math.min(position, numbers.length - 1)];
    position += 1;
    return value;
  };
}

// ---------------------------------------------------------------- 1. data
const GAME_FISH = FISH.filter((fish) => { return fish.isFromGame; });
const OWN_FISH = FISH.filter((fish) => { return !fish.isFromGame; });
assert.equal(GAME_FISH.length, 32);
assert.equal(fishJson.length, 32);
const GAME_PONDS = ["edz", "nessus", "throne-world"];
const idSet = new Set();
for (let index = 0; index < GAME_FISH.length; index += 1) {
  const fish = FISH[index];
  assert.equal(fish.isFromGame, true, "the game's own fish come first (shared trips count on it)");
  const source = fishJson[index];
  assert.equal(fish.id, source.slug);
  assert.equal(fish.name, source.name);
  assert.equal(fish.recordHash, source.recordHash);
  assert.equal(fish.rarity, source.tierTypeName.toLowerCase());
  assert.match(fish.id, /^[a-z0-9-]+$/, "url safe id " + fish.id);
  assert.ok(!idSet.has(fish.id), "unique id");
  idSet.add(fish.id);
  assert.ok(rarityById(fish.rarity), "known rarity");
  let expectedPonds = ["edz", "nessus", "throne-world"];
  if (source.location !== "Any" && fish.id !== "kheprian-axehead") {
    const names = { EDZ: "edz", Nessus: "nessus", "Throne World": "throne-world" };
    expectedPonds = source.location.split(",").map((part) => {
      return names[part.trim()];
    });
  }
  const gamePonds = fish.ponds.filter((pondId) => { return GAME_PONDS.includes(pondId); });
  assert.deepEqual(gamePonds, expectedPonds, "ponds of " + fish.id);
  assert.deepEqual(fish.ponds.slice(0, gamePonds.length), gamePonds, "the game's own ponds come first");
  let expectedNamed = null;
  if (source.weapon_in_manifest && !String(source.puns_on_weapon).includes("inferred")) {
    expectedNamed = source.puns_on_weapon;
  }
  assert.equal(fish.namedAfter, expectedNamed, "namedAfter of " + fish.id);
}
assert.equal(fishById("traxian-toad").namedAfter, null);
assert.equal(fishById("ignition-toad").namedAfter, null);
assert.equal(fishById("gnawing-hun-gar").namedAfter, "Gnawing Hunger");
assert.equal(fishById("drangelfish-baroque").namedAfter.startsWith("Drang"), true);
assert.equal(fishById("nope"), null);
assert.equal(pondById("nope"), null);
assert.equal(rarityById("nope"), null);
assert.deepEqual(PONDS.slice(0, 3).map((pond) => { return pond.id; }), GAME_PONDS, "the game's own three come first, and in this order (shared trips count on it)");
assert.deepEqual(PONDS.slice(3).map((pond) => { return pond.id; }), Object.keys(PLACE_LOOKS).filter((pondId) => { return pondById(pondId) !== null && !GAME_PONDS.includes(pondId); }));
assert.equal(new Set(PONDS.map((pond) => { return pond.id; })).size, PONDS.length);
assert.deepEqual(RARITIES.map((rarity) => { return rarity.id; }), ["uncommon", "rare", "legendary", "exotic"]);
const expectedPondFish = {
  edz: {
    rare: ["Aachen Cichlid", "Agronatlantic Salmon", "Azimuth Angelfish", "Chiron's Carp", "Golden Trevallyhoo", "Hardcase Haddock", "Lamian Lobster", "Madrugadan Mackerel"],
    legendary: ["Drangelfish (Baroque)", "Galliard Trevally", "Salvager's Salmon", "Servant Lobster", "Temptation's Haddock"],
    exotic: ["Aeonian Alpha-Betta", "Kheprian Axehead"],
  },
  nessus: {
    rare: ["Aachen Cichlid", "Allegrian Jack", "Cuboid Cod", "Golden Trevallyhoo", "Hardcase Haddock", "Koi Cirrus", "Madrugadan Mackerel", "Traxian Toad"],
    legendary: ["Cod Duello", "Galliard Trevally", "Ignition Toad", "No Turning Jack", "Temptation's Haddock"],
    exotic: ["Vexing Placoderm", "Kheprian Axehead"],
  },
  "throne-world": {
    rare: ["Aachen Cichlid", "Agronatlantic Salmon", "Chiron's Carp", "Cup Bearer Catfish", "Gusevian Gar", "Koi Cirrus", "Lamian Lobster", "Traxian Toad"],
    legendary: ["Deafening Whisker", "Gnawing Hun Gar", "Ignition Toad", "Salvager's Salmon", "Servant Lobster"],
    exotic: ["Whispering Mothcarp", "Kheprian Axehead"],
  },
};
for (const pond of PONDS) {
  for (const rarity of RARITIES) {
    const here = fishForPondAndRarity(pond.id, rarity.id);
    assert.ok(here.length >= 6 && here.length <= 11, pond.id + " " + rarity.id + " " + here.length);
    assert.ok(here.some((fish) => { return fish.isFromGame; }), pond.id + " " + rarity.id + " from Destiny 2");
    assert.ok(here.some((fish) => { return fish.ponds.length === 1; }), pond.id + " has a " + rarity.id + " fish of its own");
  }
  // Some fish are shared with every other pond, but never most of them.
  const fishHere = fishForPond(pond.id);
  for (const other of PONDS) {
    if (other.id !== pond.id) {
      const shared = fishHere.filter((fish) => { return fish.ponds.includes(other.id); }).length;
      assert.ok(shared >= 5 && shared <= fishHere.length * 0.7, pond.id + " and " + other.id + " share " + shared);
    }
  }
  assert.ok(fishForPond(pond.id).some((fish) => { return fish.id === "kheprian-axehead"; }));
  if (!GAME_PONDS.includes(pond.id)) {
    continue;
  }
  for (const rarityId of ["rare", "legendary", "exotic"]) {
    const names = fishForPondAndRarity(pond.id, rarityId).filter((fish) => { return fish.isFromGame; }).map((fish) => { return fish.name; });
    assert.deepEqual(names.slice().sort(), expectedPondFish[pond.id][rarityId].slice().sort(), pond.id + " " + rarityId);
  }
}
// Our own fish: after the game's, each a different real fish and weapon, with
// the weapon's rarity.
assert.equal(OWN_FISH.length, 101);
assert.deepEqual(FISH.slice(32), OWN_FISH);
for (const key of ["id", "name", "realFish", "namedAfter"]) {
  assert.equal(new Set(OWN_FISH.map((fish) => { return fish[key]; })).size, 101, "no " + key + " twice");
}
for (const fish of OWN_FISH) {
  assert.match(fish.id, /^[a-z0-9-]+$/);
  assert.ok(!idSet.has(fish.id), fish.id + " is new");
  assert.ok([1, 2, 3, 4].includes(fish.catchDifficulty), fish.id);
  assert.ok(["common", "uncommon", "rare", "legendary", "exotic"].includes(fish.weaponRarity), fish.id);
  assert.ok(fish.ponds.length > 0 && fish.ponds.every((pondId) => { return pondById(pondId) !== null; }), fish.id + " ponds");
  assert.equal(new Set(fish.ponds).size, fish.ponds.length);
  assert.ok(rarityById(fish.rarity) !== null, fish.id);
}
assert.equal(ownFishRarity("common"), "uncommon");
assert.equal(ownFishRarity("legendary"), "legendary");
assert.equal(fishById("troutbreak-perfected").rarity, "exotic");
assert.equal(fishById("blob-justice").rarity, "legendary");
{ // Ours never bite more often than Destiny 2's, and the hard ones less often.
  const exotics = fishForPondAndRarity("edz", "exotic");
  const weights = biteWeights(exotics);
  const sumOf = (isFromGame) => {
    return exotics.reduce((sum, fish, index) => { return sum + (fish.isFromGame === isFromGame ? weights[index] : 0); }, 0);
  };
  assert.equal(sumOf(true), 2);
  assert.ok(Math.abs(sumOf(false) - 2) < 1e-9);
  const weightOf = (fishId) => { return weights[exotics.findIndex((fish) => { return fish.id === fishId; })]; };
  assert.ok(weightOf("troutbreak-perfected") > weightOf("sturmgeon"));
}
assert.equal(fishById("kheprian-axehead").note.length > 0, true);
assert.equal(fishById("vexing-placoderm").note.includes("Ambition"), true);

// ---------------------------------------------------------------- 2. odds
for (let tier = 0; tier <= 5; tier += 1) {
  const normal = rarityOdds({ isPerfect: false, focusTier: tier });
  const perfect = rarityOdds({ isPerfect: true, focusTier: tier });
  for (const odds of [normal, perfect]) {
    assert.equal(odds.uncommon + odds.rare + odds.legendary + odds.exotic, 10000, "sums to 10000 at tier " + tier);
  }
  assert.ok(perfect.legendary + perfect.exotic > normal.legendary + normal.exotic);
  assert.equal(normal.uncommon, RARITY_ODDS.normal.uncommon + FOCUS_TIER_SHIFT.uncommon * tier);
  assert.equal(normal.legendary, RARITY_ODDS.normal.legendary + 100 * tier);
  assert.equal(normal.exotic, RARITY_ODDS.normal.exotic + 30 * tier);
}
assert.deepEqual(rarityOdds({ isPerfect: false, focusTier: 5 }), { uncommon: 4850, rare: 3700, legendary: 1250, exotic: 200 });
assert.deepEqual(rarityOdds({ isPerfect: true, focusTier: 5 }), { uncommon: 2850, rare: 4500, legendary: 2200, exotic: 450 });
for (const isPerfect of [false, true]) {
  for (const focusTier of [0, 5]) {
    const random = seeded(1234 + focusTier + Number(isPerfect));
    const counts = { uncommon: 0, rare: 0, legendary: 0, exotic: 0 };
    const rolls = 200000;
    for (let roll = 0; roll < rolls; roll += 1) {
      counts[rollRarity(random, { isPerfect, focusTier })] += 1;
    }
    const odds = rarityOdds({ isPerfect, focusTier });
    for (const rarityId of Object.keys(counts)) {
      const measured = (counts[rarityId] / rolls) * 100;
      const wanted = odds[rarityId] / 100;
      assert.ok(Math.abs(measured - wanted) < 0.5, rarityId + " " + measured + " vs " + wanted);
    }
  }
}
assert.equal(rollRarity(() => { return 0; }, { isPerfect: false, focusTier: 0 }), "uncommon");
assert.equal(rollRarity(() => { return 0.9999999; }, { isPerfect: false, focusTier: 0 }), "exotic");
for (const pond of PONDS) {
  for (const rarity of RARITIES) {
    const choices = fishForPondAndRarity(pond.id, rarity.id).map((fish) => { return fish.id; });
    const random = seeded(99);
    const seen = new Set();
    for (let roll = 0; roll < 2000; roll += 1) {
      const fishId = rollFish(random, pond.id, rarity.id);
      assert.ok(choices.includes(fishId));
      seen.add(fishId);
    }
    assert.equal(seen.size, choices.length, "reaches every fish");
  }
}
assert.equal(rollFish(() => { return 0.5; }, "nope", "rare"), null);
const catchRolled = rollCatch(seeded(5), { pondId: "nessus", isPerfect: true, focusTier: 2 });
assert.equal(catchRolled.pondId, "nessus");
assert.equal(fishById(catchRolled.fishId).rarity, catchRolled.rarity);
assert.equal(catchRolled.isPerfect, true);

// ------------------------------------------------- 3. weights, bite delay
{
  const random = seeded(77);
  const total = { normal: 0, perfect: 0 };
  const rolls = 50000;
  let largeNormal = 0;
  let largePerfect = 0;
  for (let roll = 0; roll < rolls; roll += 1) {
    const normalWeight = rollWeight(random, false);
    const perfectWeight = rollWeight(random, true);
    for (const weight of [normalWeight, perfectWeight]) {
      assert.ok(weight >= 1 && weight <= 25, "weight in range");
      assert.ok(Math.abs(weight * 10 - Math.round(weight * 10)) < 1e-9, "one decimal");
    }
    total.normal += normalWeight;
    total.perfect += perfectWeight;
    if (isLargeWeight(normalWeight)) {
      largeNormal += 1;
    }
    if (isLargeWeight(perfectWeight)) {
      largePerfect += 1;
    }
  }
  assert.ok(total.perfect / rolls > total.normal / rolls);
  assert.ok(largePerfect > largeNormal);
  assert.ok(Math.abs(largeNormal / rolls - 0.16) < 0.03);
  assert.ok(Math.abs(largePerfect / rolls - 0.29) < 0.03);
  assert.equal(rollWeight(() => { return 0; }, true), 1);
  assert.equal(rollWeight(() => { return 0.9999999; }, true), 25);
  assert.equal(isLargeWeight(17.9), false);
  assert.equal(isLargeWeight(18), true);
  let minimum = Infinity;
  let maximum = -Infinity;
  const delayRandom = seeded(31);
  for (let roll = 0; roll < 20000; roll += 1) {
    const delay = rollBiteDelay(delayRandom);
    assert.ok(Number.isInteger(delay) && delay >= 4000 && delay <= 14000);
    minimum = Math.min(minimum, delay);
    maximum = Math.max(maximum, delay);
  }
  assert.ok(minimum < 4500 && maximum > 13500);
  assert.equal(rollBiteDelay(() => { return 0; }), 4000);
  assert.equal(rollBiteDelay(() => { return 0.9999999999; }), 14000);
}

// ----------------------------------------------------------- 4. hook judging
assert.equal(judgeHook(0, 1), "perfect");
assert.equal(judgeHook(449, 1), "perfect");
assert.equal(judgeHook(450, 1), "normal");
assert.equal(judgeHook(1199, 1), "normal");
assert.equal(judgeHook(1200, 1), "empty");
assert.equal(judgeHook(899, 2), "perfect");
assert.equal(judgeHook(900, 2), "normal");
assert.equal(judgeHook(2399, 2), "normal");
assert.equal(judgeHook(2400, 2), "empty");
assert.equal(judgeHook(449), "perfect");

// ---------------------------------------------------- 5. the state machine
// A fake clock: time only moves when advance() is called, and timers run in order.
function createFakeClock() {
  let time = 1000;
  let nextId = 1;
  const timers = new Map();
  return {
    now() {
      return time;
    },
    setTimeout(callback, milliseconds) {
      const id = nextId;
      nextId += 1;
      timers.set(id, { at: time + milliseconds, callback });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    pendingCount() {
      return timers.size;
    },
    advance(milliseconds) {
      const target = time + milliseconds;
      for (;;) {
        let nextTimerId = null;
        let nextAt = Infinity;
        for (const [id, timer] of timers) {
          if (timer.at <= target && timer.at < nextAt) {
            nextAt = timer.at;
            nextTimerId = id;
          }
        }
        if (nextTimerId === null) {
          break;
        }
        const timer = timers.get(nextTimerId);
        timers.delete(nextTimerId);
        time = timer.at;
        timer.callback();
      }
      time = target;
    },
  };
}

// A day on which the Outskirts has no increased activity, which would hurry the bites.
// The ponds that have it change whenever one is added.
let quietTime = 1700000000000;
while (isActivePond("edz", quietTime)) {
  quietTime += 86400000;
}

// Makes a session on a fake clock and records every event it fires.
function makeSession(options) {
  const clock = createFakeClock();
  const settings = { pondId: "edz", clock, wallClock: () => { return quietTime; }, random: seeded(8), ...options };
  const session = new FishingSession(settings);
  const events = [];
  for (const name of ["state", "charge-start", "charge-cancel", "cast", "line-out", "bite", "hook", "catch", "empty", "land", "pickup", "reel-in", "pond", "focus"]) {
    session.on(name, (payload) => {
      events.push({ name, payload });
    });
  }
  return { session, clock, events };
}

// Names of the events except state and focus.
function names(events) {
  return events.filter((event) => { return event.name !== "state" && event.name !== "focus"; }).map((event) => { return event.name; });
}

// Casts and waits until the bite. The bite delay is fixed by a scripted random.
function castToBite(session, clock) {
  session.press();
  clock.advance(600);
  clock.advance(1000);
}

{ // release before 600 ms cancels
  const { session, clock, events } = makeSession();
  session.press();
  assert.equal(session.getSnapshot().state, "charging");
  clock.advance(300);
  assert.ok(Math.abs(session.getSnapshot().chargeProgress - 0.5) < 1e-9);
  clock.advance(299);
  session.release();
  assert.equal(session.getSnapshot().state, "idle");
  assert.deepEqual(names(events), ["charge-start", "charge-cancel"]);
  assert.equal(clock.pendingCount(), 0);
  clock.advance(5000);
  assert.deepEqual(names(events), ["charge-start", "charge-cancel"]);
}

{ // a full perfect catch, event order, timings, journal-ready record
  const random = scripted([0.5, 0.1, 0.1, 0.5, 0.5, 0.5, 0.5]);
  const { session, clock, events } = makeSession({ random });
  session.press();
  clock.advance(600);
  assert.equal(session.getSnapshot().state, "casting", "casts without release");
  session.release();
  assert.equal(session.getSnapshot().state, "casting", "release after cast is ignored");
  clock.advance(999);
  assert.equal(session.getSnapshot().state, "casting");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "waiting");
  assert.ok(names(events).includes("line-out"));
  // random 0.5 -> delay 4000 + floor(0.5 * 10001) = 9000
  clock.advance(8999);
  assert.equal(session.getSnapshot().state, "waiting");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "bite");
  const biteEvent = events.find((event) => { return event.name === "bite"; });
  assert.equal(biteEvent.payload.perfectMilliseconds, 450);
  assert.equal(biteEvent.payload.normalMilliseconds, 1200);
  clock.advance(449);
  session.press();
  assert.equal(session.getSnapshot().state, "landing");
  const hook = events.find((event) => { return event.name === "hook"; });
  assert.equal(hook.payload.quality, "perfect");
  assert.equal(hook.payload.reactionMilliseconds, 449);
  const caught = events.find((event) => { return event.name === "catch"; }).payload.catchRecord;
  assert.equal(caught.isPerfect, true);
  assert.equal(caught.pondId, "edz");
  assert.equal(caught.caughtAt, quietTime);
  assert.ok(fishForPond("edz").some((fish) => { return fish.id === caught.fishId; }));
  assert.equal(caught.isLarge, isLargeWeight(caught.weightKilograms));
  clock.advance(799);
  assert.equal(session.getSnapshot().state, "landing");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "landed");
  assert.deepEqual(session.getSnapshot().landedCatch, caught);
  // a press while landed picks up and does not start a charge
  session.press();
  assert.equal(session.getSnapshot().state, "idle");
  session.release();
  assert.equal(session.getSnapshot().state, "idle");
  assert.deepEqual(names(events), ["charge-start", "cast", "line-out", "bite", "hook", "catch", "land", "pickup"]);
  const pickup = events[events.length - 1];
  assert.equal(pickup.name, "pickup");
  assert.equal(pickup.payload.isAuto, false);
  assert.equal(clock.pendingCount(), 0);
}

{ // normal hook, late miss, early miss, and the pond rules
  const random = scripted([0.0, 0.9, 0.9, 0.9]); // delay 4000
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(3999);
  assert.equal(session.getSnapshot().state, "waiting");
  clock.advance(1);
  clock.advance(450);
  session.press();
  assert.equal(events.find((event) => { return event.name === "hook"; }).payload.quality, "normal");
  session.pickUp();
  assert.equal(session.getSnapshot().state, "landing", "a fish in the air cannot be picked up yet");
  clock.advance(800);
  session.pickUp();
  assert.equal(session.getSnapshot().state, "idle");
}
{ // atTime decides the judging, not when the handler runs
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  const biteTime = session.getSnapshot().biteStartedAt;
  clock.advance(1000);
  session.press(biteTime + 100);
  assert.equal(events.find((event) => { return event.name === "hook"; }).payload.quality, "perfect");
}
{ // too late: empty hook once the 1200 ms window and the grace are over, with no press
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  clock.advance(1199 + LATE_GRACE_MILLISECONDS);
  assert.equal(session.getSnapshot().state, "bite");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "idle");
  const empty = events.find((event) => { return event.name === "empty"; });
  assert.equal(empty.payload.reason, "late");
  assert.equal(clock.pendingCount(), 0);
  // a press at 1200 or later judged by atTime is also late
}
{
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  const biteTime = session.getSnapshot().biteStartedAt;
  session.press(biteTime + 1200);
  assert.equal(events.find((event) => { return event.name === "empty"; }).payload.reason, "late");
  assert.equal(names(events).includes("hook"), false);
}
{ // a press made inside the window but handled during the grace still hooks
  const random = scripted([0.0, 0.9, 0.9, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  const biteTime = session.getSnapshot().biteStartedAt;
  clock.advance(1200 + LATE_GRACE_MILLISECONDS - 10);
  assert.equal(session.getSnapshot().state, "bite");
  session.press(biteTime + 1100);
  assert.equal(events.find((event) => { return event.name === "hook"; }).payload.quality, "normal");
}
{ // a press stamped before the idle state began (delivered late) starts nothing
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000 + 1200 + LATE_GRACE_MILLISECONDS);
  assert.equal(session.getSnapshot().state, "idle");
  const idleSince = session.getSnapshot().stateStartedAt;
  session.press(idleSince - 30);
  assert.equal(session.getSnapshot().state, "idle");
  assert.equal(names(events).includes("charge-start"), true, "only the first cast's charge");
  assert.equal(names(events).filter((name) => { return name === "charge-start"; }).length, 1);
  session.press(idleSince + 5);
  assert.equal(session.getSnapshot().state, "charging");
}
{ // early presses in casting and in waiting
  const first = makeSession();
  first.session.press();
  first.clock.advance(600);
  first.clock.advance(500);
  first.session.press();
  assert.equal(first.events.find((event) => { return event.name === "empty"; }).payload.reason, "early");
  assert.equal(first.session.getSnapshot().state, "idle");
  assert.equal(first.clock.pendingCount(), 0);
  const second = makeSession();
  castToBite(second.session, second.clock);
  second.clock.advance(2000);
  second.session.press();
  assert.equal(second.events.find((event) => { return event.name === "empty"; }).payload.reason, "early");
  second.session.press();
  assert.equal(second.session.getSnapshot().state, "charging", "can cast again at once");
}
{ // auto pickup at 5000
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  session.press();
  clock.advance(800);
  clock.advance(4999);
  assert.equal(session.getSnapshot().state, "landed");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "idle");
  const pickup = events.find((event) => { return event.name === "pickup"; });
  assert.equal(pickup.payload.isAuto, true);
}
{ // activate in each state
  const random = scripted([0.0]);
  const { session, clock, events } = makeSession({ random });
  session.activate();
  assert.equal(session.getSnapshot().state, "casting");
  clock.advance(1000);
  assert.equal(session.getSnapshot().state, "waiting");
  session.activate();
  assert.equal(events.find((event) => { return event.name === "empty"; }).payload.reason, "early");
  session.activate();
  clock.advance(1000);
  clock.advance(4000);
  assert.equal(session.getSnapshot().state, "bite");
  session.activate();
  assert.equal(session.getSnapshot().state, "landing");
  clock.advance(800);
  session.activate();
  assert.equal(session.getSnapshot().state, "idle");
  assert.equal(names(events).filter((name) => { return name === "pickup"; }).length, 1);
}
{ // reelIn is silent; a landed fish is picked up
  const { session, clock, events } = makeSession();
  castToBite(session, clock);
  session.reelIn("hidden");
  assert.equal(session.getSnapshot().state, "idle");
  assert.equal(names(events).includes("empty"), false);
  assert.equal(events[events.length - 1].name, "reel-in");
  assert.equal(events[events.length - 1].payload.reason, "hidden");
  assert.equal(clock.pendingCount(), 0);
  session.reelIn("hidden");
  assert.equal(names(events).filter((name) => { return name === "reel-in"; }).length, 1, "nothing to wind in");
  const random = scripted([0.0, 0.9]);
  const second = makeSession({ random });
  castToBite(second.session, second.clock);
  second.clock.advance(4000);
  second.session.press();
  second.clock.advance(800);
  second.session.reelIn("leave");
  assert.ok(names(second.events).includes("pickup"));
  assert.equal(second.session.getSnapshot().state, "idle");
  assert.equal(second.clock.pendingCount(), 0);
}
{ // setPond, meter reset, unknown pond
  const { session, clock, events } = makeSession();
  session.focusMeter.setValue(60);
  castToBite(session, clock);
  session.setPond("nessus");
  assert.equal(session.getSnapshot().state, "idle");
  assert.equal(session.getSnapshot().pondId, "nessus");
  assert.equal(session.focusMeter.getValue(), 0);
  assert.ok(names(events).includes("pond"));
  assert.throws(() => { session.setPond("moon"); });
  assert.equal(session.getSnapshot().pondId, "nessus");
  assert.throws(() => { return new FishingSession({ pondId: "moon" }); });
}
{ // destroy leaves no timers, even mid-landing (the fish is picked up first)
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  session.press();
  session.destroy();
  assert.equal(clock.pendingCount(), 0);
  assert.ok(names(events).includes("pickup"));
  session.press();
  assert.equal(clock.pendingCount(), 0);
  const second = makeSession();
  second.session.press();
  second.session.destroy();
  assert.equal(second.clock.pendingCount(), 0);
}
{ // a forced Legendary raises the meter and the odds read the tier
  const random = scripted([0.0, 0.9, 0.97, 0.0, 0.5]); // delay 4000, then rarity draw 0.97 -> legendary or better
  const { session, clock, events } = makeSession({ random });
  castToBite(session, clock);
  clock.advance(4000);
  session.press();
  const caught = events.find((event) => { return event.name === "catch"; }).payload.catchRecord;
  assert.equal(caught.rarity, "legendary");
  assert.equal(session.focusMeter.getValue(), 10);
  assert.ok(events.some((event) => { return event.name === "focus" && event.payload.value === 10; }));
}
{ // the hook window scale option doubles both windows
  const random = scripted([0.0, 0.9]);
  const { session, clock, events } = makeSession({ random, hookWindowScale: 2 });
  castToBite(session, clock);
  clock.advance(4000);
  assert.equal(events.find((event) => { return event.name === "bite"; }).payload.perfectMilliseconds, 900);
  clock.advance(1000);
  session.press();
  assert.equal(events.find((event) => { return event.name === "hook"; }).payload.quality, "normal");
}
{ // a swapped-in shared meter is used and followed
  const { session } = makeSession();
  const shared = createFocusMeter();
  session.setFocusMeter(shared);
  shared.setValue(45);
  assert.equal(session.getSnapshot().focusTier, 2);
}

// ----------------------------------------------------------- 6. focus meter
{
  const meter = createFocusMeter();
  const changes = [];
  const stop = meter.onChange((change) => { changes.push(change); });
  assert.equal(meter.getValue(), 0);
  assert.equal(meter.getTier(), 0);
  assert.deepEqual(meter.recordCatch("uncommon"), { value: 0, tier: 0, previousTier: 0 });
  meter.recordCatch("rare");
  assert.equal(changes.length, 0, "no change, no event");
  assert.equal(FOCUS_GAIN.legendary, 10);
  const legendary = meter.recordCatch("legendary");
  assert.deepEqual(legendary, { value: 10, tier: 0, previousTier: 0 });
  const second = meter.recordCatch("legendary");
  assert.deepEqual(second, { value: 20, tier: 1, previousTier: 0 });
  meter.recordCatch("exotic");
  assert.equal(meter.getValue(), 45);
  assert.equal(meter.getTier(), 2);
  meter.setValue(99);
  assert.equal(meter.getTier(), 4);
  meter.recordCatch("exotic");
  assert.equal(meter.getValue(), FOCUS_MAXIMUM);
  assert.equal(meter.getTier(), 5);
  meter.setValue(500);
  assert.equal(meter.getValue(), 100);
  meter.setValue(-3);
  assert.equal(meter.getValue(), 0);
  meter.setValue(60);
  meter.reset();
  assert.equal(meter.getValue(), 0);
  const count = changes.length;
  stop();
  meter.setValue(50);
  assert.equal(changes.length, count);
}

// -------------------------------------------------------------- 7. journal
// A fake localStorage; failOnWrite makes setItem throw like a full disk.
function createFakeStorage() {
  const values = new Map();
  return {
    failOnWrite: false,
    getItem(key) {
      if (values.has(key)) {
        return values.get(key);
      }
      return null;
    },
    setItem(key, value) {
      if (this.failOnWrite) {
        throw new Error("storage full");
      }
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

// A catch record for the journal tests.
function record(fishId, weightKilograms, isPerfect, caughtAt) {
  return { fishId, pondId: "edz", rarity: fishById(fishId).rarity, weightKilograms, isLarge: isLargeWeight(weightKilograms), isPerfect, caughtAt };
}

{
  const storage = createFakeStorage();
  const journal = createJournal({ storage });
  assert.equal(journal.summary().totalCount, 0);
  assert.equal(journal.canSave(), true);
  assert.equal(journal.entryFor("hadrian-koi"), null);
  assert.equal(journal.recordCatch({ fishId: "not-a-fish", weightKilograms: 5 }), null);
  assert.equal(storage.getItem(JOURNAL_STORAGE_KEY), null, "unknown fish saves nothing");
  let changeCount = 0;
  journal.onChange(() => { changeCount += 1; });
  const first = journal.recordCatch(record("hadrian-koi", 10, false, 1000));
  assert.equal(first.isFirst, true);
  assert.equal(first.isNewHeaviest, false);
  assert.deepEqual(first.newBadges, ["hook-line-sinker"]);
  assert.equal(changeCount, 1);
  const second = journal.recordCatch(record("hadrian-koi", 18.5, true, 2000));
  assert.equal(second.isFirst, false);
  assert.equal(second.isNewHeaviest, true);
  assert.ok(second.newBadges.includes("bigger-tank"));
  const third = journal.recordCatch(record("hadrian-koi", 5, false, 3000));
  assert.equal(third.isNewHeaviest, false);
  const entry = journal.entryFor("hadrian-koi");
  assert.equal(entry.count, 3);
  assert.equal(entry.heaviestKilograms, 18.5);
  assert.equal(entry.firstCaughtAt, 1000);
  assert.equal(entry.lastCaughtAt, 3000);
  assert.equal(entry.largeCount, 1);
  assert.equal(entry.perfectCount, 1);
  assert.deepEqual(entry.ponds, ["edz"]);
  journal.recordCatch({ ...record("hadrian-koi", 6, false, 4000), pondId: "nessus" });
  assert.deepEqual(journal.entryFor("hadrian-koi").ponds, ["edz", "nessus"]);
  const reloaded = createJournal({ storage });
  assert.deepEqual(reloaded.getData(), journal.getData());
  const summary = reloaded.summary();
  assert.equal(summary.speciesCaught, 1);
  assert.equal(summary.speciesTotal, FISH.length);
  assert.equal(summary.totalCount, 4);
  assert.equal(summary.largeCount, 1);
  assert.equal(summary.perfectCount, 1);
  assert.deepEqual(summary.ponds.edz, { found: 1, total: 22 });
  assert.deepEqual(summary.rarities.uncommon, { found: 1, total: 27 });
  assert.deepEqual(summary.rarities.exotic, { found: 0, total: 29 });
  journal.clear();
  assert.equal(journal.summary().totalCount, 0);
  assert.equal(createJournal({ storage }).summary().totalCount, 0);
}
{ // exotics do not count towards pond progress; badges and their steps
  const journal = createJournal({ storage: createFakeStorage() });
  journal.recordCatch(record("aeonian-alpha-betta", 3, false, 1));
  assert.deepEqual(journal.summary().ponds.edz, { found: 0, total: 22 });
  assert.deepEqual(journal.summary().rarities.exotic, { found: 1, total: 29 });
  assert.equal(BADGES.length, 12);
  const states = journal.badges();
  const byId = {};
  for (const badge of states) {
    byId[badge.id] = badge;
  }
  assert.equal(byId["edz-angler"].goal, 15);
  assert.equal(byId["nessus-angler"].goal, 15);
  assert.equal(byId["throne-world-angler"].goal, 15);
  assert.equal(byId["uncommon-angler"].goal, 4);
  assert.equal(byId["rare-angler"].goal, 14);
  assert.equal(byId["legendary-angler"].goal, 10);
  assert.equal(byId["exotic-angler"].goal, 4);
  assert.equal(byId["gotta-hook-em-all"].goal, 32);
  assert.equal(byId["exotic-angler"].progress, 1);
  assert.equal(byId["hook-line-sinker"].stepCount, 5);
  assert.equal(byId["hook-line-sinker"].stepIndex, 1);
  assert.equal(byId["hook-line-sinker"].goal, 10);
  assert.equal(byId["bigger-tank"].stepIndex, 0);
  assert.equal(byId["bigger-tank"].goal, 1);
  // catch every EDZ rare and legendary: the pond badge unlocks on the last one
  const wanted = fishForPond("edz").filter((fish) => { return fish.isFromGame && fish.rarity !== "uncommon"; });
  let lastResult = null;
  for (const fish of wanted) {
    lastResult = journal.recordCatch(record(fish.id, 2, false, 5));
  }
  assert.ok(lastResult.newBadges.includes("edz-angler"));
  const after = journal.badges().find((badge) => { return badge.id === "edz-angler"; });
  assert.equal(after.isDone, true);
  assert.equal(after.progress, 15);
  // every fish: the step badges finish at the last step, and Gotta Hook 'Em All
  for (const fish of FISH) {
    for (let times = 0; times < 4; times += 1) {
      journal.recordCatch(record(fish.id, 20, true, 6));
    }
  }
  for (const badge of journal.badges()) {
    assert.equal(badge.isDone, true, badge.id + " done");
    assert.equal(badge.stepIndex, badge.stepCount);
  }
  assert.equal(journal.badges().find((badge) => { return badge.id === "hook-line-sinker"; }).goal, 100);
}
{ // our own fish: their own badges, and a copy that an older copy of the game can't drop
  const storage = createFakeStorage();
  const journal = createJournal({ storage });
  journal.recordCatch(record("hadrian-koi", 5, false, 1));
  journal.recordCatch(record("the-mantacore", 20, true, 2));
  journal.recordCatch(record("the-mantacore", 21, true, 3));
  const byId = {};
  for (const badge of journal.badges()) {
    byId[badge.id] = badge;
  }
  assert.equal(byId["world-drop"].goal, 5, "one is enough for the first step");
  assert.equal(byId["world-drop"].progress, 1);
  assert.equal(byId["world-drop"].stepIndex, 1);
  assert.equal(byId["fish-out-of-lore"].goal, 76);
  assert.equal(byId["exotic-angler"].progress, 0, "Destiny 2's badges only count Destiny 2's fish");
  // An older copy of the game rewrites the journal without the fish it doesn't know.
  const kept = JSON.parse(storage.getItem(JOURNAL_STORAGE_KEY));
  const entry = kept.fish["the-mantacore"];
  delete kept.fish["the-mantacore"];
  storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(kept));
  assert.deepEqual(createJournal({ storage }).entryFor("the-mantacore"), entry, "it comes back from the copy");
  // One it started over has no room for them.
  storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify({ ...kept, fish: {}, totalCount: 0, largeCount: 0, perfectCount: 0 }));
  assert.equal(createJournal({ storage }).entryFor("the-mantacore"), null);
  storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(kept));
  const again = createJournal({ storage });
  again.clear();
  assert.equal(createJournal({ storage }).entryFor("the-mantacore"), null, "starting over clears the copy too");
}
{ // step goals for the total and large badges
  const journal = createJournal({ storage: createFakeStorage() });
  for (let times = 0; times < 10; times += 1) {
    journal.recordCatch(record("at-least-it-s-a-carp", 1, false, times));
  }
  const badge = journal.badges().find((item) => { return item.id === "hook-line-sinker"; });
  assert.equal(badge.stepIndex, 2);
  assert.equal(badge.goal, 25);
  assert.equal(badge.progress, 10);
}
{ // corrupt data is kept and a fresh journal starts; a throwing write keeps memory
  const storage = createFakeStorage();
  storage.setItem(JOURNAL_STORAGE_KEY, "{not json");
  const journal = createJournal({ storage });
  assert.equal(journal.summary().totalCount, 0);
  assert.equal(storage.getItem(JOURNAL_STORAGE_KEY + ".broken"), "{not json");
  assert.equal(journal.canSave(), true);
  storage.failOnWrite = true;
  const result = journal.recordCatch(record("hadrian-koi", 4, false, 1));
  assert.equal(result.isFirst, true);
  assert.equal(journal.canSave(), false);
  assert.equal(journal.summary().totalCount, 1);
  storage.failOnWrite = false;
  journal.recordCatch(record("hadrian-koi", 4, false, 2));
  assert.equal(journal.canSave(), true);
  // a journal from a newer version of the game is left alone: read-only here
  const newerText = JSON.stringify({ version: 9, fish: { "hadrian-koi": {} }, totalCount: 40 });
  const newer = createFakeStorage();
  newer.setItem(JOURNAL_STORAGE_KEY, newerText);
  const newerJournal = createJournal({ storage: newer });
  assert.equal(newerJournal.summary().totalCount, 0);
  assert.equal(newerJournal.canSave(), false);
  assert.equal(newer.getItem(JOURNAL_STORAGE_KEY + ".broken"), null);
  newerJournal.recordCatch(record("hadrian-koi", 4, false, 3));
  assert.equal(newerJournal.summary().totalCount, 1, "the catch still counts in memory");
  assert.equal(newer.getItem(JOURNAL_STORAGE_KEY), newerText, "the newer journal is never written over");
  newerJournal.clear();
  assert.equal(newer.getItem(JOURNAL_STORAGE_KEY), newerText);
  // an older or odd version number is still treated as broken
  const wrongVersion = createFakeStorage();
  wrongVersion.setItem(JOURNAL_STORAGE_KEY, JSON.stringify({ version: 0, fish: {} }));
  assert.equal(createJournal({ storage: wrongVersion }).summary().totalCount, 0);
  assert.ok(wrongVersion.getItem(JOURNAL_STORAGE_KEY + ".broken"));
}

// -------------------------------------------------------- 8. static checks
{
  const fishingFolder = join(siteFolder, "js/fishing");
  const files = readdirSync(fishingFolder).filter((name) => { return name.endsWith(".js"); });
  for (const required of ["fish-data.js", "rules.js", "focus-meter.js", "session.js", "journal.js", "party-wire.js"]) {
    assert.ok(files.includes(required), required + " exists");
  }
  for (const fish of FISH) {
    assert.ok(existsSync(join(siteFolder, "images/fishing/fish", fish.id + ".png")), fish.id + " has a picture: run scripts/draw-fish-pictures.mjs");
  }
  const readme = readFileSync(join(siteFolder, "vendor/three/README.md"), "utf8");
  const exportText = readme.split("## Exports")[1].split("\n").slice(1).join(" ");
  const exportNames = new Set(exportText.match(/[A-Za-z0-9_]+/g).filter((word) => { return /^[A-Z]/.test(word); }));
  exportNames.delete("Exports");
  for (const name of files) {
    const source = readFileSync(join(fishingFolder, name), "utf8");
    // Remove comments and the text inside strings so only code is checked.
    const code = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1")
      .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
      .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
    assert.ok(!/\?\.[A-Za-z_$[(]/.test(code), name + ": no optional chaining");
    assert.ok(!/\?\?/.test(code), name + ": no ??");
    assert.ok(!/=>\s*[^{\s]/.test(code), name + ": no brace-less arrow");
    assert.ok(!/!!/.test(code), name + ": no !!");
    for (const match of source.matchAll(/THREE\.([A-Za-z0-9_]+)/g)) {
      assert.ok(exportNames.has(match[1]), name + ": THREE." + match[1] + " is not in the vendored build");
    }
  }
  // Every 3D scene on the site (Destinillion, Oracles, Verity, the raid and
  // dungeon rooms, Fishing) shares the one Three.js build: each names that file, and every
  // THREE.<Name> it uses is both on the README's list and really exported.
  const bundlePath = join(siteFolder, "vendor/three/three.site.r187b.min.js");
  assert.ok(existsSync(bundlePath), "the shared Three.js build exists");
  const bundle = await import(pathToFileURL(bundlePath).href);
  const bundleNames = new Set(Object.keys(bundle));
  assert.deepEqual([...bundleNames].sort(), [...exportNames].sort(), "the README lists exactly the build's exports");
  const sceneFiles = ["js/play/destinillion-journey.js", "js/play/destinillion-bodies.js", "js/play/oracles-scene.js"];
  for (const name of readdirSync(join(siteFolder, "js/play"))) {
    if ((name.startsWith("verity-scene-") || name.startsWith("macrocosm-scene") || name.startsWith("the-vault-scene") || name.startsWith("crypt-security-scene") || name.startsWith("solve-the-riddle-scene") || name.startsWith("hexahedron-scene") || name.startsWith("shuro-chi-scene") || name.startsWith("warpriest-scene") || name.startsWith("iatros-scene") || name.startsWith("reestablish-power-scene")) && name.endsWith(".js")) {
      sceneFiles.push("js/play/" + name);
    }
  }
  assert.ok(sceneFiles.includes("js/play/verity-scene-hall.js"), "Verity's hall scene is checked");
  assert.ok(sceneFiles.includes("js/play/verity-scene-inside.js"), "Verity's inside scene is checked");
  for (const name of files) {
    sceneFiles.push("js/fishing/" + name);
  }
  for (const sceneFile of sceneFiles) {
    const source = readFileSync(join(siteFolder, sceneFile), "utf8");
    assert.ok(!source.includes("three.journey"), sceneFile + " does not name the old journey build");
    for (const match of source.matchAll(/THREE\.([A-Za-z0-9_]+)/g)) {
      assert.ok(bundleNames.has(match[1]), sceneFile + ": THREE." + match[1] + " is not exported by three.site");
    }
  }
  for (const urlFile of ["js/play/destinillion-journey.js", "js/play/oracles-scene.js", "js/play/verity-scene-common.js", "js/fishing/scene.js", "js/fishing/screen.js", "js/fishing/fish-thumbnails.js"]) {
    const source = readFileSync(join(siteFolder, urlFile), "utf8");
    assert.ok(source.includes('"/vendor/three/three.site.r187b.min.js"'), urlFile + " loads the shared build");
  }
  if (files.includes("fish-models.js")) {
    const models = await import(pathToFileURL(join(fishingFolder, "fish-models.js")).href);
    assert.deepEqual(Object.keys(models.FISH_RECIPES).sort(), FISH.map((fish) => { return fish.id; }).sort());
    for (const fish of FISH) {
      assert.ok(models.FISH_FAMILIES.includes(models.FISH_RECIPES[fish.id].family), fish.id + " family");
    }
  }
  const slotNames = ["cast", "plop", "bite", "hook", "perfect", "catch-uncommon", "catch-rare", "catch-legendary", "catch-exotic", "miss", "land", "pickup", "ambience-edz", "ambience-nessus", "ambience-throne"];
  if (files.includes("fishing-sounds.js")) {
    const sounds = await import(pathToFileURL(join(fishingFolder, "fishing-sounds.js")).href);
    assert.deepEqual(Object.keys(sounds.SOUND_SLOTS).sort(), slotNames.slice().sort());
    const soundFolder = join(siteFolder, "sounds/fishing");
    for (const slot of sounds.DELIVERED_SOUNDS) {
      assert.ok(slotNames.includes(slot), slot + " is a slot");
      assert.ok(existsSync(join(soundFolder, slot + ".mp3")), slot + ".mp3 exists");
    }
    // the water recordings (FISHING_RECORDINGS) are there, and every mp3 is
    // either one of them or a delivered slot
    const recordingFiles = Object.values(sounds.FISHING_RECORDINGS).map((recording) => { return recording.file; });
    for (const file of recordingFiles) {
      assert.ok(existsSync(join(soundFolder, file)), file + " exists");
    }
    if (existsSync(soundFolder)) {
      for (const name of readdirSync(soundFolder)) {
        if (name.endsWith(".mp3")) {
          const isListed = sounds.DELIVERED_SOUNDS.includes(name.replace(/\.mp3$/, "")) || recordingFiles.includes(name);
          assert.ok(isListed, name + " is listed");
        }
      }
    }
  }
  const registry = await import(pathToFileURL(join(siteFolder, "js/games/index.js")).href);
  assert.equal(registry.getGame("fishing"), null);
  for (const game of registry.GAMES) {
    assert.notEqual(game.id, "fishing");
  }
}

// ---------------------------------------------------------- 10. site wiring
if (process.argv.includes("--with-site")) {
  const serviceWorker = readFileSync(join(siteFolder, "sw.js"), "utf8");
  const listText = serviceWorker.split("const PRECACHE = [")[1].split("];")[0];
  const listed = new Set(listText.match(/"[^"]+"/g).map((text) => { return text.slice(1, -1); }));
  const wanted = ["/css/fishing.css", "/css/fishing-scene.css", "/images/games/fishing.webp"];
  for (const name of readdirSync(join(siteFolder, "js/fishing"))) {
    if (name.endsWith(".js")) {
      wanted.push("/js/fishing/" + name);
    }
  }
  for (const name of readdirSync(join(siteFolder, "js/fishing/ponds"))) {
    wanted.push("/js/fishing/ponds/" + name);
  }
  for (const name of readdirSync(join(siteFolder, "images/fishing"))) {
    if (name.endsWith(".webp")) {
      wanted.push("/images/fishing/" + name);
    }
  }
  for (const path of wanted) {
    assert.ok(listed.has(path), "sw.js PRECACHE lists " + path);
  }
  // The recordings and Three.js are big, so they sit in the long-lived
  // JOURNEY cache (kept once Fishing opens), not in the precache everyone
  // downloads; screen.js asks for them (soundFiles()).
  const journeyText = serviceWorker.split("const JOURNEY_FILES = new Set([")[1].split("]);")[0];
  const journeyListed = new Set(journeyText.match(/"[^"]+"/g).map((text) => { return text.slice(1, -1); }));
  const longLived = ["/vendor/three/three.site.r187b.min.js"];
  const soundFolder = join(siteFolder, "sounds/fishing");
  if (existsSync(soundFolder)) {
    for (const name of readdirSync(soundFolder)) {
      if (name.endsWith(".mp3")) {
        longLived.push("/sounds/fishing/" + name);
      }
    }
  }
  const soundsModule = await import(pathToFileURL(join(siteFolder, "js/fishing/fishing-sounds.js")).href);
  const warmed = new Set(soundsModule.soundFiles());
  for (const path of longLived) {
    assert.ok(journeyListed.has(path), "sw.js JOURNEY_FILES lists " + path);
    assert.ok(!listed.has(path), "sw.js PRECACHE leaves out the big file " + path);
    assert.ok(existsSync(join(siteFolder, path)), "long-lived file exists on disk: " + path);
    if (path.startsWith("/sounds/")) {
      assert.ok(warmed.has(path), "soundFiles() names " + path);
    }
  }
  // and the other way: every fishing file PRECACHE lists is really there,
  // so a renamed or deleted file can't leave a failing precache entry
  const fishingPrefixes = ["/js/fishing/", "/css/fishing", "/images/fishing/", "/sounds/fishing/", "/images/games/fishing"];
  for (const path of listed) {
    if (fishingPrefixes.some((prefix) => { return path.startsWith(prefix); })) {
      assert.ok(existsSync(join(siteFolder, path)), "sw.js PRECACHE entry exists on disk: " + path);
    }
  }
}

// ------------------------------------------------------------ 11. weather
{ // the timeline: the first minute is clear, nothing snaps, storms only come out of rain
  const allowedChanges = new Set(["clear>clouding", "clouding>rain", "rain>storm", "storm>rain", "rain>clearing", "clearing>clear"]);
  let rainSpells = 0;
  let stormSpells = 0;
  for (let seedNumber = 1; seedNumber <= 24; seedNumber += 1) {
    const plan = makeWeatherPlan(seeded(seedNumber * 7919));
    for (let time = 0; time <= 60000; time += 500) {
      const early = weatherAt(plan, time);
      assert.equal(early.phase, "clear", "the first minute is clear (seed " + seedNumber + ")");
      assert.equal(early.cloudiness, 0);
      assert.equal(early.wetness, 0);
      assert.equal(early.strike, null);
      assert.equal(early.catchWeather, "clear");
    }
    let previous = weatherAt(plan, 0);
    const hour = 3600000;
    for (let time = 100; time <= hour; time += 100) {
      const now = weatherAt(plan, time);
      assert.ok(Math.abs(now.cloudiness - previous.cloudiness) <= 0.01, "the sky never snaps at " + time);
      assert.ok(Math.abs(now.wetness - previous.wetness) <= 0.01, "the rain never snaps at " + time);
      assert.ok(now.cloudiness >= 0 && now.cloudiness <= 1 && now.wetness >= 0 && now.wetness <= 1);
      if (now.phase !== previous.phase) {
        assert.ok(allowedChanges.has(previous.phase + ">" + now.phase), "allowed change " + previous.phase + ">" + now.phase);
      }
      if (now.isStorm) {
        assert.ok(now.wetness >= RAIN_WETNESS - 0.0001, "a storm is always at least rain");
        assert.ok(now.cloudiness === 1);
      }
      if (now.strike !== null) {
        assert.equal(now.phase, "storm", "lightning only in a storm");
        assert.ok(now.flash >= 0 && now.flash <= 1.4);
      }
      if (now.wind.gust > 0) {
        assert.ok(now.wetness > 0, "gusts only in the rain");
      }
      assert.ok(now.wind.strength > 0.05 && now.wind.strength <= 1, "there is always some wind");
      assert.ok(now.wind.strength >= now.wind.gust * 0.7, "a gust is felt in the wind");
      const turned = Math.hypot(Math.cos(now.wind.angle) * now.wind.strength - Math.cos(previous.wind.angle) * previous.wind.strength, Math.sin(now.wind.angle) * now.wind.strength - Math.sin(previous.wind.angle) * previous.wind.strength);
      assert.ok(turned < 0.06, "the wind never snaps at " + time);
      if (now.storminess === 1) {
        assert.ok(now.wind.strength >= 0.6, "a storm blows hard");
      }
      if (now.catchWeather === "storm") {
        assert.equal(now.phase, "storm");
      }
      if (now.wetness > 0) {
        assert.ok(now.cloudiness > 0, "no rain from a clear sky");
      }
      previous = now;
    }
    // the spells keep to their lengths
    for (const spell of plan.spells) {
      if (spell.end > hour) {
        break;
      }
      if (spell.kind === "clear" && spell.start > 0) {
        const length = spell.end - spell.start;
        assert.ok(length >= WEATHER_TIMING.clearShortestMilliseconds && length <= WEATHER_TIMING.clearLongestMilliseconds, "clear spell length " + length);
      }
      if (spell.kind === "rain") {
        rainSpells += 1;
        const length = spell.leaveStart - spell.rainStart;
        assert.ok(length >= WEATHER_TIMING.rainShortestMilliseconds && length <= WEATHER_TIMING.rainLongestMilliseconds, "rain length " + length);
        assert.equal(spell.rainStart - spell.start, WEATHER_TIMING.cloudsGatherMilliseconds, "the clouds gather before the first drop");
        if (spell.storm !== null) {
          stormSpells += 1;
          assert.ok(spell.storm.start > spell.rainStart && spell.storm.end < spell.leaveStart, "the storm sits inside its rain");
        }
      }
    }
    assert.equal(plan.spells[0].kind, "clear");
    assert.ok(plan.spells[0].end >= WEATHER_TIMING.firstClearShortestMilliseconds && plan.spells[0].end <= WEATHER_TIMING.firstClearLongestMilliseconds);
  }
  assert.ok(rainSpells >= 24 * 4, "it rains a few times an hour: " + rainSpells);
  const stormShare = stormSpells / rainSpells;
  assert.ok(stormShare > 0.2 && stormShare < 0.47, "about one rain in three is a storm: " + stormShare);
}
{ // lightning keeps uwuStack's limits: strikes at least 7 s apart, thunder 0.7 to 3.5 s after
  for (let seedNumber = 1; seedNumber <= 30; seedNumber += 1) {
    const plan = makeWeatherPlan(seeded(seedNumber * 104729));
    const strikes = [];
    strikesBetween(plan, -1, 7200000, function collect(event) {
      strikes.push(event);
    });
    for (let index = 1; index < strikes.length; index += 1) {
      assert.ok(strikes[index].at - strikes[index - 1].at >= 7000, "strikes are never closer than 7 s");
    }
    for (const strike of strikes) {
      assert.equal(weatherAt(plan, strike.at).phase, "storm");
      assert.ok(strike.thunder - strike.at >= 700 && strike.thunder - strike.at <= 3500, "thunder follows its flash");
      assert.ok(strike.near >= 0 && strike.near < 1 && strike.side >= -1 && strike.side <= 1);
      assert.notEqual(weatherAt(plan, strike.at + 10).strike, null);
      assert.equal(weatherAt(plan, strike.at + FLASH_MILLISECONDS + 1).strike, null);
    }
    const rolls = [];
    thunderBetween(plan, 0, 7200000, function collect(event) {
      rolls.push(event);
    });
    for (const roll of rolls) {
      if (!roll.isFlash) {
        assert.ok(roll.near < 0.35, "plain rain's thunder is far off");
        assert.notEqual(weatherAt(plan, roll.at).phase, "storm");
        assert.ok(weatherAt(plan, roll.at).wetness > 0, "rain's thunder only while it rains");
      }
    }
    // thunderBetween in small steps finds exactly the same rolls
    let stepped = 0;
    for (let from = 0; from < 7200000; from += 250) {
      thunderBetween(plan, from, from + 250, function count() {
        stepped += 1;
      });
    }
    assert.equal(stepped, rolls.length);
  }
  assert.equal(flashOf(null), 0);
  const strike = { seed: 12345, near: 1, age: 0 };
  assert.ok(flashOf(strike) > 0.9);
  let brightest = 0;
  for (let age = 0; age < 700; age += 5) {
    const brightness = flashOf({ ...strike, age });
    assert.ok(brightness >= 0 && brightness <= 1.4);
    brightest = Math.max(brightest, brightness);
  }
  assert.ok(brightest > 1);
  assert.equal(flashOf({ ...strike, age: 650 }), 0);
}
{ // the live weather on a fake clock: events, pause, resume, and a clean stop
  const clock = createFakeClock();
  const changes = [];
  const weather = createWeather({ random: seeded(31), clock, debug: "storm", onChange: function record(snapshot) { changes.push(snapshot); } });
  const phases = [];
  const strikes = [];
  const thunders = [];
  weather.on("phase", function onPhase(change) { phases.push(change); });
  weather.on("strike", function onStrike(event) { strikes.push({ event, at: weather.currentState().elapsedMilliseconds }); });
  weather.on("thunder", function onThunder(event) { thunders.push({ event, at: weather.currentState().elapsedMilliseconds }); });
  assert.equal(weather.currentState().phase, "clear");
  assert.equal(clock.pendingCount(), 0, "nothing runs before start");
  weather.start();
  assert.ok(weather.isRunning());
  clock.advance(60000);
  assert.ok(changes.length > 100);
  assert.deepEqual(phases.map(function phaseNames(change) { return change.to; }).slice(0, 3), ["clouding", "rain", "storm"]);
  assert.equal(phases[1].announcement, "It's starting to rain.");
  assert.equal(phases[2].announcement, "A storm is rolling in.");
  assert.ok(strikes.length >= 2, "a storm has lightning: " + strikes.length);
  for (const strike of strikes) {
    assert.ok(Math.abs(strike.at - strike.event.at) < 1, "each strike fires on time");
  }
  for (const thunder of thunders) {
    assert.ok(Math.abs(thunder.at - thunder.event.thunder) < 1, "each roll of thunder fires on time");
  }
  // paused: no timers, no time passes, nothing fires
  weather.pause();
  assert.equal(clock.pendingCount(), 0, "pause stops every timer");
  const heldAt = weather.currentState().elapsedMilliseconds;
  const strikesBefore = strikes.length;
  clock.advance(120000);
  assert.equal(weather.currentState().elapsedMilliseconds, heldAt);
  assert.equal(strikes.length, strikesBefore);
  weather.resume();
  clock.advance(30000);
  assert.ok(weather.currentState().elapsedMilliseconds > heldAt + 29000);
  // a device that slept without hiding the tab jumps at most a second
  weather.pause();
  weather.resume();
  // stopped: every timer gone, clear skies, no more events, safe twice
  let stopCount = 0;
  weather.on("stop", function onStop() { stopCount += 1; });
  weather.stop();
  weather.stop();
  assert.equal(stopCount, 1);
  assert.equal(clock.pendingCount(), 0, "stop leaves no timers");
  assert.equal(weather.currentState().phase, "clear");
  assert.equal(weather.currentState().wetness, 0);
  assert.equal(weather.isRunning(), false);
  const changesAfterStop = changes.length;
  clock.advance(600000);
  assert.equal(changes.length, changesAfterStop, "nothing after stop");
  weather.start();
  assert.equal(clock.pendingCount(), 0, "a stopped weather never starts again");
}
{ // connectWeather hands the weather to the session, the sounds, the screen reader and the scene
  const clock = createFakeClock();
  const weather = createWeather({ random: seeded(8), clock, debug: "storm" });
  const calls = { weather: [], sound: [], thunder: [], announced: [], scene: [] };
  const fakeSession = { setWeather(kind) { calls.weather.push(kind); } };
  const fakeSounds = { setWeatherSound(levels) { calls.sound.push(levels); }, playThunder(event) { calls.thunder.push(event); } };
  const fakePondView = { announceWeather(text) { calls.announced.push(text); } };
  const fakeScene = { setWeather(value) { calls.scene.push(value); } };
  const disconnect = connectWeather(weather, { session: fakeSession, sounds: fakeSounds, pondView: fakePondView, getScene() { return fakeScene; } });
  assert.deepEqual(calls.scene, [weather]);
  weather.start();
  clock.advance(40000);
  assert.ok(calls.weather.includes("rain") && calls.weather.includes("storm"));
  assert.deepEqual(calls.announced, ["It's starting to rain.", "A storm is rolling in."]);
  assert.ok(calls.thunder.length > 0);
  assert.ok(calls.sound.some(function isStormy(levels) { return levels.storm > 0.9 && levels.rainLevel === 1; }));
  disconnect();
  weather.stop();
  assert.deepEqual(calls.sound[calls.sound.length - 1], { rainLevel: 0, storm: 0, gust: 0 });
  assert.equal(calls.weather[calls.weather.length - 1], "clear");
  assert.equal(calls.scene[calls.scene.length - 1], null);
  assert.equal(clock.pendingCount(), 0);
  // parts that do not have the weather calls yet are simply skipped
  const bare = createWeather({ random: seeded(9), clock, debug: "rain" });
  const disconnectBare = connectWeather(bare, { session: {}, sounds: {}, pondView: {}, getScene() { return {}; } });
  bare.start();
  clock.advance(20000);
  disconnectBare();
  bare.stop();
}
{ // a pond's weather: the same for everybody, different at each pond, and no seam between its stretches
  const start = Date.UTC(2026, 11, 22, 3, 20);
  // Somebody who has been there since yesterday, and somebody who has just come.
  const early = makePondWeatherPlan("edz");
  weatherAt(early, start - 20 * 3600000);
  for (let time = start; time < start + 13 * 3600000; time += 1234) {
    const late = makePondWeatherPlan("edz");
    assert.deepEqual(weatherAt(late, time), weatherAt(early, time));
    time += 60000;
  }
  const phasesAt = function phasesAt(pondId) {
    const plan = makePondWeatherPlan(pondId);
    let text = "";
    for (let time = start; time < start + 6 * 3600000; time += 60000) {
      text += weatherAt(plan, time).phase[0];
    }
    return text;
  };
  assert.notEqual(phasesAt("edz"), phasesAt("nessus"));
  assert.notEqual(phasesAt("edz"), phasesAt("throne-world"));
  assert.notEqual(phasesAt("nessus"), phasesAt("throne-world"));
  let rainy = 0;
  let stormy = 0;
  let looks = 0;
  let busyLooks = 0;
  let busyWet = 0;
  let busyStormy = 0;
  let hasTurned = false;
  for (const pondId of ["edz", "nessus", "throne-world"]) {
    const plan = makePondWeatherPlan(pondId);
    const firstBlock = Math.floor(start / BLOCK_MILLISECONDS);
    for (let block = firstBlock; block < firstBlock + 40; block += 1) {
      const seam = block * BLOCK_MILLISECONDS + BLOCK_START_MILLISECONDS;
      const isBusy = isActivePond(pondId, seam);
      assert.equal(isActivePond(pondId, seam + BLOCK_MILLISECONDS - 1), isBusy, "busy or not for a whole stretch");
      let previous = weatherAt(plan, seam - 70000);
      const windBefore = previous.wind.angle;
      for (let time = seam - 69900; time <= seam + 70000; time += 100) {
        const now = weatherAt(plan, time);
        assert.equal(now.elapsedMilliseconds, time);
        if (Math.abs(time - seam) < 60000) {
          assert.equal(now.phase, "clear", "clear around a seam");
        }
        const turned = Math.hypot(Math.cos(now.wind.angle) * now.wind.strength - Math.cos(previous.wind.angle) * previous.wind.strength, Math.sin(now.wind.angle) * now.wind.strength - Math.sin(previous.wind.angle) * previous.wind.strength);
        assert.ok(turned < 0.06, "the wind never snaps at a seam");
        previous = now;
      }
      if (Math.abs(previous.wind.angle - windBefore) > 2) {
        hasTurned = true;
      }
      for (let time = seam; time < seam + BLOCK_MILLISECONDS; time += 10000) {
        const kind = weatherAt(plan, time).catchWeather;
        looks += 1;
        if (isBusy) {
          busyLooks += 1;
        }
        if (isBusy && kind !== "clear") {
          busyWet += 1;
        }
        if (isBusy && kind === "storm") {
          busyStormy += 1;
        }
        if (kind === "rain") {
          rainy += 1;
        }
        if (kind === "storm") {
          stormy += 1;
        }
      }
    }
    assert.ok(plan.blocks.size <= 3, "old stretches are let go");
  }
  assert.ok(hasTurned, "the wind doesn't always blow the same way");
  assert.ok(rainy / looks > 0.15 && rainy / looks < 0.45, "it rains a fair share of the day: " + rainy / looks);
  assert.ok(stormy / looks > 0.02 && stormy / looks < 0.15, "and storms now and then: " + stormy / looks);
  // Thunder and lightning: found the same however the time is cut up, also across a seam.
  const whole = [];
  const cut = [];
  const quietLooks = looks - busyLooks;
  const shares = { busyWet: busyWet / busyLooks, quietWet: (rainy + stormy - busyWet) / quietLooks, busyStormy: busyStormy / busyLooks, quietStormy: (stormy - busyStormy) / quietLooks };
  assert.ok(shares.busyWet > shares.quietWet * 1.3, "wetter where the fish are: " + JSON.stringify(shares));
  assert.ok(shares.busyStormy > shares.quietStormy * 1.6, "and stormier: " + JSON.stringify(shares));
  const from = start - ((start - BLOCK_START_MILLISECONDS) % BLOCK_MILLISECONDS) - 1800000;
  thunderBetween(makePondWeatherPlan("nessus"), from, from + 8 * 3600000, function collect(event) { whole.push(event); });
  const cutPlan = makePondWeatherPlan("nessus");
  for (let time = from; time < from + 8 * 3600000; time += 700) {
    thunderBetween(cutPlan, time, Math.min(time + 700, from + 8 * 3600000), function collect(event) { cut.push(event); });
  }
  assert.ok(whole.length > 5);
  assert.deepEqual(cut, whole);
  const strikes = [];
  strikesBetween(cutPlan, from, from + 24 * 3600000, function collect(event) { strikes.push(event); });
  assert.ok(strikes.length > 3);
  for (const strike of strikes) {
    assert.equal(weatherAt(cutPlan, strike.at).phase, "storm");
    assert.equal(weatherAt(cutPlan, strike.at + 5).strike.seed, strike.seed);
    assert.equal(weatherAt(cutPlan, strike.at + 5).strike.age, 5);
  }
}
{ // two players at a pond: every strike and roll of thunder at the same moment, whenever they came
  const plan = makePondWeatherPlan("throne-world");
  let stormAt = Date.UTC(2026, 11, 22);
  while (weatherAt(plan, stormAt).storminess < 1) {
    stormAt += 1000;
  }
  const watch = function watch(arrivesAt) {
    const clock = createFakeClock();
    clock.advance(arrivesAt - clock.now());
    const seen = { heard: [], announced: [], phases: [] };
    const weather = createWeather({ pondId: "throne-world", clock });
    for (const name of ["strike", "thunder"]) {
      weather.on(name, function onEvent(event) {
        seen.heard.push(name + " " + event.seed + " " + clock.now());
      });
    }
    weather.on("phase", function onPhase(change) { seen.announced.push(change.announcement); seen.phases.push(change.to); });
    weather.start();
    return { clock, weather, seen };
  };
  const first = watch(stormAt - 120000);
  const second = watch(stormAt);
  assert.deepEqual(second.seen.announced, ["There's a storm here right now."]);
  assert.equal(second.weather.currentState().phase, "storm", "straight into the storm");
  first.clock.advance(120000);
  first.seen.heard.length = 0;
  first.clock.advance(10000);
  second.clock.advance(10000);
  first.seen.heard.length = 0;
  second.seen.heard.length = 0;
  first.clock.advance(600000);
  second.clock.advance(600000);
  assert.ok(first.seen.heard.length > 0);
  assert.deepEqual(second.seen.heard, first.seen.heard);
  assert.deepEqual(first.weather.currentState(), second.weather.currentState());
  // A hidden tab misses what happened, and is back in step at once.
  second.weather.pause();
  assert.equal(second.clock.pendingCount(), 0);
  second.seen.heard.length = 0;
  first.clock.advance(5400000);
  second.clock.advance(5400000);
  second.weather.resume();
  assert.ok(second.seen.heard.length <= 1, "no burst of thunder");
  assert.deepEqual(second.weather.currentState(), first.weather.currentState());
  first.seen.heard.length = 0;
  first.clock.advance(4000);
  second.clock.advance(4000);
  first.seen.heard.length = 0;
  second.seen.heard.length = 0;
  first.clock.advance(3 * 3600000);
  second.clock.advance(3 * 3600000);
  assert.ok(first.seen.heard.length > 0);
  assert.deepEqual(second.seen.heard, first.seen.heard);
  first.weather.stop();
  second.weather.stop();
}
{ // the shared time arrives late, and puts a clock that was ten minutes out right, either way
  for (const wrongBy of [600000, -600000]) {
    const clock = createFakeClock();
    const plan = makePondWeatherPlan("edz");
    let stormAt = Date.UTC(2026, 11, 22);
    while (weatherAt(plan, stormAt).storminess < 1) {
      stormAt += 1000;
    }
    clock.advance(stormAt - clock.now());
    let offset = wrongBy;
    const heard = [];
    const weather = createWeather({ pondId: "edz", clock: { ...clock, now() { return clock.now() + offset; } } });
    weather.on("strike", function onStrike(event) { heard.push(event.at); });
    weather.start();
    clock.advance(3000);
    offset = 0;
    clock.advance(1000);
    heard.length = 0;
    const from = clock.now();
    clock.advance(100000);
    const expected = [];
    strikesBetween(plan, from, clock.now(), function collect(event) { expected.push(event.at); });
    assert.deepEqual(heard, expected, "lightning on time again");
    assert.deepEqual(weather.currentState(), weatherAt(plan, clock.now()));
    weather.stop();
  }
}
{ // the shared clock itself
  let device = 5000000;
  let steady = 0;
  let asked = 0;
  let wait = 100;
  let isDown = false;
  const siteAhead = 90000;
  const pass = function pass(milliseconds) { device += milliseconds; steady += milliseconds; };
  let siteOffset = siteAhead;
  const clock = createSharedClock({
    async askForTime() {
      asked += 1;
      if (isDown) {
        throw new Error("offline");
      }
      pass(wait / 2);
      const now = device + siteOffset;
      pass(wait / 2);
      wait = 100;
      return now;
    },
    deviceNow() { return device; },
    steadyNow() { return steady; },
  });
  assert.equal(clock.now(), device, "the device's own clock until the answer comes");
  await Promise.all([clock.check(), clock.check()]);
  assert.equal(asked, 1, "asked once for both");
  assert.equal(clock.now(), device + siteAhead);
  await clock.check();
  assert.equal(asked, 1, "and not again for a while");
  pass(31 * 60000);
  wait = 2000;
  await clock.check();
  assert.equal(asked, 3, "a slow answer is asked for again");
  assert.equal(clock.now(), device + siteAhead);
  // The device puts its own clock right.
  device += siteAhead;
  siteOffset = 0;
  await clock.check();
  assert.equal(clock.now(), device);
  // No connection: the last known time goes on, and it isn't asked for all the time.
  isDown = true;
  pass(31 * 60000);
  asked = 0;
  await clock.check();
  await clock.check();
  assert.equal(asked, 1);
  assert.equal(clock.now(), device);
  pass(31000);
  await clock.check();
  assert.equal(asked, 2);
  // The server's side.
  const reply = { headers: {}, setHeader(name, value) { this.headers[name] = value; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
  timeHandler({ method: "GET" }, reply);
  assert.equal(reply.code, 200);
  assert.equal(reply.headers["Cache-Control"], "no-store");
  assert.ok(Math.abs(reply.body.now - Date.now()) < 1000);
  timeHandler({ method: "POST" }, reply);
  assert.equal(reply.code, 405);
}
{ // debug modes, sound levels and the words for screen readers
  const storage = createFakeStorage();
  assert.equal(readWeatherDebug(storage), null);
  storage.setItem(WEATHER_DEBUG_STORAGE_KEY, "storm");
  assert.equal(readWeatherDebug(storage), "storm");
  storage.setItem(WEATHER_DEBUG_STORAGE_KEY, "hurricane");
  assert.equal(readWeatherDebug(storage), null);
  assert.equal(readWeatherDebug(null), null);
  assert.deepEqual(weatherTimingFor(null), WEATHER_TIMING);
  assert.equal(weatherTimingFor("fast").clearShortestMilliseconds, WEATHER_TIMING.clearShortestMilliseconds / 10);
  const rainOnly = makeWeatherPlan(seeded(4), weatherTimingFor("rain"));
  for (let time = 0; time < 1800000; time += 1000) {
    assert.notEqual(weatherAt(rainOnly, time).phase, "storm");
  }
  assert.equal(weatherAt(rainOnly, 12000).phase, "rain", "debug rain starts within seconds");
  const stormy = makeWeatherPlan(seeded(4), weatherTimingFor("storm"));
  assert.equal(weatherAt(stormy, 20000).phase, "storm", "debug storm starts within seconds");
  assert.equal(spellAt(stormy, 20000).kind, "rain");
  assert.deepEqual(weatherSoundLevels({ wetness: 0.3, storminess: 0 }), { rainLevel: 0.5, storm: 0, gust: 0 });
  assert.deepEqual(weatherSoundLevels({ wetness: 1, storminess: 1, wind: { strength: 0.9, angle: 0, gust: 0.4 } }), { rainLevel: 1, storm: 1, gust: 0.4 });
  assert.equal(weatherAnnouncement("clear", "clouding"), null);
  assert.equal(weatherAnnouncement("clouding", "rain"), "It's starting to rain.");
  assert.equal(weatherAnnouncement("rain", "storm"), "A storm is rolling in.");
  assert.equal(weatherAnnouncement("rain", "clearing"), "The rain has cleared.");
  assert.equal(weatherAnnouncement("clearing", "clear"), null);
  // Vex weather: dripping milk and electric storms, with a roof at the Well only.
  assert.equal(weatherAnnouncement("clouding", "rain", true, true), "Vex milk's starting to drip from the roof.");
  assert.equal(weatherAnnouncement("clouding", "rain", true, false), "Vex milk's starting to drip from above.");
  assert.equal(arrivalAnnouncement("rain", true, true), "Vex milk's dripping from the roof right now.");
  assert.equal(arrivalAnnouncement("rain", true, false), "Vex milk's dripping from above right now.");
  assert.equal(arrivalAnnouncement("storm", true, false), "Sparks are flying here right now.");
  assert.equal(arrivalAnnouncement("rain"), "It's raining here right now.");
  assert.equal(weatherAnnouncement("rain", "storm", true), "Sparks are starting to fly.");
  // In any other cave the weather is outside.
  assert.equal(weatherAnnouncement("clouding", "rain", false, true), "It's starting to rain outside, and some of it's coming through the roof.");
  assert.equal(weatherAnnouncement("rain", "storm", false, true), "A storm is rolling in outside the cave.");
  assert.equal(weatherAnnouncement("storm", "rain", false, true), "The storm outside is passing. Just rain coming through the roof now.");
  assert.equal(weatherAnnouncement("rain", "clearing", false, true), "The rain outside has stopped.");
  assert.equal(weatherAnnouncement("clear", "clouding", false, true), null);
  assert.equal(arrivalAnnouncement("rain", false, true), "It's raining outside right now, and some of it's coming through the roof.");
  assert.equal(arrivalAnnouncement("storm", false, true), "There's a storm outside the cave right now.");
  assert.equal(arrivalAnnouncement("clear", false, true), null);
  assert.equal(weatherAnnouncement("clear", "clouding", true), null);
  assert.equal(isUndergroundPond("well-of-infinitude"), true);
  assert.equal(isUndergroundPond("sunken-lair"), true);
  assert.equal(isUndergroundPond("edz"), false);
  assert.deepEqual(PONDS.filter((pond) => { return isIndoorPond(pond.id); }).map((pond) => { return pond.id; }), ["neomuna-pouka-pond"]);
  assert.equal(isUndergroundPond("neomuna-pouka-pond"), true, "indoors there is a roof as well");
  assert.equal(isUndergroundPond("nessus"), false, "the Cistern has a sky");
  for (const pond of PONDS) {
    const isVex = ["nessus", "well-of-infinitude", "sanctified-mind"].includes(pond.id);
    assert.equal(hasVexWeather(pond.id), isVex, pond.id);
    // The catch card and the journal say the same.
    if (isVex) {
      assert.equal(catchWeatherText("rain", pond.id), "Caught in dripping Vex milk");
      assert.equal(catchWeatherText("storm", pond.id), "Caught in an electric storm");
      assert.equal(firstWeatherText("rain", pond.id), "In dripping Vex milk");
      assert.equal(firstWeatherText("storm", pond.id), "In an electric storm");
    } else if (isIndoorPond(pond.id)) {
      for (const weather of ["clear", "rain", "storm"]) {
        assert.equal(firstWeatherText(weather, pond.id), undefined, "the journal says nothing about weather indoors");
      }
    } else {
      assert.equal(catchWeatherText("rain", pond.id), "Caught in the rain");
      assert.equal(catchWeatherText("storm", pond.id), "Caught in a thunderstorm");
      assert.equal(firstWeatherText("rain", pond.id), "In the rain");
      assert.equal(firstWeatherText("storm", pond.id), "In a thunderstorm");
    }
    assert.equal(catchWeatherText("clear", pond.id), "");
  }
  // Indoors there is no weather at all: no cloud, rain, storm, thunder or wind, on any day.
  const indoorPlan = makePondWeatherPlan("neomuna-pouka-pond");
  const firstDay = Date.UTC(2026, 11, 23);
  const threeDays = 3 * 24 * 60 * 60000;
  for (let since = 0; since < threeDays; since += 7 * 60000) {
    assert.deepEqual(weatherAt(indoorPlan, firstDay + since), clearWeather(firstDay + since));
  }
  const heardIndoors = [];
  thunderBetween(indoorPlan, firstDay, firstDay + threeDays, (event) => { heardIndoors.push(event); });
  strikesBetween(indoorPlan, firstDay, firstDay + threeDays, (event) => { heardIndoors.push(event); });
  assert.deepEqual(heardIndoors, []);
  assert.equal(firstWeatherText("clear", "nessus"), "Clear skies");
  assert.equal(firstWeatherText("clear", "well-of-infinitude"), "Clear and calm");
  assert.equal(firstWeatherText("clear", "sunken-lair"), "Clear and calm");
  assert.equal(firstWeatherText(undefined, "nessus"), undefined, "an older journal doesn't know");
}
{ // the catch odds: clear exactly as before, rain and storms lean rarer, every total still 100%
  for (const isPerfect of [false, true]) {
    for (let tier = 0; tier <= 5; tier += 1) {
      const before = rarityOdds({ isPerfect, focusTier: tier });
      assert.deepEqual(rarityOdds({ isPerfect, focusTier: tier, weather: "clear" }), before, "clear is unchanged");
      assert.deepEqual(rarityOdds({ isPerfect, focusTier: tier, weather: "fog" }), before, "unknown weather counts as clear");
      const rain = rarityOdds({ isPerfect, focusTier: tier, weather: "rain" });
      const storm = rarityOdds({ isPerfect, focusTier: tier, weather: "storm" });
      for (const odds of [rain, storm]) {
        assert.equal(odds.uncommon + odds.rare + odds.legendary + odds.exotic, 10000, "100% in all weather");
        assert.ok(odds.uncommon > 0);
      }
      const rarePlus = function rarePlusOf(odds) { return odds.rare + odds.legendary + odds.exotic; };
      assert.ok(rarePlus(before) < rarePlus(rain) && rarePlus(rain) < rarePlus(storm), "rain, then storms, bring rarer fish");
      assert.ok(before.exotic < rain.exotic && rain.exotic < storm.exotic);
      assert.ok(before.legendary < rain.legendary && rain.legendary < storm.legendary);
      // modest: at most 7 points of Rare or better
      assert.ok(rarePlus(storm) - rarePlus(before) <= 700);
    }
  }
  for (const shift of Object.values(WEATHER_SHIFT)) {
    assert.equal(shift.uncommon + shift.rare + shift.legendary + shift.exotic, 0);
  }
  assert.deepEqual(rarityOdds({ isPerfect: false, focusTier: 0, weather: "storm" }), { uncommon: 4850, rare: 4050, legendary: 970, exotic: 130 });
  assert.equal(cleanCatchWeather("storm"), "storm");
  assert.equal(cleanCatchWeather(undefined), "clear");
  // measured: a storm really does roll more Exotics
  const counts = { clear: 0, storm: 0 };
  for (const weather of ["clear", "storm"]) {
    const random = seeded(4242);
    for (let roll = 0; roll < 200000; roll += 1) {
      if (rollRarity(random, { isPerfect: false, focusTier: 0, weather }) === "exotic") {
        counts[weather] += 1;
      }
    }
  }
  assert.ok(counts.storm > counts.clear * 2, "storm exotics " + counts.storm + " vs clear " + counts.clear);
  // the same draws give the same clear catch as before weather existed
  assert.deepEqual(rollCatch(seeded(5), { pondId: "nessus", isPerfect: true, focusTier: 2 }), rollCatch(seeded(5), { pondId: "nessus", isPerfect: true, focusTier: 2, weather: "clear" }));
  assert.equal(rollCatch(seeded(5), { pondId: "edz", isPerfect: false, focusTier: 0, weather: "rain" }).weather, "rain");
}
{ // the session carries the weather onto the catch, and the journal keeps the first one
  const clock = createFakeClock();
  const session = new FishingSession({ pondId: "edz", clock, wallClock() { return 5; }, random: scripted([0.0, 0.5, 0.5, 0.5]) });
  const caught = [];
  session.on("catch", function onCatch(details) { caught.push(details.catchRecord); });
  session.setWeather("storm");
  castToBite(session, clock);
  clock.advance(4000);
  session.press();
  assert.equal(caught[0].weather, "storm");
  session.setWeather("nonsense");
  assert.equal(session.weather, "clear");
  session.destroy();

  const storage = createFakeStorage();
  const journal = createJournal({ storage });
  journal.recordCatch({ ...record("hadrian-koi", 3, false, 10), weather: "rain" });
  journal.recordCatch({ ...record("hadrian-koi", 4, false, 20), weather: "storm" });
  journal.recordCatch(record("galliard-trevally", 4, false, 30));
  assert.equal(journal.entryFor("hadrian-koi").firstWeather, "rain", "the first catch's weather is kept");
  assert.equal(journal.entryFor("galliard-trevally").firstWeather, null, "no weather given: not known");
  assert.equal(createJournal({ storage }).entryFor("hadrian-koi").firstWeather, "rain", "it is saved");
  // a tab still on the game from before the weather rewrites the journal
  // without firstWeather; the separate copy brings it back
  const stripped = JSON.parse(storage.getItem(JOURNAL_STORAGE_KEY));
  delete stripped.fish["hadrian-koi"].firstWeather;
  storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(stripped));
  assert.equal(createJournal({ storage }).entryFor("hadrian-koi").firstWeather, "rain", "an older tab's save doesn't lose the weather");
  // but not for a fish caught afresh after the journal was started over
  stripped.fish["hadrian-koi"].firstCaughtAt = 999;
  storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(stripped));
  assert.equal(createJournal({ storage }).entryFor("hadrian-koi").firstWeather, null, "a stale copy is ignored");
  storage.setItem(JOURNAL_WEATHER_STORAGE_KEY, "not json");
  assert.equal(createJournal({ storage }).entryFor("hadrian-koi").firstWeather, null, "an unreadable copy is ignored");
  // a journal saved before there was weather still loads, its fish with no first weather
  const older = createFakeStorage();
  older.setItem(JOURNAL_STORAGE_KEY, JSON.stringify({ version: 1, fish: { "hadrian-koi": { count: 2, heaviestKilograms: 9, firstCaughtAt: 1, lastCaughtAt: 2, largeCount: 0, perfectCount: 1, ponds: ["edz"] } }, totalCount: 2, largeCount: 0, perfectCount: 1 }));
  const olderJournal = createJournal({ storage: older });
  assert.equal(olderJournal.summary().totalCount, 2);
  assert.equal(olderJournal.entryFor("hadrian-koi").count, 2);
  assert.equal(olderJournal.entryFor("hadrian-koi").firstWeather, null);
  olderJournal.recordCatch({ ...record("hadrian-koi", 3, false, 50), weather: "storm" });
  assert.equal(olderJournal.entryFor("hadrian-koi").firstWeather, null, "a later catch is not the first");
  // a stored weather we do not know is dropped
  older.setItem(JOURNAL_STORAGE_KEY, JSON.stringify({ version: 1, fish: { "hadrian-koi": { count: 1, ponds: [], firstWeather: "hail" } }, totalCount: 1 }));
  assert.equal(createJournal({ storage: older }).entryFor("hadrian-koi").firstWeather, null);
}

// ---------------------------------------------------- 11b. screenshots
{ // what the band says, and that it always fits
  const date = new Date(2026, 11, 3, 9, 5, 7);
  assert.equal(dayText(date), "3 Dec 2026");
  assert.equal(pictureFileName("Valley, Eternity", date), "destiny-corridors-valley-eternity-2026-12-03-090507.png");
  const details = { playerName: "Augy", pondName: "The Cistern", place: "Nessus", weather: "In the rain", fishCount: 4, date };
  assert.deepEqual(bandWords(details), ["Augy", "The Cistern  ·  Nessus  ·  In the rain", "3 Dec 2026  ·  4 fish this trip"]);
  // No name set, indoors, nothing caught.
  assert.deepEqual(bandWords({ playerName: "", pondName: "Pouka Pond", place: "Neomuna", weather: undefined, fishCount: 0, date }), ["Pouka Pond", "Neomuna", "3 Dec 2026"]);
  // A pen that takes every letter to be half as wide as it is tall.
  const pen = { font: "", measureText(text) { return { width: text.length * 0.5 * Number(this.font.match(/(\d+)px/)[1]) }; } };
  for (const [width, height] of [[3840, 2160], [2160, 3840], [1700, 3500], [3840, 1646], [900, 700]]) {
    for (const playerName of ["", "Augy", "W".repeat(40)]) {
      const plan = layOutBand(pen, width, height, bandWords({ ...details, playerName }), "corridors.uwuapps.org");
      assert.equal(plan.top + plan.bandHeight, height);
      assert.ok(plan.bandHeight > 0 && plan.bandHeight < height * 0.3, "the band leaves room for the pond");
      let room = width - plan.padding * 2;
      if (plan.isBeside) {
        room -= plan.padding + plan.iconSize + plan.iconGap + plan.cornerTextWidth;
      }
      for (const row of plan.rows) {
        assert.ok(row.text.length * 0.5 * row.size <= room, "every line fits");
      }
    }
  }
}

// ---------------------------------------------------- 12. increased activity
{ // three ponds at a time, others at each 17:00 UTC reset, every pond in turn
  const reset = Date.UTC(2026, 11, 22, 17);
  const day = 86400000;
  assert.equal(nextActivityChange(reset - 1), reset);
  assert.equal(nextActivityChange(reset), reset + day);
  for (let index = 0; index < 400; index += 1) {
    const start = reset + index * day;
    const today = activePondIds(start);
    assert.equal(today.length, 3);
    assert.equal(new Set(today).size, 3, "three different ponds a day");
    for (const pondId of today) {
      assert.ok(pondById(pondId) !== null && isActivePond(pondId, start));
    }
    assert.deepEqual(activePondIds(start + day - 1), today, "the same ponds all day");
    for (const tomorrow of activePondIds(start + day)) {
      assert.ok(!today.includes(tomorrow), "never busy two days running");
    }
    const ahead = new Set(PONDS.map((other, daysAhead) => { return activePondIds(start + daysAhead * day)[0]; }));
    assert.equal(ahead.size, PONDS.length, "every pond gets a day before the list comes round again");
  }
  const threes = new Set(Array.from({ length: PONDS.length * 4 }, (nothing, index) => { return activePondIds(reset + index * day).join(); }));
  assert.equal(threes.size, PONDS.length * 4, "a new three every day for weeks");
  for (const early of [5, -day * 7]) {
    assert.ok(activePondIds(early).every((id) => { return pondById(id) !== null; }));
  }
}
{ // the odds lean rarer, still add up, and never run out of Uncommon even with everything stacked
  assert.equal(Object.values(ACTIVITY_SHIFT).reduce((sum, part) => { return sum + part; }, 0), 0);
  for (const isPerfect of [false, true]) {
    for (const weather of ["clear", "rain", "storm"]) {
      for (let focusTier = 0; focusTier <= 5; focusTier += 1) {
        const usual = rarityOdds({ isPerfect, focusTier, weather });
        const busy = rarityOdds({ isPerfect, focusTier, weather, isActive: true });
        assert.deepEqual(rarityOdds({ isPerfect, focusTier, weather, isActive: false }), usual);
        assert.equal(busy.uncommon + busy.rare + busy.legendary + busy.exotic, 10000);
        assert.ok(busy.uncommon > 0 && busy.rare > usual.rare && busy.legendary > usual.legendary && busy.exotic > usual.exotic);
      }
    }
  }
  assert.deepEqual(rarityOdds({ isPerfect: false, focusTier: 0, isActive: true }), { uncommon: 5000, rare: 3950, legendary: 940, exotic: 110 });
  assert.equal(rollBiteDelay(() => { return 0; }, true), 4000 * ACTIVITY_BITE_SCALE);
  assert.equal(rollBiteDelay(() => { return 0.9999999999; }, true), 14000 * ACTIVITY_BITE_SCALE);
}
{ // more people at a pond bring rarer fish, a storm on top of that doubles it, and Uncommon never runs out
  assert.equal(Object.values(CROWD_SHIFT).reduce((sum, part) => { return sum + part; }, 0), 0);
  for (const isPerfect of [false, true]) {
    for (const weather of ["clear", "storm"]) {
      for (const focusTier of [0, 5]) {
        for (const isActive of [false, true]) {
          let before = rarityOdds({ isPerfect, focusTier, weather, isActive });
          assert.deepEqual(rarityOdds({ isPerfect, focusTier, weather, isActive, guardianCount: 1 }), before, "alone nothing changes");
          for (let guardianCount = 2; guardianCount <= CROWD_MOST; guardianCount += 1) {
            const odds = rarityOdds({ isPerfect, focusTier, weather, isActive, guardianCount });
            assert.ok(odds.uncommon > 0 && odds.uncommon < before.uncommon && odds.rare > before.rare && odds.legendary > before.legendary && odds.exotic > before.exotic);
            assert.equal(Object.values(odds).reduce((sum, part) => { return sum + part; }, 0), 10000);
            before = odds;
          }
          assert.deepEqual(rarityOdds({ isPerfect, focusTier, weather, isActive, guardianCount: 500 }), before, "a crowd is a crowd");
        }
      }
    }
  }
  for (const guardianCount of [undefined, null, NaN, -3, "6"]) {
    assert.deepEqual(rarityOdds({ isPerfect: false, focusTier: 0, guardianCount }), rarityOdds({ isPerfect: false, focusTier: 0 }));
  }
  const alone = rarityOdds({ isPerfect: false, focusTier: 0 }).uncommon;
  const inStorm = alone - rarityOdds({ isPerfect: false, focusTier: 0, weather: "storm" }).uncommon;
  const inStormTogether = alone - rarityOdds({ isPerfect: false, focusTier: 0, weather: "storm", guardianCount: 5 }).uncommon;
  assert.ok(inStormTogether >= inStorm * 2, "a storm with a crowd is worth two storms");
}
{ // the session follows it: a quicker bite at the busy pond, and the usual wait once the reset has passed
  let time = Date.UTC(2026, 11, 22, 16, 59);
  const pondId = activePondIds(time)[0];
  const clock = createFakeClock();
  const session = new FishingSession({ pondId, clock, wallClock() { return time; }, random: scripted([0]) });
  assert.equal(session.isActivePond(), true);
  castToBite(session, clock);
  clock.advance(2400);
  assert.equal(session.getSnapshot().state, "bite", "a bite after 2.4 seconds, not 4");
  session.reelIn("test");
  time += 60000;
  assert.equal(session.isActivePond(), false);
  castToBite(session, clock);
  clock.advance(3999);
  assert.equal(session.getSnapshot().state, "waiting");
  clock.advance(1);
  assert.equal(session.getSnapshot().state, "bite");
  session.destroy();
  // the odds follow it too: the same Perfect Catch draw is Uncommon at a quiet pond and Rare at the busy one
  const rarities = [];
  for (const [pond, wait] of [[pondId, 4000], [activePondIds(time)[0], 2400]]) {
    const otherClock = createFakeClock();
    const other = new FishingSession({ pondId: pond, clock: otherClock, wallClock() { return time; }, random: scripted([0, 0.32, 0.5, 0.5]) });
    other.on("catch", function onCatch(details) { rarities.push(details.catchRecord.rarity); });
    castToBite(other, otherClock);
    otherClock.advance(wait);
    other.press();
    other.destroy();
  }
  assert.deepEqual(rarities, ["uncommon", "rare"]);
}

/* 13. The shore: the beach, its waves and the rain that lands there. */

{ // the beach climbs steadily from under the water to the level bank, and never jumps
  assert.equal(beachHeight(0), 0);
  assert.ok(Math.abs(beachHeight(-BEACH_LENGTH) - BEACH_RISE) < 1e-9 && Math.abs(beachHeight(99) + SHELF_DROP) < 1e-9);
  for (let inward = -2; inward < 2; inward += 0.05) {
    assert.ok(beachHeight(inward) >= beachHeight(inward + 0.05) && beachHeight(inward) - beachHeight(inward + 0.05) < 0.03);
  }
}
for (const pond of PONDS) { // the ground and the water agree on the shore at every pond, and the fish still lies on level ground
  const look = WATER_LOOKS[pond.id];
  const outline = { centreX: look.pondCentre[0], centreZ: look.pondCentre[1], radiusX: look.pondRadii[0], radiusZ: look.pondRadii[1], seed: look.pondSeed };
  let lake = {};
  if (PLACE_LOOKS[pond.id] !== undefined && PLACE_LOOKS[pond.id].scene.lake !== undefined) {
    lake = { lake: PLACE_LOOKS[pond.id].scene.lake };
  }
  const field = makeHeightField({ seed: look.pondSeed, pondDepth: 3, hillHeight: 4, bumpHeight: 0.4, ...lake });
  for (let pointX = -30; pointX <= 30; pointX += 1.5) {
    for (let pointZ = 0; pointZ >= -46; pointZ -= 0.5) {
      const inward = shoreInward(pointX, pointZ, outline);
      assert.equal(field.shoreDistance(pointX, pointZ), -inward);
      if (inward > 0.05) {
        assert.ok(field.heightAt(pointX, pointZ) < WATER_LEVEL, "the bed is under the water");
      }
    }
  }
  for (let pointX = -1; pointX <= 1; pointX += 0.25) {
    assert.ok(Math.abs(field.heightAt(pointX, -2.3)) < 0.02, "level where the fish lies");
    // Joined smoothly to the oval, so the edge is where the line says or a little nearer in.
    assert.ok(shoreInward(pointX, nearLineAt(pointX, look.pondSeed) + 0.02, outline) < 0);
  }
  // the highest wave in the wildest storm still stops short of the level bank
  const wildest = 1 + 0.9 + 1.7 + 0.5;
  assert.ok(look.shoreWave[2] * shoreWeatherScale(wildest) + 0.04 < BEACH_LENGTH);
  assert.ok(shoreCrestScale(wildest) > 2.5, "a storm's waves are much taller");
  assert.equal(shoreCrestScale(1), 1);
  for (let index = 0; index < 50; index += 1) {
    const size = shoreWaveSize(index, look.pondSeed);
    assert.ok(size >= 0.6 && size <= 1);
  }
  assert.ok(shoreBeat(0, -4, 20 + look.shoreWave[0], look.shoreWave[0], look.pondSeed) - shoreBeat(0, -4, 20, look.shoreWave[0], look.pondSeed) - 1 < 1e-9);
}
{ // each wave is heard once, in time with the waves drawn, and never with less movement on
  assert.ok(SCENE_EVENTS.includes("wave-breaks"));
  assert.ok(SHORE_GLSL.includes("void waterShoreWave("));
  assert.equal(typeof createWater, "function");
  assert.equal(typeof onWaterEvent, "function");
  const weatherSource = readFileSync(join(siteFolder, "js/fishing/scene-weather.js"), "utf8");
  assert.ok(!weatherSource.includes("rainHit"), "a drop's own ring is the only ring it makes");
  assert.ok(!/landing\s*=[^;]*uWind/.test(weatherSource), "the wind never moves where a drop lands");
}

/* 14. Sharpness: phones get a sharp picture, and it comes back after a slow start. */

{ // a phone's stage is drawn at 2.5 times its size (it was 1), and a huge window stays inside its budget
  assert.equal(pixelRatioFor("medium", 3, 360, 560, 1, false), 2.5);
  assert.equal(pixelRatioFor("low", 3, 360, 560, 1, false), 2);
  assert.equal(pixelRatioFor("high", 1, 1280, 700, 1, false), 1);
  assert.equal(pixelRatioFor("ultra", 1, 1280, 700, 1, false), 1.5, "ultra is finer than an ordinary screen");
  assert.equal(pixelRatioFor("ultra", 3, 360, 560, 1, false), 3);
  assert.ok(3840 * 2160 * pixelRatioFor("ultra", 1, 3840, 2160, 1, false) ** 2 < 8300001, "but a 4K window stays at 4K");
  assert.ok(pixelRatioFor("low", 3, 360, 560, 0.5, false) >= 1.25);
  const ratio = pixelRatioFor("high", 3, 2200, 1200, 1, false);
  assert.ok(2200 * 1200 * ratio * ratio < 5000001);
}
{ // runs the checks for a phone whose frames take `gapFor(check)`; answers the tier and scale it ends at
  function settle(gapFor, shortestFrame, checks) {
    const adaptation = newAdaptation();
    let quality = "medium";
    let changes = 0;
    for (let check = 0; check < checks; check += 1) {
      const averageGap = gapFor(check);
      const action = judgeFrames(adaptation, { quality, averageGap, averageWork: 5, shortestFrame });
      if (action === "downgrade") {
        quality = "low";
      }
      if (action !== null && check > checks / 2) {
        changes += 1;
      }
    }
    return { quality, scale: adaptation.renderScale, changes };
  }
  const sharp = { quality: "medium", scale: 1, changes: 0 };
  assert.deepEqual(settle(() => { return 16.7; }, 16.6, 100), sharp);
  assert.deepEqual(settle(() => { return 33.4; }, 33.2, 100), sharp, "low-power mode isn't slow");
  assert.deepEqual(settle((check) => { return check < 2 ? 90 : 16.7; }, 16.6, 100), sharp, "a stutter while the pond loads costs nothing");
  // slow for a while, then fine: the sharpness climbs back, even if one odd frame came early
  for (const shortest of [16.6, 12, 8.3]) {
    assert.deepEqual(settle((check) => { return check < 4 ? 28 : 16.7; }, shortest, 200), sharp);
  }
  assert.equal(settle(() => { return 60; }, 40.1, 60).quality, "low", "a slow phone still gets the lighter pond");
}

/* 15. Post-processing: every pond has a look, and fog colours survive the tone mapping. */

{
  const keys = Object.keys(POST_LOOKS.edz).sort();
  for (const { id: pondId } of PONDS) {
    assert.deepEqual(Object.keys(POST_LOOKS[pondId]).sort(), keys, pondId + " has the whole look");
    assert.deepEqual(Object.keys(WATER_LOOKS[pondId]).sort(), Object.keys(WATER_LOOKS.edz).sort(), pondId + " has the whole water look");
  }
}
{ // Three.js's own tone mapping, in JS, gives back the colour asked for
  function acesOf(colour, exposure) {
    const input = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
    const output = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
    function times(matrix, vector) {
      return matrix.map((row) => { return row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2]; });
    }
    const mixed = times(input, colour.map((value) => { return (value * exposure) / 0.6; }));
    return times(output, mixed.map((value) => { return (value * (value + 0.0245786) - 0.000090537) / (value * (0.983729 * value + 0.432951) + 0.238081); }));
  }
  function neutralOf(colour, exposure) {
    let shown = colour.map((value) => { return value * exposure; });
    const lowest = Math.min(...shown);
    let offset = 0.04;
    if (lowest < 0.08) {
      offset = lowest - 6.25 * lowest * lowest;
    }
    shown = shown.map((value) => { return value - offset; });
    assert.ok(Math.max(...shown) < 0.76, "the fogs are below the part that pales");
    return shown;
  }
  // the clear and rainy fogs of each pond, as linear colours
  const fogs = [["aces", 1.1, "b3c4d0"], ["aces", 1.1, "8f9aa3"], ["neutral", 1, "7fd8b6"], ["neutral", 1, "5f9c8a"], ["aces", 1.15, "8fb07c"], ["aces", 1.15, "5f7556"]];
  for (const pondId of Object.keys(PLACE_LOOKS)) {
    const scene = PLACE_LOOKS[pondId].scene;
    fogs.push([scene.toneMapping, scene.exposure, scene.fogColour.slice(1)], [scene.toneMapping, scene.exposure, scene.rainFog.slice(1)]);
  }
  for (const [toneMapping, exposure, code] of fogs) {
    const shown = [0, 2, 4].map((start) => { return Math.pow((parseInt(code.slice(start, start + 2), 16) / 255 + 0.055) / 1.055, 2.4); });
    const drawn = pondColourFor(shown, toneMapping, exposure);
    let back = null;
    if (toneMapping === "aces") {
      back = acesOf(drawn, exposure);
    } else {
      back = neutralOf(drawn, exposure);
    }
    for (let channel = 0; channel < 3; channel += 1) {
      assert.ok(Math.abs(back[channel] - shown[channel]) < 0.002, code + " comes back as itself");
    }
  }
}

/* 16. Vex milk: it sparks where Vex machines stand in it. */

{
  assert.ok(waterLookFor("nessus").arcAmount > 0);
  assert.equal(waterLookFor("edz").arcAmount, 0);
  assert.equal(waterLookFor("throne-world").arcAmount, 0);
  for (const pondId of Object.keys(PLACE_LOOKS)) {
    assert.equal(waterLookFor(pondId).arcAmount > 0, ["nessus", "well-of-infinitude", "sanctified-mind"].includes(pondId), pondId);
  }
}

/* 17. A fishing trip: its time, its count and the code in a shared link. */

{
  let now = 1000;
  const log = createTripLog(() => { return now; });
  const land = (fishId, weightKilograms, isPerfect, pondId = "edz") => {
    log.recordCatch({ fishId, pondId, weightKilograms, isPerfect });
  };
  assert.equal(log.read(), null, "nothing to share before a cast");
  log.fish();
  assert.equal(log.read(), null, "nothing to share before a catch");
  now += 60000;
  land("cydonian-cichlid", 4.2, true);
  now += 60000;
  log.rest();
  // Time away from the pond doesn't count.
  now += 10 * 60000;
  assert.equal(log.read().milliseconds, 120000);
  log.fish();
  now += 60000;
  land("cydonian-cichlid", 12.4, false);
  land("hadrian-koi", 25, false, "nessus");
  const trip = log.read();
  assert.deepEqual(trip, {
    pondIds: ["edz", "nessus"],
    milliseconds: 180000,
    perfectCount: 1,
    fish: [{ id: "cydonian-cichlid", count: 2, heaviestKilograms: 12.4 }, { id: "hadrian-koi", count: 1, heaviestKilograms: 25 }],
  });
  assert.equal(tripFishCount(trip), 3);
  assert.equal(tripText(trip), "3 fish in 3 minutes");
  assert.equal(tripPlaceText(trip), "2 ponds");
  assert.equal(tripPlaceInSentence(trip), "2 ponds");
  assert.equal(tripPlaceText({ pondIds: ["drowned-wishes"] }), "Bay of Drowned Wishes");
  assert.equal(tripPlaceInSentence({ pondIds: ["drowned-wishes"] }), "the Bay of Drowned Wishes");
  assert.equal(tripPlaceInSentence({ pondIds: ["selina-morass"] }), "Selina Morass");
  // The code holds the whole trip, and is made of characters a link keeps.
  const code = tripCode(trip);
  assert.match(code, /^[0-9a-z.-]+$/);
  assert.deepEqual(readTrip(code), trip);
  // A cast long after the last one starts afresh.
  log.rest();
  now += NEW_TRIP_AFTER_MILLISECONDS + 1;
  log.fish();
  assert.equal(log.read(), null);
  land("hadrian-koi", 5, false);
  assert.equal(tripFishCount(log.read()), 1);
  log.clear();
  assert.equal(log.read(), null);

  // The longest trip there can be still fits, and comes back the same.
  const everything = {
    pondIds: PONDS.map((pond) => { return pond.id; }),
    milliseconds: 1440 * 60000,
    perfectCount: 999 * FISH.length,
    fish: FISH.map((fish) => { return { id: fish.id, count: 999, heaviestKilograms: 25 }; }),
  };
  assert.deepEqual(readTrip(tripCode(everything)), everything);

  assert.equal(tripTimeText(20000), "under a minute");
  assert.equal(tripTimeText(60000), "1 minute");
  assert.equal(tripTimeText(65 * 60000), "1 hr 5 min");
  assert.equal(tripTimeText(120 * 60000), "2 hr");

  // Anything else in a link is refused: another version, no pond, no fish, an
  // unknown fish, one listed twice, a weight or a count no fish can have,
  // more Perfect Catches than fish, and plain nonsense.
  for (const bad of ["", "2-1-1-0-0.1.1o", "1-0-1-0-0.1.1o", "1-1-1-0", "1-1-1-0-zz.1.1o", "1-1-1-0-0.1.1o-0.1.1o", "1-1-1-0-0.1.9", "1-1-1-0-0.1.6z", "1-1-1-0-0.0.1o", "1-1-1-2-0.1.1o", "1-1-1-0-0.1", "1-1-1-0-0.1.1o.1", "1-01-1-0-0.1.1o", "<b>", null, undefined, ["1"], "1".repeat(1500)]) {
    assert.equal(readTrip(bad), null, String(bad));
  }
}

// ------------------------- rough water against a wall (scene-wall.js)
{
  assert.equal(wallRoughness(1), 0, "calm water has no waves at a wall");
  assert.ok(wallRoughness(1.5) > 0, "rain has some");
  assert.equal(wallRoughness(9), 1);
  for (let index = 0; index < 200; index += 1) {
    const size = wallWaveSize(index, 3);
    assert.ok(size >= 0.35 && size <= 1);
  }
  // A wave comes in to the wall, hits it as the next beat starts, and goes back out smaller.
  const seed = 2;
  let lastDistance = Infinity;
  for (const since of [0.5, 0.7, 0.9, 0.99]) {
    const wave = wallWaves(wallBeat((4 + since) * WALL_PERIOD), 1, seed);
    assert.ok(wave[0] < lastDistance, "it comes closer");
    lastDistance = wave[0];
  }
  const landing = wallWaves(wallBeat(5 * WALL_PERIOD - 0.01), 1, seed);
  const leaving = wallWaves(wallBeat(5 * WALL_PERIOD + 0.01), 1, seed);
  assert.ok(landing[0] < 0.05 && leaving[2] < 0.05, "both at the wall when it hits");
  const later = wallWaves(wallBeat(5.13 * WALL_PERIOD), 1, seed);
  assert.ok(later[3] > 0 && later[3] < landing[1] * 0.6, "only part of it goes back");
  // Nothing jumps: not as it hits, nor past an open end of the wall.
  const sample = [[-5, -4], [5, -4]];
  assert.ok(Math.abs(wallWaveHeight(1, -4.5, sample, landing) - wallWaveHeight(1, -4.5, sample, leaving)) < 0.02, "the water doesn't drop as it hits");
  for (const x of [5.2, 5.8, 6.4, 7]) {
    assert.ok(Math.abs(wallWaveHeight(x, -4.01, sample, landing) - wallWaveHeight(x, -3.99, sample, landing)) < 0.01, "nor past the end");
  }
  assert.equal(wallWaveHeight(6.6, -4.2, sample, landing), 0, "where it dies down");
  assert.ok(wallWaves(wallBeat(5.4 * WALL_PERIOD), 1, seed)[2] > leaving[2], "which moves out");

  const walled = PONDS.filter((pond) => { return PLACE_LOOKS[pond.id] !== undefined && waterLookFor(pond.id).wall !== null; });
  assert.ok(walled.length >= 8, "the docks, quays, kerbs and rafts have a wall");
  for (const pond of walled) {
    const { line, top, strength = 1 } = waterLookFor(pond.id).wall;
    assert.ok(strength > 0 && strength <= 1, pond.id);
    assert.ok(Math.abs(wallRoughness(9, strength) - strength) < 1e-9, "a sheltered pool has smaller waves");
    assert.ok(line.length >= 2 && line.length <= WALL_POINTS, pond.id + "'s wall fits the shader");
    assert.ok(top > WATER_LEVEL && top < 0.6, pond.id + "'s wall is over the water and under the player's eyes");
    assert.ok(wallDistance(0, -20, line) > 0, pond.id + "'s water is in front of its wall");
    // Everybody stands behind it.
    for (const x of [0, 1.2, -1.2, 2.4, -2.4, 3.6, -3.6, 4.8]) {
      assert.ok(wallDistance(x, 0.2, line) < 0, pond.id + " has the player at " + x + " behind its wall");
      assert.equal(wallWaveHeight(x, 0.2, line, [0, 0.3, 0, 0.2]), 0, "no wave where they stand");
    }
    const places = placesAlong(line, 0.1);
    assert.ok(places[0].height === 0 && places[places.length - 1].height === 0, "a splash dies down at the ends");
    for (const place of places) {
      assert.ok(Math.abs(Math.hypot(place.outX, place.outZ) - 1) < 0.01 && Number.isFinite(place.height), "each part knows which way is out");
      assert.ok(wallDistance(place.x + place.outX * 0.3, place.z + place.outZ * 0.3, line) > 0, pond.id + " throws outward to the water");
    }
  }
  for (const pondId of ["edz", "drowned-wishes", "forgotten-shore", "selina-morass", "simulant-past", "sunken-lair", "mothyards", "sanctified-mind"]) {
    assert.equal(waterLookFor(pondId).wall, null, pondId + " slopes into its water");
  }
}

/* ------------------------------------------------------------------ */
/* 13. The poukas' visits                                              */

{
  const start = Date.UTC(2026, 11, 1);
  const day = 24 * 60 * 60 * 1000;
  let visits = 0;
  let close = 0;
  let before = null;
  for (let time = start; time < start + day; time += 1000) {
    const since = poukaVisitAt("neomuna-pouka-pond", time);
    if (since !== null) {
      assert.ok(since >= 0 && since < VISIT_MILLISECONDS);
      close += 1;
      if (before === null) {
        visits += 1;
        assert.ok(since < 1000, "a visit starts at its start");
      } else {
        assert.ok(Math.abs(since - before - 1000) < 1e-6, "and runs through");
      }
    } else if (before !== null) {
      assert.ok(before >= VISIT_MILLISECONDS - 1000, "to its end");
    }
    before = since;
    assert.equal(poukaVisitAt("edz", time), null, "only where the poukas live");
  }
  assert.ok(visits > 340 && visits < 520, "a visit every few minutes, by chance: " + visits);
  assert.ok(close / 86400 > 0.11 && close / 86400 < 0.19, "for a small part of the time");
  assert.equal(poukaVisitAt("neomuna-pouka-pond", start + 5000), poukaVisitAt("neomuna-pouka-pond", start + 5000), "the same for everybody");

  // Rarer fish bite as often as in a thunderstorm, and the odds still add up.
  assert.deepEqual(rarityOdds({ isPerfect: false, focusTier: 0, isPoukaClose: true }), rarityOdds({ isPerfect: false, focusTier: 0, weather: "storm" }));
  assert.equal(Object.values(POUKA_SHIFT).reduce((sum, part) => { return sum + part; }, 0), 0);
  for (const isPerfect of [false, true]) {
    for (const focusTier of [0, 5]) {
      for (const isActive of [false, true]) {
        const usual = rarityOdds({ isPerfect, focusTier, isActive });
        const visited = rarityOdds({ isPerfect, focusTier, isActive, isPoukaClose: true });
        assert.deepEqual(rarityOdds({ isPerfect, focusTier, isActive, isPoukaClose: false }), usual);
        assert.ok(visited.uncommon < usual.uncommon && visited.uncommon > 0);
        assert.ok(visited.rare > usual.rare && visited.legendary > usual.legendary && visited.exotic > usual.exotic);
        assert.equal(Object.values(visited).reduce((sum, part) => { return sum + part; }, 0), 10000);
      }
    }
  }
  // The same dice give a rarer fish with a pouka there than without.
  const pastUncommon = () => { return 0.54; };
  assert.equal(rollCatch(pastUncommon, { pondId: "neomuna-pouka-pond", isPerfect: false, focusTier: 0 }).rarity, "uncommon");
  assert.equal(rollCatch(pastUncommon, { pondId: "neomuna-pouka-pond", isPerfect: false, focusTier: 0, isPoukaClose: true }).rarity, "rare");
}

// ---------------------------------------------------- the switch of a pond (isOpen)
{ // a closed pond is gone from every list, and nothing that needs it breaks
  assert.ok(PONDS.every((pond) => { return typeof pond.isOpen === "boolean"; }), "every pond has its switch");
  const day = 86400000;
  // Closes ponds for the length of one check.
  const withClosed = (closedIds, check) => {
    const before = PONDS.map((pond) => { return pond.isOpen; });
    PONDS.forEach((pond) => { pond.isOpen = !closedIds.includes(pond.id); });
    try {
      check();
    } finally {
      PONDS.forEach((pond, index) => { pond.isOpen = before[index]; });
    }
  };
  const lastPond = PONDS[PONDS.length - 1].id;
  withClosed(["midtown", lastPond], () => {
    assert.equal(isOpenPond("midtown"), false);
    assert.equal(isOpenPond("nowhere"), false);
    assert.equal(openPonds().length, PONDS.length - 2);
    assert.ok(pondById("midtown") !== null, "Explore and old trips still find it");
    // A trip that was shared before reads as it did.
    const trip = { pondIds: ["midtown", lastPond], milliseconds: 600000, perfectCount: 0, fish: [{ id: "bass-attacks", count: 1, heaviestKilograms: 2 }] };
    assert.deepEqual(readTrip(tripCode(trip)).pondIds, trip.pondIds);
    // The journal has no fish nobody can catch, unless it was caught before.
    const onlyThere = FISH.filter((fish) => { return !canCatchFish(fish); });
    assert.deepEqual(onlyThere.map((fish) => { return fish.ponds.length; }), Array.from({ length: 8 }, () => { return 1; }));
    const journal = createJournal({ storage: createFakeStorage() });
    assert.equal(journal.summary().speciesTotal, FISH.length - 8);
    assert.equal(journal.summary().ponds.midtown, undefined);
    assert.equal(Object.values(journal.summary().rarities).reduce((sum, each) => { return sum + each.total; }, 0), FISH.length - 8);
    assert.equal(journal.isListed(fishById("bass-attacks")), false);
    journal.recordCatch({ fishId: "bass-attacks", pondId: "midtown", weightKilograms: 2, isPerfect: false, caughtAt: 1000 });
    assert.equal(journal.isListed(fishById("bass-attacks")), true);
    assert.equal(journal.summary().speciesTotal, FISH.length - 7);
    // Every badge can still be finished with what there is to catch.
    for (const fish of FISH.filter(canCatchFish)) {
      for (let count = 0; count < 2; count += 1) {
        journal.recordCatch({ fishId: fish.id, pondId: fish.ponds.find(isOpenPond), weightKilograms: 20, isPerfect: true, caughtAt: 2000 });
      }
    }
    for (const badge of journal.badges()) {
      assert.ok(badge.isDone, badge.id);
    }
  });
  // The busy spots are open ponds, however many are left.
  for (let openCount = 1; openCount <= PONDS.length; openCount += 1) {
    const closedIds = PONDS.slice(openCount).map((pond) => { return pond.id; });
    withClosed(closedIds, () => {
      for (let index = -3; index < 60; index += 1) {
        const today = activePondIds(Date.UTC(2026, 11, 22, 17) + index * day);
        assert.equal(today.length, Math.min(3, openCount), openCount + " open");
        assert.equal(new Set(today).size, today.length, openCount + " open");
        assert.ok(today.every(isOpenPond), openCount + " open");
      }
    });
  }
}

console.log("fishing: ok");
