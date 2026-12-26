// How an orb flies: pure sums, no drawing. The controls write `input`, the
// world calls step() once a frame and puts the camera at `eye`. Nothing ever
// stops an orb sideways or far out; only the ground and the water under it
// hold it up, and only from above.
import {
  CRUISE_SPEED, EASE_SECONDS, EYE_ABOVE_MIDDLE, FAST_SCALE, FIRST_SPEED_STEP, GLIDE_SECONDS_LEAST, GLIDE_SECONDS_MOST, GROUND_DEPTH, HOVER_HEIGHT,
  IN_WATER_HEIGHT, LONGEST_STEP_SECONDS, PITCH_MOST, REDUCED_EASE_SECONDS, SPEED_STEPS, farSpeedScale, gapTo,
} from "./limits.js";

// The turn of the view is spread over a moment, so a mouse's steps don't show.
const LOOK_SECONDS = 0.035;
// Coming down on the ground or the water: the gap left closes no faster than
// this, which makes every landing soft and keeps the fastest dive above it.
const LANDING_SECONDS = 0.1;
// Being lifted out of the ground. Three of these are 0.3 seconds.
const LIFT_SECONDS = 0.1;
// Left alone just above the water, the orb sinks into it this gently.
const SETTLE_SECONDS = 0.45;
// Ground rising more steeply than this is a step or a wall, not a slope.
const STEEPEST_SLOPE = 1.5;
// Closer to the surface than this, the orb lies on it and rides the swell.
const AFLOAT_GAP = 0.05;
// Hanging still, the eye breathes up and down a little.
const BREATH_HEIGHT = 0.025;
const BREATH_SECONDS = 4.2;
const BREATH_FADE_SECONDS = 0.8;
// Slower than this without any input is standing still.
const STILL_SPEED = 0.02;
const SMALLEST_TURN = 0.00001;
const GLIDE_METRES_A_SECOND = 40;

// `value` as a number from least to most; anything that isn't a number is 0.
function clampNumber(value, least, most) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(Math.max(value, least), most);
}

// How much of a difference is left after `seconds` of easing.
function leftAfter(seconds, easeSeconds) {
  return Math.exp(-seconds / easeSeconds);
}

// The shortest turn from one angle to another.
function shortestTurn(from, to) {
  const turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) {
    return turn - Math.PI * 2;
  }
  if (turn < -Math.PI) {
    return turn + Math.PI * 2;
  }
  return turn;
}

// Slow at both ends, for a share from 0 to 1.
function easeBothEnds(share) {
  return share * share * share * (share * (share * 6 - 15) + 10);
}

// How fast an orb gives way to a low ceiling: by the way it flies, and by itself.
const CEILING_SLOPE = 1.2;
const CEILING_SPEED = 3;

// An orb standing at `start` ({ at, yaw, pitch }) of `map` (places.js).
// `groundAt(x, z, nearY)` tells what is under a place: { height, kind } with
// kind "land", "water" or "none", and for water maybe `still`, its height
// without swell. The result is used at once, so it may be the same object
// every time.
// `keepIn`, normally null, holds the orb inside something small: a function that
// changes a place that is outside of it (ride.js).
export function createFlight({ start, map, groundAt }) {
  // What the controls ask for. ahead, side and rise go from -1 to 1. turn and
  // tilt are radians to add to the view: step() takes them and sets them to 0.
  const input = { ahead: 0, side: 0, rise: 0, turn: 0, tilt: 0, isFast: false };
  const place = { x: 0, y: 0, z: 0 };
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const velocity = { x: 0, y: 0, z: 0 };
  const wanted = { x: 0, y: 0, z: 0 };
  const pending = { turn: 0, tilt: 0 };
  // The way of a glide, filled in by goTo().
  const glide = { isOn: false, seconds: 0, length: 1, fromX: 0, fromY: 0, fromZ: 0, toX: 0, toY: 0, toZ: 0, fromYaw: 0, turn: 0, fromPitch: 0, tilt: 0, isLookFree: false };
  // The surface under the orb after the last step. `rest` is where its middle
  // comes to rest over it.
  const floor = { has: false, isWater: false, height: 0, rest: 0, ceiling: null };
  let breathSeconds = 0;
  let breathShare = 0;

  const flight = { input, place, eye, speed: 0, gap: 0, isMoving: false, isInWater: false, speedStep: FIRST_SPEED_STEP, keepIn: null, step, goTo };

  // Reads the surface under (x, z) into `floor`.
  function readFloor(x, z, nearY, isReduced) {
    const ground = groundAt(x, z, nearY);
    floor.ceiling = null;
    // Only a few low places have one: how high an orb's middle may be there.
    if (typeof ground.ceiling === "number") {
      floor.ceiling = ground.ceiling;
    }
    floor.has = ground.kind !== "none" && Number.isFinite(ground.height);
    if (!floor.has) {
      return;
    }
    floor.isWater = ground.kind === "water";
    floor.height = ground.height;
    floor.rest = ground.height + HOVER_HEIGHT;
    if (floor.isWater) {
      if (isReduced && Number.isFinite(ground.still)) {
        floor.height = ground.still;
      }
      floor.rest = floor.height;
    }
  }

  // Turns the view by what the controls asked for.
  function look(seconds, isReduced) {
    pending.turn += clampNumber(input.turn, -100, 100);
    pending.tilt += clampNumber(input.tilt, -100, 100);
    input.turn = 0;
    input.tilt = 0;
    let share = 1 - leftAfter(seconds, LOOK_SECONDS);
    if (isReduced || Math.abs(pending.turn) + Math.abs(pending.tilt) < SMALLEST_TURN) {
      share = 1;
    }
    eye.yaw += pending.turn * share;
    eye.pitch = clampNumber(eye.pitch + pending.tilt * share, -PITCH_MOST, PITCH_MOST);
    pending.turn *= 1 - share;
    pending.tilt *= 1 - share;
  }

  // Works out the wanted velocity. Returns whether any movement is asked for.
  function readWanted() {
    const ahead = clampNumber(input.ahead, -1, 1);
    const side = clampNumber(input.side, -1, 1);
    const rise = clampNumber(input.rise, -1, 1);
    const level = Math.cos(eye.pitch);
    wanted.x = -Math.sin(eye.yaw) * level * ahead + Math.cos(eye.yaw) * side;
    wanted.y = Math.sin(eye.pitch) * ahead + rise;
    wanted.z = -Math.cos(eye.yaw) * level * ahead - Math.sin(eye.yaw) * side;
    let scale = CRUISE_SPEED * SPEED_STEPS[clampNumber(Math.round(flight.speedStep), 0, SPEED_STEPS.length - 1)] * farSpeedScale(flight.gap);
    if (input.isFast) {
      scale *= FAST_SCALE;
    }
    // Two directions at once aren't faster than one.
    const length = Math.hypot(wanted.x, wanted.y, wanted.z);
    if (length > 1) {
      scale /= length;
    }
    wanted.x *= scale;
    wanted.y *= scale;
    wanted.z *= scale;
    return ahead !== 0 || side !== 0 || rise !== 0;
  }

  // One step along a goTo().
  function followGlide(seconds) {
    glide.seconds += seconds;
    const share = Math.min(glide.seconds / glide.length, 1);
    const eased = easeBothEnds(share);
    const beforeX = place.x;
    const beforeY = place.y;
    const beforeZ = place.z;
    place.x = glide.fromX + (glide.toX - glide.fromX) * eased;
    place.y = glide.fromY + (glide.toY - glide.fromY) * eased;
    place.z = glide.fromZ + (glide.toZ - glide.fromZ) * eased;
    if (!glide.isLookFree) {
      eye.yaw = glide.fromYaw + glide.turn * eased;
      eye.pitch = glide.fromPitch + glide.tilt * eased;
    }
    velocity.x = (place.x - beforeX) / seconds;
    velocity.y = (place.y - beforeY) / seconds;
    velocity.z = (place.z - beforeZ) / seconds;
    if (share >= 1) {
      arrive();
    }
  }

  // Stands exactly where the glide was going.
  function arrive() {
    glide.isOn = false;
    place.x = glide.toX;
    place.y = glide.toY;
    place.z = glide.toZ;
    velocity.x = 0;
    velocity.y = 0;
    velocity.z = 0;
  }

  // Flies freely for `seconds`, then lets the ground or the water hold the orb.
  function fly(seconds, isReduced, isAsked) {
    let easeSeconds = EASE_SECONDS;
    if (isReduced) {
      easeSeconds = REDUCED_EASE_SECONDS;
    }
    const left = leftAfter(seconds, easeSeconds);
    // The exact way of a velocity that eases, so that slow and fast screens
    // fly the same path.
    const ease = easeSeconds * (1 - left);
    const beforeY = place.y;
    const moveX = wanted.x * seconds + (velocity.x - wanted.x) * ease;
    const moveZ = wanted.z * seconds + (velocity.z - wanted.z) * ease;
    // How the orb lay on the surface after the last step: the swell may have
    // moved since.
    const gapBefore = beforeY - floor.rest;
    const wasHeld = floor.has && gapBefore >= -0.001;
    const wasAfloat = floor.has && floor.isWater && Math.abs(gapBefore) < AFLOAT_GAP && wanted.y <= 0;
    place.x += moveX;
    place.z += moveZ;
    place.y += wanted.y * seconds + (velocity.y - wanted.y) * ease;
    velocity.x = wanted.x + (velocity.x - wanted.x) * left;
    velocity.y = wanted.y + (velocity.y - wanted.y) * left;
    velocity.z = wanted.z + (velocity.z - wanted.z) * left;
    if (!isAsked && Math.hypot(velocity.x, velocity.y, velocity.z) < STILL_SPEED) {
      velocity.x = 0;
      velocity.y = 0;
      velocity.z = 0;
    }
    readFloor(place.x, place.z, beforeY, isReduced);
    if (floor.has) {
      holdUp({ seconds, beforeY, gapBefore, wasHeld, wasAfloat, isAsked, levelMove: Math.hypot(moveX, moveZ) });
    }
    if (floor.ceiling !== null && input.rise <= 0) {
      holdDown(seconds, Math.hypot(moveX, moveZ));
    }
  }

  // Lets an orb slide along under a low ceiling. Whoever asks to rise still flies
  // straight through it.
  function holdDown(seconds, levelMove) {
    const above = place.y - floor.ceiling;
    if (above > 0) {
      place.y -= Math.min(above, levelMove * CEILING_SLOPE + CEILING_SPEED * seconds);
      velocity.y = Math.min(velocity.y, 0);
    }
  }

  // Keeps an orb that came from above on the surface, and lifts one that is
  // only just inside it.
  function holdUp({ seconds, beforeY, gapBefore, wasHeld, wasAfloat, isAsked, levelMove }) {
    const above = beforeY - floor.rest;
    // An orb that lies on the water moves along with the swell.
    if (wasAfloat && floor.isWater && Math.abs(above) < GROUND_DEPTH && velocity.y <= 0.05) {
      place.y = floor.rest + Math.max(gapBefore, 0) * leftAfter(seconds, LANDING_SECONDS);
      velocity.y = 0;
      return;
    }
    if (above >= 0) {
      const lowest = floor.rest + above * leftAfter(seconds, LANDING_SECONDS);
      if (place.y < lowest) {
        place.y = lowest;
        velocity.y = Math.max(velocity.y, (lowest - beforeY) / seconds);
      } else if (floor.isWater && !isAsked && place.y - floor.rest < IN_WATER_HEIGHT) {
        place.y = floor.rest + (place.y - floor.rest) * leftAfter(seconds, SETTLE_SECONDS);
      }
      return;
    }
    if (place.y >= floor.rest || place.y <= floor.height - GROUND_DEPTH) {
      return;
    }
    // Ground that rises gently is simply followed.
    if (wasHeld && -above <= levelMove * STEEPEST_SLOPE + 0.02) {
      place.y = floor.rest;
      velocity.y = Math.max(velocity.y, 0);
      return;
    }
    const lifted = floor.rest + (Math.max(place.y, beforeY) - floor.rest) * leftAfter(seconds, LIFT_SECONDS);
    place.y = Math.max(place.y, lifted);
    velocity.y = Math.max(velocity.y, 0);
  }

  // Puts the eye over the orb, with its slow breath while it hangs still.
  function placeEye(seconds, isReduced) {
    let breathWanted = 1;
    if (flight.isMoving || flight.isInWater) {
      breathWanted = 0;
    }
    breathShare = breathWanted + (breathShare - breathWanted) * leftAfter(seconds, BREATH_FADE_SECONDS);
    breathSeconds = (breathSeconds + seconds) % BREATH_SECONDS;
    if (isReduced) {
      breathShare = 0;
      breathSeconds = 0;
    }
    eye.x = place.x;
    eye.y = place.y + EYE_ABOVE_MIDDLE + Math.sin((breathSeconds / BREATH_SECONDS) * Math.PI * 2) * BREATH_HEIGHT * breathShare;
    eye.z = place.z;
  }

  // Moves the orb on by one frame. Long frames count as a tenth of a second.
  function step(deltaSeconds, isReduced) {
    const seconds = clampNumber(deltaSeconds, 0, LONGEST_STEP_SECONDS);
    if (seconds <= 0) {
      return;
    }
    const isLookAsked = input.turn !== 0 || input.tilt !== 0;
    look(seconds, isReduced);
    const isAsked = readWanted();
    // Flying by hand takes over from a glide, from the speed it has by then.
    if (glide.isOn && isAsked) {
      glide.isOn = false;
    }
    if (glide.isOn) {
      if (isLookAsked) {
        glide.isLookFree = true;
      }
      followGlide(seconds);
      readFloor(place.x, place.z, place.y, isReduced);
    } else {
      fly(seconds, isReduced, isAsked);
    }
    if (flight.keepIn !== null) {
      flight.keepIn(place);
    }
    flight.gap = gapTo(map, place.x, place.y, place.z);
    flight.speed = Math.hypot(velocity.x, velocity.y, velocity.z);
    flight.isMoving = glide.isOn || isAsked || flight.speed > STILL_SPEED;
    const aboveWater = place.y - floor.rest;
    flight.isInWater = floor.has && floor.isWater && aboveWater < IN_WATER_HEIGHT && aboveWater > -GROUND_DEPTH;
    placeEye(seconds, isReduced);
  }

  // Goes to { at, yaw, pitch }: a glide of 0.8 to 3 seconds by the distance,
  // or at once. `least` is the shortest it may take.
  function goTo(target, isAtOnce, least = GLIDE_SECONDS_LEAST) {
    glide.toX = target.at[0];
    glide.toY = target.at[1];
    glide.toZ = target.at[2];
    pending.turn = 0;
    pending.tilt = 0;
    // The last bit of a look from before this isn't a wish to look elsewhere.
    input.turn = 0;
    input.tilt = 0;
    if (isAtOnce) {
      eye.yaw = target.yaw;
      eye.pitch = clampNumber(target.pitch, -PITCH_MOST, PITCH_MOST);
      arrive();
      readFloor(place.x, place.z, place.y, true);
      flight.gap = gapTo(map, place.x, place.y, place.z);
      flight.speed = 0;
      flight.isMoving = false;
      const aboveWater = place.y - floor.rest;
      flight.isInWater = floor.has && floor.isWater && aboveWater < IN_WATER_HEIGHT && aboveWater > -GROUND_DEPTH;
      breathShare = 0;
      eye.x = place.x;
      eye.y = place.y + EYE_ABOVE_MIDDLE;
      eye.z = place.z;
      return;
    }
    glide.fromX = place.x;
    glide.fromY = place.y;
    glide.fromZ = place.z;
    glide.fromYaw = eye.yaw;
    glide.turn = shortestTurn(eye.yaw, target.yaw);
    glide.fromPitch = eye.pitch;
    glide.tilt = clampNumber(target.pitch, -PITCH_MOST, PITCH_MOST) - eye.pitch;
    glide.isLookFree = false;
    glide.seconds = 0;
    const distance = Math.hypot(glide.toX - place.x, glide.toY - place.y, glide.toZ - place.z);
    glide.length = Math.min(Math.max(least + distance / GLIDE_METRES_A_SECOND, least), GLIDE_SECONDS_MOST);
    glide.isOn = true;
  }

  // Whether the orb is on its way to a spot by itself, not flown by hand.
  function isGliding() {
    return glide.isOn;
  }
  flight.isGliding = isGliding;

  goTo(start, true);
  return flight;
}
