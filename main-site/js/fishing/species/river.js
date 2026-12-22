// Fishing: eight fish of rivers, lakes and cold coasts named after weapons
// (pupfish, ruffe, bream, rosy barb, spotted gar, discus, cod and salmon).
//
// They are built in one way, below the shape tables: a smooth body lofted
// from a table, a skin painted pixel by pixel with a second picture that says
// how high each point stands (so scales and plates catch the light), thin fins
// with painted rays, a set-in eye with an iris, and lips or a real lower jaw. A
// flop moves the corners themselves along one smooth curve, so no fold shows.
// What makes each one its own species is its shape table (`spec`) and its
// painter (`look`), which also carries what it borrows from its weapon.
//
// Colours here are "inks": [red, green, blue] from 0 to 1, as seen on screen.
// Heights are in model units up from the line through the tail and nose;
// `along` runs from 0 at the tail to 1 at the nose, as in fish-models.js.

const SKIN_WIDTH = 512;
const SKIN_HEIGHT = 256;
const FIN_SHEET_WIDTH = 160;
const FIN_SLOT_HEIGHT = 64;
const FIN_SLOT_MARGIN = 5;
const BODY_RING_POINTS = 18;
const BODY_LENGTH_STEPS = 32;
// The spine that a flop bends: from beyond the tail fin to beyond the nose in
// even steps, turning about the shoulders (step SPINE_PIVOT).
const SPINE_START = -0.76;
const SPINE_STEP = 0.02;
const SPINE_STEPS = 66;
const SPINE_PIVOT = 43;
const BLACK_INK = [0.04, 0.045, 0.05];
const WHITE_INK = [1, 1, 1];

/* ------------------------------------------------------------------ */
/* Shape tables. A profile row is [along, height above the middle line, */
/* depth below it, half width]; `nose` is the length of the rounded     */
/* front end, and `bend` moves the middle line up or down. A ridge fin  */
/* row is [place from its tail end (0) to its head end (1), height]; a  */
/* fan fin row is [place from the top ray (0) to the bottom (1), x, y]. */
/* ------------------------------------------------------------------ */

const PUPFISH_SPEC = {
  profile: [[0, 0.088, 0.084, 0.026], [0.1, 0.0965, 0.0934, 0.0409], [0.24, 0.1333, 0.1289, 0.0634], [0.4, 0.1912, 0.1855, 0.0883],
    [0.56, 0.2256, 0.2211, 0.1057], [0.7, 0.2171, 0.2127, 0.1109], [0.82, 0.1695, 0.1695, 0.1003], [0.92, 0.115, 0.115, 0.0773], [1, 0.07, 0.074, 0.056]],
  bend: [[0, 0], [0.75, 0], [1, 0.012]],
  nose: 0.06, sidePower: 1,
  gill: { along: 0.735, bulge: 0.05 },
  eye: { along: 0.865, height: 0.05, radius: 0.033 },
  lips: { line: [[0.952, 0.008], [0.968, 0.02], [0.984, 0.032]], front: [0.487, 0.038], radius: 0.0095 },
  ridges: [
    { name: "back", side: "top", from: 0.23, to: 0.47, rake: 0.5, rays: 11, rows: [[0, 0.04], [0.2, 0.115], [0.5, 0.155], [0.8, 0.135], [0.95, 0.075], [1, 0.035]] },
    { name: "anal", side: "bottom", from: 0.2, to: 0.38, rake: 0.5, rays: 10, rows: [[0, 0.035], [0.25, 0.11], [0.55, 0.135], [0.85, 0.1], [1, 0.035]] },
  ],
  tail: { root: 0.08, bow: 0.012, rays: 17, rows: [[0, -0.175, 0.128], [0.0625, -0.198, 0.122], [0.1875, -0.205, 0.082], [0.3125, -0.208, 0.04], [0.5, -0.209, 0]] },
  pectoral: { along: 0.71, height: -0.05, root: 0.024, swing: 0.55, droop: 0.12, rays: 13, rows: [[0, -0.12, 0.05], [0.25, -0.155, 0.026], [0.5, -0.158, -0.014], [0.75, -0.125, -0.052], [1, -0.045, -0.05]] },
  pelvic: { along: 0.54, height: -0.208, root: 0.012, swing: 0.3, droop: 0.6, rays: 6, rows: [[0, -0.07, 0.01], [0.3, -0.085, -0.01], [0.7, -0.06, -0.026], [1, -0.03, -0.02]] },
};

const RUFFE_SPEC = {
  profile: [[0, 0.034, 0.032, 0.013], [0.09, 0.039, 0.037, 0.019], [0.22, 0.062, 0.056, 0.034], [0.38, 0.105, 0.086, 0.054],
    [0.54, 0.145, 0.108, 0.072], [0.67, 0.158, 0.114, 0.08], [0.77, 0.14, 0.11, 0.079], [0.87, 0.105, 0.095, 0.069], [0.94, 0.078, 0.074, 0.057], [1, 0.05, 0.048, 0.042]],
  bend: [[0, 0], [0.7, 0], [0.9, -0.006], [1, -0.026]],
  nose: 0.05, sidePower: 1,
  gill: { along: 0.755, bulge: 0.05 },
  eye: { along: 0.88, height: 0.036, radius: 0.0335 },
  lips: { line: [[0.93, -0.074], [0.952, -0.067], [0.976, -0.06]], front: [0.484, -0.055], radius: 0.0088 },
  ridges: [
    { name: "back", side: "top", from: 0.19, to: 0.735, rake: 0.42, spines: 13, spinyFrom: 0.4, notch: 0.27, rays: 13, rows: [[0, 0.028], [0.1, 0.066], [0.24, 0.082], [0.36, 0.066], [0.42, 0.06], [0.6, 0.108], [0.8, 0.138], [0.93, 0.11], [1, 0.045]] },
    { name: "anal", side: "bottom", from: 0.22, to: 0.35, rake: 0.45, rays: 8, rows: [[0, 0.022], [0.4, 0.056], [0.8, 0.08], [0.94, 0.066], [1, 0.03]] },
  ],
  tail: { root: 0.031, bow: 0.014, rays: 17, rows: [[0, -0.15, 0.112], [0.0625, -0.168, 0.106], [0.1875, -0.16, 0.074], [0.3125, -0.145, 0.042], [0.5, -0.134, 0]] },
  pectoral: { along: 0.725, height: -0.04, root: 0.02, swing: 0.5, droop: 0.18, rays: 13, rows: [[0, -0.12, 0.034], [0.25, -0.142, 0.01], [0.5, -0.13, -0.022], [0.8, -0.085, -0.045], [1, -0.035, -0.04]] },
  pelvic: { along: 0.685, height: -0.1, root: 0.014, swing: 0.34, droop: 0.62, rays: 6, rows: [[0, -0.112, 0.012], [0.3, -0.13, -0.012], [0.7, -0.085, -0.036], [1, -0.035, -0.026]] },
};

const BREAM_SPEC = {
  profile: [[0, 0.044, 0.042, 0.011], [0.07, 0.047, 0.046, 0.014], [0.18, 0.09, 0.09, 0.026], [0.32, 0.18, 0.155, 0.044],
    [0.47, 0.262, 0.194, 0.058], [0.6, 0.282, 0.2, 0.065], [0.7, 0.244, 0.186, 0.066], [0.79, 0.168, 0.158, 0.061], [0.87, 0.112, 0.12, 0.052], [0.94, 0.078, 0.082, 0.042], [1, 0.05, 0.05, 0.032]],
  bend: [[0, 0], [0.7, 0], [1, -0.03]],
  nose: 0.045, sidePower: 1.12,
  gill: { along: 0.775, bulge: 0.045 },
  eye: { along: 0.893, height: 0.012, radius: 0.0225 },
  lips: { line: [[0.945, -0.072], [0.962, -0.064], [0.98, -0.056]], front: [0.488, -0.05], radius: 0.0085 },
  ridges: [
    { name: "back", side: "top", from: 0.375, to: 0.505, rake: 0.75, rays: 10, rows: [[0, 0.05], [0.3, 0.085], [0.7, 0.17], [0.9, 0.225], [1, 0.12]] },
    { name: "anal", side: "bottom", from: 0.13, to: 0.42, rake: 0.6, rays: 24, rows: [[0, 0.028], [0.4, 0.042], [0.7, 0.07], [0.92, 0.132], [1, 0.05]] },
  ],
  tail: { root: 0.041, bow: 0.02, rays: 19, isWhole: true, rows: [[0, -0.19, 0.17], [0.0625, -0.192, 0.148], [0.1875, -0.142, 0.084], [0.3125, -0.106, 0.04], [0.48, -0.09, 0], [0.6875, -0.122, -0.05], [0.8125, -0.17, -0.1], [0.9375, -0.232, -0.172], [1, -0.232, -0.2]] },
  pectoral: { along: 0.755, height: -0.09, root: 0.018, swing: 0.36, droop: 0.24, rays: 13, rows: [[0, -0.165, 0.026], [0.2, -0.165, 0.004], [0.5, -0.125, -0.026], [0.8, -0.075, -0.04], [1, -0.032, -0.034]] },
  pelvic: { along: 0.6, height: -0.18, root: 0.015, swing: 0.3, droop: 0.6, rays: 8, rows: [[0, -0.13, 0.012], [0.3, -0.135, -0.014], [0.7, -0.085, -0.036], [1, -0.035, -0.026]] },
};

const BARB_SPEC = {
  profile: [[0, 0.056, 0.053, 0.017], [0.09, 0.062, 0.059, 0.025], [0.22, 0.1, 0.098, 0.044], [0.37, 0.158, 0.146, 0.066],
    [0.52, 0.2, 0.176, 0.082], [0.65, 0.198, 0.174, 0.088], [0.77, 0.152, 0.146, 0.082], [0.87, 0.102, 0.106, 0.066], [0.94, 0.07, 0.072, 0.05], [1, 0.042, 0.042, 0.034]],
  bend: [[0, 0], [0.75, 0], [1, -0.014]],
  nose: 0.045, sidePower: 1.05,
  gill: { along: 0.745, bulge: 0.05 },
  eye: { along: 0.868, height: 0.032, radius: 0.03 },
  lips: { line: [[0.948, -0.04], [0.964, -0.032], [0.982, -0.024]], front: [0.489, -0.018], radius: 0.0082 },
  ridges: [
    { name: "back", side: "top", from: 0.36, to: 0.53, rake: 0.6, rays: 10, rows: [[0, 0.05], [0.3, 0.09], [0.7, 0.155], [0.9, 0.18], [1, 0.08]] },
    { name: "anal", side: "bottom", from: 0.18, to: 0.32, rake: 0.6, rays: 8, rows: [[0, 0.04], [0.4, 0.072], [0.8, 0.118], [0.94, 0.11], [1, 0.04]] },
  ],
  tail: { root: 0.052, bow: 0.02, rays: 17, rows: [[0, -0.2, 0.158], [0.0625, -0.208, 0.142], [0.1875, -0.176, 0.09], [0.3125, -0.14, 0.046], [0.5, -0.122, 0]] },
  pectoral: { along: 0.715, height: -0.085, root: 0.017, swing: 0.45, droop: 0.22, rays: 11, rows: [[0, -0.125, 0.026], [0.25, -0.135, 0.004], [0.5, -0.118, -0.024], [0.8, -0.075, -0.04], [1, -0.032, -0.034]] },
  pelvic: { along: 0.525, height: -0.16, root: 0.015, swing: 0.32, droop: 0.58, rays: 7, rows: [[0, -0.12, 0.012], [0.3, -0.13, -0.012], [0.7, -0.085, -0.036], [1, -0.035, -0.026]] },
};

const GAR_SPEC = {
  profile: [[0, 0.0515, 0.0491, 0.0228], [0.1, 0.0643, 0.0608, 0.0388], [0.22, 0.0772, 0.0749, 0.057], [0.42, 0.0866, 0.0842, 0.0718],
    [0.6, 0.0854, 0.0842, 0.0752], [0.7, 0.0749, 0.0737, 0.0718], [0.76, 0.0605, 0.0504, 0.0583], [0.81, 0.0392, 0.0191, 0.041], [0.86, 0.0297, 0.0095, 0.0313], [0.94, 0.026, 0.0085, 0.0286], [0.975, 0.0286, 0.0095, 0.0308], [1, 0.0223, 0.0085, 0.0248]],
  bend: [[0, 0], [1, 0]],
  nose: 0.022, sidePower: 0.9,
  gill: { along: 0.7, bulge: 0.035 },
  eye: { along: 0.777, height: 0.015, radius: 0.018 },
  lips: { line: [[0.79, -0.024], [0.83, -0.0115], [0.88, -0.0075], [0.94, -0.0065], [0.985, -0.0065]], front: [0.496, -0.006], radius: 0.0042, isUpperOnly: true },
  jaw: [[0.725, -0.03, -0.064, 0.05], [0.77, -0.03, -0.058, 0.05], [0.82, -0.0235, -0.046, 0.036], [0.87, -0.0195, -0.038, 0.027], [0.94, -0.0175, -0.034, 0.023], [0.99, -0.0165, -0.032, 0.021]],
  jawNose: 0.02,
  teeth: { from: 0.835, to: 0.98, count: 10, width: 0.0026, length: 0.0135 },
  ridges: [
    { name: "back", side: "top", from: 0.09, to: 0.2, rake: 0.7, rays: 9, rows: [[0, 0.04], [0.3, 0.07], [0.7, 0.115], [0.9, 0.115], [1, 0.04]] },
    { name: "anal", side: "bottom", from: 0.1, to: 0.21, rake: 0.7, rays: 9, rows: [[0, 0.036], [0.3, 0.064], [0.7, 0.106], [0.9, 0.106], [1, 0.04]] },
  ],
  tail: { root: 0.042, bow: 0.008, rays: 13, isWhole: true, rows: [[0, -0.1, 0.066], [0.1, -0.15, 0.07], [0.3, -0.192, 0.036], [0.5, -0.196, -0.008], [0.7, -0.17, -0.052], [0.88, -0.115, -0.08], [1, -0.058, -0.074]] },
  pectoral: { along: 0.685, height: -0.034, root: 0.013, swing: 0.5, droop: 0.24, rays: 10, rows: [[0, -0.09, 0.022], [0.25, -0.1, 0.004], [0.5, -0.09, -0.018], [0.8, -0.06, -0.032], [1, -0.026, -0.028]] },
  pelvic: { along: 0.43, height: -0.06, root: 0.012, swing: 0.36, droop: 0.42, rays: 7, rows: [[0, -0.088, 0.014], [0.3, -0.1, -0.008], [0.7, -0.07, -0.032], [1, -0.03, -0.024]] },
};

const DISCUS_SPEC = {
  profile: [[0, 0.07, 0.068, 0.011], [0.04, 0.098, 0.096, 0.015], [0.09, 0.188, 0.182, 0.021], [0.17, 0.288, 0.28, 0.031], [0.3, 0.374, 0.366, 0.044],
    [0.46, 0.41, 0.404, 0.054], [0.6, 0.398, 0.396, 0.059], [0.73, 0.338, 0.346, 0.059], [0.83, 0.262, 0.274, 0.054], [0.92, 0.172, 0.178, 0.045], [0.97, 0.112, 0.112, 0.036], [1, 0.074, 0.07, 0.03]],
  bend: [[0, 0], [0.8, 0], [1, -0.006]],
  nose: 0.045, sidePower: 1.05, isDisc: true,
  gill: { along: 0.745, bulge: 0.05 },
  eye: { along: 0.858, height: 0.045, radius: 0.036 },
  lips: { line: [[0.966, -0.032], [0.976, -0.026], [0.986, -0.021]], front: [0.491, -0.016], radius: 0.0105 },
  ridges: [
    { name: "back", side: "top", from: 0.045, to: 0.72, rake: 0.42, rays: 34, isRadial: true, rows: [[0, 0.06], [0.05, 0.12], [0.12, 0.142], [0.3, 0.108], [0.6, 0.082], [0.88, 0.052], [1, 0.012]] },
    { name: "anal", side: "bottom", from: 0.045, to: 0.66, rake: 0.42, rays: 32, isRadial: true, rows: [[0, 0.06], [0.05, 0.12], [0.12, 0.142], [0.3, 0.108], [0.6, 0.08], [0.88, 0.05], [1, 0.012]] },
  ],
  tail: { root: 0.066, bow: 0.012, rays: 15, rows: [[0, -0.16, 0.12], [0.0625, -0.186, 0.116], [0.1875, -0.206, 0.078], [0.3125, -0.214, 0.04], [0.5, -0.216, 0]] },
  pectoral: { along: 0.72, height: -0.07, root: 0.022, swing: 0.45, droop: 0.1, rays: 12, rows: [[0, -0.15, 0.056], [0.25, -0.168, 0.03], [0.5, -0.155, -0.012], [0.75, -0.115, -0.046], [1, -0.045, -0.046]] },
  pelvic: { along: 0.7, height: -0.345, root: 0.014, swing: 0.16, droop: 0.72, rays: 6, rows: [[0, -0.235, 0.004], [0.25, -0.17, -0.02], [0.6, -0.1, -0.034], [1, -0.035, -0.024]] },
};

const COD_SPEC = {
  profile: [[0, 0.026, 0.025, 0.011], [0.09, 0.031, 0.031, 0.018], [0.22, 0.054, 0.056, 0.034], [0.38, 0.09, 0.1, 0.056],
    [0.54, 0.123, 0.143, 0.079], [0.66, 0.133, 0.156, 0.09], [0.76, 0.124, 0.146, 0.09], [0.86, 0.1, 0.118, 0.08], [0.94, 0.074, 0.083, 0.065], [1, 0.05, 0.054, 0.048]],
  bend: [[0, 0], [0.7, 0], [0.9, -0.006], [1, -0.022]],
  nose: 0.05, sidePower: 0.95,
  gill: { along: 0.745, bulge: 0.05 },
  eye: { along: 0.888, height: 0.034, radius: 0.0265 },
  lips: { line: [[0.89, -0.086], [0.925, -0.077], [0.962, -0.068]], front: [0.476, -0.063], radius: 0.0105 },
  ridges: [
    { name: "first", side: "top", from: 0.535, to: 0.7, rake: 0.75, rays: 11, rows: [[0, 0.018], [0.25, 0.06], [0.6, 0.115], [0.85, 0.122], [1, 0.045]] },
    { name: "second", side: "top", from: 0.315, to: 0.515, rake: 0.6, rays: 13, rows: [[0, 0.018], [0.3, 0.046], [0.7, 0.086], [0.9, 0.086], [1, 0.03]] },
    { name: "third", side: "top", from: 0.12, to: 0.295, rake: 0.6, rays: 12, rows: [[0, 0.018], [0.3, 0.046], [0.7, 0.078], [0.9, 0.076], [1, 0.026]] },
    { name: "anal", side: "bottom", from: 0.3, to: 0.49, rake: 0.6, rays: 13, rows: [[0, 0.018], [0.3, 0.044], [0.7, 0.08], [0.9, 0.078], [1, 0.026]] },
    { name: "rearAnal", side: "bottom", from: 0.12, to: 0.28, rake: 0.6, rays: 12, rows: [[0, 0.018], [0.3, 0.042], [0.7, 0.07], [0.9, 0.068], [1, 0.024]] },
  ],
  tail: { root: 0.024, bow: 0.008, rays: 19, rows: [[0, -0.148, 0.118], [0.0625, -0.158, 0.108], [0.1875, -0.154, 0.072], [0.3125, -0.15, 0.04], [0.5, -0.147, 0]] },
  pectoral: { along: 0.72, height: -0.028, root: 0.022, swing: 0.48, droop: 0.14, rays: 13, rows: [[0, -0.12, 0.036], [0.25, -0.142, 0.014], [0.5, -0.132, -0.02], [0.8, -0.086, -0.044], [1, -0.036, -0.04]] },
  pelvic: { along: 0.755, height: -0.142, root: 0.011, swing: 0.4, droop: 0.5, rays: 6, rows: [[0, -0.088, 0.008], [0.3, -0.112, -0.012], [0.7, -0.065, -0.026], [1, -0.028, -0.018]] },
};

const SALMON_SPEC = {
  profile: [[0, 0.044, 0.042, 0.015], [0.09, 0.049, 0.047, 0.023], [0.22, 0.08, 0.072, 0.041], [0.38, 0.132, 0.108, 0.061],
    [0.53, 0.186, 0.13, 0.076], [0.65, 0.212, 0.134, 0.081], [0.74, 0.18, 0.126, 0.08], [0.8, 0.134, 0.1, 0.076], [0.86, 0.1, 0.064, 0.067], [0.92, 0.078, 0.042, 0.054], [0.97, 0.06, 0.03, 0.042], [1, 0.046, 0.026, 0.032]],
  bend: [[0, 0], [0.88, 0], [0.94, -0.008], [1, -0.06]],
  nose: 0.036, sidePower: 1.02,
  gill: { along: 0.765, bulge: 0.05 },
  eye: { along: 0.876, height: 0.04, radius: 0.0215 },
  lips: { line: [[0.815, -0.082], [0.86, -0.06], [0.915, -0.043], [0.955, -0.045], [0.985, -0.07]], front: [0.488, -0.082], radius: 0.0082, isUpperOnly: true },
  jaw: [[0.765, -0.075, -0.13, 0.066], [0.81, -0.08, -0.14, 0.074], [0.87, -0.094, -0.142, 0.064], [0.93, -0.1, -0.138, 0.049], [0.975, -0.088, -0.126, 0.037], [1.01, -0.058, -0.104, 0.025]],
  jawNose: 0.032,
  teeth: { from: 0.862, to: 0.972, count: 6, width: 0.0038, length: 0.0185 },
  ridges: [
    { name: "back", side: "top", from: 0.4, to: 0.54, rake: 0.7, rays: 11, rows: [[0, 0.04], [0.3, 0.07], [0.7, 0.118], [0.92, 0.128], [1, 0.05]] },
    { name: "adipose", side: "top", from: 0.125, to: 0.17, rake: 1.3, rays: 3, rows: [[0, 0.024], [0.4, 0.044], [0.8, 0.04], [1, 0.012]] },
    { name: "anal", side: "bottom", from: 0.17, to: 0.32, rake: 0.6, rays: 13, rows: [[0, 0.03], [0.4, 0.056], [0.8, 0.098], [0.94, 0.094], [1, 0.035]] },
  ],
  tail: { root: 0.041, bow: 0.018, rays: 19, rows: [[0, -0.168, 0.148], [0.0625, -0.186, 0.138], [0.1875, -0.172, 0.092], [0.3125, -0.155, 0.05], [0.5, -0.146, 0]] },
  pectoral: { along: 0.73, height: -0.075, root: 0.018, swing: 0.45, droop: 0.26, rays: 13, rows: [[0, -0.14, 0.022], [0.2, -0.148, 0.002], [0.5, -0.122, -0.026], [0.8, -0.076, -0.042], [1, -0.032, -0.034]] },
  pelvic: { along: 0.46, height: -0.112, root: 0.015, swing: 0.34, droop: 0.5, rays: 9, rows: [[0, -0.112, 0.014], [0.3, -0.124, -0.01], [0.7, -0.08, -0.034], [1, -0.032, -0.024]] },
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

// How far `value` is from the middle of its cell when cells are `spacing` wide.
function offCentre(value, spacing) {
  const cell = value / spacing;
  return (cell - Math.floor(cell) - 0.5) * spacing;
}

// How far a point is outside a box with round ends, standing at `centre`
// ([along, height]) with half sizes `halfLength` and `halfHeight`; less than 0 inside.
function outsideBox(along, height, centre, halfLength, halfHeight, corner) {
  const beyondAlong = Math.abs(along - centre[0]) - halfLength + corner;
  const beyondHeight = Math.abs(height - centre[1]) - halfHeight + corner;
  return Math.hypot(Math.max(beyondAlong, 0), Math.max(beyondHeight, 0)) + Math.min(Math.max(beyondAlong, beyondHeight), 0) - corner;
}

// How far a point is from the edge of the hexagon it lies in, when hexagons
// `size` across cover the surface; 0 on an edge, `size` / 2 in the middle.
function insideHexagon(first, second, size) {
  const rowHeight = size * Math.sqrt(3);
  let nearest = Infinity;
  let nextNearest = Infinity;
  const column = Math.round(first / size);
  const row = Math.round(second / rowHeight);
  for (const half of [0, 0.5]) {
    for (let columnStep = -1; columnStep <= 1; columnStep += 1) {
      for (let rowStep = -1; rowStep <= 1; rowStep += 1) {
        const distance = Math.hypot(first - (column + columnStep + half) * size, second - (row + rowStep + half) * rowHeight);
        if (distance < nearest) {
          nextNearest = nearest;
          nearest = distance;
        } else if (distance < nextNearest) {
          nextNearest = distance;
        }
      }
    }
  }
  return (nextNearest - nearest) / 2;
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

// The rings of the body, from the tail to the nose. They crowd where the shape
// turns fastest: towards the nose, or at both ends of a round (`isDisc`) fish.
function ringPlaces(spec) {
  const places = [];
  for (let step = 0; step <= BODY_LENGTH_STEPS; step += 1) {
    const unit = step / BODY_LENGTH_STEPS;
    if (spec.isDisc === true) {
      places.push(0.5 - 0.5 * Math.cos(unit * Math.PI));
    } else {
      places.push(1 - Math.pow(1 - unit, 1.45));
    }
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

// A picture to paint on, with a second one for what glows and a third for how
// high each point stands (its relief).
function makePaper(width, height, hasGlow, hasRelief) {
  const paper = { width, height, colourImage: new ImageData(width, height), glowImage: null, reliefImage: null };
  if (hasGlow) {
    paper.glowImage = new ImageData(width, height);
  }
  if (hasRelief) {
    paper.reliefImage = new ImageData(width, height);
  }
  return paper;
}

// Writes one ink (with its glow, and its relief from 0 to 1) to a pixel.
function setPixel(paper, column, row, ink, glow, relief) {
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
  if (paper.reliefImage !== null) {
    const level = Math.round(Math.min(Math.max(relief, 0), 1) * 255);
    for (let channel = 0; channel < 3; channel += 1) {
      paper.reliefImage.data[base + channel] = level;
    }
    paper.reliefImage.data[base + 3] = 255;
  }
}

// Turns a painted image into a texture. `isColour` is false for relief, whose
// numbers are heights and not colours.
function textureFrom(THREE, image, isColour) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext("2d").putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  if (isColour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.anisotropy = 4;
  return texture;
}

// A lit material showing a painted paper. A model's dispose() frees each
// material and its `map`; the other two pictures are freed with the material.
function paperMaterial(THREE, paper, roughness, metalness, reliefScale) {
  const material = new THREE.MeshStandardMaterial({ map: textureFrom(THREE, paper.colourImage, true), roughness, metalness });
  if (paper.reliefImage !== null) {
    const reliefTexture = textureFrom(THREE, paper.reliefImage, false);
    material.bumpMap = reliefTexture;
    material.bumpScale = reliefScale;
    material.addEventListener("dispose", () => {
      reliefTexture.dispose();
    });
  }
  if (paper.glowImage !== null) {
    const glowTexture = textureFrom(THREE, paper.glowImage, true);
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
  // A deep body with small markings needs more rows, or they turn into squares.
  let skinHeight = SKIN_HEIGHT;
  if (look.hasFineSkin === true) {
    skinHeight = SKIN_HEIGHT * 2;
  }
  const paper = makePaper(SKIN_WIDTH, skinHeight, look.hasGlow === true, true);
  const point = {
    along: 0, height: 0, turn: 0, vertical: 0, headward: 0, scaleTone: 0, scaleMiddle: 0, edgeGap: 0, relief: 0,
    // Smooth noise, the same for the same fish every time.
    noise(size, layer) {
      return kit.valueNoise(point.along / size + 40, point.height / size + 40, seed + layer);
    },
  };
  const ink = [0, 0, 0];
  const glow = [0, 0, 0];
  const halfHeight = skinHeight / 2;
  for (let column = 0; column < SKIN_WIDTH; column += 1) {
    point.along = (column + 0.5) / SKIN_WIDTH;
    const size = surface.sizeAt(point.along);
    for (let row = 0; row < halfHeight; row += 1) {
      point.turn = ((row + 0.5) / halfHeight) * 2 - 1;
      point.vertical = Math.sin(point.turn * Math.PI * 0.5);
      let reach = size.top;
      if (point.vertical < 0) {
        reach = size.bottom;
      }
      point.height = size.middle + point.vertical * reach;
      // How far below the back's edge the point is, in model units.
      point.edgeGap = size.middle + size.top - point.height;
      point.relief = 0.5;
      const gillShape = Math.max(1 - Math.pow((point.vertical + 0.05) / 0.92, 2), 0);
      point.headward = point.along - (spec.gill.along - spec.gill.bulge * gillShape);
      glow[0] = 0;
      glow[1] = 0;
      glow[2] = 0;
      paintSkinPoint(spec, look, point, inks, ink, glow);
      setPixel(paper, column, skinHeight - 1 - row, ink, glow, point.relief);
      setPixel(paper, column, row, ink, glow, point.relief);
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
    // Each scale is highest at its rear edge and dips under the next one.
    point.relief = point.relief + (0.5 - point.scaleTone) * look.scaleRelief * scaled;
    // Dark markings shine less, or their scales would turn them grey.
    const brightness = ink[0] * 0.3 + ink[1] * 0.6 + ink[2] * 0.1;
    mixInk(ink, WHITE_INK, near(point.scaleTone - 0.24, 0.02, 0.14) * look.scaleShine * scaled * rise(0.05, 0.4, brightness));
    if (look.paintScale !== undefined) {
      look.paintScale(point, inks, ink, scaled);
    }
  }
  paintHeadLines(spec, look, point, ink);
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
function paintHeadLines(spec, look, point, ink) {
  const headward = point.headward;
  if (headward > -0.05 && headward < 0.09) {
    const shown = rise(-0.98, -0.75, point.vertical) * (1 - rise(0.62, 0.82, point.vertical));
    mixInk(ink, BLACK_INK, near(headward + 0.002, 0.0015, 0.007) * 0.72 * shown);
    mixInk(ink, BLACK_INK, rise(-0.04, -0.003, headward) * (1 - rise(-0.003, 0.001, headward)) * 0.3 * shown);
    mixInk(ink, WHITE_INK, near(headward - 0.0095, 0.001, 0.008) * 0.24 * shown);
    // The cover stands proud of the shoulder and rounds off forwards.
    point.relief = point.relief + rise(-0.004, 0.004, headward) * (1 - rise(0.01, 0.06, headward)) * 0.3 * shown;
    const isCheek = rise(-0.85, -0.6, point.vertical) * (1 - rise(0.05, 0.3, point.vertical));
    mixInk(ink, BLACK_INK, near(headward - 0.056, 0.001, 0.007) * 0.3 * isCheek);
  }
  if (point.along > 0.8) {
    const eye = spec.eye;
    const eyeDistance = Math.hypot(point.along - eye.along, point.height - eye.height) / eye.radius;
    mixInk(ink, BLACK_INK, (1 - rise(0.95, 1.35, eyeDistance)) * look.eyeShade);
    const nostril = Math.hypot((point.along - eye.along - eye.radius * 1.75) * 0.8, point.height - eye.height - eye.radius * 0.15);
    mixInk(ink, BLACK_INK, near(nostril, 0.002, 0.0045) * 0.75);
  }
}

/* ------------------------------------------------------------------ */
/* Fins                                                                 */
/* ------------------------------------------------------------------ */

// Paints every fin of the fish on one sheet, a slot each.
function paintFins(look, fins, inks) {
  const paper = makePaper(FIN_SHEET_WIDTH, FIN_SLOT_HEIGHT * fins.length, look.hasFinGlow === true, true);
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
        setPixel(paper, column, paper.height - 1 - (slot * FIN_SLOT_HEIGHT + row), ink, glow, 0.3 + ray.line * 0.4);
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
// needs more than a ridge, or its painted rays bend). Its picture is slot
// `slot` of the sheet.
function finGeometry(THREE, columns, steps, bow, slot, slotCount) {
  const positions = [];
  const texturePlaces = [];
  const indices = [];
  const first = columns[0];
  const last = columns[columns.length - 1];
  const middle = columns[Math.floor(columns.length / 2)];
  const isForward = (last.base[0] - first.base[0]) * (middle.tip[1] - middle.base[1]) - (last.base[1] - first.base[1]) * (middle.tip[0] - middle.base[0]) > 0;
  for (const face of [1, -1]) {
    const start = positions.length / 3;
    for (const column of columns) {
      const edge = Math.min(1, Math.min(column.unit, 1 - column.unit) * 9);
      for (let step = 0; step <= steps; step += 1) {
        const reach = step / steps;
        const bowed = Math.sin(reach * Math.PI) * bow * (1 - 2 * column.unit);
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
    const softSteps = Math.max(Math.round((fin.to - fin.from) * spinyFrom * 34), 5);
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
  if (fin.isRadial === true) {
    // On a round fish the fin stands straight out from the edge, leaning back.
    const slope = (surface.edgeAt(along + 0.008, fin.side) - surface.edgeAt(along - 0.008, fin.side)) / 0.016;
    const length = Math.hypot(slope, 1);
    const outX = (-slope * direction) / length;
    const outY = direction / length;
    const leanX = outX - fin.rake / length;
    const leanY = outY - (fin.rake * slope) / length;
    return { unit, along, base: [along - 0.5 - outX * 0.014, edge - outY * 0.014], tip: [along - 0.5 + leanX * height, edge + leanY * height] };
  }
  return { unit, along, base: [along - 0.5, edge - direction * 0.012], tip: [along - 0.5 - height * fin.rake, edge + direction * height] };
}

// The columns of a fan (tail, side and belly fins), spreading from a short
// root at the origin towards -x. A tail's rows are its upper half, mirrored,
// or the whole of it when its lobes differ (`isWhole`).
function fanColumns(fin, isMirrored) {
  const rows = [];
  for (const row of fin.rows) {
    rows.push(row);
  }
  if (isMirrored && fin.isWhole !== true) {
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
  const paper = makePaper(32, 64, look.hasEyeGlow === true, false);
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
      setPixel(paper, column, row, ink, glow, 0);
    }
  }
  return paperMaterial(THREE, paper, 0.12, 0, 0);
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

// A tube along points, thinning to `endShare` of its thickness at both ends.
function taperedTube(THREE, points, radius, endShare, segments) {
  const vectors = [];
  for (const point of points) {
    vectors.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vectors);
  const ringPoints = 6;
  const geometry = new THREE.TubeGeometry(curve, segments, radius, ringPoints, false);
  const position = geometry.getAttribute("position");
  for (let ring = 0; ring <= segments; ring += 1) {
    const unit = ring / segments;
    const centre = curve.getPointAt(unit);
    const share = endShare + (1 - endShare) * Math.sin(unit * Math.PI);
    for (let step = 0; step <= ringPoints; step += 1) {
      const index = ring * (ringPoints + 1) + step;
      position.setXYZ(index, centre.x + (position.getX(index) - centre.x) * share, centre.y + (position.getY(index) - centre.y) * share, centre.z + (position.getZ(index) - centre.z) * share);
    }
  }
  return geometry;
}

// Lips: a tube from one corner of the mouth round the front to the other,
// above the mouth line and (unless the fish has a jaw piece) below it.
function addLips(THREE, builder) {
  const { spec, look, surface } = builder;
  const lips = spec.lips;
  const levels = [{ lift: 0.72, back: 0, colour: look.lipColour }];
  if (lips.isUpperOnly !== true) {
    levels.push({ lift: -0.78, back: 0.35, colour: look.lowerLipColour });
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
    const tube = new THREE.Mesh(taperedTube(THREE, points.concat(mirrored), lips.radius, 0.35, 16), material);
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
  const paper = makePaper(64, 64, false, false);
  const ink = [0, 0, 0];
  for (let row = 0; row < 64; row += 1) {
    const turn = (row + 0.5) / 64;
    const fromChin = Math.min(turn, 1 - turn) * 4;
    for (let column = 0; column < 64; column += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        ink[channel] = inks.belly[channel];
      }
      mixInk(ink, inks.jaw, rise(0.3, 0.85, fromChin));
      mixInk(ink, inkOf(look.lipColour), near(fromChin - 0.95, 0.06, 0.12) * 0.7);
      if (look.paintJaw !== undefined) {
        look.paintJaw(builder.kit, (column + 0.5) / 64, fromChin, inks, ink);
      }
      mixInk(ink, [0.42, 0.13, 0.12], rise(1.04, 1.1, fromChin) * (1 - rise(0.86, 0.95, (column + 0.5) / 64)));
      setPixel(paper, column, 63 - row, ink, ink, 0);
    }
  }
  const jaw = new THREE.Mesh(geometryFrom(THREE, positions, null, texturePlaces, indices), paperMaterial(THREE, paper, look.roughness, look.metalness, 0));
  builder.attach(jaw);
  addMouthLining(THREE, builder, rimCurve);
  if (spec.teeth !== undefined) {
    addTeeth(THREE, builder, { rimCurve, widthCurve, start, length });
  }
}

// A dark red sheet up the middle of the open mouth, so that nobody can look in
// at one side of it and out at the other.
function addMouthLining(THREE, builder, rimCurve) {
  const corners = builder.spec.lips.line;
  const start = corners[0][0] - 0.03;
  const end = corners[corners.length - 1][0];
  const steps = 8;
  const positions = [];
  const normals = [];
  const texturePlaces = [];
  const indices = [];
  for (let step = 0; step <= steps; step += 1) {
    const along = start + ((end - start) * step) / steps;
    const roof = Math.max(curveOfLips(builder.spec, along), rimCurve(along)) + 0.006;
    positions.push(along - 0.5, roof, 0, along - 0.5, rimCurve(along) - 0.008, 0);
    normals.push(0, 0, 1, 0, 0, 1);
    texturePlaces.push(0, 0, 0, 0);
    if (step < steps) {
      const corner = step * 2;
      indices.push(corner, corner + 1, corner + 2, corner + 2, corner + 1, corner + 3);
    }
  }
  const material = new THREE.MeshStandardMaterial({ color: "#5c1b1a", roughness: 0.7, side: THREE.DoubleSide });
  builder.attach(new THREE.Mesh(geometryFrom(THREE, positions, normals, texturePlaces, indices), material));
}

// Pointed teeth along both jaws. `spec.teeth` says where they start and end,
// how many there are, and the width and length of one.
function addTeeth(THREE, builder, jaw) {
  const { spec, surface } = builder;
  const teeth = spec.teeth;
  const material = new THREE.MeshStandardMaterial({ color: "#f6f3e6", roughness: 0.3 });
  const geometry = new THREE.ConeGeometry(teeth.width, teeth.length, 4);
  for (const side of [1, -1]) {
    for (let index = 0; index < teeth.count; index += 1) {
      const along = teeth.from + ((teeth.to - teeth.from) * index) / (teeth.count - 1);
      const share = noseShare(1 - (jaw.start + jaw.length - along), spec.jawNose);
      const lower = new THREE.Mesh(geometry, material);
      lower.position.set(along - 0.5, jaw.rimCurve(along) + teeth.length * 0.25, side * (jaw.widthCurve(along) * share - teeth.width * 1.2));
      builder.attach(lower);
      const upperAlong = along - (teeth.to - teeth.from) / (teeth.count - 1) / 2;
      const upperPlace = surface.flankAt(upperAlong, curveOfLips(spec, upperAlong), side).position;
      const upper = new THREE.Mesh(geometry, material);
      upper.rotation.x = Math.PI;
      upper.position.set(upperPlace[0], upperPlace[1] - teeth.length * 0.42, upperPlace[2] - side * teeth.width);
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

// Adds a pair of side or belly fins.
function addPairedFins(THREE, builder, fin, slot, slotCount, material) {
  const geometry = finGeometry(THREE, fanColumns(fin, false), 3, 0, slot, slotCount);
  for (const side of [1, -1]) {
    const place = builder.surface.flankAt(fin.along, fin.height, side).position;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(place[0], place[1], place[2] - side * 0.004);
    mesh.rotation.y = side * fin.swing;
    mesh.rotation.z = fin.droop;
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
    const builder = { kit, recipe, spec, look, inks, surface, attach };
    const skinMaterial = paperMaterial(THREE, paintSkin(kit, spec, look, surface, inks, seed), look.roughness, look.metalness, look.reliefScale);
    const body = new THREE.Mesh(bodyGeometry(THREE, spec, surface), skinMaterial);
    body.userData.hasRim = true;
    attach(body);
    const fins = spec.ridges.concat([{ ...spec.tail, name: "tail" }, { ...spec.pectoral, name: "pectoral" }, { ...spec.pelvic, name: "pelvic" }]);
    const finMaterial = paperMaterial(THREE, paintFins(look, fins, inks), 0.5, look.metalness * 0.5, 2.5);
    for (let slot = 0; slot < fins.length; slot += 1) {
      const fin = fins[slot];
      if (fin.name === "tail") {
        const tail = new THREE.Mesh(finGeometry(THREE, fanColumns(fin, true), 4, fin.bow, slot, fins.length), finMaterial);
        tail.position.x = -0.5;
        attach(tail);
      } else if (fin.along !== undefined) {
        addPairedFins(THREE, builder, fin, slot, fins.length, finMaterial);
      } else {
        attach(new THREE.Mesh(finGeometry(THREE, ridgeColumns(surface, fin), 2, 0, slot, fins.length), finMaterial));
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
/* Resilient Pupfish: desert pupfish in a breeding male's blue and      */
/* lemon, with the flip-up ladder sight and the worn maroon receiver of */
/* the Resilient People grenade launcher at its back fin.               */
/* ------------------------------------------------------------------ */

const PUPFISH_LOOK = {
  bellyLine: -0.62, backLine: 0.5, roughness: 0.38, metalness: 0.18,
  scaleColumns: 25, scaleRows: 22, scaleStrength: 0.34, scaleShine: 0.26, scaleRelief: 0.55, reliefScale: 3, scaleEdgeInk: [0.03, 0.1, 0.36],
  pupilSize: 0.44, eyeShade: 0.5, lipColour: "#3f86cf", lowerLipColour: "#7db7e8",
  // Faint dark bars, a shine on the cheek and the lemon tail base.
  paintPattern(point, inks, ink) {
    const wobble = (point.noise(0.05, 1) - 0.5) * 0.03;
    const bar = near(offCentre(point.along + wobble + 0.02, 0.092), 0.012, 0.032);
    mixInk(ink, inks.pattern, bar * rise(-0.6, 0, point.vertical) * rise(0.24, 0.32, point.along) * (1 - rise(-0.05, 0, point.headward)) * 0.42);
    mixInk(ink, inks.sheen, near(point.vertical - 0.12, 0.15, 0.6) * 0.42);
    const edge = 0.215 + (point.noise(0.045, 2) - 0.5) * 0.05 - point.vertical * point.vertical * 0.03;
    mixInk(ink, inks.lemon, 1 - rise(edge - 0.035, edge + 0.035, point.along));
  },
  // The worn maroon plate that the ladder sight is hinged to.
  paintDetail(point, inks, ink) {
    // Blue right round the snout, so no pale wedge shows under the lips.
    mixInk(ink, inks.flank, rise(0.86, 0.96, point.along) * (1 - rise(-0.5, 0.1, point.vertical)));
    const ragged = (point.noise(0.014, 3) - 0.5) * 0.004;
    const plate = (1 - rise(0.046, 0.049, point.edgeGap + ragged)) * rise(0.27, 0.274, point.along) * (1 - rise(0.562, 0.566, point.along));
    mixInk(ink, inks.maroon, plate);
    mixInk(ink, inks.steel, plate * near(point.edgeGap - 0.0475, 0.003, 0.0055));
    mixInk(ink, inks.wear, plate * rise(0.68, 0.76, point.noise(0.012, 4)) * 0.6);
    point.relief = point.relief + plate * 0.22;
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "tail") {
      mixInk(ink, inks.lemon, 1);
      mixInk(ink, inks.ladder, rise(0.84, 0.9, reach) * 0.95);
    } else if (name === "pectoral") {
      mixInk(ink, inks.lemon, 0.8);
    } else {
      mixInk(ink, inks.sheen, near(reach - 0.35, 0.1, 0.4) * 0.5);
      mixInk(ink, inks.ladder, rise(0.86, 0.93, reach) * 0.85);
    }
  },
  // The raised ladder sight: two uprights, a top bar and rungs, thick enough
  // to stand out on both sides of the back fin.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: builder.recipe.colours.ladder, roughness: 0.42, metalness: 0.35 });
    const lean = 0.42;
    const height = 0.2;
    const foot = builder.surface.edgeAt(0.42, "top") - 0.012;
    const frontX = -0.03;
    const rearX = -0.128;
    // A straight bar between two [x, y] places.
    const addBar = (start, end, radius) => {
      const middle = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, 0];
      const points = [[start[0], start[1], 0], middle, [end[0], end[1], 0]];
      builder.attach(new THREE.Mesh(taperedTube(THREE, points, radius, 1, 2), material));
    };
    const rearFoot = builder.surface.edgeAt(rearX + 0.5, "top") - 0.012;
    addBar([frontX, foot], [frontX - height * lean, foot + height], 0.0088);
    addBar([rearX, rearFoot], [rearX - (foot + height - rearFoot) * lean, foot + height], 0.0088);
    for (const share of [0.45, 0.72, 0.985]) {
      const shift = height * share * lean;
      let radius = 0.0062;
      if (share > 0.9) {
        radius = 0.0088;
      }
      addBar([frontX - shift + 0.004, foot + height * share], [rearX - shift - 0.004, foot + height * share], radius);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Dead Zone Ruffe: ruffe that looks out through the teal scope and     */
/* orange-red lens of the Dead Zone Rifle.                              */
/* ------------------------------------------------------------------ */

const RUFFE_LOOK = {
  bellyLine: -0.42, backLine: 0.45, roughness: 0.36, metalness: 0.12,
  scaleColumns: 36, scaleRows: 26, scaleStrength: 0.26, scaleShine: 0.2, scaleRelief: 0.5, reliefScale: 3, scaleEdgeInk: [0.2, 0.15, 0.05],
  pupilSize: 0.36, eyeShade: 0.2, lipColour: "#8d7444", lowerLipColour: "#e2d2a0",
  hasEyeGlow: true,
  // Dark mottling over the back and blotches along the flank.
  paintPattern(point, inks, ink) {
    const isUpper = rise(-0.3, 0.3, point.vertical);
    mixInk(ink, inks.pattern, rise(0.52, 0.7, point.noise(0.026, 1)) * isUpper * 0.62);
    mixInk(ink, inks.pattern, rise(0.6, 0.72, point.noise(0.012, 2)) * rise(-0.45, 0, point.vertical) * 0.55);
    const blotch = Math.hypot(offCentre(point.along + 0.01, 0.095) / 0.026, (point.height - 0.012) / 0.024);
    mixInk(ink, inks.pattern, (1 - rise(0.5, 1.1, blotch + (point.noise(0.02, 3) - 0.5) * 0.7)) * 0.6 * (1 - rise(-0.04, 0, point.headward)));
  },
  // The rifle's teal paint on the gill cover, chipped down to grey.
  paintDetail(point, inks, ink) {
    const plate = rise(0.003, 0.007, point.headward) * (1 - rise(0.068, 0.072, point.headward)) * rise(-0.68, -0.62, point.vertical) * (1 - rise(0.44, 0.5, point.vertical));
    const chips = rise(0.62, 0.68, point.noise(0.013, 4));
    mixInk(ink, inks.teal, plate * 0.94);
    mixInk(ink, inks.grey, plate * chips * 0.85);
    mixInk(ink, inks.grey, plate * near(point.headward - 0.006, 0.0008, 0.0024) * 0.7);
    // The small sharp spine at the rear of the cover, a ruffe's own mark.
    mixInk(ink, inks.pattern, near(Math.hypot((point.headward + 0.008) * 0.6, point.height - 0.012), 0.004, 0.0075) * 0.7);
  },
  // Rows of dark spots on the skin between the rays.
  paintFin(name, unit, reach, ray, inks, ink) {
    const spots = near(offCentre(reach - 0.02, 0.27), 0.05, 0.095) * (1 - ray.line);
    if (name === "back") {
      mixInk(ink, inks.pattern, spots * 0.95);
      if (ray.isSpiny) {
        mixInk(ink, inks.spine, ray.line * 0.75);
      }
    } else if (name === "tail") {
      mixInk(ink, inks.pattern, spots * 0.75);
    }
  },
  // The scope: a teal tube with a dark rim round each eye.
  addExtras(THREE, builder) {
    addEyeRing(THREE, builder, { size: 1.17, thickness: 0.25, sides: 5, colour: builder.recipe.colours.teal, lift: 0.1 });
    addEyeRing(THREE, builder, { size: 1.0, thickness: 0.1, sides: 3, colour: "#15191a", lift: 0.32 });
  },
};

// A ring standing on the head round each eye. `ring` holds its size and
// thickness (in eye sizes), how many sides its tube has, its colour and how far
// out it stands.
function addEyeRing(THREE, builder, ring) {
  const eye = builder.spec.eye;
  const material = new THREE.MeshStandardMaterial({ color: ring.colour, roughness: 0.38, metalness: 0.3 });
  const geometry = new THREE.TorusGeometry(eye.radius * ring.size, eye.radius * ring.thickness, ring.sides, 16);
  for (const side of [1, -1]) {
    const place = builder.surface.flankAt(eye.along, eye.height, side);
    const facing = new THREE.Vector3(place.normal[0] * 0.8, place.normal[1] * 0.6, place.normal[2]).normalize();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing);
    mesh.position.set(place.position[0], place.position[1], place.position[2]).addScaledVector(facing, eye.radius * ring.lift);
    builder.attach(mesh);
  }
}

/* ------------------------------------------------------------------ */
/* Penumbream GSm: common bream with the crimson top panels, black      */
/* frame and small lit parts of the Penumbra GSm.                       */
/* ------------------------------------------------------------------ */

const BREAM_LOOK = {
  bellyLine: -0.55, backLine: 0.5, roughness: 0.38, metalness: 0.26,
  scaleColumns: 32, scaleRows: 27, scaleStrength: 0.42, scaleShine: 0.22, scaleRelief: 0.75, reliefScale: 3.2, scaleEdgeInk: [0.2, 0.13, 0.05],
  pupilSize: 0.42, eyeShade: 0.5, lipColour: "#a8875a", lowerLipColour: "#d8bd8c",
  hasGlow: true,
  // A golden light along the flank.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.gold, near(point.vertical + 0.12, 0.12, 0.6) * 0.55);
    mixInk(ink, inks.back, rise(0.55, 0.75, point.noise(0.06, 1)) * rise(-0.2, 0.4, point.vertical) * 0.3);
  },
  // Crimson panels over the high back, each with a black lower frame, and the
  // lit parts by the gill.
  paintDetail(point, inks, ink, glow) {
    const reach = 0.075 - 0.03 * rise(0.5, 0.2, point.along);
    const inRow = rise(0.15, 0.154, point.along) * (1 - rise(0.768, 0.772, point.along));
    const panel = (1 - rise(reach - 0.002, reach + 0.001, point.edgeGap)) * inRow;
    const frame = (1 - rise(reach + 0.012, reach + 0.015, point.edgeGap)) * inRow;
    mixInk(ink, inks.frame, frame);
    mixInk(ink, inks.crimson, panel);
    mixInk(ink, inks.crimsonLight, panel * near(point.edgeGap - reach + 0.009, 0.002, 0.006) * 0.55);
    const seam = near(offCentre(point.along + point.edgeGap * 0.5 - 0.032, 0.105), 0.0016, 0.0032);
    mixInk(ink, inks.frame, panel * seam);
    mixInk(ink, inks.frame, panel * rise(0.7, 0.78, point.noise(0.013, 2)) * 0.45);
    point.relief = point.relief * (1 - frame) + frame * (0.55 + panel * 0.3 - panel * seam * 0.3);
    const lamp = outsideBox(point.along, point.height, [0.694, 0.045], 0.012, 0.022, 0.004);
    mixInk(ink, inks.frame, 1 - rise(0.004, 0.006, lamp));
    const white = 1 - rise(-0.001, 0.001, outsideBox(point.along, point.height, [0.694, 0.055], 0.0085, 0.0085, 0.002));
    const blue = 1 - rise(-0.001, 0.001, outsideBox(point.along, point.height, [0.694, 0.034], 0.0085, 0.0055, 0.002));
    mixInk(ink, WHITE_INK, white);
    mixInk(glow, inks.white, white * 0.7);
    mixInk(ink, inks.blue, blue);
    mixInk(glow, inks.blue, blue);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    mixInk(ink, inks.gold, (1 - rise(0, 0.5, reach)) * 0.3);
    if (name === "pectoral" || name === "pelvic") {
      mixInk(ink, inks.crimson, 0.25);
    }
  },
};

/* ------------------------------------------------------------------ */
/* SUROS Throwbarb: rosy barb wearing the teal armour panel of the SUROS */
/* Throwback, with its long cut-out showing the red beneath.            */
/* ------------------------------------------------------------------ */

const BARB_LOOK = {
  bellyLine: -0.7, backLine: 0.62, roughness: 0.36, metalness: 0.2,
  scaleColumns: 22, scaleRows: 17, scaleStrength: 0.5, scaleShine: 0.3, scaleRelief: 0.8, reliefScale: 3.6, scaleEdgeInk: [0.36, 0.06, 0.05],
  pupilSize: 0.42, eyeShade: 0.5, lipColour: "#a5584a", lowerLipColour: "#e59a80",
  // A golden glint on the cheek and shoulder, and the black spot near the tail.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.gold, rise(0.0, 0.03, point.headward) * near(point.vertical + 0.1, 0.2, 0.7) * 0.26);
    mixInk(ink, inks.rose, near(point.vertical + 0.2, 0.25, 0.7) * (1 - rise(-0.03, 0.02, point.headward)) * 0.7);
  },
  paintDetail(point, inks, ink) {
    const spot = Math.hypot(point.along - 0.205, (point.height - 0.004) * 0.9);
    mixInk(ink, inks.gold, near(spot, 0.026, 0.036) * 0.75);
    mixInk(ink, inks.pattern, near(spot, 0.0205, 0.0245));
    // The panel: a teal shell from the back down to the middle of the flank,
    // slanted at both ends, with a long hole through it.
    const lean = (point.height - 0.05) * 0.55;
    const shell = Math.max(0.325 - point.along + lean * 0.9, point.along - 0.665 + lean, 0.03 + rise(0.5, 0.32, point.along) * 0.02 - point.height);
    const cutOut = outsideBox(point.along + (point.height - 0.085) * 0.25, point.height, [0.5, 0.083], 0.112, 0.022, 0.021);
    const outside = Math.max(shell, -cutOut);
    const isShell = 1 - rise(-0.0008, 0.0012, outside);
    mixInk(ink, inks.steel, 1 - rise(0.005, 0.0075, Math.abs(outside + 0.001)));
    mixInk(ink, inks.teal, isShell);
    mixInk(ink, inks.tealLight, isShell * near(outside + 0.0045, 0.0014, 0.0034) * 0.8);
    mixInk(ink, inks.steel, isShell * near(point.along - 0.45 + lean * 0.5, 0.0014, 0.0028) * rise(0.11, 0.114, point.height) * 0.8);
    // Three white strokes at its front end.
    const stroke = point.along + point.height * 0.5;
    const isMarked = rise(0.6335, 0.6345, stroke) * (1 - rise(0.6705, 0.6715, stroke)) * near(point.height - 0.128, 0.009, 0.011);
    mixInk(ink, WHITE_INK, isShell * near(offCentre(stroke - 0.634, 0.0125), 0.0024, 0.0038) * isMarked * 0.95);
    point.relief = point.relief * (1 - isShell) + isShell * (0.8 - 0.25 * near(outside, 0.001, 0.006));
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "back") {
      mixInk(ink, inks.pattern, rise(0.36, 0.56, reach + Math.sin(unit * 9) * 0.05) * 0.96);
    } else if (name === "anal" || name === "pelvic") {
      mixInk(ink, inks.pattern, rise(0.72, 0.9, reach) * 0.8);
    } else if (name === "tail") {
      mixInk(ink, inks.gold, near(reach - 0.55, 0.1, 0.45) * 0.3);
      mixInk(ink, inks.pattern, rise(0.72, 0.98, reach) * (1 - rise(0.12, 0.3, Math.min(unit, 1 - unit))) * 0.8);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Spotted Vinegar-2si: spotted gar whose snout is the chipped cream    */
/* suppressor of the Vinegaroon-2si, with its knurled collar, teal      */
/* strokes and yellow patch.                                            */
/* ------------------------------------------------------------------ */

// How bare the cream paint is worn at a place: 0 whole, 1 chipped off.
function paintWear(noise) {
  return rise(0.6, 0.64, noise);
}

const GAR_LOOK = {
  bellyLine: -0.5, backLine: 0.42, roughness: 0.28, metalness: 0.2,
  scaleColumns: 46, scaleRows: 23, scaleStrength: 0.55, scaleShine: 0.24, scaleRelief: 0.95, reliefScale: 4, scaleEdgeInk: [0.12, 0.14, 0.12],
  pupilSize: 0.4, eyeShade: 0.5, lipColour: "#d8c795", lowerLipColour: "#d8c795",
  // A slate tint over the back and round dark spots in loose rows.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.slate, rise(0.45, 0.9, point.vertical) * 0.4);
    let nearest = Infinity;
    for (let row = 0; row < 4; row += 1) {
      const spacing = 0.056 + row * 0.004;
      const shift = (row % 2) * 0.028 + row * 0.011;
      const cell = Math.floor((point.along + shift) / spacing);
      const wobble = Math.sin(cell * 12.9 + row * 7.3);
      const spotAlong = (cell + 0.5) * spacing - shift + wobble * 0.007;
      const spotTurn = -0.24 + row * 0.27 + Math.sin(cell * 7.7 + row * 3.1) * 0.055;
      const size = 0.0115 + 0.0035 * Math.sin(cell * 5.3 + row * 2.2);
      nearest = Math.min(nearest, Math.hypot(point.along - spotAlong, (point.turn - spotTurn) * 0.105) - size);
    }
    mixInk(ink, inks.pattern, (1 - rise(-0.002, 0.0025, nearest)) * 0.94 * (1 - rise(0.79, 0.81, point.along)));
  },
  paintDetail(point, inks, ink) {
    // The suppressor: cream paint with two grooves, chipped to dark metal.
    const sleeve = rise(0.823, 0.826, point.along);
    const isHead = rise(0.02, 0.04, point.headward) * (1 - sleeve);
    const chips = paintWear(point.noise(0.016, 5) * 0.7 + point.noise(0.006, 6) * 0.3);
    mixInk(ink, inks.cream, sleeve);
    mixInk(ink, inks.metal, sleeve * chips * 0.92);
    mixInk(ink, inks.metal, sleeve * (near(point.along - 0.862, 0.001, 0.0024) + near(point.along - 0.962, 0.001, 0.0024)) * 0.9);
    point.relief = point.relief - sleeve * chips * 0.2;
    mixInk(ink, inks.pattern, sleeve * near(Math.hypot(point.along - 0.985, (point.height - 0.008) * 1.2), 0.0022, 0.0042));
    mixInk(ink, inks.slate, isHead * rise(0.1, 0.5, point.vertical) * 0.3);
    // Three teal strokes on the gill cover and the yellow patch at the rear.
    const lean = point.headward - point.height * 0.5;
    const strokes = near(offCentre(lean - 0.0045, 0.0175), 0.0052, 0.0066) * rise(0.0035, 0.0045, lean) * (1 - rise(0.0565, 0.0575, lean)) * near(point.height - 0.006, 0.026, 0.028);
    mixInk(ink, inks.teal, strokes * 0.95);
    const patch = 1 - rise(-0.0008, 0.0012, outsideBox(point.along, point.height, [0.066, 0.01], 0.04, 0.024, 0.005));
    mixInk(ink, inks.yellow, patch);
    mixInk(ink, inks.metal, patch * near(point.height - 0.012, 0.0012, 0.0028) * 0.5);
  },
  // The lower half of the suppressor: the same paint on the jaw.
  paintJaw(kit, unit, fromChin, inks, ink) {
    const sleeve = rise(0.42, 0.44, unit);
    mixInk(ink, inks.cream, sleeve);
    const noise = kit.valueNoise(unit * 17 + 5, fromChin * 2.2 + 9, 31) * 0.7 + kit.valueNoise(unit * 44, fromChin * 5, 32) * 0.3;
    mixInk(ink, inks.metal, sleeve * paintWear(noise) * 0.92);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "pectoral") {
      return;
    }
    const row = Math.floor(reach / 0.3);
    const spot = Math.hypot(offCentre(unit + row * 0.06, 0.17) / 0.045, offCentre(reach, 0.3) / 0.1);
    mixInk(ink, inks.pattern, (1 - rise(0.7, 1.05, spot)) * 0.92);
  },
  // The knurled collar where the suppressor is screwed on.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#23272b", roughness: 0.5, metalness: 0.35 });
    const collarPlaces = [[0.8, 0.0], [0.803, 0.0052], [0.823, 0.0052], [0.826, 0.0]];
    const ringPoints = 18;
    const positions = [];
    const texturePlaces = [];
    const indices = [];
    for (let ring = 0; ring < collarPlaces.length; ring += 1) {
      const along = collarPlaces[ring][0];
      const size = builder.surface.sizeAt(along);
      for (let step = 0; step <= ringPoints; step += 1) {
        // Only the upper three quarters: the mouth passes below it.
        const angle = -0.42 + (step / ringPoints) * (Math.PI + 0.84);
        let lift = collarPlaces[ring][1];
        if (lift === 0) {
          lift = -0.004;
        } else {
          lift = lift - (step % 2) * 0.0018;
        }
        const sine = Math.sin(angle);
        let reach = size.top;
        if (sine < 0) {
          reach = size.bottom;
        }
        const cosine = Math.cos(angle);
        const across = Math.sign(cosine) * Math.pow(Math.abs(cosine), builder.spec.sidePower);
        positions.push(along - 0.5, sine * (reach + lift), across * (size.width + lift));
        texturePlaces.push(0, 0);
        if (ring < collarPlaces.length - 1 && step < ringPoints) {
          const corner = ring * (ringPoints + 1) + step;
          const ahead = corner + ringPoints + 1;
          indices.push(corner, ahead, corner + 1, corner + 1, ahead, ahead + 1);
        }
      }
    }
    builder.attach(new THREE.Mesh(geometryFrom(THREE, positions, null, texturePlaces, indices), material));
  },
};

/* ------------------------------------------------------------------ */
/* Discusonance-34: discus in the brown-grey camouflage of the          */
/* Dissonance-34, with its six round holes and its lime green lettering. */
/* ------------------------------------------------------------------ */

const DISCUS_LOOK = {
  bellyLine: -0.9, backLine: 0.8, roughness: 0.34, metalness: 0.14,
  scaleColumns: 52, scaleRows: 60, scaleStrength: 0.12, scaleShine: 0.1, scaleRelief: 0.35, reliefScale: 2, scaleEdgeInk: [0.24, 0.18, 0.12],
  pupilSize: 0.4, eyeShade: 0.3, lipColour: "#a98d6c", lowerLipColour: "#c9ae88",
  hasGlow: true, hasFinGlow: true, hasEyeGlow: true, hasFineSkin: true,
  // Camouflage, nine bars, then wavy lines that are strongest on the head and
  // along the edges of the body.
  paintPattern(point, inks, ink, glow) {
    mixInk(ink, inks.camouflage, rise(0.5, 0.56, point.noise(0.085, 1) * 0.75 + point.noise(0.03, 2) * 0.25) * 0.6);
    mixInk(ink, inks.pale, rise(0.62, 0.67, point.noise(0.07, 3)) * 0.4);
    const bowed = point.along + point.height * point.height * 0.22;
    const bar = near(offCentre(bowed - 0.055, 0.103), 0.0165, 0.029);
    let barStrength = 0.74;
    if (bowed > 0.05 + 0.103 * 8) {
      barStrength = 0.85;
    }
    mixInk(ink, inks.pattern, bar * barStrength);
    const middle = near(point.height + 0.01, 0.06, 0.24) * (1 - rise(-0.04, 0.03, point.headward));
    const swirl = point.height * (1 + 0.25 * point.along) + Math.sin(point.along * 27 + point.height * 9) * 0.0085 + (point.noise(0.1, 4) - 0.5) * 0.03;
    const line = near(offCentre(swirl, 0.0395), 0.0026, 0.0068) * (1 - middle * 0.97) * rise(0.02, 0.06, point.along);
    const lime = rise(-0.2, 0.3, point.vertical);
    mixInk(ink, inks.wave, line * 0.95);
    mixInk(ink, inks.lime, line * lime * 0.22);
    mixInk(glow, inks.wave, line * 0.38);
  },
  // The six holes behind the gill, in two offset rows with a lime rim.
  paintDetail(point, inks, ink, glow) {
    const plate = outsideBox(point.along + (point.height - 0.042) * 0.3, point.height, [0.52, 0.042], 0.094, 0.057, 0.045);
    const isPlate = 1 - rise(-0.001, 0.0015, plate);
    mixInk(ink, inks.camouflage, isPlate);
    mixInk(ink, inks.pale, isPlate * (0.2 + 0.35 * rise(0.5, 0.56, point.noise(0.04, 5))));
    mixInk(ink, inks.lime, near(plate + 0.003, 0.0022, 0.004));
    mixInk(glow, inks.lime, near(plate + 0.003, 0.0022, 0.008) * 0.75);
    point.relief = point.relief * (1 - isPlate) + (0.5 + (1 - rise(-0.006, 0.001, plate)) * 0.35) * isPlate;
    for (let index = 0; index < 6; index += 1) {
      const row = index % 2;
      const holeAlong = 0.463 + Math.floor(index / 2) * 0.05 + row * 0.018;
      const distance = Math.hypot(point.along - holeAlong, point.height - 0.065 + row * 0.044);
      mixInk(ink, inks.pale, near(distance - 0.018, 0.0015, 0.0035) * 0.7);
      mixInk(ink, BLACK_INK, 1 - rise(0.0155, 0.0175, distance));
      point.relief = point.relief - (1 - rise(0.014, 0.018, distance)) * 0.4;
    }
  },
  paintFin(name, unit, reach, ray, inks, ink, glow) {
    if (name === "pectoral") {
      mixInk(ink, inks.pale, 0.55);
      return;
    }
    if (name === "pelvic") {
      mixInk(ink, inks.red, rise(0.2, 0.7, reach) * 0.7);
      return;
    }
    if (name === "tail") {
      mixInk(ink, inks.pattern, (1 - rise(0.12, 0.24, reach)) * 0.7);
      mixInk(ink, inks.wave, near(offCentre(reach, 0.2), 0.02, 0.05) * rise(0.25, 0.35, reach) * 0.5);
      return;
    }
    const slant = near(offCentre(unit - reach * 0.045, 0.047), 0.007, 0.0135) * (1 - rise(0.66, 0.76, reach));
    mixInk(ink, inks.pattern, (1 - rise(0.1, 0.5, reach)) * 0.6);
    mixInk(ink, inks.wave, slant * 0.9);
    mixInk(glow, inks.wave, slant * 0.3);
    mixInk(ink, inks.red, rise(0.72, 0.8, reach) * 0.95);
    mixInk(ink, inks.wave, rise(0.93, 0.97, reach) * 0.8);
  },
};

/* ------------------------------------------------------------------ */
/* Codlands Mk.24: Atlantic cod in the dusty red plates, square         */
/* camouflage, brass trim and hexagon grip of the Badlands Mk.24.       */
/* ------------------------------------------------------------------ */

// The height of the pale line along a cod's side: straight over the tail,
// then rising in a curve over the side fin.
function codLine(along) {
  return 0.002 + 0.054 * rise(0.32, 0.72, along);
}

const COD_LOOK = {
  bellyLine: -0.38, backLine: 0.55, roughness: 0.4, metalness: 0.14,
  scaleColumns: 60, scaleRows: 44, scaleStrength: 0.1, scaleShine: 0.1, scaleRelief: 0.3, reliefScale: 3, scaleEdgeInk: [0.3, 0.1, 0.07],
  pupilSize: 0.44, eyeShade: 0.45, lipColour: "#9c5f4a", lowerLipColour: "#e6d6c4",
  // Small round spots, and the square camouflage among them.
  paintPattern(point, inks, ink) {
    const isUpper = rise(-0.42, -0.12, point.vertical + (point.noise(0.03, 1) - 0.5) * 0.25);
    const squareAlong = (Math.floor(point.along / 0.024) + 0.5) * 0.024;
    const squareTurn = (Math.floor(point.turn / 0.115) + 0.5) * 0.115;
    const seedOfSquare = Math.sin(squareAlong * 523.7 + squareTurn * 311.3) * 43758.5;
    const chance = seedOfSquare - Math.floor(seedOfSquare);
    if (chance > 0.66) {
      const edge = Math.min(0.012 - Math.abs(point.along - squareAlong), (0.0575 - Math.abs(point.turn - squareTurn)) * 0.2);
      mixInk(ink, inks.camouflage, rise(0, 0.0012, edge) * isUpper * 0.8);
    } else if (chance < 0.12) {
      mixInk(ink, inks.dust, isUpper * 0.45);
    }
    const spots = rise(0.62, 0.69, point.noise(0.0135, 2));
    mixInk(ink, inks.pattern, spots * isUpper * 0.82);
  },
  paintDetail(point, inks, ink) {
    // Hexagons on the pale belly.
    const belly = (1 - rise(-0.46, -0.3, point.vertical)) * rise(0.16, 0.26, point.along) * (1 - rise(0.0, 0.006, point.headward));
    if (belly > 0) {
      const inside = insideHexagon(point.along, point.turn * 0.21, 0.025);
      mixInk(ink, inks.grip, (1 - rise(0.0012, 0.0032, inside)) * belly * 0.75);
      point.relief = point.relief + rise(0.001, 0.006, inside) * belly * 0.4;
    }
    const lineShown = rise(0.01, 0.04, point.along) * (1 - rise(-0.012, -0.004, point.headward));
    const line = point.height - codLine(point.along);
    mixInk(ink, inks.pattern, near(line, 0.004, 0.0085) * lineShown * 0.5);
    mixInk(ink, inks.brassLight, near(line, 0.0028, 0.0045) * lineShown * 0.95);
    // The plate's brass edge along the back, with a row of rivets above it.
    const plate = rise(0.05, 0.06, point.along) * (1 - rise(-0.012, -0.008, point.headward));
    const depth = 0.026 + 0.02 * rise(0.15, 0.5, point.along);
    mixInk(ink, inks.brass, near(point.edgeGap - depth, 0.0022, 0.0038) * plate * 0.95);
    const rivet = Math.hypot(offCentre(point.along, 0.03), point.edgeGap - depth + 0.0115);
    mixInk(ink, inks.pattern, near(rivet, 0.005, 0.0072) * plate * 0.8);
    mixInk(ink, inks.brassLight, near(rivet, 0.0032, 0.0048) * plate);
    point.relief = point.relief + (1 - rise(depth - 0.001, depth + 0.003, point.edgeGap)) * plate * 0.15 + near(rivet, 0.002, 0.006) * plate * 0.2;
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "pelvic") {
      mixInk(ink, inks.belly, 0.5);
      return;
    }
    const blotch = near(offCentre(unit + reach * 0.1, 0.24), 0.02, 0.07) * near(offCentre(reach - 0.05, 0.42), 0.06, 0.16);
    mixInk(ink, inks.camouflage, blotch * 0.65);
    mixInk(ink, inks.brass, rise(0.87, 0.93, reach) * 0.95);
  },
  // The single whisker under the chin.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#e9c9ae", roughness: 0.55 });
    const chin = builder.surface.edgeAt(0.945, "bottom");
    const points = [[0.445, chin + 0.006, 0], [0.45, chin - 0.016, 0], [0.442, chin - 0.036, 0], [0.424, chin - 0.052, 0]];
    builder.attach(new THREE.Mesh(taperedTube(THREE, points, 0.0062, 0.45, 8), material));
  },
};

/* ------------------------------------------------------------------ */
/* The Salmoner: spawning sockeye salmon in the matte black, gold tiger */
/* stripes and sunburst disc of The Summoner auto rifle.                */
/* ------------------------------------------------------------------ */

const SALMON_DISC = [0.655, 0.03];

const SALMON_LOOK = {
  bellyLine: -0.8, backLine: 0.6, roughness: 0.24, metalness: 0.34,
  scaleColumns: 44, scaleRows: 34, scaleStrength: 0.3, scaleShine: 0.26, scaleRelief: 0.55, reliefScale: 3, scaleEdgeInk: [0.3, 0.02, 0.02],
  pupilSize: 0.38, eyeShade: 0.6, lipColour: "#4d6b34", lowerLipColour: "#d9dcae",
  hasGlow: true, hasFinGlow: true, hasEyeGlow: true, hasFineSkin: true,
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.ember, near(point.vertical + 0.25, 0.2, 0.7) * 0.6);
    // The green head, dark on top, pale along the jaw, with dark freckles.
    const isHead = rise(-0.003, 0.001, point.headward);
    mixInk(ink, inks.head, isHead);
    mixInk(ink, inks.moss, isHead * near(point.vertical + 0.1, 0.1, 0.55) * 0.6);
    mixInk(ink, inks.headDark, isHead * rise(0.15, 0.75, point.vertical) * 0.85);
    mixInk(ink, inks.headDark, isHead * rise(0.6, 0.72, point.noise(0.013, 3)) * rise(-0.35, 0.1, point.vertical) * 0.55);
    mixInk(ink, inks.chin, isHead * (1 - rise(-0.92, -0.5, point.vertical)) * 0.7);
    mixInk(ink, inks.chin, isHead * near(point.height - curveOfLips(SALMON_SPEC, point.along) - 0.01, 0.003, 0.012) * rise(0.82, 0.85, point.along) * 0.6);
  },
  // The black hump, its lower edge torn into points, with gold stripes that
  // run round the disc.
  paintDetail(point, inks, ink, glow) {
    const fromDiscAlong = point.along - SALMON_DISC[0];
    const fromDiscHeight = point.height - SALMON_DISC[1];
    const distance = Math.hypot(fromDiscAlong, fromDiscHeight);
    const angle = Math.atan2(fromDiscHeight, fromDiscAlong);
    const isBody = 1 - rise(-0.0045, -0.002, point.headward);
    // Stripes: rings round the disc that swell and break as they go round.
    const ring = distance - 0.066 + Math.sin(angle * 3 + distance * 40) * 0.004;
    const spacing = 0.034;
    const index = Math.round(ring / spacing);
    const swell = 0.5 + 0.5 * Math.sin(angle * 5 + index * 2.4);
    const width = 0.0035 + 0.0075 * swell * swell;
    const across = Math.abs(ring - index * spacing);
    // The lower edge of the striped part rises towards the tail.
    const edge = 0.008 + 0.055 * Math.pow(Math.max(0.62 - point.along, 0) / 0.5, 1.2);
    const torn = edge + 0.024 * Math.sin(ring * (Math.PI * 2 / spacing) + 1.5);
    const isHump = rise(torn - 0.002, torn + 0.002, point.height) * isBody * rise(0.1, 0.12, point.along);
    mixInk(ink, inks.black, isHump * 0.94);
    point.relief = point.relief + (0.62 - point.relief) * isHump;
    if (index >= 0) {
      const stripe = (1 - rise(width - 0.001, width + 0.0012, across)) * isHump;
      mixInk(ink, inks.gold, stripe);
      mixInk(ink, inks.goldLight, stripe * near(across, 0, width * 0.7) * 0.5);
      mixInk(glow, inks.gold, stripe * 0.42);
    }
    // The sunburst disc.
    mixInk(ink, inks.black, 1 - rise(0.045, 0.047, distance));
    const rays = 0.5 + 0.5 * Math.cos(angle * 14);
    const burst = near(distance - 0.0405, 0.0018, 0.0032) + (1 - rise(0.012, 0.0135, distance))
      + near(distance - 0.0255, 0.0062, 0.0078) * rise(0.35, 0.6, rays - (distance - 0.02) * 26);
    const lit = Math.min(burst, 1);
    mixInk(ink, inks.goldLight, lit);
    mixInk(glow, inks.gold, lit * 0.95);
    mixInk(ink, inks.black, near(distance, 0.005, 0.0065));
  },
  paintJaw(kit, unit, fromChin, inks, ink) {
    mixInk(ink, inks.head, rise(0.72, 0.95, fromChin) * 0.55);
  },
  paintFin(name, unit, reach, ray, inks, ink, glow) {
    if (name === "back" || name === "adipose") {
      mixInk(ink, inks.black, 0.88);
    } else {
      mixInk(ink, inks.black, rise(0.45, 0.95, reach) * 0.7);
    }
    if (name === "pectoral" || name === "pelvic") {
      return;
    }
    const wave = offCentre(reach + Math.sin(unit * 21) * 0.035, 0.3);
    const stripe = near(wave, 0.03 + 0.03 * Math.sin(unit * 17 + reach * 6), 0.075) * rise(0.2, 0.35, reach);
    if (name === "back" || name === "tail") {
      mixInk(ink, inks.gold, stripe * 0.95);
      mixInk(glow, inks.gold, stripe * 0.35);
    }
    mixInk(ink, inks.goldLight, rise(0.91, 0.95, reach) * 0.95);
    mixInk(glow, inks.gold, rise(0.91, 0.95, reach) * 0.4);
  },
};

/* ------------------------------------------------------------------ */
/* What fish-models.js reads                                            */
/* ------------------------------------------------------------------ */

// Fish with a high back fin lie a little less far over than usual and a touch
// higher, or the fin (and the pupfish's ladder) would vanish into the bank.
export const families = {
  "river-pupfish": { spec: PUPFISH_SPEC, build: builderFor(PUPFISH_LOOK), flop: flopInCurve, restTilt: 1.7, restHeight: 0.08 },
  "river-ruffe": { spec: RUFFE_SPEC, build: builderFor(RUFFE_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "river-bream": { spec: BREAM_SPEC, build: builderFor(BREAM_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "river-barb": { spec: BARB_SPEC, build: builderFor(BARB_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "river-gar": { spec: GAR_SPEC, build: builderFor(GAR_LOOK), flop: flopInCurve },
  "river-discus": { spec: DISCUS_SPEC, build: builderFor(DISCUS_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "river-cod": { spec: COD_SPEC, build: builderFor(COD_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
  "river-salmon": { spec: SALMON_SPEC, build: builderFor(SALMON_LOOK), flop: flopInCurve, restTilt: 1.72, restHeight: 0.09 },
};

// `patterns` stays empty: these fish are painted by their own looks above,
// which read every colour here by name.
export const recipes = {
  "resilient-pupfish": {
    family: "river-pupfish", patterns: [],
    colours: { back: "#1f4fa8", flank: "#2f86dc", belly: "#a9d4ee", fin: "#2a68bd", finTip: "#1c3f86", pattern: "#173a86", sheen: "#63c4f4",
      lemon: "#f7e13a", maroon: "#6d1f22", steel: "#22262a", wear: "#a08a84", ladder: "#1a1d20", eye: "#e8c95a", eyeRing: "#fff2b0", pupil: "#0a0a0c" },
  },
  "dead-zone-ruffe": {
    family: "river-ruffe", patterns: [],
    colours: { back: "#6a5b2a", flank: "#ceab58", belly: "#f7eecd", fin: "#b9a263", finTip: "#a08a4e", pattern: "#2f2712", spine: "#e6d7a2",
      teal: "#1f8372", grey: "#a9b0ac", eye: "#e8431c", eyeRing: "#ff8a4a", pupil: "#1a0806" },
  },
  "penumbream-gsm": {
    family: "river-bream", patterns: [],
    colours: { back: "#54431f", flank: "#b98c42", belly: "#efe0b4", fin: "#3a3431", finTip: "#262324", pattern: "#2b2115", gold: "#e2b45c",
      crimson: "#8e1f27", crimsonLight: "#c8555a", frame: "#1b1c1f", white: "#ffffff", blue: "#3a8dff", eye: "#d9b45a", eyeRing: "#fff0c0", pupil: "#0a0a0c" },
  },
  "suros-throwbarb": {
    family: "river-barb", patterns: [],
    colours: { back: "#7c7f3a", flank: "#dc3a3a", belly: "#f07460", fin: "#d8503a", finTip: "#c23a2c", pattern: "#17140f", rose: "#f0384a",
      gold: "#f0b458", teal: "#14685a", tealLight: "#4db09c", steel: "#15191a", eye: "#e88a3a", eyeRing: "#ffe0a0", pupil: "#0a0a0c" },
  },
  "spotted-vinegar-2si": {
    family: "river-gar", patterns: [],
    colours: { back: "#5f5c2c", flank: "#c9b765", belly: "#f2ebcc", fin: "#9a8d5a", finTip: "#7a7048", pattern: "#1d1d16", slate: "#4a5768",
      cream: "#ecdfb4", metal: "#474b4c", teal: "#3fb8a4", yellow: "#e8d43a", jaw: "#8f8a62", eye: "#d9b84a", eyeRing: "#fff0b0", pupil: "#0a0a0c" },
  },
  "discusonance-34": {
    family: "river-discus", patterns: [], scale: 0.9,
    colours: { back: "#93703f", flank: "#cf9d52", belly: "#cf9d52", fin: "#7a6048", finTip: "#5d4838", pattern: "#33261d", camouflage: "#8a745c",
      pale: "#d3bd9a", wave: "#4fd8c0", lime: "#b6f03c", red: "#c8402c", eye: "#e0281c", eyeRing: "#ff7050", pupil: "#0a0a0c" },
  },
  "codlands-mk-24": {
    family: "river-cod", patterns: [],
    colours: { back: "#8c3f33", flank: "#b9604c", belly: "#efe9e0", fin: "#8f4436", finTip: "#6e342b", pattern: "#4a201a", camouflage: "#6a2a25",
      dust: "#dba896", brass: "#d0a052", brassLight: "#f6e2ae", grip: "#6d6a68", eye: "#d8b06a", eyeRing: "#ffeec0", pupil: "#0a0a0c" },
  },
  "the-salmoner": {
    family: "river-salmon", patterns: [],
    colours: { back: "#a8161c", flank: "#d8201f", belly: "#e8503c", fin: "#a81a1c", finTip: "#5e1014", pattern: "#2a0a0a", ember: "#f03a24",
      head: "#4f7d3c", headDark: "#1b3a1d", moss: "#7c9a44", chin: "#dfe0b4", jaw: "#a9b87a", black: "#121214", gold: "#e8ae2c", goldLight: "#ffe08a", eye: "#f0c040", eyeRing: "#fff0a0", pupil: "#0a0a0c" },
  },
};
