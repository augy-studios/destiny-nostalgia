// Explore: where the houses of the Trostland stand round The Outskirts' lake.
//
//   on the right   the hotel with its name on the roof, its long grey wings and
//                  the block beside it with the torn corner
//   behind         the town of flat roofs, orange tanks and narrow streets
//   further off    rows of grey blocks on the rock by the dam, the dark town
//                  with its spire on the cliff, and red sheds on the knob

import { distanceToPath } from "./around-kit.js";
import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { DAM, KNOB, SEED } from "./edz-around-ground.js";
import { LOOK, SURFACE, TINT } from "./edz-around-look.js";
import { addHouse, addPlainSide, addSign, addTank, heightOfStorey, makeWall } from "./edz-around-houses.js";
import { addLamp, addStump } from "./edz-around-square.js";
import { addCar } from "./edz-around-wrecks.js";

// The middle of the hotel's cut corner. Its front looks at the lake.
export const HOTEL = { x: 63, z: -13, turn: -Math.PI / 2 + 0.1 };
const HOTEL_STOREYS = 5;

// The town behind the start: each house's middle, turn and size, and how it
// looks (see addHouse). `near` ones get real windows when there is power for it.
const TOWN = [
  // The block with the light well, right of the street up from the lake.
  { x: 21, z: 40, turn: 0.09, width: 9, depth: 29, storeys: 3, roof: "flat", hasRustyCoping: true, isMossy: true, tint: TINT.soot, hasPlainWindows: true, near: true, chimneys: [[-3, -9, 3.2, 1.7, 0], [3, 4, 2.4, 1.5, 1.57]], tanks: [[0.4, 9, 1.35, 1.7]], holes: [{ wall: 3, share: 0.55, wide: 2, storey: 2, high: 2 }] },
  { x: 33, z: 29.6, turn: 0.10, width: 15, depth: 9, storeys: 3, roof: "flat", hasRustyCoping: true, tint: TINT.pale, near: true, chimneys: [[4, -2.6, 3.4, 1.8, 0], [-4.6, 2.4, 2.4, 1.5, 0]] },
  { x: 34, z: 52, turn: 0.11, width: 17, depth: 9, storeys: 4, roof: "flat", hasRustyCoping: true, isMossy: true, tint: TINT.tan, near: true, chimneys: [[-5, 2, 3, 1.7, 0]], tanks: [[4, -1, 1.5, 1.9], [0.4, 1, 1.1, 1.4]] },
  { x: 45, z: 40, turn: 0.13, width: 9, depth: 31, storeys: 3, roof: "open", tint: TINT.soot, ruin: 0.8, holes: [{ wall: 1, share: 0.3, wide: 3, storey: 1, high: 2 }] },
  // The rust-roofed row further right.
  { x: 61, z: 34, turn: -0.09, width: 11, depth: 14, storeys: 3, roof: "mansard", roofLook: LOOK.rust, ruin: 0.8, tint: TINT.tan, chimneys: [[3.6, 2, 3.4, 4, 1.57]] },
  { x: 74, z: 36, turn: -0.04, width: 14, depth: 12, storeys: 2, roof: "mansard", roofLook: LOOK.rust, ruin: 0.8, tint: TINT.rose, chimneys: [[-5, 0, 3, 3.8, 1.57]] },
  { x: 90, z: 38, turn: -0.23, width: 16, depth: 11, storeys: 3, roof: "flat", tint: TINT.pale, tanks: [[4.6, 1.4, 1.4, 1.8]], chimneys: [[-4, -2, 3, 1.6, 0]] },
  { x: 66, z: 51, turn: -0.00, width: 24, depth: 10, storeys: 3, roof: "flat", hasRustyCoping: true, isMossy: true, tint: TINT.soot, chimneys: [[-7, 1, 3, 1.7, 0], [6, -2, 2.6, 1.6, 0]], tanks: [[0, 1.4, 1.5, 1.9]] },
  { x: 91, z: 50, turn: 0.11, width: 18, depth: 9, storeys: 2, roof: "open", tint: TINT.tan, ruin: 0.85 },
  // Between the street and the square.
  { x: -1.5, z: 34, turn: 0.05, width: 10, depth: 14, storeys: 2, roof: "mansard", roofLook: LOOK.rust, tint: TINT.pale, near: true, chimneys: [[-3.4, 0, 3.4, 4, 1.57]], ruin: 0.8 },
  { x: -1.4, z: 49, turn: 0.05, width: 12, depth: 13, storeys: 3, roof: "flat", hasRustyCoping: true, isMossy: true, tint: [1.62, 1.5, 1.34], groundTint: [1.24, 0.8, 0.6], hasPlainWindows: true, near: true, chimneys: [[3, 3, 3, 1.7, 0]], tanks: [[-2.4, -2, 1.5, 1.9]], holes: [{ wall: 0, share: 0.5, wide: 2, storey: 2, high: 2 }] },
  { x: -1, z: 76, turn: -0.13, width: 13, depth: 20, storeys: 3, roof: "flat", hasRustyCoping: true, isMossy: true, tint: TINT.rose, chimneys: [[-3, -6, 3.2, 1.7, 0], [3, 5, 2.4, 1.6, 1.57]], tanks: [[2.6, -2, 1.6, 2]] },
  { x: 0.6, z: 95, turn: -0.12, width: 15, depth: 11, storeys: 2, roof: "mansard", roofLook: LOOK.metal, tint: TINT.pale, chimneys: [[-5, 0, 3, 3.9, 1.57]] },
  { x: -19, z: 86, turn: 0.31, width: 12, depth: 15, storeys: 2, roof: "open", tint: TINT.soot, ruin: 0.9 },
  // South of the cross street.
  { x: 28, z: 76, turn: 0.05, width: 17, depth: 12, storeys: 4, roof: "flat", hasRustyCoping: true, tint: TINT.pale, chimneys: [[-5, 2, 3, 1.7, 0], [2, -3, 2.4, 1.5, 0]], tanks: [[5, 1, 1.4, 1.8]] },
  { x: 47, z: 78, turn: 0.01, width: 18, depth: 14, storeys: 3, roof: "open", ruin: 0.85, tint: TINT.tan, chimneys: [[6, 3, 3, 1.7, 0]] },
  { x: 68, z: 77, turn: -0.12, width: 19, depth: 12, storeys: 3, roof: "mansard", roofLook: LOOK.rust, ruin: 0.8, tint: TINT.rose, chimneys: [[-7, 0, 3.4, 4, 1.57], [4, 0, 3.4, 4, 1.57]] },
  { x: 90, z: 75, turn: -0.18, width: 18, depth: 13, storeys: 4, roof: "flat", hasRustyCoping: true, tint: TINT.soot, tanks: [[5, -2, 1.5, 1.9]], chimneys: [[-4, 2, 3, 1.7, 0]] },
  { x: 34, z: 96, turn: 0.07, width: 24, depth: 10, storeys: 2, roof: "mansard", roofLook: LOOK.metal, tint: TINT.pale, chimneys: [[-8, 0, 3, 3.8, 1.57], [5, 0, 3, 3.8, 1.57]] },
  { x: 60, z: 97, turn: 0.09, width: 20, depth: 11, storeys: 3, roof: "flat", isMossy: true, tint: TINT.rose, tanks: [[-6, 0, 1.5, 1.9]], chimneys: [[3, 2, 3, 1.7, 0]] },
  { x: 84, z: 95, turn: -0.16, width: 18, depth: 10, storeys: 2, roof: "open", ruin: 0.8, tint: TINT.tan },
];

// More of the town, plain and close together, so that from the air it is one
// crowded tongue of roofs from the last houses in the south to the foot of the
// church's hill: [x, z, turn, width, depth, storeys, roof, tint]. The first ones
// matter most; low builds only those.
const CROWD = [
  [71, -70, 0.12, 17, 11, 3, "rust", "tan"], [90, -73, 0.05, 15, 12, 2, "flat", "soot"], [84, -88, 0.1, 18, 10, 3, "grey", "pale"], [104, -87, -0.06, 14, 11, 2, "rust", "rose"],
  [104, 12, -0.2, 13, 15, 2, "rust", "tan"], [107, 54, 0.12, 12, 15, 3, "flat", "rose"], [108, 74, -0.05, 12, 16, 2, "rust", "tan"], [22, 114, 0.06, 18, 9, 2, "rust", "rose"],
  [78, -104, 0.16, 16, 11, 2, "open", "soot"], [98, -108, 0.08, 17, 11, 3, "flat", "tan"], [62, -114, 0.2, 13, 10, 2, "rust", "pale"], [84, -122, 0.12, 15, 10, 2, "grey", "soot"],
  [46, 113, 0.02, 19, 9, 3, "flat", "tan"], [70, 113, -0.08, 17, 10, 2, "open", "soot"], [93, 110, -0.16, 16, 10, 2, "rust", "pale"], [107, 94, -0.1, 12, 14, 2, "flat", "soot"],
  [112, -22, 0.1, 10, 13, 2, "rust", "rose"], [120, -122, 0.1, 15, 10, 2, "rust", "soot"], [2, 113, -0.05, 13, 9, 2, "grey", "tan"],
  [126, -66, 0, 14, 10, 2, "rust", "tan"], [148, -64, 0.05, 15, 10, 3, "flat", "grey"], [150, -122, 0.1, 17, 10, 2, "rust", "soot"], [176, -124, 0, 16, 10, 2, "grey", "grey"],
];

// Low houses and sheds in the yards and gaps: [x, z, turn, width, depth,
// height of the walls].
const SHEDS = [
  [32.5, 40.6, 0.1, 6, 4.4, 2.6], [26, 63.8, 0.1, 9, 4, 2.7], [55.4, 66.5, -0.1, 7, 4.2, 2.8], [103, 40, 1.3, 9, 5, 3], [102, 78, 1.5, 10, 5, 2.8], [-14.6, 101, 0.3, 9, 5, 2.8],
  [49, 104.4, 0.1, 10, 5, 2.9], [75.6, 104, -0.1, 9, 5, 2.8], [17.4, 104, 0.2, 7, 4.6, 2.7], [56, 87, 0, 8, 4.4, 2.6], [78.4, 24.4, -0.2, 9, 5, 2.8],
];

// The rows of blocks that climb from the town toward the dam, all far enough
// away to be plain. `row` is { from, to, count, storeys, roof, depth }.
const FAR_ROWS = [
  { from: [112, -72], to: [180, -78], count: 3, storeys: 3, depth: 12, look: LOOK.silver },
  { from: [122, -98], to: [196, -104], count: 3, storeys: 3, depth: 12, look: LOOK.silver },
  { from: [96, -132], to: [150, -140], count: 2, storeys: 3, depth: 12, look: LOOK.metal },
  { from: [112, -48], to: [146, -52], count: 2, storeys: 3, depth: 11, look: LOOK.rust },
];

// The houses Fishing drew without their far sides: where each stands, how it
// is turned and scaled, its size in its own metres and its storeys.
const HOUSE_BACKS = [
  { x: -20.5, z: -83, turn: 0.3, scale: 0.75, width: 15, depth: 10, storeys: 2, gable: 0, tint: TINT.blue },
  { x: -49, z: -86, turn: 0.42, scale: 0.8, width: 14, depth: 10, storeys: 2, gable: 0, tint: TINT.blue },
  { x: -68, z: -88, turn: 0.6, scale: 0.85, width: 24, depth: 10, storeys: 2, gable: 0, tint: TINT.soot },
  { x: -88, z: -84, turn: 0.8, scale: 0.9, width: 14, depth: 10, storeys: 3, gable: 0, tint: TINT.soot },
  { x: -11.5, z: -106, turn: 0.2, scale: 0.72, width: 8, depth: 7, storeys: 1, gable: 0, tint: TINT.pale },
  { x: -4.5, z: -104, turn: -0.4, scale: 0.7, width: 9, depth: 8, storeys: 0, gable: 3.3, tint: TINT.pale },
  { x: -20, z: -108, turn: 0.5, scale: 0.8, width: 9, depth: 9, storeys: 1, gable: 3.3, tint: TINT.rose },
  { x: 31, z: -96, turn: 0.12, scale: 0.75, width: 12, depth: 8, storeys: 1, gable: 4.4, tint: TINT.pale },
  { x: 53, z: -84, turn: -0.16, scale: 0.82, width: 13, depth: 10, storeys: 3, gable: 0, tint: TINT.soot },
  { x: 70, z: -86, turn: -0.62, scale: 0.85, width: 18, depth: 10, storeys: 2, gable: 0, tint: TINT.tan },
];
// The middle lines of Fishing's nave and of its two slabs of flats.
const CHURCH_LINE = [[11.3, -66], [1.4, -81.8]];
const FLATS_LINE = [[27, -110], [38.5, -113]];
const GROUND_STOREY = 3.7;
const UPPER_STOREY = 3.1;

// The height a house's floor stands at, so that none of it hangs in the air: the
// lowest ground under it, or `mostDrop` metres under the highest where the
// slope is steep.
function footOf(heightAt, middleX, middleZ, halfWidth, halfDepth, turn, mostDrop = 0.7) {
  let lowest = Infinity;
  let highest = -Infinity;
  for (const share of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
    const sideX = share[0] * halfWidth;
    const sideZ = share[1] * halfDepth;
    const height = heightAt(middleX + sideX * Math.cos(turn) + sideZ * Math.sin(turn), middleZ - sideX * Math.sin(turn) + sideZ * Math.cos(turn));
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  return Math.max(lowest, highest - mostDrop) + 0.05;
}

// True within `gap` metres of any house, so that no tree grows into one.
export function isByHouse(pointX, pointZ, gap) {
  for (const house of TOWN) {
    const offX = pointX - house.x;
    const offZ = pointZ - house.z;
    const across = Math.abs(offX * Math.cos(house.turn) - offZ * Math.sin(house.turn));
    const back = Math.abs(offX * Math.sin(house.turn) + offZ * Math.cos(house.turn));
    if (across < house.width / 2 + gap && back < house.depth / 2 + gap) {
      return true;
    }
  }
  for (const house of CROWD) {
    if (Math.hypot(Math.max(0, Math.abs(pointX - house[0]) - house[3] / 2), Math.max(0, Math.abs(pointZ - house[1]) - house[4] / 2)) < gap + 0.4) {
      return true;
    }
  }
  // The hotel with its wings, and the block beside it.
  if (pointX > HOTEL.x - gap && pointX < HOTEL.x + 54 + gap && pointZ > HOTEL.z - 45 - gap && pointZ < HOTEL.z + 38 + gap) {
    return true;
  }
  for (const row of FAR_ROWS) {
    const lengthX = row.to[0] - row.from[0];
    const lengthZ = row.to[1] - row.from[1];
    const share = Math.max(0, Math.min(1, ((pointX - row.from[0]) * lengthX + (pointZ - row.from[1]) * lengthZ) / (lengthX * lengthX + lengthZ * lengthZ)));
    if (Math.hypot(pointX - row.from[0] - lengthX * share, pointZ - row.from[1] - lengthZ * share) < row.depth * 0.6 + gap) {
      return true;
    }
  }
  return false;
}

// The houses that fill the town up. `level` as in addTown.
export async function addCrowd(builder, random, level, heightAt, breathe) {
  let count = CROWD.length;
  if (level === 0) {
    count = 3;
  } else if (level === 1) {
    count = 9;
  }
  const looks = { rust: LOOK.rust, grey: LOOK.metal };
  for (let index = 0; index < count; index += 1) {
    const [pointX, pointZ, turn, width, depth, storeys, roof, tint] = CROWD[index];
    const plan = { x: pointX, y: footOf(heightAt, pointX, pointZ, width / 2, depth / 2, turn, 2.4), z: pointZ, turn, width, depth, storeys, roof, tint: TINT[tint], detail: 0, ruin: 0.7, chimneys: [[-width * 0.28, 0, 2.8, 3.6, 1.57]] };
    if (looks[roof] !== undefined) {
      plan.roof = "mansard";
      plan.roofLook = looks[roof];
    } else if (roof === "flat") {
      plan.isMossy = true;
      plan.hasRustyCoping = index % 2 === 0;
      plan.chimneys = [[-width * 0.28, 0, 2.8, 1.7, 0]];
      plan.tanks = [[width * 0.24, 0.6, 1.4, 1.8]];
    } else {
      plan.ruin = 0.9;
      plan.chimneys = [];
    }
    if (level === 0) {
      plan.chimneys = [];
      plan.tanks = [];
    }
    addHouse(builder, plan, random);
    await breathe();
  }
}

// Darkens the ground along the walls of the town.
export function darkenTown(land) {
  for (const house of TOWN) {
    const steps = Math.ceil(house.width / 7);
    const rows = Math.ceil(house.depth / 7);
    for (let step = 0; step <= steps; step += 1) {
      for (let row = 0; row <= rows; row += 1) {
        const sideX = (step / steps - 0.5) * house.width;
        const sideZ = (row / rows - 0.5) * house.depth;
        land.darken(house.x + sideX * Math.cos(house.turn) + sideZ * Math.sin(house.turn), house.z - sideX * Math.sin(house.turn) + sideZ * Math.cos(house.turn), 4.6, 0.22);
      }
    }
  }
}

// The town behind the start. `level` is 0 (plain) to 2 (real windows close by).
export async function addTown(builder, random, level, heightAt, breathe) {
  let sheds = SHEDS.length;
  if (level === 0) {
    sheds = 0;
  }
  for (let index = 0; index < sheds; index += 1) {
    addShed(builder, SHEDS[index], heightAt, index);
  }
  for (const house of TOWN) {
    let detail = Math.min(1, level);
    if (house.near === true) {
      detail = level;
    }
    const base = footOf(heightAt, house.x, house.z, house.width / 2, house.depth / 2, house.turn);
    const plan = Object.assign({ chimneys: [], tanks: [] }, house, { y: base, detail });
    if (level === 0) {
      plan.chimneys = plan.chimneys.slice(0, 1);
      plan.tanks = plan.tanks.slice(0, 1);
    }
    addHouse(builder, plan, random);
    await breathe();
  }
}

/* ------------------------------------------------------------------ */
/* The hotel                                                            */
/* ------------------------------------------------------------------ */

// A low house or shed: brick or plaster walls and a red roof with a ridge.
// `shed` is [x, z, turn, width, depth, height].
function addShed(builder, shed, heightAt, index) {
  const [pointX, pointZ, turn, width, depth, height] = shed;
  builder.moveTo(pointX, footOf(heightAt, pointX, pointZ, width / 2, depth / 2, turn), pointZ, turn);
  let look = LOOK.brick;
  if (index % 2 === 0) {
    look = { surface: SURFACE.concrete, tile: 4, colour: [0.82, 0.74, 0.62] };
  }
  const half = width / 2;
  const back = depth / 2;
  const rise = depth * 0.36;
  builder.box(width, height + 3, depth, 0, -3, 0, look);
  for (const side of [-1, 1]) {
    let gable = [[side * half, height, back], [side * half, height, -back], [side * half, height + rise, 0]];
    if (side < 0) {
      gable = [gable[1], gable[0], gable[2]];
    }
    builder.panel(gable, look);
  }
  const eave = 0.35;
  const drop = (eave * rise) / back;
  builder.panel([[-half - 0.3, height - drop, back + eave], [half + 0.3, height - drop, back + eave], [half + 0.3, height + rise, 0], [-half - 0.3, height + rise, 0]], LOOK.rust, [0.9, 1.06, 1, 0.92], index * 0.3);
  builder.panel([[half + 0.3, height - drop, -back - eave], [-half - 0.3, height - drop, -back - eave], [-half - 0.3, height + rise, 0], [half + 0.3, height + rise, 0]], LOOK.rust, [1, 0.9, 0.95, 1.04], index * 0.3);
  for (let opening = 0; opening < Math.floor(width / 2.6); opening += 1) {
    const middle = -half + 1.5 + opening * 2.6;
    for (const side of [1, -1]) {
      builder.box(0.95, 1.25, 0.08, middle, 0.9, side * (back + 0.01), LOOK.gloom);
      builder.box(1.25, 0.12, 0.2, middle, 0.8, side * (back + 0.03), LOOK.ledge);
      builder.box(1.25, 0.16, 0.14, middle, 2.15, side * (back + 0.02), LOOK.ledge);
    }
  }
}

// The hotel on the right of the lake: five storeys with a cut corner toward
// the water, the name in iron letters on its roof, and long wings behind.
export async function addHotel(builder, random, level, heightAt, breathe) {
  const base = footOf(heightAt, HOTEL.x + 7, HOTEL.z, 9, 7, HOTEL.turn);
  const spot = { x: HOTEL.x, y: base, z: HOTEL.z, turn: HOTEL.turn };
  const tint = TINT.soot;
  const warm = [0.88, 0.76, 0.64];
  // The corner with the letters.
  addHouse(builder, Object.assign({
    corners: [[-5.4, 0], [5.4, 0], [9.4, -4.2], [9.4, -15], [-9.4, -15], [-9.4, -4.2]], storeys: HOTEL_STOREYS, tint: warm, roof: "mansard", roofLook: LOOK.rust, roofInset: 4,
    holes: [{ wall: 0, share: 0.5, wide: 2, storey: 2, high: 2 }, { wall: 1, share: 0.1, wide: 1, storey: 4, high: 1 }], detail: level, ruin: 0.8, chimneys: [[-6, -10, 3.2, 3.9, 1.57], [6, -10.5, 3.2, 3.9, 1.57]],
  }, spot), random);
  await breathe();
  builder.moveTo(spot.x, spot.y, spot.z, spot.turn);
  addSign(builder, "TROSTLAND", 14.6, 2, heightOfStorey(HOTEL_STOREYS + 1) + 2.5, -0.7, random);
  await breathe();
  // The wing on the left, with the great hole over a shop.
  addHouse(builder, Object.assign({
    corners: [[-42, -4.6], [-9.4, -4.6], [-9.4, -16], [-42, -16]], hidden: [1], storeys: HOTEL_STOREYS - 1, tint, roof: "mansard", roofLook: LOOK.metal, detail: level, ruin: 0.85,
    holes: [{ wall: 0, share: 0.4, wide: 3, storey: 1, high: 3 }, { wall: 0, share: 0.08, wide: 2, storey: 3, high: 2 }], chimneys: [[-34, -10, 3.2, 3.8, 1.57], [-15, -10, 3.2, 3.8, 1.57]],
  }, spot), random);
  await breathe();
  // The round bay at its middle, under a cone of grey ribs.
  const bay = [];
  for (let step = 0; step < 9; step += 1) {
    const angle = -Math.PI / 2 + (step / 9) * Math.PI * 2 + 0.2;
    bay.push([-17.4 + Math.sin(angle) * 3.7, -5.2 + Math.cos(angle) * 3.7]);
  }
  addHouse(builder, Object.assign({ corners: bay, hidden: [4, 5, 6], storeys: HOTEL_STOREYS - 1, tint, roof: "none", detail: level, ruin: 0.3 }, spot), random);
  const bayTop = heightOfStorey(HOTEL_STOREYS);
  builder.turned(-17.4, -5.2, [[4.2, bayTop], [3.7, bayTop + 1], [2.3, bayTop + 2.3], [0.5, bayTop + 2.9], [0, bayTop + 3.5]], 18, LOOK.metal);
  // The wing that runs back from the corner, along the street to the dam.
  addHouse(builder, Object.assign({
    corners: [[-2.6, -15], [9, -15], [9, -47], [-2.6, -47]], hidden: [0], storeys: HOTEL_STOREYS - 1, tint: warm, roof: "mansard", roofLook: LOOK.rust, detail: Math.min(level, 1), ruin: 0.5,
    chimneys: [[3, -24, 3.2, 3.8, 0], [3, -38, 3.2, 3.8, 0]], holes: [{ wall: 1, share: 0.55, wide: 2, storey: 3, high: 2 }],
  }, spot), random);
  await breathe();
  // The long grey roofs in rows behind.
  for (const row of [[-42, -26, -36.5], [-44, -44.5, -55]]) {
    addHouse(builder, Object.assign({
      corners: [[row[0], row[1]], [-7.6, row[1]], [-7.6, row[2]], [row[0], row[2]]], storeys: HOTEL_STOREYS - 1, tint, roof: "mansard", roofLook: LOOK.metal, detail: Math.min(level, 1), ruin: 0.6,
      chimneys: [[row[0] + 9, (row[1] + row[2]) / 2, 3.2, 3.8, 1.57]],
    }, spot), random);
    await breathe();
  }
  // The block on the right: a rusty roof, a grey tank, and its corner torn off.
  addHouse(builder, Object.assign({
    corners: [[15, -9], [30, -9], [34, -13], [34, -25], [15, -25]], storeys: HOTEL_STOREYS - 2, tint: warm, roof: "mansard", roofLook: LOOK.rust, detail: level, ruin: 0.5,
    holes: [{ wall: 0, share: 0.02, wide: 2, storey: 2, high: 2 }, { wall: 3, share: 0.4, wide: 3, storey: 1, high: 3 }], tanks: [], chimneys: [[20, -17, 3.2, 3.7, 1.57]],
  }, spot), random);
  const blockTop = heightOfStorey(HOTEL_STOREYS - 1) + 3.1;
  addTank(builder, 27.5, blockTop, -17.5, 1.7, 2.3, LOOK.greyTank, 12);
  await breathe();
  // Rubble under the holes, a dead car, and the lamps along the front.
  let rocks = 26;
  if (level === 0) {
    rocks = 0;
  }
  for (let rock = 0; rock < rocks; rock += 1) {
    let alongX = -27 + (random() - 0.5) * 11;
    let alongZ = -2.4 + random() * 3.4;
    if (rock % 3 === 0) {
      alongX = 18 + (random() - 0.5) * 7;
      alongZ = -7 + random() * 3;
    }
    const size = 0.25 + random() * random() * 1.1;
    let look = LOOK.concrete;
    if (rock % 2 === 0) {
      look = LOOK.brick;
    }
    const place = builder.toWorld([alongX, 0, alongZ]);
    builder.rock(alongX, heightAt(place[0], place[2]) - base - size * 0.1, alongZ, size, random() * 6, look);
  }
  if (level === 0) {
    return;
  }
  for (const lamp of [[50.5, -30, 0.1], [50, -8, -0.2], [48, 9, 0.12]]) {
    addLamp(builder, lamp[0], heightAt(lamp[0], lamp[1]), lamp[1], lamp[2]);
  }
  for (const car of [[57.5, -36, 1.4, false], [57, 6, 0.6, true], [30, 23.4, 0.15, false], [13.6, 34, 1.5, false]]) {
    addCar(builder, car[0], heightAt(car[0], car[1]) + 0.1, car[1], car[2], car[3]);
  }
}

/* ------------------------------------------------------------------ */
/* Further off                                                          */
/* ------------------------------------------------------------------ */

// A lattice mast: four legs that draw together, and a zigzag between them.
function addMast(builder, pointX, bottom, pointZ, height, width, stages) {
  builder.moveTo(pointX, bottom, pointZ, 0.5);
  // One corner of the mast's leg at a share of its height.
  function corner(leg, share) {
    const half = width * 0.5 * (1 - share * 0.9);
    const sides = [[-1, 1], [1, 1], [1, -1], [-1, -1]][leg % 4];
    return [sides[0] * half, share * height, sides[1] * half];
  }
  for (let leg = 0; leg < 4; leg += 1) {
    builder.tube([corner(leg, 0), corner(leg, 1)], [width * 0.06, width * 0.03], 3, LOOK.redIron);
    for (let stage = 0; stage < stages; stage += 1) {
      const low = 1 - Math.pow(1 - stage / stages, 1.4);
      const high = 1 - Math.pow(1 - (stage + 1) / stages, 1.4);
      builder.tube([corner(leg, low), corner(leg + 1, high)], [width * 0.03, width * 0.03], 3, LOOK.redIron);
      builder.tube([corner(leg, high), corner(leg + 1, high)], [width * 0.03, width * 0.03], 3, LOOK.redIron);
    }
  }
}

// The dark town on the cliff right of the dam, with its church spire and two
// masts, as one sees it over the forest.
function addCliffTown(builder, random, heightAt, level) {
  let count = 13;
  if (level === 0) {
    count = 8;
  }
  for (let index = 0; index < count; index += 1) {
    const pointX = 146 + index * 9.4 + random() * 5;
    const pointZ = 95 + (index % 3) * 11 + random() * 5;
    const width = 9 + random() * 12;
    const base = footOf(heightAt, pointX, pointZ, width / 2, 5, 0, 3.5);
    let roof = "mansard";
    if (index % 3 === 1) {
      roof = "flat";
    }
    addHouse(builder, { x: pointX, y: base, z: pointZ, turn: (random() - 0.5) * 0.5, width, depth: 9.5, storeys: 1 + Math.floor(random() * 2.4), roof, roofLook: LOOK.metal, hasDormers: false, tint: TINT.soot, detail: 0, ruin: 0.2, hasHut: false }, random);
  }
  // [x, z, size] of the two churches whose spires stand over the roofs.
  for (const spire of [[196, 101, 0.8], [164, 108, 0.56]]) {
    const size = spire[2];
    builder.moveTo(spire[0], heightAt(spire[0], spire[1]), spire[1], 0.3);
    builder.box(6 * size, 21 * size, 6 * size, 0, -4 * size, 0, LOOK.darkConcrete);
    builder.box(6.8 * size, 0.8 * size, 6.8 * size, 0, 11.6 * size, 0, LOOK.ledge, 0, true);
    for (const side of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      builder.box(1.5 * size + 0.1 * Math.abs(side[1]), 3.4 * size, 1.5 * size, side[0] * 2.3 * size, 12.6 * size, side[1] * 2.3 * size, LOOK.dark);
    }
    builder.turned(0, 0, [[4 * size, 17 * size], [1.9 * size, 25 * size], [0.2 * size, 40 * size], [0, 41 * size]], 8, LOOK.metal);
  }
  addMast(builder, 176, heightAt(176, 118), 118, 30, 5, 2 + level * 2);
  addMast(builder, 246, heightAt(246, 124), 124, 34, 5.4, 2 + level * 2);
}

// The rock on top of the knob, as in the picture from the air: a steep, fluted
// crag, bare on its sides and mossy on its ledges, with a second lower tooth
// left of it. `level` 0 has the fewest corners.
function addCrags(builder, heightAt, level) {
  const look = { surface: SURFACE.roofing, tile: 3.6, colour: [1, 1, 1] };
  const columns = [9, 16, 30][level];
  const rows = [4, 7, 14][level];
  // [x and z from the knob's middle, radius at the foot, height, seed].
  for (const crag of [[5, -2, 23, 44, 3], [-18, 9, 16, 13, 57]]) {
    const foot = heightAt(KNOB.x + crag[0], KNOB.z + crag[1]) - crag[3] * 0.45;
    builder.moveTo(KNOB.x + crag[0], foot, KNOB.z + crag[1]);
    const places = [];
    for (let row = 0; row <= rows; row += 1) {
      const up = row / rows;
      for (let column = 0; column <= columns; column += 1) {
        const angle = ((column % columns) / columns) * Math.PI * 2;
        const circleX = Math.cos(angle) * 1.7 + crag[4];
        const circleZ = Math.sin(angle) * 1.7 + crag[4];
        const broad = fractalNoise(circleX, circleZ + up * 1.4, SEED + 101, 3);
        const flute = Math.abs(fractalNoise(circleX * 3.4, circleZ * 3.4 + up * 0.9, SEED + 103, 2) - 0.5) * 2;
        // Ledges: the sides go up in steps, not in one line.
        const step = up + 0.05 * Math.sin(up * 22 + broad * 9);
        let reach = crag[2] * (0.14 + 0.86 * Math.pow(Math.max(0, 1 - step), 0.8)) * (0.62 + 0.62 * broad + 0.34 * flute);
        let height = up * crag[3] * (0.86 + 0.28 * fractalNoise(circleX * 1.6, circleZ * 1.6, SEED + 107, 2));
        if (row === 0) {
          // Its foot goes deep into the hill, which falls away on all sides.
          reach = reach * 1.5;
          height = -24;
        } else if (row === rows) {
          reach = 0;
          height = crag[3] * 1.01;
        }
        places.push([Math.sin(angle) * reach - up * up * 3, height, Math.cos(angle) * reach]);
      }
    }
    addCragFaces(builder, places, columns, rows, look);
  }
}

// Lays the crag's corners out as faces with rounded light.
function addCragFaces(builder, places, columns, rows, look) {
  const across = columns + 1;
  const facings = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const right = places[row * across + ((column + 1) % columns)];
      const left = places[row * across + ((column + columns - 1) % columns)];
      const high = places[Math.min(rows, row + 1) * across + column];
      const low = places[Math.max(0, row - 1) * across + column];
      const side = [right[0] - left[0], right[1] - left[1], right[2] - left[2]];
      const rise = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
      const facing = [side[1] * rise[2] - side[2] * rise[1], side[2] * rise[0] - side[0] * rise[2], side[0] * rise[1] - side[1] * rise[0]];
      const length = Math.hypot(facing[0], facing[1], facing[2]);
      if (length < 0.0001) {
        facings.push([0, 1, 0]);
      } else {
        facings.push([facing[0] / length, facing[1] / length, facing[2] / length]);
      }
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const first = row * across + column;
      const picks = [first, first + 1, first + across + 1, first + across];
      const corners = [];
      const spots = [];
      const shades = [];
      for (const pick of picks) {
        const place = places[pick];
        const isRight = pick === first + 1 || pick === first + across + 1;
        corners.push(place);
        spots.push([(column + Number(isRight)) * 0.42, place[1] / look.tile]);
        // Moss where it looks up or the noise lets it grow, grey rock elsewhere.
        const light = 0.55 + 0.9 * fractalNoise(place[0] * 0.23 + 40, place[1] * 0.2 + place[2] * 0.21, SEED + 109, 2);
        const moss = smoothStep(0.3, 0.52, facings[pick][1] * 0.75 + 0.6 * (fractalNoise(place[0] * 0.12 + 9, place[1] * 0.12 + place[2] * 0.1, SEED + 111, 2) - 0.4));
        shades.push([light * (1.02 - 0.36 * moss), light * (1.08 - 0.3 * moss), light * (1.26 - 0.88 * moss)]);
      }
      builder.face(corners, spots, look, shades, picks.map(function facingOf(pick) {
        return facings[pick];
      }));
    }
  }
}

// The long rust-red barn on the left shoulder of the knob, between two pylons.
function addKnobBarn(builder, heightAt) {
  const pointX = KNOB.x - 47;
  const pointZ = KNOB.z + 15;
  const look = { surface: SURFACE.metal, tile: 3.4, colour: [1.05, 0.5, 0.4] };
  builder.moveTo(pointX, footOf(heightAt, pointX, pointZ, 8, 5, 0.25, 4), pointZ, 0.25);
  builder.box(17, 22, 10, 0, -16, 0, look);
  for (const side of [1, -1]) {
    builder.panel([[-9 * side, 5.7, 5.6 * side], [9 * side, 5.7, 5.6 * side], [9 * side, 10, 0], [-9 * side, 10, 0]], look, [0.8, 0.86, 1.1, 1.04]);
    builder.panel([[8.5 * side, 6, 5 * side], [8.5 * side, 6, -5 * side], [8.5 * side, 9.8, 0]], look, [0.8, 0.8, 0.9]);
    builder.box(3.4, 4.2, 0.12, -4.2, 0, 5.03 * side, LOOK.dark);
    builder.box(3, 1.1, 0.12, 3.6, 3.4, 5.03 * side, LOOK.dark);
  }
  builder.box(7, 13, 7, 11.6, -9, 0.6, look);
}

// Red sheds, chimneys and a loading frame on the flank of the knob.
function addKnobSheds(builder, heightAt, level) {
  const brick = { surface: SURFACE.brick, tile: 3, colour: [0.92, 0.64, 0.52] };
  for (const shed of [[KNOB.x + 4, KNOB.z + 49, 15, 6, 8, 0.1], [KNOB.x + 26, KNOB.z + 44, 7, 9, 6, 0.2], [KNOB.x - 20, KNOB.z + 46, 12, 5, 7, -0.3]]) {
    const base = footOf(heightAt, shed[0], shed[1], shed[2] / 2, shed[4] / 2, shed[5], 30);
    builder.moveTo(shed[0], base, shed[1], shed[5]);
    builder.box(shed[2], shed[3] + 16, shed[4], 0, -16, 0, brick);
    builder.box(shed[2] + 0.7, 0.4, shed[4] + 0.7, 0, shed[3], 0, LOOK.rust, 0, true);
    for (let opening = 0; opening < 4; opening += 1) {
      builder.box(1.4, 1.5, 0.1, (opening - 1.5) * shed[2] * 0.22, shed[3] * 0.58, shed[4] / 2 + 0.02, LOOK.dark);
      if (level === 0) {
        continue;
      }
      builder.box(1.4, 1.9, 0.1, (opening - 1.5) * shed[2] * 0.22, shed[3] * 0.5, -shed[4] / 2 - 0.02, LOOK.dark);
    }
    // Two tall chimneys stand side by side, as in the picture from the air.
    for (const place of [0.2, 0.4]) {
      builder.turned(shed[2] * place, 0, [[0.8, shed[3]], [0.55, shed[3] + 9 + place * 5], [0.68, shed[3] + 9.2 + place * 5], [0.68, shed[3] + 10 + place * 5]], 4 + level * 2, brick);
    }
  }
  // The frame like a gate, over the road up to the sheds.
  const base = heightAt(KNOB.x - 26, KNOB.z + 44);
  builder.moveTo(KNOB.x - 26, base, KNOB.z + 44, 0.2);
  for (const side of [-7, 7]) {
    builder.box(2.4, 29, 3, side, -16, 0, brick);
  }
  builder.box(19, 3, 3.4, 0, 9, 0, brick, 0, true);
  addKnobBarn(builder, heightAt);
  addCrags(builder, heightAt, level);
  const masts = [[KNOB.x - 34, KNOB.z + 4, 24], [KNOB.x - 60, KNOB.z + 22, 24], [KNOB.x + 19, KNOB.z + 4, 30]];
  for (const mast of masts.slice(0, 1 + level)) {
    addMast(builder, mast[0], heightAt(mast[0], mast[1]) - 1, mast[1], mast[2], 4.4, 2 + level * 2);
  }
}

// Everything that is only seen from afar.
export async function addFarTown(builder, random, heightAt, breathe, level) {
  for (const row of FAR_ROWS) {
    const turn = -Math.atan2(row.to[1] - row.from[1], row.to[0] - row.from[0]);
    let count = row.count;
    if (level === 0) {
      count = Math.ceil(count / 2);
    }
    const length = Math.hypot(row.to[0] - row.from[0], row.to[1] - row.from[1]) / count;
    for (let index = 0; index < count; index += 1) {
      const share = (index + 0.5) / count;
      const pointX = row.from[0] + (row.to[0] - row.from[0]) * share + (random() - 0.5) * 3;
      const pointZ = row.from[1] + (row.to[1] - row.from[1]) * share + (random() - 0.5) * 4;
      const width = length - 0.6 - random() * random() * 7;
      const plan = { x: pointX, y: footOf(heightAt, pointX, pointZ, width / 2, row.depth / 2, turn, 3.5), z: pointZ, turn: turn + (random() - 0.5) * 0.1, width, depth: row.depth, storeys: row.storeys - (index % 2), roof: "mansard", roofLook: row.look, tint: TINT.grey, detail: 0, ruin: 0.3, chimneys: [[-width * 0.3, 0, 3.2, 3.7, 1.57]] };
      if (level === 0) {
        plan.chimneys = [];
      }
      if (index % 4 === 2) {
        plan.roof = "flat";
        plan.tanks = [[width * 0.2, 0, 1.7, 2.1, "grey"]];
        plan.chimneys = [];
      }
      addHouse(builder, plan, random);
    }
    await breathe();
  }
  addCliffTown(builder, random, heightAt, level);
  await breathe();
  addKnobSheds(builder, heightAt, level);
  // The bank where the wall of the dam meets the rock.
  for (let rock = 0; rock < 12; rock += 1) {
    const pointX = DAM.x - 4 + random() * 9;
    const pointZ = DAM.farZ - 9 + random() * 8;
    builder.moveTo(0, 0, 0);
    builder.rock(pointX, heightAt(pointX, pointZ) - 0.5, pointZ, 1.4 + random() * 3, random() * 6, LOOK.concrete);
  }
}

// Walls for the sides Fishing left open on its own houses, at their own scale.
// A side is open when it doesn't face the start.
export function addHouseBacks(builder, random, pond) {
  for (const house of HOUSE_BACKS) {
    const width = house.width * house.scale;
    const depth = house.depth * house.scale;
    const height = (GROUND_STOREY + house.storeys * UPPER_STOREY + 0.45) * house.scale;
    const cosine = Math.cos(house.turn);
    const sine = Math.sin(house.turn);
    let lowest = Infinity;
    for (const share of [-0.5, 0, 0.5]) {
      lowest = Math.min(lowest, pond.heightAt(house.x + share * width * cosine + (depth / 2) * sine, house.z - share * width * sine + (depth / 2) * cosine));
    }
    builder.moveTo(house.x, lowest + 0.15, house.z, house.turn);
    const halfWidth = width / 2 - 0.03;
    const halfDepth = depth / 2 - 0.03;
    const corners = [[-halfWidth, halfDepth], [halfWidth, halfDepth], [halfWidth, -halfDepth], [-halfWidth, -halfDepth]];
    for (const side of [[1, 1, 0], [2, 0, -1], [3, -1, 0]]) {
      const facingX = side[1] * cosine + side[2] * sine;
      const facingZ = side[2] * cosine - side[1] * sine;
      const middleX = house.x + side[1] * halfWidth * cosine + side[2] * halfDepth * sine;
      const middleZ = house.z - side[1] * halfWidth * sine + side[2] * halfDepth * cosine;
      if (facingX * -middleX + facingZ * (0.2 - middleZ) > 0) {
        continue;
      }
      const wall = makeWall(corners[side[0]], corners[(side[0] + 1) % 4]);
      addPlainSide(builder, wall, { height, storeys: house.storeys, tint: house.tint }, random);
      if (house.gable > 0 && side[0] !== 2) {
        builder.panel([wall.at(0, height, 0), wall.at(wall.length, height, 0), wall.at(wall.length / 2, height + house.gable * house.scale, 0)], LOOK.ledge);
      }
    }
  }
}

// Low walls of old brick with flat stones on top, between the start and the
// town: `path` is a list of [x, z] corners, built in pieces of `pieceLength`.
export function addLowWall(builder, random, path, heightAt, pieceLength) {
  builder.moveTo(0, 0, 0);
  for (let leg = 0; leg < path.length - 1; leg += 1) {
    const length = Math.hypot(path[leg + 1][0] - path[leg][0], path[leg + 1][1] - path[leg][1]);
    const pieces = Math.max(1, Math.round(length / pieceLength));
    const turn = -Math.atan2(path[leg + 1][1] - path[leg][1], path[leg + 1][0] - path[leg][0]);
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = (piece + 0.5) / pieces;
      const pointX = path[leg][0] + (path[leg + 1][0] - path[leg][0]) * share;
      const pointZ = path[leg][1] + (path[leg + 1][1] - path[leg][1]) * share;
      if (random() < 0.12) {
        // A gap where it has fallen.
        for (let brick = 0; brick < 4; brick += 1) {
          builder.rock(pointX + (random() - 0.5) * 2, heightAt(pointX, pointZ), pointZ + (random() - 0.5) * 2, 0.14 + random() * 0.24, random() * 6, LOOK.brick);
        }
        continue;
      }
      const height = 0.72 + random() * 0.18;
      builder.moveTo(pointX, heightAt(pointX, pointZ), pointZ, turn + (random() - 0.5) * 0.03);
      builder.box(length / pieces + 0.04, height + 0.5, 0.36, 0, -0.5, 0, LOOK.brick);
      builder.box(length / pieces - 0.03, 0.13, 0.52, 0, height, (random() - 0.5) * 0.05, LOOK.concrete, 0, true);
      builder.moveTo(0, 0, 0);
    }
  }
}

// Stumps of walls and a heap of rubble at the edge of the town.
export function addRuins(builder, random, heightAt, count) {
  for (const ruin of [[-15, 27, 0.5, 1], [16, 19, -0.3, 0.8], [40, 9, 0.2, 0.9], [-34, 22, 1.2, 1.1]]) {
    builder.moveTo(ruin[0], heightAt(ruin[0], ruin[1]), ruin[1], ruin[2]);
    addStump(builder, [[-3.2, 0.5], [-2.1, 1.9 * ruin[3]], [-0.9, 3.1 * ruin[3]], [0.2, 2.6 * ruin[3]], [1.1, 1.3 * ruin[3]], [2.4, 0.9], [3.1, 0.3]], 0.7);
  }
  builder.moveTo(0, 0, 0);
  for (let rock = 0; rock < count; rock += 1) {
    const heart = [[-15, 27], [16, 19], [40, 9], [-34, 22], [52, -22]][rock % 5];
    const pointX = heart[0] + (random() - 0.5) * 8;
    const pointZ = heart[1] + (random() - 0.5) * 6;
    const size = 0.14 + random() * random() * 0.8;
    let look = LOOK.concrete;
    if (rock % 3 === 0) {
      look = LOOK.brick;
    }
    builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.12, pointZ, size, random() * 6, look);
  }
}

// True close to the church or one of the houses Fishing drew.
export function isByOldHouse(pointX, pointZ, gap) {
  for (const house of HOUSE_BACKS) {
    if (Math.hypot(pointX - house.x, pointZ - house.z) < Math.max(house.width, house.depth) * house.scale * 0.6 + gap) {
      return true;
    }
  }
  return distanceToPath(CHURCH_LINE, pointX, pointZ) < 5 + gap || distanceToPath(FLATS_LINE, pointX, pointZ) < 6.5 + gap;
}

// Stones and bricks lying about in loose heaps: behind the church, where Fishing
// has only grass, and on the bank between the hotel and the water.
export function addLooseStones(builder, random, heightAt, count) {
  const heaps = [[14, -92], [-3, -92], [22, -98], [6, -120], [-30, -100], [48, -100], [104, 14], [112, 32], [118, -8], [122, -30], [112, 50], [125, 40],
    [40, 60], [55, 58], [26, 62], [52, 22], [79, 58], [58, 70], [78, 88], [40, 86], [98, 88], [6, 86], [-9, 41], [62, 22], [96, -64], [78, -80], [72, -94], [92, -98]];
  builder.moveTo(0, 0, 0);
  for (let stone = 0; stone < count; stone += 1) {
    const heap = heaps[stone % heaps.length];
    const spread = random() * random();
    const angle = random() * 6.3;
    const pointX = heap[0] + Math.cos(angle) * spread * 9;
    const pointZ = heap[1] + Math.sin(angle) * spread * 7;
    const size = (0.16 + random() * random() * 0.9) * (1.2 - spread * 0.5);
    let look = { surface: SURFACE.concrete, tile: 6, colour: [0.72, 0.7, 0.64] };
    if (stone % 4 === 1) {
      look = LOOK.brick;
    }
    builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.14, pointZ, size, random() * 6, look);
  }
}

// Bare trunks of dead pines, thin and leaning, along the edges of the woods and
// by the water under the dam.
export function addDeadTrunks(builder, random, heightAt, count) {
  for (let trunk = 0; trunk < count; trunk += 1) {
    // [x, z, spread along x, spread along z] of the four places they stand.
    const stand = [[-88, 34, 12, 14], [-92, -20, 24, 60], [136, 66, 38, 7], [-30, 108, 40, 9]][trunk % 4];
    const pointX = stand[0] + (random() - 0.5) * 2 * stand[2];
    const pointZ = stand[1] + (random() - 0.5) * 2 * stand[3];
    const base = heightAt(pointX, pointZ);
    if (isByHouse(pointX, pointZ, 1) || base < 0.5) {
      continue;
    }
    const height = 7 + random() * 9;
    const lean = random() * random() * 0.42;
    builder.moveTo(pointX, base, pointZ, random() * 6.3);
    builder.tube([[0, -0.5, 0], [lean * height * 0.45, height * 0.5, 0.1], [lean * height, height, random() * 0.5]], [0.2, 0.13, 0.03], 6, LOOK.bark);
  }
}

// Boulders along the water under the dam.
export function addShoreRocks(builder, random, heightAt, basin, count) {
  builder.moveTo(0, 0, 0);
  for (let rock = 0; rock < count; rock += 1) {
    const angle = random() * Math.PI * 2;
    const away = 0.86 + random() * 0.34;
    const pointX = basin.x + Math.cos(angle) * basin.radiusX * away;
    const pointZ = basin.z + Math.sin(angle) * basin.radiusZ * away;
    if (pointX > DAM.x - 24) {
      continue;
    }
    const size = 0.5 + random() * random() * 2.8;
    builder.rock(pointX, heightAt(pointX, pointZ) - size * 0.2, pointZ, size, random() * 6, LOOK.damConcrete);
  }
}

// The top of the long roofs behind the hotel, over its doorstep: pines have
// taken root there.
const REAR_ROOF = heightOfStorey(HOTEL_STOREYS) + 3;

// Where trees grow on the hotel's rear roofs: [x, z, height over the ground at
// its doorstep, size].
export function roofTreePlaces() {
  const places = [];
  for (const spot of [[-31, -30, 0.72], [-26.6, -32.4, 0.95], [-16, -31, 0.8], [-24, -49, 1.05], [-35, -50, 0.85], [-14, -50.6, 0.7]]) {
    const pointX = HOTEL.x + spot[0] * Math.cos(HOTEL.turn) + spot[1] * Math.sin(HOTEL.turn);
    const pointZ = HOTEL.z - spot[0] * Math.sin(HOTEL.turn) + spot[1] * Math.cos(HOTEL.turn);
    places.push([pointX, pointZ, REAR_ROOF, spot[2]]);
  }
  return places;
}

// Where green has taken root high up: on flat roofs, in fallen houses and on the
// hotel. `count` places { x, y, z, size, isTree } on the houses of the town.
export function roofGrowth(random, count, heightAt) {
  const places = [];
  for (let index = 0; index < count; index += 1) {
    const house = TOWN[(index * 5) % TOWN.length];
    const base = footOf(heightAt, house.x, house.z, house.width / 2, house.depth / 2, house.turn);
    let up = heightOfStorey(house.storeys + 1) + 0.1;
    let edge = 0.44;
    if (house.roof === "open") {
      up = up - 2.6;
      edge = 0.4;
    } else if (house.roof === "mansard") {
      up = up + 3.1;
      edge = 0.22;
    }
    const sideX = (random() - 0.5) * 2 * edge * house.width;
    let sideZ = (random() - 0.5) * 2 * edge * house.depth;
    if (index % 3 === 0) {
      // Much of it stands along the parapet, where the dirt gathers.
      sideZ = edge * house.depth * Math.sign(sideZ);
    }
    places.push({
      x: house.x + sideX * Math.cos(house.turn) + sideZ * Math.sin(house.turn), y: base + up, z: house.z - sideX * Math.sin(house.turn) + sideZ * Math.cos(house.turn),
      size: 0.35 + random() * random() * 1.1, isTree: house.roof !== "mansard" && index % 9 === 4,
    });
  }
  return places;
}

// Where ivy hangs on the hotel and the houses behind the start: { x, y, z,
// turn } for each clump, given a random number maker.
export function ivyPlaces(random, count, heightAt) {
  const places = [];
  const walls = [];
  for (const house of TOWN) {
    if (house.near === true) {
      walls.push({ x: house.x, z: house.z, turn: house.turn, halfWidth: house.width / 2, halfDepth: house.depth / 2, height: heightOfStorey(house.storeys + 1), side: Math.floor(random() * 4), from: random() * 0.5 });
      walls.push({ x: house.x, z: house.z, turn: house.turn, halfWidth: house.width / 2, halfDepth: house.depth / 2, height: heightOfStorey(house.storeys + 1), side: Math.floor(random() * 4), from: random() * 0.5 });
    }
  }
  // The hotel's front: its left wing, its cut corner and the block on the right.
  // [along the front, back from it, half its length, how high].
  for (const part of [[-34, -4.6, 7, 15], [-13, -4.6, 3.2, 16], [2.6, 0, 2.6, 13], [22, -9, 6.6, 11]]) {
    const pointX = HOTEL.x + part[0] * Math.cos(HOTEL.turn) + part[1] * Math.sin(HOTEL.turn);
    const pointZ = HOTEL.z - part[0] * Math.sin(HOTEL.turn) + part[1] * Math.cos(HOTEL.turn);
    for (let sheet = 0; sheet < 2; sheet += 1) {
      walls.push({ x: pointX, z: pointZ, turn: HOTEL.turn, halfWidth: part[2], halfDepth: 0, height: part[3], side: 0, from: random() * 0.5 });
    }
  }
  for (let index = 0; index < count; index += 1) {
    const wall = walls[index % walls.length];
    const up = random() * random();
    const share = wall.from + (random() - 0.5) * 0.3 * (1.2 - up) + 0.25;
    const across = Math.max(-0.96, Math.min(0.96, share * 2 - 1));
    let sideX = across * wall.halfWidth;
    let sideZ = wall.halfDepth + 0.18;
    let turn = 0;
    if (wall.side % 2 === 1) {
      sideX = wall.halfWidth + 0.18;
      sideZ = across * wall.halfDepth;
      turn = Math.PI / 2;
    }
    if (wall.side > 1) {
      sideX = -sideX;
      sideZ = -sideZ;
      turn = turn + Math.PI;
    }
    const pointX = wall.x + sideX * Math.cos(wall.turn) + sideZ * Math.sin(wall.turn);
    const pointZ = wall.z - sideX * Math.sin(wall.turn) + sideZ * Math.cos(wall.turn);
    places.push({ x: pointX, y: heightAt(pointX, pointZ) + 0.3 + up * wall.height * 0.95, z: pointZ, turn: turn + wall.turn });
  }
  return places;
}
