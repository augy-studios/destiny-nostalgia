// Where water is heard on the maps of Explore besides the pond itself: every
// waterfall, the big still waters the ponds don't know of, and the halls whose
// walls keep the sound in. Plain data, no imports.
//
// The places were read from the scenes, in metres, so when a fall moves in its
// js/explore/ponds/<id>-around*.js, it has to move here too. The Miasma, the
// Sanctified Mind, the Farm, Mothyards, Valley, the Bay of Drowned Wishes and the
// Simulant Past have no falls, nor have the Forgotten Shore, the Selina Morass,
// the Well of Infinitude and the Sinking Docks, and nor do the rooms.
//
// A fall:
//   foot      where the water lands, [x, y, z]: the middle of a narrow one, or
//             one end of a wide one
//   to        the other end of a wide one's foot; left out for a narrow one
//   top       how high (y) the water comes from
//   strength  0 to 1: how much water, and how far down. From about 0.25 up it
//             rumbles, and at 1 it is heard from 120 m
//   hall      the name of the hall it is in (HALLS), if any
const FALLS = {
  // The two low steps the stream comes down behind the bank.
  "dark-forest": [
    { foot: [-27.4, -0.2, 58.4], top: 1.2, strength: 0.16 },
    { foot: [-29, 1.2, 70], top: 2.5, strength: 0.16 },
  ],
  nessus: [
    // The milk that pours from the star in the tower.
    { foot: [-17, -0.2, -72], top: 27, strength: 0.45 },
    // Down the ledges beside the island.
    { foot: [14.6, -0.2, -54.4], to: [21.6, -0.2, -54], top: 2.5, strength: 0.2 },
    // Two thin ones under the wall with the second star.
    { foot: [97.6, 2, 34.4], to: [94.6, 2, 43], top: 9.6, strength: 0.12 },
    // Over the whole edge of the lake, down into the clouds.
    { foot: [-76, -56, 51], to: [25, -56, 51], top: -0.2, strength: 1 },
  ],
  edz: [
    // The dam: three chutes side by side, which end on the bank, each lower than
    // the one before, and two into the water nearer the round hall.
    { foot: [191, 13.1, -48], to: [186.2, 7.1, -28.4], top: 20.6, strength: 0.95 },
    { foot: [184, 4.6, -13.7], to: [184, 4.6, -0.9], top: 20.6, strength: 0.85 },
  ],
  "boundless-horizon": [
    // The great falls come down in three steps: the highest, the middle one, and
    // two into the milk.
    { foot: [-3, 16.6, -68.6], to: [4.3, 15.7, -68.4], top: 27.6, strength: 0.6 },
    { foot: [-6.5, 13, -65.6], to: [2, 11.7, -65.4], top: 16.4, strength: 0.4 },
    { foot: [-12.7, -0.2, -63], to: [-10.3, -0.2, -63], top: 12, strength: 0.6 },
    { foot: [1.2, -0.2, -63], to: [3.5, -0.2, -63], top: 11, strength: 0.6 },
    // Round the corner: the two small ones off the ledge. (The tall one drawn
    // above them hides in the rock.)
    { foot: [25.4, -0.2, -74.6], top: 10, strength: 0.25 },
    { foot: [33.8, -0.2, -79], top: 9.7, strength: 0.28 },
  ],
  "sunken-lair": [
    // The tall one from the wall into the pool on the mossy shelf, and where the
    // pool runs over into the lake.
    { foot: [31, 15.5, -186], top: 40, strength: 0.55 },
    { foot: [13.5, -0.2, -155], top: 15.2, strength: 0.4 },
  ],
  "neomuna-pouka-pond": [
    // The thin sheet out of the wall.
    { foot: [-1, -0.2, -24.7], to: [1, -0.2, -24.7], top: 5, strength: 0.2, hall: "hall" },
    // Nine thin ones side by side on the far wall of the memorial room.
    { foot: [73, 1.3, -7.6], to: [73, 1.3, 25.5], top: 14, strength: 0.32, hall: "memorial" },
  ],
  "gardens-of-esila": [
    // Down the cliff on the right, into the basin with the flat stones.
    { foot: [38.9, 1.7, -35], top: 31, strength: 0.5 },
    // Over the white rim into the clouds, in four narrow sheets.
    { foot: [-29.5, -24, -29], to: [-29.5, -24, -15.5], top: -0.2, strength: 0.6 },
  ],
  "the-landing": [
    // Over the great wall into the round basin, and the sheets of the fountain.
    { foot: [-17.9, 2, -79.2], top: 19.5, strength: 0.55 },
    { foot: [-16, 2.4, -66], top: 5.3, strength: 0.2 },
    // From under the arches over the rim, down to the lagoon.
    { foot: [47, -42, -51], to: [47, -42, -42], top: -0.2, strength: 0.7 },
    // The great one into the round pool behind the house.
    { foot: [-83.2, 2.1, -35.1], to: [-87.6, 2.1, -27.6], top: 21.5, strength: 0.8 },
    // The small one at the back of the pool cave.
    { foot: [-52, 3.1, 86], top: 11.6, strength: 0.3 },
    // The thin ones in the gorge round the platform.
    { foot: [9, -42, 102], top: 0.6, strength: 0.4 },
    { foot: [39, -42, 92.6], top: -3, strength: 0.35 },
    { foot: [49.6, -42, 112], top: 14, strength: 0.35 },
  ],
};

// Still water that groundAt() of the map calls land: ellipses at a height (y).
const POOLS = {
  edz: [
    // The green water under the dam, and the lake it holds back.
    { x: 164, z: 12, radiusX: 31, radiusZ: 47, height: 4.6 },
    { x: 243, z: -4, radiusX: 38, radiusZ: 58, height: 28.5 },
    // The stream in the west, in three stretches, and the lake it runs into.
    { x: -109, z: 97, radiusX: 6, radiusZ: 9, height: -0.1 },
    { x: -115, z: 110, radiusX: 5, radiusZ: 9, height: -0.1 },
    { x: -122, z: 126, radiusX: 6, radiusZ: 11, height: -0.1 },
    { x: -138, z: 174, radiusX: 45, radiusZ: 33, height: -0.1 },
  ],
  "sunken-lair": [
    // The dark pool on the mossy shelf.
    { x: 28, z: -178, radiusX: 13, radiusZ: 8.4, height: 15.5 },
  ],
  "gardens-of-esila": [
    // The basin under the fall, the oval pool before the statues, the pool of
    // banded marble and the one between the blades of star glass.
    { x: 34, z: -33, radiusX: 6, radiusZ: 6, height: 1.6 },
    { x: 34.6, z: -7, radiusX: 5.3, radiusZ: 8.9, height: 1 },
    { x: -28, z: 29, radiusX: 11, radiusZ: 11, height: 0.14 },
    { x: -68, z: -40, radiusX: 12.4, radiusZ: 12.4, height: 1.2 },
  ],
  "the-landing": [
    // The basin under the wall's fall and the square pool of the fountain.
    { x: -17.3, z: -77.7, radiusX: 3.2, radiusZ: 3.2, height: 2 },
    { x: -16, z: -66, radiusX: 6, radiusZ: 6, height: 2.4 },
    // Along the ring: the round pool, the creek, the pool cave, and two shallow
    // ones on the meadow and in the hollow.
    { x: -78, z: -27, radiusX: 15, radiusZ: 13, height: 2.1 },
    { x: -58.6, z: -44.8, radiusX: 4.6, radiusZ: 2.2, height: 2.5 },
    { x: -42.6, z: 84, radiusX: 10, radiusZ: 9, height: 3.1 },
    { x: 26, z: 75, radiusX: 4.4, radiusZ: 5.6, height: 2.9 },
    { x: 25.6, z: 137.6, radiusX: 4.2, radiusZ: 3.8, height: 3.3 },
  ],
};

// Halls: [least x, y, z, most x, y, z]. Outside it, what is inside sounds far
// softer and duller. The pond of a map lies in the hall called "hall".
const HALLS = {
  "neomuna-pouka-pond": {
    hall: [-16.5, -2, -28, 16.5, 10.5, 34.5],
    memorial: [18.5, -2, -19.5, 74.5, 27.5, 35.5],
  },
};

// The entry of a map, or `fallback` where it has none.
function entryOf(table, mapId, fallback) {
  if (Object.prototype.hasOwnProperty.call(table, mapId)) {
    return table[mapId];
  }
  return fallback;
}

// The waterfalls of a map, as described above. Most maps have none.
export function fallsOf(mapId) {
  return entryOf(FALLS, mapId, []);
}

// The still waters of a map that its ground doesn't tell of.
export function poolsOf(mapId) {
  return entryOf(POOLS, mapId, []);
}

// The halls of a map, by name.
export function hallsOf(mapId) {
  return entryOf(HALLS, mapId, {});
}
