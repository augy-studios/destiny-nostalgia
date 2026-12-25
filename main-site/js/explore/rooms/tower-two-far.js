// Explore: what lies round the Tower of Destiny 2: the Last City far below within its
// great round wall, the mountains outside, and the Traveler, cracked open, with its
// shards. They share one material, which tells them apart by their kind: 0 land,
// 1 mountains, 2 buildings, 3 the Traveler, 4 its shards.
import { LEVELS, TRAVELER, WALL } from "./tower-two-plan.js";
import { add, chanceAt, cross, unitOf } from "./spacewalk-welder.js";

// How many steps round and outwards the mountains have.
const RANGES = { 2: [440, 40], 1: [320, 30], 0: [170, 16] };
// The wall close to the Tower is built in tower-two-wall.js, up to this angle.
export const NEAR_WALL = 0.2;

function soft(value) {
  return value * value * (3 - 2 * value);
}

// Smooth hills over the land, from 0 to 1.
function hillAt(x, z, seed) {
  const [cellX, cellZ] = [Math.floor(x), Math.floor(z)];
  const [shareX, shareZ] = [soft(x - cellX), soft(z - cellZ)];
  const near = chanceAt(cellX, cellZ, seed) * (1 - shareX) + chanceAt(cellX + 1, cellZ, seed) * shareX;
  const next = chanceAt(cellX, cellZ + 1, seed) * (1 - shareX) + chanceAt(cellX + 1, cellZ + 1, seed) * shareX;
  return near * (1 - shareZ) + next * shareZ;
}

// Sharp ridges, from 0 to 1.
function ridgeAt(x, z) {
  let [sum, share, size, before] = [0, 0.54, 1, 1];
  for (let layer = 0; layer < 6; layer += 1) {
    const ridge = 1 - Math.abs(hillAt(x * size + layer * 13.7, z * size - layer * 7.1, layer + 2) * 2 - 1);
    sum += ridge * ridge * share * before;
    before = 0.35 + 0.65 * ridge;
    share *= 0.5;
    size *= 2.07;
  }
  return sum;
}

// The height of the land at a place, measured from the middle of the City. Behind the
// Tower the mountains are close and high, and beyond the City they are far and low.
function landAt(x, z) {
  const far = Math.hypot(x, z);
  const start = WALL.radius + 260;
  const rise = Math.max(0, Math.min(1, (far - start) / 2600));
  if (rise === 0) {
    return LEVELS.ground - 12;
  }
  const behind = 0.5 - 0.5 * (z / far);
  const tall = 620 + 1500 * behind ** 1.4;
  return LEVELS.ground - 12 + ridgeAt(x / 2100 + 5.3, z / 2100 - 2.2) * tall * rise ** 0.85 * 1.3;
}

// Puts together the far mesh. `detail` is that of the welder.
export function makeFar(THREE, detail) {
  const positions = [];
  const facings = [];
  const paints = [];
  const corners = [];
  function corner(place, facing, kind, colour) {
    positions.push(place[0], place[1], place[2]);
    facings.push(Math.round(facing[0] * 127), Math.round(facing[1] * 127), Math.round(facing[2] * 127), kind);
    paints.push(...colour.map((value) => {
      return Math.round(value * 255);
    }), 255);
    return positions.length / 3 - 1;
  }
  // A flat piece with its corners once round, seen from the side it faces.
  function face(places, facing, kind, colour) {
    const around = cross(add(places[1], places[0], -1), add(places[2], places[0], -1));
    const start = positions.length / 3;
    for (const place of places) {
      corner(place, facing, kind, colour);
    }
    if (around[0] * facing[0] + around[1] * facing[1] + around[2] * facing[2] > 0) {
      corners.push(start, start + 1, start + 2, start, start + 2, start + 3);
    } else {
      corners.push(start, start + 2, start + 1, start, start + 3, start + 2);
    }
  }

  // The land, a wide flat round.
  const white = [1, 1, 1];
  const middle = corner([0, LEVELS.ground, WALL.z], [0, 1, 0], 0, white);
  const sides = 48;
  for (const radius of [1700, 9000]) {
    for (let index = 0; index < sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      corner([Math.cos(angle) * radius, LEVELS.ground, WALL.z + Math.sin(angle) * radius], [0, 1, 0], 0, white);
    }
  }
  for (let index = 0; index < sides; index += 1) {
    const next = (index + 1) % sides;
    const [one, two] = [middle + 1 + index, middle + 1 + next];
    corners.push(middle, two, one, one, two, two + sides, one, two + sides, one + sides);
  }

  // The mountains, in rings that grow wider.
  const [round, deep] = RANGES[detail];
  const first = positions.length / 3;
  for (let step = 0; step <= deep; step += 1) {
    const far = (WALL.radius + 200) * (3.6 ** (step / deep));
    for (let index = 0; index < round; index += 1) {
      const angle = (index / round) * Math.PI * 2;
      const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
      const size = far * 0.011;
      const slopeX = landAt(x + size, z) - landAt(x - size, z);
      const slopeZ = landAt(x, z + size) - landAt(x, z - size);
      corner([x, landAt(x, z), z + WALL.z], unitOf([-slopeX, size * 2, -slopeZ]), 1, white);
      if (step < deep) {
        const next = (index + 1) % round;
        const [one, two] = [first + step * round + index, first + step * round + next];
        corners.push(one, two, two + round, one, two + round, one + round);
      }
    }
  }

  // A building with straight walls that may grow narrower to its top.
  function building(x, z, [wide, long], [low, top], colour, narrow = 1, turn = 0) {
    const [right, back] = [[Math.cos(turn), Math.sin(turn)], [-Math.sin(turn), Math.cos(turn)]];
    const at = (one, two, y, share) => {
      return [x + (right[0] * one * wide + back[0] * two * long) * share, y, z + (right[1] * one * wide + back[1] * two * long) * share];
    };
    for (const [one, two, three, four] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      const way = [(one + three) / 2, (two + four) / 2];
      face([at(one, two, low, 1), at(three, four, low, 1), at(three, four, top, narrow), at(one, two, top, narrow)], [right[0] * way[0] + back[0] * way[1], 0, right[1] * way[0] + back[1] * way[1]], 2, colour);
    }
    face([at(-1, -1, top, narrow), at(1, -1, top, narrow), at(1, 1, top, narrow), at(-1, 1, top, narrow)], [0, 1, 0], 2, colour);
  }
  const ground = LEVELS.ground;
  const clusters = [[-300, 260, 260], [120, 300, 260], [480, 300, 280], [-120, 520, 300], [420, 640, 320], [-560, 720, 320], [160, 980, 380], [-380, 1240, 420], [720, 1300, 420], [140, 1700, 520], [-900, 1900, 420], [900, 2100, 460], [200, 2600, 620]];
  const each = { 2: 230, 1: 140, 0: 40 }[detail];
  clusters.forEach(([x, z, reach], cluster) => {
    for (let index = 0; index < each; index += 1) {
      const angle = chanceAt(index, cluster, 1) * Math.PI * 2;
      const far = Math.sqrt(chanceAt(index, cluster, 2)) * reach;
      const tone = 0.34 + chanceAt(index, cluster, 3) * 0.36;
      const high = 7 + 80 * chanceAt(index, cluster, 4) ** 4 + 16 * (1 - far / reach);
      building(x + Math.cos(angle) * far, z + Math.sin(angle) * far, [7 + 11 * chanceAt(index, cluster, 5), 7 + 11 * chanceAt(index, cluster, 6)], [ground - 2, ground + high], [tone + 0.03 * chanceAt(index, cluster, 8), tone + 0.02, tone + 0.05], 1, chanceAt(cluster, 1, 7) * 1.4);
    }
  });
  // The slim towers that stand alone, like sails.
  for (const [x, z, high] of [[-1150, 2500, 420], [-520, 3300, 520], [860, 3000, 480], [1500, 2300, 360], [380, 3700, 560]]) {
    building(x, z, [34, 16], [ground, ground + high], [0.5, 0.53, 0.58], 0.24, x * 0.01);
  }

  // The rest of the wall all round the City, with a rib every now and then.
  const steps = { 2: 150, 1: 100, 0: 56 }[detail];
  const stone = [0.42, 0.44, 0.47];
  const onRing = (angle, radius, y) => {
    return [Math.sin(angle) * radius, y, WALL.z - Math.cos(angle) * radius];
  };
  for (let index = 0; index < steps; index += 1) {
    const from = NEAR_WALL + ((Math.PI * 2 - NEAR_WALL * 2) * index) / steps;
    const to = NEAR_WALL + ((Math.PI * 2 - NEAR_WALL * 2) * (index + 1)) / steps;
    const half = (from + to) / 2;
    const inwards = [-Math.sin(half), 0, Math.cos(half)];
    const top = LEVELS.wall + (index % 3) * 5;
    const [inner, outer] = [WALL.radius - 34, WALL.radius + WALL.half];
    face([onRing(from, inner - 30, ground), onRing(to, inner - 30, ground), onRing(to, inner, top), onRing(from, inner, top)], inwards, 2, stone);
    face([onRing(from, inner, top), onRing(to, inner, top), onRing(to, outer, top), onRing(from, outer, top)], [0, 1, 0], 2, stone);
    face([onRing(from, outer, top), onRing(to, outer, top), onRing(to, outer + 20, ground), onRing(from, outer + 20, ground)], [-inwards[0], 0, -inwards[2]], 2, stone);
    const [x, , z] = onRing(from, inner - 8, 0);
    building(x, z, [13, 26], [ground, top + 14 + 16 * chanceAt(index, 3, 3)], [0.46, 0.47, 0.49], 0.8, from);
  }

  // The Traveler. Its lower part is broken off in pieces, deeper towards the wound.
  const [around, up] = { 2: [120, 80], 1: [84, 56], 0: [54, 36] }[detail];
  const start = positions.length / 3;
  const wayAt = (row, index) => {
    const rise = (row / up - 0.5) * Math.PI;
    const angle = (index / around) * Math.PI * 2;
    return [Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise)];
  };
  const deepAt = (way) => {
    // The wound looks down, towards the Tower and a little to its right.
    const wound = way[0] * -0.34 + way[1] * -0.88 + way[2] * -0.33;
    const rough = hillAt(way[0] * 4 + 9, way[2] * 4 + way[1] * 3 + 5, 4) * 0.7 + hillAt(way[0] * 9, way[2] * 9 + way[1] * 7, 6) * 0.35;
    const share = Math.max(0, Math.min(1, (wound - 0.62 + (rough - 0.5) * 0.5) / 0.1));
    return 1 - share * (0.1 + 0.16 * hillAt(way[0] * 7 + 3, way[2] * 7, 9));
  };
  for (let row = 0; row <= up; row += 1) {
    for (let index = 0; index <= around; index += 1) {
      const way = wayAt(row, index);
      const place = (one) => {
        const size = deepAt(one) * TRAVELER.radius;
        return add(TRAVELER.at, one, size);
      };
      const here = place(way);
      const beside = place(wayAt(row, index + 0.5));
      const above = place(wayAt(Math.min(row + 0.5, up), index));
      let facing = unitOf(cross(add(above, here, -1), add(beside, here, -1)));
      if (row < 2 || row > up - 2 || !Number.isFinite(facing[0]) || facing[0] * way[0] + facing[1] * way[1] + facing[2] * way[2] < 0) {
        facing = way;
      }
      corner(here, facing, 3, white);
      if (row < up && index < around) {
        const one = start + row * (around + 1) + index;
        const two = one + around + 1;
        corners.push(one, two, one + 1, one + 1, two, two + 1);
      }
    }
  }
  // Its shards: flat broken plates, which hang where they broke off.
  const shards = { 2: 130, 1: 80, 0: 36 }[detail];
  for (let index = 0; index < shards; index += 1) {
    const big = chanceAt(index, 1, 40) ** 4;
    const size = 9 + 105 * big;
    const angle = -2.05 + (chanceAt(index, 2, 40) - 0.5) * 2.7;
    const rise = -0.36 - 0.86 * chanceAt(index, 3, 40);
    const out = TRAVELER.radius * (1.005 + 0.17 * chanceAt(index, 4, 40) + 0.05 * (1 - big));
    const way = [Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise)];
    const at = add(TRAVELER.at, way, out);
    const side = unitOf(cross(way, [chanceAt(index, 5, 40) - 0.5, 0.6, chanceAt(index, 6, 40) - 0.5]));
    const other = unitOf(cross(side, way));
    const count = 6;
    const ring = (depth, share) => {
      return Array.from({ length: count }, (empty, step) => {
        const turn = (step / count) * Math.PI * 2;
        const reach = size * share * (0.55 + 0.7 * chanceAt(index, step, 41));
        return add(add(add(at, side, Math.cos(turn) * reach), other, Math.sin(turn) * reach * 0.75), way, depth * size);
      });
    };
    const [outer, inner] = [ring(0.16, 0.9), ring(-0.2, 0.66)];
    const [front, back] = [add(at, way, size * 0.2), add(at, way, -size * 0.32)];
    for (let step = 0; step < count; step += 1) {
      const next = (step + 1) % count;
      const mid = unitOf(add(add(outer[step], outer[next]), at, -2));
      face([front, outer[step], outer[next], front], way, 4, white);
      face([outer[step], outer[next], inner[next], inner[step]], mid, 4, white);
      face([back, inner[step], inner[next], back], way.map((value) => {
        return -value;
      }), 4, white);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("facing", new THREE.BufferAttribute(new Int8Array(facings), 4));
  geometry.setAttribute("paint", new THREE.BufferAttribute(new Uint8Array(paints), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(corners), 1));
  geometry.computeBoundingSphere();
  return geometry;
}
