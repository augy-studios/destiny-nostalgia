// Explore: how the Morning Star is painted. Only the shader texts and materials;
// the meshes are made in spacewalk.js.
//
// One material paints all metal. Which seams, holes or cells a face has comes from
// its kind (KINDS in spacewalk-welder.js) and its place on the sheet in metres. The
// station stands still, so its shadows are drawn once, while the place loads.
import { EUROPA, HAZE_WAY, JUPITER, KEY_WAY, RING, SUN_WAY, unit } from "./spacewalk-plan.js";

// A number as GLSL wants it, always with a point.
export function real(value) {
  return value.toFixed(6);
}

function vector(way) {
  return `vec3(${way.map(real).join(", ")})`;
}

// How far the pictures of the two worlds reach, as tan(a quarter of the angle).
export const EUROPA_REACH = Math.tan((EUROPA.angle + 0.16) / 2);
export const JUPITER_REACH = Math.tan((JUPITER.angle + 0.03) / 2);

// The ways across and up in the picture of a world.
export function sidesOf(way) {
  const [x, y, z] = unit(way);
  const across = unit([-z, 0, x]);
  const up = [across[1] * z - across[2] * y, across[2] * x - across[0] * z, across[0] * y - across[1] * x];
  return { middle: [x, y, z], across, up };
}

// The sky: the painted stars' dust all round, and the two worlds before it.
export const SKY = `
  uniform sampler2D uDust;
  uniform sampler2D uEuropa;
  uniform sampler2D uJupiter;
  vec4 worldLight(sampler2D picture, vec3 way, vec3 middle, vec3 across, vec3 up, float reach) {
    float ahead = dot(way, middle);
    if (ahead < 0.0) {
      return vec4(0.0);
    }
    vec2 place = vec2(dot(way, across), dot(way, up)) / (1.0 + ahead) / reach;
    if (dot(place, place) > 0.996) {
      return vec4(0.0);
    }
    return texture2D(picture, place * 0.5 + 0.5);
  }
  const vec3 EUROPA_WAY = ${vector(unit(EUROPA.way))};
  const float EUROPA_ANGLE = ${real(EUROPA.angle)};
  vec3 skyLight(vec3 way) {
    vec2 round = vec2(atan(way.x, -way.z) / 6.2831853 + 0.5, asin(clamp(way.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    vec3 light = texture2D(uDust, round).rgb * vec3(0.72, 0.62, 0.42);
    float sun = max(dot(way, ${vector(unit(SUN_WAY))}), 0.0);
    float aside = sqrt(max(1.0 - sun, 0.0) * 2.0);
    light += vec3(0.02, 0.05, 0.15) * exp(-aside * 4.2) + vec3(0.5, 0.62, 0.9) * exp(-aside * 20.0) + vec3(9.0, 9.6, 10.0) * smoothstep(0.028, 0.012, aside);
    // The thin air of Europa shines blue on the side of the sun.
    float shine = max(dot(way, ${vector(unit(HAZE_WAY))}), 0.0);
    // It hangs in soft patches.
    float patches = 0.45 + 0.4 * sin(way.x * 5.3 + 1.1) * sin(way.y * 6.1 - 0.6) + 0.35 * sin(way.y * 11.0 + way.x * 7.0) * sin(way.z * 8.0);
    light += vec3(0.043, 0.049, 0.068) * shine * shine * max(patches, 0.0);
    // Dusky smoke hangs on the open side, behind the Ketch.
    light += vec3(0.007, 0.008, 0.014) * smoothstep(0.1, -0.95, way.x) * (0.75 + 0.25 * way.y) * (0.4 + max(patches, 0.0));
    vec4 jupiter = worldLight(uJupiter, way, ${worldWords(JUPITER.way)}, ${real(JUPITER_REACH)});
    light = light * (1.0 - jupiter.a) + jupiter.rgb;
    vec4 europa = worldLight(uEuropa, way, ${worldWords(EUROPA.way)}, ${real(EUROPA_REACH)});
    // It is bright where one sees it through the ring; round that it lies in haze.
    float ahead = (${real(RING.middle[2])} - cameraPosition.z) / min(way.z, -0.0001);
    vec2 across = cameraPosition.xy + way.xy * ahead - vec2(${real(RING.middle[0])}, ${real(RING.middle[1])});
    float hazed = smoothstep(${real(RING.inner * RING.size)}, ${real(RING.outer * RING.size)}, length(across));
    hazed = max(hazed, step(-0.0001, way.z)) * step(${real(RING.middle[2])}, cameraPosition.z);
    float pale = mix(dot(europa.rgb, vec3(0.3, 0.5, 0.2)), 0.24, 0.55);
    vec3 ice = mix(europa.rgb, pale * vec3(1.0, 0.97, 1.14), 0.74) * 1.5;
    // Its edge is one thin bright line, blue as the air there.
    float edge = acos(clamp(dot(way, EUROPA_WAY), -1.0, 1.0)) - EUROPA_ANGLE;
    ice += vec3(0.1, 0.13, 0.5) * exp(-max(-edge, 0.0) * 26.0);
    light += vec3(0.12, 0.16, 0.62) * exp(-abs(edge) * 70.0) * (1.0 - hazed);
    ice = mix(ice, light * 0.94 + ice * vec3(0.022, 0.026, 0.04), hazed);
    return light * (1.0 - europa.a) + ice * mix(1.0, europa.a, step(europa.a, 0.999));
  }
`;

function worldWords(way) {
  const { middle, across, up } = sidesOf(way);
  return `${vector(middle)}, ${vector(across)}, ${vector(up)}`;
}

const METAL_VERTEX = `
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
    // Lamps stand on the metal: far away they are pulled a hair nearer, or they flicker.
    if (facing.w > 4.5 && facing.w < 5.5) {
      gl_Position.z -= gl_Position.w * 0.0000005;
    }
  }
`;

const METAL_FRAGMENT = `
  uniform sampler2D uWear;
  uniform sampler2D uShadow;
  uniform mat4 uShadowInto;
  uniform vec2 uShadowCell;
  uniform vec4 uLamps[LAMPS];
  uniform vec3 uLampTints[LAMPS];
  uniform vec3 uAir;
  uniform vec4 uFog;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec2 vSheet;
  varying vec4 vPaint;
  flat varying float vKind;
  const vec3 KEY = ${vector(unit(KEY_WAY))};
  const vec3 SUN = ${vector(unit(SUN_WAY))};
  const vec3 TO_EUROPA = ${vector(unit(EUROPA.way))};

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
  // How much of the key light comes through, from nine looks at the picture of
  // what the light sees.
  float shadowAt(vec3 place, vec3 facing) {
    vec4 seen = uShadowInto * vec4(place + facing * 0.22, 1.0);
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
      sum += step(spot.z - 0.0012, depthAt((cell + at + 0.5) * uShadowCell)) * weight.x * weight.y;
    }
    float whole = float(SHADOW_LOOKS - 1);
    return clamp(sum / (whole * whole), 0.0, 1.0);
  }

  void main() {
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    vec3 way = toEye / max(far, 0.001);
    vec3 facing = normalize(vFacing);
    // Everything can be seen from both sides: the side one looks at counts.
    vec3 flatFacing = cross(dFdx(vPlace), dFdy(vPlace));
    flatFacing *= sign(dot(flatFacing, way) + 0.0000001);
    if (dot(facing, flatFacing) < 0.0) {
      facing = -facing;
    }
    vec3 colour = vPaint.rgb * vPaint.rgb;
    float open = vPaint.a;
    vec2 pixel = max(fwidth(vSheet), vec2(0.00001));
    float grainFade = clamp(1.6 - max(pixel.x, pixel.y) * 6.0, 0.0, 1.0);
    float shine = 0.35;
    float polish = 24.0;
    float mirror = 1.0;

    if (vKind > 4.5 && vKind < 5.5) {
      // A lamp: its colour is how it shines, its openness how strongly.
      vec3 light = colour * open * open * 7.5;
      light += open * open * 1.6 * colour.g * vec3(0.5, 1.0, 0.94);
      gl_FragColor = vec4(light, 1.0);
      return;
    }
    vec4 broad = texture2D(uWear, vSheet / 11.0 + vPlace.zy * 0.013);
    vec4 fine = texture2D(uWear, vSheet.yx / 2.7 + 0.31);
    float wear = broad.r;
    if (vKind < 0.5) {
      // Hull plates in rows, each row shifted, each plate a little its own shade.
      vec2 plate = vSheet / vec2(2.6, 7.4);
      plate.y += 0.5 * step(0.5, fract(floor(plate.x) * 0.5)) + 0.23 * floor(plate.x);
      vec2 platePixel = pixel / vec2(2.6, 7.4);
      float tone = chance(floor(plate) + 7.0);
      float seams = max(lineAt(plate.x, 0.0105, platePixel.x), lineAt(plate.y, 0.0042, platePixel.y));
      float edge = max(lineAt(plate.x + 0.01, 0.009, platePixel.x), lineAt(plate.y + 0.0035, 0.0034, platePixel.y));
      vec2 rivet = abs(fract(vec2(vSheet.x / 0.19, vSheet.y / 0.21)) - 0.5);
      float nearSeam = lineAt(plate.x + 0.03, 0.036, platePixel.x);
      float rivets = smoothstep(0.24, 0.14, length(rivet)) * nearSeam * clamp(1.4 - pixel.x * 60.0, 0.0, 1.0);
      colour *= 0.92 + tone * 0.1;
      colour *= 0.88 + wear * 0.17;
      colour *= 1.0 - 0.12 * smoothstep(0.5, 0.8, broad.g) * grainFade;
      // Paint has come off in short dashes along some seams, and little else.
      float worn = smoothstep(0.62, 0.7, fine.b) * smoothstep(0.52, 0.74, broad.r) * lineAt(plate.x + 0.05, 0.09, platePixel.x);
      worn = max(worn, smoothstep(0.79, 0.84, fine.b) * smoothstep(0.65, 0.85, broad.r) * 0.2);
      colour = mix(colour, colour * 0.3, worn * 0.5 * grainFade);
      colour *= 1.0 - 0.72 * seams + 0.16 * edge;
      colour *= 1.0 - rivets * 0.4;
      shine = 0.3 + fine.g * 0.2;
      polish = 18.0;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.05 * grainFade);
    } else if (vKind > 13.5) {
      // Smooth paint in big plates with thin seams, that gleams under the lamps.
      vec2 plate = vSheet / vec2(4.6, 7.8);
      plate.y += 0.37 * floor(plate.x);
      vec2 platePixel = pixel / vec2(4.6, 7.8);
      float seams = max(lineAt(plate.x, 0.006, platePixel.x), lineAt(plate.y, 0.0036, platePixel.y));
      colour *= 0.96 + 0.05 * chance(floor(plate) + 5.0);
      colour *= 0.9 + 0.12 * wear;
      // Thin scratches, and a stencil of little dots here and there.
      colour *= 1.0 - 0.1 * smoothstep(0.52, 0.8, fine.g) * grainFade;
      vec2 dot2 = abs(fract(vSheet / 0.13) - 0.5);
      vec2 patch2 = floor(vSheet / vec2(0.78, 0.39));
      float isDotted = step(0.988, chance(patch2 + 3.0)) * clamp(1.5 - pixel.x * 40.0, 0.0, 1.0);
      colour *= 1.0 - 0.7 * isDotted * smoothstep(0.34, 0.26, max(dot2.x, dot2.y));
      colour *= 1.0 - 0.6 * seams;
      shine = 0.8;
      polish = 40.0;
      mirror = 4.0;
      if (vKind > 14.5) {
        // White paint that has seen much weather: broad dull clouds, and streaks
        // that ran down.
        float cloud = texture2D(uWear, vPlace.zy / vec2(37.0, 25.0) + vPlace.x * 0.011).r;
        float streak = texture2D(uWear, vec2(vPlace.z / 19.0 + vPlace.x * 0.05, vPlace.y / 90.0)).g;
        colour *= mix(0.5, 1.1, smoothstep(0.12, 0.8, cloud));
        colour *= 1.0 - 0.3 * smoothstep(0.46, 0.66, streak);
        colour *= 1.0 - 0.18 * smoothstep(0.62, 0.84, fine.b) * smoothstep(0.35, 0.7, broad.r) * grainFade;
        shine = 0.55;
        polish = 22.0;
        mirror = 2.0;
      }
      facing = normalize(facing + (fine.rgb - 0.5) * 0.03 * grainFade);
    } else if (vKind < 1.5) {
      colour *= 0.62 + wear * 0.8;
      colour = mix(colour, colour * 0.25, smoothstep(0.66, 0.78, fine.b) * 0.6 * grainFade);
      colour = mix(colour, colour * 1.7 + 0.012, smoothstep(0.64, 0.8, fine.b) * 0.4 * grainFade);
      shine = 0.5;
      polish = 30.0;
      facing = normalize(facing + (fine.rgb - 0.5) * 0.1 * grainFade);
    } else if (vKind < 2.5) {
      // A long dark panel: small cells with a yellow frame and a yellow middle bar.
      vec2 cells = lineCells(vSheet, pixel, vec2(0.21, 0.206), 0.09);
      float frame = max(lineAt(vSheet.x / 5.3, 0.028, pixel.x / 5.3), lineAt(vSheet.y / 1.24, 0.12, pixel.y / 1.24));
      colour = mix(vec3(0.004, 0.0045, 0.008) * (0.7 + chance(floor(vSheet / 0.21))), vec3(0.03, 0.028, 0.022), cells.x);
      colour = mix(colour, vec3(0.3, 0.2, 0.03), frame * 0.9);
      shine = 0.9 * (1.0 - frame);
      polish = 60.0;
    } else if (vKind < 3.5) {
      // Rows of long slits through the floor, and plain strips between the plates.
      vec2 slit = vSheet / vec2(0.62, 0.17);
      vec2 slitPixel = pixel / vec2(0.62, 0.17);
      float shut = max(lineAt(slit.x, 0.24, slitPixel.x), lineAt(slit.y, 0.46, slitPixel.y));
      shut = max(shut, max(lineAt(vSheet.x / 1.86, 0.17, pixel.x / 1.86), lineAt(vSheet.y / 2.72, 0.1, pixel.y / 2.72)));
      float blur = clamp(max(slitPixel.x, slitPixel.y) * 1.3 - 0.35, 0.0, 1.0);
      if (mix(shut, 1.0, blur) < 0.5) {
        discard;
      }
      colour *= mix(0.75 + 0.45 * wear, 0.55, blur);
      shine = 0.6;
    } else if (vKind < 4.5) {
      // A net of wires in three directions, all its holes triangles.
      vec3 net = vec3(vSheet.x + vSheet.y * 0.57735, vSheet.x - vSheet.y * 0.57735, vSheet.y * 1.1547) / 0.34;
      vec3 netPixel = fwidth(net);
      float wire = max(max(lineAt(net.x, 0.17, netPixel.x), lineAt(net.y, 0.17, netPixel.y)), lineAt(net.z, 0.17, netPixel.z));
      wire = max(wire, max(lineAt(vSheet.x / 3.6, 0.05, pixel.x / 3.6), lineAt(vSheet.y / 3.6, 0.05, pixel.y / 3.6)));
      float blur = clamp(max(netPixel.x, max(netPixel.y, netPixel.z)) * 1.2 - 0.3, 0.0, 1.0);
      if (mix(wire, 1.0, blur) < 0.5) {
        discard;
      }
      colour *= mix(0.8 + 0.5 * wear, 0.42, blur);
      shine = 0.7;
    } else if (vKind < 6.5) {
      // Ribbed metal: long ridges side by side.
      float ridge = vSheet.y / 0.62;
      float across = fract(ridge);
      float ridgeFade = clamp(1.3 - fwidth(ridge) * 1.6, 0.0, 1.0);
      float groove = smoothstep(0.0, 0.12, across) * smoothstep(0.56, 0.44, across);
      colour *= mix(0.72, 0.42 + 0.75 * groove, ridgeFade) * (0.7 + wear * 0.6);
      colour *= 1.0 - 0.5 * lineAt(vSheet.x / 3.4, 0.03, pixel.x / 3.4);
    } else if (vKind < 7.5) {
      // Small square studs in rows, worn bright on top.
      vec2 stud = abs(fract(vSheet / 0.36) - 0.5);
      float isStud = smoothstep(0.42, 0.42 - max(0.06, pixel.x * 3.0), max(stud.x, stud.y) + 0.35 * max(stud.x + stud.y - 0.72, 0.0));
      float hollow = smoothstep(0.24, 0.3, max(stud.x, stud.y));
      float studFade = clamp(1.5 - max(pixel.x, pixel.y) * 5.0, 0.0, 1.0);
      colour *= mix(0.75, 0.18 + isStud * (0.55 + 0.75 * hollow), studFade) * (0.7 + 0.6 * wear);
      shine = 0.6;
    } else if (vKind < 8.5) {
      // Blue sun cells in a pale frame, some of them darker.
      vec2 cells = lineCells(vSheet, pixel, vec2(2.33, 2.57), 0.05);
      vec2 small = lineCells(vSheet, pixel, vec2(0.58, 0.64), 0.06);
      colour *= 0.55 + 0.7 * chance(floor(vSheet / vec2(2.33, 2.57)) + 3.0) + 0.3 * wear;
      colour = mix(colour, colour * 1.7, small.x * 0.5);
      colour = mix(colour, vec3(0.2, 0.21, 0.24), cells.x * 0.8);
      shine = 1.0;
      polish = 40.0;
    } else if (vKind < 9.5) {
      // Black stripes on yellow.
      float stripe = fract((vSheet.x + vSheet.y) / 0.6);
      float soft = clamp(fwidth(vSheet.x + vSheet.y) / 0.6, 0.02, 0.5);
      colour = mix(colour, vec3(0.006), smoothstep(0.5 - soft, 0.5 + soft, abs(stripe - 0.5) * 2.0)) * (0.5 + 0.7 * wear);
    } else if (vKind > 12.5) {
      // A dark board covered with thin bright lines, some of them red, as the
      // consoles of the station have.
      vec2 cell = vSheet / vec2(0.115, 0.115);
      vec2 cellPixel = fwidth(cell);
      float board = chance(floor(vSheet / 0.92) + 3.0);
      float isUpright = step(0.42, chance(floor(cell / vec2(1.0, 6.0)) + 5.0));
      float line = mix(lineAt(cell.y + 0.5, 0.2, cellPixel.y) * step(0.3, chance(floor(cell / vec2(7.0, 1.0)) + 9.0)), lineAt(cell.x + 0.5, 0.2, cellPixel.x), isUpright);
      line *= step(0.16, chance(floor(cell / vec2(1.0, 4.0)) + 21.0));
      vec3 ink = mix(vec3(0.62, 0.6, 0.72), vec3(1.0, 0.2, 0.12), step(0.93, chance(floor(cell / 3.0))));
      gl_FragColor = vec4(colour * 0.4 + ink * line * open * (0.3 + 0.25 * board), 1.0);
      return;
    } else if (vKind > 11.5) {
      // Rows of short bright slits in a dark wall.
      vec2 slat = vSheet / vec2(0.62, 0.16);
      vec2 slatPixel = pixel / vec2(0.62, 0.16);
      float isOpen = (1.0 - lineAt(slat.x, 0.26, slatPixel.x)) * (1.0 - lineAt(slat.y, 0.62, slatPixel.y));
      float blur = clamp(max(slatPixel.x, slatPixel.y) * 1.2 - 0.3, 0.0, 1.0);
      gl_FragColor = vec4(mix(vec3(0.012), colour * 2.3 * open, mix(isOpen, 0.28, blur)), 1.0);
      return;
    } else if (vKind > 10.5) {
      // White plates with groups of dark slits, broad strips left between them.
      vec2 group = vSheet / vec2(2.6, 2.2);
      vec2 inGroup = fract(group);
      float inside = step(0.1, inGroup.x) * step(inGroup.x, 0.86) * step(0.14, inGroup.y) * step(inGroup.y, 0.86) * step(0.22, chance(floor(group) + 11.0));
      float slit = lineAt(vSheet.x / 0.27, 0.34, pixel.x / 0.27);
      colour *= 0.84 + wear * 0.24;
      colour = mix(colour, vec3(0.012), slit * inside * 0.95);
      float seam = max(lineAt(vSheet.x / 5.2, 0.006, pixel.x / 5.2), lineAt(vSheet.y / 4.4, 0.007, pixel.y / 4.4));
      colour *= 1.0 - 0.7 * seam;
      colour = mix(colour, colour * 0.4, smoothstep(0.7, 0.78, fine.b) * 0.6 * grainFade);
    } else {
      // Boards along the hull with small dents, as under the roof outside.
      float board = vSheet.x / 0.74;
      colour *= 0.82 + 0.26 * chance(vec2(floor(board), 3.0));
      colour *= 1.0 - 0.6 * lineAt(board, 0.05, pixel.x / 0.74);
      colour *= 1.0 - 0.45 * lineAt(vSheet.y / 7.4, 0.007, pixel.y / 7.4);
      colour *= 0.62 + wear * 0.66;
      colour = mix(colour, vec3(0.012), smoothstep(0.78, 0.82, fine.b) * 0.8 * grainFade);
    }

    vec3 gleam = vec3(0.0);
#ifdef IS_INSIDE
    // In a room nothing comes in from outside: a little light of its own, more
    // from above, and the lamps.
    vec3 light = uAir * (0.8 + 0.3 * facing.y);
#else
    // The key light beside Europa, with the shadows of everything that is near.
    vec3 light = vec3(0.013, 0.018, 0.034) * (0.75 + 0.25 * facing.y);
    float key = dot(facing, KEY);
    if (key > 0.0) {
      float lit = min(key * 1.5, 1.0);
      lit *= shadowAt(vPlace, facing);
      // Little of it finds its way in under the ribbed roofs.
      float under = smoothstep(172.0, 180.0, vPlace.z) + smoothstep(-40.0, -48.0, vPlace.z) * smoothstep(-96.0, -88.0, vPlace.z) + smoothstep(-128.0, -136.0, vPlace.z) * smoothstep(-180.0, -170.0, vPlace.z);
      lit *= 1.0 - 0.86 * min(under, 1.0) * smoothstep(11.0, 9.0, vPlace.y) * smoothstep(-17.0, -11.0, vPlace.x) * smoothstep(12.0, 8.0, vPlace.x);
      // In the notch along the white flank only the lamps shine.
      lit *= 1.0 - 0.9 * smoothstep(-178.0, -190.0, vPlace.z) * smoothstep(-330.0, -310.0, vPlace.z) * smoothstep(-7.5, -4.0, vPlace.x) * smoothstep(24.0, 18.0, vPlace.y);
      light += vec3(0.42, 0.45, 0.55) * lit;
      vec3 between = normalize(KEY + way);
      gleam += vec3(0.5, 0.57, 0.8) * pow(max(dot(facing, between), 0.0), polish) * lit * shine;
    }
    // The wide pale face of Europa, which has no hard shadows.
    float fill = max(dot(facing, TO_EUROPA) * 0.6 + 0.4, 0.0);
    light += vec3(0.038, 0.044, 0.072) * fill * fill * 1.5;
    // The sun itself is behind the hull; it reaches the roof, the ring and the far side.
    float inSun = max(smoothstep(14.0, 30.0, vPlace.y - max(0.0, 6.0 - vPlace.x) * 1.4), smoothstep(-431.0, -447.0, vPlace.z));
    inSun = max(inSun, smoothstep(76.0, 84.0, vPlace.x));
    light += vec3(1.25, 1.12, 1.0) * max(dot(facing, SUN), 0.0) * inSun * 0.42;
    gleam += vec3(1.2, 1.1, 1.0) * pow(max(dot(facing, normalize(SUN + way)), 0.0), polish) * inSun * shine * 0.8;
#endif
    light *= open;
    for (int index = 0; index < LAMPS; index++) {
      vec3 toLamp = uLamps[index].xyz - vPlace;
      float distance2 = dot(toLamp, toLamp);
      float reach = uLamps[index].w;
      float edge = max(1.0 - distance2 / (reach * reach), 0.0);
      if (edge > 0.0) {
        vec3 lampWay = toLamp / sqrt(distance2 + 0.0001);
        float slant = max(dot(facing, lampWay) * 0.86 + 0.14, 0.0);
        float strength = edge * edge / (1.0 + distance2 * 0.055);
        light += uLampTints[index] * slant * strength * (0.4 + 0.6 * open);
        gleam += uLampTints[index] * pow(max(dot(facing, normalize(lampWay + way)), 0.0), polish) * strength * shine * 0.7;
      }
    }
    vec3 result = colour * light + gleam * 0.09 * mirror * (0.5 + fine.g);
#ifdef IS_INSIDE
    // The light hangs in the air of some rooms.
    result = mix(result, uFog.rgb, 1.0 - exp(-far * uFog.a));
#endif
    // Dust in the light makes what is far away bluer, but never hides the station.
    float haze = (1.0 - exp(-max(far - 60.0, 0.0) / 620.0)) * 0.5 * exp(-max(far - 500.0, 0.0) / 500.0);
    float toward = max(dot(-way, TO_EUROPA), 0.0);
    result = mix(result, vec3(0.016, 0.021, 0.042) * (0.5 + 1.1 * toward * toward), haze);
    gl_FragColor = vec4(result, 1.0);
  }
`;

// Lines between cells: x is 1 on a line.
const CELLS = `
  vec2 lineCells(vec2 place, vec2 pixel, vec2 size, float width) {
    vec2 cell = place / size;
    vec2 cellPixel = pixel / size;
    return vec2(max(lineAt(cell.x, width, cellPixel.x), lineAt(cell.y, width, cellPixel.y)), 0.0);
  }
`;

// What the key light sees: only how far everything is, packed into four bytes.
const SHADOW_VERTEX = `
  uniform mat4 uShadowInto;
  varying float vFar;
  void main() {
    vec4 place = uShadowInto * modelMatrix * vec4(position, 1.0);
    vFar = place.z * 0.5 + 0.5;
    gl_Position = place;
  }
`;
const SHADOW_FRAGMENT = `
  varying float vFar;
  void main() {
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
    gl_FragColor = vec4(skyLight(normalize(vWay)), 1.0);
  }
`;

const STAR_VERTEX = `
  attribute vec4 star;
  attribute vec3 tint;
  uniform float uPixels;
  uniform float uSeconds;
  varying vec3 vTint;
  void main() {
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = vec4(place.xy, place.w * 0.999999, place.w);
    float size = star.x * uPixels;
    gl_PointSize = max(size, 1.6);
    float twinkle = 1.0 + 0.1 * sin(uSeconds * star.z + star.w);
    // A star smaller than a pixel is dimmer, not smaller.
    vTint = tint * star.y * twinkle * min(1.0, size * size / 2.56);
  }
`;
const STAR_FRAGMENT = `
  varying vec3 vTint;
  void main() {
    vec2 aside = gl_PointCoord * 2.0 - 1.0;
    float near = max(1.0 - dot(aside, aside), 0.0);
    gl_FragColor = vec4(vTint * near * near, 1.0);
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
    float size = max(flare.w, far * 0.0055);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vCorner = position.xy;
    // A lamp with a glow below 0 blinks slowly.
    float strength = abs(glow.w);
    if (glow.w < 0.0) {
      strength *= 0.55 + 0.45 * sin(uSeconds * 1.6 + middle.z * 0.7 + middle.x);
    }
    vTint = glow.rgb * strength * clamp(far / (flare.w * 2.0) - 0.4, 0.0, 1.0);
    vec3 place = middle + toEye / max(far, 0.01) * min(flare.w * 0.3, far * 0.5) + (right * position.x + up * position.y) * size;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;
const FLARE_FRAGMENT = `
  varying vec2 vCorner;
  varying vec3 vTint;
  void main() {
    float far = length(vCorner);
    float edge = max(1.0 - far, 0.0);
    float light = exp(-far * far * 60.0) * 1.8 + exp(-far * 5.0) * 0.3;
    light += exp(-abs(vCorner.y) * 46.0) * exp(-abs(vCorner.x) * 3.4) * 0.35;
    gl_FragColor = vec4(vTint * light * edge, 1.0);
  }
`;

// Makes the materials. `shared` are the uniforms that several of them read. The
// metal comes once for each group of the station, with the lamps nearest to it.
export function createShades(THREE, shared, quality) {
  const made = [];
  const fewLamps = { high: 6, medium: 5, low: 3 }[quality];
  const manyLamps = { high: 11, medium: 9, low: 6 }[quality];
  const looks = { high: 4, medium: 4, low: 2 }[quality];
  function make(vertexShader, fragmentShader, uniforms, options = {}) {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...options });
    made.push(material);
    return material;
  }
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const fragment = METAL_FRAGMENT.replace("  void main() {", `${CELLS}\n  void main() {`)
    .replaceAll("SHADOW_LOOKS", String(looks));
  return {
    // `lamps` are rows of LAMPS in the plan; the ones that matter most come first.
    // A long mesh gets more of them.
    // `shadow` is the picture of what the light sees there, with its matrix; a
    // room has none, but the colour of its own dim light, `air`.
    // `fog` is how the air of a room shines, and how thick it is.
    metalFor(lamps, { isLong = false, shadow = null, air = null, fog = [0, 0, 0, 0] }) {
      let lampCount = fewLamps;
      if (isLong) {
        lampCount = manyLamps;
      }
      let start = "";
      let own = { uAir: { value: new THREE.Vector3() }, uFog: { value: new Float32Array(fog) }, uShadow: { value: null }, uShadowInto: { value: new THREE.Matrix4() } };
      if (air !== null) {
        start = "#define IS_INSIDE\n";
        own.uAir.value.set(...air);
      } else {
        own = { ...own, uShadow: { value: shadow.texture }, uShadowInto: { value: shadow.matrix } };
      }
      const places = [];
      const tints = [];
      for (let index = 0; index < lampCount; index += 1) {
        const lamp = lamps[index];
        if (lamp === undefined) {
          places.push(0, -5000, 0, 0.001);
          tints.push(0, 0, 0);
        } else {
          places.push(...lamp.at, lamp.reach);
          tints.push(...lamp.colour.map((value) => {
            return value * lamp.strength;
          }));
        }
      }
      return make(METAL_VERTEX, start + fragment.replaceAll("LAMPS", String(lampCount)), {
        ...own, uWear: shared.uWear, uShadowCell: shared.uShadowCell, uLamps: { value: new Float32Array(places) }, uLampTints: { value: new Float32Array(tints) },
      }, { side: THREE.DoubleSide });
    },
    // Draws what the light sees through `matrix`.
    shadowThrough(matrix) {
      return make(SHADOW_VERTEX, SHADOW_FRAGMENT, { uShadowInto: { value: matrix } }, { side: THREE.DoubleSide });
    },
    sky: make(SKY_VERTEX, SKY_FRAGMENT, { uDust: shared.uDust, uEuropa: shared.uEuropa, uJupiter: shared.uJupiter }, { side: THREE.BackSide, depthWrite: false }),
    stars: make(STAR_VERTEX, STAR_FRAGMENT, { uPixels: shared.uPixels, uSeconds: shared.uSeconds }, light),
    flares: make(FLARE_VERTEX, FLARE_FRAGMENT, { uSeconds: shared.uSeconds }, light),
    dispose() {
      for (const material of made) {
        material.dispose();
      }
    },
  };
}
