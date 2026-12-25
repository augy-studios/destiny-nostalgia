// Explore: the still black water of the Selina Morass, with what it mirrors, and
// the fall over the south wall (see selina-morass-around.js). The water is the
// pond's own (js/fishing/scene-water.js), without its shore and in a sheet that
// goes wherever the ground here is low.

import { AIR_GLSL } from "./selina-morass-around-look.js";
import { FALL, LAND, WATER } from "./selina-morass-around-plan.js";
import { CORNER_NOISE_GLSL } from "../../fishing/corner-noise.js";

// What is mirrored in the water is on this layer as well.
export const MIRROR_LAYER = 3;

// The sheet: squares of `cell` metres, none where the ground covers them.
function makeSheet(THREE, heightAt, cell) {
  const positions = [];
  const indices = [];
  const count = Math.ceil((LAND.radius * 2 + 8) / cell);
  const left = LAND.x - (count * cell) / 2;
  const far = LAND.z - (count * cell) / 2;
  const numbers = new Map();
  const wet = [];
  for (let row = 0; row <= count; row += 1) {
    for (let column = 0; column <= count; column += 1) {
      const pointX = left + column * cell;
      const pointZ = far + row * cell;
      wet.push(Math.hypot(pointX - LAND.x, pointZ - LAND.z) < LAND.radius && heightAt(pointX, pointZ) < WATER + 0.45);
    }
  }
  // The number of a corner, which is made when it is first needed.
  function cornerAt(column, row) {
    const key = row * (count + 1) + column;
    if (!numbers.has(key)) {
      numbers.set(key, positions.length / 3);
      positions.push(left + column * cell, 0, far + row * cell);
    }
    return numbers.get(key);
  }
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      const start = row * (count + 1) + column;
      if (!wet[start] && !wet[start + 1] && !wet[start + count + 1] && !wet[start + count + 2]) {
        continue;
      }
      const corners = [cornerAt(column, row), cornerAt(column, row + 1), cornerAt(column + 1, row), cornerAt(column + 1, row + 1)];
      indices.push(corners[0], corners[1], corners[2], corners[2], corners[1], corners[3]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Makes the water. `mirrorSize` is how wide the picture of what it mirrors is
// (0 for none). Returns { mesh, follow(scene), onEye(listener), dropMirror(),
// dispose() }.
export function makeMorassWater(THREE, { heightAt, cell, mirrorSize, shared, fog }) {
  const mesh = new THREE.Mesh(makeSheet(THREE, heightAt, cell), new THREE.MeshBasicMaterial());
  mesh.name = "around-water";
  mesh.frustumCulled = false;
  let source = null;
  let picture = null;
  let isMirroring = false;
  let tellEye = function tellNobody() {};
  const state = { hasMirror: mirrorSize > 0 };
  const mirrorMatrix = new THREE.Matrix4();
  const own = {
    airTime: shared.airTime, cornerNumbers: shared.cornerNumbers, shadeMap: shared.shadeMap,
    mirrorMatrix: { value: mirrorMatrix }, mirrorMap: { value: null }, mirrorShare: { value: 0 },
    // The mist as it is here, which is paler than the pond's own water knows.
    uFogColour: { value: fog.color },
  };

  // Takes the shore out of the pond's water.
  function openWater(shader) {
    return shader
      .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
      .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
  }

  // Makes the material out of the pond's own, and puts mirror and mist in.
  function takeMaterial(material) {
    const old = mesh.material;
    const head = ["uniform mat4 mirrorMatrix;", "uniform sampler2D mirrorMap;", "uniform float mirrorShare;", CORNER_NOISE_GLSL, AIR_GLSL, "void main() {"].join("\n");
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", head)
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", [
        "  float mirrorHere = mirrorShare * smoothstep(110.0, 60.0, distance(vWorld, cameraPosition));",
        // Under the trees it gives back the mist and not the sky, whose shore in the
        // pond's water ends a few metres off.
        "  skyColour = uFogColour * mix(vec3(0.62, 0.70, 0.74), vec3(0.40, 0.48, 0.52), clamp(mirrored.y * 1.6, 0.0, 1.0));",
        "  if (mirrorHere > 0.0) {",
        "    vec4 mirrored4 = mirrorMatrix * vec4(vWorld, 1.0);",
        "    vec2 mirrorPlace = mirrored4.xy / mirrored4.w * 0.5 + 0.5 + normal.xz * vec2(0.08, 0.18);",
        "    vec4 mirrorSeen = texture2D(mirrorMap, mirrorPlace);",
        "    skyColour = mix(skyColour, mirrorSeen.rgb / max(0.02, mirrorSeen.a), mirrorSeen.a * mirrorHere);",
        "  }",
        // Black mud lies under it.
        "  vec3 colour = mix(body * vec3(0.42, 0.50, 0.50), skyColour, min(1.0, fresnel * 1.25 + 0.05));",
      ].join("\n"))
      .replace("float fogAmount = fogOver(distanceToCamera);", "float fogAmount = airAt(vWorld, cameraPosition, uFogDensity);");
    mesh.material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, material.uniforms, own), vertexShader: openWater(material.vertexShader), fragmentShader: fragment, defines: Object.assign({}, material.defines) });
    old.dispose();
  }

  // Finds the pond's water once it is there, puts it away, follows its quality.
  function follow(scene) {
    if (source === null && scene !== null) {
      scene.traverse(function look(object) {
        if (object !== mesh && object.isMesh === true && Array.isArray(object.material) && object.material[0].uniforms !== undefined && object.material[0].uniforms.uWaterTime !== undefined) {
          source = object;
        }
      });
      if (source !== null) {
        source.updateWorldMatrix(true, false);
        mesh.position.y = source.matrixWorld.elements[13];
      }
    }
    if (source === null) {
      return;
    }
    source.visible = false;
    const wanted = source.material[0];
    if (mesh.material.isShaderMaterial !== true || JSON.stringify(mesh.material.defines) !== JSON.stringify(wanted.defines)) {
      takeMaterial(wanted);
    }
  }

  const mirrorCamera = new THREE.PerspectiveCamera();
  mirrorCamera.layers.set(MIRROR_LAYER);
  const eye = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const upward = new THREE.Vector3();
  const formerColour = new THREE.Color();

  // Draws what the water mirrors, seen from as far below it as the eye is above,
  // just before the water itself is drawn.
  mesh.onBeforeRender = function drawMirror(renderer, scene, camera) {
    if (isMirroring) {
      return;
    }
    eye.setFromMatrixPosition(camera.matrixWorld);
    tellEye(eye, scene);
    if (!state.hasMirror || shared.morassWind.value.b > 0.7 || eye.y < WATER || eye.y > 26) {
      own.mirrorShare.value = 0;
      return;
    }
    if (picture === null) {
      picture = new THREE.WebGLRenderTarget(mirrorSize, Math.round(mirrorSize * 0.6), { type: THREE.HalfFloatType });
      own.mirrorMap.value = picture.texture;
    }
    own.mirrorShare.value = 0.9 * (1 - shared.morassWind.value.b) * (1 - Math.max(0, eye.y - 16) / 10);
    ahead.set(0, 0, -1).transformDirection(camera.matrixWorld);
    upward.set(0, 1, 0).transformDirection(camera.matrixWorld);
    eye.y = 2 * WATER - eye.y;
    mirrorCamera.position.copy(eye);
    mirrorCamera.up.set(upward.x, -upward.y, upward.z);
    mirrorCamera.lookAt(eye.x + ahead.x, eye.y - ahead.y, eye.z + ahead.z);
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorMatrix.multiplyMatrices(mirrorCamera.projectionMatrix, mirrorCamera.matrixWorldInverse);
    const formerTarget = renderer.getRenderTarget();
    const formerBackground = scene.background;
    const formerAlpha = renderer.getClearAlpha();
    const formerShadows = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(formerColour);
    isMirroring = true;
    scene.background = null;
    shared.mirrorFloor.value = WATER;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(formerTarget);
    renderer.setClearColor(formerColour, formerAlpha);
    renderer.shadowMap.autoUpdate = formerShadows;
    shared.mirrorFloor.value = -100;
    scene.background = formerBackground;
    isMirroring = false;
  };

  return {
    mesh,
    follow,
    // Calls `listener(eye, scene)` with where the camera is before each picture.
    onEye(listener) {
      tellEye = listener;
    },
    // Leaves the mirror picture out from now on.
    dropMirror() {
      state.hasMirror = false;
      if (picture !== null) {
        own.mirrorShare.value = 0;
        own.mirrorMap.value = null;
        picture.dispose();
        picture = null;
      }
    },
    dispose() {
      if (picture !== null) {
        picture.dispose();
        picture = null;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* The fall                                                             */
/* ------------------------------------------------------------------ */

const FALL_VERTEX = [
  "varying vec2 fallPlace;",
  "varying vec3 fallPoint;",
  "void main() {",
  "  fallPlace = uv;",
  "  vec4 world = modelMatrix * vec4(position, 1.0);",
  "  fallPoint = world.xyz;",
  "  gl_Position = projectionMatrix * viewMatrix * world;",
  "}",
].join("\n");

const FALL_FRAGMENT = [
  "varying vec2 fallPlace;",
  "varying vec3 fallPoint;",
  "uniform vec3 fogColor;",
  "uniform float fogDensity;",
  "uniform vec3 skyLight;",
  CORNER_NOISE_GLSL,
  AIR_GLSL,
  "void main() {",
  "  float down = fallPlace.y * 14.0;",
  // Water falls faster and faster, so its threads grow longer.
  "  float run = sqrt(down + 0.6) * 5.2 - airTime * 6.5;",
  "  float threads = noise(vec2(fallPlace.x * 13.0 + 0.7 * noise(vec2(fallPlace.x * 3.0, run * 0.3)), run * 0.55));",
  "  float fine = noise(vec2(fallPlace.x * 41.0, run * 1.5 + 9.0));",
  "  float side = min(fallPlace.x, 1.0 - fallPlace.x);",
  "  float alpha = smoothstep(0.0, 0.16, side + 0.10 * (threads - 0.5)) * (0.40 + 0.75 * threads) * (0.75 + 0.35 * fine);",
  "  alpha *= smoothstep(0.0, 0.03, fallPlace.y);",
  "  float foam = smoothstep(0.84, 1.0, fallPlace.y);",
  "  alpha = clamp(alpha + 0.35 * foam * fine, 0.0, 0.96);",
  "  vec3 colour = skyLight * vec3(0.92, 1.0, 0.94) * (0.13 + 0.30 * threads * fine + 0.16 * foam);",
  "  float air = airAt(fallPoint, cameraPosition, fogDensity);",
  "  gl_FragColor = vec4(mix(colour, airColourAt(fogColor, air, fallPoint.y), min(0.98, air)), alpha);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

// The fall: a bent sheet from the notch in the south wall to the pool, in front
// of a second one that shows between its threads. `fog` is the pond's own.
export function makeFall(THREE, shared, fog) {
  const positions = [];
  const places = [];
  const indices = [];
  for (const [push, more] of [[0, 1], [0.35, 0.72]]) {
    const start = positions.length / 3;
    for (let row = 0; row <= 10; row += 1) {
      const share = row / 10;
      const thrown = Math.min(1, share * 1.9);
      const wide = FALL.halfWide * more * (0.8 + 0.5 * share);
      for (let column = 0; column <= 4; column += 1) {
        const across = column / 4;
        const bow = Math.sin(across * Math.PI) * 0.3;
        positions.push(FALL.x + (FALL.footX - FALL.x) * share + (across - 0.5) * 2 * wide, FALL.top - 0.3 - (FALL.top + 0.1 - WATER) * share * share, FALL.z - 0.6 + (FALL.footZ - FALL.z + 0.6) * Math.sqrt(thrown) - bow - push);
        places.push(across * more + push, share * share);
      }
    }
    for (let row = 0; row < 10; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const first = start + row * 5 + column;
        indices.push(first, first + 5, first + 1, first + 1, first + 5, first + 6);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setIndex(indices);
  const uniforms = { fogColor: { value: fog.color }, fogDensity: { value: fog.density }, skyLight: shared.skyLight, airTime: shared.airTime, cornerNumbers: shared.cornerNumbers };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: FALL_VERTEX, fragmentShader: FALL_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-fall";
  mesh.renderOrder = 1.4;
  mesh.onBeforeRender = function takeFog() {
    uniforms.fogDensity.value = fog.density;
  };
  return mesh;
}
