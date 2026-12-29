// Explore: the teal stairs on the way from the Hangar to the Courtyard in the Tower of
// Destiny 2: open steps in green light between stained walls with bent pipes, a frame of
// steel at each end, and the dark place under a slanted roof where the road begins.
import { COVER, RISES, TEAL } from "./tower-two-climb-plan.js";
import { chanceAt } from "./tower-two-welder.js";
import { PAINTS, flatRing, girder, look, lump, patch, pipes, plane, slab } from "./tower-two-parts.js";
import { face, flight, litFrame, stepLamps, tubeRail, wallPipes } from "./tower-two-climb-parts.js";

const IN = 0.05;
const { left, back, front, sill } = TEAL;
const STAINED = look("plaster", [0.44, 0.6, 0.54], IN);
const DARK = look("steel", [0.13, 0.18, 0.18], IN);
const STEEL = look("steel", [0.4, 0.5, 0.49], IN);
const YELLOW = look("steel", [0.72, 0.68, 0.14], 0.12);
const PLATE = look("deck", [0.3, 0.38, 0.38], IN);
const TOP = 3.1;

// The height of the slope under the stairs, or over them, at this x.
function slopeAt(x) {
  const share = (x - left) / (sill[0] - left);
  return RISES.cover + (RISES.sill - RISES.cover) * Math.min(Math.max(share, 0), 1);
}

// The stairs between their two walls.
export function buildTealStairs(w) {
  const shine = [];
  const middle = (back + front) / 2;
  const [foot, end] = [sill[0], sill[1]];
  const long = foot - left;
  flight(w, [left, RISES.cover, middle], [1, 0], {
    long, wide: front - back - 0.3, drop: RISES.cover - RISES.sill, count: 14,
    tread: look("grate", [0.5, 0.58, 0.57], IN), nose: look("steel", [0.56, 0.66, 0.64], IN), beam: STEEL, marks: YELLOW,
  });
  // A plate in the light under them, so that it shines through between the steps.
  w.quad([left, RISES.cover - 1.5, front], [foot, RISES.sill - 1.3, front], [foot, RISES.sill - 1.3, back], [left, RISES.cover - 1.5, back], look("plates", [0.36, 0.56, 0.5], IN), [[0, 0], [long, 0], [long, 6], [0, 6]]);
  w.quad([left, RISES.cover - 1.5, back], [left, RISES.cover - 1.5, front], [left, RISES.cover, front], [left, RISES.cover, back], DARK);
  w.quad([foot, RISES.sill - 1.3, back], [foot, RISES.sill - 1.3, front], [foot, RISES.sill, front], [foot, RISES.sill, back], DARK);
  slab(w, foot, end, back, front, RISES.sill, PLATE);
  for (const z of [middle - 1.6, middle + 1.6]) {
    slab(w, foot, end, z - 0.09, z + 0.09, RISES.sill + 0.02, YELLOW);
  }
  // The walls: stained up to a slanted ledge, dark and deeper above it.
  const walls = [plane([left, 0, back], [1, 0]), plane([end, 0, front], [-1, 0])];
  walls.forEach((on, index) => {
    const uAt = (x) => {
      if (index === 0) {
        return x - left;
      }
      return end - x;
    };
    const ledge = (x) => {
      return slopeAt(x) + 3.1;
    };
    const [one, two] = [uAt(left), uAt(foot)];
    face(w, on, [[one, RISES.cover - 1.5], [two, RISES.sill - 1.3], [two, ledge(foot)], [one, ledge(left)]], STAINED);
    face(w, on, [[two, RISES.sill], [uAt(end), RISES.sill], [uAt(end), ledge(foot)], [two, ledge(foot)]], STAINED);
    // The ledge and the recess behind it.
    for (const [from, to] of [[left, foot], [foot, end]]) {
      w.quad(on(uAt(from), ledge(from), 0), on(uAt(to), ledge(to), 0), on(uAt(to), ledge(to), -0.9), on(uAt(from), ledge(from), -0.9), DARK);
      face(w, on, [[uAt(from), ledge(from)], [uAt(to), ledge(to)], [uAt(to), TOP], [uAt(from), TOP]], look("steel", [0.07, 0.1, 0.1], 0.02), -0.9);
      w.bar(on(uAt(from), ledge(from), 0.04), on(uAt(to), ledge(to), 0.04), 0.14, 0.18, STEEL);
    }
    w.bar(on(uAt(left + 0.8), ledge(left) + 0.5, -0.5), on(uAt(foot), ledge(foot) + 0.8, -0.5), 0.36, 0.36, DARK);
  });
  // Pipes: three in an S on the north wall, more that come down on the south wall.
  const pale = look("steel", [0.5, 0.66, 0.6], IN);
  wallPipes(w, walls[0], [[0.3, 0.6], [2.4, -0.7], [3.6, -1.1], [4.4, -2.1], [7.4, -2.5]], [2, 3, 4][w.detail], 0.09, pale, { apart: [0, 0.27], d: 0.18 });
  wallPipes(w, walls[1], [[0.6, -1], [2.6, -1], [3.2, -1.5], [3.2, -3]], 3, 0.09, pale, { apart: [0.26, 0.2], d: 0.18 });
  wallPipes(w, walls[1], [[6.4, 0.6], [6.4, -0.5]], 3, 0.08, pale, { apart: [0.26, 0], d: 0.18 });
  // A cluster of round valves high on the north wall.
  for (const [u, v] of [[4.9, 0.1], [5.4, 0.4], [5.3, -0.3]]) {
    w.turned(walls[0](u, v, 0.02), [0, 0, 1], [[0, 0.26], [0.12, 0.26], [0.13, 0.16], [0.26, 0.16], [0.27, 0.02]], [7, 11, 17][w.detail], pale);
  }
  // Rails, small lamps beside the steps, and the frames at both ends.
  for (const z of [back + 0.36, front - 0.36]) {
    tubeRail(w, [foot, RISES.sill, z], [left + 0.3, RISES.cover - 0.1, z], YELLOW, { each: 3 });
    shine.push(...stepLamps(w, [foot, RISES.sill, z], [left, RISES.cover, z], 3));
  }
  shine.push(...litFrame(w, left - 0.25, [back + 0.02, front - 0.02], RISES.cover, 4.3, STEEL, 1));
  shine.push(...litFrame(w, end - 0.25, [back + 0.02, front - 0.02], RISES.sill, 4.6, look("steel", [0.42, 0.44, 0.5], 0.14), 1));
  patch(w, plane([left - 0.2, 0, back], [0, 1]), [0, front - back, RISES.cover + 4.7, TOP], DARK);
  patch(w, plane([end - 0.2, 0, back], [0, 1]), [0, front - back, RISES.sill + 5, TOP], DARK);
  // The ceiling: padded plates that go up with the stairs, with a beam at both edges.
  const roofAt = (x) => {
    return slopeAt(x) + 4.9;
  };
  w.quad([left, roofAt(left) - 0.2, back - 0.9], [foot, roofAt(foot) - 0.2, back - 0.9], [foot, roofAt(foot) - 0.2, front + 0.9], [left, roofAt(left) - 0.2, front + 0.9], look("quilt", [0.52, 0.68, 0.62], IN), [[0, 0], [long, 0], [long, 7.8], [0, 7.8]]);
  slab(w, foot, end, back - 0.9, front + 0.9, roofAt(foot) - 0.2, look("quilt", [0.52, 0.68, 0.62], IN));
  for (const x of [left + 0.4, foot]) {
    w.box([x, roofAt(x) - 0.35, middle], [0.4, 0.3, front - back + 1.7], STEEL, "top");
  }
  return shine;
}

// The road over the dark floor: from the stairs aslant to the opening. Its height follows
// the floor, which falls a little to the east.
function floorUnder(x) {
  return RISES.edge + ((RISES.cover - RISES.edge) * (x - COVER.left)) / (COVER.right - COVER.left);
}

// The dark place at the head of the stairs, open to the west.
export function buildCover(w) {
  const shine = [];
  const { right, back: north, front: south, top, opening } = COVER;
  const west = COVER.left;
  const at = (x, z, lift = 0) => {
    return [x, floorUnder(x) + lift, z];
  };
  w.quad(at(west, south), at(right, south), at(right, north), at(west, north), look("deck", [0.3, 0.33, 0.35], 0.2), [[west, south], [right, south], [right, north], [west, north]]);
  const ochre = look("deck", [0.6, 0.42, 0.13], 0.5);
  const pale = look("deck", [0.62, 0.62, 0.6], 0.5);
  // The road is cut into strips along x, each a little farther south.
  const parts = [2, 5, 9][w.detail];
  const middleAt = (share) => {
    const soft = share * share * (3 - 2 * share);
    return -13 - 10 * soft;
  };
  for (let index = 0; index < parts; index += 1) {
    const [from, to] = [index / parts, (index + 1) / parts].map((share) => {
      return { x: west + (right - west - 0.4) * share, z: middleAt(share), half: 2.6 };
    });
    const strip = (low, high, paint) => {
      const corner = ({ x, z, half }, edge) => {
        return at(x, z + half * edge, 0.03);
      };
      const places = [corner(from, high), corner(to, high), corner(to, low), corner(from, low)];
      w.quad(...places, paint, places.map(([x, , z]) => {
        return [x, z];
      }));
    };
    strip(-0.86, 0.86, ochre);
    strip(0.86, 1.1, pale);
    strip(-1.1, -0.86, pale);
  }
  // Its walls. The one in the west is open under an edge that rises to the north.
  const dark = look("plates", [0.27, 0.3, 0.33], 0.12);
  const panel = look("panel", [0.24, 0.26, 0.28], 0.1);
  patch(w, plane([west, 0, north], [1, 0]), [0, right - west, RISES.cover, top], panel);
  patch(w, plane([right, 0, south], [-1, 0]), [0, right - west, RISES.cover, top], panel);
  const east = plane([right, 0, north], [0, 1]);
  patch(w, east, [0, back - north, RISES.cover, top], dark);
  patch(w, east, [front - north, south - north, RISES.cover, top], dark);
  patch(w, east, [back - north, front - north, RISES.cover + 4.7, top], dark);
  const on = plane([west, 0, 0], [0, 1]);
  const [far, near] = opening;
  const [low, high] = [1.3, 4.3];
  patch(w, on, [north, far, RISES.cover, top], dark);
  patch(w, on, [near, south, RISES.cover, top], dark);
  face(w, on, [[far, high], [near, low], [near, top], [far, top]], dark);
  // A thick edge round the opening.
  const edge = look("steel", [0.46, 0.48, 0.52], 0.5);
  w.bar([west, high, far], [west, low, near], 0.5, 0.4, edge, { hasEnds: true });
  for (const [z, head] of [[far, high], [near, low]]) {
    w.bar([west, RISES.edge, z], [west, head, z], 0.5, 0.36, edge, { up: [0, 0, 1] });
  }
  // The roof slopes down to the south: plates on girders, with pipes in long bends.
  const roof = (z, lift = 0) => {
    return low + 0.6 + ((high - low) * (near - z)) / (near - far) + lift;
  };
  const roofEnd = far - 0.4;
  w.quad([west, roof(south), south], [right, roof(south), south], [right, roof(roofEnd), roofEnd], [west, roof(roofEnd), roofEnd], look("plates", [0.3, 0.33, 0.36], 0.14), [[0, 0], [10, 0], [10, 14], [0, 14]]);
  slab(w, west, right, north, roofEnd, roof(roofEnd), look("plates", [0.24, 0.27, 0.3], 0.08));
  for (const x of [41.6, 45, 48.4]) {
    girder(w, [x, roof(south, -0.25), south], [x, roof(roofEnd, -0.25), roofEnd], 0.4, look("steel", [0.3, 0.33, 0.35], 0.12));
  }
  const pipe = look("steel", [0.46, 0.5, 0.5], 0.14);
  pipes(w, [[43, roof(-7, -0.5), -7], [43, roof(-12, -0.5), -12], [46.6, roof(-15, -0.5), -15], [46.6, roof(roofEnd, -0.5), roofEnd], [46.6, roof(roofEnd, -0.5), -21.6], [49.6, roof(roofEnd, -0.5), -24.4]], [2, 3, 3][w.detail], 0.13, pipe, [1, 0, 0]);
  // On the south side stands a wall of white slats, and a rail runs before it.
  const slats = [5, 9, 14][w.detail];
  for (let index = 0; index < slats; index += 1) {
    const x = west + 0.7 + (index * 8.6) / slats;
    w.box([x, RISES.cover + 1.4, south - 0.12], [0.3, 2.8, 0.1], look("steel", [0.56, 0.58, 0.62], 0.3), "bottom");
  }
  w.bar([west + 0.6, RISES.cover + 0.2, south - 0.24], [west + 9, RISES.cover + 2.6, south - 0.24], 0.14, 0.1, edge);
  const rail = look("steel", [0.34, 0.35, 0.38], 0.3);
  tubeRail(w, at(west + 0.3, -9.2), at(west + 6, -9.2), rail, { each: 3 });
  // Dark plates, drums and a crate in the corner beside the stairs.
  const black = PAINTS.black(0.1);
  for (let index = 0; index < 6; index += 1) {
    const size = 0.8 + 0.8 * chanceAt(index, 1, 671);
    w.box([48.4 - (index % 3) * 1.5, floorUnder(46) + size / 2, -28.2 + Math.floor(index / 3) * 1.2], [1.2, size, 1], [DARK, black, look("steel", [0.2, 0.3, 0.32], 0.1)][index % 3], "bottom");
  }
  flatRing(w, [43.6, floorUnder(43.6) + 0.06, -25.6], 0.1, 0.62, 0, Math.PI * 2, [10, 14, 20][w.detail], PAINTS.dark(0.2));
  lump(w, east, [front - north + 0.6, front - north + 1.4, RISES.cover + 1.6, RISES.cover + 2.8], 0, 0.08, look("lamp", [1, 0.44, 0.14], 0.4));
  return shine;
}
