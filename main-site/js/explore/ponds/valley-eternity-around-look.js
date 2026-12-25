// Explore: how the Valley, in Eternity, looks: the picture its stone is grained
// with, the shader of everything solid, and the sky of Unknown Space.
//
// Colours are worked out as they should look on the screen, by measuring pictures
// of the real place, and shownCode() (js/fishing/scene-paintings.js) turns them into
// light that the tone mapping gives back unchanged. Bleached stone is never grey
// there: it goes from deep blue in the shade through clear blue to white.

import { CORNER_NOISE_GLSL, makeCornerNumbers } from "../../fishing/corner-noise.js";
import { shownCode } from "../../fishing/scene-paintings.js";
import { makeNoiseTile, noiseAt } from "../../fishing/scene-rock-paint.js";
import { smoothStep } from "../../fishing/scene-terrain.js";
import { DISC, DYE_HEIGHT, FLOOR, LAKE_LEVEL, LIGHT_WAY, MIDDLE } from "./valley-eternity-around-plan.js";

// The planet: how far over the horizon its middle stands and how large it is
// (radians). It stands straight ahead of the slab.
const PLANET_UP = 0.208;
const PLANET_SIZE = 0.248;

// A number for a shader.
function glsl(value) {
  return value.toFixed(5);
}

/* ------------------------------------------------------------------ */
/* The stone's grain                                                    */
/* ------------------------------------------------------------------ */

// How near a noise is to its middle value: 1 on thin winding lines.
function lineIn(noise, width) {
  return smoothStep(width, 0, Math.abs(noise - 0.5));
}

// Makes the picture that grains all stone. It repeats. Red and alpha are how
// steep it is across and down, green how light the stone is, blue its cracks.
export async function makeGrain(THREE, random, size, breathe) {
  const tile = makeNoiseTile(random);
  const bytes = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const share = 256 / size;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const across = column * share;
      const down = row * share;
      // Each layer is turned against the others (whole steps, so that all of it still
      // repeats), or the noise's own squares would show as a weave.
      const second = noiseAt(tile, across * 2 + down + 90, down * 2 - across + 30);
      const other = noiseAt(tile, across - down * 2 + 11, down + across * 2 + 160);
      const twistX = (second - 0.5) * 46;
      const twistY = (other - 0.5) * 46;
      const broad = noiseAt(tile, across + down + twistY, down - across + twistX);
      const third = noiseAt(tile, across * 4 - down * 3 + 17 + twistX * 1.6, down * 4 + across * 3 + 130 + twistY * 1.6);
      const fine = noiseAt(tile, across * 9 + down * 5 + 60 + twistY * 3, down * 9 - across * 5 + 7 + twistX * 3);
      const bendX = (second - 0.5) * 30;
      const bendY = (third - 0.5) * 22;
      const crack = Math.max(lineIn(noiseAt(tile, across + bendX, down + bendY + 70), 0.011) * smoothStep(0.44, 0.58, broad), 0.75 * lineIn(noiseAt(tile, across * 2 - down + bendY + 40, down * 2 + across + bendX + 200), 0.017) * smoothStep(0.46, 0.6, other));
      const chip = Math.abs(noiseAt(tile, across * 3 + down * 2 + 200 + twistY, down * 3 - across * 2 + 44 + twistX) - 0.5) * 2;
      const spot = row * size + column;
      heights[spot] = 0.34 * second + 0.26 * chip + 0.2 * third + 0.1 * fine - 0.3 * crack;
      bytes[spot * 4 + 1] = 255 * Math.min(1, Math.max(0, 0.5 + 0.6 * (broad - 0.5) + 0.42 * (second - 0.5) + 0.32 * (third - 0.5) + 0.26 * (fine - 0.5)));
      bytes[spot * 4 + 2] = 255 * Math.min(1, crack);
    }
    if (row % 24 === 0) {
      await breathe();
    }
  }
  // How steep the surface is, so that the shader's bumps are smooth close by.
  const steep = 1.5 * (size / 512);
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const spot = row * size + column;
      const right = heights[row * size + ((column + 1) % size)] - heights[row * size + ((column + size - 1) % size)];
      const down = heights[((row + 1) % size) * size + column] - heights[((row + size - 1) % size) * size + column];
      bytes[spot * 4] = 255 * Math.min(1, Math.max(0, 0.5 + right * steep));
      bytes[spot * 4 + 3] = 255 * Math.min(1, Math.max(0, 0.5 + down * steep));
    }
    if (row % 24 === 0) {
      await breathe();
    }
  }
  // Plain bytes sent as they are (see corner-noise.js).
  const picture = new THREE.CanvasTexture({ data: bytes, width: size, height: size });
  picture.isDataTexture = true;
  picture.flipY = false;
  picture.wrapS = THREE.RepeatWrapping;
  picture.wrapT = THREE.RepeatWrapping;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

/* ------------------------------------------------------------------ */
/* Everything of stone                                                  */
/* ------------------------------------------------------------------ */

// Screen colours to light, for showInWeather().
export const TO_LIGHT_GLSL = `
  vec3 toLight(vec3 shown) {
    return pow(max(shown, vec3(0.0)), vec3(2.2));
  }
`;

// The blue mist, for the stone and the sky alike: `away` metres of it, thicker low
// down, and lighter toward the star. It needs farColour and airShare.
const HAZE_GLSL = `
  uniform vec3 farColour;
  uniform float airShare;
  vec3 mistColour(vec3 way) {
    float toStar = max(dot(normalize(vec3(way.x, 0.0, way.z)), vec3(-0.17, 0.0, -0.985)), 0.0);
    return mix(vec3(0.245, 0.43, 0.70), vec3(0.45, 0.645, 0.86), toStar * toStar);
  }
`;

const STONE_VERTEX = `
  attribute vec4 paint;
  attribute vec4 shade;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vPaint;
  varying vec4 vShade;
  void main() {
    vec4 place = modelMatrix * vec4(position, 1.0);
    vPlace = place.xyz;
    vFacing = normal;
    vPaint = paint;
    vShade = shade;
    gl_Position = projectionMatrix * viewMatrix * place;
  }
`;

const STONE_FRAGMENT = `
  uniform sampler2D grain;
  uniform sampler2D dyes;
  uniform float mirrorCut;
  uniform float wetness;
  uniform float seconds;
  uniform float cloudiness;
  varying vec3 vPlace;
  varying vec3 vFacing;
  varying vec4 vPaint;
  varying vec4 vShade;
  ${CORNER_NOISE_GLSL}
  ${TO_LIGHT_GLSL}
  ${HAZE_GLSL}

  // Bleached stone from deep shade (0) to full light (1).
  vec3 stoneColour(float light) {
    float place = clamp(light, 0.0, 1.0) * 4.0;
    vec3 colour = mix(vec3(0.14, 0.27, 0.45), vec3(0.37, 0.545, 0.71), clamp(place, 0.0, 1.0));
    colour = mix(colour, vec3(0.63, 0.765, 0.865), clamp(place - 1.0, 0.0, 1.0));
    colour = mix(colour, vec3(0.80, 0.885, 0.94), clamp(place - 2.0, 0.0, 1.0));
    return mix(colour, vec3(0.94, 0.975, 0.995), clamp(place - 3.0, 0.0, 1.0));
  }

  // How the three sides' steepness turns the way a place faces.
  vec3 slopeAt(vec3 place, vec3 share) {
    vec2 sideways = (texture2D(grain, place.zy).ra - 0.5) * share.x;
    vec2 level = (texture2D(grain, place.xz).ra - 0.5) * share.y;
    vec2 front = (texture2D(grain, place.xy).ra - 0.5) * share.z;
    return vec3(level.x + front.x, sideways.y + front.y, sideways.x + level.y);
  }

  // The grain from the three sides a place can face, so that nothing is drawn out.
  vec4 grainAt(vec3 place, vec3 share) {
    return texture2D(grain, place.zy) * share.x + texture2D(grain, place.xz) * share.y + texture2D(grain, place.xy) * share.z;
  }

  void main() {
    if (mirrorCut > 0.5 && vPlace.y < ${glsl(LAKE_LEVEL - 0.03)}) {
      discard;
    }
    float kind = floor(vShade.z * 5.0 + 0.5);
    bool isRock = kind < 0.5 || kind > 4.5;
    vec3 way = cameraPosition - vPlace;
    float away = length(way);
    vec3 facing = normalize(vFacing);
    // Broken rock has flat sides: each triangle's own way counts most.
    vec3 flatWay = cross(dFdx(vPlace), dFdy(vPlace));
    if (kind < 0.5 && dot(flatWay, flatWay) > 0.0) {
      flatWay = normalize(flatWay);
      flatWay *= sign(dot(flatWay, facing) + 0.0001);
      // Worn rock keeps only a hint of them.
      facing = normalize(mix(facing, flatWay, mix(0.5, 0.12, step(0.15, vShade.z * 5.0))));
    }
    vec3 share = pow(abs(facing), vec3(5.0));
    share /= share.x + share.y + share.z;
    vec4 broad = grainAt(vPlace / 27.0, share);
    #ifdef HAS_FINE_GRAIN
    vec4 near = grainAt(vPlace / 6.3 + 0.37, share);
    vec4 tiny = grainAt(vPlace.yzx / 2.1 + 0.13, share.yzx);
    #else
    // From the side it faces most.
    vec2 flatPlace = vPlace.xy;
    if (share.y > 0.4) {
      flatPlace = vPlace.xz;
    } else if (share.x > share.z) {
      flatPlace = vPlace.zy;
    }
    vec4 near = texture2D(grain, flatPlace / 6.3 + 0.37);
    #endif
    float close = 1.0 - smoothstep(25.0, 90.0, away);

    // Small bumps, out of how the grain's height changes over the screen.
    float rough = 1.0;
    if (!isRock) {
      rough = 0.35;
    } else if (kind > 4.5) {
      rough = 0.55 + 0.45 * smoothstep(0.85, 0.6, facing.y);
    }
    vec3 slope = slopeAt(vPlace / 27.0, share) * 0.55 + slopeAt(vPlace / 6.3 + 0.37, share) * 1.2 * (0.3 + 0.7 * close);
    #ifdef HAS_FINE_GRAIN
    slope += slopeAt(vPlace / 1.7 + 0.61, share) * 0.9 * (1.0 - smoothstep(4.0, 22.0, away));
    #endif
    if (vPlace.y < ${glsl(LAKE_LEVEL)}) {
      rough *= 0.35;
    }
    vec3 bumped = normalize(facing - slope * rough);

    // The light from high over the star, the dark blue sky, and what white ground
    // throws back up.
    vec3 lightWay = normalize(vec3(${LIGHT_WAY.map(glsl).join(", ")}));
    float key = max(dot(bumped, lightWay), 0.0) * vShade.y;
    // Upright walls that face the star stay blue-grey; only what looks up is white.
    key *= mix(0.72, 1.0, smoothstep(0.25, 0.75, facing.y));
    float open = vShade.x;
    float light = 0.13 + 0.29 * open * (0.6 + 0.4 * bumped.y) + 0.62 * key;
    // Dust lies on what faces up, smooth and white.
    float dust = smoothstep(0.62, 0.9, facing.y + (broad.g - 0.5) * 0.5) * smoothstep(0.25, 0.7, open);
    float grime = (broad.g - 0.5) * 0.11 + (near.g - 0.5) * 0.18 * (0.25 + 0.75 * (1.0 - smoothstep(8.0, 34.0, away)));
    float cracks = broad.b * 0.26 + near.b * 0.22 * close;
    if (!isRock) {
      cracks = near.b * 0.10 * close + broad.b * 0.16;
      grime = grime * 1.5 - 0.10 * smoothstep(0.56, 0.72, near.g * 0.6 + broad.g * 0.4);
      light += 0.02;
    }
    light += grime * (1.0 - 0.5 * dust) - cracks * (1.0 - 0.35 * dust);
    light += 0.07 * dust + vShade.w * 0.07 * smoothstep(0.3, 0.7, near.g + open * 0.2);

    #ifdef HAS_FINE_GRAIN
    // Fine speckle for whoever is close by.
    float speck = texture2D(grain, (vPlace.xz + vPlace.y * vec2(0.71, 0.53)) / 1.43).g - 0.5;
    float byTheEye = 1.0 - smoothstep(4.0, 20.0, away);
    light += speck * 0.09 * byTheEye + ((tiny.g - 0.5) * 0.08 - tiny.b * 0.22) * byTheEye;
    #endif
    // Seams between the stones are dark; bleached faces are nearly white, and cut
    // marble is whiter still.
    light -= 0.25 * smoothstep(0.55, 0.1, open);
    // The plain on top is blue-white, cut into blocks by long cracks.
    float plain = smoothstep(20.0, 30.0, vPlace.y) * smoothstep(0.6, 0.85, facing.y);
    vec4 wideGrain = texture2D(grain, vPlace.xz / 83.0 + 0.21);
    light -= plain * (0.24 + 0.55 * wideGrain.b - 0.5 * (wideGrain.g - 0.5));
    light = light * 1.22 + 0.10;
    if (kind < 0.5) {
      // White lumps with deep blue between them.
      light = 0.51 + (light - 0.46) * 1.4;
    } else if (kind > 4.5) {
      light += 0.10;
    } else {
      // Cut faces are white on top and blue-grey in front.
      light -= 0.13 * smoothstep(0.75, 0.35, facing.y) * (1.0 - key);
    }
    if (kind > 0.5 && kind < 1.5) {
      light = mix(light, 0.93, 0.2 * (1.0 - vPaint.a));
    }
    // Neither dead shade nor burnt white: both keep their grain.
    light = mix(light, 0.72 + 0.19 * (1.0 - exp(-(light - 0.72) / 0.19)), step(0.72, light));
    light = max(light, 0.17 + 0.3 * light);
    if (kind > 4.5) {
      // White dust lies in soft waves, a little bluer in every hollow.
      light -= 0.07 + 0.34 * (0.56 - 0.5 * near.g - 0.5 * broad.g);
    } else if (kind > 0.5) {
      light -= 0.03 + 0.12 * (0.55 - near.g);
    }
    light += (grime * 0.6 - cracks * 0.7) * smoothstep(0.66, 0.8, light);
    if (kind < 0.5) {
      // Walls that look at the star keep a clear blue tint and all their grain.
      light -= (0.10 + 0.08 * (0.62 - near.g)) * key * smoothstep(0.75, 0.3, facing.y);
    }
    vec3 colour = stoneColour(light);
    if (isRock) {
      // Dyes that ran down the great walls: around the valley by the height.
      vec2 fromMiddle = vPlace.xz - vec2(${glsl(MIDDLE[0])}, ${glsl(MIDDLE[1])});
      float sway = (noise(vec2(vPlace.y * 0.09, 3.5)) - 0.5) * 0.011 + (near.g - 0.5) * 0.012;
      // On the ground they wander further.
      sway += (noise(vPlace.xz * 0.11 + 7.0) + 0.5 * noise(vPlace.xz * 0.37) - 0.75) * 0.05 * smoothstep(0.7, 0.92, facing.y);
      vec4 dye = texture2D(dyes, vec2(atan(fromMiddle.x, fromMiddle.y) / 6.2831853 + 0.5 + sway, (vPlace.y + (broad.g - 0.5) * 9.0) / ${glsl(DYE_HEIGHT)}));
      float around = atan(fromMiddle.x, fromMiddle.y);
      float ragged = textureLod(grain, vec2(around * 3.978874, vPlace.y / 90.0), clamp(log2(away / 9.0), 0.0, 6.0)).g;
      dye.a *= smoothstep(56.0, 62.0, length(fromMiddle)) * (1.0 - smoothstep(94.0, 108.0, length(fromMiddle))) * (0.25 + 0.95 * smoothstep(0.38, 0.62, ragged));
      // On the ground they are washed out into pools.
      dye.a *= mix(1.0, 0.55 * smoothstep(0.46, 0.6, broad.g * 0.7 + near.g * 0.3), smoothstep(0.7, 0.92, facing.y));
      colour = mix(colour, dye.rgb * (0.34 + 0.86 * light), clamp(dye.a, 0.0, 0.92) * step(0.004, dye.a));
      // And on single stones, in long ragged streaks.
      float streak = texture2D(grain, vec2((vPlace.x + vPlace.z) / 26.0, vPlace.y / 110.0)).g;
      float cover = clamp(vPaint.a * (0.3 + 1.6 * smoothstep(0.38, 0.62, streak * 0.75 + broad.g * 0.25)), 0.0, 0.88);
      colour = mix(colour, vPaint.rgb * (0.42 + 0.78 * light), cover);
      // Wet sand along the water.
      colour *= vec3(1.0) - vec3(0.17, 0.10, 0.06) * smoothstep(0.22, -0.02, vPlace.y - ${glsl(LAKE_LEVEL)} + (near.g - 0.5) * 0.2) * step(${glsl(LAKE_LEVEL)}, vPlace.y);
    } else if (kind < 1.5) {
      colour = mix(colour, vPaint.rgb * (0.38 + 0.72 * light), vPaint.a);
    } else if (kind < 2.5) {
      // Dull old gold, with a bloom on it, bright along its worn edges.
      float worn = smoothstep(0.5, 0.75, near.g + vShade.w * 0.35);
      vec3 gold = vPaint.rgb * (0.4 + 0.8 * light + 0.22 * worn - near.b * 0.2);
      gold = mix(gold, vec3(0.33, 0.45, 0.50) * (0.4 + 0.8 * light), 0.28 * smoothstep(0.5, 0.72, broad.g));
      vec3 shine = reflect(-normalize(way), bumped);
      gold += vec3(0.42, 0.36, 0.24) * pow(max(dot(shine, lightWay), 0.0), 22.0) * vShade.y * (1.0 - vPaint.a * 0.3);
      colour = gold;
    } else if (kind < 3.5) {
      // The round floor: ochre, a wide ring of marble, and fine rings cut into it.
      float from = length(vPlace.xz - vec2(${glsl(FLOOR.x)}, ${glsl(FLOOR.z)}));
      float edge = (near.g - 0.5) * 0.05;
      float ring = smoothstep(4.9, 5.0, from + edge) * (1.0 - smoothstep(10.2, 10.3, from + edge));
      vec3 ochre = vec3(0.585, 0.52, 0.355) * (0.5 + 0.62 * light) * (0.82 + 0.4 * near.g);
      ochre = mix(ochre, colour, 0.3 * smoothstep(0.52, 0.72, broad.g));
      float cut = abs(fract(from * 1.25) - 0.5) * 2.0;
      float grooves = (1.0 - smoothstep(0.1, 0.1 + 0.02 * away, cut)) * (1.0 - smoothstep(12.0, 40.0, away)) * step(6.0, from) * step(from, 9.6);
      colour = mix(ochre, colour * (1.0 - 0.16 * grooves), ring);
    } else {
      colour = vPaint.rgb * (0.85 + 0.15 * sin(seconds * 1.7 + vPlace.x));
    }
    if (kind > 0.5 && kind < 1.5) {
      // Rose light plays over the wreck's shaded faces.
      vec3 fromWreck = vPlace - vec3(${glsl(FLOOR.x)}, 0.0, ${glsl(FLOOR.z - 7)});
      float rose = exp(-dot(fromWreck.xz, fromWreck.xz) / 620.0) * smoothstep(11.0, 2.0, vPlace.y) * (1.0 - smoothstep(0.04, 0.3, key)) * smoothstep(0.75, 0.2, facing.y);
      rose *= smoothstep(0.50, 0.66, broad.g + 0.18 * facing.z - 0.12 * facing.x);
      colour = mix(colour, vec3(0.80, 0.44, 0.66) * (0.5 + 0.8 * light), 0.5 * rose);
    }
    // The disc's magenta light on what is close to it.
    vec3 fromDisc = vPlace - vec3(${glsl(DISC.x)}, 0.7, ${glsl(DISC.z)});
    float magenta = exp(-dot(fromDisc, fromDisc) * 0.6);
    colour += vec3(0.20, 0.04, 0.22) * magenta * (0.75 + 0.25 * sin(seconds * 1.3));
    colour *= 1.0 - wetness * 0.16 * smoothstep(0.2, 0.9, facing.y);

    colour *= mix(vec3(1.0), vec3(0.80, 0.92, 1.08), cloudiness);

    // Mist: thin near by, blue between you and the far cliffs, thickest over the
    // water at their feet.
    float low = exp(-max(vPlace.y + 0.5, 0.0) / 15.0);
    float eyeLow = exp(-max(cameraPosition.y, 0.0) / 26.0);
    float drift = noise(vPlace.xz * 0.035 + seconds * 0.02) * 0.6 + noise(vPlace.xy * 0.08 - seconds * 0.015) * 0.4;
    float far = max(away - 12.0, 0.0);
    float depth = airShare * (0.0016 * far + 0.00011 * far * min(far, 170.0) * low * (0.15 + 0.85 * eyeLow) * (0.55 + 0.9 * drift));
    float mist = 1.0 - exp(-depth);
    vec3 toPlace = -way / max(away, 0.001);
    colour = mix(colour, mistColour(toPlace) * (0.86 + 0.14 * eyeLow), min(mist, 0.82));
    // The far edge of the white plain goes under in the dark.
    float edge = length(vPlace.xz - vec2(-5.0, -35.0));
    colour = mix(colour, farColour, smoothstep(6.0, -34.0, vPlace.y) * max(smoothstep(190.0, 330.0, edge), smoothstep(-34.0, -60.0, vPlace.y)));
    gl_FragColor = vec4(showInWeather(toLight(colour), 0.25 + 0.5 * mist), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The material of everything solid. `shared` holds the uniforms the main file keeps
// up to date; `settings` is the pond's look (js/fishing/ponds/valley-eternity-look.js).
export function makeStoneMaterial(THREE, { shared, settings, grain, dyes, quality }) {
  const material = new THREE.ShaderMaterial({
    uniforms: Object.assign({ grain: { value: grain }, dyes: { value: dyes } }, shared),
    vertexShader: STONE_VERTEX,
    fragmentShader: shownCode(settings) + STONE_FRAGMENT,
    side: THREE.DoubleSide,
    defines: {},
    fog: false,
  });
  if (quality !== "low") {
    material.defines.HAS_FINE_GRAIN = 1;
  }
  material.userData.surfaces = [grain, dyes];
  return material;
}

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

const SKY_VERTEX = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = `
  uniform float seconds;
  uniform float cloudiness;
  varying vec3 vWay;
  ${CORNER_NOISE_GLSL}
  ${TO_LIGHT_GLSL}
  uniform vec3 farColour;

  // A number for one star on its own.
  float chanceOf(vec2 cell) {
    vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }

  // One sheet of small stars on the sides of a cube round the eye.
  float starsIn(vec3 way, float cells, float share) {
    vec3 size = abs(way);
    vec2 place = way.xy / size.z;
    float side = 3.0 + step(0.0, way.z);
    if (size.x > size.y && size.x > size.z) {
      place = way.zy / size.x;
      side = 7.0 + step(0.0, way.x);
    } else if (size.y > size.z) {
      place = way.xz / size.y;
      side = 11.0 + step(0.0, way.y);
    }
    place = place * cells + side * 131.0;
    vec2 cell = floor(place);
    float chance = chanceOf(cell);
    if (chance > share) {
      return 0.0;
    }
    vec2 spot = vec2(chanceOf(cell + 11.3), chanceOf(cell + 27.9)) * 0.7 + 0.15;
    float from = length(fract(place) - spot);
    float bright = chanceOf(cell + 41.1);
    float pixel = clamp(fwidth(place.x) + fwidth(place.y), 0.02, 0.4);
    return smoothstep(max(0.055, pixel * 0.9), 0.0, from) * (0.16 + 0.84 * bright * bright * bright);
  }

  void main() {
    vec3 way = normalize(vWay);
    float up = way.y;
    // Navy low down, nearly black overhead.
    vec3 colour = mix(vec3(0.060, 0.155, 0.345), vec3(0.022, 0.050, 0.125), smoothstep(0.0, 0.30, up));
    colour = mix(colour, vec3(0.010, 0.020, 0.048), smoothstep(0.22, 0.85, up));
    float sky = smoothstep(-0.02, 0.05, up);
    float stars = 0.8 * starsIn(way, 34.0, 0.13) + 0.45 * starsIn(way.yzx, 71.0, 0.1);
    // A thin river of dust and stars far off, on the side without the planet.
    float river = exp(-pow(abs(dot(way, normalize(vec3(0.62, 0.45, -0.55)))) * 4.2, 2.0));
    stars += starsIn(way.zxy, 120.0, 0.2) * 0.5 * river;
    colour += vec3(0.022, 0.034, 0.075) * river * noise(way.xz * 7.0 + way.y * 5.0) * sky;

    // Round the planet: across and upward from its middle, in planet's halves.
    vec3 ahead = vec3(0.0, ${glsl(Math.sin(PLANET_UP))}, ${glsl(-Math.cos(PLANET_UP))});
    vec3 over = vec3(0.0, ${glsl(Math.cos(PLANET_UP))}, ${glsl(Math.sin(PLANET_UP))});
    float front = dot(way, ahead);
    float inFront = smoothstep(0.05, 0.4, front);
    vec2 place = vec2(way.x, dot(way, over)) / max(front, 0.05) / ${glsl(Math.tan(PLANET_SIZE))};
    vec2 star = vec2(-0.64, 0.768);
    vec2 off = place - star;
    float from = length(off);
    float hidden = 0.0;
    if (inFront > 0.0) {
      // Blue light spreads round the star and lies along the horizon.
      float spread = length((place - vec2(-0.35, 1.0)) / vec2(1.25, 1.1));
      float drift = noise(place * 1.7 + seconds * 0.01) * 0.6 + noise(place * 4.1 - seconds * 0.012) * 0.4;
      float haze = exp(-spread * spread * 0.30);
      colour = mix(colour, vec3(0.105, 0.265, 0.62), 0.92 * inFront * exp(-spread * spread * 0.17));
      colour = mix(colour, vec3(0.36, 0.56, 0.80), inFront * haze * (0.72 + 0.22 * drift));
      colour = mix(colour, vec3(0.30, 0.50, 0.78), 0.5 * inFront * smoothstep(0.30, 0.0, up));
      // The pale shaft that rises to the upper left: soft on its left side, sharp on
      // its right one.
      vec2 rise = normalize(vec2(-0.54, 0.84));
      float along = dot(off, rise);
      float aside = off.x * rise.y - off.y * rise.x;
      float width = 0.55 + along * 0.075;
      float shaft = smoothstep(-width * 1.9, -width * 0.1, aside) * smoothstep(width * 0.62 + 0.12, width * 0.36, aside);
      shaft *= smoothstep(-0.3, 0.7, along) * smoothstep(5.6, 0.8, along);
      colour = mix(colour, vec3(0.62, 0.78, 0.92), inFront * shaft * 0.84);
      colour = mix(colour, vec3(0.80, 0.91, 0.98), inFront * exp(-from * from * 1.5) * 0.6);
      // Two hairlines in it, and two thin arcs over the planet.
      float lineLeft = abs(dot(place - vec2(-2.59, 3.39), normalize(vec2(1.85, 1.25))));
      float lineRight = abs(dot(place - vec2(-2.44, 3.39), normalize(vec2(1.85, 1.10))));
      float pixel = fwidth(place.x) + fwidth(place.y);
      float hair = smoothstep(0.012 + pixel, 0.0, lineLeft) + 0.7 * smoothstep(0.01 + pixel, 0.0, lineRight);
      hair *= smoothstep(1.2, 2.4, place.y) * smoothstep(5.5, 3.6, place.y) * step(place.x, -0.4);
      vec2 toArc = place - vec2(-0.51, 1.83);
      float turn = atan(toArc.y, toArc.x);
      float arc = smoothstep(0.022 + pixel, 0.0, abs(length(toArc) - 0.815)) * smoothstep(-0.95, 0.0, turn) * smoothstep(2.7, 1.0, turn);
      vec2 toOther = place - vec2(-1.75, 0.35);
      float other = smoothstep(0.016 + pixel, 0.0, abs(length(toOther) - 1.96)) * smoothstep(0.35, 0.7, atan(toOther.y, toOther.x)) * smoothstep(1.35, 1.0, atan(toOther.y, toOther.x));
      colour += vec3(0.30, 0.42, 0.56) * inFront * (hair * 0.4 + arc * 0.42 + other * 0.16);

      // The planet: a dark ball, bluer toward the star, with a thin bright rim.
      float middle = length(place);
      hidden = smoothstep(1.003, 0.997 - pixel * 0.5, middle) * inFront;
      float toStar = exp(-from * 0.95);
      vec3 ball = mix(vec3(0.085, 0.15, 0.28), vec3(0.24, 0.42, 0.70), toStar);
      ball = mix(ball, vec3(0.22, 0.38, 0.61), 0.6 * smoothstep(0.65, -0.5, place.y));
      ball += vec3(0.02, 0.03, 0.05) * (noise(place * vec2(2.0, 7.0) + 9.0) - 0.5);
      float inner = smoothstep(0.90, 1.0, middle);
      ball += vec3(0.05, 0.11, 0.19) * inner * inner * (0.35 + 0.65 * smoothstep(-0.6, 0.9, dot(normalize(place), star)));
      colour = mix(colour, ball, hidden * (1.0 - 0.3 * smoothstep(0.26, 0.02, up)));
      float rim = smoothstep(0.012 + pixel, 0.0, abs(middle - 1.0)) * smoothstep(-0.25, 0.75, dot(place, vec2(-0.30, 0.95)));
      colour += vec3(0.07, 0.15, 0.18) * rim * inFront;

      // The star, with fine rays that reach over the planet's edge.
      float heart = exp(-from * from * 420.0) * 1.1 + exp(-from * 9.0) * 0.36;
      float heading = atan(off.y, off.x);
      float rays = 0.0;
      rays += pow(max(cos(heading + 0.62), 0.0), 500.0) * smoothstep(1.15, 0.0, from);
      rays += pow(max(cos(heading + 1.02), 0.0), 620.0) * smoothstep(1.0, 0.0, from);
      rays += pow(max(cos(heading + 1.40), 0.0), 420.0) * smoothstep(0.85, 0.0, from);
      rays += pow(max(cos(heading + 0.27), 0.0), 420.0) * smoothstep(1.1, 0.0, from) * 0.7;
      rays += pow(max(cos(heading + 1.95), 0.0), 380.0) * smoothstep(0.6, 0.0, from) * 0.8;
      rays += pow(max(cos(heading - 0.72), 0.0), 380.0) * smoothstep(0.55, 0.0, from) * 0.7;
      rays += pow(max(cos(heading - 2.75), 0.0), 380.0) * smoothstep(0.6, 0.0, from) * 0.6;
      colour += vec3(0.86, 0.95, 1.0) * inFront * (heart + rays * 0.15);
      stars *= 1.0 - clamp(inFront * (haze * 1.6 + shaft + 0.45), 0.0, 1.0);
    }
    colour += vec3(0.80, 0.90, 1.0) * stars * (1.0 - hidden) * sky * (1.0 - 0.85 * cloudiness);
    // Wisps of blue mist low over the horizon.
    vec2 flatWay = normalize(way.xz + vec2(0.00001));
    float wisps = noise(flatWay * 4.6 + vec2(40.0, up * 17.0)) * 0.6 + noise(flatWay.yx * 11.0 + vec2(up * 21.0, 70.0 - up * 30.0)) * 0.4;
    colour = mix(colour, vec3(0.20, 0.42, 0.68), (1.0 - hidden * 0.6) * smoothstep(0.30, 0.0, up) * smoothstep(0.30, 0.85, wisps) * 0.62);
    // What rain there is here comes with a dim blue veil.
    colour = mix(colour, vec3(0.13, 0.21, 0.33), cloudiness * 0.52 * (1.0 - hidden * 0.4));
    colour = mix(farColour, colour, smoothstep(-0.05, 0.035, up));
    gl_FragColor = vec4(showInWeather(toLight(colour), 0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Gives the pond's sky ball this place's own sky. The ball, and how it goes along
// with the eye, stay the pond's. The old material goes with the old sky.
export function hangSky(THREE, pond, shared, settings) {
  const old = pond.sky.mesh.material;
  pond.sky.mesh.material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: SKY_VERTEX,
    fragmentShader: shownCode(settings) + SKY_FRAGMENT,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  old.dispose();
}

// The numbers behind the noise, for the uniforms.
export function makeNoiseNumbers(THREE) {
  return makeCornerNumbers(THREE);
}

// The rosy light that rises from the disc to the gold ball: a soft pillar, brightest at
// its foot, gone at its edges.
export function makeDiscGlow(THREE, shared) {
  const material = new THREE.ShaderMaterial({
    uniforms: { seconds: shared.seconds },
    vertexShader: `
      varying float vUp;
      varying float vFront;
      void main() {
        vUp = uv.y;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vFront = abs(dot(normalize(normalMatrix * normal), normalize(seen.xyz)));
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: `
      uniform float seconds;
      varying float vUp;
      varying float vFront;
      void main() {
        float strength = pow(max(1.0 - vUp, 0.0), 1.4) * vFront * vFront * (0.85 + 0.15 * sin(seconds * 1.3 + vUp * 5.0));
        gl_FragColor = vec4(vec3(1.0, 0.24, 0.72) * strength * 0.55, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 2.3, 20, 1, true), material);
  pillar.name = "around-disc-glow";
  pillar.position.set(DISC.x, DISC.top + 1.6, DISC.z);
  pillar.renderOrder = 2;
  return pillar;
}
