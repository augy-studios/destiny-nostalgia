// Explore: the hull of the Morning Star: the long body beside the way outside,
// the part behind it where the fight with Atraks was, the dark heart of the
// station in the middle of the ring, and the arms with their combs of sun panels.
import { BEND_FROM, BOOMS, FAR_HULL, HUB, HULL_HOLES, HULL_KEYS, hullOutlineAt, isRoofed } from "./spacewalk-plan.js";
import { KINDS, acrossOf, add, chanceAt, unitOf } from "./spacewalk-welder.js";

export const WHITE = { colour: [0.66, 0.67, 0.72], kind: KINDS.hull, open: 1 };
export const GREY = { colour: [0.3, 0.31, 0.35], kind: KINDS.hull, open: 1 };
export const DARK = { colour: [0.07, 0.075, 0.09], kind: KINDS.steel, open: 1 };
export const FRAME = { colour: [0.2, 0.215, 0.23], kind: KINDS.steel, open: 1 };
export const RUST = { colour: [0.45, 0.325, 0.295], kind: KINDS.steel, open: 1 };
export const RIBS = { colour: [0.3, 0.32, 0.36], kind: KINDS.ribs, open: 0.9 };
export const BOARDS = { colour: [0.42, 0.45, 0.52], kind: KINDS.boards, open: 1 };
export const GLASS = { colour: [0.012, 0.014, 0.02], kind: KINDS.steel, open: 1 };

const UNDERSIDE = { colour: [0.5, 0.5, 0.55], kind: KINDS.gloss, open: 1 };
const FLANK_WHITE = { colour: [0.86, 0.84, 0.88], kind: KINDS.smeared, open: 1 };

// A lamp that shines by itself.
export function lampLook(colour, strength) {
  return { colour, kind: KINDS.lamp, open: strength };
}

// The same look, deeper in a corner.
export function deeper(look, open) {
  return { ...look, open };
}

// Rounds the corners of an outline: each becomes `pieces` + 1 places.
export function rounded(outline, radius, pieces) {
  const places = [];
  outline.forEach((corner, index) => {
    const before = outline[(index + outline.length - 1) % outline.length];
    const after = outline[(index + 1) % outline.length];
    const back = [before[0] - corner[0], before[1] - corner[1]];
    const on = [after[0] - corner[0], after[1] - corner[1]];
    const backLength = Math.hypot(back[0], back[1]);
    const onLength = Math.hypot(on[0], on[1]);
    const cut = Math.min(radius, backLength * 0.42, onLength * 0.42);
    const start = [corner[0] + (back[0] / backLength) * cut, corner[1] + (back[1] / backLength) * cut];
    const end = [corner[0] + (on[0] / onLength) * cut, corner[1] + (on[1] / onLength) * cut];
    for (let piece = 0; piece <= pieces; piece += 1) {
      const share = piece / pieces;
      const rest = 1 - share;
      places.push([
        start[0] * rest * rest + corner[0] * 2 * share * rest + end[0] * share * share,
        start[1] * rest * rest + corner[1] * 2 * share * rest + end[1] * share * share,
      ]);
    }
  });
  return places;
}

// Closes the end of a body: an outline [x, y] filled at `z`, its middle a little
// further out.
function cap(welder, outline, z, bulge, look) {
  const middle = [0, 0];
  for (const [x, y] of outline) {
    middle[0] += x / outline.length;
    middle[1] += y / outline.length;
  }
  const rows = [0, 0.5, 0.96].map((share) => {
    return outline.map(([x, y]) => {
      return [x + (middle[0] - x) * share, y + (middle[1] - y) * share, z + bulge * share];
    });
  });
  welder.skin(rows, look, {
    isRound: true,
    sheetAt([x, y]) {
      return [x, y];
    },
  });
}

// The places along the hull where its skin has a row of corners: every few metres,
// and exactly at the edges of the holes and where the outline changes.
function hullStops(front, back, step) {
  const wanted = [front, back];
  for (const { from, to } of HULL_HOLES) {
    wanted.push(from, to);
  }
  for (const { z } of HULL_KEYS) {
    wanted.push(z);
  }
  const stops = wanted.filter((z) => {
    return z <= front && z >= back;
  });
  for (let z = front - step; z > back + step * 0.5; z -= step) {
    const isFree = stops.every((stop) => {
      return Math.abs(stop - z) > step * 0.45;
    });
    if (isFree) {
      stops.push(z);
    }
  }
  return [...new Set(stops)].sort((one, two) => {
    return two - one;
  });
}

// The long body beside the way, from one place along it to another.
export function buildHull(welder, front, back) {
  const { detail } = welder;
  const pieces = [2, 3, 5][detail];
  const stops = hullStops(front, back, [16, 9, 6][detail]);
  const rows = stops.map((z) => {
    let outlineAt = z;
    if (z === front) {
      // A part starts with the outline that goes on from here.
      outlineAt = z - 0.0001;
    }
    return rounded(hullOutlineAt(outlineAt), 2.6, pieces).map(([x, y]) => {
      return [x, y, z];
    });
  });
  const each = pieces + 1;
  welder.skin(rows, WHITE, {
    isRound: true,
    lookAt(row, column) {
      const side = Math.floor(column / each);
      const z = stops[row];
      const isHole = HULL_HOLES.some((hole) => {
        return z <= hole.from && z > hole.to && side >= hole.first && side <= hole.last;
      });
      if (isHole) {
        return null;
      }
      // The roof over the way is ribbed metal, the wall under it is in its shade.
      if (side === 3 && isRoofed(z)) {
        return RIBS;
      }
      if (side === 4 && isRoofed(z)) {
        return BOARDS;
      }
      // Where it only hangs over the way, its flat underside is dark.
      if (side < 4 && z < 176 && z > -130) {
        return UNDERSIDE;
      }
      // The white flank and what leans out over it are one smooth surface.
      if (z <= BEND_FROM && side >= 2 && side <= 5) {
        return FLANK_WHITE;
      }
      return WHITE;
    },
  });
  if (front === HULL_KEYS[0].z) {
    cap(welder, rounded(hullOutlineAt(front), 2.6, pieces), front, 5, GREY);
  }
  if (back === HULL_KEYS[HULL_KEYS.length - 1].z) {
    cap(welder, rounded(hullOutlineAt(back), 2.6, pieces), back, -4, GREY);
  }
  // Long mouldings that run along the hull, as on the real one.
  for (const [height, thick] of [[2.6, 0.7], [4.1, 0.35], [-3.6, 0.5]]) {
    const places = stops.map((z) => {
      return [wallAt(z, height) - 0.05, height, z];
    });
    for (let index = 0; index < places.length - 1; index += 1) {
      // Not across the way into the cream room, and only where there is a wall.
      const z = places[index][2];
      const hasWall = z > 262 || (z <= 247 && z > 182) || (z <= -42 && z > -90);
      if (hasWall) {
        welder.bar(places[index], places[index + 1], thick * 0.7, thick, WHITE);
      }
    }
  }
  // A dark belt with girders in it above the lip of the roof.
  for (let z = front - 2; z > back + 6 && z > BEND_FROM; z -= 6) {
    const outline = hullOutlineAt(z);
    const next = hullOutlineAt(z - 6);
    welder.truss([outline[5][0] - 0.2, outline[5][1] + 0.9, z], [next[5][0] - 0.2, next[5][1] + 0.9, z - 6], { wide: 0.5, high: 1.5, bay: [6, 3, 1.5][detail], thick: 0.14, strut: 0.09, look: DARK, sides: "left" });
  }
  // What stands at one place only is built with the part it is on.
  function isHere(z) {
    return z < front && z >= back;
  }
  for (const z of [76, 70, 64, 58, -100, -107, -114, -240, -248].filter(isHere)) {
    porthole(welder, z, 20.4, 1.6);
  }
  for (const z of [108, 138, 168, 190, 224].filter(isHere)) {
    porthole(welder, z, 21, 1.9);
  }
  for (const [from, to, height] of [[116, 98, 14.6], [92, 76, 14.6], [70, 54, 14.6], [40, 24, 14.6], [20, 6, 14.6], [-14, -30, 20.6], [-60, -74, 20.4], [-188, -200, 21], [-204, -220, 25.8], [-262, -278, 25.8]]) {
    if (isHere(from)) {
      const one = [skinAt(from, height) - 0.1, height, from];
      const two = [skinAt(to, height) - 0.1, height, to];
      welder.bar(one, two, 0.5, 1.5, deeper(RUST, 0.8), { hasEnds: true });
      welder.bar(add(one, [-0.3, 0, -2]), add(two, [-0.3, 0, 4]), 0.1, 0.34, lampLook([1, 0.09, 0.05], 0.62));
    }
  }
  buildSkinParts(welder, front, back);
  if (isHere(100)) {
    buildMark(welder, 100);
  }
}

// What stands on the hull's back and hangs under it, along the same stretch.
export function buildDress(welder, front, back) {
  buildBackParts(welder, front, back);
  buildBelly(welder, front, back);
  buildFarSkin(welder, front, back);
}

// What breaks up one broad flat stretch of hull: grooves that run along it, plates
// of many sizes, a row of small windows, a pipe and a round lid. The place is the
// middle of the stretch: x runs across it, y stands out of it, z runs along it.
export function buildPlating(welder, { wide, step, seed }) {
  const { detail } = welder;
  const room = wide / 2;
  const chance = (which) => {
    return chanceAt(Math.round(seed), 11, which);
  };
  // Two grooves that go on from stretch to stretch.
  for (const [share, broad] of [[-0.62, 1.1], [0.44, 0.7]]) {
    welder.box([room * share, 0.03, 0], [broad, 0.24, step], DARK);
  }
  welder.box([room * -0.62 + 0.9, 0.06, 0], [0.3, 0.44, step], GREY);
  // A seam across, as a low ridge.
  welder.box([0, 0.04, step / 2], [wide, 0.3, 0.4], GREY);
  const count = [1, 5, 8][detail];
  for (let index = 0; index < count; index += 1) {
    const size = [1.4 + chance(index * 5) * Math.min(6, room), 0.24 + chance(index * 5 + 1) * 0.8, 1.4 + chance(index * 5 + 2) * 5];
    const x = (chance(index * 5 + 3) * 2 - 1) * (room - size[0] / 2);
    const place = (chance(index * 5 + 4) - 0.5) * (step - 5);
    welder.box([x, size[1] * 0.3 + index * 0.012, place], size, [GREY, WHITE, FRAME, WHITE, DARK][index % 5], "bottom");
  }
  // Small windows in a row, some of them dark.
  if (chance(61) > 0.3) {
    const row = room * 0.24;
    let look = lampLook([0.86, 0.94, 1], 0.55);
    if (chance(62) > 0.7) {
      look = lampLook([1, 0.72, 0.42], 0.6);
    }
    const panes = [3, 7, 9][detail];
    const gap = (step * 0.76) / panes;
    welder.box([row, 0.1, 0], [1.5, 0.36, step * 0.8], FRAME);
    for (let index = 0; index < panes; index += 1) {
      if (chance(70 + index) > 0.35) {
        welder.box([row, 0.28, (index + 0.5) * gap - step * 0.38], [0.6, 0.24, gap * 0.5], look);
      }
    }
  }
  if (chance(63) > 0.5) {
    welder.pipe([[-room * 0.2, 0.7, step * 0.5], [-room * 0.2, 0.7, -step * 0.5]], 0.5, GREY, 6 + detail * 3);
  }
  if (chance(64) > 0.72) {
    welder.turned([room * 0.7, 0, 0], [0, 1, 0], [[0, 2.6], [0.7, 2.5], [0.8, 1.9], [0.4, 1.8], [0.4, 0.05]], [8, 14, 24][detail], GREY);
  }
}

// Plating along the edge between two places of an outline, [x, y] each: from
// `front` to `back`, kept `rim` away from the corners. The outline runs clockwise.
export function plateEdge(welder, from, to, { front, back, rim = 4 }) {
  const wide = Math.hypot(to[0] - from[0], to[1] - from[1]) - rim * 2;
  if (wide < 4) {
    return;
  }
  const along = unitOf([to[0] - from[0], to[1] - from[1], 0]);
  welder.within([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (front + back) / 2], along, [-along[1], along[0], 0], [0, 0, 1], () => {
    buildPlating(welder, { wide, step: front - back, seed: front * 3 + from[0] * 7 + to[1] * 5 });
  });
}

// The plating high on the hull, on its back, and on the sides that turn away from
// the way.
function buildFarSkin(welder, front, back) {
  const step = [28, 14, 14][welder.detail];
  // Side 11 is the upright flank; the great window of the last hall is in it.
  for (const [side, rim] of [[7, 1], [8, 4], [9, 4], [10, 4], [11, 4], [12, 4], [13, 4]]) {
    for (let z = front - step / 2; z > back + step * 0.4; z -= step) {
      const isAtWindow = side === 11 && HULL_HOLES.some((hole) => {
        return hole.first === 11 && z < hole.from + step && z > hole.to - step;
      });
      const outline = hullOutlineAt(z);
      if (!isAtWindow && (side < 13 || outline[13][1] < -14)) {
        plateEdge(welder, outline[side], outline[(side + 1) % outline.length], { front: z + step / 2, back: z - step / 2, rim });
      }
    }
  }
}

// What stands on the back of the station and on its far flank, as one sees it from
// above: long girders like rails, combs of green plates, tanks, vents and masts.
function buildBackParts(welder, front, back) {
  const { detail } = welder;
  const leaf = { colour: [0.34, 0.37, 0.14], kind: KINDS.comb, open: 1 };
  const moss = { colour: [0.3, 0.33, 0.13], kind: KINDS.steel, open: 1 };
  for (let z = front - 10; z > back + 16; z -= 32) {
    const outline = hullOutlineAt(z);
    const ridge = outline[9];
    const crown = outline[10];
    const far = outline[11];
    // Two rails of girders, one along the left edge of the back, one on the right.
    welder.truss([ridge[0] + 1, ridge[1] + 1.6, z + 15], [ridge[0] + 1, ridge[1] + 1.6, z - 15], { wide: 1.6, high: 1.6, bay: [7.5, 3.8, 2.4][detail], thick: 0.2, strut: 0.12, look: FRAME });
    welder.truss([crown[0] + 12, crown[1] - 1.4, z + 15], [crown[0] + 12, crown[1] - 1.4, z - 15], { wide: 2.2, high: 1.8, bay: [7.5, 3.8, 2.6][detail], thick: 0.2, strut: 0.12, look: DARK });
    for (const along of [-10, 0, 10]) {
      welder.box([ridge[0] + 1, ridge[1] + 0.4, z + along], [1.2, 1.2, 0.8], GREY);
    }
    const pick = chanceAt(z, 3, 5);
    if (pick < 0.5) {
      // Combs of narrow plates that stand off the slope, green with age.
      for (let row = 0; row < 3; row += 1) {
        for (let plate = 0; plate < [4, 6, 9][detail]; plate += 1) {
          const place = z + 9 - (plate * 18) / [4, 6, 9][detail];
          const share = 0.12 + row * 0.27;
          const x = ridge[0] + (outline[8][0] - ridge[0]) * share;
          const y = ridge[1] + (outline[8][1] - ridge[1]) * share;
          const out = unitOf([outline[8][1] - ridge[1], ridge[0] - outline[8][0], 0]);
          const down = unitOf([outline[8][0] - ridge[0], outline[8][1] - ridge[1], 0]);
          const root = [x + out[0] * 0.9, y + out[1] * 0.9, place];
          let look = moss;
          if ((plate + row) % 3 === 0) {
            look = leaf;
          }
          welder.bar(root, add(add(root, down, 2.1), out, 0.7), 0.9, 0.08, look, { up: out, hasEnds: true });
        }
      }
    } else {
      welder.turned([ridge[0] + 9, ridge[1] + 3.4, z + 8], [0, 0, -1], [[0, 0.2], [0.4, 1.8], [1.2, 2.3], [14, 2.3], [14.8, 1.8], [15.2, 0.2]], [8, 14, 20][detail], GREY);
      for (const along of [4, -3]) {
        welder.box([ridge[0] + 9, ridge[1] + 1.4, z + along], [3, 2.4, 1], DARK);
      }
    }
    // Blocks and vents on the broad back.
    for (let index = 0; index < [2, 5, 9][detail]; index += 1) {
      const share = 0.24 + chanceAt(index, z, 1) * 0.66;
      const x = ridge[0] + (crown[0] - ridge[0]) * share;
      const y = ridge[1] + (crown[1] - ridge[1]) * share;
      const size = [2 + chanceAt(index, z, 2) * 5, 0.8 + chanceAt(index, z, 3) * 1.8, 2 + chanceAt(index, z, 4) * 7];
      welder.box([x, y + size[1] * 0.3, z + chanceAt(index, z, 5) * 26 - 13], size, [WHITE, GREY, GREY, DARK][index % 4], "bottom");
    }
    // The far flank: tanks in a row, and a mast that leans out.
    for (const along of [-7, 1, 9]) {
      const y = (crown[1] + far[1]) / 2 - 2;
      const x = crown[0] + (far[0] - crown[0]) * 0.62;
      welder.turned([x, y + 1, z + along], [0.5, 0.86, 0], [[0, 2.6], [2.2, 2.6], [3.4, 1.8], [3.8, 0.4]], [8, 12, 18][detail], WHITE);
    }
    welder.truss([far[0] - 1, far[1] - 8, z - 12], [far[0] + 15, far[1] - 2, z - 14], { wide: 1.3, high: 1.3, bay: [5, 2.6, 1.7][detail], thick: 0.16, strut: 0.09, look: DARK });
    welder.box([far[0] + 15, far[1] - 2, z - 14], [1, 1, 1], lampLook([1, 0.12, 0.08], 0.8));
  }
}

// Under the hull: long pipes, round tanks, girders and clamps, and dark hatches.
function buildBelly(welder, front, back) {
  const { detail } = welder;
  for (let z = front - 12; z > back + 16; z -= 30) {
    const outline = hullOutlineAt(z);
    const left = outline[0];
    if (left[1] > -14) {
      continue;
    }
    const right = outline[13];
    const y = (left[1] + right[1]) / 2;
    welder.truss([26, y - 1.7, z + 15], [26, y - 1.7, z - 15], { wide: 2.4, high: 1.8, bay: [7.5, 3.8, 2.6][detail], thick: 0.2, strut: 0.12, look: FRAME });
    welder.pipe([[34, y - 1, z + 15], [34, y - 1, z - 15]], 0.7, GREY, 6 + detail * 4);
    welder.pipe([[36.4, y - 0.8, z + 15], [36.4, y - 0.8, z - 15]], 0.42, RUST, 6 + detail * 3);
    for (const along of [-10, 0, 10]) {
      welder.box([35, y - 0.9, z + along], [4.4, 1.9, 0.7], DARK);
    }
    if (chanceAt(z, 8, 2) > 0.45) {
      welder.turned([50, y + 1.6, z], [0, -1, 0], [[0, 6.4], [2.4, 6.4], [3.6, 5.2], [3.8, 3.6], [3.2, 3.4], [3.2, 0.1]], [10, 18, 30][detail], WHITE);
    } else {
      for (const x of [44, 50, 56]) {
        welder.turned([x, y - 1.4, z + 8], [0, 0, -1], [[0, 0.2], [0.3, 1.6], [1, 2.1], [15, 2.1], [15.7, 1.6], [16, 0.2]], [8, 12, 18][detail], GREY);
      }
    }
    // A big clamp with its shackle, which hangs from the edge of the hull.
    const hook = [left[0] - 4, left[1] + 1.4, z - 6];
    welder.box(hook, [2.6, 3.4, 3.4], GREY);
    welder.box(add(hook, [-0.4, -3.4, 0]), [1.4, 4.4, 1.6], WHITE);
    for (const side of [-1.1, 1.1]) {
      welder.box(add(hook, [-0.4, -6.4, side]), [1.7, 4.6, 0.6], WHITE);
    }
    welder.turned(add(hook, [-0.4, -7.6, -1.7]), [0, 0, 1], [[0, 0.02], [0, 0.6], [3.4, 0.6], [3.4, 0.02]], 8 + detail * 4, FRAME);
  }
}

// How far out (x) the lower wall and the upper flank are at a height.
export function wallAt(z, height) {
  const outline = hullOutlineAt(z);
  for (let index = 1; index < 5; index += 1) {
    const [x, y] = outline[index];
    const [nextX, nextY] = outline[index + 1];
    if (height >= y && height <= nextY) {
      return x + ((nextX - x) * (height - y)) / Math.max(nextY - y, 0.001);
    }
  }
  return outline[2][0];
}

export function skinAt(z, height) {
  const outline = hullOutlineAt(z);
  for (let index = 5; index < 9; index += 1) {
    const [x, y] = outline[index];
    const [nextX, nextY] = outline[index + 1];
    if (height >= y && height <= nextY) {
      return x + ((nextX - x) * (height - y)) / Math.max(nextY - y, 0.001);
    }
  }
  return outline[7][0];
}

// A round window in the flank, with a thick ring.
function porthole(welder, z, height, radius) {
  const x = skinAt(z, height);
  const above = skinAt(z, height + 1);
  const out = unitOf([-1, above - x, 0]);
  const from = [x + 0.3, height, z];
  welder.turned(from, out, [[-0.2, radius + 0.35], [0.75, radius + 0.3], [0.8, radius + 0.1], [0.5, radius]], [12, 18, 28][welder.detail], GREY);
  welder.turned(from, out, [[0.5, radius], [0.42, 0.01]], [12, 18, 28][welder.detail], GLASS);
}

// The red mark of the family that built the station, high on the flank.
function buildMark(welder, along) {
  const red = { colour: [0.72, 0.2, 0.15], kind: KINDS.hull, open: 1 };
  const middle = [along, 19.6];
  const at = (aside, up) => {
    const height = middle[1] + up * 1.35;
    const z = middle[0] + aside * 1.35;
    return [skinAt(z, height) - 0.4, height, z];
  };
  const corners = [[-3.4, -4.2], [-0.9, 0.9], [2.9, 4.8], [1.5, 0.9], [6.4, -0.7], [1.3, -0.8]];
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    welder.quad(at(0.3, 0.1), at(...corner), at((corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2), at(...next), red);
  });
}

// Hatches, boxes, pipes and hand grips on the walls that one flies past.
function buildSkinParts(welder, front, back) {
  const { detail } = welder;
  const start = Math.min(front, 226);
  const long = start - Math.max(back, -224);
  const count = Math.round(long * [0.12, 0.42, 1.25][detail]);
  for (let index = 0; index < count; index += 1) {
    const z = start - chanceAt(index, 1, 3) * long;
    if (!isRoofed(z)) {
      continue;
    }
    let height = -10 + chanceAt(index, 2, 3) * 17;
    let x = wallAt(z, height);
    let isHigh = false;
    if (index % 3 === 0) {
      height = 14 + chanceAt(index, 4, 3) * 26;
      x = skinAt(z, height);
      isHigh = true;
    }
    const wide = 0.4 + chanceAt(index, 5, 3) * 1.6;
    const high = 0.3 + chanceAt(index, 6, 3) * 0.9;
    let look = WHITE;
    if (chanceAt(index, 7, 3) > 0.6) {
      look = GREY;
    }
    let deep = 0.14 + chanceAt(index, 8, 3) * 0.2;
    if (isHigh) {
      deep += 0.12;
    }
    welder.box([x + deep * 0.1, height, z], [deep * 2, high, wide], look, "right");
    if (detail > 0 && index % 4 === 0) {
      welder.pipe([[x - 0.3, height - 0.6, z - 1], [x - 0.42, height - 0.6, z - 0.9], [x - 0.42, height - 0.6, z + 0.9], [x - 0.3, height - 0.6, z + 1]], 0.035, FRAME, 5);
    }
  }
}

// The part behind, where the arenas are: a long wedge across the way, with a row
// of lit windows, a lower skirt and an open bay.
export function buildFarHull(welder) {
  const { left, right, front, back } = FAR_HULL;
  const { detail } = welder;
  // One row for each place along it; it is cut off slanting at its far end.
  const profile = [
    [front + 6, -13.5], [front + 1.2, -12.6], [front, -11.4], [front, -4.6], [front + 5, -4.4], [front + 5, 4.6], [front, 4.8], [front - 0.6, 6.4], [front + 0.4, 7.4],
    [front + 9, 31], [front + 11, 32.6], [back - 8, 33], [back, 20], [back, -8], [back - 6, -13.5],
  ];
  const stops = [right, 28, 10, -4, -10, -48, -58, -62, -76, -80, -104, left];
  const rows = stops.map((x) => {
    let trim = 0;
    if (x === left) {
      trim = 1;
    }
    return profile.map(([z, y]) => {
      // The end leans in at the top.
      return [x + trim * Math.max(0, y + 4) * 0.42, y, z];
    });
  });
  welder.skin(rows, WHITE, {
    isRound: true,
    lookAt(row, column) {
      const x = stops[row];
      if (column === 2 && x <= -58 && x > -80) {
        return null;
      }
      if (column === 4) {
        if ((x <= -10 && x > -48) || (x <= -62 && x > -76)) {
          return null;
        }
        return DARK;
      }
      if (column === 3 || column === 5) {
        return DARK;
      }
      return WHITE;
    },
  });
  for (const [x, trim] of [[right, 0], [left, 0.42]]) {
    const middle = [x + trim * 12, 10, (front + back) / 2];
    welder.skin([0, 0.97].map((share) => {
      return profile.map(([z, y]) => {
        const place = [x + trim * Math.max(0, y + 4), y, z];
        return add(place, add(middle, place, -1), share);
      });
    }), GREY, {
      isRound: true,
      sheetAt([, y, z]) {
        return [z, y];
      },
    });
  }
  // The windows: slanted posts, and behind them a corridor with yellow tanks.
  const tall = 9.2;
  for (let x = -10; x >= -48; x -= 4.75) {
    welder.bar([x, -4.6, front + 4.6], [x + 0.9, 4.6, front + 4.6], 0.7, 0.8, DARK, { up: [0, 0, 1] });
    if (x > -48) {
      welder.bar([x - 2.4, -4.6, front + 4.9], [x - 1.6, 4.6, front + 4.9], 0.3, 0.4, FRAME, { up: [0, 0, 1] });
    }
  }
  const inside = { colour: [0.44, 0.42, 0.4], kind: KINDS.hull, open: 0.9 };
  welder.quad([-10, -4.6, front + 14], [-48, -4.6, front + 14], [-48, tall - 4.6, front + 14], [-10, tall - 4.6, front + 14], inside);
  welder.quad([-10, -4.6, front + 5], [-48, -4.6, front + 5], [-48, -4.6, front + 14], [-10, -4.6, front + 14], deeper(GREY, 0.7));
  welder.quad([-10, tall - 4.6, front + 5], [-48, tall - 4.6, front + 5], [-48, tall - 4.6, front + 14], [-10, tall - 4.6, front + 14], deeper(GREY, 0.7));
  welder.quad([-10, -4.6, front + 5], [-10, -4.6, front + 14], [-10, 4.6, front + 14], [-10, 4.6, front + 5], inside);
  welder.quad([-48, -4.6, front + 5], [-48, -4.6, front + 14], [-48, 4.6, front + 14], [-48, 4.6, front + 5], inside);
  const yellow = { colour: [0.82, 0.5, 0.05], kind: KINDS.steel, open: 1 };
  for (let x = -14; x > -46; x -= 5.4) {
    welder.turned([x + 2, -3.1, front + 9], [-1, 0, 0], [[0, 0.3], [0.1, 1.2], [0.5, 1.45], [3.5, 1.45], [3.9, 1.2], [4, 0.3]], [8, 12, 16][detail], yellow);
    welder.box([x, 4.3, front + 9], [3.4, 0.16, 0.5], lampLook([1, 0.82, 0.56], 0.5));
  }
  // Ledges with girders above and below the windows, right along the hull.
  for (const height of [5.6, -5.6]) {
    welder.truss([right, height, front - 1], [-100, height, front - 1], { wide: 1.4, high: 1, bay: [6, 3.2, 2.1][detail], thick: 0.16, strut: 0.1, look: DARK, sides: "left top" });
    welder.bar([right, height + 0.55, front - 1.6], [-100, height + 0.55, front - 1.6], 0.24, 0.3, GREY);
  }
  // The open bay with its red-white light, and the grids before it.
  const bay = { colour: [0.6, 0.42, 0.4], kind: KINDS.hull, open: 1 };
  welder.quad([-58, -11, front + 9], [-80, -11, front + 9], [-80, 4.6, front + 9], [-58, 4.6, front + 9], bay);
  welder.quad([-58, -11, front], [-80, -11, front], [-80, -11, front + 9], [-58, -11, front + 9], bay);
  for (const x of [-61, -62.6, -64.2, -73.6, -75.2, -76.8]) {
    welder.truss([x, -11, front - 0.6], [x, 0, front - 0.6], { wide: 0.6, high: 0.8, bay: 1.4, thick: 0.14, strut: 0.09, look: DARK, up: [0, 0, 1], sides: "left right" });
  }
  welder.box([-69, 3.6, front + 5], [9, 0.2, 0.7], lampLook([1, 0.5, 0.42], 0.75));
  welder.box([-69, -8.8, front + 5], [6, 3.4, 4], RUST);
  // Girders underneath, and a mast with three dishes high on the slope.
  for (let x = 30; x > -100; x -= 16) {
    welder.truss([x, -14.3, front + 5], [x - 13, -14.3, front + 5], { wide: 2, high: 1.6, bay: [6.5, 3.2, 2.2][detail], thick: 0.18, strut: 0.1, look: FRAME });
  }
  dishMast(welder, [-40, 27, front + 6], [0, 0.35, -1], 9);
  dishMast(welder, [-88, 24, front + 6], [-0.2, 0.3, -1], 7);
  // Domes on the back of the roof.
  for (const x of [-52, -58, -64, -84]) {
    welder.turned([x, 32.6, front + 20], [0, 1, 0], [[0, 2.4], [1.2, 2.3], [2.2, 1.7], [2.8, 0.8], [2.9, 0.01]], [8, 12, 18][detail], GREY);
  }
  for (const [x, long] of [[left + 12, 13], [left + 9, 9]]) {
    welder.bar([x, 20 - long, front + 14], [x - long, 20 - long, front + 14], 0.16, 0.16, FRAME);
  }
}

// A short girder with three round dishes at its end.
export function dishMast(welder, foot, way, long, look = DARK) {
  const along = unitOf(way);
  const end = add(foot, along, long);
  const [side, above] = acrossOf(along);
  const { detail } = welder;
  welder.truss(foot, end, { wide: 1.3, high: 1.3, bay: 1.7, thick: 0.13, strut: 0.08, look });
  for (const [one, two] of [[-1.3, 0.4], [1.3, 0.4], [0, -1.7], [1.5, -2]]) {
    const at = add(add(end, side, one), above, two);
    welder.bar(end, at, 0.12, 0.12, look);
    welder.turned(add(at, along, -0.35), along, [[0, 0.02], [0.16, 0.5], [0.48, 0.92], [0.52, 0.92], [0.24, 0.02]], [7, 11, 16][detail], GREY);
  }
}

// One arm with its comb of sun panels.
function buildBoom(welder, { foot, way, flat }) {
  const { detail } = welder;
  const along = unitOf(way);
  const [side, above] = acrossOf(along, flat);
  welder.within(foot, side, above, along, () => {
    const shell = { colour: [0.46, 0.47, 0.52], kind: KINDS.hull, open: 1 };
    // The upper arm: a long box, its middle sunk in, with pipes inside.
    welder.box([0, 0, 0], [5, 4, 4], GREY);
    welder.box([-1.35, 0, 6.6], [0.7, 2.5, 13.6], shell);
    welder.box([1.35, 0, 6.6], [0.7, 2.5, 13.6], shell);
    welder.box([0, 0, 6.6], [2.2, 1.5, 13.2], DARK);
    welder.box([0, 0, 1.6], [2.4, 2.4, 1.6], shell);
    welder.box([0, 0, 8.6], [2.4, 2.4, 1], shell);
    if (detail > 0) {
      for (const [x, y] of [[-0.6, 0.85], [-0.2, 0.9], [0.3, 0.86], [0.66, 0.84]]) {
        welder.pipe([[x, y, 2.4], [x, y, 5.6], [x + 0.14, y, 6], [x + 0.14, y, 8.2]], 0.1, FRAME, 6);
        welder.pipe([[x, -y, 2.4], [x, -y, 5.6], [x - 0.14, -y, 6], [x - 0.14, -y, 8.2]], 0.1, FRAME, 6);
      }
      for (const x of [-1.95, 1.95]) {
        welder.pipe([[x, 0.6, 3], [x, 0.6, 12]], 0.24, FRAME, 8);
      }
    }
    // The tongue and its pin, and the fork that turns on it.
    welder.box([0, 0, 15.4], [1.5, 1.9, 5], shell);
    welder.turned([-2.4, 0, 17], [1, 0, 0], [[0, 0.01], [0, 0.62], [4.8, 0.62], [4.8, 0.01]], [8, 12, 18][detail], FRAME);
    const rings = [
      // [how far, half its width, half its height, half the gap]
      [14.6, 1.2, 0.9, 0.78], [15.2, 1.75, 1.35, 0.8], [17, 2.05, 1.6, 0.82], [20, 1.95, 1.55, 0.8],
    ];
    for (const sign of [-1, 1]) {
      welder.skin(rings.map(([far, wide, high, gap]) => {
        const corner = high * 0.36;
        return [
          [sign * gap, -high, far], [sign * (wide - corner), -high, far], [sign * wide, corner - high, far], [sign * wide, high - corner, far], [sign * (wide - corner), high, far], [sign * gap, high, far],
        ];
      }), shell, { isRound: true, sharp: 0.6 });
    }
    // Where the fork closes, and its neck.
    const sides = [8, 12, 18][detail];
    welder.turned([0, 0, 0], [0, 0, 1], [[20, 1.95], [21.4, 1.8], [24, 1.2], [26.5, 0.8], [29, 0.66]], sides, shell);
    welder.turned([0, 0, 0], [0, 0, 1], [[20, 1.95], [19.8, 0.4]], sides, DARK);
    // The shaft in pieces, white and dark by turns, with a rail along it.
    const end = 29 + 47;
    for (let piece = 0; piece < 12; piece += 1) {
      const from = 29 + (piece * 47) / 12;
      let look = shell;
      let thick = 0.6;
      if (piece % 3 === 1) {
        look = FRAME;
        thick = 0.52;
      }
      welder.turned([0, 0, from], [0, 0, 1], [[0, thick * 0.86], [0.1, thick], [3.7, thick], [3.9, thick * 0.86]], Math.max(6, sides - 4), look);
    }
    welder.turned([0, 0, end], [0, 0, 1], [[0, 0.52], [0.8, 0.44], [0.9, 0.01]], Math.max(6, sides - 4), GREY);
    welder.bar([0, 0.72, 30], [0, 0.72, end - 1], 0.12, 0.2, RUST);
    welder.bar([0, -0.72, 30], [0, -0.72, end - 1], 0.12, 0.2, RUST);
    // Pairs of long narrow panels, two and two close together.
    const panel = { colour: [0.03, 0.032, 0.05], kind: KINDS.comb, open: 1 };
    for (let pair = 0; pair < 10; pair += 1) {
      const far = 32.4 + pair * 4.5 + (pair % 2) * -0.6;
      for (const sign of [-1, 1]) {
        welder.bar([sign * 0.5, 0, far], [sign * 1.7, 0, far], 0.2, 0.2, FRAME);
        welder.quad([sign * 1.6, 0, far - 0.62], [sign * 12.2, 0, far - 0.62], [sign * 12.2, 0, far + 0.62], [sign * 1.6, 0, far + 0.62], panel, [[0, 0], [10.6, 0], [10.6, 1.24], [0, 1.24]]);
        if (detail > 0) {
          welder.bar([sign * 1.6, -0.07, far - 0.62], [sign * 12.2, -0.07, far - 0.62], 0.07, 0.12, { colour: [0.4, 0.33, 0.12], kind: KINDS.steel, open: 1 });
          welder.bar([sign * 1.6, -0.07, far + 0.62], [sign * 12.2, -0.07, far + 0.62], 0.07, 0.12, { colour: [0.4, 0.33, 0.12], kind: KINDS.steel, open: 1 });
          welder.box([sign * 0.8, 0.6, far + 0.9], [0.4, 0.5, 0.4], GREY);
        }
      }
    }
  });
  return [47, 72].map((far) => {
    return add(add(foot, along, far), above, 1);
  });
}

// All arms. Returns where their red lamps are.
export function buildBooms(welder) {
  return BOOMS.flatMap((boom) => {
    return buildBoom(welder, boom);
  });
}

// The dark heart of the station, behind the hangar and inside the ring.
export function buildHub(welder) {
  const { detail } = welder;
  const [middleX, middleY] = HUB.middle;
  const outline = [
    [-52, -52], [52, -52], [78, -30], [86, -8], [44, 62], [30, 70], [-30, 70], [-44, 62], [-86, -8], [-78, -30],
  ].map(([x, y]) => {
    return [middleX + x, middleY + y];
  });
  const plate = { colour: [0.27, 0.28, 0.33], kind: KINDS.hull, open: 1 };
  const middle = (HUB.front + HUB.back) / 2;
  const rows = [
    [HUB.front, 0.82], [HUB.front - 6, 1], [middle + 5, 1], [middle + 4, 0.95], [middle - 4, 0.95], [middle - 5, 1], [HUB.back + 6, 1], [HUB.back, 0.82],
  ].map(([z, share]) => {
    return outline.map(([x, y]) => {
      return [middleX + (x - middleX) * share, middleY + (y - middleY) * share, z];
    });
  });
  welder.skin(rows, plate, { isRound: true });
  for (const [z, bulge] of [[HUB.front, 5], [HUB.back, -5]]) {
    cap(welder, outline.map(([x, y]) => {
      return [middleX + (x - middleX) * 0.82, middleY + (y - middleY) * 0.82];
    }), z, bulge, plate);
  }
  // Ribs over its sides, and lit windows here and there.
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % outline.length];
    const count = Math.max(1, Math.round(Math.hypot(next[0] - corner[0], next[1] - corner[1]) / [30, 18, 12][detail]));
    for (let rib = 0; rib < count; rib += 1) {
      const share = rib / count;
      const x = corner[0] + (next[0] - corner[0]) * share;
      const y = corner[1] + (next[1] - corner[1]) * share;
      welder.bar([x, y, HUB.front - 5], [x, y, HUB.back + 5], 1.5, 1.5, DARK, { hasEnds: true });
      if (chanceAt(index, rib, 5) > 0.2) {
        const out = unitOf([x - middleX, y - middleY, 0]);
        welder.box([x + out[0], y + out[1], middle + chanceAt(index, rib, 8) * 14 - 7], [0.5, 0.5, 3], lampLook([0.66, 0.82, 1], 0.3));
      }
    }
  });
  // Mouldings and boxes on the front, which one sees behind the hull.
  for (let index = 0; index < [14, 40, 150][detail]; index += 1) {
    const x = middleX + (chanceAt(index, 1, 6) - 0.5) * 112;
    const y = middleY - 34 + chanceAt(index, 2, 6) * 76;
    const wide = 2 + chanceAt(index, 3, 6) * 9;
    const high = 1.5 + chanceAt(index, 4, 6) * 5;
    welder.box([x, y, HUB.front + 3.4], [wide, high, 3 + chanceAt(index, 5, 6) * 4], plate, "back");
    if (index % 5 === 0) {
      welder.box([x, y + high * 0.3, HUB.front + 7.5], [wide * 0.6, 0.22, 0.3], lampLook([0.7, 0.86, 1], 0.18 + chanceAt(index, 6, 6) * 0.2));
    }
  }
}
