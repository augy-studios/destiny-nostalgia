// Explore: the six lit places in the desert round the Hexahedron, pieces of
// other worlds that lie half buried in the sand, and the blocks strewn between
// them. Modelled by hand after pictures of the real ones.
import { seededRandom } from "../../play/hexahedron-scene-paint.js";
import { CUBES, FIELD, HALF_CUBE, LIT_PLACES, ROAD, sandAt } from "./hexahedron-ground.js";
import { BRONZE, HORN, LIGHT, METAL, STONE } from "./hexahedron-shapes.js";

// The rings of light that hang over the places, as { path, colour }: their glow is drawn apart.
export const rings = [];

const PALE = [0.34, 0.37, 0.41];
const GREY = [0.3, 0.33, 0.38];
const DARK = [0.055, 0.06, 0.08];
const COPPER = [0.4, 0.17, 0.055];
const OLD_COPPER = [0.15, 0.062, 0.022];
const RED = [0.4, 0.075, 0.05];
const RED_LIGHT = [3.4, 1.05, 1.5];
const WHITE_LIGHT = [1.7, 2.7, 3.1];

// The places by their name.
const PLACES = Object.fromEntries(LIT_PLACES.map((place) => { return [place.id, place]; }));

// Tools that work round one place: x and z from its middle, y from its sand.
function toolsAt(shapes, id) {
  const [middleX, middleZ] = PLACES[id].at;
  function sandNear(x, z) {
    return sandAt(middleX + x, middleZ + z);
  }
  // A spot in the world. `y` counts from the sand right there.
  function spot(x, y, z) {
    return [middleX + x, sandNear(x, z) + y, middleZ + z];
  }
  const tools = {
    spot,
    sandNear,
    block(x, y, z, size, options) {
      shapes.block({ at: spot(x, y, z), size, ground: sandNear(x, z), ...options });
    },
    lathe(x, y, z, outline, options) {
      shapes.lathe({ at: spot(x, y, z), outline, ground: sandNear(x, z), ...options });
    },
    // A slab of stone with a band of worn copper round one end, as they lie
    // about everywhere here. `share` is how much of its length the band takes.
    trimmed(x, y, z, size, { turns = [0, 0, 0], tint = PALE, share = 0.16, end = 1, cap = COPPER } = {}) {
      const at = spot(x, y, z);
      const ground = sandNear(x, z);
      const long = size[1] * (1 - share);
      const [turn, lean, roll] = turns;
      // The way its own upright axis points after it was turned.
      const upX = -Math.sin(roll);
      const upY = Math.cos(roll) * Math.cos(lean);
      const upZ = Math.cos(roll) * Math.sin(lean);
      const way = [upX * Math.cos(turn) + upZ * Math.sin(turn), upY, upZ * Math.cos(turn) - upX * Math.sin(turn)];
      function along(distance) {
        return at.map((value, axis) => { return value + way[axis] * distance * end; });
      }
      shapes.block({ at: along(-(size[1] - long) / 2), size: [size[0], long, size[2]], turns, tint, ground });
      // A sunken field on its two broad sides.
      for (const [inset, dull] of [[0.72, 0.62], [0.6, 0.86]]) {
        shapes.block({ at: along(-(size[1] - long) / 2), size: [size[0] * inset, long * (inset + 0.06), size[2] + (inset - 0.6) * 0.5 + 0.08 + (0.72 - inset) * 0.9], turns, tint: tint.map((part) => { return part * dull; }), edge: 0.03, ground });
      }
      shapes.block({ at: along(long / 2 - 0.02), size: [size[0] * 0.95, 0.16, size[2] * 0.95], turns, tint: DARK, kind: METAL, edge: 0.02 });
      shapes.block({ at: along((size[1] - (size[1] - long)) / 2 + 0.05), size: [size[0] * 1.01, size[1] - long, size[2] * 1.01], turns, tint: cap, kind: BRONZE, ground });
    },
    // A thin pole with a dark bar that hangs over it.
    pole(x, z, tall) {
      const foot = spot(x, -0.4, z);
      const top = [foot[0], foot[1] + tall, foot[2]];
      shapes.rod({ path: [foot, top], radiusAt() { return 0.035; }, tint: DARK, kind: METAL, segments: 5, ground: sandNear(x, z) });
      shapes.block({ at: [top[0], top[1] + 1.1, top[2]], size: [0.42, 2.2, 0.42], tint: [0.12, 0.09, 0.08], kind: BRONZE, edge: 0.05, ground: sandNear(x, z) });
    },
    // A wall that bends round the place's own middle [x, z].
    bent({ x, z, inner, outer, from, to, foot = -1, heightAt, tint, kind = STONE, top = null, steps = 12 }) {
      const middle = spot(x, 0, z);
      function pointAt(radius, share, y) {
        const angle = from + (to - from) * share;
        return [middle[0] + Math.cos(angle) * radius, middle[1] + y, middle[2] + Math.sin(angle) * radius];
      }
      const outline = [];
      for (let step = 0; step < steps; step += 1) {
        const start = step / steps;
        const end = (step + 1) / steps;
        const [low, high] = [heightAt(start), heightAt(end)];
        shapes.face([pointAt(outer, start, foot), pointAt(outer, start, low), pointAt(outer, end, high), pointAt(outer, end, foot)], tint, kind);
        shapes.face([pointAt(inner, end, foot), pointAt(inner, end, high), pointAt(inner, start, low), pointAt(inner, start, foot)], tint, kind);
        let topTint = tint;
        let topKind = kind;
        if (top !== null) {
          topTint = top;
          topKind = BRONZE;
        }
        shapes.face([pointAt(outer, start, low), pointAt(inner, start, low), pointAt(inner, end, high), pointAt(outer, end, high)], topTint, topKind);
        if (top !== null) {
          // The band goes down over the edge a little.
          for (const [radius, one, two] of [[outer + 0.03, start, end], [inner - 0.03, end, start]]) {
            shapes.face([pointAt(radius, one, heightAt(one) - 0.5), pointAt(radius, one, heightAt(one)), pointAt(radius, two, heightAt(two)), pointAt(radius, two, heightAt(two) - 0.5)], topTint, topKind);
          }
        }
        outline.push(pointAt(outer, start, low), pointAt(inner, start, low));
      }
      shapes.face([pointAt(inner, 0, foot), pointAt(inner, 0, heightAt(0)), pointAt(outer, 0, heightAt(0)), pointAt(outer, 0, foot)], tint, kind);
      shapes.face([pointAt(outer, 1, foot), pointAt(outer, 1, heightAt(1)), pointAt(inner, 1, heightAt(1)), pointAt(inner, 1, foot)], tint, kind);
      outline.push(pointAt(outer, 1, heightAt(1)), pointAt(inner, 1, heightAt(1)));
      // In pieces, because one outline round it all would fill the bend.
      for (let step = 0; step + 1 < outline.length / 2; step += 1) {
        const top4 = outline.slice(step * 2, step * 2 + 4);
        shapes.shadow([...top4, ...top4.map((point) => { return [point[0], middle[1], point[2]]; })], middle[1]);
      }
    },
    // The open ring of light that hangs over a place. Its two ends miss each other.
    ring(tall, radius, colour, turn) {
      const middle = spot(0, tall, 0);
      const path = [];
      const steps = 60;
      for (let step = 0; step <= steps; step += 1) {
        const share = step / steps;
        const angle = turn + share * Math.PI * 2.1;
        const wide = radius * (1 + (share - 0.5) * 0.14);
        path.push([middle[0] + Math.cos(angle) * wide, middle[1] + (share - 0.5) * 0.9, middle[2] + Math.sin(angle) * wide]);
      }
      shapes.rod({ path, radiusAt(share) { return 0.075 * Math.min(1, share * 14 + 0.25, (1 - share) * 14 + 0.25); }, tint: colour, kind: LIGHT, segments: 6 });
      rings.push({ path, colour });
    },
  };
  return tools;
}

/* ------------------------------------------------------------------ */
/* The places                                                           */
/* ------------------------------------------------------------------ */

// Letters as lines on a grid 2 wide and 3 high.
const LETTERS = {
  C: [[[2, 2.6], [1.5, 3], [0.5, 3], [0, 2.4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.4]]],
  L: [[[0, 3], [0, 0], [1.8, 0]]],
  O: [[[0.5, 0], [0, 0.6], [0, 2.4], [0.5, 3], [1.5, 3], [2, 2.4], [2, 0.6], [1.5, 0], [0.5, 0]]],
  V: [[[0, 3], [1, 0], [2, 3]]],
  I: [[[1, 0], [1, 3]]],
  S: [[[2, 2.6], [1.5, 3], [0.5, 3], [0, 2.4], [0.4, 1.7], [1.6, 1.3], [2, 0.6], [1.5, 0], [0.5, 0], [0, 0.4]]],
};

// Mars: the bent wall of Clovis Bray, and a black slab with three poles on it.
function buildClovis(shapes) {
  const place = toolsAt(shapes, "clovis");
  const radius = 13;
  const wallStart = -0.5;
  const wallEnd = 2.7;
  place.bent({ x: 0, z: 0, inner: radius, outer: radius + 0.7, from: wallStart, to: wallEnd, heightAt() { return 3.7; }, tint: [0.16, 0.19, 0.24], kind: METAL, steps: 32 });
  const middle = place.spot(0, 0, 0);
  // Its inside is covered with small square plates.
  for (let count = 0; count <= 64; count += 1) {
    const angle = wallStart + ((wallEnd - wallStart) * count) / 64;
    const at = [middle[0] + Math.cos(angle) * (radius - 0.02), middle[1] + 1.6, middle[2] + Math.sin(angle) * (radius - 0.02)];
    shapes.block({ at, size: [0.09, 4.1, 0.09], turns: [-angle, 0, 0], tint: [0.4, 0.46, 0.54], kind: METAL, edge: 0.01 });
  }
  for (const height of [0.55, 1.18, 1.8, 2.43, 3.05, 3.68]) {
    place.bent({ x: 0, z: 0, inner: radius - 0.06, outer: radius, from: wallStart, to: wallEnd, foot: height - 0.05, heightAt() { return height + 0.05; }, tint: [0.4, 0.46, 0.54], kind: METAL, steps: 24 });
  }
  // The company's name, in letters as tall as a person.
  let shift = 0;
  for (const letter of ["C", "L", "O", "V", "I", "S"]) {
    for (const line of LETTERS[letter]) {
      const path = line.map(([across, up]) => {
        const angle = 0.95 +
 (shift + across) * 0.052;
        return [middle[0] + Math.cos(angle) * (radius - 0.16), middle[1] + 0.75 + up * 0.72, middle[2] + Math.sin(angle) * (radius - 0.16)];
      });
      shapes.rod({ path, radiusAt() { return 0.13; }, tint: [0.62, 0.7, 0.78], kind: METAL, segments: 6 });
    }
    shift += 2.7;
  }
  // The black slab, dug in on one side.
  place.block(-15, 1.6, -9, [21, 12, 2.6], { turns: [0.7, -0.62, 0.34], tint: DARK, kind: METAL, edge: 0.3 });
  place.block(-14.2, 3, -8, [17, 8, 1.6], { turns: [0.7, -0.62, 0.34], tint: [0.035, 0.038, 0.055], kind: METAL, edge: 0.5 });
  place.pole(-19, -13, 9);
  place.pole(-14.5, -14.5, 11);
  place.pole(-10, -15, 13);
  place.pole(9, 14, 7);
  place.trimmed(7, 3.4, 15.5, [3.4, 9, 3], { turns: [0.3, 0, 0], tint: GREY, share: 0.1, cap: [0.3, 0.2, 0.14] });
  place.trimmed(12, 1.4, 13, [4.4, 4.6, 3.4], { turns: [0.9, 0.06, 0.04], tint: GREY });
  // A small dish on its stand.
  place.lathe(-5.4, 0, 7, [[0.5, 0], [0.4, 0.3], [0.12, 0.4], [0.12, 1.5]], { tint: GREY, kind: METAL, segments: 10 });
  place.lathe(-5.4, 1.7, 7, [[0.05, 0], [0.7, 0.16], [1.15, 0.5], [1.1, 0.52], [0.66, 0.22], [0.02, 0.1]], { turns: [0.6, 0.7, 0], tint: PALE, kind: METAL, segments: 16 });
  place.ring(13, 6.6, WHITE_LIGHT, 0.8);
  return [
    { at: [-6, -6], half: [9, 5], turn: 0.6, colour: "violet", strength: 1 },
    { at: [-9, -4], half: [5, 3], turn: 0.6, colour: "pink", strength: 0.6 },
    { at: [13, 9], half: [6, 4], turn: -0.4, colour: "violet", strength: 0.8 },
  ];
}

// Mercury: the sundial floor of the Lighthouse between two broken columns.
function buildLighthouse(shapes) {
  const place = toolsAt(shapes, "lighthouse");
  const random = seededRandom(9127);
  const stone = [0.42, 0.38, 0.38];
  const wood = [0.07, 0.045, 0.045];
  place.lathe(0, 0, 0, [[10.4, -0.4], [10.4, 0.16], [9.7, 0.2], [9.6, 0.12], [7.3, 0.12], [7.2, 0.24], [6.6, 0.24], [6.5, 0.1], [6.3, 0.1]], { tint: stone, segments: 56 });
  place.lathe(0, 0, 0, [[6.3, 0.1], [5.2, 0.05], [0.05, 0.05]], { tint: [0.09, 0.035, 0.03], kind: METAL, segments: 40 });
  for (const radius of [8.3, 5.6, 3.4]) {
    place.lathe(0, 0.13, 0, [[radius + 0.07, 0], [radius + 0.05, 0.04], [radius - 0.05, 0.04], [radius - 0.07, 0]], { tint: COPPER, kind: BRONZE, segments: 48 });
  }

  // A row of old books, side by side from [x, z] along `turn`. Some lean or lie flat.
  function books(x, y, z, turn, count) {
    let along = 0;
    for (let index = 0; index < count; index += 1) {
      const thick = 0.1 + random() * 0.12;
      const tall = 0.5 + random() * 0.32;
      let tint = [0.035, 0.03, 0.036];
      if (random() < 0.3) {
        tint = [0.12, 0.03, 0.026];
      } else if (random() < 0.2) {
        tint = [0.2, 0.17, 0.15];
      }
      along += thick / 2 + 0.02;
      const at = [x + Math.cos(turn) * along, z - Math.sin(turn) * along];
      let lean = 0;
      if (random() < 0.2) {
        lean = -0.24;
      }
      place.block(at[0], y + tall / 2, at[1], [thick, tall, 0.52], { turns: [turn, 0, lean], tint, kind: METAL, edge: 0.015 });
      along += thick / 2;
      if (random() < 0.16) {
        along += 0.35;
      }
    }
  }
  // Books that lie on top of each other.
  function pile(x, y, z, count) {
    let height = y;
    for (let index = 0; index < count; index += 1) {
      const thick = 0.12 + random() * 0.1;
      place.block(x, height + thick / 2, z, [0.62 + random() * 0.16, thick, 0.5], { turns: [random() * 0.7, 0, 0], tint: [0.04 + random() * 0.08, 0.03, 0.03], kind: METAL, edge: 0.015 });
      height += thick;
    }
  }
  // A jar with a belly, `size` metres wide.
  function jar(x, y, z, size, tint) {
    place.lathe(x, y, z, [[0.24, 0], [0.5, 0.3], [0.46, 0.62], [0.2, 0.82], [0.17, 1], [0.3, 1.12], [0.24, 1.12], [0.02, 0.9]].map(([radius, up]) => { return [radius * size, up * size]; }), { tint, kind: BRONZE, segments: 14 });
  }

  // The bench that goes half round the dial, on its legs.
  place.bent({ x: 0, z: 0, inner: 3.9, outer: 5, from: 2, to: 4.6, foot: 0.75, heightAt() { return 1.05; }, tint: [0.2, 0.09, 0.05], kind: BRONZE, top: COPPER, steps: 22 });
  place.bent({ x: 0, z: 0, inner: 4.15, outer: 4.75, from: 2.06, to: 4.54, foot: 0, heightAt() { return 0.8; }, tint: [0.05, 0.02, 0.02], kind: METAL, steps: 22 });
  for (let count = 0; count < 9; count += 1) {
    const angle = 2.06 + count * 0.31;
    place.block(Math.cos(angle) * 4.92, 0.4, Math.sin(angle) * 4.92, [0.16, 0.8, 0.16], { turns: [-angle, 0, 0], tint: [0.16, 0.07, 0.04], kind: BRONZE, edge: 0.03 });
  }
  // The great open book on its stand.
  place.block(-1.5, 0.6, -1.6, [1.7, 1.2, 0.9], { turns: [0.24, 0, 0], tint: stone, edge: 0.05 });
  place.block(-1.5, 0.62, -1.14, [1.1, 0.7, 0.12], { turns: [0.24, 0, 0], tint: DARK, kind: METAL, edge: 0.02 });
  for (const side of [-1, 1]) {
    place.block(-1.5 + side * 0.46, 1.62, -1.62 - side * 0.11, [0.96, 0.09, 1.4], { turns: [0.24, 0.95, side * 0.1], tint: [0.62, 0.42, 0.26], edge: 0.02 });
  }
  place.block(-1.5, 1.55, -1.72, [2.1, 0.07, 1.55], { turns: [0.24, 0.95, 0], tint: [0.07, 0.04, 0.035], kind: METAL, edge: 0.02 });
  pile(0.1, 0.1, -1.9, 4);
  place.block(0.3, 0.45, -1.7, [1.2, 0.9, 0.7], { turns: [-0.2, 0, 0], tint: wood, kind: METAL, edge: 0.03 });
  jar(0.1, 0.9, -1.7, 0.4, COPPER);
  jar(0.6, 0.9, -1.6, 0.3, OLD_COPPER);
  // The model of the planets: rings on a foot, some level and some tipped.
  place.lathe(1.5, 0, 0.9, [[0.7, 0.05], [0.66, 0.14], [0.16, 0.24], [0.11, 1], [0.3, 1.16], [0.02, 1.2]], { tint: COPPER, kind: BRONZE, segments: 20 });
  for (const [radius, up, lean, roll] of [[1.05, 0.22, 0, 0], [1.3, 1.16, 0.04, 0.05], [0.96, 1.24, -0.05, 0.08], [0.72, 1.5, 1.2, 0.3], [0.55, 1.5, 0.6, -0.9]]) {
    place.lathe(1.5, up, 0.9, [[radius - 0.05, -0.05], [radius + 0.05, 0], [radius - 0.05, 0.05], [radius - 0.1, 0], [radius - 0.05, -0.05]], { turns: [0, lean, roll], tint: COPPER, kind: BRONZE, segments: 34 });
  }
  for (let count = 0; count < 6; count += 1) {
    const angle = count * 1.05;
    const far = 0.55 + (count % 3) * 0.3;
    place.lathe(1.5 + Math.cos(angle) * far, 1.36 + (count % 2) * 0.12, 0.9 + Math.sin(angle) * far, [[0.01, -0.13], [0.12, -0.05], [0.12, 0.05], [0.01, 0.13]], { tint: COPPER, kind: BRONZE, segments: 12 });
  }
  place.block(3.1, 0.4, 0.5, [0.7, 0.8, 0.6], { turns: [0.5, 0, 0], tint: stone, edge: 0.04 });
  pile(3.1, 0.8, 0.5, 2);

  // A broken column of drums that no longer sit quite on each other.
  function column(x, z, radius, long, turns, belts) {
    const outline = [[radius * 1.02, -1.4]];
    let up = 0.4;
    let wide = radius;
    while (up < long - 0.8) {
      outline.push([wide, up], [wide * 0.985, up + 0.02]);
      const next = radius * (0.9 + random() * 0.12) * (1 - (up / long) * 0.08);
      outline.push([next, up + 0.05]);
      up += 0.5 + random() * random() * 5.5;
      outline.push([next * 0.99, Math.min(up, long) - 0.03]);
      wide = next;
    }
    outline.push([wide, long], [wide * 0.7, long + 0.3], [0.05, long - 0.2]);
    place.lathe(x, 0, z, outline, { turns, tint: stone, segments: 30 });
    const [, lean, roll] = turns;
    for (const height of belts) {
      place.lathe(x - Math.sin(roll) * height, Math.cos(roll) * Math.cos(lean) * height, z + Math.cos(roll) * Math.sin(lean) * height, [[radius * 0.98, -0.08], [radius * 1.05, -0.05], [radius * 1.05, 0.06], [radius * 0.98, 0.09]], { turns, tint: RED, kind: METAL, segments: 30 });
    }
  }
  column(-10.6, -1.6, 1.45, 16.5, [0, 0.04, 0.24], []);
  column(11.8, 1.2, 1.95, 13.4, [0, 0.03, -0.12], [10.6, 11.1, 11.4, 12, 12.3]);
  // The block it stands on, broken away underneath.
  place.block(11.7, 0.7, 1.6, [6, 2.3, 5.4], { turns: [0.24, 0.03, -0.05], tint: stone, edge: 0.12 });
  for (let count = 0; count < 18; count += 1) {
    const size = 0.2 + random() * random() * 0.6;
    place.block(8.9 + random() * 5.4, random() * 1, 4 + random() * 0.8, [size, size * 0.7, size * 0.8], { turns: [random() * 3, random(), random()], tint: [0.16, 0.08, 0.075], edge: 0.1 });
  }
  // The desk that bends towards it, full of books.
  place.bent({ x: 13.6, z: -2, inner: 5.2, outer: 6.6, from: 2.5, to: 3.75, foot: 0, heightAt() { return 1; }, tint: wood, kind: METAL, top: stone, steps: 12 });
  place.bent({ x: 13.6, z: -2, inner: 4.6, outer: 5.3, from: 2.5, to: 3.75, foot: 0, heightAt() { return 1.7; }, tint: [0.2, 0.17, 0.17], top: stone, steps: 12 });
  for (let count = 0; count < 5; count += 1) {
    const angle = 2.6 + count * 0.23;
    books(13.6 + Math.cos(angle) * 5.6, 1, -2 + Math.sin(angle) * 5.6, Math.PI / 2 - angle + Math.PI, 5);
    books(13.6 + Math.cos(angle) * 6.9, 0, -2 + Math.sin(angle) * 6.9, Math.PI / 2 - angle + Math.PI, 4);
    pile(13.6 + Math.cos(angle) * 5, 1.7, -2 + Math.sin(angle) * 5, 1 + (count % 3));
  }
  place.block(8.1, 0.65, 4.4, [1.7, 1.3, 1.3], { turns: [0.2, 0, 0], tint: wood, kind: METAL, edge: 0.03 });
  place.block(8.1, 1.34, 4.4, [1.9, 0.1, 1.5], { turns: [0.2, 0, 0], tint: stone, edge: 0.03 });
  jar(7.8, 1.4, 4.3, 0.5, COPPER);
  jar(8.4, 1.4, 4.6, 0.42, OLD_COPPER);
  jar(8.7, 1.4, 4.1, 0.5, COPPER);
  jar(8.2, 0.05, 6.2, 1.15, COPPER);
  place.lathe(6.9, 0.05, 6.4, [[0.3, 0], [0.62, 0.2], [0.6, 0.36], [0.34, 0.5], [0.3, 0.62], [0.02, 0.62]], { tint: stone, segments: 16 });
  books(9.6, 1.85, 3.4, 0.24, 6);
  books(9.4, 1.85, 2.4, 0.24, 7);
  pile(10.4, 1.85, 3.7, 5);

  // The long shelf at the back, bent round the dial, with its two broken towers.
  place.bent({ x: 0, z: 0, inner: 10.6, outer: 12.6, from: 4.2, to: 5.24, foot: 0, heightAt() { return 1.9; }, tint: [0.2, 0.17, 0.17], top: stone, steps: 16 });
  place.bent({ x: 0, z: 0, inner: 9.9, outer: 10.7, from: 4.24, to: 5.2, foot: 0, heightAt() { return 1.15; }, tint: wood, kind: METAL, top: stone, steps: 16 });
  for (let count = 0; count < 8; count += 1) {
    const angle = 4.27 + count * 0.118;
    books(Math.cos(angle) * 10.2, 1.15, Math.sin(angle) * 10.2, -Math.PI / 2 - angle, 5);
    books(Math.cos(angle) * 9.7, 0.1, Math.sin(angle) * 9.7, -Math.PI / 2 - angle, 4);
    if (count % 2 === 0) {
      books(Math.cos(angle) * 11, 1.9, Math.sin(angle) * 11, -Math.PI / 2 - angle, 4);
    }
  }
  for (const angle of [4.22, 5.22]) {
    const x = Math.cos(angle) * 11.6;
    const z = Math.sin(angle) * 11.6;
    place.block(x, 1.2, z, [2.6, 2.6, 2.6], { turns: [-angle, 0, 0], tint: stone, edge: 0.12 });
    place.lathe(x, 2.4, z, [[1.05, 0], [1.05, 0.7], [0.92, 0.75], [0.95, 1.4], [0.8, 1.45], [0.84, 2], [0.68, 2.05], [0.7, 2.7], [0.5, 2.75], [0.52, 3.2], [0.02, 3.1]], { tint: stone, segments: 18 });
    // What is left of its upper floors: splinters all round.
    for (let count = 0; count < 11; count += 1) {
      const way = count * 0.571;
      const far = 0.34 + (count % 3) * 0.14;
      const tall = 0.7 + random() * 1.3;
      place.block(x + Math.cos(way) * far, 4.7 + tall / 2, z + Math.sin(way) * far, [0.12, tall, 0.08], { turns: [way, 0, random() * 0.1], tint: [0.5, 0.34, 0.28], edge: 0.02, taper: 0.5 });
    }
  }
  jar(3.6, 1.9, -10.6, 0.9, OLD_COPPER);
  jar(-3.4, 1.9, -10.8, 0.6, COPPER);
  place.trimmed(-0.8, 3.6, -17.5, [6, 10, 4.4], { turns: [0.2, 0, 0], tint: stone, share: 0.1, cap: [0.5, 0.07, 0.05] });
  place.trimmed(19, 0.8, -4, [4.6, 6.4, 3], { turns: [1.2, 1.4, 0], tint: stone });
  // Pieces of the outer floor, tipped up.
  for (const [x, z, turn, lean] of [[-8, 9.5, 0.7, 0.16], [1, 12.4, 0.1, -0.12], [-13, -4.6, 1.3, 0.12]]) {
    place.block(x, -0.05, z, [4.6, 0.34, 2.4], { turns: [turn, lean, 0.06], tint: stone, edge: 0.12 });
  }
  place.ring(15, 6.8, RED_LIGHT, 0.2);
  return [
    { at: [-15, 2], half: [7, 5], turn: 0.3, colour: "pink", strength: 1 },
    { at: [-2, -18], half: [9, 4], turn: 0, colour: "pink", strength: 0.9 },
    { at: [4, 17], half: [6, 3], turn: 0, colour: "pink", strength: 0.6 },
    { at: [17, 5], half: [3, 4], turn: 0, colour: "pink", strength: 0.5 },
  ];
}

// Io: three great tusks, the backbone they belong to, and a bend of poles.
function buildBones(shapes) {
  const place = toolsAt(shapes, "bones");
  const moss = [0.25, 0.26, 0.1];
  for (let count = 0; count < 3; count += 1) {
    const x = -7 + count * 3.3;
    const z = 3.5 + count * 0.5;
    const path = [];
    for (let step = 0; step <= 16; step += 1) {
      const angle = (step / 16) * 1.5;
      path.push(place.spot(x + (1 - Math.cos(angle)) * 4.4 - Math.sin(angle * 2) * 1.1, 0, z));
    }
    // The whole bend stands on the sand at its foot.
    const foot = path[0][1];
    path.forEach((point, step) => { point[1] = foot - 0.8 + Math.sin((step / 16) * 1.5) * (9.4 + count * 0.5); });
    shapes.rod({
      path,
      radiusAt(share) { return 0.74 * (1 - share)
 ** 0.6 + 0.07 + Math.sin(share * 40) * 0.02; },
      tint: moss,
      tintAt(share) { return [0.25 + share * 0.2, 0.26 + share * 0.12, 0.1 + share * 0.04]; },
      kind: HORN,
      segments: 12,
      ground: place.sandNear(x, z),
    });
    place.lathe(x - 0.1, -0.5, z, [[2.4, 0], [1.6, 0.6], [0.8, 0.95], [0.05, 1]], { tint: [0.46, 0.5, 0.55], segments: 16 });
  }
  // Bones of the back, each with three spurs, sunk to different depths.
  for (let count = 0; count < 7; count += 1) {
    const x = -5.5 + count * 2.3;
    const z = -4.6 - Math.sin(count * 0.5) * 1.6;
    const turn = 0.35 - count * 0.12;
    const low = (count % 3) * 0.25;
    const bone = [0.22, 0.24, 0.24];
    place.lathe(x, 0.7 - low, z, [[0.05, -0.75], [0.9, -0.7], [1.05, -0.5], [0.78, 0], [1.05, 0.5], [0.9, 0.7], [0.05, 0.75]], { turns: [turn, Math.PI / 2, 0.2], tint: bone, kind: HORN, segments: 14 });
    place.block(x, 2 - low, z, [0.42, 2, 1.1], { turns: [turn, 0.25, 0.1], tint: bone, kind: HORN, edge: 0.14, taper: 0.45 });
    for (const side of [-1, 1]) {
      place.block(x + Math.cos(turn) * side * 1.25, 0.95 - low, z - Math.sin(turn) * side * 1.25, [1.7, 0.4, 0.8], { turns: [turn, 0, side * 0.35], tint: bone, kind: HORN, edge: 0.12 });
    }
  }
  for (let count = 0; count < 6; count += 1) {
    const angle = 3.5 + count * 0.48;
    place.pole(1 + Math.cos(angle) * 11, 0.5 + Math.sin(angle) * 9, 6.4 + (count % 2) * 0.6);
  }
  place.trimmed(-14.5, 2.4, 2.4, [3.4, 7, 3.2], { turns: [0.15, 0, 0.02], tint: GREY, share: 0.09, cap: [0.32, 0.22, 0.15] });
  place.trimmed(6.2, 2.4, 4.4, [3.2, 7.4, 3.4], { turns: [-0.12, 0, 0], share: 0.08, cap: [0.32, 0.22, 0.15] });
  place.trimmed(13, 0.9, 0.2, [3, 5.4, 2.4], { turns: [1.1, 1.45, 0], tint: GREY });
  place.trimmed(15.5, 1.6, 8, [3.6, 5.6, 3], { turns: [0.5, 0.1, 0.24], tint: GREY });
  return [
    { at: [-9, 5], half: [7, 4], turn: 0, colour: "violet", strength: 0.18 },
    { at: [3, -5], half: [7, 3], turn: 0.1, colour: "violet", strength: 0.55 },
  ];
}

// The outline of a bowl or a ball's half from its rim down.
function bowlOutline(radius) {
  const outline = [[0.02, -radius * 0.96]];
  for (let step = 1; step <= 8; step += 1) {
    const angle = (step / 8) * (Math.PI / 2);
    outline.push([Math.sin(angle) * radius, -Math.cos(angle) * radius * 0.96]);
  }
  outline.push([radius, 0.12], [radius * 0.93, 0.12], [radius * 0.9, 0], [0.02, -radius * 0.12]);
  return outline;
}

// A small copy of the ground where the Phalanx Echo waits: scooped walls in a
// ring, and copper bowls that balance on balls or hang in the air.
function buildArena(shapes) {
  const place = toolsAt(shapes, "arena");
  const walls = [[0.15, 0.85], [1.35, 1.9], [2.35, 3.0], [3.5, 4.15], [4.6, 5.3]];
  walls.forEach(([from, to], index) => {
    const isLeft = index % 2 === 1;
    place.bent({
      x: 0, z: 0, inner: 10.8, outer: 14.2, from, to, tint: PALE, top: [0.2, 0.12, 0.07], steps: 18,

      // Whole on one side, and hollowed out towards the other.
      heightAt(share) {
        let along = share;
        if (isLeft) {
          along = 1 - share;
        }
        // A quarter of a round pipe: straight down first, then level.
        const left = 1 - Math.max(0, along - 0.3) / 0.7;
        return 1.4 + (1 - Math.sqrt(Math.max(0, 1 - left * left))) * 4.9;
      },
    });
  });
  const bowls = [[-7.4, 5, 1.9], [6.6, 6.4, 2.4], [-2.4, -4.4, 1.4], [3.8, -4.2, 1.4], [0.8, 1.8, 1.5]];
  for (const [x, z, radius] of bowls) {
    place.lathe(x, 0, z, [[radius * 0.72, -0.3], [radius * 0.7, 0.3], [radius * 0.52, radius * 0.5], [radius * 0.28, radius * 0.66], [0.02, radius * 0.7]], { tint: OLD_COPPER, kind: BRONZE, segments: 22 });
    place.lathe(x, radius * 1.62, z, bowlOutline(radius), { tint: OLD_COPPER, kind: BRONZE, segments: 28 });
  }
  // Two of them hang over the walls.
  for (const [x, z, up, radius] of [[-8.4, 1.6, 6.9, 2], [7.6, -1.4, 6.5, 1.7], [0.6, -9.4, 6.2, 1.6]]) {
    place.lathe(x, up, z, bowlOutline(radius), { tint: OLD_COPPER, kind: BRONZE, segments: 28 });
  }
  // The ball in its dish.
  place.lathe(4.6, 0, 1.4, [[2, 0.05], [2.05, 0.2], [1.5, 0.3], [1.1, 0.2]], { tint: OLD_COPPER, kind: BRONZE, segments: 28 });
  place.lathe(4.6, 0.75, 1.4, [[0.02, -0.95], [0.67, -0.67], [0.95, 0], [0.67, 0.67], [0.02, 0.95]], { turns: [0, 0.4, 0.3], tint: OLD_COPPER, kind: BRONZE, segments: 20 });
  place.ring(10.5, 5, WHITE_LIGHT, 2.4);
  return [];
}

// Titan: slabs that slid into the sand, and a corner of a rig.
function buildTitan(shapes) {
  const place = toolsAt(shapes, "titan");
  place.trimmed(-13, 1.3, 7, [5.4, 17, 4.6], { turns: [1.35, 1.52, 0], share: 0.1, cap: RED });
  place.trimmed(-14, 4.4, 3.4, [4.4, 4.6, 3.6], { turns: [0.3, 0.08, -0.1], share: 0.2, cap: RED });
  place.block(-6, 1, 11, [1.3, 3.4, 1.2], { turns: [0.5, 0.5, 0.5], tint: PALE });
  place.block(3, -0.1, 14, [6.4, 1.5, 5], { turns: [0.6, 0.18, -0.24], tint: PALE, edge: 0.16 });
  place.block(3, 0.68, 14.1, [4.2, 0.16, 3], { turns: [0.6, 0.18, -0.24], tint: GREY, edge: 0.05 });
  place.trimmed(18, 5, -3, [4.6, 14, 4], { turns: [0.4, 0.12, -0.3], share: 0.1, cap: RED });
  place.block(16.3, 7.6, -1, [0.3, 3, 0.2], { turns: [0.4, 0.12, -0.3], tint: [2.6, 0.5, 0.25], kind: LIGHT });
  place.trimmed(16, 0.3, 9, [3.4, 7, 2.6], { turns: [-0.7, 1.3, 0], share: 0.14, cap: RED });
  // What is left of the rig: a deck with rails, crates and a cabin.
  place.lathe(0, 0, -7, [[5.4, -0.3], [5.4, 0.5], [4.9, 0.62], [0.02, 0.62]], { tint: GREY, kind: METAL, segments: 9 });
  place.block(-3.4, 2.1, -8, [2.2, 3, 2], { turns: [0.2, 0, 0], tint: [0.52, 0.46, 0.46], kind: METAL });
  place.block(3.6, 2, -9, [4.4, 2.8, 2.4], { turns: [-0.16, 0, 0], tint: [0.52, 0.46, 0.46], kind: METAL });
  place.block(3.4, 4, -9.2, [2.2, 1.2, 2.2], { turns: [-0.3, 0, 0], tint: GREY, kind: METAL });
  for (let rib = 0; rib < 8; rib += 1) {
    place.block(1.7 + rib * 0.52, 2, -7.66 + rib * 0.084, [0.12, 2.6, 0.14], { turns: [-0.16, 0, 0], tint: GREY, kind: METAL, edge: 0.02, ground: null });
  }
  for (let count = 0; count <= 9; count += 1) {
    const angle = 0.5 + count * 0.28;
    place.block(Math.cos(angle) * 5, 1.15, -7 + Math.sin(angle) * 5, [0.08, 1.1, 0.08], { tint: DARK, kind: METAL, edge: 0.01 });
  }
  for (const height of [1.15, 1.68]) {
    place.bent({ x: 0, z: -7, inner: 4.96, outer: 5.04, from: 0.5, to: 3.02, foot: height, heightAt() { return height + 0.07; }, tint: DARK, kind: METAL, steps: 9 });
  }
  place.block(-1, 1, -4.4, [1.2, 0.9, 1], { turns: [0.7, 0, 0], tint: [0.5, 0.2, 0.1], kind: METAL });
  place.block(0.8, 0.95, -5.6, [0.9, 0.8, 0.9], { turns: [0.2, 0, 0], tint: GREY, kind: METAL });
  place.ring(14, 7, RED_LIGHT, 1.7);
  return [
    { at: [-9, 1], half: [5, 3.5], turn: 0.2, colour: "pink", strength: 1 },
    { at: [15, 4], half: [7, 4], turn: -0.5, colour: "pink", strength: 1 },
    { at: [14, 13], half: [4, 3], turn: 0, colour: "violet", strength: 0.9 },
    { at: [-4, 16], half: [4, 3], turn: 0, colour: "violet", strength: 0.6 },
  ];
}

// Mercury again: a corner of the gate to the Infinite Forest in its hollow.
function buildGate(shapes) {
  const place = toolsAt(shapes, "gate");
  const stone = [0.36, 0.33, 0.42];
  // Two edges of a great triangle meet high over the hollow, and it leans back.
  const [baseX, baseY, baseZ] = place.spot(24, 0, 2);
  function gateSpot(along, up, deep) {
    const lean = up * 0.36 - deep;
    // It faces the middle of the place, which lies towards -x.
    return [baseX + lean * 0.93 + along * 0.37, baseY + up, baseZ - lean * 0.37 + along * 0.93];
  }
  function slab(corners, deep, thick, tint) {
    const front = corners.map(([along, up]) => { return gateSpot(along, up, deep); });
    const back = corners.map(([along, up]) => { return gateSpot(along, up, deep - thick); });
    // The front looks towards the lit place.
    shapes.face(front, tint, STONE);
    shapes.face(back.slice().reverse(), tint, STONE);
    for (let index = 0; index < corners.length; index += 1) {
      const next = (index + 1) % corners.length;
      shapes.face([front[index], back[index], back[next], front[next]], tint, STONE);
    }
    shapes.shadow([...front, ...back], baseY - 1);
  }
  slab([[-25, -7], [-3, 19], [0, 20], [6, 17], [38, -7]], 0, 7, stone);
  // Bands that follow both edges, one step out of the other.
  for (const [inset, deep, tint] of [[1.4, 0.5, [0.3, 0.27, 0.35]], [9.6, 0.35, [0.33, 0.3, 0.38]]]) {
    const wide = 3.4;
    const [high, low] = [18.6 - inset * 1.2, 18.6 - (inset + wide) * 1.2];
    slab([[-24 + inset * 1.05, -7], [-24 + (inset + wide) * 1.05, -7], [0, low], [0, high]], deep, 0.6, tint);
    slab([[0, high], [0, low], [36 - (inset + wide) * 1.75, -7], [36 - inset * 1.75, -7]], deep, 0.6, tint);
  }
  const random = seededRandom(91);
  // Rubble that broke off its right arm.
  for (let count = 0; count < 16; count += 1) {
    const share = random();
    const at = gateSpot(13 + share * 19, 11 - share * 14 + random() * 2, 1 + random() * 2.4);
    const wide = 1 + random() * 2.6;
    shapes.block({ at, size: [wide, wide * (0.5 + random() * 0.6), wide * 0.8], turns: [random() * 3, random() - 0.5, random() - 0.5], tint: stone, edge: 0.2, ground: baseY - 1 });
  }
  place.trimmed(-13, 3, -9, [5, 9, 4], { turns: [0.5, 0.14, 0.16], tint: GREY, share: 0.1, cap: RED });
  place.trimmed(-10.5, 1.6, -3.4, [4, 5.4, 3.6], { turns: [0.3, 0.05, -0.16], tint: GREY, share: 0.45, cap: RED });
  place.pole(-9, -9.4, 7);
  place.trimmed(4, 3.6, 15, [3.4, 8.6, 3], { turns: [-0.3, -0.05, 0.16], tint: GREY, share: 0.1, cap: [0.32, 0.22, 0.15] });
  place.trimmed(-8, 0.4, 13, [3, 6, 2.4], { turns: [1, 1.3, 0], tint: GREY });
  place.ring(17, 6.4, RED_LIGHT, 1.2);
  return [
    { at: [-4, -10], half: [10, 4], turn: 0.4, colour: "pink", strength: 1 },
    { at: [-3, 12], half: [9, 3.4], turn: -0.3, colour: "pink", strength: 0.9 },
    { at: [-12, 3], half: [4, 5], turn: 0, colour: "violet", strength: 0.6 },
  ];
}

// Blocks with copper ends all over the desert, and a row of leaning posts near its rim.
function strewBlocks(shapes) {
  const random = seededRandom(30761);
  let left = 34;
  for (let attempt = 0; attempt < 400 && left > 0; attempt += 1) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * (FIELD.radius - 34);
    const x = FIELD.at[0] + Math.cos(angle) * far;
    const z = FIELD.at[1] + Math.sin(angle) * far;
    const isTaken = LIT_PLACES.some(({ at, reach }) => { return Math.hypot(x - at[0], z - at[1]) < reach + 6; })
      || CUBES.some(({ at }) => { return Math.hypot(x - at[0], z - at[1]) < HALF_CUBE * 1.42 + ROAD.length; });
    if (!isTaken) {
      left -= 1;
      const wide = 1.5 + random() * 1.7;
      const long = wide * (1.1 + random() * 1.5);
      const ground = sandAt(x, z);
      const turns = [random() * 3.1, (random() - 0.5) * 0.7, (random() - 0.5) * 0.6];
      shapes.block({ at: [x, ground + long * 0.22, z], size: [wide, long, wide * 0.9], turns, tint: GREY, ground });
      const lift = long * 0.5 - 0.02;
      const way = [-Math.sin(turns[2]) * Math.cos(turns[0]) + Math.cos(turns[2]) * Math.sin(turns[1]) * Math.sin(turns[0]), Math.cos(turns[2]) * Math.cos(turns[1]), Math.cos(turns[2]) * Math.sin(turns[1]) * Math.cos(turns[0]) + Math.sin(turns[2]) * Math.sin(turns[0])];
      shapes.block({ at: [x + way[0] * lift, ground + long * 0.22 + way[1] * lift, z + way[2] * lift], size: [wide * 1.02, long * 0.2, wide * 0.92], turns, tint: COPPER, kind: BRONZE, ground });
    }
  }
  for (let count = 0; count < 22; count += 1) {
    const angle = 0.35 + (count / 22) * Math.PI * 2;
    const far = FIELD.radius - 22 + random() * 10;
    const x = FIELD.at[0] + Math.cos(angle) * far;
    const z = FIELD.at[1] + Math.sin(angle) * far;
    if (Math.hypot(x, z) > 60 && Math.hypot(x - CUBES[1].at[0], z - CUBES[1].at[1]) > 56) {
      const ground = sandAt(x, z);
      shapes.block({ at: [x, ground + 1.6, z], size: [1.1, 5, 0.9], turns: [random() * 3, 0.35 + random() * 0.3, 0.2], tint: DARK, kind: METAL, ground });
    }
  }
}

// Loose stones on the sand, thickest round the lit places.
function strewPebbles(shapes, count) {
  const random = seededRandom(5113);
  for (let index = 0; index < count; index += 1) {
    const { at, reach } = LIT_PLACES[index % LIT_PLACES.length];
    const angle = random() * Math.PI * 2;
    const far = reach * (0.12 + random() * 1.15);
    const x = at[0] + Math.cos(angle) * far;
    const z = at[1] + Math.sin(angle) * far;
    const wide = 0.12 + random() * random() * 0.6;
    const tone = 0.7 + random() * 0.5;
    shapes.block({ at: [x, sandAt(x, z) + wide * 0.12, z], size: [wide, wide * 0.5, wide * (0.6 + random() * 0.3)], turns: [random() * 3, random() * 0.5, random() * 0.5], tint: GREY.map((part) => { return part * tone; }), edge: wide * 0.13, taper: 0.7 });
  }
}

// Builds them all. Returns the coloured sand that is spilt round them.
export async function buildPlaces(shapes, pebbles, rest) {
  const spills = [];
  rings.length = 0;
  const builders = { clovis: buildClovis, lighthouse: buildLighthouse, bones: buildBones, arena: buildArena, titan: buildTitan, gate: buildGate };
  for (const [id, build] of Object.entries(builders)) {
    const [x, z] = PLACES[id].at;
    for (const spill of build(shapes)) {
      spills.push({ ...spill, at: [x + spill.at[0], z + spill.at[1]] });
    }
    await rest();
  }
  strewBlocks(shapes);
  strewPebbles(shapes, pebbles);
  return spills;
}
