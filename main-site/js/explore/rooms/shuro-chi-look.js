// Explore: how the First Spire looks (see shuro-chi.js): what each kind of stone
// is like, the low warm light and its shade, the haze, the sky and the sea of
// mist. One shader draws all the solid things, one the leaves.
//
// The light stands still, so its shade is drawn into one picture when the place
// opens, and only read after that.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { DRUM, FORECOURT, GATE, MIST_HEIGHT, PERGOLAS, PLATE_STEP, SUN, isInHole } from "./shuro-chi-plan.js";
import { PLAN_HALF } from "./shuro-chi-paint.js";

// Writes a number, or a row of them, for a shader.
function digits(value) {
  return value.toFixed(4);
}
function vector(values) {
  return `vec3(${values.map(digits).join(", ")})`;
}

// The place of something that stands on the plan.
function flat(place) {
  return `vec2(${digits(place.x)}, ${digits(place.z)})`;
}

// What the picture of the shade covers: a ball round this middle, in metres.
const SHADE_MIDDLE = [-6, 12, -12];
const SHADE_REACH = 104;

// The three ways of the light's own picture: along x, along y, and away from it.
function shadeWays() {
  const long = Math.hypot(...SUN);
  const back = SUN.map((part) => {
    return part / long;
  });
  const flat = Math.hypot(back[0], back[2]);
  const side = [back[2] / flat, 0, -back[0] / flat];
  const up = [back[1] * side[2], back[2] * side[0] - back[0] * side[2], -back[1] * side[0]];
  return { side, up, back };
}
const WAYS = shadeWays();

const SHADE_PLACE = `
  // Where a point is in the picture of the shade: across, up, and how far.
  vec3 shadePlace(vec3 point) {
    vec3 from = (point - ${vector(SHADE_MIDDLE)}) / ${digits(SHADE_REACH)};
    return vec3(dot(from, ${vector(WAYS.side)}), dot(from, ${vector(WAYS.up)}), -dot(from, ${vector(WAYS.back)})) * 0.5 + 0.5;
  }
`;

const HOLES = [1, 2].map((floor) => {
  // The middle of the round hole in this floor, found from the plan.
  const found = [0, 0, 0];
  for (let x = -18; x <= 18; x += 0.5) {
    for (let z = -18; z <= 18; z += 0.5) {
      if (isInHole(DRUM.x + x, DRUM.z + z, floor)) {
        found[0] += DRUM.x + x;
        found[1] += DRUM.z + z;
        found[2] += 1;
      }
    }
  }
  return [found[0] / found[2], found[1] / found[2]];
});
const HOLE_TEST = HOLES.map((middle, index) => {
  return `if (vPlace.x > ${digits(index + 0.5)} && vPlace.x < ${digits(index + 1.5)} && distance(vPoint.xz, vec2(${digits(middle[0])}, ${digits(middle[1])})) < 3.5) { discard; }`;
}).join("\n    ");

const AIR = `
${CORNER_NOISE_GLSL}
  const vec3 SUN_WAY = ${vector(SUN)};
  const vec2 PERGOLA_A = ${flat(PERGOLAS.south)};
  const vec2 PERGOLA_B = ${flat(PERGOLAS.east)};
  const vec2 PERGOLA_C = ${flat(PERGOLAS.north)};
  const vec2 DRUM_MIDDLE = ${flat(DRUM)};
  // Whether a point is inside one of the halls.
  float hallAt(vec3 point) {
    return step(distance(point.xz, DRUM_MIDDLE), ${digits(DRUM.inner + 0.35)}) * step(-0.4, point.y) * step(point.y, 48.0);
  }
  // The colour of the sky in a direction, without its clouds: teal, paler at the
  // horizon, and a green-golden glow over the light.
  vec3 skyAt(vec3 way) {
    float up = max(way.y, 0.0);
    vec3 colour = mix(vec3(0.27, 0.43, 0.48), vec3(0.075, 0.20, 0.28), smoothstep(0.0, 0.6, up));
    float toSun = max(0.0, dot(way, SUN_WAY));
    colour = mix(colour, vec3(0.52, 0.47, 0.27), 0.42 * pow(toSun, 2.0) * smoothstep(-0.05, 0.5, way.y));
    // Golden air stands over the tower, as one comes to it.
    colour = mix(colour, vec3(0.47, 0.44, 0.26), 0.48 * pow(max(0.0, dot(way, vec3(0.80, 0.40, 0.45))), 3.0));
    colour += vec3(1.0, 0.86, 0.52) * (0.13 * pow(toSun, 9.0) + 1.6 * pow(toSun, 340.0));
    return colour;
  }
  // How much of the warm light of a canopy gets to a point: 1 right under one.
  float canopyAt(vec3 point) {
    float up = point.y - floor(clamp(point.y + 0.5, 0.0, 47.9) / 16.0) * 16.0;
    float best = min(distance(point.xz, PERGOLA_A), min(distance(point.xz, PERGOLA_B), distance(point.xz, PERGOLA_C)));
    return smoothstep(9.6, 5.5, best) * smoothstep(12.5, 10.5, up) * smoothstep(-1.0, 4.0, up);
  }
  // How far one looks through the lit air of a pergola, in metres.
  float litAir(vec3 way, float away) {
    float sum = 0.0;
    float square = max(dot(way.xz, way.xz), 0.0001);
    for (int index = 0; index < 3; index += 1) {
      vec2 middle = PERGOLA_A;
      if (index == 1) { middle = PERGOLA_B; }
      if (index == 2) { middle = PERGOLA_C; }
      vec2 from = cameraPosition.xz - middle;
      float along = dot(from, way.xz);
      float inside = along * along - square * (dot(from, from) - 53.0);
      if (inside > 0.0) {
        float root = sqrt(inside);
        float enter = max(0.0, (-along - root) / square);
        float leave = min(away, (-along + root) / square);
        if (leave > enter) {
          sum += (leave - enter) * canopyAt(cameraPosition + way * mix(enter, leave, 0.5));
        }
      }
    }
    return sum;
  }
  // The haze between the eye and a point, and the mist far below.
  vec3 throughAir(vec3 colour, vec3 point) {
    vec3 way = point - cameraPosition;
    float away = length(way);
    way /= max(away, 0.001);
    float low = smoothstep(${digits(MIST_HEIGHT + 62)}, ${digits(MIST_HEIGHT + 6)}, point.y);
    float haze = 1.0 - exp(-min(away, 90.0) * (0.0046 + 0.0030 * low) - max(away - 90.0, 0.0) * 0.0014);
    haze = min(haze, 0.965) * smoothstep(2.0, 40.0, away);
    vec3 far = skyAt(normalize(vec3(way.x, max(way.y, 0.0) * 0.5 + 0.02, way.z)));
    // Around the tower the air is golden.
    far = mix(far, vec3(0.62, 0.53, 0.30), 0.5 * smoothstep(-0.2, 0.75, dot(way, SUN_WAY) + 0.35) * smoothstep(170.0, 60.0, away));
    colour = mix(colour, far, haze);
    float warmth = 1.0 - exp(-litAir(way, away) * mix(0.03, 0.010, smoothstep(0.15, 0.6, way.y)));
    colour = mix(colour, vec3(0.46, 0.215, 0.085), warmth);
    if (hallAt(cameraPosition) > 0.5) {
      colour = mix(colour, vec3(0.026, 0.013, 0.040), 1.0 - exp(-min(away, 60.0) * 0.014));
    }
    float deep = smoothstep(${digits(MIST_HEIGHT + 9)}, ${digits(MIST_HEIGHT - 5)}, point.y + 7.0 * (noise(point.xz * 0.05) - 0.5));
    return mix(colour, vec3(0.50, 0.66, 0.67), deep);
  }
`;

const LIGHT = `
  uniform sampler2D uShade;
  uniform float uShadeSize;
${SHADE_PLACE}
  // How much of the light gets to a point: 1 in the sun.
  float sunAt(vec3 point) {
    vec3 place = shadePlace(point);
    vec2 edge = abs(place.xy - 0.5);
    float inside = smoothstep(0.5, 0.47, max(edge.x, edge.y));
    if (inside <= 0.0 || place.z > 1.0) {
      return 1.0;
    }
    vec2 dots = place.xy * uShadeSize - 0.5;
    ivec2 cell = ivec2(floor(dots));
    vec2 part = fract(dots);
    float lit = 0.0;
    #ifdef SOFT_SHADE
    for (int row = -1; row <= 2; row += 1) {
      for (int column = -1; column <= 2; column += 1) {
        vec2 weight = vec2(1.0);
        if (column == -1) { weight.x = 1.0 - part.x; }
        if (column == 2) { weight.x = part.x; }
        if (row == -1) { weight.y = 1.0 - part.y; }
        if (row == 2) { weight.y = part.y; }
        vec4 kept = texelFetch(uShade, cell + ivec2(column, row), 0);
        lit += weight.x * weight.y * step(place.z, kept.r + kept.g / 255.0 + 0.0009);
      }
    }
    lit /= 9.0;
    #else
    for (int row = 0; row <= 1; row += 1) {
      for (int column = 0; column <= 1; column += 1) {
        vec2 weight = mix(1.0 - part, part, vec2(float(column), float(row)));
        vec4 kept = texelFetch(uShade, cell + ivec2(column, row), 0);
        lit += weight.x * weight.y * step(place.z, kept.r + kept.g / 255.0 + 0.0011);
      }
    }
    #endif
    return mix(1.0, lit, inside);
  }
`;

const SOLID_VERTEX = `
  attribute vec4 mark;
  attribute vec2 place;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec4 vMark;
  varying vec2 vPlace;
  void main() {
    vPoint = position;
    vNormal = normal;
    vMark = vec4(mark.x, mark.y / 128.0, mark.zw / 255.0);
    vPlace = place;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const SOLID_FRAGMENT = `
  uniform sampler2D uStone;
  uniform sampler2D uLean;
  uniform sampler2D uPlan;
  uniform sampler2D uSheet;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec4 vMark;
  varying vec2 vPlace;
${AIR}
${LIGHT}
  // The stone's picture from three sides.
  vec3 stoneAt(vec3 point, vec3 share) {
    return texture2D(uStone, point.zy).rgb * share.x + texture2D(uStone, point.xz).rgb * share.y + texture2D(uStone, point.xy).rgb * share.z;
  }
  // How the stone leans at a point.
  vec3 leanAt(vec3 point, vec3 share) {
    vec2 sideways = texture2D(uLean, point.zy).rg - 0.5;
    vec2 flatly = texture2D(uLean, point.xz).rg - 0.5;
    vec2 forward = texture2D(uLean, point.xy).rg - 0.5;
    return vec3(0.0, sideways.y, sideways.x) * share.x + vec3(flatly.x, 0.0, flatly.y) * share.y + vec3(forward.x, forward.y, 0.0) * share.z;
  }
  // Marble like water seen from high up: teal, grey and white clouds.
  vec3 marbleAt(vec2 place) {
    vec3 broad = texture2D(uStone, place * 0.031).rgb;
    vec3 small = texture2D(uStone, place * 0.093 + broad.r * 0.22).rgb;
    float cloud = broad.r * 0.5 + small.r * 0.5;
    vec3 stone = mix(vec3(0.040, 0.078, 0.086), vec3(0.185, 0.215, 0.205), smoothstep(0.22, 0.50, cloud));
    stone = mix(stone, vec3(0.56, 0.55, 0.47), smoothstep(0.42, 0.66, cloud));
    // Fine dark veins.
    stone *= 1.0 - 0.5 * smoothstep(0.035, 0.0, abs(small.r - 0.42)) * smoothstep(0.3, 0.6, broad.g);
    return stone * (0.82 + 0.3 * small.g);
  }
  // How far a point lies before the great door, and how far to the left of its path.
  const float GATE_FOOT = ${digits(GATE.foot)};
  vec2 beforeDoor(vec3 point) {
    vec2 from = point.xz - ${flat(GATE)};
    vec2 way = vec2(${digits(Math.cos(GATE.angle))}, ${digits(-Math.sin(GATE.angle))});
    return vec2(dot(from, way), from.y * way.x - from.x * way.y);
  }
  void main() {
    #ifdef HAS_HOLES
    ${HOLE_TEST}
    #endif
    vec3 face = normalize(vNormal);
    if (!gl_FrontFacing) {
      face = -face;
    }
    vec3 toEye = normalize(cameraPosition - vPoint);
    float away = distance(cameraPosition, vPoint);
    float kind = floor(vMark.x + 0.5);
    float open = vMark.w;
    vec3 share = pow(abs(face), vec3(4.0));
    share /= share.x + share.y + share.z;
    vec3 colour = vec3(0.5);
    vec3 glow = vec3(0.0);
    float shine = 0.0;
    if (kind < 0.5) {
      // Rock: pale furrowed stone with yellow-green moss where it lies flat.
      // Its layers and stains run up and down.
      vec3 broad = stoneAt(vPoint * vec3(0.036, 0.011, 0.036), share);
      vec3 fine = stoneAt(vPoint * vec3(0.105, 0.052, 0.105), share);
      vec3 grit = stoneAt(vPoint * 0.47, share);
      float rough = broad.g * 0.34 + fine.g * 0.42 + grit.g * 0.24;
      colour = mix(vec3(0.112, 0.084, 0.062), vec3(0.285, 0.238, 0.172), smoothstep(0.2, 0.78, rough));
      colour = mix(colour, vec3(0.205, 0.138, 0.092), 0.45 * smoothstep(0.45, 0.8, broad.r));
      float near = smoothstep(190.0, 30.0, away);
      face = normalize(face - 0.6 * leanAt(vPoint * vec3(0.036, 0.011, 0.036), share) - (0.25 + 0.95 * near) * leanAt(vPoint * vec3(0.105, 0.052, 0.105), share));
      float flatness = face.y + 0.55 * (broad.r - 0.45) + 0.5 * (fine.g - 0.5);
      // It runs down the faces in tongues.
      flatness += (0.22 + max(0.0, vMark.z - 0.85) * 2.6) * smoothstep(0.62, 0.92, broad.r * 0.7 + 0.6 * fine.r);
      float moss = vMark.z * smoothstep(0.34, 0.66, flatness);
      vec3 mossy = mix(vec3(0.075, 0.078, 0.018), vec3(0.285, 0.255, 0.062), grit.b * 0.75 + 0.25 * fine.r);
      colour = mix(colour, mossy, moss);
      float crack = 0.12 * smoothstep(0.16, 0.05, broad.g) + 0.7 * smoothstep(0.17, 0.05, fine.g);
      colour *= 1.0 - 0.7 * min(1.0, crack);
      // Pale sand lies on the ground before the great door, with moss in patches.
      vec2 before = beforeDoor(vPoint);
      float patches = noise(vPoint.xz * 0.23) * 0.6 + noise(vPoint.xz * 0.9) * 0.4;
      float sand = smoothstep(52.0, 38.0, before.x + 8.0 * patches) * smoothstep(17.0, 12.0, abs(before.y) + 6.0 * patches) * smoothstep(0.55, 0.85, vNormal.y / length(vNormal)) * smoothstep(5.0, 3.0, abs(vPoint.y - GATE_FOOT));
      vec3 sandy = vec3(0.45, 0.385, 0.265) * (0.72 + 0.42 * grit.g + 0.14 * fine.r);
      colour = mix(colour, mix(sandy, mossy * 1.1, 0.8 * smoothstep(0.56, 0.72, patches)), sand);
      open *= 0.45 + 0.55 * smoothstep(0.2, 0.6, rough);
      open *= mix(0.72, 1.0, smoothstep(-0.55, 0.35, face.y));
    } else if (kind < 1.5) {
      // Midnight-blue marble with pale clouds and small stars.
      vec3 cloud = stoneAt(vPoint * 0.062, share);
      vec3 small = stoneAt(vPoint * 0.24 + 0.3, share);
      float bright = cloud.r * 0.6 + small.r * 0.4;
      colour = mix(vec3(0.006, 0.014, 0.034), vec3(0.028, 0.072, 0.118), smoothstep(0.3, 0.62, bright));
      colour = mix(colour, vec3(0.15, 0.25, 0.30), smoothstep(0.66, 0.98, bright));
      colour += vec3(0.5, 0.62, 0.66) * smoothstep(0.90, 0.98, stoneAt(vPoint * 0.62, share).b);
      shine = 0.4;
    } else if (kind < 2.5) {
      // Blue-green marble with bright clouds in it, polished.
      vec3 cloud = stoneAt(vPoint * 0.075, share);
      vec3 small = stoneAt(vPoint * 0.31 + 0.3, share);
      float veins = cloud.r * 0.72 + small.r * 0.28;
      colour = mix(vec3(0.006, 0.022, 0.032), vec3(0.012, 0.052, 0.066), smoothstep(0.15, 0.5, veins));
      colour = mix(colour, vec3(0.026, 0.096, 0.112), smoothstep(0.55, 0.9, veins));
      colour = mix(colour, vec3(0.17, 0.30, 0.31), 0.45 * smoothstep(0.82, 1.0, veins));
      // What stands in the shade of a canopy is nearly black.
      colour = mix(vec3(0.017, 0.013, 0.011) * (0.6 + veins), colour, smoothstep(0.55, 0.95, vMark.y));
      shine = 0.42;
      // The golden edge of an arch, with a thin second line over it.
      if (vPlace.x >= 0.0 && vPlace.x <= 1.0 && vPlace.y > 0.0005) {
        float line = max(step(vPlace.y, 0.075), step(abs(vPlace.y - 0.30), 0.022));
        colour = mix(colour, vec3(0.46, 0.33, 0.165), line * (1.0 - smoothstep(50.0, 150.0, away) * 0.6));
      }
    } else if (kind < 3.5) {
      vec3 grain = stoneAt(vPoint * 0.21, share);
      colour = vec3(0.43, 0.375, 0.285) * (0.76 + 0.26 * grain.g + 0.1 * grain.b);
      shine = 0.10;
    } else if (kind < 4.5) {
      vec3 grain = texture2D(uStone, vPoint.xz * 0.23).rgb;
      colour = texture2D(uPlan, vec2(0.5 + vPoint.x / ${digits(PLAN_HALF * 2)}, 0.5 - vPoint.z / ${digits(PLAN_HALF * 2)})).rgb;
      float pool = smoothstep(0.02, 0.09, colour.b - colour.r);
      colour *= 0.82 + 0.16 * grain.g + 0.05 * grain.b;
      shine = 0.10;
      if (pool > 0.0) {
        colour = mix(colour, marbleAt(vPoint.xz), pool);
        shine = mix(0.10, 0.34, pool);
      }
    } else if (kind < 5.5) {
      colour = texture2D(uSheet, vPlace).rgb;
      if (vPlace.x > 0.5 && vPlace.y > 0.5) {
        // The painted sky shines a little by itself.
        glow = colour * vec3(1.05, 0.9, 0.85) * (0.10 + 2.4 * max(colour.r, colour.g) * max(colour.r, colour.g) + 0.3 * colour.b);
        // On the highest floor the skies under the roofs are blood red.
        glow = mix(glow, vec3(0.30, 0.014, 0.010) * (0.35 + 1.5 * colour.r) + 0.35 * glow, step(${digits(40)}, vPoint.y));
        colour *= 0.4;
      } else if (vPlace.x > 0.75 && vPlace.y > 0.25) {
        glow = colour * 1.5;
        colour *= 0.3;
      } else if (vPlace.x > 0.75 || (vPlace.x > 0.5 && vPlace.y > 0.25)) {
        glow = colour * 2.1;
        colour *= 0.3;
      } else if (vPlace.x > 0.5) {
        glow = colour * 0.4;
      } else if (vPlace.y < 0.5) {
        vec3 grain = stoneAt(vPoint * 0.12, share);
        colour *= 0.84 + 0.28 * grain.g;
        shine = 0.16;
      } else {
        shine = 0.3;
      }
    } else if (kind < 6.5) {
      float grain = texture2D(uStone, vec2(vPlace.y * 0.5, vPlace.x * 0.11)).g;
      colour = mix(vec3(0.085, 0.062, 0.045), vec3(0.36, 0.30, 0.225), smoothstep(0.2, 0.75, grain));
      colour = mix(colour, vec3(0.17, 0.17, 0.05), vMark.z * 0.8 * smoothstep(0.1, 0.8, face.y));
    } else if (kind < 7.5) {
      glow = vec3(3.4, 1.9, 1.15);
      colour = vec3(0.0);
    } else if (kind < 8.5) {
      // The thin crowns over the plates.
      glow = vec3(0.95, 1.9, 1.75);
      colour = vec3(0.0);
    } else if (kind < 9.5) {
      glow = vec3(1.25, 0.8, 2.5) * (0.55 + 0.45 * step(0.5, fract(vPlace.x * 1.4)));
      colour = vec3(0.0);
    } else if (kind < 10.5) {
      glow = vec3(4.2, 0.55, 0.30);
      colour = vec3(0.0);
    } else if (kind < 11.5) {
      // Dark metal and stone with a breath of bronze.
      vec3 grain = stoneAt(vPoint * 0.27, share);
      colour = mix(vec3(0.030, 0.027, 0.034), vec3(0.098, 0.076, 0.058), grain.r);
      shine = 0.3;
    } else if (kind < 12.5) {
      vec3 cloud = stoneAt(vPoint * 0.055, share);
      vec3 grain = stoneAt(vPoint * 0.4, share);
      colour = mix(vec3(0.20, 0.205, 0.245), vec3(0.37, 0.355, 0.375), cloud.r) * (0.84 + 0.26 * grain.g);
      // Darker and more violet inside the hall.
      colour *= mix(vec3(0.40, 0.31, 0.56), vec3(1.0), 1.0 - hallAt(vPoint));
      if (hallAt(vPoint) > 0.5) {
        // Upright ribs on the walls of the halls.
        float ribs = abs(fract(vPlace.x * 0.55) - 0.5);
        colour *= 0.42 + 0.58 * smoothstep(0.10, 0.17, ribs) * (1.0 - 0.7 * smoothstep(0.035, 0.0, abs(ribs - 0.31)));
      }
      shine = 0.05;
    } else if (kind < 13.5) {
      // A pillar: polished stone, nearly black, with thin golden edges.
      vec3 grain = stoneAt(vPoint * 0.17, share);
      colour = mix(vec3(0.010, 0.009, 0.010), vec3(0.058, 0.044, 0.036), smoothstep(0.25, 0.85, grain.r));
      // Its edges are broad, pale and worn.
      float edge = max(smoothstep(0.70, 0.74, abs(vPlace.x)) * (0.55 + 0.45 * smoothstep(0.3, 0.6, grain.g)), 0.55 * smoothstep(0.045, 0.02, abs(abs(vPlace.x) - 0.56)));
      float up = abs(vPlace.y - 1.55);
      edge = max(edge, step(up, 0.035) + step(abs(up - 0.16), 0.018));
      colour = mix(colour, vec3(0.44, 0.335, 0.205), edge * (0.85 - 0.45 * smoothstep(40.0, 140.0, away)));
      shine = 0.42;
    } else if (kind > 16.5) {
      // A round floor of marble, with sand blown over its edge.
      colour = marbleAt(vPoint.xz + 40.0) * vec3(0.72, 0.86, 0.98);
      float dust = noise(vPoint.xz * 0.35) * 0.7 + noise(vPoint.xz * 1.3) * 0.3;
      dust = smoothstep(0.30, 0.52, dust - 0.05 * (${digits(FORECOURT.round)} - beforeDoor(vPoint).x));
      colour = mix(colour, vec3(0.42, 0.355, 0.24) * (0.8 + 0.3 * stoneAt(vPoint * 0.47, share).g), dust);
      shine = 0.3 * (1.0 - dust);
    } else if (kind > 15.5) {
      // A ball of darkness: only its rim shines, pale green.
      colour = vec3(0.0);
      glow = vec3(0.004, 0.006, 0.007) + vec3(0.30, 0.52, 0.40) * pow(1.0 - min(abs(dot(face, toEye)), 1.0), 3.0);
      open = 0.0;
    } else if (kind > 14.5) {
      vec3 grain = stoneAt(vPoint * 0.4, share);
      colour = mix(vec3(0.17, 0.12, 0.065), vec3(0.40, 0.31, 0.18), grain.g);
      shine = 0.35;
    } else {
      // The ceilings under the floors: dark, with orbits of bronze.
      vec3 cloud = texture2D(uStone, vPoint.xz * 0.06).rgb;
      vec3 lines = texture2D(uPlan, vec2(0.5 - vPoint.z / ${digits(PLAN_HALF * 2)}, 0.5 + vPoint.x / ${digits(PLAN_HALF * 2)})).rgb;
      colour = mix(vec3(0.014, 0.026, 0.034), vec3(0.036, 0.062, 0.070), cloud.r);
      colour += vec3(0.12, 0.095, 0.06) * smoothstep(0.34, 0.14, lines.r);
      open *= 0.8;
      shine = 0.18;
    }
    colour *= vMark.y;
    float toward = max(0.0, dot(face, SUN_WAY));
    float lit = 0.0;
    if (toward > 0.0) {
      lit = sunAt(vPoint + normalize(vNormal) * sign(dot(normalize(vNormal), SUN_WAY)) * 0.2) * smoothstep(0.0, 0.12, toward);
    }
    // Rays reach the foot of the cleft, between the rocks: over the white path and the
    // door, but not into the dark beside them.
    float sideways = 0.0;
    vec2 cleft = beforeDoor(vPoint);
    if (cleft.x > -2.0 && cleft.x < 60.0 && vPoint.y < GATE_FOOT + 20.0) {
      float ray = smoothstep(5.4, 3.8, cleft.y + 1.6 * noise(vPoint.xz * 0.4 + vPoint.y * 0.2)) * smoothstep(60.0, 40.0, cleft.x) * smoothstep(GATE_FOOT + 19.0, GATE_FOOT + 13.0, vPoint.y);
      float leaves = noise(vPoint.xz * 0.16 + 5.0) * 0.7 + noise(vPoint.xz * 0.5) * 0.3;
      ray *= smoothstep(0.36, 0.44, leaves + 0.5 * smoothstep(15.0, 9.0, cleft.x)) * smoothstep(-17.0, -10.0, cleft.y);
      lit = max(lit, ray * step(0.0, toward) * smoothstep(0.0, 0.12, toward));
      // The rocks left of it stand in the dark, those on the right in the light.
      float near = smoothstep(30.0, 18.0, cleft.x) * smoothstep(GATE_FOOT + 19.0, GATE_FOOT + 11.0, vPoint.y);
      lit *= 1.0 - 0.88 * near * smoothstep(5.0, 6.5, cleft.y);
      vec3 across = normalize(vec3(0.10, 0.62, -0.75));
      sideways = near * smoothstep(-3.4, -5.0, cleft.y) * max(0.0, dot(face, across)) * smoothstep(0.34, 0.46, leaves);
    }
    vec3 warm = vec3(3.15, 2.48, 1.62);
    vec3 above = mix(vec3(0.150, 0.118, 0.100), vec3(0.225, 0.245, 0.250), 0.5 + 0.5 * face.y);
    // Under the floors the shade is deep.
    open *= mix(0.85, 1.0, smoothstep(0.25, 0.85, open));
    // A soft light comes back from the bright floors.
    above += vec3(0.17, 0.115, 0.06) * max(0.0, -face.y);
    float hall = hallAt(vPoint);
    if (hall > 0.5) {
      // In a hall the light comes from the violet rings and the plates.
      float level = floor(max(vPoint.y + 0.5, 0.0) / 16.0) * 16.0;
      vec3 toRings = vec3(DRUM_MIDDLE.x, level + 10.6, DRUM_MIDDLE.y) - vPoint;
      float far = length(toRings);
      above = vec3(0.030, 0.021, 0.046) + vec3(0.58, 0.36, 0.92) * (0.25 + 0.75 * max(0.0, dot(face, toRings / far))) * 26.0 / (24.0 + far * far);
      vec2 across = vPoint.xz - DRUM_MIDDLE;
      across = vec2(across.x + across.y, across.x - across.y) / ${digits(PLATE_STEP * 2)};
      vec2 nearest = across - clamp(floor(across + 0.5), -1.0, 1.0);
      float rim = max(0.0, length(nearest) * ${digits(PLATE_STEP * Math.SQRT2)} - 1.5);
      above += vec3(0.42, 0.95, 0.66) * exp(-rim * 1.25) * (1.0 - smoothstep(level, level + 1.4, vPoint.y));
      // Pale light that falls in patches on the floor and the walls.
      float turn = atan(vPoint.x - DRUM_MIDDLE.x, vPoint.z - DRUM_MIDDLE.y);
      float patches = noise(vec2(cos(turn), sin(turn)) * 3.1 + level);
      above += vec3(0.20, 0.19, 0.24) * smoothstep(0.55, 0.86, patches) * smoothstep(level + 12.0, level + 1.0, vPoint.y) * smoothstep(8.0, 19.0, length(vPoint.xz - DRUM_MIDDLE)) * max(0.35, 1.0 - face.y);
      // Large pale patches lie on the floor, with sharp edges.
      above += vec3(0.62, 0.70, 0.62) * max(0.0, face.y) * smoothstep(0.55, 0.60, noise(vPoint.xz * 0.13 + level * 0.7 + 2.0)) * smoothstep(17.0, 11.0, length(vPoint.xz - DRUM_MIDDLE));
      open = max(open, 0.75);
    } else {
      // A little light comes back from the white path to the great door.
      above += vec3(0.20, 0.17, 0.13) * smoothstep(24.0, 8.0, distance(vPoint, ${vector([GATE.x, GATE.foot + 7, GATE.z])})) * smoothstep(-4.5, -1.5, dot(vPoint.xz - ${flat(GATE)}, vec2(${digits(Math.cos(GATE.angle))}, ${digits(-Math.sin(GATE.angle))})));
      above += vec3(0.46, 0.17, 0.05) * canopyAt(vPoint) * (0.55 - 0.45 * face.y) * 0.9;
    }
    vec3 shown = colour * (warm * (toward * lit + 0.5 * sideways) + above * open) + glow;
    if (shine > 0.0) {
      vec3 mirrored = reflect(-toEye, face);
      float edge = 0.05 + 0.95 * pow(1.0 - clamp(dot(face, toEye), 0.0, 1.0), 5.0);
      shown += shine * edge * open * skyAt(normalize(vec3(mirrored.x, abs(mirrored.y), mirrored.z)));
      shown += shine * lit * vec3(1.0, 0.80, 0.50) * 3.4 * pow(max(0.0, dot(mirrored, SUN_WAY)), 48.0);
    }
    gl_FragColor = vec4(throughAir(shown, vPoint), 1.0);
  }
`;

const LEAF_VERTEX = `
  attribute vec4 mark;
  attribute vec2 place;
  uniform float uSeconds;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vPlace;
  void main() {
    vec3 point = position;
    float loose = mark.w / 255.0;
    float swing = sin(uSeconds * 1.1 + point.x * 0.7 + point.z * 0.5) + 0.5 * sin(uSeconds * 2.3 + point.y * 0.9 + point.z);
    point.xz += loose * swing * vec2(0.035, 0.028);
    vPoint = point;
    vNormal = normal;
    vTint = mark.rgb / 128.0;
    vPlace = place;
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
  }
`;

const LEAF_FRAGMENT = `
  uniform sampler2D uLeaves;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vPlace;
${AIR}
${LIGHT}
  void main() {
    vec4 leaf = texture2D(uLeaves, vPlace);
    vec2 dots = vPlace * vec2(textureSize(uLeaves, 0));
    float shrunk = log2(max(1.0, max(length(dFdx(dots)), length(dFdy(dots)))));
    if (leaf.a * (1.0 + 0.8 * min(2.2, shrunk)) < 0.42) {
      discard;
    }
    vec3 colour = leaf.rgb * vTint;
    vec3 face = normalize(vNormal);
    vec3 toEye = normalize(cameraPosition - vPoint);
    float lit = sunAt(vPoint + SUN_WAY * 0.7);
    float facing = 0.32 + 0.5 * max(0.0, dot(face, SUN_WAY));
    vec3 shown = colour * (vec3(3.0, 2.3, 1.3) * facing * lit + mix(vec3(0.20, 0.19, 0.14), vec3(0.34, 0.44, 0.46), 0.5 + 0.5 * face.y) * 0.8);
    // Light that comes through the leaves from behind.
    shown += colour * vec3(3.2, 2.8, 1.4) * lit * 0.5 * pow(max(0.0, dot(-toEye, SUN_WAY)), 3.0);
    gl_FragColor = vec4(throughAir(shown, vPoint), 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = place.xyww;
  }
`;

const SKY_FRAGMENT = `
  uniform float uSeconds;
  varying vec3 vWay;
${AIR}
  void main() {
    vec3 way = normalize(vWay);
    vec3 colour = skyAt(way);
    // Long thin clouds low in the sky, and soft banks over them.
    vec2 flat_ = way.xz / (abs(way.y) + 0.16);
    float drift = uSeconds * 0.004;
    float broad = noise(flat_ * vec2(1.1, 1.5) + drift) * 0.6 + noise(flat_ * vec2(2.7, 3.4) - drift + 4.0) * 0.4;
    float wisps = noise(vec2(flat_.x * 2.6 - flat_.y * 0.7, flat_.y * 4.6 + flat_.x * 2.0) + broad * 2.0 + drift * 2.0);
    wisps = wisps * 0.6 + 0.4 * noise(vec2(flat_.x * 7.0 - flat_.y * 1.6, flat_.y * 12.0 + flat_.x * 4.0) + broad * 3.0);
    float cloud = smoothstep(0.44, 0.78, broad * 0.6 + wisps * 0.46) * smoothstep(0.03, 0.24, way.y) * smoothstep(0.95, 0.4, way.y);
    float toSun = max(0.0, dot(way, SUN_WAY));
    colour = mix(colour, vec3(0.78, 0.86, 0.88) + vec3(0.22, 0.12, -0.02) * pow(toSun, 5.0), cloud * (0.75 - 0.35 * toSun * toSun));
    // Comets that fall high up in the south, all the same way.
    vec3 aside = normalize(vec3(0.12, 0.72, 0.62));
    vec3 across = normalize(cross(aside, vec3(0.0, 1.0, 0.0)));
    vec3 upward = cross(across, aside);
    vec2 seen = vec2(dot(way, across), dot(way, upward));
    if (dot(way, aside) > 0.8) {
      vec2 turned = vec2(seen.x * 0.80 + seen.y * 0.60, -seen.x * 0.60 + seen.y * 0.80);
      vec2 cell = floor(turned * vec2(5.0, 60.0));
      float chance = noise(cell * 7.31 + 3.0);
      float along = fract(turned.x * 5.0 + chance * 5.0);
      float line = smoothstep(0.13, 0.0, abs(fract(turned.y * 60.0) - 0.5)) * smoothstep(0.0, 0.85, along) * smoothstep(1.0, 0.93, along);
      colour += vec3(0.85, 0.92, 0.9) * line * step(0.66, chance) * smoothstep(0.36, 0.12, length(seen)) * 0.75;
    }
    // Under the horizon there is only mist.
    colour = mix(colour, vec3(0.50, 0.66, 0.67), smoothstep(0.02, -0.12, way.y));
    float warmth = 1.0 - exp(-litAir(way, 400.0) * 0.03);
    colour = mix(colour, vec3(0.46, 0.215, 0.085), warmth);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

const MIST_VERTEX = `
  varying vec3 vPoint;
  void main() {
    vPoint = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const MIST_FRAGMENT = `
  uniform float uSeconds;
  uniform sampler2D uStone;
  varying vec3 vPoint;
${AIR}
  // How high the mist stands at a place.
  float heap(vec2 place) {
    vec2 drift = vec2(0.8, 0.5) * uSeconds;
    float broad = noise(place * 0.008 + drift * 0.002);
    return broad * 0.5 + noise(place * 0.026 - drift * 0.005 + broad * 1.6) * 0.34 + noise(place * 0.09 + drift * 0.012 + broad * 3.0) * 0.16;
  }
  void main() {
    vec3 way = vPoint - cameraPosition;
    float away = length(way);
    float here = heap(vPoint.xz);
    float beside = heap(vPoint.xz + SUN_WAY.xz * 11.0);
    float light = clamp(0.5 + (here - beside) * 2.6, 0.0, 1.0);
    vec3 colour = mix(vec3(0.36, 0.52, 0.55), vec3(0.80, 0.86, 0.80), light);
    colour = mix(colour * 0.82, colour, smoothstep(0.3, 0.62, here));
    if (cameraPosition.y < vPoint.y) {
      colour = vec3(0.50, 0.66, 0.67);
    }
    float haze = 1.0 - exp(-away * 0.0016);
    vec3 far = skyAt(normalize(vec3(way.x, 0.02 * away, way.z)));
    colour = mix(colour, far, haze * 0.8);
    float rim = smoothstep(1500.0, 2900.0, length(vPoint.xz));
    gl_FragColor = vec4(mix(colour, far, rim), 1.0);
  }
`;

const SHADE_VERTEX = `
${SHADE_PLACE}
  attribute vec2 place;
  varying float vFar;
  varying vec2 vPlace;
  void main() {
    vec3 seen = shadePlace(position);
    vFar = seen.z;
    vPlace = place;
    gl_Position = vec4(seen * 2.0 - 1.0, 1.0);
  }
`;

const SHADE_FRAGMENT = `
  uniform sampler2D uLeaves;
  varying float vFar;
  varying vec2 vPlace;
  void main() {
    #ifdef IS_LEAF
    if (texture2D(uLeaves, vPlace).a < 0.4) {
      discard;
    }
    #endif
    float steps = clamp(vFar, 0.0, 0.9999) * 255.0;
    gl_FragColor = vec4(floor(steps) / 255.0, fract(steps), 0.0, 1.0);
  }
`;

const SHADE_SIZES = { low: 1024, medium: 2048, high: 3072 };

// Makes the materials. `pictures` come from the paint file.
export function createLook(THREE, pictures, quality) {
  const size = SHADE_SIZES[quality] || SHADE_SIZES.medium;
  const shade = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, generateMipmaps: false });
  shade.texture.magFilter = THREE.LinearFilter;
  shade.texture.minFilter = THREE.LinearFilter;
  const numbers = makeCornerNumbers(THREE);
  const shared = {
    uStone: { value: pictures.stone },
    uLean: { value: pictures.lean },
    uPlan: { value: pictures.plan },
    uSheet: { value: pictures.sheet },
    uLeaves: { value: pictures.leaves },
    uShade: { value: shade.texture },
    uShadeSize: { value: size },
    uSeconds: { value: 0 },
    cornerNumbers: { value: numbers },
  };
  const materials = [];
  // Makes one material that shares all the numbers above.
  function make(vertexShader, fragmentShader, defines, more) {
    const material = new THREE.ShaderMaterial(Object.assign({ vertexShader, fragmentShader, defines, uniforms: shared, side: THREE.DoubleSide }, more));
    materials.push(material);
    return material;
  }
  const soft = {};
  if (quality !== "low") {
    soft.SOFT_SHADE = 1;
  }
  const look = {
    shared,
    solid: make(SOLID_VERTEX, SOLID_FRAGMENT, soft),
    floors: make(SOLID_VERTEX, SOLID_FRAGMENT, Object.assign({ HAS_HOLES: 1 }, soft)),
    leaf: make(LEAF_VERTEX, LEAF_FRAGMENT, {}),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, {}, { depthWrite: false }),
    mist: make(MIST_VERTEX, MIST_FRAGMENT, {}),
    // Draws the shade once: `solids` and `cards` are geometries.
    drawShade(renderer, solids, cards) {
      const scene = new THREE.Scene();
      const plain = make(SHADE_VERTEX, SHADE_FRAGMENT, {});
      const cut = make(SHADE_VERTEX, SHADE_FRAGMENT, { IS_LEAF: 1 });
      [[solids, plain], [cards, cut]].forEach(([geometries, material]) => {
        for (const geometry of geometries) {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.frustumCulled = false;
          scene.add(mesh);
        }
      });
      const colour = new THREE.Color();
      renderer.getClearColor(colour);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0xffffff, 1);
      renderer.setRenderTarget(shade);
      renderer.clear();
      renderer.render(scene, new THREE.PerspectiveCamera(50, 1, 0.1, 10));
      renderer.setRenderTarget(null);
      renderer.setClearColor(colour, alpha);
    },
    dispose() {
      for (const material of materials) {
        material.dispose();
      }
      shade.dispose();
      numbers.dispose();
    },
  };
  return look;
}
