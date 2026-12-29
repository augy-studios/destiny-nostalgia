// Explore: the west side of the Courtyard in the Tower of Destiny 2: the gallery with its
// sails, the vaults under it, and Banshee-44's workshop.
import { BANSHEE, BRIDGE, COURT, GALLERY, LEVELS, VAULTS, WAY } from "./tower-two-plan.js";
import { DECK } from "./tower-two-court-plan.js";
import { add, chanceAt } from "./tower-two-welder.js";
import { PAINTS, airBox, barrel, ceilingLamp, crate, fern, girder, holed, lantern, look, lump, pane, patch, pipes, plane, rack, rope, sail, signOn, slab, sofa, table, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

const ROOF = LEVELS.roof;
const FLOOR_UNDER = ROOF - 0.7;

// The gallery: what is under it, and the front towards the Courtyard.
export function buildGalleryRooms(w) {
  const shine = [];
  const { front, inner, back, north, south } = GALLERY;
  const cast = PAINTS.concrete();
  const inside = PAINTS.shade(0.3);
  // The floor under it, its ceiling, and the wall behind the vaults and the post.
  slab(w, inner, front, north, DECK.back, 0, look("court", [0.46, 0.45, 0.45], 0.55));
  // It ends at the beam below, whose foot is as high.
  slab(w, inner - 0.2, front - 1.4, north, south - 4.8, FLOOR_UNDER, look("facade", [0.46, 0.45, 0.45], 0.5));
  const wall = plane([inner, 0, DECK.back], [0, -1]);
  const long = DECK.back - north;
  const uOf = (z) => {
    return DECK.back - z;
  };
  holed(w, wall, [0, long, 0, FLOOR_UNDER], [[uOf(WAY.front), uOf(WAY.back), 0, 4], [uOf(BANSHEE.front - 0.8), uOf(BANSHEE.back + 1.2), 0, 3.6]], inside, { deep: 0.6 });
  // It is pale above and navy below, with steel ribs from the floor to the ceiling.
  for (const [from, to] of [[WAY.back, 1.9], [BANSHEE.back + 1.2, WAY.front]]) {
    patch(w, wall, [uOf(from), uOf(to), 0.02, 2.3], look("concrete", [0.1, 0.12, 0.22], 0.4), 0.03);
    patch(w, wall, [uOf(from), uOf(to), 2.3, FLOOR_UNDER], look("concrete", [0.5, 0.5, 0.5], 0.42), 0.03);
    lump(w, wall, [uOf(from), uOf(to), 2.27, 2.35], 0, 0.09, PAINTS.steel(0.4));
  }
  // The edge of the gallery: a beam, a dark gutter and a parapet with plants.
  const edge = plane([front, 0, south], [0, -1]);
  const whole = south - north;
  lump(w, edge, [0, whole, FLOOR_UNDER, ROOF - 0.05], -1.4, 0.7, look("facade", [0.5, 0.485, 0.48]));
  lump(w, edge, [0, whole, ROOF - 0.06, ROOF + 0.72], -0.01, 0.55, cast);
  lump(w, edge, [0, whole, FLOOR_UNDER + 0.2, FLOOR_UNDER + 0.42], 0.7, 0.86, PAINTS.dark());
  // The vaults are slim consoles, two and two, with a gilt relief in a niche between them.
  for (const z of VAULTS) {
    const on = plane([inner, 0, z], [0, -1]);
    lump(w, on, [-0.62, 0.62, 0, 4.3], 0, 0.36, PAINTS.dark(0.45));
    signOn(w, on, [-0.52, 0.52, 1.1, 3.6], 0.38, "console", [0.05, 0.06, 0.09], 0.75);
    lump(w, on, [-0.56, 0.56, 0, 0.84], 0.36, 0.9, PAINTS.white(0.5));
    lump(w, on, [-0.5, 0.5, 0.84, 0.94], 0.5, 0.86, look("lamp", [0.5, 0.78, 1], 0.6));
    patch(w, on, [-0.4, 0.4, 3.72, 3.92], look("lamp", [0.96, 1, 0.94], 0.9), 0.38);
    shine.push([...on(0, 3.8, 0.6), 2.2, 0.9, 1, 0.94, 0.5], [...on(0, 1, 1), 1.6, 0.4, 0.7, 1, 0.4]);
    for (const side of [-0.95, 0.95]) {
      lump(w, on, [side - 0.07, side + 0.07, 0, FLOOR_UNDER], 0, 0.14, PAINTS.steel(0.4));
    }
  }
  for (const z of [(VAULTS[0] + VAULTS[1]) / 2, (VAULTS[2] + VAULTS[3]) / 2]) {
    const on = plane([inner, 0, z], [0, -1]);
    lump(w, on, [-0.66, 0.66, 0.05, 4.6], 0, 0.2, PAINTS.black(0.4));
    signOn(w, on, [-0.56, 0.56, 0.5, 4.3], 0.22, "relief", [0.1, 0.09, 0.07], 0.8);
    shine.push([...on(0.3, 0.3, 0.5), 1.8, 0.7, 0.84, 1, 0.6]);
  }
  // The post: shelves with parcels behind a counter, between the way out and Banshee.
  const post = plane([inner, 0, WAY.back - 0.7], [0, -1]);
  lump(w, post, [0, 1.6, 0, 2.6], 0, 0.8, PAINTS.blue(0.4));
  // The wall in the north, with a big slanted plate of cast stone beside the bridge.
  const end = plane([front, 0, north], [-1, 0]);
  holed(w, end, [0, front - back, 0, ROOF], [[1.2, 4.2, 0, 3.4]], cast, { deep: 0.6, side: PAINTS.shade(0.5) });
  w.quad(...[[front + 0.7, 0, north - 0.2], [front + 0.7, 0, north + 0.6], [front + 0.7, 5.6, north + 0.6], [front + 0.7, 4.4, north - 0.2]], cast);
  pane(w, end, [7, 9.4, 1.6, 3.4]);
  pane(w, end, [12, 14.4, 1.6, 3.4]);
  airBox(w, end, [16.6, 2.2]);
  shine.push(wallLamp(w, end, [2.7, 3.8], [1, 0.86, 0.62], { open: 1 }));
  pipes(w, [[front - 5.4, 0, north - 0.2], [front - 5.4, 4.8, north - 0.2], [back, 4.8, north - 0.2]], 2, 0.1, PAINTS.steel(), [0, -1, 0]);
  return shine;
}

// The passage from the Courtyard to the inner yard.
export function buildWay(w) {
  const shine = [];
  const { back, front } = WAY;
  // West of here it is a bridge under the open sky (tower-two-court-service.js).
  const left = WAY.right;
  const paint = PAINTS.shade(0.25);
  slab(w, left, GALLERY.inner, back, front, 0, look("cobble", [0.44, 0.38, 0.34], 0.3));
  slab(w, left, GALLERY.inner - 0.6, back, front, 4, PAINTS.shade(0.2));
  for (const [z, way] of [[back, 1], [front, -1]]) {
    let start = left;
    if (way < 0) {
      start = GALLERY.inner - 0.6;
    }
    const on = plane([start, 0, z], [way, 0]);
    const long = GALLERY.inner - 0.6 - left;
    patch(w, on, [0, long, 0, 4], paint);
    patch(w, on, [0, long, 0.02, 1.2], look("concrete", [0.36, 0.1, 0.06], 0.3), 0.03);
    for (let index = 0; index < 3; index += 1) {
      const u = 2.4 + index * 7;
      lump(w, on, [u - 0.3, u + 0.3, 0, 4], 0, 0.3, PAINTS.cast(0.3));
      if (index % 2 === 0) {
        shine.push(wallLamp(w, on, [u + 2.8, 2.7], [1, 0.62, 0.3], { long: 0.8 }));
      } else {
        signOn(w, on, [u + 2, u + 3.4, 1.4, 2.8], 0.05, "poster", [0.3, 0.26, 0.22], 0.3);
      }
    }
  }
  pipes(w, [[left, 3.7, back + 0.4], [GALLERY.inner - 1, 3.7, back + 0.4]], 3, 0.09, PAINTS.steel(0.3), [0, 0, 1]);
  crate(w, [-24, 0, back + 0.8], [1.6, 1.2, 1.1], PAINTS.wood(0.3), 0.05);
  crate(w, [-26, 0, back + 0.7], [1.1, 0.8, 0.9], PAINTS.blue(0.3), 0.2);
  barrel(w, [-22.2, 0, back + 0.6], 0.34, 1, PAINTS.rail(0.3));
  return shine;
}

// What is up on the gallery: huts, a steel frame, sails, washing and plants.
export function buildGalleryRoof(w) {
  const shine = [];
  const { front, back, north, south } = GALLERY;
  slab(w, back, front, north, south, ROOF, look("deck", [0.4, 0.39, 0.38]));
  const y = ROOF;
  const rail = PAINTS.dark();
  w.railing([[front + 0.4, y + 0.7, north], [front + 0.4, y + 0.7, south]], rail, { high: 0.5, step: 2.4, bars: 2 });
  // Plants in the parapet hang over its edge.
  for (let index = 0; index < [16, 26, 40][w.detail]; index += 1) {
    const z = north + 0.6 + chanceAt(index, 1, 21) * (south - north - 1.2);
    fern(w, [front - 0.1, y + 0.6, z], 0.6 + chanceAt(index, 2, 21) * 0.5, look("leaf", [0.28 + 0.14 * chanceAt(index, 3, 21), 0.42, 0.17]), index + 200);
  }
  // Rugs and washing hang over it.
  const cloths = [[0.42, 0.28, 0.12], [0.18, 0.24, 0.32], [0.5, 0.36, 0.2], [0.32, 0.12, 0.1], [0.42, 0.4, 0.34], [0.2, 0.26, 0.24]];
  for (let index = 0; index < 8; index += 1) {
    const z = 15 + index * 1.45;
    const paint = look("cloth", cloths[index % cloths.length]);
    const long = 0.9 + 0.8 * chanceAt(index, 4, 21);
    w.quad([front + 0.62, y + 0.74 - long, z + 1.2], [front + 0.62, y + 0.74 - long + 0.1, z], [front + 0.6, y + 0.78, z], [front + 0.6, y + 0.78, z + 1.2], paint);
    w.quad([front + 0.6, y + 0.78, z + 1.2], [front + 0.6, y + 0.78, z], [front + 0.1, y + 0.76, z], [front + 0.1, y + 0.76, z + 1.2], paint);
  }
  rope(w, [front - 0.6, y + 3.2, 14.6], [front - 0.6, y + 3, 26.6], 0.3, PAINTS.black(), {
    thick: 0.02, things: 11,
    work(place, index) {
      const wide = 0.4 + 0.24 * chanceAt(index, 6, 21);
      const long = 0.8 + 0.7 * chanceAt(index, 7, 21);
      w.quad(add(place, [0.04, -long, wide]), add(place, [0.1, -long, -wide]), add(place, [0, 0, -wide]), add(place, [0, 0, wide]), look("cloth", cloths[(index * 5 + 2) % cloths.length]));
    },
  });
  // The heavy steel frame that carries the sails.
  const steel = PAINTS.shade();
  const posts = [[front - 1.6, 2], [front - 1.6, 11], [front - 1.6, 20], [front - 9.6, 2], [front - 9.6, 11], [front - 9.6, 20]];
  const high = y + 5.2;
  for (const [x, z] of posts) {
    girder(w, [x, y, z], [x, high, z], 0.56, steel, [1, 0, 0]);
  }
  for (const x of [front - 1.6, front - 9.6]) {
    girder(w, [x, high, -1], [x, high, 23], 0.6, steel);
  }
  for (const z of [2, 6.5, 11, 15.5, 20]) {
    girder(w, [front - 12, high + 0.5, z], [front + 1.4, high + 0.5, z], 0.5, steel);
  }
  // The sails: two of red cloth with seams, each drawn out to a mast in the Courtyard.
  const red = PAINTS.sail();
  const gold = look("cloth", [0.84, 0.48, 0.12]);
  sail(w, [[front - 11, high + 3.6, 1], [front - 10, high + 3.2, 14], [front + 4.6, high + 0.2, 13.4], [front + 5.4, high + 1.8, -1]], 1.3, red, { edge: gold });
  sail(w, [[front - 10, high + 3, 13], [front - 9, high + 2.4, 27], [front + 6.6, high - 2.6, 25.2], [front + 4, high + 1, 12.4]], 1.4, red, { edge: gold });
  sail(w, [[front - 14, high + 2, -4], [front - 11, high + 4.4, 2], [front - 2, high + 2.6, 1], [front - 1, high + 0.4, -4.6]], 0.8, gold);
  for (const [x, z, tall, foot] of [[front - 10.4, 13.6, high + 3.6, y], [front - 9, 27.2, high + 2.8, y]]) {
    w.turned([x, foot, z], [0, 1, 0], [[0, 0.16], [0.5, 0.16], [0.52, 0.1], [tall - foot, 0.05]], 7, PAINTS.dark());
  }
  // Masts at the edge of the roof hold the corners over the Courtyard, on two struts.
  for (const [corner, z] of [[[front + 4.6, high + 0.2, 13.4], 13.4], [[front + 5.4, high + 1.8, -1], -1], [[front + 6.6, high - 2.6, 25.2], 25.2]]) {
    const foot = [front + 0.3, y + 0.7, z];
    const tip = [front + 2.4, Math.max(corner[1], high) + 0.9, z];
    w.bar(foot, tip, 0.14, 0.14, PAINTS.dark());
    w.bar(add(foot, add(tip, foot, -1), 0.72), corner, 0.09, 0.09, PAINTS.dark());
    w.bar(tip, corner, 0.03, 0.03, PAINTS.black());
    for (const side of [-2.4, 2.4]) {
      w.bar(add(foot, [0, 0, side]), add(foot, add(tip, foot, -1), 0.72), 0.04, 0.04, PAINTS.black());
    }
  }
  // Wires, and a lattice mast with aerials.
  rope(w, [front - 10.4, high + 3, 13.6], [front - 9, high + 2.4, 27.2], 0.25, PAINTS.black(), { thick: 0.03 });
  w.truss([front - 6, y, 30.4], [front - 6, y + 11, 30.4], { wide: 0.8, high: 0.8, bay: 1.1, thick: 0.08, strut: 0.045, look: PAINTS.dark() });
  shine.push([front - 6, y + 11.3, 30.4, 2.2, 1, 0.24, 0.14, -0.8]);
  // Huts of cast stone and sheet metal at the back, with a second storey.
  const huts = [[-34, 1, 5.8, 9, 6.6], [-33.6, 11.6, 6.4, 8.6, 4.8], [-33.8, 23, 6, 10, 7.4], [-24.4, 28.6, 7, 6, 4]];
  huts.forEach(([x, z, wide, deep, tall], index) => {
    const paint = [PAINTS.concrete(), PAINTS.white(), PAINTS.cast(), PAINTS.orange()][index];
    w.box([x, y + tall / 2, z], [wide, tall, deep], paint, "bottom top");
    w.box([x, y + tall + 0.1, z], [wide + 0.7, 0.24, deep + 0.7], PAINTS.dark());
    const on = plane([x + wide / 2, y, z + deep / 2], [0, -1]);
    pane(w, on, [1.2, 3.4, 1.2, 2.8]);
    pane(w, on, [deep - 3, deep - 1.2, 1.2, 2.8]);
    if (tall > 6) {
      pane(w, on, [1.6, deep - 1.6, 4.2, 5.6]);
      lump(w, on, [0.4, deep - 0.4, 3.4, 3.52], 0, 1.3, PAINTS.grate());
      w.railing([add(on(0.4, 3.5, 1.2), [0, 0, 0]), on(deep - 0.4, 3.5, 1.2)], PAINTS.rail(), { high: 1, step: 1.6 });
    }
    airBox(w, on, [deep / 2 + 0.2, 1]);
    barrel(w, [x - 1, y + tall + 0.2, z + 1], 0.9, 1.6, PAINTS.steel());
    shine.push([...on(deep / 2, 3, 0.2), 1.6, 1, 0.8, 0.5, 0.5]);
  });
  // Things people have left about.
  crate(w, [front - 4, y, 6], [2, 1.2, 1.4], PAINTS.blue(), 0.1);
  crate(w, [front - 5.6, y, 15], [1.6, 1.4, 2.2], PAINTS.orange(), -0.1);
  crate(w, [front - 4.6, y, 24], [2.4, 1.1, 1.3], PAINTS.white(), 0.24);
  table(w, [front - 5.4, y, 9.4], [1.8, 0.75, 1], PAINTS.wood(), 0.3);
  for (const [x, z] of [[front - 2.8, 4.6], [front - 2.9, 17.2], [front - 3, 28.4], [front - 12, 7]]) {
    shrub(w, [x, y, z], 2.6, x * 3 + z, { hasTub: true });
  }
  // Where the bridge ends, steps of steel go down beside it.
  w.railing([[BRIDGE.left - 6, y, BRIDGE.front + 4.4], [COURT.left, y, BRIDGE.front + 4.4]], PAINTS.rail(), { high: 1.1, step: 2.2 });
  return shine;
}

// Banshee-44's workshop: a low dark room full of racks behind wire doors, and a warm one
// with a sofa at its back.
export function buildBanshee(w) {
  const shine = [];
  const { left, right, back, front } = BANSHEE;
  const inner = GALLERY.inner;
  const dark = PAINTS.shade(0.16);
  slab(w, left, inner, back, front, 0, look("deck", [0.34, 0.34, 0.37], 0.25));
  slab(w, left, inner, back, front, 4.1, PAINTS.shade(0.12));
  patch(w, plane([left, 0, back], [1, 0]), [0, inner - left, 0, 4.1], dark);
  patch(w, plane([inner, 0, front], [-1, 0]), [0, inner - left, 0, 4.1], dark);
  patch(w, plane([left, 0, front], [0, -1]), [0, front - back, 0, 4.1], look("panel", [0.4, 0.36, 0.28], 0.2));
  // Heavy ducts and beams under its ceiling.
  for (const x of [-21, -25, -29]) {
    girder(w, [x, 3.8, back], [x, 3.8, front], 0.5, PAINTS.dark(0.2));
  }
  w.box([-23.4, 3.3, 21.6], [9, 0.6, 0.9], PAINTS.steel(0.2));
  w.box([-19, 3.1, 23.6], [0.9, 0.7, 5], PAINTS.steel(0.2));
  pipes(w, [[left, 3.4, front - 0.6], [inner, 3.4, front - 0.6]], 3, 0.09, PAINTS.steel(0.2), [0, 0, -1]);
  // His counter faces the Courtyard, with a yellow rail and a bench of tools behind it.
  w.box([right - 0.4, 0.5, 23.2], [0.9, 1, 4.4], PAINTS.black(0.4), "bottom");
  w.box([right - 0.4, 1.04, 23.2], [1.1, 0.1, 4.6], PAINTS.steel(0.4));
  for (const z of [21.6, 23, 24.6]) {
    w.box([right - 0.4, 1.17, z], [0.34, 0.14, 0.9], PAINTS.dark(0.5), "bottom");
    w.bar([right - 0.4, 1.24, z - 0.6], [right - 0.4, 1.24, z + 0.5], 0.06, 0.09, PAINTS.black(0.5), { hasEnds: true });
  }
  const monitor = plane([right - 0.6, 1.1, 25], [0, -1]);
  lump(w, monitor, [-0.3, 0.3, 0, 0.5], -0.2, 0, PAINTS.black(0.4));
  signOn(w, monitor, [-0.25, 0.25, 0.04, 0.46], 0.01, "screen", [0.05, 0.2, 0.26], 0.6);
  w.railing([[-20.6, 0, back + 1.4], [-20.6, 0, 22.2], [-23, 0, 22.2]], PAINTS.yellow(0.4), { high: 1.05, step: 1.2 });
  // Racks behind wire, with cases that carry his sign.
  rack(w, [-22.4, 0, back + 0.5], [0, 1], [4, 3.2], 31);
  rack(w, [-27, 0, back + 0.5], [0, 1], [4, 3.2], 32);
  rack(w, [-24, 0, 24.8], [0, -1], [3.4, 3.4], 33);
  const wire = look("net", [0.3, 0.3, 0.32], 0.3);
  patch(w, plane([-29.4, 0, back + 1.1], [1, 0]), [0, 9, 0, 3.3], wire);
  for (let index = 0; index <= 6; index += 1) {
    w.bar([-29.4 + index * 1.5, 0, back + 1.1], [-29.4 + index * 1.5, 3.3, back + 1.1], 0.07, 0.07, PAINTS.dark(0.3));
  }
  for (let index = 0; index < 6; index += 1) {
    const at = [-18.7 - (index % 2) * 1.3, Math.floor(index / 2) * 0.84, front - 0.9];
    crate(w, at, [1.2, 0.82, 1.1], [PAINTS.blue(0.3), PAINTS.black(0.3)][index % 2], 0.02 * index);
    signOn(w, plane([at[0] + 0.6, at[1], at[2] - 0.6], [-1, 0]), [0.3, 0.9, 0.1, 0.7], 0.01, "shield", [0.08, 0.16, 0.4], 0.4);
  }
  // The back room: an orange sofa, a table and a small lamp.
  patch(w, plane([-26.6, 0, 24], [1, 0]), [0, 3, 0, 4.1], dark);
  sofa(w, [-29.6, 0, front - 0.7], [0, -1], 2.4, look("cloth", [0.72, 0.28, 0.1], 0.3));
  table(w, [-29.4, 0, front - 2.2], [1.3, 0.45, 0.7], PAINTS.wood(0.3));
  signOn(w, plane([left, 0, front - 0.6], [0, -1]), [1.4, 2.6, 1.5, 2.7], 0.04, "poster", [0.36, 0.3, 0.2], 0.3);
  shine.push(lantern(w, [-28.2, 2.9, front - 1.6], [1, 0.66, 0.3]));
  shine.push(ceilingLamp(w, [-20, 3.5, 21], [1.7, 0.2], [0.72, 0.85, 1]));
  shine.push(ceilingLamp(w, [-25.4, 3.5, 20.6], [1.7, 0.2], [0.72, 0.85, 1]));
  shine.push(ceilingLamp(w, [-19, 3.5, 26.6], [0.7, 0.2], [1, 0.9, 0.7]));
  return shine;
}
