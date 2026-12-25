// Explore: puts together what Flooded Inspection has beyond the halls of the
// game: the flooded rooms before the great hall, the passage between them, the
// pyramid round it all and its swamp. They stand in the same area as the great
// hall. While you are among the pillars, the game's hall is hidden, and while
// you are in the hall, they are.
import { CENTRE } from "../../games/solve-the-riddle-map.js";
import { seededRandom } from "../../play/solve-the-riddle-scene-paint.js";
import { PLACES } from "../../play/solve-the-riddle-scene-places.js";
import { makePacer } from "../ponds/around-kit.js";
import { COURT, GROVE, HIGH_WATER, LOW_WATER, SIDE, SWAMP_WATER, isInFlooded, isInPassage, mossAt, outsidePyramid, swampAt } from "./solve-the-riddle-flooded-plan.js";
import { buildFlooded, buildPassage } from "./solve-the-riddle-flooded.js";
import { OPEN_SIDES, createSharedLook } from "./solve-the-riddle-look.js";
import { buildOutside } from "./solve-the-riddle-outside.js";
import { paintPictures } from "./solve-the-riddle-pictures.js";
import { createFloodWater } from "./solve-the-riddle-water.js";

// Plants are drawn for an eye this near to the flooded rooms, metres.
const PLANTS_FROM = 60;
// On low, for an eye outside the rooms: south of the first the great hall isn't
// drawn, north of it the court, and north of the second none of the flooded rooms, metres.
const HALL_LEFT_FROM = 100;
const ROOMS_LEFT_FROM = -40;

// How long a side of the flooded rooms takes to open.
const OPEN_SECONDS = 0.6;
const SEED = 20250211;
// Lets the browser do something else for a moment.
function rest() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

// Whether an eye is inside the walls of this area.
function isIndoors(area, { x, y, z }) {
  if (area === CENTRE && isInFlooded(x, y, z)) {
    return true;
  }
  const { outline, height } = PLACES[area];
  let isIn = false;
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    if (corner[1] > z !== next[1] > z && x < ((next[0] - corner[0]) * (z - corner[1])) / (next[1] - corner[1]) + corner[0]) {
      isIn = !isIn;
    }
  });
  return isIn && y > -1.5 && y < height;
}

// How high the water stands at a place in the flooded area, or null on land.
function waterAt(x, z) {
  if (Math.abs(x) < SIDE && z > GROVE.from && z < COURT.to) {
    if (z < GROVE.to) {
      if (mossAt(x, z) < HIGH_WATER) {
        return HIGH_WATER;
      }
      return null;
    }
    return LOW_WATER;
  }
  if (outsidePyramid(x, SWAMP_WATER, z) > 0 && swampAt(x, z) < SWAMP_WATER) {
    return SWAMP_WATER;
  }
  return null;
}

// Builds it all; `parts` are those of room-world.js. Returns { update,
// moveOrbs, setMotionReduced, dispose }.
export async function buildBeyond({ THREE, scene, camera, renderer, tools, quality, halls, dress, isMotionReduced }) {
  const random = seededRandom(SEED);
  const breathe = makePacer(rest);
  const pictures = await paintPictures(THREE, { quality, random, renderer, breathe });
  const shared = createSharedLook(pictures);
  const flooded = await buildFlooded(THREE, { shared, random, quality, breathe });
  const passage = buildPassage(THREE, { shared, random, quality });
  await breathe();
  const outside = await buildOutside(THREE, { shared, random, quality, breathe });
  const water = createFloodWater(THREE, { shared, pictures, rooms: flooded.rooms, outside });
  const rooms = new THREE.Group();
  rooms.add(flooded.group, water.indoors);
  const surroundings = new THREE.Group();
  surroundings.add(outside.group, water.outdoors);
  dress(passage.group);
  scene.add(rooms, passage.group, surroundings);
  water.setReducedMotion(isMotionReduced);

  let isReduced = isMotionReduced;
  let step = 0;
  // The hall of the game that is hidden while you are in the flooded rooms.
  let hidden = null;
  const showHall = tools.setArea;
  const showBrightness = tools.setBrightness;
  const openShares = shared.uSideShares.value;

  function hideHall() {
    for (const hall of halls) {
      if (hall.visible) {
        hall.visible = false;
        hidden = hall;
      }
    }
  }

  function showHidden() {
    if (hidden !== null) {
      hidden.visible = true;
      hidden = null;
    }
  }

  // Opens the sides of the flooded rooms that the eye is beyond.
  function openSides(eye, isIn, share) {
    let most = 0;
    OPEN_SIDES.forEach(([outX, outY, outZ, far], index) => {
      let from = far + 3.3;
      if (outY > 0) {
        from = 24;
      }
      let change = -share;
      if (!isIn && outX * eye.x + outY * eye.y + outZ * eye.z > from) {
        change = share;
      }
      openShares[index] = Math.min(1, Math.max(0, openShares[index] + change));
      // Somebody who is inside, or is just put there, sees whole walls at once.
      if (isIn) {
        openShares[index] = 0;
      }
      most = Math.max(most, openShares[index]);
    });
    shared.uIsOpening.value = most;
  }

  // Room-world asks these two of the game's scene.
  tools.setArea = function setArea(next) {
    // The scene only turns halls on and off when the hall changes.
    showHidden();
    showHall(next);
  };
  tools.setBrightness = function setBrightness(brightness) {
    shared.uDark.value = brightness;
    showBrightness(brightness);
  };

  return {
    update({ eye, view, seconds, delta }) {
      const area = tools.readArea();
      const isCentre = area === CENTRE;
      const isFlooded = isCentre && isInFlooded(eye.x, eye.y, eye.z);
      const isIn = isIndoors(area, eye);
      const isPassing = isCentre && isInPassage(eye.x, eye.y, eye.z);
      // On low the end that is far away is left out for an eye outside the rooms.
      const isSpare = quality === "low" && isCentre && !isIn;
      if (isFlooded || (isSpare && eye.z > HALL_LEFT_FROM)) {
        hideHall();
      } else {
        showHidden();
      }
      step = delta;
      if (!isReduced) {
        shared.uSeconds.value = seconds;
      }
      shared.uThin.value = view.airShare;
      openSides(eye, isIn, delta / OPEN_SECONDS);
      const isRoundabout = isCentre && !isIn;
      const isNear = quality !== "low" && Math.abs(eye.x) < PLANTS_FROM && Math.abs(eye.y) < PLANTS_FROM && eye.z > GROVE.from - PLANTS_FROM && eye.z < COURT.to + PLANTS_FROM;
      flooded.showReeds(isFlooded || (isRoundabout && isNear));
      const isCourtShown = !(isSpare && eye.z < HALL_LEFT_FROM);
      flooded.showCourt(isCourtShown);
      water.showCourt(isCourtShown);
      rooms.visible = (isFlooded || isRoundabout) && (isIn || outside.isOpenFor(eye)) && !(isSpare && eye.z < ROOMS_LEFT_FROM);
      passage.group.visible = isCentre && (isPassing || (isIn && eye.z < 60) || (isRoundabout && isNear));
      flooded.showVeil(!passage.group.visible);
      surroundings.visible = !isIn;
      if (!isIn) {
        outside.update(eye, view);
      }
    },
    moveOrbs(records, count) {
      if (rooms.visible || surroundings.visible) {
        water.setOrbs(records, count, waterAt, camera.position, step, quality);
      }
    },
    setMotionReduced(flag) {
      isReduced = flag;
      water.setReducedMotion(flag);
    },
    dispose() {
      scene.remove(rooms, passage.group, surroundings);
      water.dispose();
      flooded.dispose();
      passage.dispose();
      outside.dispose();
      pictures.dispose();
    },
  };
}
