// Explore: the sky, the marsh and the stream of the Dark Forest (see
// dark-forest-around.js).
//
// The pond's sky was painted for one who looks ahead; here it is worked out all the way
// round. The marsh is the pond's own water, with its ripples and rings, but without its
// one shore, and it gives back the black trees that stand round it.

import { STEPS, STREAM, WATER, marshAway } from "./dark-forest-around-plan.js";
import { AIR_GLSL, SKY_GLSL } from "./dark-forest-around-look.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";

// What is mirrored in the marsh is on this layer as well.
export const MIRROR_LAYER = 3;
// From this much rain on, the drops break up all that is mirrored. (And the drops cost as
// much to draw as the mirror picture, so both are never there together for long.)
const MIRROR_RAIN = 0.2;

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

const SKY_FRAGMENT = `
  varying vec3 skyDirection;
  ${AIR_GLSL}
  ${SKY_GLSL}
  void main() {
    gl_FragColor = vec4(forestSky(normalize(skyDirection)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Puts the forest's sky on the pond's own dome.
export function openSky(pond, uniforms, quality) {
  const material = pond.sky.mesh.material;
  for (const name of Object.keys(uniforms)) {
    // The flash and the numbers for noise are its own already.
    if (material.uniforms[name] === undefined || (name !== "flash" && name !== "cornerNumbers")) {
      material.uniforms[name] = uniforms[name];
    }
  }
  material.fragmentShader = SKY_FRAGMENT;
  if (quality !== "low") {
    material.defines = Object.assign({}, material.defines, { FINE_SKY: 1 });
  }
  material.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* The marsh                                                            */
/* ------------------------------------------------------------------ */

// The sheet of water over the field: squares, none where land covers it.
function makeSheet(THREE, heightAt, cell) {
  const positions = [];
  const indices = [];
  const acrosses = [];
  const deeps = [];
  // Lines, close together where the marsh is and wide elsewhere.
  function fill(lines, from, to, near, far) {
    let place = from;
    while (place < to) {
      lines.push(place);
      if (place < near || place > far) {
        place += cell * 3;
      } else {
        place += cell;
      }
    }
    lines.push(to);
  }
  fill(acrosses, -178, 178, -72, 40);
  fill(deeps, -246, 168, -140, 60);
  for (const pointZ of deeps) {
    for (const pointX of acrosses) {
      positions.push(pointX, 0, pointZ);
    }
  }
  for (let row = 0; row < deeps.length - 1; row += 1) {
    for (let column = 0; column < acrosses.length - 1; column += 1) {
      let lowest = Infinity;
      for (let step = 0; step < 16; step += 1) {
        const shareX = (step % 4) / 3;
        const shareZ = Math.floor(step / 4) / 3;
        lowest = Math.min(lowest, heightAt(acrosses[column] + (acrosses[column + 1] - acrosses[column]) * shareX, deeps[row] + (deeps[row + 1] - deeps[row]) * shareZ));
      }
      if (lowest > WATER + 0.12) {
        continue;
      }
      const here = row * acrosses.length + column;
      indices.push(here, here + acrosses.length, here + 1, here + 1, here + acrosses.length, here + acrosses.length + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// What still water gives back where no mirror picture is: the sky over a black wood.
export const GIVEN_BACK_GLSL = `
  vec3 givenBack(vec3 way) {
    vec3 up = vec3(way.x, max(0.0, way.y), way.z);
    float wood = 0.24 + 0.16 * drift(normalize(way.xz + 0.0001) * 9.0) - 0.10 * smoothstep(0.55, 1.0, towardShard(way));
    vec3 trees = airColour(up) * (0.30 + 0.35 * smoothstep(0.0, wood, up.y));
    return mix(trees, forestSky(normalize(up + vec3(0.0, 0.02, 0.0))), smoothstep(wood - 0.06, wood + 0.10, up.y));
  }
`;

// Makes the marsh's water. `mirrorSize` is how wide the picture of what it mirrors is (0
// for none). Returns { mesh, follow(scene), onMirror(listener), dropMirror(), dispose() }.
export function makeMarsh(THREE, { heightAt, cell, mirrorSize, uniforms }) {
  const mesh = new THREE.Mesh(makeSheet(THREE, heightAt, cell), new THREE.MeshBasicMaterial());
  mesh.name = "around-water";
  mesh.frustumCulled = false;
  let source = null;
  let picture = null;
  let isMirroring = false;
  let tellMirror = function tellNobody() {};
  const state = { hasMirror: mirrorSize > 0 };
  const mirrorMatrix = new THREE.Matrix4();
  const own = Object.assign({}, uniforms, { mirrorMatrix: { value: mirrorMatrix }, mirrorMap: { value: null }, mirrorShare: { value: 0 } });

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    // Takes the one shore out of the pond's water.
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const head = ["uniform mat4 mirrorMatrix;", "uniform sampler2D mirrorMap;", "uniform float mirrorShare;", AIR_GLSL, SKY_GLSL, GIVEN_BACK_GLSL, "void main() {"].join("\n");
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", head)
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", [
        "  skyColour = givenBack(normalize(mirrored));",
        "  if (mirrorShare > 0.0) {",
        "    vec4 mirrored4 = mirrorMatrix * vec4(vWorld, 1.0);",
        "    vec2 mirrorPlace = mirrored4.xy / mirrored4.w * 0.5 + 0.5 + normal.xz * vec2(0.09, 0.30);",
        "    vec4 mirrorSeen = texture2D(mirrorMap, mirrorPlace);",
        "    skyColour = mix(skyColour, mirrorSeen.rgb / max(0.02, mirrorSeen.a), mirrorSeen.a * mirrorShare);",
        "  }",
        // It is milky blue at any angle, broad and calm: bluer near the eye, wider and paler
        // further out, with drawn out streaks where the pale sky lies in it.
        "  vec2 flow2 = vWorld.xz + vec2(forest.x * 0.05, 0.0);",
        "  float milk = drift(flow2 * vec2(0.055, 0.10));",
        "  float wide2 = smoothstep(5.0, 34.0, distanceToCamera + 16.0 * (milk - 0.5));",
        "  body = mix(waterNear, waterWide, wide2) * (0.80 + 0.40 * milk);",
        "  float streak = drift((mat2(0.98, 0.17, -0.17, 0.98) * flow2) * vec2(0.026, 0.20) + vec2(13.0, 13.0 + 0.9 * milk));",
        "  body = mix(body, waterPale, 0.50 * smoothstep(0.48, 0.78, streak) * (0.10 + 0.90 * wide2));",
        "  body *= 1.0 + 0.8 * flash;",
        "  body *= 1.0 - 0.12 * clamp(normal.x * 6.0 + normal.z * 4.0, -1.0, 1.0);",
        // Its bed shows dark through the shallows, and what it mirrors only at a low angle.
        "  vec3 colour = mix(body, skyColour, 0.30 * max(fresnel, 0.03));",
      ].join("\n"))
      .replace("float fogAmount = fogOver(distanceToCamera);", [
        "float fogAmount = 0.92 * airAt(vWorld, cameraPosition);",
        // The sheet has edges, which only show from high up: mist lies over them.
        "  vec2 outward = abs(vWorld.xz - vec2(0.0, -39.0)) / vec2(168.0, 198.0);",
        "  fogAmount = max(fogAmount, smoothstep(0.72, 0.98, pow(pow(outward.x, 5.0) + pow(outward.y, 5.0), 0.2)));",
      ].join("\n"))
      .replace("vec3 fogColour = linearToOutputTexel(vec4(uFogColour, 1.0)).rgb;", [
        "vec4 marshSeen = gl_FragColor;",
        "  gl_FragColor = vec4(airColour(-toCamera), 1.0);",
        "  #include <tonemapping_fragment>",
        "  #include <colorspace_fragment>",
        "  vec3 fogColour = gl_FragColor.rgb;",
        "  gl_FragColor = marshSeen;",
      ].join("\n"));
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

  // Draws what the marsh mirrors, seen from as far below the water as the eye is above
  // it, just before the water itself is drawn.
  mesh.onBeforeRender = function drawMirror(renderer, scene, camera) {
    if (isMirroring) {
      return;
    }
    eye.setFromMatrixPosition(camera.matrixWorld);
    const rain = uniforms.forest.value.b;
    // Far from the marsh, behind all the trees, nobody sees what is in it.
    const near = 1 - smoothStep(12, 22, marshAway(eye.x, eye.z));
    if (!state.hasMirror || near <= 0 || rain > MIRROR_RAIN || eye.y < WATER || eye.y > 30 || eye.z > 46 || eye.x > 60) {
      own.mirrorShare.value = 0;
      return;
    }
    if (picture === null) {
      picture = new THREE.WebGLRenderTarget(mirrorSize, Math.round(mirrorSize * 0.6), { type: THREE.HalfFloatType });
      own.mirrorMap.value = picture.texture;
    }
    own.mirrorShare.value = 0.8 * near * (1 - rain / MIRROR_RAIN) * (1 - Math.max(0, eye.y - 20) / 10);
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
    uniforms.mirrorFloor.value = WATER;
    tellMirror(true);
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(formerTarget);
    renderer.setClearColor(formerColour, formerAlpha);
    renderer.shadowMap.autoUpdate = formerShadows;
    tellMirror(false);
    uniforms.mirrorFloor.value = -100;
    scene.background = formerBackground;
    isMirroring = false;
  };

  return {
    mesh,
    follow,
    // Calls `listener(true)` before the mirror picture is drawn and `listener(false)` after.
    onMirror(listener) {
      tellMirror = listener;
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
/* The stream                                                           */
/* ------------------------------------------------------------------ */

const STREAM_VERTEX = `
  attribute vec2 flow;
  attribute float fall;
  varying vec3 vPoint;
  varying vec2 vFlow;
  varying float vFall;
  void main() {
    vPoint = position;
    vFlow = flow;
    vFall = fall;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const STREAM_FRAGMENT = `
  varying vec3 vPoint;
  varying vec2 vFlow;
  varying float vFall;
  ${AIR_GLSL}
  ${SKY_GLSL}
  ${GIVEN_BACK_GLSL}
  void main() {
    float away = distance(vPoint, cameraPosition);
    float time = forest.x;
    vec2 run = vec2(vFlow.x, vFlow.y + time * mix(0.55, 2.6, vFall));
    // Ripples that run with the water, finer on top of broader ones.
    float step1 = 0.06;
    vec2 broad = run * vec2(1.5, 0.75);
    vec2 fine = run * vec2(5.5, 2.3) + 9.0;
    float here = noise(broad) + 0.35 * noise(fine);
    float right = noise(broad + vec2(step1 * 1.5, 0.0)) + 0.35 * noise(fine + vec2(step1 * 5.5, 0.0));
    float along = noise(broad + vec2(0.0, step1 * 0.75)) + 0.35 * noise(fine + vec2(0.0, step1 * 2.3));
    float calm = 1.0 - smoothstep(12.0, 50.0, away);
    vec3 face = normalize(vec3((here - right) * 3.2 * calm, 1.0, (here - along) * 3.2 * calm));
    vec3 toEye = normalize(cameraPosition - vPoint);
    float fresnel = 0.03 + 0.97 * pow(clamp(1.0 - dot(face, toEye), 0.0, 1.0), 5.0);
    vec3 given = givenBack(reflect(-toEye, face));
    vec3 body = (vec3(0.014, 0.044, 0.056) + airColour(-toEye) * 0.12) * (0.7 + 0.5 * here);
    vec3 colour = mix(body, given, fresnel);
    // White where it falls, and before and after that.
    float strands = noise(vec2(vFlow.x * 9.0, run.y * 0.9)) * 0.6 + noise(vec2(vFlow.x * 24.0, run.y * 1.7)) * 0.4;
    float white = smoothstep(0.92 - 0.72 * vFall, 1.12 - 0.62 * vFall, strands + 0.25 * vFall);
    colour = mix(colour, (skyLight * 0.62 + shardLight * 0.12) * (0.22 + 0.72 * strands), white * 0.72);
    gl_FragColor = vec4(throughAir(colour, vPoint, cameraPosition), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Makes the upper stream with its two steps: one ribbon that lies flat, falls, and lies
// flat again. Below the lower step the marsh's own water takes over.
export function makeStream(THREE, uniforms, columns) {
  // The middle of the stream at a z.
  function middleAt(pointZ) {
    for (let index = 1; index < STREAM.length; index += 1) {
      if (pointZ >= STREAM[index][1]) {
        const share = (pointZ - STREAM[index][1]) / (STREAM[index - 1][1] - STREAM[index][1]);
        return STREAM[index][0] + (STREAM[index - 1][0] - STREAM[index][0]) * share;
      }
    }
    return STREAM[STREAM.length - 1][0];
  }
  const rows = [];
  for (let pointZ = 90; pointZ > STEPS[1].z; pointZ -= 1.2) {
    rows.push([pointZ, STEPS[1].top, 0]);
  }
  for (let index = 1; index >= 0; index -= 1) {
    const step = STEPS[index];
    // Over a rounded lip, down in two leaps, and out.
    const tall = step.top - step.foot;
    for (const [ahead, share, white] of [[0, 0, 0.1], [-0.3, 0.02, 0.45], [-0.55, 0.16, 0.8], [-0.68, 0.46, 1], [-1.0, 0.56, 0.95], [-1.25, 0.7, 1], [-1.4, 0.98, 1], [-1.9, 1, 0.75], [-2.8, 1, 0.32], [-4, 1, 0.05]]) {
      rows.push([step.z + ahead, step.top - tall * share + 0.012, white]);
    }
    if (index === 1) {
      for (let pointZ = step.z - 5.2; pointZ > STEPS[0].z + 0.4; pointZ -= 1.2) {
        rows.push([pointZ, step.foot, 0]);
      }
    }
  }
  const positions = [];
  const flows = [];
  const falls = [];
  const indices = [];
  let run = 0;
  rows.forEach(([pointZ, height, white], row) => {
    if (row > 0) {
      run += Math.hypot(pointZ - rows[row - 1][0], height - rows[row - 1][1]);
    }
    for (let column = 0; column <= columns; column += 1) {
      const side = (column / columns - 0.5) * 11.4;
      const ragged = (fractalNoise(side * 0.8 + 20, pointZ * 0.25, 681, 2) - 0.5) * 1.5 * Math.min(1, white * 2);
      positions.push(middleAt(pointZ) + side, height + Math.abs(ragged) * 0.05, pointZ + ragged);
      flows.push(side, -run);
      falls.push(Math.max(0, white * (0.72 + 0.6 * (fractalNoise(side * 1.1 + 4, pointZ * 0.5, 683, 2) - 0.3))));
      if (row > 0 && column > 0) {
        const here = row * (columns + 1) + column;
        indices.push(here - columns - 2, here - columns - 1, here - 1, here - 1, here - columns - 1, here);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("flow", new THREE.BufferAttribute(new Float32Array(flows), 2));
  geometry.setAttribute("fall", new THREE.BufferAttribute(new Float32Array(falls), 1));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, uniforms), vertexShader: STREAM_VERTEX, fragmentShader: STREAM_FRAGMENT, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-stream";
  return mesh;
}
