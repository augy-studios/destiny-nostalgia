// Explore: the sky round the Gardens of Esila (see gardens-of-esila-around.js):
// violet and blue, with thin streaks of cloud, a white-hot ring over the dome, and
// a rainbow to the left of it. In a storm it turns to green and black.
//
// It is painted by the pond's own dome: only the last part of its shader is new,
// so the rain, the lightning and the time still come from Fishing's weather.

import { pondColourFor } from "../../fishing/scene-post.js";
import { DOME_GLSL } from "./gardens-of-esila-around-look.js";
import { SUN_WAY } from "./gardens-of-esila-around-plan.js";

// A colour of the pictures as the shader has to draw it.
function shown(THREE, hex) {
  const colour = new THREE.Color(hex);
  const drawn = pondColourFor([colour.r, colour.g, colour.b], "aces", 1.05);
  return "vec3(" + drawn.map((part) => { return part.toFixed(5); }).join(", ") + ")";
}

// The new end of the sky's shader.
function skyCode(THREE) {
  const way = "vec3(" + SUN_WAY.map((value) => { return value.toFixed(4); }).join(", ") + ")";
  return [
    "uniform float stormy;",
    "uniform vec3 mistWhite;",
    "uniform vec3 mistShade;",
    DOME_GLSL,
    // Long threads of cloud, drawn out along one side of a flat sheet overhead.
    "float streaks(vec2 place, float seed) {",
    "  vec2 bent = place + 0.6 * vec2(broadNoise(place * 0.7 + seed), broadNoise(place * 0.7 + seed + 40.0));",
    "  bent += 0.22 * vec2(noise(place * 2.3 + seed + 5.0), noise(place * 2.3 + seed + 61.0));",
    "  return 0.50 * noise(vec2(bent.x * 0.7, bent.y * 1.7) + seed) + 0.27 * noise(vec2(bent.x * 1.7, bent.y * 3.9) + seed + 11.0) + 0.15 * noise(vec2(bent.x * 4.2, bent.y * 8.4) + seed + 23.0) + 0.08 * noise(vec2(bent.x * 9.0, bent.y * 17.0) + seed + 31.0);",
    "}",
    "void main() {",
    "  vec3 direction = normalize(skyDirection);",
    "  vec3 sunWay = " + way + ";",
    "  float up = direction.y;",
    "  float above = max(up, 0.0);",
    "  float clear = 1.0 - overcast;",
    "  float near = acos(clamp(dot(direction, sunWay), -1.0, 1.0));",
    "  float toward = 0.5 + 0.5 * dot(normalize(direction.xz + vec2(0.0001)), normalize(sunWay.xz));",
    // Pale at the horizon, slate blue, then dark violet on top.
    "  vec3 colour = mix(" + shown(THREE, "#c6cfe6") + ", " + shown(THREE, "#6c84ae") + ", smoothstep(0.0, 0.18, above));",
    "  colour = mix(colour, " + shown(THREE, "#3f5279") + ", smoothstep(0.14, 0.40, above));",
    "  colour = mix(colour, " + shown(THREE, "#1f2a4a") + ", smoothstep(0.34, 0.72, above));",
    "  colour = mix(colour, " + shown(THREE, "#221a30") + ", smoothstep(0.66, 1.0, above));",
    "  colour *= mix(0.82, 1.06, toward);",
    // Heaps of soft cloud low down, pink where the light catches them.
    "  float turn = atan(direction.x, -direction.z);",
    "  float wrapped = abs(turn);",
    "  vec2 low = vec2(wrapped * 2.1 + sign(turn) * 0.0, up * 4.6 - time * 0.0016);",
    "  low += 0.10 * vec2(noise(low * 3.1 + 5.0), noise(low * 3.1 + 33.0));",
    "  float torn = 0.15 * (noise(low * 5.3 + 2.0) - 0.5) + 0.10 * (noise(low * 11.7 + 13.0) - 0.5) + 0.05 * (noise(low * 25.0 + 29.0) - 0.5);",
    "  float heap = fractalNoise(low * vec2(1.0, 1.5) + vec2(sign(turn) * 3.0 * smoothstep(0.0, 0.5, wrapped) * smoothstep(3.1416, 2.6, wrapped), 7.0));",
    "  float bank = smoothstep(0.40, 0.72, heap + torn + 0.12 * smoothstep(0.30, 0.06, above)) * smoothstep(0.62, 0.20, above);",
    "  float crest = smoothstep(-0.02, 0.18, heap + 0.7 * torn - fractalNoise(low * vec2(1.0, 1.5) + vec2(sign(turn) * 3.0 * smoothstep(0.0, 0.5, wrapped) * smoothstep(3.1416, 2.6, wrapped), 7.35)));",
    "  vec3 bankColour = mix(" + shown(THREE, "#8f9cc6") + ", " + shown(THREE, "#e4e2f0") + ", crest);",
    "  bankColour = mix(bankColour, " + shown(THREE, "#c9a2b8") + ", 0.5 * crest * smoothstep(0.30, 0.10, above));",
    "  colour = mix(colour, bankColour, bank * 0.86 * (0.55 + 0.45 * clear));",
    // Thin streaks high up, all drawn the same way, whiter near the ring.
    "  vec2 plane = direction.xz / (above + 0.20);",
    "  vec2 turned = vec2(plane.x * 0.80 + plane.y * 0.60, -plane.x * 0.60 + plane.y * 0.80);",
    "  float thread = streaks(turned * 1.15 + vec2(time * 0.0030, 0.0), 3.0);",
    "  float veil = smoothstep(0.36, 0.86, thread + 0.5 * torn) * smoothstep(0.04, 0.22, above);",
    "  float bright = exp(-near * near * 2.2);",
    "  vec3 veilColour = mix(" + shown(THREE, "#7f86ae") + ", " + shown(THREE, "#e6ecf6") + ", clamp(bright * 1.3, 0.0, 1.0));",
    "  colour = mix(colour, veilColour, veil * (0.36 + 0.50 * bright) * (0.4 + 0.6 * clear));",
    // The hair-thin scratches of ice that show against the dark side.
    "  vec2 cell = turned * vec2(3.0, 30.0);",
    "  float scratch = smoothstep(0.80, 0.93, noise(vec2(cell.x * 0.7, cell.y))) * smoothstep(0.50, 0.70, noise(turned * 1.3 + 60.0)) * smoothstep(0.25, 0.5, above);",
    "  colour += vec3(0.05, 0.055, 0.075) * scratch * clear;",
    // The rainbow stands to the left of the ring.
    "  vec3 across = normalize(cross(sunWay, vec3(0.0, 1.0, 0.0)));",
    "  vec3 over = cross(across, sunWay);",
    "  vec2 round = vec2(dot(direction, across), dot(direction, over));",
    "  float bow = (near - 0.455) / 0.115;",
    "  vec3 bands = max(vec3(0.0), 1.0 - abs(vec3(bow - 0.72, bow - 0.5, bow - 0.26)) * vec3(3.6, 4.0, 3.6));",
    "  float bowHere = smoothstep(0.10, 0.36, -round.x) * smoothstep(-0.36, 0.06, round.y) * smoothstep(0.02, 0.2, above);",
    "  colour += bands * bands * vec3(0.11, 0.095, 0.15) * bowHere * clear;",
    // The ring: a white-hot heart low in it, haze in between, broken thin rims.
    "  float glare = exp(-near * near * 7.0);",
    "  colour = mix(colour, " + shown(THREE, "#dfe6f4") + ", clamp(glare * (0.10 + 0.95 * smoothstep(0.30, 0.75, thread)), 0.0, 0.8) * mix(0.42, 1.0, clear));",
    "  colour += vec3(0.16, 0.15, 0.22) * exp(-near * near * 40.0) * (0.12 + 0.88 * clear);",
    "  vec2 heart = round - vec2(-0.032, -0.052);",
    "  colour += vec3(3.6, 3.2, 3.5) * exp(-dot(heart, heart) * 1100.0) * clear;",
    "  colour += vec3(0.75, 0.62, 0.82) * exp(-dot(heart, heart) * 230.0) * clear;",
    "  if (near < 0.30) {",
    "    float angle = atan(round.y, round.x);",
    "    float thin = max(0.0008, fwidth(near));",
    "    float broken = noise(vec2(angle * 2.3 + 9.0, 3.0));",
    "    float finer = noise(vec2(angle * 9.0 + 30.0, near * 40.0));",
    "    for (int line = 0; line < 4; line++) {",
    "      float number = float(line);",
    "      vec2 middle = vec2(0.006 * sin(number * 2.3), 0.005 * cos(number * 1.7));",
    "      float reach = length(round - middle) - (0.158 + number * 0.0088);",
    "      float edge = smoothstep(0.0032 + thin, 0.0006, abs(reach));",
    "      float body = smoothstep(0.0066 + thin, 0.0040, abs(reach + 0.0044));",
    "      float here = smoothstep(0.34, 0.56, noise(vec2(angle * (1.3 + number * 0.6) + number * 7.0, number * 5.0)));",
    // Dark glassy pieces to the left, bright lines all round.
    "      float darkSide = smoothstep(0.1, -0.12, round.x + 0.06 * round.y) * smoothstep(0.45, 0.62, broken);",
    "      colour = mix(colour, " + shown(THREE, "#4b4a78") + ", body * here * darkSide * 0.9 * (0.3 + 0.7 * clear));",
    "      colour += vec3(0.80, 0.78, 1.0) * edge * here * (0.35 + 0.65 * finer) * (0.10 + 0.75 * clear);",
    "    }",
    "  }",
    // Rain: the ring is a pale disc behind it.
    "  colour = mix(colour, colour * 0.55 + 0.45 * horizonColour * (0.75 + 0.5 * thread), 0.75 * overcast * (1.0 - 0.6 * glare));",
    // A storm: green fire over black, curling round the place where the ring is.
    "  if (stormy > 0.0) {",
    "    vec2 curl = round * 2.2 + 0.7 * vec2(broadNoise(round * 2.0 + time * 0.015), broadNoise(round * 2.0 + 20.0 - time * 0.012));",
    "    float swirl = noise(vec2(near * 5.0 - time * 0.03, 2.2 * sin(atan(curl.y, curl.x)) + 5.0) + curl);",
    "    float fire = fractalNoise(turned * 0.85 + vec2(-time * 0.010, time * 0.004) + swirl * 0.8);",
    "    vec3 curse = mix(" + shown(THREE, "#0e1a20") + ", " + shown(THREE, "#2c5a56") + ", smoothstep(0.30, 0.62, fire));",
    "    curse = mix(curse, " + shown(THREE, "#6f9a5c") + ", smoothstep(0.55, 0.82, fire) * (0.35 + 0.65 * toward));",
    "    curse = mix(curse, " + shown(THREE, "#9cc6bc") + ", 0.75 * exp(-near * near * 14.0));",
    "    curse = mix(" + shown(THREE, "#48706f") + ", curse, smoothstep(0.0, 0.30, above));",
    "    colour = mix(colour, curse, 0.9 * stormy);",
    "  }",
    "  if (flash > 0.0) {",
    "    float spread = 1.0 - max(dot(normalize(vec3(direction.x, 0.0, direction.z) + vec3(0.0001)), flashDirection), 0.0);",
    "    colour += flashColour * flash * (0.25 + 0.75 * exp(-spread * spread * 12.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.5, up)) * (0.7 + 0.8 * bank);",
    "  }",
    "  gl_FragColor = vec4(colour, 1.0);",
    "  #include <tonemapping_fragment>",
    "  #include <colorspace_fragment>",
    // The foot of the sky is the far cloud itself, and long banks of it stand up
    // into the haze, so no line shows between the two.
    "  float hazeAmount = 0.62 * exp(-above * 9.0);",
    "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mix(hazeColour, mistWhite, 0.5), 1.0)).rgb, hazeAmount);",
    "  for (int row = 0; row < 3; row++) {",
    "    float number = float(row);",
    "    vec2 along = direction.xz * (3.2 + number * 1.9) / max(0.2, length(direction.xz)) + number * 13.0 + time * 0.0012 * (1.0 + number);",
    "    float roof = (0.150 - 0.045 * number) * fractalNoise(along) + 0.028 * noise(along * 4.7) * (1.0 - 0.2 * number);",
    "    float body = smoothstep(roof + 0.004, roof - 0.050, up);",
    "    vec3 bankTint = mix(mistWhite, mistShade, 0.42 * smoothstep(roof - 0.012, roof - 0.055, up) * (1.0 - number * 0.3) * smoothstep(-0.005, 0.03, up));",
    "    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(bankTint, 1.0)).rgb, body * 0.72);",
    "  }",
    "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mistWhite, 1.0)).rgb, smoothstep(0.030, 0.0, up));",
    // From inside the leafy dome one sees it through thick warm light.
    "  float inDome = smoothstep(DOME_REACH + 2.0, DOME_REACH - 6.0, distance(cameraPosition, DOME_MIDDLE));",
    "  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mistWhite * mix(vec3(1.05, 0.62, 0.55), vec3(2.3, 1.6, 1.5), exp(-near * near * 2.6)), 1.0)).rgb, inDome * (0.34 + 0.56 * exp(-near * near * 1.6)) * (1.0 - 0.6 * overcast));",
    "}",
  ].join("\n");
}

// Gives the pond's dome the sky that goes all the way round. `shared` are the
// garden's uniforms: the colours of the cloud. Returns the number
// that says how much of a storm there is, { value }.
export function openSky(THREE, pond, shared) {
  const stormy = { value: 0 };
  const material = pond.sky.mesh.material;
  const start = material.fragmentShader.indexOf("void main() {");
  if (start > 0) {
    material.uniforms.stormy = stormy;
    material.uniforms.mistWhite = shared.mistWhite;
    material.uniforms.mistShade = shared.mistShade;
    material.fragmentShader = material.fragmentShader.slice(0, start) + skyCode(THREE);
    material.needsUpdate = true;
  }
  return stormy;
}
