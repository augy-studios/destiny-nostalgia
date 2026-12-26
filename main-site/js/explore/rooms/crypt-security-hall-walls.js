// Explore, Restricted: the hall's outer walls, after a video of the raid. Along
// the north and west pale ribs, bent like hockey sticks, lean in over you, with
// lit panels and dark recesses between them. In the south west and the east the
// wall is smooth, with one thin teal stripe, and a big star in the dark half.
import { pick, roundRing } from "../../play/crypt-security-scene-kit.js";
import { DOME_BOTTOM, LEDGE_BOTTOM, outlinePoints } from "../../play/crypt-security-scene-plan.js";
import { SHEET } from "../../play/crypt-security-scene-paint.js";
import { CORNER_DOOR, DARK_NORTH_RIBS, HULL_DOORS, LIGHT_NORTH_RIBS, PLATFORM_TOP, UPPER_DECK, WALLS, WEST_FLOORS, WEST_RIBS } from "./crypt-security-hall-plan.js";
import { addDoorFrame, addGrip, addStripCase, addTriangles, addWallWithDoor, face } from "./crypt-security-stairs-doors.js";

const QUARTER = Math.PI / 2;
// The ribs run up behind the foot of the dome.
const WALL_TOP = 8.1;
const RIB_HALF = 0.62;
// The heavy beam under the dome, [out, up]: its underside goes back to the wall below
// the dome's foot. And the dark line along its front.
const BEAM = [[0.4, WALL_TOP - 1.62], [1.3, WALL_TOP - 1.55], [1.95, WALL_TOP - 1.25], [2.5, WALL_TOP - 1.12], [2.64, WALL_TOP - 0.82], [2.6, WALL_TOP - 0.4], [2.4, WALL_TOP - 0.14], [1.2, WALL_TOP + 0.7]];
const BEAM_LINE = [[2.672, WALL_TOP - 0.76], [2.664, WALL_TOP - 0.68]];
const TONES = {
  dark: { cap: "#2b252c", rib: "#b7abb5", edge: "#4a424b", panel: "#aa9caf", lip: "#8f8592", recess: "#1a141c", beam: "#24494c", line: "#40343f" },
  light: { cap: "#4f686c", rib: "#d3e2e4", edge: "#7d979c", panel: "#9cc3c5", lip: "#c3d6d8", recess: "#1d2b2f", beam: "#1fa0ae", line: "#476065" },
};

// How far a rib stands out of the wall over a floor, from its foot to the dome.
function ribLine(floor, isCoarse) {
  let foot = [[1.7, 0.02], [1.34, 0.05], [1, 0.2], [0.76, 0.5], [0.6, 1], [0.54, 1.6]];
  let steps = 6;
  if (isCoarse) {
    foot = [[1.7, 0.02], [1, 0.2], [0.68, 0.7], [0.54, 1.6]];
    steps = 4;
  }
  const line = foot.map(([out, up]) => { return [out, floor + up]; });
  const from = floor + 1.6;
  for (let step = 1; step <= steps; step += 1) {
    const share = step / steps;
    line.push([0.54 + 2 * Math.pow(share, 1.7), from + (WALL_TOP - from) * share]);
  }
  return line;
}

// The panel between two ribs lies a little behind them.
function panelLine(from) {
  const line = [];
  for (let step = 0; step <= 6; step += 1) {
    const share = step / 6;
    line.push([0.34 + 1.75 * Math.pow(share, 1.6), from + (WALL_TOP - from) * share]);
  }
  return line;
}

// One rib, in the modeller's own frame: z is out of the wall.
function addRib(model, x, floor, tone) {
  const line = ribLine(floor, model.isCoarse());
  const half = RIB_HALF - 0.07;
  model.use({ map: "metal", colour: tone.rib });
  model.sweep([[x - half, 0], [x + half, 0]], line, { largest: 0.7 });
  for (let index = 0; index < line.length - 1; index += 1) {
    const [low, lowUp] = line[index];
    const [high, highUp] = line[index + 1];
    for (const side of [-1, 1]) {
      const near = x + side * half;
      const far = x + side * RIB_HALF;
      // A cut edge, then the side back to the wall.
      const corners = [[near, lowUp, low], [far, lowUp, low - 0.09], [far, highUp, high - 0.09], [near, highUp, high]];
      const sideways = [[far, lowUp, low - 0.09], [far, lowUp, -0.1], [far, highUp, -0.1], [far, highUp, high - 0.09]];
      if (side < 0) {
        corners.reverse();
        sideways.reverse();
      }
      model.use({ map: "metal", colour: tone.rib });
      model.quad(...corners);
      model.use({ map: "metal", colour: tone.edge });
      model.quad(...sideways);
    }
  }
  // A seam across the shaft and two bolts under it.
  model.use({ map: "plain", colour: tone.line });
  model.quad([x - half, floor + 1.78, 0.565], [x + half, floor + 1.78, 0.565], [x + half, floor + 1.8, 0.567], [x - half, floor + 1.8, 0.567], { largest: 3 });
  for (const side of [-1, 1]) {
    model.block(x + side * 0.36, floor + 1.52, 0.55, 0.06, 0.06, 0.03, { corner: 0.02, bevel: 0 });
  }
}

// What stands in a dark recess: low cases, pipes along the back and two small lights.
function addRecessThings(model, wide, floor, top, tone, seed) {
  model.use({ map: "metal", colour: "#4a3f4b" });
  const middle = ((seed % 3) - 1) * wide * 0.12;
  let bevel = 0.04;
  if (model.isCoarse()) {
    bevel = 0;
  }
  model.block(middle, floor, 0.22, wide * 0.42, 0.7, 0.34, { corner: 0.05, bevel });
  model.block(middle + wide * 0.1, floor + 0.7, 0.2, wide * 0.16, 0.5, 0.26, { corner: 0.04, bevel });
  model.use({ map: "metal", colour: "#372e39" });
  for (const [up, radius] of [[top - 0.46, 0.09], [top - 0.74, 0.06]]) {
    model.tube([[-wide / 2, up, 0.16], [wide / 2, up, 0.16]], radius, { sides: 7, isStraight: true });
  }
  model.use({ map: "plain", colour: "#d6cdf2", glow: 0.9 });
  model.block(middle + wide * 0.1, floor + 0.98, 0.345, 0.16, 0.03, 0.02, { corner: 0.005, bevel: 0 });
  // The beam that slants along the rib beside it.
  model.use({ map: "metal", colour: tone.beam });
  for (const side of [-1, 1]) {
    model.bar([side * (wide / 2 - 0.66), floor + 0.1, 1.15], [side * (wide / 2 - 0.62), top + 0.06, 0.42], 0.13, 0.2);
  }
}

// One bay between two ribs: the lit panel above, a thick lip, and what is under it.
// The beam over it meets the next bay's in the middle of the rib they share; at the ends of
// a wall it goes on by `before` and `after`.
function addBay(model, x, z, turn, wide, floor, tone, { hasDoor = false, seed = 0, before = 0, after = 0 } = {}) {
  let lip = floor + (7.7 - floor) * 0.37;
  if (hasDoor) {
    lip = floor + 3.25;
  }
  const path = [[-wide / 2, 0], [wide / 2, 0]];
  model.at(x, 0, z, turn);
  model.use({ map: "metal", colour: tone.panel });
  const panel = panelLine(lip + 0.12);
  model.sweep(path, panel, { largest: 0.8 });
  // A heavy dark beam under the dome closes the tops of the panel and the ribs.
  const beam = [[-wide / 2 - before, 0], [wide / 2 + after, 0]];
  model.use({ map: "metal", colour: tone.cap });
  model.sweep(beam, BEAM, { largest: 1.2 });
  model.use({ map: "plain", colour: tone.line });
  model.sweep(beam, BEAM_LINE, { largest: 6 });
  model.use({ map: "metal", colour: tone.lip });
  model.sweep(path, [[0.04, lip - 0.2], [0.5, lip - 0.18], [0.6, lip - 0.08], [0.6, lip + 0.06], [0.5, lip + 0.13], [0.3, lip + 0.14]], { largest: 1.2 });
  // Joints in the panel: one down its middle and one across, with a small plate.
  model.use({ map: "plain", colour: tone.line });
  for (let index = 0; index < panel.length - 1; index += 1) {
    const [low, lowUp] = panel[index];
    const [high, highUp] = panel[index + 1];
    for (const across of [-wide * 0.17, wide * 0.24]) {
      model.quad([across, lowUp, low + 0.012], [across + 0.02, lowUp, low + 0.012], [across + 0.02, highUp, high + 0.012], [across, highUp, high + 0.012], { largest: 4 });
    }
    if (index === 2) {
      model.quad([-wide / 2, lowUp, low + 0.013], [wide / 2, lowUp, low + 0.013], [wide / 2, lowUp + 0.02, low + 0.018], [-wide / 2, lowUp + 0.02, low + 0.018], { largest: 6 });
    }
  }
  if (hasDoor) {
    return;
  }
  model.use({ map: "metal", colour: tone.recess });
  model.sweep(path, [[0.62, floor + 0.04], [0.06, floor + 0.1], [0.03, floor + 0.6], [0.03, lip - 0.2]], { largest: 1.4 });
  addRecessThings(model, wide, floor, lip - 0.2, tone, seed);
}

// A shut door of the dark half in a bay of the west wall, with two lamps over
// it, a red strip beside it and a mat with a pale edge before it.
function addHullDoor(model, { z, floor, isPaned }) {
  const place = [WALLS.west + 0.45, floor, z];
  const up = 1.44;
  model.at(...place, QUARTER);
  model.use({ map: "metal", colour: "#4a424b" });
  addWallWithDoor(model, [-3.4, 3.4, 0, 3.12], [0, up], 0.8);
  addDoorFrame(model, [0, up], 0.2, { frame: "#8b7f8d", inside: "#0e0b10", reach: 0.24, out: 0.12 });
  if (isPaned) {
    model.use({ map: "metal", colour: "#2a262d" });
    model.block(0, up - 1.38, -0.2, 2.72, 2.76, 0.14, { corner: 0.02, bevel: 0 });
    for (const [sideX, sideY] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      model.use({ map: "metal", colour: "#8f8e9b", glow: 0.06, metres: 6 });
      for (let step = 0; step < 6; step += 1) {
        const corners = [[step, 0.26], [step, 1.12], [step + 1, 1.12], [step + 1, 0.26]].map(([part, reach]) => {
          const angle = (part / 6) * QUARTER;
          return [sideX * (0.09 + Math.cos(angle) * reach), up + sideY * (0.09 + Math.sin(angle) * reach), -0.12];
        });
        if (sideX * sideY < 0) {
          corners.reverse();
        }
        model.quad(...corners, { largest: 1 });
      }
    }
    model.at(place[0], floor + up, z, QUARTER, QUARTER);
    model.use({ map: "metal", colour: "#4d4650" });
    model.lathe(0, -0.13, 0, [[1.3, 0], [1.29, 0.05], [1.21, 0.06], [1.2, 0]], { segments: 40 });
    model.lathe(0, -0.13, 0, [[0.3, 0], [0.29, 0.08], [0.2, 0.12], [0, 0.13]], { segments: 24 });
    model.at(...place, QUARTER);
  } else {
    model.use({ map: "metal", colour: "#4b424e" });
    model.block(0, up - 1.38, -0.2, 2.72, 2.76, 0.14, { corner: 0.02, bevel: 0 });
    model.use({ map: "sheet", colour: "#b9aebc", glow: 0.04 });
    model.quad([-1.34, up - 1.36, -0.125], [1.34, up - 1.36, -0.125], [1.34, up + 1.36, -0.125], [-1.34, up + 1.36, -0.125], { cell: SHEET.vault, largest: 0.7 });
  }
  addStripCase(model, 1.98, up);
  model.use({ map: "plain", mode: "add", colour: "#ff2416", glow: 1.5 });
  model.quad([1.94, up - 0.5, 0.07], [2.02, up - 0.5, 0.07], [2.02, up + 0.12, 0.07], [1.94, up + 0.12, 0.07]);
  model.quad([1.92, up + 0.26, 0.07], [2.04, up + 0.26, 0.07], [2.04, up + 0.44, 0.07], [1.92, up + 0.44, 0.07]);
  addGrip(model, -1.9, up);
  addTriangles(model, 2.4, 0.5, 14, 1);
  // Two lamps over the frame, on one dark bar.
  model.use({ map: "metal", colour: "#1b171d" });
  model.block(0, 2.88, 0.05, 1.9, 0.16, 0.12, { corner: 0.03, bevel: 0.02 });
  model.use({ map: "plain", colour: "#f1eaff", glow: 3 });
  for (const side of [-1, 1]) {
    model.block(side * 0.5, 2.92, 0.12, 0.62, 0.08, 0.05, { corner: 0.03 });
  }
  model.halo(0, 2.96, 0.4, 1.9, "#d8c8ff", 0.36, { wide: 2.6 });
  addDoorMat(model, 0.75, "#b8abba");
  model.at(0, 0, 0);
}

// The white mark on the floor before the west door: a star at the mat, whose stem
// runs to a long plate with the raid's ring and arrowheads at both its ends.
function addFloorMark(model) {
  model.at(WALLS.west + 0.45, 0, HULL_DOORS[0].z, QUARTER);
  model.use({ map: "plain", colour: "#a89fae" });
  addStar(model, (right, up) => { return { point: [right, 0.012, 2.1 - up], normal: [0, 1, 0] }; }, 0.4, 0.75, 0.09);
  const [near, far] = [3.05, 3.95];
  model.plate([[-1, near], [-1.35, (near + far) / 2], [-1, far], [1, far], [1.35, (near + far) / 2], [1, near]], 0.012);
  for (const side of [-1, 1]) {
    for (const start of [1.2, 1.55]) {
      for (const half of [-1, 1]) {
        const middle = (near + far) / 2;
        const edge = middle + half * 0.45;
        face(model, [[side * start, 0.012, edge], [side * (start + 0.26), 0.012, edge], [side * (start + 0.61), 0.012, middle + half * 0.02], [side * (start + 0.35), 0.012, middle + half * 0.02]], [0, 1, 0]);
      }
    }
  }
  model.use({ map: "plain", colour: "#3a333d" });
  model.lathe(0.12, 0.019, (near + far) / 2, [[0.26, 0], [0.18, 0]], { segments: 28, from: 0.5, to: 5.6 });
  model.lathe(-0.25, 0.021, (near + far) / 2 + 0.05, [[0.19, 0], [0.12, 0]], { segments: 22, from: 1.2, to: 6.4 });
  model.at(0, 0, 0);
}

// A perforated mat with a pale raised edge before a door, in the door's own frame.
export function addDoorMat(model, middle, edge) {
  model.use({ map: "metal", colour: edge });
  model.block(0, 0, middle, 3.1, 0.035, 1.5, { corner: 0.24, bevel: 0.012, steps: 3 });
  model.use({ map: "metal", colour: "#2b262c" });
  model.block(0, 0.035, middle, 2.7, 0.014, 1.16, { corner: 0.12, bevel: 0.005, steps: 2 });
  model.use({ map: "sheet", colour: "#6a6270" });
  for (const side of [-1, 1]) {
    model.quad([side * 0.68 - 0.62, 0.056, middle + 0.52], [side * 0.68 + 0.62, 0.056, middle + 0.52], [side * 0.68 + 0.62, 0.056, middle - 0.52], [side * 0.68 - 0.62, 0.056, middle - 0.52], { cell: SHEET.grate });
  }
}

// The smooth skin of the wall in the east and the south west, out and up.
function skinAt(share) {
  return [0.15 - Math.sin(share * Math.PI) * 0.75 + share * share * 0.9, share * LEDGE_BOTTOM];
}

// The two smooth stretches of the wall, walked with the hall on the right.
function smoothPaths() {
  const all = outlinePoints(0, 14).filter(([, z]) => { return z > 4.7; });
  const east = all.filter(([x]) => { return x > 0; });
  const west = all.filter(([x]) => { return x < 0; });
  return { east: [[25.3, -19.05], ...east, [0, 22.35]], west: [[0, 22.35], ...west, [-25.3, WEST_RIBS[0]]] };
}

// The end of the heavy ledge, where it meets the ribs or the corner's door.
function addLedgeEnd(model, x, z, turn, ledge, colour) {
  model.at(x, 0, z, turn);
  model.use({ map: "metal", colour });
  for (let index = 1; index < ledge.length - 1; index += 1) {
    const corners = [ledge[0], ledge[index], ledge[index + 1]].map(([out, up]) => { return [0, up, out]; });
    model.quad(corners[0], corners[1], corners[2], corners[0], { largest: 3 });
  }
  model.at(0, 0, 0);
}

function addSmoothWalls(model) {
  const skin = Array.from({ length: 9 }, (unused, index) => { return skinAt(index / 8); });
  const ledge = [[0.2, LEDGE_BOTTOM - 0.1], [1.3, LEDGE_BOTTOM - 0.05], [2.1, 5.35], [2.5, 5.6], [2.62, 5.95], [2.5, 6.35], [2.05, DOME_BOTTOM], [0.6, DOME_BOTTOM + 0.1]];
  const paths = smoothPaths();
  for (const [path, tone, line, dark] of [[paths.east, "#cfc9c9", "#2b8d90", "#57686a"], [paths.west, "#b9a9c0", "#2f6f72", "#4a4048"]]) {
    model.use({ map: "metal", colour: tone });
    model.sweep(path, skin, { largest: 1.1 });
    model.use({ map: "plain", colour: line });
    model.sweep(path, [[-0.42, 2.3], [-0.3, 2.32], [-0.3, 2.42], [-0.42, 2.44]], { largest: 3 });
    model.use({ map: "metal", colour: "#4a4a4d" });
    model.sweep(path, [[0.3, 0], [0.34, 0.24], [0.1, 0.3], [-0.2, 0.32]], { largest: 3 });
    model.use({ map: "metal", colour: dark });
    model.sweep(path, ledge, { largest: 1.6 });
  }
  addLedgeEnd(model, 25.3, -19.05, -QUARTER, ledge, "#57686a");
  addLedgeEnd(model, -25.3, WEST_RIBS[0], QUARTER, ledge, "#4a4048");
}

// The joints of the smooth walls, and the lamps that throw soft pools on them.
function addJoints(model) {
  const places = outlinePoints(-0.3, 12);
  places.forEach((place, index) => {
    const next = places[(index + 1) % places.length];
    const middleX = (place[0] + next[0]) / 2;
    const middleZ = (place[1] + next[1]) / 2;
    if (middleZ < -18 || (middleX < 0 && middleZ < 3) || Math.hypot(next[0] - place[0], next[1] - place[1]) < 1) {
      return;
    }
    const angle = Math.atan2(-(place[0] + next[0]), -(place[1] + next[1]));
    model.at(middleX, 0, middleZ, Math.atan2(-(next[1] - place[1]), next[0] - place[0]) + Math.PI);
    model.use({ map: "plain", colour: "#26262a" });
    model.quad([-0.015, 0.4, 0.33], [0.015, 0.4, 0.33], [0.015, 2.2, 0.05], [-0.015, 2.2, 0.05]);
    if (index % 2 === 0) {
      const isDark = middleX < 0;
      const colour = pick(isDark, "#c3adff", "#ffc9b4");
      model.at(middleX * 0.955, LEDGE_BOTTOM - 0.13, middleZ * 0.955, angle);
      model.use({ map: "plain", colour, glow: pick(isDark, 2.4, 3.2) });
      model.block(0, 0, 0, 1.2, 0.06, 0.14, { corner: 0.05 });
      model.use({ map: "plain", colour: "#2a2a2e" });
      model.block(0, 0.05, 0, 1.4, 0.12, 0.26, { corner: 0.06 });
      model.at(0, 0, 0);
      model.halo(middleX * 0.95, LEDGE_BOTTOM - 0.2, middleZ * 0.95, 2.4, colour, pick(isDark, 0.2, 0.3), { wide: 1.8 });
    }
    model.at(0, 0, 0);
  });
}

// A star with four thin points: how far its edge lies from the middle at an angle.
export function starReach(angle) {
  const across = Math.pow(Math.max(0.0001, Math.abs(Math.cos(angle))), 0.52);
  const along = Math.pow(Math.max(0.0001, Math.abs(Math.sin(angle))), 0.52);
  return Math.pow(across + along, -1 / 0.52);
}

// The raid's four-pointed star with its stem, painted on anything: `spotAt` turns
// [across, up] into a corner { point, normal }.
export function addStar(model, spotAt, half, stem, thick) {
  model.net(4, 48, (row, column) => {
    const angle = (column / 48) * Math.PI * 2;
    const reach = starReach(angle) * half * (row / 4);
    return { ...spotAt(Math.cos(angle) * reach, Math.sin(angle) * reach), uv: [column / 48, row / 4] };
  }, true);
  if (stem > 0) {
    const pieces = Math.max(3, Math.ceil(stem / 0.6));
    // It is wide where it leaves the star and soon thin.
    model.net(pieces, 1, (row, column) => {
      const down = (row / pieces) * stem;
      const wide = thick + half * 0.22 * Math.exp(-down / (half * 0.2));
      return { ...spotAt((0.5 - column) * wide, -half * 0.62 - down), uv: [column, row / pieces] };
    }, true);
  }
}

// How far out the smooth skin stands at a height, along the same straight pieces as
// its moulding.
function skinOutAt(up) {
  const share = Math.min(7.999, Math.max(0, (up / LEDGE_BOTTOM) * 8));
  const index = Math.floor(share);
  const [low] = skinAt(index / 8);
  const [high] = skinAt((index + 1) / 8);
  return low + (high - low) * (share - index);
}

// The big dark teal star on the wall behind column 2, laid along the wall's own path.
function addWallStar(model) {
  const path = smoothPaths().west;
  const pieces = path.slice(1).map((place, index) => {
    const from = path[index];
    const long = Math.hypot(place[0] - from[0], place[1] - from[1]);
    return { from, way: [(place[0] - from[0]) / long, (place[1] - from[1]) / long], long };
  });
  // The piece it is on, and how far along the whole path its middle lies.
  let before = 0;
  let middle = 0;
  for (const { from, way, long } of pieces) {
    const along = (-24.4 - from[0]) * way[0] + (8.4 - from[1]) * way[1];
    if (along >= 0 && along <= long) {
      middle = before + along;
    }
    before += long;
  }
  const height = 3.2;
  model.at(0, 0, 0);
  model.use({ map: "plain", colour: "#1f454b" });
  addStar(model, (across, up) => {
    let rest = middle + across;
    let index = 0;
    while (index < pieces.length - 1 && rest > pieces[index].long) {
      rest -= pieces[index].long;
      index += 1;
    }
    const { from, way } = pieces[index];
    const out = skinOutAt(height + up) + 0.035;
    return { point: [from[0] + way[0] * rest - way[1] * out, height + up, from[1] + way[1] * rest + way[0] * out], normal: [-way[1], 0, way[0]] };
  }, 1.75, 0, 0.1);
}

// The wall across the north east corner, with the way through to the airlock.
function addCornerWall(model) {
  const { x, z, turn, wide } = CORNER_DOOR;
  const up = 1.44;
  model.at(x, PLATFORM_TOP, z, turn);
  model.use({ map: "metal", colour: "#b7a5a9" });
  addWallWithDoor(model, [-wide / 2, wide / 2, 0, 3.4], [0, up], 0.7);
  addDoorFrame(model, [0, up], 0.24, { frame: "#d2c4c7", inside: "#101214", reach: 0.3, out: 0.15 });
  model.sweep([[-wide / 2, 0], [wide / 2, 0]], [[0, 3.4], [0.12, 3.6], [0.5, 4.6], [1.2, 5.8], [2.1, 6.6]], { largest: 1 });
  model.use({ map: "metal", colour: "#8ba4a8" });
  model.sweep([[-wide / 2, 0], [wide / 2, 0]], [[0, 3.32], [0.1, 3.34], [0.1, 3.44], [0, 3.46]], { largest: 3 });
  model.use({ map: "plain", colour: "#1b1f22" });
  model.block(0, 3, 0.02, 3, 0.14, 0.06, { corner: 0.02 });
  model.use({ map: "plain", colour: "#f4f6ff", glow: 3.4 });
  for (const side of [-1, 1]) {
    model.block(side * 0.42, 3.03, 0.06, 0.6, 0.08, 0.05, { corner: 0.02 });
  }
  model.halo(0, 3.1, 0.4, 1.6, "#dfe6ff", 0.34, { wide: 2.6 });
  addStripCase(model, -1.94, up);
  addGrip(model, 1.94, up);
  addTriangles(model, -2.2, 0.5, 14, -1);
  addDoorMat(model, 0.95, "#f0f4f4");
  model.at(0, 0, 0);
}

// The small dark windows high in the light half's panels.
function addSmallWindows(model, x, wide) {
  model.at(x, 0, WALLS.north, 0);
  for (const across of [-wide * 0.3, wide * 0.06]) {
    model.use({ map: "metal", colour: "#5d7a7f" });
    if (!model.isCoarse()) {
      model.loft([roundRing(across, 5.62, 0.86, 0.74, 0.86, 0.1, 3), roundRing(across, 5.62, 1.02, 0.72, 0.84, 0.1, 3), roundRing(across, 5.62, 1.02, 0.56, 0.68, 0.08, 3), roundRing(across, 5.62, 0.9, 0.56, 0.68, 0.08, 3)]);
    }
    model.use({ map: "plain", colour: "#0b1214" });
    model.quad([across - 0.28, 5.28, 0.92], [across + 0.28, 5.28, 0.92], [across + 0.28, 5.96, 0.92], [across - 0.28, 5.96, 0.92]);
  }
  model.at(0, 0, 0);
}

// The round corner in the north west: a plain dark hull between the last two ribs.
function addNorthWestCorner(model) {
  const path = [];
  for (let step = 0; step <= 6; step += 1) {
    const angle = Math.PI + (step / 6) * QUARTER;
    path.push([-22 + Math.cos(angle) * 3.3, -19.05 + Math.sin(angle) * 3.3]);
  }
  const { dark } = TONES;
  model.at(0, 0, 0);
  model.use({ map: "metal", colour: dark.panel });
  model.sweep(path, panelLine(UPPER_DECK + 1.9), { largest: 1 });
  model.use({ map: "metal", colour: dark.lip });
  model.sweep(path, [[0.04, UPPER_DECK + 1.6], [0.5, UPPER_DECK + 1.62], [0.6, UPPER_DECK + 1.75], [0.5, UPPER_DECK + 1.92], [0.3, UPPER_DECK + 1.93]], { largest: 1 });
  model.use({ map: "metal", colour: dark.recess });
  model.sweep(path, [[0.5, UPPER_DECK], [0.05, UPPER_DECK + 0.1], [0.05, UPPER_DECK + 1.6]], { largest: 1 });
  // The beams of both walls meet in one bend, a little lower at the back, where the dome's
  // foot comes further in than along the walls.
  model.use({ map: "metal", colour: dark.cap });
  model.sweep(path, [[0.4, WALL_TOP - 1.64], [2.15, WALL_TOP - 1.5], ...BEAM.slice(3)], { largest: 1.2 });
  model.use({ map: "plain", colour: dark.line });
  model.sweep(path, BEAM_LINE, { largest: 6 });
  // A slanted piece of hull over the bend, so that the dome doesn't sag into the corner.
  model.use({ map: "metal", colour: dark.edge });
  model.sweep([[-22.9, -15.2], [-18.15, -19.95]], [[-4.2, WALL_TOP - 0.92], [-2.9, WALL_TOP - 0.8], [0, WALL_TOP - 0.5], [0.3, WALL_TOP - 0.1], [0.45, WALL_TOP + 0.5], [0.5, WALL_TOP + 2.2]], { largest: 1.2 });
}

// Everything round the outside of the hall, under the dome.
export function addHallWalls(model) {
  addSmoothWalls(model);
  addJoints(model);
  addWallStar(model);
  for (let index = 0; index < WEST_FLOORS.length; index += 1) {
    const from = WEST_RIBS[index];
    const to = WEST_RIBS[index + 1];
    const floor = WEST_FLOORS[index];
    const hasDoor = HULL_DOORS.some(({ z }) => { return z < from && z > to; });
    addBay(model, WALLS.west, (from + to) / 2, QUARTER, from - to, floor, TONES.dark, { hasDoor, seed: index, before: Number(index === 0) * RIB_HALF });
  }
  WEST_RIBS.forEach((z, index) => {
    model.at(WALLS.west, 0, z, QUARTER);
    // A rib between two floors stands on the lower one.
    addRib(model, 0, WEST_FLOORS[Math.max(0, index - 1)], TONES.dark);
  });
  for (const door of HULL_DOORS) {
    addHullDoor(model, door);
  }
  addFloorMark(model);
  addNorthWestCorner(model);
  // The last two numbers: how far the beams go on past the first and the last rib.
  for (const [ribs, floor, tone, first, last] of [[DARK_NORTH_RIBS, UPPER_DECK, TONES.dark, 0, 0.3], [LIGHT_NORTH_RIBS, PLATFORM_TOP, TONES.light, 0.3, RIB_HALF]]) {
    ribs.forEach((x, index) => {
      model.at(0, 0, WALLS.north, 0);
      addRib(model, x, floor, tone);
      const next = ribs[index + 1];
      if (next !== undefined) {
        addBay(model, (x + next) / 2, WALLS.north, 0, next - x, floor, tone, { seed: index + 1, before: Number(index === 0) * first, after: Number(index === ribs.length - 2) * last });
        if (tone === TONES.light) {
          addSmallWindows(model, (x + next) / 2, next - x);
        }
      }
    });
  }
  addCornerWall(model);
  model.at(0, 0, 0);
}
