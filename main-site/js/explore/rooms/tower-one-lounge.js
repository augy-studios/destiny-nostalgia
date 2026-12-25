// Explore: the small bar in the lowest part of the Hangar of the Tower of the first
// Destiny, inside the hull of an old cargo ship: the round music player on its wall,
// the counter under three cold lamps, the leather sofas and the slanting girders.
import { JUKEBOX, LEVELS, LOUNGE_BAR } from "./tower-one-plan.js";
import { crate, look, signAt, slab, table, tube } from "./tower-one-parts.js";
import { chanceAt } from "./spacewalk-welder.js";

const IN = 0.1;
const Y = LEVELS.hangar;
const HULL = look("steel", [0.17, 0.17, 0.19], IN);
const RIB = look("steel", [0.25, 0.25, 0.28], IN);
const BLACK = look("steel", [0.11, 0.11, 0.13], IN);
const PALE = look("steel", [0.66, 0.7, 0.76], IN);
const RUST = look("steel", [0.42, 0.17, 0.12], IN);
const LEATHER = look("cloth", [0.6, 0.06, 0.06], IN);
const BLUE = look("steel", [0.2, 0.21, 0.25], IN);

// The place of an angle on a round, in the plane of the player.
function onRound(angle, radius, depth) {
  return [Math.cos(angle) * radius, Math.sin(angle) * radius, depth];
}

// Part of a flat ring that stands out from the wall, with its outer and inner edge.
function ringPart(w, [inner, outer], [back, front], [from, to], steps, paint) {
  for (let step = 0; step < steps; step += 1) {
    const one = from + ((to - from) * step) / steps;
    const two = from + ((to - from) * (step + 1)) / steps;
    w.quad(onRound(one, inner, front), onRound(one, outer, front), onRound(two, outer, front), onRound(two, inner, front), paint);
    w.quad(onRound(one, outer, back), onRound(two, outer, back), onRound(two, outer, front), onRound(one, outer, front), paint);
    w.quad(onRound(two, inner, back), onRound(one, inner, back), onRound(one, inner, front), onRound(two, inner, front), paint);
  }
}

// The music player: a great round loudspeaker with a pale rim, and before it an arch
// with a round blue screen. In its own frame, z is the way it looks.
function buildJukebox(w, flares) {
  const [x, y, z] = JUKEBOX.at;
  const steps = [28, 48, 64][w.detail];
  const full = Math.PI * 2;
  const white = look("steel", [0.84, 0.92, 0.96], IN);
  const screen = look("lamp", [0.12, 0.62, 0.85], 0.42);
  w.within([x, y, z], [0, 0, -1], [0, 1, 0], [1, 0, 0], () => {
    w.turned([0, 0, -0.5], [0, 0, 1], [[0, 1.2], [0.42, 1.2], [0.5, 1.02]], steps, BLACK);
    ringPart(w, [0.98, 1.14], [-0.1, 0.12], [0, full], steps, white);
    // Two more pieces of rim lie outside it, up on one side and down on the other.
    ringPart(w, [1.17, 1.32], [-0.12, 0.05], [Math.PI * 0.72, Math.PI * 1.12], Math.round(steps * 0.3), white);
    ringPart(w, [1.17, 1.32], [-0.12, 0.05], [Math.PI * 1.66, Math.PI * 2.02], Math.round(steps * 0.3), white);
    // The loudspeaker bulges out of it, with rings of small holes.
    w.turned([0, 0, 0], [0, 0, 1], [[0.02, 0.98], [0.05, 0.93], [0.1, 0.72], [0.15, 0.46], [0.17, 0.02]], steps, look("steel", [0.3, 0.33, 0.43], IN));
    if (w.detail > 0) {
      for (let row = 0; row < 5; row += 1) {
        const radius = 0.52 + row * 0.09;
        const depth = 0.158 - row * 0.022;
        const holes = Math.round(radius * 26 * w.detail);
        for (let hole = 0; hole < holes; hole += 1) {
          const [holeX, holeY] = onRound(((hole + (row % 2) * 0.5) / holes) * full, radius, 0);
          const half = 0.013;
          w.quad([holeX - half, holeY - half, depth], [holeX + half, holeY - half, depth], [holeX + half, holeY + half, depth], [holeX - half, holeY + half, depth], BLACK);
        }
      }
    }
    // The arch: a pale collar, then the dark panel with its pale outline.
    ringPart(w, [0.3, 0.46], [0.1, 0.24], [Math.PI * -0.12, Math.PI * 1.2], Math.round(steps * 0.7), white);
    ringPart(w, [0.235, 0.29], [0.16, 0.36], [0, Math.PI], Math.round(steps * 0.5), white);
    for (const side of [-1, 1]) {
      w.box([side * 0.2625, -0.56, 0.26], [0.055, 1.12, 0.2], white);
    }
    w.turned([0, 0, 0.14], [0, 0, 1], [[0, 0.235], [0.18, 0.235], [0.18, 0.02]], steps, BLACK);
    w.box([0, -0.56, 0.23], [0.47, 1.12, 0.17], BLACK);
    // The round screen with a wave of sound on it, and a slot of light below.
    w.turned([0, 0, 0.322], [0, 0, 1], [[0, 0.175], [0.012, 0.165], [0.012, 0.01]], steps, screen);
    ringPart(w, [0.178, 0.198], [0.32, 0.345], [0, full], steps, look("lamp", [0.3, 0.85, 1], 0.5));
    for (let bar = 0; bar < 13; bar += 1) {
      const high = 0.02 + 0.13 * chanceAt(bar, 4, 501) * (1 - Math.abs(bar - 6) / 8);
      w.box([(bar - 6) * 0.021, 0, 0.342], [0.009, high, 0.008], look("lamp", [0.85, 1, 1], 0.62));
    }
    w.box([0, -0.42, 0.322], [0.22, 0.05, 0.02], look("lamp", [0.4, 0.95, 1], 0.6));
    w.box([0, -0.52, 0.32], [0.26, 0.09, 0.02], RIB);
    w.box([0, -0.68, 0.32], [0.3, 0.02, 0.02], RIB);
    // The desk before it: a dark arm with a bright screen and a dark one, both tilted.
    w.bar([0.1, -1.1, 0.2], [0.42, -1.02, 0.86], 0.14, 0.12, BLACK);
    w.box([0.1, -1.55, 0.2], [0.5, 1, 0.4], BLACK, "bottom");
    w.quad([0.18, -1.12, 0.98], [0.62, -1.12, 0.98], [0.62, -0.72, 0.74], [0.18, -0.72, 0.74], look("lamp", [0.3, 0.88, 1], 0.5));
    w.quad([0.6, -1.14, 0.96], [0.2, -1.14, 0.96], [0.2, -0.74, 0.72], [0.6, -0.74, 0.72], BLACK);
    w.box([0.4, -1.14, 0.99], [0.5, 0.05, 0.06], RIB);
    w.quad([-0.34, -1.1, 0.86], [0.06, -1.1, 0.86], [0.06, -0.8, 0.68], [-0.34, -0.8, 0.68], RIB);
    w.quad([0.06, -1.12, 0.84], [-0.34, -1.12, 0.84], [-0.34, -0.82, 0.66], [0.06, -0.82, 0.66], BLACK);
  });
  flares.push([x + 0.5, y, z, 1.7, 0.3, 0.85, 1, 0.3]);
  flares.push([x + 1, y - 0.92, z - 0.4, 1.1, 0.4, 0.9, 1, 0.3]);
}

// The wall of the old hull with the player on it: slats between ribs, a bench on bent
// legs, and a shelf with blue cases, red canisters and trophies.
function buildHullWall(w) {
  const { left, back, front, top } = LOUNGE_BAR;
  const long = front - back;
  w.quad([left, Y, front], [left, Y, back], [left, top, back], [left, top, front], BLACK);
  for (let row = 0; row < 7; row += 1) {
    w.box([left + 0.1, Y + 0.95 + row * 0.42, (front + back) / 2], [0.12, 0.3, long], HULL, "left top bottom");
  }
  const ribs = 9;
  for (let rib = 0; rib <= ribs; rib += 1) {
    const z = back + 0.2 + ((long - 0.4) * rib) / ribs;
    if (Math.abs(z - JUKEBOX.at[2]) > 1.3) {
      w.box([left + 0.17, Y + 2.2, z], [0.16, 2.9, 0.16], RIB, "left");
    }
    // The bent legs of the bench.
    w.pipe([[left + 0.62, Y + 0.6, z], [left + 0.42, Y + 0.42, z], [left + 0.36, Y + 0.2, z], [left + 0.52, Y, z]], 0.06, RIB, 5);
  }
  w.box([left + 0.42, Y + 0.66, (front + back) / 2], [0.62, 0.1, long - 0.3], HULL, "left");
  // The shelf above, open over the player.
  const cans = look("steel", [0.72, 0.09, 0.07], IN);
  for (const [from, to] of [[back + 0.2, JUKEBOX.at[2] - 1.7], [JUKEBOX.at[2] + 1.7, front - 0.4]]) {
    const middle = (from + to) / 2;
    w.box([left + 0.45, Y + 3.75, middle], [0.7, 0.07, to - from], RIB);
    const count = Math.floor((to - from) / 0.62);
    for (let index = 0; index < count; index += 1) {
      const z = from + 0.3 + index * 0.62;
      if (from < JUKEBOX.at[2] - 3 && index > 1) {
        w.turned([left + 0.46, Y + 3.79, z], [0, 1, 0], [[0, 0.2], [0.42, 0.2], [0.5, 0.12], [0.56, 0.12], [0.56, 0.01]], [6, 8, 12][w.detail], cans);
      } else {
        w.box([left + 0.44, Y + 4.02, z], [0.5, 0.46, 0.54], BLUE, "bottom");
      }
    }
  }
  for (let index = 0; index < 4; index += 1) {
    // Red cables droop under it.
    const z = back + 1 + index * 0.9;
    w.pipe([[left + 0.72, Y + 3.7, z], [left + 0.78, Y + 3.36, z + 0.3], [left + 0.76, Y + 3.3, z + 0.6], [left + 0.72, Y + 3.7, z + 0.95]], 0.025, RUST, 4);
  }
  // Blue cases stand over the player too, high up under the roof.
  for (let index = 0; index < 5; index += 1) {
    w.box([left + 0.4, Y + 4.28, JUKEBOX.at[2] - 1.25 + index * 0.62], [0.6, 0.5, 0.56], [BLUE, HULL, RIB][index % 3]);
  }
  w.box([left + 0.42, Y + 4, JUKEBOX.at[2]], [0.7, 0.06, 3.3], RIB);
}

// A rifle that hangs along a line, pale and simple.
function rifle(w, from, to) {
  const at = (share, lift) => {
    return [0, 1, 2].map((axis) => {
      return from[axis] + (to[axis] - from[axis]) * share + [0, lift, 0][axis];
    });
  };
  w.bar(at(0, 0), at(1, 0), 0.07, 0.09, PALE, { hasEnds: true });
  w.bar(at(0.05, -0.06), at(0.5, -0.03), 0.09, 0.16, RIB, { hasEnds: true });
  w.bar(at(0.2, 0.09), at(0.45, 0.09), 0.05, 0.06, RIB, { hasEnds: true });
}

// The girders that lean over the bar, as ladders of steel.
function buildGirders(w) {
  const { middle, counter, top } = LOUNGE_BAR;
  for (const side of [-1, 1]) {
    for (const deep of [0, -0.9]) {
      w.bar([middle + side * 3.6, Y, counter + 0.9 + deep], [middle + side * 6.3, top, counter + 0.9 + deep], 0.46, 0.34, RIB, { up: [0, 0, 1] });
    }
    for (let step = 0; step < 8; step += 1) {
      const share = (step + 0.5) / 8;
      const x = middle + side * (3.6 + 2.7 * share);
      const y = Y + (top - Y) * share;
      w.bar([x, y, counter + 0.9], [x, y, counter], 0.12, 0.12, HULL);
    }
    w.quad([middle + side * 3.75, Y, counter + 0.4], [middle + side * 6.45, top, counter + 0.4], [middle + side * 6.45, top, counter - 0.1], [middle + side * 3.75, Y, counter - 0.1], HULL);
  }
  // What hunters have brought home: a horned skull and rifles on the left girder.
  const bone = look("stone", [0.68, 0.7, 0.66], IN);
  const [skullX, skullY, skullZ] = [middle - 5.4, Y + 3.9, counter + 1.2];
  w.turned([skullX, skullY + 0.24, skullZ], [0.1, -1, 0.3], [[0, 0.06], [0.08, 0.2], [0.24, 0.22], [0.4, 0.14], [0.62, 0.07], [0.64, 0.01]], 8, bone);
  for (const side of [-1, 1]) {
    w.pipe([[skullX + side * 0.14, skullY + 0.2, skullZ], [skullX + side * 0.4, skullY + 0.3, skullZ + 0.04], [skullX + side * 0.5, skullY + 0.58, skullZ + 0.1]], 0.045, bone, 5);
    w.box([skullX + side * 0.09, skullY + 0.06, skullZ + 0.2], [0.08, 0.07, 0.05], BLACK);
  }
  rifle(w, [middle - 5, Y + 3.2, counter + 1.1], [middle - 4.3, Y + 1.9, counter + 1.1]);
  rifle(w, [middle + 4.4, Y + 2, counter + 1.1], [middle + 5.2, Y + 3.4, counter + 1.1]);
}

// The bar itself, the bright mist behind it and what stands on it.
function buildCounter(w, flares) {
  const { middle, counter, back, top } = LOUNGE_BAR;
  w.box([middle, Y + 0.52, counter], [6.6, 1.04, 0.8], RUST, "bottom");
  for (let index = 0; index < 5; index += 1) {
    // Panels with crossed bars along its front.
    const x = middle - 2.6 + index * 1.3;
    w.box([x, Y + 0.55, counter + 0.42], [1.1, 0.7, 0.05], look("steel", [0.36, 0.13, 0.1], IN), "back");
    w.bar([x - 0.5, Y + 0.25, counter + 0.46], [x + 0.5, Y + 0.85, counter + 0.46], 0.05, 0.03, RUST);
    w.bar([x - 0.5, Y + 0.85, counter + 0.47], [x + 0.5, Y + 0.25, counter + 0.47], 0.05, 0.03, RUST);
  }
  w.box([middle, Y + 1.09, counter], [7, 0.1, 1.1], look("steel", [0.42, 0.3, 0.27], IN));
  const [glass, orange, red] = [look("glass", [0.2, 0.3, 0.26], 0.3), look("lamp", [1, 0.45, 0.12], 0.45), look("steel", [0.78, 0.1, 0.08], IN)];
  for (const [across, radius, high, paint] of [[-2.9, 0.06, 0.34, glass], [-2.72, 0.05, 0.28, glass], [-1.3, 0.05, 0.3, glass], [0.4, 0.07, 0.2, PALE], [1.5, 0.17, 0.18, red], [2.1, 0.26, 0.24, red], [2.8, 0.06, 0.32, glass], [2.95, 0.05, 0.26, glass]]) {
    w.turned([middle + across, Y + 1.14, counter + 0.1], [0, 1, 0], [[0, radius], [high * 0.6, radius], [high * 0.75, radius * 0.45], [high, radius * 0.4], [high, 0.01]], 8, paint);
  }
  w.box([middle - 2.2, Y + 1.36, counter - 0.1], [0.5, 0.42, 0.1], BLACK);
  w.quad([middle - 2.42, Y + 1.18, counter - 0.04], [middle - 1.98, Y + 1.18, counter - 0.04], [middle - 1.98, Y + 1.54, counter - 0.04], [middle - 2.42, Y + 1.54, counter - 0.04], orange);
  flares.push([middle - 2.2, Y + 1.36, counter + 0.1, 0.9, 1, 0.5, 0.2, 0.3]);
  // Behind it: the back of the hull with shelves, bottles and a painted sign.
  w.quad([middle - 6.6, Y, back + 0.3], [middle + 6.6, Y, back + 0.3], [middle + 6.6, top, back + 0.3], [middle - 6.6, top, back + 0.3], look("panel", [0.24, 0.24, 0.27], IN));
  signAt(w, [middle - 2, Y + 2.2, back + 0.36], [0.0001, 1], 0.9, 0.9, "vanguard", [0.24, 0.24, 0.27], IN);
  for (const level of [1.5, 2.1]) {
    w.box([middle + 1.4, Y + level, back + 0.5], [2.8, 0.05, 0.3], RIB);
    for (let index = 0; index < 9; index += 1) {
      const high = 0.2 + 0.16 * chanceAt(index, Math.round(level * 10), 510);
      w.box([middle + 0.2 + index * 0.3, Y + level + 0.025 + high / 2, back + 0.5], [0.1, high, 0.1], [glass, PALE, BLUE][index % 3], "bottom");
    }
  }
  for (const across of [-6.4, -4.8, -3.2]) {
    // The three bright lamps under the roof, with smoke in their light.
    const at = [middle + across, Y + 3.7, counter + 3];
    flares.push(tube(w, [at[0] - 0.52, at[1], at[2]], [at[0] + 0.52, at[1], at[2]], [0.9, 0.95, 1], 1, 0.2));
    flares.push([at[0], at[1], at[2] + 0.2, 2.6, 0.8, 0.86, 1, 0.34]);
    flares.push([at[0] + 0.3, at[1] - 0.9, at[2] + 0.8, 2.2, 0.8, 0.86, 1, 10.3], [at[0] - 0.4, at[1] - 1.5, at[2] + 1.6, 2.1, 0.8, 0.86, 1, 10.22]);
    for (const side of [-0.5, 0.5]) {
      w.bar([at[0] + side, at[1] + 0.1, at[2]], [at[0] + side, top, at[2]], 0.03, 0.03, BLACK);
    }
  }
}

// A red leather seat with thick cushions and rolled arms. `way` is where it looks.
function couch(w, [x, y, z], way, wide) {
  const angle = Math.atan2(way[0], way[1]);
  const sides = [6, 8, 12][w.detail];
  w.within([x, y, z], [Math.cos(angle), 0, -Math.sin(angle)], [0, 1, 0], [Math.sin(angle), 0, Math.cos(angle)], () => {
    w.box([0, 0.14, 0], [wide, 0.22, 0.86], BLACK, "bottom");
    const count = Math.max(1, Math.round(wide / 0.85));
    const each = (wide - 0.4) / count;
    for (let index = 0; index < count; index += 1) {
      const aside = -wide / 2 + 0.2 + each * (index + 0.5);
      w.box([aside, 0.36, 0.05], [each - 0.03, 0.24, 0.78], LEATHER, "bottom");
      w.within([aside, 0.72, -0.34], [1, 0, 0], [0, 0.97, -0.24], [0, 0.24, 0.97], () => {
        w.box([0, 0, 0], [each - 0.03, 0.56, 0.2], LEATHER, "bottom");
      });
    }
    w.turned([-wide / 2 + 0.1, 0.98, -0.46], [1, 0, 0], [[0, 0.02], [0, 0.13], [wide - 0.2, 0.13], [wide - 0.2, 0.02]], sides, LEATHER);
    for (const side of [-1, 1]) {
      w.box([side * (wide / 2 - 0.09), 0.36, 0], [0.18, 0.5, 0.86], LEATHER, "bottom");
      w.turned([side * (wide / 2 - 0.09), 0.62, -0.42], [0, 0, 1], [[0, 0.02], [0, 0.14], [0.86, 0.14], [0.88, 0.02]], sides, LEATHER);
    }
  });
}

// The bar in the Hangar, from its roof to its sofas.
export function buildLounge(w) {
  const flares = [];
  const { left, right, back, front, middle, counter, top } = LOUNGE_BAR;
  buildHullWall(w);
  buildJukebox(w, flares);
  buildGirders(w);
  buildCounter(w, flares);
  // The roof with beams, and red cloth hanging from its edge.
  slab(w, left, right, back + 0.1, front, top, HULL);
  slab(w, left, right, back + 0.1, front, top + 0.3, HULL);
  w.quad([left, top, front], [right, top, front], [right, top + 0.3, front], [left, top + 0.3, front], RIB);
  for (let index = 1; index < 6; index += 1) {
    const z = back + ((front - back) * index) / 6;
    w.bar([left, top - 0.14, z], [right, top - 0.14, z], 0.26, 0.24, RIB);
  }
  const cloth = look("cloth", [0.38, 0.06, 0.07], IN);
  for (const [from, to, low] of [[left + 0.6, left + 4.2, 1], [middle - 1.6, middle + 2.2, 0.8], [right - 4, right - 0.6, 1.1]]) {
    w.skin([0, 0.5, 1].map((share) => {
      return [0, 1, 2, 3, 4, 5, 6].map((step) => {
        const along = step / 6;
        const sag = low * share * (0.72 + 0.28 * Math.sin(along * Math.PI));
        return [from + (to - from) * along, top - 0.02 - sag, front - 0.24 + 0.1 * (step % 2) * share];
      });
    }), cloth, { isRound: true });
  }
  // The floor: plates of steel with a rug of dark red hide before the player.
  slab(w, left, right, back + 0.3, front, Y + 0.02, look("deck", [0.2, 0.2, 0.23], IN));
  // Bright strips of metal cross each other in it.
  const strip = look("steel", [0.36, 0.37, 0.41], IN);
  for (let index = 0; index < 6; index += 1) {
    const x = left + 2.2 + index * 2.4;
    for (const lean of [-1, 1]) {
      w.bar([x - lean * 2.4, Y + 0.03, front - 0.4], [x + lean * 2.4, Y + 0.03, counter + 1.4], 0.05, 0.02, strip);
    }
  }
  for (const [x, z, wide, long] of [[left + 2.6, JUKEBOX.at[2], 2, 2.7], [middle + 0.6, front - 3.2, 2.2, 1.5]]) {
    const outline = [];
    for (let step = 0; step < 14; step += 1) {
      const angle = (step / 14) * Math.PI * 2;
      const far = 0.82 + 0.3 * chanceAt(step, Math.round(x), 520);
      outline.push([x + Math.cos(angle) * wide * far, Y + 0.04, z - Math.sin(angle) * long * far]);
    }
    for (let step = 0; step < 14; step += 1) {
      const next = (step + 1) % 14;
      w.quad([x, Y + 0.05, z], outline[step], outline[next], [x, Y + 0.05, z], look("cloth", [0.25, 0.06, 0.1], IN));
    }
  }
  w.pipe([[left + 1, Y + 0.06, front - 1.4], [left + 1.9, Y + 0.06, front - 1.8], [left + 2.3, Y + 0.06, front - 1.1], [left + 1.5, Y + 0.06, front - 0.7], [left + 1, Y + 0.06, front - 1.3]], 0.04, RIB, 5);

  // The leather sofa with red cases behind it, and a table with a bottle.
  couch(w, [middle - 0.6, Y, front - 2.4], [0.0001, -1], 2.6);
  // Two more by the player, a long one and a single one.
  couch(w, [left + 3.6, Y, JUKEBOX.at[2] - 3.4], [-0.35, 1], 2.4);
  couch(w, [left + 2.2, Y, JUKEBOX.at[2] + 2.7], [0.5, -1], 1.1);
  table(w, [left + 4.9, Y, JUKEBOX.at[2] - 1.2], [0.8, 0.5, 0.8], RUST, 0.4);
  crate(w, [middle - 1.2, Y, front - 1.2], [1.3, 0.95, 0.7], RUST, 0.04);
  crate(w, [middle - 1.1, Y + 0.95, front - 1.2], [0.9, 0.5, 0.6], look("steel", [0.62, 0.13, 0.1], IN), -0.05);
  crate(w, [middle + 0.4, Y, front - 1.3], [1, 0.7, 0.7], RUST, -0.06);
  table(w, [middle + 1.7, Y, front - 3], [1.2, 0.72, 0.8], look("wood", [0.4, 0.22, 0.14], IN));
  w.turned([middle + 1.5, Y + 0.72, front - 3], [0, 1, 0], [[0, 0.06], [0.2, 0.06], [0.27, 0.025], [0.36, 0.025]], 8, look("glass", [0.3, 0.14, 0.06], 0.3));
  for (const [x, z] of [[1.8, -2.86], [1.98, -3.1]]) {
    w.turned([middle + x, Y + 0.72, front + z], [0, 1, 0], [[0, 0.045], [0.11, 0.05]], 7, look("glass", [0.4, 0.2, 0.1], 0.3));
  }
  // On the right two sofas face each other over a table, with pale crates beside them.
  couch(w, [right - 1.1, Y, -86.2], [-1, 0.0001], 3);
  couch(w, [right - 2.8, Y, -89], [0.0001, 1], 2.4);
  table(w, [right - 2.6, Y, -86.2], [0.8, 0.7, 1.6], look("wood", [0.42, 0.26, 0.18], IN));
  crate(w, [right - 1.2, Y, counter + 1.6], [1.3, 1.1, 1.1], PALE, 0.05);
  crate(w, [right - 1.2, Y + 1.1, counter + 1.6], [1, 0.6, 0.9], look("steel", [0.6, 0.2, 0.16], IN), -0.08);
  crate(w, [left + 1.5, Y, front - 3], [1.2, 1, 1], PALE, 0.1);
  crate(w, [left + 1.5, Y + 1, front - 3], [0.9, 0.5, 0.8], look("wood", [0.6, 0.36, 0.18], IN), 0.02);
  // Things that people have left: coats on hooks, helmets, mugs, boxes and a lamp.
  for (const [index, across] of [0.5, 1.2, 1.9].entries()) {
    const at = [left + 0.22, Y + 2, JUKEBOX.at[2] + 2.5 + across];
    w.skin([[0, 0.12, 0.1], [-0.3, 0.24, 0.16], [-1.15, 0.3, 0.2]].map(([down, half, deep]) => {
      return [[at[0], at[1] + down, at[2] - half], [at[0] + deep, at[1] + down, at[2] - half * 0.5], [at[0] + deep, at[1] + down, at[2] + half * 0.5], [at[0], at[1] + down, at[2] + half]];
    }), [look("cloth", [0.36, 0.05, 0.05], IN), look("cloth", [0.2, 0.18, 0.17], IN), look("cloth", [0.16, 0.17, 0.21], IN)][index]);
  }
  for (const [x, y, z, paint] of [[left + 4.9, 0.5, JUKEBOX.at[2] - 1.3, PALE], [left + 1.3, 1.5, front - 3, look("steel", [0.6, 0.2, 0.1], IN)]]) {
    w.turned([x, Y + y, z], [0, 1, 0], [[0, 0.13], [0.14, 0.17], [0.27, 0.11], [0.31, 0.01]], [7, 9, 12][w.detail], paint);
  }
  crate(w, [left + 0.9, Y, JUKEBOX.at[2] + 1.9], [0.9, 0.7, 0.7], PALE, 0.3);
  crate(w, [left + 1, Y + 0.7, JUKEBOX.at[2] + 1.9], [0.6, 0.4, 0.5], RUST, -0.2);
  crate(w, [left + 1.1, Y, JUKEBOX.at[2] - 2.4], [1.1, 0.8, 0.8], RUST, -0.2);
  crate(w, [left + 1.1, Y + 0.8, JUKEBOX.at[2] - 2.4], [0.8, 0.5, 0.6], PALE, 0.1);
  for (const [x, y, z, size] of [[left + 2.4, 2, JUKEBOX.at[2] + 0.8, 1.9], [middle - 1, 2.3, -87.4, 2.2], [left + 4.6, 2.6, JUKEBOX.at[2] - 0.6, 2.4]]) {
    flares.push([x, Y + y, z, size, 0.6, 0.72, 0.9, 10.15]);
  }
  // Warm lamps on the right wall of the hull.
  w.quad([right, Y, back], [right, Y, front - 5], [right, top, front - 5], [right, top, back], HULL);
  for (const z of [counter + 0.6, counter + 4]) {
    flares.push(tube(w, [right - 0.12, Y + 2.1, z], [right - 0.12, Y + 3, z], [1, 0.36, 0.18], 0.8, 0.12));
  }
  return flares;
}
