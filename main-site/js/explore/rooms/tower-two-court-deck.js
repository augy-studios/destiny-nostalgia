// Explore: the deck in the west of the Courtyard in the Tower of Destiny 2, where Shaxx
// has his place: plates and gratings, the round red floor under a frame with red cloth,
// torn flags, trophies on wires, screens and cases, and small trees at the edge.
import { BANSHEE, GALLERY, LEVELS } from "./tower-two-plan.js";
import { DECK, RED_FLOOR } from "./tower-two-court-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, ceilingLamp, crate, flatRing, girder, look, lump, patch, pipes, plane, rack, sail, sign, signOn, slab, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

const ROOF = LEVELS.roof;
const CEILING = ROOF - 0.7;
const PLATE = look("plate", [0.56, 0.57, 0.62]);
const FRAME = look("marble", [0.66, 0.65, 0.66]);
const RED = look("cloth", [0.8, 0.1, 0.09]);
const TEAL = look("steel", [0.36, 0.52, 0.48]);
const PALE_SIGN = [0.8, 0.1, 0.09];

// A torn red flag on a post, which the wind blows along +z, with white wings on it.
function tornFlag(w, [x, y, z], seed) {
  const rows = [6, 8, 12][w.detail];
  const wave = (far, up) => {
    return [x + 0.16 * Math.sin(far * 2.3 + seed) * Math.min(far, 1), y + up - 0.05 * far * far, z + far];
  };
  const body = 1.75;
  const lines = [];
  for (let index = 0; index <= rows; index += 1) {
    lines.push([0, 0.8, 1.6, 2.4].map((up) => {
      return wave((body * index) / rows, up);
    }));
  }
  w.skin(lines, RED, { sharp: 0.1 });
  // Its torn end: strips of all lengths.
  const strips = 7;
  for (let index = 0; index < strips; index += 1) {
    const low = (2.4 * index) / strips;
    const high = low + (2.4 / strips) * (0.7 + 0.3 * chanceAt(index, seed, 201));
    const long = 0.5 + 1.2 * chanceAt(index, seed, 202);
    const parts = 3;
    for (let part = 0; part < parts; part += 1) {
      const at = (share, edge) => {
        const thin = (edge - (low + high) / 2) * (1 - share * 0.8) + (low + high) / 2 + 0.16 * Math.sin(share * 5 + index);
        return wave(body + long * share, thin);
      };
      const [one, two] = [part / parts, (part + 1) / parts];
      w.quad(at(one, low), at(two, low), at(two, high), at(one, high), RED);
    }
  }
  for (const out of [-0.025, 0.025]) {
    const spot = (far, up) => {
      return add(wave(far, up), [out, 0, 0]);
    };
    let ends = [spot(0.12, 0.45), spot(1.62, 0.45), spot(1.62, 1.95), spot(0.12, 1.95)];
    if (out > 0) {
      ends = [ends[1], ends[0], ends[3], ends[2]];
    }
    sign(w, ends, "wings", PALE_SIGN);
  }
}

// The frame of pale steel over the round floor, its red cloth and the flags on it.
function tent(w) {
  const { high } = DECK;
  const [left, right, back, front] = [-31.4, -20.6, 34.9, 42.3];
  const top = 6.3;
  for (const x of [left, right]) {
    for (const z of [back, front]) {
      for (const [one, two] of [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]]) {
        w.bar([x + one, high, z + two], [x + one, top, z + two], 0.12, 0.12, FRAME);
      }
      // Panels of red between its corners.
      w.box([x, (top + high) / 2 + 0.2, z], [0.47, top - high - 0.8, 0.47], RED, "top bottom");
      w.box([x, high + 0.2, z], [0.8, 0.4, 0.8], PAINTS.dark(), "bottom");
      for (const side of [-1, 1]) {
        w.bar([x, top - 1.2, z], [x + side * 1.1, top, z], 0.1, 0.1, FRAME);
      }
    }
    w.truss([x, top + 0.1, back - 0.4], [x, top + 0.1, front + 0.4], { wide: 0.46, high: 0.46, bay: [2.4, 1.2, 0.8][w.detail], thick: 0.1, strut: 0.05, look: FRAME });
  }
  for (const z of [back, front]) {
    w.truss([left - 0.4, top + 0.1, z], [right + 0.4, top + 0.1, z], { wide: 0.46, high: 0.46, bay: [2.4, 1.2, 0.8][w.detail], thick: 0.1, strut: 0.05, look: FRAME });
  }
  sail(w, [[left, top + 0.5, back - 0.2], [right, top + 0.5, back - 0.2], [right, top + 0.4, front + 0.3], [left, top + 0.4, front + 0.3]], 0.75, RED);
  sail(w, [[right, top + 0.45, back - 0.2], [right + 3.2, ROOF + 0.4, 33.8], [right + 1.6, top - 0.4, 38], [right, top + 0.44, 39.5]], 0.5, RED);
  tornFlag(w, [right, 3.3, front + 0.3], 1);
  tornFlag(w, [left, 3.1, front + 0.3], 4);
  // Wires to the roof beside it.
  for (const x of [left, right]) {
    w.bar([x, top + 0.3, back], [x + 1.4, ROOF + 2.6, 32.6], 0.03, 0.03, PAINTS.black());
  }
}

// The trophies under the cloth: the wreck of a pirate machine, and a horned skull in a net.
function trophies(w) {
  const plateDark = look("steel", [0.44, 0.4, 0.4]);
  const bronze = look("steel", [0.6, 0.4, 0.27]);
  const eye = look("lamp", [0.5, 0.06, 0.02], 0.5);
  const at = [-22.6, 4.7, 38.8];
  w.within(at, [0.72, -0.34, 0.6], [0.32, 0.94, 0.1], [-0.6, 0.1, 0.8], () => {
    // A heavy hunched trunk in plates, then the neck and a long head that hangs down.
    const barrelOf = (rows, paint) => {
      w.skin(rows.map(([along, up, size]) => {
        return Array.from({ length: 8 }, (empty, index) => {
          const turn = ((index + 0.5) / 8) * Math.PI * 2;
          return [along, up + Math.sin(turn) * size * 0.8, Math.cos(turn) * size];
        });
      }), paint, { isRound: true, sharp: 0.9 });
    };
    barrelOf([[-1.5, 0.1, 0.12], [-1.2, 0.1, 0.46], [-0.4, 0.16, 0.74], [0.4, 0.1, 0.62], [0.7, 0, 0.3]], plateDark);
    barrelOf([[0.6, -0.05, 0.22], [1, -0.3, 0.2], [1.1, -0.4, 0.36], [1.6, -0.62, 0.3], [2, -0.86, 0.08]], bronze);
    for (let index = 0; index < 4; index += 1) {
      w.box([-1 + index * 0.44, 0.74 - 0.05 * index * index * 0.4, 0], [0.34, 0.16, 1 - 0.1 * index], bronze);
    }
    for (const side of [-1, 1]) {
      // A wide shoulder plate, an arm of two parts, and three claws.
      w.box([0, 0.5, side * 0.8], [0.9, 0.18, 0.5], bronze);
      w.bar([0.1, 0.2, side * 0.8], [0.7, -0.7, side * 1.1], 0.24, 0.24, plateDark, { hasEnds: true });
      w.bar([0.7, -0.7, side * 1.1], [1.5, -1.2, side * 0.8], 0.18, 0.2, bronze, { hasEnds: true });
      for (const spread of [-0.16, 0, 0.16]) {
        w.bar([1.5, -1.2, side * 0.8 + spread], [1.86, -1.56, side * 0.8 + spread * 1.7], 0.07, 0.07, plateDark);
      }
      w.bar([-1.1, 0, side * 0.36], [-1.5, -0.9, side * 0.5], 0.2, 0.2, plateDark, { hasEnds: true });
      w.box([1.44, -0.4, side * 0.17], [0.1, 0.08, 0.1], eye);
      w.bar([1.1, -0.2, side * 0.3], [0.7, 0.4, side * 0.5], 0.08, 0.08, bronze);
    }
  });
  for (const [aside, along] of [[-1, 0.6], [0.9, -0.5]]) {
    w.bar(add(at, [aside, 0.2, along]), [at[0] + aside * 1.4, 6.5, at[2] + along], 0.03, 0.03, PAINTS.black());
  }
  const bone = look("stone", [0.62, 0.6, 0.46]);
  const skull = [-25.4, 4.2, 36.6];
  w.within(skull, [0.8, -0.35, 0.2], [0.3, 1, 0], [-0.2, 0, 1], () => {
    w.skin([[-1.2, 0.05], [-0.9, 0.2], [-0.2, 0.32], [0.35, 0.46], [0.8, 0.42], [1.1, 0.12]].map(([along, size]) => {
      return Array.from({ length: 14 }, (empty, step) => {
        const turn = (step / 14) * Math.PI * 2;
        return [along, Math.sin(turn) * size * 0.72 + 0.2, Math.cos(turn) * size];
      });
    }), bone, { isRound: true, sharp: 0.2 });
    w.box([-0.2, -0.22, 0], [1.5, 0.12, 0.34], bone);
    for (const side of [-0.34, 0.34]) {
      // Its horns bend up and forward, each a little thinner than the part before.
      w.pipe([[0.5, 0.45, side], [0.7, 0.85, side * 1.9], [1.15, 1.15, side * 2.3], [1.6, 1.2, side * 1.9]], 0.09, bone, 6);
      w.bar([-1, -0.1, side * 0.3], [0.5, 0.05, side * 1.1], 0.1, 0.12, bone);
      w.box([0.32, 0.36, side], [0.26, 0.2, 0.12], PAINTS.black(0.2));
    }
    // The net: thin ropes that sag round it, joined below.
    const rope = look("steel", [0.16, 0.17, 0.18]);
    const lines = [4, 7, 11][w.detail];
    const spot = (along, turn) => {
      return [-1.3 + along * 2.5, 0.22 + Math.sin(turn) * 0.8 * (0.7 + 0.3 * Math.sin(along * 3)), Math.cos(turn) * 0.78];
    };
    for (let index = 0; index < lines; index += 1) {
      for (let step = 0; step < 6; step += 1) {
        const turn = -Math.PI * (0.96 - 0.92 * (step / 6));
        const next = -Math.PI * (0.96 - 0.92 * ((step + 1) / 6));
        const along = index / lines;
        w.bar(spot(along, turn), spot(along + 1 / lines, next), 0.02, 0.02, rope);
        w.bar(spot(along + 1 / lines, turn), spot(along, next), 0.02, 0.02, rope);
      }
    }
  });
  for (const shift of [[-0.9, 0.7, 0.2], [0.8, 0.7, -0.2]]) {
    w.bar(add(skull, shift), [skull[0] + shift[0] * 0.4, 6.4, skull[2] + shift[2]], 0.03, 0.03, PAINTS.black());
  }
}

// Under the roof of the gallery: dark frames, ducts, screens on a thick post, and cases.
function machines(w) {
  const shine = [];
  const { left, back, high } = DECK;
  const block = -31;
  const dark = PAINTS.dark(0.6);
  const wall = plane([block, 0, back], [1, 0]);
  const wide = GALLERY.inner - block;
  slab(w, block, GALLERY.front, back, GALLERY.south, CEILING, PAINTS.shade(0.35));
  patch(w, wall, [0, wide, 0, CEILING], PAINTS.shade(0.4));
  // The edge of the roof over it.
  const edge = plane([left, 0, GALLERY.south], [1, 0]);
  const whole = GALLERY.front + 0.7 - left;
  lump(w, edge, [0, whole, CEILING, ROOF - 0.02], -0.4, 0.5, PAINTS.concrete());
  lump(w, edge, [0, whole, ROOF - 0.1, ROOF + 0.6], -0.1, 0.36, PAINTS.cast());
  w.railing([[left, ROOF + 0.6, GALLERY.south + 0.1], [GALLERY.front + 0.4, ROOF + 0.6, GALLERY.south + 0.1]], PAINTS.dark(), { high: 0.7, step: 2.4, bars: 2 });
  for (let index = 0; index < 4; index += 1) {
    const x = block + 1.6 + index * 3.2;
    girder(w, [x, 0, back + 0.5], [x, CEILING, back + 0.5], 0.42, dark, [1, 0, 0]);
    girder(w, [x, CEILING - 0.25, back + 0.3], [x, CEILING - 0.25, GALLERY.south - 0.4], 0.4, dark);
    if (index < 3) {
      w.bar([x + 0.2, 0.6, back + 0.7], [x + 3, CEILING - 0.5, back + 0.7], 0.16, 0.16, dark);
    }
  }
  for (const [x, size, tall] of [[-28.4, 0.4, 2.9], [-22, 0.34, 3.4], [-21, 0.3, 3]]) {
    w.pipe([[x, high, back + 0.75], [x, tall, back + 0.75], [x + 0.6, tall + 0.8, back + 1.4], [x + 0.6, CEILING, back + 1.4]], size, PAINTS.steel(0.7), [7, 10, 14][w.detail]);
    for (const level of [0.9, 1.9]) {
      w.turned([x, level, back + 0.75], [0, 1, 0], [[0, size], [0.02, size + 0.07], [0.12, size + 0.07], [0.14, size]], [7, 10, 14][w.detail], dark);
    }
  }
  pipes(w, [[block + 0.4, 3.9, back + 0.3], [GALLERY.inner, 3.9, back + 0.3]], 3, 0.09, PAINTS.steel(0.6), [0, 0.8, 0.4]);
  rack(w, [-25.2, high, back + 0.6], [0, 1], [2.6, 2.5], 211, 0.5);
  // The post with its screens.
  const post = [-27.2, high, 32.9];
  w.box([post[0], 2.6, post[2]], [1.7, 4.6, 1.3], PAINTS.shade(0.7), "top bottom");
  w.box([post[0], high + 0.36, post[2]], [2.1, 0.72, 1.7], PAINTS.shade(0.7), "bottom");
  const front = plane([post[0] - 0.85, 0, post[2] + 0.65], [1, 0]);
  const aside = plane([post[0] + 0.85, 0, post[2] + 0.65], [0, -1]);
  for (const [on, long] of [[front, 1.7], [aside, 1.3]]) {
    lump(w, on, [0.06, long - 0.06, 2.5, 3.9], 0, 0.16, PAINTS.black(0.6));
    signOn(w, on, [0.14, long - 0.14, 2.6, 3.8], 0.17, "screen", [0.06, 0.24, 0.3], 0.9);
    lump(w, on, [0.2, long - 0.2, 1.3, 2.1], 0, 0.3, PAINTS.steel(0.7));
    signOn(w, on, [0.3, long - 0.3, 1.4, 2], 0.31, "screen", [0.06, 0.24, 0.3], 0.9);
  }
  shine.push([post[0], 3.2, post[2] + 1.1, 2, 0.4, 0.8, 1, 0.3]);
  // Green cases and bottles by the gratings.
  const cases = [[-20.6, 31, 1.7, 1, 1.1], [-20.4, 32.3, 1.3, 0.8, 0.9], [-22.2, 31.2, 1, 0.7, 0.9], [-23.4, 33, 1.2, 0.62, 0.8]];
  cases.forEach(([x, z, sizeX, tall, sizeZ], index) => {
    crate(w, [x, high, z], [sizeX, tall, sizeZ], [TEAL, TEAL, PAINTS.blue(), TEAL][index], 0.05 * index);
  });
  crate(w, [-20.7, high + 1, 31], [1.5, 0.7, 1], TEAL, 0.06);
  for (const [x, z] of [[-19.6, 32.6], [-19.6, 33.4]]) {
    barrel(w, [x, high, z], 0.33, 1, TEAL);
  }
  shine.push(ceilingLamp(w, [-22.6, CEILING, 32], [1.6, 0.2], [0.8, 0.88, 1]));
  shine.push(ceilingLamp(w, [-28.6, CEILING, 32], [1.6, 0.2], [0.8, 0.88, 1]));
  shine.push(wallLamp(w, wall, [4.4, 2.6], [1, 0.8, 0.55], { long: 0.6, open: 0.6 }));
  return shine;
}

// The floors: plates by the garden, gratings with lamps below, and the deck one step up.
function floors(w) {
  const shine = [];
  const { left, right, back, front, grate, edge, high } = DECK;
  slab(w, grate, right + 0.01, back, front, 0, PLATE);
  slab(w, grate + 1, grate + 3.6, 31, 34.4, 0.012, look("plate", [0.3, 0.35, 0.72]));
  slab(w, edge, grate, back, front, -0.5, PAINTS.black(0.6));
  slab(w, edge, grate, back, front, -0.02, look("grate", [0.6, 0.6, 0.63]));
  for (let index = 0; index <= 7; index += 1) {
    const z = back + 0.4 + ((front - back - 0.8) * index) / 7;
    w.box([(edge + grate) / 2, -0.06, z], [grate - edge, 0.14, 0.2], PAINTS.steel(), "bottom");
    if (index < 7) {
      w.box([(edge + grate) / 2, -0.44, z + 0.9], [1, 0.06, 0.1], look("lamp", [0.9, 0.95, 1], 0.7), "bottom");
    }
  }
  slab(w, left, edge, back, front, high, look("deck", [0.54, 0.55, 0.59]));
  patch(w, plane([edge, 0, front], [0, -1]), [0, front - back, -0.5, high], PAINTS.steel());
  w.bar([edge, high - 0.03, back], [edge, high - 0.03, front], 0.14, 0.1, PAINTS.dark());
  // A lighter patch of plate in the west, as the trees stand on.
  slab(w, left, -32.4, 34.6, front, high + 0.012, look("plate", [0.62, 0.56, 0.48]));
  // The round red floor, with its white wings.
  const { x, z, radius } = RED_FLOOR;
  const sides = [24, 36, 56][w.detail];
  const round = Math.PI * 2;
  const red = look("rug", [0.72, 0.3, 0.31]);
  flatRing(w, [x, high + 0.02, z], 0.02, radius, 0, round, sides, red);
  flatRing(w, [x, high + 0.034, z], radius - 0.42, radius - 0.28, 0, round, sides, look("cloth", [0.86, 0.6, 0.56]));
  flatRing(w, [x, high + 0.034, z], radius - 0.1, radius, 0, round, sides, look("cloth", [0.86, 0.6, 0.56]));
  const half = 3;
  const y = high + 0.034;
  sign(w, [[x + half, y, z + half], [x + half, y, z - half], [x - half, y, z - half], [x - half, y, z + half]], "wings", [0.72, 0.3, 0.31]);
  // The outer edge, its rails, and the beams below.
  w.box([(left + right) / 2, -0.4, front + 0.12], [right - left, 1.5, 0.3], PAINTS.dark());
  w.railing([[left + 0.2, high, front - 0.2], [edge, high, front - 0.2]], PAINTS.dark(), { high: 1.1, step: 1.8, bars: 3 });
  w.railing([[edge, 0, front - 0.2], [right - 0.1, 0, front - 0.2], [right - 0.1, 0, 35.2]], PAINTS.rail(), { high: 1.1, step: 1.8, bars: 2 });
  w.railing([[left + 0.2, high, 35.6], [left + 0.2, high, front - 0.2]], PAINTS.rail(), { high: 1.1, step: 1.8, bars: 2 });
  slab(w, left, right, GALLERY.south, front, -1.1, PAINTS.shade(0.3));
  patch(w, plane([right, 0, front], [0, -1]), [0, front - 34.8, -1.1, 0], PAINTS.dark());
  for (const u of [left + 1, -28.4, -20.4, right - 1]) {
    girder(w, [u, -1.2, front - 0.6], [u, -13, GALLERY.south], 0.7, PAINTS.dark());
  }
  for (const z2 of [31.4, 36.2, 41]) {
    shine.push([(edge + grate) / 2, -0.2, z2, 1.3, 0.9, 0.95, 1, 0.25]);
  }
  return shine;
}

// Things of his: tables, weapons, sacks, chairs, and trees in bowls along the west.
function things(w) {
  const { left, front, high } = DECK;
  const metal = PAINTS.dark();
  // Sacks and cases along the rail in the south.
  for (let index = 0; index < 16; index += 1) {
    const at = [-32.2 + index * 0.74, high, front - 0.95 - 0.3 * chanceAt(index, 1, 221)];
    if (index % 4 === 1) {
      crate(w, at, [1, 0.7, 0.7], [TEAL, metal, PAINTS.blue()][index % 3], 0.2 * chanceAt(index, 2, 221));
      continue;
    }
    w.turned(at, [0, 1, 0], [[0, 0.36], [0.16, 0.44], [0.4, 0.36], [0.52, 0.12], [0.6, 0.14]], [6, 8, 10][w.detail], look("marble", [0.3 + 0.06 * chanceAt(index, 3, 221), 0.32, 0.35]));
  }
  // Two rifles on stands, on a table of cases.
  for (const [x, z, turn] of [[-22.4, 41, 0.1], [-29.6, 41.1, -0.1]]) {
    crate(w, [x, high, z], [1.8, 0.8, 0.8], metal, turn);
    w.bar([x - 0.8, high + 1.06, z], [x + 0.9, high + 1.16, z + 0.1], 0.08, 0.14, look("steel", [0.7, 0.7, 0.72]), { hasEnds: true });
    w.box([x - 0.2, high + 0.98, z + 0.03], [0.1, 0.3, 0.08], metal);
    w.box([x + 0.1, high + 1.24, z + 0.05], [0.4, 0.1, 0.08], metal);
  }
  const screen = [-31.8, high, 41.2];
  crate(w, screen, [1.2, 0.8, 0.8], TEAL, 0.2);
  signOn(w, plane([screen[0] + 0.5, high + 0.86, screen[2] - 0.2], [-1, 0]), [0, 0.9, 0, 0.6], 0.03, "screen", [0.06, 0.24, 0.3]);
  // Bowls with small trees, and boxes with plants.
  for (const [x, z, size, seed] of [[-34.8, 40.6, 2.3, 1], [-36, 38.6, 1.2, 2], [-35.8, 35.8, 1.9, 3]]) {
    w.turned([x, high, z], [0, 1, 0], [[0, 0.3], [0.16, 0.5], [0.46, 0.62], [0.54, 0.62], [0.5, 0.48]], [8, 12, 18][w.detail], look("stone", [0.36, 0.36, 0.38]));
    shrub(w, [x, high + 0.4, z], size, 230 + seed, { colours: [[0.34, 0.46, 0.18], [0.42, 0.52, 0.22], [0.28, 0.38, 0.16]] });
  }
  for (const [x, z] of [[-33.4, 41.6], [-34.6, 42]]) {
    crate(w, [x, high, z], [0.9, 0.6, 0.7], look("steel", [0.4, 0.15, 0.12]), 0.1);
  }
  // Orange rails at both ends of the gratings.
  for (const z of [30, 41.6]) {
    w.railing([[DECK.edge + 0.1, 0.3, z], [DECK.grate + 0.6, 0, z]], PAINTS.rail(), { high: 1, step: 2, bars: 2 });
    w.box([DECK.grate + 0.6, 0.06, z], [0.16, 0.12, 0.16], look("lamp", [1, 0.55, 0.2], 0.8), "bottom");
  }
  crate(w, [left + 1, high, 33.6], [1.6, 0.9, 1], PAINTS.blue(), 0);
}

// All of the deck.
export function buildDeck(w) {
  const shine = [];
  shine.push(...floors(w), ...machines(w));
  tent(w);
  trophies(w);
  things(w);
  // The side of Banshee's rooms, which reach behind it.
  patch(w, plane([-31, 0, DECK.back + 0.001], [0, -1]), [0, DECK.back - BANSHEE.front, 0, CEILING], PAINTS.shade(0.4));
  return shine;
}
