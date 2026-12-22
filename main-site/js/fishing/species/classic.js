// Fishing: the eight ordinary, deep-bodied fish named after weapons (croaker,
// wrasse, perch, bass, scup, bluegill, walleye and mullet).
//
// They share one way of being built, below the shape tables: a smooth body
// lofted from a table, a skin painted pixel by pixel, thin fins with painted
// rays, a set-in eye with an iris, and lips or a real lower jaw. A flop moves
// the corners themselves along one smooth curve, so no fold shows. What makes
// each one its own species is its shape table (`spec`) and its painter
// (`look`), which also carries what it borrows from its weapon.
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

const CROAKER_SPEC = {
  profile: [[0, 0.032, 0.03, 0.012], [0.08, 0.036, 0.034, 0.016], [0.2, 0.058, 0.052, 0.027], [0.34, 0.095, 0.08, 0.043],
    [0.48, 0.13, 0.1, 0.057], [0.62, 0.153, 0.111, 0.067], [0.72, 0.155, 0.11, 0.07], [0.82, 0.124, 0.1, 0.066], [0.91, 0.083, 0.082, 0.054], [1, 0.046, 0.05, 0.036]],
  bend: [[0, 0], [0.75, 0], [1, -0.018]],
  nose: 0.055, sidePower: 1.05,
  gill: { along: 0.765, bulge: 0.045 },
  eye: { along: 0.885, height: 0.036, radius: 0.0235 },
  lips: { line: [[0.93, -0.066], [0.955, -0.064], [0.978, -0.055]], front: [0.484, -0.049], radius: 0.0088 },
  ridges: [
    { name: "spiny", side: "top", from: 0.5, to: 0.7, rake: 0.42, spines: 9, notch: 0.24, rows: [[0, 0.018], [0.25, 0.05], [0.6, 0.095], [0.85, 0.118], [1, 0.05]] },
    { name: "soft", side: "top", from: 0.12, to: 0.5, rake: 0.4, rays: 22, rows: [[0, 0.03], [0.4, 0.05], [0.85, 0.066], [0.97, 0.05], [1, 0.018]] },
    { name: "anal", side: "bottom", from: 0.24, to: 0.35, rake: 0.5, rays: 8, rows: [[0, 0.02], [0.5, 0.05], [0.9, 0.072], [1, 0.03]] },
  ],
  tail: { root: 0.029, bow: 0.012, rays: 17, rows: [[0, -0.125, 0.096], [0.125, -0.15, 0.078], [0.3125, -0.182, 0.04], [0.5, -0.202, 0]] },
  pectoral: { along: 0.735, height: -0.034, root: 0.017, swing: 0.42, droop: 0.24, rays: 12, rows: [[0, -0.15, 0.014], [0.2, -0.145, -0.004], [0.5, -0.115, -0.032], [0.8, -0.075, -0.044], [1, -0.035, -0.038]] },
  pelvic: { along: 0.69, height: -0.1, root: 0.012, swing: 0.32, droop: 0.72, rays: 6, rows: [[0, -0.1, 0.01], [0.3, -0.115, -0.012], [0.7, -0.075, -0.03], [1, -0.035, -0.022]] },
};

const WRASSE_SPEC = {
  profile: [[0, 0.066, 0.064, 0.02], [0.1, 0.07, 0.068, 0.029], [0.24, 0.098, 0.092, 0.045], [0.4, 0.138, 0.126, 0.063],
    [0.56, 0.164, 0.146, 0.075], [0.7, 0.163, 0.143, 0.079], [0.82, 0.136, 0.12, 0.072], [0.92, 0.095, 0.082, 0.056], [1, 0.06, 0.048, 0.04]],
  bend: [[0, 0], [0.7, 0], [1, -0.012]],
  nose: 0.045, sidePower: 1,
  gill: { along: 0.76, bulge: 0.05 },
  eye: { along: 0.87, height: 0.052, radius: 0.021 },
  lips: { line: [[0.93, -0.034], [0.95, -0.029], [0.972, -0.022]], front: [0.492, -0.016], radius: 0.0155 },
  ridges: [
    { name: "back", side: "top", from: 0.12, to: 0.75, rake: 0.36, spines: 17, spinyFrom: 0.4, notch: 0.2, rays: 14, rows: [[0, 0.03], [0.07, 0.078], [0.2, 0.1], [0.32, 0.085], [0.42, 0.064], [0.7, 0.066], [0.92, 0.06], [1, 0.024]] },
    { name: "anal", side: "bottom", from: 0.15, to: 0.41, rake: 0.45, rays: 13, rows: [[0, 0.03], [0.15, 0.076], [0.45, 0.086], [0.75, 0.06], [1, 0.03]] },
  ],
  tail: { root: 0.063, bow: 0.012, rays: 15, rows: [[0, -0.115, 0.1], [0.125, -0.148, 0.086], [0.3125, -0.176, 0.046], [0.5, -0.184, 0]] },
  pectoral: { along: 0.73, height: -0.03, root: 0.026, swing: 0.5, droop: 0.14, rays: 14, rows: [[0, -0.105, 0.052], [0.25, -0.14, 0.03], [0.5, -0.145, -0.01], [0.75, -0.115, -0.05], [1, -0.05, -0.055]] },
  pelvic: { along: 0.68, height: -0.128, root: 0.012, swing: 0.3, droop: 0.6, rays: 6, rows: [[0, -0.1, 0.012], [0.3, -0.12, -0.01], [0.7, -0.08, -0.032], [1, -0.035, -0.024]] },
};

const PERCH_SPEC = {
  profile: [[0, 0.032, 0.029, 0.012], [0.09, 0.038, 0.034, 0.017], [0.22, 0.068, 0.058, 0.031], [0.38, 0.12, 0.094, 0.05],
    [0.54, 0.164, 0.12, 0.067], [0.67, 0.178, 0.127, 0.073], [0.77, 0.155, 0.119, 0.07], [0.87, 0.102, 0.094, 0.058], [0.94, 0.068, 0.07, 0.046], [1, 0.044, 0.045, 0.034]],
  bend: [[0, 0], [0.7, 0], [1, -0.014]],
  nose: 0.04, sidePower: 1.05,
  gill: { along: 0.765, bulge: 0.05 },
  eye: { along: 0.888, height: 0.032, radius: 0.0235 },
  lips: { line: [[0.91, -0.055], [0.94, -0.045], [0.972, -0.03]], front: [0.492, -0.022], radius: 0.0072 },
  ridges: [
    { name: "spiny", side: "top", from: 0.42, to: 0.75, rake: 0.36, spines: 13, notch: 0.26, rows: [[0, 0.02], [0.15, 0.055], [0.4, 0.108], [0.68, 0.142], [0.88, 0.128], [1, 0.05]] },
    { name: "soft", side: "top", from: 0.19, to: 0.4, rake: 0.42, rays: 13, rows: [[0, 0.02], [0.4, 0.058], [0.8, 0.09], [0.94, 0.082], [1, 0.03]] },
    { name: "anal", side: "bottom", from: 0.2, to: 0.34, rake: 0.42, rays: 9, rows: [[0, 0.022], [0.4, 0.06], [0.8, 0.084], [0.94, 0.07], [1, 0.03]] },
  ],
  tail: { root: 0.028, bow: 0.014, rays: 17, rows: [[0, -0.16, 0.12], [0.0625, -0.176, 0.112], [0.1875, -0.158, 0.076], [0.3125, -0.134, 0.042], [0.5, -0.12, 0]] },
  pectoral: { along: 0.73, height: -0.04, root: 0.018, swing: 0.5, droop: 0.18, rays: 12, rows: [[0, -0.115, 0.03], [0.25, -0.13, 0.008], [0.5, -0.118, -0.02], [0.8, -0.078, -0.04], [1, -0.035, -0.036]] },
  pelvic: { along: 0.68, height: -0.112, root: 0.014, swing: 0.34, droop: 0.66, rays: 6, rows: [[0, -0.115, 0.012], [0.3, -0.132, -0.014], [0.7, -0.085, -0.038], [1, -0.035, -0.026]] },
};

const BASS_SPEC = {
  profile: [[0, 0.039, 0.037, 0.014], [0.1, 0.047, 0.044, 0.021], [0.24, 0.08, 0.072, 0.04], [0.42, 0.122, 0.112, 0.064],
    [0.58, 0.145, 0.137, 0.08], [0.7, 0.145, 0.139, 0.085], [0.78, 0.132, 0.128, 0.083], [0.82, 0.122, 0.098, 0.079], [0.86, 0.106, 0.064, 0.073], [0.92, 0.08, 0.044, 0.061], [1, 0.046, 0.026, 0.046]],
  bend: [[0, 0], [1, 0]],
  nose: 0.045, sidePower: 0.98,
  gill: { along: 0.735, bulge: 0.05 },
  eye: { along: 0.885, height: 0.044, radius: 0.0215 },
  lips: { line: [[0.8, -0.072], [0.85, -0.052], [0.91, -0.034], [0.965, -0.018]], front: [0.492, -0.012], radius: 0.0085, isUpperOnly: true },
  jaw: [[0.755, -0.07, -0.118, 0.07], [0.8, -0.07, -0.13, 0.081], [0.87, -0.068, -0.121, 0.074], [0.94, -0.059, -0.102, 0.061], [1.02, -0.045, -0.074, 0.047]],
  jawNose: 0.045,
  ridges: [
    { name: "spiny", side: "top", from: 0.45, to: 0.68, rake: 0.5, spines: 10, notch: 0.28, rows: [[0, 0.024], [0.2, 0.05], [0.6, 0.082], [0.85, 0.076], [1, 0.03]] },
    { name: "soft", side: "top", from: 0.2, to: 0.44, rake: 0.45, rays: 13, rows: [[0, 0.035], [0.3, 0.078], [0.7, 0.112], [0.9, 0.098], [1, 0.035]] },
    { name: "anal", side: "bottom", from: 0.2, to: 0.35, rake: 0.5, rays: 10, rows: [[0, 0.028], [0.3, 0.068], [0.7, 0.092], [0.92, 0.07], [1, 0.03]] },
  ],
  tail: { root: 0.036, bow: 0.02, rays: 17, rows: [[0, -0.15, 0.118], [0.0625, -0.172, 0.116], [0.1875, -0.172, 0.084], [0.3125, -0.156, 0.046], [0.5, -0.145, 0]] },
  pectoral: { along: 0.7, height: -0.045, root: 0.02, swing: 0.5, droop: 0.2, rays: 13, rows: [[0, -0.105, 0.034], [0.25, -0.13, 0.014], [0.5, -0.122, -0.02], [0.8, -0.08, -0.044], [1, -0.035, -0.04]] },
  pelvic: { along: 0.65, height: -0.126, root: 0.014, swing: 0.32, droop: 0.58, rays: 6, rows: [[0, -0.095, 0.014], [0.3, -0.112, -0.01], [0.7, -0.075, -0.032], [1, -0.035, -0.024]] },
};

const SCUP_SPEC = {
  profile: [[0, 0.028, 0.026, 0.01], [0.07, 0.029, 0.027, 0.012], [0.17, 0.058, 0.05, 0.023], [0.3, 0.118, 0.102, 0.041],
    [0.45, 0.18, 0.148, 0.056], [0.6, 0.212, 0.168, 0.065], [0.72, 0.212, 0.166, 0.067], [0.82, 0.188, 0.148, 0.062], [0.9, 0.148, 0.12, 0.053], [0.96, 0.108, 0.09, 0.043], [1, 0.082, 0.066, 0.036]],
  bend: [[0, 0], [0.62, 0], [0.8, -0.012], [1, -0.055]],
  nose: 0.055, sidePower: 1.12,
  gill: { along: 0.755, bulge: 0.045 },
  eye: { along: 0.868, height: 0.05, radius: 0.03 },
  lips: { line: [[0.945, -0.082], [0.96, -0.078], [0.978, -0.071]], front: [0.489, -0.065], radius: 0.0085 },
  ridges: [
    { name: "back", side: "top", from: 0.17, to: 0.74, rake: 0.5, spines: 12, spinyFrom: 0.4, notch: 0.26, rays: 12, rows: [[0, 0.03], [0.1, 0.044], [0.38, 0.05], [0.6, 0.072], [0.82, 0.096], [0.95, 0.075], [1, 0.03]] },
    { name: "anal", side: "bottom", from: 0.17, to: 0.42, rake: 0.5, rays: 11, rows: [[0, 0.028], [0.4, 0.044], [0.8, 0.064], [0.95, 0.055], [1, 0.02]] },
  ],
  tail: { root: 0.025, bow: 0.014, rays: 17, rows: [[0, -0.2, 0.172], [0.0625, -0.188, 0.146], [0.1875, -0.128, 0.076], [0.3125, -0.096, 0.034], [0.5, -0.082, 0]] },
  pectoral: { along: 0.735, height: -0.045, root: 0.018, swing: 0.3, droop: 0.24, rays: 13, rows: [[0, -0.27, 0.034], [0.12, -0.225, 0.008], [0.4, -0.13, -0.026], [0.75, -0.07, -0.038], [1, -0.03, -0.032]] },
  pelvic: { along: 0.68, height: -0.152, root: 0.013, swing: 0.28, droop: 0.6, rays: 6, rows: [[0, -0.13, 0.012], [0.3, -0.115, -0.014], [0.7, -0.07, -0.03], [1, -0.03, -0.022]] },
};

const BLUEGILL_SPEC = {
  profile: [[0, 0.043, 0.041, 0.012], [0.07, 0.046, 0.044, 0.014], [0.16, 0.086, 0.082, 0.025], [0.28, 0.158, 0.148, 0.041],
    [0.42, 0.222, 0.204, 0.056], [0.56, 0.25, 0.228, 0.066], [0.68, 0.244, 0.226, 0.069], [0.79, 0.206, 0.2, 0.063], [0.88, 0.152, 0.154, 0.052], [0.95, 0.102, 0.106, 0.041], [1, 0.07, 0.07, 0.034]],
  bend: [[0, 0], [0.65, 0], [1, -0.02]],
  nose: 0.05, sidePower: 1.12,
  gill: { along: 0.73, bulge: 0.045 },
  eye: { along: 0.868, height: 0.036, radius: 0.0285 },
  lips: { line: [[0.95, -0.028], [0.965, -0.022], [0.98, -0.016]], front: [0.492, -0.01], radius: 0.0078 },
  ridges: [
    { name: "back", side: "top", from: 0.15, to: 0.7, rake: 0.42, spines: 10, spinyFrom: 0.42, notch: 0.22, rays: 12, rows: [[0, 0.04], [0.1, 0.108], [0.25, 0.13], [0.38, 0.1], [0.48, 0.076], [0.8, 0.08], [0.95, 0.055], [1, 0.024]] },
    { name: "anal", side: "bottom", from: 0.15, to: 0.44, rake: 0.5, rays: 12, rows: [[0, 0.04], [0.14, 0.1], [0.36, 0.118], [0.65, 0.074], [0.92, 0.05], [1, 0.02]] },
  ],
  tail: { root: 0.04, bow: 0.018, rays: 17, rows: [[0, -0.16, 0.134], [0.0625, -0.18, 0.126], [0.1875, -0.168, 0.088], [0.3125, -0.146, 0.048], [0.5, -0.134, 0]] },
  pectoral: { along: 0.7, height: -0.06, root: 0.019, swing: 0.34, droop: 0.12, rays: 13, rows: [[0, -0.235, 0.05], [0.12, -0.215, 0.022], [0.4, -0.145, -0.022], [0.75, -0.08, -0.042], [1, -0.03, -0.034]] },
  pelvic: { along: 0.655, height: -0.21, root: 0.014, swing: 0.28, droop: 0.62, rays: 6, rows: [[0, -0.14, 0.012], [0.3, -0.12, -0.014], [0.7, -0.075, -0.034], [1, -0.03, -0.024]] },
};

const WALLEYE_SPEC = {
  profile: [[0, 0.026, 0.024, 0.01], [0.09, 0.031, 0.029, 0.016], [0.24, 0.056, 0.05, 0.032], [0.42, 0.086, 0.077, 0.05],
    [0.58, 0.103, 0.092, 0.061], [0.7, 0.103, 0.094, 0.064], [0.8, 0.09, 0.084, 0.061], [0.86, 0.079, 0.058, 0.056], [0.92, 0.061, 0.034, 0.046], [1, 0.036, 0.018, 0.033]],
  bend: [[0, 0], [1, 0]],
  nose: 0.045, sidePower: 0.98,
  gill: { along: 0.765, bulge: 0.045 },
  eye: { along: 0.9, height: 0.032, radius: 0.0265 },
  lips: { line: [[0.855, -0.047], [0.9, -0.034], [0.945, -0.024], [0.972, -0.016]], front: [0.492, -0.01], radius: 0.0062, isUpperOnly: true },
  jaw: [[0.8, -0.047, -0.074, 0.05], [0.845, -0.048, -0.082, 0.058], [0.9, -0.049, -0.077, 0.05], [0.95, -0.044, -0.067, 0.04], [0.995, -0.037, -0.054, 0.031]],
  jawNose: 0.04, hasTeeth: true,
  ridges: [
    { name: "spiny", side: "top", from: 0.46, to: 0.7, rake: 0.42, spines: 12, notch: 0.24, rows: [[0, 0.018], [0.2, 0.052], [0.5, 0.084], [0.8, 0.098], [0.95, 0.075], [1, 0.03]] },
    { name: "soft", side: "top", from: 0.19, to: 0.42, rake: 0.42, rays: 18, rows: [[0, 0.022], [0.4, 0.05], [0.8, 0.078], [0.95, 0.068], [1, 0.02]] },
    { name: "anal", side: "bottom", from: 0.22, to: 0.37, rake: 0.45, rays: 11, rows: [[0, 0.02], [0.4, 0.046], [0.8, 0.07], [0.95, 0.056], [1, 0.02]] },
  ],
  tail: { root: 0.024, bow: 0.012, rays: 17, rows: [[0, -0.16, 0.118], [0.0625, -0.17, 0.108], [0.1875, -0.138, 0.066], [0.3125, -0.112, 0.034], [0.5, -0.098, 0]] },
  pectoral: { along: 0.735, height: -0.036, root: 0.014, swing: 0.45, droop: 0.22, rays: 12, rows: [[0, -0.1, 0.022], [0.25, -0.11, 0.004], [0.5, -0.098, -0.018], [0.8, -0.065, -0.034], [1, -0.03, -0.03]] },
  pelvic: { along: 0.68, height: -0.084, root: 0.012, swing: 0.34, droop: 0.56, rays: 6, rows: [[0, -0.1, 0.01], [0.3, -0.112, -0.012], [0.7, -0.074, -0.03], [1, -0.032, -0.022]] },
};

const MULLET_SPEC = {
  profile: [[0, 0.034, 0.032, 0.012], [0.1, 0.041, 0.04, 0.021], [0.24, 0.068, 0.067, 0.04], [0.42, 0.097, 0.1, 0.063],
    [0.6, 0.11, 0.115, 0.079], [0.74, 0.107, 0.112, 0.084], [0.85, 0.09, 0.096, 0.079], [0.94, 0.068, 0.076, 0.068], [1, 0.05, 0.058, 0.058]],
  bend: [[0, 0], [1, 0]],
  nose: 0.055, sidePower: 0.82,
  gill: { along: 0.765, bulge: 0.04 },
  eye: { along: 0.9, height: 0.014, radius: 0.0205 },
  lips: { line: [[0.95, -0.026], [0.965, -0.022], [0.982, -0.014]], front: [0.489, -0.008], radius: 0.0075 },
  ridges: [
    { name: "spiny", side: "top", from: 0.485, to: 0.575, rake: 0.55, spines: 4, notch: 0.42, rows: [[0, 0.03], [0.4, 0.075], [0.85, 0.105], [1, 0.07]] },
    { name: "soft", side: "top", from: 0.2, to: 0.3, rake: 0.6, rays: 8, rows: [[0, 0.03], [0.3, 0.036], [0.75, 0.078], [0.93, 0.086], [1, 0.02]] },
    { name: "anal", side: "bottom", from: 0.18, to: 0.31, rake: 0.6, rays: 9, rows: [[0, 0.03], [0.3, 0.038], [0.75, 0.074], [0.93, 0.08], [1, 0.02]] },
  ],
  tail: { root: 0.031, bow: 0.016, rays: 17, rows: [[0, -0.195, 0.148], [0.0625, -0.19, 0.13], [0.1875, -0.14, 0.074], [0.3125, -0.112, 0.036], [0.5, -0.1, 0]] },
  pectoral: { along: 0.735, height: 0.018, root: 0.016, swing: 0.42, droop: 0.06, rays: 12, rows: [[0, -0.135, 0.03], [0.2, -0.13, 0.012], [0.5, -0.1, -0.016], [0.8, -0.062, -0.032], [1, -0.028, -0.028]] },
  pelvic: { along: 0.6, height: -0.105, root: 0.012, swing: 0.34, droop: 0.5, rays: 6, rows: [[0, -0.095, 0.01], [0.3, -0.105, -0.01], [0.7, -0.07, -0.028], [1, -0.03, -0.02]] },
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
// nose, where the shape turns fastest.
function ringPlaces() {
  const places = [];
  for (let step = 0; step <= BODY_LENGTH_STEPS; step += 1) {
    places.push(1 - Math.pow(1 - step / BODY_LENGTH_STEPS, 1.45));
  }
  return places;
}

// The whole body. The tail end is closed by a last tiny ring inside the tail fin.
function bodyGeometry(THREE, surface) {
  const rings = [{ along: 0, share: 0.01, shift: -0.016 }];
  for (const along of ringPlaces()) {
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
  const paper = makePaper(SKIN_WIDTH, SKIN_HEIGHT, look.hasGlow === true);
  const point = {
    along: 0, height: 0, turn: 0, vertical: 0, headward: 0, scaleTone: 0, scaleMiddle: 0,
    // Smooth noise, the same for the same fish every time.
    noise(size, layer) {
      return kit.valueNoise(point.along / size + 40, point.height / size + 40, seed + layer);
    },
  };
  const ink = [0, 0, 0];
  const glow = [0, 0, 0];
  const halfHeight = SKIN_HEIGHT / 2;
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
      const gillShape = Math.max(1 - Math.pow((point.vertical + 0.05) / 0.92, 2), 0);
      point.headward = point.along - (spec.gill.along - spec.gill.bulge * gillShape);
      glow[0] = 0;
      glow[1] = 0;
      glow[2] = 0;
      paintSkinPoint(spec, look, point, inks, ink, glow);
      setPixel(paper, column, SKIN_HEIGHT - 1 - row, ink, glow);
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
      mixInk(ink, [0.42, 0.13, 0.12], rise(1.04, 1.1, fromChin));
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
    const builder = { recipe, spec, look, inks, surface, attach };
    const skinMaterial = paperMaterial(THREE, paintSkin(kit, spec, look, surface, inks, seed), look.roughness, look.metalness);
    const body = new THREE.Mesh(bodyGeometry(THREE, surface), skinMaterial);
    body.userData.hasRim = true;
    attach(body);
    const fins = spec.ridges.concat([{ ...spec.tail, name: "tail" }, { ...spec.pectoral, name: "pectoral" }, { ...spec.pelvic, name: "pelvic" }]);
    const finMaterial = paperMaterial(THREE, paintFins(look, fins, inks), 0.5, look.metalness * 0.5);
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
/* Stubborn Croaker: Atlantic croaker with the olive paint, black grips */
/* and drilled barrel shroud of the Stubborn Oak shotgun.               */
/* ------------------------------------------------------------------ */

const CROAKER_LOOK = {
  bellyLine: -0.35, backLine: 0.62, roughness: 0.36, metalness: 0.12,
  scaleColumns: 34, scaleRows: 26, scaleStrength: 0.26, scaleShine: 0.2, scaleEdgeInk: [0.32, 0.24, 0.16],
  pupilSize: 0.42, lipColour: "#8a6a58", lowerLipColour: "#efd9ca",
  // Rows of dark dots in slanting, slightly wavy lines over the upper side.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.blush, near(point.vertical + 0.02, 0.1, 0.5) * 0.45);
    const slanted = point.along + point.height * 0.62 + Math.sin(point.height * 85) * 0.003;
    const lineDistance = offCentre(slanted, 0.034);
    const dotDistance = offCentre(point.height + Math.floor(slanted / 0.034) * 0.005, 0.0155);
    const dot = near(Math.hypot(lineDistance, dotDistance * 0.8), 0.0042, 0.0076);
    const shown = rise(-0.22, 0.12, point.vertical) * (1 - rise(-0.03, 0.01, point.headward)) * rise(0.05, 0.12, point.along);
    mixInk(ink, inks.pattern, dot * shown * 0.9);
  },
  paintDetail(point, inks, ink) {
    // The gill cover is an olive plate drilled with rows of holes, as the
    // shotgun's barrel is.
    const plate = rise(0.004, 0.01, point.headward) * (1 - rise(0.05, 0.056, point.headward)) * rise(-0.72, -0.6, point.vertical) * (1 - rise(0.62, 0.74, point.vertical));
    mixInk(ink, inks.plate, plate * 0.85);
    const row = Math.round((point.headward - 0.0205) / 0.0165);
    const holeAlong = point.headward - 0.0205 - row * 0.0165;
    const holeHeight = offCentre(point.height + row * 0.0105, 0.021);
    mixInk(ink, inks.steel, near(Math.hypot(holeAlong, holeHeight), 0.0044, 0.0066) * plate);
    // A dusky snout, the brassy cheek and the dark smudge at the root of the
    // side fin.
    const isHead = rise(0.05, 0.075, point.headward);
    mixInk(ink, inks.brass, isHead * near(point.vertical + 0.3, 0.15, 0.6) * 0.32);
    mixInk(ink, inks.back, isHead * rise(-0.05, 0.42, point.vertical) * 0.62);
    mixInk(ink, inks.back, rise(0.92, 1, point.along) * rise(-0.6, 0, point.vertical) * 0.5);
    const freckles = rise(0.6, 0.72, point.noise(0.011, 7)) * isHead * rise(-0.55, -0.1, point.vertical);
    mixInk(ink, inks.pattern, freckles * 0.5);
    mixInk(ink, inks.brass, rise(0.0, 0.02, point.headward) * near(point.vertical + 0.25, 0.2, 0.6) * 0.3);
    mixInk(ink, inks.steel, near(Math.hypot(point.along - 0.728, (point.height + 0.03) * 0.8), 0.006, 0.02) * 0.65);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.steel, 0.82);
      mixInk(ink, [0.62, 0.65, 0.66], ray.line * 0.5);
    } else if (name === "soft") {
      const dots = near(offCentre(unit, 0.05), 0.004, 0.014) * near(offCentre(reach, 0.34), 0.05, 0.12);
      mixInk(ink, inks.pattern, dots * 0.75);
      mixInk(ink, inks.steel, rise(0.82, 0.95, reach) * 0.6);
    } else if (name === "tail") {
      mixInk(ink, inks.steel, rise(0.8, 1, reach) * 0.45);
    }
  },
  // Three pairs of short whiskers under the chin.
  addExtras(THREE, builder) {
    const material = new THREE.MeshStandardMaterial({ color: "#ecdccb", roughness: 0.6 });
    for (const along of [0.952, 0.935, 0.918]) {
      for (const side of [1, -1]) {
        const root = builder.surface.flankAt(along, -0.2, side).position;
        const rootZ = side * 0.013;
        const points = [[root[0], root[1] + 0.004, rootZ], [root[0] + 0.002, root[1] - 0.006, rootZ * 1.2], [root[0] - 0.005, root[1] - 0.012, rootZ * 1.4]];
        builder.attach(new THREE.Mesh(taperedTube(THREE, points, 0.0032, 0.5, 4), material));
      }
    }
  },
};

/* ------------------------------------------------------------------ */
/* Wrasse for the Wicked: ballan wrasse with the riveted white blade    */
/* and dark cutting edge of the Rest for the Wicked sword.              */
/* ------------------------------------------------------------------ */

// The pale blade along the flank: its upper and lower edges by place.
function wrasseBlade(along, height) {
  const upper = 0.03 + (along - 0.4) * 0.03;
  const lower = -0.012 + (along - 0.4) * 0.01 + rise(0.2, 0.06, along) * 0.03;
  const inside = rise(lower - 0.003, lower + 0.003, height) * (1 - rise(upper - 0.003, upper + 0.003, height));
  return { inside: inside * rise(0.07, 0.1, along), lower, upper };
}

const WRASSE_LOOK = {
  bellyLine: -0.5, backLine: 0.6, roughness: 0.4, metalness: 0.06,
  scaleColumns: 23, scaleRows: 21, scaleStrength: 0.5, scaleShine: 0.05, scaleEdgeInk: [0.2, 0.1, 0.05],
  pupilSize: 0.4, lipColour: "#e8b48c", lowerLipColour: "#f2c8a4",
  // Blotchy red-brown over olive.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.pattern, rise(0.42, 0.72, point.noise(0.07, 1)) * 0.6);
    mixInk(ink, inks.back, rise(0.5, 0.8, point.noise(0.03, 2)) * 0.45);
  },
  // A pale spot on every scale, then the blade laid over them.
  paintScale(point, inks, ink, scaled) {
    const spot = near(Math.hypot((point.scaleTone - 0.25) * 1.3, (1 - point.scaleMiddle) * 0.42), 0.07, 0.17);
    mixInk(ink, inks.spot, spot * 0.85 * scaled);
    const blade = wrasseBlade(point.along, point.height);
    mixInk(ink, inks.blade, blade.inside * 0.88 * scaled);
    mixInk(ink, inks.steel, near(point.height - blade.lower + 0.005, 0.003, 0.0065) * 0.85 * scaled * rise(0.07, 0.1, point.along));
    const rivet = Math.hypot(offCentre(point.along, 0.06), point.height - (blade.lower + blade.upper) * 0.5);
    mixInk(ink, inks.steel, near(rivet, 0.003, 0.0052) * blade.inside * scaled);
  },
  // Fine wavy lines on the cheek.
  paintDetail(point, inks, ink) {
    const wave = offCentre(point.height + Math.sin(point.along * 90) * 0.006 + point.along * 0.35, 0.021);
    mixInk(ink, inks.spot, near(wave, 0.002, 0.0055) * rise(0.008, 0.02, point.headward) * (1 - rise(0.55, 0.8, point.vertical)) * (1 - rise(0.92, 0.95, point.along)) * 0.75);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    const dots = near(offCentre(unit + reach * 0.03, 0.07), 0.006, 0.02) * near(offCentre(reach, 0.36), 0.05, 0.13);
    if (name !== "pectoral") {
      mixInk(ink, inks.spot, dots * 0.8);
      mixInk(ink, inks.steel, rise(0.84, 0.93, reach) * 0.85);
    }
    if (ray.isSpiny) {
      mixInk(ink, inks.blade, ray.line * 0.45);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Future Imperchfect: European perch with the bare steel of the Future */
/* Imperfect sword, a violet edge to its bars, and one bar out of line. */
/* ------------------------------------------------------------------ */

// [place on the back, width, how far down it reaches]
const PERCH_BARS = [[0.13, 0.012, -0.5], [0.235, 0.014, -0.45], [0.345, 0.017, -0.55], [0.465, 0.017, -0.5], [0.585, 0.02, -0.6], [0.69, 0.017, -0.45]];
const PERCH_BROKEN_BAR = 3;

const PERCH_LOOK = {
  bellyLine: -0.5, backLine: 0.55, roughness: 0.34, metalness: 0.12,
  scaleColumns: 40, scaleRows: 30, scaleStrength: 0.24, scaleShine: 0.2, scaleEdgeInk: [0.12, 0.14, 0.05],
  pupilSize: 0.4, lipColour: "#8d8a4c", lowerLipColour: "#d9d6a8",
  // Six wedge-shaped bars; the fourth slips backwards halfway down.
  paintPattern(point, inks, ink) {
    for (let index = 0; index < PERCH_BARS.length; index += 1) {
      const bar = PERCH_BARS[index];
      let centre = bar[0] + Math.sin(point.height * 22 + index) * 0.004;
      let strength = 1;
      if (index === PERCH_BROKEN_BAR) {
        const slip = rise(0.024, 0.027, point.height);
        centre = centre - 0.028 * (1 - slip);
        strength = 1 - near(point.height - 0.0255, 0.0015, 0.004);
      }
      const width = bar[1] * (0.42 + 0.72 * rise(-0.7, 0.8, point.vertical));
      const shown = rise(bar[2] - 0.12, bar[2] + 0.12, point.vertical) * strength;
      const distance = point.along - centre;
      mixInk(ink, inks.edge, near(distance, width, width + 0.013) * shown * 0.55);
      mixInk(ink, inks.pattern, near(distance, width * 0.72, width + 0.004) * shown * 0.92);
    }
  },
  // A brushed-steel gill plate.
  paintDetail(point, inks, ink) {
    const plate = rise(0.004, 0.012, point.headward) * (1 - rise(0.045, 0.054, point.headward)) * rise(-0.75, -0.5, point.vertical) * (1 - rise(0.3, 0.5, point.vertical));
    mixInk(ink, inks.steel, plate * (0.62 + 0.2 * Math.sin(point.height * 900)));
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.sail, 1);
      mixInk(ink, inks.steel, ray.line * 0.85);
      const blotch = Math.hypot((unit - 0.13) / 0.13, (reach - 0.5) / 0.5);
      mixInk(ink, BLACK_INK, (1 - rise(0.6, 1, blotch)) * 0.95);
      mixInk(ink, inks.edge, near(blotch - 1, 0.06, 0.2) * 0.6);
    } else if (name === "soft") {
      mixInk(ink, inks.sail, 1);
    } else if (name === "pectoral") {
      mixInk(ink, inks.flank, 0.55);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Bass Attacks: largemouth bass with the polished brass, black grip    */
/* and orange sight dots of the Brass Attacks sidearm.                  */
/* ------------------------------------------------------------------ */

const BASS_LOOK = {
  bellyLine: -0.42, backLine: 0.5, roughness: 0.28, metalness: 0.22,
  scaleColumns: 34, scaleRows: 26, scaleStrength: 0.3, scaleShine: 0.24, scaleEdgeInk: [0.14, 0.14, 0.03],
  pupilSize: 0.4, lipColour: "#d9a93c", lowerLipColour: "#d9a93c",
  // The broken black stripe, and dark flecks above it.
  paintPattern(point, inks, ink) {
    mixInk(ink, inks.pattern, rise(0.56, 0.74, point.noise(0.022, 1)) * rise(0.2, 0.5, point.vertical) * 0.55);
    const level = 0.006 + Math.sin(point.along * 26) * 0.004;
    const swell = 0.013 + 0.012 * rise(0.25, 0.75, point.noise(0.05, 2)) - rise(0.55, 0.8, point.along) * 0.005;
    const ragged = (point.noise(0.013, 3) - 0.5) * 0.013;
    const broken = 0.72 + 0.28 * rise(0.3, 0.42, point.noise(0.034, 4));
    mixInk(ink, inks.pattern, near(point.height - level + ragged, swell * 0.7, swell + 0.004) * broken * (1 - rise(0.93, 0.965, point.along)));
  },
  // The brass gill plate with an engraved edge and a dark stripe behind the eye.
  paintDetail(point, inks, ink) {
    const plate = rise(0.003, 0.009, point.headward) * rise(-0.8, -0.62, point.vertical) * (1 - rise(0.46, 0.6, point.vertical)) * (1 - rise(0.82, 0.86, point.along));
    const sheen = 0.5 + 0.5 * Math.sin(point.height * 48 + point.along * 26);
    mixInk(ink, inks.brass, plate * 0.9);
    mixInk(ink, inks.brassLight, plate * sheen * sheen * 0.85);
    mixInk(ink, inks.brassDark, plate * rise(0.55, 1, 1 - sheen) * 0.4);
    mixInk(ink, inks.pattern, plate * near(point.headward - 0.02, 0.001, 0.0035) * 0.7);
    mixInk(ink, inks.pattern, near(point.height - 0.012 - (point.along - 0.8) * 0.3, 0.004, 0.0085) * rise(0.003, 0.009, point.headward) * (1 - rise(0.86, 0.88, point.along)) * 0.9);
    const dot = Math.hypot(point.along - 0.722, point.height - 0.034);
    mixInk(ink, inks.pattern, near(dot, 0.009, 0.0115));
    mixInk(ink, inks.ember, near(dot, 0.0045, 0.0075));
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      mixInk(ink, inks.brass, 0.25 + ray.line * 0.7);
      mixInk(ink, inks.brassLight, ray.line * reach * 0.6);
    } else if (name !== "pectoral") {
      mixInk(ink, inks.pattern, near(offCentre(reach + Math.sin(unit * 40) * 0.03, 0.3), 0.03, 0.1) * 0.4);
      mixInk(ink, inks.brass, rise(0.86, 0.96, reach) * 0.75);
    }
  },
};

/* ------------------------------------------------------------------ */
/* Midnight Scup: scup in the pearl white, black, gold bands and violet */
/* of the Midnight Coup hand cannon.                                    */
/* ------------------------------------------------------------------ */

const SCUP_LOOK = {
  bellyLine: -0.45, backLine: 0.72, roughness: 0.24, metalness: 0.2,
  scaleColumns: 32, scaleRows: 30, scaleStrength: 0.2, scaleShine: 0.3, scaleEdgeInk: [0.42, 0.36, 0.56],
  pupilSize: 0.4, lipColour: "#b9a3b8", lowerLipColour: "#8f7f98",
  // A pearly pink and blue sheen, rows of blue flecks, and the black underside.
  paintPattern(point, inks, ink) {
    const sheen = Math.sin(point.height * 38 + point.along * 14 + point.noise(0.12, 1) * 3);
    mixInk(ink, inks.blush, rise(0, 1, sheen) * 0.3);
    mixInk(ink, inks.fleck, rise(0, 1, -sheen) * 0.16);
    mixInk(ink, inks.shadow, 1 - rise(-0.86, -0.72, point.vertical));
  },
  // One blue fleck on every other scale, in rows.
  paintScale(point, inks, ink, scaled) {
    const row = Math.floor((point.turn + 1) * 0.5 * 30 + 0.5);
    if (row % 2 === 0) {
      const spot = near(Math.hypot((point.scaleTone - 0.25) * 1.1, (1 - point.scaleMiddle) * 0.36), 0.09, 0.18);
      mixInk(ink, inks.fleck, spot * scaled * rise(-0.7, -0.4, point.vertical));
    }
  },
  // The two engraved gold bands, a gold brow and a violet gill edge.
  paintDetail(point, inks, ink, glow) {
    const bandShown = rise(-1, -0.95, point.vertical);
    for (const band of [-0.026, -0.4]) {
      const bowed = point.headward - band;
      const isBand = near(bowed, 0.009, 0.011) * bandShown;
      mixInk(ink, inks.gold, isBand);
      mixInk(ink, inks.goldDark, isBand * near(offCentre(point.height + Math.abs(bowed) * 0.9, 0.014), 0.001, 0.003) * 0.8);
      mixInk(ink, inks.goldDark, near(Math.abs(bowed) - 0.011, 0.0006, 0.002) * bandShown * 0.8);
      mixInk(ink, inks.goldLight, near(point.height - 0.05, 0.01, 0.05) * isBand * 0.4);
    }
    const seam = near(point.headward + 0.008, 0.002, 0.006) * rise(-0.7, -0.4, point.vertical) * (1 - rise(0.5, 0.75, point.vertical));
    mixInk(ink, inks.violet, seam);
    mixInk(glow, inks.violet, seam * 0.9);
    const brow = near(Math.hypot(point.along - 0.868, point.height - 0.05) - 0.037, 0.0015, 0.004);
    mixInk(ink, inks.gold, brow * 0.9);
  },
  hasGlow: true,
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "pectoral") {
      mixInk(ink, inks.blush, 0.72);
      mixInk(ink, inks.violet, rise(0.5, 1, reach) * 0.35);
      return;
    }
    mixInk(ink, inks.violet, near(reach - 0.45, 0.1, 0.4) * 0.55);
    if (ray.isSpiny) {
      mixInk(ink, inks.gold, ray.line * 0.95);
    }
    mixInk(ink, inks.gold, rise(0.88, 0.95, reach) * 0.95);
  },
};

/* ------------------------------------------------------------------ */
/* Falling Bluegillotine: bluegill with the dark green-black blade and  */
/* three burning blue-violet edges of the Falling Guillotine sword.     */
/* ------------------------------------------------------------------ */

const BLUEGILL_PRONGS = [
  [[0.66, 0.098], [0.6, 0.098], [0.54, 0.142], [0.34, 0.12]],
  [[0.655, 0.0], [0.57, 0.0], [0.52, 0.038], [0.17, 0.012]],
  [[0.62, -0.118], [0.56, -0.118], [0.51, -0.092], [0.31, -0.092]],
];
const BLUEGILL_SPUR = [[0.6, 0.022], [0.555, 0.022], [0.52, 0.05], [0.42, 0.045]];
const BLUEGILL_CHEEK = [
  [[0.945, -0.05], [0.9, -0.064], [0.86, -0.05], [0.8, -0.066], [0.72, -0.05]],
  [[0.93, -0.078], [0.885, -0.094], [0.84, -0.082], [0.78, -0.1], [0.725, -0.09]],
];

const BLUEGILL_LOOK = {
  bellyLine: -0.3, backLine: 0.45, roughness: 0.3, metalness: 0.15,
  scaleColumns: 30, scaleRows: 32, scaleStrength: 0.36, scaleShine: 0.16, scaleEdgeInk: [0.05, 0.08, 0.1],
  pupilSize: 0.42, lipColour: "#4c5a4e", lowerLipColour: "#7f8468",
  hasGlow: true, hasFinGlow: true,
  // Paired faint bars, the copper breast and the sheen of the cheek.
  paintPattern(point, inks, ink) {
    const bar = near(offCentre(point.along + point.noise(0.09, 1) * 0.02, 0.088), 0.012, 0.034);
    mixInk(ink, inks.pattern, bar * rise(-0.55, 0.1, point.vertical) * 0.55 * rise(0.05, 0.14, point.along));
    const breast = Math.hypot((point.along - 0.74) / 0.24, (point.height + 0.2) / 0.15);
    mixInk(ink, inks.copper, (1 - rise(0.45, 1.05, breast)) * 0.95);
    mixInk(ink, inks.sheen, rise(0, 0.02, point.headward) * near(point.vertical + 0.25, 0.2, 0.65) * 0.62);
  },
  // The burning edges, the cheek lines, and the ear flap with its silver disc.
  paintDetail(point, inks, ink, glow) {
    let distance = Infinity;
    for (const prong of BLUEGILL_PRONGS) {
      distance = Math.min(distance, distanceToLine(prong, point.along, point.height));
    }
    const spur = distanceToLine(BLUEGILL_SPUR, point.along, point.height);
    let cheek = Infinity;
    if (point.along > 0.7) {
      for (const line of BLUEGILL_CHEEK) {
        cheek = Math.min(cheek, distanceToLine(line, point.along, point.height));
      }
    }
    const halo = Math.max(near(distance, 0.003, 0.03) * 0.55, near(spur, 0.001, 0.014) * 0.45, near(cheek, 0.001, 0.014) * 0.4);
    const core = Math.max(near(distance, 0.0032, 0.0064), near(spur, 0.0015, 0.0038), near(cheek, 0.0022, 0.0048));
    mixInk(ink, inks.glow, halo);
    mixInk(glow, inks.glow, halo * 0.6);
    mixInk(ink, inks.glowCore, core);
    mixInk(glow, inks.glowCore, core * 0.85);
    const flap = Math.hypot((point.along - 0.69) / 0.034, (point.height - 0.028) / 0.027);
    mixInk(ink, inks.glow, near(flap - 1.05, 0.03, 0.18) * 0.7);
    mixInk(ink, BLACK_INK, 1 - rise(0.92, 1.05, flap));
  },
  paintFin(name, unit, reach, ray, inks, ink, glow) {
    if (name === "pectoral") {
      mixInk(ink, inks.flank, 0.5);
      return;
    }
    if (name === "back") {
      const smudge = Math.hypot((unit - 0.13) / 0.12, (reach - 0.42) / 0.38);
      mixInk(ink, BLACK_INK, (1 - rise(0.5, 1, smudge)) * 0.95);
    }
    if (name === "pelvic") {
      mixInk(ink, inks.copper, 0.6 * (1 - reach));
    }
    const edge = rise(0.86, 0.95, reach);
    mixInk(ink, inks.glow, rise(0.6, 0.95, reach) * 0.55);
    mixInk(ink, inks.glowCore, edge * 0.85);
    mixInk(glow, inks.glow, rise(0.62, 0.95, reach) * 0.45);
    mixInk(glow, inks.glowCore, edge * 0.6);
  },
};

/* ------------------------------------------------------------------ */
/* Walleyes of Tomorrow: walleye with the silver casing and the six     */
/* green-lit eyes in black windows of the Eyes of Tomorrow launcher.    */
/* ------------------------------------------------------------------ */

// The six eyes on each flank: [along, height].
const WALLEYE_WINDOWS = [[0.35, 0.028], [0.47, 0.033], [0.59, 0.035], [0.35, -0.012], [0.47, -0.014], [0.59, -0.016]];

const WALLEYE_LOOK = {
  bellyLine: -0.45, backLine: 0.52, roughness: 0.27, metalness: 0.24,
  scaleColumns: 44, scaleRows: 26, scaleStrength: 0.28, scaleShine: 0.26, scaleEdgeInk: [0.2, 0.17, 0.06],
  pupilSize: 0.36, lipColour: "#8c8250", lowerLipColour: "#d8d3b4",
  hasGlow: true, hasEyeGlow: true,
  // Dark saddles over the back and brassy flecks between them.
  paintPattern(point, inks, ink) {
    const saddle = near(offCentre(point.along + 0.03 + point.height * 0.18, 0.12), 0.022, 0.042) * rise(-0.05, 0.4, point.vertical);
    mixInk(ink, inks.pattern, saddle * (0.55 + 0.4 * point.noise(0.03, 1)) * (1 - rise(0.0, 0.03, point.headward)));
    mixInk(ink, inks.brass, rise(0.55, 0.75, point.noise(0.017, 2)) * near(point.vertical, 0.3, 0.75) * 0.6);
    mixInk(ink, inks.pattern, rise(0.64, 0.8, point.noise(0.014, 3)) * rise(-0.35, 0.1, point.vertical) * 0.5);
  },
  // Two rows of lit windows along the flank, each in a silver frame.
  paintDetail(point, inks, ink, glow) {
    for (const window of WALLEYE_WINDOWS) {
      const gapAlong = Math.abs(point.along - window[0]);
      const gapHeight = Math.abs(point.height - window[1]);
      if (gapAlong > 0.05 || gapHeight > 0.03) {
        continue;
      }
      // How far outside a rounded box of 0.05 by 0.026 the point is.
      const outside = Math.hypot(Math.max(gapAlong - 0.017, 0), Math.max(gapHeight - 0.005, 0)) - 0.0085;
      const pane = 1 - rise(-0.001, 0.001, outside);
      mixInk(ink, BLACK_INK, (1 - rise(0.005, 0.009, outside)) * 0.5);
      mixInk(ink, inks.casing, 1 - rise(0.0035, 0.0055, outside));
      const distance = Math.hypot(point.along - window[0], point.height - window[1]);
      const ring = near(distance - 0.0085, 0.0018, 0.0038);
      mixInk(ink, inks.window, pane);
      mixInk(glow, inks.lit, pane * near(distance, 0.004, 0.026) * 0.35);
      mixInk(ink, inks.lit, ring);
      mixInk(glow, inks.lit, ring);
      mixInk(ink, inks.lit, near(distance, 0.0015, 0.0035) * 0.9);
      mixInk(glow, inks.lit, near(distance, 0.0015, 0.0035) * 0.9);
    }
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "spiny") {
      const blotch = Math.hypot((unit - 0.08) / 0.17, (reach - 0.25) / 0.6);
      mixInk(ink, inks.casing, ray.line * 0.7);
      mixInk(ink, BLACK_INK, (1 - rise(0.6, 1, blotch)) * 0.95);
    } else if (name === "tail") {
      // The white tip of the lower lobe, the walleye's best-known mark.
      mixInk(ink, WHITE_INK, rise(0.74, 0.8, unit) * rise(0.52, 0.64, reach) * 0.97);
    } else if (name === "anal") {
      mixInk(ink, WHITE_INK, rise(0.6, 0.85, reach) * 0.85);
    }
    if (name === "soft" || name === "spiny" || (name === "tail" && unit < 0.72)) {
      mixInk(ink, inks.pattern, near(offCentre(reach + Math.sin(unit * 50) * 0.04, 0.26), 0.03, 0.09) * 0.5);
    }
  },
};

/* ------------------------------------------------------------------ */
/* MIDA Mullet-Tool: striped mullet in the forest green and gunmetal of */
/* the MIDA Multi-Tool, with its orange sparks and its scope for an eye. */
/* ------------------------------------------------------------------ */

const MULLET_LOOK = {
  bellyLine: -0.55, backLine: 0.45, roughness: 0.28, metalness: 0.22,
  scaleColumns: 27, scaleRows: 22, scaleStrength: 0.32, scaleShine: 0.24, scaleEdgeInk: [0.1, 0.14, 0.13],
  pupilSize: 0.42, lipColour: "#6f7f76", lowerLipColour: "#c7cdc8",
  hasGlow: true,
  // Thin dark stripes along the scale rows.
  paintPattern(point, inks, ink) {
    const stripe = near(offCentre(point.turn, 2 / 13), 0.022, 0.05);
    const shown = rise(-0.62, -0.3, point.vertical) * (1 - rise(-0.02, 0.01, point.headward)) * rise(0.03, 0.1, point.along);
    mixInk(ink, inks.pattern, stripe * shown * 0.85);
  },
  // A gunmetal gill plate with green panel, white slash and orange sparks.
  paintDetail(point, inks, ink, glow) {
    const plate = rise(0.004, 0.01, point.headward) * (1 - rise(0.058, 0.064, point.headward)) * rise(-0.6, -0.45, point.vertical) * (1 - rise(0.4, 0.52, point.vertical));
    mixInk(ink, inks.gunmetal, plate * 0.85);
    const slash = Math.abs((point.along - 0.768) - (point.height - 0.0) * 0.55);
    mixInk(ink, WHITE_INK, near(slash, 0.0022, 0.0042) * near(point.height, 0.013, 0.016) * plate);
    for (const spark of [[0.757, -0.034], [0.774, -0.036], [0.757, 0.032]]) {
      const distance = Math.hypot(point.along - spark[0], point.height - spark[1]);
      mixInk(ink, inks.spark, near(distance, 0.0035, 0.006));
      mixInk(glow, inks.spark, near(distance, 0.003, 0.009) * 0.9);
    }
    // One of the stripes is a line of orange light, fading towards the tail.
    const line = near(point.turn + 1 / 13, 0.012, 0.03) * rise(0.1, 0.5, point.along) * (1 - rise(-0.03, 0, point.headward));
    mixInk(ink, inks.spark, line * 0.95);
    mixInk(glow, inks.spark, near(point.turn + 1 / 13, 0.01, 0.05) * line * 0.7);
    // The dark blotch at the root of the side fin.
    const root = Math.hypot(point.along - 0.722, point.height - 0.02);
    mixInk(ink, inks.gunmetal, near(root, 0.012, 0.022) * (1 - plate) * 0.8);
  },
  paintFin(name, unit, reach, ray, inks, ink) {
    if (name === "tail") {
      mixInk(ink, inks.gunmetal, near(reach - 0.78, 0.04, 0.12) * 0.6);
      mixInk(ink, inks.spark, rise(0.86, 0.94, reach) * 0.92);
    }
    if (name === "spiny" || name === "soft") {
      mixInk(ink, inks.spark, rise(0.8, 0.9, reach) * 0.92);
    }
    if (name === "spiny") {
      mixInk(ink, inks.gunmetal, ray.line * (1 - rise(0.8, 0.9, reach)) * 0.7);
    }
  },
  // The scope ring round each eye, and the mullet's clear fatty eyelid over it.
  addExtras(THREE, builder) {
    const eye = builder.spec.eye;
    const ringMaterial = new THREE.MeshStandardMaterial({ color: "#23292b", roughness: 0.35, metalness: 0.3 });
    const ringGeometry = new THREE.TorusGeometry(eye.radius * 1.12, eye.radius * 0.17, 5, 16);
    const lidMaterial = new THREE.MeshStandardMaterial({ color: "#dff0ea", roughness: 0.08, transparent: true, opacity: 0.26, depthWrite: false });
    const lidGeometry = new THREE.SphereGeometry(eye.radius * 1.75, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.5);
    for (const side of [1, -1]) {
      const place = builder.surface.flankAt(eye.along, eye.height, side);
      const facing = new THREE.Vector3(place.normal[0], place.normal[1], place.normal[2]);
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing);
      ring.position.set(place.position[0], place.position[1], place.position[2]);
      builder.attach(ring);
      const lid = new THREE.Mesh(lidGeometry, lidMaterial);
      lid.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), facing);
      lid.scale.set(1, 0.42, 1);
      lid.position.copy(ring.position).addScaledVector(facing, -eye.radius * 0.1);
      builder.attach(lid);
    }
  },
};

/* ------------------------------------------------------------------ */
/* What fish-models.js reads                                            */
/* ------------------------------------------------------------------ */

export const families = {
  "classic-croaker": { spec: CROAKER_SPEC, build: builderFor(CROAKER_LOOK), flop: flopInCurve },
  "classic-wrasse": { spec: WRASSE_SPEC, build: builderFor(WRASSE_LOOK), flop: flopInCurve },
  "classic-perch": { spec: PERCH_SPEC, build: builderFor(PERCH_LOOK), flop: flopInCurve },
  "classic-bass": { spec: BASS_SPEC, build: builderFor(BASS_LOOK), flop: flopInCurve },
  "classic-scup": { spec: SCUP_SPEC, build: builderFor(SCUP_LOOK), flop: flopInCurve },
  "classic-bluegill": { spec: BLUEGILL_SPEC, build: builderFor(BLUEGILL_LOOK), flop: flopInCurve },
  "classic-walleye": { spec: WALLEYE_SPEC, build: builderFor(WALLEYE_LOOK), flop: flopInCurve },
  "classic-mullet": { spec: MULLET_SPEC, build: builderFor(MULLET_LOOK), flop: flopInCurve },
};

// `patterns` stays empty: these fish are painted by their own looks above,
// which read every colour here by name.
export const recipes = {
  "stubborn-croaker": {
    family: "classic-croaker", patterns: [],
    colours: { back: "#6b6040", plate: "#74784a", flank: "#d6cabb", belly: "#f7efe6", fin: "#b8a060", finTip: "#8f8450", pattern: "#3d2c1a", blush: "#e8b8a6",
      brass: "#c9a14e", steel: "#2b2f31", eye: "#d9b060", eyeRing: "#f4e2a4", pupil: "#0a0a0c" },
  },
  "wrasse-for-the-wicked": {
    family: "classic-wrasse", patterns: [],
    colours: { back: "#5d5a2c", flank: "#b5602c", belly: "#e3a468", fin: "#b4632e", finTip: "#8a4a22", pattern: "#8c3517", spot: "#ffe9c4",
      blade: "#f1f2ef", steel: "#3a3d45", eye: "#d9762e", eyeRing: "#ffd890", pupil: "#0a0a0c" },
  },
  "future-imperchfect": {
    family: "classic-perch", patterns: [],
    colours: { back: "#4d5429", flank: "#a3a052", belly: "#f4efd2", fin: "#e8471c", finTip: "#ff6a2a", pattern: "#1e2417", edge: "#7c55b8",
      steel: "#c9cfd4", sail: "#7d8560", eye: "#e0a63a", eyeRing: "#ffe9a0", pupil: "#0a0a0c" },
  },
  "bass-attacks": {
    family: "classic-bass", patterns: [],
    colours: { back: "#4b6426", flank: "#a3ab4c", belly: "#f4f0dc", fin: "#6f7a3a", finTip: "#5a6430", pattern: "#14170f", brass: "#c79a34",
      brassLight: "#fff0b4", brassDark: "#6e4d12", ember: "#ff7a24", jaw: "#cdb665", eye: "#c98a2a", eyeRing: "#ffdf8a", pupil: "#0a0a0c" },
  },
  "midnight-scup": {
    family: "classic-scup", patterns: [],
    colours: { back: "#5a5486", flank: "#eceaf2", belly: "#f8f6f8", fin: "#26203c", finTip: "#1a1628", pattern: "#d8a93a", blush: "#f6cfe0",
      fleck: "#58aef5", shadow: "#23202e", gold: "#dba83a", goldDark: "#7a5410", goldLight: "#fff0b8", violet: "#7a3ce0", eye: "#e6c25a", eyeRing: "#fff2c0", pupil: "#0a0a0c" },
  },
  "falling-bluegillotine": {
    family: "classic-bluegill", patterns: [],
    colours: { back: "#41604a", flank: "#7b9a6c", belly: "#c98a4c", fin: "#2c3c3a", finTip: "#26324a", pattern: "#16241f", copper: "#e8761e",
      sheen: "#4a5cc8", glow: "#5248ff", glowCore: "#b4b8ff", eye: "#a8431c", eyeRing: "#ffb060", pupil: "#0a0a0c" },
  },
  "walleyes-of-tomorrow": {
    family: "classic-walleye", patterns: [],
    colours: { back: "#5d5726", flank: "#c3a64e", belly: "#f8f6ec", fin: "#a8924a", finTip: "#8a7a42", pattern: "#24200f", brass: "#f0cf62",
      casing: "#d5dade", window: "#0c1410", lit: "#5dff4a", jaw: "#d6cfa6", eye: "#e4f0ea", eyeRing: "#b8ffc0", pupil: "#9fb4b2" },
  },
  "mida-mullet-tool": {
    family: "classic-mullet", patterns: [],
    colours: { back: "#2f4a38", flank: "#d3dcd8", belly: "#f6f7f3", fin: "#7f9d8a", finTip: "#6b8a78", pattern: "#26312d", gunmetal: "#2a3033",
      spark: "#ff8a2a", eye: "#e9a83c", eyeRing: "#ffe2a0", pupil: "#0a0a0c" },
  },
};
