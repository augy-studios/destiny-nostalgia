// The maps of Explore as plain data: what players read, which scene is behind
// each, where people start and where "Take me to" goes. No imports: the party
// lobby and api/page.js load this file too.
//
// Fields of a map:
//   id            in addresses and in messages
//   name, place   the title and the line under it
//   sentenceName  the name in the middle of a sentence
//   line          one line about it, for the picker
//   kind          "pond" (a pond of Fishing) or "room" (the scene of a game)
//   sceneId       the pond's id, or the game's id
//   musicPlace    whose music plays (js/games/soundtrack-places.js)
//   centre, reach the ball the map fits in, in metres
//   backdropReach the same with the scenery nobody is meant to reach; equal to
//                 reach where there is none
//   starts        eight places to arrive at: { at, yaw, pitch, area }
//   spots         places for "Take me to": { id, name, at, yaw, pitch, area }
//   isOpen        whether players can go there
//   isSecret      true for a place one has to find (secret-way.js): it is in no
//                 list until this device has found it
//   hasOwnScene   true for a room without a game: rooms/<sceneId>.js makes its
//                 scene too
//
// `at` is where the orb's MIDDLE is, [x, y, z]; the eye is a little higher.
// yaw 0 looks along -z and grows to the left; a pitch above 0 looks up. `area`
// says which of a room's separate halls it is in, and is 0 everywhere else.

// The eight starts of a map, from rows of [x, y, z, yaw, pitch].
function startRows(rows) {
  return rows.map((row) => {
    return { at: [row[0], row[1], row[2]], yaw: row[3], pitch: row[4], area: 0 };
  });
}

// One place for "Take me to".
function spot(id, name, at, yaw, pitch, area = 0) {
  return { id, name, at, yaw, pitch, area };
}

// The ponds start on the shore the anglers of Fishing stand on, looking over
// the water.
const SHORE_STARTS = [
  [0, 1.7, -1, 0, -0.05], [-1.8, 1.7, -0.9, -0.05, -0.05], [1.8, 1.7, -0.9, 0.05, -0.05], [-3.6, 1.7, -0.7, -0.1, -0.05],
  [3.6, 1.7, -0.7, 0.1, -0.05], [-0.9, 1.7, 0.6, 0, -0.05], [0.9, 1.7, 0.6, 0, -0.05], [2.7, 1.7, 0.7, 0.05, -0.05],
];

export const EXPLORE_MAPS = [
  {
    id: "nessus",
    name: "The Cistern",
    sentenceName: "the Cistern",
    place: "Nessus",
    line: "A quiet lake of Vex milk, with old stone all round it.",
    kind: "pond",
    sceneId: "nessus",
    musicPlace: "Nessus",
    centre: [12, 6, -18],
    reach: 130,
    backdropReach: 700,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "The raft", [0, 1.7, -1], 0, -0.05),
      spot("star", "The star in the tower", [-15, 9, -36], 0.02, 0.36),
      spot("hull", "The big shell", [40, 5, 3], -1.22, 0.14),
      spot("second-star", "The other star", [68, 16, 27], -1.88, 0.08),
      spot("lookout", "The lookout", [48, 9, 54], 0.42, 0.12),
      spot("red-trees", "The red trees", [58, 20, -66], -0.62, -0.06),
      spot("falls", "Where the milk runs out", [-18, -9, 74], 0.08, 0.1),
      spot("above", "High above it all", [-32, 50, 52], -0.45, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "edz",
    name: "The Outskirts",
    sentenceName: "the Outskirts",
    place: "European Dead Zone",
    line: "A wide lake, a church on the far shore and nobody in a hurry.",
    kind: "pond",
    sceneId: "edz",
    musicPlace: "EDZ",
    centre: [45, 10, -20],
    reach: 190,
    backdropReach: 1500,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "The shore", [0, 1.7, -1], 0, -0.05),
      spot("open-water", "The middle of the lake", [0, -0.2, -22], 0, 0.05),
      spot("church", "The church", [0, 5, -48], 0, 0.15),
      spot("hotel", "The old hotel", [27, 5, -11], -1.48, 0.12),
      spot("dam", "The dam and its falls", [136, 14, 4], -1.62, 0.12),
      spot("fountain", "The square with the fountain", [-26, 5, 42], 2.3, 0),
      spot("rooftops", "Over the rooftops", [14, 27, 66], -1.05, -0.2),
      spot("above", "High above it all", [66, 78, 118], 0.24, -0.5),
    ],
    isOpen: true,
  },
  {
    id: "throne-world",
    name: "The Miasma",
    sentenceName: "the Miasma",
    place: "Savathûn's Throne World",
    line: "Green fog, still water and a lot of eyes you can't see.",
    kind: "pond",
    sceneId: "throne-world",
    musicPlace: "Throne World",
    centre: [4, 10, -22],
    reach: 125,
    backdropReach: 1000,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "The shore", [0, 1.7, -1], 0, -0.05),
      spot("overhang", "Under the big rock", [-13, 2, -12], 1.2, 0.1),
      spot("ghost-trees", "The ghostly trees", [30, 3, -52], -0.5, 0.1),
      spot("lilies", "The lily pool", [12, 2.4, 9], -1.45, 0.05),
      spot("old-tree", "The giant old tree", [-3, 2.4, 4], 2.2, 0.2),
      spot("ruin", "The broken wall", [5, 3, 27], 3.05, 0.2),
      spot("gate", "The leaning gate", [50, 4, 62], -2.55, 0.12),
      spot("above", "High above it all", [30, 34, 60], 0.52, -0.2),
    ],
    isOpen: true,
  },
  {
    id: "sanctified-mind",
    name: "The Sanctified Mind",
    sentenceName: "the Sanctified Mind",
    place: "Black Garden",
    line: "White water, broken slabs and something huge asleep in the middle.",
    kind: "pond",
    sceneId: "sanctified-mind",
    musicPlace: "Garden of Salvation",
    centre: [0, 12, -40],
    reach: 120,
    backdropReach: 120,
    // On the grass ledge you come in by, with the whole arena before you.
    starts: startRows([
      [6.5, 6.4, 36, 0.06, -0.13], [4.2, 6.4, 36.6, 0.03, -0.13], [8.8, 6.5, 36.6, 0.1, -0.13], [1.9, 6.4, 38, 0, -0.13],
      [5.4, 6.7, 38.8, 0.05, -0.13], [7.8, 6.7, 38.8, 0.08, -0.13], [11.2, 6.7, 38.2, 0.13, -0.13], [-0.3, 6.5, 39.6, -0.03, -0.13],
    ]),
    spots: [
      spot("ledge", "The way in", [6.5, 6.4, 36], 0.06, -0.13),
      spot("shore", "The slabs", [0, 1.7, 10], 0, 0.02),
      spot("floating-block", "Under the floating block", [6, 2.2, 21], -0.95, 0.24),
      spot("islands", "The ruins on the left", [-50, 7.5, -18], 0.6, -0.12),
      spot("dark-wall", "The big dark wall", [44, 6, 16], -1.05, 0.16),
      spot("mind", "Face to face with it", [0, 12, -44], 0, 0.1),
      spot("behind", "The sky behind you", [0, 2.4, 8], 3.05, 0.1),
      spot("above", "High above it all", [0, 50, 40], 0, -0.6),
    ],
    isOpen: true,
  },
  {
    id: "boundless-horizon",
    name: "Boundless Horizon",
    sentenceName: "Boundless Horizon",
    place: "Black Garden",
    line: "Tall white falls, blossom everywhere and a view that just keeps going.",
    kind: "pond",
    sceneId: "boundless-horizon",
    musicPlace: "Garden of Salvation",
    centre: [0, 8, 8],
    reach: 170,
    backdropReach: 1500,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "The stone rim", [0, 1.7, -1], 0, -0.05),
      spot("falls", "Under the falls", [-2, 9, -48], 0, 0.16),
      spot("roots", "The tree on the big roots", [-12, 3.4, -21], 0.86, 0.14),
      spot("second-pool", "The pool round the corner", [45, 15, -73], 2.25, -0.17),
      spot("cave", "The way into the dark", [43, 12.4, -59.6], -1.72, 0.04),
      spot("statues", "Behind the statues", [-4, 0.4, 31], -0.04, 0.12),
      spot("canyon", "Out over the flower plains", [0, 15, 48], 2.7, -0.08),
      spot("above", "High above it all", [30, 62, 92], 0.34, -0.5),
    ],
    isOpen: true,
  },
  {
    id: "the-farm",
    name: "The Farm",
    sentenceName: "the Farm",
    place: "European Dead Zone",
    line: "An old farm by a misty lake. Grab the bench, or go and find the chickens.",
    kind: "pond",
    sceneId: "the-farm",
    musicPlace: "Farm",
    centre: [-40, 10, 50],
    reach: 190,
    backdropReach: 1500,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "The jetty", [0, 1.7, -1], 0, -0.05),
      spot("yard", "The farmyard", [-46, 4.4, 19], 3.25, 0.06),
      spot("roof", "Up on the roof", [-31, 14.6, 27.4], 2.25, -0.06),
      spot("barn", "The rusty barn", [-50, 5, 27], 1.95, 0.12),
      spot("mill", "The old water mill", [-48.6, 4.6, 55], 3.55, 0.05),
      spot("field", "The football field", [-88, 6.4, 134], -0.45, 0.04),
      spot("turbines", "The wind turbines", [-119, 9, 112], 2.5, 0.2),
      spot("headland", "The tall pines", [-37, 6.8, -5], 0.55, 0.06),
    ],
    isOpen: true,
  },
  {
    id: "neomuna-pouka-pond",
    name: "Pouka Pond",
    sentenceName: "the Pouka Pond",
    place: "Neomuna",
    line: "Warm lamps, a tree in a pot and Poukas everywhere. Fly up through the roof for the city.",
    kind: "pond",
    sceneId: "neomuna-pouka-pond",
    musicPlace: "Neomuna",
    // The Hall of Heroes, the memorial room beside it and the landing deck outside.
    centre: [18, 8, 6],
    reach: 90,
    backdropReach: 700,
    starts: startRows(SHORE_STARTS),
    spots: [
      spot("shore", "By the pond", [0, 1.7, -1.4], 0, 0.04),
      spot("fall", "Right at the waterfall", [2.6, 2.1, -20.4], 0.5, 0.2),
      spot("pot-tree", "The tree in the pot", [-13.4, 1.9, 8], -1.57, 0.08),
      spot("nook", "Under the ring lamp", [3.4, 2.1, 17.6], -2.62, 0.05),
      spot("lounge", "The comfy corner", [-2.6, 1.9, 19.4], 2.5, 0.04),
      spot("memorial", "The room with all the falls", [23, 3, 8], -1.57, 0.1),
      spot("deck", "Out on the landing deck", [-57, 2.4, 14], -1.1, 0.1),
      spot("above", "High above the city", [-34, 36, 54], -0.72, -0.24),
    ],
    isOpen: true,
  },
  {
    id: "mothyards",
    name: "Mothyards",
    sentenceName: "the Mothyards",
    place: "Cosmodrome",
    line: "Rusty old airliners by a deep blue lake. Fly right through them, everyone does.",
    kind: "pond",
    sceneId: "mothyards",
    musicPlace: "Cosmodrome",
    centre: [0, 20, 40],
    reach: 240,
    backdropReach: 2300,
    // High on the smooth rock, over the planes, the lake and the wall.
    starts: startRows([
      [0, 9, 3, 0.3, -0.13], [-1.8, 9, 3.2, 0.26, -0.13], [1.8, 9, 3, 0.32, -0.13], [-3.6, 9, 3.6, 0.22, -0.13],
      [3.6, 9, 3.4, 0.34, -0.13], [-0.9, 9.2, 4.8, 0.28, -0.13], [0.9, 9.2, 4.8, 0.3, -0.13], [2.7, 9.2, 5, 0.32, -0.13],
    ]),
    spots: [
      spot("shore", "The smooth rocks", [0, 9, 3], 0.3, -0.13),
      spot("planes", "Down by the planes", [-6, 5, -30], 0.75, -0.08),
      spot("hull", "Inside a wreck", [-59, 6.8, 61], 3.2, 0.03),
      spot("cliff", "On the cliff's edge", [-58, 13, -122], 3.3, 0.06),
      spot("ship", "Under the colony ship", [-104, 38, 190], 2.72, 0.42),
      spot("dome", "The house with the dome", [206, 24, 88], 1.35, -0.02),
      spot("station", "Up at the big dish", [110, 64, 268], 3.4, -0.05),
      spot("above", "High above it all", [40, 96, 130], 0.35, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "midtown",
    name: "Midtown",
    sentenceName: "Midtown",
    place: "The Last City",
    line: "Little streets, washing lines and a canal, right in the middle of the city.",
    kind: "pond",
    sceneId: "midtown",
    musicPlace: "Last City",
    centre: [-34, 20, 6],
    reach: 150,
    backdropReach: 1100,
    // In the garden by the canal, with the big wall and its banners ahead.
    starts: startRows([
      [-2.9, 4.5, 9.2, -0.45, 0.13], [-1.3, 4.5, 9.8, -0.44, 0.13], [-2.6, 4.5, 6.8, -0.46, 0.13], [-1.1, 4.5, 7.4, -0.44, 0.13],
      [-2.4, 4.5, 4.2, -0.46, 0.13], [-0.9, 4.5, 4.9, -0.45, 0.13], [-2.2, 4.5, 1.8, -0.46, 0.13], [-0.8, 4.5, 2.5, -0.45, 0.13],
    ]),
    spots: [
      spot("garden", "The garden", [-2.9, 4.5, 9.2], -0.45, 0.13),
      spot("dock", "Down at the dock", [2, 5, -46], 3.6, 0.1),
      spot("bridge", "Under the bridge", [30, 3.4, -22], -0.3, 0.08),
      spot("alley", "The street with the red cloths", [-23, 5, -27], 3.05, 0.08),
      spot("court", "The old tree and its lanterns", [-60, 6.2, -12], -0.7, 0.14),
      spot("market", "The market corner", [-17, 5, 46], 1.05, 0.1),
      spot("twin", "The long bridge", [6, 6, 40], 4.1, 0.08),
      spot("above", "Up over the roofs", [42, 62, 82], 0.62, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "sunken-lair",
    name: "Sunken Lair",
    sentenceName: "the Sunken Lair",
    place: "Grasp of Avarice",
    line: "A pirate harbour in a drowned cave, with a great red balloon on its ropes.",
    kind: "pond",
    sceneId: "sunken-lair",
    musicPlace: "Cosmodrome",
    centre: [-6, 18, -90],
    reach: 250,
    backdropReach: 1500,
    // On the bank, with the ring cannon on the left and the balloon over the lake.
    starts: startRows([
      [-2, 5.9, 7.4, 0.14, 0.17], [-4, 5.9, 5, 0.16, 0.16], [0.4, 5.9, 6, 0.08, 0.17], [2.6, 5.9, 8, 0.12, 0.17],
      [-6, 6, 9, 0.12, 0.15], [5, 5.9, 5.6, 0.14, 0.17], [-3, 5.9, 10.2, 0.12, 0.15], [8.4, 6.6, 12.4, 0.16, 0.12],
    ]),
    spots: [
      spot("bank", "The bank", [-2, 5.9, 7.4], 0.14, 0.17),
      spot("cannon", "The ring cannon", [-7, 6.2, 1], 0.7, -0.08),
      spot("balloon", "Under the balloon", [-2, 6, -40], 0.08, 0.72),
      spot("camp", "The big camp", [-20, 9.5, -84], 0.36, -0.02),
      spot("hut", "The hut on stilts", [-23, 11.5, -131], -0.24, -0.06),
      spot("dock", "The dock", [5, 6, -54], -0.78, -0.14),
      spot("pool", "The mossy pool", [27, 19.4, -160], -0.3, -0.06),
      spot("crystals", "The crystal cave", [6.6, 8.2, 38], 3.1, 0.1),
    ],
    isOpen: true,
  },
  {
    id: "valley-eternity",
    name: "Valley, Eternity",
    sentenceName: "the Valley in Eternity",
    place: "Unknown Space",
    line: "A clear blue lake, white cliffs and one very big planet. Xur would approve.",
    kind: "pond",
    sceneId: "valley-eternity",
    musicPlace: "Prophecy",
    // The lake, with the cliffs all round it and the white plain on top of them.
    centre: [-5, 24, -40],
    reach: 165,
    backdropReach: 420,
    starts: startRows([
      [0, 2.5, -3, 0.16, 0.05], [-2.2, 2.5, -3.4, 0.14, 0.05], [2.4, 2.5, -2.6, 0.18, 0.05], [-4.6, 2.5, -3, 0.12, 0.05],
      [4.8, 2.5, -3, 0.2, 0.05], [-1.1, 2.5, -0.6, 0.16, 0.05], [1.2, 2.5, -0.4, 0.17, 0.05], [3.6, 2.5, -0.2, 0.19, 0.05],
    ]),
    spots: [
      spot("shore", "The white slab", [0, 2.5, -3], 0.16, 0.05),
      spot("beam", "The end of the long beam", [-24.5, 4.3, -53.7], -0.36, 0.1),
      spot("ball", "The floating gold ball", [-26, 2.6, -64.5], -0.3, 0),
      spot("wreck", "Over the round floor", [-15, 8, -78], -0.49, 0.06),
      spot("wall", "Where the colours run down", [38, 12, -66], -1.5, 0.3),
      spot("gap", "The gap behind the big rock", [-24, 2.8, 6], 2.8, 0.2),
      spot("tower", "Next to the leaning tower", [-36, 12, -84], 0.4, 0.14),
      spot("above", "High above it all", [30, 88, 44], 0.5, -0.4),
    ],
    isOpen: true,
  },
  {
    id: "drowned-wishes",
    name: "Bay of Drowned Wishes",
    sentenceName: "the Bay of Drowned Wishes",
    place: "Dreaming City",
    line: "Bent old trees, bright mist and a very still pool. Follow the cliff and look for the blue light.",
    kind: "pond",
    sceneId: "drowned-wishes",
    musicPlace: "Dreaming City",
    centre: [0, 14, -40],
    reach: 200,
    backdropReach: 480,
    // On the shore of the pool, with the two great trees ahead.
    starts: startRows([
      [0, 2, 0, 0, 0.03], [-1.8, 2, 0.1, -0.03, 0.03], [1.8, 2, 0.1, 0.03, 0.03], [-3.6, 2, 0.4, -0.05, 0.03],
      [3.6, 2, 0.4, 0.05, 0.03], [-0.9, 2, 1.7, 0, 0.03], [0.9, 2, 1.7, 0, 0.03], [2.7, 2, 1.8, 0.03, 0.03],
    ]),
    spots: [
      spot("shore", "Down by the pool", [0, 2, 0], 0, 0.03),
      spot("tree", "Up in the big tree", [-24, 18, -32], 0.75, 0.12),
      spot("cliff", "Sun over the cliff", [-16, 3, 10], -0.75, 0.2),
      spot("cave", "The mouth of the cave", [13, 2.4, 70], 0.1, 0),
      spot("path", "The path to the blue door", [57, 4.4, -103], -1, 0.1),
      spot("ledges", "The far end, looking back", [46, 4, -139], 3.1, 0.04),
      spot("lair", "The hidden cave", [109, 7, -118], -1.5, 0.12),
      spot("above", "High above it all", [-46, 46, 34], -0.72, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "simulant-past",
    name: "Simulant Past",
    sentenceName: "the Simulant Past",
    place: "Infinite Forest",
    line: "Mercury long ago: gold grass, pink trees and a huge sun. Fly up to the giant cylinder!",
    kind: "pond",
    sceneId: "simulant-past",
    musicPlace: "Mercury",
    centre: [30, 24, -20],
    reach: 235,
    backdropReach: 2400,
    // On the dark earth by the lake, the sun ahead.
    starts: startRows([
      [0, 2.2, 1, 0, 0.09], [-1.8, 2.2, 1.2, 0.03, 0.09], [1.8, 2.2, 1.2, -0.03, 0.09], [-3.6, 2.3, 1.6, 0.05, 0.09],
      [3.6, 2.3, 1.6, -0.05, 0.09], [-0.9, 2.3, 3, 0, 0.09], [0.9, 2.3, 3, 0, 0.09], [2.7, 2.3, 3.2, -0.03, 0.09],
    ]),
    spots: [
      spot("lake", "Down by the lake", [0, 2.2, 1], 0, 0.09),
      spot("ponds", "Three little ponds", [10, 11, -50], 0.05, 0.1),
      spot("cylinder", "Under the giant cylinder", [-12, 4, -92], 0.78, 0.42),
      spot("tree", "The fat pink tree", [20, 4.4, 62], -0.75, 0.1),
      spot("ledge", "Floating gardens", [139, 7, -58], -0.24, 0.08),
      spot("terraces", "Old stone steps", [103, 6, 64], -0.95, 0.06),
      spot("channel", "The shining white river", [214, 42, 132], 0.25, -0.24),
      spot("ridge", "Looking back from the ridge", [-150, 48, 20], -1.75, -0.2),
    ],
    isOpen: true,
  },
  {
    id: "the-landing",
    name: "The Landing",
    sentenceName: "the Landing",
    place: "Pale Heart",
    line: "The old Tower hangs over a green garden. Follow the flags, listen for the falls and find the tree over the gorge.",
    kind: "pond",
    sceneId: "the-landing",
    musicPlace: "Pale Heart",
    centre: [4, 14, -30],
    reach: 150,
    backdropReach: 620,
    // On the bank across from the copper woman.
    starts: startRows([
      [0, 1.5, 0.4, 0, 0.12], [-1.8, 1.5, 0.5, -0.04, 0.12], [1.8, 1.5, 0.5, 0.04, 0.12], [-3.6, 1.6, 0.6, -0.08, 0.12],
      [3.6, 1.6, 0.6, 0.08, 0.12], [-0.9, 1.7, 2.2, 0, 0.12], [0.9, 1.7, 2.2, 0, 0.12], [2.7, 1.7, 2.3, 0.05, 0.12],
    ]),
    spots: [
      spot("pond", "The copper woman", [0, 1.5, 0.4], 0, 0.12),
      spot("garden", "Over the garden", [2.6, 12.4, -31], 0.64, 0.01),
      spot("door", "The red door", [-26.5, 8, -66.8], 0.857, 0.08),
      spot("pergola", "Under the ivy", [12.4, 4.4, -46.4], 0.7, 0.02),
      spot("tree", "The tree over the gorge", [44, 8.4, -14], -1.1, 0.02),
      spot("cave", "The little cave", [6.6, 1.3, 15.5], 3.14, 0.04),
      spot("roofs", "Up on the wall", [-31, 20.4, -72], -2.45, -0.04),
      spot("above", "High above it all", [24, 74, 34], 0.5, -0.5),
    ],
    isOpen: true,
  },
  {
    id: "sinking-docks",
    name: "Sinking Docks",
    sentenceName: "the Sinking Docks",
    place: "Titan",
    line: "Old rigs on giant legs over a wild green sea. Fly under the decks, but watch out for the waves.",
    kind: "pond",
    sceneId: "sinking-docks",
    musicPlace: "Titan",
    centre: [-60, 20, -350],
    reach: 220,
    backdropReach: 1300,
    // Over the west rim of the Stormvogel, with its tower on the right and the dome ahead.
    starts: startRows([
      [-20, 25.4, -342, -0.36, 0.09], [-21.8, 25.4, -341.4, -0.36, 0.09], [-18.6, 25.4, -343.6, -0.36, 0.09], [-23.4, 25.4, -340.6, -0.38, 0.09],
      [-20.6, 27.2, -340.4, -0.36, 0.07], [-22.4, 27.2, -339.6, -0.37, 0.07], [-19, 27.2, -341.4, -0.36, 0.07], [-24, 27.2, -338.8, -0.38, 0.07],
    ]),
    spots: [
      spot("rim", "The Stormvogel's deck", [-20, 25.4, -342], -0.36, 0.09),
      spot("hall", "In the big hall", [54, 24.4, -326], 1.45, 0.06),
      spot("under", "Under the deck", [6, 8.5, -392], -0.38, 0.12),
      spot("kemphaan", "The Kemphaan", [-22, 33, -374], -0.58, 0.04),
      spot("orange", "The orange rig", [-60, 31, -478], 0.86, 0),
      spot("pumps", "The pump tower", [-14, 27, -244], 2.5, 0.02),
      spot("dome", "The Arcology", [40, 96, -460], 0.35, 0.14),
      spot("above", "High above it all", [96, 110, -196], 0.78, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "well-of-infinitude",
    name: "Well of Infinitude",
    sentenceName: "the Well of Infinitude",
    place: "Europa",
    line: "A lake of glowing milk in a dark cavern, with something enormous standing in it. Don't drink any.",
    kind: "pond",
    sceneId: "well-of-infinitude",
    musicPlace: "Europa",
    centre: [0, 22, -10],
    reach: 210,
    backdropReach: 900,
    // On the floor at the milk, with the prow straight ahead.
    starts: startRows([
      [0, 1.7, 1.4, 0, 0.12], [-2.4, 1.7, 2.6, -0.02, 0.12], [2.4, 1.7, 2.6, 0.02, 0.12], [0, 1.9, 5.4, 0, 0.12],
      [-4.8, 1.8, 0.6, -0.05, 0.12], [4.8, 1.8, 0.8, 0.05, 0.12], [-3.4, 2, 7.2, -0.03, 0.12], [3.4, 2, 7.4, 0.03, 0.12],
    ]),
    spots: [
      spot("edge", "At the milk", [0, 1.7, 1.4], 0, 0.12),
      spot("prow", "At the prow", [-20, 5, -38], -0.55, 0.32),
      spot("arms", "Up in the arms", [-2, 50, -58], 0.2, -0.1),
      spot("behind", "Round the back", [10, 9, -122], 2.95, 0.2),
      spot("gateway", "The gateway", [0.6, 2.4, 45], 0, 0.14),
      spot("hall", "The golden hall", [6, 5.5, 46], 2.8, 0.06),
      spot("ice", "The ice cave", [2, 3.4, 98], 2.9, 0.12),
      spot("canyon", "Out on the ice", [6, 8, 196], 0, 0.1),
    ],
    isOpen: true,
  },
  {
    id: "gardens-of-esila",
    name: "Gardens of Esila",
    sentenceName: "the Gardens of Esila",
    place: "Dreaming City",
    line: "White walks and lily pads high over the clouds. Fly into the leafy dome, then look for the pool of star glass.",
    kind: "pond",
    sceneId: "gardens-of-esila",
    musicPlace: "Dreaming City",
    centre: [0, 14, -10],
    reach: 150,
    backdropReach: 900,
    // On the white walk, the pond with the saucer and the dome ahead.
    starts: startRows([
      [-1, 2.8, 14, -0.07, 0.17], [-2.6, 2.8, 14.4, -0.1, 0.17], [0.6, 2.8, 14.4, -0.04, 0.17], [-4.2, 2.8, 15.2, -0.13, 0.17],
      [-1.8, 2.9, 17, -0.08, 0.17], [-0.2, 2.9, 17, -0.06, 0.17], [-3.4, 2.9, 17.6, -0.11, 0.17], [-1, 3, 19.6, -0.07, 0.17],
    ]),
    spots: [
      spot("pond", "Down by the lily pads", [0, 1.7, -2.6], -0.28, 0.17),
      spot("saucer", "Under the great tree", [-2.6, 12, -20], 0.9, 0.02),
      spot("dome", "Inside the leafy dome", [13.4, 14, -60], -0.9, 0.24),
      spot("marble", "The swirling marble pool", [-14, 5.4, 41], 0.85, -0.12),
      spot("harps", "Between the harps", [0, 3, 80], 0, 0.14),
      spot("star-glass", "Star glass in the clouds", [-51, 5, -28], 1, 0.06),
      spot("statues", "Three quiet statues", [31.5, 3.6, 2], -0.6, 0.13),
      spot("above", "High above it all", [44, 52, 66], 0.6, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "selina-morass",
    name: "Selina Morass",
    sentenceName: "Selina Morass",
    place: "Venus",
    line: "A misty blue-green swamp with a hut under the roots of a giant tree. Follow the warm light, then go up through the treetops.",
    kind: "pond",
    sceneId: "selina-morass",
    musicPlace: "Venus",
    centre: [0, 12, -30],
    reach: 128,
    backdropReach: 480,
    // By the black water, the hut ahead on the left.
    starts: startRows([
      [0, 2.3, -1.2, 0.17, 0.09], [-1.8, 2.3, -1, 0.13, 0.09], [1.8, 2.3, -1, 0.2, 0.09], [-3.6, 2.4, -0.7, 0.04, 0.09],
      [3.1, 2.3, -0.7, 0.19, 0.09], [-0.9, 2.4, 0.7, 0.1, 0.09], [0.9, 2.4, 0.7, 0.13, 0.09], [2.6, 2.4, 0.8, 0.17, 0.09],
    ]),
    spots: [
      spot("water", "Down by the black water", [0, 2.3, -1.2], 0.17, 0.09),
      spot("across", "The hut and its giant tree", [3.4, 5.4, 20], 0.12, 0.09),
      spot("door", "At the warm door", [3.4, 2.4, -19], 0.76, 0.06),
      spot("room", "Inside the hut", [-7, 2.9, -25], 0.6, -0.02),
      spot("arch", "Under the bent root", [-12, 2.6, 4], 0.62, 0.08),
      spot("tree", "The tree on the right bank", [8, 3, -11], -0.7, 0.16),
      spot("fall", "The thin waterfall", [2.6, 2.6, 27], 3.1, 0.2),
      spot("above", "Over the treetops", [30, 40, 22], 0.62, -0.3),
    ],
    isOpen: true,
  },
  {
    id: "forgotten-shore",
    name: "Forgotten Shore",
    sentenceName: "the Forgotten Shore",
    place: "Cosmodrome",
    line: "Rusty ships, stuck in the sand for good. Peek inside, nobody's minding them.",
    kind: "pond",
    sceneId: "forgotten-shore",
    musicPlace: "Cosmodrome",
    centre: [10, 20, -60],
    reach: 250,
    backdropReach: 2300,
    // Over the creek, with the posts, the hull and the ruin before you.
    starts: startRows([
      [0, 6.4, 0, 0.02, -0.06], [-1.8, 6.4, 0.4, 0, -0.06], [1.8, 6.4, 0.2, 0.04, -0.06], [-3.4, 6.5, 1, -0.02, -0.06],
      [3.6, 6.6, 0.6, 0.07, -0.06], [-0.9, 6.7, 2.4, 0.01, -0.06], [0.9, 6.7, 2.4, 0.03, -0.06], [2.8, 6.8, 2.8, 0.05, -0.06],
    ]),
    spots: [
      spot("creek", "By the creek", [0, 6.4, 0], 0.02, -0.06),
      spot("anchor", "The big old hull", [19, 4.6, -29], -0.4, 0.14),
      spot("hold", "Inside the hull", [20, 7.6, -59.5], -2.4, -0.02),
      spot("funnel", "The ship with the funnel", [-12, 5, -78], -0.75, 0.2),
      spot("ruin", "On top of the ruin", [78, 45, -202], 2.55, -0.12),
      spot("cave", "The house over the cave", [80, 7.4, -46], -1.6, 0.06),
      spot("dish", "Up at the big dish", [-268, 128, 120], -2.75, 0),
      spot("above", "High above it all", [30, 88, 60], 0.12, -0.42),
    ],
    isOpen: true,
  },
  {
    id: "dark-forest",
    name: "The Dark Forest",
    sentenceName: "the Dark Forest",
    place: "European Dead Zone",
    line: "Black trees, blue mist and a piece of the Traveler. Stay close to your friends.",
    kind: "pond",
    sceneId: "dark-forest",
    musicPlace: "EDZ",
    centre: [0, 4, -39],
    reach: 150,
    backdropReach: 1400,
    starts: startRows([
      [0.4, 0.8, -10.6, 0, 0.24], [-1.4, 0.8, -10.5, -0.03, 0.24], [2.2, 0.8, -10.5, 0.03, 0.24], [-3.2, 0.8, -10.2, -0.05, 0.24],
      [4, 0.8, -10.2, 0.05, 0.24], [-0.5, 0.9, -8.9, 0, 0.24], [1.3, 0.9, -8.9, 0, 0.24], [3.1, 0.9, -8.8, 0.03, 0.24],
    ]),
    spots: [
      spot("start", "On the bank", [0.4, 0.8, -10.6], 0, 0.24),
      spot("fragment", "Beside the white shard", [-0.4, 1.9, -20.5], -0.35, 0.17),
      spot("great-tree", "Under the crooked giant", [-11.5, 1.6, -18], 0.74, 0.22),
      spot("valley", "Down the misty valley", [-20, 2.4, -62], 0.12, 0.1),
      spot("stones", "Where the stones float", [40, 9.4, -7], -0.36, 0.24),
      spot("stream", "The stream between the rocks", [-28.4, 1.5, 30], Math.PI, 0.05),
      spot("clearing", "The old clearing", [13, 3.2, 34], -2.65, -0.02),
      spot("above", "High above the trees", [24, 62, 78], 0.2, -0.32),
    ],
    isOpen: true,
  },
  {
    id: "ishtar-chronoscopic-analysis",
    name: "Ishtar Chronoscopic Analysis",
    sentenceName: "Ishtar Chronoscopic Analysis",
    place: "Ares Spire, Mars",
    line: "A dusty street at the edge of a cliff, and a huge tower you can fly right up to.",
    kind: "room",
    sceneId: "reestablish-power",
    musicPlace: "Spire of the Watcher",
    // The town at one end, the Spire at the other.
    centre: [0, 30, -130],
    reach: 300,
    backdropReach: 960,
    starts: startRows([
      [1.4, 1.8, 86, 0, 0.23], [-1.2, 1.8, 85, -0.02, 0.23], [4, 1.8, 85.4, 0.02, 0.23], [-3.8, 1.8, 87, -0.03, 0.23],
      [6.4, 1.8, 87.2, 0.04, 0.23], [0, 1.8, 88.6, 0, 0.23], [2.8, 1.8, 89, 0.01, 0.23], [-2.6, 1.8, 90.4, -0.02, 0.23],
    ]),
    spots: [
      spot("street", "The street", [1.4, 1.8, 86], 0, 0.23),
      spot("hatch", "The hatch", [0, 1.8, 17], 0, 0.05),
      spot("under-hatch", "Way down under the hatch", [0, -38.1, -28.6], 0, 0.12),
      spot("left-hall", "The hall on the left", [-22, 1.7, 36], 0, 0),
      spot("ravine", "The ravine", [-47.6, 2.6, 12.9], 1.24, 0.07),
      spot("cliff-path", "The gap in the cliffs", [112, -6.4, 160], 0.4, 0.09),
      spot("spire-top", "On top of the Spire", [-24, 256, -341], -2.1, -0.32),
      spot("spire-foot", "The foot of the Spire", [150, -140, -155], 0.72, 0.24),
      spot("above", "High above it all", [-60, 120, -120], -2.74, -0.62),
    ],
    isOpen: true,
  },
  {
    id: "restricted",
    name: "Restricted",
    sentenceName: "Restricted",
    place: "Deep Stone Crypt, Europa",
    line: "The lab they really didn't want you in. Go on, look around.",
    kind: "room",
    sceneId: "crypt-security",
    musicPlace: "Deep Stone Crypt",
    centre: [0, 2, -28],
    reach: 100,
    backdropReach: 900,
    starts: startRows([
      [19, 4.6, 13, 0.95, -0.12], [17.6, 4.6, 14.4, 0.9, -0.12], [20.4, 4.6, 11.6, 1, -0.12], [18.4, 5.6, 12.2, 0.95, -0.16],
      [16.4, 5, 15.6, 0.85, -0.13], [21.2, 5, 10, 1.05, -0.13], [18, 4.2, 11, 0.95, -0.1], [17, 5.8, 12.8, 0.9, -0.16],
    ]),
    spots: [
      spot("start", "The bright side", [19, 4.6, 13], 0.95, -0.12),
      spot("deck", "The dark side", [-19, 4.8, 13], -0.95, -0.12),
      spot("dome", "Up under the dome", [0, 11, 14], 0, -0.4),
      spot("stairs", "The stairs down", [0.9, 1.3, 19.8], 0.29, 0.02),
      spot("basement", "Down in the basement", [1.3, -4.1, 5.3], 0.22, 0.02),
      spot("above", "Look into the lab", [0, 37, 27], 0, -0.95),
      spot("court", "The court out front", [-10.5, 2.4, -52], 3.42, 0.08),
      spot("outside", "Out in the snow", [-10, 1.8, -74], 3.1416, 0.09),
      spot("valley", "Out over the valley", [66, 22, -92], 2.38, -0.1),
    ],
    isOpen: true,
  },
  {
    id: "the-chambers",
    name: "The Chambers",
    sentenceName: "the Chambers",
    place: "Unknown Periphery",
    line: "Three islands over a long, blue drop. Good thing you float.",
    kind: "room",
    sceneId: "iatros",
    musicPlace: "The Desert Perpetual",
    centre: [14, 20, -50],
    reach: 215,
    backdropReach: 2200,
    starts: startRows([
      [14, 8.8, 22, 0.4, -0.05], [15.6, 8.8, 21, 0.4, -0.05], [17.2, 8.8, 20, 0.4, -0.05], [15, 8.8, 23.6, 0.4, -0.05],
      [16.6, 8.8, 22.6, 0.4, -0.05], [18.2, 8.8, 21.6, 0.4, -0.05], [19, 8.8, 18.8, 0.4, -0.05], [20.2, 8.8, 20.6, 0.4, -0.05],
    ]),
    spots: [
      spot("upper", "The high island", [14, 8.8, 22], 0.4, -0.05),
      spot("middle", "The middle island", [12, 5.4, -32], 0, 0.05),
      spot("lower", "The low island", [-28, -2.4, 6], -0.6, 0.15),
      spot("ring", "The ring of sand", [0, 9, 10], 0, 0),
      spot("cave", "The open cave", [-9, 6.5, -35], 0.6, 0.05),
      spot("drop", "Down in the drop", [0, -22, 6], 0, 0.7),
      spot("plaza", "Up on the white island", [40, 82, -30], 1.1, 0.05),
      spot("outside", "Way out, for the whole view", [14, 112, 272], 0, -0.16),
    ],
    isOpen: true,
  },
  {
    id: "macrocosm",
    name: "Macrocosm",
    sentenceName: "Macrocosm",
    place: "Essence, the Witness's ship",
    line: "All the planets in one room. Fly between them, they won't bite.",
    kind: "room",
    sceneId: "macrocosm",
    musicPlace: "Root of Nightmares",
    centre: [-6, 2, 30],
    reach: 100,
    backdropReach: 900,
    // On the walkway, just past the gate.
    starts: startRows([
      [0.9, 1.8, 33, 0, 0.1], [-0.9, 1.8, 33.2, 0, 0.1], [2.8, 1.8, 33.6, 0, 0.1], [-2.8, 1.8, 33.6, 0, 0.1],
      [0, 1.8, 35, 0, 0.1], [1.9, 1.8, 35.4, 0, 0.1], [-1.9, 1.8, 35.4, 0, 0.1], [0.4, 1.8, 36.8, 0, 0.1],
    ]),
    spots: [
      spot("walkway", "The wet walkway", [0.9, 1.8, 33], 0, 0.1),
      spot("planets", "Between the planets", [6.4, 9.2, 8.4], 0.5, -0.02),
      spot("triangle", "On a gold triangle", [15.6, 2, 5.4], 0.62, 0.2),
      spot("terrace", "Under the falling water", [1.6, 5.6, -15.6], 0.1, 0.3),
      spot("back", "Looking back from the water", [1, 8, -28.6], Math.PI, -0.04),
      spot("growths", "In among the petals", [-31, 9.4, 15], -0.3, 0.06),
      spot("gate", "Outside the gate", [0, 2, 88], 0, 0.09),
      spot("outside", "The whole hall from outside", [60, 40, 26], 1.05, -0.45),
    ],
    isOpen: true,
  },
  {
    id: "hall-of-two-souls",
    name: "Hall of Two Souls",
    sentenceName: "the Hall of Two Souls",
    place: "Keep of Voices, Dreaming City",
    line: "One golden light and a lot of quiet.",
    kind: "room",
    sceneId: "the-vault",
    musicPlace: "Last Wish",
    centre: [0, 30, 60],
    reach: 420,
    backdropReach: 2000,
    starts: startRows([
      [0.8, 1.7, 14.5, 0, 0.14], [-0.8, 1.7, 14.7, 0, 0.14], [2.4, 1.7, 14.2, 0.1, 0.14], [-2.4, 1.7, 14.2, -0.1, 0.14],
      [4, 1.7, 13.6, 0.2, 0.14], [-4, 1.7, 13.6, -0.2, 0.14], [1.6, 1.7, 12.8, 0.05, 0.14], [-1.6, 1.7, 12.8, -0.05, 0.14],
    ]),
    spots: [
      spot("start", "Below the golden light", [0.8, 1.7, 14.5], 0, 0.14),
      spot("machine", "Beside the machine", [7, 2.6, 2], 1.3, 0.1),
      spot("sun-disc", "The platform at the back", [0, 4.2, -25], Math.PI, 0),
      spot("rafters", "Under the golden rings", [11, 11.6, 11], 0.79, -0.3),
      spot("wood", "The green room with the leaning tree", [-19.6, 1.8, -11.3], 1.05, 0.08),
      spot("stones", "Between the dark stones", [20, 1.8, -11.6], -1.05, 0.08),
      spot("outside", "The hall through the rose window", [0, 21.6, 86], 0, -0.16),
      spot("bridge", "The Keep and its bridge", [-4, 0.5, 456], 0, 0.09),
    ],
    isOpen: true,
  },
  {
    id: "flooded-inspection",
    name: "Flooded Inspection",
    sentenceName: "Flooded Inspection",
    place: "The Sunken Pyramid, Throne World",
    line: "Green water, old pillars and one big wheel. Mind the reeds.",
    kind: "room",
    sceneId: "solve-the-riddle",
    musicPlace: "Sundered Doctrine",
    // The game's halls and the flooded rooms before them. Round those stand the
    // pyramid and its swamp, as far as the place to look at them from.
    centre: [0, 8, 72],
    reach: 640,
    backdropReach: 1000,
    // In the water between the pillars.
    starts: startRows([
      [0, 0, 108.9, 0, 0.1], [-1.4, 0, 109.5, 0, 0.1], [1.4, 0, 109.5, 0, 0.1], [0, 0, 110.6, 0, 0.1],
      [-1.6, 0, 111.2, 0, 0.1], [1.6, 0, 111.2, 0, 0.1], [-0.8, 0, 112.6, 0, 0.1], [0.8, 0, 112.6, 0, 0.1],
    ]),
    // Doors lead to the other halls. The last number is the area, as the
    // room numbers its halls; the flooded rooms and the swamp are with the great hall.
    spots: [
      spot("pillars", "The flooded pillars", [0, 1.2, 109.5], 0, 0.13),
      spot("tree", "The crooked tree", [4, 2, 80], 0, 0.13),
      spot("gold-panels", "The gold panels", [-4.6, 2, 163.9], 0.44, 0.08),
      spot("great-hall", "The great wheel", [2, 1.7, 24], 0, 0.1),
      spot("left-hall", "The left hall", [-7, 1.7, 5.5], 1.57, 0.05, 1),
      spot("gold-hall", "The gold hall", [-35, 1.7, 20], 1.57, 0.05, 4),
      spot("red-hall", "The red hall", [36, 1.7, 21.5], -1.57, 0.05, 6),
      spot("outside", "The swamp outside", [120, 5.4, 560], 0, 0.3),
    ],
    isOpen: true,
  },
  {
    id: "basilica",
    name: "Basilica",
    sentenceName: "the Basilica",
    place: "The Dreadnaught, Saturn",
    line: "Whispering stones, hanging swords and a sphere as dark as it gets.",
    kind: "room",
    sceneId: "warpriest",
    musicPlace: "King's Fall",
    // The Warpriest's hall at one end, the green hall and its two side rooms at
    // the other, and the great ribs of the ship round them all.
    centre: [1.5, 14, 30],
    reach: 130,
    backdropReach: 420,
    starts: startRows([
      [1.5, 1.5, 21, 0, 0.16], [-0.4, 1.5, 21.6, 0, 0.16], [3.4, 1.5, 21.6, 0, 0.16], [1.5, 1.5, 23, 0, 0.16],
      [-2.2, 1.5, 22.6, -0.05, 0.16], [5.2, 1.5, 22.6, 0.05, 0.16], [0.2, 1.5, 24.4, 0, 0.16], [2.8, 1.5, 24.4, 0, 0.16],
    ]),
    spots: [
      spot("start", "In front of the three stones", [1.5, 1.5, 21], 0, 0.16),
      spot("balcony", "The balcony on the left", [-17.7, 19.6, 17.6], -0.71, -0.13),
      spot("ledge", "The Warpriest's ledge", [4.5, 11.6, -26], Math.PI, -0.06),
      spot("green-hall", "The tall green door", [1.5, 1.4, 87], 0, 0.15),
      spot("yellow-room", "The sword in the yellow room", [-32, 6.4, 78], Math.PI / 2, -0.1),
      spot("blue-room", "The sword in the blue room", [35, 7, 78], -Math.PI / 2, -0.1),
      spot("above", "Over the open halls", [42, 62, 138], 0.42, -0.42),
      spot("ribs", "Out between the great ribs", [118, 34, 152], 0.8, -0.04),
    ],
    isOpen: true,
  },
  {
    id: "hexahedron",
    name: "Hexahedron",
    sentenceName: "the Hexahedron",
    place: "Unknown Space",
    line: "A giant cube with no right way up, and a desert full of strange things outside.",
    kind: "room",
    sceneId: "hexahedron",
    musicPlace: "Prophecy",
    // The cube at one end of a round desert, and a second cube at its side.
    centre: [10, 10, 150],
    reach: 220,
    backdropReach: 340,
    starts: startRows([
      [18.6, -20.2, 19.4, 0.84, 0.37], [16.4, -20.2, 19.8, 0.7, 0.37], [19.6, -20.2, 17, 0.95, 0.37], [14.4, -20.2, 20, 0.6, 0.37],
      [19.8, -20.2, 14.6, 1.05, 0.37], [17, -20.2, 17, 0.84, 0.37], [14.6, -20.2, 17.6, 0.7, 0.37], [17.4, -20.2, 14.6, 0.95, 0.37],
    ]),
    spots: [
      spot("room", "Under the dark cube", [20, -20.1, 20.4], 0.84, 0.37),
      spot("cube", "Up beside the dark cube", [11, 2, 13], 0.7, -0.16),
      spot("tunnel", "In the pink light", [0, -19.6, 25], Math.PI, 0.02),
      spot("outside", "Outside, at the foot of the cube", [3, -22.9, 74], 0.05, 0.3),
      spot("above", "High over the desert", [-128, 66, 232], -1.035, -0.72),
      spot("lighthouse", "Between the broken columns", [25.5, -18.6, 149.5], 0.03, -0.05),
      spot("arena", "The ring of copper bowls", [-88.3, -21.3, 211], 0.47, 0.04),
      spot("bones", "The three great tusks", [-30, -22, 199], -0.2, 0.02),
    ],
    isOpen: true,
  },
  {
    id: "the-first-spire",
    name: "The First Spire",
    sentenceName: "the First Spire",
    place: "Dreaming City",
    line: "An Awoken tower over a sea of mist. Take the arches slowly.",
    kind: "room",
    sceneId: "shuro-chi",
    musicPlace: "Last Wish",
    centre: [0, 18, -26],
    reach: 120,
    backdropReach: 2900,
    starts: startRows([
      [-50, 15.4, -74, -2.5, 0.12], [-52, 15.4, -73.4, -2.5, 0.12], [-51, 15.4, -76, -2.5, 0.12], [-53.4, 15.4, -75.4, -2.5, 0.12],
      [-52.4, 15.4, -78, -2.5, 0.12], [-55, 15.4, -77, -2.5, 0.12], [-54.6, 15.4, -73.8, -2.5, 0.12], [-54.4, 15.4, -79.4, -2.5, 0.12],
    ]),
    spots: [
      spot("door", "The great door", [-29, -10, -57], -2.68, 0.3),
      spot("arches", "Under the first arches", [-6, 2, -30], 1.9, 0.05),
      spot("pergola", "A painted sky", [-13.2, 18.9, 7.6], 1.92, 0.16),
      spot("hall", "The hall of nine plates", [2.5, 33.8, 24], -0.72, 0.2),
      spot("climb", "Up by the floating bowls", [10, 5, 9], -2.6, 0.36),
      spot("terrace", "The highest terrace", [-16, 34.4, 8], 0.3, 0.12),
      spot("way-out", "The way out over the rocks", [45, 35.4, -28], 1.35, 0.02),
      spot("outside", "Way out, for the whole view", [-80, 26, -112], -2.5, 0.05),
    ],
    isOpen: true,
    hasOwnScene: true,
  },
  {
    id: "galaxy-pools",
    name: "Galaxy Pools",
    sentenceName: "the Galaxy Pools",
    place: "European Dead Zone",
    line: "A little blue pool, a star of stone and a whole galaxy to yourself.",
    kind: "room",
    sceneId: "galaxy-pools",
    musicPlace: "EDZ",
    centre: [0, 6, 0],
    reach: 80,
    backdropReach: 80,
    // At the foot of the stairs, in the channel, with the pool and the galaxy ahead.
    starts: startRows([
      [0, 2.6, 28, 0, 0.17], [-1.3, 2.6, 29.2, -0.02, 0.17], [1.3, 2.6, 29.2, 0.02, 0.17], [0, 2.6, 30.4, 0, 0.17],
      [-1.3, 2.6, 31.6, -0.02, 0.17], [1.3, 2.6, 31.6, 0.02, 0.17], [0, 2.6, 32.8, 0, 0.17], [-1.3, 2.6, 34, -0.02, 0.17],
    ]),
    spots: [
      spot("stairs", "The foot of the stairs", [0, 2.6, 28], 0, 0.17),
      spot("pool", "The edge of the pool", [0.6, 7.7, 6.6], 0, 0.16),
      spot("blade", "Beside a tall blade", [4.2, 11, 11.6], 0.62, 0.02),
      spot("lamps", "Out along the lamps", [-2.6, 5.4, 45], 0.12, 0.06),
      spot("side", "The star from the side", [48, 14, 34], 0.95, -0.02),
      spot("below", "Down in the dark", [44, -17, 84], 0.48, 0.2),
      spot("above", "High above it all", [16, 62, 58], 0.27, -0.72),
    ],
    isOpen: true,
    isSecret: true,
    hasOwnScene: true,
  },
];

// The map with this id, or null. Any value may be given: it comes from
// addresses and from other people's messages.
export function mapById(id) {
  for (const map of EXPLORE_MAPS) {
    if (map.id === id) {
      return map;
    }
  }
  return null;
}

// The maps players can go to, in the order they are shown. Secret ones are left
// out: whoever makes a list for this device uses mapsToShow().
export function openMaps() {
  return EXPLORE_MAPS.filter((map) => {
    return map.isOpen && map.isSecret !== true;
  });
}

// The same with the secret place, once this device has found it (options.js).
export function mapsToShow(hasFoundSecret) {
  return EXPLORE_MAPS.filter((map) => {
    return map.isOpen && (map.isSecret !== true || hasFoundSecret === true);
  });
}

// The address of a map's picture (960 x 540), for the picker, the loading
// screen and the view without 3D.
export function mapPicture(map) {
  return `/images/explore/${map.id}.webp`;
}
