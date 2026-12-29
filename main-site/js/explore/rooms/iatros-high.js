// Explore: the high island of The Chambers as the real one looks: moss in
// cells all over it, one paved road from the bridge to the round plate, and
// behind the plate a terrace with a white wall, broad steps, roots and stalks.
// The path to the land with the standing stone starts up there.
import { lumpsAt, noiseAt } from "../../play/iatros-scene-build.js";
import { DISC, LANDS, ROAD, STEPS, TERRACE, mixed, mossHeightAt, ramp, terraceFrontAt, terraceRiseAt } from "./iatros-ground.js";
import { MOSS, ROOT, SMOOTH, brokenBlock, buildBall, buildFern, buildGrass, buildLand, buildPlate, buildRootWall, buildStalk, frameAt } from "./iatros-kit.js";

const WHITE = [1.02, 1.07, 1.14, 0];
const GREEN = [0.85, 0.72, 0.6, 0];
const MOSSY = [1.25, 1.3, 1.1, 0];
const DARK_ROOT = [0.42, 0.44, 0.5, 0];
const FLOOR = LANDS.high.heightAt(DISC.x, DISC.z);

// Everything that lies flat on the floor: the moss, the road and the ring round the plate.
function buildFloor(kit) {
  const { THREE, builder, random, detail } = kit;
  const [middleX, middleZ] = LANDS.high.at;
  builder.sheet(MOSS, 66, 22, (u, v) => {
    const angle = u * Math.PI * 2;
    const far = LANDS.high.edgeAt(angle) * Math.sqrt(v);
    const x = middleX + Math.cos(angle) * far;
    const z = middleZ + Math.sin(angle) * far;
    return [x, mossHeightAt(x, z) - ramp(0.88, 1, v) * 0.55, z];
  }, { isClosed: true, leastDetail: 0.5, tintAt() { return MOSSY; } });
  // The road: two rows of long slabs with straight thin joints, sunk into the moss at their rims.
  const { line, half } = ROAD;
  let shift = 0.5;
  for (let index = 1; index < line.length; index += 1) {
    const [fromX, fromZ] = line[index - 1];
    const wayX = line[index][0] - fromX;
    const wayZ = line[index][1] - fromZ;
    const long = Math.hypot(wayX, wayZ);
    const turn = Math.atan2(wayX, wayZ);
    const placeAt = frameAt([fromX, 0, fromZ], turn);
    const count = Math.round(long / 2.6);
    for (let row = 0; row < count; row += 1) {
      const deep = long / count;
      shift = 0.36 + ((shift + 0.23) % 0.3);
      for (const [left, right] of [[-1, shift * 2 - 1], [shift * 2 - 1, 1]]) {
        const wide = (right - left) * half;
        const shade = 1.1 + random() * 0.24;
        const middle = ((left + right) / 2) * half;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
          const [atX, , atZ] = placeAt(middle + x * (wide / 2 - 0.03), 0, (row + 0.5) * deep + z * (deep / 2 - 0.03));
          return [atX, atZ];
        });
        buildPlate(kit, "slab", corners, FLOOR + 0.07 + random() * 0.035, 0.3, [shade, shade * 1.06, shade * 1.14, 0]);
      }
    }
  }
  // The pale ring round the plate, in long pieces, with a dark groove on its inner side.
  const place = new THREE.Matrix4().makeTranslation(DISC.x, FLOOR, DISC.z);
  const pieces = 9;
  for (let piece = 0; piece < pieces; piece += 1) {
    const shade = 0.98 + random() * 0.2;
    const arc = (Math.PI * 2) / pieces;
    builder.lathe("slab", [[DISC.ring, -0.3], [DISC.ring - 0.02, 0.09], [DISC.ring - 0.1, 0.13], [DISC.radius + 0.22, 0.135], [DISC.radius + 0.16, 0.06]], { sides: 90, place, arc: arc - 0.012, start: piece * arc + 0.2, tint: [shade, shade * 1.06, shade * 1.16, 0.03] });
  }
  builder.lathe("panel", [[DISC.radius + 0.18, 0.07], [DISC.radius - 0.06, 0.075], [DISC.radius - 0.06, -0.2]], { sides: 60, place, tint: [0.9, 0.95, 1.1, 0] });
  // Dry grass and small tufts, thick at the foot of the wall and thin elsewhere.
  for (let index = 0; index < 20 + detail * 90; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * 13;
    let x = middleX + Math.cos(angle) * far;
    let z = middleZ + Math.sin(angle) * far;
    if (index % 2 === 0) {
      x = mixed(STEPS.right + 0.4, 35, random());
      z = terraceFrontAt(x) - 0.55 - random() * 1.3;
    }
    const isBare = Math.hypot(x - DISC.x, z - DISC.z) < DISC.ring + 0.2 || (x < 27 && z < 16 && x > 18);
    if (!isBare && z < terraceFrontAt(x) && !(x > STEPS.left && x < STEPS.right && z > STEPS.front - 0.3)) {
      buildGrass(kit, [x, mossHeightAt(x, z), z], 0.3 + random() * 0.5, [0.95, 0.85, 0.42, 0], 4);
    }
  }
}

// The place on a trunk at a height: `points` are the places it runs through, from its foot up.
function trunkSpotAt(points, y) {
  for (let index = 1; index < points.length; index += 1) {
    const [fromX, fromY, fromZ] = points[index - 1];
    const [toX, toY, toZ] = points[index];
    if (y <= toY) {
      const share = Math.max(0, (y - fromY) / (toY - fromY));
      return [mixed(fromX, toX, share), y, mixed(fromZ, toZ, share)];
    }
  }
  return points[points.length - 1];
}

// Draws a place of a net of roots over to the nearest trunk, all the way at a `pull` of 1, so
// that the net grows into the trunks and doesn't end in the air.
function pullToTrunk(trunks, [x, y, z], pull) {
  let nearest = null;
  for (const { points } of trunks) {
    const spot = trunkSpotAt(points, y);
    if (nearest === null || Math.abs(spot[0] - x) < Math.abs(nearest[0] - x)) {
      nearest = spot;
    }
  }
  return [mixed(x, nearest[0], pull), y, mixed(z, nearest[2], pull)];
}

// Dark trunks that run on up into the rock of the cave: broad at the foot and where they reach
// the rock. `trunks` holds { points, thick }.
function buildTrunks({ builder }, trunks) {
  for (const { points, thick } of trunks) {
    builder.limb(ROOT, points, (v) => { return thick * (1.05 - Math.sin(v * Math.PI) * 0.34 + (1 - v) ** 7 * 0.8 + v ** 5 * 0.9); }, { sides: 11, steps: 26, lump: 0.42, lumpSize: 1, leastDetail: 0.4, tintAt() { return DARK_ROOT; } });
  }
}

// The white wall behind the plate, the broad steps beside it and what grows on top.
function buildTerrace(kit) {
  const { THREE, builder, random, detail } = kit;
  const top = FLOOR + TERRACE.rise;
  // The top: moss that starts behind the wall and falls away at the island's rim.
  const [middleX, middleZ] = LANDS.high.at;
  // The island's rim to the south at this far east.
  function backAt(x) {
    let z = middleZ + 12;
    for (let turn = 0; turn < 3; turn += 1) {
      const edge = LANDS.high.edgeAt(Math.atan2(z - middleZ, x - middleX)) + 0.3;
      z = middleZ + Math.sqrt(Math.max(1, edge * edge - (x - middleX) ** 2));
    }
    return Math.max(z, terraceFrontAt(x) + 1.6);
  }
  // How high the moss lies up here, `away` from its front.
  function topAt(x, z, away) {
    return FLOOR + 0.02 + terraceRiseAt(x) + (noiseAt(x / 2.6, 8, z / 2.6) - 0.5) * 0.3 * ramp(1.8, 4, away);
  }
  builder.sheet(MOSS, 40, 9, (u, v) => {
    const x = mixed(TERRACE.left[0], TERRACE.right[0], u);
    let front = terraceFrontAt(x);
    if (x < STEPS.right && x > STEPS.right - 0.5) {
      front = STEPS.back;
    }
    const z = mixed(front + 0.1, backAt(x), v);
    return [x, topAt(x, z, z - front) - ramp(0.84, 1, v) * 0.45, z];
  }, { leastDetail: 0.55, tintAt() { return MOSSY; } });
  // The lumpy rock below its rim, which runs in under the island.
  builder.sheet("rock", 44, 9, (u, v) => {
    const x = mixed(TERRACE.left[0] - 0.4, TERRACE.right[0] + 0.4, u);
    const z = backAt(x);
    const long = Math.hypot(x - middleX, z - middleZ);
    const out = [(x - middleX) / long, (z - middleZ) / long];
    const y = topAt(x, z, 4) - 0.3 - v * 7.5;
    const far = long - 0.3 - v * v * 4.4;
    const place = [middleX + out[0] * far, y, middleZ + out[1] * far];
    const bulge = (lumpsAt(place, 2.6) - 0.3) * 1.9 * ramp(0, 0.16, v);
    return [place[0] + out[0] * bulge, y, place[2] + out[1] * bulge];
  }, { leastDetail: 0.5, tintAt() { return [0.7, 0.8, 1, 0.1]; } });
  // The wall: long blocks that touch, each with a flat worn cap that juts out a little.
  const { wall } = TERRACE;
  for (let index = 1; index < wall.length; index += 1) {
    const [fromX, fromZ] = wall[index - 1];
    const [toX, toZ] = wall[index];
    const long = Math.hypot(toX - fromX, toZ - fromZ);
    const turn = Math.atan2(-(toZ - fromZ), toX - fromX);
    const placeAt = frameAt([(fromX + toX) / 2, FLOOR, (fromZ + toZ) / 2], turn);
    brokenBlock(kit, "slab", { at: placeAt(0, TERRACE.rise / 2 - 0.22, 0.3), size: [long + 0.12, TERRACE.rise + 0.1, 0.9], turn, bite: 0.14, tint: WHITE, square: 1 });
    brokenBlock(kit, "slab", { at: placeAt(0, TERRACE.rise - 0.05, 0.42), size: [long + 0.3, 0.26, 1.34], turn, bite: 0.09, tint: [1.12, 1.18, 1.24, 0], square: 1 });
    // Big flat slabs behind it, level with the cap.
    if (index < wall.length - 1) {
      brokenBlock(kit, "slab", { at: placeAt((random() - 0.5) * 0.5, TERRACE.rise - 0.12, 1.98), size: [long - 0.1, 0.32, 1.7], turn: turn + (random() - 0.5) * 0.04, bite: 0.12, tint: [0.9, 0.96, 1.06, 0], square: 1.4 });
    }
  }
  // The steps. Each has a thin dark joint under its worn front edge.
  const wide = STEPS.right - STEPS.left;
  const deep = (STEPS.back - STEPS.front) / STEPS.count;
  for (let step = 0; step < STEPS.count; step += 1) {
    const height = ((step + 1) / STEPS.count) * TERRACE.rise + 0.06;
    const front = STEPS.front + step * deep;
    brokenBlock(kit, "slab", { at: [(STEPS.left + STEPS.right) / 2 + (random() - 0.5) * 0.12, FLOOR + height - 0.24, front + 0.6], size: [wide + (random() - 0.5) * 0.2, 0.48, 1.2], bite: 0.1, tint: [0.96 + random() * 0.12, 1.06, 1.14, 0], square: 1.1 });
    builder.block("panel", { at: [(STEPS.left + STEPS.right) / 2, FLOOR + height - 0.3, front + 0.12], size: [wide - 0.3, 0.05, 0.3], tint: [0.7, 0.75, 0.9, 0] });
  }
  // Their open side towards the drop, and the block they lean on at the other.
  brokenBlock(kit, "slab", { at: [STEPS.left - 0.35, FLOOR + 0.42, 26.3], size: [0.8, 1.7, 3], bite: 0.2, tint: WHITE });
  brokenBlock(kit, "slab", { at: [STEPS.right + 0.3, FLOOR + 0.5, 26], size: [0.8, 1.62, 3.2], bite: 0.14, tint: WHITE });
  // Loose slabs that slid down beside them.
  brokenBlock(kit, "slab", { at: [12.1, FLOOR + 0.1, 24.6], size: [2.6, 0.3, 1.5], turn: 0.5, bite: 0.25, tint: WHITE });
  // Dark roots stand behind the terrace like a wall, with gaps of plain dusk between them.
  const trunks = [
    { x: 22.8, away: 1.3, thick: 0.8, way: [[0.5, 14, 0.5], [-0.7, 21, 1.8], [0.8, 30, 1.2], [2.4, 40, 3]] },
    { x: 27.2, away: 0.9, thick: 0.95, way: [[0.6, 13, 0.6], [-0.3, 18.6, 3.6], [1.2, 23.6, 9], [0.8, 27.6, 16]] },
    { x: 35.2, away: 1.3, thick: 1, way: [[0.4, 13.4, 0.6], [-0.8, 20, 2.2], [0.4, 27, 5.4], [2.4, 36, 8]] },
  ].map(({ x, away, thick, way }) => {
    const z = backAt(x) - away;
    return { thick, points: [[x, top - 0.8, z], ...way.map(([toX, y, toZ]) => { return [x + toX, y, z + toZ]; })] };
  });
  buildTrunks(kit, trunks);
  buildRootWall(kit, ROOT, {
    across: 8, up: 4, thick: 0.62, tint: DARK_ROOT, missing: 0.3, isGrown: true,
    placeAt(u, v) {
      const x = mixed(21, 38, u);
      const place = [x + Math.sin(v * 3 + u * 9) * 0.6, top - 0.8 + v * 10.2, backAt(Math.min(37, x)) - 1.1 + Math.sin(v * Math.PI) * 1.3 + v * 1.2];
      return pullToTrunk(trunks, place, ramp(0.4, 0.94, v));
    },
  });
  // Curled ferns with a round body at the corner of wall and steps.
  buildBall(kit, SMOOTH, [21.6, FLOOR + 0.34, 24.1], 0.55, [1.35, 1.5, 0.5, 0], { squash: 0.75, sides: 16 });
  for (let index = 0; index < 9; index += 1) {
    const angle = 2 + (index / 9) * 4.4;
    const long = 1.1 + random() * 0.7;
    const [wayX, wayZ] = [Math.cos(angle), Math.sin(angle)];
    builder.limb("plant", [[21.6 + wayX * 0.3, FLOOR + 0.5, 24.1 + wayZ * 0.3], [21.6 + wayX * long * 0.6, FLOOR + 1.1 + random() * 0.5, 24.1 + wayZ * long * 0.6], [21.6 + wayX * long, FLOOR + 0.9, 24.1 + wayZ * long], [21.6 + wayX * long * 1.02, FLOOR + 0.45, 24.1 + wayZ * long * 1.02]], (v) => { return 0.075 * (1.25 - v * 0.7); }, { sides: 5, steps: 9, leastDetail: 0.7, tintAt() { return [1.25, 1.5, 0.42, 0]; } });
  }
  // Thin stalks and ferns along the wall and on top.
  for (let index = 0; index < 4 + detail * 9; index += 1) {
    const x = mixed(22, 36, random());
    const z = terraceFrontAt(x) + 2.8 + random() * 2;
    if (Math.hypot(x - 30.2, z - 29) > 2.6) {
      buildStalk(kit, [x, top - 0.1, z], 1 + random() * 1.6, 0.12 + random() * 0.14, GREEN, SMOOTH);
      buildFern(kit, [x + random(), top - 0.1, z + random() * 0.8], 0.7 + random() * 0.8, [0.85, 1.02, 0.4, 0]);
    }
  }
}

// A thin upright plate of Vex works: layers that overlap, frames, and a torn rim of rods.
export function buildVexPlate({ builder, random, detail }, at, [wide, high, deep], turn) {
  const placeAt = frameAt(at, turn);
  // One block of it, measured from the middle of its foot.
  function put(x, y, z, size, shade) {
    builder.block("panel", { at: placeAt(x, y, z), size, turn, tint: [shade * 1.3, shade * 1.42, shade * 1.6, 0] });
  }
  put(0, high * 0.46, 0, [wide * 0.96, high * 0.92, deep * 0.7], 0.8);
  put(wide * 0.12, high * 0.52, 0, [wide * 0.66, high * 0.96, deep * 0.86], 0.95);
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3 + detail * 12; index += 1) {
      const long = wide * (0.16 + random() * 0.36);
      const tall = high * (0.1 + random() * 0.34);
      const x = (random() - 0.5) * (wide - long);
      const y = tall / 2 + random() * (high * 0.96 - tall);
      const thick = 0.1 + random() * 0.12;
      const front = side * (deep * 0.43 + thick / 2 + index * 0.004);
      const shade = 0.8 + random() * 0.8;
      put(x, y, front, [long, tall, thick], shade);
      if (index % 2 === 0) {
        put(x, y + tall * 0.38, front + side * 0.09, [long * 0.8, 0.07, thick], shade * 1.25);
        put(x, y - tall * 0.38, front + side * 0.09, [long * 0.8, 0.07, thick], shade * 1.25);
        put(x - long * 0.38, y, front + side * 0.09, [0.07, tall * 0.76, thick], shade * 1.25);
      }
    }
  }
  // Feet of loose boxes, and broken ends on top.
  for (let index = 0; index < 5 + detail * 5; index += 1) {
    const size = 0.24 + random() * 0.5;
    put((random() - 0.5) * wide * 1.2, size * 0.4, (random() - 0.5) * 1.3, [size, size, size * 0.8], 0.7 + random() * 0.5);
    const rod = 0.24 + random() * 0.8;
    put((random() - 0.5) * wide * 0.86, high * 0.94 + rod / 2, (random() - 0.5) * deep * 0.5, [0.1 + random() * 0.3, rod, 0.12], 0.7 + random() * 0.5);
  }
}

// The path from the top of the steps to the land with the standing stone, with roots over it.
function buildPath(kit) {
  const { random, detail } = kit;
  const land = LANDS.path;
  buildLand(kit, land, MOSS, { depth: 7, columns: 46, rows: 11, lip: 0.6, tintAt() { return MOSSY; }, rockTint: [0.75, 0.75, 1, 0.12] });
  // Roots on its south side, dark, as thick as a tree at the foot. They lean over the path and
  // then run on up into the roof.
  const trunks = [[10.6, 34.3, 0.76, -1.6], [5.4, 34.9, 0.95, 1.2], [0.6, 34.6, 0.7, -1]].map(([x, z, thick, wayX]) => {
    return { thick, points: [[x, land.heightAt(x, z) - 1.2, z], [x + wayX * 0.4, 12, z - 0.2], [x + wayX * 1.3, 18, z - 1.2], [x + wayX * 1.1, 28, z + 1.4], [x + wayX * 2.4, 41, z + 3]] };
  });
  buildTrunks(kit, trunks);
  buildRootWall(kit, ROOT, {
    across: 4, up: 3, thick: 0.4, tint: DARK_ROOT, missing: 0.3, isGrown: true,
    placeAt(u, v) {
      return pullToTrunk(trunks, [mixed(-1, 12.6, u), 6.4 + v * 9, 34.8 + Math.sin(u * 7) * 0.5 - v * v * 1.6], ramp(0.4, 0.94, v));
    },
  });
  for (let index = 0; index < 5 + detail * 14; index += 1) {
    const x = mixed(-3, 14, random());
    const z = 32.6 + random() * 1.6;
    buildFern(kit, [x, land.heightAt(x, z), z], 0.7 + random() * 0.9, [0.6, 0.75, 0.36, 0]);
  }
}

// Builds the whole high island into the kit's builder.
export function buildHigh(kit) {
  buildFloor(kit);
  buildTerrace(kit);
  // The plate right of the steps, and the one by the way to the tunnel.
  buildVexPlate(kit, [12.7, FLOOR, 26], [2.5, 4.7, 0.7], 2.5);
  buildVexPlate(kit, [34.4, FLOOR, 3.4], [2.9, 4.4, 0.8], -0.5);
  buildPath(kit);
}
