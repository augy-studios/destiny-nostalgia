// Explore: the rock of the Mothyards' station hill and of the way in (see
// mothyards-around.js): tall faces of many broken beds with ledges between them, the
// crown of the hill with the cave through it, low banks beside the road, and the
// round sunlit boulders in the field.

import { fractalNoise, smoothStep } from "../../fishing/scene-terrain.js";
import { KIND } from "./mothyards-around-look.js";
import { addBoulder, addStack } from "./mothyards-around-land.js";
import { CAVE, CROWN, CROWN_MOUTHS, HILL_EDGE, HILL_TOP, ROAD, ROAD_BANKS, crownPlace, crownTopAt, hillFallsAt, insidePlatform, isOnLowerBlocks } from "./mothyards-around-plan.js";

const SEED = 905;

// How fine the rock is, by quality.
function detailFor(quality) {
  if (quality === "low") {
    return { stride: 9, beds: 3, sides: 7, ledges: 12, round: 8, tunnel: 9, cap: 4 };
  }
  if (quality === "medium") {
    return { stride: 6, beds: 4, sides: 9, ledges: 18, round: 12, tunnel: 14, cap: 5 };
  }
  return { stride: 3.9, beds: 5, sides: 13, ledges: 36, round: 18, tunnel: 22, cap: 7 };
}

// The numbers a piece of rock takes its picture from: the way along the face, which
// every corner carries as its fourth number, and its height. So the beds always lie
// level and never stretch.
function pictureAt(place) {
  return [place[3], place[1]];
}

// The hill's edge as places a stride apart, each with the way out of it and how far
// round the edge it lies.
function edgeOf(stride) {
  const places = [];
  let walked = 0;
  HILL_EDGE.forEach(function walk(from, index) {
    const to = HILL_EDGE[(index + 1) % HILL_EDGE.length];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / stride));
    for (let step = 0; step < count; step += 1) {
      places.push({ x: from[0] + (to[0] - from[0]) * step / count, z: from[1] + (to[1] - from[1]) * step / count, along: walked + long * step / count, outX: 0, outZ: 0 });
    }
    walked += long;
  });
  turnOut(places, Math.max(1, Math.round(9 / stride)), [110, 340]);
  return places;
}

// Gives every place of a closed line its way out, turned softly round the corners by
// looking `reach` places ahead and back. `middle` lies inside the line.
function turnOut(places, reach, middle) {
  places.forEach(function face(place, index) {
    const next = places[(index + reach) % places.length];
    const back = places[(index + places.length - reach) % places.length];
    const long = Math.max(0.001, Math.hypot(next.x - back.x, next.z - back.z));
    place.outX = (next.z - back.z) / -long;
    place.outZ = (next.x - back.x) / long;
    if (place.outX * (place.x - middle[0]) + place.outZ * (place.z - middle[1]) < 0) {
      place.outX *= -1;
      place.outZ *= -1;
    }
  });
}

// The beds of one face, from its foot to its top: [{ low, high (shares of its
// height), reach (metres it stands out), seed }]. No two are equally thick.
function makeBeds(random, count) {
  const thicks = [];
  let total = 0;
  for (let bed = 0; bed < count; bed += 1) {
    const thick = 0.35 + random() * 1.2;
    thicks.push(thick);
    total += thick;
  }
  const beds = [];
  let low = 0;
  thicks.forEach(function put(thick, bed) {
    const high = low + thick / total;
    beds.push({ low, high, reach: (random() - 0.4) * 2.2 + 1.3 * (1 - high), seed: bed * 5.3 + random() * 40 });
    low = high;
  });
  beds[count - 1].reach = 0.9 + random() * 0.6;
  return beds;
}

// How far one bed stands out at a place along the face: whole beds by turns, and
// blocks that have broken out of them.
function reachOf(bed, number, size) {
  const slow = fractalNoise(number * 0.055 + bed.seed, 3, SEED + 1, 2) - 0.5;
  const block = fractalNoise(Math.floor(number / 6.5 + bed.seed) * 3.7, bed.seed, SEED + 2, 1) - 0.5;
  const chips = fractalNoise(number * 0.37, bed.seed * 1.7, SEED + 3, 2) - 0.5;
  return (bed.reach + slow * 4.4 + block * 1.7 + chips * 1.2) * size;
}

// One stretch of upright rock. `columns`: [{ x, z (its foot), outX, outZ, low, high,
// back (metres its top reaches in), number (metres along), end (0 where the face runs
// out into the slope, 1 for the whole face), tuck (metres it is drawn in) }]. The
// first and the last column are only there so that this stretch joins the next one,
// and are not drawn. `topAt(x, z)`: the height of the land its top runs into.
function layFace(yard, columns, beds, dark, topAt) {
  if (columns.length < 4) {
    return;
  }
  const last = columns.length - 1;
  const rings = [];
  // One ring of the face: `share` of its height, `more` metres out of its bed.
  function addRing(bed, share, more) {
    rings.push(columns.map(function put(column) {
      const tall = (column.high - column.low) * column.end;
      const size = Math.min(1, tall / 7);
      const wave = (fractalNoise(column.number * 0.045, bed.seed, SEED + 4, 2) - 0.5) * 1.5 * size * Math.min(1, share * 3) * (1 - 0.6 * share);
      const out = reachOf(bed, column.number, size) + more * size + 1.4 * (1 - share) * size - column.tuck * (0.4 + 0.6 * share) - 3.5 * (1 - column.end);
      return [column.x + column.outX * out, column.low + tall * share + wave, column.z + column.outZ * out, column.number];
    }));
  }
  for (const bed of beds) {
    const thick = bed.high - bed.low;
    addRing(bed, bed.low, -1.1);
    addRing(bed, bed.low + thick * 0.16, 0);
    addRing(bed, bed.low + thick * 0.9, 0.12);
  }
  function isBeyond(ring, step) {
    return step === 0 || step === last - 1;
  }
  const face = { kind: KIND.rock, a: 0.35, b: dark, tint: [1.06, 1.02, 0.99] };
  const under = { kind: KIND.rock, a: 0, b: Math.min(1, dark + 0.6), tint: [0.96, 0.94, 0.92] };
  const lit = { kind: KIND.rock, a: 0.35, b: dark * 0.5, tint: [1.2, 1.14, 1.08] };
  yard.loft(rings, face, { isOpen: true, placeAt: pictureAt, skips: isBeyond, looks(row, step) {
    if (row % 3 === 0) {
      return under;
    }
    if (row % 3 === 2 || (step * 7 + row * 5) % 11 === 0) {
      return lit;
    }
    return null;
  } });
  // Its top: a worn lip, then soil and moss that run into the land behind.
  const edge = rings[rings.length - 1];
  const slab = [edge];
  for (const share of [0.28, 0.62, 1]) {
    slab.push(columns.map(function back(column, index) {
      const far = column.back * share * (1 + 0.2 * fractalNoise(column.number * 0.13, share * 9, SEED + 5, 2));
      const pointX = edge[index][0] - column.outX * far;
      const pointZ = edge[index][2] - column.outZ * far;
      const land = topAt(pointX, pointZ);
      // It stays up over the slope that the land has under it.
      let height = Math.max(land + 0.14, edge[index][1] + (column.high - 0.2 - edge[index][1]) * smoothStep(0, 0.8, share));
      if (share === 1 || column.end < 0.2) {
        height = land - 0.7;
      }
      return [pointX, height, pointZ, column.number];
    }));
  }
  yard.loft(slab.slice(0, 2), { kind: KIND.rock, a: 0.5, b: dark * 0.3, tint: [1, 0.98, 0.94] }, { isOpen: true, placeAt: pictureAt, skips: isBeyond });
  yard.loft(slab.slice(1), { kind: KIND.ground, a: 0.6, b: 0.3, tint: [0.98, 0.97, 0.94] }, { isOpen: true, skips: isBeyond });
}

// Lays a line of columns in stretches that belong to their own squares of land. The
// line's two ends stay as they are.
function layLine(yard, line, beds, dark, topAt) {
  if (line.length < 4) {
    return;
  }
  const whole = [line[0]].concat(line, [line[line.length - 1]]);
  for (let start = 0; start < whole.length - 3; start += 13) {
    layFace(yard, whole.slice(start, start + 16), beds, dark, topAt);
  }
}

// The hill's two tall steps of rock, left out where the road and the platform are.
async function addHillFaces(yard, random, detail, ground, breathe) {
  const places = edgeOf(detail.stride);
  const beyond = 1 + ground.hillCell * 0.5;
  for (let fall = 0; fall < 2; fall += 1) {
    const beds = makeBeds(random, detail.beds);
    const columns = [];
    places.forEach(function measure(place, index) {
      const falls = hillFallsAt(place.along);
      const from = falls[fall * 2];
      const to = falls[fall * 2 + 1];
      const wander = (fractalNoise(index * detail.stride * 0.03, fall * 9 + 2, SEED + 8, 2) - 0.5) * 4;
      const out = to[0] + beyond + wander;
      const x = place.x + place.outX * out;
      const z = place.z + place.outZ * out;
      const inland = Math.max(-2, from[0] - 3);
      const high = ground.heightAt(place.x + place.outX * inland, place.z + place.outZ * inland) + 0.4;
      const low = Math.min(ground.heightAt(x, z), ground.heightAt(x + place.outX * 2.5, z + place.outZ * 2.5)) - 1.4;
      const isStanding = high - low > 3.4 && !(fall === 0 && isOnLowerBlocks(x, z, 0)) && ROAD.near(x, z).away > 11 && !(insidePlatform(x, z) > -3 && ground.heightAt(x, z) > 18.5 && high < 24);
      const before = columns[columns.length - 1];
      if (before !== undefined && Math.abs((x - before.x) * place.outZ - (z - before.z) * place.outX) < 0.4 * detail.stride) {
        // Round a hollow bend the places crowd: one of them is enough.
        return;
      }
      columns.push({ isStanding, x, z, outX: place.outX, outZ: place.outZ, low, high, back: beyond + 7.5 + wander, end: 1, tuck: 0, number: 0 });
    });
    // Begin where nothing stands, so that no line is cut at the first corner.
    const start = Math.max(0, columns.findIndex(function isGap(column) {
      return !column.isStanding;
    }));
    let line = [];
    for (let step = 0; step <= columns.length; step += 1) {
      const column = columns[(start + step) % columns.length];
      if (column.isStanding && step < columns.length) {
        column.number = step * detail.stride;
        line.push(column);
        continue;
      }
      layLine(yard, smoothLine(line, detail.stride), beds, 0.16, ground.heightAt);
      line = [];
    }
    await breathe();
  }
}

// Evens out the heights along a line and lets both its ends run out into the slope.
function smoothLine(line, stride) {
  const long = 12 / stride;
  return line.map(function even(column, index) {
    let low = Infinity;
    let high = 0;
    let count = 0;
    for (let near = Math.max(0, index - 1); near <= Math.min(line.length - 1, index + 1); near += 1) {
      low = Math.min(low, line[near].low);
      high += line[near].high;
      count += 1;
    }
    const end = smoothStep(0, 1, Math.min(index, line.length - 1 - index) / long);
    return Object.assign({}, column, { low, high: high / count, end });
  });
}

// The boulders: [x, z, wide, high, deep].
const BOULDERS = [
  [-96, 190, 5.4, 2.6, 3.6], [-88, 183, 3, 1.8, 2.4], [-52, 208, 4.6, 2.4, 3.4], [-118, 160, 3.4, 1.7, 2.6], [-20, 128, 4.2, 2.1, 3], [28, 176, 5, 2.4, 3.4], [66, 146, 4, 2.2, 3],
  [-176, 160, 5, 2.7, 3.8], [-70, 128, 3.6, 1.8, 2.8], [126, 168, 5, 2.8, 3.8], [200, 290, 4.6, 3.2, 3.6], [196, 304, 3.8, 2.6, 3], [168, 311, 3.4, 2.4, 2.8], [-28, 44, 3.6, 1.7, 2.6],
];

// The cave: a tube with rough walls and a flat floor. Returns its rings, from the
// mouth at the road to the one at the yard.
function addTube(yard, detail) {
  const places = CAVE.places;
  const sides = detail.tunnel;
  const count = places.length - 1;
  const rings = places.map(function ringAt(place, index) {
    const share = index / count;
    const wide = 3.7 + 1.3 * Math.sin(share * Math.PI) + (fractalNoise(index * 0.7, 3, SEED + 30, 2) - 0.5) * 1.8;
    const ring = [];
    for (let side = 0; side < sides; side += 1) {
      // From the right foot over the top to the left foot.
      const angle = -0.35 + side / (sides - 1) * (Math.PI + 0.7);
      const rough = 0.82 + 0.42 * fractalNoise(side * 0.8 + 3, index * 0.62, SEED + 31, 3);
      const height = Math.max(-0.1, Math.sin(angle) * wide * 1.12 * rough + 0.9);
      const reach = Math.cos(angle) * wide * rough;
      ring.push([place.x - place.wayZ * reach, HILL_TOP - 0.1 + height, place.z + place.wayX * reach]);
    }
    return ring;
  });
  // Grey by the mouths, warm orange further in, as if lit by lamps on the floor.
  function glowAt(ring) {
    const share = ring / count;
    const deep = smoothStep(0.1, 0.42, Math.min(share, 1 - share));
    return { kind: KIND.cave, a: deep, b: 0.35, tint: [0.74 + 0.16 * deep, 0.7 + 0.1 * deep, 0.66 + 0.04 * deep] };
  }
  yard.loft(rings, glowAt(0), { isOpen: true, lookAt: glowAt });
  // The floor from foot to foot; its first and last piece belong to the mouths.
  const floor = rings.map(function across(ring) {
    return [ring[0], ring[sides - 1]];
  });
  yard.loft(floor.slice(1, count), glowAt(1), { isOpen: true, lookAt(ring) {
    return glowAt(ring + 1);
  } });
  // Old wooden boxes on the floor inside, and the lamp that makes the light.
  for (const box of [[4, 1.9, 1.5, 0.3], [5, -2.1, 1.2, 1.1], [8, 2.2, 1.4, 2.2]]) {
    const place = places[Math.min(count, box[0])];
    yard.box([1.5 * box[2] * 0.7, box[2] * 0.7, box[2] * 0.7], [place.x - place.wayZ * box[1], HILL_TOP - 0.05, place.z + place.wayX * box[1]], { kind: KIND.cave, a: 1, b: 0.2, tint: [0.72, 0.66, 0.58] }, box[3]);
  }
  const lamp = places[Math.round(count * 0.45)];
  yard.box([0.22, 0.3, 0.22], [lamp.x - lamp.wayZ * 2.4, HILL_TOP, lamp.z + lamp.wayX * 2.4], { kind: KIND.lamp, tint: [1.5, 0.62, 0.18] });
  return rings;
}

// The rough rock round one mouth of the cave, from the tube's last ring to the frame
// that the crown's wall leaves open. `inner`: the ring behind that one, `place`: the mouth's own place, `way`: 1 where
// the cave runs outwards there, -1 where it runs in. `half`: half the opening's width.
function addMouth(yard, random, detail, ring, inner, place, way, half) {
  const sides = ring.length;
  const upright = Math.round(sides * 0.3);
  const outX = place.wayX * way;
  const outZ = place.wayZ * way;
  // Where the frame's corners lie: up the right side, over the top, down the left.
  const frame = ring.map(function corner(own, side) {
    let reach = half;
    let share = side / upright;
    if (side > sides - 1 - upright) {
      reach = -half;
      share = (sides - 1 - side) / upright;
    } else if (side >= upright) {
      reach = half * (1 - 2 * (side - upright) / (sides - 1 - 2 * upright));
      share = 1;
    }
    const pointX = place.x - place.wayZ * reach;
    const pointZ = place.z + place.wayX * reach;
    const top = crownPlace(pointX, pointZ, 1)[1];
    return { reach, height: HILL_TOP - 1.3 + (top - HILL_TOP + 1.3) * share, x: pointX, z: pointZ };
  });
  const seed = random() * 50;
  const rings = [];
  let shares = [0, 0.13, 0.3, 0.46, 0.62, 0.8, 1];
  if (detail.beds < 5) {
    shares = [0, 0.16, 0.42, 0.7, 1];
  }
  for (const share of shares) {
    rings.push(ring.map(function put(own, side) {
      const corner = frame[side];
      let height = own[1] + (corner.height - own[1]) * share;
      const ownReach = (own[0] - place.x) * -place.wayZ + (own[2] - place.z) * place.wayX;
      const reach = ownReach + (corner.reach - ownReach) * share;
      // Beds stand out over each other, the lowest ones furthest.
      const level = Math.floor((height - HILL_TOP) / 1.7 + 0.4 * fractalNoise(reach * 0.2, seed, SEED + 36, 1));
      const bed = fractalNoise(level * 2.3 + seed, reach * 0.09, SEED + 37, 2) - 0.5;
      const chips = fractalNoise(side * 1.3, share * 7 + seed, SEED + 38, 2) - 0.5;
      let push = 1 + bed * 4.4 + chips * 2.6 + 0.12 * (HILL_TOP + 9 - height);
      push *= smoothStep(0, 0.12, share);
      if (share === 1) {
        push = -1.4;
      }
      // Its sides go in behind the crown's own beds, which come round the corner.
      const aside = smoothStep(0.64, 0.92, Math.abs(reach) / half);
      push += (-3.6 - push) * aside;
      height -= 0.9 * aside * share;
      return [place.x - place.wayZ * reach + outX * push, height, place.z + place.wayX * reach + outZ * push, reach + seed];
    }));
  }
  yard.loft(rings, { kind: KIND.rock }, { isOpen: true, placeAt: pictureAt, lookAt(ring) {
    // Darker towards the hole.
    const light = smoothStep(0, 0.4, shares[ring]);
    return { kind: KIND.rock, a: 0.3, b: 0.75 - 0.66 * light, tint: [1.12, 1.06, 1.01] };
  } });
  // The lip over it, which runs back into the crown.
  const lip = [rings[rings.length - 2], rings[rings.length - 1]].map(function part(own) {
    return own.slice(upright, sides - upright);
  });
  lip.push(lip[1].map(function back(own) {
    const pointX = own[0] - outX * 3.4;
    const pointZ = own[2] - outZ * 3.4;
    let top = crownTopAt(pointX, pointZ);
    if (top === null) {
      top = own[1];
    }
    return [pointX, top - 0.4, pointZ, own[3]];
  }));
  lip[1] = lip[1].map(function lift(own) {
    return [own[0], own[1] + 0.35, own[2], own[3]];
  });
  yard.loft(lip, { kind: KIND.rock, a: 0.6, b: 0.05, tint: [1, 0.97, 0.93] }, { isOpen: true, placeAt: pictureAt });
  // Trodden soil that has washed out of it, down to the ground before it.
  const soil = [[-0.4, 0.02], [1.6, -0.07], [3.4, -0.16], [5.6, -0.5]].map(function lay(row, index) {
    const across = [];
    for (let step = 0; step <= 6; step += 1) {
      const reach = (step / 3 - 1) * (3.9 + index * 0.75);
      const out = row[0] + index * 0.9 * (fractalNoise(step * 0.8 + seed, index, SEED + 39, 2) - 0.5);
      across.push([place.x - place.wayZ * reach + outX * out, HILL_TOP - 0.18 + row[1] - 0.3 * Math.pow(Math.abs(step / 3 - 1), 3) * index, place.z + place.wayX * reach + outZ * out]);
    }
    return across;
  });
  // It goes on inside, darker and darker, as far as the cave's own floor.
  soil.unshift([0, 1, 2, 3, 4, 5, 6].map(function between(step) {
    const from = inner[sides - 1];
    const to = inner[0];
    return [0, 1, 2].map(function mix(axis) {
      return from[axis] + (to[axis] - from[axis]) * step / 6;
    });
  }));
  yard.loft(soil, { kind: KIND.ground }, { isOpen: true, lookAt(ring) {
    const light = [0.34, 0.62, 0.86, 0.96, 1][ring];
    return { kind: KIND.ground, a: 0, b: 0.1, tint: [light, light * 0.98, light * 0.96] };
  } });
}

// Lets both ends of a line of columns turn back into the hill, so that no face stops
// at a cut edge.
function tuckEnds(line) {
  [3.4, 2, 0.8].forEach(function turn(tuck, index) {
    if (index < line.length / 2) {
      line[index].tuck = tuck;
      line[line.length - 1 - index].tuck = tuck;
    }
  });
}

// The crown of the hill: walls of beds all round, two mouths in them, and a rough
// top of soil and broken stone.
function addCrown(yard, random, detail, ground, floors) {
  const tube = addTube(yard, detail);
  const beds = makeBeds(random, detail.beds + 1);
  const stride = detail.stride * 0.8;
  // Its whole foot, corner by corner, with the edges between.
  const foot = [];
  let walked = 0;
  CROWN.forEach(function walk(from, index) {
    const to = CROWN[(index + 1) % CROWN.length];
    const isMouth = CROWN_MOUTHS.some(function opens(mouth) {
      return mouth[0] === index;
    });
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    let count = Math.max(2, Math.round(long / stride));
    if (isMouth) {
      count = Math.max(9, Math.round(long / 1.5));
    }
    for (let step = 0; step < count; step += 1) {
      // The wall comes round the corner on to the mouth's front, up to the hole itself.
      const isHole = isMouth && Math.abs(step / count - 0.5) * long < 5.6;
      foot.push({ isMouth: isHole, along: walked + long * step / count, x: from[0] + (to[0] - from[0]) * step / count, z: from[1] + (to[1] - from[1]) * step / count, outX: 0, outZ: 0 });
    }
    walked += long;
  });
  turnOut(foot, 2, [181, 338]);
  function topAt(pointX, pointZ) {
    const top = crownTopAt(pointX, pointZ);
    if (top === null) {
      return ground.heightAt(pointX, pointZ);
    }
    return top;
  }
  const first = foot.findIndex(function opens(place) {
    return place.isMouth;
  });
  let line = [];
  for (let step = 0; step <= foot.length; step += 1) {
    const place = foot[(first + step) % foot.length];
    const number = (place.along - foot[first].along + walked) % walked;
    if (place.isMouth) {
      if (line.length > 0) {
        // Only its very ends turn in behind the rock right at the hole.
        line[0].tuck = 2.6;
        line[line.length - 1].tuck = 2.6;
        layLine(yard, line, beds, 0.1, topAt);
      }
      line = [];
      continue;
    }
    line.push({ x: place.x, z: place.z, outX: place.outX, outZ: place.outZ, low: ground.heightAt(place.x, place.z) - 1.2, high: crownPlace(place.x, place.z, 1)[1], back: 5, end: 1, tuck: 0, number });
  }
  const rings = [];
  for (let row = 0; row < detail.cap; row += 1) {
    const share = 0.97 * (1 - row / detail.cap) + 0.02;
    rings.push(foot.map(function put(place) {
      return crownPlace(place.x, place.z, share);
    }));
  }
  yard.loft(rings, { kind: KIND.ground, a: 0.55, b: 0.45, tint: [0.98, 0.96, 0.92] }, { endCap: true });
  const last = CAVE.places.length - 1;
  addMouth(yard, random, detail, tube[0], tube[1], CAVE.places[0], -1, 9.3);
  addMouth(yard, random, detail, tube[last], tube[last - 1], CAVE.places[last], 1, 9.4);
  floors.push({ isCrown: true, x: 181, z: 338, halfWide: 40, halfDeep: 40 });
  // Broken beds on its top, and blocks that have come down beside the mouths.
  const crownLand = { heightAt: topAt };
  for (const stack of [[190, 336, 6.5, 2.8, 0.4], [176, 351, 6, 3.2, 1.2], [168, 334, 5, 2.4, 2.1], [200, 326, 4.6, 2.2, 0.9], [184, 326, 4.4, 1.8, 2.8]]) {
    addStack(yard, random, detail.sides, { ground: crownLand, x: stack[0], y: topAt(stack[0], stack[1]) - 0.9, z: stack[1], wide: stack[2], deep: stack[2] * 0.62, high: stack[3] + 0.9, turn: stack[4], beds: 3, grass: 0.6, dark: 0.08 }, floors);
  }
  for (const stone of [[193.2, 305.8, 2.1, 1.7, 1.6], [211.6, 313, 1.8, 1.5, 1.5], [146.2, 325.4, 1.5, 1.2, 1.3], [156.6, 311.6, 1.9, 1.4, 1.5], [191.6, 309.2, 1.2, 0.9, 1]]) {
    addBoulder(yard, detail.round, Math.max(4, Math.round(detail.round * 0.45)), [stone[0], ground.heightAt(stone[0], stone[1]) - 0.2, stone[1]], [stone[2], stone[3], stone[4]], stone[0] * 0.7, floors);
  }
}

// Rock beside the way in and round the hollow by the road: [x, z, wide, deep, high, turn].
const BANKS = [
  [-60, 138, 9, 5, 4.5, 0.2], [10, 128, 8, 5, 4, -0.2], [214, 297, 7, 5, 7, 1.3],
];

// One bank beside the road: a slope of soil, a crest of thin broken beds that stand
// out over it, and grass that runs down behind. `bank`: see ROAD_BANKS.
function addBank(yard, random, detail, ground, bank, number, floors) {
  const columns = [];
  let walked = 0;
  for (let index = 0; index < bank.way.length - 1; index += 1) {
    const from = bank.way[index];
    const to = bank.way[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(long / Math.max(2.6, detail.stride * 0.6)));
    const wayX = (to[0] - from[0]) / long;
    const wayZ = (to[1] - from[1]) / long;
    for (let step = 0; step < count; step += 1) {
      columns.push({ x: from[0] + wayX * long * step / count, z: from[1] + wayZ * long * step / count, outX: -wayZ * bank.side, outZ: wayX * bank.side, along: walked + long * step / count });
    }
    walked += long;
    if (index > 0) {
      // The crest is solid: whoever comes from the side rises over it.
      floors.push({ x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2, turn: -Math.atan2(wayZ, wayX), halfWide: long / 2 + 1, halfDeep: 3.4, top: ground.heightAt((from[0] + to[0]) / 2, (from[1] + to[1]) / 2) + bank.high * 0.95, isRound: true });
    }
  }
  const last = columns.length - 1;
  // The bank turns softly where its line bends, so that its slopes never fold.
  const ways = columns.map(function soften(column, index) {
    let outX = 0;
    let outZ = 0;
    for (let near = Math.max(0, index - 4); near <= Math.min(last, index + 4); near += 1) {
      const weight = 5 - Math.abs(near - index);
      outX += columns[near].outX * weight;
      outZ += columns[near].outZ * weight;
    }
    const long = Math.hypot(outX, outZ);
    return [outX / long, outZ / long];
  });
  columns.forEach(function turn(column, index) {
    column.outX = ways[index][0];
    column.outZ = ways[index][1];
  });
  // How much of it stands at a column: both ends run out.
  function endOf(index) {
    return smoothStep(0, 1, Math.min(index, last - index) / Math.max(3, last * 0.26));
  }
  // [metres out, share of the height] from the foot by the road to the foot behind.
  const slope = [[10.5, -0.06], [7.6, 0.14], [5.2, 0.4], [3.4, 0.56], [1.6, 0.7]];
  const back = [[1.4, 0.86], [-3, 0.98], [-7, 0.7], [-13, 0.24], [-18, -0.08]];
  function ringFor(out, share, seed) {
    return columns.map(function put(column, index) {
      // Both ends narrow to a nose and go under the soil.
      const end = endOf(index);
      const narrow = 0.3 + 0.7 * end;
      const high = bank.high * end * (0.86 + 0.28 * fractalNoise(index * 0.3, number * 9, SEED + 50, 2));
      const shift = (fractalNoise(index * 0.55, seed, SEED + 51, 2) - 0.5) * 2.4;
      const pointX = column.x + column.outX * (out + shift) * narrow;
      const pointZ = column.z + column.outZ * (out + shift) * narrow;
      const foot = ground.heightAt(pointX, pointZ);
      return [pointX, foot + high * share + (fractalNoise(index * 0.9, seed + 4, SEED + 52, 2) - 0.5) * 0.7 * share * end - 0.12 - 1.5 * (1 - end), pointZ, column.along];
    });
  }
  yard.loft(slope.map(function lay(row, index) {
    return ringFor(row[0], row[1], index * 3);
  }), { kind: KIND.ground, a: 0.34, b: 0.05, tint: [0.96, 0.92, 0.88] }, { isOpen: true });
  // Soil over the crest from one slope to the other: the beds cover it in the middle,
  // and at both ends, where no beds stand, it closes the bank.
  const front = slope[slope.length - 1];
  yard.loft([ringFor(front[0], front[1], (slope.length - 1) * 3), ringFor(back[0][0], back[0][1], 60)], { kind: KIND.ground, a: 0.5, b: 0.08, tint: [0.95, 0.93, 0.89] }, { isOpen: true });
  // The beds that look out of its crest: a low face like the hill's.
  function surfaceAt(pointX, pointZ) {
    let away = Infinity;
    let share = 0;
    columns.forEach(function look(column, index) {
      const far = Math.hypot(pointX - column.x, pointZ - column.z);
      if (far < away) {
        away = far;
        share = endOf(index);
      }
    });
    return ground.heightAt(pointX, pointZ) + bank.high * share * (1 - 0.02 * away) - 1.5 * (1 - share);
  }
  const line = [];
  columns.forEach(function put(column, index) {
    const end = endOf(index);
    if (end < 0.74) {
      // Towards both ends there is only soil, so that the beds stay level and end
      // blunt instead of running out into a thin wedge.
      return;
    }
    const x = column.x + column.outX * 2.6;
    const z = column.z + column.outZ * 2.6;
    const foot = ground.heightAt(x, z) - 1.5 * (1 - end);
    line.push({ x, z, outX: column.outX, outZ: column.outZ, low: foot + bank.high * 0.44 * end - 1.2, high: foot + bank.high * (0.5 + 0.5 * end) * (0.92 + 0.2 * fractalNoise(index * 0.3, number * 9, SEED + 50, 2)), back: 4.4, number: column.along, end: 1, tuck: 0 });
  });
  tuckEnds(line);
  layLine(yard, line, makeBeds(random, Math.max(3, detail.beds - 1)), 0.05, surfaceAt);
  yard.loft(back.map(function lay(row, index) {
    return ringFor(row[0], row[1], index * 3 + 60);
  }), { kind: KIND.ground, a: 0.75, b: 0.1, tint: [0.94, 0.94, 0.9] }, { isOpen: true });
}

// Puts down all the rock of the hill, the cave and the road's banks.
export async function addCliffRocks(yard, random, quality, ground, floors, isFree, breathe) {
  const detail = detailFor(quality);
  await addHillFaces(yard, random, detail, ground, breathe);
  let most = 6;
  if (quality === "low") {
    most = 3;
  }
  BANKS.forEach(function put(bank) {
    addStack(yard, random, detail.sides, { ground, x: bank[0], y: ground.heightAt(bank[0], bank[1]) - bank[4] * 0.2, z: bank[1], wide: bank[2], deep: bank[3], high: bank[4] * 1.15, turn: bank[5], beds: Math.min(most, Math.ceil(bank[4] / 1.3)), grass: 0.6, dark: 0.12 }, floors);
  });
  ROAD_BANKS.forEach(function lay(bank, number) {
    addBank(yard, random, detail, ground, bank, number, floors);
  });
  // Broken beds that lie on the upper ledge and look out of the slope under it.
  const places = edgeOf(9);
  for (let index = 0; index < detail.ledges; index += 1) {
    const place = places[Math.floor((index + random()) / detail.ledges * places.length)];
    const falls = hillFallsAt(place.along);
    const out = [falls[4][0] + 1, falls[5][0], falls[2][0] - 1.6][index % 3] + random() * 2;
    const pointX = place.x + place.outX * out;
    const pointZ = place.z + place.outZ * out;
    if (ROAD.near(pointX, pointZ).away < 13 || insidePlatform(pointX, pointZ) > -4) {
      continue;
    }
    const wide = 3.4 + random() * 4.2;
    addStack(yard, random, detail.sides, { ground, x: pointX, y: ground.heightAt(pointX, pointZ) - 1.6, z: pointZ, wide, deep: wide * 0.6, high: 2.6 + random() * 3, turn: Math.atan2(place.outX, place.outZ) + random() * 0.6, beds: 3, grass: 0.55, dark: 0.1 }, floors);
  }
  for (const stone of BOULDERS) {
    if (isFree(stone[0], stone[1], stone[2] * 0.5)) {
      addBoulder(yard, detail.round, Math.max(4, Math.round(detail.round * 0.45)), [stone[0], ground.heightAt(stone[0], stone[1]) - 0.2, stone[1]], [stone[2], stone[3], stone[4]], stone[0] * 0.37, floors);
    }
  }
  await breathe();
  addCrown(yard, random, detail, ground, floors);
  await breathe();
}
