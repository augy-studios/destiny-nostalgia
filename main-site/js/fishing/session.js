// The fishing state machine. It owns every rule of a cast: hold to cast, wait
// for a bite, hook it in time, watch the fish land, pick it up. It never draws
// anything: the screen and the scene listen to its events. The clock and the
// random source are handed in, so tests (and a later party layer) can drive it.

import { isActivePond } from "./activity.js";
import { poukaVisitAt } from "./pouka-visits.js";
import { createFocusMeter } from "./focus-meter.js";
import { pondById } from "./fish-data.js";
import { cleanCatchWeather, judgeHook, rollBiteDelay, rollCatch, TIMINGS } from "./rules.js";

// The clock used when none is given: the browser's monotonic time and timers.
// It is built only when a session is made, so importing this file needs no browser.
function createDefaultClock() {
  return {
    // The time now, in milliseconds (same clock as event time stamps).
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

// How long after the hook window closes the session still waits before it
// calls the bite missed. On a busy page a press made inside the window can
// reach press() a little after the window's timer would have fired; judging
// is by the press's own time stamp, so waiting a moment costs nothing and
// keeps an on-time press from being called late.
export const LATE_GRACE_MILLISECONDS = 250;

// Makes sure the hook window scale is 1 or 2.
function cleanScale(scale) {
  if (scale === 2) {
    return 2;
  }
  return 1;
}

export class FishingSession {
  // pondId is required. clock, wallClock, random, focusMeter and
  // hookWindowScale are optional and default to the real ones.
  constructor({ pondId, clock, wallClock, random, focusMeter, hookWindowScale } = {}) {
    if (pondById(pondId) === null) {
      throw new Error("Unknown pond: " + pondId);
    }
    this.pondId = pondId;
    this.clock = clock;
    if (!this.clock) {
      this.clock = createDefaultClock();
    }
    this.wallClock = wallClock;
    if (!this.wallClock) {
      this.wallClock = function wallClockNow() {
        return Date.now();
      };
    }
    this.random = random;
    if (!this.random) {
      this.random = function randomNumber() {
        return Math.random();
      };
    }
    this.hookWindowScale = cleanScale(hookWindowScale);
    this.state = "idle";
    this.stateStartedAt = this.clock.now();
    this.pressedAt = this.stateStartedAt;
    this.biteStartedAt = 0;
    this.landedCatch = null;
    this.timerId = null;
    this.isDestroyed = false;
    this.handlers = {};
    // What the sky is doing ("clear", "rain" or "storm"); the screen keeps
    // it up to date from the weather. Storms bring rarer fish (rules.js).
    this.weather = "clear";
    // How many people fish at this pond, this player included. The screen keeps it up
    // to date; more of them bring rarer fish (rules.js).
    this.guardianCount = 1;
    this.focusMeter = null;
    this.unsubscribeFocus = null;
    let meter = focusMeter;
    if (!meter) {
      meter = createFocusMeter();
    }
    this.setFocusMeter(meter);
  }

  // Listens for an event. Returns a function that stops listening.
  on(eventName, handler) {
    if (!this.handlers[eventName]) {
      this.handlers[eventName] = [];
    }
    this.handlers[eventName].push(handler);
    const session = this;
    return function unsubscribe() {
      const list = session.handlers[eventName];
      if (!list) {
        return;
      }
      const position = list.indexOf(handler);
      if (position >= 0) {
        list.splice(position, 1);
      }
    };
  }

  // Tells every handler of this event. One handler failing never stops the rest.
  emit(eventName, payload) {
    const list = this.handlers[eventName];
    if (!list) {
      return;
    }
    for (const handler of list.slice()) {
      try {
        handler(payload);
      } catch (error) {
        console.error("Fishing handler failed for " + eventName, error);
      }
    }
  }

  // Moves to a new state and announces it.
  changeState(newState) {
    const previousState = this.state;
    this.state = newState;
    this.stateStartedAt = this.clock.now();
    this.emit("state", { state: newState, previousState });
  }

  // Starts the one timer the session uses at any moment (after stopping any other).
  startTimer(milliseconds, callback) {
    this.stopTimer();
    const session = this;
    this.timerId = this.clock.setTimeout(function timerFired() {
      session.timerId = null;
      if (!session.isDestroyed) {
        callback();
      }
    }, milliseconds);
  }

  // Stops the timer if one is running.
  stopTimer() {
    if (this.timerId !== null) {
      this.clock.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  // Works out the time of a press: the given time, or now.
  timeOf(atTime) {
    if (Number.isFinite(atTime)) {
      return atTime;
    }
    return this.clock.now();
  }

  // True for a press stamped before the current state began: it belongs to
  // the state before (a slow page delivered it late), so it must not start
  // anything new here.
  isStalePress(atTime) {
    return Number.isFinite(atTime) && atTime < this.stateStartedAt;
  }

  // The player pressed down (pointer, Space or Enter).
  press(atTime) {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "idle" && this.isStalePress(atTime)) {
      return;
    }
    if (this.state === "idle") {
      this.pressedAt = this.timeOf(atTime);
      this.changeState("charging");
      this.emit("charge-start", {});
      const session = this;
      this.startTimer(TIMINGS.chargeMilliseconds, function chargeDone() {
        session.startCast();
      });
      return;
    }
    if (this.state === "casting" || this.state === "waiting") {
      this.failHook("early");
      return;
    }
    if (this.state === "bite") {
      this.tryHook(this.timeOf(atTime));
      return;
    }
    if (this.state === "landed") {
      this.finishLanding(false);
    }
  }

  // The player let go. Letting go before the hold is long enough cancels the cast.
  // On a busy device the hold timer can fire late, so a release that was
  // made after a full hold (by its own time stamp) still casts.
  release(atTime) {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "charging") {
      const held = this.timeOf(atTime) - this.pressedAt;
      if (held >= TIMINGS.chargeMilliseconds) {
        this.stopTimer();
        this.startCast();
        return;
      }
      this.stopTimer();
      this.changeState("idle");
      this.emit("charge-cancel", {});
    }
  }

  // One tap with no press and release before it (screen readers, switch access).
  activate(atTime) {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "idle" && this.isStalePress(atTime)) {
      return;
    }
    if (this.state === "idle") {
      this.startCast();
      return;
    }
    if (this.state === "casting" || this.state === "waiting") {
      this.failHook("early");
      return;
    }
    if (this.state === "bite") {
      this.tryHook(this.timeOf(atTime));
      return;
    }
    if (this.state === "landed") {
      this.finishLanding(false);
    }
  }

  // Collects a landed fish.
  pickUp() {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "landed") {
      this.finishLanding(false);
    }
  }

  // Quietly winds in: no Empty Hook and no miss. A fish already caught is picked up.
  reelIn(reason) {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "idle") {
      return;
    }
    this.stopTimer();
    if (this.state === "landing" || this.state === "landed") {
      this.finishLanding(false);
    }
    if (this.state !== "idle") {
      this.changeState("idle");
    }
    this.emit("reel-in", { reason });
  }

  // Moves to another pond: winds in, empties the meter (unless a party layer
  // shares it, marked with isShared = true, so one player cannot empty it for
  // everyone) and announces the pond.
  setPond(pondId) {
    if (pondById(pondId) === null) {
      throw new Error("Unknown pond: " + pondId);
    }
    this.reelIn("pond");
    this.pondId = pondId;
    if (this.focusMeter.isShared !== true) {
      this.focusMeter.reset();
    }
    this.emit("pond", { pondId });
  }

  // Swaps the Focused Fishing meter (a party layer can hand in a shared one).
  setFocusMeter(meter) {
    if (this.unsubscribeFocus) {
      this.unsubscribeFocus();
      this.unsubscribeFocus = null;
    }
    this.focusMeter = meter;
    const session = this;
    this.unsubscribeFocus = meter.onChange(function meterChanged(change) {
      session.emit("focus", { value: change.value, tier: change.tier, previousTier: change.previousTier });
    });
    this.emit("focus", { value: meter.getValue(), tier: meter.getTier(), previousTier: meter.getTier() });
  }

  // Sets how forgiving the hook windows are: 1 (normal) or 2 (double time).
  setHookWindowScale(scale) {
    this.hookWindowScale = cleanScale(scale);
  }

  // True while this pond is one of those with increased activity (activity.js).
  // Asked afresh each time, so it is right when the daily reset passes mid-visit.
  isActivePond() {
    return isActivePond(this.pondId, this.wallClock());
  }

  // A plain picture of where the session is right now.
  getSnapshot() {
    let chargeProgress = 0;
    if (this.state === "charging") {
      const held = this.clock.now() - this.stateStartedAt;
      chargeProgress = Math.max(0, Math.min(1, held / TIMINGS.chargeMilliseconds));
    }
    return {
      state: this.state,
      pondId: this.pondId,
      chargeProgress,
      stateStartedAt: this.stateStartedAt,
      biteStartedAt: this.biteStartedAt,
      landedCatch: this.landedCatch,
      focusValue: this.focusMeter.getValue(),
      focusTier: this.focusMeter.getTier(),
    };
  }

  // Stops everything. A fish that is landing or landed is picked up first.
  destroy() {
    if (this.isDestroyed) {
      return;
    }
    if (this.state === "landing" || this.state === "landed") {
      this.finishLanding(false);
    }
    this.stopTimer();
    this.isDestroyed = true;
    if (this.unsubscribeFocus) {
      this.unsubscribeFocus();
      this.unsubscribeFocus = null;
    }
    this.handlers = {};
  }

  // The hold is long enough (or a tap cast at once): the line flies.
  startCast() {
    this.changeState("casting");
    this.emit("cast", {});
    const session = this;
    this.startTimer(TIMINGS.castSettleMilliseconds, function lineSettled() {
      session.changeState("waiting");
      session.emit("line-out", {});
      const delay = rollBiteDelay(session.random, session.isActivePond());
      session.startTimer(delay, function biteArrived() {
        session.startBite();
      });
    });
  }

  // The bobber goes under. The player has the hook window to react.
  startBite() {
    this.changeState("bite");
    this.biteStartedAt = this.stateStartedAt;
    this.emit("bite", {
      perfectMilliseconds: TIMINGS.perfectWindowMilliseconds * this.hookWindowScale,
      normalMilliseconds: TIMINGS.normalWindowMilliseconds * this.hookWindowScale,
    });
    const session = this;
    this.startTimer(TIMINGS.normalWindowMilliseconds * this.hookWindowScale + LATE_GRACE_MILLISECONDS, function windowClosed() {
      session.failHook("late");
    });
  }

  // An Empty Hook: the line comes in with nothing on it. A miss costs nothing.
  failHook(reason) {
    this.stopTimer();
    this.changeState("idle");
    this.emit("empty", { reason });
  }

  // Tells the session the weather a fish hooked now would be caught in:
  // "clear", "rain" or "storm" (anything else counts as clear).
  setWeather(weather) {
    this.weather = cleanCatchWeather(weather);
  }

  // Tells the session how many people fish at the pond, this player included.
  setGuardianCount(count) {
    this.guardianCount = count;
  }

  // Judges a hook press made at this time during a bite.
  tryHook(pressTime) {
    const elapsed = pressTime - this.biteStartedAt;
    const verdict = judgeHook(elapsed, this.hookWindowScale);
    if (verdict === "empty") {
      this.failHook("late");
      return;
    }
    this.stopTimer();
    const isPerfect = verdict === "perfect";
    this.changeState("hooked");
    this.emit("hook", { quality: verdict, reactionMilliseconds: Math.max(0, elapsed) });
    const isPoukaClose = poukaVisitAt(this.pondId, this.wallClock()) !== null;
    const rolled = rollCatch(this.random, {
      pondId: this.pondId,
      isPerfect,
      focusTier: this.focusMeter.getTier(),
      weather: this.weather,
      isActive: this.isActivePond(),
      isPoukaClose,
      guardianCount: this.guardianCount,
    });
    const catchRecord = {
      fishId: rolled.fishId,
      pondId: rolled.pondId,
      rarity: rolled.rarity,
      weightKilograms: rolled.weightKilograms,
      isLarge: rolled.isLarge,
      isPerfect: rolled.isPerfect,
      weather: rolled.weather,
      isPoukaClose,
      guardianCount: this.guardianCount,
      caughtAt: this.wallClock(),
    };
    this.landedCatch = catchRecord;
    this.focusMeter.recordCatch(catchRecord.rarity);
    this.emit("catch", { catchRecord });
    this.changeState("landing");
    const session = this;
    this.startTimer(TIMINGS.landingMilliseconds, function fishLanded() {
      session.changeState("landed");
      session.emit("land", { catchRecord });
      session.startTimer(TIMINGS.autoPickupMilliseconds, function autoPickup() {
        session.finishLanding(true);
      });
    });
  }

  // Collects the fish (by the player or by the auto timer) and goes back to idle.
  finishLanding(isAuto) {
    const catchRecord = this.landedCatch;
    this.stopTimer();
    this.landedCatch = null;
    if (this.state !== "idle") {
      this.changeState("idle");
    }
    if (catchRecord) {
      this.emit("pickup", { catchRecord, isAuto });
    }
  }
}
