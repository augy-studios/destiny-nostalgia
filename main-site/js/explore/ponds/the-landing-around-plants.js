// Explore: everything that grows at the Landing (see the-landing-around.js):
// flat old pines, orange and pink blossom trees, ivy in curtains and on walls,
// bushes, ferns, teal plants, torn stumps and great roots. The leaves are cards
// with the pictures of the-landing-around-paint.js.
//
// `builder` is what the-landing-around.js hands to all parts: solid(sector),
// tile(sector) and leaf(sector) give the heaps, crown() throws leaf shadow.

import { LEAVES } from "./the-landing-around-paint.js";
import { WATER, heightAt, shoreAt, valleyAt } from "./the-landing-around-plan.js";
import { KIND, addCard, addStem, curve, smoothStep, vary } from "./the-landing-around-shapes.js";

const WHITE = [214, 214, 208];
const BARK = [100, 86, 70];

// One card whose middle, way and size are given: `yaw` turns it, `lay` lays it
// flat (0 upright, 1 flat), `light` is the normal it is lit with.
export function addSpriteCard(heap, middle, wide, tall, yaw, lay, cell, look, light, swayFoot = 1) {
  const tilt = (lay * Math.PI) / 2;
  const right = [Math.cos(yaw) * wide * 0.5, 0, -Math.sin(yaw) * wide * 0.5];
  const up = [-Math.sin(yaw) * Math.sin(tilt) * tall * 0.5, Math.cos(tilt) * tall * 0.5, -Math.cos(yaw) * Math.sin(tilt) * tall * 0.5];
  addCard(heap, middle, right, up, cell, look, light, swayFoot);
}

// A flat cushion of needles, the way old pines wear them.
function addPad(builder, sector, middle, reach, count, shade) {
  const { random } = builder;
  const heap = builder.leaf(sector);
  for (let card = 0; card < count; card += 1) {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * reach * 0.72;
    const offX = Math.cos(angle) * away;
    const offZ = Math.sin(angle) * away;
    const up = (random() - 0.4) * reach * 0.5 * (1.1 - away / reach) - (0.12 * away * away) / reach;
    const light = [offX / reach * 0.7, 0.8, offZ / reach * 0.7];
    const tint = vary(WHITE, random, 0.16).map((part) => { return part * shade * (0.82 + 0.3 * smoothStep(-0.1, 0.25, up / reach)); });
    const size = reach * (0.72 + 0.5 * random());
    if (card % 5 < 3) {
      // The twigs point outward and lift a little.
      addSpriteCard(heap, [middle[0] + offX, middle[1] + up, middle[2] + offZ], size * 1.15, size * 1.15, Math.atan2(-offX, -offZ), 0.72 + 0.2 * random(), LEAVES.pine, { colour: tint, kind: 0, sway: 0.3 }, light);
    } else {
      addSpriteCard(heap, [middle[0] + offX, middle[1] + up * 0.6, middle[2] + offZ], size * 1.1, size * 0.7, random() * 6.3, 0.12, LEAVES.pine, { colour: tint, kind: 0, sway: 0.3 }, light);
    }
  }
}

// A flat old pine. `options`: { tall, reach (half its width), lean ([x, z] at its
// top), pads (how many cushions), cards (in each), thick }.
export function addPine(builder, sector, place, options) {
  const { random } = builder;
  const { tall, reach, lean = [0, 0], pads = 8, thick = 0.05, cards: most = 16 } = options;
  const cards = builder.count(most, 0.75, 0.45);
  const wood = builder.solid(sector);
  const look = { colour: vary(BARK, random, 0.1), kind: KIND.bark, moss: 0.4 };
  const bow = [(random() - 0.5) * tall * 0.3, (random() - 0.5) * tall * 0.3];
  const line = curve([
    [place[0], place[1] - 0.5, place[2], tall * thick * 1.5],
    [place[0] + lean[0] * 0.2 + bow[0], place[1] + tall * 0.36, place[2] + lean[1] * 0.2 + bow[1], tall * thick],
    [place[0] + lean[0] * 0.65 - bow[0] * 0.5, place[1] + tall * 0.7, place[2] + lean[1] * 0.65 - bow[1] * 0.5, tall * thick * 0.72],
    [place[0] + lean[0], place[1] + tall * 0.95, place[2] + lean[1], tall * thick * 0.3],
  ], builder.share(3, 2, 2));
  addStem(wood, line, builder.count(8, 0.75, 0.5), look);
  for (let pad = 0; pad < pads; pad += 1) {
    const angle = pad * 2.4 + random();
    // Some cushions hang low and far out, others sit high near the stem.
    const lift = (pad * 0.618 + 0.3) % 1;
    const out = reach * (0.92 - 0.6 * lift) * (0.7 + 0.4 * random());
    const share = 0.5 + 0.48 * lift;
    const from = line[Math.min(line.length - 1, Math.floor(share * (line.length - 1) * 0.94))];
    const middle = [from[0] + Math.cos(angle) * out, place[1] + tall * (0.56 + 0.44 * lift), from[2] + Math.sin(angle) * out];
    // On slow devices only every other cushion shows its branch.
    if (pad % builder.share(1, 2, 2) === 0) {
      addStem(wood, [from, [(from[0] + middle[0]) / 2, (from[1] + middle[1]) / 2 - tall * 0.03, (from[2] + middle[2]) / 2, tall * thick * 0.34], [middle[0], middle[1] - 0.1, middle[2], tall * thick * 0.12]], builder.count(5, 0.7, 0.4), look);
    }
    addPad(builder, sector, middle, reach * (0.34 + 0.2 * random()), cards, 0.86 + 0.24 * random());
  }
  builder.crown(place[0] + lean[0], place[1] + tall, place[2] + lean[1], reach);
}

// A blossom tree with an upright, airy crown. `options`: { tall, tone ("pink" or
// "orange"), wide (half the crown's width), cards, tint (what the picture's
// colours are multiplied with) }.
export function addBlossom(builder, sector, place, options) {
  const { random } = builder;
  const { tall, tone, wide = tall * 0.3, cards: most = 64, tint: dye = [1, 1, 1] } = options;
  const cards = builder.count(most * 1.5, 0.7, 0.42);
  const wood = builder.solid(sector);
  const look = { colour: [118, 86, 72], kind: KIND.bark, moss: 0.12 };
  const crownFoot = place[1] + tall * 0.3;
  const middle = [place[0], place[1] + tall * 0.66, place[2]];
  addStem(wood, [[place[0], place[1] - 0.3, place[2], tall * 0.035], [place[0] + tall * 0.02, place[1] + tall * 0.2, place[2] - tall * 0.02, tall * 0.026], [place[0], crownFoot, place[2], tall * 0.021], [place[0], place[1] + tall * 0.85, place[2], tall * 0.006]], 6, look);
  const branches = builder.count(7, 0.9, 0.6);
  for (let branch = 0; branch < branches; branch += 1) {
    const angle = branch * 2.4;
    const out = wide * (0.5 + 0.35 * random());
    const end = [place[0] + Math.cos(angle) * out, place[1] + tall * (0.5 + 0.4 * random()), place[2] + Math.sin(angle) * out];
    addStem(wood, [[place[0], place[1] + tall * (0.2 + 0.03 * branch), place[2], tall * 0.014], [place[0] + Math.cos(angle) * out * 0.55, (place[1] + tall * 0.27 + end[1]) / 2, place[2] + Math.sin(angle) * out * 0.55, tall * 0.009], [end[0], end[1], end[2], tall * 0.003]], 4, look);
  }
  const heap = builder.leaf(sector);
  for (let card = 0; card < cards; card += 1) {
    const angle = random() * Math.PI * 2;
    const height = random() * 2 - 1;
    // An egg, wider below its middle, never quite even.
    const round = Math.sqrt(Math.max(0.05, 1 - height * height)) * (1 - 0.24 * height) * (0.45 + 0.55 * Math.sqrt(random()));
    const off = [Math.cos(angle) * round * wide, height * tall * 0.33, Math.sin(angle) * round * wide];
    const size = tall * (0.13 + 0.085 * random());
    const light = [off[0] / wide * 0.8, 0.45 + height * 0.5, off[2] / wide * 0.8];
    const tint = vary(WHITE, random, 0.13).map((part, index) => { return part * dye[index] * (0.84 + 0.2 * height + 0.12 * round); });
    addSpriteCard(heap, [middle[0] + off[0], middle[1] + off[1], middle[2] + off[2]], size, size * 1.1, random() * 6.3, 0.1 + 0.35 * random(), LEAVES[tone], { colour: tint, kind: 0, sway: 0.34 }, light);
  }
  builder.crown(place[0], place[1] + tall, place[2], wide * 0.95);
}

// Ivy that hangs down from an edge between two places. `long` is how far, `out`
// the way out of the wall. `options`: { share (how much of the edge has some),
// cell, shade }.
export function addCurtain(builder, sector, from, to, long, out, options = {}) {
  const { random } = builder;
  const { share = 0.8, cell = LEAVES.ivy, shade = 1, wide = 1.7 } = options;
  const heap = builder.leaf(sector);
  const span = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const count = Math.max(1, Math.round((span / wide) * 1.35 * builder.share(1, 0.85, 0.6)));
  const way = [(to[0] - from[0]) / span, (to[1] - from[1]) / span, (to[2] - from[2]) / span];
  for (let card = 0; card < count; card += 1) {
    if (random() > share) {
      continue;
    }
    const at = ((card + random()) / count) * span;
    const reach = long * (0.45 + 0.75 * random());
    const half = wide * (0.55 + 0.3 * random());
    const off = 0.06 + 0.22 * random();
    const swing = (random() - 0.5) * 0.7;
    const middle = [from[0] + way[0] * at + out[0] * off, from[1] + way[1] * at - reach / 2 + 0.14, from[2] + way[2] * at + out[2] * off];
    addCard(heap, middle, [(way[0] + out[0] * swing) * half, way[1] * half, (way[2] + out[2] * swing) * half], [out[0] * 0.05, reach / 2, out[2] * 0.05], cell, { colour: vary(WHITE, random, 0.18).map((part) => { return part * shade; }), kind: 0, sway: 0.04 }, [out[0], 0.45, out[2]], 5);
  }
}

// Leaves flat on a wall. The wall is a frame's face at z `out`, between `from`
// and `to` ([x, y]); `share` is how much of it they cover.
export function addWallIvy(builder, sector, frame, from, to, out, share, shade = 1) {
  const { random } = builder;
  const heap = builder.leaf(sector);
  const size = builder.share(1.9, 2.2, 3);
  const area = (to[0] - from[0]) * (to[1] - from[1]);
  const count = Math.round((area / (size * size)) * share * 1.7);
  const light = frame.way(0, 0.35, 1);
  for (let card = 0; card < count; card += 1) {
    const half = size * (0.45 + 0.3 * random());
    const across = from[0] + half * 0.7 + random() * Math.max(0, to[0] - from[0] - half * 1.4);
    const up = from[1] + half * 0.7 + random() * Math.max(0, to[1] - from[1] - half * 1.4);
    const swing = (random() - 0.5) * 0.24;
    // Each lies a little askew, so that no straight edges show between them.
    const roll = (random() - 0.5) * 1.5;
    addCard(heap, frame.at(across, up, out + 0.08 + 0.18 * random()), frame.way(half * Math.cos(roll), half * Math.sin(roll), half * swing), frame.way(-half * 1.1 * Math.sin(roll), half * 1.1 * Math.cos(roll), half * 0.1), LEAVES.wall, { colour: vary(WHITE, random, 0.2).map((part) => { return part * shade; }), kind: 0, sway: 0.03 }, light);
  }
}

// A round bush or a heap of leaves. `size` is half its width.
export function addBush(builder, sector, place, size, cell, options = {}) {
  const { random } = builder;
  const { squash = 0.75, cards = 12, shade = 1, spread = 1 } = options;
  const heap = builder.leaf(sector);
  const count = builder.count(cards, 0.75, 0.5);
  for (let card = 0; card < count; card += 1) {
    const angle = card * 2.4 + random();
    const height = Math.pow(random(), 0.8);
    const out = Math.sqrt(1 - height * height * 0.8) * (0.35 + 0.4 * random()) * spread;
    const off = [Math.cos(angle) * out * size, height * size * squash, Math.sin(angle) * out * size];
    const wide = size * (0.95 + 0.4 * random());
    addSpriteCard(heap, [place[0] + off[0], place[1] + off[1] - size * 0.02, place[2] + off[2]], wide, wide * 0.95, angle + Math.PI / 2 + (random() - 0.5), 0.1 + 0.5 * height, cell, { colour: vary(WHITE, random, 0.14).map((part) => { return part * shade * (0.72 + 0.36 * height); }), kind: 0, sway: 0.16 }, [off[0] / size, 0.5 + height * 0.6, off[2] / size], 0.3);
  }
}

// A plant of a few upright cards that cross: ferns, teal plants, grass.
export function addTuft(builder, sector, place, tall, cell, cards = 3, shade = 1) {
  const { random } = builder;
  const heap = builder.leaf(sector);
  const start = random() * 3;
  for (let card = 0; card < cards; card += 1) {
    const wide = tall * (0.9 + 0.25 * random());
    addSpriteCard(heap, [place[0], place[1] + tall * 0.44, place[2]], wide, tall, start + (card / cards) * Math.PI, 0.06 * random(), cell, { colour: vary(WHITE, random, 0.16).map((part) => { return part * shade; }), kind: 0, sway: 0.4 }, [0.1, 0.95, 0.1], 0);
  }
}

// A torn stump: a wide foot with roots, and splinters of uneven height.
export function addStump(builder, sector, place, tall, thick, lean = [0, 0], colour = [92, 78, 68]) {
  const { random } = builder;
  const heap = builder.solid(sector);
  const look = { colour: vary(colour, random, 0.12), kind: KIND.bark, moss: 0.42 };
  const sides = builder.count(9, 0.8, 0.6);
  for (let splinter = 0; splinter < 5; splinter += 1) {
    const angle = splinter * 1.3 + random();
    const high = tall * (0.45 + 0.55 * random());
    const off = [Math.cos(angle) * thick * 0.42, Math.sin(angle) * thick * 0.42];
    addStem(heap, [
      [place[0] + off[0] * 1.5, place[1] - 0.6, place[2] + off[1] * 1.5, thick * 0.78],
      [place[0] + off[0] + lean[0] * 0.4, place[1] + high * 0.45, place[2] + off[1] + lean[1] * 0.4, thick * 0.52],
      [place[0] + off[0] * 1.2 + lean[0] * 0.8, place[1] + high * 0.8, place[2] + off[1] * 1.2 + lean[1] * 0.8, thick * 0.27],
      [place[0] + off[0] * 1.7 + lean[0], place[1] + high, place[2] + off[1] * 1.7 + lean[1], thick * 0.05],
    ], sides, look, 0.5);
  }
  for (let root = 0; root < 5; root += 1) {
    const angle = root * 1.26 + random();
    const long = thick * (1.8 + 1.5 * random());
    addStem(heap, [[place[0], place[1] + thick * 0.6, place[2], thick * 0.4], [place[0] + Math.cos(angle) * long * 0.55, place[1] + thick * 0.2, place[2] + Math.sin(angle) * long * 0.55, thick * 0.26], [place[0] + Math.cos(angle) * long, place[1] - thick * 0.5, place[2] + Math.sin(angle) * long, thick * 0.1]], builder.count(6, 0.8, 0.6), look, 0.4);
  }
}

// A great trunk or root along points of [x, y, z, radius].
export function addTrunk(builder, sector, points, moss = 0.45) {
  addStem(builder.solid(sector), curve(points, builder.count(5, 0.8, 0.6)), builder.count(14, 0.75, 0.5), { colour: vary(BARK, builder.random, 0.08), kind: KIND.bark, moss }, 0.55);
}

/* ------------------------------------------------------------------ */
/* What grows wild                                                      */
/* ------------------------------------------------------------------ */

// Strews plants over the banks, the garden and the tops of the cliffs. `restAt`
// gives the top of what is built there; nothing grows on or in that.
export function strewPlants(builder, restAt) {
  const { random } = builder;
  // Whether something is built at a place.
  function isTaken(pointX, pointZ, height) {
    return restAt(pointX, pointZ) > height + 0.15;
  }
  const teal = builder.count(150, 0.7, 0.3);
  for (let plant = 0; plant < teal; plant += 1) {
    // Along the edge of the water, in twos and threes.
    const knot = Math.floor(plant / 3);
    const pointX = -21 + ((knot * 17.3) % 50) + (random() - 0.5) * 2.4;
    const pointZ = 19 - ((knot * 29.9) % 62) + (random() - 0.5) * 2.4;
    const shore = shoreAt(pointX, pointZ);
    const height = heightAt(pointX, pointZ);
    if (shore < -1.6 || shore > 3 || height < WATER - 0.5 || isTaken(pointX, pointZ, height)) {
      continue;
    }
    if (Math.hypot(pointX, pointZ) < 5.6) {
      continue;
    }
    addTuft(builder, "pond", [pointX, Math.max(height, WATER - 0.3), pointZ], 0.7 + 0.6 * random(), LEAVES.teal, 3);
  }
  const wild = builder.count(2600, 0.62, 0.18);
  for (let plant = 0; plant < wild; plant += 1) {
    const pointX = -54 + random() * 92;
    const pointZ = -84 + random() * 104;
    const height = heightAt(pointX, pointZ);
    if (shoreAt(pointX, pointZ) < 0.5 || height < 0.2 || height > 7.6 || valleyAt(pointX, pointZ).out < 0 || isTaken(pointX, pointZ, height)) {
      continue;
    }
    if (Math.abs(heightAt(pointX + 0.7, pointZ) - height) > 0.9 || builder.isOnPath(pointX, pointZ) || Math.hypot(pointX, pointZ) < 3.4) {
      continue;
    }
    let sector = "garden";
    if (pointZ > -30) {
      sector = "pond";
    }
    const place = [pointX, height - 0.05, pointZ];
    const kind = random();
    if (kind < 0.83) {
      addTuft(builder, sector, place, 0.35 + 0.4 * random(), LEAVES.grass, 2);
    } else if (kind < 0.90) {
      addTuft(builder, sector, place, 0.6 + 0.7 * random(), LEAVES.fern, 3);
    } else if (kind < 0.94) {
      addSpriteCard(builder.leaf(sector), [pointX, height + 0.09, pointZ], 1.8, 1.8, random() * 6, 1, LEAVES.daisies, { colour: WHITE, kind: 0 }, [0, 1, 0]);
    } else if (kind < 0.97) {
      addBush(builder, sector, place, 0.45 + 0.6 * random(), LEAVES.blue, { cards: 8 });
    } else {
      addBush(builder, sector, place, 0.45 + 0.7 * random(), LEAVES.lilac, { cards: 8 });
    }
  }
}
