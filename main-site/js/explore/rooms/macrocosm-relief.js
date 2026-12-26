// Explore: the relief on Macrocosm's walls. Everything the Witness built is covered
// in shallow steps: upright strips, wide slabs and small sunk windows, no two alike.

// Each kind of piece: up to which share it is picked, and how wide and tall it is.
const KINDS = [
  { until: 0.42, wide: [0.25, 0.6], tall: [3, 11] },
  { until: 0.72, wide: [1.4, 4.2], tall: [0.35, 0.9] },
  { until: 0.9, wide: [1, 2.6], tall: [1.6, 4] },
  { until: 1, wide: [0.4, 0.8], tall: [0.4, 0.8] },
];
const DEEPEST = 0.55;

// A random number between two others.
function between(random, [least, most]) {
  return least + random() * (most - least);
}

// Covers a piece of wall. `from` is its lower corner, `across` the way along its foot
// (its length is how wide it is), `up` how tall it is, `out` the way it looks,
// `count` how many pieces at full detail, `colours` what they are picked from.
export function addRelief(kit, random, { surface, colours, from, across, up, out, count, isFree = null }) {
  const wide = Math.hypot(...across);
  const level = across.map((value) => { return value / wide; });
  for (let piece = 0; piece < kit.steps(count, 4); piece += 1) {
    const pick = random();
    const kind = KINDS.find(({ until }) => { return pick <= until; });
    const [half, tall, deep] = [between(random, kind.wide) / 2, between(random, kind.tall), 0.14 + random() * DEEPEST];
    const along = half + random() * Math.max(0, wide - half * 2);
    const y = from[1] + random() * Math.max(0, up - tall);
    const colour = colours[Math.floor(random() * colours.length)];
    if (isFree !== null && !isFree(along, y)) {
      continue;
    }
    // It reaches a little into the wall, so that no gap shows behind it.
    const spans = [0, 2].map((axis) => {
      const foot = from[axis] + level[axis] * along;
      const first = foot - level[axis] * half - out[axis] * 0.1;
      const last = foot + level[axis] * half + out[axis] * deep;
      return [Math.min(first, last), Math.max(first, last)];
    });
    kit.block(surface, spans[0], [y, y + tall], spans[1], colour, 4);
  }
}
