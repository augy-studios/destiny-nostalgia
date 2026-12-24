// The camera's glare for Destinillion's flight, on ultra and high. The scene is
// drawn off screen with more range than a screen can show; whatever is
// brighter than white (the Sun, its glint on the sea, the engines) spills a soft
// glow, and the picture is then squeezed to the screen's range with the
// same tone mapping every material uses when there is no glare pass.

// Only light above this feeds the glow, counted after the exposure. Sunlit
// cloud and ice stay just under 1, so planets never glow.
const GLARE_THRESHOLD = 1.25;
// No spot counts for more than this, so one stray pixel can't light the view.
const GLARE_LIMIT = 9;
const GLARE_STRENGTH = 0.5;
// The glow is built from smaller and smaller copies of the picture.
const COPY_COUNT = 5;

// Whether this renderer can draw into half-float pictures.
export function canDrawGlare(renderer) {
  const extensions = renderer.extensions;
  return extensions.has("EXT_color_buffer_float") || extensions.has("EXT_color_buffer_half_float");
}

// Builds the glare pass. `sampleCount` is how many samples smooth the edges.
// Returns { target, setSize(width, height), render(scene, camera), dispose() };
// `target` is the picture the scene is drawn into, so shaders can be compiled for
// it ahead of time.
export function createGlare(THREE, renderer, sampleCount) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: sampleCount, depthBuffer: true });
  const copies = [];
  for (let index = 0; index < COPY_COUNT; index += 1) {
    copies.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.PerspectiveCamera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);

  const vertexShader = `
    varying vec2 place;
    void main() {
      place = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

  // A material for one step, covering the whole target.
  function makeStep(uniforms, fragmentShader, isAdded) {
    let blending = THREE.NormalBlending;
    if (isAdded) {
      blending = THREE.AdditiveBlending;
    }
    return new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, transparent: isAdded, blending });
  }

  // Makes a copy half the size. The first one also keeps only what glares.
  const shrink = makeStep(
    { picture: { value: null }, texel: { value: new THREE.Vector2() }, exposure: { value: 1 }, isFirst: { value: 0 } },
    `
    uniform sampler2D picture;
    uniform vec2 texel;
    uniform float exposure;
    uniform float isFirst;
    varying vec2 place;
    vec3 read(vec2 shift) {
      vec3 light = texture2D(picture, place + shift * texel).rgb;
      if (isFirst > 0.5) {
        light = min(light * exposure, vec3(${GLARE_LIMIT.toFixed(1)}));
        float peak = max(light.r, max(light.g, light.b));
        light *= max(peak - ${GLARE_THRESHOLD.toFixed(2)}, 0.0) / max(peak, 0.0001);
      }
      return light;
    }
    void main() {
      vec3 total = read(vec2(0.0)) * 4.0;
      total += read(vec2(-1.0, -1.0)) + read(vec2(1.0, -1.0)) + read(vec2(-1.0, 1.0)) + read(vec2(1.0, 1.0));
      gl_FragColor = vec4(total / 8.0, 1.0);
    }`,
    false
  );
  // Adds a small copy, softened, to the next larger one.
  const grow = makeStep(
    { picture: { value: null }, texel: { value: new THREE.Vector2() } },
    `
    uniform sampler2D picture;
    uniform vec2 texel;
    varying vec2 place;
    void main() {
      vec3 total = vec3(0.0);
      for (int index = 0; index < 8; index++) {
        float angle = float(index) * 0.7853982;
        total += texture2D(picture, place + vec2(cos(angle), sin(angle)) * texel * 1.5).rgb;
      }
      gl_FragColor = vec4(total / 8.0 * 0.8, 1.0);
    }`,
    true
  );
  // The last step: picture plus glow, tone mapped, with noise too faint to see
  // so that the darkest fades show no stripes.
  const finish = makeStep(
    { picture: { value: target.texture }, glow: { value: copies[0].texture } },
    `
    uniform sampler2D picture;
    uniform sampler2D glow;
    varying vec2 place;
    void main() {
      vec3 light = max(texture2D(picture, place).rgb, vec3(0.0));
      light += texture2D(glow, place).rgb * ${GLARE_STRENGTH.toFixed(2)} / toneMappingExposure;
      gl_FragColor = vec4(light, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor.rgb += (grain - 0.5) / 255.0 * step(0.00005, max(light.r, light.b));
    }`,
    false
  );

  // Draws one step into `destination` (null for the screen).
  function draw(material, destination) {
    quad.material = material;
    renderer.setRenderTarget(destination);
    renderer.render(quadScene, quadCamera);
  }

  return {
    target,
    // Matches the pictures to the drawing buffer, in real pixels.
    setSize(width, height) {
      target.setSize(width, height);
      for (let index = 0; index < COPY_COUNT; index += 1) {
        const divider = Math.pow(2, index + 1);
        copies[index].setSize(Math.max(1, Math.round(width / divider)), Math.max(1, Math.round(height / divider)));
      }
    },
    // Draws the scene with its glare to the screen.
    render(scene, camera) {
      const hadAutoClear = renderer.autoClear;
      // Count the draw calls of the whole frame, not only of its last step.
      renderer.info.autoReset = false;
      renderer.info.reset();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.autoClear = false;
      shrink.uniforms.exposure.value = renderer.toneMappingExposure;
      let source = target;
      for (let index = 0; index < COPY_COUNT; index += 1) {
        shrink.uniforms.picture.value = source.texture;
        shrink.uniforms.texel.value.set(1 / source.width, 1 / source.height);
        shrink.uniforms.isFirst.value = 0;
        if (index === 0) {
          shrink.uniforms.isFirst.value = 1;
        }
        draw(shrink, copies[index]);
        source = copies[index];
      }
      for (let index = COPY_COUNT - 1; index > 0; index -= 1) {
        grow.uniforms.picture.value = copies[index].texture;
        grow.uniforms.texel.value.set(1 / copies[index].width, 1 / copies[index].height);
        draw(grow, copies[index - 1]);
      }
      draw(finish, null);
      renderer.autoClear = hadAutoClear;
    },
    // Frees its pictures and shaders.
    dispose() {
      target.dispose();
      for (const copy of copies) {
        copy.dispose();
      }
      shrink.dispose();
      grow.dispose();
      finish.dispose();
      quad.geometry.dispose();
    },
  };
}
