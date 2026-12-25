// Explore: the way down under the street of Ishtar Chronoscopic Analysis. The
// square steel door slides open by itself when your orb comes near, stays open
// while you are at it or below, and shuts a while after you left. Everybody
// has a door of their own. Nothing of the shaft is drawn while it is shut.
import { createShaper } from "../../play/reestablish-power-scene-shapes.js";
import { createRandom } from "../../play/reestablish-power-scene-paint.js";
import { buildHall } from "./reestablish-power-shaft-hall.js";
import { createShaftSurfaces } from "./reestablish-power-shaft-light.js";
import { COLLAR, isInShaft, isPastCliff, roomAt } from "./reestablish-power-shaft-plan.js";
import { buildSlope } from "./reestablish-power-shaft-slope.js";

// How near the door's edge an orb is when it opens and when it may shut again,
// how high over it that counts, and how long it waits before it shuts.
const OPENS = { away: 3.2, high: 9 };
const SHUTS = { away: 7, high: 15 };
const SHUT_WAIT_SECONDS = 2.5;
const SLIDE_SECONDS = 2.4;
// The halves first sink this far, for this share of the time, then slide.
const SINK = 0.34;
const SINK_SHARE = 0.16;
const SLIDE_FAR = COLLAR.half + 0.08;
// The lid carries an orb until the gap is this wide, as a share.
const OPEN_ENOUGH = 0.45;
// Higher than this in the shaft, the town and the canyon show through the
// door; deeper down only the sky does.
const TOWN_LOWEST_EYE = -13;
// And from higher than this nothing of the hall can be seen.
const HALL_HIGHEST_EYE = -10;
// An eye lower than this and not in the shaft is in the rock beside it.
const STREET_LOWEST_EYE = -0.3;
// An eye that moves further than this in one frame didn't fly there.
const JUMP_METRES = 6;
// How much brighter the eye sees down here.
export const SHAFT_LIGHT = 1.2;

// Goes softly from 0 to 1.
function smooth(share) {
  const kept = Math.min(1, Math.max(0, share));
  return kept * kept * (3 - 2 * kept);
}

// Whether a place is within `away` metres of the door and at most `high` over it.
function isByDoor({ x, y, z }, { away, high }) {
  const { half, near, far } = COLLAR;
  return Math.abs(x) < half + away && z > near - away && z < far + away && y > -1.5 && y < high;
}

// Everything about the door and the shaft in one visit; the room (reestablish-
// power.js) asks it for the ground and for what shows.
export function createShaft() {
  const state = { travel: 0, way: 0, awaySeconds: 0, isInside: false, isReduced: false, last: [0, 0, 0], hasStarted: false, parts: null };

  // Moves the door's halves to where `travel` (0 shut, 1 open) says.
  function placeDoor() {
    const { group, leaves, surfaces } = state.parts;
    const sunk = smooth(state.travel / SINK_SHARE);
    const share = smooth((state.travel - SINK_SHARE) / (1 - SINK_SHARE));
    leaves.forEach((leaf, index) => {
      leaf.position.set((index * 2 - 1) * share * SLIDE_FAR, -SINK * sunk, 0);
    });
    surfaces.setDoor(share);
    showParts();
  }

  // Draws the shaft only for somebody in it or above the street at the open
  // door: from the rock beside it, its walls would hang there from behind. The
  // ceiling of the slope hides the hall from anybody who is still high up.
  function showParts() {
    const { group, hall } = state.parts;
    group.visible = state.travel > 0 && (state.isInside || state.last[1] > STREET_LOWEST_EYE);
    hall.visible = state.isInside && state.last[1] < HALL_HIGHEST_EYE;
  }

  // Whether an eye is in the shaft. In front of the cliff that only counts for
  // one who was in it before, or who came by a jump: flying past out there one
  // sees the cliff and nothing else.
  function findInside(eye) {
    if (!isInShaft(eye)) {
      return false;
    }
    let hasJumped = true;
    if (state.hasStarted) {
      hasJumped = Math.hypot(eye.x - state.last[0], eye.y - state.last[1], eye.z - state.last[2]) > JUMP_METRES;
    }
    return state.isInside || hasJumped || !isPastCliff(eye.z);
  }

  return {
    // How far the door is open, from 0 to 1.
    get travel() {
      return state.travel;
    },
    get isInside() {
      return state.isInside;
    },
    // Whether the town still shows, for an eye in the shaft.
    isTownSeen(eye) {
      return eye.y > TOWN_LOWEST_EYE;
    },
    // Goes on by a frame: where the eye is now decides what the door does.
    step(eye, delta) {
      state.isInside = findInside(eye);
      state.last = [eye.x, eye.y, eye.z];
      state.hasStarted = true;
      if (state.parts !== null) {
        showParts();
      }
      const isWanted = state.isInside || isByDoor(eye, OPENS);
      if (isWanted || isByDoor(eye, SHUTS)) {
        state.awaySeconds = 0;
      } else {
        state.awaySeconds += delta;
      }
      // In between, a door that has begun to slide goes on the way it went, so
      // that it never stops half open.
      if (isWanted) {
        state.way = 1;
      } else if (state.awaySeconds > SHUT_WAIT_SECONDS || (state.isReduced && state.awaySeconds > 0)) {
        state.way = -1;
      }
      let step = delta / SLIDE_SECONDS;
      // Below, the door has long been open; with calm motion it doesn't slide.
      if (state.isReduced || state.isInside) {
        step = 1;
      }
      const travel = Math.min(1, Math.max(0, state.travel + state.way * step));
      if (travel !== state.travel) {
        state.travel = travel;
        if (state.parts !== null) {
          placeDoor();
        }
      }
    },
    // The floor of the shaft under a place: a height, null where the open door
    // leads down to nothing, or undefined when the shaft has no say.
    floorAt(x, z, nearY) {
      const room = roomAt(x, z);
      if (room === null) {
        return undefined;
      }
      const isUnderStreet = nearY < -0.3;
      const isUnderDoor = room[1] === 0;
      if (!isUnderStreet) {
        if (isUnderDoor && state.travel > OPEN_ENOUGH) {
          return room[0];
        }
        return undefined;
      }
      if (nearY > room[1] || nearY < room[0] - 3 || (isPastCliff(z) && !state.isInside)) {
        return undefined;
      }
      return room[0];
    },
    setMotionReduced(flag) {
      state.isReduced = flag;
    },
    // Builds what is under the door. `leaves` are the two halves of the door,
    // the left one first. Has to come before the scene's air is changed.
    prepare({ THREE, tools, quality, detail, isMotionReduced }) {
      state.isReduced = Boolean(isMotionReduced);
      const surfaces = createShaftSurfaces(THREE, tools, quality);
      const group = new THREE.Group();
      const hall = new THREE.Group();
      group.add(hall);
      const random = createRandom(77);
      for (const [holder, build] of [[group, buildSlope], [hall, buildHall]]) {
        const shaper = createShaper(THREE, detail);
        build(shaper, random);
        for (const [paint, geometry] of shaper.build()) {
          holder.add(new THREE.Mesh(geometry, surfaces.materialFor(paint)));
        }
      }
      state.parts = { group, hall, surfaces, leaves: [] };
      return state.parts;
    },
    // Puts it into the scene, under the finished door.
    settle(scene, leaves) {
      state.parts.leaves = leaves;
      scene.add(state.parts.group);
      placeDoor();
    },
    dispose() {
      if (state.parts === null) {
        return;
      }
      const { group, surfaces } = state.parts;
      group.removeFromParent();
      group.traverse((thing) => {
        if (thing.isMesh === true) {
          thing.geometry.dispose();
        }
      });
      surfaces.dispose();
      state.parts = null;
    },
  };
}
