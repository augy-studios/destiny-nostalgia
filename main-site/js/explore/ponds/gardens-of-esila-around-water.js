// Explore: the water of the Gardens of Esila (see gardens-of-esila-around.js):
// the lily pond, whose shader is Fishing's own with the shore left out and the
// garden mirrored in it, and the falls: over the white rim into the cloud, and
// down the cliff into the round basin.

import { BASIN, CLIFF_FALL, SHORE, SPILLS, WATER, distanceToLoop, insideTerrace } from "./gardens-of-esila-around-plan.js";
import { NOISE_AND_AIR } from "./gardens-of-esila-around-look.js";

// What is mirrored in the pond is on this layer as well.
export const MIRROR_LAYER = 3;

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// The sheet of water: even squares, a little wider than the pond, cut where the
// white rim holds it.
function makeSheet(THREE, cell) {
  const left = -27.7;
  const far = -56;
  const columns = Math.ceil(58 / cell);
  const rows = Math.ceil(53 / cell);
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(left + column * cell, 0, far + row * cell);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const middleX = left + (column + 0.5) * cell;
      const middleZ = far + (row + 0.5) * cell;
      if (distanceToLoop(SHORE, middleX, middleZ) > cell * 0.72 + 0.35 || insideTerrace(middleX, middleZ) < -0.2) {
        continue;
      }
      const here = row * (columns + 1) + column;
      indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

// Makes the water. `mirrorSize` is how wide the picture of what it mirrors is
// (0 for none). Returns { mesh, follow(scene), onEye(listener), dropMirror(),
// dispose() }.
export function makeGardenWater(THREE, { cell, mirrorSize, shared }) {
  const mesh = new THREE.Mesh(makeSheet(THREE, cell), new THREE.MeshBasicMaterial());
  mesh.name = "around-water";
  let source = null;
  let picture = null;
  let isMirroring = false;
  let tellEye = function tellNobody() {};
  const state = { hasMirror: mirrorSize > 0 };
  const mirrorMatrix = new THREE.Matrix4();
  const own = {
    cornerNumbers: shared.cornerNumbers, wind: shared.wind,
    mirrorMatrix: { value: mirrorMatrix }, mirrorMap: { value: null }, mirrorShare: { value: 0 },
  };

  // Makes the material out of the pond's own.
  function takeMaterial(material) {
    const old = mesh.material;
    // Takes the shore out of the pond's water.
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const head = [
      "uniform mat4 mirrorMatrix;",
      "uniform sampler2D mirrorMap;",
      "uniform float mirrorShare;",
      "uniform vec3 wind;",
      NOISE_AND_AIR,
      "void main() {",
    ].join("\n");
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", head)
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", [
        "  if (mirrorShare > 0.0) {",
        "    vec4 mirrored4 = mirrorMatrix * vec4(vWorld, 1.0);",
        "    vec2 mirrorPlace = mirrored4.xy / mirrored4.w * 0.5 + 0.5 + normal.xz * vec2(0.10, 0.22);",
        "    vec4 mirrorSeen = texture2D(mirrorMap, mirrorPlace);",
        "    skyColour = mix(skyColour, mirrorSeen.rgb / max(0.02, mirrorSeen.a), mirrorSeen.a * mirrorShare);",
        "  }",
        // Brown shallows and green weed show through where one looks straight down.
        "  float weed = 0.6 * noise(vWorld.xz * 0.34) + 0.4 * noise(vWorld.xz * 1.3 + 9.0);",
        "  vec3 below = body * mix(vec3(0.74, 0.72, 0.66), vec3(1.65, 1.40, 0.72), smoothstep(0.42, 0.70, weed));",
        "  vec3 colour = mix(below, skyColour, fresnel);",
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

  // Draws what the pond mirrors, seen from as far below the water as the eye is
  // above it, just before the water itself is drawn.
  mesh.onBeforeRender = function drawMirror(renderer, scene, camera) {
    if (isMirroring) {
      return;
    }
    eye.setFromMatrixPosition(camera.matrixWorld);
    tellEye(eye, scene);
    const isFar = Math.hypot(eye.x, eye.z + 27) > 90;
    if (!state.hasMirror || shared.wind.value.b > 0.8 || eye.y < WATER || eye.y > 26 || isFar) {
      own.mirrorShare.value = 0;
      return;
    }
    if (picture === null) {
      picture = new THREE.WebGLRenderTarget(mirrorSize, Math.round(mirrorSize * 0.6), { type: THREE.HalfFloatType });
      own.mirrorMap.value = picture.texture;
    }
    own.mirrorShare.value = 0.94 * (1 - shared.wind.value.b) * (1 - Math.max(0, eye.y - 16) / 10);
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
    shared.mirrorFloor.value = -200;
    scene.background = formerBackground;
    isMirroring = false;
  };

  // Gives the mirror's picture back.
  function dropPicture() {
    if (picture !== null) {
      own.mirrorShare.value = 0;
      own.mirrorMap.value = null;
      picture.dispose();
      picture = null;
    }
  }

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
      dropPicture();
    },
    dispose: dropPicture,
  };
}

/* ------------------------------------------------------------------ */
/* The falls                                                            */
/* ------------------------------------------------------------------ */

const FALL_VERTEX = [
  "varying vec2 fallPlace;",
  "varying vec3 fallPoint;",
  "varying float fallStrength;",
  "attribute vec2 place;",
  "attribute float strength;",
  "void main() {",
  "  fallPlace = place;",
  "  fallStrength = strength;",
  "  vec4 point = modelMatrix * vec4(position, 1.0);",
  "  fallPoint = point.xyz;",
  "  gl_Position = projectionMatrix * viewMatrix * point;",
  "}",
].join("\n");

// `place.x` runs across, -1 to 1; `place.y` is metres down from the lip. Below 0 it
// is a puff of spray, whose `place` is -10 minus its own height, 0 to 1.
const FALL_FRAGMENT = [
  "uniform float seconds;",
  "uniform vec3 waterLight;",
  "uniform vec3 fogColour;",
  "uniform float fogDensity;",
  "varying vec2 fallPlace;",
  "varying vec3 fallPoint;",
  "varying float fallStrength;",
  NOISE_AND_AIR,
  "void main() {",
  "  float alpha = 0.0;",
  "  vec3 colour = waterLight;",
  "  if (fallPlace.y < -5.0) {",
  "    vec2 puff = vec2(fallPlace.x, (-10.0 - fallPlace.y) * 2.0 - 1.0);",
  "    float torn = noise(fallPoint.xz * 1.1 + vec2(0.0, -seconds * 0.5)) * 0.6 + noise(fallPoint.xy * 2.1 + vec2(seconds * 0.2, -seconds * 0.6)) * 0.4;",
  "    alpha = smoothstep(1.0, 0.1, length(puff)) * smoothstep(0.25, 0.75, torn) * 0.34;",
  "  } else {",
  "    float fell = sqrt(max(0.0, fallPlace.y)) * 2.4;",
  "    float wide = fallPlace.x * fallStrength * 3.0;",
  "    float strands = noise(vec2(wide * 4.0 + 3.0, fell * 0.5 - seconds * 1.7));",
  "    float threads = noise(vec2(wide * 9.0, fell * 0.8 - seconds * 2.4));",
  "    float beads = noise(vec2(wide * 17.0, fell * 1.7 - seconds * 4.4));",
  "    float body = 0.46 * strands + 0.34 * threads + 0.20 * beads;",
  "    float edge = smoothstep(1.0, 0.62, abs(fallPlace.x) + 0.35 * (strands - 0.5));",
  "    float loose = smoothstep(2.0, 30.0, fallPlace.y);",
  "    alpha = edge * smoothstep(0.24 + 0.10 * loose, 0.80, body) * (0.78 - 0.34 * loose);",
  "    colour *= 0.62 + 0.85 * body;",
  "    alpha *= smoothstep(-0.05, 0.25, fallPlace.y + 0.1);",
  "  }",
  "  if (alpha < 0.01) { discard; }",
  "  gl_FragColor = vec4(colour, alpha);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "  float air = airAt(fallPoint, cameraPosition, fogDensity);",
  "  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColour, min(0.98, air));",
  "  gl_FragColor.a *= 1.0 - 0.7 * smoothstep(-12.0, -28.0, fallPoint.y);",
  "}",
].join("\n");

// Makes all the falls: one mesh. Returns { mesh, uniforms }.
export function makeFalls(THREE, random, quality) {
  const positions = [];
  const places = [];
  const strengths = [];
  const indices = [];
  // Adds a sheet of water that bends out over a lip and down.
  function addFall(lip, side, out, wide, tall, rows) {
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      const down = tall * share * share;
      const reach = 0.25 + Math.sqrt(down) * 0.47;
      const spread = 1 + 0.35 * share;
      for (const across of [-1, 0, 1]) {
        const belly = 0.22 * (1 - Math.abs(across));
        positions.push(lip[0] + side[0] * across * wide * 0.5 * spread + out[0] * (reach + belly), lip[1] - down, lip[2] + side[1] * across * wide * 0.5 * spread + out[1] * (reach + belly));
        places.push(across, down);
        strengths.push(wide);
      }
      if (row > 0) {
        const here = positions.length / 3 - 6;
        indices.push(here, here + 3, here + 1, here + 1, here + 3, here + 4, here + 1, here + 4, here + 2, here + 2, here + 4, here + 5);
      }
    }
  }
  // Adds puffs of spray round a place.
  function addSpray(middle, wide, size, count) {
    for (let puff = 0; puff < count; puff += 1) {
      const turn = random() * 6.3;
      const half = size * (0.6 + 0.7 * random());
      const pointX = middle[0] + (random() - 0.5) * wide;
      const pointZ = middle[2] + (random() - 0.5) * wide;
      const first = positions.length / 3;
      for (const [across, high] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
        positions.push(pointX + Math.cos(turn) * half * across, middle[1] + half * 1.3 * high - half * 0.25, pointZ + Math.sin(turn) * half * across);
        places.push(across, -10 - high);
        strengths.push(1);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  let rows = 16;
  if (quality === "low") {
    rows = 9;
  }
  for (const middle of SPILLS) {
    addFall([-27.4 + 0.02 * (middle + 22), WATER - 0.02, middle], [0, 1], [-1, 0], 2.1, 30, rows);
  }
  addFall([CLIFF_FALL.x, CLIFF_FALL.top, CLIFF_FALL.z], [-0.2, 0.98], [-1, 0], 1.9, CLIFF_FALL.top - BASIN.height, rows);
  addFall([CLIFF_FALL.x + 0.2, CLIFF_FALL.top - 0.3, CLIFF_FALL.z + 1.6], [-0.2, 0.98], [-1, 0.1], 0.9, CLIFF_FALL.top - BASIN.height, rows);
  addSpray([CLIFF_FALL.x - 2.8, BASIN.height, CLIFF_FALL.z + 0.2], 2.6, 1.3, 9);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("place", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("strength", new THREE.BufferAttribute(new Float32Array(strengths), 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  const uniforms = { seconds: { value: 0 }, waterLight: { value: new THREE.Color("#c8d4f0") }, fogColour: { value: new THREE.Color("#8c98be") }, fogDensity: { value: 0.002 }, cornerNumbers: { value: null } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: FALL_VERTEX, fragmentShader: FALL_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = "around-falls";
  return { mesh, uniforms };
}
