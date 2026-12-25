// controls.mjs: tests of the speeds a player can choose, of racing with the
// thumb stick (js/explore/controls.js), and of how the fastest orb looks to the
// others. Run by scripts/test-explore.mjs.

import assert from "node:assert/strict";
import { isStickRacing, knobDistance, nextSpeedStep, readStick } from "../../main-site/js/explore/controls.js";
import { isJump } from "../../main-site/js/explore/explore-wire.js";
import { createFlight } from "../../main-site/js/explore/flight.js";
import { createFollower } from "../../main-site/js/explore/follow.js";
import { FAST_SCALE, FIRST_SPEED_STEP, SPEED_STEPS, topSpeedAt } from "../../main-site/js/explore/limits.js";
import { mapById } from "../../main-site/js/explore/places.js";

const FRAME = 1 / 60;
const map = mapById("nessus");

// The button: 1x, 2x, 3x and round again, also from the slow speed of the wheel.
export function testSpeedButton() {
  const seen = [];
  let step = FIRST_SPEED_STEP;
  for (let count = 0; count < 4; count += 1) {
    seen.push(SPEED_STEPS[step]);
    step = nextSpeedStep(step);
  }
  assert.deepEqual(seen, [1, 2, 3, 1]);
  assert.equal(SPEED_STEPS[nextSpeedStep(0)], 1);
}

// The stick: full speed at the ring, racing only well past it, and a thumb that
// trembles on the edge switches once.
export function testStickRacing() {
  assert.equal(readStick(0, -56).ahead, 1);
  assert.equal(readStick(0, -500).ahead, 1);
  assert.equal(isStickRacing(70, false), false);
  assert.equal(isStickRacing(80, false), true);
  let isRacing = false;
  let changes = 0;
  for (let count = 0; count < 200; count += 1) {
    const next = isStickRacing(80 + Math.sin(count) * 9, isRacing);
    if (next !== isRacing) {
      changes += 1;
    }
    isRacing = next;
  }
  assert.equal(changes, 1);
  assert.equal(isStickRacing(60, true), false);
  // The knob never jumps, and stays on the ring however far the thumb goes.
  for (let length = 0; length < 300; length += 1) {
    const move = knobDistance(length + 1) - knobDistance(length);
    assert.ok(move >= 0 && move < 1, "knob at " + length);
  }
  assert.equal(knobDistance(300), 48);
}

// An orb at top speed, near the map and far from it, told to the others both
// ways: never taken for a jump, and drawn as an even flight.
export function testTopSpeedSeen() {
  for (const [start, isParty] of [[[0, 8, 0], false], [[0, 8, 0], true], [[0, 8, 900], false]]) {
    const flight = createFlight({ start: { at: start, yaw: 0, pitch: 0 }, map, groundAt: () => { return { height: 0, kind: "none" }; } });
    flight.speedStep = SPEED_STEPS.length - 1;
    flight.input.isFast = true;
    flight.input.ahead = -1;
    const follower = createFollower();
    let gapSeconds = 1;
    if (isParty) {
      gapSeconds = 0.2;
    }
    let points = [];
    let sentAt = 0;
    let previous = null;
    let before = null;
    let longest = 0;
    for (let frame = 1; frame <= 60 * 8; frame += 1) {
      flight.step(FRAME, false);
      const now = frame * FRAME * 1000;
      assert.ok(flight.speed <= topSpeedAt(flight.gap) * 1.01);
      if (isParty === false && frame % 12 === 0) {
        points.push({ milliseconds: Math.round(now - sentAt), ...flight.place });
      }
      if (now - sentAt >= gapSeconds * 1000 - 1) {
        if (isParty) {
          points = [{ milliseconds: 0, ...flight.place }];
        }
        const first = points[0].milliseconds;
        points = points.map((point) => { return { ...point, milliseconds: point.milliseconds - first }; });
        for (const point of points) {
          if (previous !== null) {
            assert.equal(isJump(map, previous, point, 0.2), false, "top speed is not a jump");
          }
          previous = point;
        }
        follower.take("somebody", { points, area: 0, isMoving: true, isParty, gapSeconds, isJump: false }, now);
        // The next path begins where this one ended, as path-teller.js does it.
        points = [{ ...previous, milliseconds: 0 }];
        sentAt = now;
      }
      const spot = follower.at("somebody", now);
      if (spot !== null && before !== null && now > 3500) {
        assert.equal(spot.share, 1, "it never fades");
        longest = Math.max(longest, Math.hypot(spot.x - before.x, spot.z - before.z) / FRAME / topSpeedAt(flight.gap));
      }
      if (spot !== null) {
        before = { x: spot.x, z: spot.z };
      }
    }
    assert.ok(longest > 0.5 && longest < 1.4, "an even flight: " + longest);
  }
  assert.equal(topSpeedAt(0), 5 * 3 * FAST_SCALE);
}
