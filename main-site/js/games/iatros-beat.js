// The beat of Iatros: Diastole, a count of four that repeats for as long as a climb lasts.
// This file only does sums with times, so the rules, the screen (its flashes, clicks and
// buzzes) and the server all count in exactly the same way. Everything here is pure.
//
// A beat has a number, counted from 0 at `startAt`. Beats 0, 1, 2 and 3 are "one, two, three,
// four", and then it goes round again. On every "four" whoever stands on the ground is thrown
// into the air.
//
// A beat lasts one second, as timed from a recording of the fight (within 0.02 s). There the count
// also rests for about four seconds after each "four". We leave that rest out, so that nobody
// stands about waiting for the next "one".

export const BEAT_MILLISECONDS = 1000;
export const BEATS_IN_COUNT = 4;
export const COUNT_MILLISECONDS = BEAT_MILLISECONDS * BEATS_IN_COUNT;

// How far from the beat a press may be, in milliseconds either way.
export const PERFECT_MILLISECONDS = 80;
export const GOOD_MILLISECONDS = 170;
// Further off is "early" or "late". That still breaks a cube, but it costs sand.
export const SHOT_WINDOW_MILLISECONDS = 300;
export const JUMP_WINDOW_MILLISECONDS = 280;

// How long somebody the count throws is in the air, counted from the "four".
export const THROWN_MILLISECONDS = 900;

// The lag a player may set for their device: how much later their presses arrive than the
// beat they hear and see. It is fixed when the game starts.
export const LEAST_LAG_MILLISECONDS = -150;
export const MOST_LAG_MILLISECONDS = 350;

// What a press on the beat is worth, in thousandths.
export const GRADE_POINTS = { perfect: 1000, good: 850, early: 450, late: 450 };

// The number of the beat nearest to a moment.
export function nearestBeat(startAt, time) {
  return Math.round((time - startAt) / BEAT_MILLISECONDS);
}

// The number of the "four" nearest to a moment, the first "four" at the earliest.
export function nearestFour(startAt, time) {
  const firstFour = BEATS_IN_COUNT - 1;
  const count = Math.round((time - startAt - firstFour * BEAT_MILLISECONDS) / COUNT_MILLISECONDS);
  return Math.max(0, count) * BEATS_IN_COUNT + firstFour;
}

// When a beat falls.
export function beatTime(startAt, beat) {
  return startAt + beat * BEAT_MILLISECONDS;
}

// Whether a beat is a "four".
export function isFour(beat) {
  return beat >= 0 && beat % BEATS_IN_COUNT === BEATS_IN_COUNT - 1;
}

// The number of the last "four" that has come by a moment, or null before the first.
export function lastFour(startAt, time) {
  const beat = Math.floor((time - startAt) / BEAT_MILLISECONDS);
  const four = beat - ((beat + 1) % BEATS_IN_COUNT);
  if (beat < BEATS_IN_COUNT - 1) {
    return null;
  }
  return four;
}

// What a press this many milliseconds from its beat is called (less than 0 is before the beat):
// "perfect", "good", "early" or "late", or "off" when it is outside the window.
export function gradeOf(error, windowMilliseconds) {
  const distance = Math.abs(error);
  if (distance <= PERFECT_MILLISECONDS) {
    return "perfect";
  }
  if (distance <= GOOD_MILLISECONDS) {
    return "good";
  }
  if (distance > windowMilliseconds) {
    return "off";
  }
  if (error < 0) {
    return "early";
  }
  return "late";
}

// The worst of some grades: the one that is worth least.
export function worstGrade(grades) {
  return grades.reduce((worst, grade) => {
    if (GRADE_POINTS[grade] < GRADE_POINTS[worst]) {
      return grade;
    }
    return worst;
  });
}

// Keeps a lag inside what the rules take, in whole milliseconds.
export function cleanLag(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(LEAST_LAG_MILLISECONDS, Math.min(MOST_LAG_MILLISECONDS, Math.round(value)));
}

// Works out a device's lag from a little tapping test: how far after its beat each tap came,
// in milliseconds. Uses the middle value, so that one wild tap changes nothing. Returns null
// when there are fewer than eight taps, or they are too scattered to say anything.
export function lagFromTaps(errors) {
  if (errors.length < 8) {
    return null;
  }
  const sorted = [...errors].sort((first, second) => {
    return first - second;
  });
  const quarter = Math.floor(sorted.length / 4);
  if (sorted[sorted.length - 1 - quarter] - sorted[quarter] > 180) {
    return null;
  }
  return cleanLag(sorted[Math.floor(sorted.length / 2)]);
}
