// Fishing: the sky over a realistic pond.
//
// An inside-out sphere around the camera. Its shader is adapted from
// uwuStack's sky (stack-game main-site/js/scene.js, SKY_FRAGMENT; Water,
// splashes and water sounds adapted from uwuStack by Augy Studios): a
// horizon-to-zenith gradient, a hazy band at the horizon, a soft glow and an
// optional disc where the sun is, high cirrus streaks and heaped cumulus
// laid on flat planes overhead and seen in perspective, a weather "overcast"
// that thickens and greys the cloud, and the lightning flash (copied from
// uwuStack, same colour). A pond whose settings have `stars` (how bright they
// are, 1 as usual) also gets a night sky full of small ones, behind the cloud.
// It ends with the renderer's tone mapping and colour space, like the standard
// materials.
//
// The dome turns with nothing, so its uniforms are all there is to change:
// scene-ponds.js sets them from POND_SETTINGS and from the weather.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "./corner-noise.js";

const SKY_VERTEX = [
  "varying vec3 skyDirection;",
  "void main() {",
  "  skyDirection = position;",
  "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
  "}",
].join("\n");

const SKY_FRAGMENT = [
  "uniform vec3 zenithColour;",
  "uniform vec3 horizonColour;",
  "uniform vec3 hazeColour;",
  "uniform float hazeFalloff;",
  "uniform vec3 glowColour;",
  "uniform vec3 sunDirection;",
  "uniform float glowStrength;",
  "uniform float sunDisc;",
  "uniform vec3 cloudLit;",
  "uniform vec3 cloudShade;",
  "uniform float cumulusAmount;",
  "uniform float cirrusAmount;",
  "uniform float cloudCoverage;",
  "uniform float overcast;",
  "uniform float time;",
  "uniform float flash;",
  "uniform vec3 flashColour;",
  "uniform vec3 flashDirection;",
  "uniform float starAmount;",
  "varying vec3 skyDirection;",
  "",
  "// A number for one place on its own (a star). The clouds use noise().",
  "float hash(vec2 point) {",
  "  point = fract(point * vec2(123.34, 456.21));",
  "  point += dot(point, point + 45.32);",
  "  return fract(point.x * point.y);",
  "}",
  "",
  CORNER_NOISE_GLSL,
  "",
  "float fractalNoise(vec2 point) {",
  "  float total = 0.0;",
  "  float amplitude = 0.5;",
  "  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);",
  "  for (int octave = 0; octave < OCTAVES; octave++) {",
  "    total += amplitude * noise(point);",
  "    point = turn * point * 2.03 + 17.1;",
  "    amplitude *= 0.5;",
  "  }",
  "  return total;",
  "}",
  "",
  "// Two octaves, for the broad, slow fields that only steer the detail.",
  "float broadNoise(vec2 point) {",
  "  return 0.5 * noise(point) + 0.25 * noise(mat2(0.8, 0.6, -0.6, 0.8) * point * 2.03 + 17.1);",
  "}",
  "",
  "// How much cumulus there is at a point on its plane: big slow shapes for",
  "// where the clouds are, and finer billows that churn as they go.",
  "float cumulus(vec2 point) {",
  "  float shape = broadNoise(point * 0.55) * 1.33;",
  "  float billow = fractalNoise(point * 1.7 + vec2(time * 0.02, -time * 0.015));",
  "  return shape * 0.75 + billow * 0.35;",
  "}",
  "",
  "#ifdef HAS_STARS",
  "// One sheet of stars: the sky is cut into squares, and some of them hold a",
  "// star somewhere inside. `place` is in squares and `size` is how many of them",
  "// a star reaches across; few stars are bright, and those have a thin cross.",
  "vec3 starSheet(vec2 place, float size, float share) {",
  "  vec2 square = floor(place);",
  "  float chance = hash(square + 3.7);",
  "  if (chance > share) {",
  "    return vec3(0.0);",
  "  }",
  "  vec2 spot = vec2(hash(square + 11.3), hash(square + 27.9)) * 0.7 + 0.15;",
  "  vec2 away = abs(fract(place) - spot) / size;",
  "  float bright = hash(square + 41.1);",
  "  bright = 0.16 + 0.5 * bright * bright + 2.2 * smoothstep(0.93, 1.0, bright);",
  "  float twinkle = 0.85 + 0.15 * sin(time * (0.7 + 1.6 * chance / share) + chance * 90.0);",
  "  float core = exp(-dot(away, away));",
  "  float flare = exp(-away.x * 2.6 - away.y * 0.28) + exp(-away.y * 2.6 - away.x * 0.28);",
  "  float light = core * bright + flare * max(bright - 1.2, 0.0) * 0.35;",
  "  return mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.97, 0.94), hash(square + 63.5)) * light * twinkle;",
  "}",
  "#endif",
  "",
  "void main() {",
  "  vec3 direction = normalize(skyDirection);",
  "  float up = direction.y;",
  "  float above = max(up, 0.0);",
  "  vec3 colour = mix(horizonColour, zenithColour, smoothstep(0.0, 0.6, above));",
  "  float towards = max(dot(direction, sunDirection), 0.0);",
  "  float glow = pow(towards, 6.0) * 0.45 + pow(towards, 40.0) * 0.5;",
  "  colour += glowColour * glow * glowStrength;",
  "  colour += glowColour * smoothstep(0.9993, 0.9997, towards) * sunDisc * 2.5;",
  "  #ifdef HAS_STARS",
  "  if (up > 0.02) {",
  "    // Round the horizon and up: close to even squares over the part of the",
  "    // sky the camera sees. The rain's clouds hide them.",
  "    vec2 around = vec2(atan(direction.x, -direction.z), asin(min(up, 1.0)));",
  "    vec3 stars = starSheet(around * 21.0, 0.026, 0.24) + starSheet(around * 47.0 + 9.0, 0.045, 0.2) * 0.35;",
  "    colour += stars * starAmount * smoothstep(0.02, 0.14, up) * (1.0 - overcast);",
  "  }",
  "  #endif",
  "  float cloudy = 0.0;",
  "  if (up > 0.0) {",
  "    vec2 plane = direction.xz / max(up, 0.03);",
  "    vec2 wind = vec2(0.8, 0.6);",
  "    float horizonFade = smoothstep(0.0, 0.12, up);",
  "    #ifdef HAS_CIRRUS",
  "    // Cirrus: streaks drawn out along the wind, in patches.",
  "    vec2 high = plane * 0.35 + wind * time * 0.006;",
  "    vec2 comb = vec2(broadNoise(high * 0.6), broadNoise(high * 0.6 + 5.2)) * 1.33;",
  "    vec2 along = vec2(dot(high, wind), dot(high, vec2(-wind.y, wind.x)));",
  "    float streak = fractalNoise(vec2(along.x * 0.9, along.y * 5.0) + comb * 1.6);",
  "    float patches = smoothstep(0.35, 0.65, broadNoise(high * 0.35 - 3.0) * 1.33);",
  "    float cirrus = smoothstep(0.5, 0.8, streak) * patches * horizonFade;",
  "    colour = mix(colour, cloudLit, cirrus * cirrusAmount * (1.0 - overcast * 0.6));",
  "    #endif",
  "    // Cumulus, lower: shaded where there is more cloud just above (their",
  "    // undersides) and lit where there is less (their tops).",
  "    vec2 low = plane * 0.9 + wind * time * 0.03;",
  "    float density = cumulus(low) + overcast * 0.24 + (cloudCoverage - 0.5) * 0.28;",
  "    float body = smoothstep(0.5, 0.6, density);",
  "    cloudy = body * horizonFade;",
  "    if (body > 0.0) {",
  "      #ifdef HAS_CIRRUS",
  "      float upper = cumulus(low - normalize(plane + vec2(0.0001)) * 0.35);",
  "      float under = smoothstep(-0.02, 0.12, upper - density);",
  "      #else",
  "      // Cheaper: thicker cloud reads as darker underneath.",
  "      float under = smoothstep(0.55, 0.85, density) * 0.8;",
  "      #endif",
  "      vec3 cloud = mix(cloudLit, cloudShade, clamp(under + (1.0 - body) * 0.3, 0.0, 1.0));",
  "      // Thin edges let the sun through, near the glow.",
  "      cloud = mix(cloud, glowColour, clamp(glow * glowStrength * (1.0 - body) * 1.5, 0.0, 1.0));",
  "      colour = mix(colour, cloud, body * horizonFade * cumulusAmount);",
  "    }",
  "    // Rain: a grey blanket behind the heaps.",
  "    colour = mix(colour, mix(cloudLit, cloudShade, 0.55), overcast * 0.6 * (1.0 - body * cumulusAmount));",
  "  }",
  "  // Lightning: the whole sky lit for an instant, most round the bolt, the",
  "  // clouds from inside, brighter than white (from uwuStack).",
  "  if (flash > 0.0) {",
  "    float spread = 1.0 - max(dot(normalize(vec3(direction.x, 0.0, direction.z) + vec3(0.0001)), flashDirection), 0.0);",
  "    float near = exp(-spread * spread * 12.0);",
  "    float lit = flash * (0.25 + 0.75 * near) * (0.35 + 0.65 * smoothstep(0.0, 0.5, up)) * (0.6 + 0.9 * cloudy);",
  "    colour += flashColour * lit;",
  "  }",
  "  gl_FragColor = vec4(colour, 1.0);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "  // Haze at the horizon: the air between here and the far ground. Mixed",
  "  // in after tone mapping, as the scene's fog is, so the sky meets the",
  "  // fogged ground in exactly the fog's colour.",
  "  float hazeAmount = exp(-above * hazeFalloff) * 0.92;",
  "  if (up < 0.0) {",
  "    hazeAmount = 1.0;",
  "  }",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hazeColour, 1.0)).rgb, hazeAmount);",
  "}",
].join("\n");

// How many noise octaves the clouds use for a quality level.
function octavesFor(quality) {
  if (quality === "ultra") {
    return 5;
  }
  if (quality === "high") {
    return 4;
  }
  if (quality === "medium") {
    return 3;
  }
  return 2;
}

// The sky shader's switches for a quality level: the cloud octaves, and on
// high and ultra only the cirrus streaks and the cumulus self-shading (each costs as
// much as the heaps themselves).
function skyDefinesFor(quality) {
  const defines = { OCTAVES: octavesFor(quality) };
  if (quality === "high" || quality === "ultra") {
    defines.HAS_CIRRUS = 1;
  }
  return defines;
}

// How bright a pond's stars are: 0, for none, unless its settings say so.
function starsFor(settings) {
  if (settings.stars === undefined) {
    return 0;
  }
  return settings.stars;
}

// Builds the sky dome for a pond. `settings` is the pond's POND_SETTINGS
// entry. Returns { mesh, uniforms }; the uniforms are live (change them to
// change the sky).
export function makeSky(THREE, settings, quality) {
  const sunDirection = new THREE.Vector3(settings.sunDirection[0], settings.sunDirection[1], settings.sunDirection[2]).normalize();
  let flashColour = [0.82, 0.86, 1.0];
  if (settings.flashColour !== undefined) {
    flashColour = settings.flashColour;
  }
  const uniforms = {
    zenithColour: { value: new THREE.Color(settings.zenith) },
    horizonColour: { value: new THREE.Color(settings.horizon) },
    hazeColour: { value: new THREE.Color(settings.hazeColour) },
    hazeFalloff: { value: settings.hazeFalloff },
    glowColour: { value: new THREE.Color(settings.glowColour) },
    sunDirection: { value: sunDirection },
    glowStrength: { value: settings.glowStrength },
    sunDisc: { value: settings.sunDisc },
    cloudLit: { value: new THREE.Color(settings.cloudLit) },
    cloudShade: { value: new THREE.Color(settings.cloudShade) },
    cumulusAmount: { value: settings.cumulus },
    cirrusAmount: { value: settings.cirrus },
    cloudCoverage: { value: settings.cloudCoverage },
    overcast: { value: 0 },
    time: { value: 0 },
    flash: { value: 0 },
    flashColour: { value: new THREE.Color(flashColour[0], flashColour[1], flashColour[2]) },
    flashDirection: { value: new THREE.Vector3(0, 0, -1) },
    starAmount: { value: starsFor(settings) },
    cornerNumbers: { value: makeCornerNumbers(THREE) },
  };
  const defines = skyDefinesFor(quality);
  if (uniforms.starAmount.value > 0) {
    defines.HAS_STARS = 1;
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    defines,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  material.addEventListener("dispose", function disposeNumbers() {
    uniforms.cornerNumbers.value.dispose();
  });
  // Inside the camera's far plane (700 m), with the camera at its middle.
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), material);
  mesh.position.set(0, 1.7, 0.2);
  // Drawn after the other solid things (it is solid too), so the depth test
  // skips every pixel the land and trees already cover: the sky's clouds are
  // the costliest pixels in the scene. Mist and other see-through things are
  // still drawn after it.
  mesh.renderOrder = 1000;
  mesh.name = "sky";
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
