// Explore: how the things that only the Hangar in the Tower of Destiny 2 has are painted:
// its nets, gripping steel, two-coloured bars, landing plates and smooth painted plates.
// tower-two-shades.js puts this text into its one big material.

// What a face is made of, beside KINDS in tower-two-shades.js: a net of squares, steel
// with a grip, two-coloured bars, landing plates, smooth painted plates.
export const HANGAR_KINDS = {
  mesh: 65, tread: 66, barrier: 67, landing: 68, plates: 69,
};

// The part of the shader for all of these. It reads and changes the same names as the
// kinds round it: `colour`, `facing`, `shine`, `polish` and `mirror`.
export const HANGAR_LOOKS = `
      if (vKind > 68.5) {
        // Smooth painted plates of steel with sharp joints, worn edges and bolts.
        vec2 plate = vSheet / vec2(2.7, 3.4);
        vec2 platePixel = pixel / vec2(2.7, 3.4);
        vec2 inside = (0.5 - abs(fract(plate) - 0.5)) * vec2(2.7, 3.4);
        float edge = min(inside.x, inside.y);
        float soft = max(pixel.x, pixel.y);
        colour *= 0.93 + 0.12 * chance(floor(plate) + 8.0);
        colour *= 0.9 + 0.16 * wear;
        colour *= 1.0 + 0.3 * smoothstep(0.02, 0.05, edge) * smoothstep(0.1, 0.06, edge) * smoothstep(0.4, 0.66, fine.g) * grainFade;
        colour *= 1.0 - 0.7 * max(lineAt(plate.x, 0.012, platePixel.x), lineAt(plate.y, 0.0095, platePixel.y));
        float bolt = length(vec2(inside.x - 0.16, fract(vSheet.y / 0.85) * 0.85 - 0.42));
        colour *= 1.0 - 0.55 * smoothstep(0.034 + soft, 0.034 - soft, bolt) * clamp(1.4 - soft * 24.0, 0.0, 1.0);
        shine = 0.4;
        polish = 30.0;
        mirror = 0.05;
      } else if (vKind > 67.5) {
        // Smooth landing plates with thin joints and round eyes for ropes.
        vec2 plate = vSheet / 4.4;
        vec2 platePixel = pixel / 4.4;
        colour *= 0.9 + 0.16 * chance(floor(plate) + 6.0);
        colour *= 0.84 + 0.26 * wear;
        colour *= 1.0 - 0.5 * max(lineAt(plate.x, 0.006, platePixel.x), lineAt(plate.y, 0.006, platePixel.y));
        float eye = length((fract(plate) - 0.5) * 4.4 * vec2(1.0, 1.25));
        float soft = max(pixel.x, pixel.y);
        float ring = smoothstep(0.2 + soft, 0.2 - soft, eye);
        colour = mix(colour, vec3(0.012), ring * 0.85);
        colour = mix(colour, vec3(0.16), ring * smoothstep(0.1 + soft, 0.1 - soft, eye) * 0.6);
        shine = 0.6;
        mirror = 0.12;
        polish = 36.0;
      } else if (vKind > 66.5) {
        // Slanted bars of its own colour on white, worn at their edges.
        float bars = (vSheet.x + vSheet.y) / 0.62;
        float bar = smoothstep(0.25 - fwidth(bars), 0.25 + fwidth(bars), abs(fract(bars) - 0.5));
        colour = mix(vec3(0.42, 0.41, 0.4), colour, mix(bar, 0.5, clamp(fwidth(bars) - 0.4, 0.0, 1.0)));
        colour = mix(colour, vec3(0.12), smoothstep(0.62, 0.74, fine.b) * 0.6 * grainFade);
        colour *= 0.76 + 0.34 * wear;
        shine = 0.35;
      } else if (vKind > 65.5) {
        // Steel plates with raised ticks, each square to the ones beside it.
        vec2 place = vSheet / 0.17;
        vec2 inside = fract(place) - 0.5;
        float turn = mod(floor(place.x) + floor(place.y), 2.0) * 2.0 - 1.0;
        vec2 tick = vec2(inside.x + inside.y * turn, inside.y - inside.x * turn);
        float close = clamp(1.5 - max(pixel.x, pixel.y) / 0.17 * 1.3, 0.0, 1.0);
        float raised = smoothstep(0.2, 0.1, abs(tick.x)) * smoothstep(0.62, 0.45, abs(tick.y));
        colour *= mix(1.0, 0.72 + 0.95 * raised, close);
        vec2 plate = vSheet / 2.6;
        vec2 platePixel = pixel / 2.6;
        colour *= 0.84 + 0.24 * chance(floor(plate) + 1.0);
        colour *= 0.8 + 0.32 * wear;
        colour *= 1.0 - 0.6 * max(lineAt(plate.x, 0.012, platePixel.x), lineAt(plate.y, 0.012, platePixel.y));
        colour = mix(colour, colour * vec3(1.5, 0.85, 0.5), smoothstep(0.56, 0.78, broad.b) * 0.4);
        facing = normalize(facing + vec3(tick.x, 0.0, tick.y) * 0.3 * raised * close);
        shine = 0.7;
        mirror = 0.07;
        polish = 28.0;
      } else if (vKind > 64.5) {
        // A net of squares: its sheet counts them. Far off it shows fewer ropes, so that
        // each stays a clean line.
        vec2 coarse = exp2(max(ceil(log2(max(pixel * 5.0, 1.0))), 0.0));
        vec2 rope = vSheet / coarse;
        vec2 ropePixel = pixel / coarse;
        float wire = max(lineAt(rope.x, 0.11, ropePixel.x), lineAt(rope.y, 0.11, ropePixel.y));
        if (wire < 0.42) {
          discard;
        }
      }`;
