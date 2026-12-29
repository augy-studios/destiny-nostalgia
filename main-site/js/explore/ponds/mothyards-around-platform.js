// Explore: the long edge of the launch platform at the Mothyards, seen from the
// field, and the rust shed that stands before it (see mothyards-around.js).
//
// From the top: a rim of rust-pink concrete that hangs over, with green on it and a
// thin rail; a deep dark recess; two long fat pipes with straps in that; and a pale
// stained foot with gaps. Tall rust-clad piers stand at its corners.

import { fractalNoise } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";
import { PLATFORM_EDGE, PLATFORM_TOP, SHED } from "./mothyards-around-plan.js";

const SEED = 7730;
// Sun-bleached and rust-stained (c), after the picture of the real one: a cream foot
// and a rust-pink rim. A tint holds 1.5 at most.
const FOOT = { kind: KIND.concrete, a: 0.3, c: 0.75, tint: [1.5, 1.2, 1] };
const RIM = { kind: KIND.concrete, a: 0.3, c: 1, tint: [1.42, 0.9, 0.74] };
const RIM_TOP = { kind: KIND.concrete, a: 0.4, b: 0.9, c: 0.8, tint: [1.36, 0.94, 0.8] };
const DECK = { kind: KIND.concrete, a: 0.6, b: 1, tint: [0.82, 0.76, 0.7] };
const HOLLOW = { kind: KIND.concrete, a: 1, tint: [0.2, 0.18, 0.17] };
const PIPE = { kind: KIND.metal, a: 0.3, tint: [1.05, 0.94, 0.86] };
const CREAM = { kind: KIND.metal, a: 0.16, c: 0.12, tint: [1.44, 1.2, 1.02] };
const RUST = { kind: KIND.metal, a: 0.75, tint: [0.95, 0.72, 0.62] };
const CLAD = { kind: KIND.metal, a: 0.55, c: 1, tint: [1.3, 1.05, 0.92] };
const DARK = { kind: KIND.metal, a: 0.7, tint: [0.26, 0.23, 0.22] };
const SHEETS = { kind: KIND.corrugated, a: 0.7, c: 1, tint: [2, 1.84, 1.74] };

// The heights of its layers, from the soil at its foot.
const SOIL = 11.6;
const HIGH = PLATFORM_TOP - SOIL;

// How fine it is, by quality.
function detailFor(quality) {
  if (quality === "low") {
    return { sides: 6, panel: 14, isPoor: true };
  }
  if (quality === "medium") {
    return { sides: 10, panel: 5.6, isPoor: false };
  }
  return { sides: 16, panel: 4.6, isPoor: false };
}

// One straight stretch, `long` metres; +x runs along it and -z looks out.
function addStretch(yard, random, detail, long, number) {
  const count = Math.max(1, Math.round(long / detail.panel));
  const step = long / count;
  // The dark back of the recess, and the foot in panels with gaps between some.
  yard.box([long, HIGH + 1.4, 0.4], [long / 2, -2, 3.4], HOLLOW);
  for (let index = 0; index < count; index += 1) {
    const across = (index + 0.5) * step;
    const pick = fractalNoise(index * 2.7 + number * 13, 3, SEED, 1);
    if (pick < 0.36 && !detail.isPoor) {
      // A gap: one looks in between two short walls.
      yard.box([0.3, 4.4, 3], [across - step / 2 + 0.3, -2, 1.7], FOOT);
      yard.box([step, 0.5, 2.6], [across, 2, 1.7], FOOT);
      if (index % 2 === 0) {
        yard.within([across, 0, -0.3], [0, -0.5, 0], function leaning() {
          yard.box([step * 0.42, 2.8, 0.24], [0, -0.5, 0], FOOT, 0.05);
        });
      }
    } else {
      const lean = (pick - 0.5) * 0.05;
      yard.box([step - 0.14, 4.5, 3.4], [across, -2, 1.7 + lean * 4], FOOT, 0, lean);
      if (pick > 0.6 && !detail.isPoor) {
        // A slanting slab leans against it.
        yard.within([across - step * 0.2, 0, -0.75], [0, 0.26, 0], function slab() {
          yard.box([step * 0.3, 2.9, 0.3], [0, -0.7, 0], FOOT);
        });
      }
    }
    // The rim: panels that hang over, each a little out of line.
    const sag = (fractalNoise(index * 0.8 + number * 7, 9, SEED + 1, 2) - 0.5) * 0.14;
    yard.box([step - 0.06, 2.1, 5.2], [across, 5.7 + sag, 1.2], RIM, 0, 0.01);
    yard.box([step, 0.46, 0.6], [across, 5.4 + sag, -1], RUST);
    yard.box([step - 0.04, 0.5, 1.1], [across, HIGH - 0.6 + sag, -1.5], RIM_TOP);
    if (!detail.isPoor) {
      // Brackets under the overhang, and the rail's posts.
      yard.box([0.4, 0.9, 3.6], [across - step / 2 + 0.2, 4.7, 1.2], DARK);
      yard.beam([across, HIGH - 0.2, -1.2], [across, HIGH + 1, -1.2], 0.07, RUST);
    }
  }
  yard.face([[0, HIGH - 0.05, -1.1], [long, HIGH - 0.05, -1.1], [long, HIGH - 0.05, 21], [0, HIGH - 0.05, 21]], DECK);
  if (!detail.isPoor) {
    for (const level of [HIGH + 0.45, HIGH + 1]) {
      yard.beam([0, level, -1.2], [long, level, -1.2], 0.06, RUST);
    }
  }
  // Two long pipes in the recess; one leaves off where a pier stands.
  for (const pipe of [[3.5, 0.95, 0.86], [4.9, 1.9, 0.62]]) {
    yard.pipe([0, pipe[0], pipe[1]], [long, pipe[0], pipe[1]], pipe[2], pipe[2], detail.sides, PIPE);
    let straps = Math.round(long / 7.4);
    if (detail.isPoor) {
      straps = 1;
    }
    for (let strap = 0; strap < straps; strap += 1) {
      const across = (strap + 0.3 + 0.3 * random()) * long / straps;
      yard.pipe([across - 0.2, pipe[0], pipe[1]], [across + 0.2, pipe[0], pipe[1]], pipe[2] * 1.1, pipe[2] * 1.1, detail.sides, RUST, { startCap: true, endCap: true });
    }
  }
}

// A tall pier clad in rust sheets with pipes up its corners; higher than the rim.
function addPier(yard, detail, turn, wide) {
  yard.within([0, 0, 0], [turn, 0, 0], function pier() {
    yard.box([wide, HIGH + 5, wide], [0, -2.4, 0.4], CLAD);
    for (const level of [3.4, HIGH + 1.2, HIGH + 2.5]) {
      yard.box([wide + 0.36, 0.34, wide + 0.36], [0, level, 0.4], RUST);
    }
    yard.box([wide + 0.5, 0.4, wide + 0.5], [0, HIGH + 2.6, 0.4], DARK);
    if (detail.isPoor) {
      return;
    }
    for (const side of [-1, 1]) {
      yard.pipe([side * wide * 0.32, -1, -wide / 2 + 0.2], [side * wide * 0.32, HIGH + 2, -wide / 2 + 0.2], 0.17, 0.17, 7, RUST);
      yard.beam([side * (wide / 2 + 0.03), -1, -wide / 2 + 0.37], [side * (wide / 2 + 0.03), HIGH + 2.4, -wide / 2 + 0.37], 0.22, DARK);
    }
    yard.beam([0, -1, -wide / 2 + 0.36], [0, HIGH + 2.4, -wide / 2 + 0.36], 0.12, DARK);
  });
}

// The fat cream pipe with rust bands that comes out of a block and bends down into
// the soil.
function addBentPipe(yard, detail) {
  yard.box([6, 4.6, 5], [0, -1.4, -1.4], FOOT, 0, 0, 0);
  const bends = [[0, 5.4, 2], [0, 5.3, -2.2], [0, 4.7, -4.4], [0, 3.4, -6.2], [0, 0.6, -8.3], [0, -1.8, -10]];
  const radius = 1.95;
  const rings = [];
  const sides = detail.sides + 4;
  bends.forEach(function ringAt(place, index) {
    const next = bends[Math.min(bends.length - 1, index + 1)];
    const back = bends[Math.max(0, index - 1)];
    const long = Math.hypot(next[1] - back[1], next[2] - back[2]);
    const upY = -(next[2] - back[2]) / long;
    const upZ = (next[1] - back[1]) / long;
    const ring = [];
    for (let side = 0; side < sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      ring.push([Math.cos(angle) * radius, place[1] + Math.sin(angle) * radius * upY, place[2] + Math.sin(angle) * radius * upZ]);
    }
    rings.push(ring);
  });
  yard.loft(rings, CREAM);
  for (const band of [[2, 0.1], [3, 0.35], [4, 0.1]]) {
    for (const shift of [0, 0.13]) {
      const ring = [0, 0.09].map(function wide(more) {
        return rings[band[0]].map(function out(place, side) {
          const share = band[1] + shift + more;
          const far = rings[band[0] + 1][side];
          const middle = [0, 1, 2].map(function between(axis) {
            return bends[band[0]][axis] + (bends[band[0] + 1][axis] - bends[band[0]][axis]) * share;
          });
          return [0, 1, 2].map(function between(axis) {
            const own = place[axis] + (far[axis] - place[axis]) * share;
            return middle[axis] + (own - middle[axis]) * 1.045;
          });
        });
      });
      yard.loft(ring, RUST);
    }
  }
}

// The whole edge, corner by corner.
export async function addPlatform(yard, random, quality, breathe) {
  const detail = detailFor(quality);
  for (let index = 0; index < PLATFORM_EDGE.length - 1; index += 1) {
    const from = PLATFORM_EDGE[index];
    const to = PLATFORM_EDGE[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const turn = -Math.atan2(to[1] - from[1], to[0] - from[0]);
    yard.within([from[0], SOIL, from[1]], [turn, 0, 0], function stretch() {
      addStretch(yard, random, detail, long, index);
      if (index === 2) {
        // The long side towards the field: piers, a roller door, the cream pipe.
        for (const across of [58, 118]) {
          yard.within([across, 0, -0.6], [0, 0, 0], function own() {
            addPier(yard, detail, 0, 5.2);
          });
        }
        yard.box([7.4, 5.4, 0.5], [142, -0.4, -0.35], DARK);
        yard.box([6.4, 4.7, 0.2], [142, -0.4, -0.66], { kind: KIND.corrugated, a: 0.9, tint: [0.72, 0.6, 0.56] });
        yard.within([104, 0, -0.4], [0.5, 0, 0], function bent() {
          addBentPipe(yard, detail);
        });
        yard.within([22, 0, -0.4], [-0.3, 0, 0], function bent() {
          addBentPipe(yard, detail);
        });
      }
    });
    yard.within([from[0], SOIL, from[1]], [turn + 0.35, 0, 0], function corner() {
      addPier(yard, detail, 0, 6.4);
    });
    await breathe();
  }
}

// The rust shed: a low box of upright ribbed sheets, a flat roof of dark rust ribs
// inside a broad rounded rim, an open doorway to the field, and boxes on the roof.
export function addShed(yard, quality, foot, floors) {
  const detail = detailFor(quality);
  yard.within([SHED.x, foot, SHED.z], [SHED.turn, 0, 0], function shed() {
    const halfWide = 6.8;
    const halfDeep = 4.6;
    const high = 4;
    // Its outline, rounded at the corners.
    function outlineAt(grow, round) {
      const outline = [];
      let steps = 5;
      if (detail.isPoor) {
        steps = 2;
      }
      for (const corner of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
        for (let step = 0; step <= steps; step += 1) {
          const angle = (corner[2] + step / steps) * Math.PI / 2;
          outline.push([corner[0] * (halfWide + grow - round) + Math.cos(angle) * round, corner[1] * (halfDeep + grow - round) + Math.sin(angle) * round]);
        }
      }
      return outline;
    }
    function lift(outline, height) {
      return outline.map(function put(place) {
        return [place[0], height, place[1]];
      });
    }
    // Walls in two rows of sheets, with a doorway to the field.
    const walls = [
      [-halfWide, halfDeep, halfWide, halfDeep], [halfWide, halfDeep, halfWide, -halfDeep], [-halfWide, -halfDeep, -halfWide, halfDeep],
      [halfWide, -halfDeep, 1.6, -halfDeep], [-1.8, -halfDeep, -halfWide, -halfDeep],
    ];
    for (const wall of walls) {
      const long = Math.hypot(wall[2] - wall[0], wall[3] - wall[1]);
      const turn = -Math.atan2(wall[3] - wall[1], wall[2] - wall[0]);
      const middle = [(wall[0] + wall[2]) / 2, 0, (wall[1] + wall[3]) / 2];
      yard.box([long, 2.2, 0.12], [middle[0], -0.5, middle[2]], SHEETS, turn);
      yard.box([long, 2.4, 0.16], [middle[0], 1.65, middle[2]], SHEETS, turn);
      yard.box([long, 0.1, 0.24], [middle[0], 1.6, middle[2]], RUST, turn);
      yard.box([long, 0.36, 0.3], [middle[0], -0.45, middle[2]], FOOT, turn);
    }
    yard.box([3.6, 1, 0.14], [-0.1, 3, -halfDeep], SHEETS);
    for (const across of [-1.8, 1.6]) {
      yard.box([0.24, 3.4, 0.36], [across, -0.4, -halfDeep], DARK);
    }
    yard.box([halfWide * 2 - 0.4, 0.06, halfDeep * 2 - 0.4], [0, 0.02, 0], HOLLOW);
    yard.box([1.6, 1, 1.1], [3.6, 0.05, 1.4], RUST, 0.3);
    // The roof: a dark sheet, ribs over it, and the rounded rim round it.
    yard.prism(outlineAt(0.7, 1.5), high - 0.36, high, DARK, { kind: KIND.metal, a: 0.85, tint: [0.42, 0.26, 0.24] });
    const profile = [[0.55, high - 0.45], [0.98, high - 0.4], [1.1, high - 0.05], [1, high + 0.3], [0.6, high + 0.42], [0.2, high + 0.34], [0.08, high + 0.02]];
    yard.loft(profile.map(function ring(row) {
      return lift(outlineAt(row[0], 1.6 + row[0] * 0.6), row[1]);
    }), { kind: KIND.metal, a: 0.55, tint: [1.4, 0.96, 0.82] });
    let ribs = 30;
    if (detail.isPoor) {
      ribs = 7;
    }
    for (let rib = 0; rib < ribs; rib += 1) {
      const across = -halfWide - 0.1 + (rib + 0.5) * (halfWide * 2 + 0.2) / ribs;
      yard.box([0.2, 0.15, halfDeep * 2 - 0.1], [across, high + 0.02, 0], { kind: KIND.metal, a: 0.7, tint: [0.8, 0.46, 0.4] });
    }
    for (const box of [[-3.6, 2.4, 2.6, 0.9, 1.6], [-0.2, 2.5, 2.8, 1.05, 1.5], [4.4, 1.8, 1.4, 0.7, 1.3]]) {
      yard.box([box[2], box[3], box[4]], [box[0], high + 0.16, box[1]], { kind: KIND.metal, a: 0.55, tint: [1, 0.72, 0.6] }, 0.04);
      yard.box([box[2] * 0.7, box[3] * 0.6, 0.06], [box[0], high + 0.16 + box[3] * 0.2, box[1] - box[4] / 2 - 0.05], DARK, 0.04);
      yard.box([box[2] + 0.14, 0.1, box[4] + 0.14], [box[0], high + 0.16 + box[3], box[1]], RUST, 0.04);
    }
    const roof = yard.worldOf([0, high + 0.4, 0]);
    floors.push({ x: roof[0], z: roof[2], turn: SHED.turn, halfWide: halfWide + 0.9, halfDeep: halfDeep + 0.9, top: roof[1], isRound: false });
  });
}
