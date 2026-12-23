// Fishing: our own animals of four quiet pools. A tench, a three spot gourami, a
// fantail goldfish, a common minnow, a marsh frog, a wels catfish, a clownfish
// and an Arctic char, each wearing something of the Destiny 2 weapon it is named
// after.
//
// They are built with the tools of slim.js: every body is a loft along a spine
// with a painted skin, fins are thin sheets with rays, and small solid things
// share one mesh, as do the glowing ones.
//
// Along a body, 0 is the tail and 1 the nose. Round a body, angles are in
// degrees on each flank: -90 is the belly, 0 the middle of the side and 90
// the back.

import {
  addDome, addEyes, addLoft, addPairedFins, addRidgeFin, addSheet, addSkinTubes, addTailFin, addTooth, addTube, assembleFish,
  chipAmount, drawGill, flopLongFish, frameAt, insideAmount, LEAF_LENGTHS, makeBody, makeFinColour, ringOutline, scaleRows,
  skinPoint, vectorToArray,
} from "./slim.js";
import { levelPath, scaleEdge } from "./garden.js";

/* ------------------------------------------------------------------ */
/* Shared parts                                                         */
/* ------------------------------------------------------------------ */

const FULL_CIRCLE = Math.PI * 2;
const PLAIN_ROWS = [0, 0.55, 1];
const EDGED_ROWS = [0, 0.5, 0.84, 0.86, 1];

// Thin veins (0 to 1), as in marble: they run where a soft noise crosses its
// middle value. `size` is how many veins fit along the body.
function veinAmount(kit, place, size, seed) {
  const cloud = kit.valueNoise(place.along * size, place.degrees * size * 0.006 + place.sign * 13, seed);
  return 1 - kit.smoothStep(0.012, 0.05, Math.abs(cloud - 0.5));
}

// A small row of thorns that stand up from the skin of both flanks at `degrees`.
// `places` are where along the body they are, and `lean` pulls them to the tail.
function addThorns(THREE, body, bucket, options) {
  for (const along of options.places) {
    for (const sign of [1, -1]) {
      const root = skinPoint(body, along, options.degrees, sign, 0.94);
      const frame = frameAt(body, along);
      const direction = root.clone().sub(frame.centre).normalize().addScaledVector(frame.forward, -options.lean);
      addTooth(THREE, bucket, root, direction, options.radius, options.length, options.colour);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Tench                                                                */
/* ------------------------------------------------------------------ */

// Tencheun Force: a tench, thick and olive gold with tiny scales, round fins and
// a small red eye. The fins and the plates over its back are the fusion rifle's
// deep purple, and the rifle's orange sun with its W glows on the flank.
function buildTench(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.33, 0.004], [-0.15, 0.002], [0.05, 0.0], [0.25, -0.002], [0.45, -0.004]],
    profile: [
      [0, 0.062, 0.062, 0.018], [0.12, 0.07, 0.072, 0.033], [0.35, 0.108, 0.112, 0.06], [0.58, 0.136, 0.136, 0.078], [0.75, 0.119, 0.121, 0.077],
      [0.87, 0.083, 0.089, 0.064], [0.95, 0.052, 0.058, 0.047], [1, 0.034, 0.038, 0.034],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const bronze = new THREE.Color("#4d4a16");
  const gold = new THREE.Color("#e2c255");
  const purple = new THREE.Color("#4c1a5e");
  const purpleLight = new THREE.Color("#83409c");
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 18, headFrom: 0.72, roughness: 0.24, metalness: 0.16,
    bend: { from: 0.1, swing: 0.14, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      const onScales = 1 - kit.smoothStep(0.75, 0.77, place.along);
      output.lerp(gold, insideAmount(kit, -34, 16, 18, place.degrees) * 0.4);
      output.lerp(bronze, scaleEdge(kit, place, 74, 30) * onScales * 0.42);
      // The rifle's purple plates over the back, with a light upper edge.
      const lowerEdge = 38 + 8 * Math.sin(place.along * 5);
      const onPlates = insideAmount(kit, 0.16, 0.74, 0.004, place.along) * kit.smoothStep(lowerEdge - 1.5, lowerEdge + 1.5, place.degrees);
      output.lerp(purple, onPlates);
      output.lerp(purpleLight, onPlates * insideAmount(kit, lowerEdge + 2, lowerEdge + 7, 1.5, place.degrees) * 0.9);
      return 0;
    },
    drawDetails(pen) {
      // The seams between the plates, and the rifle's little orange lights.
      for (let seam = 0; seam < 6; seam += 1) {
        const along = 0.235 + seam * 0.088;
        pen.line([[along, 45], [along + 0.012, 88]], 1.8, "#1d0826");
      }
      for (const along of [0.265, 0.62]) {
        pen.line([[along, 56], [along + 0.03, 56]], 2.6, "#ffb347", "#ff9a26");
      }
      // The orange sun, with the W of the raid in its middle.
      const middle = 0.5;
      for (let ray = 0; ray < 12; ray += 1) {
        const angle = (ray / 12) * FULL_CIRCLE;
        const near = [middle + Math.cos(angle) * 0.052, -2 + Math.sin(angle) * 17];
        const far = [middle + Math.cos(angle) * 0.068, -2 + Math.sin(angle) * 22];
        pen.line([near, far], 3, "#ff9d23", "#d9760c");
      }
      pen.shape(ringOutline(middle, -2, 0.055, 18, 28), "#ff9d23", "#d9760c");
      pen.shape(ringOutline(middle, -2, 0.042, 13.8, 28), "#35103f");
      pen.line([[middle - 0.026, 5], [middle - 0.013, -9], [middle, 3], [middle + 0.013, -9], [middle + 0.026, 5]], 3, "#ffd27a", "#f39a2c");
      drawGill(pen, 0.79, 0.026, -66, 40, "#3a380f", "#f0d880");
      pen.line([[0.999, -6], [0.982, -14], [0.966, -24]], 2.4, "#3a3410");
    },
    addPieces(buckets) {
      const finColour = makeFinColour(THREE, { base: "#3f1650", tip: "#7a3a92", edge: "#a765bd", shade: 0.7 });
      const round = [[0, 0.5], [0.15, 0.78], [0.45, 1], [0.75, 0.98], [0.93, 0.76], [1, 0.4]];
      addRidgeFin(body, buckets.fin, { side: "top", from: 0.4, to: 0.6, height: 0.145, shape: round, lean: 0.45, wave: 0, waves: 0, columns: 16, rows: EDGED_ROWS, colourAt: finColour });
      addRidgeFin(body, buckets.fin, { side: "bottom", from: 0.2, to: 0.34, height: 0.11, shape: round, lean: 0.5, wave: 0, waves: 0, columns: 12, rows: EDGED_ROWS, colourAt: finColour });
      addTailFin(body, buckets.fin, {
        start: 0.03, lengths: [[0, 0.14], [0.12, 0.185], [0.3, 0.188], [0.5, 0.17], [0.7, 0.188], [0.88, 0.185], [1, 0.14]], spread: 0.6, cup: 0, columns: 20, rows: EDGED_ROWS, colourAt: finColour,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.74, degrees: -46, outward: [0.8, -0.35, 0.45], across: [0.25, 1, 0.1], lengths: scaleRows([[0, 0.7], [0.25, 0.95], [0.5, 1], [0.75, 0.95], [1, 0.7]], 0.115), spread: 0.55, root: 0.014, cup: 0.006, columns: 10, rows: EDGED_ROWS, colourAt: finColour,
      });
      addPairedFins(body, buckets.fin, {
        along: 0.53, degrees: -74, outward: [0.65, -0.7, 0.3], across: [0.7, 0.55, 0.1], lengths: scaleRows([[0, 0.7], [0.25, 0.95], [0.5, 1], [0.75, 0.95], [1, 0.7]], 0.115), spread: 0.55, root: 0.014, cup: 0.005, columns: 10, rows: EDGED_ROWS, colourAt: finColour,
      });
      addEyes(body, buckets, { along: 0.895, degrees: 26, radius: 0.019, sunk: 0.35, iris: "#ff4a1c", rim: "#2f2a0c" });
      // The one tiny whisker at each corner of the mouth.
      for (const sign of [1, -1]) {
        const corner = skinPoint(body, 0.965, -26, sign, 0.95);
        addTube(THREE, kit, buckets.solid, {
          points: [vectorToArray(corner), [corner.x + 0.002, corner.y - 0.02, corner.z + sign * 0.012], [corner.x - 0.01, corner.y - 0.036, corner.z + sign * 0.018]],
          thick: 0.0052, thin: 0.002, segments: 4, rings: 5, base: "#8f7f2c", tip: "#d9c264",
        });
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Three spot gourami                                                   */
/* ------------------------------------------------------------------ */

// Trinity Ghoulrami: a blue three spot gourami. Its spots are the one in the
// middle of the flank, the one at the tail and the eye, and the bow's lightning
// jumps from one to the next. The bow's white ribbed limb is the long lower fin,
// and its string and gold arrow are the two long feelers.
function buildGourami(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.31, 0.012], [-0.15, 0.008], [0.03, 0.0], [0.22, 0.002], [0.4, 0.024]],
    profile: [
      [0, 0.052, 0.05, 0.012], [0.1, 0.066, 0.068, 0.02], [0.3, 0.112, 0.128, 0.035], [0.52, 0.14, 0.162, 0.048], [0.7, 0.124, 0.142, 0.052],
      [0.84, 0.084, 0.098, 0.047], [0.94, 0.044, 0.053, 0.034], [1, 0.02, 0.026, 0.02],
    ],
    noseRound: 0.03, tailRound: 0.01,
  });
  const deep = new THREE.Color("#1f6fa0");
  const shine = new THREE.Color("#d8fbff");
  const teal = new THREE.Color("#2f9c9c");
  const ink = new THREE.Color("#0b1c30");
  // How dark a round spot is at a place.
  const spotAt = (place, along, degrees, alongRadius, degreesRadius) => {
    return 1 - kit.smoothStep(0.72, 1, Math.hypot((place.along - along) / alongRadius, (place.degrees - degrees) / degreesRadius));
  };
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 18, headFrom: 0.74, roughness: 0.18, metalness: 0.22,
    bend: { from: 0.1, swing: 0.14, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      const onBody = 1 - kit.smoothStep(0.78, 0.8, place.along);
      output.lerp(shine, insideAmount(kit, -40, 20, 20, place.degrees) * 0.35);
      // Faint slanting bars that waver, darker toward the back.
      const waver = kit.valueNoise(place.along * 6, place.degrees * 0.05, parts.seed) * 1.6;
      const bars = Math.sin(place.along * 78 - place.degrees * 0.03 + waver);
      output.lerp(deep, kit.smoothStep(0.25, 0.85, bars) * onBody * kit.smoothStep(-70, -10, place.degrees) * 0.62);
      output.lerp(teal, kit.smoothStep(46, 80, place.degrees) * 0.7);
      output.lerp(deep, scaleEdge(kit, place, 40, 18) * onBody * 0.4);
      output.lerp(ink, spotAt(place, 0.5, 4, 0.044, 16));
      output.lerp(ink, spotAt(place, 0.055, 0, 0.036, 28));
      return 0;
    },
    drawDetails(pen) {
      // One bolt splits in three behind the gills, as the bow's arrow does.
      const bolts = [
        [[0.86, 14], [0.8, 4], [0.76, 15], [0.69, 2], [0.65, 14], [0.59, -1], [0.545, 6]],
        [[0.69, 2], [0.64, 27], [0.58, 24], [0.53, 40], [0.45, 33], [0.39, 46], [0.31, 38]],
        [[0.65, 14], [0.61, -26], [0.55, -22], [0.49, -44], [0.41, -35], [0.35, -49], [0.27, -40]],
        [[0.455, 2], [0.41, 12], [0.36, -6], [0.29, 9], [0.23, -7], [0.17, 7], [0.095, 0]],
      ];
      for (const bolt of bolts) {
        pen.line(bolt, 5.5, "#4fc3ff", "#0a4a8c");
      }
      for (const bolt of bolts) {
        pen.line(bolt, 2, "#f2feff", "#9fe6ff");
      }
      // The hot heart of each spot.
      pen.shape(ringOutline(0.5, 4, 0.016, 6, 12), "#8fe4ff", "#4fbfff");
      pen.shape(ringOutline(0.055, 0, 0.013, 10, 12), "#8fe4ff", "#4fbfff");
      drawGill(pen, 0.795, 0.024, -64, 40, "#1d4f74", "#e8fdff");
      pen.line([[0.999, 26], [0.985, 8], [0.972, -4]], 2.2, "#16405f");
    },
    addPieces(buckets) {
      addGouramiFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.885, degrees: 18, radius: 0.0275, sunk: 0.4, iris: "#ff9a2e", rim: "#0b1c30" });
    },
  });
}

// The gourami's fins: a long ribbed one under the body with gold dots at its
// edge, a short pointed one on the back, the tail, and two long thin feelers.
function addGouramiFins(THREE, kit, body, buckets) {
  const rows = [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1];
  const near = new THREE.Color("#3f8fb4");
  const far = new THREE.Color("#9fe0ee");
  const white = new THREE.Color("#f2fafa");
  const gold = new THREE.Color("#ffb62e");
  const dotted = (unit, out, column, output) => {
    output.copy(near).lerp(far, out);
    const row = rows.indexOf(out);
    if (row % 2 === 1 && column % 2 === 1) {
      output.copy(gold);
    }
  };
  const ribbed = (unit, out, column, output) => {
    output.copy(near).lerp(far, out);
    if (column % 2 === 0) {
      output.lerp(white, 0.9);
    }
    if (out > 0.85) {
      output.copy(gold);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.05, to: 0.64, height: 0.115, shape: [[0, 1], [0.2, 1], [0.5, 0.78], [0.8, 0.5], [1, 0.12]], lean: 0.42, wave: 0.004, waves: 2, columns: 36, rows, colourAt: ribbed,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.36, to: 0.52, height: 0.155, shape: [[0, 0.72], [0.35, 1], [0.7, 0.82], [1, 0.35]], lean: 0.75, wave: 0, waves: 0, columns: 14, rows, colourAt: dotted,
  });
  addTailFin(body, buckets.fin, {
    start: 0.025, lengths: [[0, 0.175], [0.15, 0.195], [0.35, 0.165], [0.5, 0.14], [0.65, 0.165], [0.85, 0.195], [1, 0.175]], spread: 0.58, cup: 0, columns: 18, rows, colourAt: dotted,
  });
  const clear = makeFinColour(THREE, { base: "#8fd3e2", tip: "#eafcff", shade: 0.84 });
  addPairedFins(body, buckets.fin, {
    along: 0.745, degrees: -20, outward: [0.85, -0.05, 0.5], across: [0.1, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.125), spread: 0.36, root: 0.01, cup: 0.005, columns: 8, rows: PLAIN_ROWS, colourAt: clear,
  });
  for (const sign of [1, -1]) {
    const root = skinPoint(body, 0.72, -74, sign, 0.9);
    addTube(THREE, kit, buckets.solid, {
      points: [
        vectorToArray(root), [root.x - 0.03, root.y - 0.06, root.z + sign * 0.022], [root.x - 0.13, root.y - 0.112, root.z + sign * 0.04],
        [root.x - 0.27, root.y - 0.135, root.z + sign * 0.048], [root.x - 0.4, root.y - 0.112, root.z + sign * 0.044],
      ],
      thick: 0.0056, thin: 0.0026, segments: 14, rings: 5, base: "#e9f8fb", tip: "#ffb62e",
    });
  }
}

/* ------------------------------------------------------------------ */
/* Fantail goldfish                                                     */
/* ------------------------------------------------------------------ */

// The Goldfishioned: a fantail goldfish, round as an egg, with a high fin on its
// back and a double tail. The hand cannon's silver cylinder turns round its
// middle, and the gun's sandy grip, chequered and screwed down, is on its back.
function buildGoldfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.2, 0.024], [-0.08, 0.014], [0.08, 0.0], [0.24, -0.004], [0.42, 0.006]],
    profile: [
      [0, 0.05, 0.048, 0.024], [0.12, 0.07, 0.078, 0.05], [0.32, 0.146, 0.158, 0.104], [0.52, 0.178, 0.186, 0.128], [0.7, 0.158, 0.164, 0.122],
      [0.84, 0.112, 0.12, 0.098], [0.94, 0.064, 0.072, 0.066], [1, 0.034, 0.04, 0.04],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const amber = new THREE.Color("#c24a06");
  const shine = new THREE.Color("#ffe08a");
  const sand = new THREE.Color("#a69a72");
  const sandDark = new THREE.Color("#5f573a");
  const silver = new THREE.Color("#dcdad2");
  const steel = new THREE.Color("#8d8a82");
  assembleFish(THREE, kit, parts, {
    body, stations: 30, rings: 20, headFrom: 0.7, roughness: 0.22, metalness: 0.2,
    bend: { from: 0.12, swing: 0.16, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      const onScales = 1 - kit.smoothStep(0.74, 0.76, place.along);
      output.lerp(shine, insideAmount(kit, -36, 16, 22, place.degrees) * 0.5);
      output.lerp(amber, scaleEdge(kit, place, 21, 13) * onScales * 0.62);
      // The grip over the back, cut in small diamonds.
      const lowerEdge = 40 + kit.smoothStep(0.5, 0.74, place.along) * 16;
      const onGrip = insideAmount(kit, 0.12, 0.72, 0.004, place.along) * kit.smoothStep(lowerEdge - 1.5, lowerEdge + 1.5, place.degrees);
      const cutOne = Math.abs(Math.sin(place.along * 105 + place.degrees * 0.3));
      const cutTwo = Math.abs(Math.sin(place.along * 105 - place.degrees * 0.3));
      const cut = 1 - kit.smoothStep(0.12, 0.42, Math.min(cutOne, cutTwo));
      output.lerp(sand, onGrip);
      output.lerp(sandDark, onGrip * cut * kit.smoothStep(lowerEdge + 5, lowerEdge + 6, place.degrees) * 0.85);
      // The silver cylinder, bright on top of each curve.
      const onCylinder = insideAmount(kit, 0.44, 0.61, 0.002, place.along);
      output.lerp(steel, onCylinder);
      output.lerp(silver, onCylinder * (0.45 + 0.55 * Math.abs(Math.sin(place.degrees * 0.1))));
      return 0;
    },
    drawDetails(pen) {
      // The cylinder's flutes and its notches, with a dark line at both ends.
      for (let flute = 0; flute < 6; flute += 1) {
        const degrees = -75 + flute * 30;
        pen.shape([[0.475, degrees - 6], [0.468, degrees], [0.475, degrees + 6], [0.61, degrees + 7], [0.61, degrees - 7]], "#5c5a55");
        pen.line([[0.476, degrees - 5], [0.604, degrees - 6]], 1.4, "#ffffff");
        pen.shape(ringOutline(0.455, degrees + 15, 0.006, 3.4, 8), "#3a3834");
      }
      pen.line([[0.44, -90], [0.44, 90]], 2.2, "#3d3a33");
      pen.line([[0.61, -90], [0.61, 90]], 2.2, "#3d3a33");
      // The grip's screw in its plain diamond.
      pen.shape([[0.255, 62], [0.3, 78], [0.345, 62], [0.3, 46]], "#a69a72");
      pen.shape(ringOutline(0.3, 62, 0.014, 6, 12), "#efece2");
      pen.line([[0.291, 60], [0.309, 64]], 1.8, "#4a4638");
      drawGill(pen, 0.775, 0.028, -60, 36, "#a63c04", "#ffe9ae");
      pen.line([[0.999, 0], [0.985, -10], [0.97, -18]], 2.6, "#9a3503");
    },
    addPieces(buckets) {
      addGoldfishFins(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.875, degrees: 18, radius: 0.0315, sunk: 0.35, iris: "#ffd45e", rim: "#7a2c04" });
    },
  });
}

// The goldfish's fins, orange fading to pale gold like thin silk. The tail is
// two forked fans side by side, and the fin under it is double as well.
function addGoldfishFins(THREE, body, buckets) {
  const rows = [0, 0.3, 0.6, 0.86, 1];
  const near = new THREE.Color("#ff7412");
  const far = new THREE.Color("#ffd789");
  const silk = (unit, out, column, output) => {
    output.copy(near).lerp(far, out * out);
    if (column % 2 === 1) {
      output.multiplyScalar(0.84);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.2, to: 0.6, height: 0.2, shape: [[0, 0.3], [0.3, 0.5], [0.65, 0.82], [0.88, 1], [1, 0.55]], lean: 0.6, wave: 0.006, waves: 1, columns: 20, rows, colourAt: silk,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.045, degrees: 4, outward: [0.95, -0.22, 0.42], across: [0.2, 1, 0.12], lengths: [[0, 0.3], [0.12, 0.36], [0.3, 0.31], [0.5, 0.2], [0.7, 0.29], [0.88, 0.33], [1, 0.27]],
    spread: 0.92, root: 0.026, cup: 0.035, columns: 22, rows, colourAt: silk,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.17, degrees: -72, outward: [0.8, -0.75, 0.3], across: [0.7, 0.6, 0.1], lengths: [[0, 0.09], [0.4, 0.13], [0.8, 0.12], [1, 0.08]], spread: 0.4, root: 0.012, cup: 0.005, columns: 7, rows: PLAIN_ROWS, colourAt: silk,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.72, degrees: -40, outward: [0.65, -0.4, 0.6], across: [0.25, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.135), spread: 0.45, root: 0.014, cup: 0.008, columns: 8, rows: PLAIN_ROWS, colourAt: silk,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.5, degrees: -72, outward: [0.6, -0.8, 0.35], across: [0.75, 0.5, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.15), spread: 0.42, root: 0.014, cup: 0.008, columns: 8, rows: PLAIN_ROWS, colourAt: silk,
  });
}

/* ------------------------------------------------------------------ */
/* Common minnow                                                        */
/* ------------------------------------------------------------------ */

// Luminnow: a common minnow with its row of dark blotches, its gold stripe and
// the red belly of spring. It is made of the hand cannon's white marble petals,
// with gold thorns along its back, and the stripe shines with the gun's light.
function buildMinnow(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.37, 0.004], [-0.2, 0.002], [0, 0.0], [0.2, 0.0], [0.47, -0.004]],
    profile: [
      [0, 0.03, 0.03, 0.013], [0.12, 0.036, 0.037, 0.024], [0.35, 0.062, 0.068, 0.047], [0.58, 0.08, 0.09, 0.061], [0.75, 0.077, 0.083, 0.062],
      [0.88, 0.061, 0.063, 0.053], [0.95, 0.044, 0.046, 0.042], [1, 0.028, 0.03, 0.03],
    ],
    noseRound: 0.055, tailRound: 0.01,
  });
  const vein = new THREE.Color("#8d8a92");
  const black = new THREE.Color("#25242b");
  const gold = new THREE.Color("#ffc53a");
  const pale = new THREE.Color("#fff6cf");
  const rose = new THREE.Color("#e0304a");
  assembleFish(THREE, kit, parts, {
    body, stations: 34, rings: 18, headFrom: 0.74, roughness: 0.2, metalness: 0.1,
    bend: { from: 0.12, swing: 0.16, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      output.lerp(vein, veinAmount(kit, place, 9, parts.seed) * 0.8);
      // The rose red belly, strongest at the throat.
      const ragged = kit.valueNoise(place.along * 22, place.sign * 7, parts.seed + 2) * 12;
      const onRose = (1 - kit.smoothStep(-46 + ragged, -24 + ragged, place.degrees)) * insideAmount(kit, 0.16, 0.93, 0.05, place.along);
      output.lerp(rose, onRose);
      // Blotches along the side, no two alike, that nearly join.
      const wobble = (kit.valueNoise(place.along * 40, place.degrees * 0.16 + place.sign * 3, parts.seed + 5) - 0.5) * 0.5;
      const step = (place.along - 0.05) / 0.068;
      const nearest = Math.round(step);
      if (nearest >= 0 && nearest <= 10) {
        const size = kit.cellHash(nearest, 3, parts.seed);
        const across = (step - nearest) / (0.36 + size * 0.14);
        const upward = (place.degrees + 3 + size * 5) / (13 + size * 8);
        output.lerp(black, (1 - kit.smoothStep(0.86, 1.02, Math.hypot(across, upward) + wobble)) * 0.95);
        // Smaller ones across the back.
        const acrossBack = (step - nearest + size * 0.3) / 0.27;
        output.lerp(black, (1 - kit.smoothStep(0.8, 1, Math.hypot(acrossBack, (place.degrees - 72) / 16) + wobble)) * 0.75);
      }
      // The shining stripe above them.
      const middle = kit.lerp(24, 20, place.along);
      const distance = Math.abs(place.degrees - middle);
      const onStripe = insideAmount(kit, 0.03, 0.83, 0.02, place.along) * (1 - kit.smoothStep(7.5, 9.5, distance));
      output.lerp(gold, onStripe);
      output.lerp(pale, onStripe * (1 - kit.smoothStep(0, 5, distance)) * 0.8);
      return onStripe * 0.95;
    },
    drawDetails(pen) {
      // Long petals folded over the back and the cheek, as on the gun.
      for (const start of [0.2, 0.36, 0.52]) {
        pen.line([[start, 34], [start + 0.06, 46], [start + 0.14, 52], [start + 0.2, 47]], 2, "#5b5964");
        pen.line([[start, 36], [start + 0.06, 49], [start + 0.14, 55], [start + 0.2, 50]], 1.4, "#ffffff");
      }
      drawGill(pen, 0.79, 0.026, -64, 40, "#4b4954", "#ffffff");
      pen.line([[0.88, -8], [0.85, -2], [0.835, 12]], 2.4, "#ffc53a", "#c98a10");
      pen.line([[0.999, -8], [0.98, -14], [0.96, -22]], 2.6, "#c22740");
    },
    addPieces(buckets) {
      addMinnowFins(THREE, kit, body, buckets);
      addEyes(body, buckets, { along: 0.905, degrees: 20, radius: 0.0265, sunk: 0.38, iris: "#ffd766", rim: "#33313a" });
    },
  });
}

// The minnow's fins are white petals with grey veins and gold edges, blushing
// red at the root below; the thorns are the hand cannon's.
function addMinnowFins(THREE, kit, body, buckets) {
  const petal = makeFinColour(THREE, { base: "#c9c6cc", tip: "#ffffff", edge: "#ffc53a", shade: 0.8 });
  const blush = makeFinColour(THREE, { base: "#e0304a", tip: "#ffffff", edge: "#ffc53a", shade: 0.84 });
  const petalShape = [[0, 0.42], [0.35, 0.72], [0.75, 1], [0.92, 0.88], [1, 0.45]];
  addRidgeFin(body, buckets.fin, { side: "top", from: 0.35, to: 0.48, height: 0.105, shape: petalShape, lean: 0.6, wave: 0, waves: 0, columns: 12, rows: EDGED_ROWS, colourAt: petal });
  addRidgeFin(body, buckets.fin, { side: "bottom", from: 0.2, to: 0.33, height: 0.092, shape: petalShape, lean: 0.6, wave: 0, waves: 0, columns: 12, rows: EDGED_ROWS, colourAt: blush });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.14], [0.12, 0.175], [0.3, 0.14], [0.5, 0.092], [0.7, 0.14], [0.88, 0.175], [1, 0.14]], spread: 0.66, cup: 0, columns: 20, rows: EDGED_ROWS, colourAt: petal,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.755, degrees: -40, outward: [0.8, -0.3, 0.5], across: [0.2, 1, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.105), spread: 0.42, root: 0.012, cup: 0.008, columns: 8, rows: EDGED_ROWS, colourAt: blush,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.52, degrees: -74, outward: [0.75, -0.65, 0.25], across: [0.6, 0.6, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.085), spread: 0.4, root: 0.01, cup: 0.005, columns: 7, rows: EDGED_ROWS, colourAt: blush,
  });
  addThorns(THREE, body, buckets.solid, { places: [0.54, 0.63], degrees: 80, lean: 1.3, radius: 0.0075, length: 0.036, colour: "#ffb92a" });
  addThorns(THREE, body, buckets.solid, { places: [0.25], degrees: 80, lean: 1.3, radius: 0.0055, length: 0.026, colour: "#ffb92a" });
}

/* ------------------------------------------------------------------ */
/* Marsh frog                                                           */
/* ------------------------------------------------------------------ */

// How low the frog's feet stand.
const FROG_GROUND = -0.125;

// A leg part as a loft of its own through `points`, `thick` at its start and
// `thin` at its end, green with `bands` dark bands across it and none at its joints.
function addFrogLimb(THREE, kit, bucket, options) {
  const middle = (options.thick + options.thin) * 0.54;
  const limb = makeBody(THREE, kit, {
    points: options.points,
    profile: [[0, options.thick * 0.7, options.thick * 0.7, options.thick * 0.7], [0.25, options.thick, options.thick, options.thick], [0.6, middle, middle, middle], [1, options.thin, options.thin, options.thin]],
    noseRound: 0.12, tailRound: 0.09, upward: [0.12, 0.97, 0.21],
  });
  const green = new THREE.Color("#6f9c3a");
  const dark = new THREE.Color("#22331a");
  const pale = new THREE.Color("#dbe3c4");
  addLoft(limb, bucket, options.stations, 10, (along, degrees, output) => {
    output.copy(green);
    if (Math.cos(along * options.bands * FULL_CIRCLE) < -0.3) {
      output.copy(dark);
    }
    output.lerp(pale, 1 - kit.smoothStep(-60, -20, degrees));
  });
}

// A webbed foot: thin skin between long toes, spread flat round `heel` toward
// `turn` (radians from straight ahead, outward).
function addFrogFoot(THREE, kit, buckets, options) {
  const skin = new THREE.Color("#55752f");
  const toe = new THREE.Color("#8fb052");
  const directionAt = (unit) => {
    const angle = options.turn + (unit * 2 - 1) * options.spread;
    return new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle) * options.sign);
  };
  const columns = (options.toes - 1) * 2;
  addSheet(THREE, buckets.fin, columns, [0, 0.55, 1], (unit, out, column) => {
    let length = options.length * (0.72 + 0.28 * Math.sin(unit * Math.PI));
    if (column % 2 === 1) {
      length = length * (1 - 0.34 * options.gap);
    }
    const point = options.heel.clone().addScaledVector(directionAt(unit), length * out);
    point.y = kit.lerp(options.heel.y, FROG_GROUND, kit.smoothStep(0, 0.5, out));
    return point;
  }, (unit, out, column, output) => {
    output.copy(skin);
    if (column % 2 === 0) {
      output.copy(toe);
    }
  });
  for (let index = 0; index < options.toes; index += 1) {
    const unit = index / (options.toes - 1);
    const length = options.length * (0.74 + 0.28 * Math.sin(unit * Math.PI));
    const start = options.heel.clone().addScaledVector(directionAt(unit), 0.006);
    const direction = directionAt(unit).multiplyScalar(length);
    direction.y = FROG_GROUND - start.y;
    addTooth(THREE, buckets.solid, start, direction, 0.0095, direction.length(), "#8fb052");
  }
}

// Froggy Notion: a marsh frog sitting up, green with dark spots and a pale line
// down its back. The submachine gun's pale shell is over its back, with the red
// letters on the side and the red sweep behind, on a black frame.
function buildFrog(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.27, -0.055], [-0.16, -0.012], [0, 0.03], [0.15, 0.062], [0.33, 0.07]],
    profile: [
      [0, 0.02, 0.024, 0.03], [0.12, 0.06, 0.055, 0.085], [0.34, 0.1, 0.095, 0.138], [0.55, 0.106, 0.108, 0.148], [0.7, 0.092, 0.1, 0.136],
      [0.82, 0.078, 0.076, 0.126], [0.92, 0.055, 0.054, 0.098], [1, 0.026, 0.032, 0.05],
    ],
    noseRound: 0.09, tailRound: 0.04,
  });
  const dark = new THREE.Color("#1f3014");
  const lime = new THREE.Color("#c4e06a");
  const shell = new THREE.Color("#c9d8d0");
  const red = new THREE.Color("#c22a2c");
  const frame = new THREE.Color("#23262a");
  const chipped = new THREE.Color("#7d8c88");
  assembleFish(THREE, kit, parts, {
    body, stations: 24, rings: 18, headFrom: 0.68, roughness: 0.24, metalness: 0.06,
    bend: { from: 0, swing: 0, wriggle: 0, isOnSide: false },
    detailAt(place, output) {
      // Round dark spots of all sizes on the green.
      const spots = kit.valueNoise(place.along * 19, place.degrees * 0.075 + place.sign * 9, parts.seed);
      const onGreen = kit.smoothStep(-26, -16, place.degrees);
      output.lerp(dark, kit.smoothStep(0.61, 0.66, spots) * onGreen);
      // The gun's shell, from the shoulders to the hips. Its lower edge falls
      // toward the head, and the red sweeps up behind it.
      const lowerEdge = kit.lerp(36, 12, kit.smoothStep(0.2, 0.62, place.along));
      const onShell = insideAmount(kit, 0.2, 0.655, 0.004, place.along) * kit.smoothStep(lowerEdge - 1.5, lowerEdge + 1.5, place.degrees);
      output.lerp(frame, insideAmount(kit, 0.18, 0.675, 0.004, place.along) * kit.smoothStep(lowerEdge - 8, lowerEdge - 6, place.degrees));
      output.lerp(shell, onShell);
      const sweep = 0.34 - (place.degrees - 36) * 0.0022;
      output.lerp(red, onShell * (1 - kit.smoothStep(sweep - 0.004, sweep + 0.004, place.along)));
      output.lerp(chipped, onShell * chipAmount(kit, place, parts.seed, 0.18) * 0.7);
      // The pale line down the middle of the back.
      output.lerp(lime, kit.smoothStep(83, 86, place.degrees) * kit.smoothStep(0.05, 0.1, place.along));
      return 0;
    },
    drawDetails(pen) {
      // The red letters, as blocks on the side of the shell.
      for (let block = 0; block < 4; block += 1) {
        const along = 0.41 + block * 0.053;
        const low = kit.lerp(30, 21, block / 3);
        pen.shape([[along, low], [along, low + 17], [along + 0.041, low + 17], [along + 0.041, low]], "#c22a2c");
        // A cut from the front or from behind, in turns, makes each block a letter.
        let cutFrom = along + 0.014;
        if (block % 2 === 1) {
          cutFrom = along + 0.001;
        }
        pen.line([[cutFrom, low + 8.5], [cutFrom + 0.026, low + 8.5]], 2, "#dfe9e3");
      }
      pen.line([[0.52, 58], [0.63, 58]], 3.4, "#23262a");
      // The round ear drum behind the eye, and the wide mouth.
      pen.shape(ringOutline(0.752, 24, 0.027, 11, 18), "#2b3d1a");
      pen.shape(ringOutline(0.752, 24, 0.02, 8, 18), "#a5843f");
      pen.line([[0.999, -6], [0.95, -9], [0.88, -9], [0.8, -7], [0.745, -2]], 3, "#1a2411");
      pen.line([[0.95, -14], [0.88, -14], [0.8, -13]], 1.8, "#e8efc9");
      pen.line([[0.985, 22], [0.93, 20]], 4, "#23331a");
      pen.shape(ringOutline(0.982, 38, 0.005, 6, 10), "#141c0d");
    },
    addPieces(buckets) {
      addFrogLegs(THREE, kit, body, buckets);
      // The two raised folds of skin along the back of a water frog.
      addSkinTubes(THREE, kit, body, buckets.solid, { path: levelPath(kit, 0.16, 0.74, 52, 6), lift: 0, radius: 0.008, segments: 12, base: "#b98f45", tip: "#cdb25e" });
      addFrogEyes(THREE, body, buckets);
    },
  });
}

// The frog's eyes: green bumps high on its head, each with a big gold eye that
// looks out to the side.
function addFrogEyes(THREE, body, buckets) {
  for (const sign of [1, -1]) {
    const centre = skinPoint(body, 0.84, 58, sign, 0.84);
    addDome(THREE, buckets.solid, centre, new THREE.Vector3(0.05, 1, sign * 0.15), 0.046, [[0, "#6f9c3a"], [0.55, "#6f9c3a"], [1.0, "#86ad48"], [1.6, "#4a6b26"]], 14);
    const facing = new THREE.Vector3(0.38, 0.16, sign).normalize();
    const ball = centre.clone().addScaledVector(facing, 0.014);
    addDome(THREE, buckets.solid, ball, facing, 0.0375, [[0, "#08090a"], [0.46, "#08090a"], [0.54, "#f7c23a"], [0.9, "#d99a1e"], [1.0, "#2c3f18"], [1.5, "#3c561f"]], 14);
    const glint = ball.clone().addScaledVector(new THREE.Vector3(0.48, 0.42, sign * 0.77).normalize(), 0.0335);
    addDome(THREE, buckets.glow, glint, facing, 0.0075, [[0, "#ffffff"], [0.9, "#ffffff"], [1.57, "#dfe8ee"]], 7);
  }
}

// The frog's legs: short arms that prop it up, turned in a little, and long
// hind legs folded at its sides with big webbed feet.
function addFrogLegs(THREE, kit, body, buckets) {
  for (const sign of [1, -1]) {
    const shoulder = skinPoint(body, 0.66, -30, sign, 0.72);
    const wrist = new THREE.Vector3(0.155, FROG_GROUND + 0.016, sign * 0.165);
    addFrogLimb(THREE, kit, buckets.solid, { points: [vectorToArray(shoulder), [0.085, -0.045, sign * 0.176], vectorToArray(wrist)], thick: 0.034, thin: 0.018, bands: 2, stations: 5 });
    addFrogFoot(THREE, kit, buckets, { heel: wrist, turn: 0.35, spread: 0.95, sign, toes: 4, length: 0.085, gap: 1 });
    const knee = [-0.015, 0.012, sign * 0.225];
    const heel = [-0.245, -0.088, sign * 0.185];
    addFrogLimb(THREE, kit, buckets.solid, { points: [[-0.19, -0.032, sign * 0.05], [-0.115, 0.0, sign * 0.15], knee], thick: 0.06, thin: 0.037, bands: 2, stations: 6 });
    addFrogLimb(THREE, kit, buckets.solid, { points: [knee, [-0.13, -0.026, sign * 0.232], heel], thick: 0.04, thin: 0.024, bands: 2, stations: 5 });
    const ankle = new THREE.Vector3(-0.115, FROG_GROUND + 0.014, sign * 0.255);
    addFrogLimb(THREE, kit, buckets.solid, { points: [heel, [-0.18, -0.108, sign * 0.225], vectorToArray(ankle)], thick: 0.023, thin: 0.015, bands: 1, stations: 2 });
    addFrogFoot(THREE, kit, buckets, { heel: ankle, turn: 0.42, spread: 0.72, sign, toes: 5, length: 0.165, gap: 0.5 });
  }
}

// The frog's own way to flop: it hops on the spot, its nose up on the way up,
// and its hind legs kick out behind it.
function flopFrog(groups, seconds, amount) {
  const front = groups.front;
  const bend = front.userData.bend;
  if (bend === undefined) {
    return;
  }
  const hop = Math.max(Math.sin(seconds * 9), 0) * amount;
  front.position.y = hop * 0.12;
  front.rotation.z = hop * 0.28;
  for (const part of bend.bendable) {
    const positions = part.geometry.getAttribute("position");
    for (let index = 0; index < positions.count; index += 1) {
      const base = index * 3;
      const restX = part.restPositions[base];
      const restY = part.restPositions[base + 1];
      const restZ = part.restPositions[base + 2];
      // Only what is well outside the body and behind the arms belongs to a
      // hind leg; the thigh moves less the nearer it is to the hip.
      const outside = Math.min(Math.max((Math.abs(restZ) - 0.15) / 0.07, 0), 1);
      const behind = Math.min(Math.max((0.07 - restX) / 0.08, 0), 1);
      const kick = outside * behind * hop;
      positions.setXYZ(index, restX - kick * 0.17, restY - kick * 0.05, restZ);
    }
    positions.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ */
/* Wels catfish                                                         */
/* ------------------------------------------------------------------ */

// Lord of Wels: a wels catfish, the giant of dark water: a broad flat head, two
// very long whiskers and one fin under nearly all of its tail. It wears the
// shotgun's rusty gold shell with the wolf's claw mark, the spikes of the barrel
// stand along its back, and the gun's fire burns in its mouth.
function buildWels(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.5, 0.045], [-0.36, 0.03], [-0.18, 0.004], [0.02, 0.0], [0.22, 0.004], [0.44, 0.0]],
    profile: [
      [0, 0.02, 0.018, 0.01], [0.12, 0.032, 0.03, 0.018], [0.35, 0.055, 0.052, 0.035], [0.55, 0.075, 0.074, 0.057], [0.68, 0.088, 0.102, 0.086],
      [0.8, 0.078, 0.086, 0.11], [0.9, 0.056, 0.062, 0.12], [0.96, 0.04, 0.048, 0.106], [1, 0.024, 0.034, 0.074],
    ],
    noseRound: 0.05, tailRound: 0.01,
  });
  const black = new THREE.Color("#1a2024");
  const moss = new THREE.Color("#a3a672");
  const shell = new THREE.Color("#a9782c");
  const shellLight = new THREE.Color("#dcab4c");
  const rust = new THREE.Color("#5a2c12");
  const ember = new THREE.Color("#ff7a1e");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 18, headFrom: 0.7, roughness: 0.28, metalness: 0.12,
    bend: { from: 0.12, swing: 0.2, wriggle: 0.01, isOnSide: false },
    detailAt(place, output) {
      // The marbled skin: black clouds with mossy light between them.
      const cloud = kit.valueNoise(place.along * 32, place.degrees * 0.08 + place.sign * 8, parts.seed);
      const fine = kit.valueNoise(place.along * 60, place.degrees * 0.13 + place.sign * 5, parts.seed + 4);
      const mixed = cloud * 0.7 + fine * 0.3;
      const onSide = kit.smoothStep(-62, -34, place.degrees);
      output.lerp(black, kit.smoothStep(0.44, 0.56, mixed) * kit.lerp(0.35, 0.92, onSide));
      output.lerp(moss, (1 - kit.smoothStep(0.36, 0.45, mixed)) * onSide * 0.75);
      // Embers in the cracks of the skin behind the shell, dying out to the tail.
      const crack = veinAmount(kit, place, 13, parts.seed + 11);
      const heat = crack * insideAmount(kit, 0.16, 0.64, 0.08, place.along) * insideAmount(kit, -46, 40, 10, place.degrees) * kit.smoothStep(0, 0.5, place.along);
      output.lerp(ember, heat);
      // The gun's shell over the shoulders, worn and rusty.
      const lowerEdge = 8 + 20 * kit.smoothStep(0.74, 0.86, place.along) + 10 * (1 - kit.smoothStep(0.6, 0.66, place.along));
      const onShell = insideAmount(kit, 0.6, 0.86, 0.004, place.along) * kit.smoothStep(lowerEdge - 1.5, lowerEdge + 1.5, place.degrees);
      output.lerp(shell, onShell);
      output.lerp(shellLight, onShell * insideAmount(kit, 40, 66, 9, place.degrees) * 0.75);
      output.lerp(rust, onShell * chipAmount(kit, place, parts.seed + 2, 0.34) * 0.8);
      output.lerp(rust, onShell * (1 - kit.smoothStep(lowerEdge + 1, lowerEdge + 5, place.degrees)));
      return heat * (1 - onShell) * 0.9;
    },
    drawDetails(pen) {
      // The claw mark, three cuts, on the shell.
      for (let cut = 0; cut < 3; cut += 1) {
        const along = 0.668 + cut * 0.026;
        pen.line([[along, 66 - cut * 4], [along + 0.014, 48], [along + 0.01, 27 + cut * 3]], 3.4, "#1a0d06");
      }
      for (const place of [[0.625, 26], [0.625, 62], [0.835, 48]]) {
        pen.shape(ringOutline(place[0], place[1], 0.0065, 4.4, 10), "#2f3438");
      }
      // The fire in the wide mouth.
      const lip = [[1, 2], [0.985, -2], [0.955, -7], [0.92, -9], [0.885, -8], [0.862, -3]];
      pen.line(lip, 8.5, "#170b06");
      pen.line(lip, 5, "#ff6a14", "#ff5a0a");
      pen.line(lip, 2, "#ffe08a", "#ffc65a");
    },
    addPieces(buckets) {
      addWelsFins(THREE, body, buckets);
      addWelsWhiskers(THREE, kit, body, buckets);
      for (let spike = 0; spike < 6; spike += 1) {
        const along = 0.4 + spike * 0.033;
        const root = skinPoint(body, along, 90, 1, 0.94);
        addTooth(THREE, buckets.solid, root, new THREE.Vector3(-0.55, 1, 0), 0.009, 0.052 - Math.abs(spike - 3) * 0.004, "#c9a36a");
      }
      addEyes(body, buckets, { along: 0.905, degrees: 44, radius: 0.0135, sunk: 0.15, iris: "#ffb53a", rim: "#15110c" });
    },
  });
}

// The wels's fins: a tiny one far forward on its back, one under the tail for
// more than half of its length that meets the small round tail, and the side fins.
function addWelsFins(THREE, body, buckets) {
  const finColour = makeFinColour(THREE, { base: "#3a403a", tip: "#7c795a", edge: "#c4632c", shade: 0.7 });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.635, to: 0.672, height: 0.085, shape: [[0, 0.5], [0.5, 0.9], [0.85, 1], [1, 0.6]], lean: 0.6, wave: 0, waves: 0, columns: 5, rows: EDGED_ROWS, colourAt: finColour,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.02, to: 0.56, height: 0.062, shape: [[0, 0.6], [0.12, 0.85], [0.5, 1], [0.85, 0.95], [1, 0.3]], lean: 0.5, wave: 0.008, waves: 3, columns: 38, rows: EDGED_ROWS, colourAt: finColour,
  });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.07], [0.2, 0.094], [0.5, 0.102], [0.8, 0.094], [1, 0.07]], spread: 0.78, cup: 0, columns: 14, rows: EDGED_ROWS, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.775, degrees: -34, outward: [0.6, -0.15, 0.8], across: [-0.8, 0.12, 0.6], lengths: [[0, 0.08], [0.3, 0.115], [0.7, 0.14], [1, 0.12]], spread: 0.55, root: 0.016, cup: 0.01, columns: 10, rows: EDGED_ROWS, colourAt: finColour,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.575, degrees: -62, outward: [0.7, -0.35, 0.55], across: [-0.7, 0.2, 0.6], lengths: scaleRows(LEAF_LENGTHS, 0.075), spread: 0.45, root: 0.01, cup: 0.005, columns: 6, rows: PLAIN_ROWS, colourAt: finColour,
  });
}

// The two long whiskers of the upper jaw, wrapped like the gun's grip and
// glowing at the tip, and the four short ones under the chin.
function addWelsWhiskers(THREE, kit, body, buckets) {
  for (const sign of [1, -1]) {
    const root = skinPoint(body, 0.955, 14, sign, 0.9);
    const bend = new THREE.Vector3(root.x - 0.11, root.y + 0.022, root.z + sign * 0.165);
    const tip = new THREE.Vector3(root.x - 0.25, root.y + 0.03, root.z + sign * 0.155);
    addTube(THREE, kit, buckets.solid, {
      points: [vectorToArray(root), [root.x + 0.055, root.y + 0.006, root.z + sign * 0.05], [root.x + 0.02, root.y + 0.018, root.z + sign * 0.125], vectorToArray(bend)],
      thick: 0.01, thin: 0.0056, segments: 12, rings: 6, base: "#d3c4a4", tip: "#8a7852",
    });
    addTube(THREE, kit, buckets.glow, { points: [vectorToArray(bend), [(bend.x + tip.x) / 2, bend.y + 0.002, bend.z + sign * 0.003], vectorToArray(tip)], thick: 0.0056, thin: 0.0025, segments: 5, rings: 5, base: "#ff5a0c", tip: "#ffe28a" });
    for (const chin of [[0.945, -58, 0.032], [0.915, -48, 0.058]]) {
      const start = skinPoint(body, chin[0], chin[1], sign, 0.95);
      addTube(THREE, kit, buckets.solid, {
        points: [vectorToArray(start), [start.x + 0.012, start.y - 0.034, start.z + sign * chin[2] * 0.5], [start.x - 0.012, start.y - 0.062, start.z + sign * chin[2]]],
        thick: 0.0062, thin: 0.0025, segments: 5, rings: 5, base: "#a89a78", tip: "#5d5440",
      });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ocellaris clownfish                                                  */
/* ------------------------------------------------------------------ */

// Clown-Splitter: a clownfish, orange with three white bars. The bars are the
// sword's pale steel with a groove down the blade, its side fins are the winged
// guard, and the black edges are the sword's navy grip with its white diamonds.
function buildClownfish(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.27, 0.004], [-0.12, 0.002], [0.06, 0.0], [0.24, 0.0], [0.43, 0.008]],
    profile: [
      [0, 0.058, 0.058, 0.02], [0.12, 0.071, 0.073, 0.036], [0.35, 0.122, 0.126, 0.062], [0.58, 0.148, 0.152, 0.08], [0.75, 0.136, 0.139, 0.083],
      [0.88, 0.098, 0.102, 0.07], [0.95, 0.064, 0.068, 0.053], [1, 0.038, 0.042, 0.036],
    ],
    noseRound: 0.055, tailRound: 0.01,
  });
  const navy = new THREE.Color("#10182f");
  const steel = new THREE.Color("#f3f6f7");
  const steelShade = new THREE.Color("#9aa6ad");
  const amber = new THREE.Color("#ffa23a");
  const deep = new THREE.Color("#e04a08");
  // Each bar as [its middle, half of its width, how far its middle bulges ahead].
  const bars = [[0.045, 0.034, 0.0], [0.4, 0.05, 0.062], [0.735, 0.041, -0.018]];
  assembleFish(THREE, kit, parts, {
    body, stations: 32, rings: 18, headFrom: 0.7, roughness: 0.26, metalness: 0.08,
    bend: { from: 0.1, swing: 0.13, wriggle: 0.01, isOnSide: true },
    detailAt(place, output) {
      output.lerp(amber, insideAmount(kit, -44, 14, 22, place.degrees) * 0.45);
      output.lerp(deep, scaleEdge(kit, place, 42, 20) * (1 - kit.smoothStep(0.76, 0.78, place.along)) * 0.3);
      for (const bar of bars) {
        const bulge = Math.exp(-Math.pow((place.degrees - 2) / 22, 2)) * bar[2];
        const offset = place.along - bar[0] - bulge * 0.5;
        const reach = bar[1] + Math.abs(bulge) * 0.5;
        const distance = Math.abs(offset);
        output.lerp(navy, 1 - kit.smoothStep(reach + 0.013, reach + 0.018, distance));
        const onBar = 1 - kit.smoothStep(reach - 0.002, reach + 0.002, distance);
        // Steel: brushed along the bar, with the blade's groove in its middle.
        const brushed = kit.valueNoise(place.along * 420, place.degrees * 0.05, parts.seed);
        output.lerp(steel, onBar);
        output.lerp(steelShade, onBar * (brushed * 0.35 + (1 - kit.smoothStep(0.008, 0.012, distance)) * 0.65));
      }
      return 0;
    },
    drawDetails(pen) {
      pen.line([[0.999, -4], [0.985, -12], [0.968, -20], [0.952, -24]], 2.6, "#7c2405");
      pen.line([[0.83, -46], [0.822, -14], [0.835, 22]], 1.6, "#c43f06");
    },
    addPieces(buckets) {
      addClownfishFins(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.88, degrees: 20, radius: 0.0265, sunk: 0.4, iris: "#ff8a2a", rim: "#10182f" });
    },
  });
}

// The clownfish's round fins, orange with a broad navy edge and white diamonds
// on it, and its side fins: stepped steel feathers, as on the sword's guard.
function addClownfishFins(THREE, body, buckets) {
  const rows = [0, 0.4, 0.66, 0.7, 0.82, 0.9, 1];
  const orange = new THREE.Color("#ff6a10");
  const pale = new THREE.Color("#ff9334");
  const navy = new THREE.Color("#10182f");
  const white = new THREE.Color("#f3f6f7");
  const edged = (unit, out, column, output) => {
    output.copy(orange).lerp(pale, out);
    if (column % 2 === 1) {
      output.multiplyScalar(0.82);
    }
    if (out > 0.68) {
      output.copy(navy);
    }
    if (out === 0.82 && column % 4 === 2) {
      output.copy(white);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.14, to: 0.72, height: 0.105, shape: [[0, 0.5], [0.12, 0.95], [0.3, 1], [0.46, 0.68], [0.62, 0.74], [0.85, 0.72], [1, 0.3]], lean: 0.4, wave: 0, waves: 0, columns: 32, rows, colourAt: edged,
  });
  addRidgeFin(body, buckets.fin, {
    side: "bottom", from: 0.14, to: 0.36, height: 0.105, shape: [[0, 0.5], [0.25, 0.98], [0.6, 1], [0.9, 0.7], [1, 0.35]], lean: 0.4, wave: 0, waves: 0, columns: 16, rows, colourAt: edged,
  });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.13], [0.15, 0.168], [0.5, 0.185], [0.85, 0.168], [1, 0.13]], spread: 0.66, cup: 0, columns: 20, rows, colourAt: edged,
  });
  addPairedFins(body, buckets.fin, {
    along: 0.56, degrees: -76, outward: [0.65, -0.75, 0.25], across: [0.7, 0.55, 0.1], lengths: scaleRows(LEAF_LENGTHS, 0.125), spread: 0.44, root: 0.012, cup: 0.005, columns: 8, rows, colourAt: edged,
  });
  const shine = new THREE.Color("#ffffff");
  const groove = new THREE.Color("#6d7a85");
  // Five feathers, each a step shorter than the one above it. Every feather is
  // three columns wide and ends in a dark line.
  const feathers = [];
  for (let column = 0; column <= 15; column += 1) {
    feathers.push([column / 15, 0.09 + 0.026 * Math.floor(column / 3.01)]);
  }
  addPairedFins(body, buckets.fin, {
    along: 0.665, degrees: -14, outward: [0.8, 0.12, 0.55], across: [0.0, 1, 0.0], lengths: feathers, spread: 0.5, root: 0.02, cup: 0.004, columns: 15, rows: PLAIN_ROWS,
    colourAt(unit, out, column, output) {
      output.copy(shine);
      if (column % 3 === 0) {
        output.copy(groove);
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Arctic char                                                          */
/* ------------------------------------------------------------------ */

// Char Light: an Arctic char, with pale spots on a dark back, a burning red
// belly and white front edges on its lower fins. The back is the auto rifle's
// violet, and spots, fin edges and the rifle's round dial are lit in its colours.
function buildChar(THREE, kit, parts) {
  const body = makeBody(THREE, kit, {
    points: [[-0.38, 0.008], [-0.2, 0.006], [0, 0.0], [0.2, -0.002], [0.48, -0.004]],
    profile: [
      [0, 0.032, 0.032, 0.013], [0.1, 0.036, 0.038, 0.022], [0.3, 0.071, 0.074, 0.044], [0.54, 0.097, 0.1, 0.061], [0.73, 0.087, 0.089, 0.061],
      [0.86, 0.064, 0.066, 0.052], [0.94, 0.044, 0.045, 0.039], [1, 0.025, 0.027, 0.026],
    ],
    noseRound: 0.045, tailRound: 0.01,
  });
  const violet = new THREE.Color("#4a2f9e");
  const cyan = new THREE.Color("#39c9d8");
  const magenta = new THREE.Color("#d8379c");
  const red = new THREE.Color("#ff3d1f");
  const orange = new THREE.Color("#ff8a1f");
  const plate = new THREE.Color("#a9ecee");
  const night = new THREE.Color("#1b1440");
  assembleFish(THREE, kit, parts, {
    body, stations: 36, rings: 18, headFrom: 0.74, roughness: 0.16, metalness: 0.26,
    bend: { from: 0.12, swing: 0.16, wriggle: 0.015, isOnSide: true },
    detailAt(place, output) {
      // A sheen like light through glass: cyan to violet to magenta down the side.
      const drift = (kit.valueNoise(place.along * 5, place.degrees * 0.02, parts.seed) - 0.5) * 22;
      const level = place.degrees + drift;
      output.copy(red).lerp(orange, insideAmount(kit, -68, -34, 14, level) * 0.55);
      output.lerp(magenta, kit.smoothStep(-34, -16, level));
      output.lerp(violet, kit.smoothStep(-18, 4, level));
      output.lerp(cyan, insideAmount(kit, 10, 24, 9, level) * 0.5);
      output.lerp(night, kit.smoothStep(34, 66, level) * 0.85);
      output.lerp(night, scaleEdge(kit, place, 80, 30) * (1 - kit.smoothStep(0.76, 0.78, place.along)) * 0.2);
      // The rifle's pale plate, a slanting strip high on the back.
      const slant = place.along - (place.degrees - 50) * 0.0014;
      output.lerp(plate, insideAmount(kit, 0.53, 0.73, 0.003, slant) * insideAmount(kit, 47, 63, 1.5, place.degrees));
      return 0;
    },
    drawDetails(pen) {
      // Round spots that change colour from the tail to the head.
      const lights = [["#ff9ae0", "#e0409c"], ["#d6a4ff", "#8a3cf0"], ["#9ff4ff", "#1fa8d0"], ["#c9ffe6", "#28c890"]];
      for (let row = 0; row < 4; row += 1) {
        for (let spot = 0; spot < 13; spot += 1) {
          const jitter = kit.cellHash(spot, row, parts.seed);
          const along = 0.075 + spot * 0.052 + (row % 2) * 0.026 + jitter * 0.012;
          const degrees = -14 + row * 17 + jitter * 7;
          const isOnDial = Math.hypot((along - 0.62) / 0.045, (degrees - 8) / 22) < 1;
          const isOnPlate = degrees > 40 && along > 0.5;
          if (along < 0.74 && !isOnDial && !isOnPlate) {
            const light = lights[(Math.floor(spot / 3) + row) % lights.length];
            const size = 0.0065 + jitter * 0.004;
            pen.shape(ringOutline(along, degrees, size, size * 640, 12), light[0], light[1]);
          }
        }
      }
      // The rifle's round dial.
      pen.shape(ringOutline(0.62, 8, 0.034, 20, 24), "#120d2c");
      pen.shape(ringOutline(0.62, 8, 0.028, 16.5, 24), "#b06cff", "#7a2cf0");
      pen.shape(ringOutline(0.62, 8, 0.021, 12.4, 24), "#1c1244");
      pen.shape(ringOutline(0.62, 8, 0.012, 7, 16), "#e2c4ff", "#a45cff");
      pen.line([[0.57, 55], [0.62, 55]], 2.6, "#15102e");
      drawGill(pen, 0.79, 0.026, -64, 40, "#160f38", "#d7b8ff");
      pen.line([[0.999, -6], [0.96, -13], [0.915, -18], [0.87, -20]], 2.6, "#1a1030");
    },
    addPieces(buckets) {
      addCharFins(THREE, body, buckets);
      addEyes(body, buckets, { along: 0.905, degrees: 24, radius: 0.0215, sunk: 0.38, iris: "#7df2ff", rim: "#120d2c" });
    },
  });
}

// The char's fins: dark ones above, and red ones below whose front edge is a
// line of white. The front edge is the last columns of each of them.
function addCharFins(THREE, body, buckets) {
  const dark = makeFinColour(THREE, { base: "#3a2a86", tip: "#7d5fe0", edge: "#7df2ff", shade: 0.74 });
  const red = makeFinColour(THREE, { base: "#e23a2a", tip: "#ff7a3a", shade: 0.8 });
  const white = new THREE.Color("#ffffff");
  const redFin = (unit, out, column, output) => {
    red(unit, out, column, output);
    if (unit > 0.84) {
      output.copy(white);
    }
  };
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.44, to: 0.58, height: 0.105, shape: [[0, 0.42], [0.5, 0.74], [0.88, 1], [1, 0.5]], lean: 0.5, wave: 0, waves: 0, columns: 12, rows: EDGED_ROWS, colourAt: dark,
  });
  addRidgeFin(body, buckets.fin, {
    side: "top", from: 0.165, to: 0.195, height: 0.044, shape: [[0, 0.75], [0.5, 1], [1, 0.45]], lean: 1.1, wave: 0, waves: 0, columns: 4, rows: PLAIN_ROWS, colourAt: dark,
  });
  addTailFin(body, buckets.fin, {
    start: 0.02, lengths: [[0, 0.17], [0.1, 0.182], [0.3, 0.145], [0.5, 0.112], [0.7, 0.145], [0.9, 0.182], [1, 0.17]], spread: 0.6, cup: 0, columns: 18, rows: EDGED_ROWS, colourAt: dark,
  });
  const lowerFin = { side: "bottom", from: 0.2, to: 0.31, height: 0.1, shape: [[0, 0.4], [0.5, 0.72], [0.9, 1], [1, 0.62]], lean: 0.6, wave: 0, waves: 0, rows: PLAIN_ROWS };
  addRidgeFin(body, buckets.fin, { ...lowerFin, columns: 10, colourAt: redFin });
  const pairs = [
    { along: 0.755, degrees: -48, outward: [0.8, -0.38, 0.45], across: [-0.35, -1, 0.1], lengths: scaleRows([[0, 0.62], [0.4, 0.85], [0.8, 1], [1, 0.94]], 0.125), spread: 0.32, root: 0.012, cup: 0.005 },
    { along: 0.45, degrees: -72, outward: [0.72, -0.65, 0.3], across: [-0.6, -0.65, 0.1], lengths: scaleRows([[0, 0.62], [0.4, 0.85], [0.8, 1], [1, 0.94]], 0.105), spread: 0.32, root: 0.01, cup: 0.004 },
  ];
  for (const pair of pairs) {
    addPairedFins(body, buckets.fin, { ...pair, columns: 8, rows: PLAIN_ROWS, colourAt: redFin });
  }
}


// How the wels lies: belly down, leaning back a little. The frog sits nearly
// upright. The thick fish lie a little higher than the usual pose has them, so
// they don't sink into the bank.
const BELLY_DOWN = 0.5;
const SITS_UP = 0.15;

export const families = {
  "pools-tench": { build: buildTench, flop: flopLongFish, restHeight: 0.08 },
  "pools-gourami": { build: buildGourami, flop: flopLongFish },
  "pools-goldfish": { build: buildGoldfish, flop: flopLongFish, restHeight: 0.13 },
  "pools-minnow": { build: buildMinnow, flop: flopLongFish },
  "pools-frog": { build: buildFrog, flop: flopFrog, restTilt: SITS_UP, restHeight: 0.15 },
  "pools-wels": { build: buildWels, flop: flopLongFish, restTilt: BELLY_DOWN, restHeight: 0.105 },
  "pools-clownfish": { build: buildClownfish, flop: flopLongFish, restHeight: 0.085 },
  "pools-char": { build: buildChar, flop: flopLongFish },
};

export const recipes = {
  "tencheun-force": {
    family: "pools-tench",
    colours: { back: "#4f5a1c", flank: "#98913a", belly: "#e6c968", fin: "#4c1a5e", pattern: "#ff9d23", eye: "#ff4a1c" },
    patterns: [],
    glow: "#ff9d23",
  },
  "trinity-ghoulrami": {
    family: "pools-gourami",
    colours: { back: "#2f86a8", flank: "#74bfdc", belly: "#d3eef4", fin: "#7fc9dc", pattern: "#8fe4ff", eye: "#ff9a2e" },
    patterns: [],
    glow: "#4fbfff",
  },
  "the-goldfishioned": {
    family: "pools-goldfish",
    colours: { back: "#ff7a10", flank: "#ff9a1e", belly: "#ffd98a", fin: "#ff8a24", pattern: "#dcdad2", eye: "#ffd45e" },
    patterns: [],
  },
  "luminnow": {
    family: "pools-minnow",
    colours: { back: "#e2e0e2", flank: "#fffdf8", belly: "#ffffff", fin: "#f4f2f3", pattern: "#ffc53a", eye: "#ffd766" },
    patterns: [],
    glow: "#e8a21c",
  },
  "froggy-notion": {
    family: "pools-frog",
    colours: { back: "#6f9c3a", flank: "#83ac46", belly: "#eef0d8", fin: "#55752f", pattern: "#c22a2c", eye: "#f2b92e" },
    patterns: [],
  },
  "lord-of-wels": {
    family: "pools-wels",
    colours: { back: "#2a3130", flank: "#5c624a", belly: "#e2d9b8", fin: "#2b2f2c", pattern: "#a9782c", eye: "#ffb53a" },
    patterns: [],
    glow: "#ff5a0a",
  },
  "clown-splitter": {
    family: "pools-clownfish",
    colours: { back: "#f05a0a", flank: "#ff7414", belly: "#ff9030", fin: "#ff6a10", pattern: "#f3f6f7", eye: "#ff8a2a" },
    patterns: [],
  },
  "char-light": {
    family: "pools-char",
    colours: { back: "#1b1440", flank: "#4a2f9e", belly: "#ff3d1f", fin: "#3a2a86", pattern: "#7df2ff", eye: "#7df2ff" },
    patterns: [],
    glow: "#7a2cf0",
  },
};
