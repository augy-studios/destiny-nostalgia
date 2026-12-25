// Explore: where the sun gets to in the Bay of Drowned Wishes, worked out once
// while the place is built (see drowned-wishes-around.js). A map from above
// holds how high the rock stands everywhere; from each point one walks toward
// the sun and looks whether anything stands higher than the ray.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { FIELD, SUN_WAY } from "./drowned-wishes-around-plan.js";

const BOUNDS = { left: -112, right: 178, far: -236, near: 132 };
const WIDTH = BOUNDS.right - BOUNDS.left;
const DEPTH = BOUNDS.near - BOUNDS.far;
const HIGHEST = 82;
const LEVEL_WAY = Math.hypot(SUN_WAY[0], SUN_WAY[2]);
const RISE = SUN_WAY[1] / LEVEL_WAY;
const WAY_X = SUN_WAY[0] / LEVEL_WAY;
const WAY_Z = SUN_WAY[2] / LEVEL_WAY;

// Makes the map from the solid bodies: rows of [positions, indices].
export async function makeShade(bodies, breathe) {
  const tops = new Float32Array(WIDTH * DEPTH).fill(-50);
  // Crowns of trees let some light through: lowest, highest and how thick.
  const crownLow = new Float32Array(WIDTH * DEPTH).fill(99);
  const crownHigh = new Float32Array(WIDTH * DEPTH).fill(-99);

  // Marks one triangle on the map.
  function markTriangle(positions, first, second, third) {
    const ax = positions[first * 3] - BOUNDS.left;
    const az = positions[first * 3 + 2] - BOUNDS.far;
    const bx = positions[second * 3] - BOUNDS.left;
    const bz = positions[second * 3 + 2] - BOUNDS.far;
    const cx = positions[third * 3] - BOUNDS.left;
    const cz = positions[third * 3 + 2] - BOUNDS.far;
    const ay = positions[first * 3 + 1];
    const by = positions[second * 3 + 1];
    const cy = positions[third * 3 + 1];
    const longest = Math.max(Math.hypot(ax - bx, az - bz), Math.hypot(bx - cx, bz - cz), Math.hypot(cx - ax, cz - az));
    const steps = Math.min(40, Math.max(1, Math.ceil(longest * 1.6)));
    for (let along = 0; along <= steps; along += 1) {
      for (let across = 0; across <= steps - along; across += 1) {
        const shareB = along / steps;
        const shareC = across / steps;
        const shareA = 1 - shareB - shareC;
        const column = Math.floor(ax * shareA + bx * shareB + cx * shareC);
        const row = Math.floor(az * shareA + bz * shareB + cz * shareC);
        if (column >= 0 && row >= 0 && column < WIDTH && row < DEPTH) {
          const place = row * WIDTH + column;
          tops[place] = Math.max(tops[place], ay * shareA + by * shareB + cy * shareC);
        }
      }
    }
  }

  for (const [positions, indices] of bodies) {
    for (let index = 0; index < indices.length; index += 3) {
      markTriangle(positions, indices[index], indices[index + 1], indices[index + 2]);
    }
    await breathe();
  }

  // Adds a clump of leaves round a place.
  function addCrown(pointX, pointY, pointZ, wide, tall) {
    const reach = Math.ceil(wide);
    for (let offX = -reach; offX <= reach; offX += 1) {
      for (let offZ = -reach; offZ <= reach; offZ += 1) {
        const column = Math.floor(pointX + offX - BOUNDS.left);
        const row = Math.floor(pointZ + offZ - BOUNDS.far);
        if (Math.hypot(offX, offZ) > wide || column < 0 || row < 0 || column >= WIDTH || row >= DEPTH) {
          continue;
        }
        const place = row * WIDTH + column;
        crownLow[place] = Math.min(crownLow[place], pointY - tall);
        crownHigh[place] = Math.max(crownHigh[place], pointY + tall);
      }
    }
  }

  // The highest rock at a place, blended between the map's squares.
  function topAt(pointX, pointZ) {
    const placeX = pointX - BOUNDS.left - 0.5;
    const placeZ = pointZ - BOUNDS.far - 0.5;
    const column = Math.floor(placeX);
    const row = Math.floor(placeZ);
    if (column < 0 || row < 0 || column >= WIDTH - 1 || row >= DEPTH - 1) {
      return -50;
    }
    const shareX = placeX - column;
    const shareZ = placeZ - row;
    const place = row * WIDTH + column;
    const back = tops[place] + (tops[place + 1] - tops[place]) * shareX;
    const front = tops[place + WIDTH] + (tops[place + WIDTH + 1] - tops[place + WIDTH]) * shareX;
    return back + (front - back) * shareZ;
  }

  // How much of the sun reaches a point, 0 to 1.
  function sunAt(pointX, pointY, pointZ, startAway) {
    let light = 1;
    let leaves = 0;
    let away = startAway;
    while (light > 0.02) {
      const height = pointY + away * RISE;
      if (height > HIGHEST) {
        break;
      }
      const placeX = pointX + WAY_X * away;
      const placeZ = pointZ + WAY_Z * away;
      const top = topAt(placeX, placeZ);
      light = Math.min(light, smoothStep(-0.5, 0.5, (height - top) / (0.35 + away * 0.022)));
      const column = Math.floor(placeX - BOUNDS.left);
      const row = Math.floor(placeZ - BOUNDS.far);
      if (column >= 0 && row >= 0 && column < WIDTH && row < DEPTH) {
        const place = row * WIDTH + column;
        if (height > crownLow[place] && height < crownHigh[place]) {
          leaves += 1;
        }
      }
      away += 0.9 + away * 0.012;
    }
    if (leaves > 0) {
      const gaps = fractalNoise(pointX * 0.9 + pointY * 0.4 + 30, pointZ * 0.9 + 30, 877, 2);
      light *= Math.max(1 - Math.min(1, leaves * 0.34), smoothStep(0.52, 0.66, gaps) * 0.8);
    }
    return light;
  }

  // How much of the sky one sees from a place on the ground, 0 to 1.
  function openAt(pointX, pointY, pointZ) {
    let closed = 0;
    for (let way = 0; way < 8; way += 1) {
      const angle = (way / 8) * Math.PI * 2;
      let steepest = 0;
      for (const away of [1.6, 4, 9, 20]) {
        steepest = Math.max(steepest, (topAt(pointX + Math.cos(angle) * away, pointZ + Math.sin(angle) * away) - pointY) / away);
      }
      closed += steepest / Math.sqrt(1 + steepest * steepest) / 8;
    }
    return 1 - 0.86 * closed;
  }
  return { sunAt, openAt, topAt, addCrown };
}

// Writes the sun into every corner of a geometry with `mark` numbers.
export async function lightUp(THREE, geometry, shade, breathe, away = 1.3) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const lit = new Uint8Array(position.count * 4);
  for (let index = 0; index < position.count; index += 1) {
    const toward = normal.getX(index) * SUN_WAY[0] + normal.getY(index) * SUN_WAY[1] + normal.getZ(index) * SUN_WAY[2];
    if (toward > -0.25) {
      lit[index * 4] = Math.round(255 * shade.sunAt(position.getX(index) + normal.getX(index) * away, position.getY(index) + normal.getY(index) * away, position.getZ(index) + normal.getZ(index) * away, 0.6));
    }
    if (index % 1500 === 0) {
      await breathe();
    }
  }
  geometry.setAttribute("lit", new THREE.BufferAttribute(lit, 4));
  const mark = geometry.getAttribute("mark");
  const bytes = new Uint8Array(position.count * 4);
  for (let index = 0; index < position.count; index += 1) {
    bytes[index * 4] = mark.getX(index);
    bytes[index * 4 + 1] = Math.max(0, Math.min(255, mark.getY(index) * 128));
    bytes[index * 4 + 2] = Math.max(0, Math.min(255, mark.getZ(index) * 255));
    bytes[index * 4 + 3] = Math.max(0, Math.min(255, mark.getW(index) * 255));
  }
  geometry.setAttribute("mark", new THREE.BufferAttribute(bytes, 4));
  return geometry;
}

// Paints the picture of light and shade that lies on the ground.
export async function paintGroundLight(THREE, shade, heightAt, size, breathe) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  const picture = pen.createImageData(size, size);
  const coarse = Math.ceil(size / 4) + 1;
  const open = new Float32Array(coarse * coarse);
  for (let row = 0; row < coarse; row += 1) {
    for (let column = 0; column < coarse; column += 1) {
      const pointX = FIELD.left + ((column * 4) / size) * (FIELD.right - FIELD.left);
      const pointZ = FIELD.far + ((row * 4) / size) * (FIELD.near - FIELD.far);
      open[row * coarse + column] = shade.openAt(pointX, heightAt(pointX, pointZ), pointZ);
    }
    await breathe();
  }
  for (let row = 0; row < size; row += 1) {
    const pointZ = FIELD.far + ((row + 0.5) / size) * (FIELD.near - FIELD.far);
    for (let column = 0; column < size; column += 1) {
      const pointX = FIELD.left + ((column + 0.5) / size) * (FIELD.right - FIELD.left);
      const place = (row * size + column) * 4;
      const coarseX = Math.min(coarse - 2, column / 4);
      const coarseZ = Math.min(coarse - 2, row / 4);
      const left = Math.floor(coarseX);
      const top = Math.floor(coarseZ);
      const shareX = coarseX - left;
      const shareZ = coarseZ - top;
      const start = top * coarse + left;
      const sky = (open[start] * (1 - shareX) + open[start + 1] * shareX) * (1 - shareZ) + (open[start + coarse] * (1 - shareX) + open[start + coarse + 1] * shareX) * shareZ;
      picture.data[place] = Math.round(255 * shade.sunAt(pointX, heightAt(pointX, pointZ) + 0.25, pointZ, 0.5));
      picture.data[place + 1] = Math.round(255 * Math.max(0, sky));
      picture.data[place + 3] = 255;
    }
    if (row % 4 === 0) {
      await breathe();
    }
  }
  pen.putImageData(picture, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.anisotropy = 4;
  return texture;
}
