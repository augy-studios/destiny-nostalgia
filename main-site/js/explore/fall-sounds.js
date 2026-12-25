// The sound of waterfalls: three loops for all falls of a map together, so that
// ten falls cost no more than one. How loud, how dull and on which side each
// loop is comes from hearing.js; here they are made and played.
//
//   rumble  the deep thunder of a heavy fall, from shaped noise
//   wash    its roar, from shaped noise and Fishing's recording of rain, slowed
//           down
//   spray   splashes and drops near the foot, from shaped noise and the single
//           drops of Fishing's splash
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
// The rain in the roar: how much slower it runs, and its share of the loudness.
const RAIN_PACE = 0.66;
const RAIN_SHARE = 0.55;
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
  for (let index = 0; index < samples.length; index += 1) {
    power += samples[index] * samples[index];
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  return Math.sqrt(power / samples.length + 1e-12);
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

// The roar: noise that is as loud in every octave, with a slow, uneven surge, and
// under it the rain (`rain`: { samples, rate }) running slower than it fell.
export function* makeWash(rate, rain) {
  const count = Math.round((WASH_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  const rainScale = (LOOP_LOUDNESS * RAIN_SHARE) / (yield* loudnessOf(rain.samples));
  const rainStep = (rain.rate / rate) * RAIN_PACE;
  // It starts where there is enough of it left to go on to the end.
  let rainPlace = Math.random() * Math.max(1, rain.samples.length - 2 - count * rainStep);
  // Three slow parts and one quick one add up to such noise (Paul Kellet).
  let slow = 0;
  let middle = 0;
  let fast = 0;
  let surge = 1;
  let surgeTo = 1;
  let nextSurge = 0;
  for (let index = 0; index < count; index += 1) {
    if (index >= nextSurge) {
      surgeTo = randomBetween(0.78, 1.25);
      nextSurge = index + randomBetween(0.08, 0.6) * rate;
    }
    surge += (surgeTo - surge) * (7 / rate);
    const noise = Math.random() * 2 - 1;
    slow = 0.99765 * slow + noise * 0.099046;
    middle = 0.963 * middle + noise * 0.2965164;
    fast = 0.57 * fast + noise * 1.0526913;
    const left = Math.floor(rainPlace);
    const right = (left + 1) % rain.samples.length;
    const drops = rain.samples[left] + (rain.samples[right] - rain.samples[left]) * (rainPlace - left);
    rainPlace = (rainPlace + rainStep) % rain.samples.length;
    samples[index] = (slow + middle + fast + noise * 0.1848) * 0.058 * surge + drops * rainScale;
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  return yield* finishLoop(samples, rate);
}

// The spray: a fine, uneven hiss, many small bubbles that ring as they close, and
// drops of the recording (`splash`: { samples, rate, cuts }, or null without it).
export function* makeSpray(rate, splash) {
  const count = Math.round((SPRAY_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  const lowShare = 1 - Math.exp((-2 * Math.PI * 1900) / rate);
  let low = 0;
  let flutter = 1;
  let flutterTo = 1;
  let nextFlutter = 0;
  for (let index = 0; index < count; index += 1) {
    if (index >= nextFlutter) {
      flutterTo = randomBetween(0.35, 1.5);
      nextFlutter = index + randomBetween(0.01, 0.09) * rate;
    }
    flutter += (flutterTo - flutter) * (60 / rate);
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * lowShare;
    samples[index] = (noise - low) * 0.05 * flutter;
    if (index % MAKE_SAMPLES === 0) {
      yield;
    }
  }
  const bubbleCount = Math.round(75 * (count / rate));
  for (let bubble = 0; bubble < bubbleCount; bubble += 1) {
    addBubble(samples, rate);
    if (bubble % 8 === 0) {
      yield;
    }
  }
  if (splash !== null) {
    const dropCount = Math.round(22 * (count / rate));
    for (let drop = 0; drop < dropCount; drop += 1) {
      addDrop(samples, rate, splash);
      if (drop % 8 === 0) {
        yield;
      }
    }
  }
  return yield* finishLoop(samples, rate);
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

// One of the recording's single drops somewhere in the samples, at a pitch of its
// own.
function addDrop(samples, rate, splash) {
  const cut = splash.cuts[Math.floor(Math.random() * splash.cuts.length)];
  const from = Math.floor(cut[0] * splash.rate);
  const step = (splash.rate / rate) * randomBetween(0.8, 2.1);
  const span = Math.floor(((cut[1] - cut[0]) * splash.rate) / step);
  const start = Math.floor(Math.random() * samples.length);
  const level = randomBetween(0.6, 2.4);
  for (let index = 0; index < span && start + index < samples.length; index += 1) {
    const share = index / span;
    samples[start + index] += splash.samples[Math.floor(from + index * step)] * level * Math.min(1, share * 12, (1 - share) * 4);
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
    if (rain === null) {
      return null;
    }
    return makeWash(LOOP_RATE, rain);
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
