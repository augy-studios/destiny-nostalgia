// follow.js: moves everybody else's orb smoothly between the few messages that
// arrive. A stranger sends a short path every one to 2.5 seconds, a party
// member a place five times a second. Each path is played a little late, so
// the next one is usually there before the last one ends.
//
// Every person has a "story": places with the time they belong to, one after
// the other without gaps, and a playhead that runs along it. It runs slightly
// faster when it is behind and slightly slower when it is early. Whatever a
// message changes under the playhead is not shown as a jump: the difference is
// kept as an offset that melts away.
//
// Pure: no Three.js and no page, so it is tested in Node.

import {
  CATCH_UP_SCALE, GLIDE_ON_MILLISECONDS, PARTY_DELAY_MILLISECONDS, STRANGER_DELAY_MILLISECONDS,
} from "./limits.js";

const SLOWEST_PLAY = 0.85;
// When messages stop, the orb glides on this long, slowing down.
const GLIDE_SECONDS = GLIDE_ON_MILLISECONDS / 1000;
// How fast an offset melts, and how fast an orb fades around a long jump.
const OFFSET_SECONDS = 0.35;
const FADE_SECONDS = 0.25;
// Further behind than this (a tab that slept) it is not played, but skipped.
const LONGEST_BACKLOG = 6;
const CLOSE_ENOUGH = 0.3;
// A single place without a path is flown to at this speed, metres a second.
const CATCHING_UP_SPEED = 12;

/** Keeps a number between two others. */
function clamp(value, lowest, highest) {
  return Math.min(highest, Math.max(lowest, value));
}

/** Distance between two places with x, y and z. */
function distanceBetween(first, second) {
  return Math.hypot(second.x - first.x, second.y - first.y, second.z - first.z);
}

/**
 * The speed at `knots[index]` along one axis, from its neighbours. At the end
 * of a story, or beside a cut, only one side is known.
 */
function slopeAt(knots, index, axis) {
  let before = index;
  let after = index;
  if (index > 0 && !knots[index].isCut) {
    before = index - 1;
  }
  if (index < knots.length - 1 && !knots[index + 1].isCut) {
    after = index + 1;
  }
  const seconds = knots[after].time - knots[before].time;
  if (seconds <= 0) {
    return 0;
  }
  return (knots[after][axis] - knots[before][axis]) / seconds;
}

/**
 * One axis of the curve between two knots (a Catmull-Rom curve that knows the
 * times), kept within the two ends so it never swings out through a wall.
 */
function curveAt(knots, index, share, axis) {
  const from = knots[index];
  const to = knots[index + 1];
  const seconds = to.time - from.time;
  const square = share * share;
  const cube = square * share;
  const value = (2 * cube - 3 * square + 1) * from[axis]
    + (cube - 2 * square + share) * seconds * slopeAt(knots, index, axis)
    + (3 * square - 2 * cube) * to[axis]
    + (cube - square) * seconds * slopeAt(knots, index + 1, axis);
  return clamp(value, Math.min(from[axis], to[axis]), Math.max(from[axis], to[axis]));
}

/**
 * Makes the follower: { take(id, message, now), at(id, now), forget(id) }.
 * `now` is in milliseconds, always from the same clock.
 */
export function createFollower() {
  const people = new Map();

  /** A person seen for the first time, standing at a place, still faded out. */
  function addPerson(id, message, now) {
    const place = message.points[0];
    const area = message.area;
    const person = {
      knots: [{ time: 0, x: place.x, y: place.y, z: place.z, area, isCut: false }],
      playhead: 0,
      rate: 1,
      holdUntil: 0,
      wantedEnd: 0,
      isStillGoing: false,
      drySeconds: 0,
      fadeTarget: 0,
      arrivedAt: now,
      seenAt: now,
      offset: { x: 0, y: 0, z: 0 },
      raw: { x: place.x, y: place.y, z: place.z },
      velocity: { x: 0, y: 0, z: 0 },
      shown: { x: place.x, y: place.y, z: place.z, area, speed: 0, isMoving: false, share: 0 },
    };
    people.set(id, person);
    return person;
  }

  /** Works out where the story puts somebody right now, without the offset. */
  function readStory(person) {
    const knots = person.knots;
    const last = knots[knots.length - 1];
    if (person.playhead >= last.time) {
      person.raw.x = last.x;
      person.raw.y = last.y;
      person.raw.z = last.z;
      if (person.isStillGoing && person.drySeconds > 0) {
        const dry = Math.min(person.drySeconds, GLIDE_SECONDS);
        const reach = dry - dry * dry / (2 * GLIDE_SECONDS);
        person.raw.x += person.velocity.x * reach;
        person.raw.y += person.velocity.y * reach;
        person.raw.z += person.velocity.z * reach;
      }
      return;
    }
    let index = 0;
    while (index < knots.length - 2 && knots[index + 1].time <= person.playhead) {
      index += 1;
    }
    const from = knots[index];
    const to = knots[index + 1];
    if (to.isCut) {
      person.raw.x = from.x;
      person.raw.y = from.y;
      person.raw.z = from.z;
      return;
    }
    const share = (person.playhead - from.time) / (to.time - from.time);
    person.raw.x = curveAt(knots, index, share, "x");
    person.raw.y = curveAt(knots, index, share, "y");
    person.raw.z = curveAt(knots, index, share, "z");
  }

  /** The speed at the very end of the story, for gliding on. */
  function keepEndVelocity(person) {
    const index = person.knots.length - 1;
    person.velocity.x = slopeAt(person.knots, index, "x");
    person.velocity.y = slopeAt(person.knots, index, "y");
    person.velocity.z = slopeAt(person.knots, index, "z");
  }

  /** Adds one place to the end of the story. */
  function addKnot(person, seconds, place, area, isCut) {
    const last = person.knots[person.knots.length - 1];
    person.knots.push({ time: last.time + Math.max(0.02, seconds), x: place.x, y: place.y, z: place.z, area, isCut });
  }

  /** Throws away what has been played, but for one knot the curve still needs. */
  function trimStory(person) {
    while (person.knots.length > 3 && person.knots[2].time < person.playhead) {
      person.knots.shift();
    }
  }

  /** How long the way to a message's first place takes, when it isn't where the story ends. */
  function bridgeSeconds(person, message, gap, pathSeconds, now) {
    const sinceLast = (now - person.arrivedAt) / 1000;
    if (message.isParty) {
      // Five places a second. Counting whole steps hides an uneven line.
      const steps = clamp(Math.round(sinceLast / message.gapSeconds), 1, 5);
      if (person.isStillGoing) {
        return steps * message.gapSeconds;
      }
      return message.gapSeconds;
    }
    if (message.points.length === 1) {
      return clamp(gap / CATCHING_UP_SPEED, 0.3, 2);
    }
    // A message was lost. Cross the hole in the time it took, in 2 s at most.
    return clamp(Math.max(sinceLast - pathSeconds, gap / CATCHING_UP_SPEED), 0.05, 2);
  }

  /** Adds the places of one message to the story and says when it should end. */
  function addPath(person, message, now) {
    const knots = person.knots;
    const points = message.points;
    const last = knots[knots.length - 1];
    const hasArrived = person.playhead >= last.time;
    const pathSeconds = (points[points.length - 1].milliseconds - points[0].milliseconds) / 1000;
    if (hasArrived) {
      // Somebody who stood still, or whose next path is late: begin here.
      person.playhead = last.time;
      person.drySeconds = 0;
    }
    const gap = distanceBetween(last, points[0]);
    const isCut = message.isJump || message.area !== last.area;
    if (isCut) {
      addKnot(person, 0.02, points[0], message.area, true);
    } else if (gap > CLOSE_ENOUGH || points.length === 1) {
      addKnot(person, bridgeSeconds(person, message, gap, pathSeconds, now), points[0], message.area, false);
    }
    for (let index = 1; index < points.length; index += 1) {
      const seconds = (points[index].milliseconds - points[index - 1].milliseconds) / 1000;
      addKnot(person, seconds, points[index], message.area, false);
    }
    let wait = PARTY_DELAY_MILLISECONDS;
    if (!message.isParty) {
      wait = STRANGER_DELAY_MILLISECONDS + pathSeconds * 1000;
      if (message.isMoving) {
        wait = STRANGER_DELAY_MILLISECONDS + Math.max(message.gapSeconds, pathSeconds) * 1000;
      }
    }
    person.wantedEnd = now + wait;
    const remaining = knots[knots.length - 1].time - person.playhead;
    const isWaiting = now < person.holdUntil;
    if (isWaiting || (hasArrived && !person.isStillGoing)) {
      // Setting off: wait a moment, so the next path is there in time.
      // Somebody whose path is only late goes on at once.
      person.holdUntil = Math.max(now, person.wantedEnd - remaining * 1000);
      person.rate = 1;
    }
    if (remaining > LONGEST_BACKLOG) {
      skipToEnd(person);
    }
  }

  /** Fades out and comes back at the end of the story. */
  function skipToEnd(person) {
    const last = person.knots[person.knots.length - 1];
    last.isCut = true;
    last.time = person.playhead + 0.02;
    person.knots = [{ ...person.knots[0], ...person.raw, time: person.playhead, isCut: false }, last];
  }

  /**
   * Takes one checked message from company.js: { points: [{ milliseconds, x, y,
   * z }, ...], area, isMoving, isParty, gapSeconds, isJump }. Party messages
   * have one point, strangers send a path.
   */
  function take(id, message, now) {
    let person = people.get(id);
    if (!person) {
      person = addPerson(id, message, now);
      if (message.points.length === 1) {
        person.isStillGoing = message.isMoving;
        return;
      }
    }
    // Whatever this changes at the playhead becomes offset, not a jump.
    const before = { x: person.raw.x, y: person.raw.y, z: person.raw.z };
    addPath(person, message, now);
    person.isStillGoing = message.isMoving;
    person.arrivedAt = now;
    keepEndVelocity(person);
    readStory(person);
    person.offset.x += before.x - person.raw.x;
    person.offset.y += before.y - person.raw.y;
    person.offset.z += before.z - person.raw.z;
    trimStory(person);
  }

  /** The cut the playhead would cross between two times, or -1. */
  function cutBetween(knots, from, to) {
    for (let index = 1; index < knots.length; index += 1) {
      if (knots[index].isCut && knots[index].time > from && knots[index - 1].time <= to) {
        return index;
      }
    }
    return -1;
  }

  /** Moves the playhead on by `delta` seconds of real time. */
  function play(person, delta, now) {
    const knots = person.knots;
    const last = knots[knots.length - 1];
    let seconds = delta;
    if (now < person.holdUntil) {
      return;
    }
    seconds = Math.min(seconds, (now - person.holdUntil) / 1000);
    const remaining = last.time - person.playhead;
    if (remaining <= 0) {
      if (person.isStillGoing) {
        person.drySeconds += seconds;
      }
      return;
    }
    const wanted = Math.max(0.05, (person.wantedEnd - now) / 1000);
    const rate = clamp(remaining / wanted, SLOWEST_PLAY, CATCH_UP_SCALE);
    person.rate += (rate - person.rate) * (1 - Math.exp(-seconds / 0.2));
    let playhead = person.playhead + seconds * person.rate;
    const cut = cutBetween(knots, person.playhead, playhead);
    if (cut >= 0) {
      // Wait at the near side until the orb has faded, then go on beyond.
      person.fadeTarget = 0;
      person.playhead = Math.max(person.playhead, knots[cut - 1].time);
      if (person.shown.share <= 0) {
        person.playhead = knots[cut].time;
        person.offset.x = 0;
        person.offset.y = 0;
        person.offset.z = 0;
        knots.splice(0, cut);
        knots[0].isCut = false;
      }
      return;
    }
    if (playhead > last.time) {
      if (person.isStillGoing) {
        person.drySeconds += (playhead - last.time) / person.rate;
      }
      playhead = last.time;
    }
    person.playhead = playhead;
  }

  /**
   * Where somebody is at `now`: { x, y, z, area, speed, isMoving, share }, or
   * null when nothing is known. The same object every time: read it, don't
   * keep it. `share` 0 to 1 is how far the orb has faded in.
   */
  function at(id, now) {
    const person = people.get(id);
    if (!person) {
      return null;
    }
    const delta = (now - person.seenAt) / 1000;
    if (delta <= 0) {
      return person.shown;
    }
    person.seenAt = now;
    const shown = person.shown;
    const fromX = shown.x;
    const fromY = shown.y;
    const fromZ = shown.z;
    const wasHidden = shown.share <= 0;
    person.fadeTarget = 1;
    play(person, delta, now);
    readStory(person);
    let melt = Math.exp(-delta / OFFSET_SECONDS);
    if (now < person.holdUntil) {
      // Not off yet: melting now would pull the orb backwards.
      melt = 1;
    }
    person.offset.x *= melt;
    person.offset.y *= melt;
    person.offset.z *= melt;
    shown.x = person.raw.x + person.offset.x;
    shown.y = person.raw.y + person.offset.y;
    shown.z = person.raw.z + person.offset.z;
    let area = person.knots[0].area;
    for (let index = 1; index < person.knots.length; index += 1) {
      if (person.knots[index].time <= person.playhead) {
        area = person.knots[index].area;
      }
    }
    shown.area = area;
    const fade = delta / FADE_SECONDS;
    if (person.fadeTarget > shown.share) {
      shown.share = Math.min(1, shown.share + fade);
    } else {
      shown.share = Math.max(person.fadeTarget, shown.share - fade);
    }
    let speed = 0;
    if (!wasHidden) {
      speed = Math.hypot(shown.x - fromX, shown.y - fromY, shown.z - fromZ) / delta;
    }
    shown.speed += (speed - shown.speed) * (1 - Math.exp(-delta / 0.1));
    shown.isMoving = shown.speed > 0.08;
    if (!shown.isMoving) {
      shown.speed = 0;
    }
    return shown;
  }

  /** Forgets somebody who left. */
  function forget(id) {
    people.delete(id);
  }

  return { take, at, forget };
}
