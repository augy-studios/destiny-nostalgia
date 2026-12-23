// The finishing touches on each frame of The Vault's room: bright things bleed light into the
// haze round them, the brightest burn out to white as the marble does under the real globe,
// and the picture can lose its colour when you go down.

const FULL_SCREEN_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Keeps only what is bright, at half the size.
const BRIGHT_FRAGMENT = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 colour = vec3(0.0);
    for (int index = 0; index < 4; index++) {
      vec2 corner = vec2(float(index % 2) * 2.0 - 1.0, float(index / 2) * 2.0 - 1.0);
      vec3 one = min(texture2D(uFrame, vUv + corner * uTexel).rgb, vec3(6.0));
      colour += one * smoothstep(0.55, 1.7, max(one.r, max(one.g, one.b)));
    }
    gl_FragColor = vec4(colour * 0.25, 1.0);
  }
`;

// Halves a picture, or (blended over the next bigger one) doubles it, softly.
const SOFTEN_FRAGMENT = `
  uniform sampler2D uFrame;
  uniform vec2 uTexel;
  uniform float uShare;
  varying vec2 vUv;
  void main() {
    vec3 colour = texture2D(uFrame, vUv).rgb * 4.0;
    for (int index = 0; index < 4; index++) {
      vec2 corner = vec2(float(index % 2) * 2.0 - 1.0, float(index / 2) * 2.0 - 1.0);
      colour += texture2D(uFrame, vUv + corner * uTexel).rgb * 2.0;
      vec2 side = vec2(0.0);
      if (index < 2) {
        side.x = corner.x;
      } else {
        side.y = float(index) * 2.0 - 5.0;
      }
      colour += texture2D(uFrame, vUv + side * uTexel * 1.6).rgb;
    }
    gl_FragColor = vec4(colour / 16.0 * uShare, 1.0);
  }
`;

const FINISH_FRAGMENT = `
  uniform sampler2D uFrame;
  uniform sampler2D uGlow;
  uniform float uGlowStrength;
  uniform float uExposure;
  uniform float uGrey;
  uniform vec2 uTexel;
  varying vec2 vUv;
  // Lifts the middle and rolls the brightest off to white.
  vec3 filmic(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  void main() {
    vec3 colour = texture2D(uFrame, vUv).rgb;
    colour += texture2D(uGlow, vUv).rgb * uGlowStrength;
    vec2 fromMiddle = vUv - 0.5;
    colour *= 1.0 - dot(fromMiddle, fromMiddle) * 1.25;
    colour *= uExposure;
    // Very bright colours lose their colour, as on film.
    float peak = max(colour.r, max(colour.g, colour.b));
    colour = mix(colour, vec3(peak), smoothstep(0.9, 5.0, peak) * 0.55);
    gl_FragColor = vec4(filmic(colour), 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1))) * 0.6, uGrey);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    gl_FragColor.rgb += (grain - 0.5) / 160.0;
  }
`;

const COPY_COUNTS = { high: 6, medium: 5, low: 4 };

// Makes the steps for `renderer`. Returns { setSize(width, height), render(scene, camera),
// dispose() }; the sizes are in device pixels.
export function createGlow(THREE, renderer, { quality, exposure }) {
  let samples = 4;
  if (quality === "low") {
    samples = 2;
  }
  const frame = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
  const copies = Array.from({ length: COPY_COUNTS[quality] }, () => {
    return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  });
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  triangle.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const stepScene = new THREE.Scene();
  const stepCamera = new THREE.PerspectiveCamera();
  const stepMesh = new THREE.Mesh(triangle);
  stepMesh.frustumCulled = false;
  stepScene.add(stepMesh);

  // One step's material.
  function makeStep(fragmentShader, uniforms, isAdded) {
    const step = new THREE.ShaderMaterial({
      vertexShader: FULL_SCREEN_VERTEX,
      fragmentShader,
      uniforms: { uFrame: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uniforms },
      depthTest: false,
      depthWrite: false,
      transparent: isAdded,
    });
    if (isAdded) {
      step.blending = THREE.CustomBlending;
      step.blendSrc = THREE.OneFactor;
      step.blendDst = THREE.OneFactor;
    }
    return step;
  }
  const brightStep = makeStep(BRIGHT_FRAGMENT, {}, false);
  const shrinkStep = makeStep(SOFTEN_FRAGMENT, { uShare: { value: 1 } }, false);
  const growStep = makeStep(SOFTEN_FRAGMENT, { uShare: { value: 0.9 } }, true);
  const finishStep = makeStep(FINISH_FRAGMENT, { uGlow: { value: copies[0].texture }, uGlowStrength: { value: 0.17 }, uExposure: { value: exposure }, uGrey: { value: 0 } }, false);
  const steps = [brightStep, shrinkStep, growStep, finishStep];

  // Draws one step from one picture into another (null is the screen).
  function drawStep(step, source, target) {
    step.uniforms.uFrame.value = source.texture;
    step.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
    stepMesh.material = step;
    renderer.setRenderTarget(target);
    renderer.autoClear = step !== growStep;
    renderer.render(stepScene, stepCamera);
    renderer.autoClear = true;
  }

  return {
    // How much of the colour is gone, from 0 to 1.
    setGrey(share) {
      finishStep.uniforms.uGrey.value = share;
    },
    setSize(width, height) {
      frame.setSize(width, height);
      copies.forEach((copy, index) => {
        copy.setSize(Math.max(1, Math.round(width / 2 ** (index + 1))), Math.max(1, Math.round(height / 2 ** (index + 1))));
      });
    },
    render(scene, camera) {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      drawStep(brightStep, frame, copies[0]);
      for (let index = 1; index < copies.length; index += 1) {
        drawStep(shrinkStep, copies[index - 1], copies[index]);
      }
      for (let index = copies.length - 1; index > 0; index -= 1) {
        drawStep(growStep, copies[index], copies[index - 1]);
      }
      drawStep(finishStep, frame, null);
    },
    dispose() {
      frame.dispose();
      triangle.dispose();
      for (const copy of copies) {
        copy.dispose();
      }
      for (const step of steps) {
        step.dispose();
      }
    },
  };
}
