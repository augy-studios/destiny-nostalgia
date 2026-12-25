// Explore: the land round Ishtar Chronoscopic Analysis, after the pictures of
// the real one. The town lies on a shelf at the edge of a high plain of red
// rock. At its Spire end the land breaks off, and far below lies a basin full
// of dust and dunes, with the Spire in it and a round field beside its foot.
//
//   the plain    flat steps of rock on both sides of the street, over the
//                ravine, and on towards the canyon until the dust takes it
//   the walls    everything sheer: broken blocks in layers, with slabs lying
//                on the edge and a long foot of rubble in the basin
//   the basin    dunes, the field with its rings, and a few dusty peaks
//   the lip      the dune at the Spire end of the street
import { BUILDINGS, groundAt as townGroundAt, noiseAt } from "../../play/reestablish-power-scene-town.js";
import { stackBoulders } from "./reestablish-power-boulders.js";
import { FIELD_AT, SPIRE_AT, SPIRE_FOOT } from "./reestablish-power-spire.js";

export const BASIN = SPIRE_FOOT;
// The game's own ground is cut off here; the lip goes on from there.
export const LIP_START = -24;

// The feet of the walls as [x, z]. The open air is on the left-hand side of
// the way along each line, seen from above; round the ravine it's the other way.
const LEFT_OF_STREET = [[-38, -37], [-40, -16], [-42, 6], [-43, 30], [-44, 56], [-36, 78], [-20, 96], [-7, 118], [-5, 150], [2, 178], [20, 204]];
const RIGHT_OF_STREET = [[34, 196], [14, 175], [8, 150], [9, 120], [19, 97], [35, 80], [45, 66], [50, 57], [51.5, 44], [50.5, 25], [48.5, 8], [38, 5], [35.5, -4], [36.5, -18], [40, -28]];
const OUTER_LEFT = [[-900, 262], [-640, 268], [-480, 250], [-360, 235], [-270, 215], [-205, 180], [-172, 130], [-168, 70], [-156, 10], [-138, -28], [-114, -46], [-98, -57], [-78, -60], [-58, -56], [-46, -47], [-38, -37]];
const OUTER_RIGHT = [[40, -28], [54, -26], [64, -16], [67, 2], [56, 6], [56.5, 17], [68, 24], [74, 36], [75, 52], [74, 64], [64, 66], [62, 78], [52, 81], [51, 94], [42, 98], [40, 112], [44, 126], [58, 136], [72, 148], [84, 164], [96, 180], [112, 186], [128, 176], [133, 152], [134, 124], [136, 104], [146, 84], [166, 72], [190, 76], [214, 90], [238, 104], [250, 140], [262, 200], [300, 232], [380, 245], [500, 255], [660, 270], [900, 262]];
// The cliff under the mast, which turns one corner after another into the sun
// (02), and what stands before it on the left and on the right (03).
const CLIFF = [[73, 38], [75, 52], [74, 64], [64, 66], [62, 78], [52, 81], [51, 94], [42, 98]];
const LEDGE = [[58, 131], [69, 131], [78, 136], [85, 143], [87, 153]];
const OUTCROP = [[134, 142], [134, 124], [136, 104], [146, 84]];
const FRONT = [[-38, -37], [-26, -38], [-12, -35], [2, -37], [16, -36], [28, -32], [40, -28]];
const RAVINE = [[-44, 14.8], [-46, 19], [-52, 26], [-66, 29], [-80, 24], [-85, 8], [-83, -4], [-88, -12], [-104, -16], [-92, -32], [-70, -46], [-52, -44], [-54, -36], [-68, -34], [-62, -20], [-55, -11], [-48.5, -1], [-43.5, 8.8]];
// The way out of the hall into the ravine goes through the rock here: [near, far, height].
const TUNNEL = [6.5, 17.5, 7.2];
const BACK = 820;
// The rock that is solid all through: outside this, and in the two holes, is air.
const PLAIN = [...OUTER_LEFT, ...FRONT.slice(1, -1), ...OUTER_RIGHT, [900, 480], [520, BACK], [-520, BACK], [-900, 480]];
const STREET = [...LEFT_OF_STREET, ...RIGHT_OF_STREET, ...FRONT.slice(1, -1).reverse()];

// How high the plain is, as [x, z, height]; between them it's worked out.
const HEIGHTS = [
  [-37, -40, 14], [-42, -26, 24], [-45, -8, 29], [-47, 16, 31], [-49, 40, 35], [-51, 60, 46], [-42, 86, 54], [-25, 104, 58], [-12, 126, 61], [-10, 160, 63], [0, 210, 65],
  [-57, 32, 42], [-68, 36, 53], [-88, 28, 58], [-93, 2, 61], [-112, -18, 66], [-100, -42, 54], [-70, -54, 46], [-48, -46, 28], [-57, -24, 44], [-54, -4, 34],
  [-140, -30, 54], [-162, 60, 60], [-160, 140, 66], [-260, 240, 72], [-600, 300, 78],
  [41, -22, 12], [44, -6, 17], [54, -14, 15], [54, 14, 20], [58, 34, 23], [62, 50, 13], [66, 58, 12], [57, 70, 9], [46, 86, 6.5], [38, 96, 6.5], [36, 108, 12], [24, 106, 33], [15, 126, 60], [16, 160, 62], [40, 210, 64],
  [60, 140, 40], [76, 152, 44], [92, 170, 56], [140, 170, 50], [150, 110, 36], [170, 90, 30], [168, 250, 56], [190, 150, 38], [206, 110, 28], [236, 130, 30], [270, 230, 52], [600, 300, 70],
  [0, 360, 72], [-300, 500, 86], [300, 500, 82], [0, 800, 96],
];
// The peaks in the basin: [x, z, radius, height].
const PEAKS = [[232, -52, 118, 96], [330, 34, 150, 124], [150, -96, 58, 40], [-226, -176, 130, 82], [-330, -30, 170, 120], [-470, -300, 210, 110], [470, -330, 240, 96]];

// The lengths of the pieces by the level of detail.
const SIZES = {
  low: { wall: 5.2, wallRows: 11, outer: 12, outerRows: 15, plain: 13, floor: 6, lip: 3.4, turns: 64, peak: 9, stackLow: -10 },
  medium: { wall: 2.7, wallRows: 21, outer: 6.6, outerRows: 27, plain: 9.6, floor: 4, lip: 1.7, turns: 120, peak: 15, stackLow: -24 },
  high: { wall: 1.9, wallRows: 30, outer: 4.4, outerRows: 40, plain: 5.5, floor: 3, lip: 1.1, turns: 180, peak: 23, stackLow: -28 },
};

// The ground an orb feels out here, in squares of CELL metres.
const CELL = 4;
const CELLS_ACROSS = 240;
const CELLS_ALONG = 330;
const FIRST_X = -480;
const FIRST_Z = -920;
const NO_GROUND = -1000;
const heights = new Float32Array(CELLS_ACROSS * CELLS_ALONG).fill(NO_GROUND);

// Goes softly from 0 at `low` to 1 at `high`.
function smooth(low, high, value) {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
}
// The number `share` of the way between two others.
function mix(from, to, share) {
  return from + (to - from) * share;
}

// The same number between 0 and 1 for the same three whole numbers.
function chance(first, second, third) {
  const value = Math.sin(first * 127.1 + second * 311.7 + third * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

// Whether a place lies inside a closed line of [x, z].
function isInShape(shape, x, z) {
  let isInside = false;
  for (let index = 0; index < shape.length; index += 1) {
    const [fromX, fromZ] = shape[index];
    const [toX, toZ] = shape[(index + 1) % shape.length];
    if (fromZ > z !== toZ > z && x < ((toX - fromX) * (z - fromZ)) / (toZ - fromZ) + fromX) {
      isInside = !isInside;
    }
  }
  return isInside;
}

// Whether there is rock all the way down at a place.
function isSolid(x, z) {
  return isInShape(PLAIN, x, z) && !isInShape(STREET, x, z) && !isInShape(RAVINE, x, z);
}

// The edges of the rock as [from x, from z, to x, to z]. The line where the
// street ends in open air belongs to two shapes, but no rock lies at it.
const EDGES = [PLAIN, STREET, RAVINE].flatMap((shape) => {
  return shape.map(([fromX, fromZ], index) => {
    const [toX, toZ] = shape[(index + 1) % shape.length];
    return [fromX, fromZ, toX, toZ];
  });
}).filter(([fromX, fromZ, toX, toZ]) => {
  const [middleX, middleZ] = [(fromX + toX) / 2, (fromZ + toZ) / 2];
  const long = Math.hypot(toX - fromX, toZ - fromZ);
  const [outX, outZ] = [(toZ - fromZ) / long, (fromX - toX) / long];
  return isSolid(middleX + outX, middleZ + outZ) || isSolid(middleX - outX, middleZ - outZ);
});

// The nearest place on the edges of the rock.
function nearestEdge(x, z) {
  let best = null;
  let least = Infinity;
  for (const [fromX, fromZ, toX, toZ] of EDGES) {
    const [wayX, wayZ] = [toX - fromX, toZ - fromZ];
    const share = Math.min(1, Math.max(0, ((x - fromX) * wayX + (z - fromZ) * wayZ) / (wayX * wayX + wayZ * wayZ)));
    const [atX, atZ] = [fromX + wayX * share, fromZ + wayZ * share];
    const away = Math.hypot(atX - x, atZ - z);
    if (away < least) {
      least = away;
      best = [atX, atZ];
    }
  }
  return { at: best, away: least };
}

// How high the plain lies at a place: broad flat steps with broken edges.
function plainHeight(x, z) {
  let total = 0;
  let weights = 0;
  for (const [atX, atZ, high] of HEIGHTS) {
    const away = (x - atX) ** 2 + (z - atZ) ** 2 + 30;
    const weight = 1 / (away * Math.sqrt(away));
    total += high * weight;
    weights += weight;
  }
  const even = total / weights;
  const calm = 1 - 0.75 * Math.exp(-(((x - 58) / 20) ** 2) - ((z - 74) / 26) ** 2);
  const uneven = even + calm * ((noiseAt(x * 0.021, 5, z * 0.021) - 0.5) * 13 + (noiseAt(x * 0.07, 9, z * 0.07) - 0.5) * 4);
  const step = 5.4;
  const place = uneven / step;
  // The steps are lost in the sand further out, where the net is too wide for them.
  const sharp = 0.75 * smooth(150, 70, Math.hypot(x, z - 40));
  const stepped = mix(uneven, (Math.floor(place) + smooth(0.3, 0.95, place - Math.floor(place))) * step, sharp);
  return Math.max(even * 0.55, stepped) + (noiseAt(x * 0.19, 2, z * 0.19) - 0.5) * 1.5;
}

// The ground of the street. Where the game's small house stood at the canyon
// end, its own has a hole; there it's evened out between the two sides.
const HOLE = [-25.2, -18.9];
// The height of the street's ground at a place.
export function streetGroundAt(x, z) {
  if (x < HOLE[0] || x > HOLE[1] || z < 55 || z > 68) {
    return townGroundAt(x, z);
  }
  const [left, right] = HOLE.map((edge) => { return townGroundAt(edge + Math.sign(edge + 22) * 0.2, z); });
  return mix(left, right, (x - HOLE[0]) / (HOLE[1] - HOLE[0])) + (noiseAt(x * 0.4, 7, z * 0.4) - 0.5) * 0.14;
}

// The same under the other houses, where the game's ground drops away: level
// with what lies next to it, but under the floors of the halls.
export function groundUnderHouses(x, z) {
  const height = streetGroundAt(x, z);
  const { leftSpire, leftCanyon, rightSpire, rightCanyon } = BUILDINGS;
  const over = [leftSpire, leftCanyon, rightSpire, rightCanyon].find((house) => {
    return x * house.side > house.front + 2.8 && x * house.side < house.back - 0.6 && z > house.near + 0.7 && z < house.far - 0.7;
  });
  if (over === undefined) {
    return height;
  }
  if (height > -10) {
    return Math.min(-0.04, height);
  }
  const { side, front, back, near, far } = over;
  const ways = [[side * (front + 3.5), z, x * side - front], [side * (back - 0.9), z, back - x * side], [x, near + 1.3, z - near], [x, far - 1.3, far - z]];
  ways.sort((one, two) => { return one[2] - two[2]; });
  return Math.min(-0.04, townGroundAt(ways[0][0], ways[0][1]) - 0.06);
}

// The dune at the end of the street, up to the edge and a little over it.
function lipHeight(x, z) {
  const past = smooth(LIP_START, LIP_START - 6, z);
  const knoll = 2.7 * Math.exp(-(((x - 17) / 8.5) ** 2) - ((z + 29) / 5.5) ** 2) + 1.1 * Math.exp(-(((x + 12) / 9) ** 2) - ((z + 31) / 4) ** 2);
  return townGroundAt(x, z) + past * (knoll + (noiseAt(x * 0.12, 4, z * 0.12) - 0.5) * 0.9);
}
// Where the lip breaks off.
function lipEdge(x) {
  return -33.5 - 2.6 * noiseAt(x * 0.09, 6, 1) - 1.6 * Math.exp(-(((x - 17) / 9) ** 2));
}

// Gathers one surface: places with their light, tint and sand.
function createSurface(THREE) {
  const positions = [];
  const normals = [];
  const spots = [];
  const tints = [];
  const corners = [];

  // Adds a net of points, rows[row][column] = { place, open, tint, sand, spot }.
  // Its front is where the rows go up and the columns go right, or the back with
  // `isTurned`. Pieces that keep(row, column) refuses aren't made.
  function addNet(rows, { isTurned = false, isRound = false, keep = null } = {}) {
    const start = positions.length / 3;
    const across = rows[0].length;
    const wrap = across - 1;
    let sign = 1;
    if (isTurned) {
      sign = -1;
    }
    rows.forEach((row, rowIndex) => {
      row.forEach((point, column) => {
        const over = rows[Math.min(rows.length - 1, rowIndex + 1)][column].place;
        const under = rows[Math.max(0, rowIndex - 1)][column].place;
        let left = Math.max(0, column - 1);
        let right = Math.min(across - 1, column + 1);
        if (isRound) {
          left = (column + wrap - 1) % wrap;
          right = (column + 1) % wrap;
        }
        const [rightX, rightY, rightZ] = row[right].place.map((value, axis) => { return value - row[left].place[axis]; });
        const [upX, upY, upZ] = over.map((value, axis) => { return value - under[axis]; });
        const normal = [rightY * upZ - rightZ * upY, rightZ * upX - rightX * upZ, rightX * upY - rightY * upX];
        const long = Math.max(0.000001, Math.hypot(...normal)) * sign;
        positions.push(...point.place);
        normals.push(normal[0] / long, normal[1] / long, normal[2] / long);
        spots.push(point.spot[0], point.spot[1]);
        tints.push(...point.tint, point.sand);
      });
    });
    for (let row = 0; row < rows.length - 1; row += 1) {
      for (let column = 0; column < across - 1; column += 1) {
        if (keep !== null && !keep(row, column)) {
          continue;
        }
        const one = start + row * across + column;
        const over = one + across;
        if (isTurned) {
          corners.push(one, over, one + 1, one + 1, over, over + 1);
        } else {
          corners.push(one, one + 1, over, one + 1, over + 1, over);
        }
      }
    }
  }

  return {
    addNet,
    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(spots), 2));
      geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(tints), 4));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(corners), 1));
      return geometry;
    },
  };
}

/* The walls. */

// Where two walls meet: there both stay on their lines, so no gap opens.
const JOINTS = [LEFT_OF_STREET[0], RIGHT_OF_STREET[RIGHT_OF_STREET.length - 1]];
// How far a wall may leave its line at a place: 0 at the joints, 1 away from them.
function freedomAt(x, z) {
  const away = Math.min(...JOINTS.map(([atX, atZ]) => { return Math.hypot(x - atX, z - atZ); }));
  return smooth(1, 12, away);
}

// How wide and how high the blocks of a wall are, about.
const BLOCK_WIDE = 11.5;
const BLOCK_HIGH = 8.6;

// Which block of rock a place on a wall belongs to: how far its face stands
// out there, for every face leans its own way, and how near its edges it is
// (0 in the gap between two blocks, 1 on its face).
function blockAt(along, y, seed) {
  const bentX = along / BLOCK_WIDE + (noiseAt(along * 0.06, y * 0.06, seed + 4) - 0.5) * 0.9;
  const bentY = y / BLOCK_HIGH + (noiseAt(along * 0.045, 3, seed) - 0.5) * 0.9;
  const [column, row] = [Math.floor(bentX), Math.floor(bentY)];
  let nearest = Infinity;
  let second = Infinity;
  let own = null;
  for (let right = column - 1; right <= column + 1; right += 1) {
    for (let up = row - 1; up <= row + 1; up += 1) {
      const wayX = bentX - right - 0.1 - 0.8 * chance(right, up, seed);
      const wayY = bentY - up - 0.1 - 0.8 * chance(up, right, seed + 1);
      const far = Math.max(Math.abs(wayX) * 0.85 + Math.abs(wayY) * 0.4, Math.abs(wayY));
      if (far < nearest) {
        second = nearest;
        nearest = far;
        own = { right, up, wayX, wayY };
      } else {
        second = Math.min(second, far);
      }
    }
  }
  const number = (which) => { return chance(own.right, own.up, seed + which); };
  const face = Math.min(1, (second - nearest) / 0.17);
  const lean = (number(5) - 0.5) * 5 * own.wayX + (number(6) - 0.62) * 5 * own.wayY;
  return { out: number(2) * 6 + lean, face, tone: number(3) };
}

// Points along a line of places, `step` apart, with the way out from the rock.
function samplesOf(line, step, isFinerNearby) {
  const spots = [];
  let along = 0;
  for (let index = 0; index < line.length - 1; index += 1) {
    const [fromX, fromZ] = line[index];
    const [toX, toZ] = line[index + 1];
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    // Where the dust has nearly taken it, long pieces will do.
    let wide = step;
    const away = Math.hypot(fromX, fromZ);
    if (away > 340) {
      wide = step * 4;
    } else if (away < 125 && isFinerNearby) {
      wide = step * 0.6;
    }
    const count = Math.max(1, Math.round(long / wide));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      spots.push({ x: mix(fromX, toX, share), z: mix(fromZ, toZ, share), along: along + long * share });
    }
    along += long;
  }
  const [lastX, lastZ] = line[line.length - 1];
  spots.push({ x: lastX, z: lastZ, along });
  return spots.map((spot, index) => {
    const before = spots[Math.max(0, index - 2)];
    const after = spots[Math.min(spots.length - 1, index + 2)];
    const long = Math.max(0.01, Math.hypot(after.x - before.x, after.z - before.z));
    return { ...spot, outX: (after.z - before.z) / long, outZ: -(after.x - before.x) / long };
  });
}

// How many metres of rock lie behind a place on a wall, up to 20.
function rockBehind({ x, z, outX, outZ }) {
  let far = 1;
  while (far < 20 && isSolid(x - outX * far, z - outZ * far)) {
    far += 1;
  }
  return far;
}

// One wall. `low` is where its foot is, topOf(x, z) how high it goes, `lean`
// how far its foot stands before its edge, `rubble` the height of the slope of
// broken stone at its foot and how far that goes out, `inset` how far the whole
// wall stands back. Nothing is built in `gap`.
function buildWall(surface, line, { step, rowCount, low, topOf, lean, rubble = null, inset = 0, seed, rough = 1, coarse = 1, gap = null, isFinerNearby = false }) {
  const samples = samplesOf(line, step, isFinerNearby);
  // Where the rock is thin, a wall that stands back mustn't come out behind it.
  const backs = samples.map((sample) => {
    if (inset === 0) {
      return 0;
    }
    return Math.min(inset, Math.max(1.6, rockBehind(sample) * 0.5));
  });
  const rows = [];
  // The rows are closer together towards the edge, which most eyes are near.
  for (let row = 0; row <= rowCount; row += 1) {
    const share = row / rowCount;
    rows.push(samples.map(({ x, z, along, outX, outZ }, index) => {
      const top = topOf(x - outX * 3, z - outZ * 3, x, z);
      const y = low + (top - low) * (1 - (1 - share) ** 1.25);
      const block = blockAt(along / coarse, y / coarse, seed);
      const big = (noiseAt(x * 0.028 + seed, y * 0.02, z * 0.028) - 0.5) * 13;
      const small = (noiseAt(x * 0.24, y * 0.3 + seed, z * 0.24) - 0.5) * 1.9;
      const free = mix(1, freedomAt(x, z), smooth(-30, -8, y));
      const calm = Math.min(1, (top - low) / 16) * rough * free * (1 - 0.6 * smooth(0.86, 1, share));
      let out = lean * (1 - share) * free - backs[index] + (big * Math.min(1, share * 4) * (1 - share * 0.7) + ((block.out + 0.9) * (0.35 + 0.65 * block.face) - 2.6) * (0.4 + 0.6 * coarse) * 0.85 + small) * calm;
      let sand = 0.02 + 0.5 * smooth(0.08, 0, share);
      let open = 0.42 + 0.58 * block.face;
      let tone = 0.86 + 0.26 * block.tone;
      if (rubble !== null) {
        const [high, far] = rubble;
        const under = smooth(low + high, low, y + (noiseAt(x * 0.03, 8, z * 0.03) - 0.5) * 34);
        const slope = under ** 1.35 * far + (noiseAt(x * 0.09, y * 0.09, z * 0.09) - 0.5) * 9 * under;
        out = out * (1 - under * 0.7) + slope;
        sand = mix(sand, 0.24 + 0.4 * noiseAt(x * 0.05, 12, z * 0.05), under);
        open = mix(open, 1, under);
        tone = mix(tone, 0.92, under);
      }
      return { place: [x + outX * out, y, z + outZ * out], open, sand, tint: [tone * 1.02, tone, tone * 0.98], spot: [1, open] };
    }));
  }
  // Slabs that lie on the edge, a little over it, and then back into the rock.
  const edge = rows[rowCount];
  // On a thin ridge they stop halfway, or they'd come out on its other side.
  const rooms = samples.map((sample) => { return rockBehind(sample) * 0.45; });
  for (const [wanted, up] of [[-0.8, 0.75], [2.2, 0.95], [6.5, -0.2], [9.5, -2.4]]) {
    rows.push(samples.map(({ x, z, outX, outZ }, index) => {
      let back = Math.min(wanted, rooms[index]);
      if (wanted < 0) {
        // What stands back reaches over the older wall before it.
        back -= backs[index];
      }
      const { place } = edge[index];
      const lift = up * (0.5 + 0.9 * noiseAt(x * 0.3, wanted, z * 0.3));
      let atX = place[0] - outX * back;
      let atZ = place[2] - outZ * back;
      if (wanted > 6) {
        atX = x - outX * back;
        atZ = z - outZ * back;
      }
      return { place: [atX, place[1] + lift, atZ], open: 1, sand: 0.28, tint: [1.06, 1.02, 0.98], spot: [1, 1] };
    }));
  }
  let keep = null;
  if (gap !== null) {
    keep = (row, column) => {
      const { place } = rows[row][column];
      return samples[column].z < gap[0] || samples[column].z > gap[1] || place[1] > gap[2];
    };
  }
  surface.addNet(rows, { keep, isTurned: true });
}

// The rock round the mouth of the tunnel into the ravine, where the game's two
// walls leave a gap. It starts at the rim of the game's tunnel.
function buildMouth(surface) {
  const count = 26;
  const rings = [[0.97, 0.35], [1, -0.35], [1.12, -0.6], [1.4, -0.3], [1.85, 0.1], [2.5, 0.5], [3.3, 0.9], [4.2, 1.3]];
  const rows = rings.map(([wide, back]) => {
    return Array.from({ length: count + 1 }, (unused, step) => {
      const angle = (-0.12 + (step / count) * 1.24) * Math.PI;
      const rough = (0.63 + noiseAt(-43.6 * 0.45, Math.cos(angle) * 2 + 5, Math.sin(angle) * 2) * 0.75 + 0.272) * 1.37;
      const away = Math.max(0, wide - 1.1);
      const up = Math.sin(angle) * 3.1 * rough * wide - 0.1;
      const aside = Math.cos(angle) * 2.4 * rough * Math.min(1.9, 1 + (wide - 1) * 0.8);
      const bump = (noiseAt(aside * 0.45, up * 0.45, 31) - 0.5) * 2.4 * Math.min(1, away * 3);
      return { place: [-43.6 + back + bump, Math.max(-0.7, up), 12 - aside], open: 0.7 + 0.3 * Math.min(1, away), sand: 0.05, tint: [0.94, 0.92, 0.9], spot: [1, 1] };
    });
  });
  surface.addNet(rows, { isTurned: true });
}

/* The flat land. */

// A square net over an area; places outside the rock are pulled to its edge,
// so that no corner stands out over the drop.
function buildPlain(surface, size) {
  // Rows and columns further and further apart away from the town.
  function lines(low, high, from, to) {
    const list = [];
    let at = from;
    while (at > low) {
      list.unshift(at);
      at -= size * Math.max(1, (from - at) / 90);
    }
    list.unshift(low);
    at = from + size;
    while (at < high) {
      list.push(at);
      at += size * Math.max(1, (at - to) / 90);
    }
    list.push(high);
    return list;
  }
  const columns = lines(-900, 900, -20, 60);
  const depths = lines(-84, BACK, -80, 120);
  const isInside = [];
  const rows = depths.slice().reverse().map((z) => {
    const inRow = [];
    isInside.push(inRow);
    return columns.map((x) => {
      let [atX, atZ] = [x, z];
      const isRock = isSolid(x, z);
      inRow.push(isRock);
      const edge = nearestEdge(x, z);
      if (!isRock && edge.away < size * 2) {
        [atX, atZ] = edge.at;
        // A little further in, for the wall may stand back there, and nothing
        // thin may stick out over it.
        const [inX, inZ] = [edge.at[0] - x, edge.at[1] - z].map((way) => { return (way / Math.max(0.01, edge.away)) * 5; });
        if (isSolid(atX + inX, atZ + inZ)) {
          [atX, atZ] = [atX + inX, atZ + inZ];
        }
      }
      let height = plainHeight(atX, atZ);
      if (edge.away < 5 || !isRock) {
        height -= 1.6;
      }
      const flat = noiseAt(atX * 0.05, 14, atZ * 0.05);
      return { place: [atX, height, atZ], open: 1, sand: 0.16 + 0.42 * flat, tint: [1.02, 1, 0.98], spot: [1, 1] };
    });
  });
  surface.addNet(rows, {
    keep(row, column) {
      return isInside[row][column] || isInside[row + 1][column] || isInside[row][column + 1] || isInside[row + 1][column + 1];
    },
  });
}

// Sand on the shelf where the game has none: beside its ground, in the canyon
// behind the town, which rises and turns out of sight, and in the ravine.
function buildFloor(surface, size) {
  function floorHeight(x, z) {
    const rise = Math.max(0, z - 96);
    return Math.max(-0.6, Math.min(4, townGroundAt(x, z))) + 0.035 * rise + 0.0004 * rise * rise;
  }
  for (const [left, right, near, far, shape] of [[-50, 64, -26, 210, STREET], [-108, -40, -50, 32, RAVINE]]) {
    const [countX, countZ] = [Math.round((right - left) / size), Math.round((far - near) / size)];
    const rows = [];
    for (let row = 0; row <= countZ; row += 1) {
      const z = far - ((far - near) * row) / countZ;
      rows.push(Array.from({ length: countX + 1 }, (unused, column) => {
        const x = left + ((right - left) * column) / countX;
        let height = floorHeight(x, z);
        const isOnOwn = x > -43.4 && x < 43.4 && z < 99 && shape === STREET;
        if (isOnOwn) {
          height -= 1.2 * smooth(43.4, 40, Math.max(Math.abs(x), z - 55.6)) + 0.05;
        } else if (shape === RAVINE) {
          height = -0.75;
        }
        return { place: [x, height, z], sand: 0.96, tint: [1, 1, 1], spot: [x / 12, z / 12] };
      }));
    }
    surface.addNet(rows, {
      keep(row, column) {
        const isOwn = shape === STREET && [[0, 0], [0, 1], [1, 0], [1, 1]].every(([down, across]) => {
          const [atX, , atZ] = rows[row + down][column + across].place;
          return atX > -40 && atX < 40 && atZ < 95;
        });
        const [x, , z] = rows[row][column].place;
        const isInTunnel = shape === STREET && x < -28 && z > TUNNEL[0] + 1 && z < TUNNEL[1] - 1;
        return !isOwn && !isInTunnel && [[0, 0], [0, 1], [1, 0], [1, 1]].some(([down, across]) => {
          const [atX, , atZ] = rows[row + down][column + across].place;
          return isInShape(shape, atX, atZ) || (atZ > 180 && nearestEdge(atX, atZ).away < 9);
        });
      },
    });
  }
}

// The dune at the end of the street, rolled over the edge.
function buildLip(surface, size) {
  const columns = Math.round(92 / size);
  const count = Math.round(13 / size) + 1;
  const rows = [];
  for (let row = 0; row <= count + 4; row += 1) {
    rows.push(Array.from({ length: columns + 1 }, (unused, column) => {
      const x = -46 + (92 * column) / columns;
      const edge = lipEdge(x);
      let z = mix(LIP_START + 0.7, edge, Math.min(1, row / count));
      let y = lipHeight(x, z);
      if (row === 0) {
        y -= 0.14;
      }
      if (row > count) {
        // Down over the edge, and back in under it.
        const over = row - count;
        z -= [0, 0.9, 1.5, 1.6, -1.5][over];
        y -= [0, 0.35, 1.3, 2.8, 5][over] * (0.7 + 0.6 * noiseAt(x * 0.3, over, 7));
      }
      return { place: [x, y, z], sand: 0.97, tint: [1, 1, 1], spot: [x / 12, z / 12] };
    }));
  }
  surface.addNet(rows);
}

/* The basin. */

// How high the sand lies down there: long dunes, higher far out, and drifts
// that have crept over parts of the paving and of the field.
function duneHeight(x, z) {
  const away = Math.hypot(x - SPIRE_AT[0], z - SPIRE_AT[2]);
  const wide = noiseAt(x * 0.0052 + 3, 2, z * 0.0087) - 0.5;
  const long = noiseAt(x * 0.013 + z * 0.006, 6, z * 0.024) - 0.5;
  const out = smooth(170, 400, away);
  const drift = (noiseAt(x * 0.021, 9, z * 0.021) - 0.62) * 17 * (1 - out);
  const dunes = 2 + (wide * 46 + long * 15) * out + drift + smooth(420, 1100, away) * 110 * (0.45 + 0.9 * noiseAt(x * 0.0035, 5, z * 0.0035));
  const onField = smooth(135, 96, Math.hypot(x - FIELD_AT[0], z - FIELD_AT[2]));
  return BASIN + mix(dunes, -3 + 9 * (noiseAt(x * 0.03, 9, z * 0.03) - 0.42), onField);
}

// The paving round the Spire's foot, laid in a grid (11), and the field beside
// it: rings with raised rims and grooves between them (03). Both as [radius, height].
const PAVING_ROWS = [[30, 0.6], [62, 0.6], [88, 0.6], [104, 0.6], [105, 3], [108, 3], [109, -4]];
const FIELD_ROWS = [[1, 0.4], [18, 0.4], [34, 0.4], [35, 2.4], [38, 2.4], [39, -0.8], [51, -0.8], [52, 1.8], [54, 1.8], [55, -0.8], [68, -0.8], [69, 2.6], [73, 2.6], [74, -0.8], [85, -0.8], [86, 3.2], [90, 3.2], [91, -5]];
// The dunes, the paving and the field, all as rings.
function buildBasin(surface, turns) {
  const outer = [330, 360, 400, 445, 495, 550, 615, 690, 780, 890, 1020, 1180];
  const ring = (radius, heightOf, describe, middle = SPIRE_AT) => {
    return Array.from({ length: turns + 1 }, (unused, step) => {
      const angle = (step / turns) * Math.PI * 2;
      const x = middle[0] + Math.sin(angle) * radius;
      const z = middle[2] + Math.cos(angle) * radius;
      return { place: [x, heightOf(x, z), z], spot: [(angle * 86) / 24, radius / 24], ...describe(x, z) };
    });
  };
  const paving = PAVING_ROWS.map(([radius, up]) => {
    return ring(radius, () => { return BASIN + up; }, (x, z) => { return { tint: [1.12, 1.02, 0.86], sand: 0.3, spot: [x / 24, z / 24] }; });
  });
  surface.addNet(paving.reverse(), { isRound: true });
  const field = FIELD_ROWS.map(([radius, up]) => {
    return ring(radius, () => { return BASIN + up; }, () => {
      let pale = 1.24;
      if (up < 0) {
        pale = 0.8;
      }
      return { tint: [pale, pale * 0.93, pale * 0.8], sand: 0.24 };
    }, FIELD_AT);
  });
  surface.addNet(field.reverse(), { isRound: true });
  const sandy = [60, 90, 120, 150, 175, 200, 225, 250, 275, 300, ...outer].map((radius) => {
    return ring(radius, duneHeight, (x, z) => { return { tint: [1.05, 1, 0.94], sand: 0.97, spot: [x / 12, z / 12] }; });
  });
  surface.addNet(sandy.reverse(), { isRound: true });
  // The rock it all lies on, for whoever dives under the sand.
  const under = [1, 230, 440, 640].map((radius) => {
    return ring(radius, (x, z) => { return BASIN - 62 + 14 * noiseAt(x * 0.01, 3, z * 0.01); }, () => { return { tint: [0.7, 0.62, 0.56], sand: 0.3 }; });
  });
  surface.addNet(under.reverse(), { isRound: true, isTurned: true });
}

// A dusty peak: folds of rock with sand lying in them (03).
function buildPeak(surface, [middleX, middleZ, radius, high], count) {
  const rows = [];
  for (let row = 0; row <= count; row += 1) {
    const share = row / count;
    rows.push(Array.from({ length: count * 3 + 1 }, (unused, step) => {
      const angle = (step / (count * 3)) * Math.PI * 2;
      const x = middleX + Math.sin(angle) * radius * (1 - share);
      const z = middleZ + Math.cos(angle) * radius * (1 - share);
      const fold = Math.abs(noiseAt(x * 0.024 + 7, 3, z * 0.024) - 0.5) * 2;
      const fine = Math.abs(noiseAt(x * 0.07, 6, z * 0.07) - 0.5) * 2;
      const y = BASIN - 12 + high * (share ** 1.15) * (1.12 - fold * 0.6 - fine * 0.16) + 12 * Math.min(1, share * 3);
      return { place: [x, y, z], open: 0.7 + 0.3 * (1 - fold), sand: 0.2 + 0.38 * fold, tint: [1, 1, 1], spot: [1, 0.75 + 0.25 * (1 - fold)] };
    }));
  }
  surface.addNet(rows, { isRound: true });
}

/* What an orb feels. */

// Notes the highest ground in each square, for the orbs.
function noteHeights(geometry) {
  const { array } = geometry.attributes.position;
  const corners = geometry.index.array;
  for (let index = 0; index < corners.length; index += 3) {
    const [one, two, last] = [corners[index] * 3, corners[index + 1] * 3, corners[index + 2] * 3];
    const flat = (array[two] - array[one]) * (array[last + 2] - array[one + 2]) - (array[last] - array[one]) * (array[two + 2] - array[one + 2]);
    if (Math.abs(flat) < 0.001) {
      continue;
    }
    const lowX = Math.min(array[one], array[two], array[last]);
    const highX = Math.max(array[one], array[two], array[last]);
    const lowZ = Math.min(array[one + 2], array[two + 2], array[last + 2]);
    const highZ = Math.max(array[one + 2], array[two + 2], array[last + 2]);
    for (let column = Math.max(0, Math.ceil((lowX - FIRST_X) / CELL)); column < CELLS_ACROSS && FIRST_X + column * CELL <= highX; column += 1) {
      for (let row = Math.max(0, Math.ceil((lowZ - FIRST_Z) / CELL)); row < CELLS_ALONG && FIRST_Z + row * CELL <= highZ; row += 1) {
        const x = FIRST_X + column * CELL - array[one];
        const z = FIRST_Z + row * CELL - array[one + 2];
        const second = (x * (array[last + 2] - array[one + 2]) - (array[last] - array[one]) * z) / flat;
        const third = ((array[two] - array[one]) * z - x * (array[two + 2] - array[one + 2])) / flat;
        if (second >= 0 && third >= 0 && second + third <= 1) {
          const y = array[one + 1] + second * (array[two + 1] - array[one + 1]) + third * (array[last + 1] - array[one + 1]);
          const spot = row * CELLS_ACROSS + column;
          heights[spot] = Math.max(heights[spot], y);
        }
      }
    }
  }
}

// How high the land out here lies, or null where there is none. Between the
// noted places it's evened out, unless a cliff runs there.
export function outerGroundAt(x, z) {
  const across = (x - FIRST_X) / CELL;
  const along = (z - FIRST_Z) / CELL;
  const column = Math.floor(across);
  const row = Math.floor(along);
  if (column < 0 || row < 0 || column >= CELLS_ACROSS - 1 || row >= CELLS_ALONG - 1) {
    return null;
  }
  const first = heights[row * CELLS_ACROSS + column];
  const second = heights[row * CELLS_ACROSS + column + 1];
  const third = heights[(row + 1) * CELLS_ACROSS + column];
  const fourth = heights[(row + 1) * CELLS_ACROSS + column + 1];
  const nearest = heights[Math.round(along) * CELLS_ACROSS + Math.round(across)];
  if (nearest === NO_GROUND) {
    return null;
  }
  if (Math.max(first, second, third, fourth) - Math.min(first, second, third, fourth) > 9) {
    return nearest;
  }
  return mix(mix(first, second, across - column), mix(third, fourth, across - column), along - row);
}

// The dune at the end of the street: its height, or null past its edge.
export function lipGroundAt(x, z) {
  if (z > LIP_START || z < lipEdge(x) || Math.abs(x) > 40) {
    return null;
  }
  return lipHeight(x, z);
}

// Builds the land. Returns { rock, floor, sand }: the rock, the sand up at the
// town, and the basin, one geometry each.
// Pauses with rest() between its parts.
export async function buildLand(THREE, quality, rest) {
  const sizes = SIZES[quality];
  const rock = createSurface(THREE);
  const floor = createSurface(THREE);
  const sand = createSurface(THREE);
  const inner = { step: sizes.wall, rowCount: sizes.wallRows, low: -2.5, topOf: plainHeight, lean: 1.5 };
  buildWall(rock, LEFT_OF_STREET, { ...inner, seed: 3, gap: TUNNEL });
  buildWall(rock, RIGHT_OF_STREET, { ...inner, seed: 21 });
  await rest();
  // Behind the walls of the ravine, which belong to the game, up to the plain.
  buildWall(rock, [...RAVINE, RAVINE[0]].reverse(), { ...inner, step: sizes.wall * 2, rowCount: Math.round(sizes.wallRows * 0.6), low: -1.5, lean: -0.6, inset: 7, seed: 60, rough: 0.2, gap: TUNNEL });
  buildMouth(rock);
  await rest();
  const outer = { step: sizes.outer, rowCount: sizes.outerRows, low: BASIN - 8, topOf: plainHeight, lean: 16, rubble: [96, 74], coarse: 2.6 };
  // One wall all round the outside. Past the end of the street it only goes up
  // to the lip.
  buildWall(rock, [...OUTER_LEFT, ...FRONT.slice(1, -1), ...OUTER_RIGHT], {
    ...outer,
    seed: 40,
    isFinerNearby: true,
    topOf(x, z, lineX, lineZ) {
      if (lineX > JOINTS[0][0] + 0.5 && lineX < JOINTS[1][0] - 0.5 && lineZ < 0) {
        return lipHeight(lineX, lipEdge(lineX)) - 1.9;
      }
      return plainHeight(x, z);
    },
  });
  await rest();
  stackBoulders(rock, quality, CLIFF, { topAt: plainHeight, low: sizes.stackLow, out: 1.5, lean: 0.16, seed: 5 });
  stackBoulders(rock, quality, LEDGE, { topAt() { return -4.5; }, low: sizes.stackLow - 8, out: 2, lean: 0.05, seed: 11, size: 1.3, hasBacks: true });
  stackBoulders(rock, quality, OUTCROP, { topAt: plainHeight, low: sizes.stackLow, out: 1, lean: 0.1, seed: 17, size: 1.2 });
  await rest();
  buildPlain(rock, sizes.plain);
  await rest();
  for (const peak of PEAKS) {
    buildPeak(rock, peak, sizes.peak);
  }
  buildFloor(floor, sizes.floor);
  await rest();
  buildLip(floor, sizes.lip);
  buildBasin(sand, sizes.turns);
  const land = { rock: rock.build(), floor: floor.build(), sand: sand.build() };
  await rest();
  heights.fill(NO_GROUND);
  noteHeights(land.rock);
  noteHeights(land.floor);
  noteHeights(land.sand);
  return land;
}
