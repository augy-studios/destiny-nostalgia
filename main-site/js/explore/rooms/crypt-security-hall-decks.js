// Explore, Restricted: the floors of the hall and what is raised or sunken in
// them, after a video of the raid: the dark half's decks with their pale rims and
// slotted sides, the light half's platform on its girders, the pit, and all the
// flights of open slats.
import { COLUMNS, isInside, openingCorners, shareAtGround, SUNKEN_FLOOR, wellCorners } from "../../play/crypt-security-scene-plan.js";
import { addRamp, halves } from "../../play/crypt-security-scene-upstairs.js";
import { DECKS, EAST_SLOPE, FLIGHTS, PIT_EDGE, PLATFORM, PLATFORM_FRONT, PLATFORM_TOP } from "./crypt-security-hall-plan.js";
import { face } from "./crypt-security-stairs-doors.js";

const QUARTER = Math.PI / 2;

// The holes under the windows of one half whose floor is at a wanted height.
function holesOf(place, isWanted) {
  return COLUMNS[place].map((column, index) => { return { column, index }; }).filter(({ column }) => { return isWanted(column); }).map(({ index }) => { return wellCorners(place, index, 0); });
}

// The floors: the light half, its pit, its platform, the dark half and its decks.
// `wayDown` is WAY_DOWN of the game's plan: the opening for the stairs down.
export function addFloors(model, wayDown) {
  const outline = halves();
  const [first, second, ...others] = outline.east.slice(-4);
  const east = [...outline.east.slice(0, -4), first, ...openingCorners(1, wayDown.hallOpening), second, ...others];
  const west = [...outline.west, ...openingCorners(-1, wayDown.hallOpening).reverse()];
  model.use({ map: "floor", mode: "ground", colour: "#dcf0f5", metres: 8 });
  model.plate(east, 0, { holes: [PIT_EDGE, ...holesOf(2, (column) => { return column[2] === 0; })] });
  // Pink from the lamp by the door, as in the raid.
  model.use({ map: "floor", mode: "ground", colour: "#a8979b", metres: 8 });
  model.plate(PLATFORM, PLATFORM_TOP);
  model.quad([EAST_SLOPE.west, 0.004, EAST_SLOPE.foot], [EAST_SLOPE.east, 0.004, EAST_SLOPE.foot], [EAST_SLOPE.east, PLATFORM_TOP, EAST_SLOPE.top], [EAST_SLOPE.west - 0.35, PLATFORM_TOP, EAST_SLOPE.top]);
  model.use({ map: "floor", mode: "ground", colour: "#58808b", metres: 8 });
  model.plate(PIT_EDGE, SUNKEN_FLOOR, { holes: holesOf(2, (column) => { return column[2] < 0; }) });
  model.use({ map: "floor", mode: "ground", colour: "#7d6673", metres: 8 });
  model.plate(west, 0, { holes: COLUMNS[1].map((column, index) => { return wellCorners(1, index, shareAtGround(column[2])); }) });
  model.use({ map: "floor", mode: "ground", colour: "#8f7986", metres: 8 });
  for (const { edge, height } of DECKS) {
    model.plate(edge, height, { holes: holesOf(1, (column) => { return column[2] === height && isInside(edge, column[0], column[1]); }) });
  }
}

/* ---- The dark half ---- */

// A row of long upright slots in a brick pattern, in the modeller's own frame.
function addSlots(model, wide, from, to) {
  // On small phones there are fewer of them, a little larger.
  let [pitch, step, half] = [0.22, 0.2, 0.036];
  if (model.isCoarse()) {
    [pitch, step, half] = [0.38, 0.3, 0.06];
  }
  const rows = Math.max(3, Math.round((to - from) / step));
  const tall = (to - from) / rows;
  const count = Math.max(2, Math.round(wide / pitch));
  model.use({ map: "plain", colour: "#0f0c11" });
  for (let row = 0; row < rows; row += 1) {
    const shift = 0.25 + 0.5 * (row % 2);
    const low = from + row * tall + 0.03;
    for (let index = 0; index < count; index += 1) {
      const middle = -wide / 2 + ((index + shift) / count) * wide;
      model.quad([middle - half, low, 0.012], [middle + half, low, 0.012], [middle + half, low + tall - 0.045, 0.012], [middle - half, low + tall - 0.045, 0.012], { largest: 9 });
    }
  }
}

// The rim, the grille under it and the dark foot of one deck.
function addDeck(model, { edge, height }) {
  model.use({ map: "metal", colour: "#d8c9d4" });
  model.sweep(edge, [[0.37, height + 0.002], [0.34, height + 0.03], [0, height + 0.03], [-0.09, height + 0.015], [-0.15, height - 0.06], [-0.15, height - 0.17], [-0.08, height - 0.27], [0.1, height - 0.3]], { isClosed: true, largest: 1.2 });
  model.use({ map: "metal", colour: "#2b252d" });
  model.sweep(edge, [[0.24, 0.2], [0.1, 0.16], [0.1, 0.05], [0.32, 0]], { isClosed: true, largest: 2 });
  edge.forEach((place, index) => {
    const next = edge[(index + 1) % edge.length];
    const middleX = (place[0] + next[0]) / 2;
    const middleZ = (place[1] + next[1]) / 2;
    if (Math.abs(middleX) > 24.6 || middleZ < -21 || middleX > -2.2) {
      return;
    }
    const wide = Math.hypot(next[0] - place[0], next[1] - place[1]);
    const turn = Math.atan2(-(next[1] - place[1]), next[0] - place[0]) + Math.PI;
    // The grille stands back under the rim and leans in towards its foot.
    model.at(middleX - Math.sin(turn) * 0.2, 0.18, middleZ - Math.cos(turn) * 0.2, turn, 0.06);
    model.use({ map: "metal", colour: "#655963" });
    model.quad([-wide / 2, 0, 0], [wide / 2, 0, 0], [wide / 2, height - 0.42, 0], [-wide / 2, height - 0.42, 0], { largest: 1.1 });
    addSlots(model, wide, 0.05, height - 0.5);
    if (wide > 5) {
      // A thin line of light under the rims of the long sides.
      model.use({ map: "plain", colour: "#d9d2ff", glow: 1.5 });
      model.block(0, height - 0.51, 0.06, wide * 0.42, 0.035, 0.03, { corner: 0.01, bevel: 0 });
    }
    model.at(0, 0, 0);
  });
}

// Wide open slats with round ends between two dark cheeks, over a black hollow.
function addFlight(model, { x, z, turn, width, run, high, low, steps }, tone) {
  model.at(x, 0, z, turn);
  const drop = high - low;
  let ends = { corner: 0.12, bevel: 0.02, steps: 2 };
  if (model.isCoarse()) {
    ends = { corner: 0.1, bevel: 0 };
  }
  model.use({ map: "metal", colour: tone.slat });
  for (let index = 0; index < steps; index += 1) {
    const up = high - ((index + 0.5) / steps) * drop;
    const front = ((index + 0.5) / steps) * run;
    model.block(0, up - 0.07, front, width - 0.12, 0.075, (run / steps) * 0.86, ends);
  }
  model.use({ map: "plain", colour: tone.edge });
  for (let index = 0; index < steps; index += 1) {
    const up = high - ((index + 0.5) / steps) * drop + 0.009;
    const front = ((index + 0.5) / steps) * run + (run / steps) * 0.34;
    model.quad([-width / 2 + 0.2, up, front + 0.02], [width / 2 - 0.2, up, front + 0.02], [width / 2 - 0.2, up, front - 0.02], [-width / 2 + 0.2, up, front - 0.02], { largest: 9 });
  }
  model.use({ map: "plain", colour: "#0b090c" });
  model.quad([-width / 2 + 0.1, low + 0.012, run - 0.1], [width / 2 - 0.1, low + 0.012, run - 0.1], [width / 2 - 0.1, high - 0.34, 0.02], [-width / 2 + 0.1, high - 0.34, 0.02], { largest: 4 });
  for (const side of [-1, 1]) {
    const edge = side * (width / 2 - 0.04);
    model.use({ map: "metal", colour: tone.cheek });
    model.bar([edge, high - 0.2, 0.02], [edge, low + 0.02, run + 0.02], 0.09, 0.3);
    // The side under the slope is shut off with a dark plate.
    model.use({ map: "metal", colour: "#251f27" });
    face(model, [[edge, low, 0.02], [edge, low, run - 0.15], [edge, low + 0.06, run - 0.15], [edge, high - 0.34, 0.02]], [side, 0, 0]);
  }
  model.at(0, 0, 0);
}

// Three straight grooves for cables in the floor, from column 1 to the north.
function addGrooves(model) {
  model.use({ map: "plain", colour: "#120e13" });
  for (const x of [-10.75, -10.1, -9.45]) {
    model.quad([x - 0.035, 0.006, 5.3], [x + 0.035, 0.006, 5.3], [x + 0.035, 0.006, -3.2], [x - 0.035, 0.006, -3.2], { largest: 4 });
  }
}

export function addDarkDecks(model) {
  DECKS.forEach((deck) => { addDeck(model, deck); });
  for (const flight of FLIGHTS.filter((one) => { return one.x < 0; })) {
    addFlight(model, flight, { slat: "#93838f", edge: "#c1b2bd", cheek: "#5a4e5a" });
  }
  addGrooves(model);
}

/* ---- The light half ---- */

// The white lip and the wall round the pit, which slopes out at its foot, and
// the slatted ways down into it.
export function addPit(model) {
  model.use({ map: "metal", colour: "#dfe6e8" });
  model.sweep(PIT_EDGE, [[0.2, -0.24], [0.25, -0.17], [0.26, -0.09], [0.22, -0.025], [0.14, 0], [0, 0.004]], { isClosed: true, largest: 1.6 });
  model.use({ map: "metal", colour: "#8fb0b7" });
  model.sweep(PIT_EDGE, [[0.52, SUNKEN_FLOOR], [0.34, SUNKEN_FLOOR + 0.24], [0.14, -0.95], [0.08, -0.5], [0.2, -0.24]], { isClosed: true, largest: 1 });
  model.use({ map: "plain", colour: "#33474d" });
  model.sweep(PIT_EDGE, [[0.115, -0.72], [0.125, -0.72], [0.125, -0.7], [0.115, -0.7]], { isClosed: true, largest: 3 });
  addRamp(model, 4.7, 0, -12.1, QUARTER, 4.2, 2.9, -SUNKEN_FLOOR, "#9fb4ba");
  addRamp(model, 17.9, 0, -3.5, Math.PI, 5.4, 2.9, -SUNKEN_FLOOR, "#9fb4ba");
  addRamp(model, 6.3, 0, 5.8, QUARTER, 3.4, 2.6, -SUNKEN_FLOOR, "#9fb4ba");
}

// The platform in the north: a thin pale edge on an open band of girders, with a
// fat pipe behind them.
export function addPlatform(model) {
  const top = PLATFORM_TOP;
  model.use({ map: "metal", colour: "#e3ebec" });
  model.sweep(PLATFORM_FRONT, [[-0.5, top - 0.22], [0.12, top - 0.2], [0.2, top - 0.12], [0.2, top - 0.05], [0.14, top + 0.02], [0, top + 0.04], [-0.3, top + 0.04], [-0.34, top + 0.002]], { largest: 1 });
  model.use({ map: "metal", colour: "#26383c" });
  model.sweep(PLATFORM_FRONT, [[-0.95, 0], [-0.95, top - 0.2]], { largest: 1.4 });
  model.use({ map: "metal", colour: "#6f979c" });
  model.sweep(PLATFORM_FRONT, [[-0.12, 0.06], [0, 0.06], [0, 0.2], [-0.12, 0.2]], { largest: 2 });
  model.sweep(PLATFORM_FRONT, [[-0.1, top - 0.5], [0.06, top - 0.5], [0.06, top - 0.16], [-0.1, top - 0.16]], { largest: 2 });
  // Posts and slanting struts, every metre and a bit.
  let length = 0;
  let isRising = true;
  for (let index = 0; index < PLATFORM_FRONT.length - 1; index += 1) {
    const [fromX, fromZ] = PLATFORM_FRONT[index];
    const [toX, toZ] = PLATFORM_FRONT[index + 1];
    length = Math.hypot(toX - fromX, toZ - fromZ);
    const count = Math.max(1, Math.round(length / 1.35));
    for (let part = 0; part < count; part += 1) {
      const start = [fromX + ((toX - fromX) * part) / count, fromZ + ((toZ - fromZ) * part) / count];
      const end = [fromX + ((toX - fromX) * (part + 1)) / count, fromZ + ((toZ - fromZ) * (part + 1)) / count];
      model.bar([start[0], 0.1, start[1] - 0.1], [start[0], top - 0.3, start[1] - 0.1], 0.13, 0.13);
      if (isRising) {
        model.bar([start[0], 0.2, start[1] - 0.14], [end[0], top - 0.42, end[1] - 0.14], 0.07, 0.1);
      } else {
        model.bar([start[0], top - 0.42, start[1] - 0.14], [end[0], 0.2, end[1] - 0.14], 0.07, 0.1);
      }
      isRising = !isRising;
    }
  }
  model.use({ map: "metal", colour: "#9fc0c4" });
  model.tube(PLATFORM_FRONT.map(([x, z]) => { return [x, 0.66, z - 0.55]; }), 0.24, { sides: 10, isStraight: true });
  model.use({ map: "metal", colour: "#4e6b70" });
  for (const x of [0.2, 5, 9.6, 14.2]) {
    model.at(x, 0.66, -17.65, QUARTER, QUARTER);
    model.lathe(0, -0.1, 0, [[0.24, 0], [0.33, 0.01], [0.33, 0.19], [0.24, 0.2]], { segments: 14 });
  }
  model.at(0, 0, 0);
  addFlight(model, FLIGHTS[5], { slat: "#a7c0c4", edge: "#d7e6e8", cheek: "#6a868b" });
  // Under the sloping floor by the east wall.
  model.use({ map: "metal", colour: "#8fb0b7" });
  const [west, slopeTop, foot] = [EAST_SLOPE.west, EAST_SLOPE.top, EAST_SLOPE.foot];
  face(model, [[west - 0.35, 0, slopeTop], [west, 0, foot], [west, 0.004, foot], [west - 0.35, top, slopeTop]], [-1, 0, 0]);
  model.use({ map: "metal", colour: "#e3ebec" });
  model.bar([west - 0.35, top - 0.02, slopeTop], [west, 0.0, foot], 0.16, 0.12);
}
