// Explore: the water of the Landing (see the-landing-around.js): the pond, which
// goes on under the bridge and into the low cave, the lagoon far below, the small
// basins, and all the falls.
//
// The pond's sheet is made out of Fishing's own water, so that its ripples and
// the rings of the rain stay; new are its whole outline, the picture of what it
// mirrors and the drowned paving under it.

import { AIR_GLSL } from "./the-landing-around-look.js";
import { CAVE, FOUNTAIN, LAGOON, TOWER, WALL, WALL_FALL, WATER, eastCliffAt, heightAt } from "./the-landing-around-plan.js";
import { TILES } from "./the-landing-around-paint.js";
import { KIND, addCard, addGrid, addTurned, makeFrame, smoothStep } from "./the-landing-around-shapes.js";

// What the pond mirrors is on this layer as well.
export const MIRROR_LAYER = 3;

/* ------------------------------------------------------------------ */
/* Falls and basins                                                     */
/* ------------------------------------------------------------------ */

const WHITE = [255, 255, 255];

// One fall: from `top` to `foot` (the middles, [x, y, z]), `wide` metres across
// on the way `side`, thrown out by `throwOut` metres. `dense` is 0 to 1.
function addFall(heap, top, foot, side, wide, options = {}) {
  const { dense = 1, spread = 1.35, isFading = false, rows = 14 } = options;
  const first = heap.count();
  const tall = top[1] - foot[1];
  for (let row = 0; row <= rows; row += 1) {
    const share = row / rows;
    // It leaves the edge flat and then drops.
    const out = Math.sqrt(share);
    const half = (wide / 2) * (1 + (spread - 1) * share);
    let cover = dense * smoothStep(-0.02, 0.05, share);
    if (isFading) {
      cover *= 1 - smoothStep(0.35, 1, share);
    }
    for (let column = 0; column <= 4; column += 1) {
      const across = column / 4;
      const bow = 0.12 * wide * (1 - Math.pow(across * 2 - 1, 2)) * share;
      const place = [0, 1, 2].map((axis) => {
        let value = top[axis] + (foot[axis] - top[axis]) * out;
        if (axis === 1) {
          value = top[1] - tall * share;
        }
        return value + side[axis] * (across - 0.5) * 2 * half;
      });
      heap.corner(place[0] - side[2] * bow, place[1], place[2] + side[0] * bow, { colour: WHITE, kind: (cover * 255) / 16, moss: share }, across, tall * share, [0, 1, 0]);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const here = first + row * 5 + column;
      heap.face(here, here + 5, here + 1);
      heap.face(here + 1, here + 5, here + 6);
    }
  }
}

// Spray that boils at the foot of a fall.
function addSpray(heap, middle, side, wide, size, random, count) {
  for (let puff = 0; puff < count; puff += 1) {
    const along = (puff / Math.max(1, count - 1) - 0.5) * wide;
    const turn = random() * Math.PI;
    const half = size * (0.6 + 0.6 * random());
    addCard(heap, [middle[0] + side[0] * along + (random() - 0.5) * size * 0.6, middle[1] + half * 0.45, middle[2] + side[2] * along + (random() - 0.5) * size * 0.6], [Math.cos(turn) * half, 0, Math.sin(turn) * half], [0, half * 0.8, 0], [0, 1, 1, 0], { colour: WHITE, kind: 14, sway: 1 }, [0, 1, 0]);
  }
}

// Where the channel runs out over the rim of the island, which lies askew there:
// the middle of its edge, and half of 1.414, the share of the way out of it that
// goes along each axis.
const OUTLET = { x: 21.2, z: -53.8, share: 0.7071 };

// How far beyond that edge a place is.
function beyondOutlet(pointX, pointZ) {
  return (pointX - OUTLET.x) * OUTLET.share - (pointZ - OUTLET.z) * OUTLET.share;
}

// All falls, and the basins some of them fall into. `solid` takes the basins'
// stone rims, `falls` and `still` are heaps of their own.
export function addFalls(builder, falls, still) {
  const { random } = builder;
  const solid = builder.solid("terrace");
  const pale = { colour: [178, 180, 168], kind: KIND.concrete, moss: 0.5 };
  // A round of still water with a stone rim.
  function addBasin(pointX, height, pointZ, radius, hasRim) {
    const first = still.count();
    const look = { colour: WHITE, kind: 0 };
    still.corner(pointX, height, pointZ, look, 0, 0, [0, 1, 0]);
    for (let step = 0; step <= 28; step += 1) {
      const angle = (step / 28) * Math.PI * 2;
      still.corner(pointX + Math.sin(angle) * radius, height, pointZ + Math.cos(angle) * radius, look, 0, 0, [0, 1, 0]);
      if (step > 0) {
        still.face(first, first + step, first + step + 1);
      }
    }
    if (hasRim) {
      addTurned(solid, makeFrame(pointX, height, pointZ), [[radius + 0.9, -1.8], [radius + 0.8, 0.02], [radius + 0.6, 0.22], [radius, 0.2], [radius - 0.15, -0.4]], builder.count(36, 0.75, 0.5), pale, { rough: 0.07 });
    }
  }

  // Over the great wall.
  const wall = makeFrame(WALL.x, 0, WALL.z, WALL.turn);
  const alongWall = wall.way(1, 0, 0);
  const pool = wall.at(WALL_FALL.along, 0, 4.6);
  const poolHeight = heightAt(pool[0], pool[2]) + 0.3;
  addFall(falls, wall.at(WALL_FALL.along, WALL.top - 0.5, -1), [pool[0], poolHeight, pool[2]], alongWall, WALL_FALL.halfWide * 2, { spread: 1.4, rows: 18 });
  addFall(falls, wall.at(WALL_FALL.along + 0.3, WALL.top - 0.5, -0.9), [pool[0] + 0.4, poolHeight, pool[2] + 0.6], alongWall, WALL_FALL.halfWide * 1.6, { spread: 1.3, dense: 0.8, rows: 12 });
  addSpray(falls, [pool[0], poolHeight, pool[2]], alongWall, 4, 1.9, random, 8);
  addBasin(pool[0], poolHeight, pool[2], 4.6, true);

  // The fountain.
  const base = heightAt(FOUNTAIN.x, FOUNTAIN.z);
  addBasin(FOUNTAIN.x, base + 0.46, FOUNTAIN.z, 3.2, false);
  addBasin(FOUNTAIN.x, base + 1.99, FOUNTAIN.z, 1.72, false);
  for (let stream = 0; stream < 5; stream += 1) {
    const angle = 0.5 + stream * 1.257;
    const way = [Math.sin(angle), 0, Math.cos(angle)];
    addFall(falls, [FOUNTAIN.x + way[0] * 1.75, base + 2.03, FOUNTAIN.z + way[2] * 1.75], [FOUNTAIN.x + way[0] * 2.35, base + 0.46, FOUNTAIN.z + way[2] * 2.35], [way[2], 0, -way[0]], 1.1, { rows: 6, spread: 1, dense: 0.8 });
    addSpray(falls, [FOUNTAIN.x + way[0] * 2.35, base + 0.4, FOUNTAIN.z + way[2] * 2.35], [way[2], 0, -way[0]], 0.8, 0.4, random, 2);
  }

  // From under the bridge out into the open air.
  const alongRim = [-OUTLET.share, 0, -OUTLET.share];
  addFall(falls, [OUTLET.x - 0.2, WATER - 0.02, OUTLET.z + 0.2], [OUTLET.x + 5, LAGOON, OUTLET.z - 5], alongRim, 13, { spread: 1.3, rows: 22 });
  addSpray(falls, [OUTLET.x + 5, LAGOON, OUTLET.z - 5], alongRim, 17, 7, random, 7);

  // The thin sheet in the low cave, and a thread down the cliff beside it.
  addFall(falls, [CAVE.x - 0.4, CAVE.tall + 0.4, CAVE.z + 6.4], [CAVE.x - 0.4, WATER, CAVE.z + 5.6], [1, 0, 0], 8, { spread: 1.05, dense: 0.62, rows: 8 });
  addSpray(falls, [CAVE.x - 0.4, WATER, CAVE.z + 5.6], [1, 0, 0], 7, 0.7, random, 7);

  // Down the cliff across the gorge, on over the shelf's edge, and one that comes
  // out of the garden's own cliff below the bridge.
  const cliff = eastCliffAt(8);
  addFall(falls, [cliff + 0.6, 31, 8], [cliff - 7.4, 5, 8], [0, 0, 1], 5.6, { spread: 1.5, rows: 20 });
  addSpray(falls, [cliff - 7.4, 5, 8], [0, 0, 1], 8, 3, random, 8);
  addBasin(cliff - 9.4, 5.3, 8, 5.4, true);
  addFall(falls, [73.4, 5, 2], [68, LAGOON, 2], [0, 0, 1], 5, { spread: 1.8, rows: 20 });
  addSpray(falls, [68, LAGOON, 2], [0, 0, 1], 10, 6, random, 6);
  addFall(falls, [39.6, -7, -9], [44.4, LAGOON, -9], [0, 0, 1], 3.4, { spread: 1.9, rows: 16 });
  addSpray(falls, [44.4, LAGOON, -9], [0, 0, 1], 7, 5, random, 5);

  // Off the Tower, thinning out long before it lands.
  const turn = Math.atan2(-16 - TOWER.x, -45 - TOWER.z);
  const tower = makeFrame(TOWER.x, TOWER.rim, TOWER.z, turn);
  addFall(falls, tower.at(80, 1, 22), tower.at(86, -92, 34), tower.way(1, 0, 0), 9, { spread: 1.9, isFading: true, rows: 18 });

  // The lagoon: rings that grow outward.
  const steps = builder.count(56, 0.75, 0.55);
  const reaches = [0, 60, 110, 170, 250, 360, 590];
  addGrid(still, steps, reaches.length - 1, (across, along) => {
    const angle = -across * Math.PI * 2;
    const reach = reaches[Math.round(along * (reaches.length - 1))];
    return [Math.sin(angle) * reach, LAGOON, -30 + Math.cos(angle) * reach];
  }, { colour: WHITE, kind: 0 });
  return { pool, poolHeight };
}

/* ------------------------------------------------------------------ */
/* The pond                                                             */
/* ------------------------------------------------------------------ */

// The sheet of water: even squares wherever the land lies low enough.
function makeSheet(THREE, cell) {
  const left = -24;
  const far = -66;
  const columns = Math.ceil(54 / cell);
  const rows = Math.ceil(108 / cell);
  const positions = [];
  const indices = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      positions.push(left + column * cell, 0, far + row * cell);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      let lowest = Infinity;
      for (let step = 0; step < 9; step += 1) {
        lowest = Math.min(lowest, heightAt(left + (column + (step % 3) / 2) * cell, far + (row + Math.floor(step / 3) / 2) * cell));
      }
      // Beyond the rim the shader cuts the sheet off.
      const beyond = beyondOutlet(left + (column + 0.5) * cell, far + (row + 0.5) * cell);
      if (lowest > WATER + 0.3 || beyond > cell || (lowest < -8 && beyond < -8)) {
        continue;
      }
      const here = row * (columns + 1) + column;
      indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  return geometry;
}

// Moves the near plane of a camera's picture onto the water, so that nothing
// that lies under it gets into the mirror. `height` is how high the water is.
function cutAtWater(camera, height) {
  const view = camera.matrixWorldInverse.elements;
  const project = camera.projectionMatrix.elements;
  // The plane y = height as the camera sees it; what is above it is kept.
  const planeX = view[4];
  const planeY = view[5];
  const planeZ = view[6];
  const planeW = -(planeX * view[12] + planeY * view[13] + planeZ * view[14]) - height;
  const cornerX = (Math.sign(planeX) + project[8]) / project[0];
  const cornerY = (Math.sign(planeY) + project[9]) / project[5];
  const cornerW = (1 + project[10]) / project[14];
  const scale = 2 / (planeX * cornerX + planeY * cornerY - planeZ + planeW * cornerW);
  project[2] = planeX * scale;
  project[6] = planeY * scale;
  project[10] = planeZ * scale + 1;
  project[14] = planeW * scale;
}

const HEAD_GLSL = [
  "uniform mat4 mirrorMatrix;",
  "uniform sampler2D mirrorMap;",
  "uniform float mirrorShare;",
  "uniform sampler2D cornerNumbers;",
  "uniform sampler2D tileMap;",
  "uniform sampler2D grainMap;",
  "uniform sampler2D shadeMap;",
  "uniform vec3 sunLight;",
  "uniform vec3 skyLight;",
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

// What is seen in the water: the drowned paving, the sand, and the mirror.
const BODY_GLSL = [
  "  if (dot(vWorld.xz - vec2(" + OUTLET.x.toFixed(4) + ", " + OUTLET.z.toFixed(4) + "), vec2(0.7071, -0.7071)) > 0.0) { discard; }",
  "  vec3 wayDown = normalize(vWorld - cameraPosition);",
  "  vec2 bedSpot = vWorld.xz + wayDown.xz / max(0.3, -wayDown.y) * 0.45 + normal.xz * 0.5;",
  "  float sandy = noise(bedSpot * 0.33 + 5.0) * 0.6 + noise(bedSpot * 0.9 + 25.0) * 0.4;",
  "  float gritty = texture2D(grainMap, bedSpot / 2.6).r;",
  "  vec2 paveSpot = fract(bedSpot / 3.1 + 0.13);",
  "  vec2 paveSpan = vec2(" + (TILES.star[2] - TILES.star[0]).toFixed(4) + ", " + (TILES.star[1] - TILES.star[3]).toFixed(4) + ");",
  "  vec3 paving = textureGrad(tileMap, vec2(" + TILES.star[0].toFixed(4) + ", " + TILES.star[3].toFixed(4) + ") + paveSpot * paveSpan, dFdx(bedSpot) / 3.1 * paveSpan, dFdy(bedSpot) / 3.1 * paveSpan).rgb;",
  // Turquoise by the end under the cliff and in the channel, duller ahead.
  "  float clearHere = max(smoothstep(-2.0, 7.0, vWorld.z), smoothstep(14.0, 18.0, vWorld.x) * smoothstep(-16.0, -20.0, vWorld.z));",
  "  vec3 bedTone = mix(vec3(0.020, 0.155, 0.150), vec3(0.085, 0.330, 0.270), smoothstep(0.3, 0.72, sandy)) * (0.45 + 1.1 * gritty);",
  "  bedTone = mix(bedTone, vec3(0.013, 0.105, 0.175), smoothstep(0.5, 0.28, sandy) * 0.8);",
  "  bedTone = mix(bedTone, paving * vec3(0.30, 0.62, 0.62), 0.55 * smoothstep(0.42, 0.60, noise(bedSpot * 0.21 + 60.0)) * (1.0 - clearHere * 0.6));",
  "  vec2 shadePlace = (vWorld.xz - vec2(-98.0, -138.0)) / vec2(236.0, 212.0);",
  "  vec4 shadeHere = texture2D(shadeMap, shadePlace);",
  "  float sunny = smoothstep(-0.3, 0.5, vWorld.y - shadeHere.r) * mix(0.45, 1.0, smoothstep(-1.0, 0.4, vWorld.y - shadeHere.g));",
  "  vec3 bed = bedTone * (1.0 + 0.7 * clearHere) * (sunLight * 0.72 * sunny + skyLight * 0.80);",
  "  body = mix(body, bed, mix(0.62, 0.94, clearHere) * (0.4 + 0.6 * smoothstep(0.0, 0.5, -wayDown.y)));",
  "  if (mirrorShare > 0.0) {",
  "    vec4 mirrored4 = mirrorMatrix * vec4(vWorld, 1.0);",
  "    vec2 mirrorPlace = mirrored4.xy / mirrored4.w * 0.5 + 0.5 + normal.xz * vec2(0.09, 0.20);",
  "    vec4 mirrorSeen = texture2D(mirrorMap, mirrorPlace);",
  "    skyColour = mix(skyColour, mirrorSeen.rgb / max(0.02, mirrorSeen.a), mirrorSeen.a * mirrorShare);",
  "  } else {",
  // Without the mirror the cliff still darkens what the water gives back.
  "    skyColour *= mix(0.30, 1.0, smoothstep(9.0, -4.0, shadeHere.b));",
  "  }",
  "  vec3 colour = mix(body, skyColour, fresnel);",
].join("\n");

// Makes the pond's water. `mirrorSize` is how wide the picture of what it mirrors
// is (0 for none). Returns { mesh, follow(scene), onEye(listener), dropMirror(),
// dispose() }.
export function makePondWater(THREE, { cell, mirrorSize, shared }) {
  const mesh = new THREE.Mesh(makeSheet(THREE, cell), new THREE.MeshBasicMaterial());
  mesh.name = "around-water";
  mesh.frustumCulled = false;
  let source = null;
  let picture = null;
  let isMirroring = false;
  let tellEye = function tellNobody() {};
  const state = { hasMirror: mirrorSize > 0 };
  const mirrorMatrix = new THREE.Matrix4();
  const own = { mirrorMatrix: { value: mirrorMatrix }, mirrorMap: { value: null }, mirrorShare: { value: 0 } };
  for (const name of ["airLook", "cornerNumbers", "tileMap", "grainMap", "shadeMap", "sunLight", "skyLight"]) {
    own[name] = shared[name];
  }

  // Makes the material out of the pond's own, whose shore it leaves out.
  function takeMaterial(material) {
    const old = mesh.material;
    // Takes the shore out of the pond's water.
    function openWater(shader) {
      return shader
        .replace(/float waterShoreDistance\(vec2 point\) \{/, "float waterShoreDistance(vec2 point) {\n  return 40.0;")
        .replace(/float waterNearShore\(vec2 point\) \{/, "float waterNearShore(vec2 point) {\n  return 0.0;");
    }
    const fragment = openWater(material.fragmentShader)
      .replace("void main() {", HEAD_GLSL)
      .replace("  vec3 colour = mix(body, skyColour, fresnel);", BODY_GLSL)
      .replace("float fogAmount = fogOver(distanceToCamera);", "float fogAmount = min(0.93, airAt(vWorld, cameraPosition));");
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
    const isNear = eye.x > -40 && eye.x < 48 && eye.z > -52 && eye.z < 42 && eye.y > WATER && eye.y < 26;
    if (!state.hasMirror || shared.airLook.value.z > 0.8 || !isNear) {
      own.mirrorShare.value = 0;
      return;
    }
    if (picture === null) {
      picture = new THREE.WebGLRenderTarget(mirrorSize, Math.round(mirrorSize * 0.6), { type: THREE.HalfFloatType });
      own.mirrorMap.value = picture.texture;
    }
    own.mirrorShare.value = 0.94 * (1 - shared.airLook.value.z) * (1 - Math.max(0, eye.y - 16) / 10);
    ahead.set(0, 0, -1).transformDirection(camera.matrixWorld);
    upward.set(0, 1, 0).transformDirection(camera.matrixWorld);
    eye.y = 2 * WATER - eye.y;
    mirrorCamera.position.copy(eye);
    mirrorCamera.up.set(upward.x, -upward.y, upward.z);
    mirrorCamera.lookAt(eye.x + ahead.x, eye.y - ahead.y, eye.z + ahead.z);
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorMatrix.multiplyMatrices(mirrorCamera.projectionMatrix, mirrorCamera.matrixWorldInverse);
    cutAtWater(mirrorCamera, WATER - 0.03);
    mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();
    const formerTarget = renderer.getRenderTarget();
    const formerBackground = scene.background;
    const formerAlpha = renderer.getClearAlpha();
    const formerShadows = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(formerColour);
    isMirroring = true;
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(formerTarget);
    renderer.setClearColor(formerColour, formerAlpha);
    renderer.shadowMap.autoUpdate = formerShadows;
    scene.background = formerBackground;
    isMirroring = false;
  };

  // Lets go of the mirror's picture.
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
    dispose() {
      dropPicture();
    },
  };
}
