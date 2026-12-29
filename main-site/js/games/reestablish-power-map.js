// The town of Reestablish Power (the first encounter of the Spire of the Watcher dungeon):
// the places you can stand, the ways between them, the twenty nodes and the way of each
// cable. Nothing here changes during a game and nothing depends on the seed. Pure data and
// small helpers: no DOM, no clock.
//
// FROM THE DUNGEON: which node comes after which, what stands around each of them, and that
// there are two buildings on each side of the street, with roofs you can jump on. It comes from
// TheGamer's pictures of all twenty nodes and the words of four guides.
// OUR OWN CHOICES: the town cut into seventeen places, how long each way takes, and where each
// node can be hit from. In the dungeon any node you can see can be hit. Here a second place is
// only given where a picture shows the node from there: into the two roof rooms from outside their
// open fronts, into the left building from the tunnel, and down on the hatch from the roofs. Every
// other node has the one place its picture was taken from. x, y and z are guesses in metres: x runs to the right and z towards the Spire, as seen by
// somebody who comes out of the canyon, and y goes up. 0, 0, 0 is the block with the four last nodes.

// The places, by their number in SPOTS.
export const EDGE = 0;
export const STREET = 1;
export const HATCH = 2;
export const SPIRE_END = 3;
export const LEFT_HALL = 4;
export const TUNNEL = 5;
export const RAVINE = 6;
export const LEFT_ROOF = 7;
export const LOW_ROOM = 8;
export const LEFT_FAR_ROOF = 9;
export const TOP_ROOM = 10;
export const RIGHT_HALL = 11;
export const CRAWLSPACE = 12;
export const BOXES = 13;
export const RIGHT_ROOF = 14;
export const RIGHT_FAR_ROOF = 15;
export const LAB = 16;

// name: what follows "go to". about: what you see there, for the status line and screen readers.
export const SPOTS = [
  { name: "the edge of town", about: "Red canyon walls behind you, the street ahead and the Spire far beyond it.", x: 0, y: 0, z: -60 },
  { name: "the street", about: "Sand and concrete slabs between the yellow buildings, with an open doorway on each side.", x: 0, y: 0, z: -30 },
  { name: "the hatch", about: "The big metal hatch in the ground, with a block of four nodes behind it.", x: 0, y: 0, z: -4 },
  { name: "the Spire end", about: "Open sand past the hatch. You can see the back of the right building from here.", x: 6, y: 0, z: 22 },
  { name: "the left building", about: "A long dark room in blue light, with old computers and sand blown in. One doorway opens on the street, the other on the hatch.", x: -22, y: 0, z: -12 },
  { name: "the tunnel", about: "A short tunnel through the rock behind the left building.", x: -36, y: 0, z: -12 },
  { name: "the ravine", about: "Red cliffs all round, a wide set of metal steps and two huge tanks lying on their sides.", x: -54, y: 1, z: -12 },
  { name: "the left roof, canyon end", about: "A flat roof with a black generator on it, and a metal bridge over to a small room.", x: -20, y: 7, z: -38 },
  { name: "the small room over the bridge", about: "A bare grey room with metal consoles on both sides. A little bridge leads back to the left roof.", x: -20, y: 7, z: -60 },
  { name: "the left roof, Spire end", about: "A pale roof under the cliff, with three round storage tanks and an open room.", x: -20, y: 7, z: -6 },
  { name: "the top room on the left roof", about: "An open room with consoles and a heap of red sand.", x: -24, y: 7, z: -16 },
  { name: "the right building", about: "A dark hall with crates, screens and a square hole in the floor with railings.", x: 22, y: 0, z: -36 },
  { name: "the crawlspace", about: "Pitch dark under the floor, with bent beams and one patch of light.", x: 22, y: -5, z: -36 },
  { name: "the corner by the boxes", about: "A sandy corner under the roof's edge, next to a stack of crates.", x: 14, y: 0, z: -18 },
  { name: "the right roof, canyon end", about: "Concrete, a low hut with a doorway, and two big round tanks lying beside it.", x: 20, y: 7, z: -40 },
  { name: "the right roof, Spire end", about: "A roof high above the hatch, with the door of a little lab.", x: 20, y: 7, z: -4 },
  { name: "the lab on the right roof", about: "Rows of old computers on both sides and red sand on the floor.", x: 24, y: 7, z: -12 },
];

// The ways between places, as [one place, the other, milliseconds].
// The seed doesn't change them. Runs from before rules version 3 took longer: see PACES in
// reestablish-power-ops.js.
export const WAYS = [
  [EDGE, STREET, 1620],
  [STREET, HATCH, 1485],
  [HATCH, SPIRE_END, 1485],
  [STREET, LEFT_HALL, 990],
  [HATCH, LEFT_HALL, 990],
  [LEFT_HALL, TUNNEL, 1170],
  [TUNNEL, RAVINE, 1170],
  [STREET, LEFT_ROOF, 1260],
  [LEFT_ROOF, LOW_ROOM, 990],
  [LEFT_ROOF, LEFT_FAR_ROOF, 1215],
  [STREET, LEFT_FAR_ROOF, 1530],
  [HATCH, LEFT_FAR_ROOF, 1260],
  [LEFT_FAR_ROOF, TOP_ROOM, 810],
  [STREET, RIGHT_HALL, 990],
  [RIGHT_HALL, CRAWLSPACE, 990],
  [RIGHT_HALL, BOXES, 1170],
  [STREET, BOXES, 1170],
  [HATCH, BOXES, 990],
  [STREET, RIGHT_ROOF, 1260],
  [BOXES, RIGHT_ROOF, 1215],
  [RIGHT_ROOF, RIGHT_FAR_ROOF, 1215],
  [HATCH, RIGHT_FAR_ROOF, 1260],
  [SPIRE_END, RIGHT_FAR_ROOF, 1350],
  [RIGHT_FAR_ROOF, LAB, 810],
];

// From the roofs right above the hatch you look down on its four nodes.
const HATCH_VIEWS = [HATCH, LEFT_FAR_ROOF, RIGHT_FAR_ROOF];

// The four circuits, called after their node on the hatch as you see it from the canyon.
// nodes: from the start node to the one on the hatch, each { place, spots it can be hit from }.
// path: the way of the cable from start to hatch: { spot, node (the one it goes into there, or
// null), about (what the cable does there) }.
export const CIRCUITS = [
  {
    name: "Top left",
    nodes: [
      { place: "on the back wall of the small room over the bridge, below two arrow boxes", spots: [LOW_ROOM] },
      { place: "on the black generator on the left roof", spots: [LEFT_ROOF] },
      { place: "hanging under the left roof's edge, beside the doorway", spots: [STREET] },
      { place: "on the back wall of the top room on the left roof", spots: [LEFT_FAR_ROOF, TOP_ROOM] },
      { place: "on the wall below the three storage tanks", spots: [LEFT_FAR_ROOF] },
      { place: "on the hatch, top left", spots: HATCH_VIEWS },
    ],
    path: [
      { spot: LOW_ROOM, node: 0, about: "It starts at the node below the arrow boxes and goes out along the ceiling and over the bridge." },
      { spot: LEFT_ROOF, node: 1, about: "It comes over the bridge from the small room, runs over the roof into the generator's node, and drops over the edge to the street." },
      { spot: STREET, node: 2, about: "It hangs in loops under the left roof's edge, goes through the node there, and climbs a frame to the Spire end of the left roof." },
      { spot: LEFT_FAR_ROOF, node: null, about: "It comes up over the frame from the street and goes into the top room." },
      { spot: TOP_ROOM, node: 3, about: "It comes in at the ceiling, goes through the node on the back wall and leaves over the floor." },
      { spot: LEFT_FAR_ROOF, node: 4, about: "It comes out of the top room, goes through the node below the three tanks and drops down to the hatch." },
      { spot: HATCH, node: 5, about: "It comes down from the Spire end of the left roof and ends at the top left node." },
    ],
  },
  {
    name: "Bottom left",
    nodes: [
      { place: "under a metal frame between arrow boxes, in front of a huge tank", spots: [RAVINE] },
      { place: "beside the way into the tunnel, in the left building", spots: [LEFT_HALL, TUNNEL] },
      { place: "high on the wall by the street doorway, in the left building", spots: [LEFT_HALL] },
      { place: "on the hatch, bottom left", spots: HATCH_VIEWS },
    ],
    path: [
      { spot: RAVINE, node: 0, about: "It starts at the node in front of the tank, comes down the metal steps and goes into the tunnel." },
      { spot: TUNNEL, node: null, about: "It runs along the ground, from the ravine to the left building." },
      { spot: LEFT_HALL, node: 1, about: "It comes out of the tunnel into the node beside it, and leaves by the doorway to the hatch." },
      { spot: HATCH, node: null, about: "It comes out of the left building's doorway here, bends round and heads down the street." },
      { spot: STREET, node: null, about: "It comes from the hatch and goes in at the left building's other doorway." },
      { spot: LEFT_HALL, node: 2, about: "It comes in from the street, goes up to the node high by that doorway and straight out again." },
      { spot: STREET, node: null, about: "It comes back out of the left building's doorway and runs up the street to the hatch." },
      { spot: HATCH, node: 3, about: "It comes up from the street and ends at the bottom left node." },
    ],
  },
  {
    name: "Top right",
    nodes: [
      { place: "on the back of the right building, between two arrow boxes", spots: [SPIRE_END] },
      { place: "beside the hut's doorway, next to the two round tanks", spots: [RIGHT_ROOF] },
      { place: "on the back wall of the lab, between the computers", spots: [RIGHT_FAR_ROOF, LAB] },
      { place: "on the hatch, top right", spots: HATCH_VIEWS },
    ],
    path: [
      { spot: SPIRE_END, node: 0, about: "It starts at the node between the arrow boxes and goes round the corner, under the roof's edge, towards the hatch." },
      { spot: HATCH, node: null, about: "It hangs in loops under the right roof's edge, from the Spire end over to the corner by the boxes." },
      { spot: BOXES, node: null, about: "It crosses the gap high above the crates and climbs to the canyon end of the right roof." },
      { spot: RIGHT_ROOF, node: 1, about: "It comes up from the gap by the boxes, goes through the node beside the hut and heads back to the Spire end of the roof." },
      { spot: RIGHT_FAR_ROOF, node: null, about: "It comes from the canyon end of the roof and goes into the lab." },
      { spot: LAB, node: 2, about: "It runs over the sand to the node on the back wall and out again." },
      { spot: RIGHT_FAR_ROOF, node: null, about: "It comes out of the lab and drops over the edge to the hatch." },
      { spot: HATCH, node: 3, about: "It comes down from the right roof and ends at the top right node." },
    ],
  },
  {
    name: "Bottom right",
    nodes: [
      { place: "in the dark at the back of the crawlspace, by an arrow box", spots: [CRAWLSPACE] },
      { place: "beside the stacked crates, in the right building", spots: [RIGHT_HALL] },
      { place: "on the bare wall next to the tall screens, in the right building", spots: [RIGHT_HALL] },
      { place: "right beside the doorway, inside the right building", spots: [RIGHT_HALL] },
      { place: "in the sandy corner, next to the boxes", spots: [BOXES] },
      { place: "on the hatch, bottom right", spots: HATCH_VIEWS },
    ],
    path: [
      { spot: CRAWLSPACE, node: 0, about: "It starts at the node in the dark and goes up through the hole in the floor." },
      { spot: RIGHT_HALL, node: 1, about: "It comes up out of the hole to the node beside the crates, and runs on to the one by the tall screens." },
      { spot: RIGHT_HALL, node: 2, about: "It comes from the crates to the node by the tall screens, and runs on to the one beside the doorway." },
      { spot: RIGHT_HALL, node: 3, about: "It comes from the tall screens to the node beside the doorway, and goes outside to the corner by the boxes." },
      { spot: BOXES, node: 4, about: "It comes out of the right building, goes through the node in the corner and runs on to the hatch." },
      { spot: HATCH, node: 5, about: "It comes from the corner by the boxes and ends at the bottom right node." },
    ],
  },
];

// Every node in one list, by the number moves use: { circuit, order (0 for the start node), place,
// spots }. FIRST_NODES[circuit] is the number of a circuit's start node.
export const NODES = [];
export const FIRST_NODES = [];
CIRCUITS.forEach((circuit, circuitIndex) => {
  FIRST_NODES.push(NODES.length);
  circuit.nodes.forEach((node, order) => {
    NODES.push({ circuit: circuitIndex, order, place: node.place, spots: node.spots });
  });
});

// The number of a circuit's node in NODES.
export function nodeNumber(circuit, order) {
  return FIRST_NODES[circuit] + order;
}

// TIMES[from][to]: the milliseconds of the quickest way. NEXT[from][to]: the first place on it.
const TIMES = [];
const NEXT = [];

// Works out the quickest way between every two places, once.
function measureWays() {
  for (let from = 0; from < SPOTS.length; from += 1) {
    TIMES.push(new Array(SPOTS.length).fill(Infinity));
    NEXT.push(new Array(SPOTS.length).fill(null));
    TIMES[from][from] = 0;
    NEXT[from][from] = from;
  }
  for (const [first, second, milliseconds] of WAYS) {
    TIMES[first][second] = milliseconds;
    TIMES[second][first] = milliseconds;
    NEXT[first][second] = second;
    NEXT[second][first] = first;
  }
  for (let middle = 0; middle < SPOTS.length; middle += 1) {
    for (let from = 0; from < SPOTS.length; from += 1) {
      for (let to = 0; to < SPOTS.length; to += 1) {
        if (TIMES[from][middle] + TIMES[middle][to] < TIMES[from][to]) {
          TIMES[from][to] = TIMES[from][middle] + TIMES[middle][to];
          NEXT[from][to] = NEXT[from][middle];
        }
      }
    }
  }
}

measureWays();

// How long the quickest way from one place to another takes, in milliseconds.
export function travelTime(from, to) {
  return TIMES[from][to];
}

// The first place on the quickest way, or the place itself when you're there.
export function nextSpot(from, to) {
  return NEXT[from][to];
}

// The places right next to one.
export function neighboursOf(spot) {
  const neighbours = [];
  for (const [first, second] of WAYS) {
    if (first === spot) {
      neighbours.push(second);
    } else if (second === spot) {
      neighbours.push(first);
    }
  }
  return neighbours;
}
