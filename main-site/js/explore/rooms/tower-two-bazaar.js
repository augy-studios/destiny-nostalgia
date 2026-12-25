// Explore: the open square of the Bazaar in the Tower of Destiny 2: the street, the raised
// part with the tables, the blue tiles with Ikora's round place over the City, and the
// great leaning wall in the east with its ivy and banners.
import { ARCH, BAZAAR, BAZAAR_STEPS, IKORA, LANE, LEVELS, STORE, TERRACE } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, barrel, crate, crossRail, fern, flags, flatRing, girder, ivy, lantern, lights, look, lump, patch, plane, rope, roundWall, sail, sign, signOn, slab, stairs, strip, table } from "./tower-two-parts.js";
import { shrub, tree, GREEN_LEAVES, bed } from "./tower-two-tree.js";

const STREET = LEVELS.bazaar;
const LOW = LEVELS.ikora;
const ROAD = look("court", [0.4, 0.4, 0.42]);

// The floors, the flights of steps, and the raised part with the tables.
export function buildSquare(w) {
  const { left, right, back, front, end } = BAZAAR;
  const pale = PAINTS.pale();
  // The slanted wall with the round arch cuts off the north-west corner.
  const slant = (z) => {
    const share = Math.min(Math.max((ARCH.from[1] - z) / (ARCH.from[1] - ARCH.to[1]), 0), 1);
    return ARCH.from[0] + (ARCH.to[0] - ARCH.from[0]) * share;
  };
  strip(w, slant, () => {
    return right;
  }, back, ARCH.from[1], 1, STREET, ROAD);
  slab(w, left, right, ARCH.from[1], front, STREET, ROAD);
  // A band of ochre slabs crosses the street in front of the houses.
  w.box([-97, STREET + 0.012, -23.2], [24, 0.024, 2.4], look("court", [0.46, 0.37, 0.27]), "bottom");
  // White kerbs with a gutter on both sides of the street, as raised stones.
  for (const [from, to, wide] of [[[-120, -19], [-80, -22.6], 0.8], [[-117.6, -14.4], [-113.8, -14.2], 1.6], [[-114.6, -13.2], [-111.4, -19.8], 1.4], [[-111.4, -19.6], [-99, -19.6], 1.4], [[-99, -19.6], [-95.6, -14.6], 1.4], [[-95.6, -14.8], [-95.6, -8], 1.6], [[-95, -8.7], [-81, -8.7], 1.4], [[-126.8, -8.7], [-114, -8.7], 1.4]]) {
    w.bar([from[0], STREET + 0.02, from[1]], [to[0], STREET + 0.02, to[1]], wide, 0.12 + wide * 0.02, pale, { hasEnds: true });
  }
  const { way } = STORE;
  slab(w, left, way.left, front, end, LOW, PAINTS.tiles());
  slab(w, way.right, right, front, end, LOW, PAINTS.tiles());
  slab(w, way.left, way.right, way.front, end, LOW, PAINTS.tiles());
  // The wall between the two levels, and the steps.
  const face = plane([left, 0, front], [1, 0]);
  patch(w, face, [0, way.left - left, LOW, STREET], PAINTS.cast());
  patch(w, face, [way.right - left, right - left, LOW, STREET], PAINTS.cast());
  for (const box of BAZAAR_STEPS) {
    stairs(w, [(box.left + box.right) / 2, STREET, box.back], [(box.left + box.right) / 2, LOW, box.front], box.right - box.left, 7, pale, PAINTS.cast(), LOW);
    for (const x of [box.left, box.right]) {
      w.bar([x, STREET + 0.16, box.back], [x, LOW + 0.2, box.front + 0.2], 0.36, 0.5, PAINTS.cast(), { hasEnds: true });
      w.bar([x, STREET + 1.2, box.back], [x, LOW + 1.24, box.front], 0.07, 0.07, PAINTS.black(), { hasEnds: true });
      for (const share of [0, 0.5, 1]) {
        const at = [x, STREET + (LOW - STREET) * share + 0.3, box.back + (box.front - box.back) * share];
        w.bar(at, add(at, [0, 0.94, 0]), 0.06, 0.06, PAINTS.black());
      }
    }
  }
  // A pale border along the steps, and a long rail over the City.
  w.box([(left + right) / 2, LOW + 0.03, end - 0.6], [right - left, 0.1, 1], pale, "bottom");
  w.box([(left + right) / 2, LOW - 0.5, end + 0.1], [right - left, 1, 0.3], PAINTS.concrete());
  for (const [from, to] of [[left, IKORA.x - IKORA.radius - 0.4], [IKORA.x + IKORA.radius + 0.4, right]]) {
    crossRail(w, [[from, LOW + 0.08, end - 0.2], [to, LOW + 0.08, end - 0.2]], PAINTS.black());
  }
}

// The six-sided raised part with its tables, stoves and the poles over them.
export function buildTables(w) {
  const shine = [];
  const top = STREET + 0.42;
  const middle = TERRACE.reduce((sum, [x, z]) => {
    return [sum[0] + x / TERRACE.length, sum[1] + z / TERRACE.length];
  }, [0, 0]);
  TERRACE.forEach(([x, z], index) => {
    const [nextX, nextZ] = TERRACE[(index + 1) % TERRACE.length];
    const places = [[middle[0], top, middle[1]], [nextX, top, nextZ], [x, top, z], [middle[0], top, middle[1]]];
    w.quad(...places, look("tiles", [0.5, 0.55, 0.6]), places.map((place) => {
      return [place[0], place[2]];
    }));
    let foot = STREET;
    if (Math.max(z, nextZ) > BAZAAR.front) {
      foot = LOW;
    }
    w.quad([x, foot, z], [nextX, foot, nextZ], [nextX, top, nextZ], [x, top, z], PAINTS.cast());
    w.bar([x, top + 0.04, z], [nextX, top + 0.04, nextZ], 0.5, 0.2, PAINTS.pale(), { hasEnds: true });
    // Rails all round but for two openings.
    if (index !== 1) {
      const way = [nextX - x, nextZ - z];
      crossRail(w, [[x, top + 0.1, z], [x + way[0], top + 0.1, z + way[1]]], PAINTS.black());
    }
  });
  // Ivy hangs from its high side, with sacks, barrels and shelves at its foot.
  const [, , , , east, west] = TERRACE;
  ivy(w, [west[0], top, west[1] + 0.1], [east[0], top, east[1] + 0.1], 1.3, [0, 0, 1], PAINTS.leaf(), 61, 0.7);
  for (let index = 0; index < 9; index += 1) {
    const x = west[0] + 1.4 + index * 1.7;
    if (x > STORE.way.left - 0.8 && x < STORE.way.right + 0.8) {
      continue;
    }
    if (index % 3 === 0) {
      crate(w, [x, LOW, west[1] + 0.8], [1.3, 0.9, 0.9], [PAINTS.blue(), PAINTS.wood(), PAINTS.rail()][(index / 3) % 3], 0.06);
      crate(w, [x + 0.1, LOW + 0.9, west[1] + 0.8], [0.9, 0.5, 0.7], PAINTS.wood(), 0.3);
    } else if (index % 3 === 1) {
      for (let sack = 0; sack < 5; sack += 1) {
        w.box([x + (sack % 2) * 0.24 - 0.1, LOW + 0.13 + sack * 0.23, west[1] + 0.8], [1, 0.24, 0.6], look("cloth", [0.52, 0.45, 0.35]), "bottom");
      }
    } else {
      barrel(w, [x, LOW, west[1] + 0.8], 0.4, 1.05, PAINTS.steel());
    }
  }
  // Tables with cloths, benches and pots.
  const spots = [[-109.6, -9.4, 0.1], [-104.8, -8.6, -0.05], [-100, -9, 0.12], [-108, -14.6, 0.5], [-101.6, -14.4, -0.5], [-105, -17, 0]];
  spots.forEach(([x, z, turn], index) => {
    if (index % 2 === 1) {
      // A stove with a hood and hot pots.
      crate(w, [x, top, z], [2.6, 0.95, 1.1], PAINTS.black(), turn);
      for (const shift of [-0.8, 0, 0.8]) {
        w.turned([x + shift, top + 0.95, z], [0, 1, 0], [[0, 0.24], [0.3, 0.28], [0.32, 0.02]], 9, look("brass", [0.5, 0.33, 0.2]));
      }
      shine.push([x, top + 1.1, z, 1.2, 1, 0.5, 0.2, 0.4]);
    } else {
      table(w, [x, top, z], [2.4, 0.78, 1], PAINTS.wood(), turn);
      w.box([x, top + 0.8, z], [1.1, 0.03, 1.1], look("cloth", [[0.6, 0.16, 0.12], [0.2, 0.32, 0.5], [0.66, 0.5, 0.2]][index / 2]), "bottom");
      for (let thing = 0; thing < 5; thing += 1) {
        w.turned([x - 0.9 + thing * 0.44, top + 0.8, z + (chanceAt(thing, index, 2) - 0.5) * 0.6], [0, 1, 0], [[0, 0.08], [0.12, 0.12], [0.13, 0.02]], 7, look("mosaic", [0.7, 0.66, 0.58]));
      }
    }
    for (const side of [-1, 1]) {
      w.box([x, top + 0.42, z + side * 1.05], [2, 0.08, 0.34], PAINTS.wood());
      for (const end of [-0.8, 0.8]) {
        w.box([x + end, top + 0.19, z + side * 1.05], [0.08, 0.38, 0.3], PAINTS.black(), "top bottom");
      }
    }
  });
  // Tall poles with lanterns, lines with flags between them, and small round mirrors.
  const poles = [[-113, -13.4], [-111, -18.2], [-99.6, -18.2], [-97, -13.6], [-97, -5.8], [-113, -5.8]];
  const high = top + 4.6;
  poles.forEach(([x, z], index) => {
    w.turned([x, top, z], [0, 1, 0], [[0, 0.09], [high - top, 0.05]], 6, PAINTS.black());
    shine.push(lantern(w, [x + 0.3, high - 0.8, z], [[1, 0.72, 0.28], [0.5, 0.75, 1], [1, 0.36, 0.2]][index % 3], { wide: 0.36, high: 0.8 }));
    w.bar([x, high - 0.3, z], [x + 0.36, high - 0.3, z], 0.04, 0.04, PAINTS.black());
    const next = poles[(index + 1) % poles.length];
    if (index % 3 === 0) {
      flags(w, [x, high, z], [next[0], high, next[1]], 0.5, index);
    } else {
      rope(w, [x, high, z], [next[0], high, next[1]], 0.4, PAINTS.black(), { thick: 0.02 });
    }
  });
  shine.push(...lights(w, [poles[0][0], high - 0.2, poles[0][1]], [poles[3][0], high - 0.2, poles[3][1]], 0.8, [1, 0.8, 0.5]));
  shine.push(...lights(w, [poles[1][0], high - 0.2, poles[1][1]], [poles[4][0], high - 0.2, poles[4][1]], 0.9, [1, 0.8, 0.5]));
  flags(w, [poles[1][0], high, poles[1][1]], [-112.8, 3, -25], 0.7, 4);
  return shine;
}

// Ikora's place: a round balcony over the City with a dark red rug under a curved
// arbour of wood and gold.
export function buildIkora(w) {
  const shine = [];
  const { x, z, radius } = IKORA;
  const steps = [24, 36, 56][w.detail];
  const round = Math.PI * 2;
  const pale = PAINTS.pale();
  flatRing(w, [x, LOW + 0.05, z], 0.02, radius, 0, round, steps, pale);
  roundWall(w, [x, z], [[radius, LOW + 0.05], [radius, LOW - 1], [radius - 1.4, LOW - 2.2], [radius - 4, LOW - 2.8]], 0, round, steps, PAINTS.concrete(), { sharp: 0.9 });
  for (const [inner, outer] of [[5.3, 5.42], [4.5, 4.56]]) {
    flatRing(w, [x, LOW + 0.058, z], inner, outer, 0, round, steps, PAINTS.shade());
  }
  const half = 3.9;
  sign(w, [[x - half, LOW + 0.075, z + half], [x + half, LOW + 0.075, z + half], [x + half, LOW + 0.075, z - half], [x - half, LOW + 0.075, z - half]], "rug", [0.62, 0.58, 0.52]);
  // The arbour: a flat curved roof of ribs on thick posts, on the side of the City.
  const wood = look("wood", [0.5, 0.34, 0.2]);
  const gold = look("brass", [0.62, 0.44, 0.22]);
  const [from, to] = [-0.25 * Math.PI + 0.35, Math.PI * 1.02];
  const top = LOW + 4;
  for (const [far, wide] of [[radius - 0.5, 0.4], [radius - 2.2, 0.3]]) {
    roundWall(w, [x, z], [[far, top], [far + wide, top], [far + wide, top + 0.34], [far, top + 0.34], [far, top]], from, to, steps, gold, { sharp: 0.9 });
  }
  const ribs = [14, 22, 32][w.detail];
  for (let index = 0; index <= ribs; index += 1) {
    const angle = from + ((to - from) * index) / ribs;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    w.bar(add([x, top + 0.42, z], way, radius - 2.6), add([x, top + 0.42, z], way, radius + 0.4), 0.12, 0.16, wood, { hasEnds: true });
  }
  for (let index = 0; index <= 5; index += 1) {
    const angle = from + 0.06 + ((to - from - 0.12) * index) / 5;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const foot = add([x, LOW + 0.05, z], way, radius - 0.4);
    w.turned(foot, [0, 1, 0], [[0, 0.26], [0.3, 0.24], [0.34, 0.15], [3.4, 0.13], [3.7, 0.24], [3.95, 0.3]], [8, 10, 12][w.detail], wood);
    // Brackets lean from each post to the ribs.
    w.bar(add(foot, [0, 2.9, 0]), add([x, top, z], way, radius - 2), 0.12, 0.16, wood);
    shine.push([foot[0] - way[0] * 0.4, LOW + 3.6, foot[2] - way[2] * 0.4, 0.9, 1, 0.8, 0.5, 0.4]);
  }
  // A rail round it, low benches inside, red cloths at the ends, and vines.
  const places = [];
  for (let index = 0; index <= 14; index += 1) {
    const angle = from + ((to - from) * index) / 14;
    places.push([x + Math.cos(angle) * (radius - 0.24), LOW + 0.05, z + Math.sin(angle) * (radius - 0.24)]);
  }
  w.railing(places, PAINTS.black(), { high: 1.1, step: 1.4, bars: 3 });
  for (let index = 1; index < 13; index += 2) {
    const angle = from + ((to - from) * (index + 0.5)) / 14;
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const at = add([x, LOW + 0.3, z], way, radius - 1.1);
    const side = [-way[2], 0, way[0]];
    w.bar(add(at, side, -0.9), add(at, side, 0.9), 0.6, 0.5, wood, { hasEnds: true });
    w.bar(add(add(at, side, -0.8), [0, 0.3, 0]), add(add(at, side, 0.8), [0, 0.3, 0]), 0.5, 0.12, look("cloth", [0.56, 0.1, 0.12]), { hasEnds: true });
  }
  const red = look("cloth", [0.72, 0.2, 0.2]);
  for (const angle of [from + 0.05, to - 0.05]) {
    const way = [Math.cos(angle), 0, Math.sin(angle)];
    const side = [-way[2] * 0.7, 0, way[0] * 0.7];
    const at = add([x, 0, z], way, radius - 1.4);
    for (const shift of [-0.5, 0.4]) {
      const place = add(at, way, shift);
      w.quad(add(add(place, side, -0.5), [0, LOW + 0.6, 0]), add(add(place, side, 0.5), [0, LOW + 0.9, 0]), add(add(place, side, 0.8), [0, top, 0]), add(add(place, side, -0.8), [0, top, 0]), red);
    }
  }
  // Pots, crates and small trees at its sides.
  for (const [cx, cz, seed] of [[x - 7.6, 0.6, 3], [x + 7.6, 0.4, 4], [x + 7.4, -2.4, 5]]) {
    shrub(w, [cx, LOW, cz], 2.5, seed, { hasTub: true });
  }
  crate(w, [x + 8.8, LOW, -1], [1, 0.8, 1.2], PAINTS.blue(), 0.2);
  crate(w, [x - 9, LOW, 0.8], [1.2, 0.7, 0.8], PAINTS.wood(), 0.1);
  // The wooden floor with white tables in the west of the lower level.
  slab(w, -126.4, -114.6, -3.2, 1.2, LOW + 0.05, PAINTS.wood());
  for (const [tx, tz] of [[-123.4, -1.8], [-118, -1.6], [-120.6, 0]]) {
    table(w, [tx, LOW + 0.05, tz], [1.9, 0.76, 0.9], PAINTS.white(), 0.05);
    for (const side of [-1, 1]) {
      w.box([tx + side * 0.5, LOW + 0.5, tz + 0.9 * side], [0.42, 0.06, 0.42], PAINTS.black());
      w.box([tx + side * 0.5, LOW + 0.26, tz + 0.9 * side], [0.08, 0.44, 0.08], PAINTS.black(), "top bottom");
    }
  }
  w.box([-114.4, LOW + 0.5, -1], [0.7, 1, 4], PAINTS.wood());
  for (let index = 0; index < 6; index += 1) {
    fern(w, [-114.4, LOW + 1, -2.7 + index * 0.68], 0.8, PAINTS.leaf(), 300 + index);
  }
  return shine;
}

// The leaning wall in the east: thick slanted ribs with ivy between them, a deep
// colonnade under a long beam, and the banners with the star.
export function buildLeaningWall(w) {
  const shine = [];
  const { right, end } = BAZAAR;
  const cast = PAINTS.concrete();
  const [north, south] = [LANE.front + 0.4, end + 0.4];
  const beam = 2;
  const top = 15;
  // The wall over the beam leans out to the west as it rises.
  const lean = (y) => {
    return right + 1.6 - Math.max(y - beam, 0) * 0.13;
  };
  const wide = south - north;
  w.quad([lean(beam), beam, north], [lean(beam), beam, south], [lean(top), top, south], [lean(top), top, north], PAINTS.plaster());
  w.quad([lean(top), top, north], [lean(top), top, south], [right + 6, top, south], [right + 6, top, north], PAINTS.shade());
  w.quad([right + 6, STREET - 5, south], [right - 0.2, STREET - 5, south], [lean(top), top, south], [right + 6, top, south], cast);
  w.quad([right + 6, STREET - 5, north], [right + 6, top, north], [lean(top), top, north], [right + 1.6, STREET - 5, north], cast);
  const ribs = 8;
  for (let index = 0; index <= ribs; index += 1) {
    const z = north + 0.5 + ((wide - 1) * index) / ribs;
    w.bar([lean(beam) - 0.3, beam, z], [lean(top + 1) - 0.3, top + 1, z], 0.8, 1, cast, { up: [1, 0, 0], hasEnds: true });
  }
  // Ivy fills what is between the ribs.
  for (let index = 0; index < ribs; index += 1) {
    const from = north + 1 + ((wide - 1) * index) / ribs;
    const to = from + wide / ribs - 1.2;
    for (const [level, long] of [[top - 1.6, 4.4], [top - 5, 4], [beam + 4.6, 3.6]]) {
      const x = lean(level) - 0.2;
      ivy(w, [x, level - chanceAt(index, level, 71) * 1.6, from], [x, level, to], long, [-1, 0, 0], PAINTS.leaf(), 71 + index, 0.75);
    }
  }
  // The colonnade: a beam on round columns that lean, and the dark behind them.
  w.box([right - 0.3, beam - 0.35, (north + south) / 2], [2.6, 0.9, wide], cast);
  w.box([right - 0.5, beam + 0.2, (north + south) / 2], [3, 0.26, wide + 0.4], PAINTS.pale());
  ivy(w, [right - 1.72, beam + 0.1, south], [right - 1.72, beam + 0.1, north], 1.6, [-1, 0, 0], PAINTS.leaf(), 80, 1.4);
  const columns = 6;
  for (let index = 0; index < columns; index += 1) {
    const z = north + 1.4 + ((wide - 2.8) * index) / (columns - 1);
    let foot = STREET;
    if (z > BAZAAR.front) {
      foot = LOW;
    }
    w.turned([right - 1.6, foot, z], [1, beam - 0.8 - foot, 0], [[0, 0.62], [0.3, 0.62], [0.34, 0.46], [beam - foot - 1, 0.4], [beam - foot - 0.6, 0.6]], [9, 12, 16][w.detail], PAINTS.cast());
    shine.push([right + 0.3, beam - 1.2, z + 1.6, 1.2, 1, 0.8, 0.5, 0.35]);
  }
  const behind = plane([right + 4, 0, south], [0, -1]);
  patch(w, behind, [0, wide, LOW, beam], look("plaster", [0.36, 0.35, 0.37], 0.3));
  slab(w, right, right + 4, north, BAZAAR.front, STREET, look("court", [0.4, 0.4, 0.42], 0.4));
  slab(w, right, right + 4, BAZAAR.front, south, LOW, PAINTS.tiles(0.4));
  slab(w, right - 0.4, right + 4, north, south, beam - 0.74, PAINTS.shade(0.2));
  w.quad([right, LOW, BAZAAR.front], [right + 4, LOW, BAZAAR.front], [right + 4, STREET, BAZAAR.front], [right, STREET, BAZAAR.front], PAINTS.cast(0.4));
  // The corner where Xûr stands: blue light, thin gold rings, and hanging plates.
  const gold = look("brass", [0.5, 0.38, 0.19], 0.4);
  const at = [right + 3.6, LOW + 3.1, -3];
  const rings = [18, 26, 40][w.detail];
  for (const [radius, thick] of [[1.9, 0.12], [1.55, 0.06], [0.7, 0.05]]) {
    w.skin(Array.from({ length: rings + 1 }, (empty, index) => {
      const turn = (index / rings) * Math.PI * 2;
      const way = [0, Math.sin(turn), Math.cos(turn)];
      return [[0.05, thick], [-0.05, thick], [-0.05, -thick], [0.05, -thick]].map(([out, wider]) => {
        return add(add(at, way, radius + wider), [out, 0, 0]);
      });
    }), gold, { isRound: true, sharp: 0.7 });
  }
  for (const [shiftY, shiftZ] of [[0.2, 0], [0.2, -0.9], [0.2, 0.9]]) {
    flat(w, add(at, [-0.05, shiftY, shiftZ]), 0.34, gold);
  }
  for (const side of [-2.3, 2.3]) {
    w.bar([at[0], LOW, at[2] + side], [at[0], beam - 0.9, at[2] + side], 0.16, 0.16, gold);
    for (let index = 0; index < 4; index += 1) {
      w.box([at[0] - 0.2, beam - 1.8 - index * 0.7, at[2] + side + 0.3], [0.03, 0.4, 0.2], gold);
    }
  }
  w.box([at[0] - 0.5, LOW + 0.45, at[2] - 1.7], [0.7, 0.9, 1.2], PAINTS.black(0.4), "bottom");
  w.box([at[0] - 0.6, LOW + 1.06, at[2] - 1.7], [0.2, 0.3, 0.2], look("lamp", [0.4, 0.75, 1], 0.95));
  shine.push([at[0] - 0.7, LOW + 1.1, at[2] - 1.7, 3.4, 0.35, 0.65, 1, 0.7]);
  // Two tall banners at its south end, and a third beyond.
  for (const [z, x] of [[north + wide * 0.72, 0], [south - 1.4, 0]]) {
    const [low, high] = [beam + 0.8, top + 0.2];
    const out = 1.4 + x;
    sign(w, [[lean(low) - out, low, z - 1], [lean(low) - out, low, z + 1], [lean(high) - out, high, z + 1], [lean(high) - out, high, z - 1]], "star", [0.6, 0.12, 0.12]);
    w.bar([lean(high) - out, high, z - 1.2], [lean(high) - out, high, z + 1.2], 0.12, 0.12, PAINTS.black(), { hasEnds: true });
    w.bar([lean(high) - out, high, z], [lean(high) + 0.6, high, z], 0.1, 0.1, PAINTS.black());
  }
  // A blade of cast stone stands free at the edge, with the same star on it.
  const blade = [right + 1, end + 5];
  w.skin([[LOW - 6, 2.6, 1], [LOW + 6, 2.2, 0.8], [17, 1.2, 0.5]].map(([y, long, thick]) => {
    const x = blade[0] - (y - LOW) * 0.1;
    return [[x - thick, y, blade[1] - long], [x - thick, y, blade[1] + long], [x + thick, y, blade[1] + long], [x + thick, y, blade[1] - long]];
  }), cast, { isRound: true, sharp: 0.9 });
  sign(w, [[blade[0] - 1.6, 2.6, blade[1] - 0.8], [blade[0] - 1.6, 2.6, blade[1] + 0.8], [blade[0] - 2.4, 11.4, blade[1] + 0.8], [blade[0] - 2.4, 11.4, blade[1] - 0.8]], "star", [0.6, 0.12, 0.12]);
  // Tubs with bushes, a bench and a low tree in front of the columns.
  for (const [index, z] of [-14.4, -11.4].entries()) {
    shrub(w, [right - 3.2, STREET, z], 2.4, index + 80, { hasTub: true });
  }
  bed(w, [-122, STREET, -12.6], 1.3, 1, 0.7);
  tree(w, [-122, STREET + 0.6, -12.6], 4.8, 5, { colours: GREEN_LEAVES, thick: 0.24, wide: 2.6, share: 0.8 });
  // Sails over the street, from the houses to the wall and to poles.
  const cream = look("cloth", [0.66, 0.6, 0.42]);
  sail(w, [[-96, 6.2, -24.6], [-84, 6.6, -24.2], [-81.6, 5, -15.4], [-92, 4.2, -14.2]], 0.7, cream);
  sail(w, [[-108.6, 3.9, -25.4], [-104, 4.2, -25.4], [-103.4, 2.8, -20.4], [-108.4, 2.4, -20.6]], 0.4, look("cloth", [0.62, 0.12, 0.08]));
  sail(w, [[-92, 4.4, -14], [-81.4, 4.6, -10], [-81.4, 4, -5.6], [-90, 3.2, -7]], 0.6, look("cloth", [0.24, 0.27, 0.36]));
  for (const [x, z, high] of [[-92, -14, 8], [-90, -7, 6.8], [-108.4, -20.6, 6], [-103.4, -20.4, 6.4]]) {
    w.turned([x, STREET, z], [0, 1, 0], [[0, 0.1], [high, 0.05]], 6, PAINTS.black());
  }
  for (const x of [-126, -106, -90, -81.6]) {
    // Struts under the edge over the City.
    girder(w, [x, LOW - 1, end - 0.4], [x, LOW - 9, end - 6], 0.6, PAINTS.dark());
  }
  lump(w, plane([BAZAAR.left, 0, end], [1, 0]), [0, right - BAZAAR.left, LOW - 1.6, LOW - 1], -0.4, 0.1, PAINTS.dark());
  signOn(w, plane([right - 0.3, 0, south + 0.02], [1, 0]), [1.4, 4.6, 5, 8.2], 0.03, "orbit", [0.5, 0.48, 0.46]);
  return shine;
}

// A round plate that looks to the west.
function flat(w, at, radius, paint) {
  const count = 12;
  for (let index = 0; index < count; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = (step / count) * Math.PI * 2;
      return add(at, [0, Math.sin(turn) * radius, Math.cos(turn) * radius]);
    });
    w.quad(at, one, two, at, paint);
  }
}
