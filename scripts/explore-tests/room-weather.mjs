// The weather outside a room: that only Restricted has it, that everybody gets
// the same, that it changes slowly, the words, the numbers the snow is drawn
// with, and how the wind is heard inside and outside.
import assert from "node:assert/strict";
import { EXPLORE_MAPS } from "../../main-site/js/explore/places.js";
import { DRIFT_REPEAT, ROOM_TIMING, createRoomWeather, createStormDrive, hasRoomWeather, hearWind, roomAnnouncement, roomArrival } from "../../main-site/js/explore/room-weather.js";
import { createWeather, makePondWeatherPlan, weatherAt } from "../../main-site/js/fishing/weather.js";
import { createWindSounds, makeHowl, makeRush } from "../../main-site/js/explore/wind-sounds.js";
import { readFile } from "node:fs/promises";

const NOON = Date.UTC(2027, 0, 5, 12);
const DAY = 24 * 60 * 60 * 1000;
const STORMY_MAPS = EXPLORE_MAPS.filter(hasRoomWeather);

// A clock that stands still, whose timers never fire.
function stoppedClock(time) {
  return {
    now() {
      return time;
    },
    setTimeout() {
      return 1;
    },
    clearTimeout() {},
  };
}

// The seed's plan of a map, as its live weather makes it.
function planOf(map) {
  return createRoomWeather(map, { clock: stoppedClock(NOON) }).getPlan();
}

export function testRoomWeatherMaps() {
  assert.deepEqual(STORMY_MAPS.map((map) => {
    return map.id;
  }), ["restricted"]);
}

export function testRoomWeatherIsShared() {
  const [first] = STORMY_MAPS.map(planOf);
  let storms = 0;
  let calm = 0;
  for (let time = NOON; time < NOON + DAY; time += 60000) {
    const weather = weatherAt(first, time);
    assert.deepEqual(weather, weatherAt(makePondWeatherPlan(first.pondId, ROOM_TIMING), time), "the same for everybody");
    storms += Number(weather.isStorm);
    calm += Number(weather.phase === "clear");
  }
  assert.ok(storms > 60 && storms < 700, `${storms} minutes of storm a day`);
  assert.ok(calm > 300, `${calm} calm minutes a day`);
}

export function testRoomWeatherIsSlow() {
  for (const plan of STORMY_MAPS.map(planOf)) {
    let before = weatherAt(plan, NOON);
    for (let time = NOON + 1000; time < NOON + DAY / 4; time += 1000) {
      const now = weatherAt(plan, time);
      for (const name of ["cloudiness", "wetness", "storminess"]) {
        assert.ok(Math.abs(now[name] - before[name]) < 0.05, `${name} jumps`);
      }
      before = now;
    }
  }
}

export function testRoomWeatherWords() {
  for (const map of STORMY_MAPS) {
    const words = [["rain", "storm"], ["storm", "rain"], ["clouding", "rain"], ["rain", "clearing"]].map(([from, to]) => {
      return roomAnnouncement(map.sceneId, from, to);
    });
    words.push(roomArrival(map.sceneId, "storm"), roomArrival(map.sceneId, "rain"));
    for (const text of words) {
      assert.match(text, /snow/i);
      assert.doesNotMatch(text, /\brain|thunder|dust|\u2014/i);
    }
    assert.equal(roomAnnouncement(map.sceneId, "clear", "clouding"), null);
    assert.equal(roomArrival(map.sceneId, "clear"), null);
  }
  // The live weather says them, and never gives Fishing's word for a catch.
  const [map] = STORMY_MAPS;
  const plan = planOf(map);
  let stormAt = NOON;
  while (weatherAt(plan, stormAt).phase !== "storm") {
    stormAt += 10000;
  }
  const news = [];
  const weather = createRoomWeather(map, {
    clock: stoppedClock(stormAt),
    onNews(text) {
      news.push(text);
    },
  });
  weather.start();
  assert.deepEqual(news, [roomArrival(map.sceneId, "storm")]);
  assert.equal(weather.currentState().phase, "storm");
  assert.equal(weather.currentState().catchWeather, "clear");
  weather.stop();
}

export function testStormDrive() {
  const { update } = createStormDrive();
  const calm = update(null, 0.1);
  assert.equal(calm.thick, 0);
  assert.equal(calm.blow, 0);
  const storm = { cloudiness: 1, wetness: 1, storminess: 1, wind: { strength: 1, angle: Math.PI, gust: 1 } };
  let drive = null;
  for (let index = 0; index < 5000; index += 1) {
    drive = update(storm, 0.1);
    assert.ok(drive.driftX >= 0 && drive.driftX < DRIFT_REPEAT);
  }
  assert.ok(Math.abs(drive.thick - 1) < 0.001);
  assert.equal(drive.blow, 1);
  assert.equal(drive.side, -1);
  assert.ok(drive.windX < -20);
  assert.ok(drive.shelter > 0.99);
  // Reduced motion: the haze stays, nothing streams or moves on.
  const { driftX } = drive;
  drive = update(storm, 0.1, { isStill: true });
  assert.equal(drive.blow, 0);
  assert.equal(drive.driftX, driftX);
  assert.ok(drive.thick > 0.99);
  for (let index = 0; index < 100; index += 1) {
    drive = update(storm, 0.1, { isSheltered: true });
  }
  assert.ok(drive.shelter < 0.001, "none indoors");
  // Whoever jumps outside is in the storm at once.
  assert.equal(update(storm, 0.1, { isElsewhere: true }).shelter, 1);
}

// What moves with the wind starts again every DRIFT_REPEAT metres, so each of
// the snow's patterns has to fit into that a whole number of times.
export async function testSnowRepeats() {
  const shader = await readFile(new URL("../../main-site/js/explore/rooms/crypt-security-shades.js", import.meta.url), "utf8");
  const [, metres] = shader.match(/uSnowDrift\) \/ (\d+)\.0;/);
  const [, across, along] = shader.match(/curtain\.yx \* vec2\(([\d.]+), ([\d.]+)\)/);
  const repeats = [across, along].map((share) => { return (DRIFT_REPEAT / Number(metres)) * Number(share); });
  // The tongues on the ground, and the veils on the rings round the eye.
  const tongues = [...shader.matchAll(/swept\.y \/ ([\d.]+)[^,]*, swept\.x \/ ([\d.]+)\)/g)];
  assert.equal(tongues.length, 2);
  repeats.push(...tongues.flatMap(([, first, second]) => { return [DRIFT_REPEAT / Number(first), DRIFT_REPEAT / Number(second)]; }));
  const veils = [...shader.matchAll(/sheet\.y \* [\d.]+, sheet\.x \* ([\d.]+)\) \/ ([\d.]+)/g)];
  assert.equal(veils.length, 2);
  repeats.push(...veils.map(([, share, size]) => { return (DRIFT_REPEAT * Number(share)) / Number(size); }));
  for (const count of repeats) {
    assert.ok(Math.abs(count - Math.round(count)) < 0.0001, `${count} repeats`);
  }
  // Both boxes of flakes, at each of the five paces of a storm's flakes.
  for (const box of [24, 48]) {
    for (const pace of [0.8, 0.9, 1, 1.1, 1.2]) {
      const boxes = (DRIFT_REPEAT * pace) / box;
      assert.ok(Math.abs(boxes - Math.round(boxes)) < 0.0001, `${boxes} boxes`);
    }
  }
}

// The storm goes into the glass of the lab's dome by the words of its shader.
export async function testGlassWords() {
  const { dressGlass, FLAKE_LAYERS } = await import("../../main-site/js/explore/rooms/crypt-security-glass.js");
  const { SURFACE_FRAGMENT } = await import("../../main-site/js/play/crypt-security-scene-light.js");
  function meshOf(map) {
    return { userData: { map }, material: { uniforms: {}, fragmentShader: SURFACE_FRAGMENT } };
  }
  const children = ["mountains", "pane", "metal"].map(meshOf);
  const uniforms = dressGlass([{ children }], { strands: "strands", drifts: "drifts" });
  for (const { material } of children.slice(0, 2)) {
    assert.notEqual(material.fragmentShader, SURFACE_FRAGMENT);
    assert.equal(material.uniforms.uSnowThick, uniforms.uSnowThick, "one number for all panes");
  }
  assert.equal(children[2].material.fragmentShader, SURFACE_FRAGMENT, "nothing else changes");
  // The flakes start again without a jump: whole cells, and billows as well.
  for (const { cell, pace } of FLAKE_LAYERS) {
    const cells = (DRIFT_REPEAT * pace) / cell[0];
    assert.ok(Math.abs(cells - Math.round(cells)) < 0.0001, `${cells} cells of flakes`);
  }
  const billows = [...children[0].material.fragmentShader.matchAll(/uGlassDrift \* ([\d.]+)\) \/ ([\d.]+)\)\)\.a/g)];
  assert.equal(billows.length, 3);
  for (const [, pace, metres] of billows) {
    assert.ok(Number.isInteger((DRIFT_REPEAT * Number(pace)) / Number(metres)), `${metres} metres`);
  }
}

// The wind grows with the storm, and walls make it softer and duller.
export function testWindIsHeard() {
  const calm = { wetness: 0, storminess: 0, wind: { strength: 0.2, angle: 0, gust: 0 } };
  const storm = { wetness: 1, storminess: 1, wind: { strength: 0.8, angle: 0, gust: 0 } };
  const gust = { wetness: 1, storminess: 1, wind: { strength: 1, angle: 0, gust: 1 } };
  const loudness = [hearWind(calm, 1), hearWind(storm, 1), hearWind(gust, 1)].map(({ rush }) => { return rush.level; });
  assert.ok(loudness[0] < 0.2 && loudness[0] > 0, "a light wind on a calm night");
  assert.ok(loudness[1] > loudness[0] * 3 && loudness[2] > loudness[1] * 1.2, String(loudness));
  let before = hearWind(gust, 1);
  for (const openAir of [0.5, 0.3, 0.12, 0]) {
    const heard = hearWind(gust, openAir);
    for (const [name, loop] of Object.entries(heard)) {
      assert.ok(loop.level >= 0 && loop.level <= 1, name);
      assert.ok(loop.level < before[name].level, `${name} is softer further in`);
      assert.ok(loop.cutoff < before[name].cutoff, `${name} is duller further in`);
    }
    before = heard;
  }
  assert.equal(before.rush.level + before.rumble.level + before.howl.level, 0);
  assert.equal(createWindSounds(() => { return null; }).getStatus().nodes, 0);
}

// The loops of the wind: made to the end, even in loudness and never too loud.
export function testWindLoops() {
  for (const make of [makeRush, makeHowl]) {
    const steps = make(4000);
    let step = steps.next();
    while (!step.done) {
      step = steps.next();
    }
    let power = 0;
    let most = 0;
    for (const sample of step.value) {
      power += sample * sample;
      most = Math.max(most, Math.abs(sample));
    }
    assert.ok(Math.abs(Math.sqrt(power / step.value.length) - 0.1) < 0.001);
    assert.ok(most < 1, `${make.name}: ${most}`);
  }
}

// Fishing's own ponds keep the pace they had.
export function testPondPaceStays() {
  const weather = createWeather({ pondId: "edz", clock: stoppedClock(NOON) });
  assert.notEqual(weather.getPlan().timing.cloudsGatherMilliseconds, ROOM_TIMING.cloudsGatherMilliseconds);
}
