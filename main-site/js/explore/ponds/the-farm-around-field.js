// Explore: the wide bridge over the river at the Farm with its camp, and the field
// behind it: two goals of rusty pipe with their nets, the grey ship that hangs over
// the track, the ball, the plates, orange chairs with a radio by the river, the
// fence with its gate, banded masts, and logs across the water.

import { countFor } from "../../fishing/scene-parts.js";
import { CELL, CLOTH, PLANK, RUST, STEEL, lookOf } from "./the-farm-around-look.js";
import { BLACK, DARK_IRON, GREY, RED_STEEL, WHITE, addBody, addChair, addCrate, addHexPlates, addPoleLamp, addTable, glowOf } from "./the-farm-around-parts.js";

// The bridge: its middle, length (z) and width (x), and how high its boards lie.
export const BRIDGE = { x: -66, z: 83.6, long: 14, wide: 8.5, top: 3.3 };
export const GOALS = [{ x: -92, z: 118, side: 1 }, { x: -42, z: 112, side: -1 }];
// Where the ship hangs, and how high over the ground.
export const SHIP = { x: -67, z: 111, rise: 4 };

const WOOD = lookOf(PLANK, 2.2, [0.86, 0.7, 0.52], 0.25);
const FENCE = lookOf(PLANK, 2.2, [0.42, 0.33, 0.26], 0.4);
const RED_BEAM = lookOf(RUST, 2.6, [1.2, 0.62, 0.48]);
const PIPE = lookOf(RUST, 1.8, [1.24, 0.72, 0.5]);
const LOG = lookOf(PLANK, 1.8, [0.72, 0.6, 0.44], 0.7);

/* ------------------------------------------------------------------ */
/* The bridge                                                           */
/* ------------------------------------------------------------------ */

// Boards that don't lie straight, low red beams with rivets along both edges, wooden
// rails, and steel legs with braces in the water.
function addBridge(farm, made, cards, random, level) {
  const { x, z, long, wide, top } = BRIDGE;
  farm.moveTo(x, top, z);
  farm.setFootShade(0);
  made.moveTo(x, top, z);
  made.setFootShade(0);
  const boards = Math.round(long * (1.6 + level * 1.2));
  for (let board = 0; board < boards; board += 1) {
    const light = 0.76 + random() * 0.46;
    farm.box(wide - 0.5 + random() * 0.24, 0.1, (long / boards) * 0.93, (random() - 0.5) * 0.2, -0.1 + random() * 0.03, -long / 2 + ((board + 0.5) / boards) * long, lookOf(PLANK, 2.2, [1.24 * light, 1.08 * light, 0.78 * light], 0.12), (random() - 0.5) * 0.03);
  }
  // Loose ends that jut out at the field's end.
  for (let board = 0; board < 3 + level * 3; board += 1) {
    farm.box(1.6 + random() * 1.8, 0.07, 0.22, (random() - 0.5) * 6, 0.02 + random() * 0.05, long / 2 - 0.4 + random() * 0.8, WOOD, (random() - 0.5) * 0.5);
  }
  for (const side of [-1, 1]) {
    const edge = side * (wide / 2 - 0.2);
    made.box(0.56, 0.24, long, edge, -0.04, 0, RED_BEAM);
    made.box(0.2, 0.5, long, edge + side * 0.16, -0.52, 0, RED_BEAM);
    if (level > 0) {
      for (let rivet = 0; rivet < 14 * level; rivet += 1) {
        made.box(0.085, 0.03, 0.085, edge + ((rivet % 2) - 0.5) * 0.34, 0.2, -long / 2 + 0.3 + (rivet / (14 * level)) * (long - 0.4), DARK_IRON);
      }
    }
    // Rail: posts that lean out, a mossy hand rail.
    const posts = 10 + level * 6;
    for (let post = 0; post < posts; post += 1) {
      const along = -long / 2 + 0.4 + (post / (posts - 1)) * (long - 0.8);
      farm.beam([edge + side * 0.12, 0.16, along], [edge + side * (0.2 + random() * 0.08), 1.14, along + (random() - 0.5) * 0.08], 0.12, WOOD);
    }
    farm.beam([edge + side * 0.22, 1.18, -long / 2], [edge + side * 0.24, 1.2, long / 2], 0.13, lookOf(PLANK, 2, [0.6, 0.6, 0.34], 1), 0.2);
    // Clover that hangs over the hand rail.
    for (let tuft = 0; tuft < 7 + level * 7; tuft += 1) {
      const along = z - long / 2 + 0.5 + random() * (long - 1);
      const place = x + edge + side * 0.24;
      cards.addCard([[place - side * 0.34, top + 0.92, along + side * 0.45], [place - side * 0.34, top + 0.92, along - side * 0.45], [place + side * 0.3, top + 1.32, along - side * 0.45], [place + side * 0.3, top + 1.32, along + side * 0.45]], CELL.clover, [0.9, 0.95, 0.8], [0, 1, 0], 0.01);
    }
  }
  // Under it.
  for (const across of [-3.4, 0, 3.4]) {
    farm.beam([across, -0.3, -long / 2], [across, -0.3, long / 2], 0.3, FENCE);
  }
  for (const along of [-4.2, 0, 4.2]) {
    made.beam([-wide / 2 + 0.1, -0.68, along], [wide / 2 - 0.1, -0.68, along], 0.3, DARK_IRON);
    for (const across of [-3.6, 3.6]) {
      made.box(0.3, 3.4, 0.3, across, -4, along, RED_STEEL);
      made.beam([across, -2.6, along], [across * 0.3, -0.7, along], 0.14, RED_STEEL);
    }
  }
}

// The camp at the yard's end of the bridge: tables, a screen, chairs, green cloth
// between posts with a way through, lamps and a few plates.
function addCamp(made, level) {
  const { x, z, long, top } = BRIDGE;
  const near = z - long / 2;
  addHexPlates(made, level, { x: x + 0.3, z: near + 0.6, turn: 0.1, size: 1.1, spots: [[-1, 0], [0, 0], [1, 0], [0, 1]], heightAt() {
    return top;
  }, lift: 0.075 });
  for (const [from, to] of [[-3.7, -1.3], [0.8, 3.7]]) {
    made.moveTo(x, top, near + 2.6);
    made.setFootShade(0);
    made.slab([[from, 0.08, 0], [to, 0.08, 0], [to, 1.06, 0.02], [from, 1.06, 0.02]], 0.05, lookOf(CLOTH, 2.2, [0.3, 0.42, 0.24]));
    for (const post of [from, (from + to) / 2, to]) {
      made.beam([post, 0, -0.04], [post, 1.16, -0.04], 0.09, GREY);
    }
    made.beam([from, 0.2, -0.09], [to, 1.04, -0.09], 0.085, GREY);
  }
  addTable(made, level, x + 3.1, top, near + 0.9, 0.12, 1.9, 0.8, 0.82);
  addTable(made, level, x - 3, top, near + 1.2, 1.5, 2.2, 0.8, 0.78);
  // The open screen on the first table.
  made.moveTo(x + 3, top + 0.86, near + 0.9, 0.2);
  made.setFootShade(0);
  made.box(0.5, 0.03, 0.34, 0, 0.015, 0, BLACK);
  made.slab([[-0.25, 0.05, 0.2], [0.25, 0.05, 0.2], [0.25, 0.38, 0.28], [-0.25, 0.38, 0.28]], 0.03, BLACK);
  made.slab([[0.22, 0.08, 0.194], [-0.22, 0.08, 0.194], [-0.22, 0.35, 0.26], [0.22, 0.35, 0.26]], 0.008, glowOf([0.25, 0.9, 0.82]));
  addCrate(made, level, x + 1.5, top, near + 0.7, 0.1, 1.1, 0.8, 0.8, 0);
  addCrate(made, level, x - 3.2, top, near + 3.6, 1.5, 1.3, 0.7, 0.7, 1);
  addCrate(made, level, x - 2.2, top, near + 1.8, 0.2, 0.9, 0.5, 0.6, 2);
  addChair(made, x + 3.4, top, near - 0.3, 0.7);
  addPoleLamp(made, x - 3.9, top, near + 0.2, 2.7, [0.9, 1.3, 1.6]);
  addPoleLamp(made, x + 3.9, top, near + 2.4, 2.7, [0.9, 1.3, 1.6]);
}

/* ------------------------------------------------------------------ */
/* The field                                                            */
/* ------------------------------------------------------------------ */

// A goal: a frame of rusty pipe, a net that slopes from the high bar down to the
// back, the light bar across the mouth, and a crate beside it. `side` is which way
// its mouth looks (along x).
function addGoal(made, cards, level, heightAt, goal) {
  const { x, z, side } = goal;
  const ground = heightAt(x, z) - 0.04;
  const high = 2.6;
  const half = 3;
  const deep = 2.7;
  made.moveTo(x, ground, z);
  made.setFootShade(0);
  for (const end of [-half, half]) {
    made.beam([0, -0.3, end], [0, high, end], 0.13, PIPE);
    made.beam([0, high, end], [-side * deep, 0.95, end], 0.11, PIPE);
    made.beam([-side * deep, -0.2, end], [-side * deep, 0.95, end], 0.11, PIPE);
    made.beam([0, 0.12, end], [-side * deep, 0.12, end], 0.11, PIPE);
    made.beam([0, 0.95, end], [-side * deep, 0.95, end], 0.09, PIPE);
    made.beam([0, high - 0.7, end], [0, high, end * 0.78], 0.09, PIPE);
  }
  made.beam([0, high, -half], [0, high, half], 0.13, PIPE);
  made.beam([-side * deep, 0.95, -half], [-side * deep, 0.95, half], 0.11, PIPE);
  made.beam([-side * deep, 0.12, -half], [-side * deep, 0.12, half], 0.11, PIPE);
  // The bar of lights across its mouth, on three feet, with the small counter.
  const lights = lookOf(STEEL, 1, [0.3, 0.46, 0.32]);
  made.beam([side * 0.12, 0.66, -half], [side * 0.12, 0.66, half], 0.09, GREY, 0.3);
  const slats = 12 + level * 12;
  for (let slat = 0; slat < slats; slat += 1) {
    made.box(0.36, 0.04, (half * 2) / slats * 0.6, side * 0.12, 0.72, -half + ((slat + 0.5) / slats) * half * 2, lights);
  }
  made.box(0.5, 0.36, 0.8, side * -0.1, 0.1, 0, BLACK);
  made.box(0.03, 0.24, 0.62, side * 0.166, 0.16, 0, glowOf([0.1, 0.42, 0.4]));
  // Nets: the sloping one, and the two sides.
  const tint = [0.62, 0.62, 0.42];
  for (let piece = 0; piece < 4; piece += 1) {
    const from = -half + piece * 1.5;
    const to = from + 1.5;
    cards.addCard([[x - side * deep, ground + 0.95, z + from], [x - side * deep, ground + 0.95, z + to], [x, ground + high, z + to], [x, ground + high, z + from]], CELL.net, tint, [0, 1, 0]);
    cards.addCard([[x - side * (deep + 0.03), ground + 0.05, z + from], [x - side * (deep + 0.03), ground + 0.05, z + to], [x - side * (deep + 0.03), ground + 0.95, z + to], [x - side * (deep + 0.03), ground + 0.95, z + from]], [CELL.net[0], CELL.net[1], CELL.net[2], CELL.net[1] + 0.14], tint, [side, 0.4, 0]);
  }
  for (const end of [-half, half]) {
    cards.addCard([[x - side * deep, ground + 0.05, z + end], [x, ground + 0.05, z + end], [x, ground + high, z + end], [x - side * deep, ground + 0.95, z + end]], CELL.net, tint, [0, 0.5, Math.sign(end)]);
  }
  addCrate(made, level, x - side * 0.9, ground + 0.04, z + 4, 1.5, 1.4, 0.8, 0.9, 0);
}

// The grey ship that hangs still over the track: a flat pointed hull with a glass
// nose, broad swept wings and engines behind. Its nose looks at the west goal.
function addHoverShip(THREE, made, level, heightAt) {
  const grey = lookOf(STEEL, 3.4, [0.68, 0.74, 0.82]);
  const light = lookOf(STEEL, 3.4, [1.02, 1.1, 1.16]);
  const dark = lookOf(STEEL, 2, [0.15, 0.17, 0.2]);
  made.moveTo(SHIP.x, heightAt(SHIP.x, SHIP.z) + SHIP.rise, SHIP.z, 0.3, 0.02, 0);
  made.setFootShade(0);
  const shape = [[-6.4, 0.2, 0.62, 0.9], [-5, 0.9, 0.36, 1.3], [-2, 1.5, 0.1, 1.72], [1.6, 1.6, 0, 1.7], [4.6, 1.3, 0.12, 1.4], [6, 0.9, 0.3, 1.16]];
  addBody(THREE, made, shape.map(function ringOf([x, half, foot, top]) {
    const waist = foot + (top - foot) * 0.42;
    return [[x, foot, -half * 0.5], [x, waist, -half], [x, top, -half * 0.36], [x, top, half * 0.36], [x, waist, half], [x, foot, half * 0.5]];
  }), function paint(side) {
    if (side === 5) {
      return dark;
    }
    if (side === 2) {
      return light;
    }
    return grey;
  });
  // The long glass on its back.
  addBody(THREE, made, [[-5.2, 0.1, 1.1, 1.3], [-4, 0.4, 1.2, 1.74], [-2, 0.42, 1.4, 2], [-0.4, 0.2, 1.6, 1.86]].map(function ringOf([x, half, foot, top]) {
    return [[x, foot, -half * 1.5], [x, top, -half * 0.5], [x, top, half * 0.5], [x, foot, half * 1.5]];
  }), function paint() {
    return lookOf(STEEL, 2, [0.5, 0.66, 0.74]);
  });
  for (const side of [-1, 1]) {
    // Wing, its lighter upper plate, the slanted tip.
    const wing = [[-2.6, 0.8, side * 1.3], [4.8, 0.8, side * 1.2], [6.4, 1.05, side * 6.6], [4, 1.05, side * 6.8]];
    const plate = [[-1, 0.9, side * 1.6], [3.6, 0.9, side * 1.6], [5.4, 1.12, side * 5.8], [4.2, 1.12, side * 5.9]];
    if (side < 0) {
      wing.reverse();
      plate.reverse();
    }
    wing.reverse();
    plate.reverse();
    made.slab(wing, 0.3, grey);
    made.slab(plate, 0.06, light);
    made.beam([3.8, 0.9, side * 6.86], [7.4, 1.24, side * 6.7], 0.2, dark, 0.34);
    made.beam([4.8, 0.62, side * 1.4], [6.4, 0.86, side * 6.5], 0.16, dark, 0.3);
    const engine = made.makeRound(0.5, 0.56, 1.7, 8 + level * 4);
    engine.rotateZ(Math.PI / 2);
    engine.translate(5.9, 0.74, side * 0.72);
    made.add(engine, dark);
    const mouth = made.makeRound(0.36, 0.36, 0.06, 8 + level * 4);
    mouth.rotateZ(Math.PI / 2);
    mouth.translate(6.78, 0.74, side * 0.72);
    made.add(mouth, glowOf([0.35, 0.6, 0.85]));
    // What keeps it up: two flat discs under each side.
    made.round(0.42, 0.5, 0.2, 8 + level * 4, 0.6, -0.06, side * 1.1, dark);
  }
}

// The ball by the middle of the field: white with dark five sided patches.
function addBall(THREE, made, quality, heightAt) {
  const spot = [-62.5, 118.5];
  const radius = 0.34;
  const ball = new THREE.IcosahedronGeometry(radius, countFor(quality, 4, 3, 2));
  made.moveTo(spot[0], heightAt(spot[0], spot[1]) + radius * 0.96, spot[1], 0.4, 0.3, 0.2);
  made.setFootShade(0);
  const position = ball.getAttribute("position");
  const corners = new THREE.IcosahedronGeometry(1, 0).getAttribute("position");
  const white = [];
  const black = [];
  for (let first = 0; first < position.count; first += 3) {
    const middle = new THREE.Vector3();
    for (let corner = first; corner < first + 3; corner += 1) {
      middle.add(new THREE.Vector3().fromBufferAttribute(position, corner));
    }
    middle.normalize();
    let nearest = -1;
    for (let corner = 0; corner < corners.count; corner += 1) {
      nearest = Math.max(nearest, middle.dot(new THREE.Vector3().fromBufferAttribute(corners, corner)));
    }
    let list = white;
    if (nearest > 0.93) {
      list = black;
    }
    for (let corner = first; corner < first + 3; corner += 1) {
      list.push(position.getX(corner), position.getY(corner), position.getZ(corner));
    }
  }
  for (const [list, look] of [[white, lookOf(STEEL, 1, [1.5, 1.5, 1.46])], [black, BLACK]]) {
    const patch = new THREE.BufferGeometry();
    patch.setAttribute("position", new THREE.BufferAttribute(new Float32Array(list), 3));
    patch.computeVertexNormals();
    made.add(patch, look);
  }
  ball.dispose();
}

// A dark rail fence along places [x, z]: thick posts and three rails.
function addFence(farm, random, heightAt, places) {
  let before = null;
  for (let index = 1; index < places.length; index += 1) {
    const from = places[index - 1];
    const to = places[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const spans = Math.max(1, Math.round(long / 2.8));
    for (let span = 0; span <= spans; span += 1) {
      const x = from[0] + ((to[0] - from[0]) * span) / spans;
      const z = from[1] + ((to[1] - from[1]) * span) / spans;
      const ground = heightAt(x, z);
      const top = 1.3 + random() * 0.16;
      if (span > 0 || before === null) {
        farm.beam([x, ground - 0.4, z], [x + (random() - 0.5) * 0.1, ground + top, z + (random() - 0.5) * 0.1], 0.2, FENCE, 0.16);
      }
      if (before !== null && span > 0) {
        for (const rail of [0.36, 0.76, 1.14]) {
          farm.beam([before[0], before[1] + rail, before[2]], [x, ground + rail + (random() - 0.5) * 0.08, z], 0.082, FENCE, 0.2);
        }
      }
      before = [x, ground, z];
    }
  }
}

// The tube gate where the track leaves the field, standing open.
function addGate(made, heightAt) {
  const z = 139;
  for (const [x, turn, long] of [[-65.6, 0.9, 3.7], [-74.2, -0.12, 0]]) {
    const ground = heightAt(x, z);
    made.moveTo(x, ground, z);
    made.setFootShade(0.1);
    made.box(0.24, 1.9, 0.24, 0, -0.3, 0, DARK_IRON);
    if (long > 0) {
      const wayX = -Math.cos(turn);
      const wayZ = Math.sin(turn);
      for (const height of [0.3, 0.55, 0.8, 1.05, 1.32]) {
        made.beam([0, height, 0], [wayX * long, height + 0.02, wayZ * long], 0.085, PIPE);
      }
      for (const share of [0.03, 0.5, 1]) {
        made.beam([wayX * long * share, 0.26, wayZ * long * share], [wayX * long * share, 1.36, wayZ * long * share], 0.085, PIPE);
      }
      made.beam([0, 0.3, 0], [wayX * long, 1.3, wayZ * long], 0.082, PIPE);
    }
  }
}

// White masts with red bands, with small arms at the top.
function addMasts(made, level, heightAt) {
  const red = lookOf(RUST, 2, [1.5, 0.46, 0.3]);
  for (const [x, z, tall] of [[-57, 152, 23], [-46, 166, 26], [-80, 178, 24], [-104, 164, 21], [-30, 150, 19]]) {
    made.moveTo(x, heightAt(x, z) - 0.5, z);
    made.setFootShade(0.05);
    const bands = 9;
    for (let band = 0; band < bands; band += 1) {
      let look = WHITE;
      if (band % 3 === 1) {
        look = red;
      }
      const wide = 0.44 - band * 0.024;
      made.round(wide - 0.024, wide, tall / bands, 7 + level * 3, 0, (band / bands) * tall, 0, look);
    }
    for (let arm = 0; arm < 3; arm += 1) {
      made.beam([-1.1 + arm * 0.25, tall * (0.8 + arm * 0.08), 0], [1.1 - arm * 0.25, tall * (0.8 + arm * 0.08), 0], 0.13, WHITE);
      for (const side of [-1, 1]) {
        made.box(0.16, 0.8, 0.12, side * (1 - arm * 0.25), tall * (0.8 + arm * 0.08) - 0.3, 0, GREY);
      }
    }
  }
}

// Orange chairs round a radio set by the river, with a white pole.
function addRadioCamp(made, level, heightAt) {
  for (const [x, z, turn] of [[-80.2, 98.4, 0.3], [-78.8, 97.8, -0.1], [-75.4, 98, -0.6]]) {
    addChair(made, x, heightAt(x, z) + 0.02, z, turn);
  }
  const ground = heightAt(-77.2, 97.6);
  addCrate(made, level, -77.2, ground, 97.6, 0.1, 1.5, 0.86, 0.8, 0);
  made.moveTo(-77.2, ground + 0.84, 97.4, 0.1);
  made.setFootShade(0);
  made.slab([[-0.7, 0.03, -0.3], [0.7, 0.03, -0.3], [0.7, 0.66, -0.52], [-0.7, 0.66, -0.52]], 0.09, lookOf(STEEL, 1.4, [0.24, 0.3, 0.3]));
  for (let knob = 0; knob < 3 + level * 3; knob += 1) {
    made.box(0.1, 0.1, 0.05, -0.5 + knob * 0.18, 0.08, -0.28, lookOf(STEEL, 1, [0.7, 0.66, 0.5]));
  }
  made.beam([0.8, 0, -0.3], [0.8, 2.4, -0.3], 0.085, BLACK);
  made.moveTo(-79.6, ground - 0.3, 96.6);
  made.round(0.13, 0.16, 7.6, 8 + level * 3, 0, 0, 0, WHITE);
}

// Logs across the river and along its banks, mossy ones, and a broken bench. Those over
// the river are given with their heights, [x, y, z]; the others lie on the ground, half
// sunk into the grass, however it runs, so only [x, z] is given.
function addLogs(farm, random, level, heightAt) {
  for (const [start, end, thick] of [
    [[-86.6, 3.1, 82.4], [-80.4, 1.7, 89.4], 0.34], [[-76.4, 1.5, 80.8], [-78.8, 2.9, 88.8], 0.26], [[-55.6, 1.5, 79], [-52.4, 2.6, 86.2], 0.3],
    [[-48.4, 86.4], [-43.6, 88.2], 0.32], [[-92.4, 97.4], [-87.4, 95.6], 0.34], [[-46.8, 63.6], [-50.6, 66.4], 0.3], [[-35.2, 58.4], [-31.4, 61], 0.28],
  ]) {
    const [from, to] = [start, end].map(function rest(place) {
      if (place.length === 3) {
        return place;
      }
      return [place[0], heightAt(place[0], place[1]) + thick * 0.55, place[1]];
    });
    // Where the ground rises between the two ends, the log would sink in; where it falls,
    // it would hang. So it follows the middle too.
    const middle = heightAt((from[0] + to[0]) / 2, (from[2] + to[2]) / 2) + thick * 0.55;
    if (start.length === 2) {
      const lift = Math.min(0, (middle - (from[1] + to[1]) / 2) * 0.6);
      from[1] += lift;
      to[1] += lift;
    }
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const log = farm.makeRound(thick * 0.8, thick, long, 7 + level * 4);
    // The grain runs along it, and the bark goes once round, in metres.
    const uv = log.getAttribute("uv");
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(index, uv.getX(index) * Math.PI * 2 * thick, uv.getY(index) * long);
    }
    log.rotateX(Math.PI / 2);
    farm.moveTo((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, Math.atan2(to[0] - from[0], to[2] - from[2]));
    farm.setFootShade(0);
    log.rotateX(-Math.asin((to[1] - from[1]) / long));
    farm.add(log, LOG, true);
    if (level > 0) {
      farm.beam([0, 0.1, long * 0.1], [0.5, 0.9, long * 0.24], 0.13, LOG);
    }
  }
  for (const [x, z] of [[-55, 97], [-36, 99], [-94, 104], [-33, 113]]) {
    farm.moveTo(x, heightAt(x, z) - 0.2, z, random() * 3);
    farm.round(0.46, 0.72, 0.9 + random() * 0.4, 8 + level * 4, 0, 0, 0, LOG);
  }
  // Boards and a bench seat that the river has left on the shelf.
  for (let board = 0; board < 4 + level * 3; board += 1) {
    const x = -79.6 + random() * 3;
    const z = 76.4 + random() * 2.4;
    farm.moveTo(x, heightAt(x, z) + 0.3 + random() * 0.4, z, random() * 3, 0, (random() - 0.5) * 0.7);
    farm.box(1.8 + random() * 1.4, 0.06, 0.2, 0, 0, 0, WOOD);
  }
}

// The old tractor's place and the rest of the field are in -yard.js; this builds
// bridge, camp, goals, ship, ball, plates, chairs, fence, gate, masts and logs.
export function addFieldThings(THREE, { farm, made, cards, random, quality, heightAt }) {
  const level = countFor(quality, 2, 1, 0);
  addBridge(farm, made, cards, random, level);
  addCamp(made, level);
  for (const goal of GOALS) {
    addGoal(made, cards, level, heightAt, goal);
  }
  addHoverShip(THREE, made, level, heightAt);
  addBall(THREE, made, quality, heightAt);
  addHexPlates(made, level, { x: -56.5, z: 111.2, turn: 0.2, size: 1.45, spots: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [0, 2], [2, 0]], heightAt });
  addRadioCamp(made, level, heightAt);
  farm.moveTo(0, 0, 0);
  farm.setFootShade(0);
  addFence(farm, random, heightAt, [[-32, 128], [-44, 134], [-58, 138.6], [-65.4, 139]]);
  addFence(farm, random, heightAt, [[-74.4, 139], [-88, 136.6], [-98, 130], [-104, 121]]);
  addFence(farm, random, heightAt, [[-108, 34], [-107, 46], [-100, 54]]);
  farm.moveTo(0, 0, 0);
  addGate(made, heightAt);
  addMasts(made, level, heightAt);
  addLogs(farm, random, level, heightAt);
}
