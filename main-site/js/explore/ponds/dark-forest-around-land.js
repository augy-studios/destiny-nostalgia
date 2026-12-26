// Explore: the ground of the Dark Forest as it is drawn (see dark-forest-around.js).

import { countFor } from "../../fishing/scene-parts.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { CLEARING, FIELD, GLADE, PATH, STREAM, WATER, awayFrom, barAway, groundHeight, marshAway, woodShare } from "./dark-forest-around-plan.js";

// Grid lines from one end to the other: `fine` apart inside [from, to], wider
// and wider outside.
function linesAlong(least, most, from, to, fine, widest) {
  const lines = [from];
  while (lines[lines.length - 1] < to) {
    lines.push(lines[lines.length - 1] + fine);
  }
  let step = fine;
  while (lines[lines.length - 1] < most) {
    step = Math.min(widest, step * 1.12);
    lines.push(Math.min(most, lines[lines.length - 1] + step));
  }
  step = fine;
  while (lines[0] > least) {
    step = Math.min(widest, step * 1.12);
    lines.unshift(Math.max(least, lines[0] - step));
  }
  return lines;
}

// Which grid line lies just before a place.
function lineBefore(lines, value) {
  let low = 0;
  let high = lines.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (lines[middle] <= value) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

// What grows and lies at a place, for the ground's shader.
function markAt(pointX, pointZ, height) {
  const away = marshAway(pointX, pointZ);
  const clearing = Math.hypot((pointX - CLEARING.x) / CLEARING.wide, (pointZ - CLEARING.z) / CLEARING.deep);
  const path = awayFrom(PATH, pointX, pointZ);
  const stream = awayFrom(STREAM, pointX, pointZ);
  let grass = 0.42 + 0.7 * (fractalNoise(pointX * 0.09 + 50, pointZ * 0.09 + 50, 661, 2) - 0.5);
  grass = Math.max(grass, 0.95 * smoothStep(-0.5, 0.6, away) * smoothStep(9, 4, away));
  grass = Math.max(grass, 0.8 * smoothStep(1.2, 0.7, clearing));
  grass = Math.max(grass, smoothStep(15, 9, Math.hypot((pointX - GLADE.x) * 0.55, pointZ - GLADE.z)));
  grass *= smoothStep(-0.5, 2.4, barAway(pointX, pointZ));
  const trodden = smoothStep(2.4, 0.7, path + (fractalNoise(pointX * 0.3, pointZ * 0.3, 663, 2) - 0.5) * 2);
  const rock = smoothStep(9, 3, stream) * smoothStep(8, 24, pointZ) * smoothStep(0.4, 1.6, height);
  // Little light comes down between the trees.
  const open = 0.98 - 0.36 * woodShare(pointX, pointZ);
  return [255 * Math.max(0, grass * (1 - 0.7 * trodden)), 255 * rock, 255 * trodden, 255 * open];
}

// Makes the ground. Returns { geometry, heightAt }: the height as it is drawn.
export async function makeGround(THREE, quality, breathe) {
  const fine = countFor(quality, 0.82, 1.25, 2.4);
  const widest = countFor(quality, 3.2, 5.4, 9);
  const xs = linesAlong(FIELD.left, FIELD.right, -42, 34, fine, widest);
  const zs = linesAlong(FIELD.far, FIELD.near, -46, 74, fine, widest);
  const heights = new Float32Array(xs.length * zs.length);
  const positions = new Float32Array(heights.length * 3);
  const marks = new Uint8Array(heights.length * 4);
  for (let row = 0; row < zs.length; row += 1) {
    for (let column = 0; column < xs.length; column += 1) {
      const place = row * xs.length + column;
      const height = groundHeight(xs[column], zs[row]);
      heights[place] = height;
      positions.set([xs[column], height, zs[row]], place * 3);
      marks.set(markAt(xs[column], zs[row], height), place * 4);
    }
    await breathe();
  }
  const indices = [];
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let column = 0; column < xs.length - 1; column += 1) {
      const here = row * xs.length + column;
      indices.push(here, here + xs.length, here + 1, here + 1, here + xs.length, here + xs.length + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("mark", new THREE.BufferAttribute(marks, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  await breathe();

  // The height of the ground as it is drawn; deep down outside the field.
  function heightAt(pointX, pointZ) {
    if (pointX < FIELD.left || pointX > FIELD.right || pointZ < FIELD.far || pointZ > FIELD.near) {
      return -3;
    }
    const column = lineBefore(xs, pointX);
    const row = lineBefore(zs, pointZ);
    const shareX = (pointX - xs[column]) / (xs[column + 1] - xs[column]);
    const shareZ = (pointZ - zs[row]) / (zs[row + 1] - zs[row]);
    const place = row * xs.length + column;
    if (shareX + shareZ <= 1) {
      return heights[place] + (heights[place + 1] - heights[place]) * shareX + (heights[place + xs.length] - heights[place]) * shareZ;
    }
    const corner = heights[place + xs.length + 1];
    return corner + (heights[place + xs.length] - corner) * (1 - shareX) + (heights[place + 1] - corner) * (1 - shareZ);
  }
  return { geometry, heightAt, xs, zs, isWet(pointX, pointZ) { return heightAt(pointX, pointZ) < WATER + 0.04; } };
}
