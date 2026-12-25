// Explore: the colony ship that never left, and the two ruined launch towers
// beside it (see mothyards-around.js). After pictures 01 and 02: two great balls
// on a stem, folded truss arms with bunches of engines, a white block, a column
// of containers between two white shuttles, and legs on a round planted pad.
//
// The ship's own frame: y up from the pad, its front looks to -z.

import { KIND } from "./mothyards-around-look.js";
import { fractalNoise } from "../../fishing/scene-terrain.js";

// Where the ship stands, and which way it looks.
export const SHIP = { x: -152, z: 306, turn: -0.36, size: 1.34 };
const WHITE = { kind: KIND.metal, a: 0.19, tint: [1.4, 1.46, 1.5] };
const WHITE_PLATES = { kind: KIND.concrete, a: 0.35, tint: [1.46, 1.48, 1.5] };
const BALL = { kind: KIND.ball, tint: [1.5, 1.5, 1.5] };
const NOSE = { kind: KIND.concrete, a: 0.6, tint: [0.14, 0.14, 0.17] };
const RUST = { kind: KIND.metal, a: 0.75, tint: [0.86, 0.72, 0.68] };
const DARK = { kind: KIND.metal, a: 0.7, tint: [0.28, 0.26, 0.27] };
const TOWER = { kind: KIND.metal, a: 0.55, tint: [0.62, 0.5, 0.5] };
const TOWER_LATTICE = { kind: KIND.lattice, a: 0.2, b: 0.85, c: 0.45, tint: [0.86, 0.64, 0.6] };
const WHITE_LATTICE = { kind: KIND.lattice, a: 0.13, b: 0.05, c: 0.4, tint: [1.4, 1.42, 1.45] };
const CONCRETE = { kind: KIND.concrete, a: 0.6, b: 0.5, tint: [0.72, 0.7, 0.68] };

// Whether the pad, its towers or the platform stand at a place.
export function isOnPad(pointX, pointZ, room) {
  const offX = pointX - SHIP.x;
  const offZ = pointZ - SHIP.z;
  const across = offX * Math.cos(SHIP.turn) - offZ * Math.sin(SHIP.turn);
  const along = offX * Math.sin(SHIP.turn) + offZ * Math.cos(SHIP.turn);
  return Math.abs(across) < 122 * SHIP.size + room && along > -90 * SHIP.size - room && along < 50 * SHIP.size + room;
}

// How fine things are, by quality.
function detailFor(quality) {
  if (quality === "low") {
    return { sides: 9, bells: 5, isPoor: true, arms: 7 };
  }
  if (quality === "medium") {
    return { sides: 18, bells: 8, isPoor: false, arms: 24 };
  }
  return { sides: 30, bells: 14, isPoor: false, arms: 44 };
}

// A level ring of corners round (x, y, z).
function ringAt(sides, radius, pointX, height, pointZ, wide = 1) {
  const ring = [];
  for (let side = 0; side < sides; side += 1) {
    const angle = (side / sides) * Math.PI * 2;
    ring.push([pointX + Math.cos(angle) * radius * wide, height, pointZ + Math.sin(angle) * radius]);
  }
  return ring;
}

// A thing turned on a lathe: `rows` of [height, radius] round (x, z).
function addTurned(yard, sides, rows, pointX, pointZ, look, options = {}) {
  yard.loft(rows.map(function toRing(row) {
    return ringAt(sides, row[1], pointX, row[0], pointZ);
  }), look, options);
}

// An engine bell: a cone with a dark inside, its wide mouth at `mouth`.
function addBell(yard, sides, root, mouth, radius, look = RUST) {
  const half = [0, 1, 2].map(function between(axis) {
    return root[axis] + (mouth[axis] - root[axis]) * 0.45;
  });
  yard.pipe(root, half, radius * 0.36, radius * 0.66, sides, look);
  yard.pipe(half, mouth, radius * 0.66, radius, sides, look);
  yard.pipe(mouth, half, radius * 0.94, radius * 0.3, sides, DARK, { endCap: true });
}

// One of the two balls, with its spikes and the open steel cup under it.
function addBall(yard, detail, height, radius, turn) {
  yard.within([0, height, 0], [turn, 0.1, -0.14], function ball() {
    const rings = [];
    const rows = Math.round(detail.sides * 0.6);
    for (let row = 0; row <= rows; row += 1) {
      const angle = (row / rows) * Math.PI;
      rings.push(ringAt(detail.sides, Math.max(0.05, Math.sin(angle) * radius), 0, -Math.cos(angle) * radius, 0));
    }
    // The shader paints its cap, its sickle and its rust from the way out.
    yard.loft(rings, BALL, { placeAt(place) {
      return [place[0] / radius, place[1] / radius];
    } });
    for (let spike = 0; spike < detail.bells; spike += 1) {
      const angle = spike / detail.bells * Math.PI * 2 + 0.3;
      const level = Math.sin(spike * 2.3) * 0.4;
      const flat = Math.sqrt(1 - level * level);
      yard.beam([Math.cos(angle) * flat * radius * 0.98, level * radius, Math.sin(angle) * flat * radius * 0.98], [Math.cos(angle) * flat * radius * 1.16, level * radius * 1.1, Math.sin(angle) * flat * radius * 1.16], 0.7, WHITE);
    }
    addTurned(yard, detail.sides, [[-radius * 1.02, radius * 0.34], [-radius * 0.86, radius * 0.6], [-radius * 0.56, radius * 0.87]], 0, 0, WHITE_LATTICE);
  });
}

// A shuttle that hangs upright at the ship's side: white, with a black nose,
// a fin and rust-edged delta wings low down.
function addShuttle(yard, detail, side) {
  yard.within([side * 16.5, 25, -4], [side * -0.12, 0, side * 0.03], function shuttle() {
    const sides = Math.max(8, Math.round(detail.sides * 0.6));
    const rows = [[0, 5.4], [2, 6.7], [14, 6.9], [30, 6.9], [38, 6.5], [44, 5.4], [48, 4.2], [51, 3], [53.4, 1.8], [55.4, 0.1]];
    yard.loft(rows.map(function toRing(row) {
      return ringAt(sides, row[1], 0, row[0], 0, 0.92);
    }), WHITE, { startCap: true, looks(ring, step) {
      // Black tiles round the nose and the cockpit, a rusty band at the tail.
      const isFront = Math.sin((step + 0.5) / sides * Math.PI * 2) < -0.25;
      if (ring > 6 || (ring === 5 && isFront)) {
        return NOSE;
      }
      if (ring === 0 || (ring === 2 && !isFront)) {
        return RUST;
      }
      return null;
    } });
    // Wings: a white plate with a broad rusty rim, open flaps at the foot.
    for (const way of [-1, 1]) {
      const outline = [[0, 41], [way * 7.2, 31], [way * 11.4, 11], [way * 15.4, 1], [way * 14.6, -3], [way * 5, -2]];
      const front = outline.map(function put(place) {
        return [place[0], place[1], -2.4];
      });
      const back = outline.map(function put(place) {
        return [place[0], place[1], -0.7];
      });
      yard.fan(front, WHITE);
      yard.fan(back, WHITE);
      yard.loft([front, back], RUST);
      for (const deep of [-2.55, -0.55]) {
        yard.loft([outline.slice(1, 5).map(function rim(place) {
          return [place[0], place[1], deep];
        }), outline.slice(1, 5).map(function rim(place) {
          return [place[0] - way * 2.3, place[1] - 0.8, deep];
        })], RUST, { isOpen: true });
      }
      yard.pipe([way * 4.6, 1, 4.6], [way * 4.4, 16, 5.2], 2.1, 1.2, 6, WHITE_PLATES, { endCap: true });
    }
    yard.face([[-0.3, 0, 6], [-0.3, 19, 6], [-0.3, 3, 14], [-0.3, -1, 14]], WHITE);
    yard.face([[0.3, 0, 6], [0.3, 19, 6], [0.3, 3, 14], [0.3, -1, 14]], WHITE);
    for (const bell of [[-2.7, -1.8], [2.7, -1.8], [0, 2.7]]) {
      addBell(yard, detail.bells, [bell[0], 0, bell[1]], [bell[0], -5.4, bell[1]], 2.8, DARK);
    }
  });
}

// The folded arm on one side: white trusswork that carries a bunch of engines.
function addArm(yard, detail, side) {
  const white = WHITE;
  const outer = side * 41;
  for (const deep of [-7, 7]) {
    // Two booms with a truss between them.
    yard.beam([side * 9, 122, deep * 0.6], [outer, 100, deep], 2.7, white);
    yard.beam([side * 9, 108, deep * 0.6], [outer, 92, deep], 2.3, white);
    yard.beam([side * 6, 134, deep * 0.4], [side * 26, 113, deep * 0.9], 2.4, white);
    for (let part = 0; part < 5; part += 1) {
      const near = part / 5;
      const far = (part + 1) / 5;
      const reach = side * 9 + (outer - side * 9) * near;
      const next = side * 9 + (outer - side * 9) * far;
      yard.beam([reach, 122 - 22 * near, deep * (0.6 + 0.4 * near)], [next, 108 - 16 * far, deep * (0.6 + 0.4 * far)], 1.5, white);
      yard.beam([next, 122 - 22 * far, deep * (0.6 + 0.4 * far)], [next, 108 - 16 * far, deep * (0.6 + 0.4 * far)], 1.3, white);
    }
  }
  yard.face([[side * 9, 122, -4], [outer, 100, -7], [outer, 100, 7], [side * 9, 122, 4]], WHITE_LATTICE);
  yard.box([15, 6, 18], [side * 36, 92.5, 0], WHITE_PLATES, 0, 0, side * -0.3);
  const places = [[29, -7], [37, -7], [44, -5], [30, 1], [44, 3], [37, 8]];
  for (let index = 0; index < places.length; index += 1) {
    if (detail.isPoor && index > 2) {
      continue;
    }
    const place = places[index];
    addBell(yard, detail.bells, [side * place[0], 94 - (place[0] - 29) * 0.3, place[1]], [side * (place[0] + 2.4), 83 - (place[0] - 29) * 0.2, place[1] * 1.35], 4.7);
  }
}

// The whole ship on its pad.
function addShip(yard, detail, random) {
  // The pad, planted at its rim, with steps.
  addTurned(yard, detail.sides, [[-7, 47], [2.2, 45], [2.2, 41], [4.6, 40]], 0, 0, CONCRETE);
  yard.fan(ringAt(detail.sides, 40, 0, 4.6, 0), { kind: KIND.concrete, a: 0.6, b: 1, tint: [0.7, 0.68, 0.64] });
  // Legs: bent struts with feet.
  for (let leg = 0; leg < 6; leg += 1) {
    const angle = leg / 6 * Math.PI * 2 + 0.5;
    const outX = Math.cos(angle);
    const outZ = Math.sin(angle);
    yard.beam([outX * 6, 40, outZ * 6], [outX * 15, 23, outZ * 14], 3.2, WHITE);
    yard.beam([outX * 15, 24, outZ * 14], [outX * 19, 5, outZ * 18], 2.6, WHITE_PLATES);
    yard.beam([outX * 7, 14, outZ * 7], [outX * 16, 18, outZ * 15], 1.4, RUST);
    yard.box([7, 1.8, 7], [outX * 19.5, 4.4, outZ * 18.5], WHITE_PLATES, -angle);
  }
  // The stem: engines at its foot, tanks, ring frames.
  addTurned(yard, detail.sides, [[13, 7], [18, 9.4], [30, 9.6], [33, 7.4], [50, 8]], 0, 0, WHITE_PLATES, { startCap: true });
  for (let bell = 0; bell < 5; bell += 1) {
    const angle = bell / 5 * Math.PI * 2;
    addBell(yard, detail.bells, [Math.cos(angle) * 4, 15, Math.sin(angle) * 4], [Math.cos(angle) * 5.4, 6.4, Math.sin(angle) * 5.4], 2.9);
  }
  for (let tank = 0; tank < 4; tank += 1) {
    const angle = tank / 4 * Math.PI * 2 + 0.78;
    addTurned(yard, detail.bells, [[24, 0.4], [26, 3], [47, 3], [50, 0.4]], Math.cos(angle) * 9, Math.sin(angle) * 9, WHITE);
  }
  // The column of containers: a grid of small boxes in blue, teal, white, rust.
  const colours = [[0.42, 0.66, 0.95], [0.38, 0.86, 0.9], [1.15, 1.2, 1.22], [0.9, 0.55, 0.42], [0.55, 0.62, 0.7]];
  yard.box([13, 32, 13], [0, 50, 0], DARK);
  const rows = 8;
  for (let face = 0; face < 4; face += 1) {
    if (detail.isPoor && face === 2) {
      continue;
    }
    yard.within([0, 50, 0], [face * Math.PI / 2, 0, 0], function side() {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          if (random() < 0.1) {
            continue;
          }
          const out = 6.6 + random() * 1.5;
          const left = (column - 1.5) * 4.4 + 0.25;
          const low = row * 4 + 0.3;
          const look = { kind: KIND.metal, a: 0.12 + random() * 0.3, tint: colours[Math.floor(random() * colours.length)] };
          yard.face([[left, low, -out], [left + 3.9, low, -out], [left + 3.9, low + 3.4, -out], [left, low + 3.4, -out]], look);
          yard.face([[left, low + 3.4, -out], [left + 3.9, low + 3.4, -out], [left + 3.9, low + 3.4, -6.4], [left, low + 3.4, -6.4]], look);
          yard.face([[left, low, -out], [left, low + 3.4, -out], [left, low + 3.4, -6.4], [left, low, -6.4]], look);
          yard.face([[left + 3.9, low, -out], [left + 3.9, low + 3.4, -out], [left + 3.9, low + 3.4, -6.4], [left + 3.9, low, -6.4]], look);
        }
      }
    });
  }
  addShuttle(yard, detail, -1);
  addShuttle(yard, detail, 1);
  // The white block with its corner posts and pipes.
  yard.box([27, 13, 20], [0, 84, 0], WHITE_PLATES);
  yard.box([22, 9, 23], [0, 86, 0], WHITE);
  yard.box([19, 10, 16], [0, 97, 0], WHITE_PLATES);
  for (const side of [-1, 1]) {
    for (const deep of [-1, 1]) {
      yard.beam([side * 13.6, 80, deep * 10], [side * 13.6, 100, deep * 10], 2, RUST);
      yard.beam([side * 9, 107, deep * 7], [side * 6, 134, deep * 5], 1.5, WHITE);
    }
    addArm(yard, detail, side);
  }
  // Six great engines, two by three, under the balls, before and behind.
  yard.box([11, 32, 11], [0, 104, 0], RUST);
  for (const deep of [-1, 1]) {
    if (detail.isPoor && deep > 0) {
      continue;
    }
    for (let row = 0; row < 3; row += 1) {
      for (const side of [-1, 1]) {
        addBell(yard, detail.bells + 2, [side * 4.6, 112 + row * 9.6, deep * 4], [side * 6.6, 110.6 + row * 9.4, deep * 13.5], 6, { kind: KIND.metal, a: 0.5, tint: [0.5, 0.46, 0.5] });
      }
    }
  }
  addTurned(yard, detail.sides, [[134, 5], [137, 8.5], [141, 4.4], [146, 6]], 0, 0, WHITE);
  addBall(yard, detail, 158, 19, 0.12);
  yard.pipe([0, 174, 0], [1, 182, 0], 5.5, 5.5, detail.bells, DARK);
  addBall(yard, detail, 189, 17.6, -0.16);
}

// A ruined launch tower, `high` metres: a leaning shaft of plates and open steel,
// torn arms on the ship's side (+x of its own frame), a splayed concrete leg on
// the other, and a heavy foot.
function addTower(yard, detail, random, high) {
  yard.box([58, 9, 50], [0, -6, 0], CONCRETE);
  yard.box([30, 13, 28], [2, 3, 0], CONCRETE);
  yard.within([0, 12, 0], [0, 0, -0.045], function shaft() {
    const half = 7;
    // The shell: three plated bays and open steel by turns, with a ragged top.
    const bays = Math.round(high / 12);
    for (let bay = 0; bay < bays; bay += 1) {
      const low = bay * 12;
      const top = low + 12;
      const lean = bay / bays;
      const reach = half * (1 - 0.18 * lean);
      for (let side = 0; side < 4; side += 1) {
        const angle = side * Math.PI / 2;
        const isPlated = (bay * 3 + side * 5) % 7 < 2 && bay < bays - 1;
        let look = TOWER_LATTICE;
        if (isPlated) {
          look = TOWER;
        }
        yard.within([0, 0, 0], [angle, 0, 0], function wall() {
          yard.face([[-reach, low, -reach], [reach, low, -reach], [reach, top, -reach], [-reach, top, -reach]], look);
        });
      }
      yard.box([reach * 2.5, 0.8, reach * 2.5], [0, top - 0.4, 0], TOWER);
    }
    // Corner posts and the shaft for the lift inside.
    for (const place of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      yard.beam([place[0] * 7.2, -4, place[1] * 7.2], [place[0] * 5.6, high * (0.9 + random() * 0.2), place[1] * 5.6], 1.4, TOWER);
    }
    yard.box([6, high * 0.96, 6], [-1, 0, 0], { kind: KIND.metal, a: 0.85, tint: [0.36, 0.31, 0.31] });
    // A hood of plates at the top.
    yard.box([11, 8, 10], [-2.4, high - 9, 1], TOWER, 0.05, 0, 0.09);
    yard.beam([-6, high - 2, 0], [10, high + 5, 3], 0.9, TOWER);
    yard.beam([10, high + 5, 3], [15, high - 2, 4], 0.5, TOWER);
    // Torn arms: beams that jut out, bend and hang.
    for (let arm = 0; arm < detail.arms; arm += 1) {
      const level = 16 + (high - 22) * (arm + random() * 0.7) / detail.arms;
      const deep = (random() - 0.5) * 14;
      const reach = 4 + Math.pow(random(), 1.5) * 27;
      const start = [6.5, level, deep];
      const bend = [6.5 + reach * 0.62, level + (random() - 0.35) * 5, deep + (random() - 0.5) * 3];
      const end = [6.5 + reach, level + 2 - random() * random() * 16, deep + (random() - 0.5) * 6];
      const thick = 0.8 + random() * 0.8;
      yard.beam(start, bend, thick, TOWER);
      yard.beam(bend, end, thick, TOWER);
      if (arm % 3 === 0 && !detail.isPoor) {
        yard.face([[start[0], level + 2.6, deep], bend, [bend[0], bend[1] - 2.4, bend[2]], [start[0], level - 0.4, deep]], TOWER_LATTICE);
        yard.beam([start[0], level + 3.2, deep], end, 0.35, TOWER);
      }
      if (arm % 4 === 1) {
        yard.box([3.5 + random() * 4, 0.5, 4 + random() * 4], [6 + reach * 0.4, level, deep], TOWER, random(), (random() - 0.5) * 0.3, (random() - 0.5) * 0.5);
      }
    }
  });
  // The leg that braces it, a trestle and open stairs round the foot.
  yard.within([-7, 12, 0], [0, 0, 0], function brace() {
    const outline = [[0, 58], [0, 46], [-24, -8], [-36, -8], [-34, -2], [-4, 58]];
    const front = outline.map(function put(place) {
      return [place[0], place[1], -5.5];
    });
    const back = outline.map(function put(place) {
      return [place[0], place[1], 5.5];
    });
    yard.loft([front, back], { kind: KIND.concrete, a: 0.9, tint: [0.62, 0.6, 0.62] });
    // The outline is hollow at its heel, so its sides are laid in two pieces.
    for (const side of [front, back]) {
      yard.face([side[0], side[1], side[2], side[4]], { kind: KIND.concrete, a: 0.9, tint: [0.6, 0.58, 0.6] });
      yard.face([side[0], side[4], side[5]], { kind: KIND.concrete, a: 0.9, tint: [0.6, 0.58, 0.6] });
      yard.face([side[2], side[3], side[4]], { kind: KIND.concrete, a: 0.9, tint: [0.6, 0.58, 0.6] });
    }
  });
  for (const deep of [-20, 20]) {
    yard.face([[-36, 2, deep], [36, 2, deep], [26, 20, deep], [-26, 20, deep]], TOWER_LATTICE);
    yard.beam([-28, 20, deep], [28, 20, deep], 1.3, TOWER);
    yard.beam([-38, 2, deep], [-26, 20, deep], 1.3, TOWER);
    yard.beam([38, 2, deep], [26, 20, deep], 1.3, TOWER);
    yard.beam([20, 20, deep], [7, 54, deep * 0.35], 1.4, TOWER);
    yard.beam([-14, 20, deep], [-7, 54, deep * 0.35], 1.4, TOWER);
  }
  yard.face([[-26, 20, -20], [26, 20, -20], [26, 20, 20], [-26, 20, 20]], TOWER_LATTICE);
}

// The long platform before the ship: a concrete wall with pylons, a deck, and
// great pipes along its foot (picture 02).
function addPlatform(yard, detail, random) {
  let count = 15;
  if (detail.isPoor) {
    count = 8;
  }
  const long = 236;
  const step = long / count;
  yard.box([long, 2.6, 16], [0, 7, 0], CONCRETE);
  yard.box([long, 1.2, 1], [0, 9.6, -7.6], CONCRETE);
  // Its walls and pylons go deep, as the land falls away under them.
  yard.box([long, 23, 3], [0, -16, 5], { kind: KIND.concrete, a: 0.9, tint: [0.4, 0.39, 0.38] });
  for (let index = 0; index <= count; index += 1) {
    const across = -long / 2 + index * step;
    const high = 13 + fractalNoise(index * 1.7, 3, 77, 1) * 3.4;
    yard.box([4.4, high + 14, 5], [across, -16, -7], { kind: KIND.concrete, a: 0.85, tint: [0.62, 0.6, 0.57] }, 0, 0.02);
    if (index < count && index % 3 !== 2) {
      yard.beam([across, 5.4, -8.6], [across + step, 5.4, -8.6], 1, RUST);
      yard.face([[across + 2, 0.4, -6], [across + step - 2, 0.4, -6], [across + step - 2, 5.6, -6], [across + 2, 5.6, -6]], { kind: KIND.lattice, a: 0.1, b: 0.8, c: 0.5, tint: [0.7, 0.6, 0.55] });
    }
  }
  for (const pipe of [[-116, 20, 1.9, -11.5], [-40, 84, 1.5, -14], [22, 117, 2.1, -11.8]]) {
    yard.pipe([pipe[0], 1.6 + random(), pipe[3]], [pipe[1], 1.6, pipe[3]], pipe[2], pipe[2], detail.bells, { kind: KIND.concrete, a: 1, tint: [0.62, 0.62, 0.6] });
    yard.pipe([pipe[1], 1.6, pipe[3]], [pipe[1], 9, pipe[3] + 3], pipe[2], pipe[2], detail.bells, RUST);
  }
}

// Puts down the ship, its towers and the platform.
export async function addLaunchPad(yard, random, quality, ground, breathe) {
  const detail = detailFor(quality);
  const foot = ground.heightAt(SHIP.x, SHIP.z);
  yard.within([SHIP.x, foot, SHIP.z], [SHIP.turn, 0, 0], function pad() {
    addShip(yard, detail, random);
  }, SHIP.size);
  await breathe();
  // One tower on each side; their arms reach for the ship.
  for (const side of [-1, 1]) {
    const across = side * 88 * SHIP.size;
    const pointX = SHIP.x + Math.cos(SHIP.turn) * across;
    const pointZ = SHIP.z - Math.sin(SHIP.turn) * across;
    let turn = SHIP.turn;
    let high = 124;
    if (side > 0) {
      turn += Math.PI;
      high = 117;
    }
    yard.within([pointX, foot - 1, pointZ], [turn, 0, 0], function tower() {
      addTower(yard, detail, random, high);
    }, SHIP.size);
    await breathe();
  }
  const outX = -Math.sin(SHIP.turn) * -72 * SHIP.size;
  const outZ = -Math.cos(SHIP.turn) * 72 * SHIP.size;
  yard.within([SHIP.x - outX, foot - 2, SHIP.z + outZ], [SHIP.turn, 0, 0], function platform() {
    addPlatform(yard, detail, random);
  }, SHIP.size);
  await breathe();
}
