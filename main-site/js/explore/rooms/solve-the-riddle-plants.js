// Explore: what grows in the flooded rooms: reeds, the crooked tree, moss that
// hangs from every ledge, black stumps, and dead branches in the water.

// Tufts of reeds. Each of `tufts` is { at: [x, y, z], reach, count, high, tint }.
export function growReeds(shapes, random, tufts, { share, parts }) {
  for (const { at, reach, count, high, wide = 0.045, tint } of tufts) {
    const blades = Math.max(3, Math.round(count * share));
    for (let number = 0; number < blades; number += 1) {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * reach;
      const tall = high * (0.45 + random() * 0.65);
      const lean = tall * (0.08 + random() ** 2 * 0.55);
      const turn = angle + (random() - 0.5) * 1.6;
      const shade = 0.6 + random() * 0.65;
      const dry = random() * 0.35;
      const colour = [tint[0] * shade * (1 + dry), tint[1] * shade, tint[2] * shade * (1 - dry)];
      // Fewer blades are a little wider, so that a tuft stays as full.
      shapes.blade([at[0] + Math.cos(angle) * away, at[1], at[2] + Math.sin(angle) * away], tall, wide * (0.7 + random() * 0.6) * (1.6 - share * 0.6), [Math.cos(turn) * lean, Math.sin(turn) * lean], colour, parts);
    }
  }
}

// A place moved along a way by a share of it.
function added(place, way, share) {
  return [place[0] + way[0] * share, place[1] + way[1] * share, place[2] + way[2] * share];
}

// The same way, 1 long.
function straightened(way) {
  const long = Math.hypot(...way);
  return way.map((part) => { return part / long; });
}

const BARK = { kind: 2, tint: [0.5, 0.27, 0.15], grime: 0.3, metres: 0.9 };

// A crooked tree with bunches of leaves at the ends of its twigs. `trunk` is
// its line, [x, y, z, radius] from the root up; `crowns` are the ways its main
// branches go: { from (which point of the trunk), way, long, thick }.
export function growTree(shapes, random, { trunk, crowns, depth, bunch, leafLong, tint }) {
  shapes.limb(trunk, 9, BARK);
  // Roots, half in the moss.
  const [foot] = trunk;
  for (let root = 0; root < 7; root += 1) {
    const angle = root * 0.9 + random() * 0.5;
    const long = 0.7 + random() * 1.1;
    shapes.limb([[foot[0], foot[1] + 0.45, foot[2], foot[3] * 0.55], [foot[0] + Math.cos(angle) * long * 0.45, foot[1] + 0.16, foot[2] + Math.sin(angle) * long * 0.45, foot[3] * 0.4], [foot[0] + Math.cos(angle + 0.25) * long, foot[1] - 0.25, foot[2] + Math.sin(angle + 0.25) * long, 0.03]], 5, BARK);
  }

  // Leaves along a twig from `start` to `place`.
  function leaves(start, place, way) {
    for (let number = 0; number < bunch; number += 1) {
      const share = 0.15 + random() * 0.85;
      const from = [0, 1, 2].map((axis) => { return start[axis] + (place[axis] - start[axis]) * share; });
      const angle = random() * Math.PI * 2;
      const point = straightened([Math.cos(angle) * 0.85 + way[0] * 0.7, 0.35 + random() * 0.75 + way[1] * 0.4, Math.sin(angle) * 0.85 + way[2] * 0.7]);
      const long = leafLong * (0.65 + random() * 0.6);
      const aside = straightened([-point[2], (random() - 0.5) * 0.7, point[0]]);
      const shade = 0.55 + random() * 0.85;
      const yellow = random() * 0.5;
      shapes.leaf(from, point.map((part) => { return part * long; }), aside.map((part) => { return part * long * 0.2; }), [tint[0] * shade * (1 + yellow), tint[1] * shade * (1 + yellow * 0.25), tint[2] * shade]);
    }
  }

  function branch(place, way, long, thick, left) {
    const bend = straightened([way[0] + (random() - 0.5) * 0.75, way[1] + (random() - 0.35) * 0.6, way[2] + (random() - 0.5) * 0.75]);
    const middle = added(place, way, long * 0.5);
    const end = added(middle, bend, long * 0.55);
    let sides = 4;
    if (left > 2) {
      sides = 6;
    }
    shapes.limb([[...place, thick], [...middle, thick * 0.78], [...end, thick * 0.55]], sides, BARK);
    if (left <= 1) {
      leaves(middle, end, bend);
    }
    if (left === 2) {
      leaves(place, middle, way);
    }
    if (left === 0) {
      return;
    }
    let children = 2;
    if (random() < 0.62) {
      children = 3;
    }
    for (let child = 0; child < children; child += 1) {
      const angle = random() * Math.PI * 2;
      const spread = 0.55 + random() * 0.5;
      const next = straightened([bend[0] + Math.cos(angle) * spread, bend[1] * 0.85 + 0.2 + (random() - 0.4) * 0.5, bend[2] + Math.sin(angle) * spread]);
      let from = end;
      if (child === 2) {
        from = middle;
      }
      branch(from, next, long * (0.66 + random() * 0.18), thick * 0.56, left - 1);
    }
  }
  for (const { from, way, long, thick } of crowns) {
    branch(trunk[from].slice(0, 3), straightened(way), long, thick, depth);
  }
}

// Moss hanging from an edge: `line` is { from: [x, y, z], to: [x, y, z] }, and
// long how far it reaches down at most. Three sheets behind each other, each
// with another piece of the picture, so that it isn't flat from close by.
export function hangMoss(cards, random, { from, to, long, tint = [1, 1, 1], share = 0.6, layers = 3 }) {
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const wide = Math.hypot(...way);
  const aside = [way[2] / wide, -way[0] / wide];
  const pieces = Math.max(1, Math.round(wide / 1.25));
  for (let layer = 0; layer < layers; layer += 1) {
    for (let piece = 0; piece < pieces; piece += 1) {
      if (random() > share) {
        continue;
      }
      const start = (piece + random() * 0.4 - 0.1) / pieces;
      const end = start + (0.8 + random() * 0.55) / pieces;
      const off = (layer - (layers - 1) / 2) * 0.11 + (random() - 0.5) * 0.1;
      const high = long * (0.35 + random() ** 1.6 * 0.75);
      const swing = (random() - 0.5) * 0.3;
      const place = (along, down, out) => {
        return [from[0] + way[0] * along + aside[0] * out, from[1] + way[1] * along - down, from[2] + way[2] * along + aside[1] * out];
      };
      const left = 0.01 + random() * 0.14;
      const right = left + 0.24 + random() * 0.09;
      const top = 1 - Math.floor(random() * 4) * 0.25 - 0.003;
      const shade = 0.55 + random() * 0.8;
      // The picture is a loud yellow-green; the real moss is a dull olive.
      const colour = [tint[0] * shade * 0.82, tint[1] * shade * 0.86, tint[2] * shade * 1.5, 0];
      cards.add([place(start, high, off + swing), place(end, high, off - swing), place(end, 0, off * 0.4), place(start, 0, off * 0.4)], [[left, top - 0.242], [right, top - 0.242], [right, top], [left, top]], colour, [4, 0.8]);
    }
  }
}

// Black pointed stumps, as the roots of swamp trees push up.
export function raiseStumps(shapes, random, places) {
  for (const [x, y, z, high] of places) {
    const lean = (random() - 0.5) * 0.25;
    shapes.limb([[x, y - 0.4, z, 0.13 * high + 0.05], [x + lean * 0.3, y + high * 0.45, z, 0.075 * high + 0.03], [x + lean, y + high, z + lean * 0.5, 0.012]], 6, { kind: 2, tint: [0.2, 0.2, 0.16], metres: 0.7, grime: 1 });
  }
}

// Dead branches lying half in the water. Each is [x, y, z, turn, long].
export function layDeadwood(shapes, random, places) {
  for (const [x, y, z, turn, long] of places) {
    const line = Array.from({ length: 6 }, (unused, index) => {
      const share = index / 5;
      return [x + Math.cos(turn) * long * share + (random() - 0.5) * 0.16, y + 0.07 + Math.sin(share * 5) * 0.09 + random() * 0.05, z + Math.sin(turn) * long * share + (random() - 0.5) * 0.16, 0.055 * (1.25 - share)];
    });
    shapes.limb(line, 5, BARK);
    for (let twig = 1; twig < 5; twig += 1) {
      const [startX, startY, startZ, thick] = line[twig];
      const way = turn + (random() - 0.5) * 2.6;
      const reach = long * (0.12 + random() * 0.2);
      shapes.limb([[startX, startY, startZ, thick * 0.6], [startX + Math.cos(way) * reach, startY + random() * 0.3, startZ + Math.sin(way) * reach, 0.008]], 4, BARK);
    }
  }
}
