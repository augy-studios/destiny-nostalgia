// Explore: how much light gets where in the Tower of Destiny 2. While the place loads,
// all that is built is put into a grid of cells of one metre. Each cell in the open next
// to something then looks up for the sky and across to every lamp near it, so that rooms
// get darker the deeper they are, corners stay dim, and each lantern makes its own pool of
// light that stops at the walls. The shades read all of it with one look.
import { GRID, LAMP_MOST } from "./tower-two-plan.js";
import { KINDS } from "./tower-two-shades.js";

// What light goes through, and how much of a cell it fills all the same.
const THIN = {
  [KINDS.lamp]: 0, [KINDS.leaf]: 0.22, [KINDS.net]: 0.1, [KINDS.mesh]: 0.1, [KINDS.frond]: 0.05, [KINDS.lattice]: 0.25, [KINDS.strands]: 0.5, [KINDS.glass]: 0.25, [KINDS.cloth]: 0.4, [KINDS.bloom]: 0, [KINDS.ivy]: 0, [KINDS.trellis]: 0.4, [KINDS.bazaarFretwork]: 0.4, [KINDS.flower]: 0, [KINDS.batik]: 0.62, [KINDS.zigzag]: 0.7,
};
// How far apart the places are at which a face is put into the grid.
const GRAIN = 0.55;
const FAINT = 0.04;

// The ways up to the sky, evenly spread over the half above, with how much each counts.
const UP_WAYS = [];
for (const [height, count, share, turn] of [[0.97, 1, 1, 0], [0.76, 4, 0.8, 0.4], [0.42, 6, 0.5, 0], [0.14, 5, 0.22, 0.2]]) {
  for (let index = 0; index < count; index += 1) {
    const angle = turn + (index / count) * Math.PI * 2;
    const wide = Math.sqrt(1 - height * height);
    UP_WAYS.push([Math.cos(angle) * wide, height, Math.sin(angle) * wide, share]);
  }
}
const UP_WHOLE = UP_WAYS.reduce((sum, way) => {
  return sum + way[3];
}, 0);

// Makes the grid. Give it every piece with add(), then call finish() with all lamps.
export function createLightGrid() {
  const [wide, high, deep] = GRID.count;
  const [left, low, back] = GRID.from;
  const total = wide * high * deep;
  // How much of its cell is filled: 0 to 1.
  const filled = new Float32Array(total);
  const alongZ = wide * high;

  // Puts one piece into the grid, face by face. The welder makes faces of four corners.
  function add(geometry) {
    const places = geometry.getAttribute("position").array;
    const kinds = geometry.getAttribute("facing").array;
    const corners = geometry.getIndex().array;
    for (let index = 0; index < corners.length; index += 6) {
      const first = corners[index];
      let share = THIN[kinds[first * 4 + 3]];
      if (share === undefined) {
        share = 1;
      }
      if (share === 0) {
        continue;
      }
      const [a, b, c, d] = [first * 3, corners[index + 1] * 3, corners[index + 2] * 3, corners[index + 5] * 3];
      const alongs = Math.max(Math.hypot(places[b] - places[a], places[b + 1] - places[a + 1], places[b + 2] - places[a + 2]), Math.hypot(places[c] - places[d], places[c + 1] - places[d + 1], places[c + 2] - places[d + 2]));
      const ups = Math.max(Math.hypot(places[d] - places[a], places[d + 1] - places[a + 1], places[d + 2] - places[a + 2]), Math.hypot(places[c] - places[b], places[c + 1] - places[b + 1], places[c + 2] - places[b + 2]));
      const [columns, rows] = [Math.ceil(alongs / GRAIN), Math.ceil(ups / GRAIN)];
      if (columns === 0 || rows === 0 || columns * rows > 90000) {
        continue;
      }
      const amount = (alongs * ups * share * 1.5) / (columns * rows);
      for (let row = 0; row < rows; row += 1) {
        const up = (row + 0.5) / rows;
        for (let column = 0; column < columns; column += 1) {
          const along = (column + 0.5) / columns;
          const [one, two, three, four] = [(1 - along) * (1 - up), along * (1 - up), along * up, (1 - along) * up];
          const x = Math.floor(places[a] * one + places[b] * two + places[c] * three + places[d] * four - left);
          const y = Math.floor(places[a + 1] * one + places[b + 1] * two + places[c + 1] * three + places[d + 1] * four - low);
          const z = Math.floor(places[a + 2] * one + places[b + 2] * two + places[c + 2] * three + places[d + 2] * four - back);
          if (x >= 0 && x < wide && y >= 0 && y < high && z >= 0 && z < deep) {
            filled[x + y * wide + z * alongZ] += amount;
          }
        }
      }
    }
  }

  // How much light is left after going from a place (in cells) this way so far. The first
  // and the last bit don't count, because a lamp hangs on something.
  function passes(x, y, z, wayX, wayY, wayZ, far) {
    let left2 = 1;
    for (let step = 1; step < far; step += 1) {
      const [atX, atY, atZ] = [Math.floor(x + wayX * step), Math.floor(y + wayY * step), Math.floor(z + wayZ * step)];
      if (atX < 0 || atX >= wide || atY < 0 || atY >= high || atZ < 0 || atZ >= deep) {
        return left2;
      }
      left2 *= 1 - filled[atX + atY * wide + atZ * alongZ];
      if (left2 < FAINT) {
        return 0;
      }
    }
    return left2;
  }

  // Works out all light. `lamps` are rows of { at, reach, colour, strength }. `skySteps`
  // is how far one looks for the sky. Resolves to a picture with depth for the shades: the
  // root of the lamps' light, and the root of how much of the sky is seen.
  async function finish(THREE, lamps, skySteps, rest) {
    for (let index = 0; index < total; index += 1) {
      filled[index] = Math.min(filled[index], 1);
    }
    // The cells that touch something: only their light is ever seen.
    const near = [];
    for (let z = 1; z < deep - 1; z += 1) {
      for (let y = 1; y < high - 1; y += 1) {
        for (let x = 1; x < wide - 1; x += 1) {
          const index = x + y * wide + z * alongZ;
          if (filled[index] > 0.85) {
            continue;
          }
          const most = Math.max(filled[index], filled[index - 1], filled[index + 1], filled[index - wide], filled[index + wide], filled[index - alongZ], filled[index + alongZ], filled[index - wide - 1], filled[index - wide + 1], filled[index - wide - alongZ], filled[index - wide + alongZ]);
          if (most > 0.25) {
            near.push(index);
          }
        }
      }
    }
    await rest();
    const sky = new Float32Array(total).fill(-1);
    for (let turn = 0; turn < near.length; turn += 1) {
      const index = near[turn];
      const z = Math.floor(index / alongZ);
      const y = Math.floor((index - z * alongZ) / wide);
      const x = index - z * alongZ - y * wide;
      let sum = 0;
      for (const [wayX, wayY, wayZ, share] of UP_WAYS) {
        sum += share * passes(x + 0.5, y + 0.5, z + 0.5, wayX, wayY, wayZ, skySteps);
      }
      sky[index] = sum / UP_WHOLE;
      if (turn % 60000 === 59999) {
        await rest();
      }
    }
    await rest();
    // Light that bounces about: cells in the open share some of theirs with each other.
    const beside = [-1, 1, -wide, wide, -alongZ, alongZ];
    for (let round = 0; round < 3; round += 1) {
      const before = sky.slice();
      for (const index of near) {
        let sum = 0;
        let count = 0;
        for (const step of beside) {
          const other = before[index + step];
          if (other !== undefined && other >= 0) {
            sum += other;
            count += 1;
          }
        }
        if (count > 0) {
          sky[index] = Math.max(before[index], before[index] * 0.72 + (sum / count) * 0.24);
        }
      }
    }
    await rest();

    const light = new Float32Array(total * 3);
    for (const { at, reach, colour, strength } of lamps) {
      const [atX, atY, atZ] = [at[0] - left, at[1] - low, at[2] - back];
      const [fromX, toX] = [Math.max(1, Math.floor(atX - reach)), Math.min(wide - 2, Math.ceil(atX + reach))];
      const [fromY, toY] = [Math.max(1, Math.floor(atY - reach)), Math.min(high - 2, Math.ceil(atY + reach))];
      const [fromZ, toZ] = [Math.max(1, Math.floor(atZ - reach)), Math.min(deep - 2, Math.ceil(atZ + reach))];
      for (let z = fromZ; z <= toZ; z += 1) {
        for (let y = fromY; y <= toY; y += 1) {
          for (let x = fromX; x <= toX; x += 1) {
            const index = x + y * wide + z * alongZ;
            if (sky[index] < 0) {
              continue;
            }
            const [wayX, wayY, wayZ] = [atX - x - 0.5, atY - y - 0.5, atZ - z - 0.5];
            const far2 = wayX * wayX + wayY * wayY + wayZ * wayZ;
            const edge = 1 - far2 / (reach * reach);
            if (edge <= 0) {
              continue;
            }
            const far = Math.sqrt(far2);
            const most = (strength * edge * edge) / (1 + far2 * 0.07);
            const amount = most * passes(x + 0.5, y + 0.5, z + 0.5, wayX / Math.max(far, 0.01), wayY / Math.max(far, 0.01), wayZ / Math.max(far, 0.01), far - 0.8);
            light[index * 3] += colour[0] * amount;
            light[index * 3 + 1] += colour[1] * amount;
            light[index * 3 + 2] += colour[2] * amount;
          }
        }
      }
    }
    await rest();

    // What is left takes the middle of the cells beside it: a little of it inside walls,
    // all of it out in the open.
    const data = new Uint8Array(total * 4);
    function put(index, share, red, green, blue, seen) {
      data[index * 4] = Math.min(255, Math.sqrt((red * share) / LAMP_MOST) * 255);
      data[index * 4 + 1] = Math.min(255, Math.sqrt((green * share) / LAMP_MOST) * 255);
      data[index * 4 + 2] = Math.min(255, Math.sqrt((blue * share) / LAMP_MOST) * 255);
      data[index * 4 + 3] = Math.min(255, Math.sqrt(seen * share) * 255);
    }
    for (let index = 0; index < total; index += 1) {
      if (sky[index] >= 0) {
        put(index, 1, light[index * 3], light[index * 3 + 1], light[index * 3 + 2], sky[index]);
        continue;
      }
      let count = 0;
      const sums = [0, 0, 0, 0];
      for (const step of beside) {
        const other = index + step;
        if (other >= 0 && other < total && sky[other] >= 0) {
          sums[0] += light[other * 3];
          sums[1] += light[other * 3 + 1];
          sums[2] += light[other * 3 + 2];
          sums[3] += sky[other];
          count += 1;
        }
      }
      let share = 1;
      if (filled[index] > 0.85) {
        share = 0.4;
      }
      if (count > 0) {
        put(index, share, sums[0] / count, sums[1] / count, sums[2] / count, sums[3] / count);
      } else if (filled[index] < 0.5) {
        data[index * 4 + 3] = 255;
      }
    }
    // The site's small copy of three.js has no picture with depth by name. This is one.
    const picture = new THREE.CanvasTexture({ data, width: wide, height: high, depth: deep });
    picture.isCanvasTexture = false;
    picture.isData3DTexture = true;
    picture.wrapR = THREE.ClampToEdgeWrapping;
    picture.minFilter = THREE.LinearFilter;
    picture.magFilter = THREE.LinearFilter;
    picture.generateMipmaps = false;
    picture.flipY = false;
    picture.unpackAlignment = 1;
    picture.needsUpdate = true;
    return picture;
  }

  return { add, finish };
}
