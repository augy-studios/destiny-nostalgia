// Explore: measures of Clarity Control and the Morning Star, in metres, and what
// is under a place in them. North is -z.
//
// There are two halves that never show at once: Clarity Control, deep under the
// ice of Europa (area 0), and the Morning Star, the station above it (area 1).
// The four pods in the north wall of the hall go up; those in the station's south
// wall go down again.
export const CRYPT = 0;
export const STATION = 1;

/* ---- Clarity Control ---- */

export const HALL = { west: -12, east: 12, north: -14, south: 5, ceiling: 9, ledge: 0.9, ledgeSouth: -10.6 };
export const PODS = [-6.9, -2.3, 2.3, 6.9];
// The opening of each, and how deep the shaft behind it is.
export const POD = { half: 1.72, spring: 2.36, depth: 3.1 };
// The openings in the hall's side walls.
export const GATE = { north: -8.6, south: 0.8, height: 3 };
// The side rooms, as the red one in the east lies; the yellow one is its mirror
// image. `inner` is the wall to the hall, `outer` the line of the coloured one. In
// the south that wall bends round in half a circle, `round`, with a thick `column`
// in it.
export const SIDE = { inner: 12.6, outer: 35.8, north: -17, south: 37.6, ceiling: 7.2, pit: -2.4, round: { x: 24.2, z: 26, radius: 11.6 }, column: { x: 24.2, z: 27.6, radius: 2.5 } };
// The sunk floor of a side room: its straight sides, the stairs down to it, and the
// half circle at its south end. In the yellow room it runs on under the wall to the
// laboratory: `under`.
export const SUNK = { west: 18, east: 30.5, north: -8, foot: -2.4, x: 24.25, z: 14, radius: 6.25, stairHalf: 3.25, under: { north: 1.5, south: 17.2, open: 3, back: 7.4 } };
// The bridge over it in the yellow room, the part of it that runs north past the two
// columns of lamps, and the old green catwalk that leads on to the laboratory.
export const BRIDGE = { west: 18.6, east: 30.9, north: 12.2, south: 17, arm: { west: 21.2, east: 26, north: 4.4 }, catwalk: { from: 12, north: 13.2, south: 15.8 } };
export const LAB = { west: -12, east: 12, north: 5, south: 21, floor: -2.4, ceiling: 7.6 };
export const EXO = { x: 0, z: 13 };
// The walkway round the exo at the height of the hall: open in the north, and with a
// round hole of this radius. `mouth` is where its two ends stand apart.
export const RING = { hole: 4.7, grate: 5.7, moss: 7.7, north: 6.6, mouth: { inner: 3.1, outer: 5.2, south: 9.47 }, basin: 7.2 };
// The openings between the laboratory and the side rooms, as [north, south]: barred
// windows, and the way through.
export const LAB_WINDOWS = [[5.3, 7], [7.4, 9.1], [9.5, 11.2], [17.4, 19.6]];
export const LAB_WINDOW = { foot: 0.55, head: 2.8 };
export const LAB_GATE = { north: 12.6, south: 16.4, height: 3 };
export const CONTROL = { west: -9, east: 9, north: 21, south: 32, ceiling: 5.2 };
// What joins the control room to the side rooms: a long low window, and a door.
export const SLOT = { north: 21.9, south: 25.1, foot: 0.95, head: 2.4 };
export const SIDE_DOOR = { north: 26.5, south: 29, height: 2.7 };
// Doors from the control room to the walkway, on both sides of its great window.
export const RING_DOOR = { from: 7.3, to: 8.7, height: 2.7 };
// The dark room the encounter starts in, with its one great window to the control
// room (`half` its width, `head` its height), the way on from it to the cave, and the deck before the statue.
export const ENTRY = { west: -9, east: 9, north: 32, south: 39, ceiling: 5, half: 7, head: 4.3 };
export const PASSAGE = { west: -2, east: 2, north: 32, south: 39, ceiling: 3.6 };
export const DECK = { west: -17, east: 17, north: 39, south: 43.5 };
export const STATUE = { x: 0, y: -3.6, z: 57, plate: 5.4 };
export const CAVE = { x: 0, y: 1, z: 57, across: 22, up: 13.5, along: 19 };
export const SHAFT = { west: 27, east: 41, north: 40, south: 54, floor: -5, top: 30, lift: 5.4 };
export const LINK = { north: 44.6, south: 48.4, height: 3.6 };
// The snow above it all, and the pit in the ice the rooms stand in.
export const SURFACE = 13;
export const PIT = { x: 0, z: 25, across: 50, along: 62, floor: -8 };

/* ---- The Morning Star ---- */

// The hall is one great room: the round deck stands far out in it, on a level
// with the red rooms, and joins only the western one. Between the deck and the
// pods lies a wide drop to the white lower floor.
export const UPPER = 6.6;
export const STAGE = { radius: 12.4, height: UPPER, stem: 2.3 };
export const FLOOR = { half: 17, north: -27, south: 24.4 };
// The front of the south wall, where the four pods stand on the upper level.
export const LEDGE_SOUTH = 38;
// The grated platform before the pods stands over the red floors beside it, with
// steps at both its sides. Under it lies a low landing with steps down to the hall.
export const LEDGE = UPPER + 1.2;
export const PLATFORM = { half: 10.2, north: 30.4, corner: 1.4, steps: 6, stepDeep: 0.46, stairNorth: 32.6, stairSouth: 36.6 };
export const LANDING = { half: 9.4, north: 24.4, south: 36.4, height: 2.1, ceiling: 5.8, stairs: 6.2, foot: 20.6 };
export const WINDOW = { z: -28, half: 16.8, foot: 5.8, head: 22.6 };
// The rooms on both sides of the upper floor, as the eastern one lies.
export const WING = { inner: 17, outer: 30, north: -27, south: 13, ceiling: 8.4 };
// From a red room to the pods, along the outer wall and open to the hall.
export const WALK = { inner: WING.inner, outer: 24.2, ceiling: 8.3 };
// Every airlock: how deep its door is in the wall, half the width of the door and
// its height, how thick its wall is and how long the chamber behind it.
export const LOCK = { deep: 1.7, half: 1.35, height: 2.55, wall: 0.35, chamber: 7.5 };
// The two airlocks in the outer wall of each red room: where they are along it.
export const UPPER_LOCKS = [-18.5, -7];
export const ISLAND_HEIGHT = 2.4;
// The way out of the station: the northern airlock of the eastern red room stands
// open, and its chamber leads eastwards up to the outer door.
export const EXIT = { from: WING.outer, to: WING.outer + LOCK.deep + LOCK.wall + LOCK.chamber, z: UPPER_LOCKS[0], half: 1.5 };
// Under each red room: a bay open to the hall, and the low airlock at its back. The
// eastern one stands open as well: this is the way the Guardians take.
export const LOWER_BAY = { from: 17, to: 21.6, north: -10.8, south: 7.6, height: 4.8 };
export const LOWER_LOCK = { from: 21.6, to: 21.6 + LOCK.deep + LOCK.wall + LOCK.chamber, z: -7, half: 3.35, height: 4.5 };
export const ROOF = 23.2;
// The slopes of the roof, from its red middle down to the side rooms: [x, y].
export const SLOPE = { top: [9.2, ROOF], foot: [WING.inner, UPPER + WING.ceiling], south: 11 };
// The red balconies along both side walls, from the pods to the side rooms, as
// the line of their edge: the eastern one bends round a column on its way north,
// the western one runs on into the straight edge of the deck.
export const EAST_EDGE = [[9.4, 30.4], [9.4, 23.4], [9.7, 21.6], [10.7, 20.4], [12.1, 19.7], [13.3, 19], [13.7, 18.1], [13.3, 17.1], [12.8, 15.7], [12.9, 14], [13.7, 12.4], [15, 11.2], [16.3, 10], [17, 8]];
export const WEST_EDGE = [[-14.4, 12.4], [-15.7, 12.9], [-16.4, 14.2], [-16.4, 16], [-15.8, 17.6], [-14.4, 18.8], [-12.6, 19.5], [-10.9, 20.3], [-9.7, 21.6], [-9.4, 23.4], [-9.4, 30.4]];

// How far the pit's edge is from its middle in a direction, with an uneven line.
export function pitShareAt(x, z) {
  const angle = Math.atan2(z - PIT.z, x - PIT.x);
  const uneven = 1 + 0.05 * Math.sin(angle * 5 + 1) + 0.035 * Math.sin(angle * 11 + 2.4) + 0.02 * Math.sin(angle * 23);
  const across = Math.abs((x - PIT.x) / PIT.across);
  const along = Math.abs((z - PIT.z) / PIT.along);
  return ((across ** 4 + along ** 4) ** 0.25) / uneven;
}

// The snow outside the pit.
export function snowAt(x, z) {
  const far = Math.hypot(x, z - 25);
  const waves = Math.sin(x * 0.021 + 0.6) * Math.cos(z * 0.017 - 0.4) * 5 + Math.sin(x * 0.047 + z * 0.039) * 1.8 + Math.sin(x * 0.13 - z * 0.11) * 0.35;
  const rise = Math.max(0, far - 110) / 240;
  const hills = Math.min(rise, 1) * (24 + 26 * Math.sin(Math.atan2(z - 25, x) * 3 + 1.2) + 13 * Math.sin(Math.atan2(z - 25, x) * 8 + far * 0.012));
  return SURFACE + waves * Math.min(1, Math.max(0, far - 62) / 60) + Math.max(hills, -4);
}

// Whether the sunk floor of a side room is here; `out` counts from the hall out.
export function isInSunk(out, z) {
  if (out < SUNK.west || out > SUNK.east || z < SUNK.north) {
    return false;
  }
  if (z <= SUNK.z) {
    return true;
  }
  return Math.hypot(out - SUNK.x, z - SUNK.z) < SUNK.radius;
}

// Whether the bridge of the yellow room or its catwalk is here.
function isOnBridge(out, z) {
  const { arm, catwalk } = BRIDGE;
  if (out >= catwalk.from && out < BRIDGE.west) {
    return z > catwalk.north && z < catwalk.south;
  }
  if (out < BRIDGE.west || out > BRIDGE.east) {
    return false;
  }
  return (z > BRIDGE.north && z < BRIDGE.south) || (out > arm.west && out < arm.east && z > arm.north && z <= BRIDGE.north);
}

// The floor of a side room, or null outside its walls.
function sideFloorAt(x, z, nearY) {
  const out = Math.abs(x);
  const { round } = SIDE;
  if (z > round.z && Math.hypot(out - round.x, z - round.z) > round.radius && out > 14) {
    return null;
  }
  const isYellow = x < 0;
  if (isYellow && nearY > -0.7 && isOnBridge(out, z)) {
    return 0.05;
  }
  const isUnder = isYellow && out < SUNK.x && z > SUNK.under.north && z < SUNK.under.south;
  if (!isInSunk(out, z) && !isUnder) {
    return 0;
  }
  if (z < SUNK.foot && Math.abs(out - SUNK.x) < SUNK.stairHalf) {
    return SIDE.pit * (1 - Math.min(1, (SUNK.foot - z) / (SUNK.foot - SUNK.north)));
  }
  return SIDE.pit;
}

// Whether the walkway round the exo is here.
function isOnRing(x, z) {
  const { mouth } = RING;
  if (Math.abs(x) > RING.basin) {
    return true;
  }
  if (z < RING.north || Math.hypot(x - EXO.x, z - EXO.z) < RING.hole) {
    return false;
  }
  if (z < mouth.south) {
    const share = (z - RING.north) / (mouth.south - RING.north);
    return Math.abs(x) > mouth.outer + (mouth.inner - mouth.outer) * share;
  }
  return true;
}

function isWithin(x, z, { west, east, north, south }) {
  return x >= west && x <= east && z >= north && z <= south;
}

// The floor of Clarity Control at a place, or null where there is none.
export function cryptFloorAt(x, z, nearY) {
  if (isWithin(x, z, { ...HALL, north: HALL.north - POD.depth })) {
    if (z < HALL.ledgeSouth) {
      return HALL.ledge;
    }
    if (Math.abs(x) < 3.6 && z < HALL.ledgeSouth + 1.8) {
      return HALL.ledge * (1 - (z - HALL.ledgeSouth) / 1.8);
    }
    return 0;
  }
  const out = Math.abs(x);
  if (out > HALL.east && out < SIDE.outer && z > SIDE.north && z < SIDE.south) {
    return sideFloorAt(x, z, nearY);
  }
  if (isWithin(x, z, LAB)) {
    if (nearY > -0.7 && isOnRing(x, z)) {
      return 0;
    }
    // Under the deck there is only the basin, and in the west the undercroft.
    if (out > RING.basin && (x > 0 || z > SUNK.under.south || out < SUNK.under.back + 0.8)) {
      return null;
    }
    if (Math.hypot(x - EXO.x, z - EXO.z) < 4.4) {
      return LAB.floor + 0.5;
    }
    return LAB.floor;
  }
  if (isWithin(x, z, CONTROL) || isWithin(x, z, ENTRY)) {
    return 0;
  }
  if (out >= CONTROL.east && out <= HALL.east && z > SIDE_DOOR.north && z < SIDE_DOOR.south) {
    return 0;
  }
  if (isWithin(x, z, DECK) && nearY > -1.6) {
    return 0;
  }
  if (Math.hypot(x - STATUE.x, z - STATUE.z) < STATUE.plate) {
    return STATUE.y;
  }
  if (isWithin(x, z, SHAFT)) {
    if (nearY > SHAFT.lift - 1.5 && Math.hypot(x - 34, z - 47) < 4.8) {
      return SHAFT.lift;
    }
    return SHAFT.floor;
  }
  if (x > 17 && x < SHAFT.west && z > LINK.north && z < LINK.south) {
    return -4.2;
  }
  if (Math.hypot((x - CAVE.x) / CAVE.across, (z - CAVE.z) / CAVE.along) < 1) {
    return caveFloorAt(x, z);
  }
  return null;
}

// The lumpy ice at the foot of the cave.
export function caveFloorAt(x, z) {
  const share = Math.hypot((x - CAVE.x) / CAVE.across, (z - CAVE.z) / CAVE.along);
  const lumps = Math.sin(x * 0.9 + 1) * Math.cos(z * 0.8) * 0.35 + Math.sin(x * 2.1 + z * 1.7) * 0.18;
  const nearPlate = Math.min(1, Math.max(0, Math.hypot(x - STATUE.x, z - STATUE.z) - STATUE.plate) / 5);
  return -4.7 + lumps * nearPlate + 3.4 * Math.max(0, share - 0.55) ** 2 * 4;
}

// Whether a place on the red balconies is behind their edge.
function isOnBalcony(x, z) {
  let edge = EAST_EDGE;
  if (x < 0) {
    edge = WEST_EDGE;
  }
  for (let index = 0; index < edge.length - 1; index += 1) {
    const [fromX, fromZ] = edge[index];
    const [toX, toZ] = edge[index + 1];
    if (z >= Math.min(fromZ, toZ) && z <= Math.max(fromZ, toZ)) {
      const share = (z - fromZ) / (toZ - fromZ);
      return Math.abs(x) >= Math.abs(fromX + (toX - fromX) * share);
    }
  }
  return false;
}

// The same for the station. The upper level counts for whoever is up there.
export function stationFloorAt(x, z, nearY) {
  const out = Math.abs(x);
  if (nearY > UPPER - 1.4) {
    if (Math.hypot(x, z) < STAGE.radius || (x < 0 && out < WING.outer && Math.abs(z) < STAGE.radius)) {
      return UPPER;
    }
    if (out >= WING.inner && out < WING.outer && z > WING.north && z < WING.south) {
      return UPPER;
    }
    if (x >= WING.outer - 1 && x < EXIT.to && Math.abs(z - EXIT.z) < EXIT.half) {
      return UPPER;
    }
    if (out >= WING.outer && out < WING.outer + LOCK.deep && UPPER_LOCKS.some((at) => { return Math.abs(z - at) < 2.1; })) {
      return UPPER;
    }
    if (z > PLATFORM.north && z < LEDGE_SOUTH + POD.depth && out < PLATFORM.half) {
      return LEDGE;
    }
    const stair = (out - PLATFORM.half) / (PLATFORM.steps * PLATFORM.stepDeep);
    if (stair >= 0 && stair < 1 && z > PLATFORM.stairNorth && z < PLATFORM.stairSouth) {
      return LEDGE + (UPPER - LEDGE) * stair;
    }
    if ((out < FLOOR.half && isOnBalcony(x, z)) || (out >= 9.4 && out < WALK.outer && z > PLATFORM.north && z < LEDGE_SOUTH)) {
      return UPPER;
    }
    if (out >= WALK.inner && out < WALK.outer && z >= WING.south && z < LEDGE_SOUTH) {
      return UPPER;
    }
  }
  if (out < LANDING.stairs && z > LANDING.foot && z <= LANDING.north) {
    return LANDING.height * ((z - LANDING.foot) / (LANDING.north - LANDING.foot));
  }
  if (out < LANDING.half && z > LANDING.north && z < LANDING.south) {
    return LANDING.height;
  }
  if (x < -10.4 && x > -FLOOR.half && z > -3.8 && z < 4 - (x + 10.4) * 1.05) {
    // The low island west of the stem.
    return ISLAND_HEIGHT;
  }
  if (out < FLOOR.half && z > FLOOR.north && z < FLOOR.south) {
    return 0;
  }
  if (out >= LOWER_BAY.from && out <= LOWER_BAY.to && z > LOWER_BAY.north && z < LOWER_BAY.south) {
    return 0;
  }
  if (out >= LOWER_LOCK.from && out < LOWER_LOCK.from + LOCK.deep && Math.abs(z - LOWER_LOCK.z) < 2.1) {
    return 0;
  }
  if (x >= LOWER_LOCK.from && x < LOWER_LOCK.to && Math.abs(z - LOWER_LOCK.z) < EXIT.half) {
    return 0;
  }
  return null;
}

/* ---- The pods ---- */

// The areas of whoever rides in a pod: four on the way up, then four on the way
// down, so that the riders of one pod see each other and nobody else.
const FIRST_RIDE_AREA = 2;

export function rideAreaOf(pod, isUp) {
  return FIRST_RIDE_AREA + pod + Number(!isUp) * PODS.length;
}

export function isRideArea(area) {
  return area >= FIRST_RIDE_AREA && area < FIRST_RIDE_AREA + PODS.length * 2;
}

// The pod an orb at `place` has flown into, or null: the place it comes out at in
// the end, and the `ride` there, in an area of its own.
export function podAt(area, place) {
  const pod = PODS.findIndex((x) => { return Math.abs(place.x - x) < 0.95; });
  if (pod < 0 || isRideArea(area)) {
    return null;
  }
  const isUp = area === CRYPT;
  let foot = LEDGE;
  let deep = place.z - LEDGE_SOUTH;
  let door = { area: CRYPT, at: [PODS[pod], HALL.ledge + 1.6, HALL.north + 2.8], yaw: Math.PI, pitch: 0 };
  if (isUp) {
    foot = HALL.ledge;
    deep = HALL.north - place.z;
    door = { area: STATION, at: [PODS[pod], LEDGE + 1.6, LEDGE_SOUTH - 2.8], yaw: 0, pitch: 0 };
  }
  const height = place.y - foot;
  if (deep < 0.75 || deep > POD.depth || height < -0.5 || height > POD.spring + POD.half) {
    return null;
  }
  return { ...door, ride: { area: rideAreaOf(pod, isUp), pod, isUp } };
}
