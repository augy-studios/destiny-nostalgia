// Fishing: one procedural 3D model for each fish. The recipes of the 32 fish
// from Destiny 2 are here; our own fish and their shapes are in species/.
//
// Nothing here is a picture. Every body is lofted from a small shape table
// (a "family" such as carp or cod), coloured with vertex colours (bars,
// spots, patches, stripes), and given fins, barbels and eyes. The table at
// the top (FISH_RECIPES) is plain data, so it can be read in Node without
// Three.js. buildFishModel() turns a recipe into Three.js objects.
//
// Model space: about 1 unit long along +x, head at +x, belly down (-y).
// Only names from the vendored Three.js build are used (see
// main-site/vendor/three/README.md).

import { fishById, rarityById } from "./fish-data.js";
import { SPECIES_FAMILIES, SPECIES_RECIPES } from "./species/index.js";

export const FISH_FAMILIES = [
  "carp", "koi", "cichlid", "mackerel", "salmon", "jack", "angelfish", "cod", "catfish",
  "trevally", "gar", "haddock", "lobster", "toadfish", "betta", "placoderm", "mothcarp", "hatchetfish",
  ...Object.keys(SPECIES_FAMILIES),
];

const TRIANGLE_BUDGET = 3000;
const BODY_SEGMENTS = 36;
const BODY_RINGS = 16;
const SPLIT_ALONG = 0.55;

/* ------------------------------------------------------------------ */
/* Family shapes. A profile row is [along, top, bottom, halfWidth]:    */
/* along runs 0 (tail) to 1 (nose); the others are in model units.     */
/* Fin shape rows are [position along the fin, height factor], position */
/* 0 at the tail side and 1 at the head side.                          */
/* ------------------------------------------------------------------ */

const SHAPE_SAIL = [[0, 0.1], [0.3, 0.45], [0.75, 1], [1, 0.5]];
const SHAPE_RAKE = [[0, 0.05], [0.5, 0.45], [0.9, 1], [1, 0.9]];
const SHAPE_LOW = [[0, 0.3], [0.5, 1], [1, 0.4]];
const SHAPE_LONG = [[0, 0.5], [0.5, 0.7], [0.85, 1], [1, 0.3]];
const SHAPE_SPINY = [
  [0, 0.25], [0.1, 0.85], [0.18, 0.5], [0.28, 1], [0.36, 0.55], [0.46, 1], [0.54, 0.55],
  [0.64, 0.95], [0.72, 0.5], [0.82, 0.9], [0.9, 0.55], [1, 0.4],
];
const SHAPE_TRIANGLE = [[0, 0], [0.95, 1], [1, 0.2]];
const SHAPE_FLOWING = [[0, 0.2], [0.2, 0.7], [0.45, 1], [0.7, 0.85], [1, 0.4]];

const FAMILY_SPECS = {
  carp: {
    profile: [[0, 0.02, 0.02, 0.012], [0.08, 0.05, 0.045, 0.025], [0.22, 0.105, 0.095, 0.055], [0.42, 0.17, 0.14, 0.085],
      [0.62, 0.185, 0.15, 0.09], [0.8, 0.15, 0.11, 0.075], [0.92, 0.09, 0.06, 0.045], [0.98, 0.035, 0.025, 0.02], [1, 0.004, 0.004, 0.004]],
    eye: { along: 0.88, up: 0.35, radius: 0.022 },
    fins: [
      { side: "top", from: 0.3, to: 0.76, height: 0.1, shape: [[0, 0.15], [0.35, 0.45], [0.7, 0.85], [0.92, 1], [1, 0.5]] },
      { side: "bottom", from: 0.22, to: 0.34, height: 0.065, shape: SHAPE_SAIL },
    ],
    paired: [
      { along: 0.74, level: -0.55, length: 0.14, width: 0.07, swing: 0.5, droop: 0.55, shape: "leaf" },
      { along: 0.5, level: -0.95, length: 0.12, width: 0.06, swing: 0.4, droop: 0.7, shape: "leaf" },
    ],
    tail: { kind: "forked", size: 0.95 },
    barbels: [{ along: 0.995, drop: -0.35, spread: 0.035, length: 0.06 }, { along: 0.985, drop: -0.5, spread: 0.045, length: 0.045 }],
  },
  koi: {
    profile: [[0, 0.02, 0.02, 0.012], [0.08, 0.05, 0.045, 0.028], [0.22, 0.1, 0.09, 0.055], [0.42, 0.14, 0.12, 0.08],
      [0.62, 0.15, 0.125, 0.085], [0.8, 0.12, 0.09, 0.07], [0.92, 0.075, 0.05, 0.042], [0.98, 0.03, 0.022, 0.018], [1, 0.004, 0.004, 0.004]],
    eye: { along: 0.88, up: 0.3, radius: 0.02 },
    fins: [
      { side: "top", from: 0.32, to: 0.7, height: 0.1, shape: [[0, 0.2], [0.3, 0.6], [0.7, 0.95], [0.9, 1], [1, 0.4]] },
      { side: "bottom", from: 0.22, to: 0.33, height: 0.06, shape: SHAPE_SAIL },
    ],
    paired: [
      { along: 0.74, level: -0.5, length: 0.14, width: 0.065, swing: 0.5, droop: 0.5, shape: "leaf" },
      { along: 0.5, level: -0.95, length: 0.11, width: 0.055, swing: 0.4, droop: 0.7, shape: "leaf" },
    ],
    tail: { kind: "veilFork", size: 0.95 },
    barbels: [{ along: 0.995, drop: -0.35, spread: 0.032, length: 0.05 }],
  },
  cichlid: {
    profile: [[0, 0.025, 0.025, 0.012], [0.08, 0.06, 0.055, 0.022], [0.25, 0.135, 0.115, 0.05], [0.45, 0.19, 0.15, 0.07],
      [0.65, 0.2, 0.15, 0.072], [0.82, 0.16, 0.11, 0.06], [0.93, 0.1, 0.06, 0.04], [0.985, 0.04, 0.022, 0.018], [1, 0.004, 0.004, 0.004]],
    eye: { along: 0.88, up: 0.3, radius: 0.026 },
    fins: [
      { side: "top", from: 0.15, to: 0.82, height: 0.15, shape: SHAPE_SPINY },
      { side: "bottom", from: 0.22, to: 0.42, height: 0.09, shape: SHAPE_SAIL },
    ],
    paired: [
      { along: 0.72, level: -0.45, length: 0.13, width: 0.065, swing: 0.5, droop: 0.5, shape: "leaf" },
      { along: 0.58, level: -0.95, length: 0.13, width: 0.05, swing: 0.4, droop: 0.9, shape: "point" },
    ],
    tail: { kind: "truncate", size: 0.9 },
    barbels: [],
  },
  mackerel: {
    profile: [[0, 0.018, 0.018, 0.012], [0.1, 0.04, 0.04, 0.03], [0.3, 0.075, 0.07, 0.055], [0.5, 0.1, 0.095, 0.075],
      [0.68, 0.1, 0.095, 0.075], [0.84, 0.075, 0.065, 0.055], [0.95, 0.04, 0.03, 0.028], [0.99, 0.012, 0.01, 0.01], [1, 0.003, 0.003, 0.003]],
    eye: { along: 0.9, up: 0.2, radius: 0.026 },
    fins: [
      { side: "top", from: 0.55, to: 0.72, height: 0.1, shape: SHAPE_TRIANGLE },
      { side: "top", from: 0.34, to: 0.42, height: 0.045, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.32, to: 0.4, height: 0.04, shape: SHAPE_RAKE },
    ],
    paired: [
      { along: 0.72, level: -0.4, length: 0.09, width: 0.04, swing: 0.4, droop: 0.4, shape: "point" },
      { along: 0.6, level: -0.9, length: 0.07, width: 0.035, swing: 0.3, droop: 0.6, shape: "point" },
    ],
    tail: { kind: "lunate", size: 0.9 },
    barbels: [],
    finlets: true,
  },
  salmon: {
    profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.045, 0.045, 0.025], [0.3, 0.085, 0.08, 0.05], [0.5, 0.11, 0.1, 0.065],
      [0.68, 0.115, 0.1, 0.067], [0.84, 0.09, 0.07, 0.052], [0.95, 0.05, 0.035, 0.03], [0.99, 0.018, 0.013, 0.012], [1, 0.003, 0.003, 0.003]],
    eye: { along: 0.9, up: 0.25, radius: 0.024 },
    fins: [
      { side: "top", from: 0.5, to: 0.64, height: 0.085, shape: SHAPE_RAKE },
      { side: "top", from: 0.14, to: 0.19, height: 0.03, shape: SHAPE_LOW },
      { side: "bottom", from: 0.2, to: 0.3, height: 0.05, shape: SHAPE_RAKE },
    ],
    paired: [
      { along: 0.74, level: -0.5, length: 0.1, width: 0.045, swing: 0.4, droop: 0.5, shape: "leaf" },
      { along: 0.52, level: -0.95, length: 0.08, width: 0.04, swing: 0.4, droop: 0.7, shape: "leaf" },
    ],
    tail: { kind: "truncate", size: 0.85 },
    barbels: [],
  },
  jack: {
    profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.05, 0.05, 0.025], [0.3, 0.12, 0.11, 0.05], [0.5, 0.17, 0.165, 0.07],
      [0.7, 0.18, 0.16, 0.072], [0.84, 0.16, 0.11, 0.06], [0.94, 0.1, 0.06, 0.04], [0.99, 0.035, 0.02, 0.015], [1, 0.003, 0.003, 0.003]],
    eye: { along: 0.89, up: 0.2, radius: 0.026 },
    fins: [
      { side: "top", from: 0.2, to: 0.64, height: 0.05, shape: [[0, 0.5], [0.3, 0.75], [0.8, 1], [1, 0.3]] },
      { side: "top", from: 0.66, to: 0.76, height: 0.09, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.2, to: 0.56, height: 0.05, shape: [[0, 0.5], [0.5, 0.8], [0.9, 1], [1, 0.3]] },
    ],
    paired: [
      { along: 0.7, level: -0.4, length: 0.1, width: 0.045, swing: 0.4, droop: 0.4, shape: "point" },
      { along: 0.6, level: -0.95, length: 0.08, width: 0.04, swing: 0.4, droop: 0.7, shape: "point" },
    ],
    tail: { kind: "lunate", size: 1 },
    barbels: [],
  },
  angelfish: {
    profile: [[0, 0.02, 0.02, 0.01], [0.1, 0.07, 0.07, 0.02], [0.28, 0.2, 0.2, 0.036], [0.5, 0.29, 0.28, 0.046],
      [0.7, 0.26, 0.25, 0.034], [0.86, 0.17, 0.15, 0.028], [0.96, 0.07, 0.06, 0.018], [1, 0.006, 0.006, 0.005]],
    eye: { along: 0.88, up: 0.3, radius: 0.026 },
    fins: [
      { side: "top", from: 0.22, to: 0.62, height: 0.28, shape: [[0, 0.1], [0.5, 0.65], [0.95, 1], [1, 0.4]] },
      { side: "bottom", from: 0.22, to: 0.6, height: 0.26, shape: [[0, 0.1], [0.5, 0.65], [0.95, 1], [1, 0.4]] },
    ],
    paired: [
      { along: 0.66, level: -0.85, length: 0.28, width: 0.025, swing: 0.1, droop: 1.3, shape: "point" },
      { along: 0.72, level: -0.2, length: 0.1, width: 0.05, swing: 0.3, droop: 0.4, shape: "leaf" },
    ],
    tail: { kind: "truncate", size: 0.7 },
    barbels: [],
  },
  cod: {
    profile: [[0, 0.025, 0.025, 0.012], [0.1, 0.055, 0.05, 0.03], [0.3, 0.115, 0.095, 0.06], [0.5, 0.15, 0.125, 0.082],
      [0.7, 0.155, 0.125, 0.085], [0.84, 0.15, 0.1, 0.08], [0.94, 0.12, 0.07, 0.065], [0.985, 0.07, 0.04, 0.04], [1, 0.012, 0.01, 0.012]],
    eye: { along: 0.87, up: 0.3, radius: 0.026 },
    fins: [
      { side: "top", from: 0.62, to: 0.8, height: 0.09, shape: SHAPE_RAKE },
      { side: "top", from: 0.38, to: 0.56, height: 0.085, shape: SHAPE_SAIL },
      { side: "top", from: 0.14, to: 0.32, height: 0.07, shape: SHAPE_SAIL },
      { side: "bottom", from: 0.3, to: 0.5, height: 0.075, shape: SHAPE_SAIL },
      { side: "bottom", from: 0.12, to: 0.28, height: 0.06, shape: SHAPE_SAIL },
    ],
    paired: [
      { along: 0.76, level: -0.35, length: 0.12, width: 0.06, swing: 0.45, droop: 0.4, shape: "leaf" },
      { along: 0.82, level: -0.9, length: 0.07, width: 0.03, swing: 0.3, droop: 0.8, shape: "point" },
    ],
    tail: { kind: "truncate", size: 0.9 },
    barbels: [{ along: 0.975, drop: -0.85, spread: 0.0, length: 0.05 }],
  },
  catfish: {
    profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.05, 0.05, 0.026], [0.3, 0.1, 0.09, 0.06], [0.5, 0.12, 0.1, 0.085],
      [0.7, 0.115, 0.075, 0.1], [0.84, 0.09, 0.05, 0.105], [0.94, 0.06, 0.03, 0.09], [0.985, 0.03, 0.015, 0.05], [1, 0.006, 0.005, 0.012]],
    eye: { along: 0.9, up: 0.5, radius: 0.017 },
    fins: [
      { side: "top", from: 0.62, to: 0.7, height: 0.1, shape: SHAPE_RAKE },
      { side: "top", from: 0.34, to: 0.4, height: 0.035, shape: SHAPE_LOW },
      { side: "bottom", from: 0.18, to: 0.5, height: 0.07, shape: SHAPE_LOW },
    ],
    paired: [
      { along: 0.74, level: -0.6, length: 0.11, width: 0.05, swing: 0.5, droop: 0.4, shape: "leaf" },
      { along: 0.52, level: -0.95, length: 0.08, width: 0.04, swing: 0.4, droop: 0.7, shape: "leaf" },
    ],
    tail: { kind: "forked", size: 0.9 },
    barbels: [
      { along: 0.99, drop: -0.1, spread: 0.075, length: 0.16 },
      { along: 0.99, drop: -0.1, spread: -0.075, length: 0.16 },
      { along: 0.99, drop: -0.5, spread: 0.035, length: 0.1 },
      { along: 0.99, drop: -0.5, spread: -0.035, length: 0.1 },
    ],
  },
  trevally: {
    profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.05, 0.05, 0.025], [0.3, 0.13, 0.12, 0.05], [0.5, 0.2, 0.19, 0.07],
      [0.7, 0.215, 0.18, 0.075], [0.84, 0.2, 0.12, 0.065], [0.94, 0.15, 0.06, 0.045], [0.99, 0.07, 0.025, 0.02], [1, 0.006, 0.005, 0.005]],
    eye: { along: 0.88, up: 0.25, radius: 0.028 },
    fins: [
      { side: "top", from: 0.18, to: 0.58, height: 0.05, shape: [[0, 0.5], [0.3, 0.75], [0.8, 1], [1, 0.3]] },
      { side: "top", from: 0.6, to: 0.7, height: 0.1, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.18, to: 0.5, height: 0.05, shape: [[0, 0.5], [0.5, 0.8], [0.9, 1], [1, 0.3]] },
    ],
    paired: [
      { along: 0.7, level: -0.4, length: 0.12, width: 0.05, swing: 0.4, droop: 0.4, shape: "point" },
      { along: 0.6, level: -0.95, length: 0.08, width: 0.04, swing: 0.4, droop: 0.7, shape: "point" },
    ],
    tail: { kind: "lunate", size: 1 },
    barbels: [],
  },
  gar: {
    profile: [[0, 0.016, 0.016, 0.012], [0.1, 0.03, 0.03, 0.022], [0.3, 0.05, 0.045, 0.04], [0.5, 0.06, 0.055, 0.05],
      [0.7, 0.062, 0.05, 0.052], [0.8, 0.05, 0.036, 0.04], [0.88, 0.03, 0.02, 0.022], [0.96, 0.016, 0.01, 0.012], [1, 0.006, 0.004, 0.005]],
    eye: { along: 0.8, up: 0.45, radius: 0.016 },
    fins: [
      { side: "top", from: 0.14, to: 0.26, height: 0.05, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.2, to: 0.3, height: 0.04, shape: SHAPE_RAKE },
    ],
    paired: [
      { along: 0.68, level: -0.7, length: 0.075, width: 0.04, swing: 0.4, droop: 0.4, shape: "leaf" },
      { along: 0.4, level: -0.9, length: 0.06, width: 0.035, swing: 0.4, droop: 0.5, shape: "leaf" },
    ],
    tail: { kind: "gar", size: 0.9 },
    barbels: [],
  },
  haddock: {
    profile: [[0, 0.025, 0.025, 0.012], [0.1, 0.055, 0.05, 0.028], [0.3, 0.11, 0.09, 0.055], [0.5, 0.14, 0.115, 0.07],
      [0.7, 0.145, 0.115, 0.075], [0.84, 0.13, 0.09, 0.068], [0.94, 0.09, 0.055, 0.05], [0.985, 0.045, 0.028, 0.028], [1, 0.006, 0.005, 0.006]],
    eye: { along: 0.88, up: 0.3, radius: 0.026 },
    fins: [
      { side: "top", from: 0.62, to: 0.78, height: 0.11, shape: SHAPE_TRIANGLE },
      { side: "top", from: 0.38, to: 0.56, height: 0.07, shape: SHAPE_SAIL },
      { side: "top", from: 0.14, to: 0.3, height: 0.06, shape: SHAPE_SAIL },
      { side: "bottom", from: 0.3, to: 0.5, height: 0.07, shape: SHAPE_SAIL },
      { side: "bottom", from: 0.12, to: 0.26, height: 0.05, shape: SHAPE_SAIL },
    ],
    paired: [
      { along: 0.75, level: -0.4, length: 0.12, width: 0.055, swing: 0.45, droop: 0.4, shape: "leaf" },
      { along: 0.8, level: -0.9, length: 0.06, width: 0.03, swing: 0.3, droop: 0.8, shape: "point" },
    ],
    tail: { kind: "truncate", size: 0.9 },
    barbels: [{ along: 0.975, drop: -0.85, spread: 0.0, length: 0.03 }],
  },
  toadfish: {
    profile: [[0, 0.02, 0.02, 0.014], [0.1, 0.05, 0.045, 0.04], [0.28, 0.1, 0.07, 0.085], [0.5, 0.14, 0.09, 0.125],
      [0.7, 0.16, 0.085, 0.16], [0.84, 0.15, 0.06, 0.17], [0.94, 0.11, 0.04, 0.14], [0.985, 0.06, 0.02, 0.085], [1, 0.01, 0.008, 0.02]],
    eye: { along: 0.86, up: 0.8, radius: 0.026, spread: 0.55 },
    fins: [
      { side: "top", from: 0.62, to: 0.72, height: 0.07, shape: SHAPE_SPINY },
      { side: "top", from: 0.12, to: 0.6, height: 0.07, shape: SHAPE_FLOWING },
      { side: "bottom", from: 0.12, to: 0.5, height: 0.065, shape: SHAPE_FLOWING },
    ],
    paired: [
      { along: 0.72, level: -0.4, length: 0.17, width: 0.12, swing: 0.9, droop: 0.4, shape: "fan" },
      { along: 0.8, level: -0.9, length: 0.07, width: 0.03, swing: 0.4, droop: 0.6, shape: "point" },
    ],
    tail: { kind: "round", size: 0.8 },
    barbels: [],
    flaps: true,
    mouth: true,
  },
  betta: {
    profile: [[0, 0.015, 0.015, 0.01], [0.1, 0.04, 0.035, 0.022], [0.3, 0.07, 0.06, 0.04], [0.5, 0.085, 0.07, 0.05],
      [0.7, 0.085, 0.065, 0.052], [0.85, 0.07, 0.05, 0.045], [0.95, 0.04, 0.03, 0.028], [0.99, 0.015, 0.012, 0.012], [1, 0.004, 0.004, 0.004]],
    eye: { along: 0.9, up: 0.3, radius: 0.024 },
    fins: [
      { side: "top", from: 0.3, to: 0.62, height: 0.2, shape: SHAPE_FLOWING, translucent: true },
      { side: "bottom", from: 0.12, to: 0.62, height: 0.24, shape: SHAPE_FLOWING, translucent: true },
    ],
    paired: [
      { along: 0.74, level: -0.35, length: 0.12, width: 0.09, swing: 0.5, droop: 0.4, shape: "fan", translucent: true },
      { along: 0.66, level: -0.9, length: 0.24, width: 0.02, swing: 0.2, droop: 0.9, shape: "point", translucent: true },
    ],
    tail: { kind: "veil", size: 1 },
    barbels: [],
  },
  placoderm: {
    profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.045, 0.04, 0.026], [0.3, 0.09, 0.07, 0.06], [0.48, 0.14, 0.1, 0.09],
      [0.58, 0.19, 0.15, 0.115], [0.72, 0.21, 0.17, 0.135], [0.86, 0.2, 0.16, 0.13], [0.95, 0.15, 0.1, 0.1], [0.99, 0.09, 0.04, 0.06], [1, 0.03, 0.02, 0.03]],
    eye: { along: 0.84, up: 0.45, radius: 0.034 },
    fins: [
      { side: "top", from: 0.34, to: 0.5, height: 0.1, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.2, to: 0.3, height: 0.05, shape: SHAPE_RAKE },
    ],
    paired: [
      { along: 0.58, level: -0.9, length: 0.1, width: 0.06, swing: 0.5, droop: 0.5, shape: "leaf" },
    ],
    tail: { kind: "gar", size: 1 },
    barbels: [],
    jaw: true,
  },
  mothcarp: {
    profile: [[0, 0.02, 0.02, 0.012], [0.08, 0.05, 0.045, 0.025], [0.22, 0.1, 0.09, 0.05], [0.42, 0.16, 0.13, 0.075],
      [0.62, 0.17, 0.14, 0.08], [0.8, 0.14, 0.1, 0.07], [0.92, 0.085, 0.06, 0.042], [0.98, 0.032, 0.024, 0.018], [1, 0.004, 0.004, 0.004]],
    eye: { along: 0.88, up: 0.3, radius: 0.026 },
    fins: [
      { side: "top", from: 0.3, to: 0.74, height: 0.1, shape: [[0, 0.15], [0.35, 0.5], [0.7, 0.9], [0.92, 1], [1, 0.5]], translucent: true },
      { side: "bottom", from: 0.22, to: 0.34, height: 0.07, shape: SHAPE_SAIL, translucent: true },
    ],
    paired: [
      { along: 0.72, level: -0.3, length: 0.34, width: 0.24, swing: 1.0, droop: 0.15, shape: "wing", translucent: true },
      { along: 0.5, level: -0.95, length: 0.1, width: 0.05, swing: 0.4, droop: 0.7, shape: "leaf", translucent: true },
    ],
    tail: { kind: "veilFork", size: 0.95, translucent: true },
    barbels: [{ along: 0.99, drop: 0.5, spread: 0.03, length: 0.1, feathered: true }, { along: 0.99, drop: 0.5, spread: -0.03, length: 0.1, feathered: true }],
  },
  hatchetfish: {
    profile: [[0, 0.015, 0.015, 0.008], [0.1, 0.035, 0.05, 0.014], [0.25, 0.07, 0.17, 0.028], [0.45, 0.1, 0.3, 0.04],
      [0.62, 0.115, 0.34, 0.044], [0.78, 0.115, 0.26, 0.042], [0.9, 0.09, 0.14, 0.032], [0.97, 0.045, 0.05, 0.02], [1, 0.006, 0.006, 0.005]],
    eye: { along: 0.92, up: 0.65, radius: 0.026 },
    fins: [
      { side: "top", from: 0.18, to: 0.3, height: 0.07, shape: SHAPE_RAKE },
      { side: "bottom", from: 0.12, to: 0.3, height: 0.06, shape: SHAPE_RAKE },
    ],
    paired: [
      { along: 0.8, level: 0.1, length: 0.15, width: 0.05, swing: 0.4, droop: -0.4, shape: "wing" },
    ],
    tail: { kind: "forked", size: 0.8 },
    barbels: [],
    squareness: 1,
  },
};

/* ------------------------------------------------------------------ */
/* Recipes, one per fish id (the research slugs).                       */
/* colours: back, flank, belly, fin, pattern, eye (hex strings).        */
/* patterns: drawn in order on top of the plain back/flank/belly mix.   */
/* ------------------------------------------------------------------ */

const SCALE_LATTICE = { type: "scales", colour: "#2f2a14", cells: 22, strength: 0.28 };
const NO_BARBELS = { barbels: [] };

export const FISH_RECIPES = {
  "at-least-it-s-a-carp": {
    family: "carp", rarity: "uncommon",
    colours: { back: "#5b5a2b", flank: "#8c7a3a", belly: "#cfc48a", fin: "#8a6a3a", pattern: "#3b3a1a", eye: "#d8b44a" },
    patterns: [SCALE_LATTICE, { type: "mottle", colour: "#3d3a1c", strength: 0.25, frequency: 7 }],
  },
  "cydonian-cichlid": {
    family: "cichlid", rarity: "uncommon",
    colours: { back: "#8a2e1c", flank: "#c2492b", belly: "#e9a07a", fin: "#a8381f", pattern: "#4d1a10", eye: "#f2c14a" },
    patterns: [{ type: "bars", count: 6, from: 0.2, to: 0.78, colour: "#5a1c10", width: 0.38, strength: 0.4, minimumVertical: -0.2 },
      { type: "mottle", colour: "#e86f3a", strength: 0.25, frequency: 8 }],
  },
  "hadrian-koi": {
    family: "koi", rarity: "uncommon",
    colours: { back: "#f3efe6", flank: "#fbf8f0", belly: "#ffffff", fin: "#f1ece0", pattern: "#e4501e", eye: "#2a2a2a" },
    patterns: [{ type: "patches", colour: "#e4501e", threshold: 0.54, frequency: 3.4, seed: 3, softness: 0.09 }],
  },
  "minueting-mackerel": {
    family: "mackerel", rarity: "uncommon",
    colours: { back: "#2c6d77", flank: "#9bbfc2", belly: "#eef2ef", fin: "#4d7d83", pattern: "#102a33", eye: "#e8e0c0" },
    patterns: [{ type: "bars", count: 12, from: 0.12, to: 0.86, colour: "#102a33", width: 0.4, strength: 0.85, minimumVertical: 0.15, wavy: 0.9 }],
  },
  "aachen-cichlid": {
    family: "cichlid", rarity: "rare",
    colours: { back: "#1f4fd2", flank: "#2b86ee", belly: "#6bc0f5", fin: "#f2c919", pattern: "#102a7a", eye: "#f2c14a" },
    patterns: [{ type: "bars", count: 7, from: 0.18, to: 0.84, colour: "#10246e", width: 0.36, strength: 0.7, minimumVertical: -0.7 }],
    spec: { tail: { kind: "truncate", size: 0.9 } },
  },
  "agronatlantic-salmon": {
    family: "salmon", rarity: "rare",
    colours: { back: "#4a6478", flank: "#b9c6cc", belly: "#f1f2ee", fin: "#6f7e86", pattern: "#161a1c", eye: "#d6d6c8" },
    patterns: [{ type: "spots", colour: "#14181a", cells: 26, rows: 7, minimumVertical: 0.05, maximumVertical: 0.85, radius: 0.4, from: 0.3, to: 0.9, chance: 0.55 }],
  },
  "allegrian-jack": {
    family: "jack", rarity: "rare",
    colours: { back: "#6e8396", flank: "#c8d3d8", belly: "#f1f2ee", fin: "#d8a823", pattern: "#e8b923", eye: "#d6d6c8" },
    patterns: [{ type: "stripe", colour: "#e8b923", level: 0.05, width: 0.14, from: 0.08, to: 0.95, strength: 0.95 },
      { type: "bars", count: 1, from: 0.88, to: 0.9, colour: "#2a3138", width: 0.5, strength: 0.65, minimumVertical: 0.2 }],
    spec: {
      profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.045, 0.045, 0.025], [0.3, 0.095, 0.09, 0.05], [0.5, 0.13, 0.125, 0.068],
        [0.7, 0.135, 0.12, 0.07], [0.84, 0.12, 0.09, 0.06], [0.94, 0.08, 0.05, 0.04], [0.99, 0.03, 0.018, 0.015], [1, 0.003, 0.003, 0.003]],
    },
  },
  "azimuth-angelfish": {
    family: "angelfish", rarity: "rare",
    colours: { back: "#aeb7bd", flank: "#d7dde0", belly: "#eef1f1", fin: "#c9d0d4", pattern: "#14181c", eye: "#b81c1c" },
    patterns: [{ type: "bars", count: 4, from: 0.2, to: 0.88, colour: "#14181c", width: 0.3, strength: 0.88, minimumVertical: -1 }],
    spec: { fins: [
      { side: "top", from: 0.22, to: 0.62, height: 0.34, shape: [[0, 0.1], [0.5, 0.6], [0.97, 1], [1, 0.3]] },
      { side: "bottom", from: 0.22, to: 0.6, height: 0.36, shape: [[0, 0.1], [0.5, 0.65], [0.97, 1], [1, 0.3]] },
    ] },
    finBars: { colour: "#14181c" },
  },
  "chiron-s-carp": {
    family: "carp", rarity: "rare",
    colours: { back: "#8a6a1c", flank: "#d6a932", belly: "#f1dc8c", fin: "#d29a2a", pattern: "#fbe9a6", eye: "#d8b44a" },
    patterns: [{ type: "spots", colour: "#fff0b8", cells: 8, rows: 4, minimumVertical: -0.4, maximumVertical: 0.8, radius: 0.55, from: 0.3, to: 0.9, chance: 0.5, ring: true },
      { type: "mottle", colour: "#7a5612", strength: 0.2, frequency: 6 }],
  },
  "cuboid-cod": {
    family: "cod", rarity: "rare",
    colours: { back: "#58602d", flank: "#8c8c4a", belly: "#e6e3c8", fin: "#6f7038", pattern: "#3a3f1e", eye: "#d0c070" },
    patterns: [{ type: "mottle", colour: "#2e3318", strength: 0.55, frequency: 11 },
      { type: "stripe", colour: "#f1eed2", level: 0.12, width: 0.05, from: 0.15, to: 0.9, strength: 0.9 }],
    spec: { squareness: 0.78 },
  },
  "cup-bearer-catfish": {
    family: "catfish", rarity: "rare",
    colours: { back: "#44525c", flank: "#78899a", belly: "#d5dadc", fin: "#4e5d68", pattern: "#232c33", eye: "#202020" },
    patterns: [{ type: "spots", colour: "#2a343c", cells: 24, rows: 6, minimumVertical: -0.1, maximumVertical: 0.8, radius: 0.22, from: 0.25, to: 0.85, chance: 0.4 }],
  },
  "golden-trevallyhoo": {
    family: "trevally", rarity: "rare",
    colours: { back: "#c79a12", flank: "#f2cb2c", belly: "#fbe98a", fin: "#e9bb1c", pattern: "#1a1a14", eye: "#202020" },
    patterns: [{ type: "bars", count: 6, from: 0.22, to: 0.86, colour: "#1c1a10", width: 0.32, strength: 0.85, minimumVertical: -0.5 }],
  },
  "gusevian-gar": {
    family: "gar", rarity: "rare",
    colours: { back: "#4c5126", flank: "#7e7d3e", belly: "#d8d6a8", fin: "#6c6f38", pattern: "#262a14", eye: "#d8b44a" },
    patterns: [{ type: "spots", colour: "#20240f", cells: 36, rows: 6, minimumVertical: -0.2, maximumVertical: 0.9, radius: 0.34, from: 0.05, to: 0.9, chance: 0.6 }],
    gar: { snout: 0.22, teeth: false },
  },
  "hardcase-haddock": {
    family: "haddock", rarity: "rare",
    colours: { back: "#585f69", flank: "#8e959d", belly: "#e8eaea", fin: "#454b55", pattern: "#14171a", eye: "#d6d6c8" },
    patterns: [{ type: "stripe", colour: "#16191c", level: 0.1, width: 0.045, from: 0.05, to: 0.82, strength: 1 },
      { type: "spots", colour: "#14171a", cells: 1, rows: 1, minimumVertical: 0.15, maximumVertical: 0.55, radius: 1.4, from: 0.7, to: 0.78, chance: 1, fixed: true }],
  },
  "koi-cirrus": {
    family: "koi", rarity: "rare",
    colours: { back: "#d6eef2", flank: "#eaf6f8", belly: "#ffffff", fin: "#bfe3ec", pattern: "#8aa4b8", eye: "#2a2a2a" },
    patterns: [{ type: "patches", colour: "#8fa6bd", threshold: 0.5, frequency: 2.6, seed: 7, softness: 0.2 },
      { type: "patches", colour: "#6ec6e0", threshold: 0.62, frequency: 3.6, seed: 11, softness: 0.16 }],
    finTip: "#9fd6e8",
  },
  "lamian-lobster": {
    family: "lobster", rarity: "rare",
    colours: { back: "#1c2f5e", flank: "#2a4a86", belly: "#d2b17c", fin: "#26407a", pattern: "#c4561e", eye: "#101010" },
    patterns: [],
    lobster: { claws: true, antennae: 0.4, spiny: false },
  },
  "madrugadan-mackerel": {
    family: "mackerel", rarity: "rare",
    colours: { back: "#2f7d88", flank: "#b3cbc9", belly: "#f6ece6", fin: "#c97c6c", pattern: "#d8a82a", eye: "#f2d890" },
    patterns: [{ type: "stripe", colour: "#f0a4a6", level: 0.1, width: 0.5, from: 0.05, to: 0.95, strength: 0.5 },
      { type: "spots", colour: "#e6b232", cells: 22, rows: 4, minimumVertical: -0.2, maximumVertical: 0.55, radius: 0.34, from: 0.2, to: 0.9, chance: 0.75 }],
  },
  "traxian-toad": {
    family: "toadfish", rarity: "rare",
    colours: { back: "#6a5230", flank: "#8e7344", belly: "#c8b17a", fin: "#7c6234", pattern: "#3a2a14", eye: "#d8b44a" },
    patterns: [{ type: "mottle", colour: "#3a2a14", strength: 0.7, frequency: 9 },
      { type: "bars", count: 4, from: 0.15, to: 0.7, colour: "#3a2a14", width: 0.3, strength: 0.35, minimumVertical: -0.3 }],
  },
  "cod-duello": {
    family: "cod", rarity: "legendary",
    colours: { back: "#5e2616", flank: "#a8512c", belly: "#f0d7b4", fin: "#6e2c1a", pattern: "#2e0f08", eye: "#e8c060" },
    patterns: [{ type: "mottle", colour: "#5a1e10", strength: 0.35, frequency: 10 },
      { type: "bars", count: 2, from: 0.48, to: 0.68, colour: "#2e0f08", width: 0.55, strength: 0.75, minimumVertical: -0.1 },
      { type: "stripe", colour: "#f6e2c4", level: 0.12, width: 0.05, from: 0.15, to: 0.9, strength: 0.9 }],
    finTip: "#e0202e",
    spec: {
      squareness: 0.78,
      fins: [
        { side: "top", from: 0.62, to: 0.8, height: 0.15, shape: SHAPE_RAKE },
        { side: "top", from: 0.38, to: 0.56, height: 0.1, shape: SHAPE_SAIL },
        { side: "top", from: 0.14, to: 0.32, height: 0.075, shape: SHAPE_SAIL },
        { side: "bottom", from: 0.3, to: 0.5, height: 0.1, shape: SHAPE_SAIL },
        { side: "bottom", from: 0.12, to: 0.28, height: 0.065, shape: SHAPE_SAIL },
      ],
      barbels: [{ along: 0.975, drop: -0.85, spread: 0.0, length: 0.1 }],
    },
    scale: 1.12,
  },
  "deafening-whisker": {
    family: "catfish", rarity: "legendary",
    colours: { back: "#1c2128", flank: "#323a40", belly: "#a8a590", fin: "#1c2228", pattern: "#4a4a2a", eye: "#e0c860" },
    patterns: [{ type: "mottle", colour: "#5c5a2e", strength: 0.35, frequency: 7 }],
    spec: {
      barbels: [
        { along: 0.99, drop: -0.05, spread: 0.1, length: 0.5 }, { along: 0.99, drop: -0.05, spread: -0.1, length: 0.5 },
        { along: 0.99, drop: -0.6, spread: 0.04, length: 0.14 }, { along: 0.99, drop: -0.6, spread: -0.04, length: 0.14 },
        { along: 0.985, drop: -0.85, spread: 0.07, length: 0.12 }, { along: 0.985, drop: -0.85, spread: -0.07, length: 0.12 },
      ],
      fins: [
        { side: "top", from: 0.62, to: 0.68, height: 0.045, shape: SHAPE_RAKE },
        { side: "bottom", from: 0.04, to: 0.58, height: 0.07, shape: [[0, 0.5], [0.5, 0.8], [1, 0.5]] },
      ],
      tail: { kind: "round", size: 0.85 },
    },
    scale: 1.2,
  },
  "drangelfish-baroque": {
    family: "angelfish", rarity: "legendary",
    colours: { back: "#10205a", flank: "#1a3a9a", belly: "#2a4cb0", fin: "#e0ad22", pattern: "#f0c63c", eye: "#101010" },
    patterns: [{ type: "diagonal", colour: "#f0c63c", period: 0.09, slope: 0.12, width: 0.28, strength: 0.95, from: 0.15, to: 0.85 },
      { type: "stripe", colour: "#7ed0ff", level: 0.02, width: 0.04, from: 0.82, to: 0.97, strength: 0.7 }],
    spec: { tail: { kind: "round", size: 0.7 } },
  },
  "galliard-trevally": {
    family: "trevally", rarity: "legendary",
    colours: { back: "#27313a", flank: "#6f7f8c", belly: "#cfd6d8", fin: "#1c2228", pattern: "#0c1014", eye: "#202020" },
    patterns: [{ type: "mottle", colour: "#101418", strength: 0.2, frequency: 9 },
      { type: "spots", colour: "#0c1014", cells: 12, rows: 4, minimumVertical: -0.2, maximumVertical: 0.8, radius: 0.5, from: 0.3, to: 0.86, chance: 0.5 }],
    spec: {
      profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.05, 0.05, 0.025], [0.3, 0.13, 0.12, 0.05], [0.5, 0.2, 0.19, 0.072],
        [0.7, 0.22, 0.18, 0.078], [0.84, 0.215, 0.12, 0.068], [0.93, 0.19, 0.065, 0.05], [0.985, 0.11, 0.03, 0.025], [1, 0.01, 0.006, 0.006]],
      eye: { along: 0.9, up: 0.32, radius: 0.03 },
    },
    scale: 1.1,
  },
  "gnawing-hun-gar": {
    family: "gar", rarity: "legendary",
    colours: { back: "#3d5a24", flank: "#6e8a38", belly: "#cfd6a4", fin: "#4e6a28", pattern: "#1c2a10", eye: "#9bff5a" },
    patterns: [{ type: "spots", colour: "#1c2a10", cells: 30, rows: 6, minimumVertical: -0.3, maximumVertical: 0.9, radius: 0.34, from: 0.1, to: 0.8, chance: 0.5 },
      { type: "scales", colour: "#1c2a10", cells: 26, strength: 0.4 }],
    gar: { snout: 0.15, teeth: true },
    spec: {
      profile: [[0, 0.02, 0.02, 0.015], [0.1, 0.04, 0.04, 0.03], [0.3, 0.07, 0.06, 0.055], [0.5, 0.085, 0.075, 0.07],
        [0.7, 0.09, 0.07, 0.075], [0.8, 0.08, 0.05, 0.08], [0.9, 0.055, 0.03, 0.065], [0.97, 0.03, 0.015, 0.04], [1, 0.012, 0.008, 0.02]],
    },
  },
  "ignition-toad": {
    family: "toadfish", rarity: "legendary",
    colours: { back: "#3a2a22", flank: "#5a3e30", belly: "#a07a5a", fin: "#4a3228", pattern: "#ff7a1a", eye: "#ffb84a" },
    patterns: [{ type: "mottle", colour: "#24160e", strength: 0.6, frequency: 9 },
      { type: "spots", colour: "#ff7a1a", cells: 14, rows: 5, minimumVertical: -0.3, maximumVertical: 0.85, radius: 0.42, from: 0.1, to: 0.9, chance: 0.6, glow: true }],
  },
  "no-turning-jack": {
    family: "jack", rarity: "legendary",
    colours: { back: "#3a2f44", flank: "#8a7a9a", belly: "#e8c45a", fin: "#4a3a58", pattern: "#0a0e12", eye: "#d6d6c8" },
    patterns: [{ type: "spots", colour: "#0a0e12", cells: 1, rows: 1, minimumVertical: 0.0, maximumVertical: 0.6, radius: 1.5, from: 0.75, to: 0.83, chance: 1, fixed: true },
      { type: "spots", colour: "#0a0e12", cells: 1, rows: 1, minimumVertical: -0.6, maximumVertical: -0.2, radius: 1.2, from: 0.68, to: 0.73, chance: 1, fixed: true },
      { type: "stripe", colour: "#d9a42a", level: -0.75, width: 0.35, from: 0.1, to: 0.9, strength: 0.65 }],
    finTip: "#e8b028",
    spec: {
      profile: [[0, 0.02, 0.02, 0.012], [0.1, 0.06, 0.06, 0.028], [0.3, 0.145, 0.14, 0.055], [0.5, 0.21, 0.2, 0.075],
        [0.7, 0.225, 0.2, 0.078], [0.84, 0.2, 0.13, 0.065], [0.94, 0.12, 0.07, 0.045], [0.99, 0.04, 0.025, 0.02], [1, 0.006, 0.005, 0.005]],
    },
  },
  "salvager-s-salmon": {
    family: "salmon", rarity: "legendary",
    colours: { back: "#8e1b14", flank: "#c92a1a", belly: "#b8321e", fin: "#9a1f14", pattern: "#4f7a2a", eye: "#d8c860" },
    patterns: [{ type: "headTint", colour: "#4f7a2a", from: 0.82, strength: 0.95 },
      { type: "mottle", colour: "#5a0c08", strength: 0.3, frequency: 8 }],
    kype: true,
  },
  "servant-lobster": {
    family: "lobster", rarity: "legendary",
    colours: { back: "#b53a1a", flank: "#d6571f", belly: "#f0c9a0", fin: "#c0431a", pattern: "#f6e3c4", eye: "#101010" },
    patterns: [],
    lobster: { claws: false, antennae: 0.85, spiny: true },
  },
  "temptation-s-haddock": {
    family: "haddock", rarity: "legendary",
    colours: { back: "#5a3e82", flank: "#9a86b8", belly: "#ece6f2", fin: "#4a3470", pattern: "#14111a", eye: "#e0c0ff" },
    patterns: [{ type: "stripe", colour: "#1a1224", level: 0.1, width: 0.045, from: 0.05, to: 0.82, strength: 1 },
      { type: "spots", colour: "#14111a", cells: 1, rows: 1, minimumVertical: 0.15, maximumVertical: 0.55, radius: 1.4, from: 0.7, to: 0.78, chance: 1, fixed: true },
      { type: "stripe", colour: "#c79aff", level: 0.2, width: 0.6, from: 0.05, to: 0.95, strength: 0.28 }],
    spec: { tail: { kind: "forked", size: 1 } },
  },
  "aeonian-alpha-betta": {
    family: "betta", rarity: "exotic",
    colours: { back: "#1c3fb0", flank: "#2c7ae8", belly: "#d4244a", fin: "#c71f4a", pattern: "#6ee0ff", eye: "#101010" },
    patterns: [{ type: "scales", colour: "#7cf0ff", cells: 30, strength: 0.4 },
      { type: "stripe", colour: "#e0243f", level: -0.3, width: 0.5, from: 0.05, to: 0.9, strength: 0.7 }],
    finTip: "#2a6aff",
    finMiddle: "#d4244a",
  },
  "kheprian-axehead": {
    family: "hatchetfish", rarity: "exotic",
    colours: { back: "#8a8f98", flank: "#e3e7ea", belly: "#f6f1de", fin: "#d9b552", pattern: "#e0b020", eye: "#1a1a1a" },
    patterns: [{ type: "stripe", colour: "#e0b020", level: 0.1, width: 0.22, from: 0.1, to: 0.9, strength: 0.55 },
      { type: "scales", colour: "#a8aab4", cells: 26, strength: 0.28 },
      { type: "stripe", colour: "#e0b020", level: -0.75, width: 0.18, from: 0.2, to: 0.85, strength: 0.7 }],
    shiny: true,
  },
  "vexing-placoderm": {
    family: "placoderm", rarity: "exotic",
    colours: { back: "#6e6a60", flank: "#cfcab8", belly: "#e8e4d4", fin: "#8a6a42", pattern: "#8a6a42", eye: "#ff2a1a" },
    patterns: [{ type: "bars", count: 5, from: 0.55, to: 0.98, colour: "#7a5a32", width: 0.12, strength: 0.9, minimumVertical: -1 },
      { type: "patches", colour: "#a07a4a", threshold: 0.6, frequency: 4, seed: 5, softness: 0.06 },
      { type: "headTint", colour: "#e6e1cf", from: 0.52, strength: 0.7 }],
    glowEye: true,
  },
  "whispering-mothcarp": {
    family: "mothcarp", rarity: "exotic",
    colours: { back: "#c9d6c2", flank: "#e6ecdf", belly: "#f6f8f0", fin: "#dce8d2", pattern: "#6fdc58", eye: "#7aff5a" },
    patterns: [{ type: "spots", colour: "#6fdc58", cells: 16, rows: 5, minimumVertical: -0.2, maximumVertical: 0.9, radius: 0.5, from: 0.15, to: 0.85, chance: 0.6, glow: true },
      { type: "bars", count: 3, from: 0.3, to: 0.8, colour: "#8fe070", width: 0.1, strength: 0.4, minimumVertical: 0.1 }],
    wingMarks: "#6fdc58",
    ghostly: true,
  },
  ...SPECIES_RECIPES,
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                        */
/* ------------------------------------------------------------------ */

// Returns `value`, or `fallback` when the value is undefined.
function valueOrDefault(value, fallback) {
  if (value === undefined) {
    return fallback;
  }
  return value;
}

// Straight-line mix of two numbers; `blend` 0 is `from`, 1 is `to`.
function lerp(from, to, blend) {
  return from + (to - from) * blend;
}

// Keeps `value` between `low` and `high`.
function clamp(value, low, high) {
  if (value < low) {
    return low;
  }
  if (value > high) {
    return high;
  }
  return value;
}

// 0 below `edgeLow`, 1 above `edgeHigh`, a smooth S-curve between.
function smoothStep(edgeLow, edgeHigh, value) {
  const fraction = clamp((value - edgeLow) / (edgeHigh - edgeLow), 0, 1);
  return fraction * fraction * (3 - 2 * fraction);
}

// A number from 0 to 1 that is always the same for the same whole-number
// cell and seed (an integer hash).
function cellHash(cellX, cellY, seed) {
  let mixed = Math.imul(cellX | 0, 374761393) + Math.imul(cellY | 0, 668265263) + Math.imul(seed | 0, 2147483647);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  mixed = mixed ^ (mixed >>> 16);
  return (mixed >>> 0) / 4294967296;
}

// Smooth value noise from 0 to 1.
function valueNoise(pointX, pointY, seed) {
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  const blendX = smoothStep(0, 1, pointX - cellX);
  const blendY = smoothStep(0, 1, pointY - cellY);
  const topLeft = cellHash(cellX, cellY, seed);
  const topRight = cellHash(cellX + 1, cellY, seed);
  const bottomLeft = cellHash(cellX, cellY + 1, seed);
  const bottomRight = cellHash(cellX + 1, cellY + 1, seed);
  return lerp(lerp(topLeft, topRight, blendX), lerp(bottomLeft, bottomRight, blendX), blendY);
}

// A repeatable whole number made from a piece of text.
function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

// A small repeatable random number source (mulberry32).
export function seededRandom(seed) {
  let current = seed >>> 0;
  return function nextRandom() {
    current = (current + 0x6d2b79f5) >>> 0;
    let mixedValue = current;
    mixedValue = Math.imul(mixedValue ^ (mixedValue >>> 15), mixedValue | 1);
    mixedValue = mixedValue ^ (mixedValue + Math.imul(mixedValue ^ (mixedValue >>> 7), mixedValue | 61));
    return ((mixedValue ^ (mixedValue >>> 14)) >>> 0) / 4294967296;
  };
}

// Reads a row table at `along` with a smooth curve through the rows.
// Each row is [position, value, value, ...]; returns an array of the values.
function sampleRows(rows, along) {
  const lastIndex = rows.length - 1;
  if (along <= rows[0][0]) {
    return rows[0].slice(1);
  }
  if (along >= rows[lastIndex][0]) {
    return rows[lastIndex].slice(1);
  }
  let segment = 0;
  while (segment < lastIndex - 1 && along > rows[segment + 1][0]) {
    segment = segment + 1;
  }
  const before = rows[Math.max(segment - 1, 0)];
  const start = rows[segment];
  const end = rows[segment + 1];
  const after = rows[Math.min(segment + 2, lastIndex)];
  const blend = (along - start[0]) / (end[0] - start[0]);
  const squared = blend * blend;
  const cubed = squared * blend;
  const values = [];
  for (let column = 1; column < start.length; column += 1) {
    const tangentStart = (end[column] - before[column]) * 0.5;
    const tangentEnd = (after[column] - start[column]) * 0.5;
    let value = (2 * cubed - 3 * squared + 1) * start[column] + (cubed - 2 * squared + blend) * tangentStart
      + (-2 * cubed + 3 * squared) * end[column] + (cubed - squared) * tangentEnd;
    const low = Math.min(start[column], end[column]);
    const high = Math.max(start[column], end[column]);
    value = clamp(value, low - Math.abs(high - low) * 0.15, high + Math.abs(high - low) * 0.15);
    values.push(Math.max(value, 0.0005));
  }
  return values;
}

// Frees the GPU side of every mesh, sprite and point cloud under `root`:
// geometries, materials and the textures they use.
export function disposeObjectTree(root) {
  root.traverse((object) => {
    if (object.isInstancedMesh === true) {
      // Its places and colours are kept apart from the geometry.
      object.dispose();
    }
    if (object.geometry !== undefined && object.geometry !== null) {
      object.geometry.dispose();
    }
    const material = object.material;
    if (material === undefined || material === null) {
      return;
    }
    const materials = [];
    if (Array.isArray(material)) {
      for (const entry of material) {
        materials.push(entry);
      }
    } else {
      materials.push(material);
    }
    for (const entry of materials) {
      if (entry.map !== undefined && entry.map !== null) {
        entry.map.dispose();
      }
      entry.dispose();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Body colours                                                         */
/* ------------------------------------------------------------------ */

// Mixes `target` into `colour` by `amount` (0 to 1).
function mixInto(colour, target, amount) {
  if (amount <= 0) {
    return;
  }
  colour.lerp(target, clamp(amount, 0, 1));
}

// Works out the colour of one body point. `along` runs tail (0) to nose (1);
// `vertical` runs belly (-1) to back (1); `side` is -1 or 1 for the two flanks.
function bodyColour(recipe, palette, along, vertical, side, seed, output) {
  output.copy(palette.belly);
  output.lerp(palette.flank, smoothStep(-0.8, -0.2, vertical));
  output.lerp(palette.back, smoothStep(0.15, 0.85, vertical));
  for (const pattern of recipe.patterns) {
    applyPattern(pattern, palette, along, vertical, side, seed, output);
  }
}

// Paints one pattern layer onto a body colour.
function applyPattern(pattern, palette, along, vertical, side, seed, output) {
  const target = palette.cache[pattern.colour];
  let amount = 0;
  const type = pattern.type;
  const strength = valueOrDefault(pattern.strength, 1);
  if (type === "bars") {
    amount = barAmount(pattern, along, vertical);
  } else if (type === "stripe") {
    if (along >= pattern.from && along <= pattern.to) {
      const distance = Math.abs(vertical - pattern.level) / pattern.width;
      amount = 1 - smoothStep(0.6, 1, distance);
      amount = amount * smoothStep(pattern.from, pattern.from + 0.05, along) * (1 - smoothStep(pattern.to - 0.05, pattern.to, along));
    }
  } else if (type === "spots") {
    amount = spotAmount(pattern, along, vertical, side, seed);
  } else if (type === "patches") {
    const noise = valueNoise(along * pattern.frequency * 3 + side * 5, vertical * pattern.frequency + 20, seed + pattern.seed);
    amount = smoothStep(pattern.threshold - pattern.softness, pattern.threshold + pattern.softness, noise);
  } else if (type === "mottle") {
    const noise = valueNoise(along * pattern.frequency * 3, vertical * pattern.frequency + side * 9, seed + 31);
    const fine = valueNoise(along * pattern.frequency * 8, vertical * pattern.frequency * 3 + side * 4, seed + 77);
    amount = (noise * 0.65 + fine * 0.35) * strength;
    mixInto(output, target, amount * 0.9);
    return;
  } else if (type === "scales") {
    amount = scaleAmount(pattern, along, vertical, side);
  } else if (type === "headTint") {
    amount = smoothStep(pattern.from, pattern.from + 0.05, along);
  } else if (type === "diagonal") {
    amount = diagonalAmount(pattern, along, vertical);
  }
  mixInto(output, target, amount * strength);
}

// Vertical bars (optionally wavy, as on a mackerel's back).
function barAmount(pattern, along, vertical) {
  if (vertical < pattern.minimumVertical) {
    return 0;
  }
  const wave = valueOrDefault(pattern.wavy, 0);
  const shifted = along + Math.sin(vertical * 9 + along * 30) * 0.012 * wave;
  const count = pattern.count;
  if (count === 1) {
    const centre = (pattern.from + pattern.to) * 0.5;
    const width = Math.abs(pattern.to - pattern.from) * 0.5 + 0.015;
    const single = 1 - smoothStep(0.4, 1, Math.abs(shifted - centre) / width);
    return single * smoothStep(pattern.minimumVertical, pattern.minimumVertical + 0.25, vertical);
  }
  const spacing = (pattern.to - pattern.from) / (count - 1);
  const position = (shifted - pattern.from) / spacing;
  if (position < -0.6 || position > count - 1 + 0.6) {
    return 0;
  }
  const distance = Math.abs(position - Math.round(position));
  const bar = 1 - smoothStep(pattern.width * 0.5 - 0.12, pattern.width * 0.5 + 0.12, distance);
  let fade = 1;
  if (pattern.minimumVertical > -1) {
    fade = smoothStep(pattern.minimumVertical, pattern.minimumVertical + 0.3, vertical);
  }
  if (wave > 0) {
    fade = fade * (0.6 + 0.4 * Math.sin(vertical * 14 + position * 4));
  }
  return bar * fade;
}

// Spots on a grid of cells, each cell kept or skipped by a repeatable dice roll.
function spotAmount(pattern, along, vertical, side, seed) {
  if (along < pattern.from || along > pattern.to) {
    return 0;
  }
  if (vertical < pattern.minimumVertical || vertical > pattern.maximumVertical) {
    return 0;
  }
  const rows = pattern.rows;
  const unitAlong = (along - pattern.from) / (pattern.to - pattern.from);
  const unitVertical = (vertical - pattern.minimumVertical) / (pattern.maximumVertical - pattern.minimumVertical);
  if (pattern.fixed === true) {
    const distanceX = (unitAlong - 0.5) * 2;
    const distanceY = (unitVertical - 0.5) * 2;
    const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
    return 1 - smoothStep(0.55, 1, distance * (1 / pattern.radius) * 1.2);
  }
  const pointX = unitAlong * pattern.cells;
  const pointY = unitVertical * rows + (side + 1) * 0.5 * 0.37;
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  const spotSeed = seed + (side + 2) * 101;
  if (cellHash(cellX, cellY, spotSeed) > pattern.chance) {
    return 0;
  }
  const centreX = cellX + 0.25 + cellHash(cellX, cellY, spotSeed + 1) * 0.5;
  const centreY = cellY + 0.25 + cellHash(cellX, cellY, spotSeed + 2) * 0.5;
  const distanceX = pointX - centreX;
  const distanceY = (pointY - centreY) * (pattern.cells / rows) * 0.5;
  const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
  const radius = pattern.radius * (0.6 + cellHash(cellX, cellY, spotSeed + 3) * 0.6);
  let spot = 1 - smoothStep(radius * 0.55, radius, distance);
  if (pattern.ring === true) {
    spot = spot * smoothStep(radius * 0.35, radius * 0.6, distance);
  }
  return spot;
}

// A faint lattice of scale edges (darker lines) across the body.
function scaleAmount(pattern, along, vertical, side) {
  const rowHeight = 1 / 7;
  const row = (vertical + 1) / rowHeight;
  const rowIndex = Math.floor(row);
  const shift = (rowIndex % 2) * 0.5;
  const column = along * pattern.cells + shift + side * 0.2;
  const fractionX = column - Math.floor(column);
  const fractionY = row - rowIndex;
  const edgeX = Math.min(fractionX, 1 - fractionX);
  const edgeY = Math.min(fractionY, 1 - fractionY) * 2;
  const edge = Math.min(edgeX * 2, edgeY);
  return 1 - smoothStep(0.05, 0.25, edge);
}

// Slanted stripes that run over the flank (the emperor angelfish's gold lines).
function diagonalAmount(pattern, along, vertical) {
  if (along < pattern.from || along > pattern.to) {
    return 0;
  }
  const slanted = (along - vertical * pattern.slope * 3) / pattern.period;
  const distance = Math.abs(slanted - Math.round(slanted));
  const stripe = 1 - smoothStep(pattern.width * 0.5 - 0.1, pattern.width * 0.5 + 0.1, distance);
  return stripe * smoothStep(pattern.from, pattern.from + 0.05, along) * (1 - smoothStep(pattern.to - 0.05, pattern.to, along));
}

/* ------------------------------------------------------------------ */
/* Geometry builders                                                    */
/* ------------------------------------------------------------------ */

// Collects every colour the recipe names into Color objects.
function buildPalette(THREE, recipe) {
  const palette = { cache: {} };
  palette.back = new THREE.Color(recipe.colours.back);
  palette.flank = new THREE.Color(recipe.colours.flank);
  palette.belly = new THREE.Color(recipe.colours.belly);
  palette.fin = new THREE.Color(recipe.colours.fin);
  palette.eye = new THREE.Color(recipe.colours.eye);
  for (const pattern of recipe.patterns) {
    if (palette.cache[pattern.colour] === undefined) {
      palette.cache[pattern.colour] = new THREE.Color(pattern.colour);
    }
  }
  return palette;
}

// The merged shape table for a recipe: the family's table with any
// per-fish overrides on top.
function specFor(recipe) {
  const spec = {};
  const family = FAMILY_SPECS[recipe.family];
  if (family !== undefined) {
    Object.assign(spec, family);
  }
  const species = SPECIES_FAMILIES[recipe.family];
  if (species !== undefined && species.spec !== undefined) {
    Object.assign(spec, species.spec);
  }
  if (recipe.spec !== undefined) {
    Object.assign(spec, recipe.spec);
  }
  return spec;
}

// The size of the painted skin each body gets: along the fish by around it.
// Painting a texture (not vertex colours) keeps thin lines and small spots
// sharp, because they no longer have to land on a body vertex to show.
const SKIN_WIDTH = 256;
const SKIN_HEIGHT = 128;

// Builds the whole lofted body as one geometry, then cuts it in two at the
// split so the tail half can swing while the front half stays still. Returns
// { front, rear } geometries (rear is null when `split` is not wanted).
// The uv runs `along` (tail 0 to nose 1) by the ring angle (0 to 1), the
// same layout buildSkinTexture paints.
function buildBodyGeometries(THREE, spec, options) {
  const segmentCount = BODY_SEGMENTS;
  const ringCount = BODY_RINGS;
  const startX = valueOrDefault(options.startX, -0.5);
  const endX = valueOrDefault(options.endX, 0.5);
  const squareness = valueOrDefault(spec.squareness, 1);
  const rowLength = ringCount + 1;
  const positions = new Float32Array((segmentCount + 1) * rowLength * 3);
  const uvs = new Float32Array((segmentCount + 1) * rowLength * 2);
  for (let segment = 0; segment <= segmentCount; segment += 1) {
    const along = segment / segmentCount;
    const rows = sampleRows(spec.profile, along);
    for (let ring = 0; ring <= ringCount; ring += 1) {
      const angle = (ring / ringCount) * Math.PI * 2;
      const sine = Math.sin(angle);
      const cosine = Math.cos(angle);
      let height = rows[1];
      if (sine >= 0) {
        height = rows[0];
      }
      const roundedSine = Math.sign(sine) * Math.pow(Math.abs(sine), squareness);
      const roundedCosine = Math.sign(cosine) * Math.pow(Math.abs(cosine), squareness);
      const vertex = segment * rowLength + ring;
      positions[vertex * 3] = lerp(startX, endX, along);
      positions[vertex * 3 + 1] = roundedSine * height;
      positions[vertex * 3 + 2] = roundedCosine * rows[2];
      uvs[vertex * 2] = along;
      uvs[vertex * 2 + 1] = ring / ringCount;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(bodyIndices(segmentCount, ringCount, rowLength));
  geometry.computeVertexNormals();
  joinSeamNormals(geometry, segmentCount, ringCount);
  const splitSegment = Math.round(SPLIT_ALONG * segmentCount);
  return { front: sliceBody(THREE, geometry, splitSegment, segmentCount, rowLength), rear: sliceBody(THREE, geometry, 0, splitSegment, rowLength), splitX: lerp(startX, endX, splitSegment / segmentCount), whole: geometry };
}

// The triangle list for a lofted body of `segmentCount` by `ringCount`
// quads. The corners go round so every face points out of the fish
// (a positive volume), which the front-side body material needs.
function bodyIndices(segmentCount, ringCount, rowLength) {
  const indices = [];
  for (let segment = 0; segment < segmentCount; segment += 1) {
    for (let ring = 0; ring < ringCount; ring += 1) {
      const first = segment * rowLength + ring;
      const second = first + 1;
      const third = first + rowLength;
      const fourth = third + 1;
      indices.push(first, third, second, second, third, fourth);
    }
  }
  return indices;
}

// Paints a fish's skin (back, flank and belly colours plus every pattern)
// into a small canvas texture laid out like the body's uv.
function buildSkinTexture(THREE, recipe, palette, seed) {
  const canvas = document.createElement("canvas");
  canvas.width = SKIN_WIDTH;
  canvas.height = SKIN_HEIGHT;
  const context = canvas.getContext("2d");
  const image = context.createImageData(SKIN_WIDTH, SKIN_HEIGHT);
  const scratch = new THREE.Color();
  const output = { r: 0, g: 0, b: 0 };
  for (let row = 0; row < SKIN_HEIGHT; row += 1) {
    const angle = ((row + 0.5) / SKIN_HEIGHT) * Math.PI * 2;
    const vertical = Math.sin(angle);
    let side = 1;
    if (Math.cos(angle) < 0) {
      side = -1;
    }
    // Canvas rows run top-down, and the texture is flipped on upload, so
    // the last canvas row is uv 0.
    const canvasRow = SKIN_HEIGHT - 1 - row;
    for (let column = 0; column < SKIN_WIDTH; column += 1) {
      const along = (column + 0.5) / SKIN_WIDTH;
      bodyColour(recipe, palette, along, vertical, side, seed, scratch);
      scratch.getRGB(output, THREE.SRGBColorSpace);
      const base = (canvasRow * SKIN_WIDTH + column) * 4;
      image.data[base] = Math.round(clamp(output.r, 0, 1) * 255);
      image.data[base + 1] = Math.round(clamp(output.g, 0, 1) * 255);
      image.data[base + 2] = Math.round(clamp(output.b, 0, 1) * 255);
      image.data[base + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The first and last ring points of each row are the same place; this gives
// them the same normal so no visible line shows along the flank.
function joinSeamNormals(geometry, segmentCount, ringCount) {
  const normals = geometry.getAttribute("normal");
  const rowLength = ringCount + 1;
  for (let segment = 0; segment <= segmentCount; segment += 1) {
    const first = segment * rowLength;
    const last = first + ringCount;
    const averageX = normals.getX(first) + normals.getX(last);
    const averageY = normals.getY(first) + normals.getY(last);
    const averageZ = normals.getZ(first) + normals.getZ(last);
    let length = Math.sqrt(averageX * averageX + averageY * averageY + averageZ * averageZ);
    if (length === 0) {
      length = 1;
    }
    normals.setXYZ(first, averageX / length, averageY / length, averageZ / length);
    normals.setXYZ(last, averageX / length, averageY / length, averageZ / length);
  }
}

// A new geometry made of body segments `firstSegment` to `lastSegment`.
function sliceBody(THREE, geometry, firstSegment, lastSegment, rowLength) {
  const startVertex = firstSegment * rowLength;
  const endVertex = (lastSegment + 1) * rowLength;
  const sliced = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const source = geometry.getAttribute(name);
    const size = source.itemSize;
    sliced.setAttribute(name, new THREE.BufferAttribute(source.array.slice(startVertex * size, endVertex * size), size));
  }
  sliced.setIndex(bodyIndices(lastSegment - firstSegment, rowLength - 1, rowLength));
  return sliced;
}

// The height of the body surface at `along`: positive for the back, negative for the belly.
function surfaceHeight(spec, along, side) {
  const rows = sampleRows(spec.profile, along);
  if (side === "top") {
    return rows[0];
  }
  return -rows[1];
}

// Makes a thin flat fin from a list of [x, y] corner points. Colours run
// from `baseColour` at the anchor to `tipColour` at the far edge.
function makeFlatFin(THREE, points, anchor, baseColour, tipColour, options) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    shape.lineTo(points[index][0], points[index][1]);
  }
  shape.closePath();
  const thickness = valueOrDefault(options.thickness, 0.005);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -thickness * 0.5);
  let farthest = 0.0001;
  for (const point of points) {
    const distance = Math.hypot(point[0] - anchor[0], point[1] - anchor[1]);
    if (distance > farthest) {
      farthest = distance;
    }
  }
  const positionAttribute = geometry.getAttribute("position");
  const colours = new Float32Array(positionAttribute.count * 3);
  const scratch = new THREE.Color();
  const middleColour = options.middleColour;
  for (let index = 0; index < positionAttribute.count; index += 1) {
    const distance = Math.hypot(positionAttribute.getX(index) - anchor[0], positionAttribute.getY(index) - anchor[1]) / farthest;
    if (middleColour !== undefined) {
      scratch.copy(baseColour);
      scratch.lerp(middleColour, smoothStep(0, 0.55, distance));
      scratch.lerp(tipColour, smoothStep(0.5, 1, distance));
    } else {
      scratch.copy(baseColour);
      scratch.lerp(tipColour, smoothStep(0.45, 1, distance) * valueOrDefault(options.tipAmount, 1));
    }
    colours[index * 3] = scratch.r;
    colours[index * 3 + 1] = scratch.g;
    colours[index * 3 + 2] = scratch.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// A smoothed closed outline through the corner points (so round tails look round).
function smoothOutline(THREE, points, pointCount) {
  const vectors = [];
  for (const point of points) {
    vectors.push(new THREE.Vector3(point[0], point[1], 0));
  }
  const curve = new THREE.CatmullRomCurve3(vectors, true, "centripetal");
  const sampled = curve.getPoints(pointCount);
  const outline = [];
  for (let index = 0; index < sampled.length - 1; index += 1) {
    outline.push([sampled[index].x, sampled[index].y]);
  }
  return outline;
}

// The outline of a tail fin, in model units, hanging off x = 0 toward -x.
function tailOutline(THREE, kind, size) {
  let points = [];
  let isSmooth = false;
  if (kind === "forked") {
    points = [[0.01, 0.022], [-0.06, 0.07], [-0.17, 0.2], [-0.12, 0.05], [-0.095, 0], [-0.12, -0.05], [-0.17, -0.2], [-0.06, -0.07], [0.01, -0.022]];
  } else if (kind === "veilFork") {
    points = [[0.01, 0.022], [-0.07, 0.07], [-0.2, 0.2], [-0.25, 0.1], [-0.2, 0.02], [-0.24, -0.06], [-0.22, -0.18], [-0.1, -0.1], [0.01, -0.022]];
    isSmooth = true;
  } else if (kind === "lunate") {
    points = [[0.01, 0.018], [-0.06, 0.07], [-0.15, 0.2], [-0.2, 0.26], [-0.14, 0.08], [-0.115, 0], [-0.14, -0.08], [-0.2, -0.26], [-0.15, -0.2], [-0.06, -0.07], [0.01, -0.018]];
  } else if (kind === "truncate") {
    points = [[0.01, 0.022], [-0.07, 0.09], [-0.17, 0.125], [-0.19, 0.04], [-0.19, -0.04], [-0.17, -0.125], [-0.07, -0.09], [0.01, -0.022]];
  } else if (kind === "round") {
    points = [[0.01, 0.025], [-0.06, 0.085], [-0.14, 0.11], [-0.2, 0.06], [-0.21, 0], [-0.2, -0.06], [-0.14, -0.11], [-0.06, -0.085], [0.01, -0.025]];
    isSmooth = true;
  } else if (kind === "gar") {
    points = [[0.01, 0.02], [-0.05, 0.09], [-0.12, 0.13], [-0.19, 0.1], [-0.17, 0.0], [-0.14, -0.06], [-0.07, -0.07], [0.01, -0.02]];
    isSmooth = true;
  } else if (kind === "veil") {
    points = [[0.01, 0.02], [-0.07, 0.12], [-0.17, 0.27], [-0.3, 0.32], [-0.38, 0.2], [-0.42, 0.04], [-0.4, -0.1], [-0.34, -0.26],
      [-0.22, -0.3], [-0.12, -0.2], [-0.05, -0.1], [0.01, -0.02]];
    isSmooth = true;
  }
  if (isSmooth) {
    points = smoothOutline(THREE, points, 28);
  }
  const scaled = [];
  for (const point of points) {
    scaled.push([point[0] * size, point[1] * size]);
  }
  return scaled;
}

// Outline of a paired fin hanging from the origin toward -x.
function pairedOutline(THREE, kind, length, width) {
  if (kind === "point") {
    return [[0, width * 0.5], [-length, 0], [0, -width * 0.5]];
  }
  if (kind === "fan") {
    return smoothOutline(THREE, [[0, width * 0.3], [-length * 0.5, width * 0.6], [-length, width * 0.4], [-length * 1.05, 0],
      [-length, -width * 0.4], [-length * 0.5, -width * 0.6], [0, -width * 0.3]], 24);
  }
  if (kind === "wing") {
    return smoothOutline(THREE, [[0, width * 0.3], [-length * 0.3, width * 0.8], [-length * 0.65, width * 1.0], [-length * 0.98, width * 0.5],
      [-length * 0.8, width * 0.25], [-length * 1.02, -width * 0.05], [-length * 0.8, -width * 0.3], [-length * 0.95, -width * 0.6], [-length * 0.55, -width * 0.72],
      [-length * 0.2, -width * 0.45], [0, -width * 0.25]], 40);
  }
  return smoothOutline(THREE, [[0, width * 0.4], [-length * 0.4, width * 0.55], [-length, width * 0.2], [-length, -width * 0.2], [-length * 0.4, -width * 0.55], [0, -width * 0.4]], 18);
}

// Builds the outline of a dorsal or anal fin that rides on the body surface.
function ridgeOutline(spec, fin) {
  const steps = 10;
  let sign = 1;
  if (fin.side === "bottom") {
    sign = -1;
  }
  const base = [];
  const top = [];
  for (let step = 0; step <= steps; step += 1) {
    const unit = step / steps;
    const along = lerp(fin.from, fin.to, unit);
    const surface = surfaceHeight(spec, along, fin.side);
    const positionX = (along - 0.5);
    base.push([positionX, surface - sign * 0.012]);
    const factor = sampleRows(fin.shape, unit)[0];
    top.push([positionX, surface + sign * fin.height * factor]);
  }
  const outline = [];
  for (const point of base) {
    outline.push(point);
  }
  for (let index = top.length - 1; index >= 0; index -= 1) {
    outline.push(top[index]);
  }
  return outline;
}

// A tube along a list of [x, y, z] points, with one colour.
function makeTube(THREE, points, radius, colour, segments) {
  const vectors = [];
  for (const point of points) {
    vectors.push(new THREE.Vector3(point[0], point[1], point[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vectors);
  const geometry = new THREE.TubeGeometry(curve, valueOrDefault(segments, 10), radius, 5, false);
  const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7, metalness: 0 });
  return new THREE.Mesh(geometry, material);
}

// Makes a fin mesh with vertex colours; translucent fins get a see-through material.
function finMesh(THREE, geometry, isTranslucent) {
  let opacity = 1;
  if (isTranslucent) {
    opacity = 0.78;
  }
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0,
    transparent: isTranslucent, opacity, depthWrite: !isTranslucent,
  });
  return new THREE.Mesh(geometry, material);
}

// Adds every fin, barbel, eye and extra a fish family has to the front and
// rear groups. Returns nothing; it works on the groups it is given.
function addFishParts(THREE, recipe, spec, palette, groups) {
  const finBase = palette.fin;
  let finTip = palette.fin.clone().multiplyScalar(0.75);
  if (recipe.finTip !== undefined) {
    finTip = new THREE.Color(recipe.finTip);
  }
  let middleColour;
  if (recipe.finMiddle !== undefined) {
    middleColour = new THREE.Color(recipe.finMiddle);
  }
  for (const fin of spec.fins) {
    const outline = ridgeOutline(spec, fin);
    let surfaceY = surfaceHeight(spec, (fin.from + fin.to) * 0.5, fin.side);
    const geometry = makeFlatFin(THREE, outline, [(fin.from + fin.to) * 0.5 - 0.5, surfaceY], finBase, finTip, { middleColour });
    const mesh = finMesh(THREE, geometry, fin.translucent === true);
    const centre = (fin.from + fin.to) * 0.5;
    if (centre < SPLIT_ALONG) {
      groups.rear.add(mesh);
    } else {
      groups.front.add(mesh);
    }
  }
  const tailSpec = spec.tail;
  const tailPoints = tailOutline(THREE, tailSpec.kind, tailSpec.size);
  const tailGeometry = makeFlatFin(THREE, tailPoints, [0, 0], finBase, finTip, { middleColour, tipAmount: 1 });
  const tailMesh = finMesh(THREE, tailGeometry, tailSpec.translucent === true);
  tailMesh.position.set(-0.5, 0, 0);
  groups.rear.add(tailMesh);
  if (recipe.finBars !== undefined) {
    addFinBars(THREE, recipe, spec, groups);
  }
  for (const paired of spec.paired) {
    const rows = sampleRows(spec.profile, paired.along);
    let surfaceHeightHere = rows[0];
    if (paired.level < 0) {
      surfaceHeightHere = rows[1];
    }
    const outline = pairedOutline(THREE, paired.shape, paired.length, paired.width);
    const geometry = makeFlatFin(THREE, outline, [0, 0], finBase, finTip, { middleColour, tipAmount: 0.8 });
    for (const sign of [1, -1]) {
      const mesh = finMesh(THREE, geometry, paired.translucent === true);
      mesh.position.set(paired.along - 0.5, paired.level * surfaceHeightHere, sign * rows[2] * 0.85);
      mesh.rotation.y = sign * paired.swing;
      mesh.rotation.z = paired.droop;
      if (paired.along < SPLIT_ALONG) {
        groups.rear.add(mesh);
      } else {
        groups.front.add(mesh);
      }
    }
  }
}

// Dark bars across tall fins (the freshwater angelfish's striped sails).
function addFinBars(THREE, recipe, spec, groups) {
  const material = new THREE.MeshBasicMaterial({ color: recipe.finBars.colour, side: THREE.DoubleSide });
  for (const side of ["top", "bottom"]) {
    let sign = 1;
    if (side === "bottom") {
      sign = -1;
    }
    const fin = spec.fins.find((entry) => {
      return entry.side === side;
    });
    if (fin === undefined) {
      continue;
    }
    const positions = [0.45, 0.8];
    for (const unit of positions) {
      const along = lerp(fin.from, fin.to, unit);
      const surface = surfaceHeight(spec, along, side);
      const factor = sampleRows(fin.shape, unit)[0];
      const geometry = new THREE.BoxGeometry(0.018, fin.height * factor * 0.7, 0.007);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(along - 0.5, surface + sign * fin.height * factor * 0.45, 0);
      groups.front.add(mesh);
    }
  }
}

// Adds eyes, barbels and the family extras (finlets, flaps, jaws, teeth, ...).
function addHeadParts(THREE, recipe, spec, palette, groups) {
  const eyeSpec = spec.eye;
  const eyeRows = sampleRows(spec.profile, eyeSpec.along);
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: palette.eye, roughness: 0.3, metalness: 0.2 });
  if (recipe.glowEye === true) {
    eyeMaterial.emissive = new THREE.Color(recipe.colours.eye);
    eyeMaterial.emissiveIntensity = 1.2;
  }
  const pupilMaterial = new THREE.MeshBasicMaterial({ color: "#0a0a0a" });
  const eyeGeometry = new THREE.SphereGeometry(eyeSpec.radius, 10, 8);
  const pupilGeometry = new THREE.SphereGeometry(eyeSpec.radius * 0.58, 8, 6);
  const spread = valueOrDefault(eyeSpec.spread, 0.82);
  for (const sign of [1, -1]) {
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.position.set(eyeSpec.along - 0.5, eyeRows[0] * eyeSpec.up, sign * eyeRows[2] * spread);
    const pupil = new THREE.Mesh(pupilGeometry, pupilMaterial);
    pupil.position.set(eyeSpec.radius * 0.3, 0, sign * eyeSpec.radius * 0.3);
    eye.add(pupil);
    groups.front.add(eye);
  }
  for (const barbel of spec.barbels) {
    addBarbel(THREE, spec, palette, groups, barbel, recipe);
  }
  if (spec.finlets === true) {
    addFinlets(THREE, spec, palette, groups, recipe);
  }
  if (spec.flaps === true) {
    addToadParts(THREE, spec, palette, groups, recipe);
  }
  if (spec.jaw === true) {
    addPlacodermJaw(THREE, spec, palette, groups, recipe);
  }
  if (recipe.gar !== undefined) {
    addGarSnout(THREE, spec, palette, groups, recipe);
  }
  if (recipe.kype === true) {
    addKype(THREE, spec, palette, groups);
  }
  if (recipe.family === "cod" || recipe.family === "haddock") {
    addGillLine(THREE, spec, groups);
  }
}

// One whisker, sweeping forward and out from the mouth.
function addBarbel(THREE, spec, palette, groups, barbel, recipe) {
  const rows = sampleRows(spec.profile, barbel.along);
  const startY = barbel.drop * rows[1];
  const startZ = barbel.spread * 0.4;
  const startX = barbel.along - 0.5;
  const colour = palette.fin.clone().lerp(palette.belly, 0.3);
  const points = [
    [startX, startY, startZ],
    [startX + barbel.length * 0.5, startY - barbel.length * 0.15, startZ + barbel.spread * 0.8],
    [startX + barbel.length * 0.85, startY - barbel.length * 0.45, startZ + barbel.spread * 1.8],
  ];
  const mesh = makeTube(THREE, points, 0.005, colour, 8);
  groups.front.add(mesh);
  if (barbel.feathered === true) {
    const featherColour = new THREE.Color(recipe.colours.pattern);
    for (let feather = 0; feather < 3; feather += 1) {
      const unit = 0.3 + feather * 0.25;
      const featherPoints = [
        [startX + barbel.length * unit, startY - barbel.length * 0.15 * unit, startZ + barbel.spread * unit],
        [startX + barbel.length * unit + 0.02, startY + 0.03, startZ + barbel.spread * (unit + 0.4)],
      ];
      groups.front.add(makeTube(THREE, featherPoints, 0.003, featherColour, 4));
    }
  }
}

// The row of small finlets behind a mackerel's back fin and under its belly.
function addFinlets(THREE, spec, palette, groups, recipe) {
  const colour = palette.fin.clone().multiplyScalar(0.85);
  for (const side of ["top", "bottom"]) {
    let sign = 1;
    if (side === "bottom") {
      sign = -1;
    }
    for (let index = 0; index < 5; index += 1) {
      const along = 0.08 + index * 0.047;
      const surface = surfaceHeight(spec, along, side);
      const outline = [[along - 0.5 + 0.026, surface], [along - 0.5 - 0.004, surface + sign * 0.03], [along - 0.5 - 0.012, surface]];
      const geometry = makeFlatFin(THREE, outline, [along - 0.5, surface], colour, colour, { tipAmount: 0 });
      groups.rear.add(finMesh(THREE, geometry, false));
    }
  }
}

// The toadfish's wide mouth and the little fleshy flaps around its jaw.
// The lip sits flush on the front of the head and the flaps splay out
// sideways along the jaw edge, so the head reads as a broad toad mouth.
function addToadParts(THREE, spec, palette, groups, recipe) {
  const lipMaterial = new THREE.MeshStandardMaterial({ color: palette.belly, roughness: 0.8 });
  const lip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), lipMaterial);
  lip.scale.set(0.42, 0.16, 0.95);
  lip.position.set(0.445, -0.03, 0);
  groups.front.add(lip);
  const mouthMaterial = new THREE.MeshBasicMaterial({ color: "#1a0f08" });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.007, 0.13), mouthMaterial);
  mouth.position.set(0.478, -0.022, 0);
  mouth.rotation.z = -0.15;
  groups.front.add(mouth);
  const flapColour = palette.flank.clone().lerp(palette.belly, 0.4);
  for (let index = 0; index < 4; index += 1) {
    const unit = index / 3;
    const startX = 0.47 - unit * 0.07;
    const startZ = 0.055 + unit * 0.05;
    for (const sign of [1, -1]) {
      const points = [
        [startX, -0.036, sign * startZ],
        [startX - 0.006, -0.043, sign * (startZ + 0.016)],
        [startX - 0.01, -0.047, sign * (startZ + 0.03)],
      ];
      groups.front.add(makeTube(THREE, points, 0.0055, flapColour, 4));
    }
  }
}

// A placoderm's bony jaw blades and the plate seams on its armoured head.
function addPlacodermJaw(THREE, spec, palette, groups, recipe) {
  const bladeMaterial = new THREE.MeshStandardMaterial({ color: "#efe9d6", roughness: 0.4, metalness: 0.1 });
  const seamMaterial = new THREE.MeshStandardMaterial({ color: "#5a4128", roughness: 0.6 });
  for (const sign of [1, -1]) {
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), bladeMaterial);
    upper.rotation.z = Math.PI / 2;
    upper.position.set(0.485, -0.07, sign * 0.04);
    groups.front.add(upper);
  }
  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), seamMaterial);
  lowerJaw.scale.set(0.9, 0.25, 0.7);
  lowerJaw.position.set(0.42, -0.135, 0);
  groups.front.add(lowerJaw);
  for (const offset of [0, 0.05, 0.1]) {
    const bladeGeometry = new THREE.ConeGeometry(0.014, 0.05, 5);
    for (const sign of [1, -1]) {
      const tooth = new THREE.Mesh(bladeGeometry, bladeMaterial);
      tooth.position.set(0.37 + offset, -0.104, sign * 0.04);
      groups.front.add(tooth);
    }
  }
  const plateGeometry = new THREE.BoxGeometry(0.02, 0.12, 0.2);
  for (const along of [0.62, 0.76, 0.9]) {
    const seam = new THREE.Mesh(plateGeometry, seamMaterial);
    seam.position.set(along - 0.5, 0.18, 0);
    seam.scale.set(0.3, 0.3, 0.2);
    groups.front.add(seam);
  }
}

// The long toothy snout of a gar.
function addGarSnout(THREE, spec, palette, groups, recipe) {
  const snoutLength = recipe.gar.snout;
  const snoutColour = palette.flank.clone().lerp(palette.back, 0.4);
  const snoutMaterial = new THREE.MeshStandardMaterial({ color: snoutColour, roughness: 0.55 });
  const radius = 0.016;
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.4, radius, snoutLength, 8), snoutMaterial);
  snout.rotation.z = Math.PI / 2;
  snout.position.set(0.5 + snoutLength * 0.5 - 0.01, -0.001, 0);
  groups.front.add(snout);
  if (recipe.gar.teeth === true) {
    const toothMaterial = new THREE.MeshStandardMaterial({ color: "#f1ecd8", roughness: 0.4 });
    const toothGeometry = new THREE.ConeGeometry(0.004, 0.018, 4);
    for (let index = 0; index < 9; index += 1) {
      for (const sign of [1, -1]) {
        const tooth = new THREE.Mesh(toothGeometry, toothMaterial);
        tooth.rotation.x = Math.PI;
        tooth.position.set(0.5 + index * snoutLength * 0.1 + 0.01, -0.016, sign * 0.012);
        groups.front.add(tooth);
      }
    }
  }
}

// The hooked lower jaw of a spawning sockeye.
function addKype(THREE, spec, palette, groups) {
  const material = new THREE.MeshStandardMaterial({ color: palette.back, roughness: 0.5 });
  const hook = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.075, 6), material);
  hook.rotation.z = -Math.PI / 2 - 0.5;
  hook.position.set(0.505, -0.022, 0);
  groups.front.add(hook);
}

// A curved dark line behind the gill, which makes a head read as a head.
function addGillLine(THREE, spec, groups) {
  const rows = sampleRows(spec.profile, 0.76);
  const material = new THREE.MeshBasicMaterial({ color: "#1c1c14", transparent: true, opacity: 0.35 });
  for (const sign of [1, -1]) {
    const points = [];
    for (let step = 0; step <= 8; step += 1) {
      const angle = lerp(-0.85, 1.1, step / 8);
      const arcY = Math.sin(angle) * rows[0] * 0.8;
      points.push([0.76 - 0.5 - Math.cos(angle) * 0.012, arcY, sign * rows[2] * 0.97]);
    }
    groups.front.add(makeTube(THREE, points, 0.003, new THREE.Color("#1c1c14"), 10));
  }
  material.dispose();
}

/* ------------------------------------------------------------------ */
/* Lobsters                                                             */
/* ------------------------------------------------------------------ */

// Builds a lobster (a European lobster with big claws, or a spiny lobster
// with long antennae) into the same front/rear group layout as the fish.
function buildLobsterParts(THREE, recipe, palette, groups) {
  const options = recipe.lobster;
  const shell = new THREE.MeshStandardMaterial({ color: palette.back, roughness: 0.45, metalness: 0.05 });
  const shellLight = new THREE.MeshStandardMaterial({ color: palette.flank, roughness: 0.45, metalness: 0.05 });
  const bellyMaterial = new THREE.MeshStandardMaterial({ color: palette.belly, roughness: 0.6 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(recipe.colours.pattern), roughness: 0.5 });
  const carapace = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), shell);
  carapace.scale.set(0.24, 0.14, 0.15);
  carapace.position.set(0.14, 0.01, 0);
  groups.front.add(carapace);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 8), shell);
  head.rotation.z = -Math.PI / 2;
  head.scale.set(1, 1, 0.9);
  head.position.set(0.3, 0.01, 0);
  groups.front.add(head);
  const rostrum = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.12, 5), accentMaterial);
  rostrum.rotation.z = -Math.PI / 2;
  rostrum.position.set(0.44, 0.03, 0);
  groups.front.add(rostrum);
  const underside = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bellyMaterial);
  underside.scale.set(0.2, 0.05, 0.1);
  underside.position.set(0.14, -0.08, 0);
  groups.front.add(underside);
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: "#0a0a0a" });
  for (const sign of [1, -1]) {
    const stalk = makeTube(THREE, [[0.32, 0.06, sign * 0.04], [0.345, 0.085, sign * 0.06]], 0.008, palette.fin, 4);
    groups.front.add(stalk);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), eyeMaterial);
    eye.position.set(0.348, 0.09, sign * 0.062);
    groups.front.add(eye);
  }
  const abdomenSegments = 6;
  groups.rear.position.set(-0.04, 0, 0);
  for (let segment = 0; segment < abdomenSegments; segment += 1) {
    const unit = segment / (abdomenSegments - 1);
    let material = shellLight;
    if (segment % 2 === 0) {
      material = shell;
    }
    const piece = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), material);
    const radius = lerp(0.1, 0.06, unit);
    piece.scale.set(0.06, radius * 0.95, radius * 1.05);
    piece.position.set(-0.03 - segment * 0.062, -unit * 0.03, 0);
    groups.rear.add(piece);
    const bellyPlate = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), bellyMaterial);
    bellyPlate.scale.set(0.055, radius * 0.25, radius * 0.9);
    bellyPlate.position.set(-0.03 - segment * 0.062, -radius * 0.8 - unit * 0.03, 0);
    groups.rear.add(bellyPlate);
  }
  const fanGeometry = new THREE.CircleGeometry(0.06, 10);
  const fanMaterial = new THREE.MeshStandardMaterial({ color: palette.fin, side: THREE.DoubleSide, roughness: 0.55 });
  const fanAngles = [0, 0.5, -0.5, 1.0, -1.0];
  for (const angle of fanAngles) {
    const plate = new THREE.Mesh(fanGeometry, fanMaterial);
    plate.rotation.x = -Math.PI / 2;
    plate.scale.set(1.5, 0.8, 1);
    plate.rotation.z = angle * 0.3;
    plate.position.set(-0.04 - abdomenSegments * 0.062 - 0.03 - Math.abs(angle) * 0.02, -0.04, angle * 0.075);
    plate.rotation.y = 0;
    groups.rear.add(plate);
  }
  const legMaterialColour = palette.flank.clone().lerp(palette.back, 0.3);
  for (let pair = 0; pair < 4; pair += 1) {
    for (const sign of [1, -1]) {
      const startX = 0.2 - pair * 0.045;
      const points = [[startX, -0.06, sign * 0.07], [startX - 0.01, -0.09, sign * 0.15], [startX - 0.02, -0.15, sign * 0.17]];
      groups.front.add(makeTube(THREE, points, 0.006, legMaterialColour, 6));
    }
  }
  if (options.claws === true) {
    for (const sign of [1, -1]) {
      groups.front.add(makeTube(THREE, [[0.22, -0.02, sign * 0.1], [0.34, -0.03, sign * 0.17], [0.42, -0.02, sign * 0.2]], 0.022, palette.flank, 8));
      const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), shellLight);
      palm.scale.set(0.12, 0.055, 0.08);
      palm.position.set(0.52, -0.02, sign * 0.22);
      groups.front.add(palm);
      for (const finger of [1, -1]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.19, 6), shell);
        cone.rotation.z = -Math.PI / 2;
        cone.rotation.x = finger * 0.12;
        cone.position.set(0.68, -0.02, sign * 0.22 + finger * 0.024);
        groups.front.add(cone);
      }
    }
  } else {
    for (const sign of [1, -1]) {
      groups.front.add(makeTube(THREE, [[0.2, -0.02, sign * 0.09], [0.3, -0.04, sign * 0.15], [0.36, -0.07, sign * 0.17]], 0.012, palette.flank, 6));
      const hornGeometry = new THREE.ConeGeometry(0.022, 0.1, 6);
      const horn = new THREE.Mesh(hornGeometry, accentMaterial);
      horn.rotation.z = -Math.PI / 2 + 0.5;
      horn.position.set(0.37, 0.095, sign * 0.045);
      groups.front.add(horn);
    }
  }
  const antennaLength = options.antennae;
  const thick = options.spiny === true;
  for (const sign of [1, -1]) {
    const antennaColour = palette.flank.clone();
    const points = [
      [0.4, 0.04, sign * 0.03],
      [0.4 + antennaLength * 0.4, 0.06, sign * (0.1 + antennaLength * 0.1)],
      [0.4 + antennaLength * 0.85, 0.02, sign * (0.16 + antennaLength * 0.25)],
    ];
    let radius = 0.004;
    if (thick) {
      radius = 0.012;
    }
    groups.front.add(makeTube(THREE, points, radius, antennaColour, 12));
    const secondPoints = [
      [0.42, 0.045, sign * 0.012],
      [0.42 + antennaLength * 0.5, 0.075, sign * 0.04],
      [0.42 + antennaLength * 1.0, 0.04, sign * 0.07],
    ];
    groups.front.add(makeTube(THREE, secondPoints, 0.0035, antennaColour, 12));
  }
}

/* ------------------------------------------------------------------ */
/* Glow, halo and the light pillar                                      */
/* ------------------------------------------------------------------ */

// Draws a soft round gradient into a small canvas texture (for halos).
function makeHaloTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.35)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// The shell material: a slightly larger back-face copy with an additive rim.
function makeRimMaterial(THREE, colour) {
  return new THREE.ShaderMaterial({
    uniforms: { glowColour: { value: new THREE.Color(colour) }, strength: { value: 0 } },
    vertexShader: "varying vec3 vNormalView; void main() { vec3 pushed = position + normal * 0.022; vNormalView = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(pushed, 1.0); }",
    fragmentShader: "uniform vec3 glowColour; uniform float strength; varying vec3 vNormalView; void main() { float rim = 1.0 - abs(vNormalView.z); float alpha = pow(clamp(rim + 0.15, 0.0, 1.0), 1.6) * strength; gl_FragColor = vec4(glowColour * alpha * 1.6, alpha); }",
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// A tall, soft column of light (the engram-drop look) that fades with `strength`.
function makePillar(THREE, colour) {
  const material = new THREE.ShaderMaterial({
    uniforms: { glowColour: { value: new THREE.Color(colour) }, strength: { value: 0 } },
    vertexShader: "varying vec2 vUv; varying vec3 vNormalView; void main() { vUv = uv; vNormalView = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 glowColour; uniform float strength; varying vec2 vUv; varying vec3 vNormalView; void main() { float edge = pow(abs(vNormalView.z), 1.4); float height = pow(max(0.0, 1.0 - vUv.y), 1.3); float alpha = edge * height * strength * 0.55; gl_FragColor = vec4(glowColour * alpha * 1.4, alpha); }",
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.6, 20, 1, true), material);
  pillar.position.y = 1.7;
  pillar.renderOrder = 5;
  return pillar;
}

/* ------------------------------------------------------------------ */
/* The public builder                                                   */
/* ------------------------------------------------------------------ */

// Counts the triangles in a group (used by tests and the stats panel).
export function countTriangles(root) {
  let total = 0;
  root.traverse((object) => {
    if (object.geometry === undefined) {
      return;
    }
    if (object.isSprite === true) {
      return;
    }
    const geometry = object.geometry;
    if (geometry.index !== null) {
      total = total + geometry.index.count / 3;
    } else {
      total = total + geometry.getAttribute("position").count / 3;
    }
  });
  return total;
}

// The builders handed to the shapes in species/ (see species/index.js), so
// those files need nothing from this one.
const SPECIES_KIT = {
  lerp, clamp, smoothStep, valueNoise, cellHash, sampleRows, seededRandom, hashText,
  buildBodyGeometries, buildSkinTexture, bodyColour, surfaceHeight, makeFlatFin, finMesh, makeTube, smoothOutline,
  tailOutline, pairedOutline, ridgeOutline, addFishParts, addHeadParts, addGillLine,
};

// How a fish lies on the bank, turned about its length: on its side, or belly
// down for flat animals such as rays and crabs.
const TILT_ON_SIDE = Math.PI / 2 + 0.4;
const TILT_BELLY_DOWN = 0.5;
// How high above the bank a fish's middle rests, in fish lengths.
const REST_HEIGHT = 0.06;

// Builds one fish. Returns { group, glowColour, rarityId, restTilt (its
// rotation about its length when it lies on the bank), restHeight (how high
// its middle then is, in fish lengths), isFlat, lieDown(isHeadLeft),
// flop(seconds),
// setGlow(strength), setSilhouette(flag), getTriangleCount(), dispose() }.
// `group` is about 1 unit long along +x with the head at +x and the belly down.
// With isSilhouette every surface is flat near-black. With hasGlow false there
// is no rim, halo, light or pillar (journal thumbnails). isToneMappedLater is
// for a frame scene-post.js finishes: light added there shows much stronger,
// so the halo and pillar are drawn fainter to look the same.
export function buildFishModel(THREE, fishId, options) {
  const fish = fishById(fishId);
  if (fish === null || FISH_RECIPES[fishId] === undefined) {
    throw new Error("Unknown fish: " + fishId);
  }
  const recipe = { ...FISH_RECIPES[fishId], rarity: fish.rarity };
  let species = SPECIES_FAMILIES[recipe.family];
  if (species === undefined) {
    species = {};
  }
  const settings = valueOrDefault(options, {});
  const isSilhouette = settings.isSilhouette === true;
  const hasGlow = settings.hasGlow === true;
  const spec = specFor(recipe);
  const palette = buildPalette(THREE, recipe);
  const seed = hashText(fishId) % 100000;
  const root = new THREE.Group();
  root.name = "fish-" + fishId;
  const inner = new THREE.Group();
  root.add(inner);
  const front = new THREE.Group();
  const rear = new THREE.Group();
  inner.add(front);
  inner.add(rear);
  const groups = { front, rear, isTippedBack: false };
  const glowable = [];
  if (species.build !== undefined) {
    species.build(THREE, SPECIES_KIT, { recipe, spec, palette, groups, seed });
    for (const part of [rear, front]) {
      part.traverse((object) => {
        if (object.isMesh === true && object.userData.hasRim === true) {
          glowable.push(object);
        }
      });
    }
  } else if (recipe.family === "lobster") {
    buildLobsterParts(THREE, recipe, palette, groups);
    for (const part of [rear, front]) {
      part.traverse((object) => {
        if (object.isMesh === true && object.geometry.type !== "TubeGeometry") {
          glowable.push(object);
        }
      });
    }
  } else {
    const bodies = buildBodyGeometries(THREE, spec, {});
    bodies.whole.dispose();
    let metalness = 0.05;
    if (recipe.shiny === true) {
      metalness = 0.55;
    }
    const skin = buildSkinTexture(THREE, recipe, palette, seed);
    const bodyMaterial = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.42, metalness });
    if (recipe.ghostly === true) {
      bodyMaterial.roughness = 0.6;
    }
    const frontBody = new THREE.Mesh(bodies.front, bodyMaterial);
    const rearBody = new THREE.Mesh(bodies.rear, bodyMaterial);
    front.add(frontBody);
    rear.add(rearBody);
    glowable.push(frontBody, rearBody);
    rear.position.set(bodies.splitX, 0, 0);
    rearBody.position.set(-bodies.splitX, 0, 0);
    addFishParts(THREE, recipe, spec, palette, groups);
    addHeadParts(THREE, recipe, spec, palette, groups);
    if (recipe.wingMarks !== undefined) {
      addWingMarks(THREE, recipe, spec, groups);
    }
    if (species.addParts !== undefined) {
      species.addParts(THREE, SPECIES_KIT, { recipe, spec, palette, groups, seed });
    }
    for (const child of rear.children) {
      if (child !== rearBody) {
        child.position.x = child.position.x - bodies.splitX;
      }
    }
  }
  const glow = buildGlow(THREE, recipe, glowable, hasGlow, settings.isToneMappedLater === true);
  inner.add(glow.group);
  const scale = valueOrDefault(recipe.scale, 1);
  root.scale.setScalar(scale);
  const rarity = rarityById(recipe.rarity);
  let glowColour = recipe.colours.pattern;
  if (rarity !== null) {
    glowColour = rarity.glow;
  }
  let lobsterCurl = 0;
  if (recipe.family === "lobster") {
    lobsterCurl = 1;
  }
  const isFlat = species.isFlat === true;
  let restTilt = TILT_ON_SIDE;
  if (isFlat) {
    restTilt = TILT_BELLY_DOWN;
  }
  if (species.restTilt !== undefined) {
    restTilt = species.restTilt;
  }
  const model = {
    group: root,
    glowColour,
    restTilt,
    restHeight: valueOrDefault(species.restHeight, REST_HEIGHT),
    isFlat,
    rarityId: recipe.rarity,
    recipe,
    // Tips the fish over for the bank. One with its head to the viewer's left
    // tips the other way, so it never shows only its underside.
    lieDown(isHeadLeft) {
      root.rotation.x = restTilt;
      groups.isTippedBack = false;
      if (isHeadLeft) {
        root.rotation.x = -restTilt;
        groups.isTippedBack = true;
      }
    },
    // Moves the fish as if it were flopping on the bank, `seconds` after it landed.
    // Strong at first, calming down; pass a negative number to rest it.
    flop(seconds) {
      if (seconds < 0) {
        inner.position.y = 0;
        inner.rotation.set(0, 0, 0);
        rear.rotation.set(0, 0, 0);
        if (species.flop !== undefined) {
          species.flop(groups, 0, 0);
        }
        return;
      }
      const calm = Math.exp(-seconds * 0.55);
      const twitch = 0.12 * (1 - smoothStep(0, 3, seconds));
      const amount = Math.max(calm, twitch);
      const beat = Math.sin(seconds * 15);
      if (species.flop !== undefined) {
        species.flop(groups, seconds, amount);
      } else {
        rear.rotation.y = beat * 0.6 * amount;
      }
      if (lobsterCurl === 1) {
        rear.rotation.z = -Math.abs(Math.sin(seconds * 6)) * 0.7 * amount;
      }
      inner.rotation.x = Math.sin(seconds * 8.5) * 0.45 * amount;
      inner.rotation.y = Math.sin(seconds * 6.3) * 0.2 * amount;
      inner.position.y = Math.abs(Math.sin(seconds * 6)) * 0.07 * amount * calm;
    },
    // Sets the strength of the rarity glow: 0 is off, 1 is full.
    setGlow(strength) {
      glow.setStrength(strength);
    },
    // Shows the fish as a flat dark shape (for fish that are not caught yet).
    setSilhouette(flag) {
      applySilhouette(THREE, root, flag, glow.group);
    },
    // How many triangles this model draws.
    getTriangleCount() {
      return countTriangles(root);
    },
    // Frees everything this model made.
    dispose() {
      glow.dispose();
      disposeObjectTree(root);
    },
  };
  if (isSilhouette) {
    model.setSilhouette(true);
  }
  return model;
}

// Wing-moth markings: small coloured dots on the big pectoral fins.
function addWingMarks(THREE, recipe, spec, groups) {
  const material = new THREE.MeshBasicMaterial({ color: recipe.wingMarks, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const paired = spec.paired[0];
  const rows = sampleRows(spec.profile, paired.along);
  const geometry = new THREE.CircleGeometry(0.03, 12);
  for (const sign of [1, -1]) {
    for (const unit of [[0.45, 0.22], [0.7, 0.35], [0.6, -0.1]]) {
      const mark = new THREE.Mesh(geometry, material);
      const localX = -paired.length * unit[0];
      const localY = paired.width * unit[1];
      const pivot = new THREE.Group();
      pivot.position.set(paired.along - 0.5, paired.level * rows[0], sign * rows[2] * 0.85);
      pivot.rotation.y = sign * paired.swing;
      pivot.rotation.z = paired.droop;
      mark.position.set(localX, localY, sign * 0.004);
      mark.scale.set(0.8, 0.8, 1);
      pivot.add(mark);
      groups.front.add(pivot);
    }
  }
}

// Builds the rim shells, halo sprite, point light and pillar for one fish.
function buildGlow(THREE, recipe, glowable, hasGlow, isToneMappedLater) {
  const group = new THREE.Group();
  group.name = "glow";
  if (!hasGlow) {
    return { group, setStrength() {}, dispose() {} };
  }
  const rarity = rarityById(recipe.rarity);
  const colour = rarity.glow;
  const rimMaterial = makeRimMaterial(THREE, colour);
  for (const source of glowable) {
    const shell = new THREE.Mesh(source.geometry, rimMaterial);
    shell.position.copy(source.position);
    shell.rotation.copy(source.rotation);
    shell.scale.copy(source.scale);
    shell.renderOrder = 3;
    source.parent.add(shell);
    shell.userData.isShell = true;
  }
  const haloTexture = makeHaloTexture(THREE);
  // The halo stands upright through the fish, so with depth testing the
  // bank in front of a landed fish cut its lower half off in a hard line.
  // It is additive and soft, so it is simply drawn over everything.
  const haloMaterial = new THREE.SpriteMaterial({ map: haloTexture, color: colour, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMaterial);
  halo.scale.set(1.7, 1.3, 1);
  halo.renderOrder = 2;
  group.add(halo);
  const light = new THREE.PointLight(colour, 0, 4, 0);
  light.position.set(0, 0.35, 0.3);
  group.add(light);
  let pillar = null;
  let pillarMaterial = null;
  if (recipe.rarity === "legendary" || recipe.rarity === "exotic") {
    pillar = makePillar(THREE, colour);
    pillarMaterial = pillar.material;
    group.add(pillar);
  }
  let pillarWeight = 0.7;
  if (recipe.rarity === "exotic") {
    pillarWeight = 1;
  }
  let haloWeight = 0.5;
  if (isToneMappedLater) {
    haloWeight = 0.18;
    pillarWeight = pillarWeight * 0.42;
  }
  return {
    group,
    // Sets the glow from 0 (off) to 1 (full): rim, halo, light and pillar.
    setStrength(strength) {
      rimMaterial.uniforms.strength.value = strength;
      haloMaterial.opacity = strength * haloWeight;
      light.intensity = strength * 1.4;
      if (pillarMaterial !== null) {
        pillarMaterial.uniforms.strength.value = strength * pillarWeight;
      }
    },
    // Frees the rim material (the rest goes with the fish's own dispose).
    dispose() {
      rimMaterial.dispose();
    },
  };
}

// Swaps every material for a flat near-black one (or puts the originals back).
function applySilhouette(THREE, root, isOn, glowGroup) {
  root.traverse((object) => {
    if (object.isMesh !== true) {
      return;
    }
    if (object.userData.isShell === true) {
      object.visible = !isOn;
      return;
    }
    if (isOn) {
      if (object.userData.originalMaterial === undefined) {
        object.userData.originalMaterial = object.material;
        object.material = new THREE.MeshBasicMaterial({ color: "#10161c", side: THREE.DoubleSide });
      }
    } else if (object.userData.originalMaterial !== undefined) {
      object.material.dispose();
      object.material = object.userData.originalMaterial;
      delete object.userData.originalMaterial;
    }
  });
  glowGroup.visible = !isOn;
}
