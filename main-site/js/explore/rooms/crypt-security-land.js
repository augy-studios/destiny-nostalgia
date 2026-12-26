// Explore, Restricted: the land round the building on Europa, after pictures 01
// to 08 of the raid's own place: the snow you arrive on, the court's edge over a
// misty valley, the dark gap along the building's foot, the pale ice wall behind
// you, the great cliff that hangs over the roof, and far mountains.
// x goes east (the valley), z south (behind the building), y up.
import { shellGapAt } from "./crypt-security-plan.js";
import { makeRandom, noiseAt, rise, unitOf } from "./crypt-security-shaper.js";

const OUTER = 880;
// The land's net is finest here, and this many pieces wide.
const NET_MIDDLE = [0, -38];
const NET_FINE = 80;
const NET_PIECES = { low: 74, medium: 124, high: 206 };
const LUMP_STEP = { low: 12, medium: 5, high: 2.6 };
// How far apart the corners of the great overhang lie, in metres.
const BODY_STEP = { low: 3.6, medium: 2, high: 1.05 };
// Heights: the court, the ledge at the building's foot, the valley, the ice plateau.
export const COURT = -2.4;
// The round mat with the stools, trodden free of snow: x and z.
export const MAT = [-2.7, -47.6];
const FOOT = -13.4;
const VALLEY = -46;
const PLATEAU = 23;
// Where the snow ends over the valley, as [z, x], and over the gap, as [x, z].
const VALLEY_EDGE = [[-30, 7], [-45, 7.4], [-50, 9.5], [-56, 15], [-66, 27], [-88, 42], [-120, 66], [-170, 116], [-900, 700]];
const GAP_EDGE = [[-900, -52], [-40, -50], [-28, -47], [-18, -44], [-13.5, -41], [-11.5, -30], [900, -30]];
// The ring that the pale ice wall stands on.
const WALL_MIDDLE = [-8, -44];
const WALL_REACH = 50;

// Reads a height off a line of [place, height] points.
function along(points, value) {
  for (let index = 1; index < points.length; index += 1) {
    const [before, low] = points[index - 1];
    const [after, high] = points[index];
    if ((value - before) * (value - after) <= 0) {
      return low + ((high - low) * (value - before)) / (after - before);
    }
  }
  return points[points.length - 1][1];
}

// How far inside the edge of the snow you arrive on a place lies, in metres.
function snowShareAt(x, z) {
  const wander = (noiseAt(x * 0.16 + 3, z * 0.16 + 60) - 0.5) * 5;
  const overValley = along(VALLEY_EDGE, Math.min(-30, z)) - x + wander * rise(-36, -48, z);
  const overGap = along(GAP_EDGE, x) - z + wander * 0.6 * rise(-13, -17, x);
  return Math.min(overValley * 0.85, overGap);
}

// The far mountains: broad ranges with a crest, whose flanks run down in spurs.
// Nothing in them is narrower than the land's net can show out there.
function mountainAt(x, z) {
  const bentX = x + (noiseAt(x * 0.004 + 80, z * 0.004 + 2) - 0.5) * 190;
  const bentZ = z + (noiseAt(x * 0.004 + 17, z * 0.004 + 55) - 0.5) * 190;
  const range = 1 - Math.abs(noiseAt(bentX * 0.0029 + 40, bentZ * 0.0029 + 11) * 2 - 1);
  const spur = 1 - Math.abs(noiseAt(bentX * 0.0078 + 9, bentZ * 0.0078 + 31) * 2 - 1);
  const tall = range ** 1.6;
  return tall * 128 + spur * (12 + 40 * tall);
}

// The height of the snow or the ice at a place.
export function landAt(x, z) {
  const gap = shellGapAt(x, z);
  const small = noiseAt(x * 0.17 + 30, z * 0.17) - 0.5;
  const far = Math.hypot(x, z + 40);
  // All that belongs to the place itself sinks into the open land further out.
  const own = 1 - rise(95, 205, far + (noiseAt(x * 0.03 + 9, z * 0.03 + 70) - 0.5) * 60);
  let height = FOOT + small * 1.2 + (VALLEY - FOOT) * rise(3, 62, gap) + (noiseAt(x * 0.045, z * 0.045) - 0.5) * 16 * rise(8, 60, gap);
  // The snow you arrive on: nearly flat by the court, a long slope behind.
  const isSnow = rise(-2.6 - 9 * rise(-56, -82, z) - (1 - own) * 30, 0.4, snowShareAt(x, z)) * own;
  if (isSnow > 0) {
    const slope = Math.max(0, -z - 50) * 0.045 + (noiseAt(x * 0.06 + 11, z * 0.06 + 4) - 0.5) * 2.6 * rise(-46, -62, z);
    // Drifts against the decks, and a trodden hollow in the middle.
    const onMat = rise(4, 2.4, Math.hypot(x - MAT[0], z - MAT[1]));
    const drift = (noiseAt(x * 0.33 + 5, z * 0.21 + 40) - 0.4) * 0.8 * (1 - onMat) - 0.12 * onMat;
    height = height * (1 - isSnow) + (COURT + slope + drift) * isSnow;
  }
  // The ice plateau, west behind the cliff and north behind the ice wall.
  const west = rise(-43, -57, x + (noiseAt(z * 0.05 + 7, 3) - 0.5) * 12) * rise(120, 60, z);
  const away = Math.hypot(x - WALL_MIDDLE[0], z - WALL_MIDDLE[1]);
  const north = rise(WALL_REACH, WALL_REACH + 7, away) * rise(30, 8, x + (z + 94) * 0.25) * rise(-50, -66, z);
  // Where the building comes out of the ice again behind the cliff, round the hall,
  // the ice only reaches up to its eave. Inside its walls there is none.
  const bare = rise(-92, -104, x) * rise(46, 24, gap);
  const high = Math.max(west, north) * own * (1 - bare);
  // The back of the great cliff, which carries what hangs over the roof.
  const spur = Math.exp(-(((x + 80) / 25) ** 2) - ((z + 6) / 42) ** 2) * (12 + 30 * noiseAt(x * 0.055 + 4, z * 0.055));
  height = height * (1 - high) + (PLATEAU + noiseAt(x * 0.03 + 21, z * 0.03 + 2) * 14 + spur) * high;
  height += (4 + small * 3 - height) * bare * rise(0.5, 5, gap);
  // Mountains a good way off, all round.
  height += rise(170, 460, far) * (1 - 0.45 * rise(500, 800, far)) * (mountainAt(x, z) - 26) + rise(110, 200, far) * noiseAt(x * 0.02, z * 0.02 + 8) * 14;
  return height;
}

// The way up from the land at a place.
function normalAt(x, z) {
  const step = 0.5 + Math.hypot(x, z + 40) * 0.008;
  const slopeX = (landAt(x + step, z) - landAt(x - step, z)) / (step * 2);
  const slopeZ = (landAt(x, z + step) - landAt(x, z - step)) / (step * 2);
  return unitOf([-slopeX, 1, -slopeZ]);
}

// Lays the land as one net, fine round the court and wide far off.
async function addLand(shaper, quality, rest) {
  const pieces = NET_PIECES[quality];
  // Where a line of the net runs, seen from the middle.
  function lineAt(index) {
    const share = (index / pieces) * 2 - 1;
    return NET_FINE * share + (OUTER - NET_FINE) * Math.sign(share) * Math.abs(share) ** 4.2;
  }
  const lines = Array.from({ length: pieces + 1 }, (unused, index) => { return lineAt(index); });
  const rows = [];
  const ways = new Map();
  for (const [index, deep] of lines.entries()) {
    rows.push(lines.map((across) => {
      const x = across + NET_MIDDLE[0];
      const z = deep + NET_MIDDLE[1];
      const at = [x, landAt(x, z), z];
      ways.set(at, normalAt(x, z));
      return { at, sheet: [x, z] };
    }));
    if (index % 24 === 0) {
      await rest();
    }
  }
  shaper.use("snow", [0.60, 0.66, 0.78]);
  shaper.net(rows, () => { return [0, 1, 0]; }, { normalOf(at) { return ways.get(at); } });
}

// How low the land's underside lies at a place.
export function rootAt(x, z) {
  const share = Math.min(1, Math.hypot(x - NET_MIDDLE[0], z - NET_MIDDLE[1]) / (OUTER * 1.02)) ** (1 / 1.5);
  return -62 - (1 - share) * 60 - noiseAt(x * 0.02 + 60, z * 0.02 + 3) * 46 * (1 - share * 0.5);
}

// What the land looks like from below: a great root of old ice.
function addUnderside(shaper) {
  const rows = [];
  const spokes = 48;
  for (let ring = 0; ring <= 14; ring += 1) {
    const share = ring / 14;
    const reach = OUTER * 1.02 * share ** 1.5;
    rows.push(Array.from({ length: spokes + 1 }, (unused, spoke) => {
      const angle = ((spoke % spokes) / spokes) * Math.PI * 2;
      const x = Math.sin(angle) * reach + NET_MIDDLE[0];
      const z = Math.cos(angle) * reach + NET_MIDDLE[1];
      return { at: [x, rootAt(x, z), z], sheet: [x, z] };
    }));
  }
  shaper.use("root", [0.13, 0.17, 0.27]);
  shaper.net(rows, () => { return [0, -1, 0]; });
}

// A long body of ice that leans out along `spine`, a list of [place, thickness,
// depth], thinner towards its end. Its worn faces are the shader's.
function addBody(shaper, spine, step) {
  // The spine's point at a share of the way, between its given ones.
  function spineAt(share) {
    const reach = Math.min(spine.length - 1.0001, share * (spine.length - 1));
    const index = Math.floor(reach);
    const part = reach - index;
    const four = [index - 1, index, index + 1, index + 2].map((at) => { return spine[Math.min(spine.length - 1, Math.max(0, at))].flat(); });
    // A smooth curve through all of them.
    return four[1].map((unused, axis) => {
      const [before, first, second, after] = four.map((one) => { return one[axis]; });
      return 0.5 * (2 * first + (second - before) * part + (2 * before - 5 * first + 4 * second - after) * part ** 2 + (3 * first - before - 3 * second + after) * part ** 3);
    });
  }
  let long = 0;
  for (let index = 1; index < spine.length; index += 1) {
    long += Math.hypot(...[0, 1, 2].map((axis) => { return spine[index][0][axis] - spine[index - 1][0][axis]; }));
  }
  const rings = Math.round(long / step);
  const sides = Math.round((Math.max(...spine.map((one) => { return one[1] + one[2]; })) * 3.1) / step);
  const rows = Array.from({ length: rings + 1 }, (unused, ring) => {
    const share = ring / rings;
    const [x, y, z, thick, deep] = spineAt(share);
    const ahead = spineAt(Math.min(1, share + 0.02));
    const behind = spineAt(Math.max(0, share - 0.02));
    const way = unitOf([ahead[0] - behind[0], ahead[1] - behind[1], 0]);
    // The end closes in a blunt snout.
    const closed = Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (share - 0.86) / 0.14) ** 2));
    return Array.from({ length: sides + 1 }, (nothing, side) => {
      const angle = ((side % sides) / sides) * Math.PI * 2;
      const outward = [-way[1] * Math.sin(angle), way[0] * Math.sin(angle), Math.cos(angle)];
      const flat = [x + outward[0] * thick * closed, y + outward[1] * thick * closed, z + outward[2] * deep * closed];
      const broad = (noiseAt(flat[0] * 0.07 + 9, flat[2] * 0.07 + flat[1] * 0.06) - 0.5) * 5 * Math.min(1, thick / 9);
      const middling = (noiseAt(flat[0] * 0.21 + flat[1] * 0.12, flat[2] * 0.19 + flat[1] * 0.1 + 30) - 0.5) * 2.6;
      const push = (middling + broad) * Math.min(1, thick / 5) * closed;
      return { at: [0, 1, 2].map((axis) => { return flat[axis] + outward[axis] * push; }), sheet: [1, side], outward };
    });
  });
  // Every corner's own way out, from its neighbours on the net.
  const ways = new Map();
  rows.forEach((row, ring) => {
    row.forEach((spot, side) => {
      const next = rows[Math.min(rings, ring + 1)][side].at;
      const last = rows[Math.max(0, ring - 1)][side].at;
      const left = row[(side + 1) % sides].at;
      const right = row[(side + sides - 1) % sides].at;
      const first = [0, 1, 2].map((axis) => { return next[axis] - last[axis]; });
      const second = [0, 1, 2].map((axis) => { return left[axis] - right[axis]; });
      let normal = unitOf([first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]]);
      if (normal[0] * spot.outward[0] + normal[1] * spot.outward[1] + normal[2] * spot.outward[2] < 0) {
        normal = normal.map((value) => { return -value; });
      }
      ways.set(spot.at, normal);
    });
  });
  rows.slice(0, -1).forEach((row, ring) => {
    const part = [row, rows[ring + 1]];
    shaper.net(part, (place) => { return ways.get(place); }, { normalOf(place) { return ways.get(place); } });
  });
  // For the shadows, a row of slanted boxes a little smaller than the ice.
  for (let index = 1; index < spine.length; index += 1) {
    const [from, thickFrom, deepFrom] = spine[index - 1];
    const [to, thickTo, deepTo] = spine[index];
    const way = unitOf([to[0] - from[0], to[1] - from[1], 0]);
    const middle = [0, 1, 2].map((axis) => { return (from[axis] + to[axis]) / 2; });
    const half = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
    const planes = [];
    for (const [side, reach] of [[way, half], [[-way[1], way[0], 0], (thickFrom + thickTo) * 0.33], [[0, 0, 1], (deepFrom + deepTo) * 0.33]]) {
      const far = side[0] * middle[0] + side[1] * middle[1] + side[2] * middle[2];
      planes.push([...side, far + reach], [-side[0], -side[1], -side[2], reach - far]);
    }
    shaper.solid(planes, middle, half + thickFrom + deepFrom);
  }
}

// The great cliff on the right that leans out over the roof, up to its spikes:
// two tongues, one over the other. The line of its underside follows picture
// 01, seen from the snow, and its two ends picture 08.
function addOverhang(shaper, random, quality) {
  const step = BODY_STEP[quality];
  shaper.use("mass", [0.175, 0.248, 0.415], 1);
  addBody(shaper, [
    [[-78, -2, -8], 22, 36], [[-64, 14, -10], 20, 33], [[-49, 30, -14], 16.5, 29], [[-33, 42.5, -18], 13.5, 24], [[-18, 51, -23], 10, 18], [[-5, 57, -29], 5.5, 9],
  ], step);
  shaper.use("mass", [0.160, 0.228, 0.390], 1);
  addBody(shaper, [
    [[-60, 2, -20], 12, 16], [[-47, 17, -22], 11, 15], [[-35, 26.5, -24], 9, 12], [[-24, 33, -27], 7, 8.5], [[-13.5, 38, -31], 3.4, 4.5],
  ], step);
  // The rows of long spikes at both ends (picture 08).
  shaper.use("mass", [0.34, 0.44, 0.56]);
  for (const [at, count, wide] of [[[-4.5, 55.5, -33], 13, 4.6], [[-6.5, 46.8, -28], 15, 5]]) {
    for (let index = 0; index < count; index += 1) {
      const from = [at[0] - 3 + random() * 1.5, at[1] + (random() - 0.5) * 4.4, at[2] + (random() - 0.5) * wide * 1.6];
      const long = 5 + random() * 7;
      shaper.tube([from, [from[0] + long * 0.45, from[1] + 0.2 + random() * 0.3, from[2] - long * 0.1], [from[0] + long, from[1] + 0.3, from[2] - long * 0.2]], 0.35 + random() * 0.5, 5, 0.02);
    }
  }
}

// The pale blocks at the right end of the building: a wall of great slabs from
// the gap at its foot up to where the overhang springs from (01, 03 and 08).
function addRightCliff(shaper, random, step) {
  const lumps = [
    [[-41, -3, -39], [6.5, 13, 6], 0.2, [0.05, 0], 0.95], [[-47, 6, -47], [7.5, 15, 6.5], 0.35, [0.05, 0], 1.1],
    [[-44, -6, -50], [6, 8, 5.5], 0.1, [0, 0], 1], [[-53, 14, -55], [8, 17, 7], 0.55, [0.05, 0], 1.15],
    [[-51, 0, -60], [6.5, 11, 7], 0.8, [0.1, -0.05], 1.1], [[-45, -5, -61], [4, 6.5, 4.5], 0.5, [0, 0], 1],
    [[-36.5, -10, -36], [4.5, 6.5, 4], 0.3, [0, 0], 0.8], [[-33, -12, -42], [5, 4, 4.5], 0.6, [0, 0], 0.85],
    [[-50, 24, -41], [9, 13, 9], 0.2, [0.15, 0], 0.95], [[-57, 32, -52], [10, 13, 9], 0.6, [0.1, 0], 1.1], [[-44, 14, -36], [6.5, 9, 7], 0.5, [0.1, 0], 0.85],
    [[-60, 44, -40], [12, 13, 11], 0.4, [0.2, 0], 0.9], [[-64, 26, -64], [10, 17, 9], 0.9, [0, 0], 1.1],
    [[-44, 6, -42], [6, 8, 6], 0.7, [0.1, 0], 1], [[-49, 16, -47], [8, 9, 7], 0.9, [0, 0], 1.15], [[-47, -2, -55], [7, 7, 6], 1.1, [0, 0.1], 1.05], [[-52, 40, -30], [11, 11, 10], 0.8, [0.2, 0], 0.8],
    // Behind the building, where it runs into the ice.
    [[-60, 6, 30], [10, 18, 9], 0.3, [0, 0], 0.9], [[-50, -4, 33], [8, 12, 7], 0.7, [0, 0], 0.95], [[-63, 22, 22], [10, 15, 12], 0.2, [0.1, 0], 0.85], [[-41, -8, 32], [5, 7, 5], 0.4, [0, 0], 0.9],
  ];
  for (const [at, size, turn, lean, shade] of lumps) {
    shaper.use("ice", [0.45 * shade, 0.48 * shade, 0.54 * shade]);
    shaper.lump(random, at, size, { cuts: 22, turn, lean, step, square: 0.86 });
  }
}

// The wall of slabs behind you (picture 07): they stand side by side close
// behind the hut, taller further back, out of the top of the picture.
function addPaleWall(shaper, random, step) {
  const rows = [
    // Reach, places along it, how high its middle stands, and the slabs' size.
    { reach: 49, count: 18, high: 3.5, size: [7, 9.5, 4.6], lean: 0.10 },
    { reach: 55.5, count: 17, high: 14, size: [9, 12, 5.5], lean: 0.06 },
    { reach: 63, count: 13, high: 26, size: [11.5, 12, 7], lean: 0 },
  ];
  for (const { reach, count, high, size, lean } of rows) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.PI * (1.10 + ((index + (random() - 0.5) * 0.35) / (count - 1)) * 0.62);
      const own = reach + random() * 2.6;
      const x = WALL_MIDDLE[0] + Math.cos(angle) * own;
      const z = WALL_MIDDLE[1] + Math.sin(angle) * own;
      // It gets lower towards the way in.
      const left = rise(34, 6, x);
      const shade = 0.86 + random() * 0.30;
      const large = 0.80 + random() * 0.45;
      // Its broad side faces the court.
      const turn = Math.PI / 2 - angle + (random() - 0.5) * 1.0;
      const top = [-Math.cos(angle) * lean + (random() - 0.5) * 0.24, -Math.sin(angle) * lean * 0.5];
      const tall = size[1] * (0.85 + random() * 0.4) * (0.35 + 0.65 * left);
      shaper.use("ice", [0.50 * shade, 0.54 * shade, 0.62 * shade]);
      shaper.lump(random, [x, high * left - 2, z], [size[0] * large, tall, size[2]], { cuts: 20, turn, lean: top, step, square: 0.88 });
    }
  }
  // Broken pieces that lean against the foot of the wall, by the hut.
  for (const [x, z, wide, tall] of [[-13.5, -87, 3.2, 8], [-9, -89, 3.4, 10.5], [-4, -88, 3, 7], [-15, -84, 1.8, 3.2], [-33, -80, 2.6, 5], [-37, -74, 3.4, 7], [2, -89, 3.8, 6], [-28.5, -80.5, 1.7, 2.6], [8, -88, 3, 5]]) {
    const shade = 0.95 + random() * 0.25;
    shaper.use("ice", [0.50 * shade, 0.54 * shade, 0.62 * shade]);
    shaper.lump(random, [x, tall * 0.5 - 2, z], [wide, tall, wide * 0.62], { cuts: 16, turn: random() * 0.8 - 0.4, lean: [(random() - 0.5) * 0.4, 0.12], step: step * 0.6, square: 0.86 });
  }
}

// Blocks that lie about: the big ones on both sides of the way in (picture 01),
// broken slabs along the edges, and more down in the gap and the valley.
function addLooseIce(shaper, random, quality, step) {
  const known = [
    [[8.2, -1.2, -60.5], [2.3, 4.6, 1.7], -0.5, [-1.1, 0.1], 0.75], [[11, -2.2, -62.5], [2, 3, 1.5], -0.8, [-0.9, 0], 0.7],
    [[-22, 1.2, -66], [3.4, 5, 4.2], 0.4, [-0.25, 0.1], 0.5], [[-32, 0, -57], [4.4, 6, 4], 1.2, [-0.2, 0], 0.55],
    [[-19.5, -0.6, -70], [2, 2.6, 2.2], 0.9, [0, 0], 0.5], [[-38, 3, -68], [5, 8, 5], 0.2, [-0.1, 0], 0.6],
    [[-26, -1.6, -50], [3.6, 0.8, 2.2], 0.3, [0, 0], 1.2], [[-20, -1.9, -48.5], [3.4, 0.7, 1.7], -0.2, [0, 0], 1.25],
  ];
  for (const [at, size, turn, lean, shade] of known) {
    shaper.use("ice", [0.42 * shade, 0.49 * shade, 0.63 * shade]);
    shaper.lump(random, at, size, { cuts: 18, turn, lean, step: step * 0.45, square: 0.86 });
  }
  // The ice under the snow stands bare along the court's edges, in blocks that
  // go down into the gap and the valley, with their tops in the snow (05).
  const edges = [];
  for (let z = -53; z > -128; z -= 5.2) {
    edges.push([along(VALLEY_EDGE, z) - 1.6, z, -0.35]);
  }
  for (let x = -17; x > -40; x -= 4.6) {
    edges.push([x, along(GAP_EDGE, x) - 1.2, 1.4]);
  }
  for (const [x, z, turn] of edges) {
    const shade = 0.8 + random() * 0.35;
    shaper.use("ice", [0.38 * shade, 0.44 * shade, 0.58 * shade]);
    const top = landAt(x - 2.4 * Number(turn < 0), z - 2.4 * Number(turn > 0));
    const tall = 5.5 + random() * 2.5;
    shaper.lump(random, [x + random(), top - tall * 0.86 + random() * 0.5, z], [2.7 + random() * 1.4, tall, 3 + random()], { cuts: 12, square: 0.88, turn: turn + (random() - 0.5) * 0.5, step });
  }
  const counts = { low: 20, medium: 62, high: 130 };
  for (let index = 0; index < counts[quality]; index += 1) {
    let x = 0;
    let z = 0;
    let size = 0.6 + random() ** 2 * 3.4;
    if (index % 3 === 0) {
      // Along the edge over the valley.
      z = -53 - random() * 81;
      x = along(VALLEY_EDGE, z) - 1.6 + random() * 5;
    } else if (index % 3 === 1) {
      // Down in the gap and along the foot of the building.
      x = -36 + random() * 23;
      z = -34 - random() * 10;
      size *= 0.8;
    } else {
      // Down in the valley, larger the further out.
      const angle = -0.9 + random() * 2.9;
      const reach = 50 + random() ** 1.3 * 120;
      x = 6 + Math.cos(angle) * reach;
      z = Math.sin(angle) * reach;
      size = 1.5 + random() ** 2 * 9;
    }
    const shade = 0.7 + random() * 0.45;
    shaper.use("ice", [0.38 * shade, 0.45 * shade, 0.60 * shade]);
    // It rests on the lowest land under it, so none stands free on a slope.
    const foot = Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([acrossX, acrossZ]) => {
      return landAt(x + acrossX * size * 0.9, z + acrossZ * size * 0.9);
    }));
    shaper.lump(random, [x, foot + size * 0.05, z], [size * (0.7 + random() * 0.7), size * (0.5 + random() * 0.8), size * (0.7 + random() * 0.6)], { cuts: 14, square: 0.85, turn: random() * 3, lean: [(random() - 0.5) * 0.7, (random() - 0.5) * 0.7], step, isSolid: size > 1 });
  }
}

// Builds all the land; `rest` lets the page breathe. The snow goes into `shaper`
// and its underside into `root`; the ice goes into `ice`.
export async function buildLand({ shaper, root, ice }, quality, rest) {
  const random = makeRandom(4177);
  const step = LUMP_STEP[quality];
  await addLand(shaper, quality, rest);
  addUnderside(root);
  addOverhang(ice, random, quality);
  await rest();
  addRightCliff(ice, random, step);
  addPaleWall(ice, random, step);
  await rest();
  addLooseIce(ice, random, quality, step);
}
