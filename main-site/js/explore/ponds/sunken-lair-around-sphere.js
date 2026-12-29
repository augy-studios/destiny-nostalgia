// Explore: the red balloon that hangs over the lake of the Sunken Lair (see
// sunken-lair-around.js): a great ball of cloth with a smaller one that bulges out of
// its front, a girder ring on that, a net of thin rods round it, and under it a collar
// of steel with quilted windows round a plain metal ceiling. Black cables hold it.

import { BALL, noise, rimAt, smooth, turnOf, wallAt, MIDDLE } from "./sunken-lair-around-plan.js";
import { KIND } from "./sunken-lair-around-look.js";
import { curve, hanging, like } from "./sunken-lair-around-shapes.js";

const FULL_TURN = Math.PI * 2;
const DARK = { kind: KIND.steel, a: 0.35, b: 0, c: 0, tint: [0.62, 0.62, 0.72] };
const PLATE = { kind: KIND.plates, a: 0.45, b: 0.9, c: 0.2, tint: [0.62, 0.58, 0.6] };
const ROPE = { kind: KIND.rope, tint: [1, 1, 1] };
const HOSE = { kind: KIND.hose, a: 0.75, tint: [1.05, 0.24, 0.16] };
export const RED_LAMP = { kind: KIND.glow, a: 0.24, tint: [1.4, 0.13, 0.06] };

// The ball that bulges out of the front: its middle from that of the big one, its size.
const FRONT = { x: -1.5, y: 2, z: 5, radius: 12.6 };
// The way the girder ring on it looks.
const RING_TURN = -0.14;
const RING_TILT = 1.62;
// It hangs a little askew, its foot towards the bank.
const LEAN = -0.19;
const CLOTH_FOOT = BALL.y - 12.5;

// How far the cloth reaches in a direction from the middle of the big ball.
function clothReach(x, y, z) {
  const body = 1 / Math.hypot(x / BALL.wide, y / BALL.tall, z / BALL.wide);
  const along = x * FRONT.x + y * FRONT.y + z * FRONT.z;
  const under = along * along - (FRONT.x * FRONT.x + FRONT.y * FRONT.y + FRONT.z * FRONT.z) + FRONT.radius * FRONT.radius;
  let front = 0;
  if (under > 0) {
    front = along + Math.sqrt(under);
  }
  const gap = Math.max(0, 1 - Math.abs(body - front) / 0.7);
  let reach = Math.max(body, front) + gap * gap * 0.12;
  // Folds in the cloth where the two meet, and slack low down.
  const crease = Math.exp(-Math.pow(body - front, 2) * 1.4);
  reach -= crease * 0.35;
  const turn = Math.atan2(x, z);
  reach += Math.sin(turn * 24 + noise(x * 3, y * 3, z * 3) * 4) * 0.09 * smooth(-0.2, -0.8, y);
  return reach + (noise(x * 4 + 9, y * 4, z * 4) - 0.5) * 0.35;
}

// A place on the cloth, `off` metres out from it.
function onCloth(x, y, z, off) {
  const reach = clothReach(x, y, z) + off;
  return [BALL.x + x * reach, BALL.y + y * reach, BALL.z + z * reach];
}

// The cloth from the collar to the top.
function buildCloth(works) {
  const columns = [40, 72, 108][works.detail];
  const rows = [20, 34, 52][works.detail];
  const lowest = Math.asin((CLOTH_FOOT - BALL.y) / 15.6);
  works.skin(columns, rows, (column, row) => {
    const turn = (column / columns) * FULL_TURN;
    const up = lowest + ((row / rows) * (Math.PI / 2 - lowest));
    return onCloth(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up), 0);
  }, (column, row, place) => {
    // Darker in the fold under the front ball.
    const x = place[0] - BALL.x;
    const y = place[1] - BALL.y;
    const z = place[2] - BALL.z;
    const long = Math.hypot(x, y, z);
    const along = (x * FRONT.x + y * FRONT.y + z * FRONT.z) / long;
    const under = along * along - 31.25 + FRONT.radius * FRONT.radius;
    const front = along + Math.sqrt(Math.max(0, under));
    const body = 1 / Math.hypot(x / long / BALL.wide, y / long / BALL.tall, z / long / BALL.wide);
    const fold = Math.exp(-Math.pow(body - front + 0.4, 2) * 1.6);
    return { kind: KIND.balloon, a: 1 - 0.34 * fold, tint: [1, 1, 1], ao: 1 - 0.3 * fold };
  }, { isRound: true });
}

// The girder ring that lies on the front ball, and the seams inside it.
function buildRing(works) {
  works.at([BALL.x + FRONT.x, BALL.y + FRONT.y, BALL.z + FRONT.z], RING_TURN, () => {
    const inner = [6.3, 10.95];
    const outer = [7.45, 10.24];
    works.lathe([[outer[0] + 0.05, outer[1] - 0.5], [outer[0] + 0.05, outer[1] + 0.12], [inner[0], inner[1] + 0.1], [inner[0], inner[1] - 0.4]], 48, like(DARK, { tint: [0.42, 0.42, 0.52] }));
    const count = 40;
    for (let index = 0; index < count; index += 1) {
      const turn = (index / count) * FULL_TURN;
      const next = turn + FULL_TURN / count;
      let ends = [inner, outer];
      if (index % 2 === 1) {
        ends = [outer, inner];
      }
      works.tube([[Math.sin(turn) * ends[0][0], ends[0][1] + 0.18, Math.cos(turn) * ends[0][0]], [Math.sin(next) * ends[1][0], ends[1][1] + 0.18, Math.cos(next) * ends[1][0]]], 0.06, 3, like(DARK, { a: 0.7, tint: [0.95, 0.9, 1] }));
    }
    // A seam round the cap, and eight that run to its middle.
    for (const reach of [3.1, 5.7]) {
      const rows = [];
      for (let step = 0; step <= 40; step += 1) {
        const turn = (step / 40) * FULL_TURN;
        rows.push([Math.sin(turn) * reach, Math.sqrt(FRONT.radius * FRONT.radius - reach * reach) + 0.2, Math.cos(turn) * reach]);
      }
      works.tube(rows, 0.045, 3, like(DARK, { a: 0.6, tint: [0.9, 0.6, 0.55] }));
    }
  }, { pitch: RING_TILT });
}

// The net of thin rods round the cloth, with a dark ball at every joint. Returns the
// joints.
function buildNet(works, THREE) {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const positions = geometry.getAttribute("position");
  const joints = new Map();
  const rods = new Map();
  const nameAt = (index) => {
    return [positions.getX(index), positions.getY(index), positions.getZ(index)].map((value) => {
      return Math.round(value * 100);
    }).join(",");
  };
  const tilt = 0.31;
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    // Turned a little, so that no rod stands quite upright.
    joints.set(nameAt(index), onCloth(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z, 0.32));
  }
  for (let index = 0; index < positions.count; index += 3) {
    const names = [nameAt(index), nameAt(index + 1), nameAt(index + 2)];
    names.forEach((name, corner) => {
      const pair = [name, names[(corner + 1) % 3]].sort();
      rods.set(pair.join("|"), pair);
    });
  }
  geometry.dispose();
  const thin = { kind: KIND.steel, a: 0.2, tint: [1.5, 1.4, 1.35] };
  let number = 0;
  for (const pair of rods.values()) {
    number += 1;
    const from = joints.get(pair[0]);
    const to = joints.get(pair[1]);
    if (from[1] < CLOTH_FOOT + 0.4 || to[1] < CLOTH_FOOT + 0.4 || number % 9 === 4) {
      continue;
    }
    const middle = [0, 1, 2].map((axis) => {
      return (from[axis] + to[axis]) / 2 - BALL[["x", "y", "z"][axis]];
    });
    const long = Math.hypot(middle[0], middle[1], middle[2]);
    works.tube([from, onCloth(middle[0] / long, middle[1] / long, middle[2] / long, 0.3), to], 0.045, 3, thin);
  }
  const list = [];
  for (const joint of joints.values()) {
    if (joint[1] > CLOTH_FOOT + 0.4) {
      works.stone(joint, [0.62, 0.5, 0.62], like(DARK, { tint: [0.5, 0.45, 0.5] }), 3, 0);
      list.push(joint);
    }
  }
  return list;
}

// The collar under the cloth: skirt, drum, flange, windows and the ceiling inside.
function buildCollar(works) {
  works.at([BALL.x, BALL.foot, BALL.z], 0, () => {
    const foot = 0;
    // From the hub out over the stepped ceiling, down to the edge and up the outside.
    works.lathe([[0.02, foot + 3.35], [3.3, foot + 3.35], [3.3, foot + 3.16], [6.7, foot + 2.93], [6.7, foot + 2.50], [7.9, foot + 2.30]], 44, like(PLATE, { tint: [0.5, 0.52, 0.66] }));
    works.lathe([[8.35, foot + 0.39], [8.6, foot], [9.5, foot], [9.75, foot + 0.27], [9.75, foot + 1.79], [10.35, foot + 1.95], [10.35, foot + 2.57], [9.55, foot + 2.73], [9.55, foot + 3.24], [10.3, foot + 3.35], [10.3, foot + 4.91], [10.75, foot + 5.07], [11.75, foot + 6.71], [12.25, foot + 7.33], [12.2, foot + 7.76], [11.6, foot + 7.96]], 56, PLATE, {
      looks: (band) => {
        if (band === 7) {
          return like(DARK, { tint: [0.16, 0.16, 0.2] });
        }
        if (band === 11 || band === 12) {
          return like(PLATE, { a: 0.8, tint: [1, 0.9, 0.86] });
        }
        return null;
      },
    });
    works.lathe([[7.9, foot + 2.30], [8.35, foot + 0.39]].map((row) => {
      return [row[0], row[1]];
    }), 56, { kind: KIND.panes, tint: [1, 1, 1] });
    // Spokes under the ceiling, a copper ring, and a hub with a small light in it.
    for (let index = 0; index < 16; index += 1) {
      const turn = (index / 16) * FULL_TURN;
      const way = [Math.sin(turn), Math.cos(turn)];
      works.pole([way[0] * 1.4, foot + 3.24, way[1] * 1.4], [way[0] * 6.7, foot + 2.81, way[1] * 6.7], 0.13, 0.17, 4, like(DARK, { tint: [0.75, 0.75, 0.9] }));
    }
    works.lathe([[1.5, foot + 3.12], [1.9, foot + 3.04], [1.9, foot + 3.28]], 24, { kind: KIND.steel, a: 0.9, tint: [1.4, 0.75, 0.5] });
    works.lathe([[0.02, foot + 2.73], [0.7, foot + 2.81], [1.1, foot + 3.04], [1.1, foot + 3.35]], 18, DARK);
    works.stone([0, foot + 2.71, 0], [0.2, 0.12, 0.2], { kind: KIND.glow, a: 0.6, tint: [1, 1, 1] }, 1, 0);
    // Small square amber lamps above the windows.
    for (let index = 0; index < 8; index += 1) {
      const turn = (index / 8) * FULL_TURN + 0.52;
      works.at([Math.sin(turn) * 9.72, foot + 0.62, Math.cos(turn) * 9.72], turn, () => {
        works.block([0.62, 0.8, 0.24], DARK, { bevel: 0.06 });
        works.at([0, 0.14, 0.12], 0, () => {
          works.block([0.4, 0.5, 0.06], { kind: KIND.glow, a: 0.3, tint: [1.5, 0.66, 0.22] }, { bevel: 0.02 });
        });
      });
    }
    // Brackets round the flange, round ports on the drum, hoses in loops.
    for (let index = 0; index < 8; index += 1) {
      const turn = (index / 8) * FULL_TURN + 0.2;
      works.at([Math.sin(turn) * 9.7, foot - 0.1, Math.cos(turn) * 9.7], turn, () => {
        works.block([1.1, 2.8, 0.95], like(PLATE, { a: 0.7, tint: [0.7, 0.66, 0.68] }), { bevel: 0.16 });
        works.at([0, -0.12, 0], 0, () => {
          works.block([0.7, 0.47, 1.5], DARK, { bevel: 0.08 });
        });
      });
      works.at([Math.sin(turn + 0.39) * 10.25, foot + 4.13, Math.cos(turn + 0.39) * 10.25], turn + 0.39, () => {
        works.lathe([[0.95, 0], [0.95, 0.22], [0.72, 0.32], [0.7, 0.14], [0.02, 0.1]], 18, like(DARK, { b: 0.7, tint: [0.7, 0.7, 0.8] }));
        works.pole([0, 0.2, -0.7], [0, 0.2, 0.7], 0.07, 0.07, 4, DARK);
        works.pole([-0.7, 0.2, 0], [0.7, 0.2, 0], 0.07, 0.07, 4, DARK);
      }, { pitch: Math.PI / 2 });
      if (index % 2 === 0) {
        const rows = [];
        for (let step = 0; step <= 18; step += 1) {
          const share = step / 18;
          const side = turn + 0.12 + share * 0.55;
          const drop = Math.pow(Math.abs(share * 2 - 1), 4);
          rows.push([Math.sin(side) * (10.7 - 0.4 * (1 - drop)), foot + 4.68 - 3.4 * drop * (0.6 + 0.4 * share), Math.cos(side) * (10.7 - 0.4 * (1 - drop))]);
        }
        works.tube(rows, 0.13, 6, HOSE);
      }
    }
  }, { size: 0.9 });
}

// One cable with loose curls and here and there a red lamp.
function buildCable(works, from, to, sag, thick, seed) {
  const rows = hanging(from, to, sag, 12).map((place, index) => {
    if (index === 0 || index === 12) {
      return place;
    }
    return [place[0] + (noise(index * 1.7, seed, 1) - 0.5) * 0.5, place[1] + (noise(index * 1.7, seed, 5) - 0.5) * 0.5, place[2] + (noise(index * 1.7, seed, 9) - 0.5) * 0.5];
  });
  works.tube(rows, thick, 3, ROPE);
  if (works.detail > 0) {
    // A second strand that winds round it, and curls that have come loose.
    works.tube(rows.map((place, index) => {
      return [place[0] + Math.sin(index * 1.9 + seed) * 0.34, place[1] + Math.cos(index * 1.9 + seed) * 0.34 - 0.1, place[2]];
    }), thick * 0.6, 3, ROPE);
    for (let curl = 0; curl < 2; curl += 1) {
      const start = rows[2 + ((curl * 4 + seed) % 9)];
      const size = 0.7 + noise(curl, seed, 3);
      const loose = [[0, 0, 0], [0.42, -0.7, 0.2], [0.2, -1.6, 0.1], [-0.25, -1.75, 0], [-0.32, -1.3, -0.1]].map((step) => {
        return [start[0] + step[0] * size, start[1] + step[1] * size, start[2] + step[2] * size];
      });
      works.tube(curve(loose, 7), thick * 0.6, 3, ROPE);
    }
  }
  if (seed % 2 === 0) {
    works.stone(rows[4 + (seed % 5)], [0.2, 0.2, 0.2], RED_LAMP, 1, 0);
  }
}

// The cables from the balloon to the rock all round.
function buildCables(works, joints) {
  const count = [18, 28, 44][works.detail];
  for (let index = 0; index < count; index += 1) {
    const turn = (index / count) * FULL_TURN + (noise(index * 3.1, 2, 2) - 0.5) * 0.25;
    // The nearest joint on that side, low or high.
    const wanted = [Math.sin(turn), [-0.45, 0.15, 0.5][index % 3], Math.cos(turn)];
    let best = null;
    let most = -Infinity;
    for (const joint of joints) {
      const toward = (joint[0] - BALL.x) * wanted[0] + (joint[1] - BALL.y) * wanted[1] + (joint[2] - BALL.z) * wanted[2];
      if (toward > most) {
        most = toward;
        best = joint;
      }
    }
    // Up to the edge of the hole, or out to the wall below it.
    const place = turnOf(BALL.x + Math.sin(turn) * 68, BALL.z + Math.cos(turn) * 68);
    const rim = rimAt(place);
    const wall = wallAt(place);
    let reach = rim.radius + 1.5;
    let height = rim.low + 2;
    if (index % 3 === 0 && Math.abs(turn - Math.PI) > 1.2 && Math.cos(turn) < 0.55) {
      reach = wall.radius - 1;
      height = 16 + 14 * noise(index, 4, 4);
    }
    buildCable(works, best, [MIDDLE.x + Math.sin(place) * reach, height, MIDDLE.z + Math.cos(place) * reach], 1.5 + 3 * noise(index, 7, 1), 0.1 + 0.07 * noise(index, 5, 5), index);
  }
  // Slack ones that hang in bows round the foot of the cloth.
  const low = BALL.y + (CLOTH_FOOT + 1.2 - BALL.y) * BALL.size;
  for (let index = 0; index < 18; index += 1) {
    const turn = (index / 18) * FULL_TURN;
    const next = turn + FULL_TURN / 18;
    const at = (side, height, reach) => {
      return [BALL.x + Math.sin(side) * reach, height, BALL.z + Math.cos(side) * reach];
    };
    works.tube(hanging(at(turn, low, 13 * BALL.size), at(next, low, 13 * BALL.size), 2.7, 5), 0.1, 3, ROPE);
    works.tube(hanging(at(turn, low, 13 * BALL.size), at(turn + 0.1, low + (5.4 + 3 * (index % 2)) * BALL.size, 16.6 * BALL.size), 0.3, 3), 0.09, 3, ROPE);
  }
}

// The whole balloon.
export function buildBalloon(works, countOf, THREE) {
  works.into("balloon");
  let joints = [];
  works.at([BALL.x, BALL.y, BALL.z], 0, () => {
    works.at([-BALL.x, -BALL.y, -BALL.z], 0, () => {
      buildCloth(works);
      buildRing(works);
      joints = buildNet(works, THREE).map(works.worldOf);
      buildCollar(works);
    });
  }, { pitch: LEAN, size: BALL.size });
  works.into("cables");
  buildCables(works, joints);
}
