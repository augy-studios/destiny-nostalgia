// Explore: the shallow red-brown water of the Selina Morass, with what little it
// mirrors (see selina-morass-around.js). The water is the
// pond's own (js/fishing/scene-water.js), without its shore and in a sheet that
// goes wherever the ground here is low.

import { AIR_GLSL, WARM_GLSL } from "./selina-morass-around-look.js";
import { LAND, WATER } from "./selina-morass-around-plan.js";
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
  // Whether the ground lies low anywhere in a square: looked for every metre or
  // so, since a pool can be smaller than the square.
  const looks = Math.max(1, Math.ceil(cell));
  function isWet(column, row) {
    for (let look = 0; look < (looks + 1) * (looks + 1); look += 1) {
      const pointX = left + (column + (look % (looks + 1)) / looks) * cell;
      const pointZ = far + (row + Math.floor(look / (looks + 1)) / looks) * cell;
      if (Math.hypot(pointX - LAND.x, pointZ - LAND.z) < LAND.radius && heightAt(pointX, pointZ) < WATER + 0.3) {
        return true;
      }
    }
    return false;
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
      if (!isWet(column, row)) {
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
    marshLight: shared.marshLight,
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
    const head = ["uniform mat4 mirrorMatrix;", "uniform sampler2D mirrorMap;", "uniform float mirrorShare;", "uniform vec3 marshLight;", CORNER_NOISE_GLSL, AIR_GLSL, WARM_GLSL, "void main() {"].join("\n");
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", head)
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", [
        "  float mirrorHere = mirrorShare * smoothstep(110.0, 60.0, distance(vWorld, cameraPosition));",
        // Under the trees it gives back the mist and not the sky, whose shore in the
        // pond's water ends a few metres off.
        "  skyColour = uFogColour * mix(vec3(0.60, 0.66, 0.68), vec3(0.30, 0.36, 0.38), clamp(mirrored.y * 1.6, 0.0, 1.0));",
        "  if (mirrorHere > 0.0) {",
        "    vec4 mirrored4 = mirrorMatrix * vec4(vWorld, 1.0);",
        "    vec2 mirrorPlace = mirrored4.xy / mirrored4.w * 0.5 + 0.5 + normal.xz * vec2(0.08, 0.18);",
        "    vec4 mirrorSeen = texture2D(mirrorMap, mirrorPlace);",
        "    skyColour = mix(skyColour, mirrorSeen.rgb / max(0.02, mirrorSeen.a), mirrorSeen.a * mirrorHere);",
        "  }",
        // It is thick with brown mud, stirred up in slow clouds, and paler where it
        // is shallow. The lamps by the bank shine on it.
        "  float clouds = 0.55 * noise(vWorld.xz * 0.21 + vec2(airTime * 0.02, 3.0)) + 0.45 * noise(vWorld.xz * 0.83 - vec2(airTime * 0.03, 9.0));",
        "  vec3 mud = mix(vec3(0.034, 0.0205, 0.0145), vec3(0.086, 0.050, 0.035), smoothstep(0.2, 0.85, clouds));",
        "  vec3 lamps = warmAt(vWorld + vec3(normal.x, 0.0, normal.z) * 2.0, vec3(0.0, 1.0, 0.0), 0.5);",
        "  vec3 colour = mix(mud * marshLight, skyColour, min(0.8, fresnel * 0.62 + 0.02)) + lamps * vec3(0.105, 0.062, 0.046);",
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
