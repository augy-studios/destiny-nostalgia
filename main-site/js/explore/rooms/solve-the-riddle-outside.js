// Explore: what Flooded Inspection looks like from outside: the Sunken Pyramid
// in its green swamp, after the picture of it seen from the swamp: a dark
// smooth pyramid with a step in its left edge, a broken crust on its right one
// and long scratches down its face, a smaller one leaning on it, shelves of
// mossy rock in misty water, standing stones, trees with hanging roots, and a
// green sky with a torn bright patch and an amber streak.
//
// The other sides of the pyramid, and the swamp behind you, are guesses in the
// same manner. From close by the pyramid's near side opens, so that you look in
// at the rooms.
import { PYRAMID, SMALL_PYRAMID, SWAMP_WATER, VIEWPOINT, noiseAt, outsidePyramid, swampAt } from "./solve-the-riddle-flooded-plan.js";
import { growTree } from "./solve-the-riddle-plants.js";
import { createShapes, createSheets } from "./solve-the-riddle-shapes.js";

const DETAILS = {
  high: { land: 180, faces: 44, rocks: 90, trees: 34, canopies: 120, cards: 1 },
  medium: { land: 88, faces: 28, rocks: 42, trees: 19, canopies: 76, cards: 0.8 },
  low: { land: 80, faces: 22, rocks: 34, trees: 13, canopies: 36, cards: 0.6 },
};
// The land reaches this far from its middle and is lost in the mist before.
const LAND_MIDDLE = [70, 380];
const LAND_REACH = 1000;
// Half the side of the fine piece of land round the place to stand on.
const STAND_REACH = 44;
const WATER_REACH = 5200;
const SKY_RADIUS = 1000;
// How thick the mist is.
const DENSITY = 0.0026;
// From this near the pyramid is open, from this far it is shut, metres.
const OPEN_FROM = 58;
const SHUT_FROM = 78;

// The light that a colour measured in a picture (0 to 255) needs before the
// room's last step makes a picture of it (FINISH_FRAGMENT in the game's glow).
export function seenAs(red, green, blue) {
  return [red, green, blue].map((part) => {
    const value = Math.min((part / 255) ** 2.2, 0.97);
    const square = 2.51 - 2.43 * value;
    const line = 0.03 - 0.59 * value;
    return (-line + Math.sqrt(line * line + 4 * square * 0.14 * value)) / (2 * square) / 1.08;
  });
}

function glslColour(red, green, blue) {
  return `vec3(${seenAs(red, green, blue).map((part) => { return part.toFixed(4); }).join(", ")})`;
}

const SKY_CODE = `
  uniform sampler2D uNoise;
  uniform float uSeconds;
  uniform float uDark;
  uniform float uDensity;
  float lump(vec3 way, vec2 at, vec2 wide) {
    // at and wide are how far round (0 is -z, right is more) and how high up.
    float round = atan(way.x, -way.z) - at.x;
    round = mod(round + 3.14159, 6.28318) - 3.14159;
    vec2 gap = vec2(round, asin(clamp(way.y, -1.0, 1.0)) - at.y) / wide;
    return exp(-dot(gap, gap));
  }
  // The same sky without its rags and streaks, for what stands far off in the
  // mist: a cloud's pattern must not show on a pyramid before it.
  vec3 mistAt(vec3 look) {
    vec3 way = normalize(vec3(look.x, max(look.y, 0.0) * 0.8 + 0.03, look.z));
    vec3 colour = mix(${glslColour(122, 132, 88)}, ${glslColour(66, 78, 36)}, smoothstep(0.0, 0.42, way.y));
    colour = mix(colour, ${glslColour(34, 40, 19)}, smoothstep(0.5, 1.1, way.y) * 0.8);
    colour = mix(colour, ${glslColour(128, 156, 92)}, 0.6 * lump(way, vec2(0.3, 0.68), vec2(0.34, 0.28)));
    colour = mix(colour, ${glslColour(54, 55, 27)}, 0.8 * lump(way, vec2(0.42, 0.41), vec2(0.5, 0.125)));
    colour = mix(colour, ${glslColour(156, 148, 98)}, 0.7 * lump(way, vec2(0.36, 0.06), vec2(0.4, 0.06)));
    colour = mix(colour, ${glslColour(160, 192, 140)}, 0.95 * lump(way, vec2(-0.42, 0.06), vec2(0.26, 0.16)));
    // Looking down into it, it is one even green.
    return mix(colour, ${glslColour(96, 116, 74)}, smoothstep(0.12, 0.5, -look.y));
  }
  vec3 skyAt(vec3 way) {
    float up = max(way.y, 0.0);
    vec2 spot = way.xz / (up + 0.32);
    // Cloud in rags of every size, each pushed about by the larger ones.
    vec2 push = texture2D(uNoise, spot * 0.09 + uSeconds * 0.0004).rg - 0.5;
    float broad = texture2D(uNoise, spot * 0.055 + uSeconds * 0.0004).r;
    float fine = texture2D(uNoise, spot * vec2(0.2, 0.13) + push * 0.12 - uSeconds * 0.0007).r;
    float rags = texture2D(uNoise, spot * vec2(0.52, 0.36) + push * 0.2).g * 0.6 + texture2D(uNoise, spot * vec2(1.3, 0.9) + push * 0.35).r * 0.4;
    vec3 colour = mix(${glslColour(122, 132, 88)}, ${glslColour(66, 78, 36)}, smoothstep(0.0, 0.42, up + (broad - 0.5) * 0.25));
    colour = mix(colour, ${glslColour(34, 40, 19)}, smoothstep(0.5, 1.1, up + (fine - 0.5) * 0.5 + (rags - 0.5) * 0.3));
    colour *= 0.86 + 0.5 * (rags - 0.25) * smoothstep(0.03, 0.3, up);
    // The torn bright patch.
    vec2 torn = vec2(fine - 0.5, rags - 0.5);
    vec3 bright = normalize(way + vec3(torn.x * 0.2, torn.y * 0.16, 0.0));
    colour = mix(colour, ${glslColour(158, 186, 120)}, clamp(lump(bright, vec2(0.44, 0.74), vec2(0.26, 0.3)) * 1.15 * (0.55 + rags), 0.0, 0.96));
    colour = mix(colour, ${glslColour(128, 156, 92)}, 0.6 * lump(bright, vec2(0.2, 0.64), vec2(0.3, 0.2)));
    // A pale split runs down through it.
    float split = atan(way.x, -way.z) - 0.49 - 0.1 * sin(way.y * 7.0 + 0.6) - torn.x * 0.05;
    colour += vec3(0.07, 0.09, 0.05) * exp(-split * split * 60000.0) * smoothstep(0.42, 0.5, way.y) * smoothstep(0.95, 0.75, way.y) * step(way.z, 0.0);
    // Dark heavy cloud lies over the right, under the bright patch.
    colour = mix(colour, ${glslColour(54, 55, 27)}, 0.95 * lump(way, vec2(0.42, 0.41), vec2(0.5, 0.125)) * (0.5 + fine));
    // Grey rags of cloud in the upper right corner.
    colour = mix(colour, ${glslColour(148, 152, 126)}, 0.95 * lump(way, vec2(0.82, 0.62), vec2(0.34, 0.17)) * smoothstep(0.26, 0.6, fine * 0.45 + rags * 0.55));
    colour = mix(colour, ${glslColour(120, 130, 100)}, 0.75 * lump(way, vec2(-0.5, 0.36), vec2(0.17, 0.12)) * (0.4 + rags));
    colour = mix(colour, ${glslColour(28, 34, 16)}, 0.85 * lump(way, vec2(-0.75, 0.58), vec2(0.3, 0.17)));
    // The amber streaks low on the right.
    float streak = smoothstep(0.42, 0.62, texture2D(uNoise, vec2(atan(way.x, -way.z) * 0.24, up * 3.6)).r * 0.65 + texture2D(uNoise, vec2(atan(way.x, -way.z) * 0.6, up * 9.0)).g * 0.35);
    colour = mix(colour, ${glslColour(186, 156, 84)}, streak * lump(way, vec2(0.5, 0.215), vec2(0.3, 0.05)));
    colour = mix(colour, ${glslColour(156, 148, 98)}, 0.7 * lump(way, vec2(0.36, 0.06), vec2(0.4, 0.06)));
    // The bright green mist at the pyramid's left foot.
    colour = mix(colour, ${glslColour(160, 192, 140)}, 0.95 * lump(way, vec2(-0.42, 0.06), vec2(0.26, 0.16)));
    // Thin dark veils hang across it all, folded like cloth.
    float cloth = texture2D(uNoise, spot * vec2(0.23, 0.1) + push * 0.1 + 0.4).g;
    float fold = smoothstep(0.53, 0.47, cloth) * smoothstep(0.36, 0.46, cloth) + 0.5 * smoothstep(0.56, 0.62, cloth) * smoothstep(0.72, 0.63, cloth);
    fold *= lump(way, vec2(0.75, 0.3), vec2(0.5, 0.2)) + lump(way, vec2(-0.75, 0.42), vec2(0.4, 0.2));
    colour *= 1.0 - 0.17 * min(fold, 1.0) * smoothstep(0.03, 0.12, up);
    // At the horizon it is the mist itself, so that no line shows there.
    return mix(mistAt(way), colour, smoothstep(0.02, 0.17, way.y));
  }
  // Mist lies thick over the water and thins out with height.
  vec3 throughMist(vec3 colour, vec3 place, vec3 eye) {
    vec3 way = place - eye;
    float far = length(way);
    way /= max(far, 0.001);
    float low = (exp(-max(place.y + 8.0, 0.0) * 0.016) + exp(-max(eye.y + 8.0, 0.0) * 0.016)) * 0.5;
    float share = 1.0 - exp(-far * uDensity * (0.32 + 0.85 * low));
    // Past the land's edge there is only mist, from wherever you look.
    share = max(share, smoothstep(1050.0, 3000.0, length(place.xz)));
    return mix(colour, mistAt(way), share) * uDark;
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAGMENT = `
  varying vec3 vWay;
  uniform float uInside;
  ${SKY_CODE}
  void main() {
    vec3 way = normalize(vWay);
    vec3 seen = mix(skyAt(way), vec3(0.012, 0.0195, 0.015), uInside);
    gl_FragColor = vec4(seen * uDark, 1.0);
  }
`;

const LAND_VERTEX = `
  attribute vec4 aTint;
  attribute vec2 aMark;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vMark;
  void main() {
    vPlace = position;
    vNormal = normal;
    vUv = uv;
    vTint = aTint;
    vMark = aMark;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
// Marks: 0 rock and land, 1 the pyramid, 2 bark, 4 leaves.
const LAND_FRAGMENT = `
  uniform sampler2D uPale;
  uniform sampler2D uCut;
  uniform sampler2D uMoss;
  uniform sampler2D uCards;
  uniform float uOpen;
  uniform float uInside;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vMark;
  ${SKY_CODE}
  void main() {
    vec3 toEye = normalize(cameraPosition - vPlace);
    vec3 normal = normalize(vNormal + vec3(0.00001));
    bool isFront = dot(normal, toEye) > 0.0;
    float far = length(cameraPosition - vPlace);
    vec3 colour;
    float through = 0.0;
    #ifdef CARDS
      vec4 card = texture2D(uCards, vUv);
      if (card.a < 0.42) {
        discard;
      }
      colour = pow(card.rgb, vec3(2.2)) * vTint.rgb;
      through = 0.7;
    #else
      if (vMark.x > 0.5 && vMark.x < 1.5) {
        // The pyramid. Its near sides open for an eye close by.
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01;
        // From within the large one nothing of the small one is seen.
        if (isFront && (uOpen > grain || uInside > 0.5)) {
          discard;
        }
        vec2 spot = vUv;
        float cut = texture2D(uCut, spot * 0.045).r;
        float cutClose = texture2D(uCut, spot * 0.17).r;
        // Long scratches, all running down to the left.
        vec2 slant = vec2(spot.x * 0.82 - spot.y * 0.57, spot.x * 0.57 + spot.y * 0.82);
        float scratch = texture2D(uNoise, vec2(slant.x * 0.031, slant.y * 0.0016)).g;
        float place = texture2D(uNoise, spot * 0.0052 + 0.2).r;
        float marks = smoothstep(0.6, 0.9, scratch * 0.55 + place * 0.62) * (0.4 + texture2D(uNoise, spot * 0.03).g);
        colour = vec3(0.011, 0.0125, 0.009) * (0.5 + 1.4 * cut * mix(1.0, cutClose * 1.8, exp(-far * 0.012)));
        // From close by the scratches break up into fine cuts.
        float fineCut = texture2D(uCut, slant * 0.6).r * texture2D(uPale, slant * vec2(0.9, 0.16)).r;
        colour += vec3(0.026, 0.033, 0.024) * marks * mix(1.0, 0.25 + 2.2 * fineCut, exp(-far * 0.012));
        colour *= 1.0 - 0.5 * smoothstep(0.6, 0.76, texture2D(uNoise, vec2(slant.x * 0.017 + 0.3, slant.y * 0.0011)).r);
        colour = mix(colour, vec3(0.06, 0.07, 0.05) * (0.3 + 1.2 * cut), vMark.y);
        // Within it hangs a dim green mist, brighter low down.
        vec3 gloom = vec3(0.016, 0.0265, 0.02) * (0.35 + exp(-max(vPlace.y + 9.0, 0.0) * 0.022)) * (1.0 - exp(-far * 0.012));
        if (!isFront && uOpen + uInside > 0.0) {
          gl_FragColor = vec4((vec3(0.016, 0.0215, 0.0175) * (0.35 + 1.3 * cut * (0.4 + cutClose)) + gloom) * uDark, 1.0);
          return;
        }
      } else if (vMark.x < 0.5) {
        vec3 share = pow(abs(normal), vec3(4.0));
        share /= share.x + share.y + share.z;
        float rock = texture2D(uPale, vPlace.zy * vec2(0.16, 0.07)).r * share.x + texture2D(uPale, vPlace.xz * 0.13).r * share.y + texture2D(uPale, vPlace.xy * vec2(0.16, 0.07)).r * share.z;
        // Which way a steep side faces decides from where it is painted.
        vec2 side = mix(vPlace.xy, vPlace.zy, step(abs(normal.z), abs(normal.x)));
        float crack = texture2D(uNoise, side * vec2(0.14, 0.03)).g;
        vec3 lumps = mix(texture2D(uMoss, vPlace.xz * 0.24).rgb * 0.55 + texture2D(uMoss, (vPlace.xz * vec2(0.8, -0.8) + vPlace.zx * 0.6) * 0.077).rgb * 0.45, vec3(0.45) + (texture2D(uNoise, vPlace.xz * 0.0071).rgb - 0.5) * 0.7, smoothstep(18.0, 120.0, far));
        // Two sizes that never meet in step, so that no pattern shows from high up.
        vec3 broad = texture2D(uNoise, vPlace.xz * 0.013).rgb * 0.5 + texture2D(uNoise, vPlace.zx * 0.0037 + 0.3).rgb * 0.5;
        // Rock breaks into facets of every size: that tilts its light too.
        vec2 face = mix(vPlace.xz, side, step(normal.y, 0.7));
        vec3 chips = (texture2D(uNoise, face * 0.19).rgb - 0.5) * (1.0 - smoothstep(25.0, 100.0, far));
        vec3 grit = (texture2D(uNoise, face * 0.83).rgb - 0.5) * (1.0 - smoothstep(25.0, 110.0, far));
        normal = normalize(normal + (vec3(chips.r, chips.g * 0.6, chips.g - chips.r) + vec3(grit.g, grit.r, -grit.r) * 0.5) * 0.6);
        rock = clamp(rock + chips.g * 0.7 + grit.g * 0.6, 0.0, 1.0);
        colour = mix(vec3(0.04, 0.047, 0.032), vec3(0.19, 0.205, 0.145), rock) * (1.0 - 0.45 * smoothstep(0.52, 0.72, crack));
        float moss = smoothstep(0.5, 0.86, normal.y + (lumps.r - 0.5) * 0.4 + (broad.r - 0.5) * 0.3);
        vec3 green = mix(vec3(0.03, 0.034, 0.006), vec3(0.175, 0.178, 0.045), lumps.r * lumps.r * 1.1);
        // Bare brown earth lies between the moss.
        green = mix(green, vec3(0.07, 0.052, 0.03) * (0.4 + lumps.r), smoothstep(0.46, 0.6, broad.g) * 0.85);
        colour = mix(colour, green, moss) * vTint.rgb;
        colour *= mix(0.35, 1.0, smoothstep(-8.4, -6.4, vPlace.y + broad.g));
      } else if (vMark.x < 2.5) {
        colour = vec3(0.05, 0.043, 0.03) * vTint.rgb * (0.4 + texture2D(uMoss, vUv * vec2(1.0, 0.7)).r * 1.4);
      } else {
        colour = vTint.rgb;
        through = 0.7;
      }
    #endif
    // Rock and land are lit as they lie: turned to the eye their edges go black.
    if (!isFront && vMark.x > 0.5) {
      normal = -normal;
    }
    // Light from the bright patch behind the pyramid, from all of the sky, and
    // a little amber from the right.
    // The heavy cloud on the right keeps the high shelf under it dark.
    float shaded = smoothstep(${(VIEWPOINT.x - 4).toFixed(1)}, ${(VIEWPOINT.x + 8).toFixed(1)}, vPlace.x) * smoothstep(${(VIEWPOINT.z - 17).toFixed(1)}, ${(VIEWPOINT.z - 26).toFixed(1)}, vPlace.z) * smoothstep(${(VIEWPOINT.x + 116).toFixed(1)}, ${(VIEWPOINT.x + 50).toFixed(1)}, vPlace.x) * smoothstep(${(VIEWPOINT.z - 130).toFixed(1)}, ${(VIEWPOINT.z - 100).toFixed(1)}, vPlace.z);
    colour *= mix(vec3(1.0), mix(vec3(0.42, 0.33, 0.3), vec3(0.75, 0.68, 0.62), through), shaded);
    float sun = mix(max(dot(normal, normalize(vec3(0.3, 0.62, -0.72))), 0.0), 0.55, through);
    vec3 light = vec3(0.3, 0.36, 0.2) * (0.45 + 0.55 * normal.y) + vec3(0.95, 1.05, 0.62) * sun + vec3(0.72, 0.68, 0.4) * max(normal.x * 0.85 - normal.z * 0.1, 0.0) + vec3(0.2, 0.27, 0.17) * max(-normal.x, 0.0);
    vec3 lit = colour * light * 1.45 + vTint.rgb * vTint.a;
    gl_FragColor = vec4(throughMist(lit, vPlace, cameraPosition), 1.0);
  }
`;

const ROCK = { kind: 0, tint: [1, 1, 1], grime: 0, metres: 4 };

// One upright rock with flat, broken sides. `point` is how much of its width
// is gone at the top; `lean` moves the top.
function standRock(shapes, random, { x, z, y, wide, deep, high, point = 0.6, turn = 0, lean = [0, 0], columns = 12, rows = 9, tint = 1 }) {
  const seed = random() * 90;
  const sides = Array.from({ length: columns }, () => { return 0.78 + random() * 0.36; });
  shapes.sheet(columns, rows, (u, v) => {
    const round = ((u % 1) + 1) % 1;
    const at = round * columns;
    const first = Math.floor(at) % columns;
    const reach = sides[first] * (1 - (at % 1)) + sides[(first + 1) % columns] * (at % 1);
    const angle = -round * Math.PI * 2;
    const up = Math.min(Math.max(v, 0), 1);
    const slim = (1 - up * point) * Math.sqrt(Math.max(0, 1 - Math.max(0, up - 0.86) ** 2 * 51));
    const rough = 0.72 + noiseAt(Math.cos(angle) * 2 + seed, up * 5 + Math.sin(angle) * 2) * 0.36 + noiseAt(Math.cos(angle) * 1.1 + seed * 2, up * 2.2 + Math.sin(angle) * 1.1) * 0.3;
    // Its top is broken off unevenly, but its last ring has to meet in one point.
    const broken = (noiseAt(seed + Math.cos(angle) * 1.2, Math.sin(angle) * 1.2) - 0.5) * 0.5 * Math.sin(Math.PI * Math.min(up, 1));
    const across = Math.cos(angle) * wide * 0.5 * reach * slim * rough;
    const along = Math.sin(angle) * deep * 0.5 * reach * slim * rough;
    return [x + across * Math.cos(turn) + along * Math.sin(turn) + lean[0] * up, y + high * (up * 0.97 + broken * up), z - across * Math.sin(turn) + along * Math.cos(turn) + lean[1] * up];
  }, { ...ROCK, tint: [tint, tint, tint] });
}

// The four sides of a pyramid, cut into squares so that its edges can be
// stepped on the left and broken on the right.
function raisePyramid(shapes, pyramid, squares, isBroken) {
  const { half, foot, height } = pyramid;
  function halfAt(up) {
    let wide = half * (1 - up);
    if (isBroken) {
      // Two steps where the upper part is set back.
      if (up < 0.63) {
        wide += 3.4;
      }
      if (up < 0.6) {
        wide += 3.8;
      }
    }
    return wide;
  }
  for (const [outX, outZ] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const rows = [];
    for (let row = 0; row <= squares; row += 1) {
      rows.push(row / squares);
    }
    if (isBroken) {
      rows.push(0.5995, 0.6005, 0.6295, 0.6305);
      rows.sort((first, second) => { return first - second; });
    }
    const place = (u, up) => {
      const wide = halfAt(up);
      const across = (u - 0.5) * 2 * wide;
      const middleX = pyramid.x + pyramid.leanX * up;
      let x = middleX + outX * wide - outZ * -across;
      const z = pyramid.z + pyramid.leanZ * up + outZ * wide - outX * across;
      let crust = 0;
      if (isBroken) {
        // The crust that is left on the right edge, and what fell off below it.
        const toEdge = Math.max(0, (x - pyramid.x - pyramid.leanX * up) / Math.max(wide, 1) - 0.8) * 5;
        const at = Math.max(0, 1 - Math.abs(up - 0.53) / 0.13);
        crust = Math.min(1, toEdge) * at;
        x += crust * (4 + (noiseAt(up * 60, z * 0.13) - 0.3) * 13);
        const chips = Math.max(0, Math.abs(u - 0.5) * 2 - 0.93) * 14;
        x -= Math.sign(x - middleX) * chips * (noiseAt(up * 34 + Math.sign(x - middleX) * 5, Math.sign(z - pyramid.z) * 7) - 0.35) * 4.5;
      }
      return [[x, foot + up * height, z], crust];
    };
    const normal = [outX * height, half, outZ * height];
    const long = Math.hypot(...normal);
    const unit = normal.map((part) => { return part / long; });
    for (let row = 1; row < rows.length; row += 1) {
      for (let column = 0; column < squares; column += 1) {
        const corners = [[column, row - 1], [column + 1, row - 1], [column + 1, row], [column, row]].map(([step, level]) => {
          const [spot, crust] = place(step / squares, rows[level]);
          const wide = halfAt(rows[level]);
          return { spot, uv: [(step / squares - 0.5) * 2 * wide, rows[level] * height * 1.12], crust };
        });
        shapes.face(corners, unit, { kind: 1, tint: [1, 1, 1] });
      }
    }
  }
}

// A swamp tree: a trunk that widens to its foot, wrapped in roots, with a flat
// crown of twigs and moss hanging from it.
function growSwampTree(shapes, cards, random, { x, y, z, high, wide, share }) {
  const lean = (random() - 0.5) * high * 0.14;
  const thick = high * 0.075;
  shapes.limb([[x, y - 7, z, thick * 2.2], [x, y - 0.6, z, thick * 2], [x, y + high * 0.1, z, thick * 1.25], [x + lean * 0.5, y + high * 0.45, z, thick * 0.85], [x + lean, y + high * 0.72, z, thick * 1.05]], 8, { kind: 2, tint: [0.9, 0.85, 0.7], metres: 2 });
  for (let root = 0; root < 6; root += 1) {
    const angle = root * 1.05 + random() * 0.6;
    const out = thick * (1.7 + random());
    shapes.limb([[x + lean * 0.6 + Math.cos(angle) * thick, y + high * 0.6, z + Math.sin(angle) * thick, thick * 0.2], [x + Math.cos(angle) * out * 0.8, y + high * 0.25, z + Math.sin(angle) * out * 0.8, thick * 0.17], [x + Math.cos(angle + 0.3) * out * 1.6, y - 0.8, z + Math.sin(angle + 0.3) * out * 1.6, thick * 0.12]], 4, { kind: 2, tint: [0.8, 0.8, 0.6], metres: 1.6 });
  }
  const top = [x + lean, y + high * 0.7, z];
  const tips = [];
  for (let arm = 0; arm < 9; arm += 1) {
    const angle = arm * 0.7 + random() * 0.5;
    const reach = wide * (0.16 + random() * 0.32);
    const rise = high * (0.42 - (reach / wide) * 0.55 + random() * 0.08);
    tips.push([Math.cos(angle) * reach, rise, Math.sin(angle) * reach]);
    shapes.limb([[...top, thick * 0.4], [top[0] + Math.cos(angle) * reach * 0.6, top[1] + rise * 0.45, top[2] + Math.sin(angle) * reach * 0.6, thick * 0.22], [top[0] + Math.cos(angle) * reach, top[1] + rise, top[2] + Math.sin(angle) * reach, thick * 0.08]], 4, { kind: 2, tint: [0.8, 0.75, 0.6], metres: 1.6 });
  }
  // Fans of twigs along each arm, more of them towards its end.
  const twigs = Math.round(110 * share);
  for (let twig = 0; twig < twigs; twig += 1) {
    const [armX, armY, armZ] = tips[twig % tips.length];
    const along = 0.45 + random() ** 0.7 * 0.6;
    const loose = wide * 0.13;
    const angle = Math.atan2(armZ, armX) + (random() - 0.5) * 1.8;
    addTwig(cards, random, [top[0] + armX * along + (random() - 0.5) * loose, top[1] + armY * along + (random() - 0.4) * loose * 0.7, top[2] + armZ * along + (random() - 0.5) * loose], angle, wide * (0.12 + random() * 0.09), 0.7 + random() * 0.8);
  }
  for (let strand = 0; strand < Math.round(12 * share); strand += 1) {
    const angle = random() * Math.PI * 2;
    const away = wide * (0.08 + random() * 0.36);
    addStrand(cards, random, [top[0] + Math.cos(angle) * away, top[1] + high * 0.06, top[2] + Math.sin(angle) * away], random() * 3, high * (0.2 + random() * 0.35), wide * 0.07);
  }
}

// One card with twigs, leaning outwards from the middle of a crown.
function addTwig(cards, random, at, angle, size, shade) {
  const turn = angle + Math.PI / 2 + (random() - 0.5) * 1.6;
  const across = [Math.cos(turn) * size * 0.5, (random() - 0.5) * size * 0.3, Math.sin(turn) * size * 0.5];
  const up = [Math.cos(angle) * size * (0.3 + random() * 0.5), size * (0.45 + random() * 0.4), Math.sin(angle) * size * (0.3 + random() * 0.5)];
  const corner = (side, rise) => { return [0, 1, 2].map((axis) => { return at[axis] + across[axis] * side + up[axis] * rise; }); };
  cards.add([corner(-1, -0.25), corner(1, -0.25), corner(1, 1), corner(-1, 1)], [[0.51, 0.02], [0.99, 0.02], [0.99, 0.99], [0.51, 0.99]], [shade * 0.42, shade * 0.41, shade * 0.22, 0]);
}

// One card of moss or thin roots hanging straight down.
function addStrand(cards, random, [x, y, z], turn, long, wide) {
  const left = 0.01 + random() * 0.34;
  const foot = Math.floor(random() * 4) * 0.25 + 0.005;
  const shade = 0.35 + random() * 0.55;
  const across = [Math.cos(turn) * wide * 0.5, Math.sin(turn) * wide * 0.5];
  // Drawn together at its top, where it hangs from a twig.
  cards.add([[x - across[0], y - long, z - across[1]], [x + across[0], y - long, z + across[1]], [x + across[0] * 0.3, y, z + across[1] * 0.3], [x - across[0] * 0.3, y, z - across[1] * 0.3]], [[left, foot], [left + 0.13, foot], [left + 0.13, foot + 0.242], [left, foot + 0.242]], [shade * 0.62, shade * 0.6, shade * 0.4, 0]);
}

// The land. Its squares are small near the place it is looked at from and grow
// towards its edge.
function layLand(shapes, squares) {
  const spread = (share) => {
    const along = share * 2 - 1;
    return (along * 0.3 + along ** 3 * 0.7) * LAND_REACH;
  };
  shapes.sheet(squares, squares, (u, v) => {
    const x = LAND_MIDDLE[0] + spread(u);
    const z = LAND_MIDDLE[1] - spread(v);
    const edge = Math.max(0, Math.hypot(x - LAND_MIDDLE[0], z - LAND_MIDDLE[1]) / LAND_REACH - 0.8) * 5;
    // It sinks away where the finer piece below lies.
    const under = Math.min(Math.max((STAND_REACH - 9 - Math.max(Math.abs(x - VIEWPOINT.x), Math.abs(z - VIEWPOINT.z))) / 4, 0), 1);
    return [x, swampAt(x, z) - edge * edge * 30 - under * 5, z];
  }, ROCK);
  const fine = Math.round(squares * 0.6);
  shapes.sheet(fine, fine, (u, v) => {
    const x = VIEWPOINT.x + (u * 2 - 1) * STAND_REACH;
    const z = VIEWPOINT.z - (v * 2 - 1) * STAND_REACH;
    const rim = Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1));
    let sunk = 0;
    if (rim > 0.97) {
      sunk = 1.2;
    }
    return [x, swampAt(x, z) - sunk, z];
  }, ROCK);
}

// Water all round, with a square left out where the pyramid stands.
function waterGeometry(THREE) {
  const up = (SWAMP_WATER - PYRAMID.foot) / PYRAMID.height;
  // The lower part of the pyramid is that much wider (halfAt). A hand's breadth
  // more keeps the water from showing through the wall from within.
  const inner = PYRAMID.half * (1 - up) + 7.7;
  const middleX = PYRAMID.x + PYRAMID.leanX * up;
  const left = middleX - inner;
  const right = middleX + inner;
  const back = PYRAMID.z - inner;
  const front = PYRAMID.z + inner;
  const places = [];
  for (const [west, east, north, south] of [[-WATER_REACH, left, -WATER_REACH, WATER_REACH], [right, WATER_REACH, -WATER_REACH, WATER_REACH], [left, right, -WATER_REACH, back], [left, right, front, WATER_REACH]]) {
    // In several pieces, because one huge triangle gets its places wrong.
    const cuts = 12;
    for (let row = 0; row < cuts; row += 1) {
      for (let column = 0; column < cuts; column += 1) {
        const x = [west + ((east - west) * column) / cuts, west + ((east - west) * (column + 1)) / cuts];
        const z = [north + ((south - north) * row) / cuts, north + ((south - north) * (row + 1)) / cuts];
        places.push(x[0], SWAMP_WATER, z[0], x[0], SWAMP_WATER, z[1], x[1], SWAMP_WATER, z[1], x[0], SWAMP_WATER, z[0], x[1], SWAMP_WATER, z[1], x[1], SWAMP_WATER, z[0]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  return geometry;
}

// Builds it all. Returns { group, waterGeometry, uniforms, update(eye, view),
// dispose() }; the water itself is made by -water.js.
export async function buildOutside(THREE, { shared, random, quality, breathe }) {
  const detail = DETAILS[quality];
  const group = new THREE.Group();
  const uniforms = { ...shared, uDensity: { value: DENSITY }, uOpen: { value: 0 }, uInside: { value: 0 } };
  const shapes = createShapes(THREE, random);
  const cards = createSheets(THREE);

  layLand(shapes, detail.land);
  await breathe();
  // Standing stones round the place it is looked at from, as in the picture.
  const { x: viewX, z: viewZ } = VIEWPOINT;
  for (const [off, ahead, wide, deep, high, point, turn] of [
    [-12.2, 12, 5.6, 3, 9.3, 0.74, 0.1], [-9.7, 11.4, 2.4, 2, 3.9, 0.35, 0.5], [-1.5, 11, 1.7, 1.5, 1.7, 0.6, 0.1], [-0.5, 10.8, 2, 1.4, 1, 0.5, 0.9], [1.1, 11.4, 0.7, 0.6, 2.1, 0.75, 0], [0.7, 11.7, 0.5, 0.5, 1.5, 0.7, 1],
    [3.9, 11, 0.85, 0.7, 2.6, 0.5, 0.3], [5.3, 11.4, 0.8, 0.7, 2, 0.5, 0.7], [6, 12, 0.8, 0.7, 1.7, 0.55, 0.2], [9.6, 16, 2.6, 2, 3.2, 0.5, 0.6], [12.6, 17, 2.2, 1.8, 2.6, 0.6, 0.1], [-19, 20, 5, 4, 5.6, 0.5, 1],
  ]) {
    const x = viewX + off;
    const z = viewZ - ahead;
    standRock(shapes, random, { x, z, y: swampAt(x, z) - 0.7, wide, deep, high: high + 0.7, point, turn, lean: [(random() - 0.5) * high * 0.15, 0], columns: 14, rows: 12 });
  }
  let stood = 0;
  for (let tries = 0; tries < 1500 && stood < detail.rocks; tries += 1) {
    const x = LAND_MIDDLE[0] + (random() - 0.5) * 760;
    const z = LAND_MIDDLE[1] + (random() - 0.5) * 760;
    const y = swampAt(x, z);
    if (y > SWAMP_WATER - 1.5 && outsidePyramid(x, y, z) > 20 && Math.hypot(x - viewX, z - viewZ) > 34) {
      const high = 2 + random() ** 2 * 9;
      standRock(shapes, random, { x, z, y: y - 3, wide: high * (0.4 + random() * 0.4), deep: high * (0.35 + random() * 0.3), high: high + 2, point: 0.4 + random() * 0.4, turn: random() * 3, lean: [(random() - 0.5) * high * 0.3, (random() - 0.5) * high * 0.3], columns: 9, rows: 6 });
      stood += 1;
    }
  }
  await breathe();
  // Trees: the ones of the picture first, then more of them all round.
  const trees = [[20.5, 27, 9.5, 11], [20, 66, 10, 5], [38, 88, 15, 14], [0, 112, 13, 15], [40, 48, 9, 10], [62, 84, 14, 14]];
  for (const [off, ahead, high, wide] of trees) {
    const x = viewX + off;
    const z = viewZ - ahead;
    growSwampTree(shapes, cards, random, { x, z, y: Math.max(swampAt(x, z), SWAMP_WATER - 0.6), high, wide, share: detail.cards });
  }
  let grown = 0;
  for (let tries = 0; tries < 900 && grown < detail.trees; tries += 1) {
    const x = LAND_MIDDLE[0] + (random() - 0.5) * 900;
    const z = LAND_MIDDLE[1] + (random() - 0.5) * 900;
    const y = swampAt(x, z);
    // Far off the land is made of large pieces: a tree only surely stands on it
    // where it is level round about.
    const reach = 5 + Math.hypot(x - LAND_MIDDLE[0], z - LAND_MIDDLE[1]) * 0.03;
    const isLevel = [[reach, 0], [-reach, 0], [0, reach], [0, -reach]].every(([stepX, stepZ]) => { return swampAt(x + stepX, z + stepZ) > y - 2.2; });
    if (isLevel && y > SWAMP_WATER + 0.4 && outsidePyramid(x, y, z) > 26 && Math.hypot(x - viewX, z - viewZ) > 48) {
      const high = 9 + random() * 10;
      growSwampTree(shapes, cards, random, { x, z, y, high, wide: high * (0.8 + random() * 0.4), share: detail.cards * 0.7 });
      grown += 1;
    }
  }
  await breathe();
  // Low flat bushes along the edges of the shelves, their roots hanging over.
  function growBush(x, y, z, wide, turn, downX, downZ, steep) {
    for (let piece = 0; piece < Math.round(13 * detail.cards); piece += 1) {
      const along = (random() - 0.5) * wide;
      const out = (random() - 0.35) * 2.6;
      const spot = [x + Math.cos(turn) * along - (downX / steep) * out, y + 1.3 + random() * 0.9, z + Math.sin(turn) * along - (downZ / steep) * out];
      addTwig(cards, random, spot, random() * Math.PI * 2, 1.6 + random() * 1.3, 0.55 + random() * 0.6);
      if (piece % 3 > 0) {
        addStrand(cards, random, [spot[0], spot[1] + 0.2, spot[2]], turn + (random() - 0.5) * 0.7, 1.6 + random() * 2.8, 0.7 + random() * 0.5);
      }
    }
  }
  // Broken slabs lean on the edges of both shelves.
  for (const [left, right, first, gap, high] of [[-74, 22, 66, 5, 5.4], [3, 80, 24, 5.5, 7]]) {
    for (let off = left; off < right; off += gap * (0.7 + random() * 0.6)) {
      for (let ahead = first; ahead < first + 40; ahead += 1) {
        const x = viewX + off;
        const z = viewZ - ahead;
        const y = swampAt(x, z);
        if (y > SWAMP_WATER + high) {
          const tall = y - SWAMP_WATER + 1 + random() * 1.2;
          standRock(shapes, random, { x, z: z + 1.4, y: SWAMP_WATER - 1.4, wide: 5 + random() * 6, deep: 5 + random() * 3, high: tall * (0.6 + random() * 0.55), point: -0.1 + random() * 0.4, turn: random() * 0.8 - 0.4, lean: [(random() - 0.5) * 2, random() * 1.6], columns: 9, rows: 6 });
          break;
        }
      }
    }
  }
  // The thicket on the right in the picture, along the edge of its shelf.
  for (let off = 4; off < 76; off += 3.4 / detail.cards) {
    for (let ahead = 22; ahead < 60; ahead += 1) {
      const x = viewX + off;
      const y = swampAt(x, viewZ - ahead);
      if (y > SWAMP_WATER + 9) {
        growBush(x, y - 0.6, viewZ - ahead, 5.5, 0, 0, -1, 1);
        growBush(x + 1.5, y - 0.2, viewZ - ahead - 5, 6, 0, 0, -1, 1);
        break;
      }
    }
  }
  let bushes = 0;
  for (let tries = 0; tries < 5000 && bushes < detail.canopies; tries += 1) {
    const near = random() ** 1.7;
    const angle = random() * Math.PI * 2;
    const x = viewX + Math.cos(angle) * (34 + near * 200);
    const z = viewZ - 40 + Math.sin(angle) * (34 + near * 200);
    const y = swampAt(x, z);
    const downX = swampAt(x + 4, z) - swampAt(x - 4, z);
    const downZ = swampAt(x, z + 4) - swampAt(x, z - 4);
    const steep = Math.hypot(downX, downZ);
    if (steep < 2.6 || y < SWAMP_WATER + 1.6 || outsidePyramid(x, y, z) < 14) {
      continue;
    }
    bushes += 1;
    const wide = 5 + random() * 6;
    const turn = Math.atan2(-downX, downZ);
    growBush(x, y, z, wide, turn, downX, downZ, steep);
  }
  // The dark curved fang of metal that leans on the large stone.
  const fangY = swampAt(viewX - 9.2, viewZ - 10.6);
  shapes.limb([[-8.9, -0.5, 0.36], [-9.3, 0.25, 0.42], [-9.45, 1.2, 0.34], [-9.3, 2.3, 0.22], [-9.12, 3.3, 0.04]].map(([off, up, thick]) => { return [viewX + off, fangY + up, viewZ - 10.4, thick]; }), 6, { kind: 2, tint: [0.75, 0.95, 1.1], metres: 1.2 });
  shapes.limb([[-8.95, 0, 0.2], [-8.5, 0.5, 0.13], [-8.3, 1, 0.02]].map(([off, up, thick]) => { return [viewX + off, fangY + up, viewZ - 10.3, thick]; }), 5, { kind: 2, tint: [0.75, 0.95, 1.1], metres: 1.2 });
  // A dead white tree over the water, and two far spires.
  growTree(shapes, random, { trunk: [[viewX - 6, SWAMP_WATER - 1, viewZ - 84, 0.4], [viewX - 5.6, SWAMP_WATER + 3, viewZ - 84, 0.28], [viewX - 6.2, SWAMP_WATER + 6, viewZ - 84, 0.2]], crowns: [{ from: 2, way: [0.8, 1, 0], long: 2.6, thick: 0.13 }, { from: 1, way: [-0.8, 1, 0.2], long: 2.2, thick: 0.1 }], depth: 2, bunch: 0, leafLong: 0, tint: [1, 1, 1] });
  for (const [x, z, high, wide] of [[430, -190, 232, 34], [566, -190, 236, 36], [-640, -260, 190, 34]]) {
    shapes.limb([[x + 6, -20, z, wide * 1.35], [x + 5, high * 0.4, z, wide * 0.86], [x + 7, high * 0.56, z, wide * 0.68], [x + 1, high * 0.6, z, wide * 0.5], [x - 1, high * 0.76, z, wide * 0.3], [x + 1, high * 0.8, z, wide * 0.2], [x, high * 0.93, z, wide * 0.08], [x - 2, high, z, 0.6]], 7, { kind: 2, tint: [0.35, 0.35, 0.3], metres: 30 });
  }
  const land = shapes.finish();
  await breathe();
  raisePyramid(shapes, PYRAMID, detail.faces, true);
  raisePyramid(shapes, SMALL_PYRAMID, Math.round(detail.faces * 0.6), false);
  const up = 5 / PYRAMID.height;
  const inside = PYRAMID.half * (1 - up) + 9;
  const floorY = PYRAMID.foot + 5;
  // Its front looks down, so that from above it is dark like the walls inside.
  shapes.quad([[-inside, floorY, PYRAMID.z - inside], [inside, floorY, PYRAMID.z - inside], [inside, floorY, PYRAMID.z + inside], [-inside, floorY, PYRAMID.z + inside]], { kind: 1, tint: [1, 1, 1], grime: 0, metres: 1 });
  const pyramids = shapes.finish();

  const solid = new THREE.ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, uniforms, side: THREE.DoubleSide });
  const leafy = new THREE.ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, uniforms, defines: { CARDS: 1 }, side: THREE.DoubleSide });
  const heaven = new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false });
  // What cannot be seen from within the pyramid.
  const open = [];
  const cardGeometry = cards.finish();
  const ball = new THREE.SphereGeometry(SKY_RADIUS, 24, 16);
  for (const [geometry, material, name] of [[land, solid, "swamp land"], [pyramids, solid, "pyramid"], [cardGeometry, leafy, "swamp leaves"]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    group.add(mesh);
    if (name !== "pyramid") {
      open.push(mesh);
    }
  }
  const sky = new THREE.Mesh(ball, heaven);
  sky.name = "swamp sky";
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  group.add(sky);
  // How far an eye is from the nearer of the two pyramids, below 0 inside; on
  // low the small one does not count.
  function gapTo(eye) {
    if (quality === "low") {
      return outsidePyramid(eye.x, eye.y, eye.z);
    }
    return Math.min(outsidePyramid(eye.x, eye.y, eye.z), outsidePyramid(eye.x, eye.y, eye.z, SMALL_PYRAMID));
  }
  // On low it opens only for an eye within: both together are too much there.
  let openFrom = OPEN_FROM;
  let shutFrom = SHUT_FROM;
  if (quality === "low") {
    openFrom = -1;
    shutFrom = 0;
  }
  return {
    group,
    uniforms,
    // Whether anything in the pyramid can be seen from here.
    isOpenFor(eye) {
      return gapTo(eye) < shutFrom;
    },
    waterGeometry: waterGeometry(THREE),
    skyCode: SKY_CODE,
    // Keeps the sky round the eye, thins the mist far away and opens the
    // pyramid for somebody close to it.
    update(eye, view) {
      sky.position.set(eye.x, eye.y, eye.z);
      sky.scale.setScalar((view.far * 0.8) / SKY_RADIUS);
      const high = Math.max(eye.y, 0);
      const away = Math.hypot(eye.x - PYRAMID.x, eye.z - PYRAMID.z, high);
      uniforms.uDensity.value = DENSITY * Math.min(1, 560 / Math.max(away, 1));
      const gap = gapTo(eye);
      uniforms.uInside.value = 0;
      uniforms.uOpen.value = 1 - Math.min(1, Math.max(0, (gap - openFrom) / (shutFrom - openFrom)));
      const isWithin = outsidePyramid(eye.x, eye.y, eye.z) < 0;
      for (const mesh of open) {
        mesh.visible = !isWithin;
      }
      if (isWithin) {
        uniforms.uOpen.value = 0;
        uniforms.uInside.value = 1;
      }
    },
    dispose() {
      for (const geometry of [land, pyramids, cardGeometry, ball]) {
        geometry.dispose();
      }
      for (const material of [solid, leafy, heaven]) {
        material.dispose();
      }
    },
  };
}
