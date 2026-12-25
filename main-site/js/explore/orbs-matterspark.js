// orbs-matterspark.js: how the Arc orb of Explore and its trail look. They are
// made after Matterspark, the ball of dark matter and lightning you turn into
// in The Edge of Fate: a white-hot spark in a torn teal veil, which drags teal
// smoke, pale ribbons, white dots and, when it is fast, a net of white
// lightning. The veil is soft cloth: crumpled see-through sheets that turn
// slowly round a teal cloud, with loose wisps that curl off it. Everything is painted by the numbers in here, no picture is used.
//
// The parts:
//   the charge   plain numbers for each Arc orb: how wild it is, the burst when
//                it starts to race, and the small bolts to the ground
//   steady       a small square of fixed random numbers. A shader that works
//                out chance by itself may get other numbers on another phone;
//                these are the same everywhere
//   shader texts for the trail, the ball and the light on the ground, which
//                orbs-trails.js and orbs-shaders.js put into theirs

// The place of Arc in the list of colours.js.
export const ARC = 1;
// The trail of Arc is this much longer than the others.
export const ARC_REACH = 1.35;

// Below the first speed there are no bolts, this much above it all of them.
const SPEED_CALM = 1.5;
const SPEED_RANGE = 12;
// The burst: from this speed on, when it came this suddenly, and not often.
const BURST_SPEED = 8;
const BURST_GAIN = 2.5;
const BURST_SECONDS = 0.6;
const BURST_PAUSE = 2;
// The bolts to the ground: how low an orb must be, and how long one is seen.
const DISCHARGE_HEIGHT = 2.6;
const DISCHARGE_SECONDS = 0.42;

/* ---- Steady numbers ----------------------------------------------------- */

// So many numbers lie side by side. The shaders count on 64 too.
export const STEADY_SIZE = 64;

/** The fixed random numbers, from 0 to 255, four to a point. Always the same. */
function makeSteadyNumbers() {
  const numbers = new Uint8Array(STEADY_SIZE * STEADY_SIZE * 4);
  let state = 20250715;
  for (let index = 0; index < numbers.length; index += 1) {
    // A plain way to shuffle a whole number; it stays below 2^31.
    state = (state * 48271) % 2147483647;
    numbers[index] = Math.floor(state / 2147483647 * 256);
  }
  return numbers;
}

export const STEADY_NUMBERS = makeSteadyNumbers();

/** One of the steady numbers, from 0 to 1. */
function steadyNumber(index) {
  return STEADY_NUMBERS[Math.abs(Math.floor(index)) % STEADY_NUMBERS.length] / 255;
}

/* ---- The charge: plain numbers, tested in Node -------------------------- */

/** How wild an Arc orb is at a steady speed, from 0 (calm) to 1. */
export function energyAt(speed) {
  const share = Math.min(1, Math.max(0, (speed - SPEED_CALM) / SPEED_RANGE));
  return share * (2 - share);
}

/** A calm charge. `seed` (0 to 1) makes the bolts of each orb its own. */
export function createCharge(seed) {
  return {
    energy: 0,
    // 1 when a burst begins, 0 when it is over.
    burst: 0,
    burstPause: 0,
    // The speed it had until a moment ago; a burst is a jump above it.
    usualSpeed: 0,
    // Which way it flies, one metre long.
    headingX: 0,
    headingY: 0,
    headingZ: 1,
    lastX: 0,
    lastY: 0,
    lastZ: 0,
    // The bolt to the ground: how bright, how old, its number, both its ends.
    discharge: 0,
    dischargeAge: DISCHARGE_SECONDS,
    dischargeNumber: Math.floor(seed * 997),
    dischargeWait: 0.4,
    dischargeCorners: 3,
    fromX: 0,
    fromY: 0,
    fromZ: 0,
    toX: 0,
    toY: 0,
    toZ: 0,
  };
}

/** Moves the direction of flight a little towards the way just flown. */
function turnHeading(charge, target, delta) {
  const stepX = target.x - charge.lastX;
  const stepY = target.y - charge.lastY;
  const stepZ = target.z - charge.lastZ;
  charge.lastX = target.x;
  charge.lastY = target.y;
  charge.lastZ = target.z;
  const size = Math.hypot(stepX, stepY, stepZ);
  if (size < 0.0005 || size > 200) {
    return;
  }
  const share = 1 - Math.exp(-delta / 0.12);
  const headingX = charge.headingX + (stepX / size - charge.headingX) * share;
  const headingY = charge.headingY + (stepY / size - charge.headingY) * share;
  const headingZ = charge.headingZ + (stepZ / size - charge.headingZ) * share;
  const length = Math.hypot(headingX, headingY, headingZ);
  if (length > 0.05) {
    charge.headingX = headingX / length;
    charge.headingY = headingY / length;
    charge.headingZ = headingZ / length;
  } else {
    // It turned right round: there is no way between the two.
    charge.headingX = stepX / size;
    charge.headingY = stepY / size;
    charge.headingZ = stepZ / size;
  }
}

/** Lets a burst begin when the orb starts to race, and lets it pass. */
function moveBurst(charge, speed, delta) {
  charge.burst = Math.max(0, charge.burst - delta / BURST_SECONDS);
  charge.burstPause = Math.max(0, charge.burstPause - delta);
  const isSudden = speed > BURST_SPEED && speed - charge.usualSpeed > Math.max(BURST_GAIN, charge.usualSpeed * 0.35);
  if (isSudden && charge.burstPause === 0) {
    charge.burst = 1;
    charge.burstPause = BURST_PAUSE;
  }
  charge.usualSpeed += (speed - charge.usualSpeed) * (1 - Math.exp(-delta / 0.5));
}

/** Starts a new bolt from the orb to a place on the surface beside its way. */
function startDischarge(charge, target) {
  charge.dischargeNumber += 1;
  const first = steadyNumber(charge.dischargeNumber * 7);
  const second = steadyNumber(charge.dischargeNumber * 7 + 3);
  const third = steadyNumber(charge.dischargeNumber * 7 + 5);
  const aim = first * Math.PI * 2;
  const reach = 0.2 + 0.5 * second;
  charge.dischargeCorners = Math.max(3, Math.floor(Math.hypot(reach, target.y - target.surface) / 0.11));
  // It lands a little ahead, or a fast orb would leave it far behind.
  const ahead = Math.min(target.speed * 0.06, 0.8);
  const aside = Math.cos(aim) * reach + charge.headingX * ahead;
  const onwards = Math.sin(aim) * reach + charge.headingZ * ahead;
  charge.dischargeAge = 0;
  charge.dischargeWait = (0.65 + 1.3 * third) / (1 + 0.5 * charge.energy);
  charge.fromX = target.x;
  charge.fromY = target.y;
  charge.fromZ = target.z;
  charge.toX = target.x + aside;
  charge.toY = target.surface + target.slopeX * aside + target.slopeZ * onwards + 0.02;
  charge.toZ = target.z + onwards;
}

/**
 * Keeps a living bolt on its orb: it always begins at the orb, and its foot is
 * dragged along the surface behind it, so that it never hangs in the air alone.
 */
function dragDischarge(charge, target) {
  const stepX = (target.x - charge.fromX) * 0.8;
  const stepZ = (target.z - charge.fromZ) * 0.8;
  charge.fromX = target.x;
  charge.fromY = target.y;
  charge.fromZ = target.z;
  charge.toX += stepX;
  charge.toZ += stepZ;
  const aside = charge.toX - target.x;
  const onwards = charge.toZ - target.z;
  charge.toY = target.surface + target.slopeX * aside + target.slopeZ * onwards + 0.02;
}

/** Shows the bolt to the ground, and starts the next one when the orb is low enough. */
function moveDischarge(charge, target, delta) {
  charge.dischargeAge += delta;
  const height = target.y - target.surface;
  const isLow = target.surfaceKind > 0 && height > 0.05 && height < DISCHARGE_HEIGHT;
  if (charge.dischargeAge >= DISCHARGE_SECONDS) {
    charge.discharge = 0;
    charge.dischargeWait -= delta;
    if (isLow && charge.dischargeWait <= 0) {
      startDischarge(charge, target);
    }
    return;
  }
  dragDischarge(charge, target);
  // It comes and goes softly, never like a camera flash.
  const share = charge.dischargeAge / DISCHARGE_SECONDS;
  const coming = Math.min(1, share / 0.2);
  const going = Math.min(1, (1 - share) / 0.55);
  charge.discharge = coming * coming * (3 - 2 * coming) * going * going * (3 - 2 * going);
}

/**
 * Moves the charge of an Arc orb on by `delta` seconds. `target` has its place,
 * speed and surface as in orbs.js. With reduced motion (`isStill`) there are no
 * bursts and no bolts to the ground.
 */
export function moveCharge(charge, target, delta, isStill) {
  turnHeading(charge, target, delta);
  const wanted = energyAt(target.speed);
  // The bolts die soon after it stops; smoke and ribbons stay longer.
  let easeSeconds = 0.16;
  if (wanted < charge.energy) {
    easeSeconds = 0.24;
  }
  charge.energy += (wanted - charge.energy) * (1 - Math.exp(-delta / easeSeconds));
  if (isStill) {
    charge.burst = 0;
    charge.discharge = 0;
    charge.dischargeAge = DISCHARGE_SECONDS;
    charge.usualSpeed = target.speed;
    return;
  }
  moveBurst(charge, target.speed, delta);
  moveDischarge(charge, target, delta);
}

/** Puts a charge back to calm, for somebody who isn't Arc or can't be seen. */
export function calmCharge(charge, target) {
  charge.energy = 0;
  charge.burst = 0;
  charge.discharge = 0;
  charge.dischargeAge = DISCHARGE_SECONDS;
  charge.usualSpeed = target.speed;
  charge.lastX = target.x;
  charge.lastY = target.y;
  charge.lastZ = target.z;
}

/**
 * Writes three points for the trail's shaders into `numbers` from `start` on:
 * where the bolt to the ground ends (seen from the eye) and how bright it is,
 * where it begins and its number, then the energy, the burst and how many
 * corners the bolt has.
 */
export function writeCharge(charge, eye, numbers, start) {
  numbers[start] = charge.toX - eye.x;
  numbers[start + 1] = charge.toY - eye.y;
  numbers[start + 2] = charge.toZ - eye.z;
  numbers[start + 3] = charge.discharge;
  numbers[start + 4] = charge.fromX - eye.x;
  numbers[start + 5] = charge.fromY - eye.y;
  numbers[start + 6] = charge.fromZ - eye.z;
  numbers[start + 7] = charge.dischargeNumber % STEADY_SIZE;
  numbers[start + 8] = charge.energy;
  numbers[start + 9] = charge.burst;
  numbers[start + 10] = charge.dischargeCorners;
  numbers[start + 11] = 0;
}

/* ---- Shader texts ------------------------------------------------------- */

/** Reading the steady numbers, for every kind of shader. */
export const STEADY = `
  uniform highp sampler2D uSteady;

  // Four steady numbers, each from 0 to 1. After 64 they start again.
  vec4 steadyAt(float column, float row) {
    return texelFetch(uSteady, ivec2(int(mod(floor(column), 64.0) + 0.5), int(mod(floor(row), 64.0) + 0.5)), 0);
  }

  // The same four, running softly from one to the next.
  vec4 steadyAlong(float run, float row) {
    float part = fract(run);
    part = part * part * (3.0 - 2.0 * part);
    return mix(steadyAt(run, row), steadyAt(floor(run) + 1.0, row), part);
  }

  // And as a soft cloud over a plane, read with one look at the texture.
  vec4 steadyCloud(vec2 place) {
    vec2 cell = floor(place);
    vec2 part = place - cell;
    part = part * part * (3.0 - 2.0 * part);
    return texture2D(uSteady, (mod(cell, 64.0) + part + 0.5) / 64.0);
  }
`;

// Lightning, for the trail, the ball and the ground.
const BOLTS = `
  // One bolt. 'place' is how far along it (in corners) and how far beside it
  // (in metres), 'row' picks its shape, 'high' is how far its corners stick
  // out, 'link' the metres between two, 'fine' its thickness. Returns the
  // bright line, its glow, and how thick it is here.
  vec3 boltAt(vec2 place, float row, float high, float link, float fine) {
    // Uneven corners: some lie close together, some far apart.
    float run = place.x + (steadyAlong(place.x * 0.71, row + 3.0).y - 0.5) * 0.9;
    vec4 one = steadyAt(run, row);
    vec4 two = steadyAt(floor(run) + 1.0, row);
    float small = run * 2.7 + 5.0;
    vec4 three = steadyAt(small, row + 1.0);
    vec4 four = steadyAt(floor(small) + 1.0, row + 1.0);
    float line = (mix(one.x, two.x, fract(run)) - 0.5) * high;
    line += (mix(three.x, four.x, fract(small)) - 0.5) * high * 0.42;
    float slope = ((two.x - one.x) + (four.x - three.x) * 1.13) * high / link;
    float beside = abs(place.y - line);
    // Steep pieces count only so much, or the corners would grow spikes.
    float away = beside / sqrt(1.0 + min(slope * slope, 5.0));
    float far = beside * 0.85;
    // Thick and blown out in some corners, hair-thin between them.
    float knot = mix(three.z, four.z, fract(small));
    float thick = fine * (0.5 + 1.9 * knot * knot * knot);
    float bright = thick * thick / (away * away + thick * thick);
    float wide = thick * 2.4 + 0.017;
    return vec3(bright * bright * 1.3, wide * wide / (far * far + wide * wide), knot);
  }

  // The light of a bolt: white, in a glow that is blue near it and blue-violet
  // at its rim. The last number is how much of what is behind it covers.
  vec4 boltLight(float line, float glow) {
    float air = glow * sqrt(glow) * 0.85;
    float cover = clamp(max(line, air), 0.0, 1.0);
    // What is weak is blue: half-clear white would look grey.
    vec3 colour = mix(vec3(0.05, 0.09, 0.62), vec3(0.12, 0.42, 1.7), glow);
    colour = mix(colour, vec3(1.7, 2.1, 2.9), smoothstep(0.2, 0.85, line));
    return vec4(colour * cover, cover);
  }
`;

/** The trail, for the fragment shader of the strips. */
export const MATTERSPARK_TRAIL = `
  ${STEADY}
  ${BOLTS}

  #ifdef HAS_DETAIL
  const float RIBBON_COUNT = 6.0;
  #else
  const float RIBBON_COUNT = 4.0;
  #endif

  // Teal smoke that frays towards its end, with pale ribbons along the path
  // and, close behind a fast orb, a white streak.
  vec4 smokeAndRibbons(vec4 weave, float energy, float stretch, float seed, float moment) {
    float side = weave.y;
    float gone = weave.z;
    float body = 1.0 - side * side;
    // It grows out of the veil, not out of the spark.
    float leaving = smoothstep(0.08, 0.34, weave.w);
    float drift = weave.x * 2.0 - moment * 0.12 + seed * 40.0;
    float cloud = steadyCloud(vec2(drift, side * 1.6 + 9.0 + moment * 0.22)).x;
    cloud = cloud * 0.6 + 0.4 * steadyCloud(vec2(drift * 2.7, side * 3.1 + 30.0 - moment * 0.3)).y;
    // It is torn into long tongues that lie along the path.
    float tongues = steadyCloud(vec2(drift * 0.55, side * 5.0 + 50.0)).z;
    float thin = smoothstep(0.1, 1.0, gone);
    float smoke = smoothstep(0.3 + 0.42 * thin, 1.12, cloud * 0.42 + tongues * 0.62 + body * 0.42) * smoothstep(0.0, 0.75, body);
    vec3 teal = mix(vec3(0.065, 0.23, 0.29), vec3(0.055, 0.19, 0.2), smoothstep(0.0, 0.4, gone));
    teal = mix(teal, vec3(0.03, 0.115, 0.12), smoothstep(0.4, 1.0, gone));
    teal *= 0.8 + 0.5 * cloud;
    float cover = smoke * mix(0.85, 0.6, gone) * leaving;
    vec3 colour = teal * cover;
    // Ribbons: smooth, nearly straight, each with a beginning and an end. Where
    // the trail points at the eye they would lie on it like the teeth of a comb.
    float lying = leaving * (1.0 - smoothstep(0.03, 0.12, fwidth(weave.x)));
    for (float number = 0.0; number < RIBBON_COUNT; number += 1.0) {
      vec4 sway = steadyAlong(weave.x * 0.55 + number * 7.3 + seed * 30.0, number * 5.0 + 11.0);
      float middle = ((number + 0.5) / RIBBON_COUNT - 0.5) * 0.95 + (sway.x - 0.5) * 0.7;
      float width = 0.014 + 0.075 * sway.y * sway.y;
      float here = smoothstep(0.3, 0.7, sway.z) * (1.0 - smoothstep(0.4, 0.8, gone + 0.05 * number * sway.w));
      float away = (side - middle) / width;
      // One edge is sharp and the other one soft, like a fold of silk.
      float ribbon = exp(-away * away * mix(1.6, 0.16, step(0.0, away))) * here * smoothstep(0.1, 0.65, body) * lying * 0.7;
      colour = colour * (1.0 - ribbon) + vec3(0.2, 0.55, 0.74) * ribbon;
      cover = cover * (1.0 - ribbon) + ribbon;
    }
    float streak = exp(-side * side * 30.0) * leaving * (1.0 - smoothstep(0.2, 0.9 + 0.25 * stretch, weave.w)) * energy * energy * 0.95;
    colour = colour * (1.0 - streak) + vec3(1.2, 1.9, 2.4) * streak;
    cover = cover * (1.0 - streak) + streak;
    return vec4(colour, cover);
  }

  // The net: bolts that run along the path, cross and part again. Each is
  // struck anew about twice a second, one after the other, and grows and
  // fades softly, so that the net crackles but its light stays even.
  vec4 lightningNet(vec4 weave, vec4 shape, float lane, float seed, float moment, float shown) {
    float energy = shape.x;
    float stretch = shape.z;
    float gone = weave.z;
    float beside = weave.y * shape.y;
    float open = smoothstep(0.0, 0.6, weave.w + 0.12);
    // Long trails get more corners, in whole steps, or they would crawl.
    float finer = exp2(floor(log2(stretch / shape.w) + 0.01));
    float fine = max(0.0088 * shape.w, fwidth(beside) * 0.75);
    // Only the first part of the trail carries lightning; the smoke goes on.
    float reach = mix(0.12, 0.74, energy);
    float crowded = fwidth(weave.x) * finer / 0.15;
    if (gone > reach || energy < 0.02) {
      return vec4(0.0);
    }
    float line = 0.0;
    float glow = 0.0;
    const float BOLT_COUNT = 3.0;
    for (float number = 0.0; number < BOLT_COUNT; number += 1.0) {
      float clock = moment * (1.75 + 0.2 * number) + number * 0.37 + lane * 0.21 + seed * 7.0;
      float row = floor(clock) * 5.0 + number * 17.0 + lane * 9.0;
      float life = fract(clock);
      float shine = mix(0.55, smoothstep(0.0, 0.22, life) * (1.0 - smoothstep(0.6, 1.0, life)), uMotion);
      // The way it takes: along the outside, over to the other side and back.
      vec4 way = steadyAlong(weave.x * (0.62 + 0.45 * number) * finer + number * 11.0, row + 2.0);
      float middle = (way.x - 0.5) * 1.75;
      middle += (0.5 - mod(number + lane, 2.0)) * 0.55 * (1.0 - step(1.5, number));
      middle = clamp(middle, -0.72, 0.72) * open * shape.y;
      float link = 0.15 * stretch / finer;
      vec3 bolt = boltAt(vec2(weave.x * finer / 0.15, beside - middle), row, 0.5 * open * shape.y, link, fine);
      // It breaks into pieces: a few gaps when wild, only scraps when calm.
      float cut = mix(0.8, 0.2, energy);
      float whole = smoothstep(cut - 0.06, cut + 0.1, steadyAlong(weave.x * 1.7 * finer + number * 3.0, row + 4.0).w);
      line = max(line, bolt.x * whole * shine);
      glow = max(glow, bolt.y * whole * shine);
      #ifdef HAS_DETAIL
      // Short twigs leave the bolt, zigzag outwards and end in a thin hook.
      float cell = weave.x * finer * 1.45 + number * 0.4;
      float part = 1.0 - fract(cell);
      vec4 luck = steadyAt(cell, row + 7.0);
      float twigWay = (step(0.5, luck.x) - 0.5) * 2.0;
      float jag = abs(fract(part * 3.0 + luck.w) - 0.5) - 0.25;
      float bend = part * (1.0 - 0.45 * part) * (0.5 + 0.7 * luck.y) + 0.22 * jag * smoothstep(0.0, 0.2, part);
      float twig = abs(beside - middle - twigWay * bend * shape.y * open) / 1.25;
      float thin = fine * 0.75 * (1.05 - part);
      float lit = step(luck.z, 0.55) * smoothstep(0.0, 0.08, part) * (1.0 - smoothstep(0.6, 0.9, part)) * whole * shine;
      line = max(line, thin * thin / (twig * twig + thin * thin) * lit);
      glow = max(glow, 0.0009 * shape.w / (twig * twig + 0.0009 * shape.w) * lit * 0.6);
      #endif
    }
    float seen = (1.0 - smoothstep(reach * 0.62, reach, gone)) * smoothstep(0.02, 0.3, energy) * smoothstep(0.04, 0.2, weave.w);
    seen *= smoothstep(0.0, 0.2, 1.0 - abs(weave.y));
    // Where the trail points at the eye, the corners crowd into a prickly
    // tangle: there the smoke and the ball tell enough.
    seen *= 1.0 - 0.85 * smoothstep(0.16, 0.55, crowded);
    // All of it hangs in blue-violet air.
    float around = 1.0 - weave.y * weave.y;
    glow = max(glow, 0.38 * around * around * (0.35 + 0.65 * energy));
    // What fades turns blue first: half-clear white would look grey.
    line *= smoothstep(0.05, 0.7, shown);
    return boltLight(line, glow) * seen;
  }

  // The small bolt to the ground: it splits half way down and lights the spot.
  vec4 groundBolt(vec4 weave, vec4 shape, float ownNumber) {
    // On its way through the strip a number may lose its last digit.
    float number = floor(ownNumber + 0.5);
    float along = weave.x;
    float beside = weave.y * shape.y;
    float open = smoothstep(0.0, 0.25, along);
    float fine = max(0.0085, fwidth(beside) * 0.75);
    float corners = floor(shape.w);
    float link = weave.w / corners;
    float high = 0.13 * open * smoothstep(0.0, 0.2, 1.0 - along);
    vec3 first = boltAt(vec2(along * corners, beside), number * 3.0, high, link, fine);
    float split = max(along - 0.4, 0.0) * 0.2;
    vec3 second = boltAt(vec2(along * corners, beside - split), number * 3.0 + 7.0, 0.1 * open, link, fine * 0.65);
    float forked = step(0.4, along) * (1.0 - smoothstep(0.8, 0.98, along));
    float line = max(first.x, second.x * forked * 0.8);
    float glow = max(first.y, second.y * forked * 0.6);
    vec2 spot = vec2((0.93 - along) * weave.w, beside);
    glow = max(glow, exp(-dot(spot, spot) * 260.0) * 1.2);
    float seen = smoothstep(0.0, 0.2, 1.0 - abs(weave.y)) * smoothstep(0.0, 0.06, along) * (1.0 - smoothstep(0.93, 1.0, along));
    return boltLight(line, glow) * seen;
  }
`;

/** The ball itself, for the fragment shader of the halos. */
export const MATTERSPARK_BALL = `
  ${STEADY}
  ${BOLTS}

  #ifdef HAS_DETAIL
  const float DOT_COUNT = 9.0;
  const float CROWN_COUNT = 6.0;
  const float WISP_COUNT = 5.0;
  #else
  const float DOT_COUNT = 5.0;
  const float CROWN_COUNT = 4.0;
  const float WISP_COUNT = 3.0;
  #endif

  // Veil, wisps and forks all lie within this many metres.
  const float BALL_REACH = 0.5;

  // Lays one see-through layer over what is painted so far.
  void layOver(inout vec4 painted, vec3 colour, float cover) {
    painted = vec4(painted.rgb * (1.0 - cover) + colour * cover, painted.a * (1.0 - cover) + cover);
  }

  // One sheet of the veil: thin foggy cloth, wound round the spark like a
  // crumpled scarf round a globe. 'side' is 1 for the half in front of the
  // spark and -1 for the half behind it. Every winding has one bright edge and
  // fades towards the next; it is torn open here and there. The whole sheet
  // turns slowly and is dragged backwards when the orb is fast. 'pixel' is how
  // many metres one point of the picture is wide.
  void laySheet(inout vec4 painted, vec2 spot, float number, float side, float seed, float seconds, vec2 heading, float pixel) {
    vec4 own = steadyAt(number * 3.0 + 1.0, floor(seed * 61.0 + 0.005));
    float way = 1.0 - 2.0 * mod(number, 2.0);
    vec2 inside = spot + heading * 0.02 * number - (own.xy - 0.5) * 0.05;
    float back = -dot(inside, heading) / max(length(inside), 0.001);
    // Its outline is round, but never a true circle.
    float size = 0.185 + 0.032 * number;
    vec2 sway = sin(inside.yx * vec2(17.0, 14.0) + own.zw * 6.28 + seconds * vec2(0.5, 0.4) * way);
    vec2 finer = sin(inside * vec2(31.0, 36.0) + own.yx * 6.28 - seconds * vec2(0.6, 0.7));
    size *= 1.0 + 0.09 * (sway.x + sway.y) + 0.035 * (finer.x + finer.y) + 0.24 * back;
    vec2 across = inside / size;
    float square = dot(across, across);
    float deep = sqrt(max(1.0 - square, 0.0));
    // The place on the globe, turned with it.
    vec3 place = vec3(across, deep * side);
    float turn = seconds * (0.17 + 0.05 * number) * way + own.z * 6.28;
    place.xz = vec2(cos(turn) * place.x + sin(turn) * place.z, cos(turn) * place.z - sin(turn) * place.x);
    float lean = own.w * 6.28;
    place.xy = vec2(cos(lean) * place.x + sin(lean) * place.y, cos(lean) * place.y - sin(lean) * place.x);
    // Crumpled: the cloth is pushed about, first widely, then finely.
    place += 0.34 * sin(place.yzx * 3.1 + own.xyz * 6.28 + seconds * 0.16);
    place += 0.13 * sin(place.zxy * 7.3 + own.wxy * 6.28);
    float run = place.y * 1.75 + place.x * 0.5 + own.x * 5.0;
    float blur = min(pixel / size * 2.4 / max(deep, 0.12), 0.6);
    float part = fract(run);
    float edge = smoothstep(0.0, 0.012 + blur, part) * exp(-part / (0.05 + 0.6 * blur));
    float fold = exp(-part * 2.6) * smoothstep(0.0, 0.012 + blur, part);
    float torn = smoothstep(-0.35, 0.5, sin(place.x * 4.3 + own.y * 6.28) + sin(place.z * 3.7 + own.x * 6.28) + 0.5);
    // Seen from the side the cloth is thicker, and its own edge is pale.
    float slanting = 1.0 - deep;
    slanting = slanting * slanting * slanting;
    float pale = min(0.7 * edge + 0.5 * slanting, 1.0);
    vec3 colour = mix(vec3(0.03, 0.12, 0.21), vec3(0.055, 0.235, 0.25), clamp(fold * 1.6, 0.0, 1.0));
    colour = mix(colour, vec3(0.17, 0.46, 0.54), pale * (0.65 + 0.35 * side));
    #ifdef HAS_DETAIL
    // A breath of rainbow, like on thin glass.
    colour += 0.04 * edge * cos(place.z * 5.0 + vec3(0.0, 2.1, 4.2));
    #endif
    float cover = (0.13 + 0.3 * fold + 0.36 * edge) * torn + 0.25 * slanting * (0.35 + 0.65 * torn);
    float within = 1.0 - sqrt(square);
    layOver(painted, max(colour, vec3(0.0)), min(cover * 1.45, 0.78) * smoothstep(0.0, 0.02 + pixel / size, within));
  }

  // One loose wisp: a tongue of the same cloth that leaves the veil, broad at
  // its root and lost in fog at its tip. It waves, curls over and turns on itself.
  void layWisp(inout vec4 painted, vec2 spot, float number, float seed, float seconds, vec2 heading, float pixel) {
    vec4 luck = steadyAt(number * 7.0 + 3.0, floor(seed * 59.0 + 0.005) + 31.0);
    float way = 1.0 - 2.0 * step(0.5, luck.w);
    float aim = (number + 0.8 * luck.x) * 6.28318 / WISP_COUNT + 0.1 * seconds + 0.2 * sin(seconds * 0.6 + luck.y * 6.28);
    vec2 ray = vec2(cos(aim), sin(aim));
    vec2 from = spot + heading * 0.03;
    float longest = 0.14 + 0.07 * luck.z;
    float along = (dot(from, ray) - 0.12) / longest;
    float curl = way * (1.5 * along * along * along + 0.12 * sin(along * 5.0 - seconds * 1.1 + luck.y * 6.28)) * longest;
    // Measured across the cloth, or it would be a needle where it curls.
    float steep = 4.5 * along * along + 0.6;
    float beside = (dot(from, vec2(-ray.y, ray.x)) - curl) / sqrt(1.0 + steep * steep * 0.7);
    float twist = cos(along * 3.6 + seconds * 0.45 + luck.w * 6.28);
    float width = (0.058 - 0.026 * along) * (0.3 + 0.7 * abs(twist));
    float soft = 0.003 + min(pixel, 0.02);
    float cloth = smoothstep(-soft, soft, width - abs(beside)) * smoothstep(0.0, 0.4, along) * (1.0 - smoothstep(0.4, 0.95, along + beside * way * 4.0));
    // The side it turns towards you has a bright hem.
    float hem = exp(-abs(beside - width * sign(twist)) * 150.0);
    layOver(painted, mix(vec3(0.055, 0.21, 0.25), vec3(0.15, 0.42, 0.56), hem), cloth * (0.4 + 0.3 * hem));
  }

  // The whole ball. 'charge' is energy, burst and the bolt to the ground.
  vec4 paintMatterspark(vec2 spot, float seed, float seconds, vec2 heading, vec3 charge) {
    float radius = length(spot);
    float square = radius * radius;
    float energy = charge.x;
    // The burst begins at 1; what it adds comes softly all the same.
    float surge = charge.y * smoothstep(0.0, 0.3, 1.0 - charge.y);
    // Faint blue air round it, a little brighter where it is wild.
    float air = exp(-radius * 5.5) * (0.3 + 0.2 * energy);
    vec4 painted = vec4(vec3(0.045, 0.17, 0.42) * air, air);
    float line = 0.0;
    float glow = 0.0;
    float angle = atan(spot.y, spot.x);
    float pixel = fwidth(radius);
    float fine = max(0.0055, pixel * 0.7);
    float cloud = 0.5;
    // Most of the square is only air: a phone needn't work out the ball there.
    bool isBall = radius < BALL_REACH;
    if (isBall) {
      // The far half of the veil, the cloud with the spark, then the near half.
    #ifdef HAS_DETAIL
      laySheet(painted, spot, 2.0, -1.0, seed, seconds, heading, pixel);
      laySheet(painted, spot, 1.0, -1.0, seed, seconds, heading, pixel);
    #endif
      laySheet(painted, spot, 0.0, -1.0, seed, seconds, heading, pixel);
      // A cloud of teal fog, torn at its edge, with a blue heart.
      cloud = steadyCloud(spot * 11.0 + vec2(seconds * 0.23 + seed * 30.0, 20.0 - seconds * 0.31)).z;
      cloud = 0.6 * cloud + 0.4 * steadyCloud(spot * 23.0 + vec2(40.0 - seconds * 0.4, seed * 20.0 + seconds * 0.27)).x;
      float ragged = radius + (0.5 - cloud) * 0.13;
      float fog = 1.0 - smoothstep(0.07, 0.225, ragged);
      layOver(painted, mix(vec3(0.07, 0.27, 0.28), vec3(0.2, 0.5, 0.55), cloud), fog * 0.9);
      float heart = exp(-ragged * ragged * 125.0);
      layOver(painted, mix(vec3(0.065, 0.27, 0.62), vec3(0.08, 0.42, 1.2), heart), heart * 0.85);
      laySheet(painted, spot, 0.0, 1.0, seed, seconds, heading, pixel);
    #ifdef HAS_DETAIL
      laySheet(painted, spot, 1.0, 1.0, seed, seconds, heading, pixel);
    #endif
      laySheet(painted, spot, 2.0, 1.0, seed, seconds, heading, pixel);
      for (float number = 0.0; number < WISP_COUNT; number += 1.0) {
        layWisp(painted, spot, number, seed, seconds, heading, pixel);
      }

      // Lightning over the shell, mostly on its back half when the orb flies.
      float behind = atan(-heading.y, -heading.x + 0.0001);
      for (float number = 0.0; number < 3.0; number += 1.0) {
        float clock = seconds * (1.45 + 0.23 * number) + number * 0.37;
        vec4 luck = steadyAt(floor(clock) * 3.0 + number * 7.0, floor(seed * 53.0 + 0.005) + 2.0);
        float life = fract(clock);
        float shine = mix(0.7, smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.5, 1.0, life)), uMotion);
        float aim = behind + (luck.x - 0.5) * mix(6.28, 2.6, min(length(heading) * 1.5, 1.0));
        float beside = mod(angle - aim + 3.14159, 6.28318) - 3.14159;
        float span = 0.45 + 0.55 * luck.y;
        float body = smoothstep(span, span * 0.6, abs(beside));
        // It climbs outwards over the shell from one end to the other.
        float middle = 0.19 + 0.05 * luck.z + (luck.w - 0.5) * 0.17 * beside;
        vec3 bolt = boltAt(vec2(beside * 4.4 + 20.0, radius - middle), floor(clock) * 3.0 + number * 9.0, 0.075, 0.05, fine);
        float strength = shine * body * clamp(0.3 * (1.0 - number * 0.5) + energy + surge + 0.5 * charge.z, 0.0, 1.0);
        line = max(line, bolt.x * strength);
        glow = max(glow, bolt.y * strength);
      }
      // Seen exactly from behind or from the front there is no back half, and the
      // net of the trail can't be seen either: forks stand round it as a crown.
      float crown = clamp(min(energy * 1.4, 1.0) - length(heading), 0.0, 1.0);
      if (crown > 0.02) {
        for (float number = 0.0; number < CROWN_COUNT; number += 1.0) {
          float clock = seconds * (1.3 + 0.11 * number) + number * 0.41;
          vec4 luck = steadyAt(floor(clock) * 3.0 + number * 5.0, floor(seed * 53.0 + 0.005) + 23.0);
          float life = fract(clock);
          float shine = mix(0.7, smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.5, 1.0, life)), uMotion);
          float aim = (number + 0.8 * luck.x) * 6.28318 / CROWN_COUNT;
          vec2 ray = vec2(cos(aim), sin(aim));
          float run = dot(spot, ray) - 0.13;
          float beside = dot(spot, vec2(-ray.y, ray.x));
          float longest = 0.16 + 0.14 * luck.y;
          float body = smoothstep(0.0, 0.03, run) * (1.0 - smoothstep(longest * 0.6, longest, run));
          vec3 bolt = boltAt(vec2(run / 0.05 + 30.0, beside), floor(clock) * 3.0 + number * 7.0 + 1.0, 0.1, 0.05, fine);
          // Half way out it splits.
          float split = max(run - longest * 0.35, 0.0) * (0.5 + 0.4 * luck.z);
          vec3 twin = boltAt(vec2(run / 0.05 + 47.0, beside - split), floor(clock) * 3.0 + number * 7.0 + 2.0, 0.07, 0.05, fine * 0.7);
          float strength = shine * body * crown;
          float forked = 0.8 * step(0.0001, split);
          line = max(line, max(bolt.x, twin.x * forked) * strength);
          glow = max(glow, max(bolt.y, twin.y * forked * 0.8) * strength);
        }
      }
      glow *= 1.0 - smoothstep(BALL_REACH * 0.84, BALL_REACH, radius);
    }
    // The burst: a round shell of blue lightning that opens and is gone.
    if (charge.y > 0.0) {
      float opening = 1.0 - charge.y;
      float ringAt = 0.2 + 0.52 * opening * (2.0 - opening);
      float turn = angle / 6.28318 + 0.5;
      float crooked = mix(steadyAlong(turn * 14.0, 21.0).x, steadyAlong(turn * 14.0 - 14.0, 21.0).x, turn);
      float ring = ringAt + (crooked - 0.5) * 0.11;
      vec3 bolt = boltAt(vec2(turn * 22.0, radius - ring), 23.0, 0.07, 0.07, fine);
      float strength = charge.y * smoothstep(0.0, 0.18, opening);
      // The line has no end that meets its start, so it is broken there.
      strength *= smoothstep(0.0, 0.05, min(turn, 1.0 - turn));
      line = max(line, bolt.x * strength * 0.8);
      glow = max(glow, bolt.y * strength);
      float shell = exp(-max(ring - radius, 0.0) * 16.0) * step(radius, ring) * strength;
      layOver(painted, vec3(0.1, 0.3, 0.95), shell * 0.35);
    }
    vec4 struck = boltLight(line, glow);
    painted = painted * (1.0 - struck.a) + struck;

    if (isBall) {
      // White dots hang round the spark, some before the fog, some in it.
      float dots = 0.0;
      for (float number = 0.0; number < DOT_COUNT; number += 1.0) {
        vec4 luck = steadyAt(number * 5.0 + 2.0, floor(seed * 47.0 + 0.005) + 17.0);
        float round = seconds * (0.12 + 0.3 * luck.x) + luck.y * 6.28318;
        vec2 at = vec2(cos(round), sin(round) * (0.45 + 0.55 * luck.z)) * (0.07 + 0.17 * luck.w);
        float size = 0.0035 + 0.004 * luck.z;
        vec2 offset = spot - at;
        dots += exp(-dot(offset, offset) / (size * size));
      }
      layOver(painted, vec3(1.3, 1.9, 2.5), min(dots, 1.0));
      // The spark itself.
      float white = radius + (0.5 - cloud) * 0.045;
      layOver(painted, vec3(0.28, 0.85, 1.7), exp(-white * white * 420.0) * 0.75);
      layOver(painted, vec3(1.8, 2.3, 2.8), min(exp(-white * white * 2300.0) * 1.3, 1.0));
    }
    return painted;
  }
`;

/** Pale crackles that lie flat on the ground or the water, for the pools of light. */
export const MATTERSPARK_GROUND = `
  ${STEADY}
  ${BOLTS}

  // 'spot' in metres from the middle, 'charge' as for the ball.
  vec3 groundCrackle(vec2 spot, vec3 charge, float seed, float seconds, float height) {
    float strength = clamp(0.35 * charge.x + 0.9 * charge.z + charge.y * smoothstep(0.0, 0.3, 1.0 - charge.y), 0.0, 1.0) * (1.0 - smoothstep(0.7, 2.2, height));
    if (strength <= 0.0) {
      return vec3(0.0);
    }
    float line = 0.0;
    float glow = 0.0;
    float fine = max(0.006, fwidth(spot.x + spot.y) * 0.5);
    for (float number = 0.0; number < 3.0; number += 1.0) {
      float clock = seconds * (1.2 + 0.17 * number) + number * 0.33 + seed * 9.0;
      vec4 luck = steadyAt(floor(clock) * 3.0 + number * 11.0, 29.0 + number);
      float life = fract(clock);
      float shine = mix(0.6, smoothstep(0.0, 0.25, life) * (1.0 - smoothstep(0.5, 1.0, life)), uMotion);
      float aim = 6.28318 * luck.x;
      vec2 way = vec2(cos(aim), sin(aim));
      float along = dot(spot, way);
      float beside = dot(spot, vec2(-way.y, way.x));
      float longest = 0.55 + 0.6 * luck.y;
      float body = smoothstep(0.05, 0.2, along) * (1.0 - smoothstep(longest * 0.5, longest, along));
      vec3 bolt = boltAt(vec2(along / 0.13, beside - (luck.z - 0.5) * along * 0.4), floor(clock) * 3.0 + number * 13.0, 0.16, 0.13, fine);
      line = max(line, bolt.x * body * shine);
      glow = max(glow, bolt.y * body * shine);
    }
    return (vec3(0.6, 0.85, 1.1) * line + vec3(0.07, 0.2, 0.55) * glow) * strength;
  }
`;
