// Explore: how the flooded rooms take light. One shader does everything solid
// in them, from pillars to reeds, and air.glsl's haze is shared with the water.
//
// What gives light in a room: a handful of lamps, a faint light from all
// sides, and in the hall the long slit in its roof. What glows in the air are
// slanting boxes of haze (shafts of light), worked out for each pixel.

import { COURT, COURT_AT, HALL, YARD } from "./solve-the-riddle-flooded-plan.js";

export const MOST_LAMPS = 5;
export const MOST_SHAFTS = 4;

// The six sides of the flooded rooms, which open for an eye outside them:
// pointing out, with how far out each is cut.
export const OPEN_SIDES = [[-1, 0, 0, 15.6], [1, 0, 0, 15.6], [0, 0, 1, YARD.to + COURT_AT[2] - 2.6], [0, 0, -1, -49.6], [0, 1, 0, 9.9], [0, -1, 0, 1.7]];

// The haze between the eye and a place, and openUp(), which takes away what
// stands past an open side. The hall is narrower than the others, the cave has a
// lower roof, and the court and the yard lie higher: sideOf() says where each is cut.
export const AIR_CODE = `
  uniform vec4 uSides[6];
  uniform float uSideShares[6];
  uniform float uIsOpening;
  float sideOf(int index, float z) {
    float isHall = step(${(HALL.from - 0.6).toFixed(1)}, z) * step(z, ${(HALL.to + 0.9).toFixed(1)});
    float isHigh = step(${(COURT.from + COURT_AT[2] - 0.2).toFixed(1)}, z);
    float isCave = step(${(HALL.to + 0.9).toFixed(1)}, z) * (1.0 - isHigh);
    if (index < 2) {
      return -4.6 * isHall;
    }
    if (index == 4) {
      return ${COURT_AT[1].toFixed(1)} * isHigh - 5.7 * isCave;
    }
    if (index == 5) {
      return -${COURT_AT[1].toFixed(1)} * isHigh;
    }
    return 0.0;
  }
  void openUp(vec3 place) {
    if (uIsOpening > 0.0) {
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01;
      for (int index = 0; index < 6; index++) {
        if (uSideShares[index] > grain && dot(uSides[index].xyz, place) > uSides[index].w + sideOf(index, place.z)) {
          discard;
        }
      }
    }
  }
  uniform sampler2D uNoise;
  uniform vec3 uFog;
  uniform float uDensity;
  uniform float uThin;
  uniform float uDark;
  uniform float uSeconds;
  uniform vec3 uShaftMiddle[${MOST_SHAFTS}];
  uniform vec3 uShaftHalf[${MOST_SHAFTS}];
  uniform vec3 uShaftColour[${MOST_SHAFTS}];
  uniform vec2 uShaftLean[${MOST_SHAFTS}];
  vec3 throughAir(vec3 colour, vec3 place, vec3 eye) {
    vec3 way = place - eye;
    float far = length(way);
    way /= max(far, 0.0001);
    float density = uDensity * uThin;
    float clear = exp(-far * density);
    vec3 glow = uFog * (1.0 - clear);
    for (int index = 0; index < ${MOST_SHAFTS}; index++) {
      vec3 start = eye - uShaftMiddle[index];
      vec3 along = way;
      // A leaning shaft is an upright box in slanting coordinates.
      start.xz -= uShaftLean[index] * start.y;
      along.xz -= uShaftLean[index] * along.y;
      vec3 one = (-uShaftHalf[index] - start) / (along + vec3(0.00001));
      vec3 two = (uShaftHalf[index] - start) / (along + vec3(0.00001));
      vec3 low = min(one, two);
      vec3 high = max(one, two);
      float enter = max(max(low.x, max(low.y, low.z)), 0.0);
      float leave = min(min(high.x, min(high.y, high.z)), far);
      if (leave > enter) {
        vec3 middle = (start + along * (enter + leave) * 0.5) / uShaftHalf[index];
        vec3 soft = 1.0 - smoothstep(vec3(0.35), vec3(1.0), abs(middle));
        vec3 real = eye + way * (enter + leave) * 0.5;
        float cloud = 0.45 + 1.1 * texture2D(uNoise, vec2(real.x * 0.05 + real.z * 0.07, real.y * 0.022 - uSeconds * 0.004)).r;
        // A very bright one is a sight from afar; from within it is thin air.
        float sight = mix(1.0, 0.03 + 0.97 * smoothstep(1.0, 20.0, enter), step(0.0125, uShaftColour[index].g));
        glow += uShaftColour[index] * sight * (leave - enter) * (0.25 + 0.75 * soft.x) * soft.y * (0.4 + 0.6 * soft.z) * cloud * exp(-enter * density * 0.5);
      }
    }
    return (colour * clear + glow) * uDark;
  }
`;

const VERTEX = `
  attribute vec4 aTint;
  attribute vec2 aMark;
  uniform float uSeconds;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vMark;
  void main() {
    vec3 place = position;
    // Reeds and leaves move a little; the mark says how much at this corner.
    if (aMark.x > 3.5) {
      float sway = sin(uSeconds * 0.9 + place.x * 0.7 + place.z * 0.5) * 0.6 + sin(uSeconds * 2.1 + place.x * 2.3) * 0.25;
      place.xz += vec2(sway, sway * 0.6) * aMark.y * 0.09;
    }
    vPlace = place;
    vNormal = normal;
    vUv = uv;
    vTint = aTint;
    vMark = aMark;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }
`;

const FRAGMENT = `
  uniform sampler2D uPale;
  uniform sampler2D uCut;
  uniform sampler2D uMoss;
  uniform sampler2D uWoven;
  uniform sampler2D uCards;
  uniform vec3 uSkyLight;
  uniform vec3 uGroundLight;
  uniform vec4 uLampPlace[${MOST_LAMPS}];
  uniform vec3 uLampColour[${MOST_LAMPS}];
  // The slit: its height, half its width, where it ends, and how bright.
  uniform vec4 uSlit;
  uniform vec2 uSlitEnds;
  uniform vec3 uSlitColour;
  uniform float uWater;
  uniform float uMossShare;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vMark;
  ${AIR_CODE}

  vec4 pictureAt(vec2 spot, vec2 acrossX, vec2 acrossY) {
    if (vMark.x > 1.5 && vMark.x < 2.5 && vMark.y > 0.15) {
      // Bark: worn stone drawn out into long fibres.
      const vec2 FIBRES = vec2(1.6, 0.11);
      return textureGrad(uPale, spot * FIBRES, acrossX * FIBRES, acrossY * FIBRES);
    }
    if (vMark.x < 0.5) {
      return textureGrad(uPale, spot, acrossX, acrossY);
    }
    if (vMark.x < 1.5) {
      return textureGrad(uCut, spot, acrossX, acrossY);
    }
    if (vMark.x < 2.5) {
      return textureGrad(uMoss, spot, acrossX, acrossY);
    }
    return textureGrad(uWoven, spot, acrossX, acrossY);
  }

  void main() {
    openUp(vPlace);
    vec2 acrossX = dFdx(vUv);
    vec2 acrossY = dFdy(vUv);
    vec3 alongX = dFdx(vPlace);
    vec3 alongY = dFdy(vPlace);
    vec3 toEye = normalize(cameraPosition - vPlace);
    vec3 normal = normalize(vNormal + vec3(0.00001));
    // Moss and bark are lit as they lie: turned towards the eye, their edges
    // would go black.
    if (dot(normal, toEye) < 0.0 && (vMark.x < 1.5 || vMark.x > 2.5)) {
      normal = -normal;
    }
    vec3 facing = normal;
    float far = length(cameraPosition - vPlace);
    float through = 0.0;
    float shine = 0.0;
    vec3 colour;
    #ifdef CARDS
      vec4 card = texture2D(uCards, vUv);
      if (card.a < 0.45) {
        discard;
      }
      colour = pow(card.rgb, vec3(2.2)) * vTint.rgb;
      through = 0.6;
    #else
    if (vMark.x > 3.5) {
      // A leaf or a blade: a plain colour that light shines through.
      float rib = abs(vUv.x - 0.5);
      float veins = smoothstep(0.7, 1.0, abs(sin((vUv.y * 1.3 - rib * 0.8) * 24.0)));
      colour = vTint.rgb * mix(1.0, (0.8 + 0.6 * smoothstep(0.05, 0.015, rib) + 0.16 * veins) * (0.84 + 0.5 * rib), smoothstep(9.0, 3.0, far));
      through = 0.75;
    } else {
      vec4 sampled = pictureAt(vUv, acrossX, acrossY);
      #ifdef RELIEF
        if (far < 34.0) {
          float right = pictureAt(vUv + acrossX, acrossX, acrossY).g - sampled.g;
          float up = pictureAt(vUv + acrossY, acrossX, acrossY).g - sampled.g;
          float relief = 0.05;
          if (vMark.x > 1.5) {
            relief = 0.075;
          }
          relief *= 1.0 - far / 34.0;
          vec3 crossY = cross(alongY, normal);
          vec3 crossX = cross(normal, alongX);
          float area = dot(alongX, crossY);
          normal = normalize((abs(area) + 0.000000001) * normal - sign(area) * relief * (right * crossY + up * crossX));
        }
      #endif
      vec3 broad = texture2D(uNoise, vPlace.xz * 0.043 + vPlace.y * 0.031).rgb;
      vec3 rough = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y) * 0.31).rgb;
      float level = abs(facing.y);
      if (vMark.x < 0.5) {
        colour = mix(vec3(0.028, 0.032, 0.026), vec3(0.38, 0.4, 0.345), sampled.r);
        shine = 0.12;
      } else if (vMark.x < 1.5) {
        colour = mix(vec3(0.016, 0.0205, 0.017), vec3(0.165, 0.182, 0.152), sampled.r * (0.35 + 0.75 * sampled.r));
        shine = 0.5 * sampled.b;
      } else if (vMark.x < 2.5 && vMark.y > 0.15) {
        colour = mix(vec3(0.012, 0.012, 0.012), vec3(0.4, 0.42, 0.4), smoothstep(0.25, 0.85, sampled.r) * (0.5 + 0.7 * rough.g));
      } else if (vMark.x < 2.5) {
        colour = mix(vec3(0.018, 0.024, 0.009), vec3(0.34, 0.39, 0.16), sampled.r * sampled.r);
        colour = mix(colour, vec3(0.05, 0.028, 0.013) * (0.4 + sampled.r), smoothstep(0.66, 0.8, broad.g + rough.g * 0.35 - 0.2) * 0.7);
      } else {
        colour = mix(vec3(0.01, 0.007, 0.004), vec3(0.42, 0.4, 0.34), sampled.r * sampled.r);
        shine = 0.35 * sampled.b;
      }
      colour *= vTint.rgb;
      float height = vPlace.y - uWater;
      if (vMark.x < 1.5) {
        // Black water has run down from every ledge, in long uneven streaks.
        float runs = texture2D(uNoise, vec2((vPlace.x + vPlace.z) * 0.37, vPlace.y * 0.021 + broad.r * 0.3)).g;
        float blot = texture2D(uNoise, vec2(vPlace.x + vPlace.z * 0.9, vPlace.y * 1.1) * 0.071).r;
        float speck = texture2D(uNoise, vec2(vPlace.x + vPlace.z * 1.1, vPlace.y) * 1.7).g;
        float dirt = smoothstep(0.68, 0.88, runs * 0.62 + blot * 0.62 + vMark.y * 0.32 - 0.16) * (1.0 - level);
        dirt *= 0.55 + 0.6 * rough.g;
        colour *= 1.0 - 0.8 * clamp(dirt, 0.0, 1.0);
        // Black crusts eat into the stone here and there, ragged and full of
        // pale specks, and lime green towards their feet.
        float crust = smoothstep(0.08, 0.3, vMark.y) * smoothstep(0.655, 0.76, blot * 0.86 + (rough.g - 0.5) * 0.34 + (speck - 0.5) * 0.3 + vMark.y * 0.1) * (1.0 - level) * step(vMark.x, 0.5);
        crust *= smoothstep(7.5, 3.5, height + (blot - 0.5) * 5.0);
        vec3 crusted = mix(vec3(0.011, 0.014, 0.0095), vec3(0.075, 0.17, 0.022), smoothstep(2.6, 1.0, height + (rough.r - 0.5) * 2.4) * smoothstep(0.42, 0.62, rough.g) * smoothstep(0.35, 0.7, vMark.y));
        colour = mix(colour, crusted * (0.6 + speck * 0.8), crust * 0.94);
        // Green slime where the water stood, lime green in places.
        float slime = smoothstep(2.9, 0.1, height + (blot - 0.5) * 4.5 + (rough.r - 0.5) * 1.7) * step(vMark.x, 0.5) + smoothstep(1.2, 0.0, height + (blot - 0.5) * 2.0) * 0.6;
        colour = mix(colour, mix(vec3(0.02, 0.028, 0.012), vec3(0.09, 0.19, 0.03), smoothstep(0.5, 0.85, rough.g * 0.5 + blot * 0.6)) * (0.35 + sampled.r), clamp(slime, 0.0, 0.88) * (0.35 + 0.65 * smoothstep(0.4, 0.6, blot)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, vMark.y)) * (1.0 - 0.75 * level));
        // Moss on what lies flat.
        float moss = smoothstep(0.75, 0.95, level) * smoothstep(0.52, 0.66, broad.g * 0.6 + rough.r * 0.5 + uMossShare) * step(0.0, normal.y);
        vec4 mossy = textureGrad(uMoss, vPlace.xz * 0.3, dFdx(vPlace.xz) * 0.3, dFdy(vPlace.xz) * 0.3);
        colour = mix(colour, mix(vec3(0.012, 0.014, 0.003), vec3(0.2, 0.235, 0.085), mossy.r * mossy.r), moss);
        shine *= 1.0 - moss;
      }
      // Wet and dark right over the water, and everything is dim under it.
      float wet = smoothstep(0.32, 0.02, height + (rough.r - 0.5) * 0.24);
        if (vMark.x > 1.5 && vMark.x < 2.5) {
          wet = 0.5 * smoothstep(0.1, 0.0, height);
        }
      colour *= 1.0 - 0.5 * wet;
      shine += wet * 0.25 * step(vMark.x, 1.5);
      if (height < 0.0) {
        colour *= exp(height * vec3(2.4, 1.3, 1.9));
        shine = 0.0;
      }
    }
    #endif

    vec3 light = mix(uGroundLight, uSkyLight, normal.y * 0.5 + 0.5);
    vec3 gleam = vec3(0.0);
    vec3 mirrored = reflect(-toEye, normal);
    for (int index = 0; index < ${MOST_LAMPS}; index++) {
      vec3 way = uLampPlace[index].xyz - vPlace;
      float gap = dot(way, way);
      float reach = uLampPlace[index].w * uLampPlace[index].w;
      float share = 1.0 / (1.0 + gap * 9.0 / reach) * smoothstep(reach * 2.2, 0.0, gap);
      way *= inversesqrt(max(gap, 0.0001));
      float facingLamp = dot(normal, way);
      light += uLampColour[index] * share * mix(max(facingLamp * 0.9 + 0.1, 0.0), 0.35 + 0.35 * abs(facingLamp), through);
      gleam += uLampColour[index] * share * pow(max(dot(mirrored, way), 0.0), 26.0) * shine;
    }
    if (uSlit.w > 0.0) {
      // The slit is a long lamp. The deep slabs beside it keep its light to the
      // middle of the hall, and it fades towards both its ends.
      float foot = uSlit.z;
      float rise = max(uSlit.x - vPlace.y, 0.5);
      float across = abs(vPlace.x);
      float passes = across + (-uSlit.y - across) * clamp((foot - vPlace.y) / rise, 0.0, 1.0);
      float open = smoothstep(uSlit.y + 1.4, uSlit.y - 2.6, passes);
      float ends = smoothstep(uSlitEnds.x - 9.0, uSlitEnds.x + 5.0, vPlace.z) * smoothstep(uSlitEnds.y + 5.0, uSlitEnds.y - 9.0, vPlace.z);
      vec3 above = normalize(vec3(-vPlace.x, rise, 0.0));
      vec3 behind = normalize(vec3(-vPlace.x, rise, 13.0));
      vec3 before = normalize(vec3(-vPlace.x, rise, -13.0));
      float lit = max(dot(normal, above), 0.0) + 0.9 * max(dot(normal, behind), 0.0) + 0.9 * max(dot(normal, before), 0.0);
      lit = mix(lit, 1.2, through);
      light += uSlitColour * uSlit.w * lit * open * ends * (10.0 / (rise + 2.0));
      gleam += uSlitColour * uSlit.w * pow(max(mirrored.y, 0.0), 12.0) * smoothstep(3.0, 0.0, abs(vPlace.x + mirrored.x / max(mirrored.y, 0.05) * rise)) * shine * open * ends;
    }
    // Dark where things meet the ground, as light doesn't get there.
    float corner = 1.0;
    if (vMark.x < 1.5) {
      corner = 0.5 + 0.5 * smoothstep(0.0, 1.8, vPlace.y - uWater);
      corner = mix(corner, 1.0, abs(facing.y));
    }
    vec3 lit = colour * light * corner + gleam + colour * vTint.a;
    gl_FragColor = vec4(throughAir(lit, vPlace, cameraPosition), 1.0);
  }
`;

// Light that isn't there to touch: the open sky over the slit, lamps, and
// light in doorways. The tint is its colour and its fourth part how soft its
// sides are.
const LIGHT_VERTEX = `
  attribute vec4 aTint;
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec4 vTint;
  void main() {
    vPlace = position;
    vUv = uv;
    vTint = aTint;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;
const LIGHT_FRAGMENT = `
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec4 vTint;
  ${AIR_CODE}
  void main() {
    openUp(vPlace);
    // Somebody outside the rooms doesn't see the open sky over their roofs.
    if (uIsOpening > 0.0 && vPlace.y > 19.5) {
      discard;
    }
    vec2 side = abs(vUv * 2.0 - 1.0);
    float across = 1.0 - smoothstep(1.0 - max(vTint.a, 0.001), 1.0, side.x);
    float up = mix(1.0, pow(max(1.0 - vUv.y, 0.0), 1.6) * smoothstep(0.0, 0.04, vUv.y), step(0.4, vTint.a));
    float cloud = 0.7 + 0.6 * texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y) * 0.13 + uSeconds * 0.006).r;
    float far = length(vPlace - cameraPosition);
    float nearby = smoothstep(0.3, 2.5, far);
    gl_FragColor = vec4(vTint.rgb * across * up * cloud * nearby * exp(-far * uDensity * uThin * 0.6) * uDark, 1.0);
  }
`;

// Joins a list of lists into one, filled up with noughts to its full length.
function flat(list, most, size) {
  const numbers = new Float32Array(most * size);
  list.slice(0, most).forEach((entry, index) => { numbers.set(entry, index * size); });
  return numbers;
}

// What every material of the rooms shares: { uniforms, setMoment(...) }.
export function createSharedLook(pictures) {
  return {
    uNoise: { value: pictures.noise }, uPale: { value: pictures.pale }, uCut: { value: pictures.dark }, uMoss: { value: pictures.moss }, uWoven: { value: pictures.woven }, uCards: { value: pictures.cards },
    uThin: { value: 1 }, uDark: { value: 1 }, uSeconds: { value: 0 },
    uSides: { value: flat(OPEN_SIDES, 6, 4) }, uSideShares: { value: new Float32Array(6) }, uIsOpening: { value: 0 },
  };
}

// The light of one room as uniforms. `light` is { sky, ground, fog, density,
// lamps: [[x, y, z, reach, red, green, blue]], slit, shafts: [{ middle, half,
// lean, colour }], water, moss }.
export function lightUniforms(light) {
  const { sky, ground, fog, density, lamps, slit = null, shafts = [], water, moss = 0 } = light;
  const lampPlaces = lamps.map((lamp) => { return lamp.slice(0, 4); });
  while (lampPlaces.length < MOST_LAMPS) {
    lampPlaces.push([0, -900, 0, 0.01]);
  }
  const uniforms = {
    uSkyLight: { value: sky }, uGroundLight: { value: ground }, uFog: { value: fog }, uDensity: { value: density },
    uLampPlace: { value: flat(lampPlaces, MOST_LAMPS, 4) }, uLampColour: { value: flat(lamps.map((lamp) => { return lamp.slice(4, 7); }), MOST_LAMPS, 3) },
    uSlit: { value: [0, 0, 0, 0] }, uSlitEnds: { value: [0, 0] }, uSlitColour: { value: [0, 0, 0] },
    uShaftMiddle: { value: flat(shafts.map((shaft) => { return shaft.middle; }), MOST_SHAFTS, 3) },
    uShaftHalf: { value: flat(Array.from({ length: MOST_SHAFTS }, (unused, index) => { if (shafts[index] === undefined) { return [0.001, 0.001, 0.001]; } return shafts[index].half; }), MOST_SHAFTS, 3) },
    uShaftColour: { value: flat(shafts.map((shaft) => { return shaft.colour; }), MOST_SHAFTS, 3) },
    uShaftLean: { value: flat(shafts.map((shaft) => { return shaft.lean; }), MOST_SHAFTS, 2) },
    uWater: { value: water }, uMossShare: { value: moss },
  };
  if (slit !== null) {
    uniforms.uSlit.value = [slit.top, slit.half, slit.foot, slit.strength];
    uniforms.uSlitEnds.value = slit.ends;
    uniforms.uSlitColour.value = slit.colour;
  }
  return uniforms;
}

// Makes the materials of one room: { solid, cards, light }.
export function createRoomMaterials(THREE, { shared, light, quality }) {
  const uniforms = { ...shared, ...lightUniforms(light) };
  const defines = {};
  if (quality !== "low") {
    defines.RELIEF = 1;
  }
  return {
    uniforms,
    solid: new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms }, defines, side: THREE.DoubleSide }),
    cards: new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms }, defines: { CARDS: 1 }, side: THREE.DoubleSide }),
    light: new THREE.ShaderMaterial({ vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, uniforms: { ...uniforms }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
  };
}
