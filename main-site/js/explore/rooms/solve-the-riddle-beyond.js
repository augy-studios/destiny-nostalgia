// Explore: puts together what Flooded Inspection has beyond the halls of the
// game: the flooded rooms before the great hall, the passage between them, the
// pyramid round it all and its swamp. They stand in the same area as the great
// hall. While you are among the pillars, the game's hall is hidden, and while
// you are in the hall, they are; from the passage between them you see both.
import { CENTRE } from "../../games/solve-the-riddle-map.js";
import { seededRandom } from "../../play/solve-the-riddle-scene-paint.js";
import { PLACES } from "../../play/solve-the-riddle-scene-places.js";
import { makePacer } from "../ponds/around-kit.js";
import { CHAMBER, CORRIDOR, COURT_AT, DOOR, GROVE, LEDGES, PIPE, SWAMP_WATER, YARD, floodedFloorAt, isInFlooded, outsidePyramid, roomAt, swampAt } from "./solve-the-riddle-flooded-plan.js";
import { buildFlooded } from "./solve-the-riddle-flooded.js";
import { buildPassage } from "./solve-the-riddle-flooded-passage.js";
import { OPEN_SIDES, createSharedLook } from "./solve-the-riddle-look.js";
import { buildOutside } from "./solve-the-riddle-outside.js";
import { paintPictures } from "./solve-the-riddle-pictures.js";
import { createFloodWater } from "./solve-the-riddle-water.js";

// Plants are drawn for an eye this near to the flooded rooms, metres.
const PLANTS_FROM = 60;
// For an eye outside the rooms: which of them are drawn from which z on, from
// the south to the north, metres. From far enough all stand open. On low and medium only
// those that are near are, and the great hall isn't drawn south of the first two.
const OUTSIDE_SHOWS = [[176, ["yard", "court"]], [126, ["court", "descent", "cave"]], [-40, ["hall", "grove"]], [-Infinity, []]];
const HALL_LEFT_FROM = 126;
const EVERY_ROOM = ["hall", "grove", "court", "yard", "descent", "cave"];
const NO_ROOM = [];
// Whose reeds an eye outside sees, south of this z and north of it.
const REEDS_SOUTH_FROM = 140;
const SOUTH_REEDS = ["court", "yard"];
const NORTH_REEDS = ["grove"];
// The great hall is drawn for an eye in the passage that can see its door.
const CHAMBER_SIGHT = { left: -6.9, right: 3.4 };
// The mouth behind the waterfall, from its left to its right, and the opening
// between the tunnel and the chamber through which the chamber sees it.
const MOUTH = { left: 5, right: 8.1 };
const LIP = { from: 39.4, to: 44.4 };
// From this height on the descent looks back out into the court and the yard.
const TUNNEL_VIEW_FROM = 9;
const PASSAGE_ONLY = ["passage"];

// How long a side of the flooded rooms takes to open.
const OPEN_SECONDS = 0.6;
const SEED = 20250211;
// Lets the browser do something else for a moment.
function rest() {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

// Whether an eye is inside the great hall itself.
function isInHall({ x, y, z }) {
  return z < CORRIDOR.from && y > -1.5 && isWithin(PLACES[CENTRE], x, z);
}

// Whether an eye in the passage can see out through the waterfall. From the
// chamber that is so where a line to the mouth goes through the opening.
function isFallInSight({ x, z }) {
  if (x > PIPE.left - 0.2) {
    return true;
  }
  const crossing = (target) => { return z + ((PIPE.to - z) * (PIPE.left - x)) / (target - x); };
  return crossing(MOUTH.right) < LIP.to && crossing(MOUTH.left) > LIP.from;
}

// Whether x and z lie within the outline of a hall.
function isWithin({ outline }, x, z) {
  let isIn = false;
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    if (corner[1] > z !== next[1] > z && x < ((next[0] - corner[0]) * (z - corner[1])) / (next[1] - corner[1]) + corner[0]) {
      isIn = !isIn;
    }
  });
  return isIn;
}

// Whether an eye is inside the walls of this area.
function isIndoors(area, { x, y, z }) {
  if (area === CENTRE && isInFlooded(x, y, z)) {
    return true;
  }
  return y > -1.5 && y < PLACES[area].height && isWithin(PLACES[area], x, z);
}

// How high the water stands at a place in the flooded area, or null on land.
function waterAt(x, z) {
  const floor = floodedFloorAt(x, z);
  if (floor !== null) {
    if (floor.isWater) {
      return floor.height;
    }
    return null;
  }
  if (outsidePyramid(x, SWAMP_WATER, z) > 0 && swampAt(x, z) < SWAMP_WATER) {
    return SWAMP_WATER;
  }
  return null;
}

// Cuts the doorway to the passage out of the great hall's south wall, and out of
// the leaning slab that stands before it there. The game has no door in that
// wall, so only Explore's copy of the materials learns this, after room-world.js
// has taught them where in the hall a pixel is. The halls share materials, so
// `isOpen`, a uniform, says whether the great hall is the one being drawn.
function openDoorway(hall, taught, isOpen) {
  hall.traverse((thing) => {
    if (thing.material === undefined || thing.material === null) {
      return;
    }
    for (const material of [thing.material].flat()) {
      if (taught.has(material) || typeof material.fragmentShader !== "string" || !material.fragmentShader.includes("if (uCutOn > 0.5) {")) {
        continue;
      }
      taught.add(material);
      material.fragmentShader = material.fragmentShader.replace("void main() {", "uniform float uDoorOpen;\nvoid main() {").replace("if (uCutOn > 0.5) {", `
    vec4 doorPlace = uCutBack * vec4(gl_FragCoord.xy / uCutFrame * 2.0 - 1.0, gl_FragCoord.z * 2.0 - 1.0, 1.0);
    doorPlace.xyz /= doorPlace.w;
    if (uDoorOpen > 0.5 && doorPlace.z > ${(DOOR.front + 0.35).toFixed(2)} && doorPlace.z < 40.0 && abs(doorPlace.x) < 2.6 && doorPlace.y > 0.06 && doorPlace.y < ${(DOOR.top + 1.4).toFixed(1)}) {
      discard;
    }
    // The hall's ground reaches under the corridor and the chamber.
    if (uDoorOpen > 0.5 && doorPlace.y > -1.0 && doorPlace.y < 7.8 && ((doorPlace.z > ${(CORRIDOR.from + 0.2).toFixed(1)} && abs(doorPlace.x) < 2.3) || (doorPlace.z > ${(CHAMBER.from - 0.2).toFixed(1)} && doorPlace.z < 46.4 && doorPlace.x > ${(CHAMBER.left - 0.3).toFixed(1)} && doorPlace.x < ${(PIPE.right + 0.3).toFixed(1)}))) {
      discard;
    }
    if (uCutOn > 0.5) {`);
      material.uniforms.uDoorOpen = isOpen;
      material.needsUpdate = true;
    }
  });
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
  const water = createFloodWater(THREE, { shared, pictures, rooms: flooded.rooms, passage: passage.uniforms, outside });
  const rooms = new THREE.Group();
  rooms.add(flooded.group, water.indoors);
  const surroundings = new THREE.Group();
  surroundings.add(outside.group, water.outdoors);
  dress(passage.group);
  scene.add(rooms, passage.group, surroundings);
  water.setReducedMotion(isMotionReduced);

  // The halls are built one after the other; each learns of the doorway when it is there.
  const isDoorOpen = { value: 0 };
  const taught = new Set();
  let taughtHalls = 0;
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
      isDoorOpen.value = Number(isCentre);
      while (taughtHalls < halls.length) {
        openDoorway(halls[taughtHalls], taught, isDoorOpen);
        taughtHalls += 1;
      }
      const isIn = isIndoors(area, eye);
      // The flooded room the eye is in, or null.
      let room = null;
      if (isCentre && !isInHall(eye)) {
        room = roomAt(eye.x, eye.y, eye.z);
      }
      const isRoundabout = isCentre && !isIn;
      // On low and medium what is far away is left out for an eye outside the rooms.
      const isSpare = quality !== "high" && isRoundabout;
      const isDoorSeen = room === "passage" && eye.x > CHAMBER_SIGHT.left && eye.x < CHAMBER_SIGHT.right;
      if ((room !== null && !isDoorSeen) || (isSpare && eye.z > HALL_LEFT_FROM)) {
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
      const isNear = quality !== "low" && Math.abs(eye.x) < PLANTS_FROM && Math.abs(eye.y) < PLANTS_FROM && eye.z > GROVE.from - PLANTS_FROM && eye.z < YARD.to + COURT_AT[2] + PLANTS_FROM;
      if (room !== null) {
        flooded.showReeds(null);
      } else if (!isRoundabout || !isNear) {
        flooded.showReeds(NO_ROOM);
      } else if (eye.z > REEDS_SOUTH_FROM) {
        flooded.showReeds(SOUTH_REEDS);
      } else {
        flooded.showReeds(NORTH_REEDS);
      }
      let wanted = NO_ROOM;
      if (room !== null) {
        wanted = room;
        // The grove is only seen through the falling water.
        if (room === "passage" && !isFallInSight(eye)) {
          wanted = NO_ROOM;
        } else if (room === "descent" && eye.y > TUNNEL_VIEW_FROM && eye.x > LEDGES.left) {
          wanted = "tunnel";
        }
      } else if (isSpare && outside.isOpenFor(eye)) {
        [, wanted] = OUTSIDE_SHOWS.find(([from]) => { return eye.z > from; });
      } else if (isRoundabout && outside.isOpenFor(eye)) {
        wanted = EVERY_ROOM;
      }
      const list = flooded.show(wanted);
      flooded.lendHaze(room, eye.z);
      passage.group.visible = isCentre && (room === "passage" || room === "grove" || (isIn && room === null) || (isRoundabout && isNear));
      if (passage.group.visible) {
        water.show([...list, ...PASSAGE_ONLY]);
      } else {
        water.show(list);
      }
      rooms.visible = list.length > 0 || passage.group.visible;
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
