// The machines of the fight: the floating ring, the hourglass under it, the three pillars with
// their cubes, the plates, and the platforms of a climb.

import { PLATES } from "./iatros-scene-cave.js";

// The ring hangs here, looks this way (a turn round the upright), and is this big.
export const RING = { at: [0, 9, 0], turn: -0.6, radius: 4.5 };
// The turquoise pot, and the crystal under it.
export const POT = { at: [0, -5.2, 0], radius: 2.1 };
export const CRYSTAL = [0, -8.6, 0];
// Where each area's pillar stands: the middle of the lowest gap, and the way up to the next.
export const PILLARS = [
  { at: [-9, 7.2, 32], turn: 0.5 },
  { at: [-9, 4, -54], turn: 0.2 },
  { at: [-42, 0.4, -27], turn: 0.9 },
];
export const GAP_RISE = 5.2;
const BLOCK_HIGH = 3;
const BLOCK_WIDE = 4.6;
// How a climb goes: every platform a step on, a step up and a step to its side.
const CLIMB = { first: 4.2, rise: 3, forward: 4, side: 3.8 };
// Every area has a tall free space for its climbs: its middle, and which way each of the three climbs
// sets off (a turn round the upright, 0 looks to the back). A climb that begins far from the middle
// heads back to it instead, so that nobody ends up in the rock, whatever the sides are.
const CLIMB_SPACES = [
  { middle: [21, 14], turns: [0.92, 2.4, 0.92] },
  { middle: [16, -44], turns: [1.4, -0.7, 0.3] },
  { middle: [-25, -2], turns: [-1.42, 1.9, -1.2] },
];
const NEAR_MIDDLE = 7;
const JUMPS_IN_CLIMB = 3;
const PLATFORM_SIZE = [3, 2.5, 3];

// Where the middle of each platform's top is, for the sides of all climbs so far, and which way that
// climb goes: a list of { spot, on, right }. The first one hangs over the plate.
export function climbPath(area, lanes) {
  const { middle, turns } = CLIMB_SPACES[area];
  const spot = [...PLATES[area].at];
  spot[1] += CLIMB.first - CLIMB.rise;
  let on = null;
  let right = null;
  return lanes.map((lane, index) => {
    if (index % JUMPS_IN_CLIMB === 0) {
      let turn = turns[(index / JUMPS_IN_CLIMB) % turns.length];
      const wayX = middle[0] - spot[0];
      const wayZ = middle[1] - spot[2];
      if (index > 0 && Math.hypot(wayX, wayZ) > NEAR_MIDDLE) {
        turn = Math.atan2(-wayX, -wayZ);
      }
      on = [-Math.sin(turn), 0, -Math.cos(turn)];
      right = [Math.cos(turn), 0, -Math.sin(turn)];
    }
    for (let axis = 0; axis < 3; axis += 1) {
      spot[axis] += on[axis] * CLIMB.forward + right[axis] * (lane - 1) * CLIMB.side;
    }
    spot[1] += CLIMB.rise;
    return { spot: [...spot], on, right };
  });
}

/* The ring. */

// The dark hoop: square in section, with plates, notches and loose ends.
function buildHoop(THREE, builder, random) {
  const { radius } = RING;
  function piece(angle, far, size, lift, shade) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, angle - Math.PI / 2));
    builder.block("panel", { at: [Math.cos(angle) * far, Math.sin(angle) * far, lift], size, turn, tint: [shade, shade, shade * 1.05, 0] });
  }
  const count = 84;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const long = ((radius * Math.PI * 2) / count) * 1.12;
    // The body, with a step here and there.
    piece(angle, radius + 0.04, [long, 0.34 + (index % 7 === 0) * 0.06, 0.46], 0, 0.75 + random() * 0.35);
    if (random() < 0.8) {
      piece(angle, radius + 0.26, [long * (1 + random()), 0.16 + random() * 0.12, 0.3 + random() * 0.3], (random() - 0.5) * 0.1, 0.6 + random() * 0.5);
    }
    if (random() < 0.42) {
      piece(angle, radius - 0.2, [long * (0.5 + random()), 0.12, 0.24], 0, 0.7);
    }
    if (random() < 0.4) {
      const side = Math.sign(random() - 0.5);
      piece(angle, radius + (random() - 0.3) * 0.2, [long * (0.6 + random() * 1.2), 0.12 + random() * 0.18, 0.1], side * 0.26, 0.65 + random() * 0.6);
    }
  }
  for (let index = 0; index < 7; index += 1) {
    const angle = random() * Math.PI * 2;
    piece(angle, radius + 0.42 + random() * 0.14, [0.3 + random() * 0.8, 0.1, 0.16], (random() - 0.5) * 0.3, 0.7);
  }
}

// The strips of light in the hoop: short, uneven, some of them stepped like a Greek key. Returns
// the pieces as [angle, far, long, wide, side].
function stripPieces(random) {
  const pieces = [];
  const { radius } = RING;
  const wide = 0.13;
  let angle = 0.2;
  while (angle < Math.PI * 2 - 0.1) {
    const long = 0.12 + random() * random() * 0.6;
    const middle = angle + long / 2;
    const isStepped = random() < 0.5;
    for (const side of [-1, 1]) {
      if (random() < 0.12) {
        continue;
      }
      pieces.push([middle, radius + 0.06, long, wide, side]);
      if (isStepped) {
        // A step inwards, a short way on, and a step back out.
        const step = middle + long / 2;
        pieces.push([step, radius - 0.06, 0.03, 0.36, side], [step + 0.06, radius - 0.18, 0.11, wide, side], [step + 0.115, radius - 0.06, 0.03, 0.36, side], [step + 0.16, radius + 0.06, 0.08, wide, side]);
      }
    }
    if (random() < 0.7) {
      pieces.push([middle, radius - 0.19, long * 0.8, 0.12, 0]);
    }
    angle += long + 0.12 + 0.2 * Number(isStepped) + random() * 0.42;
  }
  return pieces;
}

// Flat pieces of light, joined. `spots` are [middle, across, up, wide, high] with vectors.
function flatPieces(THREE, spots) {
  const position = [];
  for (const [middle, across, up, wide, high] of spots) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      return [0, 1, 2].map((axis) => { return middle[axis] + (across[axis] * x * wide) / 2 + (up[axis] * y * high) / 2; });
    });
    for (const index of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[index]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 3));
  return geometry;
}

export function ringLightGeometry(THREE, random) {
  const spots = stripPieces(random).map(([angle, far, long, wide, side]) => {
    const middle = [Math.cos(angle) * far, Math.sin(angle) * far, side * 0.246];
    const along = [-Math.sin(angle), Math.cos(angle), 0];
    if (side === 0) {
      // On the inner side, seen through the ring.
      return [middle, along, [0, 0, 1], long * far, wide * 1.6];
    }
    return [middle, along, [Math.cos(angle), Math.sin(angle), 0], long * far, wide];
  });
  return flatPieces(THREE, spots);
}

/* The hourglass. */

function buildHourglass(THREE, builder, random) {
  function band(radius, height, wide, high, options = {}) {
    const { tiltX = 0, tiltZ = 0, tint = [0.8, 0.85, 0.95, 0], surface = "panel" } = options;
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tiltX, random() * 6, tiltZ));
    place.setPosition(0, height, 0);
    builder.lathe(surface, [[radius, -high / 2], [radius + wide, -high / 2], [radius + wide, high / 2], [radius, high / 2], [radius, -high / 2]], { sides: 90, place, tint });
  }
  // Metal that has gone pale and dull.
  const PALE_METAL = [1.9, 1.95, 2, 0];
  // The broad collar right under the ring, of dark stone and metal, open in the middle.
  band(1.9, 1.6, 2.5, 0.5, { surface: "slab", tint: [0.62, 0.66, 0.74, 0] });
  band(1.7, 1.8, 0.62, 0.5, { tint: PALE_METAL });
  band(2.5, 1.86, 0.5, 0.3, { tint: PALE_METAL });
  band(3.2, 1.88, 0.34, 0.2, { tint: PALE_METAL });
  band(3.75, 1.78, 0.75, 0.42, { tint: PALE_METAL });
  band(4.6, 1.62, 0.16, 0.24, { tint: PALE_METAL });
  for (let index = 0; index < 26; index += 1) {
    const angle = random() * Math.PI * 2;
    const far = 2 + random() * 2.3;
    builder.block("panel", { at: [Math.cos(angle) * far, 1.7 + random() * 0.4, Math.sin(angle) * far], size: [0.3 + random() * 0.7, 0.14 + random() * 0.4, 0.3 + random() * 0.9], turn: -angle, tint: [1.5, 1.5, 1.6, 0] });
  }
  // The flat ring: thin bands side by side with gaps, and short spikes at odd angles.
  band(5.5, -0.5, 0.22, 0.34, { tint: PALE_METAL });
  band(5.86, -0.42, 0.34, 0.16, { tint: PALE_METAL });
  band(6.3, -0.5, 0.12, 0.34, { tint: PALE_METAL });
  band(6.5, -0.46, 0.26, 0.22, { tint: PALE_METAL });
  band(6.9, -0.56, 0.08, 0.12, { tint: PALE_METAL });
  for (let index = 0; index < 64; index += 1) {
    const angle = (index / 64) * Math.PI * 2 + random() * 0.06;
    builder.block("panel", { at: [Math.cos(angle) * 6.05, -0.46, Math.sin(angle) * 6.05], size: [1 + random() * 0.2, 0.1 + random() * 0.2, 0.08 + random() * 0.4], turn: -angle, tint: [1.4, 1.4, 1.5, 0] });
  }
  for (let index = 0; index < 11; index += 1) {
    const angle = (index / 11) * Math.PI * 2 + random() * 0.4;
    const long = 0.7 + random() * 1.5;
    builder.block("panel", { at: [Math.cos(angle) * (6.6 + long / 2), -0.46, Math.sin(angle) * (6.6 + long / 2)], size: [long, 0.09, 0.09], turn: -angle + (random() - 0.5) * 0.5, tint: [0.9, 0.9, 0.95, 0] });
  }
  // Upright half hoops that cross like an old globe, and the struts that hold it all together.
  for (const [radius, turn, lift] of [[4.8, 0.3, -0.6], [4.4, 1.5, -0.5], [4.9, 2.5, -0.7]]) {
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, turn, "ZYX"));
    place.setPosition(0, lift, 0);
    builder.lathe("panel", [[radius, -0.1], [radius + 0.16, -0.1], [radius + 0.16, 0.1], [radius, 0.1], [radius, -0.1]], { sides: 70, place, arc: 3.5, start: -0.2, tint: PALE_METAL });
  }
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + random() * 0.4;
    const out = [Math.cos(angle), Math.sin(angle)];
    builder.limb("panel", [[out[0] * 3, 1.6, out[1] * 3], [out[0] * 3.6, 0.2, out[1] * 3.6], [out[0] * 5.6, -0.5, out[1] * 5.6]], () => { return 0.08; }, { sides: 5, steps: 8 });
  }
  // Thin cables hang from the collar towards the pot.
  for (let index = 0; index < 5; index += 1) {
    const angle = random() * Math.PI * 2;
    builder.limb("panel", [[Math.cos(angle) * 2.2, 1.5, Math.sin(angle) * 2.2], [Math.cos(angle + 0.4) * 1.9, -1.4, Math.sin(angle + 0.4) * 1.9], [Math.cos(angle + 0.3) * 1.2, -3.6, Math.sin(angle + 0.3) * 1.2]], () => { return 0.035; }, { sides: 4, steps: 10 });
  }
  // The round pot, with squares cut into it, in its own thin ring.
  const place = new THREE.Matrix4().makeTranslation(...POT.at);
  const { radius } = POT;
  builder.lathe("panel", [[0.5, -1.5], [1.3, -1.35], [1.85, -0.9], [radius, -0.2], [radius, 0.5], [radius - 0.1, 0.62], [radius - 0.12, 0.8], [radius - 0.34, 0.84], [radius - 0.36, 0.2]], { sides: 56, place, tint: [0.95, 1, 1.05, 0] });
  for (let index = 0; index < 22; index += 1) {
    const angle = (index / 22) * Math.PI * 2;
    builder.block("panel", { at: [Math.cos(angle) * radius, POT.at[1] + 0.1 + random() * 0.2, Math.sin(angle) * radius], size: [0.12, 0.3 + random() * 0.6, 0.2 + random() * 0.25], turn: -angle, tint: [1, 1, 1, 0] });
  }
  band(3, POT.at[1] - 0.1, 0.16, 0.2, { tiltX: 0.03, tiltZ: -0.04 });
  band(3.24, POT.at[1] - 0.1, 0.07, 0.12, { tiltX: 0.03, tiltZ: -0.04 });
  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2 + 0.4;
    builder.block("panel", { at: [Math.cos(angle) * 2.6, POT.at[1] - 0.1, Math.sin(angle) * 2.6], size: [1.1, 0.07, 0.07], turn: -angle });
  }
}

/* The pillars. */

// Builds one pillar, and returns where the small lamps in its crown are.
function buildPillar(builder, random, { at, turn }) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const lamps = [];
  function spot(x, y, z) {
    return [at[0] + x * cosine + z * sine, at[1] + y, at[2] - x * sine + z * cosine];
  }
  function put(x, y, z, size, shade, extraTurn = 0) {
    builder.block("panel", { at: spot(x, y, z), size, turn: turn + extraTurn, tint: [shade * 1.7, shade * 1.75, shade * 1.85, 0] });
  }
  for (let level = 0; level < 4; level += 1) {
    const middle = -GAP_RISE / 2 + level * GAP_RISE;
    const wide = BLOCK_WIDE * (0.94 + random() * 0.12);
    put(0, middle, 0, [wide * 0.92, BLOCK_HIGH * 0.94, wide * 0.92], 1.5);
    // Plates, ribs and bits of cable all over it, each a little different.
    const plates = Math.round(8 + builder.detail * 24);
    for (let index = 0; index < plates; index += 1) {
      const side = Math.floor(random() * 4);
      const across = (random() - 0.5) * wide * 0.9;
      const out = wide * (0.45 + random() * 0.06);
      const size = [0.3 + random() * 1.7, 0.2 + random() * 1.3, 0.14 + random() * 0.3];
      const lift = middle + (random() - 0.5) * (BLOCK_HIGH - size[1] * 0.6);
      const shade = 1 + random() * 1.1;
      if (side === 0) {
        put(across, lift, out, size, shade);
      } else if (side === 1) {
        put(across, lift, -out, size, shade);
      } else if (side === 2) {
        put(out, lift, across, [size[2], size[1], size[0]], shade);
      } else {
        put(-out, lift, across, [size[2], size[1], size[0]], shade);
      }
    }
    // Stubs on top, and strings of crumbs that hang below, longest round the rim.
    for (let index = 0; index < 3 + builder.detail * 7; index += 1) {
      put((random() - 0.5) * wide * 0.9, middle + BLOCK_HIGH / 2 + 0.05, (random() - 0.5) * wide * 0.9, [0.3 + random() * 0.8, 0.2 + random() * 0.4, 0.3 + random() * 0.8], 1.3);
    }
    if (level > 0) {
      for (let index = 0; index < 3 + builder.detail * 9; index += 1) {
        let x = (random() - 0.5) * wide * 0.94;
        let z = Math.sign(random() - 0.5) * wide * (0.4 + random() * 0.08);
        if (random() < 0.5) {
          [x, z] = [z, x];
        }
        const long = 0.3 + random() * random() * 1.6;
        const top = middle - BLOCK_HIGH / 2;
        put(x, top - long / 2, z, [0.07, long, 0.07], 1.1);
        const small = 0.14 + random() * 0.24;
        put(x, top - long, z, [small, small * (0.8 + random()), small], 1.4);
      }
    }
  }
  // The lowest block stands in a jagged crown of upright slabs, two deep, that ends just under the
  // lowest cube. A few of them carry a small lamp.
  const slabs = Math.round(6 + builder.detail * 12);
  for (const [far, top, share] of [[2.75, -1.3, 1], [3.7, -3, 1.25]]) {
    for (let index = 0; index < slabs * share; index += 1) {
      const angle = (index / (slabs * share)) * Math.PI * 2 + random() * 0.14;
      const reach = far + random() * 0.5;
      const high = 5.5 + random() * 2.5;
      const crest = top - random() * 1.7;
      const wide = 0.7 + random() * 0.8;
      put(Math.cos(angle) * reach, crest - high / 2, Math.sin(angle) * reach, [wide, high, 0.3 + random() * 0.4], 0.9 + random() * 0.8, -angle + Math.PI / 2 + (random() - 0.5) * 0.24);
      if (random() < 0.24) {
        lamps.push(spot(Math.cos(angle) * (reach + 0.42), crest - 0.6 - random() * 2, Math.sin(angle) * (reach + 0.42)));
      }
    }
  }
  put(0, -GAP_RISE / 2 - 5, 0, [4, 8, 4], 0.6);
  // Two old roots wind up beside it, on the side that nobody shoots from.
  const [plateX, , plateZ] = PLATES[PILLARS.findIndex((pillar) => { return pillar.at === at; })].at;
  const away = Math.atan2(at[2] - plateZ, at[0] - plateX);
  for (const [side, thick] of [[1, 0.42], [1.35, 0.26]]) {
    const points = Array.from({ length: 6 }, (unused, index) => {
      const angle = away - 1.3 + index * 0.3 * side;
      const reach = 4.3 + Math.sin(index * 1.9) * 0.7;
      return [at[0] + Math.cos(angle) * reach, at[1] - 8 + index * 4.6, at[2] + Math.sin(angle) * reach];
    });
    builder.limb("plant", points, (v) => { return thick * (1.2 - v * 0.6); }, { sides: 7, steps: 24, lump: 0.2, lumpSize: 0.9, tintAt: () => { return [0.55, 0.62, 0.36, 0.2]; } });
  }
  return lamps;
}

// The white wire box in a pillar's gap: a cube of lines with broken lines inside, and thin
// dashes that stick out up, down and sideways. Two crossed strips for every line.
export function wireCubeGeometry(THREE, random, { size = 1.75, thick = 0.08 } = {}) {
  const spots = [];
  const half = size / 2;
  function line(from, to, wide = thick) {
    const way = to.map((value, axis) => { return value - from[axis]; });
    const length = Math.hypot(...way);
    const along = way.map((value) => { return value / length; });
    const middle = from.map((value, axis) => { return (value + to[axis]) / 2; });
    let up = [0, 1, 0];
    if (Math.abs(along[1]) > 0.8) {
      up = [1, 0, 0];
    }
    const other = [along[1] * up[2] - along[2] * up[1], along[2] * up[0] - along[0] * up[2], along[0] * up[1] - along[1] * up[0]];
    spots.push([middle, along, up, length, wide], [middle, along, other, length, wide]);
  }
  for (const first of [-half, half]) {
    for (const second of [-half, half]) {
      line([-half, first, second], [half, first, second]);
      line([first, -half, second], [first, half, second]);
      line([first, second, -half], [first, second, half]);
    }
  }
  // A smaller box inside it, every edge of it broken somewhere.
  const inner = half * 0.56;
  for (const first of [-inner, inner]) {
    for (const second of [-inner, inner]) {
      for (const axis of [0, 1, 2]) {
        const gap = (random() - 0.5) * inner;
        const open = inner * (0.2 + random() * 0.3);
        const ends = [[-inner, gap - open], [gap + open, inner]];
        for (const [start, stop] of ends) {
          const from = [0, 0, 0];
          from[(axis + 1) % 3] = first;
          from[(axis + 2) % 3] = second;
          const to = [...from];
          from[axis] = start;
          to[axis] = stop;
          if (stop - start > 0.08) {
            line(from, to, thick * 0.62);
          }
        }
      }
    }
  }
  for (let index = 0; index < 18; index += 1) {
    const way = index % 3;
    const side = Math.sign(random() - 0.5);
    const from = [0, 0, 0].map(() => { return (random() - 0.5) * size; });
    from[way] = side * half * (1.15 + random() * 0.4);
    const to = [...from];
    to[way] += side * (0.2 + random() * 0.9);
    line(from, to, thick * 0.45);
  }
  return flatPieces(THREE, spots);
}

/* The plates. */

function buildPlates(THREE, builder) {
  const looks = [
    { tint: [2.3, 1.6, 1.4, 0.08], rim: [2.6, 2.2, 2, 0.3] },
    { tint: [0.86, 0.36, 0.3, 0], rim: [1.3, 0.86, 0.68, 0] },
    { tint: [2, 1.6, 1.45, 0], rim: [3, 2.4, 2.2, 0] },
  ];
  PLATES.forEach(({ at, radius }, area) => {
    const place = new THREE.Matrix4().makeTranslation(...at);
    builder.lathe("plate", [[radius, 0.03], [0, 0.05]], { sides: 72, place, tint: looks[area].tint, uvAt(spot) { return [0.5 + spot.x / (radius * 2.02), 0.5 + spot.z / (radius * 2.02)]; } });
    builder.lathe("panel", [[radius + 0.5, -0.2], [radius + 0.46, 0.05], [radius + 0.24, 0.07], [radius + 0.2, 0.02], [radius + 0.12, 0.02], [radius + 0.1, 0.06], [radius, 0.06], [radius, 0.02]], { sides: 80, place, tint: looks[area].rim });
  });
}

/* The platforms. */

// One platform's block, with its middle at 0. Three crossed boxes leave a notch along every edge,
// where it has crumbled into steps, and its corners are gone.
export function buildPlatform(builder, random) {
  const [wide, high, deep] = PLATFORM_SIZE;
  const notch = 0.5;
  for (const size of [[wide, high - notch, deep - notch], [wide - notch, high, deep - notch], [wide - notch, high - notch, deep]]) {
    builder.block("circuit", { at: [0, 0, 0], size, tint: [1, 1, 1, 0] });
  }
  // Big plates on its faces, a little proud of them.
  for (let index = 0; index < 8 + builder.detail * 26; index += 1) {
    const axis = index % 3;
    const size = [0, 0, 0].map(() => { return 0.4 + random() * 1.1; });
    size[axis] = 0.12 + random() * 0.14;
    const at = PLATFORM_SIZE.map((length, way) => { return (random() - 0.5) * (length - size[way] - notch); });
    at[axis] = Math.sign(random() - 0.5) * PLATFORM_SIZE[axis] * 0.5;
    const shade = 0.8 + random() * 0.4;
    builder.block("circuit", { at, size, tint: [shade, shade, shade, 0] });
  }
  // The steps along its edges: smaller and rarer towards the corners.
  for (let index = 0; index < 6 + builder.detail * 44; index += 1) {
    const axis = index % 3;
    const along = random() * 2 - 1;
    const small = (0.5 - Math.abs(along) * 0.3) * (0.6 + random() * 0.5);
    const at = PLATFORM_SIZE.map((length) => { return Math.sign(random() - 0.5) * (length / 2 - 0.16 - small * 0.3 - Math.abs(along) ** 3 * 0.2); });
    at[axis] = along * (PLATFORM_SIZE[axis] / 2 - 0.3);
    const size = [small, small, small];
    size[axis] = small * (1 + random() * 1.2);
    const shade = 0.75 + random() * 0.4;
    builder.block("circuit", { at, size, tint: [shade, shade, shade, 0] });
  }
}

// Puts everything that never moves into the builder (the hoop has its own, because it's tilted).
// Returns where the pillars' small lamps are.
export function buildMachine(THREE, builder, random) {
  buildHourglass(THREE, builder, random);
  const lamps = PILLARS.flatMap((pillar) => {
    return buildPillar(builder, random, pillar);
  });
  buildPlates(THREE, builder);
  return lamps;
}

export { buildHoop };
