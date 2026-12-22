// Unit test for js/sound.js with a fake Audio. Run: node scripts/test-sound.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createSoundPlayer, SOUND_LEVELS } from "../main-site/js/sound.js";
import { createJourneyAudio, LAYERS, layerFiles } from "../main-site/js/play/destinillion-audio.js";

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
globalThis.document = { hidden: false };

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

// Oracles and Verity: every sound a play screen names has its file, every file
// in the folder is used, and the service worker precaches each one.
const serviceWorker = readFileSync(new URL("../main-site/sw.js", import.meta.url), "utf8");
for (const game of ["oracles", "verity"]) {
  const screen = readFileSync(new URL(`../main-site/js/play/${game}.js`, import.meta.url), "utf8");
  const block = screen.slice(screen.indexOf("const SOUND_LEVELS = {"), screen.indexOf("};", screen.indexOf("const SOUND_LEVELS = {")));
  const names = Array.from(block.matchAll(/^\s+"?([a-zA-Z0-9-]+)"?:/gm), (match) => {
    return match[1];
  });
  assert.ok(names.length > 5, `${game} names its sounds`);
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
const loopParts = {
  createContext: fakeLoopContext,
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
assert.equal(loopRequests.length, 3, "both music loops and the hum are fetched once");
assert.equal(loopContext.sources.length, 3);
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
journey.startFlight();
assert.equal(humGain.gain.value, 0.8, "which leaves the hum alone");
journey.endFlight();
journey.setHidden(true);
await settle();
assert.equal(loopContext.state, "suspended", "a hidden tab is quiet");
journey.setHidden(false);
await settle();
assert.equal(loopContext.state, "running");
assert.equal(masterGain.gain.value, 1);
journey.update(quiet);
await settle();
assert.equal(loopContext.state, "suspended", "sound off rests the audio");
journey.update(loud);
await settle();
assert.equal(loopRequests.length, 3, "nothing is fetched twice");
journey.dispose();
journey.update(loud);
assert.equal(masterGain.gain.value, 0, "leaving fades everything out");
areLoopsMissing = true;
const patient = createJourneyAudio({ ...loud, game_music: false }, loopParts);
patient.unlock();
await settle();
assert.equal(loopRequests.length, 4, "the music isn't fetched while its switch is off");
areLoopsMissing = false;
patient.unlock();
await settle();
assert.equal(loopRequests.length, 5, "a loop that failed is tried again");
patient.dispose();
await new Promise((resolve) => {
  setTimeout(resolve, 1800);
});
assert.ok(loopContext.isClosed, "the audio is let go after the fade");

const precacheBlock = serviceWorker.slice(serviceWorker.indexOf("const PRECACHE"), serviceWorker.indexOf("];", serviceWorker.indexOf("const PRECACHE")));
for (const match of precacheBlock.matchAll(/"(\/sounds\/[^"]+)"/g)) {
  assert.ok(existsSync(new URL(`../main-site${match[1]}`, import.meta.url)), `${match[1]} exists`);
}

console.log("sound: ok");
