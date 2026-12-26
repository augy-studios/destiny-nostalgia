// How the orb flies: smooth, the same on every screen, never through the
// ground or the water from above, and free everywhere else.
import assert from "node:assert/strict";
import { randomSource } from "../../main-site/js/engine/seed.js";
import { createFlight } from "../../main-site/js/explore/flight.js";
import { CRUISE_SPEED, EYE_ABOVE_MIDDLE, FAST_SCALE, HOVER_HEIGHT, PITCH_MOST, SPEED_STEPS, topSpeedAt } from "../../main-site/js/explore/limits.js";
import { mapById } from "../../main-site/js/explore/places.js";

const map = mapById("nessus");
const START = { at: [0, 1.7, -1], yaw: 0, pitch: 0 };
const FRAME = 1 / 60;

// Flat land, water or nothing everywhere.
function groundOf(kind, height) {
  return function groundAt() {
    return { height, kind };
  };
}

// A flight at `start`, over `groundAt`.
function flightOver(groundAt, start = START) {
  return createFlight({ start, map, groundAt });
}

// Steps for `seconds`, calling `watch` after each frame.
function run(flight, seconds, watch = () => {}, frame = FRAME, isReduced = false) {
  for (let time = 0; time < seconds - frame / 2; time += frame) {
    flight.step(frame, isReduced);
    watch(time + frame);
  }
}

// A seeded random function giving numbers from 0 up to 1.
function seeded(seedNumber) {
  const source = randomSource(seedNumber);
  return function nextNumber() {
    return source() / 4294967296;
  };
}

// The feel, in numbers: at once under way, soft at both ends, no drift left.
export function testFeel() {
  const flight = flightOver(groundOf("none", 0));
  flight.input.ahead = 1;
  flight.step(FRAME, false);
  assert.ok(flight.speed > 0.2 && flight.speed < 0.6, "the first frame moves, gently: " + flight.speed);
  let before = flight.speed;
  let sharpest = 0;
  let halfwayAt = Infinity;
  let nearlyAt = Infinity;
  run(flight, 1.5, (time) => {
    sharpest = Math.max(sharpest, Math.abs(flight.speed - before) / FRAME);
    before = flight.speed;
    if (flight.speed > CRUISE_SPEED * 0.5) {
      halfwayAt = Math.min(halfwayAt, time);
    }
    if (flight.speed > CRUISE_SPEED * 0.9) {
      nearlyAt = Math.min(nearlyAt, time);
    }
  });
  assert.ok(halfwayAt < 0.18, "never sluggish: half speed after " + halfwayAt);
  assert.ok(nearlyAt > 0.35 && nearlyAt < 0.6, "a little weightless: nearly full speed after " + nearlyAt);
  assert.ok(sharpest < 25, "no jerk: " + sharpest);
  assert.ok(Math.abs(flight.speed - CRUISE_SPEED) < 0.02);
  const stopFrom = flight.place.z;
  flight.input.ahead = 0;
  run(flight, 1);
  const glideOn = stopFrom - flight.place.z;
  assert.ok(glideOn > 0.9 && glideOn < 1.3, "glides on about a metre: " + glideOn);
  assert.ok(flight.speed < 0.06, "has stopped within a second: " + flight.speed);
  run(flight, 1);
  assert.equal(flight.speed, 0);
  assert.equal(flight.isMoving, false);
}

// Slow and fast screens fly the same way.
export function testFrameRates() {
  const ends = [];
  for (const frame of [1 / 144, 1 / 60, 1 / 30, 1 / 12]) {
    const flight = flightOver(groundOf("none", 0));
    flight.input.ahead = 1;
    flight.input.rise = 0.5;
    run(flight, 1, undefined, frame);
    flight.input.ahead = 0;
    flight.input.rise = 0;
    run(flight, 1, undefined, frame);
    ends.push({ ...flight.place });
  }
  for (const end of ends) {
    assert.ok(Math.hypot(end.x - ends[0].x, end.y - ends[0].y, end.z - ends[0].z) < 0.02, JSON.stringify(ends));
  }
}

// Directions: W along the look, D to the right, Space straight up.
export function testDirections() {
  const cases = [
    { yaw: 0, pitch: 0, input: { ahead: 1 }, wanted: [0, 0, -1] },
    { yaw: Math.PI / 2, pitch: 0, input: { ahead: 1 }, wanted: [-1, 0, 0] },
    { yaw: 0, pitch: 0, input: { side: 1 }, wanted: [1, 0, 0] },
    { yaw: Math.PI / 2, pitch: 0, input: { side: 1 }, wanted: [0, 0, -1] },
    { yaw: 0, pitch: Math.PI / 4, input: { ahead: 1 }, wanted: [0, Math.SQRT1_2, -Math.SQRT1_2] },
    { yaw: 1, pitch: -1.2, input: { rise: 1 }, wanted: [0, 1, 0] },
    { yaw: 0, pitch: 0, input: { ahead: 1, side: 1 }, wanted: [Math.SQRT1_2, 0, -Math.SQRT1_2] },
  ];
  for (const { yaw, pitch, input, wanted } of cases) {
    const flight = flightOver(groundOf("none", 0), { at: [0, 20, -30], yaw, pitch });
    Object.assign(flight.input, input);
    run(flight, 2);
    assert.ok(Math.abs(flight.speed - CRUISE_SPEED) < 0.01, "one speed in every direction");
    const from = { ...flight.place };
    run(flight, 1);
    const way = [flight.place.x - from.x, flight.place.y - from.y, flight.place.z - from.z];
    for (let axis = 0; axis < 3; axis += 1) {
      assert.ok(Math.abs(way[axis] / CRUISE_SPEED - wanted[axis]) < 0.01, JSON.stringify({ input, way, wanted }));
    }
  }
}

// Speed steps, the faster key and flying faster far away.
export function testSpeeds() {
  for (const [index, share] of SPEED_STEPS.entries()) {
    const flight = flightOver(groundOf("none", 0));
    flight.speedStep = index;
    flight.input.ahead = 1;
    flight.input.isFast = true;
    run(flight, 1.5);
    assert.ok(Math.abs(flight.speed - CRUISE_SPEED * share * FAST_SCALE) < 0.2, "speed step " + index);
  }
  const flight = flightOver(groundOf("none", 0), { at: [0, 8, 480], yaw: 0, pitch: 0 });
  flight.input.ahead = -1;
  run(flight, 2);
  assert.ok(flight.speed > CRUISE_SPEED * 10 && flight.speed < topSpeedAt(flight.gap));
  assert.ok(topSpeedAt(1000000) <= CRUISE_SPEED * 3 * 2.5 * 60);
}

// The view: every radian arrives, quickly and softly, and stops short of
// straight up and down.
export function testLook() {
  const flight = flightOver(groundOf("none", 0));
  flight.input.turn += 1;
  flight.input.tilt += 0.3;
  flight.step(FRAME, false);
  assert.equal(flight.input.turn, 0);
  assert.ok(flight.eye.yaw > 0.3 && flight.eye.yaw < 0.6);
  run(flight, 0.4);
  assert.ok(Math.abs(flight.eye.yaw - 1) < 0.0001);
  assert.ok(Math.abs(flight.eye.pitch - 0.3) < 0.0001);
  flight.input.tilt = 50;
  run(flight, 1);
  assert.ok(Math.abs(flight.eye.pitch - PITCH_MOST) < 0.000001);
  flight.input.tilt = -0.1;
  run(flight, 0.4);
  assert.ok(flight.eye.pitch < PITCH_MOST - 0.09, "leaves the limit at once");
}

// 10,000 random steps at top speed over rolling land and swell: never under
// the ground, never under the water.
export function testNeverSinks() {
  const random = seeded(7);
  let clock = 0;
  // Gentle hills that meet a lake, with waves on it.
  function groundAt(x, z) {
    const land = Math.sin(x / 9) * 1.6 + Math.sin(z / 13) * 1.3;
    const water = -0.2 + Math.sin(x * 0.7 + clock * 1.5) * 0.12;
    if (land > water) {
      return { height: land, kind: "land" };
    }
    return { height: water, kind: "water", still: -0.2 };
  }
  const flight = flightOver(groundAt, { at: [0, 5, -30], yaw: 0, pitch: 0 });
  let landings = 0;
  // Coming out of the water the orb is lifted from its surface to its height
  // over land, which takes a moment. It is never under either meanwhile.
  let onLandSeconds = 0;
  for (let count = 0; count < 10000; count += 1) {
    if (count % 25 === 0) {
      flight.input.ahead = random() * 2 - 1;
      flight.input.side = random() * 2 - 1;
      flight.input.rise = random() * 1.6 - 1;
      flight.input.isFast = random() < 0.7;
      flight.speedStep = Math.floor(random() * SPEED_STEPS.length);
      if (Math.hypot(flight.place.x, flight.place.z + 30) > 90) {
        flight.goTo({ at: [0, 5, -30], yaw: 0, pitch: 0 }, true);
      }
    }
    flight.input.turn += (random() - 0.5) * 0.2;
    flight.input.tilt += (random() - 0.5) * 0.2;
    const seconds = 0.008 + random() * 0.192;
    clock += seconds;
    flight.step(seconds, false);
    const ground = groundAt(flight.place.x, flight.place.z);
    let least = ground.height;
    if (ground.kind === "land") {
      onLandSeconds += Math.min(seconds, 0.1);
    } else {
      onLandSeconds = 0;
    }
    if (onLandSeconds > 0.5) {
      least += 0.55;
    }
    assert.ok(flight.place.y >= least - 0.03, `step ${count}: ${flight.place.y} over ${ground.kind} ${ground.height}`);
    if (flight.place.y < least + 0.1) {
      landings += 1;
    }
  }
  assert.ok(landings > 1000, "it was down on the ground often: " + landings);
}

// The fastest dive lands softly on the floor, at every frame length.
export function testDives() {
  for (const frame of [0.008, 0.016, 0.05, 0.2]) {
    for (const [kind, floor] of [["land", HOVER_HEIGHT], ["water", 0]]) {
      const flight = flightOver(groundOf(kind, 0), { at: [0, 60, -30], yaw: 0, pitch: -1.5 });
      flight.speedStep = SPEED_STEPS.length - 1;
      flight.input.ahead = 1;
      flight.input.rise = -1;
      flight.input.isFast = true;
      run(flight, 6, () => {
        assert.ok(flight.place.y >= floor - 0.000001, `${kind}: ${flight.place.y}`);
      }, frame);
      assert.ok(flight.place.y < floor + 0.02);
      assert.equal(flight.isInWater, kind === "water");
    }
  }
}

// From under the map one can come up through it, and lower down fly about
// freely; only just inside the ground the orb is lifted out.
export function testFromBelow() {
  for (const kind of ["land", "water"]) {
    const flight = flightOver(groundOf(kind, 0), { at: [0, -30, -30], yaw: 0, pitch: 0 });
    run(flight, 1);
    assert.equal(flight.place.y, -30, "nothing pulls or pushes down there");
    flight.input.rise = 1;
    let slowest = Infinity;
    run(flight, 10, (time) => {
      if (time > 1) {
        slowest = Math.min(slowest, flight.speed);
      }
    });
    assert.ok(flight.place.y > 15, "came up through the ground: " + flight.place.y);
    assert.ok(slowest > CRUISE_SPEED * 0.9, "nothing stopped it on the way");
  }
  const flight = flightOver(groundOf("land", 0), { at: [0, -1, -30], yaw: 0, pitch: 0 });
  run(flight, 0.35);
  assert.ok(flight.place.y > HOVER_HEIGHT - 0.1 && flight.place.y <= HOVER_HEIGHT, "lifted out in about 0.3 s: " + flight.place.y);
}

// A step up is climbed smoothly, a step down floats on.
export function testSteps() {
  function groundAt(x, z) {
    if (z < -10) {
      return { height: 1.2, kind: "land" };
    }
    return { height: 0, kind: "land" };
  }
  const flight = flightOver(groundAt, { at: [0, HOVER_HEIGHT, -5], yaw: 0, pitch: 0 });
  flight.input.ahead = 1;
  let before = flight.eye.y;
  let tallest = 0;
  run(flight, 3, () => {
    tallest = Math.max(tallest, Math.abs(flight.eye.y - before));
    before = flight.eye.y;
  });
  assert.ok(Math.abs(flight.place.y - 1.2 - HOVER_HEIGHT) < 0.01);
  assert.ok(tallest < 0.25, "no jump of the picture: " + tallest);
  flight.input.ahead = -1;
  run(flight, 3);
  assert.ok(Math.abs(flight.place.y - 1.2 - HOVER_HEIGHT) < 0.01, "nothing pulls it down over land");
}

// On the water: half in, riding the swell, and off again at once.
export function testSwell() {
  let clock = 0;
  function groundAt() {
    return { height: Math.sin(clock * 2) * 0.3 - 0.2, kind: "water", still: -0.2 };
  }
  const flight = flightOver(groundAt, { at: [0, 0.05, -20], yaw: 0, pitch: 0 });
  run(flight, 6, () => {
    clock += FRAME;
  });
  run(flight, 4, () => {
    assert.ok(Math.abs(flight.place.y - groundAt().height) < 0.02, "rides the swell");
    assert.equal(flight.isInWater, true);
    assert.equal(flight.isMoving, false, "the swell counts as still");
    assert.ok(flight.eye.y > groundAt().height + EYE_ABOVE_MIDDLE - 0.05, "the eye stays over the water");
    clock += FRAME;
  });
  flight.input.rise = 1;
  run(flight, 1, () => {
    clock += FRAME;
  });
  assert.ok(flight.place.y > 2, "comes off the water easily: " + flight.place.y);
  assert.equal(flight.isInWater, false);
}

// With reduced motion nothing bobs, over land, in the air or on the water.
export function testReducedMotion() {
  let clock = 0;
  const grounds = [groundOf("land", 0), groundOf("none", 0), () => { return { height: Math.sin(clock) * 0.2 - 0.2, kind: "water", still: -0.2 }; }];
  for (const [index, groundAt] of grounds.entries()) {
    const flight = flightOver(groundAt, { at: [0, [0.6, 5, -0.2][index], -20], yaw: 0, pitch: 0 });
    run(flight, 1, undefined, FRAME, true);
    const { y } = flight.eye;
    run(flight, 5, () => {
      clock += FRAME;
      assert.ok(Math.abs(flight.eye.y - y) < 0.000001);
    }, FRAME, true);
    flight.input.ahead = 1;
    run(flight, 0.2, undefined, FRAME, true);
    assert.ok(flight.speed > CRUISE_SPEED * 0.95, "starts at once");
  }
}

// 100 km out and back to the start, to the centimetre; and nothing on the way
// ever says no.
export function testFarAndBack() {
  const flight = flightOver(groundOf("none", 0));
  flight.input.ahead = -1;
  flight.input.isFast = true;
  flight.speedStep = SPEED_STEPS.length - 1;
  run(flight, 80, undefined, 0.05);
  assert.ok(flight.place.z > 100000, "got " + flight.place.z);
  assert.ok(flight.gap > 99000);
  flight.input.ahead = 0;
  flight.goTo(START, false);
  assert.equal(flight.isGliding(), true, "a glide says so, so that no door opens on the way");
  let seconds = 0;
  while (flight.isMoving && seconds < 10) {
    flight.step(FRAME, false);
    seconds += FRAME;
  }
  assert.equal(flight.isGliding(), false);
  assert.ok(seconds <= 3.1, "back in three seconds: " + seconds);
  assert.ok(Math.hypot(flight.place.x, flight.place.y - 1.7, flight.place.z + 1) < 0.01);
  assert.equal(flight.gap, 0);
}

// Gliding to a spot: the short way round, smooth, and your own hand takes over.
export function testGlide() {
  const flight = flightOver(groundOf("none", 0), { at: [0, 5, 0], yaw: 3, pitch: 0 });
  flight.goTo({ at: [10, 5, -10], yaw: -3, pitch: 0.2 }, false);
  let farthest = 0;
  let steepest = 0;
  let before = 0;
  run(flight, 3.1, () => {
    farthest = Math.max(farthest, Math.abs(flight.eye.yaw - 3));
    steepest = Math.max(steepest, Math.abs(flight.speed - before) / FRAME);
    before = flight.speed;
  });
  assert.ok(farthest < 0.3, "turned the short way");
  assert.ok(steepest < 120, "no jerk in the glide: " + steepest);
  assert.ok(Math.hypot(flight.place.x - 10, flight.place.z + 10) < 0.000001);
  flight.goTo(START, false);
  run(flight, 0.4);
  flight.input.side = 1;
  const { x } = flight.place;
  flight.step(FRAME, false);
  assert.ok(Math.abs(flight.place.x - x) < 0.5, "no jump when you take over");
  flight.input.side = 0;
  run(flight, 3);
  assert.ok(Math.hypot(flight.place.x, flight.place.z + 1) > 1, "the glide was given up");
}

// Nonsense from outside never gets into the place.
export function testNonsense() {
  const flight = flightOver(() => { return { height: NaN, kind: "land" }; });
  Object.assign(flight.input, { ahead: NaN, side: Infinity, rise: "up", turn: NaN, tilt: undefined });
  for (const seconds of [NaN, -1, 0, Infinity, 0.016]) {
    flight.step(seconds, false);
  }
  for (const value of [...Object.values(flight.place), ...Object.values(flight.eye), flight.speed]) {
    assert.ok(Number.isFinite(value));
  }
}

// A key let go of a moment before R still counts for the frame after it: the
// view must turn all the same.
export function testGoToAfterLook() {
  const flight = flightOver(groundOf("none", 0));
  flight.input.turn += 1;
  run(flight, 1);
  flight.input.turn += 0.02;
  flight.input.tilt += 0.02;
  flight.goTo({ at: [0, 30, 0], yaw: 0, pitch: 0.1 }, false);
  run(flight, 6);
  assert.ok(Math.abs(flight.eye.yaw) < 0.001 && Math.abs(flight.eye.pitch - 0.1) < 0.001, JSON.stringify(flight.eye));
}
