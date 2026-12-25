// Explore: what people built round the Mothyards (see mothyards-around.js): the
// dome building on its rock over the lake, the radar station on the dish hill,
// the hut on stilts, the broken road with its lamps, containers and trucks.

import { KIND } from "./mothyards-around-look.js";
import { DISH_HILL } from "./mothyards-around-land.js";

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
  return Math.hypot(pointX - HUT.x, pointZ - HUT.z) < 9 + room;
}

// A radar dish that looks up and aside: a bowl of plates with holes, its struts
// and the feed over it.
function addDish(yard, quality, radius, tilt, isHoled) {
  let sides = 22;
  let rows = 5;
  if (quality === "low") {
    sides = 9;
    rows = 1;
  }
  yard.within([0, 0, 0], [0, tilt, 0], function bowl() {
    const rings = [];
    for (let row = 0; row <= rows; row += 1) {
      const share = 0.08 + 0.92 * row / rows;
      const ring = [];
      for (let side = 0; side < sides; side += 1) {
        const angle = side / sides * Math.PI * 2;
        ring.push([Math.cos(angle) * radius * share, radius * 0.32 * share * share, Math.sin(angle) * radius * share]);
      }
      rings.push(ring);
    }
    let holes = 0;
    if (isHoled) {
      holes = 0.4;
    }
    yard.loft(rings, { kind: KIND.metal, a: 0.55, b: holes, tint: [0.34, 0.36, 0.38] });
    for (let rib = 0; rib < 9; rib += 1) {
      const angle = rib / 9 * Math.PI * 2;
      yard.beam([Math.cos(angle) * radius * 0.1, -radius * 0.05, Math.sin(angle) * radius * 0.1], [Math.cos(angle) * radius, radius * 0.3, Math.sin(angle) * radius], radius * 0.026, DARK);
    }
    for (let leg = 0; leg < 3; leg += 1) {
      const angle = leg / 3 * Math.PI * 2 + 0.4;
      yard.beam([Math.cos(angle) * radius * 0.7, radius * 0.16, Math.sin(angle) * radius * 0.7], [0, radius * 0.72, 0], radius * 0.02, DARK);
    }
    yard.pipe([0, radius * 0.66, 0], [0, radius * 0.8, 0], radius * 0.07, radius * 0.05, 8, DARK, { endCap: true, startCap: true });
    yard.pipe([0, -radius * 0.24, 0], [0, radius * 0.02, 0], radius * 0.14, radius * 0.2, 10, DARK, { startCap: true });
  });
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

// The radar station on the hill (picture 01, and 12 and 18 of the first set):
// steps of concrete and glass blocks with warm lamps, the great dish on its
// drum, a smaller one, and a slotted dome.
function addStation(yard, random, quality) {
  const block = { kind: KIND.concrete, a: 0.7, b: 0.4, tint: [0.62, 0.6, 0.58] };
  // The lowest terrace, wide, with a band of glass.
  yard.box([84, 9, 46], [0, -4, 4], block);
  yard.box([78, 1, 42], [0, 5, 4], DARK_CONCRETE);
  yard.box([62, 6, 34], [-3, 6, 5], { kind: KIND.glass, a: 0.4, b: 0.75 });
  yard.box([67, 1.6, 38], [-3, 12, 5], block);
  yard.box([50, 5.4, 27], [-6, 13.6, 5], BLUE_SHEETS);
  yard.box([54, 1.3, 30], [-6, 19, 5], DARK_CONCRETE);
  yard.box([15, 9, 20], [33, 5.4, 0], block);
  yard.box([19, 13, 15], [-38, -2, 2], block);
  yard.box([21, 1.2, 17], [-38, 11, 2], DARK_CONCRETE);
  for (let column = 0; column < 9; column += 1) {
    yard.beam([-34 + column * 8, -4, -21], [-34 + column * 8, 12.4, -14], 1.6, block);
  }
  // The drum with the great dish.
  yard.pipe([-10, 19, 5], [-10, 27, 5], 9.5, 8.4, 16, block, { endCap: true });
  yard.pipe([-10, 27, 5], [-10, 33, 5], 4.4, 3.2, 10, DARK);
  yard.within([-10, 38, 4], [0.3, -0.24, 0], function great() {
    addDish(yard, quality, 19, 0, true);
  });
  yard.pipe([9, 19, 8], [9, 25, 8], 3, 2.4, 8, DARK);
  yard.within([9, 27.6, 7], [0.9, -0.85, 0], function second() {
    addDish(yard, quality, 9, 0, false);
  });
  // The dome with its slot.
  yard.pipe([25, 14.4, 6], [25, 19, 6], 8.6, 8.6, 16, STEEL);
  const rings = [];
  for (let row = 0; row <= 4; row += 1) {
    const angle = row / 4 * Math.PI / 2;
    const ring = [];
    for (let side = 0; side < 16; side += 1) {
      const round = side / 16 * Math.PI * 2;
      ring.push([25 + Math.cos(round) * Math.max(0.05, Math.cos(angle)) * 8.6, 19 + Math.sin(angle) * 8, 6 + Math.sin(round) * Math.max(0.05, Math.cos(angle)) * 8.6]);
    }
    rings.push(ring);
  }
  yard.loft(rings, STEEL, { looks(ring, step) {
    if (step === 11 || step === 12) {
      return DARK;
    }
    return null;
  } });
  // Masts, vents and lamps.
  for (const mast of [[-34, 12.2, -2, 14], [38, 14.4, 4, 9], [15, 20, 14, 12]]) {
    yard.beam([mast[0], mast[1], mast[2]], [mast[0], mast[1] + mast[3], mast[2]], 0.4, DARK);
  }
  for (let vent = 0; vent < 7; vent += 1) {
    yard.box([2 + random() * 4, 1.4 + random() * 2, 2 + random() * 3], [-28 + random() * 44, 20.2, -4 + random() * 18], RUST, random());
  }
  for (let lamp = 0; lamp < 9; lamp += 1) {
    yard.box([1.3, 0.5, 0.4], [-32 + lamp * 7.6 + random() * 2, 11.2, -12.6], LAMP);
  }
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

// A shipping container with its frame; its door side is rust.
function addContainer(yard, place, turns, tint) {
  yard.within(place, turns, function build() {
    yard.box([2.44, 2.5, 6.06], [0, 0.05, 0], { kind: KIND.corrugated, a: 0.62, tint });
    for (const across of [-1.22, 1.22]) {
      for (const deep of [-3.03, 3.03]) {
        yard.beam([across, 0, deep], [across, 2.6, deep], 0.16, DARK);
      }
      yard.beam([across, 2.58, -3.03], [across, 2.58, 3.03], 0.14, DARK);
      yard.beam([across, 0.06, -3.03], [across, 0.06, 3.03], 0.16, DARK);
    }
    yard.box([2.3, 2.36, 0.06], [0, 0.12, -3.08], RUST);
    for (const bar of [-0.8, -0.25, 0.25, 0.8]) {
      yard.beam([bar, 0.2, -3.15], [bar, 2.4, -3.15], 0.05, STEEL);
    }
  });
}

// An old lorry without its load: cab, bed and wheels.
function addTruck(yard, place, turn, hasLoad) {
  yard.within(place, [turn, 0, 0], function build() {
    const cab = { kind: KIND.metal, a: 0.7, tint: [0.62, 0.62, 0.56] };
    yard.box([2.3, 0.3, 7.4], [0, 0.85, 0.4], DARK);
    const side = [[-3.3, 1], [-3.3, 1.9], [-2.9, 2.9], [-1.5, 2.9], [-1.5, 1]];
    const left = side.map(function put(corner) {
      return [-1.12, corner[1], corner[0]];
    });
    const right = side.map(function put(corner) {
      return [1.12, corner[1], corner[0]];
    });
    yard.loft([left, right], cab, { startCap: true, endCap: true });
    yard.face([[-0.95, 1.95, -3.32], [0.95, 1.95, -3.32], [0.9, 2.75, -3], [-0.9, 2.75, -3]], { kind: KIND.glass, a: 0.3, b: 1 });
    yard.box([2.3, 0.5, 0.3], [0, 0.75, -3.5], RUST);
    for (const across of [-1.05, 1.05]) {
      for (const deep of [-2.4, 1.6, 2.9]) {
        yard.pipe([across - 0.16, 0.52, deep], [across + 0.16, 0.52, deep], 0.54, 0.54, 10, DARK, { startCap: true, endCap: true });
      }
    }
    if (hasLoad) {
      yard.box([2.3, 2.2, 4.8], [0, 1.15, 1.4], { kind: KIND.corrugated, a: 0.6, tint: [0.7, 0.8, 0.8] });
    } else {
      yard.box([2.3, 0.7, 0.1], [0, 1.15, 4], RUST);
      yard.box([0.1, 0.7, 4.8], [-1.1, 1.15, 1.5], RUST);
    }
  });
}

// A street lamp, most of them bent (picture 18 of the first set).
function addLampPost(yard, place, turn, lean) {
  yard.within(place, [turn, lean, lean * 0.6], function build() {
    yard.box([0.7, 0.5, 0.7], [0, -0.25, 0], DARK_CONCRETE);
    yard.pipe([0, 0.2, 0], [0, 7.4, 0], 0.14, 0.08, 6, DARK);
    yard.beam([0, 7.3, 0], [0, 7.8, -1.7], 0.1, DARK);
    yard.box([0.3, 0.14, 0.8], [0, 7.7, -2], STEEL);
  });
}

// The road that ran inland to the pad: broken slabs that tilt, with gaps.
const ROAD = [[-8, 26], [-10, 50], [-14, 76], [-30, 102], [-52, 128], [-74, 154], [-90, 178]];

// How far a place is from the road's middle.
export function awayFromRoad(pointX, pointZ) {
  let nearest = Infinity;
  for (let index = 0; index < ROAD.length - 1; index += 1) {
    const from = ROAD[index];
    const wayX = ROAD[index + 1][0] - from[0];
    const wayZ = ROAD[index + 1][1] - from[1];
    const share = Math.min(1, Math.max(0, ((pointX - from[0]) * wayX + (pointZ - from[1]) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    nearest = Math.min(nearest, Math.hypot(pointX - from[0] - wayX * share, pointZ - from[1] - wayZ * share));
  }
  return nearest;
}

// Lays the road and puts its lamps beside it.
function addRoad(yard, random, quality, ground) {
  let skip = 0.24;
  if (quality === "low") {
    skip = 0.8;
  }
  for (let index = 0; index < ROAD.length - 1; index += 1) {
    const from = ROAD[index];
    const to = ROAD[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const turn = Math.atan2(to[0] - from[0], to[1] - from[1]);
    const count = Math.round(long / 4.2);
    for (let step = 0; step < count; step += 1) {
      for (const lane of [-1, 1]) {
        if (random() < skip) {
          continue;
        }
        const share = (step + 0.5) / count;
        const aside = lane * 1.75 + (random() - 0.5) * 0.5;
        const pointX = from[0] + (to[0] - from[0]) * share + Math.cos(turn) * aside;
        const pointZ = from[1] + (to[1] - from[1]) * share - Math.sin(turn) * aside;
        const height = ground.heightAt(pointX, pointZ);
        const ahead = ground.heightAt(pointX + Math.sin(turn) * 2, pointZ + Math.cos(turn) * 2);
        const behind = ground.heightAt(pointX - Math.sin(turn) * 2, pointZ - Math.cos(turn) * 2);
        // Four corners that have crumbled, each its own way.
        yard.within([pointX, height, pointZ], [turn + (random() - 0.5) * 0.16, -Math.atan2(ahead - behind, 4) + (random() - 0.5) * 0.09, (random() - 0.5) * 0.09], function slab() {
          const outline = [];
          for (const corner of [[-1, -1], [0.1, -1.03], [1, -1], [1.03, 0.2], [1, 1], [-0.2, 1.02], [-1, 1]]) {
            outline.push([corner[0] * (1.62 - random() * random() * 0.8), corner[1] * (2.05 - random() * random() * 1.1)]);
          }
          yard.prism(outline, -0.35, 0.1, DARK_CONCRETE, { kind: KIND.concrete, a: 0.8, b: 0.75, tint: [0.78, 0.74, 0.68] });
        });
      }
    }
    if (index % 2 === 0) {
      const aside = 5;
      const pointX = from[0] + Math.cos(turn) * aside;
      const pointZ = from[1] - Math.sin(turn) * aside;
      addLampPost(yard, [pointX, ground.heightAt(pointX, pointZ), pointZ], turn + Math.PI / 2, (random() - 0.5) * 0.3);
    }
  }
}

// Puts down everything built.
export async function addHouses(yard, random, quality, ground, floors, shadows, breathe) {
  yard.within([DOME_HOUSE.x, DOME_HOUSE.level, DOME_HOUSE.z], [DOME_HOUSE.turn, 0, 0], function house() {
    addDomeHouse(yard, quality, floors);
  }, [1, 1, -1]);
  await breathe();
  const top = ground.heightAt(DISH_HILL[0] + 4, DISH_HILL[1] + 6);
  yard.within([DISH_HILL[0] + 4, top, DISH_HILL[1] + 4], [-0.16, 0, 0], function station() {
    addStation(yard, random, quality);
  }, 1.3);
  yard.within([DISH_HILL[0] - 74, ground.heightAt(DISH_HILL[0] - 74, DISH_HILL[1] - 20), DISH_HILL[1] - 20], [0.1, 0, 0], function office() {
    // The pale office block on the shoulder of the hill (picture 01).
    yard.box([44, 13, 13], [0, -3, 0], { kind: KIND.concrete, a: 0.5, tint: [0.95, 0.93, 0.9] });
    yard.box([42, 5, 13.4], [0, 2.6, 0], { kind: KIND.glass, a: 0.35, b: 0.6 });
    yard.box([46, 0.9, 15], [0, 10, 0], DARK_CONCRETE);
  });
  await breathe();
  const hutHeight = ground.heightAt(HUT.x, HUT.z);
  yard.within([HUT.x, hutHeight, HUT.z], [HUT.turn, 0, 0], function hut() {
    addHut(yard, floors);
  });
  addRoad(yard, random, quality, ground);
  await breathe();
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
  for (const truck of [[-94, 48, 2.6, false], [-43, -8, 0.6, true], [-104, 60, 1.2, false], [104, 96, 2.9, true]]) {
    addTruck(yard, [truck[0], ground.heightAt(truck[0], truck[1]), truck[1]], truck[2], truck[3]);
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
    addLampPost(yard, [post[0], ground.heightAt(post[0], post[1]), post[1]], post[2], post[3]);
  }
  await breathe();
}
