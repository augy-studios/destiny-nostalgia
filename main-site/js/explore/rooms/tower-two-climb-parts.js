// Explore: what the climb from the Hangar to the Courtyard in the Tower of Destiny 2 is put
// together from: flights of open steps, rails of bent tube, lamps on steps, runs of pipes
// along a wall, door frames with rows of small lights, and gratings in frames.
import { add } from "./tower-two-welder.js";
import { PAINTS, look } from "./tower-two-parts.js";

// The paints of the steps: gratings to walk on, the pale steel of their noses and beams.
export const TREAD = look("grate", [0.5, 0.52, 0.55], 0.14);
export const NOSE = look("steel", [0.56, 0.58, 0.62], 0.14);
export const BEAM = look("steel", [0.42, 0.44, 0.48], 0.12);

// A flight of open steps that goes down from `top` along `way` (x, z). It is `long` and
// `wide`, goes down by `drop` and has `count` steps, of which the last is the lower floor.
// `marks` paints two rows of dashes up the steps; `open` is how much sky there is.
export function flight(w, top, way, { long, wide, drop, count, tread = TREAD, nose = NOSE, beam = BEAM, marks = null, solid = false }) {
  w.within(top, [way[0], 0, way[1]], [0, 1, 0], [-way[1], 0, way[0]], () => {
    const treads = count - 1;
    const run = long / treads;
    const rise = drop / count;
    const half = wide / 2;
    for (let index = 0; index < treads; index += 1) {
      const y = -(index + 1) * rise;
      const [from, to] = [index * run - 0.05, (index + 1) * run];
      w.quad([from, y, half], [to, y, half], [to, y, -half], [from, y, -half], tread, [[from, half], [to, half], [to, -half], [from, -half]]);
      // The nose, a strip on top and a low face.
      w.quad([to - 0.07, y + 0.012, half], [to, y + 0.012, half], [to, y + 0.012, -half], [to - 0.07, y + 0.012, -half], nose);
      w.quad([to, y - 0.09, half], [to, y - 0.09, -half], [to, y + 0.012, -half], [to, y + 0.012, half], nose);
      if (solid) {
        w.quad([from, y, half], [from, y, -half], [from, y + rise, -half], [from, y + rise, half], beam);
      }
      if (marks !== null) {
        for (const side of [-0.42, 0.42]) {
          const z = side * half;
          w.quad([from + 0.06, y + 0.022, z + 0.11], [to, y + 0.022, z + 0.11], [to, y + 0.022, z - 0.11], [from + 0.06, y + 0.022, z - 0.11], marks);
        }
      }
    }
    // Beams under the steps, along the slope.
    for (const share of [-0.98, -0.4, 0.4, 0.98]) {
      w.bar([-0.1, -rise - 0.24, share * half], [long, -drop - 0.02, share * half], 0.12, 0.26, beam);
    }
  });
}

// A rail of bent tube along a slope between two places on the floor: round at both ends,
// in pieces with gaps when it is long.
export function tubeRail(w, from, to, paint, { high = 1.02, each = 3.4, thick = 0.035 } = {}) {
  const way = add(to, from, -1);
  const pieces = Math.max(1, Math.round(Math.hypot(...way) / each));
  const sides = [4, 5, 7][w.detail];
  const at = (share, lift) => {
    return add(add(from, way, share), [0, lift, 0]);
  };
  for (let index = 0; index < pieces; index += 1) {
    const [start, end] = [(index + 0.03) / pieces, (index + 0.97) / pieces];
    const bend = 0.14 / Math.max(Math.hypot(...way), 1);
    w.pipe([at(start, high * 0.5), at(start, high - 0.14), at(start + bend, high), at(end - bend, high), at(end, high - 0.14), at(end, high * 0.5), at(start, high * 0.5)], thick, paint, sides);
    for (const share of [0.12, 0.5, 0.88]) {
      const place = start + (end - start) * share;
      w.pipe([at(place, -0.1), at(place, high)], thick, paint, sides);
    }
  }
}

// Small orange lamps on boxes beside a flight, `count` between two places. Gives their shine.
export function stepLamps(w, from, to, count, colour = [1, 0.5, 0.26]) {
  const shine = [];
  const way = add(to, from, -1);
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = add(from, way, (index + 0.5) / count);
    w.box([x, y + 0.1, z], [0.16, 0.2, 0.16], PAINTS.dark(0.1));
    w.box([x, y + 0.2, z], [0.12, 0.08, 0.17], look("lamp", colour, 0.9));
    shine.push([x, y + 0.24, z, 1.2, ...colour, 0.8]);
  }
  return shine;
}

// Pipes side by side on a plane through places [u, v], with clamps on their long parts.
export function wallPipes(w, on, places, count, radius, paint, { apart = [0, 0.3], d = 0.2 } = {}) {
  for (let index = 0; index < count; index += 1) {
    const line = places.map(([u, v]) => {
      return on(u + apart[0] * index, v + apart[1] * index, d);
    });
    w.pipe(line, radius, paint, [5, 7, 10][w.detail]);
    if (w.detail > 0) {
      for (let part = 0; part < line.length - 1; part += 1) {
        const way = add(line[part + 1], line[part], -1);
        const long = Math.hypot(...way);
        if (long > 1.2) {
          w.turned(add(line[part], way, 0.5), way, [[0, radius * 1.35], [0.09, radius * 1.35]], [5, 7, 10][w.detail], PAINTS.dark(paint.open));
        }
      }
    }
  }
}

// A tall frame of steel across a passage at this x, for one who walks along x. The opening
// goes from `back` to `front` and is `high`; dark panes stand at both sides of it, and rows
// of small green lights run up its inner edge.
export function litFrame(w, x, [back, front], floor, high, paint, wing = 0.8) {
  const shine = [];
  const thick = 0.5;
  const pane = look("glass", [0.05, 0.06, 0.07], 0.05);
  w.box([x, floor + high + 0.2, (back + front) / 2], [thick, 0.4, front - back + 0.1], paint);
  for (const [z, side] of [[back, 1], [front, -1]]) {
    const inner = z + side * wing;
    w.box([x, floor + high / 2, z + side * 0.1], [thick, high, 0.2], paint, "bottom");
    w.box([x, floor + high / 2, inner], [thick, high, 0.24], paint, "bottom");
    // Its foot and head are cut off slantwise.
    for (const [y, lift] of [[floor + 0.05, 1], [floor + high - 0.05, -1]]) {
      w.bar([x, y, inner + side * 0.1], [x, y + lift * 0.42, inner - side * 0.16], thick * 0.9, 0.16, paint, { up: [1, 0, 0] });
      w.box([x, y, (z + inner) / 2], [thick * 0.9, 0.22, wing], paint);
    }
    w.quad([x, floor + 0.15, z + side * 0.2], [x, floor + 0.15, inner], [x, floor + high - 0.15, inner], [x, floor + high - 0.15, z + side * 0.2], pane, [[0, 0], [0.7, 0], [0.7, 1], [0, 1]]);
    const dots = [5, 10, 16][w.detail];
    for (let index = 0; index < dots; index += 1) {
      const y = floor + 0.6 + ((high - 1.2) * index) / (dots - 1);
      for (const face of [-1, 1]) {
        w.box([x + face * (thick / 2 + 0.01), y, inner + side * 0.06], [0.03, 0.05, 0.05], look("lamp", [0.5, 1, 0.42], 0.9));
      }
    }
    shine.push([x, floor + high * 0.5, inner + side * 0.2, 1.4, 0.4, 1, 0.5, 0.2]);
  }
  return shine;
}

// A floor of gratings in a frame of beams: [left, right, back, front].
export function gratedFloor(w, [left, right, back, front], y, each, open) {
  const grate = look("grate", [0.44, 0.45, 0.48], open);
  const frame = look("steel", [0.3, 0.31, 0.34], open);
  w.quad([left, y, front], [right, y, front], [right, y, back], [left, y, back], grate, [[left, front], [right, front], [right, back], [left, back]]);
  const columns = Math.max(1, Math.round((right - left) / each));
  const rows = Math.max(1, Math.round((front - back) / each));
  for (let index = 0; index <= columns; index += 1) {
    const x = left + ((right - left) * index) / columns;
    w.box([x, y, (back + front) / 2], [0.16, 0.05, front - back], frame, "bottom");
  }
  for (let index = 0; index <= rows; index += 1) {
    const z = back + ((front - back) * index) / rows;
    w.box([(left + right) / 2, y + 0.005, z], [right - left, 0.05, 0.16], frame, "bottom");
  }
}

// A flat face on a plane from places [u, v] once round (four of them), at the depth `d`.
export function face(w, on, places, paint, d = 0) {
  w.quad(...places.map(([u, v]) => {
    return on(u, v, d);
  }), paint, places);
}
