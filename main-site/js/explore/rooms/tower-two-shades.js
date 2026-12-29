// Explore: how the Tower of Destiny 2 is painted. Only the shader texts and materials;
// the meshes are made in tower-two.js.
//
// One material paints everything that is built. What a face is made of comes from
// its kind (KINDS) and its place on the sheet in metres; the floors with a pattern
// take it from their place in the Tower. Nothing here moves, so the shadows of the sun
// are drawn once, while the place loads.
import { BAZAAR_KINDS, BAZAAR_LOOKS } from "./tower-two-bazaar-shades.js";
import { HANGAR_AT } from "./tower-two-climb-plan.js";
import { BAY, GRID, HANGAR_DOOR, IKORA, LAMP_MOST, LEVELS, SUN_WAY, TRAVELER, WALL, unit } from "./tower-two-plan.js";
import { COURT_KINDS, COURT_LOOKS, COURT_TOOLS } from "./tower-two-court-shades.js";
import { HANGAR_KINDS, HANGAR_LOOKS } from "./tower-two-hangar-shades.js";

// What a face is made of.
export const KINDS = {
  stone: 0, steel: 1, paving: 2, lawn: 3, glass: 4, lamp: 5, cloth: 6, mark: 7, leaf: 8, mosaic: 9, wood: 10, quilt: 11, panel: 12, net: 13, books: 14, brass: 15,
  lattice: 16, rug: 17, bark: 18, water: 19, deck: 20,
  court: 21, cobble: 22, tiles: 23, studs: 24, brick: 25, diamonds: 26, grate: 27, concrete: 28, container: 29, hazard: 30, stripes: 31, strands: 32, frond: 33, squares: 34, shutter: 35, plaster: 36, ashlar: 37, ivy: 38, relief: 39,
  // 50 to 64 belong to the Courtyard, 65 to 69 to the
  // Hangar, 70 to 82 to the Bazaar.
  ...COURT_KINDS,
  ...HANGAR_KINDS,
  ...BAZAAR_KINDS,
};

// Between which distances from the middle of the City the flat land and the mountains
// melt into the sky.
const LAND_FADE = [6600, 8900];
const PEAK_FADE = [8300, 10300];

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
  vec3 skyLight(vec3 way, float blur) {
    vec3 root = textureLod(uSky, skyPlace(way), blur).rgb;
    return root * root * 2.4;
  }
  // The colour of the air far away, warm towards the sun.
  vec3 airLight(vec3 way) {
    float sun = max(dot(normalize(vec3(way.x, 0.0, way.z) + vec3(0.00001)), ${vector(unit([SUN_WAY[0], 0, SUN_WAY[2]]))}), 0.0);
    vec3 light = mix(vec3(0.215, 0.262, 0.375), vec3(0.33, 0.36, 0.45), sun * sun * 0.5);
    return mix(light, vec3(0.16, 0.25, 0.54), smoothstep(0.02, 0.5, way.y) * 0.6);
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
  uniform float uMist;
  uniform highp sampler3D uGrid;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vSheet;
  varying vec4 vPaint;
  flat varying float vKind;
  const vec3 SUN = ${vector(unit(SUN_WAY))};
  // How old everything looks.
  uniform float uAge;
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
  // Pointed leaves of this size that lie every which way: how far inside one a place is,
  // and which shade that leaf has.
  vec2 leavesAt(vec2 sheet, float size) {
    vec2 place = sheet / size;
    vec2 cell = floor(place);
    vec2 best = vec2(0.0);
    for (int index = 0; index < 4; index++) {
      vec2 key = floor(cell + vec2(float(index & 1), float(index >> 1)) - 0.5 + step(vec2(0.5), fract(place)));
      float turn = chance(key) * 6.2831853;
      vec2 inside = place - key - 0.5 - (vec2(chance(key + 7.0), chance(key + 13.0)) - 0.5) * 0.7;
      inside = vec2(inside.x * cos(turn) + inside.y * sin(turn), inside.y * cos(turn) - inside.x * sin(turn));
      float edge = 1.0 - (abs(inside.y) * 2.6 + inside.x * inside.x * 1.7);
      if (edge * step(0.2, chance(key + 23.0)) > best.x) {
        best = vec2(edge, chance(key + 41.0));
      }
    }
    return best;
  }
  ${COURT_TOOLS}
  float depthAt(vec2 place) {
    vec4 packed = texture2D(uShadow, place);
    return dot(packed, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0));
  }
  // How much of the sun comes through, from a few looks at the picture of what the
  // sun sees.
  float shadowAt(vec3 place, vec3 facing) {
    vec4 seen = uShadowInto * vec4(place + facing * 0.14, 1.0);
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
  // The street of the Bazaar, its garden and its yards lie in the deep shade of the houses
  // and of what is built over them. Only their upper floors, the leaning wall in the east
  // and the round place over the City stand in the sun. From 0 to 1.
  float bazaarShade(vec3 place) {
    float along = smoothstep(-151.0, -149.0, place.x) * smoothstep(-82.0, -88.0, place.x + max(place.z + 8.0, 0.0) * 0.25);
    float across = smoothstep(-46.0, -43.0, place.z) * smoothstep(7.4, 4.2, place.z);
    return along * across * smoothstep(8.0, 1.0, place.y) * smoothstep(-6.5, -5.4, place.y);
  }
  // A few strips of sun that fall between the houses, aslant over the street.
  float sunStrips(vec3 place) {
    float line = place.x * 0.82 + place.z * 0.57 + (texture2D(uWear, place.xz / 23.0).r - 0.5) * 2.6;
    float strip = smoothstep(0.7, 0.3, abs(line + 80.4)) + smoothstep(0.9, 0.4, abs(line + 88.5)) * 0.8 + smoothstep(0.5, 0.2, abs(line + 101.0)) * 0.7;
    return clamp(strip, 0.0, 1.0);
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
    // How much of the sky is seen from here, and what all lamps give, each stopped by the
    // walls (tower-two-light.js).
    vec3 inGrid = (vPlace + facing * 1.15 - ${vector(GRID.from)}) / ${vector(GRID.count)};
    vec4 grid = texture(uGrid, inGrid);
    grid *= grid;
    vec3 gridEdge = clamp((0.5 - abs(inGrid - 0.5)) * 40.0, 0.0, 1.0);
    float isInGrid = gridEdge.x * gridEdge.y * gridEdge.z;
    float seen = mix(1.0, grid.a, isInGrid);
    vec3 lamps = grid.rgb * ${real(LAMP_MOST)} * isInGrid;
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
    if (vKind > 69.5) {${BAZAAR_LOOKS}
    } else if (vKind > 64.5) {${HANGAR_LOOKS}
    } else if (vKind > 49.5) {${COURT_LOOKS}
    } else if (vKind < 0.5) {
      // Cast stone: broad panels, faint lines of the boards, rain streaks, stains.
      vec2 slab = vSheet / vec2(3.1, 4.6);
      vec2 slabPixel = pixel / vec2(3.1, 4.6);
      float seams = max(lineAt(slab.x, 0.008, slabPixel.x), lineAt(slab.y, 0.0055, slabPixel.y));
      colour *= 0.93 + 0.11 * chance(floor(slab) + 5.0);
      colour *= 0.88 + wear * 0.16;
      // Rain runs down upright faces only.
      colour *= 1.0 - 0.2 * open * (1.0 - abs(facing.y)) * smoothstep(0.4, 0.8, texture2D(uWear, vec2(vPlace.y / 26.0, (vPlace.x + vPlace.z) / 19.0)).g);
      colour *= 1.0 - 0.14 * smoothstep(0.62, 0.78, fine.b) * grainFade;
      colour *= 0.93 + 0.14 * fine.a * grainFade;
      colour *= 1.0 - 0.45 * seams;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.07 * grainFade);
      shine = 0.1;
    } else if (vKind < 1.5) {
      colour *= 0.78 + wear * 0.4;
      colour = mix(colour, colour * vec3(0.5, 0.36, 0.28), smoothstep(0.62, 0.8, fine.b) * 0.16 * grainFade);
      colour = mix(colour, colour * 1.6 + 0.01, smoothstep(0.66, 0.82, fine.g) * 0.16 * grainFade);
      shine = 0.6;
      polish = 34.0;
      mirror = 0.1;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.09 * grainFade);
    } else if (vKind < 2.5) {
      // Big slabs in rows, each a little its own shade, damp in places.
      vec2 slab = vSheet / vec2(1.7, 2.7);
      slab.y += 0.5 * floor(fract(floor(slab.x) * 0.5) * 2.0);
      vec2 slabPixel = pixel / vec2(1.7, 2.7);
      vec2 cell = floor(slab);
      float seams = max(lineAt(slab.x, 0.016, slabPixel.x), lineAt(slab.y, 0.011, slabPixel.y));
      colour *= 0.82 + 0.28 * chance(cell + 9.0);
      colour *= mix(vec3(1.0), vec3(1.05, 0.99, 0.95), chance(cell + 3.0));
      colour *= 0.82 + wear * 0.24;
      colour *= 1.0 - 0.16 * smoothstep(0.55, 0.8, fine.b) * grainFade;
      colour *= 0.9 + 0.2 * fine.a * grainFade;
      colour *= 1.0 - 0.62 * seams;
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
      colour = mix(colour, vec3(0.095, 0.085, 0.03), smoothstep(0.45, 0.85, texture2D(uWear, vPlace.xz / 17.0).r) * 0.6);
      colour *= 0.72 + 0.6 * blades.b;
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
      vec2 leaf = leavesAt(vSheet, 0.12);
      float blur = clamp(max(pixel.x, pixel.y) / 0.12 * 0.9 - 0.25, 0.0, 1.0);
      if (mix(leaf.x, chance(floor(vSheet / max(pixel, vec2(0.03)))) * 0.75, blur) < 0.24) {
        discard;
      }
      float tone = leaf.y;
      colour *= 0.32 + 0.52 * mix(tone, 0.5, blur);
      colour = mix(vec3(dot(colour, vec3(0.3, 0.6, 0.1))), colour, 0.76);
      shine = 0.12;
      through = 0.5;
    } else if (vKind < 9.5) {
      // Small tiles: dark stars on ochre.
      vec2 tile = vSheet / 0.44;
      vec2 inside = abs(fract(tile) - 0.5);
      float star = smoothstep(0.02, -0.02, min(max(inside.x, inside.y) - 0.3, inside.x + inside.y - 0.42));
      float corner = smoothstep(0.02, -0.02, length(0.5 - inside) - 0.17);
      float fade = clamp(1.5 - max(pixel.x, pixel.y) * 7.0, 0.0, 1.0);
      vec3 pattern = mix(vec3(0.34, 0.2, 0.075), vec3(0.03, 0.035, 0.06), star);
      pattern = mix(pattern, vec3(0.16, 0.05, 0.03), corner);
      colour = mix(vec3(0.17, 0.11, 0.055), pattern, fade);
      colour *= 1.0 - 0.6 * max(lineAt(tile.x, 0.04, pixel.x / 0.44), lineAt(tile.y, 0.04, pixel.y / 0.44));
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
      // Padded walls: square pads with thin seams, each drawn in by a button.
      vec2 pad = vSheet / 1.05;
      vec2 inside = fract(pad) - 0.5;
      float seams = max(lineAt(pad.x, 0.022, pixel.x / 1.05), lineAt(pad.y, 0.022, pixel.y / 1.05));
      float button = length(inside);
      colour *= (0.72 + 0.4 * wear) * (0.9 + 0.2 * chance(floor(pad) + 9.0));
      colour *= 1.0 - 0.3 * smoothstep(0.34, 0.5, max(abs(inside.x), abs(inside.y)));
      colour *= 1.0 - 0.62 * seams;
      colour *= mix(1.0, 1.0 - 0.5 * smoothstep(0.17, 0.05, button) + 0.75 * smoothstep(0.045, 0.03, button), clamp(1.5 - pixel.x * 14.0, 0.0, 1.0));
      facing = normalize(facing + (fine.rgb - 0.5) * 0.3 * grainFade * 0.6);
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
      vec2 spot = vSheet + vec2(sin(vSheet.y * 0.9) * 0.34, sin(vSheet.x * 1.1 + 0.6) * 0.3);
      vec3 lines = vec3(spot.y, spot.y * 0.5 + spot.x * 0.866, spot.y * 0.5 - spot.x * 0.866) / 1.9;
      vec3 linePixel = max(fwidth(lines), vec3(0.00001));
      float bars = max(lineAt(lines.x, 0.036, linePixel.x), max(lineAt(lines.y, 0.036, linePixel.y), lineAt(lines.z, 0.036, linePixel.z)));
      // A second, wider net runs across it from star to star.
      vec3 wide = vec3(spot.x, spot.x * 0.5 + spot.y * 0.866, spot.x * 0.5 - spot.y * 0.866) / 3.291;
      vec3 widePixel = max(fwidth(wide), vec3(0.00001));
      bars = max(bars, max(lineAt(wide.x, 0.02, widePixel.x), max(lineAt(wide.y, 0.02, widePixel.y), lineAt(wide.z, 0.02, widePixel.z))));
      if (bars < 0.4) {
        discard;
      }
      shine = 0.5;
    } else if (vKind < 17.5) {
      // A woven rug with borders.
      vec2 weave = vSheet / 0.62;
      vec2 inside = abs(fract(weave) - 0.5);
      float shape = smoothstep(0.04, -0.04, abs(inside.x + inside.y - 0.34) - 0.05) + smoothstep(0.03, -0.03, inside.x + inside.y - 0.12);
      colour = mix(colour, colour * vec3(2.2, 2.6, 2.4) + 0.012, shape * 0.42 * clamp(1.4 - pixel.x * 5.0, 0.0, 1.0));
      colour *= 0.62 + 0.62 * wear;
      shine = 0.03;
    } else if (vKind < 18.5) {
      // Bark: deep long folds that wind, pale on their backs, with moss on what looks up.
      float wind = vSheet.x + 0.2 * sin(vSheet.y * 0.6) + (broad.g - 0.5) * 0.5;
      vec4 bark = texture2D(uWear, vec2(vSheet.y / 9.0, wind / 1.9));
      vec4 bark2 = texture2D(uWear, vec2(vSheet.y / 3.1, wind / 0.8 + 0.3));
      float fold = bark.g * 0.66 + bark2.g * 0.4;
      colour *= 0.4 + 1.15 * smoothstep(0.3, 0.78, fold);
      colour = mix(colour, vec3(0.045, 0.06, 0.02), smoothstep(0.35, 0.8, facing.y + (bark2.b - 0.5) * 0.8) * 0.62 * smoothstep(0.42, 0.62, broad.r));
      facing = normalize(facing + (vec3(bark.g, bark2.g, bark.b) - 0.5) * 1.5 * grainFade);
      shine = 0.14;
    } else if (vKind < 19.5) {
      facing = normalize(facing + vec3(sin(vPlace.x * 3.1 + uSeconds * 0.8), 0.0, cos(vPlace.z * 2.7 + uSeconds * 0.7)) * 0.02);
      mirror = 0.6;
      shine = 1.0;
      polish = 120.0;
    } else if (vKind < 20.5) {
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
    } else if (vKind < 21.5) {
      // The Courtyard: worn concrete with rails towards the City, a band of blue and
      // white bars across, and wide blue paths that swing round the pit.
      vec2 at = vPlace.xz;
      vec2 at2 = max(fwidth(at), vec2(0.00001));
      vec2 slab = at / vec2(5.2, 6.4);
      colour *= 0.86 + 0.16 * chance(floor(slab) + 3.0);
      colour *= 0.7 + 0.42 * wear;
      colour *= 1.0 - 0.3 * smoothstep(0.5, 0.75, texture2D(uWear, at / 24.0).r) * (0.6 + 0.4 * fine.b);
      colour *= 1.0 - 0.5 * max(lineAt(slab.x, 0.006, at2.x / 5.2), lineAt(slab.y, 0.005, at2.y / 6.4));
      float chipped = 0.4 * smoothstep(0.6, 0.72, fine.b * 0.85 + texture2D(uWear, at / 9.0).b * 0.2) * grainFade;
      // Old spills with sharp rims, and scratches.
      float spill = texture2D(uWear, at / 11.0 + 0.3).r + (fine.a - 0.5) * 0.1;
      colour *= 1.0 - 0.3 * smoothstep(0.52, 0.55, spill) - 0.16 * smoothstep(0.03, 0.0, abs(spill - 0.53));
      colour *= 1.0 + 0.24 * smoothstep(0.66, 0.74, texture2D(uWear, vec2(at.x / 1.1, at.y / 8.0)).g) * grainFade;
      vec3 blue = vec3(0.03, 0.045, 0.1) * (0.7 + 0.6 * wear);
      vec3 white = vec3(0.4, 0.4, 0.39) * (0.7 + 0.4 * wear);
      float edge = max(at2.x, at2.y);
      if (at.y > -4.4 && at.y < 1.6 && at.x > -12.4 && at.x < 30.0) {
        float bars = (at.x + at.y * 0.9) / 2.3;
        float bar = smoothstep(0.36 - edge, 0.36 + edge, abs(fract(bars) - 0.5) * 2.0 * 0.62 + 0.08);
        colour = mix(colour, mix(blue, white, bar), 1.0 - chipped * 0.55);
      }
      float swing = length(at - vec2(${real(BAY.x + 0.6)}, ${real(BAY.z + 2)}));
      float path = smoothstep(0.0, edge, swing - 12.6) * smoothstep(0.0, edge, 15.8 - swing) * step(1.6, at.y) * step(at.y, 27.0);
      float left = length(at - vec2(-22.6, 9.6));
      path = max(path, smoothstep(0.0, edge, left - 9.9) * smoothstep(0.0, edge, 13.4 - left) * step(1.6, at.y) * step(-13.4, at.x));
      colour = mix(colour, blue, path * (1.0 - chipped * 0.6));
      // The rails under the bridge.
      if (at.y < -4.4) {
        float aside = min(min(abs(at.x), abs(at.x - 10.4)), abs(at.x + 10.4));
        float isMiddle = step(abs(at.x), 2.0);
        float bed = smoothstep(edge, 0.0, aside - mix(0.26, 0.62, isMiddle));
        float steel = smoothstep(edge, 0.0, abs(aside - mix(0.0, 0.34, isMiddle)) - 0.13);
        colour = mix(colour, vec3(0.018), bed * 0.9);
        colour = mix(colour, vec3(0.42, 0.44, 0.47) * (0.6 + 0.5 * wear), steel);
        mirror = steel * 0.2;
      }
      facing = normalize(facing + (fine.rgb - 0.5) * 0.07 * grainFade);
      shine = 0.25;
    } else if (vKind < 22.5) {
      // Small stones in rows, sandy and brown.
      vec2 stone = vPlace.xz / vec2(0.3, 0.18);
      stone.x += 0.5 * floor(fract(floor(stone.y) * 0.5) * 2.0);
      vec2 stonePixel = max(fwidth(vPlace.xz), vec2(0.00001)) / vec2(0.3, 0.18);
      float close = clamp(1.5 - max(stonePixel.x, stonePixel.y) * 1.6, 0.0, 1.0);
      colour *= mix(1.0, (0.66 + 0.62 * chance(floor(stone))) * (1.0 - 0.6 * max(lineAt(stone.x, 0.13, stonePixel.x), lineAt(stone.y, 0.2, stonePixel.y))), close);
      colour *= 0.6 + 0.6 * texture2D(uWear, vPlace.xz / 17.0).r;
      colour *= 1.0 - 0.35 * smoothstep(0.55, 0.8, broad.b);
      facing = normalize(facing + (fine.rgb - 0.5) * 0.16 * grainFade);
      shine = 0.22;
      polish = 26.0;
    } else if (vKind < 23.5) {
      // Pale blue tiles in big diamonds with white borders of small squares.
      vec2 at = vPlace.xz - vec2(${real(IKORA.x)}, ${real(IKORA.z)});
      vec2 cell = vec2(at.x + at.y, at.x - at.y) / 2.5;
      vec2 cellPixel = max(fwidth(cell), vec2(0.00001));
      vec2 inside = abs(fract(cell) - 0.5);
      float border = smoothstep(0.35 - cellPixel.x, 0.35 + cellPixel.x, max(inside.x, inside.y));
      float line = smoothstep(cellPixel.x, 0.0, abs(max(inside.x, inside.y) - 0.27) - 0.02);
      vec3 blue = mix(vec3(0.13, 0.19, 0.26), vec3(0.21, 0.28, 0.35), chance(floor(cell)));
      colour = mix(blue, vec3(0.33, 0.37, 0.4), max(border, line * 0.7));
      vec2 small = at / 0.31;
      vec2 smallPixel = max(fwidth(small), vec2(0.00001));
      float close = clamp(1.6 - max(smallPixel.x, smallPixel.y) * 1.8, 0.0, 1.0);
      colour *= mix(1.0, (0.8 + 0.36 * chance(floor(small))) * (1.0 - 0.4 * max(lineAt(small.x, 0.08, smallPixel.x), lineAt(small.y, 0.08, smallPixel.y))), close);
      colour *= 0.72 + 0.4 * wear;
      shine = 0.45;
      mirror = 0.09;
      polish = 40.0;
    } else if (vKind < 24.5) {
      // Each stud is a round knob with a small hole in its middle.
      vec2 stud = fract(vSheet / 0.62) - 0.5;
      float middle = length(stud);
      float knob = smoothstep(0.42, 0.34, middle);
      float slope = knob * smoothstep(0.16, 0.28, middle);
      vec3 lean = vec3(stud.x, stud.y, stud.x);
      if (abs(facing.y) > 0.6) {
        lean = vec3(stud.x, 0.0, stud.y);
      }
      float close = clamp(1.5 - max(pixel.x, pixel.y) * 2.0, 0.0, 1.0);
      facing = normalize(facing + lean * slope * 2.4 * close);
      colour *= mix(1.0, (0.62 + 0.62 * knob) * (1.0 - 0.7 * smoothstep(0.1, 0.06, middle)), close);
      colour *= 0.8 + 0.3 * wear;
      shine = 0.8;
      mirror = 0.24;
      polish = 30.0;
    } else if (vKind < 25.5) {
      // Rough old stones of all sizes in rows.
      vec2 course = vSheet / vec2(0.36, 0.15);
      course.y += (fine.r - 0.5) * 0.16;
      course.x = course.x * (0.8 + 0.45 * chance(vec2(floor(course.y), 9.0))) + chance(vec2(floor(course.y), 4.0)) * 3.0 + (fine.b - 0.5) * 0.7;
      vec2 coursePixel = pixel / vec2(0.36, 0.15);
      float close = clamp(1.5 - max(coursePixel.x, coursePixel.y) * 1.5, 0.0, 1.0);
      float joints = max(lineAt(course.x, 0.1, coursePixel.x), lineAt(course.y, 0.18, coursePixel.y));
      colour *= mix(1.0, (0.5 + 0.85 * chance(floor(course))) * (1.0 - 0.6 * joints), close);
      colour *= 0.62 + 0.56 * wear;
      colour = mix(colour, colour * vec3(0.72, 0.8, 0.62), smoothstep(0.55, 0.8, broad.b) * 0.6);
      facing = normalize(facing + ((fine.rgb - 0.5) * 0.7 + (chance(floor(course) + 7.0) - 0.5) * 0.24) * grainFade);
      shine = 0.1;
    } else if (vKind < 26.5) {
      // Small square tiles in nested diamonds: black, white and brick red.
      vec2 tile = vSheet / 0.12;
      vec2 cell = floor(tile);
      vec2 inBlock = abs(mod(cell, 14.0) - 6.5);
      float step1 = inBlock.x + inBlock.y;
      vec3 pattern = vec3(0.4, 0.37, 0.32);
      pattern = mix(pattern, vec3(0.03, 0.03, 0.045), step(3.5, step1) * step(step1, 5.5));
      pattern = mix(pattern, vec3(0.2, 0.06, 0.035), step(step1, 1.5));
      // The outer ring is blue, or brown where the paint itself is warm.
      vec3 outer = mix(vec3(0.045, 0.06, 0.1), vec3(0.13, 0.05, 0.03), step(colour.b * 1.3, colour.r));
      pattern *= mix(1.0, 0.6, step(colour.b * 1.3, colour.r));
      pattern = mix(pattern, outer, step(8.5, step1) * step(step1, 10.5));
      vec2 tilePixel = pixel / 0.12;
      float close = clamp(1.7 - max(tilePixel.x, tilePixel.y) * 1.4, 0.0, 1.0);
      colour = mix(vec3(0.17, 0.155, 0.14), pattern, close);
      colour *= mix(1.0, (0.74 + 0.4 * chance(cell)) * (1.0 - 0.5 * max(lineAt(tile.x, 0.1, tilePixel.x), lineAt(tile.y, 0.1, tilePixel.y))), close);
      colour *= 0.7 + 0.4 * wear;
      shine = 0.4;
      mirror = 0.05;
    } else if (vKind < 27.5) {
      // A walkway of steel bars, dark between them.
      vec2 bars = vSheet / vec2(0.09, 0.5);
      vec2 barPixel = pixel / vec2(0.09, 0.5);
      float close = clamp(1.6 - barPixel.x * 1.7, 0.0, 1.0);
      float bar = max(lineAt(bars.x, 0.42, barPixel.x), lineAt(bars.y, 0.16, barPixel.y));
      colour *= mix(0.45, 0.1 + bar, close);
      vec2 plate = vSheet / 2.0;
      colour *= 1.0 + 0.8 * max(lineAt(plate.x, 0.035, pixel.x / 2.0), lineAt(plate.y, 0.035, pixel.y / 2.0));
      colour = mix(colour, colour * vec3(1.5, 0.8, 0.45), smoothstep(0.55, 0.8, broad.b) * 0.5);
      shine = 0.7 * mix(0.5, bar, close);
      polish = 30.0;
    } else if (vKind < 28.5) {
      // Grey cast panels, each with bolts at its corners and rain below its seams.
      vec2 plate = vSheet / vec2(2.2, 1.5);
      vec2 platePixel = pixel / vec2(2.2, 1.5);
      vec2 inside = (0.5 - abs(fract(plate) - 0.5)) * vec2(2.2, 1.5);
      colour *= 0.86 + 0.2 * chance(floor(plate) + 11.0);
      colour *= 0.84 + 0.22 * wear;
      colour *= 1.0 - 0.6 * max(lineAt(plate.x, 0.014, platePixel.x), lineAt(plate.y, 0.02, platePixel.y));
      colour *= 1.0 - 0.6 * smoothstep(0.045, 0.03, length(inside - 0.17)) * clamp(1.4 - pixel.x * 22.0, 0.0, 1.0);
      colour *= 1.0 - 0.3 * (1.0 - abs(facing.y)) * smoothstep(0.42, 0.8, texture2D(uWear, vec2(vPlace.y / 22.0, (vPlace.x + vPlace.z) / 15.0)).g);
      colour *= 1.0 - 0.13 * smoothstep(0.6, 0.78, fine.b) * grainFade;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.08 * grainFade);
      shine = 0.14;
    } else if (vKind < 29.5) {
      // Painted sheets with ribs, worn to the metal at their edges.
      float rib = fract(vSheet.x / 0.44);
      float close = clamp(1.6 - pixel.x / 0.44 * 2.4, 0.0, 1.0);
      float side = smoothstep(0.1, 0.2, rib) - smoothstep(0.5, 0.6, rib);
      colour *= mix(0.85, 0.66 + 0.4 * side, close);
      colour *= 0.7 + 0.44 * wear;
      vec4 chip = texture2D(uWear, vSheet / 1.3 + 0.17);
      vec3 bare = mix(colour * 0.4, vec3(0.1, 0.06, 0.04), chip.g);
      colour = mix(colour, bare, smoothstep(0.66, 0.74, chip.b * 0.62 + broad.b * 0.46) * 0.6);
      colour *= 1.0 - 0.3 * smoothstep(0.42, 0.8, texture2D(uWear, vec2(vPlace.y / 16.0, (vPlace.x + vPlace.z) / 9.0)).g);
      shine = 0.35;
      mirror = 0.05;
    } else if (vKind < 30.5) {
      // Slanted bars: its own colour and black.
      float bars = (vSheet.x + vSheet.y) / 0.66;
      float bar = smoothstep(0.25 - fwidth(bars), 0.25 + fwidth(bars), abs(fract(bars) - 0.5));
      colour = mix(vec3(0.014), colour, bar);
      colour = mix(colour, vec3(0.09), smoothstep(0.58, 0.7, fine.b) * 0.7 * grainFade);
      colour *= 0.7 + 0.4 * wear;
      shine = 0.4;
    } else if (vKind < 31.5) {
      // Awning cloth with wide pale stripes.
      float stripe = smoothstep(-fwidth(vSheet.x), fwidth(vSheet.x), abs(fract(vSheet.x / 0.9) - 0.5) * 0.9 - 0.225);
      colour = mix(colour, colour * 3.0 + 0.09, stripe * 0.8);
      colour *= 0.74 + 0.4 * wear;
      shine = 0.08;
      through = 0.3;
    } else if (vKind > 38.5) {
      // Six-sided stones with a raised map of the land on them, green in the joints.
      vec2 place = vSheet / 0.62;
      vec2 one = mod(place, vec2(1.0, 1.732)) - vec2(0.5, 0.866);
      vec2 two = mod(place - vec2(0.5, 0.866), vec2(1.0, 1.732)) - vec2(0.5, 0.866);
      vec2 inside = mix(two, one, step(dot(one, one), dot(two, two)));
      float rim = 0.5 - max(abs(inside.x), dot(abs(inside), vec2(0.5, 0.866)));
      float land = texture2D(uWear, vSheet / 5.1 + 0.2).r;
      colour *= 0.6 + 0.6 * chance(floor((place - inside) * 2.0 + 0.5));
      colour = mix(colour, vec3(0.1, 0.13, 0.05), smoothstep(0.5, 0.53, land));
      colour *= 1.0 - 0.6 * smoothstep(0.03, 0.0, abs(land - 0.515));
      colour = mix(colour, vec3(0.035, 0.045, 0.015), smoothstep(0.05, 0.02, rim));
      facing = normalize(facing + (fine.rgb - 0.5) * 0.3 * grainFade);
      shine = 0.5;
      mirror = 0.06;
    } else if (vKind > 37.5) {
      // A mat of ivy: thick below its upper edge, with strands of all lengths at its lower
      // one. The sheet has metres along it, and 1 at the top to 0 at the longest strand.
      float body = texture2D(uWear, vec2(vSheet.x / 9.0, 0.37)).b * 0.62 + texture2D(uWear, vec2(vSheet.x / 2.6, 0.71)).a * 0.4 - 0.04;
      float strand = chance(vec2(floor(vSheet.x / 0.3), 5.0));
      float strandAt = abs(fract(vSheet.x / 0.3) - 0.5 + 0.2 * sin(vPlace.y * 5.0 + strand * 9.0));
      float deep = 1.0 - vSheet.y;
      float thick = smoothstep(0.1, -0.16, deep - body * 0.94);
      thick = max(thick, (1.0 - smoothstep(0.1, 0.4, strandAt)) * step(deep, body * 0.8 + strand * strand * 0.7) * 0.8);
      thick *= smoothstep(0.24, 0.4, texture2D(uWear, vec2(vSheet.x / 3.4, vPlace.y / 3.4) + 0.6).r + thick * 0.3);
      vec2 flat2 = vec2(vSheet.x, vPlace.y);
      vec2 leaf = leavesAt(flat2, 0.15);
      vec2 under = leavesAt(flat2.yx + 3.7, 0.19);
      float blur = clamp(max(pixel.x, fwidth(vPlace.y)) / 0.15 * 0.9 - 0.2, 0.0, 1.0);
      float cover = mix(max(leaf.x, under.x * 0.8), chance(floor(flat2 / 0.05)) * 0.9, blur * 0.7);
      if (thick < 0.12 || cover + thick * 0.62 < 0.62) {
        discard;
      }
      float isUpper = step(0.24, leaf.x);
      colour *= mix(0.24 + 0.34 * under.y * step(0.24, under.x), 0.5 + 0.8 * leaf.y, mix(isUpper, 0.45, blur));
      colour = mix(colour, colour * vec3(1.5, 1.05, 0.5), step(0.93, leaf.y) * isUpper * (1.0 - blur));
      colour *= 0.7 + 0.5 * wear;
      facing = normalize(facing + (vec3(leaf.y, under.y, fract(leaf.y * 7.0)) - 0.5) * 0.9 * (1.0 - blur));
      shine = 0.14;
      through = 0.3;
    } else if (vKind > 36.5) {
      // Big pale stones in rows, each with a rough round face.
      vec2 course = vSheet / vec2(0.66, 0.3);
      course.x += 0.5 * mod(floor(course.y), 2.0) + (chance(vec2(floor(course.y), 3.0)) - 0.5) * 0.3;
      vec2 coursePixel = pixel / vec2(0.66, 0.3);
      vec2 inside = fract(course) - 0.5;
      float close = clamp(1.6 - max(coursePixel.x, coursePixel.y) * 1.6, 0.0, 1.0);
      float joints = max(lineAt(course.x, 0.05, coursePixel.x), lineAt(course.y, 0.1, coursePixel.y));
      colour *= mix(0.84, (0.72 + 0.4 * chance(floor(course))) * (1.0 - 0.66 * joints) * (1.0 - 0.3 * smoothstep(0.3, 0.5, max(abs(inside.x), abs(inside.y)))), close);
      colour *= 0.72 + 0.42 * wear;
      colour = mix(colour, colour * vec3(0.7, 0.78, 0.62), smoothstep(0.58, 0.82, broad.b) * 0.5);
      facing = normalize(facing + ((fine.rgb - 0.5) * 0.6 + vec3(inside.x, inside.y, inside.x) * 0.3 * close) * grainFade);
      shine = 0.1;
    } else if (vKind > 35.5) {
      // Old white plaster: long stains under its edges, and patches where it has come off.
      float off = smoothstep(0.64, 0.7, texture2D(uWear, vSheet / 5.3 + 0.17).b + 0.16 * (fine.r - 0.5));
      float rim = off * (1.0 - smoothstep(0.7, 0.78, texture2D(uWear, vSheet / 5.3 + 0.17).b + 0.16 * (fine.r - 0.5)));
      float runs = texture2D(uWear, vec2((vPlace.x + vPlace.z) / 3.4, vPlace.y / 21.0)).g;
      colour *= 0.76 + 0.34 * wear;
      colour *= 1.0 - 0.36 * (1.0 - abs(facing.y)) * smoothstep(0.45, 0.8, runs);
      vec3 bare = mix(vec3(0.13, 0.12, 0.115), colour * 0.5, clamp((colour.r - colour.b) * 14.0, 0.0, 1.0));
      colour = mix(colour, bare * (0.7 + 0.6 * fine.g), off * 0.6);
      colour *= 1.0 - 0.3 * rim;
      colour = mix(colour, colour * vec3(0.7, 0.78, 0.62), smoothstep(0.6, 0.85, broad.b) * 0.4);
      facing = normalize(facing + (fine.rgb - 0.5) * (0.12 + 0.4 * off) * grainFade);
      shine = 0.1;
    } else if (vKind > 34.5) {
      // Slats of a roller shutter, one above the other, with a little dirt.
      float slat = fract(vSheet.y / 0.115);
      float close = clamp(1.6 - pixel.y / 0.115 * 1.7, 0.0, 1.0);
      colour *= mix(0.78, 0.5 + 0.6 * smoothstep(0.02, 0.3, slat) * (1.0 - 0.35 * smoothstep(0.55, 1.0, slat)), close);
      colour *= 0.86 + 0.2 * wear;
      colour *= 1.0 - 0.34 * smoothstep(0.66, 0.82, fine.b) * grainFade;
      shine = 0.24;
      polish = 24.0;
    } else if (vKind > 33.5) {
      // Plain square floor tiles, each a little its own shade, with dark joints.
      vec2 tile = vSheet / 0.62;
      vec2 tilePixel = pixel / 0.62;
      float seams = max(lineAt(tile.x, 0.035, tilePixel.x), lineAt(tile.y, 0.035, tilePixel.y));
      colour *= 0.84 + 0.22 * chance(floor(tile) + 7.0);
      colour *= 0.8 + 0.28 * wear;
      colour *= 1.0 - 0.3 * smoothstep(0.62, 0.84, fine.b) * grainFade;
      colour *= 1.0 - 0.6 * seams;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.05 * grainFade);
      shine = 0.5;
      mirror = 0.04;
      polish = 34.0;
    } else if (vKind > 32.5) {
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
      // White threads that hang close together.
      float threads = texture2D(uWear, vec2(vSheet.y / 60.0, vSheet.x / 1.6)).g;
      float close = clamp(1.5 - pixel.x * 12.0, 0.0, 1.0);
      if (threads < 0.4 * close) {
        discard;
      }
      colour *= 0.55 + 0.8 * threads;
      through = 0.35;
      shine = 0.16;
    }

    // Years of weather over all of it but leaves, panes and lamps: broad stains, runs of
    // rain down the walls, dirt where little light gets, and wet patches on the floors.
    float isOld = 1.0 - step(3.5, vKind) * step(vKind, 4.5) - step(7.5, vKind) * step(vKind, 8.5) - step(18.5, vKind) * step(vKind, 19.5) - step(32.5, vKind) * step(vKind, 33.5) - step(37.5, vKind) * step(vKind, 38.5);
    // The stones and hedges of the Courtyard are new and clean, and so are the painted
    // plates and floors of the Hangar.
    isOld *= 1.0 - 0.8 * step(49.5, vKind) * step(vKind, 64.5) - 0.72 * step(67.5, vKind) * step(vKind, 69.5);
    vec2 across = vec2(vPlace.x + vPlace.z, vPlace.y);
    if (abs(facing.y) > 0.6) {
      across = vPlace.xz;
    }
    vec4 stains = texture2D(uWear, across / 7.3 + 0.23);
    vec4 specks = texture2D(uWear, across.yx / 1.9 + 0.57);
    float isWall = 1.0 - smoothstep(0.4, 0.7, abs(facing.y));
    float runs2 = texture2D(uWear, vec2(across.x / 2.3, across.y / 17.0)).g;
    float dirt = smoothstep(0.4, 0.78, stains.r * 0.62 + stains.b * 0.4 + (specks.a - 0.5) * 0.25);
    dirt = max(dirt, isWall * smoothstep(0.46, 0.74, runs2 + (stains.g - 0.5) * 0.3));
    dirt = clamp(dirt + (1.0 - seen) * 0.24, 0.0, 1.0) * isOld;
    colour *= mix(vec3(1.0), vec3(0.4, 0.395, 0.385), dirt * uAge);
    colour *= 1.0 - 0.22 * isOld * smoothstep(0.52, 0.72, specks.b) * grainFade;
    float wet = isOld * smoothstep(0.8, 0.95, facing.y) * smoothstep(0.5, 0.6, texture2D(uWear, vPlace.xz / 19.0 + 0.4).r + (stains.a - 0.5) * 0.16);
    colour *= 1.0 - 0.34 * wet;
    shine = mix(shine, 2.6, wet);
    polish = mix(polish, 110.0, wet);
    mirror = mix(mirror, 0.42, wet);
    facing = normalize(mix(facing, vec3(0.0, 1.0, 0.0), wet * 0.8));

    // The sky above, warm light off the stone below, and only a little indoors: there the
    // day that comes in is lifted, as if it bounced off the floor and the walls.
    vec3 light = mix(vec3(0.15, 0.138, 0.135), vec3(0.27, 0.34, 0.5), facing.y * 0.5 + 0.5);
    light += vec3(0.09, 0.075, 0.06) * max(dot(facing, vec3(SUN.x, 0.0, SUN.z)), 0.0);
    float day = seen * (1.45 - 0.45 * seen) * mix(open, 1.0, 0.4);
    float shaded = bazaarShade(vPlace) * (1.0 - through);
    day *= 1.0 - 0.36 * shaded;
    light = light * day * (1.0 + 0.4 * smoothstep(0.5, 0.95, seen)) + vec3(0.1, 0.095, 0.1) * (0.72 + 0.28 * facing.y);
    light += bounced * seen * vec3(0.36, 0.33, 0.335) * (1.0 - 0.4 * facing.y);
    vec3 gleam = vec3(0.0);
    vec3 SUNLIGHT = vec3(2.7, 2.34, 1.84) * mix(vec3(1.0), vec3(0.115, 0.1, 0.09) + vec3(0.42, 0.34, 0.25) * sunStrips(vPlace), shaded);
    float key = dot(facing, SUN);
    float soft = max(key, 0.0) + through * max(-key, 0.0) * 0.6;
    if (soft > 0.0) {
      float lit = shadowAt(vPlace, facing * sign(key + 0.0000001));
      light += SUNLIGHT * soft * lit;
      gleam += SUNLIGHT * pow(max(dot(facing, normalize(SUN + way)), 0.0), polish) * lit * shine * step(0.0, key);
    }
    // The nearest lamps say from which side their light comes.
    float slanted = 0.03;
    float whole = 0.05;
    for (int index = 0; index < LAMPS; index++) {
      vec3 toLamp = uLamps[index].xyz - vPlace;
      float distance2 = dot(toLamp, toLamp);
      float reach = uLamps[index].w;
      float edge = max(1.0 - distance2 / (reach * reach), 0.0);
      if (edge > 0.0) {
        vec3 lampWay = toLamp / sqrt(distance2 + 0.0001);
        float slant = max(dot(facing, lampWay) * 0.84 + 0.16, 0.0);
        float strength = edge * edge / (1.0 + distance2 * 0.07);
        slanted += slant * strength * uLampTints[index].g;
        whole += strength * uLampTints[index].g;
        gleam += uLampTints[index] * pow(max(dot(facing, normalize(lampWay + way)), 0.0), polish) * strength * shine * clamp(dot(lamps, vec3(1.2)) / max(strength * dot(uLampTints[index], vec3(1.0)), 0.01), 0.0, 1.0);
      }
    }
    light += lamps * slanted / whole * 1.3;
    vec3 result = colour * light + gleam * 0.12 * (0.4 + fine.g);
    if (mirror > 0.0) {
      vec3 bounce = reflect(-way, facing);
      float edge = 1.0 - max(dot(facing, way), 0.0);
      float amount = mirror * (0.12 + 0.88 * edge * edge * edge);
      result = mix(result, skyLight(bounce, 3.0) * (0.02 + 0.84 * day) + lamps * 0.05, amount);
    }
    // Mist in a room: how much of each lamp's light the air on the way sends back here.
    if (uMist > 0.0) {
      vec3 lit = vec3(0.0);
      for (int index = 0; index < LAMPS; index++) {
        vec3 fromLamp = cameraPosition - uLamps[index].xyz;
        float along = -dot(way, fromLamp);
        float beside = sqrt(max(dot(fromLamp, fromLamp) - along * along, 0.5));
        lit += uLampTints[index] * (atan((along + far) / beside) - atan(along / beside)) / beside;
      }
      result = result * exp(-far * uMist * 0.7) + lit * uMist;
    }
    // Mist over the City: the lower and the farther, the more.
    float low = exp(-max(vPlace.y - ${real(LEVELS.ground + 60)}, 0.0) / 62.0);
    float haze = 1.0 - exp(-far / 5200.0 - low * 0.5);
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
    if (abs(vKind - 8.0) < 0.5 && fract(sin(dot(floor(vSheet / 0.24), vec2(12.99, 78.23))) * 43758.5) > 0.62) {
      discard;
    }
    if (abs(vKind - 13.0) < 0.5 || abs(vKind - 65.0) < 0.5) {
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
  varying vec3 vWay;
  ${SKY}
  void main() {
    vec3 way = normalize(vWay);
    vec3 light = skyLight(way, 0.0);
    float aside = sqrt(max(1.0 - dot(way, ${vector(unit(SUN_WAY))}), 0.0) * 2.0);
    light += vec3(16.0, 14.0, 11.0) * smoothstep(0.026, 0.014, aside) + vec3(0.9, 0.84, 0.84) * exp(-aside * 13.0) * 0.6;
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
    if (vKind > 2.5) {
      // The Traveler: a smooth pale ball with a few small scars. The sun stands behind it on
      // the right, so that only that side is lit and the rest is as blue as the air. The wear
      // is laid on from two sides, so that there is no seam.
      vec3 ball = normalize(vPlace - ${vector(TRAVELER.at)});
      vec2 shares = abs(ball.xz) / max(abs(ball.x) + abs(ball.z), 0.001);
      vec4 broad = texture2D(uWear, ball.zy * vec2(0.3, 0.7)) * shares.x + texture2D(uWear, ball.xy * vec2(0.3, 0.7) + 0.37) * shares.y;
      vec4 fine = texture2D(uWear, ball.zy * 1.7) * shares.x + texture2D(uWear, ball.xy * 1.7 + 0.61) * shares.y;
      vec4 tiny = texture2D(uWear, ball.zy * 5.3) * shares.x + texture2D(uWear, ball.xy * 5.3 + 0.23) * shares.y;
      vec3 base = vec3(0.7, 0.66, 0.7) * (0.93 + 0.1 * broad.g + 0.06 * fine.r);
      // Small dark specks in loose groups, and one long scar low on the right.
      float specks = smoothstep(0.7, 0.8, texture2D(uWear, ball.xy * mat2(2.9, 1.7, -1.7, 2.9)).r * 0.7 + tiny.r * 0.35) * smoothstep(0.3, -0.2, ball.y) * smoothstep(0.45, 0.6, texture2D(uWear, ball.yx * 0.8 + 0.2).g);
      vec3 scarFrom = vec3(-0.79, -0.24, -0.56);
      vec3 scarAlong = vec3(0.17, -0.43, 0.02);
      float share = clamp(dot(ball - scarFrom, scarAlong) / dot(scarAlong, scarAlong), 0.0, 1.0);
      float aside = length(ball - scarFrom - scarAlong * share) + (fine.g - 0.5) * 0.02;
      float scar = smoothstep(0.03, 0.01, aside) * (0.45 + 0.55 * smoothstep(0.35, 0.6, tiny.g));
      base = mix(base, vec3(0.13, 0.17, 0.26), clamp(specks * 0.2 + scar * 0.75, 0.0, 0.8));
      // Its light comes a little more from the front than the sun itself stands.
      float key = smoothstep(-0.2, 0.96, dot(facing, normalize(vec3(-0.66, 0.6, -0.34))));
      result = base * (mix(vec3(0.115, 0.18, 0.31), vec3(0.17, 0.25, 0.46), facing.y * 0.5 + 0.5) + vec3(0.72, 0.6, 0.6) * key * key);
      // The haze takes its foot, and flat clouds lie before that.
      float edge = 1.0 - max(dot(facing, way), 0.0);
      result = mix(result, airLight(-way), 0.06 + 0.12 * edge * edge * edge + 0.4 * smoothstep(-0.45, -1.0, ball.y));
      float bank = texture2D(uWear, vec2((ball.x - ball.z) * 0.13 + uSeconds * 0.0002, ball.y * 1.1)).r;
      float height = ball.y + 1.0;
      result = mix(result, vec3(0.34, 0.39, 0.55), smoothstep(0.3, 0.75, bank + smoothstep(0.32, 0.02, height) * 0.5) * smoothstep(0.42, 0.08, height) * 0.9);
      gl_FragColor = vec4(result, 1.0);
      return;
    }
    vec3 light = mix(vec3(0.22, 0.24, 0.29), vec3(0.36, 0.45, 0.6), facing.y * 0.5 + 0.5) + vec3(2.3, 1.95, 1.5) * max(dot(facing, SUN), 0.0);
    if (vKind > 1.5) {
      // Alpha is how much of a wall is windows. By day those are dark and bluish. What
      // has none is plain stone in courses, stained from above.
      float isWall = step(abs(facing.y), 0.5);
      vec2 floors = vec2(dot(vPlace.xz, normalize(vec2(-facing.z, facing.x) + vec2(0.00001))) / 3.4, vPlace.y / 4.0);
      vec2 inFloor = abs(fract(floors) - 0.5);
      float clear = clamp(1.4 - max(fwidth(floors.x), fwidth(floors.y)) * 1.6, 0.0, 1.0);
      float pane = mix(0.4, step(inFloor.x, 0.32) * step(inFloor.y, 0.3), clear) * vPaint.a * isWall;
      vec4 stain = texture2D(uWear, vec2(floors.x / 30.0, vPlace.y / 420.0));
      float course = smoothstep(0.06, 0.0, abs(fract(vPlace.y / 26.0) - 0.5) - 0.02) * clamp(1.4 - fwidth(vPlace.y / 26.0) * 5.0, 0.0, 1.0);
      result = vPaint.rgb * vPaint.rgb * light * 0.72 * (0.78 + 0.4 * stain.r);
      result *= 1.0 - (1.0 - vPaint.a) * isWall * (0.24 * course + 0.3 * smoothstep(0.4, 0.8, stain.g));
      result = mix(result, vec3(0.1, 0.14, 0.2) * (0.6 + 0.5 * stain.b), pane * 0.62);
      haze = 1.0 - exp(-far / 3300.0);
    } else if (vKind > 0.5) {
      // Rock and snow, bare where it is steep.
      // The grain comes from three sides, so that nothing is drawn out on steep faces.
      vec3 sides = facing * facing;
      vec4 grain = texture2D(uWear, vPlace.xz / 900.0) * sides.y + texture2D(uWear, vPlace.zy / 900.0) * sides.x + texture2D(uWear, vPlace.xy / 900.0) * sides.z;
      vec4 small = texture2D(uWear, vPlace.xz / 170.0) * sides.y + texture2D(uWear, vPlace.zy / 170.0) * sides.x + texture2D(uWear, vPlace.xy / 170.0) * sides.z;
      vec4 broad = texture2D(uWear, vPlace.zx / 3100.0);
      facing = normalize(facing + (grain.rgb - 0.5) * 1.1 + (small.rgb - 0.5) * 0.7 * clamp(1.6 - far / 5000.0, 0.0, 1.0));
      light = mix(vec3(0.24, 0.29, 0.38), vec3(0.38, 0.47, 0.64), facing.y * 0.5 + 0.5) + vec3(2.7, 2.3, 1.75) * max(dot(facing, SUN), 0.0);
      // Steep gullies run down the slopes: dark in the rock, white where snow slid into them.
      float gully = texture2D(uWear, vec2((vPlace.x + vPlace.z * 0.4) / 640.0, vPlace.y / 3600.0 + 0.3)).g * 0.6 + texture2D(uWear, vec2((vPlace.x - vPlace.z * 0.3) / 230.0, vPlace.y / 1500.0)).b * 0.4;
      float snow = smoothstep(0.7, 0.84, facing.y + (gully - 0.5) * 0.9 + (grain.b - 0.5) * 0.5 + (broad.g - 0.4) * 0.3) * smoothstep(220.0, 760.0, vPlace.y + broad.r * 500.0);
      vec3 rock = mix(vec3(0.045, 0.058, 0.085), vec3(0.11, 0.115, 0.135), grain.r);
      // Paler and darker stone, and dark woods on the lower slopes that thin out upwards.
      rock *= (0.66 + 0.5 * small.g) * clamp(1.75 - 1.7 * gully, 0.35, 1.4);
      float woods = smoothstep(260.0, -160.0, vPlace.y + (broad.g - 0.4) * 420.0 + (small.r - 0.5) * 300.0) * smoothstep(0.45, 0.7, facing.y + 0.2);
      rock = mix(rock, mix(vec3(0.02, 0.036, 0.026), vec3(0.06, 0.075, 0.045), small.b), woods);
      float close = clamp(1.5 - far / 2200.0, 0.0, 1.0);
      rock *= 1.0 + (texture2D(uWear, vPlace.xz / 46.0).b - 0.5) * 1.1 * close;
      // The floor of the valley: bare brown and grey green land, with fields of old snow in
      // the hollows and a pale river plain, broader the farther one looks.
      float plain = smoothstep(-40.0, -210.0, vPlace.y) * smoothstep(0.55, 0.85, facing.y + 0.1);
      vec4 fields = texture2D(uWear, vPlace.xz / vec2(2300.0, 1500.0) + 0.17);
      vec3 ground = mix(vec3(0.075, 0.07, 0.055), vec3(0.13, 0.13, 0.1), grain.g) * (0.75 + 0.5 * small.r);
      float old = smoothstep(0.53, 0.68, fields.r * 0.5 + grain.b * 0.32 + small.g * 0.2);
      rock = mix(rock, ground, plain);
      snow = max(snow * (1.0 - plain), old * (0.24 + 0.4 * plain) * smoothstep(120.0, -60.0, vPlace.y));
      result = mix(rock, vec3(0.37, 0.42, 0.52), snow) * light;
      haze = 1.0 - exp(-far / 9000.0 - max(330.0 - vPlace.y, 0.0) / 620.0 * smoothstep(500.0, 4200.0, far));
    } else {
      // Streets, roofs, woods and the river. Alpha is how brightly it shines itself.
      vec2 place = (vPlace.xz - vec2(0.0, ${real(WALL.z)})) / 9000.0 + 0.5;
      vec4 city = texture2D(uCity, place);
      vec4 grain = texture2D(uWear, vPlace.xz / 210.0);
      result = city.rgb * city.rgb * light * (0.2 + 0.36 * grain.b);
      result += vec3(0.1, 0.09, 0.07) * city.a * (0.6 + 0.4 * grain.g);
      haze = 1.0 - exp(-far / 3900.0);
    }
    // Low mist drifts over all of it.
    float mist = texture2D(uWear, vPlace.xz / 5200.0 + vec2(uSeconds * 0.0004, 0.0)).r * 0.7 + texture2D(uWear, vPlace.zx / 1700.0 - vec2(uSeconds * 0.0007, 0.0)).r * 0.3;
    // Closer by it is cold and grey, and farther off it takes the colour of the air.
    float low = exp(-max(vPlace.y - ${real(LEVELS.ground + 10)}, 0.0) / 90.0);
    float veil = smoothstep(0.24, 0.6, mist) * low * 0.24;
    // Here and there a white bank lies right on the roofs.
    float banks = texture2D(uWear, vPlace.xz / 2600.0 + vec2(uSeconds * 0.0003, 0.4)).r * 0.65 + texture2D(uWear, vPlace.xz / 640.0 - vec2(uSeconds * 0.0008, 0.0)).r * 0.35;
    result = mix(result, vec3(0.5, 0.54, 0.66), smoothstep(0.56, 0.72, banks) * low * 0.62);
    result = mix(result, mix(vec3(0.38, 0.46, 0.56), airLight(-way), smoothstep(1200.0, 7000.0, far)), veil);
    result = mix(result, airLight(-way), clamp(haze, 0.0, 0.97));
    // Where the land ends it turns into the sky behind it, so that nobody sees an edge.
    float rim = length(vPlace.xz - vec2(0.0, ${real(WALL.z)}));
    float isGone = mix(smoothstep(${real(LAND_FADE[0])}, ${real(LAND_FADE[1])}, rim), smoothstep(${real(PEAK_FADE[0])}, ${real(PEAK_FADE[1])}, rim), step(0.5, vKind));
    result = mix(result, skyLight(-way, 2.0), isGone);
    gl_FragColor = vec4(max(result, vec3(0.0)), 1.0);
  }
`;

// The pale daylight in the doors of the Hangar (tower-two-hangar-glare.js).
// `share` is how thick this sheet may get. A veil outside has 0 for `isHaze`.
const GLARE_VERTEX = `
  attribute float share;
  attribute float isHaze;
  varying vec3 vPlace;
  varying float vShare;
  varying float vHaze;
  void main() {
    vPlace = position;
    vShare = share;
    vHaze = isHaze;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const GLARE_FRAGMENT = `
  varying vec3 vPlace;
  varying float vShare;
  varying float vHaze;
  void main() {
    // Only the way into the hall counts, so that the veil has the same thickness all over.
    float far = abs(cameraPosition.z - vPlace.z);
    // The one before the balcony has a share over 0.75 and is thick from nearby.
    float thick = smoothstep(mix(20.0, -6.0, step(0.75, vShare)), 66.0, far);
    if (vHaze > 0.5) {
      // The haze is thickest before the opening and fades towards the walls and the roof.
      vec2 middle = vec2(${((HANGAR_DOOR.left + HANGAR_DOOR.leaf) / 2 + HANGAR_AT[0]).toFixed(1)}, ${(LEVELS.hangar + 6).toFixed(1)});
      vec2 aside = max(abs(vPlace.xy - middle) - vec2(15.0, 5.0), 0.0) / vec2(17.0, 9.0);
      thick = smoothstep(4.0, 46.0, far) * max(1.0 - dot(aside, aside), 0.0);
    }
    gl_FragColor = vec4(0.82, 0.88, 0.98, clamp(thick * vShare, 0.0, 1.0));
  }
`;

// The soft shine round each lamp, as an upright card a little before it.
const FLARE_VERTEX = `
  attribute vec4 flare;
  attribute vec4 glow;
  uniform float uSeconds;
  varying vec2 vCorner;
  varying vec3 vTint;
  void main() {
    vec3 middle = flare.xyz;
    vec3 toEye = cameraPosition - middle;
    float far = length(toEye);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vCorner = position.xy;
    // A lamp with a glow below 0 blinks slowly.
    float strength = abs(glow.w);
    if (glow.w < 0.0) {
      strength *= 0.55 + 0.45 * sin(uSeconds * 1.6 + middle.z * 0.7 + middle.x);
    }
    vTint = glow.rgb * strength * clamp(far / (flare.w * 2.0) - 0.4, 0.0, 1.0) * clamp(2.0 - far / 160.0, 0.0, 1.0);
    vec3 place = middle + toEye / max(far, 0.01) * min(flare.w * 0.3, far * 0.5) + (right * position.x + up * position.y) * flare.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;
const FLARE_FRAGMENT = `
  varying vec2 vCorner;
  varying vec3 vTint;
  void main() {
    float far = length(vCorner);
    float edge = max(1.0 - far, 0.0);
    float light = exp(-far * far * 60.0) * 1.5 + exp(-far * 5.0) * 0.3;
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
  const { uSky, uWear, uSeconds, uShadow, uShadowInto, uShadowCell, uMarks, uCity, uGrid } = shared;
  return {
    // `lamps` are rows of LAMPS in the plan. Without any the group gets one that is
    // dark, because a list in a shader can't be empty. `mist` is how thick the air is, and
    // `age` how dirty all of it is.
    solidFor(lamps, mist, age) {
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
        uWear, uMarks, uShadow, uShadowInto, uShadowCell, uSky, uSeconds, uGrid, uLamps: { value: new Float32Array(places) }, uLampTints: { value: new Float32Array(tints) }, uMist: { value: mist }, uAge: { value: age },
      }, { side: THREE.DoubleSide });
    },
    shadow: make(SHADOW_VERTEX, SHADOW_FRAGMENT, { uShadowInto }, { side: THREE.DoubleSide }),
    sky: make(SKY_VERTEX, SKY_FRAGMENT, { uSky }, { side: THREE.BackSide, depthWrite: false }),
    far: make(FAR_VERTEX, FAR_FRAGMENT, { uSky, uWear, uCity, uSeconds }, { side: THREE.FrontSide }),
    glare: make(GLARE_VERTEX, GLARE_FRAGMENT, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    flares: make(FLARE_VERTEX, FLARE_FRAGMENT, { uSeconds }, light),
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}
