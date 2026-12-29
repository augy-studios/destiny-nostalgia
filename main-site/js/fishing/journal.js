// The fish journal: which fish the player has caught, kept on this device in
// localStorage (no account). Also works out the progress bars and the badges.
// Nothing here is ranked or shared; it is only the player's own collection.
// (What was caught on one outing can be shared: see trip.js.)

import { canCatchFish, FISH, fishById, openPonds, RARITIES } from "./fish-data.js";
import { isLargeWeight } from "./rules.js";

export const JOURNAL_STORAGE_KEY = "destinycorridors.fishing.journal";
const BROKEN_STORAGE_KEY = "destinycorridors.fishing.journal.broken";
// A copy of each fish's firstWeather, kept under its own key: a tab still
// running the game from before the weather rewrites the journal without
// the field it doesn't know, but never touches this key, so the weather
// comes back on the next load. Each entry is { weather, firstCaughtAt }; it
// only counts for a fish whose firstCaughtAt still matches (the journal
// may have been started over since).
export const JOURNAL_WEATHER_STORAGE_KEY = "destinycorridors.fishing.journalWeather";

// A copy of our own fish's entries, for the same reason: the game from before
// they arrived drops every fish it doesn't know when it rewrites the journal.
export const JOURNAL_OWN_FISH_STORAGE_KEY = "destinycorridors.fishing.journalOwnFish";

// How each badge is earned. kind "species" counts different fish from the
// listed rarities and ponds: the fish from Destiny 2, or our own with isOurs
// (so a badge someone has earned stays earned). "total" counts every catch, "large" counts fish
// of 18 kg or more. Badges with steps unlock one step at a time.
export const BADGES = [
  { id: "edz-angler", title: "EDZ Angler", description: "Catch every Rare or better Destiny 2 fish in the Outskirts.", kind: "species", pondId: "edz", rarities: ["rare", "legendary", "exotic"] },
  { id: "nessus-angler", title: "Nessus Angler", description: "Catch every Rare or better Destiny 2 fish in the Cistern.", kind: "species", pondId: "nessus", rarities: ["rare", "legendary", "exotic"] },
  { id: "throne-world-angler", title: "Throne World Angler", description: "Catch every Rare or better Destiny 2 fish in the Miasma.", kind: "species", pondId: "throne-world", rarities: ["rare", "legendary", "exotic"] },
  { id: "uncommon-angler", title: "Uncommon Angler", description: "Catch every Uncommon fish from Destiny 2.", kind: "species", pondId: null, rarities: ["uncommon"] },
  { id: "rare-angler", title: "Rare Angler", description: "Catch every Rare fish from Destiny 2.", kind: "species", pondId: null, rarities: ["rare"] },
  { id: "legendary-angler", title: "Legendary Angler", description: "Catch every Legendary fish from Destiny 2.", kind: "species", pondId: null, rarities: ["legendary"] },
  { id: "exotic-angler", title: "Exotic Angler", description: "Catch every Exotic fish from Destiny 2.", kind: "species", pondId: null, rarities: ["exotic"] },
  { id: "gotta-hook-em-all", title: "Gotta Hook 'Em All", description: "Catch all 32 fish from Destiny 2.", kind: "species", pondId: null, rarities: ["uncommon", "rare", "legendary", "exotic"] },
  { id: "fish-out-of-lore", title: "Fish Out of Lore", description: "Catch every one of our own fish, Exotics aside.", kind: "species", pondId: null, rarities: ["uncommon", "rare", "legendary"], isOurs: true },
  { id: "world-drop", title: "World Drop", description: "Catch different Exotic fish of our own.", kind: "species", pondId: null, rarities: ["exotic"], isOurs: true, steps: [1, 5, 10, 21] },
  { id: "hook-line-sinker", title: "Hook, Line, Sinker", description: "Catch fish, again and again.", kind: "total", steps: [1, 10, 25, 50, 100] },
  { id: "bigger-tank", title: "We're Gonna Need a Bigger Tank", description: "Catch fish of 18 kg or more.", kind: "large", steps: [1, 5, 10, 25, 50] },
];

// The fish ids a species badge asks for.
function badgeFishIds(badge) {
  const ids = [];
  for (const fish of FISH) {
    if (!badge.rarities.includes(fish.rarity) || fish.isFromGame === (badge.isOurs === true)) {
      continue;
    }
    if (badge.pondId !== null && !fish.ponds.includes(badge.pondId)) {
      continue;
    }
    ids.push(fish.id);
  }
  return ids;
}

// The journal format this version of the game writes and reads.
// Each fish entry is { count, heaviestKilograms, firstCaughtAt,
// lastCaughtAt, largeCount, perfectCount, ponds, firstWeather }.
// firstWeather ("clear", "rain" or "storm") is the weather the fish was
// first caught in. It was added with the weather, without a new version:
// entries saved before then have no firstWeather and read it as null
// (not known), never as clear.
const JOURNAL_VERSION = 1;
const WEATHER_KINDS = ["clear", "rain", "storm"];

// A stored weather kind, or null when it is missing or not one we know.
function weatherOrNull(value) {
  if (WEATHER_KINDS.includes(value)) {
    return value;
  }
  return null;
}

// A fresh, empty journal.
function emptyData() {
  return { version: JOURNAL_VERSION, fish: {}, totalCount: 0, largeCount: 0, perfectCount: 0 };
}

// True for a plain object.
function isPlainObject(value) {
  if (typeof value !== "object") {
    return false;
  }
  if (value === null) {
    return false;
  }
  return !Array.isArray(value);
}

// Reads a number from stored data, or gives the fallback.
function numberOr(value, fallback) {
  if (typeof value === "number") {
    if (Number.isFinite(value)) {
      return value;
    }
  }
  return fallback;
}

// Cleans one stored fish entry, or returns null if it is not usable.
function cleanEntry(entry) {
  if (!isPlainObject(entry)) {
    return null;
  }
  const ponds = [];
  if (Array.isArray(entry.ponds)) {
    for (const pondId of entry.ponds) {
      if (typeof pondId === "string") {
        ponds.push(pondId);
      }
    }
  }
  return {
    count: numberOr(entry.count, 0),
    heaviestKilograms: numberOr(entry.heaviestKilograms, 0),
    firstCaughtAt: numberOr(entry.firstCaughtAt, 0),
    lastCaughtAt: numberOr(entry.lastCaughtAt, 0),
    largeCount: numberOr(entry.largeCount, 0),
    perfectCount: numberOr(entry.perfectCount, 0),
    ponds,
    firstWeather: weatherOrNull(entry.firstWeather),
  };
}

// Cleans parsed stored data. Returns null when it is not a version 1 journal.
function cleanData(parsed) {
  if (!isPlainObject(parsed)) {
    return null;
  }
  if (parsed.version !== JOURNAL_VERSION) {
    return null;
  }
  if (!isPlainObject(parsed.fish)) {
    return null;
  }
  const data = emptyData();
  for (const fishId of Object.keys(parsed.fish)) {
    if (fishById(fishId) === null) {
      continue;
    }
    const entry = cleanEntry(parsed.fish[fishId]);
    if (entry !== null) {
      data.fish[fishId] = entry;
    }
  }
  data.totalCount = numberOr(parsed.totalCount, 0);
  data.largeCount = numberOr(parsed.largeCount, 0);
  data.perfectCount = numberOr(parsed.perfectCount, 0);
  return data;
}

// The default storage: window.localStorage, or null when it cannot be reached.
function defaultStorage() {
  try {
    if (typeof window === "undefined") {
      return null;
    }
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

// Makes a journal. storage is localStorage-like (getItem, setItem, removeItem).
export function createJournal({ storage } = {}) {
  let store = storage;
  if (!store) {
    store = defaultStorage();
  }
  let data = emptyData();
  let isSaveWorking = store !== null;
  // True while storage holds a journal from a newer version of the game.
  let isReadOnly = false;
  const listeners = [];
  let isListeningToStorage = false;

  // Reads the journal from storage. Unreadable text is kept under the
  // ".broken" key and a fresh journal starts. A journal written by a newer
  // version of the game (another tab after an update) is left exactly as it
  // is: this page then keeps catches in memory only and never saves over it.
  function load() {
    data = emptyData();
    isReadOnly = false;
    if (store === null) {
      return;
    }
    let text = null;
    try {
      text = store.getItem(JOURNAL_STORAGE_KEY);
    } catch (error) {
      isSaveWorking = false;
      return;
    }
    if (text === null || text === undefined) {
      return;
    }
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      parsed = null;
    }
    if (isPlainObject(parsed) && typeof parsed.version === "number" && parsed.version > JOURNAL_VERSION) {
      isReadOnly = true;
      isSaveWorking = false;
      return;
    }
    const cleaned = cleanData(parsed);
    if (cleaned === null) {
      try {
        store.setItem(BROKEN_STORAGE_KEY, text);
      } catch (error) {
        isSaveWorking = false;
      }
      return;
    }
    data = cleaned;
    restoreOwnFish();
    restoreWeather();
  }

  // Puts back any of our own fish an older copy of the game dropped, from the
  // separate copy (JOURNAL_OWN_FISH_STORAGE_KEY). The total still counts their
  // catches then, so only as many come back as the total has room for: after
  // the journal was started over there is none.
  function restoreOwnFish() {
    let saved = null;
    try {
      saved = JSON.parse(store.getItem(JOURNAL_OWN_FISH_STORAGE_KEY));
    } catch (error) {
      saved = null;
    }
    if (!isPlainObject(saved)) {
      return;
    }
    let room = data.totalCount;
    for (const fishId of Object.keys(data.fish)) {
      room -= data.fish[fishId].count;
    }
    for (const fishId of Object.keys(saved)) {
      const fish = fishById(fishId);
      const entry = cleanEntry(saved[fishId]);
      if (fish === null || fish.isFromGame || entry === null || data.fish[fishId] || entry.count > room) {
        continue;
      }
      data.fish[fishId] = entry;
      room -= entry.count;
    }
  }

  // Writes the separate copy of our own fish.
  function saveOwnFish() {
    const copies = {};
    for (const fishId of Object.keys(data.fish)) {
      if (!fishById(fishId).isFromGame) {
        copies[fishId] = data.fish[fishId];
      }
    }
    store.setItem(JOURNAL_OWN_FISH_STORAGE_KEY, JSON.stringify(copies));
  }

  // Fills in any firstWeather the journal lost from the separate copy
  // (JOURNAL_WEATHER_STORAGE_KEY). Anything unreadable there is ignored.
  function restoreWeather() {
    let saved = null;
    try {
      saved = JSON.parse(store.getItem(JOURNAL_WEATHER_STORAGE_KEY));
    } catch (error) {
      saved = null;
    }
    if (!isPlainObject(saved)) {
      return;
    }
    for (const fishId of Object.keys(data.fish)) {
      const entry = data.fish[fishId];
      const copy = saved[fishId];
      if (entry.firstWeather !== null || !isPlainObject(copy)) {
        continue;
      }
      if (copy.firstCaughtAt === entry.firstCaughtAt) {
        entry.firstWeather = weatherOrNull(copy.weather);
      }
    }
  }

  // Writes the separate copy of every known firstWeather.
  function saveWeather() {
    const copies = {};
    for (const fishId of Object.keys(data.fish)) {
      const entry = data.fish[fishId];
      if (entry.firstWeather !== null) {
        copies[fishId] = { weather: entry.firstWeather, firstCaughtAt: entry.firstCaughtAt };
      }
    }
    store.setItem(JOURNAL_WEATHER_STORAGE_KEY, JSON.stringify(copies));
  }

  // Writes the journal. If that fails the journal stays in memory and canSave() turns false.
  function save() {
    if (store === null || isReadOnly) {
      isSaveWorking = false;
      return;
    }
    try {
      store.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(data));
      saveOwnFish();
      saveWeather();
      isSaveWorking = true;
    } catch (error) {
      isSaveWorking = false;
    }
  }

  // Tells every listener the journal changed.
  function notify() {
    for (const listener of listeners.slice()) {
      listener();
    }
  }

  // Another tab changed the journal: read it again and tell the listeners.
  function handleStorageEvent(event) {
    if (![JOURNAL_STORAGE_KEY, JOURNAL_OWN_FISH_STORAGE_KEY, JOURNAL_WEATHER_STORAGE_KEY, null].includes(event.key)) {
      return;
    }
    load();
    notify();
  }

  // The number of different fish caught from this list of ids.
  function countCaught(fishIds) {
    let count = 0;
    for (const fishId of fishIds) {
      if (data.fish[fishId]) {
        count += 1;
      }
    }
    return count;
  }

  // The steps finished and the current goal for a badge with steps.
  function stepProgress(steps, count) {
    let stepIndex = 0;
    for (const step of steps) {
      if (count >= step) {
        stepIndex += 1;
      }
    }
    let goal = steps[steps.length - 1];
    if (stepIndex < steps.length) {
      goal = steps[stepIndex];
    }
    return { stepIndex, goal, progress: Math.min(count, goal) };
  }

  // Whether a fish is in the journal: one that can be caught, or was before its last
  // pond closed.
  function isListed(fish) {
    return canCatchFish(fish) || data.fish[fish.id] !== undefined;
  }

  // The steps of a badge, none of them above the most there is to catch.
  function stepsUpTo(steps, most) {
    return [...new Set(steps.map((step) => {
      return Math.min(step, Math.max(1, most));
    }))];
  }

  // Works out one badge from the current data.
  function badgeState(badge) {
    let count = data.totalCount;
    if (badge.kind === "species") {
      const ids = badgeFishIds(badge).filter((fishId) => {
        return isListed(fishById(fishId));
      });
      const caught = countCaught(ids);
      if (badge.steps !== undefined) {
        return steppedState(badge, caught, stepsUpTo(badge.steps, ids.length));
      }
      const isDone = ids.length > 0 && caught >= ids.length;
      return { id: badge.id, title: badge.title, description: badge.description, progress: caught, goal: ids.length, stepIndex: Number(isDone), stepCount: 1, isDone };
    }
    if (badge.kind === "large") {
      count = data.largeCount;
    }
    return steppedState(badge, count, badge.steps);
  }

  // The state of a badge with steps, `count` along.
  function steppedState(badge, count, badgeSteps) {
    const steps = stepProgress(badgeSteps, count);
    return { id: badge.id, title: badge.title, description: badge.description, progress: steps.progress, goal: steps.goal, stepIndex: steps.stepIndex, stepCount: badgeSteps.length, isDone: steps.stepIndex >= badgeSteps.length };
  }

  // Every badge with its progress.
  function badges() {
    const list = [];
    for (const badge of BADGES) {
      list.push(badgeState(badge));
    }
    return list;
  }

  // A copy of the entry for this fish, or null if never caught.
  function entryFor(fishId) {
    const entry = data.fish[fishId];
    if (!entry) {
      return null;
    }
    return { ...entry, ponds: entry.ponds.slice() };
  }

  load();

  return {
    // A copy of everything stored.
    getData() {
      return JSON.parse(JSON.stringify(data));
    },
    entryFor,
    // True once this fish has been caught.
    isCaught(fishId) {
      return Boolean(data.fish[fishId]);
    },
    // Adds a catch and saves. Returns what is new, or null for an unknown fish
    // (nothing is saved then). isNewHeaviest is false on a first catch.
    recordCatch(catchRecord) {
      const fish = fishById(catchRecord.fishId);
      if (fish === null) {
        return null;
      }
      const before = badges();
      const existing = data.fish[fish.id];
      const isFirst = !existing;
      const weight = numberOr(catchRecord.weightKilograms, 0);
      const caughtAt = numberOr(catchRecord.caughtAt, Date.now());
      const isLarge = isLargeWeight(weight);
      const isPerfect = catchRecord.isPerfect === true;
      let isNewHeaviest = false;
      let entry = existing;
      if (isFirst) {
        entry = { count: 0, heaviestKilograms: 0, firstCaughtAt: caughtAt, lastCaughtAt: caughtAt, largeCount: 0, perfectCount: 0, ponds: [], firstWeather: weatherOrNull(catchRecord.weather) };
        data.fish[fish.id] = entry;
      } else if (weight > entry.heaviestKilograms) {
        isNewHeaviest = true;
      }
      entry.count += 1;
      if (weight > entry.heaviestKilograms) {
        entry.heaviestKilograms = weight;
      }
      entry.lastCaughtAt = caughtAt;
      if (isLarge) {
        entry.largeCount += 1;
        data.largeCount += 1;
      }
      if (isPerfect) {
        entry.perfectCount += 1;
        data.perfectCount += 1;
      }
      if (typeof catchRecord.pondId === "string" && !entry.ponds.includes(catchRecord.pondId)) {
        entry.ponds.push(catchRecord.pondId);
      }
      data.totalCount += 1;
      save();
      const after = badges();
      const newBadges = [];
      for (let index = 0; index < after.length; index += 1) {
        if (after[index].stepIndex > before[index].stepIndex) {
          newBadges.push(after[index].id);
        }
      }
      notify();
      return { entry: entryFor(fish.id), isFirst, isNewHeaviest, newBadges };
    },
    isListed,
    // Counts for the header, the pond cards and the rarity bars. A pond counts
    // its non-Exotic fish; a rarity counts every fish of that rarity.
    summary() {
      const ponds = {};
      const listed = FISH.filter(isListed);
      for (const pond of openPonds()) {
        let found = 0;
        let total = 0;
        for (const fish of FISH) {
          if (fish.rarity === "exotic" || !fish.ponds.includes(pond.id)) {
            continue;
          }
          total += 1;
          if (data.fish[fish.id]) {
            found += 1;
          }
        }
        ponds[pond.id] = { found, total };
      }
      const rarities = {};
      for (const rarity of RARITIES) {
        let found = 0;
        let total = 0;
        for (const fish of FISH) {
          if (fish.rarity !== rarity.id || !isListed(fish)) {
            continue;
          }
          total += 1;
          if (data.fish[fish.id]) {
            found += 1;
          }
        }
        rarities[rarity.id] = { found, total };
      }
      return {
        speciesCaught: Object.keys(data.fish).length,
        speciesTotal: listed.length,
        totalCount: data.totalCount,
        largeCount: data.largeCount,
        perfectCount: data.perfectCount,
        ponds,
        rarities,
      };
    },
    badges,
    // False when the last save failed, so the screen can warn the player.
    canSave() {
      return isSaveWorking;
    },
    // Starts the journal over.
    clear() {
      data = emptyData();
      if (store !== null && !isReadOnly) {
        try {
          store.removeItem(JOURNAL_STORAGE_KEY);
          store.removeItem(JOURNAL_OWN_FISH_STORAGE_KEY);
          store.removeItem(JOURNAL_WEATHER_STORAGE_KEY);
        } catch (error) {
          isSaveWorking = false;
        }
      }
      notify();
    },
    // Listens for changes (including ones made in another tab). Returns a function that stops listening.
    onChange(listener) {
      listeners.push(listener);
      if (!isListeningToStorage && typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("storage", handleStorageEvent);
        isListeningToStorage = true;
      }
      return function unsubscribe() {
        const position = listeners.indexOf(listener);
        if (position >= 0) {
          listeners.splice(position, 1);
        }
        if (listeners.length === 0 && isListeningToStorage) {
          window.removeEventListener("storage", handleStorageEvent);
          isListeningToStorage = false;
        }
      };
    },
  };
}
