// Explore: how the Vex blocks of the Well of Infinitude are put together (see
// well-of-infinitude-around.js): a dark core, and on each of its sides plates of all
// sizes that stand out by different amounts, with gaps between them. Everything goes
// through "works" (sunken-lair-around-shapes.js).

import { seededRandom } from "../../fishing/fish-models.js";
import { KIND, splitArea } from "./well-of-infinitude-around-look.js";
import { like } from "./sunken-lair-around-shapes.js";

// What the blocks are made of, near to far: `a` is how large their picture is.
export const PLATES = { kind: KIND.panel, a: 0.12, b: 0, c: 0, tint: [1, 1, 1], ao: 1 };

// A place on a face: `along` metres across, `up` metres up it and `out` before it.
function spotOn(face, along, up, out) {
  return [0, 1, 2].map((axis) => {
    return face.at[axis] + face.right[axis] * along + face.up[axis] * up + face.out[axis] * out;
  });
}

// One plate on a face, with slanting edges. `corners` are [along, up] four times,
// against the clock; `rise` is how far it stands out.
export function plateOn(works, face, corners, rise, look, slant = 0.35) {
  const middle = [0, 1].map((axis) => {
    return (corners[0][axis] + corners[1][axis] + corners[2][axis] + corners[3][axis]) / 4;
  });
  const top = corners.map(([along, up]) => {
    const long = Math.max(0.01, Math.hypot(along - middle[0], up - middle[1]));
    const cut = Math.min(long * 0.3, rise * slant + 0.02);
    return [along + ((middle[0] - along) / long) * cut, up + ((middle[1] - up) / long) * cut];
  });
  const spots = (list) => {
    return list.map(([along, up]) => {
      return [along + face.shift, up];
    });
  };
  works.face(top.map(([along, up]) => {
    return spotOn(face, along, up, rise);
  }), look, spots(top));
  // Its edges are worn bright, the lower one lies in shade.
  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4;
    let worn = 1.1;
    if (side === 0) {
      worn = 0.7;
    }
    const edge = like(look, { c: 0, tint: look.tint.map((part) => {
      return Math.min(1.5, part * worn);
    }) });
    works.face([spotOn(face, corners[side][0], corners[side][1], -0.02), spotOn(face, corners[next][0], corners[next][1], -0.02), spotOn(face, top[next][0], top[next][1], rise), spotOn(face, top[side][0], top[side][1], rise)], edge, spots([corners[side], corners[next], top[next], top[side]]));
  }
}

// A brown of its own for one piece.
export function shadeOf(random, tint, spread = 0.3) {
  const bright = 1 - spread * 0.55 + spread * random();
  return [tint[0] * bright * (0.98 + 0.05 * random()), tint[1] * bright * (0.97 + 0.05 * random()), tint[2] * bright * (0.92 + 0.14 * random())];
}

// Covers a face of `wide` by `high` metres with plates no smaller than `smallest`.
// `deepest` is how far they stand out at most, `bare` the share of them that is
// missing, `spread` how much their browns differ, `dressing` the share of them with
// smaller plates on it, `lookFor(along, up)` may change a plate's look.
export function clad(works, face, wide, high, random, look, { smallest = 1, deepest = 0.3, bare = 0.12, spread = 0.3, dressing = 0, lookFor = null } = {}) {
  const step = smallest / 4;
  const across = Math.max(smallest, Math.floor(wide / step) * step);
  const tall = Math.max(smallest, Math.floor(high / step) * step);
  splitArea(random, 0, 0, across, tall, smallest, step, (left, low, width, height) => {
    const pick = random();
    const rise = deepest * (0.12 + 0.88 * random() * random());
    const shade = shadeOf(random, look.tint, spread);
    if (pick < bare) {
      return;
    }
    const gap = Math.min(0.06, smallest * 0.03);
    const stretchX = wide / across;
    const stretchY = high / tall;
    const [from, to] = [left * stretchX + gap, (left + width) * stretchX - gap];
    const [foot, head] = [low * stretchY + gap, (low + height) * stretchY - gap];
    let own = like(look, { tint: shade });
    if (lookFor !== null) {
      own = Object.assign(own, lookFor((from + to) / 2, (foot + head) / 2, shade));
    }
    plateOn(works, face, [[from, foot], [to, foot], [to, head], [from, head]], rise, own);
    // Large ones carry smaller plates, but not where only little is shown.
    if (dressing > 0 && works.detail > 0 && random() < dressing) {
      dress(works, face, [from, foot, to, head], rise, random, own, works.detail);
    }
  });
}

// Plates that lie on a large one, from [left, foot] to [right, head]: steps with a
// corner cut out of them, and thin strips. `rise` is how far the large one stands
// out, `placeAt(along, up)` may bend them onto a face that narrows.
export function dress(works, face, [left, foot, right, head], rise, random, look, most, deepest = 0.3, placeAt = null) {
  const [wide, high] = [right - left, head - foot];
  const raised = Object.assign({}, face, { at: face.at.map((value, axis) => {
    return value + face.out[axis] * rise * 0.97;
  }) });
  const put = (x0, y0, x1, y1, out, own) => {
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
      if (placeAt !== null) {
        return placeAt(x, y);
      }
      return [x, y];
    });
    plateOn(works, raised, corners, out, own, 0.2);
  };
  for (let index = 0; index < most; index += 1) {
    const own = like(look, { tint: shadeOf(random, look.tint, 0.1) });
    const out = deepest * (0.25 + 0.75 * random() * random());
    const x = left + wide * (0.04 + 0.5 * random());
    const y = foot + high * (0.04 + 0.62 * random());
    const pick = random();
    if (pick < 0.62) {
      // A step: a broad plate and a narrower one that goes on from it.
      const [plateWide, plateHigh] = [wide * (0.14 + 0.32 * random()), high * (0.1 + 0.26 * random())];
      put(x, y, Math.min(right - 0.08, x + plateWide), Math.min(head - 0.2, y + plateHigh), out, own);
      const share = 0.25 + 0.4 * random();
      let from = x;
      if (random() < 0.5) {
        from = x + plateWide * (1 - share);
      }
      put(from, Math.min(head - 0.2, y + plateHigh), Math.min(right - 0.08, from + plateWide * share), Math.min(head - 0.1, y + plateHigh * (1.5 + 0.8 * random())), out, own);
    } else if (pick < 0.82) {
      put(x, y, x + 0.14 + 0.022 * wide, Math.min(head - 0.1, y + high * (0.3 + 0.24 * random())), out * 0.7, own);
    } else {
      put(x, y, Math.min(right - 0.1, x + wide * (0.3 + 0.24 * random())), y + 0.14 + 0.022 * high, out * 0.7, own);
    }
  }
}

// The faces of a block whose foot's middle is at `at`: front (+z), back, right, left
// and top.
function facesOf(size) {
  const [x, y, z] = [size[0] / 2, size[1], size[2] / 2];
  return {
    front: { at: [-x, 0, z], right: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1], shift: 0, wide: size[0], high: y },
    back: { at: [x, 0, -z], right: [-1, 0, 0], up: [0, 1, 0], out: [0, 0, -1], shift: 5.3, wide: size[0], high: y },
    right: { at: [x, 0, z], right: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0], shift: 11.1, wide: size[2], high: y },
    left: { at: [-x, 0, -z], right: [0, 0, 1], up: [0, 1, 0], out: [-1, 0, 0], shift: 17.9, wide: size[2], high: y },
    top: { at: [-x, y, z], right: [1, 0, 0], up: [0, 0, -1], out: [0, 1, 0], shift: 23.7, wide: size[0], high: size[2] },
    under: { at: [-x, 0, -z], right: [1, 0, 0], up: [0, 0, 1], out: [0, -1, 0], shift: 29.3, wide: size[0], high: size[2] },
  };
}

// A Vex block: `size` is [wide, high, deep], its foot's middle at the frame's middle.
// `sides` says which faces get plates; the others stay plain.
export function vexBlock(works, size, seed, look, { sides = ["front", "back", "right", "left", "top"], smallest = 1, deepest = 0.3, bare = 0.12, spread = 0.3, dressing = 0, lookFor = null } = {}) {
  const random = seededRandom(Math.floor(seed * 977) + 13);
  const faces = facesOf(size);
  const core = like(look, { tint: look.tint.map((part) => {
    return part * 0.62;
  }), c: 0 });
  for (const [name, face] of Object.entries(faces)) {
    const own = like(core, { tint: shadeOf(random, core.tint, 0.2) });
    works.face([spotOn(face, 0, 0, 0), spotOn(face, face.wide, 0, 0), spotOn(face, face.wide, face.high, 0), spotOn(face, 0, face.high, 0)], own, [[face.shift, 0], [face.shift + face.wide, 0], [face.shift + face.wide, face.high], [face.shift, face.high]]);
    if (sides.includes(name)) {
      clad(works, face, face.wide, face.high, random, look, { smallest, deepest, bare, spread, dressing, lookFor });
    }
  }
}

// How small a plate may be at this detail: `near` metres where all is shown.
export function finest(works, near) {
  return near * [2.1, 1.12, 0.94][works.detail];
}

// A heap of blocks with a ragged top, as they stand on the curved bases: a grid of
// `columns` by `rows` over [wide, deep], from `least` to `most` metres high.
export function battlement(works, wide, deep, least, most, seed, look, { columns = 4, rows = 2, smallest = 0.8, sides = undefined } = {}) {
  const random = seededRandom(Math.floor(seed * 613) + 5);
  const [cellX, cellZ] = [wide / columns, deep / rows];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (random() < 0.09) {
        continue;
      }
      // Higher in the middle of the heap.
      const inner = 1 - Math.abs((column + 0.5) / columns - 0.5) * 1.1;
      const high = least + (most - least) * inner * (0.25 + 0.75 * random());
      const size = [cellX * (0.86 + 0.2 * random()), high, cellZ * (0.86 + 0.2 * random())];
      const place = [(column + 0.5) * cellX - wide / 2 + (random() - 0.5) * 0.3, 0, (row + 0.5) * cellZ - deep / 2 + (random() - 0.5) * 0.3];
      const own = like(look, { tint: shadeOf(random, look.tint, 0.34) });
      const all = [];
      for (const name of ["front", "back", "right", "left", "top"]) {
        if (sides === undefined || sides.includes(name)) {
          all.push(name);
        }
      }
      const itsSeed = random() * 90 + 1;
      works.at(place, 0, () => {
        vexBlock(works, size, itsSeed, own, { sides: all, smallest: finest(works, smallest), deepest: 0.2 });
      });
      // A post or a smaller block on some of them.
      const pick = random();
      if (pick < 0.4) {
        const post = [0.35 + random() * 0.7, 0.4 + random() * 1.1, 0.35 + random() * 0.7];
        works.at([place[0] + (random() - 0.5) * size[0] * 0.6, high, place[2] + (random() - 0.5) * size[2] * 0.6], 0, () => {
          works.block(post, own, { bevel: 0.03 });
        });
      }
    }
  }
}

