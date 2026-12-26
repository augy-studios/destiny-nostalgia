// Explore: the dark room the encounter in Clarity Control starts in: lacquered
// orange floor, a black lane down the middle, and one great window with round
// corners that looks out over the control room to the exo.
import { arc } from "./atraks-builder.js";
import { PAINTS, paintOf } from "./atraks-paints.js";
import { CONTROL, ENTRY, PASSAGE } from "./atraks-plan.js";
import { INK, cabinet, doorPanel, floorMark, placed, softShadow, stripLamp, wallMark } from "./atraks-things.js";

const LACQUER = paintOf("#a8480c", { gloss: 0.86 });
const LACQUER_DARK = paintOf("#5e2608", { gloss: 0.7 });
const LANE = paintOf("#15161a", { gloss: 0.7 });
const FRAME = paintOf("#4a5254", { gloss: 0.5 });
const DIM_LAMP = paintOf("#ffb070", { glow: 1.4 });
const CORNER = 1.5;

// The frame round the great window: an arch with round corners over a low sill.
function buildWindow(set) {
  const { solid } = set;
  const { half, head, west, east, north } = ENTRY;
  const steps = solid.pieces(8, 4);
  const quarter = Math.PI / 2;
  const left = [...arc(-half + CORNER, CORNER, CORNER, -quarter, -2 * quarter, steps), ...arc(-half + CORNER, head - CORNER, CORNER, 2 * quarter, quarter, steps)];
  const right = left.map(([x, y]) => { return [-x, y]; }).reverse();
  const line = [[west - 0.2, 0], ...left, ...right, [east + 0.2, 0], [east + 0.2, CONTROL.ceiling], [west - 0.2, CONTROL.ceiling]];
  solid.prism(line, north - 0.3, north + 0.1, FRAME, { sides: PAINTS.greyPlain });
  // A thinner lip inside it, on the dark side.
  const inner = [...left, ...right];
  solid.pipe(inner.map(([x, y]) => { return [x * 0.998, y, north + 0.16]; }), 0.1, 8, LACQUER);
  solid.block([-half + CORNER * 0.6, 0, north - 0.36], [half - CORNER * 0.6, 0.2, north + 0.6], LACQUER, { edge: 0.09, skip: "y" });
}

// The whole room: floor, walls, ceiling, window and the way on to the cave.
export function buildEntry(set) {
  const { solid } = set;
  const { west, east, north, south, ceiling } = ENTRY;
  const gate = PASSAGE.east;
  solid.floor([[west, north], [east, north], [east, south], [west, south]], 0, LACQUER);
  // The black lane, a little higher, with lines along its edges.
  solid.block([-1.5, 0, north + 0.6], [1.5, 0.02, south], LANE, { skip: "yZ" });
  for (const x of [-1.62, 1.54]) {
    solid.block([x, 0, north + 0.6], [x + 0.08, 0.014, south], PAINTS.black, { skip: "yZ" });
  }
  for (const side of [1, -1]) {
    placed(set, { isMirrored: side < 0 }, () => {
      // Low orange wall, dark panels over it, and a dark hollow with a small lamp.
      const wall = [[0, 0, LACQUER_DARK], [0, 0.9, LACQUER], [0.12, 1, PAINTS.black], [0.12, 1.12, PAINTS.dark], [0.2, 2.6, PAINTS.dark], [-0.3, 3.4, PAINTS.darkPlain], [-0.9, ceiling, null]];
      solid.sweep(wall, [[east, south], [east, north + 0.1]]);
      for (const z of [33.8, 36, 38.2]) {
        solid.block([east - 0.34, 0, z - 0.16], [east + 0.2, ceiling, z + 0.16], PAINTS.dark, { edge: 0.07, skip: "yYX" });
        solid.block([east - 0.36, 1.5, z - 0.05], [east - 0.33, 1.9, z + 0.05], DIM_LAMP, { skip: "X" });
      }
      cabinet(set, { x: 8.3, z: 35, turn: -Math.PI / 2, wide: 1.4 });
      solid.block([6.3, 0, 37.6], [8.4, 1.05, 38.7], LACQUER_DARK, { edge: 0.06, skip: "y" });
      solid.block([6.2, 1.05, 37.5], [8.5, 1.12, 38.8], PAINTS.dark, { edge: 0.03 });
      softShadow(set, 6.2, 37.5, 8.5, 38.8, 0, 0.8);
      // The wall in the south beside the way on.
      solid.plate([[east + 0.2, 0, south - 0.1], [gate, 0, south - 0.1], [gate, 1, south - 0.1], [east + 0.2, 1, south - 0.1]], LACQUER_DARK);
      solid.plate([[east + 0.2, 1, south - 0.1], [gate, 1, south - 0.1], [gate, ceiling, south - 0.1], [east + 0.2, ceiling, south - 0.1]], PAINTS.dark);
      solid.plate([[gate, 0.02, south - 0.1], [gate, 0.02, south + 0.04], [gate, PASSAGE.ceiling, south + 0.04], [gate, PASSAGE.ceiling, south - 0.1]], PAINTS.greyPlain);
      solid.block([gate, 0, south - 0.3], [gate + 0.24, PASSAGE.ceiling + 0.24, south - 0.1], PAINTS.greyPlain, { edge: 0.05, skip: "yZ" });
    });
  }
  solid.plate([[gate, PASSAGE.ceiling, south - 0.1], [-gate, PASSAGE.ceiling, south - 0.1], [-gate, ceiling, south - 0.1], [gate, ceiling, south - 0.1]], PAINTS.dark);
  solid.block([-gate, PASSAGE.ceiling, south - 0.3], [gate, PASSAGE.ceiling + 0.24, south - 0.1], PAINTS.greyPlain, { edge: 0.05, skip: "Z" });
  // The low dark ceiling with two beams across and one flush pale panel by the window.
  solid.floor([[west - 0.2, north], [east + 0.2, north], [east + 0.2, south], [west - 0.2, south]], ceiling, PAINTS.dark, { isCeiling: true });
  for (const z of [34.2, 36.6]) {
    solid.block([west, ceiling - 0.4, z - 0.3], [east, ceiling, z + 0.3], PAINTS.darkPlain, { edge: 0.08, skip: "YxX" });
  }
  stripLamp(set, [-6, ceiling - 0.05, 38.2], [-3.4, ceiling - 0.05, 38.2], 0.14, DIM_LAMP, PAINTS.dark);
  stripLamp(set, [3.4, ceiling - 0.05, 38.2], [6, ceiling - 0.05, 38.2], 0.14, DIM_LAMP, PAINTS.dark);
  doorPanel(set, { x: gate + 0.7, y: 1.5, z: south - 0.11, turn: Math.PI });
  wallMark(set, "logo", [-5.4, 2.6, south - 0.13], 2.2, 1.6, INK.grey, Math.PI);
  floorMark(set, "stripes", 0, 38.2, 2.6, 0.8, 0.02, INK.yellow);
  buildWindow(set);
}
