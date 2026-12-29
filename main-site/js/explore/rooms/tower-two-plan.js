// Explore: the measures of the Tower of Destiny 2, in metres. y 0 is the Courtyard's
// floor, +z leads to the City, +x to the Hangar and -x to the Bazaar. What several of
// the other tower-two files need is here: levels, outlines, lamps, the sun, floors,
// and which parts can be seen from where. The ground plan follows the map in the game.
import { ANNEX_AGES, ANNEX_FLOORS, ANNEX_LAMPS, ANNEX_MIST, HIGHS, annexPartAt, isAnnexSeenOutside, isSeenInAnnex } from "./tower-two-annex-plan.js";
import { CLIMB_AGES, CLIMB_FLOORS, CLIMB_LAMPS, CLIMB_MIST, HANGAR_AT, climbPartAt, movedBox } from "./tower-two-climb-plan.js";
import { DECK, SERVICE, gardenFloor } from "./tower-two-court-plan.js";

// How high the floors are. Those of the Annex are in tower-two-annex-plan.js, those of the
// way to the Hangar in tower-two-climb-plan.js.
export const LEVELS = {
  court: 0, bay: -1.35, zavala: -1.75, roof: 5.6, bazaar: -3.4, lawn: -3.9, ikora: -5, annex: HIGHS.hall, hangar: HANGAR_AT[1], wall: -9, ground: -340,
};

// The Courtyard. The garden in its middle is measured in tower-two-court-plan.js.
export const COURT = { left: -37, right: 30, back: -28, front: 34.8 };
export const BRIDGE = { back: -20, front: -9.5, left: -17.5, right: 15.5, low: 4.7, top: 6.3 };
// The arcade under the gallery on the west side, and the rooms behind it.
export const GALLERY = { front: -12.4, inner: -17.6, back: -37, north: -5, south: 34 };
export const VAULTS = [3.25, 6.05, 8.4, 11.2];
export const BANSHEE = { left: -31, right: -16.4, back: 19, front: 28.6 };
// The sunken bay with Rahool and Tess, whose west side is a curved flight of steps.
export const BAY = { x: 23.4, z: 8, radius: 9.6, right: 30, back: -1.6, front: 17.6 };
// The walkway above the bay, and the deck on the wall behind it.
// In the north, up to `step`, the upper level has no second storey: over it one sees the
// Traveler from the road to the Hangar.
export const TIER = { left: 30, right: 50, back: -4, front: 34.8, y: 2.4, top: 8.6, step: 14 };
export const TREE = { x: 18.6, z: 24.6, radius: 4.9 };
// The round steps behind the tree: between which angles (0 is east, a quarter turn is
// south), where they begin, how deep and high each is, and where the lawn above ends.
export const CORNER = { from: -0.6, to: 1.72, inner: 6.4, deep: 0.85, high: 0.42, count: 4, outer: 12.9 };
export const ZAVALA = { left: 7.6, right: 15.6, back: 36, front: 45 };

// The way to the Bazaar, and the inner yard with the green tree.
export const WAY = { left: -46, right: -37, back: 13.4, front: 19.8 };
export const FOYER = { left: -71, right: -46, back: 1.4, front: 23.4, top: 8.6, tree: [-58.6, 10.4] };
// One comes in on its terrace in the east, goes along the red wall in the south, down some
// steps to the west onto a landing, and from there down broad steps to the north.
export const FOYER_WAY = { east: -52, south: 17, first: [-58, -61.6], landing: -1.4, second: [17, 11.6], rail: -63.4 };
// The tunnel runs north from the yard and rises a little. At its end is a small landing
// with a barred gate, and a few steps go down to the west into a covered hall.
export const LANE = { left: -83, right: -54.9, back: -23.9, front: -16.1, turn: -60.4, rise: 0.8, steps: -63.4, hall: -74, roof: 1.5 };

// The Bazaar. The street runs west from the ivy portal to the gatehouse: a brown road with
// a pavement on each side. South of it are the tables under the orange sail (east) and
// the garden with its lawn (west), which ends in Ikora's round place over the City.
export const BAZAAR = { left: -120, right: -80, back: -25.4, front: -13, end: 2.4 };
export const ROAD = { back: -22.8, front: -17.2 };
export const TERRACE = { left: -97, right: -80, back: -13, front: 2.4 };
export const GARDEN = { left: -120, right: -97, back: -13, front: 8.4, way: [-111, -105.6] };
export const IKORA = { x: -108.2, z: 13.6, radius: 6.2 };
// The gatehouse: a dark room between two round arches, straight at the end of the street.
export const GATE = { left: -128, right: -120, back: -26, front: -14, thick: 1, top: 2.3, middle: -20, half: 2.5, spring: -0.6 };
// The green yard north of the street, with the steel door at its end that leads down to
// the Annex, and the seats under the ivy beside it.
export const SIDE_YARD = { left: -117, right: -105, back: -42, front: -26, door: [-113.2, -109.8], doorTop: -0.5 };
export const SEATS = { left: -105, right: -98.5, back: -31, front: -25.4 };
// The second yard behind the gatehouse, broad steps lower than the street, and in its
// south the hall under the red cloths, whose arches open to the City.
export const YARD = { left: -150, right: -128, back: -29, front: -8, steps: -132.4, stairs: [-23.2, -16.8] };
export const MONARCHY = { left: -147, right: -127.6, back: -8, front: 6, top: 0.4 };

// The Hangar with a great door at both ends, in the measures that its builders use.
// HANGAR_AT in tower-two-climb-plan.js moves all of it: builders, lamps and floors follow
// (onHangarLevel in tower-two-hangar-parts.js). HANGAR_BOX is where it really stands.
export const HANGAR = { left: 75, right: 135, back: -58, front: 20.4, top: 21 };
// The crew's lower floor in the west, `deep` under the rest, with a bay in the wall.
export const HANGAR_LOW = { left: 64, right: 78.4, back: -3, front: 12, deep: 1, top: 11 };
export const HANGAR_BOX = movedBox(HANGAR);
const HANGAR_LOW_BOX = movedBox(HANGAR_LOW);
// Both doors: round at their ends, widest at `bulge`, with a leaf that covers the east
// from `leaf` on. The aprons lie before them.
export const HANGAR_DOOR = { left: 82, right: 132, leaf: 119, top: 16.4, bulge: 5.6 };
export const HANGAR_APRONS = [{ left: 82, right: 132, back: -69.6, front: -58 }, { left: 82, right: 132, back: 20.4, front: 32 }];

// The grid that knows how much light gets where (tower-two-light.js): its first corner,
// how many cells of one metre it has along x, y and z, and the brightest a cell can be.
export const GRID = { from: [-186, -28, -70], count: [348, 56, 120] };
export const LAMP_MOST = 9;

// The way to the sun, high over the City, and the Traveler: whole again, just over the haze.
export const SUN_WAY = [-0.46, 0.62, 0.6];
export const TRAVELER = { at: [60, 835, 2500], radius: 800 };
// The wall round the City is a ring; the Tower stands at its north.
export const WALL = { z: 2700, radius: 2700, half: 46 };

// A way of length 1.
export function unit(way) {
  const size = Math.max(Math.hypot(way[0], way[1], way[2]), 0.0000001);
  return [way[0] / size, way[1] / size, way[2] / size];
}

// How high the round steps behind the tree are at this place.
export function cornerTop(x, z) {
  const far = Math.hypot(x - TREE.x, z - TREE.z);
  const angle = Math.atan2(z - TREE.z, x - TREE.x);
  if (far < CORNER.inner || far > CORNER.outer || angle < CORNER.from || angle > CORNER.to) {
    return 0;
  }
  return CORNER.high * Math.min(CORNER.count, Math.floor((far - CORNER.inner) / CORNER.deep) + 1);
}

// The lamps that light what is round them: [x, y, z], how far, colour, strength,
// and the part they are in, so that none shines through a wall.
const WARM = [1, 0.62, 0.32];
const PALE = [1, 0.88, 0.7];
const COLD = [0.55, 0.72, 1];
export const LAMPS = [
  { part: "gallery", at: [-15.6, 3.6, -1.2], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-15.6, 3.6, 4.4], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-15.6, 3.6, 10], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-14.8, 3.2, 16], reach: 9, colour: PALE, strength: 1.8 },
  { part: "banshee", at: [-20, 3, 21.4], reach: 9, colour: COLD, strength: 2.6 },
  { part: "banshee", at: [-25, 3, 23], reach: 9, colour: COLD, strength: 1.8 },
  { part: "banshee", at: [-28.8, 2.6, 26.6], reach: 8, colour: WARM, strength: 3.2 },
  { part: "banshee", at: [-19, 2.9, 26.8], reach: 8, colour: PALE, strength: 1.8 },
  { part: "shaxx", at: [-22, 3.4, 31.6], reach: 10, colour: COLD, strength: 1.8 },
  { part: "shaxx", at: [-28, 3.4, 31.6], reach: 10, colour: COLD, strength: 1.4 },
  { part: "bay", at: [28.4, 0.8, 3.4], reach: 8, colour: WARM, strength: 1.8 },
  { part: "bay", at: [26, 0.8, 15.6], reach: 8, colour: COLD, strength: 2 },
  { part: "way", at: [-28, 2.6, 16.6], reach: 10, colour: WARM, strength: 2.6 },
  { part: "service", at: [-42.6, 3.4, 29], reach: 11, colour: PALE, strength: 3 },
  { part: "service", at: [-42.4, 3.6, 16.6], reach: 10, colour: PALE, strength: 3 },
  { part: "service", at: [-42.2, 3.4, 4], reach: 11, colour: PALE, strength: 3 },
  { part: "foyer", at: [-60, -1.6, 2.6], reach: 10, colour: WARM, strength: 1.6 },
  { part: "foyer", at: [-67, -1.2, 20.6], reach: 10, colour: [1, 0.5, 0.3], strength: 2 },
  { part: "foyer", at: [-55, 2, 20], reach: 9, colour: [1, 0.74, 0.5], strength: 1 },
  { part: "foyer", at: [-49, 2.6, 10], reach: 10, colour: WARM, strength: 1.4 },
  { part: "lane", at: [-58, -0.4, -3], reach: 10, colour: [1, 0.42, 0.16], strength: 0.9 },
  { part: "lane", at: [-57.8, -0.2, -10], reach: 9, colour: [1, 0.74, 0.36], strength: 0.8 },
  { part: "lane", at: [-57.6, 0.6, -20], reach: 10, colour: [1, 0.34, 0.12], strength: 1.9 },
  { part: "lane", at: [-68, 0.6, -20], reach: 9, colour: [0.56, 0.62, 0.8], strength: 0.5 },
  { part: "bazaar", at: [-91, -1, -27], reach: 7, colour: PALE, strength: 1.2 },
  { part: "gate", at: [-124, 0.6, -20], reach: 10, colour: [1, 0.62, 0.4], strength: 1.6 },
  { part: "gate", at: [-124.6, -1.6, -28.6], reach: 7, colour: [0.24, 0.9, 0.8], strength: 1.4 },
  { part: "side", at: [-111, -1.4, -40], reach: 11, colour: [1, 0.44, 0.3], strength: 0.8 },
  { part: "side", at: [-111.5, -1.6, -43.4], reach: 8, colour: [0.3, 0.96, 0.84], strength: 1.2 },
  { part: "side", at: [-108, -2.2, -39.6], reach: 6, colour: [1, 0.6, 0.28], strength: 0.9 },
  { part: "yard", at: [-138, -3, -27.4], reach: 8, colour: [0.3, 0.92, 0.82], strength: 1.4 },
  { part: "monarchy", at: [-140, -1, 0], reach: 13, colour: [1, 0.46, 0.18], strength: 2.8 },
  { part: "monarchy", at: [-131.6, -1.6, 0], reach: 10, colour: [1, 0.56, 0.26], strength: 2 },
  ...ANNEX_LAMPS,
  ...CLIMB_LAMPS,
  ...[
    { at: [105, 15, -40], reach: 46, colour: [0.68, 0.76, 1], strength: 11 },
    { at: [105, 15, -2], reach: 46, colour: [0.7, 0.77, 1], strength: 9 },
    { at: [104, 9, -52], reach: 30, colour: [0.74, 0.82, 1], strength: 7 },
    { at: [104, 9, 14], reach: 30, colour: [0.8, 0.86, 1], strength: 7 },
    { at: [85, 12.6, -48], reach: 24, colour: [0.74, 0.84, 1], strength: 5.4 },
    { at: [84.6, 12.8, -20], reach: 22, colour: [0.74, 0.8, 1], strength: 5 },
    { at: [84, 7, -13.4], reach: 20, colour: [0.72, 0.8, 1], strength: 4.6 },
    { at: [117, 8, -50.6], reach: 18, colour: [0.74, 0.84, 1], strength: 6 },
    { at: [116.6, 8, 13], reach: 18, colour: [0.74, 0.84, 1], strength: 5 },
    { at: [90, 8, 28.6], reach: 18, colour: [0.8, 0.86, 1], strength: 5 },
    { at: [125, 13, -22], reach: 26, colour: [0.7, 0.78, 1], strength: 4 },
    { at: [86.4, 1.4, -32], reach: 13, colour: [1, 0.36, 0.2], strength: 2.2 },
    { at: [86.6, 1.4, -3], reach: 13, colour: [1, 0.36, 0.2], strength: 2.2 },
    { at: [79.6, 3, -51.6], reach: 12, colour: [0.36, 0.96, 0.84], strength: 3.4 },
    { at: [70, 7.6, 4], reach: 17, colour: [0.84, 0.86, 1], strength: 6.4 },
    { at: [86, 5.4, 13], reach: 15, colour: [0.8, 0.86, 1], strength: 3.6 },
    { at: [81.6, 4, 3], reach: 12, colour: PALE, strength: 2.4 },
    { at: [81, 4.2, -23], reach: 14, colour: [0.7, 0.9, 1], strength: 3 },
    { at: [130, 4.6, -14], reach: 20, colour: WARM, strength: 3 },
    { at: [114, 3.4, -13], reach: 15, colour: [1, 0.66, 0.3], strength: 1.5 },
    { at: [128, 6, 8], reach: 20, colour: PALE, strength: 3 },
    { at: [128, 6, -46], reach: 20, colour: [0.74, 0.82, 1], strength: 3.4 },
  ].map(({ at: [x, y, z], ...lamp }) => {
    return { part: "hangar", at: [x + HANGAR_AT[0], y + LEVELS.hangar, z], ...lamp };
  }),
];

// How thick the air is in each room: how much light a metre of it sends back.
export const MIST = { ...ANNEX_MIST, ...CLIMB_MIST, lane: 0.008, hangar: 0.004 };

// How dirty a room is, from 0 to 1, where it isn't as usual.
export const AGES = { ...ANNEX_AGES, ...CLIMB_AGES, hangar: 0.26 };

function isIn(x, z, { left, right, back, front }) {
  return x > left && x < right && z > back && z < front;
}

// Which part of the Tower a place is in: a room, or "open" for all that is outside.
export function partAt(x, y, z) {
  const overHangar = y - LEVELS.hangar;
  if (overHangar > -HANGAR_LOW.deep - 1 && overHangar < HANGAR.top && isIn(x, z, HANGAR_BOX)) {
    return "hangar";
  }
  if (overHangar > -HANGAR_LOW.deep - 1 && overHangar < HANGAR_LOW.top && isIn(x, z, HANGAR_LOW_BOX)) {
    return "hangar";
  }
  const climbing = climbPartAt(x, y, z);
  if (climbing !== null) {
    return climbing;
  }
  const below = annexPartAt(x, y, z);
  if (below !== null) {
    return below;
  }
  return "open";
}

// What is drawn in each room besides everything out in the open ("open" is that).
const ROOM_SEES = {
  hangar: ["hangar", "ships", "shaft", "sky", "wall", "glare"],
  shaft: ["shaft", "hangar", "ships", "loft", "sky", "wall", "glare"],
  loft: ["loft", "shaft", "rise", "sky", "wall", "glare"],
  rise: ["rise", "loft", "court", "sky", "wall"],
};

// North of here the teal stairs lie open before one who stands in the upper hall.
const LOFT_SEES_ROAD = -17;

// Whether a group of meshes can be seen by an eye in `part` at this place.
export function isSeen(group, part, x, y, z) {
  if (part !== "open") {
    if (ROOM_SEES[part] === undefined) {
      return isSeenInAnnex(group, part, x, y, z);
    }
    if (group === "loft" && part === "hangar") {
      // From its south one looks round the corner at the head of the shaft.
      return z > 6;
    }
    if (part === "loft" && (group === "hangar" || group === "ships")) {
      // Down the shaft, from the steps at its head.
      return z > -3;
    }
    if (group === "court" && part === "loft") {
      // Up the teal stairs one sees a bit of the road.
      return x < 70 && z < LOFT_SEES_ROAD;
    }
    return ROOM_SEES[part].includes(group);
  }
  const isBelowSeen = isAnnexSeenOutside(group, x, y, z);
  if (isBelowSeen !== null) {
    return isBelowSeen;
  }
  if (group === "hangar" || group === "ships") {
    // Its doors open to the mountains and to the City, and its windows to the east.
    return z < -50 || x > HANGAR_BOX.right - 15 || (x > HANGAR_BOX.left && z > HANGAR.front - 2) || z > 26;
  }
  if (group === "glare") {
    // Only an eye in the dark hall sees the daylight that pale.
    return false;
  }
  if (group === "shaft") {
    return false;
  }
  if (group === "loft") {
    // Its balcony is open to the mountains.
    return z < -40;
  }
  if (group === "rise") {
    // Its opening looks along the road into the Courtyard, and it stands open below.
    return x > 6 && x < 41 && z > -32 && z < 12 && y < 9;
  }
  if (group === "foyer") {
    // The inner yard and the tunnel can't be seen from the far end of the street.
    return x > -92 || y > 6 || z < -50 || z > 24;
  }
  if (group === "yard") {
    // The second yard lies behind the gatehouse, and the green yard behind the houses.
    // Through its two arches one looks into it from the covered hall in the east on.
    return x < -76 || (x < LANE.turn && z < LANE.front + 0.6 && z > LANE.back - 0.6) || y > 8 || z < -50 || z > 40;
  }
  return true;
}

// Whether a piece can be left out for an eye that is far outside the whole Tower. `leaves`
// says when: "far" for small things and the insides of rooms, which are gone from any side,
// "behind" for what the great wall hides from the north. Pieces without it always stay.
const WHOLE = { left: -150, right: 160, low: -30, high: 24, back: -67, front: 45 };
// How far out that is for small things: with fewer details (0 low, 2 high) they go sooner.
const FAR_OUT = { 2: 64, 1: 40, 0: 14 };
const FAR_NORTH = 60;
export function isLeftOut(leaves, x, y, z, detail) {
  if (leaves === undefined) {
    return false;
  }
  const north = WHOLE.back - z;
  if (north > FAR_NORTH) {
    return true;
  }
  const across = Math.max(WHOLE.left - x, x - WHOLE.right, 0);
  const upright = Math.max(WHOLE.low - y, y - WHOLE.high, 0);
  const along = Math.max(north, z - WHOLE.front, 0);
  return leaves === "far" && Math.hypot(across, upright, along) > FAR_OUT[detail];
}

// The floors: { box, y } with `to` for a slope or a flight of stairs, whose height goes
// from y at the back to `to` at the front, or from y at the left to `to` at the right
// when `isAcross`.
const FLOORS = [
  { box: COURT, y: 0 },
  { box: DECK, y: 0 },
  { box: { ...DECK, right: DECK.edge }, y: DECK.high },
  { box: { left: SERVICE.left, right: SERVICE.right, back: WAY.back, front: SERVICE.front }, y: 0 },
  { box: { left: GALLERY.back, right: GALLERY.front, back: GALLERY.north, front: GALLERY.south }, y: LEVELS.roof },
  { box: { ...BRIDGE, left: BRIDGE.left - 6, right: 36 }, y: BRIDGE.top },
  { box: TIER, y: TIER.y },
  { box: { ...TIER, left: TIER.left + 6, back: TIER.step }, y: TIER.top },
  { box: { left: ZAVALA.left, right: ZAVALA.right, back: 34.8, front: ZAVALA.back }, y: 0, to: LEVELS.zavala },
  { box: ZAVALA, y: LEVELS.zavala },
  { box: WAY, y: 0 },
  { box: { ...FOYER, left: FOYER_WAY.east }, y: 0 },
  { box: { ...FOYER, left: FOYER_WAY.first[0], back: FOYER_WAY.south }, y: 0 },
  { box: { left: FOYER_WAY.first[1], right: FOYER_WAY.first[0], back: FOYER_WAY.south, front: FOYER.front }, y: FOYER_WAY.landing, to: 0, isAcross: true },
  { box: { ...FOYER, right: FOYER_WAY.first[1], back: FOYER_WAY.south }, y: FOYER_WAY.landing },
  { box: { left: FOYER.left, right: FOYER_WAY.rail, back: FOYER_WAY.second[1], front: FOYER_WAY.second[0] }, y: LEVELS.bazaar, to: FOYER_WAY.landing },
  { box: FOYER, y: LEVELS.bazaar },
  { box: { left: LANE.turn, right: LANE.right, back: LANE.front, front: FOYER.back }, y: LEVELS.bazaar + LANE.rise, to: LEVELS.bazaar },
  { box: { left: LANE.turn, right: LANE.right, back: LANE.back, front: LANE.front }, y: LEVELS.bazaar + LANE.rise },
  { box: { left: LANE.steps, right: LANE.turn, back: LANE.back, front: LANE.front }, y: LEVELS.bazaar, to: LEVELS.bazaar + LANE.rise, isAcross: true },
  { box: { left: LANE.left, right: LANE.steps, back: LANE.back, front: LANE.front }, y: LEVELS.bazaar },
  { box: { ...BAZAAR, right: BAZAAR.right + 1 }, y: LEVELS.bazaar },
  { box: TERRACE, y: LEVELS.bazaar + 0.12 },
  // The way and the beds between the street and the lawn, and the bank down to the grass.
  // They reach a hair into each other, or one could sink through the seams.
  { box: { ...GARDEN, back: -13.02, front: -6.58 }, y: LEVELS.bazaar },
  { box: { ...GARDEN, back: -6.6, front: -3.98 }, y: LEVELS.bazaar, to: LEVELS.lawn },
  { box: { ...GARDEN, back: -4 }, y: LEVELS.lawn },
  { box: { ...GATE, right: GATE.right + 0.1, left: GATE.left - 0.1 }, y: LEVELS.bazaar },
  { box: SIDE_YARD, y: LEVELS.bazaar },
  { box: { ...SEATS, front: SEATS.front + 0.1 }, y: LEVELS.bazaar },
  { box: YARD, y: LEVELS.ikora },
  { box: { left: YARD.steps, right: YARD.right, back: YARD.stairs[0], front: YARD.stairs[1] }, y: LEVELS.ikora, to: LEVELS.bazaar, isAcross: true },
  { box: MONARCHY, y: LEVELS.ikora },
  ...ANNEX_FLOORS,
  ...CLIMB_FLOORS,
  { box: HANGAR_BOX, y: LEVELS.hangar },
  { box: { ...HANGAR_LOW_BOX, right: HANGAR_BOX.left }, y: LEVELS.hangar - HANGAR_LOW.deep },
  ...HANGAR_APRONS.map((box) => {
    return { box: movedBox(box), y: LEVELS.hangar };
  }),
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
  for (const { box, y, to, isAcross = false } of FLOORS) {
    if (!isIn(x, z, box)) {
      continue;
    }
    if (isAcross) {
      offer(y + ((to - y) * (x - box.left)) / (box.right - box.left));
    } else if (to !== undefined) {
      offer(y + ((to - y) * (z - box.back)) / (box.front - box.back));
    } else if (box === COURT) {
      const inGarden = gardenFloor(x, z);
      const isInBay = z > BAY.back && z < BAY.front && (x > BAY.x || Math.hypot(x - BAY.x, z - BAY.z) < BAY.radius);
      if (inGarden !== null) {
        offer(gardenFloor(x, z, true));
        offer(inGarden);
      } else if (isInBay) {
        offer(LEVELS.bay);
      } else {
        offer(cornerTop(x, z));
      }
    } else if (box === HANGAR_BOX && isIn(x, z, HANGAR_LOW_BOX)) {
      offer(LEVELS.hangar - HANGAR_LOW.deep);
    } else {
      offer(y);
    }
  }
  const aside = Math.hypot(x - IKORA.x, z - IKORA.z);
  if (aside < IKORA.radius) {
    offer(LEVELS.lawn);
  }
  return best;
}
