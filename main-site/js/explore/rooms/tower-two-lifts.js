// Explore: the rooms on the way to the Hangar in the Tower of Destiny 2: a workshop in
// teal light, a red lift in a sunken bay, big round vents, and the hall with padded
// walls whose floor is a net over dark machines.
import { LINK, NET_PIT } from "./tower-two-plan.js";
import { add, chanceAt } from "./spacewalk-welder.js";
import { PAINTS, barrel, ceilingLamp, crate, girder, lump, look, patch, pipes, plane, rope, signOn, slab, stairs, table, wallLamp } from "./tower-two-parts.js";

const OPEN = 0.05;
const TEAL = [0.4, 0.96, 0.86];

// The workshop in the west: cabinets of teal glass, a counter, and small red lamps.
export function buildWorkshop(w) {
  const shine = [];
  const north = plane([LINK.left, 0, LINK.back], [1, 0]);
  const west = plane([LINK.left, 0, LINK.front], [0, -1]);
  const dark = PAINTS.dark(OPEN);
  for (const [on, from, to] of [[west, 16.8, 20.4], [west, 21, 24.6], [north, 4.6, 8.6]]) {
    lump(w, on, [from, to, 0, 3.7], 0, 0.5, dark);
    patch(w, on, [from + 0.2, to - 0.2, 0.9, 3.4], look("lamp", [0.07, 0.3, 0.25], 0.3), 0.51);
    const parts = 4;
    for (let index = 0; index <= parts; index += 1) {
      const u = from + 0.2 + ((to - from - 0.4) * index) / parts;
      lump(w, on, [u - 0.04, u + 0.04, 0.9, 3.4], 0.5, 0.6, look("steel", [0.4, 0.62, 0.58], OPEN));
    }
    for (const v of [1.7, 2.5]) {
      lump(w, on, [from + 0.2, to - 0.2, v, v + 0.05], 0.5, 0.58, look("steel", [0.4, 0.62, 0.58], OPEN));
    }
    shine.push([...on((from + to) / 2, 2.2, 1), 4.6, ...TEAL, 0.24]);
    for (const u of [from + 0.3, to - 0.3]) {
      w.box(on(u, 3.56, 0.54), [0.1, 0.1, 0.1], look("lamp", [1, 0.1, 0.06], 1));
      shine.push([...on(u, 3.56, 0.66), 0.8, 1, 0.12, 0.08, 0.8]);
    }
  }
  // A long counter with a rounded end, papers and a screen.
  w.box([35.4, 0.5, -31], [5.4, 1, 1.1], look("steel", [0.2, 0.26, 0.27], OPEN), "bottom");
  w.turned([38.1, 0, -31], [0, 1, 0], [[0, 0.55], [1, 0.55], [1, 0.02]], [8, 12, 18][w.detail], look("steel", [0.2, 0.26, 0.27], OPEN));
  w.box([35.4, 1.03, -31], [5.6, 0.06, 1.24], look("steel", [0.4, 0.46, 0.47], OPEN));
  for (let index = 0; index < 7; index += 1) {
    w.box([33.2 + index * 0.66, 1.08, -31 + (chanceAt(index, 1, 301) - 0.5) * 0.6], [0.3, 0.04 + 0.1 * chanceAt(index, 2, 301), 0.24], [PAINTS.pale(OPEN), PAINTS.dark(OPEN), PAINTS.blue(OPEN)][index % 3]);
  }
  signOn(w, (u, v, d = 0) => {
    return [34 + u, 1.1 + v, -31 + d];
  }, [0, 0.9, 0, 0.7], 0, "screen", [0.3, 0.6, 0.6], OPEN);
  return shine;
}

// The lift bay: a red frame stands round a sunken square under four lamps, beside a red
// stand with drawers, steps and slanted beams.
export function buildLiftBay(w) {
  const shine = [];
  const red = look("steel", [0.56, 0.06, 0.05], OPEN);
  const dark = PAINTS.dark(OPEN);
  const at = [52.4, 0, -16.4];
  // The hollow, painted on as a dark plate with a raised steel edge, and what stands in it.
  slab(w, at[0] - 2.4, at[0] + 2.4, at[2] - 2.4, at[2] + 2.4, 0.03, look("grate", [0.16, 0.18, 0.18], 0.02));
  for (const [x, z, wide, long] of [[0, 2.5, 5.2, 0.2], [0, -2.5, 5.2, 0.2], [2.5, 0, 0.2, 4.8], [-2.5, 0, 0.2, 4.8]]) {
    w.box([at[0] + x, 0.06, at[2] + z], [wide, 0.12, long], PAINTS.steel(OPEN), "bottom");
  }
  for (const [x, z] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) {
    w.box([at[0] + x, 1.1, at[2] + z], [0.26, 2.2, 0.26], red, "bottom");
    w.box([at[0] + x * 1.12, 0.3, at[2] + z * 1.12], [0.5, 0.36, 0.5], red);
  }
  for (const side of [-2, 2]) {
    w.box([at[0], 2.2, at[2] + side], [4.6, 0.3, 0.34], red);
    w.box([at[0] + side, 2.3, at[2]], [0.34, 0.24, 4.2], red);
    w.box([at[0] + side * 0.5, 2.38, at[2]], [1.2, 0.1, 3.4], PAINTS.white(OPEN));
  }
  // A part of an engine lies in it.
  w.turned([at[0] - 1.1, 0.9, at[2]], [1, 0, 0.1], [[0, 0.3], [0.1, 0.62], [0.9, 0.7], [1, 0.5], [1.7, 0.5], [2, 0.24], [2.1, 0.02]], [8, 12, 18][w.detail], look("steel", [0.62, 0.2, 0.08], OPEN));
  for (const [x, z] of [[-1.4, -1.3], [1.5, -1.3], [1.5, 1.4], [-1.4, 1.4]]) {
    for (const y of [LINK.top - 0.5]) {
      shine.push(ceilingLamp(w, [at[0] + x, y, at[2] + z], [1.5, 0.6], [1, 0.95, 0.82], { size: 3.4 }));
    }
  }
  shine.push([at[0], 3.6, at[2], 8, 1, 0.92, 0.76, 0.16]);
  // Rails on three sides, and pale plates in front of it.
  w.railing([[at[0] - 3.4, 0, at[2] + 2.8], [at[0] - 3.4, 0, at[2] - 2.8]], dark, { high: 1, step: 1.8, bars: 2 });
  w.railing([[at[0] + 3, 0, at[2] - 2.8], [at[0] + 3, 0, at[2] - 0.4]], dark, { high: 1, step: 1.8, bars: 2 });
  slab(w, 48.6, 56, -13.4, -10.6, 0.02, look("studs", [0.6, 0.6, 0.57], OPEN));
  // The red stand along the wall in the east, with its steps, drawers and boxes.
  const wall = plane([59, 0, -24.6], [0, 1]);
  lump(w, wall, [0.2, 11, 0, 1], 0, 2.4, red);
  slab(w, 56.6, 59, -24.4, -13.6, 1.01, PAINTS.grate(OPEN));
  stairs(w, [57.8, 1, -13.6], [57.8, 0, -11.6], 2.2, 5, red, null, 0);
  for (let index = 0; index < 5; index += 1) {
    const u = 0.5 + index * 2.5;
    lump(w, wall, [u - 0.16, u + 0.16, 1, LINK.top], 0, 0.36, red);
    if (index < 4) {
      w.bar(wall(u, 1.2 + (index % 2) * 2.8, 0.2), wall(u + 2.5, 4 - (index % 2) * 2.8, 0.2), 0.16, 0.2, red);
    }
  }
  for (const u of [2.4, 7.6]) {
    lump(w, wall, [u, u + 1.7, 1.02, 2.4], 0.4, 1.3, look("steel", [0.66, 0.1, 0.07], OPEN));
    for (let drawer = 0; drawer < 5; drawer += 1) {
      lump(w, wall, [u + 0.1, u + 1.6, 1.16 + drawer * 0.24, 1.2 + drawer * 0.24], 1.3, 1.34, PAINTS.steel(OPEN));
    }
  }
  for (const [u, high] of [[4.8, 0.6], [5.9, 0.44], [9.7, 0.7]]) {
    lump(w, wall, [u, u + 0.9, 1.02, 1.02 + high], 0.5, 1.2, look("steel", [0.2, 0.26, 0.2], OPEN));
  }
  // The number of this bay on pale concrete, over yellow rails.
  const pale = plane([48.2, 0, -4], [0, -1]);
  signOn(w, pale, [18, 20.6, 2, 4.6], 0.05, "four", [0.42, 0.41, 0.38], OPEN);
  w.railing([[49, 0, -24.6], [49, 0, -20.4], [50.6, 0, -20.4]], PAINTS.yellow(OPEN), { high: 1.1, step: 1.6, bars: 2 });
  // A post in red with stripes, a cart, and a cone of cloth over tools.
  w.box([49.2, LINK.top / 2, -26.6], [0.6, LINK.top, 0.7], red, "top bottom");
  table(w, [50, 0, -11.6], [1.6, 0.9, 1], dark, 0.1);
  return shine;
}

// The corner in the north-east: round vents as tall as a Guardian in slanted concrete.
export function buildVents(w) {
  const shine = [];
  const on = plane([59.6, 0, LINK.back], [1, 0]);
  const slope = (u, v, d = 0) => {
    return on(u, v, d + 0.3 + 0.24 * (LINK.top - v));
  };
  w.quad(slope(0, 0), slope(12, 0), slope(12, LINK.top), slope(0, LINK.top), look("concrete", [0.46, 0.44, 0.4], OPEN), [[0, 0], [0, 12], [5.4, 12], [5.4, 0]]);
  for (const u of [0, 12]) {
    w.quad(slope(u, 0), on(u, 0), on(u, LINK.top), slope(u, LINK.top), look("concrete", [0.4, 0.38, 0.35], OPEN));
  }
  const steps = [12, 20, 30][w.detail];
  const lean = 1 / Math.hypot(1, 0.24);
  const away = [0, 0.24 * lean, lean];
  for (const [u, v, radius] of [[2.4, 2.5, 1.5], [6, 3, 1.5], [9.4, 3.2, 1.2]]) {
    const middle = slope(u, v, 0.02);
    w.turned(middle, away, [[0, radius + 0.12], [0.14, radius + 0.12], [0.16, radius], [0.04, radius - 0.06], [0.03, 0.01]], steps, PAINTS.black(0.02));
    for (let slat = 0; slat < 7; slat += 1) {
      const high = (slat / 6 - 0.5) * 1.7 * radius;
      const half = Math.sqrt(Math.max(radius * radius - high * high, 0)) * 0.94;
      const row = add(middle, [0, high * lean, -high * 0.24 * lean]);
      w.bar(add(row, [-half, 0.02, 0.09]), add(row, [half, 0.02, 0.09]), 0.1, 0.05, PAINTS.steel(OPEN));
    }
  }
  slab(w, 59.6, 72.4, -33.6, -30.2, 0.03, PAINTS.grate(OPEN));
  w.railing([[60, 0, -33.4], [71.8, 0, -33.4]], PAINTS.yellow(OPEN), { high: 1.1, step: 2, bars: 2 });
  shine.push(wallLamp(w, slope, [4.2, 4.9], [1, 0.86, 0.66], { long: 1.4 }));
  return shine;
}

// The hall before the Hangar: padded white walls in cold light, and steel frames with
// nets for a floor, through which old machines are seen.
export function buildNetHall(w) {
  const shine = [];
  const { left, right, back, front, low } = NET_PIT;
  const dark = PAINTS.dark(OPEN);
  const pad = look("quilt", [0.27, 0.3, 0.35], OPEN);
  const south = plane([LINK.right, 0, LINK.front], [-1, 0]);
  const north = plane([59, 0, -10], [1, 0]);
  for (const [on, from, to] of [[south, 0.6, 15], [north, 0.4, 13.2]]) {
    const count = 5;
    const wide = (to - from) / count;
    for (let index = 0; index < count; index += 1) {
      const u = from + index * wide;
      lump(w, on, [u + 0.16, u + wide - 0.16, 1.3, 4.7], 0, 0.22, pad);
      lump(w, on, [u - 0.12, u + 0.12, 0, LINK.top], 0, 0.42, dark);
      // Every second panel has a lamp at its foot.
      if (index % 2 === 0) {
        lump(w, on, [u + 0.4, u + wide - 0.4, 0.62, 0.78], 0, 0.16, look("lamp", [0.8, 0.9, 1], 1));
        shine.push([...on(u + wide / 2, 0.7, 0.5), 3.2, 0.7, 0.84, 1, 0.5]);
      }
      lump(w, on, [u + 0.12, u + wide - 0.12, 0.9, 1.2], 0, 0.3, PAINTS.steel(OPEN));
    }
    lump(w, on, [from, to, 4.8, 5.1], 0, 0.4, dark);
  }
  // The hollow under the floor, and the frames with nets over it.
  const shell = look("concrete", [0.2, 0.22, 0.25], 0.01);
  slab(w, left, right, back, front, low, look("deck", [0.2, 0.22, 0.24], 0.01));
  for (const [on, long] of [[plane([left, 0, back], [1, 0]), right - left], [plane([right, 0, front], [-1, 0]), right - left], [plane([left, 0, front], [0, -1]), front - back], [plane([right, 0, back], [0, 1]), front - back]]) {
    patch(w, on, [0, long, low, 0], shell);
  }
  slab(w, left, right, back, front, -0.03, look("net", [0.3, 0.34, 0.38], 0.02));
  const [across, along] = [7, 3];
  const bar = look("steel", [0.42, 0.48, 0.54], OPEN);
  for (let index = 0; index <= across; index += 1) {
    const x = left + ((right - left) * index) / across;
    w.bar([x, 0, back], [x, 0, front], 0.1, 0.1, bar);
    for (let row = 0; row <= along; row += 1) {
      const z = back + ((front - back) * row) / along;
      w.turned([x, 0.02, z], [0, 1, 0], [[0, 0.2], [0.05, 0.2], [0.06, 0.02]], 8, bar);
    }
  }
  for (let row = 0; row <= along; row += 1) {
    const z = back + ((front - back) * row) / along;
    w.bar([left, 0.005, z], [right, 0.005, z], 0.1, 0.1, bar);
  }
  // The machines: a long rail, a drum on its side with ribs, boxes and pipes.
  const middle = (back + front) / 2;
  const steel = look("steel", [0.46, 0.5, 0.54], OPEN);
  for (const z of [middle - 0.5, middle + 0.5]) {
    w.box([(left + right) / 2, low + 0.12, z], [right - left - 0.4, 0.24, 0.16], PAINTS.steel(OPEN));
  }
  w.turned([left + 3.4, low + 1.1, middle], [1, 0, 0], [[0, 0.1], [0.1, 0.6], [0.5, 0.8], [2.4, 0.8], [2.6, 0.6], [3.1, 0.56], [3.3, 0.3], [3.4, 0.02]], [10, 16, 24][w.detail], steel);
  for (let index = 0; index < 4; index += 1) {
    w.turned([left + 4.1 + index * 0.5, low + 1.1, middle], [1, 0, 0], [[0, 0.8], [0.02, 0.92], [0.14, 0.92], [0.16, 0.8]], [10, 16, 24][w.detail], PAINTS.dark(OPEN));
  }
  w.box([left + 9.4, low + 0.7, middle - 0.2], [2, 1, 1.6], steel, "bottom");
  w.box([left + 9.4, low + 1.3, middle - 0.2], [1.4, 0.24, 1], PAINTS.blue(OPEN));
  w.box([left + 1.6, low + 0.5, middle + 0.6], [1.6, 1, 1.2], PAINTS.grate(OPEN), "bottom");
  pipes(w, [[left, low + 0.5, back + 0.5], [right, low + 0.5, back + 0.5]], 3, 0.12, steel, [0, 0.36, 0]);
  pipes(w, [[left, low + 0.3, front - 0.4], [right, low + 0.3, front - 0.4]], 2, 0.16, PAINTS.dark(OPEN), [0, 0.4, 0]);
  shine.push([left + 6.6, low + 1.6, middle + 1.4, 4, 0.5, 0.72, 0.9, 0.16]);
  // Beams with long cold lamps, bottles of gas, a trolley, and cables.
  for (let index = 0; index < 4; index += 1) {
    const x = left + 1.4 + index * 3.6;
    girder(w, [x, LINK.top - 0.7, -10], [x, LINK.top - 0.7, LINK.front], 0.34, dark);
    if (index < 3) {
      shine.push(ceilingLamp(w, [x + 1.8, LINK.top - 0.5, middle - 1.2 + (index % 2) * 2.4], [2.6, 0.2], [0.78, 0.89, 1], { size: 3 }));
    }
  }
  for (const [x, z] of [[72.6, -9.5], [73.2, -9.5], [73.8, -9.4]]) {
    barrel(w, [x, 0, z], 0.26, 1.5, look("steel", [0.3, 0.4, 0.56], OPEN));
  }
  rope(w, [60, LINK.top - 0.6, -9.4], [66, LINK.top - 0.6, -5], 0.7, PAINTS.black(OPEN), { thick: 0.05 });
  rope(w, [66, LINK.top - 0.6, -9.4], [73, LINK.top - 0.6, -4.8], 0.8, PAINTS.black(OPEN), { thick: 0.05 });
  slab(w, 48.6, 52.4, -9.4, -5, 0.03, look("cloth", [0.04, 0.09, 0.4], OPEN));
  crate(w, [56.6, 0, -5.4], [1.6, 0.9, 1.1], PAINTS.white(OPEN), 0);
  return shine;
}
