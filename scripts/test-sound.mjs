// Unit test for js/sound.js with a fake Audio. Run: node scripts/test-sound.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createSoundLoop } from "../main-site/js/play/sound-loop.js";
import { createSoundPlayer, SOUND_LEVELS } from "../main-site/js/sound.js";
import { createJourneyAudio, LAYERS, layerFiles } from "../main-site/js/play/destinillion-audio.js";
import { createOrbitMusic, EMPTY_MILLISECONDS, RETRY_MILLISECONDS } from "../main-site/js/play/orbit-music.js";

const created = [];
// Fake audio element that records what is done to it.
function fakeAudio(url) {
  const element = { url: url, volume: 1, currentTime: 5, plays: 0, pauses: 0, loads: 0 };
  element.play = function play() { element.plays += 1; return Promise.resolve(); };
  element.pause = function pause() { element.pauses += 1; };
  element.load = function load() { element.loads += 1; };
  created.push(element);
  return element;
}

const player = createSoundPlayer({ baseUrl: "/sounds/destinillion", volume: 0.5, createAudio: fakeAudio });
player.play("correct");
assert.equal(created.length, 0, "off by default: no audio created");
player.preload();
assert.equal(created.length, 0);

player.setEnabled(true);
player.play("correct");
assert.equal(created[0].url, "/sounds/destinillion/correct.mp3");
assert.equal(created[0].plays, 1);
assert.equal(created[0].currentTime, 0);
assert.ok(Math.abs(created[0].volume - 0.5 * SOUND_LEVELS.correct) < 1e-9);
player.play("correct");
assert.equal(created.length, 1, "element reused");
assert.equal(created[0].plays, 2);
player.play("nonsense");
assert.equal(created.length, 1);
player.setVolume(5);
player.play("tap");
assert.ok(Math.abs(created[1].volume - SOUND_LEVELS.tap) < 1e-9, "volume clamps to 1");
player.preload();
assert.equal(created.length, Object.keys(SOUND_LEVELS).length);
player.setEnabled(false);
assert.ok(created[0].pauses >= 1);
const before = created[0].plays;
player.play("correct");
assert.equal(created[0].plays, before);

globalThis.document = { hidden: true };
player.setEnabled(true);
player.play("correct");
assert.equal(created[0].plays, before, "silent while hidden");
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };

const refusing = createSoundPlayer({ enabled: true, createAudio: function create() { return { play: function play() { return Promise.reject(new Error("blocked")); }, pause: function pause() {} }; } });
refusing.play("wrong");
const missing = createSoundPlayer({ enabled: true, createAudio: function create() { return null; } });
missing.play("wrong");
player.dispose();
player.play("correct");

// every named sound has a delivered file, and no oscillator code exists
const files = readdirSync(new URL("../main-site/sounds/destinillion/", import.meta.url));
for (const name of Object.keys(SOUND_LEVELS)) {
  assert.ok(files.includes(name + ".mp3"), name + ".mp3 delivered");
}
const loopNames = Object.values(LAYERS).map((layer) => {
  return layer.file;
});
for (const file of files) {
  if (file.endsWith(".mp3")) {
    assert.ok(loopNames.includes(file) || Object.hasOwn(SOUND_LEVELS, file.replace(/\.mp3$/, "")), file + " is used");
  }
}
const source = readFileSync(new URL("../main-site/js/sound.js", import.meta.url), "utf8");
assert.ok(!/Oscillator|createBuffer\(|AudioBufferSource/.test(source), "no synthesis");

// gain routing: with an audio context the level goes to the gain node
const gainNodes = [];
const fakeContext = {
  state: "suspended",
  resumed: 0,
  destination: {},
  createMediaElementSource: function createMediaElementSource() { return { connect: function connect() {} }; },
  createGain: function createGain() { const node = { gain: { value: 1 }, connect: function connect() {} }; gainNodes.push(node); return node; },
  resume: function resume() { fakeContext.resumed += 1; },
  close: function close() {}
};
const routed = createSoundPlayer({ enabled: true, volume: 0.5, createAudio: fakeAudio, createAudioContext: function make() { return fakeContext; } });
routed.play("tap");
assert.equal(gainNodes.length, 1);
assert.ok(Math.abs(gainNodes[0].gain.value - 0.5 * SOUND_LEVELS.tap) < 1e-9, "level on the gain node");
assert.equal(fakeContext.resumed, 1);
routed.dispose();

// own levels: a game names its own sounds and their levels
created.length = 0;
const custom = createSoundPlayer({ baseUrl: "/sounds/oracles", enabled: true, volume: 0.5, levels: { "oracle-L1": 0.8, shatter: 0.4 }, createAudio: fakeAudio });
custom.play("correct");
assert.equal(created.length, 0, "a name outside the given levels is unknown");
custom.play("oracle-L1");
assert.equal(created[0].url, "/sounds/oracles/oracle-L1.mp3");
assert.ok(Math.abs(created[0].volume - 0.4) < 1e-9, "level from the given map times volume");
custom.preload();
assert.equal(created.length, 2, "preload loads only the given names");
custom.dispose();
const standard = createSoundPlayer({ enabled: true, createAudio: fakeAudio });
standard.play("tap");
assert.ok(Math.abs(created[created.length - 1].volume - SOUND_LEVELS.tap) < 1e-9, "without levels the standard table is kept");
standard.dispose();

// Oracles, Verity and the raid and dungeon games: every sound a play screen names has its file, every file
// in the folder is used, and the service worker precaches each one.
const serviceWorker = readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
for (const game of ["oracles", "verity", "macrocosm", "the-vault", "crypt-security", "solve-the-riddle", "hexahedron", "shuro-chi", "warpriest", "iatros", "reestablish-power"]) {
  const screen = readFileSync(new URL(`../main-site/js/play/${game}.js`, import.meta.url), "utf8");
  const block = screen.slice(screen.indexOf("const SOUND_LEVELS = {"), screen.indexOf("};", screen.indexOf("const SOUND_LEVELS = {")));
  const names = Array.from(block.matchAll(/^\s+"?([a-zA-Z0-9-]+)"?:/gm), (match) => {
    return match[1];
  });
  assert.ok(names.length > 5, `${game} names its sounds`);
  if (game === "the-vault") {
    // The clock is a loop of its own (js/play/sound-loop.js).
    assert.ok(screen.includes('file: "/sounds/the-vault/clock.mp3"'), "the clock names its file");
    names.push("clock");
  }
  if (game === "iatros") {
    // The chimes of the count are named in the count's own file.
    const pulse = readFileSync(new URL("../main-site/js/play/iatros-pulse.js", import.meta.url), "utf8");
    const chimes = Array.from(pulse.matchAll(/"\/sounds\/iatros\/([a-z-]+)\.mp3"/g), (match) => {
      return match[1];
    });
    assert.equal(chimes.length, 4, "the count of four has four chimes");
    names.push(...chimes);
  }
  const delivered = readdirSync(new URL(`../main-site/sounds/${game}/`, import.meta.url)).filter((file) => {
    return file.endsWith(".mp3");
  });
  for (const name of names) {
    assert.ok(delivered.includes(name + ".mp3"), `${game}/${name}.mp3 delivered`);
  }
  for (const file of delivered) {
    assert.ok(names.includes(file.replace(/\.mp3$/, "")), `${game}/${file} is used`);
    assert.ok(serviceWorker.includes(`"/sounds/${game}/${file}"`), `${game}/${file} is precached`);
  }
}

// A sound that repeats without a gap, with a fake Web Audio.
{
  const log = [];
  const contexts = [];
  const gainNode = () => {
    return { gain: { value: 0, setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {} }, connect() {} };
  };
  const createAudioContext = () => {
    const context = {
      state: "suspended", currentTime: 5, destination: {}, gains: [], isClosed: false,
      resume() { context.state = "running"; return Promise.resolve(); },
      close() { context.isClosed = true; return Promise.resolve(); },
      createGain() { const node = gainNode(); context.gains.push(node); return node; },
      decodeAudioData(bytes) { return Promise.resolve({ bytes }); },
      createBufferSource() {
        const node = { connect() {}, start(at, offset) { log.push(["start", at, offset]); }, stop(at) { log.push(["stop", at]); } };
        context.last = node;
        return node;
      },
    };
    contexts.push(context);
    return context;
  };
  let loads = 0;
  let fails = false;
  const loadFile = async () => {
    loads += 1;
    if (fails) { throw new Error("gone"); }
    return "bytes";
  };
  const settle = () => { return new Promise((resolve) => { setTimeout(resolve, 5); }); };
  const make = () => { return createSoundLoop({ file: "/clock.mp3", level: 0.5, from: 0.25, to: 8.25, volume: 0.8, createAudioContext, loadFile }); };
  const loop = make();
  loop.setPlaying(false);
  assert.equal(contexts.length, 0, "nothing is made before it is wanted");
  loop.setPlaying(true);
  loop.setPlaying(true);
  await settle();
  assert.equal(loads, 1, "the file is loaded once");
  assert.deepEqual(log, [["start", 5, 0]], "and started once, from in front of the loop");
  const { last } = contexts[0];
  assert.deepEqual([last.loop, last.loopStart, last.loopEnd], [true, 0.25, 8.25]);
  assert.equal(contexts[0].state, "running");
  assert.ok(Math.abs(contexts[0].gains[0].gain.value - 0.4) < 1e-9, "level times volume");
  loop.setVolume(0.2);
  assert.ok(Math.abs(contexts[0].gains[0].gain.value - 0.1) < 1e-9);
  loop.setPlaying(false);
  assert.equal(log.at(-1)[0], "stop");
  loop.setPlaying(true);
  assert.equal(log.at(-1)[0], "start", "it goes on without loading again");
  loop.dispose();
  loop.dispose();
  assert.equal(contexts[0].isClosed, true);
  loop.setPlaying(true);
  assert.equal(log.filter(([kind]) => { return kind === "start"; }).length, 2, "nothing after dispose");
  // Switched off while it loads: it doesn't start. A file that is gone is silent and asked for once.
  const early = make();
  early.setPlaying(true);
  early.setPlaying(false);
  await settle();
  assert.equal(log.filter(([kind]) => { return kind === "start"; }).length, 2);
  early.dispose();
  fails = true;
  const gone = make();
  gone.setPlaying(true);
  await settle();
  gone.setPlaying(true);
  await settle();
  assert.equal(loads, 3);
  gone.dispose();
}

// Destinillion's music and flight hum, with a fake Web Audio.
for (const path of layerFiles()) {
  assert.ok(existsSync(new URL(`../main-site${path}`, import.meta.url)), `${path} delivered`);
  assert.ok(serviceWorker.slice(serviceWorker.indexOf("const JOURNEY_FILES")).includes(`"${path}"`), `${path} is kept for offline play`);
}
const loopContexts = [];
const loopRequests = [];
let areLoopsMissing = false;
// A fake audio context whose fades land at once.
function fakeLoopContext() {
  const context = { state: "suspended", currentTime: 0, destination: {}, gains: [], sources: [], isClosed: false };
  context.createGain = () => {
    const param = { value: 1, cancelScheduledValues() {} };
    param.setValueAtTime = (value) => { param.value = value; };
    param.linearRampToValueAtTime = param.setValueAtTime;
    const node = { gain: param, goesTo: null, connect(target) { node.goesTo = target; } };
    context.gains.push(node);
    return node;
  };
  context.createBufferSource = () => {
    const node = { goesTo: null, starts: 0, connect(target) { node.goesTo = target; }, start() { node.starts += 1; } };
    context.sources.push(node);
    return node;
  };
  context.decodeAudioData = async () => { return {}; };
  context.resume = async () => { context.state = "running"; };
  context.suspend = async () => { context.state = "suspended"; };
  context.close = async () => { context.isClosed = true; };
  loopContexts.push(context);
  return context;
}
// What the music player was told, in order.
const musicCalls = [];
let startMusicFade = null;
const loopParts = {
  createContext: fakeLoopContext,
  createMusic: (context, output, onFirstPlay) => {
    assert.equal(output, context.gains[1], "the music goes through its own volume");
    startMusicFade = onFirstPlay;
    return { setPlaying(flag) { musicCalls.push(flag); }, finish() { musicCalls.push("finish"); }, dispose() { musicCalls.push("dispose"); } };
  },
  loadBytes: async (path) => {
    loopRequests.push(path);
    if (areLoopsMissing) {
      throw new Error("missing");
    }
    return new ArrayBuffer(8);
  },
};
// Lets everything that is waiting settle.
function settle() {
  return new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
}
const quiet = { game_sound: false, game_volume: 0.8, game_music: true, music_volume: 0.5 };
const loud = { ...quiet, game_sound: true };
const journey = createJourneyAudio(quiet, loopParts);
journey.unlock();
journey.startFlight();
journey.endFlight();
await settle();
assert.equal(loopContexts.length + loopRequests.length, 0, "nothing is made or fetched while sound is off");
journey.update(loud);
await settle();
const [loopContext] = loopContexts;
const [masterGain, musicGain, humGain] = loopContext.gains;
assert.equal(loopRequests.length, 1, "the hum is fetched once");
assert.equal(loopContext.sources.length, 1);
assert.equal(musicCalls.at(-1), true, "the music plays");
startMusicFade();
for (const loopSource of loopContext.sources) {
  assert.ok(loopSource.loop && loopSource.starts === 1 && loopSource.loopEnd > loopSource.loopStart, "each loops");
}
assert.equal(musicGain.gain.value, 0.5, "the music plays at its own volume");
assert.equal(humGain.gain.value, 0, "no hum before a flight");
journey.startFlight();
assert.equal(humGain.gain.value, 0.8, "the hum plays at the sound volume in a flight");
journey.endFlight();
assert.equal(humGain.gain.value, 0, "and stops as the ship arrives");
journey.update({ ...loud, game_music: false });
assert.equal(musicGain.gain.value, 0, "the music has its own switch");
assert.equal(musicCalls.at(-1), true, "it fades before it stops");
await new Promise((resolve) => { setTimeout(resolve, 450); });
assert.equal(musicCalls.at(-1), false, "and then stops where it is");
journey.startFlight();
assert.equal(humGain.gain.value, 0.8, "which leaves the hum alone");
journey.endFlight();
journey.setHidden(true);
await settle();
assert.equal(loopContext.state, "suspended", "with the music off, a hidden tab rests the audio");
journey.setHidden(false);
await settle();
assert.equal(loopContext.state, "running");
journey.update(loud);
journey.startFlight();
journey.setHidden(true);
await settle();
assert.equal(loopContext.state, "running", "the music plays on in a hidden tab");
assert.equal(musicCalls.at(-1), true);
assert.equal(humGain.gain.value, 0, "but the hum doesn't");
journey.setHidden(false);
await settle();
assert.equal(humGain.gain.value, 0.8);
journey.endFlight();
journey.makeWay();
await settle();
assert.equal(musicCalls.at(-1), false, "the music makes way for another game");
journey.unlock();
assert.equal(musicCalls.at(-1), true, "and is back at the next press in this one");
assert.equal(loopContext.state, "running");
assert.equal(masterGain.gain.value, 1);
journey.update(quiet);
await settle();
assert.equal(loopContext.state, "suspended", "sound off rests the audio");
journey.update(loud);
await settle();
assert.equal(loopRequests.length, 1, "nothing is fetched twice");
assert.equal(musicCalls.at(-1), true, "the music goes on after sound is back");
journey.dispose();
journey.update(loud);
assert.equal(masterGain.gain.value, 0, "leaving fades everything out");
areLoopsMissing = true;
const patient = createJourneyAudio({ ...loud, game_music: false }, loopParts);
patient.unlock();
await settle();
assert.equal(loopRequests.length, 2);
areLoopsMissing = false;
patient.unlock();
await settle();
assert.equal(loopRequests.length, 3, "a loop that failed is tried again");
patient.dispose();
await new Promise((resolve) => {
  setTimeout(resolve, 1800);
});
assert.ok(loopContext.isClosed, "the audio is let go after the fade");
assert.ok(musicCalls.includes("dispose"));

// A run left halfway: only its music stays, it follows the settings, and it
// ends when another game starts.
{
  musicCalls.length = 0;
  const left = createJourneyAudio(loud, loopParts);
  left.unlock();
  left.startFlight();
  left.leave();
  await settle();
  const leftContext = loopContexts.at(-1);
  assert.equal(leftContext.gains[2].gain.value, 0, "the hum stops with the game");
  assert.equal(leftContext.state, "running");
  assert.equal(musicCalls.at(-1), true, "the music plays on");
  left.update(quiet);
  await settle();
  assert.equal(leftContext.state, "suspended", "it follows the sound switch");
  left.update(loud);
  await settle();
  assert.equal(leftContext.state, "running");
  left.makeWay();
  assert.equal(musicCalls.at(-1), "finish");
  assert.equal(leftContext.gains[0].gain.value, 0, "another game ends it");
  await new Promise((resolve) => { setTimeout(resolve, 700); });
  assert.ok(leftContext.isClosed);
  const silent = createJourneyAudio(quiet, loopParts);
  silent.leave();
  silent.update(loud);
  assert.equal(loopContexts.at(-1), leftContext, "a run that was silent leaves nothing behind");
}

// The orbit music player itself (js/play/orbit-music.js), with a fake element
// and a clock that runs when it is told to.
{
  const list = ["a", "b", "c", "d", "e"].map((id) => { return { id, version: "1", parts: 1, gain: 0.5, seconds: 200 }; });
  const waits = [];
  const asked = [];
  const broken = new Set();
  let element = null;
  const parts = {
    createElement: () => {
      element = new EventTarget();
      element.paused = true;
      element.plays = 0;
      element.play = async () => { element.paused = false; element.plays += 1; };
      element.pause = () => { element.paused = true; };
      element.removeAttribute = () => {};
      return element;
    },
    loadTracks: async () => { return list; },
    loadTrack: async (track) => {
      asked.push(track.id);
      if (broken.has(track.id)) {
        throw new Error("missing");
      }
      return new Blob(["x"]);
    },
    wait: (run, milliseconds) => { waits.push({ run, milliseconds }); },
  };
  const context = { createGain: () => { return { gain: { value: 1 }, connect() {} }; }, createMediaElementSource: () => { return { connect() {} }; } };
  // The track in the element is over.
  const endTrack = async () => {
    element.paused = true;
    element.dispatchEvent(new Event("ended"));
    await settle();
  };
  let fades = 0;
  const makePlayer = () => { return createOrbitMusic(context, {}, () => { fades += 1; }, parts); };

  // Ten games, each with one track: another each time, and every track once
  // before any comes back.
  const opened = [];
  for (let game = 0; game < 10; game += 1) {
    const player = makePlayer();
    player.setPlaying(true);
    await settle();
    opened.push(asked.at(-1));
    player.dispose();
  }
  assert.equal(fades, 10, "each game's first track fades in");
  assert.equal(new Set(opened.slice(0, 5)).size, 5, "every track has a turn");
  assert.equal(new Set(opened.slice(5)).size, 5);
  assert.notEqual(opened[4], opened[5], "none plays twice in a row");

  // Within a game: whole tracks with a pause between them.
  const player = makePlayer();
  player.setPlaying(true);
  await settle();
  const before = asked.length;
  const playsBefore = element.plays;
  await endTrack();
  assert.equal(waits.length, 1);
  assert.equal(waits[0].milliseconds, 3000, "3 seconds of quiet");
  assert.equal(asked.length, before + 1, "the next one is fetched if it wasn't yet");
  assert.equal(element.plays, playsBefore, "but doesn't start yet");
  waits.pop().run();
  assert.equal(element.plays, playsBefore + 1, "it starts once the quiet is over");
  // The next one is fetched before this one is over, once, and waits its turn.
  const askedBefore = asked.length;
  const playsNow = element.plays;
  for (const [currentTime, more] of [[10, 0], [179, 0], [181, 1], [182, 1], [199, 1]]) {
    element.currentTime = currentTime;
    element.dispatchEvent(new Event("timeupdate"));
    await settle();
    assert.equal(asked.length, askedBefore + more, `at ${currentTime} seconds`);
  }
  assert.equal(element.plays, playsNow, "one track at a time");
  await endTrack();
  assert.equal(asked.length, askedBefore + 1);
  waits.pop().run();
  assert.equal(element.plays, playsNow + 1);
  // Switched off in the quiet: nothing starts until it is on again.
  await endTrack();
  player.setPlaying(false);
  const playsWhenOff = element.plays;
  waits.pop().run();
  assert.equal(element.plays, playsWhenOff);
  player.setPlaying(true);
  assert.equal(element.plays, playsWhenOff + 1);
  // Stopped in the middle of a track, it goes on from there.
  const fetched = asked.length;
  player.setPlaying(false);
  assert.ok(element.paused);
  player.setPlaying(true);
  assert.ok(!element.paused);
  assert.equal(asked.length, fetched);
  // Nothing loads: it tries again, longer apart each time, and the old track doesn't come back.
  for (const track of list) {
    broken.add(track.id);
  }
  await endTrack();
  assert.ok(element.src.startsWith("data:"), "silence is in, not the track that is over");
  assert.equal(asked.length, fetched + 1);
  assert.deepEqual(waits.map((wait) => { return wait.milliseconds; }), [3000, RETRY_MILLISECONDS[0]]);
  waits.shift().run();
  waits.shift().run();
  await settle();
  assert.equal(asked.length, fetched + 2);
  assert.deepEqual(waits.map((wait) => { return wait.milliseconds; }), [RETRY_MILLISECONDS[1]]);
  player.setPlaying(false);
  player.setPlaying(true);
  await settle();
  assert.equal(asked.length, fetched + 2, "a press doesn't ask before its time");
  broken.clear();
  waits.shift().run();
  await settle();
  assert.equal(asked.length, fetched + 3);
  assert.ok(element.src.startsWith("blob:"), "and it plays again by itself");
  assert.ok(!element.paused);
  // Switched off while a track is on its way: the fetch stops, and the track keeps its turn.
  element.dispatchEvent(new Event("playing"));
  await endTrack();
  waits.shift().run();
  await endTrack();
  const slow = [];
  const usual = parts.loadTrack;
  player.dispose();
  parts.loadTrack = (track, signal) => {
    slow.push(track.id);
    return new Promise((resolve, reject) => { signal.addEventListener("abort", () => { reject(new Error("aborted")); }); });
  };
  waits.length = 0;
  const stopped = makePlayer();
  stopped.setPlaying(true);
  await settle();
  stopped.setPlaying(false);
  await settle();
  assert.equal(slow.length, 1);
  assert.equal(waits.length, 0, "that is no failure");
  stopped.setPlaying(true);
  await settle();
  assert.deepEqual(slow, [slow[0], slow[0]]);
  // Leaving the game: what plays goes on for its fade, and nothing new starts.
  stopped.finish();
  await settle();
  stopped.setPlaying(true);
  await settle();
  assert.equal(slow.length, 2);
  stopped.dispose();
  parts.loadTrack = usual;
  player.dispose();
  player.setPlaying(true);
  assert.ok(element.paused, "a game that was left stays quiet");
  // Nothing uploaded: no music and no error, and it isn't asked for again each time
  // the player looks at the page, only after a while.
  let listsAsked = 0;
  const silent = createOrbitMusic(context, {}, () => { assert.fail("nothing to play"); }, { ...parts, loadTracks: async () => { listsAsked += 1; return []; } });
  silent.setPlaying(true);
  await settle();
  silent.setPlaying(true);
  await settle();
  assert.equal(listsAsked, 1);
  const pause = waits.at(-1);
  assert.equal(pause.milliseconds, EMPTY_MILLISECONDS);
  pause.run();
  await settle();
  assert.equal(listsAsked, 1, "only when it is told to play");
  silent.setPlaying(true);
  await settle();
  assert.equal(listsAsked, 2);
  silent.dispose();

  // During an event its songs play now and then, never two in a row, and each has
  // its turn. Where nothing else is uploaded they are all there is.
  const { EVENT_CHANCE } = await import("../main-site/js/play/orbit-music.js");
  const songs = ["x", "y", "z"].map((id) => { return { id, version: "1", parts: 1, gain: 0.5, seconds: 200, isEvent: true }; });
  const isSong = (id) => { return songs.some((song) => { return song.id === id; }); };
  const playMany = async (tracks, count) => {
    const heard = [];
    for (let game = 0; game < count; game += 1) {
      const each = createOrbitMusic(context, {}, () => {}, { ...parts, loadTracks: async () => { return tracks; } }, { place: "event-test" });
      each.setPlaying(true);
      await settle();
      heard.push(asked.at(-1));
      each.dispose();
    }
    return heard;
  };
  const mixed = await playMany([...list, ...songs], 1000);
  const share = mixed.filter(isSong).length / mixed.length;
  const expected = EVENT_CHANCE / (1 + EVENT_CHANCE);
  assert.ok(Math.abs(share - expected) < 0.06, `about one in five is an event song (${share})`);
  assert.ok(mixed.every((id, index) => { return index === 0 || !isSong(id) || !isSong(mixed[index - 1]); }), "never two in a row");
  assert.equal(new Set(mixed.filter(isSong).slice(0, 3)).size, 3, "each event song has its turn");
  assert.equal(new Set(mixed.filter((id) => { return !isSong(id); }).slice(0, 5)).size, 5, "and so has the usual music");
  assert.ok((await playMany(songs, 6)).every(isSong));
}

const precacheBlock = serviceWorker.slice(serviceWorker.indexOf("const PRECACHE"), serviceWorker.indexOf("];", serviceWorker.indexOf("const PRECACHE")));
for (const match of precacheBlock.matchAll(/"(\/sounds\/[^"]+)"/g)) {
  assert.ok(existsSync(new URL(`../main-site${match[1]}`, import.meta.url)), `${match[1]} exists`);
}

// The music at a pond (js/fishing/fishing-music.js): the place's own list, 5 to
// 7 seconds of quiet, and it carries on when the player comes back.
{
  const { createFishingMusic, GAP_MILLISECONDS: pondGap } = await import("../main-site/js/fishing/fishing-music.js");
  assert.deepEqual(pondGap, [5000, 7000]);
  const made = [];
  const ramp = { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(level) { this.value = level; } };
  const context = { state: "running", currentTime: 0, destination: {}, createGain: () => { return { gain: { ...ramp }, connect() {}, disconnect() {} }; }, resume: async () => {}, suspend: async () => {}, close: async () => {} };
  const createMusic = (_context, output, _onFirstPlay, _testParts, options) => {
    const music = { place: options.place, gap: options.gapMilliseconds, output, isPlaying: false, isFinished: false, setPlaying(flag) { this.isPlaying = flag; }, finish() { this.isFinished = true; }, dispose() {} };
    made.push(music);
    return music;
  };
  const on = { game_sound: true, game_music: true, music_volume: 0.6 };
  const music = createFishingMusic({ ...on, game_sound: false }, { createContext: () => { return context; }, createMusic });
  music.playAt("boundless-horizon");
  music.unlock();
  assert.equal(made.length, 0, "nothing while game sounds are off");
  music.update(on);
  music.unlock();
  assert.equal(made.length, 1);
  assert.equal(made[0].place, "garden-of-salvation");
  assert.deepEqual(made[0].gap, pondGap);
  assert.equal(made[0].isPlaying, true);
  music.rest();
  assert.equal(made[0].output.gain.value, 0, "leaving the pond fades it out");
  music.playAt("boundless-horizon");
  assert.equal(made.length, 1, "the same place carries on");
  music.playAt("edz");
  assert.equal(made[0].isFinished, true);
  assert.equal(made[1].place, "edz");
  music.playPlace("last-wish");
  assert.equal(made[1].isFinished, true);
  assert.equal(made[2].place, "last-wish", "any place, for Explore's maps");
  assert.deepEqual(made[2].gap, pondGap);
  music.rest();
  music.playPlace("last-wish");
  assert.equal(made.length, 3, "the same place carries on");
  music.update({ ...on, game_music: false });
  assert.equal(made[2].output.gain.value, 0);
  music.dispose();
  music.playPlace("edz");
  assert.equal(made.length, 3, "nothing after it has gone");
}

// The browser or the device stops the music by itself: it plays again as soon as
// the player is back.
{
  const { createFishingMusic } = await import("../main-site/js/fishing/fishing-music.js");
  const kept = { document: globalThis.document, window: globalThis.window };
  const page = new EventTarget();
  page.hidden = false;
  globalThis.document = page;
  globalThis.window = new EventTarget();
  let resumes = 0;
  let told = 0;
  const context = new EventTarget();
  Object.assign(context, {
    state: "running",
    currentTime: 0,
    destination: {},
    createGain: () => { return { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} }; },
    resume: async () => { resumes += 1; context.state = "running"; },
    suspend: async () => {},
    close: async () => {},
  });
  const createMusic = () => { return { setPlaying(flag) { told += Number(flag); }, finish() {}, dispose() {} }; };
  const music = createFishingMusic({ game_sound: true, game_music: true, music_volume: 0.6 }, { createContext: () => { return context; }, createMusic });
  music.playAt("edz");
  music.unlock();
  // Suspended while nobody looks: it waits for the player.
  page.hidden = true;
  context.state = "interrupted";
  context.dispatchEvent(new Event("statechange"));
  assert.equal(resumes, 0);
  page.hidden = false;
  const toldBefore = told;
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(resumes, 1, "back on the tab, it runs again");
  assert.equal(told, toldBefore + 1, "and a stopped track goes on");
  for (const name of ["focus", "pageshow"]) {
    context.state = "suspended";
    globalThis.window.dispatchEvent(new Event(name));
  }
  assert.equal(resumes, 3);
  context.state = "suspended";
  context.dispatchEvent(new Event("statechange"));
  assert.equal(resumes, 4, "a pause that lands late is undone");
  music.dispose();
  context.state = "suspended";
  globalThis.window.dispatchEvent(new Event("focus"));
  assert.equal(resumes, 4, "nothing after it has gone");
  globalThis.document = kept.document;
  globalThis.window = kept.window;
}

// The stand-in for Web Audio in Firefox (js/play/plain-audio.js).
{
  const { createPlainContext, mixesPageAudio } = await import("../main-site/js/play/plain-audio.js");
  assert.equal(mixesPageAudio(), false, "only in Firefox");
  let time = 10;
  const steps = new Set();
  const context = createPlainContext({ now: () => { return time; }, every: (run) => { steps.add(run); return () => { steps.delete(run); }; } });
  const goTo = (seconds) => {
    time = seconds;
    for (const run of [...steps]) {
      run();
    }
  };
  const element = { volume: 1 };
  const track = context.createGain();
  const place = context.createGain();
  context.createMediaElementSource(element).connect(track);
  assert.equal(element.volume, 0, "silent until it is connected all the way");
  track.gain.value = 1.5;
  place.gain.value = 0;
  track.connect(place);
  place.connect(context.destination);
  assert.equal(element.volume, 0);
  place.gain.linearRampToValueAtTime(0.4, 12);
  goTo(11);
  assert.ok(Math.abs(element.volume - 0.3) < 1e-9, "halfway up");
  // Turned round in the middle of a fade: it goes on from where it is.
  place.gain.cancelScheduledValues();
  assert.ok(Math.abs(place.gain.value - 0.2) < 1e-9);
  place.gain.linearRampToValueAtTime(1, 13);
  goTo(13);
  assert.equal(element.volume, 1, "never above the loudest there is");
  assert.equal(steps.size, 0, "nothing runs once the fade is done");
  place.disconnect();
  assert.equal(element.volume, 0);
  await context.close();
  assert.equal(context.state, "closed");
}

console.log("sound: ok");
