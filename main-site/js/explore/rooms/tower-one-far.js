// Explore: what lies round the Tower of the first Destiny: the Last City far below,
// its tall buildings, the mountains and the Traveler. They share one material, which
// tells them apart by their kind: 0 land, 1 mountains, 2 buildings, 3 the Traveler.
import { LEVELS, TRAVELER } from "./tower-one-plan.js";
import { add, chanceAt, unitOf } from "./spacewalk-welder.js";

// How many steps round and outwards the mountains have.
const RANGES = { 2: [520, 46], 1: [360, 34], 0: [180, 17] };

// Smooth hills over the land, from 0 to 1.
function hillAt(x, z, seed) {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const soft = (value) => {
    return value * value * (3 - 2 * value);
  };
  const shareX = soft(x - cellX);
  const shareZ = soft(z - cellZ);
  const near = chanceAt(cellX, cellZ, seed) * (1 - shareX) + chanceAt(cellX + 1, cellZ, seed) * shareX;
  const next = chanceAt(cellX, cellZ + 1, seed) * (1 - shareX) + chanceAt(cellX + 1, cellZ + 1, seed) * shareX;
  return near * (1 - shareZ) + next * shareZ;
}

// Sharp ridges, from 0 to 1.
function ridgeAt(x, z) {
  let sum = 0;
  let share = 0.54;
  let size = 1;
  let before = 1;
  for (let layer = 0; layer < 6; layer += 1) {
    const ridge = 1 - Math.abs(hillAt(x * size + layer * 13.7, z * size - layer * 7.1, layer + 2) * 2 - 1);
    sum += ridge * ridge * share * before;
    before = 0.35 + 0.65 * ridge;
    share *= 0.5;
    size *= 2.07;
  }
  return sum;
}

// How tall the mountains may be in a direction. They are high behind the Tower and at
// both its sides, and only far low hills stand behind the City.
function tallAt(x, z) {
  const aside = Math.atan2(x, -z);
  const behind = 0.5 + 0.5 * Math.cos(aside);
  return 380 + 780 * behind ** 1.25 + 420 * Math.exp(-(((aside - 1.75) / 0.2) ** 2));
}

// The great peaks to the left and right of the spires, and a lone one beyond the City: where each stands, seen from the
// Tower (0 is straight behind it), how far, how high, and how wide its foot is.
const PEAKS = [[-0.6, 5600, 2350, 2500], [-0.44, 5900, 2050, 1700], [0.66, 5700, 1950, 1550], [1.02, 6700, 1700, 1900], [-1.05, 6500, 1800, 2300], [-2.56, 6100, 640, 1500]].map(([aside, far, high, foot]) => {
  return { x: Math.sin(aside) * far, z: -Math.cos(aside) * far, high, foot };
});

// How high the great peaks reach at a place, with ridges that run down from their tops.
function peakAt(x, z, ridge) {
  let best = 0;
  for (const peak of PEAKS) {
    const [asideX, asideZ] = [x - peak.x, z - peak.z];
    const share = 1 - Math.hypot(asideX, asideZ) / peak.foot;
    if (share > 0) {
      const ribs = 0.5 + 0.5 * Math.sin(Math.atan2(asideZ, asideX) * 5 + peak.x);
      best = Math.max(best, peak.high * share ** 1.3 * (0.62 + 0.38 * share + (ridge - 0.5) * 1.1 * (1 - share * 0.75) + (ribs - 0.5) * 0.22 * (1 - share)));
    }
  }
  return best;
}

// The height of the land at a place.
function landAt(x, z) {
  const far = Math.hypot(x, z);
  const start = 2500 + 1700 * Math.max(z / Math.max(far, 1), 0);
  const rise = Math.max(0, Math.min(1, (far - start) / 3000));
  if (rise === 0) {
    return LEVELS.ground - 12;
  }
  const ridge = ridgeAt(x / 2300 + 3.1, z / 2300 - 1.7);
  const crags = ridgeAt(x / 1300 - 2.3, z / 1300 + 5.1);
  return LEVELS.ground - 12 + Math.max(ridge * tallAt(x, z) * rise ** 0.8 * 1.25, peakAt(x, z, crags));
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
    paints.push(Math.round(colour[0] * 255), Math.round(colour[1] * 255), Math.round(colour[2] * 255), 255);
    return positions.length / 3 - 1;
  }

  // The land, a wide flat round.
  const middle = corner([0, LEVELS.ground, 0], [0, 1, 0], 0, [1, 1, 1]);
  const sides = 48;
  for (const radius of [1500, 9000]) {
    for (let index = 0; index < sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      corner([Math.cos(angle) * radius, LEVELS.ground, Math.sin(angle) * radius], [0, 1, 0], 0, [1, 1, 1]);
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
  const placeAt = (step, index) => {
    const angle = (index / round) * Math.PI * 2;
    const far = 2500 * (4.1 ** (step / deep));
    const x = Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    return [x, landAt(x, z), z];
  };
  for (let step = 0; step <= deep; step += 1) {
    for (let index = 0; index < round; index += 1) {
      const place = placeAt(step, index);
      const size = Math.hypot(place[0], place[2]) * 0.012;
      const slopeX = landAt(place[0] + size, place[2]) - landAt(place[0] - size, place[2]);
      const slopeZ = landAt(place[0], place[2] + size) - landAt(place[0], place[2] - size);
      corner(place, unitOf([-slopeX, size * 2, -slopeZ]), 1, [1, 1, 1]);
    }
  }
  for (let step = 0; step < deep; step += 1) {
    for (let index = 0; index < round; index += 1) {
      const next = (index + 1) % round;
      const one = first + step * round + index;
      const two = first + step * round + next;
      corners.push(one, two, two + round, one, two + round, one + round);
    }
  }

  // The City's taller buildings, in clusters, and a few lonely towers.
  function building(x, z, wide, long, high, colour) {
    const low = LEVELS.ground - 2;
    const top = LEVELS.ground + high;
    const walls = [[-1, -1, 1, -1, 0, -1], [1, -1, 1, 1, 1, 0], [1, 1, -1, 1, 0, 1], [-1, 1, -1, -1, -1, 0]];
    for (const [fromX, fromZ, toX, toZ, wayX, wayZ] of walls) {
      const start = corner([x + fromX * wide, low, z + fromZ * long], [wayX, 0, wayZ], 2, colour);
      corner([x + toX * wide, low, z + toZ * long], [wayX, 0, wayZ], 2, colour);
      corner([x + toX * wide, top, z + toZ * long], [wayX, 0, wayZ], 2, colour);
      corner([x + fromX * wide, top, z + fromZ * long], [wayX, 0, wayZ], 2, colour);
      corners.push(start, start + 2, start + 1, start, start + 3, start + 2);
    }
    const roof = corner([x - wide, top, z - long], [0, 1, 0], 2, colour);
    corner([x + wide, top, z - long], [0, 1, 0], 2, colour);
    corner([x + wide, top, z + long], [0, 1, 0], 2, colour);
    corner([x - wide, top, z + long], [0, 1, 0], 2, colour);
    corners.push(roof, roof + 2, roof + 1, roof, roof + 3, roof + 2);
  }
  const clusters = [[620, 1250, 260], [-300, 1700, 340], [1250, 2050, 360], [240, 2550, 420], [-900, 1050, 240], [900, 640, 260], [-420, 760, 260], [180, 980, 240]];
  const each = { 2: 90, 1: 55, 0: 26 }[detail];
  clusters.forEach(([x, z, reach], cluster) => {
    for (let index = 0; index < each; index += 1) {
      const angle = chanceAt(index, cluster, 1) * Math.PI * 2;
      const far = Math.sqrt(chanceAt(index, cluster, 2)) * reach;
      const tone = 0.34 + chanceAt(index, cluster, 3) * 0.26;
      const high = 10 + 62 * chanceAt(index, cluster, 4) ** 4 + 12 * (1 - far / reach);
      building(x + Math.cos(angle) * far, z + Math.sin(angle) * far, 6 + 9 * chanceAt(index, cluster, 5), 6 + 9 * chanceAt(index, cluster, 6), high, [tone + 0.05, tone, tone]);
    }
  });
  for (const [x, z, high] of [[1500, 2900, 190], [-560, 3300, 210], [-1900, 1800, 150]]) {
    building(x, z, 17, 17, high, [0.36, 0.34, 0.38]);
  }

  // The Traveler.
  const [around, up] = { 2: [96, 60], 1: [72, 44], 0: [48, 30] }[detail];
  const start = positions.length / 3;
  for (let row = 0; row <= up; row += 1) {
    const rise = (row / up - 0.5) * Math.PI;
    for (let index = 0; index <= around; index += 1) {
      const angle = (index / around) * Math.PI * 2;
      const way = [Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise)];
      corner(add(TRAVELER.at, way, TRAVELER.radius), way, 3, [1, 1, 1]);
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
