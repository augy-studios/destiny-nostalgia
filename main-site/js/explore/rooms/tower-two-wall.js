// Explore: what holds the Tower of Destiny 2 up: the near part of the great wall round
// the Last City with its ribs and guns, and the outer walls and roofs of the Bazaar's
// side, the climb to the Hangar and the Hangar itself. The Annex has tower-two-annex-shell.js.
import { ANNEX, OPENING } from "./tower-two-annex-plan.js";
import { HALL_GAP, NORTH_BLOCK } from "./tower-two-annex-shell.js";
import { COVER, HANGAR_AT, OPEN_WAY, RISES, SOUTH_BLOCK, YARD_LOFT } from "./tower-two-climb-plan.js";
import { BALCONY_GATE } from "./tower-two-climb-loft.js";
import { BAZAAR, FOYER, GATE, HANGAR, HANGAR_APRONS, HANGAR_DOOR, HANGAR_LOW, LANE, LEVELS, MONARCHY, WALL } from "./tower-two-plan.js";
import { NEAR_WALL } from "./tower-two-far.js";
import { EAST_WINDOWS } from "./tower-two-hangar.js";
import { doorLine, doorWall, onHangarLevel } from "./tower-two-hangar-parts.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, barrel, girder, holed, look, lump, pane, patch, pipes, plane, slab } from "./tower-two-parts.js";

const TOP = LEVELS.wall;
const GROUND = LEVELS.ground;
const STONE = look("concrete", [0.5, 0.5, 0.51]);
const PALE = look("concrete", [0.6, 0.59, 0.58]);
const DARK = look("concrete", [0.34, 0.35, 0.38]);
const SCALES = [PALE, STONE, DARK, look("concrete", [0.26, 0.28, 0.33]), look("container", [0.4, 0.41, 0.45])];
// Here the wall steps back, so that the Annex can look out over the City.
const NOTCH = { left: -142, right: -90, z: 30.6, low: -64 };
// Its sides run outwards aslant, so that nobody in there sees them in the opening: so far
// they reach to both sides at the edge of the wall.
const FLARE = { left: 16, right: 24 };
// And here its top lies deeper, for the Hangar, and it steps back under the apron. `left`
// is a little beside the edge of the shaft, so that their walls don't meet in one plane.
const PIT = LEVELS.hangar - 2.4;
const PITS = [{ left: 73.8, right: 104, z: 34.6 }, { left: 104, right: 190, z: 31.4 }];
const PIT_LEFT = PITS[0].left;
const PIT_RIGHT = PITS[1].right;

// Where the upper edge of the wall is on the side of the City, and on the other side.
function frontAt(x) {
  const radius = WALL.radius - 34;
  return WALL.z - Math.sqrt(Math.max(radius * radius - x * x, 1));
}

function backAt(x) {
  const radius = WALL.radius + WALL.half;
  return WALL.z - Math.sqrt(Math.max(radius * radius - x * x, 1));
}

// How far the wall reaches out below its edge at this height.
function leanAt(y) {
  return (30 * (TOP - y)) / (TOP - GROUND);
}

// The wall itself, in pieces between ribs.
export function buildNearWall(w) {
  const shine = [];
  const reach = Math.sin(NEAR_WALL) * WALL.radius;
  const edges = [];
  for (let x = -reach; x < NOTCH.left - 20; x += (reach + NOTCH.left) / 11) {
    edges.push(x);
  }
  edges.push(NOTCH.left, NOTCH.right, -62, -34, -8, 18, 44, PIT_LEFT, 104, 133, 162, PIT_RIGHT);
  for (let step = 1; step <= 11; step += 1) {
    edges.push(PIT_RIGHT + ((reach - PIT_RIGHT) * step) / 11);
  }
  for (let index = 0; index < edges.length - 1; index += 1) {
    const [from, to] = [edges[index], edges[index + 1]];
    const isNotch = from === NOTCH.left;
    // The Tower stands on the flat part; further on the top goes up and down.
    let top = TOP;
    const isRaised = from < -190 || from >= PIT_RIGHT;
    if (isRaised) {
      top = TOP + 8 * chanceAt(index, 1, 231) + 1;
    }
    const pit = PITS.find(({ left, right }) => {
      return from >= left && from < right;
    });
    if (pit !== undefined) {
      top = PIT;
    }
    const front = (x, y) => {
      return [x, y, frontAt(x) + leanAt(y)];
    };
    let start = top;
    if (isNotch) {
      const back = NOTCH.z;
      // It is open where the big hall of the Annex looks out.
      holed(w, plane([from, 0, back], [1, 0]), [0, to - from, NOTCH.low, TOP], [[HALL_GAP.left + 1.5 - from, HALL_GAP.right - 1.5 - from, OPENING.low - 0.1, TOP]], STONE);
      recessPlates(w, plane([from, 0, back], [1, 0]), to - from, [NOTCH.low, OPENING.low - 0.6], index);
      w.quad([from, NOTCH.low, back], [to, NOTCH.low, back], front(to, NOTCH.low), front(from, NOTCH.low), DARK);
      for (const [x, out] of [[from, from - FLARE.left], [to, to + FLARE.right]]) {
        w.quad([x, NOTCH.low, back], front(out, NOTCH.low), front(out, TOP), [x, TOP, back], STONE, [[0, NOTCH.low], [24, NOTCH.low], [24, TOP], [0, TOP]]);
        w.quad([x, NOTCH.low, back], front(out, NOTCH.low), front(x, NOTCH.low), front(x, NOTCH.low), DARK);
      }
      for (const [one, two, near] of [[from, HALL_GAP.left, back], [HALL_GAP.left, HALL_GAP.right, HALL_GAP.back], [HALL_GAP.right, to, back]]) {
        w.quad([one, TOP, near], [two, TOP, near], [two, TOP, backAt(two)], [one, TOP, backAt(one)], DARK);
      }
      start = NOTCH.low;
    } else if (pit !== undefined) {
      const { z } = pit;
      const recess = plane([from, 0, z], [1, 0]);
      patch(w, recess, [0, to - from, NOTCH.low, PIT], STONE);
      recessPlates(w, recess, to - from, [NOTCH.low, PIT], index);
      w.quad([from, NOTCH.low, z], [to, NOTCH.low, z], front(to, NOTCH.low), front(from, NOTCH.low), DARK);
      w.quad([from, PIT, z], [to, PIT, z], [to, PIT, backAt(to)], [from, PIT, backAt(from)], DARK, [[from, 0], [to, 0], [to, 80], [from, 80]]);
      start = NOTCH.low;
    } else {
      // Beside the notch the edge begins further on, where its slanted side ends.
      let [near, corner] = [from, [from, top, frontAt(from)]];
      let [last, end] = [to, [to, top, frontAt(to)]];
      if (from === NOTCH.right) {
        [near, corner] = [from + FLARE.right, [from, top, NOTCH.z]];
      }
      if (to === NOTCH.left) {
        [last, end] = [to - FLARE.left, [to, top, NOTCH.z]];
      }
      w.quad([near, top, frontAt(near)], [last, top, frontAt(last)], end, corner, DARK, [[near, 0], [last, 0], [to, 6], [from, 6]]);
      w.quad(corner, end, [to, top, backAt(to)], [from, top, backAt(from)], DARK, [[from, 6], [to, 6], [to, 80], [from, 80]]);
      if (isRaised) {
        for (const x of [from, to]) {
          // At the bay below the apron the bay's own end reaches up to TOP.
          let low = TOP - 1;
          if (x === PIT_RIGHT) {
            low = TOP;
          }
          w.quad([x, low, frontAt(x)], [x, low, backAt(x)], [x, top, backAt(x)], [x, top, frontAt(x)], STONE);
        }
      }
    }
    // Its face in bands: each a little further out, with dark strips between.
    const levels = [start, NOTCH.low, -112, -178, -252, GROUND].filter((level, place) => {
      return place === 0 || level < start - 4;
    });
    for (let band = 0; band < levels.length - 1; band += 1) {
      const [high, low] = [levels[band], levels[band + 1]];
      // Beside the notch the upper band is shorter.
      let [first, last] = [from, to];
      if (band === 0 && from === NOTCH.right) {
        first += FLARE.right;
      }
      if (band === 0 && to === NOTCH.left) {
        last -= FLARE.left;
      }
      w.quad(front(first, low), front(last, low), front(last, high), front(first, high), [STONE, PALE][(index + band) % 2], [[first, low], [last, low], [last, high], [first, high]]);
      const on = (u, v, d = 0) => {
        return add(front(u, v), [0, 0, 1], d);
      };
      const wide = last - first;
      // Slabs stand out from it, like scales, each as broad and as high as it likes, and a
      // gallery with lamps runs below them.
      const slabs = [1, 3, 4][w.detail] + Math.floor([1, 1.6, 1.6][w.detail] * chanceAt(index, band, 239));
      for (let part = 0; part < slabs; part += 1) {
        const left = first + 3 + ((wide - 6) * (part + 0.3 * chanceAt(index, part, band + 230))) / slabs;
        const right = left + ((wide - 6) / slabs) * (0.34 + 0.6 * chanceAt(index, part, band + 240));
        const head = high - 3 - (high - low) * 0.34 * chanceAt(index, part, band + 250);
        const foot = low + 6 + (high - low) * 0.34 * chanceAt(index, part, band + 260);
        lump(w, on, [left, Math.min(right, last - 2), foot, head], 0, 1.4 + 6 * chanceAt(index, part, band + 270) ** 2, SCALES[Math.floor(chanceAt(index, part, band + 280) * SCALES.length)]);
      }
      lump(w, on, [first, last, low + 1, low + 4], 0, 3.4, DARK);
      if (w.detail > 0) {
        for (let lamp = 0; lamp < 3; lamp += 1) {
          const u = first + (wide * (lamp + 0.5)) / 3;
          lump(w, on, [u - 1.6, u + 1.6, low + 2, low + 2.7], 3.4, 3.46, look("lamp", [1, 0.84, 0.6], 0.6));
        }
      }
    }
    // The rib between two pieces, as thick as a house, with a head over the edge.
    for (const x of [from]) {
      if (x > NOTCH.left - 1 && x < PIT_RIGHT) {
        // At the notch a rib begins below its floor.
        let head = start - 6;
        if (x === NOTCH.right) {
          head = NOTCH.low - 6;
        }
        w.bar(front(x, head), front(x, GROUND), 6, 12, PALE, { up: [0, 0, 1] });
        continue;
      }
      const thick = 6 + 6 * chanceAt(index, 7, 290);
      w.bar(add(front(x, top + 1 + 9 * chanceAt(index, 8, 290)), [0, 0, 1], 1), front(x, GROUND), thick, 11 + 8 * chanceAt(index, 9, 290), [PALE, STONE, DARK][index % 3], { up: [0, 0, 1], hasEnds: true });
    }
    // The side of the mountains, straight and dark, with buttresses.
    const behind = (x, y) => {
      return [x, y, backAt(x) - (20 * (TOP - y)) / (TOP - GROUND)];
    };
    const isRoomBehind = (x) => {
      return x > NORTH_BLOCK.left && x < NORTH_BLOCK.right;
    };
    for (const [one, two] of [[from, Math.min(to, Math.max(from, NORTH_BLOCK.left))], [Math.max(from, NORTH_BLOCK.left), Math.min(to, NORTH_BLOCK.right)], [Math.max(from, Math.min(to, NORTH_BLOCK.right)), to]]) {
      if (two - one < 0.01) {
        continue;
      }
      // The rooms of the Annex lie behind the wall here, in a block of their own.
      let upper = top;
      if (isRoomBehind((one + two) / 2)) {
        upper = NORTH_BLOCK.low;
      }
      w.quad(behind(one, GROUND), behind(two, GROUND), behind(two, upper), behind(one, upper), STONE, [[one, GROUND], [two, GROUND], [two, upper], [one, upper]]);
    }
    let ribTop = top;
    if (isRoomBehind(from - 5) || isRoomBehind(from + 5)) {
      ribTop = NORTH_BLOCK.foot + 20;
    }
    w.bar(add(behind(from, ribTop - 3), [0, 0, 1], -1), behind(from, GROUND), 8, 14, DARK, { up: [0, 0, 1], hasEnds: true });
    const other = (u, v, d = 0) => {
      return add(behind(u, v), [0, 0, 1], -d);
    };
    if (w.detail > 0) {
      let head = -30;
      if (ribTop !== top) {
        head = NORTH_BLOCK.foot - 4;
      }
      lump(w, other, [from + 6, to - 5, -150, head], 0, 4, PALE);
      lump(w, other, [from + 4, to - 4, -230, -162], 0, 6, STONE);
    }
    if (isRaised) {
      // Houses, tanks and masts on the wall further on.
      const middle = (from + to) / 2;
      const z = (frontAt(middle) + backAt(middle)) / 2;
      const high = 6 + 16 * chanceAt(index, 4, 280);
      w.box([middle, top + high / 2, z], [18, high, 26], [STONE, PALE, DARK][index % 3], "bottom");
      w.box([middle + 11, top + 3, z - 14], [10, 6, 12], PALE, "bottom");
      if (index % 2 === 0) {
        w.truss([middle - 4, top + high, z], [middle - 4, top + high + 22, z], { wide: 1.6, high: 1.6, bay: [11, 3, 3][w.detail], thick: 0.24, strut: 0.12, look: PAINTS.dark() });
        shine.push([middle - 4, top + high + 23, z, 8, 1, 0.24, 0.14, -0.8]);
      }
    }
  }
  pitSides(w);
  return shine;
}

// Plates, beams and pipes on a wall that steps back, so that it isn't bare. All of them end
// below `high`, where the floor over it begins.
function recessPlates(w, on, wide, [low, high], seed) {
  const count = Math.max(2, Math.round((wide / 9) * [0.6, 1, 1][w.detail]));
  for (let index = 0; index < count; index += 1) {
    const left = (wide * (index + 0.24 * chanceAt(index, seed, 641))) / count + 0.5;
    const right = Math.min(left + (wide / count) * (0.4 + 0.4 * chanceAt(index, seed, 642)), wide - 0.5);
    const head = high - 3 - 12 * chanceAt(index, seed, 643);
    const foot = low + 2 + 14 * chanceAt(index, seed, 644);
    lump(w, on, [left, right, foot, head], 0, 0.6 + 1.8 * chanceAt(index, seed, 645), SCALES[Math.floor(chanceAt(index, seed, 646) * SCALES.length)]);
    if (index % 3 === 1) {
      pipes(w, [on(right + 0.7, low, 0.5), on(right + 0.7, high - 2, 0.5)], 2, 0.34, PAINTS.dark(), [0.9, 0, 0]);
    }
  }
  lump(w, on, [0, wide, high - 2.4, high - 1.2], 0, 0.9, DARK);
}

// The upright sides of the pit for the Hangar, and where its front steps back.
function pitSides(w) {
  for (const [x, { z }] of [[PIT_LEFT, PITS[0]], [PIT_RIGHT, PITS[1]]]) {
    w.quad([x, PIT, backAt(x)], [x, PIT, z], [x, TOP, z], [x, TOP, backAt(x)], STONE);
    w.quad([x, NOTCH.low, z], [x, NOTCH.low, frontAt(x) + leanAt(NOTCH.low)], [x, TOP, frontAt(x)], [x, TOP, z], STONE);
  }
  const [one, two] = PITS;
  w.quad([two.left, NOTCH.low, two.z], [two.left, NOTCH.low, one.z], [two.left, PIT, one.z], [two.left, PIT, two.z], STONE);
}

// One gun of the wall: a round house with two long barrels that point away from the City.
function gun(w, [x, y, z], turn) {
  const round = [12, 18, 28][w.detail];
  w.turned([x, y, z], [0, 1, 0], [[0, 6], [4, 6], [4.4, 5.2], [9, 5], [10.4, 3.6], [10.8, 0.2]], round, PALE);
  w.within([x, y + 6.6, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, 0, -5], [6.4, 4, 5], DARK);
    for (const side of [-1.8, 1.8]) {
      w.turned([side, 0.4, -7], [0, 0.12, -1], [[0, 0.9], [6, 0.8], [6.2, 0.54], [17, 0.44], [17.1, 0.7], [18.4, 0.7], [18.5, 0.1]], [8, 10, 14][w.detail], PAINTS.dark());
    }
    w.box([0, 2.4, -4], [2.4, 1.2, 5], PAINTS.rail());
  });
}

// The outer walls of what lies in the west, under the Bazaar and the inner yard. The
// Annex has a file of its own for its outside.
export function buildWestShells(w) {
  const shine = [];
  // What the street and the yard stand on.
  const edge = BAZAAR.end + 0.3;
  for (const [from, to, high] of [
    [[BAZAAR.right + 1.4, edge], [FOYER.left, edge], LEVELS.ikora], [[ANNEX.right, edge], [BAZAAR.right + 1.4, edge], LEVELS.ikora], [[MONARCHY.right, edge], [ANNEX.right, edge], LEVELS.lawn - 0.8],
    [[FOYER.left, BAZAAR.end], [FOYER.left, FOYER.front], LEVELS.bazaar], [[FOYER.left, FOYER.front], [FOYER.right, FOYER.front], LEVELS.bazaar], [[FOYER.right, FOYER.front], [FOYER.right, LANE.back - 0.6], LEVELS.bazaar],
    [[-73, LANE.back - 4], [GATE.right, LANE.back - 4], LEVELS.bazaar],
  ]) {
    const on = plane([from[0], 0, from[1]], [to[0] - from[0], to[1] - from[1]]);
    patch(w, on, [0, Math.hypot(to[0] - from[0], to[1] - from[1]), TOP, high + 0.02], PAINTS.concrete(), -0.03);
  }
  for (const x of [-86, -76, -66, -56]) {
    let z = FOYER.front + 0.1;
    if (x < FOYER.left) {
      z = BAZAAR.end + 0.4;
    }
    girder(w, [x, LEVELS.bazaar - 2, z], [x, TOP, z + 3.4], 0.9, PAINTS.dark());
  }
  return shine;
}

// A slanted opening [[from, to] below, [from, to] above, low, high] in a wall [from, to,
// foot, top] on a plane: the wall round it in four pieces.
function slantedHole(w, on, [from, to, foot, top], [below, above, low, high], paint) {
  const pieces = [
    [[from, low], [below[0], low], [above[0], high[0]], [from, high[0]]],
    [[below[1], low], [to, low], [to, high[1]], [above[1], high[1]]],
    [[above[0], high[0]], [above[1], high[1]], [above[1], top], [above[0], top]],
    [[from, high[0]], [above[0], high[0]], [above[0], top], [from, top]],
    [[above[1], high[1]], [to, high[1]], [to, top], [above[1], top]],
    [[from, foot], [to, foot], [to, low], [from, low]],
  ];
  for (const piece of pieces) {
    w.quad(...piece.map(([u, v]) => {
      return on(u, v, 0);
    }), paint, piece);
  }
}

// The outer walls and roofs over the climb from the Hangar to the Courtyard: a lower block
// in the north, with the balcony in a part that stands out, and a higher one in the south.
function climbShells(w, shine) {
  const roof = 6.1;
  const cast = PAINTS.concrete();
  const north = -36.6;
  const seam = -4;
  const nose = { left: YARD_LOFT.left - 0.6, right: YARD_LOFT.right + 0.8, back: YARD_LOFT.back - 1 };
  const last = HANGAR.left + HANGAR_AT[0] - 1;
  const flat = (left, right, back, front) => {
    slab(w, left, right, back, front, roof, PAINTS.shade());
  };
  // The part beside the road ends at its slanted wall.
  const corners = [[OPEN_WAY.left, OPEN_WAY.back], [COVER.left - 0.3, OPEN_WAY.wide + 0.2], [COVER.left - 0.3, north], [OPEN_WAY.left, north]];
  w.quad(...corners.map(([x, z]) => {
    return [x, roof, z];
  }), PAINTS.shade(), corners);
  flat(COVER.left - 0.3, last, north, seam);
  flat(nose.left, nose.right, nose.back, north);
  // The side of the mountains, with ribs and windows.
  const behind = plane([last, 0, north], [-1, 0]);
  const uAt = (x) => {
    return last - x;
  };
  patch(w, behind, [0, uAt(nose.right), PIT, roof], cast);
  patch(w, behind, [uAt(nose.left), uAt(OPEN_WAY.left), TOP - 1, roof], cast);
  for (const x of [96.6, 89.6, 82.6, 56.4, 49.6, 42.8, 36]) {
    let foot = TOP;
    if (x > PIT_LEFT) {
      foot = PIT;
    }
    lump(w, behind, [uAt(x) - 0.5, uAt(x) + 0.5, foot, roof + 0.6], 0, 0.8, PAINTS.cast());
    pane(w, behind, [uAt(x) + 1.6, uAt(x) + 4.6, 1.6, 3.6]);
    lump(w, behind, [uAt(x) + 1, uAt(x) + 5.2, -5.6, -0.6], 0, 0.24, look("plates", [0.5, 0.5, 0.53]));
  }
  // The part with the balcony. Its face is open like the wall inside it.
  const face = plane([nose.right, 0, nose.back], [-1, 0]);
  const long = nose.right - nose.left;
  const turned = ([from, to]) => {
    return [nose.right - to, nose.right - from];
  };
  slantedHole(w, face, [0, long, PIT, roof], [turned(BALCONY_GATE.low), turned(BALCONY_GATE.top), RISES.loft, [BALCONY_GATE.high, BALCONY_GATE.high]], cast);
  for (const x of [nose.left, nose.right]) {
    patch(w, plane([x, 0, nose.back], [0, 1]), [0, north - nose.back, PIT, roof], cast);
  }
  slab(w, nose.left, nose.right, nose.back, nose.back + 2, PIT, PAINTS.shade());
  for (const u of [0.7, long - 0.7]) {
    lump(w, face, [u - 0.7, u + 0.7, PIT, roof + 0.7], 0, 1, PAINTS.cast());
  }
  lump(w, face, [1.4, long - 1.4, 1.6, 2.6], 0, 0.7, PAINTS.redSteel());
  lump(w, face, [1.4, long - 1.4, RISES.loft - 1.5, RISES.loft - 0.5], 0, 0.8, PAINTS.dark());
  for (const u of [4, 10.6, 17.2]) {
    w.bar(face(u, RISES.loft - 1.4, 0.7), face(u, -30, -1), 0.8, 1.2, PAINTS.dark());
  }
  shine.push([(nose.left + nose.right) / 2, 1.2, nose.back - 0.9, 3, 1, 0.8, 0.54, 0.4]);
  w.box([(nose.left + nose.right) / 2, 1.44, nose.back - 0.4], [5, 0.14, 0.4], look("lamp", [1, 0.84, 0.6], 0.7), "top");
  // The west side, with the opening to the road.
  const west = plane([COVER.left - 0.3, 0, 0], [0, 1]);
  const [far, near] = COVER.opening;
  slantedHole(w, west, [OPEN_WAY.wide, seam, RISES.edge - 0.6, roof], [[far, near], [far, near], RISES.edge, [4.3, 1.3]], cast);
  // Boxes, tanks and pipes on the roof.
  for (const [x, z, sizeX, high, sizeZ, paint] of [[36.4, -31, 5, 2.4, 4, PAINTS.white()], [46, -20, 7, 3.2, 6, cast], [56, -30, 6, 2.2, 5, PAINTS.orange()], [66, -14, 6, 3.6, 8, PAINTS.shade()], [52, -10, 4, 1.8, 4, PAINTS.white()], [90, -26, 8, 3, 9, cast], [84, -11, 6, 2.2, 5, PAINTS.white()]]) {
    w.box([x, roof + high / 2, z], [sizeX, high, sizeZ], paint, "bottom");
    airBox(w, plane([x - sizeX / 2, 0, z + sizeZ / 2], [1, 0]), [1.4, roof + 1]);
  }
  pipes(w, [[OPEN_WAY.left + 1, roof + 0.4, -34], [74, roof + 0.4, -34], [74, roof + 0.4, -6]], 3, 0.22, PAINTS.steel(), [0, 0, 0.7]);
  southBlock(w, shine, { seam, roof, last });
  gun(w, [68, roof, -27], 0.1);
}

// The higher block over the shaft, between the level behind Rahool and the Hangar.
function southBlock(w, shine, { seam, roof, last }) {
  const { left, front, top } = SOUTH_BLOCK;
  const cast = PAINTS.concrete();
  const face = plane([left, 0, front], [1, 0]);
  const step = PIT_LEFT - left;
  patch(w, face, [0, step, TOP, top], cast);
  patch(w, face, [step, last - left, PIT, top], cast);
  patch(w, plane([left, 0, seam], [0, 1]), [0, front - seam, TOP, top], cast);
  patch(w, plane([last, 0, HANGAR.front + 1.62], [0, 1]), [0, front - HANGAR.front - 1.62, PIT, top], cast);
  patch(w, plane([last, 0, seam], [-1, 0]), [0, last - left, roof, top], cast);
  slab(w, left, last, seam, front, top, PAINTS.shade());
  for (const u of [0.4, 7, 13.6, 20.2, 27.4, 34, 40.6, 49.6]) {
    let foot = TOP;
    if (u > step) {
      foot = PIT;
    }
    lump(w, face, [u, u + 1, foot, top + 0.7], 0, 0.9, PAINTS.cast());
  }
  for (const level of [-6, -1.4, 3.2]) {
    for (const u of [1.9, 8.5, 15.1, 22, 28.9, 35.5, 43]) {
      pane(w, face, [u, u + 4, level, level + 2.4]);
    }
  }
  for (const [x, z, size, high] of [[54, 4, 7, 3.4], [56, 22, 8, 2.8], [67, 26, 5, 4], [84, 6, 8, 3], [90, 26, 6, 2.4]]) {
    w.box([x, top + high / 2, z], [size, high, size], [PALE, DARK, STONE, PALE][Math.round(high) % 4], "bottom");
    barrel(w, [x + size * 0.8, top, z - 1], 1, 2.4, PAINTS.steel());
  }
  w.truss([60, top, 15], [60, top + 18, 15], { wide: 1.2, high: 1.2, bay: [4, 2, 2][w.detail], thick: 0.16, strut: 0.08, look: PAINTS.redSteel() });
  shine.push([60, top + 18.6, 15, 4, 1, 0.24, 0.14, -0.8]);
}

// The outer walls and the roof of the Hangar, in the Hangar's own measures.
const buildHangarShell = onHangarLevel((w) => {
  const shine = [];
  const foot = PIT - LEVELS.hangar;
  // The same holes as in its inner walls.
  const [left, right, back, front, top] = [HANGAR.left - 1, HANGAR.right + 1.42, HANGAR.back - 3, HANGAR.front + 1.62, HANGAR.top + 1.4];
  // Both ends have a great door, with a red frame round it.
  const line = doorLine(w.detail);
  for (const [z, out] of [[back, -1], [front, 1]]) {
    doorWall(w, z, [left, right, foot, top], PAINTS.concrete(), line);
    for (let index = 0; index < line.length - 1; index += 1) {
      const [one, two] = [line[index], line[index + 1]];
      w.bar([one[0], one[1] + 0.3, z + out * 0.4], [two[0], two[1] + 0.3, z + out * 0.4], 0.8, 0.7, PAINTS.redSteel(), { up: [0, 0, 1] });
    }
  }
  const south = plane([left, 0, front], [1, 0]);
  const east = plane([right, 0, front], [0, -1]);
  const west = plane([left, 0, back], [0, 1]);
  const long = front - back;
  const windows = EAST_WINDOWS.map(([from, to, low, high]) => {
    return [front - (HANGAR.back + to), front - (HANGAR.back + from), low, high];
  });
  holed(w, east, [0, long, foot, top], windows, PAINTS.concrete());
  // The bay of the lower floor opens in this wall, inside the block over the shaft.
  const opening = [HANGAR_LOW.back - back, HANGAR_LOW.front - back, -2, HANGAR_LOW.top];
  holed(w, west, [0, long, foot, top], [opening], PAINTS.concrete());
  for (const [on, reach, holes] of [[south, right - left, [[HANGAR_DOOR.left - left - 1, HANGAR_DOOR.right - left + 1]]], [east, long, windows], [west, long, [[24, long]]]]) {
    const count = 8;
    for (let index = 0; index <= count; index += 1) {
      const u = 0.8 + ((reach - 1.6) * index) / count;
      const isFree = holes.every(([from, to]) => {
        return u < from - 0.9 || u > to + 0.9;
      });
      let low = foot;
      if (on === west && !isFree) {
        // The blocks beside it hide its lower part.
        low = 22;
      } else if (!isFree) {
        low = 17;
      }
      lump(w, on, [u - 0.8, u + 0.8, low, top + 0.8], 0, 1.2, PAINTS.shade());
    }
    if (on !== west) {
      lump(w, on, [0, reach, 18.4, 19.4], 0, 0.6, PAINTS.redSteel());
    }
  }
  // The roof with ribs, vents, a dome, and masts.
  w.quad([left, top, back], [right, top, back], [right, top, front], [left, top, front], PAINTS.shade(), [[0, 0], [62, 0], [62, 83], [0, 83]]);
  for (let index = 0; index <= 8; index += 1) {
    const z = back + 1 + ((long - 2) * index) / 8;
    w.box([(left + right) / 2, top + 0.4, z], [right - left + 1, 0.8, 1.2], PAINTS.dark(), "bottom");
  }
  for (const [x, z, high] of [[84, -50, 3], [94, -34, 2.4], [122, -44, 4], [116, -24, 2.6], [86, -8, 3], [126, 6, 3.4]]) {
    w.box([x, top + high / 2, z], [6, high, 5], [PALE, PAINTS.white(), DARK][Math.round(high * 2) % 3], "bottom");
    w.turned([x + 6, top, z], [0, 1, 0], [[0, 1.2], [2, 1.2], [2.2, 1.7], [2.8, 1.5], [3, 0.1]], [8, 12, 18][w.detail], PAINTS.steel());
  }
  w.turned([106, top, -6], [0, 1, 0], [[0, 9], [1.6, 9], [1.8, 8.4], [4.4, 6.6], [6, 3.6], [6.6, 0.1]], [16, 26, 40][w.detail], PALE);
  for (const [x, z, high] of [[80, 14, 22], [130, -54, 26]]) {
    w.truss([x, top, z], [x, top + high, z], { wide: 1.4, high: 1.4, bay: [4.8, 2.4, 2.4][w.detail], thick: 0.18, strut: 0.09, look: PAINTS.redSteel() });
    shine.push([x, top + high + 0.6, z, 5, 1, 0.24, 0.14, -0.8]);
  }
  // What carries its north end and the apron there, beyond the edge of the wall.
  const edge = backAt(105 + HANGAR_AT[0]);
  w.box([(left + right) / 2, foot / 2 - 0.12, (back + 1 + edge) / 2 - 1], [right - left, -foot - 0.3, edge - back + 4], STONE, "top");
  for (let index = 0; index < 7; index += 1) {
    const x = 81 + index * 8;
    w.bar([x, -1.4, HANGAR_APRONS[0].back + 1], [x, -34, backAt(x + HANGAR_AT[0]) - 1.6], 1.6, 2.6, PAINTS.dark());
  }
  return shine;
});

// The outer walls and roofs in the east: over the climb and round the Hangar, with guns
// and boxes on the flat top of the wall beside them.
export function buildEastShells(w) {
  const shine = [];
  climbShells(w, shine);
  shine.push(...buildHangarShell(w));
  gun(w, [169.6, PIT, -36], -0.1);
  gun(w, [177, PIT, 10], -0.5);
  gun(w, [-196, TOP + 0.02, -28], 0.12);
  // The rest of the flat top: walls, boxes and lamps.
  for (const [x, z, sizeX, high, sizeZ, foot] of [[179, -16, 16, 7, 22, PIT], [172, 24, 10, 5, 9, PIT], [-196, 6, 14, 9, 20, TOP], [-166, 14, 24, 5, 14, TOP], [-158, 0, 12, 7, 10, TOP]]) {
    w.box([x, foot + high / 2, z], [sizeX, high, sizeZ], [STONE, PALE][Math.round(high) % 2], "bottom");
    const on = plane([x - sizeX / 2, 0, z + sizeZ / 2], [1, 0]);
    for (let u = 1.2; u < sizeX - 2; u += 3.4) {
      pane(w, on, [u, u + 1.8, foot + 1.6, foot + 3.4]);
    }
  }
  return shine;
}
