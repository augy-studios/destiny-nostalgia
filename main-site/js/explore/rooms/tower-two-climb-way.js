// Explore: the road in the open between the Courtyard of the Tower of Destiny 2 and the way
// down to the Hangar: a sunny strip of ochre and white between gratings, broad steps under
// the end of the bridge, a slanted pier in white and orange, a blue wall with the sign to
// the Courtyard, and the pale wall over the gap beside it.
import { COVER, OPEN_WAY, RISES } from "./tower-two-climb-plan.js";
import { BRIDGE, LEVELS } from "./tower-two-plan.js";
import { PAINTS, cone, ivy, look, lump, patch, pipes, plane, signOn, slab } from "./tower-two-parts.js";
import { face, flight, tubeRail } from "./tower-two-climb-parts.js";

const { left, right, back, wide: farBack, front, steps, middle } = OPEN_WAY;
const NAVY = look("concrete", [0.1, 0.15, 0.38]);
const WHITE = look("concrete", [0.72, 0.71, 0.71]);
const ORANGE = look("concrete", [0.82, 0.29, 0.1]);
// The bridge's end reaches out over the steps to here.
const ROOF_END = 36;

// How high the road is at this x.
function heightAt(x) {
  return RISES.foot + ((RISES.edge - RISES.foot) * (x - steps)) / (right - steps);
}

// The road, its edges and the steps.
function road(w) {
  const strip = (from, to, near, far, lift, paint) => {
    w.quad([from, heightAt(from) + lift, far], [to, heightAt(to) + lift, far], [to, heightAt(to) + lift, near], [from, heightAt(from) + lift, near], paint, [[from, far], [to, far], [to, near], [from, near]]);
  };
  // The floor follows the slanted wall in the north.
  const wallAt = (x) => {
    return back + ((farBack - back) * (x - left)) / (right - left);
  };
  w.quad([steps, heightAt(steps), front], [right, heightAt(right), front], [right, heightAt(right), farBack], [steps, heightAt(steps), wallAt(steps)], look("deck", [0.42, 0.43, 0.45]), [[steps, front], [right, front], [right, farBack], [steps, wallAt(steps)]]);
  // The steps end at the old line of the wall, with a low block beside them.
  w.quad([steps, RISES.foot - 0.1, wallAt(steps)], [steps, RISES.foot - 0.1, back], [steps, 0.5, back], [steps, 0.5, wallAt(steps)], NAVY);
  w.quad([left, 0.5, back], [steps, 0.5, back], [steps, 0.5, wallAt(steps)], [left, 0.5, back], WHITE);
  w.quad([left, RISES.foot - 0.1, back + 0.02], [steps, RISES.foot - 0.1, back + 0.02], [steps, 0.5, back + 0.02], [left, 0.5, back + 0.02], NAVY);
  const grate = look("grate", [0.56, 0.56, 0.6]);
  strip(steps, right, back + 1.5, middle - 3.2, 0.02, grate);
  strip(steps, right, middle + 3.2, front - 0.2, 0.02, grate);
  strip(steps, right, middle - 2.9, middle + 2.9, 0.02, look("deck", [0.72, 0.71, 0.69]));
  strip(steps, right, middle - 2.24, middle + 2.24, 0.036, look("deck", [0.72, 0.5, 0.16]));
  const edge = look("steel", [0.72, 0.26, 0.12]);
  strip(steps, right, middle + 3.02, middle + 3.14, 0.04, edge);
  strip(steps, right, front - 0.2, front, 0.04, edge);
  // Broad steps with gaps between them, worn yellow in the middle.
  const wide = front - back;
  flight(w, [left, 0, (front + back) / 2], [1, 0], {
    long: steps - left, wide, drop: -RISES.foot, count: 6,
    tread: look("deck", [0.56, 0.42, 0.2]), nose: look("steel", [0.62, 0.52, 0.36]), beam: look("steel", [0.3, 0.3, 0.33], 0.4),
  });
  slab(w, left, steps, back, front, RISES.foot - 0.7, look("concrete", [0.2, 0.2, 0.22], 0.3));
  // What it lies on, over the gap.
  const south = plane([left, 0, front], [1, 0]);
  face(w, south, [[0, RISES.foot - 0.7], [steps - left, RISES.foot - 0.7], [steps - left, RISES.foot], [0, 0]], PAINTS.shade());
  face(w, south, [[0, LEVELS.wall], [right - left, LEVELS.wall], [right - left, RISES.edge - 0.7], [0, RISES.foot - 0.7]], PAINTS.concrete(), -0.8);
  face(w, south, [[steps - left, RISES.foot - 0.7], [right - left, RISES.edge - 0.7], [right - left, RISES.edge], [steps - left, RISES.foot]], PAINTS.shade());
  w.quad([left, RISES.foot - 0.7, front], [right, RISES.edge - 0.7, front], [right, RISES.edge - 0.7, front - 0.8], [left, RISES.foot - 0.7, front - 0.8], PAINTS.shade());
  // Pale rails: along the gap and beside the steps.
  const rail = look("steel", [0.66, 0.67, 0.7]);
  w.railing([[right, heightAt(right), front - 0.1], [steps + 0.2, heightAt(steps), front - 0.1]], rail, { high: 1.1, step: 1.7, bars: 3 });
  tubeRail(w, [steps, RISES.foot, front - 0.24], [left + 0.2, 0, front - 0.24], rail);
  tubeRail(w, [steps, RISES.foot, back + 0.3], [left + 0.2, 0, back + 0.3], rail);
}

// The end of the bridge's deck over the steps, with an orange and white face, ribs and
// pipes under it, and the slanted pier that carries it.
function bridgeEnd(w) {
  const [from, to, near, far] = [left - 0.4, ROOF_END, BRIDGE.back, BRIDGE.front];
  const [low, top] = [BRIDGE.top - 0.7, BRIDGE.top];
  slab(w, left + 0.2, to, near, far, top, look("deck", [0.36, 0.36, 0.38]));
  slab(w, left, to, near, far, low, PAINTS.shade(0.35));
  const dark = PAINTS.dark(0.35);
  for (const x of [31.4, 33, 34.6]) {
    w.box([x, low - 0.24, (back + far) / 2], [0.24, 0.46, far - back], dark, "top");
  }
  for (const z of [-15.4, -11.6]) {
    w.box([(left + to) / 2 + 0.1, low - 0.16, z], [to - left - 0.5, 0.3, 0.3], dark, "top");
  }
  // Its face to the east: cast stone with a white and an orange band, and a rail on top.
  const on = plane([to, 0, near], [0, 1]);
  const wide = far - near;
  lump(w, on, [0, wide + 0.2, low - 0.5, low + 0.3], -0.4, 0.2, WHITE);
  lump(w, on, [0, wide + 0.2, low + 0.26, top + 0.5], -0.38, 0.14, ORANGE);
  lump(w, plane([to, 0, near], [-1, 0]), [0, to - left, low - 0.1, top + 0.3], -0.3, 0.1, ORANGE);
  const south = plane([from + 0.5, 0, far], [1, 0]);
  lump(w, south, [0, to - from - 0.5, low - 0.1, top + 0.4], -0.3, 0.12, ORANGE);
  w.railing([[left + 0.4, top, far - 0.2], [to - 0.3, top, far - 0.2], [to - 0.3, top, near + 0.3], [left + 0.4, top, near + 0.3]], PAINTS.rail(), { high: 1.15, step: 2, bars: 2 });
  pipes(w, [[to + 0.3, low - 0.24, far - 0.6], [to + 0.3, low - 0.24, back + 1]], 2, 0.1, PAINTS.steel(), [0, 1, 0]);
  // The pier stands at the south edge and leans over the road: navy, white, orange, white.
  const outer = front + 0.5;
  const ring = (y) => {
    const lean = Math.max(y + 0.2, 0) * 0.56;
    return [[left + 0.4, y, outer - lean * 0.14], [left + 3.6 + lean * 0.4, y, outer - lean * 0.14], [left + 3.6 + lean * 0.4, y, front - 0.3 - lean], [left + 0.4, y, front - 0.3 - lean]];
  };
  const bands = [[LEVELS.wall, 0.8, NAVY], [0.8, 2, WHITE], [2, 3.9, ORANGE], [3.9, low, WHITE]];
  for (const [one, two, paint] of bands) {
    w.skin([ring(one), ring(two)], paint, { isRound: true, sharp: 0.95 });
  }
  // Loudspeakers and a small lamp on it.
  w.box([left + 4.4, 3.9, front - 1.4], [0.3, 0.5, 0.36], PAINTS.white());
}

// The blue wall north of the road, which runs aslant to the dark place under the roof,
// with its sign and a pale duct that bends over it.
function blueWall(w) {
  const on = plane([left, 0, back], [right - left, farBack - back]);
  const long = Math.hypot(right - left, farBack - back);
  patch(w, on, [0, long, RISES.edge - 0.8, 3.4], NAVY);
  patch(w, on, [0, long, 3.4, 6.1], PAINTS.concrete());
  lump(w, on, [0, long, 3.4, 3.8], 0, 0.36, look("steel", [0.6, 0.6, 0.62]));
  signOn(w, on, [8.2, 10.4, -1.1, 3.3], 0.04, "courtyardWay", [0.1, 0.15, 0.38]);
  for (const u of [4, 7.4, 11.6]) {
    lump(w, on, [u - 0.2, u + 0.2, RISES.edge - 0.8, 3.4], 0, 0.16, look("steel", [0.2, 0.25, 0.44]));
  }
  const sides = [8, 12, 19][w.detail];
  w.pipe([on(9.4, 5.4, -3.4), on(9.4, 6.2, -3.3), on(9.4, 6.6, -2.8), on(9.4, 6.6, -0.4), on(9.4, 6.3, 0.7), on(9.4, 5.4, 1), on(9.2, 4.5, 1), on(8.2, 4.3, 1), on(1.4, 4.3, 1)], 0.5, look("steel", [0.8, 0.79, 0.78]), sides);
  for (const u of [3.4, 6.4]) {
    w.turned(on(u, 4.3, 1), [right - left, 0, farBack - back], [[0, 0.56], [0.12, 0.56]], sides, PAINTS.steel());
  }
  cone(w, on(11, heightAt(38.9), 1), 1);
}

// The gap south of the road: a pale wall of slanted plates with the letter of this level,
// and the sides of what stands round it.
function gap(w) {
  const wall = plane([right, 0, COVER.front + 0.6], [-1, 0]);
  // u 4 is where the upper level steps back.
  patch(w, wall, [4, 10, LEVELS.wall, 2.4], WHITE, 0.02);
  patch(w, wall, [-10, 4, LEVELS.wall, 0], WHITE, 0.02);
  const reach = 2.4;
  for (let index = 0; index < 4; index += 1) {
    const u = 0.5 + index * 2.5;
    const [foot, head] = [LEVELS.wall, 1.6 + 0.4 * (index % 2)];
    w.quad(wall(u, foot, reach), wall(u + 2, foot, reach), wall(u + 2, head, 0.2), wall(u, head, 0.2), look("concrete", [0.78, 0.77, 0.75]));
    for (const side of [u, u + 2]) {
      w.quad(wall(side, foot, 0), wall(side, foot, reach), wall(side, head, 0.2), wall(side, head, 0), WHITE);
    }
    w.quad(wall(u, head, 0), wall(u + 2, head, 0), wall(u + 2, head, 0.2), wall(u, head, 0.2), WHITE);
  }
  // The letter lies on one of the slanted plates.
  const lean = (v) => {
    return reach - ((reach - 0.2) * (v - LEVELS.wall)) / (2 - LEVELS.wall) + 0.03;
  };
  signOn(w, (u, v) => {
    return wall(u, v, lean(v));
  }, [3.05, 4.95, -0.3, 1.7], 0, "letter", [0.78, 0.77, 0.75]);
  lump(w, wall, [4, 10, 2.05, 2.36], 0, 0.14, ORANGE);
  // Below the edge of the Courtyard, and the foot of the dark place in the east.
  patch(w, plane([left, 0, back], [0, 1]), [0, COVER.front + 0.6 - back, LEVELS.wall, -0.002], PAINTS.concrete());
  patch(w, plane([right, 0, back], [0, 1]), [front - back - 0.8, COVER.front + 0.6 - back, LEVELS.wall, RISES.edge], PAINTS.shade());
  w.box([right - 0.3, RISES.edge - 0.35, (front + COVER.opening[1]) / 2], [0.6, 0.7, COVER.opening[1] - front], PAINTS.shade());
  ivy(w, [32, 2.5, COVER.front + 0.4], [35.6, 2.5, COVER.front + 0.4], 1.6, [0, 0, -1], look("leaf", [0.36, 0.48, 0.2]), 681);
  // A rail at the edge of the Courtyard over the gap.
  w.railing([[left - 0.1, 0, front + 0.1], [left - 0.1, 0, COVER.front + 0.4]], PAINTS.rail(), { high: 1.1, step: 1.6 });
}

// All of the road in the open.
export function buildOpenWay(w) {
  road(w);
  bridgeEnd(w);
  blueWall(w);
  gap(w);
  return [];
}
