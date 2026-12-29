// How the view moves in Reestablish Power's town: along the whole way to the place you picked, in one
// even movement. It looks where the way goes and stays nearly level, however steep the way is, and turns
// to what's worth seeing only at the end. Two springs keep every start, turn and stop soft, because a
// view that jerks up and down makes people feel sick. It knows no three.js, so that tests can follow it.

import { nextSpot, travelTime } from "../games/reestablish-power-map.js";
import { VIA, VIEWS } from "./reestablish-power-scene-cameras.js";
import { distance, smoothLine } from "./reestablish-power-scene-shapes.js";

// How long each movement takes to settle, in seconds.
const WALK_SECONDS = 0.15;
// Going up to a roof or down from one is softer than the way along the ground.
const CLIMB_SECONDS = 0.2;
const STAND_SECONDS = 0.3;
const TURN_SECONDS = 0.27;
const TILT_SECONDS = 0.45;
// The fastest the view turns and tilts, in radians a second.
const MOST_TURN = 3.6;
const MOST_TILT_SPEED = 0.8;
// How far ahead on the way it looks, in time, and how much of a slope it follows, up or down.
const LOOK_AHEAD_MILLISECONDS = 450;
const SLOPE_SHARE = 0.2;
const MOST_SLOPE = 0.1;
// How long before you arrive it starts to turn to what's there, in milliseconds.
const ARRIVE_MILLISECONDS = 600;
// How long setting off takes, in milliseconds.
const SET_OFF_MILLISECONDS = 400;
// Further away than this it's there at once, as after a while in another tab.
const JUMP_METRES = 30;
const LINE_STEP = 0.6;
// How much of the detour to where you would stand is left out in places the way only goes through.
const PASS_SHARE = 0.8;

export function smooth(share) {
  const kept = Math.min(1, Math.max(0, share));
  return kept * kept * (3 - 2 * kept);
}

// The way round from one angle to another, the short way.
function turnBetween(from, to) {
  const turn = to - from;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

// The angles somebody at `from` looks at `to` with: { yaw, pitch }.
export function anglesOf(from, to) {
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  return { yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

// One step of a spring without bouncing: [value, speed] after `delta` seconds on the way to `goal`.
function springStep(value, speed, goal, seconds, delta, most) {
  const strength = 2 / seconds;
  const passed = strength * delta;
  const kept = 1 / (1 + passed + 0.48 * passed * passed + 0.235 * passed * passed * passed);
  const reach = most * seconds;
  const gap = Math.min(reach, Math.max(-reach, value - goal));
  const near = value - gap;
  const pull = (speed + strength * gap) * delta;
  return [near + (gap + pull) * kept, (speed - strength * pull) * kept];
}

// What the view passes between two places next to each other: doorways, corners, the edges of roofs.
function passedBetween(from, to) {
  const passed = VIA[`${Math.min(from, to)}-${Math.max(from, to)}`];
  if (passed === undefined) {
    return [];
  }
  if (from > to) {
    return passed.slice().reverse();
  }
  return passed;
}

// Where the way goes through a place without a stop: nearly straight on from the door you came in by to
// the one you leave by, and not by way of the spot you'd stand on.
function passingPoint(before, spot, after) {
  const cameBy = [VIEWS[before].from, ...passedBetween(before, spot)].pop();
  const [leaveBy] = [...passedBetween(spot, after), VIEWS[after].from];
  return VIEWS[spot].from.map((value, axis) => {
    return value + ((cameBy[axis] + leaveBy[axis]) / 2 - value) * PASS_SHARE;
  });
}

// The line of one stretch: { points, far (how far along each point is, in metres) }. `before` and
// `after` are the places the way comes from and goes on to, or null.
const stretches = new Map();
function stretchLine(before, from, to, after) {
  const key = `${before} ${from} ${to} ${after}`;
  if (!stretches.has(key)) {
    let start = VIEWS[from].from;
    if (before !== null) {
      start = passingPoint(before, from, to);
    }
    let end = VIEWS[to].from;
    if (after !== null) {
      end = passingPoint(from, to, after);
    }
    const points = smoothLine([start, ...passedBetween(from, to), end], LINE_STEP);
    const far = [0];
    for (let index = 1; index < points.length; index += 1) {
      far.push(far[index - 1] + distance(points[index - 1], points[index]));
    }
    stretches.set(key, { points, far });
  }
  return stretches.get(key);
}

// The place a share of the way along a stretch.
function pointAt({ points, far }, share) {
  const metres = Math.min(1, Math.max(0, share)) * far[far.length - 1];
  let index = 1;
  while (index < far.length - 1 && far[index] < metres) {
    index += 1;
  }
  const long = Math.max(0.001, far[index] - far[index - 1]);
  const part = Math.min(1, Math.max(0, (metres - far[index - 1]) / long));
  return points[index - 1].map((value, axis) => {
    return value + (points[index][axis] - value) * part;
  });
}

// Where the way of a walk is at `time`, over as many stretches as it takes.
function placeAtTime(before, spot, walk, time) {
  let former = before;
  let from = spot;
  let to = walk.next;
  let start = walk.from;
  let end = walk.at;
  while (time > end && to !== walk.to) {
    former = from;
    from = to;
    to = nextSpot(from, walk.to);
    start = end;
    end = start + travelTime(from, to);
  }
  let after = null;
  if (to !== walk.to) {
    after = nextSpot(to, walk.to);
  }
  return pointAt(stretchLine(former, from, to, after), (time - start) / Math.max(1, end - start));
}

// Follows somebody's walk. at(spot, walk, now, goalView) says where their eye should be going, and
// which way it should look: { from, yaw, pitch, light }. `goalView` is what they look at once they're
// there: { from, to, light }.
export function createWay() {
  let before = null;
  let last = null;

  return {
    at(spot, walk, now, goalView) {
      if (last === null || last.from !== walk.from || last.spot !== spot) {
        before = null;
        // Straight on from the stretch before this one.
        if (last !== null && last.next === spot && last.at === walk.from) {
          before = last.spot;
        }
        last = { spot, next: walk.next, from: walk.from, at: walk.at };
      }
      // A little ahead of time, because the springs lag behind by as much. Not at once from a
      // standstill, or the first step would be a leap.
      let lead = 1;
      if (before === null) {
        lead = smooth((now - walk.from) / SET_OFF_MILLISECONDS);
      }
      const time = now + WALK_SECONDS * 1000 * lead;
      const from = placeAtTime(before, spot, walk, time);
      [, from[1]] = placeAtTime(before, spot, walk, now + CLIMB_SECONDS * 1000 * lead);
      const ahead = placeAtTime(before, spot, walk, time + LOOK_AHEAD_MILLISECONDS);
      let left = walk.at - now;
      if (walk.next !== walk.to) {
        left += travelTime(walk.next, walk.to);
      }
      const goalAngles = anglesOf(goalView.from, goalView.to);
      let angles = goalAngles;
      // On the last steps there's hardly any way left to look along.
      if (Math.hypot(ahead[0] - from[0], ahead[2] - from[2]) > 1.2) {
        angles = anglesOf(from, ahead);
        angles.pitch = Math.min(MOST_SLOPE, Math.max(-MOST_SLOPE, angles.pitch * SLOPE_SHARE));
      }
      const arrived = smooth(1 - left / ARRIVE_MILLISECONDS);
      const share = (now - walk.from) / Math.max(1, walk.at - walk.from);
      const light = VIEWS[spot].light + (VIEWS[walk.next].light - VIEWS[spot].light) * smooth((share - 0.35) / 0.4);
      return {
        from, light,
        yaw: angles.yaw + turnBetween(angles.yaw, goalAngles.yaw) * arrived,
        pitch: angles.pitch + (goalAngles.pitch - angles.pitch) * arrived,
      };
    },
  };
}

// The eye itself. `wanted` is { from, yaw, pitch, light, isWalk }.
export function createEye() {
  const eye = { from: null, yaw: 0, pitch: 0, light: 1, speed: [0, 0, 0], turnSpeed: 0, tiltSpeed: 0 };

  return {
    eye,
    // Whether it has to be there at once: at the start, or after a while away.
    isFar(wanted) {
      return eye.from === null || distance(eye.from, wanted.from) > JUMP_METRES;
    },
    jumpTo(wanted) {
      Object.assign(eye, { from: wanted.from.slice(), yaw: wanted.yaw, pitch: wanted.pitch, light: wanted.light, speed: [0, 0, 0], turnSpeed: 0, tiltSpeed: 0 });
    },
    // Takes over how somebody had looked round, so that the way back from there is soft too.
    takeOver(turn, tilt) {
      eye.yaw += turn;
      eye.pitch += tilt;
    },
    step(wanted, delta) {
      let seconds = STAND_SECONDS;
      let climbSeconds = STAND_SECONDS;
      if (wanted.isWalk) {
        seconds = WALK_SECONDS;
        climbSeconds = CLIMB_SECONDS;
      }
      const secondsOf = [seconds, climbSeconds, seconds];
      for (let axis = 0; axis < 3; axis += 1) {
        [eye.from[axis], eye.speed[axis]] = springStep(eye.from[axis], eye.speed[axis], wanted.from[axis], secondsOf[axis], delta, 40);
      }
      let turn = turnBetween(eye.yaw, wanted.yaw);
      // Halfway round it keeps turning the way it already does.
      if (Math.abs(turn) > 2.4 && Math.abs(eye.turnSpeed) > 0.1 && Math.sign(turn) !== Math.sign(eye.turnSpeed)) {
        turn += Math.sign(eye.turnSpeed) * Math.PI * 2;
      }
      [eye.yaw, eye.turnSpeed] = springStep(eye.yaw, eye.turnSpeed, eye.yaw + turn, TURN_SECONDS, delta, MOST_TURN);
      [eye.pitch, eye.tiltSpeed] = springStep(eye.pitch, eye.tiltSpeed, wanted.pitch, TILT_SECONDS, delta, MOST_TILT_SPEED);
      eye.light += (wanted.light - eye.light) * (1 - Math.exp(-delta * 3));
    },
  };
}
