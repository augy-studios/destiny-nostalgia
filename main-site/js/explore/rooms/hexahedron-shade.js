// Explore: the light, the air and the surfaces of the desert round the
// Hexahedron. One pale light far off throws long shadows, the lit places shine
// red or white, and blue haze lies over the sand, thinner the higher you are.
import { ACROSS_CRESTS, CUBES, FIELD, LIGHT_WAY, LIT_PLACES, SAND } from "./hexahedron-ground.js";
import { BRONZE, CONCRETE, HORN, LIGHT, METAL } from "./hexahedron-shapes.js";

// The picture of the ground covers a square this wide.
export const GROUND_METRES = 420;
const GROUND_SIZES = { high: 2048, medium: 1536, low: 1024 };

// A number the way shader code wants it.
export function shaderNumber(value) {
  return value.toFixed(4);
}
// Two or three numbers as a shader's vec2 or vec3.
export function shaderVector(values) {
  return `vec${values.length}(${values.map(shaderNumber).join(", ")})`;
}

// Runs `make` for every lit place and joins the pieces of shader code.
function forPlaces(make) {
  return LIT_PLACES.map(make).join("\n    ");
}

const AIR_CODE = `
  uniform float uAirShare;
  uniform float uSeconds;
  const vec3 LIGHT_WAY = ${shaderVector(LIGHT_WAY)};
  // The sky: blue haze below, dark above, and violet over the far cube.
  vec3 skyAt(vec3 way) {
    float up = way.y;
    vec3 low = vec3(0.058, 0.118, 0.198);
    float toCube = smoothstep(0.1, 1.0, dot(normalize(way.xz + vec2(0.0001)), normalize(vec2(0.95, 0.30))));
    low = mix(low, vec3(0.088, 0.078, 0.225), toCube * 0.8);
    vec3 sky = mix(low, vec3(0.030, 0.058, 0.118), smoothstep(0.04, 0.62, up));
    sky = mix(sky, vec3(0.018, 0.028, 0.062), smoothstep(0.45, 1.0, up));
    // A pale breath where the light comes from.
    sky += vec3(0.030, 0.050, 0.060) * pow(max(dot(way, LIGHT_WAY), 0.0), 4.0);
    // Below the desert there is nothing but the dark.
    return mix(sky, vec3(0.010, 0.018, 0.042), smoothstep(-0.02, -0.5, up));
  }
  // How much of the haze lies between the eye and a place this far off.
  float hazeTo(vec3 eye, vec3 way, float far) {
    float rise = way.y * far / 42.0;
    float column = 1.0;
    if (abs(rise) > 0.001) {
      column = (1.0 - exp(-clamp(rise, -12.0, 12.0))) / rise;
    }
    float thick = 0.0060 * exp(-max(eye.y - (${shaderNumber(SAND)}), -4.0) / 42.0);
    return 1.0 - exp(-far * thick * column * uAirShare);
  }
  // The light of the lit places that hangs in the haze over them.
  vec3 placeGlow(vec3 eye, vec3 way, float far) {
    vec3 sum = vec3(0.0);
    vec3 toLamp;
    float along;
    ${forPlaces(({ at, reach, colour }) => {
    return `toLamp = ${shaderVector([at[0], SAND + 5, at[1]])} - eye;
    along = clamp(dot(toLamp, way), 0.0, far);
    toLamp -= way * along;
    toLamp.y *= 1.35;
    sum += ${shaderVector(colour)} * exp(-dot(toLamp, toLamp) / ${shaderNumber(reach * reach * 0.62)}) * smoothstep(0.0, ${shaderNumber(reach)}, far - along + ${shaderNumber(reach * 0.35)}) * smoothstep(0.0, ${shaderNumber(reach * 1.6)}, along + ${shaderNumber(reach * 0.25)});`;
  })}
    // Violet light stands over the second cube, best seen from high up.
    toLamp = ${shaderVector([CUBES[1].at[0] - 14, SAND + 26, CUBES[1].at[1]])} - eye;
    along = clamp(dot(toLamp, way), 0.0, far);
    toLamp -= way * along;
    sum += vec3(0.85, 0.30, 2.30) * exp(-dot(toLamp, toLamp) / 3400.0) * smoothstep(0.0, 60.0, far - along + 30.0) * (0.30 + 0.70 * smoothstep(8.0, 75.0, eye.y));
    return sum * 0.11;
  }
  // The sky with the haze over the sand in front of it.
  vec3 farAway(vec3 way) {
    vec3 low = skyAt(normalize(vec3(way.x, max(way.y, 0.03), way.z)));
    return mix(skyAt(way), low, hazeTo(cameraPosition, way, 900.0) * 0.7 * smoothstep(-0.12, 0.0, way.y));
  }
  vec3 throughAir(vec3 colour, vec3 place) {
    vec3 way = place - cameraPosition;
    float far = length(way);
    way /= far;
    vec3 level = normalize(vec3(way.x, max(way.y, 0.03), way.z));
    vec3 air = skyAt(level);
    // Looking down from high up, a pale mist lies over the whole field.
    float down = smoothstep(8.0, 75.0, cameraPosition.y) * smoothstep(0.05, -0.35, way.y);
    float mist = hazeTo(cameraPosition, way, far);
    return mix(colour, mix(air, vec3(0.120, 0.165, 0.200), down), min(mist * (1.0 + 0.2 * down), 1.0)) + placeGlow(cameraPosition, way, far);
  }
`;

const SURFACE_LIGHT_CODE = `
  // The light of the lit places: a round pool with a clear edge, white in its middle.
  // inPool tells how deep in one a place lies: there the far light hardly counts.
  float inPool = 0.0;
  // level is how much of it comes from all round, for a surface that looks away.
  vec3 placeLight(vec3 place, vec3 normal, float level) {
    vec3 sum = vec3(0.0);
    inPool = 0.0;
    vec3 toLamp;
    float gap;
    float pool;
    ${forPlaces(({ at, reach, colour, edge = 0.26, core = 3 }) => {
    const pale = colour.map((part) => { return part * 0.6 + 0.34; });
    return `toLamp = ${shaderVector([at[0], SAND + 10, at[1]])} - place;
    gap = length(toLamp.xz) / ${shaderNumber(reach)};
    if (gap < 1.2) {
      inPool = max(inPool, smoothstep(1.1, 0.8, gap));
      pool = smoothstep(1.02, 0.84, gap) * (${shaderNumber(edge)} + ${shaderNumber(1.06 - edge)} * exp(-gap * gap * ${shaderNumber(core)}));
      sum += mix(${shaderVector(colour)}, ${shaderVector(pale)}, exp(-gap * gap * 7.0) * 0.72) * pool * (level + (1.0 - level) * max(dot(normal, normalize(toLamp)), 0.0)) * smoothstep(-26.0, -4.0, toLamp.y);
    }`;
  })}
    return sum * 1.12;
  }
  // Light from the haze all round: more from above.
  vec3 hazeLight(vec3 normal) {
    return mix(vec3(0.012, 0.024, 0.046), vec3(0.040, 0.078, 0.132), normal.y * 0.5 + 0.5);
  }
  const vec3 LIGHT_COLOUR = vec3(0.29, 0.44, 0.55);

`;

const PLACE_VERTEX = `
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vTint;
  void main() {
    vPlace = position;
    vNormal = normal;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

// The things that stand in the desert, and the two cubes.
const THING_FRAGMENT = `
  uniform sampler2D uGrain;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vTint;
  ${AIR_CODE}
  ${SURFACE_LIGHT_CODE}
  bool isKind(float wanted) {
    return abs(vTint.a - wanted) < 0.5;
  }
  void main() {
    vec3 normal = normalize(vNormal);
    if (isKind(${LIGHT}.0)) {
      gl_FragColor = vec4(throughAir(vTint.rgb, vPlace), 1.0);
      return;
    }
    // The grain is laid on from the side a face looks at most.
    vec3 steep = abs(normal);
    vec2 spot = vPlace.xz;
    if (steep.x > steep.y && steep.x > steep.z) {
      spot = vPlace.zy;
    } else if (steep.z > steep.y) {
      spot = vPlace.xy;
    }
    vec3 broad = texture2D(uGrain, spot * 0.05).rgb;
    vec3 fine = texture2D(uGrain, spot * 0.31 + 0.4).rgb;
    float wear = broad.r * 0.7 + fine.r * 0.5;
    // Its dents and cracks catch the light.
    vec2 rises = vec2(texture2D(uGrain, spot * 0.05 + vec2(0.004, 0.0)).r, texture2D(uGrain, spot * 0.05 + vec2(0.0, 0.004)).r) - broad.r;
    vec3 dent = vec3(rises.x, 0.0, rises.y);
    if (steep.x > steep.y && steep.x > steep.z) {
      dent = vec3(0.0, rises.y, rises.x);
    } else if (steep.z > steep.y) {
      dent = vec3(rises.x, rises.y, 0.0);
    }
    normal = normalize(normal - dent * 2.6);
    float scarred = smoothstep(0.42, 0.62, texture2D(uGrain, spot * 0.022 + 0.7).b * 0.5 + broad.r * 0.5);
    vec3 colour = vTint.rgb * (0.30 + wear * 0.78 + scarred * 0.22);
    float shine = 0.0;
    if (isKind(${CONCRETE}.0)) {
      // Cast in boards: rows of them, streaks of rain, and dark patches.
      float row = abs(fract(spot.y / 2.6) - 0.5);
      float seam = smoothstep(0.5 - 0.012 - fwidth(spot.y / 2.6), 0.5, row) * smoothstep(0.3, 0.7, broad.r);
      float streaks = texture2D(uGrain, vec2(spot.x * 0.21, spot.y * 0.011)).r;
      float patches = texture2D(uGrain, spot * 0.013 + 0.3).r;
      colour = vTint.rgb * (0.30 + 0.55 * streaks + 0.45 * patches + 0.25 * fine.r) * (1.0 - seam * 0.2);
    } else if (isKind(${BRONZE}.0)) {
      // Worn metal: scratched pale, and dark in its hollows.
      colour = vTint.rgb * (0.25 + wear * 1.15);
      shine = 0.5 * fine.r;
    } else if (isKind(${METAL}.0)) {
      shine = 0.25;
      colour *= 0.7 + 0.5 * broad.b;
    } else if (isKind(${HORN}.0)) {
      float grain = texture2D(uGrain, vec2(vPlace.y * 0.03, (vPlace.x + vPlace.z) * 0.5)).r;
      colour = vTint.rgb * (0.25 + grain * 1.2);
    }
    float slant = max(dot(normal, LIGHT_WAY), 0.0);
    vec3 pooled = placeLight(vPlace, normal, 0.045) * 1.15;
    vec3 light = (LIGHT_COLOUR * slant + hazeLight(normal) * 1.5) * (1.0 - 0.8 * inPool) + pooled;
    vec3 lit = colour * light;
    vec3 toEye = normalize(cameraPosition - vPlace);
    float gleam = pow(max(dot(normal, normalize(toEye + LIGHT_WAY)), 0.0), 24.0) * shine;
    float rim = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 4.0) * shine;
    lit += (LIGHT_COLOUR * gleam + skyAt(reflect(-toEye, normal)) * rim) * (0.4 + colour * 2.0);
    gl_FragColor = vec4(throughAir(lit, vPlace), 1.0);
  }
`;

// The sand, with ripples, shadows and spilt colour out of the picture of the ground.
const SAND_VERTEX = `
  varying vec3 vPlace;
  varying vec3 vNormal;
  void main() {
    vPlace = position;
    vNormal = normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const SAND_FRAGMENT = `
  uniform sampler2D uGrain;
  uniform sampler2D uGround;
  varying vec3 vPlace;
  varying vec3 vNormal;
  ${AIR_CODE}
  ${SURFACE_LIGHT_CODE}
  const vec2 ACROSS = ${shaderVector(ACROSS_CRESTS)};
  void main() {
    vec3 way = vPlace - cameraPosition;
    float far = length(way);
    if (!gl_FrontFacing) {
      // From below there is only the dark underside of it all.
      float open = smoothstep(${shaderNumber(FIELD.radius - 10)}, ${shaderNumber(FIELD.radius + 60)}, length(vPlace.xz - ${shaderVector(FIELD.at)}));
      gl_FragColor = vec4(farAway(way / far) * mix(0.62, 1.0, open), 1.0);
      return;
    }
    vec3 normal = normalize(vNormal);
    vec2 fromField = vPlace.xz - ${shaderVector(FIELD.at)};
    vec4 ground = texture2D(uGround, fromField / ${shaderNumber(GROUND_METRES)} + 0.5);
    float shade = ground.r;
    vec3 broad = texture2D(uGrain, vPlace.xz * 0.027).rgb;
    vec3 fine = texture2D(uGrain, vPlace.xz * 0.37).rgb;
    // Ripples a hand apart run along the dunes, bend, and end where it's trodden flat.
    float bend = textureLod(uGrain, vPlace.xz * 0.013, 4.0).r * 26.0 + textureLod(uGrain, vPlace.xz * 0.03 + 0.6, 4.0).r * 9.0;
    float ripple = dot(vPlace.xz, ACROSS) * 2.7 + bend;
    float width = fwidth(ripple);
    float phase = fract(ripple);
    // The lee side of a ripple is shorter than the side the wind comes from.
    float push = smoothstep(0.55, 0.78, phase) - smoothstep(0.86, 1.0, phase) * 1.0 - 0.32;
    float strong = smoothstep(0.75, 0.12, width) * smoothstep(0.36, 0.56, broad.r + broad.b * 0.12) * smoothstep(0.55, 0.9, normal.y);
    normal = normalize(normal + vec3(ACROSS.x, 0.0, ACROSS.y) * push * strong * 0.23 * (0.6 + broad.b) + vec3(fine.r - 0.5, 0.0, fine.b - 0.5) * 0.10 * smoothstep(60.0, 5.0, far));
    vec3 colour = vec3(0.46, 0.50, 0.55) * (0.66 + broad.r * 0.34 + (fine.r - 0.5) * 0.30);
    // Pink and violet sand, spilt over the pale.
    colour = mix(colour, vec3(0.62, 0.05, 0.13) * (0.5 + fine.r), ground.g);
    colour = mix(colour, vec3(0.19, 0.07, 0.42) * (0.5 + fine.r), ground.b);
    float slant = max(dot(normal, LIGHT_WAY), 0.0);
    vec3 pooled = placeLight(vPlace, normal, 0.3);
    // For somebody down on the sand the dunes further off sink into the dark. From high up it is all pale.
    float high = smoothstep(8.0, 75.0, cameraPosition.y);
    vec3 dimmed = LIGHT_COLOUR * mix(mix(0.82, 0.24, smoothstep(22.0, 95.0, far)), 1.55, high);
    vec3 light = (dimmed * slant * shade * 1.15 + hazeLight(normal) * (0.62 + 0.38 * shade)) * (1.0 - 0.6 * inPool) + pooled * (0.45 + 0.55 * shade);
    vec3 lit = throughAir(colour * light, vPlace);
    // The slopes past the rim are bare rock that sinks into the dark.
    float away = length(fromField);
    float sunk = smoothstep(${shaderNumber(FIELD.radius + 12)}, ${shaderNumber(FIELD.radius + 95)}, away);
    lit = mix(lit, farAway(way / far) + placeGlow(cameraPosition, way / far, 5000.0), sunk);
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    // As far away as anything can be.
    gl_Position = vec4(place.xy, place.w * 0.999999, place.w);
  }
`;
const SKY_FRAGMENT = `
  uniform sampler2D uGrain;
  varying vec3 vWay;
  ${AIR_CODE}
  void main() {
    vec3 way = normalize(vWay);
    vec3 sky = farAway(way);
    // Slow, faint clouds in the haze.
    vec2 spot = way.xz / (abs(way.y) + 0.35);
    float cloud = textureLod(uGrain, spot * 0.09 + uSeconds * 0.0006, 3.0).r;
    sky *= mix(1.0, 0.88 + 0.26 * cloud, smoothstep(0.0, 0.1, way.y));
    gl_FragColor = vec4(sky + placeGlow(cameraPosition, way, 5000.0), 1.0);
  }
`;

// Lines of light that are never thinner than a pixel or two.
export const LINE_VERTEX = `
  attribute vec3 aOther;
  attribute vec3 aLine;
  uniform vec2 uFrame;
  varying float vStrength;
  varying float vSide;
  varying float vGlow;
  varying vec3 vPlace;
  void main() {
    vGlow = step(0.3, abs(aLine.y)) * sign(aLine.y);
    // aLine: which side of the line, half its width in metres, its brightness here.
    vPlace = position;
    vec4 here = projectionMatrix * viewMatrix * vec4(position, 1.0);
    vec4 there = projectionMatrix * viewMatrix * vec4(aOther, 1.0);
    // What lies behind the eye is cut off first, or the line would swell there.
    const float NEAREST = 0.15;
    vec4 first = here;
    if (here.w < NEAREST && there.w > NEAREST) {
      float cut = (NEAREST - here.w) / (there.w - here.w);
      here = mix(here, there, cut);
      vPlace = mix(position, aOther, cut);
    } else if (there.w < NEAREST && first.w > NEAREST) {
      there = mix(there, first, (NEAREST - there.w) / (first.w - there.w));
    }
    vec2 way = (there.xy / max(there.w, 0.01) - here.xy / max(here.w, 0.01)) * uFrame;
    way = normalize(way + vec2(0.00001));

    float pixels = abs(aLine.y) * projectionMatrix[1][1] * uFrame.y * 0.5 / max(here.w, 0.01);
    float shown = max(pixels, 0.85);
    vStrength = aLine.z * clamp(pixels / shown, 0.16, 1.0);
    vSide = sign(aLine.x);
    here.xy += vec2(-way.y, way.x) * aLine.x * (shown + 0.6) / uFrame * 2.0 * here.w;
    gl_Position = here;
  }
`;
const LINE_FRAGMENT = `
  varying float vStrength;
  varying float vSide;
  varying float vGlow;
  varying vec3 vPlace;
  ${AIR_CODE}
  void main() {
    vec3 way = vPlace - cameraPosition;
    float far = length(way);
    float clear = 1.0 - clamp(hazeTo(cameraPosition, way / max(far, 0.001), far), 0.0, 1.0) * 0.82;
    float soft = 1.0 - vSide * vSide * 0.75;
    vec3 colour = vec3(0.62, 1.0, 1.25);
    if (vGlow != 0.0) {
      // The glow round a ring of light: pink for some, white for the others.
      soft = 1.0 - abs(vSide);
      soft = soft * soft * (0.35 + 0.65 * soft * soft);
      colour = mix(colour, vec3(1.15, 0.20, 0.46), step(vGlow, 0.0));
    }
    gl_FragColor = vec4(colour * max(vStrength, 0.0) * soft * clear, 1.0);
  }
`;

// Makes the materials. `grain` is the plaster picture of the room.
export function createSurfaces(THREE, { grain, ground }) {
  const shared = { uGrain: { value: grain }, uGround: { value: ground }, uAirShare: { value: 1 }, uSeconds: { value: 0 }, uFrame: { value: new THREE.Vector2(1280, 720) } };
  function make(vertexShader, fragmentShader, options) {
    return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared, ...options });
  }
  const surfaces = {
    thing: make(PLACE_VERTEX, THING_FRAGMENT, {}),
    sand: make(SAND_VERTEX, SAND_FRAGMENT, { side: THREE.DoubleSide }),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, { side: THREE.BackSide, depthWrite: false }),
    line: make(LINE_VERTEX, LINE_FRAGMENT, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  };
  return {
    ...surfaces,
    uniforms: shared,
    dispose() {
      for (const material of Object.values(surfaces)) {
        material.dispose();
      }
    },
  };
}

// The picture of the ground: how much light reaches each place, and where
// coloured sand lies. `heightAt` is the sand, `shadows` are outlines, and
// `spills` are { at, half, turn, colour: "pink" or "violet", strength }.
export function paintGround(THREE, quality, { heightAt, shadows, spills }) {
  const size = GROUND_SIZES[quality];
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const brush = canvas.getContext("2d", { willReadFrequently: true });
  // First the shadows the dunes throw on each other, on a coarser square.
  const coarse = 420;
  const metres = GROUND_METRES / coarse;
  const heights = new Float32Array(coarse * coarse);
  for (let row = 0; row < coarse; row += 1) {
    for (let column = 0; column < coarse; column += 1) {
      heights[row * coarse + column] = heightAt((column + 0.5) * metres - GROUND_METRES / 2 + FIELD.at[0], (row + 0.5) * metres - GROUND_METRES / 2 + FIELD.at[1]);
    }
  }
  const flat = Math.hypot(LIGHT_WAY[0], LIGHT_WAY[2]);
  const rise = LIGHT_WAY[1] / flat;
  const small = document.createElement("canvas");
  small.width = coarse;
  small.height = coarse;
  const smallBrush = small.getContext("2d");
  const pixels = smallBrush.createImageData(coarse, coarse);
  for (let row = 0; row < coarse; row += 1) {
    for (let column = 0; column < coarse; column += 1) {
      const start = heights[row * coarse + column];
      let covered = 0;
      for (let step = 1; step < 34; step += 1) {
        const acrossTo = Math.round(column + (LIGHT_WAY[0] / flat) * step);
        const downTo = Math.round(row + (LIGHT_WAY[2] / flat) * step);
        if (acrossTo < 0 || downTo < 0 || acrossTo >= coarse || downTo >= coarse) {
          break;
        }
        covered = Math.max(covered, heights[downTo * coarse + acrossTo] - start - step * metres * rise);
      }
      const place = (row * coarse + column) * 4;
      pixels.data[place] = 255 * (1 - Math.min(1, covered / 0.45));
      pixels.data[place + 3] = 255;
    }
  }
  smallBrush.putImageData(pixels, 0, 0);
  brush.imageSmoothingEnabled = true;
  brush.imageSmoothingQuality = "high";
  brush.drawImage(small, 0, 0, size, size);
  const scale = size / GROUND_METRES;
  function spotOf([x, z]) {
    return [(x - FIELD.at[0] + GROUND_METRES / 2) * scale, (z - FIELD.at[1] + GROUND_METRES / 2) * scale];
  }
  // Then what the things throw. Only the red share of the picture is shadow.
  // They are blurred all at once, because that takes long.
  const thrown = document.createElement("canvas");
  thrown.width = size;
  thrown.height = size;
  const throwBrush = thrown.getContext("2d");
  throwBrush.fillStyle = "#00ffff";
  for (const outline of shadows) {
    throwBrush.beginPath();
    for (const point of outline) {
      throwBrush.lineTo(...spotOf(point));
    }
    throwBrush.fill();
  }
  brush.globalCompositeOperation = "multiply";
  brush.filter = `blur(${(scale * 0.22).toFixed(2)}px)`;
  brush.drawImage(thrown, 0, 0);
  brush.filter = "none";
  for (const spare of [thrown, small]) {
    spare.width = 0;
    spare.height = 0;
  }

  // Coloured sand: many small puffs, so that its edge is ragged.
  brush.globalCompositeOperation = "lighter";
  for (const { at, half, turn, colour, strength, random } of spills) {
    const [x, z] = spotOf(at);
    let tone = "0, 255, 0";
    if (colour === "violet") {
      tone = "0, 0, 255";
    }
    for (let count = 0; count < 46; count += 1) {
      const angle = random() * Math.PI * 2;
      const far = Math.sqrt(random());
      const along = Math.cos(angle) * far * half[0];
      const beside = Math.sin(angle) * far * half[1];
      const puffX = x + (along * Math.cos(turn) - beside * Math.sin(turn)) * scale;
      const puffZ = z + (along * Math.sin(turn) + beside * Math.cos(turn)) * scale;
      const radius = (0.5 + random() * 0.9) * Math.min(half[0], half[1]) * scale * 0.55;
      const puff = brush.createRadialGradient(puffX, puffZ, 0, puffX, puffZ, radius);
      puff.addColorStop(0, `rgba(${tone}, ${(strength * 0.3).toFixed(3)})`);
      puff.addColorStop(1, `rgba(${tone}, 0)`);
      brush.fillStyle = puff;
      brush.fillRect(puffX - radius, puffZ - radius, radius * 2, radius * 2);
    }
  }
  brush.globalCompositeOperation = "source-over";
  const texture = new THREE.CanvasTexture(canvas);
  // Its first row is the smallest z, as the shader counts.
  texture.flipY = false;
  texture.anisotropy = 4;
  return {
    texture,
    dispose() {
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
