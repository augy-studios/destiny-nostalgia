// Explore: the Dreaming City round the Keep of Voices: the great walls in two
// steps, the domes, spires and round halls behind them, the cliff under the
// Keep, the ledge at the far end of the bridge and the mountains behind.
// What the two pictures show stands where they show it; the city's sides and
// back carry on in the same style and are guesses.
import { createShaper } from "../../play/the-vault-scene-shapes.js";
import { seededRandom } from "../../play/the-vault-scene-paint.js";
import { KINDS } from "./the-vault-look.js";
import { CLIFF, groundNoise, LEDGE, ledgeHeight, TIERS } from "./the-vault-ground.js";

const WALL = { colour: [0.50, 0.58, 0.565], kind: KINDS.wall };
const WALL_TOP = { colour: [0.56, 0.62, 0.58], kind: KINDS.wall };
const SHELL = { colour: [0.70, 0.76, 0.735], kind: KINDS.shell };
const PALE = { colour: [0.66, 0.69, 0.64], kind: KINDS.shell };
const TRIM = { colour: [0.60, 0.66, 0.58], kind: KINDS.trim };
const DARK_TRIM = { colour: [0.10, 0.16, 0.17], kind: KINDS.trim };
const GLASS = { colour: [0.045, 0.110, 0.130], kind: KINDS.glass };
const ROOF = { colour: [0.13, 0.20, 0.21], kind: KINDS.trim };
const ROCK = { colour: [0.50, 0.42, 0.295], kind: KINDS.rock };
const WARM_ROCK = { colour: [0.47, 0.345, 0.225], kind: KINDS.rock };
const SAND = { colour: [0.50, 0.40, 0.215], kind: KINDS.grass };
const FAR_ROCK = { colour: [0.20, 0.235, 0.24], kind: KINDS.mountain };
const GRASS = { colour: [0.29, 0.35, 0.20], kind: KINDS.grass };
const BARK = { colour: [0.23, 0.165, 0.10], kind: KINDS.bark };
const DEEP = -166;

/* ---- The walls ---- */

// One straight piece of wall between two corners, `outward` on its right-hand
// side as seen from above when the outline runs that way.
function buildWallPiece(shaper, from, to, top, foot, random) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const outward = [along[1], -along[0]];
  const place = (forward, height, out) => { return [from[0] + along[0] * forward + outward[0] * out, height, from[1] + along[1] * forward + outward[1] * out]; };
  // A long strip with a square edge, running along the wall.
  const strip = (profile, look, start = 0, end = long) => {
    const count = Math.max(1, Math.round((end - start) / 45));
    const rows = profile.map(([height, out]) => {
      return Array.from({ length: count + 1 }, (unused, step) => { return place(start + ((end - start) * step) / count, height, out); });
    });
    shaper.grid(rows, look);
  };
  const lean = (height) => { return (top - height) * 0.085; };
  strip([[foot, lean(foot)], [top - 5, lean(top - 5)]], WALL);
  strip([[top - 5, lean(top - 5)], [top - 4.7, lean(top - 5) + 0.8]], WALL_TOP);
  strip([[top - 4.7, lean(top - 5) + 0.8], [top, 0.9]], WALL);
  strip([[top, 0.9], [top, -7.5]], WALL_TOP);
  strip([[top, -7.5], [top - 14, -7.5]], WALL);
  // Towers that stand out of it, ribs, and a tall blind arch between each two.
  const count = Math.max(1, Math.round(long / 104));
  const gap = long / count;
  for (let index = 0; index < count; index += 1) {
    const middle = gap * (index + 0.5) + (random() - 0.5) * 8;
    buildTower(shaper, place, middle, top, foot, lean);
    if (random() < 0.6) {
      buildRibs(shaper, place, middle + gap * 0.26, top, lean, random);
    }
    const arch = middle + gap * 0.42;
    if (top - foot > 45 && arch < long - 12) {
      buildBlindArch(shaper, place, arch, top - 27, lean, outward);
    }
  }
}

// Closes the wedge that two sloping pieces of wall leave open where they meet.
function buildWallCorner(shaper, before, corner, after, top, foot) {
  const outwardOf = (from, to) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [(to[1] - from[1]) / long, -(to[0] - from[0]) / long];
  };
  const [first, second] = [outwardOf(before, corner), outwardOf(corner, after)];
  const share = 1 + first[0] * second[0] + first[1] * second[1];
  const middle = [(first[0] + second[0]) / share, (first[1] + second[1]) / share];
  const slope = (height) => { return (top - height) * 0.085; };
  const profile = [[foot, slope(foot)], [top - 5, slope(top - 5)], [top - 4.7, slope(top - 5) + 0.8], [top, 0.9], [top, 0]];
  shaper.grid(profile.map(([height, out]) => {
    return [first, middle, second].map((way) => { return [corner[0] + way[0] * out, height, corner[1] + way[1] * out]; });
  }), WALL);
}

// A square tower on the wall, hollowed at its head.
function buildTower(shaper, place, middle, top, foot, lean) {
  const ring = (height, half, out) => {
    return [place(middle - half, height, -9), place(middle - half, height, out), place(middle + half, height, out), place(middle + half, height, -9)];
  };
  const tall = top + 5.5;
  const at = (height) => { return ring(height, 8.6 + (tall - height) * 0.035, 8 + lean(height)); };
  const levels = [at(foot), at(top - 9), at(top)];
  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4;
    for (let level = 0; level < 2; level += 1) {
      shaper.face([levels[level][side], levels[level][next], levels[level + 1][next], levels[level + 1][side]], WALL);
    }
    shaper.face([levels[2][side], levels[2][next], ring(tall, 9.2, 8.8)[next], ring(tall, 9.2, 8.8)[side]], WALL_TOP);
  }
  const lid = ring(tall, 9.2, 8.8);
  shaper.face([lid[0], lid[1], lid[2], lid[3]], WALL_TOP);
  for (const beside of [-1, 1]) {
    // Two edges that run down its face.
    shaper.tube([place(middle + beside * 5.6, top - 1, 8.6 + lean(top)), place(middle + beside * 5.8, Math.max(foot, top - 50), 8.6 + lean(Math.max(foot, top - 50)))], 0.8, WALL_TOP, { sides: 4 });
  }
}

// Three slim ribs under the edge, and now and then a thorn of a spire on them.
function buildRibs(shaper, place, middle, top, lean, random) {
  for (const beside of [-6, 0, 6]) {
    const deep = 13 + random() * 16;
    const line = [top - 1.2, top - 5, top - deep].map((height) => { return place(middle + beside, height, lean(height) + 1.3); });
    shaper.tube(line, (share) => { return 1.1 - share * 0.5; }, WALL_TOP, { sides: 4 });
  }
  if (random() < 0.22) {
    const height = top - 18;
    const rows = [[-1, 0.2], [0, 1.9], [0.30, 2.7], [0.5, 2.1], [1.55, 0.05]].map(([share, half]) => {
      return Array.from({ length: 6 }, (unused, step) => {
        const turn = (step / 6) * Math.PI * 2;
        return place(middle + Math.cos(turn) * half, height + share * 22, lean(height) + 2.4 + Math.sin(turn) * half * 0.8);
      });
    });
    shaper.grid(rows, WALL_TOP, { isRound: true });
  }
}

// A slim blind arch on a leaning wall, as a raised line round it.
function buildBlindArch(shaper, place, middle, top, lean, outward) {
  const frames = [[8.5, 0.7]];
  if (!shaper.isPlain) {
    frames.push([6.9, 0.35]);
  }
  for (const [half, thick] of frames) {
    const line = [];
    let count = 14;
    if (shaper.isPlain) {
      count = 8;
    }
    for (let step = 0; step <= count; step += 1) {
      const turn = Math.PI * (step / count);
      const height = top - 9 + Math.sin(turn) * half;
      line.push(place(middle - Math.cos(turn) * half, height, lean(height) + 0.3));
    }
    line.unshift(place(middle - half, top - 40, lean(top - 40) + 0.3));
    line.push(place(middle + half, top - 40, lean(top - 40) + 0.3));
    shaper.tube(line, thick, WALL_TOP, { sides: 5 });
  }
  const height = top - 8;
  const eye = place(middle, height, lean(height) + 0.3);
  shaper.hoop(eye, [outward[0], 0.08, outward[1]], 3.2, 0.5, WALL_TOP, { steps: 20, sides: 5 });
  if (!shaper.isPlain) {
    shaper.hoop(eye, [outward[0], 0.08, outward[1]], 1.5, 0.5, DARK_TRIM, { steps: 14, sides: 5 });
  }
}

/* ---- Houses ---- */

// A tall spire like a thorn, bent a little, with a long pane up its front.
function buildSpire(shaper, [x, foot, z], tall, half, lean = 0) {
  const at = (height, turn, wide) => {
    const drift = lean * (height / tall) ** 2;
    return [x + drift + Math.sin(turn) * wide, foot + height, z + Math.cos(turn) * wide * 0.72];
  };
  const levels = [[0, 1], [0.08, 0.93], [0.25, 0.76], [0.45, 0.53], [0.65, 0.33], [0.82, 0.16], [1, 0.012]];
  shaper.grid(levels.map(([share, wide]) => {
    return Array.from({ length: 12 }, (unused, step) => { return at(share * tall, (step / 12) * Math.PI * 2, wide * half); });
  }), SHELL, { isRound: true });
  const pane = [[0.02, 0.5], [0.2, 0.44], [0.4, 0.28], [0.5, 0.05]].map(([share, wide]) => {
    const skin = half * (1 - share * 0.98) * 0.74 + 0.25;
    return [-1, 0, 1].map((side) => { return [x + lean * share ** 2 + side * wide * half * 0.7, foot + share * tall, z + skin - Math.abs(side) * half * 0.06]; });
  });
  shaper.grid(pane, GLASS);
  shaper.tube([...pane.map((row) => { return row[0]; }), ...pane.slice().reverse().map((row) => { return row[2]; })], half * 0.045, TRIM, { sides: 4 });
}

// A thin mast with a small bulb, as in the far picture.
function buildMast(shaper, [x, foot, z], tall, half) {
  shaper.turned([x, foot, z], [[half, 0], [half * 1.05, tall * 0.08], [half * 0.7, tall * 0.25], [half * 0.28, tall * 0.44], [half * 0.16, tall * 0.62], [half * 0.36, tall * 0.65], [half * 0.38, tall * 0.68], [half * 0.12, tall * 0.71], [0.12, tall * 0.8], [0.03, tall]], SHELL, 12);
}

// A round hall with open arches and a dome of glass and ribs.
function buildDome(shaper, [x, foot, z], radius, tall) {
  const drum = tall * 0.42;
  shaper.turned([x, foot, z], [[radius * 1.03, 0], [radius * 1.03, 1.2], [radius * 0.96, 1.6], [radius * 0.96, drum * 0.86], [radius * 1.02, drum * 0.9], [radius * 1.04, drum], [radius * 0.97, drum + 0.6]], PALE, 40);
  const rise = tall - drum;
  const dome = Array.from({ length: 9 }, (unused, row) => {
    const turn = (row / 8) * Math.PI * 0.5;
    return [Math.cos(turn) * radius * 0.96 + 0.02, drum + Math.sin(turn) * rise];
  });
  shaper.turned([x, foot, z], dome, GLASS, 40);
  const round = (turn, reach, height) => { return [x + Math.sin(turn) * reach, foot + height, z + Math.cos(turn) * reach]; };
  let ribs = 12;
  if (shaper.isPlain) {
    ribs = 9;
  }
  for (let rib = 0; rib < ribs; rib += 1) {
    const turn = (rib / ribs) * Math.PI * 2;
    shaper.tube(dome.map(([reach, height]) => { return round(turn, reach + 0.2, height + 0.1); }), radius * 0.017 + 0.1, TRIM, { sides: 5 });
    // Pairs of arches in the drum, dark inside.
    for (const beside of [0.25, 0.75]) {
      buildDrumArch(shaper, round, turn + (beside * Math.PI * 2) / ribs, (Math.PI * 0.42) / ribs, radius * 0.965, drum * 0.8);
    }
  }
  shaper.hoop([x, foot + drum + rise * 0.55, z], [0, 1, 0], radius * 0.80, 0.22, TRIM, { steps: 40, sides: 4 });
  shaper.turned([x, foot + tall - 0.4, z], [[radius * 0.12, 0], [radius * 0.13, 0.8], [radius * 0.05, 1.4], [0.2, 4], [0.02, 7]], TRIM, 12);
}

// One dark arch laid on a round wall, with a pale edge. While `shaper.isPlain`
// is set, for a weak computer or a house far off, it is made of a few faces.
function buildDrumArch(shaper, round, middle, half, radius, tall) {
  const spring = tall - half * radius;
  const outline = [];
  let count = 8;
  if (shaper.isPlain) {
    count = 4;
  }
  for (let step = 0; step <= count; step += 1) {
    const turn = Math.PI * (step / count);
    outline.push([-Math.cos(turn) * half, spring + Math.sin(turn) * half * radius]);
  }
  const foots = outline.map(([across]) => { return round(middle + across, radius + 0.12, 0.8); });
  const heads = outline.map(([across, height]) => { return round(middle + across, radius + 0.12, height); });
  shaper.grid([foots, heads], GLASS);
  if (!shaper.isPlain) {
    shaper.tube([foots[0], ...heads, foots[count]], 0.05 + radius * 0.008, TRIM, { sides: 4 });
  }
}

// A round hall of pale tall panels under a shallow dark roof, with a gallery.
function buildRotunda(shaper, [x, foot, z], radius, tall) {
  const round = (turn, reach, height) => { return [x + Math.sin(turn) * reach, foot + height, z + Math.cos(turn) * reach]; };
  shaper.turned([x, foot, z], [[radius * 1.06, 0], [radius * 1.06, 0.8], [radius * 0.94, 1], [radius * 0.94, tall * 0.70], [radius * 1.02, tall * 0.74], [radius * 1.14, tall * 0.78], [radius * 1.14, tall * 0.80]], PALE, 32);
  shaper.turned([x, foot, z], [[radius * 1.15, tall * 0.80], [radius * 0.96, tall * 0.84], [radius * 0.62, tall * 0.88], [radius * 0.60, tall * 0.92], [radius * 0.36, tall * 0.98], [0.02, tall]], ROOF, 32);
  shaper.hoop([x, foot + tall * 0.79, z], [0, 1, 0], radius * 1.15, 0.14 + radius * 0.008, TRIM, { steps: 40, sides: 4 });
  const count = 14;
  for (let index = 0; index < count; index += 1) {
    const turn = (index / count) * Math.PI * 2;
    buildDrumArch(shaper, round, turn, (Math.PI * 0.72) / count, radius * 0.95, tall * 0.66);
    const post = turn + Math.PI / count;
    shaper.tube([round(post, radius * 1.03, 0.6), round(post, radius * 1.03, tall * 0.74)], radius * 0.022 + 0.08, TRIM, { sides: 5 });
  }
}

// A gallery: a floor on slim columns with a dark lip, open to all sides.
function buildGallery(shaper, [x, foot, z], radius, tall, columns) {
  let count = columns;
  if (shaper.isPlain) {
    count = Math.round(columns * 0.6);
  }
  shaper.turned([x, foot, z], [[radius, tall], [radius * 1.03, tall + 0.4], [radius * 1.03, tall + 1.2], [radius * 0.98, tall + 1.4], [0.02, tall + 1.5]], ROOF, 36);
  shaper.turned([x, foot, z], [[0.02, tall], [radius, tall]], PALE, 36);
  shaper.hoop([x, foot + tall + 1.25, z], [0, 1, 0], radius * 1.03, 0.22, TRIM, { steps: 48, sides: 4 });
  shaper.turned([x, foot, z], [[radius * 0.62, 0], [radius * 0.62, tall]], PALE, 28);
  for (let index = 0; index < count; index += 1) {
    const turn = (index / count) * Math.PI * 2;
    const at = [x + Math.sin(turn) * radius * 0.93, foot, z + Math.cos(turn) * radius * 0.93];
    shaper.turned(at, [[0.75, 0], [0.42, 0.6], [0.36, tall * 0.8], [0.55, tall * 0.88], [1.3, tall]], TRIM, 7);
  }
}

// What the picture from the bridge shows, worked out from it: [x, height of the
// foot, z] and sizes in metres.
function buildSeenHouses(shaper) {
  buildDome(shaper, [-168, -41, -2], 36, 34);
  buildSpire(shaper, [-199, -41, -52], 160, 16, 10);
  buildSpire(shaper, [-121, -41, 8], 54, 6.4);
  buildRotunda(shaper, [-323, -41, -30], 17, 24);
  buildRotunda(shaper, [-350, -41, -108], 15, 22);
  buildSpire(shaper, [-281, -41, -44], 64, 7.5, 3);
  buildSpire(shaper, [-262, -41, -62], 52, 7);
  buildSpire(shaper, [-392, -41, -60], 48, 5.5, 5);
  buildMast(shaper, [-272, -41, -40], 70, 3);
  buildMast(shaper, [-240, -41, -70], 62, 3);
  buildMast(shaper, [-176, -41, -62], 90, 3.4);
  // The round hall on the cliff to the right, over its open galleries.
  buildGallery(shaper, [138, -58, 96], 41, 11, 26);
  buildGallery(shaper, [128, -45.4, 92], 36, 11.4, 22);
  buildRotunda(shaper, [122, -32.6, 86], 25, 37);
  buildRotunda(shaper, [160, -45, 104], 9.5, 15);
  buildRotunda(shaper, [104, -32.6, 112], 6.5, 11.5);
  buildDome(shaper, [66, -38, 74], 19, 24);
  buildSpire(shaper, [207, -41, 34], 84, 8, -4);
  buildSpire(shaper, [215, -41, 30], 50, 6);
  buildSpire(shaper, [317, -41, -100], 56, 6);
  buildDome(shaper, [360, -41, -60], 16, 18);
  buildSpire(shaper, [360, -23, -60], 38, 4);
  buildMast(shaper, [300, -41, 20], 74, 4);
  buildSpire(shaper, [400, -64, 40], 88, 11, -8);
  buildSpire(shaper, [424, -64, 20], 54, 6);
}

// The rest of the city, in the same style: a guess.
function buildGuessedHouses(shaper, random, count) {
  const rows = [
    [[-60, -250], "dome", 26], [[110, -260], "dome", 30], [[250, -200], "dome", 24], [[-250, -190], "dome", 28], [[-330, -220], "rotunda", 15], [[20, -300], "rotunda", 17],
    [[200, -290], "spire", 90], [[-150, -290], "spire", 120], [[290, -20], "rotunda", 16], [[230, -90], "spire", 74], [[-230, -110], "rotunda", 14], [[-30, -340], "spire", 70],
    [[330, 105], "rotunda", 14], [[250, 108], "spire", 52], [[-420, -270], "spire", 60], [[-180, -390], "dome", 22], [[190, -400], "rotunda", 15], [[425, -260], "spire", 78], [[-455, -120], "rotunda", 13], [[330, 40], "dome", 15],
  ];
  for (const [[x, z], kind, size] of rows.slice(0, count)) {
    let foot = -64;
    if (Math.hypot(x / 1.08, z + 160) < 262 && z > -345 && z < 45) {
      foot = -41;
    }
    if (kind === "dome") {
      buildDome(shaper, [x, foot, z], size, size * 0.95);
    } else if (kind === "rotunda") {
      buildRotunda(shaper, [x, foot, z], size, size * 1.45);
    } else {
      buildSpire(shaper, [x, foot, z], size, size * 0.105 + 1, (random() - 0.5) * 8);
      buildMast(shaper, [x + 14, foot, z - 9], size * 0.8, 2.6);
    }
  }
}

/* ---- Rock ---- */

// The plain face under the edge of a step where no wall stands on it. Most of it
// is inside the cliff.
function buildFrontEdge(shaper, { height, outline, front }, foot) {
  if (height === TIERS[2].height) {
    return;
  }
  const edge = [outline[outline.length - 1], ...front, outline[0]];
  shaper.grid([foot, height - 1].map((level) => { return edge.map(([x, z]) => { return [x, level, z]; }); }), WALL);
}

// The tops of the city's steps: grass and pale paths, a little uneven.
function buildTierTops(shaper) {
  const middle = [0, -90];
  // Where the outline is crossed in one direction from its middle.
  function edgeAt(outline, turn) {
    const [wayX, wayZ] = [Math.sin(turn), Math.cos(turn)];
    let reach = 60;
    outline.forEach((from, index) => {
      const to = outline[(index + 1) % outline.length];
      const [alongX, alongZ] = [to[0] - from[0], to[1] - from[1]];
      const cross = wayX * alongZ - wayZ * alongX;
      if (Math.abs(cross) > 0.0001) {
        const [besideX, besideZ] = [from[0] - middle[0], from[1] - middle[1]];
        const far = (besideX * alongZ - besideZ * alongX) / cross;
        const share = (besideX * wayZ - besideZ * wayX) / cross;
        if (far > 0 && share >= -0.001 && share <= 1.001) {
          reach = Math.max(reach, far);
        }
      }
    });
    return reach;
  }
  TIERS.forEach((tier, index) => {
    const shares = [1, 0.8, 0.6, 0.4];
    // Even steps all the way round, and one at each corner so that none is cut off.
    const turns = Array.from({ length: 60 }, (unused, step) => { return (step / 60) * Math.PI * 2; });
    for (const { whole } of TIERS.slice(index, index + 2)) {
      for (const [x, z] of whole) {
        turns.push((Math.atan2(x - middle[0], z - middle[1]) + Math.PI * 2) % (Math.PI * 2));
      }
    }
    turns.sort((first, second) => { return first - second; });
    const rows = shares.map((share) => {
      return turns.map((turn) => {
        const outer = edgeAt(tier.whole, turn);
        let inner = 1;
        if (index < 2) {
          inner = Math.min(outer - 1, edgeAt(TIERS[index + 1].whole, turn) - 6);
        }
        const reach = inner + (outer - 1 - inner) * ((share - 0.4) / 0.6);
        const [x, z] = [middle[0] + Math.sin(turn) * reach, middle[1] + Math.cos(turn) * reach];
        return [x, tier.height + groundNoise(x / 34, z / 34) * 1.2 * Number(share < 1 && share > 0.4), z];
      });
    });
    let look = GRASS;
    if (index === 2) {
      look = WALL_TOP;
    }
    shaper.grid(rows, look, { isRound: true });
  });
}

// The cliff before the Keep: tall split columns of rock, green on their tops.
function buildCliff(shaper, step) {
  const spots = [];
  for (let index = 0; index < CLIFF.length - 1; index += 1) {
    const [from, to] = [CLIFF[index], CLIFF[index + 1]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(2, Math.round(long / step));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      spots.push({ x: from[0] + (to[0] - from[0]) * share, z: from[1] + (to[1] - from[1]) * share, top: from[2] + (to[2] - from[2]) * share, way: [(to[1] - from[1]) / long, -(to[0] - from[0]) / long] });
    }
  }
  const heights = [0, 0.1, 0.22, 0.36, 0.5, 0.63, 0.75, 0.86, 0.94, 0.985, 1];
  const rows = heights.map((share) => {
    return spots.map(({ x, z, top, way }, index) => {
      const height = DEEP + (top - DEEP) * share;
      const place = index * step;
      // Columns, ledges that step back, and a rough grain.
      const column = Math.abs(groundNoise(place / 11, 2.5)) * 9 + Math.abs(groundNoise(place / 4.6, 7.5)) * 3.6;
      const ledge = Math.round((groundNoise(place / 17, share * 3.2) + 1) * 2.2) * 2.2;
      const out = 7 - column - ledge * share + (1 - share) * 9 + groundNoise(place / 3.1, height / 7) * 1.5 - Number(share === 1) * 2.5;
      return [x - way[0] * out, height + groundNoise(place / 6, 3.5) * 2.6 * share, z - way[1] * out];
    });
  });
  // The top runs back to the wall under the Keep.
  for (const back of [0.35, 0.7, 1]) {
    rows.push(spots.map(({ x, z, top }, index) => {
      let inner = -5.4;
      if (Math.abs(x) > 56) {
        inner = Math.min(top, -41);
      }
      if (Math.abs(x) < 9.5) {
        inner = -41.4;
      }
      return [x * (1 - back * 0.12), top + (inner - top) * back + groundNoise(index / 4, back * 9) * 1.5 * (1 - back), z + (43 - z) * back];
    }));
  }
  shaper.grid(rows, ROCK, { isTurned: true });
}

// How far a cut stone reaches in a direction: it is what a few planes leave of
// it, with worn edges: the higher `sharpness`, the less worn. A plane is
// [x, y, z, distance].
function reachOf(planes, x, y, z, sharpness = 9) {
  let total = 0;
  for (const [planeX, planeY, planeZ, far] of planes) {
    total += Math.max(0, (planeX * x + planeY * y + planeZ * z) / far) ** sharpness;
  }
  return total ** (-1 / sharpness);
}

// A column of split rock with a broken, nearly level top. `tall` goes up from `foot`.
function buildPillar(shaper, [x, foot, z], tall, half, look, sides = 11) {
  const planes = Array.from({ length: 6 }, (unused, index) => {
    const turn = ((index + groundNoise(index * 3.7 + x, z) * 0.36) / 6) * Math.PI * 2;
    return [Math.cos(turn), 0, Math.sin(turn), 0.86 + groundNoise(index * 1.9 + z, x * 0.7) * 0.2];
  });
  // Metres under the top, and how wide it is there: it breaks off, it has no point.
  const cap = Math.min(tall * 0.3, half * 1.6);
  const levels = [[tall, 1.34], [tall * 0.76, 1.18], [tall * 0.52, 1.08], [Math.max(cap * 1.5, tall * 0.28), 1.03], [cap, 0.98], [cap * 0.45, 0.94], [cap * 0.14, 0.86], [cap * 0.03, 0.66], [0, 0.34], [-cap * 0.02, 0.01]];
  const [tiltX, tiltZ] = [groundNoise(x * 1.3, z + 5) * 0.22, groundNoise(x + 9, z * 1.7) * 0.22];
  const rows = levels.map(([down, wide], level) => {
    // Every piece has slipped a little on the one under it.
    const [slipX, slipZ] = [groundNoise(level * 1.9 + x, z) * half * 0.10, groundNoise(level * 2.3 + z, x) * half * 0.10];
    return Array.from({ length: sides }, (unused, step) => {
      const turn = (step / sides) * Math.PI * 2;
      const [sideX, sideZ] = [Math.cos(turn), Math.sin(turn)];
      const push = reachOf(planes, sideX, 0, sideZ) * (1 + groundNoise(step * 1.7 + z, level * 0.8 + x) * 0.13);
      const [outX, outZ] = [sideX * half * wide * push, sideZ * half * wide * push];
      const nearTop = Math.max(0, 1 - down / (cap * 1.5));
      return [x + outX + slipX, foot + tall - down + (outX * tiltX + outZ * tiltZ + groundNoise(step * 1.1 + x, 1.5) * half * 0.16 * wide) * nearTop, z + outZ + slipZ];
    });
  });
  shaper.grid(rows, look, { isRound: true, isTurned: true });
}

// A great worn boulder with broad flat faces, standing in the ground.
function buildBoulder(shaper, [x, foot, z], tall, half, look, sides) {
  // Steep sides, a few planes that take the shoulders off, and a slanting top.
  const planes = Array.from({ length: 12 }, (unused, index) => {
    const turn = index * 2.4 + groundNoise(index * 1.7 + x, z) * 0.7;
    let up = groundNoise(index * 2.3 + z, x) * 0.16 + 0.10;
    let far = 0.80 + groundNoise(index * 2.7 + z, x * 0.37) * 0.17;
    if (index > 6) {
      up = 0.66 + groundNoise(index * 3.1, x + z) * 0.14;
      far = 1.02 + groundNoise(index * 1.3 + x, z) * 0.14;
    } else if (index === 0) {
      up = 0.985;
      far = 0.95;
    }
    const level = Math.sqrt(1 - up * up);
    return [Math.cos(turn) * level, up, Math.sin(turn) * level, far];
  });
  const levels = Math.round(sides * 0.8);
  const rows = Array.from({ length: levels + 1 }, (unused, row) => {
    const up = -0.5 + (row / levels) * (Math.PI / 2 + 0.5);
    return Array.from({ length: sides }, (nothing, step) => {
      const turn = (step / sides) * Math.PI * 2;
      const [sideX, sideY, sideZ] = [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)];
      const push = reachOf(planes, sideX, sideY, sideZ, 22) * (1 + groundNoise(sideX * 2.6 + x, sideZ * 2.6 + sideY * 2.1 + z) * 0.10);
      // Broader at the foot than at the head, and leaning a little.
      const wide = half * (1.12 - 0.3 * Math.max(0, sideY));
      const lean = groundNoise(x * 0.9, z * 0.9) * half * 0.3 * Math.max(0, sideY);
      return [x + sideX * wide * push + lean, foot + Math.max(-0.2, sideY * push) * tall, z + sideZ * wide * push];
    });
  });
  shaper.grid(rows, look, { isRound: true, isTurned: true });
}

// The columns of rock the cliff under the Keep is made of.
function buildPillars(shaper, random, share, sides) {
  for (const [x, z, top, half] of [[-18, 78, 11, 6], [-28, 80, 5, 5.5], [-13.5, 84, 3, 3.6], [-36, 86, -4, 5], [-47, 95, -15, 6], [-58, 98, -26, 6], [17, 80, 9, 5.5], [25, 86, 7, 5], [36, 88, 3, 6.5], [44, 97, -8, 6], [31, 96, -15, 4.5], [54, 104, -20, 7], [70, 112, -44, 7], [84, 121, -46, 4.5], [-72, 104, -62, 7], [-60, 118, -76, 8], [-44, 120, -84, 6], [16, 98, -50, 5], [-20, 100, -58, 6]]) {
    buildPillar(shaper, [x, DEEP, z], top - DEEP, half, ROCK, sides);
    // Broken pieces lean on it lower down, so that they aren't posts in a row.
    for (let piece = 0; piece < Math.round(3 * share); piece += 1) {
      const turn = random() * Math.PI * 2;
      const down = 6 + random() * 38;
      buildPillar(shaper, [x + Math.cos(turn) * half * 1.15, DEEP, z + Math.abs(Math.sin(turn)) * half * 1.1], top - DEEP - down, half * (0.4 + random() * 0.6), ROCK, Math.round(sides * 0.7));
    }
  }
  // Single rocks out in the mist, as in the far picture.
  for (let index = 0; index < 40 * share; index += 1) {
    const turn = random() * Math.PI * 2;
    const reach = 520 + random() * 330;
    const [x, z] = [Math.sin(turn) * reach, -60 + Math.cos(turn) * reach];
    if (z < 300 || Math.abs(x) > 260) {
      const tall = 22 + random() ** 2 * 80;
      buildPillar(shaper, [x, DEEP, z], tall, tall * (0.14 + random() * 0.18), FAR_ROCK, 7);
    }
  }
}

// The ledge at the far end of the bridge, with its great boulders.
function buildLedge(shaper, step, sides) {
  const rows = [];
  for (let z = LEDGE.far; z >= LEDGE.near; z -= step) {
    const row = [];
    for (let x = LEDGE.left; x <= LEDGE.right; x += step) {
      row.push([x, ledgeHeight(x, z), z]);
    }
    rows.push(row);
  }
  shaper.grid(rows.slice(), SAND);
  // The steep front is rock, not sand: a skin just before it.
  const front = [];
  for (const [share, out] of [[0, 9], [0.3, 6], [0.6, 4], [0.85, 2], [1, -3]]) {
    const row = [];
    for (let x = LEDGE.left + 20; x <= LEDGE.right - 20; x += step * 0.7) {
      const edge = groundNoise(x / 23, 4.5) * 9;
      const top = Math.min(-26, ledgeHeight(x, 405 + edge) + 0.6);
      const column = Math.abs(groundNoise(x / 9, 1.5)) * 7 + groundNoise(x / 3.7, share * 4) * 1.6;
      row.push([x, DEEP + (top - DEEP) * share, 398 + edge - out + column]);
    }
    front.push(row);
  }
  shaper.grid(front, WARM_ROCK, { isTurned: true });
  // [x, z, height of its top, half its width]. The first eight are the two heaps
  // left of the bridge in the picture.
  const boulders = [
    [-31, 411, -17.4, 6.0], [-25.4, 413, -22.6, 4.6], [-36.5, 409, -27.4, 5.0], [-19.4, 416, -23.8, 3.5], [-24.6, 419, -28.6, 3.8], [-41, 414, -31, 5], [-14.4, 418, -29.2, 2.6], [-10.4, 421.4, -30.6, 2.5],
    [28, 408, -35, 5], [50, 406, -34, 8], [-70, 412, -26, 10], [-61, 418, -29, 6], [90, 420, -22, 11], [101, 427, -25, 7], [-110, 440, -15, 12], [130, 455, -12, 13], [40, 520, -4, 11], [31, 528, -8, 6], [-60, 540, -1, 13],
  ];
  boulders.forEach(([x, z, top, half], index) => {
    const foot = Math.min(ledgeHeight(x, Math.max(z, 402)), top - half * 0.7) - 1;
    // Those beside the bridge are seen from close by, the others from there.
    buildBoulder(shaper, [x, foot, z], top - foot, half, WARM_ROCK, Math.round(sides * (1 - 0.3 * Number(index > 9))));
  });
}

/* ---- Far away ---- */

// One range of mountains along a crooked crest: `crest` holds [x, z, height].
// Spurs run down from it to both sides, with gullies between them.
function buildRange(shaper, crest, wide, seed, step) {
  const spots = [];
  for (let index = 0; index < crest.length - 1; index += 1) {
    const [from, to] = [crest[index], crest[index + 1]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(2, Math.round(long / step));
    for (let part = 0; part < count; part += 1) {
      const share = part / count;
      spots.push(from.map((value, axis) => { return value + (to[axis] - value) * share; }));
    }
  }
  spots.push(crest[crest.length - 1]);
  const [first, last] = [crest[0], crest[crest.length - 1]];
  const long = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const beside = [-(last[1] - first[1]) / long, (last[0] - first[0]) / long];
  const levels = [-1, -0.8, -0.62, -0.46, -0.32, -0.2, -0.1, -0.035, 0, 0.05, 0.16, 0.34, 0.6, 1];
  const rows = levels.map((level) => {
    return spots.map(([x, z, top], index) => {
      const place = index * step;
      const down = Math.abs(level);
      const spur = 1 - Math.abs(groundNoise(place / 78 + seed, level * 1.5 + seed)) * 1.7;
      const rough = groundNoise(place / 26 + seed, level * 9);
      const crag = groundNoise(place / 41, seed) * 34 + Math.abs(groundNoise(place / 19, seed)) * 26;
      const fall = (1 - down) ** (1.55 - spur * 0.55);
      const height = DEEP + (top + crag - DEEP) * fall + (rough * 34 + spur * 46) * Math.min(1, down * 4) * (1 - down);
      const out = level * wide * (1 + spur * 0.34) + rough * 22;
      return [x + beside[0] * out + groundNoise(level * 5, place / 40) * 20, height, z + beside[1] * out];
    });
  });
  shaper.grid(rows, FAR_ROCK);
}

// Where a point of the picture from the bridge lies: [across, down] in the
// picture (1920 x 1080), `far` metres ahead of where it was taken.
function fromPicture([across, down], far) {
  return [-4 + ((across - 960) / 960) * far, 460 - far, -10 + ((643 - down) / 960) * far];
}

// The ranges behind the city and round the sea of mist.
function buildMountains(shaper, random, quality) {
  const step = { high: 13, medium: 19, low: 34 }[quality];
  const seen = [
    [1150, 330, [[470, 640], [600, 480], [690, 400], [770, 330], [830, 318], [880, 372], [960, 455], [1050, 520]]],
    [1080, 320, [[1010, 500], [1080, 350], [1140, 282], [1190, 178], [1245, 168], [1290, 300], [1370, 470], [1430, 560]]],
    [940, 270, [[1340, 480], [1392, 258], [1440, 322], [1530, 384], [1620, 474], [1700, 545], [1830, 650]]],
    [1380, 400, [[1470, 470], [1530, 352], [1640, 378], [1730, 408], [1840, 380], [1960, 440], [2150, 400], [2350, 470], [2600, 600]]],
    [1330, 380, [[-900, 600], [-600, 520], [-380, 585], [-160, 610], [120, 672], [330, 640], [470, 560], [620, 610]]],
  ];
  seen.forEach(([far, wide, line], index) => {
    buildRange(shaper, line.map((spot) => { return fromPicture(spot, far); }), wide, index * 5.3 + 1.7, step);
  });
  // All the way round, lower: a guess, but for the open mist on the right.
  const count = { high: 7, medium: 6, low: 5 }[quality];
  for (let index = 0; index < count; index += 1) {
    const start = 0.2 + (index / count) * 3.1;
    const line = Array.from({ length: 6 }, (unused, part) => {
      const turn = start + part * 0.085 - 1.6;
      const reach = 1720 + random() * 160 + Math.sin(index * 2.1) * 180;
      return [Math.sin(turn) * reach, Math.cos(turn) * reach, -60 + Math.sin((part / 5) * Math.PI) * (90 + random() * 170)];
    });
    buildRange(shaper, line, 300, index * 7.1 + 20, step * 1.5);
  }
}

/* ---- Trees ---- */

// A tree like a cloud-pruned pine: a crooked trunk and flat pads of leaves. The
// branches to the pads are left out of trees that nobody sees from close by.
function buildTree(shaper, random, leaves, [x, foot, z], tall, colour, { isBare = false, hasBranches = true } = {}) {
  const lean = (random() - 0.5) * 0.5;
  const turn = random() * 6.3;
  const at = (share) => {
    const drift = Math.sin(share * 4 + turn) * tall * 0.05 + lean * tall * share;
    return [x + Math.cos(turn) * drift, foot - 0.8 + tall * share, z + Math.sin(turn) * drift];
  };
  shaper.tube([0, 0.2, 0.4, 0.6, 0.8, 0.95].map(at), (share) => { return tall * 0.035 * (1.25 - share); }, BARK, { sides: 6 });
  const pads = 5 + Math.floor(random() * 3);
  for (let pad = 0; pad < pads; pad += 1) {
    const share = 0.42 + (0.56 * pad) / (pads - 1);
    const way = turn + pad * 2.4 + random();
    const reach = tall * (0.36 - share * 0.24) * (0.7 + random() * 0.6);
    const from = at(share - 0.08);
    const to = [from[0] + Math.cos(way) * reach, from[1] + tall * 0.09, from[2] + Math.sin(way) * reach];
    if (hasBranches) {
      shaper.tube([from, [(from[0] + to[0]) / 2, from[1] + tall * 0.03, (from[2] + to[2]) / 2], to], tall * 0.010, BARK, { sides: 4 });
    }
    let count = 19;
    if (isBare) {
      count = Math.floor(random() * 5);
    }
    for (let leaf = 0; leaf < count; leaf += 1) {
      const spin = random() * 6.3;
      const wide = Math.sqrt(random()) * tall * 0.17;
      const shade = 0.55 + random() * 0.75;
      leaves.push({
        at: [to[0] + Math.cos(spin) * wide, to[1] + (random() - 0.35) * tall * 0.06, to[2] + Math.sin(spin) * wide], size: tall * (0.12 + random() * 0.09),
        turn: [-1.57 + (random() - 0.5) * 1.5, random() * 6.3, random() * 6.3], colour: colour.map((value) => { return value * shade; }),
      });
    }
  }
}

// Plants the trees on the cliff, in the city and on the ledge, and returns their leaves.
function plantTrees(shaper, random, share) {
  const leaves = [];
  const olive = [0.34, 0.31, 0.13];
  const rust = [0.21, 0.125, 0.045];
  const green = [0.20, 0.25, 0.12];
  const onCliff = [[-20, 1, 74], [-26, 0, 78], [-33, -4, 82], [-40, -9, 84], [-52, -20, 90], [-24, 7, 81], [16, 1, 76], [23, 2, 80], [33, -1, 84], [46, -13, 90], [58, -28, 98], [96, -60, 119], [108, -57, 126], [176, -57, 128], [186, -57, 112], [60, -36, 90], [-70, -44, 92], [150, -57, 134], [90, -60, 112]];
  for (const [x, foot, z] of onCliff) {
    buildTree(shaper, random, leaves, [x, foot, z], 9 + random() * 6, olive, { hasBranches: !shaper.isPlain });
  }
  for (const [x, z, tall, isBare] of [[-9.6, 420, 9, false], [-12.4, 423, 6.5, false], [-15, 420, 4, false], [12.6, 420, 5, false], [15, 416, 4, false], [18.5, 419, 3, false], [23, 412, 6.5, true], [38, 410, 5.5, true], [62, 424, 7, true], [-58, 424, 11, false], [-90, 446, 13, false], [82, 446, 12, false], [110, 480, 13, false], [-40, 490, 12, false], [24, 500, 11, false], [70, 545, 12, false], [-100, 530, 13, false]]) {
    let foot = ledgeHeight(x, z);
    if (x === -9.6) {
      foot = -31.4;
    }
    buildTree(shaper, random, leaves, [x, foot, z], tall, rust, { isBare });
  }
  // Gardens on the city's steps.
  for (let index = 0; index < 90 * share; index += 1) {
    const turn = random() * Math.PI * 2;
    const reach = 200 + random() * 130;
    const [x, z] = [Math.sin(turn) * reach * 1.15, -120 + Math.cos(turn) * reach];
    const isUpper = z < 0 || Math.abs(x) > 200;
    if (z < 5 && isUpper) {
      let foot = -41.5;
      if (Math.hypot(x / 1.4, z + 150) > 235) {
        foot = -64.5;
      }
      buildTree(shaper, random, leaves, [x, foot, z], 9 + random() * 7, green, { hasBranches: share === 1 });
    }
  }
  return leaves;
}

// Builds all of it. Returns { near, far, leaves }: two shapes, and where the
// leaves are, as { at, size, turn, colour }.
export function buildCity(THREE, quality, detail) {
  const share = { high: 1, medium: 0.7, low: 0.35 }[quality];
  const random = seededRandom(9107);
  // A weak computer gets round things of fewer sides; walls and rock keep their outlines.
  const shaper = createShaper(THREE, detail * { high: 1, medium: 1, low: 0.7 }[quality]);
  shaper.isPlain = quality === "low";
  TIERS.forEach((tier, index) => {
    const { outline, wall } = tier;
    // Each wall goes down to the lowest step, because the steps' edges cross.
    let foot = DEEP;
    if (index > 0) {
      foot = TIERS[0].height - 2;
    }
    const corners = [...outline];
    if (index === 2) {
      corners.unshift([-13, 45]);
      corners.push([13, 45]);
    }
    // The outlines run from the left of the cliff round the back to its right.
    for (let corner = 0; corner < corners.length - 1; corner += 1) {
      buildWallPiece(shaper, corners[corner], corners[corner + 1], wall, foot, random);
      if (corner > 0) {
        buildWallCorner(shaper, corners[corner - 1], corners[corner], corners[corner + 1], wall, foot);
      }
    }
    buildFrontEdge(shaper, tier, foot);
  });
  buildTierTops(shaper);
  buildSeenHouses(shaper);
  shaper.isPlain = quality !== "high";
  buildGuessedHouses(shaper, random, { high: 20, medium: 15, low: 8 }[quality]);
  buildCliff(shaper, { high: 2.2, medium: 3.2, low: 5.5 }[quality]);
  buildPillars(shaper, random, share, { high: 14, medium: 12, low: 9 }[quality]);
  buildLedge(shaper, { high: 3.6, medium: 6.4, low: 12 }[quality], { high: 26, medium: 17, low: 10 }[quality]);
  shaper.isPlain = quality === "low";
  const leaves = plantTrees(shaper, random, share);
  const far = createShaper(THREE, detail);
  buildMountains(far, random, quality);
  return { near: shaper.build(), far: far.build(), leaves };
}
