// Explore: what the parts of the Tower of Destiny 2 are put together from: the paints,
// and things that stand in many places, such as walls with openings, arches, sails,
// strings of flags and rails. The smallest ones come from the old Tower, and the
// welder is the one of the Morning Star.
import { fern as oldFern } from "./tower-one-parts.js";
import { signSheet } from "./tower-two-paint.js";
import { KINDS } from "./tower-two-shades.js";
import { add, chanceAt, unitOf } from "./spacewalk-welder.js";

export { crate, flatRing, floorOf, ivy, rack, roundWall, slab, sofa, stairs, table, tube } from "./tower-one-parts.js";

// How something is painted: what it is made of, its colour, and how open it is to the
// sky (1) or how deep indoors (0).
export function look(kind, colour, open = 1) {
  return { kind: KINDS[kind], colour, open };
}

// The paints that are used all over. Each takes how open the place is.
export const PAINTS = {
  concrete: (open = 1) => {
    return look("concrete", [0.51, 0.505, 0.5], open);
  },
  cast: (open = 1) => {
    return look("stone", [0.54, 0.51, 0.48], open);
  },
  shade: (open = 1) => {
    return look("concrete", [0.42, 0.42, 0.43], open);
  },
  court: (open = 1) => {
    return look("court", [0.53, 0.53, 0.535], open);
  },
  cobble: (open = 1) => {
    return look("cobble", [0.41, 0.32, 0.26], open);
  },
  pale: (open = 1) => {
    return look("paving", [0.62, 0.59, 0.54], open);
  },
  tiles: (open = 1) => {
    return look("tiles", [0.5, 0.6, 0.66], open);
  },
  brick: (open = 1) => {
    return look("brick", [0.45, 0.39, 0.33], open);
  },
  plaster: (open = 1) => {
    return look("plaster", [0.64, 0.63, 0.65], open);
  },
  ashlar: (open = 1) => {
    return look("ashlar", [0.6, 0.57, 0.54], open);
  },
  steel: (open = 1) => {
    return look("steel", [0.42, 0.43, 0.46], open);
  },
  dark: (open = 1) => {
    return look("steel", [0.26, 0.27, 0.31], open);
  },
  black: (open = 1) => {
    return look("steel", [0.15, 0.15, 0.18], open);
  },
  orange: (open = 1) => {
    return look("container", [0.76, 0.25, 0.1], open);
  },
  white: (open = 1) => {
    return look("container", [0.72, 0.72, 0.7], open);
  },
  blue: (open = 1) => {
    return look("steel", [0.14, 0.24, 0.56], open);
  },
  rail: (open = 1) => {
    return look("steel", [0.72, 0.2, 0.1], open);
  },
  redSteel: (open = 1) => {
    return look("steel", [0.62, 0.17, 0.14], open);
  },
  yellow: (open = 1) => {
    return look("steel", [0.84, 0.66, 0.13], open);
  },
  sail: (open = 1) => {
    return look("cloth", [0.72, 0.18, 0.09], open);
  },
  wood: (open = 1) => {
    return look("wood", [0.36, 0.25, 0.18], open);
  },
  grate: (open = 1) => {
    return look("grate", [0.4, 0.4, 0.42], open);
  },
  leaf: (open = 1) => {
    return look("leaf", [0.27, 0.37, 0.16], open);
  },
  glass: (open = 1) => {
    return look("glass", [0.2, 0.25, 0.3], open);
  },
};

// A fern as in the old Tower, whose fronds have another number here.
export function fern(w, at, size, paint, seed, count = null) {
  const own = {
    detail: w.detail,
    quad(one, two, three, four, painted, sheet) {
      w.quad(one, two, three, four, { ...painted, kind: KINDS.frond }, sheet);
    },
  };
  oldFern(own, at, size, paint, seed, count);
}

// Everything on an upright plane is placed with (u, v, d): metres along it, up, and out
// of it. Looking along `along`, out is to the right.
export function plane(at, along) {
  const size = Math.hypot(along[0], along[1]);
  const [x, z] = [along[0] / size, along[1] / size];
  return (u, v, d = 0) => {
    return [at[0] + x * u - z * d, at[1] + v, at[2] + z * u + x * d];
  };
}

// A flat piece on a plane from [left, right, low, high].
export function patch(w, on, [left, right, low, high], paint, d = 0) {
  if (right - left < 0.001 || high - low < 0.001) {
    return;
  }
  w.quad(on(left, low, d), on(right, low, d), on(right, high, d), on(left, high, d), paint, [[left, low], [right, low], [right, high], [left, high]]);
}

// A block that sticks out of a plane between the depths `from` and `to`.
export function lump(w, on, [left, right, low, high], from, to, paint) {
  patch(w, on, [left, right, low, high], paint, to);
  w.quad(on(left, high, from), on(left, high, to), on(right, high, to), on(right, high, from), paint);
  w.quad(on(left, low, from), on(right, low, from), on(right, low, to), on(left, low, to), paint);
  w.quad(on(left, low, from), on(left, low, to), on(left, high, to), on(left, high, from), paint);
  w.quad(on(right, low, from), on(right, high, from), on(right, high, to), on(right, low, to), paint);
}

// A wall with openings, each [left, right, low, high]. `deep` gives the openings sides.
export function holed(w, on, [left, right, low, high], holes, paint, { deep = 0, side = paint } = {}) {
  const edges = (first, last, pairs) => {
    const list = [first, last];
    for (const [from, to] of pairs) {
      list.push(Math.max(first, Math.min(last, from)), Math.max(first, Math.min(last, to)));
    }
    return [...new Set(list)].sort((one, two) => {
      return one - two;
    });
  };
  const columns = edges(left, right, holes);
  for (let index = 0; index < columns.length - 1; index += 1) {
    const middle = (columns[index] + columns[index + 1]) / 2;
    const cuts = holes.filter((hole) => {
      return hole[0] < middle && hole[1] > middle;
    }).sort((one, two) => {
      return one[2] - two[2];
    });
    let from = low;
    for (const cut of cuts) {
      patch(w, on, [columns[index], columns[index + 1], from, Math.max(from, cut[2])], paint);
      from = Math.max(from, cut[3]);
    }
    patch(w, on, [columns[index], columns[index + 1], from, high], paint);
  }
  if (deep !== 0) {
    for (const [one, two, bottom, top] of holes) {
      w.quad(on(one, bottom, 0), on(one, bottom, -deep), on(one, top, -deep), on(one, top, 0), side);
      w.quad(on(two, bottom, 0), on(two, top, 0), on(two, top, -deep), on(two, bottom, -deep), side);
      w.quad(on(one, top, 0), on(one, top, -deep), on(two, top, -deep), on(two, top, 0), side);
      if (bottom > low + 0.01) {
        w.quad(on(one, bottom, 0), on(two, bottom, 0), on(two, bottom, -deep), on(one, bottom, -deep), side);
      }
    }
  }
}

// A wall with one round-headed opening: its middle u, half its width, and the height
// where the arch begins. `below` makes a keyhole, whose circle goes on under it.
export function archWall(w, on, [left, right, low, high], { at, half, spring, below = 0 }, paint, { deep = 0.6, side = paint, count = null } = {}) {
  let steps = count;
  if (steps === null) {
    steps = [8, 12, 18][w.detail];
  }
  const line = [];
  for (let index = 0; index <= steps; index += 1) {
    const angle = Math.PI + below - ((Math.PI + below * 2) * index) / steps;
    line.push([at + Math.cos(angle) * half, spring + Math.sin(angle) * half]);
  }
  const [first, last] = [line[0], line[line.length - 1]];
  line.unshift([first[0], low]);
  line.push([last[0], low]);
  // Left and right of the opening, then the pieces above the arch.
  const outer = at - half;
  const inner = at + half;
  patch(w, on, [left, outer, low, high], paint);
  patch(w, on, [inner, right, low, high], paint);
  for (let index = 1; index < line.length - 2; index += 1) {
    const [one, two] = [line[index], line[index + 1]];
    const isUpper = (one[1] + two[1]) / 2 >= spring;
    if (isUpper) {
      w.quad(on(one[0], one[1]), on(two[0], two[1]), on(two[0], high), on(one[0], high), paint, [one, two, [two[0], high], [one[0], high]]);
    } else {
      let edge = outer;
      if (one[0] > at) {
        edge = inner;
      }
      w.quad(on(one[0], one[1]), on(two[0], two[1]), on(edge, two[1]), on(edge, one[1]), paint, [one, two, [edge, two[1]], [edge, one[1]]]);
    }
  }
  if (below > 0) {
    patch(w, on, [outer, first[0], low, first[1]], paint);
    patch(w, on, [last[0], inner, low, last[1]], paint);
  }
  if (deep !== 0) {
    for (let index = 0; index < line.length - 1; index += 1) {
      const [one, two] = [line[index], line[index + 1]];
      w.quad(on(one[0], one[1], 0), on(two[0], two[1], 0), on(two[0], two[1], -deep), on(one[0], one[1], -deep), side);
    }
  }
}

// A flat band round an arch on a plane, between two radii.
export function archBand(w, on, { at, spring, below = 0 }, inner, outer, d, paint, thick = 0.12) {
  const steps = [10, 16, 26][w.detail];
  const place = (index, radius) => {
    const angle = Math.PI + below - ((Math.PI + below * 2) * index) / steps;
    return [at + Math.cos(angle) * radius, spring + Math.sin(angle) * radius];
  };
  for (let index = 0; index < steps; index += 1) {
    const [one, two, three, four] = [place(index, inner), place(index + 1, inner), place(index + 1, outer), place(index, outer)];
    const from = (index / steps) * Math.PI * outer;
    const to = ((index + 1) / steps) * Math.PI * outer;
    w.quad(on(...one, d), on(...two, d), on(...three, d), on(...four, d), paint, [[from, 0], [to, 0], [to, outer - inner], [from, outer - inner]]);
    w.quad(on(...four, d), on(...three, d), on(...three, d - thick), on(...four, d - thick), paint);
    w.quad(on(...one, d), on(...one, d - thick), on(...two, d - thick), on(...two, d), paint);
  }
}

// A sign from its lower left corner, then once round, and what is behind its picture.
export function sign(w, places, name, colour, open = 1) {
  w.quad(...places, look("mark", colour, open), signSheet(name));
}

// A sign on a plane.
export function signOn(w, on, [left, right, low, high], d, name, colour, open = 1) {
  sign(w, [on(left, low, d), on(right, low, d), on(right, high, d), on(left, high, d)], name, colour, open);
}

// A sail between corners, which hangs in the middle by `sag`. Corners go once round.
export function sail(w, [one, two, three, four], sag, paint, { steps = null, edge = null } = {}) {
  let count = steps;
  if (count === null) {
    count = [4, 6, 9][w.detail];
  }
  const rows = [];
  for (let row = 0; row <= count; row += 1) {
    const down = row / count;
    const line = [];
    for (let column = 0; column <= count; column += 1) {
      const across = column / count;
      const upper = add(one, add(two, one, -1), across);
      const lower = add(four, add(three, four, -1), across);
      const place = add(upper, add(lower, upper, -1), down);
      // Its edges are drawn in too, as those of a stretched cloth are.
      const deep = Math.sin(across * Math.PI) * 0.6 + Math.sin(down * Math.PI) * 0.6;
      const inwards = 0.07 * (Math.abs(across - 0.5) * 2) ** 3 * Math.sin(down * Math.PI) + 0.07 * (Math.abs(down - 0.5) * 2) ** 3 * Math.sin(across * Math.PI);
      const middle = add(add(add(one, two), three), four).map((value) => {
        return value / 4;
      });
      const drawn = add(place, add(middle, place, -1), inwards);
      line.push([drawn[0], drawn[1] - sag * deep, drawn[2]]);
    }
    rows.push(line);
  }
  w.skin(rows, paint, { sharp: 0.2 });
  if (edge !== null) {
    for (const [from, to] of [[one, two], [two, three], [three, four], [four, one]]) {
      w.bar(add(from, [0, 0.02, 0]), add(from, add(to, from, -1), 0.04), 0.06, 0.06, edge);
    }
  }
}

// A slack line from one place to another. `work(place, share, way)` hangs things on it.
export function rope(w, from, to, sag, paint, { count = null, thick = 0.03, work = null, things = 0 } = {}) {
  let steps = count;
  if (steps === null) {
    steps = [4, 7, 10][w.detail];
  }
  const at = (share) => {
    const place = add(from, add(to, from, -1), share);
    place[1] -= sag * 4 * share * (1 - share);
    return place;
  };
  for (let index = 0; index < steps; index += 1) {
    w.bar(at(index / steps), at((index + 1) / steps), thick, thick, paint);
  }
  const way = unitOf([to[0] - from[0], 0, to[2] - from[2]]);
  for (let index = 0; index < things; index += 1) {
    work(at((index + 0.5) / things), index, way);
  }
}

const FLAGS = [[0.6, 0.09, 0.08], [0.13, 0.12, 0.14], [0.56, 0.2, 0.09], [0.66, 0.6, 0.5], [0.2, 0.22, 0.28], [0.64, 0.12, 0.1]];

// A string of small flags.
export function flags(w, from, to, sag, seed) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  rope(w, from, to, sag, PAINTS.black(), {
    thick: 0.02, things: Math.round((length / 0.62) * [0.5, 0.8, 1][w.detail]),
    work(place, index, way) {
      const half = 0.19;
      const swing = (chanceAt(index, seed, 1) - 0.5) * 0.3;
      const cloth = look("cloth", FLAGS[(index + seed) % FLAGS.length]);
      const low = [swing * way[2], -0.44, -swing * way[0]];
      w.quad(add(add(place, way, -half), low), add(add(place, way, half), low), add(place, way, half), add(place, way, -half), cloth);
    },
  });
}

// A string of lamps. Gives their shine.
export function lights(w, from, to, sag, colour, { each = 1.1, size = 0.5 } = {}) {
  const shine = [];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  rope(w, from, to, sag, PAINTS.black(), {
    thick: 0.02, things: Math.max(1, Math.round((length / each) * [0.6, 0.8, 1][w.detail])),
    work(place) {
      const low = add(place, [0, -0.1, 0]);
      w.box(low, [0.08, 0.12, 0.08], look("lamp", colour, 0.75), "top");
      shine.push([...low, size, ...colour, 0.4]);
    },
  });
  return shine;
}

// A paper lantern that hangs from a place. Gives its shine.
export function lantern(w, [x, y, z], colour, { wide = 0.42, high = 0.62, strength = 0.42 } = {}) {
  w.turned([x, y, z], [0, -1, 0], [[0, wide * 0.3], [0.02, wide * 0.48], [high * 0.5, wide * 0.52], [high - 0.02, wide * 0.48], [high, wide * 0.3]], [6, 8, 10][w.detail], look("lamp", colour, strength));
  w.box([x, y + 0.03, z], [wide * 0.6, 0.06, wide * 0.6], PAINTS.black(0.6));
  w.bar([x, y, z], [x, y + 0.5, z], 0.02, 0.02, PAINTS.black(0.6));
  return [x, y - high / 2, z, 1.5, ...colour, 0.3];
}

// A rail on two lines with crossed bars, as in the Bazaar.
export function crossRail(w, places, paint, { high = 1.05, each = 1.7 } = {}) {
  for (let index = 0; index < places.length - 1; index += 1) {
    const from = places[index];
    const way = add(places[index + 1], from, -1);
    const length = Math.hypot(way[0], way[1], way[2]);
    const parts = Math.max(1, Math.round(length / each));
    for (let part = 0; part <= parts; part += 1) {
      const foot = add(from, way, part / parts);
      w.bar(foot, add(foot, [0, high, 0]), 0.06, 0.06, paint);
      if (part < parts && w.detail > 0) {
        const next = add(from, way, (part + 1) / parts);
        w.bar(add(foot, [0, 0.16, 0]), add(next, [0, high - 0.1, 0]), 0.03, 0.03, paint);
        w.bar(add(foot, [0, high - 0.1, 0]), add(next, [0, 0.16, 0]), 0.03, 0.03, paint);
      }
    }
    for (const level of [0.14, high]) {
      w.bar(add(from, [0, level, 0]), add(places[index + 1], [0, level, 0]), 0.06, 0.06, paint, { hasEnds: true });
    }
  }
}

// A solid parapet along places on the floor, with a sloped cap and lamps at its foot.
export function parapet(w, places, paint, { high = 1, thick = 0.3, lamps = 0 } = {}) {
  const shine = [];
  for (let index = 0; index < places.length - 1; index += 1) {
    const [from, to] = [places[index], places[index + 1]];
    w.bar(add(from, [0, high / 2, 0]), add(to, [0, high / 2, 0]), thick, high, paint, { hasEnds: true });
    w.bar(add(from, [0, high + 0.07, 0]), add(to, [0, high + 0.07, 0]), thick + 0.2, 0.14, PAINTS.dark(paint.open), { hasEnds: true });
    const way = add(to, from, -1);
    for (let lamp = 0; lamp < lamps; lamp += 1) {
      const middle = add(from, way, (lamp + 0.5) / lamps);
      shine.push([middle[0], middle[1] + 0.2, middle[2], 0.9, 1, 0.92, 0.76, 0.5]);
    }
  }
  return shine;
}

// A window with a frame on a plane, and now and then an air box under it.
export function pane(w, on, [left, right, low, high], { frame = PAINTS.cast(), glass = PAINTS.glass(), hasSill = true } = {}) {
  patch(w, on, [left, right, low, high], glass, 0.03);
  const edge = 0.12;
  for (const [one, two, bottom, top] of [[left - edge, left, low, high], [right, right + edge, low, high], [left - edge, right + edge, high, high + edge]]) {
    lump(w, on, [one, two, bottom, top], 0, 0.13, frame);
  }
  if (hasSill) {
    lump(w, on, [left - 0.2, right + 0.2, low - 0.16, low], 0, 0.24, frame);
  }
  if (w.detail > 0) {
    const count = Math.max(1, Math.round((right - left) / 0.9));
    for (let index = 1; index < count; index += 1) {
      const at = left + ((right - left) * index) / count;
      lump(w, on, [at - 0.035, at + 0.035, low, high], 0.03, 0.09, PAINTS.dark(frame.open));
    }
  }
}

// A steel beam in the shape of an H, square to `up`.
export function girder(w, from, to, size, paint, up = [0, 1, 0]) {
  w.bar(from, to, size * 0.16, size * 0.84, paint, { up });
  const lift = unitOf(up);
  for (const side of [-1, 1]) {
    const shift = lift.map((value) => {
      return value * side * size * 0.45;
    });
    w.bar(add(from, shift), add(to, shift), size * 0.72, size * 0.1, paint, { up, hasEnds: true });
  }
}

// A barrel or a bottle of gas.
export function barrel(w, [x, y, z], radius, high, paint) {
  w.turned([x, y, z], [0, 1, 0], [[0, radius], [high * 0.94, radius], [high, radius * 0.86], [high, 0.01]], [7, 9, 12][w.detail], paint);
  if (w.detail > 0) {
    for (const level of [0.33, 0.66]) {
      w.turned([x, y + high * level - 0.03, z], [0, 1, 0], [[0, radius], [0.01, radius * 1.05], [0.05, radius * 1.05], [0.06, radius]], [7, 9, 12][w.detail], paint);
    }
  }
}

// An air box with a round grille, on a plane.
export function airBox(w, on, [u, v], paint = PAINTS.white()) {
  lump(w, on, [u - 0.55, u + 0.55, v, v + 0.8], 0, 0.5, paint);
  const ring = [];
  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * Math.PI * 2;
    ring.push([u + Math.cos(angle) * 0.3, v + 0.4 + Math.sin(angle) * 0.3]);
  }
  for (let index = 0; index < 10; index += 2) {
    const [one, two, three] = [ring[index], ring[index + 1], ring[(index + 2) % 10]];
    w.quad(on(u, v + 0.4, 0.52), on(...one, 0.52), on(...two, 0.52), on(...three, 0.52), PAINTS.black(paint.open));
  }
}

// A cone for the traffic of ships.
export function cone(w, [x, y, z], open = 0.5) {
  w.box([x, y + 0.03, z], [0.44, 0.06, 0.44], look("steel", [0.8, 0.3, 0.1], open), "bottom");
  w.turned([x, y + 0.06, z], [0, 1, 0], [[0, 0.16], [0.3, 0.1], [0.62, 0.03]], 8, look("steel", [0.86, 0.32, 0.1], open));
}

// A flat floor in rows from the back to the front: `left` and `right` give its two
// edges at a z.
export function strip(w, left, right, back, front, rows, y, paint) {
  for (let row = 0; row < rows; row += 1) {
    const from = back + ((front - back) * row) / rows;
    const to = back + ((front - back) * (row + 1)) / rows;
    const places = [[left(to), y, to], [right(to), y, to], [right(from), y, from], [left(from), y, from]];
    w.quad(...places, paint, places.map((place) => {
      return [place[0], place[2]];
    }));
  }
}

// The same number for every z, for strip().
export function always(value) {
  return () => {
    return value;
  };
}

// Pipes side by side along places, with clamps.
export function pipes(w, places, count, radius, paint, apart = [0, 1, 0]) {
  for (let index = 0; index < count; index += 1) {
    const shift = apart.map((value) => {
      return value * index * radius * 2.5;
    });
    w.pipe(places.map((place) => {
      return add(place, shift);
    }), radius, paint, [5, 6, 8][w.detail]);
  }
}

// A lamp in a steel holder on a plane, long and flat. Gives its shine.
export function wallLamp(w, on, [u, v], colour, { long = 1.2, strength = 0.8, open = 0.3, size = 2 } = {}) {
  lump(w, on, [u - long / 2 - 0.08, u + long / 2 + 0.08, v - 0.05, v + 0.17], 0, 0.14, PAINTS.dark(open));
  patch(w, on, [u - long / 2, u + long / 2, v, v + 0.12], look("lamp", colour, strength), 0.16);
  return [...on(u, v + 0.06, 0.24), size, ...colour, 0.5];
}

// A flat ceiling lamp. Gives its shine.
export function ceilingLamp(w, [x, y, z], [wide, long], colour, { strength = 0.85, size = 2.2, open = 0.2 } = {}) {
  w.box([x, y - 0.05, z], [wide + 0.16, 0.1, long + 0.16], PAINTS.dark(open), "top bottom");
  w.box([x, y - 0.07, z], [wide, 0.08, long], look("lamp", colour, strength), "top");
  return [x, y - 0.2, z, size, ...colour, 0.45];
}

// A round-headed door of dark wood with a lattice in its head, on a plane.
export function latticeDoor(w, on, [at, foot], half, high, { open = 0.6, isOpen = false } = {}) {
  const spring = foot + high - half;
  const wood = look("wood", [0.34, 0.15, 0.09], open);
  const carved = look("lattice", [0.4, 0.18, 0.1], open);
  archBand(w, on, { at, spring }, half, half + 0.42, 0.24, wood, 0.26);
  lump(w, on, [at - half - 0.42, at - half, foot, spring], 0, 0.24, wood);
  lump(w, on, [at + half, at + half + 0.42, foot, spring], 0, 0.24, wood);
  if (isOpen) {
    // Its two leaves stand open to the inside.
    for (const side of [-1, 1]) {
      const edge = at + side * half;
      w.quad(on(edge, foot, 0.1), on(edge + side * 0.4, foot, half), on(edge + side * 0.4, spring, half), on(edge, spring, 0.1), carved);
    }
    return;
  }
  patch(w, on, [at - half, at + half, foot, spring], carved, 0.04);
  lump(w, on, [at - half, at + half, spring - 0.09, spring + 0.09], 0.04, 0.16, wood);
  lump(w, on, [at - 0.07, at + 0.07, foot, spring + half * 0.96], 0.04, 0.16, wood);
  lump(w, on, [at - half, at + half, foot, foot + 0.9], 0.04, 0.12, wood);
  const steps = [6, 8, 12][w.detail];
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = Math.PI - (Math.PI * step) / steps;
      return [at + Math.cos(turn) * half, spring + Math.sin(turn) * half];
    });
    w.quad(on(one[0], spring, 0.04), on(two[0], spring, 0.04), on(...two, 0.04), on(...one, 0.04), carved, [[one[0], 0], [two[0], 0], [two[0], two[1] - spring], [one[0], one[1] - spring]]);
  }
}

// A passage with a round ceiling along a plane: `on` gives its middle line, whose u runs
// from 0 to `long` and whose d goes across.
export function vault(w, on, long, half, foot, spring, paint, { floor = null, ribs = 0 } = {}) {
  const steps = [8, 12, 18][w.detail];
  const profile = [[-half, foot], [-half, spring]];
  for (let index = 1; index < steps; index += 1) {
    const turn = Math.PI - (Math.PI * index) / steps;
    profile.push([Math.cos(turn) * half, spring + Math.sin(turn) * half]);
  }
  profile.push([half, spring], [half, foot]);
  const row = (u, inset = 0) => {
    return profile.map(([d, v]) => {
      return on(u, Math.max(foot, v - inset * Math.max((v - spring) / half, 0)), d * (1 - inset / half));
    });
  };
  w.skin([row(0), row(long)], paint, { sharp: 0.4 });
  if (floor !== null) {
    w.quad(on(0, foot, half), on(long, foot, half), on(long, foot, -half), on(0, foot, -half), floor);
  }
  for (let index = 0; index < ribs; index += 1) {
    const u = (long * (index + 0.5)) / ribs;
    w.skin([row(u - 0.3), row(u - 0.3, 0.16), row(u + 0.3, 0.16), row(u + 0.3)], paint, { sharp: 0.7 });
  }
}
