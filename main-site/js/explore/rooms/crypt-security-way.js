// Explore, Restricted: the way in from the porch to the hall, after a video of the
// raid. This file lights the rooms (their shapes are in crypt-security-way-entry.js,
// -halls.js and -stairs.js), slides their doors apart for whoever comes near, and
// tells which rooms a picture needs. They stand in the building's own frame, so all
// of them hang in one group that is turned (crypt-security-plan.js).
import { addLeaf, addStripLight } from "./crypt-security-stairs-doors.js";
import { FRAME_TURN, HALL_AT, toHall } from "./crypt-security-plan.js";
import { addEntry, addStorage } from "./crypt-security-way-entry.js";
import { addSecondHall, addSpecimenHall } from "./crypt-security-way-halls.js";
import { STRIP_AT } from "./crypt-security-way-parts.js";
import { AXIS, CABINETS, ENTRY, FLIGHT, HIGH, isWayDoorWanted, LOCK, LOW, SECOND, SPECIMEN, STORAGE, wayRoomSides, WAY_DOORS } from "./crypt-security-way-plan.js";
import { addAirlock, addCabinetRoom } from "./crypt-security-way-stairs.js";
import { shadowBlock } from "../../play/crypt-security-scene-light.js";

const QUARTER = Math.PI / 2;
const OPEN_SECONDS = 0.9;
const SHUT_SECONDS = 1.1;
// Green when it stands still, open or shut, and amber while it moves.
const STATES = ["moving", "open"];
// How thick the leaves' own middle lies from the walls on both its sides.
const LEAF_GAP = 0.3;

// The rooms from the porch to the hall, and what joins each to the next: a door,
// or null for a gate that always stands ajar.
const LINE = ["outside", "storage", "entry", "specimen", "second", "cabinets", "lock", "hall"];
const LINKS = [null, null, "entry", "specimen", "second", "lock", "corner"];
const LEAF_COLOURS = { entry: "#2e2b2b", specimen: "#2d2a2b", second: "#2e2b2d", lock: "#453f49", corner: "#77727a" };
// The air of each room: its colour and how thick it is.
const AIRS = {
  outside: { colour: [0.02, 0.028, 0.032], amount: 0.02 },
  storage: { colour: [0.022, 0.034, 0.04], amount: 0.028 },
  entry: { colour: [0.13, 0.16, 0.16], amount: 0.012 },
  specimen: { colour: [0.035, 0.085, 0.08], amount: 0.014 },
  second: { colour: [0.06, 0.15, 0.14], amount: 0.016 },
  cabinets: { colour: [0.1, 0.2, 0.2], amount: 0.014 },
  lock: { colour: [0.045, 0.024, 0.05], amount: 0.03 },
};
// The strongest lamps, for the shine on things, in the building's frame.
const SHINES = [[[-39, HIGH + 15, AXIS - 1], [0.2, 0.28, 0.28]], [[-62, HIGH + 15, AXIS + 1], [0.2, 0.28, 0.28]], [[-84, HIGH + 12, AXIS], [0.26, 0.42, 0.4]], [[0, 14, 3], [0.2, 0.24, 0.24]]];

/* ---- Light ---- */

// The lamps of all the rooms, for makeLighting().
function wayLamps() {
  const high = HIGH;
  const lamps = [
    // The storage room: pale light from its sides, and what falls in from the entry hall.
    { at: [-6.6, 2.1, -16], colour: [0.42, 0.66, 0.74], reach: 2.8 }, { at: [5.6, 2.1, -20.2], colour: [0.42, 0.66, 0.74], reach: 2.8 },
    { at: [-0.5, 3, -13], colour: [0.75, 1.05, 1.1], reach: 3, down: true }, { at: [-0.5, 1.6, -23.2], colour: [0.5, 0.13, 0.1], reach: 2.2 },
    // The entry hall: hard white light from above, and pink from the ledge.
    { at: [4, 7.6, -2], colour: [1.75, 2.1, 2.14], reach: 6, down: true }, { at: [-6.5, 7.6, 5], colour: [1.5, 1.8, 1.84], reach: 6, down: true },
    { at: [-0.8, 5, 8.5], colour: [0.2, 0.25, 0.26], reach: 5 }, { at: [-16, high + 4.4, AXIS - 7], colour: [0.3, 0.36, 0.38], reach: 5 },
    { at: [-19, high + 2.7, AXIS + 6.4], colour: [3.6, 0.52, 0.16], reach: 4.2 }, { at: [-15, high + 3.6, AXIS + 8.6], colour: [2.8, 0.26, 0.14], reach: 4.6 },
    { at: [-17.2, high + 3.4, AXIS + 0.4], colour: [0.42, 0.34, 0.33], reach: 4.4 },
    { at: [-24.6, high + 2.7, AXIS], colour: [0.8, 0.54, 0.5], reach: 4 }, { at: [-22, high + 1.6, AXIS + 3], colour: [1, 0.34, 0.22], reach: 2.6 },
    // The airlock and the lobby before it.
    { at: [LOCK.east - 3.6, LOW + 1.7, AXIS - 1.3], colour: [0.95, 0.75, 1.15], reach: 2.5 }, { at: [LOCK.east - 1.4, LOW + 2.7, AXIS + 0.7], colour: [0.42, 0.27, 0.48], reach: 2.4 },
    { at: [LOCK.west + 0.6, LOW + 1.8, AXIS], colour: [0.6, 0.75, 0.85], reach: 2 },
    { at: [CABINETS.west + 0.9, LOW + 2.7, AXIS], colour: [1.3, 1.15, 1.25], reach: 2.7 },
    // The cabinets: the lamp over the stairs, and a dimmer one by the door.
    { at: [FLIGHT.foot + 1.3, high + 4.7, AXIS], colour: [1.0, 2.3, 2.2], reach: 4.4 }, { at: [CABINETS.east - 1.8, high + 4, AXIS], colour: [0.6, 0.56, 0.6], reach: 4.2 },
    { at: [FLIGHT.foot + 2, high + 1, AXIS], colour: [0.35, 0.32, 0.34], reach: 3 },
  ];
  // The specimen hall: teal light from above, bay after bay, and one lamp at each end.
  for (const along of [3.2, 10, 19.8, 28, 36.6]) {
    lamps.push({ at: [SPECIMEN.east - along, high + 4.3, AXIS - 0.6], colour: [0.95, 1.2, 1.18], reach: 4.8 });
  }
  lamps.push({ at: [SPECIMEN.west + 1.1, high + 2.8, AXIS], colour: [1.1, 1.1, 1.15], reach: 3 });
  for (const along of [14.8, 24.6]) {
    lamps.push({ at: [SPECIMEN.east - along, high + 1.6, AXIS + 4], colour: [1.1, 1.3, 1.3], reach: 2 });
  }
  for (const along of [4.6, 12.4]) {
    lamps.push({ at: [SECOND.east - along, high + 4.2, AXIS], colour: [1.15, 1.55, 1.46], reach: 5 });
  }
  lamps.push({ at: [SECOND.west + 1.6, high + 2.9, AXIS], colour: [0.22, 0.24, 0.24], reach: 3 });
  return lamps;
}

// The light that is everywhere in a room at a place.
const SKY = { storage: [0.05, 0.066, 0.072], entry: [0.052, 0.066, 0.07], recess: [0.1, 0.075, 0.072], specimen: [0.13, 0.165, 0.16], second: [0.15, 0.2, 0.19], cabinets: [0.14, 0.17, 0.175], lobby: [0.13, 0.11, 0.13], lock: [0.06, 0.045, 0.066] };

function skyAt(x, y, z, normalY) {
  let name = "lock";
  if (z < -12.1) {
    name = "storage";
  } else if (x > -20.6) {
    name = "entry";
  } else if (x > SPECIMEN.east + 0.3) {
    name = "recess";
  } else if (x > SECOND.east + 0.3) {
    name = "specimen";
  } else if (x > CABINETS.east + 0.3) {
    name = "second";
  } else if (x > LOCK.east + 0.25) {
    name = "cabinets";
    if (y < HIGH - 0.4) {
      name = "lobby";
    }
  }
  const up = 0.74 + 0.26 * normalY;
  return SKY[name].map((part) => { return part * up; });
}

// What hangs under the entry hall's skylights and breaks their light into patches:
// x, z, how wide and deep, and how it is turned. Only the shadows are there.
const GRATINGS = [
  [3.1, -3.6, 0.9, 0.5, 0.4], [4.9, -0.6, 1.1, 0.4, -0.3], [2.6, 0.2, 0.5, 0.9, 0.8], [5.6, -3.4, 0.6, 0.6, 0.2], [1.2, -2.2, 0.5, 1.3, 0.3],
  [-5.3, 3.8, 1, 0.45, 0.5], [-7.4, 6.2, 0.9, 0.5, -0.6], [-5.6, 6.8, 0.5, 0.8, 0.2], [-8.2, 3.6, 0.6, 0.9, 0.9], [-4, 5.4, 0.5, 0.7, -0.4],
];

// A wall across the way with a door in it, as two blocks beside the door.
function wallShadows(x, half, bottom, top) {
  return [-1, 1].map((side) => { return shadowBlock(x, AXIS + (side * (half + 1.35)) / 2, 0.24, half - 1.35, bottom, top, 0); });
}

// What stops the light: the walls between the rooms, and the biggest things in them.
function wayShadows() {
  const { west, east, south } = STORAGE;
  return [
    ...wallShadows(ENTRY.west - 0.3, 6, HIGH, HIGH + 5), ...wallShadows(SPECIMEN.west - 0.3, 6, HIGH, HIGH + 5), ...wallShadows(SECOND.west - 0.3, 6, HIGH, HIGH + 5.2), ...wallShadows(CABINETS.west - 0.25, 4.5, LOW, HIGH),
    shadowBlock((west - 1.45) / 2, south + 0.3, -1.45 - west, 0.24, 0, 8.4, 0), shadowBlock((east + 0.45) / 2, south + 0.3, east - 0.45, 0.24, 0, 8.4, 0),
    shadowBlock(CABINETS.east - 5, AXIS - FLIGHT.half - 0.12, 6.3, 0.2, LOW, HIGH + 0.3, 0), shadowBlock(CABINETS.east - 5, AXIS + FLIGHT.half + 0.12, 6.3, 0.2, LOW, HIGH + 0.3, 0),
    shadowBlock(-20.6, AXIS - 6, 1.5, 1.6, HIGH, 8.4, 0), shadowBlock(-20.6, AXIS + 6, 1.5, 1.6, HIGH, 8.4, 0),
    shadowBlock(-5.6, ENTRY.north + 0.55, 1.5, 1.1, 0, 8.4, 0), shadowBlock(-9.2, 9.4, 0.8, 0.8, 0, 3.3, 0),
    shadowBlock(-8.6, -2.8, 1.4, 2.3, 0, 1.2, 0), shadowBlock(-8.8, -5.8, 1.4, 2.1, 0, 1, 0), shadowBlock(-4.3, -18.3, 1.7, 1.3, 0, 1.2, 0),
    ...GRATINGS.map(([x, z, wide, deep, turn]) => { return shadowBlock(x, z, wide * 1.35, deep * 1.35, 5.4, 5.8, turn); }),
    shadowBlock(SPECIMEN.east - 11.6, AXIS + 1.7, 7.4, 1.7, HIGH, HIGH + 0.95, 0), shadowBlock(SPECIMEN.east - 30.4, AXIS + 1.9, 6.6, 1.7, HIGH, HIGH + 0.95, 0),
  ];
}

/* ---- Doors ---- */

// Slow at both ends, for a share from 0 to 1.
function easeBothEnds(share) {
  return share * share * (3 - 2 * share);
}

// The lights in the strips on both sides of a door, in one of their states.
function addStrips(model, [x, y], state) {
  for (const [side, across] of [[1, STRIP_AT.across], [-1, -STRIP_AT.across]]) {
    // The hall's own strip hangs a little further out on its wall.
    let gap = LEAF_GAP;
    if (x === WAY_DOORS.corner.spot[0]) {
      gap = 0.22;
    }
    model.at(x + side * gap, y - STRIP_AT.up, AXIS, side * QUARTER);
    addStripLight(model, state, across, STRIP_AT.up, 1);
  }
  model.at(0, 0, 0);
}

// How far inside a room's walls, floor and ceiling the cut goes that lets one look in.
const CUT_DEEP = 0.75;

// Teaches the rooms' materials to leave out the wall between a room and an eye that
// floats beside it, still inside the building. Gives { set(room, eye) }, both in the
// building's frame; `room` is null while the eye is in a room, and all walls stand.
function createOpening(THREE, materials) {
  // Everything is kept from `uWayLow` to `uWayHigh`, corners in the building's frame.
  const uniforms = {
    uWayOpen: { value: 0 },
    uWayLow: { value: new THREE.Vector3() },
    uWayHigh: { value: new THREE.Vector3() },
  };
  const test = `
    if (uWayOpen > 0.5) {
      vec2 fromHall = vPlace.xz * ${Math.SQRT1_2.toFixed(6)};
      vec3 inBuilding = vec3(${HALL_AT.x.toFixed(2)} + fromHall.x - fromHall.y, vPlace.y + ${HALL_AT.y.toFixed(2)}, ${HALL_AT.z.toFixed(2)} + fromHall.x + fromHall.y);
      if (any(lessThan(inBuilding, uWayLow)) || any(greaterThan(inBuilding, uWayHigh))) { discard; }
    }
  `;
  for (const material of materials.values()) {
    material.fragmentShader = `uniform float uWayOpen;\nuniform vec3 uWayLow;\nuniform vec3 uWayHigh;\n${material.fragmentShader.replace("void main() {", `void main() {${test}`)}`;
    Object.assign(material.uniforms, uniforms);
    material.needsUpdate = true;
  }
  const FAR = 1000;
  return {
    set(room, eye) {
      uniforms.uWayOpen.value = Number(room !== null);
      if (room === null) {
        return;
      }
      const { low, high } = wayRoomSides(room);
      [eye.x, eye.y, eye.z].forEach((place, axis) => {
        let from = -FAR;
        let to = FAR;
        if (place < low[axis]) {
          from = low[axis] + CUT_DEEP;
        } else if (place > high[axis]) {
          to = high[axis] - CUT_DEEP;
        }
        uniforms.uWayLow.value.setComponent(axis, from);
        uniforms.uWayHigh.value.setComponent(axis, to);
      });
    },
  };
}

// Builds the way in. `tools` are the scene's explorerTools (see
// ../../play/crypt-security-scene.js); `rest` lets the page breathe.
export async function createWay({ THREE, scene, tools, rest, isMotionReduced }) {
  const frame = new THREE.Group();
  const corner = toHall(0, 0);
  frame.position.set(corner.x, -HALL_AT.y, corner.z);
  frame.rotation.y = FRAME_TURN;
  scene.add(frame);
  const glints = SHINES.map(([[x, y, z], colour]) => {
    const spot = toHall(x, z);
    return [[spot.x, y - HALL_AT.y, spot.z], colour];
  });
  const zone = await tools.buildZone({ lamps: wayLamps(), shadows: wayShadows(), skyAt }, {
    storage: addStorage,
    entry: addEntry,
    specimen: addSpecimenHall,
    second: addSecondHall,
    cabinets: addCabinetRoom,
    lock: addAirlock,
  }, () => { return -50; }, glints);
  const { parts } = zone;
  Object.values(parts).forEach((part) => { frame.add(part); });
  const opening = createOpening(THREE, zone.materials);
  await rest();

  const doors = {};
  for (const [name, door] of Object.entries(WAY_DOORS)) {
    const halves = [-1, 1].map((way) => {
      const group = tools.pieceOf((model) => { addLeaf(model, { turn: QUARTER, lean: 0 }, way, LEAF_COLOURS[name]); }, zone, door.spot);
      frame.add(group);
      return { group, way };
    });
    const strips = STATES.map((state) => {
      const group = tools.pieceOf((model) => { addStrips(model, door.spot, state); }, zone, [0, 0, 0]);
      frame.add(group);
      return group;
    });
    doors[name] = { door, halves, strips, share: 0, isOpen: false };
  }
  let isReduced = isMotionReduced;

  // What a door's strips say now.
  function stateOf({ share, isOpen }) {
    if (share === 1 || (share === 0 && !isOpen)) {
      return "open";
    }
    return "moving";
  }

  return {
    setMotionReduced(flag) {
      isReduced = flag;
    },
    // Moves the doors for this player's own eye. With reduced motion they are
    // simply open or shut.
    update(eye, delta) {
      for (const [name, one] of Object.entries(doors)) {
        one.isOpen = isWayDoorWanted(name, eye, one.isOpen);
        let step = delta / OPEN_SECONDS;
        if (!one.isOpen) {
          step = -delta / SHUT_SECONDS;
        }
        if (isReduced) {
          step = Math.sign(step);
        }
        one.share = Math.min(1, Math.max(0, one.share + step));
        const slide = easeBothEnds(one.share) * one.door.slide;
        for (const { group, way } of one.halves) {
          group.position.z = AXIS - way * slide;
        }
      }
    },
    // Opens the nearest room to an eye beside it; null shuts them all.
    openFor(room, eye) {
      opening.set(room, eye);
    },
    airOf(room) {
      return AIRS[room];
    },
    // Which places can be seen from one of them: along the line as far as the doors
    // stand open.
    seenFrom(where) {
      const seen = new Set([where]);
      const start = LINE.indexOf(where);
      if (start < 0) {
        return seen;
      }
      function isThrough(index) {
        return LINKS[index] === null || doors[LINKS[index]].share > 0.02;
      }
      for (let index = start; index < LINKS.length && isThrough(index); index += 1) {
        seen.add(LINE[index + 1]);
      }
      for (let index = start - 1; index >= 0 && isThrough(index); index -= 1) {
        seen.add(LINE[index]);
      }
      // One turns right in the entry hall, so its door and the porch never see each other.
      if (start <= 1) {
        LINE.slice(3).forEach((name) => { seen.delete(name); });
      } else if (start >= 3) {
        seen.delete("outside");
        seen.delete("storage");
      }
      return seen;
    },
    // Shows the rooms of a set of places, through show(thing, isShown).
    choose(seen, show) {
      for (const [name, part] of Object.entries(parts)) {
        show(part, seen.has(name));
      }
      LINKS.forEach((name, index) => {
        if (name === null) {
          return;
        }
        const one = doors[name];
        const isSeen = seen.has(LINE[index]) || seen.has(LINE[index + 1]);
        const state = stateOf(one);
        for (const { group } of one.halves) {
          show(group, isSeen);
        }
        one.strips.forEach((strip, place) => { show(strip, isSeen && STATES[place] === state); });
      });
    },
  };
}
