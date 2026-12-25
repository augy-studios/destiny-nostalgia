// orbs-shaders.js: how the glowing orbs of Explore are painted. Only the
// shader texts; orbs.js builds the meshes and moves them. The trails are in
// orbs-trails.js. The orbs are our own
// design, but for Arc, which looks like Matterspark (orbs-matterspark.js): a ball of clear glass with a small star in it, lit wisps drifting
// round the star, sparks circling outside, and a small habit per colour.
//
// Every orb is one instance with three attributes:
//   placeShare  x, y, z from the eye (small numbers, so nothing trembles when
//               somebody is 100 km out), and how far it has faded in (0 to 1)
//   look        colour index, party ring 0 or 1, its own random number, 1 for
//               your own light (smaller and softer, it lies right before you)
//   ground      height of the surface below it minus its own height, kind
//               (0 nothing, 1 land, 2 water), slope along x, slope along z
// and two that only Arc uses, 0 for all others:
//   charge      how wild it is, its burst, its bolt to the ground (0 to 1)
//   heading     the way it flies, one metre long

import { ARC, MATTERSPARK_BALL, MATTERSPARK_GROUND } from "./orbs-matterspark.js";

export const SHARED = `
  uniform float uSeconds;
  uniform float uMotion;

  float chance(float seed) {
    return fract(sin(seed * 127.1) * 43758.5453);
  }

  float grain(vec2 place) {
    vec2 cell = floor(place);
    vec2 inside = fract(place);
    inside = inside * inside * (3.0 - 2.0 * inside);
    float lower = mix(chance(cell.x + cell.y * 57.0), chance(cell.x + 1.0 + cell.y * 57.0), inside.x);
    float upper = mix(chance(cell.x + (cell.y + 1.0) * 57.0), chance(cell.x + 1.0 + (cell.y + 1.0) * 57.0), inside.x);
    return mix(lower, upper, inside.y);
  }

  // How much of what lies behind is covered by this much light. In front of a
  // bright sky, light that is only added turns white and loses its colour.
  float coverOf(vec3 light) {
    return clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
  }

  bool isColour(float index, float wanted) {
    return abs(index - wanted) < 0.5;
  }

  // Prismatic turns slowly through pinks, violets and blues, never green or
  // yellow, so it isn't mistaken for another colour.
  vec3 prismatic(float turn) {
    vec3 wave = 0.5 + 0.5 * cos(6.2832 * (turn + vec3(0.0, 0.42, 0.72)));
    return vec3(0.34, 0.13, 0.62) + vec3(0.66, 0.30, 0.38) * wave;
  }

  // The colour of the glow, as light (not as a screen colour).
  vec3 glowColour(float index, float seed, float shift) {
    if (index < 0.5) { return vec3(1.0, 0.25, 0.045); }
    if (index < 1.5) { return vec3(0.09, 0.5, 1.0); }
    if (index < 2.5) { return vec3(0.38, 0.13, 1.0); }
    if (index < 3.5) { return vec3(0.07, 0.24, 1.0); }
    if (index < 4.5) { return vec3(0.05, 0.86, 0.25); }
    if (index < 5.5) { return prismatic(seed + shift + uSeconds * 0.045 * uMotion); }
    return vec3(1.0, 0.74, 0.36);
  }
`;

const INSTANCE = `
  attribute vec4 placeShare;
  attribute vec4 look;
  attribute vec4 ground;
  uniform vec3 uOrigin;
`;

export const TONE = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

/* The star in the middle: a tiny round ball, white with a coloured rim. */

export const CORE_VERTEX = `
  ${INSTANCE}
  varying vec3 vNormal;
  varying vec3 vToEye;
  varying vec4 vLook;
  void main() {
    // Never smaller than a pixel or two, so a far orb still twinkles. A fading
    // one shrinks away: the halo has a soft core of its own that stays.
    float size = max(0.04, length(placeShare.xyz) * 0.0026) * smoothstep(0.55, 1.0, placeShare.w);
    if (abs(look.x - ${ARC}.0) < 0.5) {
      // The spark of Arc is smaller: its cloud glows round it.
      size = max(size * 0.45, min(size, length(placeShare.xyz) * 0.0026));
    }
    vec3 fromEye = placeShare.xyz + position * size;
    vNormal = normal;
    vToEye = -fromEye;
    vLook = look;
    gl_Position = projectionMatrix * viewMatrix * vec4(uOrigin + fromEye, 1.0);
  }
`;

export const CORE_FRAGMENT = `
  ${SHARED}
  varying vec3 vNormal;
  varying vec3 vToEye;
  varying vec4 vLook;
  void main() {
    float facing = clamp(dot(normalize(vNormal), normalize(vToEye)), 0.0, 1.0);
    vec3 glow = glowColour(vLook.x, vLook.z, vNormal.y * 0.12);
    vec3 colour = mix(glow * 1.5 + 0.12, glow * 0.35 + 2.5, smoothstep(0.15, 0.85, facing));
    if (isColour(vLook.x, ${ARC}.0)) {
      // White-hot, without a coloured rim.
      colour = mix(vec3(0.75, 1.35, 1.6), vec3(2.3, 2.6, 2.7), smoothstep(0.05, 0.7, facing));
    }
    gl_FragColor = vec4(colour, 1.0);
    ${TONE}
  }
`;

/* The halo: a square that always faces you, with the glow painted on it. */

export const HALO_VERTEX = `
  ${INSTANCE}
  attribute vec3 charge;
  attribute vec3 heading;
  varying vec3 vCharge;
  varying vec2 vHeading;
  uniform float uSize;
  varying vec2 vSpot;
  varying vec4 vLook;
  varying float vShare;
  varying float vAbove;
  varying float vFar;
  void main() {
    float away = length(placeShare.xyz);
    // From 20 m on it keeps its size on the screen, so friends are easy to
    // find; very far away it fades out.
    float grown = max(1.0, away * 0.05);
    vec4 middle = viewMatrix * vec4(uOrigin + placeShare.xyz, 1.0);
    // A little towards the eye, so the glow lies softly over the core's edge.
    middle.xyz *= 1.0 - min(0.4, 0.17 * grown / max(away, 0.05));
    vec2 corner = position.xy * uSize * grown;
    vec3 upInView = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vSpot = position.xy * uSize;
    vCharge = charge;
    // The way it flies, as seen on the picture.
    vHeading = (viewMatrix * vec4(heading, 0.0)).xy * min(charge.x * 1.4, 1.0);
    vLook = look;
    vShare = placeShare.w * (1.0 - smoothstep(2400.0, 3000.0, away));
    vFar = smoothstep(7.0, 30.0, away);
    vAbove = 1.0;
    if (ground.y > 0.5) {
      vAbove = (dot(vec3(corner, 0.0), upInView) - ground.x) / grown;
    }
    gl_Position = projectionMatrix * vec4(middle.xy + corner, middle.z, 1.0);
  }
`;

export const HALO_FRAGMENT = `
  ${SHARED}
  uniform float uSize;
  uniform float uStrength;
  varying vec2 vSpot;
  varying vec4 vLook;
  varying float vShare;
  varying float vAbove;
  varying float vFar;
  varying vec3 vCharge;
  varying vec2 vHeading;
  const float BALL_RADIUS = 0.17;

  ${MATTERSPARK_BALL}

  // A thin bright line where 'away' is 0.
  float thread(float away, float width) {
    return width * width / (away * away + width * width);
  }

  // Wisps of light on a ball: thin bright bands that drift and fold.
  float wispsOn(vec3 place, float seconds) {
    vec2 folded = place.xy * 1.7 + place.z * vec2(1.1, -0.8);
    folded += (vec2(grain(folded * 1.3 + seconds * 0.21), grain(folded * 1.3 + 19.0 - seconds * 0.17)) - 0.5) * 1.5;
    float band = 1.0 - abs(grain(folded * 1.6 + vec2(seconds * 0.12, 7.0)) * 2.0 - 1.0);
    return band * band * band * band;
  }

  void main() {
    float radius = length(vSpot);
    float edge = clamp(1.0 - radius / uSize, 0.0, 1.0);
    if (edge <= 0.0 || vShare <= 0.0) {
      discard;
    }
    float index = vLook.x;
    float seed = vLook.z;
    float seconds = uSeconds * uMotion + seed * 40.0;
    float angle = atan(vSpot.y, vSpot.x);
    vec3 glow = glowColour(index, seed, radius * 0.35);

    // What all orbs share: a hot middle, a body of glow and a wide faint air.
    float breath = 1.0 + 0.06 * sin(seconds * 1.3) * uMotion;
    float reach = radius;
    vec3 extra = vec3(0.0);
    float shade = 0.0;

    #ifdef HAS_DETAIL
    float near = 1.0 - vFar;
    if (isColour(index, 0.0)) {
      // Solar: the glow licks upwards and flickers, warmer near the middle.
      float lick = grain(vec2(vSpot.x * 9.0 + seed * 9.0, vSpot.y * 5.0 - seconds * 1.9));
      lick += 0.5 * grain(vec2(vSpot.x * 19.0, vSpot.y * 11.0 - seconds * 3.4));
      float rising = smoothstep(-0.25, 0.35, vSpot.y);
      reach *= 1.08 - clamp(lick - 0.6, -0.4, 0.5) * (0.3 + 0.7 * rising) * (1.0 - smoothstep(0.2, 0.62, radius));
      breath *= 0.94 + 0.12 * grain(vec2(seconds * 3.1, seed * 30.0));
      extra += vec3(1.0, 0.42, 0.08) * exp(-reach * 11.0) * smoothstep(0.12, 0.2, radius) * 1.3;
    } else if (isColour(index, 1.0)) {
      // Arc is painted further down.
      extra = vec3(0.0);
    } else if (isColour(index, 2.0)) {
      // Void: slow arms winding in, round a darker ring.
      float arms = sin(angle * 2.0 + log(radius + 0.03) * 5.5 + seconds * 1.1);
      float ring = smoothstep(0.1, 0.2, radius) * (1.0 - smoothstep(0.3, 0.62, radius));
      reach *= 1.0 - 0.15 * arms * ring;
      shade = ring * (0.3 - 0.16 * arms) * near;
      extra += vec3(0.62, 0.24, 1.0) * smoothstep(0.35, 1.0, arms) * ring * 0.3 * near;
    } else if (isColour(index, 3.0)) {
      // Stasis: still and cold, with small six-pointed glints that come and go.
      for (float number = 0.0; number < 4.0; number += 1.0) {
        float clock = seconds * 0.42 + number * 0.25;
        float turn = floor(clock);
        float life = fract(clock);
        float aim = 6.2832 * chance(turn * 3.0 + number * 17.0 + floor(seed * 89.0));
        float reachOut = 0.15 + 0.2 * chance(turn * 5.0 + number * 3.0);
        vec2 offset = vSpot - reachOut * vec2(cos(aim), sin(aim));
        float glint = thread(offset.x, 0.0045);
        glint += thread(dot(offset, vec2(0.5, 0.866)), 0.0045);
        glint += thread(dot(offset, vec2(0.5, -0.866)), 0.0045);
        float shine = sin(3.1416 * life);
        extra += vec3(0.6, 0.8, 1.0) * glint * exp(-length(offset) * 34.0) * shine * shine * 2.2 * near;
      }
      float facet = abs(sin(angle * 3.0 + seed * 6.0));
      reach *= 1.06 - 0.13 * facet * smoothstep(0.08, 0.2, radius);
    } else if (isColour(index, 4.0)) {
      // Strand: three fine threads looping round the core.
      for (float number = 0.0; number < 3.0; number += 1.0) {
        float lean = number * 1.0472 + seed * 6.0 + seconds * (0.16 + number * 0.05);
        vec2 turned = vec2(cos(lean) * vSpot.x + sin(lean) * vSpot.y, cos(lean) * vSpot.y - sin(lean) * vSpot.x);
        turned.y *= 2.5;
        float roundTheLoop = atan(turned.y, turned.x);
        float wave = 0.3 + 0.022 * sin(roundTheLoop * 5.0 + seconds * 1.7 + number * 2.0);
        float bright = 0.45 + 0.55 * sin(roundTheLoop + seconds * 1.4 + number * 2.1);
        extra += vec3(0.24, 1.0, 0.48) * thread(length(turned) - wave, 0.009) * bright * bright * 1.0 * near;
      }
    } else if (isColour(index, 5.0)) {
      // Prismatic: its colours lie in petals that turn round the middle.
      glow = mix(glow, prismatic(seed + angle * 0.3183 + seconds * 0.045), smoothstep(0.06, 0.24, radius) * 0.8);
      extra += prismatic(seed + 0.35 - angle * 0.3183 + seconds * 0.03) * thread(radius - 0.27, 0.02) * 0.3 * near;
    } else {
      // Light: calm. One soft ring opens slowly like a breath and is gone.
      float opening = fract(seconds * 0.16);
      float ring = thread(radius - 0.12 - opening * 0.34, 0.016 + opening * 0.03);
      extra += vec3(1.0, 0.9, 0.7) * ring * sin(3.1416 * opening) * 0.22 * near * uMotion;
      breath = 1.0 + 0.04 * sin(seconds * 0.8) * uMotion;
    }
    #endif

    // Far off only a soft star is left of it, close up it is a ball of glass.
    float falling = edge * edge * (3.0 - 2.0 * edge);
    float air = exp(-radius * 3.0) * 0.16;
    float farHot = exp(-radius * radius * 95.0);
    float farBody = exp(-reach * 7.5);
    vec3 farColour = glow * (farBody * 1.25 + air) * breath;
    farColour += (glow * 0.25 + 1.0) * farHot * 1.7 + (glow + 0.25) * exp(-radius * radius * 48.0) * 0.8;
    float farCover = clamp(farBody * 0.9 + farHot, 0.0, 0.95);

    vec3 colour;
    float cover;
    if (isColour(index, ${ARC}.0)) {
      // Arc has no ball of glass: it is a spark in a torn teal veil.
      vec4 painted = paintMatterspark(vSpot, seed, seconds, vHeading, vCharge);
      colour = mix(painted.rgb, farColour, vFar);
      cover = mix(painted.a, farCover, vFar);
      // A burst reaches farther than the glow.
      falling = mix(smoothstep(0.0, 0.25, edge), falling, vFar);
    } else {
      vec2 onBall = vSpot / BALL_RADIUS;
      float squared = min(dot(onBall, onBall), 1.0);
      vec3 facing = vec3(onBall, sqrt(1.0 - squared));
      float soft = clamp(fwidth(radius), 0.004, 0.05);
      float inBall = 1.0 - smoothstep(BALL_RADIUS - soft, BALL_RADIUS + soft, radius);
      float rim = pow(1.0 - facing.z, 2.2);
      float wisps = 0.25;
      #ifdef HAS_DETAIL
      // The near and the far side of the ball turn past each other.
      float turning = seconds * 0.35;
      vec2 swing = vec2(cos(turning), sin(turning));
      vec3 front = vec3(facing.x * swing.x + facing.z * swing.y, facing.y, facing.z * swing.x - facing.x * swing.y);
      vec3 back = vec3(facing.x * swing.x - facing.z * swing.y, facing.y, -facing.z * swing.x - facing.x * swing.y);
      wisps = wispsOn(front + seed * 9.0, seconds) + 0.45 * wispsOn(back * 1.2 + seed * 5.0, seconds);
      #endif
      float star = exp(-radius * radius * 520.0);
      vec3 pale = mix(glow, vec3(1.0), 0.32);
      vec3 ball = glow * (0.2 + 0.75 * exp(-radius * 11.0)) + mix(glow, pale, wisps) * wisps * 0.85;
      ball += pale * (rim * 0.95 + exp(-radius * 26.0) * 0.6) + (glow * 0.2 + 1.0) * star * 2.0;
      // The sky's light on the glass: a small bright spot, high on one side.
      ball += vec3(0.75) * smoothstep(0.955, 0.995, dot(facing, vec3(-0.42, 0.58, 0.698)));
      float past = max(reach - BALL_RADIUS * 0.94, 0.0);
      vec3 round = glow * (exp(-past * 13.0) * 0.62 + air * 1.2);
      #ifdef HAS_DETAIL
      // Sparks circling it, each on a tilted ring of its own.
      for (float number = 0.0; number < 5.0; number += 1.0) {
        float along = seconds * (0.5 + 0.11 * number) + number * 2.4 + seed * 6.0;
        float lean = number * 1.257 + seed * 3.0;
        float ringSize = 0.25 + 0.028 * number;
        vec2 onRing = vec2(cos(along), sin(along) * 0.36) * ringSize;
        vec2 offset = vSpot - vec2(cos(lean) * onRing.x - sin(lean) * onRing.y, sin(lean) * onRing.x + cos(lean) * onRing.y);
        float depth = -sin(along);
        float isSeen = max(1.0 - inBall, smoothstep(-0.1, 0.1, depth));
        float spark = exp(-dot(offset, offset) * (9000.0 - 3500.0 * depth)) * 1.6 + exp(-length(offset) * 48.0) * 0.3;
        extra += pale * spark * isSeen * (0.75 + 0.25 * depth) * near;
      }
      #endif
      colour = mix(mix(round, ball, inBall) * breath, farColour, vFar) + extra;
      cover = mix(mix(exp(-past * 13.0) * 0.4, 0.5 + 0.3 * rim, inBall), farCover, vFar);
      cover = clamp(cover + shade * (1.0 - inBall), 0.0, 0.95);
    }

    // Members of your party wear a thin ring.
    if (vLook.y > 0.5) {
      float width = mix(0.006, 0.03, vFar);
      float ring = thread(radius - 0.43, width) * smoothstep(0.06, 0.0, abs(radius - 0.43) - 0.05);
      colour += (glow * 0.6 + 0.4) * ring * 0.5;
      cover = max(cover, ring * 0.45);
    }

    // The water or the ground swallows the lower part without a hard line.
    float shown = falling * vShare * smoothstep(mix(-0.03, 0.0, vFar), mix(0.06, 0.22, vFar), vAbove);
    // Arc is painted as cloth that lies over what is behind it. Its colours are
    // toned as they are and thinned afterwards, or they would turn too pale.
    float thinned = 1.0;
    if (isColour(index, ${ARC}.0)) {
      thinned = mix(clamp(cover, 0.02, 1.0), 1.0, vFar);
    }
    gl_FragColor = vec4(colour * uStrength / thinned, 1.0);
    ${TONE}
    gl_FragColor.rgb *= thinned;
    cover = max(cover, coverOf(gl_FragColor.rgb) * 0.96);
    gl_FragColor = vec4(gl_FragColor.rgb * shown, cover * shown);
  }
`;

/* The light an orb throws on the ground or the water under it. */

export const POOL_VERTEX = `
  ${INSTANCE}
  attribute vec3 charge;
  varying vec3 vCharge;
  varying vec2 vSpot;
  varying vec4 vLook;
  varying vec2 vToEye;
  varying float vShare;
  varying float vHeight;
  varying float vIsWater;
  varying float vSize;
  varying vec2 vWorld;
  void main() {
    float height = max(0.0, -ground.x);
    vec2 toEye = -placeShare.xz;
    float away = max(length(toEye), 0.001);
    vToEye = toEye / away;
    vIsWater = step(1.5, ground.y);
    float eyeHeight = max(0.05, -placeShare.y + height);
    // Over water the light lies where a mirror would show it: nearer to you.
    float slide = vIsWater * min(away * height / (height + eyeHeight), 4.0);
    float size = (1.5 + 0.35 * min(height, 3.0) + vIsWater * 0.9) * (1.0 - 0.3 * look.w);
    vSize = size;
    vec2 offset = position.xy * size;
    vec2 middle = placeShare.xz + vToEye * slide;
    float rise = ground.x + 0.035 + min(away * 0.0015, 0.2);
    rise += dot(offset, ground.zw) * (1.0 - vIsWater);
    vec3 fromEye = vec3(middle.x + offset.x, placeShare.y + rise, middle.y + offset.y);
    // The light lies flat, but the water under it heaves. Where a wave rises
    // through it, it would be cut off along a sharp line, so on water it is
    // tested as if it lay this share of the way from the eye.
    float nearer = max(max(1.0 - 0.3 / eyeHeight, 1.0 - 1.5 / max(away, 0.1)), 0.5);
    nearer = mix(1.0, nearer, vIsWater);
    vSpot = offset;
    vCharge = charge;
    vLook = look;
    vHeight = height;
    vWorld = uOrigin.xz + fromEye.xz;
    vShare = placeShare.w * step(0.5, ground.y) * (1.0 - smoothstep(60.0, 110.0, away));
    vShare *= 1.0 - smoothstep(2.5, 7.0, height) * (1.0 - vIsWater * 0.3);
    vShare *= step(-0.8, -ground.x);
    if (vShare <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    } else {
      gl_Position = projectionMatrix * viewMatrix * vec4(uOrigin + fromEye, 1.0);
      gl_Position.z += projectionMatrix[3][2] * (1.0 / nearer - 1.0);
    }
  }
`;

export const POOL_FRAGMENT = `
  ${SHARED}
  uniform float uStrength;
  varying vec2 vSpot;
  varying vec4 vLook;
  varying vec2 vToEye;
  varying float vShare;
  varying float vHeight;
  varying float vIsWater;
  varying float vSize;
  varying vec2 vWorld;
  varying vec3 vCharge;

  ${MATTERSPARK_GROUND}

  void main() {
    vec3 glow = glowColour(vLook.x, vLook.z, 0.1);
    float radius = length(vSpot);
    float light;
    float edge = clamp(1.0 - radius / vSize, 0.0, 1.0);
    if (vIsWater > 0.5) {
      float along = dot(vSpot, vToEye);
      float across = dot(vSpot, vec2(-vToEye.y, vToEye.x));
      float seconds = uSeconds * uMotion;
      float shimmer = 0.4;
      #ifdef HAS_DETAIL
      // Fine bright threads, as light makes in moving water. The two layers
      // lie across each other, or the squares of the noise would show.
      vec2 bent = vWorld + (vec2(grain(vWorld * 1.9 + seconds * 0.31), grain(vWorld * 1.9 + 31.0 - seconds * 0.27)) - 0.5) * 0.7;
      float first = 1.0 - abs(grain(mat2(0.8, 0.6, -0.6, 0.8) * bent * 5.2 + seconds * 0.5) * 2.0 - 1.0);
      float second = 1.0 - abs(grain(mat2(0.6, -0.8, 0.8, 0.6) * bent * 7.9 - seconds * 0.6) * 2.0 - 1.0);
      shimmer = first * second;
      shimmer = shimmer * shimmer * 1.5;
      across += (first - 0.5) * 0.2;
      #endif
      float streak = exp(-across * across * 22.0) * exp(-abs(along) * mix(0.9, 1.7, step(along, 0.0)));
      light = streak * (0.45 + 1.1 * shimmer) + exp(-radius * 2.1) * (0.3 + 0.7 * shimmer);
      light *= 0.75 / (1.0 + vHeight * 0.35);
    } else {
      // The light of a small lamp at this height, on a flat floor.
      float lamp = max(vHeight, 0.25);
      float square = radius * radius + lamp * lamp;
      light = 0.16 * lamp / (square * sqrt(square));
      light = light / (1.0 + light * 0.9);
    }
    float shown = edge * edge * vShare * (1.0 - 0.68 * vLook.w);
    vec3 painted = glow * light;
    if (isColour(vLook.x, ${ARC}.0)) {
      // Blue-white light, with thin pale crackles that lie flat in it.
      painted = vec3(0.16, 0.5, 0.88) * light;
      painted += groundCrackle(vSpot, vCharge, vLook.z, uSeconds * uMotion, vHeight);
    }
    gl_FragColor = vec4(painted * uStrength, 1.0);
    ${TONE}
    gl_FragColor = vec4(gl_FragColor.rgb * shown, coverOf(gl_FragColor.rgb) * 0.7 * shown);
  }
`;
