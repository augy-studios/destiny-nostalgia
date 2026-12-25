// Explore: what stands on, hangs from and is cut into the six sides of the
// Hexahedron's room. It was measured from a picture taken in a corner of the
// real room, looking along its diagonal. Only numbers: hexahedron-room.js
// builds it.
//
// A place on a side is written as two numbers from its middle: [x, z] for the
// floor and the ceiling, [z, y] for left and right, [x, y] for the front and
// the wall with the door. `out` is how far something reaches into the room.
// Lengths are in metres.
import { DOOR, FLOOR, TERRACE, TROUGH } from "./hexahedron-ground.js";

// The axis a side lies across, which end of it, and the two axes along it.
export const SIDES = {
  floor: { axis: 1, end: -1, along: [0, 2] },
  ceiling: { axis: 1, end: 1, along: [0, 2] },
  left: { axis: 0, end: -1, along: [2, 1] },
  right: { axis: 0, end: 1, along: [2, 1] },
  front: { axis: 2, end: -1, along: [0, 1] },
  door: { axis: 2, end: 1, along: [0, 1] },
};

// Holes in the sides. `deep` is how far they go in. `end` is what is at the
// bottom: "plaster", "water", "oily" or a light of its own as a colour. The
// doorway has no bottom.
export const HOLES = [
  { side: "door", first: [-DOOR.half, DOOR.half], second: [FLOOR, DOOR.top], deep: 0, end: "none" },
  { side: "door", first: [-2.7, 2.7], second: [6.2, 19], deep: 3.4, end: "plaster" },
  { side: "floor", first: TROUGH.x, second: TROUGH.z, deep: TROUGH.deep, end: "water" },
  { side: "ceiling", first: [-14, -7.8], second: [3.8, 9.6], deep: 2.4, end: [2.3, 2.7, 3.1] },
  { side: "ceiling", first: [-6.2, -1.8], second: [10.8, 14.2], deep: 2, end: [2.0, 2.4, 2.8] },
  { side: "ceiling", first: [-9.8, -5], second: [-10, -6.2], deep: 1.6, end: [1.5, 1.8, 2.2] },
  { side: "ceiling", first: [12.4, 18.4], second: [-20.6, -4.4], deep: 2.8, end: [2.4, 1.75, 1.95] },
  { side: "ceiling", first: [-2.7, 2.7], second: [-18, -5.4], deep: 3.2, end: "plaster" },
  { side: "front", first: [11.9, 16.2], second: [1.4, 13.6], deep: 4.6, end: [11, 6.4, 8] },
  { side: "front", first: [-9.4, -5.6], second: [-3.6, 8.6], deep: 4, end: [2.6, 0.5, 0.55] },
  { side: "front", first: [-8.4, 3], second: [13, 20.6], deep: 1.2, end: "plaster" },
  { side: "left", first: [-2.7, 2.7], second: [7.4, 19.4], deep: 3.4, end: "plaster" },
  { side: "left", first: [5.2, 8.6], second: [8.4, 12.2], deep: 1.8, end: [0.9, 0.5, 0.75] },
  { side: "right", first: [3.4, 16.4], second: [2.2, 15.2], deep: 3, end: "oily" },
  { side: "right", first: [-2.6, 2.6], second: [-20.4, -14.6], deep: 2.6, end: "plaster" },
];

// Boxes on the sides. `tip` covers the end that looks into the room with carved
// copper or pale plaster, `shade` is how pale the plaster is. `crest` puts
// copper on two more faces, `hasHole` a small square hole into the end.
export const BLOCKS = [
  // The floor: a raised terrace beside the door.
  { side: "floor", first: TERRACE.x, second: TERRACE.z, out: [-0.1, TERRACE.tall], shade: 0.95 },
  // The ceiling: long beams that hang down.
  { side: "ceiling", first: [-2.5, 0.3], second: [6.4, 9.2], out: [0, 8.4], shade: 0.5, tip: "copper" },
  { side: "ceiling", first: [-5.4, -3.4], second: [5.6, 7.6], out: [0, 16.2], shade: 0.45, tip: "pale" },
  { side: "ceiling", first: [9.2, 11.8], second: [-6, -3.4], out: [0, 9.4], shade: 0.5, tip: "copper" },
  { side: "ceiling", first: [12, 12.45], second: [-19, -18.55], out: [0, 8.6], shade: 0.35, tip: "pale" },
  { side: "ceiling", first: [-21, -14.6], second: [-20.6, -11], out: [0, 4.2], shade: 0.8 },
  { side: "ceiling", first: [13.6, 20.6], second: [6.4, 13.4], out: [0, 3.4], shade: 0.75 },
  // The left wall: one wide slab behind its target.
  { side: "left", first: [-14, 14.2], second: [-14.6, 6.2], out: [0, 0.28], shade: 0.92 },
  { side: "left", first: [-19.4, -9.6], second: [8.6, 18.4], out: [0, 3.2], shade: 0.85 },
  { side: "left", first: [12.4, 13.6], second: [12.2, 13.4], out: [0, 12.6], shade: 0.4, tip: "copper" },
  { side: "left", first: [-19.4, -17], second: [-6.4, -4], out: [0, 3.4], shade: 0.7, hasHole: true },
  { side: "left", first: [-6.8, -4.4], second: [14, 16.4], out: [0, 2.6], shade: 0.9, hasHole: true },
  // The front wall: quiet below, two lights above.
  { side: "front", first: [-12.4, -7.4], second: [-7.6, -4], out: [0, 3.6], shade: 0.35 },
  { side: "front", first: [0.6, 3], second: [8.8, 11], out: [0, 3.4], shade: 0.5, tip: "pale" },
  { side: "front", first: [8.8, 13], second: [-5.2, -2], out: [0, 3], shade: 0.4, tip: "copper" },
  { side: "front", first: [-19, -18], second: [12.4, 13.4], out: [0, 11.6], shade: 0.4, tip: "pale" },
  { side: "front", first: [-22, 22], second: [-21.1, -20.8], out: [0, 0.22], kind: "copper" },
  { side: "front", first: [-22, 22], second: [-20.6, -20.5], out: [0, 0.16], kind: "copper" },
  // The right wall: black shapes close to the corner where one comes in.
  { side: "right", first: [-14.6, -8.4], second: [-9.6, -2], out: [0, 4.2], shade: 0.32, hasHole: true },
  { side: "right", first: [-13.4, -8.4], second: [-13.8, -10.8], out: [0, 2.4], shade: 0.3 },
  { side: "right", first: [-20.4, -19.1], second: [8, 9.3], out: [0, 13], shade: 0.4, tip: "copper" },
  { side: "right", first: [14.4, 21], second: [-10, -3.6], out: [0, 3.8], shade: 0.4 },
  { side: "right", first: [-21, -17.6], second: [-3, 0.4], out: [0, 3.2], shade: 0.9, tip: "pale" },
  // The wall with the door: two dark boxes over it.
  { side: "door", first: [3.8, 9.6], second: [-10.4, -3.4], out: [0, 7.2], shade: 0.34, hasHole: true, crest: true },
  { side: "door", first: [-7, -3.4], second: [-14.4, -10.8], out: [0, 3.8], shade: 0.32, hasHole: true, crest: true },
  { side: "door", first: [-20.6, -12], second: [4.4, 13], out: [0, 3.6], shade: 0.85 },
  { side: "door", first: [13.6, 14.8], second: [13, 14.2], out: [0, 11.4], shade: 0.4, tip: "copper" },
  { side: "door", first: [-21.2, -13.4], second: [-17.6, -5], out: [0, 1.1], shade: 0.8 },
  { side: "door", first: [14.4, 18.8], second: [-22, -19.4], out: [0, 1.2], shade: 0.3, crest: true },
];

// Flights of steps. They climb along one of the side's two axes ("first" or
// "second"), towards its higher or lower end, from out[0] to out[1].
export const STAIRS = [
  { side: "floor", first: [TERRACE.x[1], TERRACE.foot], second: TERRACE.z, along: "first", isDown: true, out: [0, TERRACE.tall], count: TERRACE.steps, shade: 0.95 },
  { side: "ceiling", first: [-15.4, -8], second: [-1.2, 3], along: "second", isDown: false, out: [0.1, 1.5], count: 12, shade: 0.95 },
  { side: "ceiling", first: [3.4, 11], second: [13.6, 20], along: "second", isDown: true, out: [0.1, 1.9], count: 14, shade: 0.85 },
  { side: "left", first: [-4.6, 4.2], second: [-12.8, -9.8], along: "second", isDown: false, out: [0.3, 1.1], count: 9, shade: 0.95 },
  { side: "left", first: [8.8, 17.6], second: [13.8, 20.6], along: "second", isDown: true, out: [0.1, 2], count: 14, shade: 0.9 },
  { side: "right", first: [-20, -11], second: [-20.6, -15.2], along: "second", isDown: true, out: [0.1, 1.8], count: 13, shade: 0.9 },
  { side: "door", first: [4.6, 12.6], second: [14.8, 20.8], along: "second", isDown: false, out: [0.1, 1.8], count: 13, shade: 0.9 },
];

// A huge flight goes slantwise down the right wall: the edge it follows, as [z, y].
export const SLANT = { edge: [[-14, 20.4], [-8.6, 7.4], [-1.2, -5.5], [8.3, -13.2], [12.4, -17]], step: 0.78, wide: 5.2, wideBelow: 12, below: 1.2, out: 1.5, shade: 0.4 };

// Square pillars on the floor with a belt of copper: where, how wide and tall,
// how high their belt is and how pale they are.
export const PILLARS = [
  { at: [0.6, 12.5], wide: 1.5, top: -15.2, belt: -20, shade: 0.95 },
  { at: [5.3, 13], wide: 1.45, top: -19.3, belt: -20.2, shade: 0.2 },
  { at: [11.2, 11.2], wide: 1.6, top: -18.6, belt: -19.55, shade: 0.24 },
  { at: [13.6, 4.2], wide: 1.6, top: -19, belt: -19.9, shade: 0.42 },
  { at: [-10.6, -6.8], wide: 1.8, top: -13.4, belt: -20.2, shade: 0.9 },
  { at: [-13.2, 10.8], wide: 2, top: -13.2, belt: -20.2, shade: 0.9 },
];

// The round targets: how far each stands out and how bright its rings are.
export const DISC_RADIUS = 4.2;
export const DISCS = [
  { side: "ceiling", out: 1.3, glow: 1 },
  { side: "right", out: 2.6, glow: 0.24 },
  { side: "left", out: 0.7, glow: 0.018 },
  { side: "front", out: 0.5, glow: 0.012 },
  { side: "door", out: 0.9, glow: 0.06 },
  { side: "floor", out: 0.22, glow: 0.12 },
];

// The way to each of the two lights, and the openings it falls through: [left,
// right, low, high] on a sheet across its way. The first is pink, the other blue.
export const LIGHTS = [
  { way: [0.655, 0.604, -0.453], openings: [[-29, -22.3, -16, 6], [-29, -15.6, 5, 18.5], [-12.3, -3.4, -16, -1.4], [1.4, 9.2, -2.4, 6.2], [2.4, 7.6, 14.6, 20.6], [16.6, 23, 6, 16]] },
  { way: [-0.621, -0.752, -0.22], openings: [[-4.4, 12.4, 10.6, 24], [-14.4, -3.6, -19.6, -7.6], [-9, 1.4, -29, -24.4], [-27, -18.4, -13.4, -4], [5.6, 11, -27.6, -20.6], [18, 28, 8.4, 16]] },
];

// Low rubble along broken edges: from, to, how many stones and how big.
export const RUBBLE = [
  { from: [-13.2, -17.4, 20.9], to: [-13.2, -5.4, 20.9], count: 26, size: 0.62 },
  { from: [-21, -4.9, 20.9], to: [-13.4, -4.9, 20.9], count: 14, size: 0.55 },
  { from: [-0.4, -21.7, 11], to: [2.4, -21.7, 11.2], count: 9, size: 0.3 },
  { from: [12, -21.8, 3], to: [15.4, -21.8, 3.4], count: 8, size: 0.28 },
  { from: [9.6, -21.8, 9.8], to: [13, -21.8, 10], count: 8, size: 0.26 },
  { from: [18.8, -21.4, 18], to: [8, -21.4, 20.6], count: 12, size: 0.16 },
];
