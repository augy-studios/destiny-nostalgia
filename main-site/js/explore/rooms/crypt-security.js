// Explore: what Restricted needs besides the scene of Crypt Security: a calm
// moment without foes or alarms, the floors upstairs and downstairs, walls that
// open when you look in from outside, and the building and the land round it
// (crypt-security-outside.js), after the pictures of the raid's own place.
// The fields of `room` are explained in ../room-world.js.
import { BASEMENT_CEILING, BASEMENT_FLOOR, COLUMNS, isInside, outlinePoints } from "../../play/crypt-security-scene-plan.js";
import { hallGroundAt } from "./crypt-security-hall-plan.js";
import { RAMP } from "./crypt-security-court.js";
import { landAt } from "./crypt-security-land.js";
import { buildOutside } from "./crypt-security-outside.js";
import { EAVE, HALL_AT, PORCH, roofHeightAt, shellGapAt, toBuilding } from "./crypt-security-plan.js";
import { stairCeilingAt, stairGroundAt } from "./crypt-security-stairs-plan.js";
import { wayGroundAt } from "./crypt-security-way-plan.js";

const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  round: 0,
  rounds: 3,
  phase: "break",
  isSolo: true,
  place: 1,
  timer: null,
  burnsAt: null,
  isBurning: false,
  guardians: [
    { name: "You", isHuman: true, isYou: true, isAway: false, place: 1 },
    { name: "Mara", isHuman: false, isYou: false, isAway: false, place: 1 },
    { name: "Vik", isHuman: false, isYou: false, isAway: false, place: 1 },
  ],
  hand: null,
  terminal: null,
  security: { hits: 0, total: 48 },
  goal: null,
  shutCount: 0,
  strikes: 0,
  strikeLimit: 3,
  calls: [],
  room: null,
  basement: null,
  solo: null,
  hint: "start",
  outcome: null,
  results: null,
};
// The hall is 50.6 by 44.7 metres with round corners, under a dome.
const HALF_WIDE = 25.3;
const HALF_DEEP = 22.35;
const CUT_INSIDE = 0.35;
const CORNER_CUT = 31.4;
const DOME = 15;
const SLANT = Math.SQRT1_2;
const OUTLINE = outlinePoints(0, 24);
// The basement is a little narrower than the hall.
const OUTLINE_BELOW = outlinePoints(3, 24);
// Through the glass round a column you can sink into the basement.
const SHAFT_REACH = 1.75;
// The floor between the building's wall and the lab, from the hall's floor.
const GALLERY_FLOOR = -0.32;
// The decks and the block before the porch: x from and to, z from and to, in the
// building's own frame (crypt-security-plan.js).
const DECKS = [[-6.9, 0.5, -37.9, -32], [2.9, 5.3, -47.2, -32], [-11.3, -8.9, -47.2, -32]];
// The rooms on the way in lie north east of the hall as far as this, so its walls on
// that side stay whole. From over the building it is still open to look into.
const WAY_REACH = 150;
const CUT = {
  planes: [
    [1, 0, 0, HALF_WIDE - CUT_INSIDE, WAY_REACH], [-1, 0, 0, HALF_WIDE - CUT_INSIDE],
    [0, 0, 1, HALF_DEEP - CUT_INSIDE], [0, 0, -1, HALF_DEEP - CUT_INSIDE, WAY_REACH],
    // The wide bowl in the south turns its corners off.
    [SLANT, 0, SLANT, CORNER_CUT - 4.6], [-SLANT, 0, SLANT, CORNER_CUT - 4.6],
    [SLANT, 0, -SLANT, CORNER_CUT, WAY_REACH], [-SLANT, 0, -SLANT, CORNER_CUT],
    // The dome starts at 6.7 metres; from above it all goes.
    [0, 1, 0, 6.6, DOME],
    // From under the building the basement's floor goes.
    [0, -1, 0, 5.4, 6.4],
  ],
  round: null,
  upright: 0,
};

// Whether a place is over the glass round one of the eight columns.
function isOverShaft(x, z) {
  return [...COLUMNS[1], ...COLUMNS[2]].some(([columnX, columnZ]) => {
    return Math.hypot(x - columnX, z - columnZ) < SHAFT_REACH;
  });
}

// The floor of what stands outside the hall: the space round it, the roof, the decks, or the
// snow. All in the building's own frame.
function outerFloorAt(x, z, nearY) {
  if (shellGapAt(x, z) < 0) {
    const roof = roofHeightAt(x, z);
    if (nearY > roof - 0.5 && !(z < PORCH.back && nearY < EAVE)) {
      return roof;
    }
    return HALL_AT.y + GALLERY_FLOOR;
  }
  if (x > RAMP.west && x < RAMP.east && z > RAMP.foot && z < RAMP.head) {
    return Math.max(landAt(x, z), RAMP.low + ((RAMP.high - RAMP.low) * (z - RAMP.foot)) / (RAMP.head - RAMP.foot));
  }
  const isOnDeck = nearY > -1.2 && DECKS.some(([fromX, toX, fromZ, toZ]) => {
    return x > fromX && x < toX && z > fromZ && z < toZ;
  });
  if (isOnDeck) {
    return 0;
  }
  return landAt(x, z);
}

// The floor of the hall and what lies under it, or null where there is none: the stairs, the
// basement, or the hall itself.
function floorAt(x, z, nearY) {
  const stair = stairGroundAt(x, z, nearY);
  if (stair !== null) {
    return stair;
  }
  const isBelow = nearY < BASEMENT_CEILING || (nearY < DOME && isOverShaft(x, z));
  if (isBelow && isInside(OUTLINE_BELOW, x, z)) {
    return BASEMENT_FLOOR;
  }
  if (nearY >= BASEMENT_CEILING && nearY < DOME + 3) {
    return hallGroundAt(x, z);
  }
  return null;
}

export const room = {
  view: VIEW,
  background: [0.0035, 0.006, 0.008],
  // Its haze is thinned by its own setAirShare().
  air: null,
  isGoneAfterLoss: false,
  cutFor() {
    return CUT;
  },
  createGround() {
    const ground = { height: 0, kind: "land", ceiling: null };
    return function groundAt(x, z, nearY) {
      ground.kind = "none";
      if (isInside(OUTLINE, x, z)) {
        ground.ceiling = stairCeilingAt(x, z, nearY);
        const height = floorAt(x, z, nearY);
        if (height !== null) {
          ground.kind = "land";
          ground.height = height;
        }
        return ground;
      }
      ground.ceiling = null;
      ground.kind = "land";
      const spot = toBuilding(x, z);
      const way = wayGroundAt(spot.x, spot.z, nearY + HALL_AT.y);
      if (way !== null) {
        ground.ceiling = way.ceiling - HALL_AT.y;
        ground.height = way.height - HALL_AT.y;
        return ground;
      }
      ground.height = outerFloorAt(spot.x, spot.z, nearY + HALL_AT.y) - HALL_AT.y;
      return ground;
    };
  },
  doorAt: null,
  build: buildOutside,
  follow: null,
};
