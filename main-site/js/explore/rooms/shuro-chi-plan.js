// Explore: the measures of the First Spire (see shuro-chi.js), in metres.
//
// The tower stands round the middle of the map: three round floors over each
// other, each with three pergolas at its rim and one closed drum. x runs to the
// east and z to the south. Angles run from the east over the north: a point at
// `angle` and `reach` is [cos * reach, -sin * reach].

export const FLOORS = [0, 16, 32];
// How thick a floor is.
export const SLAB = 1.2;
export const PERGOLAS = {
  south: { x: -28.6, z: 17.1, raise: 1.6 },
  east: { x: 26.5, z: -17.6, raise: 0.9 },
  north: { x: -21.2, z: -24.9, raise: 0.5 },
};
export const DAIS_REACH = 9.4;
export const LOBE_REACH = 11.4;
// The steps round a pergola: [reach, share of its raise].
export const RINGS = {
  south: [[17.6, 0.14], [16.5, 0.28], [15.4, 0.42], [14.2, 0.57], [12.9, 0.71], [11.4, 0.85]],
  east: [[12.6, 0.25], [11.7, 0.5], [10.6, 0.75]],
  north: [[11.8, 0.33], [10.7, 0.66]],
};
export const DRUM = { x: 12, z: 12.6, inner: 17.4, outer: 22, lobe: 23.3 };
export const MAIN_REACH = 38;
// Low round steps before the drum: [x, z, reach, height].
export const PLATFORMS = [[-6.4, -6.8, 11, 0.3], [-9, -9.6, 6, 0.6]];
// The floating bowls of a hall, from the drum's middle: [x, z, share of the way
// up]. The last one of a floor hangs in a round hole of the floor above.
export const BOWLS = [
  [[-11.4, -4.2, 0.16], [-4.9, -11.4, 0.4], [4.7, -11.4, 0.64], [11.8, -4.2, 0.9]],
  [[-11.6, 3.9, 0.16], [-4.7, 10.9, 0.4], [4.9, 10.9, 0.64], [11.4, 3.9, 0.9]],
];
export const BOWL_REACH = 2.5;
export const HOLE_REACH = 3.5;
// The doors of the drum: [floor, angle].
export const DOORS = [[0, 0.75], [1, 0.75], [1, 3.93], [2, 3.93]];
export const DOOR_HALF = 0.19;
export const DOOR_HEIGHT = 8.4;
export const DRUM_TOP = 72;
// The great door at the foot of the rock: its middle, and the way it faces.
export const GATE = { x: -21, z: -40.5, foot: -14, angle: 2.356 };
// The white path to it: how far it comes out from the rock, and how wide it is on
// each side. It ends at a round floor of marble (`round`: how far out its middle
// is, and its reach), where two tusks stand `gap` metres to either side.
export const FORECOURT = { near: 1.2, far: 12.6, half: 2.6, kerb: 0.8, round: 16.4, reach: 5.6, gap: 5.9 };
// How far the plates of a hall stand from each other, along the slanting rows.
export const PLATE_STEP = 3.6;

// Where a place lies before the great door: { out (metres away from it), aside }.
export function beforeGate(x, z) {
  const wayX = Math.cos(GATE.angle);
  const wayZ = -Math.sin(GATE.angle);
  const besideX = x - GATE.x;
  const besideZ = z - GATE.z;
  return { out: besideX * wayX + besideZ * wayZ, aside: besideZ * wayX - besideX * wayZ };
}
// Where the light comes from.
export const SUN = [-0.887, 0.433, 0.165];
// Where the sea of mist lies.
export const MIST_HEIGHT = -62;

const DISCS = [
  [0, 0, MAIN_REACH],
  [PERGOLAS.south.x, PERGOLAS.south.z, LOBE_REACH],
  [PERGOLAS.east.x, PERGOLAS.east.z, LOBE_REACH],
  [PERGOLAS.north.x, PERGOLAS.north.z, LOBE_REACH],
  [DRUM.x, DRUM.z, DRUM.lobe],
];

// How far the rim of a floor is from the middle at an angle.
export function rimAt(angle) {
  const wayX = Math.cos(angle);
  const wayZ = -Math.sin(angle);
  let reach = 0;
  for (const [x, z, radius] of DISCS) {
    const along = x * wayX + z * wayZ;
    const square = along * along - (x * x + z * z) + radius * radius;
    if (square > 0) {
      reach = Math.max(reach, along + Math.sqrt(square));
    }
  }
  return reach;
}

// The angle of a place, and whether it is over a floor.
export function angleOf(x, z) {
  return Math.atan2(-z, x);
}
export function isInRim(x, z, margin) {
  return Math.hypot(x, z) < rimAt(angleOf(x, z)) - margin;
}

// How high a floor stands over its own height at a place: steps and pergolas.
export function raiseAt(x, z, floor) {
  let raise = 0;
  for (const [name, pergola] of Object.entries(PERGOLAS)) {
    const away = Math.hypot(x - pergola.x, z - pergola.z);
    for (const [reach, share] of RINGS[name]) {
      if (away < reach) {
        raise = Math.max(raise, pergola.raise * share);
      }
    }
    if (away < DAIS_REACH) {
      raise = Math.max(raise, pergola.raise);
    }
  }
  if (Math.hypot(x - DRUM.x, z - DRUM.z) > DRUM.outer && floor < 3) {
    for (const [middleX, middleZ, reach, height] of PLATFORMS) {
      if (Math.hypot(x - middleX, z - middleZ) < reach) {
        raise = Math.max(raise, height);
      }
    }
  }
  return raise;
}

// Whether a place is over the round hole in a floor.
export function isInHole(x, z, floor) {
  if (floor === 0) {
    return false;
  }
  const [bowlX, bowlZ] = BOWLS[floor - 1][3];
  return Math.hypot(x - DRUM.x - bowlX, z - DRUM.z - bowlZ) < HOLE_REACH;
}

// How much of the sky a place in the tower sees, from 0 to 1.
export function skyShareAt(x, y, z) {
  if (y > FLOORS[2] - 0.6 || y < -1.5) {
    return 1;
  }
  const reach = Math.hypot(x, z);
  const inside = rimAt(angleOf(x, z)) - reach;
  if (inside < -0.5) {
    return 1;
  }
  return 0.26 + 0.74 * Math.exp(-Math.max(0, inside) / 8);
}

// Makes groundAt(): what one stands on, or floats over. `rockAt(x, z)` is the
// height of the rock at a place, or null.
export function createSpireGround(rockAt) {
  const ground = { height: 0, still: 0, kind: "none" };
  return function groundAt(x, z, nearY) {
    let from = Infinity;
    if (Number.isFinite(nearY)) {
      from = nearY + 0.6;
    }
    let best = null;
    let lowest = null;
    // Keeps the highest surface that isn't over one's head.
    function offer(height) {
      if (height <= from && (best === null || height > best)) {
        best = height;
      }
      if (lowest === null || height < lowest) {
        lowest = height;
      }
    }
    if (isInRim(x, z, 0)) {
      FLOORS.forEach((height, floor) => {
        if (!isInHole(x, z, floor)) {
          offer(height + raiseAt(x, z, floor));
        }
      });
    }
    const rock = rockAt(x, z);
    if (rock !== null) {
      offer(rock);
    }
    if (best === null) {
      best = lowest;
    }
    ground.kind = "none";
    if (best !== null) {
      ground.kind = "land";
      ground.height = best;
      ground.still = best;
    }
    return ground;
  };
}
