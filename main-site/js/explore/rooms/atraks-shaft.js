// Explore: the lift shaft of Clarity Control, full of teal mist: toothed rails on
// the walls, a six-sided lift with cargo half way up, and a torn tarpaulin.
import { PAINTS, paintOf } from "./atraks-paints.js";
import { CAVE, LINK, SHAFT } from "./atraks-plan.js";
import { INK, cargoTank, capsuleCrate, railing, stripLamp, wallMark } from "./atraks-things.js";

const FROSTED = paintOf("#8fc0c4", { gloss: 0.6, glow: 0.12 });
const RIM = paintOf("#d08a62", { gloss: 0.4, glow: 0.12 });
const SHEET = paintOf("#8d9a96", { gloss: 0.2, kind: "cloth" });

// One wall of the shaft, 14 m wide, seen from its north side looking south.
function buildWall(set, hasGate, seed) {
  const { solid } = set;
  const half = (SHAFT.east - SHAFT.west) / 2;
  const { floor, top } = SHAFT;
  const z = half;
  function piece(fromX, toX, foot, head, paint = PAINTS.white) {
    solid.plate([[toX, foot, z], [fromX, foot, z], [fromX, head, z], [toX, head, z]], paint);
  }
  if (hasGate) {
    const gate = (LINK.south - LINK.north) / 2;
    const middle = (LINK.south + LINK.north) / 2 - (SHAFT.north + SHAFT.south) / 2;
    const head = -4.2 + LINK.height;
    piece(-half, -middle - gate, floor, head);
    piece(-middle + gate, half, floor, head);
    piece(-half, half, head, top);
  } else {
    piece(-half, half, floor, top);
  }
  // Two toothed rails with a dark groove between.
  for (const side of [-1, 1]) {
    const x = side * 4.6;
    solid.block([x - 0.62, floor, z - 0.3], [x + 0.62, top, z], PAINTS.greyPlain, { edge: 0.1, skip: "yYZ" });
    solid.block([x - 0.3, floor, z - 0.36], [x + 0.3, top, z - 0.28], PAINTS.darkPlain, { skip: "yYZ" });
    const step = 0.42 / Math.max(solid.detail, 0.5);
    for (let height = floor + 0.3; height < top; height += step) {
      solid.block([x - 0.3, height, z - 0.47], [x + 0.3, height + step * 0.45, z - 0.34], PAINTS.steel, { skip: "Z" });
    }
  }
  // Bands of machinery, frosted windows and slanted white plates between them.
  for (let floorAt = 0; floorAt < 4; floorAt += 1) {
    const low = 2.2 + floorAt * 7;
    solid.block([-half, low, z - 0.5], [half, low + 0.7, z], PAINTS.dark, { edge: 0.12, skip: "xXZ" });
    solid.block([-half, low + 0.14, z - 0.6], [half, low + 0.52, z - 0.45], PAINTS.machine, { skip: "xXZ" });
    if ((floorAt + seed) % 2 === 0) {
      solid.block([-3.2, low + 2, z - 0.2], [3.2, low + 5, z], PAINTS.whitePlain, { edge: 0.1, skip: "Z" });
      for (const x of [-2, 0, 2]) {
        solid.block([x - 0.86, low + 2.25, z - 0.24], [x + 0.86, low + 4.75, z - 0.1], FROSTED, { edge: 0.06, skip: "Z" });
      }
    } else {
      solid.prism([[-3.4, low + 1.6], [-0.4, low + 1.6], [1.2, low + 5.2], [-1.8, low + 5.2]], z - 0.24, z, PAINTS.grey);
      wallMark(set, "logo", [2.2, low + 3.4, z - 0.02], 2.4, 1.8, INK.grey, Math.PI);
    }
    for (const side of [-1, 1]) {
      solid.pipe([[side * 6.3, low - 2.4, z - 0.3], [side * 6.3, low + 4.6, z - 0.3]], 0.17, 10, PAINTS.steel);
    }
  }
}

// The lift: a six-sided plate with a rim, lamps at its corners, and its cargo.
function buildLift(set) {
  const { solid } = set;
  const height = SHAFT.lift;
  const corners = [];
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + Math.PI / 6;
    corners.push([34 + Math.cos(angle) * 5.2, 47 + Math.sin(angle) * 5.2]);
  }
  solid.floor(corners, height, PAINTS.dark);
  solid.sweep([[-0.7, height - 1.1, PAINTS.dark, 0.5], [0, height - 0.7, PAINTS.greyPlain], [0.1, height - 0.2, RIM], [0.1, height + 0.12, RIM], [-0.3, height + 0.14, PAINTS.dark], [-0.34, height, null]], [...corners].reverse(), { isClosed: true, isFlipped: true, isSmooth: false });
  solid.floor(corners.map(([x, z]) => { return [34 + (x - 34) * 0.86, 47 + (z - 47) * 0.86]; }), height - 1.1, PAINTS.machine, { isCeiling: true });
  for (const [x, z] of corners) {
    solid.block([x - 0.16, height + 0.1, z - 0.16], [x + 0.16, height + 0.42, z + 0.16], PAINTS.darkPlain, { edge: 0.04, skip: "y" });
    solid.block([x - 0.1, height + 0.42, z - 0.1], [x + 0.1, height + 0.56, z + 0.1], PAINTS.redLamp, { skip: "y" });
  }
  for (const side of [-1, 1]) {
    solid.block([34 - 4.9, height - 1, 47 + side * 6.3 - 0.4], [34 - 4.3, height + 0.6, 47 + side * 6.3 + 0.4], PAINTS.greyPlain, { edge: 0.1 });
    solid.block([34 + 4.3, height - 1, 47 + side * 6.3 - 0.4], [34 + 4.9, height + 0.6, 47 + side * 6.3 + 0.4], PAINTS.greyPlain, { edge: 0.1 });
    solid.bar([34 - 4.6, height - 0.4, 47 + side * 6.2], [34 - 3, height - 0.4, 47 + side * 3.6], 0.3, PAINTS.dark);
    solid.bar([34 + 4.6, height - 0.4, 47 + side * 6.2], [34 + 3, height - 0.4, 47 + side * 3.6], 0.3, PAINTS.dark);
  }
  cargoTank(set, { x: 32, y: height, z: 47.8, radius: 0.85, long: 3.4, turn: 0.3, paint: PAINTS.whitePlain });
  cargoTank(set, { x: 35.8, y: height, z: 49, radius: 0.6, long: 2.2, turn: -0.5 });
  capsuleCrate(set, { x: 34.4, y: height, z: 44.8, turn: 1.4, long: 2.6, paint: PAINTS.whitePlain });
  capsuleCrate(set, { x: 36.8, y: height, z: 46, turn: 0.2, long: 2, wide: 1.2, tall: 1.2 });
  railing(set, [[31, 43.6], [37, 43.6]], height, { paint: PAINTS.oldSteel });
}

export function buildShaft(set) {
  const { solid } = set;
  const { west, east, north, south, floor, top } = SHAFT;
  const middle = [(west + east) / 2, 0, (north + south) / 2];
  solid.floor([[west, north], [east, north], [east, south], [west, south]], floor, PAINTS.dark);
  solid.floor([[west, north], [east, north], [east, south], [west, south]], top, PAINTS.dark, { isCeiling: true });
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((turn, index) => {
    const options = { at: middle, turn };
    solid.push(options);
    set.marks.push(options);
    buildWall(set, index === 3, index);
    set.marks.pop();
    solid.pop();
  });
  buildLift(set);
  // The torn tarpaulin on its ropes.
  const corners = [[31.4, 14.6, 40.9], [39.8, 15.8, 41.6], [39.4, 12.4, 49.4], [34.6, 13.6, 47]];
  solid.skin(solid.pieces(30, 12), solid.pieces(30, 12), (across, along) => {
    const place = [0, 1, 2].map((axis) => {
      const near = corners[0][axis] * (1 - across) + corners[1][axis] * across;
      const far = corners[3][axis] * (1 - across) + corners[2][axis] * across;
      return near * (1 - along) + far * along;
    });
    const pull = Math.sin(across * Math.PI) * Math.sin(along * Math.PI);
    const inward = (0.5 - across) * Math.sin(along * Math.PI) * 2.6;
    place[0] += inward;
    place[2] += (0.5 - along) * Math.sin(across * Math.PI) * 2.6;
    place[1] -= pull * 2.4 - Math.sin(across * 14 + along * 9) * 0.12;
    return place;
  }, SHEET, { isDouble: true });
  const hooks = [[west, 16, north + 0.6], [east, 18.6, north + 0.8], [east, 14.4, south - 0.6], [west, 17.4, south - 0.6]];
  corners.forEach((corner, index) => { solid.pipe([corner, hooks[index]], 0.018, 5, PAINTS.cable); });
  solid.pipe([[34, top, 46], [33.8, 12, 46.4], [33.4, SHAFT.lift + 1, 47]], 0.05, 6, PAINTS.cable);
  for (const x of [30, 38]) {
    stripLamp(set, [x, top - 0.4, 42], [x, top - 0.4, 52], 0.8, PAINTS.tealLamp, PAINTS.dark);
  }
  // The way from the cave.
  const from = CAVE.x + 18.6;
  const low = -4.2;
  const high = low + LINK.height;
  solid.plate([[from, low, LINK.south], [west, low, LINK.south], [west, low, LINK.north], [from, low, LINK.north]], PAINTS.grate);
  solid.plate([[from, high, LINK.north], [west, high, LINK.north], [west, high, LINK.south], [from, high, LINK.south]], PAINTS.dark);
  solid.plate([[from, low, LINK.north], [west, low, LINK.north], [west, high, LINK.north], [from, high, LINK.north]], PAINTS.white);
  solid.plate([[west, low, LINK.south], [from, low, LINK.south], [from, high, LINK.south], [west, high, LINK.south]], PAINTS.white);
  for (let x = from + 1; x < west; x += 2) {
    for (const [z, side] of [[LINK.north, 1], [LINK.south, -1]]) {
      solid.block([x - 0.14, low, Math.min(z, z + side * 0.2)], [x + 0.14, high, Math.max(z, z + side * 0.2)], PAINTS.dark, { edge: 0.05, skip: "yY" });
    }
  }
  stripLamp(set, [from + 1, high - 0.2, 46.5], [west - 0.6, high - 0.2, 46.5], 0.24, PAINTS.tealLamp, PAINTS.dark);
}

export function buildShaftMist() {
  const clouds = [
    { at: [34, 25, 47], size: 9, light: [0.05, 0.16, 0.17] }, { at: [32, 17, 45], size: 8, light: [0.035, 0.11, 0.12] }, { at: [36, 10, 49], size: 8, light: [0.025, 0.09, 0.098] }, { at: [33, 2, 47], size: 8, light: [0.02, 0.075, 0.082] },
  ];
  return clouds;
}
