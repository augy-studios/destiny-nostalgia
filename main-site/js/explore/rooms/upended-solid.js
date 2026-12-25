// Explore: how the solid things of Dominion are painted and lit. Only the shader
// texts; upended-shades.js makes a material of them.
//
// The light comes from five places: a cold one high in the east that throws the
// shadows on the arena, the red shaft in the split block, the pale glow far off,
// and the fire over and under the Upended.
import { AIR, CHANCE, KEY_LIGHT, real, vector } from "./upended-air.js";
import { BLOCK_PICTURE, FLOOR_PICTURE } from "./upended-paint.js";
import { GIANT, LANDING, LONG_STAIRS, PATH_HALF, UPPER } from "./upended-plan.js";

export const SOLID_VERTEX = `
  attribute vec4 look;
  uniform mat4 uShadowWay;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vLook;
  varying vec3 vShadow;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vFacing = mat3(modelMatrix) * normal;
    vLook = look;
    vShadow = (uShadowWay * vec4(place.xyz + vFacing * 0.07, 1.0)).xyz * 0.5 + 0.5;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

export const SOLID_FRAGMENT = `
  uniform sampler2D uLines;
  uniform sampler2D uFloor;
  uniform sampler2D uShadow;
  uniform float uShadowCell;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vLook;
  varying vec3 vShadow;
  const vec3 KEY = ${vector(KEY_LIGHT)};
  ${CHANCE}
  ${AIR}

  float shadowAt(vec2 at, float depth) {
    vec2 packed = texture2D(uShadow, at).xy;
    return step(depth, packed.x + packed.y / 255.0 + 0.0016);
  }
  // How much of the high light gets here, 0 to 1. Only the arena has shadows.
  float keyShare() {
    vec2 edge = abs(vShadow.xy - 0.5);
    if (max(edge.x, edge.y) > 0.495 || vShadow.z > 0.99) {
      return 1.0;
    }
    float sum = 0.0;
    vec2 grain = vec2(chance(gl_FragCoord.xy), chance(gl_FragCoord.yx + 7.0)) - 0.5;
    for (int index = 0; index < SHADOW_TAPS; index++) {
      float turn = float(index) * 2.399963 + grain.x * 2.0;
      float out_ = sqrt((float(index) + 0.5) / float(SHADOW_TAPS)) * 2.1;
      sum += shadowAt(vShadow.xy + vec2(cos(turn), sin(turn)) * out_ * uShadowCell, vShadow.z);
    }
    return sum / float(SHADOW_TAPS);
  }

  // The red shaft as a light: a long lamp in the slit.
  vec3 shaftLight(vec3 place, vec3 facing) {
    vec3 lamp = vec3(0.0, clamp(place.y + 9.0, 24.0, 90.0), -57.0);
    if (place.z < -56.0) {
      lamp.z = clamp(place.z, -80.0, -57.0);
    }
    vec3 toLamp = lamp - place;
    float distance2 = dot(toLamp, toLamp) + 1.0;
    float slant = max(dot(facing, toLamp) / sqrt(distance2) + 0.25, 0.0) / 1.25;
    return vec3(1.0, 0.30, 0.20) * slant / (1.0 + distance2 / 420.0);
  }

  // The fire between the arena and the Upended, and the one over the worm.
  vec3 fireLight(vec3 place, vec3 facing) {
    vec3 light = vec3(0.0);
    vec3 toUpper = vec3(0.0, clamp(place.y, -42.0, -16.0), MIDDLE_Z) - place;
    float upper2 = dot(toUpper, toUpper) + 6.0;
    light += vec3(1.0, 0.36, 0.09) * max(dot(facing, toUpper) / sqrt(upper2) + 0.12, 0.0) / (0.16 + upper2 / 260.0);
    vec3 toLower = vec3(0.0, ${real(GIANT.bottom - 18)}, MIDDLE_Z) - place;
    float lower2 = dot(toLower, toLower) + 30.0;
    light += vec3(1.0, 0.27, 0.05) * max(dot(facing, toLower) / sqrt(lower2) + 0.18, 0.0) / (0.30 + lower2 / 620.0);
    return light;
  }

  // What a smooth surface shows of the room round it.
  vec3 mirrored(vec3 place, vec3 way) {
    vec3 light = skyLight(way, 1.0) * 1.3;
    // The bright slit, as a streak.
    vec2 aside = vec2(place.x, place.z + 60.0);
    float size = max(dot(way.xz, way.xz), 0.0001);
    float along = max(-dot(aside, way.xz) / size, 0.0);
    vec2 nearest = aside + way.xz * along;
    float height = place.y + way.y * along;
    float lit = smoothstep(18.0, 26.0, height) * (1.0 - smoothstep(110.0, 180.0, height));
    light += vec3(1.25, 0.66, 0.46) * lit * exp(-dot(nearest, nearest) * 0.09);
    light += vec3(0.28, 0.04, 0.024) * lit * exp(-dot(nearest, nearest) * 0.006);
    return light;
  }

  void main() {
    int kind = int(vLook.x + 0.5);
    float shade = clamp(vLook.y, 0.0, 1.0);
    vec3 facing = normalize(vFacing);
    vec3 fromEye = vPlace - cameraPosition;
    float far = max(length(fromEye), 0.001);
    vec3 way = fromEye / far;

    // The skin is laid on from the side a face looks to.
    vec3 size = abs(facing);
    vec2 skin = vPlace.xz;
    vec3 across = vec3(1.0, 0.0, 0.0);
    vec3 along = vec3(0.0, 0.0, 1.0);
    if (size.y < 0.6) {
      along = vec3(0.0, 1.0, 0.0);
      if (size.x > size.z) {
        skin = vPlace.zy;
        across = vec3(0.0, 0.0, 1.0);
      } else {
        skin = vPlace.xy;
      }
    }

    // What the surface is made of: its colour, how it shines, and light of its own.
    vec3 colour = vec3(0.4);
    float shine = 0.06;
    float glaze = 0.0;
    vec3 own = vec3(0.0);
    float glint = 0.25 + 1.5 * texture2D(uSkin, skin * 0.27).b * texture2D(uSkin, skin * 0.27).b;
    vec3 skinWide = texture2D(uSkin, skin * 0.031).rgb;
    vec3 skinFine = texture2D(uSkin, skin * 0.27).rgb;

    if (kind == 0 || kind == 13 || kind == 14) {
      // Pale polished stone with faint clouds and thin veins.
      float vein = 1.0 - smoothstep(0.0, 0.07, abs(skinWide.r - 0.5 + (skinFine.r - 0.5) * 0.12));
      colour = vec3(0.172, 0.196, 0.206) * (0.76 + 0.26 * skinWide.r + 0.24 * skinFine.r) * (1.0 - 0.14 * vein);
      // Uneven like hewn marble, so the shine breaks up.
      vec2 hewn = vec2(texture2D(uSkin, skin * 0.115 + vec2(0.006, 0.0)).r, texture2D(uSkin, skin * 0.115 + vec2(0.0, 0.006)).r) - texture2D(uSkin, skin * 0.115).r;
      facing = normalize(facing + (across * hewn.x + along * hewn.y) * 0.75);
      shine = 0.10;
      glaze = 0.55 + 0.45 * smoothstep(0.45, 0.62, texture2D(uSkin, skin * 0.083).r);
      if (kind == 14) {
        colour *= vec3(1.0, 0.86, 0.80);
      }
      if (kind == 13 && facing.y > 0.9 && vPlace.y < ${real(UPPER.height + 1)}) {
        vec2 at = vec2((vPlace.x - ${real(FLOOR_PICTURE.west)}) / ${real(FLOOR_PICTURE.east - FLOOR_PICTURE.west)}, (vPlace.z - ${real(FLOOR_PICTURE.back)}) / ${real(FLOOR_PICTURE.front - FLOOR_PICTURE.back)});
        if (at.y < 1.0 && (vPlace.y < 10.0 || abs(vPlace.x) < 1.0)) {
          vec2 path = texture2D(uFloor, at).rg;
          float inPath = smoothstep(0.35, 0.65, path.r);
          // The floor of a path lies deeper: looked at aslant, its near side hides it.
          vec2 slip = way.xz / max(-way.y, 0.12) * 0.2;
          float deeper = smoothstep(0.35, 0.65, texture2D(uFloor, at + slip / vec2(${real(FLOOR_PICTURE.east - FLOOR_PICTURE.west)}, ${real(FLOOR_PICTURE.front - FLOOR_PICTURE.back)})).r);
          if (way.y > -0.02) {
            deeper = 1.0;
          }
          vec3 sunk = mix(vec3(0.20, 0.21, 0.215), vec3(0.112, 0.082, 0.092) * (0.8 + 0.5 * skinFine.b), deeper);
          colour = mix(colour * (1.0 - 0.22 * path.g * (1.0 - inPath)), sunk, inPath);
          shade *= 1.0 - 0.45 * inPath * (1.0 - path.g * 0.55);
          glaze *= 1.0 - 0.45 * inPath;
        }
      }
      if (kind == 0 && facing.y > 0.5 && abs(vPlace.x) < ${real(PATH_HALF)} && vPlace.z < ${real(LANDING.back + 9)}) {
        // The path carries on down the stairs.
        colour = vec3(0.17, 0.092, 0.092) * (0.7 + 0.6 * skinFine.b);
        shine = 0.2;
      }
      if (vPlace.z < ${real(LONG_STAIRS.front)} && vPlace.z > ${real(LONG_STAIRS.back - 6)} && abs(vPlace.x) < ${real(PATH_HALF)} && vPlace.y > 4.2 && facing.y > -0.1) {
        colour = vec3(0.42, 0.10, 0.075) * (0.6 + 0.8 * skinFine.b);
        own = vec3(0.30, 0.055, 0.03) * skinFine.b * smoothstep(4.0, 17.0, vPlace.y);
      }
    } else if (kind == 1) {
      // The hanging block: dark hammered metal.
      vec2 dent = skin * 0.052;
      float here = texture2D(uSkin, dent).g;
      vec2 slope = vec2(texture2D(uSkin, dent + vec2(0.004, 0.0)).g, texture2D(uSkin, dent + vec2(0.0, 0.004)).g) - here;
      facing = normalize(facing + (across * slope.x + along * slope.y) * 0.95);
      colour = vec3(0.186, 0.196, 0.202) * (0.62 + 0.42 * skinWide.r + 0.34 * here) * (0.9 + 0.2 * skinFine.r);
      shine = 0.22;
      if (vLook.z > 0.0) {
        // Its painted lines: sunk and dark, with old gold left in a few of them.
        vec2 at = vec2(0.5 + clamp(vLook.z / ${real(BLOCK_PICTURE.wide)}, 0.0, 1.0) * 0.5, 0.0);
        float height = vLook.w / ${real(BLOCK_PICTURE.high)};
        if (height > 0.01 && height < 0.99) {
          at.y = (1.0 - height) * 0.5 + 0.5 * step(0.0, vPlace.x);
          vec2 line = texture2D(uLines, at).rg;
          float inLine = smoothstep(0.35, 0.65, line.r);
          float upperEdge = smoothstep(0.35, 0.65, texture2D(uLines, at + vec2(0.0, -0.0022)).r);
          colour = mix(colour * (1.0 + 0.35 * line.g * (1.0 - inLine)), vec3(0.016, 0.013, 0.018), inLine);
          colour += vec3(0.05, 0.048, 0.056) * inLine * (1.0 - upperEdge);
          float gold = step(vLook.w, 23.0) * step(1.5, vLook.z) * smoothstep(0.42, 0.62, texture2D(uSkin, skin * 0.06).r);
          own = vec3(0.36, 0.155, 0.022) * inLine * gold * (0.35 + 0.65 * skinFine.r);
        }
      }
    } else if (kind == 2) {
      // Red glass, lit from within, with dark smoke in it.
      vec3 seen = refract(way, facing, 0.7);
      vec2 inner = skin * 0.17 + vec2(dot(seen, across), dot(seen, along)) * 0.16;
      float smoke = texture2D(uSkin, inner).r;
      float smoke2 = texture2D(uSkin, inner * 2.3 + 0.37).r;
      float dark = smoothstep(0.36, 0.72, smoke * 0.68 + smoke2 * 0.32);
      float rim = 1.0 - max(dot(-way, facing), 0.0);
      own = mix(vec3(0.60, 0.024, 0.011), vec3(0.035, 0.0015, 0.002), dark) * (0.62 + 0.75 * rim * rim);
      own += vec3(0.62, 0.08, 0.03) * smoothstep(0.62, 0.8, smoke2) * (1.0 - dark) * 0.5;
      colour = vec3(0.09, 0.012, 0.010);
      shine = 0.3;
      glaze = 0.7;
    } else if (kind == 3) {
      // The rough, patterned undersides of the floors.
      vec3 plates = texture2D(uSkin, skin * vec2(0.11, 0.16)).rgb;
      colour = vec3(0.150, 0.148, 0.156) * (0.42 + 0.9 * plates.b) * (0.8 + 0.4 * skinWide.r);
      shine = 0.14;
    } else if (kind == 4) {
      // The Upended: black metal in thin layers, and lines of fire.
      vec2 layer = vec2(dot(vPlace.xz, vec2(0.7071, -0.7071) * sign(vPlace.x * (vPlace.z - MIDDLE_Z) + 0.0001)), vPlace.y);
      float layers = texture2D(uSkin, layer * vec2(0.012, 0.055)).b;
      float thin = texture2D(uSkin, layer * vec2(0.02, 0.21)).b;
      colour = vec3(0.150, 0.082, 0.080) * (0.30 + 0.6 * layers + 0.55 * thin) * (0.75 + 0.5 * skinWide.r);
      shine = 0.3;
      if (vLook.z > 0.0) {
        vec2 at = vec2(clamp(vLook.z, 0.002, 0.996) * 0.5, clamp(vLook.w, 0.002, 0.998));
        vec2 line = texture2D(uLines, at).rg;
        float inLine = smoothstep(0.32, 0.62, line.r);
        float live = 0.85 + 0.3 * texture2D(uSkin, vec2(vLook.z * 0.3, vLook.w * 0.8 + uSeconds * 0.012)).r;
        own = vec3(1.55, 0.50, 0.125) * inLine * live + vec3(0.30, 0.032, 0.008) * line.g * line.g * (1.0 - inLine);
        // The foot of the block burns.
        float foot = smoothstep(0.7, 1.05, vLook.w + 0.12 * (texture2D(uSkin, vec2(vLook.z * 0.9, vLook.w * 0.7 + uSeconds * 0.02)).r - 0.5) * 2.0);
        own += vec3(0.75, 0.11, 0.022) * foot * 0.34;
        // The lips of the slit glow.
        own += vec3(0.5, 0.09, 0.016) * smoothstep(0.985, 1.0, vLook.z) * (1.0 - smoothstep(0.0, 0.35, vLook.w));
      } else {
        // Inside, or on the ends: w is 1 at the shaft.
        float inside = clamp(vLook.w, 0.0, 1.0);
        float veins = smoothstep(0.55, 0.9, layers) * 0.6 + 0.2;
        own = vec3(0.42, 0.085, 0.016) * inside * inside * veins * (0.3 + 0.7 * thin);
        float slit = step(abs(vPlace.x), ${real(GIANT.slit + 0.3)}) * step(size.y, 0.5);
        own += vec3(0.75, 0.17, 0.032) * slit * (0.02 + 0.7 * inside * inside * inside) * (0.2 + 0.8 * layers * thin);
      }
    } else if (kind == 5) {
      // The amber floor: an uneven glowing sheet under dark polished glass.
      vec2 slip = way.xz / max(-way.y, 0.15) * 0.35;
      vec2 at = vPlace.xz + slip;
      float coast = texture2D(uSkin, at * 0.026 + 0.12).r + (texture2D(uSkin, at * 0.21).r - 0.5) * 0.22;
      float lit = smoothstep(0.47, 0.5, coast);
      float sheen = texture2D(uSkin, at * 0.07 + vec2(0.4, uSeconds * 0.002)).r;
      float cracks = 1.0 - smoothstep(0.0, 0.05, abs(texture2D(uSkin, at * vec2(0.09, 0.16) + 0.6).r - 0.5));
      own = mix(vec3(0.115, 0.022, 0.008), vec3(0.62, 0.235, 0.085), lit * (0.55 + 0.6 * sheen)) + vec3(0.55, 0.32, 0.14) * cracks * lit * 0.55;
      own *= 0.75;
      colour = vec3(0.10, 0.04, 0.025);
      shine = 0.14;
      glaze = 0.55;
    } else if (kind == 6) {
      // Rust-red stone of the altar and of the slabs behind the light.
      float bands = texture2D(uSkin, vec2(skin.x * 0.05, skin.y * 0.6)).r;
      colour = vec3(0.46, 0.165, 0.085) * (0.72 + 0.35 * skinWide.r + 0.2 * bands);
      shine = 0.12;
      glaze = 0.25;
      if (vPlace.y > ${real(UPPER.height + 4.6)}) {
        own = vec3(0.62, 0.115, 0.040) * (0.35 + 0.65 * smoothstep(20.0, 75.0, vPlace.y)) * (0.8 + 0.4 * bands);
        own += vec3(0.75, 0.32, 0.19) * smoothstep(34.0, 88.0, vPlace.y);
      }
      if (vLook.z > 0.0 && vLook.w > 0.0 && vLook.z < 1.0 && vLook.w < 1.0 && facing.z > 0.9 && vPlace.y < ${real(UPPER.height + 4.6)}) {
        // The picture on the wall: old weapons, cut into the stone.
        vec2 at = vec2((vLook.z - 0.5) * 9.6, (vLook.w - 0.52) * 2.5);
        float cut = 0.0;
        // A long saw-toothed blade on the left, and a slimmer one beside it.
        float teeth = 0.17 * abs(fract(at.x * 1.25) - 0.5) * 4.0 * step(-4.2, at.x) * step(at.x, -1.0);
        cut = max(cut, step(abs(at.y - 0.12) - teeth, 0.2 + 0.05 * sin(at.x * 5.0)) * step(-4.2, at.x) * step(at.x, -0.9));
        cut = max(cut, step(abs(at.y + 0.42) - 0.05 * step(0.5, fract(at.x * 3.0)), 0.1) * step(-2.2, at.x) * step(at.x, 1.3));
        cut = max(cut, step(abs(at.y - 0.05), 0.07) * step(1.5, at.x) * step(at.x, 4.2));
        cut = max(cut, step(length(at - vec2(2.1, 0.5)), 0.19));
        cut = max(cut, step(abs(fract(at.x * 1.6) - 0.5), 0.06) * step(abs(at.y), 0.62) * step(1.6, at.x) * step(at.x, 4.1));
        colour *= 1.0 - 0.72 * cut * (0.7 + 0.3 * skinFine.b);
        own += vec3(0.22, 0.055, 0.018);
      }
    } else if (kind == 7 || kind == 12) {
      // The dark plated walls of the pyramid.
      // Tall panels, each with a tone of its own and its rows across or upright.
      vec2 panel = floor(vec2(skin.x / 7.3 + step(0.5, fract(skin.y / 46.0)) * 0.4, skin.y / 23.0));
      float tone = chance(panel);
      vec2 laid = skin;
      if (chance(panel + 11.0) > 0.78) {
        laid = skin.yx;
      }
      vec2 at = laid * vec2(0.071, 0.135) + tone;
      vec3 plates = texture2D(uSkin, at).rgb;
      float tiny = texture2D(uSkin, laid * vec2(0.37, 0.71) + 0.21).b;
      vec2 part = floor(vec2(skin.x / (1.2 + 3.0 * tone), skin.y / (2.0 + 9.0 * chance(panel + 3.0))));
      float partTone = chance(part + panel * 7.0);
      colour = vec3(0.060, 0.050, 0.055) * (0.66 + 0.22 * plates.b + 0.40 * tiny) * (0.5 + 0.6 * tone + 0.35 * partTone) * (0.75 + 0.5 * skinWide.r);
      shine = 0.35;
      // Neighbouring plates lean a little, so that some catch the light.
      glint = 13.0 * smoothstep(0.45, 0.85, tiny) * smoothstep(0.3, 0.9, partTone) * smoothstep(0.34, 0.6, texture2D(uSkin, skin * 0.016 + 0.4).r);
      if (vPlace.z > 150.0 && abs(vPlace.x) < 11.0) {
        // The two arms are smoother and catch more light.
        colour = vec3(0.150, 0.105, 0.105) * (0.8 + 0.3 * plates.b);
      }
      vec2 lean = vec2(chance(floor(at * vec2(9.0, 32.0))), chance(floor(at * vec2(7.0, 32.0)) + 17.0)) - 0.5;
      facing = normalize(facing + (across * lean.x + along * lean.y) * 0.12 + across * (partTone - 0.5) * 0.12);
      if (kind == 12 && size.y < 0.6) {
        // Rows of tall round-headed slots.
        float slot = vLook.z / 3.6;
        vec2 inSlot = vec2((fract(slot) - 0.5) * 3.6, max(abs(vPlace.y - 14.2) - 4.6, 0.0));
        float hole = 1.0 - smoothstep(0.55, 0.62, length(inSlot));
        float group = step(0.24, fract(floor(slot) / 4.0));
        hole *= group;
        float rim = (1.0 - smoothstep(0.62, 0.74, length(inSlot))) * group - hole;
        colour = mix(colour, vec3(0.008), hole);
        colour += vec3(0.10, 0.03, 0.02) * rim;
        shine *= 1.0 - hole;
        // Upright seams.
        float seam = 1.0 - smoothstep(0.03, 0.16, abs(fract(slot / 4.0) - 0.12) * 14.4);
        colour *= 1.0 - 0.7 * seam * step(abs(vPlace.y - 14.0), 8.6);
      }
    } else if (kind == 8) {
      // Black gloss with a dark red heart.
      colour = vec3(0.020, 0.010, 0.013);
      shine = 0.35;
      glaze = 1.0;
      own = vec3(0.017, 0.0014, 0.0022) * (0.5 + 0.9 * skinWide.r) * shade;
      if (vLook.z > 0.5 && facing.y > 0.9) {
        // The ring on the round plate.
        vec2 at = vec2(vPlace.x, vPlace.z - 31.7);
        float out_ = length(at);
        float ring = smoothstep(1.12, 1.18, out_) * (1.0 - smoothstep(1.86, 1.92, out_));
        ring += (1.0 - smoothstep(0.03, 0.07, abs(out_ - 2.3))) * 0.5;
        colour = mix(colour, vec3(0.19, 0.185, 0.215) * (0.6 + 0.6 * skinFine.r), ring);
        own *= 1.0 - ring;
        glaze = 0.7;
      }
    } else if (kind == 9) {
      // The worm: ridged hide with embers between the ridges.
      float ridge = texture2D(uSkin, vec2(vLook.w * 3.0, vLook.z * 0.36)).r;
      float scales = texture2D(uSkin, vec2(vLook.w * 5.0, vLook.z * 1.1)).g;
      colour = vec3(0.150, 0.112, 0.100) * (0.45 + 0.7 * scales) * (0.6 + 0.8 * ridge);
      shine = 0.35;
      float ember = smoothstep(0.62, 0.86, texture2D(uSkin, vec2(vLook.w * 13.0, vLook.z * 2.6) + 0.3).r * (0.6 + 0.7 * skinWide.r));
      own = vec3(0.75, 0.10, 0.018) * ember * (0.2 + 0.8 * scales) * 0.42 * (1.0 - smoothstep(60.0, 170.0, length(vPlace.xz)));
    } else if (kind == 10) {
      // The four signs of a pillar: raised plates with six sides.
      vec2 at = vec2(vLook.z, vLook.w * 4.0);
      float number = floor(at.y);
      vec2 inPlate = vec2((at.x - 0.5) * 0.92, (fract(at.y) - 0.5) * 0.86);
      vec2 folded = abs(inPlate);
      float six = max(folded.x, folded.x * 0.5 + folded.y * 0.8660254);
      float plate = 1.0 - smoothstep(0.36, 0.375, six);
      float edge_ = (1.0 - smoothstep(0.0, 0.03, abs(six - 0.345)));
      float pick = chance(vec2(number, floor(vPlace.x) + floor(vPlace.z) * 3.0));
      float out_ = length(inPlate);
      float turn = atan(inPlate.y, inPlate.x);
      float sign_ = 1.0 - smoothstep(0.015, 0.03, abs(out_ - 0.15));
      if (pick > 0.66) {
        sign_ = max(sign_, (1.0 - smoothstep(0.0, 0.16, abs(sin(turn * 4.0)))) * step(0.15, out_) * step(out_, 0.27));
      } else if (pick > 0.33) {
        sign_ = max(1.0 - smoothstep(0.015, 0.03, abs(folded.x - 0.09)), 1.0 - smoothstep(0.015, 0.03, abs(folded.y - 0.13))) * step(max(folded.x, folded.y), 0.19);
      } else {
        sign_ = max(sign_, 1.0 - smoothstep(0.05, 0.065, out_));
      }
      colour = vec3(0.30, 0.31, 0.305) * (0.62 + 0.5 * plate) * (1.0 - 0.55 * edge_ * plate);
      colour = mix(colour, vec3(0.52, 0.53, 0.50), sign_ * plate * 0.6);
      own = vec3(0.075, 0.08, 0.072) * plate + vec3(0.12, 0.125, 0.11) * sign_ * plate;
      shine = 0.2;
    } else {
      // Things that only shine: red drops, windows on the Upended, far seams.
      colour = vec3(0.02);
      own = vec3(1.4, 0.10, 0.045);
      if (vPlace.y < -30.0) {
        own = vec3(2.0, 1.0, 0.42);
      }
      if (vPlace.y > 60.0) {
        own = vec3(0.85, 0.34, 0.14) * (0.3 + 0.9 * step(0.45, skinFine.b));
      }
    }

    // The light that falls on it.
    float key = max(dot(facing, KEY), 0.0);
    if (key > 0.0) {
      key *= keyShare();
    }
    // Deep down, and in the far city, little of it is left.
    key *= smoothstep(-90.0, 0.0, vPlace.y) * (1.0 - 0.9 * smoothstep(70.0, 130.0, length(vPlace.xz)));
    if (vPlace.y > 30.0) {
      key *= 0.35;
      if (kind == 7) {
        key *= 0.12;
      }
    }
    // The pale glow only reaches what stands free, not the way in or the depth.
    float free = (1.0 - smoothstep(60.0, 125.0, vPlace.z)) * smoothstep(-130.0, -40.0, vPlace.y);
    vec3 light = vec3(0.92, 1.02, 0.98) * key;
    float open = shade * shade;
    vec3 around = mix(vec3(0.185, 0.190, 0.245), vec3(0.19, 0.20, 0.24), max(facing.y, 0.0));
    around = mix(around, mix(vec3(0.39, 0.054, 0.030), vec3(0.115, 0.080, 0.092), smoothstep(-5.0, 22.0, vPlace.y)), max(-facing.y, 0.0));
    if (vPlace.z > 110.0) {
      // Between the high walls of the way in the air is warm and dim.
      around = vec3(0.340, 0.222, 0.206);
    }
    light += around * (0.35 + 0.65 * open);
    light += vec3(0.40, 0.52, 0.47) * max(dot(facing, SUN), 0.0) * 0.5 * open * free;
    light += shaftLight(vPlace, facing) * 0.46 * (0.4 + 0.6 * open);
    float fireShare = 0.4 + 0.6 * open;
    if (kind == 9) {
      fireShare *= 3.4;
    }
    light += fireLight(vPlace, facing) * fireShare;
    // High up under the ceiling hardly any light is left.
    if (kind == 7 && vPlace.z < 120.0) {
      light *= 1.0 - 0.72 * smoothstep(45.0, 85.0, vPlace.y);
      free *= 1.0 - 0.8 * smoothstep(45.0, 85.0, vPlace.y);
    }
    vec3 seen = colour * light + own;

    // And what it throws back: thin where one looks straight at it.
    float slant = 1.0 - max(dot(-way, facing), 0.0);
    float slant2 = slant * slant;
    float gleam = shine + (1.0 - shine) * slant2 * slant2 * slant * 0.65;
    if (glaze > 0.0) {
      vec3 bounce = reflect(way, facing);
      bounce.y = abs(bounce.y) * sign(facing.y + 0.0001) * step(0.5, size.y) + bounce.y * step(size.y, 0.5);
      seen += mirrored(vPlace, normalize(bounce)) * gleam * glaze * (0.4 + 0.6 * open);
    }
    vec3 half_ = normalize(KEY - way + vec3(0.0, 0.0001, 0.0));
    float spot = max(dot(facing, half_), 0.0);
    spot *= spot;
    spot *= spot;
    spot *= spot;
    spot *= spot;
    spot *= spot;
    seen += vec3(0.95, 1.0, 0.98) * spot * shine * key * 3.0;
    vec3 sunHalf = normalize(SUN - way + vec3(0.0, 0.0001, 0.0));
    float sunSpot = max(dot(facing, sunHalf), 0.0);
    sunSpot *= sunSpot;
    sunSpot *= sunSpot;
    sunSpot *= sunSpot;
    sunSpot *= sunSpot;
    seen += vec3(0.42, 0.56, 0.52) * sunSpot * shine * 0.9 * open * free;
    vec3 toShaft = vec3(0.0, clamp(vPlace.y * 0.5 + cameraPosition.y * 0.5, 20.0, 120.0), -57.0) - vPlace;
    vec3 shaftHalf = normalize(toShaft / max(length(toShaft), 0.01) - way + vec3(0.0, 0.0001, 0.0));
    float shaftSpot = max(dot(facing, shaftHalf), 0.0);
    shaftSpot *= shaftSpot;
    shaftSpot *= shaftSpot;
    shaftSpot *= shaftSpot;
    shaftSpot *= shaftSpot;
    seen += vec3(0.80, 0.30, 0.20) * shaftSpot * shine * 0.75 * open * step(-20.0, vPlace.y) * glint;
    gl_FragColor = vec4(max(air(seen, cameraPosition, way, far), vec3(0.0)), 1.0);
  }
`;
