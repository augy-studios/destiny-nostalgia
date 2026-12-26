// The sound of waterfalls: three loops for all falls of a map together, so that
// ten falls cost no more than one. How loud, how dull and on which side each
// loop is comes from hearing.js; here they are made and played.
//
//   rumble  the deep thunder of a heavy fall, from shaped noise
//   wash    its roar: many of Fishing's recorded laps tumbling over each other, a
//           low body of shaped noise, and a little of its rain, slowed down
//   spray   splashes and drops near the foot, cut from Fishing's splash, and small
//           bubbles
//
// Even noise is heard as hiss, so what lies above some 2 kHz comes from the
// recordings, in pieces that come and go. Noise only stands in up there when a
// recording can't load.
//
// They play into the mixer of js/fishing/fishing-sounds.js, so the sound switch,
// the volume and a hidden tab reach them too. A loop only exists while it is
// heard.

// The loops made here need no more than this rate (samples a second).
export const LOOP_RATE = 22050;
// Their lengths differ, so that they never come round together.
const RUMBLE_SECONDS = 8.3;
const WASH_SECONDS = 11.9;
const SPRAY_SECONDS = 9.7;
// This much of a loop's end is blended into its start.
export const BLEND_SECONDS = 1;
// The loudness every loop made here is brought to (root mean square).
const LOOP_LOUDNESS = 0.1;
// How loud each loop plays at level 1.
const LOOP_GAINS = { rumble: 0.6, wash: 1.5, spray: 0.9 };
// The roar's parts, by their share of the loudness: the low body, the laps and the
// rain. The body keeps what is below BODY_CUTOFF, the rain what is between its two
// (Hz); the rain runs slower than it fell.
const BODY_SHARE = 0.55;
const LAPS_SHARE = 0.75;
const RAIN_SHARE = 0.2;
const BODY_CUTOFF = 650;
const RAIN_CUTOFFS = [300, 2200];
const RAIN_PACE = 0.66;
// So many laps start every second, at paces between these two.
const LAPS_A_SECOND = 5;
const LAP_PACES = [0.6, 1.1];
// The spray's splashes and drops, and bubbles, a second.
const SPLASHES_A_SECOND = 8;
const DROPS_A_SECOND = 22;
const BUBBLES_A_SECOND = 75;
// Making a loop may take this long at a time (milliseconds), so that no frame
// comes late for it, and yet all three are there soon on a slow phone.
const MAKE_MILLISECONDS = 4;
// So many samples are made between two looks at the clock, about.
export const MAKE_SAMPLES = 6000;
// How gently everything follows (time constants, seconds).
const FOLLOW_SECONDS = 0.35;
const FADE_SECONDS = 0.12;
const RELEASE_MILLISECONDS = 700;
// A loop that has been silent this long is let go (seconds).
const SILENT_SECONDS = 3;
// Changes smaller than these are left out.
const LEVEL_STEP = 0.004;
const PAN_STEP = 0.02;
const CUTOFF_STEP = 0.04;

// A random number from low up to high.
export function randomBetween(low, high) {
  return low + Math.random() * (high - low);
}

// Finds the loudness of samples (root mean square). Like everything that makes a
// loop here it is a generator, so that the work can be spread out.
function* loudnessOf(samples) {
  let power = 0;
  for (let first = 0; first < samples.length; first += MAKE_SAMPLES) {
    power += powerOf(samples, first, Math.min(samples.length, first + MAKE_SAMPLES));
    yield;
  }
  return Math.sqrt(power / samples.length + 1e-12);
}

// The power of one stretch of samples, from `first` up to `end`. The long loops here
// are functions of their own because a loop inside a generator runs many times slower.
function powerOf(samples, first, end) {
  let power = 0;
  for (let index = first; index < end; index += 1) {
    power += samples[index] * samples[index];
  }
  return power;
}

// Calls fillStretch(first, end) for one stretch of `count` samples after another.
function* inStretches(count, fillStretch) {
  for (let first = 0; first < count; first += MAKE_SAMPLES) {
    fillStretch(first, Math.min(count, first + MAKE_SAMPLES));
    yield;
  }
}

// Makes the finished loop of `samples`, in place: blends their last second into
// their start, at even loudness, so that what is left loops without a seam, and
// brings it to LOOP_LOUDNESS.
export function* finishLoop(samples, rate) {
  const blendCount = Math.round(BLEND_SECONDS * rate);
  const length = samples.length - blendCount;
  const loop = samples.subarray(0, length);
  for (let index = 0; index < blendCount; index += 1) {
    const angle = (index / blendCount) * (Math.PI / 2);
    loop[index] = samples[index] * Math.sin(angle) + samples[length + index] * Math.cos(angle);
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  const scale = LOOP_LOUDNESS / (yield* loudnessOf(loop));
  for (let index = 0; index < length; index += 1) {
    loop[index] *= scale;
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  return loop;
}

// The rumble: noise with only its lowest part left, that heaves and tumbles as
// the water comes down in lumps. Returns the finished loop, as the others do.
export function* makeRumble(rate) {
  const count = Math.round((RUMBLE_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  const deepShare = 1 - Math.exp((-2 * Math.PI * 95) / rate);
  const middleShare = 1 - Math.exp((-2 * Math.PI * 300) / rate);
  const floorShare = 1 - Math.exp((-2 * Math.PI * 32) / rate);
  let deep = 0;
  let deeper = 0;
  let middle = 0;
  let floor = 0;
  let heave = 1;
  let heaveTo = 1;
  let nextHeave = 0;
  for (let index = 0; index < count; index += 1) {
    if (index >= nextHeave) {
      heaveTo = randomBetween(0.6, 1.45);
      nextHeave = index + randomBetween(0.05, 0.4) * rate;
    }
    heave += (heaveTo - heave) * (9 / rate);
    const noise = Math.random() * 2 - 1;
    deep += (noise - deep) * deepShare;
    deeper += (deep - deeper) * deepShare;
    middle += (noise - middle) * middleShare;
    const body = deeper * 3.2 * heave + middle * 0.34;
    floor += (body - floor) * floorShare;
    samples[index] = body - floor;
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  return yield* finishLoop(samples, rate);
}

// Adds `part` to `samples`, brought to this share of LOOP_LOUDNESS.
function* addShare(samples, part, share) {
  const scale = (LOOP_LOUDNESS * share) / (yield* loudnessOf(part));
  yield* inStretches(samples.length, (first, end) => { addScaled(samples, part, scale, first, end); });
}

// Adds one stretch of `part`, times `scale`.
function addScaled(samples, part, scale, first, end) {
  for (let index = first; index < end; index += 1) {
    samples[index] += part[index] * scale;
  }
}

// How far a simple filter at this cutoff (Hz) moves with every sample.
function filterShare(cutoff, rate) {
  return 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
}

// The low body of the roar: noise that is as loud in every octave, dulled, with a
// slow, uneven surge.
function* makeBody(count, rate) {
  const samples = new Float32Array(count);
  const share = filterShare(BODY_CUTOFF, rate);
  // What goes on from one stretch to the next.
  const state = { slow: 0, middle: 0, once: 0, twice: 0, surge: 1, surgeTo: 1, nextSurge: 0 };
  yield* inStretches(count, (first, end) => {
    // Two slow parts add up to such noise in the depths (Paul Kellet). These are
    // copies, because the loop runs many times slower on what it shares.
    let { slow, middle, once, twice, surge, surgeTo, nextSurge } = state;
    for (let index = first; index < end; index += 1) {
      if (index >= nextSurge) {
        surgeTo = randomBetween(0.6, 1.4);
        nextSurge = index + randomBetween(0.08, 0.6) * rate;
      }
      surge += (surgeTo - surge) * (7 / rate);
      const noise = Math.random() * 2 - 1;
      slow = 0.99765 * slow + noise * 0.099046;
      middle = 0.963 * middle + noise * 0.2965164;
      once += (slow + middle - once) * share;
      twice += (once - twice) * share;
      samples[index] = twice * surge;
    }
    Object.assign(state, { slow, middle, once, twice, surge, surgeTo, nextSurge });
  });
  return samples;
}

// The rain running slower than it fell, without its rumble and its hiss.
function* makeSlowRain(count, rate, rain) {
  const samples = new Float32Array(count);
  const step = (rain.rate / rate) * RAIN_PACE;
  const lowShare = filterShare(RAIN_CUTOFFS[0], rate);
  const highShare = filterShare(RAIN_CUTOFFS[1], rate);
  // It starts where there is enough of it left to go on to the end.
  const state = { place: Math.random() * Math.max(1, rain.samples.length - 2 - count * step), low: 0, once: 0, twice: 0 };
  const source = rain.samples;
  yield* inStretches(count, (first, end) => {
    let { place, low, once, twice } = state;
    for (let index = first; index < end; index += 1) {
      const left = Math.floor(place);
      const right = (left + 1) % source.length;
      const drops = source[left] + (source[right] - source[left]) * (place - left);
      place = (place + step) % source.length;
      low += (drops - low) * lowShare;
      once += (drops - low - once) * highShare;
      twice += (once - twice) * highShare;
      samples[index] = twice;
    }
    Object.assign(state, { place, low, once, twice });
  });
  return samples;
}

// The roar. `rain` is { samples, rate }; `laps` is { samples, rate, cuts }, or null
// without them: then the body is all there is under the rain.
export function* makeWash(rate, rain, laps) {
  const count = Math.round((WASH_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  yield* addShare(samples, yield* makeBody(count, rate), BODY_SHARE);
  yield* addShare(samples, yield* makeSlowRain(count, rate, rain), RAIN_SHARE);
  if (laps !== null) {
    const water = new Float32Array(count);
    const lapCount = Math.round(LAPS_A_SECOND * (count / rate));
    for (let lap = 0; lap < lapCount; lap += 1) {
      const cut = laps.cuts[Math.floor(Math.random() * laps.cuts.length)];
      yield* addPiece(water, rate, laps, cut, { pace: randomBetween(LAP_PACES[0], LAP_PACES[1]), level: randomBetween(0.4, 1.6), rise: 3, fall: 2 });
    }
    yield* addShare(samples, water, LAPS_SHARE);
  }
  return yield* finishLoop(samples, rate);
}

// The spray: small bubbles that ring as they close, and splashes and single drops of
// the recording (`splash`: { samples, rate, cuts, splashes }, or null without it:
// then a faint, uneven hiss stands in for them).
export function* makeSpray(rate, splash) {
  const count = Math.round((SPRAY_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  const bubbleCount = Math.round(BUBBLES_A_SECOND * (count / rate));
  for (let bubble = 0; bubble < bubbleCount; bubble += 1) {
    addBubble(samples, rate);
    if (bubble % 8 === 0) {
      yield;
    }
  }
  if (splash === null) {
    yield* addHiss(samples, rate);
    return yield* finishLoop(samples, rate);
  }
  const splashCount = Math.round(SPLASHES_A_SECOND * (count / rate));
  for (let piece = 0; piece < splashCount; piece += 1) {
    const cut = splash.splashes[Math.floor(Math.random() * splash.splashes.length)];
    const level = 0.08 + 0.4 * Math.pow(Math.random(), 2);
    yield* addPiece(samples, rate, splash, cut, { pace: randomBetween(0.6, 1.3), level, rise: 12, fall: 1.5 });
  }
  const dropCount = Math.round(DROPS_A_SECOND * (count / rate));
  for (let drop = 0; drop < dropCount; drop += 1) {
    const cut = splash.cuts[Math.floor(Math.random() * splash.cuts.length)];
    yield* addPiece(samples, rate, splash, cut, { pace: randomBetween(0.8, 2.1), level: randomBetween(0.6, 2.4), rise: 12, fall: 4 });
  }
  return yield* finishLoop(samples, rate);
}

// Adds a faint hiss that flutters, for a spray without its recording.
function* addHiss(samples, rate) {
  const lowShare = filterShare(1900, rate);
  let low = 0;
  let flutter = 1;
  let flutterTo = 1;
  let nextFlutter = 0;
  for (let index = 0; index < samples.length; index += 1) {
    if (index >= nextFlutter) {
      flutterTo = randomBetween(0, 1.5);
      nextFlutter = index + randomBetween(0.01, 0.09) * rate;
    }
    flutter += (flutterTo - flutter) * (60 / rate);
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * lowShare;
    samples[index] += (noise - low) * 0.02 * flutter;
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
}

// One bubble somewhere in the samples: a short tone that climbs a little while it
// dies away. The smaller, the higher and the shorter. A turning arrow makes the
// tone, which costs far less than a sine for every sample.
function addBubble(samples, rate) {
  const start = Math.floor(Math.random() * samples.length);
  const lowest = 420 + 2600 * Math.pow(Math.random(), 1.6);
  const fade = Math.min(0.03, 20 / lowest) * rate;
  const span = Math.min(samples.length - start, Math.round(fade * 5));
  const level = (0.03 + 0.12 * Math.pow(Math.random(), 3)) * Math.sqrt(800 / lowest);
  const rise = 0.001 * rate;
  const shrink = Math.exp(-1 / fade);
  let across = level;
  let up = 0;
  let cosine = 0;
  let sine = 0;
  for (let index = 0; index < span; index += 1) {
    if (index % 32 === 0) {
      const turn = (2 * Math.PI * lowest * (1 + (0.35 * index) / span)) / rate;
      cosine = Math.cos(turn) * shrink;
      sine = Math.sin(turn) * shrink;
    }
    const before = across;
    across = before * cosine - up * sine;
    up = before * sine + up * cosine;
    samples[start + index] += up * Math.min(1, index / rise);
  }
}

// Adds a piece of a recording (`recording`: { samples, rate }, `cut`: from and to in
// seconds) somewhere in the samples. `pace` is its speed and pitch; it comes in over
// one part in `rise` of its length and goes out over one part in `fall`.
function* addPiece(samples, rate, recording, cut, { pace, level, rise, fall }) {
  const step = (recording.rate / rate) * pace;
  const span = Math.floor(((cut[1] - cut[0]) * recording.rate) / step);
  const start = Math.floor(Math.random() * samples.length);
  const end = Math.min(span, samples.length - start);
  const piece = { source: recording.samples, from: Math.floor(cut[0] * recording.rate), step, span, start, level, riseCount: span / rise, fallCount: span / fall };
  for (let index = 0; index < end; index += MAKE_SAMPLES) {
    addPartOfPiece(samples, piece, index, Math.min(end, index + MAKE_SAMPLES));
    yield;
  }
}

// Adds one stretch of a piece, from `first` up to `end`.
function addPartOfPiece(samples, { source, from, step, span, start, level, riseCount, fallCount }, first, end) {
  for (let index = first; index < end; index += 1) {
    let envelope = level;
    if (index < riseCount) {
      envelope = (level * index) / riseCount;
    }
    if (span - index < fallCount) {
      envelope *= (span - index) / fallCount;
    }
    const place = from + index * step;
    const left = Math.floor(place);
    const before = source[left];
    samples[start + index] += (before + (source[left + 1] - before) * (place - left)) * envelope;
  }
}

// Begins to make one of the falls' loops. Returns its steps, or null while what it
// is made from hasn't loaded.
function beginFallLoop(name, mixer) {
  if (name === "rumble") {
    return makeRumble(LOOP_RATE);
  }
  if (name === "wash") {
    const rain = mixer.rainRecording();
    if (rain === null || !mixer.isWaterSettled()) {
      return null;
    }
    return makeWash(LOOP_RATE, rain, mixer.waterLaps());
  }
  if (!mixer.isSplashSettled()) {
    return null;
  }
  return makeSpray(LOOP_RATE, mixer.splashDrops());
}

// Makes the sound of the falls: see createLoopSounds().
export function createFallSounds(getMixer) {
  return createLoopSounds(getMixer, { gains: LOOP_GAINS, order: ["wash", "rumble", "spray"], beginLoop: beginFallLoop });
}

// Makes and plays a few loops that follow where the orb is; wind-sounds.js uses it
// too. getMixer() is that of createFishingSounds: null while nothing can be heard.
//   gains            how loud each loop plays at level 1, by its name
//   order            their names, the one that is wanted first in front
//   beginLoop(name, mixer)  a generator that ends with the loop's samples, or null
//                    while it can't begin yet
// Returns { prepare(heard), play(heard), stop(), getStatus() }.
export function createLoopSounds(getMixer, { gains, order, beginLoop }) {
  // The loops made so far, by name. They stay for the next visit.
  const buffers = {};
  // The loop being made: { name, steps }, or null.
  let making = null;
  // Those playing now, by name.
  const playing = new Map();

  // A buffer with two sides from one loop: the other side hears it half a round
  // later, so that the sound is as wide as water is.
  function twoSided(context, loop) {
    const buffer = context.createBuffer(2, loop.length, LOOP_RATE);
    const half = Math.floor(loop.length / 2);
    buffer.getChannelData(0).set(loop);
    buffer.getChannelData(1).set(loop.subarray(half));
    buffer.getChannelData(1).set(loop.subarray(0, half), loop.length - half);
    return buffer;
  }

  // The next loop that can be made now, begun, or null: what is loudest where the
  // orb is comes first, and otherwise what is heard furthest.
  function beginNext(mixer, heard) {
    const missing = order.filter((name) => { return buffers[name] === undefined; });
    missing.sort((first, second) => { return heard[second].level - heard[first].level; });
    for (const name of missing) {
      const steps = beginLoop(name, mixer);
      if (steps !== null) {
        return { name, steps };
      }
    }
    return null;
  }

  // Gets on with making the loops, a little every time, so that they are there
  // before they are needed. `heard` is what play() gets.
  function prepare(heard) {
    const mixer = getMixer();
    if (mixer === null) {
      return;
    }
    if (making === null) {
      making = beginNext(mixer, heard);
    }
    if (making === null) {
      return;
    }
    const until = performance.now() + MAKE_MILLISECONDS;
    while (performance.now() < until) {
      const step = making.steps.next();
      if (step.done) {
        buffers[making.name] = twoSided(mixer.context, step.value);
        making = null;
        return;
      }
    }
  }

  // Starts a loop, silent, from anywhere in it. Returns false while it can't.
  function start(name, mixer, heard) {
    const { context } = mixer;
    const buffer = buffers[name];
    if (buffer === undefined) {
      return false;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = heard.cutoff;
    filter.Q.value = 0.5;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    const nodes = [source, filter, gain];
    let panner = null;
    if (typeof context.createStereoPanner === "function") {
      panner = context.createStereoPanner();
      panner.pan.value = heard.pan;
      gain.connect(panner);
      panner.connect(mixer.destination);
      nodes.push(panner);
    } else {
      gain.connect(mixer.destination);
    }
    source.start(context.currentTime, Math.random() * buffer.duration);
    playing.set(name, { context, source, filter, gain, panner, nodes, level: 0, cutoff: heard.cutoff, pan: heard.pan, silentSince: null });
    return true;
  }

  // Brings a loop to what is heard now.
  function follow(name, loop, heard) {
    const now = loop.context.currentTime;
    if (Math.abs(heard.level - loop.level) > LEVEL_STEP || (heard.level === 0 && loop.level > 0)) {
      loop.level = heard.level;
      loop.gain.gain.setTargetAtTime(heard.level * gains[name], now, FOLLOW_SECONDS);
    }
    if (heard.level === 0) {
      return;
    }
    if (Math.abs(heard.cutoff / loop.cutoff - 1) > CUTOFF_STEP) {
      loop.cutoff = heard.cutoff;
      loop.filter.frequency.setTargetAtTime(heard.cutoff, now, FOLLOW_SECONDS);
    }
    if (loop.panner !== null && Math.abs(heard.pan - loop.pan) > PAN_STEP) {
      loop.pan = heard.pan;
      loop.panner.pan.setTargetAtTime(heard.pan, now, FOLLOW_SECONDS / 2);
    }
  }

  // Fades a loop out, and lets go of it when it is silent.
  function release(name) {
    const loop = playing.get(name);
    playing.delete(name);
    if (loop.context.state !== "closed") {
      loop.gain.gain.cancelScheduledValues(loop.context.currentTime);
      loop.gain.gain.setTargetAtTime(0, loop.context.currentTime, FADE_SECONDS);
    }
    setTimeout(() => {
      loop.source.stop();
      for (const node of loop.nodes) {
        node.disconnect();
      }
    }, RELEASE_MILLISECONDS);
  }

  function stop() {
    for (const name of [...playing.keys()]) {
      release(name);
    }
  }

  return {
    prepare,
    // Plays what hearFalls() of hearing.js or hearWind() of room-weather.js says. Meant to be called several times
    // a second.
    play(heard) {
      const mixer = getMixer();
      if (mixer === null) {
        stop();
        return;
      }
      for (const name of Object.keys(gains)) {
        if (playing.has(name) && playing.get(name).context !== mixer.context) {
          release(name);
        }
        if (!playing.has(name)) {
          if (heard[name].level === 0 || !start(name, mixer, heard[name])) {
            continue;
          }
        }
        const loop = playing.get(name);
        follow(name, loop, heard[name]);
        const now = mixer.context.currentTime;
        if (loop.level > 0) {
          loop.silentSince = null;
        } else if (loop.silentSince === null) {
          loop.silentSince = now;
        } else if (now - loop.silentSince > SILENT_SECONDS) {
          release(name);
        }
      }
    },
    stop,
    // What is playing now, for the tests.
    getStatus() {
      const levels = {};
      let nodes = 0;
      for (const [name, loop] of playing) {
        levels[name] = { level: loop.level, cutoff: loop.cutoff, pan: loop.pan };
        nodes += loop.nodes.length;
      }
      return { levels, nodes };
    },
  };
}
