// Explore: what people built round the Mothyards (see mothyards-around.js): the
// dome building on its rock over the lake, the hut on stilts, and where the
// containers, lorries and lamps stand. The station, the launch platform and the road
// have their own files.

import { KIND } from "./mothyards-around-look.js";
import { addPlatform, addShed } from "./mothyards-around-platform.js";
import { SHED, isOnStation } from "./mothyards-around-plan.js";
import { addContainer, addTruck } from "./mothyards-around-props.js";
import { addLampPost, addRoad } from "./mothyards-around-road.js";
import { addStation } from "./mothyards-around-station.js";

const CONCRETE = { kind: KIND.concrete, a: 0.6, b: 0.4, tint: [0.85, 0.81, 0.76] };
const DARK_CONCRETE = { kind: KIND.concrete, a: 0.9, b: 0.4, tint: [0.5, 0.47, 0.44] };
const BLUE_SHEETS = { kind: KIND.corrugated, a: 0.2, tint: [0.6, 0.92, 1.16] };
const RUST_SHEETS = { kind: KIND.corrugated, a: 0.86, tint: [1.05, 0.95, 0.9] };
const GLASS = { kind: KIND.glass, a: 0.35, b: 0.3 };
const RUST = { kind: KIND.metal, a: 0.8, tint: [0.8, 0.66, 0.6] };
const DARK = { kind: KIND.metal, a: 0.7, tint: [0.24, 0.23, 0.24] };
const STEEL = { kind: KIND.metal, a: 0.35, tint: [0.55, 0.56, 0.58] };
const TIMBER = { kind: KIND.metal, a: 0.6, tint: [0.62, 0.54, 0.46] };
const MARK = { kind: KIND.concrete, a: 0.25, tint: [1.5, 1.5, 1.5] };
const LAMP = { kind: KIND.lamp, tint: [1.5, 0.95, 0.42] };

// Where the dome building stands: x, z, the way its front looks.
export const DOME_HOUSE = { x: 146, z: 74, turn: 1.4, level: 17.2 };
const HUT = { x: 92, z: 84, turn: 0.35 };

// Whether a house stands at a place, or `room` metres beside it.
export function isOnHouse(pointX, pointZ, room) {
  const offX = pointX - DOME_HOUSE.x;
  const offZ = pointZ - DOME_HOUSE.z;
  if (Math.abs(offX) < 20 + room && Math.abs(offZ) < 39 + room) {
    return true;
  }
  if (Math.abs(pointX - SHED.x) < 9 + room && Math.abs(pointZ - SHED.z) < 8 + room) {
    return true;
  }
  return Math.hypot(pointX - HUT.x, pointZ - HUT.z) < 9 + room || isOnStation(pointX, pointZ, room);
}

// The dome building (pictures 03 and 10): a dark dome of plates on low walls, and
// a tall block over the lake with a glass front under a blue band, held by
// leaning columns.
function addDomeHouse(yard, quality, floors) {
  let sides = 22;
  let rows = 6;
  if (quality === "low") {
    sides = 9;
    rows = 3;
  }
  // The ground floor, long and low, with a deck round it.
  yard.box([66, 4.4, 27], [2, -4, 0], DARK_CONCRETE);
  yard.box([44, 6.4, 20], [-10, 0.4, 1], { kind: KIND.corrugated, a: 0.3, tint: [0.4, 0.43, 0.48] });
  yard.box([46, 0.9, 22], [-10, 6.6, 1], DARK_CONCRETE);
  // The dome: panels in a grid, some gone, over a dark inside.
  yard.within([-11, 7.4, 1], [0, 0, 0], function dome() {
    const skin = [];
    const under = [];
    for (let row = 0; row <= rows; row += 1) {
      const angle = row / rows * Math.PI / 2;
      const outer = [];
      const inner = [];
      for (let side = 0; side < sides; side += 1) {
        const round = side / sides * Math.PI * 2;
        const flat = Math.max(0.02, Math.cos(angle));
        outer.push([Math.cos(round) * flat * 9.4, Math.sin(angle) * 9.2, Math.sin(round) * flat * 9.4]);
        inner.push([Math.cos(round) * flat * 8.9, Math.sin(angle) * 8.7, Math.sin(round) * flat * 8.9]);
      }
      skin.push(outer);
      under.push(inner);
    }
    yard.loft(skin, { kind: KIND.corrugated, a: 0.4, b: 0.4, tint: [0.36, 0.38, 0.44] });
    yard.loft(under, { kind: KIND.metal, a: 0.8, tint: [0.13, 0.12, 0.13] });
    for (let rib = 0; rib < 13 && quality !== "low"; rib += 1) {
      const round = rib / 13 * Math.PI * 2;
      const line = [[], []];
      for (let row = 0; row <= rows; row += 1) {
        const angle = row / rows * Math.PI / 2;
        for (const side of [0, 1]) {
          const turned = round + (side - 0.5) * 0.045 / Math.max(0.12, Math.cos(angle));
          line[side].push([Math.cos(turned) * Math.cos(angle) * 9.62, Math.sin(angle) * 9.42, Math.sin(turned) * Math.cos(angle) * 9.62]);
        }
      }
      yard.loft(line, DARK, { isOpen: true });
    }
    yard.pipe([0, 9, 0], [0, 10.2, 0], 1.7, 1.5, 10, DARK, { endCap: true });
    yard.pipe([0, -0.9, 0], [0, 0.6, 0], 10.4, 10.2, sides, STEEL);
  });
  // The block on the lake side.
  yard.within([23, 0, 0], [0, 0, 0], function block() {
    const front = 11;
    yard.box([20, 12.4, 19], [0, 0, 0.5], { kind: KIND.corrugated, a: 0.3, tint: [0.42, 0.46, 0.52] });
    yard.box([24, 3.6, 24.6], [0, 11.6, 0], BLUE_SHEETS, 0, 0, 0.012);
    yard.box([25.4, 0.7, 26], [0, 15.1, 0], DARK_CONCRETE, 0, 0, 0.012);
    // Glass on the lake side and at the end, set back under the band.
    yard.face([[-9.6, 6.4, -front + 0.8], [9.6, 6.4, -front + 0.8], [9.6, 11.6, -front - 0.4], [-9.6, 11.6, -front - 0.4]], GLASS);
    yard.face([[10.6, 6.4, -9], [10.6, 6.4, 9], [11.4, 11.6, 9.6], [11.4, 11.6, -9.6]], GLASS);
    yard.face([[-9.6, 1.2, -9.3], [9.6, 1.2, -9.3], [9.6, 5.4, -9.3], [-9.6, 5.4, -9.3]], { kind: KIND.glass, a: 0.12, b: 0.9 });
    yard.box([23, 0.8, 23.4], [0, 5.5, 0], CONCRETE);
    yard.box([23, 1.2, 0.35], [0, 5.5, -11.6], RUST);
    // Leaning columns, wide at the foot.
    for (let column = 0; column < 4; column += 1) {
      const across = -10.4 + column * 6.95;
      yard.within([across, -3.4, -11.4], [0, 0, 0], function lean() {
        const foot = [[-0.95, 0, -2.4], [0.95, 0, -2.4], [0.95, 0, 0.6], [-0.95, 0, 0.6]];
        const head = [[-0.6, 15.6, 0.2], [0.6, 15.6, 0.2], [0.6, 15.6, 1.8], [-0.6, 15.6, 1.8]];
        yard.loft([foot, head], CONCRETE, { endCap: true });
      });
    }
    for (const deep of [-6, 1, 8]) {
      yard.beam([12.8, -3.4, deep], [11.7, 12, deep], 1.5, CONCRETE);
    }
    // Boxes, pipes and a mast on the roof.
    yard.box([6, 2.4, 5], [-5, 15.8, 3], RUST_SHEETS, 0.05);
    yard.box([3.4, 1.7, 7], [3, 15.8, -2], RUST, 0.02);
    yard.box([2.2, 3, 2.2], [7, 15.8, 6], DARK);
    yard.pipe([-10, 16.6, -8], [9, 16.6, -8], 0.42, 0.42, 6, RUST);
    yard.beam([10.4, 15.6, -9.6], [10.4, 25, -9.6], 0.22, DARK);
    yard.beam([10.4, 20, -9.6], [8.4, 23.4, -9.6], 0.1, DARK);
    yard.within([11, 18.6, -9.9], [0.4, 0, 0], function smallDish() {
      addSmallDish(yard, 1.25);
    });
  });
  // The back and the left end: a shed, stairs, tanks, warm lamps under the eaves.
  yard.box([13, 5, 9], [-28, 0.4, 11], RUST_SHEETS, 0.03);
  yard.box([14, 0.5, 10], [-28, 5.4, 11], DARK_CONCRETE, 0.03, 0.05);
  yard.pipe([-36, 0, -6], [-36, 5.2, -6], 2.2, 2.2, 12, RUST, { endCap: true });
  yard.pipe([-36, 0, -1], [-36, 4.4, -1], 2.2, 2.2, 12, STEEL, { endCap: true });
  for (let step = 0; step < 7; step += 1) {
    yard.box([4, 0.36, 0.75], [-2, -3.6 + step * 0.56, -16.4 + step * 0.72], CONCRETE);
  }
  for (const place of [[-24, 5.9, -9.3], [-4, 5.9, -9.3], [12, 10.8, -11.8], [31, 10.8, -11.8]]) {
    yard.box([0.7, 0.22, 0.3], place, LAMP);
  }
  // The roofs that hold one up: the hall, the block, and the deck.
  for (const roof of [[-10, 1, 23, 11, 7.5], [23, 0, 12.7, 13, 15.8], [2, 0, 33, 13.5, 0.4], [-28, 11, 7, 5, 5.8]]) {
    const middle = yard.worldOf([roof[0], roof[4], roof[1]]);
    floors.push({ x: middle[0], z: middle[2], turn: DOME_HOUSE.turn, halfWide: roof[2], halfDeep: roof[3], top: middle[1], isRound: false });
  }
}

// A small dish on a wall or a mast: a red bowl with its feed.
function addSmallDish(yard, radius) {
  const rings = [0.1, 0.6, 1].map(function ringAt(share) {
    const ring = [];
    for (let side = 0; side < 10; side += 1) {
      const angle = side / 10 * Math.PI * 2;
      ring.push([Math.cos(angle) * radius * share, Math.sin(angle) * radius * share, -radius * 0.4 * share * share]);
    }
    return ring;
  });
  yard.loft(rings, { kind: KIND.metal, a: 0.4, tint: [1.2, 0.55, 0.42] });
  yard.beam([0, 0, 0], [0, 0, -radius * 0.9], 0.08, DARK);
}

// The hut on stilts by the lake (picture 14 of the first set).
function addHut(yard, floors) {
  yard.box([8.4, 0.34, 7], [0, 2.7, 0], TIMBER);
  for (const post of [[-3.8, -3], [3.8, -3], [-3.8, 3], [3.8, 3], [0, -3], [0, 3]]) {
    yard.beam([post[0], -1.6, post[1]], [post[0], 2.8, post[1]], 0.26, TIMBER);
  }
  yard.beam([-3.8, 0, -3], [0, 2.6, -3], 0.16, TIMBER);
  yard.beam([3.8, 0, -3], [0, 2.6, -3], 0.16, TIMBER);
  // Walls with a door and a window, a roof that slopes, and the room inside.
  const wall = { kind: KIND.corrugated, a: 0.55, tint: [0.82, 0.82, 0.8] };
  yard.box([0.12, 2.6, 4.4], [-1.9, 3, 0.6], wall);
  yard.box([0.12, 2.6, 4.4], [3.4, 3, 0.6], wall);
  yard.box([5.3, 2.6, 0.12], [0.75, 3, 2.8], wall);
  yard.box([1.5, 2.6, 0.12], [-1.15, 3, -1.6], wall);
  yard.box([2.6, 2.6, 0.12], [2.1, 3, -1.6], wall);
  yard.box([1.2, 0.5, 0.12], [0.2, 5.1, -1.6], wall);
  yard.face([[1.3, 4.1, -1.7], [2.9, 4.1, -1.7], [2.9, 5.1, -1.7], [1.3, 5.1, -1.7]], { kind: KIND.glass, a: 0.6, b: 0 });
  yard.box([6.4, 0.16, 5.6], [0.75, 5.7, 0.5], RUST_SHEETS, 0, 0.06);
  // Rails, stairs, a barrel, the mast with a red dish.
  for (const rail of [[-4.1, -3.4, -4.1, 3.4], [-4.1, 3.4, 4.1, 3.4], [-4.1, -3.4, -1.4, -3.4], [1.2, -3.4, 4.1, -3.4]]) {
    yard.beam([rail[0], 4, rail[1]], [rail[2], 4, rail[3]], 0.08, STEEL);
    yard.beam([rail[0], 3.5, rail[1]], [rail[2], 3.5, rail[3]], 0.06, STEEL);
    yard.beam([rail[0], 2.8, rail[1]], [rail[0], 4, rail[1]], 0.08, STEEL);
  }
  for (let step = 0; step < 10; step += 1) {
    yard.box([2.4, 0.08, 0.36], [-0.1, 2.7 - step * 0.3, -3.7 - step * 0.36], TIMBER);
  }
  for (const side of [-1.3, 1.1]) {
    yard.beam([side, 2.8, -3.5], [side, -0.4, -7.4], 0.14, TIMBER);
    yard.beam([side, 3.8, -3.5], [side, 0.6, -7.4], 0.07, STEEL);
  }
  yard.pipe([-3, 2.9, 2.2], [-3, 3.9, 2.2], 0.36, 0.36, 10, RUST, { endCap: true });
  yard.beam([3.3, 5.6, 2.4], [3.3, 9.4, 2.4], 0.1, DARK);
  yard.within([3.3, 8.6, 2.2], [-0.5, 0.2, 0], function dish() {
    addSmallDish(yard, 0.75);
  });
  const middle = yard.worldOf([0, 3.04, 0]);
  floors.push({ x: middle[0], z: middle[2], turn: HUT.turn, halfWide: 4.2, halfDeep: 3.5, top: middle[1], isRound: false });
  const roof = yard.worldOf([0.75, 5.9, 0.5]);
  floors.push({ x: roof[0], z: roof[2], turn: HUT.turn, halfWide: 3.2, halfDeep: 2.8, top: roof[1], isRound: false });
}

// Puts down everything built.
export async function addHouses(yard, random, quality, ground, floors, shadows, breathe) {
  yard.within([DOME_HOUSE.x, DOME_HOUSE.level, DOME_HOUSE.z], [DOME_HOUSE.turn, 0, 0], function house() {
    addDomeHouse(yard, quality, floors);
  }, [1, 1, -1]);
  await breathe();
  await addStation(yard, random, quality, ground, floors, breathe);
  await addPlatform(yard, random, quality, breathe);
  addShed(yard, quality, ground.heightAt(SHED.x, SHED.z) + 0.1, floors);
  const hutHeight = ground.heightAt(HUT.x, HUT.z);
  yard.within([HUT.x, hutHeight, HUT.z], [HUT.turn, 0, 0], function hut() {
    addHut(yard, floors);
  });
  await addRoad(yard, random, quality, ground, breathe);
  const containers = [
    [-102, 84, 0.7, 0.05, 0.1, [0.5, 0.44, 0.42]], [-88, 62, 1.9, 0, 0, [0.62, 0.74, 0.76]], [-92, 71, 1.6, 0.02, 0, [0.95, 0.6, 0.5]], [-58, 0, 0.3, 0, 0.04, [0.6, 0.72, 0.7]], [-86, 34, 2.4, 0, 0, [1.05, 0.98, 0.92]],
    [-50, -34, 1.1, 0.06, -0.05, [0.72, 0.62, 0.55]], [-90, -84, 0.5, 0, 0, [0.55, 0.65, 0.75]], [70, 104, 0.9, 0, 0, [0.95, 0.62, 0.5]], [116, 92, 1.7, 0, 0, [0.6, 0.72, 0.76]],
  ];
  containers.forEach(function put(row, index) {
    if (quality === "low" && index > 4) {
      return;
    }
    const height = ground.heightAt(row[0], row[1]);
    addContainer(yard, [row[0], height - 0.12, row[1]], [row[2], row[3], row[4]], row[5]);
    shadows.push([row[0] - 0.8, row[1] - 0.6, 3.6, 0.55]);
    floors.push({ x: row[0], z: row[1], turn: row[2], halfWide: 1.2, halfDeep: 3, top: height + 2.5, isRound: false });
  });
  for (const truck of [[-94, 48, 2.6, null], [-43, -8, 0.6, { tint: [0.7, 0.8, 0.8], rusty: 0.5 }], [-104, 60, 1.2, null], [104, 96, 2.9, { tint: [0.7, 0.8, 0.8], rusty: 0.5 }], [-2, 178, 2.2, { tint: [0.92, 0.9, 0.86], rusty: 0.4 }], [-78, 172, 0.5, null]]) {
    addTruck(yard, [truck[0], ground.heightAt(truck[0], truck[1]), truck[1]], truck[2], truck[3], quality === "low");
    shadows.push([truck[0], truck[1], 3.4, 0.55]);
  }
  // White sheets on the dirt, a retaining wall, lamp posts by the lake.
  for (const sheet of [[-86, 98, 0.5], [-55, 50, 1.2], [-28, 40, 0.2]]) {
    yard.box([2.6, 0.05, 1.5], [sheet[0], ground.heightAt(sheet[0], sheet[1]) + 0.05, sheet[1]], MARK, sheet[2]);
  }
  for (let part = 0; part < 7; part += 1) {
    const pointX = 66 + part * 5.6;
    const pointZ = 68 + part * 1.2;
    yard.box([5.7, 3.4 - (part % 3) * 0.3, 0.7], [pointX, ground.heightAt(pointX, pointZ) - 1.4, pointZ], CONCRETE, -0.21, 0.04);
  }
  for (const post of [[30, 14, 0.4, 0.05], [62, 42, 1.2, -0.09], [116, 46, 2, 0.02], [-22, 12, 4, 0.1]]) {
    addLampPost(yard, 5, [post[0], ground.heightAt(post[0], post[1]), post[1]], post[2], post[3]);
  }
  await breathe();
}
