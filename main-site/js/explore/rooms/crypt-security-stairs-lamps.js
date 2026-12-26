// Explore, Restricted: what lights the stairs to the basement, and what runs along
// their walls. No picture shows the stairs themselves, so everything here is taken
// from the tunnel at their foot, which many pictures show: lamp bars with two
// bulbs, white with a touch of pink, thin red cables in black clamps, and a copper
// pipe with white strips.
import { makeRandom } from "../../play/crypt-security-scene-paint.js";
import { ceilingAt, HEAD, HIGH_CEILING, slopeAt, STAIR_HALF, TUNNEL } from "./crypt-security-stairs-plan.js";

const QUARTER = Math.PI / 2;
// The lamp bars across the way: where each hangs, how it is turned and leans.
const BARS = [
  // Flat under the high ceiling behind the third door.
  { at: [0, HIGH_CEILING - 0.02, 15.95], turn: 0, lean: QUARTER },
  // On the edge where the ceiling dips, facing whoever comes in.
  { at: [0, 0.42, 14.36], turn: 0, lean: 0 },
  // Lower down, on the rib over the last steps.
  { at: [0, ceilingAt(12.95) + 0.05, 13.03], turn: 0, lean: 0 },
  // Under the tunnel's beam, facing north: the light at the end of the stairs. It has
  // the ceiling close above it, so its glow is small and the ceiling is lit instead.
  { at: [0, TUNNEL.ceiling - 0.175, 11.63], turn: Math.PI, lean: 0, glowSize: 0.32, glowWide: 2.6 },
];
// The strips low on both walls: where each piece begins, and how long it is.
const STRIP_STARTS = [12.98, 13.72, 14.46, 15.2, 15.94];
const STRIP_LONG = 0.6;
const STRIP_UP = 0.36;
// The cables on the west wall and the pipe on the east wall, over the steps.
const RUN = { from: 13.02, to: 16.3 };
const CABLES = { count: 7, up: 1.24, gap: 0.07 };
const PIPE_UP = 1.42;

// The light of all of it, for makeLighting(): lamps as { at, colour, reach }.
export function stairLamps() {
  const lamps = [
    { at: [0, HIGH_CEILING - 0.35, 15.95], colour: [1.12, 0.8, 0.75], reach: 2.9 },
    { at: [0, 0.3, 14.75], colour: [1.1, 0.79, 0.74], reach: 2.3 },
    { at: [0, ceilingAt(12.95) - 0.15, 13.35], colour: [1.1, 0.79, 0.74], reach: 2.3 },
    { at: [0, TUNNEL.ceiling - 0.4, 11.3], colour: [1.15, 0.78, 0.7], reach: 2.4 },
  ];
  for (const start of STRIP_STARTS) {
    const z = start + STRIP_LONG / 2;
    for (const side of [-1, 1]) {
      lamps.push({ at: [side * (STAIR_HALF - 0.28), slopeAt(z) + STRIP_UP, z], colour: [0.42, 0.22, 0.19], reach: 0.95 });
    }
  }
  return lamps;
}

// A lamp bar with two bulbs, a little wider than the one over the fourth door.
function addBar(model, { at, turn, lean, glowSize = 0.9, glowWide = 1.8 }) {
  model.at(at[0], at[1], at[2], turn, lean);
  model.use({ map: "metal", colour: "#1a1214" });
  model.block(0, -0.1, 0.01, 1.5, 0.2, 0.12, { corner: 0.05, bevel: 0.03 });
  model.use({ map: "plain", colour: "#ff9fae", glow: 1.1 });
  model.block(0, -0.022, 0.075, 0.5, 0.045, 0.05, { corner: 0.02 });
  model.use({ map: "plain", colour: "#fbf2ff", glow: 2.6 });
  for (const side of [-1, 1]) {
    model.block(side * 0.45, -0.045, 0.085, 0.36, 0.09, 0.07, { corner: 0.03 });
    model.halo(side * 0.45, 0, 0.18, glowSize, "#ffd0cf", 0.26, { wide: glowWide });
  }
  model.at(0, 0, 0);
}

// The light of the lamp under the tunnel's beam on the ceiling before it: strongest at
// the lamp, and gone before any edge.
function addCeilingLight(model) {
  const [, , lampZ] = BARS[3].at;
  const wide = 1.5;
  const deep = 1.7;
  model.use({ map: "plain", mode: "add", colour: "#ff9a86", glow: 0.3 });
  model.net(10, 16, (row, column) => {
    const across = (column / 16) * 2 - 1;
    const away = row / 10;
    const left = Math.max(0, 1 - Math.hypot(across, away));
    return { point: [across * wide, TUNNEL.ceiling - 0.008, lampZ - 0.02 - away * deep], normal: [0, -1, 0], uv: null, fade: left * left };
  }, false);
}

// The strips of light low on both walls, going down with the steps.
function addStrips(model) {
  for (const side of [-1, 1]) {
    const wall = side * (STAIR_HALF - 0.02);
    for (const start of STRIP_STARTS) {
      const from = start;
      const to = start + STRIP_LONG;
      model.use({ map: "metal", colour: "#1c1112" });
      model.bar([wall, slopeAt(from) + STRIP_UP, from - 0.04], [wall, slopeAt(to) + STRIP_UP, to + 0.04], 0.05, 0.11);
      model.use({ map: "plain", colour: "#ffd9cc", glow: 1.25 });
      model.bar([wall - side * 0.02, slopeAt(from) + STRIP_UP, from], [wall - side * 0.02, slopeAt(to) + STRIP_UP, to], 0.05, 0.04);
    }
  }
}

// A band of thin red cables on the west wall, between two dark boxes.
function addWallCables(model) {
  const random = makeRandom(29);
  const wall = -STAIR_HALF;
  for (let cable = 0; cable < CABLES.count; cable += 1) {
    const points = [];
    for (let step = 0; step <= 4; step += 1) {
      const z = RUN.from + ((RUN.to - RUN.from) * step) / 4;
      points.push([wall + 0.055 + random() * 0.025, slopeAt(z) + CABLES.up + cable * CABLES.gap + (random() - 0.5) * 0.02, z]);
    }
    let colour = "#ff2a24";
    if (cable % 3 === 1) {
      colour = "#c3141c";
    }
    model.use({ map: "plain", colour, glow: 0.03 });
    model.tube(points, 0.027, { sides: 6, pieces: 8 });
  }
  const middle = CABLES.up + ((CABLES.count - 1) * CABLES.gap) / 2;
  const tall = CABLES.count * CABLES.gap + 0.14;
  model.use({ map: "metal", colour: "#17100f" });
  for (const z of [13.85, 14.7, 15.55]) {
    model.block(wall + 0.06, slopeAt(z) + middle - tall / 2, z, 0.12, tall, 0.06, { corner: 0.015, bevel: 0.01 });
  }
  model.use({ map: "metal", colour: "#4a2a24" });
  for (const z of [RUN.from + 0.02, RUN.to]) {
    model.block(wall + 0.08, slopeAt(z) + middle - tall / 2 - 0.08, z, 0.17, tall + 0.16, 0.24, { corner: 0.04, bevel: 0.02 });
  }
}

// A copper pipe on the east wall, with collars and short white strips.
function addWallPipe(model) {
  const x = STAIR_HALF - 0.11;
  function placeAt(z) {
    return [x, slopeAt(z) + PIPE_UP, z];
  }
  model.use({ map: "metal", colour: "#d29a80", metres: 2 });
  model.tube([placeAt(RUN.from), placeAt(RUN.to)], 0.095, { sides: 14, isStraight: true });
  model.use({ map: "metal", colour: "#8a5444" });
  for (const z of [RUN.from + 0.02, 13.95, 15.05, RUN.to - 0.1]) {
    model.tube([placeAt(z), placeAt(z + 0.09)], 0.12, { sides: 14, isStraight: true });
  }
  model.use({ map: "plain", colour: "#fff1ea", glow: 0.5 });
  for (const from of [13.4, 15.35]) {
    const start = placeAt(from);
    const end = placeAt(from + 0.4);
    model.bar([start[0] - 0.088, start[1], start[2]], [end[0] - 0.088, end[1], end[2]], 0.03, 0.035);
  }
  // Where it comes out of the wall at both ends.
  model.use({ map: "metal", colour: "#4a2a24" });
  for (const z of [RUN.from + 0.02, RUN.to]) {
    model.block(STAIR_HALF - 0.09, slopeAt(z) + PIPE_UP - 0.2, z, 0.2, 0.4, 0.24, { corner: 0.04, bevel: 0.02 });
  }
}

// All of it.
export function addStairLamps(model) {
  for (const bar of BARS) {
    addBar(model, bar);
  }
  addCeilingLight(model);
  addStrips(model);
  addWallCables(model);
  addWallPipe(model);
  // A warm breath of light over the last steps, from the tunnel.
  model.halo(0, slopeAt(HEAD - 5.2) + 1.2, HEAD - 5.7, 2.6, "#ff8f78", 0.09, { wide: 1.3 });
}
