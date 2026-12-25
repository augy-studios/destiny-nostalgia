// Explore: what stands about in the First Spire (see shuro-chi.js): tubs with
// trees, tall fins with a red light at the tip, benches, a laid table, a globe,
// and the broken pieces round the highest floor.

import { FLOORS, PERGOLAS, rimAt } from "./shuro-chi-plan.js";
import { KIND, addBox, addTube, addTurned, addTusk, createRandom } from "./shuro-chi-shapes.js";
import { addBall, addPillar } from "./shuro-chi-tower.js";

// Round tubs of stone: [x, z, floor, reach, height, what grows there].
export const TUBS = [
  [-3, -27, 2, 2.6, 1.5, "dead"], [4.5, -31.5, 2, 1.5, 1.2, "shrub"], [-27, -8, 2, 3.1, 1.4, "dead"], [-11.5, -14, 2, 1.3, 1.5, "shrub"], [-15, 30, 2, 1.8, 1.3, "shrub"], [8, -20, 2, 2.4, 1.5, "dead"],
  [3, -30, 1, 2.2, 1.4, "pine"], [10, -33, 1, 1.7, 1.1, "shrub"], [-34, 0, 1, 2.1, 1.3, "pine"], [-10, 33, 1, 1.9, 1.2, "shrub"], [-2, 34, 1, 1.6, 1.1, "shrub"], [35, 0, 1, 1.6, 1.2, "shrub"],
  [4, -29, 0, 2, 1.3, "shrub"], [-33, -4, 0, 1.8, 1.2, "pine"], [-6, 32, 0, 1.7, 1.2, "shrub"], [33, -2, 0, 1.6, 1.1, "shrub"], [-7, -9, 0, 1.4, 0.9, "shrub"],
];
// Low beds let into a floor: [x, z, floor, reach along x, reach along z].
export const BEDS = [
  [-28, -2, 0, 2.6, 4], [11.5, -28.5, 0, 4.4, 2], [-14, 29.5, 0, 3.6, 2],
  [-26, -7, 1, 2.2, 3.4], [30, 3, 1, 1.8, 3.4], [-16.5, 30.5, 1, 2.4, 2.4],
  [-31, 0.5, 2, 2.2, 3.2], [-6, 33.5, 2, 3.4, 1.6], [12, -31, 2, 2.8, 1.7],
];
// Rails along the rim: [floor, from angle, to angle], as in the plan.
const RAILS = [[0, 2.62, 3.3], [1, 1.66, 2.0], [1, 2.66, 3.3], [2, 1.12, 1.62], [2, 2.72, 3.24], [1, 5.95, 6.2], [2, 5.95, 6.2], [2, 4.2, 4.6]];
// Fins: [x, z, floor, the way their foot points, height].
const FINS = [
  [-9.5, -34.8, 2, 1.8, 6], [16.5, -30.5, 2, 1.0, 5.6], [-36.3, 3.5, 2, 3.0, 6], [-16, 33.2, 2, 4.2, 5.6],
  [-7.5, -35.4, 1, 1.8, 6], [18, -29.8, 1, 1.0, 6], [-36.6, 4.6, 1, 3.1, 6], [-14.6, 34, 1, 4.2, 5.4], [37, -5, 1, 0.2, 5.6],
  [-8.4, -35.2, 0, 1.8, 5.6], [17, -30.2, 0, 1, 5.6], [-36.4, 2.6, 0, 3, 5.6],
];
// Tall pillars that once carried something: [x, z, height, whether it broke off].
const LONE_PILLARS = [[-3.5, -33.5, 21, true], [12.6, -24.6, 15.5, true], [35.8, -10.6, 18.5, true]];

// A white tusk with a light at its tip, on a floor.
function addFin(heap, [x, z, floor, lean, tall], detail) {
  const tip = addTusk(heap, { x, y: FLOORS[floor], z, way: lean, tall: tall * 0.8, detail });
  addTurned(heap, [[0.02, -0.08], [0.055, 0.04], [0.05, 0.3], [0.01, 0.4]], { x: tip[0], y: tip[1], z: tip[2], kind: KIND.red, tone: 1, moss: 0, open: 1, around: 5 });
}

// A tub with an edge.
function addTub(heap, [x, z, floor, reach, tall], detail) {
  addTurned(heap, [[reach * 0.99, 0], [reach * 0.98, 0.14, true], [reach * 0.94, 0.16], [reach * 0.98, tall - 0.2], [reach * 1.02, tall - 0.17], [reach * 1.02, tall, true], [reach * 0.88, tall], [reach * 0.86, tall - 0.14]], {
    x, y: FLOORS[floor], z, kind: KIND.cream, tone: 0.82, moss: 0, open: 1, around: Math.round(10 + 16 * detail),
  });
  // Dark earth with moss on it.
  addTurned(heap, [[reach * 0.86, tall - 0.16], [reach * 0.4, tall - 0.06], [0.02, tall - 0.02]], { x, y: FLOORS[floor], z, kind: KIND.rock, tone: 0.42, moss: 0.9, open: 0.8, around: 10 });
}

// The long table on curved iron legs, with goblets, bowls and a tall vase.
function addTable(heap, x, z, floor, turn, detail) {
  const bends = Math.round(5 + 8 * detail);
  const around = Math.round(5 + 7 * detail);
  const low = FLOORS[floor];
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  // A place on the table, along it and across it.
  function at(along, across) {
    return [x + along * cosine + across * sine, z - along * sine + across * cosine];
  }
  addBox(heap, { x, y: low + 1.02, z, wide: 5.6, tall: 0.1, deep: 1.5, turn, kind: KIND.dark, tone: 2.2, open: 1 });
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const corners = [];
      for (let step = 0; step <= bends; step += 1) {
        const angle = -0.5 + (step / bends) * 4.4;
        const [legX, legZ] = at(side * (2.1 + Math.cos(angle) * 0.32), front * 0.5);
        corners.push([legX, low + 0.52 + Math.sin(angle) * 0.48, legZ, 0.05]);
      }
      addTube(heap, corners, { kind: KIND.dark, tone: 1.1, moss: 0, open: 1, around: 4 });
    }
  }
  const [barX, barZ] = at(-2.1, 0);
  const [endX, endZ] = at(2.1, 0);
  addTube(heap, [[barX, low + 0.42, barZ, 0.04], [endX, low + 0.42, endZ, 0.04]], { kind: KIND.dark, tone: 1.1, moss: 0, open: 1, around: 5 });
  [[-1.9, 0.3], [-1.2, -0.35], [-0.5, 0.35], [0.7, -0.3], [1.5, 0.3], [2.2, -0.2]].forEach(([along, across]) => {
    const [cupX, cupZ] = at(along, across);
    addTurned(heap, [[0.12, 0], [0.03, 0.05], [0.03, 0.16], [0.12, 0.24], [0.14, 0.4], [0.12, 0.4], [0.02, 0.28]], { x: cupX, y: low + 1.12, z: cupZ, kind: KIND.dark, tone: 1.3, moss: 0, open: 1, around });
  });
  const [bowlX, bowlZ] = at(-0.1, -0.2);
  addTurned(heap, [[0.1, 0], [0.12, 0.05], [0.42, 0.2], [0.4, 0.21], [0.05, 0.08]], { x: bowlX, y: low + 1.12, z: bowlZ, kind: KIND.dark, tone: 1.4, moss: 0, open: 1, around: 14 });
  const [vaseX, vaseZ] = at(1.1, 0.1);
  addTurned(heap, [[0.18, 0], [0.12, 0.08], [0.1, 0.5], [0.16, 0.95], [0.24, 1.2], [0.2, 1.2], [0.06, 0.9]], { x: vaseX, y: low + 1.12, z: vaseZ, kind: KIND.dark, tone: 1.2, moss: 0, open: 1, around: 14 });
}

// A globe in rings on a rock.
function addGlobe(heap, x, z, floor, detail) {
  const bends = Math.round(14 + 18 * detail);
  const low = FLOORS[floor];
  addTurned(heap, [[1, 0], [1.05, 0.5], [0.8, 1.05], [0.3, 1.2], [0.02, 1.2]], { x, y: low, z, kind: KIND.rock, tone: 1, moss: 0.1, open: 1, around: 9, waves: [3, 0.12] });
  addTurned(heap, [[0.34, 1.15], [0.1, 1.3], [0.08, 1.7]], { x, y: low, z, kind: KIND.dark, tone: 1.6, moss: 0, open: 1, around: 10 });
  addBall(heap, [x, low + 2.35, z], 0.62, KIND.dark, 2.2, 1, Math.round(9 + 14 * detail));
  [[0.8, 0.35], [0.88, -0.9]].forEach(([radius, tilt]) => {
    const corners = [];
    for (let step = 0; step <= bends; step += 1) {
      const angle = (step / bends) * Math.PI * 2;
      const across = Math.cos(angle) * radius;
      corners.push([x + across * Math.cos(tilt), low + 2.35 + across * Math.sin(tilt), z + Math.sin(angle) * radius, 0.035]);
    }
    addTube(heap, corners, { kind: KIND.dark, tone: 1.8, moss: 0, open: 1, around: 3 });
  });
}

// Dark pieces of the broken canopy that hang still in the air beside it.
function addShards(heap) {
  const random = createRandom(4471);
  const { x, z } = PERGOLAS.east;
  for (let index = 0; index < 13; index += 1) {
    const angle = random() * 6.28;
    const reach = 3 + random() * 8.5;
    const tall = 0.8 + random() * 3.4;
    const middle = [x + Math.cos(angle) * reach + 1.5, FLOORS[2] + 8 + random() * 13, z - Math.sin(angle) * reach - 2];
    const lean = [(random() - 0.5) * 1.1, 1, (random() - 0.5) * 1.1];
    addTube(heap, [
      [middle[0] - lean[0] * tall * 0.5, middle[1] - tall * 0.5, middle[2] - lean[2] * tall * 0.5, 0.05], [middle[0] - lean[0] * tall * 0.2, middle[1] - tall * 0.2, middle[2] - lean[2] * tall * 0.2, 0.3 + random() * 0.3],
      [middle[0] + lean[0] * tall * 0.22, middle[1] + tall * 0.22, middle[2] + lean[2] * tall * 0.22, 0.36 + random() * 0.3], [middle[0] + lean[0] * tall * 0.5, middle[1] + tall * 0.5, middle[2] + lean[2] * tall * 0.5, 0.04],
    ], { kind: KIND.teal, tone: 0.5, moss: 0, open: 1, around: 4, squash: 0.36 });
  }
}

// A low bed with a dark kerb, let into the floor.
function addBed(heap, [x, z, floor, reachX, reachZ], detail) {
  const place = { x, y: FLOORS[floor], z, moss: 0, open: 1, around: Math.round(12 + 20 * detail), squash: reachZ / reachX };
  addTurned(heap, [[reachX + 0.22, 0], [reachX + 0.2, 0.12], [reachX + 0.02, 0.14], [reachX, 0.05]], Object.assign({ kind: KIND.dark, tone: 0.8 }, place));
  addTurned(heap, [[reachX, 0.05], [reachX * 0.6, 0.16], [0.02, 0.2]], Object.assign({ kind: KIND.rock, tone: 0.4 }, place, { moss: 0.6, open: 0.8 }));
}

// Thin pale rails with crossed curves between their posts.
function addRails(heap, detail) {
  for (const [floor, from, to] of RAILS) {
    const y = FLOORS[floor] + 0.08;
    const parts = Math.max(2, Math.round(((to - from) * 37) / 2.8));
    // A place on the rail: how far along it, and how high.
    const at = function placeOnRail(share, up, thick) {
      const angle = from + (to - from) * share;
      const reach = rimAt(angle) - 0.32;
      return [Math.cos(angle) * reach, y + up, -Math.sin(angle) * reach, thick];
    };
    let around = 4;
    if (detail < 0.5) {
      around = 3;
    }
    const look = { kind: KIND.cream, tone: 1.2, moss: 0, open: 1, around };
    for (const [up, thick] of [[1.02, 0.045], [0.14, 0.03]]) {
      const line = [];
      for (let part = 0; part <= parts * 2; part += 1) {
        line.push(at(part / (parts * 2), up, thick));
      }
      addTube(heap, line, look);
    }
    for (let part = 0; part <= parts; part += 1) {
      addTube(heap, [at(part / parts, 0, 0.05), at(part / parts, 1.02, 0.04)], look);
      if (part === parts || detail < 0.5) {
        continue;
      }
      for (const side of [0, 1]) {
        const curve = [];
        for (let step = 0; step <= 6; step += 1) {
          const share = step / 6;
          curve.push(at((part + share) / parts, 0.14 + 0.88 * Math.pow(Math.abs(side - share), 1.8), 0.018));
        }
        addTube(heap, curve, Object.assign({}, look, { around: 3 }));
      }
    }
  }
}

// Builds all of it into a heap.
export function addThings(heap, detail) {
  for (const tub of TUBS) {
    addTub(heap, tub, detail);
  }
  for (const bed of BEDS) {
    addBed(heap, bed, detail);
  }
  addRails(heap, detail);
  for (const fin of FINS) {
    addFin(heap, fin, detail);
  }
  for (const [x, z, tall] of LONE_PILLARS) {
    addPillar(heap, { x, y: FLOORS[2], z, turn: tall, tall, half: 0.55, tone: 1, open: 1, top: 1.5 }, detail);
  }
  addTable(heap, 9, -20, 0, 0.5, detail);
  addTable(heap, -14, -4, 1, 1.9, detail);
  addGlobe(heap, 14.5, -25.5, 0, detail);
  addGlobe(heap, -8, 32, 2, detail);
  addShards(heap);
  // A ball of darkness hangs still beside the broken canopy.
  addBall(heap, [34, FLOORS[2] + 21, -33], 4.6, KIND.ball, 1, 1, Math.round(16 + 20 * detail));
}
