// Explore: the ground of the Bay of Drowned Wishes: the torn mudflat, the path
// along the cliff and what lies loose on them (see drowned-wishes-around.js).

import { countFor } from "../../fishing/scene-parts.js";
import { placeMany } from "../../fishing/scene-plants.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { makeMudShard } from "../../fishing/ponds/drowned-wishes-parts.js";
import { FIELD, LEDGE_PATH, PATH, WATER, awayFrom, awayFromCliff, grassAt, groundHeight } from "./drowned-wishes-around-plan.js";
import { blocksAt } from "./drowned-wishes-around-stone.js";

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

// Makes the ground. Returns { geometry, heightAt }: the height as it is drawn.
export async function makeGround(THREE, quality, breathe) {
  const fine = countFor(quality, 0.86, 1.3, 1.9);
  const xs = linesAlong(FIELD.left, FIELD.right, -30, 66, fine, 5);
  const zs = linesAlong(FIELD.far, FIELD.near, -76, 22, fine, 3.4);
  const heights = new Float32Array(xs.length * zs.length);
  const positions = new Float32Array(heights.length * 3);
  const marks = new Uint8Array(heights.length * 4);
  for (let row = 0; row < zs.length; row += 1) {
    for (let column = 0; column < xs.length; column += 1) {
      const pointX = xs[column];
      const pointZ = zs[row];
      const place = row * xs.length + column;
      let height = groundHeight(pointX, pointZ);
      const path = Math.min(awayFrom(PATH, pointX, pointZ), awayFrom(LEDGE_PATH, pointX, pointZ));
      const onPath = (1 - smoothStep(2.6, 5, path + (fractalNoise(pointX * 0.3 + 9, pointZ * 0.3 + 9, 821, 2) - 0.5) * 2.4)) * smoothStep(34, 14, pointZ);
      // The crust breaks into plates that stand up at one side.
      const crust = smoothStep(0.42, 0.62, fractalNoise(pointX * 0.045 + 60, pointZ * 0.06 + 60, 823, 2) + 0.16 * smoothStep(12, 2, Math.abs(height + 0.05) * 20)) * (1 - onPath) * smoothStep(-0.5, -0.1, height);
      height += crust * (blocksAt(pointX, pointZ * 1.25, 3.4, 2.6, 825) - 0.42) * 0.36;
      heights[place] = height;
      positions[place * 3] = pointX;
      positions[place * 3 + 1] = height;
      positions[place * 3 + 2] = pointZ;
      const streaks = smoothStep(10, 30, pointZ) * (1 - 0.5 * smoothStep(-20, -60, pointX));
      marks[place * 4] = 255 * onPath;
      marks[place * 4 + 1] = 255 * grassAt(pointX, pointZ);
      marks[place * 4 + 2] = 255 * streaks;
      marks[place * 4 + 3] = 255 * smoothStep(16, 4, awayFromCliff(pointX, pointZ));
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
  geometry.setAttribute("lit", new THREE.BufferAttribute(new Uint8Array(heights.length * 4), 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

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
  return { geometry, heightAt };
}

// Lays the loose things on the ground: slabs of torn crust round the pools, and
// grass along the path, on the ledges and at the cliff's foot. `isFree(x, z)`
// says whether no rock stands there. Returns the grass's mesh.
export async function addLoose(THREE, { group, random, quality, ground, materials, isFree, breathe }) {
  const shards = [];
  for (let index = 0; index < countFor(quality, 2200, 700, 220); index += 1) {
    const pointX = -46 + random() * 112;
    const pointZ = 20 - random() * 108;
    const height = ground.heightAt(pointX, pointZ);
    const isTorn = fractalNoise(pointX * 0.09 + 60, pointZ * 0.12 + 60, 829, 2) > 0.5;
    if (!isTorn || height < WATER - 0.16 || height > 0.75 || awayFrom(PATH, pointX, pointZ) < 5 || !isFree(pointX, pointZ)) {
      continue;
    }
    const size = 0.35 + random() * random() * 0.95;
    const tone = 0.7 + random() * 0.6;
    shards.push({ x: pointX, y: height - 0.05, z: pointZ, sx: size, sy: size * (0.07 + 0.09 * random()), sz: size, rotation: random() * 6.3, colour: new THREE.Color().setRGB(0.36 * tone, 0.235 * tone, 0.20 * tone) });
  }
  await breathe();
  placeMany(THREE, group, makeMudShard(THREE, random), materials.loose, shards).name = "around-shards";

  // The spiky dark balls that lie about on the sand.
  const balls = [];
  for (const spot of [[-15.5, -24], [27, -36], [-34, -12], [18, 8], [-8, 34], [41, -118], [-24, -72]]) {
    balls.push({ x: spot[0], y: ground.heightAt(spot[0], spot[1]) + 0.42, z: spot[1], sx: 0.62 + random() * 0.3, sy: 0.6 + random() * 0.2, sz: 0.62 + random() * 0.3, rotation: random() * 6.3, colour: new THREE.Color().setRGB(0.05, 0.026, 0.028) });
  }
  placeMany(THREE, group, makeSpikyBall(THREE, random), materials.loose, balls).name = "around-balls";

  const tufts = [];
  const wanted = countFor(quality, 7600, 4000, 1100);
  for (let index = 0; index < wanted * 5 && tufts.length < wanted; index += 1) {
    const pointX = 18 + random() * 68;
    const pointZ = 26 - random() * 188;
    if (random() > grassAt(pointX, pointZ) || !isFree(pointX, pointZ)) {
      continue;
    }
    const size = 0.2 + random() * random() * 0.5;
    const warm = random();
    tufts.push({ x: pointX, y: ground.heightAt(pointX, pointZ) - 0.03, z: pointZ, sx: 0.5 + size * 1.6, sy: size, sz: 0.5 + size * 1.6, rotation: random() * 6.3, tiltX: (random() - 0.5) * 0.3, colour: new THREE.Color().setRGB(1.5 + warm * 1.1, 1.45 + warm * 0.6, 1.1) });
    if (index % 200 === 0) {
      await breathe();
    }
  }
  const tuft = makeTuftCards(THREE, "#2a2410", "#7a6f34");
  const grass = placeMany(THREE, group, tuft, materials.grass, tufts);
  grass.name = "around-grass";
  await breathe();
  return grass;
}

// A tuft: three upright cards that cross, 1 metre wide and high, dark at the
// root and light at the tips.
export function makeTuftCards(THREE, rootColour, tipColour) {
  const positions = [];
  const normals = [];
  const places = [];
  const colours = [];
  const indices = [];
  const root = new THREE.Color(rootColour);
  const tip = new THREE.Color(tipColour);
  for (let card = 0; card < 3; card += 1) {
    const angle = (card / 3) * Math.PI + 0.3;
    const wayX = Math.cos(angle);
    const wayZ = Math.sin(angle);
    const first = positions.length / 3;
    for (const [side, up] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) {
      // The tips lean away from the middle of the tuft.
      const lean = up * (0.16 - 0.1 * card);
      positions.push(wayX * side - wayZ * lean, up, wayZ * side + wayX * lean);
      normals.push(0, 1, 0);
      places.push(side + 0.5, up);
      const colour = root.clone().lerp(tip, up);
      colours.push(colour.r, colour.g, colour.b);
    }
    indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(places), 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colours), 3));
  geometry.setIndex(indices);
  return geometry;
}

// A dark ball of short blunt spikes, about 1 metre across.
function makeSpikyBall(THREE, random) {
  const ball = new THREE.IcosahedronGeometry(0.72, 2);
  const position = ball.getAttribute("position");
  const colours = new Float32Array(position.count * 3);
  const reaches = new Map();
  for (let index = 0; index < position.count; index += 1) {
    const key = position.getX(index).toFixed(2) + position.getY(index).toFixed(2) + position.getZ(index).toFixed(2);
    if (!reaches.has(key)) {
      let reach = 0.72 + random() * 0.14;
      if (random() < 0.42) {
        reach = 1.05 + random() * 0.3;
      }
      reaches.set(key, reach);
    }
    const reach = reaches.get(key);
    position.setXYZ(index, position.getX(index) * reach, position.getY(index) * reach, position.getZ(index) * reach);
    colours.fill(0.25 + reach * reach, index * 3, index * 3 + 3);
  }
  ball.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  ball.deleteAttribute("uv");
  ball.computeVertexNormals();
  return ball;
}
