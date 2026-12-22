// Fishing: post-processing, the finishing touches on each frame.
//
// The pond is drawn off screen first, with more range than a screen can show
// (so the sun on the water can be brighter than white). Then, in order:
//   bloom        the brightest spots spill a soft glow round them
//   sun shafts   light streams down from the sky between the trees
//   sharpening   a light one, held back where the picture is already crisp
//   the grade    each pond's own warmth, colour, contrast and dark corners
//   dithering    noise too faint to see, so skies fade without stripes
// The last step also squeezes the range back to what a screen shows (tone
// mapping), which each material used to do for itself.
//
// scene.js makes one only on medium and high, and only where the browser can
// draw off screen in half floats (supportsPostProcessing). A device that
// drops to low during a visit keeps the grade and loses the glow and shafts.
//
// Fog, haze and rain colours are picked as they look on the screen, so
// pondColourFor() turns one into the colour that tone mapping brings back.

import { PLACE_LOOKS } from "./ponds/looks.js";

/* ------------------------------------------------------------------ */
/* Settings                                                             */
/* ------------------------------------------------------------------ */

// Per pond. Brightness is counted after the pond's exposure, 1 being white.
//   bloomStrength    how much glow is added
//   bloomThreshold   how bright a spot must be to glow at all
//   shaftStrength    how strong the sun shafts are under a clear sky
//   shaftColour      their colour
//   skyFrom, skyTo   the sky brightness that starts, and fully feeds, a shaft
//   warmth           multiplies red, green and blue
//   shadowTint       added to the darkest parts
//   saturation       1 leaves the colours alone
//   contrast         1 leaves it alone; more deepens darks and lifts lights
//   vignette         how much darker the far corners are
//   sharpness        0 for none
export const POST_LOOKS = {
  edz: {
    bloomStrength: 1.0, bloomThreshold: 0.8,
    shaftStrength: 0.14, shaftColour: "#ffe9c4", skyFrom: 0.5, skyTo: 1.0,
    warmth: [1.04, 1.0, 0.95], shadowTint: [0.0, 0.002, 0.004],
    saturation: 1.1, contrast: 1.12, vignette: 0.26, sharpness: 0.35,
  },
  nessus: {
    bloomStrength: 1.2, bloomThreshold: 0.8,
    shaftStrength: 0.2, shaftColour: "#d8fff0", skyFrom: 0.5, skyTo: 1.1,
    warmth: [1.02, 1.0, 1.0], shadowTint: [0.0, 0.003, 0.004],
    saturation: 1.05, contrast: 1.09, vignette: 0.24, sharpness: 0.35,
  },
  "throne-world": {
    bloomStrength: 0.9, bloomThreshold: 0.75,
    shaftStrength: 0.38, shaftColour: "#f3cf7c", skyFrom: 0.3, skyTo: 0.9,
    warmth: [1.03, 1.0, 0.94], shadowTint: [0.001, 0.004, 0.003],
    saturation: 1.08, contrast: 1.1, vignette: 0.32, sharpness: 0.35,
  },
};

for (const pondId of Object.keys(PLACE_LOOKS)) {
  POST_LOOKS[pondId] = PLACE_LOOKS[pondId].post;
}

// The glow is made from smaller and smaller copies of the frame: at most
// this many, stopping once a copy is this short.
const GLOW_COPIES = { high: 6, medium: 5 };
const SMALLEST_COPY_HEIGHT = 12;
const SHAFT_STEPS = { high: 28, medium: 18 };
// How far down the picture a shaft reaches, as a share of its height.
const SHAFT_REACH = 0.42;
// Nothing brighter than this goes into the glow, so one stray pixel can't
// light up the screen.
const BRIGHTEST = 3;

/* ------------------------------------------------------------------ */
/* Can this device do it?                                               */
/* ------------------------------------------------------------------ */

// Whether a WebGL 2 `context` can draw into a smoothed half-float picture.
// Tries a tiny one, because some phones say yes and then fail.
export function supportsPostProcessing(context) {
  const hasExtension = context.getExtension("EXT_color_buffer_float") !== null || context.getExtension("EXT_color_buffer_half_float") !== null;
  if (!hasExtension) {
    return false;
  }
  const buffer = context.createRenderbuffer();
  const framebuffer = context.createFramebuffer();
  context.bindRenderbuffer(context.RENDERBUFFER, buffer);
  context.renderbufferStorageMultisample(context.RENDERBUFFER, 4, context.RGBA16F, 8, 8);
  context.bindFramebuffer(context.FRAMEBUFFER, framebuffer);
  context.framebufferRenderbuffer(context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.RENDERBUFFER, buffer);
  const isComplete = context.checkFramebufferStatus(context.FRAMEBUFFER) === context.FRAMEBUFFER_COMPLETE;
  const hasNoError = context.getError() === context.NO_ERROR;
  context.bindFramebuffer(context.FRAMEBUFFER, null);
  context.deleteFramebuffer(framebuffer);
  context.deleteRenderbuffer(buffer);
  return isComplete && hasNoError;
}

/* ------------------------------------------------------------------ */
/* Undoing the tone mapping, for colours picked by eye                  */
/* ------------------------------------------------------------------ */

// The rows of the two matrices in Three.js's ACESFilmicToneMapping.
const ACES_INPUT = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
const ACES_OUTPUT = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];

// Solves matrix * answer = vector for a 3 by 3 matrix (Cramer's rule).
function solveThree(matrix, vector) {
  // The determinant of a 3 by 3 matrix given as rows.
  function determinant(rows) {
    return rows[0][0] * (rows[1][1] * rows[2][2] - rows[1][2] * rows[2][1])
      - rows[0][1] * (rows[1][0] * rows[2][2] - rows[1][2] * rows[2][0])
      + rows[0][2] * (rows[1][0] * rows[2][1] - rows[1][1] * rows[2][0]);
  }
  const whole = determinant(matrix);
  const answer = [];
  for (let column = 0; column < 3; column += 1) {
    const swapped = matrix.map((row, rowIndex) => {
      const copy = row.slice();
      copy[column] = vector[rowIndex];
      return copy;
    });
    answer.push(determinant(swapped) / whole);
  }
  return answer;
}

// The linear colour that ACESFilmicToneMapping turns into `shown`.
function undoAces(shown, exposure) {
  const fitted = solveThree(ACES_OUTPUT, shown).map((value) => {
    const level = Math.min(Math.max(value, 0), 0.97);
    // a v^2 + b v - c = 0, from the curve in RRTAndODTFit.
    const a = 1 - 0.983729 * level;
    const b = 0.0245786 - 0.432951 * level;
    const c = 0.000090537 + 0.238081 * level;
    return (Math.sqrt(b * b + 4 * a * c) - b) / (2 * a);
  });
  return solveThree(ACES_INPUT, fitted).map((value) => {
    return (Math.max(value, 0) * 0.6) / exposure;
  });
}

// The linear colour that NeutralToneMapping turns into `shown` (a very
// bright one comes back a little less pale than it went in).
function undoNeutral(shown, exposure) {
  const start = 0.76;
  const room = 1 - start;
  let colour = shown.slice();
  const peak = Math.max(...colour);
  if (peak > start) {
    const before = (room * room) / (1 - Math.min(peak, 0.97)) - room + start;
    colour = colour.map((value) => {
      return (value * before) / peak;
    });
  }
  const lowest = Math.max(Math.min(...colour), 0);
  let offset = 0.04;
  if (lowest < 0.04) {
    offset = 0.4 * Math.sqrt(lowest) - lowest;
  }
  return colour.map((value) => {
    return (value + offset) / exposure;
  });
}

// The linear colour ([red, green, blue]) to draw so that it looks like
// `shown` once `toneMapping` ("aces" or "neutral") and `exposure` are done.
export function pondColourFor(shown, toneMapping, exposure) {
  if (toneMapping === "neutral") {
    return undoNeutral(shown, exposure);
  }
  return undoAces(shown, exposure);
}

/* ------------------------------------------------------------------ */
/* Shaders                                                              */
/* ------------------------------------------------------------------ */

const FULL_SCREEN_VERTEX_GLSL = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// The first half-size copy: only what is bright enough to glow, and in alpha
// how much of the sky's light is there, for the shafts. A very bright pixel
// counts for less, or the sun's sparkles on the water would flicker.
const BRIGHT_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  uniform float uExposure;
  uniform float uThreshold;
  uniform float uSkyFrom;
  uniform float uSkyTo;
  uniform float uHorizon;
  varying vec2 vUv;
  vec4 total;
  float totalWeight;
  void take(vec2 offset, float share) {
    vec3 colour = texture2D(uFrame, vUv + offset * uTexel).rgb * uExposure;
    float level = dot(colour, vec3(0.2126, 0.7152, 0.0722));
    // Not a number, or endless, would spread over the whole screen.
    if (!(level >= 0.0 && level < 60000.0)) {
      return;
    }
    colour = clamp(colour, 0.0, ${BRIGHTEST.toFixed(1)});
    float peak = max(colour.r, max(colour.g, colour.b));
    float soft = clamp(peak - uThreshold + 0.25, 0.0, 0.5);
    float over = max(soft * soft, peak - uThreshold);
    float weight = share / (1.0 + level);
    total += vec4(colour * max(over, 0.0) / max(peak, 0.0001), smoothstep(uSkyFrom, uSkyTo, level)) * weight;
    totalWeight += weight;
  }
  void main() {
    total = vec4(0.0);
    totalWeight = 0.0;
    take(vec2(0.0, 0.0), 4.0);
    take(vec2(-1.0, -1.0), 1.0);
    take(vec2(1.0, -1.0), 1.0);
    take(vec2(-1.0, 1.0), 1.0);
    take(vec2(1.0, 1.0), 1.0);
    gl_FragColor = total / max(totalWeight, 0.0001);
    gl_FragColor.a *= smoothstep(uHorizon, uHorizon + 0.03, vUv.y);
  }
`;

// The next copy down, half the size again.
const SHRINK_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec4 total = texture2D(uFrame, vUv) * 4.0;
    total += texture2D(uFrame, vUv + vec2(-1.0, -1.0) * uTexel);
    total += texture2D(uFrame, vUv + vec2(1.0, -1.0) * uTexel);
    total += texture2D(uFrame, vUv + vec2(-1.0, 1.0) * uTexel);
    total += texture2D(uFrame, vUv + vec2(1.0, 1.0) * uTexel);
    gl_FragColor = total / 8.0;
  }
`;

// A copy blurred and added to the one twice its size.
const GROW_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  uniform float uShare;
  varying vec2 vUv;
  void main() {
    vec3 total = texture2D(uFrame, vUv + vec2(-1.0, 0.0) * uTexel).rgb;
    total += texture2D(uFrame, vUv + vec2(1.0, 0.0) * uTexel).rgb;
    total += texture2D(uFrame, vUv + vec2(0.0, -1.0) * uTexel).rgb;
    total += texture2D(uFrame, vUv + vec2(0.0, 1.0) * uTexel).rgb;
    total += texture2D(uFrame, vUv + vec2(-0.5, -0.5) * uTexel).rgb * 2.0;
    total += texture2D(uFrame, vUv + vec2(0.5, -0.5) * uTexel).rgb * 2.0;
    total += texture2D(uFrame, vUv + vec2(-0.5, 0.5) * uTexel).rgb * 2.0;
    total += texture2D(uFrame, vUv + vec2(0.5, 0.5) * uTexel).rgb * 2.0;
    gl_FragColor = vec4(total / 12.0 * uShare, 1.0);
  }
`;

// Interleaved gradient noise: an even scatter that never moves.
const SCATTER_GLSL = `
  float scatter(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }
`;

// Sun shafts: from each spot, walk toward the sun and count the bright sky on
// the way. Trees in the way leave their shadow in the light.
const SHAFT_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uSun;
  uniform float uAspect;
  varying vec2 vUv;
  ${SCATTER_GLSL}
  void main() {
    vec2 toSun = uSun - vUv;
    float away = length(toSun * vec2(uAspect, 1.0));
    vec2 stride = toSun * min(1.0, ${SHAFT_REACH.toFixed(2)} / max(away, 0.0001)) / float(SHAFT_STEPS);
    vec2 place = vUv + stride * scatter(gl_FragCoord.xy);
    float light = 0.0;
    float fade = 1.0;
    float whole = 0.0;
    for (int index = 0; index < SHAFT_STEPS; index++) {
      light += texture2D(uFrame, clamp(place, 0.001, 0.999)).a * fade;
      whole += fade;
      fade *= 0.94;
      place += stride;
    }
    gl_FragColor = vec4(vec3(light / whole * exp(-away * 1.1)), 1.0);
  }
`;

// The last step, straight to the screen.
const FINISH_FRAGMENT_GLSL = `
  varying vec2 vUv;
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  uniform float uSharpness;
  uniform vec3 uWarmth;
  uniform vec3 uShadowTint;
  uniform float uSaturation;
  uniform float uContrast;
  uniform float uVignette;
  #ifdef HAS_GLOW
  uniform sampler2D uGlow;
  uniform sampler2D uShafts;
  uniform float uGlowStrength;
  uniform vec3 uShaftLight;
  uniform vec2 uShaftTexel;
  uniform float uExposure;
  // The shafts, blurred just enough to melt the scatter they were made with.
  float shaftsHere() {
    vec2 reach = uShaftTexel;
    float total = texture2D(uShafts, vUv + vec2(-1.0, -1.0) * reach).r;
    total += texture2D(uShafts, vUv + vec2(1.0, -1.0) * reach).r;
    total += texture2D(uShafts, vUv + vec2(-1.0, 1.0) * reach).r;
    total += texture2D(uShafts, vUv + vec2(1.0, 1.0) * reach).r;
    return total * 0.25;
  }
  #endif
  ${SCATTER_GLSL}
  // Squeezes a colour under 1, so sharpening treats bright and dark alike.
  vec3 squeeze(vec3 colour) {
    return colour / (1.0 + max(colour.r, max(colour.g, colour.b)));
  }
  void main() {
    vec3 colour = max(texture2D(uFrame, vUv).rgb, 0.0);
    #ifdef HAS_SHARPENING
    // Sharpening: push away from the four neighbours, less where they
    // already differ a lot, and never past the brightest or darkest of them.
    vec3 middle = squeeze(colour);
    vec3 north = squeeze(max(texture2D(uFrame, vUv + vec2(0.0, uTexel.y)).rgb, 0.0));
    vec3 south = squeeze(max(texture2D(uFrame, vUv - vec2(0.0, uTexel.y)).rgb, 0.0));
    vec3 east = squeeze(max(texture2D(uFrame, vUv + vec2(uTexel.x, 0.0)).rgb, 0.0));
    vec3 west = squeeze(max(texture2D(uFrame, vUv - vec2(uTexel.x, 0.0)).rgb, 0.0));
    vec3 lowest = min(middle, min(min(north, south), min(east, west)));
    vec3 highest = max(middle, max(max(north, south), max(east, west)));
    float spread = dot(highest - lowest, vec3(0.3333));
    float push = uSharpness * (1.0 - smoothstep(0.1, 0.45, spread));
    vec3 crisp = clamp(middle + (middle - (north + south + east + west) * 0.25) * push, lowest, highest);
    colour = crisp / max(1.0 - max(crisp.r, max(crisp.g, crisp.b)), 0.004);
    #endif
    #ifdef HAS_GLOW
    colour += texture2D(uGlow, vUv).rgb * uGlowStrength / uExposure;
    colour += uShaftLight * shaftsHere() / uExposure;
    #endif
    colour *= uWarmth;
    float level = dot(colour, vec3(0.2126, 0.7152, 0.0722));
    colour = max(mix(vec3(level), colour, uSaturation), 0.0);
    colour = 0.18 * pow(colour / 0.18, vec3(uContrast));
    colour += uShadowTint * (1.0 - smoothstep(0.0, 0.2, level));
    vec2 corner = (vUv - 0.5) * 1.4142;
    colour *= 1.0 - uVignette * smoothstep(0.25, 1.0, dot(corner, corner));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (scatter(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`;

/* ------------------------------------------------------------------ */
/* The pipeline                                                         */
/* ------------------------------------------------------------------ */

// Makes the pipeline for `renderer`. `options`: { quality, pondId }.
// Returns:
//   render(scene, camera)       draws one finished frame to the screen
//   warmUp(scene, camera)       readies every shader; resolves when done
//   setSize(width, height)      the size to draw at, in device pixels
//   setQuality(quality)         "low" drops the glow and the shafts
//   setPond(pondId, look)       `look` is { exposure, sunDirection }
//   setWeather({ cloudiness, flash })   dims the shafts, calms a flash's glow
//   getStats(), dispose()
export function createPostProcessing(THREE, renderer, options) {
  const state = {
    quality: options.quality,
    look: POST_LOOKS.edz,
    exposure: 1,
    cloudiness: 0,
    flash: 0,
    width: 1,
    height: 1,
    isDisposed: false,
  };
  const sunDirection = new THREE.Vector3(0, 1, -1);
  const scratchVector = new THREE.Vector3();
  const shaftColour = new THREE.Color();

  // The frame itself. Only its colours are kept, never its depth.
  const frameTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
    depthBuffer: true,
    stencilBuffer: false,
    resolveDepthBuffer: false,
    resolveStencilBuffer: false,
    storeMultisampledDepthBuffer: false,
    storeMultisampledStencilBuffer: false,
  });
  // The glow's copies, biggest first, and the shafts.
  let copies = [];
  let shaftTarget = null;

  // One big triangle over the whole screen, drawn with each step's material.
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const stepCamera = new THREE.PerspectiveCamera();
  const stepScene = new THREE.Scene();
  const stepMesh = new THREE.Mesh(triangle);
  stepMesh.frustumCulled = false;
  stepScene.add(stepMesh);

  // Makes one step's material.
  function makeStep(fragmentShader, uniforms, defines) {
    return new THREE.ShaderMaterial({
      vertexShader: FULL_SCREEN_VERTEX_GLSL,
      fragmentShader,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
    });
  }

  const brightStep = makeStep(BRIGHT_FRAGMENT_GLSL, {
    uFrame: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uExposure: { value: 1 },
    uThreshold: { value: 1 },
    uSkyFrom: { value: 0.5 },
    uSkyTo: { value: 1 },
    uHorizon: { value: 0.5 },
  }, {});
  const shrinkStep = makeStep(SHRINK_FRAGMENT_GLSL, { uFrame: { value: null }, uTexel: { value: new THREE.Vector2() } }, {});
  const growStep = makeStep(GROW_FRAGMENT_GLSL, { uFrame: { value: null }, uTexel: { value: new THREE.Vector2() }, uShare: { value: 1 } }, {});
  growStep.transparent = true;
  growStep.blending = THREE.CustomBlending;
  growStep.blendSrc = THREE.OneFactor;
  growStep.blendDst = THREE.OneFactor;
  const shaftStep = makeStep(SHAFT_FRAGMENT_GLSL, {
    uFrame: { value: null },
    uSun: { value: new THREE.Vector2(0.5, 1.5) },
    uAspect: { value: 1 },
  }, { SHAFT_STEPS: SHAFT_STEPS.medium });
  const finishStep = makeStep(FINISH_FRAGMENT_GLSL, {
    uFrame: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uSharpness: { value: 0 },
    uWarmth: { value: new THREE.Vector3(1, 1, 1) },
    uShadowTint: { value: new THREE.Vector3() },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0 },
    uGlow: { value: null },
    uShafts: { value: null },
    uShaftTexel: { value: new THREE.Vector2() },
    uGlowStrength: { value: 0 },
    uShaftLight: { value: new THREE.Color() },
    uExposure: { value: 1 },
  }, {});
  const steps = [brightStep, shrinkStep, growStep, shaftStep, finishStep];

  // Whether this quality gets the glow and the shafts.
  function hasGlow() {
    return GLOW_COPIES[state.quality] !== undefined;
  }

  // Draws `material` over all of `target` (null is the screen). `isAdded`
  // keeps what is already there.
  function drawStep(material, target, isAdded) {
    stepMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.autoClear = !isAdded;
    renderer.render(stepScene, stepCamera);
    renderer.autoClear = true;
  }

  // Points a step at the picture it reads.
  function readFrom(material, target) {
    material.uniforms.uFrame.value = target.texture;
    if (material.uniforms.uTexel !== undefined) {
      material.uniforms.uTexel.value.set(1 / target.width, 1 / target.height);
    }
  }

  // Frees the glow's copies and the shafts' picture.
  function dropCopies() {
    for (const copy of copies) {
      copy.dispose();
    }
    copies = [];
    if (shaftTarget !== null) {
      shaftTarget.dispose();
      shaftTarget = null;
    }
  }

  // A small off-screen picture with no depth.
  function makeCopy(width, height) {
    return new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false });
  }

  // Makes or resizes the copies for the current size and quality.
  function fitCopies() {
    if (!hasGlow()) {
      dropCopies();
      return;
    }
    const sizes = [];
    let width = state.width;
    let height = state.height;
    while (sizes.length < GLOW_COPIES[state.quality]) {
      width = Math.max(Math.round(width / 2), 1);
      height = Math.max(Math.round(height / 2), 1);
      if (sizes.length >= 2 && height < SMALLEST_COPY_HEIGHT) {
        break;
      }
      sizes.push([width, height]);
    }
    while (copies.length > sizes.length) {
      copies.pop().dispose();
    }
    for (let index = 0; index < sizes.length; index += 1) {
      if (index < copies.length) {
        copies[index].setSize(sizes[index][0], sizes[index][1]);
      } else {
        copies.push(makeCopy(sizes[index][0], sizes[index][1]));
      }
    }
    if (shaftTarget === null) {
      shaftTarget = makeCopy(sizes[1][0], sizes[1][1]);
    } else {
      shaftTarget.setSize(sizes[1][0], sizes[1][1]);
    }
  }

  // Switches the shaders' extras on or off for the quality.
  function applyQuality() {
    const defines = {};
    if (hasGlow()) {
      defines.HAS_GLOW = 1;
      defines.HAS_SHARPENING = 1;
      shaftStep.defines.SHAFT_STEPS = SHAFT_STEPS[state.quality];
      shaftStep.needsUpdate = true;
    }
    finishStep.defines = defines;
    finishStep.needsUpdate = true;
  }

  // Works out where the sun and the horizon are in this frame.
  function placeSun(camera) {
    scratchVector.copy(camera.position).addScaledVector(sunDirection, 400).project(camera);
    shaftStep.uniforms.uSun.value.set(scratchVector.x * 0.5 + 0.5, scratchVector.y * 0.5 + 0.5);
    shaftStep.uniforms.uAspect.value = state.width / state.height;
    scratchVector.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y)).multiplyScalar(400).add(camera.position).project(camera);
    brightStep.uniforms.uHorizon.value = scratchVector.y * 0.5 + 0.5;
  }

  // Makes the glow and the shafts from the frame.
  function drawGlow(camera) {
    placeSun(camera);
    readFrom(brightStep, frameTarget);
    drawStep(brightStep, copies[0], false);
    for (let index = 1; index < copies.length; index += 1) {
      readFrom(shrinkStep, copies[index - 1]);
      drawStep(shrinkStep, copies[index], false);
    }
    // The shafts read a copy's alpha, which growing would overwrite.
    readFrom(shaftStep, copies[1]);
    drawStep(shaftStep, shaftTarget, false);
    growStep.uniforms.uShare.value = 0.85;
    for (let index = copies.length - 1; index > 0; index -= 1) {
      readFrom(growStep, copies[index]);
      drawStep(growStep, copies[index - 1], true);
    }
    const uniforms = finishStep.uniforms;
    uniforms.uGlow.value = copies[0].texture;
    uniforms.uShafts.value = shaftTarget.texture;
    uniforms.uShaftTexel.value.set(1 / shaftTarget.width, 1 / shaftTarget.height);
    // A lightning flash is bright enough: its glow is held back.
    uniforms.uGlowStrength.value = (state.look.bloomStrength / copies.length) * (1 - 0.7 * state.flash);
    uniforms.uShaftLight.value.copy(shaftColour).multiplyScalar(state.look.shaftStrength * (1 - state.cloudiness) * (1 - state.flash));
  }

  applyQuality();

  return {
    // Draws the pond off screen, then the finishing steps, to the screen.
    render(scene, camera) {
      renderer.setRenderTarget(frameTarget);
      renderer.render(scene, camera);
      if (hasGlow()) {
        drawGlow(camera);
      }
      readFrom(finishStep, frameTarget);
      drawStep(finishStep, null, false);
    },
    // Compiles the pond's shaders as they are for an off-screen frame, and
    // every step's, without stalling the page.
    async warmUp(scene, camera) {
      const waits = [];
      renderer.setRenderTarget(frameTarget);
      waits.push(renderer.compileAsync(scene, camera));
      for (const step of steps) {
        let target = frameTarget;
        if (step === finishStep) {
          target = null;
        }
        renderer.setRenderTarget(target);
        const scratchScene = new THREE.Scene();
        scratchScene.add(new THREE.Mesh(triangle, step));
        waits.push(renderer.compileAsync(scratchScene, stepCamera));
      }
      renderer.setRenderTarget(null);
      await Promise.all(waits);
    },
    // Fits every picture to the canvas.
    setSize(width, height) {
      state.width = width;
      state.height = height;
      frameTarget.setSize(width, height);
      fitCopies();
    },
    // Changes the quality tier.
    setQuality(quality) {
      if (quality === state.quality) {
        return;
      }
      state.quality = quality;
      applyQuality();
      fitCopies();
    },
    // Takes on a pond's look.
    setPond(pondId, pondLook) {
      let look = POST_LOOKS[pondId];
      if (look === undefined) {
        look = POST_LOOKS.edz;
      }
      state.look = look;
      state.exposure = pondLook.exposure;
      sunDirection.set(pondLook.sunDirection[0], pondLook.sunDirection[1], pondLook.sunDirection[2]).normalize();
      shaftColour.set(look.shaftColour);
      brightStep.uniforms.uExposure.value = pondLook.exposure;
      brightStep.uniforms.uThreshold.value = look.bloomThreshold;
      brightStep.uniforms.uSkyFrom.value = look.skyFrom;
      brightStep.uniforms.uSkyTo.value = look.skyTo;
      const uniforms = finishStep.uniforms;
      uniforms.uExposure.value = pondLook.exposure;
      uniforms.uSharpness.value = look.sharpness;
      uniforms.uWarmth.value.set(look.warmth[0], look.warmth[1], look.warmth[2]);
      uniforms.uShadowTint.value.set(look.shadowTint[0], look.shadowTint[1], look.shadowTint[2]);
      uniforms.uSaturation.value = look.saturation;
      uniforms.uContrast.value = look.contrast;
      uniforms.uVignette.value = look.vignette;
    },
    // Follows the weather.
    setWeather(weather) {
      state.cloudiness = Math.min(Math.max(weather.cloudiness, 0), 1);
      state.flash = Math.min(Math.max(weather.flash, 0), 1);
    },
    // For tests and the stats readout.
    getStats() {
      return { hasGlow: hasGlow(), copies: copies.length, width: state.width, height: state.height };
    },
    // Frees every picture and shader. Safe twice.
    dispose() {
      if (state.isDisposed) {
        return;
      }
      state.isDisposed = true;
      dropCopies();
      frameTarget.dispose();
      triangle.dispose();
      for (const step of steps) {
        step.dispose();
      }
    },
  };
}
