// Explore: the light of each room of Clarity Control and the Morning Star, for
// atraks-shades.js. The lamps of a room are listed by weight: on a slow device
// only the first five count. The first one casts the shadows.
import { CAVE, CONTROL, DECK, HALL, LAB, SHAFT, SIDE, WING } from "./atraks-plan.js";

// A lamp between two places, or at one. `aim` and `cone` narrow it to a beam: the
// way it points, and the cosine of the widest angle that still gets light.
function lamp(from, to, reach, light, aim = [0, -1, 0], cone = -2) {
  const long = Math.hypot(...aim);
  return { from, to, reach, light, aim: aim.map((value) => { return value / long; }), cone };
}

function zone(parts) {
  return { sunWay: [0, 1, 0], sunLight: [0, 0, 0], shadow: null, ...parts };
}

// A lamp mirrored to the west, for the rooms that are mirror images.
function mirrored({ from, to, reach, light, aim, cone }) {
  return { from: [-from[0], from[1], from[2]], to: [-to[0], to[1], to[2]], reach, light, aim: [-aim[0], aim[1], aim[2]], cone };
}

const TEAL = [0.54, 0.96, 1.02];

function teal(share) {
  return TEAL.map((value) => { return value * share; });
}

export const ZONES = {
  hall: zone({
    room: [[HALL.west, 0, HALL.north], [HALL.east, HALL.ceiling, HALL.south]],
    lamps: [
      lamp([6, 8.3, 7.5], [6, 8.3, 7.5], 34, teal(13), [-0.42, -0.66, -0.76], 0.62),
      lamp([-7, 6.4, -12.6], [7, 6.4, -12.6], 11, teal(1.05)),
      lamp([-9, 7.4, 3], [9, 7.4, 3], 15, teal(0.5)),
      lamp([11.6, 2.6, -8], [11.6, 2.6, 0.4], 4.5, [0.4, 0.1, 0.09]),
      lamp([-11.6, 2.6, -8], [-11.6, 2.6, 0.4], 4.5, [0.16, 0.17, 0.1]),
      lamp([1.5, 1.7, -7], [1.5, 1.7, -7], 6, [0.5, 0.4, 1.7]),
    ],
    shadow: { at: [6, 9.6, 9.5], target: [-1.6, 0, -6], width: 82 },
    above: [0.042, 0.08, 0.088],
    below: [0.038, 0.066, 0.072],
    air: [0.07, 0.135, 0.145],
    density: 0.0095,
  }),
  lab: zone({
    room: [[LAB.west, LAB.floor, LAB.north], [LAB.east, LAB.ceiling, LAB.south]],
    lamps: [
      lamp([-1.5, 6.6, 9], [-1.5, 6.6, 9], 22, teal(9), [0.1, -1, 0.35], 0.3),
      lamp([0, 0.6, 12.2], [0, 0.6, 12.2], 11, [1.8, 3.6, 4.4]),
      lamp([-9, 5, 18], [9, 5, 18], 16, teal(1.5)),
      lamp([-10, 1.4, 7], [-10, 1.4, 7], 10, teal(2.4)),
      lamp([10, 1.4, 8], [10, 1.4, 8], 10, teal(2)),
      lamp([4.5, -1.7, 16], [4.5, -1.7, 16], 7, [2.6, 1.2, 0.3]),
    ],
    shadow: { at: [-2, 7.4, 7.4], target: [0.4, -2.4, 14], width: 100 },
    above: [0.075, 0.2, 0.21],
    below: [0.05, 0.13, 0.135],
    air: [0.085, 0.25, 0.265],
    density: 0.042,
  }),
  control: zone({
    room: [[CONTROL.west, 0, CONTROL.north], [CONTROL.east, CONTROL.ceiling, CONTROL.south]],
    lamps: [
      lamp([-6, 4.6, 20.6], [6, 4.6, 20.6], 15, teal(1.9)),
      lamp([-5, 4.5, 27], [5, 4.5, 27], 9, teal(0.8)),
      lamp([-8.4, 0.5, 23], [-8.4, 0.5, 30], 6, teal(1)),
      lamp([8.4, 0.5, 23], [8.4, 0.5, 30], 6, teal(1)),
      lamp([0, 3, 38], [0, 3, 38], 9, [1.5, 0.5, 0.5]),
    ],
    above: [0.06, 0.15, 0.158],
    below: [0.05, 0.125, 0.13],
    air: [0.1, 0.21, 0.225],
    density: 0.024,
  }),
  cave: zone({
    room: [[CAVE.x - CAVE.across, -9, DECK.north - 0.5], [CAVE.x + CAVE.across, CAVE.y + CAVE.up + 3, CAVE.z + CAVE.along + 3]],
    lamps: [
      lamp([0, 11.5, 47], [0, 11.5, 47], 30, [6, 6.4, 5.8], [0.06, -0.8, 0.62], 0.7),
      lamp([0, -3.1, 57], [0, -3.1, 57], 13, [1.5, 0.34, 0.27]),
      lamp([-1.6, 3.4, 63], [1.6, 5, 63], 12, [0.5, 0.22, 0.22]),
      lamp([1.5, 3.2, 60.6], [5, 3.2, 60], 8, [3.4, 3.2, 3]),
      lamp([17, 6, 50], [17, 6, 58], 19, [2.8, 3.1, 2.6]),
      lamp([-17, 6, 50], [-17, 6, 58], 19, [2.8, 3, 2.4]),
      lamp([-12, 3, 40.4], [12, 3, 40.4], 13, [0.4, 0.95, 0.98]),
      lamp([-5.4, -1.6, 65.6], [-5.4, -1.6, 65.6], 8, [3.4, 1.7, 0.45]),
      lamp([-14.6, 1.2, 52], [-14.6, 1.2, 52], 6, [1.6, 0.9, 0.3]),
    ],
    shadow: { at: [0, 13.4, 44.6], target: [0.5, -2, 58], width: 74, near: 5 },
    above: [0.13, 0.15, 0.148],
    below: [0.115, 0.1, 0.095],
    air: [0.085, 0.082, 0.074],
    density: 0.02,
  }),
  shaft: zone({
    room: [[SHAFT.west, SHAFT.floor, SHAFT.north], [SHAFT.east, SHAFT.top, SHAFT.south]],
    lamps: [
      lamp([30, 27, 43], [38, 27, 43], 32, teal(3.6)),
      lamp([28, 9, 53], [40, 9, 53], 13, teal(1.7)),
      lamp([34, 6.6, 47], [34, 6.6, 47], 8, [2.4, 0.3, 0.2]),
      lamp([28, -1, 41], [40, -1, 41], 13, teal(1.5)),
      lamp([28, 17, 41], [40, 17, 41], 13, teal(1.6)),
    ],
    above: [0.055, 0.17, 0.185],
    below: [0.04, 0.12, 0.13],
    air: [0.085, 0.25, 0.28],
    density: 0.058,
  }),
  red: zone({
    room: [[SIDE.inner, SIDE.pit, SIDE.north], [SIDE.outer, SIDE.ceiling, SIDE.south]],
    lamps: [
      lamp([28.6, 8, -8], [28.6, 8, -8], 32, [7, 2.9, 2.3], [-0.2, -1, 0.04], 0.2),
      lamp([30.4, 7.9, -24], [30.4, 7.9, 6], 13, [1, 0.5, 0.42]),
      lamp([34.6, 2.3, -15.6], [34.6, 2.3, 1], 7, [1.5, 1.5, 1.9]),
      lamp([15, 6.8, -20], [15, 6.8, 6], 10, [0.4, 0.2, 0.19]),
      lamp([22, 5, -25], [28, 5, -25], 12, [1.8, 0.6, 0.55]),
      lamp([33.6, 1.5, -10.2], [33.6, 1.5, -10.2], 5, [4, 2.2, 0.5]),
      lamp([13.4, 2.2, -8], [13.4, 2.2, 0], 6, [0.16, 0.42, 0.45]),
      lamp([24, -1.6, -3], [24, -1.6, -3], 8, [0.8, 0.12, 0.1]),
    ],
    shadow: { at: [29.4, 12.5, -7], target: [23, -2, -7.6], width: 86, near: 5.2 },
    above: [0.075, 0.034, 0.03],
    below: [0.07, 0.02, 0.017],
    air: [0.33, 0.075, 0.056],
    density: 0.0155,
  }),
  yellow: zone({
    room: [[-SIDE.outer, SIDE.pit, SIDE.north], [-SIDE.inner, SIDE.ceiling, SIDE.south]],
    lamps: [
      lamp([-22, 7.6, -21], [-22, 7.6, -21], 38, teal(8), [0.05, -0.62, 0.8], 0.25),
      lamp([-30.4, 7.9, -24], [-30.4, 7.9, 6], 12, [0.95, 1.05, 1]),
      lamp([-15, 6.4, -14], [-15, 6.4, -14], 15, [2.2, 4, 4.2]),
      mirrored(lamp([34.6, 2.3, -15.6], [34.6, 2.3, 1], 7, [1.3, 1.4, 1.4])),
      lamp([-20, 4.6, -25], [-28, 4.6, -25], 13, teal(2)),
      lamp([-28.6, -0.7, 2.2], [-28.6, -0.7, 2.2], 5, [1.5, 1.25, 1.1]),
      lamp([-13.4, 2.2, -8], [-13.4, 2.2, 0], 7, teal(0.9)),
      lamp([-24, -1, -12], [-24, -1, -12], 9, teal(1.4)),
      lamp([-22.4, 0.6, 1.2], [-22.4, 0.6, 1.2], 5, [2.4, 2.1, 1.8]),
    ],
    shadow: { at: [-22.4, 9.4, -24.4], target: [-24, -2.4, -2], width: 78 },
    above: [0.05, 0.083, 0.086],
    below: [0.045, 0.062, 0.062],
    air: [0.07, 0.125, 0.132],
    density: 0.016,
  }),
  ice: zone({
    room: [[-900, -900, -900], [900, 900, 900]],
    lamps: [
      lamp([0, 4, -10], [0, 4, -10], 40, [0.8, 1.7, 1.8]),
      lamp([-28, 2, -8], [-28, 2, -8], 30, [1.5, 1.4, 0.6]),
      lamp([28, 2, -8], [28, 2, -8], 30, [2, 0.5, 0.45]),
      lamp([0, 2, 57], [0, 2, 57], 34, [1, 0.5, 0.7]),
      lamp([-96, 24, -120], [-96, 24, -120], 120, [30, 14, 4]),
    ],
    sunWay: [-0.5, 0.42, -0.6],
    sunLight: [0.62, 0.52, 0.62],
    above: [0.12, 0.17, 0.27],
    below: [0.06, 0.08, 0.13],
    air: [0.05, 0.062, 0.11],
    density: 0.0024,
  }),
  station: zone({
    room: [[-WING.inner, 0, -29], [WING.inner, 15.6, 24]],
    lamps: [
      lamp([-1, 14.6, 9], [-1, 14.6, 9], 46, [9, 9.8, 13.4], [0.12, -0.93, -0.5], 0.36),
      lamp([-8, 9.4, 21], [8, 9.4, 21], 13, [2.6, 2.4, 2.8]),
      lamp([-9, 3.4, 8], [9, 3.4, 8], 18, [1.35, 1.3, 1.7]),
      lamp([-13, 9.3, -18], [-5, 13.9, -27], 15, [2.6, 2.8, 3.6]),
      lamp([13, 9.3, -18], [5, 13.9, -27], 15, [2.6, 2.8, 3.6]),
      lamp([-19.4, 2.6, -7], [-19.4, 2.6, -7], 12, [2.1, 1.7, 1.85]),
      lamp([19.4, 2.6, -7], [19.4, 2.6, -7], 12, [2.1, 1.7, 1.85]),
      lamp([0, 8, -34], [0, 8, -34], 26, [2.2, 2.2, 2.6]),
      lamp([0, 6.4, 0], [0, 6.4, 0], 7, [1.1, 1.1, 1.5]),
      lamp([-17.6, 9, -16], [-17.6, 9, 9], 5, [0.9, 0.55, 0.6]),
      lamp([17.6, 9, -16], [17.6, 9, 9], 5, [0.9, 0.55, 0.6]),
    ],
    shadow: { at: [-1, 21, 13], target: [0, 0, -2], width: 84, near: 8.4 },
    above: [0.085, 0.088, 0.128],
    below: [0.082, 0.07, 0.096],
    air: [0.026, 0.028, 0.05],
    density: 0.008,
  }),
  wingEast: zone({
    room: [[WING.inner - 0.5, 0, WING.north - 2], [WING.outer, 10.4, 21]],
    lamps: [
      lamp([24, 9.8, -16], [24, 9.8, 10], 17, [0.75, 0.52, 0.58]),
      lamp([28.4, 7.6, -16], [28.4, 7.6, 10], 6, [0.25, 0.18, 0.2]),
      lamp([23.5, 8.2, 20.4], [23.5, 8.2, 20.4], 11, [1.7, 1.6, 1.9]),
      lamp([21, 2.8, -7], [21, 2.8, -7], 12, [2, 1.65, 1.75]),
      lamp([27.4, 6.4, -3.4], [27.4, 6.4, -3.4], 5, [1.6, 1.1, 0.4]),
      lamp([18, 7, -20], [18, 7, -20], 14, [1.2, 1.3, 2]),
    ],
    above: [0.058, 0.046, 0.056],
    below: [0.055, 0.026, 0.03],
    air: [0.07, 0.03, 0.036],
    density: 0.006,
  }),
  outside: zone({
    room: [[-900, -900, -900], [900, 900, 900]],
    lamps: [
      lamp([0, 26, 10], [0, 26, 10], 50, [2, 2.2, 3]),
    ],
    sunWay: [0.62, 0.5, -0.35],
    sunLight: [2.5, 2.25, 1.95],
    above: [0.034, 0.04, 0.066],
    below: [0.09, 0.088, 0.105],
    air: [0, 0, 0],
    density: 0,
  }),
};
ZONES.wingWest = { ...ZONES.wingEast, lamps: ZONES.wingEast.lamps.map(mirrored), room: [[-WING.outer, 0, WING.north - 2], [0.5 - WING.inner, 10.4, 21]] };
