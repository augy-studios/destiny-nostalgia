// The time every player agrees on. A device's own clock can be minutes out, so
// this asks the site for the time (/api/now) and keeps the difference. Until
// the answer is there, and with no connection, the device's own clock has to
// do.

const TIME_URL = "/api/now";
// An answer that took longer than this says little about the time, so it is
// asked again, up to MOST_TRIES times, and the quickest answer counts. (The
// first request can have to wake the server.)
const QUICK_MILLISECONDS = 300;
const MOST_TRIES = 3;
const GIVE_UP_MILLISECONDS = 6000;
// Asks again after this long, and this long after a failure.
const FRESH_MILLISECONDS = 30 * 60 * 1000;
const RETRY_MILLISECONDS = 30000;
// The device's clock was put right, or it slept: its two clocks have moved
// apart by more than this.
const DRIFT_MILLISECONDS = 1000;

// Asks the site for the time. Resolves to milliseconds since 1970, or throws.
async function askForTime() {
  const response = await fetch(TIME_URL, { cache: "no-store", signal: AbortSignal.timeout(GIVE_UP_MILLISECONDS) });
  if (!response.ok) {
    throw new Error("the time answered " + response.status);
  }
  const reply = await response.json();
  return reply.now;
}

// Makes the clock. testParts (tests only) can replace askForTime(), deviceNow()
// (the device's clock, which can be changed) and steadyNow() (one that only
// ever counts on). Returns { now(), check() }.
export function createSharedClock(testParts) {
  let parts = {
    askForTime,
    deviceNow() {
      return Date.now();
    },
    steadyNow() {
      return performance.now();
    },
  };
  if (testParts !== undefined) {
    parts = { ...parts, ...testParts };
  }

  // What to add to the device's clock.
  let offset = 0;
  // How far apart the device's two clocks were when the offset was found, or
  // null before the first answer.
  let gap = null;
  let nextAskAt = -Infinity;
  let asking = null;

  // Asks for the time until an answer is quick enough, and keeps the best.
  async function ask() {
    let best = null;
    for (let tries = 0; tries < MOST_TRIES; tries += 1) {
      const sentAt = parts.steadyNow();
      let siteTime = NaN;
      try {
        siteTime = await parts.askForTime();
      } catch (error) {
        break;
      }
      const tookMilliseconds = parts.steadyNow() - sentAt;
      if (!Number.isFinite(siteTime)) {
        break;
      }
      if (best === null || tookMilliseconds < best.tookMilliseconds) {
        // The site read its clock about halfway through the wait.
        best = {
          tookMilliseconds,
          offset: siteTime + tookMilliseconds / 2 - parts.deviceNow(),
          gap: parts.deviceNow() - parts.steadyNow(),
        };
      }
      if (tookMilliseconds <= QUICK_MILLISECONDS) {
        break;
      }
    }
    asking = null;
    if (best === null) {
      nextAskAt = parts.steadyNow() + RETRY_MILLISECONDS;
      return;
    }
    offset = best.offset;
    gap = best.gap;
    nextAskAt = parts.steadyNow() + FRESH_MILLISECONDS;
  }

  return {
    // The time now, in milliseconds since 1970.
    now() {
      return Math.round(parts.deviceNow() + offset);
    },
    // Asks for the time when that is due: at first, every half an hour, and
    // when the device's clock has been changed. Cheap to call often. Resolves
    // when there is nothing (more) to wait for; never rejects.
    check() {
      if (asking !== null) {
        return asking;
      }
      const hasDrifted = gap !== null && Math.abs(parts.deviceNow() - parts.steadyNow() - gap) > DRIFT_MILLISECONDS;
      if (hasDrifted) {
        // Asked for once; a failure then waits like any other.
        gap = null;
        nextAskAt = -Infinity;
      }
      if (parts.steadyNow() < nextAskAt) {
        return Promise.resolve();
      }
      asking = ask();
      return asking;
    },
  };
}

// The one clock the site uses.
export const sharedClock = createSharedClock();
