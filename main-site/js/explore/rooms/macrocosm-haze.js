// Explore: the haze of Macrocosm for an eye that can be anywhere. The game only
// ever looks towards the curtain, so its own haze (HAZE_CODE) knows one direction.
// This one shines on the left and round the gate, is clear and dark on the right,
// turns into the pale mist of the outside, and cuts away the walls between you
// and the hall when you look in from there. adaptHaze() puts it into every
// surface of the scene in place of the other.
import { HAZE_CODE } from "../../play/macrocosm-scene-room.js";
import { changeWords } from "./macrocosm-look.js";
import { GATE, HALL } from "./macrocosm-plan.js";

// What goes when you are past a wall: [x, y, z, far, from], pointing out of the
// hall. All that lies past `far` is cut once the eye is past `from`.
const OPENINGS = [
  [1, 0, 0, HALL.right - 4.7, HALL.right + 2.5],
  [-1, 0, 0, -HALL.left - 2.6, -HALL.left + 2.5],
  [0, 1, 0, 30, HALL.top + 3],
  [0, -1, 0, 21, -HALL.bottom + 1],
  [0, 0, 1, HALL.front - 4.7, HALL.front + 1],
  [0, 0, -1, 59, -HALL.back + 2.5],
];
// The gate reaches from wall to wall, and stays whole from the sides: [z from, z to].
const WHOLE = [GATE[0] - 0.4, GATE[1] + 0.8];
// Nothing further out than this belongs to the hall, so nothing there is cut.
const MARGIN = 4;
const LOWEST_CUT = HALL.bottom - 5.5;
// How long a wall takes to go.
const OPEN_SECONDS = 0.3;
// Somebody who is suddenly this much further on has jumped there, and sees no fade.
const JUMP_METRES = 6;
// The game's own walls go on far above the roof and past the back wall, where
// nobody could see them. Here somebody can, so these ends never show.
const ROOF_CUT = HALL.top + 2.6;
const BACK_CUT = HALL.back - 3.5;
const BACK_END = HALL.back - 24;
// The two lights that the haze shines round: what lies over the left side of the hall's back,
// and what comes in through the gate. On the right the back is plain and dark.
const PALE_SIDE = [-34, -58];
const WAY_IN = [0, HALL.front + 4];

// How thick the haze is, against that of the game's small hall.
const AIR = 0.46;

// A number as the shaders want it.
function shaderNumber(value) {
  return value.toFixed(4);
}

const ADAPTED_CODE = `
  uniform vec3 fogColour;
  uniform float hazeAmount;
  uniform float swell;
  uniform vec4 waves;
  uniform vec4 uOpenings[${OPENINGS.length}];
  uniform float uOpenShares[${OPENINGS.length}];
  uniform float uOpenMost;
  uniform float uAir;
  uniform float uOutside;
  float waveLight(vec3 world) {
    float away = length(world.xz - vec2(0.0, -2.0)) + max(world.y, 0.0) * 0.8;
    vec2 miss = (vec2(away) - waves.xz) / vec2(1.0, 0.8);
    vec2 rings = exp(-miss * miss / mix(vec2(16.0), vec2(1.6), step(vec2(0.0), miss)));
    return dot(rings, waves.yw);
  }
  bool isOpenedAt(vec3 world) {
    bool isOverHall = world.x > ${shaderNumber(HALL.left - MARGIN)} && world.x < ${shaderNumber(HALL.right + MARGIN)} && world.z > ${shaderNumber(BACK_END)} && world.z < ${shaderNumber(HALL.front + MARGIN)};
    if (isOverHall && (world.y > ${shaderNumber(ROOF_CUT)} || world.z < ${shaderNumber(BACK_CUT)})) {
      return true;
    }
    if (uOpenMost < 0.001 || !isOverHall || world.y < ${shaderNumber(LOWEST_CUT)}) {
      return false;
    }
    bool isGate = world.z > ${shaderNumber(WHOLE[0])} && world.z < ${shaderNumber(WHOLE[1])};
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01;
    for (int index = 0; index < ${OPENINGS.length}; index += 1) {
      if (isGate && uOpenings[index].x != 0.0) {
        continue;
      }
      if (uOpenShares[index] > grain && dot(uOpenings[index].xyz, world) > uOpenings[index].w) {
        return true;
      }
    }
    return false;
  }
  // How brightly a light at the end of the hall shines in a direction: x close round it, y wide.
  vec2 shineOf(vec2 light, vec2 level, float slim) {
    vec2 toLight = light - cameraPosition.xz;
    float miss = toLight.x * level.y - toLight.y * level.x;
    float ahead = dot(toLight, level);
    float near = miss / slim;
    float wide = miss / 30.0;
    return vec2(exp(-near * near) * smoothstep(-6.0, 16.0, ahead), exp(-wide * wide) * smoothstep(-24.0, 40.0, ahead));
  }
  vec3 hazeTint(vec3 way) {
    float flatness = max(length(way.xz), 0.001);
    vec2 level = way.xz / flatness;
    vec2 left = shineOf(vec2(${PALE_SIDE.map(shaderNumber).join(", ")}), level, 24.0) * smoothstep(0.03, 0.4, flatness);
    vec2 gate = shineOf(vec2(${WAY_IN.map(shaderNumber).join(", ")}), level, 9.0) * smoothstep(0.03, 0.4, flatness);
    // Darkest just under the floor's edge; deep below the haze is bright again.
    float height = mix(0.8, 1.0, smoothstep(-0.36, 0.1, way.y)) + 0.3 * smoothstep(-0.3, -0.9, way.y);
    // The right side stays clear and dark, the left one is full of light.
    float side = 0.5 - 0.5 * way.x;
    vec3 inside = fogColour * (0.17 + 0.3 * side * side + 0.13 * left.x + 0.13 * left.y + 0.2 * gate.y + 0.34 * gate.x) * height * (1.0 + swell * 0.4);
    if (uOutside < 0.001) {
      return inside;
    }
    // Outside a pale light hangs high in the mist, and far below it goes teal.
    float facing = dot(way, vec3(-0.27, 0.36, -0.893)) * 0.5 + 0.5;
    vec3 mist = mix(vec3(0.034, 0.052, 0.062), vec3(0.3, 0.36, 0.385), pow(max(facing, 0.0), 6.0));
    mist = mix(mist, vec3(0.022, 0.066, 0.074) * (0.7 + facing), smoothstep(0.02, -0.75, way.y));
    return mix(inside, mist, uOutside);
  }
  vec3 addHaze(vec3 colour, vec3 seen, float amount) {
    vec3 way = seen * mat3(viewMatrix);
    if (isOpenedAt(cameraPosition + way)) {
      discard;
    }
    float share = 1.0 - exp(-pow(length(seen) * amount * hazeAmount * uAir * 0.0185, 2.0));
    float bright = max(colour.r, max(colour.g, colour.b));
    colour *= 1.0 + 1.6 * waveLight(cameraPosition + way) / (1.0 + 5.0 * bright);
    return mix(colour, hazeTint(normalize(way)), share);
  }
`;
export { ADAPTED_CODE as MACROCOSM_HAZE };

// What a wall looks like where it is cut: the dark inside of the stone.
const HAZE_WORDS = "gl_FragColor.rgb = addHaze(gl_FragColor.rgb, -vViewPosition, 1.0);";
const CUT_FACE = `if (!gl_FrontFacing) { gl_FragColor.rgb = vec3(0.0035, 0.0075, 0.0095); } ${HAZE_WORDS}`;
// The beam is added to a finished picture in the game, but to plain light here.
const BEAM_WORDS = "(0.034 + swell * 0.03)";
const BEAM_CODE = "(0.0085 + swell * 0.008) * (1.0 - uOutside)";

// Makes the haze: { uniforms, adapt(thing), update({ eye, airShare, delta }) }.
// `extras` is what dressStone() in macrocosm-look.js wants in the stone's shaders,
// `noiseMap` the uniform with the picture of noise that they use.
export function createHaze(THREE, extras, noiseMap) {
  const planes = OPENINGS.map(([x, y, z, far]) => {
    return [x, y, z, far];
  });
  const shares = new Float32Array(OPENINGS.length);
  const uniforms = {
    uOpenings: { value: new Float32Array(planes.flat()) },
    uOpenShares: { value: shares },
    uOpenMost: { value: 0 },
    uAir: { value: 1 },
    uOutside: { value: 0 },
  };
  const adapted = new WeakSet();
  const lastEye = new THREE.Vector3(0, 1e5, 0);
  let count = 0;

  // One of Three.js' own materials: its shader is put together later on.
  function adaptBuiltIn(material) {
    const change = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    let extra = { name: "plain" };
    if (extras.has(material)) {
      extra = extras.get(material);
    }
    material.side = THREE.DoubleSide;
    material.shadowSide = THREE.BackSide;
    material.customProgramCacheKey = () => {
      return `${key} explore ${extra.name}`;
    };
    material.onBeforeCompile = (shader, renderer) => {
      change(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.uniforms.noiseMap = noiseMap;
      const { code = "", colour = "", light = "", normal = "", shine = "", last = "" } = extra;
      const added = [["color_fragment", colour], ["metalnessmap_fragment", shine], ["normal_fragment_maps", normal], ["emissivemap_fragment", light]];
      let fragment = shader.fragmentShader.replace(HAZE_CODE, () => { return `${ADAPTED_CODE}\n${code}`; }).replace(HAZE_WORDS, CUT_FACE)
        .replace("#include <opaque_fragment>", () => { return `${last}\n#include <opaque_fragment>`; });
      for (const [part, words] of added) {
        fragment = fragment.replace(`#include <${part}>`, () => { return `#include <${part}>\n${words}`; });
      }
      shader.fragmentShader = fragment;
    };
    material.needsUpdate = true;
  }

  function adaptMaterial(material) {
    if (adapted.has(material)) {
      return;
    }
    adapted.add(material);
    if (material.isMeshStandardMaterial === true || material.isMeshLambertMaterial === true) {
      count += 1;
      adaptBuiltIn(material);
      return;
    }
    if (typeof material.fragmentShader !== "string") {
      return;
    }
    changeWords(material);
    const isBeam = material.fragmentShader.includes(BEAM_WORDS);
    if (material.fragmentShader.includes(HAZE_CODE) || isBeam) {
      count += 1;
      let shader = material.fragmentShader.replace(HAZE_CODE, () => { return ADAPTED_CODE; });
      if (isBeam) {
        shader = `uniform float uOutside;\n${shader.replace(BEAM_WORDS, BEAM_CODE)}`;
      }
      material.fragmentShader = shader;
      Object.assign(material.uniforms, uniforms);
    }
    material.needsUpdate = true;
  }

  return {
    uniforms,
    adapt(thing) {
      thing.traverse((part) => {
        if (part.material !== undefined) {
          for (const material of [part.material].flat()) {
            adaptMaterial(material);
          }
        }
      });
      return count;
    },
    // Takes the place of the eye: `away` is how far outside the hall it is.
    update({ eye, away, airShare, delta }) {
      let step = delta / OPEN_SECONDS;
      if (lastEye.distanceTo(eye) > JUMP_METRES) {
        step = 1;
      }
      lastEye.copy(eye);
      let most = 0;
      OPENINGS.forEach(([x, y, z, far, from], index) => {
        const isPast = x * eye.x + y * eye.y + z * eye.z > from;
        let share = shares[index] - step;
        if (isPast) {
          share = shares[index] + step;
        }
        shares[index] = Math.min(1, Math.max(0, share));
        most = Math.max(most, shares[index]);
      });
      uniforms.uOpenMost.value = most;
      const outside = Math.min(1, away / 26);
      uniforms.uOutside.value = outside * outside * (3 - 2 * outside);
      // The hall is long, and clear enough to see from one end to the other.
      uniforms.uAir.value = (AIR * airShare) / (1 + away / 55);
    },
  };
}
