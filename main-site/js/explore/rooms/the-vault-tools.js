// Explore: what the builders of the Hall of Two Souls share: places counted from
// a bay's own direction, boulders with folds between their lumps, slabs of split
// rock, square bars, ivy, grass and the black growth. Every surface goes into a
// shaper of the game's (play/the-vault-scene-shapes.js); its looks may also have
// the kinds that only Explore knows (KINDS here, painted in the-vault-light.js).
import { add, around, bend } from "../../play/the-vault-scene-shapes.js";

// What a surface is made of. 0 to 5 are the game's own.
export const KINDS = { veined: 0, bronze: 1, bark: 3, cloth: 4, earth: 5, boulder: 6, plaster: 7, glass: 8, marbleRing: 9, inlay: 10, greenMarble: 11, moss: 12, sand: 13, clean: 14 };

// Turns places counted from the middle of the hall towards `degrees` into places
// of the map: metres to the right as seen from the hall, height, metres out.
export function placer(degrees) {
  const angle = (degrees * Math.PI) / 180;
  const [sine, cosine] = [Math.sin(angle), Math.cos(angle)];
  return (right, height, out) => { return [sine * out - cosine * right, height, cosine * out + sine * right]; };
}

// The way from a place to the middle of the hall, level.
export function inward([x, , z]) {
  const far = Math.max(0.001, Math.hypot(x, z));
  return [-x / far, 0, -z / far];
}

// As many as `share` of a number, but never fewer than `least`.
export function some(count, share, least = 1) {
  return Math.max(least, Math.round(count * share));
}

// `count` + 1 numbers from one value to another.
export function steps(from, to, count) {
  return Array.from({ length: count + 1 }, (unused, step) => { return from + ((to - from) * step) / count; });
}

/* ---- Noise ---- */

// A number from 0 to 1 for a corner of a grid in space.
function cornerValue(x, y, z) {
  const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

// Smooth noise in space, from -1 to 1.
export function spaceNoise(x, y, z) {
  const [left, low, near] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (share) => { return share * share * (3 - 2 * share); };
  const [across, up, deep] = [ease(x - left), ease(y - low), ease(z - near)];
  const between = (first, second, share) => { return first + (second - first) * share; };
  const row = (height, depth) => { return between(cornerValue(left, low + height, near + depth), cornerValue(left + 1, low + height, near + depth), across); };
  return between(between(row(0, 0), row(1, 0), up), between(row(0, 1), row(1, 1), up), deep) * 2 - 1;
}

// How far a place is from the border between two lumps: 0 in a fold, about 1 on
// the round of a lump.
export function lumpAt(x, y, z) {
  const [left, low, near] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let nearest = 9;
  let second = 9;
  for (let column = -1; column <= 1; column += 1) {
    for (let row = -1; row <= 1; row += 1) {
      for (let depth = -1; depth <= 1; depth += 1) {
        const [cellX, cellY, cellZ] = [left + column, low + row, near + depth];
        const away = Math.hypot(
          cellX + 0.15 + cornerValue(cellX, cellY, cellZ) * 0.7 - x,
          cellY + 0.15 + cornerValue(cellX + 31, cellY, cellZ + 7) * 0.7 - y,
          cellZ + 0.15 + cornerValue(cellX, cellY + 17, cellZ + 43) * 0.7 - z,
        );
        if (away < nearest) {
          second = nearest;
          nearest = away;
        } else if (away < second) {
          second = away;
        }
      }
    }
  }
  return Math.min(1, (second - nearest) * 1.9);
}

/* ---- Shapes ---- */

// Darkens the places from `first` on of what a shaper holds: `shares` has a
// number for each of them. The colours are changed when the shape is built.
export function shadeFrom(shaper, first, shares) {
  if (shaper.shades === undefined) {
    shaper.shades = [];
  }
  shaper.shades.push({ first, shares });
}

// Builds the shape of a shaper, with the dark folds that shadeFrom() asked for.
export function finishShape(shaper) {
  const geometry = shaper.build();
  const colours = geometry.getAttribute("aColour");
  let shades = [];
  if (shaper.shades !== undefined) {
    shades = shaper.shades;
  }
  for (const { first, shares } of shades) {
    shares.forEach((share, index) => {
      const point = first + index;
      colours.setXYZ(point, colours.getX(point) * share, colours.getY(point) * share, colours.getZ(point) * share);
    });
  }
  return geometry;
}

// A square bar bent along `places`, laid with its broad side to `facing(place)`.
// `hasBack` is false when its far side lies in a wall, where nobody sees it.
export function bar(shaper, places, wide, deep, look, facing, hasBack = true) {
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]];
  const rows = places.map((place, index) => {
    const before = places[Math.max(0, index - 1)];
    const after = places[Math.min(places.length - 1, index + 1)];
    const ahead = add(after, before, -1);
    const front = facing(place);
    // Square to the way it runs and to where it faces.
    const side = [ahead[1] * front[2] - ahead[2] * front[1], ahead[2] * front[0] - ahead[0] * front[2], ahead[0] * front[1] - ahead[1] * front[0]];
    const long = Math.max(0.0001, Math.hypot(...side));
    return corners.map(([across, forward]) => {
      return add(add(place, side, (across * wide) / 2 / long), front, (forward * deep) / 2);
    });
  });
  for (let edge = 0; edge < 4; edge += 1) {
    // The third one is the back.
    if (edge !== 2 || hasBack) {
      shaper.grid(rows.map((row) => { return [row[edge], row[edge + 1]]; }), look);
    }
  }
}

// Something turned on a lathe that lies down: `axis` is the way it points, and
// profile is [radius, how far along].
export function lyingTurned(shaper, at, axis, profile, look, sides) {
  const long = Math.hypot(...axis);
  const ahead = axis.map((value) => { return value / long; });
  // A level direction square to it, and the third one.
  const level = Math.max(0.0001, Math.hypot(ahead[0], ahead[2]));
  const side = [ahead[2] / level, 0, -ahead[0] / level];
  const over = [ahead[1] * side[2] - ahead[2] * side[1], ahead[2] * side[0] - ahead[0] * side[2], ahead[0] * side[1] - ahead[1] * side[0]];
  shaper.grid(profile.map(([radius, along]) => {
    return Array.from({ length: sides }, (unused, step) => {
      const angle = (step / sides) * Math.PI * 2;
      return add(add(add(at, ahead, along), side, Math.cos(angle) * radius), over, Math.sin(angle) * radius);
    });
  }), look, { isRound: true });
}

// A boulder of large round lumps with deep dark folds between them. `size` is
// half its width, height and depth; `coarse` how many lumps there are; `deep`
// how deep the folds go; `lean` how far its top stands off to one side.
// It is cut by flat planes, so it has broad faces with blunt edges, and dark
// cracks run between its pieces.
export function buildBoulder(shaper, { at, size, look, seed, coarse = 1.5, deep = 0.3, turn = 0, lean = 0, fine = 1 }) {
  const rows = some(26, fine, 9);
  const columns = some(44, fine, 14);
  const first = shaper.pointCount();
  const shares = [];
  const cuts = Array.from({ length: 13 }, (unused, index) => {
    const height = 1 - ((index + 0.5) / 13) * 2;
    const angle = index * 2.4 + cornerValue(index, seed * 10, 3) * 1.3;
    const flat = Math.sqrt(Math.max(0, 1 - height * height));
    return [Math.sin(angle) * flat, height, Math.cos(angle) * flat, 0.74 + cornerValue(index, seed * 10, 8) * 0.30];
  });
  const grid = steps(0, 1, rows).map((share) => {
    const up = (share - 0.5) * Math.PI;
    return Array.from({ length: columns }, (unused, column) => {
      const angle = (column / columns) * Math.PI * 2;
      const [x, y, z] = [Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up)];
      // A tall boulder has more lumps one over the other, not longer ones.
      const upright = Math.min(2.7, Math.max(0.7, size[1] / Math.max(size[0], size[2])));
      const [noiseX, noiseY, noiseZ] = [x * coarse + seed, y * coarse * upright + x * 0.35 + seed * 1.7, z * coarse - seed];
      const bent = spaceNoise(noiseX * 1.3, noiseY * 1.3, noiseZ * 1.3) * 0.42;
      const lump = lumpAt(noiseX + bent, noiseY + bent, noiseZ - bent);
      const small = lumpAt(noiseX * 2.3 + 5, noiseY * 2.3, noiseZ * 2.3);
      const crack = Math.max(0, 1 - lump * 4.6);
      const chip = Math.max(0, 1 - small * 5);
      let face = 1.22;
      for (const [cutX, cutY, cutZ, off] of cuts) {
        face = Math.min(face, off / Math.max(0.2, x * cutX + y * cutY + z * cutZ));
      }
      const push = face + 0.02 + Math.sqrt(lump) * deep * 0.34 + spaceNoise(noiseX * 0.9, noiseY * 0.9, noiseZ * 0.9) * deep * 0.30 - crack * deep * 0.40 - chip * deep * 0.05;
      shares.push((1 - crack * 0.84) * (1 - chip * 0.20));
      const [wide, tall, thick] = [x * push * size[0], y * push * size[1], z * push * size[2]];
      const shift = lean * tall;
      return [at[0] + Math.cos(turn) * (wide + shift) + Math.sin(turn) * thick, at[1] + tall, at[2] - Math.sin(turn) * (wide + shift) + Math.cos(turn) * thick];
    });
  });
  shaper.grid(grid, look, { isRound: true });
  shadeFrom(shaper, first, shares);
}

// A standing slab of split rock: flat rough faces, narrower towards its top.
// `place(right, height, out)` turns its own places into places of the map;
// `outline` is a list of [height, left, right, near, far].
export function buildSlab(shaper, place, outline, { look, seed, rough = 0.16, fine = 1 }) {
  const rows = some(30, fine, 9);
  const across = some(13, fine, 5);
  const deep = some(6, fine, 3);
  const first = shaper.pointCount();
  const shares = [];
  // Round the slab: its near side, its right, its far side and its left.
  const edge = [
    ...steps(0, 1, across).slice(0, -1).map((share) => { return [share, 0]; }), ...steps(0, 1, deep).slice(0, -1).map((share) => { return [1, share]; }),
    ...steps(1, 0, across).slice(0, -1).map((share) => { return [share, 1]; }), ...steps(1, 0, deep).slice(0, -1).map((share) => { return [0, share]; }),
  ];
  const [low, high] = [outline[0][0], outline[outline.length - 1][0]];
  const sizeAt = (height) => {
    let row = 1;
    while (row < outline.length - 1 && outline[row][0] < height) {
      row += 1;
    }
    const share = Math.min(1, Math.max(0, (height - outline[row - 1][0]) / (outline[row][0] - outline[row - 1][0])));
    return outline[row].map((value, index) => { return outline[row - 1][index] + (value - outline[row - 1][index]) * share; });
  };
  const grid = steps(low, high, rows).map((height) => {
    const [, left, right, near, far] = sizeAt(height);
    return edge.map(([share, depth]) => {
      const [x, z] = [left + (right - left) * share, near + (far - near) * depth];
      // Broken in steps, each with a grain of its own.
      const broad = lumpAt(x * 0.45 + seed, height * 0.34, z * 0.45 + seed * 2);
      const small = lumpAt(x * 1.5 - seed, height * 1.3 + 3, z * 1.5);
      const push = (Math.round(spaceNoise(x * 0.7 + seed, height * 0.55, z * 0.7) * 3) / 3) * rough + (0.2 - Math.max(0, 1 - broad * 5)) * rough + (small - 0.4) * rough * 0.5;
      shares.push((1 - Math.max(0, 1 - broad * 5) * 0.75) * (0.82 + 0.18 * small));
      const [middleX, middleZ] = [(left + right) / 2, (near + far) / 2];
      const [awayX, awayZ] = [(x - middleX) / Math.max(0.05, (right - left) / 2), (z - middleZ) / Math.max(0.05, (far - near) / 2)];
      return place(x + awayX * push, height + push * 0.4, z + awayZ * push);
    });
  });
  // The top closes in the middle of its last row.
  const last = grid[grid.length - 1];
  const middle = last.reduce((sum, spot) => { return add(sum, spot, 1 / last.length); }, [0, 0, 0]);
  grid.push(last.map((spot) => { return add(add(middle, [0, 0.08, 0]), add(spot, middle, -1), 0.45); }), last.map(() => { return add(middle, [0, 0.1, 0]); }));
  shares.push(...last.map(() => { return 1; }), ...last.map(() => { return 1; }));
  shaper.grid(grid, look, { isRound: true });
  shadeFrom(shaper, first, shares);
}

// A face of cut rock between two places of a wall. `at(share, height)` is the
// flat wall, `front` the way it faces.
export function buildRockFace(shaper, at, [low, high], front, { look, seed, rough = 0.4, fine = 1, wide = 4 }) {
  const first = shaper.pointCount();
  const shares = [];
  const rows = steps(low, high, some((high - low) * 2.6, fine, 5)).map((height) => {
    return steps(0, 1, some(wide * 2.6, fine, 4)).map((share) => {
      const along = share * wide;
      const broad = lumpAt(along * 0.42 + seed, height * 0.33, seed * 1.3);
      const small = lumpAt(along * 1.3 + seed, height * 1.1, seed * 3.1);
      const push = (0.35 - Math.max(0, 1 - broad * 4.5) * 0.7) * rough + (Math.round(spaceNoise(along * 0.8, height * 0.5, seed) * 3) / 3) * rough * 0.5 + small * rough * 0.22;
      shares.push((1 - Math.max(0, 1 - broad * 5) * 0.45) * (0.88 + 0.12 * small));
      return add(at(share, height), front, push);
    });
  });
  shaper.grid(rows, look);
  shadeFrom(shaper, first, shares);
}

// Pebbles and broken pieces: `spots` are places, `size` the largest of them.
export function buildRubble(shaper, spots, { look, random, size }) {
  for (const spot of spots) {
    const own = size * (0.16 + 0.84 * random() ** 3);
    const turn = random() * Math.PI;
    const columns = 6;
    const rows = [[0.7, -0.3], [1, 0.12], [0.72, 0.5], [0.02, 0.62]].map(([reach, height]) => {
      return Array.from({ length: columns }, (unused, column) => {
        const angle = turn + (column / columns) * Math.PI * 2;
        const far = own * reach * (0.75 + random() * 0.5);
        return [spot[0] + Math.sin(angle) * far * 1.35, spot[1] + height * own * (0.8 + random() * 0.4), spot[2] + Math.cos(angle) * far];
      });
    });
    shaper.grid(rows, look, { isRound: true });
  }
}

/* ---- What grows ---- */

// One rope of ivy that hangs from a place. `greens` are the colours of its
// leaves, from the dark ones to those that catch a lamp.
export function hangRope(shaper, from, long, { random, share, spots }, { greens, loose = 0.26, dense = 11, size = 0.4 }) {
  const sway = random() * 6;
  const places = steps(0, 1, 5).map((down) => {
    return add(from, [Math.sin(down * 4 + sway) * 0.1, -long * down, Math.cos(down * 3 + sway) * 0.1]);
  });
  shaper.tube(places, (part) => { return 0.035 - part * 0.02; }, { colour: [0.10, 0.09, 0.055], kind: KINDS.bark }, { sides: 4 });
  for (let index = 0; index < long * dense * share; index += 1) {
    const down = random();
    const wide = loose * (0.35 + 0.65 * Math.sin(Math.min(1, down * 1.15) * Math.PI));
    spots.leaves.push({
      at: add(from, [Math.sin(down * 4 + sway) * 0.1 + (random() - 0.5) * wide * 2, -long * down, Math.cos(down * 3 + sway) * 0.1 + (random() - 0.5) * wide * 2]),
      size: size * (0.7 + random() * 0.7), turn: [-0.9 + random() * 1.2, random() * 6.3, random() * 6.3], colour: greens[Math.floor(random() ** 1.3 * greens.length)], tile: 0,
    });
  }
}

// Upright tufts of grass. `reach` is how far round the place they stand.
export function plantGrass(at, { count, reach, size, greens }, { random, share, spots }) {
  for (let index = 0; index < count * share; index += 1) {
    const turn = random() * 6.3;
    const far = Math.sqrt(random()) * reach;
    const own = size * (0.65 + random() * 0.7);
    spots.leaves.push({ at: [at[0] + Math.sin(turn) * far, at[1] + own * 0.42, at[2] + Math.cos(turn) * far], size: own, turn: [0, random() * 6.3, (random() - 0.5) * 0.3], colour: greens[index % greens.length], tile: 1 });
  }
}

// A clump of the black growth round a place, `wide` across and `tall` high.
export function growBlack(at, { wide, tall, deep = 0.8, count, size, colour = [0.03, 0.03, 0.027] }, { random, share, spots }) {
  const facing = Math.atan2(-at[0], -at[2]);
  const [sine, cosine] = [Math.sin(facing), Math.cos(facing)];
  for (let index = 0; index < count * share; index += 1) {
    const across = (random() + random() - 1) * wide;
    const forward = random() ** 2 * deep;
    spots.growth.push({
      at: [at[0] + cosine * across + sine * forward, Math.max(0.15, at[1] + (random() + random() - 1) * tall), at[2] - sine * across + cosine * forward],
      size: size * (0.6 + random() * 0.8), turn: [(random() - 0.5) * 0.9, facing + (random() - 0.5) * 1.2, random() * 6.3], colour, tile: 0,
    });
  }
}

// A round of places at one height, for hoops and rows of things.
export function ringOf(middle, radius, count, start = 0) {
  return Array.from({ length: count }, (unused, index) => { return add(middle, around(start + (index * 360) / count, radius)); });
}

// The same soft line as the game's bend(), with fewer pieces where there is
// less to spare.
export function soft(shaper, places, count, fine) {
  return bend(shaper.THREE, places, some(count, fine, 5));
}
