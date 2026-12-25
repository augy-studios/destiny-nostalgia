// The machine in the middle of The Vault: the drum with its three curved fins, the black cage
// of rings with a window of the lock over each plate, the great level ring with its two half
// bowls, the struts, and the glass globe that lights the room. Sizes are measured from
// pictures of the real one, in metres.

import { GLOBE_HEIGHT, LIGHT_CODE } from "./the-vault-scene-light.js";
import { add, around, bend, createShaper, frameFor } from "./the-vault-scene-shapes.js";

const BRONZE = { colour: [0.095, 0.09, 0.07], kind: 1 };
const BRIGHT_BRONZE = { colour: [0.62, 0.57, 0.42], kind: 1 };
const DRUM = { colour: [0.23, 0.27, 0.26], kind: 0 };
const WORN_STONE = { colour: [0.54, 0.53, 0.43], kind: 0 };
const STEP_STONE = { colour: [0.12, 0.135, 0.13], kind: 0 };
const KNOB = { colour: [0.012, 0.012, 0.012], kind: 1 };

// How finely the curves are made for each quality.
export const SHAPE_DETAILS = { high: 0.9, medium: 0.64, low: 0.27 };

const CAGE_HEIGHT = 5.7;
const WINDOW_RADIUS = 2.78;
const WINDOW_HEIGHT = 4.55;
const WINDOW_TILT = (20 * Math.PI) / 180;
// The angle of each plate round the machine, and of the fins between them.
export const PLATE_DEGREES = [0, -120, 120];
const FIN_DEGREES = [60, 180, 300];

// A place on a flat round thing: its middle, which way it faces, and how far right and up.
function onFace(middle, normal, across, over, forward = 0) {
  const [right, up] = frameFor(normal);
  return add(add(add(middle, right, across), up, over), normal, forward);
}

// A line of places along part of a circle on a flat round thing.
function arcOn(middle, normal, centre, radius, start, end, steps, forward = 0) {
  return Array.from({ length: steps + 1 }, (unused, step) => {
    const angle = ((start + ((end - start) * step) / steps) * Math.PI) / 180;
    return onFace(middle, normal, centre[0] + Math.cos(angle) * radius, centre[1] + Math.sin(angle) * radius, forward);
  });
}

/* ---- The drum and its fins ---- */

function buildDrum(shaper) {
  // Two shallow steps, the lower one with a rounded edge.
  shaper.turned([0, 0, 0], [[4.5, 0], [4.44, 0.1], [4.34, 0.16], [3.72, 0.17], [3.7, 0.17], [3.68, 0.29], [3.6, 0.34], [2.6, 0.35]], STEP_STONE, 72);
  shaper.turned([0, 0, 0], [[2.4, 0.33], [2.4, 0.68], [2.3, 0.7], [2.29, 1.98], [2.33, 2.02], [2.4, 2.05], [2.42, 2.12], [2.36, 2.19], [2.26, 2.2], [2.16, 2.18], [2.12, 2.13], [0.01, 2.13]], DRUM, 72);
  // The pale band at its foot, worn by all those boots.
  shaper.turned([0, 0, 0], [[2.56, 0.33], [2.54, 0.42], [2.47, 0.45], [2.44, 0.66], [2.4, 0.7], [2.3, 0.71]], WORN_STONE, 72);
  for (const height of [0.76, 1.93]) {
    shaper.hoop([0, height, 0], [0, 1, 0], 2.305, 0.014, BRIGHT_BRONZE, { steps: 72, sides: 5 });
  }
}

// One fin: a tall blade that sweeps up and out from the drum. Its two sides spread towards the
// outer edge, with an open lattice between them there. The upper half of each side is a pale
// worn panel that catches the globe's light, and the lower half is dark like the drum.
function buildFin(shaper, degrees) {
  const [outX, , outZ] = around(degrees, 1);
  const sideX = outZ;
  const sideZ = -outX;
  const place = (radius, height, side) => { return [outX * radius + sideX * side, height, outZ * radius + sideZ * side]; };
  // Where the inner and outer edges are at each height: [height, inner, outer, half the width].
  const lines = [[0.3, 2.2, 3.86, 0.46], [0.9, 2.2, 3.78, 0.45], [1.5, 2.2, 3.7, 0.43], [2.0, 2.2, 3.64, 0.41], [2.3, 2.29, 3.61, 0.4], [2.6, 2.4, 3.6, 0.38], [2.9, 2.54, 3.6, 0.37], [3.2, 2.7, 3.6, 0.36], [3.5, 2.88, 3.63, 0.34], [3.8, 3.08, 3.67, 0.3], [4.1, 3.29, 3.71, 0.22], [4.4, 3.52, 3.76, 0.12], [4.6, 3.68, 3.79, 0.03]];
  // The inner edge, the outer edge and half the width at any height.
  const edgesAt = (height) => {
    let index = 0;
    while (index < lines.length - 2 && lines[index + 1][0] < height) {
      index += 1;
    }
    const along = (height - lines[index][0]) / (lines[index + 1][0] - lines[index][0]);
    return [1, 2, 3].map((column) => { return lines[index][column] + (lines[index + 1][column] - lines[index][column]) * along; });
  };
  // A place on one side, `along` from the inner edge (0) to the outer (1).
  const onSide = (along, height, side, lift = 0) => {
    const [inner, outer, half] = edgesAt(height);
    return place(inner + (outer - inner) * along, height, side * (0.035 + half * along ** 1.6 + lift));
  };
  const shares = [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1];
  const [foot, top] = [lines[0][0], lines[lines.length - 1][0]];
  // How high the dark part reaches: it curves up towards the outer edge.
  const seam = (along) => { return 2.3 + 1.3 * along ** 1.5; };
  for (const side of [-1, 1]) {
    const dark = Array.from({ length: 8 }, (unused, row) => {
      return shares.map((along) => { return onSide(along, foot + (seam(along) - foot) * (row / 7), side); });
    });
    const pale = Array.from({ length: 9 }, (unused, row) => {
      return shares.map((along) => { return onSide(along, seam(along) + (top - seam(along)) * (row / 8), side, -0.012); });
    });
    shaper.grid(dark, DRUM, { isTurned: side === 1 });
    shaper.grid(pale, WORN_STONE, { isTurned: side === 1 });
    // The raised rim, the lip where the two parts meet and a second line on the dark part.
    shaper.tube(lines.map((line) => { return onSide(1, line[0], side); }), 0.05, BRIGHT_BRONZE, { sides: 6 });
    shaper.tube(shares.map((along) => { return onSide(along, seam(along), side); }), 0.032, BRIGHT_BRONZE, { sides: 6 });
    shaper.tube([0.3, 0.9, 1.5, 2.1, 2.6, 2.95].map((height) => { return onSide(0.7, height, side, 0.01); }), 0.014, BRIGHT_BRONZE, { sides: 5 });
    // The dark eye that holds a violet light.
    shaper.ball(onSide(0.62, 3.9, side), [0.075, 0.05, 0.075], KNOB, 1);
  }
  shaper.tube(lines.map((line) => { return place(line[1], line[0], 0); }), 0.05, BRIGHT_BRONZE, { sides: 6 });
  // The lattice on the outer edge: thin rods that cross.
  const [first, last] = [0.3, 4.1];
  for (let rung = 0; rung < 15; rung += 1) {
    for (const way of [-1, 1]) {
      const rod = [];
      for (let step = 0; step <= 5; step += 1) {
        const height = Math.min(last, first + rung * 0.27 + step * 0.13);
        const [, outer, half] = edgesAt(height);
        rod.push(place(outer - 0.01, height, way * half * Math.sin(((step / 5) * 2 - 1) * Math.PI * 0.5)));
      }
      shaper.tube(rod, 0.013, BRONZE, { sides: 4 });
    }
  }
  // The dark back of the lattice.
  shaper.grid(lines.slice(0, 11).map(([height, , outer, half]) => { return [place(outer - 0.16, height, half * 0.8), place(outer - 0.16, height, -half * 0.8)]; }), KNOB);
  for (const [height, forward] of [[0.95, 0.03], [3.62, 0.02]]) {
    const [, outer] = edgesAt(height);
    shaper.ball(place(outer + forward, height, 0), [0.075, 0.12, 0.075], KNOB, 1);
  }
  // Its foot on the step.
  shaper.box(place(3.3, 0.16, 0), [1.2, 0.17, 1.25], DRUM, degrees);
}

/* ---- The cage ---- */

// An open ring with three rounded lobes in it that end in points, like a church window.
function buildTracery(shaper, middle, normal, radius, turned) {
  shaper.band(middle, normal, radius, { wide: 0.17, deep: 0.2, steps: 60 }, BRONZE);
  shaper.hoop(middle.map((value, axis) => { return value + normal[axis] * 0.1; }), normal, radius + 0.045, 0.022, BRIGHT_BRONZE, { steps: 60, sides: 5 });
  const count = 3;
  for (let lobe = 0; lobe < count; lobe += 1) {
    const out = turned + (lobe * 360) / count;
    const angle = (out * Math.PI) / 180;
    const centre = [Math.cos(angle) * radius * 0.44, Math.sin(angle) * radius * 0.44];
    const places = arcOn(middle, normal, centre, radius * 0.5, out - 111, out + 111, 26);
    shaper.tube(places, (share) => { return 0.05 + 0.07 * Math.sin(share * Math.PI) ** 0.5; }, BRONZE, { sides: 6 });
    // The point where two lobes meet, and a dark knob in the corner behind it.
    const between = ((out + 60) * Math.PI) / 180;
    shaper.ball(onFace(middle, normal, Math.cos(between) * radius * 0.8, Math.sin(between) * radius * 0.8), 0.085, KNOB, 1);
    const tip = onFace(middle, normal, Math.cos(between) * radius * 0.36, Math.sin(between) * radius * 0.36);
    const foot = onFace(middle, normal, Math.cos(between) * radius * 0.6, Math.sin(between) * radius * 0.6);
    shaper.tube([tip, foot], (share) => { return 0.01 + 0.09 * share ** 1.5; }, BRONZE, { sides: 6 });
  }
}

// The frame round one window of the lock.
function buildWindowFrame(shaper, middle, normal) {
  shaper.band(middle, normal, 1.62, { wide: 0.15, deep: 0.24, steps: 72 }, BRONZE);
  shaper.hoop(onFace(middle, normal, 0, 0, 0.12), normal, 1.68, 0.024, BRIGHT_BRONZE, { steps: 72, sides: 5 });
  shaper.hoop(onFace(middle, normal, 0, 0, 0.11), normal, 1.55, 0.016, BRIGHT_BRONZE, { steps: 72, sides: 5 });
  // A second, thinner ring that sits a little askew, as the real one's does.
  shaper.hoop(onFace(middle, normal, 0, -0.07, 0.17), normal, 1.44, 0.028, BRONZE, { steps: 60, sides: 6 });
  // The small open ring over the glasses.
  const top = onFace(middle, normal, 0, 0.85, 0.2);
  shaper.band(top, normal, 0.55, { wide: 0.12, deep: 0.16, steps: 40 }, BRONZE);
  shaper.hoop(onFace(middle, normal, 0, 0.85, 0.29), normal, 0.585, 0.02, BRIGHT_BRONZE, { steps: 40, sides: 5 });
  shaper.hoop(onFace(middle, normal, 0, 0.85, 0.25), normal, 0.42, 0.028, BRONZE, { steps: 36, sides: 6 });
  shaper.hoop(onFace(middle, normal, 0, 0.85, 0.05), normal, 0.34, 0.03, BRONZE, { steps: 30, sides: 6 });
  for (const side of [-1, 1]) {
    // Two leaves of metal sweep from the small ring out to the big one.
    const leaves = [
      [[0.5, 0.95], [0.78, 1.02], [1.0, 1.0], [1.2, 0.98]],
      [[0.5, 0.62], [0.72, 0.74], [0.86, 0.72], [1.08, 0.5], [1.36, 0.62]],
      [[0.42, 0.5], [0.62, 0.56], [0.76, 0.66]],
      [[1.42, -0.62], [1.12, -0.78], [0.9, -1.08], [0.82, -1.3]],
      [[0.7, -1.36], [0.34, -1.2], [0, -1.42]],
    ];
    leaves.forEach((leaf, index) => {
      const places = bend(shaper.THREE, leaf.map(([across, over]) => { return onFace(middle, normal, across * side, over, 0.13); }), 14);
      const thick = [0.05, 0.055, 0.07, 0.035, 0.04][index];
      shaper.tube(places, (share) => { return thick * (0.35 + 0.65 * Math.sin((0.12 + share * 0.76) * Math.PI)); }, BRONZE, { sides: 6, flat: 1.6 });
    });
    for (const [across, over] of [[1.05, 0.88], [1.4, 0.12], [1.16, -0.86], [0.5, -1.36]]) {
      shaper.ball(onFace(middle, normal, across * side, over, 0.13), 0.085, KNOB, 1);
    }
  }
}

function buildCage(shaper) {
  const middle = [0, CAGE_HEIGHT, 0];
  // The dark ball inside, ribbed.
  shaper.turned(middle, Array.from({ length: 19 }, (unused, step) => {
    const angle = (step / 18) * Math.PI - Math.PI / 2;
    return [Math.cos(angle) * 2.2 + 0.001, Math.sin(angle) * 2.2];
  }), { colour: [0.03, 0.031, 0.028], kind: 1 }, 48);
  const windows = [];
  PLATE_DEGREES.forEach((degrees) => {
    const [x, , z] = around(degrees, 1);
    const normal = [x * Math.cos(WINDOW_TILT), -Math.sin(WINDOW_TILT), z * Math.cos(WINDOW_TILT)];
    const spot = around(degrees, WINDOW_RADIUS, WINDOW_HEIGHT);
    buildWindowFrame(shaper, spot, normal);
    windows.push({ middle: spot, normal });
    // A plain small ring over each window, one hoop inside another.
    const tip = (38 * Math.PI) / 180;
    const facing = [x * Math.cos(tip), Math.sin(tip), z * Math.cos(tip)];
    const over = around(degrees, 2.75, 6.85);
    shaper.band(over, facing, 0.92, { wide: 0.14, deep: 0.18, steps: 44 }, BRONZE);
    shaper.hoop(add(over, facing, 0.1), facing, 0.98, 0.024, BRIGHT_BRONZE, { steps: 44, sides: 5 });
    shaper.hoop(over, facing, 0.58, 0.045, BRONZE, { steps: 36, sides: 6 });
    for (const side of [-1, 1]) {
      shaper.tube([onFace(over, facing, side * 0.56, 0), onFace(over, facing, side * 0.9, 0)], 0.05, BRONZE, { sides: 5 });
      shaper.tube([onFace(over, facing, 0, side * 0.56), onFace(over, facing, 0, side * 0.9)], 0.05, BRONZE, { sides: 5 });
    }
  });
  for (const degrees of FIN_DEGREES) {
    // Between the windows: a round hole with a deep rim, and over it a great open ring of
    // three lobes that leans back to the globe.
    const [x, , z] = around(degrees, 1);
    const low = around(degrees, 2.85, 5.05);
    const lowFront = [x * 0.98, -0.17, z * 0.98];
    shaper.band(low, lowFront, 1.36, { wide: 0.16, deep: 0.24, steps: 56 }, BRONZE);
    shaper.hoop(add(low, lowFront, 0.12), lowFront, 1.42, 0.026, BRIGHT_BRONZE, { steps: 56, sides: 5 });
    shaper.hoop(low, lowFront, 1.02, 0.05, BRONZE, { steps: 48, sides: 6 });
    shaper.hoop(add(low, lowFront, -0.2), lowFront, 0.86, 0.07, BRONZE, { steps: 40, sides: 6 });
    for (let index = 0; index < 8; index += 1) {
      const angle = index * 0.7854 + 0.39;
      shaper.tube([onFace(low, lowFront, Math.cos(angle) * 1.0, Math.sin(angle) * 1.0), onFace(low, lowFront, Math.cos(angle) * 1.32, Math.sin(angle) * 1.32)], 0.035, BRONZE, { sides: 5 });
    }
    const tip = (47 * Math.PI) / 180;
    buildTracery(shaper, around(degrees, 2.66, 7.35), [x * Math.cos(tip), Math.sin(tip), z * Math.cos(tip)], 1.78, 90);
    // Ribs that run together under the ball like the keel of a boat.
    for (const side of [-1, 1]) {
      const rib = bend(shaper.THREE, [around(degrees + side * 24, 2.85, 4.5), around(degrees + side * 20, 2.35, 3.6), around(degrees + side * 14, 1.3, 2.95), around(degrees, 0.2, 2.66)], 18);
      shaper.tube(rib, 0.055, BRONZE, { sides: 6 });
    }
    const spine = bend(shaper.THREE, [around(degrees, 2.7, 4.3), around(degrees, 2.0, 3.35), around(degrees, 1.0, 2.86), around(degrees, 0.05, 2.62)], 16);
    shaper.tube(spine, (share) => { return 0.075 * (1 - share * 0.4); }, BRONZE, { sides: 6 });
  }
  for (const degrees of PLATE_DEGREES) {
    const spine = bend(shaper.THREE, [around(degrees, 1.86, 3.05), around(degrees, 1.0, 2.8), around(degrees, 0.05, 2.62)], 12);
    shaper.tube(spine, 0.05, BRONZE, { sides: 6 });
  }
  shaper.ball([0, 2.58, 0], [0.16, 0.24, 0.16], BRIGHT_BRONZE, 1);
  // The crown: a level ring with three lobes, and a collar under it.
  buildTracery(shaper, [0, 8.75, 0], [0, 1, 0], 1.42, 30);
  shaper.hoop([0, 7.85, 0], [0, 1, 0], 0.95, 0.07, BRONZE, { steps: 36, sides: 6 });
  shaper.hoop(middle, [0, 1, 0], 3.02, 0.05, BRONZE, { steps: 72, sides: 6 });
  return windows;
}

/* ---- The level ring and the struts ---- */

function buildLevelRing(shaper) {
  const tilt = (4 * Math.PI) / 180;
  const normal = [Math.sin(tilt), Math.cos(tilt), 0];
  const middle = [0, 5.6, 0];
  // Two thin rails with an open slot between them.
  shaper.band(middle, normal, 5.68, { wide: 0.17, deep: 0.13, steps: 120 }, BRONZE);
  shaper.band(middle, normal, 5.9, { wide: 0.1, deep: 0.16, steps: 120 }, BRONZE);
  shaper.hoop(add(middle, normal, 0.075), normal, 5.62, 0.02, BRIGHT_BRONZE, { steps: 120, sides: 5 });
  shaper.hoop(add(middle, normal, 0.085), normal, 5.92, 0.02, BRIGHT_BRONZE, { steps: 120, sides: 5 });
  const [right, up] = frameFor(normal);
  const onRing = (degrees, radius, lift = 0) => {
    const angle = (degrees * Math.PI) / 180;
    return add(add(add(middle, right, Math.cos(angle) * radius), up, Math.sin(angle) * radius), normal, lift);
  };
  for (let index = 0; index < 48; index += 1) {
    shaper.tube([onRing(index * 7.5, 5.74), onRing(index * 7.5, 5.88)], 0.02, BRONZE, { sides: 4 });
  }
  // The two half bowls, and four clasps that hang from the ring.
  for (const degrees of [20, 200]) {
    const [x, y, z] = onRing(degrees, 5.98);
    shaper.turned([x, y - 0.42, z], [[0.01, 0], [0.2, 0.03], [0.34, 0.12], [0.43, 0.27], [0.46, 0.42], [0.41, 0.44], [0.36, 0.38], [0.01, 0.36]], BRONZE, 22);
    shaper.hoop([x, y, z], [0, 1, 0], 0.45, 0.03, BRIGHT_BRONZE, { steps: 30, sides: 6 });
  }
  for (const degrees of [75, 130, 255, 310]) {
    const [x, y, z] = onRing(degrees, 5.78);
    shaper.box([x, y - 0.15, z], [0.32, 0.32, 0.34], BRONZE, degrees);
    shaper.tube([[x, y - 0.1, z], [x, y - 0.95, z]], 0.045, BRONZE, { sides: 6 });
    shaper.hoop([x, y - 1.0, z], [0, 1, 0], 0.11, 0.03, BRONZE, { steps: 14, sides: 5 });
  }
  return onRing;
}

function buildStruts(shaper) {
  for (const degrees of FIN_DEGREES) {
    for (const side of [-1, 1]) {
      // The two rails of a pair stand close together.
      const lean = side * 1.9;
      const low = bend(shaper.THREE, [around(degrees + side * 1.5, 3.62, 4.7), around(degrees + side * 1.5, 3.66, 5.7), around(degrees + side * 1.5, 3.42, 7.1), around(degrees + lean, 2.82, 8.5), around(degrees + lean * 1.4, 2.12, 9.7)], 20);
      shaper.tube(low, (share) => { return 0.05 + 0.03 * share; }, BRONZE, { sides: 6, flat: 1.5 });
      const high = [around(degrees + lean * 1.4, 2.12, 9.7), around(degrees + lean * 1.5, 2.04, 10.3), around(degrees + lean * 1.5, 2.04, 17.5)];
      shaper.tube(high, 0.075, BRONZE, { sides: 6 });
    }
    // Between the pair at the shoulder, and the long arm under the ceiling.
    shaper.tube([around(degrees - 6.2, 2.12, 9.75), around(degrees + 6.2, 2.12, 9.75)], 0.06, BRONZE, { sides: 6 });
    shaper.tube([around(degrees - 3, 3.64, 5.55), around(degrees + 3, 3.64, 5.55)], 0.07, BRONZE, { sides: 6 });
    const arm = bend(shaper.THREE, [around(degrees, 2.04, 13.1), around(degrees, 2.9, 13.3), around(degrees, 4.3, 14.5), around(degrees, 5.3, 16.4), around(degrees, 5.5, 18)], 16);
    shaper.tube(arm, 0.07, BRONZE, { sides: 6 });
  }
}

// The dish of rings under the ceiling, lit from below by the globe.
function buildDish(shaper) {
  const look = { colour: [0.16, 0.145, 0.10], kind: 1 };
  const rim = { colour: [0.9, 0.78, 0.5], kind: 1 };
  const profile = [[2.4, 17.4], [5.2, 17.2], [5.6, 16.4], [6.3, 16.2], [6.5, 15.7], [7.1, 15.55], [7.3, 15.8], [8.4, 16.2], [9.6, 16.25], [9.8, 15.7], [10.4, 15.5], [10.7, 15.75], [11.4, 15.8], [11.6, 15.2], [12.2, 15.0], [12.5, 15.3], [12.7, 16.4], [16, 17.6], [38, 18.5]];
  shaper.turned([0, 0, 0], profile, look, 96);
  for (const [radius, height, thick] of [[6.42, 15.64, 0.06], [7.2, 15.6, 0.045], [9.72, 15.66, 0.06], [10.55, 15.55, 0.05], [11.66, 15.14, 0.07], [12.4, 15.1, 0.06], [8.9, 16.2, 0.03]]) {
    shaper.hoop([0, height, 0], [0, 1, 0], radius, thick * 0.7, rim, { steps: 96, sides: 5 });
  }
}

/* ---- The windows of the lock, the globe and the small lights ---- */

// The black mesh with the three glasses, over each plate.
function makeWindow(THREE, light, { middle, normal, picture }) {
  const [right, up] = frameFor(normal);
  const material = light.makeMaterial({
    uniforms: { uPicture: { value: picture }, uGlow: { value: 0 }, uDim: { value: 0 } },
    vertexShader: `
      varying vec3 vPlace;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uPicture;
      uniform float uGlow;
      uniform float uDim;
      varying vec3 vPlace;
      varying vec2 vUv;
      ${LIGHT_CODE}
      void main() {
        vec3 paint = texture2D(uPicture, vUv).rgb;
        vec2 spot = (vUv - 0.5) * 2.0;
        float dust = texture2D(uNoise, vUv * 1.7).g;
        // The middle glass lights first, then the two beside it.
        float sides = smoothstep(0.3, 0.4, abs(spot.x));
        float turn = mix(smoothstep(0.0, 0.5, uGlow), smoothstep(0.45, 1.0, uGlow), sides);
        vec3 cool = vec3(0.93, 1.03, 1.10);
        vec3 rose = vec3(1.28, 0.88, 0.72);
        vec3 glass = mix(cool, rose, paint.g) * paint.r * (0.72 + 0.4 * dust);
        float sheen = 0.5 + 0.5 * dot(normalize(vPlace - cameraPosition), vec3(0.0, 1.0, 0.0));
        vec3 colour = vec3(0.080, 0.092, 0.086) * paint.b * (0.35 + 1.1 * dust) * (0.5 + sheen * 0.7);
        colour += vec3(0.0035, 0.004, 0.004);
        colour += glass * turn * mix(1.25, 0.10, uDim);
        gl_FragColor = vec4(hazed(colour, vPlace), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), material);
  const matrix = new THREE.Matrix4().makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...normal));
  mesh.quaternion.setFromRotationMatrix(matrix);
  mesh.position.set(...add(middle, normal, 0.03));
  return mesh;
}

// The glass ball, and the flat burning light in it.
function makeGlobe(THREE, light) {
  const group = new THREE.Group();
  group.position.y = GLOBE_HEIGHT;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.5, 40, 28), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vFront;
      varying vec3 vSeen;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vSeen = seen.xyz;
        vFront = normalMatrix * normal;
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: `
      varying vec3 vFront;
      varying vec3 vSeen;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vFront), normalize(vSeen)));
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.46) * (0.16 + 1.5 * pow(max(rim, 0.0), 5.0)), 1.0);
      }
    `,
  }));
  glass.renderOrder = 3;
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSeconds: light.uniforms.uSeconds, uBoost: { value: 0 } },
    vertexShader: `
      varying vec2 vSpot;
      void main() {
        vSpot = position.xy * 2.0;
        vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        gl_Position = projectionMatrix * (middle + vec4(position.xy * 9.0, 0.0, 0.0));
      }
    `,
    fragmentShader: `
      uniform float uSeconds;
      uniform float uBoost;
      varying vec2 vSpot;
      void main() {
        vec2 spot = vSpot * 4.5;
        float core = exp(-pow(length(spot / vec2(1.0, 0.44)), 3.0));
        float streak = exp(-pow(length(spot / vec2(0.42, 0.09) - vec2(0.0, 6.2)), 2.0));
        float halo = exp(-length(spot) * 1.15) * smoothstep(1.0, 0.4, length(vSpot));
        float breath = 1.0 + 0.04 * sin(uSeconds * 1.7) + uBoost;
        gl_FragColor = vec4((vec3(1.0, 0.95, 0.84) * (core * 9.0 + streak * 3.0) + vec3(1.0, 0.70, 0.32) * halo * 1.5) * breath, 1.0);
      }
    `,
  }));
  flame.renderOrder = 2;
  flame.frustumCulled = false;
  group.add(flame, glass);
  return { group, flame };
}

// Small lights that always face the camera: { at, size, colour }.
export function makeSparks(THREE, sparks) {
  const geometry = new THREE.InstancedBufferGeometry();
  const square = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute("position", square.getAttribute("position"));
  geometry.setIndex(square.index);
  geometry.setAttribute("aPlace", new THREE.InstancedBufferAttribute(new Float32Array(sparks.flatMap((spark) => { return [...spark.at, spark.size]; })), 4));
  geometry.setAttribute("aColour", new THREE.InstancedBufferAttribute(new Float32Array(sparks.flatMap((spark) => { return spark.colour; })), 3));
  geometry.instanceCount = sparks.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aPlace;
      attribute vec3 aColour;
      varying vec2 vSpot;
      varying vec3 vColour;
      void main() {
        vSpot = position.xy * 2.0;
        vColour = aColour;
        vec4 middle = viewMatrix * vec4(aPlace.xyz, 1.0);
        gl_Position = projectionMatrix * (middle + vec4(position.xy * aPlace.w, 0.12, 0.0));
      }
    `,
    fragmentShader: `
      varying vec2 vSpot;
      varying vec3 vColour;
      void main() {
        float far = length(vSpot);
        float light = exp(-far * far * 60.0) * 7.0 + exp(-far * 6.0) * 0.55;
        gl_FragColor = vec4(vColour * light * smoothstep(1.0, 0.6, far), 1.0);
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

// The violet-white studs along the rings, about eight to a ring.
function studPlaces(windows, onRing) {
  const studs = [];
  const violet = [0.80, 0.72, 1.25];
  for (const { middle, normal } of windows) {
    for (const degrees of [8, 42, 138, 172, 205, 242, 270, 298, 335]) {
      const angle = (degrees * Math.PI) / 180;
      studs.push({ at: onFace(middle, normal, Math.cos(angle) * 1.5, Math.sin(angle) * 1.5, 0.2), size: 0.3, colour: violet });
    }
  }
  for (const degrees of FIN_DEGREES) {
    const middle = around(degrees, 2.86, 5.05);
    for (let index = 0; index < 6; index += 1) {
      const angle = index * 1.047 + 0.4;
      studs.push({ at: onFace(middle, around(degrees, 1), Math.cos(angle) * 1.36, Math.sin(angle) * 1.36), size: 0.24, colour: violet });
    }
    studs.push({ at: around(degrees, 3.86, 0.98), size: 0.4, colour: violet }, { at: around(degrees, 3.74, 3.66), size: 0.34, colour: violet });
    for (const side of [-1, 1]) {
      studs.push({ at: around(degrees + side * 3.4, 3.55, 3.9), size: 0.3, colour: violet });
    }
  }
  for (let index = 0; index < 16; index += 1) {
    studs.push({ at: onRing(index * 22.5 + 9, 6.0, -0.02), size: 0.24, colour: violet });
  }
  return studs;
}

// Builds the machine. Returns { mesh, group, windows (the lock's meshes, by plate), flame }.
export function createMachine(THREE, { light, pictures, quality }) {
  const shaper = createShaper(THREE, SHAPE_DETAILS[quality]);
  buildDrum(shaper);
  for (const degrees of FIN_DEGREES) {
    buildFin(shaper, degrees);
  }
  const spots = buildCage(shaper);
  const onRing = buildLevelRing(shaper);
  buildStruts(shaper);
  buildDish(shaper);
  const mesh = new THREE.Mesh(shaper.build(), light.material);
  const group = new THREE.Group();
  const windows = spots.map((spot, place) => {
    return makeWindow(THREE, light, { ...spot, picture: pictures.windows[place] });
  });
  const globe = makeGlobe(THREE, light);
  group.add(mesh, ...windows, globe.group, makeSparks(THREE, studPlaces(spots, onRing)));
  return { mesh, group, windows, flame: globe.flame };
}
