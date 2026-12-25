// Explore: the air of Dominion, as a piece of shader text that every surface and
// every cloud there ends in: the sky behind everything, the haze, and the glows
// that hang in it.
import { CLOUDS, GIANT, SUN, UPPER } from "./upended-plan.js";

// A number as GLSL wants it, always with a point.
export function real(value) {
  return value.toFixed(5);
}

export function vector(values) {
  return `vec3(${values.map(real).join(", ")})`;
}

function unit(values) {
  const size = Math.hypot(...values);
  return values.map((value) => {
    return value / size;
  });
}

// The way to the light that throws the shadows.
export const KEY_LIGHT = unit([0.66, 0.62, -0.42]);

export const CHANCE = `
  float chance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
`;

// The air: the sky behind everything, the haze, and the glows that hang in it.
export const AIR = `
  uniform sampler2D uSkin;
  uniform float uSeconds;
  const vec3 SUN = ${vector(unit(SUN))};
  const float MIDDLE_Z = ${real(GIANT.z)};

  // sunShare: how much of the pale glow, for thin haze has little of it.
  vec3 skyLight(vec3 way, float sunShare) {
    float sun = max(dot(way, SUN), 0.0);
    vec3 pale = vec3(0.0);
    float flat_ = exp(-abs(way.y + 0.02) * 4.2);
    vec3 light = mix(vec3(0.0035, 0.0032, 0.0055), vec3(0.021, 0.017, 0.024), flat_);
    // The pale glow, green at its rim and nearly white in its heart.
    float sun2 = sun * sun;
    float sun8 = sun2 * sun2 * sun2 * sun2;
    float sun64 = sun8 * sun8 * sun8 * sun8 * sun8 * sun8 * sun8 * sun8;
    pale += vec3(0.095, 0.165, 0.190) * sun8 * 0.34;
    pale += vec3(0.36, 0.53, 0.47) * sun64 * 0.62;
    pale += vec3(0.13, 0.15, 0.08) * sun64 * sun64;
    light += pale * sunShare;
    // Banks of mist along the horizon.
    float around = atan(way.x, -way.z) * 0.15915494;
    float mist = texture2D(uSkin, vec2(around * 3.0, way.y * 0.9 + 0.31)).r;
    float bank = texture2D(uSkin, vec2(around * 7.0 + uSeconds * 0.0006, way.y * 2.6 + 0.7)).r;
    light *= 0.72 + 0.62 * mist * (0.6 + 0.7 * bank);
    // Down below everything is red.
    float below = 1.0 - smoothstep(-0.34, -0.05, way.y);
    vec3 deep = vec3(0.030, 0.0060, 0.0072) * (0.4 + 1.1 * mist);
    return mix(light, deep, below * 0.9);
  }

  // Light gathered on the way past an upright shaft: wide is how far it reaches.
  float shaftGlow(vec3 eye, vec3 way, float far, float axisZ, float low, float high, float wide, float soft) {
    vec2 aside = vec2(eye.x, eye.z - axisZ);
    float size = max(dot(way.xz, way.xz), 0.0001);
    float along = clamp(-dot(aside, way.xz) / size, 0.0, far);
    vec2 nearest = aside + way.xz * along;
    float height = eye.y + way.y * along;
    float inside = smoothstep(low - soft, low + soft, height) * (1.0 - smoothstep(high - soft, high + soft, height));
    float gap = dot(nearest, nearest);
    // Close to it the haze thins, or it would hide all that is there.
    float near = 0.25 + 0.75 * smoothstep(3.0, 26.0, length(aside));
    return near * inside * wide * wide / (wide * wide + gap) * smoothstep(0.0, wide * 1.5, far);
  }

  // Light gathered on the way past a soft ball of haze.
  float ballGlow(vec3 eye, vec3 way, float far, vec3 middle, float size) {
    vec3 toEye = eye - middle;
    float along = dot(toEye, way);
    float wide = sqrt(max(dot(toEye, toEye) - along * along, 0.0) + size * size * 0.12);
    float gathered = (atan((far + along) / wide) - atan(along / wide)) / wide;
    return max(gathered, 0.0) * exp(-wide / size) * size;
  }

  vec3 glows(vec3 eye, vec3 way, float far) {
    vec3 light = vec3(0.0);
    float shaft = shaftGlow(eye, way, far, -62.0, ${real(UPPER.height + 1)}, 190.0, 6.0, 5.0);
    light += vec3(0.55, 0.085, 0.050) * shaft * shaft * 0.5 + vec3(0.7, 0.36, 0.25) * shaft * shaft * shaft * shaft * 0.4;
    light += vec3(0.42, 0.040, 0.026) * shaftGlow(eye, way, far, -62.0, 6.0, 230.0, 15.0, 14.0) * 0.10;
    float low = shaftGlow(eye, way, far, MIDDLE_Z, -46.0, -8.0, 6.0, 3.0);
    light += vec3(0.95, 0.32, 0.08) * low * 0.26;
    light += vec3(0.95, 0.24, 0.045) * ballGlow(eye, way, far, vec3(0.0, ${real(GIANT.top + 3)}, MIDDLE_Z), 24.0) * 0.085;
    light += vec3(1.0, 0.26, 0.05) * ballGlow(eye, way, far, vec3(0.0, ${real(GIANT.bottom - 14)}, MIDDLE_Z), 38.0) * 0.13;
    light += vec3(0.62, 0.040, 0.020) * ballGlow(eye, way, far, vec3(0.0, ${real(CLOUDS + 26)}, MIDDLE_Z), 88.0) * 0.15;
    light += vec3(0.62, 0.050, 0.024) * ballGlow(eye, way, far, vec3(0.0, -112.0, MIDDLE_Z), 105.0) * 0.075;
    return light;
  }

  // What is left of a colour after this much air, and what the air adds to it.
  vec3 air(vec3 colour, vec3 eye, vec3 way, float far) {
    float low = clamp((-30.0 - (eye.y + way.y * far)) / 170.0, 0.0, 1.0);
    // Seen from far outside, the haze thins, so that the whole place stays in sight.
    float outside = max(length(eye - vec3(0.0, -40.0, 0.0)) - 330.0, 0.0);
    float haze = 1.0 - exp(-max(far - 40.0, 0.0) * (0.00155 + 0.0011 * low) / (1.0 + outside / 170.0));
    return mix(colour, skyLight(way, haze * haze), haze) + glows(eye, way, far);
  }
`;
