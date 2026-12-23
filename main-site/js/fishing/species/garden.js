// Fishing: our own animals of still, shallow water. A great crested newt, an
// axolotl, a neon tetra, a silver arowana, a zander, a rudd, a sailfin molly, a
// Boeseman's rainbowfish, a pleco, a guppy and a river lamprey, each wearing
// something of the Destiny 2 weapon it is named after.
//
// They are built with the tools of slim.js: every body is a loft along a spine
// with a painted skin, fins are thin sheets with rays, and small solid things
// share one mesh, as do the glowing ones.
//
// Along a body, 0 is the tail and 1 the nose. Round a body, angles are in
// degrees on each flank: -90 is the belly, 0 the middle of the side and 90
// the back.

import {
  addDome, addEelFin, addEyes, addPairedFins, addRidgeFin, addSheet, addSkinTubes, addTailFin, addTooth, addTube, assembleFish, chipAmount,
  drawGill, flopLongFish, frameAt, insideAmount, LEAF_LENGTHS, makeBody, makeFinColour, ringOutline, scaleRows, skinPoint, vectorToArray,
} from "./slim.js";

/* ------------------------------------------------------------------ */
/* Shared parts                                                         */
/* ------------------------------------------------------------------ */

const FULL_CIRCLE = Math.PI * 2;
const PLAIN_ROWS = [0, 0.55, 1];
const EDGED_ROWS = [0, 0.5, 0.84, 0.86, 1];

// How much of a scale's edge is at a place (0 to 1): curved edges that bow
// toward the tail, in `rows` rows of `columns` scales, every other row half a
// scale further on.
function scaleEdge(kit, place, columns, rows) {
  const row = ((place.degrees + 90) / 180) * rows;
  const rowIndex = Math.floor(row);
  const column = place.along * columns + (rowIndex % 2) * 0.5;
  const across = column - Math.floor(column) - 0.5;
  const upward = row - rowIndex - 0.5;
  const distance = Math.abs(across - (-0.4 + 1.5 * upward * upward));
  return 1 - kit.smoothStep(0.07, 0.2, distance);
}

// Round spots in staggered rows (0 to 1): `columns` along the whole body, one
// row every `rowDegrees`, each `radius` of its cell wide.
function roundSpots(kit, place, columns, rowDegrees, radius) {
  const row = (place.degrees + 180) / rowDegrees;
  const rowIndex = Math.floor(row);
  const column = place.along * columns + (rowIndex % 2) * 0.5;
  const distance = Math.hypot(column - Math.floor(column) - 0.5, row - rowIndex - 0.5);
  return 1 - kit.smoothStep(radius - 0.06, radius + 0.06, distance);
}

// The points of a line along both flanks at one height, for addSkinTubes().
function levelPath(kit, from, to, degrees, steps) {
  const path = [];
  for (let step = 0; step <= steps; step += 1) {
    path.push([kit.lerp(from, to, step / steps), degrees]);
  }
  return path;
}

// A crest's shape rows: `teeth` points with deep notches between them, rising
// from both ends to full height in the middle.
function crestShape(teeth) {
  const rows = [];
  const steps = teeth * 2;
  for (let step = 0; step <= steps; step += 1) {
    const unit = step / steps;
    let height = 0.45 + 0.55 * Math.sin(unit * Math.PI);
    if (step % 2 === 0) {
      height = height * 0.42;
    }
    rows.push([unit, height]);
  }
  return rows;
}

// The four legs of a newt or an axolotl. Each entry of `legs` is { along,
// degrees, back, out, toes }: where it leaves the body, how far the foot is
// behind (or, below 0, ahead of) that place and out from it. `down` is how low
// the feet stand.
function addLegs(THREE, kit, body, bucket, options) {
  for (const leg of options.legs) {
    for (const sign of [1, -1]) {
      const root = skinPoint(body, leg.along, leg.degrees, sign, 0.75);
      const knee = [root.x - leg.back * 0.35, root.y + 0.004, root.z + sign * leg.out * 0.62];
      const foot = [root.x - leg.back, options.down, root.z + sign * leg.out];
      addTube(THREE, kit, bucket, {
        points: [vectorToArray(root), knee, foot], thick: options.thick, thin: options.thick * 0.62, segments: 6, rings: 7, base: options.base, tip: options.tip,
      });
      for (let toe = 0; toe < leg.toes; toe += 1) {
        const turn = kit.lerp(-0.95, 0.95, toe / (leg.toes - 1));
        const direction = new THREE.Vector3(Math.sin(turn) + 0.25, -0.12, sign * Math.cos(turn));
        addTooth(THREE, bucket, new THREE.Vector3(foot[0], foot[1], foot[2]), direction, options.thick * 0.36, options.toeLength, options.toeColour);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Great crested newt                                                   */
/* ------------------------------------------------------------------ */

// Thistle and Newt: a male great crested newt in spring, black and warty with a
// jagged crest and a silver flash down its tail. Its orange belly is the orange
// of the scout rifle, whose dark vents are the blotches on it, and the rifle's
// orange stock wraps its shoulders.
function buildNewt(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, -0.012], [-0.32, 0.004], [-0.12, 0.0], [0.08, 0.002], [0.26, 0.012], [0.42, 0.018]],
    profile: [
      [0, 0.008, 0.008, 0.004], [0.12, 0.022, 0.022, 0.011], [0.34, 0.034, 0.034, 0.024], [0.46, 0.046, 0.046, 0.046], [0.62, 0.055, 0.056, 0.064],
      [0.75, 0.05, 0.05, 0.057], [0.82, 0.041, 0.041, 0.045], [0.89, 0.044, 0.038, 0.057], [0.95, 0.035, 0.028, 0.048], [1, 0.021, 0.018, 0.031],
    ],
    noseRound: 0.045, tailRound: 0.01,
  });
  const orange = new THREE.Color("#f07a22");
  const black = new THREE.Color("#15191a");
  const silver = new THREE.Color("#d3e6ee");
  const speck = new THREE.Color("#e6eef0");
  const wart = new THREE.Color("#1a2020");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 16, headFrom: 0.78, roughness: 0.5, metalness: 0.03,
    bend: { from: 0.12, swing: 0.17, wriggle: 0, isOnSide: false },
    detailAt(place, output) {
      const warts = kit.valueNoise(place.along * 95, place.degrees * 0.11 + place.sign * 9, parts.seed);
      output.lerp(wart, kit.smoothStep(0.6, 0.8, warts) * 0.65);
      // The orange belly, with black blotches of all sizes and a ragged edge.
      const ragged = kit.valueNoise(place.along * 30, place.sign * 7, parts.seed + 2) * 20;
      const onBelly = (1 - kit.smoothStep(-16 + ragged, -10 + ragged, place.degrees)) * kit.smoothStep(0.3, 0.36, place.along);
      const blotch = kit.valueNoise(place.along * 26, place.degrees * 0.06 + place.sign * 4, parts.seed + 6);
      output.lerp(orange, onBelly);
      output.lerp(black, onBelly * kit.smoothStep(0.57, 0.63, blotch));
      // Fine white specks along the lower side.
      const speckle = kit.valueNoise(place.along * 120, place.degrees * 0.2 + place.sign * 3, parts.seed + 9);
      output.lerp(speck, kit.smoothStep(0.74, 0.84, speckle) * insideAmount(kit, -24, 22, 6, place.degrees) * (1 - onBelly) * 0.85);
      // The silver flash of the tail.
      output.lerp(silver, insideAmount(kit, 0.03, 0.38, 0.02, place.along) * insideAmount(kit, -26, 22, 6, place.degrees) * 0.95);
      return 0;
    },
    drawDetails(pen) {
      // The rifle's orange stock over the shoulders, with its dark vents.
      pen.shape([[0.672, -8], [0.69, 58], [0.762, 58], [0.752, -8]], "#c9582c");
      pen.line([[0.672, -8], [0.69, 58]], 1.6, "#7a2f16");
      pen.line([[0.752, -8], [0.762, 58]], 1.6, "#f0a070");
      for (const along of [0.697, 0.714, 0.731]) {
        pen.line([[along, 14], [along + 0.007, 40]], 2.6, "#1a2322");
      }
      pen.line([[1, -8], [0.965, -10], [0.93, -8], [0.9, -14]], 1.8, "#060808");
    },
    addPieces(buckets) {
      const crest = makeFinColour(THREE, { base: "#3d5750", tip: "#7fa596", shade: 0.8 });
      const teeth = 13;
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.45, to: 0.88, height: 0.112, shape: crestShape(teeth), lean: 0.3, wave: 0.007, waves: 2, columns: teeth * 2, rows: PLAIN_ROWS, colourAt: crest,
      });
      const tailBase = new THREE.Color("#4d6a61");
      const tailOrange = new THREE.Color("#e8702a");
      addEelFin(body, buckets.fin, {
        topFrom: 0.425, bottomFrom: 0.36, height: 0.06, tipHeight: 0.55, wave: 0.004, topColumns: 22, bottomColumns: 18, rows: [0, 0.6, 1],
        colourAt(along, out, column, output) {
          output.copy(tailBase);
          if (column > 28) {
            output.lerp(tailOrange, 0.35 + out * 0.5);
          }
          if (column % 3 === 0) {
            output.multiplyScalar(0.68);
          }
        },
      });
      addLegs(THREE, kit, body, buckets.solid, {
        down: -0.082, thick: 0.0145, toeLength: 0.034, base: "#3a4443", tip: "#4e5957", toeColour: "#ee8330",
        legs: [{ along: 0.765, degrees: -30, back: -0.05, out: 0.082, toes: 4 }, { along: 0.46, degrees: -30, back: 0.05, out: 0.085, toes: 5 }],
      });
      addEyes(body, buckets, { along: 0.92, degrees: 38, radius: 0.0165, sunk: 0.22, iris: "#f4b93a", rim: "#0c0f10" });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Axolotl                                                              */
/* ------------------------------------------------------------------ */

// Equinoxolotl Tsu: an axolotl of the wild kind, in the fusion rifle's olive
// green with gold flecks, three pink feathery gills on each side of its wide
// head, and the rifle's red light burning in a dark slot on its flank.
function buildAxolotl(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, 0.004], [-0.3, 0.004], [-0.1, 0.0], [0.08, 0.0], [0.24, 0.0], [0.42, -0.004]],
    profile: [
      [0, 0.01, 0.01, 0.005], [0.14, 0.028, 0.028, 0.015], [0.34, 0.046, 0.046, 0.034], [0.5, 0.06, 0.06, 0.058], [0.64, 0.062, 0.062, 0.068],
      [0.74, 0.056, 0.055, 0.062], [0.82, 0.062, 0.055, 0.09], [0.89, 0.06, 0.05, 0.106], [0.95, 0.048, 0.041, 0.093], [1, 0.032, 0.03, 0.066],
    ],
    noseRound: 0.06, tailRound: 0.01,
  });
  const gold = new THREE.Color("#e3cc62");
  const dark = new THREE.Color("#353f1a");
  const blush = new THREE.Color("#e39a8e");
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 16, headFrom: 0.72, roughness: 0.32, metalness: 0.03,
    bend: { from: 0.1, swing: 0.17, wriggle: 0, isOnSide: false },
    detailAt(place, output) {
      const cloud = kit.valueNoise(place.along * 24, place.degrees * 0.04 + place.sign * 11, parts.seed);
      output.lerp(dark, kit.smoothStep(0.5, 0.75, cloud) * kit.smoothStep(-0.5, 0, place.vertical) * 0.7);
      const fleck = kit.valueNoise(place.along * 190, place.degrees * 0.3 + place.sign * 5, parts.seed + 3);
      output.lerp(gold, kit.smoothStep(0.76, 0.86, fleck) * kit.smoothStep(-0.5, 0, place.vertical));
      // A blush where the gills grow.
      output.lerp(blush, insideAmount(kit, 0.775, 0.82, 0.02, place.along) * insideAmount(kit, -30, 40, 14, place.degrees) * 0.7);
      return 0;
    },
    drawDetails(pen) {
      // The dark slot of the rifle's battery, with its red light.
      pen.shape([[0.5, 2], [0.515, 26], [0.655, 26], [0.64, 2]], "#1b2015");
      pen.line([[0.522, 14], [0.635, 14]], 5, "#ff3a26", "#ff3a26");
      pen.line([[0.53, 14], [0.627, 14]], 1.8, "#ffc9b4", "#ff8a6a");
      // The creases between the ribs.
      for (const along of [0.4, 0.435, 0.47]) {
        pen.line([[along, -40], [along + 0.006, 0], [along, 36]], 1.3, "#4a5522");
      }
      // The wide smile.
      pen.line([[1, -14], [0.965, -15], [0.93, -15], [0.905, -9], [0.892, 0]], 2.6, "#232b12");
      pen.line([[1, -22], [0.965, -23], [0.93, -23], [0.9, -18]], 1.6, "#d8c78a");
    },
    addPieces(buckets) {
      const base = new THREE.Color("#6d7a34");
      const tip = new THREE.Color("#b9bd72");
      addEelFin(body, buckets.fin, {
        topFrom: 0.72, bottomFrom: 0.38, height: 0.062, tipHeight: 0.7, wave: 0.005, topColumns: 30, bottomColumns: 18, rows: [0, 0.6, 1],
        colourAt(along, out, column, output) {
          output.copy(base).lerp(tip, out * 0.8);
          if (column % 4 === 1) {
            output.multiplyScalar(0.62);
          }
        },
      });
      addGills(THREE, kit, body, buckets);
      addLegs(THREE, kit, body, buckets.solid, {
        down: -0.095, thick: 0.017, toeLength: 0.036, base: "#76823a", tip: "#8d9750", toeColour: "#d9a07e",
        legs: [{ along: 0.7, degrees: -34, back: -0.035, out: 0.088, toes: 4 }, { along: 0.42, degrees: -30, back: 0.05, out: 0.085, toes: 5 }],
      });
      addEyes(body, buckets, { along: 0.925, degrees: 40, radius: 0.0155, sunk: 0.25, iris: "#e9c95a", rim: "#20260f" });
    },
  });
}

// The axolotl's six gills: a stalk each, with a soft fringe on both sides.
function addGills(THREE, kit, body, buckets) {
  const root = new THREE.Color("#e0566e");
  const fringe = new THREE.Color("#ffb3bd");
  const gills = [[0.812, 46, [-0.075, 0.13, 0.05]], [0.8, 22, [-0.115, 0.085, 0.085]], [0.79, -4, [-0.12, 0.025, 0.105]]];
  for (const gill of gills) {
    for (const sign of [1, -1]) {
      const start = skinPoint(body, gill[0], gill[1], sign, 0.85);
      const reach = new THREE.Vector3(gill[2][0], gill[2][1], gill[2][2] * sign);
      const outward = reach.clone().normalize();
      const across = new THREE.Vector3(outward.y, -outward.x, 0).normalize();
      // The stalk's place at `unit` (0 root, 1 tip): it curls up a little.
      const stalkAt = (unit) => {
        return start.clone().addScaledVector(reach, unit).add(new THREE.Vector3(-0.02 * unit * unit, 0.022 * unit * unit, 0));
      };
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(stalkAt(0)), vectorToArray(stalkAt(0.5)), vectorToArray(stalkAt(1))], thick: 0.0115, thin: 0.003, segments: 4, rings: 5, base: "#8c4a45", tip: "#e8677a",
      });
      // `out` runs from -1 to 1 over the two sides of the fringe.
      const pointAt = (unit, out, column) => {
        let width = 0.046 * Math.sin(kit.lerp(0.35, 2.9, unit));
        if (column % 2 === 1) {
          width = width * 0.5;
        }
        return stalkAt(unit).addScaledVector(across, width * out).addScaledVector(outward, Math.abs(out) * 0.016);
      };
      addSheet(THREE, buckets.fin, 16, [-1, 0, 1], pointAt, (unit, out, column, output) => {
        output.copy(root).lerp(fringe, Math.abs(out));
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Neon tetra                                                           */
/* ------------------------------------------------------------------ */

// Fortetra-15: a neon tetra with its glowing blue line and red tail half, and
// the submachine gun's dark green shell and chipped white blocks on its back.
function buildNeonTetra(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.33, 0.006], [-0.15, 0.004], [0.05, 0.0], [0.25, 0.0], [0.42, 0.004]],
    profile: [
      [0, 0.034, 0.034, 0.014], [0.1, 0.044, 0.046, 0.024], [0.35, 0.087, 0.09, 0.046], [0.6, 0.113, 0.118, 0.062], [0.78, 0.108, 0.108, 0.064],
      [0.9, 0.082, 0.078, 0.056], [0.96, 0.06, 0.054, 0.045], [1, 0.042, 0.036, 0.033],
    ],
    noseRound: 0.06, tailRound: 0.01,
  });
  const blue = new THREE.Color("#19d2ff");
  const paleBlue = new THREE.Color("#a6f6ff");
  const red = new THREE.Color("#ff1f35");
  const shell = new THREE.Color("#17483a");
  const white = new THREE.Color("#e9efe9");
  assembleFish(THREE, kit, parts, {
    body, stations: 28, rings: 18, headFrom: 0.7, roughness: 0.22, metalness: 0.12,
    bend: { from: 0.1, swing: 0.14, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      // The gun's green shell over the back.
      output.lerp(shell, kit.smoothStep(26, 32, place.degrees));
      const chips = chipAmount(kit, place, parts.seed, 0.2);
      output.lerp(white, chips * kit.smoothStep(32, 38, place.degrees) * 0.7);
      // The red half, from the middle of the belly to the tail.
      const redEdge = kit.lerp(0.6, 0.5, kit.smoothStep(-60, 0, place.degrees));
      const onRed = (1 - kit.smoothStep(redEdge - 0.03, redEdge, place.along)) * (1 - kit.smoothStep(1, 5, place.degrees));
      output.lerp(red, onRed);
      // The neon line, from the nose over the eye to the fin near the tail.
      const middle = kit.lerp(24, 15, kit.smoothStep(0.1, 0.6, place.along));
      const distance = Math.abs(place.degrees - middle);
      const onLine = kit.smoothStep(0.1, 0.15, place.along) * (1 - kit.smoothStep(9, 13, distance));
      output.lerp(blue, onLine);
      output.lerp(paleBlue, onLine * (1 - kit.smoothStep(0, 6, distance)) * 0.75);
      return onLine * 0.8;
    },
    drawDetails(pen) {
      // White blocks in a row, like letters stencilled on the shell.
      for (let block = 0; block < 5; block += 1) {
        const along = 0.42 + block * 0.05;
        pen.shape([[along, 46], [along + 0.006, 64], [along + 0.04, 64], [along + 0.034, 46]], "#e9efe9");
        pen.line([[along + 0.013, 55], [along + 0.026, 55]], 2, "#17483a");
      }
      drawGill(pen, 0.775, 0.02, -58, 4, "#5e7f86", "#f4fbfb");
      pen.line([[1, -6], [0.975, -14], [0.955, -24]], 2, "#2b3b3a");
    },
    addPieces(buckets) {
      const clear = makeFinColour(THREE, { base: "#9fc9cc", tip: "#dcf3f2", shade: 0.8 });
      const redRoot = makeFinColour(THREE, { base: "#f2394a", tip: "#e6f1f0", shade: 0.82 });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.46, to: 0.6, height: 0.13, shape: [[0, 0.45], [0.5, 0.75], [0.9, 1], [1, 0.55]], lean: 0.55, wave: 0, waves: 0, columns: 10, rows: PLAIN_ROWS, colourAt: clear,
      });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.14, to: 0.19, height: 0.036, shape: [[0, 0.7], [0.5, 1], [1, 0.4]], lean: 0.9, wave: 0, waves: 0, columns: 4, rows: PLAIN_ROWS, colourAt: clear,
      });
      addRidgeFin(body, buckets.fin, {
        side: "bottom", from: 0.12, to: 0.42, height: 0.1, shape: [[0, 0.35], [0.5, 0.5], [0.9, 1], [1, 0.5]], lean: 0.45, wave: 0, waves: 0, columns: 14, rows: PLAIN_ROWS, colourAt: redRoot,
      });
      addTailFin(body, buckets.fin, {
        start: 0.02, lengths: [[0, 0.19], [0.1, 0.195], [0.3, 0.14], [0.5, 0.095], [0.7, 0.14], [0.9, 0.195], [1, 0.19]], spread: 0.66, cup: 0, columns: 18, rows: PLAIN_ROWS, colourAt: redRoot,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.72, degrees: -42, outward: [0.8, -0.35, 0.45], across: [0.2, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.11), spread: 0.36, root: 0.01, cup: 0.004, columns: 7, rows: PLAIN_ROWS, colourAt: clear,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.54, degrees: -72, outward: [0.7, -0.65, 0.25], across: [0.6, 0.6, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.09), spread: 0.36, root: 0.01, cup: 0.003, columns: 6, rows: PLAIN_ROWS, colourAt: clear,
      });
      addEyes(body, buckets, { along: 0.9, degrees: 14, radius: 0.037, sunk: 0.42, iris: "#7fe6ff", rim: "#16302c" });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Silver arowana                                                       */
/* ------------------------------------------------------------------ */

// Sorrowana MG2: a silver arowana, long and flat with its drawbridge mouth and
// two chin whiskers, in the submachine gun's steel blue, with the gun's round
// blue dial glowing on the gill cover and its small purple light behind it.
function buildArowana(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.45, 0.03], [-0.25, 0.022], [0, 0.018], [0.25, 0.018], [0.47, 0.022]],
    profile: [
      [0, 0.02, 0.02, 0.009], [0.1, 0.032, 0.034, 0.015], [0.3, 0.056, 0.078, 0.028], [0.55, 0.064, 0.112, 0.036], [0.76, 0.063, 0.118, 0.039],
      [0.86, 0.059, 0.098, 0.037], [0.92, 0.055, 0.062, 0.033], [0.97, 0.051, 0.012, 0.028], [1, 0.047, 0.002, 0.023],
    ],
    noseRound: 0.022, tailRound: 0.01,
  });
  const steel = new THREE.Color("#4f6b8c");
  const pink = new THREE.Color("#d79bb0");
  const shine = new THREE.Color("#ffffff");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 16, headFrom: 0.72, roughness: 0.2, metalness: 0.18,
    bend: { from: 0.18, swing: 0.17, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      // Five rows of very large scales, steel blue at the edge with a pink sheen.
      const onScales = 1 - kit.smoothStep(0.76, 0.78, place.along);
      const edge = scaleEdge(kit, place, 17, 5);
      const glare = kit.valueNoise(place.along * 9, place.degrees * 0.02, parts.seed);
      output.lerp(shine, onScales * insideAmount(kit, -40, 30, 20, place.degrees) * glare * 0.6);
      output.lerp(pink, onScales * kit.smoothStep(-70, -30, place.degrees) * (1 - kit.smoothStep(10, 50, place.degrees)) * 0.28);
      output.lerp(steel, edge * onScales * 0.85);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.785, 0.03, -76, 58, "#2c3f58", "#f2f7fb");
      // The gun's dial on the gill cover, and its purple light.
      pen.shape(ringOutline(0.812, -14, 0.0225, 21, 20), "#1a2430");
      pen.shape(ringOutline(0.812, -14, 0.0165, 15.5, 20), "#1f8dff", "#1467d8");
      pen.shape(ringOutline(0.816, -10, 0.006, 5.5, 12), "#bfe6ff", "#8fc8ff");
      pen.line([[0.68, 12], [0.735, 12]], 4, "#1a2430");
      pen.line([[0.688, 12], [0.727, 12]], 2, "#c07bff", "#9a4dff");
      // The steep mouth, from the chin up to the tip of the nose.
      pen.line([[0.999, 34], [0.975, 8], [0.95, -14], [0.92, -34], [0.9, -44]], 3, "#24344a");
      pen.line([[0.985, 34], [0.96, 8], [0.935, -12], [0.905, -30]], 1.5, "#f4f8fb");
    },
    addPieces(buckets) {
      const finColour = makeFinColour(THREE, { base: "#5c7796", tip: "#8fa9c4", edge: "#d79bb0", shade: 0.74 });
      const long = [[0, 0.95], [0.2, 1], [0.6, 0.8], [0.9, 0.62], [1, 0.2]];
      addRidgeFin(body, buckets.fin, { side: "top", from: 0.03, to: 0.42, height: 0.062, shape: long, lean: 0.55, wave: 0.004, waves: 2, columns: 26, rows: EDGED_ROWS, colourAt: finColour });
      addRidgeFin(body, buckets.fin, { side: "bottom", from: 0.03, to: 0.5, height: 0.072, shape: long, lean: 0.55, wave: 0.004, waves: 2, columns: 30, rows: EDGED_ROWS, colourAt: finColour });
      addTailFin(body, buckets.fin, {
        start: 0.014, lengths: [[0, 0.07], [0.25, 0.09], [0.5, 0.096], [0.75, 0.09], [1, 0.07]], spread: 0.62, cup: 0, columns: 14, rows: EDGED_ROWS, colourAt: finColour,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.755, degrees: -56, outward: [0.9, -0.42, 0.3], across: [0.35, 0.8, 0.2], lengths: [[0, 0.09], [0.4, 0.15], [0.75, 0.215], [1, 0.2]], spread: 0.24, root: 0.012, cup: 0.008, columns: 9, rows: EDGED_ROWS, colourAt: finColour,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.53, degrees: -80, outward: [0.9, -0.5, 0.15], across: [0.5, 0.7, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.1), spread: 0.2, root: 0.007, cup: 0.003, columns: 5, rows: PLAIN_ROWS, colourAt: finColour,
      });
      addEyes(body, buckets, { along: 0.925, degrees: 34, radius: 0.0215, sunk: 0.4, iris: "#eef0e2", rim: "#22324a" });
      for (const sign of [1, -1]) {
        const chin = skinPoint(body, 0.992, 6, sign, 0.8);
        addTube(THREE, kit, buckets.solid, {
          points: [vectorToArray(chin), [chin.x + 0.04, chin.y - 0.004, chin.z + sign * 0.012], [chin.x + 0.078, chin.y + 0.03, chin.z + sign * 0.024]],
          thick: 0.0062, thin: 0.002, segments: 6, rings: 5, base: "#7e97b4", tip: "#d7e4ef",
        });
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Zander                                                               */
/* ------------------------------------------------------------------ */

// Cadenzander-11: a zander with dark bars like piano keys, glassy eyes and
// fangs. The pulse rifle's pale blue cover lies along its back, and the round
// holes of its muzzle are the rows of dots on the fins.
function buildZander(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.37, 0.008], [-0.2, 0.01], [0, 0.004], [0.2, 0.0], [0.36, -0.002], [0.49, -0.01]],
    profile: [
      [0, 0.026, 0.026, 0.013], [0.1, 0.031, 0.031, 0.02], [0.32, 0.057, 0.056, 0.04], [0.56, 0.08, 0.074, 0.056], [0.72, 0.08, 0.072, 0.058],
      [0.83, 0.066, 0.058, 0.052], [0.91, 0.045, 0.041, 0.041], [0.97, 0.027, 0.026, 0.028], [1, 0.018, 0.019, 0.02],
    ],
    noseRound: 0.03, tailRound: 0.01,
  });
  const key = new THREE.Color("#262d33");
  const cover = new THREE.Color("#9db9d4");
  const coverShade = new THREE.Color("#7d9ab7");
  const gleam = new THREE.Color("#ffffff");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 16, headFrom: 0.7, roughness: 0.28, metalness: 0.1,
    bend: { from: 0.12, swing: 0.16, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      // Eleven bars, long and short by turns like the black keys of a piano.
      const step = (place.along - 0.06) / 0.061;
      const nearest = Math.round(step);
      let low = -30;
      if (nearest % 2 !== 0) {
        low = -4;
      }
      if (nearest >= 0 && nearest <= 10) {
        output.lerp(key, (1 - kit.smoothStep(0.24, 0.32, Math.abs(step - nearest))) * kit.smoothStep(low - 5, low + 5, place.degrees) * 0.85);
      }
      const edge = scaleEdge(kit, place, 62, 18);
      output.lerp(key, edge * (1 - kit.smoothStep(0.68, 0.7, place.along)) * 0.12);
      // The rifle's smooth cover along the back.
      const onCover = insideAmount(kit, 0.335, 0.79, 0.003, place.along) * kit.smoothStep(47, 50, place.degrees);
      output.lerp(coverShade, onCover);
      output.lerp(cover, onCover * kit.smoothStep(53, 60, place.degrees));
      output.lerp(gleam, onCover * insideAmount(kit, 60, 68, 2, place.degrees) * 0.45);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.752, 0.024, -66, 42, "#22292e", "#e2e6dc");
      pen.line([[0.335, 48], [0.79, 48]], 2, "#39444d");
      for (const along of [0.36, 0.765]) {
        pen.shape(ringOutline(along, 55, 0.005, 4, 10), "#39444d");
      }
      pen.line([[0.999, -10], [0.96, -16], [0.92, -22], [0.88, -32]], 2.8, "#1d2225");
    },
    addPieces(buckets) {
      addZanderFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.885, degrees: 34, radius: 0.0235, sunk: 0.4, iris: "#dff1f2", rim: "#20272b" });
      const downward = new THREE.Vector3(0.05, -1, 0);
      const upward = new THREE.Vector3(0.05, 1, 0);
      for (const sign of [1, -1]) {
        addTooth(THREE, buckets.solid, skinPoint(body, 0.982, -12, sign, 0.98), downward, 0.0048, 0.028, "#ffffff");
        addTooth(THREE, buckets.solid, skinPoint(body, 0.945, -18, sign, 1), downward, 0.0036, 0.017, "#ffffff");
        addTooth(THREE, buckets.solid, skinPoint(body, 0.962, -24, sign, 1), upward, 0.0036, 0.02, "#ffffff");
      }
    },
  });
}

// The zander's fins. The two on the back and the tail carry rows of dark dots:
// every other row across the fin is dotted between the rays.
function addZanderFins(THREE, kit, body, buckets) {
  const rows = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 1];
  const skin = new THREE.Color("#c3cbbd");
  const dot = new THREE.Color("#1c2226");
  const dotted = (unit, out, column, output) => {
    output.copy(skin);
    const row = rows.indexOf(out);
    if (row % 2 === 1 && column % 2 === 1) {
      output.copy(dot);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.43, to: 0.69, height: 0.095, shape: [[0, 0.3], [0.3, 0.72], [0.65, 1], [0.9, 0.86], [1, 0.45]], lean: 0.35, wave: 0, waves: 0, columns: 22, rows, colourAt: dotted,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.15, to: 0.39, height: 0.078, shape: [[0, 0.4], [0.5, 0.66], [0.9, 1], [1, 0.6]], lean: 0.45, wave: 0, waves: 0, columns: 18, rows, colourAt: dotted,
  });
  addTailFin(body, buckets.fin, {
    start: 0.014, lengths: [[0, 0.165], [0.1, 0.175], [0.3, 0.148], [0.5, 0.118], [0.7, 0.148], [0.9, 0.175], [1, 0.165]], spread: 0.62, cup: 0, columns: 18, rows, colourAt: dotted,
  });
  const plain = makeFinColour(THREE, { base: "#b4bba6", tip: "#e2dcc0", shade: 0.8 });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.18, to: 0.32, height: 0.072, shape: [[0, 0.45], [0.5, 0.75], [0.9, 1], [1, 0.5]], lean: 0.45, wave: 0, waves: 0, columns: 10, rows: PLAIN_ROWS, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.71, degrees: -34, outward: [0.85, -0.2, 0.45], across: [0.15, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.1), spread: 0.42, root: 0.012, cup: 0.005, columns: 8, rows: PLAIN_ROWS, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.655, degrees: -72, outward: [0.75, -0.6, 0.3], across: [0.45, 0.7, 0.2], lengths: scaleRows(LEAF_LENGTHS, 0.092), spread: 0.36, root: 0.01, cup: 0.003, columns: 6, rows: PLAIN_ROWS, colourAt: plain,
  });
}

/* ------------------------------------------------------------------ */
/* Rudd                                                                 */
/* ------------------------------------------------------------------ */

// Rudderic-C: a deep golden rudd with blood-red fins and an upturned mouth. The
// sidearm's slide lies over its back, worn white in front and orange with
// grooves behind, and the gun's round patch of dots is on its gill cover.
function buildRudd(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.33, 0.008], [-0.15, 0.004], [0.05, 0.0], [0.25, 0.0], [0.44, 0.012]],
    profile: [
      [0, 0.036, 0.036, 0.013], [0.1, 0.046, 0.05, 0.022], [0.32, 0.1, 0.106, 0.043], [0.56, 0.138, 0.137, 0.058], [0.72, 0.128, 0.122, 0.06],
      [0.85, 0.09, 0.087, 0.053], [0.94, 0.054, 0.052, 0.04], [1, 0.032, 0.03, 0.026],
    ],
    noseRound: 0.04, tailRound: 0.01,
  });
  const bronze = new THREE.Color("#8d5f12");
  const shine = new THREE.Color("#fff0a8");
  const orange = new THREE.Color("#f28a1c");
  const white = new THREE.Color("#eef0e6");
  const metal = new THREE.Color("#4b5a55");
  const green = new THREE.Color("#24503f");
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 18, headFrom: 0.72, roughness: 0.25, metalness: 0.16,
    bend: { from: 0.1, swing: 0.15, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      const onScales = 1 - kit.smoothStep(0.77, 0.785, place.along);
      output.lerp(shine, insideAmount(kit, -20, 24, 16, place.degrees) * 0.45);
      output.lerp(bronze, scaleEdge(kit, place, 32, 13) * onScales * 0.6);
      // The slide over the back: white ahead of a slanting line, orange behind.
      const onSlide = insideAmount(kit, 0.16, 0.79, 0.003, place.along) * kit.smoothStep(40, 42, place.degrees);
      const slant = 0.505 + (place.degrees - 40) * 0.0011;
      output.lerp(orange, onSlide * (1 - kit.smoothStep(slant - 0.002, slant + 0.002, place.along)));
      output.lerp(white, onSlide * kit.smoothStep(slant - 0.002, slant + 0.002, place.along));
      output.lerp(metal, onSlide * chipAmount(kit, place, parts.seed, 0.22) * 0.85);
      output.lerp(green, insideAmount(kit, 0.16, 0.79, 0.003, place.along) * insideAmount(kit, 36, 40, 1, place.degrees));
      return 0;
    },
    drawDetails(pen) {
      for (let groove = 0; groove < 6; groove += 1) {
        const along = 0.2 + groove * 0.032;
        pen.line([[along, 50], [along + 0.012, 68]], 2.6, "#8a3f08");
      }
      drawGill(pen, 0.782, 0.026, -66, 38, "#5c3d0a", "#fff3c0");
      // The gun's patch of dots.
      for (let ring = 0; ring < 3; ring += 1) {
        const dots = Math.max(ring * 6, 1);
        for (let dot = 0; dot < dots; dot += 1) {
          const angle = (dot / dots) * FULL_CIRCLE;
          pen.shape(ringOutline(0.812 + Math.cos(angle) * ring * 0.0075, -20 + Math.sin(angle) * ring * 6, 0.0026, 2.1, 8), "#24503f");
        }
      }
      pen.line([[0.999, 30], [0.98, 8], [0.962, -8], [0.945, -20]], 2.4, "#54380a");
    },
    addPieces(buckets) {
      const red = makeFinColour(THREE, { base: "#d8341c", tip: "#ff4a26", shade: 0.7 });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.32, to: 0.48, height: 0.125, shape: [[0, 0.4], [0.5, 0.68], [0.88, 1], [1, 0.5]], lean: 0.5, wave: 0, waves: 0, columns: 12, rows: PLAIN_ROWS, colourAt: red,
      });
      addRidgeFin(body, buckets.fin, {
        side: "bottom", from: 0.14, to: 0.36, height: 0.105, shape: [[0, 0.4], [0.5, 0.58], [0.88, 1], [1, 0.5]], lean: 0.45, wave: 0, waves: 0, columns: 14, rows: PLAIN_ROWS, colourAt: red,
      });
      addTailFin(body, buckets.fin, {
        start: 0.02, lengths: [[0, 0.2], [0.1, 0.208], [0.3, 0.145], [0.5, 0.095], [0.7, 0.145], [0.9, 0.208], [1, 0.2]], spread: 0.7, cup: 0, columns: 20, rows: PLAIN_ROWS, colourAt: red,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.74, degrees: -48, outward: [0.85, -0.3, 0.4], across: [0.2, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.12), spread: 0.38, root: 0.012, cup: 0.005, columns: 8, rows: PLAIN_ROWS, colourAt: red,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.54, degrees: -76, outward: [0.7, -0.65, 0.25], across: [0.6, 0.6, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.115), spread: 0.4, root: 0.012, cup: 0.004, columns: 8, rows: PLAIN_ROWS, colourAt: red,
      });
      addEyes(body, buckets, { along: 0.9, degrees: 22, radius: 0.0255, sunk: 0.4, iris: "#ffb02a", rim: "#6b2a0c" });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Sailfin molly                                                        */
/* ------------------------------------------------------------------ */

// Harmolly-21: a sailfin molly with its huge dotted sail up. Its silver-green
// shell, worn at the edges, and the orange blocks and edges are the submachine
// gun's, and the gun's dark frame runs along its back and tail root.
function buildMolly(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.27, 0.0], [-0.1, 0.0], [0.08, -0.004], [0.26, -0.004], [0.42, 0.012]],
    profile: [
      [0, 0.055, 0.055, 0.015], [0.15, 0.062, 0.064, 0.026], [0.4, 0.088, 0.096, 0.046], [0.62, 0.1, 0.112, 0.058], [0.78, 0.088, 0.096, 0.057],
      [0.9, 0.056, 0.066, 0.046], [0.96, 0.036, 0.046, 0.036], [1, 0.024, 0.03, 0.028],
    ],
    noseRound: 0.04, tailRound: 0.01,
  });
  const frame = new THREE.Color("#1d2a26");
  const shine = new THREE.Color("#ffffff");
  const teal = new THREE.Color("#4fa39c");
  const orange = new THREE.Color("#ea6a24");
  assembleFish(THREE, kit, parts, {
    body, stations: 28, rings: 18, headFrom: 0.72, roughness: 0.28, metalness: 0.12,
    bend: { from: 0.1, swing: 0.13, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      output.lerp(shine, insideAmount(kit, -34, 12, 16, place.degrees) * 0.5);
      output.lerp(teal, insideAmount(kit, 0.1, 0.7, 0.05, place.along) * insideAmount(kit, 4, 40, 10, place.degrees) * 0.3);
      // The dark frame over the back.
      output.lerp(frame, kit.smoothStep(56, 60, place.degrees));
      output.lerp(frame, chipAmount(kit, place, parts.seed, 0.16) * kit.smoothStep(-20, 0, place.degrees) * 0.5);
      // A warm throat, as a courting male has.
      output.lerp(orange, insideAmount(kit, 0.74, 0.93, 0.03, place.along) * (1 - kit.smoothStep(-58, -36, place.degrees)) * 0.85);
      return 0;
    },
    drawDetails(pen) {
      // Rows of dark dots along the flank, one to each scale.
      for (let row = 0; row < 5; row += 1) {
        for (let dot = 0; dot < 13; dot += 1) {
          const along = 0.1 + dot * 0.047 + (row % 2) * 0.0235;
          pen.shape(ringOutline(along, -24 + row * 16, 0.0062, 3.6, 8), "#33524b");
        }
      }
      // Orange blocks in a row, like letters stencilled on the shell.
      for (let block = 0; block < 4; block += 1) {
        const along = 0.53 + block * 0.05;
        pen.shape([[along, -16], [along + 0.005, 6], [along + 0.041, 6], [along + 0.036, -16]], "#ea6a24");
        pen.line([[along + 0.014, -5], [along + 0.027, -5]], 2.2, "#dfe8df");
      }
      drawGill(pen, 0.785, 0.024, -64, 40, "#3c5650", "#f7faf6");
      pen.line([[0.998, 24], [0.985, 4], [0.97, -10]], 2.2, "#24332f");
    },
    addPieces(buckets) {
      addMollyFins(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.905, degrees: 22, radius: 0.027, sunk: 0.4, iris: "#dfe9e2", rim: "#1d2a26" });
    },
  });
}

// The molly's sail and tail: pale green-blue with rows of dark dots and an
// orange edge; and its small lower fins.
function addMollyFins(THREE, body, buckets) {
  const rows = [0, 0.13, 0.26, 0.39, 0.52, 0.65, 0.78, 0.86, 1];
  const near = new THREE.Color("#9fc6bb");
  const far = new THREE.Color("#63c0c4");
  const dot = new THREE.Color("#1d2a2c");
  const edge = new THREE.Color("#ff7a26");
  const sailColour = (unit, out, column, output) => {
    output.copy(near).lerp(far, out);
    const row = rows.indexOf(out);
    if (row % 2 === 1 && column % 2 === 1) {
      output.copy(dot);
    }
    if (out > 0.85) {
      output.copy(edge);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.27, to: 0.78, height: 0.235, shape: [[0, 0.72], [0.12, 0.95], [0.4, 1], [0.75, 0.92], [0.93, 0.72], [1, 0.4]], lean: 0.32, wave: 0.006, waves: 1.5, columns: 30, rows, colourAt: sailColour,
  });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.17], [0.2, 0.195], [0.5, 0.205], [0.8, 0.195], [1, 0.17]], spread: 0.72, cup: 0.004, columns: 20, rows, colourAt: sailColour,
  });
  const plain = makeFinColour(THREE, { base: "#a9c4b8", tip: "#e6a06a", shade: 0.8 });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.42, to: 0.49, height: 0.085, shape: [[0, 0.7], [0.5, 1], [1, 0.5]], lean: 0.9, wave: 0, waves: 0, columns: 5, rows: PLAIN_ROWS, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.73, degrees: -24, outward: [0.8, -0.2, 0.5], across: [0.15, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.11), spread: 0.45, root: 0.012, cup: 0.005, columns: 8, rows: PLAIN_ROWS, colourAt: plain,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.6, degrees: -78, outward: [0.8, -0.6, 0.2], across: [0.6, 0.6, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.09), spread: 0.26, root: 0.008, cup: 0.002, columns: 5, rows: PLAIN_ROWS, colourAt: plain,
  });
}

/* ------------------------------------------------------------------ */
/* Boeseman's rainbowfish                                               */
/* ------------------------------------------------------------------ */

// Refrainbowfish-23: a Boeseman's rainbowfish, steel blue in front and orange
// behind. The auto rifle's long cover sweeps over its back, sage green with a
// bright yellow edge that runs down to the nose.
function buildRainbowfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.33, 0.0], [-0.15, 0.0], [0.05, 0.0], [0.25, 0.0], [0.45, -0.004]],
    profile: [
      [0, 0.036, 0.036, 0.012], [0.1, 0.05, 0.052, 0.021], [0.3, 0.112, 0.115, 0.039], [0.52, 0.146, 0.147, 0.052], [0.68, 0.133, 0.132, 0.054],
      [0.81, 0.09, 0.095, 0.049], [0.91, 0.048, 0.055, 0.037], [1, 0.02, 0.024, 0.02],
    ],
    noseRound: 0.032, tailRound: 0.01,
  });
  const blue = new THREE.Color("#3a63c8");
  const deepBlue = new THREE.Color("#1c2f7c");
  const orange = new THREE.Color("#ff7a12");
  const gold = new THREE.Color("#ffc23a");
  const sage = new THREE.Color("#b9c2a4");
  const yellow = new THREE.Color("#e9dc3c");
  const wood = new THREE.Color("#6a4a33");
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 18, headFrom: 0.74, roughness: 0.22, metalness: 0.16,
    bend: { from: 0.1, swing: 0.15, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      // Blue to orange, with the two colours reaching into each other as bars.
      const bars = Math.sin(place.along * 105) * 0.055;
      const front = kit.smoothStep(0.47, 0.57, place.along + bars);
      output.copy(orange).lerp(gold, insideAmount(kit, -30, 20, 14, place.degrees) * 0.55);
      output.lerp(blue, front);
      output.lerp(deepBlue, front * kit.smoothStep(0.5, 1, Math.sin(place.along * 105 + 2.2) * 0.5 + 0.5) * 0.45);
      output.lerp(gold, insideAmount(kit, 0.4, 0.56, 0.05, place.along) * insideAmount(kit, -60, 40, 14, place.degrees) * (1 - front) * 0.6);
      output.lerp(wood, scaleEdge(kit, place, 30, 12) * (1 - kit.smoothStep(0.77, 0.785, place.along)) * 0.4);
      // The rifle's cover, its lower edge falling toward the head.
      const edge = kit.lerp(62, 30, kit.smoothStep(0.36, 0.9, place.along));
      const onCover = insideAmount(kit, 0.34, 0.955, 0.004, place.along) * kit.smoothStep(edge - 1, edge + 1, place.degrees);
      output.lerp(yellow, onCover);
      output.lerp(sage, onCover * kit.smoothStep(edge + 9, edge + 11, place.degrees));
      output.lerp(wood, onCover * chipAmount(kit, place, parts.seed, 0.14) * 0.8);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.79, 0.024, -64, 28, "#142052", "#a9c2ff");
      pen.shape(ringOutline(0.815, -4, 0.013, 9, 12), "#ffb02a");
      pen.line([[0.52, 78], [0.66, 78]], 3, "#3f2c20");
      pen.line([[0.999, 0], [0.98, -8], [0.965, -18]], 2.2, "#101a44");
    },
    addPieces(buckets) {
      const finColour = makeFinColour(THREE, { base: "#ff7d16", tip: "#ffa52e", edge: "#fff3c4", shade: 0.75 });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.525, to: 0.62, height: 0.1, shape: [[0, 0.4], [0.5, 0.8], [0.85, 1], [1, 0.5]], lean: 0.7, wave: 0, waves: 0, columns: 8, rows: EDGED_ROWS, colourAt: finColour,
      });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.13, to: 0.49, height: 0.105, shape: [[0, 0.75], [0.25, 0.8], [0.7, 0.9], [0.94, 1], [1, 0.5]], lean: 0.6, wave: 0, waves: 0, columns: 20, rows: EDGED_ROWS, colourAt: finColour,
      });
      addRidgeFin(body, buckets.fin, {
        side: "bottom", from: 0.12, to: 0.58, height: 0.1, shape: [[0, 0.8], [0.25, 0.82], [0.7, 0.9], [0.94, 0.95], [1, 0.45]], lean: 0.6, wave: 0, waves: 0, columns: 24, rows: EDGED_ROWS, colourAt: finColour,
      });
      addTailFin(body, buckets.fin, {
        start: 0.02, lengths: [[0, 0.175], [0.1, 0.18], [0.3, 0.135], [0.5, 0.1], [0.7, 0.135], [0.9, 0.18], [1, 0.175]], spread: 0.6, cup: 0, columns: 16, rows: EDGED_ROWS, colourAt: finColour,
      });
      const clear = makeFinColour(THREE, { base: "#7f9fe0", tip: "#cfe0ff", shade: 0.8 });
      addPairedFins(body, buckets.fin, {
        along: 0.755, degrees: -20, outward: [0.85, -0.15, 0.45], across: [0.15, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.1), spread: 0.36, root: 0.01, cup: 0.005, columns: 7, rows: PLAIN_ROWS, colourAt: clear,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.635, degrees: -78, outward: [0.8, -0.55, 0.2], across: [0.5, 0.7, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.09), spread: 0.26, root: 0.008, cup: 0.003, columns: 5, rows: PLAIN_ROWS, colourAt: finColour,
      });
      addEyes(body, buckets, { along: 0.895, degrees: 16, radius: 0.0275, sunk: 0.4, iris: "#f3f0d2", rim: "#142052" });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Pleco                                                                */
/* ------------------------------------------------------------------ */

// Plecosto-48: a plecostomus, broad and armoured with a flat belly, a sucker
// mouth and a tall sail. Its plates are the hand cannon's dark green shell, with
// the gun's slanting white band across them and dark holes for its spots.
function buildPleco(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.33, 0.012], [-0.15, 0.004], [0.05, 0.0], [0.25, 0.0], [0.44, -0.014]],
    profile: [
      [0, 0.03, 0.024, 0.017, 0.9], [0.12, 0.034, 0.026, 0.028, 0.85], [0.35, 0.061, 0.036, 0.058, 0.8], [0.58, 0.094, 0.042, 0.09, 0.8], [0.74, 0.102, 0.043, 0.108, 0.85],
      [0.86, 0.085, 0.04, 0.106, 0.9], [0.94, 0.056, 0.034, 0.084, 0.95], [1, 0.028, 0.024, 0.052, 1],
    ],
    noseRound: 0.07, tailRound: 0.01,
  });
  const white = new THREE.Color("#e3e8e2");
  const seam = new THREE.Color("#0e2a23");
  const spot = new THREE.Color("#0c1f1a");
  const metal = new THREE.Color("#8b9a94");
  const ridge = new THREE.Color("#4d9680");
  assembleFish(THREE, kit, parts, {
    body, stations: 32, rings: 18, headFrom: 0.7, roughness: 0.42, metalness: 0.14,
    bend: { from: 0.08, swing: 0.15, wriggle: 0, isOnSide: false },
    detailAt(place, output) {
      const onPlates = kit.smoothStep(-32, -26, place.degrees);
      const onTail = 1 - kit.smoothStep(0.7, 0.715, place.along);
      // Rows of overlapping plates, each with a pale ridge along its middle.
      const row = (place.degrees + 26) / 27;
      const nearRidge = 1 - kit.smoothStep(0.03, 0.1, Math.abs(row - Math.floor(row) - 0.5));
      output.lerp(ridge, nearRidge * onPlates * onTail * 0.55);
      output.lerp(seam, scaleEdge(kit, { along: place.along, degrees: place.degrees - 1 }, 26, 6.67) * onPlates * onTail * 0.75);
      // Dark round spots, smaller on the head.
      const onHead = kit.smoothStep(0.7, 0.715, place.along);
      output.lerp(spot, roundSpots(kit, place, 30, 21, 0.3) * (1 - onHead) * onPlates * 0.9);
      output.lerp(spot, roundSpots(kit, place, 52, 14, 0.3) * onHead * onPlates * 0.9);
      output.lerp(metal, chipAmount(kit, place, parts.seed + 4, 0.1) * onPlates * 0.8);
      // The white band that slants across the shell, clean of spots.
      const slant = place.along - (place.degrees - 20) * 0.0012;
      const onBand = Math.max(insideAmount(kit, 0.5, 0.605, 0.002, slant), insideAmount(kit, 0.46, 0.477, 0.002, slant));
      output.lerp(white, onPlates * onBand);
      output.lerp(metal, onPlates * onBand * scaleEdge(kit, { along: place.along, degrees: place.degrees - 1 }, 26, 6.67) * 0.6);
      return 0;
    },
    drawDetails(pen) {
      drawGill(pen, 0.77, 0.022, -28, 30, "#0b1f19", "#5fae96");
      pen.shape(ringOutline(0.967, 34, 0.005, 5, 10), "#071511");
    },
    addPieces(buckets) {
      addPlecoFins(THREE, body, buckets);
      addSuckerMouth(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.862, degrees: 52, radius: 0.017, sunk: 0.15, iris: "#e8b23a", rim: "#0d241d" });
    },
  });
}

// The pleco's fins: a tall sail, a small spike behind it, a big tail longer
// below than above, and broad side fins held out like wings. All are dark
// green with rows of darker spots.
function addPlecoFins(THREE, body, buckets) {
  const rows = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const base = new THREE.Color("#2f7360");
  const pale = new THREE.Color("#7fb8a2");
  const spot = new THREE.Color("#0f2a22");
  const spotted = (unit, out, column, output) => {
    output.copy(base).lerp(pale, out * 0.75);
    const row = rows.indexOf(out);
    if ((column + row * 2) % 4 === 1) {
      output.copy(spot);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.44, to: 0.69, height: 0.2, shape: [[0, 0.42], [0.4, 0.7], [0.8, 1], [0.95, 0.95], [1, 0.6]], lean: 0.5, wave: 0.004, waves: 1, columns: 18, rows, colourAt: spotted,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.16, to: 0.22, height: 0.055, shape: [[0, 0.6], [0.7, 1], [1, 0.4]], lean: 0.8, wave: 0, waves: 0, columns: 4, rows: PLAIN_ROWS, colourAt: spotted,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.2, to: 0.27, height: 0.055, shape: [[0, 0.7], [0.6, 1], [1, 0.5]], lean: 0.8, wave: 0, waves: 0, columns: 4, rows: PLAIN_ROWS, colourAt: spotted,
  });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.225], [0.12, 0.215], [0.35, 0.15], [0.55, 0.13], [0.8, 0.165], [1, 0.19]], spread: 0.62, cup: 0, columns: 18, rows, colourAt: spotted,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.745, degrees: -24, outward: [0.65, -0.08, 0.75], across: [-0.75, 0.1, 0.6], lengths: [[0, 0.11], [0.4, 0.15], [0.8, 0.18], [1, 0.172]], spread: 0.42, root: 0.018, cup: 0.008, columns: 11, rows, colourAt: spotted,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.5, degrees: -30, outward: [0.7, -0.1, 0.65], across: [-0.7, 0.1, 0.65], lengths: [[0, 0.08], [0.5, 0.11], [1, 0.115]], spread: 0.4, root: 0.012, cup: 0.005, columns: 7, rows: PLAIN_ROWS, colourAt: spotted,
  });
}

// The pleco's round sucker mouth under the snout, with a whisker on each side.
function addSuckerMouth(THREE, kit, body, buckets) {
  const place = skinPoint(body, 0.925, -90, 1, 0.8);
  const downward = new THREE.Vector3(0.25, -1, 0);
  addDome(THREE, buckets.solid, place, downward, 0.044, [[0, "#3a1d1c"], [0.42, "#5b2c2a"], [0.5, "#d8b79c"], [1.0, "#c79f84"], [1.5, "#8f7a66"]], 16);
  for (const sign of [1, -1]) {
    addTube(THREE, kit, buckets.solid, {
      points: [[place.x + 0.006, place.y - 0.016, sign * 0.036], [place.x + 0.012, place.y - 0.024, sign * 0.062], [place.x - 0.004, place.y - 0.034, sign * 0.084]],
      thick: 0.0062, thin: 0.002, segments: 4, rings: 5, base: "#c79f84", tip: "#e6cfb8",
    });
  }
}

/* ------------------------------------------------------------------ */
/* Guppy                                                                */
/* ------------------------------------------------------------------ */

// Philiguppy-B: a male guppy, small and slim with a great fan of a tail. Its
// front is the submachine gun's bare grey-brown metal with a silver clamp round
// its middle, and the tail burns orange and yellow with black spots.
function buildGuppy(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.1, 0.0], [0.02, 0.0], [0.18, 0.0], [0.34, 0.0], [0.5, 0.012]],
    profile: [
      [0, 0.036, 0.036, 0.014], [0.2, 0.041, 0.043, 0.025], [0.5, 0.055, 0.066, 0.043], [0.72, 0.062, 0.074, 0.051], [0.86, 0.05, 0.058, 0.046],
      [0.95, 0.032, 0.036, 0.035], [1, 0.02, 0.022, 0.026],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const orange = new THREE.Color("#ff6a1a");
  const turquoise = new THREE.Color("#35d6c8");
  const metal = new THREE.Color("#a79c8c");
  assembleFish(THREE, kit, parts, {
    body, stations: 26, rings: 16, headFrom: 0.72, roughness: 0.26, metalness: 0.2,
    bend: { from: 0.22, swing: 0.17, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      output.lerp(metal, chipAmount(kit, place, parts.seed, 0.24) * kit.smoothStep(-30, 0, place.degrees) * 0.8);
      // The colour of the tail runs forward onto the body, with a bright
      // turquoise patch ahead of it.
      const cloud = kit.valueNoise(place.along * 14, place.degrees * 0.03 + place.sign * 5, parts.seed + 2) * 0.12;
      output.lerp(turquoise, insideAmount(kit, 0.26, 0.45, 0.03, place.along + cloud) * insideAmount(kit, -40, 44, 10, place.degrees) * 0.95);
      output.lerp(orange, 1 - kit.smoothStep(0.22, 0.28, place.along + cloud * 0.6));
      return 0;
    },
    drawDetails(pen) {
      const black = "#171310";
      pen.shape(ringOutline(0.3, 12, 0.03, 13, 14), black);
      pen.shape(ringOutline(0.13, -14, 0.022, 13, 14), black);
      pen.shape(ringOutline(0.68, 14, 0.02, 9, 14), "#ff6a1a");
      // The gun's silver clamp.
      pen.shape([[0.505, -90], [0.505, 90], [0.575, 90], [0.575, -90]], "#e6e4dc");
      pen.line([[0.505, -90], [0.505, 90]], 2, "#4a443c");
      pen.line([[0.575, -90], [0.575, 90]], 2, "#4a443c");
      for (const degrees of [-30, 2, 34]) {
        pen.line([[0.525, degrees], [0.555, degrees]], 3, "#4a443c");
      }
      drawGill(pen, 0.785, 0.026, -62, 36, "#4a443c", "#efeadd");
      pen.line([[0.998, 30], [0.985, 8], [0.968, -6]], 2.2, "#2c2722");
    },
    addPieces(buckets) {
      addGuppyFins(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.905, degrees: 18, radius: 0.0265, sunk: 0.4, iris: "#ffe9a0", rim: "#2c2722" });
    },
  });
}

// The guppy's fins: the tail fan with its rings of black spots, a long flag on
// the back that trails over it, and small clear lower fins.
function addGuppyFins(THREE, body, buckets) {
  const rows = [0, 0.14, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88, 1];
  const near = new THREE.Color("#ff5a14");
  const far = new THREE.Color("#ffd23a");
  const black = new THREE.Color("#1a120c");
  const blue = new THREE.Color("#2fd0d6");
  const flame = (unit, out, column, output) => {
    output.copy(near).lerp(far, out);
    const row = rows.indexOf(out);
    if (row > 1 && row % 2 === 0 && column % 4 === (row % 4)) {
      output.copy(black);
    }
    if (row === 7) {
      output.copy(blue);
    }
  };
  addTailFin(body, buckets.fin, {
    start: 0.03, lengths: [[0, 0.41], [0.15, 0.42], [0.5, 0.4], [0.85, 0.42], [1, 0.41]], spread: 0.66, cup: 0.02, columns: 32, rows, colourAt: flame,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.4, to: 0.54, height: 0.135, shape: [[0, 1], [0.3, 0.98], [0.7, 0.75], [1, 0.35]], lean: 1.25, wave: 0.004, waves: 1, columns: 10, rows, colourAt: flame,
  });
  const clear = makeFinColour(THREE, { base: "#c9bfae", tip: "#f3e6c4", shade: 0.8 });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.42, to: 0.47, height: 0.07, shape: [[0, 0.8], [0.6, 1], [1, 0.4]], lean: 1.2, wave: 0, waves: 0, columns: 4, rows: PLAIN_ROWS, colourAt: clear,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.74, degrees: -18, outward: [0.8, -0.1, 0.5], across: [0.15, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.085), spread: 0.48, root: 0.01, cup: 0.004, columns: 7, rows: PLAIN_ROWS, colourAt: clear,
  });
}

/* ------------------------------------------------------------------ */
/* River lamprey                                                        */
/* ------------------------------------------------------------------ */

// Armillamprey PSu: a river lamprey in the scout rifle's worn navy paint. The
// rifle's pierced grey muzzle is its front end: the holes are the lamprey's
// seven gills, and the barrel's mouth its round sucker, full of teeth.
function buildLamprey(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [
      [-0.47, 0.1, 0], [-0.38, 0.145, 0], [-0.26, 0.105, 0], [-0.14, -0.02, 0], [-0.01, -0.115, 0], [0.13, -0.11, 0.005], [0.25, -0.02, 0.02], [0.35, 0.045, 0.055], [0.43, 0.05, 0.115],
    ],
    profile: [
      [0, 0.012, 0.012, 0.006], [0.1, 0.024, 0.024, 0.014], [0.3, 0.036, 0.036, 0.029], [0.55, 0.043, 0.043, 0.039], [0.78, 0.045, 0.045, 0.043],
      [0.9, 0.044, 0.044, 0.042], [0.96, 0.044, 0.044, 0.044], [1, 0.05, 0.05, 0.05],
    ],
    noseRound: 0.004, tailRound: 0.01, upward: [0, 1, 0],
  });
  const chipped = new THREE.Color("#d5dbe2");
  const muzzle = new THREE.Color("#aeb2b2");
  const muzzleDark = new THREE.Color("#82888a");
  assembleFish(THREE, kit, parts, {
    body, stations: 44, rings: 16, headFrom: 0.72, roughness: 0.28, metalness: 0.14,
    bend: { from: 0.24, swing: 0.16, wriggle: 0.06, isOnSide: true },
    detailAt(place, output) {
      output.lerp(chipped, chipAmount(kit, place, parts.seed, 0.4) * kit.smoothStep(-40, -10, place.degrees) * 0.9);
      const onMuzzle = kit.smoothStep(0.742, 0.746, place.along);
      output.lerp(muzzle, onMuzzle);
      output.lerp(muzzleDark, onMuzzle * kit.smoothStep(0.2, 1, Math.abs(place.vertical)) * 0.6);
      return 0;
    },
    drawDetails(pen) {
      const black = "#101317";
      pen.line([[0.742, -90], [0.742, 90]], 5, black);
      // The seven gill holes, and the muzzle's other holes above and below.
      for (let hole = 0; hole < 7; hole += 1) {
        const along = 0.766 + hole * 0.0185;
        pen.shape(ringOutline(along, 4, 0.0068, 10, 12), "#e8ecec");
        pen.shape(ringOutline(along, 4, 0.0056, 8.4, 12), black);
        pen.shape(ringOutline(along + 0.009, 44, 0.0046, 7, 10), "#33393d");
        pen.shape(ringOutline(along + 0.009, -38, 0.0046, 7, 10), "#33393d");
      }
      pen.line([[0.985, -90], [0.985, 90]], 4, black);
    },
    addPieces(buckets) {
      const finColour = makeFinColour(THREE, { base: "#3b4c80", tip: "#93a3c6", edge: "#e3e8ee", shade: 0.78 });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.4, to: 0.56, height: 0.036, shape: [[0, 0.15], [0.35, 0.8], [0.6, 1], [1, 0.1]], lean: 0.4, wave: 0.002, waves: 1, columns: 14, rows: EDGED_ROWS, colourAt: finColour,
      });
      addRidgeFin(body, buckets.fin, {
        side: "top", from: 0.12, to: 0.37, height: 0.052, shape: [[0, 0.3], [0.4, 0.62], [0.7, 1], [1, 0.1]], lean: 0.4, wave: 0.002, waves: 1, columns: 18, rows: EDGED_ROWS, colourAt: finColour,
      });
      addEelFin(body, buckets.fin, {
        topFrom: 0.13, bottomFrom: 0.15, height: 0.032, tipHeight: 0.9, wave: 0.002, topColumns: 8, bottomColumns: 9, rows: PLAIN_ROWS,
        colourAt(along, out, column, output) {
          finColour(0, out, column, output);
        },
      });
      addSuckerDisc(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.925, degrees: 34, radius: 0.0165, sunk: 0.35, iris: "#f2d25a", rim: "#14181c" });
    },
  });
}

// The lamprey's mouth: a funnel that opens at the nose, with a fringed rim and
// rings of orange teeth round the dark throat.
function addSuckerDisc(THREE, body, buckets) {
  const frame = frameAt(body, 1);
  const rim = 0.07;
  // A place on the disc: `turn` goes round (0 to 1), `out` from the middle to
  // the rim, and `ahead` is how far in front of the nose it is.
  function discPoint(turn, out, ahead) {
    const angle = turn * FULL_CIRCLE;
    return frame.centre.clone().addScaledVector(frame.up, Math.sin(angle) * rim * out).addScaledVector(frame.side, Math.cos(angle) * rim * out).addScaledVector(frame.forward, ahead);
  }
  const bands = [new THREE.Color("#1c0a0c"), new THREE.Color("#4a181c"), new THREE.Color("#c9605c"), new THREE.Color("#e59a8c"), new THREE.Color("#d9dcd8"), new THREE.Color("#8c9294")];
  // The rows go from the throat out to the rim, then back over the outside.
  const rows = [[0.02, 0.003], [0.24, 0.004], [0.34, 0.01], [0.88, 0.026], [1, 0.03], [0.72, -0.012]];
  addSheet(THREE, buckets.fin, 24, [0, 1, 2, 3, 4, 5], (unit, row) => {
    return discPoint(unit, rows[row][0], rows[row][1]);
  }, (unit, row, column, output) => {
    output.copy(bands[row]);
  });
  const inward = frame.forward.clone();
  for (const ring of [[11, 0.72, 0.021, 0.0062, 0.017], [7, 0.44, 0.012, 0.0072, 0.022]]) {
    for (let tooth = 0; tooth < ring[0]; tooth += 1) {
      const root = discPoint(tooth / ring[0], ring[1], ring[2]);
      const direction = inward.clone().multiplyScalar(0.8).add(frame.centre.clone().sub(root).normalize().multiplyScalar(0.6));
      addTooth(THREE, buckets.solid, root, direction, ring[3], ring[4], "#ffb636");
    }
  }
}

/* ------------------------------------------------------------------ */
/* The tables                                                           */
/* ------------------------------------------------------------------ */

// How the newt, the axolotl and the pleco lie: belly down, leaning back a little.
const BELLY_DOWN = 0.5;
// The lamprey winds up and down, so it lies flat on its side.
const LIES_FLAT = Math.PI / 2;

export const families = {
  "garden-newt": { build: buildNewt, flop: flopLongFish, restTilt: BELLY_DOWN, restHeight: 0.095 },
  "garden-axolotl": { build: buildAxolotl, flop: flopLongFish, restTilt: BELLY_DOWN, restHeight: 0.105 },
  "garden-neon-tetra": { build: buildNeonTetra, flop: flopLongFish },
  "garden-arowana": { build: buildArowana, flop: flopLongFish },
  "garden-zander": { build: buildZander, flop: flopLongFish },
  "garden-rudd": { build: buildRudd, flop: flopLongFish },
  "garden-molly": { build: buildMolly, flop: flopLongFish },
  "garden-rainbowfish": { build: buildRainbowfish, flop: flopLongFish },
  "garden-pleco": { build: buildPleco, flop: flopLongFish, restTilt: BELLY_DOWN, restHeight: 0.07 },
  "garden-guppy": { build: buildGuppy, flop: flopLongFish },
  "garden-lamprey": { build: buildLamprey, flop: flopLongFish, restTilt: LIES_FLAT, restHeight: 0.06 },
};

export const recipes = {
  "thistle-and-newt": {
    family: "garden-newt",
    colours: { back: "#3d4a4a", flank: "#55625e", belly: "#ee7a24", fin: "#24302d", pattern: "#c9582c", eye: "#f4b93a" },
    patterns: [],
  },
  "equinoxolotl-tsu": {
    family: "garden-axolotl",
    colours: { back: "#66752c", flank: "#82903d", belly: "#c9c489", fin: "#6d7a34", pattern: "#ff8fa0", eye: "#e9c95a" },
    patterns: [],
    glow: "#ff3a26",
  },
  "fortetra-15": {
    family: "garden-neon-tetra",
    colours: { back: "#17483a", flank: "#c3d4d3", belly: "#f3f7f4", fin: "#cfe9e8", pattern: "#19d2ff", eye: "#7fe6ff" },
    patterns: [],
    glow: "#12b4ff",
  },
  "sorrowana-mg2": {
    family: "garden-arowana",
    colours: { back: "#6d8db2", flank: "#d6e2ec", belly: "#eef3f6", fin: "#5c7796", pattern: "#1f8dff", eye: "#eef0e2" },
    patterns: [],
    glow: "#1467d8",
  },
  "cadenzander-11": {
    family: "garden-zander",
    colours: { back: "#6c7a72", flank: "#b3bba4", belly: "#f3f2e6", fin: "#c3cbbd", pattern: "#9db9d4", eye: "#dff1f2" },
    patterns: [],
  },
  "rudderic-c": {
    family: "garden-rudd",
    colours: { back: "#a87a1e", flank: "#e2b03a", belly: "#f8e7a6", fin: "#e23c1e", pattern: "#f28a1c", eye: "#ffb02a" },
    patterns: [],
  },
  "harmolly-21": {
    family: "garden-molly",
    colours: { back: "#8fa79c", flank: "#c3d2c7", belly: "#eef2ea", fin: "#63c0c4", pattern: "#ea6a24", eye: "#dfe9e2" },
    patterns: [],
  },
  "refrainbowfish-23": {
    family: "garden-rainbowfish",
    colours: { back: "#3a63c8", flank: "#ff7a12", belly: "#ffc23a", fin: "#ff7d16", pattern: "#e9dc3c", eye: "#f3f0d2" },
    patterns: [],
  },
  "plecosto-48": {
    family: "garden-pleco",
    colours: { back: "#1f5f4d", flank: "#2c7661", belly: "#cdb99c", fin: "#2f7360", pattern: "#e3e8e2", eye: "#e8b23a" },
    patterns: [],
  },
  "philiguppy-b": {
    family: "garden-guppy",
    colours: { back: "#6b6156", flank: "#938878", belly: "#ddd6c8", fin: "#ff5a14", pattern: "#ffd23a", eye: "#ffe9a0" },
    patterns: [],
  },
  "armillamprey-psu": {
    family: "garden-lamprey",
    colours: { back: "#24336a", flank: "#34478a", belly: "#c9d0da", fin: "#3b4c80", pattern: "#aeb2b2", eye: "#f2d25a" },
    patterns: [],
  },
};

// The tools above that pools.js builds its fish with as well.
export { levelPath, scaleEdge };
