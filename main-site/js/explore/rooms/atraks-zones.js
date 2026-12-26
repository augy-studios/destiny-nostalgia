// Explore: the light of each room of Clarity Control and the Morning Star, for
// atraks-shades.js. The lamps of a room are listed by weight: on a slow device
// only the first five count, or the five of a list of its own, `fewLamps`, where the
// first five would leave a side of the room dark. The first one casts the shadows.
import { CAVE, CONTROL, DECK, ENTRY, HALL, LAB, LEDGE, LEDGE_SOUTH, ROOF, SHAFT, SIDE, UPPER, WINDOW, WING } from "./atraks-plan.js";

// A lamp between two places, or at one. `aim` and `cone` narrow it to a beam: the
// way it points, and the cosine of the widest angle that still gets light.
export function lamp(from, to, reach, light, aim = [0, -1, 0], cone = -2) {
  const long = Math.hypot(...aim);
  return { from, to, reach, light, aim: aim.map((value) => { return value / long; }), cone };
}

// A zone with what most of them leave out.
export function zone(parts) {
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
      lamp([6, 8.3, 7.5], [6, 8.3, 7.5], 34, [8.8, 11, 11.6], [-0.42, -0.66, -0.76], 0.62),
      lamp([-7, 6.4, -12.6], [7, 6.4, -12.6], 11, teal(0.9)),
      lamp([-9, 7.4, 3], [9, 7.4, 3], 15, teal(0.42)),
      lamp([11.6, 2.6, -8], [11.6, 2.6, 0.4], 5, [0.75, 0.12, 0.09]),
      lamp([-11.6, 2.6, -8], [-11.6, 2.6, 0.4], 5, [0.34, 0.3, 0.06]),
      lamp([1.5, 1.7, -7], [1.5, 1.7, -7], 6, [0.45, 0.36, 1.5]),
    ],
    shadow: { at: [6, 9.6, 9.5], target: [-1.6, 0, -6], width: 82 },
    above: [0.027, 0.052, 0.057],
    below: [0.024, 0.043, 0.047],
    air: [0.062, 0.125, 0.135],
    density: 0.012,
  }),
  lab: zone({
    room: [[LAB.west, LAB.floor, LAB.north], [LAB.east, LAB.ceiling, LAB.south]],
    lamps: [
      lamp([-1.5, 7, 6.4], [-1.5, 7, 6.4], 24, teal(9), [0.1, -0.86, 0.66], 0.34),
      lamp([0, 1.4, 12.2], [0, 1.4, 12.2], 11, [1.4, 3, 3.6]),
      lamp([-9, 6.2, 5.6], [9, 6.2, 5.6], 13, teal(1.7)),
      lamp([-11, 1.6, 10], [-11, 1.6, 16], 5, [0.3, 0.3, 0.2]),
      lamp([11, 1.6, 10], [11, 1.6, 16], 5, [0.8, 0.2, 0.15]),
      lamp([4.5, -1.7, 16], [4.5, -1.7, 16], 7, [2.6, 1.2, 0.3]),
    ],
    shadow: { at: [-2, 8.4, 4.4], target: [0.4, -2.4, 15], width: 104 },
    above: [0.034, 0.088, 0.094],
    below: [0.03, 0.066, 0.068],
    air: [0.07, 0.19, 0.2],
    density: 0.021,
  }),
  control: zone({
    room: [[CONTROL.west, 0, CONTROL.north], [CONTROL.east, CONTROL.ceiling, CONTROL.south]],
    lamps: [
      lamp([-6, 4.6, 20.6], [6, 4.6, 20.6], 15, teal(2)),
      lamp([-5, 4.5, 27], [5, 4.5, 27], 9, teal(0.75)),
      lamp([-8.6, 1.4, 22], [-8.6, 1.4, 29], 4, [0.3, 0.3, 0.12]),
      lamp([8.6, 1.4, 22], [8.6, 1.4, 29], 4, [0.4, 0.12, 0.09]),
    ],
    above: [0.05, 0.125, 0.132],
    below: [0.036, 0.09, 0.094],
    air: [0.1, 0.225, 0.24],
    density: 0.026,
  }),
  entry: zone({
    room: [[ENTRY.west, 0, ENTRY.north], [ENTRY.east, ENTRY.ceiling, ENTRY.south]],
    lamps: [
      lamp([-6, 3.4, 31], [6, 3.4, 31], 9, teal(1.5)),
      lamp([-6, 4.6, 38], [6, 4.6, 38], 8, [1, 0.5, 0.2]),
      lamp([-8, 1.6, 34], [-8, 1.6, 38], 4, [0.8, 0.36, 0.12]),
      lamp([8, 1.6, 34], [8, 1.6, 38], 4, [0.8, 0.36, 0.12]),
    ],
    above: [0.022, 0.026, 0.026],
    below: [0.02, 0.014, 0.01],
    air: [0.02, 0.034, 0.036],
    density: 0.008,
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
    // On a slow device: the light from above, the wall at the deck (that lamp
    // turns its back on the statue, which would shine), the statue's red.
    fewLamps: [
      lamp([0, 11.5, 47], [0, 11.5, 47], 30, [6, 6.4, 5.8], [0.06, -0.8, 0.62], 0.7),
      lamp([-13, 3.2, 41], [13, 3.2, 41], 14, [0.62, 1.3, 1.34], [0, -0.3, -1], -0.45),
      lamp([0, -3.1, 57], [0, -3.1, 57], 13, [1.5, 0.34, 0.27]),
      lamp([1.5, 3.2, 60.6], [5, 3.2, 60], 8, [3.4, 3.2, 3]),
      lamp([17, 6, 50], [17, 6, 58], 19, [2.8, 3.1, 2.6]),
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
      lamp([26.4, 8.3, 4], [26.4, 8.3, 4], 34, [8, 3.9, 3.7], [0.02, -1, 0.1], 0.2),
      lamp([30.4, 7.6, -13], [30.4, 7.6, 16], 11, [1.1, 0.34, 0.26]),
      lamp([37.4, 2.6, -7.2], [37.4, 2.6, 18.4], 7, [1.1, 1.05, 1.9]),
      lamp([22, 5.6, 30], [27, 5.6, 30], 13, [1.7, 0.4, 0.3]),
      lamp([20.6, 4.8, -13], [20.6, 4.8, 21], 11, [1.25, 0.72, 0.72]),
      lamp([20, 5.4, -14.6], [30, 5.4, -14.6], 10, [1.5, 0.42, 0.34]),
      lamp([33.4, 1.5, 0.6], [33.4, 1.5, 0.6], 5, [4, 2, 0.4]),
      lamp([13.4, 2.2, -8], [13.4, 2.2, 0], 6, [0.2, 0.6, 0.64]),
      lamp([13, 1.6, 7], [13, 1.6, 28], 6, [0.55, 0.62, 0.64]),
      lamp([24, -1.4, 9], [24, -1.4, 9], 8, [0.6, 0.12, 0.1]),
    ],
    fewLamps: [
      lamp([26.4, 8.3, 4], [26.4, 8.3, 4], 34, [8, 3.9, 3.7], [0.02, -1, 0.1], 0.2),
      lamp([28.6, 6.2, -14], [30.6, 7.6, 16], 12, [1.4, 0.44, 0.34]),
      lamp([37.4, 2.6, -7.2], [37.4, 2.6, 18.4], 7, [1.1, 1.05, 1.9]),
      lamp([20.6, 4.4, 21.6], [30, 4, 33], 16, [2.2, 0.7, 0.55]),
      // Under the hood, all along the wall to the hall and the laboratory.
      lamp([14.6, 2.3, -12], [14.6, 2.3, 28], 8, [0.72, 0.62, 0.62]),
    ],
    shadow: { at: [29.4, 14, 2.4], target: [23.4, -2, 9], width: 104, near: 5.4 },
    above: [0.036, 0.017, 0.016],
    below: [0.034, 0.011, 0.0095],
    air: [0.15, 0.024, 0.016],
    density: 0.012,
  }),
  yellow: zone({
    room: [[-SIDE.outer, SIDE.pit, SIDE.north], [-SIDE.inner, SIDE.ceiling, SIDE.south]],
    lamps: [
      lamp([-23, 6.4, -14.4], [-23, 6.4, -14.4], 44, [5.6, 7, 6.6], [-0.08, -0.42, 0.9], 0.3),
      lamp([-28.4, 7.5, -11], [-28.4, 7.5, 14], 14, [3, 2.8, 2.6]),
      lamp([-18, 4.4, -14], [-28, 4.4, -14], 11, teal(1.5)),
      lamp([-25, 2.2, 9], [-25, 2.2, 9], 6.5, [3.2, 0.6, 0.2]),
      lamp([-20, 4.6, 19.4], [-29, 3.6, 22], 13, [2.3, 1.95, 2.1]),
      mirrored(lamp([37.4, 2.6, -7.2], [37.4, 2.6, 18.4], 7, [1.2, 1.15, 1.7])),
      lamp([-13, 1.6, 6], [-13, 1.6, 28], 6, teal(0.85)),
      lamp([-9.8, -1, 5], [-9.8, -1, 15], 6.5, [0.62, 0.6, 0.42]),
      lamp([-28, -0.9, 12.4], [-28, -0.9, 12.4], 6, [2, 1.7, 1.9]),
      lamp([-20, -0.8, 4], [-20, -0.8, 15], 7, [0.62, 0.5, 0.72]),
      lamp([-20, 2.6, 23.6], [-20, 2.6, 23.6], 5, [1.6, 1.2, 1.1]),
    ],
    fewLamps: [
      lamp([-23, 6.4, -14.4], [-23, 6.4, -14.4], 44, [5.6, 7, 6.6], [-0.08, -0.42, 0.9], 0.3),
      lamp([-28.4, 7.5, -11], [-28.4, 7.5, 14], 14, [3, 2.8, 2.6]),
      lamp([-18, 4.4, -14], [-28, 4.4, -14], 11, teal(1.5)),
      lamp([-20, 4.6, 19.4], [-29, 3.6, 22], 13, [2.3, 1.95, 2.1]),
      // Under the hood, along the wall to the laboratory; it reaches the catwalk too.
      lamp([-14.4, 2.1, 4], [-14.4, 2.1, 28], 8, teal(0.95)),
    ],
    shadow: { at: [-22, 6.8, -16.6], target: [-24.6, -2, 14], width: 86 },
    above: [0.036, 0.046, 0.044],
    below: [0.034, 0.036, 0.03],
    air: [0.05, 0.1, 0.104],
    density: 0.012,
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
    room: [[-WING.inner, 0, WINDOW.z], [WING.inner, ROOF, LEDGE_SOUTH]],
    lamps: [
      lamp([-1, 22, 17], [-1, 22, 17], 66, [11.5, 12.4, 17], [0.1, -0.9, -0.55], 0.5),
      lamp([-7, LEDGE + 4, 34], [7, LEDGE + 4, 34], 11, [0.9, 0.84, 1.08]),
      lamp([-9, 5, 11], [9, 5, 11], 25, [0.9, 0.9, 1.25]),
      // In the chamber of the open airlock.
      lamp([24.6, 2.5, -7], [30, 2.5, -7], 5.5, [0.5, 0.2, 0.15]),
      lamp([-15, 14.6, -21], [-9, 19.6, -25], 19, [1.9, 2.1, 3]),
      lamp([15, 14.6, -21], [9, 19.6, -25], 19, [1.9, 2.1, 3]),
      lamp([0, 12, -33], [0, 12, -33], 36, [2, 2.1, 2.7]),
      lamp([-19.4, 3.6, -8], [-19.4, 3.6, 5], 10, [1.2, 0.94, 1]),
      lamp([19.2, 3.6, 3], [19.2, 3.6, -5], 9, [1.15, 0.84, 0.9]),
      lamp([-7, 4.6, 27], [7, 4.6, 27], 13, [1.6, 1.05, 1.2]),
      lamp([-17.6, 13.6, -22], [-17.6, 13.6, 9], 8, [1.2, 0.74, 0.8]),
      lamp([17.6, 13.6, -22], [17.6, 13.6, 9], 8, [1.2, 0.74, 0.8]),
      lamp([-12, 12.6, 17], [-12, 12.6, 31], 12, [3.6, 2.4, 2.9]),
      lamp([12, 12.6, 17], [12, 12.6, 31], 12, [3.6, 2.4, 2.9]),
    ],
    shadow: { at: [-1, 29, 24], target: [0, 0, -1], width: 84, near: 8 },
    above: [0.06, 0.063, 0.092],
    below: [0.058, 0.05, 0.068],
    air: [0.026, 0.028, 0.05],
    density: 0.0062,
  }),
  wingEast: zone({
    room: [[WING.inner - 0.5, 0, WING.north - 1], [WING.outer, UPPER + WING.ceiling, LEDGE_SOUTH]],
    lamps: [
      lamp([24, UPPER + 7.6, -16], [24, UPPER + 7.6, 6], 19, [0.44, 0.34, 0.52]),
      // Small warm pools: at both airlocks, under a scanner and before the pods.
      lamp([28.6, UPPER + 3.2, -18.5], [28.6, UPPER + 3.2, -18.5], 6.5, [3.4, 2.2, 2.1]),
      lamp([28.6, UPPER + 3.2, -7], [28.6, UPPER + 3.2, -7], 6.5, [3.4, 2.2, 2.1]),
      lamp([26.6, UPPER + 1.5, -1.2], [26.6, UPPER + 1.5, -1.2], 5.5, [4, 2.8, 0.8]),
      lamp([20.4, UPPER + 7.4, 15], [20.4, UPPER + 7.4, 35], 13, [0.7, 0.56, 0.78]),
      lamp([19, UPPER + 5, -30], [27, UPPER + 5, -30], 18, [1, 1.05, 1.7]),
      lamp([22, UPPER + 6, 8.6], [22, UPPER + 6, 8.6], 8, [1.7, 1, 1.15]),
      lamp([32.4, UPPER + 2.5, -18.5], [38.6, UPPER + 2.5, -18.5], 6, [1.5, 1.2, 0.95]),
      lamp([26.4, UPPER + 1.5, -13], [26.4, UPPER + 1.5, -13], 5, [3, 2.1, 0.6]),
    ],
    above: [0.034, 0.028, 0.046],
    below: [0.03, 0.017, 0.026],
    air: [0.042, 0.02, 0.036],
    density: 0.005,
  }),
  outside: zone({
    room: [[-900, -900, -900], [900, 900, 900]],
    lamps: [
      lamp([0, 34, 10], [0, 34, 10], 56, [2, 2.2, 3]),
    ],
    sunWay: [0.62, 0.5, -0.35],
    sunLight: [2.5, 2.25, 1.95],
    above: [0.034, 0.04, 0.066],
    below: [0.09, 0.088, 0.105],
    air: [0, 0, 0],
    density: 0,
  }),
};
ZONES.wingWest = { ...ZONES.wingEast, lamps: ZONES.wingEast.lamps.map(mirrored), room: [[-WING.outer, 0, WING.north - 1], [0.5 - WING.inner, UPPER + WING.ceiling, LEDGE_SOUTH]] };
