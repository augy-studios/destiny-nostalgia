// Explore: where the ground is round the Hall of Two Souls, as plain sums
// without any 3D: the hall and its three rooms, the bridge, the city's three
// steps, the cliff before the Keep and the ledge at the far end of the bridge.
// The scenery is built on the same numbers, so an orb never sinks into it.

export const WALL_RADIUS = 24;
// The platform before the sun disc and the steps up to it.
const PLATFORM = { left: -8.5, right: 8.5, near: -29.8, far: -23.8, height: 2.4 };
const STEPS = { x: 3.1, half: 2.6, bottom: -16.4, top: -23.8 };
// The three rooms: how they are turned, and their floors.
export const ROOMS = [
  { id: "stairs", degrees: 0, floor: 0.96 },
  { id: "rocks", degrees: 120, floor: 0 },
  { id: "trees", degrees: -120, floor: 0 },
];
// They start behind the hall's wall and end here; the passage that joins them
// runs through all three.
export const ROOM = { near: 23.8, far: 38.5, half: 6.6, tall: 9.4 };
export const PASSAGE = { radius: 34, half: 1.7, tall: 4.6 };

// The city's steps: outlines as [x, z], seen from above, and how high they lie.
// `front` closes an outline from its last corner to its first: that edge runs
// inside the cliff and carries no wall.
export const TIERS = [
  { height: -64, wall: -61, outline: [[-70, 100], [-250, 69], [-424, 39], [-490, -170], [-330, -390], [0, -470], [300, -410], [470, -190], [440, 150], [300, 150], [157, 150]], front: [[146, 120], [104, 98], [62, 78], [30, 63], [0, 55], [-30, 59], [-52, 72]] },
  { height: -41, wall: -38, outline: [[-67, 47], [-250, 18], [-440, -11], [-430, -180], [-280, -330], [0, -400], [250, -340], [380, -160], [370, 60], [280, 62], [186, 62]], front: [] },
  { height: -5, wall: -3.6, outline: [[-150, 45], [-160, -120], [-90, -190], [90, -190], [160, -120], [150, 45]], front: [] },
];
for (const tier of TIERS) {
  tier.whole = [...tier.outline, ...tier.front];
}
// The front edge of the cliff: [x, z, height of its top]. It starts and ends
// behind the city's walls.
export const CLIFF = [
  [-86, 34, -42], [-92, 58, -42], [-80, 90, -52], [-64, 99, -36], [-46, 92, -19], [-30, 84, -5], [-14, 81, 1], [-9, 77, -41], [9, 77, -41], [14, 82, -1], [30, 87, -5],
  [48, 95, -17], [62, 105, -36], [84, 117, -60], [104, 124, -61], [118, 134, -57], [140, 141, -57], [166, 138, -57], [188, 122, -57], [199, 94, -57], [194, 60, -52], [180, 38, -50],
];
// The ledge the bridge comes from.
export const LEDGE = { left: -170, right: 190, near: 384, far: 640 };
const DECK = { height: -41, half: 7, near: 74, far: 446 };

// Smooth noise over the ground, from -1 to 1.
function cellValue(column, row) {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}
// Smooth noise over the ground, about -1 to 1.
export function groundNoise(x, z) {
  const [left, near] = [Math.floor(x), Math.floor(z)];
  const across = (x - left) ** 2 * (3 - 2 * (x - left));
  const along = (z - near) ** 2 * (3 - 2 * (z - near));
  const first = cellValue(left, near) * (1 - across) + cellValue(left + 1, near) * across;
  const second = cellValue(left, near + 1) * (1 - across) + cellValue(left + 1, near + 1) * across;
  return first * (1 - along) + second * along;
}

// Goes from 0 to 1 between two values, slowly at both ends.
function smooth(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}

// The height of the ledge: it climbs away from the bridge and falls off into the
// mist on all sides. The way off the bridge is cut into it.
export function ledgeHeight(x, z) {
  const rough = groundNoise(x / 19, z / 19) * 4 + groundNoise(x / 7.3, z / 7.3) * 1.4;
  let height = -35 + smooth(402, 470, z) * 11 + smooth(470, 560, z) * 12 + rough * (0.35 + 0.65 * smooth(400, 470, z));
  height += 5.5 * smooth(9, 30, x) * smooth(400, 411, z) * smooth(470, 430, z);
  const edge = groundNoise(x / 23, 4.5) * 9;
  const falling = Math.max(smooth(402 + edge, 386 + edge, z), smooth(540, 632, z + edge + (x - 10) ** 2 / 190), smooth(-75, -160, x + edge * 2 + groundNoise(z / 31, 9.5) * 26), smooth(100, 182, x + edge + groundNoise(z / 31, 3.5) * 26));
  height -= falling * 150;
  const cut = smooth(12, 8, Math.abs(x)) * smooth(462, 446, z);
  return height + (DECK.height - 0.1 - height) * cut;
}

// Whether a place lies inside a closed outline.
function isInOutline(outline, x, z) {
  let isInside = false;
  let before = outline[outline.length - 1];
  for (const corner of outline) {
    if (corner[1] > z !== before[1] > z && x < ((before[0] - corner[0]) * (z - corner[1])) / (before[1] - corner[1]) + corner[0]) {
      isInside = !isInside;
    }
    before = corner;
  }
  return isInside;
}

// The place in one of the rooms, as { across, out }, for its own direction.
function placeInRoom(room, x, z) {
  const angle = (room.degrees * Math.PI) / 180;
  return { across: Math.cos(angle) * x - Math.sin(angle) * z, out: Math.sin(angle) * x + Math.cos(angle) * z };
}

// The floor of the hall, its rooms and the passage under a place, or null.
function insideHeight(x, z) {
  const radius = Math.hypot(x, z);
  if (x > PLATFORM.left && x < PLATFORM.right && z > PLATFORM.near && z < PLATFORM.far) {
    return PLATFORM.height;
  }
  if (radius < WALL_RADIUS) {
    if (Math.abs(x - STEPS.x) < STEPS.half && z < STEPS.bottom && z >= STEPS.top) {
      return (PLATFORM.height * (STEPS.bottom - z)) / (STEPS.bottom - STEPS.top);
    }
    if (Math.abs(x) < 3.5 && z > 17.9) {
      return Math.min(0.96, (Math.floor((z - 17.9) / 0.5) + 1) * 0.16);
    }
    return 0;
  }
  for (const room of ROOMS) {
    const { across, out } = placeInRoom(room, x, z);
    if (out > WALL_RADIUS - 0.8 && out < ROOM.far && Math.abs(across) < ROOM.half) {
      return room.floor;
    }
  }
  if (Math.abs(radius - PASSAGE.radius) < PASSAGE.half) {
    return 0;
  }
  return null;
}

// Whether a place is in the hall or one of its rooms, so that no wall opens.
export function isIndoors(x, y, z) {
  if (y < -0.1) {
    return false;
  }
  if (Math.hypot(x, z) < WALL_RADIUS) {
    return y < 16.2;
  }
  if (Math.abs(x) < PLATFORM.right && z < 0 && z > -28.3) {
    return y < 16.2;
  }
  if (Math.abs(Math.hypot(x, z) - PASSAGE.radius) < PASSAGE.half && y < PASSAGE.tall) {
    return true;
  }
  return y < ROOM.tall && insideHeight(x, z) !== null;
}

// The ground under a place: the highest that isn't far over it. Writes into
// `ground`, { height, kind }.
export function readGround(ground, x, z, nearY) {
  ground.kind = "none";
  ground.height = 0;
  const reach = nearY + 2;
  function offer(height) {
    if (height <= reach && (ground.kind === "none" || height > ground.height)) {
      ground.kind = "land";
      ground.height = height;
    }
  }
  const inside = insideHeight(x, z);
  if (inside !== null) {
    offer(inside);
  }
  if (Math.abs(x) < DECK.half && z > DECK.near && z < DECK.far) {
    offer(DECK.height);
  }
  if (x > LEDGE.left && x < LEDGE.right && z > LEDGE.near && z < LEDGE.far) {
    const height = ledgeHeight(x, z);
    if (height > -100) {
      offer(height);
    }
  }
  // Under the Keep there is no ground of the city: the hall lies there.
  if ((x / 50) ** 2 + (z / 45) ** 2 > 1) {
    for (const tier of TIERS) {
      if (isInOutline(tier.whole, x, z)) {
        offer(tier.height);
      }
    }
  }
  return ground;
}
