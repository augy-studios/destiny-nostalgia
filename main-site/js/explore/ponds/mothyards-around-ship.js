// Explore: the colony ship that never left, and the two ruined launch towers
// beside it (see mothyards-around.js): two great balls on a stem, a white block, a
// column of containers between two shuttles, and jointed legs on a planted pad. It
// is lopsided: a big bunch of rusty engine bells hangs out on one side, and on the
// other a tangle of pipes and struts reaches for the nearer tower.
//
// The ship's own frame: y up from the pad, its front looks to -z. For somebody in
// front of it, +x lies on the left.

import { KIND } from "./mothyards-around-look.js";
import { PLATFORM_TOP, SHIP } from "./mothyards-around-plan.js";

const WHITE = { kind: KIND.metal, a: 0.12, c: 0.35, tint: [1.4, 1.46, 1.5] };
const WHITE_PLATES = { kind: KIND.concrete, a: 0.35, tint: [1.46, 1.48, 1.5] };
const BALL = { kind: KIND.ball, tint: [1.5, 1.5, 1.5] };
const NOSE = { kind: KIND.concrete, a: 0.6, tint: [0.14, 0.14, 0.17] };
const RUST = { kind: KIND.metal, a: 0.7, tint: [1, 0.8, 0.72] };
const DARK = { kind: KIND.metal, a: 0.7, tint: [0.28, 0.26, 0.27] };
const TOWER = { kind: KIND.metal, a: 0.95, c: 0.3, tint: [0.62, 0.56, 0.58] };
const TOWER_LATTICE = { kind: KIND.lattice, a: 0.2, b: 0.85, c: 0.45, tint: [0.7, 0.62, 0.64] };
const BELL = { kind: KIND.metal, a: 0.62, tint: [0.62, 0.48, 0.48] };
const SHEET = { kind: KIND.metal, a: 0.34, c: 0.32, tint: [0.72, 0.66, 0.67] };
const RUST_LATTICE = { kind: KIND.lattice, a: 0.1, b: 0.8, c: 0.5, tint: [0.9, 0.7, 0.62] };
const STREAKED = { kind: KIND.metal, a: 0.2, c: 0.14, tint: [1.5, 1.44, 1.4] };
const ORANGE = { kind: KIND.metal, a: 0.7, tint: [1.5, 0.74, 0.42] };
const CONCRETE = { kind: KIND.concrete, a: 0.6, b: 0.5, tint: [0.72, 0.7, 0.68] };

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
      yard.beam([Math.cos(angle) * flat * radius * 0.98, level * radius, Math.sin(angle) * flat * radius * 0.98], [Math.cos(angle) * flat * radius * 1.24, level * radius, Math.sin(angle) * flat * radius * 1.24], 0.55, DARK);
    }
    // The steel cradle under it, with stubs that stick out.
    addTurned(yard, detail.sides, [[-radius * 1.04, radius * 0.4], [-radius * 0.9, radius * 0.62], [-radius * 0.72, radius * 0.76]], 0, 0, RUST_LATTICE);
    for (let stub = 0; stub < detail.bells; stub += 1) {
      const angle = stub / detail.bells * Math.PI * 2;
      yard.beam([Math.cos(angle) * radius * 0.4, -radius * 0.98, Math.sin(angle) * radius * 0.4], [Math.cos(angle) * radius * 0.86, -radius * 0.88, Math.sin(angle) * radius * 0.86], 1.3, RUST);
    }
  });
}

// A shuttle that hangs upright at the ship's side: white with orange streaks, a
// black nose, a fin and rust-edged delta wings low down. `place`: { x, y, z, turn,
// lean, skin }.
function addShuttle(yard, detail, own) {
  const WHITE = own.skin;
  yard.within([own.x, own.y, own.z], [own.turn, 0, own.lean], function shuttle() {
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
      // One long streak of orange down its side.
      if (ring < 5 && step === Math.round(sides * 0.62)) {
        return ORANGE;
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

// The bunch of engines on the right: a crooked white truss that carries eight
// dark rusty bells at all angles.
function addEngineBunch(yard, detail) {
  const joints = [[-6, 128, -3], [-17, 124, -5], [-27, 118, -6], [-33, 108, -5], [-24, 100, -4], [-8, 104, -3]];
  for (const deep of [-4, 4]) {
    joints.forEach(function bar(joint, index) {
      const next = joints[(index + 1) % joints.length];
      yard.beam([joint[0], joint[1], joint[2] + deep], [next[0], next[1], next[2] + deep], 1.5, WHITE);
      if (!detail.isPoor) {
        const across = joints[(index + 3) % joints.length];
        yard.beam([joint[0], joint[1], joint[2] + deep], [across[0], across[1], across[2] - deep], 0.9, STREAKED);
      }
    });
  }
  // Spars that stand out over the bells, broken off.
  for (const spar of [[-20, 124, -34, 137], [-26, 120, -43, 133], [-15, 126, -24, 139]]) {
    yard.beam([spar[0], spar[1], -4], [spar[2], spar[3], -6], 0.9, STREAKED);
  }
  const bells = [
    [-26, 122, -5, -34, 116, -11, 5.6], [-31, 117, -1, -42, 112, -4, 5.8], [-24, 113, -7, -31, 105, -14, 5.8], [-31, 109, 3, -42, 102, 1, 5.6],
    [-24, 104, -5, -32, 95, -10, 5.2], [-19, 119, -8, -22, 113, -18, 5], [-20, 106, 5, -29, 98, 9, 5.2], [-26, 119, 6, -35, 114, 13, 5],
  ];
  bells.forEach(function hang(bell, index) {
    if (detail.isPoor && index > 4) {
      return;
    }
    addBell(yard, detail.bells + 2, [bell[0], bell[1], bell[2]], [bell[3], bell[4], bell[5]], bell[6], BELL);
  });
  // One more, lower down beside the white block, torn half off.
  addBell(yard, detail.bells + 2, [-17, 93, -4], [-23, 82, -6], 6.4, BELL);
  yard.beam([-12, 96, -3], [-18, 92, -4], 1.6, STREAKED);
}

// The tangle on the left: bent pipes and thin struts that reach for the tower.
function addTangle(yard, detail, random) {
  let count = 20;
  if (detail.isPoor) {
    count = 6;
  }
  for (let index = 0; index < count; index += 1) {
    const level = 98 + index / count * 40;
    const deep = (random() - 0.5) * 15 - 2;
    const reach = 14 + random() * 21;
    let look = STREAKED;
    if (index % 3 === 1) {
      look = RUST;
    }
    const bend = [5 + reach * 0.45, level + 3 + random() * 6, deep - 2];
    const end = [5 + reach, level - 4 + random() * 9, deep - 3 + random() * 4];
    const thick = 0.45 + random() * 0.8;
    yard.pipe([4, level, deep * 0.5], bend, thick, thick, 5, look);
    yard.pipe(bend, end, thick, thick * 0.8, 5, look);
    if (index % 4 === 0) {
      yard.beam(end, [end[0] + 3, end[1] - 7 - random() * 6, end[2]], 0.4, RUST);
    }
  }
}

// A jointed leg from under the hull to its foot on the pad.
function addLeg(yard, detail, angle) {
  yard.within([0, 0, 0], [angle, 0, 0], function leg() {
    const sides = detail.bells;
    yard.pipe([0, 44, -7], [0, 26, -13], 3, 2.4, sides, STREAKED);
    yard.pipe([0, 27, -13], [0, 23, -13.6], 3.4, 3.4, sides, ORANGE, { startCap: true, endCap: true });
    yard.pipe([-2.6, 25, -13.4], [2.6, 25, -13.4], 2.2, 2.2, sides, DARK, { startCap: true, endCap: true });
    yard.pipe([0, 24, -13.4], [0, 9, -20], 2.3, 1.7, sides, WHITE_PLATES);
    yard.pipe([0, 10, -19.6], [0, 6.6, -20.6], 2.6, 2.4, sides, RUST, { startCap: true, endCap: true });
    yard.box([7, 2.2, 8], [0, 4.5, -22], STREAKED, 0, 0.05);
    yard.beam([0, 38, -5], [0, 17, -14.6], 1, RUST);
  });
}

// The whole ship on its pad.
function addShip(yard, detail, random) {
  // The pad, planted at its rim, on a drum with steps.
  addTurned(yard, detail.sides, [[-6, 46], [1.6, 44], [1.6, 41], [4.6, 40]], 0, 0, CONCRETE);
  yard.fan(ringAt(detail.sides, 40, 0, 4.6, 0), { kind: KIND.concrete, a: 0.6, b: 1, tint: [0.7, 0.68, 0.64] });
  for (const angle of [0.62, 2.1, 3.7, 5.3]) {
    addLeg(yard, detail, angle);
  }
  // The stem: engines at its foot, tanks, ring frames.
  addTurned(yard, detail.sides, [[27, 8.4], [30, 10], [33, 8], [36, 9.4], [50, 8]], 0, 0, RUST, { startCap: true });
  for (let bell = 0; bell < 5; bell += 1) {
    const angle = bell / 5 * Math.PI * 2;
    addBell(yard, detail.bells, [Math.cos(angle) * 4, 29, Math.sin(angle) * 4], [Math.cos(angle) * 5.4, 21, Math.sin(angle) * 5.4], 3, DARK);
  }
  // Bunches of white tanks beside the left shuttle.
  const tanks = [[14, -13, 30, 58], [18.4, -10, 27, 52], [22, -5.4, 29, 50], [10.4, -11, 32, 50], [19, 6, 28, 56], [13, 9, 30, 60], [-10, 9, 30, 58]];
  tanks.forEach(function stand(tank, index) {
    if (detail.isPoor && index > 3) {
      return;
    }
    const low = tank[2];
    const top = tank[3];
    addTurned(yard, detail.bells, [[low - 3.4, 1.7], [low, 0.8], [low + 0.6, 2.2], [low + 2, 2.5], [top - 3, 2.5], [top - 1, 1.9], [top, 0.3]], tank[0], tank[1], STREAKED);
  });
  // The column of containers: rows of small rounded boxes in blue, teal and white.
  const colours = [[0.4, 0.62, 0.95], [0.34, 0.74, 0.86], [1.2, 1.24, 1.26], [0.32, 0.48, 0.82], [0.9, 0.95, 1.05]];
  yard.box([14, 34, 14], [-2, 50, 0], DARK);
  const rows = 8;
  for (let face = 0; face < 4; face += 1) {
    if (detail.isPoor && face === 2) {
      continue;
    }
    yard.within([-2, 50, 0], [face * Math.PI / 2, 0, 0], function side() {
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          if (random() < 0.08) {
            continue;
          }
          const out = 7.4 + random() * 1.1;
          const left = (column - 1.5) * 4.7 + 0.25;
          const low = row * 4.2 + 0.3;
          const look = { kind: KIND.metal, a: 0.12 + random() * 0.22, tint: colours[Math.floor(random() * colours.length)] };
          yard.loft([
            [[left, low, -7.1], [left + 4.2, low, -7.1], [left + 4.2, low + 3.6, -7.1], [left, low + 3.6, -7.1]],
            [[left, low, -out + 0.7], [left + 4.2, low, -out + 0.7], [left + 4.2, low + 3.6, -out + 0.7], [left, low + 3.6, -out + 0.7]],
            [[left + 0.5, low + 0.5, -out], [left + 3.7, low + 0.5, -out], [left + 3.7, low + 3.1, -out], [left + 0.5, low + 3.1, -out]],
          ], look, { endCap: true });
        }
      }
    });
  }
  // One shuttle shows its back, white and orange; the other hangs edge on.
  addShuttle(yard, detail, { x: 16, y: 32, z: -6, turn: 0.35, lean: 0.03, skin: STREAKED });
  addShuttle(yard, detail, { x: -19, y: 31, z: -1, turn: -1.25, lean: -0.02, skin: { kind: KIND.metal, a: 0.14, c: 0.3, tint: [1.05, 1.08, 1.16] } });
  // Ring frames over the containers, and the white block of three uneven parts.
  addTurned(yard, detail.sides, [[84, 7], [86, 9.4], [88, 6.6], [92, 7.4]], -1, 0, RUST);
  yard.box([11, 15, 17], [8.5, 91, -1], WHITE_PLATES, 0.05);
  yard.box([9, 13, 18], [-1.4, 91.5, 0], ORANGE);
  yard.box([11, 16, 16], [-10.6, 90, 1], STREAKED, -0.06);
  for (const post of [[14.4, -8], [14.4, 7], [-16.4, -7], [-16.4, 8]]) {
    yard.beam([post[0], 88, post[1]], [post[0], 108, post[1]], 1.8, RUST);
  }
  // The mast up to the balls: a rusty core, white cylinders round it, pipes.
  yard.box([8, 40, 8], [0, 104, 0], RUST);
  for (const post of [[5.4, -4.4, 3], [-4.8, -4.8, 2.4], [5, 4.6, 2.6], [-5, 5, 2.8]]) {
    yard.pipe([post[0], 106, post[1]], [post[0] * 0.8, 141, post[1] * 0.8], post[2], post[2] * 0.8, detail.bells, WHITE_PLATES);
    yard.pipe([post[0], 120, post[1]], [post[0], 122, post[1]], post[2] * 1.25, post[2] * 1.25, detail.bells, RUST, { startCap: true, endCap: true });
  }
  addEngineBunch(yard, detail);
  addTangle(yard, detail, random);
  addTurned(yard, detail.sides, [[137, 6], [139, 10], [141.6, 10.4], [143, 6.4], [146, 7]], 0, 0, WHITE);
  addBall(yard, detail, 160, 18.6, 0.12);
  yard.pipe([0, 176, 0], [1, 182, 0], 6.4, 6.4, detail.bells, RUST);
  addBall(yard, detail, 194, 18, -0.16);
}

// Plates in a grid on one side of a tower, some hanging loose or gone.
function addTowerPlates(yard, random, wide, low, high, columns, rows, out) {
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const across = (column + 0.5) * wide / columns - wide / 2;
      const level = low + row * (high - low) / rows;
      yard.box([wide / columns - 0.4, (high - low) / rows - 0.4, 0.5], [across, level, out + random() * 0.4], SHEET, 0, (random() - 0.5) * 0.05, (random() - 0.5) * 0.03);
    }
  }
}

// The nearer tower, `high` metres: its top quarter closed with big dull plates, open
// dark steel under that, a collar, and a broad plated foot that slopes outwards.
// +x of its frame points to the ship.
function addPlatedTower(yard, detail, random, high) {
  const half = 8.4;
  const collar = high * 0.34;
  // The dark core one sees through the steel, and the posts at its corners.
  yard.box([8, high * 0.95, 8], [0, 0, 0], { kind: KIND.metal, a: 0.9, tint: [0.2, 0.18, 0.19] });
  for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    yard.beam([corner[0] * half, -2, corner[1] * half], [corner[0] * half, high * (0.98 + random() * 0.05), corner[1] * half], 1.5, TOWER);
  }
  let floorsMany = 9;
  if (detail.isPoor) {
    floorsMany = 4;
  }
  for (let side = 0; side < 4; side += 1) {
    yard.within([0, 0, 0], [side * Math.PI / 2, 0, 0], function wall() {
      yard.face([[-half, collar, -half], [half, collar, -half], [half, high * 0.74, -half], [-half, high * 0.74, -half]], TOWER_LATTICE);
      addTowerPlates(yard, random, half * 2.2, high * 0.74, high * 0.99, 3, 2, -half - 0.7);
      for (let level = 0; level <= floorsMany; level += 1) {
        yard.beam([-half, collar + (high * 0.72 - collar) * level / floorsMany, -half - 0.2], [half, collar + (high * 0.72 - collar) * level / floorsMany, -half - 0.2], 0.9, TOWER);
      }
    });
  }
  // Two sheets peel off at the top.
  yard.box([5, 9, 0.4], [half + 2.4, high * 0.88, -half + 1], SHEET, 0.7, 0.1, -0.24);
  yard.box([1.4, 7, 0.4], [-half - 1.4, high * 0.94, -half], SHEET, -0.5, 0, 0.2);
  for (let wire = 0; wire < 5; wire += 1) {
    yard.beam([-4 + wire * 1.6, high * 0.98, -4], [-3 + wire * 1.3 + random() * 2, high * 1.03 + random() * 3, -4], 0.3, TOWER);
  }
  // The collar.
  yard.box([half * 2 + 6, 7, half * 2 + 6], [0, collar - 6, 0], TOWER);
  for (let side = 0; side < 4; side += 1) {
    yard.within([0, 0, 0], [side * Math.PI / 2, 0, 0], function band() {
      addTowerPlates(yard, random, half * 2 + 6.4, collar - 6, collar + 1.4, 3, 1, -half - 3.6);
    });
  }
  // The foot: two broad plated ramps run down and out on the side away from the
  // ship, one shorter one below it, with open steel between them.
  const foot = [[-half, collar - 4], [-half - 26, -6], [-half - 13, -6], [-half + 8, collar - 4]];
  for (const deep of [-half - 1, 0.4]) {
    const sides = [0, half + 0.4].map(function put(wide) {
      return foot.map(function corner(place) {
        return [place[0], place[1], deep + wide];
      });
    });
    yard.loft(sides, SHEET);
    for (const side of sides) {
      yard.face([side[0], side[1], side[2], side[3]], TOWER_LATTICE);
    }
    // Plates on the ramp's back.
    for (let plate = 0; plate < 5; plate += 1) {
      const share = (plate + 0.5) / 5;
      const across = foot[0][0] + (foot[1][0] - foot[0][0]) * share;
      const level = foot[0][1] + (foot[1][1] - foot[0][1]) * share;
      yard.within([across - 0.5, level + 0.4, deep + half / 2], [0, 0, Math.atan2(foot[0][1] - foot[1][1], foot[0][0] - foot[1][0])], function lay() {
        yard.box([7.4, 0.6, half - 0.6], [0, 0, 0], [SHEET, RUST, SHEET][plate % 3], 0, (random() - 0.5) * 0.06);
      });
    }
  }
  for (const across of [-half + 2, half - 1]) {
    yard.beam([across, -4, -half - 6], [across, collar - 4, -half], 2.4, TOWER);
    yard.beam([across, -4, half + 6], [across, collar - 4, half], 2.4, TOWER);
  }
  yard.box([half * 2, collar - 6, half * 2], [0, 0, 0], { kind: KIND.lattice, a: 0.2, b: 0.9, c: 0.5, tint: [0.5, 0.42, 0.4] });
  // Bent rails and ladders hang on the side towards the ship.
  addTornArms(yard, detail, random, { from: collar * 0.3, to: high * 0.86, root: half, reach: 13, many: detail.arms });
}

// Beams on the ship's side that jut out, bend and hang.
function addTornArms(yard, detail, random, arms) {
  for (let arm = 0; arm < arms.many; arm += 1) {
    const level = arms.from + (arms.to - arms.from) * (arm + random() * 0.7) / arms.many;
    const deep = (random() - 0.5) * 13;
    const reach = arms.reach * (0.25 + 0.75 * random());
    const start = [arms.root, level, deep];
    const bend = [arms.root + reach * 0.62, level + (random() - 0.35) * 4, deep + (random() - 0.5) * 3];
    const end = [arms.root + reach, level + 1 - random() * random() * 12, deep + (random() - 0.5) * 5];
    const thick = 0.5 + random() * 0.6;
    yard.beam(start, bend, thick, TOWER);
    yard.beam(bend, end, thick, TOWER);
    if (arm % 3 === 0 && !detail.isPoor) {
      yard.beam([start[0], level + 3, deep], end, 0.35, TOWER);
      yard.beam(bend, [bend[0] - reach * 0.3, bend[1] - 5, bend[2]], 0.35, TOWER);
    }
  }
}

// The other tower: lower, one slim post of open steel with broken platforms on the
// ship's side, an arm at its top that points to the ship, and one bracing leg.
function addOpenTower(yard, detail, random, high) {
  const half = 4;
  yard.box([26, 15, 22], [0, -6, 0], CONCRETE);
  yard.box([3.4, high * 0.96, 3.4], [0, 0, 0], { kind: KIND.metal, a: 0.9, tint: [0.3, 0.24, 0.24] });
  for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    yard.beam([corner[0] * half, 0, corner[1] * half], [corner[0] * half, high * (0.96 + random() * 0.05), corner[1] * half], 1.1, TOWER);
  }
  for (let side = 0; side < 4; side += 1) {
    yard.within([0, 0, 0], [side * Math.PI / 2, 0, 0], function wall() {
      yard.face([[-half, 6, -half], [half, 6, -half], [half, high * 0.95, -half], [-half, high * 0.95, -half]], TOWER_LATTICE);
      for (const plate of [[0.16, 9], [0.33, 6], [0.62, 7]]) {
        yard.box([half * 2 + 0.6, plate[1], 0.4], [0, high * plate[0], -half - 0.5], TOWER);
      }
    });
  }
  // Broken platforms: long bars that reach out in bunches.
  for (const bunch of [[0.22, 25], [0.34, 26], [0.52, 17], [0.68, 15], [0.8, 12]]) {
    const level = high * bunch[0];
    for (let bar = 0; bar < 4; bar += 1) {
      if (detail.isPoor && bar > 1) {
        continue;
      }
      const deep = -4.6 + bar * 3;
      const long = bunch[1] * (0.6 + random() * 0.4);
      const drop = (random() - 0.6) * 5;
      yard.beam([half, level, deep], [half + long, level + drop, deep + random() * 2], 0.7, TOWER);
      yard.beam([half, level + 5, deep], [half + long * 0.8, level + drop * 0.8, deep], 0.5, TOWER);
      yard.beam([half + long * 0.5, level + drop * 0.5, deep], [half + long * 0.55, level + drop * 0.5 + 3.4, deep], 0.4, TOWER);
    }
    yard.box([bunch[1] * 0.5, 0.6, 8], [half + bunch[1] * 0.3, level, 0], RUST, 0, 0.05, (random() - 0.5) * 0.14);
  }
  // The arm at the top, its chain hanging.
  yard.beam([-2, high * 0.97, 0], [half + 4, high * 1.01, 0], 1.6, TOWER);
  yard.beam([half + 3, high * 1.01, 0], [half + 17, high * 0.93, 0], 1.2, TOWER);
  yard.beam([half, high * 0.9, 0], [half + 15, high * 0.94, 0], 0.7, TOWER);
  yard.beam([half + 17, high * 0.93, 0], [half + 16, high * 0.86, 1], 0.5, TOWER);
  // The bracing leg away from the ship.
  for (const deep of [-3.4, 3.4]) {
    yard.beam([-half, high * 0.42, deep], [-half - 25, 3, deep * 2], 2, TOWER);
    yard.beam([-half, high * 0.22, deep], [-half - 14, 3, deep * 2], 1.2, TOWER);
    yard.beam([-half - 14, 3, deep * 2], [-half - 10, high * 0.29, deep * 1.4], 0.9, TOWER);
  }
  yard.face([[-half, high * 0.42, 0], [-half - 25, 3, 0], [-half - 14, 3, 0], [-half, high * 0.22, 0]], TOWER_LATTICE);
  // The low trestle at its foot.
  for (const deep of [-9, 9]) {
    yard.face([[-24, 1, deep], [24, 1, deep], [16, 11, deep], [-16, 11, deep]], TOWER_LATTICE);
    for (const bar of [[-24, 1, 24, 1], [-16, 11, 16, 11], [-24, 1, -16, 11], [24, 1, 16, 11]]) {
      yard.beam([bar[0], bar[1], deep], [bar[2], bar[3], deep], 1.1, TOWER);
    }
  }
}

// Puts down the ship and its towers.
export async function addLaunchPad(yard, random, quality, breathe) {
  const detail = detailFor(quality);
  yard.within([SHIP.x, PLATFORM_TOP, SHIP.z], [SHIP.turn, 0, 0], function pad() {
    addShip(yard, detail, random);
  }, SHIP.size);
  await breathe();
  // Both towers stand before the ship, one on each side: [across, deep, height].
  for (const place of [[56, -22, 124], [-82, -27, 108]]) {
    const cosine = Math.cos(SHIP.turn);
    const sine = Math.sin(SHIP.turn);
    const pointX = SHIP.x + (place[0] * cosine + place[1] * sine) * SHIP.size;
    const pointZ = SHIP.z + (place[1] * cosine - place[0] * sine) * SHIP.size;
    const turn = -Math.atan2(SHIP.z - pointZ, SHIP.x - pointX);
    yard.within([pointX, PLATFORM_TOP, pointZ], [turn, 0, 0], function tower() {
      if (place[0] > 0) {
        addPlatedTower(yard, detail, random, place[2]);
      } else {
        addOpenTower(yard, detail, random, place[2]);
      }
    }, SHIP.size);
    await breathe();
  }
}
