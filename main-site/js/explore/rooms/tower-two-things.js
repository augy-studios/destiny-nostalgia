// Explore: small things that stand in many places of the Tower of Destiny 2: round
// floors and walls, stairs, crates, seats, tables, plants, tubes of light and racks.
import { PAINTS, look } from "./tower-two-paints.js";
import { KINDS } from "./tower-two-shades.js";
import { add, chanceAt } from "./tower-two-welder.js";

// A flat ring or part of one, lying on the floor or as a ceiling.
export function flatRing(w, [x, y, z], inner, outer, from, to, sides, paint) {
  for (let index = 0; index < sides; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const angle = from + ((to - from) * step) / sides;
      return [Math.cos(angle), Math.sin(angle)];
    });
    const at = (way, radius) => {
      return [x + way[0] * radius, y, z + way[1] * radius];
    };
    const places = [at(one, inner), at(one, outer), at(two, outer), at(two, inner)];
    w.quad(...places, paint, places.map((place) => {
      return [place[0], place[2]];
    }));
  }
}

// A wall turned round an upright line, from a list of [radius, height].
export function roundWall(w, [x, z], profile, from, to, sides, paint, options = {}) {
  w.skin(profile.map(([radius, y]) => {
    const line = [];
    for (let index = 0; index <= sides; index += 1) {
      const angle = from + ((to - from) * index) / sides;
      line.push([x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius]);
    }
    return line;
  }), paint, { sharp: 0.6, ...options });
}

// A flat floor or ceiling from strips: each row is [x, back, front].
export function floorOf(w, rows, y, paint) {
  for (let index = 0; index < rows.length - 1; index += 1) {
    const [x, back, front] = rows[index];
    const [nextX, nextBack, nextFront] = rows[index + 1];
    const places = [[x, y, front], [nextX, y, nextFront], [nextX, y, nextBack], [x, y, back]];
    w.quad(...places, paint, places.map((place) => {
      return [place[0], place[2]];
    }));
  }
}

// A flat square floor.
export function slab(w, left, right, back, front, y, paint) {
  floorOf(w, [[left, back, front], [right, back, front]], y, paint);
}

// Stairs from one place to another, `wide` metres wide. Their underside is left out.
// `side` paints their sides, which reach down to the height `foot`.
export function stairs(w, from, to, wide, count, paint, side = null, foot = null) {
  const way = [to[0] - from[0], 0, to[2] - from[2]];
  const run = Math.hypot(way[0], way[2]) / count;
  const along = [way[0] / (run * count), 0, way[2] / (run * count)];
  const across = [-along[2], 0, along[0]];
  const rise = (to[1] - from[1]) / count;
  const at = (far, high, aside) => {
    return add(add([from[0], from[1] + high, from[2]], along, far), across, aside);
  };
  const half = wide / 2;
  for (let step = 0; step < count; step += 1) {
    const low = step * rise;
    const high = low + rise;
    let tread = high;
    if (rise < 0) {
      tread = low;
    }
    const near = step * run;
    w.quad(at(near, tread, -half), at(near + run, tread, -half), at(near + run, tread, half), at(near, tread, half), paint);
    let riser = near;
    if (rise < 0) {
      riser = near + run;
    }
    w.quad(at(riser, low, -half), at(riser, low, half), at(riser, high, half), at(riser, high, -half), paint);
    if (side !== null) {
      let deep = Math.min(low, high) - 0.5;
      if (foot !== null) {
        deep = foot - from[1];
      }
      for (const edge of [-half, half]) {
        w.quad(at(near, deep, edge), at(near + run, deep, edge), at(near + run, tread, edge), at(near, tread, edge), side);
      }
    }
  }
}

// A crate with a frame round its lid.
export function crate(w, [x, y, z], [wide, high, long], paint, turn = 0) {
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, high / 2, 0], [wide, high, long], paint, "bottom");
    const edge = { ...paint, colour: paint.colour.map((value) => {
      return value * 0.7;
    }) };
    for (const level of [0.09, high - 0.05]) {
      w.box([0, level, 0], [wide + 0.06, 0.08, long + 0.06], edge, "bottom");
    }
  });
}

// A long soft seat with a back. `way` is where one looks when sitting.
export function sofa(w, [x, y, z], way, wide, paint) {
  const angle = Math.atan2(way[0], way[1]);
  w.within([x, y, z], [Math.cos(angle), 0, -Math.sin(angle)], [0, 1, 0], [Math.sin(angle), 0, Math.cos(angle)], () => {
    w.box([0, 0.24, 0], [wide, 0.42, 0.9], paint, "bottom");
    w.box([0, 0.62, -0.38], [wide, 0.52, 0.24], paint, "bottom");
    for (const side of [-1, 1]) {
      w.box([side * (wide / 2 - 0.1), 0.42, 0.02], [0.2, 0.46, 0.86], paint, "bottom");
    }
  });
}

// A table on four legs.
export function table(w, [x, y, z], [wide, high, long], paint, turn = 0) {
  w.within([x, y, z], [Math.cos(turn), 0, Math.sin(turn)], [0, 1, 0], [-Math.sin(turn), 0, Math.cos(turn)], () => {
    w.box([0, high - 0.04, 0], [wide, 0.08, long], paint);
    for (const [one, two] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      w.box([one * (wide / 2 - 0.08), high / 2 - 0.04, two * (long / 2 - 0.08)], [0.08, high - 0.08, 0.08], paint, "top bottom");
    }
  });
}

// A bush of ferns: leaf cards that bow outwards from the middle.
export function fern(w, [x, y, z], size, paint, seed, count = null) {
  let cards = count;
  if (cards === null) {
    cards = [8, 13, 20][w.detail];
  }
  const frond = { ...paint, kind: KINDS.frond };
  for (let index = 0; index < cards; index += 1) {
    const angle = (index / cards) * Math.PI * 2 + chanceAt(index, seed, 1) * 0.9;
    const reach = size * (0.55 + chanceAt(index, seed, 2) * 0.6);
    const lift = size * (0.35 + chanceAt(index, seed, 3) * 0.75);
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const side = [-way[2], 0, way[0]];
    // Each frond rises, bows over and hangs at its tip, widest a third of the way out.
    const rows = [[0.04, 0, 0.5], [0.34, 0.8, 1], [0.7, 1, 0.8], [1, 0.62, 0.12]].map(([out, high, wide]) => {
      const middle = add([x, y + lift * high, z], way, reach * out);
      return [-1, 1].map((edge) => {
        return add(middle, side, edge * wide * size * 0.13);
      });
    });
    for (let row = 0; row < rows.length - 1; row += 1) {
      const [near, next] = [row, row + 1].map((step) => {
        return (step * reach * 5) / size + index;
      });
      w.quad(rows[row][0], rows[row][1], rows[row + 1][1], rows[row + 1][0], frond, [[-1, near], [1, near], [1, next], [-1, next]]);
    }
  }
}

// Ivy over an upright face: a mat that hangs from a line, `high` metres at its longest,
// and stands off the wall by `out`. `step` is how wide each piece of it is.
export function ivy(w, from, to, high, out, paint, seed, step = 2.4) {
  const way = add(to, from, -1);
  const length = Math.hypot(way[0], way[1], way[2]);
  const count = Math.max(1, Math.round((length / Math.max(step, 1.8)) * [0.5, 0.8, 1][w.detail]));
  const mat = { ...paint, kind: KINDS.ivy };
  const start = seed * 7.3;
  const at = (index, down, far) => {
    return add(add(add(from, way, index / count), [0, -down, 0]), out, far);
  };
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [index, index + 1].map((value) => {
      return start + (value * length) / count;
    });
    const [near, next] = [index, index + 1].map((value) => {
      return 0.12 + 0.16 * chanceAt(value, seed, 6);
    });
    w.quad(at(index, high, 0.05), at(index + 1, high, 0.05), at(index + 1, high * 0.3, next), at(index, high * 0.3, near), mat, [[one, 0], [two, 0], [two, 0.7], [one, 0.7]]);
    w.quad(at(index, high * 0.3, near), at(index + 1, high * 0.3, next), at(index + 1, -0.1, 0.02), at(index, -0.1, 0.02), mat, [[one, 0.7], [two, 0.7], [two, 1], [one, 1]]);
  }
}

// A tube of light in a holder, for a wall or a ceiling. Gives its shine for the flares.
export function tube(w, from, to, colour, strength = 0.7, thick = 0.09) {
  w.bar(from, to, thick, thick, look("lamp", colour, strength), { hasEnds: true });
  return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, 1.1, ...colour, strength * 0.4];
}

// An open rack along a wall with things on every board. `way` is where its front looks.
export function rack(w, [x, y, z], way, [wide, high], seed, open = 0.1) {
  const angle = Math.atan2(way[0], way[1]);
  const steel = PAINTS.black(open);
  w.within([x, y, z], [Math.cos(angle), 0, -Math.sin(angle)], [0, 1, 0], [Math.sin(angle), 0, Math.cos(angle)], () => {
    const boards = Math.max(2, Math.round(high / 0.62));
    for (const side of [-1, 1]) {
      w.box([side * wide * 0.5, high / 2, 0], [0.08, high, 0.6], steel, "bottom");
    }
    for (let board = 0; board < boards; board += 1) {
      const level = 0.12 + (board * (high - 0.1)) / boards;
      w.box([0, level, 0], [wide - 0.08, 0.05, 0.56], steel);
      const count = Math.round(wide * [1.2, 2, 2.6][w.detail]);
      for (let thing = 0; thing < count; thing += 1) {
        const key = chanceAt(thing, board, seed);
        if (key < 0.2) {
          continue;
        }
        const size = [0.16 + 0.26 * chanceAt(thing, board, seed + 1), 0.12 + 0.3 * chanceAt(thing, board, seed + 2), 0.24 + 0.2 * key];
        const paints = [PAINTS.steel(open), PAINTS.dark(open), PAINTS.wood(open), look("steel", [0.52, 0.3, 0.16], open), look("steel", [0.3, 0.36, 0.3], open)];
        let paint = paints[Math.floor(key * 4.99)];
        if (key > 0.93) {
          paint = look("lamp", [1, 0.6, 0.26], 0.4);
        }
        w.box([-wide / 2 + ((thing + 0.5) * wide) / count, level + 0.025 + size[1] / 2, (chanceAt(thing, board, seed + 3) - 0.5) * 0.1], size, paint, "bottom");
      }
    }
  });
}
