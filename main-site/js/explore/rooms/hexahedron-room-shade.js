// Explore: the light, the haze and the surfaces of the room in the Hexahedron.
// Pink light falls in from the upper right and blue light from the other side,
// each through a few openings, so that it stands in the haze as hard beams.
// Deep red haze fills the room and turns blue under the ceiling.
import { HALF_ROOM } from "./hexahedron-ground.js";
import { DISC_RADIUS, LIGHTS } from "./hexahedron-room-plan.js";
import { LINE_VERTEX, shaderNumber, shaderVector } from "./hexahedron-shade.js";

// What a surface is made of.
export const PLASTER = 0;
export const COPPER = 1;
export const WATER = 2;
export const OILY = 3;
export const GLOW = 4;
export const RINGS = 5;
export const CUBE = 6;
export const SAND = 7;
export const BONE = 8;

// How many places in the haze are looked at along each line of sight.
const HAZE_STEPS = { high: 24, medium: 15, low: 7 };
// How often the edge of a shadow is looked at, so that it's soft.
const SHADOW_LOOKS = { high: 8, medium: 5, low: 2 };
const SHADOW_SIZES = { high: 4096, medium: 2048, low: 1024 };
const LIGHT_AWAY = 62;
const LIGHT_REACH = 40;
const LIGHT_END = 122;

function lengthOne(way) {
  const length = Math.hypot(...way);
  return way.map((part) => { return part / length; });
}
const WAYS = LIGHTS.map(({ way }) => { return lengthOne(way); });
// Two directions across the way of each light: its openings are given along them.
const SHEETS = WAYS.map((way) => {
  const across = lengthOne([way[2], 0, -way[0]]);
  const up = [way[1] * across[2] - way[2] * across[1], way[2] * across[0] - way[0] * across[2], way[0] * across[1] - way[1] * across[0]];
  return { across, up };
});

// Where the light of one lamp falls through its openings. The colours part a
// little at every edge: red reaches furthest.
function openingCode(index) {
  const { across, up } = SHEETS[index];
  const checks = LIGHTS[index].openings.map(([left, right, low, high]) => {
    return `gap = max(abs(spot.x - ${shaderNumber((left + right) / 2)}) - ${shaderNumber((right - left) / 2)}, abs(spot.y - ${shaderNumber((low + high) / 2)}) - ${shaderNumber((high - low) / 2)});
    least = min(least, gap);`;
  }).join("\n    ");
  return `
  float gapTo${index}(vec3 place) {
    vec2 spot = vec2(dot(place, ${shaderVector(across)}), dot(place, ${shaderVector(up)}));
    float least = 100.0;
    float gap;
    ${checks}
    return least;
  }`;
}

const LIGHT_CODE = `
  uniform mat4 uFromLight[2];
  uniform sampler2DShadow uPinkShadow;
  uniform sampler2DShadow uBlueShadow;
  const vec3 PINK_WAY = ${shaderVector(WAYS[0])};
  const vec3 BLUE_WAY = ${shaderVector(WAYS[1])};
  const vec3 PINK_LIGHT = vec3(3.3, 1.25, 1.40);
  const vec3 BLUE_LIGHT = vec3(0.36, 1.30, 2.70);
  // The bright box in the front wall, and the target in the ceiling.
  const vec3 LAMP = vec3(14.0, 8.0, -20.5);
  const vec3 MOON = vec3(0.0, 20.2, 0.0);
  ${openingCode(0)}
  ${openingCode(1)}

  // How blue the haze is here: only high up.
  float coldAt(vec3 place) {
    return smoothstep(2.0, 19.0, place.y + place.z * 0.10 - max(place.x - 4.0, 0.0) * 0.55);
  }
  vec3 hazeTint(vec3 place) {
    // It is brightest at the left and dark at the foot of the right wall.
    float bright = smoothstep(17.0, -16.0, place.x - place.y * 0.35 + place.z * 0.12);
    vec3 warm = mix(vec3(0.030, 0.008, 0.026), vec3(0.158, 0.030, 0.060), bright);
    // By the right wall it is cold and dark.
    warm = mix(warm, vec3(0.012, 0.038, 0.082), smoothstep(7.0, 20.0, place.x) * smoothstep(-20.0, -4.0, place.y) * 0.85);
    vec3 colour = mix(warm, vec3(0.058, 0.078, 0.285), coldAt(place));
    vec3 fromLamp = place - LAMP;
    colour += vec3(2.30, 0.46, 0.80) * exp(-length(fromLamp) / 5.2);
    // The light of the box fans out, down and into the room.
    const vec3 FAN = vec3(0.13, -0.86, 0.49);
    float along = dot(fromLamp, FAN);
    float wide = 2.4 + along * 0.27;
    float aside = length(fromLamp - FAN * along);
    colour += vec3(0.62, 0.125, 0.215) * smoothstep(0.0, 3.0, along) * exp(-along / 34.0) * smoothstep(wide, wide * 0.45, aside);
    return colour;
  }
  float pinkAt(vec3 place) {
    return smoothstep(0.35, -0.35, gapTo0(place)) * texture(uPinkShadow, (uFromLight[0] * vec4(place, 1.0)).xyz - vec3(0.0, 0.0, 0.0012));
  }
  float blueAt(vec3 place) {
    return smoothstep(0.35, -0.35, gapTo1(place)) * texture(uBlueShadow, (uFromLight[1] * vec4(place, 1.0)).xyz - vec3(0.0, 0.0, 0.0012));
  }
  float grainOfFrame() {
    return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  }
`;

const HAZE_CODE = `
  // It is thin close by and thickens with distance: near things stay dark and sharp.
  float hazeShare(float far) {
    float depth = far * 0.0238;
    return exp(-depth * depth);
  }
  vec3 throughHaze(vec3 colour, vec3 place) {
    vec3 way = place - cameraPosition;
    float far = length(way);
    way /= far;
    float each = far / float(HAZE_STEPS);
    float start = grainOfFrame();
    // The blue light shines on through the haze: whoever looks into it, at the right wall, sees a cold room.
    float isFacingCold = smoothstep(0.12, 0.72, way.x);
    vec3 sum = vec3(0.0);
    for (int index = 0; index < HAZE_STEPS; index++) {
      float along = (float(index) + start) * each;
      vec3 spot = cameraPosition + way * along;
      vec3 light = mix(hazeTint(spot), vec3(0.018, 0.092, 0.178), isFacingCold * smoothstep(-10.0, 9.0, spot.x) * 0.88);      light += vec3(0.260, 0.066, 0.098) * pinkAt(spot) * (1.0 - 0.6 * isFacingCold);      light += vec3(0.030, 0.105, 0.260) * blueAt(spot) * (0.3 + 0.7 * max(coldAt(spot), smoothstep(6.0, 18.0, spot.x)));
      sum += light * hazeShare(along) * (along * 0.00125 + 0.0030) * each;
    }
    return colour * hazeShare(far) + sum;
  }
`;

const WALL_VERTEX = `
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vTint;
  void main() {
    vPlace = position;
    vNormal = normal;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAGMENT = `
  uniform sampler2D uPlaster;
  uniform sampler2D uCarving;
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vTint;
  ${LIGHT_CODE}
  ${HAZE_CODE}

  bool isKind(float wanted) {
    return abs(vTint.a - wanted) < 0.5;
  }

  // A line as 1 on it and 0 beside it, never thinner than a pixel.
  float lineAt(float gap, float halfWide) {
    float soft = max(fwidth(gap), 0.0005);
    return (1.0 - smoothstep(halfWide, halfWide + soft * 1.5, abs(gap))) * min(1.0, halfWide * 2.0 / soft);
  }

  // Thin circles, some inside each other, and the seams between tall slabs.
  float drawnOnWall(vec2 spot, float side) {
    vec2 cell = floor(spot / 10.5);
    vec2 inCell = spot - (cell + 0.5) * 10.5;
    vec2 seed = fract(sin(vec2(dot(cell, vec2(12.7, 31.1)) + side * 7.7, dot(cell, vec2(26.9, 18.3)) + side * 3.1)) * 4375.5);
    float away = length(inCell - (seed - 0.5) * 2.6);
    float wide = 1.5 + seed.x * 1.9;
    float lines = 0.0;
    for (int count = 0; count < 4; count++) {
      lines = max(lines, lineAt(away - wide * (1.0 - float(count) * 0.12 * step(0.45, seed.y)), 0.02));
    }
    lines *= step(0.35, fract(seed.x * 7.0 + seed.y));
    float seam = abs(fract(spot.x / 7.4 + 0.21) - 0.5) * 7.4;
    return max(lines, lineAt(seam - 3.7, 0.025) * 0.7);
  }

  // Oil on water: cream light with bands of pink, cyan and gold where it lies thicker.
  vec3 oilyLight(vec2 spot) {
    float slow = textureLod(uPlaster, spot * 0.021 + vec2(uSeconds * 0.0008, 0.3), 5.0).r;
    float other = textureLod(uPlaster, spot * vec2(0.035, 0.014) + 0.4, 4.0).r;
    float thick = slow * 5.0 + other * 3.0 + spot.y * 0.05;
    vec3 bands = mix(vec3(0.95, 0.30, 0.78), vec3(0.22, 0.72, 1.05), 0.5 + 0.5 * cos(6.28318 * thick));
    bands = mix(bands, vec3(0.42, 0.34, 0.95), smoothstep(0.3, 1.0, sin(6.28318 * thick + 1.2)));
    float patches = smoothstep(0.42, 0.66, 0.5 + 0.5 * sin(other * 21.0 + slow * 13.0 + spot.x * 0.12));
    return mix(vec3(1.10, 0.97, 0.86) * (0.35 + 0.95 * slow), bands * 1.05, patches * 0.78);
  }

  // How much of the sky of haze a place sees: less in every corner of the room.
  float openness(vec3 place, vec3 normal) {
    vec3 gap = max(vec3(${HALF_ROOM.toFixed(1)}) - abs(place), 0.0);
    vec3 dark = (1.0 - smoothstep(vec3(0.0), vec3(4.2), gap)) * (1.0 - abs(normal)) * 0.62;
    return (1.0 - dark.x) * (1.0 - dark.y) * (1.0 - dark.z);
  }

  // The share of a light that gets here, with soft shadow edges. Red reaches a
  // little further past the edge of an opening than blue does.
  vec3 pinkShare(vec3 place) {
    float gap = gapTo0(place);
    if (gap > 0.7) {
      return vec3(0.0);
    }
    vec3 share = smoothstep(vec3(0.20, 0.10, 0.13), vec3(-0.20, -0.32, -0.27), vec3(gap));
    vec3 spot = (uFromLight[0] * vec4(place, 1.0)).xyz;
    float lit = 0.0;
    float turn = grainOfFrame() * 6.28318;
    for (int index = 0; index < SHADOW_LOOKS; index++) {
      float angle = turn + float(index) * 2.39996;
      float reach = sqrt((float(index) + 0.5) / float(SHADOW_LOOKS)) * 0.0016;
      lit += texture(uPinkShadow, vec3(spot.xy + vec2(cos(angle), sin(angle)) * reach, spot.z - 0.0011));
    }
    return share * lit / float(SHADOW_LOOKS);
  }
  float blueShare(vec3 place) {
    float gap = gapTo1(place);
    if (gap > 0.4) {
      return 0.0;
    }
    vec3 spot = (uFromLight[1] * vec4(place, 1.0)).xyz;
    float lit = 0.0;
    float turn = grainOfFrame() * 6.28318;
    for (int index = 0; index < SHADOW_LOOKS; index++) {
      float angle = turn + float(index) * 2.39996;
      float reach = sqrt((float(index) + 0.5) / float(SHADOW_LOOKS)) * 0.0016;
      lit += texture(uBlueShadow, vec3(spot.xy + vec2(cos(angle), sin(angle)) * reach, spot.z - 0.0011));
    }
    return smoothstep(0.25, -0.35, gap) * lit / float(SHADOW_LOOKS);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 steep = abs(normal);
    vec2 spot = vPlace.xz;
    float side = 1.0 + step(0.0, normal.y) * 3.0;
    if (steep.x > steep.y && steep.x > steep.z) {
      spot = vPlace.zy;
      side = 2.0 + step(0.0, normal.x) * 3.0;
    } else if (steep.z > steep.y) {
      spot = vPlace.xy;
      side = 3.0 + step(0.0, normal.z) * 3.0;
    }
    vec2 seat = spot + side * vec2(3.1, 7.7);
    vec3 broad = texture2D(uPlaster, seat * 0.077).rgb;
    vec3 fine = texture2D(uPlaster, seat * 0.33 + 0.17).rgb;
    float wear = broad.r * 0.75 + fine.r * 0.4;
    vec3 colour = vTint.rgb * (0.42 + wear * 0.62);
    vec3 glowing = vec3(0.0);
    float shine = 0.0;
    float rough = 1.0;

    if (isKind(${PLASTER}.0)) {
      // Oily stains, as if colour had soaked in, flakes, and thin drawn lines.
      float stain = smoothstep(0.70, 0.84, textureLod(uPlaster, seat * 0.026 + 0.61, 3.0).r);
      colour = mix(colour, vec3(0.60, 0.26, 0.42) * wear * dot(vTint.rgb, vec3(0.5)), stain * 0.45);
      colour *= 1.0 - broad.b * 0.22;
      if (vTint.g > 0.4) {
        colour *= 1.0 - drawnOnWall(spot, side) * 0.42;
      }
    } else if (isKind(${COPPER}.0)) {
      vec2 carved = seat / 2.3;
      float cut = textureGrad(uCarving, fract(carved), dFdx(carved), dFdy(carved)).r;
      colour = mix(colour, vTint.rgb * 0.16, cut * 0.85);
      glowing = vTint.rgb * vec3(0.05, 0.022, 0.018) * (1.0 - cut) * wear;
      shine = 0.25;
    } else if (isKind(${SAND}.0)) {
      colour = vTint.rgb * (0.62 + fine.r * 0.38);
      rough = 1.6;
    } else if (isKind(${BONE}.0)) {
      colour = vTint.rgb * (0.25 + fine.r * 1.1);
      rough = 2.2;
      shine = 0.12;
    } else if (isKind(${CUBE}.0)) {
      vec2 plate = abs(fract(spot / 9.2 * 3.0 + 0.5) - 0.5);
      colour = vTint.rgb * (0.30 + wear * 0.8) * (1.0 - smoothstep(0.488, 0.5, max(plate.x, plate.y)) * 0.35);
      shine = 0.06;
      rough = 0.5;
    } else if (isKind(${GLOW}.0)) {
      // A box full of light: it streams in from one end, and oil runs down it.
      vec3 oily = oilyLight(spot * 1.6);
      float streak = smoothstep(0.34, 0.62, textureLod(uPlaster, spot * vec2(0.09, 0.021) + 0.23, 3.0).r);
      glowing = vTint.rgb * (0.55 + 0.6 * broad.r) * mix(vec3(1.0), oily * vec3(0.5, 0.85, 1.0), streak * 0.62);
      colour = vec3(0.02);
    } else if (isKind(${OILY}.0)) {
      // It is brightest low down on one side, and like grey marble elsewhere.
      glowing = vTint.rgb * oilyLight(spot) * (0.32 + 0.95 * smoothstep(17.0, 2.0, spot.y + (spot.x - 3.0) * 0.55)) * (0.75 + 0.4 * fine.r);
      colour = vec3(0.03);
    } else if (isKind(${RINGS}.0)) {
      vec3 level = vPlace * (1.0 - step(0.9, steep));
      float radius = length(level) / ${shaderNumber(DISC_RADIUS)};
      float wave = abs(fract(radius * 13.0) - 0.5) * 2.0;
      float soft = max(fwidth(radius * 13.0) * 1.2, 0.001);
      float ring = smoothstep(0.62 - soft, 0.62 + soft, wave) * smoothstep(1.02, 0.96, radius);
      ring = mix(ring, 0.38, smoothstep(0.45, 1.1, soft));
      vec3 light = mix(vec3(0.95, 0.42, 0.50), vec3(0.86, 1.0, 1.14), smoothstep(0.02, 0.4, vTint.r));
      glowing = light * (ring * (0.9 + 1.4 * exp(-radius * radius * 4.0)) + 0.34 + 1.3 * exp(-radius * radius * 5.0)) * vTint.r * 3.4;
      colour = vec3(0.30, 0.13, 0.13) * mix(0.5, 1.2, ring) * wear;
    } else {
      // Still, dark water, or stone polished like it: it mirrors the haze.
      colour = vTint.rgb * (0.4 + wear * 0.8);
      shine = 1.0;
      rough = 0.35;
    }

    // Dents and cracks catch the light.
    vec2 rises = vec2(texture2D(uPlaster, seat * 0.077 + vec2(0.0035, 0.0)).g, texture2D(uPlaster, seat * 0.077 + vec2(0.0, 0.0035)).g) - broad.g;
    rises += (vec2(texture2D(uPlaster, seat * 0.33 + vec2(0.177, 0.17)).g, texture2D(uPlaster, seat * 0.33 + vec2(0.17, 0.177)).g) - fine.g) * 0.55;
    vec3 dent = vec3(rises.x, 0.0, rises.y);
    if (steep.x > steep.y && steep.x > steep.z) {
      dent = vec3(0.0, rises.y, rises.x);
    } else if (steep.z > steep.y) {
      dent = vec3(rises.x, rises.y, 0.0);
    }
    vec3 facingWay = normal;
    normal = normalize(normal - dent * 2.4 * rough);

    vec3 place = vPlace + facingWay * 0.06;
    vec3 light = vec3(0.0);
    float slant = max(dot(normal, PINK_WAY), 0.0) * step(0.0, dot(facingWay, PINK_WAY));
    if (slant > 0.0) {
      light += PINK_LIGHT * pinkShare(place) * slant;
    }
    slant = max(dot(normal, BLUE_WAY), 0.0) * step(0.0, dot(facingWay, BLUE_WAY));
    if (slant > 0.0) {
      light += BLUE_LIGHT * blueShare(place) * slant;
    }
    vec3 toLamp = LAMP - place;
    float far = dot(toLamp, toLamp);
    light += vec3(3.2, 0.72, 1.15) * max(dot(normal, toLamp) / sqrt(far), 0.0) / (1.0 + far / 26.0);
    vec3 toMoon = MOON - place;
    far = dot(toMoon, toMoon);
    light += vec3(0.75, 1.0, 1.7) * max(dot(normal, toMoon) / sqrt(far), 0.0) / (1.0 + far / 14.0);
    // What the haze gives back: more from the left, where it's bright.
    float facing = 0.5 + 0.5 * dot(normal, normalize(vec3(-0.70, 0.45, -0.30)));
    light += (hazeTint(place) * (0.25 + 1.5 * facing * facing) + vec3(0.016, 0.010, 0.020)) * openness(place, facingWay);
    // The right wall stands in cold light all over.
    light += vec3(0.010, 0.085, 0.165) * smoothstep(0.3, 0.9, -facingWay.x) * smoothstep(4.0, 20.0, place.x);

    vec3 lit = colour * light + glowing;
    if (shine > 0.0) {
      vec3 toEye = normalize(cameraPosition - vPlace);
      vec3 back = reflect(-toEye, normal);
      // Where that way leaves the room.
      vec3 ends = (sign(back) * ${HALF_ROOM.toFixed(1)} - vPlace) / (back + sign(back) * 0.0001);
      vec3 seen = vPlace + back * max(min(ends.x, min(ends.y, ends.z)), 0.0);
      float glance = 0.05 + 0.95 * pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 5.0);
      lit += hazeTint(seen * 0.8) * glance * shine * 0.9;
    }
    gl_FragColor = vec4(throughHaze(lit, vPlace), 1.0);
  }
`;

const CUBE_LINE_FRAGMENT = `
  varying float vStrength;
  varying float vSide;
  varying vec3 vPlace;
  void main() {
    float far = length(vPlace - cameraPosition) * 0.017;
    float soft = 1.0 - vSide * vSide * 0.8;
    gl_FragColor = vec4(vec3(0.60, 0.95, 1.25) * max(vStrength, 0.0) * soft * exp(-far * far), 1.0);
  }
`;

// Makes the two lights and the materials. The lights only draw their shadows:
// the shader does the rest. `pictures` are the game's { plaster, carving }.
export function createRoomSurfaces(THREE, { quality, pictures }) {
  const lights = WAYS.map((way) => {
    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(way[0] * LIGHT_AWAY, way[1] * LIGHT_AWAY, way[2] * LIGHT_AWAY);
    light.castShadow = true;
    light.shadow.mapSize.set(SHADOW_SIZES[quality], SHADOW_SIZES[quality]);
    Object.assign(light.shadow.camera, { left: -LIGHT_REACH, right: LIGHT_REACH, bottom: -LIGHT_REACH, top: LIGHT_REACH, near: 1, far: LIGHT_END });
    return light;
  });
  const uniforms = {
    uPlaster: { value: pictures.plaster },
    uCarving: { value: pictures.carving },
    uSeconds: { value: 0 },
    uFrame: { value: new THREE.Vector2(1280, 720) },
    uFromLight: { value: lights.map((light) => { return light.shadow.matrix; }) },
    uPinkShadow: { value: null },
    uBlueShadow: { value: null },
  };
  const defines = { HAZE_STEPS: HAZE_STEPS[quality], SHADOW_LOOKS: SHADOW_LOOKS[quality] };
  const wall = new THREE.ShaderMaterial({ vertexShader: WALL_VERTEX, fragmentShader: WALL_FRAGMENT, uniforms, defines });
  const line = new THREE.ShaderMaterial({ vertexShader: LINE_VERTEX, fragmentShader: CUBE_LINE_FRAGMENT, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  return {
    lights,
    uniforms,
    wall,
    line,
    // The shadows are drawn once, just before the room is: from then on they are there to look at.
    takeShadows() {
      for (const [index, name] of ["uPinkShadow", "uBlueShadow"].entries()) {
        const { map } = lights[index].shadow;
        if (map !== null) {
          uniforms[name].value = map.depthTexture;
        }
      }
    },
    dispose() {
      wall.dispose();
      line.dispose();
      for (const light of lights) {
        light.shadow.dispose();
      }
    },
  };
}
