// Fishing: more of our own animals: a clownfish and an Arctic char, each
// wearing something of the Destiny 2 weapon it is named after.
//
// They are built with the tools of slim.js: every body is a loft along a spine
// with a painted skin, fins are thin sheets with rays, and small solid things
// share one mesh, as do the glowing ones.
//
// Along a body, 0 is the tail and 1 the nose. Round a body, angles are in
// degrees on each flank: -90 is the belly, 0 the middle of the side and 90
// the back.

import {
  addEyes, addPairedFins, addRidgeFin, addTailFin, assembleFish, drawGill, flopLongFish, insideAmount, LEAF_LENGTHS, makeBody,
  makeFinColour, ringOutline, scaleRows,
} from "./slim.js";
import { scaleEdge } from "./garden.js";

/* ------------------------------------------------------------------ */
/* Shared parts                                                         */
/* ------------------------------------------------------------------ */

const PLAIN_ROWS = [0, 0.55, 1];
const EDGED_ROWS = [0, 0.5, 0.84, 0.86, 1];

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


// The thick fish lie a little higher than the usual pose has them, so they don't sink
// into the bank.

export const families = {
  "pools-clownfish": { build: buildClownfish, flop: flopLongFish, restHeight: 0.085 },
  "pools-char": { build: buildChar, flop: flopLongFish },
};

export const recipes = {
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
