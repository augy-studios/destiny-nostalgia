// Warpriest: the painted surfaces of the arena (see warpriest-scene.js): wet chipped rock with lichen, split slate, cracked and
// pitted flagstone, veined plaster with rows of cut signs, Hive trim, bone eaten through by holes, and a worn grain for
// armour and cloth. What the Warpriest himself wears is in warpriest-scene-armour.js.
//
// A surface is two pictures: its colours, close to grey because each thing in the room brings its own colour and the two
// are multiplied, and its relief (which way every point leans), so that pits have a dark side and a lit lip wherever the
// light comes from.
//
// The graphics card paints them, which takes a moment instead of the seconds a page would need. Each surface is a piece
// of shader code that is run once for every point: `across` and `down` go from 0 to 1, and it sets
//   light                 how bright the point is, 0 to 1
//   red, green, blue      what the light is multiplied by
//   solid                 0 for a hole, 1 elsewhere
//   height                how far it stands out

import { ARMOUR_SURFACES } from "./warpriest-scene-armour.js";
import { NOISE_SIZE } from "./warpriest-scene-paint.js";

// The trim as four strips that run across the picture, from its lower to its upper edge (0 to 1).
export const TRIM_STRIPS = {
  frieze: [0.757, 0.993], flutes: [0.507, 0.743], lips: [0.257, 0.493], pocked: [0.007, 0.243],
};

// What every surface may use. The noise is the same as makeNoise() in warpriest-scene-paint.js gives.
const TOOLS = `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D noiseTable;
uniform float size;
const int NOISE = ${NOISE_SIZE};
// Goes softly from 0 to 1 while value goes from start to end, which may be the larger of the two.
float soft(float start, float end, float value) {
  float share = clamp((value - start) / (end - start), 0.0, 1.0);
  return share * share * (3.0 - 2.0 * share);
}
float tableAt(int row, int column) {
  vec3 parts = floor(texelFetch(noiseTable, ivec2(column, row), 0).rgb * 255.0 + 0.5);
  return (parts.r * 65536.0 + parts.g * 256.0 + parts.b) / 16777216.0;
}
// Smooth noise with one bump per unit, 0 to 1. It repeats after wide and high units.
float noiseAt(float x, float y, int wide, int high) {
  float left = floor(x);
  float top = floor(y);
  float across = x - left;
  float down = y - top;
  across = across * across * (3.0 - 2.0 * across);
  down = down * down * (3.0 - 2.0 * down);
  int row = int(top) & (high - 1);
  int nextRow = (int(top) + 1) & (high - 1);
  int column = int(left) & (wide - 1);
  int nextColumn = (int(left) + 1) & (wide - 1);
  float upper = mix(tableAt(row, column), tableAt(row, nextColumn), across);
  float lower = mix(tableAt(nextRow, column), tableAt(nextRow, nextColumn), across);
  return mix(upper, lower, down);
}
float noiseAt(float x, float y) {
  return noiseAt(x, y, NOISE, NOISE);
}
// Four sizes of noise on top of each other.
float cloudAt(float x, float y, int wide, int high) {
  return noiseAt(x, y, wide, high) * 0.5 + noiseAt(x * 2.0 + 17.0, y * 2.0 + 31.0, wide * 2, high * 2) * 0.26
    + noiseAt(x * 4.0 + 53.0, y * 4.0 + 7.0, wide * 4, high * 4) * 0.15 + noiseAt(x * 8.0 + 5.0, y * 8.0 + 71.0, wide * 8, high * 8) * 0.09;
}
float cloudAt(float x, float y) {
  return cloudAt(x, y, NOISE / 8, NOISE / 8);
}
// Scattered round spots, one to a unit square: how far away the nearest is (0 in its middle, 1 at its edge), and its size.
vec2 spotAt(float x, float y, int wide, int high) {
  int left = int(floor(x));
  int top = int(floor(y));
  vec2 nearest = vec2(9.0, 0.0);
  for (int row = top - 1; row <= top + 1; row += 1) {
    for (int column = left - 1; column <= left + 1; column += 1) {
      float first = tableAt(row & (high - 1), column & (wide - 1));
      // The second number is half a row further on in the table.
      int place = ((row + 97) & (high - 1)) * NOISE + ((column + 41) & (wide - 1)) + NOISE / 2;
      float second = tableAt(place / NOISE, place % NOISE);
      float spot = 0.22 + fract(first * 7.3 + second * 3.1) * 0.42;
      float awayX = float(column) + 0.2 + first * 0.6 - x;
      float awayY = (float(row) + 0.2 + second * 0.6 - y) * (0.75 + fract(first * 13.0) * 0.6);
      float away = sqrt(awayX * awayX + awayY * awayY) / spot;
      if (away < nearest.x) { nearest = vec2(away, spot); }
    }
  }
  return nearest;
}
// How close noise is to its middle: 0 on a thin wandering line, 1 away from it.
float lineIn(float value, float width) {
  return soft(0.0004, width, abs(value - 0.5));
}
`;

// The filter for pictures with smaller copies of themselves (three.js calls it LinearMipmapLinearFilter, which the site's
// build leaves out).
const SMOOTH_FILTER = 1008;

const VERTEX = `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Runs a surface's code for one point. Heights are kept in three parts, because a picture has only 256 steps of each.
function paintingCode(names, code) {
  return `${TOOLS}
layout(location = 0) out vec4 colours;
layout(location = 1) out vec4 heights;
${names}
void main() {
  float across = (gl_FragCoord.x - 0.5) / size;
  float down = (size - gl_FragCoord.y - 0.5) / size;
  float light = 1.0; float red = 1.0; float green = 1.0; float blue = 1.0; float solid = 1.0; float height = 0.0;
  ${code}
  colours = vec4(clamp(light, 0.02, 1.0) * (240.0 / 255.0) * vec3(red, green, blue) * solid, solid);
  float steps = floor(clamp(height * 0.5 + 0.5, 0.0, 0.9999999) * 16777216.0);
  heights = vec4(floor(steps / 65536.0), floor(mod(steps, 65536.0) / 256.0), mod(steps, 256.0), 255.0) / 255.0;
}`;
}

// Turns what was painted into the two finished pictures.
const FINISHING = `
precision highp float;
precision highp sampler2D;
uniform sampler2D painted;
uniform sampler2D raised;
uniform float size;
uniform float steepness;
layout(location = 0) out vec4 colours;
layout(location = 1) out vec4 relief;
float heightAt(ivec2 at) {
  int whole = int(size);
  vec3 parts = floor(texelFetch(raised, (at + whole) % whole, 0).rgb * 255.0 + 0.5);
  return ((parts.r * 65536.0 + parts.g * 256.0 + parts.b) / 16777216.0 - 0.5) * 2.0;
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 seen = texelFetch(painted, at, 0);
  // The card turns light into a picture's own scale by itself, so it is turned back first.
  colours = vec4(mix(seen.rgb / 12.92, pow((seen.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, seen.rgb)), seen.a);
  float strength = steepness * size / 1024.0;
  float leanX = (heightAt(at - ivec2(1, 0)) - heightAt(at + ivec2(1, 0))) * strength;
  float leanY = (heightAt(at - ivec2(0, 1)) - heightAt(at + ivec2(0, 1))) * strength;
  vec3 lean = normalize(vec3(leanX, leanY, 1.0));
  relief = vec4((floor(lean * 127.0 + 128.0 + 0.5)) / 255.0, 1.0);
}`;

const SURFACES = {
  // Wet rock, almost polished: soft streaks, shallow scoops with a sharp lip where a flake came off, a few long cracks, and
  // specks of yellow-green lichen.
  rock: {
    steepness: 60,
    code: `
    float cloud = cloudAt(across * 4.0, down * 4.0, 4, 4);
    float streak = cloudAt(across * 16.0 + cloud, down * 4.0 + 9.0, 16, 4);
    float chips = soft(0.56, 0.8, noiseAt(across * 16.0 + 9.0, down * 128.0 + 5.0, 16, 128));
    // Shallow chips: soft terraces that run slantwise, as if the rock had been struck.
    float chip = cloudAt(across * 8.0 + down * 8.0 + 31.0, down * 16.0 - across * 8.0 + 57.0, 8, 8) * 5.0;
    float level = floor(chip);
    float part = chip - level;
    float terrace = level + soft(0.55, 1.0, part);
    float lip = soft(0.5, 0.75, part) * (1.0 - soft(0.75, 1.0, part));
    float isBroken = soft(0.46, 0.62, noiseAt(across * 4.0 + 12.0, down * 4.0 + 44.0, 4, 4));
    float crack = lineIn(cloudAt(across * 4.0 + 60.0, down * 2.0 + 20.0, 4, 2), 0.004);
    float grain = noiseAt(across * 256.0, down * 256.0);
    float field = soft(0.5, 0.7, cloudAt(across * 4.0 + 71.0, down * 4.0 + 5.0, 4, 4));
    float speck = soft(0.7, 0.9, noiseAt(across * 128.0 + 3.0, down * 128.0 + 5.0, 128, 128) + (grain - 0.5) * 0.3) * field;
    light = (0.5 + (cloud - 0.5) * 0.4 + (streak - 0.5) * 0.4 + (grain - 0.5) * 0.07 + lip * isBroken * 0.05) * (0.8 + crack * 0.2) + speck * 0.16;
    green = 1.0 + speck * 0.02;
    blue = 1.0 - speck * 0.42;
    height = cloud * 0.1 + terrace * 0.006 * isBroken + chips * 0.008 * isBroken + crack * 0.006 + (streak - 0.5) * 0.02 + grain * 0.0016;`,
  },

  // Split slate: flat, upright fracture faces that each lean their own way and meet in sharp edges, with patches of fine
  // level chips where thin layers have snapped off, a few long hair cracks and specks of lichen. It is dark; the light on
  // it comes from its narrow wet shine.
  slate: {
    steepness: 60,
    names: "const int WIDE = 7; const int HIGH = 3;",
    code: `
    float cloud = cloudAt(across * 4.0, down * 4.0, 4, 4);
    float small = noiseAt(across * 32.0 + 7.0, down * 16.0 + 3.0, 32, 16);
    float grain = noiseAt(across * 256.0, down * 256.0);
    // Which fracture face this is: the one whose middle is nearest. The edges between them are a little ragged.
    float x = across * float(WIDE) + (cloud - 0.5) * 0.9 + (small - 0.5) * 0.12;
    float y = down * float(HIGH) + (small - 0.5) * 0.08;
    int left = int(floor(x));
    int top = int(floor(y));
    float nearest = 9.0; float second = 9.0; float lean = 0.0; float shade = 0.0;
    for (int row = top - 1; row <= top + 1; row += 1) {
      for (int column = left - 1; column <= left + 1; column += 1) {
        // As in the noise, the faces go round from one edge of the picture to the other.
        int own = column - WIDE * int(floor(float(column) / float(WIDE)));
        int level = row - HIGH * int(floor(float(row) / float(HIGH)));
        float first = noiseAt(float(own), float(level) + 40.0);
        float other = noiseAt(float(own) + 20.0, float(level) + 60.0);
        float awayX = x - float(column) - 0.1 - first * 0.8;
        float awayY = y - float(row) - 0.1 - other * 0.8;
        float away = length(vec2(awayX, awayY * 0.8));
        if (away < nearest) {
          second = nearest;
          nearest = away;
          shade = fract(first * 7.7 + other * 3.3) - 0.5;
          lean = awayX * (fract(first * 17.3) - 0.5) + awayY * (fract(other * 13.7) - 0.5) * 0.8;
        } else if (away < second) {
          second = away;
        }
      }
    }
    float edge = 1.0 - soft(0.01, 0.1, second - nearest);
    float field = soft(0.55, 0.72, cloudAt(across * 8.0 + 50.0, down * 4.0 + 24.0, 8, 4));
    float chip = noiseAt(across * 16.0 + 9.0, down * 128.0 + 5.0, 16, 128);
    float lip = soft(0.6, 0.82, chip) * field;
    float crack = lineIn(noiseAt(across * 8.0 + 60.0, down * 2.0 + 20.0, 8, 2) * 0.88 + small * 0.12, 0.004);
    float streak = noiseAt(across * 64.0 + 4.0, down * 4.0 + 9.0, 64, 4);
    float mossy = soft(0.5, 0.68, cloudAt(across * 4.0 + 71.0, down * 4.0 + 5.0, 4, 4));
    float speck = soft(0.66, 0.86, noiseAt(across * 128.0 + 3.0, down * 128.0 + 5.0, 128, 128) + (grain - 0.5) * 0.2) * mossy;
    light = (0.46 + (cloud - 0.5) * 0.5 + shade * 0.12 + (streak - 0.5) * 0.12 + (small - 0.5) * 0.12 + (grain - 0.5) * 0.1 + edge * 0.05 + lip * 0.07) * (0.7 + crack * 0.3) + speck * 0.2;
    red = 1.0 + speck * 0.02;
    blue = 1.0 - speck * 0.45;
    height = lean * 0.24 * soft(0.0, 0.16, second - nearest) + chip * 0.012 * field + crack * 0.004 + (streak - 0.5) * 0.004 + cloud * 0.05 + small * 0.007 + grain * 0.0022;`,
  },

  // Pale flagstone worn smooth: thin dark veins that branch, patches of small pits and reddish stains.
  flagstone: {
    steepness: 42,
    code: `
    float cloud = cloudAt(across * 4.0 + 3.0, down * 4.0 + 9.0, 4, 4);
    float bend = cloudAt(across * 8.0, down * 8.0, 8, 8) * 0.8;
    float wide = lineIn(noiseAt(across * 8.0 + 20.0 + bend, down * 8.0 + 51.0 + bend, 8, 8), 0.011);
    float thin = lineIn(noiseAt(across * 16.0 + 80.0 + bend * 1.6, down * 16.0 + 14.0, 16, 16), 0.028);
    float field = soft(0.44, 0.6, cloudAt(across * 4.0 + 90.0, down * 4.0 + 33.0, 4, 4));
    vec2 spots = spotAt(across * 128.0, down * 64.0, 128, 64);
    float pit = (1.0 - soft(0.4, 0.95, spots.x)) * field * soft(0.4, 0.5, spots.y) * 0.7;
    float stain = soft(0.52, 0.72, cloudAt(across * 4.0 + 140.0, down * 4.0 + 180.0, 4, 4));
    float grain = noiseAt(across * 256.0, down * 256.0);
    light = (0.62 + (cloud - 0.5) * 0.7 + (grain - 0.5) * 0.08) * (0.7 + wide * 0.3) * (0.88 + thin * 0.12) * (1.0 - pit * 0.22);
    green = 1.0 - stain * 0.12;
    blue = 1.0 - stain * 0.24;
    height = cloud * 0.09 + wide * 0.014 + thin * 0.006 - pit * 0.016 + grain * 0.002;`,
  },

  // Smooth plaster on the drum, the hood and the far walls: large plates that have cracked apart, and small signs cut into
  // it in upright rows.
  plaster: {
    steepness: 50,
    code: `
    float cloud = cloudAt(across * 4.0 + 3.0, down * 4.0 + 9.0, 4, 4);
    float bend = cloudAt(across * 8.0, down * 8.0, 8, 8) * 0.45;
    float crackNoise = noiseAt(across * 4.0 + 20.0 + bend, down * 4.0 + 51.0 + bend, 4, 4);
    float crack = lineIn(crackNoise, 0.006);
    float swell = 1.0 - soft(0.0, 0.07, abs(crackNoise - 0.5));
    float twig = lineIn(noiseAt(across * 8.0 + 80.0 + bend * 2.0, down * 8.0 + 14.0, 8, 8), 0.016);
    float streak = cloudAt(across * 32.0, down * 4.0, 32, 4);
    // The signs: short bars in cells, in some of the rows only.
    float cellX = across * 32.0;
    float cellY = down * 48.0;
    float isRow = soft(0.6, 0.62, noiseAt(floor(cellX / 2.0) + 0.5, floor(cellY / 16.0) + 7.5));
    float barKind = noiseAt(floor(cellX) * 3.3, floor(cellY) * 5.1);
    float insideX = abs(cellX - floor(cellX) - 0.5);
    float insideY = abs(cellY - floor(cellY) - 0.5);
    float bar = 0.0;
    if (insideX < 0.18 + barKind * 0.24 && insideY < 0.3 && barKind > 0.4) { bar = isRow; }
    float grain = noiseAt(across * 256.0, down * 256.0);
    light = (0.66 + (cloud - 0.5) * 0.5 + (streak - 0.5) * 0.24 + (grain - 0.5) * 0.05) * (0.62 + crack * 0.38) * (0.92 + twig * 0.08) * (1.0 - bar * 0.25);
    green = 1.0 - (1.0 - crack) * 0.06;
    blue = 1.0 - (1.0 - crack) * 0.1;
    height = cloud * 0.12 + swell * 0.02 + crack * 0.022 + twig * 0.008 - bar * 0.02 + grain * 0.0012;`,
  },

  // Hive trim: a frieze of panels and little windows between two lips, flutes with ladders of small holes between them, plain
  // worn lips, and pocked stone. Where each lies is in TRIM_STRIPS.
  trim: {
    steepness: 34,
    code: `
    int strip = min(3, int(floor(down * 4.0)));
    float high = 1.0 - (down * 4.0 - float(strip));
    float wear = cloudAt(across * 16.0, down * 16.0, 16, 16);
    float grain = noiseAt(across * 256.0, down * 256.0);
    float shade = 1.0;
    if (strip == 0) {
      float column = across * 26.0;
      float cell = floor(column);
      float part = column - cell;
      float kind = noiseAt(cell * 7.3 + 0.5, 11.5);
      float isPanel = soft(0.2, 0.225, high) * (1.0 - soft(0.775, 0.8, high));
      height = 0.05 - isPanel * 0.025 + soft(0.86, 0.88, high) * 0.02 - soft(0.07, 0.09, high) * (1.0 - soft(0.12, 0.14, high)) * 0.03;
      float edge = min(part, 1.0 - part);
      if (kind > 0.42) {
        // A window: a frame, then a dark hole.
        float low = 0.3 + noiseAt(cell * 3.1, 40.5) * 0.12;
        float inside = min(soft(0.17, 0.2, edge), soft(low, low + 0.03, high) * (1.0 - soft(0.68, 0.71, high)));
        height += isPanel * 0.018 * soft(0.05, 0.08, edge) - inside * 0.075;
        shade = 1.0 - inside * 0.62;
      } else if (kind < 0.24) {
        // A stud between the panels.
        height += isPanel * soft(0.3, 0.36, edge) * 0.04;
      }
      shade *= 0.82 + soft(0.8, 0.86, high) * 0.2;
    } else if (strip == 1) {
      float flute = abs(fract(high * 5.0) - 0.5) * 2.0;
      height = (1.0 - pow(flute, 4.0)) * 0.05;
      float lane = floor(high * 5.0);
      float rung = across * 48.0;
      bool isHole = int(lane) % 2 == 1 && noiseAt(floor(rung) * 3.7 + 0.5, lane * 9.0 + 3.5) > 0.4;
      float holeEdge = abs(rung - floor(rung) - 0.5);
      if (isHole && holeEdge < 0.34 && flute < 0.62) {
        height -= 0.06;
        shade = 0.42;
      }
      shade *= 1.0 - pow(flute, 6.0) * 0.5;
    } else if (strip == 2) {
      float line = abs(fract(high * 4.0) - 0.5) * 2.0;
      float notch = lineIn(noiseAt(across * 32.0 + 5.0, floor(high * 4.0) * 3.0 + 0.5, 32, 256), 0.02);
      height = (1.0 - pow(line, 5.0)) * 0.05 * (0.7 + notch * 0.3);
      shade = 1.0 - pow(line, 8.0) * 0.5;
    } else {
      vec2 spots = spotAt(across * 64.0, down * 64.0, 64, 64);
      float pit = (1.0 - soft(0.4, 0.95, spots.x)) * soft(0.44, 0.6, wear);
      height = 0.03 - pit * 0.05;
      shade = 1.0 - pit * 0.45;
    }
    light = (0.6 + (wear - 0.5) * 0.8 + (grain - 0.5) * 0.1) * shade;
    blue = 0.95;
    height += wear * 0.05 + grain * 0.002;`,
  },

  // Old bone, one picture for the whole height of a column: pale and dry, dotted with separate small round pits, each with
  // a dark heart and a lit lower lip. Lower down they stop, and straight grooves run to the foot.
  bone: {
    steepness: 26,
    names: `
    // How much of a pit is here. A cell holds one pit, well clear of the next.
    float pitAt(float x, float y) {
      vec2 spot = spotAt(x, y, 64, 64);
      return (1.0 - soft(0.34, 0.66, spot.x)) * soft(0.24, 0.34, spot.y);
    }`,
    code: `
    float cloud = cloudAt(across * 4.0, down * 4.0, 4, 4);
    // Where there are pits: nearly everywhere above the middle, with a ragged end.
    float field = cloudAt(across * 8.0 + 25.0, down * 4.0 + 60.0, 8, 4);
    float eaten = soft(0.36, 0.44, field) * (1.0 - soft(0.5, 0.66, down + (field - 0.5) * 0.7));
    float bend = noiseAt(across * 32.0 + 9.0, down * 32.0 + 4.0, 32, 32) * 0.4;
    float x = across * 64.0 + bend;
    float y = down * 64.0 + bend;
    float pit = pitAt(x, y) * eaten;
    float lip = max(0.0, pitAt(x, y - 0.17) * eaten - pit);
    // The grooves: a few fine upright lines, deepest near the foot.
    float low = soft(0.42, 0.7, down);
    float lane = across * 16.0 + noiseAt(across * 16.0, 3.5, 16, 256) * 0.5 + (noiseAt(down * 4.0, across * 4.0 + 7.0, 4, 4) - 0.5) * 0.1;
    float line = floor(lane + 0.5);
    float groove = (1.0 - soft(0.012, 0.075, abs(lane - line))) * (0.25 + 0.75 * low) * soft(0.3, 0.5, noiseAt(line * 3.7, down * 4.0 + 90.0, 256, 4));
    float grain = noiseAt(across * 256.0, down * 64.0);
    light = (0.82 + (cloud - 0.5) * 0.22 + (grain - 0.5) * 0.08 + lip * 0.16) * (1.0 - pit * pit * 0.72) * (1.0 - groove * 0.5);
    green = 0.99;
    blue = 0.93;
    height = cloud * 0.08 - pit * 0.085 + lip * 0.008 - groove * 0.04 + grain * 0.002;`,
  },

  // The wear on armour, cloth and skin: stains, hair cracks and scattered pits on near-white.
  grain: {
    steepness: 34,
    code: `
    float stain = cloudAt(across * 4.0, down * 4.0, 4, 4);
    float crack = lineIn(cloudAt(across * 4.0 + 40.0, down * 4.0 + 11.0, 4, 4), 0.006);
    float field = soft(0.5, 0.62, cloudAt(across * 4.0 + 22.0, down * 4.0 + 77.0, 4, 4));
    vec2 spots = spotAt(across * 64.0, down * 64.0, 64, 64);
    float pit = (1.0 - soft(0.4, 1.0, spots.x)) * field * soft(0.34, 0.5, spots.y) * 0.7;
    float grain = noiseAt(across * 128.0, down * 128.0, 128, 128);
    light = (0.72 + (stain - 0.5) * 0.7 + (grain - 0.5) * 0.12) * (0.55 + crack * 0.45) * (1.0 - pit * 0.4);
    height = stain * 0.16 + crack * 0.03 - pit * 0.05 + grain * 0.006;`,
  },
  ...ARMOUR_SURFACES,
};

// The name of every surface there is.
export const SURFACE_NAMES = Object.keys(SURFACES);

// The table of random numbers behind the noise, as a picture: every number in three parts.
function tablePicture(THREE, noise) {
  const canvas = document.createElement("canvas");
  canvas.width = NOISE_SIZE;
  canvas.height = NOISE_SIZE;
  const pen = canvas.getContext("2d");
  const image = pen.createImageData(NOISE_SIZE, NOISE_SIZE);
  noise.table.forEach((value, index) => {
    const whole = Math.min(16777215, Math.floor(value * 16777216));
    image.data.set([whole >> 16, (whole >> 8) & 255, whole & 255, 255], index * 4);
  });
  pen.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// Makes the painter. `own` remembers things to free. Returns:
//   prepare(name, size)   gives the two textures of a surface, { colours, relief }, still empty
//   paintAll(rest)        paints them all, and awaits rest() between any two of them
// The graphics card can lose what was painted, and then paintAll() paints it again.
export function createPainter(THREE, renderer, own, noise) {
  const table = own(tablePicture(THREE, noise));
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
  const sheet = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)));
  sheet.frustumCulled = false;
  scene.add(sheet);
  const jobs = [];

  function makeMaterial(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({ glslVersion: "300 es", uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  }

  function prepare(name, size) {
    const pair = own(new THREE.WebGLRenderTarget(size, size, {
      count: 2, depthBuffer: false, generateMipmaps: true, minFilter: SMOOTH_FILTER, anisotropy: 4, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    }));
    const [colours, relief] = pair.textures;
    colours.colorSpace = THREE.SRGBColorSpace;
    jobs.push({ name, pair, size });
    return { colours, relief };
  }

  function draw(material, target) {
    sheet.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
  }

  // Hands a material's code to the graphics card, which gets it ready without keeping the page waiting.
  function makeReady(material, target) {
    sheet.material = material;
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(scene, eye);
    renderer.setRenderTarget(null);
    return ready;
  }

  async function paintAll(rest) {
    const works = jobs.map(({ name, pair, size }) => {
      const { code, steepness, names = "" } = SURFACES[name];
      const rough = new THREE.WebGLRenderTarget(size, size, { count: 2, depthBuffer: false, generateMipmaps: false });
      return {
        rough,
        pair,
        painting: makeMaterial(paintingCode(names, code), { noiseTable: { value: table }, size: { value: size } }),
        finishing: makeMaterial(FINISHING, { painted: { value: rough.textures[0] }, raised: { value: rough.textures[1] }, size: { value: size }, steepness: { value: steepness } }),
      };
    });
    try {
      const waits = [];
      for (const { rough, pair, painting, finishing } of works) {
        waits.push(makeReady(painting, rough), makeReady(finishing, pair));
        await rest();
      }
      await Promise.all(waits);
      for (const { rough, pair, painting, finishing } of works) {
        draw(painting, rough);
        await rest();
        draw(finishing, pair);
        await rest();
      }
    } finally {
      for (const { rough, painting, finishing } of works) {
        painting.dispose();
        finishing.dispose();
        rough.dispose();
      }
    }
  }
  return { prepare, paintAll };
}
