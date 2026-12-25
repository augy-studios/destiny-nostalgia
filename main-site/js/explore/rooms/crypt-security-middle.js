// Explore, Restricted: the room in the middle of the basement, after pictures of
// the raid. One comes in from the tunnel in the south, before the terminal and
// the flared pillar behind it. The long walls on both sides, the north end, the
// pillar and the terminal are the game's own.
import { addCornice, addLongWalls, addNorthEnd, addRibbedHose } from "../../play/crypt-security-scene-basement.js";
import { BASEMENT_CEILING, BASEMENT_FLOOR, WAY_DOWN } from "../../play/crypt-security-scene-plan.js";
import { addDoorFrame, addGrip, addStripCase, addTriangles, addWallWithDoor, face } from "./crypt-security-stairs-doors.js";
import { DOORS, MIDDLE_WALL } from "./crypt-security-stairs-plan.js";
import { addLampBar } from "./crypt-security-stairs-tunnel.js";

const FLOOR = BASEMENT_FLOOR;
const TOP = BASEMENT_CEILING;
const { half: HALF, north: NORTH, south: SOUTH } = WAY_DOWN.middleRoom;
const INNER = 5.7;
// The box round the tunnel and the stairs, as the two halves see it.
const CASING = { half: 2.95, end: 19.35 };

// The wall with the fourth door, seen as one looks back at it: grey violet
// panels, bent pieces of pipe, the lamp bar and the strip.
function addDoorWall(model) {
  model.at(0, 0, MIDDLE_WALL, Math.PI);
  const up = DOORS.basement.at[1];
  model.use({ map: "metal", colour: "#8d7690" });
  addWallWithDoor(model, [-6.4, 6.4, FLOOR, TOP], [0, up], 0.6);
  addDoorFrame(model, [0, up], 0.12, { frame: "#a08aa3", inside: "#0d090d", reach: 0.3, out: 0.13 });
  addStripCase(model, 1.92, up);
  addGrip(model, -1.82, up);
  addTriangles(model, -2.06, FLOOR + 0.6, 14, -1);
  addLampBar(model, 0, TOP - 0.52, 0.16);
  // Panels that stand out a little on both sides, with a dark gap at the foot.
  for (const side of [-1, 1]) {
    model.use({ map: "metal", colour: "#7a6580" });
    model.block(side * 3.05, FLOOR + 0.42, 0.05, 1.3, 1.15, 0.16, { corner: 0.05, bevel: 0.04 });
    model.block(side * 3.05, FLOOR + 1.68, 0.05, 1.3, 0.85, 0.16, { corner: 0.05, bevel: 0.04 });
    model.block(side * 4.75, FLOOR + 0.42, 0.08, 1.7, 2.1, 0.24, { corner: 0.07, bevel: 0.05 });
    model.use({ map: "plain", colour: "#171118" });
    model.block(side * 3.05, FLOOR + 0.18, 0.05, 1.3, 0.12, 0.12, { corner: 0.03 });
    model.block(side * 4.75, FLOOR + 1.3, 0.2, 1.2, 0.05, 0.03, { corner: 0.02 });
    // A bent piece of pipe that comes out of the wall and goes up.
    model.use({ map: "metal", colour: "#a08f9d" });
    const pipe = side * 3.95;
    model.tube([[pipe, FLOOR + 2.1, 0], [pipe, FLOOR + 2.1, 0.22], [pipe, FLOOR + 2.2, 0.34], [pipe, FLOOR + 2.4, 0.36], [pipe, TOP, 0.36]], 0.075, { sides: 10, pieces: 14 });
    model.use({ map: "metal", colour: "#5d4d61" });
    for (const y of [FLOOR + 2.46, TOP - 0.3]) {
      model.lathe(pipe, y, 0.36, [[0.075, 0], [0.11, 0.01], [0.11, 0.09], [0.075, 0.1]], { segments: 14 });
    }
  }
  // White sheets of light on the floor before the door.
  model.at(0, 0, 0);
  model.use({ map: "plain", mode: "blend", colour: "#ffeef4", alpha: 0.3, glow: 0.4 });
  for (const side of [-1, 1]) {
    model.quad([side * 2.4 - 0.75, FLOOR + 0.02, 5.7], [side * 2.4 + 0.75, FLOOR + 0.02, 5.7], [side * 2.2 + 0.7, FLOOR + 0.02, 5.1], [side * 2.2 - 0.7, FLOOR + 0.02, 5.1]);
  }
}

// The ceiling's ribbed edge all round the room, over a darker field.
function addTop(model) {
  model.use({ map: "metal", colour: "#5b4444", metres: 6 });
  face(model, [[-INNER, TOP - 0.015, NORTH], [INNER, TOP - 0.015, NORTH], [INNER, TOP - 0.015, MIDDLE_WALL], [-INNER, TOP - 0.015, MIDDLE_WALL]], [0, -1, 0]);
  addCornice(model, [[INNER, NORTH], [INNER, MIDDLE_WALL], [-INNER, MIDDLE_WALL], [-INNER, NORTH]], "#8d7a78", false);
  // Red ducts under the ceiling in the west, as in the pictures.
  model.use({ map: "metal", colour: "#a32a26", metres: 2 });
  for (const [x, radius] of [[-4.75, 0.13], [-4.4, 0.13], [-4.05, 0.13]]) {
    model.tube([[x, TOP - 0.17, NORTH], [x, TOP - 0.17, MIDDLE_WALL]], radius, { sides: 10, isStraight: true });
  }
  model.use({ map: "metal", colour: "#4b3230" });
  for (const z of [-3, 0, 3]) {
    model.block(-4.4, TOP - 0.36, z, 1.15, 0.36, 0.14, { corner: 0.03 });
  }
}

// White ribbed hoses: two that wind over the floor and a heap of coils.
function addHoses(model) {
  const low = FLOOR + 0.09;
  const white = "#e6d3d6";
  addRibbedHose(model, [[1.1, low, 1], [2.4, low, 1.9], [2.2, low, 3.2], [3.6, low, 3.9], [3.3, low, 5], [4.6, low, 5.6], [5.5, low, 4.6], [5.75, low, 3.4]], white);
  addRibbedHose(model, [[-1.2, low, 0.4], [-2.2, low, 1.4], [-1.2, low, 2.6], [-1.9, low, 3.7], [-3.6, low, 3.9], [-4.4, low, 5.2], [-5.6, low, 5]], white);
  const coil = [];
  for (let step = 0; step <= 46; step += 1) {
    // Four loops, each a little wider or narrower and further along than the last.
    const angle = step * 0.55;
    const reach = 0.78 + 0.2 * Math.sin(step * 0.23);
    coil.push([3.1 + 0.3 * Math.cos(step * 0.13) + Math.cos(angle) * reach * 1.3, low + 0.03 * Math.floor(step / 9) + 0.04 * (step % 3), 1.3 + 0.16 * Math.sin(step * 0.19) + Math.sin(angle) * reach]);
  }
  coil.push([4.6, low, 0.2], [5.7, low, -0.6]);
  model.use({ map: "metal", colour: white, metres: 2 });
  model.tube(coil, (share) => { return 0.062 + 0.014 * (Math.floor(share * 300) % 2); }, { sides: 7, pieces: 300 });
  // Yellow tape round the hoses in two places.
  model.use({ map: "plain", colour: "#e2b21f", glow: 0.1 });
  model.tube([[3.55, low, 4.42], [3.46, low, 4.62]], 0.1, { sides: 8, isStraight: true });
  model.tube([[-3.0, low, 3.85], [-3.2, low, 3.87]], 0.1, { sides: 8, isStraight: true });
}

// Behind the walls of the two halves: a plain box round the tunnel and the stairs.
function addCasing(model) {
  model.use({ map: "metal", colour: "#5d5262" });
  for (const side of [-1, 1]) {
    const x = side * CASING.half;
    face(model, [[x, FLOOR, SOUTH], [x, FLOOR, CASING.end], [x, TOP, CASING.end], [x, TOP, SOUTH]], [side, 0, 0]);
    face(model, [[x, FLOOR, SOUTH], [side * HALF, FLOOR, SOUTH], [side * HALF, TOP, SOUTH], [x, TOP, SOUTH]], [0, 0, 1]);
  }
}

// The red brown floor of the middle room, in big plates.
function addMiddleFloor(model) {
  model.use({ map: "floor", mode: "ground", colour: "#b27a70", metres: 8 });
  model.plate([[-INNER, NORTH], [INNER, NORTH], [INNER, MIDDLE_WALL], [-INNER, MIDDLE_WALL]], FLOOR + 0.02);
  model.use({ map: "metal", colour: "#6d5250" });
  model.lathe(WAY_DOWN.pillar[0], FLOOR, WAY_DOWN.pillar[1], [[2.5, 0.012], [2.42, 0.07], [1.5, 0.09]], { segments: 40 });
}

// All of the middle room, beside the game's own pillar and terminal.
export function addMiddleRoom(model) {
  addMiddleFloor(model);
  addDoorWall(model);
  addLongWalls(model, NORTH, SOUTH);
  addTop(model);
  addNorthEnd(model);
  addHoses(model);
  addCasing(model);
}
