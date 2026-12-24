// The points for one round of Iatros: beat, climbs, sand and damage. All of this is our own choice.
// Everything here is pure.

import { GRADE_POINTS } from "./iatros-beat.js";
import { LEVEL_COUNT, PLATFORM_COUNT, roundHits } from "./iatros-state.js";

// How a round's 1000 points are made up, and what earns all or nothing of a part.
const BEAT_POINTS = 400;
const CLIMB_POINTS = 250;
const SAND_POINTS = 150;
const DAMAGE_POINTS = 200;
const FAST_CLIMB_MILLISECONDS = 8000;
const SLOW_CLIMB_MILLISECONDS = 32000;
const FULL_SAND_MILLISECONDS = 34000;
// A shot counts as much as this many jumps, and each missed volley takes a quarter off it.
const SHOT_WEIGHT = 3;
const MISS_COST = 250;

// The part of `points` a value earns that lies between `best` (all) and `worst` (nothing).
function share(points, value, best, worst) {
  const part = Math.max(0, Math.min(1, (worst - value) / (worst - best)));
  return Math.round(points * part);
}

// How well the beat was kept in one climb, in thousandths. What wasn't done counts as nothing.
function beatQuality(mark) {
  let sum = 0;
  if (mark.shot !== null) {
    sum += SHOT_WEIGHT * Math.max(0, GRADE_POINTS[mark.shot] - MISS_COST * mark.misses);
  }
  for (const grade of mark.jumps) {
    if (grade !== null) {
      sum += GRADE_POINTS[grade];
    }
  }
  return sum / (SHOT_WEIGHT + PLATFORM_COUNT);
}

// The four parts of a round's points.
export function scoreParts(state) {
  let beat = 0;
  let climb = 0;
  let misses = 0;
  for (const mark of state.marks) {
    beat += beatQuality(mark) / LEVEL_COUNT;
    misses += mark.misses;
    if (mark.milliseconds !== null) {
      climb += share(1000, mark.milliseconds, FAST_CLIMB_MILLISECONDS, SLOW_CLIMB_MILLISECONDS) / LEVEL_COUNT;
    }
  }
  return {
    beat: Math.round((beat * BEAT_POINTS) / 1000),
    climb: Math.round((climb * CLIMB_POINTS) / 1000),
    sand: share(SAND_POINTS, -state.sandLeft, -FULL_SAND_MILLISECONDS, 0),
    damage: share(DAMAGE_POINTS, -state.hits, -roundHits(state), 0),
    misses,
  };
}
