// Explore: the Keep of Voices, the pale tower at the head of the Dreaming City
// that the Hall of Two Souls lies in. Its front, its split tip with the round
// opening, the glass panel, the nose with the rose window, the gatehouse, the
// great fins and the bridge are measured from pictures of the real one, in
// metres, with the hall's floor at height 0. Nobody has a picture of its back:
// that is the front once more, without the nose, and is a guess.
import { createShaper, bend } from "../../play/the-vault-scene-shapes.js";
import { seededRandom } from "../../play/the-vault-scene-paint.js";
import { GROWTH_PATCHES, KEEP_SCALE, KINDS } from "./the-vault-look.js";

const SHELL = { colour: [0.70, 0.76, 0.735], kind: KINDS.shell };
const SHELL_INSIDE = { colour: [0.30, 0.36, 0.37], kind: KINDS.shell };
const CREAM = { colour: [1.30, 1.08, 0.80], kind: KINDS.shell };
const PALE_TRIM = { colour: [0.60, 0.68, 0.64], kind: KINDS.trim };
const DARK_TRIM = { colour: [0.045, 0.075, 0.085], kind: KINDS.trim };
const LINE = { colour: [0.42, 0.50, 0.47], kind: KINDS.trim };
const GLASS = { colour: [0.030, 0.075, 0.105], kind: KINDS.glass };
const DARK_GLASS = { colour: [0.012, 0.030, 0.040], kind: KINDS.glass };
const GROWTH = { colour: [0.016, 0.018, 0.020], kind: KINDS.growth };
const DECK = { colour: [0.42, 0.52, 0.53], kind: KINDS.deck };
const DECK_SIDE = { colour: [0.36, 0.45, 0.46], kind: KINDS.wall };

// The tower's foot is a little under the hall's floor.
const FOOT = -3;
const TALL = 220;
// [height, half width across, half depth] of the tower.
const OUTLINE = [
  [-3, 56, 49], [6, 51.5, 46], [15, 47.5, 43], [28, 44.2, 40], [45, 41, 36.5], [62, 38.4, 33.6], [84, 35.8, 30.6], [105, 33.8, 28.2],
  [130, 31, 25.4], [155, 28.2, 22.6], [170, 26.2, 20.8], [183, 24.2, 19], [195, 21.9, 16.8], [204, 19.3, 14.4], [211, 16, 11.4], [216, 12.4, 8.4], [220, 7.9, 5],
];
const SLOT = 7.2;
const RING = { height: 183, radius: 17.6 };
const PANEL_TOP = 156;
export const DECK_HEIGHT = -41;
export const DECK_HALF = 7;
export const DECK_ENDS = [74, 474];
const GATE = { foot: DECK_HEIGHT, half: 8.4, tall: 52, back: 69, deep: 15 };
const NOSE = { foot: -3, half: 16.4, tall: 73, back: 36, deep: 25 };

// The half width and half depth of the tower at a height.
function sizeAt(height) {
  let row = 1;
  while (row < OUTLINE.length - 1 && OUTLINE[row][0] < height) {
    row += 1;
  }
  const [low, lowWide, lowDeep] = OUTLINE[row - 1];
  const [high, highWide, highDeep] = OUTLINE[row];
  const share = Math.min(1, Math.max(0, (height - low) / (high - low)));
  return [lowWide + (highWide - lowWide) * share, lowDeep + (highDeep - lowDeep) * share];
}

// How far from the middle a half of the tower starts: the slot, and the round
// opening in it.
function slotAt(height) {
  const away = height - RING.height;
  let half = SLOT;
  if (Math.abs(away) < RING.radius) {
    half = Math.max(half, Math.sqrt(RING.radius ** 2 - away ** 2));
  }
  return Math.min(half, sizeAt(height)[0] * 0.92);
}

// A place on the tower's skin. `side` is -1 or 1, `share` runs from the front
// edge of that half (0) round to its back edge (1), `out` is metres off the skin.
function skin(side, share, height, out = 0) {
  const [wide, deep] = sizeAt(height);
  const slot = slotAt(height);
  const first = Math.asin(Math.min(1, (slot / wide) ** (1 / 0.86)));
  const angle = first + (Math.PI - first * 2) * share;
  const across = (Math.sin(angle) ** 0.86) * (wide + out);
  const along = Math.sign(Math.cos(angle)) * (Math.abs(Math.cos(angle)) ** 0.86) * (deep + out);
  return [side * across, height, along];
}

// The heights the skin is built in: close together round the opening.
function skinHeights(step) {
  const heights = [];
  let height = FOOT;
  while (height < TALL) {
    heights.push(height);
    if (height > RING.height - RING.radius - 3 && height < TALL) {
      height += step * 0.42;
    } else {
      height += step;
    }
  }
  heights.push(TALL);
  return heights;
}

// The tower's tall shell, inside and out.
function buildShell(shaper, quality) {
  const step = { high: 3.4, medium: 5, low: 8 }[quality];
  const columns = { high: 40, medium: 28, low: 18 }[quality];
  const heights = skinHeights(step);
  const shares = Array.from({ length: columns + 1 }, (unused, index) => { return index / columns; });
  for (const side of [-1, 1]) {
    const isTurned = side === -1;
    // The tips of the two halves aren't quite as high as each other.
    const lift = (height) => { return height - Number(side === -1) * Math.max(0, height - 205) * 0.2; };
    const place = (share, height, out) => {
      const [x, , z] = skin(side, share, height, out);
      return [x, lift(height), z];
    };
    shaper.grid(heights.map((height) => { return shares.map((share) => { return place(share, height, 0); }); }), SHELL, { isTurned: !isTurned });
    shaper.grid(heights.map((height) => { return shares.map((share) => { return place(share, height, -2.4); }); }), SHELL_INSIDE, { isTurned });
    for (const share of [0, 1]) {
      // The thickness of the shell along the slot, with a rounded rim on it.
      const edge = heights.map((height) => { return [place(share, height, 0), place(share, height, -2.4)]; });
      shaper.grid(edge, SHELL, { isTurned: (share === 1) === isTurned });
      const rim = heights.filter((height) => { return height > 60; }).map((height) => { return place(share, height, 0.1); });
      shaper.tube(rim, 0.42, PALE_TRIM, { sides: 5 });
    }
    // Long lines that fan out from under the opening, on the front and the back.
    for (const start of [0, 1]) {
      const turned = (share) => { return Math.abs(start - share); };
      for (const [from, to, foot] of [[0.035, 0.05, 34], [0.085, 0.125, 52], [0.14, 0.215, 44], [0.205, 0.31, 60]]) {
        const line = [];
        for (let height = foot; height <= 166; height += 8) {
          const share = to + (from - to) * ((height - foot) / (166 - foot));
          line.push(place(turned(share), height, 0.02));
        }
        shaper.tube(line, 0.2, DARK_TRIM, { sides: 4 });
      }
      buildSideWindow(shaper, (share, height, out) => { return place(turned(share), height, out); }, (start === 1) === isTurned);
    }
  }
}

// The tall dark window in the flared foot, beside the nose.
function buildSideWindow(shaper, place, isTurned) {
  const [foot, top] = [-1, 47];
  const middle = 0.225;
  // It leans in towards the middle of the tower as it goes up.
  const at = (across, share, out) => {
    const half = 0.074 * Math.max(0, 1 - share ** 2.2) ** 0.7;
    return place(middle - share * 0.085 + across * half, foot + (top - foot) * share, out);
  };
  const rows = Array.from({ length: 13 }, (unused, row) => {
    return Array.from({ length: 7 }, (nothing, column) => { return at(column / 3 - 1, 1 - (1 - row / 12) ** 1.6, 0.22); });
  });
  shaper.grid(rows, GLASS, { isTurned });
  for (const [scale, thick] of [[1, 0.55], [0.72, 0.18]]) {
    const outline = [];
    for (let row = 0; row <= 20; row += 1) {
      const share = 1 - (Math.abs(row - 10) / 10) ** 1.6;
      outline.push(at(Math.sign(row - 10.001) * scale, share, 0.3));
    }
    shaper.tube(outline, thick, PALE_TRIM, { sides: 5 });
  }
}

// The glass panel in the slot, with its long looping lines, and the pale round
// head over it. `way` is 1 for the front and -1 for the back.
function buildPanel(shaper, way) {
  const at = (across, height, out) => {
    const deep = sizeAt(height)[1];
    return [across, height, way * (deep * 0.945 - 2.2 + out)];
  };
  const rows = [];
  for (let height = FOOT; height <= 142; height += 7) {
    rows.push([-1, -0.5, 0, 0.5, 1].map((across) => { return at(across * (SLOT + 0.6), height, -0.5 * across * across); }));
  }
  shaper.grid(rows, GLASS, { isTurned: way === -1 });
  const head = Array.from({ length: 8 }, (unused, row) => {
    const angle = (row / 7) * Math.PI * 0.5;
    return Array.from({ length: 9 }, (nothing, column) => {
      const across = column / 4 - 1;
      const height = 140 + Math.sin(angle) * (PANEL_TOP - 140);
      return at(across * (SLOT + 0.6) * Math.cos(angle * 0.92), height, 1.2 * Math.cos(angle) * (1 - across * across) - Math.sin(angle) * 4);
    });
  });
  shaper.grid(head, SHELL, { isTurned: way === -1 });
  const loop = (half, low, high) => {
    const places = [];
    for (let step = 0; step <= 8; step += 1) {
      const angle = Math.PI + (step / 8) * Math.PI;
      places.push(at(Math.cos(angle) * half, low + Math.sin(angle) * half, 0.35));
    }
    for (let height = low + 8; height < high; height += 9) {
      places.push(at(half, height, 0.35));
    }
    for (let step = 0; step <= 8; step += 1) {
      const angle = (step / 8) * Math.PI;
      places.push(at(Math.cos(angle) * half, high + Math.sin(angle) * half, 0.35));
    }
    for (let height = high - 8; height > low; height -= 9) {
      places.push(at(-half, height, 0.35));
    }
    shaper.tube(places, 0.17, LINE, { sides: 4, isClosed: true });
  };
  loop(2.4, 86, 150);
  for (const side of [-1, 1]) {
    for (const across of [3.9, 5.6]) {
      const line = [];
      for (let height = 72; height <= 154; height += 8) {
        line.push(at(side * across, height, 0.3));
      }
      shaper.tube(line, 0.15, LINE, { sides: 4 });
    }
    for (const height of [90, 97, 141]) {
      shaper.tube([at(side * 2.4, height, 0.35), at(side * 6.6, height, 0.2)], 0.13, LINE, { sides: 4 });
    }
  }
}

// Thin hoops, bars and floors inside the split tip.
function buildCrown(shaper) {
  for (const way of [-1, 1]) {
    const deep = way * (sizeAt(RING.height)[1] * 0.78);
    shaper.hoop([0, RING.height, deep], [0, 0, 1], RING.radius - 1.2, 0.32, PALE_TRIM, { steps: 60, sides: 5 });
    for (const side of [-1, 1]) {
      const high = Math.sqrt((RING.radius - 1.2) ** 2 - 11.2 ** 2);
      shaper.tube([[side * 11.2, RING.height - high, deep], [side * 11.2, RING.height + high, deep]], 0.24, PALE_TRIM, { sides: 5 });
      shaper.tube([[side * 11.2, RING.height - 7, deep], [side * 14.6, RING.height - 5.6, deep]], 0.18, PALE_TRIM, { sides: 4 });
    }
  }
  for (const height of [-2.85, 21.5, 60, 118, 158]) {
    const [wide, deep] = sizeAt(height);
    // In the shape of the tower, a little smaller, so that no edge pokes out of it.
    shaper.grid([0.02, 0.5, 0.94].map((share) => {
      return Array.from({ length: 36 }, (unused, step) => {
        const angle = (step / 36) * Math.PI * 2;
        const round = (value) => { return Math.sign(value) * Math.abs(value) ** 0.86; };
        return [round(Math.sin(angle)) * wide * share, height, round(Math.cos(angle)) * deep * share];
      });
    }), SHELL_INSIDE, { isRound: true });
  }
}

// A pointed, rounded shell like the front of a bullet: the nose, the gatehouse.
function buildBullet(shaper, shape, look, steps) {
  const { foot, half, tall, back, deep } = shape;
  const rows = [];
  const count = steps;
  for (let row = 0; row <= count; row += 1) {
    const share = 1 - (1 - row / count) ** 1.35;
    const wide = half * Math.max(0, 1 - share ** 2.1) ** 0.62;
    const ahead = deep * Math.max(0, 1 - share ** 1.7) ** 0.72;
    const line = [];
    for (let column = 0; column <= 24; column += 1) {
      const angle = Math.PI * (column / 24);
      line.push([-Math.cos(angle) * wide, foot + tall * share, back + Math.sin(angle) ** 0.9 * ahead]);
    }
    line.unshift([-wide, foot + tall * share, back - 22]);
    line.push([wide, foot + tall * share, back - 22]);
    rows.push(line);
  }
  shaper.grid(rows, look);
  // The raised hem round its open edge.
  const hem = [];
  for (let row = 0; row <= 28; row += 1) {
    const side = Math.sign(row - 14.001);
    const share = 1 - Math.abs(row - 14) / 14;
    const wide = (half + 1.1) * Math.max(0, 1 - share ** 2.1) ** 0.62;
    hem.push([side * wide, foot + (tall + 2.4) * share, back + 1]);
  }
  // In two halves, so that neither leaves out the point at the top.
  for (const part of [hem.slice(0, 15), hem.slice(14)]) {
    shaper.tube(part, half * 0.085, PALE_TRIM, { sides: 6, flat: 0.8 });
  }
  shaper.ball(hem[14], half * 0.092, PALE_TRIM);
  // A hood over the door, a crease in the shell.
  const hood = [];
  for (let step = 0; step <= 16; step += 1) {
    const across = step / 8 - 1;
    const high = tall * (0.66 - 0.21 * across * across);
    const share = high / tall;
    const wide = half * Math.max(0, 1 - share ** 2.1) ** 0.62;
    const ahead = deep * Math.max(0, 1 - share ** 1.7) ** 0.72;
    const x = across * half * 0.55;
    hood.push([x, foot + high, back + ahead * Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) + 0.1]);
  }
  shaper.tube(hood, half * 0.03, look, { sides: 5 });
}

// The outline of a round-headed door: [across, height] from one foot to the other.
function archPlaces(half, high, steps = 14) {
  const places = [[-half, 0]];
  for (let step = 0; step <= steps; step += 1) {
    const angle = Math.PI - (step / steps) * Math.PI;
    places.push([Math.cos(angle) * half, high - half + Math.sin(angle) * half]);
  }
  places.push([half, 0]);
  return places;
}

// A porch with the rose window over a door. `front` is where its face stands.
function buildPorch(shaper, { foot, half, high, front, deep }, look) {
  const inner = archPlaces(half, high);
  const outer = archPlaces(half * 1.22, high + half * 0.24);
  const at = ([across, height], z) => { return [across, foot + height, z]; };
  shaper.grid([inner.map((spot) => { return at(spot, front); }), outer.map((spot) => { return at(spot, front); })], look, { isTurned: true });
  shaper.grid([inner.map((spot) => { return at(spot, front - 1.4); }), inner.map((spot) => { return at(spot, front); })], look, { isTurned: true });
  shaper.grid([outer.map((spot) => { return at(spot, front); }), outer.map((spot) => { return at(spot, front - deep); })], look, { isTurned: true });
  shaper.tube(inner.map((spot) => { return at(spot, front + 0.05); }), half * 0.045, PALE_TRIM, { sides: 5 });
  // The dark door behind it.
  const foots = inner.map(([across]) => { return [across, foot, front - 1.3]; });
  shaper.grid([foots, inner.map((spot) => { return at(spot, front - 1.3); })], DARK_GLASS);
  // The rose: hoops and spokes like the face of a clock.
  const middle = [0, foot + high - half * 1.02, front - 1.05];
  for (const [radius, thick] of [[0.82, 0.05], [0.66, 0.02], [0.36, 0.035], [0.16, 0.03]]) {
    shaper.hoop(middle, [0, 0, 1], half * radius, half * thick, LINE, { steps: 40, sides: 5 });
  }
  for (let spoke = 0; spoke < 16; spoke += 1) {
    const angle = (spoke / 16) * Math.PI * 2;
    const reach = (radius) => { return [Math.cos(angle) * half * radius, middle[1] + Math.sin(angle) * half * radius, middle[2]]; };
    shaper.tube([reach(0.37), reach(0.66)], half * 0.018, LINE, { sides: 4 });
  }
  // Under the rose: a pale slim door leaf and curled lines beside it.
  const tall = high - half * 2.1;
  if (tall > 1) {
    const leaf = archPlaces(half * 0.34, tall);
    shaper.grid([leaf.map(([across]) => { return [across, foot, front - 1.1]; }), leaf.map((spot) => { return at(spot, front - 1.1); })], look);
    for (const side of [-1, 1]) {
      shaper.tube(bend(shaper.THREE, [[side * half * 0.5, foot, front - 1.1], [side * half * 0.62, foot + tall * 0.5, front - 1.1], [side * half * 0.42, foot + tall * 0.9, front - 1.1], [side * half * 0.8, foot + tall * 1.1, front - 1.1]], 10), half * 0.02, LINE, { sides: 4 });
    }
  }
}

// One of the great curved fins. `degrees` is where it stands round the tower,
// counted from the front to the right.
function buildFin(shaper, degrees, size, reachScale) {
  const angle = (degrees * Math.PI) / 180;
  const [outX, outZ] = [Math.sin(angle), Math.cos(angle)];
  const foot = -5;
  const place = (reach, height, beside) => {
    const out = (reach - 92) * size + 92 * reachScale;
    return [outX * out + outZ * beside, foot + height * size, outZ * out - outX * beside];
  };
  const steps = 16;
  const curve = Array.from({ length: steps + 1 }, (unused, step) => {
    const turn = (step / steps) * 1.2;
    return { reach: 40 + 52 * Math.cos(turn), height: 76 * Math.sin(turn), outward: [Math.cos(turn), Math.sin(turn)] };
  });
  // The broad outer band, hollow on its back like a gutter.
  const section = [[-3.8, 0], [3.8, 0], [3.8, -4.4], [1.5, -5.4], [-1.5, -5.4], [-3.8, -4.4], [-3.8, 0]];
  const band = curve.map(({ reach, height, outward }) => {
    return section.map(([beside, deep]) => { return place(reach + outward[0] * deep, height + outward[1] * deep, beside * size); });
  });
  for (let edge = 0; edge < section.length - 1; edge += 1) {
    shaper.grid(band.map((row) => { return [row[edge], row[edge + 1]]; }), SHELL, { isTurned: true });
  }
  // The flat, round-cornered end that looks at the tower.
  const last = curve[steps];
  const cap = Array.from({ length: 12 }, (unused, step) => {
    const turn = (step / 12) * Math.PI * 2;
    const beside = Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** 0.6 * 4.3;
    const deep = -2.7 + Math.sign(Math.sin(turn)) * Math.abs(Math.sin(turn)) ** 0.6 * 3.3;
    return place(last.reach + last.outward[0] * deep, last.height + last.outward[1] * deep, beside * size);
  });
  const middle = place(last.reach - last.outward[0] * 2.7 - 0.6, last.height - last.outward[1] * 2.7 + 0.3, 0);
  shaper.grid([cap, cap.map(() => { return middle; })], SHELL, { isRound: true });
  // The web under the band, cut out in the shape of a lens beside two slim columns.
  for (const beside of [-1.2, 1.2]) {
    const web = curve.slice(0, 13).map(({ reach, height, outward }) => {
      const inner = 71 + 8.5 * Math.sin(Math.min(1, height / 62) * Math.PI) ** 0.8;
      return [place(Math.min(inner, reach - 1), height * 0.985, beside * size), place(reach - outward[0] * 4, height - outward[1] * 4, beside * size)];
    });
    shaper.grid(web, SHELL, { isTurned: beside < 0 });
  }
  for (const reach of [66.4, 69.4]) {
    const top = 76 * Math.sin(Math.acos((reach - 40) / 52)) - 4;
    shaper.tube([place(reach, 0, 0), place(reach, top, 0)], 0.85 * size, PALE_TRIM, { sides: 7 });
    shaper.tube([place(reach, top * 0.72, 0), place(reach, top * 0.76, 0), place(reach, top * 0.86, 0), place(reach, top, 0)], (share) => { return (1.1 + share * 0.9) * size; }, SHELL, { sides: 7 });
  }
}

// The dark balls and thin black hoops that hang about the tower, and the leaves
// of the black growth along the edges of its patches (the shader paints the rest).
function buildGrowth(shaper, quality) {
  for (const [x, height, z, radius] of [[-46, 62, 8, 10.5], [33.5, 103, 8, 5], [43, 36, 12, 5.4], [5, 166, 13, 9.5]]) {
    shaper.ball([x, height, z], radius, GROWTH, 3);
  }
  for (const [x, height, z, radius] of [[31, 113, 2, 13.5], [45, 53, 4, 12]]) {
    shaper.hoop([x, height, z], [0.1, 0, 1], radius, 0.2, DARK_TRIM, { steps: 44, sides: 4 });
  }
  const random = seededRandom(515);
  const leaves = [];
  const count = { high: 1500, medium: 900, low: 380 }[quality];
  for (let index = 0; index < count; index += 1) {
    const [middleX, middleY, wide, tall] = GROWTH_PATCHES[index % GROWTH_PATCHES.length];
    const turn = random() * Math.PI * 2;
    const reach = 0.5 + random() * 0.42;
    const x = middleX + Math.cos(turn) * wide * reach;
    const height = Math.max(1, middleY + Math.sin(turn) * tall * reach);
    const [half, deep] = sizeAt(height);
    if (Math.abs(x) < half * 1.04 && Math.abs(x) > slotAt(height)) {
      const along = Math.max(0, 1 - (Math.abs(x) / half) ** (2 / 0.86)) ** 0.43 * deep;
      leaves.push({
        at: [x * KEEP_SCALE, (height + 3) * KEEP_SCALE - 3, (along + 0.4 + random() * 1.2) * KEEP_SCALE], size: 1.0 + random() * 1.3,
        turn: [(random() - 0.5) * 0.9, Math.atan2(x / half, along / deep) + (random() - 0.5) * 0.9, random() * 6.3], colour: [0.020, 0.024, 0.026],
      });
    }
  }
  return leaves;
}

// The bridge: a level deck with a low kerb, and what carries it, which no
// picture shows.
function buildBridge(shaper) {
  const [near, far] = DECK_ENDS;
  const top = DECK_HEIGHT;
  const rows = [];
  for (let z = near; z <= far; z += 20) {
    rows.push([[-7.3, 0.35], [-6.9, 0.35], [-6.85, 0], [6.85, 0], [6.9, 0.35], [7.3, 0.35]].map(([x, height]) => { return [x, top + height, z]; }));
  }
  shaper.grid(rows, DECK, { isTurned: true });
  for (const side of [-1, 1]) {
    const face = [];
    for (let z = near; z <= far; z += 5) {
      // Shallow arches between slim piers.
      const share = ((z - near) % 80) / 40 - 1;
      face.push([[side * 7.3, top + 0.35, z], [side * 7.3, top - 2.2, z], [side * 5.4, top - 3.2 - 11 * share ** 4, z], [0, top - 3 - 9 * share ** 4, z]]);
    }
    shaper.grid(face, DECK_SIDE, { isTurned: side === 1 });
    shaper.tube([[side * 7.35, top - 0.9, near], [side * 7.35, top - 0.9, far]], 0.22, PALE_TRIM, { sides: 5 });
  }
  for (let z = near + 80; z < far; z += 80) {
    const rowsOfPier = [[-105, 5.2], [-70, 3.4], [-54, 3.6], [-48, 5.4], [-43, 5.4]].map(([height, half]) => {
      return Array.from({ length: 12 }, (unused, step) => {
        const turn = (step / 12) * Math.PI * 2;
        return [Math.cos(turn) * half, height, z + Math.sin(turn) * half * 0.55];
      });
    });
    shaper.grid(rowsOfPier, DECK_SIDE, { isRound: true, isTurned: true });
  }
}

// Builds the Keep and its bridge. Returns { geometry, leaves }: one shape, and
// where the leaves of the black growth are, as { at, size, turn, colour }.
export function buildKeep(THREE, quality, detail) {
  const tower = createShaper(THREE, detail);
  buildShell(tower, quality);
  buildPanel(tower, 1);
  buildPanel(tower, -1);
  buildCrown(tower);
  const steps = { high: 26, medium: 20, low: 14 }[quality];
  buildBullet(tower, NOSE, SHELL, steps);
  buildPorch(tower, { foot: -3, half: 6.3, high: 27, front: 62.6, deep: 14 }, SHELL);
  for (const [degrees, size, reach] of [[-90, 1, 1], [90, 1, 1], [-131, 0.78, 0.86], [131, 0.78, 0.86], [180, 0.9, 0.86]]) {
    buildFin(tower, degrees, size, reach);
  }
  const leaves = buildGrowth(tower, quality);
  const low = createShaper(THREE, detail);
  buildBullet(low, GATE, CREAM, steps);
  buildPorch(low, { foot: DECK_HEIGHT, half: 3.5, high: 17, front: 85, deep: 9 }, CREAM);
  buildBridge(low);
  // The tower grows from its foot; the gatehouse and the bridge keep their size.
  const larger = new THREE.Matrix4().makeScale(KEEP_SCALE, KEEP_SCALE, KEEP_SCALE);
  larger.setPosition(0, -3 * (1 - KEEP_SCALE), 0);
  const geometry = tower.build();
  geometry.applyMatrix4(larger);
  return { geometry: joinShapes(THREE, geometry, low.build()), leaves };
}

// Puts two shapes of the shaper in one, so that they are drawn in one go.
function joinShapes(THREE, first, second) {
  const joined = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["aColour", 3], ["aKind", 1]]) {
    const [one, two] = [first.getAttribute(name).array, second.getAttribute(name).array];
    const both = new Float32Array(one.length + two.length);
    both.set(one);
    both.set(two, one.length);
    joined.setAttribute(name, new THREE.BufferAttribute(both, size));
  }
  const [one, two] = [first.index.array, second.index.array];
  const indexes = new Uint32Array(one.length + two.length);
  indexes.set(one);
  const start = first.getAttribute("position").count;
  two.forEach((value, index) => {
    indexes[one.length + index] = value + start;
  });
  joined.setIndex(new THREE.BufferAttribute(indexes, 1));
  first.dispose();
  second.dispose();
  return joined;
}
