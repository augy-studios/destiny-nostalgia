// Explore: the worn road of the Mothyards (see mothyards-around.js): one strip of
// asphalt that has split into many small plates, with crumbled lips where the soil
// has gone, its tall bent lamps, its concrete blocks and rails, and the sign
// gantry that spans it on the way up the station hill.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";
import { ROAD, ROAD_HALF } from "./mothyards-around-plan.js";

const SEED = 4410;
const ASPHALT = { kind: KIND.road, a: 0.5, tint: [1, 1, 1] };
const LIP = { kind: KIND.concrete, a: 0.95, tint: [0.42, 0.36, 0.32] };
const BLOCK = { kind: KIND.concrete, a: 0.75, b: 0.5, tint: [0.92, 0.86, 0.8] };
const DARK = { kind: KIND.metal, a: 0.75, tint: [0.3, 0.27, 0.26] };
const POLE = { kind: KIND.metal, a: 0.7, tint: [0.44, 0.38, 0.35] };
const RUST = { kind: KIND.metal, a: 0.72, tint: [0.72, 0.5, 0.45] };
const PLATE = { kind: KIND.metal, a: 0.62, tint: [0.92, 0.56, 0.5] };
const TRUSS = { kind: KIND.lattice, a: 0.055, b: 0.75, c: 0.3, tint: [0.8, 0.66, 0.6] };

// How fine the road is: metres along and pieces across.
function detailFor(quality) {
  if (quality === "low") {
    return { stride: 6, across: 2, lips: 26, lamp: 4 };
  }
  if (quality === "medium") {
    return { stride: 2.6, across: 5, lips: 90, lamp: 5 };
  }
  return { stride: 1.5, across: 8, lips: 170, lamp: 7 };
}

// The road's middle `along` metres from its southern end.
function placeAt(along) {
  const places = ROAD.places;
  let index = 0;
  while (index < places.length - 2 && places[index + 1].along < along) {
    index += 1;
  }
  const from = places[index];
  const to = places[index + 1];
  const share = Math.min(1, Math.max(0, (along - from.along) / Math.max(0.01, to.along - from.along)));
  const wayX = from.wayX + (to.wayX - from.wayX) * share;
  const wayZ = from.wayZ + (to.wayZ - from.wayZ) * share;
  const long = Math.hypot(wayX, wayZ);
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, height: from.height + (to.height - from.height) * share, wayX: wayX / long, wayZ: wayZ / long };
}

// A place beside the road's middle: `side` metres to its right.
function besideRoad(along, side) {
  const place = placeAt(along);
  return { x: place.x - place.wayZ * side, z: place.z + place.wayX * side, height: place.height, turn: Math.atan2(place.wayX, place.wayZ), wayX: place.wayX, wayZ: place.wayZ };
}

// How far the asphalt still reaches on one side (-1 or 1), as a share of its half.
function reachAt(along, side) {
  const rough = fractalNoise(along * 0.13 + side * 30, 7, SEED, 3);
  const bite = smoothStep(0.6, 0.72, fractalNoise(along * 0.05 + side * 11, 3, SEED + 1, 2));
  return 0.86 + (rough - 0.5) * 0.5 - bite * 0.42;
}

// The strip itself, in stretches that have sunk by different amounts, each with a
// broken end.
function addStrip(yard, random, detail) {
  let start = 0;
  let number = 0;
  while (start < ROAD.long - 4) {
    const end = Math.min(ROAD.long, start + 15 + random() * 22);
    let sink = (random() - 0.5) * 0.26;
    if (number === 0) {
      sink = 0;
    }
    const count = Math.max(1, Math.round((end - start) / detail.stride));
    const rings = [];
    for (let step = 0; step <= count; step += 1) {
      const ring = [];
      for (let across = 0; across <= detail.across; across += 1) {
        const share = across / detail.across * 2 - 1;
        let along = start + 0.25 + (end - start - 0.5) * step / count;
        if (step === 0 || step === count) {
          along += (fractalNoise(share * 2.2 + number * 5, step, SEED + 3, 2) - 0.5) * 2.4;
        }
        const reach = ROAD_HALF * reachAt(along, Math.sign(share)) * share;
        const place = besideRoad(along, reach);
        const wave = (fractalNoise(place.x * 0.22, place.z * 0.22, SEED + 4, 2) - 0.5) * 0.24;
        ring.push([place.x, place.height + 0.05 + sink + wave - 0.12 * Math.abs(share) * Math.abs(share), place.z]);
      }
      rings.push(ring);
    }
    yard.loft(rings, ASPHALT, { isOpen: true, placeAt(place) {
      return [place[0], place[2]];
    } });
    // Its broken edges: the thickness of the asphalt, all the way round.
    const rim = rings[0].slice().concat(rings.map(function last(ring) {
      return ring[ring.length - 1];
    }), rings[rings.length - 1].slice().reverse(), rings.map(function first(ring) {
      return ring[0];
    }).reverse());
    yard.loft([rim, rim.map(function lower(place) {
      return [place[0], place[1] - 0.62, place[2]];
    })], LIP);
    start = end;
    number += 1;
  }
}

// Loose plates at the edges: some have tipped over the washed-out soil.
function addPlates(yard, random, detail, ground) {
  for (let index = 0; index < detail.lips; index += 1) {
    const along = random() * ROAD.long;
    let side = 1;
    if (random() < 0.5) {
      side = -1;
    }
    const out = ROAD_HALF * reachAt(along, side) + 0.35 + random() * 1.5;
    const place = besideRoad(along, side * out);
    const size = 0.5 + random() * 1.2;
    const height = Math.max(ground.heightAt(place.x, place.z), place.height - 0.3) + 0.02;
    yard.within([place.x, height, place.z], [random() * 6.28, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3], function plate() {
      const corners = [];
      const count = 5 + Math.floor(random() * 3);
      for (let corner = 0; corner < count; corner += 1) {
        const angle = corner / count * Math.PI * 2;
        const reach = size * (0.7 + random() * 0.5);
        corners.push([Math.cos(angle) * reach, Math.sin(angle) * reach]);
      }
      yard.prism(corners, -0.3, 0.1, LIP, ASPHALT);
    });
  }
}

// A tall thin lamp with an arm that bends over the road. Returns nothing.
export function addLampPost(yard, sides, place, turn, lean) {
  yard.within(place, [turn, lean, lean * 0.6], function build() {
    yard.box([0.6, 0.5, 0.6], [0, -0.3, 0], LIP);
    yard.pipe([0, 0.1, 0], [0, 8.2, 0], 0.13, 0.08, sides, POLE);
    yard.beam([0, 8.15, 0], [0, 8.75, -0.7], 0.1, POLE);
    yard.beam([0, 8.75, -0.7], [0, 8.85, -2.1], 0.09, POLE);
    yard.box([0.34, 0.14, 1], [0, 8.76, -2.5], DARK);
  });
}

// A low concrete block, wide at its foot.
export function addBlock(yard, place, turn, tilt, long = 2.1, high = 0.95) {
  yard.within(place, [turn, tilt, tilt * 0.7], function build() {
    const outline = [[-0.38, -0.2], [0.38, -0.2], [0.36, 0.22], [0.2, 0.42], [0.17, high], [-0.17, high], [-0.2, 0.42], [-0.36, 0.22]];
    const near = outline.map(function put(corner) {
      return [corner[0], corner[1], -long / 2];
    });
    const far = outline.map(function put(corner) {
      return [corner[0], corner[1], long / 2];
    });
    yard.loft([near, far], BLOCK, { startCap: true, endCap: true });
  });
}

// A crash rail on posts from one place along the road to another.
function addRail(yard, ground, from, to, side) {
  const count = Math.max(1, Math.round((to - from) / 4));
  let last = null;
  for (let step = 0; step <= count; step += 1) {
    const place = besideRoad(from + (to - from) * step / count, side);
    const foot = ground.heightAt(place.x, place.z);
    const top = Math.max(foot, place.height - 1.2) + 0.72 + (fractalNoise(step * 1.3 + from, 5, SEED + 6, 1) - 0.5) * 0.24;
    yard.beam([place.x, foot - 0.5, place.z], [place.x, top + 0.1, place.z], 0.12, DARK);
    if (last !== null) {
      yard.beam(last, [place.x, top, place.z], 0.07, POLE, 0.32);
    }
    last = [place.x, top, place.z];
  }
}

// The sign gantry: two lattice posts, a truss over the road and two long rust
// plates on it with a gap between them. Nothing can be read on them any more.
function addGantry(yard, quality, ground) {
  const place = besideRoad(GANTRY_ALONG, 0);
  yard.within([place.x, place.height, place.z], [place.turn + Math.PI, 0, 0], function gantry() {
    const half = 6.7;
    for (const side of [-1, 1]) {
      const own = besideRoad(GANTRY_ALONG, -side * half);
      const foot = ground.heightAt(own.x, own.z) - place.height;
      yard.box([1.7, 1.5 + 0.8, 1.7], [side * half, foot - 0.8, 0], BLOCK, 0.04);
      for (const corner of [[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]]) {
        yard.beam([side * half + corner[0], foot + 1, corner[1]], [side * half + corner[0], 8.4, corner[1]], 0.15, RUST);
      }
      for (const wall of [0, 1, 2, 3]) {
        yard.within([side * half, 0, 0], [wall * Math.PI / 2, 0, 0], function open() {
          yard.face([[-0.55, foot + 1.4, -0.55], [0.55, foot + 1.4, -0.55], [0.55, 8.4, -0.55], [-0.55, 8.4, -0.55]], TRUSS, [[0, 0], [1.4, 0], [1.4, 8.8], [0, 8.8]]);
        });
      }
    }
    // The truss: four long bars and slanting ones between them.
    for (const deep of [-0.55, 0.55]) {
      for (const level of [6.5, 7.9]) {
        yard.beam([-half - 0.5, level, deep], [half + 0.5, level, deep], 0.16, RUST);
      }
      yard.face([[-half, 6.5, deep], [half, 6.5, deep], [half, 7.9, deep], [-half, 7.9, deep]], TRUSS);
    }
    yard.face([[-half, 6.5, -0.55], [half, 6.5, -0.55], [half, 6.5, 0.55], [-half, 6.5, 0.55]], TRUSS);
    // The plates, bent a little, each of several sheets on a frame.
    const signs = [[-7.3, 0.1, 7.7, 11.1, 0.02], [2.9, 7.5, 7.8, 11.5, -0.015]];
    for (const sign of signs) {
      const wide = sign[1] - sign[0];
      yard.box([wide, sign[3] - sign[2], 0.14], [(sign[0] + sign[1]) / 2, sign[2], -0.8], PLATE, 0, 0.02, sign[4]);
      yard.box([wide + 0.1, 0.16, 0.3], [(sign[0] + sign[1]) / 2, sign[3] - 0.1, -0.8], DARK, 0, 0.02, sign[4]);
      for (let post = 0; post <= 4; post += 1) {
        const across = sign[0] + 0.2 + (wide - 0.4) * post / 4;
        yard.beam([across, sign[2] - 0.3, -0.62], [across, sign[3] - 0.1, -0.62], 0.12, DARK);
      }
    }
    // What is left of the frame in the gap, and small plates hanging lower.
    for (const level of [9.4, 10.9]) {
      yard.beam([0, level, -0.66], [3, level, -0.66], 0.09, RUST);
    }
    for (const across of [0.9, 1.9]) {
      yard.beam([across, 7.9, -0.66], [across, 10.9, -0.66], 0.08, RUST);
    }
    yard.box([2.5, 1, 0.1], [-1.7, 5.75, -0.68], DARK, 0, 0, 0.03);
    yard.box([1.9, 0.85, 0.1], [1.5, 5.8, -0.68], DARK, 0, 0, -0.05);
    if (quality !== "low") {
      yard.box([half * 2, 0.08, 0.7], [0, 8, 0.1], DARK);
      yard.beam([-half, 9, 0.5], [half, 9, 0.5], 0.05, RUST);
    }
  });
}

// Where the gantry spans the road: metres from the road's southern end.
export const GANTRY_ALONG = 497;

// Lays the road and all that stands beside it.
export async function addRoad(yard, random, quality, ground, breathe) {
  const detail = detailFor(quality);
  addStrip(yard, random, detail);
  await breathe();
  addPlates(yard, random, detail, ground);
  // Lamps: on the left in the field, on the outer side up the hill.
  const lamps = [[52, 1], [148, -1], [216, 1], [286, -1], [338, 1], [388, -1], [436, -1], [474, 1], [528, 1], [563, -1]];
  lamps.forEach(function put(lamp, index) {
    const place = besideRoad(lamp[0], lamp[1] * 5.6);
    let turn = place.turn - Math.PI / 2;
    if (lamp[1] < 0) {
      turn += Math.PI;
    }
    addLampPost(yard, detail.lamp, [place.x, ground.heightAt(place.x, place.z), place.z], turn, (fractalNoise(index * 3.1, 2, SEED + 9, 1) - 0.5) * 0.16);
  });
  // Rows of blocks: [from, how many, side]. On the way in, and on the outer edge.
  for (const row of [[34, 6, -1], [66, 3, -1], [372, 5, -1], [412, 6, -1], [450, 5, -1], [506, 7, 1], [540, 5, -1]]) {
    for (let index = 0; index < row[1]; index += 1) {
      const place = besideRoad(row[0] + index * 2.5, row[2] * (4.7 + 0.5 * fractalNoise(index * 1.7, row[0], SEED + 10, 1)));
      addBlock(yard, [place.x, ground.heightAt(place.x, place.z) - 0.02, place.z], place.turn + (random() - 0.5) * 0.26, (random() - 0.5) * 0.14);
    }
  }
  if (quality !== "low") {
    addRail(yard, ground, 388, 410, -4.9);
    addRail(yard, ground, 428, 448, -4.9);
    addRail(yard, ground, 90, 116, 4.9);
  }
  addGantry(yard, quality, ground);
  await breathe();
}
