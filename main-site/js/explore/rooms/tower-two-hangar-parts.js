// Explore: what the Hangar of the Tower of Destiny 2 is put together from: the outline of
// its two great doors, the low walls and nets of its aprons, landing places, wrapped ducts,
// racks and rails, and the shift that lets all of it stand at any height.
import { HANGAR_AT } from "./tower-two-climb-plan.js";
import { HANGAR_DOOR } from "./tower-two-plan.js";
import { signSheet } from "./tower-two-paint.js";
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, look, slab } from "./tower-two-parts.js";

// How open to the sky most of the Hangar is.
export const IN = 0.16;
// The paints of the Hangar: pale blue greys, a dark blue floor, yellow, and a flat red.
export const PALE = look("plates", [0.58, 0.59, 0.65], IN);
export const GREY = look("steel", [0.44, 0.46, 0.51], IN);
export const DARK = look("steel", [0.21, 0.22, 0.26], IN);
export const SLATE = look("landing", [0.45, 0.47, 0.54], IN);
export const TREAD = look("tread", [0.32, 0.32, 0.35], IN);
export const RIM = look("plates", [0.72, 0.74, 0.8], IN);
export const YELLOW = look("steel", [0.57, 0.48, 0.2], IN);
export const RED = look("plates", [0.6, 0.18, 0.21], IN);
export const TAN = look("quilt", [0.64, 0.61, 0.6], IN);
export const TEAL = look("steel", [0.3, 0.5, 0.5], IN);
export const WARM_LAMP = [1, 0.76, 0.54];

// Makes a builder that builds as if the Hangar's floor were at y 0, and puts what it
// builds, and its lamps, where HANGAR_AT says.
export function onHangarLevel(build) {
  return function buildOnLevel(w) {
    let shine = [];
    w.within(HANGAR_AT, [1, 0, 0], [0, 1, 0], [0, 0, 1], () => {
      shine = build(w);
    });
    return shine.map(([x, y, z, ...rest]) => {
      return [x + HANGAR_AT[0], y + HANGAR_AT[1], z, ...rest];
    });
  };
}

// The edge of a great door as places [x, y]: from the floor in the west over the top to
// the floor in the east. Its ends are round and draw in a little towards the floor.
export function doorLine(detail) {
  const { left, right, top, bulge } = HANGAR_DOOR;
  const steps = [7, 12, 18][detail];
  const lows = [2, 3, 4][detail];
  const west = [];
  for (let index = 0; index < lows; index += 1) {
    const y = (bulge * index) / lows;
    const deep = (bulge - y) / 8.4;
    west.push([left + 8 * (1 - Math.sqrt(Math.max(1 - deep * deep, 0))), y]);
  }
  for (let index = 0; index <= steps; index += 1) {
    const turn = (index / steps) * Math.PI * 0.5;
    west.push([left + 15 * (1 - Math.max(Math.cos(turn), 0) ** 0.84), bulge + (top - bulge) * Math.max(Math.sin(turn), 0) ** 0.84]);
  }
  const east = west.map(([x, y]) => {
    return [left + right - x, y];
  });
  return [...west, ...east.reverse()];
}

// The same line further out by so many metres.
export function outside(line, out) {
  return line.map(([x, y], index) => {
    const before = line[Math.max(index - 1, 0)];
    const after = line[Math.min(index + 1, line.length - 1)];
    const way = unitOf([after[0] - before[0], after[1] - before[1], 0]);
    return [x - way[1] * out, y + way[0] * out];
  });
}

// A wall at this z with the great door cut out of it, from [left, right, low, high].
// Its floor is at `floor`.
export function doorWall(w, z, [left, right, low, high], paint, line, floor = 0) {
  const { bulge } = HANGAR_DOOR;
  const put = (one, two, three, four) => {
    const places = [one, two, three, four];
    w.quad(...places.map(([x, y]) => {
      return [x, y + floor, z];
    }), paint, places);
  };
  const [from, to] = [HANGAR_DOOR.left, HANGAR_DOOR.right];
  put([left, bulge], [from, bulge], [from, high - floor], [left, high - floor]);
  put([to, bulge], [right, bulge], [right, high - floor], [to, high - floor]);
  if (low < floor - 0.01) {
    put([left, low - floor], [right, low - floor], [right, 0], [left, 0]);
  }
  for (let index = 0; index < line.length - 1; index += 1) {
    const [one, two] = [line[index], line[index + 1]];
    if ((one[1] + two[1]) / 2 > bulge) {
      put(one, two, [two[0], high - floor], [one[0], high - floor]);
    } else if (one[0] < (from + to) / 2) {
      put([left, one[1]], one, two, [left, two[1]]);
    } else {
      put(two, [right, two[1]], [right, one[1]], one);
    }
  }
}

// A band along the line of a door between two depths, which looks into the opening.
export function doorBand(w, line, from, to, paint) {
  w.skin([from, to].map((z) => {
    return line.map(([x, y]) => {
      return [x, y, z];
    });
  }), paint, { sharp: 0.6 });
}

// A flat face along the line of a door: from the line to another one, at this z.
export function doorFace(w, line, other, z, paint) {
  for (let index = 0; index < line.length - 1; index += 1) {
    const places = [line[index], line[index + 1], other[index + 1], other[index]];
    w.quad(...places.map(([x, y]) => {
      return [x, y, z];
    }), paint, places);
  }
}

// Places round a rectangle with round corners, `inset` metres inside its edge.
function roundRectangle([left, right, back, front], inset, detail) {
  const radius = 3.4 - Math.min(inset, 2.4) * 0.6;
  const steps = [2, 4, 6][detail];
  const places = [];
  for (const [index, [x, z]] of [[right, front], [left, front], [left, back], [right, back]].entries()) {
    const sideX = [-1, 1, 1, -1][index];
    const sideZ = [-1, -1, 1, 1][index];
    for (let step = 0; step <= steps; step += 1) {
      const turn = (index + step / steps) * Math.PI * 0.5;
      places.push([x + sideX * (inset + radius) + Math.cos(turn) * radius, z + sideZ * (inset + radius) + Math.sin(turn) * radius]);
    }
  }
  places.push(places[0]);
  return places;
}

// A raised flat band between two such lines round a landing place, with its low sides.
function band(w, box, inner, outer, y, paint) {
  const [one, two] = [roundRectangle(box, inner, w.detail), roundRectangle(box, outer, w.detail)];
  for (let index = 0; index < one.length - 1; index += 1) {
    const flat = [one[index], one[index + 1], two[index + 1], two[index]];
    w.quad(...flat.map(([x, z]) => {
      return [x, y, z];
    }), paint, flat);
    for (const line of [one, two]) {
      const [[x, z], [nextX, nextZ]] = [line[index], line[index + 1]];
      w.quad([x, 0, z], [nextX, 0, nextZ], [nextX, y, nextZ], [x, y, z], paint);
    }
  }
}

// A landing place: dark plates inside two pale rims with open ribs between them, and
// long warm lamps along its outside. `box` is [left, right, back, front].
export function landingPlace(w, box, paint) {
  const shine = [];
  const [left, right, back, front] = box;
  band(w, box, 1.3, 0, 0.09, RIM);
  band(w, box, 3.1, 2.6, 0.09, RIM);
  const inner = 3.05;
  slab(w, left + inner, right - inner, back + inner + 1, front - inner - 1, 0.045, paint);
  slab(w, left + inner + 1, right - inner - 1, back + inner, back + inner + 1, 0.045, paint);
  slab(w, left + inner + 1, right - inner - 1, front - inner - 1, front - inner, 0.045, paint);
  // Ribs in the dark gap.
  const each = [3, 2.1, 1.5][w.detail];
  for (const [from, to, fixed, isAlongX] of [[left + 4, right - 4, back + 1.95, true], [left + 4, right - 4, front - 1.95, true], [back + 4, front - 4, left + 1.95, false], [back + 4, front - 4, right - 1.95, false]]) {
    const count = Math.max(1, Math.round((to - from) / each));
    for (let index = 0; index <= count; index += 1) {
      const along = from + ((to - from) * index) / count;
      if (isAlongX) {
        w.box([along, 0.045, fixed], [0.16, 0.07, 1.4], RIM, "bottom front back");
      } else {
        w.box([fixed, 0.045, along], [1.4, 0.07, 0.16], RIM, "bottom left right");
      }
    }
  }
  // Two lamps in a row at each quarter of each side.
  const lampAt = (x, z, long, isAlongX) => {
    let size = [0.34, 0.16, long];
    if (isAlongX) {
      size = [long, 0.16, 0.34];
    }
    w.box([x, 0.08, z], [size[0] + 0.14, 0.12, size[2] + 0.14], DARK, "bottom");
    w.box([x, 0.1, z], size, look("lamp", WARM_LAMP, 0.6), "bottom");
    shine.push([x, 0.2, z, 1.9, ...WARM_LAMP, 0.2]);
  };
  for (const share of [0.17, 0.83]) {
    for (const shift of [-1.35, 1.35]) {
      const [x, z] = [left + (right - left) * share + shift, back + (front - back) * share + shift];
      lampAt(x, back - 0.45, 2.4, true);
      lampAt(x, front + 0.45, 2.4, true);
      lampAt(left - 0.45, z, 2.4, false);
      lampAt(right + 0.45, z, 2.4, false);
    }
  }
  return shine;
}

// A road of pale paint with dark squares along z, and a line of red and pale dashes
// beside it at `dashes`.
export function paintedRoad(w, x, back, front, dashes, y = 0.03) {
  slab(w, x - 1.2, x + 1.2, back, front, y, look("landing", [0.62, 0.63, 0.66], IN));
  const count = Math.round((front - back) / 2.5);
  for (let index = 0; index < count; index += 1) {
    const z = back + ((front - back) * (index + 0.5)) / count;
    slab(w, x - 0.72, x + 0.72, z - 0.62, z + 0.62, y + 0.02, look("tread", [0.23, 0.23, 0.26], IN));
  }
  const parts = Math.round((front - back) / [2.6, 1.7, 1.3][w.detail]);
  for (let index = 0; index < parts; index += 1) {
    const z = back + ((front - back) * (index + 0.5)) / parts;
    slab(w, dashes - 0.12, dashes + 0.12, z - 0.4, z + 0.4, y + 0.02, [look("steel", [0.42, 0.09, 0.09], IN), look("steel", [0.52, 0.5, 0.44], IN)][index % 2]);
  }
}

// A low wall of steel panels: pale plates below, slanted stripes above, and lamp boxes at
// its foot. It runs from `from` to `to` along x at this z, `side` is the side of the Hangar.
export function lowWall(w, from, to, z, side, open) {
  const high = 1.36;
  const pale = look("tread", [0.6, 0.57, 0.5], open);
  const steel = look("steel", [0.5, 0.5, 0.52], open);
  const count = Math.round((to - from) / 3.1);
  const each = (to - from) / count;
  w.box([(from + to) / 2, high / 2 + 0.04, z], [to - from, high - 0.08, 0.34], pale, "bottom top");
  w.box([(from + to) / 2, high + 0.03, z], [to - from + 0.1, 0.08, 0.5], steel, "bottom");
  for (const face of [-1, 1]) {
    const d = z + face * 0.2;
    w.quad([from, 0.9, d], [to, 0.9, d], [to, high - 0.02, d], [from, high - 0.02, d], look("barrier", [0.66, 0.12, 0.1], open));
  }
  for (let index = 0; index <= count; index += 1) {
    const x = from + index * each;
    w.box([x, high / 2, z], [0.12, high, 0.5], steel, "bottom top");
    if (index < count) {
      w.box([x + each / 2, 0.12, z + side * 0.42], [0.6, 0.22, 0.42], look("steel", [0.24, 0.2, 0.2], open), "bottom");
      w.box([x + each / 2, 0.26, z + side * 0.42], [0.34, 0.08, 0.24], look("steel", [0.5, 0.1, 0.09], open), "bottom");
    }
  }
}

// Safety nets that sag between pale arms, from the edge of an apron at `z` outwards.
export function safetyNets(w, from, to, z, out, open) {
  const pale = look("steel", [0.68, 0.68, 0.68], open);
  const black = look("mesh", [0.16, 0.16, 0.17], open);
  const count = Math.round((to - from) / 8.2);
  const each = (to - from) / count;
  const [columns, rows] = [[4, 7, 11][w.detail], [2, 4, 6][w.detail]];
  const far = 5.2;
  for (let index = 0; index <= count; index += 1) {
    const x = from + index * each;
    w.bar([x, -0.5, z], [x, 0.75, z + out * far], 0.16, 0.2, pale, { hasEnds: true });
    w.bar([x + 0.34, -0.7, z], [x + 0.06, 0.7, z + out * far], 0.05, 0.05, pale);
    if (index === count) {
      continue;
    }
    const lines = [];
    for (let row = 0; row <= rows; row += 1) {
      const line = [];
      const down = row / rows;
      for (let column = 0; column <= columns; column += 1) {
        const across = column / columns;
        const sag = 1.25 * Math.sin(across * Math.PI) * (0.35 + 0.65 * down) + 0.8 * Math.sin(down * Math.PI);
        line.push([x + across * each, -0.35 + 1.1 * down - sag, z + out * far * down]);
      }
      lines.push(line);
    }
    // The sheet counts the squares of the net, half a metre each.
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const places = [[row, column], [row, column + 1], [row + 1, column + 1], [row + 1, column]];
        w.quad(...places.map(([down, across]) => {
          return lines[down][across];
        }), black, places.map(([down, across]) => {
          return [(across * each) / columns / 0.5, (down * 12) / rows];
        }));
      }
    }
    // The rope along the outer edge.
    for (let column = 0; column < columns; column += 1) {
      w.bar(lines[rows][column], lines[rows][column + 1], 0.07, 0.07, look("steel", [0.18, 0.18, 0.19], open));
    }
  }
}

// A thick duct wrapped in pale padding, with straps, along places.
export function wrappedDuct(w, places, radius, paint = TAN) {
  const sides = [7, 10, 15][w.detail];
  const each = [1.6, 0.9, 0.6][w.detail];
  places.slice(0, -1).forEach((from, part) => {
    const way = add(places[part + 1], from, -1);
    const long = Math.hypot(...way);
    const count = Math.max(1, Math.round(long / each));
    const rings = [[-radius * 0.4, radius * 0.7]];
    for (let index = 0; index <= count; index += 1) {
      rings.push([(long * index) / count, radius * (0.94 + 0.12 * chanceAt(index, part, from[0]))]);
    }
    rings.push([long + radius * 0.4, radius * 0.7]);
    w.turned(from, way, rings, sides, paint, { sharp: 0.2 });
    const straps = Math.floor(long / 2.4);
    for (let index = 1; index <= straps; index += 1) {
      w.turned(add(from, unitOf(way), (long * index) / (straps + 1)), way, [[0, radius * 1.09], [0.1, radius * 1.09]], sides, DARK);
    }
  });
}

// A yellow or grey pipe of square steel through places, bent softly at each of them.
export function bentBeam(w, places, thick, paint) {
  const steps = [2, 3, 5][w.detail];
  const line = [places[0]];
  for (let index = 1; index < places.length - 1; index += 1) {
    const [before, here, after] = [places[index - 1], places[index], places[index + 1]];
    const [back, on] = [add(before, here, -1), add(after, here, -1)];
    const reach = Math.min(Math.hypot(...back), Math.hypot(...on), 5.2) * 0.45;
    const [one, two] = [add(here, unitOf(back), reach), add(here, unitOf(on), reach)];
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      line.push(one.map((value, axis) => {
        return value * (1 - share) ** 2 + 2 * here[axis] * share * (1 - share) + two[axis] * share ** 2;
      }));
    }
  }
  line.push(places[places.length - 1]);
  const rows = line.map((place, index) => {
    const way = unitOf(add(line[Math.min(index + 1, line.length - 1)], line[Math.max(index - 1, 0)], -1));
    let side = unitOf([way[2], 0, -way[0]]);
    if (Math.abs(way[1]) > 0.98) {
      side = [1, 0, 0];
    }
    const above = unitOf([side[1] * way[2] - side[2] * way[1], side[2] * way[0] - side[0] * way[2], side[0] * way[1] - side[1] * way[0]]);
    const count = [4, 6, 8][w.detail];
    const ring = [];
    for (let corner = 0; corner < count; corner += 1) {
      const turn = ((corner + 0.5) / count) * Math.PI * 2;
      ring.push(add(add(place, side, Math.cos(turn) * thick), above, Math.sin(turn) * thick));
    }
    return ring;
  });
  w.skin(rows, paint, { isRound: true, sharp: 0.5 });
}

// Yellow rails that stand low over the floor along x, with round ends.
export function lowRail(w, from, to, z, paint = YELLOW) {
  for (const [level, out] of [[0.42, 0], [0.42, 0.7]]) {
    w.bar([from, level, z + out], [to, level, z + out], 0.09, 0.09, paint);
  }
  for (const x of [from, (from + to) / 2, to]) {
    w.bar([x, 0.42, z], [x, 0.42, z + 0.7], 0.09, 0.09, paint);
    w.bar([x, 0, z - 0.1], [x, 0.42, z], 0.09, 0.09, paint);
    w.bar([x, 0, z + 0.8], [x, 0.42, z + 0.7], 0.09, 0.09, paint);
  }
}

// A banner that hangs down a plane from its upper edge: a pale tip and a round sign.
export function banner(w, on, [at, top], [wide, long], d, open = IN) {
  const red = look("cloth", [0.52, 0.07, 0.08], open);
  const white = look("cloth", [0.74, 0.72, 0.7], open);
  const [left, right, low] = [at - wide / 2, at + wide / 2, top - long];
  const point = wide * 0.3;
  for (const [from, to, down, next, paint] of [[left, at, point, 0, red], [at, right, 0, point, red]]) {
    w.quad(on(from, low + down, d), on(to, low + next, d), on(to, top, d), on(from, top, d), paint, [[from, low], [to, low], [to, top], [from, top]]);
    w.quad(on(from, low + down - wide * 0.16, d), on(to, low + next - wide * 0.16, d), on(to, low + next, d), on(from, low + down, d), white);
  }
  const size = wide * 0.42;
  const middle = top - long * 0.36;
  w.quad(on(at - size, middle - size, d + 0.03), on(at + size, middle - size, d + 0.03), on(at + size, middle + size, d + 0.03), on(at - size, middle + size, d + 0.03), look("mark", [0.52, 0.07, 0.08], open), signSheet("laurel"));
  w.bar(on(left - 0.1, top, d), on(right + 0.1, top, d), 0.07, 0.07, PAINTS.black(open));
}

// A flat board with a sign on it, lying on the floor: [left, right, back, front]. `turn`
// is 0 when it is read by one who looks north, and 1 for one who looks west.
export function floorSign(w, [left, right, back, front], y, name, colour, turn, open = IN) {
  const corners = [[left, y, front], [right, y, front], [right, y, back], [left, y, back]];
  const sheet = signSheet(name);
  w.quad(...corners, look("mark", colour, open), corners.map((corner, index) => {
    return sheet[(index + turn * 3) % 4];
  }));
}

// A steel rack along x with orange bottles lying on it, or tyres. It looks along `way`.
export function heavyRack(w, [x, z], way, wide, rows, isTyres) {
  const angle = Math.atan2(way[0], way[1]);
  const orange = look("steel", [0.74, 0.27, 0.13], IN);
  const sides = [7, 10, 16][w.detail];
  w.within([x, 0, z], [Math.cos(angle), 0, -Math.sin(angle)], [0, 1, 0], [Math.sin(angle), 0, Math.cos(angle)], () => {
    for (const side of [-0.5, 0, 0.5]) {
      w.box([side * wide, rows * 0.82, 0], [0.12, rows * 1.64, 1.2], GREY, "bottom");
    }
    for (let row = 0; row < rows; row += 1) {
      const y = 0.2 + row * 1.6;
      w.box([0, y, 0], [wide, 0.1, 1.3], GREY);
      const count = 2;
      for (let index = 0; index < count; index += 1) {
        const at = (index + 0.5) * (wide / count) - wide / 2;
        if (isTyres) {
          w.turned([at, y + 0.72, -0.3], [0, 0, 1], [[0, 0.3], [0, 0.56], [0.14, 0.66], [0.5, 0.66], [0.64, 0.56], [0.64, 0.3], [0, 0.3]], sides, [PAINTS.black(IN), orange][(row + index) % 2]);
        } else {
          const long = wide / count - 0.3;
          for (const deep of [-0.34, 0.34]) {
            w.turned([at - long / 2, y + 0.45, deep], [1, 0, 0], [[0, 0.02], [0.3, 0.26], [0.5, 0.33], [long - 0.7, 0.33], [long - 0.3, 0.2], [long, 0.2], [long, 0.02]], sides, orange);
          }
        }
      }
    }
  });
}
