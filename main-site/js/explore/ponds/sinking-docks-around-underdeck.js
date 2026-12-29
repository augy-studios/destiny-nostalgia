// Explore: the red under-deck of the Poelruiter at the Sinking Docks: a low hall over the
// waves with a studded red floor, a black ceiling full of little pale hooks, long red walls
// with arches to the sea, a great red box that hangs over the water with SAFETY FIRST on
// it, and in the middle the wide white shaft of the great fan, with a round teal room above.
//
// Built straight round the rig's own middle; the caller turns it into its place. How high
// it lies and how wide the fan is are estimates.

import { PIPE_HEIGHT, plainBox } from "./sinking-docks-around-plan.js";
import { LOOKS, MORE_SIGNS, SAND_PAINT, canister, crossPipe, ladder, leg, pipeRun, rail, reel, sign, stairs, strip, tinted, truss, walkway } from "./sinking-docks-around-kit.js";
import { hangingNet, markedCrate, ringLevel, shaftWall } from "./sinking-docks-around-frame.js";

const FLOOR = PIPE_HEIGHT + 0.5;
// The hall's ceiling, which is the bottom of the hull too.
export const UNDER_CEILING = 16.4;
const CEILING = UNDER_CEILING;
const HALL = { fromX: -27, toX: 29, fromZ: -17, toZ: 17 };
const SHAFT = { x: -4, z: 0, radius: 12 };
// The ledge inside the shaft that the lower beam lies on, the blades, and the room above.
const LEDGE = CEILING + 3.7;
const BLADES = CEILING + 4.5;
const DRUM_FLOOR = CEILING + 5.5;
const DRUM_TOP = DRUM_FLOOR + 4.5;

// A surface that is lit by itself a little: the light of lamps one doesn't see.
function lit(look, glow) {
  return Object.assign({}, look, { glow });
}

const SHAFT_WHITE = lit(tinted(LOOKS.white, 0.74, 0.95, 0.88), 0.36);
const RING_CREAM = lit(tinted(LOOKS.cream, 0.62, 0.6, 0.42), 0.3);
const TEAL_WALL = lit(tinted(LOOKS.white, 0.26, 0.56, 0.5), 0.36);
const BLADE_TOP = lit(tinted(LOOKS.cream, 0.62, 0.62, 0.54), 0.12);
const BLADE_FOOT = tinted(LOOKS.iron, 0.55, 0.55, 0.5);
const LIT_RED = lit(LOOKS.crimson, 0.4);
const HOOK = lit(tinted(LOOKS.steel, 1.5, 1.5, 1.4), 0.3);

/* ------------------------------------------------------------------ */
/* The fan                                                              */
/* ------------------------------------------------------------------ */

// The place `out` metres from the fan's axle at an angle, at a height.
function roundAt(angle, out, height) {
  return [SHAFT.x + Math.cos(angle) * out, height, SHAFT.z + Math.sin(angle) * out];
}

// One blade: a broad plate, set aslant, pale on top and dark below, that hangs on a thick
// round arm and ends well before the ring.
function buildBlade(rig, angle) {
  const { yard } = rig;
  const way = [Math.cos(angle), Math.sin(angle)];
  // The place `out` metres from the axle, `beside` across, and up.
  function at(out, beside, up) {
    return [SHAFT.x + way[0] * out - way[1] * beside, BLADES + up, SHAFT.z + way[1] * out + way[0] * beside];
  }
  const stations = [[2.2, 0.7], [3.4, 1.25], [10.1, 1.75]];
  for (let part = 0; part < stations.length - 1; part += 1) {
    const [[near, wide], [far, wider]] = [stations[part], stations[part + 1]];
    const upper = [at(near, -wide, 0.34), at(near, wide, -0.34), at(far, wider, -0.34), at(far, -wider, 0.34)];
    yard.face(upper, BLADE_TOP);
    yard.face(upper.map(([x, y, z]) => { return [x, y - 0.18, z]; }).reverse(), BLADE_FOOT);
    yard.bar(at(near, -wide, 0.25), at(far, -wider, 0.25), 0.14, 0.2, BLADE_FOOT, 0.02);
    yard.bar(at(near, wide, -0.43), at(far, wider, -0.43), 0.14, 0.2, BLADE_FOOT, 0.02);
  }
  yard.bar(at(10.1, -1.75, 0.25), at(10.1, 1.75, -0.43), 0.14, 0.2, BLADE_FOOT, 0.02);
  yard.pipe([at(1.1, 0, -0.1), at(3, 0, -0.1), at(3.7, 0, -0.1)], [0.42, 0.42, 0.2], [8, 10, 12][rig.level], LOOKS.iron, true);
}

// A motor with cooling ribs all round between two heights.
function buildMotor(rig, bottom, top, radius, look) {
  const { yard } = rig;
  const round = [12, 18, 24][rig.level];
  yard.turned([SHAFT.x, SHAFT.z], [[0.02, bottom], [radius * 0.62, bottom + 0.04], [radius * 0.94, bottom + 0.26], [radius, bottom + 0.3], [radius, top - 0.34], [radius * 0.8, top - 0.1], [0.02, top]], round, look);
  for (const height of [bottom + 0.34, top - 0.44]) {
    yard.turned([SHAFT.x, SHAFT.z], [[radius, height - 0.1], [radius + 0.16, height - 0.08], [radius + 0.16, height + 0.08], [radius, height + 0.1]], round, LOOKS.iron);
  }
  const ribs = [10, 16, 26][rig.level];
  for (let rib = 0; rib < ribs; rib += 1) {
    const angle = rib / ribs * Math.PI * 2;
    yard.bar(roundAt(angle, radius + 0.04, bottom + 0.4), roundAt(angle, radius + 0.04, top - 0.5), 0.07, 0.16, look);
  }
}

// A beam right across the shaft at a height, held by a bracket of plate at both ends.
function buildBeam(rig, angle, height, reach, thick) {
  const { yard } = rig;
  yard.bar(roundAt(angle, -reach, height), roundAt(angle, reach, height), thick, thick * 1.2, BLADE_FOOT, 0.06);
  for (const way of [-1, 1]) {
    yard.bar(roundAt(angle, way * (reach - 0.5), height), roundAt(angle, way * (reach + 0.02), height), thick * 2.2, thick * 2.1, LOOKS.iron, 0.05);
    yard.bar(roundAt(angle, way * (reach - 0.8), height), roundAt(angle, way * (reach - 0.5), height), thick * 1.5, thick * 1.5, LOOKS.steel, 0.05);
  }
}

function buildFan(rig) {
  const { yard } = rig;
  const { x, z, radius } = SHAFT;
  const round = [26, 44, 64][rig.level];
  // A ring of the shaft whose profile is given from its foot up.
  const ring = (profile, look) => { yard.turned([x, z], profile, round, look); };
  // The tall white wall, plain but for thin seams between its plates.
  shaftWall(rig, x, z, radius, CEILING - 0.3, LEDGE, SHAFT_WHITE, round);
  const seams = [10, 14, 14][rig.level];
  for (let seam = 0; seam < seams; seam += 1) {
    const angle = (seam + 0.4) / seams * Math.PI * 2;
    yard.bar(roundAt(angle, radius - 0.03, CEILING - 0.2), roundAt(angle, radius - 0.03, LEDGE), 0.05, 0.05, LOOKS.dull);
  }
  // The black flange round its mouth, with teeth of bolts.
  ring([[radius, CEILING - 0.3], [radius + 0.5, CEILING - 0.3], [radius + 0.68, CEILING - 0.16], [radius + 0.68, CEILING + 0.02]], BLADE_FOOT);
  ring([[radius, CEILING - 0.02], [radius - 0.1, CEILING - 0.06], [radius - 0.1, CEILING - 0.24], [radius, CEILING - 0.28]], BLADE_FOOT);
  if (rig.level > 0) {
    const teeth = [0, 60, 110][rig.level];
    for (let tooth = 0; tooth < teeth; tooth += 1) {
      const angle = tooth / teeth * Math.PI * 2;
      yard.bar(roundAt(angle, radius + 0.12, CEILING - 0.34), roundAt(angle, radius + 0.32, CEILING - 0.34), 0.14, 0.1, LOOKS.steel);
    }
  }
  // The dark ledge over it, and cream rings that step back out to the room's floor.
  ring([[radius, LEDGE], [radius - 0.9, LEDGE], [radius - 1, LEDGE + 0.1], [radius - 1, LEDGE + 0.3]], BLADE_FOOT);
  ring([[radius - 1, LEDGE + 0.3], [radius - 0.94, LEDGE + 1]], RING_CREAM);
  ring([[radius - 0.94, LEDGE + 1], [radius - 0.5, LEDGE + 1.02]], LOOKS.dull);
  ring([[radius - 0.5, LEDGE + 1.02], [radius - 0.46, LEDGE + 1.3]], RING_CREAM);
  ring([[radius - 0.46, LEDGE + 1.3], [radius, LEDGE + 1.32]], LOOKS.dull);
  ring([[radius, LEDGE + 1.32], [radius, DRUM_FLOOR + 0.16]], RING_CREAM);
  ring([[radius, DRUM_FLOOR + 0.16], [radius + 0.34, DRUM_FLOOR + 0.16], [radius + 0.34, DRUM_FLOOR]], LOOKS.iron);
  // A few small lamps at the mouth and round the upper rim.
  for (let lamp = 0; lamp < 9; lamp += 1) {
    const angle = lamp / 9 * Math.PI * 2 + 0.2;
    rig.lamps.push({ at: roundAt(angle, radius - 0.2, CEILING - 0.1), colour: "#f4fff2", size: 0.3, blink: 0 });
    rig.lamps.push({ at: roundAt(angle + 0.3, radius + 0.2, DRUM_FLOOR + 0.3), colour: "#fff6d8", size: 0.26, blink: 0 });
  }

  const blades = 7;
  for (let blade = 0; blade < blades; blade += 1) {
    buildBlade(rig, blade / blades * Math.PI * 2 + 0.24);
  }
  const plate = [16, 24, 32][rig.level];
  yard.turned([x, z], [[0.02, BLADES - 0.62], [1.5, BLADES - 0.6], [1.7, BLADES - 0.5], [1.7, BLADES + 0.24], [1.44, BLADES + 0.34], [1.44, BLADES + 0.5], [0.02, BLADES + 0.54]], plate, LOOKS.iron);
  yard.turned([x, z], [[1.7, BLADES - 0.2], [1.92, BLADES - 0.16], [1.92, BLADES + 0.06], [1.7, BLADES + 0.1]], plate, LOOKS.steel);
  // The upper motor on its beam over the blades, the lower one on its own beam under them.
  const above = BLADES + 1.1;
  buildBeam(rig, 1.05, above, radius - 0.5, 0.42);
  buildMotor(rig, BLADES + 0.5, BLADES + 2.9, 1.05, tinted(LOOKS.dull, 0.42, 0.42, 0.34));
  const below = LEDGE - 0.32;
  buildBeam(rig, 2.5, below, radius - 0.4, 0.34);
  yard.bar(roundAt(0.72, 1, below - 0.1), roundAt(0.72, radius - 0.5, below), 0.3, 0.34, BLADE_FOOT, 0.05);
  yard.bar(roundAt(0.72, radius - 0.9, below), roundAt(0.72, radius - 0.38, below), 0.74, 0.7, LOOKS.iron, 0.05);
  buildMotor(rig, below - 1.6, below + 0.55, 1, lit(tinted(LOOKS.cyanSteel, 1.6, 1.3, 1.2), 0.45));
  // Its cage, a loop of cable, red hoses.
  for (let rib = 0; rib < 6; rib += 1) {
    const angle = rib * Math.PI / 3;
    yard.bar(roundAt(angle, 1.34, below - 1.7), roundAt(angle, 1.34, below + 0.4), 0.08, 0.08, LOOKS.iron);
    yard.bar(roundAt(angle, 1.34, below - 1.7), roundAt(angle + Math.PI / 3, 1.34, below - 1.7), 0.08, 0.08, LOOKS.iron);
  }
  yard.pipe([roundAt(0.72, 1, below - 0.7), roundAt(0.8, 3, below - 0.86), roundAt(0.7, 6, below - 0.56), roundAt(0.74, radius - 0.6, below - 0.3)], 0.08, 6, LOOKS.black);
  yard.pipe([roundAt(2.4, 1, below - 0.5), roundAt(2.3, 1.9, below - 0.7), roundAt(2.4, 2.8, below + 0.1)], 0.09, 6, LOOKS.redSteel);
  // The ladder on the shaft's inner wall, facing whoever comes in from the stairs.
  const angle = 2.9;
  ladder(rig, x + Math.cos(angle) * (radius - 0.3), z + Math.sin(angle) * (radius - 0.3), CEILING - 0.2, LEDGE - 0.1, [-Math.cos(angle), -Math.sin(angle)]);
}

// The round room over the fan: tall teal stained walls, strip lamps, a round tunnel mouth,
// pipes up the wall, hoses and bottles on the walk round the shaft.
function buildDrumRoom(rig) {
  const { yard } = rig;
  const { x, z, radius } = SHAFT;
  const round = [26, 40, 56][rig.level];
  const wide = radius + 3;
  const outline = [];
  for (let step = 0; step < round; step += 1) {
    const place = roundAt(step / round * Math.PI * 2, wide, 0);
    outline.push([place[0], place[2]]);
  }
  ringLevel(rig, outline, { x, z, radius: radius + 0.34 }, DRUM_FLOOR, tinted(LOOKS.studs, 0.7, 1, 1), false, round);
  yard.level(outline, DRUM_TOP, lit(tinted(LOOKS.dull, 0.16, 0.25, 0.2), 0.4), true);
  rig.shade.push({ outline, top: DRUM_TOP + 0.4 });
  shaftWall(rig, x, z, wide, DRUM_FLOOR, DRUM_TOP, TEAL_WALL, round);
  for (const height of [DRUM_FLOOR + 0.2, DRUM_TOP - 0.3]) {
    yard.turned([x, z], [[wide, height - 0.2], [wide - 0.2, height - 0.14], [wide - 0.2, height + 0.14], [wide, height + 0.2]], round, LOOKS.iron);
  }
  for (let post = 0; post < 12; post += 1) {
    const angle = post * Math.PI / 6 + 0.26;
    yard.bar(roundAt(angle, wide - 0.05, DRUM_FLOOR + 0.3), roundAt(angle, wide - 0.05, DRUM_TOP - 0.4), 0.1, 0.1, LOOKS.dull);
    if (post % 3 === 0) {
      for (const beside of [0.08, 0.11]) {
        yard.pipe([roundAt(angle + beside, wide - 0.28, DRUM_FLOOR), roundAt(angle + beside, wide - 0.28, DRUM_TOP)], 0.12, 8, LOOKS.dull);
      }
    }
    if (post % 2 === 0) {
      const [from, to] = [roundAt(angle + 0.2, wide - 0.5, DRUM_TOP - 0.7), roundAt(angle + 0.32, wide - 0.5, DRUM_TOP - 0.7)];
      strip(rig, from, to, LOOKS.coldLamp, 0);
      rig.lamps.push({ at: [(from[0] + to[0]) / 2, from[1] - 0.2, (from[2] + to[2]) / 2], colour: "#c8fff4", size: 0.9, blink: 0 });
    }
  }
  // The tunnel's mouth: a ring in the wall with the dark behind it.
  const mouth = roundAt(0, wide - 0.3, DRUM_FLOOR + 2.1);
  yard.pipe([mouth, [mouth[0] - 0.6, mouth[1], z]], [2, 2], 24, LOOKS.steel);
  yard.pipe([[mouth[0] - 0.6, mouth[1], z], [mouth[0] - 0.1, mouth[1], z]], [2, 1.64], 24, LOOKS.dull);
  yard.pipe([[mouth[0] - 0.1, mouth[1], z], [mouth[0], mouth[1], z]], 1.66, 24, LOOKS.black, true);
  // Bottles by the wall and a hose that lies about.
  for (let bottle = 0; bottle < 5; bottle += 1) {
    const spot = roundAt(3.6 + bottle * 0.045, wide - 0.6, 0);
    yard.turned([spot[0], spot[2]], [[0.22, DRUM_FLOOR], [0.22, DRUM_FLOOR + 1.3], [0.08, DRUM_FLOOR + 1.56], [0.08, DRUM_FLOOR + 1.7]], 8, LOOKS.iron);
  }
  const hose = [];
  for (let step = 0; step <= 14; step += 1) {
    hose.push(roundAt(3.9 + step * 0.045, wide - 1.3 - 0.45 * Math.sin(step * 1.1), DRUM_FLOOR + 0.09));
  }
  yard.pipe(hose, 0.07, 6, LOOKS.cyanSteel);
}

/* ------------------------------------------------------------------ */
/* The hall                                                             */
/* ------------------------------------------------------------------ */

// Rounds off the upper corners of an opening in a long wall at `z`, between two x: plates
// that bend in by `reach` metres over `drop` metres, with a thick edge.
function buildArch(rig, z, from, to, reach, drop, look) {
  const { yard } = rig;
  const steps = [4, 7, 10][rig.level];
  for (const [corner, way] of [[from, 1], [to, -1]]) {
    const bend = [[corner, CEILING], [corner, CEILING - drop]];
    for (let step = 0; step <= steps; step += 1) {
      const angle = step / steps * Math.PI / 2;
      bend.push([corner + way * reach * (1 - Math.cos(angle)), CEILING - drop + drop * Math.sin(angle) - 0.02]);
    }
    for (let step = 2; step < bend.length - 1; step += 1) {
      const [first, next] = [bend[step], bend[step + 1]];
      yard.face([[corner, CEILING, z], [first[0], first[1], z], [next[0], next[1], z]], look);
      yard.bar([first[0], first[1], z], [next[0], next[1], z], 0.9, 0.24, LOOKS.redSteel, 0.03);
    }
  }
}

// A stretch of long wall at `z` from floor to ceiling, with seams, a sill and a rail along it.
function buildLongWall(rig, z, from, to, look) {
  const { yard } = rig;
  let way = 1;
  if (z > 0) {
    way = -1;
  }
  yard.box([(from + to) / 2, FLOOR, z], to - from, CEILING - FLOOR, 0.8, 0, look, 0);
  yard.box([(from + to) / 2, FLOOR, z + way * 0.44], to - from, 0.5, 0.24, 0, LOOKS.black, 0.05);
  const plates = Math.round((to - from) / 3.4);
  for (let plate = 0; plate <= plates; plate += 1) {
    const x = from + 0.1 + (to - from - 0.2) * plate / plates;
    yard.bar([x, FLOOR + 0.5, z + way * 0.42], [x, CEILING, z + way * 0.42], 0.16, 0.12, LOOKS.redSteel, 0.02);
  }
  yard.bar([from, FLOOR + 3.3, z + way * 0.42], [to, FLOOR + 3.3, z + way * 0.42], 0.1, 0.14, LOOKS.redSteel, 0.02);
}

// The black ceiling with its rows of little pale hooks. It runs out under the prow too.
function buildCeiling(rig) {
  const { yard } = rig;
  const black = tinted(LOOKS.under, 0.3, 0.3, 0.3);
  const plan = plainBox(HALL.fromX - 11, HALL.fromZ, HALL.toX + 3, HALL.toZ);
  const hole = { x: SHAFT.x, z: SHAFT.z, radius: SHAFT.radius + 0.68 };
  const round = [26, 44, 64][rig.level];
  ringLevel(rig, plan, hole, CEILING, black, true, round);
  yard.sides(plan, CEILING, CEILING + 0.4, LOOKS.iron);
  ringLevel(rig, plan, hole, CEILING + 0.4, LOOKS.dark, false, round);
  // Struts from the part under the prow up to the hull.
  for (const z of [-6, 6]) {
    yard.bar([-36.4, CEILING + 0.3, z], [-34, CEILING + 3.6, z * 0.9], 0.4, 0.4, LOOKS.iron, 0.05);
  }
  const [along, across] = [[4.6, 4.6], [3.1, 3.2], [2.3, 2.8]][rig.level];
  for (let x = HALL.fromX - 9; x < HALL.toX - 1; x += along) {
    for (let z = HALL.fromZ + 2; z < HALL.toZ - 1.4; z += across) {
      if (Math.hypot(x - SHAFT.x, z - SHAFT.z) < SHAFT.radius + 1.2) {
        continue;
      }
      // Two pale claws under a little plate.
      yard.bar([x - 0.13, CEILING - 0.06, z], [x - 0.05, CEILING - 0.36, z], 0.06, 0.05, HOOK);
      yard.bar([x + 0.13, CEILING - 0.06, z], [x + 0.05, CEILING - 0.36, z], 0.06, 0.05, HOOK);
      yard.bar([x - 0.18, CEILING - 0.05, z], [x + 0.18, CEILING - 0.05, z], 0.16, 0.06, LOOKS.iron);
    }
  }
}

// The great red box that hangs over the sea past the hall's west edge, on a leg of its
// own, with letters as high as a Guardian and a warm lamp over them.
function buildSafetyBox(rig) {
  const { yard } = rig;
  const [west, east, north, south] = [-37, -31.4, -12, 6];
  const [low, high] = [FLOOR - 0.5, CEILING];
  const [middleX, middleZ] = [(west + east) / 2, (north + south) / 2];
  yard.box([middleX, low, middleZ], east - west, high - low, south - north, 0, LIT_RED, 0.5);
  yard.box([middleX, low + 0.1, middleZ], east - west + 0.5, 0.7, south - north + 0.5, 0, LOOKS.redSteel, 0.16);
  yard.box([middleX, high - 0.7, middleZ], east - west + 0.4, 0.5, south - north + 0.4, 0, LOOKS.redSteel, 0.12);
  // Seams between its plates, and a peeled grey panel at its end.
  for (let z = north + 3; z < south - 1; z += 3) {
    yard.bar([east + 0.02, low + 0.9, z], [east + 0.02, high - 0.8, z], 0.1, 0.12, LOOKS.redSteel, 0.02);
  }
  yard.bar([east + 0.02, low + 4.7, north + 0.6], [east + 0.02, low + 4.7, south - 0.6], 0.1, 0.12, LOOKS.redSteel, 0.02);
  yard.box([east - 0.1, low + 1, south - 1.4], 0.36, high - low - 2, 1.6, 0, LOOKS.rust, 0.06);
  sign(rig, [east + 0.06, 3.6], [east + 0.06, -9.8], low + 1.5, low + 4.1, MORE_SIGNS.safety, SAND_PAINT);
  yard.pipe([[east + 1, CEILING, -1.6], [east + 1, CEILING - 0.8, -1.6]], [0.08, 0.26], 8, LOOKS.iron, true);
  rig.lamps.push({ at: [east + 1, CEILING - 0.95, -1.6], colour: "#ffc870", size: 0.6, blink: 0 });
  leg(rig, middleX, middleZ, low + 0.2, 1.9, { black: 5.4, flare: 1.5 });
}

// The floor, the walls, and what stands between them.
function buildHall(rig) {
  const { yard } = rig;
  const { fromX, toX, fromZ, toZ } = HALL;
  const plan = plainBox(fromX, fromZ, toX, toZ);
  yard.level(plan, FLOOR, LOOKS.studs);
  yard.level(plan, FLOOR - 0.7, LOOKS.under, true);
  yard.sides(plan, FLOOR - 0.7, FLOOR, LOOKS.redSteel);
  for (let x = fromX + 4; x < toX; x += 7) {
    yard.bar([x, FLOOR - 0.9, fromZ + 0.4], [x, FLOOR - 0.9, toZ - 0.4], 0.4, 0.5, LOOKS.iron, 0.05);
  }
  buildCeiling(rig);
  buildSafetyBox(rig);
  // Box pillars, 3 m thick, with sills.
  for (const [x, z] of [[fromX + 1.5, fromZ + 1.5], [fromX + 1.5, toZ - 1.5], [toX - 1.5, fromZ + 1.5], [toX - 1.5, toZ - 1.5], [10.4, toZ - 1.5], [18.4, -5.4], [18.4, 6]]) {
    yard.box([x, FLOOR, z], 3, CEILING - FLOOR, 3, 0, LOOKS.peeled, 0.2);
    yard.box([x, FLOOR, z], 3.3, 0.7, 3.3, 0, LOOKS.black, 0.1);
    yard.box([x, CEILING - 0.6, z], 3.5, 0.6, 3.5, 0, LOOKS.iron, 0.1);
    for (const side of [-1.52, 1.52]) {
      yard.box([x + side, FLOOR + 1, z], 0.1, 0.12, 2.6, 0, LOOKS.redSteel);
      yard.box([x + side, FLOOR + 4.6, z], 0.1, 0.12, 2.6, 0, LOOKS.redSteel);
    }
  }
  // Slim square columns of iron round the fan.
  for (const [x, z] of [[-19.6, -11], [-19.6, 11], [11.6, -10.6]]) {
    yard.box([x, FLOOR, z], 0.7, CEILING - FLOOR, 0.7, 0, tinted(LOOKS.rust, 0.9, 0.5, 0.5), 0.1);
    yard.box([x, FLOOR, z], 1.1, 1.5, 1.1, 0, tinted(LOOKS.redSteel, 0.5, 1, 1), 0.08);
    yard.box([x, CEILING - 0.5, z], 1.1, 0.5, 1.1, 0, LOOKS.iron, 0.08);
  }
  // The north side: a long red wall between two arches, then a peeled one with a window.
  const north = fromZ + 0.5;
  const south = toZ - 0.5;
  buildLongWall(rig, north, -17, 2, LOOKS.crimson);
  buildLongWall(rig, north, 10, toX - 3, LOOKS.peeled);
  for (const [from, to] of [[fromX + 3, -17], [2, 10]]) {
    buildArch(rig, north, from, to, 3.4, 5.2, LOOKS.crimson);
    yard.box([(from + to) / 2, CEILING - 0.6, north], to - from, 0.6, 0.7, 0, LOOKS.redSteel, 0);
  }
  yard.box([14, FLOOR + 1.4, north + 0.5], 3.8, 3.4, 0.4, 0, LOOKS.redSteel, 0.3);
  yard.box([14, FLOOR + 1.8, north + 0.6], 3, 2.6, 0.34, 0, LOOKS.black, 0.3);
  sign(rig, [18.4, north + 0.4], [21.8, north + 0.4], FLOOR + 2.4, FLOOR + 5.6, MORE_SIGNS.triangles, SAND_PAINT);
  // The south side: one very wide window on the sea under a low red lintel, then a gap
  // over the water, closed by a truss and a rail only.
  buildArch(rig, south, fromX + 3, 8.9, 5, 6.2, LOOKS.crimson);
  yard.box([(fromX + 11.9) / 2, CEILING - 1.3, south], 11.9 - fromX - 6, 1.3, 0.7, 0, LOOKS.crimson, 0);
  truss(rig, [11.9, FLOOR - 0.75, toZ - 0.1], [toX - 3, FLOOR - 0.75, toZ - 0.1], 1.1, LOOKS.redSteel, 1.6);
  // The east wall is closed but for a passage.
  for (const [from, to] of [[fromZ + 3, -4], [3, toZ - 3]]) {
    yard.box([toX - 0.7, FLOOR, (from + to) / 2], 0.6, CEILING - FLOOR, to - from, 0, LOOKS.peeled, 0);
    for (let z = from + 1; z < to; z += 2.2) {
      yard.box([toX - 1.06, FLOOR, z], 0.16, CEILING - FLOOR, 0.3, 0, LOOKS.redSteel);
    }
  }
  // Rails along the open sides.
  for (const [from, to] of [[fromX + 3, 8.9], [11.9, toX - 3]]) {
    rail(rig, [[from, FLOOR, toZ - 0.2], [to, FLOOR, toZ - 0.2]], LOOKS.iron);
  }
  for (const [from, to] of [[fromX + 3, -17], [2, 10]]) {
    rail(rig, [[from, FLOOR, fromZ + 0.2], [to, FLOOR, fromZ + 0.2]], LOOKS.iron);
  }
  rail(rig, [[fromX + 0.2, FLOOR, fromZ + 3], [fromX + 0.2, FLOOR, toZ - 3]], LOOKS.iron);

  // Stairs up to a landing by the passage, nets, crates, bottles, pipes.
  stairs(rig, [15.4, FLOOR, 0.4], [22.4, FLOOR + 3.4, 0.4], 2.2);
  yard.block(plainBox(22.4, -2.6, toX - 1, 3), FLOOR + 3.1, FLOOR + 3.4, LOOKS.iron, LOOKS.grip, true);
  rail(rig, [[22.6, FLOOR + 3.4, -2.5], [toX - 1.2, FLOOR + 3.4, -2.5]]);
  rail(rig, [[22.6, FLOOR + 3.4, 2.9], [toX - 1.2, FLOOR + 3.4, 2.9]]);
  hangingNet(rig, [12.4, CEILING - 0.7, 12.4], [17, CEILING - 0.8, 12.8], 3.6, tinted(LOOKS.net, 0.8, 0.7, 0.4));
  hangingNet(rig, [21, CEILING - 0.7, -13], [26, CEILING - 0.8, -13.4], 3.2, tinted(LOOKS.net, 0.8, 0.7, 0.4));
  for (const [x, z, turn] of [[-23, -9.4, 0.2], [-20.8, -8.2, 0.5], [5.6, 13.4, 0.2], [7.4, 12.2, 0.9], [21, 12.6, 0.4]]) {
    markedCrate(rig, x, FLOOR, z, turn);
  }
  markedCrate(rig, -23, FLOOR + 1.21, -9.4, 0.3);
  for (let bottle = 0; bottle < 6; bottle += 1) {
    yard.turned([13 + (bottle % 3) * 0.5, 13.4 + Math.floor(bottle / 3) * 0.5], [[0.2, FLOOR], [0.2, FLOOR + 1.3], [0.1, FLOOR + 1.5], [0.08, FLOOR + 1.66]], 8, tinted(LOOKS.teal, 0.6, 0.9, 0.8));
  }
  canister(rig, 3.6, FLOOR, 13.6, 0.36, 1.2, 0.6, LOOKS.orange);
  reel(rig, 6, FLOOR, -14, 0.7, 0.4);
  pipeRun(rig, [[10, CEILING - 0.9, 13.9], [toX - 1.4, CEILING - 0.9, 13.9]], 0.36, tinted(LOOKS.redSteel, 0.8, 1, 1));
  pipeRun(rig, [[fromX + 3, CEILING - 0.8, -14.6], [toX - 3, CEILING - 0.8, -14.6]], 0.26, tinted(LOOKS.redSteel, 0.6, 1, 1));
  // Cold lamps on the ceiling.
  for (const [x, z] of [[-21, 5], [13, -4], [14, 8], [23, -10]]) {
    strip(rig, [x - 0.9, CEILING - 0.7, z], [x + 0.9, CEILING - 0.7, z], LOOKS.lamp, 9);
    rig.lamps.push({ at: [x, CEILING - 0.9, z], colour: "#eafff4", size: 0.6, blink: 0 });
  }
  rig.pools.push({ x: SHAFT.x, z: SHAFT.z, size: 15, light: 0.42 });
}

export function buildUnderDeck(rig) {
  const { yard } = rig;
  buildHall(rig);
  buildFan(rig);
  buildDrumRoom(rig);
  const legs = [[-20, -10], [-20, 10], [3, -10], [3, 10], [24, -10], [24, 10]];
  for (const [x, z] of legs) {
    leg(rig, x, z, FLOOR - 0.7, 2.9, { black: 5.4, flare: 1.5 });
  }
  // One thick yellow column beside the red ones, and a way up from the sea.
  yard.turned([12.6, 15], [[1.4, -14], [1.4, FLOOR - 0.6]], 14, tinted(LOOKS.yellow, 0.64, 0.6, 0.5));
  crossPipe(rig, [24, 10], [42, 24], PIPE_HEIGHT, 0.95, true);
  leg(rig, 42, 24, PIPE_HEIGHT + 1.6, 1.6, { black: 6, flare: 1.2 });
  walkway(rig, [HALL.toX, FLOOR + 0.1, 0], [HALL.toX + 9, FLOOR + 0.4, 6], 2.6, true);
}
