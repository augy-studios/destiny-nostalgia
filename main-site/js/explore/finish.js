// Explore: the finishing touches on each picture, for the ponds and the rooms
// alike. A place is drawn off screen first, with more range than a screen can
// show. Then, in order:
//   smooth edges  while the place is drawn, several samples for each pixel
//   sharpening    a touch of it, held back where the picture is already crisp
//   glow          the brightest spots spill soft light round them
//   shafts        light streams from the sun or from a great lamp nearby
//   colours       each place's own warmth, depth and slightly darker corners
//   dithering     noise too faint to see, so that skies fade without stripes
// The last step also squeezes the range down to what a screen shows (tone
// mapping), so nothing else may do that.
//
// The numbers of each place are in finish-looks.js. On low there is one small
// glow and no sharpening or shafts, and a phone that still can't keep up drops
// that glow and the smooth edges as well (slow-device.js): the colours stay, for
// they cost next to nothing.
//
// The ponds have pictures of their own for this in js/fishing/scene-post.js, and
// the games in js/play/*-glow.js. Those stay as they are: Explore uses this file
// in their place.

import { supportsPostProcessing } from "../fishing/scene-post.js";

/* ------------------------------------------------------------------ */
/* Settings                                                             */
/* ------------------------------------------------------------------ */

// Per quality:
//   samples      for each pixel, against jagged edges
//   firstCopy    the glow starts from a copy this many times smaller
//   lastHeight   and goes on until a copy is about this many pixels high
//   shaftSteps   how finely a shaft is walked, 0 for none
const STEPS = {
  ultra: { samples: 4, firstCopy: 2, lastHeight: 12, shaftSteps: 44, isSharpened: true },
  high: { samples: 4, firstCopy: 2, lastHeight: 12, shaftSteps: 28, isSharpened: true },
  medium: { samples: 4, firstCopy: 2, lastHeight: 20, shaftSteps: 18, isSharpened: true },
  low: { samples: 2, firstCopy: 4, lastHeight: 24, shaftSteps: 0, isSharpened: false },
};
const LEAST_COPIES = 2;
const MOST_COPIES = 9;
// How much of a small copy goes into the next bigger one.
const GROW_SHARE = 0.85;
// How far across the picture a shaft reaches, as a share of its height.
const SHAFT_REACH = 0.42;
// Nothing brighter than this goes into the glow, so one stray pixel can't
// light up the screen.
const BRIGHTEST = 3;
// The sun counts from here on: the cosine between it and where you look.
const SUN_FAINT = 0.05;
const SUN_WHOLE = 0.45;
// A lamp's shafts are whole up to this share of its reach.
const LAMP_WHOLE = 0.6;
const SUN_DISTANCE = 400;
// Looking up or down more steeply than this, the horizon is off the picture.
const STEEP = 1.2;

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

// The first small copy: only what is bright enough to glow, and in alpha how
// much of the light for the shafts is there. A very bright pixel counts for
// less, or sparkles on the water would flicker.
const BRIGHT_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  uniform float uExposure;
  uniform float uThreshold;
  uniform float uShaftFrom;
  uniform float uShaftTo;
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
    total += vec4(colour * max(over, 0.0) / max(peak, 0.0001), smoothstep(uShaftFrom, uShaftTo, level)) * weight;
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
    gl_FragColor = vec4(total / 12.0 * ${GROW_SHARE.toFixed(2)}, 1.0);
  }
`;

// Interleaved gradient noise: an even scatter that never moves.
const SCATTER_GLSL = `
  float scatter(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }
`;

// Shafts: from each spot, walk toward the light and count what is bright on the
// way. Things in the way leave their shadow in the light.
const SHAFT_FRAGMENT_GLSL = `
  uniform sampler2D uFrame;
  uniform vec2 uSource;
  uniform float uAspect;
  varying vec2 vUv;
  ${SCATTER_GLSL}
  void main() {
    vec2 toSource = uSource - vUv;
    float away = length(toSource * vec2(uAspect, 1.0));
    vec2 stride = toSource * min(1.0, ${SHAFT_REACH.toFixed(2)} / max(away, 0.0001)) / float(SHAFT_STEPS);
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

// The last step, straight to the screen. A pond (no IS_FILM) is squeezed by the
// tone mapping its renderer is set to, a room by the curve its game uses.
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
  uniform float uExposure;
  uniform float uBurn;
  uniform float uGrey;
  uniform vec3 uDarkTone;
  uniform vec3 uLightTone;
  uniform float uDepth;
  #ifdef HAS_GLOW
  uniform sampler2D uGlow;
  uniform float uGlowStrength;
  #endif
  #ifdef HAS_SHAFTS
  uniform sampler2D uShafts;
  uniform vec3 uShaftLight;
  uniform vec2 uShaftTexel;
  // The shafts, blurred just enough to melt the scatter they were made with.
  float shaftsHere() {
    float total = texture2D(uShafts, vUv + vec2(-1.0, -1.0) * uShaftTexel).r;
    total += texture2D(uShafts, vUv + vec2(1.0, -1.0) * uShaftTexel).r;
    total += texture2D(uShafts, vUv + vec2(-1.0, 1.0) * uShaftTexel).r;
    total += texture2D(uShafts, vUv + vec2(1.0, 1.0) * uShaftTexel).r;
    return total * 0.25;
  }
  #endif
  ${SCATTER_GLSL}
  // Squeezes a colour under 1, so sharpening treats bright and dark alike.
  vec3 squeeze(vec3 colour) {
    return colour / (1.0 + max(colour.r, max(colour.g, colour.b)));
  }
  #ifdef IS_FILM
  // Lifts the middle and rolls the brightest off to white, which lose some of
  // their colour on the way, as on film.
  vec3 film(vec3 colour) {
    float peak = max(colour.r, max(colour.g, colour.b));
    colour = mix(colour, vec3(peak), smoothstep(0.9, 5.0, peak) * uBurn);
    return clamp((colour * (2.51 * colour + 0.03)) / (colour * (2.43 * colour + 0.59) + 0.14), 0.0, 1.0);
  }
  // From light to the numbers a screen wants.
  vec3 forScreen(vec3 colour) {
    return mix(1.055 * pow(colour, vec3(0.41666)) - 0.055, colour * 12.92, vec3(lessThanEqual(colour, vec3(0.0031308))));
  }
  #endif
  void main() {
    vec3 colour = max(texture2D(uFrame, vUv).rgb, 0.0);
    #ifdef HAS_SHARPENING
    // Push away from the four neighbours, less where they already differ a lot,
    // and never past the brightest or darkest of them.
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
    #endif
    #ifdef HAS_SHAFTS
    colour += uShaftLight * shaftsHere() / uExposure;
    #endif
    colour *= uWarmth;
    float level = dot(colour, vec3(0.2126, 0.7152, 0.0722));
    colour = max(mix(vec3(level), colour, uSaturation), 0.0);
    colour = 0.18 * pow(colour / 0.18, vec3(uContrast));
    colour += uShadowTint * (1.0 - smoothstep(0.0, 0.2, level));
    vec2 corner = (vUv - 0.5) * 1.4142;
    colour *= 1.0 - uVignette * smoothstep(0.25, 1.0, dot(corner, corner));
    #ifdef IS_FILM
    gl_FragColor = vec4(film(colour * uExposure), 1.0);
    #else
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #endif
    // Shadows and lights each lean their own way, and the middle gets more depth.
    vec3 shown = clamp(gl_FragColor.rgb, 0.0, 1.0);
    float light = dot(shown, vec3(0.3, 0.59, 0.11));
    shown *= mix(uDarkTone, uLightTone, smoothstep(0.0, 0.42, light));
    shown = mix(shown, shown * shown * (3.0 - 2.0 * shown), uDepth);
    #ifdef IS_FILM
    gl_FragColor.rgb = forScreen(clamp(shown, 0.0, 1.0));
    #else
    gl_FragColor.rgb = shown;
    #include <colorspace_fragment>
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1))) * 0.6, uGrey);
    gl_FragColor.rgb += (scatter(gl_FragCoord.xy) - 0.5) / 200.0;
  }
`;

/* ------------------------------------------------------------------ */
/* The steps                                                            */
/* ------------------------------------------------------------------ */

// 0 up to `from`, 1 from `to` on, and soft between them.
function smoothStep(from, to, value) {
  const share = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return share * share * (3 - 2 * share);
}

// Makes the steps for `renderer`. `options`:
//   quality    "low" to "ultra"
//   look       the place's row of finish-looks.js
//   isFilm     true for a room, whose light is squeezed by its game's own curve
//   exposure   how much light the picture lets in
//   hasGlow    false on a device that had to drop it; true when left out
// Returns:
//   render(scene, camera)     draws one finished picture to the screen
//   warmUp(scene, camera)     readies every shader; resolves when done
//   setSize(width, height)    in device pixels, of any size: a larger picture
//                             gets the same glow as the one on the screen
//   setQuality(quality), setGlow(hasGlow), setExposure(value)
//   setGrey(share)            how much of the colour is gone, 0 to 1
//   setWeather({ cloudiness, flash })   dims the shafts, calms a flash's glow
//   hasGlow, getStats(), dispose()
export function createFinish(THREE, renderer, { quality, look, isFilm, exposure, hasGlow = true }) {
  const state = { quality, hasGlow, exposure, cloudiness: 0, flash: 0, width: 1, height: 1, isDisposed: false };
  const sunWay = new THREE.Vector3();
  if (look.sun !== null) {
    sunWay.fromArray(look.sun).normalize();
  }
  const scratch = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const shaftColour = new THREE.Color(look.shaftColour);
  const lampColour = new THREE.Color(look.lampColour);
  const size = new THREE.Vector2();

  // A few old devices can't draw with more range than a screen. They get
  // ordinary pictures instead: the brightest light is cut off at white, and
  // everything else is finished as usual. Without this they would see nothing.
  const storage = {};
  if (supportsPostProcessing(renderer.getContext())) {
    storage.type = THREE.HalfFloatType;
  } else {
    storage.colorSpace = THREE.SRGBColorSpace;
  }

  // The place itself. Only its colours are kept, never its depth.
  const frame = new THREE.WebGLRenderTarget(1, 1, {
    ...storage,
    samples: STEPS[quality].samples,
    depthBuffer: true,
    stencilBuffer: false,
    resolveDepthBuffer: false,
    resolveStencilBuffer: false,
    storeMultisampledDepthBuffer: false,
    storeMultisampledStencilBuffer: false,
  });
  // The glow's copies, biggest first, and the shafts.
  let copies = [];
  let shafts = null;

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
  function makeStep(fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({
      vertexShader: FULL_SCREEN_VERTEX_GLSL,
      fragmentShader,
      uniforms: { uFrame: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uniforms },
      depthTest: false,
      depthWrite: false,
    });
  }

  const exposureNow = { value: exposure };
  const brightStep = makeStep(BRIGHT_FRAGMENT_GLSL, {
    uExposure: exposureNow,
    uThreshold: { value: look.glowFrom },
    uShaftFrom: { value: look.shaftFrom },
    uShaftTo: { value: look.shaftTo },
    uHorizon: { value: -1 },
  });
  const shrinkStep = makeStep(SHRINK_FRAGMENT_GLSL, {});
  const growStep = makeStep(GROW_FRAGMENT_GLSL, {});
  growStep.transparent = true;
  growStep.blending = THREE.CustomBlending;
  growStep.blendSrc = THREE.OneFactor;
  growStep.blendDst = THREE.OneFactor;
  const shaftStep = makeStep(SHAFT_FRAGMENT_GLSL, { uSource: { value: new THREE.Vector2(0.5, 1.5) }, uAspect: { value: 1 } });
  shaftStep.defines = { SHAFT_STEPS: STEPS.medium.shaftSteps };
  const finishStep = makeStep(FINISH_FRAGMENT_GLSL, {
    uSharpness: { value: look.sharpness },
    uWarmth: { value: new THREE.Vector3().fromArray(look.warmth) },
    uShadowTint: { value: new THREE.Vector3().fromArray(look.shadowTint) },
    uSaturation: { value: look.saturation },
    uContrast: { value: look.contrast },
    uVignette: { value: look.vignette },
    uExposure: exposureNow,
    uBurn: { value: look.burn },
    uGrey: { value: 0 },
    uDarkTone: { value: new THREE.Vector3().fromArray(look.darkTone) },
    uLightTone: { value: new THREE.Vector3().fromArray(look.lightTone) },
    uDepth: { value: look.depth },
    uGlow: { value: null },
    uGlowStrength: { value: 0 },
    uShafts: { value: null },
    uShaftTexel: { value: new THREE.Vector2() },
    uShaftLight: { value: new THREE.Color() },
  });
  const steps = [brightStep, shrinkStep, growStep, shaftStep, finishStep];

  // Whether this place and this quality have shafts at all.
  function hasShafts() {
    return state.hasGlow && STEPS[state.quality].shaftSteps > 0 && look.shaftStrength + look.lampStrength > 0;
  }

  // Draws `material` over all of `target` (null is the screen), reading the
  // picture `source`.
  function drawStep(material, source, target) {
    material.uniforms.uFrame.value = source.texture;
    material.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
    stepMesh.material = material;
    renderer.setRenderTarget(target);
    // Growing adds to what is already there.
    renderer.autoClear = material !== growStep;
    renderer.render(stepScene, stepCamera);
    renderer.autoClear = true;
  }

  // A small off-screen picture with no depth.
  function makeCopy(width, height) {
    return new THREE.WebGLRenderTarget(width, height, { ...storage, depthBuffer: false, stencilBuffer: false });
  }

  // The sizes of the glow's copies for the picture's size.
  function copySizes() {
    const { firstCopy, lastHeight } = STEPS[state.quality];
    const sizes = [];
    let share = firstCopy;
    while (sizes.length < LEAST_COPIES || (sizes.length < MOST_COPIES && state.height / share > lastHeight * 0.7)) {
      sizes.push([Math.max(Math.round(state.width / share), 1), Math.max(Math.round(state.height / share), 1)]);
      share *= 2;
    }
    return sizes;
  }

  // Makes, resizes or frees the copies for the current size and quality.
  function fitCopies() {
    let sizes = [];
    if (state.hasGlow) {
      sizes = copySizes();
    }
    while (copies.length > sizes.length) {
      copies.pop().dispose();
    }
    sizes.forEach(([width, height], index) => {
      if (index < copies.length) {
        copies[index].setSize(width, height);
      } else {
        copies.push(makeCopy(width, height));
      }
    });
    if (!hasShafts()) {
      if (shafts !== null) {
        shafts.dispose();
        shafts = null;
      }
    } else if (shafts === null) {
      shafts = makeCopy(sizes[1][0], sizes[1][1]);
    } else {
      shafts.setSize(sizes[1][0], sizes[1][1]);
    }
  }

  // The samples for each pixel. A device that had to drop the glow on low has no
  // strength left for smooth edges either: there they cost the most of all this.
  function samplesNow() {
    if (state.quality === "low" && !state.hasGlow) {
      return 0;
    }
    return STEPS[state.quality].samples;
  }

  // Switches the extras of the shaders on or off for the quality.
  function applyQuality() {
    const defines = {};
    if (isFilm) {
      defines.IS_FILM = 1;
    }
    if (state.hasGlow) {
      defines.HAS_GLOW = 1;
    }
    if (STEPS[state.quality].isSharpened) {
      defines.HAS_SHARPENING = 1;
    }
    if (hasShafts()) {
      defines.HAS_SHAFTS = 1;
      shaftStep.defines.SHAFT_STEPS = STEPS[state.quality].shaftSteps;
      shaftStep.needsUpdate = true;
    }
    finishStep.defines = defines;
    finishStep.needsUpdate = true;
    if (frame.samples !== samplesNow()) {
      frame.samples = samplesNow();
      frame.dispose();
    }
  }

  // The lamp whose light is seen from here, with how strongly, or null.
  function nearestLamp(camera) {
    let best = null;
    let bestShare = 0;
    for (const lamp of look.lamps) {
      const far = scratch.fromArray(lamp.at).distanceTo(camera.position);
      const share = 1 - smoothStep(LAMP_WHOLE * lamp.reach, lamp.reach, far);
      if (share > bestShare) {
        best = lamp;
        bestShare = share;
      }
    }
    if (best === null) {
      return null;
    }
    return { at: best.at, share: bestShare };
  }

  // Where on the picture the horizon is, 0 at its foot and 1 at its top.
  function horizonOn(camera) {
    if (camera.rotation.x > STEEP) {
      return -1;
    }
    if (camera.rotation.x < -STEEP) {
      return 2;
    }
    scratch.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y)).multiplyScalar(SUN_DISTANCE).add(camera.position).project(camera);
    return scratch.y * 0.5 + 0.5;
  }

  // Points the shafts at the great lamp nearby, or else at the sun, and mixes
  // their colour. Returns false when neither is in front of you.
  function aimShafts(camera) {
    camera.getWorldDirection(facing);
    const { uShaftLight } = finishStep.uniforms;
    const lamp = nearestLamp(camera);
    let strength = 0;
    if (lamp !== null) {
      scratch.fromArray(lamp.at).sub(camera.position).normalize();
      strength = look.lampStrength * lamp.share * smoothStep(SUN_FAINT, SUN_WHOLE, scratch.dot(facing));
      uShaftLight.value.copy(lampColour);
      brightStep.uniforms.uHorizon.value = -1;
      scratch.fromArray(lamp.at);
    } else if (look.sun !== null) {
      strength = look.shaftStrength * (1 - state.cloudiness) * smoothStep(SUN_FAINT, SUN_WHOLE, sunWay.dot(facing));
      uShaftLight.value.copy(shaftColour);
      brightStep.uniforms.uHorizon.value = horizonOn(camera);
      scratch.copy(camera.position).addScaledVector(sunWay, SUN_DISTANCE);
    }
    strength *= 1 - state.flash;
    uShaftLight.value.multiplyScalar(strength);
    if (strength <= 0.001) {
      return false;
    }
    scratch.project(camera);
    shaftStep.uniforms.uSource.value.set(scratch.x * 0.5 + 0.5, scratch.y * 0.5 + 0.5);
    shaftStep.uniforms.uAspect.value = state.width / state.height;
    return true;
  }

  // Makes the glow and the shafts from the picture.
  function drawGlow(camera) {
    const uniforms = finishStep.uniforms;
    const isLit = shafts !== null && aimShafts(camera);
    drawStep(brightStep, frame, copies[0]);
    for (let index = 1; index < copies.length; index += 1) {
      drawStep(shrinkStep, copies[index - 1], copies[index]);
    }
    if (shafts !== null) {
      // They read a copy's alpha, which growing would overwrite.
      if (isLit) {
        drawStep(shaftStep, copies[1], shafts);
      }
      uniforms.uShafts.value = shafts.texture;
      uniforms.uShaftTexel.value.set(1 / shafts.width, 1 / shafts.height);
    }
    for (let index = copies.length - 1; index > 0; index -= 1) {
      drawStep(growStep, copies[index], copies[index - 1]);
    }
    uniforms.uGlow.value = copies[0].texture;
    // A lightning flash is bright enough: its glow is held back.
    uniforms.uGlowStrength.value = (look.glowStrength / copies.length) * (1 - 0.7 * state.flash);
  }

  applyQuality();
  renderer.getDrawingBufferSize(size);
  setSize(size.x, size.y);

  // Fits every picture to the canvas.
  function setSize(width, height) {
    state.width = Math.max(1, Math.round(width));
    state.height = Math.max(1, Math.round(height));
    frame.setSize(state.width, state.height);
    fitCopies();
  }

  return {
    render(scene, camera) {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      if (state.hasGlow) {
        drawGlow(camera);
      }
      drawStep(finishStep, frame, null);
    },
    async warmUp(scene, camera) {
      const waits = [];
      renderer.setRenderTarget(frame);
      waits.push(renderer.compileAsync(scene, camera));
      for (const step of steps) {
        let target = frame;
        if (step === finishStep) {
          target = null;
        }
        renderer.setRenderTarget(target);
        const stepAlone = new THREE.Scene();
        stepAlone.add(new THREE.Mesh(triangle, step));
        waits.push(renderer.compileAsync(stepAlone, stepCamera));
      }
      renderer.setRenderTarget(null);
      await Promise.all(waits);
    },
    setSize,
    setQuality(nextQuality) {
      if (nextQuality !== state.quality) {
        state.quality = nextQuality;
        applyQuality();
        fitCopies();
      }
    },
    setGlow(isWanted) {
      if (isWanted !== state.hasGlow) {
        state.hasGlow = isWanted;
        applyQuality();
        fitCopies();
      }
    },
    setExposure(value) {
      exposureNow.value = value;
    },
    setGrey(share) {
      finishStep.uniforms.uGrey.value = share;
    },
    setWeather(weather) {
      state.cloudiness = Math.min(Math.max(weather.cloudiness, 0), 1);
      state.flash = Math.min(Math.max(weather.flash, 0), 1);
    },
    get hasGlow() {
      return state.hasGlow;
    },
    // For tests and the stats readout.
    getStats() {
      return { quality: state.quality, hasGlow: state.hasGlow, copies: copies.length, hasShafts: shafts !== null, samples: frame.samples, width: state.width, height: state.height };
    },
    // Frees every picture and shader. Safe twice.
    dispose() {
      if (state.isDisposed) {
        return;
      }
      state.isDisposed = true;
      for (const copy of copies.splice(0)) {
        copy.dispose();
      }
      if (shafts !== null) {
        shafts.dispose();
        shafts = null;
      }
      frame.dispose();
      triangle.dispose();
      for (const step of steps) {
        step.dispose();
      }
    },
  };
}
