// Explore, Restricted: the way down to the basement. This file builds it (the
// shapes are in crypt-security-stairs-passage.js, -lamps.js, -snow.js,
// -tunnel.js and -doors.js), slides the four doors apart for whoever comes near, and tells which
// pieces a picture needs.
import { addDoorFrame, addLeaf, addStripLight, addStripCase } from "./crypt-security-stairs-doors.js";
import { addPassage, addStairs, END_STRIP, STAIR_STRIP } from "./crypt-security-stairs-passage.js";
import { stairLamps } from "./crypt-security-stairs-lamps.js";
import { addTunnel, TUNNEL_STRIP } from "./crypt-security-stairs-tunnel.js";
import { DOORS, isDoorWanted, MIDDLE_WALL, NORTH_WALL, ownAirAt, partAt, PASSAGE, TUNNEL } from "./crypt-security-stairs-plan.js";
import { BASEMENT_CEILING, BASEMENT_FLOOR, DOOR_BLOCK, groundAt } from "../../play/crypt-security-scene-plan.js";
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { addHallSnow, dressSnow } from "./crypt-security-stairs-snow.js";
import { shadowBlock } from "../../play/crypt-security-scene-light.js";

const QUARTER = Math.PI / 2;
const OPEN_SECONDS = 0.9;
const SHUT_SECONDS = 1.1;
const STATES = ["shut", "moving", "open"];
const LEAF_COLOURS = { west: "#8f8789", east: "#a7a1a1", stairs: "#c9a49c", basement: "#8d7a78" };
const GLINTS = [[[-2.4, 3.4, 19.7], [0.36, 0.16, 0.14]], [[2.4, 3.4, 19.7], [0.36, 0.16, 0.14]], [[0, -2.5, 7], [0.9, 0.62, 0.55]], [[0, -2.4, 10.4], [0.3, 0.16, 0.13]]];

// The strips beside each door: the wall each hangs on, where on it, and which
// way its arrows point.
const STRIPS = {
  west: [
    { wall: { x: -PASSAGE.inner, y: 0, z: 0, turn: QUARTER, lean: 0 }, across: -DOORS.west.at[2] + END_STRIP.beside, up: END_STRIP.up, points: 1 },
    { wall: { x: -DOOR_BLOCK.right, y: 0, z: 0, turn: -QUARTER, lean: 0 }, across: 17.62, up: 1.7, points: 1 },
  ],
  east: [
    { wall: { x: PASSAGE.inner, y: 0, z: 0, turn: -QUARTER, lean: 0 }, across: DOORS.east.at[2] - END_STRIP.beside, up: END_STRIP.up, points: 1 },
    { wall: { x: DOOR_BLOCK.right, y: 0, z: 0, turn: QUARTER, lean: 0 }, across: -17.62, up: 1.7, points: 1 },
  ],
  stairs: [{ wall: NORTH_WALL, across: STAIR_STRIP.across, up: STAIR_STRIP.up, points: -1 }],
  basement: [
    { wall: { x: 0, y: 0, z: TUNNEL.north, turn: 0, lean: 0 }, across: TUNNEL_STRIP.across, up: TUNNEL_STRIP.up, points: 1 },
    { wall: { x: 0, y: 0, z: MIDDLE_WALL, turn: Math.PI, lean: 0 }, across: 1.92, up: TUNNEL_STRIP.up, points: 1 },
  ],
};

// The lamps of the way down, for makeLighting(), and the walls that stop them.
function stairLight() {
  const lamps = [
    { at: [-2.3, 3.3, 19.7], colour: [1.15, 0.78, 0.7], reach: 2.9 },
    { at: [2.3, 3.3, 19.7], colour: [1.25, 0.86, 0.78], reach: 2.9 },
    { at: [0, 2.6, 20.6], colour: [0.34, 0.22, 0.2], reach: 3 },
    { at: [0, TUNNEL.ceiling - 0.42, TUNNEL.north + 0.5], colour: [2.3, 1.7, 1.6], reach: 2.6 },
    { at: [0.2, TUNNEL.ceiling - 0.3, 9.9], colour: [0.95, 0.6, 0.5], reach: 2.8 },
    // The hall and the basement's middle, for the outer faces of the doors.
    { at: [6, 3, 19.4], colour: [1.1, 1.2, 1.25], reach: 4 },
    { at: [-6, 3, 19.4], colour: [0.72, 0.56, 0.66], reach: 4 },
    { at: [0, -2.7, 4.6], colour: [1.3, 1.05, 1.2], reach: 2.8 },
  ];
  lamps.push(...stairLamps());
  const shadows = [
    shadowBlock(-3.35, 16.9, 0.3, 2.9, 0, 4, 0), shadowBlock(3.35, 16.9, 0.3, 2.9, 0, 4, 0),
    shadowBlock(-3.35, 19.7, 0.1, 2.7, 0, 4, 0), shadowBlock(3.35, 19.7, 0.1, 2.7, 0, 4, 0),
    shadowBlock(0, 6.4, 6, 0.1, BASEMENT_FLOOR, BASEMENT_CEILING, 0),
  ];
  function skyAt(x, y, z, normalY) {
    const up = 0.7 + 0.3 * normalY;
    if (y > 0 && z > 16) {
      return [0.055 * up, 0.033 * up, 0.03 * up];
    }
    // The stairs are narrow and their walls throw a lot of the light back.
    if (Math.abs(x) < 1.4 && z > TUNNEL.south) {
      return [0.1 * up, 0.064 * up, 0.058 * up];
    }
    return [0.055 * up, 0.034 * up, 0.031 * up];
  }
  return { lamps, shadows, skyAt };
}

// The outer frames in the walls of the hall and of the middle room: the way in
// from there, up to the halves of the door, and what lies on the hall's floor.
function addOuterSides(model) {
  for (const side of [-1, 1]) {
    model.at(side * DOOR_BLOCK.right, 0, 0, side * QUARTER);
    addDoorFrame(model, [-side * DOORS.east.at[2], DOORS.east.at[1]], 0.24, { frame: "#8a8486", inside: "#0c0a0c", reach: 0.06, out: 0.03 });
    addStripCase(model, -side * 17.62, 1.7);
  }
  model.at(0, 0, 0);
  addHallSnow(model);
  // A perforated steel mat lies before the door of the dark half.
  const mat = -DOOR_BLOCK.right - 0.95;
  const [middle, floor] = [DOORS.west.at[2], groundAt(mat, DOORS.west.at[2])];
  model.use({ map: "metal", colour: "#8d868f" });
  model.block(mat, floor - 0.02, middle, 1.5, 0.05, 2.7, { corner: 0.12, bevel: 0.015, steps: 2 });
  model.use({ map: "sheet", colour: "#a79fac" });
  for (const z of [middle - 1.2, middle]) {
    model.quad([mat - 0.62, floor + 0.036, z + 1.2], [mat + 0.62, floor + 0.036, z + 1.2], [mat + 0.62, floor + 0.036, z], [mat - 0.62, floor + 0.036, z], { cell: SHEET.grate });
  }
}

// Slow at both ends, for a share from 0 to 1.
function easeBothEnds(share) {
  return share * share * (3 - 2 * share);
}

// Builds the way down into the lab's scene. `tools` are the scene's
// explorerTools and `dress` makes new things part of the room (see
// ../room-world.js).
export async function createStairs({ tools, dress, isMotionReduced }) {
  const zone = await tools.buildZone(stairLight(), {
    outer(model) { addOuterSides(model); },
    passage(model) { addPassage(model); },
    stairs(model) { addStairs(model); },
    tunnel(model) { addTunnel(model); },
  }, () => { return 0; }, GLINTS);
  const { parts } = zone;
  dressSnow([parts.outer, parts.passage]);
  Object.values(parts).forEach((part) => { dress(part); });
  // The game's own round doors are one piece each; here they have two halves.
  for (const vault of tools.vaults) {
    vault.group.visible = false;
  }

  const doors = {};
  for (const [name, place] of Object.entries(DOORS)) {
    const halves = [-1, 1].map((way) => {
      const group = tools.pieceOf((model) => { addLeaf(model, place, way, LEAF_COLOURS[name]); }, zone, place.at);
      dress(group);
      return { group, way };
    });
    const strips = STATES.map((state) => {
      const group = tools.pieceOf((model) => {
        for (const { wall, across, up, points } of STRIPS[name]) {
          model.at(wall.x, wall.y, wall.z, wall.turn, wall.lean);
          addStripLight(model, state, across, up, points);
        }
        model.at(0, 0, 0);
      }, zone, [0, 0, 0]);
      dress(group);
      return group;
    });
    doors[name] = { place, halves, strips, share: 0, isOpen: false };
  }
  let isReduced = isMotionReduced;

  // Puts the halves of a door where they are when it stands open by `share`.
  function placeDoor({ place, halves, share }) {
    const slide = easeBothEnds(share) * place.slide;
    for (const { group, way } of halves) {
      group.position.set(place.at[0] + Math.cos(place.turn) * way * slide, place.at[1], place.at[2] - Math.sin(place.turn) * way * slide);
    }
  }

  // What a door's strips say now.
  function stateOf({ share, isOpen }) {
    if (share === 1) {
      return "open";
    }
    if (share === 0 && !isOpen) {
      return "shut";
    }
    return "moving";
  }

  function isAjar(name) {
    return doors[name].share > 0.02;
  }

  return {
    // Everything here that can be shown or hidden.
    things: [...Object.values(parts), ...Object.values(doors).flatMap((door) => { return [...door.halves.map((half) => { return half.group; }), ...door.strips]; })],
    setMotionReduced(flag) {
      isReduced = flag;
    },
    // Moves the doors for this player's own eye. With reduced motion they are
    // simply open or shut.
    update(eye, delta) {
      for (const [name, door] of Object.entries(doors)) {
        door.isOpen = isDoorWanted(name, eye, door.isOpen);
        let step = delta / OPEN_SECONDS;
        if (!door.isOpen) {
          step = -delta / SHUT_SECONDS;
        }
        if (isReduced) {
          step = Math.sign(step);
        }
        door.share = Math.min(1, Math.max(0, door.share + step));
        placeDoor(door);
      }
    },
    partAt,
    ownAirAt,
    // Which of the places an eye can look into: the hall, the passage, the
    // stairs, the tunnel and the basement. `where` is one of them.
    seenFrom(where) {
      const isRoundDoorOpen = isAjar("west") || isAjar("east");
      const links = [["hall", "passage", isRoundDoorOpen], ["passage", "stairs", isAjar("stairs")], ["stairs", "tunnel", true], ["tunnel", "basement", isAjar("basement")]];
      const seen = new Set([where]);
      // Down the line of rooms, and up it, as far as the doors are open.
      for (const [from, to, isOpen] of links) {
        if (isOpen && seen.has(from)) {
          seen.add(to);
        }
      }
      for (const [to, from, isOpen] of [...links].reverse()) {
        if (isOpen && seen.has(from)) {
          seen.add(to);
        }
      }
      return seen;
    },
    // Shows the pieces for a set of places that can be seen, through show(thing, isShown).
    choose(seen, show) {
      show(parts.outer, seen.has("hall") || seen.has("passage"));
      for (const name of ["passage", "stairs", "tunnel"]) {
        show(parts[name], seen.has(name));
      }
      const sides = { west: ["hall", "passage"], east: ["hall", "passage"], stairs: ["passage", "stairs"], basement: ["tunnel", "basement"] };
      for (const [name, door] of Object.entries(doors)) {
        const isSeen = sides[name].some((side) => { return seen.has(side); });
        const state = stateOf(door);
        for (const { group } of door.halves) {
          show(group, isSeen);
        }
        door.strips.forEach((strip, index) => { show(strip, isSeen && STATES[index] === state); });
      }
    },
  };
}
