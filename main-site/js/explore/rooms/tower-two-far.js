// Explore: what lies round the Tower of Destiny 2: the land with the City far below, the
// mountains outside, and the Traveler, whole again. They share one material, which tells
// them apart by their kind: 0 land, 1 mountains, 2 buildings, 3 the Traveler. The houses
// and the far wall come from tower-two-far-city.js.
import { LEVELS, TRAVELER, WALL } from "./tower-two-plan.js";
import { addCity, addFarWall } from "./tower-two-far-city.js";
import { add, chanceAt, cross, unitOf } from "./tower-two-welder.js";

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
  // The very tips are pressed down a little, or they would stand like needles.
  return sum - 0.55 * Math.max(sum - 0.62, 0);
}

// How wide the valley is that opens behind the Tower before the mountains begin.
const VALLEY = 2500;
// The pointed tops of the great massif in the north: [x, z] from the middle of the City,
// how far each reaches, and how much it adds.
const PEAKS = [[760, -6900, 1500, 1050], [-420, -7200, 1300, 640], [1750, -6500, 1300, 720], [2900, -6200, 1400, 480]];

// The height of the land at a place, measured from the middle of the City. Behind the
// Tower a wide valley with low hills lies before high mountains, and beyond the City the
// mountains are far and low.
function landAt(x, z) {
  const far = Math.hypot(x, z);
  const start = WALL.radius + 260;
  const behind = 0.5 - 0.5 * (z / far);
  // The foot of the mountains winds, with spurs that reach far into the valley.
  const winding = 1 + 0.7 * (hillAt(x / 1700 + 3.1, z / 1700 + 6.4, 24) - 0.5);
  const valley = VALLEY * soft(Math.min(1, behind * 1.25)) * winding;
  const rise = Math.max(0, Math.min(1, (far - start - valley) / 2600));
  const floor = LEVELS.ground - 12;
  // Its edge comes up steeply through the flat land, or the two would flicker along a line.
  const swell = Math.min(1, Math.max(0, (far - start) / 60));
  const hills = swell * (38 + 120 * hillAt(x / 760, z / 760, 25) ** 2 + 26 * hillAt(x / 260, z / 260, 26));
  if (rise === 0) {
    return floor + hills;
  }
  // Some stretches stand higher than others, so that the range has peaks and passes, and
  // the ridges are bent, so that they don't follow the lines of a grid.
  // The highest stand north of the Hangar, and to the west of them the valley goes on.
  const massif = Math.exp(-(((x - 500) / 2300) ** 2));
  const tall = (210 + (900 + 380 * massif) * behind ** 1.25) * (0.6 + 0.6 * hillAt(x / 3300 + 1.7, z / 3300 + 8.2, 21));
  const bentX = x + (hillAt(x / 1300, z / 1300, 22) - 0.5) * 900;
  const bentZ = z + (hillAt(x / 1300 + 4, z / 1300 + 9, 23) - 0.5) * 900;
  const ridge = ridgeAt(bentX / 2100 + 5.3, bentZ / 2100 - 2.2);
  let peak = 0;
  for (const [topX, topZ, reach, high] of PEAKS) {
    const near = Math.max(0, 1 - Math.hypot(bentX - topX, bentZ - topZ) / reach);
    peak += high * near ** 1.35 * (0.6 + 0.6 * ridge);
  }
  return floor + hills * (1 - rise) + (ridge * tall * 1.3 + peak) * rise ** 0.85;
}

// How far out a ring of the mountains lies, for a share from 0 to 1: a few rings for the
// valley and for what melts into the sky, and most of them for the slopes between.
// The first two stand close together at the edge of the flat land, so that the hills cut
// through it steeply: where the two met at a flat angle, their seam flickered from far off.
const EDGE_RINGS = [1.018, 1.048];
function ringAt(step, deep) {
  if (step < EDGE_RINGS.length) {
    return EDGE_RINGS[step];
  }
  const share = step / deep;
  const places = [[0, 1], [0.26, 1.66], [0.86, 2.82], [1, 3.6]];
  const next = Math.max(1, places.findIndex(([end]) => {
    return share <= end;
  }));
  const [[from, near], [to, far]] = [places[next - 1], places[next]];
  return near + ((far - near) * (share - from)) / (to - from);
}

// Puts together the far mesh. `detail` is that of the welder.
export function makeFar(THREE, detail) {
  const positions = [];
  const facings = [];
  const paints = [];
  const corners = [];
  function corner(place, facing, kind, colour, windows = 1) {
    positions.push(place[0], place[1], place[2]);
    facings.push(Math.round(facing[0] * 127), Math.round(facing[1] * 127), Math.round(facing[2] * 127), kind);
    paints.push(...colour.map((value) => {
      return Math.round(value * 255);
    }), Math.round(windows * 255));
    return positions.length / 3 - 1;
  }
  // A flat piece with its corners once round, seen from the side it faces. `windows` says
  // how strongly a building shows them.
  function face(places, facing, kind, colour, windows = 1) {
    const around = cross(add(places[1], places[0], -1), add(places[2], places[0], -1));
    const start = positions.length / 3;
    for (const place of places) {
      corner(place, facing, kind, colour, windows);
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
    const far = (WALL.radius + 200) * ringAt(step, deep);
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

  addCity(face, detail);
  addFarWall(face, detail, NEAR_WALL);

  // The Traveler, one smooth ball.
  const [around, up] = { 2: [120, 80], 1: [84, 56], 0: [54, 36] }[detail];
  const start = positions.length / 3;
  for (let row = 0; row <= up; row += 1) {
    const rise = (row / up - 0.5) * Math.PI;
    for (let index = 0; index <= around; index += 1) {
      const angle = (index / around) * Math.PI * 2;
      const way = [Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise)];
      corner(add(TRAVELER.at, way, TRAVELER.radius), way, 3, white);
      if (row < up && index < around) {
        const one = start + row * (around + 1) + index;
        const two = one + around + 1;
        corners.push(one, two, one + 1, one + 1, two, two + 1);
      }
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
