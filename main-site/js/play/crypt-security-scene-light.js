// Crypt Security: light for the 3D rooms (see crypt-security-scene.js). The lamps of a floor are
// worked out once while the room is built, with shadows, and kept in the corners of the models
// and in one light picture for the ground. The shaders here draw that, plus the few lamps that
// change, glowing parts, shine, and haze that is cyan over the light room and brown over the dark.

import { clamp } from "./crypt-security-scene-paint.js";

export const SLOT_COUNT = 54;
export const LIVE_LAMPS = 4;

/* ---- Working out the light ---- */

// How far a flat place lies outside a thing that throws shadow (0 or less is inside).
function gapTo(thing, x, z) {
  if (thing.kind === "post") {
    return Math.hypot(x - thing.x, z - thing.z) - thing.radius;
  }
  const deltaX = x - thing.x;
  const deltaZ = z - thing.z;
  const across = Math.abs(deltaX * thing.cos - deltaZ * thing.sin) - thing.halfWidth;
  const along = Math.abs(deltaX * thing.sin + deltaZ * thing.cos) - thing.halfDepth;
  return Math.hypot(Math.max(across, 0), Math.max(along, 0)) + Math.min(0, Math.max(across, along));
}

// Whether a thing stands between two places. Both kinds are upright, so it's a flat crossing test
// and then a look at the height there.
function blocks(thing, from, to) {
  const deltaX = to[0] - from[0];
  const deltaZ = to[2] - from[2];
  let enter = 0;
  let leave = 1;
  if (thing.kind === "post") {
    const startX = from[0] - thing.x;
    const startZ = from[2] - thing.z;
    const squared = deltaX * deltaX + deltaZ * deltaZ + 1e-9;
    const half = startX * deltaX + startZ * deltaZ;
    const rest = half * half - squared * (startX * startX + startZ * startZ - thing.radius * thing.radius);
    if (rest <= 0) {
      return false;
    }
    enter = Math.max(enter, (-half - Math.sqrt(rest)) / squared);
    leave = Math.min(leave, (-half + Math.sqrt(rest)) / squared);
  } else {
    const startX = from[0] - thing.x;
    const startZ = from[2] - thing.z;
    const starts = [startX * thing.cos - startZ * thing.sin, startX * thing.sin + startZ * thing.cos];
    const steps = [deltaX * thing.cos - deltaZ * thing.sin, deltaX * thing.sin + deltaZ * thing.cos];
    const halves = [thing.halfWidth, thing.halfDepth];
    for (let side = 0; side < 2; side += 1) {
      if (Math.abs(steps[side]) < 1e-7) {
        if (Math.abs(starts[side]) > halves[side]) {
          return false;
        }
      } else {
        const first = (-halves[side] - starts[side]) / steps[side];
        const second = (halves[side] - starts[side]) / steps[side];
        enter = Math.max(enter, Math.min(first, second));
        leave = Math.min(leave, Math.max(first, second));
      }
    }
  }
  if (enter >= leave) {
    return false;
  }
  const firstHeight = from[1] + (to[1] - from[1]) * enter;
  const secondHeight = from[1] + (to[1] - from[1]) * leave;
  return Math.max(firstHeight, secondHeight) > thing.bottom && Math.min(firstHeight, secondHeight) < thing.top;
}

// A round thing that throws shadow.
export function shadowPost(x, z, radius, bottom, top) {
  return { kind: "post", x, z, radius, bottom, top };
}

// A square one, turned round its middle.
export function shadowBlock(x, z, width, depth, bottom, top, turn) {
  return { kind: "block", x, z, halfWidth: width / 2, halfDepth: depth / 2, bottom, top, cos: Math.cos(turn), sin: Math.sin(turn) };
}

// Makes the function that gives the light at a place with a normal. A lamp is
// { at: [x, y, z], colour: [r, g, b], reach, only (null, or -1 west and 1 east), down (points down) }.
export function makeLighting({ lamps, shadows, skyAt }) {
  const result = [0, 0, 0];
  return function lightAt(x, y, z, normalX, normalY, normalZ, isGround) {
    const sky = skyAt(x, y, z, normalY);
    let shade = 1;
    const near = [];
    for (const thing of shadows) {
      const gap = gapTo(thing, x, z);
      near.push(gap);
      if (isGround && gap < 2 && thing.bottom < y + 0.4 && thing.top > y + 0.25) {
        shade *= 1 - 0.62 * Math.exp(-Math.max(gap, 0) / 0.42);
      }
    }
    result[0] = sky[0] * shade;
    result[1] = sky[1] * shade;
    result[2] = sky[2] * shade;
    const start = [x + normalX * 0.06, y + normalY * 0.06, z + normalZ * 0.06];
    for (const lamp of lamps) {
      const deltaX = lamp.at[0] - x;
      const deltaY = lamp.at[1] - y;
      const deltaZ = lamp.at[2] - z;
      const distance = Math.hypot(deltaX, deltaY, deltaZ) + 0.001;
      if (distance > lamp.reach * 3.2) {
        continue;
      }
      let facing = (deltaX * normalX + deltaY * normalY + deltaZ * normalZ) / distance;
      facing = facing * 0.85 + 0.15;
      if (facing <= 0) {
        continue;
      }
      let strength = facing / (1 + (distance * distance) / (lamp.reach * lamp.reach * 0.3));
      if (lamp.down) {
        strength *= clamp((deltaY / distance) * 1.3 - 0.1, 0, 1);
      }
      if (lamp.only && (x + 0.8) * lamp.only < 0) {
        strength *= 0.12;
      }
      if (strength < 0.004) {
        continue;
      }
      let isShaded = false;
      for (let index = 0; index < shadows.length; index += 1) {
        // A model doesn't shade itself: its own faces do that by turning away.
        if (near[index] < 0.12 && !isGround) {
          continue;
        }
        if (blocks(shadows[index], start, lamp.at)) {
          isShaded = true;
          break;
        }
      }
      if (isShaded) {
        strength *= 0.1;
      }
      result[0] += lamp.colour[0] * strength;
      result[1] += lamp.colour[1] * strength;
      result[2] += lamp.colour[2] * strength;
    }
    return result;
  };
}

// The light picture for the ground: width by height places over `area` [left, top, right, bottom].
// The square root is kept, so dark places stay smooth. Bright light is cut at 4.
export function paintGroundLight(lightAt, area, width, height, heightAt) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(width, height);
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const x = area[0] + ((column + 0.5) / width) * (area[2] - area[0]);
      const z = area[1] + ((row + 0.5) / height) * (area[3] - area[1]);
      const light = lightAt(x, heightAt(x, z), z, 0, 1, 0, true);
      const spot = (row * width + column) * 4;
      for (let part = 0; part < 3; part += 1) {
        image.data[spot + part] = Math.sqrt(clamp(light[part] / 4, 0, 1)) * 255;
      }
      image.data[spot + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

/* ---- The shaders ---- */

const SHARED = `
  uniform float time;
  uniform float isBelow;
  uniform vec3 fogLight;
  uniform vec3 fogDark;
  uniform vec2 fogAmount;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // Haze between the eye and a place: how much there is (a), and its colour. The part of the way
  // on the light side is cyan and thick, the part on the dark side thin and brown.
  vec4 hazeTo(vec3 place) {
    vec3 way = place - cameraPosition;
    float whole = length(way);
    float line = mix(-0.8, 0.0, isBelow);
    float eye = cameraPosition.x - line;
    float there = place.x - line;
    float lightShare = 1.0;
    if (eye * there < 0.0) {
      float cut = eye / (eye - there);
      lightShare = eye > 0.0 ? cut : 1.0 - cut;
    } else if (eye < 0.0) {
      lightShare = 0.0;
    }
    float lightHaze = 1.0 - exp(-max(whole * lightShare - 3.0 * (1.0 - isBelow), 0.0) * fogAmount.x);
    float darkHaze = 1.0 - exp(-whole * (1.0 - lightShare) * fogAmount.y);
    vec3 look = way / max(whole, 0.001);
    float high = smoothstep(-0.05, 0.4, look.y) * (0.6 + 0.4 * look.z * 0.5) * (1.0 - isBelow);
    vec3 bright = fogLight * (1.0 + high * 0.9);
    float drift = 0.86 + 0.28 * noise(place.xz * 0.13 + vec2(time * 0.04, place.y * 0.2));
    lightHaze *= drift;
    float whole2 = 1.0 - (1.0 - lightHaze) * (1.0 - darkHaze);
    vec3 colour = (bright * lightHaze + fogDark * darkHaze * (1.0 - lightHaze * step(0.0, eye))) / max(whole2, 0.001);
    return vec4(colour, whole2);
  }
  // Film like: soft shoulder, deep blacks.
  vec3 develop(vec3 c) {
    c = max(c - 0.0015, 0.0);
    c = max(mix(vec3(dot(c, vec3(0.25, 0.6, 0.15))), c, 1.14), 0.0);
    c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  }
`;

export const SURFACE_VERTEX = `
  attribute vec4 paint;
  attribute vec2 glow;
  attribute vec3 baked;
  uniform vec3 slots[${SLOT_COUNT}];
  varying vec2 vUv;
  varying vec4 vPaint;
  varying vec3 vGlow;
  varying vec3 vBaked;
  varying vec3 vPlace;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vPaint = paint;
    vGlow = glow.x * slots[int(glow.y + 0.5)];
    vBaked = baked;
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

export const SURFACE_FRAGMENT = `
  uniform sampler2D map;
  uniform sampler2D groundLight;
  uniform vec4 groundArea;
  uniform float shine;
  uniform vec3 liveAt[${LIVE_LAMPS}];
  uniform vec4 liveColour[${LIVE_LAMPS}];
  uniform vec3 glintAt[4];
  uniform vec3 glintColour[4];
  varying vec2 vUv;
  varying vec4 vPaint;
  varying vec3 vGlow;
  varying vec3 vBaked;
  varying vec3 vPlace;
  varying vec3 vNormal;
  ${SHARED}
  void main() {
    vec4 painted = texture2D(map, vUv);
    float alpha = painted.a * vPaint.a;
    #ifdef CUT
      if (alpha < 0.02) { discard; }
    #endif
    vec3 base = painted.rgb * vPaint.rgb;
    vec3 normal = normalize(vNormal);
    if (!gl_FrontFacing) { normal = -normal; }
    vec3 eye = normalize(cameraPosition - vPlace);
    vec3 light = vBaked;
    #ifdef GROUND
      light = texture2D(groundLight, (vPlace.xz - groundArea.xy) / groundArea.zw).rgb;
      light = light * light * 4.0;
      // Damp patches: darker and glossier.
      float damp = smoothstep(0.52, 0.7, noise(vPlace.xz * 0.55) * 0.7 + noise(vPlace.xz * 2.3) * 0.3);
      base *= 1.0 - damp * mix(0.12, 0.36, isBelow);
    #else
      float damp = 0.0;
    #endif
    for (int index = 0; index < ${LIVE_LAMPS}; index += 1) {
      vec3 way = liveAt[index] - vPlace;
      float away = length(way);
      float facing = max(dot(normal, way / max(away, 0.01)) * 0.8 + 0.2, 0.0);
      light += liveColour[index].rgb * facing / (1.0 + away * away / (liveColour[index].a * liveColour[index].a * 0.25));
    }
    float body = dot(vBaked, vec3(0.33));
    #ifdef GROUND
      body = dot(light, vec3(0.33));
    #endif
    // Shine from the strongest lamps, broken up by the dirt.
    vec3 sheen = vec3(0.0);
    float rough = clamp(painted.g * 1.35 - 0.35, 0.0, 1.0) * shine * (1.0 + damp * 2.4);
    for (int index = 0; index < 4; index += 1) {
      vec3 way = normalize(glintAt[index] - vPlace);
      float hit = max(dot(normal, normalize(way + eye)), 0.0);
      sheen += glintColour[index] * (pow(hit, 90.0) * 0.8 + pow(hit, 18.0) * 0.14);
    }
    float edge = pow(1.0 - max(dot(normal, eye), 0.0), 4.0);
    sheen = sheen * rough * clamp(body * 2.2, 0.0, 1.0) + light * edge * 0.3 * rough;
    vec3 colour = base * light + painted.rgb * vGlow + sheen;
    vec4 haze = hazeTo(vPlace);
    #ifdef ADDED
      colour = painted.rgb * vPaint.rgb * vGlow;
      gl_FragColor = vec4(colour * (1.0 - haze.a * 0.75) * alpha, 1.0);
    #else
      colour = mix(colour, haze.rgb, haze.a);
      gl_FragColor = vec4(colour, alpha);
    #endif
    #ifdef STRAIGHT
      gl_FragColor.rgb = develop(gl_FragColor.rgb);
    #endif
  }
`;

// Glass full of drifting sparks and slow spiral lines. paint.a holds how milky the glass is: the
// round columns are frosted all through, with thin slanted lines and a brighter core, and the pipe
// bends are nearly clear, with a bright rim. What comes out is already multiplied by its cover.
export const SPARK_FRAGMENT = `
  varying vec2 vUv;
  varying vec4 vPaint;
  varying vec3 vGlow;
  varying vec3 vBaked;
  varying vec3 vPlace;
  varying vec3 vNormal;
  ${SHARED}
  float sparks(vec2 p, float amount) {
    vec2 cell = floor(p);
    vec2 spot = fract(p) - 0.5;
    vec2 shift = vec2(hash(cell), hash(cell + 7.3)) - 0.5;
    float size = 0.035 + 0.075 * hash(cell + 3.1);
    float angle = hash(cell + 2.2) * 3.0;
    vec2 away = spot - shift * 0.7;
    away = vec2(away.x * cos(angle) - away.y * sin(angle), away.x * sin(angle) + away.y * cos(angle));
    float turned = max(abs(away.x), abs(away.y) * 2.2);
    return step(1.0 - amount, hash(cell + 11.9)) * (1.0 - smoothstep(size * 0.5, size, turned)) * (0.4 + 0.6 * hash(cell + 5.0));
  }
  // Thin lines that wind round the glass: 1 on a line, 0 between two. Whole numbers of turns meet at the seam.
  float linesOf(float turns, float climb, float thin) {
    float share = abs(fract(vUv.x * turns + vUv.y * climb - time * 0.03) * 2.0 - 1.0);
    return pow(share, thin);
  }
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 eye = normalize(cameraPosition - vPlace);
    float facing = dot(normal, eye);
    // Only the near side of the glass is drawn.
    if (facing < 0.0) { discard; }
    float rim = pow(1.0 - facing, 2.4);
    float soft = noise(vec2(vUv.x * 3.0 + vUv.y * 1.6, vUv.y * 0.7 - time * 0.05));
    vec3 colour;
    float cover;
    if (vPaint.a > 0.5) {
      float core = pow(facing, 1.6);
      float lines = linesOf(17.0, 5.0, 8.0);
      float faint = linesOf(-11.0, 4.0, 5.0);
      colour = vPaint.rgb * (0.2 + 0.56 * core + 0.12 * soft) * (0.94 + 0.12 * faint);
      colour *= 0.78 + 0.34 * smoothstep(0.0, 1.0, vUv.y);
      colour += vec3(0.34, 0.5, 0.58) * lines * 0.7 * (0.35 + 0.65 * core);
      colour *= vGlow * 2.0;
      cover = 1.0;
    } else {
      float lines = linesOf(13.0, 1.3, 9.0);
      vec2 flow = vec2(vUv.x * 34.0 + vUv.y * 4.0, vUv.y * 17.0 - time * 0.3);
      float bright = sparks(flow, 0.6) + sparks(flow * 1.7 + 4.0, 0.42) * 0.8 + sparks(flow * 0.6 + 9.0, 0.32);
      colour = vPaint.rgb * (0.05 + 0.14 * soft + 0.26 * lines) * vGlow;
      colour += mix(vPaint.rgb, vec3(0.3, 0.62, 0.8), 0.45) * rim * 1.15;
      colour += vec3(0.75, 0.92, 1.0) * bright * 0.95;
      cover = clamp(0.24 + 0.66 * rim + 0.1 * lines + bright, 0.0, 1.0);
      // One long soft shine along the glass.
      float hit = pow(max(dot(normal, normalize(vec3(0.3, 0.9, 0.4))), 0.0), 30.0);
      colour += vec3(0.4, 0.68, 0.78) * hit * 0.42 + vBaked * 0.05;
    }
    vec4 haze = hazeTo(vPlace);
    colour = mix(colour, haze.rgb * cover, haze.a);
    gl_FragColor = vec4(colour, cover);
    #ifdef STRAIGHT
      gl_FragColor.rgb = develop(gl_FragColor.rgb / max(cover, 0.01)) * cover;
    #endif
  }
`;

// Soft glows that always face you. The corner is kept in uv and the size in normal.x, how wide
// they are in normal.y.
export const HALO_VERTEX = `
  attribute vec4 paint;
  attribute vec2 glow;
  uniform vec3 slots[${SLOT_COUNT}];
  varying vec2 vUv;
  varying vec3 vGlow;
  varying vec3 vPlace;
  void main() {
    vUv = uv;
    vGlow = paint.rgb * glow.x * slots[int(glow.y + 0.5)];
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 seen = viewMatrix * vec4(vPlace, 1.0);
    seen.xy += (uv - 0.5) * vec2(normal.x * normal.y, normal.x);
    seen.z += 0.25;
    gl_Position = projectionMatrix * seen;
  }
`;

export const HALO_FRAGMENT = `
  varying vec2 vUv;
  varying vec3 vGlow;
  varying vec3 vPlace;
  ${SHARED}
  void main() {
    float away = length(vUv - 0.5) * 2.0;
    float soft = max(1.0 - away, 0.0);
    vec4 haze = hazeTo(vPlace);
    gl_FragColor = vec4(vGlow * (soft * soft * 0.35 + soft * soft * soft * soft * 0.65) * (1.0 - haze.a * 0.6), 1.0);
  }
`;

// Flames for the burning basement: quads that face you, eaten away by rising noise.
export const FIRE_FRAGMENT = `
  uniform float fire;
  varying vec2 vUv;
  varying vec3 vGlow;
  varying vec3 vPlace;
  ${SHARED}
  void main() {
    float seed = vPlace.x * 3.1 + vPlace.z * 1.7;
    vec2 p = vec2((vUv.x - 0.5) * 3.2, vUv.y * 2.2);
    float turn = noise(p * 1.5 + vec2(seed, -time * 1.9)) * 0.6 + noise(p * 3.6 + vec2(seed + 4.0, -time * 3.1)) * 0.4;
    float shape = (1.0 - abs(vUv.x - 0.5) * 2.0) * (1.0 - vUv.y) * smoothstep(0.0, 0.08, vUv.y);
    float body = smoothstep(0.32, 0.75, shape * 1.25 + turn * 0.62 - 0.3 + fire * 0.12) * fire;
    vec3 colour = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.18), body) * body * 2.6;
    gl_FragColor = vec4(colour, 1.0);
  }
`;

export const SCREEN_VERTEX = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// The bright parts, small.
export const BRIGHT_FRAGMENT = `
  uniform sampler2D source;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 sum = vec3(0.0);
    for (int index = 0; index < 4; index += 1) {
      vec2 shift = vec2(index == 0 || index == 2 ? -1.0 : 1.0, index < 2 ? -1.0 : 1.0);
      sum += min(texture2D(source, vUv + shift * texel).rgb, vec3(12.0));
    }
    sum *= 0.25;
    float light = max(sum.r, max(sum.g, sum.b));
    gl_FragColor = vec4(sum * smoothstep(0.55, 1.7, light), 1.0);
  }
`;

export const BLUR_FRAGMENT = `
  uniform sampler2D source;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(source, vUv).rgb * 0.227;
    sum += (texture2D(source, vUv + texel * 1.385).rgb + texture2D(source, vUv - texel * 1.385).rgb) * 0.316;
    sum += (texture2D(source, vUv + texel * 3.231).rgb + texture2D(source, vUv - texel * 3.231).rgb) * 0.0703;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

// The finished picture: the room, its bloom, dark corners, and a little grain.
export const FINISH_FRAGMENT = `
  uniform sampler2D source;
  uniform sampler2D bloom;
  uniform sampler2D wideBloom;
  uniform float vignette;
  varying vec2 vUv;
  ${SHARED}
  void main() {
    vec3 colour = texture2D(source, vUv).rgb + texture2D(bloom, vUv).rgb * 0.4 + texture2D(wideBloom, vUv).rgb * 0.45;
    float away = length((vUv - 0.5) * vec2(1.15, 1.0));
    colour *= 1.0 - smoothstep(0.32, 0.86, away) * vignette;
    colour = develop(colour);
    colour += (hash(vUv * 917.0 + fract(time) * 3.0) - 0.5) * 0.016;
    gl_FragColor = vec4(colour, 1.0);
  }
`;
