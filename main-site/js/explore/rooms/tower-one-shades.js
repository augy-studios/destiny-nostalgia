// Explore: how the Tower of the first Destiny is painted. Only the shader texts and
// materials; the meshes are made in tower-one.js.
//
// One material paints everything that is built. What a face is made of comes from
// its kind (KINDS) and its place on the sheet in metres. Nothing here moves, so the
// shadows of the sun are drawn once, while the place loads.
import { PIT, SUN_WAY, TRAVELER, unit } from "./tower-one-plan.js";

// What a face is made of.
export const KINDS = {
  stone: 0, steel: 1, paving: 2, lawn: 3, glass: 4, lamp: 5, cloth: 6, mark: 7, leaf: 8, mosaic: 9, wood: 10, quilt: 11, panel: 12, net: 13, books: 14, brass: 15,
  lattice: 16, rug: 17, bark: 18, water: 19, deck: 20, frond: 21, pane: 22,
};

// Between which distances from the middle of the Tower the flat land and the mountains
// melt into the sky.
const LAND_FADE = [6600, 8900];
const PEAK_FADE = [7800, 10150];

// A number as GLSL wants it, always with a point.
export function real(value) {
  return value.toFixed(6);
}

function vector(way) {
  return `vec3(${way.map(real).join(", ")})`;
}

// The painted sky, all round.
const SKY = `
  uniform sampler2D uSky;
  // The picture holds the root of the light, so that a byte is fine enough.
  vec2 skyPlace(vec3 way) {
    return vec2(atan(way.x, -way.z) / 6.2831853 + 0.5, asin(clamp(way.y, -1.0, 1.0)) / 3.1415927 + 0.5);
  }
  // From far outside the air is golden, as in the first pictures of the Tower: 0 close
  // to it, 1 far away.
  float farOutside() {
    return smoothstep(130.0, 270.0, length(cameraPosition.xz - vec2(10.0, -30.0)));
  }
  vec3 skyLight(vec3 way, float blur) {
    vec3 root = textureLod(uSky, skyPlace(way), blur).rgb;
    vec3 light = root * root * 2.4;
    float grey = dot(light, vec3(0.3, 0.5, 0.2));
    vec3 gold = mix(vec3(0.3, 0.27, 0.29), vec3(1.0, 0.72, 0.4), smoothstep(0.42, 1.15, grey)) * (0.4 + grey * 0.5) + vec3(0.8, 0.46, 0.13) * exp(-abs(way.y - 0.05) * 9.0);
    gold *= mix(vec3(0.72, 0.76, 0.95), vec3(1.1, 1.0, 0.8), smoothstep(0.55, 0.0, way.y));
    return mix(light, gold, farOutside() * 0.92);
  }
  // From in the Hangar there is only violet mist to see outside: 1 in it, 0 elsewhere.
  float fromHangar() {
    vec3 inside = smoothstep(vec3(58.0, -13.0, -99.0), vec3(62.0, -11.0, -96.0), cameraPosition) * smoothstep(vec3(132.0, 14.0, -1.0), vec3(116.0, 12.0, -4.0), cameraPosition);
    return inside.x * inside.y * inside.z;
  }
  // The colour of the air far away, warm towards the sun.
  vec3 airLight(vec3 way) {
    float sun = max(dot(normalize(vec3(way.x, 0.0, way.z) + vec3(0.00001)), ${vector(unit([SUN_WAY[0], 0, SUN_WAY[2]]))}), 0.0);
    vec3 light = mix(vec3(0.28, 0.31, 0.39), vec3(0.58, 0.42, 0.36), sun * sun * 0.75);
    light = mix(light, vec3(0.3, 0.44, 0.7), smoothstep(0.02, 0.5, way.y) * 0.6);
    return mix(light, mix(vec3(0.4, 0.35, 0.36), vec3(0.86, 0.56, 0.27), smoothstep(-0.16, 0.03, way.y)), farOutside() * 0.8);
  }
`;

const SOLID_VERTEX = `
  attribute vec4 facing;
  attribute vec4 paint;
  attribute vec2 sheet;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vSheet;
  varying vec4 vPaint;
  flat varying float vKind;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vFacing = mat3(modelMatrix) * facing.xyz / 127.0;
    vSheet = sheet;
    vPaint = paint;
    vKind = facing.w;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const SOLID_FRAGMENT = `
  uniform sampler2D uWear;
  uniform sampler2D uMarks;
  uniform sampler2D uShadow;
  uniform mat4 uShadowInto;
  uniform vec2 uShadowCell;
  uniform vec4 uLamps[LAMPS];
  uniform vec3 uLampTints[LAMPS];
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vSheet;
  varying vec4 vPaint;
  flat varying float vKind;
  const vec3 SUN = ${vector(unit(SUN_WAY))};
  ${SKY}

  float chance(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }
  // 1 on a line of this width at every whole number, as smooth as a pixel allows.
  float lineAt(float place, float width, float pixel) {
    float aside = abs(fract(place - 0.5) - 0.5);
    float soft = max(pixel, 0.0001);
    return clamp((width * 0.5 - aside) / soft + 0.5, 0.0, 1.0) * clamp(width / soft, 0.0, 1.0);
  }
  float depthAt(vec2 place) {
    vec4 packed = texture2D(uShadow, place);
    return dot(packed, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0));
  }
  // How much of the sun comes through, from a few looks at the picture of what the
  // sun sees.
  float shadowAt(vec3 place, vec3 facing) {
    // The picture is coarse for the great wall below, so that needs more room.
    vec4 seen = uShadowInto * vec4(place + facing * (0.14 + 1.6 * smoothstep(-8.0, -20.0, place.y)), 1.0);
    vec3 spot = seen.xyz * 0.5 + 0.5;
    if (spot.x < 0.0 || spot.y < 0.0 || spot.x > 1.0 || spot.y > 1.0 || spot.z > 1.0) {
      return 1.0;
    }
    vec2 grain = spot.xy / uShadowCell - 0.5;
    vec2 cell = floor(grain);
    vec2 inside = grain - cell;
    float sum = 0.0;
    for (int index = 0; index < SHADOW_LOOKS * SHADOW_LOOKS; index++) {
      vec2 at = vec2(float(index % SHADOW_LOOKS), float(index / SHADOW_LOOKS)) - float(SHADOW_LOOKS / 2 - 1);
      vec2 weight = clamp(vec2(float(SHADOW_LOOKS / 2)) - abs(at - inside), 0.0, 1.0);
      sum += step(spot.z - 0.0009, depthAt((cell + at + 0.5) * uShadowCell)) * weight.x * weight.y;
    }
    float whole = float(SHADOW_LOOKS - 1);
    return clamp(sum / (whole * whole), 0.0, 1.0);
  }
  void main() {
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    vec3 way = toEye / max(far, 0.001);
    vec3 facing = normalize(vFacing + vec3(0.000001));
    // Everything can be seen from both sides: the side one looks at counts.
    vec3 flatFacing = cross(dFdx(vPlace), dFdy(vPlace));
    flatFacing *= sign(dot(flatFacing, way) + 0.0000001);
    if (dot(facing, flatFacing) < 0.0) {
      facing = -facing;
    }
    vec3 colour = vPaint.rgb * vPaint.rgb;
    float open = vPaint.a;
    vec2 pixel = max(fwidth(vSheet), vec2(0.00001));
    float grainFade = clamp(1.6 - max(pixel.x, pixel.y) * 5.0, 0.0, 1.0);
    float shine = 0.2;
    float polish = 20.0;
    float mirror = 0.0;
    float through = 0.0;

    if (vKind > 4.5 && vKind < 5.5) {
      // A lamp: its colour is how it shines, its openness how strongly.
      gl_FragColor = vec4(colour * open * open * 8.0 + open * open * 1.3 * colour.g, 1.0);
      return;
    }
    vec4 broad = texture2D(uWear, vSheet / 13.0 + vPlace.zy * 0.011);
    vec4 fine = texture2D(uWear, vSheet.yx / 2.9 + 0.31);
    float wear = broad.r;
    if (vKind > 21.5) {
      // Tall panes of old pale glass: cloudy, scratched, some mended in another shade.
      vec2 plate = vSheet / vec2(3.8, 5.6);
      float seams = max(lineAt(plate.y, 0.008, pixel.y / 5.6), lineAt(plate.x, 0.006, pixel.x / 3.8));
      float cloudy = texture2D(uWear, vPlace.zy * vec2(0.09, 0.05) + vPlace.x * 0.01).r;
      float scratched = texture2D(uWear, vec2(vPlace.z * 0.21 + vPlace.y * 0.13, vPlace.y * 0.05)).g;
      colour *= 0.5 + 0.8 * smoothstep(0.25, 0.75, cloudy);
      colour = mix(colour, colour * 1.5 + 0.02, smoothstep(0.56, 0.74, scratched) * 0.6);
      colour *= mix(vec3(1.0), vec3(0.62, 0.78, 0.86), step(0.84, chance(floor(plate) + 3.0)));
      colour *= 1.0 - 0.36 * smoothstep(7.0, 0.0, vPlace.y) * wear;
      colour *= 1.0 - 0.6 * seams;
      shine = 0.5;
      polish = 50.0;
      mirror = 0.2;
    } else if (vKind < 0.5) {
      // Cast stone: broad panels, faint lines of the boards, rain streaks, stains.
      vec2 slab = vSheet / vec2(3.1, 4.6);
      vec2 slabPixel = pixel / vec2(3.1, 4.6);
      float seams = max(lineAt(slab.x, 0.008, slabPixel.x), lineAt(slab.y, 0.0055, slabPixel.y));
      colour *= 0.93 + 0.11 * chance(floor(slab) + 5.0);
      colour *= 0.82 + wear * 0.27;
      // Rain runs down upright faces only.
      colour *= 1.0 - 0.42 * open * (1.0 - abs(facing.y)) * smoothstep(0.4, 0.8, texture2D(uWear, vec2(vPlace.y / 70.0, (vPlace.x + vPlace.z) / 13.0)).g);
      colour *= 1.0 - 0.2 * smoothstep(0.54, 0.78, fine.b) * grainFade;
      colour *= 0.88 + 0.24 * fine.a * grainFade;
      colour *= 1.0 - 0.55 * seams;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.07 * grainFade);
      shine = 0.1;
    } else if (vKind < 1.5) {
      colour *= 0.62 + wear * 0.66;
      colour = mix(colour, colour * vec3(0.5, 0.36, 0.28), smoothstep(0.62, 0.8, fine.b) * 0.28 * grainFade);
      colour = mix(colour, colour * 1.6 + 0.01, smoothstep(0.66, 0.82, fine.g) * 0.4 * grainFade);
      shine = 0.6;
      polish = 34.0;
      mirror = 0.1;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.09 * grainFade);
    } else if (vKind < 2.5) {
      // Big slabs in rows, each a little its own shade, damp in places.
      vec2 slab = vSheet / vec2(1.5, 1.0);
      float row = floor(slab.x);
      float size = 1.5 + 2.2 * chance(vec2(row, 4.0));
      slab.y = slab.y / size + 7.0 * chance(vec2(row, 8.0));
      vec2 slabPixel = pixel / vec2(1.5, size);
      vec2 cell = floor(slab);
      // Some slabs are cut in two across the row.
      float cut = step(0.62, chance(cell + 17.0)) * lineAt(slab.x + 0.42 + 0.2 * chance(cell + 29.0), 0.016, slabPixel.x);
      float seams = max(max(lineAt(slab.x, 0.02, slabPixel.x), lineAt(slab.y, 0.03 / size, slabPixel.y)), cut * 0.8);
      colour *= 0.7 + 0.46 * chance(cell + 9.0);
      colour *= mix(vec3(0.94, 0.98, 1.07), vec3(1.09, 0.98, 0.91), chance(cell + 3.0));
      colour *= 0.66 + wear * 0.5;
      // Old stains, scuffs, and a crack here and there.
      colour *= 1.0 - 0.34 * smoothstep(0.5, 0.78, fine.b) * grainFade;
      colour *= 0.84 + 0.32 * fine.a * grainFade;
      colour *= 1.0 - 0.5 * smoothstep(0.014, 0.0, abs(broad.g - 0.5)) * step(0.7, chance(cell + 41.0)) * grainFade;
      colour *= 1.0 - 0.74 * seams;
      colour *= 1.0 - 0.3 * smoothstep(0.12, 0.0, min(abs(fract(slab.x - 0.5) - 0.5), size * 0.67 * abs(fract(slab.y - 0.5) - 0.5))) * wear * grainFade;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.06 * grainFade);
      float damp = smoothstep(0.6, 0.85, texture2D(uWear, vPlace.xz / 31.0).r);
      colour *= 1.0 - 0.16 * damp;
      shine = 0.3 + damp * 0.4;
      mirror = 0.06 + damp * 0.16;
      polish = 26.0;
    } else if (vKind < 3.5) {
      // Grass, darker between the blades, dry in patches.
      vec4 blades = texture2D(uWear, vPlace.xz / 1.1);
      vec4 blades2 = texture2D(uWear, vPlace.zx / 0.37);
      float close = clamp(1.4 - fwidth(vPlace.x) * 9.0 - fwidth(vPlace.z) * 9.0, 0.0, 1.0);
      colour = mix(colour, vec3(0.1, 0.085, 0.03), smoothstep(0.45, 0.85, texture2D(uWear, vPlace.xz / 17.0).r) * 0.6);
      colour *= 0.6 + 0.4 * blades.b + 0.45 * texture2D(uWear, vPlace.zx / 4.7).b;
      colour *= mix(1.0, 0.45 + 1.1 * blades2.a, close);
      facing = normalize(facing + vec3(blades2.r - 0.5, 0.0, blades2.b - 0.5) * 0.9 * close);
      shine = 0.05;
    } else if (vKind < 4.5) {
      // Dark panes in steel frames.
      float frame = max(lineAt(vSheet.x / 1.5, 0.05, pixel.x / 1.5), lineAt(vSheet.y / 2.6, 0.03, pixel.y / 2.6));
      colour *= 0.75 + 0.4 * chance(floor(vSheet / vec2(1.5, 2.6)));
      colour = mix(colour, vec3(0.03, 0.033, 0.04), frame);
      mirror = 0.55 * (1.0 - frame);
      shine = 1.0 - frame * 0.6;
      polish = 90.0;
    } else if (vKind < 6.5) {
      // Cloth hanging in soft folds.
      float fold = sin(vSheet.x * 5.2 + broad.r * 2.6) * 0.5 + 0.5;
      colour *= 0.8 + 0.26 * fold;
      colour *= 0.82 + 0.3 * broad.g;
      colour *= 1.0 - 0.14 * lineAt(vSheet.y * 40.0, 0.5, pixel.y * 40.0);
      shine = 0.08;
      through = 0.22;
    } else if (vKind < 7.5) {
      // A painted sign: the picture covers the paint where it is solid.
      vec4 sign = texture2D(uMarks, vSheet);
      vec4 worn = texture2D(uWear, vPlace.xy / 2.3 + vPlace.zz * 0.3);
      colour = mix(colour, sign.rgb * sign.rgb, sign.a * (1.0 - 0.35 * smoothstep(0.55, 0.8, worn.b)));
      colour *= 0.78 + 0.36 * worn.r;
      grainFade = 0.0;
      through = 0.22;
    } else if (vKind < 8.5) {
      // Leaves: many small pointed ones on each card.
      vec2 place = vSheet / 0.125;
      vec2 cell = floor(place);
      float alpha = 0.0;
      float tone = 0.0;
      for (int index = 0; index < 4; index++) {
        vec2 key = cell + vec2(float(index & 1), float(index >> 1)) - 0.5 + step(vec2(0.5), fract(place)) * 1.0 - 0.5;
        key = floor(key + 0.5);
        float turn = chance(key) * 6.2831853;
        vec2 inside = place - key - 0.5 - (vec2(chance(key + 7.0), chance(key + 13.0)) - 0.5) * 0.7;
        inside = vec2(inside.x * cos(turn) + inside.y * sin(turn), inside.y * cos(turn) - inside.x * sin(turn));
        float edge = 1.0 - (abs(inside.y) * 2.6 + inside.x * inside.x * 1.7);
        if (edge * step(0.2, chance(key + 23.0)) > alpha) {
          alpha = edge;
          tone = chance(key + 41.0);
        }
      }
      float blur = clamp(max(pixel.x, pixel.y) / 0.125 * 0.9 - 0.25, 0.0, 1.0);
      if (mix(alpha, chance(floor(vSheet / max(pixel, vec2(0.03)))) * 0.75, blur) < 0.24) {
        discard;
      }
      colour *= 0.6 + 0.8 * mix(tone, 0.5, blur);
      shine = 0.12;
      through = 0.5;
    } else if (vKind < 9.5) {
      // Small tiles: dark stars on ochre.
      vec2 tile = vSheet / 0.86;
      vec2 inside = abs(fract(tile) - 0.5);
      float star = smoothstep(0.02, -0.02, min(max(inside.x, inside.y) - 0.3, inside.x + inside.y - 0.42));
      // No two are dyed alike, and some have lost their colour.
      star *= 0.25 + 0.75 * chance(floor(tile) + 21.0);
      float corner = smoothstep(0.02, -0.02, length(0.5 - inside) - 0.17);
      float fade = clamp(1.5 - max(pixel.x, pixel.y) * 7.0, 0.0, 1.0);
      vec3 pattern = mix(vec3(0.24, 0.165, 0.08), vec3(0.075, 0.06, 0.065), star);
      pattern = mix(pattern, vec3(0.13, 0.07, 0.045), corner);
      // Worn away where people walk.
      float walked = smoothstep(0.26, 0.62, texture2D(uWear, vSheet.yx / 5.3).r * 0.6 + fine.b * 0.5);
      colour = mix(mix(vec3(0.17, 0.12, 0.07), pattern, fade), vec3(0.15, 0.115, 0.08), walked * 0.86);
      colour *= 1.0 - 0.6 * max(lineAt(tile.x, 0.04, pixel.x / 0.86), lineAt(tile.y, 0.04, pixel.y / 0.86));
      colour *= 0.45 + 0.8 * wear;
      colour = mix(colour, vec3(0.05, 0.04, 0.035), smoothstep(0.58, 0.8, fine.b) * 0.5 * grainFade);
      colour *= 0.62;
      shine = 0.5;
      mirror = 0.05;
    } else if (vKind < 10.5) {
      float board = vSheet.y / 0.24;
      colour *= 0.72 + 0.5 * chance(vec2(floor(board), floor(vSheet.x / 2.4 + 0.37 * floor(board))));
      colour *= 1.0 - 0.6 * lineAt(board, 0.06, pixel.y / 0.24);
      colour *= 0.6 + 0.8 * texture2D(uWear, vec2(vSheet.y / 1.3, vSheet.x / 9.0)).g;
      shine = 0.22;
    } else if (vKind < 11.5) {
      // Padded walls, drawn in by a button at every corner.
      vec2 pad = vec2(vSheet.x + vSheet.y * 0.8, vSheet.x - vSheet.y * 0.8) / 1.15;
      vec2 inside = fract(pad) - 0.5;
      float edge = max(abs(inside.x), abs(inside.y)) * 2.0;
      colour *= (0.66 + 0.5 * wear) * (1.0 - 0.62 * smoothstep(0.72, 1.0, edge) * grainFade);
      facing = normalize(facing + (vec3(inside.x + inside.y, inside.x - inside.y, inside.x) * 0.9 * edge + (fine.rgb - 0.5) * 0.3) * grainFade * 0.6);
      shine = 0.35;
    } else if (vKind < 12.5) {
      // Old green panels between ribs.
      vec2 plate = vSheet / vec2(1.1, 2.3);
      float seams = max(lineAt(plate.x, 0.03, pixel.x / 1.1), lineAt(plate.y, 0.014, pixel.y / 2.3));
      colour *= 0.6 + 0.6 * chance(floor(plate) + 2.0);
      colour *= 0.5 + 0.9 * texture2D(uWear, vec2(vSheet.y / 8.0, vSheet.x / 3.0)).g;
      colour = mix(colour, vec3(0.13, 0.17, 0.14), smoothstep(0.5, 0.8, broad.r) * 0.5);
      colour *= 1.0 - 0.7 * seams;
      shine = 0.4;
      mirror = 0.12;
    } else if (vKind < 13.5) {
      vec2 net = vec2(vSheet.x + vSheet.y, vSheet.x - vSheet.y) / 0.17;
      vec2 netPixel = fwidth(net);
      float wire = max(lineAt(net.x, 0.2, netPixel.x), lineAt(net.y, 0.2, netPixel.y));
      float blur = clamp(max(netPixel.x, netPixel.y) * 1.2 - 0.3, 0.0, 1.0);
      if (mix(wire, chance(floor(gl_FragCoord.xy)) * 0.8, blur) < 0.5) {
        discard;
      }
    } else if (vKind < 14.5) {
      // Rows of books of all heights on dark shelves.
      vec2 shelf = vec2(vSheet.x / 0.075, vSheet.y / 0.42);
      float row = floor(shelf.y);
      float key = chance(vec2(floor(shelf.x), row));
      float tall = 0.6 + 0.3 * key;
      float inside = step(fract(shelf.y), tall) * step(0.07, key);
      vec3 spine = mix(vec3(0.24, 0.07, 0.035), vec3(0.2, 0.16, 0.09), chance(vec2(floor(shelf.x), row + 40.0)));
      spine = mix(spine, vec3(0.05, 0.07, 0.09), step(0.78, chance(vec2(floor(shelf.x), row + 80.0))));
      spine *= 1.0 - 0.6 * lineAt(shelf.x, 0.16, pixel.x / 0.075);
      spine *= 1.0 + 0.9 * lineAt(shelf.y + 0.45, 0.05, pixel.y / 0.42);
      colour = mix(vec3(0.008), spine, inside * clamp(1.5 - pixel.x * 9.0, 0.5, 1.0));
      colour = mix(colour, vec3(0.06, 0.03, 0.016), max(lineAt(shelf.y, 0.11, pixel.y / 0.42), lineAt(vSheet.x / 1.6, 0.04, pixel.x / 1.6)));
    } else if (vKind < 15.5) {
      // Old gilt metal with rows of raised ornament.
      float band = fract(vSheet.y / 0.34);
      vec2 knob = abs(fract(vSheet / 0.17) - 0.5);
      float raised = smoothstep(0.42, 0.2, length(knob)) * step(0.22, band) * step(band, 0.78);
      colour *= 0.5 + 0.7 * wear + raised * 0.55 * grainFade;
      colour *= 1.0 - 0.6 * lineAt(vSheet.y / 0.34, 0.09, pixel.y / 0.34);
      colour *= 1.0 - 0.7 * lineAt(vSheet.x / 1.9, 0.02, pixel.x / 1.9);
      facing = normalize(facing + (fine.rgb - 0.5) * 0.24 * grainFade);
      shine = 1.6;
      polish = 26.0;
      mirror = 0.16;
    } else if (vKind < 16.5) {
      // Bars that meet in stars, thick ones and thin ones, with the open sky behind.
      vec2 spot = vSheet;
      vec3 lines = vec3(spot.x, spot.x * 0.5 + spot.y * 0.866, spot.x * 0.5 - spot.y * 0.866) / 2.3;
      vec3 linePixel = max(fwidth(lines), vec3(0.00001));
      float bars = max(lineAt(lines.x, 0.056, linePixel.x), max(lineAt(lines.y, 0.056, linePixel.y), lineAt(lines.z, 0.056, linePixel.z)));
      float core = max(lineAt(lines.x, 0.018, linePixel.x), max(lineAt(lines.y, 0.018, linePixel.y), lineAt(lines.z, 0.018, linePixel.z)));
      // A second, wider net runs across it from star to star.
      vec3 wide = vec3(spot.y, spot.y * 0.5 + spot.x * 0.866, spot.y * 0.5 - spot.x * 0.866) / 3.984;
      vec3 widePixel = max(fwidth(wide), vec3(0.00001));
      bars = max(bars, max(lineAt(wide.x, 0.017, widePixel.x), max(lineAt(wide.y, 0.017, widePixel.y), lineAt(wide.z, 0.017, widePixel.z))));
      if (bars < 0.4) {
        discard;
      }
      colour *= 0.7 + 0.9 * core;
      shine = 0.7;
    } else if (vKind < 17.5) {
      // A woven rug with borders.
      vec2 weave = vSheet / 0.62;
      vec2 inside = abs(fract(weave) - 0.5);
      float shape = smoothstep(0.04, -0.04, abs(inside.x + inside.y - 0.34) - 0.05) + smoothstep(0.03, -0.03, inside.x + inside.y - 0.12);
      colour = mix(colour, colour * vec3(2.2, 2.6, 2.4) + 0.012, shape * 0.42 * clamp(1.4 - pixel.x * 5.0, 0.0, 1.0));
      colour *= 0.62 + 0.62 * wear;
      shine = 0.03;
    } else if (vKind < 18.5) {
      vec4 bark = texture2D(uWear, vec2(vSheet.y / 7.0, vSheet.x / 2.3));
      colour *= 0.35 + 1.25 * bark.g;
      facing = normalize(facing + (bark.rgb - 0.5) * 0.8 * grainFade);
      shine = 0.14;
    } else if (vKind < 19.5) {
      facing = normalize(facing + vec3(sin(vPlace.x * 3.1 + uSeconds * 0.8), 0.0, cos(vPlace.z * 2.7 + uSeconds * 0.7)) * 0.02);
      mirror = 0.6;
      shine = 1.0;
      polish = 120.0;
    } else if (vKind > 20.5) {
      // A frond of a fern: slanted leaflets on both sides of a rib. The sheet is -1 to 1
      // across, and counts leaflets along it.
      float aside = abs(vSheet.x);
      float along = vSheet.y * 1.6 - aside * 0.75;
      float leaflet = 1.0 - abs(fract(along) - 0.5) * 2.0;
      float blur = clamp(fwidth(vSheet.y) * 1.6 - 0.35, 0.0, 1.0);
      float solid = max(leaflet - aside * 0.62, 0.34 * step(aside, 0.09));
      if (mix(solid, 0.42 - aside * 0.3, blur) < 0.2) {
        discard;
      }
      colour *= 0.55 + 0.75 * mix(leaflet, 0.5, blur) * (1.1 - aside * 0.4);
      colour *= 0.8 + 0.4 * wear;
      shine = 0.14;
      through = 0.5;
    } else {
      // Steel floor plates with a fine grip, and dark joints.
      vec2 plate = vSheet / vec2(2.4, 2.4);
      vec2 platePixel = pixel / 2.4;
      colour *= 0.76 + 0.34 * chance(floor(plate) + 1.0);
      colour *= 0.78 + 0.36 * wear;
      colour *= 1.0 - 0.6 * max(lineAt(plate.x, 0.014, platePixel.x), lineAt(plate.y, 0.014, platePixel.y));
      colour = mix(colour, vec3(0.012), smoothstep(0.62, 0.8, fine.b) * 0.24 * grainFade);
      colour = mix(colour, colour * 1.5, smoothstep(0.66, 0.8, fine.g) * 0.35 * grainFade);
      shine = 0.5;
      mirror = 0.09;
      polish = 30.0;
    }

    // The sky above, warm light off the stone below, and next to nothing indoors.
    vec3 light = mix(vec3(0.074, 0.072, 0.088), vec3(0.1, 0.168, 0.275), facing.y * 0.5 + 0.5);
    light += vec3(0.16, 0.09, 0.045) * max(dot(facing, vec3(SUN.x, 0.0, SUN.z)), 0.0);
    light = light * open * open + vec3(0.026, 0.022, 0.032) * (1.0 - open);
    vec3 gleam = vec3(0.0);
    const vec3 SUNLIGHT = vec3(2.3, 1.34, 0.76);
    float key = dot(facing, SUN);
    float soft = max(key, 0.0) + through * max(-key, 0.0) * 0.6;
    if (soft > 0.0) {
      float lit = shadowAt(vPlace, facing * sign(key + 0.0000001));
      // Hardly any of it gets through the mist into the Hangar.
      lit *= 1.0 - 0.9 * step(61.2, vPlace.x) * step(vPlace.y, 12.4) * step(vPlace.z, -3.4) * step(open, 0.3);
      light += SUNLIGHT * soft * lit;
      gleam += SUNLIGHT * pow(max(dot(facing, normalize(SUN + way)), 0.0), polish) * lit * shine * step(0.0, key);
    }
    for (int index = 0; index < LAMPS; index++) {
      vec3 toLamp = uLamps[index].xyz - vPlace;
      float distance2 = dot(toLamp, toLamp);
      float reach = uLamps[index].w;
      float edge = max(1.0 - distance2 / (reach * reach), 0.0);
      if (edge > 0.0) {
        vec3 lampWay = toLamp / sqrt(distance2 + 0.0001);
        float slant = max(dot(facing, lampWay) * 0.84 + 0.16, 0.0);
        float strength = edge * edge / (1.0 + distance2 * 0.07);
        light += uLampTints[index] * slant * strength;
        gleam += uLampTints[index] * pow(max(dot(facing, normalize(lampWay + way)), 0.0), polish) * strength * shine;
      }
    }
    vec3 result = colour * light + gleam * 0.12 * (0.4 + fine.g);
    if (mirror > 0.0) {
      vec3 bounce = reflect(-way, facing);
      float edge = 1.0 - max(dot(facing, way), 0.0);
      float amount = mirror * (0.12 + 0.88 * edge * edge * edge);
      result = mix(result, skyLight(bounce, 3.0) * (0.06 + 0.8 * open * open), amount);
      if (vKind > 18.5 && vKind < 19.5 && open < 0.2) {
        // The water in the Hangar's pit shows its walls with their posts and the bright
        // strips on the right, and above them the lamps under the roof.
        float ripple = texture2D(uWear, vPlace.xz / 7.0 + vec2(uSeconds * 0.004, 0.0)).r - 0.5;
        float broken = texture2D(uWear, vPlace.zx / 15.0 + 0.3).g;
        vec3 ray = normalize(vec3(bounce.x + ripple * 0.025, max(bounce.y, 0.03), bounce.z + ripple * 0.04));
        vec2 side = (mix(vec2(${real(PIT.left)}, ${real(PIT.back)}), vec2(${real(PIT.right)}, ${real(PIT.front)}), step(vec2(0.0), ray.xz)) - vPlace.xz) / (ray.xz + vec2(0.00001));
        float near = min(side.x, side.y);
        float level = vPlace.y + near * ray.y;
        float along = mix(vPlace.x + near * ray.x, vPlace.z + near * ray.z, step(side.x, side.y));
        vec3 wall = vec3(0.012, 0.013, 0.02) + vec3(0.03, 0.032, 0.05) * smoothstep(0.32, 0.4, abs(fract(along / 3.6) - 0.5));
        wall += vec3(1.2, 1.3, 1.6) * step(side.x, side.y) * step(0.0, ray.x) * smoothstep(0.5, 0.2, abs(level + 5.3)) * step(0.3, fract(along / 3.8));
        vec2 hit = vPlace.xz + ray.xz * (11.9 - vPlace.y) / ray.y;
        vec2 off = abs(fract(vec2((hit.x - 78.0) / 10.0, (hit.y - 0.4) / 9.4) + 0.5) - 0.5) * vec2(10.0, 9.4);
        float lamp = smoothstep(1.6, 0.5, off.x) * smoothstep(2.6, 0.9, off.y) * step(abs(hit.x - 88.0), 15.0) * step(abs(hit.y + 46.0), 42.0);
        vec3 roof = vec3(0.02, 0.02, 0.034) + vec3(1.5, 1.6, 2.2) * lamp + vec3(0.1, 0.08, 0.17) * smoothstep(112.0, 150.0, hit.x);
        result = result * 0.4 + mix(wall, roof, step(-5.0, level)) * (0.3 + 0.7 * edge) * (0.45 + 0.8 * broken);
      }
    }
    // From far outside the Tower stands dark against the golden sky.
    result *= mix(vec3(1.0), vec3(0.95, 0.88, 0.92), farOutside());
    // Mist over the City: the lower and the farther, the more.
    float low = exp(-max(vPlace.y + 270.0, 0.0) / 62.0);
    low += farOutside() * smoothstep(-62.0, -200.0, vPlace.y + 90.0 * texture2D(uWear, vPlace.xy / 260.0 + vec2(uSeconds * 0.002, 0.0)).r - 45.0) * 0.66;
    float haze = 1.0 - exp(-far / 2600.0 - low * 1.7 - max(-240.0 - vPlace.y, 0.0) * 0.02);
    result = mix(result, airLight(-way) * 0.72, clamp(haze, 0.0, 0.94));
    gl_FragColor = vec4(max(result, vec3(0.0)), 1.0);
  }
`;

// What the sun sees: only how far everything is, packed into four bytes.
const SHADOW_VERTEX = `
  uniform mat4 uShadowInto;
  attribute vec2 sheet;
  attribute vec4 facing;
  varying float vFar;
  varying vec2 vSheet;
  flat varying float vKind;
  void main() {
    vec4 place = uShadowInto * modelMatrix * vec4(position, 1.0);
    vFar = place.z * 0.5 + 0.5;
    vSheet = sheet;
    vKind = facing.w;
    gl_Position = place;
  }
`;
const SHADOW_FRAGMENT = `
  varying float vFar;
  varying vec2 vSheet;
  flat varying float vKind;
  void main() {
    // Leaves and nets let some of the sun through.
    if ((abs(vKind - 8.0) < 0.5 || vKind > 20.5) && fract(sin(dot(floor(vSheet / 0.24), vec2(12.99, 78.23))) * 43758.5) > 0.62) {
      discard;
    }
    if (abs(vKind - 13.0) < 0.5) {
      discard;
    }
    vec4 packed = fract(clamp(vFar, 0.0, 0.99999) * vec4(1.0, 255.0, 65025.0, 16581375.0));
    packed -= packed.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
    gl_FragColor = packed;
  }
`;

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    // Always as far away as there is anything.
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = vec4(place.xy, place.w * 0.9999999, place.w);
  }
`;
const SKY_FRAGMENT = `
  uniform sampler2D uWear;
  uniform float uSeconds;
  varying vec3 vWay;
  ${SKY}
  void main() {
    vec3 way = normalize(vWay);
    vec3 light = skyLight(way, 0.0);
    float aside = sqrt(max(1.0 - dot(way, ${vector(unit(SUN_WAY))}), 0.0) * 2.0);
    light += vec3(16.0, 11.0, 6.0) * smoothstep(0.026, 0.014, aside) + vec3(1.0, 0.6, 0.3) * exp(-aside * 9.0) * 0.7;
    float outside = farOutside();
    if (outside > 0.0) {
      // A fan of light stands behind the spires.
      vec3 axis = normalize(vec3(0.0, 34.0, -63.0) - cameraPosition);
      vec3 right = normalize(cross(axis, vec3(0.0, 1.0, 0.0)));
      vec2 place = vec2(dot(way, right), dot(way, cross(right, axis))) / max(dot(way, axis), 0.02);
      float fan = atan(place.x, max(place.y, 0.0001));
      float bands = smoothstep(0.3, 0.66, texture2D(uWear, vec2(fan * 0.42 + 0.17, uSeconds * 0.0008)).r) * 0.5 + 0.5 * smoothstep(0.34, 0.66, texture2D(uWear, vec2(fan * 1.3 + 0.4, 0.3 - uSeconds * 0.0011)).g);
      float strength = smoothstep(1.25, 0.2, abs(fan)) * smoothstep(-0.02, 0.08, place.y) * exp(-length(place) * 1.7) * step(0.0, dot(way, axis));
      light += vec3(2.7, 1.95, 0.92) * strength * (0.1 + 0.9 * bands * bands) * outside;
    }
    float violet = fromHangar();
    if (violet > 0.0) {
      float mist = texture2D(uWear, way.zy * vec2(0.5, 0.8) + vec2(uSeconds * 0.001, 0.0)).r;
      light = mix(light, vec3(0.17, 0.145, 0.27) * (0.5 + 1.3 * mist) * (1.0 + 0.7 * smoothstep(0.5, -0.1, way.y)), violet * 0.9);
    }
    gl_FragColor = vec4(light, 1.0);
  }
`;

// The City below, the mountains, the City's towers and the Traveler. Their kind is
// 0 the land, 1 mountains, 2 buildings, 3 the Traveler.
const FAR_VERTEX = `
  attribute vec4 facing;
  attribute vec4 paint;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vPaint;
  flat varying float vKind;
  void main() {
    vPlace = position;
    vFacing = facing.xyz / 127.0;
    vPaint = paint;
    vKind = facing.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const FAR_FRAGMENT = `
  uniform sampler2D uWear;
  uniform sampler2D uCity;
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vPaint;
  flat varying float vKind;
  const vec3 SUN = ${vector(unit(SUN_WAY))};
  ${SKY}
  void main() {
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    vec3 way = toEye / max(far, 0.001);
    vec3 facing = normalize(vFacing + vec3(0.000001));
    vec3 result;
    float haze;
    float outwards = length(vPlace.xz);
    if (vKind > 2.5) {
      // The Traveler: pale and smooth, dented here and there, with clouds before it.
      vec3 ball = normalize(vPlace - ${vector(TRAVELER.at)});
      vec4 marks = texture2D(uWear, ball.xy * 0.5 + 0.3);
      vec4 broad = texture2D(uWear, ball.yx * 0.17 + 0.2);
      float key = dot(ball, SUN);
      // The sun stands far behind it, so that only the rim on its side is lit.
      // The light comes a little from the side, so that much of the day side shows.
      float rim = smoothstep(-0.5, 0.75, dot(ball, normalize(vec3(-0.9, 0.16, -0.12))));
      float dim = 1.0 - 0.6 * farOutside();
      // Its shell is put together from curved plates, a few of them darker.
      vec2 plate = vec2(atan(ball.x + 0.0001, 0.35 - ball.z) * 7.0, asin(clamp(ball.y, -1.0, 1.0)) * 6.0);
      plate.x += 0.5 * floor(plate.y);
      vec2 aside = abs(fract(plate) - 0.5);
      vec2 soft = max(fwidth(plate), vec2(0.0001));
      vec2 lines = clamp((aside - 0.5 + 0.007) / min(soft, vec2(0.2)) + 0.5, 0.0, 1.0);
      float seam = max(lines.x, lines.y) * step(max(soft.x, soft.y), 0.3) * smoothstep(0.25, 0.6, marks.r + 0.12);
      float tone = fract(sin(dot(floor(plate), vec2(12.99, 78.23))) * 43758.5);
      vec3 shade = mix(vec3(0.1, 0.125, 0.175), vec3(0.135, 0.165, 0.22), broad.r);
      vec3 bright = mix(vec3(0.74, 0.5, 0.29), vec3(0.88, 0.6, 0.36), broad.r);
      result = mix(shade, bright, rim * rim) * dim;
      result *= 0.95 + 0.09 * tone;
      result *= 1.0 - 0.13 * smoothstep(0.45, 0.8, marks.b) - 0.09 * smoothstep(0.4, 0.75, marks.g);
      result *= 1.0 - 0.3 * seam;
      // Air lights up its very edge a little.
      float edge = pow(clamp(1.0 - abs(dot(ball, way)), 0.0, 1.0), 5.0);
      result += mix(vec3(0.05, 0.06, 0.08), vec3(1.1, 0.8, 0.5), rim) * edge * dim;
      result += vec3(1.7, 1.15, 0.46) * smoothstep(-0.14, 0.18, key) * farOutside();
      // Its lower side is broken and lost in the mist of the City.
      float broken = smoothstep(-0.7, -0.9, ball.y + (marks.r - 0.5) * 0.3);
      result = mix(result, vec3(0.38, 0.44, 0.44), broken * 0.4);
      // A ship has drawn a thin line across it.
      float trail = smoothstep(0.0035, 0.0008, abs(ball.y + 0.24 * ball.x - 0.06 * ball.x * ball.x + 0.16)) * smoothstep(0.1, 0.4, ball.x) * smoothstep(0.98, 0.8, ball.x);
      result += vec3(0.16, 0.14, 0.12) * trail;
      result = mix(result, airLight(-way), 0.04 + 0.26 * smoothstep(-0.6, -1.0, ball.y));
      result = mix(result, vec3(0.2, 0.17, 0.3), fromHangar() * 0.85);
      gl_FragColor = vec4(result, 1.0);
      return;
    }
    vec3 light = mix(vec3(0.16, 0.17, 0.24), vec3(0.28, 0.36, 0.52), facing.y * 0.5 + 0.5) + vec3(2.1, 1.3, 0.74) * max(dot(facing, SUN), 0.0);
    if (vKind > 1.5) {
      vec2 floors = vec2((vPlace.x + vPlace.z) / 5.0, vPlace.y / 4.0);
      float window = step(0.86, fract(sin(dot(floor(floors), vec2(12.99, 78.23))) * 43758.5)) * step(abs(facing.y), 0.5) * clamp(1.6 - fwidth(floors.y), 0.0, 1.0);
      result = vPaint.rgb * vPaint.rgb * light + vec3(0.6, 0.36, 0.15) * window;
      haze = 1.0 - exp(-far / 4600.0);
    } else if (vKind > 0.5) {
      // Rock and snow, bare where it is steep.
      vec4 grain = texture2D(uWear, vPlace.xz / 900.0 + vPlace.y / 1500.0);
      vec4 broad = texture2D(uWear, vPlace.zx / 3100.0);
      facing = normalize(facing + (grain.rgb - 0.5) * 1.1 + (texture2D(uWear, vPlace.xz / 260.0).rgb - 0.5) * 0.5 * clamp(1.6 - far / 5000.0, 0.0, 1.0));
      light = mix(vec3(0.2, 0.24, 0.34), vec3(0.34, 0.42, 0.6), facing.y * 0.5 + 0.5) + vec3(2.7, 1.75, 1.05) * max(dot(facing, SUN), 0.0);
      float snow = 0.6 * smoothstep(0.6, 0.74, facing.y + (grain.b - 0.5) * 0.8 + (broad.g - 0.4) * 0.3) * smoothstep(420.0, 1000.0, vPlace.y + broad.r * 500.0);
      vec3 rock = mix(vec3(0.045, 0.058, 0.085), vec3(0.11, 0.115, 0.135), grain.r);
      rock = mix(vec3(0.03, 0.045, 0.035), rock, smoothstep(-200.0, 260.0, vPlace.y + broad.g * 260.0));
      result = mix(rock, vec3(0.34, 0.39, 0.49), snow) * light;
      haze = 1.0 - exp(-far / 9500.0 - max(160.0 - vPlace.y, 0.0) / 700.0);
    } else {
      // Streets, roofs, woods and the river. Alpha is how brightly it shines itself.
      vec2 place = vPlace.xz / 9000.0 + 0.5;
      vec4 city = texture2D(uCity, place);
      vec4 grain = texture2D(uWear, vPlace.xz / 210.0);
      result = city.rgb * city.rgb * light * (0.36 + 0.5 * grain.b) * (1.0 - 0.6 * farOutside());
      result += vec3(1.7, 0.95, 0.42) * city.a * (0.6 + 0.4 * grain.g) * (1.0 + 2.2 * farOutside());
      // Out towards the foot of the mountains it lies in the same haze as they do.
      haze = 1.0 - exp(-far / 5200.0 - 0.8 * smoothstep(1300.0, 2650.0, outwards));
    }
    // Low mist drifts over all of it.
    float mist = texture2D(uWear, vPlace.xz / 5200.0 + vec2(uSeconds * 0.0004, 0.0)).r * 0.7 + texture2D(uWear, vPlace.zx / 1700.0 - vec2(uSeconds * 0.0007, 0.0)).r * 0.3;
    // Closer by it is cold and grey, and farther off it takes the colour of the air.
    float veil = smoothstep(0.26, 0.56, mist) * exp(-max(vPlace.y + 420.0, 0.0) / 170.0) * 0.92;
    result = mix(result, mix(vec3(0.2, 0.27, 0.37), airLight(-way), smoothstep(1200.0, 7000.0, far)), veil);
    haze = mix(haze, 1.0, farOutside() * 0.42 * step(0.5, vKind));
    result = mix(result, airLight(-way), clamp(haze, 0.0, 0.97));
    // Where the land ends it turns into the sky behind it, so that nobody sees an edge.
    float isGone = mix(smoothstep(${real(LAND_FADE[0])}, ${real(LAND_FADE[1])}, outwards), smoothstep(${real(PEAK_FADE[0])}, ${real(PEAK_FADE[1])}, outwards), step(0.5, vKind));
    float fromSun = sqrt(max(1.0 - dot(-way, SUN), 0.0) * 2.0);
    result = mix(result, skyLight(-way, 2.0) + vec3(1.0, 0.6, 0.3) * exp(-fromSun * 9.0) * 0.7, isGone);
    result = mix(result, vec3(0.2, 0.17, 0.3), fromHangar() * 0.96);
    gl_FragColor = vec4(max(result, vec3(0.0)), 1.0);
  }
`;

// The soft shine round each lamp, as an upright card a little before it.
const FLARE_VERTEX = `
  attribute vec4 flare;
  attribute vec4 glow;
  uniform float uSeconds;
  varying vec2 vCorner;
  varying vec3 vTint;
  varying vec3 vSmoke;
  void main() {
    vec3 middle = flare.xyz;
    vec3 toEye = cameraPosition - middle;
    float far = length(toEye);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vCorner = position.xy;
    // A lamp with a glow below 0 blinks slowly.
    float strength = abs(glow.w);
    // Above 10 it isn't a lamp but smoke that drifts in its light.
    vSmoke = vec3(0.0);
    if (glow.w > 10.0) {
      strength -= 10.0;
      vSmoke = vec3(1.0, position.xy * 0.16 * flare.w / 3.0 + vec2(middle.x * 0.37 + uSeconds * 0.006, middle.z * 0.23 - uSeconds * 0.01));
    }
    if (glow.w < 0.0) {
      strength *= 0.55 + 0.45 * sin(uSeconds * 1.6 + middle.z * 0.7 + middle.x);
    }
    vTint = glow.rgb * strength * clamp(far / (flare.w * 2.0) - 0.4, 0.0, 1.0) * clamp(2.0 - far / 160.0, 0.0, 1.0);
    vec3 place = middle + toEye / max(far, 0.01) * min(flare.w * 0.3, far * 0.5) + (right * position.x + up * position.y) * flare.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;
const FLARE_FRAGMENT = `
  uniform sampler2D uWear;
  varying vec2 vCorner;
  varying vec3 vTint;
  varying vec3 vSmoke;
  void main() {
    float far = length(vCorner);
    float edge = max(1.0 - far, 0.0);
    float light = exp(-far * far * 60.0) * 1.5 + exp(-far * 5.0) * 0.3;
    if (vSmoke.x > 0.5) {
      float thick = texture2D(uWear, vSmoke.yz).r * 0.65 + texture2D(uWear, vSmoke.zy * 2.3 + 0.4).g * 0.35;
      light = smoothstep(0.34, 0.7, thick) * edge;
    }
    gl_FragColor = vec4(vTint * light * edge, 1.0);
  }
`;

// Makes the materials. `shared` are the uniforms that several of them read. What is
// built comes once for each group, with the lamps nearest to it.
export function createShades(THREE, shared, quality) {
  const made = [];
  const looks = { high: 4, medium: 4, low: 2 }[quality];
  function make(vertexShader, fragmentShader, uniforms, options = {}) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...options });
    made.push(material);
    return material;
  }
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const { uSky, uWear, uSeconds, uShadow, uShadowInto, uShadowCell, uMarks, uCity } = shared;
  return {
    // `lamps` are rows of LAMPS in the plan. Without any the group gets one that is
    // dark, because a list in a shader can't be empty.
    solidFor(lamps) {
      const places = [];
      const tints = [];
      for (const lamp of lamps) {
        places.push(...lamp.at, lamp.reach);
        tints.push(...lamp.colour.map((value) => {
          return value * lamp.strength;
        }));
      }
      if (lamps.length === 0) {
        places.push(0, -5000, 0, 0.001);
        tints.push(0, 0, 0);
      }
      const fragment = SOLID_FRAGMENT.replaceAll("SHADOW_LOOKS", String(looks)).replaceAll("LAMPS", String(Math.max(lamps.length, 1)));
      return make(SOLID_VERTEX, fragment, {
        uWear, uMarks, uShadow, uShadowInto, uShadowCell, uSky, uSeconds, uLamps: { value: new Float32Array(places) }, uLampTints: { value: new Float32Array(tints) },
      }, { side: THREE.DoubleSide });
    },
    shadow: make(SHADOW_VERTEX, SHADOW_FRAGMENT, { uShadowInto }, { side: THREE.DoubleSide }),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, { uSky, uWear, uSeconds }, { side: THREE.BackSide, depthWrite: false }),
    far: make(FAR_VERTEX, FAR_FRAGMENT, { uSky, uWear, uCity, uSeconds }, { side: THREE.FrontSide }),
    flares: make(FLARE_VERTEX, FLARE_FRAGMENT, { uSeconds, uWear }, light),
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}
