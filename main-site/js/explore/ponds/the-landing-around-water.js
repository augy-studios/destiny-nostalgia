// Explore: the water of the Landing (see the-landing-around.js): the pond, which
// goes on under the bridge and into the low cave, the lagoon far below, the small
// basins, and all the falls.
//
// The pond's sheet is made out of Fishing's own water, so that its ripples and
// the rings of the rain stay; new are its whole outline, the picture of what it
// mirrors and the drowned paving under it.

import { AIR_GLSL } from "./the-landing-around-look.js";
import { FOUNTAIN, GREAT_FALL, LAGOON, OUTLET, POOLS, TOWER, WALL, WALL_FALL, WATER, heightAt } from "./the-landing-around-plan.js";
import { byFall, edgeFrom } from "./the-landing-around-house.js";
import { TILES } from "./the-landing-around-paint.js";
import { SHADE_BOX } from "./the-landing-around-shade.js";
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

// The great fall of the round pool: it comes down its stream, bends over the lip
// and drops clear of the rock (addFallRock in the-landing-around-house.js).
// `wide` and `aside` say how much of it this sheet is, `ahead` how far it lies
// before the first one.
function addGreatFall(heap, wide, aside, ahead, dense) {
  const { lip, foot } = GREAT_FALL;
  const rows = [[-8, 0.02], [-5, 0.03], [-2.6, 0.05], [-0.9, 0.12], [0.2, 0.06], [1.1, -0.5], [1.9, -1.7], [2.6, -3.6], [3.2, -6], [3.7, -8.8], [4.1, -11.8], [4.45, -14.8], [4.75, -17.4], [4.95, foot - lip]];
  const columns = 8;
  const first = heap.count();
  let gone = 0;
  rows.forEach((row, index) => {
    if (index > 0) {
      gone += Math.hypot(row[0] - rows[index - 1][0], row[1] - rows[index - 1][1]);
    }
    const share = Math.max(0, -row[1] / (lip - foot));
    const cover = dense * smoothStep(0, 2.4, index);
    for (let column = 0; column <= columns; column += 1) {
      const across = column / columns;
      const middle = 1 - Math.pow(across * 2 - 1, 2);
      const side = aside + (across - 0.5) * wide * (1 + 0.16 * share);
      const place = byFall(side, lip + row[1] + 0.04 * ahead, row[0] + (ahead + 0.7 * middle) * Math.min(1, share * 3));
      heap.corner(place[0], place[1], place[2], { colour: WHITE, kind: (cover * 255) / 16, moss: share }, across, gone, [0, 1, 0]);
    }
  });
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const here = first + row * (columns + 1) + column;
      heap.face(here, here + columns + 1, here + 1);
      heap.face(here + 1, here + columns + 1, here + columns + 2);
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

// How far beyond the edge that the channel runs out over a place is.
function beyondOutlet(pointX, pointZ) {
  return (pointX - OUTLET.x) * OUTLET.wayX + (pointZ - OUTLET.z) * OUTLET.wayZ;
}

// All falls, and the basins some of them fall into. `solid` takes the basins'
// stone rims, `falls` and `still` are heaps of their own.
export function addFalls(builder, falls, still) {
  const { random } = builder;
  const solid = builder.solid("terrace");
  const pale = { colour: [178, 180, 168], kind: KIND.concrete, moss: 0.5 };
  // Still water over the bowl of one of the pools in the valleys: an oval that the
  // banks cut to its shape. Each corner knows how deep it is there, so that the
  // water fades into its bank. `milky` is how much chalk is in it, 0 to 1.
  function addPool(pool, colour, milky) {
    const rings = builder.count(10, 0.8, 0.6);
    addGrid(still, builder.count(40, 0.8, 0.6), rings, (across, along) => {
      const angle = across * Math.PI * 2;
      const reach = 1.3 * Math.sqrt(along);
      return [pool.x + Math.sin(angle) * pool.wide * reach, pool.height, pool.z + Math.cos(angle) * pool.deep * reach];
    }, (across, along) => {
      const angle = across * Math.PI * 2;
      const reach = 1.3 * Math.sqrt(along);
      const deep = pool.height - heightAt(pool.x + Math.sin(angle) * pool.wide * reach, pool.z + Math.cos(angle) * pool.deep * reach);
      return { colour, kind: 0, moss: Math.max(0, Math.min(1, deep / 1.2)), glow: 0.3 + 0.7 * milky };
    });
  }
  // A round of still water with a stone rim.
  function addBasin(pointX, height, pointZ, radius, hasRim) {
    const first = still.count();
    const look = { colour: [54, 150, 132], kind: 0 };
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
  const pool = wall.at(WALL_FALL.along, 0, 4.4);
  const poolHeight = heightAt(pool[0], pool[2]) + 0.3;
  addFall(falls, wall.at(WALL_FALL.along, WALL.top - 0.5, -1), wall.at(WALL_FALL.along, poolHeight, 2.6), alongWall, WALL_FALL.halfWide * 2.2, { spread: 1.08, rows: 18 });
  addFall(falls, wall.at(WALL_FALL.along + 0.2, WALL.top - 0.5, -0.8), wall.at(WALL_FALL.along + 0.2, poolHeight, 3), alongWall, WALL_FALL.halfWide * 1.8, { spread: 1.05, dense: 0.8, rows: 12 });
  addSpray(falls, wall.at(WALL_FALL.along, poolHeight, 3), alongWall, 4, 1.7, random, 8);
  addBasin(pool[0], poolHeight, pool[2], 3.3, true);

  // The fountain: the square pool, the bowl, and four broad sheets.
  const base = heightAt(FOUNTAIN.x, FOUNTAIN.z);
  const square = makeFrame(FOUNTAIN.x, base, FOUNTAIN.z, FOUNTAIN.turn);
  const reach = FOUNTAIN.half - 0.3;
  addGrid(still, 1, 1, (across, along) => { return square.at((across - 0.5) * 2 * reach, 0.78, (0.5 - along) * 2 * (reach - 1.46)); }, { colour: [54, 150, 132], kind: 0 });
  for (const side of [-1, 1]) {
    addGrid(still, 1, 1, (across, along) => { return square.at((across - 0.5) * 2 * (reach - 1.46 * along), 0.78, side * (reach - 1.46 + 1.46 * along)); }, { colour: [54, 150, 132], kind: 0 });
  }
  addBasin(FOUNTAIN.x, base + 3.58, FOUNTAIN.z, 1.95, false);
  for (let stream = 0; stream < 4; stream += 1) {
    const angle = FOUNTAIN.turn + 0.4 + stream * 1.571;
    const way = [Math.sin(angle), 0, Math.cos(angle)];
    addFall(falls, [FOUNTAIN.x + way[0] * 2.04, base + 3.66, FOUNTAIN.z + way[2] * 2.04], [FOUNTAIN.x + way[0] * 2.7, base + 0.78, FOUNTAIN.z + way[2] * 2.7], [way[2], 0, -way[0]], 2.1, { rows: 9, spread: 1.05, dense: 0.95 });
    addSpray(falls, [FOUNTAIN.x + way[0] * 2.7, base + 0.74, FOUNTAIN.z + way[2] * 2.7], [way[2], 0, -way[0]], 1.8, 0.5, random, 4);
  }

  // From under the bridge over a mossy lip and out into the open air.
  const alongRim = [-OUTLET.wayZ, 0, OUTLET.wayX];
  addFall(falls, [OUTLET.x - OUTLET.wayX * 0.2, WATER - 0.02, OUTLET.z - OUTLET.wayZ * 0.2], [OUTLET.x + OUTLET.wayX * 6, LAGOON, OUTLET.z + OUTLET.wayZ * 6], alongRim, 8.6, { spread: 1.5, rows: 22 });
  addSpray(falls, [OUTLET.x + OUTLET.wayX * 6, LAGOON, OUTLET.z + OUTLET.wayZ * 6], alongRim, 13, 7, random, 7);

  // The great fall of the round pool, in two sheets, and a thin one far behind the
  // copper woman, on the rim beside the wall.
  const deep = POOLS.fall;
  const out = [GREAT_FALL.wayX, 0, GREAT_FALL.wayZ];
  const alongPool = [-out[2], 0, out[0]];
  addGreatFall(falls, GREAT_FALL.wide, 0, 0, 1);
  addGreatFall(falls, GREAT_FALL.wide * 0.62, 0.7, 0.55, 0.85);
  addSpray(falls, byFall(0, deep.height, 5.6), alongPool, GREAT_FALL.wide * 1.25, 2.6, random, 10);
  addSpray(falls, byFall(0, deep.height + 0.4, 7.2), alongPool, GREAT_FALL.wide * 1.1, 4.2, random, 6);
  addPool(deep, [40, 82, 88], 0.12);
  addPool(POOLS.creek, [50, 92, 92], 0);
  addPool(POOLS.cave, [104, 156, 154], 1);
  addPool(POOLS.meadow, [66, 106, 98], 0);
  addPool(POOLS.hollow, [76, 92, 98], 0);

  // A small one at the back of the pool cave.
  const grotto = edgeFrom(POOLS.cave.x - 2, POOLS.cave.z + 2, -0.94, 0.34, 7, true);
  addFall(falls, [grotto[0] + 2.4, 11.6, grotto[1] - 0.8], [grotto[0] + 4, POOLS.cave.height, grotto[1] - 1.4], [0.34, 0, 0.94], 3.6, { spread: 1.2, rows: 14 });
  addSpray(falls, [grotto[0] + 4, POOLS.cave.height, grotto[1] - 1.4], [0.34, 0, 0.94], 3, 1.1, random, 5);

  // Thin tall ones in the gorge.
  for (const [fromX, height, fromZ, wayX, wayZ, wide] of [[4.4, 0.6, 101, 0.96, 0.2, 2.2], [3.4, 6, 112, 0.98, -0.1, 1.5], [38.6, -3, 88, 0.1, 0.98, 1.8], [54, 14, 113, -0.96, -0.2, 2]]) {
    const side = [-wayZ, 0, wayX];
    addFall(falls, [fromX, height, fromZ], [fromX + wayX * 4.6, LAGOON, fromZ + wayZ * 4.6], side, wide, { spread: 2.2, rows: 18 });
    addSpray(falls, [fromX + wayX * 4.6, LAGOON, fromZ + wayZ * 4.6], side, 6, 4.6, random, 4);
  }

  // Off the Tower, thinning out long before it lands.
  const turn = Math.atan2(-16 - TOWER.x, -45 - TOWER.z);
  const tower = makeFrame(TOWER.x, TOWER.rim, TOWER.z, turn);
  addFall(falls, tower.at(-104, -14, 26), tower.at(-110, -106, 40), tower.way(1, 0, 0), 11, { spread: 1.9, isFading: true, rows: 18 });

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
  const far = -56;
  const columns = Math.ceil(70 / cell);
  const rows = Math.ceil(82 / cell);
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
  "  if (dot(vWorld.xz - vec2(" + OUTLET.x.toFixed(4) + ", " + OUTLET.z.toFixed(4) + "), vec2(" + OUTLET.wayX.toFixed(4) + ", " + OUTLET.wayZ.toFixed(4) + ")) > 0.0) { discard; }",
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
  "  bedTone = mix(bedTone, vec3(0.012, 0.118, 0.130), smoothstep(0.5, 0.28, sandy) * 0.8);",
  "  bedTone = mix(bedTone, paving * vec3(0.30, 0.62, 0.62), 0.55 * smoothstep(0.42, 0.60, noise(bedSpot * 0.21 + 60.0)) * (1.0 - clearHere * 0.6));",
  "  vec2 shadePlace = (vWorld.xz - vec2(" + SHADE_BOX.left.toFixed(1) + ", " + SHADE_BOX.far.toFixed(1) + ")) / vec2(" + SHADE_BOX.wide.toFixed(1) + ", " + SHADE_BOX.deep.toFixed(1) + ");",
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
  "  vec3 colour = mix(body * vec3(1.05, 1.04, 0.84), skyColour * vec3(0.98, 1.0, 0.92), fresnel);",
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
