// A bot that fishes along in a party, on the host's device. It goes by the same
// rules and odds as a player (rules.js), and now and then misses a bite.

import { isActivePond } from "./activity.js";
import { poukaVisitAt } from "./pouka-visits.js";
import { rollBiteDelay, rollCatch, TIMINGS } from "./rules.js";
import { placeX } from "./shore-places.js";

// Friends from the Tower and beyond.
export const BOT_NAMES = ["Drifter", "Cayde-6", "Saint-14", "Crow", "Ada-1", "Zavala", "Ikora"];

const REST_MILLISECONDS = { shortest: 2500, longest: 9000 };
const REACTION_MILLISECONDS = { shortest: 280, longest: 1000 };
const PICKUP_MILLISECONDS = { shortest: 700, longest: 2500 };
const MISS_SHARE = 0.18;
// Where its bobbers land, from its own place on the shore (metres).
const CAST_WIDTH = 1.1;
const CAST_NEAR = -8.7;
const CAST_FAR = -10.9;

// Starts a bot. options:
//   place          its place on the shore
//   pondId         where it fishes
//   onAction(action)   it did something ({ kind, ...details }, as live-pond.js)
//   getWeather()   the pond's weather: "clear", "rain" or "storm"
//   getGuardianCount()   how many people (not bots) fish there
//   random, wallClock, setTimeout, clearTimeout   for tests
// Returns { stop }.
export function startFishingBot({ place, pondId, onAction, getWeather, getGuardianCount, random = Math.random, wallClock = Date.now, setTimeout: startTimer = globalThis.setTimeout, clearTimeout: stopTimer = globalThis.clearTimeout }) {
  let timer = null;

  function between({ shortest, longest }) {
    return shortest + random() * (longest - shortest);
  }
  function after(milliseconds, step) {
    timer = startTimer.call(globalThis, step, milliseconds);
  }
  function isActive() {
    return isActivePond(pondId, wallClock());
  }

  function rest() {
    after(between(REST_MILLISECONDS), charge);
  }
  function charge() {
    onAction({ kind: "charge" });
    after(TIMINGS.chargeMilliseconds, cast);
  }
  function cast() {
    onAction({ kind: "cast", x: placeX(place) + (random() * 2 - 1) * CAST_WIDTH, z: CAST_FAR + random() * (CAST_NEAR - CAST_FAR) });
    after(TIMINGS.castSettleMilliseconds + rollBiteDelay(random, isActive()), bite);
  }
  function bite() {
    onAction({ kind: "bite" });
    if (random() < MISS_SHARE) {
      after(TIMINGS.normalWindowMilliseconds, miss);
      return;
    }
    const reaction = between(REACTION_MILLISECONDS);
    after(reaction, () => {
      hook(reaction < TIMINGS.perfectWindowMilliseconds);
    });
  }
  function miss() {
    onAction({ kind: "empty" });
    rest();
  }
  function hook(isPerfect) {
    onAction({ kind: "hook", isPerfect });
    const isPoukaClose = poukaVisitAt(pondId, wallClock()) !== null;
    const caught = rollCatch(random, { pondId, isPerfect, focusTier: 0, weather: getWeather(), isActive: isActive(), isPoukaClose, guardianCount: getGuardianCount() });
    after(TIMINGS.landingMilliseconds, () => {
      onAction({ kind: "land", fishId: caught.fishId, weightKilograms: caught.weightKilograms, isPerfect });
      after(between(PICKUP_MILLISECONDS), pickUp);
    });
  }
  function pickUp() {
    onAction({ kind: "pickup" });
    rest();
  }

  rest();
  return {
    stop() {
      stopTimer.call(globalThis, timer);
    },
  };
}
