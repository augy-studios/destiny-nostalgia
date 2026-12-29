// Explore: how the things that only the Bazaar in the Tower of Destiny 2 has are painted:
// its star tiles, stepped diamonds, dark flagstones, printed cloths, hedges and smooth old
// plaster. tower-two-shades.js puts these texts into its one big material.

// What a face is made of, next to KINDS in tower-two-shades.js.
export const BAZAAR_KINDS = {
  stars: 70, gatefloor: 71, steps: 72, bazaarFlags: 73, zigzag: 74, batik: 75, road: 76, bazaarCarved: 77, bazaarHedge: 78, trellis: 79, lime: 80, bazaarFretwork: 81, flower: 82,
};

// The part of the shader for all of these. It reads and changes the same names as the
// kinds round it: `colour`, `facing`, `shine`, `polish`, `mirror` and `through`.
export const BAZAAR_LOOKS = `
      if (vKind < 70.5) {
        // Blue tiles with a star of eight points in each, and thin yellow lines.
        vec2 tile = vSheet / 0.94;
        vec2 inside = abs(fract(tile) - 0.5);
        float square = max(inside.x, inside.y);
        float slant = (inside.x + inside.y) * 0.7071;
        float eight = max(square, slant);
        float star = min(square, slant);
        float soft = max(max(pixel.x, pixel.y) / 0.94, 0.002);
        float close = clamp(1.8 - soft * 7.0, 0.0, 1.0);
        vec3 deep = vec3(0.03, 0.085, 0.24);
        vec3 pale = vec3(0.09, 0.34, 0.56);
        vec3 gold = vec3(0.7, 0.58, 0.18);
        vec3 pattern = mix(deep, pale, smoothstep(soft, -soft, eight - 0.43));
        pattern = mix(pattern, deep * 1.3, smoothstep(soft, -soft, star - 0.29));
        pattern = mix(pattern, gold, smoothstep(soft, -soft, abs(star - 0.29) - 0.016));
        pattern = mix(pattern, pale * 1.2, smoothstep(soft, -soft, star - 0.17));
        pattern = mix(pattern, gold, smoothstep(soft, -soft, abs(eight - 0.43) - 0.014));
        pattern = mix(pattern, gold, smoothstep(soft, -soft, abs(star - 0.1) - 0.012));
        pattern = mix(pattern, vec3(0.012, 0.016, 0.03), lineAt(tile.x, 0.03, pixel.x / 0.94));
        colour = mix(vec3(0.07, 0.19, 0.3), pattern, close) * (0.7 + 0.5 * wear);
        colour = mix(colour, vec3(0.2, 0.17, 0.13), smoothstep(0.66, 0.76, fine.b) * 0.5 * grainFade);
        shine = 0.6;
        mirror = 0.05;
        polish = 40.0;
      } else if (vKind < 71.5) {
        // The floor of the gatehouse: blue green tiles, and stepped cream lines that cross.
        vec2 cell = floor(vPlace.xz / 0.12);
        vec2 cellPixel = max(fwidth(vPlace.xz), vec2(0.00001)) / 0.12;
        vec2 lines = mod(vec2(cell.x + cell.y, cell.x - cell.y), 16.0);
        float cream = max(step(lines.x, 1.5), step(lines.y, 1.5));
        vec2 slab = vPlace.xz / 0.96;
        vec3 base = mix(vec3(0.07, 0.125, 0.13), vec3(0.15, 0.21, 0.2), chance(floor(slab) + 3.0));
        float close = clamp(1.7 - max(cellPixel.x, cellPixel.y) * 1.2, 0.0, 1.0);
        colour = mix(mix(base, vec3(0.42, 0.37, 0.27), 0.22), mix(base, vec3(0.42, 0.37, 0.27), cream), close);
        colour *= 1.0 - 0.55 * max(lineAt(slab.x, 0.016, cellPixel.x * 0.125), lineAt(slab.y, 0.016, cellPixel.y * 0.125));
        colour *= 0.72 + 0.42 * wear;
        shine = 0.5;
        mirror = 0.07;
        polish = 34.0;
      } else if (vKind < 72.5) {
        // Little square tiles in diamonds inside diamonds: black, cream and red.
        vec2 tile = vSheet / 0.08;
        vec2 cell = floor(tile);
        vec2 inBlock = abs(mod(cell, 14.0) - 7.0);
        float near = inBlock.x + inBlock.y;
        float other = 14.0 - near;
        float ring = min(near, other);
        vec3 pattern = vec3(0.022, 0.017, 0.016);
        pattern = mix(pattern, colour, step(3.5, ring) * step(ring, 5.5));
        pattern = mix(pattern, vec3(0.6, 0.06, 0.03), step(ring, 2.5) * step(near, other));
        pattern = mix(pattern, colour, step(ring, 2.5) * step(other, near - 0.5));
        vec2 tilePixel = pixel / 0.08;
        float close = clamp(1.8 - max(tilePixel.x, tilePixel.y) * 1.2, 0.0, 1.0);
        colour = mix(vec3(0.27, 0.16, 0.11), pattern, close);
        colour *= mix(1.0, (0.7 + 0.5 * chance(cell)) * (1.0 - 0.6 * max(lineAt(tile.x, 0.12, tilePixel.x), lineAt(tile.y, 0.12, tilePixel.y))), close);
        colour *= 0.72 + 0.4 * wear;
        shine = 0.5;
        mirror = 0.05;
      } else if (vKind < 73.5) {
        // Dark flagstones laid slantwise, half of them cut into triangles.
        vec2 stone = vec2(vPlace.x + vPlace.z, vPlace.x - vPlace.z) / 1.5;
        vec2 stonePixel = max(fwidth(stone), vec2(0.00001));
        float cut = (stone.x + stone.y) * 1.0;
        float seams = max(max(lineAt(stone.x, 0.034, stonePixel.x), lineAt(stone.y, 0.034, stonePixel.y)), lineAt(cut, 0.036, max(stonePixel.x, stonePixel.y)));
        colour *= 0.7 + 0.5 * chance(floor(stone) + 9.0 * step(0.5, fract(cut * 0.5)));
        colour *= 0.7 + 0.5 * wear;
        colour *= 0.9 + 0.2 * fine.a * grainFade;
        colour = mix(colour, colour * 2.0 + 0.012, seams * 0.5);
        facing = normalize(facing + (fine.rgb - 0.5) * 0.1 * grainFade);
        shine = 0.6;
        mirror = 0.09;
        polish = 26.0;
      } else if (vKind < 74.5) {
        // The great orange sail: darker zigzags that come and go.
        float zig = abs(fract(vSheet.x / 1.5) - 0.5) * 1.3 + vSheet.y * 0.9;
        float band = fract(zig / 1.25);
        float edge = fwidth(zig) / 1.25;
        float dark = smoothstep(0.0, edge, band - 0.12) * smoothstep(0.0, edge, 0.52 - band);
        dark *= smoothstep(0.36, 0.44, texture2D(uWear, vSheet / 9.0 + 0.2).r);
        colour = mix(colour, colour * vec3(0.62, 0.4, 0.42), dark);
        colour *= 0.86 + 0.24 * broad.g;
        colour *= 1.0 - 0.12 * lineAt(vSheet.x / 2.3, 0.02, pixel.x / 2.3);
        shine = 0.06;
        through = 0.72;
      } else if (vKind < 75.5) {
        // Printed cloth: big flowers in dark red, rings of dots, and a border.
        vec2 place = vSheet / 0.86;
        place.x += 0.5 * mod(floor(place.y), 2.0);
        vec2 inside = fract(place) - 0.5;
        float far = length(inside);
        float turn = atan(inside.y, inside.x + 0.00001);
        float key = chance(floor(place) + 4.0);
        float soft = max(pixel.x, pixel.y) / 0.86;
        float petals = 0.27 + 0.1 * cos(turn * (5.0 + floor(key * 4.0)));
        float print = smoothstep(soft, -soft, far - petals) * smoothstep(-soft, soft, abs(far - 0.2) - 0.022);
        print *= smoothstep(-soft, soft, far - 0.08);
        print = max(print, smoothstep(soft, -soft, abs(far - 0.43) - 0.022) * step(0.0, sin(turn * 11.0)));
        float curl = abs(fract(vSheet.y / 0.86 + 0.16 * sin(vSheet.x * 6.0)) - 0.5);
        print = max(print, smoothstep(0.03 + soft, 0.03 - soft, curl) * step(0.38, far));
        colour = mix(colour, colour * vec3(0.34, 0.1, 0.12), print * clamp(1.3 - soft * 5.0, 0.35, 1.0) * 0.9);
        colour *= 0.82 + 0.3 * broad.g;
        shine = 0.05;
        through = 1.0;
      } else if (vKind < 76.5) {
        // Worn ground without stones: the brown road, and the grey blue ways beside it.
        vec2 at = vPlace.xz;
        vec2 at2 = max(fwidth(at), vec2(0.00001));
        vec4 patches = texture2D(uWear, at / 15.0 + 0.4);
        colour *= 0.76 + 0.44 * patches.r;
        colour *= 0.88 + 0.24 * fine.a * grainFade;
        colour = mix(colour, colour * 0.55, smoothstep(0.54, 0.6, patches.b * 0.7 + fine.b * 0.32) * 0.5);
        colour *= 1.0 - 0.5 * lineAt(at.x / 5.8, 0.006, at2.x / 5.8);
        colour *= 1.0 + 0.2 * smoothstep(0.64, 0.74, texture2D(uWear, vec2(at.x / 8.0, at.y / 1.1)).g) * grainFade;
        facing = normalize(facing + (fine.rgb - 0.5) * 0.08 * grainFade);
        shine = 0.35;
        mirror = 0.05;
      } else if (vKind < 77.5) {
        // A band of carved clay: ribbons that cross in a chain between two raised rims.
        float along = vSheet.x / 0.36;
        float across = clamp(vSheet.y / 0.44, 0.0, 1.0) - 0.5;
        float soft = max(pixel.x / 0.36, pixel.y / 0.44);
        float one = abs(across - 0.3 * sin(along * 3.1416));
        float two = abs(across + 0.3 * sin(along * 3.1416));
        float three = abs(across - 0.3 * cos(along * 3.1416));
        float raised = smoothstep(0.075 + soft, 0.04 - soft, min(min(one, two), three));
        raised = max(raised, smoothstep(0.06 + soft, 0.03, 0.5 - abs(across)));
        float close = clamp(1.5 - soft * 6.0, 0.0, 1.0);
        colour *= mix(0.72, 0.36 + 0.78 * raised, close);
        colour *= 0.76 + 0.4 * wear;
        facing = normalize(facing + (fine.rgb - 0.5) * 0.24 * grainFade);
        shine = 0.12;
      } else if (vKind < 78.5) {
        // A clipped hedge: leaf on leaf, dark between them, here and there a white flower.
        vec2 flat2 = vec2(vPlace.x + vPlace.z * 0.83, vPlace.y + (vPlace.z - vPlace.x) * 0.45);
        vec2 leaf = leavesAt(flat2, 0.13);
        vec2 under = leavesAt(flat2.yx + 5.3, 0.17);
        float blur = clamp(max(fwidth(flat2.x), fwidth(flat2.y)) / 0.13 * 0.8 - 0.2, 0.0, 1.0);
        float isUpper = step(0.22, leaf.x);
        float tone = mix(0.12 + 0.3 * under.y * step(0.2, under.x), 0.44 + 0.76 * leaf.y, isUpper);
        colour *= mix(tone, 0.52, blur) * (0.7 + 0.5 * wear);
        vec2 bloom = flat2 / 0.42;
        vec2 spot = fract(bloom) - 0.5 - (vec2(chance(floor(bloom)), chance(floor(bloom) + 5.0)) - 0.5) * 0.6;
        float flower = step(0.82, chance(floor(bloom) + 11.0)) * smoothstep(0.12, 0.09, length(spot) - 0.02 * cos(atan(spot.y, spot.x + 0.00001) * 5.0));
        colour = mix(colour, vec3(0.5, 0.52, 0.42), flower * (1.0 - blur) * vPaint.a);
        facing = normalize(facing + (vec3(leaf.y, under.y, fract(leaf.y * 7.0)) - 0.5) * 1.1 * (1.0 - blur));
        shine = 0.12;
        through = 0.2;
      } else if (vKind < 79.5) {
        // Laths that cross each other slantwise, with holes between.
        vec2 lath = vec2(vSheet.x + vSheet.y, vSheet.x - vSheet.y) / 0.42;
        vec2 lathPixel = fwidth(lath);
        float wood = max(lineAt(lath.x, 0.3, lathPixel.x), lineAt(lath.y, 0.3, lathPixel.y));
        if (wood < 0.45) {
          discard;
        }
        colour *= 0.62 + 0.5 * step(0.5, lineAt(lath.x, 0.3, lathPixel.x)) + 0.2 * wear;
        shine = 0.2;
      } else if (vKind < 80.5) {
        // Smooth old plaster without any joints: soft stains, runs of rain, small chips.
        float runs = texture2D(uWear, vec2((vPlace.x + vPlace.z) / 2.7, vPlace.y / 24.0)).g;
        float chip = smoothstep(0.82, 0.86, texture2D(uWear, vSheet / 2.6 + 0.37).b + 0.16 * (fine.r - 0.5)) * smoothstep(0.5, 0.62, texture2D(uWear, vSheet / 11.0 + 0.1).r);
        colour *= 0.84 + 0.24 * wear;
        colour *= 1.0 - 0.36 * (1.0 - abs(facing.y)) * smoothstep(0.42, 0.8, runs);
        colour *= 0.94 + 0.12 * fine.a * grainFade;
        colour = mix(colour, colour * vec3(0.52, 0.45, 0.4), chip * 0.6);
        facing = normalize(facing + (fine.rgb - 0.5) * (0.06 + 0.4 * chip) * grainFade);
        shine = 0.1;
      } else if (vKind < 81.5) {
        // A frieze cut out of wood: rings and slanted bars between two rails.
        vec2 place = vSheet / 0.5;
        vec2 inside = fract(place) - 0.5;
        float soft = max(pixel.x, pixel.y) / 0.5;
        float cut = min(abs(length(inside) - 0.3) - 0.05, min(abs(inside.x + inside.y), abs(inside.x - inside.y)) * 0.7071 - 0.05);
        cut = min(cut, 0.5 - max(abs(inside.x), abs(inside.y)) - 0.03);
        if (cut > soft * 0.12) {
          discard;
        }
        colour *= 0.7 + 0.4 * wear;
        shine = 0.2;
      } else {
        // Flowers in a bed: round heads of every shade on dark leaves.
        vec2 bloom = vSheet / 0.17;
        vec2 key = floor(bloom);
        vec2 spot = fract(bloom) - 0.5 - (vec2(chance(key), chance(key + 5.0)) - 0.5) * 0.4;
        float petal = smoothstep(0.42, 0.3, length(spot) + 0.07 * cos(atan(spot.y, spot.x + 0.00001) * 5.0));
        if (petal < 0.4 || chance(key + 17.0) < 0.42) {
          discard;
        }
        colour *= 0.6 + 0.7 * chance(key + 3.0);
        colour = mix(colour, vec3(0.05, 0.02, 0.01), smoothstep(0.12, 0.06, length(spot)));
        through = 0.5;
        shine = 0.08;
      }
`;
