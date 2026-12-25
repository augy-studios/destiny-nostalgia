// Explore: the sky and the still water of the Bay of Drowned Wishes (see
// drowned-wishes-around.js).
//
// The pond's sky is painted for one who looks ahead; here it goes all the way
// round, with the sun in its glass ring over the cliff. The pond's water goes on
// into the mist, and gives back the boulders and their trees.

import { DOOR, LAIR, SUN_WAY, WATER } from "./drowned-wishes-around-plan.js";
import { AIR_GLSL } from "./drowned-wishes-around-look.js";

// What is mirrored in the pool is on this layer as well.
export const MIRROR_LAYER = 3;

/* ------------------------------------------------------------------ */
/* The sky                                                              */
/* ------------------------------------------------------------------ */

// Where on the pond's painted sky a direction lies. Ahead nothing changes; to
// the sides the painting is drawn out, and behind it runs back again.
const ROUND_VIEW = [
  "vec2 roundView(vec3 direction) {",
  "  float level = length(direction.xz);",
  "  float turn = atan(direction.x, -direction.z);",
  "  float side = abs(turn);",
  "  float across = tan(min(side, 0.62)) + max(0.0, side - 0.62) * 0.92;",
  // Past the sun, or past the left edge, it turns back.
  "  float most = 1.42;",
  "  if (across > most) { across = most - (across - most) * 0.8795; }",
  "  float climb = direction.y / max(level, 0.05);",
  "  if (climb > 0.3) { climb = 0.3 + 0.42 * (atan(climb) - 0.29146); }",
  "  return vec2(sign(turn) * across, climb);",
  "}",
  "",
].join("\n");

const SUN_RING = [
  "  if (up > 0.02 && overcast < 0.95) {",
  "    vec3 sunWay = vec3(" + SUN_WAY.map((value) => { return value.toFixed(4); }).join(", ") + ");",
  "    float clear = 1.0 - overcast;",
  "    float near = acos(clamp(dot(direction, sunWay), -1.0, 1.0));",
  // The sun behind thin cloud, and the thin glass rings round it.
  "    colour += vec3(1.9, 1.45, 1.42) * clear * (exp(-near * near * 95.0) * 1.7 + exp(-near * 5.2) * 0.34);",
  "    colour += vec3(0.115, 0.078, 0.092) * clear * exp(-near * near * 1.5) * (0.6 + 0.8 * noise(roundView(direction) * vec2(3.0, 9.0) + 5.0));",
  "    vec3 ringAcross = normalize(cross(sunWay, vec3(0.0, 1.0, 0.0)));",
  "    vec3 ringUp = cross(ringAcross, sunWay);",
  "    vec2 onRing = vec2(dot(direction, ringAcross) * 1.22, dot(direction, ringUp));",
  "    float ringWide = max(0.0006, fwidth(length(onRing)));",
  "    float ringHere = 0.0;",
  "    ringHere += 0.8 * smoothstep(0.0035 + ringWide, 0.0012, abs(length(onRing - vec2(0.016, 0.0)) - 0.158));",
  "    ringHere += 0.5 * smoothstep(0.0026 + ringWide, 0.0008, abs(length(onRing) - 0.137));",
  "    ringHere += 0.5 * smoothstep(0.0022 + ringWide, 0.0006, abs(length(onRing + vec2(0.012, 0.006)) - 0.171));",
  "    colour += vec3(1.0, 0.86, 1.1) * ringHere * clear * (0.25 + 0.75 * noise(onRing * 14.0 + 3.0)) * 0.75;",
  "  }",
  "  // Lightning:",
].join("\n");

// Turns the pond's sky into one that goes all the way round.
export function openSky(pond) {
  const material = pond.sky.mesh.material;
  material.fragmentShader = material.fragmentShader
    .replace("vec3 baySky(vec3 direction) {", ROUND_VIEW + "vec3 baySky(vec3 direction) {")
    .split("vec2 view = direction.xy / max(-direction.z, 0.2);").join("vec2 view = roundView(direction);")
    .replace("  // Lightning:", SUN_RING);
  material.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* The water                                                            */
/* ------------------------------------------------------------------ */

// The sheet of water: squares, closer near the pool, none where land covers it.
function makeSheet(THREE, heightAt, cell) {
  const lines = { x: [], z: [] };
  for (const [axis, from, to, near, far] of [["x", -400, 100, -60, 100], ["z", -400, 130, -150, 40]]) {
    let place = from;
    while (place < to) {
      lines[axis].push(place);
      let step = cell;
      if (place < near) {
        step = Math.min(40, Math.max(cell, (near - place) * 0.24));
      } else if (place > far) {
        step = Math.min(24, Math.max(cell, (place - far) * 0.4));
      }
      place += step;
    }
    lines[axis].push(to);
  }
  const positions = [];
  const indices = [];
  for (const pointZ of lines.z) {
    for (const pointX of lines.x) {
      positions.push(pointX, 0, pointZ);
    }
  }
  const across = lines.x.length;
  for (let row = 0; row < lines.z.length - 1; row += 1) {
    for (let column = 0; column < across - 1; column += 1) {
      let lowest = Infinity;
      for (let step = 0; step < 16; step += 1) {
        const shareX = (step % 4) / 3;
        const shareZ = Math.floor(step / 4) / 3;
        lowest = Math.min(lowest, heightAt(lines.x[column] + (lines.x[column + 1] - lines.x[column]) * shareX, lines.z[row] + (lines.z[row + 1] - lines.z[row]) * shareZ));
      }
      if (lowest > WATER + 0.36) {
        continue;
      }
      const here = row * across + column;
      indices.push(here, here + across, here + 1, here + 1, here + across, here + across + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Makes the water. `mirrorSize` is how wide the picture of what it mirrors is
// (0 for none). Returns { mesh, follow(scene), onEye(listener),
// dropMirror(), dispose() }.
export function makeBayWater(THREE, { heightAt, cell, mirrorSize, shared }) {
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
    airTime: shared.airTime, cornerNumbers: shared.cornerNumbers,
    mirrorMatrix: { value: mirrorMatrix }, mirrorMap: { value: null }, mirrorShare: { value: 0 },
  };

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    // Takes the shore out of the pond's water and puts the mirror and mist in.
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const head = [
      "uniform mat4 mirrorMatrix;",
      "uniform sampler2D mirrorMap;",
      "uniform float mirrorShare;",
      "uniform sampler2D cornerNumbers;",
      "float noise(vec2 point) {",
      "  vec2 cell = floor(point);",
      "  vec2 blend = point - cell;",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  vec4 corners = texelFetch(cornerNumbers, ivec2(cell) & 255, 0);",
      "  vec2 sides = mix(corners.xz, corners.yw, blend.x);",
      "  return mix(sides.x, sides.y, blend.y);",
      "}",
      AIR_GLSL,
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
        // The pool is ankle deep and lies on brown mud.
        "  vec3 colour = mix(body * vec3(1.12, 0.92, 0.94), skyColour, fresnel);",
      ].join("\n"))
      .replace("float fogAmount = fogOver(distanceToCamera);", [
        "float fogAmount = airAt(vWorld, cameraPosition, uFogDensity);",
        // The sheet has edges, which only show from high up: mist lies over them.
        "  fogAmount = max(fogAmount, max(smoothstep(170.0, 300.0, length(vWorld.xz - vec2(-20.0, -40.0))), smoothstep(94.0, 124.0, vWorld.z)));",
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

  // Draws what the pool mirrors, seen from as far below the water as the eye is
  // above it, just before the water itself is drawn.
  mesh.onBeforeRender = function drawMirror(renderer, scene, camera) {
    if (isMirroring) {
      return;
    }
    eye.setFromMatrixPosition(camera.matrixWorld);
    tellEye(eye, scene);
    const isInside = eye.x > DOOR.x && eye.y < LAIR.top;
    if (!state.hasMirror || shared.bayWind.value.b > 0.8 || eye.y < WATER || eye.y > 34 || isInside) {
      own.mirrorShare.value = 0;
      return;
    }
    if (picture === null) {
      picture = new THREE.WebGLRenderTarget(mirrorSize, Math.round(mirrorSize * 0.6), { type: THREE.HalfFloatType });
      own.mirrorMap.value = picture.texture;
    }
    own.mirrorShare.value = 0.92 * (1 - shared.bayWind.value.b) * (1 - Math.max(0, eye.y - 22) / 12);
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
