// Explore: what floats and lies at the waterline of the Miasma: the thick beds
// of lily leaves, with old brown ones and stalks under the green, and the
// litter along the shores, stones, twigs and tufts, that breaks their edge.

import { WATER_LEVEL, fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import { layMist } from "./throne-world-around-mist.js";

const FULL_TURN = Math.PI * 2;

// Paints one lily leaf into the square at `left`, `size` wide: a round leaf with
// a notch, pale veins, a light rim, spots and a bitten edge.
function paintLeaf(pen, left, size, random, colours) {
  const middle = size / 2;
  const radius = size * 0.47;
  const notch = random() * FULL_TURN;
  const points = [];
  const steps = 40;
  for (let step = 0; step <= steps; step += 1) {
    const angle = notch + 0.16 + (step / steps) * (FULL_TURN - 0.32);
    let out = radius * (0.95 + 0.05 * Math.sin(step * 0.9 + notch) - random() * 0.025);
    if (random() < 0.06) {
      out *= 0.86;
    }
    points.push([left + middle + Math.cos(angle) * out, middle + Math.sin(angle) * out]);
  }
  pen.save();
  pen.beginPath();
  pen.moveTo(left + middle + Math.cos(notch) * radius * 0.12, middle + Math.sin(notch) * radius * 0.12);
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.closePath();
  const fill = pen.createRadialGradient(left + middle, middle, 0, left + middle, middle, radius);
  fill.addColorStop(0, colours[0]);
  fill.addColorStop(0.7, colours[1]);
  fill.addColorStop(1, colours[2]);
  pen.fillStyle = fill;
  pen.fill();
  pen.clip();
  for (let blot = 0; blot < 26; blot += 1) {
    pen.fillStyle = "rgba(" + ["52, 40, 16", "150, 150, 62", "30, 36, 14"][blot % 3] + ", " + (0.08 + random() * 0.2).toFixed(2) + ")";
    pen.beginPath();
    pen.ellipse(left + random() * size, random() * size, size * (0.01 + random() * 0.09), size * (0.01 + random() * 0.05), random() * 3, 0, FULL_TURN);
    pen.fill();
  }
  pen.lineWidth = Math.max(1, size * 0.008);
  for (let vein = 0; vein < 13; vein += 1) {
    const angle = notch + 0.3 + (vein / 12) * (FULL_TURN - 0.6);
    pen.strokeStyle = "rgba(190, 190, 128, 0.3)";
    pen.beginPath();
    pen.moveTo(left + middle, middle);
    pen.quadraticCurveTo(left + middle + Math.cos(angle + 0.12) * radius * 0.5, middle + Math.sin(angle + 0.12) * radius * 0.5, left + middle + Math.cos(angle) * radius, middle + Math.sin(angle) * radius);
    pen.stroke();
  }
  pen.restore();
  pen.strokeStyle = colours[3];
  pen.lineWidth = size * 0.014;
  pen.beginPath();
  for (const point of points) {
    pen.lineTo(point[0], point[1]);
  }
  pen.stroke();
}

// Four leaves side by side: fresh, older, brown, and a tangle of stalks.
function makeLeafTexture(THREE, quality, random) {
  const size = countFor(quality, 256, 192, 96);
  const canvas = document.createElement("canvas");
  canvas.width = size * 4;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  paintLeaf(pen, 0, size, random, ["#8f9150", "#7c8446", "#6c7440", "#9c9c5e"]);
  paintLeaf(pen, size, size, random, ["#6c7040", "#5a6136", "#4c5230", "#7e7c4a"]);
  paintLeaf(pen, size * 2, size, random, ["#6a5a3a", "#5a4b31", "#4a3e29", "#746444"]);
  pen.lineCap = "round";
  for (let stalk = 0; stalk < 15; stalk += 1) {
    pen.strokeStyle = ["#5a4e34", "#3c3522", "#6a6242"][stalk % 3];
    pen.lineWidth = size * (0.007 + random() * 0.009);
    const angle = random() * FULL_TURN;
    const bend = random() * FULL_TURN;
    pen.beginPath();
    pen.moveTo(size * (3.5 + Math.cos(angle) * 0.44), size * (0.5 + Math.sin(angle) * 0.44));
    pen.quadraticCurveTo(size * (3.5 + Math.cos(bend) * 0.25), size * (0.5 + Math.sin(bend) * 0.25), size * (3.5 + Math.cos(angle + 2.4) * 0.42), size * (0.5 + Math.sin(angle + 2.4) * 0.42));
    pen.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// How thick the lilies lie on the lake: 1 right of the raft, patches elsewhere.
function lakeShare(pointX, pointZ) {
  const isRaft = pointZ > -8.3 && Math.abs(pointX) < 6.4 + (pointZ + 8.3) * 0.6;
  const isClear = pointX > -5.6 && pointX < 4.4 - (pointZ + 8) * 0.22 && pointZ > -19;
  if (isRaft || isClear) {
    return 0;
  }
  const bed = smoothStep(4.6, 8.6, pointX + (pointZ + 8) * 0.34) * smoothStep(31, 18, pointX) * smoothStep(-31, -13, pointZ);
  const patch = fractalNoise(pointX * 0.12 + 50, pointZ * 0.17 + 50, 5, 3);
  const loose = 0.3 * smoothStep(0.5, 0.62, patch) * smoothStep(-60, -34, pointZ);
  return Math.max(bed * smoothStep(0.14, 0.4, patch), loose);
}

// Every leaf of the beds in one mesh. `places`: { groundHeight(x, z), poolLevel,
// poolShare(x, z) (1 in the middle of the lily pool), isRock(x, z) }.
export function makeLilies(THREE, { random, quality, places }) {
  const positions = [];
  const normals = [];
  const colours = [];
  const uvs = [];
  const indices = [];
  // One leaf lying at a place, turned and a little askew.
  function addLeaf(pointX, level, pointZ, radius, kind, light) {
    const turn = random() * FULL_TURN;
    const leanX = (random() - 0.5) * 0.12;
    const leanZ = (random() - 0.5) * 0.12;
    const cosine = Math.cos(turn) * radius;
    const sine = Math.sin(turn) * radius;
    const first = positions.length / 3;
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const outX = corner[0] * cosine - corner[1] * sine;
      const outZ = corner[0] * sine + corner[1] * cosine;
      positions.push(pointX + outX, level + Math.abs(outX * leanX + outZ * leanZ), pointZ + outZ);
      normals.push(leanX, 1, leanZ);
      colours.push(light, light, light * 0.96);
      uvs.push((kind + 0.01 + (corner[0] + 1) * 0.49) / 4, (corner[1] + 1) / 2);
    }
    indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  // Leaves over a stretch of water, as thick as `shareAt` says there.
  function addBed(count, box, level, shareAt) {
    let placed = 0;
    for (let tries = 0; tries < count * 9 && placed < count; tries += 1) {
      const pointX = box[0] + random() * (box[1] - box[0]);
      const pointZ = box[2] + random() * (box[3] - box[2]);
      if (random() > shareAt(pointX, pointZ) || places.isRock(pointX, pointZ) || places.groundHeight(pointX, pointZ) > level - 0.12) {
        continue;
      }
      placed += 1;
      const pick = random();
      if (pick < 0.08) {
        addLeaf(pointX, level + 0.025, pointZ, 0.6 + random() * 0.45, 3, 0.45 + random() * 0.3);
      } else if (pick < 0.44) {
        addLeaf(pointX, level + 0.03 + random() * 0.015, pointZ, 0.24 + random() * 0.2, 2, 0.5 + random() * 0.45);
      } else if (pick < 0.74) {
        addLeaf(pointX, level + 0.045 + random() * 0.02, pointZ, 0.22 + random() * 0.18, 1, 0.45 + random() * 0.5);
      } else {
        addLeaf(pointX, level + 0.065 + random() * 0.035, pointZ, 0.2 + random() * 0.2, 0, 0.5 + random() * 0.6);
      }
    }
  }
  addBed(countFor(quality, 2500, 1700, 1000), [4, 31, -31, 1.5], WATER_LEVEL, lakeShare);
  addBed(countFor(quality, 900, 480, 260), [-40, 60, -62, -8], WATER_LEVEL, lakeShare);
  addBed(countFor(quality, 2000, 1400, 850), [10, 34, 2.5, 22], places.poolLevel, function inPool(pointX, pointZ) {
    const patch = fractalNoise(pointX * 0.2 + 9, pointZ * 0.2 + 9, 43, 3);
    // Thickest where you come to the water, open in the middle.
    const near = smoothStep(27, 16, pointX);
    return Math.max(near * smoothStep(0.24, 0.42, patch), 0.35 * smoothStep(0.48, 0.6, patch));
  });
  // A few in the still pools along the road.
  addBed(countFor(quality, 700, 420, 100), [-30, 70, 14, 74], places.poolLevel, function inPools(pointX, pointZ) {
    return smoothStep(0.5, 0.6, fractalNoise(pointX * 0.17 + 29, pointZ * 0.17 + 29, 47, 3));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = layMist(new THREE.MeshLambertMaterial({ map: makeLeafTexture(THREE, quality, random), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }), "lilies");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-lilies";
  mesh.receiveShadow = true;
  return mesh;
}

// Puts away the lily leaves that Fishing scatters: flat many-sided ones that
// all lie at the height of the water. The beds above take their place.
export function putAwayLilies(THREE, pond) {
  const matrix = new THREE.Matrix4();
  pond.group.traverse(function look(object) {
    if (object.isInstancedMesh !== true || object.count < 20) {
      return;
    }
    let isAfloat = true;
    for (let index = 0; index < object.count; index += 1) {
      object.getMatrixAt(index, matrix);
      const above = matrix.elements[13] - WATER_LEVEL;
      if (above < 0.02 || above > 0.06) {
        isAfloat = false;
      }
    }
    if (isAfloat) {
      object.visible = false;
    }
  });
}

// Places along the waterline, for stones, twigs and tufts: `count` tries inside
// `box` [least x, most x, least z, most z]. `depthAt(x, z)` is how high the
// ground stands over the water there. Returns [{ x, z, depth }].
export function findWaterline(random, count, box, depthAt) {
  const found = [];
  for (let tries = 0; tries < count; tries += 1) {
    let pointX = box[0] + random() * (box[1] - box[0]);
    let pointZ = box[2] + random() * (box[3] - box[2]);
    let depth = depthAt(pointX, pointZ);
    // Walks up or down the slope until the water's edge is under its feet.
    for (let step = 0; step < 5 && Math.abs(depth) > 0.09; step += 1) {
      const slopeX = (depthAt(pointX + 0.5, pointZ) - depth) * 2;
      const slopeZ = (depthAt(pointX, pointZ + 0.5) - depth) * 2;
      const steep = slopeX * slopeX + slopeZ * slopeZ;
      if (steep < 0.0025) {
        break;
      }
      const stride = Math.min(3, Math.abs(depth) / Math.sqrt(steep)) * Math.sign(depth) / Math.sqrt(steep);
      pointX -= slopeX * stride;
      pointZ -= slopeZ * stride;
      depth = depthAt(pointX, pointZ);
    }
    if (Math.abs(depth) <= 0.14) {
      found.push({ x: pointX, z: pointZ, depth });
    }
  }
  return found;
}
