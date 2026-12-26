// Explore: how Macrocosm's floors and carved faces look. In the raid no two of them are
// alike: smooth slabs round the plates, stone like rippled sand outside them, a sunk lane of
// rounded cobbles, long scratched planks on the platforms, a dark polished wall. They are all
// one surface here, "ground", and every piece carries the number of its look (GROUND below)
// in the fourth part of its colour. The patterns are worked out in the shader, so they stay
// sharp up close, and those that stand up from the stone catch the light.
import { PLATES } from "./macrocosm-plan.js";

export const GROUND = { plain: 0, walkway: 1, smooth: 2, rippled: 3, cobbles: 4, deck: 5, planks: 6, tray: 7, terrace: 8, wall: 9, scales: 10, carved: 11 };

// The rings carved into the left wall: their middle along the hall and up.
export const CARVING = { z: 37, y: 21 };
const RINGS = [2.1, 2.9, 3.9, 5.1, 6.5, 8.1, 9.9, 12];

// A number as the shaders want it.
function number(value) {
  return value.toFixed(3);
}

// groundLook(kind, place, spot, base): the colour of a place. It also sets how high the stone
// stands there (metres), how dull and how metallic it is, and what light it gives itself.
export const GROUND_CODE = `
  uniform sampler2D noiseMap;
  float groundHeight = 0.0;
  float groundDull = 0.6;
  float groundMetal = 0.1;
  vec3 groundGlow = vec3(0.0);
  // 1 on a line that is 2 * wide metres across, softened so that it never flickers far away.
  float lineAt(float away, float wide) {
    float blur = max(fwidth(away), 0.0001);
    return smoothstep(wide + blur, max(wide - blur, 0.0), abs(away)) * min(1.0, wide * 2.4 / blur);
  }
  // The distance to the nearest of many lines, one "every" so many metres.
  float toLines(float along, float every) {
    return (abs(fract(along / every) - 0.5) - 0.5) * every;
  }
  float chance(vec2 cell) {
    return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  }
  // Black strips with flakes of gold: "away" is the distance from the middle of the strip.
  vec3 withSeam(vec3 colour, float away, float wide, vec2 spot) {
    float strip = lineAt(away, wide);
    float flakes = smoothstep(0.52, 0.62, texture2D(noiseMap, spot * vec2(0.83, 0.41)).r * 0.6 + texture2D(noiseMap, spot * 2.7).g * 0.4);
    groundHeight -= strip * 0.03;
    groundDull = mix(groundDull, 0.66, strip);
    return mix(colour, mix(vec3(0.004, 0.005, 0.005), vec3(0.5, 0.31, 0.06), flakes * 0.85), strip);
  }
  float roundedBox(vec2 away, vec2 size, float corner) {
    vec2 past = abs(away) - size + corner;
    return length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - corner;
  }
  vec3 groundLook(float kind, vec3 place, vec2 spot, vec3 base) {
    vec2 flat2 = place.xz;
    float isNear = smoothstep(0.075, 0.016, fwidth(place.x) + fwidth(place.y) + fwidth(place.z));
    float cloud = texture2D(noiseMap, flat2 * 0.043).r;
    float fine = texture2D(noiseMap, flat2 * 0.61).g;
    vec3 grain = base / 0.2;
    if (kind < 0.5) {
      return base;
    }
    if (kind < 1.5) {
      // The walkway: planks across it with fine wavy ridges, worn smooth in long patches.
      float plank = flat2.y / 1.5;
      float tone = chance(vec2(floor(plank), 3.0));
      float seams = lineAt(toLines(flat2.y, 1.5), 0.018) * (0.3 + 0.7 * smoothstep(0.4, 0.6, cloud)) + lineAt(flat2.x + (tone - 0.5) * 7.0, 0.018) * step(0.4, tone);
      float ridge = sin(flat2.y * 23.0 + texture2D(noiseMap, flat2 * vec2(0.24, 0.16)).r * 16.0 + sin(flat2.x * 0.9) * 1.4);
      float worn = smoothstep(0.42, 0.58, texture2D(noiseMap, flat2 * vec2(0.09, 0.035) + 0.2).r);
      float great = lineAt(toLines(flat2.y + 4.0, 15.0), 0.07);
      groundHeight = ridge * 0.008 * (1.0 - worn) * isNear - clamp(seams + great, 0.0, 1.0) * 0.02;
      groundDull = mix(0.72, 0.58, worn);
      vec3 colour = vec3(0.082, 0.108, 0.115) * mix(0.8, 1.2, tone) * (0.72 + 0.5 * cloud) * mix(1.0, 0.82 + 0.24 * ridge, isNear * (1.0 - worn)) * mix(vec3(1.0), grain, 0.4);
      colour *= 1.0 - 0.75 * clamp(seams + great, 0.0, 1.0);
      float moss = smoothstep(4.55, 4.85, abs(flat2.x) + (fine - 0.5) * 0.5);
      return mix(colour, vec3(0.036, 0.044, 0.018) * (0.6 + fine), moss * 0.8);
    }
    if (kind < 2.5) {
      // Smooth slabs with thin joints: rings round the plates, and long lines between them.
      float ring = min(min(distance(flat2, vec2(${number(PLATES[0][0])}, ${number(PLATES[0][2])})), distance(flat2, vec2(${number(PLATES[2][0])}, ${number(PLATES[2][2])}))), distance(flat2, vec2(${number(PLATES[1][0])}, ${number(PLATES[1][2])})));
      float joints = max(lineAt(ring - 5.9, 0.02), lineAt(ring - 7.7, 0.02));
      float isOut = step(7.7, ring);
      joints = max(joints, lineAt(toLines(flat2.y - abs(flat2.x) * 0.52, 3.1), 0.016) * isOut);
      joints = max(joints, lineAt(toLines(abs(flat2.x) + flat2.y * 0.3, 6.4), 0.016) * isOut);
      float scratch = smoothstep(0.6, 0.72, texture2D(noiseMap, vec2(flat2.x * 0.9 + flat2.y * 0.24, flat2.y * 0.035)).r);
      float slab = chance(floor(vec2((flat2.y - abs(flat2.x) * 0.52) / 3.1, (abs(flat2.x) + flat2.y * 0.3) / 6.4)));
      groundHeight = -joints * 0.02 + (fine - 0.5) * 0.004 * isNear;
      groundDull = 0.48 + 0.2 * cloud + 0.1 * slab;
      vec3 colour = mix(vec3(0.052, 0.086, 0.102), vec3(0.08, 0.122, 0.142), cloud) * (0.86 + 0.28 * slab * isOut) * mix(vec3(1.0), grain, 0.22);
      return colour * (1.0 - 0.8 * joints) + vec3(0.03, 0.042, 0.047) * scratch;
    }
    if (kind < 3.5) {
      // Stone like rippled sand: short wavy lines, all one way, with smooth worn patches.
      vec2 turned = vec2(flat2.x * 0.93 - flat2.y * 0.37 * sign(place.x), flat2.y * 0.93 + flat2.x * 0.37 * sign(place.x));
      float wave = texture2D(noiseMap, turned * vec2(0.17, 0.3)).r * 22.0;
      float ripple = sin(turned.y * 26.0 + wave) * (0.5 + texture2D(noiseMap, turned * vec2(0.5, 1.3)).g);
      float worn = smoothstep(0.5, 0.62, texture2D(noiseMap, flat2 * 0.05 + 0.3).r);
      groundHeight = ripple * 0.013 * (1.0 - worn) * isNear;
      groundDull = mix(0.76, 0.66, worn);
      return mix(vec3(0.034, 0.062, 0.077), vec3(0.075, 0.115, 0.132), worn * 0.7 + cloud * 0.3) * mix(1.0, 0.75 + 0.35 * ripple, isNear * (1.0 - worn)) * (0.8 + 0.4 * fine);
    }
    if (kind < 4.5) {
      // The lane: square panels, each full of rounded wavy stones.
      vec2 panel = floor(flat2 / 2.05);
      vec2 inside = fract(flat2 / 2.05) * 2.05;
      if (chance(panel) > 0.5) {
        inside = inside.yx;
      }
      vec2 bend = texture2D(noiseMap, flat2 * 0.23).rg - 0.5;
      vec2 stones = inside / vec2(0.66, 0.41) + bend * vec2(1.1, 1.5) + sin(inside.yx * 4.2 + panel) * vec2(0.16, 0.12);
      float row = floor(stones.y);
      stones.x += row * 0.47;
      vec2 fromMiddle = abs(fract(stones) - 0.5) * 2.0;
      float edge = pow(max(fromMiddle.x, 0.0), 3.5) + pow(max(fromMiddle.y, 0.0), 3.0);
      float body = 1.0 - smoothstep(0.35, 1.02, edge);
      float tone = chance(vec2(floor(stones.x), row) + panel * 7.0);
      vec2 toEdge = abs(fract(flat2 / 2.05) - 0.5) * 2.05;
      float frame = smoothstep(0.93, 0.975, max(toEdge.x, toEdge.y));
      groundHeight = (body * 0.05 + (fine - 0.5) * 0.02 * body) * (1.0 - frame) * isNear;
      groundDull = 0.6 + 0.2 * tone;
      vec3 colour = mix(vec3(0.008, 0.016, 0.02), mix(vec3(0.036, 0.075, 0.094), vec3(0.082, 0.152, 0.166), tone * tone), body) * (1.0 - frame * 0.7) * (0.75 + 0.5 * cloud);
      float across = min(abs(flat2.y + 17.6 + sin(flat2.x * 0.7) * 0.1), abs(flat2.y + 30.4));
      colour = withSeam(colour, across, 0.09, flat2.yx);
      return withSeam(colour, flat2.x + 0.05 * sin(flat2.y * 1.7), 0.15 * step(flat2.y, -8.2), flat2);
    }
    if (kind < 5.5) {
      // The low decks: large pale panels with long fine scratches and black seams.
      vec2 turned = vec2(flat2.x * 0.96 + flat2.y * 0.28 * sign(place.x), flat2.y * 0.96 - flat2.x * 0.28 * sign(place.x));
      float column = floor(turned.x / 3.6);
      float along = turned.y + chance(vec2(column, 5.0)) * 5.0;
      float seams = max(lineAt(toLines(turned.x, 3.6), 0.035), lineAt(toLines(along, 6.3), 0.035));
      float scratch = smoothstep(0.55, 0.75, texture2D(noiseMap, vec2(turned.x * 1.3, turned.y * 0.03)).r) + smoothstep(0.62, 0.74, texture2D(noiseMap, vec2(turned.x * 0.05, turned.y * 1.1)).g) * 0.6;
      groundHeight = -seams * 0.03 - scratch * 0.003 * isNear;
      groundDull = 0.46 + 0.2 * cloud;
      vec3 colour = vec3(0.092, 0.132, 0.15) * (0.72 + 0.56 * chance(vec2(column, floor(along / 6.3)))) * (0.8 + 0.4 * cloud) * mix(vec3(1.0), grain, 0.25);
      return mix(colour * (1.0 + scratch * 0.22), vec3(0.006, 0.01, 0.011), seams * 0.9);
    }
    if (kind < 6.5) {
      // The great platforms: long planks with fine cuts, small groups of bars, one black joint.
      float lane = floor(flat2.x / 1.25);
      float own = chance(vec2(lane, 9.0));
      float seams = lineAt(toLines(flat2.x, 1.25), 0.02);
      float cuts = lineAt(toLines(flat2.x + own * 0.4, 0.416), 0.012) * step(0.52, texture2D(noiseMap, vec2(lane * 0.13, flat2.y * 0.03)).r);
      float along = flat2.y + own * 9.0;
      float inGroup = step(fract(along / 9.0), 0.13) * step(0.45, chance(vec2(lane, floor(along / 9.0))));
      float bars = lineAt(toLines(along, 0.3), 0.075) * inGroup * step(abs(fract(flat2.x / 1.25) - 0.5), 0.34);
      float ends = lineAt(toLines(along * 0.5 + own * 3.0, 6.1), 0.012);
      float joint = lineAt(flat2.y + 17.4, 0.1);
      groundHeight = -(seams + cuts * 0.6 + ends) * 0.014 + bars * 0.03 - joint * 0.05;
      groundDull = 0.44 + 0.24 * texture2D(noiseMap, flat2 * vec2(0.4, 0.05)).r;
      vec3 colour = vec3(0.062, 0.1, 0.12) * (0.75 + 0.5 * own) * (0.8 + 0.4 * cloud) * mix(vec3(1.0), grain, 0.2);
      colour *= 1.0 - 0.7 * clamp(seams + cuts * 0.7 + ends, 0.0, 1.0);
      return mix(colour * (1.0 + bars * 0.35), vec3(0.004, 0.006, 0.007), joint);
    }
    if (kind < 7.5) {
      // The sunk floors of the triangles: nearly black, with a dull uneven shine of brown.
      float sweep = texture2D(noiseMap, flat2 * vec2(0.075, 0.041)).r * 0.6 + texture2D(noiseMap, flat2 * vec2(0.03, 0.12) + 0.5).g * 0.4;
      float shine = smoothstep(0.44, 0.68, sweep);
      float brushed = texture2D(noiseMap, vec2(flat2.x * 0.08 + flat2.y * 0.05, flat2.y * 1.4 - flat2.x)).r;
      groundHeight = (brushed - 0.5) * 0.008 * isNear + sweep * 0.05;
      groundDull = mix(0.5, 0.3, shine);
      groundMetal = 0.55;
      return mix(vec3(0.012, 0.0115, 0.011), vec3(0.17, 0.108, 0.058), shine * (0.35 + 0.65 * brushed)) * (0.7 + 0.6 * fine);
    }
    if (kind < 8.5) {
      // The top of the terrace: bare and pale, with black and gold seams in long round corners.
      float plate = chance(floor(vec2(flat2.x / 4.3, (flat2.y + 41.0) / 5.4)));
      float joints = max(lineAt(toLines(flat2.x, 4.3), 0.014), lineAt(toLines(flat2.y + 41.0, 5.4), 0.014));
      float scratch = smoothstep(0.58, 0.72, texture2D(noiseMap, vec2(flat2.x * 0.045 + flat2.y * 0.9, flat2.x * 0.09)).r) + smoothstep(0.6, 0.72, texture2D(noiseMap, vec2(flat2.x * 1.1, flat2.y * 0.05)).g);
      groundHeight = -joints * 0.015 - scratch * 0.003 * isNear;
      groundDull = 0.52 + 0.16 * cloud;
      vec3 colour = vec3(0.115, 0.17, 0.198) * (0.86 + 0.2 * plate) * (0.82 + 0.36 * cloud) * mix(vec3(1.0), grain, 0.16) * (1.0 - 0.6 * joints) * (1.0 - 0.16 * scratch);
      colour = withSeam(colour, roundedBox(flat2 - vec2(0.0, -49.6), vec2(7.4, 4.9), 2.6), 0.12, flat2);
      colour = withSeam(colour, max(abs(flat2.x), -44.7 - flat2.y), 0.125, flat2);
      return withSeam(colour, max(abs(flat2.y + 49.6), abs(flat2.x) - 7.4), 0.1, flat2.yx);
    }
    if (kind < 9.5) {
      // The dark wall under the terrace: polished metal with two thin joints, three soft lights
      // on it, a bright line at its foot, and the black and gold strip down the middle.
      float height = spot.y;
      float joints = max(lineAt(height - 2.05, 0.022), lineAt(height - 3.7, 0.022));
      float smear = texture2D(noiseMap, vec2(spot.x * 0.03, height * 0.6)).r;
      groundHeight = -joints * 0.02;
      groundDull = 0.24 + 0.12 * smear;
      groundMetal = 0.45;
      vec3 colour = vec3(0.02, 0.034, 0.04) * (0.7 + 0.6 * smear) * (1.0 - joints * 0.8);
      float lights = 0.0;
      for (int index = -1; index < 2; index += 1) {
        vec2 away = (spot - vec2(float(index) * 4.9 + 0.5, 4.75)) / vec2(1.5, 0.8);
        lights += exp(-dot(away, away));
      }
      groundGlow = vec3(0.13, 0.21, 0.225) * lights * (0.7 + 0.6 * smear) * (1.0 - joints);
      groundGlow += vec3(0.42, 0.6, 0.62) * smoothstep(0.15, 0.1, height) * smoothstep(0.02, 0.06, height);
      groundGlow *= 1.0 - lineAt(spot.x, 0.125);
      return withSeam(colour, spot.x, 0.125, spot);
    }
    if (kind < 10.5) {
      // The sunk panels of the slab blocks: squares with rows of fish scales, some left smooth.
      vec2 square = floor(spot / 0.4);
      vec2 inside = fract(spot / 0.4);
      float pick = chance(square + 3.0);
      float frame = 1.0 - smoothstep(0.02, 0.07, min(min(inside.x, 1.0 - inside.x), min(inside.y, 1.0 - inside.y)));
      float row = floor(inside.y * 2.0);
      vec2 scale = vec2(fract(inside.x * 2.0 + row * 0.5) - 0.5, fract(inside.y * 2.0));
      float far = length(vec2(scale.x, scale.y - 0.92) * vec2(1.0, 0.72));
      float rim = smoothstep(0.1, 0.04, abs(far - 0.5));
      float isScaled = step(0.24, pick) * (1.0 - frame);
      groundHeight = (rim * 0.02 * isScaled + step(pick, 0.24) * 0.012 * (1.0 - frame)) * isNear;
      groundDull = 0.46;
      groundMetal = 0.25;
      vec3 colour = vec3(0.021, 0.036, 0.042) * (0.7 + 0.7 * chance(square)) * (1.0 - frame * 0.75);
      colour += vec3(0.055, 0.074, 0.08) * rim * isScaled;
      return colour + vec3(0.07, 0.038, 0.012) * step(0.9, pick) * (1.0 - frame);
    }
    // The left wall: smooth and pale, with rings round a small spiral cut into it, and long
    // lines that swing away from them towards the way in.
    vec2 along = place.zy - vec2(${number(CARVING.z)}, ${number(CARVING.y)});
    float reach = length(along);
    float lines = 0.0;
    ${RINGS.map((ring) => { return `lines = max(lines, lineAt(reach - ${number(ring)} - 0.05 * sin(atan(along.y, along.x) * 3.0), 0.045));`; }).join("\n    ")}
    float turn = atan(along.y, along.x) / 6.28318;
    lines = max(lines, lineAt(toLines(reach - turn * 0.42, 0.42), 0.05) * step(reach, 1.5));
    float dark = smoothstep(1.7, 0.2, reach);
    for (int index = 0; index < 6; index += 1) {
      float away = length(along - vec2(4.0, 78.0)) - 84.0 - float(index) * (1.7 + float(index) * 0.35);
      lines = max(lines, lineAt(away, 0.045) * smoothstep(-3.0, 9.0, along.x));
    }
    float panel = chance(floor(place.zy / vec2(11.0, 17.0)));
    float joints = max(lineAt(toLines(place.z, 11.0), 0.03), lineAt(toLines(place.y, 17.0), 0.03));
    groundHeight = -(lines + joints) * 0.04;
    groundDull = 0.7;
    float streaks = texture2D(noiseMap, vec2(place.z * 0.11, place.y * 0.012)).r;
    return vec3(0.06, 0.112, 0.124) * (0.8 + 0.2 * panel) * (0.7 + 0.6 * streaks) * (1.0 - joints * 0.5) * (1.0 - dark * 0.6) + vec3(0.075, 0.105, 0.11) * lines;
  }
`;

// What a face of it does with the look: the colour, the light it gives, the relief and its shine.
export const GROUND_SURFACE = {
  code: GROUND_CODE,
  colour: "diffuseColor.rgb = groundLook(floor(vColor.a + 0.5), cameraPosition - vViewPosition * mat3(viewMatrix), vMapUv, diffuseColor.rgb);",
  light: "totalEmissiveRadiance += groundGlow;",
  normal: `{
    // The same sum that Three.js does for a relief picture, with the height worked out above.
    vec3 across = dFdx(-vViewPosition);
    vec3 upward = dFdy(-vViewPosition);
    vec3 first = cross(upward, normal);
    vec3 second = cross(normal, across);
    float size = dot(across, first) * faceDirection;
    vec3 slope = sign(size) * (dFdx(groundHeight) * first + dFdy(groundHeight) * second);
    normal = normalize(max(abs(size), 0.0000001) * normal - slope);
  }`,
  shine: "roughnessFactor = groundDull; metalnessFactor = groundMetal;",
};
