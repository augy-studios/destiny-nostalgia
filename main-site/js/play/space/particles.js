// Soft things that are not solid worlds: faint layers of colour on the far
// sky, and round glows drawn on a small canvas.

import { NOISE_GLSL } from "./noise.js";

// A full-sky shader layer (a sphere seen from inside that never moves with
// the camera and always draws at the far plane). `colorGlsl` defines
// `vec3 skyColor(vec3 direction)`, in linear light: space is black, so keep it under
// about 0.02. The layer fades with the body's presence.
export function createSkyLayer(context, config) {
  const THREE = context.THREE;
  const uniforms = Object.assign(
    { time: context.shared.time, presence: context.shared.presence },
    config.uniforms
  );
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { OCTAVES: context.quality.octaves },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        vec4 placed = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = placed.xyww;
        gl_Position.z = placed.w * 0.99999;
      }`,
    fragmentShader: `
      uniform float time;
      uniform float presence;
      varying vec3 vDirection;
      ${NOISE_GLSL}
      ${config.colorGlsl}
      void main() {
        vec3 color = skyColor(normalize(vDirection)) * presence;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

// A soft round glow drawn on a small canvas, for the ship's flames. `stops` lists
// [distance from the middle 0 to 1, CSS colour].
export function createGlowTexture(THREE, stops) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const canvasContext = canvas.getContext("2d");
  const gradient = canvasContext.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const stop of stops) {
    gradient.addColorStop(stop[0], stop[1]);
  }
  canvasContext.fillStyle = gradient;
  canvasContext.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
