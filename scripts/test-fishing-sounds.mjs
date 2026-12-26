// Tests the fishing sounds (main-site/js/fishing/fishing-sounds.js) against
// a fake Web Audio context and a fake fetch: nothing is fetched or made
// while sound is off, the pond's water starts and stops, every water
// moment plays and lets go of its nodes, the weather's loops follow the
// weather, thunder after a flash is cancelled on leaving, the quality tiers,
// the stand-ins when a file can't load, and that every node is released.
// Run: node scripts/test-fishing-sounds.mjs

import { PONDS } from "../main-site/js/fishing/fish-data.js";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  createFishingSounds,
  FISHING_RECORDINGS,
  SPLASH_CUTS,
  THUNDER_TAKES,
  WAVE_CUTS,
  WATER_EVENTS,
  SCENE_WATER_EVENTS,
  POND_AMBIENCE,
  thunderDelayMilliseconds,
  far
} from "../main-site/js/fishing/fishing-sounds.js";

const soundFolder = fileURLToPath(new URL("../main-site/sounds/fishing/", import.meta.url));

// How long each shipped file lasts, for the fake decoder.
const FILE_SECONDS = {
  "water-laps.mp3": 9,
  "rain-full.mp3": 15.84,
  "rain-and-thunder.mp3": 15.88,
  "thunder-roll.mp3": 7.13,
  "water-splash.mp3": 1.88,
  "bank-knock.mp3": 0.62
};

// Waits a number of milliseconds.
function wait(milliseconds) {
  return new Promise(function waitFor(resolve) {
    setTimeout(resolve, milliseconds);
  });
}

// Makes a fake audio parameter that remembers its last target.
function fakeParameter(value) {
  const parameter = { value: value, target: value, events: 0, highest: 0 };
  // Records a scheduled value as the parameter's target.
  function remember(target) {
    parameter.target = target;
    parameter.highest = Math.max(parameter.highest, target);
    parameter.events = parameter.events + 1;
  }
  parameter.setValueAtTime = remember;
  parameter.linearRampToValueAtTime = remember;
  parameter.exponentialRampToValueAtTime = remember;
  parameter.setTargetAtTime = remember;
  parameter.cancelScheduledValues = function cancel() {};
  return parameter;
}

// Makes a fake audio context that counts the nodes it made and how many
// are still connected or playing.
function fakeContext() {
  const live = { connected: new Set(), playing: new Set(), made: 0 };
  const context = { state: "running", currentTime: 0, sampleRate: 8000, destination: { connect: function connect() {} }, live: live };
  // Makes a fake node with connect and disconnect.
  function fakeNode(extra) {
    live.made = live.made + 1;
    const node = Object.assign({
      connect: function connect(target) {
        live.connected.add(node);
        return target;
      },
      disconnect: function disconnect() {
        live.connected.delete(node);
      }
    }, extra);
    return node;
  }
  // Makes a fake source that can start, stop and end.
  function fakeSource(extra) {
    const source = fakeNode(Object.assign({ onended: null, loop: false, buffer: null, playbackRate: fakeParameter(1), isStarted: false }, extra));
    source.start = function start(when, offset, length) {
      source.isStarted = true;
      source.offset = offset;
      source.length = length;
      live.playing.add(source);
    };
    // A stop scheduled for later (a time given) leaves it playing until
    // the test ends it; a stop now takes it off at once.
    source.stop = function stop(when) {
      if (when === undefined) {
        live.playing.delete(source);
      }
    };
    source.finish = function finish() {
      live.playing.delete(source);
      if (typeof source.onended === "function") {
        source.onended();
      }
    };
    return source;
  }
  context.createGain = function createGain() {
    return fakeNode({ gain: fakeParameter(1) });
  };
  context.createBiquadFilter = function createBiquadFilter() {
    return fakeNode({ type: "lowpass", frequency: fakeParameter(350), Q: fakeParameter(1), gain: fakeParameter(0) });
  };
  context.createDynamicsCompressor = function createDynamicsCompressor() {
    return fakeNode({ threshold: fakeParameter(-24), ratio: fakeParameter(12) });
  };
  context.createStereoPanner = function createStereoPanner() {
    return fakeNode({ pan: fakeParameter(0) });
  };
  context.createDelay = function createDelay() {
    return fakeNode({ delayTime: fakeParameter(0) });
  };
  context.createBufferSource = function createBufferSource() {
    return fakeSource({});
  };
  context.createOscillator = function createOscillator() {
    return fakeSource({ frequency: fakeParameter(440) });
  };
  context.createBuffer = function createBuffer(channels, length, rate) {
    const data = [];
    for (let channel = 0; channel < channels; channel += 1) {
      data.push(new Float32Array(length));
    }
    return {
      numberOfChannels: channels,
      length: length,
      sampleRate: rate,
      duration: length / rate,
      getChannelData: function getChannelData(channel) {
        return data[channel];
      }
    };
  };
  context.decodeAudioData = function decodeAudioData(bytes) {
    const seconds = FILE_SECONDS[bytes.file];
    return Promise.resolve(context.createBuffer(2, Math.round(seconds * context.sampleRate), context.sampleRate));
  };
  context.resume = function resume() {
    context.state = "running";
    return Promise.resolve();
  };
  context.suspend = function suspend() {
    context.state = "suspended";
    return Promise.resolve();
  };
  context.close = function close() {
    context.state = "closed";
    return Promise.resolve();
  };
  return context;
}

// Makes a sound engine with a fake context and fetch. failing: file names
// whose fetch fails.
function makeSounds(settings) {
  const fetched = [];
  const contexts = [];
  let failing = [];
  if (Array.isArray(settings.failing)) {
    failing = settings.failing;
  }
  const sounds = createFishingSounds(Object.assign({
    createAudioContext: function createAudioContext() {
      const context = fakeContext();
      contexts.push(context);
      return context;
    },
    fetchBytes: function fetchBytes(url) {
      fetched.push(url);
      const file = url.split("/").pop();
      if (failing.includes(file)) {
        return Promise.reject(new Error("offline"));
      }
      return Promise.resolve({ file: file });
    }
  }, settings));
  return { sounds: sounds, fetched: fetched, contexts: contexts };
}

// Ends every one-shot source that's playing (the loops keep going).
function finishOneShots(context) {
  for (const source of Array.from(context.live.playing)) {
    if (!source.loop) {
      source.finish();
    }
  }
}

// ------------------------------------------------------------ the files
for (const recording of Object.values(FISHING_RECORDINGS)) {
  assert.ok(existsSync(soundFolder + recording.file), recording.file + " is shipped");
  assert.ok(statSync(soundFolder + recording.file).size > 1000, recording.file + " is not empty");
}
let totalBytes = 0;
for (const recording of Object.values(FISHING_RECORDINGS)) {
  totalBytes = totalBytes + statSync(soundFolder + recording.file).size;
}
assert.ok(totalBytes < 1000 * 1024, "the water sounds stay under 1000 KB (" + totalBytes + ")");
for (const take of THUNDER_TAKES) {
  assert.ok(Object.prototype.hasOwnProperty.call(FISHING_RECORDINGS, take[0]), "thunder take " + take[0]);
  assert.ok(take[2] > take[1] && take[2] <= FILE_SECONDS[FISHING_RECORDINGS[take[0]].file], "thunder take inside its file");
}
for (const name of Object.keys(SPLASH_CUTS)) {
  let cuts = [SPLASH_CUTS[name]];
  if (name === "drops") {
    cuts = SPLASH_CUTS.drops;
  }
  for (const cut of cuts) {
    assert.ok(cut[0] >= 0 && cut[0] < FILE_SECONDS["water-splash.mp3"], name + " starts inside water-splash.mp3");
    if (cut[1] !== null) {
      assert.ok(cut[1] > cut[0] && cut[1] <= FILE_SECONDS["water-splash.mp3"], name + " ends inside water-splash.mp3");
    }
  }
}
assert.ok(WAVE_CUTS.length >= 2 && WAVE_CUTS.length <= 3, "two or three wave cuts");
for (const cut of WAVE_CUTS) {
  assert.ok(cut[0] >= 0 && cut[1] > cut[0] && cut[1] <= FILE_SECONDS["water-laps.mp3"], "wave cut inside water-laps.mp3");
}
assert.ok(WATER_EVENTS.includes("wave-breaks") && SCENE_WATER_EVENTS.includes("wave-breaks"), "waves are a scene water event");
for (const name of SCENE_WATER_EVENTS) {
  assert.ok(WATER_EVENTS.includes(name), name + " is a water event");
}
for (const name of ["lure-lands", "bobber-bob", "bite", "hooked", "fish-leaves-water", "fish-lands"]) {
  assert.ok(SCENE_WATER_EVENTS.includes(name), name + " comes from the scene");
}
for (const pond of PONDS) {
  assert.deepEqual(Object.keys(POND_AMBIENCE[pond.id]).sort(), Object.keys(POND_AMBIENCE.edz).sort(), pond.id + " has its sound");
  assert.ok(POND_AMBIENCE[pond.id].rainShelf <= 0, pond.id + " doesn't lift the rain's hiss");
}
// the bobber (7 to 11 m out) sounds close: a bite 8 m off is within 3 dB
// of one with no distance, and only well past it do sounds fade and dull
assert.equal(far(0).gain, 1);
assert.ok(20 * Math.log10(far(8).gain) > -3, "a bite at 8 m is within 3 dB of a bite at no distance");
assert.ok(far(11).cutoff > 8000, "the bobber's crown splash keeps its sparkle at 11 m");
assert.ok(far(25).gain < 0.2 && far(25).cutoff < 8000, "something across the pond is quieter and duller");
assert.equal(thunderDelayMilliseconds(1), 700);
assert.equal(thunderDelayMilliseconds(0), 3500);

// ------------------------------------------- sound off: nothing at all
{
  const made = makeSounds({ enabled: false });
  made.sounds.startAmbience("edz");
  made.sounds.play("cast");
  made.sounds.handleWaterEvent("lure-lands", {});
  made.sounds.setWeatherSound({ rainLevel: 1, storm: true });
  made.sounds.playThunder({ near: 1, side: 0 });
  made.sounds.preload();
  await wait(20);
  assert.equal(made.contexts.length, 0, "no audio context while sound is off");
  assert.equal(made.fetched.length, 0, "nothing fetched while sound is off");
  assert.equal(made.sounds.getStatus().timers, 0);
  made.sounds.dispose();
}

// ------------------------------------ sound on: the pond, moments, weather
{
  const made = makeSounds({ enabled: true, volume: 0.5 });
  made.sounds.startAmbience("edz");
  assert.equal(made.contexts.length, 1);
  const context = made.contexts[0];
  await wait(20);
  assert.deepEqual(made.fetched.slice(0, 2).sort(), ["/sounds/fishing/water-laps.mp3", "/sounds/fishing/water-splash.mp3"], "water and splash load first");
  assert.equal(made.fetched.length, 6, "then the rest");
  let status = made.sounds.getStatus();
  assert.equal(status.loaded.length, 6);
  assert.equal(status.ambiencePond, "edz");
  assert.equal(status.ambienceSources, 2, "two water layers on high quality");
  for (const source of context.live.playing) {
    assert.equal(source.loop, true, "the water loops");
    assert.ok(Math.abs(source.buffer.duration - 7) < 0.01, "the lapping loop is 7 s (0.25 to 8.75 s, less the 1.5 s crossfade)");
  }

  // the same pond again (the tab came back) carries on, nothing doubled
  made.sounds.startAmbience("edz");
  assert.equal(made.sounds.getStatus().ambienceSources, 2);

  // every water moment plays something and lets go when it ends
  for (const name of WATER_EVENTS) {
    const before = context.live.playing.size;
    made.sounds.handleWaterEvent(name, { pan: 0.3, weight: 0.8, perfect: true, reducedMotion: false });
    assert.ok(context.live.playing.size > before, name + " plays");
    finishOneShots(context);
    assert.equal(made.sounds.getStatus().voices, 0, name + " lets go of its voice");
  }
  made.sounds.handleWaterEvent("not-a-moment", {});
  made.sounds.handleWaterEvent("bite");
  assert.equal(made.sounds.getStatus().voices, 1, "details are optional");
  finishOneShots(context);

  // the session's moments stand in for the scene's until it's wired
  made.sounds.play("plop");
  made.sounds.play("land");
  assert.equal(made.sounds.getStatus().voices, 2);
  assert.equal(made.sounds.getStatus().timers, 1, "the fish lands on the bank a moment later");
  finishOneShots(context);
  made.sounds.setWaterEventsFromScene(true);
  made.sounds.play("plop");
  made.sounds.play("bite");
  made.sounds.play("hook");
  assert.equal(made.sounds.getStatus().voices, 0, "once the scene sends them, play() doesn't double them");
  made.sounds.play("cast");
  made.sounds.play("perfect");
  made.sounds.playCatch("exotic");
  assert.equal(made.sounds.getStatus().voices, 1, "the cast still plays; perfect and catch wait for their clips");
  finishOneShots(context);

  // the weather
  made.sounds.setWeatherSound({ rainLevel: 0.8, storm: false });
  status = made.sounds.getStatus();
  assert.equal(status.weatherSources, 2, "the rain and its second, deeper layer");
  made.sounds.setWeatherSound({ rainLevel: 1, storm: 0.5, gust: 0.2 });
  assert.equal(made.sounds.getStatus().weatherStorm, 0.5, "a storm builds up gradually (weather.js sends 0 to 1)");
  made.sounds.setWeatherSound({ rainLevel: 1, storm: true, gust: 0.5 });
  assert.equal(made.sounds.getStatus().weatherStorm, 1, "true counts as a full storm");
  assert.equal(made.sounds.getStatus().weatherSources, 2, "a storm crossfades, it doesn't start new loops");
  const rainLoops = Array.from(context.live.playing).filter((source) => {
    return source.loop && Math.abs(source.buffer.duration - 13.7) < 0.05;
  });
  assert.equal(rainLoops.length, 2, "both are the recording, never the stand-in");
  assert.ok(rainLoops[0].playbackRate.value !== rainLoops[1].playbackRate.value, "at different speeds");
  const apart = Math.abs(rainLoops[0].offset - rainLoops[1].offset) / rainLoops[0].buffer.duration;
  assert.ok(Math.abs(apart - 0.5) < 0.01, "half a loop apart");
  await wait(600);
  assert.ok(made.sounds.getStatus().voices > 0, "raindrops hit the water nearby");
  finishOneShots(context);

  // thunder now, and thunder after a flash
  made.sounds.playThunder({ near: 0.9, side: -1 });
  assert.ok(made.sounds.getStatus().voices >= 1, "thunder plays");
  made.sounds.playThunder({ near: 0.2, side: 1, afterFlash: true });
  assert.ok(made.sounds.getStatus().timers >= 1, "thunder waits after its flash");

  // leaving the pond stops everything, and every node is let go
  made.sounds.stopAmbience();
  status = made.sounds.getStatus();
  assert.equal(status.voices, 0, "no one-shots left");
  assert.equal(status.timers, 0, "no cues left (thunder, drips, raindrops)");
  assert.equal(status.ambiencePond, null);
  assert.equal(status.weatherSources, 0);
  assert.ok(status.fadingLoops >= 2, "the loops fade out first");
  await wait(800);
  assert.equal(made.sounds.getStatus().fadingLoops, 0);
  assert.equal(context.live.playing.size, 0, "nothing still playing");
  assert.equal(context.state, "suspended", "away from the pond the audio rests");
  made.sounds.unlock();
  made.sounds.suspend(true);
  await wait(260);
  made.sounds.suspend(false);
  assert.equal(context.state, "suspended", "showing the tab away from the pond doesn't wake it");
  // only the master, the limiter and the three buses stay connected
  assert.equal(context.live.connected.size, 5, "only the master chain stays connected");

  // coming back to the same pond brings the storm back; another pond starts dry
  made.sounds.startAmbience("edz");
  assert.equal(context.state, "running", "back at the pond the audio wakes");
  assert.equal(made.sounds.getStatus().weatherSources, 2, "the storm carries on at the same pond");
  made.sounds.startAmbience("nessus");
  status = made.sounds.getStatus();
  assert.equal(status.ambiencePond, "nessus");
  assert.equal(status.weatherSources, 0, "a new pond starts dry");
  assert.ok(status.timers >= 1, "the Cistern's drips are waiting");

  // sound off lets go of the loops, on brings them back
  made.sounds.setEnabled(false);
  assert.equal(made.sounds.getStatus().ambiencePond, null);
  assert.equal(made.sounds.getStatus().timers, 0);
  made.sounds.setEnabled(true);
  assert.equal(made.sounds.getStatus().ambiencePond, "nessus");

  // low quality: both water layers still (one alone repeats), fewer sounds at once
  made.sounds.setQuality("low");
  assert.equal(made.sounds.getStatus().ambienceSources, 2);
  for (let index = 0; index < 20; index += 1) {
    made.sounds.handleWaterEvent("bobber-bob", {});
  }
  assert.ok(made.sounds.getStatus().voices <= 6, "quiet sounds are skipped past the limit");

  // a hidden tab fades the sound out, then rests the context
  made.sounds.suspend(true);
  assert.equal(context.state, "running", "it fades first");
  await wait(260);
  assert.equal(context.state, "suspended");
  made.sounds.handleWaterEvent("bite", {});
  made.sounds.suspend(false);
  assert.equal(context.state, "running");

  made.sounds.dispose();
  assert.equal(context.state, "closed");
  assert.equal(context.live.playing.size, 0);
  assert.equal(made.sounds.getStatus().timers, 0);
  assert.equal(made.sounds.getStatus().fadingLoops, 0);
  made.sounds.startAmbience("edz");
  made.sounds.handleWaterEvent("bite", {});
  assert.equal(made.contexts.length, 1, "nothing after dispose");
}

// ------------------------------------------- waves breaking on the shore

// Plays one water moment and returns the loudest level of each recording it
// played: { sources, lapLevel, loudest }, then ends it.
function playAndMeasure(made, name, details) {
  const context = made.contexts[0];
  const before = new Set(context.live.playing);
  const connectedBefore = new Set(context.live.connected);
  made.sounds.handleWaterEvent(name, details);
  const sources = Array.from(context.live.playing).filter((source) => !before.has(source));
  const levels = Array.from(context.live.connected)
    .filter((node) => !connectedBefore.has(node) && node.gain !== undefined && node.gain.events > 0)
    .map((node) => node.gain.highest);
  finishOneShots(context);
  return { sources: sources, lapLevel: levels[0], loudest: Math.max(0, ...levels) };
}

for (const pondId of Object.keys(POND_AMBIENCE)) {
  const made = makeSounds({ enabled: true });
  made.sounds.startAmbience(pondId);
  await wait(20);

  // the cuts are taken in turn, never the same twice running
  const offsets = [];
  for (let index = 0; index < 7; index += 1) {
    const wave = playAndMeasure(made, "wave-breaks", { strength: 0.4 });
    offsets.push(wave.sources[0].offset);
  }
  for (let index = 1; index < offsets.length; index += 1) {
    assert.notEqual(offsets[index], offsets[index - 1], "a different lap each time");
  }
  assert.deepEqual(new Set(offsets), new Set(WAVE_CUTS.map((cut) => cut[0])), "every cut gets a turn");

  // a bigger wave is louder (the same cut, three waves apart), and has a slap
  const small = playAndMeasure(made, "wave-breaks", { strength: 0.1 });
  playAndMeasure(made, "wave-breaks", {});
  playAndMeasure(made, "wave-breaks", {});
  const big = playAndMeasure(made, "wave-breaks", { strength: 1 });
  assert.ok(big.lapLevel > small.lapLevel * 1.5, "level follows strength");
  assert.ok(big.sources.length > small.sources.length, "a big wave slaps");

  // well under the lure landing, the bite and the hook
  for (const name of ["lure-lands", "bite", "hooked"]) {
    assert.ok(playAndMeasure(made, name, {}).loudest > big.loudest, "a wave is quieter than " + name);
  }

  // one that hits a wall thumps and falls back, and stays under the lure landing
  const wall = playAndMeasure(made, "wave-breaks", { strength: 1, wallPower: 1 });
  assert.ok(wall.sources.length > big.sources.length, "a wall wave has more to it");
  assert.ok(playAndMeasure(made, "lure-lands", {}).loudest > wall.loudest, "a wall wave is quieter than the lure landing");
  assert.ok(playAndMeasure(made, "wave-breaks", { strength: 0.2, wallPower: 0.2 }).loudest < wall.loudest, "a smaller one is quieter");

  // quieter under heavy rain
  playAndMeasure(made, "wave-breaks", {});
  playAndMeasure(made, "wave-breaks", {});
  made.sounds.setWeatherSound({ rainLevel: 1 });
  const wet = playAndMeasure(made, "wave-breaks", { strength: 1 });
  assert.ok(wet.lapLevel < big.lapLevel * 0.7, "quieter under heavy rain");
  made.sounds.setWeatherSound({ rainLevel: 0 });
  finishOneShots(made.contexts[0]);

  // skipped past the voice limit, while a bite still plays
  made.sounds.setQuality("low");
  for (let index = 0; index < 20; index += 1) {
    made.sounds.handleWaterEvent("wave-breaks", { strength: 1 });
  }
  assert.equal(made.sounds.getStatus().voices, 6, "waves are skipped past the limit");
  made.sounds.handleWaterEvent("bite", {});
  assert.equal(made.sounds.getStatus().voices, 7, "a bite is never skipped");

  // silent with sound off, and away from the pond
  made.sounds.setEnabled(false);
  made.sounds.handleWaterEvent("wave-breaks", { strength: 1 });
  assert.equal(made.sounds.getStatus().voices, 0, "no wave with sound off");
  made.sounds.setEnabled(true);
  made.sounds.stopAmbience();
  await wait(500);
  made.sounds.handleWaterEvent("wave-breaks", { strength: 1 });
  assert.equal(made.sounds.getStatus().voices, 0, "no wave after leaving the pond");
  made.sounds.dispose();
}

// ------------------------------------- the rain's deep part stays steady
// The recording's bass swells once in every round of its loop. The loop evens
// that out and leaves what is up high as it was.
{
  // How much the level of one pitch (Hz) changes over a loop, in decibels, and
  // its mean amplitude, looked at in half seconds.
  function changesOf(buffer, pitch) {
    const samples = buffer.getChannelData(0);
    const count = buffer.sampleRate / 2;
    const levels = [];
    for (let first = 0; first + count <= samples.length; first += count) {
      let across = 0;
      let along = 0;
      for (let index = first; index < first + count; index += 1) {
        const angle = (2 * Math.PI * pitch * index) / buffer.sampleRate;
        across += samples[index] * Math.cos(angle);
        along += samples[index] * Math.sin(angle);
      }
      levels.push((2 * Math.hypot(across, along)) / count);
    }
    const sum = levels.reduce((total, level) => { return total + level; }, 0);
    return { swing: 20 * Math.log10(Math.max(...levels) / Math.min(...levels)), mean: sum / levels.length };
  }

  let context = null;
  const made = makeSounds({
    enabled: true,
    createAudioContext: function createSwellingContext() {
      context = fakeContext();
      const decode = context.decodeAudioData;
      // The rain: a deep tone four times louder from 5 to 10 s, and a steady high one.
      context.decodeAudioData = async function decodeSwell(bytes) {
        const buffer = await decode(bytes);
        if (bytes.file !== FISHING_RECORDINGS.rain.file) {
          return buffer;
        }
        for (let channel = 0; channel < 2; channel += 1) {
          const samples = buffer.getChannelData(channel);
          for (let index = 0; index < samples.length; index += 1) {
            const seconds = index / buffer.sampleRate;
            const swell = 1 + 3 * Math.exp(-Math.pow((seconds - 7.5) / 2, 2));
            samples[index] = 0.02 * swell * Math.sin(2 * Math.PI * 100 * seconds) + 0.02 * Math.sin(2 * Math.PI * 3600 * seconds);
          }
        }
        return buffer;
      };
      return context;
    }
  });
  made.sounds.startAmbience("edz");
  await wait(20);
  made.sounds.setWeatherSound({ rainLevel: 1, storm: 1, gust: 0 });
  const rainLoop = Array.from(context.live.playing).find((source) => {
    return source.loop && Math.abs(source.buffer.duration - 13.7) < 0.05;
  });
  const deep = changesOf(rainLoop.buffer, 100);
  assert.ok(deep.swing < 3, "the rain's bass doesn't swell (" + deep.swing.toFixed(1) + " dB)");
  assert.ok(deep.mean > 0.015, "but it is still there");
  const high = changesOf(rainLoop.buffer, 3600);
  assert.ok(Math.abs(20 * Math.log10(high.mean / 0.02)) < 1.5, "the drops stay as loud as they were");
  made.sounds.dispose();
}

// ------------------------------- files that can't load: the stand-ins play
{
  const made = makeSounds({ enabled: true, failing: Object.keys(FILE_SECONDS) });
  made.sounds.startAmbience("throne-world");
  await wait(20);
  const context = made.contexts[0];
  const status = made.sounds.getStatus();
  assert.equal(status.failed.length, 6);
  assert.equal(status.ambienceSources, 3, "the synthesised water (noise and two slow waves)");
  for (const name of WATER_EVENTS) {
    made.sounds.handleWaterEvent(name, {});
    assert.ok(made.sounds.getStatus().voices > 0, name + " has a stand-in");
    finishOneShots(context);
  }
  made.sounds.setWeatherSound({ rainLevel: 0.5, storm: true });
  assert.equal(made.sounds.getStatus().weatherSources, 1, "the synthesised rain, alone");
  made.sounds.playThunder({ near: 0.8, side: 0 });
  assert.ok(made.sounds.getStatus().voices > 0, "the synthesised thunder");
  made.sounds.dispose();
  assert.equal(context.live.playing.size, 0);
}

// ------------------------------------------------- no Web Audio: silent
{
  const sounds = createFishingSounds({
    enabled: true,
    createAudioContext: function noContext() {
      return null;
    }
  });
  sounds.startAmbience("edz");
  sounds.handleWaterEvent("bite", {});
  sounds.setWeatherSound({ rainLevel: 1, storm: true });
  sounds.playThunder({ near: 1 });
  assert.equal(sounds.getStatus().contextState, "none");
  sounds.dispose();
}

// ------------------------------------------------------------ away and back
// In Firefox a hidden tab lets go of the mixer, and coming back makes a new one
// that plays the same pond.
{
  const made = makeSounds({ enabled: true, volume: 1, isRenewed: true });
  made.sounds.startAmbience("nessus");
  await wait(50);
  made.sounds.setWeatherSound({ rainLevel: 1, storm: 0, gust: 0 });
  const fetchedBefore = made.fetched.length;
  for (let round = 1; round <= 3; round += 1) {
    made.sounds.suspend(true);
    await wait(260);
    assert.equal(made.contexts[round - 1].state, "closed");
    assert.equal(made.sounds.getStatus().contextState, "none");
    made.sounds.suspend(false);
    assert.equal(made.contexts.length, round + 1);
    const status = made.sounds.getStatus();
    assert.equal(status.contextState, "running");
    assert.equal(status.ambiencePond, "nessus");
    assert.ok(status.weatherSources > 0, "the rain is back too");
  }
  assert.equal(made.fetched.length, fetchedBefore, "nothing is downloaded again");
  // Back before it was gone: the same one plays on.
  made.sounds.suspend(true);
  made.sounds.suspend(false);
  await wait(260);
  assert.equal(made.contexts.length, 4);
  // Hidden after the pond was left, as Explore and Fishing do it, and back.
  made.sounds.stopAmbience();
  made.sounds.suspend(true);
  await wait(260);
  made.sounds.suspend(false);
  assert.equal(made.contexts.length, 4, "no mixer while no pond is wanted");
  made.sounds.startAmbience("nessus");
  assert.equal(made.contexts.length, 5);
  assert.equal(made.sounds.getStatus().ambiencePond, "nessus");
  // One that is stuck is replaced as well.
  made.contexts[4].state = "suspended";
  made.contexts[4].resume = function resume() { return Promise.resolve(); };
  made.sounds.suspend(true);
  await wait(260);
  assert.equal(made.contexts[4].state, "closed");
  // Nothing makes a new one while nobody looks: a bite, say.
  const page = globalThis.document;
  globalThis.document = { hidden: true };
  made.sounds.play("bite");
  made.sounds.play("miss");
  assert.equal(made.contexts.length, 5);
  globalThis.document = page;
  made.sounds.startAmbience("nessus");
  assert.equal(made.contexts.length, 6);
  assert.equal(made.sounds.getStatus().contextState, "running");
  made.sounds.dispose();
  assert.equal(made.contexts[5].state, "closed");
}

console.log("fishing sounds: ok");
