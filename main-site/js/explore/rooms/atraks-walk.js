// Explore: the way from a red side room of the Morning Star to the pods. A white
// gate with round corners opens to it; its outer wall is white with dark vents,
// and to the hall it is open. Built as the eastern one lies.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { LEDGE_SOUTH, UPPER, WALK, WING } from "./atraks-plan.js";
import { smoothLine } from "./atraks-builder.js";
import { INK, cabinet, capsuleCrate, stripLamp, wallMark } from "./atraks-things.js";

const PALE_LAMP = paintOf("#f4ecff", { glow: 2.4 });
export const WALK_RED = paintOf("#7d2216", { gloss: 0.44, kind: "plates" });
const TOP = UPPER + WING.ceiling;

// The gate: the south wall of the room with a tall opening down to the floor.
function buildGate(set) {
  const { solid } = set;
  const { inner, outer, south } = WING;
  const steps = solid.pieces(4, 2);
  const line = [[inner + 0.9, UPPER], [inner + 0.7, UPPER + 1], [inner + 0.7, UPPER + 4.4], ...smoothLine([[inner + 0.9, UPPER + 5.2], [inner + 1.5, UPPER + 5.7], [inner + 2.4, UPPER + 5.8]], steps), [inner + 4.6, UPPER + 5.8], ...smoothLine([[inner + 5.4, UPPER + 5.6], [inner + 6, UPPER + 5], [inner + 6.3, UPPER + 4]], steps), [inner + 6.7, UPPER + 1.5], [inner + 6.5, UPPER + 0.7], [inner + 6.1, UPPER]];
  const outline = [[inner, UPPER], ...line, [outer + 0.4, UPPER], [outer + 0.5, UPPER + 2], [outer - 3.5, TOP], [inner, TOP]];
  solid.prism(outline, south - 0.25, south + 0.35, PAINTS.white, { sides: PAINTS.whitePlain });
  for (const z of [south - 0.25, south + 0.35]) {
    solid.pipe(line.map(([x, y]) => { return [x, y, z]; }), 0.14, 8, PAINTS.whitePlain);
  }
  wallMark(set, "skullMural", [inner + 8.9, UPPER + 3.4, south - 0.262], 2.7, 3.4, INK.red, Math.PI);
  solid.block([inner + 7.4, UPPER, south - 0.36], [outer + 0.3, UPPER + 0.4, south - 0.25], PAINTS.greyPlain, { edge: 0.05, skip: "yZ" });
}

// One vent: a dark field with rows of slots, let into the white wall.
function buildVent(set, z) {
  const { solid } = set;
  const face = WALK.outer;
  solid.block([face - 0.1, UPPER + 1.9, z - 1.1], [face + 0.2, UPPER + 5.1, z + 1.1], PAINTS.darkPlain, { edge: 0.05, skip: "X" });
  const rows = solid.pieces(12, 7);
  for (let row = 0; row < rows; row += 1) {
    const height = UPPER + 2.1 + (row / rows) * 2.86;
    solid.block([face - 0.15, height, z - 0.96], [face - 0.08, height + 0.1, z + 0.96], PAINTS.greyPlain, { skip: "X" });
  }
}

function buildOuterWall(set) {
  const { solid } = set;
  const { outer, ceiling } = WALK;
  const north = WING.south;
  const south = LEDGE_SOUTH;
  const line = [[0.25, 0], [0, 0.7], [0, 5.4], [-0.7, ceiling]];
  for (let row = 0; row < line.length - 1; row += 1) {
    const [low, from] = line[row];
    const [high, to] = line[row + 1];
    solid.plate([[outer + low, UPPER + from, north], [outer + low, UPPER + from, south], [outer + high, UPPER + to, south], [outer + high, UPPER + to, north]], PAINTS.white);
  }
  for (const z of [16.6, 21.4, 26.2, 31]) {
    solid.bar([outer - 0.02, UPPER + 0.7, z], [outer - 0.02, UPPER + 5.4, z], 0.07, PAINTS.greyPlain);
    solid.bar([outer - 0.02, UPPER + 5.4, z], [outer - 0.7, UPPER + ceiling, z], 0.07, PAINTS.greyPlain);
    solid.block([outer - 0.06, UPPER + 0.9, z - 0.9], [outer, UPPER + 1.1, z - 0.5], PAINTS.black, { skip: "X" });
  }
  for (const z of [19, 28.6]) {
    buildVent(set, z);
  }
  wallMark(set, "logo", [outer - 0.012, UPPER + 3.4, 23.8], 2, 1.5, INK.grey, -Math.PI / 2);
  wallMark(set, "letters", [outer - 0.012, UPPER + 2.4, 33.6], 2.4, 0.3, INK.grey, -Math.PI / 2);
  // Pipes in the corner under the ceiling.
  for (const [aside, low, thick, paint] of [[0.95, 0.3, 0.12, PAINTS.oldSteel], [1.25, 0.22, 0.07, PAINTS.darkPlain]]) {
    solid.pipe([[outer - aside, UPPER + ceiling - low, north + 0.4], [outer - aside, UPPER + ceiling - low, south]], thick, 8, paint);
  }
}

// The south end, beside the pods: dark, with a closed door.
function buildEnd(set) {
  const { solid } = set;
  const { inner, outer, ceiling } = WALK;
  const z = LEDGE_SOUTH;
  solid.plate([[outer + 0.3, UPPER, z], [inner, UPPER, z], [inner, UPPER + ceiling, z], [outer + 0.3, UPPER + ceiling, z]], PAINTS.dark);
  const middle = (inner + outer) / 2;
  solid.block([middle - 1.9, UPPER, z - 0.3], [middle + 1.9, UPPER + 3.4, z], PAINTS.whitePlain, { edge: 0.2, skip: "yZ" });
  solid.block([middle - 1.4, UPPER, z - 0.36], [middle + 1.4, UPPER + 2.9, z - 0.2], PAINTS.machine, { edge: 0.12, skip: "yZ" });
  stripLamp(set, [middle - 1.2, UPPER + 3.8, z - 0.2], [middle + 1.2, UPPER + 3.8, z - 0.2], 0.16, PALE_LAMP, PAINTS.darkPlain);
}

export function buildWalk(set) {
  const { solid } = set;
  const { inner, outer, ceiling } = WALK;
  const north = WING.south;
  const south = LEDGE_SOUTH;
  solid.floor([[inner + 0.5, north], [outer + 0.25, north], [outer + 0.25, south], [inner + 0.5, south]], UPPER, WALK_RED);
  solid.floor([[inner, north], [outer, north], [outer, south], [inner, south]], UPPER + ceiling, PAINTS.white, { isCeiling: true });
  for (const [from, to] of [[15, 20.4], [22.4, 27.8], [29.8, 35.2]]) {
    solid.block([19.4, UPPER + ceiling - 0.1, from - 0.3], [20.8, UPPER + ceiling, to + 0.3], PAINTS.dark, { edge: 0.05, skip: "Y" });
    stripLamp(set, [20.1, UPPER + ceiling - 0.18, from], [20.1, UPPER + ceiling - 0.18, to], 0.34, PALE_LAMP, PAINTS.greyPlain);
  }
  solid.block([inner + 1.9, UPPER - 0.02, north + 0.5], [inner + 2.05, UPPER + 0.008, south - 0.6], PAINTS.darkPlain, { skip: "yzZ" });
  buildGate(set);
  buildOuterWall(set);
  buildEnd(set);
  capsuleCrate(set, { x: 22.3, y: UPPER, z: 16.4, turn: 0.1, long: 2.4, paint: PAINTS.whitePlain, ends: PAINTS.red });
  capsuleCrate(set, { x: 22, y: UPPER, z: 25.2, turn: 1.4, long: 2.3, paint: PAINTS.dark });
  capsuleCrate(set, { x: 22.5, y: UPPER, z: 27.6, turn: 0, long: 1.9, wide: 1.4, tall: 1.4, paint: PAINTS.whitePlain });
  cabinet(set, { x: 23.4, y: UPPER, z: 33.2, turn: -Math.PI / 2, tall: 1.7, wide: 1.4 });
}
