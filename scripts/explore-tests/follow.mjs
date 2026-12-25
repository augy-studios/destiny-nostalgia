// follow.mjs: tests of js/explore/follow.js (smooth movement of the others)
// and js/explore/colours.js. Run by scripts/test-explore.mjs.

import assert from "node:assert/strict";
import { createFollower } from "../../main-site/js/explore/follow.js";
import { COLOURS, DEFAULT_COLOUR, readColour } from "../../main-site/js/explore/colours.js";

const FRAME = 1000 / 60;

/** Where the pretend sender is after some seconds: a wide curve, about 5 m/s. */
function truePlace(seconds) {
  return { x: 20 * Math.sin(seconds * 0.25), y: 1.7 + Math.sin(seconds * 0.6) * 0.5, z: -20 * Math.cos(seconds * 0.25) };
}

/** One path message of the pretend sender, between two times in seconds. */
function pathMessage(from, to, isMoving, extra = {}) {
  const points = [];
  for (let index = 0; index < 6; index += 1) {
    const seconds = from + ((to - from) * index) / 5;
    points.push({ milliseconds: (seconds - from) * 1000, ...truePlace(seconds) });
  }
  return { points, area: 0, isMoving, isParty: false, gapSeconds: 1, isJump: false, ...extra };
}

/** Plays [arrival in ms, message] rows and gives every frame's picture. */
function playBack(id, rows, until) {
  const follower = createFollower();
  const frames = [];
  let next = 0;
  for (let now = 0; now < until; now += FRAME) {
    while (next < rows.length && rows[next][0] <= now) {
      follower.take(id, rows[next][1], now);
      next += 1;
    }
    const spot = follower.at(id, now);
    if (spot) {
      frames.push({ now, ...spot });
    }
  }
  return frames;
}

/** The longest way between two frames in which the orb could be seen. */
function longestStep(frames) {
  let longest = 0;
  for (let index = 1; index < frames.length; index += 1) {
    const before = frames[index - 1];
    const after = frames[index];
    if (before.share > 0 && after.share > 0) {
      longest = Math.max(longest, Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z));
    }
  }
  return longest;
}

/** Tests following: steady, lost, bunched, stopped, jumped and party. */
export function testFollow() {
  const steady = [];
  for (let second = 0; second < 12; second += 1) {
    // Up to 150 ms late, a different amount each time.
    steady.push([(second + 1) * 1000 + ((second * 67) % 150), pathMessage(second, second + 1, second < 11)]);
  }
  const smooth = playBack("aaaaaaaaaaaa", steady, 16000);
  assert.ok(longestStep(smooth) < 0.15, "a steady line gives small steps: " + longestStep(smooth));
  const end = smooth[smooth.length - 1];
  const wanted = truePlace(12);
  assert.ok(Math.hypot(end.x - wanted.x, end.y - wanted.y, end.z - wanted.z) < 0.02, "it ends where the sender stopped");
  assert.equal(end.isMoving, false, "stopping stops");
  assert.equal(end.speed, 0);
  for (const frame of smooth) {
    if (frame.now > 3000 && frame.now < 11500) {
      assert.ok(frame.speed > 2 && frame.speed < 9, "an even speed on the way: " + frame.speed + " at " + frame.now);
    }
  }

  const lost = steady.filter((row, index) => { return index !== 5; });
  assert.ok(longestStep(playBack("aaaaaaaaaaaa", lost, 16000)) < 1, "a lost message leaves no jump over 1 m");

  const bunched = steady.map(([arrival, message], index) => {
    if (index >= 4 && index <= 6) {
      return [7100, message];
    }
    return [arrival, message];
  });
  const burst = playBack("aaaaaaaaaaaa", bunched, 18000);
  assert.ok(longestStep(burst) < 1, "a burst makes no jump");
  assert.ok(Math.hypot(burst[burst.length - 1].x - wanted.x, burst[burst.length - 1].z - wanted.z) < 0.02, "a burst ends in the right place");
  let turned = -1;
  for (const frame of burst) {
    const angle = Math.atan2(frame.x, -frame.z);
    if (Math.abs(angle) < 3) {
      assert.ok(angle >= turned - 0.03, "a burst is played in order");
      turned = Math.max(turned, angle);
    }
  }

  const silent = playBack("aaaaaaaaaaaa", steady.slice(0, 4), 12000);
  assert.equal(silent[silent.length - 1].isMoving, false, "silence ends in standing still");
  const last = truePlace(4);
  assert.ok(Math.hypot(silent[silent.length - 1].x - last.x, silent[silent.length - 1].z - last.z) < 4, "it glides on only a little");

  const far = { points: [{ milliseconds: 0, x: 500, y: 2, z: 0 }], area: 0, isMoving: false, isParty: false, gapSeconds: 1, isJump: true };
  const jumped = playBack("aaaaaaaaaaaa", [[0, pathMessage(0, 1, false)], [4000, far]], 7000);
  assert.ok(longestStep(jumped) < 0.5, "a jump is never seen as a dash");
  assert.ok(jumped.some((frame) => { return frame.now > 4000 && frame.share < 0.05; }), "it fades out for a jump");
  assert.equal(jumped[jumped.length - 1].x, 500);
  assert.equal(jumped[jumped.length - 1].share, 1);

  const party = [];
  for (let step = 0; step < 50; step += 1) {
    const place = truePlace(step * 0.2);
    party.push([step * 200 + ((step * 37) % 60), { points: [{ milliseconds: 0, ...place }], area: 0, isMoving: step < 49, isParty: true, gapSeconds: 0.2, isJump: false }]);
  }
  const friend = playBack("party:1", party, 12000);
  assert.ok(longestStep(friend) < 0.2, "a party member moves smoothly: " + longestStep(friend));
  assert.equal(friend[friend.length - 1].isMoving, false);

  const follower = createFollower();
  assert.equal(follower.at("nobody", 5), null);
  follower.take("aaaaaaaaaaaa", far, 0);
  follower.forget("aaaaaaaaaaaa");
  assert.equal(follower.at("aaaaaaaaaaaa", 5), null, "forgotten people are gone");
}

/** Tests the seven colours. */
export function testColours() {
  assert.equal(COLOURS.length, 7);
  assert.equal(COLOURS[DEFAULT_COLOUR].id, "light");
  for (const colour of COLOURS) {
    assert.match(colour.hex, /^#[0-9a-f]{6}$/);
  }
  for (const value of [-1, 7, 1.5, "2", null, undefined, NaN]) {
    assert.equal(readColour(value), DEFAULT_COLOUR);
  }
  assert.equal(readColour(0), 0);
}
