// The sound of the wind outside a room with weather (room-weather.js): three
// loops made in the browser from noise, so nothing is loaded for them. How loud
// and how dull each one is comes from hearWind(); they are played by fall-sounds.js
// through the mixer of js/fishing/fishing-sounds.js, so the sound switch, the
// volume and a hidden tab reach them too.
//
//   rumble  the deep push of a storm against the walls, as heavy falls have it
//   rush    the air itself, swelling and sinking
//   howl    two thin tones that climb and fall with it, as wind makes them round
//           the edges of a building
import { BLEND_SECONDS, LOOP_RATE, MAKE_SAMPLES, createLoopSounds, finishLoop, makeRumble, randomBetween } from "./fall-sounds.js";

// Their lengths differ, so that they never come round together.
const RUSH_SECONDS = 13.1;
const HOWL_SECONDS = 17.3;
// The rush gets softer from here up (Hz).
const RUSH_CUTOFF = 900;
// What lies below this is left to the rumble (Hz).
const RUSH_FLOOR = 120;
// How loud each loop plays at level 1.
const WIND_GAINS = { rumble: 0.85, rush: 1.7, howl: 0.5 };
// The two tones of the howl: the lowest and highest pitch of each (Hz), and how
// sharp they stand out of the noise (smaller is sharper).
const HOWL_TONES = [{ lowest: 260, highest: 520, width: 0.05 }, { lowest: 480, highest: 980, width: 0.035 }];

// Makes a number that wanders between two others, a new aim every now and then.
// next() gives its value for one sample more.
function createWander(rate, { lowest, highest, shortest, longest }) {
  let value = randomBetween(lowest, highest);
  let aim = value;
  let left = 0;
  let ease = 1;
  return function next() {
    if (left <= 0) {
      const seconds = randomBetween(shortest, longest);
      aim = randomBetween(lowest, highest);
      left = Math.round(seconds * rate);
      ease = 2.5 / (seconds * rate);
    }
    left -= 1;
    value += (aim - value) * ease;
    return value;
  };
}

// The rush: noise that is as loud in every octave up to RUSH_CUTOFF and fades above
// it, so that it blows and doesn't hiss, in slow swells. Without its bass the same
// loudness goes to what the ear hears best.
export function* makeRush(rate) {
  const count = Math.round((RUSH_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  const swell = createWander(rate, { lowest: 0.3, highest: 1.5, shortest: 0.5, longest: 2.4 });
  // Three slow parts and one quick one add up to such noise (Paul Kellet).
  let slow = 0;
  let middle = 0;
  let fast = 0;
  const dullShare = 1 - Math.exp((-2 * Math.PI * RUSH_CUTOFF) / rate);
  const floorShare = 1 - Math.exp((-2 * Math.PI * RUSH_FLOOR) / rate);
  let once = 0;
  let twice = 0;
  let bass = 0;
  for (let index = 0; index < count; index += 1) {
    const noise = Math.random() * 2 - 1;
    slow = 0.99765 * slow + noise * 0.099046;
    middle = 0.963 * middle + noise * 0.2965164;
    fast = 0.57 * fast + noise * 1.0526913;
    once += (slow + middle + fast + noise * 0.1848 - once) * dullShare;
    twice += (once - twice) * dullShare;
    bass += (twice - bass) * floorShare;
    samples[index] = (twice - bass) * 0.058 * swell();
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  return yield* finishLoop(samples, rate);
}

// The howl: noise that rings at two wandering pitches, each louder the higher it
// climbs, as real wind does.
export function* makeHowl(rate) {
  const count = Math.round((HOWL_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  for (const { lowest, highest, width } of HOWL_TONES) {
    const climb = createWander(rate, { lowest: 0, highest: 1, shortest: 0.7, longest: 3 });
    let low = 0;
    let band = 0;
    for (let index = 0; index < count; index += 1) {
      const share = climb();
      const pitch = lowest + (highest - lowest) * share;
      const step = 2 * Math.sin((Math.PI * pitch) / rate);
      // A ringing filter: `band` holds only what is near the pitch.
      low += step * band;
      const high = (Math.random() * 2 - 1) * width - low - width * band;
      band += step * high;
      samples[index] += band * (0.15 + 0.85 * share * share);
      if (index % MAKE_SAMPLES === 0) {
        yield;
      }
    }
  }
  return yield* finishLoop(samples, rate);
}

// Begins to make one of the loops. Returns its steps.
function beginWindLoop(name) {
  if (name === "rumble") {
    return makeRumble(LOOP_RATE);
  }
  if (name === "rush") {
    return makeRush(LOOP_RATE);
  }
  return makeHowl(LOOP_RATE);
}

// Makes the sound of the wind: { prepare(heard), play(heard), stop(), getStatus() }
// as createLoopSounds() of fall-sounds.js has it, `heard` from hearWind().
export function createWindSounds(getMixer) {
  return createLoopSounds(getMixer, { gains: WIND_GAINS, order: ["rush", "rumble", "howl"], beginLoop: beginWindLoop });
}
