// Explore: the light in the shaft under the hatch of Ishtar Chronoscopic
// Analysis. After the pictures: daylight that fades below the door, a red
// light on the right-hand wall, a glow like embers at the foot of the slope,
// and cold green-blue air in the hall behind it, with the door's orange lamps.
// The scene's own surfaces are used, but with this light and this air.
import { SUN } from "../../play/reestablish-power-scene-surface.js";
import { COLLAR, HALL, LANDING, LOW_FLOOR, SHAFT } from "./reestablish-power-shaft-plan.js";

// How many places on the way to the eye the air is looked at.
const AIR_STEPS = { high: 8, medium: 6, low: 4 };

// The scene's words that are replaced. Each has to be there.
const LIGHT_WORDS = "light += mix(uGroundLight, uSkyLight, lift) * open * (0.8 + 0.4 * close.g);";
const HAZE_WORDS = "float thick = 1.0 - exp(-far * uAir * exp(-max(0.0, vPlace.y) * 0.006));";
const AIR_WORDS = "colour = mix(colour, air, thick);";
const START_WORDS = "void main() {";
const PAINT_WORDS = "vec4 painted = texture2D(uPaint, vUv);";
// The steel in the street is far more rusted than down here.
const CALM_STEEL = "vec4 painted = mix(texture2D(uPaint, vUv), texture2D(uPaint, vUv, 6.0), 0.62);";
// Rough concrete, grey and full of small pits, with a cast line now and then.
// Its spots are plain metres, because "concrete" is no paint of the scene.
const CONCRETE = `
    vec3 patches = texture2D(uNoise, vUv * 0.07).rgb;
    vec3 pits = texture2D(uNoise, vUv * 0.55 + 0.3).rgb;
    vec3 grit = texture2D(uNoise, vUv * 2.1).rgb;
    float pale = 0.33 + (patches.r - 0.5) * 0.2 + (grit.g - 0.5) * 0.07;
    pale *= 1.0 - 0.34 * smoothstep(0.62, 0.84, pits.b) * smoothstep(0.42, 0.7, grit.r);
    float castLine = abs(fract(vUv.y / 4.7 + 0.31) - 0.5) * 4.7;
    pale *= 1.0 - 0.4 * smoothstep(0.03, 0.012, castLine);
    vec4 painted = vec4(vec3(1.02, 1.0, 0.95) * pale, 1.0);`;

// A number as GLSL writes it.
function inShader(value) {
  return value.toFixed(3);
}

const SUN_LONG = Math.hypot(...SUN);
const TO_SUN = SUN.map((value) => { return inShader(value / SUN_LONG); }).join(", ");

const FUNCTIONS = `
  uniform float uDoor;
  const float FLOOR = ${inShader(LOW_FLOOR)};
  // How far down the slope a place is, from 0 to 1.
  float downAt(vec3 place) {
    return clamp((${inShader(SHAFT.startZ)} - place.z) / ${inShader(SHAFT.startZ - SHAFT.footZ)}, 0.0, 1.0);
  }
  float hallAt(vec3 place) {
    return smoothstep(${inShader(LANDING.end + 2.5)}, ${inShader(LANDING.end - 2)}, place.z);
  }
  // The light from a lamp at a place, softly round the corners as well.
  vec3 fromLamp(vec3 toLamp, vec3 normal, vec3 lamp, float fading) {
    float near = dot(toLamp, toLamp);
    return lamp * (0.12 + 0.88 * max(0.0, dot(normal, toLamp) / sqrt(near + 0.01))) / (1.0 + near * fading);
  }
  vec3 lightHere(vec3 place, vec3 normal) {
    float down = downAt(place);
    float deep = max(0.0, -place.y);
    // The slope: red from the left, a little stronger and weaker along the way.
    float swell = 0.72 + 0.28 * cos((place.z + 1.0) * 0.83);
    vec3 slope = mix(vec3(0.085, 0.03, 0.03), vec3(0.2, 0.052, 0.026), down);
    slope += vec3(2.3, 0.27, 0.2) * max(0.0, dot(normal, vec3(-0.9, 0.36, 0.24))) * swell * smoothstep(3.0, 11.0, deep);
    slope += fromLamp(vec3(0.0, FLOOR + 3.6, -20.0) - place, normal, vec3(4.9, 1.35, 0.23), 0.08);
    // Daylight through the door, as far as it's open.
    slope += vec3(1.0, 0.68, 0.5) * uDoor * exp(-deep * 0.15) * (0.4 + 0.6 * max(0.0, normal.y)) * step(place.y, 0.3);
    vec3 toSun = vec3(${TO_SUN});
    vec2 through = place.xz + toSun.xz * (deep / toSun.y);
    vec2 inside = vec2(${inShader(COLLAR.half)} * uDoor, ${inShader(COLLAR.half)}) - abs(through - vec2(0.0, ${inShader((COLLAR.near + COLLAR.far) / 2)}));
    slope += vec3(3.0, 2.3, 1.58) * max(0.0, dot(normal, toSun)) * smoothstep(0.0, 0.12, inside.x) * smoothstep(0.0, 0.12, inside.y);
    // The hall: one cold light over its middle, and what comes out of the shaft.
    vec3 hall = vec3(0.009, 0.042, 0.042);
    hall += fromLamp(vec3(1.0, FLOOR + 13.0, -39.4) - place, normal, vec3(0.5, 2.6, 2.4), 0.03);
    hall += fromLamp(vec3(0.0, FLOOR + 4.0, -23.5) - place, normal, vec3(1.3, 0.5, 0.16), 0.1);
    hall += fromLamp(vec3(0.0, FLOOR + 5.2, ${inShader(HALL.far + 2.6)}) - place, normal, vec3(5.0, 1.45, 0.17), 0.17);
    return mix(slope, hall, hallAt(place));
  }
  // The colour of the air at a place, and how thick it is.
  vec4 airHere(vec3 place) {
    float down = downAt(place);
    float deep = max(0.0, -place.y);
    float low = down * down * down;
    vec3 slope = mix(vec3(0.075, 0.02, 0.018), vec3(0.9, 0.27, 0.05), low) * mix(0.3, 1.0, smoothstep(-25.0, -18.5, place.z));
    slope += vec3(0.4, 0.27, 0.2) * uDoor * exp(-deep * 0.13);
    vec3 fromMiddle = place - vec3(1.0, FLOOR + 9.0, -34.0);
    vec3 hall = mix(vec3(0.012, 0.042, 0.038), vec3(0.06, 0.185, 0.162), exp(-dot(fromMiddle * fromMiddle, vec3(0.016, 0.006, 0.012))));
    vec3 fromDoor = place - vec3(0.0, FLOOR + 5.5, ${inShader(HALL.far)});
    hall += vec3(0.46, 0.15, 0.022) * exp(-dot(fromDoor, fromDoor) * 0.035);
    float inHall = hallAt(place);
    return vec4(mix(slope, hall, inHall), mix(mix(0.012, 0.045, low), 0.034, inHall) * step(place.y, 0.0));
  }
  // What is left of a colour after the air between it and the eye.
  vec3 throughAir(vec3 colour, vec3 eye, vec3 place, float grain) {
    vec3 stride = (place - eye) / float(AIR_STEPS);
    float reach = length(stride);
    vec3 gathered = vec3(0.0);
    float left = 1.0;
    for (int index = 0; index < AIR_STEPS; index++) {
      vec4 air = airHere(eye + stride * (float(index) + 0.2 + 0.6 * grain));
      float kept = exp(-air.a * reach);
      gathered += air.rgb * left * (1.0 - kept);
      left *= kept;
    }
    return colour * left + gathered;
  }
  ${START_WORDS}`;

// Lamps of its own, for what is lit by something small: [at, reach, colour].
const LAMPS = [
  [[-HALL.half - 1.2, LOW_FLOOR + 10.6, -37.8], 9, [1.7, 1.4, 0.72]],
  [[11.4, LOW_FLOOR + 9.2, -28], 4.5, [0.3, 0.75, 1.8]],
  [[-5.6, LOW_FLOOR + 1.9, -42.6], 4, [1.1, 0.65, 0.25]],
  [[5.6, LOW_FLOOR + 1.9, -42.6], 4, [1.1, 0.65, 0.25]],
  [[-4.6, LOW_FLOOR + 6.8, -21.6], 6, [2, 1.25, 0.6]],
  [[4.6, LOW_FLOOR + 6.8, -21.6], 6, [2, 1.25, 0.6]],
];

// Replaces `words` in a shader, or says what has changed.
function change(shader, words, ours) {
  if (!shader.includes(words)) {
    throw new Error(`the scene's shader no longer says: ${words}`);
  }
  return shader.replace(words, ours);
}

// Makes the surfaces of the shaft out of the scene's. Has to be called before
// the air of the scene is changed (reestablish-power-light.js). Returns
// { materialFor(paint), setDoor(share), dispose() }.
export function createShaftSurfaces(THREE, tools, quality) {
  const made = new Map();
  const door = { value: 0 };
  const [{ constructor: Vector4 }] = tools.materialFor("shaft", "steel").uniforms.uLampPlace.value;
  const lampPlaces = LAMPS.map(([at, reach]) => { return new Vector4(...at, reach); });
  const lampColours = LAMPS.map(([, , colour]) => { return new THREE.Color(...colour); });

  // One surface, changed once.
  function makeMaterial(paint) {
    const isConcrete = paint === "concrete";
    let base = paint;
    if (isConcrete) {
      base = "slab";
    }
    const material = tools.materialFor("shaft", base);
    let { fragmentShader } = material;
    const defines = { ...material.defines, AIR_STEPS: AIR_STEPS[quality] };
    if (isConcrete) {
      fragmentShader = change(fragmentShader, PAINT_WORDS, CONCRETE);
      // Its dents would be read from the slab's picture.
      delete defines.HAS_DENTS;
    } else if (paint === "steel") {
      fragmentShader = change(fragmentShader, PAINT_WORDS, CALM_STEEL);
    }
    fragmentShader = change(fragmentShader, LIGHT_WORDS, "light += lightHere(vPlace, normal) * (0.8 + 0.4 * close.g);");
    fragmentShader = change(fragmentShader, HAZE_WORDS, "float thick = 0.0;");
    fragmentShader = change(fragmentShader, AIR_WORDS, "colour = throughAir(colour, cameraPosition, vPlace, grain);");
    fragmentShader = change(fragmentShader, START_WORDS, FUNCTIONS);
    return new THREE.ShaderMaterial({
      vertexShader: material.vertexShader,
      fragmentShader,
      uniforms: { ...material.uniforms, uSunShare: { value: 0 }, uLampPlace: { value: lampPlaces }, uLampColour: { value: lampColours }, uDoor: door },
      defines,
    });
  }

  return {
    materialFor(paint) {
      if (!made.has(paint)) {
        made.set(paint, makeMaterial(paint));
      }
      return made.get(paint);
    },
    setDoor(share) {
      door.value = share;
    },
    dispose() {
      for (const material of made.values()) {
        material.dispose();
      }
    },
  };
}
