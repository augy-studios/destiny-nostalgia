// The sounds of a ride from one hall to another (ride.js): two loops of noise for
// the push and for the air outside, a low hum in the pod, and the knocks of its door
// and its clamps. All of it is made in the browser and played through the mixer of
// js/fishing/fishing-sounds.js, so the sound switch, the volume and a hidden tab
// reach it too. It is meant to be soft.
import { BLEND_SECONDS, LOOP_RATE, MAKE_SAMPLES, createLoopSounds, finishLoop, makeRumble } from "./fall-sounds.js";
import { makeRush } from "./wind-sounds.js";

const RIDE_GAINS = { rumble: 0.95, rush: 0.75, hum: 0.16 };
const HUM_SECONDS = 6.1;
// The tones of the hum (Hz), and how loud each one is.
const HUM_TONES = [[54, 1], [108.4, 0.5], [163, 0.22], [217.5, 0.12]];
// Each knock: a low thump that sinks from one pitch to another, and a hiss of air
// that comes `late` after it. Levels are for the mixer, times in seconds.
const KNOCKS = {
  shut: { thumpAt: 0.72, from: 150, to: 52, thump: 0.3, thumpSeconds: 0.22, hiss: 0.075, hissSeconds: 0.7, hissPitch: 2300, late: 0 },
  seal: { thumpAt: 0.12, from: 105, to: 46, thump: 0.26, thumpSeconds: 0.2, hiss: 0.06, hissSeconds: 0.45, hissPitch: 3000, late: 0.06 },
  launch: { thumpAt: 0, from: 84, to: 34, thump: 0.42, thumpSeconds: 0.7, hiss: 0.05, hissSeconds: 1.6, hissPitch: 900, late: 0.05 },
  dock: { thumpAt: 0, from: 120, to: 44, thump: 0.36, thumpSeconds: 0.32, hiss: 0.04, hissSeconds: 0.5, hissPitch: 1500, late: 0.08 },
  open: { thumpAt: 0.88, from: 130, to: 60, thump: 0.16, thumpSeconds: 0.18, hiss: 0.075, hissSeconds: 0.8, hissPitch: 2600, late: 0.05 },
};

// The hum: a few low tones that lean on each other.
export function* makeHum(rate) {
  const count = Math.round((HUM_SECONDS + BLEND_SECONDS) * rate);
  const samples = new Float32Array(count);
  for (const [pitch, level] of HUM_TONES) {
    const turn = (Math.PI * 2 * pitch) / rate;
    for (let index = 0; index < count; index += 1) {
      samples[index] += Math.sin(index * turn) * level * (0.85 + 0.15 * Math.sin((index / rate) * 1.7 + pitch));
      if (index % MAKE_SAMPLES === 0) {
        yield;
      }
    }
  }
  return yield* finishLoop(samples, rate);
}

// Begins to make one of the loops. Returns its steps.
function beginRideLoop(name) {
  if (name === "rumble") {
    return makeRumble(LOOP_RATE);
  }
  if (name === "rush") {
    return makeRush(LOOP_RATE);
  }
  return makeHum(LOOP_RATE);
}

// Half a second of plain noise for the hisses.
function makeNoise(context) {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * 0.7), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

// Makes the sounds: { listen(heard), prepare(), stop() }. `heard` is what the ride
// tells (rooms/atraks-ride.js), or null without one. Call listen() some ten times a
// second.
export function createRideSounds(getMixer) {
  const loops = createLoopSounds(getMixer, { gains: RIDE_GAINS, order: ["rumble", "hum", "rush"], beginLoop: beginRideLoop });
  let noise = null;
  let isPlaying = false;

  function levels({ rumble, air, hum }) {
    return {
      rumble: { level: rumble, cutoff: 150 + rumble * 420, pan: 0 },
      rush: { level: air, cutoff: 480 + air * 900, pan: 0 },
      hum: { level: hum, cutoff: 700, pan: 0 },
    };
  }
  const SILENCE = levels({ rumble: 0, air: 0, hum: 0 });

  // Lets a node go once it is silent.
  function releaseAfter(source, nodes) {
    source.onended = () => {
      for (const node of nodes) {
        node.disconnect();
      }
    };
  }

  function knock(name) {
    const mixer = getMixer();
    const how = KNOCKS[name];
    if (mixer === null || how === undefined) {
      return;
    }
    const { context, destination } = mixer;
    const now = context.currentTime + 0.02;
    const thump = context.createOscillator();
    const thumpGain = context.createGain();
    const start = now + how.thumpAt;
    thump.type = "sine";
    thump.frequency.setValueAtTime(how.from, start);
    thump.frequency.exponentialRampToValueAtTime(how.to, start + how.thumpSeconds);
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.setValueAtTime(0.0001, start);
    thumpGain.gain.exponentialRampToValueAtTime(how.thump, start + 0.012);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, start + how.thumpSeconds * 1.6);
    thump.connect(thumpGain);
    thumpGain.connect(destination);
    thump.start(start);
    thump.stop(start + how.thumpSeconds * 1.7);
    releaseAfter(thump, [thump, thumpGain]);

    if (noise === null || noise.sampleRate !== context.sampleRate) {
      noise = makeNoise(context);
    }
    const hiss = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const hissGain = context.createGain();
    hiss.buffer = noise;
    hiss.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = how.hissPitch;
    filter.Q.value = 0.7;
    const begin = now + how.late;
    hissGain.gain.setValueAtTime(0.0001, begin);
    hissGain.gain.exponentialRampToValueAtTime(how.hiss, begin + 0.06);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, begin + how.hissSeconds);
    hiss.connect(filter);
    filter.connect(hissGain);
    hissGain.connect(destination);
    hiss.start(begin);
    hiss.stop(begin + how.hissSeconds + 0.05);
    releaseAfter(hiss, [hiss, filter, hissGain]);
  }

  return {
    // Makes the loops, a little every time, before anybody rides.
    prepare() {
      loops.prepare(SILENCE);
    },
    listen(heard) {
      if (heard === null) {
        if (isPlaying) {
          isPlaying = false;
          loops.play(SILENCE);
          loops.stop();
        }
        return;
      }
      isPlaying = true;
      loops.play(levels(heard));
      for (const name of heard.knocks) {
        knock(name);
      }
    },
    stop() {
      isPlaying = false;
      loops.stop();
    },
  };
}
