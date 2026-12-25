// Explore: what Flooded Inspection needs besides the scene of Solve the
// Riddle: a calm moment, the floors of its eight halls, the doors between
// them, a little more light in the corners, and walls that open when you look
// in from outside. The flooded rooms south of the great hall and the swamp
// round it all are Explore's own: see -beyond.js. The fields of `room` are explained in ../room-world.js.
import { CENTRE } from "../../games/solve-the-riddle-map.js";
import { buildBeyond } from "./solve-the-riddle-beyond.js";
import {
  BED, COURT, GROVE, GROVE_FLOOR, HALL, HIGH_WATER, LOW_WATER, PASSAGE, PYRAMID, SIDE, STEP_DEPTH, SWAMP_WATER, isInFlooded, isInPassage, isOnLanding, mossAt, outsidePyramid, passageAt, stepAt, swampAt,
} from "./solve-the-riddle-flooded-plan.js";
import { PLACES, STEPS_HEIGHT } from "../../play/solve-the-riddle-scene-places.js";

const VIEW = {
  v: 1,
  you: 0,
  t: 0,
  isParty: false,
  round: 0,
  rounds: 6,
  phase: "done",
  openAt: 0,
  endsAt: null,
  truth: { index: 0, count: 3, symbols: ["pyramid", "stop", "guardian"], slot: null },
  filled: null,
  revealed: null,
  area: 0,
  seats: [{ name: "You", isHuman: true, isYou: true, area: 0, isCarrying: false, dazedUntil: 0, walk: null }],
  call: null,
  nodes: [
    { index: 0, kind: "main", area: 0, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 1, kind: "main", area: 0, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 2, kind: "main", area: 0, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 3, kind: "socket", area: 5, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 4, kind: "socket", area: 5, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 5, kind: "socket", area: 4, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 6, kind: "socket", area: 3, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 7, kind: "socket", area: 3, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 8, kind: "socket", area: 3, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 9, kind: "socket", area: 1, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 10, kind: "socket", area: 2, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 11, kind: "socket", area: 1, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 12, kind: "socket", area: 1, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 13, kind: "socket", area: 1, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 14, kind: "socket", area: 2, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 15, kind: "socket", area: 2, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 16, kind: "socket", area: 2, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 17, kind: "socket", area: 6, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 18, kind: "socket", area: 7, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 19, kind: "socket", area: 7, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 20, kind: "socket", area: 6, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 21, kind: "socket", area: 6, turn: 0, hasLens: false, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 22, kind: "fixed", area: 5, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 23, kind: "fixed", area: 1, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 24, kind: "fixed", area: 1, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 25, kind: "fixed", area: 1, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 26, kind: "fixed", area: 4, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 27, kind: "fixed", area: 7, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 28, kind: "fixed", area: 2, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 29, kind: "fixed", area: 2, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
    { index: 30, kind: "fixed", area: 2, turn: 0, hasLens: true, liveTurnsLeft: null, isInBeam: false, isLit: false, canTurn: false, canPlace: false, canSwitch: false },
  ],
  beam: null,
  rooms: [
    { area: 4, symbol: null, hasBearer: true, hasLens: false },
    { area: 5, symbol: null, hasBearer: true, hasLens: false },
    { area: 6, symbol: null, hasBearer: true, hasLens: false },
    { area: 7, symbol: null, hasBearer: true, hasLens: false },
  ],
  foes: [],
  canTake: false,
  tormentor: null,
  wrongs: 0,
  slips: 0,
  lastEvent: null,
  readyAt: 0,
  hint: "start",
  results: [null, null, null, null, null, null],
  isWon: false,
};
// The walls have ledges and pillars before them, which go with them.
const CUT_INSIDE = 1.3;
const CEILING_INSIDE = { [CENTRE]: 2.6 };
const OTHER_CEILING_INSIDE = 1.9;
// The great hall: sunken strips beside the walkway, and steps up to the wheel.
const STRIP_DEPTH = -1.35;
const STRIP = { inner: 7.4, from: 11.4, to: 14.2 };
const STEPS = { half: 7.7, from: -10.4, to: -20 };
// A door takes you when you are this close to it, and lets you out this far in.
const DOOR_REACH = 1.2;
const DOOR_HEIGHT = 3.6;
const DOOR_INSIDE = 2.4;
const ARRIVAL_HEIGHT = 1.7;
// Explore looks into corners the game never shows, so they get a little more light.
const AMBIENT = { [CENTRE]: 1.6 };
const OTHER_AMBIENT = 1.25;

// Each wall of a hall as { inX, inZ, far }: the way in, and how far out it is.
function wallsOf(area) {
  const { outline } = PLACES[area];
  const middleX = outline.reduce((sum, corner) => { return sum + corner[0]; }, 0) / outline.length;
  const middleZ = outline.reduce((sum, corner) => { return sum + corner[1]; }, 0) / outline.length;
  return outline.map(([x, z], index) => {
    const [nextX, nextZ] = outline[(index + 1) % outline.length];
    const long = Math.hypot(nextX - x, nextZ - z);
    let inX = -(nextZ - z) / long;
    let inZ = (nextX - x) / long;
    if (inX * (middleX - x) + inZ * (middleZ - z) < 0) {
      inX = -inX;
      inZ = -inZ;
    }
    return { inX, inZ, far: -(inX * x + inZ * z) };
  });
}
const WALLS = Object.keys(PLACES).map((area) => {
  return wallsOf(area);
});

// How far a place is inside a wall; below 0 it is outside.
function depthIn(wall, x, z) {
  return wall.inX * x + wall.inZ * z + wall.far;
}

const CUTS = WALLS.map((walls, area) => {
  const planes = walls.map(({ inX, inZ, far }) => {
    return [-inX, 0, -inZ, far - CUT_INSIDE];
  });
  let floor = 0.1;
  if (area === CENTRE) {
    floor -= STRIP_DEPTH;
  }
  let ceiling = OTHER_CEILING_INSIDE;
  if (CEILING_INSIDE[area] !== undefined) {
    ceiling = CEILING_INSIDE[area];
  }
  planes.push([0, 1, 0, PLACES[area].height - ceiling]);
  planes.push([0, -1, 0, floor]);
  return { planes, round: null, upright: 0 };
});

// Someone in the flooded rooms is far past the great hall's south wall, but not
// outside: none of its walls opens before follow() has seen where the eye is.
const NEVER_OPEN = 900;
for (const plane of CUTS[CENTRE].planes) {
  plane.push(NEVER_OPEN);
}

// What is under a place in the flooded rooms, written into `ground`.
function readFlooded(ground, area, x, z) {
  ground.kind = "none";
  if (area === CENTRE && isInPassage(x, 1, z)) {
    ground.kind = "land";
    ground.height = passageAt(z);
    return;
  }
  if (area === CENTRE && Math.abs(x) < SIDE && z > GROVE.from && z < COURT.to) {
    let land = BED;
    let water = LOW_WATER;
    if (z < GROVE.to) {
      water = HIGH_WATER;
      land = mossAt(x, z);
      if (isOnLanding(x, z) || (Math.abs(x - PASSAGE.x) < 6 && z < 51.7)) {
        land = GROVE_FLOOR;
      }
    } else if (z < HALL.from + STEP_DEPTH * 4) {
      if (Math.abs(x) < 7.6) {
        land = stepAt(z, HALL.from + STEP_DEPTH * 4 - 0.6, LOW_WATER, 4);
      }
    } else if (z < HALL.to) {
      if (x > 10.5) {
        land = 0.32;
      } else if (x < -15.2) {
        land = 0.16;
      }
    } else {
      land = Math.max(BED, stepAt(z, COURT.platformTo + 0.62, LOW_WATER, 4));
      if (z > COURT.platformTo + 0.62) {
        land = BED;
      }
    }
    ground.kind = "land";
    ground.height = land;
    if (land < water + 0.04) {
      ground.kind = "water";
      ground.height = water;
    }
    return;
  }
  // Inside the pyramid there is nothing to land on; round it lies the swamp.
  if (outsidePyramid(x, SWAMP_WATER, z) < 3 || Math.hypot(x - PYRAMID.x, z - PYRAMID.z) > 3000) {
    return;
  }
  ground.kind = "land";
  ground.height = swampAt(x, z);
  if (ground.height < SWAMP_WATER + 0.05) {
    ground.kind = "water";
    ground.height = SWAMP_WATER;
  }
}

function heightAt(area, x, z) {
  if (area !== CENTRE) {
    return 0;
  }
  const across = Math.abs(x);
  if (across < STEPS.half && z < STEPS.from) {
    return STEPS_HEIGHT * Math.min(1, (STEPS.from - z) / (STEPS.from - STEPS.to));
  }
  if (across > STRIP.inner && z > STRIP.from) {
    return STRIP_DEPTH * Math.min(1, (z - STRIP.from) / (STRIP.to - STRIP.from));
  }
  return 0;
}

// Where you come out in `area` through its door to `from`.
function arrivalAt(area, from) {
  const door = PLACES[area].doors.find((candidate) => {
    return candidate.to === from;
  });
  const [x, z] = door.at;
  const wall = WALLS[area].reduce((best, candidate) => {
    if (Math.abs(depthIn(candidate, x, z)) < Math.abs(depthIn(best, x, z))) {
      return candidate;
    }
    return best;
  });
  return { area, at: [x + wall.inX * DOOR_INSIDE, ARRIVAL_HEIGHT, z + wall.inZ * DOOR_INSIDE], yaw: Math.atan2(-wall.inX, -wall.inZ), pitch: 0.05 };
}

// The door of `area` that an orb at `place` has flown into, as the place it
// comes out at, or null.
function doorAt(area, place) {
  if (place.y > DOOR_HEIGHT || place.y < -0.5) {
    return null;
  }
  for (const { to, at } of PLACES[area].doors) {
    if (Math.hypot(place.x - at[0], place.z - at[1]) < DOOR_REACH) {
      return arrivalAt(to, area);
    }
  }
  return null;
}

export const room = {
  view: VIEW,
  background: [0.0022, 0.002, 0.0055],
  // Its haze is thinned by its own setAirShare().
  air: null,
  isGoneAfterLoss: false,
  cutFor(area) {
    return CUTS[area];
  },
  createGround({ readArea }) {
    const ground = { height: 0, kind: "land" };
    return function groundAt(x, z) {
      const area = readArea();
      if (WALLS[area].every((wall) => { return depthIn(wall, x, z) > 0; })) {
        ground.kind = "land";
        ground.height = heightAt(area, x, z);
        return ground;
      }
      readFlooded(ground, area, x, z);
      return ground;
    };
  },
  doorAt,
  build: buildBeyond,
  follow(eye, view, tools) {
    const isAway = isInFlooded(eye.x, eye.y, eye.z);
    for (const plane of CUTS[CENTRE].planes) {
      plane[4] = plane[3];
      if (isAway) {
        plane[4] = NEVER_OPEN;
      }
    }
    let ambient = OTHER_AMBIENT;
    if (AMBIENT[tools.readArea()] !== undefined) {
      ambient = AMBIENT[tools.readArea()];
    }
    tools.setAmbient(ambient);
  },
};
