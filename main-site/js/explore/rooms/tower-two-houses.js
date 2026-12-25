// Explore: the houses round the Bazaar in the Tower of Destiny 2: the old brick gallery
// with the round arch, the grey block with the ramen shop, the small houses beside it,
// and the red overhead rail with its white gondolas.
import { ARCH, BAZAAR, LEVELS } from "./tower-two-plan.js";
import { add, chanceAt, unitOf } from "./tower-two-welder.js";
import { PAINTS, airBox, archBand, archWall, barrel, ceilingLamp, crate, crossRail, girder, holed, ivy, lantern, look, lump, pane, patch, pipes, plane, sail, signOn, slab, stairs, table, wallLamp } from "./tower-two-parts.js";
import { shrub } from "./tower-two-tree.js";

const STREET = LEVELS.bazaar;
const LOW = LEVELS.ikora;
const GALLERY_Y = 3.3;
const ROOF = 9.2;

// An arched window with a lattice in it, on a brick wall.
function latticeWindow(w, on, at, half, foot, open = 1) {
  const spring = foot + 1.3;
  archBand(w, on, { at, spring }, half, half + 0.34, 0.12, PAINTS.pale(open));
  lump(w, on, [at - half - 0.34, at - half, foot, spring], 0, 0.12, PAINTS.pale(open));
  lump(w, on, [at + half, at + half + 0.34, foot, spring], 0, 0.12, PAINTS.pale(open));
  lump(w, on, [at - half - 0.5, at + half + 0.5, foot - 0.18, foot], 0, 0.3, PAINTS.pale(open));
  const frame = look("wood", [0.32, 0.14, 0.09], open);
  patch(w, on, [at - half, at + half, foot, spring], look("lattice", [0.3, 0.13, 0.08], open), 0.05);
  const steps = 8;
  for (let index = 0; index < steps; index += 1) {
    const [one, two] = [index, index + 1].map((step) => {
      const turn = Math.PI - (Math.PI * step) / steps;
      return [at + Math.cos(turn) * half, spring + Math.sin(turn) * half];
    });
    w.quad(on(one[0], spring, 0.05), on(two[0], spring, 0.05), on(...two, 0.05), on(...one, 0.05), frame);
  }
  lump(w, on, [at - 0.05, at + 0.05, foot, spring + half * 0.9], 0.05, 0.12, frame);
}

// One wing of the gallery on a plane, `long` metres from its start: brick arches below a
// walk with a rail, and a second wall behind it with small trees on top.
function wing(w, on, long, foot, { bays, from = 0, isOpenBelow = true, reach = 2.9 }) {
  const brick = PAINTS.ashlar();
  const pale = PAINTS.pale();
  const wide = (long - from) / bays;
  for (let bay = 0; bay < bays; bay += 1) {
    const u = from + wide * (bay + 0.5);
    if (isOpenBelow) {
      latticeWindow(w, on, u, Math.min(wide * 0.26, 1.05), foot + 1.1);
    }
    latticeWindow(w, (one, two, three = 0) => {
      return on(one, two, three - reach);
    }, u, Math.min(wide * 0.26, 1.05), GALLERY_Y + 0.9);
  }
  // Round white columns stand before the lower wall and carry the walk.
  for (let bay = 0; bay <= bays; bay += 1) {
    const u = Math.min(Math.max(from + wide * bay, from + 0.5), long - 0.5);
    // None of them stands in front of the round arch.
    if (!isOpenBelow && bay > 0 && bay < bays) {
      continue;
    }
    w.turned(on(u, foot, 0.75), [0, 1, 0], [[0, 0.56], [0.4, 0.56], [0.44, 0.42], [GALLERY_Y - foot - 1.1, 0.36], [GALLERY_Y - foot - 0.8, 0.56], [GALLERY_Y - foot - 0.5, 0.56]], [9, 12, 16][w.detail], pale);
  }
  lump(w, on, [from, long, GALLERY_Y - 0.5, GALLERY_Y], -0.2, 1.4, pale);
  lump(w, on, [from, long, GALLERY_Y - 0.72, GALLERY_Y - 0.5], -0.2, 1.1, PAINTS.cast());
  w.quad(on(from, GALLERY_Y, 0), on(long, GALLERY_Y, 0), on(long, GALLERY_Y, -reach - 0.1), on(from, GALLERY_Y, -reach - 0.1), PAINTS.tiles());
  crossRail(w, [on(from, GALLERY_Y, 1.25), on(long, GALLERY_Y, 1.25)], PAINTS.black());
  // The upper wall with its cornice and a band of small tiles.
  const upper = (u, v, d = 0) => {
    return on(u, v, d - reach);
  };
  patch(w, upper, [from, long, GALLERY_Y, ROOF], brick);
  lump(w, upper, [from, long, GALLERY_Y + 3.9, GALLERY_Y + 4.5], 0, 0.06, look("squares", [0.1, 0.3, 0.46]));
  lump(w, upper, [from, long, ROOF - 0.5, ROOF], -0.4, 0.4, pale);
  w.quad(upper(from, ROOF, 0.4), upper(long, ROOF, 0.4), upper(long, ROOF, -7), upper(from, ROOF, -7), PAINTS.shade());
  crossRail(w, [upper(from, ROOF, 0.2), upper(long, ROOF, 0.2)], PAINTS.black(), { high: 0.9 });
  ivy(w, on(long, GALLERY_Y, 1.44), on(from, GALLERY_Y, 1.44), 2, [0, 0, 0], PAINTS.leaf(), long + 3, 1.5);
  ivy(w, upper(long, ROOF, 0.44), upper(from, ROOF, 0.44), 2.6, [0, 0, 0], PAINTS.leaf(), long + 9, 1);
}

// The gallery in the west, with the round arch in its slanted middle part.
export function buildGalleryWest(w) {
  const shine = [];
  const long = Math.hypot(ARCH.to[0] - ARCH.from[0], ARCH.to[1] - ARCH.from[1]);
  const on = plane([ARCH.from[0], 0, ARCH.from[1]], [ARCH.to[0] - ARCH.from[0], ARCH.to[1] - ARCH.from[1]]);
  const cast = PAINTS.ashlar();
  const shape = { at: long / 2, half: ARCH.radius, spring: STREET + 1.85, below: 0.55 };
  archWall(w, on, [0, long, STREET, GALLERY_Y - 0.5], shape, look("plaster", [0.62, 0.6, 0.58]), { deep: 1.7, side: look("cloth", [0.62, 0.2, 0.1], 0.6) });
  // Rings round the arch: small blue tiles between two of stone, and a wide outer one.
  archBand(w, on, shape, ARCH.radius, ARCH.radius + 0.2, 0.26, look("brass", [0.5, 0.34, 0.2]), 0.3);
  archBand(w, on, shape, ARCH.radius + 0.2, ARCH.radius + 1.1, 0.18, look("diamonds", [0.12, 0.34, 0.5]), 0.2);
  archBand(w, on, shape, ARCH.radius + 1.1, ARCH.radius + 1.5, 0.3, PAINTS.cast(), 0.32);
  wing(w, on, long, STREET, { bays: 4, isOpenBelow: false, reach: 6.9 });
  // Its terrace is deep, between two short walls.
  for (const [from, to] of [[-0.4, 0], [long, long + 0.4]]) {
    lump(w, on, [from, to, GALLERY_Y, ROOF], -7.2, -2.5, cast);
  }
  for (const u of [1.9, long - 1.9]) {
    shine.push(lantern(w, on(u, 0.4, 1), [1, 0.7, 0.3], { wide: 0.4, high: 0.7 }));
    ivy(w, on(u - 1.6, 2.4, 0.2), on(u + 1.4, 2.4, 0.2), 4, [0, 0, 0], PAINTS.leaf(), u + 40, 0.8);
  }
  // Ivy grows down over the stones on both sides of the arch, and a long banner hangs
  // from the walk.
  ivy(w, on(shape.at - ARCH.radius - 1.5, GALLERY_Y - 0.6, 0.24), on(0.2, GALLERY_Y - 0.6, 0.24), 4.4, [0, 0, 0], PAINTS.leaf(), 211, 0.62);
  ivy(w, on(long - 0.2, GALLERY_Y - 0.6, 0.24), on(shape.at + ARCH.radius + 1.5, GALLERY_Y - 0.6, 0.24), 4.4, [0, 0, 0], PAINTS.leaf(), 212, 0.62);
  for (const u of [1.1, long - 1.1]) {
    signOn(w, on, [u - 0.8, u + 0.8, STREET + 1.6, GALLERY_Y - 0.56], 1.5, "star", [0.6, 0.12, 0.12]);
  }
  // The straight wing in the west goes on over the lower level to the City.
  const west = plane([BAZAAR.left, 0, BAZAAR.end + 0.4], [0, -1]);
  const whole = BAZAAR.end + 0.4 - ARCH.from[1];
  const door = [3, 6.4];
  holed(w, west, [0, whole, LOW, GALLERY_Y - 0.5], [[...door, LOW, LOW + 3]], cast, { deep: 0.6, side: PAINTS.ashlar(0.5) });
  wing(w, west, whole, STREET, { bays: 4, from: 0 });
  ivy(w, west(whole - 1, GALLERY_Y - 0.6, 0.2), west(door[1] + 1.4, GALLERY_Y - 0.6, 0.2), 3.6, [0, 0, 0], PAINTS.leaf(), 213, 0.9);
  lump(w, west, [door[0] - 0.4, door[1] + 0.4, LOW + 3, LOW + 3.5], 0, 0.5, look("wood", [0.4, 0.2, 0.12]));
  lump(w, west, [door[0] - 0.4, door[0], LOW, LOW + 3], 0, 0.3, look("wood", [0.4, 0.2, 0.12]));
  lump(w, west, [door[1], door[1] + 0.4, LOW, LOW + 3], 0, 0.3, look("wood", [0.4, 0.2, 0.12]));
  shine.push(lantern(w, west(door[0] - 0.9, LOW + 3.2, 1.5), [1, 0.4, 0.2]));
  shine.push(lantern(w, west(door[1] + 0.9, LOW + 3.2, 1.5), [1, 0.4, 0.2]));
  // Its end over the City, and small trees with a red banner on the roof.
  w.quad([BAZAAR.left - 10, LOW - 5, BAZAAR.end + 0.4], [BAZAAR.left, LOW - 5, BAZAAR.end + 0.4], [BAZAAR.left, GALLERY_Y, BAZAAR.end + 0.4], [BAZAAR.left - 10, GALLERY_Y, BAZAAR.end + 0.4], PAINTS.concrete());
  w.quad([BAZAAR.left - 10, GALLERY_Y, BAZAAR.end + 0.4], [BAZAAR.left - 2.9, GALLERY_Y, BAZAAR.end + 0.4], [BAZAAR.left - 2.9, ROOF, BAZAAR.end + 0.4], [BAZAAR.left - 10, ROOF, BAZAAR.end + 0.4], PAINTS.ashlar());
  for (const [place, seed] of [[west(4, ROOF, -4.4), 1], [west(12, ROOF, -4.6), 2], [west(18, ROOF, -4.4), 3], [on(5, ROOF, -4.6), 4], [on(13, ROOF, -4.4), 5]]) {
    shrub(w, place, 2.7, seed * 17, { hasTub: true, colours: [[0.32, 0.38, 0.2], [0.4, 0.34, 0.26], [0.28, 0.36, 0.2]] });
  }
  signOn(w, west, [whole - 5, whole - 3.6, 4.4, 7.4], -2.7, "star", [0.6, 0.12, 0.12]);
  return shine;
}

// The grey block of five storeys with the ramen shop on its ground floor.
export function buildBlock(w) {
  const shine = [];
  const [left, right, front] = [-107, -92, BAZAAR.back + 0.6];
  const cast = PAINTS.plaster();
  const on = plane([left, 0, front], [1, 0]);
  const wide = right - left;
  const floors = [0.6, 4, 7.4, 10.8];
  const top = 14.4;
  // The ground floor, with a door and the long window of the shop.
  const shop = [6, 13.4, STREET + 1.05, STREET + 2.75];
  holed(w, on, [0, wide, STREET, 0.6], [shop, [3.4, 4.7, STREET, STREET + 2.4]], look("stone", [0.72, 0.71, 0.72]), { deep: 0.4, side: PAINTS.dark(0.6) });
  lump(w, on, [0, wide, 0.3, 0.6], -0.2, 0.5, PAINTS.shade());
  // Inside: warm wood, shelves with bowls, bulbs over the counter.
  const inside = look("wood", [0.5, 0.36, 0.2], 0.3);
  w.quad(on(5, STREET, -3.4), on(14.4, STREET, -3.4), on(14.4, 0, -3.4), on(5, 0, -3.4), inside);
  for (const u of [5, 14.4]) {
    w.quad(on(u, STREET, 0), on(u, STREET, -3.4), on(u, 0, -3.4), on(u, 0, 0), inside);
  }
  w.quad(on(5, 0, 0), on(14.4, 0, 0), on(14.4, 0, -3.4), on(5, 0, -3.4), PAINTS.shade(0.2));
  for (const level of [0.9, 1.6, 2.2]) {
    lump(w, on, [5.4, 14, STREET + level, STREET + level + 0.06], -3.3, -2.9, PAINTS.black(0.4));
    for (let index = 0; index < 13; index += 1) {
      const at = on(5.8 + index * 0.64, STREET + level + 0.06, -3.1);
      w.turned(at, [0, 1, 0], [[0, 0.09], [0.1 + 0.16 * chanceAt(index, level, 1), 0.12], [0.24, 0.03]], 6, look("mosaic", [[0.6, 0.55, 0.5], [0.2, 0.36, 0.42], [0.5, 0.2, 0.14]][index % 3], 0.5));
    }
  }
  lump(w, on, [5.7, 13.7, STREET + 0.95, STREET + 1.05], -0.8, 0.5, PAINTS.steel());
  for (let index = 0; index < 5; index += 1) {
    const u = 6.8 + index * 1.45;
    const bulb = on(u, STREET + 2.44, -0.8);
    w.box(bulb, [0.14, 0.2, 0.14], look("lamp", [1, 0.82, 0.42], 0.95), "top");
    w.bar(bulb, add(bulb, [0, 0.8, 0]), 0.02, 0.02, PAINTS.black());
    shine.push([...bulb, 1.8, 1, 0.76, 0.36, 0.6]);
    // Round stools on one leg.
    const stool = on(u - 0.2, STREET, 1.15);
    w.turned(stool, [0, 1, 0], [[0, 0.2], [0.04, 0.05], [0.66, 0.05], [0.68, 0.24], [0.76, 0.24], [0.77, 0.01]], 10, PAINTS.steel());
  }
  // The blue awning with pale stripes and a scalloped edge.
  const awning = look("stripes", [0.05, 0.14, 0.42]);
  w.quad(on(4.6, STREET + 3, 2.4), on(14.8, STREET + 3, 2.4), on(14.8, STREET + 3.9, 0.1), on(4.6, STREET + 3.9, 0.1), awning);
  for (let index = 0; index < 17; index += 1) {
    const u = 4.6 + index * 0.6;
    w.quad(on(u, STREET + 2.7, 2.42), on(u + 0.6, STREET + 2.7, 2.42), on(u + 0.6, STREET + 3, 2.4), on(u, STREET + 3, 2.4), look("cloth", [[0.05, 0.14, 0.42], [0.3, 0.42, 0.6]][index % 2]));
  }
  for (const u of [4.7, 14.7]) {
    w.bar(on(u, STREET, 2.36), on(u, STREET + 3, 2.36), 0.06, 0.06, PAINTS.black());
  }
  // Ivy hangs down over the plaster on both sides of the shop.
  ivy(w, on(4.5, 0.2, 0.16), on(0.1, 0.2, 0.16), 2.6, [0, 0, 0], PAINTS.leaf(), 215, 0.66);
  // Its neon sign, a bowl in a ring.
  const neon = [4.9, 6.1, STREET + 1.2, STREET + 2.4];
  signOn(w, on, neon, 0.12, "ramen", [0.05, 0.05, 0.08]);
  shine.push([...on(5.5, STREET + 1.8, 0.4), 2.6, 0.9, 0.36, 0.6, 0.5]);
  // The upper storeys: a deep panel with rows of small windows on the left between
  // bands of steel studs, and a tower of bay windows on the right.
  const tower = 9.4;
  patch(w, on, [0, wide, 0.6, top], cast);
  for (const [index, level] of floors.entries()) {
    lump(w, on, [0, tower, level - 0.1, level + 0.12], 0, 0.36, PAINTS.shade());
    if (index % 2 === 1) {
      lump(w, on, [0.3, tower - 0.5, level + 0.3, level + 0.98], 0, 0.5, look("studs", [0.62, 0.62, 0.66]));
    } else {
      lump(w, on, [0.3, tower - 0.5, level + 0.3, level + 0.94], 0, 0.22, PAINTS.cast());
    }
    for (let window = 0; window < 4; window += 1) {
      const u = 0.9 + window * 2;
      const isLit = chanceAt(window, index, 91) > 0.55;
      let glass = PAINTS.glass();
      if (isLit) {
        glass = look("panel", [0.58, 0.54, 0.38]);
      }
      pane(w, on, [u, u + 1.4, level + 1.3, level + 2.5], { glass, hasSill: false });
    }
    if (index > 0) {
      airBox(w, on, [2.4 + index * 1.5, level - 1.1]);
    }
    // The bay windows.
    lump(w, on, [tower + 0.7, wide - 0.6, level + 0.5, level + 2.9], 0, 1, PAINTS.cast());
    const bay = (u, v, d = 0) => {
      return on(u, v, d + 1);
    };
    pane(w, bay, [tower + 1.1, wide - 1, level + 0.96, level + 2.5], { glass: look("panel", [0.62, 0.56, 0.36]) });
    lump(w, on, [tower + 0.5, wide - 0.4, level + 2.9, level + 3.1], 0, 1.2, PAINTS.shade());
  }
  lump(w, on, [tower - 0.1, tower + 0.5, 0.6, top + 1.2], 0, 0.5, cast);
  // Blue frames on the front, and a red cloth from the first storey.
  for (const level of [floors[1], floors[3]]) {
    lump(w, on, [0.2, tower - 0.3, level + 0.98, level + 1.12], 0, 0.56, look("steel", [0.12, 0.24, 0.46]));
  }
  ivy(w, on(tower - 0.4, top + 0.6, 0.3), on(0.2, top + 0.6, 0.3), 3.4, [0, 0, 0], PAINTS.leaf(), 214, 1.2);
  lump(w, on, [wide - 0.5, wide, 0.6, top + 1.2], 0, 0.5, cast);
  // Its sides, its roof, and what stands on that.
  const deep = 11;
  for (const [u, way] of [[left, 1], [right, -1]]) {
    let start = front - deep;
    if (way < 0) {
      start = front;
    }
    const side = plane([u, 0, start], [0, way]);
    patch(w, side, [0, deep, STREET, top], cast);
    for (const level of floors) {
      pane(w, side, [2, 3.8, level + 1, level + 2.5]);
      pane(w, side, [6.4, 8.2, level + 1, level + 2.5]);
    }
    pipes(w, [side(5, STREET, 0.16), side(5, top, 0.16)], 2, 0.1, PAINTS.steel(), [0, 0, 1]);
    airBox(w, side, [9, 4.4]);
  }
  slab(w, left - 0.3, right + 0.3, front - deep, front + 0.5, top, PAINTS.shade());
  lump(w, on, [0, tower, top, top + 0.7], -0.4, 0.2, cast);
  lump(w, on, [tower, wide, top, top + 1.4], -5, 0.4, cast);
  crate(w, [left + 3, top, front - 2], [2.4, 1.6, 2], PAINTS.white(), 0);
  crate(w, [left + 6.4, top, front - 3], [2, 2.2, 2], PAINTS.steel(), 0);
  barrel(w, [right - 3, top + 1.4, front - 2.4], 1.1, 2.2, PAINTS.steel());
  // A faded blue sail droops beside its corner.
  sail(w, [on(wide - 0.4, 5.6, 1.2), on(wide + 5, 7.2, 1), on(wide + 4.6, 3.2, 2.6), on(wide + 0.4, 1.4, 2.4)], 0.9, look("cloth", [0.36, 0.38, 0.46]));
  return shine;
}

// The small room beside the ramen shop: a blue floor, grey walls with thick pipes, an
// ochre door, red crates, a picture, and a ring of pink light.
function neonRoom(w, on) {
  const open = 0.12;
  const grey = look("plaster", [0.36, 0.35, 0.38], open);
  const [left, right, deep, top] = [1, 7, -3.4, STREET + 2.7];
  w.quad(on(left, STREET + 0.02, 0), on(right, STREET + 0.02, 0), on(right, STREET + 0.02, deep), on(left, STREET + 0.02, deep), look("paving", [0.12, 0.18, 0.36], open));
  w.quad(on(left, STREET, deep), on(right, STREET, deep), on(right, top, deep), on(left, top, deep), grey);
  w.quad(on(left, top, 0), on(right, top, 0), on(right, top, deep), on(left, top, deep), PAINTS.shade(open));
  for (const u of [left, right]) {
    w.quad(on(u, STREET, 0), on(u, STREET, deep), on(u, top, deep), on(u, top, 0), grey);
  }
  const back = (u, v, d = 0) => {
    return on(u, v, d + deep);
  };
  lump(w, back, [left, right, STREET + 0.9, STREET + 0.98], 0, 0.06, PAINTS.black(open));
  lump(w, back, [1.5, 2.8, STREET, STREET + 2.3], 0, 0.1, look("steel", [0.6, 0.36, 0.05], open));
  signOn(w, back, [3.5, 4.1, STREET + 1.2, STREET + 2], 0.05, "poster", [0.5, 0.48, 0.46], open);
  const tin = PAINTS.steel(open);
  for (const shift of [0, 0.42]) {
    w.pipe([back(4.7 + shift, top, 0.24), back(4.7 + shift, STREET + 1.7, 0.24), back(5.5 + shift, STREET + 0.9, 0.24), back(5.5 + shift, STREET, 0.24)], 0.13, tin, [6, 9, 12][w.detail]);
  }
  w.pipe([back(4.4, STREET + 2.4, 0.5), back(right, STREET + 2.4, 0.5)], 0.17, tin, [6, 9, 12][w.detail]);
  for (let index = 0; index < 5; index += 1) {
    crate(w, on(1.6 + (index % 2) * 0.1, STREET + 0.4 * index, -1.4), [0.9, 0.36, 0.7], look("steel", [0.46, 0.05, 0.06], open), 0.04 * index);
  }
  lump(w, on, [5.6, 6.9, STREET, STREET + 1.06], -1.9, -0.3, PAINTS.dark(open));
  const count = [10, 18, 28][w.detail];
  const middle = [2.9, STREET + 2.1];
  for (const [radius, colour] of [[0.52, [1, 0.24, 0.5]], [0.38, [0.8, 0.86, 1]]]) {
    w.pipe(Array.from({ length: count + 1 }, (empty, index) => {
      const turn = (index / count) * Math.PI * 2;
      return on(middle[0] + Math.cos(turn) * radius, middle[1] + Math.sin(turn) * radius, -1.6);
    }), 0.03, look("lamp", colour, 0.95), 5);
  }
  return [[...on(middle[0], middle[1], -1.2), 3, 1, 0.26, 0.55, 0.6]];
}

// The small houses between the arch and the block, those east of it with the pink
// sign, and roofs further back.
export function buildHouses(w) {
  const shine = [];
  const front = BAZAAR.back + 0.3;
  // A narrow old house with a wooden bay, a balcony, and red and orange cloth.
  const old = plane([-112.4, 0, front], [1, 0]);
  const plaster = PAINTS.plaster();
  holed(w, old, [0, 5.4, STREET, 8.4], [[1.6, 3, STREET, STREET + 2.3]], plaster, { deep: 0.5, side: PAINTS.wood(0.5) });
  lump(w, old, [0.3, 5.1, -0.5, -0.2], 0, 1.4, PAINTS.wood());
  crossRail(w, [old(0.3, -0.2, 1.3), old(5.1, -0.2, 1.3)], PAINTS.wood(), { high: 0.9, each: 0.9 });
  lump(w, old, [0.6, 4.8, 3, 5.4], 0, 0.9, look("lattice", [0.36, 0.2, 0.12]));
  lump(w, old, [0.4, 5, 5.4, 5.6], 0, 1.2, PAINTS.wood());
  for (const [from, to, level] of [[0.8, 2, 0.6], [3.2, 4.6, 0.6], [1, 2.2, 6.4], [3.2, 4.4, 6.4]]) {
    pane(w, old, [from, to, level, level + 1.4]);
  }
  w.quad(old(0, 8.4, 0.4), old(5.4, 8.4, 0.4), old(5.4, 8.4, -9), old(0, 8.4, -9), PAINTS.shade());
  sail(w, [old(0.4, 9.8, -1), old(5, 10.4, -1), old(5.4, 8.7, 2.2), old(0.2, 8.6, 2)], 0.3, look("cloth", [0.86, 0.42, 0.1]));
  w.truss(old(4.6, 8.4, -3), old(4.6, 15.4, -3), { wide: 0.7, high: 0.7, bay: 1, thick: 0.07, strut: 0.04, look: PAINTS.dark() });
  airBox(w, old, [2.4, 1.9]);
  ivy(w, old(5.3, 8.2, 0.2), old(3.2, 8.2, 0.2), 5.4, [0, 0, 0], PAINTS.leaf(), 216, 0.6);
  shine.push(wallLamp(w, old, [2.3, -0.9], [1, 0.7, 0.36], { long: 0.6, open: 0.8 }));
  // The dark house in the east, with a shop under a bright pink sign.
  const east = plane([-92, 0, front], [1, 0]);
  const long = BAZAAR.right + 1.6 + 92;
  const dark = look("plaster", [0.46, 0.45, 0.48]);
  holed(w, east, [0, long, STREET, 9.6], [[1, 7, STREET, STREET + 2.7]], dark, { deep: 0.5, side: PAINTS.black(0.6) });
  signOn(w, east, [1.2, 6.8, STREET + 2.8, STREET + 3.5], 0.3, "letter", [0.05, 0.02, 0.04]);
  for (let index = 0; index < 7; index += 1) {
    const u = 1.4 + index * 0.78;
    w.quad(east(u, STREET + 2.9, 0.34), east(u + 0.4, STREET + 2.9, 0.34), east(u + 0.62, STREET + 3.4, 0.34), east(u + 0.22, STREET + 3.4, 0.34), look("lamp", [1, 0.25, 0.62], 0.9));
  }
  shine.push([...east(4, STREET + 3.1, 0.7), 4.6, 1, 0.22, 0.6, 0.5]);
  shine.push(...neonRoom(w, east));
  for (const [from, to, level] of [[1, 3, 1.4], [4.4, 6.4, 1.4], [8, 10, 1.4], [1, 3, 5.2], [4.4, 6.4, 5.2], [8, 10, 5.2]]) {
    pane(w, east, [from, to, level, level + 1.7]);
  }
  lump(w, east, [0.4, long - 0.4, 4.2, 4.36], 0, 1.3, PAINTS.grate());
  w.railing([east(0.4, 4.36, 1.2), east(long - 0.4, 4.36, 1.2)], PAINTS.black(), { high: 1, step: 1.4 });
  sail(w, [east(1, 9.6, 0.2), east(9, 9.6, 0.2), east(8.6, 7.8, 2.4), east(1.4, 7.6, 2.4)], 0.3, look("cloth", [0.1, 0.26, 0.6]));
  w.quad(east(0, 9.6, 0.3), east(long, 9.6, 0.3), east(long, 9.6, -9), east(0, 9.6, -9), PAINTS.shade());
  airBox(w, east, [7.2, 3]);
  airBox(w, east, [3.4, 3]);
  // The upper town behind: roofs, water tanks and blue covers.
  for (let index = 0; index < 13; index += 1) {
    const x = -146 + index * 6.8;
    const z = -39 - 5 * chanceAt(index, 1, 95);
    const [wide, deep] = [5.6 + 2 * chanceAt(index, 2, 95), 7];
    const tall = 6 + 7 * chanceAt(index, 3, 95);
    const paint = [PAINTS.concrete(), plaster, dark, PAINTS.cast()][index % 4];
    if (x < -150 || (x < -132 && tall > 9)) {
      continue;
    }
    w.box([x, tall / 2 - 1, z], [wide, tall + 2, deep], paint, "bottom");
    const face = plane([x - wide / 2, 0, z + deep / 2], [1, 0]);
    for (const level of [tall - 2.4, tall - 5.4]) {
      if (level > 1) {
        pane(w, face, [0.8, 2.2, level, level + 1.3]);
        pane(w, face, [3, 4.6, level, level + 1.3]);
      }
    }
    if (index % 3 === 0) {
      sail(w, [[x - 3, tall + 1.8, z - 2], [x + 3, tall + 2.2, z - 2], [x + 3, tall + 0.6, z + 4], [x - 3, tall + 0.4, z + 4]], 0.3, look("cloth", [0.12, 0.3, 0.58]));
    } else if (index % 3 === 1) {
      barrel(w, [x, tall, z], 1.1, 2, PAINTS.steel());
    } else {
      crate(w, [x, tall, z], [2.4, 1.4, 2], PAINTS.white(), 0.1);
    }
  }
  // Loads for the shops in the street.
  for (const [x, z, paint, turn] of [[-90.6, -24.6, PAINTS.blue(), 0.1], [-109.6, -24.6, PAINTS.wood(), 0.2], [-83.4, -24, PAINTS.rail(), 0.3], [-91.4, -23.2, PAINTS.wood(), -0.2]]) {
    crate(w, [x, STREET, z], [1.1, 0.8, 1], paint, turn);
    crate(w, [x + 0.1, STREET + 0.8, z], [0.8, 0.5, 0.7], PAINTS.wood(), turn + 0.3);
  }
  table(w, [-85.4, STREET, -23.4], [2.4, 0.8, 1], PAINTS.wood(), 0.1);
  stairs(w, [-81.2, STREET, -24.8], [-81.2, STREET + 2, -27.4], 1.8, 9, PAINTS.cast(), PAINTS.cast(), STREET);
  return shine;
}

// The red rail over the roofs, which carries white gondolas.
export function buildRail(w) {
  const shine = [];
  const stops = [[-152, 10, -46], [-128, 12.4, -39], [-112, 15.4, -35], [-98, 17.8, -31], [-82, 18.6, -31], [-64, 16.4, -36], [-44, 14.4, -37], [-26, 13.6, -40]];
  const at = (share) => {
    const place = share * (stops.length - 1);
    const index = Math.min(Math.floor(place), stops.length - 2);
    const part = place - index;
    const [before, one, two, after] = [stops[Math.max(index - 1, 0)], stops[index], stops[index + 1], stops[Math.min(index + 2, stops.length - 1)]];
    return [0, 1, 2].map((axis) => {
      const [a, b, c, d] = [before[axis], one[axis], two[axis], after[axis]];
      return 0.5 * (2 * b + (c - a) * part + (2 * a - 5 * b + 4 * c - d) * part ** 2 + (3 * b - a - 3 * c + d) * part ** 3);
    });
  };
  const red = PAINTS.redSteel();
  const steps = [12, 30, 48][w.detail];
  const aside = (share) => {
    const way = unitOf(add(at(Math.min(share + 0.01, 1)), at(Math.max(share - 0.01, 0)), -1));
    return unitOf([-way[2], 0, way[0]]);
  };
  for (const side of [-2.3, 2.3]) {
    for (let index = 0; index < steps; index += 1) {
      const [from, to] = [index / steps, (index + 1) / steps];
      girder(w, add(at(from), aside(from), side), add(at(to), aside(to), side), 0.62, red);
    }
  }
  const frames = [5, 11, 13][w.detail];
  for (let index = 0; index <= frames; index += 1) {
    const share = index / frames;
    const middle = at(share);
    const way = aside(share);
    const [one, two] = [add(middle, way, -2.9), add(middle, way, 2.9)];
    girder(w, add(one, [0, 0.62, 0]), add(two, [0, 0.62, 0]), 0.56, red);
    girder(w, add(one, [0, -3, 0]), add(two, [0, -3, 0]), 0.4, red);
    for (const post of [one, two]) {
      w.bar([post[0], 1, post[2]], [post[0], post[1] + 0.6, post[2]], 0.5, 0.5, red);
    }
    w.bar(add(one, [0, -3, 0]), add(two, [0, 0.4, 0]), 0.16, 0.16, red);
    w.bar(add(two, [0, -3, 0]), add(one, [0, 0.4, 0]), 0.16, 0.16, red);
    if (index % 3 === 1) {
      shine.push([...add(middle, [0, 1.3, 0]), 1.8, 1, 0.24, 0.14, -0.7]);
    }
  }
  // The gondolas hang on arms under it.
  for (const share of [0.22, 0.43, 0.52, 0.72, 0.9]) {
    const top = at(share);
    const way = unitOf(add(at(Math.min(share + 0.02, 1)), top, -1));
    const hung = add(top, [0, -2.6, 0]);
    w.box(add(top, [0, 0.1, 0]), [1.2, 0.5, 1.2], PAINTS.dark());
    for (const side of [-1, 1]) {
      w.bar(add(top, way, side * 0.8), add(hung, way, side * 1.4), 0.07, 0.07, PAINTS.dark());
    }
    w.within(hung, [way[0], 0, way[2]], [0, 1, 0], [-way[2], 0, way[0]], () => {
      w.box([0, -0.8, 0], [4.6, 1.5, 2.2], PAINTS.white());
      w.box([0, -0.02, 0], [4.8, 0.14, 2.4], PAINTS.shade());
      w.box([0, -1.6, 0], [4.2, 0.14, 1.8], PAINTS.dark());
      w.box([0, -0.8, 1.12], [4, 0.16, 0.05], PAINTS.rail());
      w.box([0, -0.8, -1.12], [4, 0.16, 0.05], PAINTS.rail());
    });
  }
  return shine;
}
