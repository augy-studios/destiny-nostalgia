// A fishing trip: what was caught since the player started fishing, and for
// how long, so it can be shared. A trip is
//   { pondIds, milliseconds, perfectCount, fish: [{ id, count, heaviestKilograms }] }
//
// Fishing has no score, so the server only sees a trip when it is shared: a
// trip is one code, which is kept behind a short link (/s/<id>, POST
// /api/score/save). The code works as a link by itself too
// (/games/fishing/trip/<code>), for when there is no connection. The page
// behind either link, its preview and its picture (api/_lib/score-cards.js)
// all read the code. Only known fish, ponds
// and numbers fit in one, so a link can't be made to say anything else.
//
// Pure: no browser needed, and the clock is handed in.

import { FISH, PONDS, pondById } from "./fish-data.js";

// The code's own version, its first character.
const CODE_VERSION = "1";
const LONGEST_CODE = 1200;
const MOST_MINUTES = 1440;
const MOST_OF_ONE_FISH = 999;
const LIGHTEST_TENTHS = 10;
const HEAVIEST_TENTHS = 250;

// After this long without a cast or a catch, the next cast starts a new trip.
export const NEW_TRIP_AFTER_MILLISECONDS = 30 * 60 * 1000;

// Reads a small whole number written in base 36, or null. The longest one is
// the ponds, a bit each: five characters hold up to 25 of them.
function readNumber(text, smallest, largest) {
  if (!/^[0-9a-z]{1,5}$/.test(text)) {
    return null;
  }
  const number = parseInt(text, 36);
  if (number < smallest || number > largest || number.toString(36) !== text) {
    return null;
  }
  return number;
}

// The code of a trip: "1-<ponds>-<minutes>-<perfect>-<fish>.<count>.<weight>-...",
// every number in base 36. Ponds is one bit a pond, a fish is its place in
// FISH (so new fish only ever go at the end of it) and a weight is in tenths
// of a kilogram.
export function tripCode(trip) {
  let ponds = 0;
  PONDS.forEach((pond, pondIndex) => {
    if (trip.pondIds.includes(pond.id)) {
      ponds += 2 ** pondIndex;
    }
  });
  const minutes = Math.min(MOST_MINUTES, Math.round(trip.milliseconds / 60000));
  const pieces = [CODE_VERSION, ponds.toString(36), minutes.toString(36), trip.perfectCount.toString(36)];
  for (const caught of trip.fish) {
    const fishIndex = FISH.findIndex((fish) => {
      return fish.id === caught.id;
    });
    const tenths = Math.round(caught.heaviestKilograms * 10);
    pieces.push([fishIndex, Math.min(MOST_OF_ONE_FISH, caught.count), tenths].map((number) => {
      return number.toString(36);
    }).join("."));
  }
  return pieces.join("-");
}

// The trip a code stands for, or null when it is not one.
export function readTrip(code) {
  if (typeof code !== "string" || code.length > LONGEST_CODE) {
    return null;
  }
  const [version, pondsText, minutesText, perfectText, ...fishTexts] = code.split("-");
  if (version !== CODE_VERSION || perfectText === undefined || fishTexts.length === 0 || fishTexts.length > FISH.length) {
    return null;
  }
  const ponds = readNumber(pondsText, 1, 2 ** PONDS.length - 1);
  const minutes = readNumber(minutesText, 0, MOST_MINUTES);
  const perfectCount = readNumber(perfectText, 0, MOST_OF_ONE_FISH * FISH.length);
  if (ponds === null || minutes === null || perfectCount === null) {
    return null;
  }
  const fish = [];
  for (const fishText of fishTexts) {
    const [indexText, countText, tenthsText, extra] = fishText.split(".");
    if (tenthsText === undefined || extra !== undefined) {
      return null;
    }
    const fishIndex = readNumber(indexText, 0, FISH.length - 1);
    const count = readNumber(countText, 1, MOST_OF_ONE_FISH);
    const tenths = readNumber(tenthsText, LIGHTEST_TENTHS, HEAVIEST_TENTHS);
    if (fishIndex === null || count === null || tenths === null) {
      return null;
    }
    const id = FISH[fishIndex].id;
    const isRepeated = fish.some((caught) => {
      return caught.id === id;
    });
    if (isRepeated) {
      return null;
    }
    fish.push({ id, count, heaviestKilograms: tenths / 10 });
  }
  const trip = {
    pondIds: PONDS.filter((pond, pondIndex) => {
      return Math.floor(ponds / 2 ** pondIndex) % 2 === 1;
    }).map((pond) => {
      return pond.id;
    }),
    milliseconds: minutes * 60000,
    perfectCount,
    fish,
  };
  if (perfectCount > tripFishCount(trip)) {
    return null;
  }
  return trip;
}

// How many fish a trip caught.
export function tripFishCount(trip) {
  let fishCount = 0;
  for (const caught of trip.fish) {
    fishCount += caught.count;
  }
  return fishCount;
}

// How long a trip was, in words: "under a minute", "8 minutes", "1 hr 5 min".
export function tripTimeText(milliseconds) {
  const minutes = Math.round(milliseconds / 60000);
  if (minutes < 1) {
    return "under a minute";
  }
  if (minutes === 1) {
    return "1 minute";
  }
  if (minutes < 60) {
    return `${minutes} minutes`;
  }
  const hours = Math.floor(minutes / 60);
  if (minutes % 60 === 0) {
    return `${hours} hr`;
  }
  return `${hours} hr ${minutes % 60} min`;
}

// Where a trip was, by itself: the pond's name, or how many ponds.
export function tripPlaceText(trip) {
  if (trip.pondIds.length !== 1) {
    return `${trip.pondIds.length} ponds`;
  }
  return pondById(trip.pondIds[0]).name;
}

// The same for after "at" in a sentence: "the Bay of Drowned Wishes".
export function tripPlaceInSentence(trip) {
  if (trip.pondIds.length === 1) {
    const { sentenceName } = pondById(trip.pondIds[0]);
    if (sentenceName !== undefined) {
      return sentenceName;
    }
  }
  return tripPlaceText(trip);
}

// "12 fish in 8 minutes": a trip in a few words.
export function tripText(trip) {
  return `${tripFishCount(trip)} fish in ${tripTimeText(trip.milliseconds)}`;
}

// Keeps count of the trip going on now. now() gives milliseconds.
//   fish()            a line was cast: the time runs (a new trip starts first
//                     when the last cast or catch was long ago)
//   rest()            the player left the pond or the tab: the time stops
//   recordCatch(record)   a fish was landed (the session's catch record)
//   read()            the trip so far, or null when nothing was caught
//   clear()           forget it and start afresh with the next cast
export function createTripLog(now) {
  let trip = null;
  let runningSince = null;
  let lastActiveAt = 0;

  // Adds the time that has run to the trip and stops the clock.
  function rest() {
    if (trip !== null && runningSince !== null) {
      trip.milliseconds += Math.max(0, now() - runningSince);
    }
    runningSince = null;
  }

  function clear() {
    trip = null;
    runningSince = null;
  }

  function fish() {
    const time = now();
    if (trip !== null && time - lastActiveAt > NEW_TRIP_AFTER_MILLISECONDS) {
      clear();
    }
    if (trip === null) {
      trip = { pondIds: [], milliseconds: 0, perfectCount: 0, fish: [] };
    }
    if (runningSince === null) {
      runningSince = time;
    }
    lastActiveAt = time;
  }

  function recordCatch(record) {
    fish();
    if (!trip.pondIds.includes(record.pondId)) {
      trip.pondIds.push(record.pondId);
    }
    if (record.isPerfect) {
      trip.perfectCount += 1;
    }
    const caught = trip.fish.find((entry) => {
      return entry.id === record.fishId;
    });
    if (caught === undefined) {
      trip.fish.push({ id: record.fishId, count: 1, heaviestKilograms: record.weightKilograms });
      return;
    }
    caught.count += 1;
    caught.heaviestKilograms = Math.max(caught.heaviestKilograms, record.weightKilograms);
  }

  function read() {
    if (trip === null || trip.fish.length === 0) {
      return null;
    }
    let milliseconds = trip.milliseconds;
    if (runningSince !== null) {
      milliseconds += Math.max(0, now() - runningSince);
    }
    return { ...trip, milliseconds, pondIds: trip.pondIds.slice(), fish: trip.fish.map((caught) => { return { ...caught }; }) };
  }

  return { fish, rest, recordCatch, read, clear };
}
