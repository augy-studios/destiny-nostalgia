// Explore: the measures of the Tower of Destiny 2, in metres. y 0 is the Courtyard's
// floor, +z leads to the City, +x to the Hangar and -x to the Bazaar. What several of
// the other tower-two files need is here: levels, outlines, lamps, the sun, floors,
// and which parts can be seen from where. The ground plan follows the map in the game.

// How high the floors are.
export const LEVELS = {
  court: 0, bay: -1.35, zavala: -1.75, roof: 5.6, bazaar: -3.4, ikora: -5, annex: -15.5, annexPit: -25, forge: -3.4, hangar: 0, hangarPit: -6.5, wall: -9, ground: -340,
};

// The Courtyard. The pit with its grating is a wedge that widens towards the City.
export const COURT = { left: -37, right: 30, back: -28, front: 34.8 };
export const PIT = { back: 4, front: 31, backLeft: -3.4, backRight: 3.6, frontLeft: -6.4, frontRight: 8.2, deep: 1.1 };
export const BRIDGE = { back: -20, front: -9.5, left: -17.5, right: 15.5, low: 4.7, top: 6.3 };
// The arcade under the gallery on the west side, and the rooms behind it.
export const GALLERY = { front: -12.4, inner: -17.6, back: -37, north: -5, south: 34 };
export const VAULTS = [3.25, 6.05, 8.4, 11.2];
export const BANSHEE = { left: -31, right: -16.4, back: 19, front: 28.6 };
export const SHAXX = { left: -28, right: -13, back: 29.2, front: 43 };
// The sunken bay with Rahool and Tess, whose west side is a curved flight of steps.
export const BAY = { x: 23.4, z: 8, radius: 9.6, right: 30, back: -1.6, front: 17.6 };
// The walkway above the bay, and the deck on the wall behind it.
export const TIER = { left: 30, right: 50, back: -4, front: 34.8, y: 2.4, top: 8.6 };
export const TREE = { x: 18.6, z: 24.6, radius: 4.9 };
// The round steps behind the tree: between which angles (0 is east, a quarter turn is
// south), where they begin, how deep and high each is, and where the lawn above ends.
export const CORNER = { from: -0.6, to: 1.72, inner: 6.4, deep: 0.85, high: 0.42, count: 4, outer: 12.9 };
export const ZAVALA = { left: 7.6, right: 15.6, back: 36, front: 45 };

// The way to the Bazaar, and the inner yard with the green tree.
export const WAY = { left: -46, right: -37, back: 13.4, front: 19.8 };
export const FOYER = { left: -71, right: -46, back: 1.4, front: 23.4, top: 8.6, tree: [-59, 12.6] };
export const LANE = { left: -80, right: -55, back: -23, front: -16.6, turn: -60.4 };

// The Bazaar: the street, the raised part with tables, and Ikora's lower floor.
export const BAZAAR = { left: -127, right: -80, back: -26, front: -8, end: 2.4 };
export const TERRACE = [[-113.4, -13.6], [-111, -18.6], [-99.4, -18.6], [-96.6, -14.4], [-96.6, -5.2], [-113.4, -5.2]];
// The store under the tables, and the hole in the lower square with the steps to it.
export const STORE = { left: -108, right: -97, back: -17.6, front: -6.6, floor: -8.4, top: -5.16, way: { left: -104.4, right: -100.6, back: -6.6, front: -1.4 } };
export const IKORA = { x: -91.4, z: 1.6, radius: 6.2 };
// Two broad flights go down on both sides of the tables.
export const BAZAAR_STEPS = [{ left: -95, right: -82.4, back: -8, front: -4.4 }, { left: -126.6, right: -115, back: -8, front: -4.4 }];
// New Monarchy's room in the west, whose doors open to the City.
export const MONARCHY = { left: -147, right: -127.6, back: -7.6, front: 6, top: 0.4 };
// The round arch in the slanted wall, and the way behind it down to the Annex.
export const ARCH = { from: [-127, -17], to: [-112, -26], at: [-119.5, -21.5], way: [0.857, 0.515], radius: 3.5 };
export const LANDING = { left: -136, right: -115.4, back: -37, front: -19.8, top: 2.5 };
export const DESCENT = { left: -133.4, right: -128.6, back: -21.4, front: 1 };

export const ANNEX = { left: -135, right: -95, back: 1, front: 29, top: -6.4, low: -8.8 };
export const ANNEX_PIT = { left: -124, right: -104, back: 6.4, front: 29 };
export const DRIFTER = { left: -120, right: -108, back: -9, front: 1, top: -11 };
// The blue arcade in the west of the Annex: its middle line and half its width, and the
// arch it is entered through. The machine hall in the east, with where its door is.
export const ARCADE = { left: -168, right: -135.8, back: 4.2, front: 15, top: -10.1, middle: 9.6, half: 2.8, radius: 2.1, spring: 2 };
export const WORKS = { left: -94.2, right: -68, back: 4.6, front: 28.6, top: -9.8, door: [18.3, 22.5] };
export const FORGE = { left: -183, right: -137.2, back: -46, front: -13, top: 7, x: -160, z: -29.5, radius: 7.2 };

// The rooms between the Courtyard and the Hangar.
export const LINK = { left: 30, right: 74.4, back: -36, front: -4, top: 5.4 };
export const LINK_BLOCKS = [[41.4, 48.2, -30, -4], [59, 72.6, -25, -10]];
// The hollow under the net floor in front of the Hangar.
export const NET_PIT = { left: 59.4, right: 73.6, back: -9.2, front: -4.8, low: -2.7 };
export const TABLE = { x: 53.6, z: -30.4 };

export const HANGAR = { left: 75, right: 135, back: -58, front: 20.4, top: 21, bay: [80, 100.6, -67] };
export const HANGAR_PIT = { left: 86, right: 126, back: 2, front: 20.4 };
export const HANGAR_DOOR = { left: 84, right: 128, top: 15.4 };

// The grid that knows how much light gets where (tower-two-light.js): its first corner,
// how many cells of one metre it has along x, y and z, and the brightest a cell can be.
export const GRID = { from: [-186, -28, -70], count: [324, 56, 120] };
export const LAMP_MOST = 9;

// The way to the sun, high over the City, and the Traveler: huge, broken, and close.
export const SUN_WAY = [-0.46, 0.62, 0.6];
export const TRAVELER = { at: [60, 1420, 2500], radius: 1290 };
// The wall round the City is a ring; the Tower stands at its north.
export const WALL = { z: 2700, radius: 2700, half: 46 };

// A way of length 1.
export function unit(way) {
  const size = Math.max(Math.hypot(way[0], way[1], way[2]), 0.0000001);
  return [way[0] / size, way[1] / size, way[2] / size];
}

// The ceiling of the Annex slopes down to the City.
export function annexTop(z) {
  return ANNEX.top + ((ANNEX.low - ANNEX.top) * (z - ANNEX.back)) / (ANNEX.front - ANNEX.back);
}

// The left (-1) or right (1) edge of the pit in the Courtyard at this z.
export function pitEdge(z, side) {
  const share = (z - PIT.back) / (PIT.front - PIT.back);
  if (side < 0) {
    return PIT.backLeft + (PIT.frontLeft - PIT.backLeft) * share;
  }
  return PIT.backRight + (PIT.frontRight - PIT.backRight) * share;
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
const RED = [1, 0.22, 0.12];
const PINK = [1, 0.3, 0.6];
const YELLOW = [1, 0.8, 0.22];
export const LAMPS = [
  { part: "gallery", at: [-15.6, 3.6, -1.2], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-15.6, 3.6, 4.4], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-15.6, 3.6, 10], reach: 9, colour: COLD, strength: 2.4 },
  { part: "gallery", at: [-14.8, 3.2, 16], reach: 9, colour: WARM, strength: 1.6 },
  { part: "banshee", at: [-20, 3, 21.4], reach: 9, colour: COLD, strength: 2.6 },
  { part: "banshee", at: [-25, 3, 23], reach: 9, colour: COLD, strength: 1.8 },
  { part: "banshee", at: [-28.8, 2.6, 26.6], reach: 8, colour: WARM, strength: 3.2 },
  { part: "banshee", at: [-19, 2.9, 26.8], reach: 8, colour: PALE, strength: 1.8 },
  { part: "shaxx", at: [-24, 3.6, 33], reach: 11, colour: COLD, strength: 1.8 },
  { part: "shaxx", at: [-17, 3.8, 38], reach: 11, colour: PALE, strength: 1.6 },
  { part: "bay", at: [28.4, 0.8, 3.4], reach: 8, colour: WARM, strength: 1.8 },
  { part: "bay", at: [26, 0.8, 15.6], reach: 8, colour: COLD, strength: 2 },
  { part: "way", at: [-41, 2.6, 16.6], reach: 10, colour: WARM, strength: 2.6 },
  { part: "foyer", at: [-69.4, -1, 20], reach: 11, colour: [1, 0.36, 0.26], strength: 4 },
  { part: "foyer", at: [-60, -1.6, 2.6], reach: 10, colour: WARM, strength: 2.2 },
  { part: "foyer", at: [-48, -1.4, 6], reach: 10, colour: [0.8, 0.95, 0.7], strength: 1.6 },
  { part: "foyer", at: [-52, 3, 21.6], reach: 11, colour: PALE, strength: 1.4 },
  { part: "lane", at: [-58, -0.6, -6], reach: 11, colour: [1, 0.4, 0.15], strength: 1.9 },
  { part: "lane", at: [-58, -0.6, -18.8], reach: 11, colour: [1, 0.32, 0.12], strength: 2 },
  { part: "lane", at: [-68, -0.4, -19.8], reach: 11, colour: YELLOW, strength: 2 },
  { part: "bazaar", at: [-98, -1.2, -28], reach: 9, colour: YELLOW, strength: 3 },
  { part: "bazaar", at: [-92, -1, -25], reach: 9, colour: PINK, strength: 1.6 },
  { part: "bazaar", at: [-83, -1, -12], reach: 11, colour: WARM, strength: 2 },
  { part: "bazaar", at: [-76.6, -2.6, -3], reach: 9, colour: [0.3, 0.5, 1], strength: 4 },
  { part: "monarchy", at: [-140, -1.4, -2], reach: 13, colour: [1, 0.36, 0.12], strength: 2 },
  { part: "monarchy", at: [-132, -1.4, 1], reach: 12, colour: [1, 0.3, 0.12], strength: 1.9 },
  { part: "monarchy", at: [-137, -2, 4], reach: 11, colour: PALE, strength: 1.66 },
  { part: "landing", at: [-122.8, 0.9, -30.4], reach: 17, colour: [1, 0.66, 0.68], strength: 4.48 },
  { part: "landing", at: [-131, 0.4, -34], reach: 11, colour: [1, 0.62, 0.62], strength: 1.68 },
  { part: "landing", at: [-133.4, -1, -27.4], reach: 9, colour: [1, 0.8, 0.7], strength: 1.4 },
  { part: "landing", at: [-131, -5, -10], reach: 13, colour: WARM, strength: 0.8 },
  { part: "annex", at: [-114, -12.8, 14], reach: 16, colour: YELLOW, strength: 2.48 },
  { part: "annex", at: [-131, -11.8, 4.4], reach: 12, colour: WARM, strength: 1.08 },
  { part: "annex", at: [-99, -12.4, 12], reach: 14, colour: PALE, strength: 1.3 },
  { part: "annex", at: [-128, -9.4, 22], reach: 24, colour: [1, 0.82, 0.62], strength: 3.31 },
  { part: "annex", at: [-104, -9.2, 22], reach: 24, colour: [1, 0.82, 0.62], strength: 3.02 },
  { part: "annex", at: [-133.4, -13, 9.6], reach: 8, colour: [0.4, 0.6, 1], strength: 1.15 },
  { part: "annex", at: [-114, -20, 20], reach: 16, colour: YELLOW, strength: 0.97 },
  { part: "annex", at: [-114, -13, 2.8], reach: 9, colour: RED, strength: 0.5 },
  { part: "drifter", at: [-114, -12.4, -5], reach: 11, colour: PALE, strength: 2.4 },
  { part: "drifter", at: [-114, -13.4, -8], reach: 7, colour: PALE, strength: 1.6 },
  { part: "arcade", at: [-162, -11.6, 9.6], reach: 13, colour: [0.66, 0.79, 1], strength: 2.76 },
  { part: "arcade", at: [-151, -11.4, 9.4], reach: 13, colour: [0.6, 0.74, 1], strength: 2.16 },
  { part: "arcade", at: [-140.6, -11.4, 9.4], reach: 13, colour: [0.6, 0.74, 1], strength: 1.8 },
  { part: "arcade", at: [-167, -13.6, 9.6], reach: 12, colour: [0.86, 0.93, 1], strength: 2.4 },
  { part: "works", at: [-70.4, -12.6, 20.6], reach: 19, colour: [0.34, 0.92, 0.84], strength: 6.8 },
  { part: "works", at: [-81, -11, 20.4], reach: 15, colour: [0.4, 0.86, 0.8], strength: 1.1 },
  { part: "works", at: [-91, -11, 19], reach: 11, colour: [0.5, 0.86, 0.82], strength: 0.7 },
  { part: "works", at: [-77, -11.4, 8], reach: 10, colour: [1, 0.72, 0.44], strength: 1.86 },
  { part: "forge", at: [-160, 3.4, -29.5], reach: 20, colour: [0.78, 0.86, 1], strength: 1.7 },
  { part: "forge", at: [-172, 1, -38], reach: 20, colour: [0.5, 0.46, 1], strength: 0.4 },
  { part: "forge", at: [-168, 2, -18], reach: 16, colour: [1, 0.5, 0.46], strength: 1 },
  { part: "forge", at: [-145, 0, -23], reach: 15, colour: [1, 0.3, 0.26], strength: 0.69 },
  { part: "forge", at: [-143, 0.4, -37], reach: 15, colour: COLD, strength: 0.76 },
  { part: "link", at: [35.6, 3.8, -9], reach: 13, colour: [0.56, 0.9, 0.92], strength: 1.04 },
  { part: "link", at: [33.4, 2.6, -28], reach: 14, colour: [0.36, 0.96, 0.84], strength: 1.84 },
  { part: "link", at: [TABLE.x, 1.5, TABLE.z], reach: 7, colour: [0.5, 0.86, 1], strength: 0.64 },
  { part: "link", at: [52.6, 3.4, -34.2], reach: 10, colour: [1, 0.2, 0.5], strength: 8.5 },
  { part: "link", at: [57.6, 2.6, -27.6], reach: 8, colour: [1, 0.24, 0.55], strength: 6 },
  { part: "link", at: [52.4, 4.2, -16], reach: 14, colour: [1, 0.93, 0.76], strength: 2 },
  { part: "link", at: [62, 3.8, -7], reach: 11, colour: [0.66, 0.82, 1], strength: 1.6 },
  { part: "link", at: [70.6, 3.8, -7], reach: 11, colour: [0.66, 0.82, 1], strength: 1.6 },
  { part: "link", at: [66.6, -1.2, -5.6], reach: 8, colour: [0.6, 0.8, 1], strength: 0.96 },
  { part: "link", at: [66, 3.8, -28.6], reach: 13, colour: [1, 0.84, 0.62], strength: 1.6 },
  { part: "hangar", at: [105, 15, -40], reach: 46, colour: [0.74, 0.77, 0.92], strength: 9.5 },
  { part: "hangar", at: [105, 15, -16], reach: 46, colour: [0.74, 0.77, 0.92], strength: 7 },
  { part: "hangar", at: [84, 4, -2], reach: 18, colour: WARM, strength: 2.7 },
  { part: "hangar", at: [80.6, 5, -14], reach: 17, colour: COLD, strength: 3 },
  { part: "hangar", at: [78.6, 2.4, -38], reach: 9, colour: [1, 0.3, 0.14], strength: 2.5 },
  { part: "hangar", at: [79.4, 2.4, -48], reach: 10, colour: [0.36, 0.96, 0.84], strength: 2.5 },
  { part: "hangar", at: [130, 4.6, -14], reach: 20, colour: PALE, strength: 3.1 },
  { part: "hangar", at: [129, 5.4, -36], reach: 18, colour: PALE, strength: 2.5 },
  { part: "hangar", at: [111, 2.4, -3.6], reach: 8, colour: [1, 0.66, 0.3], strength: 1.7 },
  { part: "hangar", at: [106, -2, 12], reach: 30, colour: YELLOW, strength: 4.72 },
  { part: "hangar", at: [93, -4, 14], reach: 15, colour: YELLOW, strength: 2.7 },
  { part: "hangar", at: [119, -4, 14], reach: 15, colour: YELLOW, strength: 2.7 },
];

// How thick the air is in each room: how much light a metre of it sends back.
export const MIST = { lane: 0.016,  works: 0.05, arcade: 0.015, landing: 0.018, annex: 0.012, drifter: 0.02, forge: 0.006, hangar: 0.003, link: 0.006 };

// How dirty a room is, from 0 to 1, where it isn't as usual.
export const AGES = { forge: 0.12, link: 0.5, hangar: 0.6, works: 0.8, annex: 0.8, drifter: 0.75, landing: 0.7, arcade: 0.6, monarchy: 0.7 };

function isIn(x, z, { left, right, back, front }) {
  return x > left && x < right && z > back && z < front;
}

// Which part of the Tower a place is in: a room, or "open" for all that is outside.
export function partAt(x, y, z) {
  if (y > -1 && y < HANGAR.top && x > HANGAR.left && isIn(x, z, HANGAR)) {
    return "hangar";
  }
  if (y > LEVELS.hangarPit - 1 && y < 0 && isIn(x, z, HANGAR_PIT)) {
    return "hangar";
  }
  if (y > -1 && y < LINK.top && isIn(x, z, LINK)) {
    return "link";
  }
  if (y > LEVELS.annexPit - 1 && y < annexTop(z) && isIn(x, z, ANNEX)) {
    return "annex";
  }
  if (y > LEVELS.annex - 1 && y < DRIFTER.top && isIn(x, z, DRIFTER)) {
    return "drifter";
  }
  if (y > LEVELS.annex - 1 && y < ARCADE.top && isIn(x, z, { ...ARCADE, right: ANNEX.left })) {
    return "arcade";
  }
  if (y > LEVELS.annex - 1 && y < WORKS.top && isIn(x, z, { ...WORKS, left: ANNEX.right })) {
    return "works";
  }
  if (y > LEVELS.ikora - 1 && y < MONARCHY.top && isIn(x, z, MONARCHY)) {
    return "monarchy";
  }
  if (y > LEVELS.forge - 1 && y < FORGE.top && isIn(x, z, FORGE)) {
    return "forge";
  }
  if (y > LEVELS.annex - 1 && y < LANDING.top && (isIn(x, z, DESCENT) || (isIn(x, z, { ...LANDING, left: FORGE.right }) && z - ARCH.at[1] < -0.6 * (x - ARCH.at[0]) - 1.4))) {
    return "landing";
  }
  return "open";
}

// What is drawn in each room besides everything out in the open ("open" is that).
const ROOM_SEES = {
  hangar: ["hangar", "ships", "link", "sky", "wall"],
  link: ["link", "hangar", "ships", "court", "open", "sky", "wall"],
  annex: ["annex", "drifter", "arcade", "works", "landing", "sky", "wall"],
  drifter: ["annex", "drifter"],
  arcade: ["arcade", "annex"],
  works: ["works", "annex"],
  forge: ["forge", "landing"],
  monarchy: ["monarchy", "bazaar", "open", "sky", "wall"],
  landing: ["landing", "forge", "annex", "bazaar", "sky"],
};

// Whether a group of meshes can be seen by an eye in `part` at this place.
export function isSeen(group, part, x, y, z) {
  if (part !== "open") {
    return ROOM_SEES[part].includes(group);
  }
  if (group === "hangar" || group === "ships") {
    // Its doors open to the mountains, and its windows to the City and the east.
    return z < -50 || x > 120 || z > 26 || (x > 14 && x < 31 && z > -16 && z < 0 && y < 5);
  }
  if (group === "link") {
    return x > 0 && x < 32 && z > -30 && z < 14 && y < 7;
  }
  if (group === "annex") {
    // One long window looks down on the City.
    return z > 26 && y < 10;
  }
  if (group === "monarchy") {
    return x < -84 && x > -170 && y < 9;
  }
  if (group === "drifter" || group === "forge" || group === "arcade" || group === "works") {
    return false;
  }
  if (group === "landing") {
    return x < -84 && x > -127 && z > -30 && z < 12 && y < 9;
  }
  return true;
}

// The floors: { box, y } with `to` for a slope or a flight of stairs, whose height goes
// from y at the back to `to` at the front, or from y at the left to `to` at the right
// when `isAcross`.
const FLOORS = [
  { box: COURT, y: 0 },
  { box: { left: SHAXX.left, right: SHAXX.right, back: SHAXX.back, front: SHAXX.front }, y: 0 },
  { box: { left: GALLERY.back, right: GALLERY.front, back: GALLERY.north, front: GALLERY.south }, y: LEVELS.roof },
  { box: { ...BRIDGE, left: BRIDGE.left - 6, right: 30 }, y: BRIDGE.top },
  { box: TIER, y: TIER.y },
  { box: { ...TIER, left: TIER.left + 6 }, y: TIER.top },
  { box: { left: ZAVALA.left, right: ZAVALA.right, back: 34.8, front: ZAVALA.back }, y: 0, to: LEVELS.zavala },
  { box: ZAVALA, y: LEVELS.zavala },
  { box: WAY, y: 0 },
  { box: { left: FOYER.left, right: FOYER.right, back: 13.4, front: FOYER.front }, y: 0, isGallery: true },
  { box: FOYER, y: LEVELS.bazaar },
  { box: { left: LANE.turn, right: LANE.right, back: LANE.back, front: 1.4 }, y: LEVELS.bazaar },
  { box: LANE, y: LEVELS.bazaar },
  { box: { left: BAZAAR.left, right: BAZAAR.right, back: BAZAAR.back, front: BAZAAR.front }, y: LEVELS.bazaar },
  { box: { left: BAZAAR.left, right: BAZAAR.right, back: BAZAAR.front, front: BAZAAR.end }, y: LEVELS.ikora },
  ...BAZAAR_STEPS.map((box) => {
    return { box, y: LEVELS.bazaar, to: LEVELS.ikora };
  }),
  { box: { left: -113.4, right: -96.6, back: BAZAAR.front, front: -5.2 }, y: LEVELS.bazaar },
  { box: STORE.way, y: STORE.floor, to: LEVELS.ikora },
  { box: STORE, y: STORE.floor },
  { box: MONARCHY, y: LEVELS.ikora },
  { box: LANDING, y: LEVELS.bazaar },
  { box: DESCENT, y: LEVELS.bazaar, to: LEVELS.annex },
  { box: ANNEX, y: LEVELS.annex },
  { box: DRIFTER, y: LEVELS.annex },
  { box: { ...ARCADE, right: ANNEX.left }, y: LEVELS.annex },
  { box: { ...WORKS, left: ANNEX.right }, y: LEVELS.annex },
  { box: FORGE, y: LEVELS.forge },
  { box: LINK, y: 0 },
  { box: HANGAR, y: 0 },
  { box: { left: HANGAR.bay[0], right: HANGAR.bay[1], back: HANGAR.bay[2], front: HANGAR.back }, y: 0 },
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
  for (const { box, y, to, isGallery = false } of FLOORS) {
    if (!isIn(x, z, box)) {
      continue;
    }
    if (to !== undefined) {
      offer(y + ((to - y) * (z - box.back)) / (box.front - box.back));
    } else if (isGallery) {
      // Only the walk along the walls of the inner yard.
      if (x > FOYER.right - 4 || z > FOYER.front - 4) {
        offer(y);
      }
    } else if (box === COURT) {
      const isInPit = z > PIT.back && z < PIT.front && x > pitEdge(z, -1) && x < pitEdge(z, 1);
      const isInBay = z > BAY.back && z < BAY.front && (x > BAY.x || Math.hypot(x - BAY.x, z - BAY.z) < BAY.radius);
      if (isInPit) {
        offer(-PIT.deep);
      } else if (isInBay) {
        offer(LEVELS.bay);
      } else {
        offer(cornerTop(x, z));
      }
    } else if (box === ANNEX && isIn(x, z, ANNEX_PIT)) {
      offer(LEVELS.annexPit);
    } else if (box === HANGAR && isIn(x, z, HANGAR_PIT)) {
      offer(LEVELS.hangarPit);
    } else {
      offer(y);
    }
  }
  const aside = Math.hypot(x - IKORA.x, z - IKORA.z);
  if (aside < IKORA.radius) {
    offer(LEVELS.ikora);
  }
  return best;
}
