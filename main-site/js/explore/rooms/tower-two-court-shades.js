// Explore: how the special floors and stones of the Courtyard in the Tower of Destiny 2
// are painted. These are pieces of the shader text in tower-two-shades.js, which puts
// COURT_TOOLS before its main part and COURT_LOOKS in its list of kinds.
import { BAY } from "./tower-two-plan.js";
import { FLOWER_BED, ROUND_COURT } from "./tower-two-court-plan.js";

// What a face is made of, beside KINDS in tower-two-shades.js.
export const COURT_KINDS = {
  flags: 50, plaza: 51, round: 52, engraved: 53, bed: 54, fretwork: 55, goldpane: 56, hedge: 57, plate: 58, dial: 59, marble: 60, bloom: 61, masonry: 62, carved: 63, facade: 64,
};

function real(value) {
  return value.toFixed(6);
}

// Lines, rings and shapes that several of the kinds draw with.
export const COURT_TOOLS = `
  // How much light pale stone in the shade gets back from all the pale stone round it.
  float bounced = 0.0;
  // 1 on a line of this width where \`off\` is 0, as smooth as a pixel allows.
  float strokeAt(float off, float width, float pixel) {
    float soft = max(pixel, 0.0001);
    return clamp((width * 0.5 - abs(off)) / soft + 0.5, 0.0, 1.0) * clamp(width / soft, 0.0, 1.0);
  }
  // How far a place is inside a shape with four corners, which go round so that the
  // inside is on the right of each edge.
  float insideFour(vec2 place, vec2 one, vec2 two, vec2 three, vec2 four) {
    vec2 a = normalize(two - one);
    vec2 b = normalize(three - two);
    vec2 c = normalize(four - three);
    vec2 d = normalize(one - four);
    float first = min(dot(place - one, vec2(-a.y, a.x)), dot(place - two, vec2(-b.y, b.x)));
    return min(first, min(dot(place - three, vec2(-c.y, c.x)), dot(place - four, vec2(-d.y, d.x))));
  }
  // Big leaves like those of ivy: how deep inside one a place is, its shade, and how far
  // from its middle rib.
  vec3 ivyLeaf(vec2 place) {
    vec2 cell = floor(place);
    vec3 best = vec3(0.0);
    for (int index = 0; index < 9; index++) {
      vec2 key = cell + vec2(float(index % 3), float(index / 3)) - 1.0;
      float turn = (chance(key) - 0.5) * 2.6;
      vec2 inside = place - key - 0.5 - (vec2(chance(key + 7.0), chance(key + 13.0)) - 0.5) * 0.9;
      inside = vec2(inside.x * cos(turn) + inside.y * sin(turn), inside.y * cos(turn) - inside.x * sin(turn));
      float round2 = length(inside * vec2(1.0, 0.86));
      float edge = 0.66 + 0.12 * cos(atan(inside.x, -inside.y) * 5.0) - round2;
      float order = edge * 0.4 + chance(key + 23.0) + 0.2;
      if (edge > 0.0 && order > best.x) {
        best = vec3(order, chance(key + 41.0), min(abs(inside.x), round2) + 0.4 * smoothstep(0.1, 0.0, edge));
      }
    }
    return best;
  }
`;

// The kinds themselves, as branches that end before the first of the others.
export const COURT_LOOKS = `
    if (vKind > 49.5 && vKind < 50.5) {
      // Pale flagstones of all lengths in rows, clean, with thin joints and cracks.
      vec2 at = vPlace.xz;
      vec2 at2 = max(fwidth(at), vec2(0.00001));
      float row = floor(at.y / 1.34);
      float slabWide = 1.5 + 1.1 * chance(vec2(row, 4.0));
      vec2 slab = vec2(at.x / slabWide + chance(vec2(row, 9.0)) * 3.0, at.y / 1.34);
      float seams = max(lineAt(slab.x, 0.026 / slabWide, at2.x / slabWide), lineAt(slab.y, 0.02, at2.y / 1.34));
      float key = chance(floor(slab) + 5.0);
      float crack = texture2D(uWear, at / 6.1 + key).r + (fine.g - 0.5) * 0.08;
      float cracks = strokeAt((crack - 0.5) * 3.0, 0.022, max(fwidth(crack) * 3.0, 0.004)) * step(0.55, key) * grainFade;
      colour *= 0.93 + 0.12 * key;
      colour *= 0.9 + 0.16 * wear;
      colour *= 1.0 - 0.1 * smoothstep(0.55, 0.8, fine.b) * grainFade;
      colour *= 1.0 - 0.68 * max(seams, cracks);
      facing = normalize(facing + (fine.rgb - 0.5) * 0.05 * grainFade);
      shine = 0.14;
    } else if (vKind > 50.5 && vKind < 51.5) {
      // The plaza: pale smooth stone, slanted bars before the bridge, one broad blue band
      // along the bay that turns to the garden, and a thin orange ring.
      vec2 at = vPlace.xz;
      vec2 at2 = max(fwidth(at), vec2(0.00001));
      float edge = max(at2.x, at2.y);
      vec2 slab = at / vec2(6.4, 7.2);
      vec4 large = texture2D(uWear, at / 23.0);
      colour *= 0.94 + 0.08 * chance(floor(slab) + 3.0);
      colour *= 0.88 + 0.2 * wear;
      colour *= 1.0 - 0.16 * smoothstep(0.5, 0.75, large.r) * (0.6 + 0.4 * fine.b);
      colour *= 1.0 - 0.4 * max(lineAt(slab.x, 0.0035, at2.x / 6.4), lineAt(slab.y, 0.003, at2.y / 7.2));
      // Hair cracks and small spots.
      float crack = large.g + (fine.g - 0.5) * 0.05;
      colour *= 1.0 - 0.3 * strokeAt((crack - 0.52) * 8.0, 0.03, max(fwidth(crack) * 8.0, 0.01)) * grainFade;
      float chipped = 0.3 * smoothstep(0.72, 0.86, fine.b * 0.85 + texture2D(uWear, at / 9.0).b * 0.2) * grainFade;
      float worn = 1.0 - chipped * 0.6;
      vec3 blue = vec3(0.112, 0.125, 0.27) * (0.86 + 0.24 * wear);
      vec3 orange = vec3(0.62, 0.17, 0.05);
      if (at.y > -4.6 && at.y < 0.9 && at.x > -12.4 && at.x < 24.0) {
        // White with blue bars, which lean both ways from a point in the middle.
        colour *= 1.16;
        float bars = (abs(at.x - 3.0) + (at.y + 4.6) * 0.9) / 1.9;
        float barPixel = max(fwidth(at.x), fwidth(at.y)) / 1.4;
        float bar = strokeAt(abs(fract(bars) - 0.5) - 0.0, 0.36, barPixel);
        float rim = max(strokeAt(at.y + 4.45, 0.3, edge), strokeAt(at.y - 0.75, 0.3, edge));
        colour = mix(colour, blue, max(bar, rim) * worn);
      }
      float bayFar = length(at - vec2(${real(BAY.x)}, ${real(BAY.z)}));
      // Wide in the north, then a band along the bay, which ends in a corner.
      float left = mix(5.6, 9.3, smoothstep(0.9, 9.0, at.y));
      float right = mix(24.0, 12.3, smoothstep(15.0, 18.0, at.y));
      float band = min(min(at.x - left, right - at.x), min(at.y - 0.9, 28.2 + (at.x - 9.3) * 0.86 - at.y));
      band = max(band, insideFour(at, vec2(7.0, 29.9), vec2(9.3, 28.2), vec2(12.3, 30.8), vec2(7.0, 33.6)));
      band = min(band, bayFar - 9.95);
      float inBand = smoothstep(-edge, edge, band + (fine.b - 0.5) * 0.1 * grainFade) * step(at.x, 30.0);
      colour = mix(colour, blue, inBand * worn);
      float kerb = strokeAt(bayFar - 9.8, 0.34, edge) * step(at.y, 18.0) * step(-1.6, at.y);
      float ring = strokeAt(length(at - vec2(9.0, 20.4)) - 1.7, 0.14, edge) * 0.8;
      colour = mix(colour, orange, max(kerb, ring * worn));
      // The rails under the bridge.
      if (at.y < -4.6) {
        colour *= 0.9;
        float aside = min(min(abs(at.x), abs(at.x - 10.4)), abs(at.x + 10.4));
        float isMiddle = step(abs(at.x), 2.0);
        float bed = smoothstep(edge, 0.0, aside - mix(0.26, 0.62, isMiddle));
        float steel = smoothstep(edge, 0.0, abs(aside - mix(0.0, 0.34, isMiddle)) - 0.13);
        colour = mix(colour, vec3(0.018), bed * 0.9);
        colour = mix(colour, vec3(0.42, 0.44, 0.47) * (0.6 + 0.5 * wear), steel);
        mirror = steel * 0.2;
      }
      facing = normalize(facing + (fine.rgb - 0.5) * 0.04 * grainFade);
      shine = 0.2;
    } else if (vKind > 51.5 && vKind < 52.5) {
      // The floor of the sunken court: pale plates in rings, dark and gilt circles, and a
      // sun before the flower bed.
      vec2 at = vPlace.xz - vec2(${real(ROUND_COURT.x)}, ${real(ROUND_COURT.z)});
      float edge = max(fwidth(at.x), fwidth(at.y));
      float away = length(at);
      float turn = atan(at.y, at.x);
      vec3 gold = vec3(0.4, 0.27, 0.08);
      vec3 dark = vec3(0.075, 0.08, 0.12);
      float plates = lineAt(turn / 6.2831853 * 24.0, 0.012 * 24.0 / max(away * 6.28, 1.0), edge * 24.0 / max(away * 6.28, 1.0));
      colour *= 0.93 + 0.12 * chance(vec2(floor(turn / 6.2831853 * 24.0), floor(away / 1.7)));
      colour *= 0.86 + 0.22 * wear;
      colour *= 1.0 - 0.4 * max(plates * step(1.7, away), lineAt(away / 1.7, 0.01, edge / 1.7));
      float rings = max(strokeAt(away - 4.1, 0.34, edge), strokeAt(away - 6.0, 0.1, edge));
      colour = mix(colour, dark, rings * 0.9);
      float gilt = max(strokeAt(away - 3.72, 0.06, edge), max(strokeAt(away - 4.48, 0.06, edge), strokeAt(away - 7.4, 0.09, edge)));
      // Dots and short lines between the rings.
      float part = fract(turn / 6.2831853 * 36.0) - 0.5;
      gilt = max(gilt, smoothstep(edge, -edge, length(vec2(part * away * 0.1745, away - 5.2)) - 0.09));
      gilt = max(gilt, strokeAt(part * away * 0.1745, 0.04, edge) * step(6.3, away) * step(away, 7.1));
      // The sun: eight long points and eight short ones in a ring.
      float ray = abs(fract(turn / 6.2831853 * 8.0) - 0.5) * 2.0;
      float ray2 = abs(fract(turn / 6.2831853 * 8.0 + 0.5) - 0.5) * 2.0;
      float star = max(mix(0.45, 1.3, ray * ray) - away, mix(0.4, 0.95, ray2 * ray2) - away);
      gilt = max(gilt, smoothstep(-edge, edge, star) * (0.55 + 0.45 * step(0.45, away)));
      gilt = max(gilt, max(strokeAt(away - 1.5, 0.12, edge), strokeAt(away - 1.7, 0.04, edge)));
      colour = mix(colour, gold * (0.8 + 0.4 * wear), gilt);
      shine = mix(0.18, 0.9, gilt);
    } else if (vKind > 52.5 && vKind < 53.5) {
      // The faces of the monument: smooth pale stone with a dial cut into it, whose middle
      // is where the sheet is 0.
      float away = length(vSheet);
      float turn = atan(vSheet.y, vSheet.x);
      float line = max(pixel.x, pixel.y);
      float cut = max(strokeAt(away - 2.2, 0.06, line), max(strokeAt(away - 1.98, 0.04, line), max(strokeAt(away - 1.15, 0.05, line), strokeAt(away - 3.15, 0.07, line))));
      cut = max(cut, max(strokeAt(away - 3.7, 0.035, line), strokeAt(away - 0.62, 0.035, line)) * 0.8);
      float arc = 6.2831853 * max(away, 0.05);
      cut = max(cut, lineAt(turn / 6.2831853 * 72.0, 0.02 * 72.0 / arc, line * 72.0 / arc) * step(1.98, away) * step(away, 2.2));
      cut = max(cut, lineAt(turn / 6.2831853 * 36.0, 0.016 * 36.0 / arc, line * 36.0 / arc) * step(1.2, away) * step(away, 1.9) * 0.7);
      cut = max(cut, lineAt(turn / 6.2831853 * 90.0, 0.02 * 90.0 / arc, line * 90.0 / arc) * step(3.0, away) * step(away, 3.15) * 0.9);
      cut = max(cut, lineAt(turn / 6.2831853 * 12.0, 0.014 * 12.0 / arc, line * 12.0 / arc) * step(2.2, away) * step(away, 3.7) * 0.45);
      colour *= 0.92 + 0.12 * wear;
      colour *= 1.0 - 0.1 * smoothstep(0.4, 0.8, texture2D(uWear, vec2(vPlace.y / 26.0, vSheet.x / 5.0)).g);
      // Thin courses of the stone.
      colour *= 1.0 - 0.08 * lineAt(vSheet.y / 0.62, 0.02, pixel.y / 0.62);
      colour *= 0.95 + 0.1 * fine.a * grainFade;
      colour = mix(colour, colour * vec3(0.3, 0.27, 0.26), cut * 0.95);
      bounced = 1.7;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.04 * grainFade);
      shine = 0.12;
    } else if (vKind > 53.5 && vKind < 54.5) {
      // Small tiles of blue and gold under a hand of clear water, which moves a little.
      vec2 ripple = vec2(sin(vPlace.z * 5.0 + uSeconds * 0.9), sin(vPlace.x * 6.0 - uSeconds * 0.8)) * 0.012;
      vec2 tile = (vPlace.xz - vec2(${real(FLOWER_BED.left)}, ${real(FLOWER_BED.back)}) + ripple) / 0.75;
      vec2 tilePixel = max(fwidth(tile), vec2(0.00001));
      vec2 inside = fract(tile) - 0.5;
      float away = length(inside);
      float edge = max(tilePixel.x, tilePixel.y);
      float curl = abs(sin(atan(inside.y, inside.x) * 4.0)) * 0.16 + 0.2;
      float flower = smoothstep(edge, -edge, away - curl);
      float corner = smoothstep(edge, -edge, 0.24 - length(0.5 - abs(inside))) ;
      vec3 pattern = mix(vec3(0.42, 0.46, 0.44), vec3(0.07, 0.14, 0.27), 1.0 - corner);
      pattern = mix(pattern, vec3(0.5, 0.36, 0.1), flower);
      pattern = mix(pattern, vec3(0.1, 0.2, 0.32), smoothstep(edge, -edge, away - 0.1));
      pattern = mix(pattern, vec3(0.5, 0.36, 0.1), strokeAt(away - 0.42, 0.05, edge));
      colour = mix(pattern, vec3(0.24, 0.25, 0.21), clamp(edge * 2.4 - 0.4, 0.0, 1.0));
      colour *= 1.0 - 0.4 * max(lineAt(tile.x, 0.03, tilePixel.x), lineAt(tile.y, 0.03, tilePixel.y));
      facing = normalize(facing + vec3(ripple.x, 0.0, ripple.y) * 1.6);
      shine = 1.2;
      polish = 110.0;
      mirror = 0.3;
    } else if (vKind > 54.5 && vKind < 55.5) {
      // Gilt fretwork before dark stone: curved lines that cross in small arches.
      vec2 cell = vSheet / vec2(0.2, 0.24);
      vec2 cellPixel = pixel / vec2(0.2, 0.24);
      float line = max(cellPixel.x, cellPixel.y);
      float wave = 0.25 * sin(cell.y * 3.1415927);
      float bars = max(lineAt(cell.x + wave, 0.18, line), lineAt(cell.x - wave, 0.18, line));
      float close = clamp(1.5 - line * 1.4, 0.0, 1.0);
      colour = mix(vec3(0.075, 0.066, 0.05), colour, mix(0.45, bars, close));
      shine = 0.7;
      mirror = 0.05;
    } else if (vKind > 55.5 && vKind < 56.5) {
      // Dark panes with fine gold lines in triangles; the ribs before them are bars.
      vec3 lines = vec3(vSheet.y, vSheet.y * 0.5 + vSheet.x * 0.866, vSheet.y * 0.5 - vSheet.x * 0.866) / 0.27;
      vec3 linePixel = max(fwidth(lines), vec3(0.00001));
      float net = max(lineAt(lines.x, 0.09, linePixel.x), max(lineAt(lines.y, 0.09, linePixel.y), lineAt(lines.z, 0.09, linePixel.z)));
      vec3 gold = colour;
      colour = mix(gold * 0.2, gold * 0.75, net);
      shine = 0.7;
      bounced = 0.6;
      mirror = 0.12;
    } else if (vKind > 56.5 && vKind < 57.5) {
      // A thick hedge of ivy with small white flowers.
      // What looks up takes its leaves from the place, as the sheet of a bush runs
      // together at its top.
      vec2 leafSheet = vSheet;
      if (facing.y > 0.55) {
        leafSheet = vPlace.xz;
      }
      vec2 leafPlace = leafSheet / 0.17;
      vec3 leaf = ivyLeaf(leafPlace);
      vec3 under = ivyLeaf(leafPlace.yx * 1.3 + 5.7);
      float blur = clamp(max(pixel.x, pixel.y) / 0.17 * 0.8 - 0.25, 0.0, 1.0);
      float isUpper = step(0.35, leaf.x);
      float tone = mix(0.18 + 0.3 * under.y, 0.55 + 0.75 * leaf.y, isUpper);
      tone *= mix(1.0, 0.76 + 0.5 * smoothstep(0.0, 0.3, leaf.z), isUpper);
      colour *= mix(tone, 0.72, blur);
      colour = mix(colour, colour * vec3(1.3, 1.08, 0.8), step(0.86, leaf.y) * isUpper * (1.0 - blur));
      colour *= 0.72 + 0.5 * wear;
      // Flowers with five petals and a yellow heart.
      vec2 spot = leafSheet / 0.36;
      vec2 key = floor(spot);
      vec2 inside = spot - key - 0.5 - (vec2(chance(key + 3.0), chance(key + 11.0)) - 0.5) * 0.6;
      float away = length(inside);
      float petal = 0.17 + 0.05 * cos(atan(inside.y, inside.x) * 5.0);
      float isFlower = step(0.62, chance(key + 19.0)) * vPaint.a;
      float flower = smoothstep(0.04, -0.04, away - petal) * isFlower;
      colour = mix(colour, vec3(0.5, 0.5, 0.46), flower * (1.0 - blur * 0.7));
      colour = mix(colour, vec3(0.5, 0.33, 0.05), smoothstep(0.02, -0.02, away - 0.05) * isFlower * (1.0 - blur));
      open = 1.0;
      facing = normalize(facing + (vec3(leaf.y, under.y, fract(leaf.y * 7.0)) - 0.5) * 1.1 * (1.0 - blur));
      shine = 0.16;
      through = 0.3;
    } else if (vKind > 57.5 && vKind < 58.5) {
      // Steel plate with raised lozenges, in sheets of two metres, painted and worn.
      vec2 grip = vSheet / 0.085;
      vec2 gripCell = floor(grip);
      vec2 inside = fract(grip) - 0.5;
      float leans = mod(gripCell.x + gripCell.y, 2.0) * 2.0 - 1.0;
      vec2 turned = vec2(inside.x + leans * inside.y, inside.y - leans * inside.x) * 0.7071;
      float close = clamp(1.5 - max(pixel.x, pixel.y) * 26.0, 0.0, 1.0);
      float raised = smoothstep(0.1, 0.0, max(abs(turned.x) - 0.32, abs(turned.y) - 0.08));
      vec2 sheet2 = vSheet / vec2(2.05, 3.1);
      vec2 sheetPixel = pixel / vec2(2.05, 3.1);
      colour *= 0.9 + 0.16 * chance(floor(sheet2) + 1.0);
      colour *= 0.78 + 0.36 * wear;
      colour = mix(colour, vec3(dot(colour, vec3(0.36))) * vec3(1.02, 1.0, 0.98), smoothstep(0.5, 0.72, broad.b + (fine.g - 0.5) * 0.3) * 0.75);
      colour *= mix(1.0, 0.92 + 0.3 * raised, close);
      colour *= 1.0 - 0.6 * max(lineAt(sheet2.x, 0.012, sheetPixel.x), lineAt(sheet2.y, 0.008, sheetPixel.y));
      facing = normalize(facing + vec3(turned.x, 0.0, turned.y) * raised * close * 0.5);
      shine = 0.5;
      polish = 26.0;
      mirror = 0.06;
    } else if (vKind > 63.5) {
      // Smooth grey concrete of the gallery: wide panels, soft clouds, thin runs of rain.
      vec2 board = vSheet / vec2(3.4, 2.6);
      vec2 boardPixel = max(pixel, vec2(0.00001)) / vec2(3.4, 2.6);
      float runs = texture2D(uWear, vec2((vPlace.x + vPlace.z) / 5.0, vPlace.y / 19.0)).g;
      colour *= 0.93 + 0.1 * chance(floor(board) + 17.0);
      colour *= 0.82 + 0.26 * wear;
      colour *= 1.0 - 0.4 * max(lineAt(board.x, 0.006, boardPixel.x), lineAt(board.y, 0.008, boardPixel.y));
      colour *= 1.0 - 0.28 * (1.0 - abs(facing.y)) * smoothstep(0.45, 0.8, runs);
      colour *= 1.0 - 0.14 * smoothstep(0.55, 0.8, fine.b) * grainFade;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.06 * grainFade);
      shine = 0.12;
      bounced = 0.95 * open;
    } else if (vKind > 62.5) {
      // Pale stone cut into scrolls and leaves: dark in the depth, light on the ridges.
      vec2 scroll = vec2(vPlace.x + vPlace.z, vPlace.y) / 0.3;
      if (abs(facing.y) > 0.7) {
        scroll = vPlace.xz / 0.3;
      }
      scroll.y += 0.24 * sin(scroll.x * 3.1416);
      vec2 curl = fract(scroll) - 0.5;
      float spin = length(curl) * 2.6 + atan(curl.y, curl.x) / 6.2832;
      float ridge = 0.5 + 0.5 * cos(spin * 6.2832);
      ridge = mix(0.6, ridge, clamp(1.4 - max(pixel.x, pixel.y) * 14.0, 0.0, 1.0));
      colour *= 0.66 + 0.4 * ridge;
      colour *= 0.86 + 0.24 * wear;
      facing = normalize(facing + vec3(curl.x, curl.y, -curl.x) * (ridge - 0.5) * 0.8);
      shine = 0.14;
      bounced = 1.0;
    } else if (vKind > 61.5) {
      // Blocks of pale sandy stone in even rows, with thin joints.
      vec2 block = vec2(vSheet.x / 0.92, vSheet.y / 0.46);
      block.x += 0.5 * floor(fract(floor(block.y) * 0.5) * 2.0);
      vec2 blockPixel = max(pixel, vec2(0.00001)) / vec2(0.92, 0.46);
      float joint = max(lineAt(block.x, 0.012, blockPixel.x), lineAt(block.y, 0.024, blockPixel.y));
      colour *= 0.86 + 0.2 * chance(floor(block) + 3.0);
      colour *= 0.86 + 0.24 * wear;
      colour *= 1.0 - 0.3 * joint;
      colour *= 1.0 - 0.16 * smoothstep(0.58, 0.8, fine.b) * grainFade;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.08 * grainFade);
      shine = 0.1;
      bounced = 1.3;
    } else if (vKind > 60.5) {
      // One open flower with five petals on a small face of its own.
      vec2 inside = vSheet * 2.0 - 1.0;
      float away = length(inside);
      float petal = 0.74 + 0.24 * cos(atan(inside.y, inside.x) * 5.0);
      if (away > petal) {
        discard;
      }
      colour *= 0.62 + 0.6 * smoothstep(0.0, 0.8, away);
      colour = mix(vec3(0.5, 0.36, 0.08), colour, smoothstep(0.1, 0.2, away));
      open = 1.0;
      through = 0.35;
      grainFade = 0.0;
    } else if (vKind > 59.5) {
      // Smooth pale stone with soft clouds in it, and a little rain on what is upright.
      vec4 cloud = texture2D(uWear, vPlace.xz / 5.0 + vPlace.y * 0.13);
      colour *= 0.88 + 0.2 * wear;
      colour *= 1.0 - 0.14 * smoothstep(0.45, 0.8, cloud.g) - 0.1 * smoothstep(0.62, 0.8, fine.b) * grainFade;
      colour *= 1.0 - 0.16 * (1.0 - abs(facing.y)) * smoothstep(0.45, 0.8, texture2D(uWear, vec2(vPlace.y / 9.0, (vPlace.x + vPlace.z) / 5.0)).g);
      facing = normalize(facing + (fine.rgb - 0.5) * 0.05 * grainFade);
      shine = 0.14;
      bounced = 1.0;
    } else if (vKind > 58.5) {
      // A dark dial with gilt marks: the sheet is 0 in its middle and 1 at its rim.
      float away = length(vSheet);
      float line = max(pixel.x, pixel.y);
      float turn = atan(vSheet.y, vSheet.x) / 6.2831853;
      float marks = lineAt(turn * 12.0, 0.2, line * 2.0) * step(0.62, away) * step(away, 0.82);
      marks = max(marks, max(strokeAt(away - 0.93, 0.1, line), strokeAt(away - 0.5, 0.05, line)));
      marks = max(marks, strokeAt(vSheet.x - vSheet.y * 0.4, 0.06, line) * step(away, 0.45));
      colour = mix(vec3(0.03, 0.036, 0.045), colour, marks);
      shine = 1.0;
      polish = 60.0;
      mirror = 0.1;
    }`;
