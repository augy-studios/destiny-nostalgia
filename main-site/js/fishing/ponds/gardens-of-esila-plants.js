// Fishing: the trees, leaves and hanging vines painted for the Gardens of Esila (see
// ponds/gardens-of-esila.js): flat, layered trees on pale, ropy limbs.
//
// Everything is in the places of the drawing described in gardens-of-esila-sky.js.

import { blend, inkOf } from "../scene-cave.js";
import { drawLine } from "../scene-paintings.js";
import { curveThrough } from "../scene-rock-paint.js";

// How many shades of its colour a leaf may have.
const SHADES = 14;

// Leaves in the shade and in the light: olive to gold, and rust.
export const GOLD_LEAVES = { shade: [46, 30, 22], light: [204, 152, 80] };
export const OLIVE_LEAVES = { shade: [36, 28, 28], light: [160, 126, 74] };
export const RUST_LEAVES = { shade: [48, 27, 24], light: [164, 98, 56] };
export const DARK_LEAVES = { shade: [28, 20, 34], light: [104, 78, 66] };

// The bark of the trees and roots.
const BARK = { shade: [34, 18, 22], light: [132, 92, 78] };

// The shades from one colour to another, ready for the pen.
export function shadesOf(shade, light, cover) {
  const inks = [];
  for (let index = 0; index < SHADES; index += 1) {
    inks.push(inkOf(blend(shade, light, index / (SHADES - 1)), cover));
  }
  return inks;
}

// The shade of `inks` that is `lit` (0 to 1).
export function shadeAt(inks, lit) {
  return inks[Math.min(SHADES - 1, Math.max(0, Math.round(lit * (SHADES - 1))))];
}

// One small leaf with three points, `size` long.
export function addLeaf(pen, random, across, down, size, ink) {
  const turn = random() * Math.PI * 2;
  const alongX = Math.cos(turn) * size;
  const alongY = Math.sin(turn) * size;
  pen.fillStyle = ink;
  pen.beginPath();
  pen.moveTo(across - alongX * 0.5, down - alongY * 0.5);
  pen.lineTo(across - alongY * 0.75 + alongX * 0.2, down + alongX * 0.75 + alongY * 0.2);
  pen.lineTo(across - alongY * 0.2, down + alongX * 0.2);
  pen.lineTo(across + alongX, down + alongY);
  pen.lineTo(across + alongY * 0.2, down - alongX * 0.2);
  pen.lineTo(across + alongY * 0.75 + alongX * 0.2, down - alongX * 0.75 + alongY * 0.2);
  pen.closePath();
  pen.fill();
}

// The middle of the ring's light: the edges of leaves that face it are lit.
const LIGHT_FROM = [1192, 282];

// One pad of a tree's leaves: `across` and `down` its middle, `half` how far it reaches to
// each side and `tall` how high it is. It is a ragged mass of uneven clumps, some of another
// colour, with holes between them: dark in its body, and gold only along the edges that face
// the ring. `look` holds `colours`, how large its leaves are (`size`) and how many there are
// (`count`, 1 as usual).
export function addPad(pen, random, pad, look) {
  const { across, down, half, tall } = pad;
  const { size, count } = look;
  const own = shadesOf(look.colours.shade, look.colours.light, 1);
  const others = [GOLD_LEAVES, OLIVE_LEAVES, OLIVE_LEAVES, RUST_LEAVES].map((colours) => {
    return shadesOf(colours.shade, colours.light, 1);
  });
  const far = Math.max(1, Math.hypot(LIGHT_FROM[0] - across, LIGHT_FROM[1] - down));
  // Toward the ring, though never from below.
  const way = [(LIGHT_FROM[0] - across) / far, Math.min(-0.45, (LIGHT_FROM[1] - down) / far)];
  const sprays = [];
  const clumps = 4 + Math.floor(random() * 3.9);
  for (let index = 0; index < clumps; index += 1) {
    // A few large clumps, and small ones that break up the outline.
    const reach = 0.2 + random() * random() * 0.5;
    const middle = [(random() * 2 - 1) * (1.08 - reach * 0.7), (random() * 2 - 1.1) * (1.05 - reach)];
    const spikes = 3 + Math.floor(random() * 4);
    const start = random() * 6;
    let inks = own;
    if (random() < 0.34) {
      inks = others[Math.floor(random() * others.length)];
    }
    const wide = reach * half * 1.12;
    const high = reach * Math.max(tall * 1.5, half * 0.3);
    const many = Math.max(3, Math.round((wide * high * 2.9) / (size * size)));
    for (let spray = 0; spray < many; spray += 1) {
      const turn = random() * Math.PI * 2;
      const share = Math.sqrt(random());
      // Points of the outline jut out between its hollows.
      const jut = 0.74 + 0.42 * Math.abs(Math.sin(turn * spikes * 0.5 + start)) + 0.24 * random();
      const aside = Math.cos(turn) * share * jut;
      let up = Math.sin(turn) * share * jut;
      if (up > 0) {
        up *= 0.62;
      }
      // Holes, where the sky and the twigs show.
      if (Math.sin(aside * 5.3 + start * 3) * Math.sin(up * 6.1 + start * 5) > 0.62) {
        continue;
      }
      sprays.push([across + middle[0] * half + aside * wide, down + middle[1] * tall + up * high, 0.6 + random() * 0.6, aside * way[0] + up * way[1], inks]);
    }
  }
  sprays.sort((first, second) => {
    return second[1] - first[1];
  });
  for (const spray of sprays) {
    const wide = size * 2.3 * spray[2];
    const height = size * 1.2 * spray[2];
    const body = 0.05 + random() * 0.24;
    const edge = Math.max(0, spray[3] - 0.5) * 1.5;
    const leaves = 17 * spray[2] * count;
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const aside = random() * 2 - 1;
      const under = random() * 2 - 1;
      const lit = body - under * 0.09 + (random() - 0.4) * 0.26 + edge * (0.35 + random() * 0.65);
      addLeaf(pen, random, spray[0] + aside * wide, spray[1] + under * height, size * (0.5 + random() * 0.7), shadeAt(spray[4], lit));
    }
  }
}

// One ropy limb along `path` ([across, down, thickness] each): a dark body with strands
// that twist round it, lit on the side toward `sunSide` (1 for the right, -1 for the left).
export function addLimb(pen, random, path, sunSide, bark = BARK) {
  const points = curveThrough(path, 9);
  pen.lineJoin = "round";
  pen.lineCap = "round";
  for (let index = 0; index + 1 < points.length; index += 1) {
    drawLine(pen, [points[index], points[index + 1]], Math.max(0.5, points[index][2] * (0.9 + random() * 0.24)), inkOf(bark.shade, 1));
  }
  const thick = path[0][2];
  let strands = 3;
  if (thick > 6) {
    strands = Math.min(11, Math.round(thick * 0.75));
  }
  for (let strand = 0; strand < strands; strand += 1) {
    const start = random() * Math.PI * 2;
    const twist = 0.05 + random() * 0.09;
    const tone = 0.62 + random() * 0.5;
    for (let index = 0; index + 1 < points.length; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      const long = Math.max(0.01, Math.hypot(to[0] - from[0], to[1] - from[1]));
      const way = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
      const turn = start + index * twist;
      if (Math.cos(turn) < -0.25) {
        continue;
      }
      const offset = Math.sin(turn) * 0.42;
      const next = Math.sin(turn + twist) * 0.42;
      const facing = way[0] * offset * sunSide * 1.6 - way[1] * offset * 0.9;
      const lit = Math.min(1, Math.max(0, (0.42 + facing) * tone + (random() - 0.5) * 0.34));
      drawLine(pen, [[from[0] + way[0] * offset * from[2], from[1] + way[1] * offset * from[2]], [to[0] + way[0] * next * to[2], to[1] + way[1] * next * to[2]]], Math.max(0.45, from[2] * (0.1 + random() * 0.12)), inkOf(blend(bark.shade, bark.light, lit), 0.92));
    }
  }
  if (thick < 6) {
    return;
  }
  // A thin, broken edge of gold on the side that faces the ring.
  let isLit = true;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const long = Math.max(0.01, Math.hypot(to[0] - from[0], to[1] - from[1]));
    let way = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
    if (way[0] * sunSide - way[1] * 0.7 < 0) {
      way = [-way[0], -way[1]];
    }
    // It stays for a stretch and then goes for a while.
    if (random() < 0.13) {
      isLit = !isLit;
    }
    if (isLit) {
      drawLine(pen, [[from[0] + way[0] * from[2] * 0.46, from[1] + way[1] * from[2] * 0.46], [to[0] + way[0] * to[2] * 0.46, to[1] + way[1] * to[2] * 0.46]], Math.min(2.2, 0.7 + from[2] * 0.08), inkOf([240, 200, 144], 0.35 + random() * 0.5));
    }
  }
}

// Fine twigs that spread from a limb's end into a pad of leaves.
function addTwigs(pen, random, from, pad, count) {
  for (let twig = 0; twig < count; twig += 1) {
    const end = [pad.across + (random() * 2 - 1) * pad.half * 0.86, pad.down + (random() - 0.35) * pad.tall * 0.7];
    const bend = [from[0] + (end[0] - from[0]) * 0.5 + (random() - 0.5) * 9, from[1] + (end[1] - from[1]) * (0.3 + random() * 0.3) + (random() - 0.4) * 8];
    addLimb(pen, random, [[from[0], from[1], 1.7], [bend[0], bend[1], 1.2], [end[0], end[1], 0.6]], 1);
  }
}

// Short crooked twigs, some bare, that grow out all along a limb.
function addSprigs(pen, random, limb, sunSide) {
  for (let index = 1; index < limb.length; index += 1) {
    const from = limb[index - 1];
    const to = limb[index];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    for (let sprig = 0; sprig < long / 13; sprig += 1) {
      const share = random();
      const wide = from[2] + (to[2] - from[2]) * share;
      if (wide > 14) {
        continue;
      }
      const start = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      // Outward along the limb, and mostly up.
      const turn = Math.atan2(to[1] - from[1], to[0] - from[0]) + (random() - 0.5) * 2.2;
      const reach = 9 + random() * (12 + wide * 2.4);
      const thick = Math.min(2.6, 0.7 + wide * 0.22);
      const elbow = [start[0] + Math.cos(turn) * reach * 0.5, start[1] + Math.sin(turn) * reach * 0.5 - 2];
      const next = turn + (random() - 0.5) * 1.2;
      const end = [elbow[0] + Math.cos(next) * reach * 0.6, elbow[1] + Math.sin(next) * reach * 0.6 - random() * 6];
      addLimb(pen, random, [[start[0], start[1], thick], [elbow[0], elbow[1], thick * 0.75], [end[0], end[1], 0.5]], sunSide);
    }
  }
}

// A whole tree: `limbs` (paths for addLimb()) and `pads` ({ across, down, half, tall,
// colours, isBehind }). Each pad gets twigs from the limbs nearest to it. `look` holds the
// leaves' `size` and `count`.
export function addTree(pen, random, tree, look) {
  const ends = [];
  for (const limb of tree.limbs) {
    for (let index = Math.floor(limb.length / 2); index < limb.length; index += 1) {
      ends.push(limb[index]);
    }
  }
  // Leaves behind the limbs, then the limbs and twigs, then the leaves before them.
  for (const pad of tree.pads) {
    if (pad.isBehind === true) {
      addPad(pen, random, pad, { colours: pad.colours, size: look.size, count: look.count * 0.8 });
    }
  }
  for (const pad of tree.pads) {
    const near = ends.slice().sort((first, second) => {
      return Math.hypot(first[0] - pad.across, (first[1] - pad.down) * 1.4) - Math.hypot(second[0] - pad.across, (second[1] - pad.down) * 1.4);
    });
    if (Math.hypot(near[0][0] - pad.across, near[0][1] - pad.down) > pad.half * 2) {
      // It belongs to a tree further back.
      continue;
    }
    // A few from each of the two nearest places, so that they don't all fan out from one.
    addTwigs(pen, random, near[0], pad, Math.round(2 + pad.half * 0.05));
    if (near.length > 1 && Math.hypot(near[1][0] - pad.across, near[1][1] - pad.down) < pad.half * 1.7) {
      addTwigs(pen, random, near[1], pad, 2);
    }
  }
  for (const limb of tree.limbs) {
    addSprigs(pen, random, limb, tree.sunSide);
    addLimb(pen, random, limb, tree.sunSide);
  }
  for (const pad of tree.pads) {
    if (pad.isBehind !== true) {
      addPad(pen, random, pad, { colours: pad.colours, size: look.size, count: look.count });
    }
  }
}

// Grows a flat-topped tree of the garden's kind: a leaning trunk from its foot, limbs that
// run out nearly level, and a flat pad of leaves on each. `size` is about how tall it is, and
// `lean` how far its top stands to the side, as a share of that.
export function growTree(random, across, foot, size, lean, palette, sunSide) {
  const limbs = [];
  const pads = [];
  const top = [across + lean * size, foot - size * 0.72];
  const elbow = [across + lean * size * 0.2 + (random() - 0.5) * size * 0.16, foot - size * 0.34];
  limbs.push([[across, foot + 4, size * 0.085], [elbow[0], elbow[1], size * 0.06], [across + lean * size * 0.7, foot - size * 0.56, size * 0.042], [top[0], top[1], size * 0.022]]);
  const count = 4 + Math.floor(random() * 3);
  for (let branch = 0; branch < count; branch += 1) {
    const share = 0.3 + (branch / count) * 0.7;
    let side = 1;
    if (branch % 2 === 0) {
      side = -1;
    }
    const start = [across + lean * size * share + (random() - 0.5) * 3, foot - size * (0.2 + 0.5 * share)];
    const reach = size * (0.62 - share * 0.26) * (0.7 + random() * 0.6);
    const end = [start[0] + side * reach, start[1] - size * (0.02 + random() * 0.18)];
    limbs.push([[start[0], start[1], size * 0.034], [start[0] + side * reach * 0.4, start[1] + size * (random() - 0.3) * 0.09, size * 0.024], [end[0], end[1], size * 0.012]]);
    // Some limbs are bare, and no two pads are alike.
    if (random() < 0.24) {
      continue;
    }
    const full = 0.45 + random() * random() * 1.3;
    pads.push({ across: end[0], down: end[1] - size * 0.03, half: size * (0.1 + 0.2 * full), tall: size * (0.025 + 0.055 * full), colours: palette[Math.floor(random() * palette.length)], isBehind: random() < 0.35 });
    if (random() < 0.6) {
      pads.push({ across: start[0] + side * reach * 0.5, down: end[1] - size * (0.04 + random() * 0.12), half: size * (0.1 + random() * 0.18), tall: size * (0.03 + random() * 0.06), colours: palette[Math.floor(random() * palette.length)], isBehind: random() < 0.5 });
    }
  }
  pads.push({ across: top[0], down: top[1] - size * 0.05, half: size * 0.34, tall: size * 0.1, colours: palette[0] });
  pads.push({ across: top[0] + size * 0.2, down: top[1] - size * 0.14, half: size * 0.22, tall: size * 0.07, colours: palette[0] });
  return { limbs, pads, sunSide };
}

// A strand of leaves that hangs down from a place, `long` points, thinner toward its end.
// shadeOf(share) gives which of `inks` (0 to 1) it has, `share` of the way down.
export function addStrand(pen, random, across, top, long, size, inks, shadeOf) {
  let place = across;
  for (let down = 0; down < long; down += size * 0.62) {
    const share = down / long;
    const spread = size * (1.5 - share);
    addLeaf(pen, random, place + (random() - 0.5) * spread * 2, top + down, size * (0.95 - share * 0.4) * (0.7 + random() * 0.5), shadeAt(inks, shadeOf(share) + (random() - 0.5) * 0.36));
    place += (random() - 0.5) * size * 0.5;
  }
}

// A row of leaves along a line of places, `thick` points deep, for vines that cover a rib.
// litAt(share) gives how light they are, `share` of the way along; `count` is how many there
// are to a point.
export function addVineRope(pen, random, points, thick, size, inks, litAt, count) {
  for (let index = 0; index + 1 < points.length; index += 1) {
    const from = points[index];
    const to = points[index + 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const share = index / points.length;
    const leaves = long * count * thick * 0.3;
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const along = random();
      const aside = (random() + random() - 1) * thick;
      const across = from[0] + (to[0] - from[0]) * along + aside;
      const down = from[1] + (to[1] - from[1]) * along + (random() + random() - 1) * thick * 0.7;
      addLeaf(pen, random, across, down, size * (0.6 + random() * 0.6), shadeAt(inks, litAt(share) - (aside / thick) * 0.12 + (random() - 0.5) * 0.4));
    }
  }
}

// A tuft of long, arching grass from a foot. `thick` makes its blades thicker or thinner.
export function addGrassTuft(pen, random, across, foot, tall, colours, blades, thick = 1) {
  const inks = shadesOf(colours.shade, colours.light, 1);
  pen.lineCap = "round";
  for (let blade = 0; blade < blades; blade += 1) {
    const start = across + (random() - 0.5) * tall * 0.7;
    const long = tall * (0.45 + random() * 0.65);
    const lean = (random() - 0.44) * long * 1.1;
    const lit = random();
    drawLine(pen, [[start, foot], [start + lean * 0.2, foot - long * 0.55]], Math.max(0.5, tall * 0.035 * thick), shadeAt(inks, lit * 0.5));
    drawLine(pen, [[start + lean * 0.2, foot - long * 0.55], [start + lean * 0.6, foot - long * 0.86], [start + lean, foot - long * (0.9 - random() * 0.12)]], Math.max(0.4, tall * 0.026 * thick), shadeAt(inks, 0.3 + lit * 0.7));
  }
}
