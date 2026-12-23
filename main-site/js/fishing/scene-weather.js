// Fishing: rain, wind and lightning for the 3D pond (js/fishing/scene.js).
//
// Water, splashes and water sounds adapted from uwuStack by Augy Studios.
// The drops, their splashes and rings, the gusts and the lightning bolt are
// uwuStack's js/rain.js, ported to the pond: the drops fill a box in front
// of the camera, land on the water inside the pond's oval or on the bank
// outside it, and the bolt comes down far out past the pond.
//
// Rain the way 3D games draw it: every drop a streak, as long as the
// distance it falls in the moment the eye takes it in, thin and faint, lit
// by the sky, and gone the instant it lands, where a splash takes its
// place. Every drop has its own splash: a few droplets thrown up in a tiny
// crown that fall back at once, and on the water a ring spreading from
// where it went in. Nothing is worked out on the CPU: each drop's whole
// life is a function of the clock in the vertex shaders, so thousands cost
// almost nothing. The drops wrap round the edges of their box in the
// world, so they hold still as the camera sways. The wind slants them,
// more in a gust, easing in and dying away.
//
// Lightning the way 3D games draw it: a jagged bolt made by halving its
// line again and again and pushing each middle sideways, less each time,
// with now and then a fork. A thin, white-hot core inside a soft blue glow,
// and it flickers: two to four return strokes down the same channel, a few
// tens of milliseconds apart, each lighting the sky, the light and the rain.
// How bright and when comes from weather.js (flashOf and strikeAt, which
// are uwuStack's).
//
// Quality: high has the most drops, medium half, low fewer still.
// Every drop has its splash. Reduced motion: the rain holds still (a frozen
// picture of rain, no splashes), the bolt and flash still show, as uwuStack.
//
// Vex weather (setVexWeather): at the ponds whose rain is dripping Vex milk
// the same drops are fat, slow blobs of milk with a thread drawn out behind
// them, fewer of them, and they land with a white splash and a white blot.
// There is no bolt there: the pond's own machines spark (scene-sparks.js).
//
// A roof (setRoof): in a cave with ordinary weather only a few drops drip on
// you, and no bolt comes down. The pond shows the rain and the flash outside
// itself. (Vex milk drips from the roof itself, so all of it still falls.)
// Indoors, under a sealed roof, no drop falls at all.
//
// The water's own waves: by default the drops land on a flat pond at the
// water level, inside the bank's oval. Pass the water's surface (scene-
// water.js getSurfaceShader(): { glsl, uniforms }) to land them on exactly
// the waves that are drawn, and on exactly its shore.

/* ------------------------------------------------------------------ */
/* The numbers                                                          */
/* ------------------------------------------------------------------ */

// Drops: how far one may fall before it is let go unseen (metres), how
// long its splash lasts (seconds), how fast it falls (metres a second, a
// real raindrop falls about 9), the length and width of its streak, and
// half the size of the box they fill (metres).
const FALL = 8;
const SPLASH_SECONDS = 0.55;
const FALL_SPEED = 8.5;
const STREAK_LENGTH = 0.32;
const STREAK_WIDTH = 0.0065;
const RAIN_RANGE = 9;
// The box's centre, from the camera: up and forward along the view.
const RAIN_CENTRE_UP = 5;
const RAIN_CENTRE_FORWARD = 8;
// How many drops for each quality, and how many of them splash.
const DROP_COUNTS = { high: 8000, medium: 4000, low: 1500 };
const SPLASH_COUNTS = { high: 8000, medium: 4000, low: 1500 };

// The pond's oval (scene-ponds.js makeGround): the water is inside it, the
// bank (its top at y = 0) outside.
const POND_CENTRE_Z = -24.4;
const POND_HALF_WIDTH = 40;
const POND_HALF_DEPTH = 22;
const BANK_HEIGHT = 0;

// How fast the strongest wind pushes the rain across, in metres a second:
// against the drops' own fall it leans them over by about 30 degrees.
const WIND_SPEED = 5;

// Vex milk against rain: how fast it drips (metres a second), how long and
// wide a drop is with its glow (metres, before each drop's own size), how many
// drops each quality has, how far the wind leans them (a share of the rain's),
// how many times bigger its splashes are, and its colour. On the tiers that are
// tone-mapped at the end, white has to be drawn brighter to come out white.
const MILK_FALL_SPEED = 4.6;
const MILK_LENGTH = 0.2;
const MILK_WIDTH = 0.036;
const MILK_DROP_COUNTS = { high: 2600, medium: 1800, low: 900 };
const MILK_WIND_SHARE = 0.4;
const MILK_SPLASH_SIZE = 1.5;
const MILK_WHITE = [0.95, 1.0, 0.975];
const MILK_BRIGHTNESS_TONE_MAPPED = 1.3;

// How many of the drops come through a roof.
const ROOF_DROP_SHARE = 0.05;

// The bolt: its height before scaling, how far out it comes down (closer
// for a near strike) and how far to the side. It comes down past the hills
// round every pond, so its foot is hidden behind them, as a real far-off
// strike is. Its top reaches this share of the sky the camera sees (a near
// strike a little higher), so the whole upper bolt is always in view, and
// its side offset stays inside this share of the view's half-width.
const BOLT_HEIGHT = 13;
const BOLT_NEAREST = 150;
const BOLT_FURTHEST_EXTRA = 110;
const BOLT_SIDE_SPREAD = 80;
const BOLT_SIDE_GAP = 30;
const BOLT_SKY_SHARE = 0.72;
const BOLT_SKY_SHARE_NEAR = 0.12;
const BOLT_SIDE_LIMIT = 0.75;
// uwuStack's bolt is this many metres away per unit of scale; the ribbon is
// widened to match when the bolt is drawn smaller, so it keeps that width
// on screen.
const BOLT_SCALE_DISTANCE = 21;
// The ponds are ringed by trees, so only the bolt's upper part shows above
// them: it is drawn this much wider again so that part reads at a glance.
const BOLT_WIDEN = 1.4;

// The colours: a cool grey the drops lean to, white for the splashes, and
// the blue-white a strike lights things with.
const RAIN_GREY = [0.62, 0.68, 0.76];
const FLASH_COLOUR = [0.85, 0.88, 1.0];

/* ------------------------------------------------------------------ */
/* Shaders (uwuStack's rain.js, names spelt out)                        */
/* ------------------------------------------------------------------ */

// The pond when no surface is handed in: flat, inside its wobbly oval.
//   rainWaterShift(at, time)   how far the waves have moved the water at a spot
//   rainGroundHeight(at)       the bank's height there, or far below when
//                              the spot is over the water
const FLAT_POND_GLSL = `
  uniform float uShoreSeed;
  vec3 rainWaterShift(vec2 at, float time) {
    return vec3(0.0);
  }
  float rainGroundHeight(vec2 at) {
    vec2 local = vec2(at.x / ${POND_HALF_WIDTH.toFixed(1)}, (-at.y - (${POND_CENTRE_Z.toFixed(2)})) / ${POND_HALF_DEPTH.toFixed(1)});
    float angle = atan(local.y, local.x);
    float wobble = 1.0 + sin(angle * 3.0 + uShoreSeed) * 0.05 + sin(angle * 7.0 + uShoreSeed * 2.0) * 0.025;
    if (length(local) < wobble) {
      return -1000.0;
    }
    return ${BANK_HEIGHT.toFixed(1)};
  }
`;

// The same two for the water's own surface (scene-water.js
// getSurfaceShader): its waves, its shore and the slope of its beach.
function surfaceChunks(surfaceGlsl) {
  return `
  ${surfaceGlsl}
  vec3 rainWaterShift(vec2 at, float time) {
    vec3 waveNormal;
    // The waves keep their own clock, not the rain's.
    return waterSwell(at, uWaterTime, waveNormal);
  }
  float rainGroundHeight(vec2 at) {
    float inward = waterShoreDistance(at);
    if (inward > 0.0) {
      return -1000.0;
    }
    return uWaterLevel + waterShoreGround(inward);
  }
`;
}

// Where a drop is in its life, for both the streaks and the splashes.
// waterGlsl defines rainWaterShift() and rainGroundHeight().
//
// The random spot is where the drop LANDS, and the wind only slants the way
// there. So a gust never drags a splash across the water: the drop, its crown
// and its ring all belong to one spot on the surface and ride the waves with it.
function dropGlsl(waterGlsl) {
  return `
  uniform float uTime;
  uniform vec3 uCentre;
  uniform float uRange;
  uniform float uSpeed;
  uniform vec2 uWind;
  uniform float uLevel;
  uniform vec2 uDeck;
  uniform vec3 uDeckRise;
  uniform vec3 uWings[2];
  uniform float uAmount;
  attribute vec4 aSeed;
  ${waterGlsl}

  const float FALL = ${FALL.toFixed(1)};
  const float SPLASH = ${SPLASH_SECONDS.toFixed(3)};

  // A drop's life this time round:
  //   landing  the spot it lands on, across, before the waves move it
  //   age      seconds since it set off
  //   fallTime seconds it takes to get there
  //   ground   the height of the bank there (or far below, over the water)
  //   onWater  1 into the water, 0 onto the bank, -1 let go unseen
  void dropState(out vec2 landing, out float age, out float fallTime, out float ground, out float onWater) {
    float period = FALL / uSpeed + SPLASH;
    float local = uTime + aSeed.z * period;
    float cycle = floor(local / period);
    age = local - cycle * period;
    // Somewhere new every time round.
    vec2 spread = fract(aSeed.xy + cycle * vec2(0.6180340, 0.7548777));
    float span = 2.0 * uRange;
    vec2 corner = uCentre.xz - uRange;
    landing = corner + mod(spread * span - corner, span);

    float top = uCentre.y;
    ground = rainGroundHeight(landing);
    // On a deck (its far edge and half its width) drops land on the boards.
    // uDeckRise is where a raised walk along its edge starts, how high that is,
    // and how high the wings are.
    if (abs(landing.x) < uDeck.y && landing.y > uDeck.x) {
      ground = 0.0;
      if (landing.y < uDeckRise.x) {
        ground = uDeckRise.y;
      }
    }
    // And on its wings (left, right and far edge), where it runs further out.
    for (int wing = 0; wing < 2; wing++) {
      if (landing.x > uWings[wing].x && landing.x < uWings[wing].y && landing.y > uWings[wing].z) {
        ground = uDeckRise.z;
      }
    }
    float level = uLevel;
    onWater = 1.0;
    if (ground > -999.0) {
      onWater = 0.0;
      level = ground;
    }
    if (level < top - FALL) {
      level = top - FALL;
      onWater = -1.0;
    }
    fallTime = (top - level) / uSpeed;
  }

  // Where that spot is now: on the bank, or on the water and moving with it.
  vec3 landedAt(vec2 landing, float ground, float onWater) {
    if (onWater > 0.5) {
      return vec3(landing.x, uLevel, landing.y) + rainWaterShift(landing, uTime);
    }
    return vec3(landing.x, max(ground, uCentre.y - FALL), landing.y);
  }
`;
}

// The vertex shader of the falling streaks: the shared landing code
// (`common`) and then each drop's fall, stretched along its path.
function streakVertexGlsl(common) {
  return `
  ${common}
  uniform float uLength;
  uniform float uWidth;
  uniform float uPixel;
  uniform float uMilk;
  varying float vAcross;
  varying float vAlong;
  varying float vAlpha;
  void main() {
    vec2 landing;
    float age, fallTime, ground, onWater;
    dropState(landing, age, fallTime, ground, onWater);
    float streakLength = uLength;
    float streakWidth = uWidth;
    if (uMilk > 0.5) {
      // Milk drips in all sizes, from beads to long strings.
      streakLength *= 0.45 + 1.1 * fract(aSeed.w * 57.31);
      streakWidth *= 0.65 + 0.7 * fract(aSeed.w * 23.17);
    }
    // Not falling just now: nothing more to work out.
    if (step(aSeed.w, uAmount) < 0.5 || (age - fallTime) * uSpeed > streakLength) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 target = landedAt(landing, ground, onWater);
    float hit = target.y;
    vec3 velocity = vec3(uWind.x, -uSpeed, uWind.y);
    vec3 direction = normalize(velocity);
    vec2 across = target.xz + uWind * (age - fallTime);
    vec3 head = vec3(across.x, uCentre.y - uSpeed * age, across.y);
    vec3 tail = head - direction * streakLength;
    // Cut off where it lands: the tail follows the head in and is gone.
    head.y = max(head.y, hit);
    tail.y = max(tail.y, hit);
    vec3 middle = mix(head, tail, position.y);
    vec3 toCamera = cameraPosition - middle;
    float distanceAway = length(toCamera);
    vec3 side = normalize(cross(direction, toCamera));
    // Never thinner than a pixel and a bit; past that it fades instead,
    // as a far drop does.
    float width = max(streakWidth, distanceAway * uPixel * mix(1.7, 2.4, uMilk));
    float thinness = streakWidth / width;
    float shown = step(aSeed.w, uAmount);
    // Faded at the box's sides, and right by the camera.
    vec2 offset = abs(across - uCentre.xz) / uRange;
    float edge = 1.0 - smoothstep(0.7, 1.0, max(offset.x, offset.y));
    float near = smoothstep(0.4 + uMilk, 1.4 + uMilk, distanceAway);
    vAlpha = shown * edge * near * thinness * mix(0.7 + 0.6 * fract(aSeed.w * 31.7), 1.0, uMilk);
    vAcross = position.x * 2.0;
    vAlong = position.y;
    vec3 at = middle + side * position.x * width;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;
}

const STREAK_FRAGMENT_GLSL = `
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uFlash;
  uniform float uMilk;
  varying float vAcross;
  varying float vAlong;
  varying float vAlpha;
  // A drop of milk: a round, heavy head with a thread drawn out behind it,
  // white all through, greener toward its rim, in a faint mint glow.
  vec4 milkDrop() {
    float across = abs(vAcross);
    float body = 0.0;
    if (vAlong < 0.12) {
      float below = (0.12 - vAlong) / 0.12;
      body = 0.52 * sqrt(max(0.0, 1.0 - below * below));
    } else {
      body = mix(0.52, 0.1, pow((vAlong - 0.12) / 0.88, 0.55));
    }
    float solid = 1.0 - smoothstep(body * 0.7, body + 0.04, across);
    solid *= 1.0 - smoothstep(0.75, 1.0, vAlong);
    float glow = (1.0 - across) * (1.0 - across) * (1.0 - vAlong) * smoothstep(0.0, 0.1, vAlong) * 0.3;
    float rim = across / max(body, 0.001);
    vec3 colour = mix(uColour, uColour * vec3(0.72, 0.93, 0.85), clamp(rim * rim, 0.0, 1.0) * 0.8);
    colour = mix(vec3(0.6, 1.0, 0.84), colour, solid);
    return vec4(colour * (1.0 + uFlash * 0.5), max(solid * uOpacity, glow) * vAlpha);
  }
  void main() {
    if (uMilk > 0.5) {
      gl_FragColor = milkDrop();
      if (gl_FragColor.a < 0.004) discard;
      #include <colorspace_fragment>
      return;
    }
    float alpha = (1.0 - vAcross * vAcross) * (1.0 - 0.75 * vAlong) * vAlpha * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColour * (1.0 + uFlash * 0.5), alpha);
    #include <colorspace_fragment>
  }
`;

// The vertex shader of the rain splashes: the shared landing code
// (`common`) and then each drop's crown or ring where it lands.
function splashVertexGlsl(common) {
  return `
  ${common}
  attribute float aPart;
  attribute vec2 aCorner;
  uniform float uSplashSize;
  uniform float uMilk;
  varying float vOnBank;
  varying vec2 vUv;
  varying float vSplash;
  varying float vPart;
  varying float vRandom;
  varying float vEdge;
  void main() {
    vec2 landing;
    float age, fallTime, ground, onWater;
    dropState(landing, age, fallTime, ground, onWater);
    float splash = (age - fallTime) / SPLASH;
    float shown = step(0.0, splash) * step(splash, 1.0) * step(aSeed.w, uAmount) * step(0.0, onWater);
    if (shown < 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float size = (0.7 + 0.6 * fract(aSeed.w * 13.7)) * uSplashSize;
    vOnBank = 0.0;
    vec3 place;
    if (aPart < 0.5) {
      // The ring, on the water only. On the bank milk leaves a white blot.
      if (uMilk > 0.5 && onWater < 0.5) {
        vOnBank = 1.0;
      } else {
        shown *= onWater;
      }
      float radius = (0.02 + 0.15 * sqrt(max(splash, 0.0))) * size;
      // Each corner rides the waves itself, so the ring lies on the surface.
      place = landedAt(landing + aCorner * radius, ground, onWater) + vec3(0.0, 0.005, 0.0);
      if (vOnBank > 0.5) {
        place = vec3(landing.x + aCorner.x * 0.022 * size, ground + 0.02, landing.y + aCorner.y * 0.022 * size);
      }
    } else {
      // The crown, stood up to face the camera.
      shown *= step(splash * 2.6, 1.0);
      vec3 base = landedAt(landing, ground, onWater);
      vec2 facing = normalize(cameraPosition.xz - base.xz + 1e-4);
      vec3 side = vec3(-facing.y, 0.0, facing.x);
      place = base + side * aCorner.x * 0.05 * size + vec3(0.0, aCorner.y * 0.07 * size, 0.0);
    }
    vUv = aCorner;
    vSplash = splash;
    vPart = aPart;
    vRandom = aSeed.w;
    // Faded at the box's sides, like the drops.
    vec2 offset = abs(landing - uCentre.xz) / uRange;
    vEdge = 1.0 - smoothstep(0.75, 1.0, max(offset.x, offset.y));
    if (shown > 0.5) {
      gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
    } else {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }
  }
`;
}

const SPLASH_FRAGMENT_GLSL = `
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uFlash;
  uniform float uMilk;
  varying float vOnBank;
  varying vec2 vUv;
  varying float vSplash;
  varying float vPart;
  varying float vRandom;
  varying float vEdge;
  float randomFor(float value) {
    return fract(sin(value * 12.9898 + vRandom * 78.233) * 43758.5453);
  }
  void main() {
    float alpha = 0.0;
    float shade = 1.0;
    if (vPart < 0.5 && vOnBank > 0.5) {
      // A blot of milk, splattered at its edge, soaking away.
      float round = atan(vUv.y, vUv.x);
      float edge = 0.74 + 0.12 * sin(round * 2.0 + vRandom * 61.0) + 0.07 * sin(round * 5.0 + vRandom * 97.0);
      alpha = (1.0 - smoothstep(edge * 0.6, edge, length(vUv))) * (1.0 - vSplash) * 0.9;
    } else if (vPart < 0.5) {
      // A ring: a bright crest with its dark trough just inside, and a
      // fainter crest within once it has spread, as a ripple catches the sky.
      float distanceOut = length(vUv);
      // Squared by hand: pow() of a negative number is undefined.
      float outer = (distanceOut - 0.84) * 11.0;
      float trough = (distanceOut - 0.66) * 10.0;
      float inner = (distanceOut - 0.42) * 12.0;
      float bright = exp(-outer * outer) + exp(-inner * inner) * smoothstep(0.25, 0.6, vSplash) * 0.5;
      float dark = exp(-trough * trough) * 0.55;
      shade = mix(mix(0.3, 0.75, uMilk), 1.0, bright / (bright + dark + 0.0001));
      alpha = (bright + dark) * (1.0 - vSplash) * (1.0 - vSplash) * 0.6;
    } else {
      // Droplets thrown up and out on arcs, falling back as they go, and
      // the drop's own rebound, a little column, at the start.
      float progress = clamp(vSplash * 2.6, 0.0, 1.0);
      for (int index = 0; index < 5; index++) {
        float number = float(index);
        float chance = randomFor(number + 1.0);
        float outward = (number - 2.0) * 0.5 * (0.55 + 0.4 * chance);
        float upward = 0.7 + 0.3 * randomFor(number + 7.0);
        vec2 centre = vec2(outward * progress * 0.9, upward * 2.2 * progress - 2.0 * progress * progress);
        float radius = 0.11 * (1.0 - 0.45 * progress);
        alpha = max(alpha, 1.0 - smoothstep(radius * 0.5, radius, length((vUv - centre) * vec2(1.0, 1.4))));
      }
      float column = (1.0 - smoothstep(0.03, 0.12, abs(vUv.x))) * (1.0 - smoothstep(0.0, 0.08, vUv.y - 0.7 * progress * (1.0 - progress) * 4.0 * 0.5));
      alpha = max(alpha, column * (1.0 - progress));
      alpha *= (1.0 - progress) * 0.8;
    }
    alpha *= uOpacity * vEdge;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(uColour * shade * (1.0 + uFlash * 0.3), alpha);
    #include <colorspace_fragment>
  }
`;

const BOLT_VERTEX_GLSL = `
  attribute float aAcross;
  attribute float aLevel;
  varying float vAcross;
  varying float vLevel;
  void main() {
    vAcross = aAcross;
    vLevel = aLevel;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The core is about a fifth of the ribbon's width; the rest is glow.
const BOLT_FRAGMENT_GLSL = `
  uniform vec3 uCore;
  uniform vec3 uGlow;
  uniform float uBright;
  varying float vAcross;
  varying float vLevel;
  void main() {
    float across = abs(vAcross);
    float core = exp(-across * across * 60.0);
    float glow = exp(-across * across * 4.0);
    vec3 colour = (uCore * core * 4.0 + uGlow * glow * 0.3) * vLevel * min(uBright, 0.75);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

// A repeatable random sequence (0 <= x < 1) from a 32-bit seed, as uwuStack's rain.js.
function seededSequence(seed) {
  let state = seed >>> 0;
  if (state === 0) {
    state = 1;
  }
  return function nextNumber() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// The quality name to use: "high", "medium" or "low".
function cleanQuality(quality) {
  if (quality === "high" || quality === "medium") {
    return quality;
  }
  return "low";
}

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  if (value < low) {
    return low;
  }
  if (value > high) {
    return high;
  }
  return value;
}

// A bolt from the clouds, `height` high, down to 0, in its own x and y:
// midpoint displacement over eight generations, with now and then a fork.
// uwuStack's boltGeometry(), built with plain BufferAttributes. `widen`
// makes the ribbon wider (1 is uwuStack's), for a bolt drawn smaller.
function boltGeometry(THREE, seed, height, widen) {
  const random = seededSequence(seed);
  let segments = [{
    from: [(random() - 0.5) * height * 0.12, height],
    to: [(random() - 0.5) * height * 0.3, 0],
    level: 1,
    width: 1,
  }];
  let offset = height * 0.16;
  for (let generation = 0; generation < 8; generation += 1) {
    const next = [];
    for (const segment of segments) {
      const alongX = segment.to[0] - segment.from[0];
      const alongY = segment.to[1] - segment.from[1];
      let length = Math.hypot(alongX, alongY);
      if (length === 0) {
        length = 1;
      }
      const push = (random() * 2 - 1) * offset * Math.sqrt(segment.width);
      const middle = [
        (segment.from[0] + segment.to[0]) / 2 + (-alongY / length) * push,
        (segment.from[1] + segment.to[1]) / 2 + (alongX / length) * push,
      ];
      next.push({ from: segment.from, to: middle, level: segment.level, width: segment.width });
      next.push({ from: middle, to: segment.to, level: segment.level, width: segment.width });
      // Now and then a fork, off at an angle, dimmer and thinner.
      if (generation >= 1 && generation < 6 && random() < 0.2 * segment.width) {
        let turnSign = 1;
        if (random() < 0.5) {
          turnSign = -1;
        }
        const turn = turnSign * (0.35 + random() * 0.55);
        const forkX = middle[0] - segment.from[0];
        const forkY = middle[1] - segment.from[1];
        const reach = 0.8 + random() * 0.9;
        const end = [
          middle[0] + (forkX * Math.cos(turn) - forkY * Math.sin(turn)) * reach,
          middle[1] + (forkX * Math.sin(turn) + forkY * Math.cos(turn)) * reach,
        ];
        next.push({ from: middle, to: end, level: segment.level * 0.45, width: segment.width * 0.5 });
      }
    }
    segments = next;
    offset = offset * 0.55;
  }

  let widthScale = 1;
  if (Number.isFinite(widen) && widen > 0) {
    widthScale = widen;
  }
  const core = 0.045 * widthScale;
  const positions = [];
  const across = [];
  const levels = [];
  const indices = [];
  for (const segment of segments) {
    const alongX = segment.to[0] - segment.from[0];
    const alongY = segment.to[1] - segment.from[1];
    let length = Math.hypot(alongX, alongY);
    if (length === 0) {
      length = 1;
    }
    const half = core * 6 * Math.max(0.45, segment.width);
    const normalX = (-alongY / length) * half;
    const normalY = (alongX / length) * half;
    // Stretched a little each way so the joints meet.
    const stretchX = (alongX / length) * half * 0.15;
    const stretchY = (alongY / length) * half * 0.15;
    const first = positions.length / 3;
    positions.push(
      segment.from[0] - stretchX + normalX, segment.from[1] - stretchY + normalY, 0,
      segment.from[0] - stretchX - normalX, segment.from[1] - stretchY - normalY, 0,
      segment.to[0] + stretchX + normalX, segment.to[1] + stretchY + normalY, 0,
      segment.to[0] + stretchX - normalX, segment.to[1] + stretchY - normalY, 0,
    );
    across.push(1, -1, 1, -1);
    levels.push(segment.level, segment.level, segment.level, segment.level);
    indices.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("aAcross", new THREE.BufferAttribute(new Float32Array(across), 1));
  geometry.setAttribute("aLevel", new THREE.BufferAttribute(new Float32Array(levels), 1));
  geometry.setIndex(indices);
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The weather layer                                                    */
/* ------------------------------------------------------------------ */

// Adds the rain, splashes and lightning bolt to `scene`. Options:
//   quality          "high", "medium" or "low"
//   waterLevel       the water's height (scene-ponds.js WATER_LEVEL)
//   shoreSeed        the pond's seed, which wobbles its oval shore
//   surface          optional, the water's getSurfaceShader() { glsl,
//                    uniforms }: the drops then land on its waves and shore
//                    (its uniforms are shared, not copied)
// Returns { update, setQuality, setReducedMotion, setShoreSeed, setDeck,
// setVexWeather, bolt, dispose }.
export function createSceneWeather(THREE, scene, options) {
  let given = options;
  if (given === undefined || given === null) {
    given = {};
  }
  let quality = cleanQuality(given.quality);
  let waterLevel = 0;
  if (Number.isFinite(given.waterLevel)) {
    waterLevel = given.waterLevel;
  }
  let waterGlsl = FLAT_POND_GLSL;
  let shared = {};
  if (given.surface && typeof given.surface.glsl === "string" && given.surface.uniforms) {
    waterGlsl = surfaceChunks(given.surface.glsl);
    shared = given.surface.uniforms;
  }
  let shoreSeed = 0;
  if (Number.isFinite(given.shoreSeed)) {
    shoreSeed = given.shoreSeed;
  }
  let isReduced = false;

  const common = dropGlsl(waterGlsl);
  const uniforms = {
    ...shared,
    uTime: { value: 0 },
    uCentre: { value: new THREE.Vector3() },
    uRange: { value: RAIN_RANGE },
    uSpeed: { value: FALL_SPEED },
    uWind: { value: new THREE.Vector2() },
    uLevel: { value: waterLevel },
    uAmount: { value: 0 },
    uShoreSeed: { value: shoreSeed },
    uDeck: { value: new THREE.Vector2() },
    uDeckRise: { value: new THREE.Vector3(-1000, 0, 0) },
    uWings: { value: [new THREE.Vector3(), new THREE.Vector3()] },
    uLength: { value: STREAK_LENGTH },
    uWidth: { value: STREAK_WIDTH },
    uPixel: { value: 0.001 },
    uColour: { value: new THREE.Color(0xdfe8f2) },
    uOpacity: { value: 0.75 },
    uFlash: { value: 0 },
    uMilk: { value: 0 },
    uSplashSize: { value: 1 },
  };
  // The splashes share every drop uniform but have their own colour and opacity.
  const splashUniforms = { ...uniforms, uOpacity: { value: 0.6 }, uColour: { value: new THREE.Color(0xeef6ff) } };

  const seeds = new Float32Array(DROP_COUNTS.high * 4);
  const seedRandom = seededSequence(20261103);
  for (let index = 0; index < seeds.length; index += 1) {
    seeds[index] = seedRandom();
  }
  const seedAttribute = new THREE.InstancedBufferAttribute(seeds, 4);

  // A streak: a strip one unit long, its head at y = 0.
  const streakGeometry = new THREE.InstancedBufferGeometry();
  streakGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0]), 3));
  streakGeometry.setIndex([0, 1, 2, 1, 3, 2]);
  streakGeometry.setAttribute("aSeed", seedAttribute);
  const streakMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: streakVertexGlsl(common),
    fragmentShader: STREAK_FRAGMENT_GLSL,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const streaks = new THREE.Mesh(streakGeometry, streakMaterial);

  // A splash: a flat square for its ring and a standing one for its crown.
  const splashGeometry = new THREE.InstancedBufferGeometry();
  splashGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3));
  splashGeometry.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1, -1, 0, 1, 0, -1, 1, 1, 1]), 2));
  splashGeometry.setAttribute("aPart", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]), 1));
  splashGeometry.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
  splashGeometry.setAttribute("aSeed", seedAttribute);
  const splashMaterial = new THREE.ShaderMaterial({
    uniforms: splashUniforms,
    vertexShader: splashVertexGlsl(common),
    fragmentShader: SPLASH_FRAGMENT_GLSL,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const splashes = new THREE.Mesh(splashGeometry, splashMaterial);

  for (const mesh of [streaks, splashes]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.visible = false;
    scene.add(mesh);
  }

  // The bolt, built afresh for each strike.
  const boltMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uCore: { value: new THREE.Color(1, 1, 1) },
      uGlow: { value: new THREE.Color(0.55, 0.65, 1.0) },
      uBright: { value: 0 },
    },
    vertexShader: BOLT_VERTEX_GLSL,
    fragmentShader: BOLT_FRAGMENT_GLSL,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltMaterial);
  bolt.frustumCulled = false;
  bolt.renderOrder = 1;
  bolt.visible = false;
  scene.add(bolt);
  let boltSeed = null;
  let hasVexWeather = false;
  let hasRoof = false;
  let isRoofSealed = false;

  const rainGrey = new THREE.Color(RAIN_GREY[0], RAIN_GREY[1], RAIN_GREY[2]);
  const white = new THREE.Color(1, 1, 1);
  const milkWhite = new THREE.Color(MILK_WHITE[0], MILK_WHITE[1], MILK_WHITE[2]);
  const flashColour = new THREE.Color(FLASH_COLOUR[0], FLASH_COLOUR[1], FLASH_COLOUR[2]);
  const windNow = new THREE.Vector2();
  const windWanted = new THREE.Vector2();
  const lightningDirection = new THREE.Vector3(0, 0.3, -1).normalize();
  let rainClock = 0;

  // Lights the hemisphere light and dims the sun for the weather, from
  // their pond's own values each frame (so nothing adds up over frames).
  function lightTheScene(frame, cloudiness, wetness, storminess, lit) {
    if (frame.hemisphere && frame.hemisphereBase) {
      frame.hemisphere.color.copy(frame.hemisphereBase.colour);
      frame.hemisphere.intensity = frame.hemisphereBase.intensity * (1 - 0.1 * wetness);
      if (lit > 0) {
        frame.hemisphere.intensity = frame.hemisphere.intensity + 0.8 * lit;
        frame.hemisphere.color.lerp(flashColour, Math.min(1, 0.6 * lit));
      }
    }
    if (frame.sun && frame.sunBase) {
      frame.sun.intensity = frame.sunBase.intensity * (1 - 0.4 * cloudiness - 0.15 * storminess);
    }
  }

  // Each frame. frame = {
  //   snapshot        the weather now (weather.js currentState()), or null
  //   clock           the scene's running clock, seconds
  //   deltaSeconds    seconds since the last frame, 0 to snap the wind
  //   camera          the camera, placed
  //   pixelHeight     the canvas height in device pixels (for thin drops)
  //   horizonColour   the pond's fog colour now, which tints the drops
  //   hemisphere, hemisphereBase { colour, intensity }   optional
  //   sun, sunBase { intensity }                          optional
  // }
  // Returns { flash, lightningGlow, lightningDirection, isRaining }:
  // flash is the strike's brightness (0 to 1.4) and lightningGlow how much
  // it lights the world (flash, more for a near strike), for the sky and
  // the water's look.
  function update(frame) {
    let snapshot = frame.snapshot;
    if (snapshot === null || snapshot === undefined) {
      snapshot = { cloudiness: 0, wetness: 0, storminess: 0, strike: null, flash: 0, wind: { strength: 0, angle: 0, gust: 0 } };
    }
    const wetness = clamp(snapshot.wetness, 0, 1);
    const strike = snapshot.strike;
    let flash = 0;
    if (strike !== null && strike !== undefined) {
      flash = snapshot.flash;
    }
    let deltaSeconds = 0;
    if (Number.isFinite(frame.deltaSeconds)) {
      deltaSeconds = Math.max(0, frame.deltaSeconds);
    }
    if (!isReduced && Number.isFinite(frame.clock)) {
      rainClock = frame.clock;
    }
    const isRaining = wetness > 0.005;
    streaks.visible = isRaining;
    // Reduced motion holds the rain still, and a frozen splash is only a
    // blot, so there are no splashes then.
    splashes.visible = isRaining && !isReduced;

    // The wind, eased into and out of, so nothing swings at once.
    windWanted.set(0, 0);
    const wind = snapshot.wind;
    if (wind) {
      windWanted.set(Math.cos(wind.angle), Math.sin(wind.angle)).multiplyScalar(WIND_SPEED * wind.strength);
    }
    let windBlend = 1;
    if (deltaSeconds > 0) {
      windBlend = 1 - Math.exp(-deltaSeconds * 2.5);
    }
    if (!isReduced) {
      windNow.lerp(windWanted, windBlend);
    }
    uniforms.uWind.value.copy(windNow);
    if (hasVexWeather) {
      // Milk is heavier than rain, so the same wind leans it less.
      uniforms.uWind.value.multiplyScalar(MILK_WIND_SHARE);
    }

    const camera = frame.camera;
    if (isRaining) {
      let dropCount = DROP_COUNTS[quality];
      if (hasVexWeather) {
        dropCount = MILK_DROP_COUNTS[quality];
      } else if (isRoofSealed) {
        dropCount = 0;
      } else if (hasRoof) {
        dropCount = Math.round(dropCount * ROOF_DROP_SHARE);
      }
      streakGeometry.instanceCount = dropCount;
      splashGeometry.instanceCount = Math.min(SPLASH_COUNTS[quality], dropCount);
      uniforms.uTime.value = rainClock;
      uniforms.uAmount.value = wetness;
      uniforms.uLevel.value = waterLevel;
      // How wide one pixel is at a metre's distance.
      let pixelHeight = 1;
      if (frame.pixelHeight > 0) {
        pixelHeight = frame.pixelHeight;
      }
      uniforms.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / pixelHeight;
      uniforms.uCentre.value.set(camera.position.x, camera.position.y + RAIN_CENTRE_UP, camera.position.z - RAIN_CENTRE_FORWARD);
      // A cool grey a shade off the sky's: against a pale sky and water a
      // drop shows darker, as rain does against a bright sky.
      if (frame.horizonColour) {
        uniforms.uColour.value.copy(frame.horizonColour).lerp(rainGrey, 0.5).multiplyScalar(0.8);
        splashUniforms.uColour.value.copy(frame.horizonColour).lerp(white, 0.75);
      }
      uniforms.uFlash.value = flash;
      // Without the high tier's glow, thin drops need more to show.
      if (quality === "high") {
        uniforms.uOpacity.value = 0.75;
      } else {
        uniforms.uOpacity.value = 1;
      }
      if (hasVexWeather) {
        paintMilk();
      }
    }

    let lit = 0;
    if (flash > 0 && strike) {
      lit = flash * (0.5 + 0.5 * strike.near);
    }
    lightTheScene(frame, clamp(snapshot.cloudiness, 0, 1), wetness, clamp(snapshot.storminess, 0, 1), lit);

    bolt.visible = Boolean(strike) && flash > 0.001 && !hasVexWeather && !hasRoof;
    if (bolt.visible) {
      const placing = placeBolt(camera, strike);
      if (strike.seed !== boltSeed) {
        boltSeed = strike.seed;
        bolt.geometry.dispose();
        bolt.geometry = boltGeometry(THREE, strike.seed, BOLT_HEIGHT, placing.widen);
      }
      const far = placing.far;
      const side = placing.side;
      bolt.position.set(camera.position.x + side, placing.baseY, camera.position.z - far);
      bolt.scale.setScalar(placing.scale);
      bolt.lookAt(camera.position.x, bolt.position.y, camera.position.z);
      boltMaterial.uniforms.uBright.value = flash * (0.55 + 0.45 * strike.near);
      lightningDirection.set(side, far * 0.3, -far).normalize();
    }
    return { flash, lightningGlow: lit, lightningDirection, isRaining };
  }

  // Vex milk is white and lets nothing through, whatever the sky's colour.
  function paintMilk() {
    let brightness = 1;
    if (quality !== "low") {
      brightness = MILK_BRIGHTNESS_TONE_MAPPED;
    }
    uniforms.uColour.value.copy(milkWhite).multiplyScalar(brightness);
    splashUniforms.uColour.value.copy(uniforms.uColour.value);
    uniforms.uOpacity.value = 0.96;
  }

  // Where the bolt goes for `strike`: far out past the pond, the way the
  // camera looks, off to one side but inside the view, and tall enough to
  // reach most of the way up the sky the camera sees, never past its top.
  // Returns { far, side, baseY, scale, widen }.
  function placeBolt(camera, strike) {
    const far = BOLT_NEAREST + BOLT_FURTHEST_EXTRA * (1 - strike.near);
    const halfVertical = (camera.fov * Math.PI) / 360;
    const halfHorizontal = Math.atan(Math.tan(halfVertical) * camera.aspect);
    // The view's top edge, as an angle above level.
    const skyAngle = Math.max(0.05, camera.rotation.x + halfVertical);
    const topAngle = skyAngle * (BOLT_SKY_SHARE + BOLT_SKY_SHARE_NEAR * strike.near);
    const baseY = waterLevel - 1;
    const topY = camera.position.y + far * Math.tan(topAngle);
    const scale = Math.max(0.1, (topY - baseY) / BOLT_HEIGHT);
    // A narrow (portrait) view has less room to the side.
    let narrow = 1;
    if (camera.aspect < 1) {
      narrow = Math.max(0.5, camera.aspect);
    }
    let sideSign = Math.sign(strike.side);
    if (sideSign === 0) {
      sideSign = 1;
    }
    const limit = far * Math.tan(halfHorizontal) * BOLT_SIDE_LIMIT;
    const side = clamp((strike.side * BOLT_SIDE_SPREAD + sideSign * BOLT_SIDE_GAP) * narrow, -limit, limit);
    const widen = Math.max(1, far / BOLT_SCALE_DISTANCE / scale) * BOLT_WIDEN;
    return { far, side, baseY, scale, widen };
  }

  return {
    update,
    // Switches the number of drops and splashes.
    setQuality(value) {
      quality = cleanQuality(value);
    },
    // Reduced motion: the rain holds still and has no splashes.
    setReducedMotion(flag) {
      isReduced = flag === true;
    },
    // The pond's seed, which wobbles its shore (scene-ponds.js makeGround).
    setShoreSeed(seed) {
      if (Number.isFinite(seed)) {
        uniforms.uShoreSeed.value = seed;
      }
    },
    // The deck the player stands on, a pond's `deck` setting: undefined for none.
    setDeck(deck) {
      if (deck === undefined) {
        uniforms.uDeck.value.set(0, 0);
      } else {
        uniforms.uDeck.value.set(deck.farZ + 0.2, deck.halfWidth);
      }
      uniforms.uDeckRise.value.set(-1000, 0, 0);
      if (deck !== undefined && deck.rise !== undefined) {
        uniforms.uDeckRise.value.fromArray(deck.rise);
      }
      const wings = uniforms.uWings.value;
      for (let index = 0; index < wings.length; index += 1) {
        wings[index].set(0, 0, 0);
        if (deck !== undefined && deck.wings !== undefined) {
          wings[index].fromArray(deck.wings[index]);
        }
      }
    },
    // In a cave only a few raindrops come through the roof, and no bolt does.
    // Under a sealed roof (`isSealed`) none does.
    setRoof(isUnderRoof, isSealed) {
      hasRoof = isUnderRoof === true;
      isRoofSealed = isSealed === true;
    },
    // At a pond with Vex weather the rain is dripping Vex milk, and no bolt
    // comes down from the sky (the pond's own machines spark instead).
    setVexWeather(flag) {
      hasVexWeather = flag === true;
      uniforms.uSpeed.value = FALL_SPEED;
      uniforms.uLength.value = STREAK_LENGTH;
      uniforms.uWidth.value = STREAK_WIDTH;
      uniforms.uSplashSize.value = 1;
      uniforms.uMilk.value = 0;
      splashUniforms.uOpacity.value = 0.6;
      if (hasVexWeather) {
        uniforms.uSpeed.value = MILK_FALL_SPEED;
        uniforms.uLength.value = MILK_LENGTH;
        uniforms.uWidth.value = MILK_WIDTH;
        uniforms.uSplashSize.value = MILK_SPLASH_SIZE;
        uniforms.uMilk.value = 1;
        splashUniforms.uOpacity.value = 0.95;
      }
    },
    bolt,
    // Takes everything out of the scene and frees it. Safe twice.
    dispose() {
      for (const mesh of [streaks, splashes, bolt]) {
        scene.remove(mesh);
      }
      streakGeometry.dispose();
      splashGeometry.dispose();
      bolt.geometry.dispose();
      streakMaterial.dispose();
      splashMaterial.dispose();
      boltMaterial.dispose();
    },
  };
}

// Hands the weather to the parts other builders own, behind one function so
// the scene needs a single call each frame. Every call is skipped when that
// part does not have it (yet):
//   pond.setWeatherLook({ cloudiness, wetness, storminess, lightningGlow,
//     lightningDirection, gust })
//     greys and darkens the sky, fog, light and water; lights the sky in a
//     flash. Its gust is the whole wind, which sways the plants
//   water.setRainLevel(wetness)   how much rain falls on the water (0 to 1)
//   water.setWeather({ wetness, storm, gust, flash, flashNear })
//     the water's own weather look: rougher in a storm, lit by a strike
// pond and water may be null.
export function applyWeatherToPond({ pond, water, snapshot, layerResult }) {
  let cloudiness = 0;
  let wetness = 0;
  let storm = 0;
  let gust = 0;
  let sway = 0;
  let flash = 0;
  let flashNear = 0;
  if (snapshot) {
    cloudiness = snapshot.cloudiness;
    wetness = snapshot.wetness;
    storm = snapshot.storminess;
    if (snapshot.wind) {
      gust = snapshot.wind.gust;
      sway = snapshot.wind.strength;
    }
    if (snapshot.strike) {
      flash = snapshot.flash;
      flashNear = snapshot.strike.near;
    }
  }
  let lightningGlow = 0;
  let lightningDirection = null;
  if (layerResult) {
    lightningGlow = layerResult.lightningGlow;
    lightningDirection = layerResult.lightningDirection;
  }
  if (pond && typeof pond.setWeatherLook === "function") {
    pond.setWeatherLook({ cloudiness, wetness, storminess: storm, lightningGlow, lightningDirection, gust: sway });
  }
  if (water && typeof water.setRainLevel === "function") {
    water.setRainLevel(wetness);
  }
  if (water && typeof water.setWeather === "function") {
    water.setWeather({ wetness, storm, gust, flash, flashNear });
  }
}
