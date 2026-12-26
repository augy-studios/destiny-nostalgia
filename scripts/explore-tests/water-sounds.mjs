// The sounds of water in Explore: softer and duller with the distance, falls
// heard where they land, few nodes, and Fishing left as it was.
import assert from "node:assert/strict";
import { createFallSounds, makeRumble, makeSpray, makeWash } from "../../main-site/js/explore/fall-sounds.js";
import { createWaterMap, fallReach, hearFalls, hearPond, hearWaterAt } from "../../main-site/js/explore/hearing.js";
import { RAIN_CEILING } from "../../main-site/js/explore/limits.js";
import { EXPLORE_MAPS, mapById } from "../../main-site/js/explore/places.js";
import { fallsOf, hallsOf, poolsOf } from "../../main-site/js/explore/water-places.js";
import { makeRush } from "../../main-site/js/explore/wind-sounds.js";
import { createFishingSounds } from "../../main-site/js/fishing/fishing-sounds.js";

// Loudness in decibels.
function decibels(level) {
  return 20 * Math.log10(level);
}

export function testWavesByDistance() {
  assert.equal(hearWaterAt(0).level, 1, "whole at the water's edge");
  assert.ok(decibels(hearWaterAt(17.5).level) < -6, "clearly softer at 15 to 20 m");
  assert.ok(decibels(hearWaterAt(60).level) < -20, "a whisper at 60 m");
  assert.ok(hearWaterAt(60).level > 0.01, "but still a whisper");
  assert.equal(hearWaterAt(100).level, 0, "nothing far off");
  let before = hearWaterAt(0);
  for (let distance = 0.5; distance < 120; distance += 0.5) {
    const now = hearWaterAt(distance);
    assert.ok(now.level <= before.level && now.cutoff <= before.cutoff, "never louder or clearer further off");
    assert.ok(before.level - now.level < 0.06, "no jumps");
    before = now;
  }
}

export function testRainAndThunder() {
  const map = mapById("edz");
  const atWater = hearPond(map, { x: 0, y: 2, z: 0 }, 0, 0);
  const inland = hearPond(map, { x: 0, y: 2, z: 60 }, 60, 0);
  assert.equal(atWater.rain, 1);
  assert.ok(inland.rain > 0.4 && inland.rain < 0.6, "the rain on land is softer, but there");
  assert.ok(inland.rainCutoff < 5000, "and duller");
  assert.equal(hearPond(map, { x: 0, y: RAIN_CEILING + 1, z: 0 }, 61, 0).rain, 0, "none above the clouds");
  assert.equal(hearPond(map, { x: 900, y: 5, z: 0 }, 300, 600).rain, 0, "none off the map");
  const far = hearPond(map, { x: 900, y: 5, z: 0 }, 300, 600);
  assert.ok(far.thunder < 0.5 && far.thunder > 0.1, "thunder carries far, softer");
}

export function testFallPlaces() {
  for (const id of ["nessus", "edz", "boundless-horizon", "neomuna-pouka-pond"]) {
    assert.ok(mapById(id) !== null && fallsOf(id).length > 0, `${id} has falls`);
  }
  for (const map of EXPLORE_MAPS) {
    for (const fall of fallsOf(map.id)) {
      assert.equal(map.kind, "pond", "only a pond's sounds can play them");
      assert.ok(fall.top > fall.foot[1], `${map.id}: water falls down`);
      assert.ok(fall.strength > 0 && fall.strength <= 1);
      assert.ok(fall.hall === undefined || hallsOf(map.id)[fall.hall] !== undefined, `${map.id}: a hall that is there`);
      const [x, y, z] = fall.foot;
      assert.ok(Math.hypot(x - map.centre[0], y - map.centre[1], z - map.centre[2]) < map.reach * 1.1, `${map.id}: a fall on the map`);
    }
    for (const pool of poolsOf(map.id)) {
      assert.ok(pool.radiusX > 0 && pool.radiusZ > 0);
    }
  }
}

export function testFallsByDistance() {
  const dam = mapById("edz");
  // Flying up to the dam: louder and clearer all the way.
  let before = hearFalls(dam, { x: 60, y: 6, z: -7, yaw: -Math.PI / 2 });
  assert.equal(before.wash.level, 0, "nothing from across the map");
  for (let x = 61; x < 182; x += 1) {
    const now = hearFalls(dam, { x, y: 6, z: -7, yaw: -Math.PI / 2 });
    for (const name of ["rumble", "wash", "spray"]) {
      assert.ok(now[name].level >= before[name].level - 0.001, `${name} grows`);
      assert.ok(now[name].level - before[name].level < 0.09, `${name} doesn't jump`);
    }
    before = now;
  }
  assert.ok(before.rumble.level > 0.5 && before.spray.level > 0.4, "it roars up close");
  assert.ok(hearFalls(dam, { x: 104, y: 6, z: -7, yaw: 0 }).wash.level > 0.02, "heard from 80 m");
  assert.ok(fallReach(1) >= 120 && fallReach(0.1) < 50);
  // Turning: to the right when looking along -z, to the left the other way.
  assert.ok(hearFalls(dam, { x: 154, y: 6, z: -7, yaw: 0 }).wash.pan > 0.5);
  assert.ok(hearFalls(dam, { x: 154, y: 6, z: -7, yaw: Math.PI }).wash.pan < -0.5);
  assert.ok(Math.abs(hearFalls(dam, { x: 154, y: 6, z: -7, yaw: -Math.PI / 2 }).wash.pan) < 0.25);
  // A thin one trickles, and hardly gets through a wall.
  const pouka = mapById("neomuna-pouka-pond");
  const near = hearFalls(pouka, { x: 0, y: 2, z: -21, yaw: 0 });
  assert.ok(near.spray.level > near.rumble.level * 5, "a trickle, no thunder");
  const inside = hearFalls(pouka, { x: 0, y: 9, z: -24, yaw: 0 });
  const onRoof = hearFalls(pouka, { x: 0, y: 17, z: -24, yaw: 0 });
  assert.ok(onRoof.wash.level < inside.wash.level * 0.3, "the roof keeps it in");
  assert.equal(hearFalls(mapById("the-farm"), { x: 0, y: 2, z: 0, yaw: 0 }).wash.level, 0);
}

export function testWaterMap() {
  const map = { id: "test", centre: [0, 0, 0], reach: 100, starts: [{ at: [0, 1.7, 0] }] };
  // Water where x is above 20.
  const water = createWaterMap(map, (x) => {
    if (x > 20) {
      return { kind: "water", height: 0 };
    }
    return { kind: "land", height: 1 };
  });
  assert.equal(water.distanceTo({ x: 0, y: 2, z: 0 }), Infinity, "nothing known yet");
  while (!water.isDone) {
    water.look(1);
  }
  assert.ok(Math.abs(water.distanceTo({ x: 0, y: 2, z: 0 }) - 20) < 3);
  assert.ok(water.distanceTo({ x: 40, y: 1.5, z: 0 }) < 0.1);
  assert.ok(Math.abs(water.distanceTo({ x: 40, y: 50, z: 0 }) - 48.2) < 0.5, "upwards counts too");
  assert.ok(water.distanceTo({ x: 5000, y: 1, z: 0 }) < 0.1, "water past the edge of the map");
}

// Runs a generator to its end and returns what it made.
function finish(steps) {
  let step = steps.next();
  while (!step.done) {
    step = steps.next();
  }
  return step.value;
}

export function testLoopsHaveNoSeam() {
  const rain = Float32Array.from({ length: 40000 }, () => { return Math.random() - 0.5; });
  const pieces = { samples: rain, rate: 8000, cuts: [[1, 1.4], [2, 2.2]], splashes: [[0.5, 1]] };
  const made = [
    makeRumble(8000),
    makeWash(8000, { samples: rain, rate: 8000 }, null),
    makeWash(8000, { samples: rain, rate: 8000 }, pieces),
    makeSpray(8000, null),
    makeSpray(8000, pieces),
  ];
  for (const steps of made) {
    const loop = finish(steps);
    let greatest = 0;
    let power = 0;
    for (let index = 1; index < loop.length; index += 1) {
      greatest = Math.max(greatest, Math.abs(loop[index] - loop[index - 1]));
      power += loop[index] * loop[index];
    }
    assert.ok(Math.abs(loop[0] - loop[loop.length - 1]) <= greatest, "the end meets the start");
    assert.ok(Math.abs(Math.sqrt(power / loop.length) - 0.1) < 0.005, "all equally loud");
  }
}

// The share of a loop's power that is left above a cutoff (Hz).
function shareAbove(loop, rate, cutoff) {
  const share = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
  let once = 0;
  let twice = 0;
  let high = 0;
  let all = 0;
  for (const sample of loop) {
    once += (sample - once) * share;
    twice += (sample - once - twice) * share;
    high += Math.pow(sample - once - twice, 2);
    all += sample * sample;
  }
  return high / all;
}

// Even noise is heard as hiss: the roar of a fall and the rush of the wind keep
// little of it up high, whatever their recordings hold.
export function testNoHiss() {
  const rate = 22050;
  const rain = Float32Array.from({ length: 200000 }, () => { return Math.random() - 0.5; });
  assert.ok(shareAbove(finish(makeWash(rate, { samples: rain, rate }, null)), rate, 4000) < 0.002, "a fall roars");
  assert.ok(shareAbove(finish(makeRush(rate)), rate, 4000) < 0.002, "the wind blows");
  assert.ok(shareAbove(rain, rate, 4000) > 0.02, "and plain noise would not pass");
}

// A stand-in for an audio context that counts what is connected.
function fakeContext() {
  const connected = new Set();
  // A parameter that remembers where it is going.
  function parameter(value) {
    const made = { value, target: value, cancelScheduledValues() {} };
    made.setTargetAtTime = made.setValueAtTime = made.linearRampToValueAtTime = (target) => { made.target = target; };
    return made;
  }
  function node(extra) {
    const made = { connect() { connected.add(made); }, disconnect() { connected.delete(made); }, start() {}, stop() {}, ...extra };
    return made;
  }
  return {
    connected,
    state: "running",
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    createGain() { return node({ gain: parameter(1) }); },
    createBiquadFilter() { return node({ frequency: parameter(350), Q: parameter(1), gain: parameter(0) }); },
    createStereoPanner() { return node({ pan: parameter(0) }); },
    createDynamicsCompressor() { return node({ threshold: parameter(0), ratio: parameter(1) }); },
    createDelay() { return node({ delayTime: parameter(0) }); },
    createBufferSource() { return node({ playbackRate: parameter(1) }); },
    createBuffer(sides, length, rate) {
      const data = Array.from({ length: sides }, () => { return new Float32Array(length); });
      return { length, sampleRate: rate, duration: length / rate, numberOfChannels: sides, getChannelData(side) { return data[side]; } };
    },
    decodeAudioData() { return Promise.resolve(this.createBuffer(2, 8000 * 16, 8000)); },
    suspend() { return Promise.resolve(); },
    resume() { return Promise.resolve(); },
    close() { return Promise.resolve(); },
  };
}

export async function testFallNodes() {
  const context = fakeContext();
  const rain = context.createBuffer(2, 8000, 8000);
  let mixer = { context, destination: {}, rainRecording() { return { samples: rain.getChannelData(0), rate: 8000 }; }, isWaterSettled() { return true; }, waterLaps() { return null; }, isSplashSettled() { return true; }, splashDrops() { return null; } };
  const falls = createFallSounds(() => { return mixer; });
  const map = mapById("edz");
  const near = hearFalls(map, { x: 178, y: 6, z: -7, yaw: 0 });
  const far = hearFalls(map, { x: 0, y: 2, z: 0, yaw: 0 });
  falls.play(near);
  assert.equal(falls.getStatus().nodes, 0, "nothing plays before it is made");
  for (let turn = 0; turn < 3000; turn += 1) {
    falls.prepare(near);
  }
  falls.play(far);
  assert.equal(falls.getStatus().nodes, 0, "no nodes while there is nothing to hear");
  falls.play(near);
  assert.deepEqual(Object.keys(falls.getStatus().levels).sort(), ["rumble", "spray", "wash"]);
  assert.ok(falls.getStatus().nodes <= 12, "a few nodes for all falls together");
  falls.play(far);
  context.currentTime = 4;
  falls.play(far);
  assert.equal(falls.getStatus().nodes, 0, "let go once silent for a while");
  falls.play(near);
  mixer = null;
  falls.play(near);
  assert.equal(falls.getStatus().nodes, 0, "sound off stops them");
  await new Promise((resolve) => { setTimeout(resolve, 800); });
  assert.equal(context.connected.size, 0, "every node is handed back");
}

// Where only a thin fall is heard, its own loops are made before the rumble.
export function testNeededLoopsComeFirst() {
  const context = fakeContext();
  const rain = context.createBuffer(2, 8000, 8000);
  const mixer = { context, destination: {}, rainRecording() { return { samples: rain.getChannelData(0), rate: 8000 }; }, isWaterSettled() { return true; }, waterLaps() { return null; }, isSplashSettled() { return true; }, splashDrops() { return null; } };
  const falls = createFallSounds(() => { return mixer; });
  const heard = hearFalls(mapById("neomuna-pouka-pond"), { x: 0, y: 2, z: -21, yaw: 0 });
  let first = [];
  for (let turn = 0; turn < 3000 && first.length === 0; turn += 1) {
    falls.prepare(heard);
    falls.play(heard);
    first = Object.keys(falls.getStatus().levels);
  }
  assert.equal(first.length, 1);
  assert.notEqual(first[0], "rumble", "a trickle doesn't wait for thunder");
  falls.stop();
}

export async function testPondFollowsTheListener() {
  // Makes the sounds of a pond with a stand-in for the browser's.
  function make(hasListener) {
    const context = fakeContext();
    const sounds = createFishingSounds({ enabled: true, hasListener, createAudioContext() { return context; }, fetchBytes() { return Promise.resolve({}); } });
    return { context, sounds };
  }
  const plain = make(false);
  plain.sounds.startAmbience("edz");
  plain.sounds.setHearing({ water: 0, rain: 0 });
  assert.equal(plain.sounds.getMixer(), null, "Fishing has no listener");
  await new Promise((resolve) => { setTimeout(resolve, 30); });
  assert.ok(plain.sounds.getStatus().ambienceSources > 0, "and its water never rests");
  const { sounds, context } = make(true);
  sounds.startAmbience("edz");
  await new Promise((resolve) => { setTimeout(resolve, 30); });
  assert.equal(context.connected.size, plain.context.connected.size + 5, "five nodes more for a listener");
  assert.ok(sounds.getMixer() !== null);
  sounds.setWeatherSound({ rainLevel: 1, storm: 0, gust: 0 });
  assert.ok(sounds.getStatus().weatherSources > 0);
  sounds.setHearing({ water: 0, waterCutoff: 600, rain: 0, rainCutoff: 3000, thunder: 1 });
  context.currentTime = 4;
  sounds.setHearing({ water: 0, waterCutoff: 600, rain: 0, rainCutoff: 3000, thunder: 1 });
  assert.equal(sounds.getStatus().ambiencePond, null, "out of hearing the water rests");
  sounds.setHearing({ water: 0.5, waterCutoff: 2000, rain: 1, rainCutoff: 9000, thunder: 1 });
  assert.equal(sounds.getStatus().ambiencePond, "edz", "and comes back");
  sounds.stopAmbience();
  assert.equal(sounds.getMixer(), null, "nothing plays along after leaving");
  sounds.setHearing({ water: 1, waterCutoff: 18000, rain: 1, rainCutoff: 18000, thunder: 1 });
  assert.equal(sounds.getStatus().ambiencePond, null);
  sounds.dispose();
  plain.sounds.dispose();
}
