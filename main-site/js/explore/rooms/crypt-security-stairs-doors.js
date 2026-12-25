// Explore, Restricted: what the four doors on the way down are made of. In the
// raid each is a round relief across two steel halves that slide apart, in a
// rounded frame, with a tall strip beside it: red when shut, amber while it
// opens, green when open.
import { roundRing } from "../../play/crypt-security-scene-kit.js";
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { DOOR_BEND, DOOR_HALF, DOOR_TALL } from "./crypt-security-stairs-plan.js";

const QUARTER = Math.PI / 2;
const WIDE = DOOR_HALF * 2;
const STRIP = { wide: 0.17, tall: 1.2 };
const STRIP_COLOURS = { shut: "#ff2416", moving: "#ffab1c", open: "#a4e63c" };

// Four corners as a flat face to the way given, whichever way round they come.
export function face(model, corners, facing, settings) {
  const [first, second, third, fourth] = corners;
  const across = [0, 1, 2].map((part) => { return second[part] - first[part]; });
  const up = [0, 1, 2].map((part) => { return fourth[part] - first[part]; });
  const normal = [across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]];
  if (normal[0] * facing[0] + normal[1] * facing[1] + normal[2] * facing[2] < 0) {
    model.quad(second, first, fourth, third, settings);
  } else {
    model.quad(first, second, third, fourth, settings);
  }
}

// A flat wall in the modeller's own frame, from left to right and low to high,
// with the way through a door left open. `door` is the middle of it: [across, up].
export function addWallWithDoor(model, [left, right, low, high], [across, up], largest = 0.8) {
  const pieces = [
    [left, across - DOOR_HALF, low, high],
    [across + DOOR_HALF, right, low, high],
    [across - DOOR_HALF, across + DOOR_HALF, low, up - DOOR_TALL / 2],
    [across - DOOR_HALF, across + DOOR_HALF, up + DOOR_TALL / 2, high],
  ];
  for (const [from, to, foot, top] of pieces) {
    if (to - from > 0.01 && top - foot > 0.01) {
      model.quad([from, foot, 0], [to, foot, 0], [to, top, 0], [from, top, 0], { largest });
    }
  }
}

// The thick rounded frame of a door, and the way in as deep as its halves stand.
// `reach` is how far it stands out over the wall round the way through.
export function addDoorFrame(model, [across, up], depth, { frame, inside, reach = 0.36, out = 0.13 }) {
  function ring(wider, front, bend) {
    return roundRing(across, up, front, WIDE + wider * 2, DOOR_TALL + wider * 2, bend, 6);
  }
  model.use({ map: "metal", colour: frame });
  model.loft([ring(reach, -0.02, DOOR_BEND + reach), ring(reach, out * 0.6, DOOR_BEND + reach), ring(reach - 0.06, out, DOOR_BEND + reach - 0.06), ring(0.07, out, DOOR_BEND + 0.07), ring(0, out - 0.07, DOOR_BEND)]);
  model.loft([ring(0, out - 0.07, DOOR_BEND), ring(0, -depth, DOOR_BEND)]);
  // The dark slot that the halves slide in, and a rubber line round the way in.
  model.use({ map: "plain", colour: inside });
  model.loft([ring(0, -depth, DOOR_BEND), ring(0.12, -depth, DOOR_BEND), ring(0.12, -depth - 0.24, DOOR_BEND)]);
  model.loft([ring(0.008, 0.01, DOOR_BEND), ring(-0.012, 0.012, DOOR_BEND), ring(-0.012, -0.03, DOOR_BEND), ring(0.008, -0.032, DOOR_BEND)]);
}

// One half of a door, round the middle of the whole door. `way` is -1 for the
// half on the left as seen from the side the door is turned to, 1 for the other.
// Both of its sides carry the relief.
export function addLeaf(model, { turn, lean }, way, colour) {
  model.at(0, 0, 0, turn, lean);
  model.use({ map: "metal", colour });
  model.block((way * WIDE) / 4 + way * 0.005, -DOOR_TALL / 2 - 0.05, 0, DOOR_HALF - 0.01, DOOR_TALL + 0.1, 0.14, { corner: 0.02, bevel: 0.02, largest: 0.6 });
  for (const facing of [1, -1]) {
    let ownTurn = turn;
    if (facing < 0) {
      ownTurn = turn + Math.PI;
    }
    const ownLean = lean * facing;
    const side = way * facing;
    let from = 0;
    let left = 0;
    if (side < 0) {
      from = Math.PI;
      left = -DOOR_HALF;
    }
    model.at(0, 0, 0, ownTurn, ownLean);
    const [cellX, cellY, cellWide, cellTall] = SHEET.vault;
    model.use({ map: "sheet", colour: "#efe6e6", glow: 0.05 });
    const half = DOOR_TALL / 2;
    model.quad([left, -half, 0.076], [left + DOOR_HALF, -half, 0.076], [left + DOOR_HALF, half, 0.076], [left, half, 0.076], { cell: [cellX + (cellWide / 2) * Number(side > 0), cellY, cellWide / 2, cellTall], largest: 0.6 });
    // The rings and the hub, turned about the way through the door.
    model.at(0, 0, 0, ownTurn, QUARTER + ownLean);
    model.use({ map: "metal", colour });
    model.lathe(0, 0.07, 0, [[1.17, 0], [1.16, 0.045], [1.08, 0.05], [1.06, 0.01]], { segments: 48, from, to: from + Math.PI });
    model.lathe(0, 0.07, 0, [[0.62, 0], [0.6, 0.03], [0.5, 0.035], [0.48, 0]], { segments: 36, from, to: from + Math.PI });
    model.lathe(0, 0.07, 0, [[0.36, 0], [0.35, 0.07], [0.29, 0.1], [0.12, 0.13], [0, 0.135]], { segments: 30, from, to: from + Math.PI });
    // A bar across the half, and a dark grip.
    model.at(0, 0, 0, ownTurn, ownLean);
    model.block(side * 0.78, -0.09, 0.09, 0.72, 0.18, 0.06, { corner: 0.02, bevel: 0.02 });
    model.use({ map: "plain", colour: "#121013" });
    model.block(side * 0.045, -1.2, 0.08, 0.03, 0.8, 0.02, { corner: 0.005, bevel: 0 });
    model.block(side * 0.045, 0.4, 0.08, 0.03, 0.8, 0.02, { corner: 0.005, bevel: 0 });
  }
  model.at(0, 0, 0);
}

// The dark case of a status strip, on a wall in its own frame.
export function addStripCase(model, across, up) {
  model.use({ map: "metal", colour: "#17141a" });
  model.block(across, up - STRIP.tall / 2 - 0.06, 0.02, STRIP.wide + 0.1, STRIP.tall + 0.12, 0.08, { corner: 0.03, bevel: 0.02 });
}

// The light in a strip. `state` is "shut", "moving" or "open"; `points` is -1
// for arrows down, as beside the third door, and 1 for arrows up.
export function addStripLight(model, state, across, up, points) {
  const front = 0.068;
  // Only what is added to the picture glows in a colour of its own.
  model.use({ map: "plain", mode: "add", colour: STRIP_COLOURS[state], glow: 1.5 });
  function block(x, y, wide, tall) {
    model.quad([across + x - wide / 2, up + y, front], [across + x + wide / 2, up + y, front], [across + x + wide / 2, up + y + tall, front], [across + x - wide / 2, up + y + tall, front]);
  }
  const foot = -STRIP.tall / 2;
  if (state === "shut") {
    block(0, foot + 0.12, 0.05, 0.62);
    block(0, foot + 0.86, 0.1, 0.16);
    return;
  }
  block(-0.055, foot + 0.08, 0.035, 0.62);
  block(0.055, foot + 0.08, 0.035, 0.62);
  block(0, foot + 0.02, STRIP.wide * 0.86, 0.05);
  if (state === "moving") {
    block(0, foot + 0.86, 0.11, 0.2);
    return;
  }
  for (let arrow = 0; arrow < 3; arrow += 1) {
    const middle = foot + 0.86 + arrow * 0.1;
    for (const side of [-1, 1]) {
      const tip = points * 0.035;
      face(model, [[across, up + middle + tip, front], [across + side * 0.07, up + middle - tip, front], [across + side * 0.07, up + middle - tip + 0.045, front], [across, up + middle + tip + 0.045, front]], [0, 0, 1]);
    }
  }
}

// A column of small black triangles, as beside every door of the raid.
export function addTriangles(model, across, from, count, points) {
  model.use({ map: "plain", colour: "#120c0e" });
  for (let index = 0; index < count; index += 1) {
    const up = from + index * 0.1;
    model.quad([across - 0.022, up, 0.006], [across + points * 0.03, up + 0.025, 0.006], [across + points * 0.03, up + 0.03, 0.006], [across - 0.022, up + 0.055, 0.006], { largest: 5 });
  }
}

// The deep black grip in the wall beside a door.
export function addGrip(model, across, up) {
  model.use({ map: "plain", colour: "#0d0a0c" });
  model.block(across, up - 0.55, 0.02, 0.13, 1.1, 0.07, { corner: 0.05, bevel: 0.01, steps: 2 });
  model.use({ map: "metal", colour: "#3b3134" });
  model.bar([across, up - 0.4, 0.07], [across, up + 0.4, 0.07], 0.045, 0.045);
}
