// Explore, Restricted: the snow at the round door of the light half, after pictures
// of the raid: a heap of broken ice against the wall in the hall, sharp slabs with
// soft snow between them, trodden down in front of the door, and a patch of it that
// has come into the red passage, in the corner north of the door.
import { DOOR_BLOCK } from "../../play/crypt-security-scene-plan.js";
import { DOORS, PASSAGE } from "./crypt-security-stairs-plan.js";

const DOOR_Z = DOORS.east.at[2];
// How far apart the slabs of ice lie, before each is moved a little.
const SLAB_GAP = 0.56;
// How far the slabs and the sheet of soft snow reach under the floor.
const UNDER = 0.05;

/* ---- Chance and hills ---- */

// One fixed number from 0 to 1 for a whole-numbered place.
function chanceAt(x, y) {
  const mixed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

// Slow at both ends, for a share that may lie outside 0 to 1.
function smoothShare(share) {
  const within = Math.min(1, Math.max(0, share));
  return within * within * (3 - 2 * within);
}

// Smooth hills from 0 to 1.
function hillAt(x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const easeX = smoothShare(x - cellX);
  const easeY = smoothShare(y - cellY);
  const first = chanceAt(cellX, cellY) * (1 - easeX) + chanceAt(cellX + 1, cellY) * easeX;
  const second = chanceAt(cellX, cellY + 1) * (1 - easeX) + chanceAt(cellX + 1, cellY + 1) * easeX;
  return first * (1 - easeY) + second * easeY;
}

/* ---- The two heaps ---- */

// How trodden down the heap is at a z: 1 before the door, 0 beside it.
function troddenAt(z) {
  return 1 - smoothShare((Math.abs(z - DOOR_Z) - 0.75) / 0.9);
}

// How high the heap in the hall lies over the floor, without its slabs. It ends where
// this is 0 or less, along an uneven line.
export function heapAt(x, z) {
  const reach = 2.75 + 1.1 * (hillAt(z * 0.8 + 3, 1.5) - 0.5) + 0.5 * (hillAt(z * 2.3, 9.5) - 0.5);
  const left = 1 - (x - DOOR_BLOCK.right) / reach;
  const end = smoothShare((z - 15.95 - 0.5 * hillAt(x * 1.4, 4.5)) / 1.2);
  const full = 0.46 - 0.29 * troddenAt(z);
  return Math.min(full * Math.pow(Math.max(0, left), 0.8) + Math.min(0, left) * 0.3, 0.6 * end - 0.03 * (1 - end));
}

// The same in the passage: highest in the corner between the end wall and the north
// wall, and thin where it runs out along the foot of the door's frame.
export function patchAt(x, z) {
  const along = smoothShare((20.75 - z) / 2.7);
  const reach = 0.3 + 1.15 * along + 0.4 * (hillAt(z * 1.9, 2.5) - 0.5) + 0.22 * (hillAt(z * 5.1, 7.5) - 0.5);
  const left = 1 - (PASSAGE.inner - x) / reach;
  const high = 0.03 + 0.25 * smoothShare((19.3 - z) / 1.6);
  const spent = 0.1 * smoothShare((z - 20.2) / 0.5);
  return high * Math.pow(Math.max(0, left), 0.7) + Math.min(0, left) * 0.2 - spent;
}

const HALL = {
  floor: 0,
  heightAt: heapAt,
  // Where it may lie: x and z, from and to.
  across: [DOOR_BLOCK.right + 0.02, DOOR_BLOCK.right + 3.5],
  // In the south it runs up against the hall's outer wall.
  along: [15.95, 22.7],
  // How much of the ice is snowed over: most of it before the door.
  softAt(x, z) { return -0.055 + 0.125 * troddenAt(z); },
  roughness: 1,
  snow: [0.74, 0.83, 0.94],
  ice: [0.5, 0.67, 0.86],
};
const PATCH = {
  // Its rim breaks up on top of the mat at the door, which is a little higher than the floor.
  floor: PASSAGE.floor + 0.034,
  heightAt: patchAt,
  across: [PASSAGE.inner - 1.75, PASSAGE.inner - 0.02],
  along: [17.16, 20.9],
  softAt() { return -0.012; },
  roughness: 0.85,
  snow: [0.8, 0.6, 0.55],
  ice: [0.74, 0.53, 0.48],
};

/* ---- The slabs of ice ---- */

// One flat face of three or four corners in order, with its own light. It is turned so
// that it faces the way given.
function addFacet(model, [first, second, third, fourth], outward) {
  const one = [0, 1, 2].map((part) => { return third[part] - first[part]; });
  const other = [0, 1, 2].map((part) => { return fourth[part] - second[part]; });
  const normal = [one[1] * other[2] - one[2] * other[1], one[2] * other[0] - one[0] * other[2], one[0] * other[1] - one[1] * other[0]];
  const long = Math.hypot(...normal);
  if (long < 0.000001) {
    return;
  }
  let way = 1 / long;
  const isAway = normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2] < 0;
  if (isAway) {
    way = -way;
  }
  const facing = normal.map((part) => { return part * way; });
  const corners = [[first, second], [fourth, third]];
  model.net(1, 1, (row, column) => { return { point: corners[row][column], normal: facing, uv: null }; }, !isAway);
}

// The part of a flat ring of [x, z] corners on the near side of a line, which goes
// through a place at right angles to a way.
function cutRing(ring, place, way) {
  const kept = [];
  ring.forEach((corner, index) => {
    const next = ring[(index + 1) % ring.length];
    const here = (corner[0] - place[0]) * way[0] + (corner[1] - place[1]) * way[1];
    const there = (next[0] - place[0]) * way[0] + (next[1] - place[1]) * way[1];
    if (here <= 0) {
      kept.push(corner);
    }
    if ((here < 0 && there > 0) || (here > 0 && there < 0)) {
      const share = here / (here - there);
      kept.push([corner[0] + (next[0] - corner[0]) * share, corner[1] + (next[1] - corner[1]) * share]);
    }
  });
  return kept;
}

// The middle of the slab in a cell of the plan, or null for the cells without one: the
// slabs beside those are larger.
function seedAt(cellX, cellZ) {
  if (chanceAt(cellX + 5, cellZ + 40) < 0.24) {
    return null;
  }
  return [(cellX + 0.1 + 0.8 * chanceAt(cellX, cellZ)) * SLAB_GAP, (cellZ + 0.1 + 0.8 * chanceAt(cellX + 19, cellZ)) * SLAB_GAP];
}

// The outline of a slab: every place that is nearer to its middle than to the next one,
// less a narrow crack all round.
function outlineOf(cellX, cellZ, seed, { across, along }) {
  const wide = SLAB_GAP * 2;
  let ring = [[seed[0] - wide, seed[1] - wide], [seed[0] + wide, seed[1] - wide], [seed[0] + wide, seed[1] + wide], [seed[0] - wide, seed[1] + wide]];
  for (let stepX = -3; stepX <= 3; stepX += 1) {
    for (let stepZ = -3; stepZ <= 3; stepZ += 1) {
      const other = seedAt(cellX + stepX, cellZ + stepZ);
      if (other !== null && (stepX !== 0 || stepZ !== 0)) {
        const away = Math.hypot(other[0] - seed[0], other[1] - seed[1]);
        const way = [(other[0] - seed[0]) / away, (other[1] - seed[1]) / away];
        ring = cutRing(ring, [seed[0] + way[0] * (away / 2 - 0.008), seed[1] + way[1] * (away / 2 - 0.008)], way);
      }
    }
  }
  ring = cutRing(ring, [across[0], 0], [-1, 0]);
  ring = cutRing(ring, [across[1], 0], [1, 0]);
  ring = cutRing(ring, [0, along[0]], [0, -1]);
  return cutRing(ring, [0, along[1]], [0, 1]);
}

// One slab: a broken block whose top leans its own way, with a chipped edge all round.
function addSlab(model, heap, ring, cellX, cellZ) {
  const { floor, heightAt, roughness, snow, ice } = heap;
  let x = 0;
  let z = 0;
  for (const corner of ring) {
    x += corner[0] / ring.length;
    z += corner[1] / ring.length;
  }
  const high = heightAt(x, z);
  if (high < 0.05) {
    return;
  }
  // Slabs before the door are pressed flat, and small ones at the edge hardly stand out.
  let wild = roughness * Math.min(1, high / 0.16);
  if (heap === HALL) {
    wild *= 1 - 0.75 * troddenAt(z);
  }
  const slopeX = (heightAt(x + 0.2, z) - heightAt(x - 0.2, z)) * 2 + (chanceAt(cellX + 7, cellZ + 61) - 0.5) * 0.95 * wild;
  const slopeZ = (heightAt(x, z + 0.2) - heightAt(x, z - 0.2)) * 2 + (chanceAt(cellX + 9, cellZ + 83) - 0.5) * 0.95 * wild;
  const lift = high + (chanceAt(cellX + 43, cellZ) - 0.42) * 0.2 * wild;
  // A place on the slab, drawn in towards its middle and let down from its top.
  function placeAt(corner, share, down) {
    const placeX = x + (corner[0] - x) * share;
    const placeZ = z + (corner[1] - z) * share;
    return [placeX, floor + Math.max(-UNDER, lift + (placeX - x) * slopeX + (placeZ - z) * slopeZ - down), placeZ];
  }
  const own = chanceAt(cellX + 27, cellZ + 11);
  // From blue ice to white: `share` is how white.
  function colourOf(share) {
    return ice.map((part, index) => { return part + (snow[index] - part) * share; });
  }
  const top = [x, floor + lift + 0.02 + 0.03 * own * wild, z];
  ring.forEach((corner, index) => {
    const next = ring[(index + 1) % ring.length];
    const outward = [(corner[0] + next[0]) / 2 - x, 0, (corner[1] + next[1]) / 2 - z];
    // The chips along the edge are not all alike.
    const chips = [index, (index + 1) % ring.length].map((number) => { return 0.02 + 0.045 * chanceAt(cellX * 13 + number, cellZ + 7); });
    const upper = [placeAt(corner, 0.8, 0), placeAt(next, 0.8, 0)];
    const edge = [placeAt(corner, 0.95, chips[0]), placeAt(next, 0.95, chips[1])];
    const foot = [placeAt(corner, 1, 9), placeAt(next, 1, 9)];
    model.use({ map: "ice", colour: colourOf(0.25 + 0.6 * own) });
    addFacet(model, [top, upper[0], upper[1], top], [0, 1, 0]);
    model.use({ map: "ice", colour: colourOf(0.95) });
    addFacet(model, [upper[0], edge[0], edge[1], upper[1]], [outward[0], 1, outward[2]]);
    model.use({ map: "ice", colour: colourOf(-0.25) });
    addFacet(model, [edge[0], foot[0], foot[1], edge[1]], outward);
  });
}

// All the slabs of a heap.
function addSlabs(model, heap) {
  const { across, along } = heap;
  for (let cellX = Math.floor(across[0] / SLAB_GAP); cellX * SLAB_GAP < across[1]; cellX += 1) {
    for (let cellZ = Math.floor(along[0] / SLAB_GAP); cellZ * SLAB_GAP < along[1]; cellZ += 1) {
      const seed = seedAt(cellX, cellZ);
      if (seed !== null) {
        const ring = outlineOf(cellX, cellZ, seed, heap);
        if (ring.length > 2) {
          addSlab(model, heap, ring, cellX, cellZ);
        }
      }
    }
  }
}

/* ---- The soft snow ---- */

// How high soft snow lies over the floor at a place. It never leaves a hole in a heap.
function softAt(heap, x, z) {
  const high = heap.heightAt(x, z);
  const within = Math.min(1, Math.max(0, high / 0.2));
  const hills = (hillAt(x * 1.3 + 4, z * 1.3) - 0.5) * 0.16 + (hillAt(x * 3.4, z * 3.4 + 8) - 0.5) * 0.06;
  return Math.max(-UNDER, high + (heap.softAt(x, z) + hills * heap.roughness) * within);
}

// The sheet of soft snow, which lies between the slabs and over some of them. How thick
// it is goes into its alpha: the shader below lets the thin rim break up into crumbs.
function addSoftSnow(model, heap) {
  const { across, along, floor, snow } = heap;
  const step = 0.04;
  const rows = Math.ceil((across[1] - across[0]) / 0.115);
  const columns = Math.ceil((along[1] - along[0]) / 0.115);
  model.use({ map: "snow", colour: snow });
  model.net(rows, columns, (row, column) => {
    const x = across[1] + ((across[0] - across[1]) * row) / rows;
    const z = along[0] + ((along[1] - along[0]) * column) / columns;
    const height = softAt(heap, x, z);
    const slopeX = (softAt(heap, x + step, z) - softAt(heap, x - step, z)) / (step * 2);
    const slopeZ = (softAt(heap, x, z + step) - softAt(heap, x, z - step)) / (step * 2);
    const length = Math.hypot(slopeX, 1, slopeZ);
    return { point: [x, floor + height, z], normal: [-slopeX / length, 1 / length, -slopeZ / length], uv: null, fade: Math.min(1, Math.max(0, height / 0.07)) };
  }, true);
}

// The heap before the door, on the hall's side.
export function addHallSnow(model) {
  addSlabs(model, HALL);
  addSoftSnow(model, HALL);
}

// The patch on the passage's side.
export function addPassageSnow(model) {
  addSlabs(model, PATCH);
  addSoftSnow(model, PATCH);
}

/* ---- How it is drawn ---- */

// The words of SURFACE_FRAGMENT (js/play/crypt-security-scene-light.js) that these
// pieces of shader go in the place of, or behind.
const PAINTED_FROM = "float alpha = painted.a * vPaint.a;";
const NORMAL_FROM = "if (!gl_FrontFacing) { normal = -normal; }";
const COLOUR_FROM = "vec3 colour = base * light + painted.rgb * vGlow + sheen;";

// The thin rim of the snow, broken up by grains of two sizes.
const RIM_WORDS = `float grain = noise(vPlace.xz * 21.0) * 0.6 + noise(vPlace.xz * 57.0 + 3.0) * 0.4;
    float alpha = smoothstep(0.12, 0.34, vPaint.a + (grain - 0.5) * 0.42);
    if (alpha < 0.02) { discard; }`;
// Small bumps, from how the grain grows to the east and to the south. Farther than some
// metres away they would only shimmer.
const BUMP_WORDS = `
    vec2 spot = vPlace.xz + vPlace.y * vec2(0.37, 0.61);
    float close = 1.0 - smoothstep(3.0, 9.0, length(cameraPosition - vPlace));
    vec2 lump = vec2(noise(spot * SIZE + vec2(0.35, 0.0)), noise(spot * SIZE + vec2(0.0, 0.35))) - noise(spot * SIZE);
    vec2 crumb = vec2(noise(spot * 41.0 + vec2(0.35, 0.0)), noise(spot * 41.0 + vec2(0.0, 0.35))) - noise(spot * 41.0);
    vec2 bump = lump * DEEP + crumb * 0.3 * close;
    normal = normalize(normal - vec3(bump.x, 0.0, bump.y) * 0.8);`;
// Ice is streaked with white and lets light through, snow glitters a little.
const GLOW_WORDS = `
    float streak = smoothstep(0.45, 0.8, noise(vec2(spot.x * 5.0 + spot.y * 3.0, spot.y * 17.0 - spot.x * 9.0)) * 0.6 + noise(spot * 7.0) * 0.4);
    base *= mix(1.0, 0.80 + 0.42 * streak, ICY);
    // Light goes right through it, so no side of it is ever quite dark: a cold light in
    // the hall and a red one in the passage.
    light = light * 0.9 + mix(vec3(0.15, 0.052, 0.042), vec3(0.10, 0.17, 0.24), step(3.3, vPlace.x));
    light *= clamp(1.0 + dot(bump, vec2(-0.9, 0.55)) * 1.3, 0.5, 1.5);
    float spark = step(0.985, hash(floor(vPlace.xz * 90.0) + floor(vPlace.y * 90.0))) * close * (0.5 + 0.5 * sin(dot(cameraPosition, vec3(5.0, 3.0, 4.0)) + 40.0 * hash(floor(vPlace.xz * 90.0))));
    vec3 colour = base * light * (1.12 + 0.6 * spark) + painted.rgb * vGlow + sheen;`;

// Puts new words in the place of old ones that must be there.
function reworded(shader, before, after) {
  if (!shader.includes(before)) {
    throw new Error(`the lab's surfaces have other words now, see rooms/crypt-security-stairs-snow.js: ${before}`);
  }
  return shader.replace(before, () => { return after; });
}

// Gives the snow in these groups its grain, its glitter and its broken rim.
export function dressSnow(groups) {
  const done = new Set();
  for (const { userData, material } of groups.flatMap((group) => { return group.children; })) {
    const isSnow = userData.map === "snow";
    if ((!isSnow && userData.map !== "ice") || done.has(material)) {
      continue;
    }
    done.add(material);
    let [size, deep, icy] = ["11.0", "0.35", "1.0"];
    let shader = material.fragmentShader;
    if (isSnow) {
      [size, deep, icy] = ["3.4", "0.22", "0.0"];
      shader = reworded(shader, PAINTED_FROM, RIM_WORDS);
      material.transparent = true;
    }
    shader = reworded(shader, NORMAL_FROM, NORMAL_FROM + BUMP_WORDS.replaceAll("SIZE", size).replaceAll("DEEP", deep));
    material.fragmentShader = reworded(shader, COLOUR_FROM, GLOW_WORDS.replaceAll("ICY", icy));
    material.needsUpdate = true;
  }
}
