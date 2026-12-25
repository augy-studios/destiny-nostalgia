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
      spot("basement", "Down in the basement", [-3, -4, 9], 0.7, 0),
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

// The maps players can go to, in the order they are shown.
export function openMaps() {
  return EXPLORE_MAPS.filter((map) => {
    return map.isOpen;
  });
}

// The address of a map's picture (960 x 540), for the picker, the loading
// screen and the view without 3D.
export function mapPicture(map) {
  return `/images/explore/${map.id}.webp`;
}
