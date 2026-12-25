// Explore: the mark an orb leaves in a pond, half in the water as it is.
//
// lendWakes(water) adds a piece to the shader of Fishing's water
// (js/fishing/scene-water.js) before it is first compiled, so that file stays
// as it is. Round every orb the surface is drawn up into a lip. An orb that
// stays put sends out small rings. One that moves pushes a wave in front of
// it, draws a V behind it that bends as it turns, and leaves churned water.
// All of that is worked out for each pixel from the orb's place, speed and
// turn. The rings that go on by themselves, when an orb goes in, comes out,
// stops or turns, are the water's own (water.ripple).

import { RIPPLE_DISTANCE, RIPPLE_GAP_SECONDS, WAKE_ORBS, WAKE_ORBS_LOW } from "./limits.js";

// The lines of the water's shader that the wakes go in front of: where the
// surface is still being bent, and where its colour is nearly done.
export const WAKE_LINE = "  normal = normalize(normal);";
export const SHADE_LINE = "  colour += uFoam * clamp(crest, 0.0, 1.0) * 0.06;";
const MAIN_LINE = "void main() {";

// The water keeps 16 rings of 4 seconds: this many for your own orb and this
// many for all the others together, so that splashes keep some.
const RING_SECONDS = 4;
const OWN_RINGS = 6;
const OTHER_RINGS = 6;
// A turn of more than this (radians) since the last ring makes another.
const TURN_FOR_RING = (50 * Math.PI) / 180;
// How quickly the drawn speed follows the real one, faster up than down, so
// that a wake dies away after a stop instead of vanishing.
const SPEED_UP_SECONDS = 0.16;
const SLOW_DOWN_SECONDS = 0.55;
const TURN_SECONDS = 0.3;
const SINK_SECONDS = 0.12;
const FASTEST_WAKE = 14;
// The tightest bend a wake is drawn with (one over its radius in metres).
const TIGHTEST_BEND = 0.3;
const LONGEST_TRAIL = 5;
// Quicker than this (metres a second) between two frames was a jump to
// another place, not a flight.
const JUMP_SPEED = 400;
// An orb that drops in faster than this throws a splash.
const SPLASH_SPEED = 1.2;
// Faster than any dive: it was put there (a spot, a friend), without a splash.
const FASTEST_DIVE = 60;
const MOVING_SPEED = 0.6;
const STILL_SPEED = 0.25;

const WAKE_GLSL = [
  "uniform vec4 uOrbs[" + WAKE_ORBS + "];",
  "uniform float uOrbStrength[" + WAKE_ORBS + "];",
  // How much the path bends (one over its radius), and how long the trail is.
  "uniform vec2 uOrbTrails[" + WAKE_ORBS + "];",
  "uniform float uOrbTime;",
  // How the wakes tilt the surface, kept for shadeWakes().
  "vec2 wakeSlope = vec2(0.0);",
  "float wakeCrest = 0.0;",
  // Milk and still, dull water mirror one even colour, where a tilted surface
  // wouldn't show at all. So the side of a wave towards the light is lit, the
  // other is darker, and a wave shows its dark face to you, as real ones do.
  "vec3 shadeWakes(vec3 colour) {",
  "  vec2 light = normalize(uSunDirection.xz + vec2(0.0001));",
  "  vec2 toEye = normalize(cameraPosition.xz - vWorld.xz + vec2(0.0001));",
  "  float relief = dot(wakeSlope, light) * 0.85 - dot(wakeSlope, toEye) * 0.95 + wakeCrest * 0.2;",
  "  relief = clamp(relief, -0.55, 0.9);",
  "  return colour * (1.0 + relief * 0.8) + mix(uHorizon, uFoam, 0.4) * max(relief, 0.0) * 0.3;",
  "}",
  "void addOrbWakes(vec2 point, float distanceToCamera, inout vec3 normal, inout float crest, inout float churn, inout float charge) {",
  // Waves too small to draw cleanly from far off are left out there.
  "  float fine = 1.0 - smoothstep(12.0, 34.0, distanceToCamera);",
  // The water's waves are a few regular ones, made for the shore. From high up
  // they would show as a woven pattern, so they calm down as you rise.
  "  normal.xz *= 1.0 - 0.85 * smoothstep(10.0, 45.0, cameraPosition.y);",
  "  vec2 slopeBefore = normal.xz;",
  "  float crestBefore = crest;",
  "  float churnBefore = churn;",
  "  for (int slot = 0; slot < " + WAKE_ORBS + "; slot++) {",
  "    float strength = uOrbStrength[slot];",
  "    if (strength <= 0.0) {",
  "      break;",
  "    }",
  "    vec4 orb = uOrbs[slot];",
  "    vec2 offset = point - orb.xy;",
  "    float squared = dot(offset, offset);",
  "    if (squared > 25.0) {",
  "      continue;",
  "    }",
  "    float radius = sqrt(squared) + 0.0001;",
  "    vec2 outward = offset / radius;",
  "    float ending = 1.0 - smoothstep(3.2, 5.0, radius);",
  "    float speed = length(orb.zw);",
  "    float moving = smoothstep(0.25, 2.8, speed);",
  // The water drawn up where it touches the orb, with a little froth on it.
  "    float lip = (radius - 0.33) * 10.0;",
  "    lip = exp(-lip * lip);",
  "    normal.xz += outward * lip * 0.4 * strength;",
  "    crest += lip * 0.5 * strength;",
  // At rest it bobs, and small rings go out from it.
  "    float bob = sin(radius * 19.0 - uOrbTime * 5.0);",
  "    float bobShare = exp(-max(radius - 0.3, 0.0) * 1.35) * smoothstep(0.2, 0.36, radius) * (1.0 - 0.85 * moving) * strength * fine * ending;",
  "    normal.xz += outward * bob * bobShare * 0.27;",
  "    crest += max(bob, 0.0) * bobShare * 0.35;",
  "    if (moving <= 0.001) {",
  "      continue;",
  "    }",
  // Along the path it came by: `behind` metres back, `aside` metres off it.
  "    vec2 heading = orb.zw / max(speed, 0.0001);",
  "    vec2 rightward = vec2(-heading.y, heading.x);",
  "    float behind = -dot(offset, heading);",
  "    float bend = uOrbTrails[slot].x * max(behind, 0.0);",
  "    float aside = (dot(offset, rightward) - 0.5 * bend * behind) / sqrt(1.0 + bend * bend);",
  "    vec2 backward = normalize(-heading + rightward * bend);",
  "    vec2 sideward = vec2(backward.y, -backward.x);",
  "    float side = sign(aside + 0.00001);",
  // The V: narrower the faster it goes, and rounded in front of the orb.
  "    float slope = mix(0.52, 0.27, smoothstep(1.0, 9.0, speed));",
  "    float sine = slope / sqrt(1.0 + slope * slope);",
  "    float cosine = sine / slope;",
  "    float rounded = sqrt(aside * aside + 0.075);",
  "    float outside = rounded * cosine - (behind + 0.27 / slope + 0.56) * sine;",
  "    vec2 outwards = normalize(sideward * (aside / rounded) * cosine - backward * sine);",
  "    float trail = uOrbTrails[slot].y;",
  "    float along = max(behind, 0.0);",
  "    float reach = (1.0 - smoothstep(trail * 0.55, trail, along)) * exp(-along * 0.24) * ending;",
  "    float share = strength * moving * reach;",
  // One high crest, lower ones inside it, and a fan of short ones across it.
  "    float inside = min(outside, 0.0);",
  "    float front = max(outside, 0.0);",
  "    float crestShare = exp(inside * 1.9) * exp(-front * front * 46.0);",
  "    float wave = cos(outside * 15.0);",
  "    float feather = 0.72 + 0.28 * sin(behind * 7.5 - abs(aside) * 9.0);",
  "    normal.xz += outwards * (-sin(outside * 15.0) * 0.8 + exp(-front * 9.0) * smoothstep(0.0, 0.09, outside) * 0.32) * crestShare * share * feather;",
  "    crest += max(wave, 0.0) * crestShare * share * feather * 1.3;",
  // Finer ones run ahead of it, which is what you see from inside your orb.
  "    float ahead = sin(outside * 34.0) * exp(-front * 2.1) * step(0.0, outside) * smoothstep(0.0, 0.12, front);",
  "    normal.xz += outwards * ahead * 0.38 * strength * moving * fine * (1.0 - smoothstep(0.0, 1.6, along)) * ending;",
  // Slow waves across the path, inside the V.
  "    float within = (1.0 - smoothstep(-0.25, 0.0, outside)) * step(0.0, behind);",
  "    normal.xz += backward * sin(behind * 6.4) * 0.2 * within * share;",
  // The churned path behind it, broken up by noise that stays with the water.
  "    float width = 0.2 + 0.085 * along;",
  "    float path = exp(-(aside * aside) / (width * width)) * smoothstep(0.12, 0.42, behind) * share;",
  "    float rough = waterNoise(point * 5.5) * 0.6 + waterNoise(point * 15.0 + uOrbTime * 0.4) * 0.4;",
  "    normal.xz += (vec2(rough, waterNoise(point * 9.0 + 17.0)) - 0.5) * path * 0.75;",
  "    float brisk = smoothstep(1.5, 5.5, speed);",
  "    churn += path * exp(-along * 0.6) * smoothstep(0.42, 0.72, rough) * (0.35 + 0.55 * brisk);",
  // White water where the wave in front of it breaks.
  "    float breaking = exp(-outside * outside * 110.0) * exp(-along * 1.5) * smoothstep(0.2, 0.7, rough + 0.12);",
  "    churn += breaking * brisk * strength * 0.9;",
  "    charge += path * exp(-along * 0.9) * 0.5 * moving;",
  "  }",
  // Foam right in front of your own eye would be a white blur.
  "  float closeUp = 1.0 - smoothstep(0.9, 2.8, distanceToCamera);",
  "  churn = mix(churn, churnBefore, 0.94 * closeUp);",
  // So would the first wave's bright side, as large as it is there.
  "  float veryClose = 1.0 - smoothstep(0.7, 1.5, distanceToCamera);",
  "  normal.xz = mix(normal.xz, slopeBefore, 0.55 * veryClose);",
  "  crest = mix(crest, crestBefore, 0.7 * veryClose);",
  "  wakeSlope = normal.xz - slopeBefore;",
  "  wakeCrest = min(crest - crestBefore, 1.5);",
  "}",
].join("\n");

// The water's fragment shader with the wakes in it. Throws when the shader
// isn't the one this was written for.
export function patchWaterShader(source) {
  const lines = source.split("\n");
  for (const wanted of [MAIN_LINE, WAKE_LINE, SHADE_LINE]) {
    const found = lines.filter((line) => { return line === wanted; });
    if (found.length !== 1) {
      throw new Error("The water's shader has changed: the wakes no longer know where they go.");
    }
  }
  const patched = [];
  for (const line of lines) {
    if (line === MAIN_LINE) {
      patched.push(WAKE_GLSL);
    }
    if (line === WAKE_LINE) {
      patched.push("  addOrbWakes(point, distanceToCamera, normal, crest, churn, charge);");
    }
    if (line === SHADE_LINE) {
      patched.push("  colour = shadeWakes(colour);");
    }
    patched.push(line);
  }
  return patched.join("\n");
}

// Gives `water` (createWater) its wakes. Call it before the first frame is
// drawn. Returns:
//   hasShader       false when only rings can be drawn
//   setOrbs(list, moment)
//                   every frame. `list`: { id, x, y, z, depth, isOwn }, depth
//                   being 0 out of the water to 1 as deep in it as it goes.
//                   `moment`: { deltaSeconds, eye: { x, z }, quality }
//   setReducedMotion(flag)   the waves stand still, and nothing trails
//   dispose()
export function lendWakes(water) {
  const places = new Float32Array(WAKE_ORBS * 4);
  const strengths = new Float32Array(WAKE_ORBS);
  const trails = new Float32Array(WAKE_ORBS * 2);
  const uniforms = {
    uOrbs: { value: places },
    uOrbStrength: { value: strengths },
    uOrbTrails: { value: trails },
    uOrbTime: { value: 0 },
  };
  let hasShader = true;
  try {
    const sources = water.mesh.material.map((material) => {
      return patchWaterShader(material.fragmentShader);
    });
    water.mesh.material.forEach((material, index) => {
      Object.assign(material.uniforms, uniforms);
      material.fragmentShader = sources[index];
      material.needsUpdate = true;
    });
  } catch (error) {
    hasShader = false;
    console.warn("[explore] no wakes, only rings", error);
  }

  const tracks = new Map();
  // The tracks drawn this frame, nearest first. Kept, so no frame makes a new one.
  const drawn = [];
  const ringPlace = { x: 0, y: 0, z: 0 };
  const ringLook = { strength: 1, size: 1 };
  // The splash of a ball of 0.6 m; its ring is made here, with the others.
  const splashLook = { size: 0.3, strength: 0.5, crownScale: 0.8, crownStart: 0.24, crownSeconds: 0.55, ringStrength: 0, ringSize: 1, hasCrown: true, isKeyCrown: true, dropShare: 0.9, dropScale: 0.8 };
  const ownRings = new Float64Array(OWN_RINGS).fill(-100);
  const otherRings = new Float64Array(OTHER_RINGS).fill(-100);
  let clock = 0;
  let frame = 0;
  let isReduced = false;

  // A new orb's record, standing where it is first seen.
  function newTrack(orb) {
    return {
      x: orb.x, y: orb.y, z: orb.z, fall: 0, speedX: 0, speedZ: 0, headingX: 0, headingZ: -1, bend: 0, trail: 0,
      depth: orb.depth, strength: orb.depth, isIn: orb.depth > 0.35, isMoving: false,
      ringHeadingX: 0, ringHeadingZ: -1, ringAt: -100, away: 0, frame: 0,
    };
  }

  // Starts a ring at a track, unless it had one just now, is too far off, or
  // its share of the rings is used up.
  function ring(track, isOwn, strength, size) {
    if (track.away > RIPPLE_DISTANCE || clock - track.ringAt < RIPPLE_GAP_SECONDS) {
      return;
    }
    let mine = otherRings;
    if (isOwn) {
      mine = ownRings;
    }
    for (let index = 0; index < mine.length; index += 1) {
      if (clock - mine[index] > RING_SECONDS) {
        mine[index] = clock;
        track.ringAt = clock;
        track.ringHeadingX = track.headingX;
        track.ringHeadingZ = track.headingZ;
        ringPlace.x = track.x;
        ringPlace.z = track.z;
        ringLook.strength = strength;
        ringLook.size = size;
        water.ripple(ringPlace, ringLook);
        return;
      }
    }
  }

  // Throws the water up where an orb dropped in, higher the faster it came.
  function splash(track, isOwn) {
    if (track.fall < SPLASH_SPEED || track.fall > FASTEST_DIVE || track.away > RIPPLE_DISTANCE) {
      return;
    }
    // A crown is made to be seen from outside. Round your own eye it would be a
    // jagged wall, so you see the drops fly up in front of you instead.
    splashLook.hasCrown = !isOwn;
    splashLook.dropShare = 0.9;
    splashLook.dropScale = 0.8;
    if (isOwn) {
      splashLook.dropShare = 1.4;
      splashLook.dropScale = 0.45;
    }
    splashLook.strength = Math.min(1, Math.max(0.35, track.fall / 9));
    ringPlace.x = track.x;
    ringPlace.y = track.y;
    ringPlace.z = track.z;
    water.splash(ringPlace, splashLook);
  }

  // Works out how fast an orb goes and how its path bends.
  function followOrb(track, orb, deltaSeconds) {
    if (deltaSeconds <= 0) {
      return;
    }
    let speedX = (orb.x - track.x) / deltaSeconds;
    let speedZ = (orb.z - track.z) / deltaSeconds;
    track.x = orb.x;
    track.z = orb.z;
    // The water slows a fall before the orb is in it, so the fastest of the
    // last moments counts.
    track.fall = Math.max((track.y - orb.y) / deltaSeconds, track.fall * Math.exp(-deltaSeconds * 6));
    track.y = orb.y;
    let speed = Math.hypot(speedX, speedZ);
    if (speed > JUMP_SPEED) {
      speedX = 0;
      speedZ = 0;
      speed = 0;
      track.fall = 0;
      track.speedX = 0;
      track.speedZ = 0;
      track.trail = 0;
    } else if (speed > FASTEST_WAKE) {
      speedX = (speedX / speed) * FASTEST_WAKE;
      speedZ = (speedZ / speed) * FASTEST_WAKE;
      speed = FASTEST_WAKE;
    }
    let seconds = SPEED_UP_SECONDS;
    if (speed < Math.hypot(track.speedX, track.speedZ)) {
      seconds = SLOW_DOWN_SECONDS;
    }
    if (speed > MOVING_SPEED) {
      // Still under way: only a stop is drawn out.
      seconds = SPEED_UP_SECONDS;
    }
    const share = 1 - Math.exp(-deltaSeconds / seconds);
    track.speedX += (speedX - track.speedX) * share;
    track.speedZ += (speedZ - track.speedZ) * share;
    const drawnSpeed = Math.hypot(track.speedX, track.speedZ);
    let bend = 0;
    if (drawnSpeed > STILL_SPEED) {
      const headingX = track.speedX / drawnSpeed;
      const headingZ = track.speedZ / drawnSpeed;
      // How far it swung to its right this frame, over the way it went.
      const swing = headingX * -track.headingZ + headingZ * track.headingX;
      bend = Math.max(-TIGHTEST_BEND, Math.min(TIGHTEST_BEND, swing / (deltaSeconds * drawnSpeed)));
      track.headingX = headingX;
      track.headingZ = headingZ;
      track.trail = Math.min(LONGEST_TRAIL, track.trail + drawnSpeed * deltaSeconds);
    } else {
      track.trail = 0;
    }
    track.bend += (bend - track.bend) * (1 - Math.exp(-deltaSeconds / TURN_SECONDS));
    track.depth = orb.depth;
    track.strength += (orb.depth - track.strength) * (1 - Math.exp(-deltaSeconds / SINK_SECONDS));
    if (track.strength < 0.01 && orb.depth <= 0) {
      track.strength = 0;
    }
  }

  // The rings for what an orb has just done.
  function ringFor(track, isOwn) {
    const speed = Math.hypot(track.speedX, track.speedZ);
    const isIn = track.depth > 0.35;
    if (isIn !== track.isIn) {
      track.isIn = isIn;
      if (isIn) {
        ring(track, isOwn, 0.95, 1.2);
        splash(track, isOwn);
      } else {
        ring(track, isOwn, 0.6, 0.9);
      }
    }
    if (!isIn) {
      track.isMoving = speed > MOVING_SPEED;
      return;
    }
    if (track.isMoving && speed < MOVING_SPEED * 0.8) {
      track.isMoving = false;
      ring(track, isOwn, 0.5, 1.1);
    } else if (!track.isMoving && speed > MOVING_SPEED) {
      track.isMoving = true;
      track.ringHeadingX = track.headingX;
      track.ringHeadingZ = track.headingZ;
    }
    const turned = track.headingX * track.ringHeadingX + track.headingZ * track.ringHeadingZ;
    if (track.isMoving && turned < Math.cos(TURN_FOR_RING)) {
      ring(track, isOwn, 0.45, 1);
    }
  }

  // Sorts the nearest tracks to the front (a handful, so a plain insertion).
  function insertByDistance(track) {
    let index = drawn.length;
    drawn.push(track);
    while (index > 0 && drawn[index - 1].away > track.away) {
      drawn[index] = drawn[index - 1];
      index -= 1;
    }
    drawn[index] = track;
  }

  return {
    hasShader,
    setOrbs(list, moment) {
      frame += 1;
      clock += moment.deltaSeconds;
      if (!isReduced) {
        uniforms.uOrbTime.value = clock;
      }
      drawn.length = 0;
      for (const orb of list) {
        let track = tracks.get(orb.id);
        if (track === undefined) {
          track = newTrack(orb);
          tracks.set(orb.id, track);
        }
        track.frame = frame;
        track.away = Math.hypot(orb.x - moment.eye.x, orb.z - moment.eye.z);
        followOrb(track, orb, moment.deltaSeconds);
        ringFor(track, orb.isOwn);
        if (track.strength > 0) {
          insertByDistance(track);
        }
      }
      for (const [id, track] of tracks) {
        if (track.frame !== frame) {
          tracks.delete(id);
        }
      }
      let most = WAKE_ORBS;
      if (moment.quality === "low") {
        most = WAKE_ORBS_LOW;
      }
      strengths.fill(0);
      for (let index = 0; index < Math.min(drawn.length, most); index += 1) {
        const track = drawn[index];
        places[index * 4] = track.x;
        places[index * 4 + 1] = track.z;
        if (isReduced) {
          places[index * 4 + 2] = 0;
          places[index * 4 + 3] = 0;
        } else {
          places[index * 4 + 2] = track.speedX;
          places[index * 4 + 3] = track.speedZ;
        }
        strengths[index] = track.strength;
        trails[index * 2] = track.bend;
        trails[index * 2 + 1] = Math.max(track.trail, 0.01);
      }
    },
    setReducedMotion(flag) {
      isReduced = flag;
    },
    dispose() {
      tracks.clear();
      drawn.length = 0;
      strengths.fill(0);
    },
  };
}
