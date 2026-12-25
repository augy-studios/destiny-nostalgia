// Explore: the dam to the right of The Outskirts' lake: pale concrete with two
// rows of sluices, water shooting down five of its six chutes, the great round
// hall with its torn-open front, the hole in the wall below it, and the pipes
// that hang along the top. Built straight in the map's own metres: the dam
// runs along z, and its wet side looks toward -x.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { BASIN, DAM, RESERVOIR, SEED } from "./edz-around-ground.js";
import { LOOK, SURFACE, addAir } from "./edz-around-look.js";

// The six chutes: where each lies along the dam, and whether water runs in it.
const CHUTE_WIDTH = 6.6;
const CHUTES = [
  { z: -45, isWet: true }, { z: -38.2, isWet: true }, { z: -31.4, isWet: true },
  { z: -17.5, isWet: false }, { z: -10.7, isWet: true }, { z: -3.9, isWet: true },
];
const SILL = 20.6;
const LINTEL = 26.4;
const FACE = DAM.x - 5;
const HALL = { x: DAM.x + 3, z: DAM.hallZ, baseRadius: 18, radius: 14.6, floor: 29.4, eaves: 43.5 };

// The line down a chute: { x, y } at a share from the sill (0) to under the
// water (1). It drops away at first and runs out flat.
function chutePlace(share) {
  const drop = SILL - (BASIN.height - 2);
  const out = 4 + 17 * share;
  return { x: FACE + 4 - out, y: SILL - 0.35 - drop * (0.18 * share + 0.82 * Math.pow(share, 1.55)) };
}

// How far the top of the dam has crumbled at a place along it (metres down).
function crumble(pointZ) {
  const broken = fractalNoise(pointZ * 0.09 + 3, 4, SEED + 91, 3);
  return 3.4 * smoothStep(0.5, 0.74, broken) * smoothStep(-40, -12, pointZ);
}

// The light on a corner of old concrete: broad stains, darker low down.
function concreteShade(first, second) {
  return 0.8 + 0.36 * fractalNoise(first * 0.12 + 20, second * 0.12 + 20, SEED + 93, 3);
}

// The dam's wall from the far bank to the hall: chutes, sluices and crest.
function addSpillway(builder, quality) {
  let rows = 10;
  let step = 3.4;
  if (quality === "low") {
    rows = 3;
    step = 6.8;
  }
  const from = DAM.farZ - 6;
  const to = DAM.hallZ - 14;
  const columns = Math.round((to - from) / step);
  // The sloping face under the sluices, one sheet with the chutes sunk in it.
  builder.sheet(columns * 2, rows, function placeAt(column, row) {
    const pointZ = from + (column / (columns * 2)) * (to - from);
    const share = 1 - row / rows;
    const place = chutePlace(share);
    let sunk = 0;
    for (const chute of CHUTES) {
      sunk = Math.max(sunk, 1 - smoothStep(CHUTE_WIDTH * 0.42, CHUTE_WIDTH * 0.5, Math.abs(pointZ - chute.z)));
    }
    // Between the chutes and beside them the wall stands further out.
    const isBeside = pointZ < CHUTES[0].z - 5 || pointZ > CHUTES[5].z + 5;
    let out = (1 - sunk) * 0.8;
    if (isBeside) {
      out = 2.2 - 6.5 * share;
    }
    return [place.x - out, place.y + (1 - sunk) * 0.4, pointZ];
  }, function lookAt(column, row) {
    const pointZ = from + (column / (columns * 2)) * (to - from);
    return { spot: [pointZ / LOOK.damConcrete.tile, (row / rows) * 27 / LOOK.damConcrete.tile], shade: concreteShade(pointZ, row * 2) * (0.72 + 0.28 * (row / rows)) };
  }, LOOK.damConcrete);
  // The wall that holds the sluices: solid beside them, piers between them.
  const solids = [[from, CHUTES[0].z - CHUTE_WIDTH / 2], [CHUTES[2].z + CHUTE_WIDTH / 2, CHUTES[3].z - CHUTE_WIDTH / 2], [CHUTES[5].z + CHUTE_WIDTH / 2, to]];
  for (const solid of solids) {
    const length = solid[1] - solid[0];
    builder.box(6, LINTEL - SILL + 0.7, length, FACE + 3, SILL - 0.6, (solid[0] + solid[1]) / 2, LOOK.damConcrete);
  }
  for (const pierZ of [-41.6, -34.8, -14.1, -7.3]) {
    builder.box(6.4, LINTEL - SILL + 0.6, 0.9, FACE + 2.6, SILL - 0.4, pierZ, LOOK.concrete);
  }
  // The dark behind, its floor, and the steel gates hanging in it.
  builder.panel([[FACE + 6, SILL - 1, from], [FACE + 6, SILL - 1, to], [FACE + 6, LINTEL + 0.4, to], [FACE + 6, LINTEL + 0.4, from]], LOOK.gloom);
  builder.panel([[FACE - 0.4, SILL, from], [FACE - 0.4, SILL, to], [FACE + 6, SILL, to], [FACE + 6, SILL, from]], LOOK.darkConcrete);
  for (let index = 0; index < CHUTES.length; index += 1) {
    const chute = CHUTES[index];
    const lift = 2.4 + (index % 3) * 0.7;
    builder.box(0.4, LINTEL - SILL - lift, CHUTE_WIDTH - 1, FACE + 4, SILL + lift, chute.z, LOOK.redIron, 0, true);
    builder.beam([FACE + 0.6, SILL + 0.6, chute.z - CHUTE_WIDTH / 2], [FACE + 0.6, SILL + 0.9, chute.z + CHUTE_WIDTH / 2], 0.22, LOOK.redIron);
  }
  addGantry(builder, quality);
  addCrest(builder, from, to, step);
  // The fins that part the chutes.
  for (const fin of [-48.4, -41.6, -34.8, -28, -20.9, -14.1, -7.3, -0.5]) {
    const corners = [];
    for (const share of [0, 0.25, 0.5, 0.8]) {
      const place = chutePlace(share);
      corners.push([place.x - 0.9 - share * 1.4, place.y + 1.1 - share * 0.8]);
    }
    for (const side of [-0.35, 0.35]) {
      const face = [[FACE + 0.4, SILL + 0.2, fin + side]];
      for (const corner of corners) {
        face.push([corner[0], corner[1], fin + side]);
      }
      face.push([chutePlace(0.8).x + 0.6, chutePlace(0.8).y - 1.5, fin + side]);
      if (side < 0) {
        face.reverse();
      }
      builder.panel(face, LOOK.concrete, null, fin * 0.1);
    }
    for (let index = 0; index < corners.length - 1; index += 1) {
      const high = corners[index];
      const low = corners[index + 1];
      builder.panel([[low[0], low[1], fin - 0.35], [low[0], low[1], fin + 0.35], [high[0], high[1], fin + 0.35], [high[0], high[1], fin - 0.35]], LOOK.concrete);
    }
  }
}

// The rusty walkway along the sluices, bent and torn in the middle.
function addGantry(builder, quality) {
  if (quality === "low") {
    return;
  }
  const spans = [[-50, -40, 0], [-40, -29, 0.3], [-20, -12, 0.2], [-12, -6, -1.1], [-6, 3, 0]];
  for (const span of spans) {
    const height = SILL - 0.4;
    const near = [FACE - 1.7, height, span[0]];
    const far = [FACE - 1.7, height + span[2], span[1]];
    builder.beam(near, far, 0.24, LOOK.redIron);
    builder.beam([near[0] - 1, near[1], near[2]], [far[0] - 1, far[1], far[2]], 0.24, LOOK.redIron);
    builder.beam([near[0] - 1, near[1] + 1, near[2]], [far[0] - 1, far[1] + 0.9, far[2]], 0.1, LOOK.redIron);
    let posts = 5;
    if (quality === "medium") {
      posts = 2;
    }
    for (let post = 0; post <= posts; post += 1) {
      const share = post / posts;
      const pointZ = span[0] + (span[1] - span[0]) * share;
      const level = height + span[2] * share;
      builder.beam([FACE - 2.7, level, pointZ], [FACE - 2.7, level + 0.95, pointZ], 0.09, LOOK.redIron);
      builder.beam([FACE - 2.7, level, pointZ], [FACE - 1.7, level, pointZ], 0.12, LOOK.redIron);
    }
  }
}

// The beam over the sluices, rounded, and the crumbling parapet on it.
function addCrest(builder, from, to, step) {
  const profile = [[FACE + 6, LINTEL], [FACE - 0.4, LINTEL], [FACE - 1.1, LINTEL + 0.8], [FACE - 0.7, LINTEL + 1.9], [FACE + 0.6, LINTEL + 2.3], [FACE + 1.2, LINTEL + 2.5], [FACE + 0.2, DAM.crest + 1.7], [FACE + 0.7, DAM.crest + 2.2], [FACE + 3.6, DAM.crest + 2], [FACE + 4, DAM.crest - 0.4], [FACE + 10, DAM.crest - 0.5], [FACE + 11, RESERVOIR.height - 4]];
  const columns = Math.round((to - from) / step);
  builder.sheet(columns, profile.length - 1, function placeAt(column, row) {
    const pointZ = from + (column / columns) * (to - from);
    let height = profile[row][1];
    if (row >= 6 && row <= 8) {
      height = Math.max(DAM.crest - 0.8, height - crumble(pointZ));
    }
    return [profile[row][0], height, pointZ];
  }, function lookAt(column, row) {
    const pointZ = from + (column / columns) * (to - from);
    let shade = concreteShade(pointZ, row * 3 + 40);
    if (row <= 1) {
      shade = shade * 0.5;
    } else if (row === 5) {
      shade = shade * 0.7;
    }
    return { spot: [pointZ / LOOK.damConcrete.tile, row * 0.16 + 0.05], shade };
  }, LOOK.damConcrete);
}

// The walls inside the round hall: dim, but not black.
const INSIDE = { surface: SURFACE.concrete, tile: 7, colour: [0.4, 0.4, 0.38] };

// What stands and lies inside the round hall: ribs up the walls, a beam round
// under the roof, and broken stone and iron on the floor. `isWallKept` is
// addHall's own, so that nothing stands where the wall is gone.
function addHallInside(builder, random, isWallKept) {
  const { x, z, radius, floor, eaves } = HALL;
  for (let rib = 0; rib < 13; rib += 1) {
    const share = (rib + 0.5) / 13;
    if (!isWallKept(share, 0)) {
      continue;
    }
    const angle = share * Math.PI * 2;
    builder.moveTo(x + Math.sin(angle) * (radius - 1.4), floor, z + Math.cos(angle) * (radius - 1.4), angle);
    builder.box(1, eaves - floor, 0.8, 0, 0, 0, LOOK.darkConcrete);
    builder.box(6.6, 0.8, 0.7, 0, 9.4, -0.05, LOOK.darkConcrete, 0, true);
  }
  builder.moveTo(0, 0, 0);
  for (let piece = 0; piece < 14; piece += 1) {
    const angle = random() * Math.PI * 2;
    const away = radius * (0.3 + 0.5 * random());
    const size = 0.4 + random() * random() * 1.5;
    builder.rock(x + Math.sin(angle) * away, floor, z + Math.cos(angle) * away, size, random() * 6, LOOK.concrete);
    if (piece % 3 === 0) {
      builder.beam([x + Math.sin(angle) * away, floor + 0.3, z + Math.cos(angle) * away], [x + Math.sin(angle + 0.6) * radius * 0.88, floor + 1 + random() * 5, z + Math.cos(angle + 0.6) * radius * 0.88], 0.26, LOOK.redIron);
    }
  }
}

// The hall: a broad drum down into the gorge with a hole torn in it, a floor,
// the round walls with their arched windows, half of them gone, and the lid.
function addHall(builder, random, quality) {
  let sides = 44;
  if (quality === "medium") {
    sides = 32;
  } else if (quality === "low") {
    sides = 16;
  }
  const { x, z, baseRadius, radius, floor, eaves } = HALL;
  // Which way round: 0 looks along +z, 0.25 along +x, 0.75 along -x. The part
  // with the hole is made on its own.
  const lifts = 9;
  const profile = [];
  for (let lift = 0; lift <= lifts; lift += 1) {
    const up = lift / lifts;
    profile.push([baseRadius + 2.4 * Math.pow(1 - up, 2), 1 + up * (floor - 3.2 - 1)]);
  }
  builder.turned(x, z, profile, sides, LOOK.damConcrete, function keep(share) {
    return share < 0.625 || share > 0.875;
  });
  addTornDrum(builder, quality);
  // Inside the hole: a dark round shaft and what fell into it.
  builder.turned(x, z, [[baseRadius - 3, 1], [baseRadius - 3, floor - 3]], Math.round(sides / 2), LOOK.dark);
  builder.beam([x - 19, 6.4, z - 9], [x - 18.6, 5.2, z + 6], 0.4, LOOK.redIron);
  builder.beam([x - 19, 7.6, z - 9], [x - 18.6, 6.2, z + 6], 0.28, LOOK.redIron);
  for (let brace = 0; brace < 7; brace += 1) {
    const share = brace / 7;
    builder.beam([x - 19 + 0.4 * share, 6.4 - 1.2 * share, z - 9 + 15 * share], [x - 18.9 + 0.4 * share, 7.4 - 1.4 * share, z - 7.9 + 15 * share], 0.16, LOOK.redIron);
  }
  // The ledge round the drum, and the floor.
  builder.turned(x, z, [[baseRadius, floor - 3.2], [baseRadius + 0.9, floor - 2.9], [baseRadius + 0.9, floor - 0.4], [baseRadius + 0.3, floor], [baseRadius - 1.4, floor + 0.1]], sides, LOOK.damConcrete);
  const plate = [];
  for (let step = 0; step < sides; step += 1) {
    const angle = (step / sides) * Math.PI * 2;
    plate.push([x + Math.sin(angle) * (baseRadius - 1.4), floor + 0.1, z + Math.cos(angle) * (baseRadius - 1.4)]);
  }
  builder.panel(plate, LOOK.damConcrete, null, 0.3);
  // The walls. The front, toward the gorge, is torn open; windows stand beside
  // the tear on the right, with their piers.
  const wallRows = [[radius, floor], [radius, floor + 4.6], [radius, floor + 6.2], [radius, floor + 11.2], [radius, eaves]];
  // Whether a piece of the round wall still stands, or fell with the tear.
  function isWallKept(share, row) {
    const fromTear = Math.abs(share - 0.72);
    const ragged = 0.03 * fractalNoise(share * 80, row * 3.1, SEED + 99, 2);
    if (fromTear < 0.128 + ragged - row * 0.006) {
      return false;
    }
    if (row === 2 && share > 0.85 && share < 0.995) {
      return Math.floor(share * sides) % 2 === 0;
    }
    return true;
  }
  builder.turned(x, z, wallRows, sides, LOOK.damConcrete, isWallKept);
  builder.turned(x, z, wallRows.map(function thinner(row) { return [row[0] - 1, row[1]]; }), sides, INSIDE, isWallKept);
  if (quality !== "low") {
    addHallInside(builder, random, isWallKept);
  }
  // Stumps of the broken wall, standing in the opening.
  for (const stump of [[0.612, 3.4, 1.4], [0.655, 1.5, 2.2], [0.69, 2.6, 1.2], [0.735, 1, 2.4], [0.77, 3.8, 1.2], [0.81, 2.2, 1.7], [0.835, 6.4, 1]]) {
    const angle = stump[0] * Math.PI * 2;
    builder.moveTo(x + Math.sin(angle) * (radius - 0.5), floor, z + Math.cos(angle) * (radius - 0.5), angle);
    builder.panel([[-stump[2], 0, 0.5], [stump[2], 0, 0.5], [stump[2] * 0.4, stump[1], 0.5], [-stump[2] * 0.7, stump[1] * 0.7, 0.5]], LOOK.damConcrete);
    builder.panel([[stump[2], 0, -0.5], [-stump[2], 0, -0.5], [-stump[2] * 0.7, stump[1] * 0.7, -0.5], [stump[2] * 0.4, stump[1], -0.5]], LOOK.damConcrete);
    builder.panel([[-stump[2], 0, -0.5], [-stump[2], 0, 0.5], [-stump[2] * 0.7, stump[1] * 0.7, 0.5], [-stump[2] * 0.7, stump[1] * 0.7, -0.5]], LOOK.damConcrete);
    builder.panel([[stump[2], 0, 0.5], [stump[2], 0, -0.5], [stump[2] * 0.4, stump[1], -0.5], [stump[2] * 0.4, stump[1], 0.5]], LOOK.damConcrete);
    builder.panel([[-stump[2] * 0.7, stump[1] * 0.7, 0.5], [stump[2] * 0.4, stump[1], 0.5], [stump[2] * 0.4, stump[1], -0.5], [-stump[2] * 0.7, stump[1] * 0.7, -0.5]], LOOK.damConcrete);
  }
  builder.moveTo(0, 0, 0);
  addLid(builder, sides);
}

// The front of the drum, a quarter of it, with the great ragged hole: rings of
// corners from the hole's edge out to the edge of the piece.
function addTornDrum(builder, quality) {
  const { x, z, baseRadius, floor } = HALL;
  let steps = 44;
  let rings = 5;
  if (quality === "medium") {
    steps = 32;
    rings = 3;
  } else if (quality === "low") {
    steps = 16;
    rings = 1;
  }
  const middle = { share: 0.737, height: 12 };
  const box = { left: 0.625, right: 0.875, bottom: 1, top: floor - 3.2 };
  // The edge of the hole and of the piece in a direction, as [share, height].
  function edgeOf(step, isOuter) {
    const angle = (step / steps) * Math.PI * 2;
    const across = Math.cos(angle);
    const up = Math.sin(angle);
    if (!isOuter) {
      const ragged = 0.8 + 0.46 * fractalNoise(across * 3.4 + 9, up * 3.4 + 4, SEED + 95, 3);
      return [middle.share + across * 0.083 * ragged, middle.height + up * 8.6 * ragged - 1.6 * Math.max(0, across) * up];
    }
    let reach = Infinity;
    if (Math.abs(across) > 0.0001) {
      let room = middle.share - box.left;
      if (across > 0) {
        room = box.right - middle.share;
      }
      reach = Math.min(reach, room / 0.125 / Math.abs(across));
    }
    if (Math.abs(up) > 0.0001) {
      let room = middle.height - box.bottom;
      if (up > 0) {
        room = box.top - middle.height;
      }
      reach = Math.min(reach, room / 12.6 / Math.abs(up));
    }
    return [middle.share + across * 0.125 * reach, middle.height + up * 12.6 * reach];
  }
  // A place on the round base, from [share of the round, height], in metres.
  function toWorld(place, depth) {
    const angle = place[0] * Math.PI * 2;
    const rise = Math.max(0, Math.min(1, (place[1] - 1) / (floor - 4.2)));
    const reach = baseRadius + 2.4 * Math.pow(1 - rise, 2) - depth;
    return [x + Math.sin(angle) * reach, place[1], z + Math.cos(angle) * reach];
  }
  // A place between the hole's inner and outer edge.
  function placeOf(step, ring) {
    const inner = edgeOf(step, false);
    const outer = edgeOf(step, true);
    const share = ring / rings;
    return [inner[0] + (outer[0] - inner[0]) * share, inner[1] + (outer[1] - inner[1]) * share];
  }
  builder.sheet(steps, rings, function placeAt(column, row) {
    return toWorld(placeOf(steps - column, row), 0);
  }, function lookAt(column, row) {
    const place = placeOf(steps - column, row);
    let shade = concreteShade(place[0] * 100, place[1]);
    if (row === 0) {
      shade = shade * 0.7;
    }
    return { spot: [place[0] * 9, place[1] / LOOK.damConcrete.tile], shade };
  }, LOOK.damConcrete);
  for (let step = 0; step < steps; step += 1) {
    const here = edgeOf(step, false);
    const next = edgeOf(step + 1, false);
    builder.panel([toWorld(here, 0), toWorld(next, 0), toWorld(next, 2.4), toWorld(here, 2.4)], LOOK.darkConcrete, [1.4, 1.4, 0.6, 0.6]);
  }
}

// The shallow dome of rusty sheets, torn and sagging over the opening.
function addLid(builder, sides) {
  const { x, z, radius, eaves } = HALL;
  const rows = 5;
  builder.sheet(sides, rows, function placeAt(column, row) {
    const share = column / sides;
    const angle = share * Math.PI * 2;
    const up = row / rows;
    const front = 1 - smoothStep(0.06, 0.15, Math.abs(share - 0.72));
    const torn = front * (0.18 + 0.34 * fractalNoise(share * 44, 3, SEED + 101, 2));
    const reach = (radius + 0.9) * (1 - up) * (1 - torn * (1 - up));
    const lift = 4.7 * (1 - Math.pow(reach / (radius + 0.9), 2.2)) + front * (1 - up) * 1.1 - front * (1 - up) * 2.6 * fractalNoise(share * 70, 9, SEED + 103, 2);
    return [x + Math.sin(angle) * reach, eaves + lift, z + Math.cos(angle) * reach];
  }, function lookAt(column, row) {
    return { spot: [(column / sides) * 9, (row / rows) * 2.4], shade: 0.7 + 0.4 * fractalNoise(column * 0.4, row * 0.7, SEED + 105, 2) };
  }, LOOK.rust);
  // Its ribs.
  let ribs = 12;
  if (sides < 40) {
    ribs = 7;
  }
  for (let rib = 0; rib < ribs; rib += 1) {
    const angle = (rib / ribs) * Math.PI * 2 + 0.1;
    const points = [];
    const fromFront = Math.abs(rib / ribs + 0.016 - 0.72);
    for (const share of [1, 0.75, 0.5, 0.25, 0]) {
      if (fromFront < 0.13 && share > 0.8) {
        continue;
      }
      const reach = (radius + 0.9) * share;
      points.push([x + Math.sin(angle) * reach, eaves + 4.9 * (1 - Math.pow(share, 2.2)), z + Math.cos(angle) * reach]);
    }
    builder.tube(points, points.map(function thickness() { return 0.17; }), 4, LOOK.redIron);
  }
}

// The lower wall between the hall and the cliff, with a broken roof slab on it.
function addRightWing(builder) {
  const from = DAM.hallZ + 13;
  const to = DAM.nearZ + 22;
  builder.sheet(8, 6, function placeAt(column, row) {
    const pointZ = from + (column / 8) * (to - from);
    const up = row / 6;
    return [FACE - 3 * Math.pow(1 - up, 1.5) + 2.5 + 0.5 * Math.sin(column), 2 + up * 24, pointZ];
  }, function lookAt(column, row) {
    return { spot: [column * 0.33, row * 0.3], shade: concreteShade(column * 4 + 60, row * 4) };
  }, LOOK.damConcrete);
  builder.panel([[FACE + 2.6, 26, from], [FACE + 2.6, 26, to], [FACE + 12, 26, to], [FACE + 12, 26, from]], LOOK.damConcrete);
  // The slab, propped up on one side.
  builder.panel([[FACE + 1.4, 26.6, to], [FACE + 1.4, 29.6, from + 1], [FACE + 11, 30.4, from + 1], [FACE + 11, 27.2, to]], LOOK.damConcrete);
  builder.panel([[FACE + 1.4, 26, to], [FACE + 1.4, 26.6, to], [FACE + 1.4, 29.6, from + 1], [FACE + 1.4, 29, from + 1]], LOOK.concrete);
  builder.panel([[FACE + 1.7, 26, from + 1], [FACE + 1.7, 26, to - 3], [FACE + 1.7, 26.7, to - 3], [FACE + 1.7, 28.9, from + 1]], LOOK.dark);
  for (const lamp of [from + 6.4, from + 7.6]) {
    builder.box(0.3, 0.3, 0.5, FACE + 1.3, 27.1, lamp, { surface: 2, tile: 3, colour: [3.4, 5.4, 7] });
  }
}

// The red pipes that hang from the hall along the top of the dam, and the bare
// poles on it.
function addPipes(builder, random, quality) {
  let count = 6;
  let sides = 6;
  let steps = 11;
  if (quality === "medium") {
    count = 5;
    sides = 4;
    steps = 9;
  } else if (quality === "low") {
    count = 2;
    sides = 3;
    steps = 7;
  }
  for (let pipe = 0; pipe < count; pipe += 1) {
    const points = [];
    const radii = [];
    const end = -34 + pipe * 8 + random() * 5;
    const start = HALL.z - 12;
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      const pointZ = start + (end - start) * share;
      const loop = Math.sin(share * Math.PI * (2 + pipe % 3) + pipe * 1.7);
      const lift = Math.max(DAM.crest + 0.3, DAM.crest + 2.6 - crumble(pointZ)) + 1.3 * loop * (1 - share) + 0.4;
      points.push([FACE + 0.4 + pipe * 0.6 + Math.cos(share * 7 + pipe) * 0.9 - 1.4 * (1 - share), lift - 2.2 * Math.max(0, 0.14 - share) * 8, pointZ]);
      radii.push(0.24 - 0.02 * (pipe % 3));
    }
    builder.tube(points, radii, sides, LOOK.pipe);
  }
  for (const pole of [[-58, 4.6, 0.02], [-44, 6.2, -0.05], [-27, 7, 0.06], [-12, 5.4, -0.03], [6, 6.6, 0.1]]) {
    builder.beam([FACE + 4.6, DAM.crest - 0.6, pole[0]], [FACE + 4.6 + pole[2] * 4, DAM.crest + pole[1], pole[0] + pole[2] * 9], 0.2, LOOK.redIron);
  }
  // Two lamps in the sluices.
  for (const lamp of [-20.2, -27.4]) {
    builder.box(0.4, 0.4, 0.4, FACE - 0.2, LINTEL - 1.1, lamp, { surface: 2, tile: 3, colour: [9, 7.6, 4.6] });
  }
}

// Builds the whole dam into a builder.
export function addDam(builder, random, quality) {
  builder.moveTo(0, 0, 0);
  addSpillway(builder, quality);
  addHall(builder, random, quality);
  addRightWing(builder);
  addPipes(builder, random, quality);
}

// The water shooting down the chutes: one mesh with streaks that run. `time` is
// a uniform in seconds.
export function makeFalls(THREE, time, rain, quality) {
  let rows = 14;
  if (quality === "low") {
    rows = 7;
  }
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const columns = 4;
  for (let index = 0; index < CHUTES.length; index += 1) {
    const chute = CHUTES[index];
    if (!chute.isWet) {
      continue;
    }
    const first = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      const share = row / rows;
      const place = chutePlace(share);
      const width = (CHUTE_WIDTH - 1.3) * (0.9 + 0.12 * share);
      for (let column = 0; column <= columns; column += 1) {
        const across = column / columns - 0.5;
        const swell = 0.5 + 0.7 * share + 0.24 * Math.cos(across * Math.PI);
        positions.push(place.x - swell * 0.8, place.y + swell, chute.z + across * width);
        normals.push(-0.62, 0.76, 0);
        uvs.push(across + 0.5 + index * 3, share);
        if (row < rows && column < columns) {
          const here = first + row * (columns + 1) + column;
          indices.push(here, here + columns + 1, here + 1, here + 1, here + columns + 1, here + columns + 2);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  material.defines = Object.assign({}, material.defines, { USE_UV: "" });
  material.onBeforeCompile = function addStreaks(shader) {
    shader.uniforms.fallTime = time;
    shader.fragmentShader = [
      "uniform float fallTime;",
      "float fallHash(vec2 place) { return fract(sin(dot(place, vec2(127.1, 311.7))) * 43758.5453); }",
      "float fallNoise(vec2 place) {",
      "  vec2 cell = floor(place);",
      "  vec2 blend = fract(place);",
      "  blend = blend * blend * (3.0 - 2.0 * blend);",
      "  return mix(mix(fallHash(cell), fallHash(cell + vec2(1.0, 0.0)), blend.x), mix(fallHash(cell + vec2(0.0, 1.0)), fallHash(cell + vec2(1.0, 1.0)), blend.x), blend.y);",
      "}",
    ].join("\n") + "\n" + shader.fragmentShader.replace("#include <map_fragment>", [
      "float run = pow(max(vUv.y, 0.0), 0.7) * 9.0 - fallTime * 1.5;",
      "float broad = fallNoise(vec2(vUv.x * 9.0, run * 0.8));",
      "float fine = fallNoise(vec2(vUv.x * 46.0 + broad * 3.0, run * 3.4)) * 0.6 + fallNoise(vec2(vUv.x * 110.0, run * 7.0)) * 0.4;",
      "float foam = smoothstep(0.26, 0.8, broad * 0.42 + fine * 0.62 + vUv.y * 0.16);",
      "float side = abs(fract(vUv.x) - 0.5) * 2.0;",
      "if (side > 0.86 + 0.24 * fine) { discard; }",
      "diffuseColor.rgb = mix(vec3(0.3, 0.42, 0.5), vec3(1.0, 1.06, 1.12), foam);",
    ].join("\n"));
  };
  addAir(material, rain, "falls");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "around-falls";
  return mesh;
}
