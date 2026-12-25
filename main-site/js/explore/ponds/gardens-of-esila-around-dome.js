// Explore: the great things over the pond in the Gardens of Esila (see
// gardens-of-esila-around.js): the white saucer on its roots with the carved
// deck that leads up from it, and the dome of leafy ribs at the deck's end, with
// what stands inside it.

import { DECK, DOME, SAUCER, STAIR, smoothPath } from "./gardens-of-esila-around-plan.js";
import { LEAVES } from "./gardens-of-esila-around-look.js";
import { coatLine, addClump, CROWNS, hangVines, standPlant } from "./gardens-of-esila-around-plants.js";
import { KIND, addDrawn, addTube, addTurned, joinRows } from "./gardens-of-esila-around-shapes.js";

// How a white blade of stone is cut across: thin edges, a thick middle.
const DECK_PROFILE = [[-1.05, -0.12], [-1.7, 0.02], [-1.78, 0.2, true], [-1.5, 0.24, true], [-1.42, 0.05], [0, 0.0], [1.42, 0.05, true], [1.5, 0.24, true], [1.78, 0.2, true], [1.7, 0.02], [1.05, -0.12]];

/* ------------------------------------------------------------------ */
/* The saucer and the deck                                              */
/* ------------------------------------------------------------------ */

// Adds the saucer. `fine` scales how round things are.
export function addSaucer(heap, fine) {
  const { x, z, radius, top } = SAUCER;
  const around = Math.round(44 * fine);
  const base = { x, y: top, z, around, moss: 0, open: 1 };
  addTurned(heap, [[0.3, -2.2], [1.4, -2.13], [2.8, -1.84], [4.2, -1.3], [5.3, -0.7], [radius + 0.02, -0.2], [radius + 0.18, 0.04], [radius + 0.12, 0.2, true], [radius - 0.28, 0.22, true], [radius - 0.42, 0.02]], { ...base, kind: KIND.marble, tone: 1.02, moss: 0.1 });
  // A thin dark groove and a second lip under it, as if two bowls lay together.
  addTurned(heap, [[4.86, -1.1], [5.12, -1.16], [5.2, -1.0, true], [4.98, -0.86]], { ...base, kind: KIND.marble, tone: 0.86 });
}

// Adds the soil on the saucer that the tree stands in. It holds an orb up.
export function addSaucerSoil(heap, fine) {
  addTurned(heap, [[SAUCER.radius - 0.4, -0.02], [4.4, 0.16], [2.6, 0.42], [1.2, 0.72], [0, 0.86]], { x: SAUCER.x, y: SAUCER.top, z: SAUCER.z, around: Math.round(30 * fine), kind: KIND.leafy, tone: 1, moss: 1, open: 1 });
}

// Adds the roots that carry the saucer, the ones along the deck, and what hangs.
export function addRoots(heap, around, steps) {
  const { x, z, top } = SAUCER;
  // Thick ones, from the rocks up under the bowl and round its rim.
  const paths = [
    [[-14.2, 2.6, -29.4, 0.85], [-14.4, 4.4, -28.6, 0.6], [-13.4, 6, -27.6, 0.55], [-13.7, 7.6, -27.4, 0.5], [-15.3, 8.6, -28, 0.42], [-14.6, 9.3, -28.6, 0.36], [-12.4, 9.6, -27.6, 0.34], [x - 0.6, top + 1.2, z - 0.3, 0.4]],
    [[-5.8, 2.2, -31, 0.7], [-5.2, 3.8, -30, 0.5], [-6.4, 5.2, -29, 0.46], [-6, 6.8, -28.6, 0.42], [-4.4, 8.1, -29, 0.36], [-3.9, 9.05, -28.4, 0.3], [-5.6, 9.4, -27.6, 0.3], [x + 0.8, top + 1.1, z - 0.2, 0.36]],
    [[-9.6, 1.5, -20.8, 0.66], [-10, 3.4, -21.8, 0.48], [-9.2, 5, -22.6, 0.44], [-9.8, 6.6, -22.4, 0.4], [-10.4, 8.2, -20.6, 0.34], [-10.2, 9.1, -19.9, 0.3], [-9.8, 9.35, -21.6, 0.3], [x, top + 1.1, z + 0.6, 0.36]],
    [[-12.6, 1.8, -27.6, 0.4], [-12, 3.6, -26.8, 0.3], [-10.8, 5, -26.6, 0.26], [-10.4, 6.6, -26.2, 0.3]],
    [[-7, 1.4, -30, 0.36], [-7.6, 3, -28.6, 0.26], [-8.4, 4.8, -27.6, 0.24], [-9, 6.5, -26.6, 0.3]],
    [[-15.6, 1, -30.4, 0.34], [-16.6, 3.2, -28.8, 0.24], [-16, 5.8, -27, 0.22], [-15.7, 8.3, -26.2, 0.22], [-14.8, 9.2, -25.4, 0.18]],
  ];
  paths.forEach((path, index) => {
    addTube(heap, smoothPath(path, steps), { kind: KIND.bark, tone: 1.3, moss: 0.5, open: 0.9, around, knots: 0.4, seed: 21 + index * 5 });
  });
  // Along the deck like railings, in and out of its rim.
  const deck = smoothPath(DECK, 4);
  for (const side of [-1, 1]) {
    for (let strand = 0; strand < 2; strand += 1) {
      const path = [];
      const until = deck.length - 2 - strand * 4;
      for (let index = 0; index < until; index += 1) {
        const before = deck[Math.max(0, index - 1)];
        const after = deck[index + 1];
        const long = Math.hypot(after[0] - before[0], after[2] - before[2]);
        const aside = side * (1.72 + 0.28 * Math.sin(index * 1.35 + strand * 2.2 + side));
        path.push([deck[index][0] - ((after[2] - before[2]) / long) * aside, deck[index][1] + 0.24 + 0.36 * Math.sin(index * 0.95 + strand * 2.6), deck[index][2] + ((after[0] - before[0]) / long) * aside, (0.26 - 0.13 * (index / until)) * (1 - strand * 0.3)]);
      }
      addTube(heap, path, { kind: KIND.bark, tone: 1.3, moss: 0.45, open: 1, around: Math.max(4, around - 2), knots: 0.35, seed: 61 + strand * 7 + side });
    }
  }
}

// Adds the deck and the stair down to the reflecting pool.
export function addDecks(heap, steps) {
  const line = smoothPath(DECK, steps);
  addDrawn(heap, line, DECK_PROFILE, { kind: KIND.marble, tone: 1.04, moss: 0.12, open: 1 });
  // The moss that lies along its middle.
  addDrawn(heap, line.map((corner) => { return [corner[0], corner[1] + 0.035, corner[2]]; }), [[-0.62, 0.0], [-0.4, 0.05], [0, 0.07], [0.4, 0.05], [0.62, 0]], { kind: KIND.leafy, tone: 1, moss: 1, open: 1 });
  addDrawn(heap, smoothPath(STAIR, steps), DECK_PROFILE.map((corner) => { return [corner[0] * 0.8, corner[1]].concat(corner.slice(2)); }), { kind: KIND.marble, tone: 1.02, moss: 0.2, open: 1 });
}

// Adds the carved keels under both: deep in the middle, thin at their ends.
export function addKeels(heap, steps) {
  for (const [path, deep] of [[DECK, 1.5], [STAIR, 1.7]]) {
    const line = smoothPath(path, steps);
    addDrawn(heap, line, [[1.06, -0.11], [0.95, -0.55], [0.5, -0.92], [0, -1.06], [-0.5, -0.92], [-0.95, -0.55], [-1.06, -0.11]], { kind: KIND.scales, tone: 0.98, moss: 0.08, open: 0.9 });
    // A thinner blade below, that swells and dies away.
    addDrawn(heap, line, [[0.16, -0.95], [0.1, -1.06 - deep * 0.55], [0, -1.06 - deep * 0.7], [-0.1, -1.06 - deep * 0.55], [-0.16, -0.95]], { kind: KIND.marble, tone: 0.95, moss: 0, open: 0.9, sizeAt: (share) => { return 0.55 + 0.45 * Math.sin(share * 3.1416 * 3); } });
  }
}

/* ------------------------------------------------------------------ */
/* The dome                                                             */
/* ------------------------------------------------------------------ */

const RIBS = 22;
// How wide the hole in its top is.
const EYE = 2.6;
// The dome is most of a ball: how high its middle is over the floor, and how far
// below that the ribs begin, as an angle.
const BALL = { height: DOME.top - DOME.floor - DOME.radius, lowest: -0.62, highest: 1.42 };
// How often a rib touches its neighbours on the way up.
const TOUCHES = 4.5;

// Where a rib is: `index` which, `share` how far up, 0 to 1. Each leans to its
// neighbour on one side and then to the one on the other, so that rows of tall
// ovals stay open between them.
function ribAt(index, share) {
  const gap = (Math.PI * 2) / RIBS;
  let way = 1;
  if (index % 2 === 1) {
    way = -1;
  }
  const swing = Math.sin(share * TOUCHES * Math.PI + 0.5);
  const angle = DOME.door + gap * (index + 0.5) + way * gap * 0.44 * Math.sign(swing) * Math.pow(Math.abs(swing), 0.62);
  const arc = BALL.lowest + (BALL.highest - BALL.lowest) * share;
  const reach = EYE * 0.1 + DOME.radius * Math.cos(arc);
  return [DOME.x + Math.cos(angle) * reach, DOME.floor + BALL.height + DOME.radius * Math.sin(arc), DOME.z - Math.sin(angle) * reach];
}

// Where the ribs stand that would close the door: these two start higher up.
function startOf(index) {
  if (index === 0 || index === RIBS - 1) {
    return 0.3;
  }
  return 0;
}

// Adds the ribs and what lies round their feet and heads.
export function addDome(heap, around, steps) {
  for (let index = 0; index < RIBS; index += 1) {
    const path = [];
    for (let step = 0; step <= steps; step += 1) {
      const share = startOf(index) + (1 - startOf(index)) * (step / steps);
      const place = ribAt(index, share);
      path.push([place[0], place[1], place[2], 0.72 - 0.22 * share + 0.14 * Math.sin(share * 19 + index * 2.1)]);
    }
    addTube(heap, path, { kind: KIND.leafy, tone: 1.3, moss: 1, open: 0.95, around, knots: 0.75, seed: 201 + index * 3 });
  }
  // The rim of the hole in the top, and a white band low down.
  const rim = [];
  for (let side = 0; side <= 20; side += 1) {
    const angle = (side / 20) * Math.PI * 2;
    rim.push([DOME.x + Math.cos(angle) * EYE, DOME.top - 0.5 + 0.2 * Math.sin(angle * 5), DOME.z - Math.sin(angle) * EYE, 0.5]);
  }
  addTube(heap, rim, { kind: KIND.leafy, tone: 1, moss: 1, open: 1, around: Math.max(5, around - 1), knots: 0.5, seed: 251 });
}

// Puts leaves on the ribs and hangs vines from them.
export function dressDome(leaves, random, clumps, vines) {
  const middle = [DOME.x, DOME.floor + BALL.height, DOME.z];
  for (let index = 0; index < RIBS; index += 1) {
    const line = [];
    for (let step = 0; step <= 20; step += 1) {
      line.push(ribAt(index, startOf(index) + (1 - startOf(index)) * (step / 20)));
    }
    coatLine(leaves, random, line, middle, 1.05, 3, { leaf: LEAVES.ivy, tint: [1.0, 1.6, 1.2] }, 1);
  }
  // Every rib is covered from its foot to its head, thickest where two meet.
  for (let count = 0; count < clumps; count += 1) {
    const low = startOf(count % RIBS) + 0.03;
    const place = ribAt(count % RIBS, low + (0.98 - low) * ((count / clumps + random() * 0.03) % 1));
    const size = 1.15 + 0.75 * random();
    let crown = { leaf: LEAVES.ivy, tint: [1.05, 1.5, 1.05] };
    if (random() < 0.05) {
      crown = CROWNS.gold;
    }
    if (random() < 0.1) {
      crown = { leaf: LEAVES.spray, tint: [0.90, 1.2, 0.9] };
    }
    addClump(leaves, random, place, size, size * 0.8, 3, crown, 0.98);
  }
  for (let count = 0; count < vines; count += 1) {
    // Two out of three on the side that looks over the garden.
    let index = Math.floor(random() * RIBS);
    if (count % 3 > 0) {
      index = (1 + Math.floor(random() * RIBS * 0.5)) % RIBS;
    }
    // Most hang where two ribs meet, side by side round the dome, and come down
    // over the openings below.
    const share = Math.min(0.96, (Math.floor(2 + 3 * random()) + 0.9 + 0.35 * (random() - 0.5)) / TOUCHES * 0.9);
    const place = ribAt(index, share);
    const turn = Math.atan2(-(place[2] - DOME.z), place[0] - DOME.x) + 1.5708 + (random() - 0.5) * 0.7;
    const most = place[1] - DOME.floor - 5;
    const long = Math.min(most, 4 + random() * 12);
    let kind = LEAVES.swag;
    if (random() < 0.3) {
      kind = LEAVES.vine;
    }
    hangVines(leaves, random, [place[0], place[1] + 0.3, place[2]], turn, 1.7 + 0.16 * long + random() * 1.4, long, kind, 0.92, [1.0, 1.35, 0.92]);
  }
}

// Adds the tall door where the deck ends: a pointed white frame with a ring over
// it and teal lamps in it.
export function addDoor(heap, fine) {
  const reach = 14.6;
  const middle = [DOME.x + Math.cos(DOME.door) * reach, DOME.floor, DOME.z - Math.sin(DOME.door) * reach];
  // Across the door, and out of it.
  const acrossX = Math.sin(DOME.door);
  const acrossZ = Math.cos(DOME.door);
  for (const side of [-1, 1]) {
    // Each post is a curved horn that leans to the middle at its head.
    const post = [];
    const inner = [];
    for (let step = 0; step <= 12; step += 1) {
      const share = step / 12;
      const out = side * (2.5 - 2.3 * Math.pow(share, 2.4) + 0.5 * Math.sin(share * 3.1416));
      post.push([middle[0] + acrossX * out, middle[1] - 0.6 + 11.2 * share, middle[2] + acrossZ * out, 0.62 * (1 - 0.62 * share)]);
      if (step < 11) {
        inner.push([middle[0] + acrossX * (out - side * 0.6 * (1 - 0.5 * share)), middle[1] - 0.2 + 11 * share, middle[2] + acrossZ * (out - side * 0.6 * (1 - 0.5 * share)), 0.075]);
      }
    }
    addTube(heap, post, { kind: KIND.marble, tone: 1.05, moss: 0.12, open: 1, around: Math.round(9 * fine), squash: 1.5 });
    addTube(heap, inner, { kind: KIND.glow, tone: 1.25, moss: 0, open: 1, around: 4 });
  }
  const ring = [];
  for (let step = 0; step <= 24; step += 1) {
    const angle = (step / 24) * Math.PI * 2;
    ring.push([middle[0] + acrossX * Math.cos(angle) * 1.5, middle[1] + 12.2 + Math.sin(angle) * 1.5, middle[2] + acrossZ * Math.cos(angle) * 1.5, 0.24]);
  }
  addTube(heap, ring, { kind: KIND.marble, tone: 1.08, moss: 0, open: 1, around: Math.round(7 * fine) });
}

// Adds the floor with its rings. It holds an orb up.
export function addDomeFloor(heap, around) {
  addTurned(heap, [[20.2, -0.5], [17.4, 0.02], [12, 0.04], [6, 0.05], [0, 0.05]], { x: DOME.x, y: DOME.floor, z: DOME.z, around, kind: KIND.dark, tone: 1, moss: 0, open: 0.85 });
}

// Adds a tall blade of star glass in a white claw: `tall` metres, leaning by
// `lean` along `turn`.
export function addBlade(heap, place, tall, turn, lean, fine) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const wide = tall * 0.105;
  const thick = tall * 0.045;
  // Six corners round, like a cut stone, narrow at the foot and pointed on top.
  let former = null;
  const levels = [[0.05, 0.42], [0.2, 0.8], [0.5, 1], [0.78, 0.86], [0.93, 0.44], [1, 0.02]];
  for (const [share, size] of levels) {
    const row = [];
    for (let side = 0; side <= 6; side += 1) {
      const angle = (side / 6) * Math.PI * 2;
      const across = Math.cos(angle) * wide * size;
      const deep = Math.sin(angle) * thick * size;
      const off = lean * share * share * tall;
      row.push(heap.corner(place[0] + cosine * (across + off) + sine * deep, place[1] + tall * share, place[2] - sine * (across + off) + cosine * deep, [KIND.glass, 1, 0, 1], across, tall * share));
    }
    if (former !== null) {
      for (let index = 1; index < row.length; index += 1) {
        heap.face(former[index], former[index - 1], row[index - 1]);
        heap.face(former[index], row[index - 1], row[index]);
      }
    }
    former = row;
  }
  // The claw: curved white fingers round its foot.
  for (let finger = 0; finger < 4; finger += 1) {
    const way = turn + (finger / 4) * 6.283 + 0.4;
    const path = [];
    for (let step = 0; step <= 7; step += 1) {
      const share = step / 7;
      const out = tall * (0.17 * Math.pow(1 - share, 1.7) + 0.075 + 0.035 * Math.sin(share * 3.1416));
      path.push([place[0] + Math.cos(way) * out, place[1] - 0.2 + tall * 0.34 * share * (1 - 0.16 * (finger % 2)), place[2] - Math.sin(way) * out, tall * 0.024 * (1.25 - share)]);
    }
    addTube(heap, path, { kind: KIND.marble, tone: 1.06, moss: 0.05, open: 1, around: Math.round(6 * fine), squash: 0.7 });
  }
  addTurned(heap, [[tall * 0.2, -0.3], [tall * 0.2, 0.12, true], [tall * 0.16, 0.2], [0, 0.24]], { x: place[0], y: place[1], z: place[2], around: Math.round(18 * fine), kind: KIND.marble, tone: 1, moss: 0.15, open: 1 });
}

// Adds what stands on the dome's floor: a great banded drum with a blade of star
// glass on it, the tall pale shrine with its archway, and the round planters. It
// holds an orb up.
export function addDomeThings(heap, fine) {
  const { x, z, floor } = DOME;
  const round = Math.round(28 * fine);
  const drum = { x: x - 3.6, y: floor, z: z - 3, around: round, moss: 0, open: 1 };
  addTurned(heap, [[4.3, 0], [4.3, 0.5, true], [3.9, 0.6, true], [3.8, 2.6, true], [3.95, 2.7, true], [3.95, 3.1, true], [3.7, 3.2, true], [3.6, 4.6, true], [3.3, 5.0], [2.4, 5.2], [0, 5.25]], { ...drum, kind: KIND.marble, tone: 0.66 });
  addBlade(heap, [x - 3.6, floor + 5.1, z - 3], 11, 0.5, 0.05, fine);
  // The shrine: two thick bent legs with a gate between them, broad shoulders,
  // and a tower that narrows to a slanting tip.
  const shrineX = x + 5.4;
  const shrineZ = z - 1.6;
  const arch = [];
  for (let step = 0; step <= 14; step += 1) {
    const angle = Math.PI * (step / 14);
    const high = Math.sin(angle);
    arch.push([shrineX - Math.cos(angle) * 2.5, floor - 0.3 + 6.6 * Math.pow(high, 0.62), shrineZ, 1.6 - 0.2 * high]);
  }
  addTube(heap, arch, { kind: KIND.marble, tone: 0.98, moss: 0.03, open: 0.95, around: Math.round(12 * fine), squash: 1.15 });
  const tower = { x: shrineX, y: floor, z: shrineZ, around: round, moss: 0.03, open: 1, squash: 0.62 };
  addTurned(heap, [[2.2, 5.2], [3.0, 6.0], [3.3, 7.2], [3.2, 8.0, true], [2.9, 8.2], [2.3, 9.2], [1.75, 10.6], [1.4, 13], [1.2, 15.6], [1.15, 17.4, true], [0.3, 18.0], [0, 18.05]], { ...tower, kind: KIND.marble, tone: 1.04 });
  // A dark band under the shoulders, and tall dark hollows with pale rims.
  addTurned(heap, [[3.24, 7.2], [3.4, 7.3, true], [3.4, 7.6, true], [3.24, 7.7]], { ...tower, kind: KIND.dark, tone: 1.3 });
  for (const side of [-1, 1]) {
    const hollow = [];
    for (let step = 0; step <= 8; step += 1) {
      const share = step / 8;
      const radius = 2.55 - 1.25 * Math.pow(share, 0.6);
      hollow.push([shrineX, floor + 8.7 + 6 * share, shrineZ + side * (radius * 0.62 - 0.12), 0.05 + 0.75 * Math.sin(share * 3.0) * (1 - 0.35 * share)]);
    }
    addTube(heap, hollow, { kind: KIND.dark, tone: 0.8, moss: 0, open: 0.6, around: Math.round(9 * fine), squash: 0.3 });
    // Ribs that run down both legs.
    for (let rib = 0; rib < 3; rib += 1) {
      const line = arch.filter((corner, index) => { return index % 2 === 0; }).map((corner) => {
        return [corner[0] + (rib - 1) * 0.55, corner[1] + 0.02, shrineZ + side * corner[3] * 1.15 * (0.97 - 0.1 * Math.abs(rib - 1)), 0.07];
      });
      addTube(heap, line, { kind: KIND.dark, tone: 1.6, moss: 0, open: 1, around: 4 });
    }
  }
  // A lamp of teal light in the gate.
  addTurned(heap, [[0.02, 1.2], [0.3, 1.6], [0.02, 2.2]], { x: shrineX, y: floor, z: shrineZ, around: 6, kind: KIND.glow, tone: 1, moss: 0, open: 1 });
  for (const planter of domePlanters()) {
    addTurned(heap, [[2.1, 0], [2.25, 0.5], [2.35, 0.85, true], [2, 0.9, true], [1.95, 0.7]], { x: planter[0], y: floor, z: planter[1], around: Math.round(20 * fine), kind: KIND.marble, tone: 0.98, moss: 0.25, open: 1 });
    addTurned(heap, [[1.98, 0.66], [1.1, 0.95], [0, 1.1]], { x: planter[0], y: floor, z: planter[1], around: Math.round(12 * fine), kind: KIND.leafy, tone: 1, moss: 1, open: 1 });
  }
}

// Where the planters in the dome stand, [x, z].
export function domePlanters() {
  return [0.9, 2.1, 4.05, 5.35].map((off) => {
    return [DOME.x + Math.cos(DOME.door + off) * 10.6, DOME.z - Math.sin(DOME.door + off) * 10.6];
  });
}

// Adds the great smooth white wall round the dome's foot on the right: low in the
// middle, a rounded shoulder on the left, and on the right a horn that runs up
// along the dome; and the two horns in front of it.
export function addCrescent(heap, steps, fine) {
  const columns = [];
  const levels = Math.max(5, Math.round(9 * fine));
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const angle = DOME.door + 0.34 + share * 1.12;
    const top = 4.4 + 4.2 * Math.pow(Math.max(0, 0.24 - share) / 0.24, 2) + 19 * Math.pow(Math.max(0, share - 0.60) / 0.40, 1.9);
    const thick = 0.85 * (1 - 0.45 * Math.pow(Math.max(0, share - 0.5) * 2, 2)) * Math.min(1, 0.2 + 12 * Math.min(share, 1 - share));
    const column = [];
    // Up the outside, over the rounded edge and down the inside.
    for (let level = 0; level <= levels * 2 + 1; level += 1) {
      let up = Math.min(1, level / levels);
      let side = 1;
      if (level > levels) {
        up = (levels * 2 + 1 - level) / levels;
        side = -1;
      }
      const height = -3 + (top + 3) * Math.pow(up, 0.8);
      const lie = Math.sqrt(Math.max(0, DOME.radius * DOME.radius - Math.pow(Math.max(height, 2.4) - BALL.height, 2)));
      const swell = thick * (0.32 + 0.68 * Math.sqrt(Math.max(0, 1 - Math.pow(up, 6)))) * (1.5 - 0.7 * up);
      const reach = lie + 0.7 + side * swell;
      column.push(heap.corner(DOME.x + Math.cos(angle) * reach, DOME.floor + height, DOME.z - Math.sin(angle) * reach, [KIND.marble, 1.1, 0.05, 1], 0, height));
    }
    columns.push(column);
  }
  for (let step = 1; step < columns.length; step += 1) {
    joinRows(heap, columns[step - 1], columns[step]);
  }
  for (const [x, z, tall, lean] of [[31, -47.4, 9, -1.4], [38, -52.5, 7.4, 1.5]]) {
    addHorn(heap, [x, 0.4, z], tall, lean, fine);
  }
}

// Adds a white horn: a curved, pointed blade of stone.
export function addHorn(heap, place, tall, lean, fine, turn = 0) {
  const path = [];
  for (let step = 0; step <= 10; step += 1) {
    const share = step / 10;
    const out = lean * (Math.sin(share * 2.2) - 0.35 * share);
    path.push([place[0] + Math.cos(turn) * out, place[1] - 0.5 + tall * share, place[2] - Math.sin(turn) * out, tall * 0.075 * Math.pow(1 - share, 0.62) + 0.03]);
  }
  addTube(heap, path, { kind: KIND.marble, tone: 1.08, moss: 0.14, open: 1, around: Math.round(9 * fine), squash: 0.6 });
}

// Plants the saucer, the deck's foot and the dome's planters.
export function dressSaucer(leaves, random, share) {
  const { x, z, top, radius } = SAUCER;
  for (let count = 0; count < 90 * share; count += 1) {
    const way = random() * 6.3;
    const away = 1.6 + random() * (radius - 2.2);
    let kind = LEAVES.fern;
    let tint = [1.1, 1.05, 0.8];
    if (random() < 0.4) {
      kind = LEAVES.grass;
    } else if (random() < 0.4) {
      kind = LEAVES.pink;
      tint = [1.1, 1, 1.05];
    }
    const size = 0.5 + random() * 0.55;
    standPlant(leaves, random, [x + Math.cos(way) * away, top + 0.5 * (1 - away / radius) + 0.05, z - Math.sin(way) * away], kind, size * 1.2, size, tint);
  }
  for (let count = 0; count < 46 * share; count += 1) {
    const way = random() * 6.3;
    hangVines(leaves, random, [x + Math.cos(way) * (radius + 0.12), top + 0.16, z - Math.sin(way) * (radius + 0.12)], way + 1.57, 0.9 + random() * 0.8, 0.6 + random() * random() * 3, LEAVES.vine, 1);
  }
  for (const planter of domePlanters()) {
    for (let count = 0; count < 12 * share + 2; count += 1) {
      const way = random() * 6.3;
      const away = random() * 1.7;
      let kind = LEAVES.palm;
      if (random() < 0.6) {
        kind = LEAVES.fern;
      }
      const size = 0.9 + random() * 1.1;
      standPlant(leaves, random, [planter[0] + Math.cos(way) * away, DOME.floor + 0.9, planter[1] + Math.sin(way) * away], kind, size * 1.2, size, [1.1, 1.1, 0.85]);
    }
  }
}
