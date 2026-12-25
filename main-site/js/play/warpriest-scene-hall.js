// Warpriest: his hall in King's Fall (see warpriest-scene.js), built to the measures in
// the plan, which were worked out from pictures of the room: three plates at three heights,
// the monoliths behind them, the Warpriest's ledge, the dark sphere and the ribbed tower.
//
// Metres. The middle plate is at 0, 0, 0. x goes right, y up, and z towards the entrance,
// where the camera starts.

import { makeRandom, paintMarks, smoothStep } from "./warpriest-scene-paint.js";
import { armour, between, block, boulderCuts, chisel, cutThrough, layerCuts, limb, lumpCuts, slabCuts, splinterCuts } from "./warpriest-scene-shapes.js";
import { TRIM_STRIPS } from "./warpriest-scene-surfaces.js";

// By side: left, middle, right.
export const PLATES = [[-16.5, 13, 4], [0, 0, 0], [17.5, 5, 6.5]];
export const MONOLITHS = [[-13, 6, -2.5], [1.5, 0, -6], [15.5, 0, -2.5]];
export const MONOLITH_HEIGHTS = [25, 22, 26];
// How far each one is turned. The outer two show the middle plate a sliver of their backs. Nobody
// can ever see the middle one's.
export const MONOLITH_TURNS = [-0.55, 0, 0.55];
// How high up a monolith's marks start.
const MARK_TOPS = [15.9, 12.4, 17.2];
export const PLATE_TOP = 0.32;
export const SPHERE = [4.5, 21.4, -33];
export const PORTAL = [4.5, 7.5, -33.4];
const LEDGE = { left: -11, right: 17, front: -12.5, top: 7.5 };
const LEDGE_LAMPS = [[-9, 7.95, -12.1], [14.5, 7.95, -12.1]];

const ROCK = 0x6d7f72;
const DARK_ROCK = 0x35534b;
const SKIRT_ROCK = 0x5a7a70;
const MOUND_ROCK = 0xb0a27e;
export const SLATE_GLIMMER = 0x4a7a68;
const STONE = 0x6f8579;
const FLOOR = 0xa3b0a0;
const PALE = 0xb0ab98;
const BONE = 0xc4c1a2;
const WALL = 0x44706a;

// The floors and walls are orange where the tower's light falls on them, so their own colours stay grey.

/* ------------------------------------------------------------------ */
/* Rock                                                                 */
/* ------------------------------------------------------------------ */

// How wide the worn edges of a rock are here. The slowest devices leave out those of small ones.
function bevelFor(kit, bevel, size) {
  if (kit.quality === "low" && size < 5) {
    return 0;
  }
  return bevel;
}

// Adds one rock to a batch. `size` is about how big it is in metres; options go to the batch;
// isSplit keeps every broken face flat and sharp.
function addRock(kit, batch, random, cuts, size, options) {
  let bevel = bevelFor(kit, 0.035 + size * 0.009, size);
  if (options.isFar === true && kit.quality !== "high") {
    bevel = 0;
  }
  let soft = 0.5;
  if (options.isSplit === true) {
    soft = 0;
  }
  batch.add(chisel(kit.THREE, cuts, { bevel, random, tile: 5, soft }), Object.assign({ colour: ROCK, worn: 0.25, keepsMap: true, keepsLook: true }, options));
}

// One standing splinter of rock, and often a shorter one grown onto its side.
function addSplinter(kit, batch, random, place, size, options) {
  const [height, width, depth] = size;
  addRock(kit, batch, random, splinterCuts(random, height, width, depth), height, Object.assign({ at: place }, options));
  let isDouble = height > 2.4 && options.isFar !== true;
  if (kit.quality === "low" || (kit.quality === "medium" && height < 4)) {
    isDouble = false;
  }
  if (isDouble) {
    const angle = random() * Math.PI * 2;
    const share = 0.35 + random() * 0.4;
    addRock(kit, batch, random, splinterCuts(random, height * share, width * 0.62, depth * 0.62), height * share, Object.assign({}, options, { at: [place[0] + Math.cos(angle) * width * 0.75, place[1], place[2] + Math.sin(angle) * depth * 0.75] }));
  }
}

// A place in a monolith's own space as a place in the room.
export function onMonolith(side, x, y, z) {
  const [baseX, baseY, baseZ] = MONOLITHS[side];
  const turn = MONOLITH_TURNS[side];
  return [baseX + x * Math.cos(turn) + z * Math.sin(turn), baseY + y, baseZ - x * Math.sin(turn) + z * Math.cos(turn)];
}

// The bulge of wet rock on a monolith's back, which is what lights up. `extra` is metres further out.
export function makeBulge(kit, side, extra) {
  const { THREE, noise } = kit;
  let rows = 30;
  let columns = 22;
  if (kit.quality === "low") {
    rows = 18;
    columns = 13;
  }
  const height = MONOLITH_HEIGHTS[side];
  const shape = new THREE.SphereGeometry(1, columns, rows);
  const place = shape.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const x = place.getX(index);
    const y = place.getY(index);
    const z = place.getZ(index);
    // Lumps that run into each other, like stone that has melted once.
    const lump = (noise.cloud(x * 1.6 + 20 + side * 9, y * 5 + 20) - 0.5) * 0.5 + Math.abs(noise.at(y * 6 + 9, x * 2.4 + z * 2 + 31) - 0.5) * 0.36;
    const out = 1 + lump;
    // It stays behind the slab, so that nothing round shows beside the straight edges.
    place.setXYZ(index, x * (1.4 * out + extra), height * 0.52 + y * (height * 0.23 + extra), -0.6 + z * (1.35 * out + extra));
  }
  shape.computeVertexNormals();
  return shape;
}

// The pieces of a monolith as lists of cuts: the slab that carries the marks (it always comes first), and the
// thinner layers of slate it is split from, each with its own straight edges and its own snapped top, so that
// the outline goes up in steps. Their fronts look along their own +z.
function monolithPieces(side, random) {
  const height = MONOLITH_HEIGHTS[side];
  const marks = MARK_TOPS[side];
  let foot = 0;
  if (side === 0) {
    foot = 1.6;
  }
  const front = [
    cutThrough([-1.62, 8, 0], [-1, 0.012, 0.03]), cutThrough([1.6, 8, 0], [1, 0.02, 0.02]),
    cutThrough([0, 8, 1.3], [0.015, 0.004, 1]), cutThrough([0, 8, 0.25], [0, 0.01, -1]),
    // The corners of the front are split off in two long upright faces.
    cutThrough([-1.42, 8, 1.3], [-0.8, 0.02, 0.6]), cutThrough([1.44, 8, 1.3], [0.45, 0.03, 0.9]),
    // It has snapped off aslant above the marks.
    cutThrough([0.3, marks + 3.1, 1.3], [0.62, 1, 0.3]), cutThrough([-1, marks + 3.4, 1.3], [-1, 0.3, 0.3]),
  ];
  const pieces = [front];
  // Each layer: [left, right, back, front, foot, top, slope of the top]. Heights are shares of the whole.
  const layers = [
    [-1.5, 1.05, -0.35, 0.95, 0, 1, -0.9], [-0.75, 1.72, -0.75, 0.6, 0, 0.88, -1.1], [-1.86, 0.2, -0.65, 0.5, 0, 0.8, 0.8],
    [0.9, 1.98, -0.4, 0.85, 0.1, 0.66, -1.4], [-1.96, -1.2, -0.3, 0.8, 0.04, 0.53, 1.5], [1.35, 2.12, -0.6, 0.45, 0, 0.42, -1.6],
    [-2.1, -1.5, -0.55, 0.42, 0, 0.32, 1.8], [-1.05, -0.2, 0.2, 1.12, 0.6, 0.86, 1.2],
  ];
  layers.forEach(([left, right, back, near, start, top, slope], index) => {
    let low = foot + start * height;
    if (side === 0) {
      // The left one hangs: its layers end at different heights, the outer ones far above the rest.
      low = foot + start * height + [0, 3.1, 4.6, 6.5, 7.4, 5.2, 6.1, 0][index];
    }
    const high = Math.max(low + 2, top * height);
    const cuts = layerCuts(random, [left, low, back], [right, high, near], slope);
    if (side === 0) {
      cuts.push(cutThrough([(left + right) / 2, low + 0.7, 0], [slope * 0.8, -1, (random() - 0.5) * 0.8]));
    }
    pieces.push(cuts);
  });
  if (side === 0) {
    front.push(cutThrough([0.4, 5.4, 1.3], [-0.9, -1, 0.4]), cutThrough([1, 6, 1], [1, -0.7, 0.2]));
  } else {
    front.push(cutThrough([0, 0, 0], [0, -1, 0]));
  }
  // Slivers that stand off the long edges, thin and pointed, and break up what would be one straight line.
  for (const outward of [-1, 1]) {
    let y = foot + 1 + random() * 2;
    if (side === 0) {
      y += 6;
    }
    while (y < height * 0.76) {
      const tall = 1.6 + random() * 3.4;
      const middle = outward * (1.62 + random() * 0.2);
      const half = 0.1 + random() * 0.16;
      const back = -0.5 + random() * 0.7;
      const sliver = layerCuts(random, [middle - half, y, back], [middle + half, y + tall, back + 0.3 + random() * 0.5], outward * -2.4);
      sliver.push(cutThrough([middle + outward * half, y + tall * 0.12, back], [outward, -0.5, 0.1]));
      pieces.push(sliver);
      y += tall * (0.7 + random() * 0.9);
    }
  }
  return pieces;
}

// A monolith as one drawing.
export function makeMonolith(kit, side) {
  const { THREE } = kit;
  const random = makeRandom(300 + side * 17);
  const batch = kit.makeBatch(6);
  const look = { colour: STONE, worn: 0.25, keepsMap: true };
  monolithPieces(side, random).forEach((cuts, index) => {
    let bevel = 0.035;
    if (kit.quality === "low" && index > 0) {
      bevel = 0;
    }
    batch.add(chisel(THREE, cuts, { bevel, random, tile: 6.5, edgeTone: 1.5 }), look);
  });
  // Thin flakes that have half come away beside the marks: flat splinters that lie on the front.
  let flakes = 9;
  if (kit.quality === "medium") {
    flakes = 6;
  } else if (kit.quality === "low") {
    flakes = 0;
  }
  const height = MONOLITH_HEIGHTS[side];
  for (let index = 0; index < flakes; index += 1) {
    const share = 0.3 + random() * 0.4;
    const outward = Math.sign((index % 2) - 0.5);
    const half = 0.07 + random() * 0.1;
    const tall = 0.8 + random() * 2.2;
    const flake = layerCuts(random, [-half, 0, -0.2], [half, tall, 0.07], outward * -2);
    flake.push(cutThrough([0, tall * 0.1, 0], [outward * 1.4, -1, 0.2]));
    batch.add(chisel(THREE, flake, { bevel: 0, random, tile: 6.5 }), Object.assign({}, look, { at: [outward * (1.33 + random() * 0.08), height * share, 1.22], turn: [0, outward * 0.3, 0] }));
  }
  batch.add(makeBulge(kit, side, 0), { colour: 0x55685f, worn: 0.3 });
  if (side === 2) {
    // Two small round seals are cut into the side that looks at the left plate.
    for (const y of [19.4, 18]) {
      for (const radius of [0.36, 0.18]) {
        batch.hoop(radius, 0.06, 18, { at: [-1.5, y, 0.25], turn: [0, Math.PI / 2, 0], colour: 0x7f9c8a });
      }
    }
  }
  return batch.join();
}

// The white marks on a monolith's front, as a sheet that lies just off it.
export function makeMarksMesh(kit, side) {
  const { THREE } = kit;
  const front = monolithPieces(side, makeRandom(1))[0][2];
  const width = 2.5;
  const height = width * 2.6;
  const top = MARK_TOPS[side];
  const shape = kit.own(new THREE.PlaneGeometry(width, height));
  const place = shape.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const x = place.getX(index);
    const y = place.getY(index) + top - height / 2;
    place.setXYZ(index, x, y, (front.distance - front.facing[0] * x - front.facing[1] * y) / front.facing[2] + 0.03);
  }
  if (kit.marks === undefined) {
    kit.marks = kit.own(new THREE.CanvasTexture(paintMarks(256)));
    kit.marks.colorSpace = THREE.SRGBColorSpace;
    kit.marks.anisotropy = 4;
  }
  const material = kit.own(new THREE.MeshBasicMaterial({ map: kit.marks, color: 0xf4fbf2, transparent: true, depthWrite: false }));
  const mesh = new THREE.Mesh(shape, material);
  mesh.position.set(...MONOLITHS[side]);
  mesh.rotation.y = MONOLITH_TURNS[side];
  return mesh;
}

// Adds one of the broken, weathered rocks that were modelled beforehand (see warpriest-scene-clay.js), by its name.
function addBrokenRock(kit, batch, name, options) {
  const shape = kit.clay(name);
  // The figures' wear means nothing on rock.
  delete shape.userData.wear;
  batch.add(shape, Object.assign({ colour: ROCK, worn: 0.25, keepsMap: true }, options));
}

// Leaves out some numbers of a random row: those that a rock modelled beforehand took from it. The rocks after it depend on
// where the row stands.
function passOver(random, count) {
  for (let index = 0; index < count; index += 1) {
    random();
  }
}

// The craggy mound round a slab's foot, which stays when the slab is gone.
function addSkirt(kit, batch, random, place, turn, stretch) {
  const settings = { colour: SKIRT_ROCK, isSplit: true };
  addBrokenRock(kit, batch, "mound", { at: place, turn: [0, turn, 0], size: [1, stretch, 1], colour: MOUND_ROCK });
  // A few small, broken bits lie round it.
  for (let index = 0; index < 6; index += 1) {
    const angle = ((index + random() * 0.8) / 6) * Math.PI * 2;
    const size = 0.16 + random() ** 2 * 0.34;
    addRock(kit, batch, random, boulderCuts(random, size, size * 1.4, size), size, Object.assign({}, settings, { at: [place[0] + Math.cos(angle) * (4.2 + random()), place[1] - 0.12, place[2] + Math.sin(angle) * (3.1 + random() * 0.8)], turn: [0, random() * 6, 0], isFar: true }));
  }
}

// Gravel round the feet of the stones: one small lump, set down many times.
function addPebbles(kit, scene) {
  const { THREE } = kit;
  const random = makeRandom(606);
  let count = 100;
  if (kit.quality === "medium") {
    count = 80;
  } else if (kit.quality === "low") {
    count = 40;
  }
  const pebble = kit.makeBatch(1);
  pebble.add(chisel(THREE, lumpCuts(random, [0, 0.3, 0], [1, 0.62, 0.8], 9, 1.6), { bevel: 0, random, tile: 2 }), { colour: 0x8b9584, worn: 0.2, keepsMap: true });
  const mesh = new THREE.InstancedMesh(pebble.join(), kit.surface("rock", false, {}).material, count);
  kit.own(mesh);
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const twist = new THREE.Euler();
  // Round what they lie, how far out, and how high the ground is there.
  const beds = [[1.5, -6, 5.1, 0], [15.5, -2.5, 5.1, 0], [-6.4, 6.4, 2.7, 0], [7.4, 8.2, 2.9, 0], [-9.4, 1, 5, 0], [1.5, -6, 5.6, 0]];
  for (let index = 0; index < count; index += 1) {
    const bed = beds[index % beds.length];
    let x = 0;
    let z = 0;
    for (let look = 0; look < 12; look += 1) {
      const angle = random() * Math.PI * 2;
      const out = bed[2] * (0.8 + random() * 0.45);
      x = bed[0] + Math.cos(angle) * out;
      z = bed[1] + Math.sin(angle) * out * 0.78;
      if (Math.hypot(x, z) > 3.4) {
        break;
      }
    }
    const size = 0.05 + random() ** 2 * 0.15;
    matrix.compose(new THREE.Vector3(x, bed[3] + 0.01, z), spin.setFromEuler(twist.set((random() - 0.5) * 0.5, random() * 6, 0)), new THREE.Vector3(size, size, size));
    mesh.setMatrixAt(index, matrix);
  }
  mesh.frustumCulled = false;
  scene.add(mesh);
}

/* ------------------------------------------------------------------ */
/* Turned shapes: platforms, kerbs, discs                               */
/* ------------------------------------------------------------------ */

// A shape turned round an upright axis. `profile` is [radius, height, strip] from its first edge to its last;
// `strip` names the piece of trim on the band that starts there, and without one the painted surface runs over
// it, `tile` metres to a picture.
export function addTurned(kit, batch, centre, profile, sides, tile, options) {
  const { THREE } = kit;
  let count = sides;
  if (kit.quality === "low" && sides > 20) {
    count = Math.round(sides * 0.6);
  }
  const places = [];
  const maps = [];
  const indices = [];
  // Every band gets its own two rows of points, so the edges between them stay sharp.
  let climbed = 0;
  for (let step = 0; step < profile.length - 1; step += 1) {
    const start = places.length / 3;
    const low = profile[step];
    const high = profile[step + 1];
    const radius = Math.max(low[0], high[0]);
    const span = Math.hypot(high[0] - low[0], high[1] - low[1]);
    const isStrip = low.length > 2;
    let repeats = Math.max(1, Math.round((Math.PI * 2 * radius) / tile));
    let edges = [climbed / tile, (climbed + span) / tile];
    if (isStrip) {
      repeats = Math.max(1, Math.round((Math.PI * 2 * radius) / (4 * Math.max(0.55, span))));
      const [bottom, top] = TRIM_STRIPS[low[2]];
      edges = [bottom, top];
      if (high[1] < low[1]) {
        edges = [top, bottom];
      }
    }
    climbed += span;
    for (let side = 0; side <= count; side += 1) {
      const angle = (side / count) * Math.PI * 2;
      [low, high].forEach(([reach, height], end) => {
        places.push(Math.cos(angle) * reach, height, Math.sin(angle) * reach);
        maps.push((side / count) * repeats, edges[end]);
      });
      if (side < count) {
        const corner = start + side * 2;
        indices.push(corner, corner + 1, corner + 2, corner + 1, corner + 3, corner + 2);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(maps), 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  batch.add(shape, Object.assign({ at: centre, keepsMap: true, worn: 0.2 }, options));
}

// A flat round floor.
export function addFloor(kit, batch, centre, radius, options) {
  batch.add(new kit.THREE.CircleGeometry(radius, 56), Object.assign({ at: centre, turn: [-Math.PI / 2, 0, 0], colour: FLOOR, worn: 0.25 }, options));
}

// One plate: a disc of stone with a ribbed, broken rim and a thin ring let into its middle.
function addPlate(kit, parts, plate) {
  const { flagstone, trim } = parts;
  addFloor(kit, flagstone, [plate[0], plate[1] + PLATE_TOP - 0.02, plate[2]], 2.62, { colour: 0xa9b8a4 });
  addTurned(kit, trim, plate, [[2.6, 0.3, "lips"], [2.92, 0.29], [3.0, 0.2, "frieze"], [3.18, 0.06], [3.22, 0]], 72, 2.6, { colour: 0x74857a });
  trim.hoop(0.85, 0.016, 60, { at: [plate[0], plate[1] + PLATE_TOP - 0.012, plate[2]], turn: [Math.PI / 2, 0, 0], colour: 0x1b2a26, worn: 0.1 });
  let count = 64;
  if (kit.quality === "medium") {
    count = 48;
  } else if (kit.quality === "low") {
    count = 24;
  }
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const long = 0.1 + ((index * 7) % 5) * 0.022;
    trim.box(0.13, 0.12, long, { at: [plate[0] + Math.cos(angle) * 3.1, plate[1] + 0.13, plate[2] + Math.sin(angle) * 3.1], turn: [0, -angle, 0], colour: 0x708074, worn: 0.6, strip: "pocked" });
  }
}

// The fringe of thick carved ribs that hangs under the balcony's rim, bent in to the drum, every one torn off
// at its own length, with ladders of small bars between some of them.
function addFringe(kit, batch, centre, random) {
  let count = 76;
  if (kit.quality === "low") {
    count = 44;
  }
  let run = 0.8;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    if (random() < 0.3) {
      run = 0.45 + random() * 0.9;
    }
    const foot = 9.9 - run - random() * 0.4;
    const width = 0.24 + (index % 3) * 0.05;
    // A bent bar, drawn as an outline that is stretched along the way it hangs.
    const line = [[5.5, 11.98], [4.75, 11.7], [4.36, 11.1], [4.24, 10.3], [4.2, foot]];
    const place = [];
    const maps = [];
    const indices = [];
    let long = 0;
    line.forEach(([radius, y], step) => {
      if (step > 0) {
        long += Math.hypot(radius - line[step - 1][0], y - line[step - 1][1]);
      }
      let half = width / 2;
      if (step === line.length - 1) {
        half *= 0.55;
      }
      for (const [aside, out, across] of [[-half, 0, 0.51], [-half, 0.13, 0.56], [half, 0.13, 0.69], [half, 0, 0.74]]) {
        place.push(Math.cos(angle) * (radius + out) - Math.sin(angle) * aside, y - out * 0.4, Math.sin(angle) * (radius + out) + Math.cos(angle) * aside);
        maps.push(long * 0.5 + index * 0.37, across);
      }
      if (step > 0) {
        const corner = (step - 1) * 4;
        for (let edge = 0; edge < 3; edge += 1) {
          indices.push(corner + edge, corner + edge + 4, corner + edge + 1, corner + edge + 1, corner + edge + 4, corner + edge + 5);
        }
      }
    });
    const shape = new kit.THREE.BufferGeometry();
    shape.setAttribute("position", new kit.THREE.BufferAttribute(new Float32Array(place), 3));
    shape.setAttribute("uv", new kit.THREE.BufferAttribute(new Float32Array(maps), 2));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    batch.add(shape, { at: centre, colour: [0x7a4a34, 0x5f3a2c, 0x6d4a3a][index % 3], worn: 0.4, keepsMap: true });
    if (kit.quality !== "low" && index % 6 < 2) {
      const nextAngle = ((index + 0.5) / count) * Math.PI * 2;
      for (let bar = 0; bar < 5; bar += 1) {
        batch.box(0.26, 0.05, 0.06, { at: [centre[0] + Math.cos(nextAngle) * 4.3, 10.4 - bar * 0.24, centre[2] + Math.sin(nextAngle) * 4.3], turn: [0, -nextAngle + Math.PI / 2, 0], colour: 0x7f4a34, strip: "pocked" });
      }
    }
  }
}

// The left plate's round balcony on its drum. This is the big orange thing on the left.
function addBalcony(kit, parts, random) {
  const { flagstone, trim, plaster } = parts;
  const centre = [-17, 0, 5];
  addFloor(kit, flagstone, [centre[0], 13, centre[2]], 6.1, { colour: PALE });
  addTurned(kit, trim, centre, [[6.02, 13.0, "lips"], [6.1, 13.14, "pocked"], [6.4, 13.16], [6.47, 13.06, "frieze"], [6.47, 12.34, "lips"], [6.3, 12.1], [6.18, 11.98]], 84, 3.4, { colour: 0xb79f86 });
  addTurned(kit, plaster, centre, [[6.2, 11.98], [4.1, 11.75]], 60, 5, { colour: 0x4d5c50 });
  addTurned(kit, plaster, centre, [[4.12, 12], [4.02, 8.6], [4.06, 5.5], [4.2, 3.5], [4.5, 3.05]], 60, 7, { colour: 0xb98c62 });
  addTurned(kit, trim, centre, [[4.4, 3.06, "pocked"], [5.7, 2.92], [5.8, 2.8, "frieze"], [5.8, 2.1, "lips"], [5.3, 1.7], [5.0, 1.5, "flutes"], [5.1, -0.4]], 60, 3, { colour: 0x8b7a67 });
  addFringe(kit, trim, centre, random);
  // Broken stone lies along the floor's edge, and a low wall of panels stands at the back.
  const wall = [-20.6, 13, 0.2];
  trim.box(5.4, 1.15, 0.6, { at: [wall[0], wall[1] + 0.5, wall[2]], turn: [0, 0.55, 0], colour: 0x3c4c45, strip: "frieze" });
  trim.box(5.7, 0.2, 0.8, { at: [wall[0], wall[1] + 1.15, wall[2]], turn: [0, 0.55, 0], colour: 0x4d5d54, strip: "lips" });
  for (let index = 0; index < 9; index += 1) {
    const size = 0.1 + random() * 0.18;
    addRock(kit, parts.rock, random, boulderCuts(random, size, size * 1.5, size), size, { at: [-17.6 + random() * 2.2, 13, -0.4 + random() * 1.2], turn: [0, random() * 6, 0], colour: 0x9aa394 });
  }
}

// The right plate's terrace. Two great pillars and a heap of broken slabs stand along its left side.
function addTerrace(kit, parts, random) {
  const { flagstone, trim, plaster, slate } = parts;
  const centre = [19.6, 0, 7];
  addFloor(kit, flagstone, [centre[0], 5, centre[2]], 5.95, { colour: PALE });
  addTurned(kit, trim, centre, [[5.88, 5.0, "lips"], [5.95, 5.1, "pocked"], [6.22, 5.1], [6.3, 5, "frieze"], [6.3, 4.3, "lips"], [6, 4.0], [5.9, 3.8]], 72, 3.4, { colour: 0x8b8a78 });
  addTurned(kit, plaster, centre, [[5.8, 3.9], [5.8, -0.4]], 60, 6, { colour: 0x4f6a62 });

  // The first pillar: it runs up into the roof, with a shorter slab grown onto either side.
  const pillar = [10.7, -0.4, 6.4];
  const body = slabCuts(random, [-1.75, 0, -1.35], [1.75, 27, 1.4], 0.03);
  body.push(cutThrough([-1.4, 10, 1.4], [-0.74, 0.01, 0.66]), cutThrough([1.4, 12, -1.35], [0.7, 0.02, -0.7]), cutThrough([1.3, 10, 1.4], [0.5, -0.01, 0.86]), cutThrough([-1.5, 10, -1.2], [-0.6, 0, -0.8]));
  addRock(kit, slate, random, body, 9, { at: pillar, colour: 0x7c9a86, isSplit: true });
  const near = slabCuts(random, [-2.5, 0, 0.2], [0.4, 8.6, 1.9], 0.12);
  near.push(cutThrough([-1.4, 6.6, 1.6], [-0.7, 0.62, 0.3]), cutThrough([-0.2, 8, 1.4], [0.66, 0.6, 0.3]), cutThrough([-2, 4, 1.7], [-0.62, 0.05, 0.76]));
  addRock(kit, slate, random, near, 8, { at: pillar, isSplit: true });
  const far = slabCuts(random, [0.2, 3, -2.3], [2.3, 14.2, 0.2], 0.08);
  far.push(cutThrough([1.4, 12, -1.8], [0.4, 0.5, -0.76]), cutThrough([2, 10, -1.6], [0.7, 0.08, -0.7]));
  addRock(kit, slate, random, far, 9, { at: pillar, isSplit: true });
  [[9.2, 8.6], [8.6, 5.2], [9.7, 9.3]].forEach(([x, z], index) => {
    addBrokenRock(kit, slate, "splinter" + index, { at: [x, -0.3, z], colour: 0x6d8a7e });
  });
  passOver(random, 57);

  // The second: shorter, standing on the heap, with one edge in the orange light.
  const shard = slabCuts(random, [-1.1, 0, -1], [1.2, 12.6, 1.1], 0.06);
  shard.push(cutThrough([0.5, 11.6, 0], [0.62, 0.78, 0.1]), cutThrough([-0.9, 11.2, 0], [-0.8, 0.5, 0.2]), cutThrough([-0.8, 6, -0.9], [-0.7, 0.03, -0.7]), cutThrough([-0.9, 6, 0.9], [-0.7, 0.02, 0.7]), cutThrough([0, 11.9, 0.7], [0, 0.6, 0.8]));
  addRock(kit, slate, random, shard, 9, { at: [12.8, 3, 11], turn: [0, 0.3, -0.05], isSplit: true });
  const step = slabCuts(random, [-1.7, 0, -1.3], [1.4, 6.4, 1.2], 0.12);
  step.push(cutThrough([-1.2, 5.6, 0], [-0.7, 0.7, 0.2]), cutThrough([0.8, 5.8, 1], [0.4, 0.6, 0.7]));
  addRock(kit, slate, random, step, 7, { at: [13, 0, 10.7], turn: [0, 0.4, 0], isSplit: true });

  // The heap between them and behind: slabs with flat broken tops, like great steps.
  for (const [x, z, height, width, turn] of [[16.3, 13.8, 13.2, 1.5, 0.3], [14.4, 13.6, 9.4, 1.7, -0.2], [12.1, 8.6, 6.6, 1.3, 0.5], [14.6, 12, 7.2, 1.2, 0.8], [17.6, 14.6, 8.2, 1.2, 0.1], [12.4, 3.4, 5.6, 1.1, 0.2], [13, 1.4, 4.6, 1.2, 0.7]]) {
    const cuts = slabCuts(random, [-width, 0, -width * 0.9], [width, height, width * 0.9], 0.14);
    cuts.push(cutThrough([width * 0.6, height * 0.9, 0], [0.7, 0.6, -0.3]), cutThrough([-width * 0.7, height * 0.86, 0], [-0.7, 0.6, 0.3]), cutThrough([width * 0.7, height * 0.5, width * 0.7], [0.7, 0.05, 0.7]), cutThrough([-width * 0.7, height * 0.5, -width * 0.7], [-0.7, 0.05, -0.7]));
    addRock(kit, slate, random, cuts, height, { at: [x, -0.2, z], turn: [0, turn, 0], isSplit: true });
  }
  // Rubble at the far side of its floor.
  [[24.4, 5.4, 1.7], [23.9, 4.7, 5.73], [24.6, 6.2, 0.83], [23.4, 4.3, 1.67], [24.2, 9.8, 3]].forEach(([x, z, turn], index) => {
    addBrokenRock(kit, slate, "rubble" + index, { at: [x, 5, z], turn: [0, turn, 0], colour: 0x6d8a7e });
  });
  passOver(random, 195);
}

// One railing of the ledge: a sheet of upright ribs that bows out at its foot like a hull, between two thick curved
// posts with carved heads.
function addRailing(kit, parts, place) {
  const { trim, plaster } = parts;
  const { THREE } = kit;
  // How far its front stands out at each height, as shares of 1.6 m.
  const bow = [[0, 0.62], [0.22, 0.26], [0.5, 0.06], [0.8, 0.04], [1, 0.16]];
  let ribs = 22;
  let bars = 5;
  if (kit.quality === "medium") {
    ribs = 15;
    bars = 4;
  } else if (kit.quality === "low") {
    ribs = 7;
    bars = 2;
  }
  for (const side of [-1, 1]) {
    const line = bow.map(([share, out], index) => {
      return [place[0] + side * (1.72 + out * 0.5), place[1] + share * 1.6, place[2] + out, [0.24, 0.17, 0.15, 0.17, 0.21][index]];
    });
    plaster.add(limb(THREE, line, 6, { isFlat: true }), { colour: 0x4a5a4e, worn: 0.4 });
    trim.box(0.5, 0.42, 0.5, { at: [place[0] + side * 1.84, place[1] + 1.68, place[2] + 0.22], turn: [0.35, side * 0.3, side * -0.35], colour: 0x56665a, strip: "frieze" });
  }
  plaster.box(3.4, 0.62, 0.12, { at: [place[0], place[1] + 0.42, place[2] + 0.2], turn: [-0.62, 0, 0], colour: 0x475347 });
  plaster.box(3.4, 0.8, 0.07, { at: [place[0], place[1] + 1.1, place[2]], colour: 0x1c2620 });
  for (let index = 0; index < ribs; index += 1) {
    const x = place[0] + (((index + 0.5) / ribs) * 2 - 1) * 1.62;
    const short = ((index * 5) % 4) * 0.09;
    trim.box(0.07, 0.95 - short, 0.09, { at: [x, place[1] + 1.12 + short / 2, place[2] + 0.07], turn: [0.05, 0, 0], colour: [0xa58f5c, 0x8a7a52, 0x6f6a4c][index % 3], strip: "lips" });
  }
  for (let index = 0; index < bars; index += 1) {
    trim.box(3.3, 0.05, 0.07, { at: [place[0], place[1] + 0.8 + (index / bars) * 0.86, place[2] + 0.1], colour: 0x978557, strip: "lips" });
  }
}

// The Warpriest's ledge, its lamps, the wall and the black doorway under it, and the steps behind.
function addLedge(kit, parts, random) {
  const { flagstone, trim, plaster, rock, dark } = parts;
  const width = LEDGE.right - LEDGE.left;
  const middle = (LEDGE.right + LEDGE.left) / 2;
  flagstone.box(width + 4, 0.4, 20, { at: [middle, LEDGE.top - 0.2, LEDGE.front - 10], colour: PALE });
  trim.box(width, 0.2, 0.62, { at: [middle, LEDGE.top + 0.02, LEDGE.front - 0.05], colour: 0x93a090, strip: "lips" });
  trim.box(width, 0.62, 0.3, { at: [middle, LEDGE.top - 0.38, LEDGE.front], colour: 0x8b9a8a, strip: "frieze" });
  trim.box(width, 0.22, 0.62, { at: [middle, LEDGE.top - 0.8, LEDGE.front - 0.2], colour: 0x6d7f72, strip: "lips" });
  // The underside slopes back to the wall, in shade.
  plaster.box(width, 0.3, 3.4, { at: [middle, LEDGE.top - 1.7, LEDGE.front - 1.9], turn: [-0.42, 0, 0], colour: 0x3c5048 });
  plaster.box(width + 30, 8, 0.6, { at: [middle, 3, LEDGE.front - 3.4], colour: 0x86b8ab, worn: 0.2 });
  // Its ends curve forward and round, as thick lips on round drums.
  for (const [x, z, radius] of [[LEDGE.left - 4.4, LEDGE.front - 4, 5.2], [LEDGE.right + 5.6, LEDGE.front - 4.6, 6.4]]) {
    // A little higher than the long ledge, which reaches under it: at one height the two would flicker.
    addFloor(kit, flagstone, [x, LEDGE.top + 0.03, z], radius, { colour: 0x8c9a8a });
    addTurned(kit, trim, [x, 0, z], [[radius - 0.1, 7.52, "lips"], [radius + 0.15, 7.5, "frieze"], [radius + 0.15, 6.8, "lips"], [radius - 0.2, 6.5], [radius - 1.4, 5.7]], 60, 3.4, { colour: 0x8b9a8a });
    addTurned(kit, plaster, [x, 0, z], [[radius - 1.4, 5.8], [radius - 1.5, -0.4]], 50, 6, { colour: 0x6d978c });
  }
  // Fluted piers lean under it, in pairs.
  for (const x of [-7.4, -5.9, -1.6, 3.6, 5, 9.2, 10.7, 14.6]) {
    trim.box(0.95, 7.4, 0.8, { at: [x, 3.1, LEDGE.front - 2.6], turn: [0.07, 0, 0], colour: 0x86a698, strip: "flutes" });
    trim.box(1.25, 0.5, 1.4, { at: [x, 6.3, LEDGE.front - 2.1], colour: 0x6d7f72, strip: "lips" });
  }
  trim.box(3.5, 0.5, 0.5, { at: [7.1, 4.25, LEDGE.front - 2.95], colour: 0x708a7d, strip: "lips" });
  dark.box(2.7, 4.4, 0.5, { at: [7.1, 1.8, LEDGE.front - 3], colour: 0x010303, worn: 0 });
  for (const [y, z, reach] of [[7.85, -18.6, 20], [8.3, -20, 18], [8.75, -21.4, 16], [9.2, -22.8, 14.5]]) {
    flagstone.box(reach, 0.45, 14, { at: [4, y - 0.2, z - 7], colour: 0xb7ad92 });
    trim.box(reach, 0.2, 0.14, { at: [4, y - 0.06, z], colour: 0xb7ad92, strip: "lips" });
  }
  // Two bent, ribbed railings stand at the foot of the steps, with the way up between them.
  for (const side of [-1, 1]) {
    addRailing(kit, parts, [PORTAL[0] + side * 4.7, LEDGE.top, -17.5]);
  }
  // Rubble has piled up at both ends of the steps.
  let stones = 46;
  if (kit.quality === "medium") {
    stones = 22;
  } else if (kit.quality === "low") {
    stones = 18;
  }
  for (let index = 0; index < stones; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const size = 0.16 + random() ** 2 * 0.7;
    addRock(kit, rock, random, boulderCuts(random, size * 1.2, size * 1.2, size), size, { at: [4 + side * (9 + random() * 4.5), 7.45, -18 - random() * 8], turn: [0, random() * 6, 0], colour: 0x7c7f6c, isFar: true });
  }
}

// The two pitted columns of bone, and the splinters and boulders by the middle plate.
function addColumns(kit, parts) {
  const { bone, slate } = parts;
  for (const [x, z, half, height, turn] of [[-10.5, 4.5, 2.05, 7.6, 0.2], [-8.4, -3.5, 1.72, 7.5, 0.32]]) {
    bone.add(block(kit.THREE, half, height + 0.4, 0.5, 8.2), { at: [x, -0.4, z], turn: [0, turn, 0], colour: BONE, worn: 0.08, keepsMap: true });
  }
  [[-11.6, 7.6, 0.2], [-10.6, 8, 0.5], [-9.9, 7.7, 0], [-9.1, 7.4, 0.3]].forEach(([x, z, turn], index) => {
    addBrokenRock(kit, slate, "slab" + index, { at: [x, -0.3, z], turn: [-0.03, turn, 0.03], colour: 0x6d8a7e });
  });
  [[-6.6, 6.4, 4.46], [-4.9, 5.4, 0.68], [6.9, 8.4, 3.55], [8.5, 7.8, 1.31], [5.7, 7.4, 4.56]].forEach(([x, z, turn], index) => {
    addBrokenRock(kit, slate, "boulder" + index, { at: [x, -0.4, z], turn: [0, turn, 0], colour: 0x5a7a72 });
  });
}

// The ribbed tower with its light, and the two curved ribs at its foot that make the arch.
function addTower(kit, parts) {
  const { trim, rock, plaster, lights } = parts;
  const [x, , z] = PORTAL;
  const random = makeRandom(5150);
  // The shaft: fluted, narrow and square, with darker flutes at its corners.
  trim.box(3.2, 16, 2.6, { at: [x + 3.9, 28, z - 9], turn: [0.03, 0, 0], colour: 0xa39b82, strip: "flutes" });
  for (const side of [-1, 1]) {
    trim.box(0.5, 17, 3, { at: [x + 3.9 + side * 1.75, 27, z - 9], turn: [0.03, 0, side * -0.02], colour: 0x7d7a66, strip: "frieze" });
  }
  trim.box(1.7, 0.9, 1.7, { at: [x + 3.9, 35.6, z - 9], colour: 0xb0a78c, strip: "lips" });
  plaster.tube(2.2, 5, 26, 9, { at: [x + 3.6, 14, z - 8], colour: 0x7a7a66 });
  // The spine that runs down behind the arch, bone by bone.
  let bones = 26;
  if (kit.quality === "medium") {
    bones = 16;
  } else if (kit.quality === "low") {
    bones = 9;
  }
  for (let index = 0; index < bones; index += 1) {
    const share = index / bones;
    const y = 10.5 + share * 15;
    const wide = 1.9 - share * 0.5;
    trim.add(armour(kit.THREE, [[-wide, -0.22], [-0.5, -0.3], [0.5, -0.3], [wide, -0.22], [wide * 0.8, 0.12], [0.4, 0.24], [-0.4, 0.24], [-wide * 0.8, 0.12]], { depth: 0.3, ridge: [0, 0, 0.75] }), { at: [x, y, z - 1.5 - share * 0.9], turn: [-0.12, 0, 0], colour: 0x807c68, worn: 0.4 });
  }
  // The rock it grows out of, heavy at the foot and hanging in folds round the shaft.
  for (let index = 0; index < 30; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const out = 1.9 + random() * 10;
    addSplinter(kit, rock, random, [x + 3 + side * out, 6.5, z - 7 - random() * 4], [Math.max(5, 28 - out * 2.1 + random() * 4), 1.3 + random() * 1.5, 1.6], { colour: 0x6b6d58, isFar: true, turn: [0, 0, side * 0.05] });
  }
  // The ribs: thick at the shoulder, close together at the top, one edge set with teeth, windows and lights.
  for (const side of [-1, 1]) {
    const points = [[x + side * 5.1, 7.2, z + 1.2], [x + side * 6.6, 10.2, z + 1], [x + side * 6.5, 13, z + 0.5], [x + side * 5, 16.6, z - 0.4], [x + side * 3.5, 20.4, z - 1.4], [x + side * 2.9, 23.4, z - 2]];
    const reach = [0.75, 1.25, 1.35, 1.05, 0.7, 0.35];
    const line = points.map((point, index) => {
      return [point[0] + side * 0.3, point[1], point[2] - 0.3, reach[index]];
    });
    plaster.add(limb(kit.THREE, line, 8, {}), { colour: 0x9a9a82, worn: 0.3 });
    let steps = 38;
    if (kit.quality === "medium") {
      steps = 28;
    } else if (kit.quality === "low") {
      steps = 14;
    }
    for (let index = 0; index < steps; index += 1) {
      const share = (index / steps) * 4.98;
      const step = Math.floor(share);
      const at = between(points[step], points[step + 1], share - step);
      const wide = reach[step] + (reach[step + 1] - reach[step]) * (share - step);
      const lean = Math.atan2(points[step + 1][0] - points[step][0], points[step + 1][1] - points[step][1]);
      trim.box(0.75, 0.3, 0.5, { at: [at[0] - side * (wide * 0.72), at[1], at[2] + wide * 0.45], turn: [0, side * 0.4, -lean], colour: [0x8b8a74, 0x5c5f50][index % 2], strip: "frieze" });
      trim.box(0.3, 0.34, 0.24, { at: [at[0] - side * (wide * 0.72 + 0.4), at[1], at[2] + wide * 0.3], turn: [0, 0, -lean], colour: 0x77786a, strip: "pocked" });
      if (random() < 0.72) {
        lights.box(0.1, 0.13, 0.06, { at: [at[0] - side * (wide * 0.2 + random() * 0.4), at[1] + random() * 0.4, at[2] + wide * 0.86], colour: 0xffa25c, worn: 0.4 });
      }
    }
  }
}

// The great hood over the right terrace, whose left face burns orange, on its bent fluted leg, and the rocks
// that hang from the roof.
function addOverhead(kit, parts) {
  const { plaster, trim, rock } = parts;
  const random = makeRandom(4242);
  const hood = [21, 0, 7.6];
  addTurned(kit, plaster, hood, [[7, 17.8], [5.9, 26], [3.6, 42]], 8, 9, { colour: 0xb39a80 });
  addTurned(kit, trim, hood, [[6.9, 17.85, "lips"], [7.3, 17.7, "frieze"], [7.35, 16.8, "lips"], [6.9, 16.5]], 8, 3.4, { colour: 0xa8937a });
  addTurned(kit, plaster, hood, [[6.95, 16.55], [0.1, 17.2]], 8, 5, { colour: 0x2b3833 });
  for (let index = 0; index < 9; index += 1) {
    trim.box(12.4 - Math.abs(index - 4) * 1.5, 0.16, 0.2, { at: [hood[0], 16.62, hood[2] - 5.2 + index * 1.3], colour: 0x26322d, strip: "pocked" });
  }
  for (const [x, z] of [[27.4, 3.2], [26.8, 12.4]]) {
    trim.box(1.9, 8, 1.6, { at: [x - 0.5, 13.2, z], turn: [0, 0, -0.32], colour: 0x9a8468, strip: "flutes" });
    trim.box(1.7, 10.6, 1.5, { at: [x + 0.6, 4.6, z], turn: [0, 0, 0.05], colour: 0x8a7a64, strip: "flutes" });
  }
  // Rocks that hang: splinters turned over.
  for (const [x, y, z, length, width] of [[27, 34, -14, 13, 2.4], [-5, 40, -20, 10, 2]]) {
    addSplinter(kit, rock, random, [x, y, z], [length, width, width * 0.9], { turn: [Math.PI, 0, 0] });
  }
}

// One tall leaning pylon of the far wall: a tapering body between two ribs with rungs across them, broken off
// at the top.
function addPylon(kit, parts, random, place, height, wide, lean) {
  const { plaster, trim } = parts;
  const [x, z] = place;
  const body = [
    cutThrough([-wide, 0, 0], [-1, 0.09, 0.05]), cutThrough([wide, 0, 0], [1, 0.09, 0.05]), cutThrough([0, 0, 1.4], [0, 0.05, 1]), cutThrough([0, 0, -1.5], [0, 0, -1]),
    cutThrough([0, 0, 0], [0, -1, 0]), cutThrough([-0.4, height, 0], [0.4, 1, 0.1]), cutThrough([-1, height - 1, 0], [-0.8, 0.8, 0]),
  ];
  plaster.add(chisel(kit.THREE, body, { bevel: 0, random, tile: 9 }), { at: [x, 0, z], turn: [-0.04, 0, lean], colour: 0x4c7a72, worn: 0.3, keepsMap: true });
  let rungs = Math.round(height / 1.5);
  if (kit.quality === "medium") {
    rungs = Math.round(height / 2.4);
  } else if (kit.quality === "low") {
    rungs = Math.round(height / 5);
  }
  for (const side of [-1, 1]) {
    trim.box(0.55, height * 1.03, 1, { at: [x + side * (wide - height * 0.045) - Math.sin(lean) * height * 0.5, height / 2, z + 1.2], turn: [-0.09, 0, lean + side * 0.09], colour: 0x5b877c, strip: "flutes" });
    for (let rung = 0; rung < rungs; rung += 1) {
      const y = ((rung + 0.5) / rungs) * height;
      trim.box(1.3, 0.22, 0.5, { at: [x + side * (wide - y * 0.09 - 0.6) - Math.sin(lean) * y, y, z + 1.5 - y * 0.05], turn: [0, 0, lean], colour: 0x426b62, strip: "pocked" });
    }
  }
  // The jagged crown.
  for (let index = 0; index < 5; index += 1) {
    trim.box(0.3 + random() * 0.3, 1 + random() * 2.2, 0.4, { at: [x - Math.sin(lean) * height + (index - 2) * 0.6, height + 0.2, z - 1], turn: [0, 0, (random() - 0.5) * 0.3], colour: 0x3b5e56, strip: "pocked" });
  }
}

// The far walls: leaning pylons, jagged rock between them, ribs that climb into the dark, and the two pale
// doorways.
function addWalls(kit, parts, isOpenBehind) {
  const { flagstone, trim, plaster, rock, dark } = parts;
  const random = makeRandom(31);
  plaster.box(110, 60, 1, { at: [0, 26, -47], colour: WALL });
  if (!isOpenBehind) {
    plaster.box(110, 60, 1, { at: [0, 26, 40], colour: 0x32504a });
  }
  for (const side of [-1, 1]) {
    plaster.box(1, 60, 100, { at: [side * 39, 26, -5], colour: 0x3b625c });
  }
  for (const [x, z, height, wide, lean] of [[-31, -42, 34, 4, -0.07], [-13.5, -40, 38, 3.4, -0.12], [-7.5, -43, 44, 2.6, -0.1], [15.5, -41, 40, 3.2, 0.12], [22, -43, 34, 3.6, 0.1], [34, -40, 36, 4, 0.05]]) {
    addPylon(kit, parts, random, [x, z], height, wide, lean);
  }
  let ribSides = 5;
  if (kit.quality === "low") {
    ribSides = 3;
  }
  // Hive ribs: long bent bones that lie along the walls and fade upwards.
  for (let index = 0; index < 16; index += 1) {
    const side = Math.sign((index % 2) - 0.5);
    const z = -34 + Math.floor(index / 2) * 7;
    const line = [];
    for (let step = 0; step < 7; step += 1) {
      const share = step / 6;
      line.push([side * (38 - Math.sin(share * Math.PI * 0.75) * 5.5), share * 36, z + share * 2, 0.75 - share * 0.35]);
    }
    trim.add(limb(kit.THREE, line, ribSides, {}), { colour: 0x4b7068, worn: 0.4 });
  }
  for (let index = 0; index < 34; index += 1) {
    const x = -36 + index * 2.2 + random() * 1.5;
    const height = 8 + random() ** 2 * 24;
    if (Math.abs(x - 4.5) < 8) {
      continue;
    }
    addSplinter(kit, rock, random, [x, 0, -39 + random() * 6], [height, 1.4 + random() * 1.7, 1.7], { colour: DARK_ROCK, isFar: true });
  }
  for (const side of [-1, 1]) {
    for (let index = 0; index < 13; index += 1) {
      const height = 6 + random() ** 2 * 20;
      addSplinter(kit, rock, random, [side * (32 + random() * 4), 0, -34 + index * 4.6 + random() * 3], [height, 1.6 + random() * 1.9, 2], { colour: DARK_ROCK, isFar: true });
    }
  }
  // Square pillars of the same bone as the pitted ones stand in the haze behind the left stone.
  for (const [x, z, height] of [[-16, -21, 19], [-12.4, -23, 17], [-19.6, -25, 16]]) {
    plaster.box(2.6, height, 2.4, { at: [x, height / 2, z], turn: [0, 0.4, 0], colour: 0x7a9c90 });
  }
  // The doorways, with thick stepped frames and haze behind them.
  for (const [x, z, turn] of [[-27, -30, 0.55], [28, -31, -0.55]]) {
    const out = [Math.sin(turn), Math.cos(turn)];
    for (let step = 0; step < 3; step += 1) {
      const reach = 4.2 + step * 0.75;
      const deep = step * 0.5;
      for (const edge of [-1, 1]) {
        trim.box(0.8, 8 + step, 0.9, { at: [x + edge * reach * Math.cos(turn) + out[0] * deep, 7.5 + (8 + step) / 2, z - edge * reach * Math.sin(turn) + out[1] * deep], turn: [0, turn, edge * -0.06], colour: 0x6f9484, strip: ["flutes", "lips", "frieze"][step] });
      }
      trim.box(reach * 2 + 0.8, 0.9, 0.9, { at: [x + out[0] * deep, 15.6 + step * 0.9, z + out[1] * deep], turn: [0, turn, 0], colour: 0x6f9484, strip: ["flutes", "lips", "frieze"][step] });
    }
    dark.box(8.4, 8, 0.1, { at: [x, 11.5, z], turn: [0, turn, 0], colour: 0x1b2a20, worn: 0.4 });
    flagstone.box(16, 7.6, 12, { at: [x, 3.7, z - 1], turn: [0, turn, 0], colour: 0x5f8a80 });
  }
}

// The uneven ground, the round middle terrace, and the crystals that grow at every rock's foot.
function addGround(kit, scene, parts) {
  const { THREE, noise } = kit;
  const { flagstone, trim } = parts;
  let cells = 40;
  if (kit.quality === "medium") {
    cells = 30;
  } else if (kit.quality === "low") {
    cells = 26;
  }
  const shape = new THREE.PlaneGeometry(84, 78, cells, cells);
  const place = shape.attributes.position;
  for (let index = 0; index < place.count; index += 1) {
    const x = place.getX(index);
    const y = place.getY(index);
    const away = Math.hypot(x, y + 7);
    const flat = Math.max(0, Math.min(1, (away - 8.5) / 8.5));
    place.setZ(index, (noise.cloud(x * 0.14 + 40, y * 0.14 + 40) - 0.42) * 2.1 * flat);
  }
  shape.computeVertexNormals();
  flagstone.add(shape, { at: [0, -0.16, -7], turn: [-Math.PI / 2, 0, 0], colour: 0x7f8f84, worn: 0.4 });
  addFloor(kit, flagstone, [0, 0, 0], 7.2, { colour: FLOOR });
  addTurned(kit, trim, [0, 0, 0], [[7.15, 0.0, "lips"], [7.95, 0.03], [8.2, 0.03, "frieze"], [8.35, -0.4]], 90, 3, { colour: 0x8c9a8a });

  let count = 320;
  if (kit.quality === "medium") {
    count = 170;
  } else if (kit.quality === "low") {
    count = 48;
  }
  const random = makeRandom(808);
  const crystal = kit.makeBatch(1);
  crystal.add(chisel(THREE, [
    cutThrough([0, 0, 0], [0, -1, 0]), cutThrough([0.19, 0.2, 0], [1, 0.16, 0]), cutThrough([-0.1, 0.2, 0.16], [-0.5, 0.1, 0.87]), cutThrough([-0.1, 0.2, -0.17], [-0.5, 0.12, -0.87]),
    cutThrough([0.05, 1, 0], [0.8, 0.42, 0.3]), cutThrough([-0.03, 1, 0], [-0.85, 0.3, 0.1]),
  ], { bevel: 0, random, tile: 1 }), { colour: 0x8f9c80, worn: 0.1, keepsMap: true });
  const mesh = new THREE.InstancedMesh(crystal.join(), kit.surface("rock", false, {}).material, count);
  kit.own(mesh);
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const twist = new THREE.Euler();
  // Round what they grow, how far out, and how high the ground is there.
  const beds = [[1.5, -6, 4.9, 0], [15.5, -2.5, 4.6, 0], [-10.5, 5.5, 3.2, 0], [-6.4, 6.4, 2.4, 0], [7.4, 8.2, 2.6, 0], [14.4, 7.6, 1.1, 5], [-8.5, -3.5, 2.6, 0], [4, -15.6, 13, 0], [13.9, 4.4, 1.2, 5], [-26, -4, 8, 0], [14.9, 9.6, 0.9, 5], [28, -8, 7, 0]];
  for (let index = 0; index < count; index += 1) {
    const bed = beds[index % beds.length];
    let depth = 0.74;
    if (bed[2] > 10) {
      depth = 0.09;
    }
    // None on a plate: look for another place when one would come up there.
    let x = 0;
    let z = 0;
    for (let look = 0; look < 12; look += 1) {
      const angle = random() * Math.PI * 2;
      const out = bed[2] * (0.86 + random() * 0.42);
      x = bed[0] + Math.cos(angle) * out;
      z = bed[1] + Math.sin(angle) * out * depth;
      const isClear = PLATES.every((plate) => {
        return Math.hypot(plate[0] - x, plate[2] - z) > 3.5;
      });
      if (isClear) {
        break;
      }
    }
    const size = 0.12 + random() ** 2 * 0.42;
    matrix.compose(new THREE.Vector3(x, bed[3] - 0.08, z), spin.setFromEuler(twist.set((random() - 0.5) * 0.9, random() * 6, (random() - 0.5) * 0.9)), new THREE.Vector3(size, size * (0.8 + random() * 0.9), size));
    mesh.setMatrixAt(index, matrix);
  }
  mesh.frustumCulled = false;
  scene.add(mesh);
}

/* ------------------------------------------------------------------ */
/* Light in the air                                                     */
/* ------------------------------------------------------------------ */

// Soft round glows for the lamps and the tower's light, and the haze that lies in the hall.
function addGlows(kit, scene, clock) {
  const { THREE } = kit;
  const [first, second] = LEDGE_LAMPS;
  const lamps = [
    [...first, 2.4, 0xd9b56a, 0.75], [...second, 2.4, 0xd9b56a, 0.75], [first[0], first[1], first[2] + 0.05, 0.62, 0xfff3c0, 1], [second[0], second[1], second[2] + 0.05, 0.62, 0xfff3c0, 1],
    [8.4, 36, -41, 40, 0x6f7a48, 0.5], [8.4, 36, -40.9, 11, 0xffc98a, 0.8], [8.4, 36, -40.8, 4, 0xffffff, 1],
    [-24, 11, -25.4, 13, 0x7f8a50, 0.34], [25, 11, -26.4, 13, 0x7f8a50, 0.34], [-24, 10, -25.2, 7, 0xd8c98a, 0.3], [25, 10, -26.2, 7, 0xd8c98a, 0.3],
    [30, 17, -14, 1.5, 0xe6cf80, 0.8], [24, 21, -20, 1.3, 0xe6cf80, 0.7],
  ];
  for (const [x, y, z, size, colour, opacity] of lamps) {
    const glow = new THREE.Sprite(kit.own(new THREE.SpriteMaterial({ map: kit.textures.dot, color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    glow.position.set(x, y, z);
    glow.scale.set(size, size, 1);
    scene.add(glow);
  }
  const batch = kit.makeBatch(1);
  for (const sheet of [[4, 24, -38, 74, 42], [-16, 14, -30, 40, 22], [22, 13, -28, 40, 20], [0, 4, -11, 60, 9]]) {
    batch.add(new THREE.PlaneGeometry(sheet[3], sheet[4]), { at: [sheet[0], sheet[1], sheet[2]], keepsMap: true });
  }
  const haze = new THREE.Mesh(batch.join(), kit.glowMaterial({ moment: clock, grain: { value: kit.textures.rock } }, "uniform float moment; uniform sampler2D grain;", `
    float cloud = texture2D(grain, vec2(spot.x * 0.011 + moment * 0.003 + spot.z * 0.1, spot.y * 0.016 + spot.z * 0.07)).r;
    float soft = smoothstep(0.0, 0.35, place.y) * smoothstep(1.0, 0.55, place.y) * smoothstep(0.0, 0.25, place.x) * smoothstep(1.0, 0.75, place.x);
    result = vec4(vec3(0.008, 0.052, 0.05), smoothstep(0.3, 0.85, cloud) * soft * 0.55);`, { blending: THREE.NormalBlending }));
  haze.renderOrder = 1;
  scene.add(haze);
}

// The dark sphere over the ledge: black, with pale strands that whirl in it, thicker towards a cold
// burning rim. `charge` turns it up.
function addSphere(kit, scene, clock) {
  const { THREE } = kit;
  const charge = { value: 0 };
  const uniforms = { moment: clock, charge, centre: { value: new THREE.Vector3(...SPHERE) } };
  const names = `uniform float moment; uniform float charge; uniform vec3 centre;
    float hashAt(vec3 cell) { cell = fract(cell * 0.3183099 + 0.1); cell *= 17.0; return fract(cell.x * cell.y * cell.z * (cell.x + cell.y + cell.z)); }
    float bumps(vec3 at) {
      vec3 cell = floor(at); vec3 part = fract(at); part = part * part * (3.0 - 2.0 * part);
      return mix(mix(mix(hashAt(cell), hashAt(cell + vec3(1, 0, 0)), part.x), mix(hashAt(cell + vec3(0, 1, 0)), hashAt(cell + vec3(1, 1, 0)), part.x), part.y),
        mix(mix(hashAt(cell + vec3(0, 0, 1)), hashAt(cell + vec3(1, 0, 1)), part.x), mix(hashAt(cell + vec3(0, 1, 1)), hashAt(cell + vec3(1, 1, 1)), part.x), part.y), part.z);
    }`;
  const ball = new THREE.Mesh(kit.own(new THREE.SphereGeometry(6, 48, 32)), kit.glowMaterial(uniforms, names, `
    vec3 own = normalize(spot - centre);
    // It turns faster nearer its poles, which draws the strands out into a whirl.
    float turn = moment * 0.05 + own.y * own.y * 2.2;
    own.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * own.xz;
    vec3 bend = vec3(bumps(own * 3.0 + moment * 0.06), bumps(own * 3.0 + 19.0), bumps(own * 3.0 + 41.0 - moment * 0.05)) - 0.5;
    float broad = bumps(own * 4.5 + bend * 5.0);
    float fine = bumps(own * vec3(13.0, 21.0, 13.0) + bend * 13.0);
    float finest = bumps(own * vec3(34.0, 46.0, 34.0) + bend * 22.0);
    float strand = pow(1.0 - abs(fine - 0.5) * 2.0, 9.0) * smoothstep(0.35, 0.75, broad) + pow(1.0 - abs(finest - 0.5) * 2.0, 7.0) * smoothstep(0.4, 0.8, broad) * 0.7;
    float rim = max(0.0, 1.0 - max(0.0, dot(normalize(facing), normalize(towards))));
    vec3 colour = vec3(0.001, 0.006, 0.008) + vec3(0.06, 0.2, 0.22) * strand * (0.08 + rim * 1.5) + vec3(0.02, 0.085, 0.095) * pow(rim, 1.6) * (0.5 + broad) + vec3(0.42, 0.86, 0.92) * pow(rim, 7.0) * 1.5;
    colour += vec3(1.0, 0.98, 0.9) * charge * (0.12 + pow(rim, 1.6) * 1.6 + strand * 0.9);
    result = vec4(pow(colour, vec3(0.62)), 1.0);`, { transparent: false, depthWrite: true, blending: THREE.NormalBlending, side: THREE.FrontSide }));
  ball.position.set(...SPHERE);
  scene.add(ball);
  const halo = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(20, 20)), kit.glowMaterial({ charge, moment: clock }, "uniform float charge; uniform float moment;", `
    vec2 middle = (place - 0.5) * 20.0; float away = length(middle); float angle = atan(middle.y, middle.x);
    float wisp = 0.8 + 0.2 * sin(angle * 7.0 + moment * 0.4) * sin(angle * 17.0 - moment * 0.7);
    float ring = smoothstep(5.75, 6.0, away) * (exp(-(away - 6.0) * 5.0) * 1.1 + exp(-(away - 6.0) * 1.5) * 0.34 * wisp);
    ring *= smoothstep(10.0, 8.0, away);
    result = vec4(mix(vec3(0.34, 0.68, 0.72), vec3(1.0, 0.96, 0.84), min(1.0, charge)) * ring * (0.85 + charge * 1.6), 1.0);`, {}));
  halo.position.set(SPHERE[0], SPHERE[1], SPHERE[2]);
  halo.renderOrder = 2;
  scene.add(halo);
  // Lifts the whole sphere, which it does to clear the way out.
  function lift(amount) {
    ball.position.y = SPHERE[1] + amount;
    halo.position.y = ball.position.y;
    uniforms.centre.value.y = ball.position.y;
  }
  return { charge, halo, lift };
}

// Builds the whole hall into the scene, awaiting rest() between its parts. `clock` is the uniform that holds the seconds. Returns
// { sphere, blastLight } for the effects to turn up and down. Only Explore leaves the wall behind the entrance open: it builds one with
// a way in (js/explore/rooms/warpriest.js).
export async function buildHall(kit, scene, clock, rest, isOpenBehind = false) {
  const { THREE } = kit;
  const parts = {
    rock: kit.makeBatch(5), slate: kit.makeBatch(5), flagstone: kit.makeBatch(7), plaster: kit.makeBatch(7), trim: kit.makeBatch(3.4), bone: kit.makeBatch(4), dark: kit.makeBatch(1), lights: kit.makeBatch(1),
  };
  const random = makeRandom(1919);
  const steps = [
    () => { addGround(kit, scene, parts); },
    () => { addBalcony(kit, parts, random); },
    () => { addTerrace(kit, parts, random); },
    () => { addLedge(kit, parts, random); },
    () => { addColumns(kit, parts); },
    () => { addTower(kit, parts); },
    () => { addOverhead(kit, parts); },
    () => { addWalls(kit, parts, isOpenBehind); },
    () => {
      for (const plate of PLATES) {
        addPlate(kit, parts, plate);
      }
    },
    () => {
      addSkirt(kit, parts.slate, random, [1.5, 0, -6], 0, 1);
      addSkirt(kit, parts.slate, random, [15.5, 0, -2.5], Math.PI, 1.05);
    },
    () => { addPebbles(kit, scene); },
  ];
  for (const step of steps) {
    step();
    await rest();
  }

  for (const name of ["rock", "slate", "flagstone", "plaster", "trim", "bone"]) {
    const { material, skinUniforms } = kit.surface(name, true, {});
    if (name === "slate") {
      // Wet slate is never quite black: a breath of green lies on its dark side.
      skinUniforms.fillColour.value.set(SLATE_GLIMMER);
    }
    const mesh = new THREE.Mesh(parts[name].join(), material);
    scene.add(mesh);
    kit.lamps.addStill(mesh);
    await rest();
  }
  scene.add(new THREE.Mesh(parts.dark.join(), kit.own(new THREE.MeshBasicMaterial({ vertexColors: true }))));
  scene.add(new THREE.Mesh(parts.lights.join(), kit.own(new THREE.MeshBasicMaterial({ vertexColors: true }))));
  addGlows(kit, scene, clock);
  const sphere = addSphere(kit, scene, clock);

  // What little light there is outside the three lamps: teal come back off the walls, and a breath of it from
  // the front so that the marks and the fronts of things can still be read.
  scene.add(new THREE.HemisphereLight(0x7d9b92, 0x1f322d, 1.6));
  const front = new THREE.DirectionalLight(0x9cc9b2, 0.62);
  front.position.set(-7, 20, 26);
  scene.add(front);
  // The warm haze round the tower's top, which picks out the folds of rock below it.
  const towerLight = new THREE.PointLight(0xd8c07c, 620, 46, 1.6);
  towerLight.position.set(6, 33, -31);
  scene.add(towerLight);
  // The orange edge on the second great pillar.
  const edgeLight = new THREE.PointLight(0xff7a2c, 130, 7, 1.4);
  edgeLight.position.set(10.4, 14.6, 12.8);
  scene.add(edgeLight);
  const blastLight = new THREE.PointLight(0xfff4dc, 0, 120, 0.9);
  blastLight.position.set(SPHERE[0], SPHERE[1] - 3, SPHERE[2] + 8);
  scene.add(blastLight);
  return { sphere, blastLight };
}
