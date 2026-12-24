// Where you stand and look in every place of Reestablish Power's town, where its foes and pools are, and
// the way the view goes from one place to the next. Most views are those of the real pictures; the
// numbers in brackets say which.

import { BOXES, CRAWLSPACE, EDGE, HATCH, LAB, LEFT_FAR_ROOF, LEFT_HALL, LEFT_ROOF, LOW_ROOM, RAVINE, RIGHT_FAR_ROOF, RIGHT_HALL, RIGHT_ROOF, SPIRE_END, STREET, TOP_ROOM, TUNNEL } from "../games/reestablish-power-map.js";

// By place: from (the eye), to (what it looks at), foe (where a Minotaur stands), pool, zone (whose
// air is round you) and light (how much the eye opens up in the dark).
export const VIEWS = {
  [EDGE]: { from: [1.4, 1.8, 62], to: [-6, 10.6, 0], foe: [-2.4, 0, 52], zone: "outside", light: 1 },
  [STREET]: { from: [1, 1.8, 43], to: [-14.4, 3.7, 27.4], foe: [-3.6, 0, 30.5], zone: "outside", light: 1 },
  [HATCH]: { from: [4.4, 3.1, 11.4], to: [-1.3, 1.7, -2.4], foe: [-9.8, 0, 4], zone: "outside", light: 1 },
  [SPIRE_END]: { from: [13.6, 1.9, -20], to: [19.2, 3.9, -8], foe: [9.4, 0, -10.4], zone: "outside", light: 1.15 },
  [LEFT_HALL]: { from: [-23.8, 1.8, 24], to: [-18.2, 2, 37.5], foe: [-22.6, 0.06, 33], zone: "hall", light: 1.2 },
  [TUNNEL]: { from: [-30.4, 1.75, 12.9], to: [-20, 1.75, 6.9], foe: [-25.4, 0.06, 9.6], zone: "tunnel", light: 1.3 },
  [RAVINE]: { from: [-45.6, 2.2, 14.6], to: [-60, 5.2, 8], foe: [-52.4, 0.2, 7.2], zone: "ravine", light: 1.35 },
  [LEFT_ROOF]: { from: [-17.2, 8.9, 43.2], to: [-22.2, 8.7, 33], foe: [-17.4, 7, 34.2], zone: "outside", light: 1 },
  [LOW_ROOM]: { from: [-20.3, 8.75, 57.4], to: [-20.45, 9.1, 66], foe: [-20.4, 7, 63.4], zone: "small", light: 1.4 },
  [LEFT_FAR_ROOF]: { from: [-13.5, 9, 2.8], to: [-20.4, 9.2, -2.3], foe: [-18, 7, -4], zone: "outside", light: 1.1 },
  [TOP_ROOM]: { from: [-24.6, 8.9, 5.5], to: [-23.9, 8.8, 16], foe: [-23, 7, 13], zone: "top", light: 1.35 },
  [RIGHT_HALL]: { from: [18.9, 2.1, 30.4], to: [26.4, 1.5, 40], foe: [24.6, 0.06, 32.6], zone: "right", light: 1.25 },
  [CRAWLSPACE]: { from: [22.1, -3.2, 39.4], to: [24.3, -3.2, 47], foe: [22.6, -5, 43.5], zone: "crawl", light: 1.35 },
  [BOXES]: { from: [15.9, 1.8, 16.8], to: [17, 2.7, 25], foe: [15.9, 0, 22.6], zone: "outside", light: 1.25 },
  [RIGHT_ROOF]: { from: [19.3, 8.9, 34.4], to: [20.9, 9.1, 44], foe: [24.6, 7, 40.6], zone: "outside", light: 1.15 },
  [RIGHT_FAR_ROOF]: { from: [18.6, 9, 2.2], to: [22.6, 8.7, 10], foe: [20.8, 7, 6], zone: "outside", light: 1.25 },
  [LAB]: { from: [21.7, 8.9, 4.6], to: [23.9, 8.9, 16], foe: [24.4, 7, 13], zone: "lab", light: 1.35 },
};

// Better places to look at a node from, by place and node.
export const NODE_VIEWS = {
  [STREET]: { 2: { from: [-6.4, 1.7, 33.4], to: [-12.2, 4, 29.6] } },
  [HATCH]: {
    5: { from: [0.4, 3.4, 4.4], to: [-1.6, 0.6, -1.6] },
    9: { from: [0.4, 3.4, 4.4], to: [-1.6, 0.6, -1.4] },
    13: { from: [-0.4, 3.4, 4.4], to: [1.6, 0.6, -1.6] },
    19: { from: [-0.4, 3.4, 4.4], to: [1.6, 0.6, -1.4] },
  },
  [SPIRE_END]: { 10: { from: [18.6, 2, -17], to: [19.6, 3.9, -8] } },
  [TUNNEL]: { 7: { from: [-28.6, 1.75, 13], to: [-22.6, 1.95, 4.8] } },
  [LEFT_HALL]: {
    7: { from: [-25.6, 1.8, 12.2], to: [-22.4, 2.1, 4.4] },
    8: { from: [-22.6, 1.75, 38.3], to: [-17, 2.5, 41.2] },
  },
  [RAVINE]: { 6: { from: [-52.2, 2.7, 11.6], to: [-58, 3, 9.4] } },
  [LEFT_FAR_ROOF]: {
    3: { from: [-22.6, 8.9, 5.6], to: [-24, 9, 16] },
    5: { from: [-13.9, 9.4, 0.4], to: [-2.6, 0.4, -1.4] },
    9: { from: [-13.9, 9.4, 0.4], to: [-2.6, 0.4, -1.4] },
  },
  [RIGHT_FAR_ROOF]: {
    12: { from: [21.4, 8.9, 5], to: [23.6, 9.1, 16] },
    13: { from: [13.9, 9.4, 0.4], to: [2.6, 0.4, -1.4] },
    19: { from: [13.9, 9.4, 0.4], to: [2.6, 0.4, -1.4] },
  },
  [RIGHT_HALL]: {
    15: { from: [24.8, 2, 45], to: [28.4, 2.5, 43.2] },
    16: { from: [23.8, 1.9, 29.6], to: [28.4, 2.3, 32.4] },
    17: { from: [21.8, 1.9, 30.2], to: [16.8, 2.2, 28] },
  },
  [LEFT_ROOF]: { 1: { from: [-18.6, 8.7, 41], to: [-21.7, 8.7, 33.6] } },
};

// How the hatch is seen at the end, when it slides open (03).
export const HATCH_VIEW = { from: [0.4, 7.4, 13.2], to: [0, 0.1, 1.6], zone: "outside", light: 1 };

// What the view passes on its way between two places: doorways, corners, the edges of roofs. The key has
// the smaller place first.
export const VIA = {
  [`${STREET}-${LEFT_HALL}`]: [[-9, 1.9, 36.4], [-16.4, 1.9, 36]],
  [`${HATCH}-${LEFT_HALL}`]: [[-9.4, 2, 10.6], [-16.4, 1.9, 9]],
  [`${LEFT_HALL}-${TUNNEL}`]: [[-24, 1.8, 14], [-28.4, 1.8, 12]],
  [`${TUNNEL}-${RAVINE}`]: [[-39, 1.8, 11.9]],
  [`${STREET}-${LEFT_ROOF}`]: [[-9, 3.4, 40], [-13, 9.6, 42.6]],
  [`${STREET}-${LEFT_FAR_ROOF}`]: [[-7, 3, 24], [-11.4, 8.4, 13], [-13.6, 10, 7]],
  [`${HATCH}-${LEFT_FAR_ROOF}`]: [[-6.4, 4, 9.4], [-12, 9.8, 5]],
  [`${LEFT_ROOF}-${LOW_ROOM}`]: [[-19.6, 9, 48.4], [-20.4, 9.4, 53]],
  [`${LEFT_ROOF}-${LEFT_FAR_ROOF}`]: [[-15.4, 8.9, 32], [-15.4, 9.6, 24], [-15.4, 10.4, 20], [-15.6, 9, 13]],
  [`${LEFT_FAR_ROOF}-${TOP_ROOM}`]: [[-20.6, 8.9, 5.4]],
  [`${STREET}-${RIGHT_HALL}`]: [[10.6, 1.9, 32], [16.4, 1.9, 31]],
  [`${RIGHT_HALL}-${CRAWLSPACE}`]: [[21.8, 2.1, 35.2], [22.2, 0.6, 37.4]],
  [`${RIGHT_HALL}-${BOXES}`]: [[16.4, 1.9, 30.6], [11.4, 1.9, 28], [11.4, 1.9, 21]],
  [`${HATCH}-${BOXES}`]: [[8.6, 2, 13.4]],
  [`${STREET}-${RIGHT_ROOF}`]: [[10, 3.6, 39], [13.2, 9.6, 37.6]],
  [`${BOXES}-${RIGHT_ROOF}`]: [[12.4, 4.6, 21], [13.6, 9.7, 25.6]],
  [`${RIGHT_ROOF}-${RIGHT_FAR_ROOF}`]: [[17.6, 9, 27], [16.8, 10.4, 20], [16.6, 9, 12]],
  [`${HATCH}-${RIGHT_FAR_ROOF}`]: [[7.4, 4, 8.6], [12.4, 9.9, 5]],
  [`${SPIRE_END}-${RIGHT_FAR_ROOF}`]: [[11, 4.4, -13], [13.6, 9.9, -6], [16, 9.4, -2]],
};

// How far round the four walls of a place its doors are written: the words over the ways out, when
// the middle of the next place would be hidden or behind the view.
export const WAY_SIGNS = {
  [`${STREET}-${LEFT_HALL}`]: [-15.6, 3.5, 36],
  [`${HATCH}-${LEFT_HALL}`]: [-15.6, 3.3, 9],
  [`${STREET}-${RIGHT_HALL}`]: [15.6, 3.5, 31],
  [`${LEFT_HALL}-${TUNNEL}`]: [-28.4, 2.7, 12],
  [`${STREET}-${LEFT_ROOF}`]: [-13, 7.9, 41],
  [`${STREET}-${RIGHT_ROOF}`]: [13, 7.9, 37],
  [`${STREET}-${LEFT_FAR_ROOF}`]: [-13, 7.9, 9],
  [`${HATCH}-${LEFT_FAR_ROOF}`]: [-13, 7.9, 1],
  [`${HATCH}-${RIGHT_FAR_ROOF}`]: [13, 7.9, 1],
  [`${SPIRE_END}-${RIGHT_FAR_ROOF}`]: [14, 7.9, -7],
  [`${STREET}-${HATCH}`]: [0, 1.6, 6],
  [`${EDGE}-${STREET}`]: [0, 1.8, 38],
  [`${HATCH}-${SPIRE_END}`]: [4, 1.4, -14],
  [`${STREET}-${BOXES}`]: [13.6, 4.6, 22],
  [`${HATCH}-${BOXES}`]: [13.6, 4.6, 19],
  [`${LEFT_FAR_ROOF}-${TOP_ROOM}`]: [-24, 10.4, 7.6],
  [`${RIGHT_FAR_ROOF}-${LAB}`]: [23.6, 10.6, 7.4],
  [`${LEFT_ROOF}-${LOW_ROOM}`]: [-20.4, 10, 55.6],
  [`${RIGHT_HALL}-${CRAWLSPACE}`]: [22, 0.3, 37],
  [`${RIGHT_HALL}-${BOXES}`]: [13.2, 2.3, 27.4],
  [`${TUNNEL}-${RAVINE}`]: [-43, 2.2, 11.8],
};

// Ways whose sign hangs somewhere else for one of the two directions, as "from>to". One that ends
// up behind the view isn't shown.
export const ONE_WAY_SIGNS = {
  [`${STREET}>${EDGE}`]: [0, 1.8, 58],
  [`${HATCH}>${STREET}`]: [0, 1.8, 30],
};

// The parts of the town that can be seen from each place.
const STREET_ZONES = ["outside", "hall", "right"];
export const SEEN_ZONES = {
  [EDGE]: STREET_ZONES,
  [STREET]: [...STREET_ZONES, "small"],
  [HATCH]: [...STREET_ZONES, "tunnel"],
  [SPIRE_END]: ["outside", "hall", "lab"],
  [LEFT_HALL]: [...STREET_ZONES, "tunnel"],
  [TUNNEL]: ["outside", "hall", "tunnel", "ravine"],
  [RAVINE]: ["ravine", "tunnel", "hall"],
  [LEFT_ROOF]: ["outside", "small", "hut"],
  [LOW_ROOM]: ["outside", "small"],
  [LEFT_FAR_ROOF]: ["outside", "top", "hut"],
  [TOP_ROOM]: ["outside", "top"],
  [RIGHT_HALL]: [...STREET_ZONES, "crawl"],
  [CRAWLSPACE]: ["right", "crawl"],
  [BOXES]: STREET_ZONES,
  [RIGHT_ROOF]: ["outside", "hut", "lab", "small"],
  [RIGHT_FAR_ROOF]: ["outside", "lab"],
  [LAB]: ["outside", "lab"],
};
