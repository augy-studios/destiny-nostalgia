// The four cables of Reestablish Power, their twenty nodes and the arrow boxes at the starts. The ways
// follow CIRCUITS in js/games/reestablish-power-map.js and the pictures: loops under the roofs' edges
// (07, 10), loose bends in the sand (03, 14), up through the hole in the floor (13).
// A dark cable is pale yellow. One with power glows blue-white, and the glow runs along it.

import { add, createShaper, cross, distance, frameFor, smoothLine, unit } from "./reestablish-power-scene-shapes.js";
import { ORANGE } from "./reestablish-power-scene-parts.js";
import { FLOOR } from "./reestablish-power-scene-rooms.js";
import { groundAt, HATCH_HALF, HATCH_MIDDLE, ROOF } from "./reestablish-power-scene-town.js";
import { FIRST_NODES } from "../games/reestablish-power-map.js";

const CABLE = 0.17;
const SPREAD_MILLISECONDS = 650;
const PETAL_MILLISECONDS = 260;
// How far off the soft light round a node is still drawn, in metres.
const FAR_LIGHT = 38;

// Every node by its number: its middle, the way it faces, the zone it's in, its size (half its
// width from tip to tip) and where on it the cable goes in (across, up).
export const NODE_PLACES = [
  { at: [-20.45, 8.9, 65.92], faces: [0, 0, -1], zone: "small", size: 0.72, plug: [0, 1] },
  { at: [-21.55, 8.85, 34.42], faces: [0, 0.12, 1], zone: "outside", size: 0.95, plug: [0.1, -1] },
  { at: [-12.6, 4.02, 30.9], faces: [0.62, -0.78, 0], zone: "outside", size: 0.8, plug: [0.2, 0.4] },
  { at: [-23.2, 9.3, 15.7], faces: [0, 0, -1], zone: "top", size: 0.74, plug: [-1, 0] },
  { at: [-21.3, 8.75, -4.7], faces: [1, 0, 0], zone: "outside", size: 0.86, plug: [-1, 0] },
  { at: [-2.35, 0.66, -2.15], faces: [0, 1, 0], zone: "outside", size: 0.95, plug: [-1, 0], isFlat: true },
  { at: [-57.7, 3.15, 9.5], faces: [1, 0, 0], zone: "ravine", size: 0.72, plug: [0, -1] },
  { at: [-23.2, 2.3, 4.3], faces: [0.15, 0, 1], zone: "hall", size: 0.8, plug: [0.6, -0.6] },
  { at: [-17, 3.15, 41.35], faces: [-1, 0, 0], zone: "hall", size: 0.8, plug: [-1, -0.1] },
  { at: [-2.35, 0.66, 0.15], faces: [0, 1, 0], zone: "outside", size: 0.95, plug: [-1, 0], isFlat: true },
  { at: [20.4, 4.0, -8.12], faces: [0, 0, -1], zone: "outside", size: 0.9, plug: [0.9, 0] },
  { at: [21.5, 9.0, 43.68], faces: [0, 0, -1], zone: "outside", size: 0.8, plug: [0, -1] },
  { at: [23.6, 9.35, 15.8], faces: [0, 0, -1], zone: "lab", size: 0.76, plug: [0, -1] },
  { at: [2.35, 0.66, -2.15], faces: [0, 1, 0], zone: "outside", size: 0.95, plug: [1, 0], isFlat: true },
  { at: [24.4, -2.9, 47.6], faces: [0, 0, -1], zone: "crawl", size: 0.78, plug: [0, -1] },
  { at: [28.32, 2.75, 43.9], faces: [-1, 0, 0], zone: "right", size: 0.8, plug: [0.8, 0.1] },
  { at: [28.32, 2.6, 31.1], faces: [-1, 0, 0], zone: "right", size: 0.86, plug: [0.6, -0.7] },
  { at: [17.05, 2.45, 26.75], faces: [1, 0, 0.12], zone: "right", size: 0.8, plug: [0, -1] },
  { at: [17.6, 2.35, 25.0], faces: [-0.2, 0, -1], zone: "outside", size: 0.8, plug: [0, -1] },
  { at: [2.35, 0.66, 0.15], faces: [0, 1, 0], zone: "outside", size: 0.95, plug: [1, 0], isFlat: true },
];

// The arrow boxes: where, the way they face, how far their arrow is turned from up (clockwise, as
// seen from the front), their zone and size.
const ARROW_BOXES = [
  [[-20.45, 10.05, 65.95], [0, 0, -1], 0, "small", 0.62],
  [[-20.45, 10.95, 65.95], [0, 0, -1], 0, "small", 0.62],
  [[-57.75, 3.15, 8.2], [1, 0, 0], 90, "ravine", 0.8],
  [[-57.75, 3.15, 10.8], [1, 0, 0], 90, "ravine", 0.8],
  [[21.95, 4.0, -8.0], [0, 0, -1], 90, "outside", 1.02],
  [[18.85, 4.0, -8.0], [0, 0, -1], 90, "outside", 1.02],
  [[25.75, -2.9, 47.62], [0, 0, -1], -90, "crawl", 0.7],
];

// A place on the ground, on a roof or on the floor of the buildings, with the cable lying on it.
function sand(x, z) {
  return [x, groundAt(x, z) + CABLE * 0.8, z];
}
function roof(x, z) {
  return [x, ROOF + CABLE + 0.02, z];
}
function floor(x, z) {
  return [x, FLOOR + CABLE, z];
}

// The ways from node to node: ROUTES[circuit][leg] goes from node `leg` to node `leg + 1`, and
// leaves out where it plugs in.
const ROUTES = [
  [
    [[-20.45, 11.18, 65], [-20.4, 11.2, 60], [-20.4, 11.1, 56.4], [-20.5, 10.4, 55.3], [-20.9, 8.2, 54.6], [-20.9, 7.74, 52], [-20.8, 7.7, 49.4], roof(-20.2, 47.4), roof(-18.2, 43.4), roof(-18.6, 39.6), roof(-20.8, 37), [-21.4, 7.5, 35.2]],
    [[-21.3, 7.5, 35.2], roof(-20.2, 36.4), roof(-17.6, 36.2), roof(-15.6, 32.4), [-14.3, 7.95, 28.6], [-13.2, 7.75, 27.4], [-12.35, 6.9, 27.1], [-12.25, 5.4, 27.4], [-12.6, 3.7, 28], [-12.5, 3.25, 28.9], [-12.5, 3.7, 29.9]],
    [[-12.45, 3.75, 30], [-12.4, 2.9, 28.8], [-12.6, 3.3, 27.4], [-13, 4.35, 26.6], [-12.6, 3.7, 25.6], [-12.5, 3.05, 24.6], [-12.9, 3.6, 23.3], [-13.3, 4.7, 22.3], [-13.1, 3.4, 21.2], [-12.9, 1.6, 20.6], [-12.95, 3.9, 20.2], [-13, 7.4, 19.9], [-13.6, 8.8, 18.6], [-14.6, 8.3, 16.6], roof(-16.2, 13.6), roof(-17.6, 9.4), [-18.2, 8.4, 7.2], [-18.8, 11, 6.9], [-20.6, 11.65, 6.9], [-24.6, 11.7, 6.9], [-26, 11.3, 6.95], [-26.2, 10.5, 7.7], [-25.9, 10.4, 9.6], [-25.3, 10.5, 11.8], [-25.2, 9.95, 12.8], [-24.9, 10, 13.6], [-24.3, 10.45, 15], [-23.4, 10.45, 15.5], [-22.5, 10.42, 15.5], [-22.12, 10.1, 15.45], [-22.1, 9.6, 15.45]],
    [[-22.1, 9, 15.4], [-22.5, 8.2, 15], [-23.1, 7.5, 14], [-23.9, 7.24, 11.6], [-24.4, 7.22, 9], [-23.2, 7.22, 6.9], roof(-20.8, 6), roof(-18.6, 3.8), roof(-18, 1), roof(-19.2, -1.6), [-20.8, 8, -3.3]],
    [[-20.8, 7.9, -3.7], roof(-19.6, -3.9), roof(-17.6, -3.4), roof(-15.4, -4), [-13.8, 7.95, -4], [-12.7, 7.7, -4.1], [-12.1, 6.2, -4], [-12, 3, -3.8], [-11.6, 0.8, -3.6], sand(-10.6, -3.2), sand(-8.4, -1.4), sand(-6.2, -2.4), [-4.6, 0.4, -2.2]],
  ],
  [
    [[-57.4, 2.1, 9.6], [-56.8, 1.95, 10.2], [-55.6, 1.75, 11.2], [-53.6, 0.95, 12.6], [-51.8, 0.3, 14.4], [-49.6, 0.24, 15.4], [-47.4, 0.22, 14.2], [-45.4, 0.22, 12.4], [-42.6, 0.2, 11.6], [-37, 0.2, 12.4], [-31, 0.2, 11.6], floor(-27.6, 11.4), floor(-24.8, 9), floor(-22.8, 6.6), [-22.6, 0.9, 5]],
    [[-22.3, 0.9, 5], floor(-21.6, 6.8), floor(-19.4, 8.6), floor(-16.6, 8.8), [-14.6, 0.28, 8.6], sand(-11.6, 9.8), sand(-9.2, 13), sand(-9.2, 18), sand(-10.6, 23), sand(-10.6, 29), sand(-11.8, 34), [-15, 0.3, 36], floor(-17.8, 36.8), floor(-19.6, 38.6), [-19, 0.7, 39.7], [-18, 2.1, 40]],
    [[-17.8, 2.1, 40], [-18.6, 0.6, 38.7], floor(-18.4, 37.2), [-15.6, 0.3, 34.8], sand(-12.4, 32), sand(-9, 29), sand(-8.4, 23), sand(-7.6, 17.4), sand(-7.9, 12), sand(-7.2, 6), sand(-6.6, 1.8), [-4.6, 0.4, 0.3]],
  ],
  [
    [[18.2, 3.75, -8.3], [17.2, 2.9, -8.5], [16, 3.2, -8.5], [14.9, 4.35, -8.2], [13.7, 3.7, -7.6], [12.5, 3.1, -5.6], [12.5, 3.9, -3.6], [12.75, 4.4, -2.4], [12.5, 3.3, -0.6], [12.45, 2.9, 0.9], [12.6, 3.7, 2.8], [12.8, 4.4, 4], [12.5, 3.2, 6.2], [12.45, 2.95, 7.6], [12.6, 3.8, 9.6], [12.8, 4.4, 10.6], [12.6, 3.5, 13], [12.7, 4.2, 15.6], [13.2, 5, 18.4], [13.4, 6.6, 21], [13.6, 7.95, 23], [14.4, 8, 24.4], roof(16.2, 27), roof(17.4, 32), roof(19.4, 36), roof(20.6, 40), [21.4, 7.4, 42.8]],
    [[21.65, 7.4, 42.8], roof(22, 40), roof(21.6, 36.4), roof(18.8, 32), roof(17, 28), [15.6, 7.9, 24.6], [15.2, 7.8, 22.6], [15.2, 6.9, 20], [15.2, 7.8, 17.4], [15.4, 7.9, 15.6], roof(16.2, 13), roof(17.2, 8.6), roof(19.4, 6.2), [22.4, 7.25, 8.4], [23.8, 7.22, 11.4], [23.5, 7.7, 14.8]],
    [[23.75, 7.7, 14.8], [24.8, 7.22, 12.4], [24, 7.22, 8.6], roof(21.4, 5.4), roof(18, 2.6), roof(15.6, 0.2), [13.8, 7.95, -1.2], [12.7, 7.7, -1.6], [12, 6.2, -1.8], [11.9, 3, -2], [11.4, 0.7, -2.2], sand(10, -3), sand(8, -3.6), sand(6, -2.2), [4.6, 0.4, -2.2]],
  ],
  [
    [[24.4, -4, 47], [24.6, -4.75, 45.6], [25.4, -4.8, 43.4], [24.4, -4.8, 41.4], [24.1, -4.3, 40.2], [24.1, -2, 39.9], [24.2, 0.1, 40.2], [24.7, 0.62, 41], floor(25.6, 42), floor(27, 42.9), [27.5, 1.6, 43.1], [27.8, 2.7, 43]],
    [[27.8, 2.6, 43.2], [27.3, 1.3, 43.6], floor(26.4, 43.4), floor(25.6, 40), floor(26, 36), floor(25.8, 33), [27, 0.4, 32], [27.6, 1.5, 31.8]],
    [[27.6, 1.5, 31.6], [27, 0.35, 31], floor(24.6, 30.4), floor(21.4, 29.4), floor(18.9, 27.8), [18.1, 0.6, 27], [17.6, 1.5, 26.8]],
    [[17.6, 1.5, 27], [18.2, 0.5, 27.6], floor(18.3, 29), floor(16.4, 30), [14.6, 0.4, 29.4], [13.2, 1.4, 28.4], [12.7, 3.6, 27.4], [13.2, 4.5, 26], [14.4, 4.3, 24.9], [15.6, 3.2, 24.6], [16.4, 2.1, 24.5], [16.9, 1.75, 24.55]],
    [[17.2, 1.4, 24.55], sand(16.8, 23.4), sand(14.6, 21.2), sand(11.6, 19.6), sand(9, 16.4), sand(8.4, 11), sand(8.2, 5), sand(6.6, 1.4), [4.6, 0.4, 0.2]],
  ],
];

// Which part of the town a place is in.
function zoneOf([x, y, z]) {
  if (x < -43) {
    return "ravine";
  }
  if (x < -28.3 && y < 5) {
    return "tunnel";
  }
  if (x < -16.2 && y < 4.7) {
    return "hall";
  }
  if (x > 16.6 && z > 25.7 && y < 4.7) {
    if (y < -0.1) {
      return "crawl";
    }
    return "right";
  }
  if (y > 6.9 && z > 55.7) {
    return "small";
  }
  if (x < -20 && y > 6.9 && z > 7.5 && z < 16) {
    return "top";
  }
  if (x > 19.4 && y > 6.9 && z > 7.3 && z < 16) {
    return "lab";
  }
  return "outside";
}

// The frame of a node: its middle and the ways right, up and forward.
function frameOf({ at, faces, isFlat }) {
  const front = unit(faces);
  let [right, up] = frameFor(front);
  if (isFlat === true) {
    [right, up] = [[1, 0, 0], [0, 0, -1]];
    // A square lying along the block, not a diamond.
    const share = Math.SQRT1_2;
    [right, up] = [add(right.map((value) => { return value * share; }), up, share), add(up.map((value) => { return value * share; }), right, -share)];
  }
  return { at, right, up, front };
}

/* The nodes. */

const LIFT = 0.17;
const TIP = 0.5;

// A node's four plates, as places, with the plates folded out by `open` from 0 to 1.
// Returns the corners of every plate, front and back.
function plateCorners({ at, right, up, front }, size, open) {
  const inner = size * 0.9;
  const corners = [right, up, right.map((value) => { return -value; }), up.map((value) => { return -value; })].map((way) => {
    return add(add(at, way, inner), front, LIFT);
  });
  const tip = add(at, front, LIFT + size * TIP);
  const plates = [];
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % 4];
    const middle = add(corner, add(next, corner, -1), 0.5);
    const edge = unit(add(next, corner, -1));
    // The tip swings out round the plate's outer edge.
    const reach = add(tip, middle, -1);
    const angle = open * 1.85;
    const side = cross(edge, reach);
    const along = edge[0] * reach[0] + edge[1] * reach[1] + edge[2] * reach[2];
    const swung = [0, 1, 2].map((axis) => {
      return middle[axis] + reach[axis] * Math.cos(angle) - side[axis] * Math.sin(angle) + edge[axis] * along * (1 - Math.cos(angle));
    });
    plates.push([corner, next, swung]);
  });
  return plates;
}

// The fixed part of a node: a steel box behind it, and double orange tubes round it (06).
function buildNodeFrame(shaper, place) {
  const frame = frameOf(place);
  const { size } = place;
  shaper.within(frame, () => {
    shaper.use("steel", [0.27, 0.26, 0.26], 0.03);
    shaper.within({ at: [0, 0, -0.12], roll: 45 }, () => {
      shaper.box([0, 0, 0], [size * 1.22, size * 1.22, 0.42], { bevel: 0.09 });
    });
    const corners = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const [far, z] of [[1, 0.1], [1.03, -0.02]]) {
      shaper.use("steel", ORANGE, 0.02);
      corners.forEach(([x, y], index) => {
        const [nextX, nextY] = corners[(index + 1) % 4];
        const from = [x * size * far, y * size * far, z];
        const to = [nextX * size * far, nextY * size * far, z];
        shaper.tube([add(from, add(to, from, -1), 0.05), add(from, add(to, from, -1), 0.5), add(from, add(to, from, -1), 0.95)], 0.045, { sides: 7 });
      });
    }
    shaper.use("steel", [0.3, 0.27, 0.25]);
    for (const [x, y] of corners) {
      shaper.box([x * size, y * size, 0.03], [0.15, 0.15, 0.22], { bevel: 0.04 });
    }
    // The dark inside that shows when it opens, with a few ribs.
    shaper.use("steel", [0.1, 0.1, 0.13]);
    shaper.within({ at: [0, 0, 0.12], roll: 45 }, () => {
      shaper.box([0, 0, 0], [size * 1.16, size * 1.16, 0.06], { bevel: 0.02 });
      for (const way of [-0.3, 0, 0.3]) {
        shaper.box([way * size, 0, 0.05], [0.05, size * 1.1, 0.08]);
      }
    });
    const [plugX, plugY] = place.plug;
    shaper.use("steel", [0.22, 0.21, 0.21]);
    shaper.box([plugX * size * 0.92, plugY * size * 0.92, -0.12], [0.42, 0.42, 0.36], { bevel: 0.06 });
  });
}

// The stands that hold a node where no wall does.
function buildNodeStands(shapers) {
  const outside = shapers("outside");
  // The one in the corner hangs on a post by the wall (4-5), the start one on the back wall of
  // the right building on a dark pillar with cables (3-1).
  outside.use("steel", [0.3, 0.27, 0.25], 0.05);
  outside.box([17.65, 1.6, 25.3], [0.34, 3.4, 0.3], { bevel: 0.05 });
  outside.box([20.4, 1.8, -7.6], [1.5, 4.6, 0.8], { bevel: 0.12 });
  outside.use("cells", [0.7, 0.62, 0.56]);
  outside.box([20.4, 1.5, -8.05], [0.9, 2.4, 0.2], { cells: { back: "vent" } });
  outside.use("steel", [0.12, 0.12, 0.13]);
  for (const side of [-1, 1]) {
    for (const shift of [0.62, 0.78, 0.94]) {
      outside.tube([[20.4 + side * shift * 0.7, 3.3, -8], [20.4 + side * shift, 2.4, -8.15], [20.4 + side * (shift + 0.1), 1.2, -8.1], [20.4 + side * shift, 0.2, -8]], 0.06, { sides: 6 });
    }
  }
  outside.use("steel", [0.34, 0.3, 0.27], 0.03);
  outside.box([20.4, 4, -7.85], [4.4, 0.3, 0.3], { bevel: 0.05 });
  // The ravine's stands on a short post under its frame.
  const ravine = shapers("ravine");
  ravine.use("steel", [0.3, 0.26, 0.23], 0.05);
  ravine.box([-58.15, 2.6, 9.5], [0.4, 1.7, 0.5], { bevel: 0.06 });
  ravine.box([-58, 3.15, 9.5], [0.24, 0.24, 3], { bevel: 0.05 });
  const crawl = shapers("crawl");
  crawl.use("steel", [0.3, 0.31, 0.33]);
  crawl.box([24.4, -3, 47.85], [0.5, 4, 0.3], { bevel: 0.05 });
}

/* The cables. */

// The whole way of one leg, from plug to plug.
function legLine(circuit, leg, step) {
  const first = NODE_PLACES[FIRST_NODES[circuit] + leg];
  const last = NODE_PLACES[FIRST_NODES[circuit] + leg + 1];
  function plugOf(place) {
    const { at, right, up, front } = frameOf(place);
    const [x, y] = place.plug;
    let far = place.size * 1.02;
    if (place.isFlat === true) {
      return add(add(at, [x, 0, 0], place.size * 1.1), [0, 1, 0], -0.2);
    }
    if (Math.abs(x) > 0.3 && Math.abs(y) > 0.3) {
      far *= 0.8;
    }
    return add(add(add(at, right, x * far), up, y * far), front, -0.1);
  }
  let start = plugOf(first);
  if (circuit === 0 && leg === 0) {
    start = [-20.45, 11.1, 65.8];
  } else if (circuit === 2 && leg === 0) {
    start = [18.5, 3.95, -8.1];
  }
  return smoothLine([start, ...ROUTES[circuit][leg], plugOf(last)], step);
}

// Makes the cables and nodes. `shapers(zone)` gives the shaper that the fixed parts of a zone go
// into. Returns { legs, cableParts(), plates(), arrowBoxes } for the scene to dress.
export function buildCables(THREE, shapers, detail) {
  const zones = new Map();
  let legIndex = 0;
  const legs = [];
  ROUTES.forEach((route, circuit) => {
    route.forEach((unused, leg) => {
      const line = legLine(circuit, leg, 0.42 / detail ** 0.55);
      // Cut where the cable goes from one part of the town into another.
      let from = 0;
      for (let index = 1; index <= line.length; index += 1) {
        const isEnd = index === line.length;
        if (isEnd || zoneOf(line[index]) !== zoneOf(line[from])) {
          const zone = zoneOf(line[from]);
          if (!zones.has(zone)) {
            zones.set(zone, createShaper(THREE, detail));
          }
          const to = Math.min(line.length - 1, index);
          if (to > from) {
            addTube(zones.get(zone), line, from, to, legIndex);
          }
          from = index;
        }
      }
      addClamps(shapers, line, legIndex);
      legs.push({ circuit, order: leg + 1, line });
      legIndex += 1;
    });
  });
  NODE_PLACES.forEach((place) => {
    buildNodeFrame(shapers(place.zone), place);
  });
  buildNodeStands(shapers);
  for (const [at, faces, turnBy, zone, size] of ARROW_BOXES) {
    const front = unit(faces);
    const [right, up] = frameFor(front);
    shapers(zone).within({ at, right, up, front }, () => {
      shapers(zone).within({ at: [0, 0, 0], roll: -turnBy }, () => {
        shapers(zone).use("cells", [1, 0.95, 0.9], 0.02);
        shapers(zone).box([0, 0, 0.02], [size, size, 0.2], { cells: { front: "arrow" }, bevel: 0.04 });
      });
    });
  }
  return {
    legs,
    // [zone, geometry] for the cables of every part of the town.
    cableParts: Array.from(zones, ([zone, shaper]) => { return [zone, shaper.build()[0][1]]; }),
  };
}

// A stretch of cable. Its tint carries which leg it is and how far along, for the glow.
function addTube(shaper, line, from, to, legIndex) {
  const places = line.slice(from, to + 1);
  shaper.use("cable");
  const last = line.length - 1;
  const sides = Math.max(5, Math.round(12 * shaper.detail ** 0.66));
  let side = null;
  const rows = places.map((place, index) => {
    const ahead = unit(add(line[Math.min(last, from + index + 1)], line[Math.max(0, from + index - 1)], -1));
    if (side === null) {
      [side] = frameFor(ahead);
    }
    const over = unit(cross(ahead, side));
    side = unit(cross(over, ahead));
    return Array.from({ length: sides }, (unused, step) => {
      const angle = (step / sides) * Math.PI * 2;
      return add(add(place, side, Math.cos(angle) * CABLE), over, Math.sin(angle) * CABLE);
    });
  });
  shaper.grid(rows, { isRound: true, tintAt: (unused, row) => { return [legIndex, (from + row) / last, 1]; } });
}

// Dark clamps round a cable, every now and then.
function addClamps(shapers, line, legIndex) {
  for (let index = 9 + (legIndex % 5); index < line.length - 6; index += 19) {
    const shaper = shapers(zoneOf(line[index]));
    shaper.use("steel", [0.14, 0.14, 0.15], 0.02);
    const way = unit(add(line[index + 1], line[index - 1], -1));
    shaper.tube([add(line[index], way, -0.09), add(line[index], way, 0.09)], CABLE + 0.035, { sides: 10 });
  }
}

const CABLE_FRAGMENT_START = `
  uniform float uFront[16];
  uniform float uPulse[16];
  uniform float uClock;
  uniform float uDim;
`;

// The shader lines that colour a cable: vTint.r is its leg, vTint.g how far along it is.
export const CABLE_SHADING = {
  start: CABLE_FRAGMENT_START,
  body: `
    int leg = int(vTint.r + 0.5);
    float front = 0.0;
    float pulse = 0.0;
    for (int index = 0; index < 16; index++) {
      if (index == leg) {
        front = uFront[index];
        pulse = uPulse[index];
      }
    }
    float power = 1.0 - smoothstep(front - 0.015, front + 0.004, vTint.g);
    float edgeOn = 1.0 - max(0.0, dot(normal, toEye));
    vec3 glow = mix(vec3(0.78, 1.34, 1.46), vec3(0.03, 0.24, 0.34), smoothstep(0.05, 0.85, edgeOn));
    // The glow isn't quite even along the way.
    glow *= 0.72 + 0.5 * close.g;
    float head = smoothstep(0.05, 0.0, abs(vTint.g - front)) * step(0.001, front) * step(front, 0.999);
    glow += vec3(1.8, 2.6, 3.0) * head;
    glow *= uDim;
    float wave = pow(0.5 + 0.5 * sin(vTint.g * 60.0 - uClock * 5.0), 6.0) * pulse;
    colour = mix(colour + vec3(0.75, 0.62, 0.2) * wave, glow * (0.85 + 0.6 * wave), power);
  `,
};

// Keeps the cables' glow and the nodes' plates up to date. `makePlates(zone)` gives a material for
// plates, with the uniforms uPower and uOpen.
export function createPower(THREE, { legs, cableUniforms, addMesh, makePlates, makeBall }) {
  const fronts = cableUniforms.uFront.value;
  const pulses = cableUniforms.uPulse.value;
  const nodes = NODE_PLACES.map((place) => {
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(8 * 9), 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", positions);
    const normals = new THREE.BufferAttribute(new Float32Array(8 * 9), 3);
    normals.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("normal", normals);
    const uvs = [];
    const tints = [];
    for (let plate = 0; plate < 8; plate += 1) {
      const isBack = plate % 2 === 1;
      // The cell "node" on the sheet of small things: third in its first row.
      for (const [u, v] of [[0.02, 0.02], [0.98, 0.02], [0.5, 0.98]]) {
        uvs.push((2 + u) / 4, 1 - (1 - v) / 4);
        if (isBack) {
          tints.push(0.35, 0.4, 0.5, 0);
        } else {
          tints.push(0.72, 0.7, 0.72, 0);
        }
      }
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    geometry.setAttribute("aTint", new THREE.BufferAttribute(new Float32Array(tints), 4));
    const material = makePlates(place.zone);
    const mesh = addMesh(place.zone, geometry, material);
    // It may be out of sight even with its plates folded out.
    mesh.frustumCulled = true;
    geometry.computeBoundingSphere();
    geometry.boundingSphere.center.set(...place.at);
    geometry.boundingSphere.radius = place.size * 2.2;
    const frame = frameOf(place);
    const ball = makeBall(place.zone, add(place.at, frame.front, LIFT + 0.22), place.size);
    return { place, frame, geometry, material, mesh, ball, open: -1, wanted: 0, power: 0, wantedPower: 0 };
  });

  function shape(node, open) {
    if (node.open === open) {
      return;
    }
    node.open = open;
    const positions = node.geometry.getAttribute("position");
    const normals = node.geometry.getAttribute("normal");
    plateCorners(node.frame, node.place.size, open).forEach((corners, index) => {
      const normal = unit(cross(add(corners[1], corners[0], -1), add(corners[2], corners[0], -1)));
      [corners, [corners[1], corners[0], corners[2]]].forEach((places, side) => {
        places.forEach((place, corner) => {
          const at = (index * 2 + side) * 3 + corner;
          const way = normal.map((value) => { return value * (1 - side * 2); });
          positions.setXYZ(at, ...add(place, way, 0.012));
          normals.setXYZ(at, ...way);
        });
      });
    });
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  }

  function moveTowards(value, goal, step) {
    if (value < goal) {
      return Math.min(goal, value + step);
    }
    return Math.max(goal, value - step);
  }

  return {
    nodes,
    // Takes what the view says. `isInstant` skips the moving.
    update(view, isInstant) {
      nodes.forEach((node, index) => {
        const { hasPower, openUntil } = view.nodes[index];
        node.wantedPower = Number(hasPower);
        node.wanted = Number(openUntil !== null);
      });
      legs.forEach((leg) => {
        leg.wanted = Number(view.circuits[leg.circuit].powered >= leg.order + 1);
        if (isInstant) {
          leg.front = leg.wanted;
        }
      });
      if (isInstant) {
        for (const node of nodes) {
          node.power = node.wantedPower;
          shape(node, node.wanted);
        }
      }
    },
    // A node that has just got its power folds out for a moment, as in picture 17.
    flash(index) {
      nodes[index].flashUntil = 700;
    },
    showCable(circuit) {
      legs.forEach((leg) => {
        leg.isShown = leg.circuit === circuit;
      });
    },
    // One step in time. Says whether anything still moves.
    step(milliseconds, isStill, eye) {
      let isMoving = false;
      legs.forEach((leg, index) => {
        if (leg.front === undefined) {
          leg.front = leg.wanted;
        }
        const before = leg.front;
        if (leg.wanted === 0) {
          leg.front = 0;
        } else {
          leg.front = moveTowards(leg.front, 1.05, milliseconds / SPREAD_MILLISECONDS);
        }
        isMoving = isMoving || before !== leg.front;
        fronts[index] = leg.front;
        pulses[index] = Number(leg.isShown === true && !isStill);
      });
      nodes.forEach((node, index) => {
        let goal = node.wanted;
        if (node.flashUntil > 0) {
          node.flashUntil -= milliseconds;
          goal = 1;
        }
        const next = moveTowards(Math.max(0, node.open), goal, milliseconds / PETAL_MILLISECONDS);
        isMoving = isMoving || next !== node.open || node.flashUntil > 0;
        shape(node, next);
        node.power = moveTowards(node.power, node.wantedPower, milliseconds / 400);
        node.material.uniforms.uPower.value = Math.max(node.power, next * 0.8);
        node.ball.setOpen(next, node.power);
        if (next === 0 && distance(node.place.at, eye) > FAR_LIGHT) {
          // From so far off the glowing plates do without the soft light round them.
          node.ball.mesh.visible = false;
        }
      });
      return isMoving;
    },
    dispose() {
      for (const node of nodes) {
        node.geometry.dispose();
      }
    },
  };
}
// The hatch's leaves: four plates that slide apart under the edge.
export function hatchLeaves(THREE) {
  const wide = (HATCH_HALF * 2) / 4;
  return [0, 1, 2, 3].map((index) => {
    const left = -HATCH_HALF + index * wide;
    const geometry = new THREE.BoxGeometry(wide, 0.28, HATCH_HALF * 2);
    geometry.translate(left + wide / 2, 0, HATCH_MIDDLE);
    const uvs = geometry.getAttribute("uv");
    const places = geometry.getAttribute("position");
    const tints = new Float32Array(places.count * 4);
    for (let point = 0; point < places.count; point += 1) {
      uvs.setXY(point, (places.getX(point) + HATCH_HALF) / (HATCH_HALF * 2), 1 - (places.getZ(point) - HATCH_MIDDLE + HATCH_HALF) / (HATCH_HALF * 2));
      tints.set([1, 1, 1, 0.12], point * 4);
    }
    geometry.setAttribute("aTint", new THREE.BufferAttribute(tints, 4));
    let slide = -1;
    if (index > 1) {
      slide = 1;
    }
    let far = HATCH_HALF;
    if (index === 1 || index === 2) {
      far = HATCH_HALF - 0.15;
    }
    return { geometry, slide, far };
  });
}
