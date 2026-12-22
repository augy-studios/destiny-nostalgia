// Fishing: seven fish of the open sea and the reef named after weapons
// (tailor, cobia, yellow jack, queen parrotfish, tarpon, sergeant major and
// humphead wrasse).
//
// They are built the way classic.js builds its fish: a smooth body lofted from
// a table, a skin painted pixel by pixel, thin fins with painted rays, a
// set-in eye with an iris, and lips or a real lower jaw. A flop moves the
// corners themselves along one smooth curve, so no fold shows. What makes each
// one its own species is its shape table (`spec`) and its painter (`look`),
// which also carries what it borrows from its weapon.
//
// Colours here are "inks": [red, green, blue] from 0 to 1, as seen on screen.
// Heights are in model units up from the line through the tail and nose;
// `along` runs from 0 at the tail to 1 at the nose, as in fish-models.js.

const SKIN_WIDTH = 640;
const SKIN_HEIGHT = 320;
const FIN_SHEET_WIDTH = 160;
const FIN_SLOT_HEIGHT = 64;
const FIN_SLOT_MARGIN = 5;
const BODY_RING_POINTS = 18;
const BODY_LENGTH_STEPS = 32;
// The spine that a flop bends: from beyond the tail fin to beyond the nose in
// even steps, turning about the shoulders (step SPINE_PIVOT).
const SPINE_START = -0.8;
const SPINE_STEP = 0.02;
const SPINE_STEPS = 68;
const SPINE_PIVOT = 45;
const BLACK_INK = [0.04, 0.045, 0.05];
const WHITE_INK = [1, 1, 1];

/* ------------------------------------------------------------------ */
/* Shape tables. A profile row is [along, height above the middle line, */
/* depth below it, half width]; `nose` is the length of the rounded     */
/* front end, and `bend` moves the middle line up or down. A ridge fin  */
/* row is [place from its tail end (0) to its head end (1), height]; a  */
/* fan fin row is [place from the top ray (0) to the bottom (1), x, y]. */
/* A side fin's `arch` curves it upwards like a sickle, and its `roll`  */
/* turns it flat, like a shark's.                                       */
/* ------------------------------------------------------------------ */

const TAILOR_SPEC = {
  profile: [[0, 0.028, 0.026, 0.011], [0.08, 0.033, 0.031, 0.014], [0.2, 0.064, 0.06, 0.027], [0.36, 0.104, 0.1, 0.044],
    [0.52, 0.128, 0.128, 0.057], [0.66, 0.131, 0.132, 0.062], [0.78, 0.113, 0.114, 0.059], [0.86, 0.09, 0.076, 0.052], [0.92, 0.068, 0.042, 0.044], [1, 0.04, 0.018, 0.031]],
  bend: [[0, 0], [1, 0]],
  nose: 0.045, sidePower: 1.02,
  gill: { along: 0.755, bulge: 0.05 },
  eye: { along: 0.898, height: 0.033, radius: 0.0225 },
  lips: { line: [[0.862, -0.056], [0.9, -0.04], [0.945, -0.025], [0.972, -0.016]], front: [0.491, -0.01], radius: 0.0072, isUpperOnly: true },
  jaw: [[0.79, -0.068, -0.11, 0.048], [0.84, -0.069, -0.116, 0.056], [0.89, -0.058, -0.104, 0.05], [0.95, -0.041, -0.081, 0.041], [1.018, -0.022, -0.052, 0.032]],
  jawNose: 0.04, hasTeeth: true,
  ridges: [
    { name: "spiny", side: "top", from: 0.47, to: 0.66, rake: 0.5, spines: 8, notch: 0.4, rows: [[0, 0.018], [0.3, 0.04], [0.7, 0.056], [0.9, 0.048], [1, 0.02]] },
    { name: "soft", side: "top", from: 0.12, to: 0.455, rake: 0.55, rays: 24, rows: [[0, 0.026], [0.4, 0.038], [0.75, 0.058], [0.92, 0.07], [1, 0.03]] },
    { name: "anal", side: "bottom", from: 0.12, to: 0.44, rake: 0.55, rays: 24, rows: [[0, 0.026], [0.4, 0.036], [0.75, 0.055], [0.92, 0.067], [1, 0.03]] },
  ],
  tail: { root: 0.026, bow: 0.012, rays: 19, rows: [[0, -0.205, 0.172], [0.0625, -0.195, 0.146], [0.1875, -0.136, 0.076], [0.3125, -0.1, 0.034], [0.5, -0.082, 0]] },
  pectoral: { along: 0.725, height: -0.03, root: 0.017, swing: 0.45, droop: 0.16, rays: 13, rows: [[0, -0.125, 0.018], [0.2, -0.125, 0.002], [0.5, -0.1, -0.024], [0.8, -0.066, -0.036], [1, -0.03, -0.032]] },
  pelvic: { along: 0.69, height: -0.118, root: 0.011, swing: 0.3, droop: 0.5, rays: 6, rows: [[0, -0.085, 0.008], [0.3, -0.095, -0.01], [0.7, -0.062, -0.026], [1, -0.028, -0.02]] },
};

const COBIA_SPEC = {
  profile: [[0, 0.027, 0.026, 0.013], [0.1, 0.035, 0.034, 0.021], [0.25, 0.059, 0.058, 0.039], [0.42, 0.083, 0.084, 0.058],
    [0.58, 0.096, 0.098, 0.072], [0.72, 0.094, 0.095, 0.081], [0.83, 0.077, 0.08, 0.083], [0.92, 0.055, 0.06, 0.074], [1, 0.032, 0.038, 0.056]],
  bend: [[0, 0], [0.75, 0], [1, -0.006]],
  nose: 0.055, sidePower: 0.86,
  gill: { along: 0.765, bulge: 0.045 },
  eye: { along: 0.905, height: 0.007, radius: 0.0155 },
  lips: { line: [[0.895, -0.032], [0.94, -0.026], [0.976, -0.019]], front: [0.488, -0.015], radius: 0.0085, lowerBack: -0.75 },
  ridges: [
    { name: "spiny", side: "top", from: 0.5, to: 0.7, rake: 0.75, spines: 8, notch: 0.97, rows: [[0, 0.034], [0.3, 0.046], [0.7, 0.05], [1, 0.036]] },
    { name: "soft", side: "top", from: 0.09, to: 0.485, rake: 0.85, rays: 26, rows: [[0, 0.02], [0.45, 0.032], [0.75, 0.066], [0.92, 0.108], [1, 0.03]] },
    { name: "anal", side: "bottom", from: 0.1, to: 0.4, rake: 0.85, rays: 20, rows: [[0, 0.02], [0.45, 0.028], [0.75, 0.058], [0.92, 0.09], [1, 0.026]] },
  ],
  tail: { root: 0.027, bow: 0.012, rays: 17, rows: [[0, -0.215, 0.188], [0.0625, -0.176, 0.146], [0.1875, -0.108, 0.078], [0.3125, -0.076, 0.036], [0.5, -0.064, 0]] },
  pectoral: { along: 0.745, height: -0.03, root: 0.024, swing: 1, droop: 0.56, roll: 1.4, rays: 15, rows: [[0, -0.23, -0.03], [0.12, -0.205, -0.032], [0.4, -0.135, -0.04], [0.75, -0.07, -0.042], [1, -0.03, -0.034]] },
  pelvic: { along: 0.69, height: -0.088, root: 0.012, swing: 0.36, droop: 0.42, rays: 6, rows: [[0, -0.1, 0.008], [0.3, -0.108, -0.01], [0.7, -0.07, -0.026], [1, -0.03, -0.02]] },
};

const YELLOW_JACK_SPEC = {
  profile: [[0, 0.019, 0.018, 0.014], [0.07, 0.021, 0.02, 0.016], [0.15, 0.042, 0.04, 0.021], [0.28, 0.1, 0.099, 0.036],
    [0.44, 0.153, 0.152, 0.05], [0.58, 0.173, 0.168, 0.058], [0.7, 0.168, 0.16, 0.06], [0.81, 0.143, 0.134, 0.056], [0.9, 0.107, 0.098, 0.047], [0.96, 0.077, 0.069, 0.039], [1, 0.057, 0.05, 0.033]],
  bend: [[0, 0], [0.65, 0], [1, -0.026]],
  nose: 0.05, sidePower: 1.08,
  gill: { along: 0.74, bulge: 0.05 },
  eye: { along: 0.882, height: 0.03, radius: 0.0255 },
  lips: { line: [[0.93, -0.054], [0.955, -0.048], [0.978, -0.039]], front: [0.49, -0.033], radius: 0.0078, lowerBack: -0.1 },
  ridges: [
    { name: "spiny", side: "top", from: 0.565, to: 0.68, rake: 0.6, spines: 7, notch: 0.34, rows: [[0, 0.016], [0.4, 0.048], [0.8, 0.068], [1, 0.03]] },
    { name: "soft", side: "top", from: 0.085, to: 0.55, rake: 0.85, rays: 28, rows: [[0, 0.02], [0.5, 0.03], [0.78, 0.056], [0.93, 0.118], [1, 0.035]] },
    { name: "anal", side: "bottom", from: 0.085, to: 0.485, rake: 0.85, rays: 25, rows: [[0, 0.02], [0.5, 0.029], [0.76, 0.054], [0.92, 0.112], [1, 0.032]] },
  ],
  tail: { root: 0.018, bow: 0.014, rays: 19, rows: [[0, -0.235, 0.205], [0.0625, -0.208, 0.166], [0.1875, -0.128, 0.078], [0.3125, -0.086, 0.034], [0.5, -0.066, 0]] },
  pectoral: { along: 0.72, height: -0.028, root: 0.018, swing: 0.3, droop: 0.12, arch: 0.034, rays: 15, rows: [[0, -0.29, -0.05], [0.12, -0.235, -0.036], [0.4, -0.13, -0.034], [0.75, -0.07, -0.036], [1, -0.03, -0.03]] },
  pelvic: { along: 0.68, height: -0.148, root: 0.011, swing: 0.28, droop: 0.5, rays: 6, rows: [[0, -0.085, 0.008], [0.3, -0.092, -0.01], [0.7, -0.06, -0.026], [1, -0.028, -0.02]] },
};

const PARROTFISH_SPEC = {
  profile: [[0, 0.064, 0.062, 0.02], [0.08, 0.067, 0.065, 0.027], [0.2, 0.096, 0.092, 0.042], [0.36, 0.146, 0.136, 0.06],
    [0.52, 0.178, 0.162, 0.075], [0.66, 0.184, 0.166, 0.083], [0.78, 0.168, 0.152, 0.08], [0.88, 0.134, 0.122, 0.067], [0.95, 0.098, 0.086, 0.053], [1, 0.074, 0.062, 0.044]],
  bend: [[0, 0], [0.7, 0], [1, -0.024]],
  nose: 0.065, sidePower: 1,
  gill: { along: 0.745, bulge: 0.05 },
  eye: { along: 0.862, height: 0.052, radius: 0.0205 },
  lips: { line: [[0.945, -0.05], [0.962, -0.046], [0.98, -0.04]], front: [0.489, -0.036], radius: 0.0105, gap: 2.2, lowerBack: 0.2 },
  ridges: [
    { name: "back", side: "top", from: 0.11, to: 0.765, rake: 0.42, spines: 9, spinyFrom: 0.52, notch: 0.12, rays: 14, rows: [[0, 0.03], [0.06, 0.078], [0.2, 0.082], [0.55, 0.074], [0.9, 0.068], [1, 0.026]] },
    { name: "anal", side: "bottom", from: 0.12, to: 0.42, rake: 0.5, rays: 12, rows: [[0, 0.028], [0.1, 0.074], [0.4, 0.076], [0.85, 0.06], [1, 0.022]] },
  ],
  tail: { root: 0.061, bow: 0.012, rays: 15, rows: [[0, -0.255, 0.158], [0.0625, -0.172, 0.124], [0.1875, -0.126, 0.08], [0.3125, -0.112, 0.042], [0.5, -0.108, 0]] },
  pectoral: { along: 0.7, height: -0.05, root: 0.026, swing: 0.5, droop: 0.12, rays: 14, rows: [[0, -0.155, 0.056], [0.2, -0.165, 0.03], [0.5, -0.135, -0.018], [0.78, -0.088, -0.044], [1, -0.038, -0.042]] },
  pelvic: { along: 0.665, height: -0.148, root: 0.012, swing: 0.3, droop: 0.56, rays: 6, rows: [[0, -0.12, 0.01], [0.3, -0.115, -0.012], [0.7, -0.075, -0.03], [1, -0.032, -0.022]] },
};

const TARPON_SPEC = {
  profile: [[0, 0.036, 0.034, 0.013], [0.08, 0.043, 0.041, 0.017], [0.22, 0.078, 0.078, 0.031], [0.38, 0.117, 0.131, 0.048],
    [0.54, 0.133, 0.16, 0.06], [0.68, 0.124, 0.161, 0.064], [0.79, 0.103, 0.138, 0.06], [0.86, 0.083, 0.1, 0.054], [0.92, 0.065, 0.062, 0.047], [1, 0.042, 0.022, 0.034]],
  bend: [[0, 0], [0.7, 0], [1, 0.022]],
  nose: 0.045, sidePower: 1.06,
  gill: { along: 0.745, bulge: 0.055 },
  eye: { along: 0.888, height: 0.046, radius: 0.0295 },
  lips: { line: [[0.84, -0.052], [0.89, -0.026], [0.94, 0.0], [0.972, 0.014]], front: [0.49, 0.021], radius: 0.0072, isUpperOnly: true },
  jaw: [[0.765, -0.062, -0.126, 0.05], [0.83, -0.062, -0.124, 0.056], [0.89, -0.04, -0.096, 0.05], [0.95, -0.007, -0.06, 0.042], [1.016, 0.022, -0.016, 0.033]],
  jawNose: 0.045,
  ridges: [
    { name: "back", side: "top", from: 0.42, to: 0.545, rake: 0.55, rays: 12, rows: [[0, 0.05], [0.3, 0.064], [0.7, 0.122], [0.92, 0.15], [1, 0.06]] },
    { name: "anal", side: "bottom", from: 0.12, to: 0.31, rake: 0.65, rays: 20, rows: [[0, 0.028], [0.45, 0.036], [0.8, 0.09], [0.94, 0.102], [1, 0.03]] },
  ],
  tail: { root: 0.034, bow: 0.014, rays: 19, rows: [[0, -0.255, 0.225], [0.0625, -0.232, 0.184], [0.1875, -0.15, 0.09], [0.3125, -0.106, 0.04], [0.5, -0.086, 0]] },
  pectoral: { along: 0.725, height: -0.096, root: 0.015, swing: 0.36, droop: 0.26, rays: 13, rows: [[0, -0.155, 0.012], [0.2, -0.145, -0.004], [0.5, -0.105, -0.024], [0.8, -0.062, -0.032], [1, -0.028, -0.026]] },
  pelvic: { along: 0.5, height: -0.138, root: 0.012, swing: 0.28, droop: 0.4, rays: 9, rows: [[0, -0.095, 0.006], [0.3, -0.095, -0.01], [0.7, -0.062, -0.026], [1, -0.028, -0.02]] },
};

const SERGEANT_SPEC = {
  profile: [[0, 0.047, 0.045, 0.014], [0.07, 0.052, 0.05, 0.018], [0.16, 0.099, 0.093, 0.029], [0.28, 0.176, 0.162, 0.045],
    [0.42, 0.238, 0.216, 0.059], [0.56, 0.262, 0.24, 0.069], [0.68, 0.252, 0.234, 0.072], [0.79, 0.212, 0.203, 0.067], [0.88, 0.156, 0.154, 0.056], [0.95, 0.103, 0.103, 0.044], [1, 0.07, 0.068, 0.036]],
  bend: [[0, 0], [0.65, 0], [1, -0.01]],
  nose: 0.05, sidePower: 1.08,
  gill: { along: 0.735, bulge: 0.045 },
  eye: { along: 0.868, height: 0.044, radius: 0.029 },
  lips: { line: [[0.957, -0.018], [0.97, -0.012], [0.984, -0.005]], front: [0.492, 0.001], radius: 0.0082, lowerBack: 0.3 },
  ridges: [
    { name: "back", side: "top", from: 0.15, to: 0.73, rake: 0.72, spines: 13, spinyFrom: 0.38, notch: 0.24, rays: 13, rows: [[0, 0.03], [0.09, 0.07], [0.22, 0.138], [0.32, 0.112], [0.42, 0.08], [0.75, 0.078], [0.95, 0.055], [1, 0.024]] },
    { name: "anal", side: "bottom", from: 0.16, to: 0.42, rake: 0.72, rays: 12, rows: [[0, 0.03], [0.2, 0.064], [0.52, 0.13], [0.72, 0.1], [0.94, 0.05], [1, 0.02]] },
  ],
  tail: { root: 0.044, bow: 0.016, rays: 15, rows: [[0, -0.215, 0.158], [0.0625, -0.212, 0.138], [0.1875, -0.168, 0.084], [0.3125, -0.132, 0.042], [0.5, -0.114, 0]] },
  pectoral: { along: 0.7, height: -0.04, root: 0.021, swing: 0.4, droop: 0.12, rays: 14, rows: [[0, -0.19, 0.056], [0.14, -0.185, 0.026], [0.4, -0.14, -0.02], [0.75, -0.085, -0.044], [1, -0.032, -0.038]] },
  pelvic: { along: 0.655, height: -0.216, root: 0.014, swing: 0.26, droop: 0.56, rays: 6, rows: [[0, -0.17, 0.004], [0.3, -0.125, -0.016], [0.7, -0.075, -0.034], [1, -0.03, -0.024]] },
};

const HUMPHEAD_SPEC = {
  profile: [[0, 0.078, 0.076, 0.024], [0.08, 0.083, 0.081, 0.033], [0.2, 0.1293, 0.1187, 0.052], [0.36, 0.1848, 0.165, 0.072],
    [0.52, 0.2112, 0.1914, 0.087], [0.65, 0.2167, 0.1958, 0.094], [0.73, 0.22, 0.18, 0.095], [0.78, 0.25, 0.1654, 0.095], [0.825, 0.268, 0.148, 0.094], [0.86, 0.268, 0.137, 0.092], [0.89, 0.25, 0.126, 0.088], [0.915, 0.21, 0.115, 0.079], [0.937, 0.162, 0.104, 0.073], [0.96, 0.117, 0.092, 0.064], [1, 0.076, 0.068, 0.05]],
  extraRings: [0.815, 0.84, 0.875, 0.898, 0.92],
  bend: [[0, 0], [0.65, 0], [1, -0.042]],
  nose: 0.05, sidePower: 0.96,
  gill: { along: 0.72, bulge: 0.055 },
  eye: { along: 0.862, height: 0.045, radius: 0.025 },
  lips: { line: [[0.932, -0.074], [0.955, -0.067], [0.98, -0.058]], front: [0.498, -0.053], radius: 0.0225, gap: 0.98, lowerBack: 0.15 },
  ridges: [
    { name: "back", side: "top", from: 0.09, to: 0.735, rake: 0.8, spines: 9, spinyFrom: 0.55, notch: 0.12, rays: 15, rows: [[0, 0.035], [0.05, 0.08], [0.13, 0.148], [0.24, 0.112], [0.45, 0.07], [0.85, 0.042], [1, 0.016]] },
    { name: "anal", side: "bottom", from: 0.1, to: 0.42, rake: 0.8, rays: 13, rows: [[0, 0.035], [0.1, 0.08], [0.26, 0.142], [0.48, 0.1], [0.85, 0.056], [1, 0.02]] },
  ],
  tail: { root: 0.075, bow: 0.01, rays: 15, rows: [[0, -0.12, 0.13], [0.125, -0.17, 0.112], [0.3125, -0.2, 0.06], [0.5, -0.208, 0]] },
  pectoral: { along: 0.69, height: -0.03, root: 0.03, swing: 0.5, droop: 0.08, rays: 14, rows: [[0, -0.13, 0.066], [0.25, -0.165, 0.036], [0.5, -0.16, -0.012], [0.75, -0.12, -0.054], [1, -0.05, -0.058]] },
  pelvic: { along: 0.64, height: -0.17, root: 0.013, swing: 0.28, droop: 0.5, rays: 6, rows: [[0, -0.15, 0.008], [0.3, -0.125, -0.014], [0.7, -0.08, -0.034], [1, -0.034, -0.024]] },
};

/* ------------------------------------------------------------------ */
/* Inks and small pattern helpers                                       */
/* ------------------------------------------------------------------ */

// Turns "#rrggbb" into an ink.
function inkOf(hexColour) {
  const ink = [];
  for (const start of [1, 3, 5]) {
    ink.push(parseInt(hexColour.slice(start, start + 2), 16) / 255);
  }
  return ink;
}

// Every colour of a table as an ink, under the same names.
function inksOf(colours) {
  const inks = {};
  for (const name of Object.keys(colours)) {
    inks[name] = inkOf(colours[name]);
  }
  return inks;
}

// Mixes `target` into `ink` by `amount` (0 to 1), changing `ink`.
function mixInk(ink, target, amount) {
  if (amount <= 0) {
    return;
  }
  const blend = Math.min(amount, 1);
  for (let channel = 0; channel < 3; channel += 1) {
    ink[channel] = ink[channel] + (target[channel] - ink[channel]) * blend;
  }
}

// 0 below `low`, 1 above `high`, a smooth curve between.
function rise(low, high, value) {
  const fraction = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return fraction * fraction * (3 - 2 * fraction);
}

// 1 within `inner` of the middle of a line or dot, 0 beyond `outer`.
function near(distance, inner, outer) {
  return 1 - rise(inner, outer, Math.abs(distance));
}

// How far a point is from a line of [along, height] corners.
function distanceToLine(corners, along, height) {
  let nearest = Infinity;
  for (let index = 0; index < corners.length - 1; index += 1) {
    const start = corners[index];
    const end = corners[index + 1];
    const runAlong = end[0] - start[0];
    const runHeight = end[1] - start[1];
    const share = ((along - start[0]) * runAlong + (height - start[1]) * runHeight) / (runAlong * runAlong + runHeight * runHeight);
    const place = Math.min(Math.max(share, 0), 1);
    const distance = Math.hypot(along - start[0] - runAlong * place, height - start[1] - runHeight * place);
    nearest = Math.min(nearest, distance);
  }
  return nearest;
}

// How deep a point lies inside a closed shape of [along, height] corners: more
// than 0 inside, less than 0 outside.
function depthInside(corners, along, height) {
  let isInside = false;
  let last = corners[corners.length - 1];
  for (const corner of corners) {
    if ((corner[1] > height) !== (last[1] > height)) {
      const crossing = corner[0] + ((height - corner[1]) / (last[1] - corner[1])) * (last[0] - corner[0]);
      if (along < crossing) {
        isInside = !isInside;
      }
    }
    last = corner;
  }
  const distance = distanceToLine(corners.concat([corners[0]]), along, height);
  if (isInside) {
    return distance;
  }
  return -distance;
}

// How far `value` is from the middle of its cell when cells are `spacing` wide.
function offCentre(value, spacing) {
  const cell = value / spacing;
  return (cell - Math.floor(cell) - 0.5) * spacing;
}

// Makes a smooth curve through table rows (reading one column), which never
// overshoots them. Returns a function of the position.
function curveThrough(rows, column) {
  const slopes = [];
  const steps = [];
  for (let index = 0; index < rows.length - 1; index += 1) {
    steps.push((rows[index + 1][column] - rows[index][column]) / (rows[index + 1][0] - rows[index][0]));
  }
  slopes.push(steps[0]);
  for (let index = 1; index < rows.length - 1; index += 1) {
    let slope = 0;
    if (steps[index - 1] * steps[index] > 0) {
      slope = (2 * steps[index - 1] * steps[index]) / (steps[index - 1] + steps[index]);
    }
    slopes.push(slope);
  }
  slopes.push(steps[steps.length - 1]);
  return function readCurve(position) {
    let index = 0;
    while (index < rows.length - 2 && position > rows[index + 1][0]) {
      index = index + 1;
    }
    const start = rows[index];
    const end = rows[index + 1];
    const width = end[0] - start[0];
    const blend = Math.min(Math.max((position - start[0]) / width, 0), 1);
    const squared = blend * blend;
    const cubed = squared * blend;
    return (2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * width * slopes[index]
      + (3 * squared - 2 * cubed) * end[column] + (cubed - squared) * width * slopes[index + 1];
  };
}

/* ------------------------------------------------------------------ */
/* The body's shape                                                     */
/* ------------------------------------------------------------------ */

// How much of its full size the body has at `along`: 1 except over the
// rounded nose, where it closes like the end of an egg.
function noseShare(along, noseLength) {
  const distance = 1 - along;
  if (distance >= noseLength) {
    return 1;
  }
  const inward = 1 - Math.max(distance, 0) / noseLength;
  return Math.max(Math.sqrt(Math.max(1 - inward * inward, 0)), 0.01);
}

// Turns a spec's profile into a surface that can be asked for any point.
function makeSurface(spec) {
  const topCurve = curveThrough(spec.profile, 1);
  const bottomCurve = curveThrough(spec.profile, 2);
  const widthCurve = curveThrough(spec.profile, 3);
  const bendCurve = curveThrough(spec.bend, 1);
  const surface = {
    // The size of the body at one place: middle height, top, bottom, half width.
    sizeAt(along) {
      const share = noseShare(along, spec.nose);
      return { middle: bendCurve(along), top: topCurve(along) * share, bottom: bottomCurve(along) * share, width: widthCurve(along) * share };
    },
    // The point at `along` and `angle` round the body (0 is the +z flank, a quarter turn is the back).
    pointAt(along, angle) {
      const size = surface.sizeAt(along);
      const sine = Math.sin(angle);
      const cosine = Math.cos(angle);
      let reach = size.top;
      if (sine < 0) {
        reach = size.bottom;
      }
      return [along - 0.5, size.middle + sine * reach, Math.sign(cosine) * Math.pow(Math.abs(cosine), spec.sidePower) * size.width];
    },
    // The way the surface faces there, measured from points close by.
    normalAt(along, angle) {
      const nudge = 0.004;
      const ahead = surface.pointAt(Math.min(along + nudge, 0.9999), angle);
      const behind = surface.pointAt(Math.max(along - nudge, 0), angle);
      const over = surface.pointAt(along, angle + 0.03);
      const under = surface.pointAt(along, angle - 0.03);
      const lengthways = [ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]];
      const around = [over[0] - under[0], over[1] - under[1], over[2] - under[2]];
      const normal = [
        lengthways[1] * around[2] - lengthways[2] * around[1],
        lengthways[2] * around[0] - lengthways[0] * around[2],
        lengthways[0] * around[1] - lengthways[1] * around[0],
      ];
      const length = Math.max(Math.hypot(normal[0], normal[1], normal[2]), 0.0000001);
      return [normal[0] / length, normal[1] / length, normal[2] / length];
    },
    // The place on one flank (`side` 1 or -1) at a given height, with its normal.
    flankAt(along, height, side) {
      const size = surface.sizeAt(along);
      let reach = size.top;
      if (height < size.middle) {
        reach = size.bottom;
      }
      let angle = Math.asin(Math.min(Math.max((height - size.middle) / reach, -0.98), 0.98));
      if (side < 0) {
        angle = Math.PI - angle;
      }
      return { position: surface.pointAt(along, angle), normal: surface.normalAt(along, angle) };
    },
    // The height of the back ("top") or belly ("bottom") edge.
    edgeAt(along, side) {
      const size = surface.sizeAt(along);
      if (side === "top") {
        return size.middle + size.top;
      }
      return size.middle - size.bottom;
    },
  };
  return surface;
}

// The rings of the body, from the tail to the nose. They crowd towards the
// nose, where the shape turns fastest; a spec may ask for `extraRings`.
function ringPlaces(spec) {
  const places = [];
  for (let step = 0; step <= BODY_LENGTH_STEPS; step += 1) {
    places.push(1 - Math.pow(1 - step / BODY_LENGTH_STEPS, 1.45));
  }
  if (spec.extraRings !== undefined) {
    places.push(...spec.extraRings);
    places.sort((first, second) => {
      return first - second;
    });
  }
  return places;
}

// The whole body. The tail end is closed by a last tiny ring inside the tail fin.
function bodyGeometry(THREE, spec, surface) {
  const rings = [{ along: 0, share: 0.01, shift: -0.016 }];
  for (const along of ringPlaces(spec)) {
    rings.push({ along, share: 1, shift: 0 });
  }
  const rowLength = BODY_RING_POINTS + 1;
  const positions = [];
  const normals = [];
  const texturePlaces = [];
  for (const ring of rings) {
    const middle = surface.sizeAt(ring.along).middle;
    for (let step = 0; step < rowLength; step += 1) {
      const turn = step / BODY_RING_POINTS;
      const angle = -Math.PI / 2 + turn * Math.PI * 2;
      const point = surface.pointAt(ring.along, angle);
      const normal = surface.normalAt(ring.along, angle);
      positions.push(point[0] + ring.shift, middle + (point[1] - middle) * ring.share, point[2] * ring.share);
      normals.push(normal[0], normal[1], normal[2]);
      texturePlaces.push(ring.along, turn);
    }
  }
  const indices = [];
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    for (let step = 0; step < BODY_RING_POINTS; step += 1) {
      const first = ring * rowLength + step;
      const third = first + rowLength;
      indices.push(first, third, first + 1, first + 1, third, third + 1);
    }
  }
  return geometryFrom(THREE, positions, normals, texturePlaces, indices);
}

// A geometry from plain lists; without normals they are worked out.
function geometryFrom(THREE, positions, normals, texturePlaces, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(texturePlaces), 2));
  geometry.setIndex(indices);
  if (normals === null) {
    geometry.computeVertexNormals();
  } else {
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(normals), 3));
  }
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Painting                                                             */
/* ------------------------------------------------------------------ */

// A picture to paint on, with a second one for what glows.
function makePaper(width, height, hasGlow) {
  const paper = { width, height, colourImage: new ImageData(width, height), glowImage: null };
  if (hasGlow) {
    paper.glowImage = new ImageData(width, height);
  }
  return paper;
}

// Writes one ink (and its glow) to a pixel.
function setPixel(paper, column, row, ink, glow) {
  const base = (row * paper.width + column) * 4;
  for (let channel = 0; channel < 3; channel += 1) {
    paper.colourImage.data[base + channel] = Math.round(Math.min(Math.max(ink[channel], 0), 1) * 255);
  }
  paper.colourImage.data[base + 3] = 255;
  if (paper.glowImage !== null) {
    for (let channel = 0; channel < 3; channel += 1) {
      paper.glowImage.data[base + channel] = Math.round(Math.min(Math.max(glow[channel], 0), 1) * 255);
    }
    paper.glowImage.data[base + 3] = 255;
  }
}

// Turns a painted image into a texture.
function textureFrom(THREE, image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d").putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A lit material showing a painted paper. A model's dispose() frees each
// material and its `map`; the glow picture is freed along with the material.
function paperMaterial(THREE, paper, roughness, metalness) {
  const material = new THREE.MeshStandardMaterial({ map: textureFrom(THREE, paper.colourImage), roughness, metalness });
  if (paper.glowImage !== null) {
    const glowTexture = textureFrom(THREE, paper.glowImage);
    material.emissiveMap = glowTexture;
    material.emissive = new THREE.Color("#ffffff");
    material.emissiveIntensity = 1.15;
    material.addEventListener("dispose", () => {
      glowTexture.dispose();
    });
  }
  return material;
}

// Works out where a point lies on its scale: 0 at the scale's rear edge, up
// to 0.5 where the next one covers it. `centred` is 1 on the scale's middle line.
function readScale(point, columns, rows) {
  const row = (point.turn + 1) * 0.5 * rows;
  const lowerRow = Math.floor(row);
  point.scaleTone = 1;
  for (const index of [lowerRow, lowerRow + 1]) {
    const across = row - index;
    const column = point.along * columns + (Math.abs(index) % 2) * 0.5;
    let tone = column - Math.floor(column) - across * across * 0.5;
    if (tone < 0) {
      tone = tone + 1;
    }
    if (tone < point.scaleTone) {
      point.scaleTone = tone;
      point.scaleMiddle = 1 - Math.abs(across);
    }
  }
}

// Paints the whole skin. Each flank is the mirror of the other, so half of it
// is worked out and written twice.
function paintSkin(kit, spec, look, surface, inks, seed) {
  let width = SKIN_WIDTH;
  let height = SKIN_HEIGHT;
  if (look.skinWidth !== undefined) {
    width = look.skinWidth;
    height = look.skinHeight;
  }
  const paper = makePaper(width, height, look.hasGlow === true);
  const point = {
    along: 0, height: 0, turn: 0, vertical: 0, headward: 0, scaleTone: 0, scaleMiddle: 0,
    // Smooth noise, the same for the same fish every time.
    noise(size, layer) {
      return kit.valueNoise(point.along / size + 40, point.height / size + 40, seed + layer);
    },
  };
  const ink = [0, 0, 0];
  const glow = [0, 0, 0];
  const halfHeight = height / 2;
  for (let column = 0; column < width; column += 1) {
    point.along = (column + 0.5) / width;
    const size = surface.sizeAt(point.along);
    for (let row = 0; row < halfHeight; row += 1) {
      point.turn = ((row + 0.5) / halfHeight) * 2 - 1;
      point.vertical = Math.sin(point.turn * Math.PI * 0.5);
      let reach = size.top;
      if (point.vertical < 0) {
        reach = size.bottom;
      }
      point.height = size.middle + point.vertical * reach;
      const gillShape = Math.max(1 - Math.pow((point.vertical + 0.05) / 0.92, 2), 0);
      point.headward = point.along - (spec.gill.along - spec.gill.bulge * gillShape);
      glow[0] = 0;
      glow[1] = 0;
      glow[2] = 0;
      paintSkinPoint(spec, look, point, inks, ink, glow);
      setPixel(paper, column, height - 1 - row, ink, glow);
      setPixel(paper, column, row, ink, glow);
    }
  }
  return paper;
}

// Paints one point of the skin: countershading, the fish's own pattern, the
// scales, the lines of the head, then the details that sit on top.
function paintSkinPoint(spec, look, point, inks, ink, glow) {
  for (let channel = 0; channel < 3; channel += 1) {
    ink[channel] = inks.belly[channel];
  }
  mixInk(ink, inks.flank, rise(look.bellyLine - 0.32, look.bellyLine + 0.18, point.vertical));
  mixInk(ink, inks.back, rise(look.backLine - 0.3, look.backLine + 0.35, point.vertical));
  look.paintPattern(point, inks, ink, glow);
  const scaled = (1 - rise(-0.012, 0.004, point.headward)) * rise(0.0, 0.06, point.along) * rise(-1, -0.6, point.vertical);
  if (scaled > 0) {
    readScale(point, look.scaleColumns, look.scaleRows);
    mixInk(ink, look.scaleEdgeInk, (1 - rise(0.02, 0.16, point.scaleTone)) * look.scaleStrength * scaled);
    // Dark markings shine less, or their scales would turn them grey.
    const brightness = ink[0] * 0.3 + ink[1] * 0.6 + ink[2] * 0.1;
    mixInk(ink, WHITE_INK, near(point.scaleTone - 0.24, 0.02, 0.14) * look.scaleShine * scaled * rise(0.05, 0.4, brightness));
    if (look.paintScale !== undefined) {
      look.paintScale(point, inks, ink, scaled);
    }
  }
  paintHeadLines(spec, point, ink);
  if (look.paintDetail !== undefined) {
    look.paintDetail(point, inks, ink, glow);
  }
  if (spec.jaw !== undefined && point.along > spec.jaw[1][0]) {
    // The roof of the open mouth, above the separate lower jaw.
    const lipLine = curveOfLips(spec, point.along);
    mixInk(ink, [0.3, 0.09, 0.09], rise(0.002, 0.008, lipLine - point.height) * rise(spec.jaw[1][0] + 0.015, spec.jaw[1][0] + 0.035, point.along));
  }
}

// The height of the edge of the mouth at `along`.
function curveOfLips(spec, along) {
  const corners = spec.lips.line;
  let index = 0;
  while (index < corners.length - 2 && along > corners[index + 1][0]) {
    index = index + 1;
  }
  const share = Math.min(Math.max((along - corners[index][0]) / (corners[index + 1][0] - corners[index][0]), 0), 1.6);
  return corners[index][1] + (corners[index + 1][1] - corners[index][1]) * share;
}

// The gill cover's edge, the cheek plate, the nostril and the shade round the eye.
function paintHeadLines(spec, point, ink) {
  const headward = point.headward;
  if (headward > -0.05 && headward < 0.09) {
    const shown = rise(-0.98, -0.75, point.vertical) * (1 - rise(0.62, 0.82, point.vertical));
    mixInk(ink, BLACK_INK, near(headward + 0.002, 0.0015, 0.007) * 0.72 * shown);
    mixInk(ink, BLACK_INK, rise(-0.04, -0.003, headward) * (1 - rise(-0.003, 0.001, headward)) * 0.3 * shown);
    mixInk(ink, WHITE_INK, near(headward - 0.0095, 0.001, 0.008) * 0.24 * shown);
    const isCheek = rise(-0.85, -0.6, point.vertical) * (1 - rise(0.05, 0.3, point.vertical));
    mixInk(ink, BLACK_INK, near(headward - 0.056, 0.001, 0.007) * 0.3 * isCheek);
  }
  if (point.along > 0.8) {
    const eye = spec.eye;
    const eyeDistance = Math.hypot(point.along - eye.along, point.height - eye.height) / eye.radius;
    mixInk(ink, BLACK_INK, (1 - rise(0.95, 1.35, eyeDistance)) * 0.55);
    const nostril = Math.hypot((point.along - eye.along - eye.radius * 1.75) * 0.8, point.height - eye.height - eye.radius * 0.15);
    mixInk(ink, BLACK_INK, near(nostril, 0.002, 0.0045) * 0.75);
  }
}

/* ------------------------------------------------------------------ */
/* Fins                                                                 */
/* ------------------------------------------------------------------ */

// Paints every fin of the fish on one sheet, a slot each.
function paintFins(look, fins, inks) {
  const paper = makePaper(FIN_SHEET_WIDTH, FIN_SLOT_HEIGHT * fins.length, look.hasFinGlow === true);
  const ink = [0, 0, 0];
  const glow = [0, 0, 0];
  const usable = FIN_SLOT_HEIGHT - FIN_SLOT_MARGIN * 2;
  for (let slot = 0; slot < fins.length; slot += 1) {
    const fin = fins[slot];
    for (let row = 0; row < FIN_SLOT_HEIGHT; row += 1) {
      const reach = Math.min(Math.max((row + 0.5 - FIN_SLOT_MARGIN) / usable, 0), 1);
      for (let column = 0; column < FIN_SHEET_WIDTH; column += 1) {
        const unit = (column + 0.5) / FIN_SHEET_WIDTH;
        for (let channel = 0; channel < 3; channel += 1) {
          ink[channel] = inks.fin[channel];
          glow[channel] = 0;
        }
        const ray = rayAt(fin, unit);
        mixInk(ink, inks.finTip, rise(0.35, 1, reach) * 0.85);
        look.paintFin(fin.name, unit, reach, ray, inks, ink, glow);
        mixInk(ink, BLACK_INK, (1 - ray.line) * 0.2 * rise(0.05, 0.4, reach));
        mixInk(ink, WHITE_INK, ray.line * 0.13);
        mixInk(ink, BLACK_INK, (1 - rise(0, 0.2, reach)) * 0.22);
        setPixel(paper, column, paper.height - 1 - (slot * FIN_SLOT_HEIGHT + row), ink, glow);
      }
    }
  }
  return paper;
}

// Whether a place on a fin is on a ray or spine (`line` 1) or the skin
// between them (0), and whether it is in the spiny part.
function rayAt(fin, unit) {
  let spinyFrom = 1.1;
  if (fin.spines !== undefined) {
    spinyFrom = 0;
    if (fin.spinyFrom !== undefined) {
      spinyFrom = fin.spinyFrom;
    }
  }
  if (unit >= spinyFrom) {
    const place = ((unit - spinyFrom) / (1 - spinyFrom)) * fin.spines;
    return { line: near(place - Math.round(place), 0.06, 0.2), isSpiny: true };
  }
  const place = unit * fin.rays;
  return { line: near(place - Math.round(place), 0.06, 0.34), isSpiny: false };
}

// A thin fin from columns of { unit, base: [x, y], tip: [x, y] }, closed all
// round and thickest at its root, in `steps` strips from root to tip (a fan
// needs more than a ridge, or its painted rays bend). `bow` rounds the two
// lobes outwards and `arch` lifts the middle of every ray, a short one less.
// Its picture is
// slot `slot` of the sheet.
function finGeometry(THREE, columns, steps, bow, arch, slot, slotCount) {
  const positions = [];
  const texturePlaces = [];
  const indices = [];
  const first = columns[0];
  const last = columns[columns.length - 1];
  const middle = columns[Math.floor(columns.length / 2)];
  const isForward = (last.base[0] - first.base[0]) * (middle.tip[1] - middle.base[1]) - (last.base[1] - first.base[1]) * (middle.tip[0] - middle.base[0]) > 0;
  let longest = 0;
  for (const column of columns) {
    longest = Math.max(longest, Math.hypot(column.tip[0] - column.base[0], column.tip[1] - column.base[1]));
  }
  for (const face of [1, -1]) {
    const start = positions.length / 3;
    for (const column of columns) {
      const length = Math.hypot(column.tip[0] - column.base[0], column.tip[1] - column.base[1]);
      const edge = Math.min(1, Math.min(column.unit, 1 - column.unit) * 9);
      for (let step = 0; step <= steps; step += 1) {
        const reach = step / steps;
        const bowed = Math.sin(reach * Math.PI) * (bow * (1 - 2 * column.unit) + arch * length / longest);
        positions.push(column.base[0] + (column.tip[0] - column.base[0]) * reach, column.base[1] + (column.tip[1] - column.base[1]) * reach + bowed, face * 0.0055 * (1 - reach) * edge);
        const slotPlace = slot * FIN_SLOT_HEIGHT + FIN_SLOT_MARGIN + reach * (FIN_SLOT_HEIGHT - FIN_SLOT_MARGIN * 2);
        texturePlaces.push(column.unit, slotPlace / (slotCount * FIN_SLOT_HEIGHT));
      }
    }
    for (let column = 0; column < columns.length - 1; column += 1) {
      for (let step = 0; step < steps; step += 1) {
        const corner = start + column * (steps + 1) + step;
        const beside = corner + steps + 1;
        if ((face === 1) === isForward) {
          indices.push(corner, beside, corner + 1, corner + 1, beside, beside + 1);
        } else {
          indices.push(corner, corner + 1, beside, corner + 1, beside + 1, beside);
        }
      }
    }
  }
  return geometryFrom(THREE, positions, null, texturePlaces, indices);
}

// The columns of a back or belly fin that stands on the edge of the body.
// Spines stand tall with the skin dipping between them.
function ridgeColumns(surface, fin) {
  const units = [];
  const heightCurve = curveThrough(fin.rows, 1);
  let spinyFrom = 0;
  if (fin.spines === undefined) {
    spinyFrom = 1;
  } else if (fin.spinyFrom !== undefined) {
    spinyFrom = fin.spinyFrom;
  }
  if (spinyFrom > 0) {
    const softSteps = Math.max(Math.round((fin.to - fin.from) * spinyFrom * 28), 5);
    for (let step = 0; step < softSteps; step += 1) {
      units.push({ unit: (step / softSteps) * spinyFrom, share: 1 });
    }
  }
  if (spinyFrom < 1) {
    for (let half = 0; half < fin.spines * 2; half += 1) {
      let share = 1;
      if (half % 2 === 1) {
        share = 1 - fin.notch;
      }
      units.push({ unit: spinyFrom + (1 - spinyFrom) * (half / (fin.spines * 2)), share });
    }
  }
  units.push({ unit: 1, share: 1 });
  let direction = 1;
  if (fin.side === "bottom") {
    direction = -1;
  }
  const columns = [];
  for (const entry of units) {
    columns.push(ridgeColumnAt(surface, fin, heightCurve, direction, entry.unit, entry.share));
  }
  return columns;
}

// One column of a ridge fin.
function ridgeColumnAt(surface, fin, heightCurve, direction, unit, share) {
  const along = fin.from + (fin.to - fin.from) * unit;
  const edge = surface.edgeAt(along, fin.side);
  const height = heightCurve(unit) * share;
  return { unit, along, base: [along - 0.5, edge - direction * 0.012], tip: [along - 0.5 - height * fin.rake, edge + direction * height] };
}

// The columns of a fan (tail, side and belly fins), spreading from a short
// root at the origin towards -x. A tail's rows are its upper half, mirrored.
function fanColumns(fin, isMirrored) {
  const rows = [];
  for (const row of fin.rows) {
    rows.push(row);
  }
  if (isMirrored) {
    for (let index = fin.rows.length - 2; index >= 0; index -= 1) {
      const row = fin.rows[index];
      rows.push([1 - row[0], row[1], -row[2]]);
    }
  }
  let count = 8;
  if (isMirrored) {
    count = 16;
  }
  const lengthCurve = curveThrough(rows, 1);
  const heightCurve = curveThrough(rows, 2);
  const columns = [];
  for (let step = 0; step <= count; step += 1) {
    const unit = step / count;
    columns.push({ unit, base: [0.006, fin.root * (1 - 2 * unit)], tip: [lengthCurve(unit), heightCurve(unit)] });
  }
  return columns;
}

/* ------------------------------------------------------------------ */
/* Eyes, lips and jaws                                                  */
/* ------------------------------------------------------------------ */

// Paints an eye as rings from the pupil out: pupil, a bright ring, the iris
// and a dark rim.
function eyeMaterial(THREE, look, inks) {
  const paper = makePaper(32, 64, look.hasEyeGlow === true);
  const ink = [0, 0, 0];
  const glow = [0, 0, 0];
  for (let row = 0; row < 64; row += 1) {
    const outward = (row + 0.5) / 64;
    for (let column = 0; column < 32; column += 1) {
      const streak = 0.5 + 0.5 * Math.sin((column / 32) * Math.PI * 2 * 9 + outward * 5);
      for (let channel = 0; channel < 3; channel += 1) {
        ink[channel] = inks.pupil[channel];
        glow[channel] = 0;
      }
      const isIris = rise(look.pupilSize - 0.02, look.pupilSize + 0.02, outward);
      mixInk(ink, inks.eye, isIris);
      mixInk(ink, BLACK_INK, isIris * streak * 0.16);
      mixInk(ink, inks.eyeRing, near(outward - look.pupilSize - 0.05, 0.02, 0.05));
      mixInk(ink, BLACK_INK, rise(0.68, 0.86, outward) * 0.85);
      if (look.hasEyeGlow === true) {
        mixInk(glow, inks.eyeRing, near(outward - look.pupilSize - 0.05, 0.03, 0.14) * 0.9);
      }
      setPixel(paper, column, row, ink, glow);
    }
  }
  return paperMaterial(THREE, paper, 0.12, 0);
}

// Sets an eye into each side of the head, with a small catch light.
function addEyes(THREE, builder) {
  const { spec, look, inks, surface } = builder;
  const eye = spec.eye;
  const geometry = new THREE.SphereGeometry(eye.radius, 18, 7, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const material = eyeMaterial(THREE, look, inks);
  const lightGeometry = new THREE.SphereGeometry(eye.radius * 0.17, 6, 4);
  const lightMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  for (const side of [1, -1]) {
    const place = surface.flankAt(eye.along, eye.height, side);
    const facing = new THREE.Vector3(place.normal[0] * 0.8, place.normal[1] * 0.6, place.normal[2]).normalize();
    const ball = new THREE.Mesh(geometry, material);
    ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), facing);
    ball.position.set(place.position[0], place.position[1], place.position[2]).addScaledVector(facing, -eye.radius * 0.5);
    builder.attach(ball);
    const catchLight = new THREE.Mesh(lightGeometry, lightMaterial);
    const lift = new THREE.Vector3(0.32, 0.46, side * 0.8).normalize();
    catchLight.position.copy(ball.position).addScaledVector(lift, eye.radius * 0.93);
    builder.attach(catchLight);
  }
}

// A tube along points. `shape` holds rows of [place along it (0 to 1), share
// of the full radius there].
function taperedTube(THREE, points, radius, shape, segments) {
  const vectors = [];
  for (const point of points) {
    vectors.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vectors);
  const shareCurve = curveThrough(shape, 1);
  const ringPoints = 6;
  const geometry = new THREE.TubeGeometry(curve, segments, radius, ringPoints, false);
  const position = geometry.getAttribute("position");
  for (let ring = 0; ring <= segments; ring += 1) {
    const unit = ring / segments;
    const centre = curve.getPointAt(unit);
    const share = shareCurve(unit);
    for (let step = 0; step <= ringPoints; step += 1) {
      const index = ring * (ringPoints + 1) + step;
      position.setXYZ(index, centre.x + (position.getX(index) - centre.x) * share, centre.y + (position.getY(index) - centre.y) * share, centre.z + (position.getZ(index) - centre.z) * share);
    }
  }
  return geometry;
}

// How a lip swells from the corners of the mouth to its middle.
const LIP_SHAPE = [[0, 0.3], [0.25, 0.78], [0.5, 1], [0.75, 0.78], [1, 0.3]];

// Lips: a tube from one corner of the mouth round the front to the other,
// above the mouth line and (unless the fish has a jaw piece) below it. `gap`
// parts them, and a `lowerBack` below 0 pushes the lower one forwards.
function addLips(THREE, builder) {
  const { spec, look, surface } = builder;
  const lips = spec.lips;
  let gap = 0.75;
  if (lips.gap !== undefined) {
    gap = lips.gap;
  }
  const levels = [{ lift: gap, back: 0, colour: look.lipColour }];
  if (lips.isUpperOnly !== true) {
    levels.push({ lift: -gap, back: lips.lowerBack, colour: look.lowerLipColour });
  }
  for (const level of levels) {
    const lift = level.lift * lips.radius;
    const points = [];
    for (const corner of lips.line) {
      const place = surface.flankAt(corner[0] - lips.radius * level.back, corner[1] + lift, 1).position;
      points.push([place[0], place[1], place[2] - lips.radius * 0.35]);
    }
    const mirrored = [];
    for (const point of points) {
      mirrored.unshift([point[0], point[1], -point[2]]);
    }
    points.push([lips.front[0] - lips.radius * level.back, lips.front[1] + lift, 0]);
    const material = new THREE.MeshStandardMaterial({ color: level.colour, roughness: 0.45, metalness: look.metalness });
    const tube = new THREE.Mesh(taperedTube(THREE, points.concat(mirrored), lips.radius, LIP_SHAPE, 16), material);
    builder.attach(tube);
  }
}

// A separate lower jaw for a fish with a big, open mouth: a scoop with a dark
// red floor, whose rear end is tucked into the head.
function addJaw(THREE, builder) {
  const { spec, look, inks } = builder;
  const rows = spec.jaw;
  const rimCurve = curveThrough(rows, 1);
  const chinCurve = curveThrough(rows, 2);
  const widthCurve = curveThrough(rows, 3);
  const start = rows[0][0];
  const length = rows[rows.length - 1][0] - start;
  const steps = 10;
  const ringPoints = 12;
  const positions = [];
  const texturePlaces = [];
  const indices = [];
  for (let step = 0; step <= steps; step += 1) {
    const along = start + length * (1 - Math.pow(1 - step / steps, 1.5));
    const share = noseShare(1 - (start + length - along), spec.jawNose);
    const rim = rimCurve(along);
    const depth = (rim - chinCurve(along)) * (0.25 + 0.75 * share);
    for (let turn = 0; turn <= ringPoints; turn += 1) {
      const angle = -Math.PI / 2 + (turn / ringPoints) * Math.PI * 2;
      const sine = Math.sin(angle);
      let height = rim + sine * depth;
      if (sine > 0) {
        height = rim - sine * Math.min(depth * 0.3, 0.012);
      }
      positions.push(along - 0.5, height, Math.cos(angle) * widthCurve(along) * share);
      texturePlaces.push(step / steps, turn / ringPoints);
      if (step < steps && turn < ringPoints) {
        const corner = step * (ringPoints + 1) + turn;
        const ahead = corner + ringPoints + 1;
        indices.push(corner, ahead, corner + 1, corner + 1, ahead, ahead + 1);
      }
    }
  }
  let mouthInk = [0.42, 0.13, 0.12];
  if (look.mouthInk !== undefined) {
    mouthInk = look.mouthInk;
  }
  const paper = makePaper(16, 64, false);
  const ink = [0, 0, 0];
  for (let row = 0; row < 64; row += 1) {
    const turn = (row + 0.5) / 64;
    const fromChin = Math.min(turn, 1 - turn) * 4;
    for (let column = 0; column < 16; column += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        ink[channel] = inks.belly[channel];
      }
      mixInk(ink, inks.jaw, rise(0.3, 0.85, fromChin));
      mixInk(ink, inkOf(look.lipColour), near(fromChin - 0.95, 0.06, 0.12) * 0.7);
      mixInk(ink, mouthInk, rise(1.04, 1.1, fromChin));
      setPixel(paper, column, 63 - row, ink, ink);
    }
  }
  const jaw = new THREE.Mesh(geometryFrom(THREE, positions, null, texturePlaces, indices), paperMaterial(THREE, paper, look.roughness, look.metalness));
  builder.attach(jaw);
  if (spec.hasTeeth === true) {
    addTeeth(THREE, builder, { rimCurve, widthCurve, start, length });
  }
}

// Small pointed teeth along the lower jaw, and longer ones hanging from above.
function addTeeth(THREE, builder, jaw) {
  const { spec, surface } = builder;
  const material = new THREE.MeshStandardMaterial({ color: "#f6f3e6", roughness: 0.3 });
  const geometry = new THREE.ConeGeometry(0.0032, 0.014, 4);
  for (const side of [1, -1]) {
    for (let index = 0; index < 5; index += 1) {
      const along = 0.888 + index * 0.0205;
      const share = noseShare(1 - (jaw.start + jaw.length - along), spec.jawNose);
      const lower = new THREE.Mesh(geometry, material);
      lower.position.set(along - 0.5, jaw.rimCurve(along) + 0.0035, side * (jaw.widthCurve(along) * share - 0.004));
      builder.attach(lower);
      const upperAlong = along - 0.004;
      const upperPlace = surface.flankAt(upperAlong, curveOfLips(spec, upperAlong), side).position;
      const upper = new THREE.Mesh(geometry, material);
      upper.rotation.x = Math.PI;
      upper.position.set(upperPlace[0], upperPlace[1] - 0.006, upperPlace[2] - side * 0.003);
      builder.attach(upper);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Putting a fish together                                              */
/* ------------------------------------------------------------------ */

// Joins every mesh of the fish that wears the same material into one, with its
// corners in body space, so few things are drawn and one bend moves them all.
function joinMeshes(THREE, meshes) {
  const bundles = new Map();
  for (const mesh of meshes) {
    if (!bundles.has(mesh.material)) {
      bundles.set(mesh.material, { positions: [], normals: [], texturePlaces: [], indices: [], hasRim: false });
    }
    const bundle = bundles.get(mesh.material);
    bundle.hasRim = bundle.hasRim || mesh.userData.hasRim === true;
    const start = bundle.positions.length / 3;
    mesh.updateMatrix();
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
    for (const [name, list] of [["position", bundle.positions], ["normal", bundle.normals], ["uv", bundle.texturePlaces]]) {
      for (const value of geometry.getAttribute(name).array) {
        list.push(value);
      }
    }
    for (const index of geometry.getIndex().array) {
      bundle.indices.push(start + index);
    }
  }
  const joined = [];
  for (const [material, bundle] of bundles) {
    const mesh = new THREE.Mesh(geometryFrom(THREE, bundle.positions, bundle.normals, bundle.texturePlaces, bundle.indices), material);
    mesh.userData.hasRim = bundle.hasRim;
    joined.push(mesh);
  }
  return joined;
}

// Adds a pair of side or belly fins, each turned flat by its roll, then
// drooped, then swung out from the body.
function addPairedFins(THREE, builder, fin, slot, slotCount, material) {
  let arch = 0;
  if (fin.arch !== undefined) {
    arch = fin.arch;
  }
  let roll = 0;
  if (fin.roll !== undefined) {
    roll = fin.roll;
  }
  const geometry = finGeometry(THREE, fanColumns(fin, false), 3, 0, arch, slot, slotCount);
  for (const side of [1, -1]) {
    const place = builder.surface.flankAt(fin.along, fin.height, side).position;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(place[0], place[1], place[2] - side * 0.004);
    mesh.rotation.set(side * roll, side * fin.swing, fin.droop, "YZX");
    builder.attach(mesh);
  }
}

// The builder of one family: the shared parts, then the look's own extras.
function builderFor(look) {
  return function build(THREE, kit, parts) {
    const { recipe, spec, groups, seed } = parts;
    const inks = inksOf(recipe.colours);
    const surface = makeSurface(spec);
    const meshes = [];
    // Adds a mesh made in body space to the fish.
    const attach = (mesh) => {
      meshes.push(mesh);
    };
    const builder = { recipe, spec, look, inks, surface, attach };
    const skinMaterial = paperMaterial(THREE, paintSkin(kit, spec, look, surface, inks, seed), look.roughness, look.metalness);
    const body = new THREE.Mesh(bodyGeometry(THREE, spec, surface), skinMaterial);
    body.userData.hasRim = true;
    attach(body);
    const fins = spec.ridges.concat([{ ...spec.tail, name: "tail" }, { ...spec.pectoral, name: "pectoral" }, { ...spec.pelvic, name: "pelvic" }]);
    const finMaterial = paperMaterial(THREE, paintFins(look, fins, inks), 0.5, look.metalness * 0.5);
    for (let slot = 0; slot < fins.length; slot += 1) {
      const fin = fins[slot];
      if (fin.name === "tail") {
        const tail = new THREE.Mesh(finGeometry(THREE, fanColumns(fin, true), 4, fin.bow, 0, slot, fins.length), finMaterial);
        tail.position.x = -0.5;
        attach(tail);
      } else if (fin.along !== undefined) {
        addPairedFins(THREE, builder, fin, slot, fins.length, finMaterial);
      } else {
        attach(new THREE.Mesh(finGeometry(THREE, ridgeColumns(surface, fin), 2, 0, 0, slot, fins.length), finMaterial));
      }
    }
    addEyes(THREE, builder);
    addLips(THREE, builder);
    if (spec.jaw !== undefined) {
      addJaw(THREE, builder);
    }
    if (look.addExtras !== undefined) {
      look.addExtras(THREE, builder);
    }
    const joined = joinMeshes(THREE, meshes);
    groups.front.add(...joined);
    groups.front.userData.bend = makeBender(joined);
  };
}

// Returns bend(seconds, amount), which moves every corner of the meshes along
// a swaying spine; an amount of 0 puts them back exactly.
function makeBender(meshes) {
  const parts = [];
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute("position");
    const normal = mesh.geometry.getAttribute("normal");
    parts.push({ position, normal, restPosition: position.array.slice(), restNormal: normal.array.slice() });
  }
  // For each step of the spine: where it goes and how far it turns.
  const turns = new Float32Array(SPINE_STEPS + 1);
  const places = new Float32Array(SPINE_STEPS + 1);
  const sways = new Float32Array(SPINE_STEPS + 1);
  // Bends the spine: the tail swings most and follows a moment later, and the
  // head nods a little the other way.
  function bendSpine(seconds, amount) {
    const pivotPlace = SPINE_START + SPINE_PIVOT * SPINE_STEP;
    turns[SPINE_PIVOT] = 0;
    places[SPINE_PIVOT] = pivotPlace;
    sways[SPINE_PIVOT] = 0;
    for (const direction of [-1, 1]) {
      for (let step = SPINE_PIVOT + direction; step >= 0 && step <= SPINE_STEPS; step += direction) {
        const distance = Math.abs(step - SPINE_PIVOT) * SPINE_STEP;
        let turn = Math.sin(seconds * 15 - distance * 1.9) * 1.75 * distance * amount;
        if (direction > 0) {
          turn = Math.sin(seconds * 15) * -0.45 * distance * amount;
        }
        const middleTurn = (turn + turns[step - direction]) * 0.5;
        turns[step] = turn;
        places[step] = places[step - direction] + direction * SPINE_STEP * Math.cos(middleTurn);
        sways[step] = sways[step - direction] - direction * SPINE_STEP * Math.sin(middleTurn);
      }
    }
  }
  // Moves the corners of one mesh with the spine.
  function movePart(part) {
    for (let index = 0; index < part.restPosition.length; index += 3) {
      const depth = part.restPosition[index + 2];
      const reach = Math.min(Math.max((part.restPosition[index] - SPINE_START) / SPINE_STEP, 0), SPINE_STEPS - 0.001);
      const step = Math.floor(reach);
      const share = reach - step;
      const turn = turns[step] + (turns[step + 1] - turns[step]) * share;
      const sine = Math.sin(turn);
      const cosine = Math.cos(turn);
      part.position.array[index] = places[step] + (places[step + 1] - places[step]) * share + depth * sine;
      part.position.array[index + 2] = sways[step] + (sways[step + 1] - sways[step]) * share + depth * cosine;
      const normalX = part.restNormal[index];
      const normalZ = part.restNormal[index + 2];
      part.normal.array[index] = normalX * cosine + normalZ * sine;
      part.normal.array[index + 2] = normalZ * cosine - normalX * sine;
    }
  }
  return function bend(seconds, amount) {
    if (amount !== 0) {
      bendSpine(seconds, amount);
    }
    for (const part of parts) {
      if (amount === 0) {
        part.position.array.set(part.restPosition);
        part.normal.array.set(part.restNormal);
      } else {
        movePart(part);
      }
      part.position.needsUpdate = true;
      part.normal.needsUpdate = true;
    }
  };
}

// Flops a fish of this file in one smooth curve. Tipped back it curves the
// other way, so the first swing still lifts the tail off the bank.
function flopInCurve(groups, seconds, amount) {
  let strength = amount;
  if (groups.isTippedBack) {
    strength = -amount;
  }
  groups.front.userData.bend(seconds, strength);
}

/* ------------------------------------------------------------------ */
/* Standing Tailor: tailor (bluefish) wearing the teal panel with bare  */
/* grey metal edges of the Standing Tall pulse rifle over its back.     */
/* ------------------------------------------------------------------ */

const TAILOR_PLATE = [[0.2, 0.3], [0.235, 0.05], [0.3, 0.034], [0.5, 0.034], [0.53, 0.05], [0.665, 0.05], [0.7, 0.3]];

const TAILOR_LOOK = {
  bellyLine: -0.42, backLine: 0.4, roughness: 0.27, metalness: 0.1,
  scaleColumns: 46, scaleRows: 34, scaleStrength: 0.2, scaleShine: 0.24, scaleEdgeInk: [0.16, 0.26, 0.28],
  pupilSize: 0.42, lipColour: "#5f7f80", lowerLipColour: "#c9d4d2",
  // A cool sheen along the silver side.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.pattern, near(point.vertical - 0.16, 0.05, 0.4) * 0.3);
    mixInk(ink, WHITE_INK, near(point.vertical + 0.22, 0.03, 0.3) * 0.4);
  },
  // The saddle plate with its metal edge, seams and bolts, a grey gill edge,
  // and the tailor's dark blotch at the root of the side fin.
  paintDetail(point, inks, ink) {
    if (point.height > 0 && point.along > 0.18 && point.along < 0.72) {
      const depth = depthInside(TAILOR_PLATE, point.along, point.height);
      mixInk(ink, BLACK_INK, near(depth, 0.0005, 0.006) * 0.55);
      mixInk(ink, inks.plate, rise(-0.001, 0.001, depth));
      mixInk(ink, inks.plateLight, near(depth - 0.02, 0.002, 0.018) * rise(0, 0.004, depth) * 0.4);
      const seam = Math.min(Math.abs(point.along - 0.36 - point.height * 0.25), Math.abs(point.along - 0.515 + point.height * 0.2));
      mixInk(ink, inks.steelDark, near(seam, 0.001, 0.003) * rise(0.004, 0.006, depth));
      mixInk(ink, inks.steel, near(depth - 0.005, 0.0035, 0.005));
      for (const bolt of [[0.258, 0.062], [0.345, 0.052], [0.49, 0.052], [0.64, 0.067]]) {
        const distance = Math.hypot(point.along - bolt[0], point.height - bolt[1]);
        mixInk(ink, inks.steelDark, near(distance, 0.0045, 0.0062));
        mixInk(ink, inks.steel, near(distance, 0.0028, 0.0042));
      }
    }
    const isHead = rise(0.01, 0.05, point.headward);
    mixInk(ink, inks.back, isHead * rise(-0.1, 0.5, point.vertical) * 0.5);
    mixInk(ink, inks.steel, near(point.headward - 0.012, 0.006, 0.01) * near(point.vertical, 0.5, 0.75) * 0.55);
    const blotch = Math.hypot(point.along - 0.712, (point.height + 0.018) * 0.8);
    mixInk(ink, inks.steelDark, near(blotch, 0.017, 0.03) * 0.92);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.steel, ray.line * 0.8);
    } else if (name === "tail") {
      mixInk(ink, inks.plate, rise(0.72, 0.95, reach) * 0.6);
      mixInk(ink, inks.steelDark, near(unit - 0.5, 0.05, 0.3) * rise(0.4, 1, reach) * 0.4);
    } else if (name === "pelvic" || name === "anal") {
      mixInk(ink, inks.belly, 0.5);
    }
  },
};

/* ------------------------------------------------------------------ */
/* King Cobia-4fr: cobia with the mint upper shell, vented silver       */
/* barrel shroud and red slashes of the King Cobra-4fr fusion rifle.    */
/* ------------------------------------------------------------------ */

const COBIA_SLASHES = [
  [[0.335, 0.011], [0.317, -0.013]],
  [[0.362, 0.012], [0.344, -0.014]],
  [[0.389, 0.013], [0.371, -0.015]],
];

const COBIA_LOOK = {
  bellyLine: -0.62, backLine: 0.62, roughness: 0.34, metalness: 0.08,
  scaleColumns: 60, scaleRows: 40, scaleStrength: 0.1, scaleShine: 0.1, scaleEdgeInk: [0.08, 0.1, 0.08],
  pupilSize: 0.36, lipColour: "#4a4233", lowerLipColour: "#8d8870",
  // The two dark bands from the snout to the tail, with pale ones between.
  paintPattern(point, inks, ink) {
    const level = point.vertical;
    mixInk(ink, inks.shell, near(level - 0.36, 0.14, 0.2));
    mixInk(ink, inks.pattern, near(level - 0.02, 0.15, 0.22));
    mixInk(ink, inks.shell, near(level + 0.28, 0.08, 0.14) * 0.9);
    mixInk(ink, inks.pattern, near(level + 0.47, 0.055, 0.12) * 0.75);
    // Over the head the bands run together into brown.
    mixInk(ink, inks.back, rise(0.03, 0.12, point.headward) * rise(0.1, 0.35, level) * 0.85);
    mixInk(ink, inks.back, rise(0.5, 0.75, point.noise(0.05, 1)) * rise(0.45, 0.7, level) * 0.35);
  },
  // The upper pale band is the barrel shroud: silver edges and two rows of
  // vents. The red slashes sit on the dark band below it.
  paintDetail(point, inks, ink) {
    const level = point.vertical;
    const shown = rise(0.13, 0.15, point.along) * (1 - rise(-0.035, -0.03, point.headward));
    if (shown > 0 && level > 0.05 && level < 0.7) {
      mixInk(ink, inks.silver, near(level - 0.36, 0.2, 0.215) * shown);
      mixInk(ink, inks.shell, near(level - 0.36, 0.13, 0.15) * shown);
      mixInk(ink, inks.steel, near(Math.abs(level - 0.36) - 0.215, 0.006, 0.022) * shown * 0.85);
      const row = Math.round((level - 0.36) / 0.14 + 0.5) - 0.5;
      const vent = Math.hypot(Math.max(Math.abs(offCentre(point.along + row * 0.013, 0.026)) - 0.004, 0), (level - 0.36 - row * 0.14) * 0.085);
      mixInk(ink, inks.steel, near(vent, 0.0026, 0.0044) * shown * near(row, 0.6, 0.7) * rise(0.16, 0.165, point.along) * (1 - rise(-0.045, -0.04, point.headward)));
    }
    if (point.along > 0.29 && point.along < 0.42 && Math.abs(point.height) < 0.04) {
      let distance = Infinity;
      for (const slash of COBIA_SLASHES) {
        distance = Math.min(distance, distanceToLine(slash, point.along, point.height));
      }
      mixInk(ink, inks.slash, near(distance, 0.0062, 0.008));
    }
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.silver, rise(0.35, 0.7, reach) * 0.75);
    } else if (name === "tail") {
      mixInk(ink, inks.shell, rise(0.86, 0.96, reach) * near(unit - 0.5, 0.25, 0.42) * 0.8);
    } else if (name === "anal" || name === "pelvic") {
      mixInk(ink, inks.shell, 0.35 * (1 - reach));
    } else if (name === "soft") {
      mixInk(ink, inks.shell, rise(0.86, 0.96, reach) * 0.6);
    } else if (name === "pectoral") {
      mixInk(ink, inks.shell, rise(0.72, 0.9, reach) * 0.75);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Yellow Jack-3au: yellow jack with the brick red panel, black frame   */
/* and hooked black fins of the Yellowjacket-3au auto rifle.            */
/* ------------------------------------------------------------------ */

const JACK_PANEL = [[0.672, 0.106], [0.56, 0.106], [0.53, 0.083], [0.43, 0.066], [0.3, 0.031], [0.2, 0.0085], [0.2, 0.002], [0.33, 0.013], [0.46, 0.029], [0.49, 0.024], [0.6, 0.034], [0.617, 0.052], [0.683, 0.052]];

const YELLOW_JACK_LOOK = {
  bellyLine: -0.55, backLine: 0.62, roughness: 0.27, metalness: 0.1,
  scaleColumns: 48, scaleRows: 40, scaleStrength: 0.16, scaleShine: 0.24, scaleEdgeInk: [0.5, 0.36, 0.05],
  pupilSize: 0.42, lipColour: "#b99a36", lowerLipColour: "#ead98a",
  // Silver showing through the yellow of the lower side.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.silver, near(point.vertical + 0.32, 0.1, 0.42) * (0.45 + 0.3 * point.noise(0.09, 1)));
    mixInk(ink, inks.gold, near(point.vertical - 0.22, 0.08, 0.4) * 0.6);
  },
  // The brick red panel in its black frame, which follows the lateral line
  // down to the row of scutes, and the dark spot on the gill cover.
  paintDetail(point, inks, ink) {
    if (point.height > -0.012 && point.along > 0.18 && point.along < 0.7) {
      const depth = depthInside(JACK_PANEL, point.along, point.height);
      mixInk(ink, inks.black, rise(-0.0075, -0.0055, depth));
      mixInk(ink, inks.red, rise(-0.0005, 0.0012, depth));
      mixInk(ink, inks.redLight, near(depth - 0.0045, 0.0008, 0.0028) * 0.7);
      const wear = rise(0.62, 0.76, point.noise(0.012, 2)) * rise(0, 0.004, depth);
      mixInk(ink, inks.redDark, wear * 0.55);
      // A groove along the front half, like the edge of a cover plate.
      const groove = Math.abs(point.height - 0.074) - 0.0016;
      mixInk(ink, inks.black, (1 - rise(-0.001, 0.0012, groove)) * rise(0.545, 0.55, point.along) * (1 - rise(0.655, 0.66, point.along)));
      mixInk(ink, inks.redLight, near(point.height - 0.0705, 0.0006, 0.002) * rise(0.545, 0.55, point.along) * (1 - rise(0.655, 0.66, point.along)) * 0.6);
    }
    const spot = Math.hypot(point.headward - 0.004, (point.height - 0.05) * 0.7);
    mixInk(ink, inks.black, near(spot, 0.007, 0.0135) * 0.9);
    mixInk(ink, inks.back, rise(0.05, 0.1, point.headward) * rise(0.2, 0.7, point.vertical) * 0.45);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.red, 0.9);
      mixInk(ink, inks.black, (1 - ray.line) * 0.7);
    } else if (name === "soft" || name === "anal") {
      // The raised front lobe is banded black like a wasp, with a red tip.
      const lobe = rise(0.68, 0.78, unit);
      mixInk(ink, inks.black, near(reach - 0.56, 0.14, 0.19) * lobe * 0.96);
      mixInk(ink, inks.red, rise(0.72, 0.8, reach) * lobe);
    } else if (name === "tail") {
      mixInk(ink, inks.black, near(reach - 0.76, 0.05, 0.09) * 0.92);
    }
  },
  // A row of keeled scutes down each side of the tail, and the two hooked
  // spines in front of the anal fin.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#23272c", roughness: 0.32, metalness: 0.2 });
    const scute = new THREE.ConeGeometry(0.0085, 0.034, 4);
    for (const side of [1, -1]) {
      for (let index = 0; index < 7; index += 1) {
        const along = 0.02 + index * 0.026;
        const place = builder.surface.flankAt(along, 0.001, side).position;
        const mesh = new THREE.Mesh(scute, material);
        mesh.rotation.z = Math.PI / 2;
        mesh.scale.set(1, 1, 0.8);
        mesh.position.set(place[0], place[1], place[2] - side * 0.0005);
        builder.attach(mesh);
      }
    }
    for (const spine of [[0.525, 0.052], [0.56, 0.044]]) {
      const root = [spine[0] - 0.5, builder.surface.edgeAt(spine[0], "bottom") + 0.01];
      const points = [[root[0], root[1], 0], [root[0] - spine[1] * 0.25, root[1] - spine[1] * 0.75, 0], [root[0] - spine[1] * 0.95, root[1] - spine[1] * 1.05, 0]];
      builder.attach(new THREE.Mesh(taperedTube(THREE, points, 0.0075, [[0, 1], [0.5, 0.75], [1, 0.03]], 6), material));
    }
  },
};

/* ------------------------------------------------------------------ */
/* Parrotsec TSu: queen parrotfish with the scuffed silver plate,       */
/* glowing orange vents and ridged black rail of the Parsec TSu.        */
/* ------------------------------------------------------------------ */

// Streaks over the face, the blue ones and the yellow ones between them.
const PARROT_BLUE_STREAKS = [
  [[0.99, -0.006], [0.93, 0.014], [0.885, 0.036], [0.84, 0.03], [0.8, 0.036]],
  [[0.955, -0.05], [0.915, -0.042], [0.87, -0.008], [0.82, -0.004]],
  [[0.96, -0.074], [0.91, -0.082], [0.86, -0.052], [0.815, -0.05]],
];
const PARROT_YELLOW_STREAKS = [
  [[0.99, -0.022], [0.93, -0.008], [0.885, 0.014], [0.84, 0.012], [0.8, 0.014]],
  [[0.955, -0.063], [0.912, -0.062], [0.866, -0.03], [0.815, -0.028]],
];

const PARROTFISH_LOOK = {
  bellyLine: -0.6, backLine: 0.6, roughness: 0.32, metalness: 0.1,
  scaleColumns: 21, scaleRows: 18, scaleStrength: 0.8, scaleShine: 0.12, scaleEdgeInk: [0.96, 0.55, 0.36],
  pupilSize: 0.42, lipColour: "#f0b13c", lowerLipColour: "#f0b13c",
  hasGlow: true,
  // Patches of bluer and greener skin.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.blue, rise(0.35, 0.75, point.noise(0.11, 1)) * 0.4);
    mixInk(ink, inks.pattern, near(point.vertical + 0.2, 0.1, 0.5) * 0.35);
  },
  // Every scale shades to blue towards its front.
  paintScale(point, inks, ink, scaled) {
    mixInk(ink, inks.blue, rise(0.3, 0.5, point.scaleTone) * 0.45 * scaled);
  },
  // The face streaks, the vented plate behind the cheek, and the black rail
  // along the back with its silver ridges.
  paintDetail(point, inks, ink, glow) {
    if (point.along > 0.78) {
      let blueDistance = Infinity;
      let yellowDistance = Infinity;
      for (const streak of PARROT_BLUE_STREAKS) {
        blueDistance = Math.min(blueDistance, distanceToLine(streak, point.along, point.height));
      }
      for (const streak of PARROT_YELLOW_STREAKS) {
        yellowDistance = Math.min(yellowDistance, distanceToLine(streak, point.along, point.height));
      }
      mixInk(ink, inks.yellow, near(yellowDistance, 0.0055, 0.0085) * 0.95);
      mixInk(ink, inks.streak, near(blueDistance, 0.0042, 0.0068) * 0.95);
    }
    const plate = rise(0.004, 0.008, point.headward) * (1 - rise(0.05, 0.054, point.headward)) * near(point.height - 0.02, 0.088, 0.092);
    if (plate > 0) {
      mixInk(ink, inks.steel, plate * 0.95);
      mixInk(ink, WHITE_INK, plate * near(point.height - 0.07, 0.01, 0.05) * 0.4);
      mixInk(ink, inks.black, plate * rise(0.66, 0.8, point.noise(0.014, 3)) * 0.35);
      const rim = Math.min(point.headward - 0.004, 0.054 - point.headward, 0.092 - Math.abs(point.height - 0.02));
      mixInk(ink, inks.black, plate * (1 - rise(0.003, 0.0055, rim)) * 0.8);
      const row = Math.min(Math.max(Math.round((point.height - 0.02) / 0.044), -1), 1);
      const across = point.height - 0.02 - row * 0.044 - (point.headward - 0.029) * 0.35;
      const slit = Math.hypot(Math.max(Math.abs(point.headward - 0.029) - 0.012, 0), across);
      mixInk(ink, inks.black, near(slit, 0.0085, 0.0105) * plate);
      mixInk(ink, inks.ember, near(slit, 0.0048, 0.0066) * plate);
      mixInk(glow, inks.ember, near(slit, 0.003, 0.012) * plate);
      mixInk(glow, inks.emberCore, near(slit, 0.0012, 0.0045) * plate * 0.8);
    }
    const rail = rise(0.8, 0.83, point.turn) * rise(0.1, 0.12, point.along) * (1 - rise(0.79, 0.8, point.along));
    mixInk(ink, inks.black, rail * 0.95);
    mixInk(ink, inks.steel, rail * near(offCentre(point.along, 0.024), 0.0035, 0.0055) * 0.75);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "back" || name === "anal") {
      mixInk(ink, inks.orange, near(reach - 0.52, 0.2, 0.27));
      mixInk(ink, inks.streak, rise(0.84, 0.9, reach));
      if (name === "back") {
        mixInk(ink, inks.black, 1 - rise(0.2, 0.25, reach));
      }
    } else if (name === "tail") {
      const edge = Math.min(unit, 1 - unit);
      mixInk(ink, inks.orange, near(edge - 0.13, 0.05, 0.075) * rise(0.02, 0.2, reach));
      mixInk(ink, inks.streak, 1 - rise(0.05, 0.075, edge));
      mixInk(ink, inks.streak, rise(0.88, 0.94, reach) * 0.9);
    } else if (name === "pectoral") {
      mixInk(ink, inks.streak, near(unit - 0.12, 0.08, 0.12));
    }
  },
  // The beak: two rounded plates of fused teeth between the lips.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#f2f4e4", roughness: 0.22 });
    const upper = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const front = builder.spec.lips.front;
    const plates = [{ height: 0.0008, turn: 0, length: 0.045, depth: 0.0225 }, { height: -0.0008, turn: Math.PI, length: 0.04, depth: 0.021 }];
    for (const plate of plates) {
      const mesh = new THREE.Mesh(upper, material);
      mesh.rotation.x = plate.turn;
      mesh.scale.set(plate.length, plate.depth, 0.034);
      mesh.position.set(front[0] - 0.017, front[1] + plate.height, 0);
      builder.attach(mesh);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Sonatarpon-48: Atlantic tarpon with the bottle green and lemon       */
/* two-tone and the drilled dark barrel of the Sonata-48 scout rifle.   */
/* ------------------------------------------------------------------ */

const TARPON_LOOK = {
  bellyLine: -0.65, backLine: 0.95, roughness: 0.22, metalness: 0.12,
  scaleColumns: 19, scaleRows: 15, scaleStrength: 0.62, scaleShine: 0.5, scaleEdgeInk: [0.32, 0.38, 0.42],
  pupilSize: 0.44, mouthInk: [0.42, 0.36, 0.34], lipColour: "#5d6f62", lowerLipColour: "#c3ccc8",
  // A clean split: bottle green back, a lemon band, bright silver below.
  paintPattern(point, inks, ink) {
    const wave = (point.noise(0.1, 1) - 0.5) * 0.02;
    mixInk(ink, inks.lemon, rise(0.33, 0.36, point.vertical + wave));
    mixInk(ink, inks.back, rise(0.6, 0.63, point.vertical + wave));
    mixInk(ink, inks.pattern, near(point.vertical + 0.12, 0.1, 0.4) * 0.35);
  },
  // Each big silver scale shades from a bright rear edge to a dusky front.
  paintScale(point, inks, ink, scaled) {
    const isSilver = 1 - rise(0.33, 0.36, point.vertical);
    mixInk(ink, inks.steel, rise(0.3, 0.7, point.scaleTone) * 0.4 * scaled * isSilver);
    mixInk(ink, WHITE_INK, near(point.scaleTone - 0.2, 0.03, 0.1) * 0.5 * scaled * isSilver);
  },
  // The bony silver cheek with a drilled dark metal strip down the gill cover.
  paintDetail(point, inks, ink) {
    const isHead = rise(0.0, 0.01, point.headward);
    mixInk(ink, inks.back, isHead * rise(0.42, 0.62, point.vertical) * 0.8);
    const strip = rise(0.008, 0.011, point.headward) * (1 - rise(0.037, 0.04, point.headward)) * near(point.height + 0.012, 0.09, 0.093);
    mixInk(ink, inks.metal, strip * 0.95);
    const hole = Math.hypot(point.headward - 0.024, offCentre(point.height + 0.012, 0.026));
    mixInk(ink, inks.lemon, near(hole, 0.0062, 0.0085) * strip);
    mixInk(ink, WHITE_INK, isHead * near(point.vertical + 0.1, 0.1, 0.4) * (1 - strip) * 0.35);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "tail" || name === "back" || name === "anal") {
      mixInk(ink, inks.back, rise(0.6, 0.95, reach) * 0.7);
    } else {
      mixInk(ink, inks.belly, 0.3);
    }
    if (name === "tail") {
      mixInk(ink, inks.lemon, near(Math.min(unit, 1 - unit), 0.05, 0.085) * 0.85);
    }
    if (name === "back") {
      mixInk(ink, inks.lemon, rise(0.95, 0.98, unit) * 0.8);
    }
  },
  // The last ray of the back fin, drawn out into a long trailing thread.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#c9cf8a", roughness: 0.4 });
    const edge = builder.surface.edgeAt(0.42, "top");
    const points = [[-0.078, edge - 0.006, 0], [-0.105, edge + 0.043, 0], [-0.17, edge + 0.062, 0], [-0.26, edge + 0.052, 0], [-0.35, edge + 0.012, 0]];
    builder.attach(new THREE.Mesh(taperedTube(THREE, points, 0.0062, [[0, 1], [0.3, 0.85], [0.8, 0.5], [1, 0.06]], 14), material));
  },
};

/* ------------------------------------------------------------------ */
/* Damselietta-LR2: sergeant major with the icy blue paint and hazard   */
/* slashes of the Damietta-LR2 sniper rifle on its fins.                */
/* ------------------------------------------------------------------ */

// The bars: [place on the back, half its width there, lean]
const SERGEANT_BARS = [[0.695, 0.03, 0.02], [0.565, 0.03, 0.0], [0.43, 0.029, -0.02], [0.3, 0.026, -0.02], [0.175, 0.021, 0.0]];

const SERGEANT_LOOK = {
  bellyLine: -0.6, backLine: 0.95, roughness: 0.32, metalness: 0.1,
  scaleColumns: 26, scaleRows: 28, scaleStrength: 0.26, scaleShine: 0.14, scaleEdgeInk: [0.3, 0.42, 0.52],
  pupilSize: 0.46, lipColour: "#8fa9b5", lowerLipColour: "#cfdde2",
  // The yellow back, and five black bars that narrow towards the belly.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.yellow, rise(0.02, 0.5, point.vertical) * (1 - rise(0.03, 0.12, point.headward) * 0.6));
    for (const bar of SERGEANT_BARS) {
      const centre = bar[0] + bar[2] * (point.vertical - 1) * 0.5;
      const width = bar[1] * (0.5 + 0.5 * rise(-0.8, 0.5, point.vertical));
      const shown = rise(-0.86, -0.7, point.vertical);
      mixInk(ink, inks.pattern, near(point.along - centre, width - 0.004, width + 0.003) * shown * 0.97);
    }
    mixInk(ink, inks.teal, near(point.along - 0.055, 0.01, 0.026) * 0.55);
  },
  // A slate blue crown, a teal gill edge and the dark spot of the side fin.
  paintDetail(point, inks, ink) {
    const isHead = rise(0.03, 0.08, point.headward);
    mixInk(ink, inks.teal, isHead * rise(0.25, 0.8, point.vertical) * 0.75);
    mixInk(ink, inks.ice, isHead * near(point.vertical, 0.1, 0.45) * 0.35);
    mixInk(ink, inks.teal, near(point.headward - 0.008, 0.004, 0.009) * near(point.vertical + 0.1, 0.4, 0.65) * 0.7);
    const spot = Math.hypot(point.along - 0.702, point.height + 0.03);
    mixInk(ink, inks.pattern, near(spot, 0.012, 0.018));
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "tail") {
      // Dark slashes slant across both lobes, as on the rifle's barrel.
      const fromEdge = Math.min(unit, 1 - unit);
      const slash = near(offCentre(reach + fromEdge * 0.9, 0.2), 0.034, 0.05);
      mixInk(ink, inks.pattern, slash * rise(0.3, 0.36, reach) * (1 - rise(0.2, 0.26, fromEdge)) * 0.92);
    } else if (name === "back") {
      mixInk(ink, inks.pattern, near(offCentre(reach * 0.12 + unit, 0.1), 0.017, 0.026) * rise(0.36, 0.44, reach) * (1 - rise(0.34, 0.4, unit)) * 0.92);
      mixInk(ink, inks.yellow, rise(0.36, 0.46, unit) * (1 - rise(0.3, 0.75, reach)) * 0.85);
    } else if (name === "anal") {
      mixInk(ink, inks.pattern, near(offCentre(unit + reach * 0.12, 0.14), 0.024, 0.036) * rise(0.4, 0.48, reach) * 0.92);
    } else if (name === "pectoral") {
      mixInk(ink, inks.belly, 0.45);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Shayura's Wrasse: humphead wrasse with the bright gold tiger stripes */
/* and the Eye of Osiris of the Shayura's Wrath submachine gun.         */
/* ------------------------------------------------------------------ */

const EMBLEM_ALONG = 0.79;
const EMBLEM_HEIGHT = -0.06;
const HUMPHEAD_EYE_LINES = [
  [[0.842, 0.05], [0.805, 0.066], [0.765, 0.073]],
  [[0.84, 0.032], [0.8, 0.036], [0.76, 0.03]],
];

// The Eye of Osiris on the cheek: a black diamond with a gold frame round a
// gold eye. Returns how far outside the diamond the point is.
function paintEmblem(point, inks, ink, glow) {
  const gapAlong = Math.abs(point.along - EMBLEM_ALONG);
  const gapHeight = Math.abs(point.height - EMBLEM_HEIGHT);
  const outside = (gapAlong / 0.046 + gapHeight / 0.056 - 1) * 0.0355;
  if (outside > 0.02) {
    return outside;
  }
  mixInk(ink, inks.black, 1 - rise(0.0035, 0.006, outside));
  const frame = near(outside + 0.0025, 0.0028, 0.0046);
  mixInk(ink, inks.gold, frame);
  mixInk(glow, inks.gold, frame * 0.55);
  const lid = (gapHeight - 0.0165 * (1 - Math.pow(gapAlong / 0.026, 2))) * 0.8;
  const lidLine = near(lid, 0.0014, 0.0032) * (1 - rise(0.026, 0.029, gapAlong));
  const iris = near(Math.hypot(gapAlong, gapHeight), 0.0062, 0.0085);
  mixInk(ink, inks.goldLight, Math.max(lidLine, iris));
  mixInk(glow, inks.goldLight, Math.max(lidLine * 0.6, iris * 0.9));
  return outside;
}

// Curved gold stripes that swell and taper like a tiger's. `across` counts the
// stripes, and `inward` is 0 where they start and 1 where they run out.
function tigerStripe(across, inward) {
  const width = 0.27 * (1 - rise(0.1, 1, inward));
  return near(offCentre(across + inward * inward * 0.55, 1), width - 0.05, width + 0.05) * (1 - rise(0.85, 1, inward));
}

const HUMPHEAD_LOOK = {
  bellyLine: -0.7, backLine: 0.5, roughness: 0.28, metalness: 0.16,
  skinWidth: 832, skinHeight: 416, scaleColumns: 19, scaleRows: 17, scaleStrength: 0.34, scaleShine: 0.16, scaleEdgeInk: [0.02, 0.16, 0.18],
  pupilSize: 0.4, lipColour: "#d9a632", lowerLipColour: "#c8942a",
  hasGlow: true, hasFinGlow: true, hasEyeGlow: true,
  // A sheen that drifts between blue, green and olive.
  paintPattern(point, inks, ink) {
    const sheen = Math.sin(point.height * 26 - point.along * 15 + point.noise(0.14, 1) * 3.5);
    mixInk(ink, inks.blue, rise(0.1, 1, sheen) * 0.5);
    mixInk(ink, inks.pattern, rise(0.1, 1, -sheen) * 0.5);
    mixInk(ink, inks.blue, rise(-0.02, 0.06, point.headward) * 0.72);
    mixInk(ink, inks.pattern, near(point.along - 0.86, 0.05, 0.12) * rise(0.55, 0.9, point.vertical) * 0.5);
  },
  // The fine dark upright line on every scale, with a bright one behind it.
  paintScale(point, inks, ink, scaled) {
    mixInk(ink, inks.black, near(point.scaleTone - 0.34, 0.03, 0.075) * rise(0.12, 0.35, point.scaleMiddle) * 0.85 * scaled);
    mixInk(ink, inks.shine, near(point.scaleTone - 0.2, 0.02, 0.1) * rise(0.1, 0.5, point.scaleMiddle) * 0.42 * scaled);
  },
  // Gold scribbles over the head, the two black lines behind the eye, the
  // emblem, and a black gill edge crossed by gold tiger stripes.
  paintDetail(point, inks, ink, glow) {
    const headward = point.headward;
    if (headward < -0.07) {
      return;
    }
    const bend = Math.sin(point.along * 74 + point.height * 21) * 0.0085 + Math.sin(point.along * 41 - point.height * 66) * 0.0075;
    const maze = near(offCentre(point.height * 0.92 + point.along * 0.3 + bend, 0.0205), 0.0014, 0.0042);
    const emblemGap = (Math.abs(point.along - EMBLEM_ALONG) / 0.046 + Math.abs(point.height - EMBLEM_HEIGHT) / 0.056 - 1) * 0.0355;
    const eyeGap = Math.hypot(point.along - HUMPHEAD_SPEC.eye.along, point.height - HUMPHEAD_SPEC.eye.height) - HUMPHEAD_SPEC.eye.radius;
    const isOpen = rise(0.03, 0.036, headward) * rise(0.007, 0.012, emblemGap) * rise(0.014, 0.02, eyeGap) * rise(-0.8, -0.6, point.vertical);
    mixInk(ink, inks.gold, maze * isOpen * 0.85);
    mixInk(glow, inks.gold, maze * isOpen * 0.3);
    if (point.along > 0.74 && point.along < 0.86) {
      const lines = Math.min(distanceToLine(HUMPHEAD_EYE_LINES[0], point.along, point.height), distanceToLine(HUMPHEAD_EYE_LINES[1], point.along, point.height));
      mixInk(ink, inks.black, near(lines, 0.0045, 0.0065));
    }
    const collar = near(headward + 0.017, 0.028, 0.032) * rise(-0.9, -0.86, point.vertical);
    mixInk(ink, inks.black, collar * 0.94);
    const stripe = tigerStripe(point.height / 0.034 + 0.3, Math.min(Math.max((headward + 0.046) / 0.058, 0), 1)) * collar;
    mixInk(ink, inks.gold, stripe);
    mixInk(glow, inks.gold, stripe * 0.4);
    paintEmblem(point, inks, ink, glow);
  },
  paintFin(name, unit, reach, ray, inks, ink, glow) {
    if (name === "pectoral") {
      mixInk(ink, inks.blue, 0.6);
      mixInk(ink, inks.gold, rise(0.86, 0.94, reach) * 0.85);
      return;
    }
    let count = 9;
    if (name === "back") {
      count = 17;
    } else if (name === "pelvic") {
      count = 4;
    }
    mixInk(ink, inks.black, rise(0.1, 0.4, reach) * 0.9);
    const stripe = tigerStripe(unit * count, (1 - reach) * 1.05);
    mixInk(ink, inks.gold, stripe);
    mixInk(glow, inks.gold, stripe * 0.45 * reach);
    const edge = rise(0.91, 0.96, reach);
    mixInk(ink, inks.goldLight, edge * 0.9);
    mixInk(glow, inks.gold, edge * 0.5);
  },
};

/* ------------------------------------------------------------------ */
/* What fish-models.js reads                                            */
/* ------------------------------------------------------------------ */

// These lie a little less far over than usual and a touch higher, or their back
// fins would vanish into the bank.
export const families = {
  "ocean-tailor": { spec: TAILOR_SPEC, build: builderFor(TAILOR_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-cobia": { spec: COBIA_SPEC, build: builderFor(COBIA_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-yellow-jack": { spec: YELLOW_JACK_SPEC, build: builderFor(YELLOW_JACK_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-parrotfish": { spec: PARROTFISH_SPEC, build: builderFor(PARROTFISH_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-tarpon": { spec: TARPON_SPEC, build: builderFor(TARPON_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-sergeant-major": { spec: SERGEANT_SPEC, build: builderFor(SERGEANT_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "ocean-humphead": { spec: HUMPHEAD_SPEC, build: builderFor(HUMPHEAD_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
};

// `patterns` stays empty: these fish are painted by their own looks above,
// which read every colour here by name.
export const recipes = {
  "standing-tailor": {
    family: "ocean-tailor", patterns: [],
    colours: { back: "#2c7a86", flank: "#c3d2d4", belly: "#f7faf8", fin: "#a3bdae", finTip: "#5f9490", pattern: "#7fc0c0", plate: "#175a56",
      plateLight: "#3f948c", steel: "#c2c9ca", steelDark: "#2a3234", jaw: "#b9cbcb", eye: "#e2c25a", eyeRing: "#fff0b0", pupil: "#0a0a0c" },
  },
  "king-cobia-4fr": {
    family: "ocean-cobia", patterns: [],
    colours: { back: "#5f4225", flank: "#a99f86", belly: "#f4f4ea", fin: "#735839", finTip: "#4c3d29", pattern: "#33352a", shell: "#d2ecdc",
      silver: "#eef3f1", steel: "#26302c", slash: "#d4402e", eye: "#d9b25a", eyeRing: "#fff0c0", pupil: "#0a0a0c" },
  },
  "yellow-jack-3au": {
    family: "ocean-yellow-jack", patterns: [],
    colours: { back: "#7f9a4e", flank: "#f0cf3e", belly: "#fbf6da", fin: "#f4c92c", finTip: "#e8b41e", pattern: "#f0cf3e", gold: "#ffd83a",
      silver: "#f1f1e2", black: "#1d222a", red: "#a8402c", redLight: "#dc7a5c", redDark: "#5c2018", eye: "#e8c23a", eyeRing: "#fff3b0", pupil: "#0a0a0c" },
  },
  "parrotsec-tsu": {
    family: "ocean-parrotfish", patterns: [],
    colours: { back: "#2093b0", flank: "#35c2a6", belly: "#8fe6c4", fin: "#2aa7b0", finTip: "#2a8fc4", pattern: "#5fd0a4", blue: "#2486c8",
      streak: "#3fc4f0", yellow: "#f2c23c", orange: "#e8793a", steel: "#dfe4e6", black: "#1c2024", ember: "#ff7a1e", emberCore: "#ffd890",
      eye: "#f0a03a", eyeRing: "#ffe6a0", pupil: "#0a0a0c" },
  },
  "sonatarpon-48": {
    family: "ocean-tarpon", patterns: [],
    colours: { back: "#1f5a46", flank: "#cfd9dd", belly: "#f8faf8", fin: "#8b9c92", finTip: "#5d746a", pattern: "#e8f0f4", lemon: "#f0e67a",
      steel: "#8c9ba4", metal: "#2b3236", jaw: "#d5dedf", eye: "#e6d68a", eyeRing: "#fffbd8", pupil: "#0a0a0c" },
  },
  "damselietta-lr2": {
    family: "ocean-sergeant-major", patterns: [],
    colours: { back: "#f2cf2e", flank: "#eef4f6", belly: "#fafcfc", fin: "#8fd0ec", finTip: "#5fb2d8", pattern: "#1a2029", yellow: "#f8d42a",
      ice: "#a9dcf0", teal: "#3f7f98", eye: "#e8edf0", eyeRing: "#ffffff", pupil: "#0a0a0c" },
  },
  "shayura-s-wrasse": {
    family: "ocean-humphead", patterns: [],
    colours: { back: "#11616e", flank: "#1f9a94", belly: "#5cc0a0", fin: "#12444c", finTip: "#10181c", pattern: "#6fae52", blue: "#17609c",
      shine: "#8ff0d8", black: "#0d1216", gold: "#f2b92e", goldLight: "#ffe690", eye: "#f0a828", eyeRing: "#ffe690", pupil: "#0a0a0c" },
  },
};
