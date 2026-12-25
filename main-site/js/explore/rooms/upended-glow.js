// Explore: how the clouds of Dominion and the things there that are only light are
// painted. Only the shader texts; upended-shades.js makes materials of them, and
// upended-light.js their shapes.
import { AIR, real } from "./upended-air.js";
import { GIANT } from "./upended-plan.js";

// The red clouds: flat layers with holes, lit by the fire in their middle.
export const CLOUD_VERTEX = `
  attribute float layer;
  varying vec3 vPlace;
  varying float vLayer;
  void main() {
    vPlace = position;
    vLayer = layer;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
export const CLOUD_FRAGMENT = `
  varying vec3 vPlace;
  varying float vLayer;
  ${AIR}
  void main() {
    vec3 fromEye = vPlace - cameraPosition;
    float far = max(length(fromEye), 0.001);
    vec3 way = fromEye / far;
    vec2 at = vPlace.xz;
    float out_ = length(at - vec2(0.0, MIDDLE_Z));
    // The clouds wind slowly round the worm.
    float turn = uSeconds * 0.004 * (1.0 + 60.0 / (60.0 + out_));
    vec2 wound = vec2(at.x * cos(turn) - at.y * sin(turn), at.x * sin(turn) + at.y * cos(turn));
    float wide = texture2D(uSkin, wound * 0.0017 + vLayer * 0.31).r;
    float fine = texture2D(uSkin, wound * 0.0052 + vec2(vLayer * 0.17, uSeconds * 0.0011)).r;
    float tiny = texture2D(uSkin, wound * 0.027 - vec2(uSeconds * 0.0016, vLayer * 0.4)).r;
    float thick = wide * 0.55 + fine * 0.32 + tiny * 0.13;
    float cover = smoothstep(0.40 + vLayer * 0.055, 0.66 + vLayer * 0.05, thick + 0.16 * exp(-out_ / 120.0));
    // The fire lights the side of each billow that looks to it.
    vec2 inward = normalize(at - vec2(0.0, MIDDLE_Z) + 0.001);
    vec2 woundIn = vec2(inward.x * cos(turn) - inward.y * sin(turn), inward.x * sin(turn) + inward.y * cos(turn));
    float further = texture2D(uSkin, (wound + woundIn * 34.0) * 0.0052 + vec2(vLayer * 0.17, uSeconds * 0.0011)).r;
    float further2 = texture2D(uSkin, (wound + woundIn * 8.0) * 0.027 - vec2(uSeconds * 0.0016, vLayer * 0.4)).r;
    float relief = clamp(0.6 + (further - fine) * 0.95 + (further2 - tiny) * 0.28, 0.0, 1.5);
    if (vLayer < 0.5) {
      cover = 1.0;
    }
    cover *= smoothstep(0.0, 0.05, abs(way.y)) * (1.0 - smoothstep(620.0, 900.0, out_));
    float heart = 1.0 / (1.0 + out_ * out_ / 3400.0);
    float round = 1.0 / (1.0 + out_ * out_ / 15000.0);
    vec3 light = vec3(0.95, 0.20, 0.035) * heart * 0.20 + vec3(0.46, 0.028, 0.019) * round * 0.30 + vec3(0.026, 0.017, 0.020);
    // The tops are lighter, the hollows darker.
    light *= (0.08 + 1.7 * thick * thick) * (0.25 + 1.6 * relief);
    vec3 seen = air(light, cameraPosition, way, far);
    gl_FragColor = vec4(max(seen, vec3(0.0)), clamp(cover * (0.94 - 0.13 * vLayer), 0.0, 1.0));
  }
`;

// Puffs of cloud that stand up round the worm, each a soft square that faces the
// eye. puff: where on the square, how large, its own number.
export const PUFF_VERTEX = `
  uniform float uSeconds;
  attribute vec4 puff;
  varying vec4 vPuff;
  varying vec3 vPlace;
  varying vec3 vMiddle;
  void main() {
    vec3 middle = position;
    float turn = uSeconds * 0.0045;
    vec2 aside = middle.xz - vec2(0.0, ${real(GIANT.z)});
    middle.xz = vec2(aside.x * cos(turn) + aside.y * sin(turn), aside.y * cos(turn) - aside.x * sin(turn)) + vec2(0.0, ${real(GIANT.z)});
    vec4 seen = viewMatrix * vec4(middle, 1.0);
    seen.xy += puff.xy * puff.z * vec2(1.0, 0.62);
    vMiddle = middle;
    vPlace = middle + vec3(0.0, puff.y * puff.z * 0.62, 0.0);
    vPuff = puff;
    gl_Position = projectionMatrix * seen;
  }
`;
export const PUFF_FRAGMENT = `
  varying vec4 vPuff;
  varying vec3 vPlace;
  varying vec3 vMiddle;
  ${AIR}
  void main() {
    vec3 fromEye = vMiddle - cameraPosition;
    float far = max(length(fromEye), 0.001);
    vec3 way = normalize(vPlace - cameraPosition);
    vec2 at = vPuff.xy * 0.16 + vPuff.w * vec2(0.37, 0.71);
    vec2 drift = vec2(uSeconds * 0.0009, uSeconds * -0.0013);
    float wide = texture2D(uSkin, at + drift).r;
    float fine = texture2D(uSkin, at * 3.1 - drift).r;
    float out_ = length(vPuff.xy);
    float thick = 1.0 - out_ + (wide - 0.5) * 0.95 + (fine - 0.5) * 0.38;
    float cover = smoothstep(0.12, 0.85, thick) * (1.0 - smoothstep(0.82, 1.0, out_));
    float upper = texture2D(uSkin, at + drift + vec2(0.0, 0.035)).r;
    float relief = clamp(0.62 + (wide - upper) * 2.2 + vPuff.y * 0.26, 0.0, 1.4);
    float away = length(vMiddle.xz - vec2(0.0, MIDDLE_Z));
    vec3 light = vec3(0.95, 0.17, 0.03) * 0.30 / (1.0 + away * away / 2600.0) + vec3(0.46, 0.028, 0.019) * 0.34 / (1.0 + away * away / 15000.0) + vec3(0.026, 0.018, 0.021);
    light *= relief * (0.6 + 0.6 * thick);
    // Nothing to hide behind when one floats right through it.
    cover *= smoothstep(12.0, 70.0, far) * 0.46;
    gl_FragColor = vec4(max(air(light, cameraPosition, way, far), vec3(0.0)), clamp(cover, 0.0, 1.0));
  }
`;

// Round beams of light. aim.x: how bright, aim.y: 0 for the red shaft, 1 for fire.
export const BEAM_VERTEX = `
  attribute vec2 aim;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vAim;
  void main() {
    vPlace = position;
    vFacing = normal;
    vAim = aim;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
export const BEAM_FRAGMENT = `
  uniform sampler2D uSkin;
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vAim;
  void main() {
    vec3 way = normalize(vPlace - cameraPosition);
    vec3 facing = normalize(vFacing);
    float flat_ = length(way - facing * dot(way, facing));
    float inner = clamp(abs(dot(way, facing)), 0.0, 1.0);
    float angle = atan(vPlace.x, vPlace.z - 4.0) * 0.15915494;
    float streak = texture2D(uSkin, vec2(angle * 6.0, vPlace.y * 0.0035 + uSeconds * 0.05)).r;
    float light = inner * inner * vAim.x * (0.55 + 0.9 * streak);
    if (vAim.y > 1.5) {
      // The skirt is hollow: brightest where one looks along it.
      light = (1.0 - inner) * (1.0 - inner) * smoothstep(0.0, 0.16, inner) * vAim.x * (0.35 + 1.3 * streak);
    }
    vec3 colour = mix(vec3(1.0, 0.46, 0.31), mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.70, 0.32), inner), min(vAim.y, 1.0));
    gl_FragColor = vec4(colour * light * smoothstep(0.0, 3.0, length(vPlace - cameraPosition)) * (0.6 + 0.4 * flat_), 1.0);
  }
`;

// Everything thin that shines: far red ribbons, lightning and burning wisps. Each
// line is a strip that always turns its flat side to the eye.
//   line    the way it runs here, with half its width
//   kindOf  0 ribbon, 1 lightning, 2 wisp; how far along it is; its own number; side
export const STREAK_VERTEX = `
  attribute vec4 line;
  attribute vec4 kindOf;
  varying vec4 vKind;
  varying float vFar;
  void main() {
    vec3 toEye = cameraPosition - position;
    float far = max(length(toEye), 0.01);
    vec3 across = cross(line.xyz, toEye / far);
    across /= max(length(across), 0.05);
    float wide = line.w;
    if (kindOf.x < 1.5) {
      wide = max(wide, far * 0.0008);
    }
    vKind = kindOf;
    vFar = far;
    gl_Position = projectionMatrix * viewMatrix * vec4(position + across * wide * kindOf.w, 1.0);
  }
`;
export const STREAK_FRAGMENT = `
  uniform sampler2D uSkin;
  uniform float uSeconds;
  varying vec4 vKind;
  varying float vFar;
  void main() {
    float aside = clamp(1.0 - abs(vKind.w), 0.0, 1.0);
    float ends = smoothstep(0.0, 0.12, vKind.y) * (1.0 - smoothstep(0.85, 1.0, vKind.y));
    vec3 light = vec3(0.0);
    if (vKind.x < 0.5) {
      float run = texture2D(uSkin, vec2(vKind.y * 0.8 - uSeconds * 0.012, vKind.z * 0.37)).r;
      light = vec3(0.72, 0.055, 0.032) * aside * ends * smoothstep(0.35, 0.65, run) * 0.6;
    } else if (vKind.x < 1.5) {
      // Slow to come and to go: nothing here may flash.
      float beat = 0.5 + 0.5 * sin(uSeconds * 0.55 + vKind.z * 17.0);
      light = mix(vec3(1.0, 0.36, 0.09), vec3(1.0, 0.82, 0.5), aside) * aside * (0.12 + 0.88 * beat * beat * beat) * 0.8 * (1.0 - smoothstep(0.7, 1.0, vKind.y));
    } else {
      float first = texture2D(uSkin, vec2(vKind.y * 0.45 - uSeconds * 0.016, vKind.w * 0.22 + vKind.z * 0.61)).r;
      float second = texture2D(uSkin, vec2(vKind.y * 1.3 - uSeconds * 0.034, vKind.w * 0.5 + vKind.z * 0.23)).r;
      float threads = 1.0 - smoothstep(0.0, 0.16, abs(first - 0.5));
      threads = threads * 0.75 + (1.0 - smoothstep(0.0, 0.11, abs(second - 0.5))) * 0.45;
      light = mix(vec3(0.95, 0.12, 0.022), vec3(1.0, 0.56, 0.18), (1.0 - vKind.y) * threads) * (threads * 0.62 + 0.10) * aside * ends * (1.05 - vKind.y * 0.75) * 0.4;
      light *= smoothstep(4.0, 30.0, vFar);
    }
    gl_FragColor = vec4(light * exp(-vFar * 0.0011), 1.0);
  }
`;

// Embers that drift upwards. ember: its own number, its size, its speed.
export const EMBER_VERTEX = `
  uniform float uSeconds;
  uniform float uPixels;
  attribute vec3 ember;
  varying float vLight;
  void main() {
    vec3 place = position;
    float rise = uSeconds * ember.z;
    place.y = -90.0 + mod(position.y + 90.0 + rise, 190.0);
    place.x += sin(uSeconds * 0.21 + ember.x * 40.0) * 2.2;
    place.z += cos(uSeconds * 0.17 + ember.x * 90.0) * 2.2;
    vec4 seen = viewMatrix * vec4(place, 1.0);
    float far = max(-seen.z, 0.1);
    float size = ember.y * uPixels / far;
    vLight = min(1.0, 0.16 + size * size * 0.9) * smoothstep(0.6, 3.0, far) * (0.5 + 0.5 * sin(uSeconds * 0.9 + ember.x * 60.0));
    vLight *= smoothstep(-90.0, -70.0, place.y) * (1.0 - smoothstep(75.0, 100.0, place.y));
    gl_PointSize = clamp(size, 1.5, 14.0);
    gl_Position = projectionMatrix * seen;
  }
`;
export const EMBER_FRAGMENT = `
  varying float vLight;
  void main() {
    float out_ = length(gl_PointCoord - 0.5) * 2.0;
    float light = max(1.0 - out_, 0.0);
    gl_FragColor = vec4(vec3(2.6, 0.95, 0.30) * light * vLight, 1.0);
  }
`;
