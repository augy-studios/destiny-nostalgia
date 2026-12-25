// Explore: helpers for the scenery that finishes a pond all the way round
// (the "<pond id>-around.js" files here). Nothing in it belongs to one pond.
//
// What is in it:
//   budgetFor, contentQualityFor   what a pond's new scenery may cost
//   makePacer                      breaks between pieces of work
//   makeLand                       the ground behind the player, joined to the
//                                  pond's own, sinking away at its outer edge
//   sinkAtEdge, settleOnSunkEdge   that same edge for the pond's old ground
//   makePile, makeWorkMaterial     walls, timber and roofs joined into one
//                                  mesh with up to four painted surfaces
//   paintSurface                   the painted, tiling pictures for them
//   placeInSectors, scatter        many small things, split so that what is
//                                  behind you isn't drawn
//   makeHills                      closed hills far out in the mist
//   findSheets, showBothSides      care for what the pond already has
//   measure, disposeAround         counting it and clearing it away
//
// Sizes are in metres. Nothing here uses Math.random: what is made has to look
// the same for everybody, so callers hand in their own seeded `random`.

import { WATER_LEVEL, fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { joinGeometries, placeMany } from "../../fishing/scene-plants.js";
import { disposeObjectTree } from "../../fishing/fish-models.js";

// How deep the ground lies at the very edge of a map, under the sea of mist.
export const EDGE_DEPTH = -3;
// Where the pond's old ground ends, and how wide its sinking border is.
const OLD_GROUND = { halfWidth: 130, farZ: -200, border: 20 };
// The z where the pond's old ground stops behind the player.
export const JOIN_Z = 3;

/* ------------------------------------------------------------------ */
/* Cost                                                                 */
/* ------------------------------------------------------------------ */

// What the new scenery of one pond may cost, on top of the pond itself:
// { triangles, drawCalls, textureBytes }.
export function budgetFor(quality) {
  if (quality === "low") {
    return { triangles: 25000, drawCalls: 12, textureBytes: 6000000 };
  }
  if (quality === "medium") {
    return { triangles: 70000, drawCalls: 18, textureBytes: 12000000 };
  }
  return { triangles: 160000, drawCalls: 26, textureBytes: 32000000 };
}

// "ultra" has the same things in it as "high", as in the ponds themselves.
export function contentQualityFor(quality) {
  if (quality === "ultra") {
    return "high";
  }
  return quality;
}

// Counts what a group costs when all of it is in sight: { triangles,
// drawCalls, textureBytes }. Textures shared by two materials count once.
export function measure(group) {
  let triangles = 0;
  let drawCalls = 0;
  const textures = new Set();
  function countTexture(value) {
    if (value !== null && value !== undefined && value.isTexture === true) {
      textures.add(value);
    }
  }
  group.traverse(function count(object) {
    if (object.isMesh !== true || object.geometry === undefined) {
      return;
    }
    const geometry = object.geometry;
    let corners = geometry.getAttribute("position").count;
    if (geometry.index !== null) {
      corners = geometry.index.count;
    }
    let copies = 1;
    if (object.isInstancedMesh === true) {
      copies = object.count;
    }
    triangles = triangles + (corners / 3) * copies;
    drawCalls = drawCalls + 1;
    countTexture(object.material.map);
    if (Array.isArray(object.material.userData.surfaces)) {
      object.material.userData.surfaces.forEach(countTexture);
    }
  });
  let textureBytes = 0;
  for (const texture of textures) {
    // Four bytes a pixel, and a third more for the smaller copies.
    textureBytes = textureBytes + texture.image.width * texture.image.height * 4 * 1.34;
  }
  return { triangles: Math.round(triangles), drawCalls, textureBytes: Math.round(textureBytes) };
}

// Returns an async function to call between pieces of work: it only takes a
// break (`rest`) once `milliseconds` have gone by since the last one.
export function makePacer(rest, milliseconds = 12) {
  let lastBreak = performance.now();
  return async function breathe() {
    if (performance.now() - lastBreak < milliseconds) {
      return;
    }
    await rest();
    lastBreak = performance.now();
  };
}

/* ------------------------------------------------------------------ */
/* The ground                                                           */
/* ------------------------------------------------------------------ */

// Blends a height down to EDGE_DEPTH: `inside` is 0 at the edge of the map and
// 1 where the ground is its own again.
function sunk(height, inside) {
  return EDGE_DEPTH + (height - EDGE_DEPTH) * inside;
}

// The height of the pond's OLD ground at a place once its outer 20 m have sunk
// under the mist. `height` is what pond.heightAt says there.
export function sinkAtEdge(pointX, pointZ, height) {
  const across = smoothStep(0, OLD_GROUND.border, OLD_GROUND.halfWidth - Math.abs(pointX));
  const away = smoothStep(0, OLD_GROUND.border, pointZ - OLD_GROUND.farZ);
  return sunk(height, across * away);
}

// The pond's own ground mesh, or null where a pond doesn't show it.
export function findGround(pond) {
  let ground = null;
  pond.group.traverse(function look(object) {
    if (object.isMesh === true && object.name === "ground") {
      ground = object;
    }
  });
  return ground;
}

// Puts down what stands on the old ground's sunk border, or past it: every
// instanced plant or stone there goes down as far as the ground did. A second
// call for the same pond does nothing, so whoever builds first may call it.
export function settleOnSunkEdge(THREE, pond) {
  if (pond.group.userData.isSettledOnEdge === true) {
    return;
  }
  pond.group.userData.isSettledOnEdge = true;
  const matrix = new THREE.Matrix4();
  pond.group.traverse(function settle(object) {
    if (object.isInstancedMesh !== true) {
      return;
    }
    let hasMoved = false;
    for (let index = 0; index < object.count; index += 1) {
      object.getMatrixAt(index, matrix);
      const pointX = matrix.elements[12];
      const pointZ = matrix.elements[14];
      const height = pond.heightAt(pointX, pointZ);
      const drop = height - sinkAtEdge(pointX, pointZ, height);
      if (drop > 0.02) {
        matrix.elements[13] = matrix.elements[13] - drop;
        object.setMatrixAt(index, matrix);
        hasMoved = true;
      }
    }
    if (hasMoved) {
      object.instanceMatrix.needsUpdate = true;
      object.computeBoundingSphere();
    }
  });
}

// Which columns or rows of the land's grid there are, by quality.
function landRowsFor(quality) {
  if (quality === "low") {
    return 15;
  }
  if (quality === "medium") {
    return 34;
  }
  return 44;
}

// Builds the land behind the player, from z 3 to `depth` metres further back,
// in the pond's own ground material. Its first row takes the places and the
// light of the old ground's last row, so there is no seam.
//
// `options`: {
//   pond, quality,
//   heightAt(x, z)   the land's height as you want it. It is blended out of
//                    pond.heightAt over the first `blend` metres (default 14)
//   depth            how far back it goes (default 118)
//   seed             for the uneven outer edge
//   tintAt(x, z)     optional: [red, green, blue] shares to colour the ground
//   breathe          from makePacer
// }
// Returns { mesh, heightAt(x, z) (exactly what is drawn, sunk edge and all),
// isInside(x, z), darken(x, z, radius, strength), finish(), matchEdge() }.
// matchEdge() reads the old ground's edge again; call it once after whoever
// owns the pond has sunk its border.
export async function makeLand(THREE, options) {
  const { pond, quality, seed, breathe } = options;
  const ground = findGround(pond);
  if (ground === null) {
    throw new Error("This pond shows no ground of its own to join the land to.");
  }
  let depth = 118;
  if (options.depth !== undefined) {
    depth = options.depth;
  }
  let blend = 14;
  if (options.blend !== undefined) {
    blend = options.blend;
  }
  const oldPositions = ground.geometry.getAttribute("position");
  const oldNormals = ground.geometry.getAttribute("normal");
  const oldColours = ground.geometry.getAttribute("color");
  // The old ground's corners along z 3, from left to right.
  const edge = [];
  for (let index = 0; index < oldPositions.count; index += 1) {
    if (Math.abs(oldPositions.getZ(index) - JOIN_Z) < 0.001) {
      edge.push(index);
    }
  }
  edge.sort(function byX(first, second) {
    return oldPositions.getX(first) - oldPositions.getX(second);
  });
  const columnCount = edge.length;
  const rows = landRowsFor(quality);
  const xs = new Float32Array(columnCount);
  for (let column = 0; column < columnCount; column += 1) {
    xs[column] = oldPositions.getX(edge[column]);
  }
  const zs = new Float32Array(rows + 1);
  for (let row = 0; row <= rows; row += 1) {
    const along = row / rows;
    zs[row] = JOIN_Z + depth * (0.38 * along + 0.62 * along * along);
  }

  // 0 at the land's outer edge and past it, 1 well inside. The outline is a
  // square with very round corners that wanders in and out.
  function insideShare(pointX, pointZ) {
    const wander = 1 - 0.16 * fractalNoise(pointX * 0.035 + 7, pointZ * 0.035 + 3, seed + 90, 2) * smoothStep(JOIN_Z, 30, pointZ);
    const across = Math.abs(pointX) / OLD_GROUND.halfWidth;
    const back = Math.max(0, pointZ - JOIN_Z) / (depth * wander);
    const out = Math.pow(Math.pow(across, 4) + Math.pow(back, 4), 0.25);
    return smoothStep(0, OLD_GROUND.border / OLD_GROUND.halfWidth, 1 - out);
  }

  // The height wanted at a place, before the grid rounds it off.
  function wantedHeight(pointX, pointZ) {
    const own = pond.heightAt(pointX, pointZ);
    const share = smoothStep(JOIN_Z, JOIN_Z + blend, pointZ);
    let height = own;
    if (share > 0) {
      height = own + (options.heightAt(pointX, pointZ) - own) * share;
    }
    return sunk(height, insideShare(pointX, pointZ));
  }

  const vertexCount = columnCount * (rows + 1);
  const positions = new Float32Array(vertexCount * 3);
  const colours = new Float32Array(vertexCount * 3).fill(1);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column < columnCount; column += 1) {
      const index = (row * columnCount + column) * 3;
      positions[index] = xs[column];
      positions[index + 1] = wantedHeight(xs[column], zs[row]);
      positions[index + 2] = zs[row];
      if (options.tintAt !== undefined && row > 0) {
        colours.set(options.tintAt(xs[column], zs[row]), index);
      }
    }
    await breathe();
  }
  const indices = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columnCount - 1; column += 1) {
      const near = row * columnCount + column;
      const far = near + columnCount;
      indices.push(near, far, near + 1, near + 1, far, far + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  let material = ground.material;
  if (Array.isArray(material)) {
    material = material[0];
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-land";
  mesh.receiveShadow = true;
  await breathe();

  function matchEdge() {
    for (let column = 0; column < columnCount; column += 1) {
      positions[column * 3 + 1] = oldPositions.getY(edge[column]);
    }
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute("normal");
    for (let column = 0; column < columnCount; column += 1) {
      normals.setXYZ(column, oldNormals.getX(edge[column]), oldNormals.getY(edge[column]), oldNormals.getZ(edge[column]));
      colours[column * 3] = oldColours.getX(edge[column]);
      colours[column * 3 + 1] = oldColours.getY(edge[column]);
      colours[column * 3 + 2] = oldColours.getZ(edge[column]);
    }
    normals.needsUpdate = true;
    geometry.getAttribute("position").needsUpdate = true;
    geometry.getAttribute("color").needsUpdate = true;
    geometry.computeBoundingSphere();
  }
  matchEdge();

  // The last grid line at or before `value` in a rising list.
  function cellAt(list, value) {
    let low = 0;
    let high = list.length - 2;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (list[middle] <= value) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return low;
  }

  function isInside(pointX, pointZ) {
    return pointZ >= JOIN_Z && pointZ <= JOIN_Z + depth && Math.abs(pointX) <= OLD_GROUND.halfWidth;
  }

  // The height of the triangle that is really drawn at a place.
  function heightAt(pointX, pointZ) {
    const column = cellAt(xs, pointX);
    const row = cellAt(zs, pointZ);
    const across = (pointX - xs[column]) / (xs[column + 1] - xs[column]);
    const back = (pointZ - zs[row]) / (zs[row + 1] - zs[row]);
    const first = row * columnCount + column;
    const nearLeft = positions[first * 3 + 1];
    const nearRight = positions[(first + 1) * 3 + 1];
    const farLeft = positions[(first + columnCount) * 3 + 1];
    const farRight = positions[(first + columnCount + 1) * 3 + 1];
    if (across + back <= 1) {
      return nearLeft + (nearRight - nearLeft) * across + (farLeft - nearLeft) * back;
    }
    return farRight + (farLeft - farRight) * (1 - across) + (nearRight - farRight) * (1 - back);
  }

  // The soft dark spot under a tree or a wall.
  function darken(pointX, pointZ, radius, strength) {
    const firstColumn = cellAt(xs, pointX - radius * 2);
    const lastColumn = Math.min(columnCount - 1, cellAt(xs, pointX + radius * 2) + 1);
    const firstRow = Math.max(1, cellAt(zs, pointZ - radius * 2));
    const lastRow = Math.min(rows, cellAt(zs, pointZ + radius * 2) + 1);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const offset = Math.hypot(xs[column] - pointX, zs[row] - pointZ);
        const shade = 1 - strength * Math.exp(-(offset * offset) / (radius * radius));
        const index = (row * columnCount + column) * 3;
        colours[index] = colours[index] * shade;
        colours[index + 1] = colours[index + 1] * shade;
        colours[index + 2] = colours[index + 2] * shade;
      }
    }
  }

  return {
    mesh,
    heightAt,
    isInside,
    darken,
    finish() {
      geometry.getAttribute("color").needsUpdate = true;
    },
    matchEdge,
  };
}

// Makes flight's groundAt for a pond with new land behind it: the land, the
// pond's own ground with its sunk border, the water, or nothing at all past
// the edge. `solids` are places of your own that stand higher than the ground
// (a bridge, a floor): functions (x, z) that give a height or null. The same
// object is handed out every time.
export function makeGroundAt(pond, land, solids = []) {
  const answer = { height: 0, kind: "none", still: undefined };
  return function groundAt(pointX, pointZ) {
    let height = EDGE_DEPTH;
    if (land.isInside(pointX, pointZ)) {
      height = land.heightAt(pointX, pointZ);
    } else if (pointZ < JOIN_Z && pointZ >= OLD_GROUND.farZ && Math.abs(pointX) <= OLD_GROUND.halfWidth) {
      height = sinkAtEdge(pointX, pointZ, pond.heightAt(pointX, pointZ));
    }
    for (const solid of solids) {
      const top = solid(pointX, pointZ);
      if (top !== null && top > height) {
        height = top;
      }
    }
    answer.height = height;
    answer.still = undefined;
    answer.kind = "land";
    if (height <= WATER_LEVEL + 0.05) {
      answer.kind = "none";
      if (pond.shoreDistance(pointX, pointZ) < 0.4) {
        answer.kind = "water";
        answer.height = WATER_LEVEL;
        answer.still = WATER_LEVEL;
      }
    }
    return answer;
  };
}

/* ------------------------------------------------------------------ */
/* Painted surfaces                                                     */
/* ------------------------------------------------------------------ */

// Paints a square, tiling picture once and wraps it as a texture.
// `paint(pen, size)` draws on a canvas; draw anything that crosses an edge
// again on the other side (see drawWrapped).
export function paintSurface(THREE, size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Calls `draw` with the pen moved so that a shape near an edge of a tiling
// picture also comes in from the opposite edge.
export function drawWrapped(pen, size, draw) {
  for (const across of [-size, 0, size]) {
    for (const down of [-size, 0, size]) {
      pen.save();
      pen.translate(across, down);
      draw();
      pen.restore();
    }
  }
}

// The material for a pile (see makePile): up to four tiling surfaces in one
// draw call, picked corner by corner. `options`: { surfaces: [texture, ...],
// quality, wetness: { value: 0 to 1 }, roughness }.
export function makeWorkMaterial(THREE, options) {
  const surfaces = options.surfaces.slice();
  while (surfaces.length < 4) {
    surfaces.push(surfaces[0]);
  }
  let material = null;
  let kind = "lambert";
  if (options.quality === "high") {
    let roughness = 0.92;
    if (options.roughness !== undefined) {
      roughness = options.roughness;
    }
    material = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness, metalness: 0, side: THREE.DoubleSide });
    kind = "standard";
  } else {
    material = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide });
  }
  material.userData.surfaces = options.surfaces;
  material.onBeforeCompile = function addSurfaces(shader) {
    for (let index = 0; index < 4; index += 1) {
      shader.uniforms["surfaceMap" + index] = { value: surfaces[index] };
    }
    shader.uniforms.surfaceWetness = options.wetness;
    shader.vertexShader = "attribute vec3 surface;\nvarying vec3 surfacePlace;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nsurfacePlace = surface;");
    shader.fragmentShader = [
      "varying vec3 surfacePlace;",
      "uniform sampler2D surfaceMap0;",
      "uniform sampler2D surfaceMap1;",
      "uniform sampler2D surfaceMap2;",
      "uniform sampler2D surfaceMap3;",
      "uniform float surfaceWetness;",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      // The slopes are worked out before the choice, or the wrong size of
      // picture would be read along the joints.
      "vec2 slopeX = dFdx(surfacePlace.xy);",
      "vec2 slopeY = dFdy(surfacePlace.xy);",
      "vec3 surfaceColour;",
      "if (surfacePlace.z < 0.5) { surfaceColour = textureGrad(surfaceMap0, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 1.5) { surfaceColour = textureGrad(surfaceMap1, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else if (surfacePlace.z < 2.5) { surfaceColour = textureGrad(surfaceMap2, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "else { surfaceColour = textureGrad(surfaceMap3, surfacePlace.xy, slopeX, slopeY).rgb; }",
      "diffuseColor.rgb *= surfaceColour * (1.0 - 0.3 * surfaceWetness);",
    ].join("\n"));
  };
  material.customProgramCacheKey = function cacheKey() {
    return "explore-work-" + kind;
  };
  return material;
}

/* ------------------------------------------------------------------ */
/* Piles: buildings and other made things                               */
/* ------------------------------------------------------------------ */

// A pile gathers solid pieces and joins them into one mesh. Each piece takes a
// `look`: { surface (0 to 3, a makeWorkMaterial surface), tile (metres one
// picture covers), colour ([red, green, blue], 1 is the picture as it is) }.
// Pieces are placed in the pile's frame: use moveTo(x, y, z, turn) to set it.
// Corners are darkened toward y 0 of the frame by up to `footShade`.
// Beams thinner than `thinnest` and boxes with no side longer than `smallest`
// (metres) are left out: details a phone can't show, on low.
export function makePile(THREE, { thinnest = 0, smallest = 0 } = {}) {
  const parts = [];
  const frame = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const corner = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let footShade = 0.35;

  // Adds a ready geometry (it is used up). `isFlat` maps the picture by the
  // side each face looks to, in the frame's own axes; without it the
  // geometry's own uv counts, in metres.
  function add(geometry, look, isMapped = false) {
    let source = geometry;
    if (geometry.index !== null && !isMapped) {
      source = geometry.toNonIndexed();
      geometry.dispose();
    }
    if (source.getAttribute("normal") === undefined) {
      source.computeVertexNormals();
    }
    const position = source.getAttribute("position");
    const facing = source.getAttribute("normal");
    const uv = source.getAttribute("uv");
    const surface = new Float32Array(position.count * 3);
    const colours = new Float32Array(position.count * 3);
    let shift = 0;
    if (look.shift !== undefined) {
      shift = look.shift;
    }
    for (let index = 0; index < position.count; index += 1) {
      corner.fromBufferAttribute(position, index);
      normal.fromBufferAttribute(facing, index);
      let across = corner.x;
      let up = corner.y;
      if (isMapped) {
        across = uv.getX(index);
        up = uv.getY(index);
      } else if (Math.abs(normal.y) > 0.75) {
        up = corner.z;
      } else if (Math.abs(normal.x) > Math.abs(normal.z)) {
        across = corner.z;
      }
      if (look.isTurned === true) {
        const kept = across;
        across = up;
        up = kept;
      }
      surface[index * 3] = across / look.tile + shift;
      surface[index * 3 + 1] = up / look.tile + shift * 0.37;
      surface[index * 3 + 2] = look.surface;
      const light = 1 - footShade * (1 - smoothStep(-0.2, 1.6, corner.y));
      colours[index * 3] = look.colour[0] * light;
      colours[index * 3 + 1] = look.colour[1] * light;
      colours[index * 3 + 2] = look.colour[2] * light;
    }
    source.applyMatrix4(frame);
    parts.push({ geometry: source, surface, colours });
  }

  const pile = {
    // Sets where the next pieces stand: a place and a turn about y.
    moveTo(pointX, pointY, pointZ, turn = 0, tiltX = 0, tiltZ = 0) {
      euler.set(tiltX, turn, tiltZ);
      quaternion.setFromEuler(euler);
      corner.set(pointX, pointY, pointZ);
      frame.compose(corner, quaternion, one);
    },
    setFootShade(share) {
      footShade = share;
    },
    add,
    // A box standing on (x, bottom, z), turned about its own middle.
    box(width, height, depth, pointX, bottom, pointZ, look, turn = 0, tilt = 0) {
      if (Math.max(width, height, depth) < smallest) {
        return;
      }
      const geometry = new THREE.BoxGeometry(width, height, depth);
      if (tilt !== 0) {
        geometry.rotateZ(tilt);
      }
      if (turn !== 0) {
        geometry.rotateY(turn);
      }
      geometry.translate(pointX, bottom + height / 2, pointZ);
      add(geometry, look);
    },
    // A square beam from one [x, y, z] to another.
    beam(from, to, thickness, look, depth = thickness) {
      if (Math.max(thickness, depth) < thinnest) {
        return;
      }
      const start = new THREE.Vector3(from[0], from[1], from[2]);
      const end = new THREE.Vector3(to[0], to[1], to[2]);
      const length = start.distanceTo(end);
      const geometry = new THREE.BoxGeometry(thickness, length, depth);
      // Its picture runs along the beam.
      const position = geometry.getAttribute("position");
      const uv = geometry.getAttribute("uv");
      for (let index = 0; index < position.count; index += 1) {
        uv.setXY(index, position.getX(index) + position.getZ(index), position.getY(index));
      }
      const up = new THREE.Vector3(0, 1, 0);
      geometry.applyMatrix4(new THREE.Matrix4().compose(start.clone().add(end).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, end.sub(start).normalize()), one));
      add(geometry, look, true);
    },
    // A round wall, post or cone standing on (x, bottom, z). Its picture runs
    // round it in metres.
    round(topRadius, bottomRadius, height, sides, pointX, bottom, pointZ, look, isOpen = false) {
      const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides, 1, isOpen);
      const uv = geometry.getAttribute("uv");
      const girth = Math.PI * 2 * Math.max(topRadius, bottomRadius);
      const turns = Math.max(1, Math.round(girth / look.tile)) * look.tile;
      for (let index = 0; index < uv.count; index += 1) {
        uv.setXY(index, uv.getX(index) * turns, uv.getY(index) * height);
      }
      geometry.translate(pointX, bottom + height / 2, pointZ);
      add(geometry, look, true);
    },
    // A round thing about y, its middle at 0, as a geometry to turn and move
    // before it goes into add().
    makeRound(topRadius, bottomRadius, height, sides) {
      return new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides, 1);
    },
    // A flat piece through three or more [x, y, z] corners, `thickness` deep
    // (away from the side the corners run round counter-clockwise).
    slab(corners, thickness, look) {
      const points = [];
      for (const place of corners) {
        points.push(new THREE.Vector3(place[0], place[1], place[2]));
      }
      const along = points[1].clone().sub(points[0]).normalize();
      const facing = along.clone().cross(points[points.length - 1].clone().sub(points[0])).normalize();
      const upward = facing.clone().cross(along);
      const positions = [];
      const uvs = [];
      function put(point, depth) {
        const from = point.clone().sub(points[0]);
        positions.push(point.x - facing.x * depth, point.y - facing.y * depth, point.z - facing.z * depth);
        uvs.push(from.dot(along), from.dot(upward) + depth);
      }
      for (let index = 1; index < points.length - 1; index += 1) {
        put(points[0], 0);
        put(points[index], 0);
        put(points[index + 1], 0);
        put(points[0], thickness);
        put(points[index + 1], thickness);
        put(points[index], thickness);
      }
      for (let index = 0; index < points.length; index += 1) {
        const next = points[(index + 1) % points.length];
        put(points[index], 0);
        put(points[index], thickness);
        put(next, thickness);
        put(points[index], 0);
        put(next, thickness);
        put(next, 0);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
      geometry.computeVertexNormals();
      add(geometry, look, true);
    },
    // An upright wall with holes in it, from [x, z] to [x, z], `thickness`
    // deep to its left. `outline` is a list of [along, up] corners and `holes`
    // a list of such lists. All the reveals are there.
    wall(from, to, thickness, outline, holes, look) {
      const shape = new THREE.Shape();
      trace(shape, outline);
      for (const hole of holes) {
        const path = new THREE.Shape();
        trace(path, hole);
        shape.holes.push(path);
      }
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
      geometry.rotateY(-Math.atan2(to[1] - from[1], to[0] - from[0]));
      geometry.translate(from[0], 0, from[1]);
      add(geometry, look);
    },
    // True while nothing has been added.
    isEmpty() {
      return parts.length === 0;
    },
    // Joins everything added so far into one mesh and empties the pile.
    build(material, name) {
      const geometries = [];
      let count = 0;
      for (const part of parts) {
        geometries.push(part.geometry);
        count = count + part.surface.length;
      }
      const surface = new Float32Array(count);
      const colours = new Float32Array(count);
      let cursor = 0;
      for (const part of parts) {
        surface.set(part.surface, cursor);
        colours.set(part.colours, cursor);
        cursor = cursor + part.surface.length;
      }
      const joined = joinGeometries(THREE, geometries);
      joined.deleteAttribute("uv");
      joined.setAttribute("surface", new THREE.BufferAttribute(surface, 3));
      joined.setAttribute("color", new THREE.BufferAttribute(colours, 3));
      parts.length = 0;
      const mesh = new THREE.Mesh(joined, material);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    },
  };
  return pile;
}

// Draws a closed outline of [across, up] corners into a shape or a hole.
function trace(path, corners) {
  path.moveTo(corners[0][0], corners[0][1]);
  for (let index = 1; index < corners.length; index += 1) {
    path.lineTo(corners[index][0], corners[index][1]);
  }
  path.closePath();
}

// The corners of an opening: a rectangle, or with `archSteps` over 0 one with
// a round head. For the `holes` of pile.wall.
export function openingCorners(middle, bottom, width, height, archSteps = 0) {
  const half = width / 2;
  const corners = [[middle - half, bottom], [middle + half, bottom]];
  if (archSteps === 0) {
    corners.push([middle + half, bottom + height], [middle - half, bottom + height]);
    return corners;
  }
  const spring = bottom + height - half;
  for (let step = 0; step <= archSteps; step += 1) {
    const angle = (step / archSteps) * Math.PI;
    corners.push([middle + Math.cos(angle) * half, spring + Math.sin(angle) * half]);
  }
  return corners;
}

/* ------------------------------------------------------------------ */
/* Placing many things                                                  */
/* ------------------------------------------------------------------ */

// Places many copies (items as placeMany takes them) as one InstancedMesh for
// each of `sectors` slices round `centre` ([x, z]), so that the ones behind
// you aren't drawn. Returns the meshes.
export function placeInSectors(THREE, parent, geometry, material, items, sectors, centre) {
  const slices = [];
  for (let index = 0; index < sectors; index += 1) {
    slices.push([]);
  }
  for (const item of items) {
    const angle = Math.atan2(item.z - centre[1], item.x - centre[0]) + Math.PI;
    slices[Math.min(sectors - 1, Math.floor((angle / (Math.PI * 2)) * sectors))].push(item);
  }
  const meshes = [];
  for (const slice of slices) {
    if (slice.length > 0) {
      meshes.push(placeMany(THREE, parent, geometry, material, slice));
    }
  }
  return meshes;
}

// Picks up to `count` places in a box ({ minimumX, maximumX, minimumZ,
// maximumZ }) that pass `isGood(x, z)` and stand at least `gap` metres apart.
export function scatter(random, count, box, gap, isGood) {
  const spots = [];
  for (let attempt = 0; attempt < count * 14 && spots.length < count; attempt += 1) {
    const pointX = box.minimumX + random() * (box.maximumX - box.minimumX);
    const pointZ = box.minimumZ + random() * (box.maximumZ - box.minimumZ);
    let isFree = isGood(pointX, pointZ);
    for (let index = 0; isFree && index < spots.length; index += 1) {
      if (Math.hypot(spots[index].x - pointX, spots[index].z - pointZ) < gap) {
        isFree = false;
      }
    }
    if (isFree) {
      spots.push({ x: pointX, z: pointZ });
    }
  }
  return spots;
}

// How far (metres) a point is from a path of [x, z] corners.
export function distanceToPath(path, pointX, pointZ) {
  let nearest = Infinity;
  for (let index = 0; index < path.length - 1; index += 1) {
    const from = path[index];
    const acrossX = path[index + 1][0] - from[0];
    const acrossZ = path[index + 1][1] - from[1];
    let along = ((pointX - from[0]) * acrossX + (pointZ - from[1]) * acrossZ) / (acrossX * acrossX + acrossZ * acrossZ);
    along = Math.min(1, Math.max(0, along));
    nearest = Math.min(nearest, Math.hypot(pointX - from[0] - acrossX * along, pointZ - from[1] - acrossZ * along));
  }
  return nearest;
}

/* ------------------------------------------------------------------ */
/* Far hills                                                            */
/* ------------------------------------------------------------------ */

// Closed hills standing in the mist, joined into one geometry with vertex
// colours. `hills` is a list of { x, z, radiusX, radiusZ, height, turn };
// `foot` is the height their rims stand at (under the mist). `lowColour` and
// `highColour` are hex text. A saw edge of `treeHeight` metres makes their
// backs look wooded.
export function makeHills(THREE, hills, { foot, seed, rings, spokes, lowColour, highColour, treeHeight }) {
  const positions = [];
  const colours = [];
  const indices = [];
  const low = new THREE.Color(lowColour);
  const high = new THREE.Color(highColour);
  const mixed = new THREE.Color();
  for (let number = 0; number < hills.length; number += 1) {
    const hill = hills[number];
    const first = positions.length / 3;
    const cosine = Math.cos(hill.turn);
    const sine = Math.sin(hill.turn);
    for (let ring = 0; ring <= rings; ring += 1) {
      const out = ring / rings;
      for (let spoke = 0; spoke < spokes; spoke += 1) {
        const angle = (spoke / spokes) * Math.PI * 2 + ring * 0.31;
        const wobble = 0.68 + 0.64 * fractalNoise(Math.cos(angle) * 2.2 + number * 9 + 20, Math.sin(angle) * 2.2 + 20, seed, 3);
        const sideX = Math.cos(angle) * out * hill.radiusX * wobble;
        const sideZ = Math.sin(angle) * out * hill.radiusZ * wobble;
        const pointX = hill.x + sideX * cosine + sideZ * sine;
        const pointZ = hill.z - sideX * sine + sideZ * cosine;
        const rough = fractalNoise(pointX * 0.03 + 60, pointZ * 0.03 + 60, seed + 4, 3);
        const swell = 0.5 + 0.5 * Math.cos(out * Math.PI);
        const trees = treeHeight * fractalNoise(pointX * 0.9 + 80, pointZ * 0.9 + 80, seed + 8, 1) * smoothStep(0, 0.25, swell);
        positions.push(pointX, foot + (hill.height - foot) * swell * (0.35 + 1.15 * rough) + trees, pointZ);
        mixed.copy(low).lerp(high, Math.min(1, Math.max(0, swell * 0.7 + (rough - 0.4))));
        const speckle = 0.8 + 0.4 * fractalNoise(pointX * 0.35 + 30, pointZ * 0.35 + 30, seed + 12, 1);
        colours.push(mixed.r * speckle, mixed.g * speckle, mixed.b * speckle);
        if (ring < rings) {
          const next = (spoke + 1) % spokes;
          const here = first + ring * spokes;
          indices.push(here + spoke, here + next, here + spokes + spoke, here + next, here + spokes + next, here + spokes + spoke);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* What the pond already has                                            */
/* ------------------------------------------------------------------ */

// Gives every mesh of the pond that passes `isSheet(mesh, box)` a name, where
// it has none, and returns the names: the painted sheets pond-world fades out
// when you see them from the side or from behind. `box` is its Box3 in the
// pond's own space.
export function findSheets(THREE, pond, prefix, isSheet) {
  const names = [];
  pond.group.updateMatrixWorld(true);
  pond.group.traverse(function look(object) {
    if (object.isMesh !== true || object.isInstancedMesh === true) {
      return;
    }
    const box = new THREE.Box3().setFromObject(object);
    if (!isSheet(object, box)) {
      return;
    }
    if (object.name === "") {
      object.name = prefix + "-" + names.length;
    }
    names.push(object.name);
  });
  return names;
}

// Draws both sides of the pond's one-sided materials, for the meshes that pass
// `isWanted(mesh)`: what was only ever seen from the front.
export function showBothSides(THREE, pond, isWanted) {
  pond.group.traverse(function turn(object) {
    if (object.isMesh !== true || !isWanted(object)) {
      return;
    }
    let materials = object.material;
    if (!Array.isArray(materials)) {
      materials = [materials];
    }
    for (const material of materials) {
      if (material.side === THREE.FrontSide) {
        material.side = THREE.DoubleSide;
        material.needsUpdate = true;
      }
    }
  });
}

// Frees everything in a group. `keep` lists materials that belong to the pond
// (its ground, say), which are left alone.
export function disposeAround(group, keep = []) {
  const kept = [];
  group.traverse(function putAside(object) {
    if (object.isMesh !== true) {
      return;
    }
    if (keep.includes(object.material)) {
      kept.push(object);
    }
    if (Array.isArray(object.material.userData.surfaces)) {
      for (const texture of object.material.userData.surfaces) {
        texture.dispose();
      }
    }
  });
  for (const object of kept) {
    object.removeFromParent();
    object.geometry.dispose();
  }
  disposeObjectTree(group);
  group.removeFromParent();
}
