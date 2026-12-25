// Explore: the east side of the Cistern (see nessus-around.js): the Hull, a huge
// curved shell of pale stone over a hollow full of machine plates with red light
// deep inside it, and the wall with the round hole and the second blue star,
// with the slabs and the two ringed discs beyond it. After real pictures of the
// place (01, 02, 05 and 13 of them show it best). Their backs are guesses: pale
// slabs that go down into the clouds.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { countFor } from "../../fishing/scene-parts.js";
import {
  DARK_WORKS, HULL, MOSSY, PALE, RED_LAMP, WHITE_LAMP, WORKS, WORN, addBall, anyStone, panelWall, rubble, stack,
} from "./nessus-around-landmarks.js";
import { BEDDED, EARTH, PANELS, lookOf } from "./nessus-around-stone.js";

const FULL_TURN = Math.PI * 2;
const SEED = 877;

/* ------------------------------------------------------------------ */
/* The Hull                                                             */
/* ------------------------------------------------------------------ */

// Where the shell is cracked right through, as shares of the way along it.
const JOINTS = [0.44, 0.745];

// The crest of the shell, `share` of the way along: it falls in a long curve
// and ends bluntly, still high.
function crestAt(share) {
  return 37 - 18.5 * Math.pow(share, 2.1);
}

// The lower lip of the shell: high over the hollow, and down to the ground
// towards the south end.
function lipAt(share) {
  return Math.max(-1.5, 27.5 - 33 * Math.pow(share, 1.55) + 1.4 * Math.sin(share * 9));
}

// A point of the shell: `along` it, and `up` from inside the lip, over the
// crest and down its back.
function shellPoint(along, up) {
  const crest = crestAt(along);
  const lip = lipAt(along);
  const swell = 5 * Math.sin(Math.PI * Math.min(1, along * 1.05));
  const rough = (fractalNoise(along * 9 + 3, up * 6 + 5, SEED, 3) - 0.5) * 0.9;
  let pointX = along * HULL.length;
  // The joints wander, so that no crack is ruled.
  for (const joint of JOINTS) {
    pointX += 9 * (fractalNoise(up * 7 + joint * 90, 4, SEED + 4, 3) - 0.5) * smoothStep(0.09, 0.01, Math.abs(along - joint));
  }
  if (up < 0.1) {
    return [pointX, lip + 1.4 - up * 14, -4.6 + up * 46 + swell + rough];
  }
  if (up < 0.62) {
    const share = (up - 0.1) / 0.52;
    return [pointX, lip + (crest - lip) * (1 - Math.pow(1 - share, 1.25)), swell - 2.6 * Math.pow(share, 2) - 1.5 * smoothStep(0.86, 1, share) + rough];
  }
  if (up < 0.86) {
    const share = (up - 0.62) / 0.24;
    return [pointX, crest - share * 2.6 + rough * 0.5, swell - 4.1 - share * 27];
  }
  const share = (up - 0.86) / 0.14;
  return [pointX, crest - 2.6 - share * (crest + 4), swell - 31.1 - share * 5];
}

export function addHull(mason, quality, heightAt) {
  mason.begin("hull");
  const { random } = mason;
  mason.moveTo(HULL.x, 0, HULL.z, HULL.turn);
  const skin = lookOf({ tint: [1, 1.02, 0.98], moss: 0.16, mossColour: 0.1, shade: 0.25 });
  // Three pieces with cracks between them, the middle one sunk a little.
  const rows = countFor(quality, 28, 20, 9);
  for (const [from, to, drop, out] of [[0, JOINTS[0] - 0.0015, 0, 0], [JOINTS[0] + 0.0015, JOINTS[1] - 0.0015, -0.2, 0.22], [JOINTS[1] + 0.0015, 1, 0, -0.16]]) {
    const columns = Math.max(3, Math.round((to - from) * countFor(quality, 50, 32, 12)));
    // Its upright face, and the flat roof that meets it in a hard edge.
    for (const [low, high, share] of [[0, 0.62, 0.7], [0.62, 1, 0.3]]) {
      mason.sheet({
        columns, rows: Math.max(3, Math.round(rows * share)), inside: [(from + to) / 2 * HULL.length, 8, -12], top: 42, foot: -30,
        uvAt(along, up, point) {
          return [point[0], (low + (high - low) * up) * 78];
        },
      }, skin, function onShell(along, up) {
        const point = shellPoint(from + (to - from) * along, low + (high - low) * up);
        return [point[0], point[1] + drop, point[2] + out];
      });
    }
    // The broken ends of the piece.
    for (const end of [from, to]) {
      mason.sheet({ columns: 16, rows: 3, top: 42, foot: -30 }, WORN, function onEnd(along, up) {
        const point = shellPoint(end, 0.1 + along * 0.76);
        const lip = lipAt(end) + drop + 0.6;
        const rough = (fractalNoise(along * 8, up * 3 + end * 20, SEED + 2, 2) - 0.5) * 0.8 * Math.sin(up * Math.PI);
        return [point[0] + rough, (point[1] + drop) * (1 - up) + Math.min(lip, point[1] + drop) * up, point[2] + out];
      });
    }
  }
  // Somebody may come down on its roof.
  for (let strip = 0; strip < 12; strip += 1) {
    const along = (strip + 0.5) / 12;
    mason.addFloor(HULL.length / 12, 27, crestAt(along) - 1.3, along * HULL.length, 5 * Math.sin(Math.PI * Math.min(1, along * 1.05)) - 17.6, 0, false);
  }
  // Cracks that wander over the shell, dark lines from afar.
  for (let index = 0; index < countFor(quality, 7, 4, 0); index += 1) {
    let along = 0.05 + random() * 0.8;
    let up = 0.12 + random() * 0.3;
    const points = [];
    for (let step = 0; step < 15; step += 1) {
      const point = shellPoint(along, up);
      points.push([point[0], point[1] - 0.05, point[2] - 0.04]);
      along = Math.min(0.97, along + (random() - 0.4) * 0.024);
      up = Math.min(0.6, up + 0.005 + random() * 0.028);
    }
    mason.limb(points, 0.09, 0.03, 4, lookOf({ tint: [0.34, 0.35, 0.3], shade: 0 }));
  }
  // The dark roof of the hollow, and its floor of plates at the back.
  mason.sheet({ columns: 14, rows: 3, top: 90, foot: -90 }, DARK_WORKS, function roof(along, up) {
    return [along * HULL.length * 0.94, lipAt(along * 0.94) + 0.5, 4 * Math.sin(Math.PI * along) - 1 - up * 30];
  });
  // Machine plates that hang from the roof: silver at the lip, then brown and
  // darker further in and lower down.
  const hanging = countFor(quality, 230, 76, 16);
  for (let index = 0; index < hanging; index += 1) {
    const share = random() * 0.84;
    const inward = random() * random() * 21;
    const lip = lipAt(share);
    const ground = 2.4;
    const room = lip - ground;
    if (room < 2) {
      continue;
    }
    const drop = Math.min(room - 0.4, (0.6 + random() * 3 + inward * 0.46) * (1.25 - share * 0.6));
    const fade = Math.max(0.12, 1.75 - inward * 0.24);
    const light = fade * (0.7 + random() * 0.6);
    let look = lookOf({ picture: PANELS, tint: [0.98 * light, 0.97 * light, 0.9 * light], shade: 0.2 });
    if (inward > 6 && random() < 0.5) {
      look = lookOf({ picture: PANELS, tint: [0.72 * light, 0.42 * light, 0.27 * light], shade: 0.2 });
    }
    mason.block({ x: share * HULL.length, y: lip + 1.2 - drop, z: -1.2 - inward + 5 * Math.sin(Math.PI * share) * 0.8, wide: 0.9 + random() * 4.6, tall: drop, deep: 1 + random() * 2.6, looseness: 0.006, isBare: true }, look);
  }
  // The back wall with the red glow low in its middle.
  panelWall(mason, {
    left: 1, right: 60, low: -0.4, high: 27, depth: -25, thick: 3.2, size: countFor(quality, 3, 5.6, 12),
    isOut(pointX, pointY) {
      return pointY > lipAt(pointX / HULL.length) + 2;
    },
  }, lookOf({ picture: PANELS, tint: [0.2, 0.15, 0.12], shade: 0.1 }));
  // The red light: one low band of it over a wall of plates, bright in the middle
  // and gone at its rims, with dark plates standing before it (picture 01).
  mason.sheet({
    columns: countFor(quality, 26, 16, 8), rows: countFor(quality, 8, 5, 3), top: 60, foot: -60,
    lookAt(along, up, point, look) {
      const drift = 0.7 + 0.6 * fractalNoise(point[0] * 0.12 + 60, point[1] * 0.2 + 60, 77, 2);
      const glow = 1.2 * drift * smoothStep(0, 0.3, along) * smoothStep(1, 0.7, along) * smoothStep(1, 0.45, up);
      return Object.assign({}, look, { mossColour: glow });
    },
  }, lookOf({ picture: PANELS, tint: [0.16, 0.1, 0.08], shade: 0 }), function redWall(along, up) {
    return [9 + along * 42, 0.4 + up * 9.6, -20.6 - 0.8 * Math.sin(along * 7)];
  });
  mason.sheet({ columns: 8, rows: 2, top: 60, foot: -60 }, DARK_WORKS, function behind(along, up) {
    return [along * 62, -2 + up * (lipAt(along * 62 / HULL.length) + 3.6), -25.4];
  });
  // The plates that still stand on the ground, dark before the light, and lamps.
  for (let index = 0; index < countFor(quality, 86, 34, 7); index += 1) {
    const pointX = 3 + random() * 50;
    const pointZ = -19.6 + random() * 14;
    const tall = 0.8 + random() * 3.6 * smoothStep(-4, -20, pointZ) + random() * 1.4;
    const light = 0.2 + random() * 0.34;
    mason.block({ x: pointX, y: 0.6, z: pointZ, wide: 0.8 + random() * 2.6, tall: tall + 1.4, deep: 0.8 + random() * 2, turn: random() * 0.12, looseness: 0.01, isBare: true }, lookOf({
      picture: PANELS, tint: [light, light * 0.9, light * 0.76], shade: 0.2,
    }));
  }
  for (let index = 0; index < countFor(quality, 12, 9, 5); index += 1) {
    mason.block({ x: 15 + random() * 30, y: 3 + random() * random() * 6, z: -19.8 + random() * 0.8, wide: 0.14 + random() * 0.3, tall: 0.1 + random() * 0.2, deep: 0.3, isBare: true }, RED_LAMP);
  }
  // The north side of the hollow: stacked plates and stones hold the shell up.
  mason.moveTo(HULL.x, 0, HULL.z, HULL.turn - Math.PI / 2);
  panelWall(mason, { left: -30, right: -1, low: -1, high: 27, depth: -3, thick: 2.6, size: countFor(quality, 3, 6, 11) }, lookOf({ picture: PANELS, tint: [0.6, 0.6, 0.52], shade: 0.4 }));
  mason.moveTo(HULL.x, 0, HULL.z, HULL.turn);
  for (let index = 0; index < countFor(quality, 36, 20, 4); index += 1) {
    mason.block({ x: -0.6 + random() * 5, y: 0.6 + random() * 6, z: -2 - random() * 25, wide: 1.6 + random() * 3, tall: 0.8 + random() * 2.4, deep: 1.4 + random() * 3, wear: 0.1, knocks: 2, isBare: true }, anyStone(random));
  }
  // Roots and torn strips that hang from the lip.
  const root = lookOf({ picture: BEDDED, tint: [0.16, 0.12, 0.1], shade: 0 });
  for (let index = 0; index < countFor(quality, 48, 24, 0); index += 1) {
    const share = 0.02 + random() * 0.72;
    const long = 1.2 + random() * random() * 6;
    const top = lipAt(share) + 0.4;
    const pointX = share * HULL.length;
    const pointZ = -1 - random() * 5 + 4 * Math.sin(Math.PI * share);
    const swing = (random() - 0.5) * 1.4;
    mason.limb([[pointX, top, pointZ], [pointX + swing * 0.3, top - long * 0.5, pointZ + swing * 0.2], [pointX + swing, top - long, pointZ]], 0.09 + random() * 0.13, 0.01, 4, root);
  }
  // Rubble that has slid out of the hollow, with the great pale shard on it.
  for (let index = 0; index < countFor(quality, 60, 30, 0); index += 1) {
    const pointX = 4 + random() * 56;
    const pointZ = -12 + random() * 21;
    const size = 0.5 + random() * random() * 3.4;
    mason.block({
      x: pointX, y: 1.6 + 2.6 * smoothStep(6, -8, pointZ) - size * 0.2, z: pointZ, wide: size * 1.3, tall: size * 0.7, deep: size, turn: random() * FULL_TURN, tilt: (random() - 0.5) * 0.6, lean: (random() - 0.5) * 0.5, wear: size * 0.06, knocks: 4,
      looseness: 0.06,
    }, anyStone(random));
  }
  // It bulges at the foot and climbs to the south; its upper rim is broken.
  mason.sheet({ columns: countFor(quality, 24, 15, 7), rows: 8, top: 60, foot: 0, inside: [40, -4, -14] }, skin, function shard(along, up) {
    const height = 7.4 * Math.pow(along, 0.8) * smoothStep(1.08, 0.9, along) * (0.8 + 0.4 * fractalNoise(along * 13, 3, SEED + 7, 3));
    const pointX = 18 + along * 35;
    const front = 8.4 - along * 8 + 2.4 * Math.sin(Math.PI * along);
    if (up > 0.7) {
      const back = (up - 0.7) / 0.3;
      return [pointX, 0.8 + height * (1 - back * back * 0.9), front - 1.6 - back * 6];
    }
    const share = up / 0.7;
    return [pointX, 0.8 + height * share, front + 1.5 * Math.sin(Math.PI * (0.25 + share * 0.6)) - share * 1.6];
  });
  // Blocks that lie along its upper end.
  for (const [along, wide, tall, up] of [[34, 5, 2.6, 5.6], [38.6, 3.6, 3.6, 5.4], [42, 4.4, 2.2, 6], [45.6, 3.4, 3.8, 5], [49, 3, 2.6, 4.2], [36, 3, 1.6, 3.4], [40.6, 3.4, 1.8, 3]]) {
    const out = 7.6 - (along - 18) / 35 * 8 + (6 - up) * 0.4;
    mason.block({ x: along, y: up, z: out - 0.6, wide, tall, deep: 3 + random(), turn: (random() - 0.5) * 0.12, wear: 0.16, knocks: 4, looseness: 0.02 }, anyStone(random));
  }
  addBall(mason, quality, 18.6, 4.3, 9.6, 2.3);
  mason.moveTo(0, 0, 0, 0);
  // Boulders and dead stones along the path.
  rubble(mason, { count: countFor(quality, 100, 32, 5), path: [[44, -30], [48, -8], [52, 12], [62, 28], [84, 42]], width: 17, least: 0.25, most: 2.4, heightAt });
  // Big blocks at the shore, as in the front of picture 01 and of F02.
  for (const row of [[37, 21, 9.6, 3.4, 5.6, 0.5], [49, 27, 11, 3.8, 5.8, 0.36], [32, 33, 7, 3, 4.6, -0.2], [43.6, 35, 8.4, 4.4, 5, 0.9], [60, 38, 9, 3.4, 5, 0.1], [29, 12, 5, 2.4, 3.4, 0.7]]) {
    mason.block({ x: row[0], y: heightAt(row[0], row[1]) - 1.2, z: row[1], wide: row[2], tall: row[3] + 1.2, deep: row[4], turn: row[5], tilt: 0.03, wear: 0.3, knocks: 5, looseness: 0.02 }, PALE);
    mason.block({ x: row[0] + 1, y: heightAt(row[0], row[1]) + row[3] - 0.1, z: row[1] - 0.4, wide: row[2] * 0.4, tall: 0.5, deep: row[4] * 0.36, turn: row[5] + 0.04, wear: 0.08, knocks: 2 }, PALE);
  }
}

/* ------------------------------------------------------------------ */
/* The wall with the round hole                                         */
/* ------------------------------------------------------------------ */

// In its own frame x runs to the south along it and z points to the lake.
export const RING_WALL = { x: 105, z: 38, turn: -1.918, middle: 21, hole: 7.4 };

export function addRingWall(mason, quality, heightAt) {
  mason.begin("ring-wall");
  const { random } = mason;
  mason.moveTo(RING_WALL.x, 0, RING_WALL.z, RING_WALL.turn);
  const { middle, hole } = RING_WALL;
  // The wall is one great slab: round at its left shoulder, straight on top and
  // to the right. This is how far it goes from the hole's middle, by the angle.
  function edgeAt(angle) {
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    if (cosine < 0 && sine > 0) {
      return 20.4;
    }
    let reach = 24 / Math.max(0.001, Math.abs(sine));
    if (sine > 0) {
      reach = (20.4 - 3.4 * Math.max(0, cosine) * 0.9) / Math.max(0.001, sine);
    }
    let side = 40;
    if (cosine < 0) {
      side = 20.4;
    }
    return Math.min(reach, side / Math.max(0.001, Math.abs(cosine)));
  }
  // The hole's rim is burst, most of all towards the lower right.
  function burstAt(angle) {
    return hole * (0.99 + 0.2 * fractalNoise(Math.cos(angle) * 3 + 20, Math.sin(angle) * 3 + 20, SEED + 11, 3)) + 2.2 * smoothStep(0.8, 0.2, Math.abs(angle - 5.4));
  }
  // [metres from the middle, metres out, whether it follows the burst rim (1) or
  // the wall's own edge (2)]: low worn rings lie round the hole. The last
  // one closes the back, a guess like all backs.
  const steps = [[0, -6.4, 1], [0, -1, 1], [0.6, 0, 1], [hole + 4.1, 0, 0], [hole + 4.2, 0.22, 0], [hole + 4.8, 0.22, 0], [hole + 4.9, 0, 0], [hole + 9.4, 0, 0], [hole + 9.5, 0.2, 0], [hole + 10.2, 0.2, 0], [hole + 10.3, 0, 0], [-0.7, 0, 2], [0, -0.7, 2], [0, -15, 2], [0, -15, 0]];
  mason.sheet({
    columns: countFor(quality, 88, 56, 20), rows: steps.length - 1, isClosed: false, inside: [0, middle, -9], top: 43, foot: -3,
    uvAt(along, up, point) {
      return [point[0] - point[2] * 0.6, point[1] + point[2] * 0.8];
    },
    lookAt(along, up, point, look) {
      const out = Math.hypot(point[0], point[1] - middle);
      // Dark and dirty towards the hole.
      const near = smoothStep(13, 7, out);
      const dirt = 0.74 + 0.44 * fractalNoise(point[0] * 0.2 + 30, point[1] * 0.2 + 30, SEED + 12, 3);
      return Object.assign({}, look, { tint: [(0.96 - near * 0.56) * dirt, (0.98 - near * 0.42) * dirt, (0.94 - near * 0.3) * dirt] });
    },
  }, lookOf({ moss: 0.22, mossColour: 0.1, shade: 0.35 }), function onRing(along, up) {
    const step = steps[Math.round(up * (steps.length - 1))];
    const angle = along * FULL_TURN;
    let out = step[0];
    if (step[2] === 1) {
      out = burstAt(angle) + step[0];
    } else if (step[2] === 2) {
      out = edgeAt(angle) + step[0] + (fractalNoise(along * 40, 5, SEED + 13, 2) - 0.5) * 0.8;
    } else {
      out = Math.min(edgeAt(angle) - 0.8, out + (fractalNoise(Math.cos(angle) * 4 + 50, Math.sin(angle) * 4 + 50, SEED + 14, 2) - 0.5) * 0.5);
    }
    return [Math.cos(angle) * out, Math.max(-3, middle + Math.sin(angle) * out), step[1]];
  });
  mason.addFloor(58, 14, middle + 19, 11, -8, 0, false);
  // Machine plates in the hole, and the star before them.
  mason.sheet({
    columns: 20, rows: 4, isClosed: true, top: 60, foot: -60,
    lookAt(along, up, point, look) {
      // Lit by the star.
      const light = 0.5 + 3.4 * Math.pow(1 - up, 1.6);
      return Object.assign({}, look, { tint: [0.45 * light, 0.95 * light, 1.1 * light] });
    },
  }, lookOf({ picture: PANELS, shade: 0 }), function floor(along, up) {
    const angle = along * FULL_TURN;
    return [Math.cos(angle) * hole * up * 1.6, middle + Math.sin(angle) * hole * up * 1.6, -6.3];
  });
  for (let index = 0; index < countFor(quality, 80, 26, 5); index += 1) {
    const angle = random() * FULL_TURN;
    const out = Math.sqrt(random()) * hole * 1.24;
    const light = 0.5 + random() * 0.7;
    mason.block({ x: Math.cos(angle) * out, y: middle + Math.sin(angle) * out - 0.6, z: -5.8 + out * 0.12, wide: 0.6 + random() * 1.8, tall: 0.4 + random() * 1.5, deep: 0.8 + random() * 1.4, isBare: true }, lookOf({ picture: PANELS, tint: [light * 0.8, light, light * 1.1], shade: 0 }));
  }
  // Two worn metal rings that lie in it round the star.
  for (const [radius, thick, depth] of [[5.6, 0.5, -3.6], [4, 0.34, -2.6]]) {
    mason.sheet({ columns: countFor(quality, 40, 26, 14), rows: 4, isClosed: true, inside: [0, middle, depth], top: 60, foot: -60 }, lookOf({ picture: PANELS, tint: [0.42, 0.6, 0.66], shade: 0 }), function hoop(along, up) {
      const angle = along * FULL_TURN;
      const round = up * FULL_TURN;
      const out = radius + Math.cos(round) * thick;
      return [Math.cos(angle) * out, middle + Math.sin(angle) * out, depth + Math.sin(round) * thick];
    });
  }
  // Long cracks and joints in the slab: one round the shoulder, one upright
  // where the right-hand part begins, and some that wander off.
  const seam = lookOf({ tint: [0.36, 0.38, 0.33], shade: 0 });
  const shoulder = [];
  for (let piece = 0; piece <= 9; piece += 1) {
    const angle = 1.15 - piece * 0.11;
    shoulder.push([Math.cos(angle) * 19 + 3, middle + Math.sin(angle) * 19, -0.08]);
  }
  mason.limb(shoulder, 0.15, 0.07, 4, seam);
  mason.limb([[21.6, middle + 11, -0.05], [21.3, middle + 5, -0.05], [22, middle - 1, -0.05], [21.7, middle - 9, -0.05], [22.3, middle - 20, -0.05]], 0.11, 0.08, 4, seam);
  for (let index = 0; index < countFor(quality, 13, 8, 3); index += 1) {
    let angle = random() * FULL_TURN;
    let pointX = Math.cos(angle) * (13 + random() * 5);
    let pointY = middle + Math.sin(angle) * (11 + random() * 5);
    if (random() < 0.5) {
      pointX = 16 + random() * 20;
    }
    const points = [];
    for (let piece = 0; piece < 8; piece += 1) {
      points.push([pointX, Math.max(-2, pointY), -0.03]);
      angle += (random() - 0.5) * 1.1;
      pointX = Math.min(39, Math.max(-18, pointX + Math.cos(angle) * 1.7));
      pointY = Math.min(middle + 15, pointY + Math.sin(angle) * 1.7);
    }
    mason.limb(points, 0.08, 0.03, 4, seam);
  }
  // The skin has come off beside the hole and at the foot: old courses of thin
  // stones and plates show there.
  panelWall(mason, {
    left: 5, right: 20, low: 3, high: 17, depth: -0.5, thick: 0.9, size: countFor(quality, 1.4, 2.4, 5),
    isOut(pointX, pointY) {
      return Math.hypot((pointX - 11.5) / 7, (pointY - 9.6) / 6.6) > 0.62 + 0.62 * fractalNoise(pointX * 0.3, pointY * 0.3, SEED + 15, 2);
    },
  }, lookOf({ picture: PANELS, tint: [1.1, 1.15, 1.02], shade: 0.2 }));
  // A few flat stones that stand out of the slab.
  for (const [left, right, low, high] of [[13.4, 21, 19, 21.4], [12.6, 20.6, 15.2, 18.2], [24, 38, 4, 13], [28, 36.6, 14, 17]]) {
    mason.block({ x: (left + right) / 2, y: low, z: -0.2, wide: right - left, tall: high - low, deep: 1.5, wear: 0.16, knocks: 3, looseness: 0.01, isBare: true }, WORN);
  }
  addStar(mason, 0, middle, 0.4, 0.75, 17);
  // Lower slabs beyond it.
  const step = countFor(quality, 2.6, 4, 8);
  mason.slab({ outline: [[39, -3], [55, -3], [54.4, 23, 0.1], [47, 24.6, 0.3], [39.4, 24]], front: -3, deep: 13, bevel: 0.45, rough: 0.2, step }, MOSSY);
  mason.slab({ outline: [[-34, -3], [-17, -3], [-16, 30, 0.3], [-22, 38, 0.2], [-34, 37]], front: -6, deep: 14, bevel: 0.45, rough: 0.2, step }, WORN);
  // Ledges under it, where two thin falls come down.
  for (const row of [[-8, 5, 12, 6, 5], [3.6, 8.4, 9, 7, 4.4], [13, 6.4, 9, 6.4, 5.6], [-2.4, 11, 7, 3.6, 3]]) {
    mason.block({ x: row[0], y: -1, z: row[1] - 3, wide: row[2], tall: row[3] + 1, deep: row[4], wear: 0.24, knocks: 4 }, MOSSY);
  }
  for (let index = 0; index < countFor(quality, 36, 18, 4); index += 1) {
    mason.block({ x: -16 + random() * 48, y: 1, z: 3 + random() * 9, wide: 1 + random() * 3.4, tall: 1.4 + random() * 3.6, deep: 1 + random() * 3, turn: random() * 0.3, wear: 0.16, knocks: 4 }, anyStone(random));
  }
  mason.moveTo(0, 0, 0, 0);
  rubble(mason, { count: countFor(quality, 50, 30, 10), path: [[86, 26], [90, 44], [82, 58]], width: 12, least: 0.4, most: 3, heightAt });
}

// A white star with thin bright beams up and down, seen from every side.
export function addStar(mason, pointX, pointY, pointZ, radius, beam) {
  mason.sheet({ columns: 12, rows: 8, isClosed: true }, WHITE_LAMP, function core(along, up) {
    const angle = along * FULL_TURN;
    const rise = (up - 0.5) * Math.PI;
    return [pointX + Math.cos(angle) * Math.cos(rise) * radius, pointY + Math.sin(rise) * radius, pointZ + Math.sin(angle) * Math.cos(rise) * radius];
  });
  mason.sheet({ columns: 5, rows: 4, isClosed: true }, lookOf({ picture: 4, tint: [0.42, 1.25, 1.7], shade: 0 }), function ray(along, up) {
    const angle = along * FULL_TURN;
    const thick = 0.13 * (1 - Math.abs(up - 0.5) * 2);
    return [pointX + Math.cos(angle) * thick, pointY + (up - 0.5) * 2 * beam, pointZ + Math.sin(angle) * thick];
  });
}

// The aqua light round the second star (pictures 01 and 02): one soft card that
// always faces the eye.
export function makeStarGlow(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const pen = canvas.getContext("2d");
  const blend = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [share, colour] of [[0, "#d8fbff"], [0.09, "#8fe6ff"], [0.24, "#2f8fae"], [0.55, "#0b3442"], [1, "#000000"]]) {
    blend.addColorStop(share, colour);
  }
  pen.fillStyle = blend;
  pen.fillRect(0, 0, 64, 64);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: picture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), material);
  const cosine = Math.cos(RING_WALL.turn);
  const sine = Math.sin(RING_WALL.turn);
  mesh.position.set(RING_WALL.x + sine * 2.6, RING_WALL.middle, RING_WALL.z + cosine * 2.6);
  mesh.name = "around-star-glow";
  mesh.renderOrder = 2;
  mesh.onBeforeRender = function faceEye(renderer, scene, camera) {
    const eye = camera.matrixWorld.elements;
    const own = mesh.matrixWorld.elements;
    for (let number = 0; number < 12; number += 1) {
      own[number] = eye[number];
    }
  };
  return mesh;
}

/* ------------------------------------------------------------------ */
/* The south-east corner                                                */
/* ------------------------------------------------------------------ */

// Pale blocks in steps from the wall to the drop, the flat ledge one looks back
// from in picture 13, the pillars with plates in them at the end of the fall,
// the little green pool, and the two ringed discs.
export function addCorner(mason, quality, heightAt) {
  mason.begin("corner");
  const { random } = mason;
  for (const [pointX, pointZ, wide, deep, layers, turn] of [
    [84, 58, 9, 8, 3, 0.2], [95, 63, 10, 9, 4, 0.1], [106, 68, 11, 10, 4, 0], [73, 55, 8, 7, 2, 0.1], [116, 74, 10, 10, 3, 0.1], [99, 77, 10, 9, 3, 0.2], [64, 44, 7, 5, 1, 0.3],
  ]) {
    stack(mason, { x: pointX, y: heightAt(pointX, pointZ) - 1.4, z: pointZ, wide, deep, tall: 3.4, layers, turn });
  }
  // The ledge: one great clean slab.
  mason.block({ x: 75, y: -14, z: 73, wide: 38, tall: 21, deep: 19, turn: 0.06, wear: 0.4, knocks: 2, looseness: 0.005 }, lookOf({ tint: [1.02, 1.03, 1], moss: 0.12, mossColour: 0.2 }));
  for (let index = 0; index < countFor(quality, 12, 8, 3); index += 1) {
    mason.block({ x: 59 + random() * 32, y: 6.7, z: 66 + random() * 14, wide: 0.5 + random() * 2, tall: 0.4 + random() * 0.5, deep: 0.5 + random() * 1.4, turn: random() * 2, wear: 0.06, knocks: 3 }, WORN);
  }
  // Pillars of stacked stone and plates at the end of the fall.
  for (const row of [[26.4, 46, 4, 4.4, 5.4], [30.6, 47.6, 4.4, 4, 7.6], [35, 46.6, 3.6, 5, 6.2], [38.8, 49, 4.6, 4.6, 4.4], [33, 42, 5, 4, 3.4], [43.4, 52.6, 5, 5, 6.8], [28.4, 41.4, 3.4, 3.6, 2.6], [47.6, 57, 6, 6, 4]]) {
    let height = -30;
    while (height < row[4]) {
      const tall = Math.min(5 + random() * 9, row[4] - height + 0.2);
      if (tall < 0.4) {
        break;
      }
      const look = anyStone(random);
      mason.block({ x: row[0] + (random() - 0.5) * 0.7, y: height, z: row[1] + (random() - 0.5) * 0.7, wide: row[2] * (0.88 + random() * 0.24), tall, deep: row[3] * (0.88 + random() * 0.24), turn: (random() - 0.5) * 0.06, wear: 0.2, knocks: 3 }, look);
      height += tall;
    }
    mason.moveTo(row[0], 0, row[1] + row[3] / 2 - 0.6, 0);
    if (random() < 0.7) {
      panelWall(mason, { left: -row[2] * 0.3, right: row[2] * 0.4, low: -13 + random() * 6, high: row[4] - 1.6, depth: 0.5, thick: 0.7, size: countFor(quality, 1.4, 3, 5) }, WORKS);
    }
    mason.moveTo(0, 0, 0, 0);
  }
  // The green pool, with brown stalagmites in and round it.
  const water = lookOf({ picture: EARTH, tint: [0.13, 0.24, 0.16], shade: 0 });
  mason.sheet({ columns: 14, rows: 3, isClosed: true, isLevel: true, top: 60, foot: -60 }, water, function pool(along, up) {
    const angle = along * FULL_TURN;
    const reach = up * (0.8 + 0.4 * fractalNoise(Math.cos(angle) * 2 + 9, Math.sin(angle) * 2 + 9, SEED + 31, 2));
    return [55 + Math.cos(angle) * 8.6 * reach, heightAt(55, 49) + 0.34, 50 + Math.sin(angle) * 5 * reach];
  });
  const dripstone = lookOf({ picture: BEDDED, tint: [0.72, 0.47, 0.26], shade: 0.4 });
  for (let index = 0; index < countFor(quality, 20, 11, 3); index += 1) {
    const angle = random() * FULL_TURN;
    const pointX = 55 + Math.cos(angle) * (3 + random() * 7);
    const pointZ = 50 + Math.sin(angle) * (2 + random() * 4);
    const tall = 0.7 + random() * random() * 3.6;
    const wide = 0.24 + tall * 0.13;
    const bulges = random() * 9;
    mason.sheet({ columns: countFor(quality, 9, 6, 5), rows: countFor(quality, 9, 6, 4), isClosed: true, inside: [pointX, 0, pointZ] }, dripstone, function drip(along, up) {
      const turn = along * FULL_TURN;
      const radius = wide * (1.02 - up) * (1.1 + 0.36 * Math.sin(up * 15 + bulges)) + 0.02;
      return [pointX + Math.cos(turn) * radius + up * 0.1, heightAt(pointX, pointZ) - 0.2 + tall * up, pointZ + Math.sin(turn) * radius];
    });
  }
  // The discs: grey stone, worn into rings, leaning at the end of the blocks.
  addDisc(mason, quality, [121, 12.2, 88], 7.8, 0.95, 0.5);
  addDisc(mason, quality, [108.6, 10.6, 95.4], 7.4, 0.62, -0.1);
  mason.block({ x: 116, y: -12, z: 90, wide: 26, tall: 20, deep: 13, turn: -0.5, wear: 0.4, knocks: 5, looseness: 0.02 }, WORN);
}

// One big ringed disc: leaning back by `lean`, then turned by `turn`.
function addDisc(mason, quality, place, radius, lean, turn) {
  const profile = [[0, 0.5], [0.24, 0.5], [0.25, 0.15], [0.42, 0.2], [0.44, 0.7], [0.6, 0.7], [0.62, 0.3], [0.8, 0.35], [0.82, 0.8], [0.98, 0.7], [1, 0.3], [1, -1.9], [0.86, -2.3], [0, -2.3]];
  const leanCosine = Math.cos(lean);
  const leanSine = Math.sin(lean);
  const turnCosine = Math.cos(turn);
  const turnSine = Math.sin(turn);
  mason.sheet({ columns: countFor(quality, 44, 26, 12), rows: profile.length - 1, isClosed: true, inside: place, top: 60 }, lookOf({ tint: [0.62, 0.66, 0.62], moss: 0, shade: 0.2 }), function onDisc(along, up) {
    const step = profile[Math.round(up * (profile.length - 1))];
    const angle = along * FULL_TURN;
    const chip = 1 - 0.05 * smoothStep(0.62, 0.7, fractalNoise(Math.cos(angle) * 4 + turn * 9, Math.sin(angle) * 4 + 5, SEED + 40, 2));
    const flatX = Math.cos(angle) * step[0] * radius * chip;
    const flatY = Math.sin(angle) * step[0] * radius * chip;
    const outY = flatY * leanCosine + step[1] * leanSine;
    const outZ = -flatY * leanSine + step[1] * leanCosine;
    return [place[0] + flatX * turnCosine + outZ * turnSine, place[1] + outY, place[2] - flatX * turnSine + outZ * turnCosine];
  });
}
