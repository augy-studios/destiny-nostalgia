// Explore: the middle of the Courtyard in the Tower of Destiny 2: its painted floor, the
// pit with the black grating, the bridge over the landing, the edge towards the City,
// and the balcony where Zavala stands.
import { BAY, BRIDGE, COURT, GALLERY, LEVELS, PIT, SHAXX, TREE, ZAVALA, pitEdge } from "./tower-two-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, always, barrel, ceilingLamp, cone, crate, fern, flags, flatRing, girder, ivy, look, lump, parapet, pipes, plane, roundWall, sign, signOn, slab, stairs, strip } from "./tower-two-parts.js";

const WHITE = look("paving", [0.74, 0.74, 0.72]);
const NAVY = look("concrete", [0.12, 0.15, 0.25]);

// The west edge of the sunken bay at this z.
function bayEdge(z) {
  const away = Math.max(BAY.radius ** 2 - (z - BAY.z) ** 2, 0);
  return BAY.x - Math.sqrt(away);
}

// The floor in one level, and the pit.
export function buildFloor(w) {
  const court = PAINTS.court();
  const { left, right, back, front } = COURT;
  slab(w, GALLERY.front, right, back, BAY.back, 0, court);
  slab(w, left, GALLERY.front, back, GALLERY.north, 0, court);
  strip(w, always(GALLERY.front), (z) => {
    return bayEdge(z);
  }, BAY.back, PIT.back, 5, 0, court);
  strip(w, always(GALLERY.front), (z) => {
    return pitEdge(z, -1);
  }, PIT.back, PIT.front, 1, 0, court);
  const rows = [8, 12, 18][w.detail];
  strip(w, (z) => {
    return pitEdge(z, 1);
  }, (z) => {
    return bayEdge(z);
  }, PIT.back, BAY.front, rows, 0, court);
  strip(w, (z) => {
    return pitEdge(z, 1);
  }, always(right), BAY.front, PIT.front, 1, 0, court);
  slab(w, SHAXX.right, right, PIT.front, front, 0, court);
  slab(w, GALLERY.front, SHAXX.right + 0.01, PIT.front, front, 0.004, court);

  // The pit: dark below, steel beams in a fan, and a net between them.
  const deep = -3.4;
  const dark = PAINTS.dark(0.5);
  const leftAt = (z) => {
    return pitEdge(z, -1);
  };
  const rightAt = (z) => {
    return pitEdge(z, 1);
  };
  strip(w, leftAt, rightAt, PIT.back, PIT.front, 1, deep, PAINTS.shade(0.25));
  strip(w, leftAt, rightAt, PIT.back, PIT.front, 1, -PIT.deep, look("grate", [0.1, 0.1, 0.11], 0.8));
  const [b, f] = [PIT.back, PIT.front];
  for (const [from, to] of [[[leftAt(b), b], [leftAt(f), f]], [[leftAt(f), f], [rightAt(f), f]], [[rightAt(f), f], [rightAt(b), b]], [[rightAt(b), b], [leftAt(b), b]]]) {
    w.quad([from[0], deep, from[1]], [to[0], deep, to[1]], [to[0], 0, to[1]], [from[0], 0, from[1]], PAINTS.shade(0.4));
    w.bar([from[0], 0.05, from[1]], [to[0], 0.05, to[1]], 0.46, 0.14, PAINTS.steel(), { hasEnds: true });
  }
  for (const share of [0.17, 0.335, 0.5, 0.665, 0.83]) {
    const at = (z) => {
      return leftAt(z) + (rightAt(z) - leftAt(z)) * share;
    };
    girder(w, [at(b), -0.42, b], [at(f), -0.42, f], 0.62, dark);
  }
  const crosses = 9;
  for (let index = 1; index < crosses; index += 1) {
    const z = b + ((f - b) * index) / crosses;
    w.bar([leftAt(z), -0.34, z], [rightAt(z), -0.34, z], 0.16, 0.3, dark);
  }
  if (w.detail > 0) {
    for (let index = 0; index < crosses * 3; index += 1) {
      const z = b + ((f - b) * (index + 0.5)) / (crosses * 3);
      w.bar([leftAt(z), -0.62, z], [rightAt(z), -0.62, z], 0.05, 0.08, dark);
    }
  }
  // Plants grow up at its far end, behind an orange rail.
  for (let index = 0; index < 22; index += 1) {
    const x = leftAt(f) + 0.6 + (index / 21) * (rightAt(f) - leftAt(f) - 1.2);
    fern(w, [x, -1.1, f - 0.7 - chanceAt(index, 4, 4) * 1.6], 1 + chanceAt(index, 1, 4) * 0.7, look("leaf", [0.3 + 0.2 * chanceAt(index, 2, 4), 0.46, 0.16]), index);
  }
  const railAt = [[leftAt(f), 0.1, f + 0.3], [rightAt(f), 0.1, f + 0.3]];
  w.railing(railAt, PAINTS.rail(), { high: 1, step: 2.2 });
  ivy(w, [rightAt(f), 1.1, f + 0.24], [leftAt(f), 1.1, f + 0.24], 0.8, [0, 0, -1], PAINTS.leaf(), 7, 0.7);
  for (const side of [-1, 1]) {
    // Short rails at its corners, and long low lamps in the kerb.
    w.railing([[pitEdge(f, side), 0.1, f], [pitEdge(f - 5, side), 0.1, f - 5]], PAINTS.rail(), { high: 1, step: 1.7 });
  }

  // White kerbs that follow the paths, and round lids in the floor.
  for (const [radius, x, z, from, to] of [[12.42, BAY.x + 0.6, BAY.z + 2, 2.28, 3.86], [15.98, BAY.x + 0.6, BAY.z + 2, 2.6, 3.7]]) {
    roundWall(w, [x, z], [[radius, 0], [radius, 0.05], [radius + 0.2, 0.05], [radius + 0.2, 0]], from, to, [14, 22, 34][w.detail], WHITE);
  }
  for (const [x, z] of [[-9.4, -5.6], [8.2, -6], [-8.6, 12], [11.8, 22], [-3, -23], [12, -24]]) {
    flatRing(w, [x, 0.012, z], 0.02, 0.6, 0, Math.PI * 2, 18, PAINTS.dark());
    flatRing(w, [x, 0.02, z], 0.44, 0.5, 0, Math.PI * 2, 18, PAINTS.steel());
  }
  // The ochre path to the Hangar, with orange edges and a grating on both sides.
  const door = -9.1;
  slab(w, 21.2, right, door - 1.7, door + 1.7, 0.02, look("deck", [0.5, 0.33, 0.1]));
  for (const side of [-1, 1]) {
    slab(w, 21.2, right, door + side * 1.9 - 0.2, door + side * 1.9 + 0.2, 0.022, look("deck", [0.62, 0.62, 0.6]));
    slab(w, 21.2, right, door + side * 2.9 - 0.8, door + side * 2.9 + 0.8, 0.02, PAINTS.grate());
    w.box([(21.2 + right) / 2, 0.05, door + side * 3.8], [right - 21.2, 0.14, 0.18], PAINTS.rail(), "bottom");
  }
  const pad = look("mark", [0.4, 0.4, 0.4]);
  for (const [x, z] of [[-5.4, -11.8], [5.2, -12.4]]) {
    const half = 0.62;
    w.quad([x - half, 0.014, z + half], [x + half, 0.014, z + half], [x + half, 0.014, z - half], [x - half, 0.014, z - half], { ...pad, colour: [0.2, 0.2, 0.2] }, [[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001]]);
  }
}

// The bridge from the gallery to the upper level in the east, which carries the big
// orange girder, and the landing under it.
export function buildBridge(w) {
  const shine = [];
  const { left, right, back, front, low, top } = BRIDGE;
  const cast = PAINTS.concrete();
  const under = PAINTS.shade(0.3);
  // Its deck and its dark belly with beams across.
  slab(w, left - 6, right + 6, back, front, top, look("deck", [0.36, 0.36, 0.38]));
  slab(w, left - 1, right + 1, back, front, low + 0.7, under);
  for (let index = 0; index <= 11; index += 1) {
    const x = left + ((right - left) * index) / 11;
    w.box([x, low + 0.38, (back + front) / 2], [0.34, 0.64, front - back - 0.6], PAINTS.dark(0.35), "top");
  }
  for (const z of [back + 2.6, (back + front) / 2, front - 2.6]) {
    w.box([(left + right) / 2, low + 0.22, z], [right - left, 0.36, 0.5], PAINTS.dark(0.35), "top");
  }
  for (const x of [-11, -3.4, 4, 11.4]) {
    shine.push(ceilingLamp(w, [x, low + 0.03, front - 1.4], [1.5, 0.24], [1, 0.95, 0.86], { open: 0.4 }));
    shine.push(ceilingLamp(w, [x, low + 0.03, back + 1.6], [1.5, 0.24], [1, 0.95, 0.86], { open: 0.4 }));
  }
  // Its two faces: an orange girder with ribs over a grey beam.
  for (const [z, way] of [[front, 1], [back, -1]]) {
    const on = plane([left, 0, z], [way, 0]);
    const flip = (u) => {
      if (way > 0) {
        return u;
      }
      return -u;
    };
    const span = (one, two) => {
      return [Math.min(flip(one), flip(two)), Math.max(flip(one), flip(two))];
    };
    const long = right - left;
    lump(w, on, [...span(-2, long + 2), low, low + 0.52], -0.4, 0.24, PAINTS.shade());
    lump(w, on, [...span(-2, long + 2), low + 0.52, top + 0.24], -0.4, 0.06, PAINTS.orange());
    lump(w, on, [...span(-2, long + 2), top + 0.24, top + 0.44], -0.5, 0.3, PAINTS.dark());
    lump(w, on, [...span(-2, long + 2), low + 0.46, low + 0.58], -0.2, 0.34, PAINTS.dark());
    for (let index = 0; index <= 12; index += 1) {
      const u = (long * index) / 12;
      lump(w, on, [...span(u - 0.09, u + 0.09), low + 0.58, top + 0.24], 0, 0.26, PAINTS.orange());
    }
    pipes(w, [on(flip(-2), low + 0.14, 0.42), on(flip(long + 2), low + 0.14, 0.42)], 2, 0.07, PAINTS.steel());
    // The rail on top.
    w.railing([[left - 5, top, z - way * 0.24], [right + 5, top, z - way * 0.24]], PAINTS.rail(), { high: 1.15, step: 2.4, bars: 3 });
  }
  // Its two feet: great wedges of cast stone, painted navy, white and orange in bands.
  for (const side of [-1, 1]) {
    let edge = right;
    if (side < 0) {
      edge = left;
    }
    const outer = edge + side * 5.4;
    const ring = (y) => {
      const lean = (1 - y / (low + 0.6)) * 3.4;
      const inner = edge - side * 0.9 - side * lean * 0.7;
      return [[outer, y, front - 0.24 + lean], [inner, y, front - 0.24 + lean], [inner, y, back + 0.24], [outer, y, back + 0.24]];
    };
    for (const [from, to, paint] of [[0, 0.9, NAVY], [0.9, 2.9, look("concrete", [0.68, 0.68, 0.67])], [2.9, low + 0.6, look("concrete", [0.72, 0.19, 0.09])]]) {
      w.skin([ring(from), ring(to)], paint, { sharp: 0.95 });
    }
    // Boxes and pipes against its foot.
    crate(w, [edge + side * 1.2, 0, front + 4], [1.4, 1.1, 1], PAINTS.blue(0.8), 0.1);
    crate(w, [edge + side * 3, 0, front + 4.1], [1.2, 0.9, 1.6], PAINTS.white(0.8), 0.06);
  }
  // Up on the deck: bottles of gas, crates, poles with aerials, and flags.
  for (let index = 0; index < 9; index += 1) {
    barrel(w, [-10.6 + index * 0.62, top, back + 1.2 + (index % 2) * 0.4], 0.25, 1.5 + 0.2 * (index % 3), [PAINTS.white(), PAINTS.yellow(), PAINTS.orange()][index % 3]);
  }
  crate(w, [-3.4, top, back + 1.8], [2.4, 1.6, 1.8], PAINTS.orange(), 0.04);
  crate(w, [-3.6, top + 1.6, back + 1.9], [1.7, 0.9, 1.3], PAINTS.white(), 0.2);
  crate(w, [3.6, top, back + 1.7], [3, 1.3, 1.6], PAINTS.blue(), -0.03);
  crate(w, [8.2, top, front - 2], [1.6, 1.1, 1.2], PAINTS.white(), 0.3);
  for (const [x, z, high] of [[-13, back + 0.8, 6], [1, back + 0.7, 7.4], [12.6, back + 0.9, 5.2], [13.4, front - 0.9, 6.6]]) {
    w.turned([x, top, z], [0, 1, 0], [[0, 0.1], [high * 0.6, 0.07], [high, 0.03]], 6, PAINTS.dark());
    for (const level of [0.62, 0.8, 0.92]) {
      w.bar([x - 0.7 * (1.4 - level), top + high * level, z], [x + 0.7 * (1.4 - level), top + high * level, z], 0.05, 0.05, PAINTS.dark());
    }
  }
  const pole = [1, top + 6, back + 0.72];
  sign(w, [add(pole, [0.06, -1.1, 0]), add(pole, [2.3, -1.2, 0.2]), add(pole, [2.3, 0.1, 0.2]), add(pole, [0.06, 0.1, 0])], "vanguard", [0.6, 0.07, 0.06]);
  flags(w, [13.4, top + 6.2, front - 0.9], [20.5, 9.4, 1], 1.1, 3);

  // The open edge in the north, where ships came in.
  const edge = COURT.back;
  w.box([(COURT.left + COURT.right) / 2, -0.25, edge - 0.3], [COURT.right - COURT.left, 0.7, 0.6], PAINTS.steel());
  w.box([-2.2, 0.16, edge + 0.2], [35, 0.16, 0.5], look("hazard", [0.7, 0.5, 0.08]), "bottom");
  for (const x of [-18.6, 14.6]) {
    w.box([x, 1.1, edge + 0.8], [1.6, 2.2, 1.6], cast, "bottom");
    w.box([x, 2.32, edge + 0.8], [1.8, 0.24, 1.8], PAINTS.dark());
    shine.push([x, 2.7, edge + 0.8, 2.2, 1, 0.3, 0.16, -0.8]);
    w.box([x, 2.56, edge + 0.8], [0.3, 0.24, 0.3], look("lamp", [1, 0.25, 0.14], 0.8), "bottom");
  }
  w.railing([[COURT.left, 0, edge + 0.4], [-19.6, 0, edge + 0.4]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  w.railing([[15.6, 0, edge + 0.4], [COURT.right, 0, edge + 0.4]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  for (let index = 0; index < 6; index += 1) {
    shine.push([-15 + index * 5.4, 0.36, edge + 0.2, 1.1, 1, 0.8, 0.4, 0.5]);
  }
  for (const [x, z] of [[-15.6, -25.4], [-14.4, -25.9], [12.4, -25.2], [-20.6, -7.4]]) {
    cone(w, [x, 0, z], 1);
  }
  return shine;
}

// The rail over the City, the flag, and the steps down to Zavala's balcony.
export function buildEdge(w) {
  const shine = [];
  const { front, right } = COURT;
  const cast = PAINTS.cast();
  w.box([(SHAXX.right + ZAVALA.left) / 2, -0.4, front + 0.15], [ZAVALA.left - SHAXX.right, 0.8, 0.3], PAINTS.concrete());
  const rail = [[SHAXX.right + 0.2, 0, front], [ZAVALA.left - 0.4, 0, front]];
  w.railing(rail, PAINTS.dark(), { high: 1.15, step: 1.5, bars: 4 });
  w.bar(add(rail[0], [0, 1.18, 0]), add(rail[1], [0, 1.18, 0]), 0.16, 0.07, PAINTS.rail());
  // The mast with the red flag of the Vanguard.
  w.turned([-7.4, 0, front - 0.5], [0, 1, 0], [[0, 0.3], [0.3, 0.3], [0.32, 0.12], [9.4, 0.06]], 8, PAINTS.dark());
  const flag = (u, v) => {
    return [-7.3 + u, 6.3 + v + Math.sin(u * 1.7) * 0.12, front - 0.5 + Math.sin(u * 2.1) * 0.22];
  };
  for (let index = 0; index < 5; index += 1) {
    const [one, two] = [index * 0.66, (index + 1) * 0.66];
    w.quad(flag(one, 0), flag(two, 0), flag(two, 2.8), flag(one, 2.8), look("cloth", [0.62, 0.07, 0.06]));
  }
  signOn(w, plane([-6.6, 6.3, front - 0.1], [1, 0]), [0, 1.9, 0.45, 2.35], 0.2, "vanguard", [0.62, 0.07, 0.06]);
  // Benches and boxes along the rail, and tubs with flowers.
  for (const x of [-10.4, -2.4, 3.2]) {
    w.box([x, 0.4, front - 1.6], [2.2, 0.12, 0.6], PAINTS.wood());
    for (const side of [-0.8, 0.8]) {
      w.box([x + side, 0.17, front - 1.6], [0.14, 0.34, 0.5], PAINTS.dark(), "top bottom");
    }
  }
  // Zavala's balcony: a plate of cast stone with a parapet, reached by broad steps
  // that come down from the left and from behind.
  const { left, right: far, back, front: end } = ZAVALA;
  const y = LEVELS.zavala;
  const middle = [(left + far) / 2, (back + end) / 2 + 0.3];
  slab(w, left, far, back, end, y, look("stone", [0.5, 0.46, 0.43]));
  w.box([(left + far) / 2, y - 0.9, (front + end) / 2 + 0.6], [far - left + 0.6, 1.7, end - front + 0.2], PAINTS.concrete(), "top");
  const half = 3.5;
  sign(w, [[middle[0] - half, y + 0.012, middle[1] + half], [middle[0] + half, y + 0.012, middle[1] + half], [middle[0] + half, y + 0.012, middle[1] - half], [middle[0] - half, y + 0.012, middle[1] - half]], "rosette", [0.46, 0.4, 0.36]);
  stairs(w, [(left + far) / 2, 0, front], [(left + far) / 2, y, back], far - left, 7, PAINTS.pale(), cast, y);
  shine.push(...parapet(w, [[left, y, back - 0.6], [left, y, end - 2.4], [left + 2.4, y, end], [far - 2.4, y, end], [far, y, end - 2.4], [far, y, back - 0.6]], cast, { high: 0.86, thick: 0.4, lamps: 2 }));
  // Its leaning rail, held away from the parapet by struts.
  const rails = [[left - 0.1, end - 2.4], [left + 2.4, end + 0.1], [far - 2.4, end + 0.1], [far + 0.1, end - 2.4]];
  for (let index = 0; index < 3; index += 1) {
    const [from, to] = [rails[index], rails[index + 1]];
    w.bar([from[0], y + 1.28, from[1]], [to[0], y + 1.28, to[1]], 0.26, 0.08, PAINTS.dark(), { hasEnds: true });
    for (const share of [0.1, 0.5, 0.9]) {
      const at = [from[0] + (to[0] - from[0]) * share, y + 1, from[1] + (to[1] - from[1]) * share];
      w.bar(at, add(at, [0, 0.28, 0]), 0.06, 0.06, PAINTS.dark());
    }
  }
  crate(w, [left + 0.9, y, back + 0.9], [1.2, 0.8, 0.8], PAINTS.blue(), 0.1);
  // The braces that carry it out over the City.
  for (const x of [left + 1, (left + far) / 2, far - 1]) {
    girder(w, [x, y - 1.6, end - 0.6], [x, -15, front - 0.4], 0.8, PAINTS.dark());
  }
  return shine;
}
