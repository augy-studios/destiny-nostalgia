// Turns where this player's orb is, frame by frame, into as few messages as
// will do. The others get the path flown since the last message, so one message
// every second or two is enough to show every turn. Nothing is sent while the
// orb is still, or while there is nobody to see it.
//
// A pure part of live-map.js: it knows nothing of the connection.

import { FAR_SPEED_GAP, FIRST_GO_MILLISECONDS, gapTo, GO_LEAST_GAP_MILLISECONDS, PATH_MILLISECONDS_MOST, PATH_POINTS_MOST, PATH_SAMPLE_MILLISECONDS, PATH_TOLERANCE } from "./limits.js";
import { isJump } from "./explore-wire.js";

// An orb that says it is still but is this far from where the others have it
// was put somewhere else ("Take me to" without the flight). Riding the swell
// is less than this.
const MOVED_DISTANCE = 0.5;
const MOVED_HEIGHT = 1.2;
// Without a new place for this long the page has stopped drawing: the orb
// stands where it was last seen.
const FRAMES_STOPPED_MILLISECONDS = 1500;

function copyPlace(place) {
  return { x: place.x, y: place.y, z: place.z };
}

// How far a sample is from where the straight line between two others has the
// orb at that moment. That keeps changes of speed, not only corners.
function strayFrom(first, last, sample) {
  const share = (sample.at - first.at) / (last.at - first.at);
  return Math.hypot(
    first.place.x + (last.place.x - first.place.x) * share - sample.place.x,
    first.place.y + (last.place.y - first.place.y) * share - sample.place.y,
    first.place.z + (last.place.z - first.place.z) * share - sample.place.z,
  );
}

// Which samples to keep so that nobody strays further than the tolerance: the
// first, the last, and the worst one in between, over and over.
function keepWithin(samples, tolerance) {
  const kept = new Set([0, samples.length - 1]);
  const stretches = [[0, samples.length - 1]];
  while (stretches.length > 0) {
    const [first, last] = stretches.pop();
    let worst = -1;
    let worstDistance = tolerance;
    for (let index = first + 1; index < last; index += 1) {
      const distance = strayFrom(samples[first], samples[last], samples[index]);
      if (distance > worstDistance) {
        worst = index;
        worstDistance = distance;
      }
    }
    if (worst !== -1) {
      kept.add(worst);
      stretches.push([first, worst], [worst, last]);
    }
  }
  return samples.filter((sample, index) => {
    return kept.has(index);
  });
}

// The fewest samples, at most PATH_POINTS_MOST, that still show the path. The
// samples are [{ at, place }], at rising.
export function simplifyPath(samples, tolerance) {
  let allowed = tolerance;
  let kept = keepWithin(samples, allowed);
  while (kept.length > PATH_POINTS_MOST) {
    allowed = allowed * 1.5;
    kept = keepWithin(samples, allowed);
  }
  return kept;
}

// options:
//   now()                 the time in milliseconds
//   getMap()              the map (places.js)
//   getGap()              milliseconds between two messages, or Infinity when
//                         nobody needs them
//   send(points, area, isMoving)   points as [{ milliseconds, x, y, z }]
// Returns { move(spot), startOfNext(), reset() }. A spot is { place: { x, y, z
// }, area, isMoving }.
export function createPathTeller({ now, getMap, getGap, send }) {
  let spot = null;
  let spotAt = 0;
  // Where the others have this orb: { place, area }, or null.
  let told = null;
  // The path since then: { samples, area, isStopped, dueAt }, or null.
  let path = null;
  let lastSentAt = -Infinity;
  let timer = null;

  function dropPath() {
    clearTimeout(timer);
    timer = null;
    path = null;
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(tell, Math.max(0, path.dueAt - now()));
  }

  // Starts a path at a place. A due time never comes sooner than a second
  // after the last message.
  function startPath(place, dueAt) {
    path = { samples: [{ at: now(), place: copyPlace(place) }], area: spot.area, isStopped: !spot.isMoving, dueAt: Math.max(dueAt, lastSentAt + GO_LEAST_GAP_MILLISECONDS) };
    schedule();
  }

  function addSample(at) {
    const last = path.samples[path.samples.length - 1];
    if (at - last.at >= 1) {
      path.samples.push({ at, place: copyPlace(spot.place) });
    } else if (path.samples.length > 1) {
      last.place = copyPlace(spot.place);
    }
  }

  // The samples as points for a message, none of them longer ago than allowed.
  function pointsOf(samples) {
    const last = samples[samples.length - 1];
    const recent = samples.filter((sample) => {
      return last.at - sample.at <= PATH_MILLISECONDS_MOST;
    });
    const gap = gapTo(getMap(), last.place.x, last.place.y, last.place.z);
    const kept = simplifyPath(recent, PATH_TOLERANCE * (1 + gap / FAR_SPEED_GAP));
    const points = [];
    let previous = -1;
    for (const sample of kept) {
      const milliseconds = Math.min(PATH_MILLISECONDS_MOST, Math.round(sample.at - kept[0].at));
      if (milliseconds > previous) {
        points.push({ milliseconds, x: sample.place.x, y: sample.place.y, z: sample.place.z });
        previous = milliseconds;
      }
    }
    return points;
  }

  // Sends the path so far, and starts the next one when still on the move.
  function tell() {
    timer = null;
    if (path === null) {
      return;
    }
    const gap = getGap();
    if (gap === Infinity) {
      dropPath();
      return;
    }
    // A timer can come a little early.
    if (now() < path.dueAt) {
      schedule();
      return;
    }
    const isMoving = !path.isStopped && now() - spotAt < FRAMES_STOPPED_MILLISECONDS;
    if (!path.isStopped) {
      addSample(spotAt);
    }
    const { samples, area } = path;
    const last = samples[samples.length - 1];
    dropPath();
    told = { place: copyPlace(last.place), area };
    lastSentAt = now();
    send(pointsOf(samples), area, isMoving);
    // Sending can end in the connection being dropped.
    if (isMoving && getGap() !== Infinity) {
      startPath(told.place, now() + gap);
    }
  }

  // Whether the others have a still orb in the wrong place.
  function isMisplaced() {
    if (told === null || told.area !== spot.area) {
      return true;
    }
    return Math.hypot(spot.place.x - told.place.x, spot.place.z - told.place.z) > MOVED_DISTANCE || Math.abs(spot.place.y - told.place.y) > MOVED_HEIGHT;
  }

  return {
    // Every frame: where the orb is now.
    move(newSpot) {
      spot = { place: copyPlace(newSpot.place), area: newSpot.area, isMoving: newSpot.isMoving };
      spotAt = now();
      if (getGap() === Infinity) {
        dropPath();
        return;
      }
      if (path !== null && path.area !== spot.area) {
        // Through a door into another hall: the way there means nothing here.
        startPath(spot.place, now());
        return;
      }
      if (path === null) {
        if (!spot.isMoving && !isMisplaced()) {
          return;
        }
        let from = spot.place;
        // It carries on from where the others have it, unless it was taken
        // somewhere else meanwhile.
        if (spot.isMoving && told !== null && told.area === spot.area && !isJump(getMap(), told.place, spot.place, 0.2)) {
          from = told.place;
        }
        let dueAt = now();
        if (spot.isMoving) {
          dueAt = now() + FIRST_GO_MILLISECONDS;
        }
        startPath(from, dueAt);
        return;
      }
      if (!spot.isMoving && !path.isStopped) {
        // Stopped: that is told at once, or as soon as it is allowed.
        addSample(now());
        path.isStopped = true;
        path.dueAt = Math.max(Math.min(path.dueAt, now()), lastSentAt + GO_LEAST_GAP_MILLISECONDS);
        schedule();
        return;
      }
      if (spot.isMoving && (path.isStopped || now() - path.samples[path.samples.length - 1].at >= PATH_SAMPLE_MILLISECONDS)) {
        // Off again before it was told: the wait is part of the path.
        path.isStopped = false;
        addSample(now());
      }
    },
    // Where the next path begins, which is what somebody new has to know:
    // { place, area }. firstSpot is where this player will be, for when they
    // haven't moved yet.
    startOfNext(firstSpot) {
      if (spot === null) {
        told = { place: copyPlace(firstSpot.place), area: firstSpot.area };
        return firstSpot;
      }
      if (path !== null) {
        return { place: copyPlace(path.samples[0].place), area: path.area };
      }
      told = { place: copyPlace(spot.place), area: spot.area };
      return { place: copyPlace(told.place), area: told.area };
    },
    // The connection is gone, or the map: starts afresh. lastSentAt stays, so
    // that coming back is no way round the limit.
    reset() {
      dropPath();
      told = null;
      spot = null;
    },
  };
}
