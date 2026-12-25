// Explore: what to do on a device that can't keep up. The ponds and the rooms
// both ask here, so that the level one map came down to is where the next map
// starts, whatever kind it is.
//
//   startingQuality(chosen)   the quality to build with
//   startingSharpness(chosen) how sharp to begin, 0.5 to 1
//   startingGlow(chosen)      whether bright things may glow (finish.js)
//   isGlowTooMuch(quality, sharpness)   whether the glow has to go now
//   rememberLevel(chosen, reached, sharpness, hasGlow)   after every step up or down
//   forgetLevel()             a new choice in Settings begins afresh
//   createFrameCheck()        counts frames and gives an average now and then
//   createPace(sharpness)     decides for a room (a pond asks js/fishing/scene.js)

// How often the frame times are judged, and what counts as a stall instead (as
// in js/fishing/scene.js).
const CHECK_MILLISECONDS = 1500;
const CHECK_FRAMES = 6;
const STALL_MILLISECONDS = 250;
const STALLS_THAT_COUNT = 3;

// The pace of a room, in milliseconds for each picture. The steps are those of a
// pond, but a room is only slow from below 27 pictures a second on.
const SLOW_MILLISECONDS = 38;
const VERY_SLOW_MILLISECONDS = 80;
const FAST_MILLISECONDS = 18;
// Keeping up with the display: within this much of its own shortest frame.
const KEEPING_UP = 1.1;
const SHARPNESS_DOWN = 0.1;
const SHARPNESS_UP = 0.05;
// The least sharpness before a level is given up, and on the lowest one.
const SOFT_FLOOR = 0.8;
const LAST_FLOOR = 0.5;
// The first checks after a start say little: shaders and pictures still load.
const SETTLING_CHECKS = 2;

const LOWER_LEVELS = { ultra: "high", high: "medium", medium: "low", low: "low" };

// The level this device came down to while the page is open: { chosen, reached,
// sharpness, hasGlow }, or null.
let level = null;

// The quality below this one; the lowest stays.
export function lowerQuality(quality) {
  return LOWER_LEVELS[quality];
}

// The quality to start a map with, for what the player chose.
export function startingQuality(chosen) {
  if (level === null || level.chosen !== chosen) {
    return chosen;
  }
  return level.reached;
}

// How sharp to start a map, for what the player chose.
export function startingSharpness(chosen) {
  if (level === null || level.chosen !== chosen) {
    return 1;
  }
  return level.sharpness;
}

// Whether a map starts with its glow, for what the player chose.
export function startingGlow(chosen) {
  if (level === null || level.chosen !== chosen) {
    return true;
  }
  return level.hasGlow;
}

// Whether the glow has to go. On the lowest level that comes before the picture
// gets really soft: losing the glow is hard to see, a blurred place is not. It
// stays away until the player picks a quality again, so that it never flickers.
export function isGlowTooMuch(quality, sharpness) {
  return quality === "low" && sharpness < SOFT_FLOOR;
}

// Keeps the level for the next map.
export function rememberLevel(chosen, reached, sharpness, hasGlow = true) {
  level = { chosen, reached, sharpness, hasGlow };
}

// Begins afresh, because the player chose anew.
export function forgetLevel() {
  level = null;
}

// Counts pictures. add(gap, work, now) takes the milliseconds since the last
// picture and those spent on this one, and returns { averageGap, averageWork,
// shortestFrame } when it is time to judge, or null.
export function createFrameCheck() {
  let startedAt = 0;
  let frames = 0;
  let gapSum = 0;
  let workSum = 0;
  let stalls = 0;
  let shortestFrame = Infinity;

  // Begins to count again, after a pause or a change.
  function forget() {
    startedAt = 0;
    frames = 0;
    gapSum = 0;
    workSum = 0;
  }

  return {
    forget,
    add(gap, work, now) {
      if (gap > 4) {
        shortestFrame = Math.min(shortestFrame, gap);
      }
      // One long gap is a stall (a shader, another tab). When they keep coming,
      // the device really is that slow.
      if (gap < STALL_MILLISECONDS) {
        stalls = 0;
      } else {
        stalls += 1;
      }
      if (stalls === 0 || stalls >= STALLS_THAT_COUNT) {
        frames += 1;
        gapSum += gap;
        workSum += work;
      }
      if (startedAt === 0) {
        startedAt = now;
        return null;
      }
      if (now - startedAt < CHECK_MILLISECONDS || frames < CHECK_FRAMES) {
        return null;
      }
      const sample = { averageGap: gapSum / frames, averageWork: workSum / frames, shortestFrame };
      forget();
      return sample;
    },
  };
}

// The steps of a room. judge(quality, sample) returns "lower" (go down a level),
// "resize" (`sharpness` has changed) or null.
export function createPace(startSharpness) {
  let settling = SETTLING_CHECKS;
  let slowChecks = 0;
  let verySlowChecks = 0;
  // A raise that turned out slow is taken back, and not tried again.
  let ceiling = 1;
  let hasJustRaised = false;

  // Goes to a sharpness in whole hundredths.
  function goTo(sharpness) {
    pace.sharpness = Math.round(sharpness * 100) / 100;
    return "resize";
  }

  const pace = {
    sharpness: startSharpness,
    judge(quality, sample) {
      if (settling > 0) {
        settling -= 1;
        return null;
      }
      const gap = Math.max(sample.averageGap, sample.averageWork);
      const wasRaised = hasJustRaised;
      hasJustRaised = false;
      if (gap > VERY_SLOW_MILLISECONDS) {
        verySlowChecks += 1;
      } else {
        verySlowChecks = 0;
      }
      if (quality !== "low" && verySlowChecks >= 2) {
        verySlowChecks = 0;
        slowChecks = 0;
        return "lower";
      }
      if (gap > SLOW_MILLISECONDS) {
        let floor = SOFT_FLOOR;
        if (quality === "low") {
          floor = LAST_FLOOR;
        }
        if (wasRaised) {
          ceiling = pace.sharpness - SHARPNESS_UP;
        }
        if (pace.sharpness > floor) {
          return goTo(Math.max(floor, pace.sharpness - SHARPNESS_DOWN));
        }
        slowChecks += 1;
        if (quality !== "low" && slowChecks >= 2) {
          slowChecks = 0;
          return "lower";
        }
        return null;
      }
      slowChecks = 0;
      const isKeepingUp = gap < FAST_MILLISECONDS || gap <= sample.shortestFrame * KEEPING_UP;
      if (isKeepingUp && pace.sharpness + SHARPNESS_UP <= ceiling + 0.001) {
        hasJustRaised = true;
        return goTo(pace.sharpness + SHARPNESS_UP);
      }
      return null;
    },
  };
  return pace;
}
