// Fishing: the ground of a realistic pond, and the stone materials.
//
// One smooth heightfield replaces the old flat slab with an oval hole: a
// lake basin whose shore sits where the old hole was, a gentle wet bank in
// front of the camera (held level where the rod and the landed fish are),
// and rolling hills behind the far shore. Its material paints grass, bare
// earth, mud, a dark glossy wet band at the water's edge and rock on steep
// slopes, from canvas textures (textures.js) sampled in world space, so
// there are no seams and no stretched UVs. The same heights give a small
// "depth map" texture the water and the rain can read (see makeTerrain).
//
// Also here: smooth noise-pushed rock shapes and the world-mapped stone
// material used for rocks, Vex slabs, cliffs and bark (moss on top, a wet
// band at the waterline).

import { BEACH_LENGTH, SHELF_DROP, SHELF_LENGTH, beachHeight, lakeOutline, shoreInward } from "./scene-shore.js";

export const WATER_LEVEL = -0.2;

// The bank where the camera, the rod and the landed fish are is kept level
// (y 0) this far to each side, from the top of the beach back.
const BANK_HALF_WIDTH = 7;
// Ground this far under the water level (metres) is pond bed (see makeTerrain).
const BED_DEPTH = 0.3;
// How far (metres) the bank is sunk under a deck that floats.
const FLOATING_DECK_ROOM = 0.22;

// The depth map covers this box (metres) at DEPTH_MAP_SIZE pixels a side;
// a pixel's red channel is the water depth there, 0 to DEPTH_MAP_METRES.
const DEPTH_MAP_SIZE = 256;
const DEPTH_MAP_BOX = { minimumX: -60, maximumX: 60, nearZ: 4, farZ: -52 };
const DEPTH_MAP_METRES = 3;

/* ------------------------------------------------------------------ */
/* Heights                                                              */
/* ------------------------------------------------------------------ */

// A repeatable pseudo-random number from 0 to 1 for a lattice point.
function latticeValue(column, row, seed) {
  let hash = Math.imul(column, 374761393) + Math.imul(row, 668265263) + Math.imul(seed, 1442695041);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  hash = hash ^ (hash >>> 16);
  return (hash >>> 0) / 4294967295;
}

// Smooth value noise (0 to 1) at a point measured in lattice cells.
function valueNoise(pointX, pointZ, seed) {
  const cellX = Math.floor(pointX);
  const cellZ = Math.floor(pointZ);
  let blendX = pointX - cellX;
  let blendZ = pointZ - cellZ;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendZ = blendZ * blendZ * (3 - 2 * blendZ);
  const near = latticeValue(cellX, cellZ, seed) + (latticeValue(cellX + 1, cellZ, seed) - latticeValue(cellX, cellZ, seed)) * blendX;
  const far = latticeValue(cellX, cellZ + 1, seed) + (latticeValue(cellX + 1, cellZ + 1, seed) - latticeValue(cellX, cellZ + 1, seed)) * blendX;
  return near + (far - near) * blendZ;
}

// Fractal value noise, about 0 to 1, with `octaves` layers.
export function fractalNoise(pointX, pointZ, seed, octaves) {
  let total = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total = total + valueNoise(pointX * frequency, pointZ * frequency, seed + octave * 31) * amplitude;
    weight = weight + amplitude;
    amplitude = amplitude * 0.5;
    frequency = frequency * 2.03;
  }
  return total / weight;
}

// 0 below `edgeLow`, 1 above `edgeHigh`, a smooth S between.
export function smoothStep(edgeLow, edgeHigh, value) {
  let blend = (value - edgeLow) / (edgeHigh - edgeLow);
  if (blend < 0) {
    blend = 0;
  }
  if (blend > 1) {
    blend = 1;
  }
  return blend * blend * (3 - 2 * blend);
}

// Builds the height function for a pond's settings. Returns
// { heightAt(x, z), groundAt(x, z), shoreDistance(x, z) }: the height in
// metres of what you stand on, that of the ground itself (lower than the
// planks of a deck that floats, `deck.isAfloat`), and roughly how far
// (metres) a point is from the water's edge, positive on land and negative in
// the water.
export function makeHeightField(settings) {
  const seed = settings.seed;

  const outline = lakeOutline(settings);

  // How far (metres) a point is from the water's edge, positive on land:
  // the shore the water and the rain use too (scene-shore.js), the other
  // way round.
  function shoreDistance(pointX, pointZ) {
    return -shoreInward(pointX, pointZ, outline);
  }

  // The height of what you stand on at a point.
  function heightAt(pointX, pointZ) {
    // On a deck over the water it is the deck's own height.
    if (settings.deck !== undefined && pointZ > settings.deck.farZ && Math.abs(pointX) < settings.deck.halfWidth) {
      return 0;
    }
    return bareHeightAt(pointX, pointZ);
  }

  // The height of the ground mesh at a point.
  function groundAt(pointX, pointZ) {
    if (settings.deck === undefined || settings.deck.isAfloat !== true) {
      return heightAt(pointX, pointZ);
    }
    // Sunk out of the way of the planks, except where the deck's ends meet the bank.
    let sunk = 0;
    if (pointZ > settings.deck.farZ) {
      sunk = 1 - smoothStep(settings.deck.halfWidth - 0.7, settings.deck.halfWidth - 0.1, Math.abs(pointX));
    }
    return bareHeightAt(pointX, pointZ) - FLOATING_DECK_ROOM * sunk;
  }

  // The land and the pond's bed at a point, with no deck on them.
  function bareHeightAt(pointX, pointZ) {
    const distance = shoreDistance(pointX, pointZ);
    let height = WATER_LEVEL + beachHeight(-distance);
    if (distance < 0) {
      return height - (settings.pondDepth - SHELF_DROP) * smoothStep(SHELF_LENGTH, 9, -distance);
    }
    const hills = settings.hillHeight * fractalNoise(pointX * 0.018 + 40, pointZ * 0.018 + 40, seed, 4) * smoothStep(3, 30, distance);
    const bumps = settings.bumpHeight * (fractalNoise(pointX * 0.35, pointZ * 0.35, seed + 7, 3) - 0.5) * smoothStep(1.2, 2.8, distance);
    height = height + hills + bumps;
    // Hold the bank level where the camera stands and the fish lands.
    let lock = (1 - smoothStep(BANK_HALF_WIDTH, BANK_HALF_WIDTH + 2.5, Math.abs(pointX))) * smoothStep(BEACH_LENGTH - 0.3, BEACH_LENGTH, distance);
    if (settings.hasHillyFarShore === true) {
      // Only on this side of the lake: the far shore straight ahead rises
      // like the rest of it, instead of lying in a trench.
      lock = lock * smoothStep(-30, -20, pointZ);
    }
    return height * (1 - lock);
  }

  return { heightAt, groundAt, shoreDistance };
}

/* ------------------------------------------------------------------ */
/* Ground mesh                                                          */
/* ------------------------------------------------------------------ */

// Grid sizes (columns across, rows into the distance) per quality.
function gridFor(quality) {
  if (quality === "high") {
    return { columns: 220, rows: 220 };
  }
  if (quality === "medium") {
    return { columns: 130, rows: 140 };
  }
  return { columns: 110, rows: 110 };
}

// Where grid column `step` of `count` sits across (metres): tight in the
// middle, where the camera looks closely, and wider toward the edges.
function gridX(step, count) {
  const across = (step / count) * 2 - 1;
  return 130 * across * (0.35 + 0.65 * across * across);
}

// The rows nearest the camera, over the bank and the beach, are evenly and
// tightly spaced so the water's edge runs smoothly: this share of them,
// over this many metres.
const NEAR_ROW_SHARE = 0.45;
const NEAR_ROW_METRES = 9;

// Where grid row `step` of `count` sits (metres): tight as far as the
// beach, then wider and wider into the distance.
function gridZ(step, count) {
  const along = step / count;
  if (along <= NEAR_ROW_SHARE) {
    return 3 - (along / NEAR_ROW_SHARE) * NEAR_ROW_METRES;
  }
  const beyond = (along - NEAR_ROW_SHARE) / (1 - NEAR_ROW_SHARE);
  return 3 - NEAR_ROW_METRES - 11 * beyond - 183 * beyond * beyond;
}

// The ground shader's additions (inside MeshStandardMaterial). Splats
// grass, earth, mud, wet mud and rock by height above water, slope and a
// broad noise, with fine detail laid over the ground close to the camera.
const GROUND_VERTEX_HEAD = "varying vec3 groundWorld;\nvarying vec3 groundNormal;\n";
const GROUND_VERTEX_BODY = [
  "groundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
  "groundNormal = normalize(mat3(modelMatrix) * objectNormal);",
].join("\n");
const GROUND_FRAGMENT_HEAD = [
  "varying vec3 groundWorld;",
  "varying vec3 groundNormal;",
  "uniform sampler2D grassMap;",
  "uniform sampler2D dirtMap;",
  "uniform sampler2D mudMap;",
  "uniform sampler2D rockMap;",
  "uniform sampler2D macroMap;",
  "uniform float waterLevel;",
  "uniform float wetness;",
  "uniform float dirtAmount;",
  "uniform float grassTint;",
  "uniform vec2 detailMean;",
].join("\n");
// The splat. One sample of the packed variation map (macroMap: red broad
// patches, green medium, blue fine mottling) decides the mix and breaks up
// the tiling, so each ground texture is read once per pixel at one scale,
// and again only for the fine detail close to the camera.
const GROUND_FRAGMENT_SPLAT = [
  "vec2 groundPoint = groundWorld.xz * 0.4;",
  "float heightAboveWater = groundWorld.y - waterLevel;",
  "float slope = 1.0 - normalize(groundNormal).y;",
  "vec3 macro = texture2D(macroMap, groundWorld.xz * 0.019).rgb;",
  "float mottle = 0.84 + 0.32 * macro.b;",
  "float dirtWeight = smoothstep(0.88 - dirtAmount, 1.04 - dirtAmount, macro.r * 0.75 + macro.g * 0.25);",
  "// The bank you stand on stays mostly grass, whatever the patches do.",
  "dirtWeight *= 1.0 - 0.8 * (1.0 - smoothstep(4.0, 7.0, abs(groundWorld.x))) * smoothstep(-4.0, -2.5, groundWorld.z);",
  "float shoreWeight = 1.0 - smoothstep(0.03, 0.1 + macro.g * 0.12, heightAboveWater);",
  "float wetWeight = 1.0 - smoothstep(0.015, 0.11, heightAboveWater);",
  "float rockWeight = smoothstep(0.17, 0.3, slope + macro.r * 0.08);",
  "vec3 dirtColour = texture2D(dirtMap, groundPoint).rgb;",
  "#ifdef CHEAP_GROUND",
  "  // Medium and low: three reads; mud and rock are the dirt, darkened and greyed.",
  "  vec3 mudColour = dirtColour * vec3(0.62, 0.6, 0.58);",
  "  vec3 rockColour = mix(dirtColour, vec3(dot(dirtColour, vec3(0.33))), 0.7) * 1.25;",
  "#else",
  "  vec3 mudColour = texture2D(mudMap, groundPoint).rgb;",
  "  vec3 rockColour = texture2D(rockMap, groundPoint * 0.5).rgb;",
  "#endif",
  "vec3 landColour = mix(texture2D(grassMap, groundPoint).rgb * grassTint, dirtColour, dirtWeight);",
  "landColour = mix(landColour, mudColour, shoreWeight);",
  "landColour = mix(landColour, rockColour, rockWeight * (1.0 - wetWeight));",
  "landColour = mix(landColour, mudColour * vec3(0.5, 0.52, 0.55), wetWeight);",
  "// Close up, blades and grit far finer than the ground textures: the same",
  "// textures again at a tighter, turned scale, as light and dark only",
  "// (measured against each texture's own average brightness).",
  "float closeness = 1.0 - smoothstep(4.0, 14.0, length(cameraPosition - groundWorld));",
  "if (closeness > 0.0) {",
  "  vec2 finePoint = vec2(groundPoint.x * 2.9 - groundPoint.y * 1.7, groundPoint.x * 1.7 + groundPoint.y * 2.9);",
  "#ifdef CHEAP_GROUND",
  "  vec3 fine = texture2D(grassMap, finePoint).rgb / detailMean.x;",
  "#else",
  "  vec3 fine = mix(texture2D(dirtMap, finePoint).rgb / detailMean.y, texture2D(grassMap, finePoint).rgb / detailMean.x, (1.0 - dirtWeight) * (1.0 - shoreWeight));",
  "#endif",
  "  float detail = dot(fine, vec3(0.3333));",
  "  landColour *= mix(1.0, clamp(detail, 0.4, 1.9), closeness * 0.8);",
  "}",
  "landColour *= mottle * (1.0 - 0.25 * wetness);",
  "diffuseColor.rgb *= landColour;",
].join("\n");
// The pond bed's colour: the dark wet mud of the shore, mottled.
const GROUND_BED_SPLAT = [
  "vec3 macro = texture2D(macroMap, groundWorld.xz * 0.019).rgb;",
  "vec3 bedColour = texture2D(mudMap, groundWorld.xz * 0.4).rgb * vec3(0.5, 0.52, 0.55);",
  "diffuseColor.rgb *= bedColour * (0.74 + 0.52 * macro.b);",
].join("\n");
const GROUND_ROUGHNESS = [
  "float roughnessFactor = roughness;",
  "roughnessFactor = mix(roughnessFactor, 0.28, wetWeight);",
  "roughnessFactor = mix(roughnessFactor, 0.72, shoreWeight * (1.0 - wetWeight));",
  "roughnessFactor = max(0.45, roughnessFactor - 0.25 * wetness);",
].join("\n");

// The average brightness (linear, the mean of red, green and blue) of a
// painted texture, for the ground's close-up detail.
function averageBrightness(texture) {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  context.drawImage(texture.image, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  let total = 0;
  for (let index = 0; index < pixels.length; index += 1) {
    if (index % 4 !== 3) {
      total = total + Math.pow(pixels[index] / 255, 2.2);
    }
  }
  return Math.max(total / (size * size * 3), 0.003);
}

// Builds the ground for a pond. `textures` is the kit's ground set
// ({ grass, dirt, mud, rock }). Returns { mesh, uniforms, heightAt,
// shoreDistance, darkenAround(x, z, radius), finish(), depthMap }:
// darkenAround fakes the soft contact shadow under a tree or rock (call it
// while placing them), finish() uploads those changes, and depthMap is
// { texture, box, metres } for the water and rain (red = depth).
export function makeTerrain(THREE, settings, quality, textures) {
  const field = makeHeightField(settings);
  const grid = gridFor(quality);
  if (settings.groundDetail !== undefined) {
    // Less where little of the ground can be seen.
    grid.columns = Math.round(grid.columns * settings.groundDetail);
    grid.rows = Math.round(grid.rows * settings.groundDetail);
  }
  const columnCount = grid.columns + 1;
  const rowCount = grid.rows + 1;
  const xs = new Float32Array(columnCount);
  const zs = new Float32Array(rowCount);
  for (let column = 0; column < columnCount; column += 1) {
    xs[column] = gridX(column, grid.columns);
  }
  for (let row = 0; row < rowCount; row += 1) {
    zs[row] = gridZ(row, grid.rows);
  }
  const positions = new Float32Array(columnCount * rowCount * 3);
  const colours = new Float32Array(columnCount * rowCount * 3);
  colours.fill(1);
  for (let row = 0; row < rowCount; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      const index = row * columnCount + column;
      positions[index * 3] = xs[column];
      positions[index * 3 + 1] = field.groundAt(xs[column], zs[row]);
      positions[index * 3 + 2] = zs[row];
    }
  }
  const indices = new Uint32Array(grid.columns * grid.rows * 6);
  let cursor = 0;
  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      const topLeft = row * columnCount + column;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + columnCount;
      const bottomRight = bottomLeft + 1;
      // Wound so the faces look up (rows run away from the camera, -z).
      indices[cursor] = topLeft;
      indices[cursor + 1] = topRight;
      indices[cursor + 2] = bottomLeft;
      indices[cursor + 3] = topRight;
      indices[cursor + 4] = bottomRight;
      indices[cursor + 5] = bottomLeft;
      cursor = cursor + 6;
    }
  }
  // Put the triangles well under the water (the pond bed) after the rest,
  // as a second group with a cheaper material: the water covers them, so
  // they need no grass, dirt or rock.
  const sorted = new Uint32Array(indices.length);
  let landCursor = 0;
  let bedCursor = indices.length;
  for (let triangle = 0; triangle < indices.length; triangle += 3) {
    let isBed = true;
    for (let corner = 0; corner < 3; corner += 1) {
      if (positions[indices[triangle + corner] * 3 + 1] > WATER_LEVEL - BED_DEPTH) {
        isBed = false;
      }
    }
    if (isBed) {
      bedCursor = bedCursor - 3;
      sorted.set(indices.subarray(triangle, triangle + 3), bedCursor);
    } else {
      sorted.set(indices.subarray(triangle, triangle + 3), landCursor);
      landCursor = landCursor + 3;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colourAttribute = new THREE.BufferAttribute(colours, 3);
  geometry.setAttribute("color", colourAttribute);
  geometry.setIndex(new THREE.BufferAttribute(sorted, 1));
  geometry.addGroup(0, landCursor, 0);
  geometry.addGroup(landCursor, sorted.length - landCursor, 1);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const uniforms = {
    grassMap: { value: textures.grass },
    dirtMap: { value: textures.dirt },
    mudMap: { value: textures.mud },
    rockMap: { value: textures.rock },
    macroMap: { value: textures.macro },
    waterLevel: { value: WATER_LEVEL },
    wetness: { value: 0 },
    dirtAmount: { value: settings.dirtAmount },
    grassTint: { value: 1 },
    detailMean: { value: new THREE.Vector2(averageBrightness(textures.grass), averageBrightness(textures.dirt)) },
  };
  // Below high quality, the cheaper Lambert lighting (no wet shine) and
  // fewer texture reads (CHEAP_GROUND).
  let material = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.94, metalness: 0 });
  let materialKind = "standard";
  if (quality !== "high") {
    material = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
    material.defines = { CHEAP_GROUND: 1 };
    materialKind = "lambert";
  }
  material.onBeforeCompile = function addSplat(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = GROUND_VERTEX_HEAD + shader.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n" + GROUND_VERTEX_BODY);
    shader.fragmentShader = GROUND_FRAGMENT_HEAD + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", GROUND_FRAGMENT_SPLAT)
      .replace("#include <roughnessmap_fragment>", GROUND_ROUGHNESS);
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-ground-" + materialKind;
  };
  // The pond bed: Lambert lighting and only the mud and variation maps.
  const bedMaterial = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true });
  bedMaterial.onBeforeCompile = function addBed(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = GROUND_VERTEX_HEAD + shader.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n" + GROUND_VERTEX_BODY);
    shader.fragmentShader = GROUND_FRAGMENT_HEAD + "\n" + shader.fragmentShader.replace("#include <map_fragment>", GROUND_BED_SPLAT);
  };
  bedMaterial.customProgramCacheKey = function cacheKey() {
    return "fishing-ground-bed";
  };
  const mesh = new THREE.Mesh(geometry, [material, bedMaterial]);
  mesh.receiveShadow = true;
  mesh.name = "ground";

  // The first grid index at or past `value` in a sorted list (rising or
  // falling, by `isRising`).
  function findIndex(list, value, isRising) {
    let low = 0;
    let high = list.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      let isBefore = list[middle] > value;
      if (isRising) {
        isBefore = list[middle] < value;
      }
      if (isBefore) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  }

  // Darkens the ground's vertex colours round (x, z), as the soft shadow
  // under a tree or rock: 1 - strength * e^(-distance² / radius²).
  function darkenAround(pointX, pointZ, radius, strength) {
    const reach = radius * 2;
    const firstColumn = Math.max(0, findIndex(xs, pointX - reach, true) - 1);
    const lastColumn = Math.min(columnCount - 1, findIndex(xs, pointX + reach, true) + 1);
    const firstRow = Math.max(0, findIndex(zs, pointZ + reach, false) - 1);
    const lastRow = Math.min(rowCount - 1, findIndex(zs, pointZ - reach, false) + 1);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const offsetX = xs[column] - pointX;
        const offsetZ = zs[row] - pointZ;
        const shade = 1 - strength * Math.exp(-(offsetX * offsetX + offsetZ * offsetZ) / (radius * radius));
        const index = (row * columnCount + column) * 3;
        colours[index] = colours[index] * shade;
        colours[index + 1] = colours[index + 1] * shade;
        colours[index + 2] = colours[index + 2] * shade;
      }
    }
  }

  // The depth map: water depth in the red channel over DEPTH_MAP_BOX.
  const depthCanvas = document.createElement("canvas");
  depthCanvas.width = DEPTH_MAP_SIZE;
  depthCanvas.height = DEPTH_MAP_SIZE;
  const depthContext = depthCanvas.getContext("2d");
  const depthImage = depthContext.createImageData(DEPTH_MAP_SIZE, DEPTH_MAP_SIZE);
  for (let row = 0; row < DEPTH_MAP_SIZE; row += 1) {
    const pointZ = DEPTH_MAP_BOX.nearZ + ((row + 0.5) / DEPTH_MAP_SIZE) * (DEPTH_MAP_BOX.farZ - DEPTH_MAP_BOX.nearZ);
    for (let column = 0; column < DEPTH_MAP_SIZE; column += 1) {
      const pointX = DEPTH_MAP_BOX.minimumX + ((column + 0.5) / DEPTH_MAP_SIZE) * (DEPTH_MAP_BOX.maximumX - DEPTH_MAP_BOX.minimumX);
      const depth = WATER_LEVEL - field.groundAt(pointX, pointZ);
      let level = depth / DEPTH_MAP_METRES;
      if (level < 0) {
        level = 0;
      }
      if (level > 1) {
        level = 1;
      }
      const index = (row * DEPTH_MAP_SIZE + column) * 4;
      depthImage.data[index] = Math.round(level * 255);
      depthImage.data[index + 1] = 0;
      depthImage.data[index + 2] = 0;
      depthImage.data[index + 3] = 255;
    }
  }
  depthContext.putImageData(depthImage, 0, 0);
  const depthTexture = new THREE.CanvasTexture(depthCanvas);
  depthTexture.generateMipmaps = false;
  depthTexture.minFilter = THREE.LinearFilter;
  depthTexture.magFilter = THREE.LinearFilter;

  return {
    mesh,
    uniforms,
    heightAt: field.heightAt,
    shoreDistance: field.shoreDistance,
    darkenAround,
    // Sends the darkened vertex colours to the GPU.
    finish() {
      colourAttribute.needsUpdate = true;
    },
    // How to read the depth map: u = (x - minimumX) / (maximumX - minimumX),
    // v = (z - nearZ) / (farZ - nearZ) (row 0 is the near edge, and the
    // canvas is flipped by Three.js, so in a shader use 1 - v), depth in
    // metres = red * metres. Outside the box, treat the depth as 0.
    depthMap: { texture: depthTexture, box: DEPTH_MAP_BOX, metres: DEPTH_MAP_METRES },
    // Frees the ground's GPU memory (the shared ground textures belong to the kit).
    dispose() {
      geometry.dispose();
      material.dispose();
      bedMaterial.dispose();
      depthTexture.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Rocks and stone                                                      */
/* ------------------------------------------------------------------ */

// A mesa: a rock with steep, ledged sides and a flat, slightly rounded top
// (unit size, -1 to 1 on each axis; scale it per placement), for the
// Throne World's cliff stacks. Built like makeRockGeometry: a pushed
// icosahedron, here bent toward an upright cylinder with ledges round it.
export function makeMesaGeometry(THREE, seed, detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index);
    const pointY = position.getY(index);
    const pointZ = position.getZ(index);
    const across = Math.sqrt(pointX * pointX + pointZ * pointZ);
    const broad = fractalNoise(pointX * 1.4 + 10, pointZ * 1.4 + pointY * 0.4 + 10, seed, 3);
    const small = fractalNoise(pointX * 6 + pointY * 2 + 20, pointZ * 6 - pointY * 2 + 20, seed + 5, 2);
    let height = Math.sign(pointY) * Math.pow(Math.abs(pointY), 0.55);
    if (height > 0.82) {
      height = 0.82 + (height - 0.82) * 0.25;
    }
    const ledges = 1 + 0.06 * Math.sin(height * 13 + broad * 4);
    let radius = (0.7 + broad * 0.45 + small * 0.12) * ledges;
    if (across > 0.0001) {
      radius = radius * Math.pow(across, 0.3) / across;
    }
    position.setXYZ(index, pointX * radius, height, pointZ * radius);
  }
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("uv");
  const welded = weldPositions(THREE, geometry);
  welded.computeVertexNormals();
  return welded;
}

// A smooth rock: a finely divided sphere pushed in and out by noise
// (broad lumps plus small knobs), a little flattened, with smooth normals.
export function makeRockGeometry(THREE, seed, detail, flatten) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.getAttribute("position");
  for (let index = 0; index < position.count; index += 1) {
    const pointX = position.getX(index);
    const pointY = position.getY(index);
    const pointZ = position.getZ(index);
    const broad = fractalNoise(pointX * 1.3 + pointY * 0.7 + 10, pointZ * 1.3 - pointY * 0.5 + 10, seed, 3);
    const small = fractalNoise(pointX * 5 + pointY * 3 + 20, pointZ * 5 - pointY * 2 + 20, seed + 5, 2);
    const push = 0.78 + broad * 0.5 + small * 0.14;
    let squash = flatten;
    if (pointY < 0) {
      squash = flatten * 0.8;
    }
    position.setXYZ(index, pointX * push, pointY * push * squash, pointZ * push);
  }
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("uv");
  // Weld the seams the icosahedron leaves, so normals come out smooth.
  const welded = weldPositions(THREE, geometry);
  welded.computeVertexNormals();
  return welded;
}

// Turns a non-indexed geometry into an indexed one whose matching points
// are shared, so computeVertexNormals() smooths across them.
export function weldPositions(THREE, geometry) {
  const position = geometry.getAttribute("position");
  const lookup = new Map();
  const unique = [];
  const indices = [];
  for (let index = 0; index < position.count; index += 1) {
    const key = Math.round(position.getX(index) * 1000) + "," + Math.round(position.getY(index) * 1000) + "," + Math.round(position.getZ(index) * 1000);
    if (!lookup.has(key)) {
      lookup.set(key, unique.length / 3);
      unique.push(position.getX(index), position.getY(index), position.getZ(index));
    }
    indices.push(lookup.get(key));
  }
  geometry.dispose();
  const welded = new THREE.BufferGeometry();
  welded.setAttribute("position", new THREE.BufferAttribute(new Float32Array(unique), 3));
  welded.setIndex(indices);
  return welded;
}

// World-mapped stone: the map is sampled from the three world planes and
// blended by the normal (so instanced, scaled rocks never stretch), moss
// grows on up-facing surfaces (broken up by noise), and stone near the
// waterline gets a dark wet band. Options: { map, mossMap, mossAmount,
// mossStart, scale, strata, wetBand, colour, roughness, isLow }.
export function makeStoneMaterial(THREE, options, wetnessUniform) {
  const uniforms = {
    stoneMap: { value: options.map },
    mossMap: { value: options.mossMap },
    mossAmount: { value: options.mossAmount },
    mossStart: { value: options.mossStart },
    stoneScale: { value: options.scale },
    strata: { value: options.strata },
    wetBand: { value: options.wetBand },
    waterLevel: { value: WATER_LEVEL },
    wetness: wetnessUniform,
  };
  const material = new THREE.MeshStandardMaterial({ color: options.colour, roughness: options.roughness, metalness: 0 });
  if (options.isLow === true) {
    material.defines = { LOW: 1 };
  }
  material.onBeforeCompile = function addStone(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 stoneWorld;\nvarying vec3 stoneNormal;\n" + shader.vertexShader.replace(
      "#include <worldpos_vertex>",
      [
        "#include <worldpos_vertex>",
        "#ifdef USE_INSTANCING",
        "  stoneWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;",
        "  stoneNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);",
        "#else",
        "  stoneWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        "  stoneNormal = normalize(mat3(modelMatrix) * objectNormal);",
        "#endif",
      ].join("\n"),
    );
    shader.fragmentShader = [
      "varying vec3 stoneWorld;",
      "varying vec3 stoneNormal;",
      "uniform sampler2D stoneMap;",
      "uniform sampler2D mossMap;",
      "uniform float mossAmount;",
      "uniform float mossStart;",
      "uniform float stoneScale;",
      "uniform float strata;",
      "uniform float wetBand;",
      "uniform float waterLevel;",
      "uniform float wetness;",
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <map_fragment>", [
        "vec3 facing = abs(normalize(stoneNormal));",
        "facing = facing / (facing.x + facing.y + facing.z);",
        "vec3 stoneColour;",
        "#ifdef LOW",
        "  stoneColour = texture2D(stoneMap, stoneWorld.xz * stoneScale).rgb * facing.y + texture2D(stoneMap, stoneWorld.zy * stoneScale).rgb * (facing.x + facing.z);",
        "#else",
        "  stoneColour = texture2D(stoneMap, stoneWorld.zy * stoneScale).rgb * facing.x + texture2D(stoneMap, stoneWorld.xz * stoneScale).rgb * facing.y + texture2D(stoneMap, stoneWorld.xy * stoneScale).rgb * facing.z;",
        "#endif",
        "vec4 mossSample = texture2D(mossMap, stoneWorld.xz * 0.6 + stoneWorld.y * 0.11);",
        "float mossNoise = mossSample.g / max(0.05, mossSample.r + mossSample.g + mossSample.b) * 1.5;",
        "float layers = sin(stoneWorld.y * 9.0 + mossNoise * 4.0);",
        "stoneColour *= 1.0 - strata * (0.5 + 0.5 * layers);",
        "float mossWeight = smoothstep(mossStart, mossStart + 0.25, normalize(stoneNormal).y + mossNoise * 0.35 - 0.12) * mossAmount;",
        "vec3 mossColour = mossSample.rgb;",
        "stoneColour = mix(stoneColour, mossColour, mossWeight);",
        "float aboveWater = stoneWorld.y - waterLevel;",
        "float wetWeight = (1.0 - smoothstep(0.0, 0.16, aboveWater)) * wetBand;",
        "stoneColour *= 1.0 - 0.5 * wetWeight;",
        "stoneColour *= 1.0 - 0.22 * wetness;",
        "diffuseColor.rgb *= stoneColour;",
      ].join("\n"))
      .replace("#include <roughnessmap_fragment>", [
        "float roughnessFactor = roughness;",
        "roughnessFactor = mix(roughnessFactor, 1.0, mossWeight * 0.6);",
        "roughnessFactor = mix(roughnessFactor, 0.3, wetWeight);",
        "roughnessFactor = max(0.32, roughnessFactor - 0.4 * wetness);",
      ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "fishing-stone";
  };
  return { material, uniforms };
}
