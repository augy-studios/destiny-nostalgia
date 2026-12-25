// Explore: the measures of the Tower of the first Destiny, in metres. y 0 is the
// upper plaza, -z leads into the Tower, +z to the City. What several of the other
// tower-one files need is here: levels, outlines, lamps, the sun, and which parts
// can be seen from where.

// How high the floors are.
export const LEVELS = { upper: 0, lower: -1.35, walk: 1.2, door: 1.5, north: 2.4, crucible: -5.4, gallery: -8, hall: -10.2, hangar: -5, cult: 0.2, ground: -430 };

// The plaza: the City's rail and the curved steps are arcs round these middles.
export const RAIL = { z: -53.5, radius: 83, side: 33.6 };
export const STEPS = { z: 48, radius: 40, count: 6, run: 0.56, side: 31 };
export const MEDAL = { x: 0, z: 20.5, radius: 6 };
export const KIOSK = { x: -13.5, z: 2.5, radius: 6.6 };
export const VAULTS = [[10.5, -7.5, 0.1], [14.6, -0.4, -0.2], [12.4, 6, 0.3], [18.8, 5.2, 0]];
export const PLANTERS = [[-7.6, 9.6], [7.6, 9.6], [-19, 13.4], [19, 13.4]];
// The open stairs down to the Hall.
export const STAIRWELL = { side: 3.4, front: -6, back: -16.5 };
// The lines of the two buildings beside the plaza, from the City inwards.
export const LEFT_LINE = [[-36, 21], [-41, 15], [-43, 9], [-43.6, 3], [-43, -5], [-41, -13], [-37, -20], [-30, -25.4], [-22, -28]];
export const RIGHT_LINE = [[34.6, 20], [37, 14], [38.4, 8], [39, 2], [38.6, -5], [37, -12], [34.4, -19], [31.6, -25]];
export const LEFT_DOOR = { x: -43.4, z: 6 };
export const RIGHT_DOOR = { x: 38.7, z: 7 };

// The deck over the Hall, and the two spires that stand on its wings.
export const WALK = { side: 21, wing: 35, wingFront: -53, wingBack: -73, back: -99, front: -30, inner: 9.4 };
export const SPIRES = [[-26, -63], [26, -63]];
export const SPIRE_HEIGHT = 122;
export const BOX = { side: 9.4, front: -31, back: -50, height: 9.5 };

// The Hall of Guardians under it.
export const HALL = { side: 12, sunk: 7.6, front: -48, back: -97, top: -0.4, stepsFront: -63, stepsBack: -88.4 };
export const CRUCIBLE = { side: 8.4, front: -16.5, back: -41 };

// Tower North.
export const LOBBY = { left: -58, right: -44, front: 11, back: 1 };
export const LOUNGE = { left: -67, right: -57.4, front: 11, back: -27 };
export const CLOTHS = { left: -67, right: -46, front: -20.5, back: -35 };
export const OBSERVATORY = { x: -88, z: -4, radius: 17.6, pit: 8.4, height: 19 };
// The gallery round it, from its angle beside the Outfitter to its far end.
export const GALLERY = { inner: 23, outer: 31, from: -0.62, to: -2.75 };

// The Hangar and the way to it, which bends twice.
export const PASSAGE = [[39, 7], [47.4, 5.4], [50.2, 1], [41.6, -17], [41.6, -25], [65, -25]];
export const HANGAR = { left: 61, right: 116, front: -3, back: -97, top: 13, nook: 53, nookFront: -39, nookBack: -54 };
export const PIT = { left: 72, right: 104, front: -25, back: -59.4, depth: 7 };
export const CULT = { left: 69, right: 97, front: -78, back: -96.5 };
// The bar in the old hull beside it, and the round music player on its left wall.
export const LOUNGE_BAR = { left: 97.6, right: 114.6, front: -79, back: -96.4, middle: 106.2, counter: -92.6, top: 0 };
export const JUKEBOX = { at: [98.2, -2.7, -87.4] };

// The way to the low sun over the City, a little to the right of the Traveler.
export const SUN_WAY = [-0.7, 0.25, 0.62];
export const TRAVELER = { at: [-430, 1500, 2800], radius: 1310 };

// A way of length 1.
export function unit(way) {
  const size = Math.max(Math.hypot(way[0], way[1], way[2]), 0.0000001);
  return [way[0] / size, way[1] / size, way[2] / size];
}

// Where an arc round (0, middle) is at `x`, on the side of the City (1) or not (-1).
export function arcAt(middle, radius, x, side) {
  return middle + side * Math.sqrt(Math.max(radius * radius - x * x, 0));
}

// A line of places [x, z] at `share` of its length, bent softly at its corners.
export function alongLine(line, share) {
  const place = Math.max(0, Math.min(1, share)) * (line.length - 1);
  const index = Math.min(Math.floor(place), line.length - 2);
  const inside = place - index;
  const before = line[Math.max(index - 1, 0)];
  const from = line[index];
  const to = line[index + 1];
  const after = line[Math.min(index + 2, line.length - 1)];
  return [0, 1].map((axis) => {
    const pull = (to[axis] - before[axis]) / 2;
    const next = (after[axis] - from[axis]) / 2;
    const square = inside * inside;
    const cube = square * inside;
    return (2 * cube - 3 * square + 1) * from[axis] + (cube - 2 * square + inside) * pull + (3 * square - 2 * cube) * to[axis] + (cube - square) * next;
  });
}

// The lamps that light what is round them: [x, y, z], how far, colour, strength,
// and the part they are in, so that none shines through a wall.
const WARM = [1, 0.62, 0.32];
const PALE = [1, 0.86, 0.68];
const RED = [1, 0.2, 0.12];
export const LAMPS = [
  { part: "stairs", at: [0, 1.6, -15], reach: 12, colour: WARM, strength: 2.2 },
  { part: "hall", at: [0, -2.4, -19], reach: 11, colour: [1, 0.72, 0.5], strength: 1.5 },
  { part: "hall", at: [-5.6, -2.6, -30], reach: 10, colour: [1, 0.6, 0.36], strength: 2.6 },
  { part: "hall", at: [3.6, -2.2, -31], reach: 13, colour: [1, 0.56, 0.5], strength: 2.4 },
  { part: "hall", at: [0, -4, -45], reach: 10, colour: [0.8, 0.62, 0.6], strength: 1.1 },
  { part: "hall", at: [0, -5.4, -72], reach: 15, colour: [1, 0.8, 0.5], strength: 5 },
  { part: "hall", at: [0, -5.4, -81], reach: 14, colour: [1, 0.76, 0.46], strength: 4 },
  { part: "hall", at: [-10.4, -4.6, -67], reach: 13, colour: [0.42, 0.55, 1], strength: 3.8 },
  { part: "hall", at: [10.4, -4.6, -67], reach: 13, colour: [0.42, 0.55, 1], strength: 3.8 },
  { part: "hall", at: [-10.4, -4.6, -80], reach: 13, colour: [0.42, 0.55, 1], strength: 3.4 },
  { part: "hall", at: [10.4, -4.6, -80], reach: 13, colour: [0.42, 0.55, 1], strength: 3.4 },
  { part: "hall", at: [0, -3.4, -91], reach: 13, colour: [1, 0.66, 0.3], strength: 3.4 },
  { part: "walk", at: [0, 4.6, -46], reach: 13, colour: WARM, strength: 2.4 },
  { part: "plaza", at: [KIOSK.x, 1.7, KIOSK.z + 5.6], reach: 9, colour: WARM, strength: 1.5 },
  { part: "plaza", at: [KIOSK.x + 5.6, 1.7, KIOSK.z - 2], reach: 9, colour: WARM, strength: 1.5 },
  { part: "plaza", at: [28.6, 2.8, -18.4], reach: 12, colour: WARM, strength: 2.6 },
  { part: "plaza", at: [31.2, 2.4, -2.6], reach: 9, colour: [1, 0.36, 0.2], strength: 3 },
  { part: "plaza", at: [-20, 2.8, -24.6], reach: 10, colour: WARM, strength: 1.8 },
  { part: "north", at: [-46.6, 4.6, 6], reach: 12, colour: [1, 0.4, 0.3], strength: 1.3 },
  { part: "north", at: [-54, 5, 6], reach: 12, colour: [1, 0.36, 0.26], strength: 1.4 },
  { part: "north", at: [-60, 4.7, 3], reach: 11, colour: WARM, strength: 0.9 },
  { part: "north", at: [-60, 4.7, -9], reach: 11, colour: [1, 0.56, 0.36], strength: 0.9 },
  { part: "north", at: [-61.4, 3.4, -17.4], reach: 9, colour: [1, 0.84, 0.62], strength: 2.4 },
  { part: "north", at: [-50.4, 5, -30], reach: 13, colour: PALE, strength: 2.6 },
  { part: "north", at: [-70, 5.2, -29], reach: 14, colour: [0.9, 0.6, 0.6], strength: 1.5 },
  { part: "observatory", at: [-92, 8.4, -16.6], reach: 17, colour: [1, 0.7, 0.42], strength: 4.6 },
  { part: "observatory", at: [-78.6, 5.6, 5.4], reach: 13, colour: WARM, strength: 2.6 },
  { part: "observatory", at: [-75, 5.4, -8], reach: 12, colour: WARM, strength: 1.8 },
  { part: "observatory", at: [-88, 9.6, -4], reach: 9, colour: [0.25, 1, 0.8], strength: 0.24 },
  { part: "observatory", at: [-101, 5.4, 1], reach: 13, colour: WARM, strength: 1.5 },
  { part: "passage", at: [43, 3.6, 6], reach: 11, colour: WARM, strength: 2 },
  { part: "passage", at: [48, 1, -2], reach: 11, colour: PALE, strength: 1.6 },
  { part: "passage", at: [43, -1.6, -14], reach: 12, colour: PALE, strength: 1.8 },
  { part: "passage", at: [48, -2, -25], reach: 13, colour: WARM, strength: 1.8 },
  { part: "hangar", at: [68, 1, -30], reach: 20, colour: [0.66, 0.66, 1], strength: 4.4 },
  { part: "hangar", at: [58, -0.6, -47], reach: 17, colour: [1, 0.7, 0.55], strength: 3.6 },
  { part: "hangar", at: [68, 2, -66], reach: 14, colour: [1, 0.36, 0.5], strength: 3.4 },
  { part: "hangar", at: [82, 3.4, -82], reach: 20, colour: PALE, strength: 6.6 },
  { part: "hangar", at: [101.2, -1, -86.6], reach: 8, colour: [0.72, 0.86, 1], strength: 2.4 },
  { part: "hangar", at: [106.2, -1.9, -93.6], reach: 11, colour: [0.86, 0.88, 1], strength: 2.7 },
  { part: "hangar", at: [111, -1.8, -85.4], reach: 9, colour: [1, 0.4, 0.3], strength: 2.2 },
  { part: "hangar", at: [103.4, -1.4, -88], reach: 7, colour: [0.9, 0.86, 0.9], strength: 1.5 },
  { part: "hangar", at: [92, 8, -66], reach: 34, colour: [0.56, 0.55, 1], strength: 5.6 },
  { part: "hangar", at: [92, 8, -44], reach: 34, colour: [0.58, 0.57, 1], strength: 6.4 },
  { part: "hangar", at: [92, 8, -18], reach: 34, colour: [0.58, 0.57, 1], strength: 6.4 },
  { part: "hangar", at: [75, 3.4, -57], reach: 20, colour: [0.72, 0.56, 1], strength: 12 },
];

function isIn(x, z, left, right, back, front) {
  return x > left && x < right && z > back && z < front;
}

// Which part of the Tower a place is in: a room, or "open" for all that is outside.
export function partAt(x, y, z) {
  if (y > LEVELS.hall - 1 && y < -0.1 && isIn(x, z, -HALL.side, HALL.side, HALL.back - 0.5, STAIRWELL.front)) {
    return "hall";
  }
  if (y > -12 && y < HANGAR.top && isIn(x, z, HANGAR.nook, HANGAR.right, HANGAR.back, HANGAR.front) && (x > HANGAR.left || z < HANGAR.nookFront)) {
    return "hangar";
  }
  if (y > -7 && y < 5 && (isIn(x, z, 38.8, 52, -28, 9.6) || isIn(x, z, 39, 62, -28, -22))) {
    return "passage";
  }
  const { radius, height } = OBSERVATORY;
  if (y > LEVELS.north - 3 && y < LEVELS.north + height && Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z) < radius) {
    return "observatory";
  }
  const inNorth = isIn(x, z, LOBBY.left, LOBBY.right, LOBBY.back, LOBBY.front) || isIn(x, z, LOUNGE.left, LOUNGE.right, LOUNGE.back, LOUNGE.front)
    || isIn(x, z, CLOTHS.left, CLOTHS.right, CLOTHS.back, CLOTHS.front);
  if (inNorth && y > 0.5 && y < LEVELS.north + 4) {
    return "north";
  }
  return "open";
}

// What is drawn in each room besides everything out in the open ("open" is that).
// Outside, each room shows from where one can look into it.
const ROOM_SEES = {
  hall: ["stairs", "hall", "sky"],
  passage: ["passage", "hangar", "ships", "plaza", "north", "sky", "open", "trees"],
  hangar: ["hangar", "ships", "passage", "sky", "shell"],
  north: ["north", "observatory", "plaza", "open", "trees", "sky", "shell"],
  observatory: ["observatory", "north", "open", "sky", "shell"],
};

// Whether a group of meshes can be seen by an eye in `part` at this place.
export function isSeen(group, part, x, y, z) {
  if (part !== "open") {
    return ROOM_SEES[part].includes(group);
  }
  if (group === "hall") {
    // Down the stairs, or through the great window at the end.
    return (Math.abs(x) < 16 && z > -22 && z < 34 && y < 14) || (z < HALL.back && y < 6);
  }
  if (group === "stairs") {
    return z > -26;
  }
  if (group === "hangar" || group === "ships") {
    // Its open side looks to the right, away from the plaza.
    return x > 100 || (z > 0 && x > 50) || z < -100;
  }
  if (group === "passage") {
    return y > -2 && y < 7 && x > 8 && x < 40 && z > -16 && z < 30;
  }
  if (group === "north") {
    return x < -56 || (x < 4 && y < 8 && z > -14 && z < 30);
  }
  if (group === "observatory") {
    return x < -56 || y > 12 || z > 24;
  }
  return true;
}

// The floors: { box: [left, right, back, front], y } with `to` for a slope or a
// flight of stairs, whose height goes from y at the back to `to` at the front, or
// at the right when `isAcross`.
const FLOORS = [
  { box: [-46, 40, -28, 30], y: 0 },
  { box: [-WALK.side, WALK.side, WALK.back, WALK.front], y: LEVELS.walk },
  { box: [-WALK.wing, WALK.wing, WALK.wingBack, WALK.wingFront], y: LEVELS.walk },
  { box: [-3.2, 3.2, -16.5, -6], y: LEVELS.crucible, to: 0 },
  { box: [-CRUCIBLE.side, CRUCIBLE.side, CRUCIBLE.back, -16.5], y: LEVELS.crucible },
  { box: [-3, 3, -48, CRUCIBLE.back], y: LEVELS.gallery, to: LEVELS.crucible },
  { box: [-HALL.side, HALL.side, HALL.back, HALL.front], y: LEVELS.gallery },
  { box: [LOBBY.left, LOBBY.right, LOBBY.back, LOBBY.front], y: LEVELS.north },
  { box: [LOUNGE.left, LOUNGE.right, LOUNGE.back, LOUNGE.front], y: LEVELS.north },
  { box: [CLOTHS.left, CLOTHS.right, CLOTHS.back, CLOTHS.front], y: LEVELS.north },
  { box: [39, 49, 3, 9], y: LEVELS.door },
  { box: [40, 52, -17, 3], y: LEVELS.hangar, to: LEVELS.door },
  { box: [39.6, 61, -27.2, -17], y: LEVELS.hangar },
  { box: [HANGAR.left, HANGAR.right + 6, HANGAR.back, HANGAR.front], y: LEVELS.hangar },
  { box: [HANGAR.nook, HANGAR.left, HANGAR.nookBack, HANGAR.nookFront], y: LEVELS.hangar },
  { box: [CULT.left, CULT.right, CULT.back, CULT.front], y: LEVELS.cult },
];

// The floor under a place, or null. `nearY` is how high one is; without it the
// highest counts.
export function floorAt(x, z, nearY = 1000) {
  let best = null;
  function offer(height) {
    if (height <= nearY + 0.6 && (best === null || height > best)) {
      best = height;
    }
  }
  for (const { box, y, to } of FLOORS) {
    if (!isIn(x, z, box[0], box[1], box[2], box[3])) {
      continue;
    }
    if (to !== undefined) {
      offer(y + ((to - y) * (z - box[2])) / (box[3] - box[2]));
    } else if (y === 0) {
      const isOnPlaza = z < arcAt(RAIL.z, RAIL.radius, x, 1);
      const isInSteps = Math.hypot(x, z - STEPS.z) < STEPS.radius - 2;
      const isInWell = isIn(x, z, -STAIRWELL.side, STAIRWELL.side, STAIRWELL.back, STAIRWELL.front);
      if (isOnPlaza && isInSteps) {
        offer(LEVELS.lower);
      } else if (isOnPlaza && !isInWell) {
        offer(0);
      }
    } else if (y === LEVELS.hangar && isIn(x, z, PIT.left, PIT.right, PIT.back, PIT.front)) {
      offer(y - PIT.depth);
    } else if (y === LEVELS.gallery && Math.abs(x) < HALL.sunk && z < HALL.stepsFront && z > HALL.stepsBack) {
      offer(LEVELS.hall);
    } else {
      offer(y);
    }
  }
  const aside = Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z);
  if (aside < OBSERVATORY.radius) {
    offer(LEVELS.north);
  } else if (aside > GALLERY.inner && aside < GALLERY.outer) {
    const angle = Math.atan2(z - OBSERVATORY.z, x - OBSERVATORY.x);
    if (angle < GALLERY.from && angle > GALLERY.to) {
      offer(LEVELS.north);
    }
  }
  return best;
}
